/*
 * Degen as a Meshy model (docs/model-plan.md), the view: the model
 * (`src/assets/models/degen-base.glb`, Meshy's rig, meshopt and WebP) loaded
 * in its own chunk when it's first wanted (`loadMeshyDegen()`), moved onto
 * the game's skeleton by meshy-rig.ts `retarget()`, and handed back as a
 * `Degen` (character.ts), so whatever poses the code figure poses him.
 *
 * The player in the city (Phase 2: playerfig.ts) and in the lab
 * (`?anim&model=meshy`), bare (Phase 1) or dressed in the wardrobe (Phase 3), his own clothes cut from the owner's model
 * (Phase 4: `src/assets/models/degen-clothes.glb`, `loadClothes()`): the
 * curved cap, and the suit with its trousers and shoes. His look is the city's flat
 * toon shading on his own colour texture; the ink outline is the city's
 * post pass, as for every figure. The normal map only on the desktop.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import modelUrl from '../../assets/models/degen-base.glb?url';
import clothesUrl from '../../assets/models/degen-clothes.glb?url';
import { BARE, lit, moving, toon, unlit } from './kit';
import { readGlb, type GlbPart } from './glb';
import type { PlayerMaker } from './playerfig';
import { coveredBy, fingerJoints, fitHead, retarget, uncovered, withFingers, type MeshyBone } from './meshy-rig';
import { ARM_BONES, ELBOW_UP, WRIST_UP, fitArm, shorten } from './degenarms';
import { GOLD, PLAYER } from './wardrobe';
import { BONES, BONE_INDEX, makeSkeleton, newPose, poseSkeleton, weigh, type BoneName, type Influence, type Pose, type Skeleton } from './skeleton';
import { RELAXED, createDegen, hatPrint, outfitColor, type Degen, type Detail, type Outfit } from './character';

interface Source {
  geo: THREE.BufferGeometry;
  map: THREE.Texture | null;
  normalMap: THREE.Texture | null;
  /** Each vertex's weight on the head bone, and on the hands */
  headW: Float32Array;
  handW: Float32Array;
  /** His head's crown (its points above the head bone, mostly on it) and the head bone's height, at rest */
  crown: THREE.Box3;
  pivotY: number;
  /** His own clothes, cut from the owner's model (docs/model-plan.md Phase 4) */
  clothes: Clothes;
}

interface Clothes {
  /** The cap, and the box on its front with the word in it, both where they sit on his head at rest */
  cap: THREE.BufferGeometry;
  word: THREE.BufferGeometry;
  /** What the outfit's colour is drawn through: red its shade (the seams near black), green the word's white */
  map: THREE.Texture;
  /** The suit in its parts, the trousers and the shoes, on the game's bones; one map between them */
  suit: THREE.BufferGeometry;
  cuff: THREE.BufferGeometry;
  buttons: THREE.BufferGeometry;
  /** The pocket square on his left breast, and the pocket's edge it stands in */
  square: THREE.BufferGeometry;
  welt: THREE.BufferGeometry;
  trousers: THREE.BufferGeometry;
  shoes: THREE.BufferGeometry;
  /** The balaclava's neck, folded down inside the suit's collar */
  gaiter: THREE.BufferGeometry;
  /** The shades, their lenses (each lens's own picture across it) and their chain */
  shades: THREE.BufferGeometry;
  lenses: THREE.BufferGeometry;
  chain: THREE.BufferGeometry;
  /** Red the shade (seams and folds near black), green where it's shirt, blue where it's tie */
  suitMap: THREE.Texture;
}

/** A point's weights on the bones: (x, y, z) at rest, `arm` how far it's sleeve rather than body */
type Weigh = (x: number, y: number, z: number, arm: number) => Influence;
/** The jacket, one piece from the hem to the cuffs: the trunk's weights handed over to the arm's across the shoulder */
const jacket: Weigh = (x, y, z, arm) => {
  const side = x < 0 ? 'armL' : 'armR';
  if (arm <= 0) return weigh('torso', x, y, z);
  if (arm >= 1) return weigh(side, x, y, z);
  const w = new Map<BoneName, number>();
  for (const [b, k] of weigh('torso', x, y, z)) w.set(b, (w.get(b) ?? 0) + k * (1 - arm));
  for (const [b, k] of weigh(side, x, y, z)) w.set(b, (w.get(b) ?? 0) + k * arm);
  const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((a, [, k]) => a + k, 0);
  return top.map(([b, k]): [BoneName, number] => [b, k / sum]);
};

/** A garment's geometry out of the clothes file, at rest in the game's own space, on the bones `on` says (the sleeve's share is in its second uv) */
function onBones(o: GlbPart, on: Weigh) {
  const src = o.geo;
  const g = new THREE.BufferGeometry();
  g.setIndex(src.index);
  // (meshopt packs positions into small whole numbers, the node's matrix the way back)
  for (const k of ['position', 'normal', 'uv'] as const) {
    const a = src.attributes[k] as THREE.BufferAttribute;
    const out = new THREE.Float32BufferAttribute(new Float32Array(a.count * a.itemSize), a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out.setComponent(i, c, a.getComponent(i, c));
    g.setAttribute(k, out);
  }
  g.applyMatrix4(o.matrix);
  const p = g.attributes.position;
  const arm = src.attributes.uv1;
  // (the second uv's other half: how light the point is, the gaiter's folds)
  if (arm) g.userData.shade = Float32Array.from({ length: p.count }, (_, i) => arm.getY(i));
  const idx = new Uint16Array(p.count * 4);
  const wt = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++)
    on(p.getX(i), p.getY(i), p.getZ(i), arm ? arm.getX(i) : 0).forEach(([b, k], j) => {
      idx[i * 4 + j] = BONE_INDEX[b];
      wt[i * 4 + j] = k;
    });
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
  return shorten(g);
}

/** His pictures' widths on the GPU, in pixels (the files hold 2048: about 66 MB as they are; these, 22 and a phone's 8) */
interface Sizes {
  skin: number;
  /** The normal map (0: none) */
  relief: number;
  cap: number;
  suit: number;
}
const SIZES: Record<'full' | 'light', Sizes> = { full: { skin: 1024, relief: 1024, cap: 1024, suit: 1024 }, light: { skin: 1024, relief: 0, cap: 512, suit: 768 } };
const fetchGlb = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} for ${url}`);
  return readGlb(await r.arrayBuffer());
};

async function loadClothes(sizes: Sizes): Promise<Clothes> {
  const glb = await fetchGlb(clothesUrl);
  const part = (name: string) => {
    const o = glb.parts.find((p) => p.name === name);
    if (!o) throw new Error(`no ${name} in the clothes`);
    return o;
  };
  // (numbers, not a picture: read as they are)
  const mapOf = async (o: GlbPart, size: number) => {
    const map = (await glb.map(o.material, 'color', size))!;
    map.colorSpace = THREE.NoColorSpace;
    map.anisotropy = 8;
    return map;
  };
  const cap = part('cap');
  const suit = part('suit');
  const head: Weigh = () => [['head', 1]];
  return {
    cap: onBones(cap, head),
    word: onBones(part('cap-word'), head),
    map: await mapOf(cap, sizes.cap),
    suit: onBones(suit, jacket),
    cuff: onBones(part('cuff'), jacket),
    buttons: onBones(part('buttons'), jacket),
    square: onBones(part('square'), jacket),
    welt: onBones(part('welt'), jacket),
    trousers: onBones(part('trousers'), (x, y, z) => weigh('pelvis', x, y, z)),
    shoes: onBones(part('shoes'), (x, y, z) => weigh('shoe', x, y, z)),
    // (from the trunk's weights at the collar over to the head's)
    gaiter: onBones(part('gaiter'), (x, y, z) => weigh('hood', x, y, z)),
    shades: onBones(part('shades'), head),
    lenses: onBones(part('lenses'), head),
    chain: onBones(part('chain'), (x, y, z) => weigh('hood', x, y, z)),
    suitMap: await mapOf(suit, sizes.suit),
  };
}

/** The cloth of his own clothes: any colour, their seams and (`word`) the cap's word from the map */
function cloth(color: string, map: THREE.Texture, word: boolean) {
  const m = toon(color, { map });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <map_fragment>',
      `vec4 cut = texture2D(map, vMapUv);
  diffuseColor.rgb = mix(diffuseColor.rgb * cut.r * cut.r, vec3(0.9), ${word ? 'cut.g' : '0.0'});`,
    );
  };
  m.customProgramCacheKey = () => `meshy-cloth-${word}`;
  return m;
}

/** The suit's cloth: each part's colour on its points, the shirt and the tie where the map says, so it's all one draw */
function suiting(map: THREE.Texture, shirt: string, tie: string) {
  // (both sides: a jacket's skirt shows its inside as he moves)
  const m = toon('#ffffff', { map, vertexColors: true, side: THREE.DoubleSide });
  const uShirt = { value: new THREE.Color(shirt) };
  const uTie = { value: new THREE.Color(tie) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uShirt = uShirt;
    sh.uniforms.uTie = uTie;
    sh.fragmentShader = `uniform vec3 uShirt;\nuniform vec3 uTie;\n${sh.fragmentShader}`
      .replace('#include <map_fragment>', '')
      .replace(
        '#include <color_fragment>',
        `vec4 cut = texture2D(map, vMapUv);
  diffuseColor.rgb *= mix(mix(vColor.rgb, uShirt, cut.g), uTie, cut.b) * cut.r * cut.r;`,
      );
  };
  m.customProgramCacheKey = () => 'meshy-suit';
  return m;
}

/**
 * His lenses as the drawing has them: brown-black smoke across the top clearing to the lens's own colour, two pale
 * streaks slanting down. Worked out from each lens's own uv (the map's only there for the uv); glowing as the
 * wardrobe's do, more at night.
 */
function lens(color: string, map: THREE.Texture) {
  const m = lit(toon(color, { map, emissive: new THREE.Color(color) }), 0.12, 0.7);
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <map_fragment>',
        `float clear = smoothstep(0.85, 0.12, vMapUv.y);
  float slant = vMapUv.x + 0.42 * vMapUv.y;
  float streak = max(smoothstep(0.0, 0.02, 0.085 - abs(slant - 0.56)), smoothstep(0.0, 0.02, 0.05 - abs(slant - 0.82)));
  diffuseColor.rgb = mix(vec3(0.035, 0.018, 0.016), diffuseColor.rgb * 0.75, clear);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62), streak * mix(0.16, 0.4, vMapUv.y));`,
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= clear * clear;');
  };
  m.customProgramCacheKey = () => 'meshy-lens';
  return m;
}

/** A shared garment with its colour on every point, darker where its own shade says (its other attributes shared) */
function tinted(src: THREE.BufferGeometry, color: string) {
  const g = new THREE.BufferGeometry();
  g.setIndex(src.index);
  for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, a);
  const c = new THREE.Color(color);
  const n = src.attributes.position.count;
  const out = new Float32Array(n * 3);
  const shade = src.userData.shade as Float32Array | undefined;
  for (let i = 0; i < n; i++) {
    const k = shade ? shade[i] : 1;
    out[i * 3] = c.r * k;
    out[i * 3 + 1] = c.g * k;
    out[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
  return g;
}
/** The suit's buttons: horn */
const HORN = '#3d302a';
/** The balaclava's neck: the cloth on his head's own texture */
const BALACLAVA = '#474546';
/**
 * Degen's own colours as the drawing has them, under the city's bluish light: a grey charcoal and a softer red.
 * Only in place of the ones he starts in (`PLAYER`): any other colour picked is worn as picked.
 */
const DRAWN: Partial<Record<Part, string>> = { top: '#474546', bottom: '#474546', shoes: '#211f21', cap: '#d2524b', frame: '#211f21' };
type Part = Parameters<typeof outfitColor>[1];
const drawn = (o: Outfit, k: Part) => {
  const c = outfitColor(o, k);
  return (c === outfitColor(PLAYER, k) && DRAWN[k]) || c;
};
/** How high the suit hides his body (to his jaw, the gaiter below it), and how high the shoes do */
const IN_SUIT = 1.062;
const IN_SHOES = 0.075;

/** The square a picked mark is printed on: laid on the word's box (a mark is printed in place of the word; its picture has clear edges, so the square's a little taller than the box) */
function markSquare(word: THREE.BufferGeometry) {
  word.computeBoundingBox();
  const b = word.boundingBox!;
  const s = (b.max.y - b.min.y) * 1.15;
  const at = b.getCenter(new THREE.Vector3());
  const p = word.attributes.position;
  const nrm = word.attributes.normal;
  // The box's point nearest its middle: where it is and the way it faces
  let best = 0;
  let d = Infinity;
  for (let i = 0; i < p.count; i++) {
    const e = Math.hypot(p.getX(i) - at.x, p.getY(i) - at.y) - p.getZ(i) * 0.01;
    if (e < d) [d, best] = [e, i];
  }
  const g = new THREE.PlaneGeometry(s, s);
  const n = new THREE.Vector3().fromBufferAttribute(nrm, best);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n));
  g.translate(at.x + n.x * 0.003, at.y, p.getZ(best) + n.z * 0.003);
  const c = g.attributes.position.count;
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(c * 4).map((_, i) => (i % 4 ? 0 : BONE_INDEX.head)), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(c * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
  return g;
}

let loading: Promise<Source> | null = null;
/**
 * The model, loaded and retargeted once (every figure made from it shares its geometry and textures). `light`
 * (phones): smaller pictures, and no normal map. A failed load is tried again when it's next asked for.
 */
export const loadMeshyDegen = (light = false): Promise<Source> => (loading ??= load(light).catch((e: unknown) => ((loading = null), Promise.reject(e))));

async function load(light: boolean): Promise<Source> {
  const sizes = SIZES[light ? 'light' : 'full'];
  const [glb, clothes] = await Promise.all([fetchGlb(modelUrl), loadClothes(sizes)]);
  const { geo: g, material } = glb.parts[0];
  const [map, normalMap] = await Promise.all([glb.map(material, 'color', sizes.skin), sizes.relief ? glb.map(material, 'normal', sizes.relief) : null]);
  const bones: MeshyBone[] = glb.joints.map((b) => {
    const at = new THREE.Vector3().setFromMatrixPosition(b.inverse.clone().invert());
    return { name: b.name, parent: b.parent, at: [at.x, at.y, at.z] };
  });
  const flat = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, size: number) => {
    const out = new Float32Array(a.count * size);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k);
    return out;
  };
  const sk = makeSkeleton();
  sk.root.updateMatrixWorld(true);
  const rest = {} as Record<BoneName, THREE.Vector3>;
  for (const b of BONES) rest[b] = sk.bones[b].getWorldPosition(new THREE.Vector3());
  const r = retarget(
    {
      bones,
      position: flat(g.attributes.position, 3),
      normal: flat(g.attributes.normal, 3),
      tangent: g.attributes.tangent ? flat(g.attributes.tangent as THREE.BufferAttribute, 4) : null,
      skinIndex: flat(g.attributes.skinIndex as THREE.BufferAttribute, 4),
      skinWeight: flat(g.attributes.skinWeight as THREE.BufferAttribute, 4),
    },
    rest,
  );
  withFingers(r);
  if (r.unmapped.length) console.warn('Meshy bones with no game bone:', r.unmapped.join(' '));
  const geo = new THREE.BufferGeometry();
  geo.setIndex(g.index);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(r.position, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(r.normal, 3));
  if (r.tangent) geo.setAttribute('tangent', new THREE.Float32BufferAttribute(r.tangent, 4));
  geo.setAttribute('uv', g.attributes.uv);
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(r.skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(r.skinWeight, 4));
  shorten(geo);
  geo.computeBoundingSphere();
  const nv = r.position.length / 3;
  const headW = new Float32Array(nv);
  const handW = new Float32Array(nv);
  const hands = new Set(BONES.filter((b) => /^(hand|idx|fin|thb)/.test(b)).map((b) => BONE_INDEX[b]));
  const crown = new THREE.Box3();
  const at = new THREE.Vector3();
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 4; k++) {
      const b = r.skinIndex[i * 4 + k];
      if (b === BONE_INDEX.head) headW[i] += r.skinWeight[i * 4 + k];
      else if (hands.has(b)) handW[i] += r.skinWeight[i * 4 + k];
    }
    at.fromArray(r.position, i * 3);
    if (headW[i] > 0.5 && at.y > rest.head.y + 0.03) crown.expandByPoint(at);
  }
  return { geo, map, normalMap, headW, handW, crown, pivotY: rest.head.y, clothes };
}

/** Put a figure's finger bones where his fingers bend (they rest turned as they were, so only their places change) */
function placeFingers(skeleton: THREE.Skeleton) {
  const { bones, boneInverses } = skeleton;
  for (const [name, at] of fingerJoints()) {
    const i = BONE_INDEX[name];
    const up = bones.indexOf(bones[i].parent as THREE.Bone);
    bones[i].position.copy(at).applyMatrix4(boneInverses[up]);
    const inv = boneInverses[i].setPosition(0, 0, 0);
    inv.setPosition(at.clone().applyMatrix4(inv).negate());
  }
}

/** How quickly his hands go from hanging free to holding on, and back (a half-life, seconds) */
const HOLD_EASE = 0.05;
const matrix = new THREE.Matrix4();
/**
 * His arms drawn at his own length (degenarms.ts), on bones that stay the
 * game's: the arms' matrices worked out again after the figure's own each
 * time it's moved, what's on his hands going with them.
 */
function ownArms(sk: Skeleton, skeleton: THREE.Skeleton, pose: Pose) {
  const { bones, boneInverses } = skeleton;
  const drawn = ARM_BONES.map(({ arm, fore, hand }, i) => {
    // (at rest his elbow and his hand are higher than the game's, as the shapes on them are)
    for (const [list, up] of [
      [[fore], ELBOW_UP],
      [hand, WRIST_UP],
    ] as const)
      for (const b of list) boneInverses[b].multiply(matrix.makeTranslation(0, -up, 0));
    const at = bones[hand[0]];
    return { i, arm, fore, hand, at, own: new Set(at.children), hold: 0, outArm: new THREE.Matrix4(), outFore: new THREE.Matrix4(), move: new THREE.Vector3() };
  });
  let last = 0;
  const { root } = sk;
  const move = root.updateMatrixWorld;
  root.updateMatrixWorld = function (force) {
    move.call(root, force);
    const now = performance.now() / 1000;
    const k = Math.exp((-Math.LN2 * Math.min(0.1, now - last)) / HOLD_EASE);
    last = now;
    for (const d of drawn) {
      // Holding on: a hand put somewhere (`reachArm()`), or with something put in it since (a club)
      const on = pose.arms[d.i].reach !== undefined || d.at.children.some((c) => c.visible && !d.own.has(c)) ? 1 : 0;
      d.hold = on + (d.hold - on) * k;
      fitArm(bones[d.arm].matrixWorld, bones[d.fore].matrixWorld, d.at.matrixWorld, Math.max(d.hold, sk.hold?.[d.i] ?? 0), d.outArm, d.outFore, d.move);
      for (const c of d.at.children)
        if (!(c as THREE.Bone).isBone)
          c.traverse((o) => {
            const e = o.matrixWorld.elements;
            e[12] += d.move.x;
            e[13] += d.move.y;
            e[14] += d.move.z;
          });
    }
  };
  const update = skeleton.update;
  skeleton.update = function () {
    update.call(skeleton);
    const put = (b: number, m: THREE.Matrix4) => matrix.multiplyMatrices(m, boneInverses[b]).toArray(skeleton.boneMatrices!, b * 16);
    for (const d of drawn) {
      put(d.arm, d.outArm);
      put(d.fore, d.outFore);
      for (const b of d.hand) {
        moved.copy(bones[b].matrixWorld);
        const e = moved.elements;
        e[12] += d.move.x;
        e[13] += d.move.y;
        e[14] += d.move.z;
        put(b, moved);
      }
    }
  };
}
const moved = new THREE.Matrix4();

/** The wardrobe's own body, left off him: the code head, its face and hair, the hands */
const OWN = new Set(['head', 'mask', 'features', 'fingers', 'hands', 'fists']);
const own = (id: string) => OWN.has(id) || /^(hair|character|gloves)-/.test(id);

/**
 * A figure of him (after `loadMeshyDegen()`): the game's skeleton, his mesh
 * bound to it at rest. `light` leaves the normal map off (phones). With an
 * `outfit` he wears it (Phase 3): the wardrobe's pieces on the same bones
 * (createDegen()'s `Fit`), the hats and shades fitted to his head
 * (`fitHead()`), his body hidden under the clothes (`coveredBy()`).
 */
export function createMeshyDegen(src: Source, opts: { light?: boolean; outfit?: Outfit | null; detail?: Detail } = {}): Degen {
  const mat = toon('#ffffff', { map: src.map, ...(opts.light || !src.normalMap ? {} : { normalMap: src.normalMap }) });
  const bodyMesh = (geo: THREE.BufferGeometry, root: THREE.Object3D, skeleton: THREE.Skeleton, m: THREE.Material = mat) => {
    const mesh = new THREE.SkinnedMesh(geo, m);
    mesh.castShadow = true;
    // Its bounds move with the bones: never culled (a figure is small)
    mesh.frustumCulled = false;
    root.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    return mesh;
  };
  /** A figure's own copy of a shape all the figures share (the numbers themselves shared, on the GPU once) */
  const shared: { geo: THREE.BufferGeometry; from: THREE.BufferGeometry }[] = [];
  const share = (from: THREE.BufferGeometry) => {
    const geo = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(from.attributes)) geo.setAttribute(k, a);
    geo.setIndex(from.index);
    shared.push({ geo, from });
    return geo;
  };
  if (opts.outfit) {
    const head = BONE_INDEX.head;
    const outfit = opts.outfit;
    let drawnOn: THREE.Skeleton | null = null;
    let capped = false;
    let suited = false;
    let trousered = false;
    let shaded = false;
    let chained = false;
    let shod = false;
    let capMat: THREE.Material | null = null;
    let suitMat: THREE.Material | null = null;
    let lensMat: THREE.Material | null = null;
    const fig = createDegen({ ...opts.outfit, fists: false }, opts.detail ?? 3, {
      // His own in place of the wardrobe's: the curved cap (back to front it's still the wardrobe's), the suit (but for a
      // printed one) with its trousers, the dress shoes, and the classic shades with their chain. Asked only of what's
      // worn, the suit before the trousers and the shades before the chain.
      skip: (id) =>
        own(id) ||
        (id === 'cap' && (capped = true)) ||
        (id === 'suit' && (!outfit.pattern || outfit.pattern === 'plain') && (suited = true)) ||
        (id === 'trousers' && suited && (trousered = true)) ||
        (id === 'dressShoes' && (shod = true)) ||
        (id === 'shades-classic' && (shaded = true)) ||
        (shaded && id.startsWith('chain-') && (chained = true)),
      warp(g, crown) {
        const p = g.attributes.position as THREE.BufferAttribute;
        const idx = g.attributes.skinIndex as THREE.BufferAttribute;
        const wt = g.attributes.skinWeight as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) {
          let w = 0;
          for (let k = 0; k < 4; k++) if (idx.getComponent(i, k) === head) w += wt.getComponent(i, k);
          if (!w) continue;
          const [x, y, z] = fitHead([p.getX(i), p.getY(i), p.getZ(i)], w, src.pivotY, crown, src.crown);
          p.setXYZ(i, x, y, z);
        }
        shorten(g);
      },
      body(root, skeleton, cover) {
        const { clothes } = src;
        placeFingers(skeleton);
        drawnOn = skeleton;
        const worn: THREE.BufferGeometry[] = [];
        if (suited) {
          const col = (k: 'top' | 'bottom' | 'shirt') => drawn(outfit, k);
          worn.push(tinted(clothes.suit, col('top')), tinted(clothes.cuff, col('shirt')), tinted(clothes.buttons, HORN), tinted(clothes.square, col('shirt')), tinted(clothes.welt, col('top')), tinted(clothes.gaiter, BALACLAVA));
          if (trousered) worn.push(tinted(clothes.trousers, col('bottom')));
        }
        if (shod) worn.push(tinted(clothes.shoes, drawn(outfit, 'shoes')));
        cover = [...cover, ...worn];
        if (shaded) worn.push(tinted(clothes.shades, drawn(outfit, 'frame')));
        const pos = src.geo.attributes.position;
        const flags = coveredBy(
          src.geo.attributes.position.array,
          src.geo.attributes.normal.array,
          cover.map((g) => ({ position: g.attributes.position.array, index: g.index ? g.index.array : null })),
          // (never his head or hands: the collar and the cuffs are close by)
          (i) => src.headW[i] > 0.5 || src.handW[i] > 0.3,
        );
        // (his own clothes stand off him: all of him inside them goes, not only what's close under the cloth)
        for (let i = 0; i < flags.length; i++) {
          const y = pos.getY(i);
          // (up to his jaw: under it his neck, his shoulders to either side of it)
          const neck = y < IN_SUIT || (y < IN_SUIT + 0.016 && (Math.abs(pos.getX(i)) > 0.07 || pos.getZ(i) < 0.03));
          if ((suited && neck && y > IN_SHOES && src.handW[i] < 0.1) || (shod && y < IN_SHOES)) flags[i] = 1;
        }
        const geo = share(src.geo);
        geo.setIndex(uncovered(src.geo.index!.array, flags));
        bodyMesh(geo, root, skeleton);
        if (worn.length) {
          suitMat = suiting(clothes.suitMap, outfitColor(outfit, 'shirt'), outfitColor(outfit, 'tie'));
          bodyMesh(mergeGeometries(worn)!, root, skeleton, suitMat);
        }
        if (shaded) {
          lensMat = lens(outfitColor(outfit, 'lens'), clothes.suitMap);
          bodyMesh(share(clothes.lenses), root, skeleton, lensMat);
        }
        // (never inked: it's finer than the line)
        if (chained) bodyMesh(share(clothes.chain), root, skeleton, toon(GOLD)).layers.set(BARE);
        if (!capped) return;
        const { cap, word, map } = clothes;
        const square = markSquare(word);
        const print = hatPrint(square, outfit);
        square.dispose();
        // (with a mark picked, the box is empty with the mark in it; else the word)
        capMat = cloth(drawn(outfit, 'cap'), map, !print);
        bodyMesh(mergeGeometries([cap, word])!, root, skeleton, capMat);
        if (print) bodyMesh(print.geo, root, skeleton, print.mat);
      },
    });
    ownArms(fig.rig, drawnOn!, fig.pose);
    const dispose = fig.dispose;
    fig.dispose = () => {
      // (what the other figures share stays on the GPU: it's let go of first)
      for (const { geo, from } of shared) {
        for (const k of Object.keys(geo.attributes)) geo.deleteAttribute(k);
        if (geo.index === from.index) geo.setIndex(null);
      }
      dispose();
      mat.dispose();
      capMat?.dispose();
      suitMat?.dispose();
      if (lensMat) {
        unlit(lensMat);
        lensMat.dispose();
      }
    };
    return fig;
  }
  const sk = makeSkeleton();
  sk.root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(sk.list);
  placeFingers(skeleton);
  bodyMesh(src.geo, sk.root, skeleton);
  const pose = newPose();
  ownArms(sk, skeleton, pose);
  const grip: [number, number] = [RELAXED, RELAXED];
  const update = () => {
    if (pose.grip) {
      grip[0] = pose.grip[0];
      grip[1] = pose.grip[1];
      pose.grip = undefined;
    } else grip[0] = grip[1] = RELAXED;
    poseSkeleton(sk, pose, grip);
  };
  update();
  moving(sk.root);
  return {
    g: sk.root,
    pose,
    update,
    hands: [sk.bones.handL, sk.bones.handR],
    torso: sk.torso,
    rig: sk,
    dispose() {
      // (the geometry and textures are shared: only the material and bones are this figure's)
      mat.dispose();
      skeleton.dispose();
    },
  };
}

/** The player's figure (playerfig.ts), the model loaded first (`light`: a phone's) */
export async function playerMaker(light: boolean): Promise<PlayerMaker> {
  const src = await loadMeshyDegen(light);
  return (outfit, detail) => createMeshyDegen(src, { light, outfit, detail });
}

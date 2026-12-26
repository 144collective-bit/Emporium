/*
 * Degen as a Meshy model (docs/model-plan.md), the view: the model
 * (`src/assets/models/degen-base.glb`, Meshy's rig, meshopt and WebP) loaded
 * in its own chunk when it's first wanted (`loadMeshyDegen()`), moved onto
 * the game's skeleton by meshy-rig.ts `retarget()`, and handed back as a
 * `Degen` (character.ts), so whatever poses the code figure poses him.
 *
 * The lab only so far (`?anim&model=meshy`), bare (Phase 1) or dressed in
 * the wardrobe (Phase 3), the curved cap his own, cut from the owner's
 * model (Phase 4: `src/assets/models/degen-clothes.glb`, `loadClothes()`). His look is the city's flat
 * toon shading on his own colour texture; the ink outline is the city's
 * post pass, as for every figure. The normal map only on the desktop.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import modelUrl from '../../assets/models/degen-base.glb?url';
import clothesUrl from '../../assets/models/degen-clothes.glb?url';
import { moving, toon } from './kit';
import { lazy } from './lazy';
import { coveredBy, fitHead, retarget, uncovered, type MeshyBone } from './meshy-rig';
import { BONES, BONE_INDEX, makeSkeleton, newPose, poseSkeleton, type BoneName } from './skeleton';
import { RELAXED, capColor, createDegen, hatPrint, type Degen, type Detail, type Outfit } from './character';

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
}

/** A garment's geometry out of the clothes file, at rest in the game's own space, all of it on one bone */
function onBone(o: THREE.Mesh, bone: number) {
  const src = o.geometry;
  const g = new THREE.BufferGeometry();
  g.setIndex(src.index);
  // (meshopt packs positions into small whole numbers, the node's matrix the way back)
  for (const k of ['position', 'normal', 'uv'] as const) {
    const a = src.attributes[k] as THREE.BufferAttribute;
    const out = new THREE.Float32BufferAttribute(new Float32Array(a.count * a.itemSize), a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out.setComponent(i, c, a.getComponent(i, c));
    g.setAttribute(k, out);
  }
  g.applyMatrix4(o.matrixWorld);
  const n = g.attributes.position.count;
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : bone)), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
  return g;
}

async function loadClothes(): Promise<Clothes> {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(clothesUrl);
  gltf.scene.updateMatrixWorld(true);
  const part = (name: string) => {
    const o = gltf.scene.getObjectByName(name) as THREE.Mesh | undefined;
    if (!o?.isMesh) throw new Error(`no ${name} in the clothes`);
    return o;
  };
  const cap = part('cap');
  const map = (cap.material as THREE.MeshStandardMaterial).map!;
  // (numbers, not a picture: read as they are)
  map.colorSpace = THREE.NoColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return { cap: onBone(cap, BONE_INDEX.head), word: onBone(part('cap-word'), BONE_INDEX.head), map };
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

/** The model, loaded and retargeted once (every figure made from it shares its geometry and textures) */
export const loadMeshyDegen = lazy(async (): Promise<Source> => {
  const [gltf, clothes] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl), loadClothes()]);
  gltf.scene.updateMatrixWorld(true);
  let sm: THREE.SkinnedMesh | null = null;
  gltf.scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && !sm) sm = o as THREE.SkinnedMesh;
  });
  if (!sm) throw new Error('no skinned mesh in the model');
  const mesh: THREE.SkinnedMesh = sm;
  const g = mesh.geometry;
  // Positions into bind space (the bind matrix is the identity for Meshy's export; applied anyway)
  const p = (g.attributes.position as THREE.BufferAttribute).clone().applyMatrix4(mesh.bindMatrix);
  const nrm = (g.attributes.normal as THREE.BufferAttribute).clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(mesh.bindMatrix));
  const bones: MeshyBone[] = mesh.skeleton.bones.map((b, i) => {
    const at = new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert());
    return { name: b.name, parent: mesh.skeleton.bones.indexOf(b.parent as THREE.Bone), at: [at.x, at.y, at.z] };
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
      position: flat(p, 3),
      normal: flat(nrm, 3),
      tangent: g.attributes.tangent ? flat(g.attributes.tangent as THREE.BufferAttribute, 4) : null,
      skinIndex: flat(g.attributes.skinIndex as THREE.BufferAttribute, 4),
      skinWeight: flat(g.attributes.skinWeight as THREE.BufferAttribute, 4),
    },
    rest,
  );
  if (r.unmapped.length) console.warn('Meshy bones with no game bone:', r.unmapped.join(' '));
  const geo = new THREE.BufferGeometry();
  geo.setIndex(g.index);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(r.position, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(r.normal, 3));
  if (r.tangent) geo.setAttribute('tangent', new THREE.Float32BufferAttribute(r.tangent, 4));
  geo.setAttribute('uv', g.attributes.uv);
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(r.skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(r.skinWeight, 4));
  geo.computeBoundingSphere();
  const nv = r.position.length / 3;
  const headW = new Float32Array(nv);
  const handW = new Float32Array(nv);
  const hands = new Set([BONE_INDEX.handL, BONE_INDEX.handR]);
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
  const m = mesh.material as THREE.MeshStandardMaterial;
  return { geo, map: m.map, normalMap: m.normalMap, headW, handW, crown, pivotY: rest.head.y, clothes };
}, 'Degen');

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
  };
  if (opts.outfit) {
    const head = BONE_INDEX.head;
    const outfit = opts.outfit;
    let capped = false;
    let capMat: THREE.Material | null = null;
    const fig = createDegen({ ...opts.outfit, fists: false }, opts.detail ?? 3, {
      // (the curved cap is his own, below; worn back to front it's still the wardrobe's)
      skip: (id) => own(id) || (id === 'cap' && (capped = true)),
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
      },
      body(root, skeleton, cover) {
        const flags = coveredBy(
          src.geo.attributes.position.array,
          src.geo.attributes.normal.array,
          cover.map((g) => ({ position: g.attributes.position.array, index: g.index ? g.index.array : null })),
          // (never his head or hands: the collar and the cuffs are close by)
          (i) => src.headW[i] > 0.5 || src.handW[i] > 0.3,
        );
        const geo = new THREE.BufferGeometry();
        for (const [k, a] of Object.entries(src.geo.attributes)) geo.setAttribute(k, a);
        geo.setIndex(uncovered(src.geo.index!.array, flags));
        bodyMesh(geo, root, skeleton);
        if (!capped) return;
        const { cap, word, map } = src.clothes;
        const square = markSquare(word);
        const print = hatPrint(square, outfit);
        square.dispose();
        // (with a mark picked, the box is empty with the mark in it; else the word)
        capMat = cloth(capColor(outfit), map, !print);
        bodyMesh(mergeGeometries([cap, word])!, root, skeleton, capMat);
        if (print) bodyMesh(print.geo, root, skeleton, print.mat);
      },
    });
    const dispose = fig.dispose;
    fig.dispose = () => {
      dispose();
      mat.dispose();
      capMat?.dispose();
    };
    return fig;
  }
  const sk = makeSkeleton();
  sk.root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(sk.list);
  bodyMesh(src.geo, sk.root, skeleton);
  const pose = newPose();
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

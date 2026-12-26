/*
 * Degen as a Meshy model (docs/model-plan.md), the view: the model
 * (`src/assets/models/degen-base.glb`, Meshy's rig, meshopt and WebP) loaded
 * in its own chunk when it's first wanted (`loadMeshyDegen()`), moved onto
 * the game's skeleton by meshy-rig.ts `retarget()`, and handed back as a
 * `Degen` (character.ts), so whatever poses the code figure poses him.
 *
 * The lab only so far (`?anim&model=meshy`), bare (Phase 1) or dressed in
 * the wardrobe (Phase 3). His look is the city's flat
 * toon shading on his own colour texture; the ink outline is the city's
 * post pass, as for every figure. The normal map only on the desktop.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import modelUrl from '../../assets/models/degen-base.glb?url';
import { moving, toon } from './kit';
import { lazy } from './lazy';
import { coveredBy, fitHead, retarget, uncovered, type MeshyBone } from './meshy-rig';
import { BONES, BONE_INDEX, makeSkeleton, newPose, poseSkeleton, type BoneName } from './skeleton';
import { RELAXED, createDegen, type Degen, type Detail, type Outfit } from './character';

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
}

/** The model, loaded and retargeted once (every figure made from it shares its geometry and textures) */
export const loadMeshyDegen = lazy(async (): Promise<Source> => {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl);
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
  return { geo, map: m.map, normalMap: m.normalMap, headW, handW, crown, pivotY: rest.head.y };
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
  const bodyMesh = (geo: THREE.BufferGeometry, root: THREE.Object3D, skeleton: THREE.Skeleton) => {
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.castShadow = true;
    // Its bounds move with the bones: never culled (a figure is small)
    mesh.frustumCulled = false;
    root.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
  };
  if (opts.outfit) {
    const head = BONE_INDEX.head;
    const fig = createDegen({ ...opts.outfit, fists: false }, opts.detail ?? 3, {
      skip: own,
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
      },
    });
    const dispose = fig.dispose;
    fig.dispose = () => {
      dispose();
      mat.dispose();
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

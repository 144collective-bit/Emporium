/*
 * Degen as a Meshy model (docs/model-plan.md), the view: the model
 * (`src/assets/models/degen-base.glb`, Meshy's rig, meshopt and WebP) loaded
 * in its own chunk when it's first wanted (`loadMeshyDegen()`), moved onto
 * the game's skeleton by meshy-rig.ts `retarget()`, and handed back as a
 * `Degen` (character.ts), so whatever poses the code figure poses him.
 *
 * Phase 1: the lab only (`?anim&model=meshy`). His look is the city's flat
 * toon shading on his own colour texture; the ink outline is the city's
 * post pass, as for every figure. The normal map only on the desktop.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import modelUrl from '../../assets/models/degen-base.glb?url';
import { moving, toon } from './kit';
import { lazy } from './lazy';
import { retarget, type MeshyBone } from './meshy-rig';
import { BONES, makeSkeleton, newPose, poseSkeleton, type BoneName } from './skeleton';
import { RELAXED, type Degen } from './character';

interface Source {
  geo: THREE.BufferGeometry;
  map: THREE.Texture | null;
  normalMap: THREE.Texture | null;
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
  const m = mesh.material as THREE.MeshStandardMaterial;
  return { geo, map: m.map, normalMap: m.normalMap };
}, 'Degen');

/**
 * A figure of him (after `loadMeshyDegen()`): the game's skeleton, his mesh
 * bound to it at rest. `light` leaves the normal map off (phones).
 */
export function createMeshyDegen(src: Source, opts: { light?: boolean } = {}): Degen {
  const sk = makeSkeleton();
  sk.root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(sk.list);
  const mat = toon('#ffffff', { map: src.map, ...(opts.light || !src.normalMap ? {} : { normalMap: src.normalMap }) });
  const mesh = new THREE.SkinnedMesh(src.geo, mat);
  mesh.castShadow = true;
  // Its bounds move with the bones: never culled (a figure is small)
  mesh.frustumCulled = false;
  sk.root.add(mesh);
  mesh.bind(skeleton, new THREE.Matrix4());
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

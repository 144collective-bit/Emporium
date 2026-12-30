// Degen as a Meshy model (docs/model-plan.md Phase 1): meshy-rig.ts moves a Meshy-rigged mesh onto
// the game's skeleton: its bones mapped by side, turned into the game's rest pose (the arms down),
// scaled to the code figure and weighted to the game's bones. Checked on a small made-up rig and on
// the real model (src/assets/models/degen-base.glb).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { BONES, BONE_INDEX, makeSkeleton, type BoneName } from '../src/scripts/city3d/skeleton';
import { COVER_IN, COVER_OUT, bareShare, coveredBy, fingerJoints, fingerShare, fitHead, gameBone, retarget, sleeveEnd, uncovered, withFingers, type MeshyBone, type MeshyInput } from '../src/scripts/city3d/meshy-rig';

function restOf() {
  const sk = makeSkeleton();
  sk.root.updateMatrixWorld(true);
  const rest = {} as Record<BoneName, THREE.Vector3>;
  for (const b of BONES) rest[b] = sk.bones[b].getWorldPosition(new THREE.Vector3());
  return rest;
}

test('Meshy bones map to the game bone on their own side', () => {
  assert.equal(gameBone('Hips', 0), 'hips');
  assert.equal(gameBone('Spine02', 0), 'spine1');
  assert.equal(gameBone('Spine', 0), 'chest');
  assert.equal(gameBone('headfront', 0), 'head');
  // The game's R bones are on +x, whatever Meshy calls the side
  assert.equal(gameBone('LeftArm', 0.2), 'armR');
  assert.equal(gameBone('RightForeArm', -0.3), 'foreL');
  assert.equal(gameBone('LeftToeBase', 0.2), 'toeR');
  assert.equal(gameBone('Tail', 0), null);
});

/** A little A-posed rig: hips, spine, neck, head, one arm out at 45 degrees, one leg, a vertex on each bone */
function tinyRig(): MeshyInput {
  const bones: MeshyBone[] = [
    { name: 'Hips', parent: -1, at: [0, 1, 0] },
    { name: 'Spine02', parent: 0, at: [0, 1.1, 0] },
    { name: 'Spine01', parent: 1, at: [0, 1.25, 0] },
    { name: 'Spine', parent: 2, at: [0, 1.4, 0] },
    { name: 'neck', parent: 3, at: [0, 1.55, 0] },
    { name: 'Head', parent: 4, at: [0, 1.65, 0] },
    { name: 'LeftShoulder', parent: 3, at: [0.05, 1.5, 0] },
    { name: 'LeftArm', parent: 6, at: [0.2, 1.5, 0] },
    { name: 'LeftForeArm', parent: 7, at: [0.2 + 0.3 * Math.SQRT1_2, 1.5 - 0.3 * Math.SQRT1_2, 0] },
    { name: 'LeftHand', parent: 8, at: [0.2 + 0.55 * Math.SQRT1_2, 1.5 - 0.55 * Math.SQRT1_2, 0] },
    { name: 'LeftUpLeg', parent: 0, at: [0.1, 0.95, 0] },
    { name: 'LeftLeg', parent: 10, at: [0.1, 0.5, 0] },
    { name: 'LeftFoot', parent: 11, at: [0.1, 0.08, 0] },
    { name: 'LeftToeBase', parent: 12, at: [0.1, 0, 0.12] },
  ];
  // A vertex at each joint (the hand's a little past the wrist, along the arm), a crown and a sole
  const pts: [number, number, number, number][] = bones.map((b, i) => [...b.at, i]);
  pts.push([0, 1.85, 0, 5]);
  pts.push([0.1, 0, 0, 12]);
  const hand = bones[9].at;
  pts.push([hand[0] + 0.05 * Math.SQRT1_2, hand[1] - 0.05 * Math.SQRT1_2, 0, 9]);
  const n = pts.length;
  const position = new Float32Array(n * 3);
  const normal = new Float32Array(n * 3);
  const skinIndex = new Uint8Array(n * 4);
  const skinWeight = new Float32Array(n * 4);
  pts.forEach(([x, y, z, b], i) => {
    position.set([x, y, z], i * 3);
    normal.set([0, 0, 1], i * 3);
    skinIndex[i * 4] = b;
    skinWeight[i * 4] = 1;
  });
  return { bones, position, normal, tangent: null, skinIndex, skinWeight };
}

test('an A-posed arm is brought down to hang as the game arm does, its joints on the game joints', () => {
  const rest = restOf();
  const src = tinyRig();
  const r = retarget(src, rest);
  assert.deepEqual(r.unmapped, []);
  const at = (i: number) => new THREE.Vector3(r.position[i * 3], r.position[i * 3 + 1], r.position[i * 3 + 2]);
  // Each joint's vertex lands on its game joint (but the sole lift, which is the same for all)
  const lift = rest.toeR.y - at(13).y;
  for (const [i, g] of [
    [0, 'hips'],
    [5, 'head'],
    [7, 'armR'],
    [8, 'foreR'],
    [9, 'handR'],
    [11, 'shinR'],
  ] as const) {
    const d = at(i).add(new THREE.Vector3(0, lift, 0)).distanceTo(rest[g]);
    assert.ok(d < 1e-4, `${g} off by ${d}`);
  }
  // The hand's vertex hangs below the wrist, straight down as the forearm does at rest
  const past = at(src.position.length / 3 - 1).sub(at(9));
  assert.ok(past.y < -0.01 && Math.abs(past.x) < 1e-4, `hand past the wrist: ${past.toArray()}`);
  // The soles on the ground, the weights on the game's bones
  let low = Infinity;
  for (let i = 1; i < r.position.length; i += 3) low = Math.min(low, r.position[i]);
  assert.ok(Math.abs(low) < 1e-6);
  assert.equal(r.skinIndex[9 * 4], BONE_INDEX.handR);
  assert.equal(r.skinWeight[9 * 4], 1);
});

test('the real model: every bone mapped, his size the code figure\'s, arms down, weights whole', async () => {
  const buf = readFileSync(new URL('../src/assets/models/degen-base.glb', import.meta.url));
  await MeshoptDecoder.ready;
  // (GLTFLoader reads `self` for its image loader; the images then fail quietly, which is fine here)
  (globalThis as { self?: unknown }).self ??= globalThis;
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) as ArrayBuffer, '')
    .catch(() => null);
  // (the images can't decode in node; the geometry and the rig are all this needs)
  assert.ok(gltf, 'the model parses');
  gltf.scene.updateMatrixWorld(true);
  let sm: THREE.SkinnedMesh | undefined;
  gltf.scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) sm = o as THREE.SkinnedMesh;
  });
  assert.ok(sm);
  const g = sm.geometry;
  assert.ok(g.index!.count / 3 <= 40000, 'within the 40k triangles');
  const flat = (a: THREE.BufferAttribute, size: number) => {
    const out = new Float32Array(a.count * size);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k);
    return out;
  };
  const bones: MeshyBone[] = sm.skeleton.bones.map((b, i) => {
    const at = new THREE.Vector3().setFromMatrixPosition(sm!.skeleton.boneInverses[i].clone().invert());
    return { name: b.name, parent: sm!.skeleton.bones.indexOf(b.parent as THREE.Bone), at: [at.x, at.y, at.z] };
  });
  const rest = restOf();
  const r = retarget(
    {
      bones,
      position: flat((g.attributes.position as THREE.BufferAttribute).clone().applyMatrix4(sm.bindMatrix), 3),
      normal: flat(g.attributes.normal as THREE.BufferAttribute, 3),
      tangent: null,
      skinIndex: flat(g.attributes.skinIndex as THREE.BufferAttribute, 4),
      skinWeight: flat(g.attributes.skinWeight as THREE.BufferAttribute, 4),
    },
    rest,
  );
  assert.deepEqual(r.unmapped, []);
  const box = new THREE.Box3().setFromArray(r.position);
  // On the ground; his crown a little over the game head's joint, as the code figure's
  assert.ok(Math.abs(box.min.y) < 1e-6);
  assert.ok(box.max.y > rest.head.y + 0.15 && box.max.y < rest.head.y + 0.35, `crown at ${box.max.y}`);
  // Arms down: nothing much wider than the shoulders and the hands (no A-pose left)
  assert.ok(box.max.x < 0.3 && box.min.x > -0.3, `width ${box.min.x}..${box.max.x}`);
  // Every vertex's weights add to one, on real game bones
  for (let i = 0; i < r.skinWeight.length; i += 4) {
    const s = r.skinWeight[i] + r.skinWeight[i + 1] + r.skinWeight[i + 2] + r.skinWeight[i + 3];
    assert.ok(Math.abs(s - 1) < 1e-4);
    for (let k = 0; k < 4; k++) assert.ok(r.skinIndex[i + k] < BONES.length);
  }
  // All of him the cover never hides at the hands (`load()`'s handW over 0.3) is in the one skin, and nothing off the arms is
  withFingers(r);
  const bare = bareShare(r.skinIndex, r.skinWeight);
  let hands = 0;
  for (let i = 0; i < bare.length; i++) {
    let hand = 0;
    for (let k = 0; k < 4; k++) if (/^(hand|idx|fin|thb)/.test(BONES[r.skinIndex[i * 4 + k]])) hand += r.skinWeight[i * 4 + k];
    if (hand > 0.3) {
      hands++;
      assert.ok(bare[i] > 0.9, `${i}: ${bare[i]}`);
    }
    if (bare[i] > 0.5) assert.ok(Math.abs(r.position[i * 3]) > 0.085 && r.position[i * 3 + 1] < rest.armR.y, `${i}`);
  }
  assert.ok(hands > 100);
});

// Phase 3: the wardrobe on him (meshy-degen.ts through createDegen()'s `Fit`)

test('the body is covered where a garment lies just outside it or where it comes through, not further off', () => {
  // A flat sheet of cloth at z = 0, 40 cm square
  const cloth = new THREE.PlaneGeometry(0.4, 0.4, 8, 8);
  const cover = [{ position: cloth.attributes.position.array, index: cloth.index!.array }];
  // Body points facing +z at several depths behind it and in front of it
  const zs = [-0.02, -(COVER_OUT - 0.01), -(COVER_OUT + 0.03), COVER_IN - 0.015, COVER_IN + 0.03];
  const position = new Float32Array(zs.flatMap((z) => [0.05, 0.05, z]));
  const normal = new Float32Array(zs.flatMap(() => [0, 0, 1]));
  const got = Array.from(coveredBy(position, normal, cover));
  assert.deepEqual(got, [1, 1, 0, 1, 0]);
  // Skipped points (his head, his hands) are never covered
  assert.deepEqual(Array.from(coveredBy(position, normal, cover, () => true)), [0, 0, 0, 0, 0]);
  // Off to the side of the cloth: not covered
  assert.deepEqual(Array.from(coveredBy(new Float32Array([0.5, 0, -0.02]), new Float32Array([0, 0, 1]), cover)), [0]);
});

test('where the sleeves end: the lowest point on a forearm, whatever else is worn lower', () => {
  const at = (bone: BoneName, y: number, w = 1) => ({ position: [0.15, y, 0], skinIndex: [BONE_INDEX[bone], 0, 0, 0], skinWeight: [w, 0, 0, 0] });
  assert.equal(sleeveEnd([at('foreL', 0.7), at('foreR', 0.66), at('handR', 0.5), at('legL', 0.4), at('foreL', 0.6, 0.2)]), 0.66);
  assert.equal(sleeveEnd([at('chest', 1)]), Infinity);
});

test('a triangle goes under the clothes once two of its corners do', () => {
  const index = [0, 1, 2, 1, 2, 3, 2, 3, 4];
  assert.deepEqual(uncovered(index, new Uint8Array([1, 0, 0, 0, 0])), index);
  assert.deepEqual(uncovered(index, new Uint8Array([1, 1, 0, 0, 0])), [1, 2, 3, 2, 3, 4]);
  assert.deepEqual(uncovered(index, new Uint8Array([1, 1, 1, 1, 1])), []);
});

test('the hats are fitted from the code head to his: the crown filled, the middle and the top met, partly on the head partly', () => {
  const from = new THREE.Box3(new THREE.Vector3(-0.1, 1.1, -0.1), new THREE.Vector3(0.1, 1.3, 0.12));
  const to = new THREE.Box3(new THREE.Vector3(-0.08, 1.1, -0.11), new THREE.Vector3(0.12, 1.25, 0.09));
  const pivot = 1.07;
  const near = (a: number[], b: number[]) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
  // The code crown's corners land on his
  assert.ok(near(fitHead([-0.1, 1.3, -0.1], 1, pivot, from, to), [-0.08, 1.25, -0.11]));
  assert.ok(near(fitHead([0.1, 1.3, 0.12], 1, pivot, from, to), [0.12, 1.25, 0.09]));
  // The head bone's height stays put
  assert.equal(fitHead([0, pivot, 0.01], 1, pivot, from, to)[1], pivot);
  // Off the head, nothing moves; half on it, half way
  assert.deepEqual(fitHead([0.1, 1.3, 0.12], 0, pivot, from, to), [0.1, 1.3, 0.12]);
  const half = fitHead([0.1, 1.3, 0.12], 0.5, pivot, from, to);
  assert.ok(near(half, [0.11, 1.275, 0.105]));
});

// Phase 4: his own clothes, cut from the owner's model

test('the cap cut from his model: level on his head, round it without a gap, the word on its front, light enough for the game', async () => {
  const file = readFileSync('src/assets/models/degen-clothes.glb');
  assert.ok(file.length < 560_000, `${file.length} bytes`);
  await MeshoptDecoder.ready;
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer, '');
  gltf.scene.updateMatrixWorld(true);
  const box = (name: string) => {
    const o = gltf.scene.getObjectByName(name) as THREE.Mesh;
    assert.ok(o?.isMesh, name);
    return { b: new THREE.Box3().setFromObject(o, true), tris: o.geometry.index!.count / 3 };
  };
  const cap = box('cap');
  const word = box('cap-word');
  assert.ok(cap.tris + word.tris < 8000, `${cap.tris + word.tris} triangles`);
  // On his crown (his head's from 1.07 to 1.32, 9 cm either side of the middle), the brim out in front
  assert.ok(cap.b.min.y > 1.23 && cap.b.min.y < 1.27, `the rim at ${cap.b.min.y}`);
  assert.ok(cap.b.max.y > 1.35 && cap.b.max.y < 1.4, `the top at ${cap.b.max.y}`);
  assert.ok(Math.abs(cap.b.min.x + cap.b.max.x) < 0.015, 'in the middle');
  assert.ok(cap.b.max.z > 0.17 && cap.b.min.z < -0.1, 'the brim in front, the back closed');
  // The word's box on the front panel, over the brim
  assert.ok(word.b.min.y > 1.29 && word.b.max.y < 1.345 && word.b.min.z > 0.06, 'the word on the front');
  assert.ok(Math.abs(word.b.min.x + word.b.max.x) < 0.015, 'the word in the middle');
});

test('the suit cut from his model: on the game\'s own bones, whole down the middle, its skirt never on the arms', async () => {
  const file = readFileSync('src/assets/models/degen-clothes.glb');
  await MeshoptDecoder.ready;
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer, '');
  gltf.scene.updateMatrixWorld(true);
  const points = (name: string) => {
    const o = gltf.scene.getObjectByName(name) as THREE.Mesh;
    assert.ok(o?.isMesh, name);
    const p = o.geometry.attributes.position;
    const arm = o.geometry.attributes.uv1;
    const at = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
    return { at, arm: at.map((_, i) => (arm ? arm.getX(i) : 0)), box: new THREE.Box3().setFromPoints(at), tris: o.geometry.index!.count / 3 };
  };
  const all = ['suit', 'cuff', 'buttons', 'trousers', 'shoes', 'gaiter', 'shades', 'lenses', 'chain'].map((n) => [n, points(n)] as const);
  const of = Object.fromEntries(all);
  const tris = all.reduce((a, [, v]) => a + v.tris, 0);
  assert.ok(tris < 32_000, `${tris} triangles`);
  // Each the same on both sides (but the tie's weave, which is only drawn)
  for (const [n, v] of all) assert.ok(Math.abs(v.box.min.x + v.box.max.x) < 0.004, `${n} in the middle: ${v.box.min.x} ${v.box.max.x}`);
  // The soles on the ground, the hems over the shoes, the trousers up inside the jacket, its collar at his neck
  assert.ok(Math.abs(of.shoes.box.min.y) < 0.004, `the soles at ${of.shoes.box.min.y}`);
  assert.ok(of.trousers.box.min.y < of.shoes.box.max.y - 0.02, 'the hem over the shoe');
  assert.ok(of.trousers.box.max.y > of.suit.box.min.y + 0.1, 'the waist inside the jacket');
  assert.ok(of.gaiter.box.min.y < of.suit.box.max.y - 0.03, 'the gaiter down in the collar');
  // The sleeve is the arm's, from under the armpit down; the body and its pocket flaps none of it
  let sleeve = 0;
  let body = 0;
  of.suit.at.forEach((v, i) => {
    const a = of.suit.arm[i];
    if (v.y < 0.83 && Math.abs(v.x) < 0.105) assert.ok(a < 0.01, `the body at ${v.toArray()} is ${a} arm`);
    if (v.y < 0.83) assert.ok(a < 0.01 || a > 0.99, `neither sleeve nor body at ${v.toArray()}: ${a}`);
    if (a > 0.99) sleeve++;
    if (a < 0.01) body++;
  });
  assert.ok(sleeve > 1000 && body > 3000, `${sleeve} on the sleeves, ${body} on the body`);
  assert.ok(of.cuff.arm.every((a) => a > 0.99), 'the cuffs with the sleeves');
});

test('his fingers: each part of the hand on its own finger bone, the two hands alike', () => {
  const most = (x: number, y: number, z: number) => {
    const w = fingerShare(x, y, z);
    const sum = w.reduce((a, b) => a + b, 0);
    assert.ok(sum >= 0 && sum <= 1 + 1e-9, `shares add to ${sum}`);
    const k = w.indexOf(Math.max(...w));
    return w[k] > 0.5 ? ['idx1', 'idx2', 'fin1', 'fin2', 'thb1', 'thb2'][k] : 'hand';
  };
  assert.equal(most(0.15, 0.5, 0.01), 'hand');
  assert.equal(most(0.142, 0.445, 0.047), 'idx1');
  assert.equal(most(0.112, 0.4, 0.047), 'idx2');
  assert.equal(most(0.142, 0.445, 0), 'fin1');
  assert.equal(most(0.112, 0.395, 0), 'fin2');
  assert.equal(most(0.1, 0.46, 0.056), 'thb2');
  const at = Object.fromEntries(fingerJoints());
  for (const b of ['idx1', 'idx2', 'fin1', 'fin2', 'thb1', 'thb2']) {
    const l = at[`${b}L`];
    const r = at[`${b}R`];
    assert.ok(l.x === -r.x && l.y === r.y && l.z === r.z, b);
  }
  // A fingertip each side: straightened the same way, its weight whole; a point of the thigh beside it left alone
  const r = {
    position: new Float32Array([0.112, 0.4, 0.047, -0.112, 0.4, 0.047, 0.112, 0.4, 0]),
    normal: new Float32Array([1, 0, 0, -1, 0, 0, 1, 0, 0]),
    tangent: null,
    skinIndex: new Uint16Array(12),
    skinWeight: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]),
    scale: 1,
    unmapped: [],
  };
  r.skinIndex.set([BONE_INDEX.handR], 0);
  r.skinIndex.set([BONE_INDEX.handL], 4);
  r.skinIndex.set([BONE_INDEX.legR], 8);
  withFingers(r);
  assert.ok(Math.abs(r.position[0] + r.position[3]) < 1e-6 && Math.abs(r.position[1] - r.position[4]) < 1e-6);
  assert.ok(r.position[0] > 0.13, `the tip straightened out: ${r.position[0]}`);
  assert.equal(r.skinIndex[0], BONE_INDEX.idx2R);
  assert.equal(r.skinIndex[4], BONE_INDEX.idx2L);
  for (const i of [0, 4, 8]) assert.ok(Math.abs(r.skinWeight.slice(i, i + 4).reduce((a, b) => a + b, 0) - 1) < 1e-6);
  assert.ok(Math.abs(r.position[6] - 0.112) < 1e-6);
});

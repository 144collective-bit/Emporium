// The player's own figure (docs/model-plan.md Phase 2): the reader of the project's .glb files (glb.ts) finds Degen's body, bones
// and clothes in them, and the model stands in only for outfits it wears (playerfig.ts)
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readGlb } from '../src/scripts/city3d/glb';
import { onModel, playerDegen, playerIn } from '../src/scripts/city3d/playerfig';
import { PLAYER, SOLDIER } from '../src/scripts/city3d/wardrobe';
import { holdOn, newPose } from '../src/scripts/city3d/skeleton';

const open = (name: string) => {
const b = readFileSync(new URL(`../src/assets/models/${name}.glb`, import.meta.url));
return readGlb(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
};

test("holds Degen's body on his bones", async () => {
  const { parts, joints } = await open('degen-base');
  assert.equal(parts.length, 1);
  const { attributes: a, index } = parts[0].geo;
  for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) assert.equal(a[k].count, a.position.count, k);
  assert.ok((index!.array as Uint16Array).every((i) => i < a.position.count));
  // (one root, every other joint under one before it, every inverse a real placing)
  assert.equal(joints.filter((j) => j.parent < 0).length, 1);
  for (const n of ['Hips', 'Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot']) assert.ok(joints.some((j) => j.name === n), n);
  const at = (n: string) => new THREE.Vector3().setFromMatrixPosition(joints.find((j) => j.name === n)!.inverse.clone().invert());
  assert.ok(at('Head').y > at('Hips').y);
  assert.ok(at('Hips').y > at('LeftFoot').y);
  for (let i = 0; i < a.skinWeight.count; i += 97) {
    const w = [0, 1, 2, 3].reduce((s, k) => s + a.skinWeight.getComponent(i, k), 0);
    assert.ok(Math.abs(w - 1) < 0.05, `weights ${w}`);
  }
});
test('holds his clothes, each placed on him', async () => {
  const { parts } = await open('degen-clothes');
  const names = parts.map((p) => p.name);
  for (const n of ['cap', 'suit', 'shades', 'shoes', 'gaiter', 'square', 'welt']) assert.ok(names.includes(n), n);
  const middle = (n: string) => {
    const p = parts.find((q) => q.name === n)!;
    const box = new THREE.Box3().setFromBufferAttribute(p.geo.attributes.position as THREE.BufferAttribute).applyMatrix4(p.matrix);
    return box.getCenter(new THREE.Vector3());
  };
  assert.ok(middle('cap').y > middle('shades').y);
  assert.ok(middle('shades').y > middle('gaiter').y);
  assert.ok(middle('gaiter').y > middle('suit').y);
  assert.ok(middle('suit').y > middle('shoes').y);
});
test('turns down a file that is none', async () => {
  await assert.rejects(readGlb(new ArrayBuffer(64)), /not a \.glb/);
});

test('is the model in his own outfits, the code figure as anyone else', () => {
  assert.equal(onModel(PLAYER), true);
  assert.equal(onModel({ ...PLAYER, kind: 'hoodie' }), true);
  assert.equal(onModel({ ...PLAYER, fists: true }), false);
  assert.equal(onModel(SOLDIER), false);
});
test('stands in as the code figure until the model has come', () => {
  assert.equal(playerIn(), false);
  const fig = playerDegen(PLAYER, 1);
  assert.ok(fig.rig.list.length > 0);
  fig.dispose();
});
test('closes his hands on a wheel, and turns them over the bars of a bike', () => {
  const p = newPose();
  holdOn(p, true);
  assert.ok(p.arms.every((a) => a.wrist!.roll > 1));
  // (off a bike and into a car: the palms face each other again)
  holdOn(p);
  assert.ok(p.arms.every((a) => a.wrist === undefined));
  assert.ok(Math.min(...p.grip!) > 0.5);
});

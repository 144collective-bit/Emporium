// A still city's crowd (character.ts `createCrowd()` with `still`, prefers-reduced-motion): everyone's put in place once,
// and only those the camera sees are drawn, picked again as it turns (`look()`). Drawn once and kept, the whole city's
// people were in every frame: 29 million triangles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CROWD_VIEW, createCrowd, type Outfit } from '../src/scripts/city3d/character';
import { cityOutfit } from '../src/scripts/city3d/crowdlook';
import { rng } from '../src/scripts/city3d/recipes';

const r = rng(5);
const OUTFITS: Outfit[] = Array.from({ length: 40 }, () => cityOutfit(r));
/** Forty people in a ring of 30 round the camera, the camera turned to `yaw` */
const at = (i: number): [number, number] => [Math.sin((i / 40) * Math.PI * 2) * 30, Math.cos((i / 40) * Math.PI * 2) * 30];
function lookTo(yaw: number, far = 500) {
  const cam = new THREE.PerspectiveCamera(50, 1.5, 0.1, far);
  cam.position.set(0, 1.4, 0);
  cam.lookAt(Math.sin(yaw), 1.2, Math.cos(yaw));
  cam.updateMatrixWorld();
  CROWD_VIEW.on = false;
  CROWD_VIEW.shadowOn = false;
  CROWD_VIEW.eye.copy(cam.position);
  CROWD_VIEW.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
}
const make = (still: boolean) => createCrowd(new THREE.Scene(), OUTFITS, { light: true, still });
type Crowd = ReturnType<typeof make>;
const place = (c: Crowd, n = OUTFITS.length) => {
  for (let i = 0; i < n; i++) c.set(i, at(i)[0], 0, at(i)[1], 0, 1, 'look', 0.25);
  c.commit();
};
/** Where the people drawn stand, each once */
const drawn = (c: Crowd) => {
  const m = new THREE.Matrix4();
  const out = new Set<string>();
  for (const mesh of c.meshes) for (let k = 0; k < mesh.count; k++) (mesh.getMatrixAt(k, m), out.add(`${m.elements[12].toFixed(2)},${m.elements[14].toFixed(2)}`));
  return out;
};
const key = (i: number) => `${at(i)[0].toFixed(2)},${at(i)[1].toFixed(2)}`;

test('only the people in view are drawn, picked again as the view turns, and nobody moves', () => {
  const c = make(true);
  lookTo(0);
  place(c);
  const ahead = drawn(c);
  assert.ok(ahead.size > 3 && ahead.size < 20, `${ahead.size} of 40 drawn`);
  assert.ok(ahead.has(key(0)) && !ahead.has(key(20)));
  lookTo(Math.PI);
  c.look();
  const behind = drawn(c);
  assert.ok(behind.has(key(20)) && !behind.has(key(0)));
  assert.ok(behind.size > 3 && behind.size < 20);
  for (const k of [...ahead, ...behind]) assert.ok(OUTFITS.some((_, i) => key(i) === k), `someone moved to ${k}`);
  // (round and back: the same people as at first, however often it's asked)
  lookTo(0);
  for (let n = 0; n < 5; n++) c.look();
  assert.deepEqual([...drawn(c)].sort(), [...ahead].sort());
});

test("placed again (a district's people come in): only who's there now", () => {
  const c = make(true);
  lookTo(Math.PI);
  place(c);
  assert.ok(drawn(c).has(key(20)));
  place(c, 15);
  c.look();
  assert.ok(!drawn(c).has(key(20)), 'someone who has gone is still drawn');
});

test('a crowd not told to stand still, and no view set: everyone, as before', () => {
  const c = make(false);
  lookTo(0);
  place(c);
  assert.equal(drawn(c).size, 40);
});

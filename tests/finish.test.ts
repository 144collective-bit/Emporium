/** The finishing move (docs/multiplayer-plan.md "PvP rules"): only from close behind, with room for it; how it's drawn */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createDegen, lookOutfit } from '../src/scripts/city3d/character';
import { FINISH, behind, graspAt, heardAt, heardFrom, pace, roomFor, stepLoud } from '../src/scripts/city3d/finish';
import { poseFinish } from '../src/scripts/city3d/finishview';
import { FIGURE_SCALE } from '../src/scripts/city3d/figure';
import { GAITS } from '../src/scripts/city3d/movesim';
import type { Stood } from '../src/scripts/city3d/pvp-sim';
import { cleanLook } from '../src/scripts/net/profile-data';

const them: Stood = { x: 10, y: 0.15, z: 20, face: 0.7 };
/** Somebody `d` tiles off them, `round` from straight behind, looking `aside` from straight at them */
const from = (d: number, round = 0, aside = 0): Stood => {
  const a = them.face + Math.PI + round;
  return { x: them.x + Math.sin(a) * d, y: them.y, z: them.z + Math.cos(a) * d, face: a + Math.PI + aside };
};

test('from close behind, facing them, and from nowhere else', () => {
  assert.ok(behind(from(0.6), them));
  assert.ok(behind(from(0.6, 0.9), them) && behind(from(0.6, -0.9), them));
  for (const [round, why] of [[Math.PI, 'in front'], [Math.PI / 2, 'beside'], [-Math.PI / 2, 'the other side']] as const) assert.ok(!behind(from(0.6, round), them), why);
  assert.ok(!behind(from(FINISH.reach + 0.05), them), 'too far');
  assert.ok(!behind(from(0.6, 0, Math.PI), them), 'his back to them');
  assert.ok(!behind({ ...from(0.6), y: them.y + 1 }, them), 'on another floor');
  // (whichever way round the compass they face)
  for (let f = -7; f < 7; f += 0.5) {
    const t = { ...them, face: f };
    assert.ok(behind({ ...graspAt(t), x: t.x - Math.sin(f) * 0.5, z: t.z - Math.cos(f) * 0.5 }, t));
  }
});

test('running up is heard, louder the nearer and the faster; a walk, a crouch and aiming are not', () => {
  for (const slow of [0, 0.43, GAITS.walk, 1.09]) assert.equal(stepLoud(slow, 0.5), 0, String(slow));
  assert.ok(stepLoud(GAITS.run, FINISH.reach) > 0.4, 'a run, at arm’s length');
  assert.ok(stepLoud(GAITS.sprint, FINISH.reach) > stepLoud(GAITS.run, FINISH.reach));
  assert.ok(stepLoud(GAITS.run, 2) > stepLoud(GAITS.run, 4));
  assert.ok(stepLoud(GAITS.run, 8.5) > 0 && stepLoud(GAITS.run, 9.5) === 0);
  assert.ok(stepLoud(GAITS.sprint, 12.5) > 0 && stepLoud(GAITS.sprint, 13.5) === 0);
  assert.ok(stepLoud(50, 0) <= 1);
});

test('how fast they are going is by the server clock, however unevenly their moves came in', () => {
  // (20 moves a second into 15 snapshots: one or two moves in each)
  const going = (v: number) => Array.from({ length: 12 }, (_, i) => ({ t: i / 15, x: 0, z: (Math.floor((i / 15) * 20) / 20) * v }));
  for (const v of [GAITS.walk, GAITS.run, GAITS.sprint]) assert.ok(Math.abs(pace(going(v)) - v) < v * 0.2, `${v}: ${pace(going(v))}`);
  assert.equal(stepLoud(pace(going(GAITS.walk)), 1), 0);
  assert.ok(stepLoud(pace(going(GAITS.run)), 1) > 0);
  assert.equal(pace([]), 0);
  assert.equal(pace([{ t: 1, x: 0, z: 0 }]), 0);
  assert.equal(pace([{ t: 1, x: 0, z: 0 }, { t: 1.07, x: 80, z: 0 }]), 0, 'a jump');
});

test('a step is heard from the side it is on, whichever way he looks, and from behind', () => {
  for (let yaw = -7; yaw < 7; yaw += 0.35) {
    // (the camera's own right and forward, as three.js turns them)
    const cam = new THREE.PerspectiveCamera();
    cam.rotation.set(0.6, yaw, 0, 'YXZ');
    cam.updateMatrixWorld();
    const [rx, rz] = [cam.matrixWorld.elements[0], cam.matrixWorld.elements[2]];
    const look = cam.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const at = (right: number, ahead: number) => heardFrom(rx * right + look.x * ahead, rz * right + look.z * ahead, rx, rz);
    assert.ok(at(3, 0).pan > 0.85 && at(-3, 0).pan < -0.85, `sides ${yaw}`);
    assert.ok(Math.abs(at(0, 3).pan) < 1e-6 && Math.abs(at(0, -3).pan) < 1e-6);
    assert.ok(at(0, 3).back === 0 && at(0, -3).back > 0.99 && at(3, 0).back < 1e-6, `behind ${yaw}`);
    assert.ok(at(2, -2).pan > 0.5 && at(2, -2).back > 0.5, 'over his right shoulder');
  }
  // (never all in one ear, and no jump across as they brush past)
  for (const d of [0, 0.01, 0.5, 2, 9]) assert.ok(Math.abs(heardFrom(d, 0, 1, 0).pan) <= 0.9);
  assert.ok(Math.abs(heardFrom(0.03, 0, 1, 0).pan - heardFrom(-0.03, 0, 1, 0).pan) < 0.1);
  assert.deepEqual(heardFrom(0, 0, 1, 0), { pan: 0, back: 0 });
  // The same by a camera (its right along x), with how far off, up and down too
  const cam = { position: { x: 1, y: 2, z: 3 }, matrixWorld: { elements: [1, 0, 0] } };
  const h = heardAt(cam, { x: 4, y: 2, z: 7 });
  assert.equal(h.dist, 5);
  assert.deepEqual({ pan: h.pan, back: h.back }, heardFrom(3, 4, 1, 0));
  assert.equal(heardAt(cam, { x: 1, y: 6, z: 3 }).dist, 4);
});

test('a wall between them, or none of the room he needs, and it cannot be done', () => {
  const me = from(0.7);
  const wall = (at: number) => (_f: unknown, d: { x: number; z: number }, max: number) => (Math.sin(them.face) * d.x + Math.cos(them.face) * d.z < 0 ? Math.min(max, at) : max);
  assert.ok(roomFor(me, them, wall(99)));
  assert.ok(!roomFor(me, them, wall(0.5)), 'between');
  assert.ok(!roomFor({ ...graspAt(them) }, them, wall(FINISH.gap + 0.05)), 'their back to a wall');
});

test('his hands are on their head, all through it', () => {
  const look = cleanLook({});
  const [a, b] = [graspAt(them), them].map((s) => {
    const f = createDegen(lookOutfit(look));
    f.g.scale.setScalar(FIGURE_SCALE);
    f.g.position.set(s.x, s.y, s.z);
    f.g.rotation.y = s.face;
    return f;
  });
  for (let t = 0.25; t < FINISH.snap; t += 0.05) {
    poseFinish(a, b, t, false);
    a.g.updateMatrixWorld(true);
    b.g.updateMatrixWorld(true);
    const head = b.rig.bones.head.localToWorld(new THREE.Vector3(0, 0.1, 0.02));
    for (const h of a.hands) {
      const d = h.getWorldPosition(new THREE.Vector3()).distanceTo(head);
      assert.ok(d < 0.17, `${t.toFixed(2)}: a hand ${d.toFixed(3)} off`);
    }
  }
});

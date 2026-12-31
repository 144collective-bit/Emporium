// His hands on a car's steering wheel (wheelgrip.ts, car models plan Phase
// 2f): on the rim in every car however far it's turned, his wrists within
// what a wrist does, nothing jumping as it turns, and the wheel easing after
// the steering at any frame rate.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { INTERIORS, IN_CAR } from '../src/scripts/city3d/carinside.ts';
import { HIP_HEIGHT, makeSkeleton, newPose, poseSkeleton, torsoFrame } from '../src/scripts/city3d/skeleton.ts';
import * as bones from '../src/scripts/city3d/skeleton.ts';
import * as grip from '../src/scripts/city3d/wheelgrip.ts';
import { DOWN, HOLD, REST, UP, closeHands, handOn, holdWheel, turnWheel } from '../src/scripts/city3d/wheelgrip.ts';

/** Sit him in `n`'s seat with the wheel turned; each hand's hold (the rim's middle, as his hand has it) in the wheel's frame */
function sit(n: (typeof INTERIORS)['super'], turn: number) {
  const p = newPose();
  p.lean = -n.recline * 0.8;
  p.twist = -turn * 0.05;
  const g = new THREE.Matrix4().compose(
    new THREE.Vector3(n.hip[0], n.hip[1] - HIP_HEIGHT * IN_CAR, n.hip[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)),
    new THREE.Vector3(IN_CAR, IN_CAR, IN_CAR)
  );
  const wheel = new THREE.Matrix4().compose(new THREE.Vector3(...n.wheel), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -n.wheelTilt)), new THREE.Vector3(1, 1, 1));
  holdWheel(p, g.clone().multiply(torsoFrame(p, new THREE.Matrix4())).invert().multiply(wheel), n.wheelR, turn);
  const sk = makeSkeleton();
  poseSkeleton(sk, p);
  closeHands(sk.bones, turn);
  sk.root.updateMatrixWorld(true);
  const back = wheel.clone().invert().multiply(g);
  const at = [sk.bones.handL, sk.bones.handR].map((h, i) => new THREE.Vector3((i ? -1 : 1) * HOLD.x, HOLD.y, 0).applyMatrix4(h.matrixWorld).applyMatrix4(back));
  return { p, at };
}
const TURNS = Array.from({ length: 33 }, (_, i) => (i - 16) / 10);

test('its palm and wrist are the skeleton\'s', () => {
  for (const k of ['PALM_Y', 'PALM_Z', 'WRIST_Y', 'WRIST_Z'] as const) assert.equal(grip[k], bones[k]);
});

test('his hands stay round the rim in every car, however far the wheel is turned', () => {
  for (const [id, n] of Object.entries(INTERIORS))
    for (const turn of TURNS) {
      const { at } = sit(n, turn);
      for (const [i, h] of at.entries()) {
        assert.ok(Math.abs(h.x) < 0.012, `${id} at ${turn}: hand ${i} ${h.x.toFixed(3)} off the wheel's plane`);
        assert.ok(Math.abs(Math.hypot(h.y, h.z) - n.wheelR) < 0.012, `${id} at ${turn}: hand ${i} ${(Math.hypot(h.y, h.z) - n.wheelR).toFixed(3)} off the rim`);
        assert.ok(i ? h.z < 0.02 : h.z > -0.02, `${id} at ${turn}: his arms don't cross`);
      }
    }
});

test("his wrists bend no more than a wrist does, and nothing jumps as it turns", () => {
  for (const [id, n] of Object.entries(INTERIORS)) {
    let last: number[] | null = null;
    for (const turn of TURNS) {
      const { p, at } = sit(n, turn);
      for (const a of p.arms) assert.ok(Math.abs(a.wrist!.bend) < 0.8 && Math.abs(a.wrist!.flex ?? 0) < 0.6, `${id} at ${turn}: bend ${a.wrist!.bend.toFixed(2)}, flex ${a.wrist!.flex?.toFixed(2)}`);
      const now = [...at.flatMap((h) => h.toArray()), ...p.arms.flatMap((a) => [a.fwd * 0.05, a.out * 0.05, a.bend * 0.05])];
      if (last) for (const [k, v] of now.entries()) assert.ok(Math.abs(v - last[k]) < 0.03, `${id} at ${turn}: a jump of ${Math.abs(v - last[k]).toFixed(3)}`);
      last = now;
    }
  }
});

test('a hand goes with the rim, then eases to a stop as it runs on through', () => {
  for (const i of [0, 1] as const) {
    assert.equal(handOn(i, 0).at, REST);
    assert.ok(handOn(i, 0.3).slip < 1e-9 && handOn(i, -0.3).slip < 1e-9, 'held firm on a gentle turn');
    for (const t of TURNS) assert.ok(handOn(i, t).at < REST + UP && handOn(i, t).at > REST - DOWN);
  }
  assert.ok(handOn(1, 0.4).at > REST && handOn(0, 0.4).at < REST, 'turned right, his left hand goes up');
});

test('the wheel eases after the steering without overshooting, the same at any frame rate', () => {
  const run = (hz: number) => {
    const s = { at: 0, v: 0 };
    let most = 0;
    for (let i = 0; i < hz * 0.2; i++) most = Math.max(most, turnWheel(s, 1.6, 1 / hz));
    const early = s.at;
    for (let i = 0; i < hz; i++) most = Math.max(most, turnWheel(s, 1.6, 1 / hz));
    return { early, end: s.at, most };
  };
  const [slow, fast] = [run(20), run(120)];
  assert.ok(Math.abs(slow.early - fast.early) < 1e-6 && fast.early > 1.1);
  for (const r of [slow, fast]) assert.ok(Math.abs(r.end - 1.6) < 1e-3 && r.most <= 1.6 + 1e-9);
  const s = { at: 0, v: 0 };
  assert.ok(turnWheel(s, 1.6, 1 / 60) < 0.06, 'it starts gently');
});

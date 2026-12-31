// Crouching, online (docs/multiplayer-plan.md "Crouching"): others see it and the server's shapes follow it. The
// boxes are held to the body as animator.ts draws it; behind a car a crouched head is out of the line of fire,
// and nobody shoots over what they're crouched right down behind; only on foot, on the ground.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyTo, createAnimator } from '../src/scripts/city3d/animator';
import { CARS } from '../src/scripts/city3d/carspec';
import { coverFrom, rayParked } from '../src/scripts/city3d/cover';
import { exposed } from '../src/scripts/city3d/grenade';
import { newMove, stepMove } from '../src/scripts/city3d/movesim';
import { CHEST, EYE, LOW, ZONE, at, clearShot, heightOf, hitBody, type Low, type Track } from '../src/scripts/city3d/pvp-sim';
import { FIGURE_SCALE, makeSkeleton, newPose, poseSkeleton } from '../src/scripts/city3d/skeleton';
import { FLAG, lowOf, modeBits } from '../src/scripts/net/protocol';
import { allMocap } from './mocapdata';

const DT = 1 / 60;
const data = allMocap();

/** The head's middle (scale 1) as drawn, crouched or not, still or crouch-walking, with a gun up or empty hands: averaged */
function head(crouch: number, speed: number, gun: boolean) {
  const an = createAnimator(data);
  const m = newMove(0);
  const sk = makeSkeleton();
  const v = new THREE.Vector3();
  const sum = new THREE.Vector3();
  let n = 0;
  let knee = 1;
  for (let i = 0, z = 0; i < 60 * 5; i++) {
    stepMove(m, 0, speed, true, DT, 0);
    z += m.vz * DT;
    an.update({ dt: DT, x: 0, y: 0, z, move: m, gx: 0, gz: speed, scale: FIGURE_SCALE, ground: () => 0, sprint: 0, faceGoal: 0, crouch });
    if (i < 120) continue;
    poseSkeleton(sk, newPose());
    applyTo(sk, an.rot, an.hips, 1, gun ? 1 : 0, 0);
    sk.bones.hips.updateWorldMatrix(true, true);
    sum.add(v.setFromMatrixPosition(sk.bones.head.matrixWorld));
    for (const s of ['shinL', 'shinR'] as const) knee = Math.min(knee, v.setFromMatrixPosition(sk.bones[s].matrixWorld).y);
    n++;
  }
  assert.ok(knee > 0.04, `a knee ${knee.toFixed(3)} off the ground (${crouch ? 'crouched' : 'up'} at ${speed})`);
  return sum.divideScalar(n);
}

test('the crouched hit shapes come down, and forward, as far as the drawn body does', () => {
  const up = head(0, 0, true);
  for (const [low, speed, gun] of [[1, 0, true], [1, 0, false], [1, 0.43, true], [2, 0.43, false]] as const) {
    const h = head(1, speed, gun);
    const say = `${low} at ${speed}${gun ? ' armed' : ''}: down ${(up.y - h.y).toFixed(3)}, forward ${(h.z - up.z).toFixed(3)}`;
    assert.ok(Math.abs(up.y - h.y - LOW[low].drop) < 0.06, say);
    assert.ok(Math.abs(h.z - up.z - LOW[low].fwd) < 0.1, say);
  }
});

const Z = { x: 0, y: 0, z: 1 };
test('a shot where a standing head would be goes over somebody crouched; lower, it finds the head, then the body', () => {
  const shoot = (h: number, low: Low) => hitBody({ x: 0, y: h * FIGURE_SCALE, z: 0 }, Z, 20, { x: 0, y: 0, z: 5, face: Math.PI, low });
  assert.equal(shoot(1.25, 0)?.zone, ZONE.head);
  assert.equal(shoot(1.25, 1), null);
  assert.equal(shoot(1.0, 0)?.zone, ZONE.body);
  assert.equal(shoot(1.05, 1), null);
  assert.equal(shoot(0.85, 1)?.zone, ZONE.head);
  assert.equal(shoot(0.55, 1)?.zone, ZONE.body);
  assert.equal(shoot(0.95, 2), null);
  // (hunched: the head's ahead of the feet, towards the shooter here)
  assert.ok(shoot(0.8, 2)!.dist < shoot(0.8, 1)!.dist - 0.1);
});

test("crouched behind any car, the lowest too, your head is out of the line of fire; standing behind a low one, it isn't", () => {
  const me = { x: 0, y: 0, z: -3 };
  const shoot = (id: string, low: Low, up: number) => {
    const car = [{ k: 'car', id, paint: 'cream', at: [0, 0, 3, Math.PI / 2] }] as unknown as Parameters<typeof rayParked>[3];
    const eye = { x: 0, y: EYE, z: me.z };
    const them = { x: 0, y: 0, z: 3.75, face: Math.PI, low };
    const d = new THREE.Vector3(0, heightOf(up * FIGURE_SCALE, low) - eye.y, them.z - eye.z).normalize();
    const h = hitBody(eye, d, 20, them)!;
    return h.zone === ZONE.head && coverFrom(me, eye, d, h.dist, [...car]) >= h.dist;
  };
  // (at the middle of the head, and near the top of it)
  for (const id of Object.keys(CARS)) for (const up of [1.17, 1.28]) assert.ok(!shoot(id, 1, up), `${id} at ${up}`);
  for (const id of ['hatch', 'coupe', 'super']) assert.ok(shoot(id, 0, 1.17), id);
});

/** A wall across z = 1, `top` high */
const wallOf = (top: number) => (f: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, max: number) => {
  const t = (1 - f.z) / d.z;
  return t > 0 && t < max && f.y + d.y * t < top ? t : max;
};
test("crouched right down behind a wall you can stand and shoot over, you can't shoot over it", () => {
  const them = { x: 0, y: CHEST, z: 6 };
  const wall = wallOf(1.05 * FIGURE_SCALE);
  assert.ok(clearShot({ x: 0, y: 0, z: 0.5 }, them, wall));
  assert.ok(!clearShot({ x: 0, y: 0, z: 0.5, low: 1 }, them, wall));
});

test('a low wall shelters more of somebody crouched from a blast', () => {
  const wall = wallOf(1.02 * FIGURE_SCALE);
  const from = { x: 0, y: 0.8 * FIGURE_SCALE, z: 0 };
  assert.ok(exposed(from, { x: 0, y: 0, z: 1.3, low: 1 }, wall) < exposed(from, { x: 0, y: 0, z: 1.3 }, wall));
});

test('low only on foot, on the ground; and as it was when the shooter saw it', () => {
  const walk = modeBits('walk') | FLAG.low;
  assert.equal(lowOf(modeBits('walk'), 0), 0);
  assert.equal(lowOf(walk, 0), 1);
  assert.equal(lowOf(walk, 0.4), 2);
  assert.equal(lowOf(walk | FLAG.armed, 0.4), 1);
  assert.equal(lowOf(walk | FLAG.air, 0), 0);
  assert.equal(lowOf(modeBits('drive') | FLAG.low, 5), 0);
  const all = Object.values(FLAG).reduce((a, b) => a + b, 0);
  assert.equal(all & (7 << 8), 0, 'clear of the mode');
  const s = (t: number, low: Low): Track => ({ t, x: 0, y: 0, z: 0, face: 0, flags: 0, low });
  const was = [s(0, 0), s(1, 1)];
  assert.equal(at(was, 0.2, () => false)!.low, 0);
  assert.equal(at(was, 0.8, () => false)!.low, 1);
});

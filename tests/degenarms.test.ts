// Degen's drawn arms at his own length (degenarms.ts) on the game's bones: natural hanging, on the thing when holding.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARM_BONES, ELBOW_UP, OWN, WRIST_UP, fitArm, lift, shorten } from '../src/scripts/city3d/degenarms';
import { BONE_INDEX, HIP_Y, REST, UPPER_ARM, WRIST_Y, WRIST_Z, makeSkeleton, newPose, poseSkeleton, reachArm, type Pose } from '../src/scripts/city3d/skeleton';

const at = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m);
/** The right arm of a pose fitted: shoulder, the game's hand, the drawn elbow and hand, where the forearm's own end is */
function fit(p: Pose, hold: number, scale = 1) {
  const sk = makeSkeleton();
  sk.root.scale.setScalar(scale);
  poseSkeleton(sk, p);
  sk.root.updateMatrixWorld(true);
  const arm = new THREE.Matrix4();
  const fore = new THREE.Matrix4();
  const move = new THREE.Vector3();
  const { armR, foreR, handR } = sk.bones;
  fitArm(armR.matrixWorld, foreR.matrixWorld, handR.matrixWorld, hold, arm, fore, move);
  const hand = at(handR.matrixWorld);
  return {
    shoulder: at(armR.matrixWorld),
    hand,
    drawn: hand.clone().add(move),
    elbow: at(fore),
    armEnd: new THREE.Vector3(0, -OWN.upper, 0).applyMatrix4(arm),
    foreEnd: new THREE.Vector3(0, OWN.wristY, WRIST_Z).applyMatrix4(fore),
  };
}
/** The arm's a whole: the upper arm ends at the elbow, the forearm at the hand */
const whole = (f: ReturnType<typeof fit>, off = 1e-3) => {
  assert.ok(f.armEnd.distanceTo(f.elbow) < 1e-6, 'the elbow whole');
  assert.ok(f.foreEnd.distanceTo(f.drawn) < off, `the wrist ${f.foreEnd.distanceTo(f.drawn)} apart`);
};

test('hanging, his wrist is by the top of his legs, not down his thighs', () => {
  const f = fit(newPose(), 0);
  whole(f);
  assert.ok(f.hand.y < HIP_Y - 0.08, `the game's at ${f.hand.y}`);
  assert.ok(f.drawn.y > HIP_Y - 0.01 && f.drawn.y < HIP_Y + 0.04, `his at ${f.drawn.y}`);
});

test("holding on, his hand is where the game's is: the elbow straighter first, the arm longer only out of reach", () => {
  for (const [x, y, z, long] of [
    [0.1, 0.2, 0.24, false],
    [0.16, 0.36, 0.42, true],
  ] as const)
    for (const scale of [1, 0.66]) {
      const p = newPose();
      reachArm(p, 1, new THREE.Vector3(x, y, z));
      const f = fit(p, 1, scale);
      whole(f, 0.005);
      assert.ok(f.drawn.distanceTo(f.hand) < 1e-6);
      const upper = f.elbow.distanceTo(f.shoulder) / scale;
      if (long) assert.ok(upper > OWN.upper + 0.01 && upper < UPPER_ARM + 0.01, `${upper}`);
      else assert.ok(Math.abs(upper - OWN.upper) < 1e-6, `${upper}`);
    }
});

test('letting go is smooth: never a jump from one share of the hold to the next', () => {
  for (const pose of [{ fwd: 0, out: 0.08, bend: 0 }, { fwd: 1.5, out: 0.1, bend: 0.02 }, { fwd: 0.5, out: 0.3, bend: 1.6 }]) {
    const p = newPose();
    Object.assign(p.arms[1], pose);
    let last = fit(p, 0);
    for (let k = 1; k <= 50; k++) {
      const f = fit(p, k / 50);
      whole(f, 0.005);
      assert.ok(f.drawn.distanceTo(last.drawn) < 0.004 && f.elbow.distanceTo(last.elbow) < 0.02, `at ${k / 50}: ${f.elbow.distanceTo(last.elbow)}`);
      last = f;
    }
  }
});

test("a shape at rest is lifted by its share of the arm: the shoulder stays, the elbow and the hand on his own joints", () => {
  assert.equal(lift(REST.shoulderY + 0.02), 0);
  assert.ok(Math.abs(lift(REST.elbowY) - ELBOW_UP) < 1e-9);
  assert.ok(Math.abs(lift(REST.elbowY + WRIST_Y) - WRIST_UP) < 1e-9);
  assert.ok(Math.abs(lift(0.3) - WRIST_UP) < 1e-9, 'the fingers with the hand');
  const g = new THREE.BufferGeometry();
  const y = REST.elbowY + WRIST_Y;
  g.setAttribute('position', new THREE.Float32BufferAttribute([0.16, y, 0, 0.1, y, 0, 0.13, y, 0], 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([ARM_BONES[1].hand[0], 0, 0, 0, BONE_INDEX.legR, 0, 0, 0, ARM_BONES[1].fore, BONE_INDEX.legR, 0, 0], 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 0.5, 0.5, 0, 0], 4));
  shorten(g);
  const p = g.attributes.position;
  assert.ok(Math.abs(p.getY(0) - y - WRIST_UP) < 1e-6 && Math.abs(p.getY(1) - y) < 1e-6 && Math.abs(p.getY(2) - y - WRIST_UP / 2) < 1e-6);
});

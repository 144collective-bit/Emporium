// Degen's drawn arms at his own length (degenarms.ts) on the game's bones: natural hanging, on the thing when holding.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARM_BONES, ELBOW_UP, OWN, WRIST_UP, fitArm, lift, ownArms, shorten } from '../src/scripts/city3d/degenarms';
import { CLIP_ROWS, CROWD_BONES, bakeCrowdClips, setCrowdCapture, type CrowdClip } from '../src/scripts/city3d/crowdclips';
import { copyPose, createLocomotion } from '../src/scripts/city3d/locomotion';
import { idlePose, walkPose } from '../src/scripts/city3d/poses';
import { ARMS, BONE_INDEX, HIP_Y, REST, UPPER_ARM, WRIST_Y, WRIST_Z, makeSkeleton, newPose, poseSkeleton, reachArm, type Pose } from '../src/scripts/city3d/skeleton';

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

/** A code body with these arms, posed: where the drawn right wrist and knuckles are, and the game's wrist */
function body(pose: Partial<Pose['arms'][1]>, grip: number, reach?: THREE.Vector3) {
  const sk = makeSkeleton();
  sk.root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(sk.list);
  const p = newPose();
  Object.assign(p.arms[1], pose);
  if (reach) reachArm(p, 1, reach);
  const own = sk.bones.handR;
  const cup = new THREE.Object3D();
  own.add(cup);
  ownArms(sk, skeleton, p, false);
  poseSkeleton(sk, p, [grip, grip]);
  sk.root.updateMatrixWorld(true);
  skeleton.update();
  // (a point of the shape at rest, by a bone's matrix)
  const drawn = (b: 'armR' | 'foreR' | 'handR', at: THREE.Vector3) => at.clone().applyMatrix4(new THREE.Matrix4().fromArray(skeleton.boneMatrices!, BONE_INDEX[b] * 16));
  const wrist = new THREE.Vector3(0.158, REST.elbowY + WRIST_Y, WRIST_Z);
  const elbow = new THREE.Vector3(0.158, REST.elbowY, 0);
  return { game: at(own.matrixWorld), cup: at(cup.matrixWorld), hand: drawn('handR', wrist), foreEnd: drawn('foreR', wrist), elbow: drawn('foreR', elbow), armEnd: drawn('armR', elbow) };
}

test('any body: the shapes on the game\'s arm drawn whole on the shorter one, what it carries with it', () => {
  for (const pose of [{}, { fwd: 1.1, out: 0.3, bend: 1.2 }]) {
    const b = body(pose, 0.3);
    assert.ok(b.armEnd.distanceTo(b.elbow) < 1e-6 && b.foreEnd.distanceTo(b.hand) < 1e-3, `${b.foreEnd.distanceTo(b.hand)}`);
    assert.ok(b.cup.distanceTo(b.hand) < 1e-6);
    assert.ok(b.hand.distanceTo(b.game) > 0.08);
  }
  const held = body({}, 0.6, new THREE.Vector3(0.1, 0.2, 0.24));
  assert.ok(held.hand.distanceTo(held.game) < 1e-6);
});

test("a fist that's up is where the fight has it; hanging, or an open hand, the arm's his own", () => {
  for (const [fwd, bend] of [[1.5, 0.02], [0.9, 1.9], [2.2, 0.8]]) {
    const b = body({ fwd, bend }, 1);
    assert.ok(b.hand.distanceTo(b.game) < 1e-6, `${fwd}: ${b.hand.distanceTo(b.game)}`);
    assert.ok(body({ fwd, bend }, 0.3).hand.distanceTo(b.game) > 0.05);
  }
  const low = body({}, 1);
  assert.ok(low.hand.y > HIP_Y - 0.01, `${low.hand.y}`);
});

test("letting go of something close by: the walk, the idle and the rest don't leave the hand holding", () => {
  const near = new THREE.Vector3(0.1, 0.2, 0.24);
  for (const pose of [(p: Pose) => walkPose(p, 0.4, 1, 0), (p: Pose) => idlePose(p, 1), (p: Pose) => copyPose(createLocomotion().pose, p)]) {
    const p = newPose();
    reachArm(p, 1, near);
    assert.ok(p.arms[1].reach !== undefined);
    pose(p);
    assert.equal(p.arms[1].reach, undefined);
  }
});

test("the crowd's rows: walking arms shorter, a hand at the phone or on the bars where it was", () => {
  const was = { ...ARMS };
  delete ARMS.crowd;
  setCrowdCapture(null);
  const old = bakeCrowdClips().slice();
  Object.assign(ARMS, was);
  setCrowdCapture(null);
  const now = bakeCrowdClips();
  setCrowdCapture(null);
  const wrist = new THREE.Vector3(0.158, REST.elbowY + WRIST_Y, WRIST_Z);
  const hand = (data: Float32Array, clip: CrowdClip) => wrist.clone().applyMatrix4(new THREE.Matrix4().fromArray(data, (CLIP_ROWS[clip] * CROWD_BONES + BONE_INDEX.handR) * 16));
  for (const c of ['walk', 'idle', 'march'] as const) assert.ok(hand(now, c).y - hand(old, c).y > 0.05, c);
  for (const c of ['phone', 'ride', 'row', 'eat', 'golf'] as const) assert.ok(hand(now, c).distanceTo(hand(old, c)) < 1e-5, c);
});

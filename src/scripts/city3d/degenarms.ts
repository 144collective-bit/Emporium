/*
 * Degen's arms at his own length (docs/model-plan.md Phase 5). The game's
 * arm is a third longer than the model's own, so pulled onto the game's
 * joints his hands hung by his knees. Only what's drawn is shortened: the
 * bones stay the game's, so whatever poses them, holds on to things or is
 * measured by them (guns, wheels, climbs, the first person's arms) is as it
 * was.
 *
 * - `shorten()`: a shape at rest (his body, a garment) on the shorter arm,
 *   by how much of each point is the arm's.
 * - `fitArm()`: each frame, where the drawn arm goes. Hanging or swinging,
 *   the game's turns on the shorter arm; `hold`ing on to something, the
 *   hand exactly where the game's is, the elbow straighter for it, and only
 *   what's still out of reach is made up by stretching the arm.
 */
import * as THREE from 'three';
import { ARMS, BONE_INDEX, REST, UPPER_ARM, WRIST_Y, WRIST_Z, type BoneName, type Pose, type Skeleton } from './skeleton';

/** His own upper arm, and his wrist down the forearm (the model's, at the figure's scale) */
export const OWN = { upper: 0.177, wristY: -0.177 };
/** How much higher his elbow and his wrist are at rest than the game's */
export const ELBOW_UP = UPPER_ARM - OWN.upper;
export const WRIST_UP = ELBOW_UP + OWN.wristY - WRIST_Y;
const FORE = Math.hypot(OWN.wristY, WRIST_Z);
/** A held arm stretches past this much of its length */
const FULL = 0.998;

const HAND = ['hand', 'idx1', 'idx2', 'fin1', 'fin2', 'thb1', 'thb2'] as const;
/** Each side's bones: the arm's, the forearm's, the hand and its fingers (indices in BONES) */
export const ARM_BONES = (['L', 'R'] as const).map((S) => ({
  arm: BONE_INDEX[`arm${S}`],
  fore: BONE_INDEX[`fore${S}`],
  hand: HAND.map((b) => BONE_INDEX[`${b}${S}` as BoneName]),
}));
const OF_ARM = new Set(ARM_BONES.flatMap((a) => [a.arm, a.fore, ...a.hand]));

/** How far up a point of the arm at rest goes, by its height */
export function lift(y: number) {
  const elbow = REST.shoulderY - UPPER_ARM;
  const wrist = elbow + WRIST_Y;
  if (y >= REST.shoulderY) return 0;
  if (y >= elbow) return (ELBOW_UP * (REST.shoulderY - y)) / UPPER_ARM;
  return ELBOW_UP + (WRIST_UP - ELBOW_UP) * Math.min(1, (elbow - y) / (elbow - wrist));
}

/** A shape skinned at rest on the game's bones, moved (in place) onto the shorter arm */
export function shorten(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  const idx = g.attributes.skinIndex;
  const wt = g.attributes.skinWeight;
  for (let i = 0; i < p.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (OF_ARM.has(idx.getComponent(i, k))) w += wt.getComponent(i, k);
    if (w) p.setY(i, p.getY(i) + w * lift(p.getY(i)));
  }
  return g;
}

const A = new THREE.Vector3();
const E = new THREE.Vector3();
const W = new THREE.Vector3();
const E2 = new THREE.Vector3();
const T = new THREE.Vector3();
const n = new THREE.Vector3();
const pole = new THREE.Vector3();
const u = new THREE.Vector3();
const v = new THREE.Vector3();
const q = new THREE.Quaternion();
const m = new THREE.Matrix4();

/** `out`: `from`'s turn, turned on by what takes direction `a` to `b`, `k` times as long down the bone, at `at` */
function lay(out: THREE.Matrix4, from: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, k: number, at: THREE.Vector3) {
  q.setFromUnitVectors(u.copy(a).normalize(), v.copy(b).normalize());
  out.copy(from).setPosition(0, 0, 0).premultiply(m.makeRotationFromQuaternion(q));
  const e = out.elements;
  for (let i = 4; i < 7; i++) e[i] *= k;
  out.setPosition(at);
}

/**
 * The drawn arm from the game's (`arm`, `fore`, `hand`: the bones' matrices,
 * any even scale): the upper arm's and the forearm's into `outArm` and
 * `outFore`, and how far the hand moves from the game's into `move`. `hold`
 * is how far the hand is to be where the game's is (0 hanging free, 1 on
 * what it holds).
 */
export function fitArm(arm: THREE.Matrix4, fore: THREE.Matrix4, hand: THREE.Matrix4, hold: number, outArm: THREE.Matrix4, outFore: THREE.Matrix4, move: THREE.Vector3) {
  A.setFromMatrixPosition(arm);
  E.setFromMatrixPosition(fore);
  W.setFromMatrixPosition(hand);
  const s = u.setFromMatrixColumn(arm, 0).length();
  // Hanging free: the same turns, the bones shorter
  E2.copy(E).sub(A).multiplyScalar(OWN.upper / UPPER_ARM).add(A);
  T.set(0, OWN.wristY, WRIST_Z).applyMatrix4(fore).sub(E).add(E2);
  if (hold < 1e-4) {
    outArm.copy(arm);
    outFore.copy(fore).setPosition(E2);
    move.copy(T).sub(W);
    return;
  }
  T.lerp(W, hold);
  n.copy(T).sub(A);
  const d = Math.max(1e-6, n.length());
  n.divideScalar(d);
  const k = Math.max(1, d / ((OWN.upper + FORE) * s * FULL));
  const a = OWN.upper * s * k;
  const b = FORE * s * k;
  // The elbow on the side it was on (an arm out straight: behind it, the way it bends)
  pole.copy(E).sub(A).addScaledVector(v.setFromMatrixColumn(arm, 2), -0.004);
  pole.addScaledVector(n, -pole.dot(n)).normalize();
  const cos = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  E2.copy(A).addScaledVector(n, a * cos).addScaledVector(pole, a * Math.sqrt(1 - cos * cos));
  lay(outArm, arm, E.clone().sub(A), E2.clone().sub(A), k, A);
  // (from where his own wrist is on the forearm to where it's to be)
  lay(outFore, fore, T.clone().set(0, OWN.wristY, WRIST_Z).applyMatrix4(fore).sub(E), T.clone().sub(E2), k, E2);
  move.copy(T).sub(W);
}

/** How long a hand takes (s, half of it) to come off what it held, and onto it */
const HOLD_EASE = 0.05;
const down = new THREE.Vector3();
/** How far an arm's from hanging by the side (0 hanging, 1 well up), by the bones' matrices: `torso`'s up */
function raised(arm: THREE.Matrix4, hand: THREE.Matrix4, torso: THREE.Matrix4) {
  u.setFromMatrixPosition(hand).sub(v.setFromMatrixPosition(arm)).normalize();
  return 1 - THREE.MathUtils.smoothstep(-u.dot(down.setFromMatrixColumn(torso, 1).normalize()), 0.8, 0.95);
}

/** A bone's matrix for a shape at rest on the game's arm: `k` times as long down the bone */
const longBy = (m: THREE.Matrix4, k: number) => {
  for (let i = 4; i < 8; i++) m.elements[i] *= k;
  return m;
};
const UPPER_K = OWN.upper / UPPER_ARM;
const FORE_K = OWN.wristY / WRIST_Y;
const moved = new THREE.Matrix4();
const matrix = new THREE.Matrix4();
/** `m` moved by `by` */
const shift = (m: THREE.Matrix4, by: THREE.Vector3) => {
  const e = moved.copy(m).elements;
  e[12] += by.x;
  e[13] += by.y;
  e[14] += by.z;
  return moved;
};

/**
 * A figure drawn with these arms: its bones as they are, what's drawn on
 * them moved each frame. `shaped` is a body whose shapes are on the shorter
 * arm already (`shorten()`: the player's model); any other's are on the
 * game's, and the bones they're drawn by shorten them (the code body: other
 * players, the fighters, everyone in a film).
 */
export function ownArms(sk: Skeleton, skeleton: THREE.Skeleton, pose: Pose, shaped = false) {
  // (a code body asks as it's posed: only the first time counts)
  if (has.has(sk)) return;
  has.add(sk);
  const { bones, boneInverses } = skeleton;
  const drawn = ARM_BONES.map(({ arm, fore, hand }, i) => {
    // (at rest his elbow and his hand are higher than the game's, as the shapes on them are)
    if (shaped)
      for (const [list, up] of [
        [[fore], ELBOW_UP],
        [hand, WRIST_UP],
      ] as const)
        for (const b of list) boneInverses[b].multiply(matrix.makeTranslation(0, -up, 0));
    const at = bones[hand[0]];
    return { i, arm, fore, hand, at, own: new Set(at.children), hold: 0, outArm: new THREE.Matrix4(), outFore: new THREE.Matrix4(), move: new THREE.Vector3() };
  });
  let last = -1;
  const { root } = sk;
  const move = root.updateMatrixWorld;
  root.updateMatrixWorld = function (force) {
    move.call(root, force);
    const now = performance.now() / 1000;
    const k = last < 0 ? 0 : Math.exp((-Math.LN2 * Math.min(0.1, now - last)) / HOLD_EASE);
    last = now;
    for (const d of drawn) {
      const arm = bones[d.arm].matrixWorld;
      const hand = d.at.matrixWorld;
      // Holding on: a hand put somewhere (`reachArm()`), or with something put in it since (a club); a fist that's up is
      // where the fight has it, so a punch lands on what it hits
      const on =
        pose.arms[d.i].reach !== undefined || d.at.children.some((c) => c.visible && !d.own.has(c)) ? 1 : (sk.grip?.[d.i] ?? 0) > FIST_FROM ? raised(arm, hand, sk.torso.matrixWorld) : 0;
      d.hold = on + (d.hold - on) * k;
      fitArm(arm, bones[d.fore].matrixWorld, hand, Math.max(d.hold, sk.hold?.[d.i] ?? 0), d.outArm, d.outFore, d.move);
      if (!shaped) {
        longBy(d.outArm, UPPER_K);
        longBy(d.outFore, FORE_K);
      }
      for (const c of d.at.children) if (!(c as THREE.Bone).isBone) c.traverse((o) => o.matrixWorld.copy(shift(o.matrixWorld, d.move)));
    }
  };
  const update = skeleton.update;
  skeleton.update = function () {
    update.call(skeleton);
    const put = (b: number, m: THREE.Matrix4) => matrix.multiplyMatrices(m, boneInverses[b]).toArray(skeleton.boneMatrices!, b * 16);
    for (const d of drawn) {
      put(d.arm, d.outArm);
      put(d.fore, d.outFore);
      for (const b of d.hand) put(b, shift(bones[b].matrixWorld, d.move));
    }
  };
}
const has = new WeakSet<Skeleton>();
/** A hand closed this far is a fist */
const FIST_FROM = 0.85;

/** The crowd's clips whose arms swing or wave free */
const FREE = new Set(['walk', 'walk2', 'jog', 'march', 'hurry', 'phonewalk', 'idle', 'idle2', 'idle3', 'wait', 'nod', 'phone', 'look', 'chat', 'cheer', 'sitcheer']);
const cArm = new THREE.Matrix4();
const cFore = new THREE.Matrix4();
const cMove = new THREE.Vector3();
/**
 * The same for a baked row of the crowd's (crowdclips.ts), its bones posed
 * in `sk` and written to `data` from `at`: a hand its `pose` has put
 * somewhere is there; swinging, standing and talking it's free; in
 * anything else (on the knees, the bars, a club) it's where it was, at attention unless it hangs.
 */
function crowdArms(sk: Skeleton, bind: THREE.Matrix4[], data: Float32Array, at: number, clip: string, pose: Pose | undefined) {
  const put = (b: number, m: THREE.Matrix4) => matrix.multiplyMatrices(m, bind[b]).toArray(data, at + b * 16);
  ARM_BONES.forEach(({ arm, fore, hand }, i) => {
    const [A0, F0, H0] = [arm, fore, hand[0]].map((b) => sk.list[b].matrixWorld);
    const on = pose?.arms[i].reach !== undefined ? 1 : FREE.has(clip) ? 0 : clip === 'salute' ? raised(A0, H0, sk.torso.matrixWorld) : 1;
    fitArm(A0, F0, H0, on, cArm, cFore, cMove);
    put(arm, longBy(cArm, UPPER_K));
    put(fore, longBy(cFore, FORE_K));
    for (const b of hand) put(b, shift(sk.list[b].matrixWorld, cMove));
  });
}

// (loaded after the boot, so it's handed to who draws figures: character.ts, crowdclips.ts)
ARMS.own = ownArms;
ARMS.crowd = crowdArms;

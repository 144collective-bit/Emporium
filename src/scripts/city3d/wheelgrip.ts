/**
 * His hands on a car's steering wheel (docs/car-models-plan.md Phase 2f; the
 * cars' own chunk, through carcabin.ts): each palm on the outside of the rim
 * a little over the spokes, the fingers closed round its far side and the
 * thumb along its near one, the wrists turning with the wheel. A hand goes
 * round with the rim as far as an arm likes to (`UP`, `DOWN`), easing to a
 * stop there, its fingers loosening as the rim runs on through them.
 *
 * Also the wheel's own smoothing (`turnWheel()`): the driving's steering
 * starts and stops at once, a wheel in two hands doesn't.
 */
import * as THREE from 'three';
import type { Pose, Skeleton } from './skeleton';
import { reachArm } from './skeleton';

/** skeleton.ts's own (the palm's middle and the wrist, in the forearm's space), kept here so the boot needn't hand them over: the tests hold them equal */
export const PALM_Y = 0.24;
export const PALM_Z = 0.006;
export const WRIST_Y = -PALM_Y - 0.01;
export const WRIST_Z = 0.015;

/** Where on the rim his hands are, up from its sides (radians): over the spokes, their palms on the rim's dark leather */
export const REST = 0.42;
/** The furthest a hand goes with the wheel, on its way up and on its way down */
export const UP = 0.85;
export const DOWN = 0.75;
/** The share of that it goes with the rim exactly, before it eases to a stop */
const FIRM = 0.6;

/** How far across his palm the rim can lie (radians), so his wrists stay near straight: a hand holds a bar aslant */
const ASLANT = 0.65;
/** The rim's middle in the hand's space (`x` out from the palm), the fingers' two bends round it, and how far they open */
export const HOLD = { x: 0.05, y: -0.042, bend: [0.78, 1.2], loose: 0.3 };
/** The thumb along the rim's near side: which way it points in the hand's space (`x` to the palm's side), its tip's bend */
const THUMB = new THREE.Vector3(0.62, -0.42, 0.66).normalize();
const THUMB_TIP = 0.35;

/** How far a hand has gone when the wheel has turned `turn` its way, stopping at `most` */
export function follow(turn: number, most: number) {
  const firm = most * FIRM;
  return turn <= firm ? turn : firm + (most - firm) * (1 - Math.exp(-(turn - firm) / (most - firm)));
}
/** Hand `i` (0 is on the car's right) with the wheel turned `turn` (positive to the right): how far up the rim, and how much of the turn ran through it */
export function handOn(i: 0 | 1, turn: number) {
  const up = i ? turn : -turn;
  const went = up >= 0 ? follow(up, UP) : -follow(-up, DOWN);
  return { at: REST + went, slip: Math.abs(up - went) };
}

/** A critically damped follower: `s.at` eased to `to`, whatever the frame rate */
export interface Eased {
  at: number;
  v: number;
}
const QUICK = 15;
export function turnWheel(s: Eased, to: number, dt: number) {
  const x = s.at - to;
  const k = (s.v + QUICK * x) * dt;
  const e = Math.exp(-QUICK * dt);
  s.at = to + (x + k) * e;
  s.v = (s.v - QUICK * k) * e;
  return s.at;
}

const rim = new THREE.Vector3();
const along = new THREE.Vector3();
const ahead = new THREE.Vector3();
const fore = new THREE.Vector3();
const thumb = new THREE.Vector3();
const x = new THREE.Vector3();
const y = new THREE.Vector3();
const palm = new THREE.Vector3();
const m = new THREE.Matrix4();
const qHand = new THREE.Quaternion();
const qFore = new THREE.Quaternion();
const qBend = new THREE.Quaternion();
const e = new THREE.Euler();
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
/** The share of a hand's roll his forearm turns with it (all of it at the wrist wrings his cuff) */
const FOREARM = 0.75;
/** Each forearm's turn about its length, for `closeHands()`: the pose has none */
const turns: [number, number] = [0, 0];

/** Lay both arms on a wheel of radius `R`, `wheel` its frame in the torso's (its axle along x, ahead) */
export function holdWheel(p: Pose, wheel: THREE.Matrix4, R: number, turn: number) {
  for (const i of [0, 1] as const) {
    const right = i ? -1 : 1;
    const { at } = handOn(i, turn);
    rim.set(0, Math.sin(at) * R, right * Math.cos(at) * R).applyMatrix4(wheel);
    along.set(0, Math.cos(at), -right * Math.sin(at)).transformDirection(wheel);
    ahead.set(1, 0, 0).transformDirection(wheel);
    fore.copy(ahead);
    const a = p.arms[i];
    qFore.identity();
    turns[i] = 0;
    // (the hand's turn wants the forearm's, and the arm's reach the hand's: they settle in a few goes)
    for (let k = 0; k < 5; k++) {
      // The thumb's side up the rim, the fingers on from the forearm and a little into the wheel
      const off = Math.asin(THREE.MathUtils.clamp(along.dot(fore), -1, 1));
      thumb.copy(along).addScaledVector(fore, -Math.sin(off)).normalize();
      thumb.lerpVectors(along, thumb, Math.min(1, ASLANT / Math.max(1e-6, Math.abs(off)))).normalize();
      y.copy(fore).addScaledVector(ahead, 0.1).addScaledVector(thumb, -thumb.dot(fore) - 0.1 * thumb.dot(ahead)).normalize().negate();
      x.crossVectors(y, thumb);
      qHand.setFromRotationMatrix(m.makeBasis(x, y, thumb));
      palm.set(right * HOLD.x, HOLD.y, 0).applyQuaternion(qHand).negate().add(rim);
      // (from the wrist to where `reachArm()` takes the palm to be, the forearm turned)
      const w = turns[i];
      palm.add(x.set(-WRIST_Z * Math.sin(w), -PALM_Y - WRIST_Y, PALM_Z - WRIST_Z * Math.cos(w)).applyQuaternion(qFore));
      reachArm(p, i, palm);
      qFore.setFromEuler(e.set(-a.fwd, a.twist ?? 0, -right * a.out, 'XYZ')).multiply(qBend.setFromAxisAngle(X, -a.bend));
      fore.set(0, -1, 0).applyQuaternion(qFore);
      turns[i] = FOREARM * e.setFromQuaternion(qBend.copy(qFore).invert().multiply(qHand), 'YXZ').y;
    }
    e.setFromQuaternion(qFore.multiply(qBend.setFromAxisAngle(Y, turns[i])).invert().multiply(qHand), 'YXZ');
    a.wrist = { roll: e.y, bend: -e.x, flex: e.z };
  }
}

/** Turn his forearms and close his fingers and thumbs round the rim, once `holdWheel()`'s pose is on his bones */
export function closeHands(bones: Skeleton['bones'], turn: number) {
  for (const i of [0, 1] as const) {
    const S = i ? 'R' : 'L';
    const s = i ? 1 : -1;
    bones[`fore${S}`].quaternion.multiply(qBend.setFromAxisAngle(Y, turns[i]));
    const open = 1 - HOLD.loose * Math.min(1, handOn(i, turn).slip / 0.35);
    for (const f of ['idx', 'fin'] as const) {
      bones[`${f}1${S}`].rotation.set(0, 0, -s * HOLD.bend[0] * open);
      bones[`${f}2${S}`].rotation.set(0, 0, -s * HOLD.bend[1] * open);
    }
    bones[`thb1${S}`].quaternion.setFromUnitVectors(y.set(0, -1, 0), x.set(-s * THUMB.x, THUMB.y, THUMB.z));
    bones[`thb2${S}`].rotation.set(0, 0, -s * THUMB_TIP);
  }
}

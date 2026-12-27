/*
 * The go-karts' measurements and their driver's pose (vehicle plan Phase 9):
 * DOM-free, tested in tests/kartframe.test.ts, read by karts.ts (the kart
 * race's chunk, so none of it is in the boot).
 *
 * Kart space as the cars': +x the front, y up, +z the kart's right; the
 * origin on the ground under its middle (kartpark.ts `KART_L` long).
 *
 * - `KART_SHAPES`: each model's wheels, frame, seat, pods, engine and nose.
 * - `seatOf()`, `wheelOf()`, `pedalsOf()`: where the driver's hips go, the
 *   steering wheel's middle (tilted back towards him, `WHEEL_TILT`) and the
 *   pedals his feet rest on.
 * - `kartPose()`: the driver seated low, knees up, feet on the pedals
 *   (`reachLeg()`), leant a touch forward with his elbows bent and both
 *   hands on the wheel's grips (`reachArm()`), turned with it; tipping
 *   into a drift, his head turned where he looks.
 */
import * as THREE from 'three';
import { ANKLE_H, FIGURE_SCALE, HIP_HEIGHT, LEG_X, holdOn, reachArm, reachLeg, torsoFrame, type Pose } from './skeleton';
import type { KartId } from './mykart';
import { SITTER } from './carinside';

/** The driver's size in the kart (walk mode's Degen) */
export const DRIVER_SCALE = FIGURE_SCALE;

type V2 = [number, number];
export interface KartShape {
  /** The back wheels' radius and tyre width, and the front's (smaller and narrower, as a real kart's) */
  r: number;
  tw: number;
  fr: number;
  ftw: number;
  /** Rear and front axle (x); the wheels' half track (z), back and front */
  axles: V2;
  track: number;
  ftrack: number;
  /** The floor pan's underside, and the seat cushion's top */
  floor: number;
  seat: number;
  /** The side pods: x range, height and how far out they reach (z) */
  pod: { x0: number; x1: number; h: number; z: number };
  /** The engine beside the seat on the right (its length along the kart, height, width) and whether it carries a big air filter */
  engine: [number, number, number];
  filter?: boolean;
  /** What's behind the seat */
  rear: 'wing' | 'hoop' | 'fin';
  armour?: boolean;
  bullbar?: boolean;
  /** How far the nose reaches past the front axle */
  nose: number;
}
/**
 * Real karts' sizes (docs/vehicles-more-plan.md Phase 2; a tile is 1.8 m): about 1.8 m long and 1.4 wide, a wheelbase of about
 * 1.05 m, back wheels 28 cm across on 18 cm tyres and the front 25 cm on 12, the seat a hand off the ground and the
 * engine beside it on the right. Each model keeps its own character within that: the Big Wheel sits higher on bigger
 * tyres with a bigger motor, the Zip is the smallest and lowest, the Tank wears its plates and bull bar.
 */
export const KART_SHAPES: Record<KartId, KartShape> = {
  rocket: { r: 0.078, tw: 0.1, fr: 0.07, ftw: 0.066, axles: [-0.3, 0.28], track: 0.33, ftrack: 0.3, floor: 0.02, seat: 0.075, pod: { x0: -0.2, x1: 0.18, h: 0.085, z: 0.37 }, engine: [0.15, 0.15, 0.11], rear: 'wing', nose: 0.2 },
  bigwheel: { r: 0.1, tw: 0.13, fr: 0.09, ftw: 0.09, axles: [-0.3, 0.28], track: 0.33, ftrack: 0.3, floor: 0.04, seat: 0.1, pod: { x0: -0.18, x1: 0.16, h: 0.1, z: 0.36 }, engine: [0.18, 0.19, 0.13], filter: true, rear: 'hoop', nose: 0.18 },
  zip: { r: 0.066, tw: 0.085, fr: 0.058, ftw: 0.056, axles: [-0.28, 0.27], track: 0.31, ftrack: 0.28, floor: 0.015, seat: 0.062, pod: { x0: -0.18, x1: 0.17, h: 0.07, z: 0.35 }, engine: [0.13, 0.13, 0.1], rear: 'fin', nose: 0.21 },
  tank: { r: 0.085, tw: 0.11, fr: 0.078, ftw: 0.076, axles: [-0.3, 0.28], track: 0.33, ftrack: 0.3, floor: 0.025, seat: 0.082, pod: { x0: -0.2, x1: 0.18, h: 0.11, z: 0.37 }, engine: [0.16, 0.16, 0.12], rear: 'hoop', armour: true, bullbar: true, nose: 0.17 },
};

/** His size against the 0.85 the wheel and pedals were first placed for (docs/scale-plan.md): they come in with it */
const K = DRIVER_SCALE / 0.85;
/** The seat's x (every model's: just ahead of the back axle, as a real kart's), and how far the wheel's grips are from its middle */
export const SEAT_X = -0.16;
export const WHEEL_R = 0.095 * K;
/** The steering wheel's tilt back from upright (radians) */
export const WHEEL_TILT = 0.55;

/** Where the driver's hips go (the seat's top) */
export const seatOf = (id: KartId): [number, number, number] => [SEAT_X, KART_SHAPES[id].seat, 0];
/** The steering wheel's middle: close in, so his elbows bend */
export const wheelOf = (id: KartId): [number, number, number] => [SEAT_X + 0.34 * K, KART_SHAPES[id].seat + 0.22 * K, 0];
/** The pedals (the brake on his left, the throttle on his right), in the footwell behind the front axle: their faces, where his feet rest */
export function pedalsOf(id: KartId): [number, number, number][] {
  const s = KART_SHAPES[id];
  const x = SEAT_X + 0.44 * K;
  const y = s.floor + 0.045;
  return [
    [x, y, -0.07 * K],
    [x, y, 0.07 * K],
  ];
}
/** How far he leans forward in the seat (radians, `kartPose()`'s), before a drift tips him */
const LEAN = 0.2;
/**
 * The seat camera (a race's first person, kart.ts; your kart's on the street, drive.ts): his eyes, leant forward with
 * him and a little ahead of his face, so the near plane leaves his head and helmet out of the picture
 */
/** How far below level the seat camera looks, 6 ahead: about 14 degrees, so the wheel, his hands and the nose show */
export const EYE_DIP = 1.5;
export const eyeOf = (id: KartId): [number, number, number] => [SEAT_X + SITTER.eye * Math.sin(LEAN) + 0.05, KART_SHAPES[id].seat + SITTER.eye * Math.cos(LEAN), 0];

/** A grip on the wheel: 3 o'clock (`side` +1, the kart's right) or 9, turned with the wheel `turn` radians */
export function gripOf(id: KartId, side: 1 | -1, turn: number, out = new THREE.Vector3()) {
  const axis = new THREE.Vector3(Math.cos(WHEEL_TILT), -Math.sin(WHEEL_TILT), 0).normalize();
  const [wx, wy, wz] = wheelOf(id);
  return out.set(0, 0, side * WHEEL_R).applyAxisAngle(axis, turn).add(new THREE.Vector3(wx, wy, wz));
}

const M = new THREE.Matrix4();
const C = new THREE.Matrix4();
const Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const G = new THREE.Vector3();
const E = new THREE.Euler();
/** Where the driver's root goes in the kart (his hips on the seat, facing +x) */
export function driverRoot(id: KartId): [number, number, number] {
  const [x, y, z] = seatOf(id);
  return [x, y - HIP_HEIGHT * DRIVER_SCALE + 0.01, z];
}

/**
 * The driver: seated low with his knees up and his feet on the pedals, leant a touch forward, both hands on the
 * wheel's grips turned with it (`turn`, radians), tipped into a drift (`lean` -1 left .. 1 right) and his head
 * turned `look` (radians, left positive). Worked out for the figure at `driverRoot()`, at `DRIVER_SCALE`
 */
export function kartPose(p: Pose, id: KartId, lean = 0, look = 0, turn = 0) {
  const [sx, sy] = seatOf(id);
  const k = DRIVER_SCALE;
  p.bob = 0;
  p.sway = p.turn = 0;
  p.lean = LEAN + Math.abs(lean) * 0.04;
  p.twist = 0;
  // Tipping into the drift: the hips roll (a positive side tilts him to his right)
  p.side = lean * 0.22;
  p.headYaw = look;
  // (his head up off the lean, eyes down the track)
  p.headPitch = -0.08;
  // His feet on the pedals (the hips' space, his size: x across with his right at -x, y up, z ahead)
  const pedals = pedalsOf(id);
  for (const [i, l] of p.legs.entries()) {
    const side = i === 0 ? -1 : 1;
    const [px, py, pz] = pedals[i === 0 ? 1 : 0];
    // (from the hips, the way they're rolled, then from the leg's own hip joint: emotes.ts `hipSpace()`)
    P.set((side * Math.abs(pz)) / k, (py + ANKLE_H * k - sy - 0.01) / k, (px - 0.04 - sx) / k).applyEuler(E.set(0, 0, -p.side));
    P.x -= side * LEG_X;
    reachLeg(l, side, P, p.side);
    // (the foot level on the pedal: left to ease level by itself)
    l.foot = undefined;
  }
  // His hands on the grips: arm 0 (the rig's -x) on the kart's +z side
  const [rx, ry, rz] = driverRoot(id);
  C.compose(P.set(rx, ry, rz), Q, S.setScalar(k)).multiply(torsoFrame(p, M)).invert();
  for (const i of [0, 1] as const) reachArm(p, i, gripOf(id, i === 0 ? 1 : -1, turn, G).applyMatrix4(C));
  holdOn(p);
}

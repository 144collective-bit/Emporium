/*
 * Northgate Air Base's tanks and ATVs drawn (docs/airbase-aircraft-plan.md Phase 4; airbase3d.ts's chunk): a made-up
 * tank, low and boxy in Degen's chunky way, its barrel straight ahead along its hull (the owner's exception to the
 * base plan's "no tanks", 2026-12-11: never firing, never turned on anyone), and a four-wheeled ATV. Each built into a
 * Batch (its plain colours one draw), turned and set down where it stands; the moving tank is one built into its own
 * group (airbase3d.ts `vehicles()`).
 *
 * Local space: +x the nose, y up, +z the right side; the origin on the ground under its middle.
 */
import * as THREE from 'three';
import { Batch, toon } from './kit';
import { ATV, TANK } from './airbase';

const OLIVE = toon('#5d6b52');
const OLIVE_LIGHT = toon('#6c7a5f');
const TRACK = toon('#26252d');
const WHEEL = toon('#4a4b55');
const STEEL = toon('#8d93a6');
const SEAT = toon('#1f1e26');
const LAMP = toon('#fff1d0');

/** A piece in local space, put where it stands (turned by `yaw` about y, at x, z) */
function put(b: Batch, g: THREE.BufferGeometry, m: THREE.Material, at: THREE.Matrix4) {
  b.add(g.applyMatrix4(at), m);
}
const boxAt = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** A cylinder across z (a wheel), or along x (a barrel) */
const acrossZ = (r: number, w: number, x: number, y: number, z: number, seg = 14) => new THREE.CylinderGeometry(r, r, w, seg).rotateX(Math.PI / 2).translate(x, y, z);
const alongX = (r0: number, r1: number, x0: number, x1: number, y: number, z = 0, seg = 12) =>
  new THREE.CylinderGeometry(r1, r0, x1 - x0, seg).rotateZ(-Math.PI / 2).translate((x0 + x1) / 2, y, z);
/** A side profile (x, y) pushed out across z from -w/2 to w/2 */
function profile(pts: [number, number][], w: number) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: w, bevelEnabled: false });
  return g.translate(0, 0, -w / 2);
}
/** A plan outline (x, z) pushed up from y0 to y1 */
function plan(pts: [number, number][], y0: number, y1: number) {
  // (drawn in x, -z and stood up: a shape's y becomes -z once turned a quarter about x)
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: y1 - y0, bevelEnabled: false });
  return g.rotateX(-Math.PI / 2).translate(0, y0, 0);
}
const where = (x: number, z: number, yaw: number, y = 0) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);

/**
 * A tank: two tracks (their rollers rounding the ends, five road wheels on each outer face, a fender over each), the
 * hull between and over them with its sloped front, a low six-sided turret set back, its hatch, the mantlet and the
 * barrel straight ahead. `near`: its small parts (wheels, hatch, the barrel's collars, its lamps)
 */
export function tank(b: Batch, x: number, z: number, yaw: number, near = true) {
  const at = where(x, z, yaw);
  const half = TANK.L / 2 - 0.75;
  for (const s of [1, -1]) {
    const tz = s * 0.78;
    put(b, boxAt(half * 2, 0.62, 0.54, 0, 0.36, tz), TRACK, at);
    for (const ex of [-half, half]) put(b, acrossZ(0.31, 0.54, ex, 0.36, tz, 16), TRACK, at);
    put(b, boxAt(half * 2 + 0.75, 0.06, 0.62, 0.05, 0.71, tz), OLIVE, at);
    if (near) for (let k = 0; k < 5; k++) put(b, acrossZ(0.23, 0.03, -half + 0.35 + (k * (half * 2 - 0.7)) / 4, 0.3, s * (0.78 + 0.285)), WHEEL, at);
  }
  // The hull: low between the tracks, the upper hull over them, its front sloped back to the turret ring
  put(b, boxAt(half * 2 + 0.2, 0.2, 1.0, 0, 0.62, 0), OLIVE, at);
  put(
    b,
    profile(
      [
        [-half - 0.35, 0.72],
        [half + 0.15, 0.72],
        [half + 0.62, 0.86],
        [half - 0.1, 1.12],
        [-half - 0.35, 1.12],
      ],
      2.1
    ),
    OLIVE,
    at
  );
  // (the engine deck's grilles at the back)
  if (near) for (const gz of [-0.45, 0.45]) put(b, boxAt(0.9, 0.03, 0.6, -half + 0.2, 1.135, gz), TRACK, at);
  // The turret, its hatch, the mantlet and the barrel
  put(
    b,
    plan(
      [
        [1.0, -0.45],
        [1.0, 0.45],
        [0.3, 0.86],
        [-1.1, 0.86],
        [-1.45, 0.6],
        [-1.45, -0.6],
        [-1.1, -0.86],
        [0.3, -0.86],
      ],
      1.12,
      1.6
    ),
    OLIVE_LIGHT,
    at
  );
  if (near) put(b, new THREE.CylinderGeometry(0.26, 0.26, 0.07, 14).translate(-0.45, 1.635, 0.32), OLIVE, at);
  put(b, boxAt(0.36, 0.34, 0.62, 1.15, 1.36, 0), OLIVE_LIGHT, at);
  const tip = TANK.L / 2 + 0.95;
  put(b, alongX(0.075, 0.07, 1.3, tip, 1.36), OLIVE, at);
  if (near) {
    put(b, alongX(0.115, 0.115, 2.55, 2.95, 1.36), OLIVE, at);
    put(b, alongX(0.1, 0.1, tip - 0.16, tip, 1.36), OLIVE, at);
    for (const s of [1, -1]) put(b, boxAt(0.05, 0.1, 0.16, half + 0.5, 0.95, s * 0.82), LAMP, at);
  }
}

/** An ATV: four fat wheels, the body over them with its fenders, the seat, the tank, racks fore and aft, the bars */
export function atv(b: Batch, x: number, z: number, yaw: number, paint: THREE.Material, near = true) {
  const at = where(x, z, yaw);
  const ax = ATV.L / 2 - 0.2;
  const wz = ATV.W / 2 - 0.07;
  for (const wx of [-ax, ax]) for (const s of [1, -1]) put(b, acrossZ(0.17, 0.14, wx, 0.17, s * wz), TRACK, at);
  put(b, boxAt(ATV.L - 0.3, 0.18, 0.4, 0, 0.36, 0), paint, at);
  for (const wx of [-ax, ax]) for (const s of [1, -1]) put(b, boxAt(0.38, 0.05, 0.2, wx, 0.41, s * wz), paint, at);
  put(b, boxAt(0.4, 0.09, 0.24, -0.12, 0.5, 0), SEAT, at);
  put(b, boxAt(0.26, 0.13, 0.3, 0.18, 0.51, 0), paint, at);
  if (near) {
    for (const rx of [ax + 0.04, -ax - 0.02]) put(b, boxAt(0.3, 0.03, 0.5, rx, 0.53, 0), STEEL, at);
    put(b, new THREE.CylinderGeometry(0.02, 0.02, 0.24).rotateZ(-0.35).translate(0.3, 0.6, 0), STEEL, at);
    put(b, new THREE.CylinderGeometry(0.018, 0.018, 0.56).rotateX(Math.PI / 2).translate(0.34, ATV.H - 0.03, 0), SEAT, at);
    put(b, boxAt(0.04, 0.06, 0.12, ATV.L / 2 - 0.01, 0.46, 0), LAMP, at);
  }
}

/** One tank as its own group (the moving one): its parts in as few meshes as a Batch makes */
export function tankGroup() {
  const b = new Batch();
  tank(b, 0, 0, 0);
  const g = new THREE.Group();
  b.build(g, { cast: true, receive: true, lift: false });
  return g;
}

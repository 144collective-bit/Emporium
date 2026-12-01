/*
 * The go-karts, at a real kart's size (docs/vehicles-more-plan.md Phase 2:
 * about 1.8 m long, kartframe.ts): a tube chassis a hand off the ground on a
 * floor pan, side pods, a bucket seat, a steering wheel on its column, the
 * front panel over his feet, the engine beside the seat on the right with its
 * chain to the back axle and its silencer, a nose cone with a number roundel,
 * the plastic rear bumper, a rear wing or a roll hoop, small wheels (the
 * front smaller still) that steer and roll, and a rear light. Each model in
 * KART_SPECS (mykart.ts) has its own silhouette: the Pocket Rocket is the
 * plain racer with a wing, the Big Wheel sits high on fat tyres with a big
 * motor and an air filter under a roll hoop, the Zip is tiny and low with a
 * fin, and the Tank Kart wears armour plates, a bull bar and a hoop.
 *
 * Like the cars (cars.ts) a kart points +x with its origin on the ground
 * under its middle, about KART_L long and KART_W wide (kartpark.ts). The
 * fixed parts are merged into one vertex-coloured mesh (the paint folded in
 * with the rest through mergeMeshes), plus the neon rear light, the number
 * roundel, the steering wheel (it turns) and the four wheels: about eight
 * draw calls a kart. The driver is any Degen (createDegen in character.ts),
 * sat with `seat()`: hips on the seat, knees bent forward, both hands on the
 * wheel through reachArm(); `lean()` tips him into drifts and `look()` turns
 * his head. kartSilhouette() draws the side view for the hut's cards.
 */
import * as THREE from 'three';
import { lampMaterials, carMaterials, merge } from './cars';
import type { Degen } from './character';
import { paintAll } from './carparts';
import { DRIVER_SCALE, KART_SHAPES, SEAT_X, WHEEL_R, WHEEL_TILT, driverRoot, EYE_DIP, eyeOf, kartPose, pedalsOf, wheelOf } from './kartframe';
import { bare, FONT_DISPLAY, fx, glowTex, liveTex, mergeMeshes, moving, neon, PAL, toon } from './kit';
import { KART_L, KART_W } from './kartpark';
import type { KartId, KartLook } from './mykart';

/* ---------- Colours ---------- */

const FRAME = '#2a2838';
const RIM = '#c9c4e6';
const SEAT = '#1b1830';
const ENGINE = '#4a485c';
const CHROME = '#dcdaf0';
const WHEEL = '#16141f';
const ARMOUR = '#4e5160';
const PAD = '#3a3848';
const TAIL = '#ff2b2b';
const DISC = '#b4b2c0';
const CALIPER = '#c8322b';
const TANK = '#e8e4dc';
const SPROCKET = '#4a4856';

export { DRIVER_SCALE } from './kartframe';
const SHAPES = KART_SHAPES;
type V2 = [number, number];
type V3 = [number, number, number];

/* ---------- The flames decal's paint (both sides drawn, one a colour) ---------- */

const flameDecals = new Map<string, THREE.Material>();
const flameDecal = (c: string) => {
  let m = flameDecals.get(c);
  if (!m) flameDecals.set(c, (m = toon(c, { side: THREE.DoubleSide })));
  return m;
};

/* ---------- The number roundel ---------- */

const plateMats = new Map<number, THREE.MeshBasicMaterial>();
function plateMat(n: number) {
  let m = plateMats.get(n);
  if (m) return m;
  const map = liveTex(64, 64, (c) => {
    c.clearRect(0, 0, 64, 64);
    c.fillStyle = '#f3f2f7';
    c.strokeStyle = PAL.ink;
    c.lineWidth = 5;
    c.beginPath();
    c.arc(32, 32, 27, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = PAL.ink;
    c.font = `700 ${n > 9 ? 32 : 40}px ${FONT_DISPLAY}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(n), 32, 35);
  });
  m = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5, toneMapped: false });
  plateMats.set(n, m);
  return m;
}

/**
 * A kart wheel (vehicle plan Phase 9): a fat tyre with a rounded shoulder and its tread (two staggered rows of
 * blocks round it, but on the far karts), on a magnesium rim with six spokes, a lip each side, the hub and a valve.
 * Axle along z, the rim facing +z; coloured per vertex for the cars' detail material. The back and front wheels are
 * different sizes (`r` / `tw`, `fr` / `ftw` in kartframe.ts), so each size is made once
 */
const wheelGeos = new Map<string, THREE.BufferGeometry>();
function kartWheel(r: number, tw: number, detail: number) {
  const key = `${r}:${tw}:${detail}`;
  let g = wheelGeos.get(key);
  if (g) return g;
  const h = tw / 2;
  const tread = detail > 0 ? 0.004 : 0;
  const rt = r - tread;
  const geos: THREE.BufferGeometry[] = [];
  const col = (geo: THREE.BufferGeometry, hex: string) => void geos.push(paintAll(geo.index ? geo.toNonIndexed() : geo, hex));
  const prof: THREE.Vector2[] = [
    [rt * 0.6, -h],
    [rt * 0.86, -h],
    [rt * 0.98, -h * 0.82],
    [rt, -h * 0.5],
    [rt, h * 0.5],
    [rt * 0.98, h * 0.82],
    [rt * 0.86, h],
    [rt * 0.6, h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  col(new THREE.LatheGeometry(prof, detail > 1 ? 20 : 14).rotateX(Math.PI / 2), WHEEL);
  // The tread: shallow blocks in two rows, staggered, standing just proud of the tyre (narrow grooves between)
  if (tread) {
    const n = detail > 1 ? 18 : 12;
    for (let k = 0; k < n; k++)
      for (const row of [-1, 1]) {
        const a = ((k + (row > 0 ? 0.5 : 0)) / n) * Math.PI * 2;
        const blk = new THREE.BoxGeometry(((Math.PI * 2 * r) / n) * 0.8, tread * 2, h * 0.86)
          .translate(0, rt, row * h * 0.46)
          .rotateZ(a);
        col(blk, '#1d1b26');
      }
  }
  // The rim: a lip each side, its dished face, six spokes, the hub and its nut, a valve
  for (const side of [-1, 1]) col(new THREE.CylinderGeometry(rt * 0.62, rt * 0.62, 0.008, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, side * (h - 0.003)), RIM);
  col(new THREE.CircleGeometry(rt * 0.58, 16).translate(0, 0, h - 0.012), '#3a3848');
  for (let k = 0; k < 6; k++)
    col(
      new THREE.BoxGeometry(rt * 0.42, rt * 0.12, 0.012)
        .translate(rt * 0.3, 0, h - 0.006)
        .rotateZ((k / 6) * Math.PI * 2),
      RIM
    );
  col(new THREE.CylinderGeometry(rt * 0.17, rt * 0.17, 0.02, 10).rotateX(Math.PI / 2).translate(0, 0, h), RIM);
  col(new THREE.CylinderGeometry(rt * 0.07, rt * 0.07, 0.02, 6).rotateX(Math.PI / 2).translate(0, 0, h + 0.008), FRAME);
  if (detail > 1) col(new THREE.CylinderGeometry(0.004, 0.004, 0.02).rotateX(Math.PI / 2).translate(0, rt * 0.5, h - 0.003), CHROME);
  g = merge(geos, true)!;
  wheelGeos.set(key, g);
  return g;
}

/* ---------- One kart ---------- */

export interface Kart {
  group: THREE.Group;
  id: KartId;
  /** Where the exhaust pipes end (kart space), for boost flames */
  exhausts: [number, number, number][];
  /** The seat's top (kart space): where the driver's hips go */
  seatAt: THREE.Vector3;
  /** The seat camera (kart space): his eyes (kartframe.ts `eyeOf()`) */
  eye: THREE.Vector3;
  /** How far below level the seat camera looks, 6 ahead (kartframe.ts `EYE_DIP`) */
  eyeDip: number;
  /** Roll the wheels by a distance travelled and steer the front ones (radians, left positive) */
  drive(dist: number, steer?: number): void;
  /** The number on the nose (1-99) */
  setNumber(n: number): void;
  /**
   * Its look (docs/kart-west-plan.md Phase 6, mykart.ts `KartLook`): the number, the decals on the side pods, the rims'
   * caps and the tyres' sidewall stripes, the underglow (shown with `glow(true)`, at night)
   */
  dress(look: KartLook): void;
  /** The underglow on or off (a night race) */
  glow(on: boolean): void;
  /** Sit a Degen in it (hands on the wheel); null takes the driver out */
  seat(degen: Degen | null): void;
  /** What the lights show (your own kart on the street, built with `lights`: the rear light swaps to the brake or reversing lens; no indicators) */
  lights?(brake: boolean, reverse: boolean, turn: 'L' | 'R' | null): void;
  /** Tip the driver sideways into a drift (-1 left .. 1 right) */
  lean(amount: number): void;
  /** Turn the driver's head (radians, left positive) */
  look(yaw: number): void;
  dispose(): void;
}

export function createKart(id: KartId, paint: string, opts: { detail?: 0 | 1 | 2; lights?: boolean } = {}): Kart {
  const s = SHAPES[id];
  const detail = opts.detail ?? 2;
  const group = moving(new THREE.Group());
  const parts: THREE.Mesh[] = [];
  const temp: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, toon(color));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parts.push(m);
    temp.push(geo);
    return m;
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const tube = (r: number, len: number, seg = 8) => new THREE.CylinderGeometry(r, r, len, seg);
  /** A tube bent through points (the frame's rails, the exhaust), its corners rounded */
  const bend = (pts: V3[], r: number, color: string, round = 0.25) => {
    const curve = new THREE.CatmullRomCurve3(
      pts.map((p) => new THREE.Vector3(...p)),
      false,
      'catmullrom',
      round
    );
    add(new THREE.TubeGeometry(curve, pts.length * (detail > 1 ? 6 : 3), r, detail > 1 ? 7 : 5, false), color);
  };
  /** A side profile (x, y) pushed `w` across, its edges rounded, at z */
  const profile = (pts: V2[], w: number, color: string, z = 0, round = 0.02) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), {
      depth: Math.max(0.001, w - round * 2),
      bevelEnabled: true,
      bevelThickness: round,
      bevelSize: round,
      bevelOffset: -round,
      bevelSegments: detail > 1 ? 2 : 1,
      curveSegments: 6,
    });
    add(g.translate(0, 0, z - (w - round * 2) / 2), color);
  };
  /** A straight tube from one point to another */
  const rod = (from: V3, to: V3, r: number, color: string, seg = 6) => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const geo = tube(r, a.distanceTo(b), seg);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    add(geo, color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  };
  const [ra, fa] = s.axles;
  const floorY = s.floor;
  const f = floorY + 0.018;
  /** The back wheels' outer faces (z), and the front's inner faces */
  const outer = s.track + s.tw / 2;
  const frontIn = s.ftrack - s.ftw / 2;

  // The chassis (docs/vehicles-more-plan.md Phase 2: a real kart's, a hand off the ground): two rails narrowing to the
  // nose and out round the seat, cross tubes, the back axle on its bearings, the floor pan under his feet; the nerf
  // bars outboard between the wheels, the side pods on them
  for (const z of [-1, 1]) {
    bend(
      [
        [fa + 0.09, f, z * 0.07],
        [fa - 0.02, f, z * 0.12],
        [SEAT_X + 0.08, f, z * 0.16],
        [ra + 0.04, f, z * 0.19],
        [ra - 0.08, f + 0.01, z * 0.15],
      ],
      0.012,
      FRAME
    );
    if (detail > 0)
      bend(
        [
          [fa - 0.05, f + 0.004, z * 0.13],
          [fa - 0.11, f + 0.02, z * (s.pod.z - 0.03)],
          [ra + 0.11, f + 0.02, z * (s.pod.z - 0.03)],
          [ra + 0.05, f + 0.004, z * 0.19],
        ],
        0.009,
        FRAME
      );
  }
  for (const x of [fa, SEAT_X + 0.14]) add(tube(0.01, 0.26), FRAME, x, f, 0, Math.PI / 2);
  add(tube(0.013, s.track * 2 - s.tw * 0.4), CHROME, ra, s.r, 0, Math.PI / 2);
  for (const z of [-0.19, 0.19]) add(box(0.035, s.r - f + 0.02, 0.03), FRAME, ra, (s.r + f) / 2, z);
  add(box(fa - SEAT_X - 0.06, 0.01, 0.24), PAD, (fa + SEAT_X) / 2 + 0.02, floorY + 0.006, 0);
  // The front stub axles out to the wheels (they steer on their own)
  if (detail > 0) for (const z of [-1, 1]) add(tube(0.008, frontIn - 0.12), FRAME, fa, s.fr, z * (0.12 + (frontIn - 0.12) / 2), Math.PI / 2);

  // The rear bumper: a plastic beam right across behind the back wheels, on its tubes
  const bumpX = ra - s.r - 0.045;
  add(box(0.06, 0.06, outer * 2 + 0.01), PAD, bumpX, floorY + 0.05, 0);
  if (detail > 0) for (const z of [-0.15, 0.15]) rod([ra - 0.04, f + 0.01, z], [bumpX + 0.03, floorY + 0.05, z * 1.2], 0.009, FRAME);

  // Side pods (the paint): a wedge rounded off, lower at the front, on the nerf bars outside the engine
  const podIn = 0.25;
  const pw = s.pod.z - podIn;
  for (const side of [-1, 1]) {
    const { x0, x1, h } = s.pod;
    profile(
      [
        [x0, floorY + 0.012],
        [x1, floorY + 0.012],
        [x1 - 0.015, floorY + h * 0.6],
        [x1 - 0.08, floorY + h],
        [x0 + 0.03, floorY + h],
        [x0, floorY + h * 0.7],
      ],
      pw,
      paint,
      side * (podIn + pw / 2),
      0.016
    );
    if (detail > 0) add(box(x1 - x0 - 0.03, 0.016, pw + 0.012), FRAME, (x0 + x1) / 2, floorY + 0.01, side * (podIn + pw / 2));
  }
  // The nose: the low fairing between the front wheels (the paint), its lip under it in the frame's black; the front
  // panel standing up over his feet on the steering column's brackets
  const tip = fa + s.nose;
  const noseW = frontIn * 2 - 0.03;
  profile(
    [
      [fa - 0.07, floorY + 0.015],
      [tip, floorY + 0.015],
      [tip + 0.012, floorY + 0.045],
      [tip - 0.04, floorY + 0.075],
      [fa + 0.02, floorY + 0.1],
      [fa - 0.07, floorY + 0.11],
    ],
    noseW,
    paint,
    0,
    0.025
  );
  add(box(0.07, 0.014, noseW + 0.04), FRAME, tip - 0.02, floorY + 0.012, 0);
  const panelX = fa - 0.02;
  add(box(0.012, 0.11, 0.2), paint, panelX, floorY + 0.17, 0, 0, 0, 0.32);
  if (detail > 0) for (const z of [-0.07, 0.07]) rod([fa - 0.03, f + 0.01, z], [panelX - 0.01, floorY + 0.13, z], 0.006, FRAME);
  if (s.bullbar) {
    const bx = tip + 0.03;
    for (const y of [floorY + 0.035, floorY + 0.09]) add(tube(0.011, 0.34), FRAME, bx, y, 0, Math.PI / 2);
    for (const z of [-0.12, 0.12]) {
      add(tube(0.011, 0.08), FRAME, bx, floorY + 0.062, z);
      rod([bx, floorY + 0.035, z], [tip - 0.05, f, z * 0.6], 0.009, FRAME);
    }
  }

  // The bucket seat: a shell sat a hand off the ground, its back leaning back, bolsters each side, the paint's trim
  const seatX = SEAT_X;
  const seatTop = s.seat;
  add(box(0.2, 0.035, 0.22), SEAT, seatX, seatTop - 0.0175, 0);
  add(box(0.035, 0.27, 0.22), SEAT, seatX - 0.115, seatTop + 0.115, 0, 0, 0, -0.34);
  for (const side of [-1, 1]) {
    add(box(0.21, 0.09, 0.025), SEAT, seatX - 0.02, seatTop + 0.025, side * 0.12);
    add(box(0.21, 0.03, 0.029), paint, seatX - 0.02, seatTop + 0.075, side * 0.121);
  }
  // The pedals on their stalks, the steering column from the front cross tube up to the wheel
  for (const [x, y, z] of pedalsOf(id)) {
    add(box(0.018, 0.055, 0.04), CHROME, x, y, z, 0, 0, -0.35);
    if (detail > 0) rod([x + 0.01, y - 0.03, z], [x + 0.02, f, z], 0.005, FRAME);
  }
  const [wx, wy] = wheelOf(id);
  bend(
    [
      [fa - 0.01, f + 0.01, 0],
      [fa - 0.06, f + 0.08, 0],
      [wx + 0.012, wy - 0.012, 0],
    ],
    0.009,
    FRAME,
    0.3
  );

  // The engine beside the seat on the right (a real kart's): the crankcase on its mount on the rail, the finned
  // cylinder leaning forward, its head, the carburettor's air box ahead of it (a big round filter on the Big Wheel);
  // the chain back to the sprocket on the back axle under its guard
  const [ew, eh, ed] = s.engine;
  const engX = seatX - 0.03;
  const engZ = 0.2;
  add(box(ew + 0.02, 0.016, ed + 0.02), FRAME, engX, f + 0.012, engZ);
  add(box(ew, eh * 0.5, ed), ENGINE, engX, f + 0.02 + eh * 0.25, engZ);
  const cylH = eh * 0.5;
  const cylY = f + 0.02 + eh * 0.5 + cylH / 2;
  add(tube(ed * 0.34, cylH, 10), ENGINE, engX + 0.01, cylY, engZ, 0, 0, -0.25);
  if (detail > 0) for (let k = 0; k < 4; k++) add(tube(ed * 0.5, 0.007, 10), '#6a6880', engX + 0.01 + (k - 1.5) * cylH * 0.06, cylY - cylH * 0.32 + k * cylH * 0.21, engZ, 0, 0, -0.25);
  add(tube(ed * 0.28, 0.02, 8), CHROME, engX + 0.01 + Math.sin(0.25) * cylH * 0.55, cylY + cylH * 0.52, engZ, 0, 0, -0.25);
  if (s.filter) add(tube(0.045, 0.09, 12), CHROME, engX + ew / 2 + 0.05, cylY - 0.01, engZ, 0, 0, Math.PI / 2);
  else add(box(0.06, 0.05, 0.06), '#2c2f40', engX + ew / 2 + 0.035, cylY - 0.015, engZ);
  if (detail > 0) {
    const sz = engZ + ed / 2 + 0.012;
    add(tube(s.r * 0.55, 0.01, 14), SPROCKET, ra, s.r, sz, Math.PI / 2);
    add(tube(0.02, 0.012, 8), SPROCKET, engX - ew * 0.2, f + 0.04, sz, Math.PI / 2);
    for (const dy of [0.02, -0.02]) rod([engX - ew * 0.2, f + 0.04 + dy, sz], [ra, s.r + dy * s.r * 25, sz], 0.004, '#6b6977', 4);
    add(box(Math.abs(engX - ew * 0.2 - ra) + 0.04, 0.035, 0.008), FRAME, (engX - ew * 0.2 + ra) / 2, (f + 0.04 + s.r) / 2 + 0.03, sz + 0.012, 0, 0, Math.atan2(s.r - f - 0.04, engX - ew * 0.2 - ra));
  }
  // The exhaust: a pipe out of the cylinder's front, down and back along the engine's outside to the silencer
  // canister lying along the kart behind it, over the back axle
  const exhausts: V3[] = [];
  const canY = s.r + 0.06;
  for (const z of s.filter ? [engZ + 0.02, engZ - 0.055] : [engZ + 0.01]) {
    bend(
      [
        [engX + 0.03, cylY + cylH * 0.1, engZ + ed * 0.3],
        [engX + ew * 0.55, cylY - 0.03, engZ + ed * 0.55],
        [engX - ew * 0.3, f + 0.06, engZ + ed * 0.6],
        [ra + 0.07, canY, z],
      ],
      0.011,
      CHROME
    );
    add(tube(0.026, 0.15, 10), CHROME, ra - 0.005, canY, z, 0, 0, Math.PI / 2);
    if (detail > 0) add(tube(0.028, 0.012, 10), FRAME, ra - 0.08, canY, z, 0, 0, Math.PI / 2);
    exhausts.push([ra - 0.09, canY, z]);
  }

  // Behind the seat: a wing on struts, a roll hoop, or a little fin
  if (s.rear === 'wing') {
    const wy2 = seatTop + 0.2;
    const wx2 = bumpX + 0.02;
    for (const z of [-0.14, 0.14]) rod([wx2 + 0.03, floorY + 0.08, z], [wx2, wy2, z], 0.008, FRAME);
    add(box(0.09, 0.014, 0.46), paint, wx2, wy2, 0, 0, 0, 0.18);
    for (const z of [-0.235, 0.235]) add(box(0.1, 0.05, 0.01), FRAME, wx2, wy2, z);
  } else if (s.rear === 'hoop') {
    const hy = seatTop + 0.34;
    const hx = seatX - 0.17;
    for (const z of [-0.11, 0.11]) rod([hx + 0.04, f, z], [hx, hy, z], 0.012, FRAME, 8);
    add(tube(0.012, 0.22, 8), FRAME, hx, hy, 0, Math.PI / 2);
    for (const z of [-0.11, 0.11]) rod([hx, hy - 0.02, z], [ra - 0.02, s.r + 0.02, z * 1.6], 0.009, FRAME);
  } else {
    add(box(0.1, 0.08, 0.008), paint, ra - 0.03, seatTop + 0.09, 0, 0, 0, 0.5);
  }
  // Armour: a plate down each side pod, riveted
  if (s.armour) {
    const { x0, x1, h } = s.pod;
    for (const side of [-1, 1]) {
      add(box(x1 - x0 - 0.04, h * 1.1, 0.016), ARMOUR, (x0 + x1) / 2, floorY + h * 0.6, side * (s.pod.z + 0.012), side * 0.1);
      if (detail > 1) for (const x of [x0 + 0.06, (x0 + x1) / 2, x1 - 0.06]) add(box(0.018, 0.018, 0.012), CHROME, x, floorY + h * 1.0, side * (s.pod.z + 0.024));
    }
  }
  // (docs/vehicles-more-plan.md: the parts a real kart shows) The front uprights each wheel steers on, their arms and
  // the tie rods in to the steering column's foot; the fuel tank between his legs ahead of the seat; the seat's stays
  // back to the axle's bearings; the brake disc on the back axle with its caliper
  if (detail > 0) {
    for (const side of [-1, 1]) {
      const kz = side * (frontIn - 0.02);
      rod([fa + 0.008, f, kz - side * 0.01], [fa - 0.008, s.fr + 0.035, kz], 0.01, FRAME);
      add(box(0.045, 0.01, 0.012), FRAME, fa - 0.03, s.fr - 0.01, kz - side * 0.01);
      rod([fa - 0.05, s.fr - 0.01, kz - side * 0.012], [fa - 0.05, f + 0.03, side * 0.015], 0.005, CHROME, 5);
      rod([seatX - 0.13, seatTop + 0.12, side * 0.08], [ra + 0.01, s.r + 0.015, side * 0.19], 0.007, FRAME, 5);
    }
    const tx = SEAT_X + 0.2;
    add(new THREE.CapsuleGeometry(0.03, 0.05, 4, 8).rotateZ(Math.PI / 2), TANK, tx, floorY + 0.04, 0);
    add(tube(0.012, 0.014, 8), FRAME, tx + 0.015, floorY + 0.075, 0);
    add(tube(s.r * 0.75, 0.007, 18), DISC, ra, s.r, -0.1, Math.PI / 2);
    add(box(0.045, 0.032, 0.024), CALIPER, ra + s.r * 0.5, s.r + s.r * 0.45, -0.1);
  }
  // The rear light (your own kart on the street: its own mesh, swapped for the brake and reversing lenses, `lights()`;
  // a race kart's goes into the body with the rest), on the bumper's back
  const lamps = opts.lights ? lampMaterials() : null;
  const light = new THREE.Mesh(box(0.012, 0.03, 0.12), lamps ? lamps.tail : neon(TAIL, 1.2, 2));
  light.position.set(bumpX - 0.036, floorY + 0.055, -0.14);
  if (!lamps) {
    parts.push(light);
    temp.push(light.geometry);
  }

  const body = mergeMeshes(parts);
  for (const g of temp) g.dispose();
  group.add(body);
  if (lamps) group.add(fx(light));
  // (never inked, as the cars and the bikes: the owner's call, kit.ts BARE; the driver sat in it later keeps his)
  bare(body);

  // The steering wheel, on an axle tilted back towards the driver: its rim, three spokes and the hub
  const axis = new THREE.Vector3(Math.cos(WHEEL_TILT), -Math.sin(WHEEL_TILT), 0).normalize();
  const wheelGeo = new THREE.TorusGeometry(WHEEL_R, 0.014, 8, 18).rotateY(Math.PI / 2).rotateZ(-WHEEL_TILT);
  const spokeGeo = merge(
    [0, 1, 2].map((k) =>
      paintAll(
        new THREE.BoxGeometry(0.01, 0.009, WHEEL_R)
          .translate(0, 0, WHEEL_R / 2)
          .rotateX(Math.PI / 2 + (k * Math.PI * 2) / 3)
          .rotateZ(-WHEEL_TILT)
          .toNonIndexed(),
        WHEEL
      )
    ).concat(paintAll(new THREE.CylinderGeometry(0.022, 0.022, 0.022, 10).rotateZ(Math.PI / 2 - WHEEL_TILT).toNonIndexed(), '#e219e5')),
    true
  )!;
  const wheel = new THREE.Mesh(wheelGeo, toon(WHEEL));
  const spoke = new THREE.Mesh(spokeGeo, carMaterials().detail);
  wheel.add(spoke);
  wheel.position.set(...wheelOf(id));
  group.add(wheel);

  // The number on the nose
  const plateGeo = new THREE.PlaneGeometry(0.1, 0.1).rotateY(Math.PI / 2);
  const plate = new THREE.Mesh(plateGeo, plateMat(1));
  // Lying on the nose's sloping top, a hand off it, so it reads from the chase camera
  plate.position.set(fa + 0.07, floorY + 0.094, 0);
  plate.rotation.z = Math.PI / 2 - 0.24;
  group.add(plate);

  // The wheels: a pivot each (steers about y, rolls about z), the rim facing out
  const { detail: detailMat } = carMaterials();
  const wheels = s.axles.flatMap((x) => {
    const front = x > 0;
    const [r, tw, track] = front ? [s.fr, s.ftw, s.ftrack] : [s.r, s.tw, s.track];
    const geo = kartWheel(r, tw, detail);
    return [track, -track].map((z) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, r, z);
      const w = new THREE.Mesh(geo, detailMat);
      if (z < 0) w.rotation.y = Math.PI;
      w.castShadow = true;
      pivot.add(w);
      group.add(pivot);
      return { pivot, mesh: w, front, r, tw };
    });
  });

  /* ---------- The look (dress()) ---------- */

  const dressGroup = new THREE.Group();
  group.add(dressGroup);
  const underglow = new THREE.Mesh(new THREE.PlaneGeometry(KART_L * 1.1, KART_W).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#00c2ff', map: glowTex, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  underglow.position.y = 0.012;
  underglow.visible = false;
  group.add(fx(underglow));
  let glowOn = false;
  let glowWanted = false;

  // (the wheels, the steering wheel and the number too)
  bare(group);

  /* ---------- The driver ---------- */

  const seatAt = new THREE.Vector3(seatX, seatTop, 0);
  const eye = new THREE.Vector3(...eyeOf(id));
  let driver: Degen | null = null;
  let leanAmt = 0;
  let headYaw = 0;
  let wheelTurn = 0;

  /** Pose the driver: seated low, feet on the pedals, leaning, hands on the wheel's grips (kartframe.ts) */
  function poseDriver() {
    if (!driver) return;
    kartPose(driver.pose, id, leanAmt, headYaw, wheelTurn);
    driver.update();
  }

  let roll = 0;
  return {
    group,
    id,
    exhausts,
    seatAt,
    eye,
    eyeDip: EYE_DIP,
    drive(dist: number, steer = 0) {
      roll -= dist;
      for (const w of wheels) {
        // (each wheel rolls by its own size: the front ones are smaller)
        w.mesh.rotation.z = (w.mesh.rotation.y ? -roll : roll) / w.r;
        w.pivot.rotation.y = w.front ? steer : 0;
      }
      // The wheel turns with the steering (about twice as far), the hands with it
      const want = steer * 2.2;
      if (Math.abs(want - wheelTurn) > 1e-3) {
        wheelTurn = want;
        wheel.quaternion.setFromAxisAngle(axis, wheelTurn);
        poseDriver();
      }
    },
    setNumber(n: number) {
      plate.material = plateMat(Math.max(1, Math.min(99, Math.round(n))));
    },
    dress(look: KartLook) {
      this.setNumber(look.number);
      dressGroup.clear();
      for (const w of wheels) for (const c of [...w.mesh.children]) w.mesh.remove(c);
      // The decals on the side pods' outer faces, a hand off them (nothing flush)
      const dc = toon(look.decalColour);
      const { x0, x1, h } = s.pod;
      for (const side of [-1, 1]) {
        const z = side * (s.pod.z + 0.006);
        const on = (g: THREE.BufferGeometry, x: number, y: number) => {
          const m = new THREE.Mesh(g, dc);
          m.position.set(x, floorY + y, z);
          dressGroup.add(bare(m));
        };
        const len = x1 - x0 - 0.08;
        const mid = (x0 + x1) / 2 - 0.02;
        if (look.decal === 'stripes') for (const y of [h * 0.42, h * 0.62]) on(new THREE.BoxGeometry(len, 0.013, 0.003), mid, y);
        else if (look.decal === 'checks') {
          for (let k = 0; k < 6; k++) for (let j = 0; j < 2; j++) if ((k + j) % 2 === 0) on(new THREE.BoxGeometry(len / 6, h * 0.26, 0.003), x0 + 0.04 + (len / 6) * (k + 0.5), h * 0.36 + j * h * 0.26);
        } else if (look.decal === 'diamond') {
          const g = new THREE.BoxGeometry(0.045, 0.045, 0.003);
          g.rotateZ(Math.PI / 4);
          on(g, mid, h * 0.52);
        } else if (look.decal === 'flames') {
          // Three tongues licking back from the front of the pod
          const shape = new THREE.Shape();
          shape.moveTo(0, 0);
          shape.quadraticCurveTo(-0.08, 0.02, -0.14, 0.05);
          shape.quadraticCurveTo(-0.09, 0.035, -0.08, 0.06);
          shape.quadraticCurveTo(-0.16, 0.06, -0.24, 0.09);
          shape.quadraticCurveTo(-0.14, 0.075, -0.1, 0.095);
          shape.quadraticCurveTo(-0.05, 0.08, 0, 0.1);
          shape.closePath();
          // (flat, both sides drawn: the same shape faces out on either pod, the tongues licking back)
          const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 4), flameDecal(look.decalColour));
          m.position.set(x1 - 0.03, floorY + h * 0.2, z);
          m.scale.setScalar(0.62);
          dressGroup.add(bare(m));
        }
      }
      // The rims' caps (their face, the rim's colour) and the tyres' sidewall stripes
      const rim = toon(look.rim);
      const stripe = look.tyreStripe ? toon(look.tyreStripe) : null;
      for (const w of wheels) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(w.r * 0.42, w.r * 0.42, 0.004, 14).rotateX(Math.PI / 2), rim);
        cap.position.z = w.tw / 2 + 0.006;
        w.mesh.add(bare(cap));
        if (stripe) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(w.r * 0.78, 0.005, 4, 22), stripe);
          ring.position.z = w.tw / 2 + 0.002;
          w.mesh.add(bare(ring));
        }
      }
      // The underglow: a soft pool of the colour under it, shown at night (glow())
      underglow.visible = false;
      glowOn = !!look.glow;
      if (look.glow) (underglow.material as THREE.MeshBasicMaterial).color.set(look.glow);
      underglow.visible = glowOn && glowWanted;
    },
    glow(on: boolean) {
      glowWanted = on;
      underglow.visible = glowOn && on;
    },
    seat(degen: Degen | null) {
      if (driver) {
        driver.g.removeFromParent();
        if (driver.held) driver.held.visible = true;
      }
      driver = degen;
      if (!degen) return;
      const g = degen.g;
      g.rotation.set(0, Math.PI / 2, 0);
      g.scale.setScalar(DRIVER_SCALE);
      g.position.set(...driverRoot(id));
      // Whatever he carries stays put away while he drives
      if (degen.held) degen.held.visible = false;
      group.add(g);
      poseDriver();
    },
    lights: lamps
      ? (brake: boolean, reverse: boolean) => {
          light.material = reverse ? lamps.reverse : brake ? lamps.brake : lamps.tail;
        }
      : undefined,
    lean(amount: number) {
      const a = THREE.MathUtils.clamp(amount, -1, 1);
      if (Math.abs(a - leanAmt) < 1e-3) return;
      leanAmt = a;
      poseDriver();
    },
    look(yaw: number) {
      const y = THREE.MathUtils.clamp(yaw, -1, 1);
      if (Math.abs(y - headYaw) < 1e-3) return;
      headYaw = y;
      poseDriver();
    },
    dispose() {
      if (driver) {
        driver.g.removeFromParent();
        if (driver.held) driver.held.visible = true;
        driver = null;
      }
      group.removeFromParent();
      body.traverse((c) => {
        if (c instanceof THREE.Mesh) c.geometry.dispose();
      });
      if (lamps) light.geometry.dispose();
      wheelGeo.dispose();
      spokeGeo.dispose();
      plateGeo.dispose();
    },
  };
}

/* ---------- Silhouettes ---------- */

/**
 * A side-on silhouette of a model for the hut's cards: the body's outline and the
 * wheels, all at one scale in a 120 x 60 box, so sizes compare.
 */
export function kartSilhouette(id: KartId): string {
  const s = SHAPES[id];
  const k = 100;
  const pt = ([x, y]: V2) => `${(60 + x * k).toFixed(1)},${(56 - y * k).toFixed(1)}`;
  const [ra, fa] = s.axles;
  const fl = s.floor;
  const tip = fa + s.nose + (s.bullbar ? 0.04 : 0);
  const back = ra - s.r - 0.075;
  const [wx, wy] = wheelOf(id);
  // Round the kart clockwise from the nose: the cone, the front panel, the column up to the wheel, the seat's back, what's behind it, the bumper
  const body: V2[] = [
    [tip, fl + 0.02],
    [tip, fl + 0.07],
    [fa + 0.02, fl + 0.1],
    [fa + 0.01, fl + 0.22],
    [fa - 0.03, fl + 0.22],
    [wx + 0.03, wy + 0.03],
    [wx - 0.01, wy + 0.04],
    [SEAT_X + 0.08, s.seat + 0.04],
    [SEAT_X - 0.08, s.seat + 0.02],
    [SEAT_X - 0.2, s.seat + 0.24],
    ...(s.rear === 'wing' ? ([[back + 0.1, s.seat + 0.18], [back - 0.0, s.seat + 0.24], [back + 0.0, s.seat + 0.17]] as V2[]) : s.rear === 'hoop' ? ([[SEAT_X - 0.15, s.seat + 0.35], [SEAT_X - 0.19, s.seat + 0.35]] as V2[]) : ([[ra + 0.02, s.seat + 0.14], [ra - 0.06, s.seat + 0.08]] as V2[])),
    [back, fl + 0.09],
    [back, fl + 0.02],
  ];
  const wheels = ([[ra, s.r], [fa, s.fr]] as V2[]).map(([x, r]) => `<circle class="wheel" cx="${(60 + x * k).toFixed(1)}" cy="${(56 - r * k).toFixed(1)}" r="${(r * k).toFixed(1)}"/>`).join('');
  return `<svg viewBox="0 0 120 60" aria-hidden="true"><path d="M${body.map(pt).join('L')}Z"/>${wheels}</svg>`;
}

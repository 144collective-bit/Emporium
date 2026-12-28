/*
 * Your motorbikes, drawn (vehicle plan Phase 7): a chunk of its own, fetched
 * once the city is up (index.ts hands `createBike` to the garage's stand,
 * garage.ts `BIKE_3D`), so the boot carries only the numbers (mybike.ts).
 *
 * In the cars' cartoon style, +x the front, the origin on the ground under
 * its middle; the fixed parts merged into one vertex-coloured mesh (the paint
 * folded in, mergeMeshes), the lamps' neon with them, then the fork (it
 * steers: the front wheel, its legs or stem, the bars, the headlamp) and the
 * two wheels (they roll): a handful of draw calls a bike.
 *
 * - **Hop Scoot** (scooter): a rounded body under the seat, a floorboard, a
 *   leg shield, a stem up to the bars with the headlamp in its cowl, small
 *   wheels, a top box on the rack.
 * - **Alley Cat** (street bike): a naked frame, the engine block, a tank, a
 *   flat bench and a tail, a round headlamp on the forks, an exhaust down the
 *   right, a swingarm.
 * - **Neon Blade** (sport bike): a full fairing with a screen, twin slim
 *   lamps, a tail hump, clip-ons low, rear-set pegs.
 *
 * Its lights (the polish plan's Phase 6, as the car's: `lights()`): the
 * tail lamp swaps to the brake or reversing lens, and small amber indicators
 * under the mirrors and beside the tail lamp flash a side (cars.ts
 * `lampMaterials()`, shared). The traffic's bikes are life.ts's.
 *
 * The rider is any Degen (createDegen) at the drivers' size, sat with
 * `seat()`: his hips on the seat, leant forward by the bike's `tuck`, his
 * hands on the grips through reachArm() (turned with the bars), his feet on
 * the pegs through reachLeg(); `pose()` puts his left foot down as it stops
 * (bike-sim.ts `footDown()`). The lean is the whole bike's (drive.ts tips
 * its group), rider and all.
 */
import * as THREE from 'three';
import { carMaterials, extrude, lampMaterials, merge } from './cars';
import type { Degen } from './character';
import { bare, fx, mergeMeshes, moving, neon, toon } from './kit';
import { paintAll } from './carparts';
import { BIKES, QUAD, steeringHead, wheelZs, type BikeId } from './mybike';
import { ridePose, riderRoot } from './acts';
import { holdOn } from './skeleton';
import { DRIVER_SCALE } from './carinside';

const FRAME = '#24222d';
const DARK = '#1b1830';
const ENGINE = '#3b3946';
const ALLOY = '#a9a7b6';
const CHROME = '#dcdaf0';
const GRIP = '#14121f';
const SEAT = '#25222c';
const RUBBER = '#17151f';
const RIM_DARK = '#2b2a3a';
const RIM_SILVER = '#c9c4e6';
const DISC = '#b4b2c0';
const SPROCKET = '#4a4856';
const CHAIN = '#6b6977';
const SPRING = '#d0402f';
const GOLD = '#c9a23a';
const RED_CALIPER = '#c8322b';
const AMBER = '#b8792a';
const PLATE = '#e9e7ef';
const DIAL = '#e9e6f0';
const TFT = '#22324a';
const SCREEN = '#4b6a86';
const MIRROR = '#a9c8ea';
const TAIL = '#ff2b2b';
const HEAD = '#fff4c2';

type V2 = [number, number];
type V3 = [number, number, number];
const shape = (pts: V2[]) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const tube = (r: number, len: number, n = 8) => new THREE.CylinderGeometry(r, r, len, n);
/** A tube from a to b (in x, y; at z) */
function rod(r: number, a: V2, b: V2, z = 0, n = 8) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return tube(r, len, n)
    .rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2)
    .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
}
const UP = new THREE.Vector3(0, 1, 0);
/** A tube from a to b anywhere (`n` sides) */
function rod3(r: number, a: V3, b: V3, n = 6) {
  const va = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(va);
  const g = tube(r, d.length(), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
  return g.translate(va.x + d.x / 2, va.y + d.y / 2, va.z + d.z / 2);
}
/** A bent pipe through the points (the exhaust's headers, the cables) */
function pipe(pts: V3[], r: number, segs = 14, n = 6) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), segs, r, n, false);
}
/** A box laid along a to b (in x, y; at z), `t` thick in y and `w` across */
function bar(a: V2, b: V2, t: number, w: number, z = 0) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return box(len, t, w).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
}
/**
 * A sculpted part: its side outline pushed out `depth` across the bike with its edges rounded, then narrowed by
 * `narrow(x, y)` (a share of its width at that point: a tank's top and tail drawn in, a seat tapering back)
 */
function sculpt(pts: V2[], depth: number, round: number, narrow?: (x: number, y: number) => number) {
  const g = extrude(shape(pts), depth, round, 1, 2);
  if (narrow) {
    const a = g.attributes.position.array as Float32Array;
    for (let i = 0; i < a.length; i += 3) a[i + 2] *= narrow(a[i], a[i + 1]);
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  }
  return g;
}
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
/** A band round an arc about (cx, cy), from r0 to r1, between the angles a0 and a1 (from +x, anticlockwise), `depth` across */
function arcBand(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, depth: number) {
  const sh = new THREE.Shape();
  sh.absarc(cx, cy, r1, a0, a1, false);
  sh.absarc(cx, cy, r0, a1, a0, true);
  return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -depth / 2);
}
/** A disc facing across the bike (axis z), `t` thick */
const disc = (r: number, t: number, n = 18) => new THREE.CylinderGeometry(r, r, t, n).rotateX(Math.PI / 2);
/** A coil spring from a to b (in x, y; at z): a helix of `turns` */
function coil(a: V2, b: V2, z: number, rad: number, turns: number, wire = 0.006) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const pts: THREE.Vector3[] = [];
  const n = Math.round(turns * 8);
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const ang = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(ang) * rad, t * len, Math.sin(ang) * rad));
  }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, wire, 4, false);
  return g.rotateZ(Math.atan2(dy, dx) - Math.PI / 2).translate(a[0], a[1], z);
}
/** A sprocket: a toothed disc (`teeth` of them), `t` thick, facing across */
function sprocket(r: number, teeth: number, t: number) {
  const pts: V2[] = [];
  for (let k = 0; k < teeth * 2; k++) {
    const a = (k / (teeth * 2)) * Math.PI * 2;
    const rr = k % 2 ? r * 0.9 : r;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  return new THREE.ExtrudeGeometry(shape(pts), { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2);
}

/* ---------- The wheels (docs/bikes-plan.md) ---------- */

/** The front tyre against the rear's width (`tw`): narrower, as a real bike's */
const FRONT_TW = 0.66;
/** Each model's wheels: the rim's colour, its spokes (how many, split in two or not), and the brake discs */
const WHEELS: Record<BikeId, { rim: string; spokes: number; split: boolean; discs: 'twin' | 'left' }> = {
  scooter: { rim: RIM_SILVER, spokes: 5, split: false, discs: 'left' },
  streetbike: { rim: RIM_DARK, spokes: 5, split: true, discs: 'twin' },
  sportbike: { rim: RIM_DARK, spokes: 3, split: true, discs: 'twin' },
  atv: { rim: RIM_DARK, spokes: 5, split: false, discs: 'left' },
};
/** Where the rim is, inside the tyre's wall */
const rimR = (s: { r: number }) => s.r - 0.055 * (s.r / 0.185);
const discR = (s: { r: number }, front: boolean) => rimR(s) * (front ? 0.82 : 0.6);
/** A wheel, the axle along z: a round motorcycle tyre on a cast rim, its spokes and hub, and its brake discs (and the rear's sprocket on its left) */
const wheelGeos = new Map<string, THREE.BufferGeometry>();
function bikeWheel(id: BikeId, front: boolean) {
  const key = `${id}:${front}`;
  let g = wheelGeos.get(key);
  if (g) return g;
  const s = BIKES[id];
  const w = WHEELS[id];
  const tw = front && !QUAD[id] ? s.tw * FRONT_TW : s.tw;
  const r = s.r;
  const rc = rimR(s);
  const parts: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, hex: string) => void parts.push(paintAll(geo.index ? geo.toNonIndexed() : geo, hex));
  // The tyre: its section rounded right over the crown, as a bike's is (it leans on its shoulders)
  const h = r - rc;
  const prof = [
    [rc + 0.002, -tw * 0.4],
    [rc + h * 0.3, -tw * 0.5],
    [rc + h * 0.65, -tw * 0.47],
    [rc + h * 0.88, -tw * 0.33],
    [r, 0],
    [rc + h * 0.88, tw * 0.33],
    [rc + h * 0.65, tw * 0.47],
    [rc + h * 0.3, tw * 0.5],
    [rc + 0.002, tw * 0.4],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  add(new THREE.LatheGeometry(prof, 22).rotateX(Math.PI / 2), RUBBER);
  // The rim: its hoop and a lip each side, the spokes from the hub (each split in two near the rim on the cast
  // ones), the hub
  add(new THREE.CylinderGeometry(rc, rc, tw * 0.8, 22, 1, true).rotateX(Math.PI / 2), w.rim);
  for (const side of [-1, 1]) {
    const lip = new THREE.RingGeometry(rc - 0.012, rc + 0.004, 22);
    if (side < 0) lip.rotateY(Math.PI);
    add(lip.translate(0, 0, side * tw * 0.4), w.rim);
  }
  for (let k = 0; k < w.spokes; k++) {
    const a = (k / w.spokes) * Math.PI * 2;
    for (const off of w.split ? [-0.11, 0.11] : [0]) {
      const len = rc - 0.035;
      add(box(len, w.split ? 0.012 : 0.02, 0.014).translate(0.035 + len / 2, 0, 0).rotateZ(a + off * (1 - 0.035 / rc)), w.rim);
    }
  }
  add(disc(0.03, tw * 0.75, 10), w.rim);
  // The brake discs: steel on a dark carrier, drilled (both sides on the front of the street and sport bikes, the
  // left only on the scooter's; the rear's on its right, the sprocket on its left)
  const rd = discR(s, front);
  const zs = front ? (w.discs === 'twin' ? [-1, 1] : [-1]) : id === 'scooter' ? [] : [1];
  for (const side of zs) {
    const z = side * (tw * 0.5 + 0.012);
    add(disc(rd, 0.006, 22).translate(0, 0, z), DISC);
    add(disc(rd * 0.6, 0.012, 12).translate(0, 0, z), SPROCKET);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      add(disc(0.006, 0.0115, 5).translate(Math.cos(a) * rd * 0.8, Math.sin(a) * rd * 0.8, z), DARK);
    }
  }
  if (!front && id !== 'scooter') add(sprocket(0.075, 21, 0.008).translate(0, 0, -(tw * 0.5 + 0.012)), SPROCKET);
  g = merge(parts, true)!;
  wheelGeos.set(key, g);
  return g;
}

export interface Bike {
  group: THREE.Group;
  id: BikeId;
  /** Roll the wheels by a distance and turn the bars (radians, left positive, as the cars' wheels) */
  drive(dist: number, steer?: number): void;
  /** The rider's pose: the bars' turn, and how far his left foot is down (0 on the pegs, 1 on the ground) */
  pose(steer: number, foot: number): void;
  /** Sit a Degen on it (null takes him off) */
  seat(degen: Degen | null): void;
  /** His eyes, in bike space (the helmet camera) */
  eye: THREE.Vector3;
  /** What the lights show: the brakes, reversing, and which indicator is lit this frame (if any) */
  lights(brake: boolean, reverse: boolean, turn: 'L' | 'R' | null): void;
  dispose(): void;
}

/** A colour, or a material (your own bike's lamps are neon), or the paint */
type Col = string | THREE.Material;
/** Lay a part: its geometry, colour, where it goes (bike space) and whether it steers (the fork's) */
type Add = (geo: THREE.BufferGeometry, color: Col, x?: number, y?: number, z?: number, steers?: boolean) => void;
/** What a bike's shape says about it: the steering head, and its indicators' lit lenses, front (on the fork) and rear (its +z one) */
interface Shaped {
  head: THREE.Vector3;
  frontLens: V3;
  rearLens: V3;
  /** Do the front indicators turn with the bars (on the fork), or stay with the body (the sport bike's, in its fairing's mirrors)? */
  frontSteers: boolean;
}

/**
 * The fork, the bars and what turns with them, from the steering head down to the front axle (each model's own
 * look given): the legs (telescopic, or upside down on the sport bike), the yokes, the front mudguard, the calipers
 * on the discs, the bars and their levers, the mirrors, the cables
 */
function forkAndBars(id: BikeId, add: Add, paint: Col, o: { usd?: boolean; legZ: number; caliper: string; bars: 'riser' | 'clipon' | 'cowl' }) {
  const s = BIKES[id];
  const fa = s.axles[1];
  const [bx, by, bh] = s.bars;
  const [hx, hy] = steeringHead(id);
  const twF = s.tw * FRONT_TW;
  // Along the fork: from the head down to the axle
  const ux = fa - hx;
  const uy = s.r - hy;
  const ul = Math.hypot(ux, uy);
  const at = (t: number): V2 => [hx + (ux / ul) * t, hy + (uy / ul) * t];
  const top = at(-0.06);
  const bottomYoke = at(0.08);
  const mid = at(ul * 0.55);
  const foot: V2 = [fa + (ux / ul) * 0.02, s.r + (uy / ul) * 0.02];
  for (const z of [-o.legZ, o.legZ]) {
    if (o.usd) {
      // Upside down: the thick outer tubes up top, the gold inner tubes below, a dark clamp at the axle
      add(rod(0.026, top, mid, z, 10), DARK, 0, 0, 0, true);
      add(rod(0.018, mid, foot, z, 10), GOLD, 0, 0, 0, true);
      add(box(0.05, 0.05, 0.035), DARK, foot[0], foot[1] + 0.005, z, true);
    } else {
      // Telescopic: chrome stanchions into the dark sliders, a cap on each
      add(rod(0.018, top, mid, z, 10), CHROME, 0, 0, 0, true);
      add(rod(0.025, at(ul * 0.5), foot, z, 10), DARK, 0, 0, 0, true);
      add(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 10).translate(top[0], top[1] + 0.004, z), DARK, 0, 0, 0, true);
    }
  }
  // The yokes across, the steering stem between them
  for (const [p, t] of [[top, 0.022], [bottomYoke, 0.03]] as const) add(box(0.075, t, o.legZ * 2 + 0.05), FRAME, p[0], p[1], 0, true);
  // The front mudguard over the tyre, and the calipers on the discs
  add(arcBand(fa, s.r, s.r + 0.012, s.r + 0.03, 0.35, 2.55, twF + 0.035), paint, 0, 0, 0, true);
  const rd = discR(s, true);
  const ca = 2.65;
  const sides = WHEELS[id].discs === 'twin' ? [-1, 1] : [-1];
  for (const side of sides) {
    const cz = side * (twF * 0.5 + 0.012);
    add(box(0.07, 0.045, 0.03).rotateZ(ca - Math.PI / 2), o.caliper, fa + Math.cos(ca) * rd * 0.86, s.r + Math.sin(ca) * rd * 0.86, cz, true);
  }
  // The bars: on risers from the top yoke (the street bike), clipped to the legs under it (the sport bike), or in
  // the scooter's cowl; the grips, a lever ahead of each (the brake on the right, the clutch on the left), the
  // switch gear, the brake's reservoir, the cables down to the head, the mirrors on their stalks
  const gz = bh - 0.045;
  if (o.bars === 'riser') {
    for (const z of [-0.035, 0.035]) add(box(0.03, 0.04, 0.025), DARK, top[0], top[1] + 0.03, z, true);
    add(rod3(0.012, [top[0], top[1] + 0.05, -0.12], [top[0], top[1] + 0.05, 0.12]), FRAME, 0, 0, 0, true);
    for (const z of [-1, 1]) add(rod3(0.012, [top[0], top[1] + 0.05, z * 0.12], [bx + 0.01, by, z * (gz - 0.04)]), FRAME, 0, 0, 0, true);
  } else if (o.bars === 'clipon') {
    for (const z of [-1, 1]) {
      const c = at(0.02);
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10).translate(c[0], c[1], z * o.legZ), DARK, 0, 0, 0, true);
      add(rod3(0.011, [c[0], c[1], z * (o.legZ + 0.02)], [bx + 0.01, by, z * (gz - 0.04)]), FRAME, 0, 0, 0, true);
    }
  }
  for (const z of [-1, 1]) {
    add(tube(0.02, 0.09).rotateX(Math.PI / 2), GRIP, bx, by, z * gz, true);
    add(box(0.035, 0.03, 0.03), DARK, bx + 0.005, by + 0.005, z * (gz - 0.06), true);
    add(rod3(0.006, [bx + 0.02, by + 0.004, z * (gz - 0.055)], [bx + 0.085, by - 0.02, z * (gz + 0.035)], 4), ALLOY, 0, 0, 0, true);
    add(pipe([[bx + 0.01, by - 0.01, z * (gz - 0.06)], [bx + 0.08, by - 0.05, z * 0.09], [hx + 0.02, hy - 0.02, z * 0.03]], 0.005, 8, 4), DARK, 0, 0, 0, true);
    {
      // The mirror: a stalk up and out, a round head facing back, its glass
      const m: V3 = [bx + 0.035, by + 0.1, z * (bh + 0.015)];
      add(rod3(0.005, [bx + 0.01, by + 0.01, z * (gz - 0.06)], m, 4), DARK, 0, 0, 0, true);
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 12).rotateZ(Math.PI / 2).scale(1, 0.8, 1.25), DARK, m[0] + 0.008, m[1] + 0.016, m[2], true);
      add(new THREE.CircleGeometry(0.025, 12).rotateY(-Math.PI / 2).scale(1, 0.8, 1.25), MIRROR, m[0] + 0.0005, m[1] + 0.016, m[2], true);
    }
  }
  add(box(0.03, 0.022, 0.035), DARK, bx + 0.03, by + 0.025, gz - 0.1, true);
  return { at, top, bottomYoke };
}

/** Footpegs with their hangers, and the brake pedal (right) and gear lever (left) ahead of them */
function pegs(id: BikeId, add: Add, hanger: string) {
  const [px, py, pz] = BIKES[id].pegs;
  for (const z of [-1, 1]) {
    add(tube(0.013, 0.08).rotateX(Math.PI / 2), RUBBER, px, py, z * pz);
    add(bar([px + 0.02, py + 0.01], [px + 0.1, py + 0.08], 0.03, 0.012, z * (pz - 0.045)), hanger);
    add(bar([px, py], [px + 0.12, py - 0.015], 0.012, 0.012, z * (pz - 0.025)), ALLOY);
  }
}

/** The chain on the left from the gearbox's sprocket to the rear wheel's, and a guard over its top run */
function chain(id: BikeId, add: Add, front: V2, guard: string) {
  const s = BIKES[id];
  const ra = s.axles[0];
  const z = -(s.tw * 0.5 + 0.012);
  add(sprocket(0.032, 14, 0.01), SPROCKET, front[0], front[1], z);
  for (const side of [1, -1]) add(bar([front[0], front[1] + side * 0.034], [ra, s.r + side * 0.077], 0.012, 0.01, z), CHAIN);
  add(bar([front[0] - 0.04, front[1] + 0.05], [ra + 0.16, s.r + 0.1], 0.008, 0.03, z - 0.004), guard);
}

/** The swingarm from its pivot back to the rear axle, both sides (or the scooter's engine on its left) */
function swingarm(id: BikeId, add: Add, pivot: V2, color: string, deep: number) {
  const s = BIKES[id];
  const ra = s.axles[0];
  for (const side of [-1, 1]) {
    const z = side * (s.tw * 0.5 + 0.03);
    add(bar(pivot, [ra, s.r], deep, 0.03, z), color);
    add(box(0.04, deep + 0.01, 0.034), DARK, ra + 0.01, s.r, z);
  }
  add(box(0.04, deep * 0.8, s.tw + 0.06), color, pivot[0] - 0.06, pivot[1] - 0.004, 0);
  add(tube(0.016, s.tw + 0.1).rotateX(Math.PI / 2), DARK, pivot[0], pivot[1], 0);
}

/** Every part of a bike, laid through `add` (the paint, the lamps as given) */
function shapeBike(id: BikeId, add: Add, paint: Col, tailLamp: Col, headLamp: Col): Shaped {
  const s = BIKES[id];
  const [ra, fa] = s.axles;
  const [bx, by] = s.bars;
  const head = new THREE.Vector3(...steeringHead(id), 0);
  const [hx, hy] = [head.x, head.y];
  if (id === 'streetbike') {
    /* The Alley Cat: a naked roadster. A steel cradle frame round an air-cooled parallel twin, a teardrop tank, a
       flat bench, a round lamp on chrome forks, twin shocks with red springs, a chain, the pipes sweeping back to a
       silencer on the right */
    forkAndBars(id, add, paint, { legZ: 0.07, caliper: GOLD, bars: 'riser' });
    // The frame: the top tube under the tank, the twin down tubes and the cradle under the engine, up to the pivot
    add(rod(0.022, [hx - 0.01, hy - 0.02], [-0.13, 0.44]), FRAME);
    for (const z of [-0.055, 0.055]) {
      add(rod(0.018, [hx + 0.005, hy - 0.06], [0.2, 0.11], z), FRAME);
      add(rod(0.018, [0.2, 0.09], [-0.07, 0.09], z), FRAME);
      add(rod(0.018, [-0.08, 0.09], [-0.12, 0.44], z), FRAME);
      add(rod(0.016, [-0.12, 0.42], [-0.52, 0.47], z * 1.5), FRAME);
    }
    // The engine: the crankcase, the side covers (the clutch's on the right, the alternator's on the left), the
    // finned cylinders leaning forward, the head and its cam cover, the carbs behind
    add(sculpt([[-0.11, 0.1], [0.14, 0.1], [0.17, 0.17], [0.13, 0.27], [-0.05, 0.28], [-0.12, 0.21]], 0.2, 0.025), ENGINE);
    add(disc(0.065, 0.03, 16), ALLOY, 0.03, 0.17, 0.11);
    add(disc(0.055, 0.03, 16), ALLOY, -0.05, 0.19, -0.11);
    const lean = -0.28;
    for (let k = 0; k < 7; k++) add(box(0.15, 0.011, 0.24).rotateZ(lean), ALLOY, 0.08 + k * 0.007, 0.29 + k * 0.021, 0);
    add(box(0.11, 0.15, 0.2).rotateZ(lean), ENGINE, 0.095, 0.35, 0);
    add(sculpt([[0.06, 0.43], [0.19, 0.4], [0.2, 0.45], [0.08, 0.48]], 0.2, 0.015), ALLOY);
    for (const z of [-0.06, 0.06]) add(tube(0.025, 0.07).rotateZ(Math.PI / 2 - 0.2), DARK, -0.02, 0.38, z);
    // The exhaust: two headers out of the head's front, down past the engine and under it, joined on the right,
    // back to the silencer under the seat
    for (const z of [-0.05, 0.05]) add(pipe([[0.17, 0.39, z], [0.2, 0.32, z], [0.19, 0.14, z * 0.8], [0.1, 0.075, z * 0.5], [-0.12, 0.085, 0.09], [-0.2, 0.15, 0.13]], 0.016), CHROME);
    add(rod(0.038, [-0.2, 0.15], [-0.5, 0.27], 0.13, 12), CHROME);
    add(rod(0.03, [-0.5, 0.27], [-0.52, 0.28], 0.13, 12), DARK);
    add(bar([-0.26, 0.2], [-0.4, 0.25], 0.05, 0.012, 0.17), DARK);
    // The tank: a teardrop over the frame, drawn in at its top and its tail; its cap
    add(
      sculpt([[0.19, 0.49], [0.18, 0.555], [0.09, 0.578], [-0.02, 0.565], [-0.075, 0.52], [-0.065, 0.47], [0.08, 0.455], [0.18, 0.47]], 0.27, 0.05, (x, y) => (1 - 0.3 * clamp01((y - 0.5) / 0.08)) * (1 - 0.3 * clamp01((0.02 - x) / 0.1))),
      paint
    );
    add(disc(0.026, 0.012, 12).rotateX(Math.PI / 2), CHROME, 0.07, 0.581, 0);
    // The bench: flat where he sits, up a step for a pillion, a seam round its edge
    add(sculpt([[-0.07, 0.47], [-0.09, 0.484], [-0.32, 0.48], [-0.42, 0.505], [-0.56, 0.5], [-0.58, 0.465], [-0.1, 0.445]], 0.24, 0.03, (x) => 1 - 0.2 * clamp01((-x - 0.25) / 0.3)), SEAT);
    // The side panels under the seat, the tail's small cowl, the tail lamp, the hugger over the rear wheel, the
    // number plate on its hanger
    add(sculpt([[-0.12, 0.44], [-0.46, 0.46], [-0.48, 0.41], [-0.26, 0.33], [-0.12, 0.35]], 0.19, 0.02), paint);
    add(sculpt([[-0.52, 0.46], [-0.6, 0.47], [-0.61, 0.44], [-0.52, 0.43]], 0.15, 0.015), paint);
    add(box(0.022, 0.035, 0.1), tailLamp, -0.612, 0.452, 0);
    add(arcBand(ra, s.r, s.r + 0.012, s.r + 0.026, 0.9, 2.2, s.tw + 0.03), FRAME);
    add(bar([-0.55, 0.43], [-0.64, 0.32], 0.02, 0.05), DARK);
    add(box(0.006, 0.09, 0.15).rotateZ(-0.2), PLATE, -0.648, 0.3, 0);
    // The twin shocks, chrome bodies inside red springs, from the swingarm up to the subframe
    for (const z of [-0.085, 0.085]) {
      add(rod(0.014, [-0.34, 0.2], [-0.27, 0.45], z, 8), CHROME);
      add(coil([-0.33, 0.23], [-0.285, 0.4], z, 0.026, 7), SPRING);
    }
    swingarm(id, add, [-0.08, 0.25], FRAME, 0.04);
    chain(id, add, [-0.03, 0.17], FRAME);
    // The rear caliper on its bracket over the disc (right)
    add(box(0.06, 0.04, 0.026), GOLD, ra + 0.04, s.r + discR(s, false) * 0.8, s.tw * 0.5 + 0.012);
    pegs(id, add, ALLOY);
    // The side stand, folded up along the frame (left)
    add(rod(0.01, [-0.06, 0.11], [-0.24, 0.1], -0.075), DARK);
    // The round headlamp in its chrome shell on ears from the forks, the speedo and rev counter on the top yoke,
    // the front indicators on stalks
    const lx = hx + 0.085;
    const ly = hy - 0.05;
    add(new THREE.CylinderGeometry(0.066, 0.058, 0.065, 18).rotateZ(Math.PI / 2), CHROME, lx, ly, 0, true);
    add(new THREE.CircleGeometry(0.056, 18).rotateY(Math.PI / 2), headLamp, lx + 0.0335, ly, 0, true);
    for (const z of [-0.06, 0.06]) add(rod3(0.008, [lx - 0.02, ly, z], [hx + 0.01, ly + 0.02, z * 1.15], 4), CHROME, 0, 0, 0, true);
    for (const z of [-0.042, 0.042]) {
      add(new THREE.CylinderGeometry(0.031, 0.031, 0.028, 14).rotateZ(0.6), DARK, hx - 0.02, hy + 0.1, z, true);
      add(new THREE.CircleGeometry(0.026, 14).rotateX(-Math.PI / 2).rotateZ(0.6), DIAL, hx - 0.012, hy + 0.111, z, true);
    }
    const fl: V3 = [lx - 0.01, ly - 0.02, 0.115];
    for (const z of [-1, 1]) {
      add(rod3(0.006, [lx - 0.03, ly - 0.02, z * 0.07], [fl[0], fl[1], z * fl[2]], 4), DARK, 0, 0, 0, true);
      add(box(0.024, 0.02, 0.022), AMBER, fl[0], fl[1], z * fl[2], true);
    }
    const rl: V3 = [-0.6, 0.38, 0.075];
    for (const z of [-1, 1]) add(box(0.022, 0.02, 0.022), AMBER, rl[0], rl[1], z * rl[2]);
    return { head, frontLens: fl, rearLens: rl, frontSteers: true };
  }
  if (QUAD[id]) return shapeQuad(id, add, paint, tailLamp, headLamp, head);
  if (id === 'sportbike') {
    /* The Neon Blade: a supersport. An alloy twin-spar frame, the fairing all round its engine with vents, twin slim
       lamps in its nose under a tinted screen, upside-down gold forks with radial red calipers on big twin discs, a
       slim tank and seat, the tail swept up and sharp, a stubby silencer low on the right, rear-set pegs */
    const f = forkAndBars(id, add, paint, { usd: true, legZ: 0.072, caliper: RED_CALIPER, bars: 'clipon' });
    void f;
    // The frame's twin spars from the head back to the pivot, the subframe to the tail
    for (const z of [-0.1, 0.1]) {
      add(bar([hx - 0.02, hy - 0.04], [-0.1, 0.33], 0.07, 0.03, z), ALLOY);
      add(rod(0.012, [-0.12, 0.42], [-0.5, 0.52], z * 0.6), FRAME);
    }
    // The engine low in the fairing: its sump and the cases under the belly pan
    add(box(0.26, 0.14, 0.2), ENGINE, 0.02, 0.18, 0);
    // The fairing: the nose over the front wheel, the side panels round the engine (each with its vents), the belly
    // pan under it; the screen; the twin slim lamps in the nose and the air intake between them
    add(
      sculpt([[0.47, 0.43], [0.47, 0.47], [0.39, 0.55], [0.3, 0.6], [0.2, 0.6], [0.17, 0.5], [0.22, 0.4], [0.38, 0.39]], 0.28, 0.04, (x, y) => (1 - 0.45 * clamp01((x - 0.28) / 0.2)) * (1 - 0.25 * clamp01((y - 0.5) / 0.1))),
      paint
    );
    add(sculpt([[0.33, 0.585], [0.37, 0.57], [0.25, 0.665], [0.21, 0.655]], 0.2, 0.012, (x) => 1 - 0.4 * clamp01((x - 0.25) / 0.12)), SCREEN);
    for (const z of [-1, 1]) {
      add(box(0.02, 0.022, 0.065).rotateY(z * 0.5).rotateZ(-0.6), headLamp, 0.452, 0.48, z * 0.055);
    }
    add(box(0.02, 0.04, 0.05).rotateZ(-0.6), DARK, 0.468, 0.455, 0);
    for (const side of [-1, 1]) {
      const z = side * 0.13;
      // (swept back from the nose to the tank, its lower edge rising to the belly pan; its face a touch inward at the top)
      add(sculpt([[0.25, 0.44], [0.19, 0.5], [0.03, 0.475], [-0.07, 0.37], [-0.03, 0.22], [0.05, 0.115], [0.15, 0.12], [0.23, 0.27]], 0.035, 0.012).rotateX(side * 0.08), paint, 0, 0, z);
      // (the vents: two dark slots in the panel's face, a hair out of it)
      for (const k of [0, 1]) add(bar([0.14 - k * 0.065, 0.24], [0.07 - k * 0.065, 0.36], 0.024, 0.004).rotateX(side * 0.08), DARK, 0, 0, z + side * 0.0195);
    }
    add(sculpt([[0.2, 0.16], [0.17, 0.065], [-0.1, 0.065], [-0.13, 0.13]], 0.22, 0.02), paint);
    // The tank, low and slim between his arms; the seat; the tail swept up to a point, its slim lamp, the hanger
    add(
      sculpt([[0.17, 0.48], [0.14, 0.525], [0.03, 0.535], [-0.08, 0.52], [-0.12, 0.485], [0.1, 0.465]], 0.24, 0.04, (_x, y) => 1 - 0.35 * clamp01((y - 0.49) / 0.045)),
      paint
    );
    add(sculpt([[-0.12, 0.49], [-0.14, 0.5], [-0.33, 0.497], [-0.37, 0.48], [-0.35, 0.462], [-0.12, 0.468]], 0.2, 0.02, (x) => 1 - 0.25 * clamp01((-x - 0.2) / 0.17)), SEAT);
    add(
      sculpt([[-0.3, 0.47], [-0.36, 0.515], [-0.6, 0.6], [-0.645, 0.592], [-0.61, 0.535], [-0.36, 0.45]], 0.17, 0.03, (x) => 1 - 0.55 * clamp01((-x - 0.36) / 0.28)),
      paint
    );
    add(box(0.02, 0.022, 0.07).rotateZ(-0.4), tailLamp, -0.636, 0.567, 0);
    add(bar([-0.56, 0.52], [-0.64, 0.4], 0.016, 0.04), DARK);
    add(box(0.006, 0.08, 0.13).rotateZ(-0.25), PLATE, -0.652, 0.37, 0);
    add(arcBand(ra, s.r, s.r + 0.012, s.r + 0.025, 0.8, 2.1, s.tw + 0.03), FRAME);
    // The exhaust: the headers down under the belly pan to the stubby silencer low on the right
    for (const z of [-0.04, 0.04]) add(pipe([[0.15, 0.3, z], [0.19, 0.16, z], [0.1, 0.06, z * 0.6], [-0.1, 0.07, 0.06], [-0.18, 0.12, 0.1]], 0.015), ALLOY);
    add(rod(0.046, [-0.18, 0.12], [-0.37, 0.19], 0.115, 6), '#5a5866');
    add(rod(0.03, [-0.37, 0.19], [-0.38, 0.195], 0.115, 12), CHROME);
    // The swingarm (alloy, braced), the chain, the rear caliper, the pegs on their alloy hangers
    swingarm(id, add, [-0.09, 0.27], ALLOY, 0.05);
    chain(id, add, [-0.05, 0.19], DARK);
    add(box(0.06, 0.04, 0.026), RED_CALIPER, ra + 0.04, s.r + discR(s, false) * 0.8, s.tw * 0.5 + 0.012);
    pegs(id, add, ALLOY);
    // The dash: a colour screen behind the screen; the mirrors on the fairing with the indicators in them
    add(box(0.012, 0.06, 0.09).rotateZ(0.5), TFT, hx - 0.02, hy + 0.08, 0);
    const fl: V3 = [0.31, 0.58, 0.175];
    for (const z of [-1, 1]) {
      add(rod3(0.007, [0.3, 0.57, z * 0.12], [fl[0], fl[1] + 0.02, z * fl[2]], 4), DARK);
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 10).rotateZ(Math.PI / 2).scale(1, 0.7, 1.3), paint, fl[0] + 0.005, fl[1] + 0.035, z * fl[2]);
      add(box(0.024, 0.016, 0.024), AMBER, fl[0], fl[1], z * fl[2]);
    }
    const rl: V3 = [-0.6, 0.43, 0.07];
    for (const z of [-1, 1]) add(box(0.022, 0.02, 0.022), AMBER, rl[0], rl[1], z * rl[2]);
    // (the fairing's mirrors are fixed: the lens is the body's, not the fork's)
    return { head, frontLens: [fl[0], fl[1], fl[2]], rearLens: rl, frontSteers: false };
  }
  /* The Hop Scoot: a step-through scooter. A leg shield and a floorboard, the body swelling round the engine under
     a two-level seat, the bars in a cowl with the lamp and the speedo, the engine and its belt case on the left
     carrying the rear wheel, a shock on the right, the exhaust curling round under it, a top box on the rack */
  forkAndBars(id, add, paint, { legZ: 0.058, caliper: DARK, bars: 'cowl' });
  // The leg shield up from the floor to the cowl, its horn cover at the nose; the floorboard with its rubber strips
  add(sculpt([[0.17, 0.12], [0.25, 0.13], [0.33, 0.54], [0.3, 0.58], [0.25, 0.56]], 0.36, 0.03, (_x, y) => 1 - 0.3 * clamp01((y - 0.3) / 0.28)), paint);
  add(sculpt([[0.31, 0.38], [0.37, 0.4], [0.36, 0.5], [0.32, 0.52]], 0.12, 0.02), paint);
  add(box(0.36, 0.035, 0.3), DARK, 0.0, 0.115, 0);
  for (let k = -2; k <= 2; k++) add(box(0.3, 0.008, 0.02), RUBBER, 0.0, 0.136, k * 0.05);
  // The body round the engine, under the seat, tapering to the tail; the tail lamp; the grab rail and the top box
  add(
    sculpt([[-0.12, 0.13], [-0.08, 0.3], [-0.09, 0.42], [-0.4, 0.44], [-0.57, 0.42], [-0.61, 0.36], [-0.5, 0.3], [-0.3, 0.23]], 0.34, 0.07, (x, y) => (1 - 0.3 * clamp01((-x - 0.35) / 0.26)) * (1 - 0.15 * clamp01((y - 0.36) / 0.08))),
    paint
  );
  add(sculpt([[-0.08, 0.43], [-0.1, 0.456], [-0.3, 0.456], [-0.34, 0.478], [-0.54, 0.474], [-0.57, 0.43]], 0.28, 0.03, (x) => 1 - 0.2 * clamp01((-x - 0.3) / 0.27)), SEAT);
  add(box(0.024, 0.05, 0.16), tailLamp, -0.615, 0.375, 0);
  for (const z of [-0.13, 0.13]) add(rod(0.012, [-0.45, 0.47], [-0.62, 0.5], z), CHROME);
  add(rod3(0.012, [-0.62, 0.5, -0.13], [-0.62, 0.5, 0.13]), CHROME);
  add(sculpt([[-0.5, 0.5], [-0.72, 0.5], [-0.72, 0.64], [-0.52, 0.66]], 0.28, 0.04), DARK);
  add(box(0.012, 0.012, 0.28), ALLOY, -0.61, 0.58, 0);
  add(box(0.006, 0.03, 0.08), '#c8203a', -0.725, 0.57, 0);
  // The engine and its belt case on the left, carrying the rear wheel; the air box on it; the shock on the right;
  // the exhaust curling under to the silencer on the right
  add(sculpt([[-0.06, 0.12], [-0.12, 0.22], [-0.44, 0.2], [-0.48, 0.15], [-0.44, 0.08], [-0.12, 0.08]], 0.07, 0.025), ALLOY, 0, 0, -(s.tw * 0.5 + 0.05));
  add(box(0.18, 0.06, 0.06), DARK, -0.25, 0.24, -(s.tw * 0.5 + 0.05));
  add(rod(0.012, [-0.46, 0.14], [-0.38, 0.32], s.tw * 0.5 + 0.03, 8), CHROME);
  add(coil([-0.455, 0.16], [-0.395, 0.29], s.tw * 0.5 + 0.03, 0.022, 6, 0.005), SPRING);
  add(pipe([[-0.06, 0.1, 0.02], [-0.12, 0.06, 0.07], [-0.25, 0.08, 0.11]], 0.014, 8), ALLOY);
  add(rod(0.034, [-0.25, 0.1], [-0.5, 0.18], 0.12, 10), CHROME);
  add(bar([-0.28, 0.14], [-0.44, 0.19], 0.05, 0.01, 0.156), DARK);
  // The cowl round the bars: the lamp in its nose, the speedo on top, the indicators either side (they steer)
  add(sculpt([[0.17, 0.55], [0.2, 0.6], [0.12, 0.64], [-0.02, 0.63], [-0.03, 0.58], [0.06, 0.55]], 0.2, 0.03), paint, 0, 0, 0, true);
  add(box(0.03, 0.045, 0.1).rotateZ(-0.35), headLamp, 0.19, 0.585, 0, true);
  add(new THREE.CircleGeometry(0.04, 14).rotateX(-Math.PI / 2).rotateZ(0.25), DIAL, 0.06, 0.645, 0, true);
  // (the steering column from the head up into the cowl)
  add(rod(0.025, [hx, hy], [0.12, 0.57]), FRAME, 0, 0, 0, true);
  const fl: V3 = [0.15, 0.58, 0.11];
  for (const z of [-1, 1]) add(box(0.024, 0.022, 0.024), AMBER, fl[0], fl[1], z * fl[2], true);
  const rl: V3 = [-0.6, 0.39, 0.12];
  for (const z of [-1, 1]) add(box(0.022, 0.02, 0.022), AMBER, rl[0], rl[1], z * rl[2]);
  void bx;
  void by;
  void fa;
  return { head, frontLens: fl, rearLens: rl, frontSteers: true };
}

/**
 * The Dune Mule, the air base's ATV (docs/airbase-aircraft-plan.md Phase 6): a steel frame on four fat tyres, the
 * engine low in the middle, plastic fenders over each pair of wheels with a rack on each, a saddle over the engine,
 * footwells either side, wide bars on a column, twin lamps in the front fender's nose. Its wheels are laid by
 * `createBike` and `bikeGeometry` (`wheelZs`)
 */
function shapeQuad(id: BikeId, add: Add, paint: Col, tailLamp: Col, headLamp: Col, head: THREE.Vector3): Shaped {
  const s = BIKES[id];
  const [ra, fa] = s.axles;
  const q = QUAD[id]!;
  const [bx, by, bh] = s.bars;
  // The frame: two rails from nose to tail, the engine between them, the axles' arms out to each hub
  for (const z of [-0.11, 0.11]) add(bar([fa + 0.2, 0.26], [ra - 0.2, 0.27], 0.035, 0.03, z), FRAME);
  add(box(0.3, 0.17, 0.2), ENGINE, -0.04, 0.2, 0);
  add(box(0.14, 0.08, 0.16), ALLOY, 0.03, 0.31, 0);
  add(tube(0.03, 2 * q + 0.1).rotateX(Math.PI / 2), DARK, ra, s.r, 0);
  for (const z of [-1, 1]) {
    add(rod3(0.016, [fa - 0.08, 0.24, z * 0.1], [fa, s.r, z * (q - 0.08)]), FRAME);
    add(rod3(0.016, [fa + 0.06, 0.2, z * 0.1], [fa, s.r, z * (q - 0.08)]), FRAME);
    add(coil([fa - 0.06, 0.33], [fa - 0.02, s.r + 0.03], z * (q - 0.12), 0.024, 5, 0.005), SPRING);
  }
  // The fenders: a shell over each pair of wheels, its rack on top (tubes along and across)
  for (const [x0, x1, nose] of [[fa - 0.22, fa + 0.18, 1], [ra - 0.18, ra + 0.22, -1]] as const) {
    const n = nose * 0.04;
    const pts: V2[] = nose > 0
      ? [[x0, 0.3], [x0, 0.39], [x1 - 0.06, 0.4], [x1 + n, 0.34], [x1, 0.28], [x0 + 0.12, 0.3]]
      : [[x1, 0.3], [x1, 0.39], [x0 + 0.06, 0.4], [x0 + n, 0.34], [x0, 0.28], [x1 - 0.12, 0.3]];
    add(sculpt(pts, 2 * q + 0.13, 0.05), paint);
    for (const z of [-0.18, 0.18]) add(rod(0.01, [x0 + 0.05, 0.44], [x1 - 0.05, 0.44], z), DARK);
    for (const x of [x0 + 0.08, (x0 + x1) / 2, x1 - 0.08]) add(rod3(0.009, [x, 0.44, -0.18], [x, 0.44, 0.18]), DARK);
    for (const x of [x0 + 0.06, x1 - 0.06]) for (const z of [-0.18, 0.18]) add(rod(0.008, [x, 0.4], [x, 0.44], z), DARK);
  }
  // The body over the engine and the tank, the saddle on it back to the rear rack
  add(sculpt([[0.22, 0.38], [0.16, 0.5], [-0.06, 0.52], [-0.18, 0.46], [-0.2, 0.36], [0.1, 0.33]], 0.32, 0.06), paint);
  add(sculpt([[-0.04, 0.5], [-0.1, 0.56], [-0.44, 0.565], [-0.48, 0.52], [-0.44, 0.48], [-0.06, 0.48]], 0.26, 0.04), SEAT);
  // The footwells either side: a plate with its rubber grip, a guard up to each fender
  for (const z of [-1, 1]) {
    add(box(0.34, 0.02, 0.15), DARK, -0.06, 0.21, z * 0.22);
    for (let k = -2; k <= 2; k++) add(box(0.012, 0.008, 0.13), RUBBER, -0.06 + k * 0.06, 0.224, z * 0.22);
    add(box(0.02, 0.12, 0.15), DARK, 0.12, 0.27, z * 0.22);
    add(box(0.02, 0.12, 0.15), DARK, -0.24, 0.27, z * 0.22);
  }
  // The exhaust from the engine out under the rear rack to its silencer on the right
  add(pipe([[0.02, 0.16, 0.08], [-0.15, 0.2, 0.15], [-0.36, 0.34, 0.18]], 0.016, 10), ALLOY);
  add(rod(0.032, [-0.36, 0.34], [-0.54, 0.36], 0.18, 10), DARK);
  // The column up from the steering head, the wide bars (they steer), their grips and levers, a little dial
  add(rod(0.02, [head.x, head.y - 0.12], [bx - 0.02, by - 0.02]), FRAME, 0, 0, 0, true);
  add(rod3(0.012, [bx, by, -bh], [bx, by, bh]), CHROME, 0, 0, 0, true);
  for (const z of [-1, 1]) {
    add(tube(0.017, 0.1).rotateX(Math.PI / 2), GRIP, bx, by, z * (bh - 0.04), true);
    add(bar([bx + 0.01, by + 0.005], [bx + 0.09, by - 0.01], 0.008, 0.012, z * (bh - 0.09)), ALLOY, 0, 0, 0, true);
  }
  add(box(0.05, 0.04, 0.08), DARK, bx + 0.01, by + 0.03, 0, true);
  add(new THREE.CircleGeometry(0.025, 12).rotateY(Math.PI / 2).rotateZ(0.6), DIAL, bx + 0.004, by + 0.035, 0, true);
  // The lamps: twin heads in the front fender's nose, the tail on the rear's, a plate under it
  for (const z of [-0.12, 0.12]) add(box(0.03, 0.04, 0.08), headLamp, fa + 0.2, 0.355, z);
  add(box(0.024, 0.04, 0.14), tailLamp, ra - 0.195, 0.36, 0);
  add(box(0.006, 0.06, 0.12), PLATE, ra - 0.19, 0.3, 0);
  const fl: V3 = [fa + 0.18, 0.37, 0.25];
  for (const z of [-1, 1]) add(box(0.024, 0.022, 0.024), AMBER, fl[0], fl[1], z * fl[2]);
  const rl: V3 = [ra - 0.18, 0.37, 0.25];
  for (const z of [-1, 1]) add(box(0.022, 0.02, 0.022), AMBER, rl[0], rl[1], z * rl[2]);
  return { head, frontLens: fl, rearLens: rl, frontSteers: false };
}

export function createBike(id: BikeId, paint: string): Bike {
  const s = BIKES[id];
  const group = moving(new THREE.Group());
  const parts: THREE.Mesh[] = [];
  const fork: THREE.Mesh[] = [];
  const temp: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, x = 0, y = 0, z = 0, steers = false) => {
    const m = new THREE.Mesh(geo, typeof color === 'string' ? toon(color) : color);
    m.position.set(x, y, z);
    (steers ? fork : parts).push(m);
    temp.push(geo);
  };
  const [ra, fa] = s.axles;
  const [sx, sy] = s.seat;
  // (the tail lamp keeps its own mesh, swapped for the brake and reversing lenses: `lights()`)
  const lamps = lampMaterials();
  const shaped = shapeBike(id, add, paint, lamps.tail, neon(HEAD, 0.35, 1.4));
  const head = shaped.head;
  const tails = parts.filter((m) => m.material === lamps.tail);
  const body = mergeMeshes(parts.filter((m) => m.material !== lamps.tail));
  group.add(body);
  for (const t of tails) group.add(fx(t));
  // The fork turns about the steering head: its parts merged in its own frame
  const forkPivot = new THREE.Group();
  forkPivot.position.copy(head);
  for (const m of fork) m.position.sub(head);
  const forkMesh = mergeMeshes(fork);
  forkPivot.add(forkMesh);
  group.add(forkPivot);
  // The indicators: a lit lens over each amber housing, front (on the fork, or the sport bike's fairing) and rear,
  // shown while that side flashes (a touch bigger than the housing it covers)
  const lensGeo = new THREE.BoxGeometry(0.03, 0.028, 0.03);
  const turn: Record<'L' | 'R', THREE.Mesh[]> = { L: [], R: [] };
  for (const side of [-1, 1] as const) {
    const key = side < 0 ? 'L' : 'R';
    const front = new THREE.Mesh(lensGeo, lamps.turn);
    const [fx0, fy0, fz0] = shaped.frontLens;
    if (shaped.frontSteers) {
      front.position.set(fx0 - head.x, fy0 - head.y, side * fz0);
      forkPivot.add(fx(front));
    } else {
      front.position.set(fx0, fy0, side * fz0);
      group.add(fx(front));
    }
    const rear = new THREE.Mesh(lensGeo, lamps.turn);
    rear.position.set(shaped.rearLens[0], shaped.rearLens[1], side * shaped.rearLens[2]);
    group.add(fx(rear));
    turn[key].push(front, rear);
    front.visible = rear.visible = false;
  }
  for (const g of temp) if (!tails.some((t) => t.geometry === g)) g.dispose();
  body.traverse((o) => void ((o as THREE.Mesh).isMesh && (o.castShadow = o.receiveShadow = true)));
  forkMesh.traverse((o) => void ((o as THREE.Mesh).isMesh && (o.castShadow = true)));

  // The wheels: the rear on the body, the front in the fork; each rolls about z
  const { detail } = carMaterials();
  // (the ATV's four: its rear pair on the body, each front one on its own knuckle, turned with the bars)
  const rears: THREE.Mesh[] = [];
  const fronts: THREE.Mesh[] = [];
  const knuckles: THREE.Group[] = [];
  for (const z of wheelZs(id)) {
    const rear = new THREE.Mesh(bikeWheel(id, false), detail);
    rear.position.set(ra, s.r, z);
    const front = new THREE.Mesh(bikeWheel(id, true), detail);
    for (const w of [rear, front]) w.castShadow = true;
    group.add(rear);
    rears.push(rear);
    fronts.push(front);
    if (QUAD[id]) {
      const k = new THREE.Group();
      k.position.set(fa, s.r, z);
      k.add(front);
      group.add(k);
      knuckles.push(k);
    } else {
      front.position.set(fa - head.x, s.r - head.y, 0);
      forkPivot.add(front);
    }
  }
  // (never inked, as the cars: the owner's call, kit.ts BARE; the rider sat on it later keeps his)
  bare(group);

  /* ---------- The rider ---------- */

  let rider: Degen | null = null;
  let steerNow = 0;
  let footNow = 0;
  const eye = new THREE.Vector3(sx + Math.sin(s.tuck) * 0.467 + 0.04, sy + Math.cos(s.tuck) * 0.467, 0);

  function poseRider() {
    if (!rider) return;
    ridePose(rider.pose, id, footNow, steerNow);
    holdOn(rider.pose, true);
    rider.update();
  }

  let roll = 0;
  return {
    group,
    id,
    eye,
    drive(dist: number, steer = 0) {
      roll -= dist / s.r;
      for (const w of [...rears, ...fronts]) w.rotation.z = roll;
      // (the bars turn half as far as the cars' wheels: a bike steers by its lean; the ATV's wheels as far as a car's)
      forkPivot.rotation.y = steer * 0.5;
      for (const k of knuckles) k.rotation.y = steer;
    },
    pose(steer: number, foot: number) {
      const st = steer * 0.5;
      if (Math.abs(st - steerNow) < 1e-3 && Math.abs(foot - footNow) < 1e-3) return;
      steerNow = st;
      footNow = foot;
      poseRider();
    },
    lights(brake: boolean, reverse: boolean, side: 'L' | 'R' | null) {
      const mat = reverse ? lamps.reverse : brake ? lamps.brake : lamps.tail;
      for (const t of tails) t.material = mat;
      for (const m of turn.L) m.visible = side === 'L';
      for (const m of turn.R) m.visible = side === 'R';
    },
    seat(degen: Degen | null) {
      if (rider) {
        rider.g.removeFromParent();
        if (rider.held) rider.held.visible = true;
      }
      rider = degen;
      if (!degen) return;
      const g = degen.g;
      g.rotation.set(0, Math.PI / 2, 0);
      g.scale.setScalar(DRIVER_SCALE);
      g.position.set(...riderRoot(id), 0);
      if (degen.held) degen.held.visible = false;
      group.add(g);
      poseRider();
    },
    dispose() {
      if (rider) {
        rider.g.removeFromParent();
        if (rider.held) rider.held.visible = true;
        rider = null;
      }
      group.removeFromParent();
      body.traverse((o) => void (o as THREE.Mesh).geometry?.dispose());
      forkMesh.traverse((o) => void (o as THREE.Mesh).geometry?.dispose());
      for (const t of tails) t.geometry.dispose();
      lensGeo.dispose();
    },
  };
}

/**
 * A bike for the traffic (vehicle plan Phase 8, life.ts): every part merged as it stands, the bars straight, into
 * the cars' two geometries (`paint`, each bike its own colour, and `detail`, coloured per vertex, the lamps lens
 * colour: life.ts lights them as the cars'), and where its lamps are. Ridden by one of the crowd (acts.ts
 * `ridePose()`'s rows), the two of them drawn smaller than yours, at the crowd's size
 */
export interface BikeGeometry {
  paint: THREE.BufferGeometry;
  detail: THREE.BufferGeometry;
  head: [number, number, number];
  tail: [number, number, number];
}
const PAINT = 'paint';
export function bikeGeometry(id: BikeId): BikeGeometry {
  const s = BIKES[id];
  const paints: THREE.BufferGeometry[] = [];
  const details: THREE.BufferGeometry[] = [];
  const head: number[][] = [];
  const tail: number[][] = [];
  shapeBike(
    id,
    (geo, color, x = 0, y = 0, z = 0) => {
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()).translate(x, y, z);
      geo.dispose();
      if (color === PAINT) paints.push(g);
      else details.push(paintAll(g, color as string));
      if (color === HEAD) head.push([x, y, z]);
      if (color === TAIL) tail.push([x, y, z]);
    },
    PAINT,
    TAIL,
    HEAD
  );
  for (const [k, ax] of s.axles.entries()) for (const z of wheelZs(id)) details.push(bikeWheel(id, k === 1).clone().translate(ax, s.r, z));
  const mid = (l: number[][]): [number, number, number] => [l.reduce((a, p) => a + p[0], 0) / l.length + 0.006, l.reduce((a, p) => a + p[1], 0) / l.length, 0];
  const h = mid(head);
  const t = mid(tail);
  // (the paint carries white per vertex: the traffic's paint material reads its shades, cars.ts `GROOVE`)
  return { paint: merge(paints, true)!, detail: merge(details, true)!, head: h, tail: [t[0] - 0.012, t[1], 0] };
}

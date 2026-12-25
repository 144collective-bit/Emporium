/*
 * Ironside Works' power station drawn (docs/industry-plan.md Phase 2; the data is ironpower.ts), from the quarter's
 * chunk (industry3d.ts `register()`), as sites, a piece each:
 *
 * - the turbine hall: dark brick, a stone plinth and cornice, brick piers between tall windows
 *   down both long sides (lit at night), a pitched roof with a glazed monitor along its ridge, a tall steel door in
 *   its east gable and a round window over it;
 * - the boiler house against its south wall: lower, flat-roofed, plain and dark, a row of steel-framed windows high
 *   in it, its doors and vents, a pipe rack (near);
 * - the two chimneys: a brick plinth, a tapering shaft with banded rings, a dark lip and a small red lamp at the top;
 *   rungs up the shaft near only;
 * - the flue from the boiler house to each chimney, on a leg.
 *
 * Walls, roofs, shafts and windows at every distance; piers' caps, rungs, pipes and louvres near only, and phones leave
 * out the finest.
 *
 * And the yards (step 2c): the fuel yard (a low wall, a coal-dark floor, the heaps, the conveyor climbing on its legs
 * between the chimneys to the boiler house's roof); the switchyard (gravel, a fence, the transformers with their fins
 * and bushings, two gantries and the wires between); the pylons, lattice towers on four feet, and their three wires
 * sagging from one to the next, east across the open land south of the raceway.
 */
import * as THREE from 'three';
import { Batch, lit, neon, siteMat, toon } from './kit';
import { site } from './tilework';
import { flatRoof } from './riversidekit';
import { SLAB } from './world';
import { BOILERS, CHIMNEY, CHIMNEYS, CONVEYOR, CONVEYOR_LEGS, FLUE, FLUES, FLUE_LEGS, FUEL_WALL, FUEL_YARD, GANTRIES, GANTRY, HALL, HEAPS, PYLON, PYLONS, SWITCHYARD, SWITCH_FENCE, TRANSFORMER, TRANSFORMERS, WIRE } from './ironpower';
import { COVER } from './palette';
import { inIronside, type Rect } from './industry';

const S = SLAB;
type Pt = [number, number];

const STONE = toon('#b9b1a2');
const BRICK = toon('#55302f');
const PIER = toon('#432426');
const IND = toon('#4a2f35');
const ROOF = toon('#3b3a45');
const RIDGE = toon('#2b2a33');
const STEEL = toon('#2b2a33');
const GREY = toon('#6b6878');
const DOOR = toon('#3b3f4a');
const RUST = toon('#8a4a32');
const SHAFT = toon('#7a4436');
const BAND = toon('#5e3329');
const LIP = toon('#2a2428');
const DUCT = toon('#77747f');
export const GLASS = siteMat('ironside-glass', lit(toon('#2b3a52', { emissive: '#ffcf8a' }), 0, 0.55));
const WARN = neon('#ff2d3a', 0.8, 2.4);

const box = (b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: THREE.Material) => b.box(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), m);
/** A flat plane facing n (x, z), its middle at (x, y, z), w x h, laid `off` proud */
function pane(b: Batch, x: number, y: number, z: number, n: Pt, w: number, h: number, m: THREE.Material, off = 0.008) {
  b.add(new THREE.PlaneGeometry(w, h).rotateY(Math.atan2(n[0], n[1])).translate(x + n[0] * off, y, z + n[1] * off), m);
}

/** The turbine hall */
function drawHall(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = HALL.rect;
  const { eaves, ridge } = HALL;
  const zc = (z0 + z1) / 2;
  // (plain brick: the wall atlas's bricks come with a tenement's windows)
  box(b, x0, S, z0, x1, eaves, z1, BRICK);
  // The gables' brick above the eaves: a triangle each end, the brick's own colour
  for (const [x, n] of [
    [x0, -1],
    [x1, 1],
  ] as const) {
    const g = new THREE.BufferGeometry();
    const pts = n < 0 ? [x, eaves, z1, x, eaves, z0, x, ridge - 0.1, zc] : [x, eaves, z0, x, eaves, z1, x, ridge - 0.1, zc];
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.computeVertexNormals();
    b.add(g, BRICK);
  }
  // The pitched roof, its ridge along the hall (a hair over the walls' tops), and the glazed monitor along the ridge
  const s = new THREE.Shape([new THREE.Vector2(-(z0 - 0.35), eaves), new THREE.Vector2(-(z1 + 0.35), eaves), new THREE.Vector2(-zc, ridge)]);
  b.add(new THREE.ExtrudeGeometry(s, { depth: x1 - x0 + 0.7, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0 - 0.35, 0.004, 0), ROOF);
  box(b, x0 + 3, ridge - 0.5, zc - 1.1, x1 - 3, ridge + 0.55, zc + 1.1, RIDGE);
  for (const [z, n] of [
    [zc - 1.1, -1],
    [zc + 1.1, 1],
  ] as const)
    pane(b, (x0 + x1) / 2, ridge + 0.12, z, [0, n], x1 - x0 - 6.6, 0.5, GLASS);
  box(b, x0 + 2.8, ridge + 0.55, zc - 1.25, x1 - 2.8, ridge + 0.66, zc + 1.25, ROOF);
  // A stone plinth and a cornice under the eaves, all round
  box(b, x0 - 0.06, S, z0 - 0.06, x1 + 0.06, S + 0.7, z1 + 0.06, STONE);
  box(b, x0 - 0.1, eaves - 0.45, z0 - 0.1, x1 + 0.1, eaves - 0.2, z1 + 0.1, STONE);
  box(b, x0 - 0.04, S + 1.3, z0 - 0.04, x1 + 0.04, S + 1.46, z1 + 0.04, STONE);
  // Down the long sides: brick piers, a tall window in each bay (the south side's from over the boiler house's roof)
  const bays = 8;
  const bay = (x1 - x0) / bays;
  for (const [z, n, sill] of [
    [z0, -1, S + 1.6],
    [z1, 1, BOILERS.h + 0.5],
  ] as const) {
    for (let i = 0; i <= bays; i++) {
      const x = x0 + i * bay;
      const on = z1 === z && x > BOILERS.rect[0] - 0.4 && x < BOILERS.rect[2] + 0.4 ? BOILERS.h : S;
      box(b, x - 0.35, on, z + n * 0.22, x + 0.35, eaves - 0.45, z, PIER);
    }
    for (let i = 0; i < bays; i++) {
      const x = x0 + (i + 0.5) * bay;
      const top = eaves - 0.9;
      // (the south side's where the boiler house doesn't cover the wall are tall too)
      const from = n > 0 && (x < BOILERS.rect[0] || x > BOILERS.rect[2]) ? S + 1.6 : sill;
      pane(b, x, (from + top) / 2, z, [0, n], bay - 1.5, top - from, GLASS);
      box(b, x - (bay - 1.5) / 2 - 0.06, from - 0.14, z, x + (bay - 1.5) / 2 + 0.06, from, z + n * 0.16, STONE);
    }
  }
  // The east gable: a tall steel door, a round window over it; the west gable's round window
  // (proud of the plinth and the string course, which stop at it)
  box(b, x1, S, zc - 2.6, x1 + 0.1, S + 5.2, zc + 2.6, DOOR);
  box(b, x1, S + 5.2, zc - 2.8, x1 + 0.14, S + 5.45, zc + 2.8, STEEL);
  for (const [x, n] of [
    [x0, -1],
    [x1, 1],
  ] as const) {
    b.add(new THREE.CircleGeometry(1.1, 16).rotateY(Math.atan2(n, 0)).translate(x + n * 0.012, eaves - 1.5, zc), GLASS);
    b.add(new THREE.RingGeometry(1.1, 1.32, 16).rotateY(Math.atan2(n, 0)).translate(x + n * 0.016, eaves - 1.5, zc), STONE);
  }
  b.detail(() => {
    // The windows' bars, the door's ribs and its track, the piers' caps
    for (const [z, n, sill] of [
      [z0, -1, S + 1.6],
      [z1, 1, BOILERS.h + 0.5],
    ] as const)
      for (let i = 0; i < bays; i++) {
        const x = x0 + (i + 0.5) * bay;
        const from = n > 0 && (x < BOILERS.rect[0] || x > BOILERS.rect[2]) ? S + 1.6 : sill;
        const top = eaves - 0.9;
        pane(b, x, (from + top) / 2, z, [0, n], 0.07, top - from, STEEL, 0.014);
        // (phones: every other transom)
        for (let y = from + 1.1; y < top - 0.3; y += low ? 2.2 : 1.1) pane(b, x, y, z, [0, n], bay - 1.5, 0.06, STEEL, 0.014);
      }
    for (let u = -2.2; u <= 2.21; u += 1.1) pane(b, x1 + 0.1, S + 2.6, zc + u, [1, 0], 0.08, 5.2, STEEL, 0.006);
    if (!low) for (let i = 0; i <= bays; i++) box(b, x0 + i * bay - 0.42, eaves - 0.62, z0 - 0.28, x0 + i * bay + 0.42, eaves - 0.45, z0, STONE);
  });
}

/** The boiler house against the hall's south wall */
function drawBoilers(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = BOILERS.rect;
  const top = BOILERS.h;
  // (plain, darker than the hall's brick: a works' wall, a row of steel-framed windows high in it)
  box(b, x0, S, z0 + 0.01, x1, top, z1, IND);
  box(b, x0 - 0.04, top - 0.5, z0 + 0.01, x1 + 0.04, top - 0.32, z1 + 0.04, STONE);
  for (let x = x0 + 2.3; x < x1 - 2; x += 4.6) pane(b, x, top - 1.9, z1, [0, 1], 3.2, 1.7, GLASS);
  flatRoof(b, BOILERS.rect, top, STONE, 0.4, 0.2);
  box(b, x0 - 0.05, S, z0, x1 + 0.05, S + 0.6, z1 + 0.05, STONE);
  // Doors in its south wall, clear of the flues; vents on the roof
  for (const x of [x0 + 3.5, (x0 + x1) / 2 + 4.2, x1 - 3.5]) pane(b, x, S + 1.5, z1, [0, 1], 2.2, 3.0, DOOR);
  for (let x = x0 + 4; x < x1 - 3; x += 6.5) {
    b.add(new THREE.CylinderGeometry(0.45, 0.45, 1.3, low ? 8 : 12).translate(x, top + 0.65, (z0 + z1) / 2 - 1), GREY);
    b.add(new THREE.CylinderGeometry(0.62, 0.62, 0.12, low ? 8 : 12).translate(x, top + 1.36, (z0 + z1) / 2 - 1), STEEL);
  }
  b.detail(() => {
    for (let x = x0 + 2.3; x < x1 - 2; x += 4.6) {
      pane(b, x, top - 1.9, z1, [0, 1], 0.07, 1.7, STEEL, 0.014);
      for (const u of [-0.8, 0.8]) pane(b, x + u, top - 1.9, z1, [0, 1], 0.05, 1.7, STEEL, 0.014);
      pane(b, x, top - 1.9, z1, [0, 1], 3.2, 0.06, STEEL, 0.014);
    }
    // A pipe rack along the south wall over the doors, its brackets; louvres high in the end walls
    box(b, x0 + 0.5, S + 3.5, z1 + 0.12, x1 - 0.5, S + 3.72, z1 + 0.34, RUST);
    box(b, x0 + 0.5, S + 3.86, z1 + 0.12, x1 - 0.5, S + 4.02, z1 + 0.28, GREY);
    if (!low) for (let x = x0 + 1; x < x1; x += 3) box(b, x - 0.05, S + 3.3, z1, x + 0.05, S + 3.5, z1 + 0.36, STEEL);
    for (const [x, n] of [
      [x0, -1],
      [x1, 1],
    ] as const)
      pane(b, x, top - 1.4, (z0 + z1) / 2, [n, 0], 3.2, 1.1, STEEL);
  });
}

/** A chimney on its plinth, and the flue to it from the boiler house */
function drawChimney(b: Batch, i: number, low: boolean) {
  const [x, z] = CHIMNEYS[i];
  const { plinth: p, plinthH, r0, r1, top, band } = CHIMNEY;
  const r: Rect = [x - p, z - p, x + p, z + p];
  box(b, r[0], S, r[1], r[2], S + plinthH, r[3], BRICK);
  box(b, x - p - 0.06, S + plinthH, z - p - 0.06, x + p + 0.06, S + plinthH + 0.18, z + p + 0.06, STONE);
  const seg = low ? 10 : 16;
  const y0 = S + plinthH + 0.18;
  const at = (y: number) => r0 + ((r1 - r0) * (y - y0)) / (top - y0);
  b.add(new THREE.CylinderGeometry(r1, r0, top - y0, seg, 1).translate(x, (y0 + top) / 2, z), SHAFT);
  // Banded rings up the shaft, a dark lip at the top, and a small red lamp for the aircraft
  for (const t of [0.3, 0.55, 0.8]) {
    const y = y0 + (top - y0) * t;
    b.add(new THREE.CylinderGeometry(at(y + band / 2) + 0.07, at(y - band / 2) + 0.07, band, seg, 1, true).translate(x, y, z), BAND);
  }
  b.add(new THREE.CylinderGeometry(r1 + 0.14, r1 + 0.1, 0.9, seg, 1).translate(x, top - 0.45, z), LIP);
  b.add(new THREE.SphereGeometry(0.16, 8, 6).translate(x, top - 1.4, z - at(top - 1.4) - 0.14), WARN);
  // The flue: a duct from the boiler house's south wall into the shaft, on a leg
  const [a, c] = FLUES[i];
  box(b, a[0] - FLUE.w / 2, FLUE.y, a[1], a[0] + FLUE.w / 2, FLUE.y + FLUE.h, c[1], DUCT);
  const [lx, lz] = FLUE_LEGS[i];
  box(b, lx - 0.16, S, lz - 0.16, lx + 0.16, FLUE.y, lz + 0.16, STEEL);
  b.detail(() => {
    // The duct's flanges; rungs up the shaft's east side
    for (let zz = a[1] + 1; zz < c[1] - 0.3; zz += 1.6) box(b, a[0] - FLUE.w / 2 - 0.05, FLUE.y - 0.05, zz, a[0] + FLUE.w / 2 + 0.05, FLUE.y + FLUE.h + 0.05, zz + 0.1, GREY);
    if (!low) for (let y = y0 + 0.6; y < top - 1.2; y += 0.7) box(b, x + at(y), y, z - 0.22, x + at(y) + 0.12, y + 0.05, z + 0.22, STEEL);
  });
}

const COAL = toon('#1f1d24');
const COAL_LIT = toon('#2c2a33');
const WALL = toon('#7d7a86');
const GRAVEL = toon(COVER.gravel);
const YARD_FLOOR = toon('#3b3942');
const TANK = toon('#5d6a64');
const FIN = toon('#4a554f');
const CERAMIC = toon('#b98a5a');
const WIRE_MAT = toon('#222226');
const BELT = toon('#3a3a44');

type V3 = [number, number, number];
/** A square bar between two points */
function beam(b: Batch, p: V3, q: V3, th: number, m: THREE.Material) {
  const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const g = new THREE.BoxGeometry(th, d.length(), th);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  b.add(g.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), m);
}

/** The fuel yard: its wall, the heaps, and the conveyor up to the boiler house's roof */
function drawFuelYard(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = FUEL_YARD.rect;
  // (a dark, coal-stained floor a hair over the yard's concrete)
  b.add(new THREE.PlaneGeometry(x1 - x0 - 0.6, z1 - z0 - 0.6).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, S + 0.012, (z0 + z1) / 2), YARD_FLOOR);
  for (const [a, c, e, f, h] of FUEL_WALL) {
    box(b, a, S, c, e, S + h, f, WALL);
    box(b, a - 0.04, S + h, c - 0.04, e + 0.04, S + h + 0.1, f + 0.04, STONE);
  }
  // The heaps: low mounds, a lighter crown on each
  for (const [x, z, rx, rz, h] of HEAPS) {
    b.add(new THREE.SphereGeometry(1, low ? 8 : 12, low ? 4 : 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(rx, h, rz).translate(x, S, z), COAL);
    b.add(new THREE.SphereGeometry(1, low ? 6 : 10, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(rx * 0.45, h * 0.3, rz * 0.45).translate(x - rx * 0.1, S + h * 0.74, z), COAL_LIT);
  }
  // The conveyor: a hopper at its foot, the belt's housing climbing on its legs to the boiler house's roof
  const { from, to, y0, y1, w, h } = CONVEYOR;
  box(b, from[0] - 1.3, S, from[1] - 0.2, from[0] + 1.3, y0 + 0.9, from[1] + 2.4, GREY);
  box(b, from[0] - 1.5, y0 + 0.9, from[1] - 0.4, from[0] + 1.5, y0 + 1.1, from[1] + 2.6, STEEL);
  const len = Math.hypot(to[1] - from[1], y1 - y0);
  const tilt = Math.atan2(y1 - y0, from[1] - to[1]);
  const mid: V3 = [from[0], (y0 + y1) / 2 + h / 2, (from[1] + to[1]) / 2];
  b.add(new THREE.BoxGeometry(w, h, len).rotateX(tilt).translate(...mid), DUCT);
  b.add(new THREE.BoxGeometry(w + 0.24, 0.1, len + 0.2).rotateX(tilt).translate(mid[0], mid[1] + h / 2 + 0.05, mid[2]), RUST);
  CONVEYOR_LEGS.forEach(([x, z], i) => {
    const y = y0 + (y1 - y0) * CONVEYOR.legs[i];
    for (const u of [-w / 2 + 0.1, w / 2 - 0.1]) box(b, x + u - 0.1, S, z - 0.1, x + u + 0.1, y, z + 0.1, STEEL);
  });
  b.detail(() => {
    // The housing's windows down each side, the legs' cross-braces, the belt showing at the foot
    if (!low)
      for (let t = 0.12; t < 0.95; t += 0.14)
        for (const n of [-1, 1]) pane(b, from[0] + (n * w) / 2, y0 + (y1 - y0) * t + h * 0.55, from[1] + (to[1] - from[1]) * t, [n, 0], 0.9, 0.4, GLASS, 0.02);
    CONVEYOR_LEGS.forEach(([x, z], i) => {
      const y = y0 + (y1 - y0) * CONVEYOR.legs[i];
      beam(b, [x - w / 2 + 0.1, S + 0.2, z], [x + w / 2 - 0.1, y - 0.3, z], 0.07, STEEL);
      beam(b, [x + w / 2 - 0.1, S + 0.2, z], [x - w / 2 + 0.1, y - 0.3, z], 0.07, STEEL);
    });
    box(b, from[0] - w / 2 + 0.15, y0 + 1.1, from[1] + 0.2, from[0] + w / 2 - 0.15, y0 + 1.18, from[1] + 2.2, BELT);
  });
}

/** The switchyard: gravel inside its fence, the transformers, the gantries over them and the wires between */
function drawSwitchyard(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = SWITCHYARD.rect;
  b.add(new THREE.PlaneGeometry(x1 - x0 - 0.3, z1 - z0 - 0.3).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, S + 0.012, (z0 + z1) / 2), GRAVEL);
  // The fence: posts and two rails at every distance, the mesh's uprights near
  for (const [a, c, e, f, h] of SWITCH_FENCE) {
    const alongX = e - a > f - c;
    const [u0, u1] = alongX ? [a, e] : [c, f];
    const at = alongX ? (c + f) / 2 : (a + e) / 2;
    for (const y of [S + h - 0.08, S + 0.5]) alongX ? box(b, u0, y, at - 0.03, u1, y + 0.06, at + 0.03, GREY) : box(b, at - 0.03, y, u0, at + 0.03, y + 0.06, u1, GREY);
    const n = Math.max(1, Math.round((u1 - u0) / 3));
    for (let k = 0; k <= n; k++) {
      const u = u0 + ((u1 - u0) * k) / n;
      alongX ? box(b, u - 0.05, S, at - 0.05, u + 0.05, S + h, at + 0.05, STEEL) : box(b, at - 0.05, S, u - 0.05, at + 0.05, S + h, u + 0.05, STEEL);
    }
    b.detail(() => {
      if (low) return;
      for (let u = u0 + 0.3; u < u1; u += 0.3) alongX ? box(b, u - 0.01, S + 0.1, at - 0.01, u + 0.01, S + h - 0.08, at + 0.01, GREY) : box(b, at - 0.01, S + 0.1, u - 0.01, at + 0.01, S + h - 0.08, u + 0.01, GREY);
    });
  }
  // The transformers: a tank on a plinth, cooling fins either side, a conservator and three bushings on top
  const T = TRANSFORMER;
  for (const [x, z] of TRANSFORMERS) {
    box(b, x - T.w / 2 - 0.3, S, z - T.d / 2 - 0.3, x + T.w / 2 + 0.3, S + 0.25, z + T.d / 2 + 0.3, STONE);
    box(b, x - T.w / 2, S + 0.25, z - T.d / 2, x + T.w / 2, S + T.h, z + T.d / 2, TANK);
    for (const n of [-1, 1]) box(b, x + n * (T.w / 2), S + 0.5, z - T.d / 2 + 0.2, x + n * (T.w / 2 + T.fins), S + T.h - 0.3, z + T.d / 2 - 0.2, FIN);
    b.add(new THREE.CylinderGeometry(0.32, 0.32, T.w * 0.7, low ? 6 : 10).rotateZ(Math.PI / 2).translate(x, S + T.h + 0.5, z - T.d / 2 + 0.4), TANK);
    for (const u of [-0.9, 0, 0.9]) b.add(new THREE.CylinderGeometry(0.09, 0.16, T.top - T.h - 0.1, 6).translate(x + u, S + (T.h + T.top) / 2, z + 0.4), CERAMIC);
  }
  // The gantries: two legs and a beam each, insulators hanging under, wires from gantry to gantry and down to the
  // transformers' bushings
  const G = GANTRY;
  for (const g of GANTRIES) {
    for (const x of [g.x0, g.x1]) box(b, x - G.leg / 2, S, g.z - G.leg / 2, x + G.leg / 2, S + G.h, g.z + G.leg / 2, STEEL);
    box(b, g.x0 - 0.4, S + G.h, g.z - G.beam / 2, g.x1 + 0.4, S + G.h + G.beam, g.z + G.beam / 2, STEEL);
    for (const [x] of TRANSFORMERS) b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 6).translate(x, S + G.h - 0.35, g.z), CERAMIC);
  }
  for (const [x, z] of TRANSFORMERS) {
    beam(b, [x, S + G.h - 0.7, GANTRIES[0].z], [x, S + G.h - 0.7, GANTRIES[1].z], 0.05, WIRE_MAT);
    beam(b, [x, S + T.top, z + 0.4], [x, S + G.h - 0.7, GANTRIES[0].z], 0.05, WIRE_MAT);
  }
  // (and out to the first pylon from the far gantry)
  const [px, pz] = PYLONS[0];
  for (const [x] of TRANSFORMERS) beam(b, [x, S + G.h - 0.7, GANTRIES[1].z], [px + (x - TRANSFORMERS[1][0]) * 0.3, S + WIRE.y[1], pz], 0.05, WIRE_MAT);
}

/** A pylon's foot: on the quarter's yards' slab, or on the level ground past it (kept flat round it: landuse.ts) */
const footY = (i: number) => (inIronside(PYLONS[i][0], PYLONS[i][1]) ? SLAB : 0.02);
/** Where a pylon's three wires hang: its top, and its two arms' ends (across the line's way there) */
function hangs(i: number): V3[] {
  const [x, z] = PYLONS[i];
  const S = footY(i);
  const [a, c] = [PYLONS[Math.max(0, i - 1)], PYLONS[Math.min(PYLONS.length - 1, i + 1)]];
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
  const [nx, nz] = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
  return [
    [x, S + WIRE.y[0], z],
    [x + nx * PYLON.arm, S + WIRE.y[1], z + nz * PYLON.arm],
    [x - nx * PYLON.arm, S + WIRE.y[1], z - nz * PYLON.arm],
  ];
}
/** A pylon: four legs leaning in to a mast, two arms, its insulators; the lattice's braces near only */
function drawPylon(b: Batch, i: number, low: boolean) {
  const [x, z] = PYLONS[i];
  const S = footY(i);
  const P = PYLON;
  const waist = S + P.h * 0.55;
  const f = P.foot - 0.15;
  const w = 0.32;
  const top = S + P.h;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    box(b, x + sx * f - 0.22, S - 0.1, z + sz * f - 0.22, x + sx * f + 0.22, S + 0.3, z + sz * f + 0.22, STONE);
    beam(b, [x + sx * f, S + 0.3, z + sz * f], [x + sx * w, waist, z + sz * w], 0.14, GREY);
    beam(b, [x + sx * w, waist, z + sz * w], [x + sx * 0.12, top, z + sz * 0.12], 0.11, GREY);
  }
  const [t, l, r] = hangs(i);
  beam(b, [l[0], l[1] + 0.5, l[2]], [r[0], r[1] + 0.5, r[2]], 0.14, GREY);
  for (const p of [l, r]) b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6).translate(p[0], p[1] + 0.25, p[2]), CERAMIC);
  b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 6).translate(t[0], t[1] - 0.2, t[2]), CERAMIC);
  b.detail(() => {
    // The lattice: rings and crossed braces between the legs
    const ring = (y: number, k: number) => {
      const s = f + (w - f) * k;
      for (const [a, c] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]] as const) beam(b, [x + a[0] * s, y, z + a[1] * s], [x + c[0] * s, y, z + c[1] * s], 0.07, GREY);
    };
    for (const k of [0.33, 0.66, 1]) ring(S + 0.3 + (waist - S - 0.3) * k, k);
    if (low) return;
    for (let j = 0; j < 3; j++) {
      const [k0, k1] = [j / 3, (j + 1) / 3];
      const [s0, s1] = [f + (w - f) * k0, f + (w - f) * k1];
      const [y0, y1] = [S + 0.3 + (waist - S - 0.3) * k0, S + 0.3 + (waist - S - 0.3) * k1];
      for (const sz of [-1, 1]) {
        beam(b, [x - s0, y0, z + sz * s0], [x + s1, y1, z + sz * s1], 0.05, GREY);
        beam(b, [x + sz * s0, y0, z - s0], [x + sz * s1, y1, z + s1], 0.05, GREY);
      }
    }
    beam(b, [l[0], l[1] + 0.5, l[2]], [x, top - 0.6, z], 0.06, GREY);
    beam(b, [r[0], r[1] + 0.5, r[2]], [x, top - 0.6, z], 0.06, GREY);
  });
}
/** Half a span's wires from pylon i towards the next (`half` 0: the near half, 1: the far), sagging */
function drawWires(b: Batch, i: number, half: 0 | 1) {
  const [A, C] = [hangs(i), hangs(i + 1)];
  const N = 4;
  for (let k = 0; k < 3; k++) {
    const at = (u: number): V3 => [A[k][0] + (C[k][0] - A[k][0]) * u, A[k][1] + (C[k][1] - A[k][1]) * u - WIRE.sag * 4 * u * (1 - u), A[k][2] + (C[k][2] - A[k][2]) * u];
    for (let j = 0; j < N; j++) beam(b, at(half / 2 + j / N / 2), at(half / 2 + (j + 1) / N / 2), 0.05, WIRE_MAT);
  }
}

const pad = (r: Rect, m: number): Rect => [r[0] - m, r[1] - m, r[2] + m, r[3] + m];
const each = (id: string, rect: Rect, draw: (b: Batch) => void) =>
  site(id, rect, (into) => {
    const b = new Batch();
    draw(b);
    b.build(into, { cast: true, receive: true });
  });

export function registerPower(low: boolean) {
  each('ironside hall', pad(HALL.rect, 1), (b) => drawHall(b, low));
  each('ironside boilers', pad(BOILERS.rect, 1), (b) => drawBoilers(b, low));
  // The yards and the wires (step 2c)
  each('ironside fuel yard', pad([FUEL_YARD.rect[0], CONVEYOR.to[1], FUEL_YARD.rect[2], FUEL_YARD.rect[3]], 1), (b) => drawFuelYard(b, low));
  each('ironside switchyard', pad([SWITCHYARD.rect[0], SWITCHYARD.rect[1], SWITCHYARD.rect[2], PYLONS[0][1]], 1), (b) => drawSwitchyard(b, low));
  PYLONS.forEach(([x, z], i) => each(`ironside pylon ${i}`, [x - PYLON.arm - 1, z - PYLON.arm - 1, x + PYLON.arm + 1, z + PYLON.arm + 1], (b) => drawPylon(b, i, low)));
  for (let i = 0; i < PYLONS.length - 1; i++)
    for (const half of [0, 1] as const) {
      const [a, c] = [PYLONS[i], PYLONS[i + 1]];
      const at = (u: number): Pt => [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u];
      const [p, q] = [at(half / 2), at(half / 2 + 0.5)];
      site(`ironside wires ${i} ${half}`, [Math.min(p[0], q[0]) - PYLON.arm, Math.min(p[1], q[1]) - PYLON.arm, Math.max(p[0], q[0]) + PYLON.arm, Math.max(p[1], q[1]) + PYLON.arm], (into) => {
        const b = new Batch();
        drawWires(b, i, half);
        b.build(into, { cast: false, receive: false });
      });
    }
  CHIMNEYS.forEach(([x, z], i) => each(`ironside chimney ${i}`, [x - CHIMNEY.plinth - 1, BOILERS.rect[3], x + CHIMNEY.plinth + 1, z + CHIMNEY.plinth + 1], (b) => drawChimney(b, i, low)));
}

/*
 * The sculpted dash of the cars made from a model (docs/car-models-plan.md
 * Phase 2c; carcabin.ts's chunk): a shape swept across the car, its lip, the
 * groove of light and the pad under it wrapping round at the doors; the
 * gauges in a hood of their own, seen over the wheel's rim; the screen turned
 * to the driver; the vents; the console sloping down between the seats. The
 * code-built cars keep carcabin.ts's own.
 *
 * In the car's drawn numbers, fitted to the Hyper Comet's cabin: between its
 * doors' linings, under its windscreen, clear of the wheel's rim.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Interior } from './carinside';
import { paintAll } from './carparts';

export type V3 = [number, number, number];

export const PAD = '#2b2836';
export const UNDER = '#1d1b25';
export const CREAM = '#f1e4c8';
export const BLADE = '#c9c6da';
export const HOOD = '#22202b';
export const FRAME = '#8d88a3';
export const HOLE = '#0f0e15';
export const RED = '#ff3b5c';
const FACE = '#e6eeff';
const LIGHT = '#ff5ad8';
const CYAN = '#27d9ff';
const SCREEN = '#141a3a';
const ROAD = '#3a4580';

/** Half its width at the doors, and how far it wraps round there towards the seats */
export const HALF = 0.385;
const WRAP = 0.03;
/** Half the bulkhead's width: into the body's sides, short of its skin */
const WALL = 0.46;
/** Its lip's back edge at the middle, and its height */
const LIP = 0.196;
const TOP = 0.4;

/** The top edge of the dash's corners, under the windscreen's trim: from in front of him round to the pillar */
const CORNER: V3[] = [[0.455, 0.462, 0.29], [0.44, 0.472, 0.34], [0.4, 0.476, 0.38], [0.36, 0.476, 0.4], [0.335, 0.468, 0.41]];

/** What goes with the inside's drawing (lit by the city), what glows, and where the gauges' middles are */
export interface Cockpit {
  parts: THREE.BufferGeometry[];
  lights: THREE.BufferGeometry[];
  gauges: THREE.Vector3[];
}

/**
 * A shape's triangles on their own, smooth where they meet under `crease` (radians) and sharp over it. (three's own
 * `toCreasedNormals()` would go in the boot's chunk with the rest of its file)
 */
export function creased(from: THREE.BufferGeometry, crease: number) {
  const g = from.index ? from.toNonIndexed() : from;
  const p = g.attributes.position;
  const least = Math.cos(crease);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const faces: THREE.Vector3[] = [];
  const at = new Map<string, THREE.Vector3[]>();
  const key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e5)).join();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    const n = new THREE.Vector3().crossVectors(b, c).normalize();
    faces.push(n);
    for (let k = 0; k < 3; k++) {
      const had = at.get(key(i + k));
      if (had) had.push(n);
      else at.set(key(i + k), [n]);
    }
  }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const n = faces[(i / 3) | 0];
    a.set(0, 0, 0);
    for (const m of at.get(key(i))!) if (m.dot(n) >= least) a.add(m);
    a.normalize().toArray(out, i * 3);
  }
  return g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}

/** A skin over rows of points, each row as long as the next; `flip` turns it over */
export function skin(rows: V3[][], flip = false) {
  const pos: number[] = [];
  for (let i = 0; i + 1 < rows.length; i++)
    for (let j = 0; j + 1 < rows[i].length; j++) {
      const [a, b, c, d] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]];
      for (const t of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) pos.push(...t);
    }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}
/** A flat face over a ring of points round its middle */
export function cap(ring: V3[], flip = false) {
  const mid = ring.reduce((m, p) => [m[0] + p[0] / ring.length, m[1] + p[1] / ring.length, m[2] + p[2] / ring.length], [0, 0, 0]) as V3;
  return skin([ring, ring.map(() => mid)], flip);
}

/** The dash's side view at `u` (0 the middle, 1 at a door): from under the windscreen, over the lip, down to the knees */
export function dashLine(u: number): [x: number, y: number][] {
  const x = LIP - WRAP * u ** 4;
  const y = TOP - 0.014 * u * u;
  return [
    [0.56, y + 0.045],
    [0.42, y + 0.026],
    [x + 0.085, y + 0.012],
    [x + 0.03, y + 0.006],
    [x + 0.006, y - 0.004],
    [x, y - 0.016],
    [x + 0.006, y - 0.026],
    // (the groove: the blade over it, the light in it)
    [x + 0.026, y - 0.031],
    [x + 0.026, y - 0.044],
    [x + 0.008, y - 0.05],
    // (the pad)
    [x + 0.002, y - 0.075],
    [x + 0.01, y - 0.11],
    [x + 0.045, y - 0.145],
    // (tucked away over the knees)
    [x + 0.075, y - 0.158],
    [x + 0.16, y - 0.2],
    [0.45, 0.14],
  ];
}
/** Which of its bands is which colour: the top, the blade along the lip, the groove, the pad, underneath */
const BANDS: [from: number, to: number, hex: string][] = [
  [0, 5, PAD],
  [5, 6, BLADE],
  [6, 9, UNDER],
  [9, 12, CREAM],
  [12, 15, UNDER],
];

/**
 * Where the Hyper Comet's driver sits, whose dash this is: another car's goes where its own driver does; `corners`, the
 * pieces that run on to its windscreen's pillars, for a car with pillars like its own
 */
const FITTED = [-0.02, 0.18];

export function cockpit(at: Interior, corners = true): Cockpit {
  const [dx, dy] = [at.hip[0] - FITTED[0], at.hip[1] - FITTED[1]];
  const n = { ...at, floor: at.floor - dy };
  const parts: THREE.BufferGeometry[] = [];
  const lights: THREE.BufferGeometry[] = [];
  const put = (g: THREE.BufferGeometry, hex: string, to = parts, crease = 0.6) => {
    g.deleteAttribute('uv');
    to.push(paintAll(creased(g, crease), hex));
  };
  const box = (w: number, h: number, d: number, at: V3, hex: string, to = parts, tilt = 0, yaw = 0) => put(new THREE.BoxGeometry(w, h, d).rotateZ(tilt).rotateY(yaw).translate(...at), hex, to);
  const drive = n.hip[2];

  // The sweep across the car
  const N = 20;
  const zs = Array.from({ length: N + 1 }, (_, i) => -HALF + (2 * HALF * i) / N);
  const lines = zs.map((z) => dashLine(Math.abs(z) / HALF).map(([x, y]): V3 => [x, y, z]));
  for (const [a, b, hex] of BANDS) put(skin(lines.map((l) => l.slice(a, b + 1))), hex);
  // (its ends, seen with a door open; and the bulkhead behind it, wall to wall, so nothing shows past them)
  for (const side of [-1, 1]) {
    const end = new THREE.ShapeGeometry(new THREE.Shape(dashLine(1).map(([x, y]) => new THREE.Vector2(side < 0 ? -x : x, y))));
    put((side < 0 ? end.rotateY(Math.PI) : end).translate(0, 0, side * HALF), UNDER);
  }
  box(0.02, 0.41 - n.floor, 2 * (dx ? 0.41 : WALL), [0.45, (0.41 + n.floor) / 2, 0], UNDER);
  // (a corner each side, from its top up behind the windscreen's trim and round to the pillar's foot: the body's own
  // paint and the road showed between them)
  for (const side of corners ? [-1, 1] : []) {
    const row = CORNER.map(([x, y, z]): V3 => [x, y, side * z]);
    put(skin([row, row.map(([x], k): V3 => [x - 0.05, k < 3 ? TOP - 0.005 : TOP + 0.012, row[k][2]])], side > 0), UNDER);
    // (and a strip up the pillar's back edge, over the door's)
    const strip = ([[0.36, 0.446, 0.403], [0.3, 0.495, 0.383], [0.24, 0.541, 0.366], [0.18, 0.583, 0.35]] as V3[]).map(([x, y, z]): V3[] => [[x + 0.004, y + 0.007, side * z], [x - 0.006, y - 0.008, side * (z + 0.002)]]);
    put(skin(strip, side < 0), UNDER);
  }
  // The light in the groove, on both sides of the screen
  for (const [z0, z1] of [[-HALF + 0.03, -0.085], [0.085, HALF - 0.03]]) {
    const at = Array.from({ length: 9 }, (_, i) => z0 + ((z1 - z0) * i) / 8);
    const row = (up: number) => at.map((z): V3 => {
      const [x, y] = dashLine(Math.abs(z) / HALF)[7];
      return [x - 0.004, y - 0.0065 + up, z];
    });
    put(skin([row(0.0025), row(-0.0025)], true), LIGHT, lights);
  }

  // The gauges' hood: an arch standing up out of the dash, open to him, its floor over the wheel's rim
  const M = 28;
  const G: V3 = [0.212, 0.42, drive];
  const LEAN = Math.tan(0.35);
  const arch = (hz: number, hy: number, x: (y: number) => number, y0 = G[1]) =>
    Array.from({ length: M + 1 }, (_, i): V3 => {
      const t = (i / M) * Math.PI * 2;
      const [c, k] = [Math.cos(t), Math.sin(t)];
      const y = y0 + Math.sign(k) * Math.abs(k) ** 0.7 * hy;
      return [x(y), y, G[2] + Math.sign(c) * Math.abs(c) ** 0.7 * hz];
    });
  // (its brow comes further out than its chin)
  const brow = (y: number) => 0.196 - (y - G[1]) * 0.35;
  const face = (y: number) => G[0] + 0.004 + (y - G[1]) * LEAN;
  const rim = arch(0.112, 0.05, brow);
  const lipIn = arch(0.103, 0.0425, brow);
  put(skin([arch(0.06, 0.012, () => 0.4, 0.418), arch(0.092, 0.036, () => 0.32, 0.42), arch(0.108, 0.048, () => 0.25), rim]), HOOD);
  put(skin([rim, lipIn]), FRAME);
  put(skin([lipIn, arch(0.1, 0.0405, face)]), HOLE);
  put(cap(arch(0.1, 0.0405, face)), HOLE);
  // The gauges on it, leant back to him (their needles turn: carride.ts)
  const gauges = [-1, 1].map((e) => new THREE.Vector3(G[0], G[1], G[2] + e * 0.047));
  const dial = (g: THREE.BufferGeometry, at: THREE.Vector3, hex: string, off = 0) => put(g.rotateY(-Math.PI / 2).translate(-off, 0, 0).rotateZ(-0.35).translate(at.x, at.y, at.z), hex, lights);
  for (const [i, at] of gauges.entries()) {
    dial(new THREE.CircleGeometry(0.031, 24), at, FACE);
    dial(new THREE.RingGeometry(0.031, 0.036, 24), at, i ? RED : CYAN);
    // (the hours round its face, the last of them red)
    for (let k = 0; k < 7; k++) {
      const a = Math.PI * (1.2 - (k / 6) * 1.4);
      dial(new THREE.PlaneGeometry(k % 3 ? 0.005 : 0.008, 0.0028).translate(0.0245, 0, 0).rotateZ(a), at, k > 4 ? RED : SCREEN, 0.0012);
    }
  }

  // The screen, standing off the dash's middle and turned to him: a map with your way on it
  const yaw = 0.22;
  const tilt = -0.2;
  const onScreen = (g: THREE.BufferGeometry) => g.rotateY(-Math.PI / 2).rotateZ(tilt).rotateY(yaw).translate(0.174, 0.345, 0.006);
  const plate = (w: number, h: number, r: number) => {
    const s = new THREE.Shape();
    const [a, b] = [w / 2, h / 2];
    s.moveTo(-a + r, -b).lineTo(a - r, -b).lineTo(a, -b + r).lineTo(a, b - r).lineTo(a - r, b).lineTo(-a + r, b).lineTo(-a, b - r).lineTo(-a, -b + r).closePath();
    return s;
  };
  put(onScreen(new THREE.ExtrudeGeometry(plate(0.134, 0.164, 0.014), { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.013)), HOOD, parts, 0.3);
  const map = (g: THREE.BufferGeometry, hex: string, layer: number) => put(onScreen(g.translate(0, 0, 0.0008 + layer * 0.0009)), hex, lights);
  map(new THREE.ShapeGeometry(plate(0.12, 0.15, 0.009)), SCREEN, 0);
  for (const [w, h, x, y, a] of [[0.112, 0.005, 0, 0.028, 0.12], [0.112, 0.005, 0, -0.016, -0.08], [0.005, 0.09, -0.03, 0.014, 0.1], [0.005, 0.09, 0.028, 0.014, -0.06]]) map(new THREE.PlaneGeometry(w, h).rotateZ(a).translate(x, y, 0), ROAD, 1);
  const way: [number, number][] = [[-0.034, -0.03], [-0.031, 0.024], [0.027, 0.031], [0.024, 0.056]];
  for (let i = 0; i + 1 < way.length; i++) {
    const [[ax, ay], [bx, by]] = [way[i], way[i + 1]];
    map(new THREE.PlaneGeometry(Math.hypot(bx - ax, by - ay) + 0.006, 0.006).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2, 0), LIGHT, 2);
  }
  map(new THREE.CircleGeometry(0.007, 3).rotateZ(Math.PI / 2).translate(-0.034, -0.03, 0), FACE, 3);
  for (const [i, hex] of [CYAN, FACE, LIGHT].entries()) map(new THREE.PlaneGeometry(0.026, 0.012).translate((i - 1) * 0.036, -0.058, 0), hex, 1);

  // The vents: a slanted frame in the pad, slats across the dark behind it
  for (const [z, w] of [[-0.325, 0.075], [0.145, 0.075], [0.3, 0.1]]) {
    const [x, y] = dashLine(Math.abs(z) / HALF)[10];
    const lean = Math.sign(z) * 0.012;
    const ring = (k: number, off: number): V3[] => [[-1, -1], [-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]): V3 => [x + off, y - 0.004 + b * (0.0215 - k), z + a * (w / 2 - k) + b * lean]);
    put(skin([ring(0, 0.02), ring(0, -0.007)]), FRAME, parts, 0.3);
    put(skin([ring(0, -0.007), ring(0.005, -0.007)]), FRAME, parts, 0.3);
    put(skin([ring(0.005, -0.007), ring(0.005, 0.006)]), HOLE, parts, 0.3);
    put(cap(ring(0.005, 0.0)), HOLE, parts, 0.3);
    for (const e of [-1, 0, 1]) box(0.006, 0.003, w - 0.014, [x - 0.003, y - 0.004 + e * 0.0095, z + e * 0.44 * lean], FRAME);
  }

  // The console: down from under the screen to between the seats, its top a tray with the start button, a row of
  // toggles and the lever
  const tray: [x: number, y: number, w: number][] = [[0.27, 0.285, 0.062], [0.2, 0.27, 0.058], [0.12, 0.243, 0.05], [0.02, 0.226, 0.045], [-0.1, 0.222, 0.044], [-0.125, 0.212, 0.04]];
  const across = ([x, y, w]: (typeof tray)[number]): V3[] => [[x, n.floor, -w], [x, y - 0.018, -w], [x, y, -w + 0.012], [x, y, w - 0.012], [x, y - 0.018, w], [x, n.floor, w]];
  const rows = tray.map(across);
  put(skin(rows.map((r) => r.slice(0, 2)), true), UNDER);
  put(skin(rows.map((r) => r.slice(4, 6)), true), UNDER);
  put(skin(rows.map((r) => r.slice(1, 3)), true), BLADE);
  put(skin(rows.map((r) => r.slice(3, 5)), true), BLADE);
  put(skin(rows.map((r) => r.slice(2, 4)), true), PAD);
  put(cap(rows[rows.length - 1], true), UNDER);
  const onTray = (x: number) => {
    const i = Math.max(1, tray.findIndex((t) => t[0] <= x));
    const [a, b] = [tray[i - 1], tray[i]];
    const k = (x - a[0]) / (b[0] - a[0]);
    return { y: a[1] + (b[1] - a[1]) * k, tilt: Math.atan2(a[1] - b[1], a[0] - b[0]) };
  };
  const stud = (x: number, z: number, r: number, h: number, hex: string, to = parts) => {
    const t = onTray(x);
    put(new THREE.CylinderGeometry(r * 0.9, r, h, 14).translate(0, h / 2, 0).rotateZ(t.tilt).translate(x, t.y, z), hex, to);
  };
  stud(0.15, 0, 0.018, 0.006, BLADE);
  stud(0.15, 0, 0.0135, 0.011, RED, lights);
  for (const z of [-0.022, 0, 0.022]) {
    const t = onTray(0.1);
    box(0.02, 0.008, 0.012, [0.1, t.y + 0.003, z], FRAME, parts, t.tilt + 0.25);
  }
  const foot = onTray(0.045);
  put(new THREE.CylinderGeometry(0.022, 0.027, 0.012, 6).translate(0.045, foot.y + 0.004, 0), UNDER, parts, 0.3);
  put(new THREE.CylinderGeometry(0.006, 0.008, 0.05, 8).rotateZ(0.2).translate(0.04, foot.y + 0.03, 0), BLADE);
  put(new THREE.CylinderGeometry(0.013, 0.017, 0.03, 6).rotateZ(0.2).translate(0.033, foot.y + 0.064, 0), HOOD, parts, 0.3);
  put(new THREE.CylinderGeometry(0.0135, 0.0135, 0.004, 6).rotateZ(0.2).translate(0.03, foot.y + 0.081, 0), RED, parts, 0.3);

  if (dx || dy) {
    for (const g of [...parts, ...lights]) g.translate(dx, dy, 0);
    for (const g of gauges) g.set(g.x + dx, g.y + dy, g.z);
  }
  return { parts, lights, gauges };
}

/** All of it in one, for measuring */
export const whole = (c: Cockpit) => mergeGeometries([...c.parts, ...c.lights])!;

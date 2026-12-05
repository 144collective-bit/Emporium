/*
 * The Neon Mile's monorail drawn (docs/strip-plan.md Phase 4; the data and the timetable are monorail.ts), in the
 * Strip's chunk (strip3d.ts's `register()`). Sites: the beam in pieces (pale concrete, an amber neon edge each side,
 * a running plate and guide rails, a joint over each pillar), the pillars in the avenue's median (a plinth, an
 * eight-sided column, a hammerhead, bearings; near, a conduit), each station (its platform over the westbound lanes
 * with a glass rail, a white canopy with the station's name both ways, the glazed skybridge to its lift tower, the tower with
 * MONORAIL over its door). On the main thread the train, in high detail (the owner's call, 2026-12-05): three white
 * cars straddling the beam, each a shell (its underframe and skirts, walls, a rounded roof with its kit in a pod) with
 * real panes in its window band, gangway bellows between them, a lofted nose at each end with a raked wraparound
 * windscreen; sliding doors on the platform's side (open at each stop, `monoDoorsAt()`), white lamps ahead and red
 * behind whichever way it's going; its floor and benches at every distance; inside near only (never on phones: lit panes
 * stand in further off) poles, handrails, a lit ceiling and its riders. Placed every frame from `MONO_VIEW` (a ride's hold, or the timetable
 * `monoAt()`); still at a station, its doors open, under reduced motion.
 */
import * as THREE from 'three';
import { Batch, lit, moving, neon, siteMat, toon } from './kit';
import { LOD_EYE } from './lod';
import { isNear } from './tiles';
import { site } from './tilework';
import { SLAB, type Tick } from './world';
import { beam, box, neonOf, sign } from './resorts3d';
import { FLOOR, MONO, MONO_PILLARS, MONO_STATIONS, MONO_TRAIN, MONO_VIEW, PILLAR, TRAIN_LEN, monoAt, type MonoStation } from './monorail';
import { MONO_DOORS, monoDoorsAt } from './monodoors';

type Pt = [number, number];

const CONCRETE = toon('#cfccd6');
const CONCRETE_DARK = toon('#9e9aa8');
const WHITE = toon('#f3f2f7');
const STEEL = toon('#3a3846');
const AMBER = '#ffb21e';
const GLASS = siteMat('mono-glass', lit(toon('#2b3a52', { emissive: '#ffe2a8' }), 0.05, 0.75));
const RAIL = siteMat('mono-rail', new THREE.MeshBasicMaterial({ color: '#bfe2ff', transparent: true, opacity: 0.35, depthWrite: false }));
const PIECE = 24;

/** Station names on the atlas */
const NAMES: Record<string, string> = { link: 'DOWNTOWN LINK', west: 'NEON MILE WEST', central: 'NEON MILE CENTRAL', east: 'THE SPHERE · MONORAIL' };

const RUNNING = toon('#5a5866');
/** The beam's joints over the pillars: a dark band round it, this far either side */
const JOINT = 0.025;

function beamPiece(b: Batch, x0: number, x1: number) {
  const { z, y0, y1, w } = MONO;
  box(b, x0, SLAB + y0, z - w / 2, x1, SLAB + y1, z + w / 2, CONCRETE);
  // (an amber neon edge along each side, just under its top)
  for (const s of [-1, 1]) beam(b, [x0, SLAB + y1 - 0.12, z + s * (w / 2 + 0.02)], [x1, SLAB + y1 - 0.12, z + s * (w / 2 + 0.02)], 0.05, neonOf(AMBER));
  // The running plate along its top and a guide rail down each side: thin, in under the train's floor and inside its
  // skirts (1.8 cm and 2.5 cm to spare)
  box(b, x0, SLAB + y1, z - 0.3, x1, SLAB + y1 + 0.012, z + 0.3, RUNNING);
  for (const s of [-1, 1]) box(b, x0, SLAB + y1 - 0.5, s > 0 ? z + w / 2 : z - w / 2 - 0.025, x1, SLAB + y1 - 0.42, s > 0 ? z + w / 2 + 0.025 : z - w / 2, RUNNING);
}
/** A joint where the beam sits on a pillar: a dark band round it */
function joint(b: Batch, x: number) {
  const { z, y0, y1, w } = MONO;
  box(b, x - JOINT, SLAB + y0 - 0.005, z - w / 2 - 0.012, x + JOINT, SLAB + y1 + 0.006, z + w / 2 + 0.012, STEEL);
}
/** The hammerhead's outline across the beam (z across, y up from its foot) */
const HAMMER: Pt[] = [
  [-0.25, 0],
  [0.25, 0],
  [PILLAR.head / 2, 0.5],
  [PILLAR.head / 2, 0.6],
  [-PILLAR.head / 2, 0.6],
  [-PILLAR.head / 2, 0.5],
];
function pillar(b: Batch, [x, z]: Pt) {
  const { y0 } = MONO;
  const neck = SLAB + y0 - 0.66;
  // A square plinth, an eight-sided column on it (both inside the column's square, `PILLAR.w`: its solid)
  box(b, x - PILLAR.w / 2, SLAB, z - PILLAR.w / 2, x + PILLAR.w / 2, SLAB + 0.3, z + PILLAR.w / 2, CONCRETE);
  b.add(new THREE.CylinderGeometry(0.24, 0.24, neck + 0.02 - (SLAB + 0.3), 8).rotateY(Math.PI / 8).translate(x, (SLAB + 0.3 + neck + 0.02) / 2, z), CONCRETE_DARK);
  // The hammerhead: flaring from the column out across the beam's width
  const head = new THREE.Shape(HAMMER.map(([u, v]) => new THREE.Vector2(u, v)));
  b.add(new THREE.ExtrudeGeometry(head, { depth: 0.6, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x - 0.3, neck, z), CONCRETE_DARK);
  // Bearings under the beam, either side
  for (const s of [-1, 1]) box(b, x - 0.18, neck + 0.6, z + s * 0.3 - 0.1, x + 0.18, SLAB + y0, z + s * 0.3 + 0.1, STEEL);
  // Near: a cable conduit down the column's east face
  b.detail(() => box(b, x + 0.222, SLAB + 0.3, z - 0.03, x + 0.27, neck, z + 0.03, STEEL));
}
/** The canopy's lights' colour */
const PLATFORM_LIGHT = '#fff1d0';
const LIFT_STEEL = toon('#c3c5d0');
const BOARD_FACE = toon('#16141f');
/** The departure boards' lines a station: which way the next train goes (west first) */
const BOARDS: Record<string, string[]> = {
  link: ['EAST · THE SPHERE'],
  west: ['WEST · DOWNTOWN LINK', 'EAST · THE SPHERE'],
  central: ['WEST · DOWNTOWN LINK', 'EAST · THE SPHERE'],
  east: ['WEST · DOWNTOWN LINK'],
};

/**
 * A lift's doors on a face (its middle at fx, fz, facing n), from y0, `h` tall: a dark frame, two brushed-steel leaves
 * with the seam between, an amber bar over them; near, the call panel beside them with its lit button
 */
function liftDoors(b: Batch, fx: number, fz: number, n: Pt, y0: number, h: number, low: boolean) {
  const a: Pt = [Math.abs(n[1]), Math.abs(n[0])];
  /** A box from a0 to a1 along the face, y0 to y1, n0 to n1 out from it */
  const at = (a0: number, a1: number, ya: number, yb: number, n0: number, n1: number, m: THREE.Material) => {
    const [p, q] = [
      [fx + a[0] * a0 + n[0] * n0, fz + a[1] * a0 + n[1] * n0],
      [fx + a[0] * a1 + n[0] * n1, fz + a[1] * a1 + n[1] * n1],
    ];
    box(b, Math.min(p[0], q[0]), ya, Math.min(p[1], q[1]), Math.max(p[0], q[0]), yb, Math.max(p[1], q[1]), m);
  };
  at(-0.7, 0.7, y0, y0 + h, 0.02, 0.055, STEEL);
  for (const [l0, l1] of [
    [-0.56, -0.012],
    [0.012, 0.56],
  ])
    at(l0, l1, y0 + 0.02, y0 + h - 0.2, 0.055, 0.07, LIFT_STEEL);
  at(-0.4, 0.4, y0 + h - 0.13, y0 + h - 0.07, 0.055, 0.07, neonOf(AMBER));
  if (!low)
    b.detail(() => {
      at(0.82, 0.96, y0 + 0.95, y0 + 1.3, 0.02, 0.045, STEEL);
      at(0.87, 0.91, y0 + 1.1, y0 + 1.14, 0.045, 0.055, neonOf(AMBER));
    });
}
/** A bench on the platform against its rail (at z0), x its middle, facing the train */
function platformBench(b: Batch, x: number, y: number, z0: number) {
  box(b, x - 0.8, y + 0.42, z0 + 0.34, x + 0.8, y + 0.48, z0 + 0.72, toon('#7a4cff'));
  box(b, x - 0.8, y + 0.48, z0 + 0.32, x + 0.8, y + 0.9, z0 + 0.38, toon('#7a4cff'));
  for (const lx of [x - 0.65, x + 0.65]) box(b, lx - 0.04, y, z0 + 0.4, lx + 0.04, y + 0.42, z0 + 0.66, STEEL);
}
/** A departure board hung from the canopy (its underside at roofY) at x, z: NEXT TRAIN over which way, both faces */
function board(b: Batch, x: number, z: number, roofY: number, way: string) {
  box(b, x - 1.3, roofY - 0.95, z - 0.05, x + 1.3, roofY - 0.35, z + 0.05, BOARD_FACE);
  for (const hx of [x - 1, x + 1]) box(b, hx - 0.02, roofY - 0.35, z - 0.02, hx + 0.02, roofY - 0.004, z + 0.02, STEEL);
  for (const f of [-1, 1] as const) {
    sign(b, 'NEXT TRAIN', x, roofY - 0.5, z + f * 0.05, [0, f], 2.2, 0.26, 0.012);
    sign(b, way, x, roofY - 0.8, z + f * 0.05, [0, f], 2.2, 0.26, 0.012);
  }
}
/** The line's map on a dark panel by the rail (at z0), x its middle: an amber line, a dot a station, this one magenta */
function lineMap(b: Batch, x: number, y: number, z0: number, here: string) {
  for (const lx of [x - 0.38, x + 0.38]) box(b, lx - 0.03, y, z0 + 0.14, lx + 0.03, y + 0.9, z0 + 0.2, STEEL);
  box(b, x - 0.45, y + 0.9, z0 + 0.12, x + 0.45, y + 1.5, z0 + 0.18, BOARD_FACE);
  box(b, x - 0.36, y + 1.19, z0 + 0.18, x + 0.36, y + 1.22, z0 + 0.19, neonOf(AMBER));
  MONO_STATIONS.forEach((st, i) => {
    const dx = x - 0.33 + (0.66 * i) / (MONO_STATIONS.length - 1);
    const r = st.id === here ? 0.045 : 0.03;
    box(b, dx - r, y + 1.205 - r, z0 + 0.19, dx + r, y + 1.205 + r, z0 + 0.205, st.id === here ? neonOf('#e2197a') : WHITE);
  });
}
function station(b: Batch, s: MonoStation, low: boolean) {
  const [x0, z0, x1, z1] = s.platform;
  const y = SLAB + FLOOR;
  // The platform: a deck at the cars' floor, its edge by the beam
  box(b, x0, y - 0.3, z0, x1, y - 0.01, z1, CONCRETE);
  box(b, x0, y - 0.01, z1 - 0.25, x1, y, z1, toon('#ffd23a'));
  // Its glass rail along the far side and the ends
  for (const [a, c] of [
    [
      [x0, z0],
      [x1, z0],
    ],
    [
      [x0, z0],
      [x0, z1 - 0.3],
    ],
    [
      [x1, z0],
      [x1, z1 - 0.3],
    ],
  ] as [Pt, Pt][]) {
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const g = new THREE.PlaneGeometry(len, 1).rotateY(a[1] === c[1] ? 0 : Math.PI / 2).translate((a[0] + c[0]) / 2, y + 0.5, (a[1] + c[1]) / 2);
    b.add(g, RAIL);
    beam(b, [a[0], y + 1.02, a[1]], [c[0], y + 1.02, c[1]], 0.06, STEEL);
  }
  // The canopy over the platform and the train: a white roof on slim posts, amber along its edges, the name both ways
  const roofY = y + 2.7;
  box(b, x0 - 0.2, roofY, z0 - 0.3, x1 + 0.2, roofY + 0.25, MONO.z + MONO.w / 2 + 1.1, WHITE);
  for (const zz of [z0 - 0.32, MONO.z + MONO.w / 2 + 1.12]) beam(b, [x0 - 0.22, roofY + 0.12, zz], [x1 + 0.22, roofY + 0.12, zz], 0.06, neonOf(AMBER));
  for (const x of [x0 + 0.4, (x0 + x1) / 2, x1 - 0.4]) box(b, x - 0.08, y, z0 + 0.1, x + 0.08, roofY, z0 + 0.26, STEEL);
  // The name on a thin board standing along each long edge of the roof, both ways
  const cx = (x0 + x1) / 2;
  for (const n of [-1, 1] as const) {
    const ze = n < 0 ? z0 - 0.3 : MONO.z + MONO.w / 2 + 1.1;
    box(b, cx - 3.6, roofY + 0.25, ze - 0.03, cx + 3.6, roofY + 0.95, ze + 0.03, STEEL);
    sign(b, NAMES[s.id], cx, roofY + 0.6, ze + n * 0.03, [0, n], 7, 0.62, 0.012);
  }
  // Lights under the canopy (a row over the benches, a row over the train's edge), small and bright
  for (let k = -2; k <= 2; k++)
    for (const zz of [z0 + 0.55, z1 - 0.3]) box(b, cx + k * 2.4 - 0.4, roofY - 0.03, zz - 0.04, cx + k * 2.4 + 0.4, roofY - 0.005, zz + 0.04, neonOf(PLATFORM_LIGHT));
  // Benches against the rail between the canopy's posts, facing the train
  for (const bx of [cx - 3, cx + 3]) platformBench(b, bx, y, z0);
  // The departure boards, hung from the canopy: which way the next train goes from here, both faces
  const ways = BOARDS[s.id] ?? [];
  ways.forEach((way, i) => board(b, ways.length > 1 ? cx + (i === 0 ? -3 : 3) : cx, z0 + 1.3, roofY, way));
  // Near: the line's map at the platform's east end, a bin by each bench
  b.detail(() => {
    lineMap(b, x1 - 0.65, y, z0, s.id);
    for (const bx of [cx - 3, cx + 3]) box(b, bx + 1.05, y, z0 + 0.25, bx + 1.3, y + 0.55, z0 + 0.5, STEEL);
  });
  const [bx0, bz0, bx1, bz1] = s.bridge;
  box(b, bx0, y - 0.3, bz0, bx1, y, bz1, CONCRETE);
  for (const x of [bx0, bx1]) {
    const g = new THREE.PlaneGeometry(bz1 - bz0, 2.2).rotateY(Math.PI / 2).translate(x, y + 1.1, (bz0 + bz1) / 2);
    b.add(g, GLASS);
  }
  box(b, bx0 - 0.1, y + 2.2, bz0, bx1 + 0.1, y + 2.4, bz1, WHITE);
  // The lift tower: glass between white corner piers, its roof at the bridge's, MONORAIL over its door
  const [tx0, tz0, tx1, tz1] = s.tower;
  const top = y + 2.4;
  box(b, tx0 + 0.04, SLAB, tz0 + 0.04, tx1 - 0.04, top, tz1 - 0.04, GLASS);
  for (const [x, z] of [
    [tx0, tz0],
    [tx0, tz1],
    [tx1, tz0],
    [tx1, tz1],
  ])
    box(b, x - 0.18, SLAB, z - 0.18, x + 0.18, top + 0.1, z + 0.18, WHITE);
  box(b, tx0 - 0.2, top, tz0 - 0.2, tx1 + 0.2, top + 0.3, tz1 + 0.2, WHITE);
  // The lift's doors at the top too, into the skybridge
  liftDoors(b, (bx0 + bx1) / 2, tz1, [0, 1], y, 2.0, low);
  // The door on its face, the sign over it
  const n = s.face;
  const along: Pt = [Math.abs(n[1]), Math.abs(n[0])];
  const fx = n[0] !== 0 ? (n[0] > 0 ? tx1 : tx0) : s.door.x;
  const fz = n[1] !== 0 ? (n[1] > 0 ? tz1 : tz0) : s.door.z;
  liftDoors(b, fx, fz, n, SLAB, 2.35, low);
  sign(b, 'MONORAIL', fx, SLAB + 2.8, fz, n, 2.2, 0.32, 0.08);
  if (!low) b.detail(() => beam(b, [fx - along[0] * 1.1 + n[0] * 0.1, SLAB + 2.45, fz - along[1] * 1.1 + n[1] * 0.1], [fx + along[0] * 1.1 + n[0] * 0.1, SLAB + 2.45, fz + along[1] * 1.1 + n[1] * 0.1], 0.05, neonOf(AMBER)));
}

/* ---------- The train (high detail: the owner's call, 2026-12-05) ---------- */

const HALF = MONO_TRAIN.w / 2;
const H = MONO_TRAIN.h;
/** The shell's walls; the window band (sill to head); where the roof's rounded corners start, their radius */
const WALL = 0.06;
const SILL = 0.75;
const HEAD = 1.45;
const EAVE = 1.55;
const R = H - EAVE;
/** The skirts' inner faces, clear of the beam either side */
const BW = MONO.w / 2 + 0.05;
/** How far a nose reaches past its car */
const NOSE = 1.45;
/** Each car's door (the platform's side, north): its opening, how far a leaf slides */
const DOOR_W = 0.9;
const SLIDE = DOOR_W / 2 + 0.02;
const PANE = new THREE.MeshBasicMaterial({ color: '#cfe6ff', transparent: true, opacity: 0.22, depthWrite: false });
const SCREEN = toon('#1a2233');
const BELLOWS = toon('#24222c');
const POD = toon('#b9b6c4');
const SEAM = toon('#8d8a99');
const FLOORING = toon('#2e2b3a');
const SEAT = toon('#7a4cff');
const CUSHION = toon('#e2197a');
const POLE = toon('#d6d3e0');
const CEILING = lit(toon('#f4ead6', { emissive: '#ffe6b8' }), 0.08, 0.5);
const STRIP = neon('#ffe9c4', 0.6, 1.5);
const HEADLAMP = neon('#fff6c8', 0.8, 2.4);
const TAILLAMP = neon('#ff2b2b', 0.8, 2.4);

/** Points round an arc about (cx, cy), from angle a0 to a1, n steps */
function arc(out: Pt[], cx: number, cy: number, r: number, a0: number, a1: number, n = 6) {
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
}
/** A cross-section (z across, y up) extruded along the car from x0 to x1 */
function along(b: Batch, pts: Pt[], x0: number, x1: number, mat: THREE.Material) {
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  b.add(new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, 0, 0), mat);
}
/** The roof: a shell over the window band, its corners rounded */
function roofSection(): Pt[] {
  const p: Pt[] = [[-HALF, HEAD]];
  arc(p, -HALF + R, EAVE, R, Math.PI, Math.PI / 2);
  arc(p, HALF - R, EAVE, R, Math.PI / 2, 0);
  p.push([HALF, HEAD], [HALF - WALL, HEAD]);
  arc(p, HALF - R, EAVE, R - WALL, 0, Math.PI / 2);
  arc(p, -HALF + R, EAVE, R - WALL, Math.PI / 2, Math.PI);
  p.push([-HALF + WALL, HEAD]);
  return p;
}
/** The underframe: the floor, the skirts down either side of the beam, drawn in under the body */
const UNDER: Pt[] = [
  [-HALF, 0],
  [-HALF + 0.08, -1.05],
  [-BW, -1.05],
  [-BW, -0.12],
  [BW, -0.12],
  [BW, -1.05],
  [HALF - 0.08, -1.05],
  [HALF, 0],
];
/** A bulkhead across the car (its inside's outline, a hair smaller), `t` thick from x */
function bulkhead(b: Batch, x: number, t: number) {
  const i = HALF - WALL - 0.004;
  const p: Pt[] = [
    [-i, 0.021],
    [i, 0.021],
  ];
  arc(p, HALF - R, EAVE, R - WALL - 0.004, 0, Math.PI / 2);
  arc(p, -HALF + R, EAVE, R - WALL - 0.004, Math.PI / 2, Math.PI);
  along(b, p, x, x + t, WHITE);
}

/**
 * The nose: rings of a rounded section from the car's end out to a blunt tip, narrowing and dropping (the windscreen
 * raked back over it); `s` its way along x. The point on its surface ahead of (z, y) as well, for the lamps.
 */
function noseRing(t: number) {
  const wz = 0.32 + 0.68 * Math.sqrt(Math.max(0, 1 - t * t));
  const a = HALF * wz;
  const y0 = -0.1 + 0.42 * t * t;
  const y1 = H - (H - 0.62) * Math.pow(t, 1.4);
  const rt = Math.min(R, a * 0.9, (y1 - y0) * 0.6);
  const rb = Math.min(0.12, a * 0.5, (y1 - y0) * 0.3);
  const p: Pt[] = [];
  arc(p, a - rb, y0 + rb, rb, -Math.PI / 2, 0, 4);
  arc(p, a - rt, y1 - rt, rt, 0, Math.PI / 2, 6);
  arc(p, -a + rt, y1 - rt, rt, Math.PI / 2, Math.PI, 6);
  arc(p, -a + rb, y0 + rb, rb, Math.PI, (3 * Math.PI) / 2, 4);
  return { p, y0, y1 };
}
const RINGS = 10;
function noseCone(b: Batch, xe: number, s: number) {
  const pos: number[] = [];
  const vs: number[] = [];
  let P = 0;
  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS;
    const { p, y0, y1 } = noseRing(t);
    P = p.length;
    for (const [z, y] of p) {
      pos.push(xe + s * NOSE * t, y, z);
      vs.push((y - y0) / (y1 - y0));
    }
  }
  // (the tip's middle, a touch proud, closing it)
  const tip = noseRing(1);
  const c = pos.length / 3;
  pos.push(xe + s * (NOSE + 0.04), (tip.y0 + tip.y1) / 2, 0);
  const body: number[] = [];
  const screen: number[] = [];
  const inner = new THREE.Vector3(xe + s * 0.3, 0.8, 0);
  const v3 = (k: number) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  // Each triangle wound to face out (the nose is near enough convex: away from a point inside it)
  const tri = (into: number[], a: number, bb: number, cc: number) => {
    const [A, B, C] = [v3(a), v3(bb), v3(cc)];
    const n = B.clone().sub(A).cross(C.clone().sub(A));
    const o = A.add(B).add(C).divideScalar(3).sub(inner);
    into.push(...(n.dot(o) >= 0 ? [a, bb, cc] : [a, cc, bb]));
  };
  for (let i = 0; i < RINGS; i++)
    for (let j = 0; j < P; j++) {
      const [a, bb, cc, d] = [i * P + j, i * P + ((j + 1) % P), (i + 1) * P + j, (i + 1) * P + ((j + 1) % P)];
      const t = i / RINGS;
      // The windscreen: the upper half of the rings, from just past the car's end to well down the nose
      const into = t >= 0.1 && t < 0.7 && Math.min(vs[a], vs[bb]) > 0.5 ? screen : body;
      tri(into, a, cc, bb);
      tri(into, bb, cc, d);
    }
  for (let j = 0; j < P; j++) tri(body, RINGS * P + j, RINGS * P + ((j + 1) % P), c);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex([...body, ...screen]);
  g.computeVertexNormals();
  for (const [ix, m] of [
    [body, WHITE],
    [screen, SCREEN],
  ] as [number[], THREE.Material][]) {
    const part = g.clone();
    part.setIndex(ix);
    b.add(part, m);
  }
  g.dispose();
  // The skirts carried a little way under it, either side of the beam
  for (const z of [-1, 1]) box(b, Math.min(xe, xe + s * 0.5), -1.0, z > 0 ? BW : -BW - 0.16, Math.max(xe, xe + s * 0.5), -0.12, z > 0 ? BW + 0.16 : -BW, WHITE);
}
/** Where the nose's surface is ahead of (z, y): how far along it the rings first pass inside that point */
function noseAt(xe: number, s: number, z: number, y: number): [number, number, number] {
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const wz = 0.32 + 0.68 * Math.sqrt(Math.max(0, 1 - t * t));
    const y0 = -0.1 + 0.42 * t * t;
    const y1 = H - (H - 0.62) * Math.pow(t, 1.4);
    if (Math.abs(z) > HALF * wz - 0.06 || y < y0 + 0.06 || y > y1 - 0.06) return [xe + s * NOSE * t, y, z];
  }
  return [xe + s * NOSE, y, z];
}
/** A lamp: a squashed bead set into the nose */
function lamp(b: Batch, [x, y, z]: [number, number, number], m: THREE.Material) {
  b.add(new THREE.SphereGeometry(0.055, 10, 8).scale(1, 0.7, 1.3).translate(x, y, z), m);
}

/** The side of a car's window band between a and b on side `s` (+1 south): pillars, `n` panes, a far stand-in behind */
function band(b: Batch, far: Batch, s: number, a: number, c: number, n: number, end0: number, end1: number) {
  const [zi, zo] = s > 0 ? [HALF - WALL, HALF] : [-HALF, -HALF + WALL];
  const posts: [number, number][] = [[a, a + end0]];
  const step = (c - end1 - (a + end0)) / n;
  for (let k = 1; k < n; k++) posts.push([a + end0 + k * step - 0.04, a + end0 + k * step + 0.04]);
  posts.push([c - end1, c]);
  for (const [p0, p1] of posts) box(b, p0, SILL, zi, p1, HEAD, zo, WHITE);
  for (let k = 0; k < posts.length - 1; k++) {
    const [p0, p1] = [posts[k][1], posts[k + 1][0]];
    b.add(new THREE.PlaneGeometry(p1 - p0, HEAD - SILL).rotateY(s > 0 ? 0 : Math.PI).translate((p0 + p1) / 2, (SILL + HEAD) / 2, s * (HALF - WALL / 2)), PANE);
  }
  far.add(new THREE.PlaneGeometry(c - a, HEAD - SILL).rotateY(s > 0 ? 0 : Math.PI).translate((a + c) / 2, (SILL + HEAD) / 2, s * (HALF - WALL - 0.01)), GLASS);
}

/**
 * One car (x along it, y up from the floor, z across, the platform's side -z): its underframe, its walls and window
 * band (real panes, the cabin seen through them), its roof, bulkheads at its ends, a nose where `nose` (+1 / -1 its
 * end, 0 none). Its door's opening on the -z side; the leaves are `doorLeaves()`.
 */
function car(b: Batch, far: Batch, x0: number, x1: number, nose: number) {
  const xm = (x0 + x1) / 2;
  const [d0, d1] = [xm - DOOR_W / 2, xm + DOOR_W / 2];
  along(b, UNDER, x0, x1, WHITE);
  along(b, roofSection(), x0, x1, WHITE);
  // The lower walls (the north one either side of the door), the window bands
  box(b, x0, 0, HALF - WALL, x1, SILL, HALF, WHITE);
  for (const [a, c] of [
    [x0, d0],
    [d1, x1],
  ])
    box(b, a, 0, -HALF, c, SILL, -HALF + WALL, WHITE);
  band(b, far, 1, x0, x1, 3, 0.14, 0.14);
  band(b, far, -1, x0, d0, 1, 0.14, 0.06);
  band(b, far, -1, d1, x1, 1, 0.06, 0.14);
  bulkhead(b, x0 + 0.004, 0.05);
  bulkhead(b, x1 - 0.054, 0.05);
  // Its floor and benches, at every distance and on phones too (in the shell's paint: no draw of their own), so an open
  // door never shows an empty car
  const iz = HALF - WALL - 0.006;
  box(b, x0 + 0.06, 0.006, -iz, x1 - 0.06, 0.02, iz, FLOORING);
  bench(b, 1, x0 + 0.1, xm - 0.06);
  bench(b, 1, xm + 0.06, x1 - 0.1);
  bench(b, -1, x0 + 0.1, d0 - 0.06);
  bench(b, -1, d1 + 0.06, x1 - 0.1);
  // The amber stripe, panel seams near the ends, a gutter under the roof's curve (all a little proud)
  const proud = (s: number, a: number, c: number, y0: number, y1: number, m: THREE.Material, out = 0.012) =>
    box(b, a, y0, s > 0 ? HALF + 0.006 : -HALF - 0.006 - out, c, y1, s > 0 ? HALF + 0.006 + out : -HALF - 0.006, m);
  const stripe = toon(AMBER);
  proud(1, x0, x1, 0.15, 0.35, stripe);
  proud(-1, x0, d0, 0.15, 0.35, stripe);
  proud(-1, d1, x1, 0.15, 0.35, stripe);
  for (const s of [-1, 1]) {
    for (const x of [x0 + 0.16, x1 - 0.17]) proud(s, x, x + 0.012, 0.02, SILL - 0.02, SEAM, 0.006);
    proud(s, x0 + 0.02, x1 - 0.02, EAVE - 0.05, EAVE - 0.02, STEEL, 0.02);
  }
  // On the roof: its kit in a low pod, a dark walkway either side of it
  box(b, xm - 0.8, H - 0.02, -0.34, xm + 0.8, H + 0.13, 0.34, POD);
  box(b, x0 + 0.1, H - 0.03, -0.5, x1 - 0.1, H + 0.02, -0.38, STEEL);
  box(b, x0 + 0.1, H - 0.03, 0.38, x1 - 0.1, H + 0.02, 0.5, STEEL);
  if (nose) noseCone(b, nose > 0 ? x1 : x0, nose);
}

/** A door's two leaves (the -z side), each in its own Batch: they slide apart along the car */
function doorLeaves(lo: Batch, hi: Batch, xm: number) {
  const [z0, z1] = [-HALF - 0.045, -HALF - 0.006];
  for (const [b, a, c] of [
    [lo, xm - DOOR_W / 2 - 0.01, xm - 0.003],
    [hi, xm + 0.003, xm + DOOR_W / 2 + 0.01],
  ] as [Batch, number, number][]) {
    box(b, a, 0.01, z0, c, SILL, z1, WHITE);
    box(b, a, SILL, z0, a + 0.06, HEAD - 0.01, z1, WHITE);
    box(b, c - 0.06, SILL, z0, c, HEAD - 0.01, z1, WHITE);
    box(b, a + 0.06, HEAD - 0.08, z0, c - 0.06, HEAD - 0.01, z1, WHITE);
    b.add(new THREE.PlaneGeometry(c - a - 0.12, HEAD - 0.08 - SILL).rotateY(Math.PI).translate((a + c) / 2, (SILL + HEAD - 0.08) / 2, (z0 + z1) / 2), PANE);
    box(b, a, 0.15, z0 - 0.012, c, 0.35, z0, toon(AMBER));
  }
}

/** A box along side `s` (+1 south) of a car, from k0 to k1 in from the wall's inside face */
function inside(b: Batch, x0: number, y0: number, x1: number, y1: number, s: number, k0: number, k1: number, m: THREE.Material) {
  const [za, zb] = [s * (HALF - WALL - k0), s * (HALF - WALL - k1)];
  box(b, x0, y0, Math.min(za, zb), x1, y1, Math.max(za, zb), m);
}
const TROUSERS = '#2b2236';
/** Someone seated on a bench along side `s` (+1 south), facing across, at x */
function sitter(b: Batch, x: number, s: number, coat: string, skin: string) {
  inside(b, x - 0.1, 0.46, x + 0.1, 0.82, s, 0.07, 0.23, toon(coat));
  inside(b, x - 0.09, 0.455, x + 0.09, 0.53, s, 0.12, 0.38, toon(TROUSERS));
  inside(b, x - 0.08, 0.02, x + 0.08, 0.455, s, 0.3, 0.39, toon(TROUSERS));
  head(b, x, 0.94, s * (HALF - WALL - 0.15), skin);
}
/** Someone standing at (x, z), a hand on the pole at px */
function stander(b: Batch, x: number, z: number, px: number, coat: string, skin: string) {
  box(b, x - 0.09, 0.02, z - 0.07, x + 0.09, 0.58, z + 0.07, toon(TROUSERS));
  box(b, x - 0.11, 0.58, z - 0.09, x + 0.11, 0.98, z + 0.09, toon(coat));
  head(b, x, 1.1, z, skin);
  const sx = x + Math.sign(px - x) * 0.1;
  beam(b, [sx, 0.93, z], [px + Math.sign(x - px) * 0.03, 1.1, 0.02], 0.05, toon(coat));
}
function head(b: Batch, x: number, y: number, z: number, skin: string) {
  b.add(new THREE.SphereGeometry(0.085, 10, 8).translate(x, y, z), toon(skin));
  b.add(new THREE.SphereGeometry(0.092, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.42).translate(x, y + 0.004, z), toon('#1d1726'));
}
/** A bench along side `s` from a to c: its cushion, its base, its back */
function bench(b: Batch, s: number, a: number, c: number) {
  inside(b, a, 0.38, c, 0.45, s, 0.006, 0.3, CUSHION);
  inside(b, a, 0.12, c, 0.38, s, 0.05, 0.26, SEAT);
  inside(b, a, 0.45, c, 0.85, s, 0.006, 0.07, SEAT);
}

/**
 * Inside a car (near only; its floor and benches are the shell's, `car()`): poles by the door and down the middle,
 * handrails along the ceiling, the ceiling's lit panel and its strip of light; its riders
 */
function cabin(b: Batch, x0: number, x1: number, riders: Rider[], k: number) {
  const xm = (x0 + x1) / 2;
  const [d0, d1] = [xm - DOOR_W / 2, xm + DOOR_W / 2];
  const iz = HALF - WALL - 0.006;
  for (const [x, z] of [
    [d0 + 0.04, -iz + 0.14],
    [d1 - 0.04, -iz + 0.14],
    [xm, 0.02],
  ])
    beam(b, [x, 0.02, z], [x, H - WALL - 0.01, z], 0.035, POLE);
  for (const z of [-0.36, 0.36]) beam(b, [x0 + 0.15, 1.6, z], [x1 - 0.15, 1.6, z], 0.03, POLE);
  box(b, x0 + 0.1, H - WALL - 0.016, -0.3, x1 - 0.1, H - WALL - 0.006, 0.3, CEILING);
  box(b, x0 + 0.2, H - WALL - 0.028, -0.04, x1 - 0.2, H - WALL - 0.016, 0.04, STRIP);
  const coats = ['#e2197a', '#2aabee', '#ffd23f', '#f3f2f7', '#7a4cff', '#2fae6b', '#ff7a1a'];
  const skins = ['#8d5a3b', '#e0b48f', '#5b3a2a', '#c98e64', '#f1c9a5'];
  riders.forEach((r, i) => {
    const [coat, skin] = [coats[(i * 3 + k * 2) % coats.length], skins[(i + k * 2) % skins.length]];
    if (r.stand !== undefined) stander(b, xm + r.x, r.stand, xm, coat, skin);
    else sitter(b, xm + r.x, r.side ?? 1, coat, skin);
  });
}
/**
 * Who rides in each car (x from its middle; seated along a side, or standing at z). None by the middle car's south
 * windows either side of its middle: a ride's window seat looks out there (monorail-ui.ts)
 */
type Rider = { x: number; side?: number; stand?: number };
const RIDERS: Rider[][] = [
  [{ x: -0.9, side: 1 }, { x: 0.6, side: 1 }, { x: -0.85, side: -1 }, { x: 0.28, stand: -0.12 }],
  [{ x: -1.1, side: -1 }, { x: 1.05, side: -1 }, { x: 0.22, stand: -0.14 }],
  [{ x: -0.6, side: 1 }, { x: 0.9, side: 1 }, { x: 0.85, side: -1 }],
];

/** Near enough to see in through the windows: the cabins and riders shown (no further than this, nor the tier's far) */
const CABIN_NEAR = 60;

export function registerMono({ low, scene, tick }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  // The beam in pieces, the pillars with the piece they stand under
  const n = Math.ceil((MONO.x1 - MONO.x0) / PIECE);
  for (let k = 0; k < n; k++) {
    const [x0, x1] = [MONO.x0 + ((MONO.x1 - MONO.x0) * k) / n, MONO.x0 + ((MONO.x1 - MONO.x0) * (k + 1)) / n];
    site(`mono beam ${k}`, [x0 - 1, MONO.z - 1, x1 + 1, MONO.z + 1], (into) => {
      const b = new Batch();
      beamPiece(b, x0, x1);
      for (const p of MONO_PILLARS)
        if (p[0] >= x0 && p[0] < x1) {
          pillar(b, p);
          joint(b, p[0]);
        }
      b.build(into, { cast: true, receive: true });
    });
  }
  for (const s of MONO_STATIONS) {
    const r: [number, number, number, number] = [Math.min(s.platform[0], s.tower[0]), Math.min(s.platform[1], s.tower[1]), Math.max(s.platform[2], s.tower[2]), Math.max(s.platform[3], s.tower[3])];
    site(`mono station ${s.id}`, r, (into) => {
      const b = new Batch();
      station(b, s, low);
      b.build(into, { cast: true, receive: true });
    });
  }
  if (!scene) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The train: three cars built once, moved together; their doors, lamps and insides in groups of their own
  const train = new THREE.Group();
  const part = (b: Batch, cast = true) => {
    const g = new THREE.Group();
    b.build(g, { cast, receive: false });
    train.add(g);
    return g;
  };
  const L = MONO_TRAIN.car;
  const xs = Array.from({ length: MONO_TRAIN.cars }, (_, i) => -TRAIN_LEN / 2 + i * (L + MONO_TRAIN.gap));
  const [shell, far, lo, hi, inner] = [new Batch(), new Batch(), new Batch(), new Batch(), new Batch()];
  xs.forEach((x0, i) => {
    car(shell, far, x0, x0 + L, i === 0 ? -1 : i === MONO_TRAIN.cars - 1 ? 1 : 0);
    doorLeaves(lo, hi, x0 + L / 2);
    if (!low) cabin(inner, x0, x0 + L, RIDERS[i] ?? [], i);
    // The gangway's bellows to the next car, ribbed
    if (i < xs.length - 1) {
      const [g0, g1] = [x0 + L + 0.005, x0 + L + MONO_TRAIN.gap - 0.005];
      box(shell, g0, 0.05, -0.55, g1, 1.6, 0.55, BELLOWS);
      for (const f of [0.3, 0.7]) box(shell, g0 + (g1 - g0) * f - 0.015, 0.02, -0.58, g0 + (g1 - g0) * f + 0.015, 1.64, 0.58, BELLOWS);
    }
  });
  part(shell);
  const stands = part(far, false);
  const [leftLeaves, rightLeaves] = [part(lo), part(hi)];
  const cabins = low ? null : part(inner, false);
  // The lamps: white ahead, red behind, whichever way it's going (one set lit for each way)
  const lamps = { [1]: new Batch(), [-1]: new Batch() } as Record<1 | -1, Batch>;
  for (const s of [-1, 1] as const) {
    const xe = s > 0 ? TRAIN_LEN / 2 : -TRAIN_LEN / 2;
    for (const z of [-1, 1]) {
      lamp(lamps[s], noseAt(xe, s, z * 0.4, 0.55), HEADLAMP);
      lamp(lamps[s === 1 ? -1 : 1], noseAt(xe, s, z * 0.28, 0.4), TAILLAMP);
    }
  }
  const ways = { [1]: part(lamps[1], false), [-1]: part(lamps[-1], false) } as Record<1 | -1, THREE.Group>;
  train.userData.keep = true;
  scene.add(moving(train));
  let open = 0;
  let near = true;
  const place = (dt: number) => {
    const t = Date.now() / 1000 + MONO_VIEW.shift;
    const p = MONO_VIEW.hold ?? monoAt(reduced ? 0 : t);
    train.position.set(p.x, SLAB + FLOOR, MONO.z);
    ways[1].visible = p.dir === 1;
    ways[-1].visible = p.dir === -1;
    // The doors: open at a stop (a ride's held train once it's in), sliding, or set at once under reduced motion
    const want = MONO_VIEW.hold ? (MONO_VIEW.hold.stopped ? 1 : 0) : monoDoorsAt(reduced ? MONO_DOORS.after : t) ? 1 : 0;
    const step = dt / MONO_DOORS.slide;
    open = reduced ? want : open + Math.max(-step, Math.min(step, want - open));
    const e = open * open * (3 - 2 * open);
    leftLeaves.position.x = -e * SLIDE;
    rightLeaves.position.x = e * SLIDE;
    // Inside seen near only (the far form: lit panes behind the glass)
    if (cabins) {
      const d = Math.max(0, Math.hypot(LOD_EYE.x - p.x, LOD_EYE.y - (SLAB + FLOOR), LOD_EYE.z - MONO.z) - TRAIN_LEN / 2);
      near = isNear(d, Math.min(CABIN_NEAR, LOD_EYE.far), near);
      cabins.visible = near;
      stands.visible = !near;
    }
  };
  place(0);
  tick?.((f) => place(f.dt));
}

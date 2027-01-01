/*
 * The south's rolling ground (docs/south-plan.md Phase 1c, the owner's calls: rolling under everything in Endswood and
 * its new land, nothing built elsewhere moving; the village's hill about two storeys, St Aldwyn's on top; Degen's
 * compound on a level pad; DOM-free, tested in tests/southground.test.ts). Not in the city yet: Phase 1c's next step
 * puts it under the streets, blocks and footpaths, walking and driving.
 *
 * - **The land's own shape** (`landAt()`): the village's hill round the churchyard, gentle swells in the fields and
 *   under the council rows and the bungalows, the brook's valley a little lower, all eased to 0 (today's ground) where
 *   the south meets what's built and fixed: the ring road's edge, the south avenue and everything east of it, Lot 9's
 *   fence, the tunnel's mouth, Degen's plot, and the edge of the south's land.
 * - **The roads' beds** (`ROAD_BEDS`): each street's height along it, its land smoothed along it and held to a gentle
 *   grade (`GRADE`), level across it; so a road rides over the brook's valley on its bridge rather than dipping in.
 * - **The ground** (`southHeightAt()`): the land, eased onto the beds near the roads (`BED_EASE` past the sidewalk), so
 *   a block's edge meets its kerb, as Crestmont's hill roads' banks do (terrain.ts).
 */
import { BED_STREETS, BROOK_HALF, brookDist, BULB, CHURCHYARD, COMPOUND, EDGE_Z, LOT9_EDGE, SOUTH_STREETS, type Pt } from './south';
import { nearLine } from './streetfaces';
import { smooth } from './hills';

/** An outline's or a line's box, and whether a point is at least `m` from it (so at least `m` from the line: the
 * ground's grid asks millions of times, and most of the south is far from Lot 9's fence and the brook) */
const boxOf = (pts: Pt[]) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))] as const;
const farFrom = (b: readonly [number, number, number, number], x: number, z: number, m: number) => x <= b[0] - m || x >= b[2] + m || z <= b[1] - m || z >= b[3] + m;
/**
 * Lot 9's fence measured fast, for the many thousands of points the ground asks near it: the same answers as
 * `inside()` and `distTo()` over the whole fence. Its edges filed by 2-tile row (an edge only flips the inside test
 * where it spans the point's z), its distance from `nearLine()` (exact within 16, at least 16 beyond: every use eases
 * to its full value by 16)
 */
const LOT9_NEAR = nearLine(LOT9_EDGE, 16, true);
const LOT9_ROWS = (() => {
  const [z0, n] = [Math.floor(Math.min(...LOT9_EDGE.map((p) => p[1]))), LOT9_EDGE.length];
  const rows = new Map<number, number[]>();
  for (let k = 0; k < n; k++) {
    const [a, b] = [LOT9_EDGE[k], LOT9_EDGE[(k + 1) % n]];
    for (let r = Math.floor((Math.min(a[1], b[1]) - z0) / 2); r <= Math.floor((Math.max(a[1], b[1]) - z0) / 2); r++) rows.set(r, [...(rows.get(r) ?? []), k]);
  }
  return { z0, n, rows };
})();
function inLot9(x: number, z: number) {
  let c = false;
  for (const k of LOT9_ROWS.rows.get(Math.floor((z - LOT9_ROWS.z0) / 2)) ?? []) {
    // (the edge filed from k to the next, taken from the next back to k, as `inside()` walks them)
    const [xi, zi] = LOT9_EDGE[(k + 1) % LOT9_ROWS.n];
    const [xj, zj] = LOT9_EDGE[k];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
const lot9Dist = (x: number, z: number) => LOT9_NEAR([x, z]);
const LOT9_BOX = boxOf(LOT9_EDGE);

type Rect = [number, number, number, number];

/** The village's hill: about two storeys over today's ground (home.ts's two storeys are 2.5) */
export const HILL_H = 2.4;
/** The steepest a road may climb along it (one in ten), and across it none */
export const GRADE = 0.1;
/** A sidewalk's width (layout.ts `WALK_W`) */
const WALK = 0.8;
/** How far past a road's sidewalk the ground eases from its bed back to the land */
export const BED_EASE = 5;
/** Where the south's ground may be anything but 0: its land, west of the south avenue (outside it, 0) */
export const SOUTH_GROUND_RECT: Rect = [-440, EDGE_Z, -8.2, 640];

/** The land's swells: centre, radii (along, across), turn (radians), height (negative a hollow) */
interface Swell {
  at: Pt;
  r: [number, number];
  turn: number;
  h: number;
}
const CHURCH: Pt = [CHURCHYARD.reduce((s, p) => s + p[0], 0) / CHURCHYARD.length, CHURCHYARD.reduce((s, p) => s + p[1], 0) / CHURCHYARD.length];
export const SWELLS: Swell[] = [
  // The village's hill, St Aldwyn's on its top, its long side along Church Road
  { at: CHURCH, r: [82, 62], turn: 0.25, h: HILL_H },
  // Swells in the fields out west and south, under the bungalows, the council rows
  { at: [-372, 418], r: [46, 38], turn: 0.6, h: 1.1 },
  { at: [-338, 574], r: [58, 40], turn: -0.3, h: 0.9 },
  { at: [-262, 352], r: [40, 30], turn: 0.1, h: 0.7 },
  { at: [-160, 372], r: [34, 24], turn: -0.2, h: 0.5 },
  { at: [-222, 598], r: [44, 30], turn: 0.2, h: 0.6 },
];
/** How far a bridge's deck stands over the brook's water */
export const BRIDGE_CLEAR = 0.7;
/** The brook's valley: how deep at the water, and how wide its sides */
export const VALLEY = { depth: 0.7, side: 12 };

/** How much of the land's shape shows at a point: 0 where the south meets what's fixed, easing to 1 away from it */
export function freedom(x: number, z: number) {
  const [x0, z0, x1, z1] = SOUTH_GROUND_RECT;
  if (x <= x0 || x >= x1 || z <= z0 || z >= z1) return 0;
  let f = 1;
  // (the edge of its land, and the ring road's edge: today's ground there)
  f *= smooth(x0, x0 + 24, x) * smooth(z0 + 4, z0 + 26, z) * (1 - smooth(z1 - 24, z1, z));
  // (the south avenue and everything east of it)
  f *= 1 - smooth(-44, -14, x);
  // (Lot 9's fence, and inside it)
  // (far from it, nothing: a full 1)
  if (!farFrom(LOT9_BOX, x, z, 16)) {
    if (inLot9(x, z)) return 0;
    f *= smooth(2, 16, lot9Dist(x, z));
  }
  // (Degen's plot: level at today's height, eased round its walls)
  const [px0, pz0, px1, pz1] = COMPOUND;
  f *= smooth(1, 14, Math.hypot(Math.max(px0 - x, 0, x - px1), Math.max(pz0 - z, 0, z - pz1)));
  // (the tunnel's mouth under the ring road)
  f *= smooth(6, 20, Math.hypot(x + 112, z - 337));
  return f;
}

/** The swells with their turns worked out once (asked at every point the city lifts as it's built) */
const TURNED = SWELLS.map((s) => ({ s, c: Math.cos(s.turn), sn: Math.sin(s.turn) }));
/** The land's own shape at a point (before the roads' beds) */
export function landAt(x: number, z: number) {
  const f = freedom(x, z);
  if (f <= 0) return 0;
  let h = 0;
  for (const { s, c, sn } of TURNED) {
    const dx = x - s.at[0];
    const dz = z - s.at[1];
    const u = (dx * c + dz * sn) / s.r[0];
    const v = (-dx * sn + dz * c) / s.r[1];
    // (well past it, nothing: no need for the square root)
    if (u * u + v * v > 1.001) continue;
    const d = Math.hypot(u, v);
    if (d < 1) h += s.h * 0.5 * (1 + Math.cos(Math.PI * d));
  }
  const b = brookDist([x, z]);
  if (b < BROOK_HALF + VALLEY.side) h -= VALLEY.depth * (1 - smooth(BROOK_HALF, BROOK_HALF + VALLEY.side, b));
  return h * f;
}

/* ---------- The roads' beds ---------- */

export interface Bed {
  street: string;
  pts: Pt[];
  /** The bed's height at each of the street's points */
  y: number[];
  half: number;
  loop?: true;
}
/** How firmly what's fixed holds a road's bed at today's height: 0 by Lot 9, Degen's plot, the tunnel's mouth, the
 * south avenue and the ring road's edge, easing to 1 within 10 of them */
function pinned(x: number, z: number) {
  const [px0, pz0, px1, pz1] = COMPOUND;
  const d = Math.min(
    // (far from Lot 9 its distance can't be the nearest under 10, where the easing's done)
    farFrom(LOT9_BOX, x, z, 10) ? 10 : inLot9(x, z) ? 0 : lot9Dist(x, z),
    Math.hypot(Math.max(px0 - x, 0, x - px1), Math.max(pz0 - z, 0, z - pz1)),
    Math.hypot(x + 112, z - 337),
    Math.max(0, -14 - x),
    Math.max(0, z - SOUTH_GROUND_RECT[1] - 4),
  );
  return smooth(1, 10, d);
}
/** Arc length along a line */
const arcOf = (pts: Pt[]) => {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return cum;
};
/** A road's own profile: the land along it averaged over a stretch either way (a road doesn't follow every hollow),
 * held to today's height by what's fixed, lifted over the brook to a bridge's deck */
function profileOf(pts: Pt[]): number[] {
  const n = pts.length;
  const cum = arcOf(pts);
  const raw = pts.map(([x, z]) => landAt(x, z));
  const W = 14;
  return raw.map((_, i) => {
    let [s, w] = [0, 0];
    for (let j = 0; j < n; j++) {
      const d = Math.abs(cum[j] - cum[i]);
      if (d > W) continue;
      const k = 1 - d / W;
      s += raw[j] * k;
      w += k;
    }
    let y = (s / w) * pinned(pts[i][0], pts[i][1]);
    if (brookDist(pts[i]) < BROOK_HALF + 8) y = Math.max(y, -VALLEY.depth + BRIDGE_CLEAR);
    return y;
  });
}
const keyOf = (p: Pt) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`;
export const ROAD_BEDS: Bed[] = (() => {
  // (every street as grown, the closes since taken out too: docs/endswood-repair-plan.md Phase 1, so the ground is as it
  // was and nothing laid on it sinks or floats)
  const beds = BED_STREETS.map((s) => ({ street: s.id, pts: s.pts, y: profileOf(s.pts), half: s.half, ...(s.loop ? { loop: true as const } : {}) }));
  // Where streets meet (a point in two or more), the height they share: the mean of their profiles there
  const shared = new Map<string, number[]>();
  for (const b of beds) for (const [i, p] of b.pts.entries()) shared.set(keyOf(p), [...(shared.get(keyOf(p)) ?? []), b.y[i]]);
  const target = new Map<string, number>();
  for (const [k, ys] of shared) if (ys.length > 1) target.set(k, ys.reduce((a, c) => a + c, 0) / ys.length);
  for (const b of beds) {
    const cum = arcOf(b.pts);
    // (each bed pinned at its junctions, the difference eased along it between them; past its first and last, held)
    const pins = b.pts.map((p, i) => (target.has(keyOf(p)) ? i : -1)).filter((i) => i >= 0);
    if (!pins.length) continue;
    const delta = pins.map((i) => target.get(keyOf(b.pts[i]))! - b.y[i]);
    const at = (i: number) => {
      if (i <= pins[0]) return delta[0];
      if (i >= pins[pins.length - 1]) return delta[delta.length - 1];
      let k = 0;
      while (pins[k + 1] < i) k++;
      const f = (cum[i] - cum[pins[k]]) / (cum[pins[k + 1]] - cum[pins[k]] || 1);
      return delta[k] + (delta[k + 1] - delta[k]) * f;
    };
    const fixed = new Set(pins);
    b.y = b.y.map((y, i) => (fixed.has(i) ? target.get(keyOf(b.pts[i]))! : y + at(i)));
    // (held to its grade between its pins: forwards then back, the pins left where they are)
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < b.y.length; i++) if (!fixed.has(i)) b.y[i] = Math.min(Math.max(b.y[i], b.y[i - 1] - GRADE * (cum[i] - cum[i - 1])), b.y[i - 1] + GRADE * (cum[i] - cum[i - 1]));
      for (let i = b.y.length - 2; i >= 0; i--) if (!fixed.has(i)) b.y[i] = Math.min(Math.max(b.y[i], b.y[i + 1] - GRADE * (cum[i + 1] - cum[i])), b.y[i + 1] + GRADE * (cum[i + 1] - cum[i]));
    }
    if (b.loop) b.y[b.y.length - 1] = b.y[0];
  }
  return beds;
})();

/* ---------- The ground: the land eased onto the beds ---------- */

interface Piece {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  ya: number;
  yb: number;
  core: number;
}
const CELL = 8;
const PIECES = new Map<number, Piece[]>();
const cellKey = (i: number, j: number) => i * 100003 + j;
for (const b of ROAD_BEDS) {
  const core = b.half + WALK;
  const reach = core + BED_EASE;
  for (let k = 1; k < b.pts.length; k++) {
    const [a, c] = [b.pts[k - 1], b.pts[k]];
    const p: Piece = { ax: a[0], az: a[1], bx: c[0], bz: c[1], ya: b.y[k - 1], yb: b.y[k], core };
    for (let i = Math.floor((Math.min(a[0], c[0]) - reach) / CELL); i <= Math.floor((Math.max(a[0], c[0]) + reach) / CELL); i++)
      for (let j = Math.floor((Math.min(a[1], c[1]) - reach) / CELL); j <= Math.floor((Math.max(a[1], c[1]) + reach) / CELL); j++) {
        const key = cellKey(i, j);
        if (!PIECES.has(key)) PIECES.set(key, []);
        PIECES.get(key)!.push(p);
      }
  }
}
// A turning circle's whole round is level at its close's end (docs/endswood-repair-plan.md Phase 4: the circle reached
// past its close's bed onto the slope, and the ground stood through its asphalt)
for (const s of SOUTH_STREETS) {
  if (!s.bulb) continue;
  const b = ROAD_BEDS.find((q) => q.street === s.id);
  if (!b) continue;
  const [e, y] = [b.pts[b.pts.length - 1], b.y[b.y.length - 1]];
  const core = BULB + WALK;
  const reach = core + BED_EASE;
  const p: Piece = { ax: e[0], az: e[1], bx: e[0], bz: e[1], ya: y, yb: y, core };
  for (let i = Math.floor((e[0] - reach) / CELL); i <= Math.floor((e[0] + reach) / CELL); i++)
    for (let j = Math.floor((e[1] - reach) / CELL); j <= Math.floor((e[1] + reach) / CELL); j++) {
      const key = cellKey(i, j);
      if (!PIECES.has(key)) PIECES.set(key, []);
      PIECES.get(key)!.push(p);
    }
}
/** The beds over a point: their height there (the nearest all but deciding) and how firmly they hold (1 on a road
 * and its sidewalk) */
function bedAt(x: number, z: number): { y: number; w: number } | null {
  const list = PIECES.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!list) return null;
  let most = 0;
  let sum = 0;
  let weight = 0;
  for (const p of list) {
    const vx = p.bx - p.ax;
    const vz = p.bz - p.az;
    const l2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - p.ax) * vx + (z - p.az) * vz) / l2));
    // (past its bank's reach a piece holds nothing: no need for the square root)
    const reach = p.core + BED_EASE;
    if ((x - p.ax - vx * t) ** 2 + (z - p.az - vz * t) ** 2 > reach * reach * 1.001) continue;
    const d = Math.hypot(x - p.ax - vx * t, z - p.az - vz * t);
    const w = 1 - smooth(p.core, p.core + BED_EASE, d);
    if (w <= 0) continue;
    most = Math.max(most, w);
    const k = w ** 6 / (1 + d);
    sum += (p.ya + (p.yb - p.ya) * t) * k;
    weight += k;
  }
  return most > 0 ? { y: sum / weight, w: most } : null;
}

/** The south's ground's height at a point (tiles over today's ground; 0 outside `SOUTH_GROUND_RECT` and wherever
 * the south meets what's fixed) */
export function southHeightAt(x: number, z: number) {
  const [x0, z0, x1, z1] = SOUTH_GROUND_RECT;
  if (x <= x0 || x >= x1 || z <= z0 || z >= z1) return 0;
  let h = landAt(x, z);
  const bed = bedAt(x, z);
  if (bed) h += (bed.y - h) * bed.w;
  // (and right up to Lot 9's fence, today's ground: a road's bank by it eased down to it)
  if (x > -140 && z > 455 && !farFrom(LOT9_BOX, x, z, 8)) h *= smooth(2, 8, inLot9(x, z) ? 0 : lot9Dist(x, z));
  // (and Degen's plot level at today's height to its edge, the lane's bank by his gates eased down to it)
  const [px0, pz0, px1, pz1] = COMPOUND;
  if (x > px0 - 8 && x < px1 + 8 && z > pz0 - 8 && z < pz1 + 8) h *= smooth(0, 6, Math.hypot(Math.max(px0 - x, 0, x - px1), Math.max(pz0 - z, 0, z - pz1)));
  return h;
}

/* ---------- The lift the city reads (cached) ---------- */

/** The grid the city's lift is read from: a sample every `LIFT_STEP`, worked out as it's first asked for */
export const LIFT_STEP = 0.5;
const [GX0, GZ0] = [SOUTH_GROUND_RECT[0], SOUTH_GROUND_RECT[1]];
const GNX = Math.ceil((SOUTH_GROUND_RECT[2] - GX0) / LIFT_STEP) + 2;
const GNZ = Math.ceil((SOUTH_GROUND_RECT[3] - GZ0) / LIFT_STEP) + 2;
let GRID: Float32Array | null = null;
const sample = (i: number, j: number) => {
  GRID ??= new Float32Array(GNX * GNZ).fill(Number.NaN);
  const k = j * GNX + i;
  let v = GRID[k];
  // (stored, then read back: the same number the first time as every time after)
  if (Number.isNaN(v)) {
    GRID[k] = southHeightAt(GX0 + i * LIFT_STEP, GZ0 + j * LIFT_STEP);
    v = GRID[k];
  }
  return v;
};
/** Is a point on the south's rolling ground at all (a cheap test first) */
export const onSouthGround = (x: number, z: number, m = 0) =>
  x > SOUTH_GROUND_RECT[0] - m && x < SOUTH_GROUND_RECT[2] + m && z > SOUTH_GROUND_RECT[1] - m && z < SOUTH_GROUND_RECT[3] + m;
/**
 * How far the city is lifted at a point over today's ground (0 outside the south's ground): `southHeightAt()` read off
 * its grid, between its samples a straight line each way. Everything the city draws, walks, drives and stands there
 * reads this one (kit.ts `Batch.build()`, groundheight.ts, terrain.ts), so what's drawn is what's walked on.
 */
export function southLift(x: number, z: number) {
  if (!onSouthGround(x, z)) return 0;
  const [u, v] = [(x - GX0) / LIFT_STEP, (z - GZ0) / LIFT_STEP];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  if (i < 0 || j < 0 || i >= GNX - 1 || j >= GNZ - 1) return 0;
  const [fx, fz] = [u - i, v - j];
  const a = sample(i, j) + (sample(i + 1, j) - sample(i, j)) * fx;
  const b = sample(i, j + 1) + (sample(i + 1, j + 1) - sample(i, j + 1)) * fx;
  return a + (b - a) * fz;
}

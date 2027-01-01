/*
 * Riverside Raceway's circuit as data (docs/kart-harbour-plan.md, Phase 1): the kart park's new home on the south bank
 * west of the Docks, its new longer lap. DOM-free, tested in tests/kartcircuit2.test.ts. The city's kart
 * park since the switch (Phase 8).
 *
 * The owner's picks (2026-11-23): winding roads, a tunnel, a longer, more complex lap, the track a little wider than
 * today's (5.2, not 4.4). Raced forward it runs:
 * - the pit straight east along the south, in front of race control;
 * - the Docks wiggles north up the east side and the hairpin at the top;
 * - the riverside straight west along the north, the grandstand and the river beside it;
 * - the winding descent onto the hill, and the hill-top switchbacks, raised over the tunnel;
 * - west and up to the keyhole hairpin in the north-west corner, the esses down the west side;
 * - the carousel round the south-west, then north-east through the tunnel under the hill (under the switchbacks twice);
 * - the chicane and back round onto the pit straight.
 *
 * Its frame is the site's: u east and v south from its north-west corner (`SITE2`), as kartpark.ts's is for today's.
 */

export type Pt = [number, number];

/** The new park's site in the world: the riverside road (z 137) to its north, the Docks (x -402) to its east */
export const SITE2 = { x0: -585, z0: 145, x1: -410, z1: 300 } as const;

/** The track: wider than today's (4.4), its kerbs, its run-off, and how far its middle keeps from anything */
export const TRACK2_W = 5.2;
export const TRACK2_HALF = TRACK2_W / 2;
export const KERB2 = 0.5;
export const RUNOFF2 = 3;
export const CLEAR2 = TRACK2_HALF + KERB2 + RUNOFF2;
/** The tightest corner (a little over today's MIN_RADIUS 4), the steepest ramp (gentler than today's 0.3) */
export const MIN_RADIUS2 = 5;
export const MAX_SLOPE2 = 0.15;
/** How high the hill-top switchbacks run over the tunnel's floor, and the tunnel's clear height inside */
export const HILL_TOP = 3.4;
export const TUNNEL_CLEAR = 2.6;
/** The deck's depth over the tunnel (its roof): what's left between the clear height and the road over it */
export const TUNNEL_ROOF = HILL_TOP - TUNNEL_CLEAR;
/** How far apart two runs must stand in height to pass one over the other (the hill between): the tunnel's clear height and a little */
export const STACKED = TUNNEL_CLEAR + 0.3;
/** Samples half a tile apart along the centre line */
export const STEP2 = 0.5;

/** The lap's shape: its waypoints in the site's frame, before the stretch below; a closed loop, raced forward this way */
const WAYPOINTS: Pt[] = [
  [96, 116], [122, 115], [146, 110], [160, 98], [154, 84], [164, 70], [158, 54], [166, 40], [156, 27], [138, 25],
  [112, 26], [96, 30], [90, 40], [100, 48], [94, 56], [82, 56], [76, 64], [86, 72], [100, 77], [94, 88], [78, 92], [62, 86],
  [52, 72], [44, 56], [34, 40], [20, 30], [9, 36], [12, 48], [22, 56], [16, 68], [8, 80], [14, 94], [10, 106], [22, 118], [40, 120], [54, 112],
  [64, 100], [78, 82], [94, 70], [110, 66], [122, 68], [130, 60], [142, 66], [140, 82], [124, 94], [106, 98], [90, 102], [80, 108], [84, 114],
];
/** Which waypoints are the hill-top run (raised over the tunnel) */
const HILL_RUN: [number, number] = [13, 21];
/** The stretch about the hill's middle that gives the wider track its run-off (u, then v) */
const STRETCH = { cu: 85, cv: 75, su: 1.0, sv: 1.08, du: 3, dv: -2 } as const;
const PER_SEG = 40;

/** A centripetal Catmull-Rom through a closed list of points, `n` points a segment */
function spline(P: Pt[], n: number): Pt[] {
  const out: Pt[] = [];
  const L = P.length;
  for (let i = 0; i < L; i++) {
    const [p0, p1, p2, p3] = [P[(i - 1 + L) % L], P[i], P[(i + 1) % L], P[(i + 2) % L]];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const [t2, t3] = [t * t, t * t * t];
      out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)) as Pt);
    }
  }
  return out;
}
/** The radius of the circle through three points */
export const radius3 = (a: Pt, b: Pt, c: Pt) => radiusOf(a[0], a[1], b[0], b[1], c[0], c[1]);
function radiusOf(au: number, av: number, bu: number, bv: number, cu: number, cv: number): number {
  const cr = Math.abs((bu - au) * (cv - av) - (bv - av) * (cu - au));
  return cr < 1e-9 ? Infinity : (Math.hypot(bu - au, bv - av) * Math.hypot(cu - bu, cv - bv) * Math.hypot(au - cu, av - cv)) / (2 * cr);
}
/** Relax every corner tighter than `rmin` (and those near it) towards its neighbours, leaving the rest as drawn */
function relax(C: Pt[], rmin: number): Pt[] {
  const n = C.length;
  const U = Float64Array.from(C, (p) => p[0]);
  const V = Float64Array.from(C, (p) => p[1]);
  const at = (i: number) => (i + n) % n;
  // (which corners are too tight, measured again only where a point of theirs moved, each once a pass: the raceway's
  // rules load with the city, and measuring every corner every pass was most of their time)
  const tight = new Uint8Array(n);
  const measure = (i: number) => {
    const [a, c] = [at(i - 3), at(i + 3)];
    tight[i] = radiusOf(U[a], V[a], U[i], V[i], U[c], V[c]) < rmin ? 1 : 0;
  };
  for (let i = 0; i < n; i++) measure(i);
  // (the pass each corner was last moved and last measured in, and this pass's moved ones with where they go)
  const moved = new Int32Array(n).fill(-1);
  const seen = new Int32Array(n).fill(-1);
  const mark = new Int32Array(n);
  const [toU, toV] = [new Float64Array(n), new Float64Array(n)];
  for (let pass = 0; pass < 4000; pass++) {
    let m = 0;
    for (let i = 0; i < n; i++)
      if (tight[i])
        for (let d = -10; d <= 10; d++) {
          const k = at(i + d);
          if (moved[k] === pass) continue;
          moved[k] = pass;
          mark[m++] = k;
        }
    if (!m) break;
    for (let q = 0; q < m; q++) {
      const i = mark[q];
      const [a, b] = [at(i - 1), at(i + 1)];
      toU[q] = U[i] * 0.5 + (U[a] + U[b]) * 0.25;
      toV[q] = V[i] * 0.5 + (V[a] + V[b]) * 0.25;
    }
    for (let q = 0; q < m; q++) {
      U[mark[q]] = toU[q];
      V[mark[q]] = toV[q];
    }
    for (let q = 0; q < m; q++)
      for (let d = -3; d <= 3; d += 3) {
        const k = at(mark[q] + d);
        if (seen[k] === pass) continue;
        seen[k] = pass;
        measure(k);
      }
  }
  return C.map((_, i): Pt => [U[i], V[i]]);
}
/** Resample a closed line every `step` by arc length, keeping where each original point lands */
function resample(C: Pt[], step: number): { pts: Pt[]; at: number[] } {
  const n = C.length;
  const cum = [0];
  for (let i = 0; i < n; i++) cum.push(cum[i] + Math.hypot(C[(i + 1) % n][0] - C[i][0], C[(i + 1) % n][1] - C[i][1]));
  const L = cum[n];
  const m = Math.round(L / step);
  const pts: Pt[] = [];
  let j = 0;
  for (let k = 0; k < m; k++) {
    const s = (k * L) / m;
    while (cum[j + 1] < s) j++;
    const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
    const [a, b] = [C[j], C[(j + 1) % n]];
    pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return { pts, at: cum.slice(0, n) };
}
const segsCross = (a: Pt, b: Pt, c: Pt, d: Pt) => {
  const o = (p: Pt, q: Pt, r: Pt) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
};

export interface Circuit2 {
  /** The centre line in the world, a sample every `step`, closed (the last joins the first) */
  x: number[];
  z: number[];
  /** The road's height over the site's level ground at each sample */
  y: number[];
  /** The same in the site's frame */
  u: number[];
  v: number[];
  L: number;
  step: number;
  /** Where the lap crosses itself: the sample on the upper run (over the hill) and the lower (in the tunnel) */
  crossings: { upper: number; lower: number }[];
  /** The tunnel's samples (the lower run between its mouths) */
  tunnel: [number, number];
}

function build(): Circuit2 {
  const shaped = WAYPOINTS.map(([u, v]): Pt => [STRETCH.cu + STRETCH.du + (u - STRETCH.cu) * STRETCH.su, STRETCH.cv + STRETCH.dv + (v - STRETCH.cv) * STRETCH.sv]);
  const dense = relax(spline(shaped, PER_SEG), MIN_RADIUS2 + 1);
  const { pts } = resample(dense, STEP2);
  const n = pts.length;
  const L = n * STEP2;
  // Which samples are the hill's run and the tunnel's (from the waypoints' share of the lap)
  const share = (w: number) => Math.round((w / WAYPOINTS.length) * n) % n;
  const [h0, h1] = [share(HILL_RUN[0]), share(HILL_RUN[1])];
  const inRun = (i: number, a: number, b: number) => (a <= b ? i >= a && i <= b : i >= a || i <= b);
  // Where it crosses itself
  const crossings: { upper: number; lower: number }[] = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 4; j < n; j++) {
      if (i === 0 && j > n - 4) continue;
      if (!segsCross(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) continue;
      const [up, lo] = inRun(i, h0, h1) ? [i, j] : [j, i];
      crossings.push({ upper: up, lower: lo });
    }
  // Heights: the hill's run raised to HILL_TOP over the crossings, ramped at MAX_SLOPE2 or gentler either side
  const ups = crossings.map((c) => c.upper);
  const lo = Math.min(...ups);
  const hi = Math.max(...ups);
  const hold = 8 / STEP2;
  // (a smoothstep's steepest is 1.5 times its average: the ramp long enough that its steepest is under MAX_SLOPE2)
  const ramp = Math.ceil((1.5 * HILL_TOP) / (MAX_SLOPE2 * 0.9) / STEP2);
  const y = pts.map((_, i) => {
    const d = i < lo - hold ? lo - hold - i : i > hi + hold ? i - (hi + hold) : 0;
    if (d >= ramp) return 0;
    const t = 1 - d / ramp;
    return HILL_TOP * (t * t * (3 - 2 * t));
  });
  return {
    u: pts.map((p) => p[0]),
    v: pts.map((p) => p[1]),
    x: pts.map((p) => SITE2.x0 + p[0]),
    z: pts.map((p) => SITE2.z0 + p[1]),
    y,
    L,
    step: STEP2,
    crossings,
    // (the tunnel: the lower run from a little before its first crossing to a little past its last)
    tunnel: [Math.min(...crossings.map((c) => c.lower)) - Math.round(12 / STEP2), Math.max(...crossings.map((c) => c.lower)) + Math.round(12 / STEP2)],
  };
}

export const CIRCUIT2: Circuit2 = build();

/* ---------- Phase 1b: the courses both ways, the start, the corners, the grid, the pit lane, the racing lines ---------- */

/** A kart's half width (karts.ts keeps to it), and how far in from the track's edge the racing line keeps its middle */
export const KART2_HALF = 0.55;
export const LINE_MARGIN = KART2_HALF + 0.35;
/** The start / finish line crosses the pit straight here (u), in front of race control */
export const START2_U = 128;
/** How many race, the grid's two columns either side of the middle, and the usual laps */
export const GRID2 = 8;
export const GRID2_LATERAL = 1.2;
export const LAPS2 = 3;

export type Course2Id = 'riverside' | 'riverside-reverse';
export const COURSE2_IDS: Course2Id[] = ['riverside', 'riverside-reverse'];
export interface Course2 {
  id: Course2Id;
  name: string;
  blurb: string;
  reverse: boolean;
  laps: number;
  /** The centre line in race order, sampled every `step` (the reverse: the same surface the other way) */
  x: number[];
  z: number[];
  y: number[];
  u: number[];
  v: number[];
  L: number;
  step: number;
  /** Curvature at each sample (1 / radius, positive turning left as raced) */
  k: number[];
  /** Where the start line crosses (s) */
  start: number;
  /** The numbered corners' apexes (s), in race order from the line */
  turns: { n: number; s: number; left: boolean }[];
  /** The racing line: how far right of the centre line (negative: left) a kart aims at each sample */
  line: number[];
}

/** Curvature along a closed line of points `step` apart (from the turn of its direction over `w` samples each side) */
function curvature(x: number[], z: number[], step: number, w = 4): number[] {
  const n = x.length;
  return x.map((_, i) => {
    const [a, b, c] = [(i - w + n) % n, i, (i + w) % n];
    const h1 = Math.atan2(z[b] - z[a], x[b] - x[a]);
    const h2 = Math.atan2(z[c] - z[b], x[c] - x[b]);
    let d = h2 - h1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    // (x east, z south: a clockwise turn in x, z is a left turn as seen driving)
    return -d / (w * step);
  });
}
/** A closed list smoothed `passes` times over `w` samples each side */
function smooth(a: number[], w: number, passes = 1): number[] {
  let cur = a;
  const n = a.length;
  for (let p = 0; p < passes; p++) {
    const next = new Array<number>(n).fill(0);
    let sum = 0;
    for (let d = -w; d <= w; d++) sum += cur[(d + n) % n];
    for (let i = 0; i < n; i++) {
      next[i] = sum / (2 * w + 1);
      sum += cur[(i + w + 1) % n] - cur[(i - w + n) % n];
    }
    cur = next;
  }
  return cur;
}

function makeCourse2(id: Course2Id): Course2 {
  const reverse = id === 'riverside-reverse';
  const n = CIRCUIT2.x.length;
  const order = reverse ? [0, ...Array.from({ length: n - 1 }, (_, i) => n - 1 - i)] : Array.from({ length: n }, (_, i) => i);
  const pick = (a: number[]) => order.map((i) => a[i]);
  const [x, z, y, u, v] = [pick(CIRCUIT2.x), pick(CIRCUIT2.z), pick(CIRCUIT2.y), pick(CIRCUIT2.u), pick(CIRCUIT2.v)];
  const step = CIRCUIT2.step;
  const k = curvature(x, z, step);
  // The start: where the pit straight (the south, v past 108) crosses START2_U
  let start = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (v[i] > 108 && (u[i] - START2_U) * (u[j] - START2_U) <= 0 && u[i] !== u[j]) {
      start = (i + (START2_U - u[i]) / (u[j] - u[i])) * step;
      break;
    }
  }
  // The corners: where the smoothed curvature peaks past a radius of 30, at least 10 apart, numbered from the line
  const ks = smooth(k, 6, 2);
  const peaks: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.abs(ks[i]);
    if (a < 1 / 30) continue;
    let top = true;
    for (let d = -20; d <= 20 && top; d++) if (d && Math.abs(ks[(i + d + n) % n]) > a) top = false;
    if (top && peaks.every((p) => Math.min(Math.abs(p - i), n - Math.abs(p - i)) * step >= 10)) peaks.push(i);
  }
  const L = n * step;
  const turns = peaks
    .map((i) => ({ s: i * step, left: ks[i] > 0 }))
    .sort((a, b) => ((a.s - start + L) % L) - ((b.s - start + L) % L))
    .map((t, i) => ({ n: i + 1, ...t }));
  // The racing line: in to the apex of each corner (to its inside), out wide either side, kept on the track
  const reach = TRACK2_HALF - LINE_MARGIN;
  const lead = Math.round(6 / step);
  const raw = ks.map((_, i) => {
    const here = ks[i];
    const around = (ks[(i - lead + n) % n] + ks[(i + lead) % n]) / 2;
    // (inside is the left of a left turn: negative lateral; the apex pull, less where the corner is opening or closing)
    return -Math.sign(here) * Math.min(1, Math.abs(here) * 12) + 0.6 * Math.sign(around) * Math.min(1, Math.abs(around - here) * 12);
  });
  const line = smooth(raw, Math.round(3 / step), 3).map((o) => Math.max(-reach, Math.min(reach, o * reach)));
  const names: Record<Course2Id, { name: string; blurb: string }> = {
    riverside: { name: 'Riverside Raceway', blurb: 'Winding, a tunnel under the hill, the river alongside' },
    'riverside-reverse': { name: 'Riverside Raceway · reverse', blurb: 'The same circuit, run backwards' },
  };
  return { id, ...names[id], reverse, laps: LAPS2, x, z, y, u, v, L, step, k, start, turns, line };
}
export const COURSES2: Record<Course2Id, Course2> = { riverside: makeCourse2('riverside'), 'riverside-reverse': makeCourse2('riverside-reverse') };

/** The grid: on the pit straight behind the line, two abreast and staggered; slot 0 is pole */
export function gridSlots2(c: Course2): { s: number; lateral: number }[] {
  return Array.from({ length: GRID2 }, (_, i) => ({ s: (c.start - 2 - Math.floor(i / 2) * 2.8 - (i % 2) * 1.3 + c.L) % c.L, lateral: (i % 2 ? -1 : 1) * GRID2_LATERAL }));
}

/** The pit lane's half width, and where it runs straight along the garages (u, v), south of the pit straight past its run-off */
export const PIT2_HALF = 1.3;
export const PIT2_STRAIGHT = { u0: 110, u1: 140, v: 126 } as const;
/**
 * The pit lane, forward: off the pit straight before the line (its west end), south and east along the garages in front of
 * race control, back on after the line (its east end, before the Docks wiggles). Open (not a loop), sampled every STEP2.
 */
export const PIT2_LANE: { u: number[]; v: number[]; x: number[]; z: number[] } = (() => {
  const P: Pt[] = [[99, 117.4], [103, 119.5], [106.5, 124], [111, 126], [126, 126], [139, 126], [145, 123.5], [149.5, 117], [152.5, 109.2]];
  // (a Catmull-Rom through them, the ends held)
  const ext: Pt[] = [P[0], ...P, P[P.length - 1]];
  const dense: Pt[] = [];
  for (let i = 1; i < ext.length - 2; i++) {
    const [p0, p1, p2, p3] = [ext[i - 1], ext[i], ext[i + 1], ext[i + 2]];
    for (let k = 0; k < 30; k++) {
      const t = k / 30;
      const [t2, t3] = [t * t, t * t * t];
      dense.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)) as Pt);
    }
  }
  dense.push(P[P.length - 1]);
  const u = dense.map((p) => p[0]);
  const v = dense.map((p) => p[1]);
  return { u, v, x: u.map((q) => SITE2.x0 + q), z: v.map((q) => SITE2.z0 + q) };
})();

/** How far a point (in the site's frame) is from the circuit's centre line, and the nearest sample */
export function nearestTrack2(u: number, v: number): { d: number; i: number } {
  let best = { d: Infinity, i: 0 };
  for (let i = 0; i < CIRCUIT2.u.length; i++) {
    const d = Math.hypot(CIRCUIT2.u[i] - u, CIRCUIT2.v[i] - v);
    if (d < best.d) best = { d, i };
  }
  return best;
}

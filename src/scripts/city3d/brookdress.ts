/*
 * The brook done up (docs/brook-plan.md, the owner's pick, 2026-12-10): its water (pale shallows along its edges,
 * stones breaking the surface with a riffle behind each, lily pads in the slow stretch below the rec), its banks (reeds
 * and rushes in clumps at the water's edge, pebble beaches on the inside of the bends, willows and alders leaning out
 * over it in the fields and along Lot 9), its crossings (Southfold Lane's bridge given a stone face and a dark arch each
 * side, coping and piers; stepping stones in the fields to the west, with a worn path to them from Church Road's field
 * gate and on along the south bank to the rec), and its life (ducks, a heron, an angler by day, two at the stepping
 * stones, someone walking the bank path).
 *
 * DOM-free, drawing-only but for the solids and the people (brook3d.ts draws it, its own lazy district; the solids are
 * joined and the people added there, on the main thread), tested in tests/brookdress.test.ts. Everything is worked out
 * from the brook's line (`BROOK`), seeded, the same every time, and kept off what's beside it: the roads and their
 * bridge, the rec's footbridge, the allotments, the rec ground, the hedges and Lot 9's fence. Heights are over the flat
 * ground the sites are drawn on (lifted with the land as it rolls), but for the people's, which are the world's
 * (`southLift()` added).
 */
import { BRIDGES, BROOK, BROOK_HALF, BROOK_WALK, CHURCH_ROAD, LOT9_EDGE, REC, SOUTH_STREETS, WATERSIDE, brookDist, type Pt } from './south';
import { FIELD_HEDGES } from './fieldhedges';
import { distTo, inside, lengthOf, pointAlong, seeded, smooth } from './streetfaces';
import { southLift } from './southground';
import type { ParkPerson } from './parklife';
import type { Idle } from './idle';
import type { Box } from './solids';

/* ---------- Levels ---------- */

/** The water's level over the ground it's drawn on (south3d.ts `BROOK_Y`, its banks' too) */
export const WATER = 0.12;
/** What lies on the water: over a centimetre clear of it (the water's long ribbon and a small piece are lifted onto the
 * rolling ground split differently, and part by up to a centimetre: docs/bungalows-plan.md, `LAID`) */
export const ON_WATER = WATER + 0.013;
/** The fields' ground the sites are drawn on, and what's laid on it (a centimetre and more clear, as above) */
export const GROUND = 0.15;
export const ON_GROUND = GROUND + 0.018;
/** The slab the people's feet are on before the land's lift (groundheight.ts `SLAB`) */
const SLAB = 0.15;

/* ---------- The brook's frame ---------- */

/** How long the brook is */
export const BROOK_LEN = lengthOf(BROOK);
/** A point along the brook (`s` from its west end): where it is, the way it runs (`t`) and its left, the north
 * bank's side (`n`) */
export interface Frame {
  p: Pt;
  t: Pt;
  n: Pt;
}
export function frameAt(s: number): Frame {
  const { p, u } = pointAlong(BROOK, Math.max(0, Math.min(BROOK_LEN, s)));
  return { p, t: u, n: [u[1], -u[0]] };
}
/** A point `v` across the brook from its middle (to the north bank's side if positive) and `w` along it */
export const across = (f: Frame, v: number, w = 0): Pt => [f.p[0] + f.n[0] * v + f.t[0] * w, f.p[1] + f.n[1] * v + f.t[1] * w];
/** How far along the brook a point is nearest */
export function sOf(p: Pt): number {
  let best = 0;
  let bd = Infinity;
  for (let s = 0; s <= BROOK_LEN; s += 0.5) {
    const q = frameAt(s).p;
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < bd) [best, bd] = [s, d];
  }
  return best;
}
const face = (from: Pt, to: Pt) => Math.atan2(to[0] - from[0], to[1] - from[1]);

/* ---------- What it keeps off ---------- */

/** The streets near the brook (Southfold Lane over its bridge; Brookside and the village's above its north bank) */
const ROADS = SOUTH_STREETS.filter((s) => s.pts.some((q) => brookDist(q) < 13));
export const offRoads = (p: Pt, m = 0) => ROADS.every((s) => distTo(s.pts, p) > s.half + 3 + m);
/** The rec's footbridge (rec.ts `BRIDGE`: x -240, over the brook to its gate) */
export const REC_BRIDGE: Pt = [-240, 539];
export const offRecBridge = (p: Pt, m = 0) => Math.abs(p[0] - REC_BRIDGE[0]) > 2.4 + m || Math.abs(p[1] - REC_BRIDGE[1]) > 7;
/** The allotments' strip on the north bank (council.ts `ALLOTMENTS`: 3.75 out from the brook's middle and on,
 * between x -352 and -306): kept a little clear of */
export const offAllotments = (f: Frame, v: number) => !(f.p[0] > -356 && f.p[0] < -302 && v > 3.2);
/** The rec ground's land, and Lot 9's fence */
export const offRec = (p: Pt, m = 0) => !inside(REC, p) && distTo(REC, p, true) > m;
export const offFence = (p: Pt, m = 2.5) => distTo(LOT9_EDGE, p, true) > m;
export const offHedges = (p: Pt, m = 1.2) => FIELD_HEDGES.every((h) => distTo(h, p) > m);

/* ---------- The stepping stones and the bank path ---------- */

/** The field gate in the hedge along Church Road's south side nearest the stepping stones (fieldhedges.ts leaves one in
 * each long run): the middle of the gap between two runs */
export const FIELD_GATE: Pt = (() => {
  const roadZ = (x: number) => CHURCH_ROAD.pts.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))[1];
  const runs = FIELD_HEDGES.filter((h) => h.length > 2 && h.every((p) => p[0] < -340 && p[0] > -426 && p[1] > roadZ(p[0]) && p[1] < roadZ(p[0]) + 6));
  const ends = runs.map((h) => [h[0], h[h.length - 1]].sort((a, b) => a[0] - b[0])).sort((a, b) => a[0][0] - b[0][0]);
  let best: Pt = [-386, 471];
  let bd = Infinity;
  for (let i = 1; i < ends.length; i++) {
    const [a, c] = [ends[i - 1][1], ends[i][0]];
    const gap = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const mid: Pt = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    if (gap > 2.4 && gap < 6 && Math.abs(mid[0] + 386) < bd) [best, bd] = [mid, Math.abs(mid[0] + 386)];
  }
  return best;
})();
/** Where along the brook the stepping stones cross: straight down from the gate */
export const STEP_S = sOf(FIELD_GATE);
/** The stones: flat-topped, a stride apart across the water, their tops over it */
export interface Step {
  at: Pt;
  r: number;
  top: number;
}
export const STEPS: Step[] = (() => {
  const r = seeded(4411);
  const f = frameAt(STEP_S);
  return [-1.0, -0.5, 0, 0.5, 1.0].map((v) => ({ at: across(f, v, (r() - 0.5) * 0.18), r: 0.24 + r() * 0.06, top: WATER + 0.08 + r() * 0.03 }));
})();
/** The worn path (its line south.ts's `BROOK_WALK`, so the countryside's trees keep off it): down from the gate to the
 * north bank by the stones, and from the south bank by them along it, east to the rec's west corner */
export const PATH_HALF = 0.45;
export const PATH_N: Pt[] = smooth(BROOK_WALK.north, 1.2);
export const PATH_S: Pt[] = smooth(BROOK_WALK.south, 1.2);
export const offPath = (p: Pt, m = 0) => distTo(PATH_N, p) > PATH_HALF + m && distTo(PATH_S, p) > PATH_HALF + m;
const offSteps = (s: number, m = 3) => Math.abs(s - STEP_S) > m;

/** Clear of everything the brook's dressing keeps off, for a point `v` across at `s` along (`m` more round the roads) */
export function clearAt(s: number, v: number, m = 0): boolean {
  const f = frameAt(s);
  const p = across(f, v);
  return offRoads(p, m) && offRecBridge(p) && offAllotments(f, v) && offRec(p, 0.5) && offFence(p) && offHedges(p);
}

/* ---------- Phase 1: the water ---------- */

/** Stones breaking the surface, a riffle on the water just downstream of each (`t`: the way the water runs) */
export interface Stone {
  at: Pt;
  r: number;
  top: number;
  t: Pt;
}
export const STONES: Stone[] = (() => {
  const r = seeded(2741);
  const out: Stone[] = [];
  for (let s = 5; s < BROOK_LEN - 4; s += 4.5) {
    const [a, v, rad, top] = [r(), (r() - 0.5) * 1.4, 0.13 + r() * 0.17, WATER + 0.04 + r() * 0.07];
    if (a > 0.42 || !offSteps(s, 2.5) || !clearAt(s, v)) continue;
    const f = frameAt(s);
    out.push({ at: across(f, v), r: rad, top, t: f.t });
  }
  return out;
})();
/** Where the bends are, and their inside: the bank on that side is where the water pulls back (`side` 1 north) */
function bendAt(s: number): { side: 1 | -1; turn: number } {
  const [a, c, f] = [frameAt(s - 6).t, frameAt(s + 6).t, frameAt(s)];
  const d: Pt = [c[0] - a[0], c[1] - a[1]];
  const side = d[0] * f.n[0] + d[1] * f.n[1] > 0 ? 1 : -1;
  return { side, turn: Math.hypot(d[0], d[1]) };
}
/** Pebble beaches on the inside of the bends: each an outline on the bank, out from the water's edge */
export interface Beach {
  ring: Pt[];
  side: 1 | -1;
  s: number;
  pebbles: { p: Pt; r: number }[];
}
export const BEACHES: Beach[] = (() => {
  const r = seeded(919);
  const out: Beach[] = [];
  let last = -99;
  for (let s = 8; s < BROOK_LEN - 8; s += 1) {
    const b = bendAt(s);
    if (b.turn < 0.1 || s - last < 20) continue;
    const peak = [s - 3, s - 2, s - 1, s, s + 1, s + 2, s + 3].every((q) => bendAt(q).turn <= b.turn + 1e-9);
    if (!peak) continue;
    const half = 1.8 + r() * 1.2;
    if (![-half, 0, half].every((w) => clearAt(s + w, b.side * 2.4, 0.5)) || !offSteps(s, half + 3)) continue;
    const near: Pt[] = [];
    const far: Pt[] = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      const w = -half + 2 * half * u;
      const bulge = Math.sin(Math.PI * u);
      const f = frameAt(s + w);
      near.push(across(f, b.side * (1.12 - 0.12 * bulge)));
      far.push(across(f, b.side * (1.2 + 1.1 * bulge)));
    }
    const ring = [...near, ...far.reverse()];
    const pebbles: { p: Pt; r: number }[] = [];
    for (let k = 0; k < 14; k++) {
      const f = frameAt(s + (r() - 0.5) * half * 1.6);
      pebbles.push({ p: across(f, b.side * (1.2 + r() * 0.8)), r: 0.04 + r() * 0.06 });
    }
    out.push({ ring, side: b.side, s, pebbles: pebbles.filter((q) => inside(ring, q.p)) });
    last = s;
  }
  return out;
})();
const offBeaches = (s: number, side: number, m = 0) => !BEACHES.some((b) => b.side === side && Math.abs(b.s - s) < 3.2 + m);
/** The pale shallows along each edge of the water, wandering in width: runs of the edge and the line in from it, broken
 * at the bridges, the stepping stones and the beaches */
export interface Shallow {
  edge: Pt[];
  inner: Pt[];
}
export const SHALLOWS: Shallow[] = (() => {
  const out: Shallow[] = [];
  for (const side of [1, -1]) {
    let run: Shallow = { edge: [], inner: [] };
    const flush = () => {
      if (run.edge.length > 2) out.push(run);
      run = { edge: [], inner: [] };
    };
    for (let s = 0; s <= BROOK_LEN; s += 1.5) {
      const f = frameAt(s);
      if (!offRoads(across(f, 0), -1) || !offRecBridge(across(f, 0)) || !offSteps(s, 1.2) || !offBeaches(s, side)) {
        flush();
        continue;
      }
      const w = 0.24 + 0.14 * Math.sin(s * 0.21 + side) + 0.07 * Math.sin(s * 0.57 + 2);
      run.edge.push(across(f, side * 1.17));
      run.inner.push(across(f, side * (1.17 - w)));
    }
    flush();
  }
  return out;
})();
/** Lily pads in the slow stretch below the village: two beds, a few in flower */
export interface Lily {
  at: Pt;
  r: number;
  rot: number;
  flower: boolean;
}
export const LILIES: Lily[] = (() => {
  const r = seeded(613);
  const out: Lily[] = [];
  for (const [x, side] of [[-222, -1], [-188, 1]] as const) {
    let s = sOf([x, 537]);
    while (!clearAt(s, 0, 1)) s += 1;
    for (let k = 0; k < 11; k++) {
      const rad = 0.11 + r() * 0.1;
      const v = side * (0.25 + r() * (0.8 - rad));
      const at = across(frameAt(s + (r() - 0.5) * 4), v);
      if (out.some((l) => Math.hypot(l.at[0] - at[0], l.at[1] - at[1]) < l.r + rad + 0.02)) continue;
      out.push({ at, r: rad, rot: r() * Math.PI * 2, flower: r() < 0.28 });
    }
  }
  return out;
})();

const LILY_S = LILIES.map((l) => sOf(l.at));

/* ---------- Phase 2: the banks ---------- */

/** Reeds and rushes in clumps at the water's edge: each its stems (where, how tall, its lean's way and amount) */
export interface Stem {
  p: Pt;
  h: number;
  yaw: number;
  lean: number;
}
export interface Clump {
  at: Pt;
  side: 1 | -1;
  rush: boolean;
  stems: Stem[];
}
export const CLUMPS: Clump[] = (() => {
  const r = seeded(3301);
  const out: Clump[] = [];
  for (const side of [1, -1] as const)
    for (let s = 3; s < BROOK_LEN - 2; s += 4.2) {
      const f = frameAt(s);
      const village = f.p[0] > -300 && f.p[0] < -150;
      if (r() > (village ? 0.42 : 0.58)) continue;
      const v = side * (1.25 + r() * 0.3);
      if (!clearAt(s, v, 1) || !clearAt(s, side * 1.9, 1) || !offSteps(s, 3.5) || !offBeaches(s, side, 0.5)) continue;
      const at = across(f, v);
      if (!offPath(at, 0.4)) continue;
      const rush = r() < 0.35;
      const n = rush ? 9 + Math.floor(r() * 5) : 6 + Math.floor(r() * 6);
      const stems: Stem[] = [];
      for (let k = 0; k < n; k++) {
        const [a, d] = [r() * Math.PI * 2, Math.sqrt(r()) * (rush ? 0.32 : 0.45)];
        stems.push({
          p: [at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d],
          h: rush ? 0.38 + r() * 0.3 : 0.75 + r() * 0.75,
          yaw: a,
          lean: 0.05 + r() * (rush ? 0.3 : 0.18),
        });
      }
      out.push({ at, side, rush, stems });
    }
  return out;
})();
/** Willows leaning out over the water, and alders: in the fields to the west and along Lot 9, at their spots
 * (south.ts `WATERSIDE`, so the countryside's trees keep off them); never on the allotments, the rec, a hedge, the
 * fence, the path or a road (tested) */
export interface Waterside {
  kind: 'willow' | 'alder';
  at: Pt;
  s: number;
  /** How big, and its lean's way: out over the water (radians from +x towards +z) */
  size: number;
  lean: number;
}
export const TREES: Waterside[] = WATERSIDE.map((at, i) => {
  const r = seeded(7207 + i * 31);
  const s = sOf(at);
  const to = frameAt(s).p;
  return { kind: i % 3 === 1 ? 'alder' : 'willow', at, s, size: 1.1 + r() * 0.35, lean: Math.atan2(to[1] - at[1], to[0] - at[0]) };
});

/* ---------- Phase 3: Southfold Lane's bridge ---------- */

/** Each face of the bridge where the brook goes in and out of the road's bank: the line of the parapet's foot across
 * the brook (`a` to `c`, the road's way along it), and the way out of it (`out`, downstream or upstream) */
export interface BridgeFace {
  a: Pt;
  c: Pt;
  out: Pt;
  /** The middle of the arch (on the brook's line) */
  mid: Pt;
  /** How far back from the face the parapet's outer side is (the stonework fills between, at the road's level) */
  back: number;
}
export const BRIDGE_FACES: BridgeFace[] = BRIDGES.flatMap((br) => {
  const st = SOUTH_STREETS.find((q) => q.id === br.street)!;
  const k = st.pts.findIndex((p) => p[0] === br.at[0] && p[1] === br.at[1]);
  const [a, c] = [st.pts[Math.max(0, k - 3)], st.pts[Math.min(st.pts.length - 1, k + 3)]];
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
  const u: Pt = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
  // (where south3d.ts `offBridges()` stops the water: within the road's half and half a metre of its line, near the
  // bridge; the face stands at the last of the water each side, so its arch is over the water, not in the bank)
  const under = (p: Pt) => Math.hypot(p[0] - br.at[0], p[1] - br.at[1]) < 12 && distTo(st.pts, p) < st.half + 0.5;
  const at = BROOK.findIndex((p) => under(p));
  let last = at;
  while (last + 1 < BROOK.length && under(BROOK[last + 1])) last++;
  return [
    [at - 1, -1],
    [last + 1, 1],
  ].map(([i, dir]): BridgeFace => {
    const mid = BROOK[i];
    const on = BROOK[i - dir];
    const d = Math.hypot(mid[0] - on[0], mid[1] - on[1]) || 1;
    // (the way out of the face: along the brook, away from the road)
    const out: Pt = [(mid[0] - on[0]) / d, (mid[1] - on[1]) / d];
    const half = BROOK_HALF + 1.4;
    const back = Math.max(0.3, distTo(st.pts, mid) - (st.half + 0.45 + 0.15) - 0.005);
    return { a: [mid[0] - u[0] * half, mid[1] - u[1] * half], c: [mid[0] + u[0] * half, mid[1] + u[1] * half], out, mid, back };
  });
});

/** A pier at each end of each parapet (south3d.ts's: along the road three points either side of where it crosses, out
 * from its middle by its half and 0.45) */
export const BRIDGE_PIERS: Pt[] = BRIDGES.flatMap((br) => {
  const st = SOUTH_STREETS.find((q) => q.id === br.street)!;
  const k = st.pts.findIndex((p) => p[0] === br.at[0] && p[1] === br.at[1]);
  const [a, c] = [st.pts[Math.max(0, k - 3)], st.pts[Math.min(st.pts.length - 1, k + 3)]];
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
  const [nx, nz] = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
  const off = st.half + 0.45;
  return [-1, 1].flatMap((side) => [a, c].map((q): Pt => [q[0] + nx * off * side, q[1] + nz * off * side]));
});
export const PIER = { half: 0.24, h: 0.94 };

/* ---------- Phase 4: life ---------- */

/** Ducks on the water in small groups (still: motion is optional), and a heron in the shallows */
export interface Duck {
  at: Pt;
  yaw: number;
  drake: boolean;
}
export const DUCKS: Duck[] = (() => {
  const r = seeded(5150);
  const out: Duck[] = [];
  for (const x of [-405, -268, -176]) {
    let s = sOf(BROOK.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b)));
    while (!clearAt(s, 0, 1) || LILY_S.some((q) => Math.abs(q - s) < 3)) s += 1;
    const n = 3 + Math.floor(r() * 2);
    const f = frameAt(s);
    // (facing upstream, into the water, with a turn each)
    const up = Math.atan2(-f.t[0], -f.t[1]);
    for (let k = 0; k < n; k++) {
      const at = across(f, (r() - 0.5) * 1.1, (k - n / 2) * 0.55 + (r() - 0.5) * 0.3);
      if (STONES.some((q) => Math.hypot(q.at[0] - at[0], q.at[1] - at[1]) < q.r + 0.3)) continue;
      out.push({ at, yaw: up + (r() - 0.5) * 1.2, drake: r() < 0.45 });
    }
  }
  return out;
})();
export const HERON: { at: Pt; yaw: number } = (() => {
  // (on the first beach in the fields to the west, at the water's edge, looking into the water)
  const b = BEACHES.find((q) => frameAt(q.s).p[0] < -300) ?? BEACHES[0];
  const f = frameAt(b.s);
  const at = across(f, b.side * 0.95);
  return { at, yaw: face(at, across(f, 0)) };
})();

/** Where the people's feet are (the world's: the land's lift added) */
const footY = (p: Pt) => SLAB + southLift(p[0], p[1]);
const byDay = (h: number) => h >= 8 && h < 20;
/** The angler: on the south bank in the fields, well along from the stepping stones, his rod out over the water */
export const ANGLER = (() => {
  let s = STEP_S + 22;
  while (!clearAt(s, -2.1) || !offBeaches(s, -1, 1) || CLUMPS.some((c) => Math.hypot(c.at[0] - frameAt(s).p[0], c.at[1] - frameAt(s).p[1]) < 2.6)) s += 1;
  const f = frameAt(s);
  const at = across(f, -2.1);
  return { at, s, yaw: face(at, across(f, 0)), bucket: across(f, -2.3, 0.7) };
})();
export const BROOK_IDLE: Idle[] = [
  { x: ANGLER.at[0], z: ANGLER.at[1], ry: ANGLER.yaw, act: 'fish' as const, when: byDay },
  // (two at the stepping stones' north end, by the water, one looking across, one turned to them)
  ...(() => {
    const f = frameAt(STEP_S);
    const [a, b] = [across(f, 2.3, -0.8), across(f, 2.5, 0.5)];
    return [
      { x: a[0], z: a[1], ry: face(a, across(f, 0, -0.4)), act: 'chat' as const, when: byDay },
      { x: b[0], z: b[1], ry: face(b, a), act: 'chat' as const, when: byDay },
    ];
  })(),
].map((p) => ({ ...p, y: footY([p.x, p.z]) }));

/** The bank path's walker: along the south path and back, a pause at each end (phones go without) */
const PATH_LEN = lengthOf(PATH_S);
const PACE = 0.45;
export const BROOK_MOVERS: ParkPerson[] = [
  {
    id: 'brook-walker',
    trim: true,
    at(t, out) {
      const [s0, s1] = [1.5, PATH_LEN - 1.5];
      const leg = (s1 - s0) / PACE;
      const pause = 8;
      const k = t % (2 * (leg + pause));
      const back = k >= leg + pause;
      const q = back ? k - leg - pause : k;
      const d = back ? s1 - Math.min(q, leg) * PACE : s0 + Math.min(q, leg) * PACE;
      const { p, u } = pointAlong(PATH_S, d);
      const still = q >= leg;
      out.x = p[0];
      out.z = p[1];
      out.ry = back ? Math.atan2(-u[0], -u[1]) : Math.atan2(u[0], u[1]);
      out.y = footY(p);
      out.clip = still ? 'look' : 'walk';
      out.speed = still ? 0 : PACE;
      return out;
    },
  },
];

/* ---------- Solids (on the ground: lifted with it, solids.ts) ---------- */

export const BROOK_DRESS_SOLIDS: Box[] = TREES.map((t): Box => [t.at[0] - 0.22, t.at[1] - 0.22, t.at[0] + 0.22, t.at[1] + 0.22, 2.2]);

/* ---------- The sites ---------- */

/** Everything filed by the stretch of brook it's on (a site each, about 30 along): what brook3d.ts draws in each */
export const STRETCH = 30;
export const stretchOf = (s: number) => Math.max(0, Math.min(Math.floor(BROOK_LEN / STRETCH), Math.floor(s / STRETCH)));

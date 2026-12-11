/*
 * Riverside Raceway's trackside furniture as data (docs/kart-harbour-plan.md, Phases 4d and 5): the catch fencing
 * along the riverside straight, the marshal posts round the lap, each placed only where it's clear of the run-off and
 * its barriers, the rest of the lap, the pit lane, everything built (kartvenue2.ts `FIXTURES2`), sloping ground and
 * what was placed before it. DOM-free, tested in tests/kartside2.test.ts; drawn by kartgrounds2-3d.ts.
 */
import { CLEAR2, PIT2_HALF, PIT2_LANE, SITE2, nearestTrack2, type Pt } from './kartcircuit2';
import { RIVER_COURSES } from './kartcourse2';
import { F, frame, locate, type Line } from './kartpark';
import type { Course } from './kartcircuit';
import { kart2Ground } from './kartpark2';
import { FIXTURES2, GATE_GAP2, VENUE2_SOLIDS } from './kartvenue2';

/** Something standing trackside, as a circle round its middle (world) */
export interface Stand2 {
  x: number;
  z: number;
  r: number;
}
/** How far out the barriers stand from the centre line, the catch fencing, and a marshal post's booth's middle */
export const BARRIER2_OUT = CLEAR2 + 0.3;
export const CATCH2_OUT = CLEAR2 + 1.2;
export const MARSHAL2_OUT = BARRIER2_OUT + 1.1;
/** A marshal post's booth (square) */
export const BOOTH2 = 1.3;
const BOOTH_R = (BOOTH2 / 2) * Math.SQRT2;

/** The forward course (the one surface) */
const C: Line = RIVER_COURSES.riverside;
const N = C.x.length;
/** Whether another stretch of the lap (more than `apart` along from sample `i`) comes within `r` of a point */
export function otherNear2(x: number, z: number, r: number, i: number, apart = 30) {
  for (let j = 0; j < N; j++) {
    const d = Math.abs(j - i);
    if (Math.min(d, N - d) * C.step > apart && (C.x[j] - x) ** 2 + (C.z[j] - z) ** 2 <= r * r) return true;
  }
  return false;
}
/** How far a point is from the pit lane's middle */
export function pitDistance2(x: number, z: number) {
  let best = Infinity;
  for (let k = 0; k < PIT2_LANE.x.length; k++) best = Math.min(best, Math.hypot(PIT2_LANE.x[k] - x, PIT2_LANE.z[k] - z));
  return best;
}
/** The nearest a point comes to a segment */
export function segDist2(p: Pt, a: Pt, b: Pt) {
  const [vx, vz] = [b[0] - a[0], b[1] - a[1]];
  const l2 = vx * vx + vz * vz;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2)) : 0;
  return Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vz * t);
}

/**
 * The catch fencing: runs of posts along the riverside straight's north side (the river's, where the grandstand
 * stands behind it), a post every three tiles, clear of the rest of the lap
 */
export const CATCH2: Pt[][] = (() => {
  const runs: Pt[][] = [];
  let cur: Pt[] = [];
  let prevI = -100;
  for (let i = 0; i < N; i += 6) {
    const ok = C.z[i] - SITE2.z0 < 32 && Math.abs(C.k[i]) < 1 / 40 && !(C.flags[i] & F.tunnel);
    // (the side towards the river: north)
    const s = -C.tx[i] * 1 < 0 ? 1 : -1;
    const p: Pt = [C.x[i] + C.tz[i] * s * CATCH2_OUT, C.z[i] - C.tx[i] * s * CATCH2_OUT];
    if (!ok || p[1] > C.z[i] || p[1] < SITE2.z0 + 0.6 || otherNear2(p[0], p[1], CLEAR2 + 0.6, i)) {
      if (cur.length > 1) runs.push(cur);
      cur = [];
      continue;
    }
    if (i - prevI > 6 && cur.length) {
      if (cur.length > 1) runs.push(cur);
      cur = [];
    }
    cur.push(p);
    prevI = i;
  }
  if (cur.length > 1) runs.push(cur);
  return runs;
})();

/** The banners hung along the catch fencing's foot, facing the track: every other bay between its posts (world, a bay's two posts) */
export const CATCH_BANNERS2: [Pt, Pt][] = CATCH2.flatMap((run) => run.slice(1).map((p, k): [Pt, Pt] => [run[k], p]).filter((_, k) => k % 2 === 0));

const placed: Stand2[] = [];

/**
 * Is a circle `r` round a point clear of the lap and its barriers (`d`: how deep the thing is across the track), the
 * pit lane, the catch fencing, everything built, sloping ground and what's been placed so far
 */
export function clear2(x: number, z: number, r: number, others: readonly Stand2[] = placed, d = r, slope = 0.12) {
  if (x - r < SITE2.x0 + 0.8 || x + r > SITE2.x1 - 0.8 || z - r < SITE2.z0 + 0.8 || z + r > SITE2.z1 - 0.8) return false;
  const [u, v] = [x - SITE2.x0, z - SITE2.z0];
  if (nearestTrack2(u, v).d < BARRIER2_OUT + 0.15 + d) return false;
  if (pitDistance2(x, z) < PIT2_HALF + r + 0.4) return false;
  for (const run of CATCH2) for (let k = 1; k < run.length; k++) if (segDist2([x, z], run[k - 1], run[k]) < r + 0.25) return false;
  for (const f of FIXTURES2) if (u > f.u0 - r - 0.4 && u < f.u1 + r + 0.4 && v > f.v0 - r - 0.4 && v < f.v1 + r + 0.4) return false;
  const y = kart2Ground(u, v);
  for (const [du, dv] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (Math.abs(kart2Ground(u + du, v + dv) - y) > slope) return false;
  for (const s of others) if (Math.hypot(s.x - x, s.z - z) < s.r + r + 0.15) return false;
  return true;
}

/** A marshal post: its booth's middle, its ground, its facing (ry turns its front, +x, along the track), the track's side it's on, where it is round the lap */
export interface Marshal2 extends Stand2 {
  y: number;
  ry: number;
  side: number;
  s: number;
  /** On the hill's side: it stands on a level pad built out of the slope (y is the pad's top) */
  pad: boolean;
  /** Left out on phones */
  trim: boolean;
}
/** The ground a booth's pad needs: the highest under its corners and its middle */
const padTop = (u: number, v: number) => Math.max(kart2Ground(u, v), ...[-1, 1].flatMap((a) => [-1, 1].map((c) => kart2Ground(u + (a * BOOTH2) / 2, v + (c * BOOTH2) / 2))));
/**
 * Marshal posts about every 45 tiles round the outside of the lap (every other on phones), past the barriers; on the
 * hill, where there's no level ground beside the road, on a pad built out of its side
 */
export const MARSHALS2: Marshal2[] = (() => {
  const out: Marshal2[] = [];
  let k = 0;
  for (let s = 20; s < C.L - 10; s += 45, k++) {
    // The spot on the outside there, or a little along, further out, or on the inside where the outside's taken
    const tries: [number, number, number][] = [0, 4, -4, 8, -8, 12, -12].flatMap((ahead) => [1, -1].flatMap((flip) => [0, 0.8, 1.6].map((more): [number, number, number] => [ahead, flip, more])));
    const put = (pad: boolean) =>
      tries.some(([ahead, flip, more]) => {
        const f = frame(C, s + ahead);
        if (f.flags & F.tunnel) return false;
        const side = (Math.abs(f.k) > 0.01 ? -Math.sign(f.k) : 1) * flip;
        const x = f.x + f.nx * (MARSHAL2_OUT + more) * side;
        const z = f.z + f.nz * (MARSHAL2_OUT + more) * side;
        if (!clear2(x, z, BOOTH_R, placed, BOOTH2 / 2, pad ? Infinity : 0.12)) return false;
        // (not beside another stretch's post, where two runs of the lap pass close)
        if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 12)) return false;
        const [u, v] = [x - SITE2.x0, z - SITE2.z0];
        const m: Marshal2 = { x, z, r: BOOTH_R, y: pad ? padTop(u, v) : kart2Ground(u, v), ry: Math.atan2(-f.tz, f.tx), side, s: s + ahead, pad, trim: k % 2 === 1 };
        out.push(m);
        placed.push(m);
        return true;
      });
    if (!put(false)) put(true);
  }
  return out;
})();
/** Each post's place round a course as raced (the reverse runs the same surface the other way) */
export const marshalS2 = (c: Course): number[] => MARSHALS2.map((m) => (c.reverse ? locate(c, m.x, m.z, null, MARSHAL2_OUT + 6).s : m.s));

/* ---------- Night racing and the course's guidance (Phase 5) ---------- */

/** A floodlight mast: how tall to its head's foot, the head's height, its plinth's half (the old roof's cap, 12.5, clears its top wherever it stands) */
export const FLOOD2 = { h: 8.6, head: 1.2, half: 0.4 } as const;
/** A mast: its foot's middle and ground, its head turned at the track (ry), left out on phones (`trim`) */
export interface Flood2 extends Stand2 {
  y: number;
  ry: number;
  /** Where round the lap it stands */
  s: number;
  trim: boolean;
}
/**
 * Floodlight masts round the whole lap, about every 50 tiles on the outside past the marshal posts (every other on
 * phones), between the posts; on the hill they stand on its slope (the plinth is sunk in it); none over the tunnel
 */
export const FLOODS2: Flood2[] = (() => {
  const out: Flood2[] = [];
  const r = FLOOD2.half * Math.SQRT2;
  let k = 0;
  for (let s = 42; s < C.L - 5; s += 50, k++) {
    const tries: [number, number, number][] = [0, 5, -5, 10, -10, 15, -15].flatMap((ahead) => [1, -1].flatMap((flip) => [0.6, 1.6, 2.8].map((more): [number, number, number] => [ahead, flip, more])));
    const put = (slope: number) =>
      tries.some(([ahead, flip, more]) => {
        const f = frame(C, s + ahead);
        if (f.flags & F.tunnel) return false;
        const side = (Math.abs(f.k) > 0.01 ? -Math.sign(f.k) : 1) * flip;
        const x = f.x + f.nx * (MARSHAL2_OUT + more) * side;
        const z = f.z + f.nz * (MARSHAL2_OUT + more) * side;
        if (!clear2(x, z, r, placed, FLOOD2.half, slope)) return false;
        if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 18)) return false;
        const m: Flood2 = { x, z, r, y: kart2Ground(x - SITE2.x0, z - SITE2.z0), ry: Math.atan2(-f.nx * side, -f.nz * side), s: s + ahead, trim: k % 2 === 1 };
        out.push(m);
        placed.push(m);
        return true;
      });
    if (!put(0.12)) put(Infinity);
  }
  return out;
})();
/** The masts as solids (world boxes: x0, z0, x1, z1, top), for solids.ts through index.ts */
export const SIDE2_SOLIDS: [number, number, number, number, number][] = FLOODS2.map((f) => [f.x - FLOOD2.half, f.z - FLOOD2.half, f.x + FLOOD2.half, f.z + FLOOD2.half, f.y + FLOOD2.h]);

/** A bend of a course: where it runs (s), its apex, which way it turns (left positive) and whether it's hard */
export interface Corner2 {
  s0: number;
  s1: number;
  apex: number;
  dir: number;
  hard: boolean;
}
/** A course's bends as raced: each run of it turning one way (|k| over a threshold), the tightest point its apex */
export function corners2(cc: Course): Corner2[] {
  const n = cc.x.length;
  const corners: Corner2[] = [];
  let cur: { s0: number; s1: number; apex: number; dir: number; peak: number } | null = null;
  for (let k = 0; k <= n; k++) {
    const s = (k % n) * cc.step;
    const kk = cc.k[k % n];
    const dir = Math.abs(kk) > 0.045 ? Math.sign(kk) : 0;
    if (cur && (dir !== cur.dir || k === n)) {
      if (cur.s1 - cur.s0 > 3) corners.push({ s0: cur.s0, s1: cur.s1, apex: cur.apex, dir: cur.dir, hard: cur.peak > 0.1 });
      cur = null;
    }
    if (dir && !cur) cur = { s0: s, s1: s, apex: s, dir, peak: Math.abs(kk) };
    if (cur) {
      cur.s1 = s;
      if (Math.abs(kk) > cur.peak) {
        cur.peak = Math.abs(kk);
        cur.apex = s;
      }
    }
  }
  return corners;
}

/**
 * A board of a way round: a chevron board on the outside of a bend, its arrows pointing the way the karts go, or a
 * braking marker counting down to a hard one (`n`: 3, 2, 1). Its middle and ground, the track's tangent and left
 * normal there as raced, the side of the track it stands on (left positive)
 */
export interface Board2 extends Stand2 {
  kind: 'chevron' | 'marker';
  y: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  n: number;
  side: number;
}
/** How far out a board stands, and its half width along the track (a chevron board's; a marker's is narrower) */
export const BOARD2_OUT = BARRIER2_OUT + 0.7;
const boardsOf = (cc: Course): Board2[] => {
  const out: Board2[] = [];
  const mine: Stand2[] = [...placed];
  const put = (kind: Board2['kind'], s: number, side: number, n: number, r: number) =>
    [0, 1.5, -1.5, 3, -3].some((ahead) =>
      [0, 0.7].some((more) => {
        const f = frame(cc, s + ahead);
        if (f.flags & F.tunnel) return false;
        const x = f.x + f.nx * (BOARD2_OUT + more) * side;
        const z = f.z + f.nz * (BOARD2_OUT + more) * side;
        // (thin across the track; it may stand on the hill's slope, on its posts)
        if (!clear2(x, z, r, mine, 0.15, 0.6)) return false;
        const bd: Board2 = { kind, x, z, r, y: kart2Ground(x - SITE2.x0, z - SITE2.z0), tx: f.tx, tz: f.tz, nx: f.nx, nz: f.nz, n, side };
        out.push(bd);
        mine.push(bd);
        return true;
      }),
    );
  const kAt = (s: number) => Math.abs(frame(cc, s).k);
  for (const c of corners2(cc)) {
    // The chevron board past the apex on the outside, where the eye goes on the way in; a second on a long hard bend
    put('chevron', c.apex + 1, -c.dir, 0, 0.7);
    if (c.hard && c.s1 - c.s0 > 14) put('chevron', c.apex + 6, -c.dir, 0, 0.7);
    // The braking markers, 3-2-1, down a straight run in to a hard bend, on the outside
    if (c.hard && [8, 16, 24, 30].every((back) => kAt(c.s0 - back) < 0.055))
      for (const n of [3, 2, 1]) if (!put('marker', c.s0 - n * 8, -c.dir, n, 0.4)) put('marker', c.s0 - n * 8, c.dir, n, 0.4);
  }
  return out;
};
/** Each way round's boards */
export const BOARDS2: Record<'riverside' | 'riverside-reverse', Board2[]> = { riverside: boardsOf(RIVER_COURSES.riverside), 'riverside-reverse': boardsOf(RIVER_COURSES['riverside-reverse']) };

/**
 * The light show before a night race: over the countdown the masts come on one after another round the lap from the
 * line, then all flash together as the lights go out. `t` runs 0 (the countdown's start) to 1 (go); each mast's
 * brightness 0 to 1 by its place round the lap (`share`, 0 to 1). Under reduced motion they're simply on.
 */
export function lightShow(t: number, share: number, reduced: boolean): number {
  if (reduced || t >= 1) return 1;
  if (t < 0) return 0;
  const chase = 0.7;
  if (t < chase) return t / chase >= share ? 1 : 0;
  // (two blinks together, on at the end)
  const u = (t - chase) / (1 - chase);
  return u < 0.25 || (u >= 0.5 && u < 0.75) ? 0.15 : 1;
}
/** Each mast's place round the lap as a share of it, for the light show (in FLOODS2's order) */
export const FLOOD_SHARE2: number[] = FLOODS2.map((f) => (((f.s % C.L) + C.L) % C.L) / C.L);

/**
 * The venue's lamps (x, z, ry, the ground; world.ts `addLamp()`: the arm reaches along cos ry, -sin ry): along the
 * track side of the apron, the paddock and race control's yard, their arms over the paving, and round the plaza;
 * clear of everything solid, the gate's way in, the track's barriers and the pit lane
 */
export const LAMPS2: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  const cands: [number, number, number][] = [];
  for (let u = 6; u < 172; u += 16) cands.push([u, 131.7, -Math.PI / 2]);
  for (let u = 54; u < 100; u += 14) cands.push([u, 11.9, Math.PI / 2]);
  for (const v of [19, 31]) cands.push([56.6, v, 0], [83.4, v, Math.PI]);
  for (const [u, v, ry] of cands) {
    const [x, z] = [SITE2.x0 + u, SITE2.z0 + v];
    if (u > GATE_GAP2[0] - 1.5 && u < GATE_GAP2[1] + 1.5) continue;
    if (kart2Ground(u, v) !== 0) continue;
    if (nearestTrack2(u, v).d < BARRIER2_OUT + 0.6 || pitDistance2(x, z) < PIT2_HALF + 0.8) continue;
    if (VENUE2_SOLIDS.some(([x0, z0, x1, z1]) => x > x0 - 0.6 && x < x1 + 0.6 && z > z0 - 0.6 && z < z1 + 0.6)) continue;
    if (placed.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.6)) continue;
    out.push([x, z, ry, 0.03]);
  }
  return out;
})();

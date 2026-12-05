/*
 * The Brook & Lantern dressed (docs/pub-plan.md, the owner's ask, 2026-12-05): its front's windows and door, the glow
 * inside them, its side and back (doors, windows, chimneys, the cellar's hatch and barrels), and the beer garden on the
 * open ground beside it (between it and Bell Street) and behind it (up to Yew Walk): walled, a gated passage down its
 * side from the High Road straight through to a gate on Yew Walk, a paved terrace, grass, picnic tables, parasols,
 * festoon lights. DOM-free, drawing-only but for the solids (highroad3d.ts draws it, in the village's lazy chunk; the
 * solids are joined there on the main thread), tested in tests/pubdress.test.ts.
 *
 * Positions are in the pub's own frame (as highroaddress.ts: x along its front from its middle, its Bell Street end +;
 * v out of its front, the garden behind it negative); `at(PUB, x, v)` is the point in the world. The pub is 10.5 along
 * (its walls at x ±5.25) and 9 deep (its back wall at v -9); a Degen is about 0.86 tall.
 */
import { SHOPS, type Shop } from './highroad';
import { GROUND, at, boxOf, chain } from './highroaddress';
import type { Box } from './solids';

type Pt = [number, number];

/** The pub (there's one) */
export const PUB: Shop = SHOPS.find((s) => s.id === 'brook')!;
const W = PUB.w / 2;
const D = PUB.d;

/* ---------- Its front (heights over its base; its floor's fascia from 1.1) ---------- */

export const PUB_FRONT = {
  /** How far its windows and door are set back behind its painted front */
  recess: 0.3,
  /** Its windows' middles along its front, their width, their sill and head, the etched lower half's top */
  windows: [-3.9, -1.85, 1.85, 3.9],
  winW: 1.2,
  winY: [0.36, 1.02] as [number, number],
  etch: 0.62,
  /** What's seen through each window's upper panes (docs/pub-plan.md Phase 4): drinkers at the ends, the bar between */
  inside: ['drinkers', 'bar', 'bar', 'drinkers'] as const,
  /** Its door's middle, the opening's half width, the leaf's height, the fanlight's top, how far the leaf is in */
  door: 0,
  doorHalf: 0.36,
  doorH: 0.98,
  fanTop: 1.08,
  doorIn: 0.22,
} as const;

/* ---------- Its side and back ---------- */

/** The side door on the passage (its middle along the side wall: v), the back door on the terrace (x) */
export const SIDE_DOOR = { v: -4.5, half: 0.28 };
export const BACK_DOOR = { x: 0, half: 0.3 };
/** The windows down its Bell Street side (v), on the ground floor and the floor over; along its back (x) */
export const SIDE_WINDOWS = { ground: [-2.0, -6.9], upper: [-2.0, -4.5, -6.9] };
export const BACK_WINDOWS = [-3.6, -1.8, 1.8, 3.6];
/** The chimney stacks on its side walls, at the middle of its depth */
export const CHIMNEYS: Pt[] = [
  [-W + 0.25, -D / 2],
  [W - 0.25, -D / 2],
];

/* ---------- The beer garden and its passage ---------- */

/** The yard (docs/pub-plan.md Phase 2): its walls' lines (the High Road's at v `front`, Bell Street's at x `side`, Yew
 * Walk's at v `back`, the west's at x `west` behind the pub), the passage's line (x, its gates' half width, the paving's
 * half width), the walls' height, the gate piers', the terrace's depth behind the pub (v from, to) */
export const YARD = {
  front: -0.08,
  side: 9.3,
  back: -15.1,
  west: -5.6,
  passage: 6.6,
  gate: 0.5,
  paving: 0.85,
  wall: 0.42,
  pier: 0.56,
  terrace: [-9.2, -11.4] as [number, number],
  /** The hedge inside Bell Street's wall along the side yard (v from, to), its depth */
  hedge: [-0.6, -8.8] as [number, number],
  hedgeDepth: 0.4,
} as const;

/** A picnic table: its middle, which way its length runs ('x' along the pub, 'v' out of it), a parasol over it */
export interface Table {
  x: number;
  v: number;
  run: 'x' | 'v';
  parasol: boolean;
}
/** A table's size: its length, its depth over both benches, the table top's height, the benches' */
export const TABLE = { len: 0.9, depth: 0.75, top: 0.37, bench: 0.22 };
export const TABLES: Table[] = [
  // (on the terrace, the back door's way kept clear)
  { x: -3.7, v: -10.3, run: 'x', parasol: true },
  { x: -1.85, v: -10.3, run: 'x', parasol: false },
  { x: 1.85, v: -10.3, run: 'x', parasol: false },
  { x: 3.75, v: -10.3, run: 'x', parasol: true },
  // (on the grass)
  { x: -3.0, v: -13.4, run: 'x', parasol: false },
  { x: 0.0, v: -13.4, run: 'x', parasol: false },
  { x: 3.0, v: -13.4, run: 'x', parasol: false },
  // (in the side yard, across from the passage)
  { x: 8.0, v: -3.0, run: 'v', parasol: false },
  { x: 8.0, v: -6.2, run: 'v', parasol: false },
];
/** A table's footprint along x and v */
export const tableSize = (t: Table): [number, number] => (t.run === 'x' ? [TABLE.len, TABLE.depth] : [TABLE.depth, TABLE.len]);
/** The parasols' height, their canopy's reach */
export const PARASOL = { h: 1.15, r: 0.55 };

/** The cellar's hatch in the passage (flush: walked over), the barrels against the side wall, the planters by the back
 * door, the bin by the back gate (x, v) */
export const HATCH = { x: [5.45, 6.15] as [number, number], v: [-1.0, -1.8] as [number, number] };
export const BARRELS: Pt[] = [
  [5.67, -7.45],
  [5.67, -7.95],
  [5.67, -8.45],
];
export const BARREL = { r: 0.17, h: 0.3 };
export const PLANTERS: Pt[] = [
  [-0.75, -9.4],
  [0.75, -9.4],
];
export const BIN: Pt = [8.55, -14.6];

/** The yard's wall runs (x, v): the High Road's either side of its gate, Bell Street's, Yew Walk's either side of its
 * gate, the west's from the pub's back */
export function yardWalls(): [Pt, Pt][] {
  const { front, side, back, west, passage: g, gate } = YARD;
  return [
    [[W + 0.06, front], [g - gate, front]],
    [[g + gate, front], [side, front]],
    [[side, front], [side, back]],
    [[side, back], [g + gate, back]],
    [[g - gate, back], [west, back]],
    [[west, back], [west, -D - 0.06]],
  ];
}
/** The gates' piers (x, v): either side of each gate */
export const PIERS: Pt[] = [YARD.front, YARD.back].flatMap((v) => [-1, 1].map((k): Pt => [YARD.passage + k * (YARD.gate + 0.07), v]));

/* ---------- The festoons (docs/pub-plan.md Phase 5) ---------- */

/** A festoon's run: from a hook on the pub's wall (x, v, its height over the ground) to a post (the same), its sag */
export interface Run {
  a: [number, number, number];
  c: [number, number, number];
  sag: number;
}
/** The posts (x, v) and their height */
export const POST_H = 1.55;
const HOOK_H = 1.6;
export const POSTS: Pt[] = [
  [-5.35, -14.85],
  [-1.9, -14.85],
  [1.6, -14.85],
  [5.05, -14.85],
  [9.05, -2.4],
  [9.05, -7.2],
];
const BACK_HOOKS: Pt[] = [
  [-4.3, -D - 0.02],
  [-0.9, -D - 0.02],
  [2.5, -D - 0.02],
  [4.9, -D - 0.02],
];
const SIDE_HOOKS: Pt[] = [
  [W + 0.02, -2.4],
  [W + 0.02, -7.2],
];
const hook = (p: Pt): [number, number, number] => [p[0], p[1], HOOK_H];
const post = (p: Pt): [number, number, number] => [p[0], p[1], POST_H];
/** The runs: over the garden from the back wall's hooks to the posts at the far wall, zigzagging; over the side yard
 * from the side wall's hooks across the passage to the posts on Bell Street's wall */
export const FESTOONS: Run[] = [
  ...BACK_HOOKS.map((h, i): Run => ({ a: hook(h), c: post(POSTS[i]), sag: 0.28 })),
  ...BACK_HOOKS.slice(0, 3).map((h, i): Run => ({ a: hook(h), c: post(POSTS[i + 1]), sag: 0.3 })),
  ...SIDE_HOOKS.map((h, i): Run => ({ a: hook(h), c: post(POSTS[4 + i]), sag: 0.22 })),
];
/** A point along a run (t 0 at its hook, 1 at its post): x, v and its height over the ground, sagging between */
export function along(r: Run, t: number): [number, number, number] {
  const l = (k: 0 | 1 | 2) => r.a[k] + (r.c[k] - r.a[k]) * t;
  return [l(0), l(1), l(2) - r.sag * 4 * t * (1 - t)];
}
/** Its bulbs: one every `step` along it */
export function bulbs(r: Run, step = 0.42): [number, number, number][] {
  const n = Math.max(2, Math.round(Math.hypot(r.c[0] - r.a[0], r.c[1] - r.a[1]) / step));
  return Array.from({ length: n - 1 }, (_, i) => along(r, (i + 1) / n));
}

/* ---------- The solids ---------- */

/** The yard's solids: its walls (the gates open), piers, the hedge, tables, posts, barrels, planters, the bin (on the
 * ground, joined on the main thread as the village's chunk loads: highroad3d.ts) */
export const PUB_SOLIDS: Box[] = [
  ...yardWalls().flatMap(([a, c]) => chain(PUB, a, c, GROUND + YARD.wall)),
  ...PIERS.flatMap(([x, v]) => boxOf(PUB, x, v, 0.14, 0.14, YARD.pier)),
  ...boxOf(PUB, YARD.side - 0.06 - YARD.hedgeDepth / 2, (YARD.hedge[0] + YARD.hedge[1]) / 2, YARD.hedgeDepth, YARD.hedge[0] - YARD.hedge[1], 0.6),
  ...TABLES.flatMap((t) => {
    const [a, o] = tableSize(t);
    return boxOf(PUB, t.x, t.v, a, o, TABLE.top);
  }),
  ...POSTS.flatMap(([x, v]) => boxOf(PUB, x, v, 0.1, 0.1, POST_H)),
  ...BARRELS.flatMap(([x, v]) => boxOf(PUB, x, v, BARREL.r * 2, BARREL.r * 2, BARREL.h)),
  ...PLANTERS.flatMap(([x, v]) => boxOf(PUB, x, v, 0.6, 0.32, 0.32)),
  ...boxOf(PUB, BIN[0], BIN[1], 0.26, 0.26, 0.45),
];

/** The yard's outline (x, v), the pub's back and side its edge where it meets it */
export const YARD_RING: Pt[] = [
  [W, YARD.front],
  [YARD.side, YARD.front],
  [YARD.side, YARD.back],
  [YARD.west, YARD.back],
  [YARD.west, -D],
  [W, -D],
];
/** A point of the pub's frame in the world */
export const pubAt = (x: number, v: number): Pt => at(PUB, x, v);

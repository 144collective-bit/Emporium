/*
 * The Brook & Lantern dressed (docs/pub-plan.md, the owner's ask, 2026-12-05): its front's windows and door, the glow
 * inside them, its side and back (doors, windows, chimneys, the cellar's hatch and barrels), and the beer garden on the
 * open ground beside it (between it and Bell Street) and behind it (up to Yew Walk), either side of the terrace's end
 * house: walled, a gated passage down its side from the High Road out to a gate on Bell Street, the garden behind with
 * its own gate on Yew Walk, a paved terrace, grass, picnic tables, parasols, festoon lights. DOM-free, drawing-only but for the solids (highroad3d.ts draws it, in the village's lazy chunk; the
 * solids are joined there on the main thread), tested in tests/pubdress.test.ts.
 *
 * Positions are in the pub's own frame (as highroaddress.ts: x along its front from its middle, its Bell Street end +;
 * v out of its front, the garden behind it negative); `at(PUB, x, v)` is the point in the world. The pub is 10.5 along
 * (its walls at x ±5.25) and 9 deep (its back wall at v -9); a Degen is about 0.86 tall.
 */
import { PUB_DOORS, PUB_SHELL, SHOPS, type Shop } from './highroad';
import { GROUND, at, boxOf, chain } from './highroaddress';
import type { Box } from './solids';
import { chainSeg } from './climbable';
import { ARMCHAIR, ARMCHAIRS, BAR, BAR_STOOLS, BAR_STOOL_V, BOOTH, BOOTHS, FIRE, JUKEBOX, POOL, ROUND, ROUND_TABLES, SETTLE, SNUG, STOOL } from './pubfurniture';

type Pt = [number, number];

/** The pub (there's one) */
export const PUB: Shop = SHOPS.find((s) => s.id === 'brook')!;
const W = PUB.w / 2;
const D = PUB.d;

/* ---------- Its front (heights over its base; its floor's fascia from 1.1) ---------- */

export const PUB_FRONT = {
  /** How far its windows and door are set back behind its painted front */
  recess: PUB_SHELL.recess,
  /** Its windows' middles along its front, their width, their sill and head, the etched lower half's top */
  windows: [-3.9, -1.85, 1.85, 3.9],
  winW: 1.2,
  winY: [0.36, 1.02] as [number, number],
  etch: 0.62,
  /** Its door's middle, the opening's half width, the leaf's height, the fanlight's top, how far the leaf is in */
  door: PUB_DOORS.front.x,
  doorHalf: PUB_DOORS.front.half,
  doorH: 0.98,
  fanTop: 1.08,
  doorIn: 0.22,
} as const;

/* ---------- Its side and back ---------- */

/** The side door on the passage (its middle along the side wall: v), the back door on the terrace (x) */
export const SIDE_DOOR = PUB_DOORS.side;
export const BACK_DOOR = PUB_DOORS.back;
/** The windows down its Bell Street side (v), on the ground floor and the floor over; along its back (x) */
export const SIDE_WINDOWS = { ground: [-2.0, -6.9], upper: [-2.0, -4.5, -6.9] };
export const BACK_WINDOWS = [-3.6, -1.8, 1.8, 3.6];
/** The chimney stacks on its side walls, at the middle of its depth */
export const CHIMNEYS: Pt[] = [
  [-W + 0.25, -D / 2],
  [W - 0.25, -D / 2],
];

/* ---------- The beer garden and its passage ---------- */

/** The yard (docs/pub-plan.md Phase 2), in two parts either side of the terrace's end house (house-0, whose gable
 * closes the side yard at v `end`) and its back alley: the side yard between the pub and Bell Street (its walls on the
 * High Road at v `front`, on Bell Street at x `side`), the passage down it from a gate on the High Road (x `passage`)
 * turning out through a gate on Bell Street (v `bellGate`); and the walled garden behind the pub (its walls at x `west`,
 * clear of the next terrace's plot, x `east` along the alley with a gate at its head at v `alleyGate`, so the alley
 * isn't a dead end against the pub; v `back` on Yew Walk with its gate at x `backGate`).
 * The gates' half width, the paving's, the walls' height, the piers', the terrace's depth behind the pub (v from, to) */
export const YARD = {
  front: -0.08,
  side: 9.3,
  end: -8.96,
  back: -15.1,
  west: -4.65,
  east: 0.45,
  passage: 6.6,
  bellGate: -8.1,
  backGate: -2.3,
  alleyGate: -10.0,
  gate: 0.5,
  paving: 0.85,
  wall: 0.42,
  pier: 0.56,
  terrace: [-9.2, -11.4] as [number, number],
  /** The hedge inside Bell Street's wall along the side yard (v from, to), its depth */
  hedge: [-0.6, -7.1] as [number, number],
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
  { x: -3.55, v: -10.3, run: 'x', parasol: true },
  { x: -1.55, v: -10.3, run: 'x', parasol: false },
  // (on the grass, the back gate's way between them)
  { x: -3.6, v: -13.4, run: 'x', parasol: false },
  { x: -0.8, v: -13.4, run: 'x', parasol: true },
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
  [-1.15, -9.4],
  [-4.0, -9.4],
];
export const BIN: Pt = [-3.4, -14.75];

/** The yard's wall runs (x, v): the High Road's either side of the passage's gate, Bell Street's either side of its
 * gate (to the terrace's gable), the garden's west, Yew Walk's either side of its gate, the garden's east either side
 * of the alley's */
export function yardWalls(): [Pt, Pt][] {
  const { front, side, end, back, west, east, passage: g, bellGate: bg, backGate: kg, alleyGate: ag, gate } = YARD;
  return [
    [[W + 0.06, front], [g - gate, front]],
    [[g + gate, front], [side, front]],
    [[side, front], [side, bg + gate]],
    [[side, bg - gate], [side, end]],
    [[west, -D - 0.06], [west, back]],
    [[west, back], [kg - gate, back]],
    [[kg + gate, back], [east, back]],
    [[east, back], [east, ag - gate]],
    [[east, ag + gate], [east, -D - 0.06]],
  ];
}
/** The gates (each its middle, which way its opening runs, which way is in): the passage's on the High Road, its way
 * out on Bell Street, the garden's on Yew Walk and on the terrace's back alley */
export interface Gate {
  x: number;
  v: number;
  run: 'x' | 'v';
  inward: 1 | -1;
}
export const GATES: Gate[] = [
  { x: YARD.passage, v: YARD.front, run: 'x', inward: -1 },
  { x: YARD.side, v: YARD.bellGate, run: 'v', inward: -1 },
  { x: YARD.backGate, v: YARD.back, run: 'x', inward: 1 },
  { x: YARD.east, v: YARD.alleyGate, run: 'v', inward: -1 },
];
/** The gates' piers (x, v): either side of each gate */
export const PIERS: Pt[] = GATES.flatMap((g) => [-1, 1].map((k): Pt => (g.run === 'x' ? [g.x + k * (YARD.gate + 0.07), g.v] : [g.x, g.v + k * (YARD.gate + 0.07)])));

/* ---------- The festoons (docs/pub-plan.md Phase 5) ---------- */

/** A festoon's run: from a hook on the pub's wall (x, v, its height over the ground) to a post (the same), its sag */
export interface Run {
  a: [number, number, number];
  c: [number, number, number];
  sag: number;
}
/** The posts (x, v) and their height: two at the garden's far wall, two on Bell Street's */
export const POST_H = 1.55;
const HOOK_H = 1.6;
export const POSTS: Pt[] = [
  [-4.3, -14.85],
  [0.15, -14.85],
  [9.05, -2.4],
  [9.05, -7.2],
];
const BACK_HOOKS: Pt[] = [
  [-4.3, -D - 0.02],
  [-2.2, -D - 0.02],
  [0.2, -D - 0.02],
];
const SIDE_HOOKS: Pt[] = [
  [W + 0.02, -2.4],
  [W + 0.02, -7.2],
];
const hook = (p: Pt): [number, number, number] => [p[0], p[1], HOOK_H];
const post = (p: Pt): [number, number, number] => [p[0], p[1], POST_H];
/** The runs: over the garden from the back wall's hooks to the posts at its far wall, zigzagging; over the side yard
 * from the side wall's hooks across the passage to the posts on Bell Street's wall */
export const FESTOONS: Run[] = [
  ...([
    [0, 0],
    [1, 0],
    [1, 1],
    [2, 1],
  ] as const).map(([h, p]): Run => ({ a: hook(BACK_HOOKS[h]), c: post(POSTS[p]), sag: h === p ? 0.28 : 0.3 })),
  ...SIDE_HOOKS.map((h, i): Run => ({ a: hook(h), c: post(POSTS[2 + i]), sag: 0.22 })),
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
export const PUB_WALL_RUNS = yardWalls().map(([a, c]) => chainSeg('wall', chain(PUB, a, c, GROUND + YARD.wall), 0.14));
export const PUB_SOLIDS: Box[] = [
  ...PUB_WALL_RUNS.flatMap((r) => r.boxes),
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

/** The room's furniture as solids (docs/pub-inside-plan.md; pubroom.ts and pubfurniture.ts lay it out): the bar, its return and back bar,
 * the booths' tables and benches, the stools, the round tables, the pool table, the chimney breast, the settle, the
 * armchairs, the jukebox, the snug's partitions (the arch through), bench, table and stools */
const rect = (x: readonly number[], v: readonly number[], h: number) => boxOf(PUB, (x[0] + x[1]) / 2, (v[0] + v[1]) / 2, x[1] - x[0], v[1] - v[0], h);
const stool = ([x, v]: [number, number], h: number) => boxOf(PUB, x, v, STOOL.r * 2, STOOL.r * 2, h);
export const PUB_ROOM_SOLIDS: Box[] = [
  ...rect(BAR.counter.x, BAR.counter.v, BAR.counter.h),
  ...rect(BAR.ret.x, BAR.ret.v, BAR.ret.h),
  ...rect(BAR.back.x, BAR.back.v, BAR.back.h),
  ...BAR_STOOLS.flatMap((x) => stool([x, BAR_STOOL_V], STOOL.h)),
  ...BOOTHS.flatMap((m) => [
    ...rect([m - BOOTH.table.half, m + BOOTH.table.half], BOOTH.table.v, BOOTH.table.h),
    ...rect([m - BOOTH.bench.to, m - BOOTH.bench.from], BOOTH.bench.v, BOOTH.bench.back),
    ...rect([m + BOOTH.bench.from, m + BOOTH.bench.to], BOOTH.bench.v, BOOTH.bench.back),
  ]),
  ...ROUND_TABLES.flatMap(([x, v]) => [
    ...boxOf(PUB, x, v, ROUND.r * 1.6, ROUND.r * 1.6, ROUND.h),
    ...[[x - ROUND.stool, v], [x + ROUND.stool, v], [x, v - ROUND.stool]].flatMap((p) => stool(p as [number, number], STOOL.low)),
  ]),
  ...boxOf(PUB, POOL.at[0], POOL.at[1], POOL.along, POOL.across, POOL.h),
  ...rect(FIRE.breast.x, FIRE.breast.v, PUB_SHELL.ceil),
  ...rect(SETTLE.x, SETTLE.v, SETTLE.back),
  ...ARMCHAIRS.flatMap((c) => boxOf(PUB, c.at[0], c.at[1], ARMCHAIR.half * 2, ARMCHAIR.half * 2, ARMCHAIR.back)),
  ...rect(JUKEBOX.x, JUKEBOX.v, JUKEBOX.h),
  ...rect([SNUG.wall.x[0], SNUG.wall.arch[0]], [SNUG.wall.v - SNUG.wall.t / 2, SNUG.wall.v + SNUG.wall.t / 2], PUB_SHELL.ceil),
  ...rect([SNUG.wall.arch[1], SNUG.wall.x[1]], [SNUG.wall.v - SNUG.wall.t / 2, SNUG.wall.v + SNUG.wall.t / 2], PUB_SHELL.ceil),
  ...rect([SNUG.side.x - SNUG.wall.t / 2, SNUG.side.x + SNUG.wall.t / 2], SNUG.side.v, PUB_SHELL.ceil),
  ...rect(SNUG.bench.x, SNUG.bench.v, SNUG.bench.back),
  ...boxOf(PUB, SNUG.table.at[0], SNUG.table.at[1], SNUG.table.along, SNUG.table.across, SNUG.table.h),
  ...SNUG.stools.flatMap((p) => stool(p, STOOL.low)),
];

/** The yard's two outlines (x, v): the side yard (the pub's side its edge, the terrace's gable its end) and the garden
 * behind (the pub's back its edge) */
export const YARD_RINGS: Pt[][] = [
  [
    [W, YARD.front],
    [YARD.side, YARD.front],
    [YARD.side, YARD.end],
    [W, YARD.end],
  ],
  [
    [YARD.west, -D],
    [YARD.east, -D],
    [YARD.east, YARD.back],
    [YARD.west, YARD.back],
  ],
];
/** Whether a point (x, v) is in the yard (either part) */
export const inYard = (x: number, v: number) =>
  (x > W && x < YARD.side && v < YARD.front && v > YARD.end) || (x > YARD.west && x < YARD.east && v < -D && v > YARD.back);
/** A point of the pub's frame in the world */
export const pubAt = (x: number, v: number): Pt => at(PUB, x, v);

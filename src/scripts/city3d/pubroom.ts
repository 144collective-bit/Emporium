/*
 * The Brook & Lantern's ground floor walked in (docs/pub-inside-plan.md, the owner's ask, 2026-12-05): the bar and its
 * back bar, booths under the front windows, round tables, the pool table, the dartboard, the fire with a settle and two
 * armchairs, the jukebox, the snug through an arch at the back; where Degen sits, who's in, where he orders a round.
 * DOM-free, tested in tests/pubroom.test.ts. In the boot (walk.ts reads its seats, index.ts its people and the bar's
 * prompt), so kept small: the drawing is pubinside3d.ts, the furniture's solids pubdress.ts `PUB_ROOM_SOLIDS`, both
 * in the village's chunk; the walls are highroad.ts `pubWalls()`.
 *
 * Positions are in the pub's frame (as pubdress.ts: x along its front from its middle, its Bell Street end +; v out of
 * its front, its back wall at v -9). Its room is inside its walls: x -5.1 to 5.1, v -8.85 to -0.3, 1.32 to its
 * ceiling. A facing `a` in the frame: 0 out of the front (+v), PI to the back, PI / 2 toward Bell Street (+x).
 */
import { PUB_SHELL, SHOPS, type Shop } from './highroad';

type Pt = [number, number];

/** The pub (there's one) */
const PUB: Shop = SHOPS.find((s) => s.kind === 'pub')!;
const [NX, NZ] = PUB.face;
/** A point of its frame in the world */
export const pubWorld = (x: number, v: number): Pt => [PUB.at[0] + NZ * x + NX * v, PUB.at[1] - NX * x + NZ * v];
/** A world point in its frame */
export const pubLocal = (x: number, z: number): Pt => {
  const [dx, dz] = [x - PUB.at[0], z - PUB.at[1]];
  return [dx * NZ - dz * NX, dx * NX + dz * NZ];
};
/** A facing in its frame as the world's (0 is +z, PI / 2 is +x) */
export const pubYaw = (a: number) => Math.atan2(Math.sin(a) * NZ + Math.cos(a) * NX, -Math.sin(a) * NX + Math.cos(a) * NZ);
/** Its middle in the world (walk.ts reads its camera's boxes only near it) */
export const PUB_MID: Pt = pubWorld(0, -PUB.d / 2);
/** Its floor, the world's height */
export const PUB_FLOOR = PUB.base;

/** The room inside its walls (x0, v0, x1, v1) and its ceiling over the floor */
export const ROOM = { x0: -PUB.w / 2 + PUB_SHELL.wall, v0: -PUB.d + PUB_SHELL.wall, x1: PUB.w / 2 - PUB_SHELL.wall, v1: -PUB_SHELL.recess, ceil: PUB_SHELL.ceil } as const;
/** Whether a world point is in the room */
export function inPub(x: number, z: number) {
  const [u, v] = pubLocal(x, z);
  return u > ROOM.x0 && u < ROOM.x1 && v > ROOM.v0 && v < ROOM.v1;
}

/* ---------- What stands in it (x0..x1, v0..v1, its top over the floor) ---------- */

/** The bar: its counter along the room (its front at v -6.9), its return to the back bar at its west end (where you
 * order), the back bar against the back wall (its shelves, the mirror) */
export const BAR = {
  counter: { x: [1.2, ROOM.x1], v: [-7.35, -6.9], h: 0.58 },
  ret: { x: [0.75, 1.2], v: [-8.5, -6.9], h: 0.58 },
  back: { x: [0.75, ROOM.x1], v: [ROOM.v0, -8.5], h: 1.1 },
} as const;
/** The bar's stools along its front (their tops) */
export const BAR_STOOLS: number[] = [2.1, 2.85, 3.6, 4.35];
export const BAR_STOOL_V = -6.58;
export const STOOL = { r: 0.12, h: 0.42, low: 0.3 };
/** Where you order (the counter's end by its return: walk prompts "Bar · Order a drink") */
export const BAR_SPOT: Pt = [0.95, -6.55];
/** The booths, one under each front window (their middles along the front): a table between two high-backed benches */
export const BOOTHS: number[] = [-3.9, -1.85, 1.85, 3.9];
export const BOOTH = { table: { half: 0.28, v: [-1.35, -0.45], h: 0.47 }, bench: { from: 0.36, to: 0.7, v: [-1.5, -0.32], seat: 0.27, back: 0.78 } } as const;
/** The round tables, each with three stools round it (east, west, and on its back side) */
export const ROUND_TABLES: Pt[] = [
  [-2.2, -2.6],
  [-1.6, -5.3],
];
export const ROUND = { r: 0.3, h: 0.47, stool: 0.55 };
/** The pool table (its middle, its size along and across, its top) */
export const POOL = { at: [1.9, -3.7] as Pt, along: 1.1, across: 0.6, h: 0.42 };
/** The dartboard on the Bell Street wall (along it: v; its middle's height), the oche's line on the floor (x) and
 * the scores' chalkboard beside it (wordless: scribbles) */
export const DARTS = { v: -2.75, y: 0.86, r: 0.12, oche: ROOM.x1 - 1.16, chalk: -3.3 };
/** The fire on the west wall: its chimney breast, the hearth before it, the mantel over */
export const FIRE = { breast: { x: [ROOM.x0, -4.82], v: [-5.15, -3.85] }, hearth: { x: [-4.82, -4.55], v: [-5.05, -3.95] }, mouth: [-4.75, -4.25] as Pt, mantel: 0.64 };
/** The settle facing the fire (its seat's front at x0, its high back at x1), the armchairs either side of the hearth
 * (their middles: the one nearer the front faces the back, the other the front) */
export const SETTLE = { x: [-3.4, -3.05], v: [-5.05, -3.95], seat: 0.27, back: 0.85 };
export const ARMCHAIRS: { at: Pt; a: number }[] = [
  { at: [-4.42, -3.45], a: Math.PI },
  { at: [-4.42, -5.55], a: 0 },
];
export const ARMCHAIR = { half: 0.27, seat: 0.24, arm: 0.36, back: 0.62 };
/** The jukebox against the west wall */
export const JUKEBOX = { x: [ROOM.x0, -4.78], v: [-2.2, -1.75], h: 0.82 };
/** The snug: its partition across the room's back (v) with the arch through it (x), its side partition (x), the bench
 * along its west wall, its table and the two stools at it */
export const SNUG = {
  wall: { v: -6.6, x: [ROOM.x0, -1.0], t: 0.08, arch: [-3.5, -2.7] as Pt, archH: 1.05 },
  side: { x: -1.0, v: [ROOM.v0, -6.6] },
  bench: { x: [ROOM.x0, -4.78], v: [-8.6, -6.85], seat: 0.27, back: 0.8 },
  table: { at: [-3.85, -7.7] as Pt, along: 0.5, across: 0.6, h: 0.47 },
  stools: [
    [-3.3, -7.45],
    [-3.3, -7.95],
  ] as Pt[],
};

/* ---------- Where he sits ---------- */

/** A seat: where its sitter's hips are (x, v), facing `a`, `h` over the floor; `stand` where he stands up onto (none:
 * in front of it, as a bench) */
export interface PubSeat {
  x: number;
  v: number;
  a: number;
  h: number;
  stand?: Pt;
}
const roundStools = ([x, v]: Pt): PubSeat[] => [
  { x: x - ROUND.stool, v, a: Math.PI / 2, h: STOOL.low + 0.02, stand: [x - ROUND.stool - 0.42, v] },
  { x: x + ROUND.stool, v, a: -Math.PI / 2, h: STOOL.low + 0.02, stand: [x + ROUND.stool + 0.42, v] },
  { x, v: v - ROUND.stool, a: 0, h: STOOL.low + 0.02, stand: [x, v - ROUND.stool - 0.42] },
];
/** Every seat in the room, each stood up off to a spot clear of it: the bar's stools (behind), the booths' benches (out
 * at the booth's open end), the settle (toward the fire), the armchairs (beside), the round tables' stools, the snug's
 * bench and stools */
export const PUB_SEATS: PubSeat[] = [
  ...BAR_STOOLS.map((x): PubSeat => ({ x, v: BAR_STOOL_V, a: Math.PI, h: STOOL.h + 0.02, stand: [x, BAR_STOOL_V + 0.42] })),
  ...BOOTHS.flatMap((m): PubSeat[] => [
    { x: m - 0.5, v: -0.92, a: Math.PI / 2, h: BOOTH.bench.seat + 0.04, stand: [m - 0.5, -1.82] },
    { x: m + 0.5, v: -0.92, a: -Math.PI / 2, h: BOOTH.bench.seat + 0.04, stand: [m + 0.5, -1.82] },
  ]),
  { x: -3.25, v: -4.2, a: -Math.PI / 2, h: SETTLE.seat + 0.04, stand: [-3.72, -4.2] },
  { x: -3.25, v: -4.8, a: -Math.PI / 2, h: SETTLE.seat + 0.04, stand: [-3.72, -4.8] },
  ...ARMCHAIRS.map((c): PubSeat => ({ x: c.at[0], v: c.at[1] + (c.a === 0 ? -0.04 : 0.04), a: c.a, h: ARMCHAIR.seat + 0.04, stand: [c.at[0] + 0.52, c.at[1]] })),
  ...ROUND_TABLES.flatMap(roundStools),
  { x: -4.92, v: -7.4, a: Math.PI / 2, h: SNUG.bench.seat + 0.04, stand: [-4.5, -7.4] },
  { x: -4.92, v: -8.0, a: Math.PI / 2, h: SNUG.bench.seat + 0.04, stand: [-4.5, -8.0] },
  ...SNUG.stools.map(([x, v]): PubSeat => ({ x, v, a: -Math.PI / 2, h: STOOL.low + 0.02, stand: [x + 0.42, v] })),
];

/* ---------- Who's in ---------- */

/** A regular (or the barman): where, facing, what they're doing (crowdclips.ts `IdleAct`), sat `seat` over the floor
 * (on the seat `on`: PUB_SEATS' index, not Degen's while they're on it) */
export interface PubPerson {
  x: number;
  v: number;
  a: number;
  act: 'serve' | 'eat' | 'sit' | 'look' | 'chat';
  seat?: number;
  on?: number;
}
const sat = (i: number, act: 'eat' | 'sit', top: number): PubPerson => ({ x: PUB_SEATS[i].x, v: PUB_SEATS[i].v, a: PUB_SEATS[i].a, act, seat: top, on: i });
/** The barman behind the bar by where you order, two at the bar, two in a booth, one by the fire, one at the oche, one
 * watching the pool table (phones: every other one, the barman first) */
export const PUB_PEOPLE: PubPerson[] = [
  { x: 1.55, v: -7.8, a: 0, act: 'serve' },
  sat(1, 'eat', STOOL.h),
  { x: DARTS.oche + 0.12, v: DARTS.v, a: Math.PI / 2, act: 'look' },
  sat(3, 'eat', STOOL.h),
  sat(6, 'sit', BOOTH.bench.seat),
  sat(7, 'eat', BOOTH.bench.seat),
  sat(12, 'sit', SETTLE.seat),
  { x: POOL.at[0] + 0.2, v: POOL.at[1] - POOL.across / 2 - 0.45, a: 0, act: 'chat' },
];
/** The seats someone's on (not his) */
export const TAKEN: ReadonlySet<number> = new Set(PUB_PEOPLE.flatMap((p) => (p.on === undefined ? [] : [p.on])));

/** The people in the world (x, z, facing, their height: the floor, or a sitter's seat) */
export const pubPeople = () =>
  PUB_PEOPLE.map((p) => {
    const [x, z] = pubWorld(p.x, p.v);
    return { x, z, ry: pubYaw(p.a), y: PUB_FLOOR + (p.seat ?? 0), act: p.act };
  });

/**
 * The free seat nearest where he'd stand up onto, within `reach`, for someone at x, z in the room (walk.ts): in the
 * world, its facing and height as a seat at home (home.ts `HomeSeat`: `h` over the floor; `stand` where he stands up)
 */
export function pubSeatNear(x: number, z: number, reach = 0.8) {
  if (!inPub(x, z)) return null;
  const [u, v] = pubLocal(x, z);
  let best: PubSeat | null = null;
  let bd = reach;
  PUB_SEATS.forEach((s, i) => {
    if (TAKEN.has(i)) return;
    const at = s.stand ?? [s.x + Math.sin(s.a) * 0.33, s.v + Math.cos(s.a) * 0.33];
    const d = Math.hypot(at[0] - u, at[1] - v);
    if (d < bd) (bd = d), (best = s);
  });
  if (!best) return null;
  const s: PubSeat = best;
  const [sx, sz] = pubWorld(s.x, s.v);
  const stand = s.stand ? pubWorld(s.stand[0], s.stand[1]) : null;
  return { s: { x: sx, z: sz, ry: pubYaw(s.a), h: s.h, back: 0, ...(stand ? { stand: { x: stand[0], z: stand[1] } } : {}) }, d: bd };
}

/** The bar's prompt (index.ts `places`): ordering a round (pubround.ts) */
export const PUB_PLACES = (() => {
  const [x, z] = pubWorld(BAR_SPOT[0], BAR_SPOT[1]);
  return [{ id: 'pub:order', x, z, label: 'Bar · Order a drink' }];
})();

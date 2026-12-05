/*
 * The Brook & Lantern's ground floor walked in (docs/pub-inside-plan.md, the owner's ask, 2026-12-05): its frame, its
 * room, where Degen sits (the bar's stools, the booths, the settle, the armchairs, the round tables' and the snug's
 * stools, the snug's bench), the seats the regulars are on, where he orders a round.
 * DOM-free, tested in tests/pubroom.test.ts. In the boot (walk.ts reads its seats, index.ts its people and the bar's prompt), so
 * kept to the room, its seats, where they stand and who's in: the rest of the furniture is pubfurniture.ts, the
 * drawing pubinside3d.ts, the furniture's solids pubdress.ts `PUB_ROOM_SOLIDS`, all in the village's chunk; the walls
 * are highroad.ts `pubWalls()`.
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

/* ---------- Where the seats stand (the rest of the furniture is pubfurniture.ts, in the village's chunk) ---------- */

/** The bar's stools along its front (their middles, the line they stand on) */
export const BAR_STOOLS: number[] = [2.1, 2.85, 3.6, 4.35];
export const BAR_STOOL_V = -6.58;
/** The stools' tops: the bar's high ones, the tables' low ones */
export const STOOL = { r: 0.12, h: 0.42, low: 0.3 };
/** Where you order (the counter's end by its return: walk prompts "Bar · Order a drink") */
export const BAR_SPOT: Pt = [0.95, -6.55];
/** The booths, one under each front window (their middles along the front): a table between two high-backed benches */
export const BOOTHS: number[] = [-3.9, -1.85, 1.85, 3.9];
/** The round tables, each with three stools round it (east, west, and on its back side), the stools' distance out */
export const ROUND_TABLES: Pt[] = [
  [-2.2, -2.6],
  [-1.6, -5.3],
];
export const ROUND_STOOL = 0.55;
/** The armchairs either side of the hearth (their middles: the one nearer the front faces the back, the other the front) */
export const ARMCHAIRS: { at: Pt; a: number }[] = [
  { at: [-4.42, -3.45], a: Math.PI },
  { at: [-4.42, -5.55], a: 0 },
];
/** The snug's two stools at its table */
export const SNUG_STOOLS: Pt[] = [
  [-3.3, -7.45],
  [-3.3, -7.95],
];
/** The benches' and chairs' seats over the floor: the booths', the settle's, the snug's bench, the armchairs' */
export const SEAT_H = { bench: 0.27, arm: 0.24 };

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
  { x: x - ROUND_STOOL, v, a: Math.PI / 2, h: STOOL.low + 0.02, stand: [x - ROUND_STOOL - 0.42, v] },
  { x: x + ROUND_STOOL, v, a: -Math.PI / 2, h: STOOL.low + 0.02, stand: [x + ROUND_STOOL + 0.42, v] },
  { x, v: v - ROUND_STOOL, a: 0, h: STOOL.low + 0.02, stand: [x, v - ROUND_STOOL - 0.42] },
];
/** Every seat in the room, each stood up off to a spot clear of it: the bar's stools (behind), the booths' benches (out
 * at the booth's open end), the settle (toward the fire), the armchairs (beside), the round tables' stools, the snug's
 * bench and stools */
export const PUB_SEATS: PubSeat[] = [
  ...BAR_STOOLS.map((x): PubSeat => ({ x, v: BAR_STOOL_V, a: Math.PI, h: STOOL.h + 0.02, stand: [x, BAR_STOOL_V + 0.42] })),
  ...BOOTHS.flatMap((m): PubSeat[] => [
    { x: m - 0.5, v: -0.92, a: Math.PI / 2, h: SEAT_H.bench + 0.04, stand: [m - 0.5, -1.82] },
    { x: m + 0.5, v: -0.92, a: -Math.PI / 2, h: SEAT_H.bench + 0.04, stand: [m + 0.5, -1.82] },
  ]),
  { x: -3.25, v: -4.2, a: -Math.PI / 2, h: SEAT_H.bench + 0.04, stand: [-3.72, -4.2] },
  { x: -3.25, v: -4.8, a: -Math.PI / 2, h: SEAT_H.bench + 0.04, stand: [-3.72, -4.8] },
  ...ARMCHAIRS.map((c): PubSeat => ({ x: c.at[0], v: c.at[1] + (c.a === 0 ? -0.04 : 0.04), a: c.a, h: SEAT_H.arm + 0.04, stand: [c.at[0] + 0.52, c.at[1]] })),
  ...ROUND_TABLES.flatMap(roundStools),
  { x: -4.92, v: -7.4, a: Math.PI / 2, h: SEAT_H.bench + 0.04, stand: [-4.5, -7.4] },
  { x: -4.92, v: -8.0, a: Math.PI / 2, h: SEAT_H.bench + 0.04, stand: [-4.5, -8.0] },
  ...SNUG_STOOLS.map(([x, v]): PubSeat => ({ x, v, a: -Math.PI / 2, h: STOOL.low + 0.02, stand: [x + 0.42, v] })),
];

/* ---------- Who's in (in the boot's crowd, sure of a place: the chunks' spare slots are full) ---------- */

/** A regular (or the barman): where, facing, what they're doing (crowdclips.ts `IdleAct`), sat `seat` over the floor
 * (on the seat `on`: PUB_SEATS' index, not Degen's while they're on it) */
export interface PubPerson {
  x: number;
  v: number;
  a: number;
  act: 'serve' | 'eat' | 'sit' | 'look' | 'chat';
  seat?: number;
  on?: number;
  /** Away while a game of this kind's on (`PUB_PLAY`), or only there while one is */
  off?: 'darts';
  only?: 'darts';
}
const sat = (i: number, act: 'eat' | 'sit', top: number): PubPerson => ({ x: PUB_SEATS[i].x, v: PUB_SEATS[i].v, a: PUB_SEATS[i].a, act, seat: top, on: i });
/** The barman behind the bar by where you order, two at the bar, two in a booth, one by the fire, one at the oche (by
 * the dartboard: pubfurniture.ts `DARTS`), one watching the pool table (`POOL`; phones: every other one, the barman
 * first) */
export const PUB_PEOPLE: PubPerson[] = [
  { x: 1.55, v: -7.8, a: 0, act: 'serve' },
  sat(1, 'eat', STOOL.h),
  { x: 4.06, v: -2.75, a: Math.PI / 2, act: 'look', off: 'darts' },
  sat(3, 'eat', STOOL.h),
  sat(6, 'sit', SEAT_H.bench),
  sat(7, 'eat', SEAT_H.bench),
  sat(12, 'sit', SEAT_H.bench),
  { x: 2.1, v: -4.45, a: 0, act: 'chat' },
  // (the oche's regular stood back beside it while he throws: docs/pub-games-plan.md)
  { x: 3.55, v: -3.25, a: Math.PI / 2, act: 'look', only: 'darts' },
];
/** The seats someone's on (not his) */
export const TAKEN: ReadonlySet<number> = new Set(PUB_PEOPLE.flatMap((p) => (p.on === undefined ? [] : [p.on])));

/** The people in the world (x, z, facing, their height: the floor, or a sitter's seat) */
export const pubPeople = () =>
  PUB_PEOPLE.map((p) => {
    const [x, z] = pubWorld(p.x, p.v);
    return { x, z, ry: pubYaw(p.a), y: PUB_FLOOR + (p.seat ?? 0), act: p.act, when: p.off ? () => PUB_PLAY.on !== p.off : p.only ? () => PUB_PLAY.on === p.only : undefined };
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

/* ---------- The games (docs/pub-games-plan.md): the Emporium's pool and darts at the table and the oche ---------- */

/** Which game's on at the table or the oche (pubgames3d.ts sets it; the regulars' `when` read it) */
export const PUB_PLAY = { on: '' as '' | 'pool' | 'darts' };
/** The games' prompts: 8-ball at the table's west end, 9-ball at its east, 501 at the oche, round the clock by the
 * chalkboard (played from the oche); where he stands to play is pubgames.ts's */
export const PUB_GAMES = [
  { game: 'pool8', at: [1.05, -3.7] as Pt, label: 'Pool · 8-ball' },
  { game: 'pool9', at: [2.75, -3.7] as Pt, label: 'Pool · 9-ball' },
  { game: 'darts', at: [ROOM.x1 - 1.5, -2.55] as Pt, label: 'Darts · 501' },
  { game: 'clock', at: [ROOM.x1 - 1.5, -3.2] as Pt, label: 'Darts · Round the clock' },
] as const;

/** The bar's prompt (index.ts `places`): ordering a round (pubround.ts); the games' (`pub:play:<game>`) */
export const PUB_PLACES = [
  { id: 'pub:order', at: BAR_SPOT, label: 'Bar · Order a drink' },
  ...PUB_GAMES.map((g) => ({ id: `pub:play:${g.game}`, at: g.at, label: g.label })),
].map(({ id, at, label }) => {
  const [x, z] = pubWorld(at[0], at[1]);
  return { id, x, z, label };
});

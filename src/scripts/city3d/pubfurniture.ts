/*
 * The Brook & Lantern's furniture and who's in (docs/pub-inside-plan.md, the owner's ask, 2026-12-05): the bar, the
 * booths' tables and benches, the round tables, the pool table, the dartboard, the fire, the settle, the armchairs, the
 * jukebox, the snug; the barman and the regulars. DOM-free, tested in tests/pubroom.test.ts. In the village's chunk
 * (pubdress.ts's solids, pubinside3d.ts's drawing, which puts the people in the crowd's spare slots): the boot's part,
 * the room, its seats and where they stand, is pubroom.ts. Positions are in the pub's frame, as pubroom.ts's.
 */
import { ARMCHAIRS, BAR_STOOLS, BOOTHS, PUB_FLOOR, PUB_SEATS, ROOM, ROUND_STOOL, SEAT_H, SNUG_STOOLS, STOOL, pubWorld, pubYaw } from './pubroom';

export { ARMCHAIRS, BAR_STOOLS, BOOTHS, STOOL };
export { BAR_STOOL_V, ROOM, ROUND_TABLES } from './pubroom';

type Pt = [number, number];

/* ---------- What stands in it (x0..x1, v0..v1, its top over the floor) ---------- */

/** The bar: its counter along the room (its front at v -6.9), its return to the back bar at its west end (where you
 * order), the back bar against the back wall (its shelves, the mirror) */
export const BAR = {
  counter: { x: [1.2, ROOM.x1], v: [-7.35, -6.9], h: 0.58 },
  ret: { x: [0.75, 1.2], v: [-8.5, -6.9], h: 0.58 },
  back: { x: [0.75, ROOM.x1], v: [ROOM.v0, -8.5], h: 1.1 },
} as const;
/** A booth (pubroom.ts `BOOTHS`): a table between two high-backed benches */
export const BOOTH = { table: { half: 0.28, v: [-1.35, -0.45], h: 0.47 }, bench: { from: 0.36, to: 0.7, v: [-1.5, -0.32], seat: SEAT_H.bench, back: 0.78 } } as const;
/** A round table (pubroom.ts `ROUND_TABLES`): its top's radius and height, its stools' distance out */
export const ROUND = { r: 0.3, h: 0.47, stool: ROUND_STOOL };
/** The pool table (its middle, its size along and across, its top) */
export const POOL = { at: [1.9, -3.7] as Pt, along: 1.1, across: 0.6, h: 0.42 };
/** The dartboard on the Bell Street wall (along it: v; its middle's height), the oche's line on the floor (x) and
 * the scores' chalkboard beside it (wordless: scribbles) */
export const DARTS = { v: -2.75, y: 0.86, r: 0.12, oche: ROOM.x1 - 1.16, chalk: -3.3 };
/** The fire on the west wall: its chimney breast, the hearth before it, the mantel over */
export const FIRE = { breast: { x: [ROOM.x0, -4.82], v: [-5.15, -3.85] }, hearth: { x: [-4.82, -4.55], v: [-5.05, -3.95] }, mouth: [-4.75, -4.25] as Pt, mantel: 0.64 };
/** The settle facing the fire (its seat's front at x0, its high back at x1), an armchair (pubroom.ts `ARMCHAIRS`) */
export const SETTLE = { x: [-3.4, -3.05], v: [-5.05, -3.95], seat: SEAT_H.bench, back: 0.85 };
export const ARMCHAIR = { half: 0.27, seat: SEAT_H.arm, arm: 0.36, back: 0.62 };
/** The jukebox against the west wall */
export const JUKEBOX = { x: [ROOM.x0, -4.78], v: [-2.2, -1.75], h: 0.82 };
/** The snug: its partition across the room's back (v) with the arch through it (x), its side partition (x), the bench
 * along its west wall, its table and the two stools at it */
export const SNUG = {
  wall: { v: -6.6, x: [ROOM.x0, -1.0], t: 0.08, arch: [-3.5, -2.7] as Pt, archH: 1.05 },
  side: { x: -1.0, v: [ROOM.v0, -6.6] },
  bench: { x: [ROOM.x0, -4.78], v: [-8.6, -6.85], seat: SEAT_H.bench, back: 0.8 },
  table: { at: [-3.85, -7.7] as Pt, along: 0.5, across: 0.6, h: 0.47 },
  stools: SNUG_STOOLS,
};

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

/** The people in the world (x, z, facing, their height: the floor, or a sitter's seat: life.ts `Idle`) */
export const pubPeople = () =>
  PUB_PEOPLE.map((p) => {
    const [x, z] = pubWorld(p.x, p.v);
    return { x, z, ry: pubYaw(p.a), y: PUB_FLOOR + (p.seat ?? 0), act: p.act };
  });


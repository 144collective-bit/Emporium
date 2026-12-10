/*
 * The Brook & Lantern's pool table and dartboard played (docs/pub-games-plan.md, the owner's calls, 2026-12-05: 8-ball,
 * 9-ball, 501 and round the clock, the Emporium's games, against the regulars, XP only): the rules' table and board
 * on the pub's, where he stands to play each, the camera's views, who he plays. DOM-free (on `DOM_FREE`), tested in
 * tests/pubgames.test.ts; in the village's chunk with pubgames3d.ts, which draws a game's pieces. Its prompts fill
 * pubroom.ts `PUB_PLACES` when that chunk comes in; the rules are arcade-pool.ts and arcade-darts.ts.
 *
 * Positions are in the pub's frame (pubroom.ts: x along its front, v out of it, a facing 0 out of the front, PI / 2
 * toward Bell Street, +x). The rules' table (x −1 to 1 by z −0.5 to 0.5) lies along the pub's x, its z along v; the
 * board hangs on the Bell Street wall facing −x, the rules' x (to your right as you face it) along the pub's +v.
 */
import { DARTS, POOL, ROOM } from './pubfurniture';
import { PUB_FLOOR, pubWorld, pubYaw } from './pubroom';

type Pt = [number, number];
type V3 = { x: number; y: number; z: number };

/* ---------- The prompts ---------- */

/** Where you order (the counter's end by its return: walk prompts "Bar · Order a drink") */
export const BAR_SPOT: Pt = [0.95, -6.55];

/** The games' prompts: 8-ball at the table's west end, 9-ball at its east, 501 at the oche, round the clock by the
 * chalkboard (played from the oche) */
export const PUB_GAMES = [
  { game: 'pool8', at: [1.05, -3.7] as Pt, label: 'Pool · 8-ball' },
  { game: 'pool9', at: [2.75, -3.7] as Pt, label: 'Pool · 9-ball' },
  { game: 'darts', at: [ROOM.x1 - 1.5, -2.55] as Pt, label: 'Darts · 501' },
  { game: 'clock', at: [ROOM.x1 - 1.5, -3.2] as Pt, label: 'Darts · Round the clock' },
] as const;
export type PubGame = (typeof PUB_GAMES)[number]['game'];
/** The pub's prompts in the world (pubroom.ts `PUB_PLACES`, filled by village3d.ts): the bar's, ordering a round
 * (pubround.ts), then the games' (`arcade:<game>@pub`: index.ts opens them on the arcade screen, arcade-ui.ts) */
export const pubPlaces = () =>
  [{ id: 'pub:order', at: BAR_SPOT, label: 'Bar · Order a drink' }, ...PUB_GAMES.map((g) => ({ id: `arcade:${g.game}@pub`, at: g.at, label: g.label }))].map(({ id, at, label }) => {
    const [x, z] = pubWorld(at[0], at[1]);
    return { id, x, z, label };
  });

/* ---------- The table ---------- */

/** The rules' unit on the pub's table: its cushions' inside, x ±1 and z ±0.5 (the felt's 6 cm in from its edge) */
export const PUB_TABLE_K = (POOL.along / 2 - 0.06) / 1;
/** The cloth's top over the floor (pubinside3d.ts's felt) */
export const PUB_CLOTH = POOL.h - 0.015;
/** The pub's turn in the world (its x along the rules' x, turned as three's `rotateY`) */
export const PUB_TURN = pubYaw(Math.PI / 2) - Math.PI / 2;
/** The pieces' size against the Emporium's (its table's unit 0.78) */
export const PUB_PIECES = PUB_TABLE_K / 0.78;
/** The rail's outside: half its length and half across */
export const PUB_RAIL = [POOL.along / 2, POOL.across / 2] as const;

/** The table's point in the world: the rules' x, z on its bed, `h` over the floor */
export function pubTablePoint(x: number, z: number, h: number = PUB_CLOTH): V3 {
  const [wx, wz] = pubWorld(POOL.at[0] + x * PUB_TABLE_K, POOL.at[1] + z * PUB_TABLE_K);
  return { x: wx, y: PUB_FLOOR + h, z: wz };
}

/* ---------- The board ---------- */

/** The board's face off the wall (pubinside3d.ts: its board's front ring) and the rules' radius 1 on it (the
 * Emporium's share of the whole board: tablegame3d.ts `RING_SHARE`) */
export const PUB_BOARD = { face: ROOM.x1 - 0.012 - 0.048, r: DARTS.r * (0.117 / 0.16) };
/** The oche's distance from the board */
export const PUB_OCHE = PUB_BOARD.face - DARTS.oche;
/** A dart's facing into the board (a dart's +z turned by this: the pub's +x) */
export const PUB_INTO = pubYaw(Math.PI / 2);

/** The board's point in the world: the rules' x (to the right as you face it), y (up), `out` off its face */
export function pubBoardPoint(x: number, y: number, out = 0): V3 {
  const [wx, wz] = pubWorld(PUB_BOARD.face - out, DARTS.v + x * PUB_BOARD.r);
  return { x: wx, y: PUB_FLOOR + DARTS.y + y * PUB_BOARD.r, z: wz };
}

/* ---------- Where he stands, where the camera is ---------- */

/** Where he stands to play (in the pub's frame): 8-ball at the table's west end, 9-ball at its east, the darts at the
 * oche's middle, a hair back from its line */
export const PUB_STANDS: Record<PubGame, Pt> = {
  pool8: [POOL.at[0] - POOL.along / 2 - 0.3, POOL.at[1]],
  pool9: [POOL.at[0] + POOL.along / 2 + 0.3, POOL.at[1]],
  darts: [DARTS.oche - 0.05, DARTS.v],
  clock: [DARTS.oche - 0.05, DARTS.v],
};
/** What he faces there: the table's middle, the board */
const target = (g: PubGame): Pt => (g === 'pool8' || g === 'pool9' ? POOL.at : [PUB_BOARD.face, DARTS.v]);

/** Where he stands in the world, facing it (walk.ts's yaw: 0 facing −z) */
export function pubStand(g: PubGame): { x: number; z: number; y: number; yaw: number } {
  const [x, z] = pubWorld(...PUB_STANDS[g]);
  const [tx, tz] = pubWorld(...target(g));
  return { x, z, y: PUB_FLOOR, yaw: Math.atan2(-(tx - x), -(tz - z)) };
}

/**
 * The camera at the table: behind the cue ball along the aim while a shot's lined up (the rules' x, z and aim), else
 * from over his shoulder at his end of it; under the pub's low ceiling
 */
export function pubPoolView(g: 'pool8' | 'pool9', cue: { x: number; z: number; aim: number } | null): { eye: V3; at: V3 } {
  if (!cue) {
    const s = g === 'pool8' ? -1 : 1;
    return { eye: pubTablePoint(s * 1.95, 0.14, POOL.h + 0.5), at: pubTablePoint(s * -0.1, 0, POOL.h) };
  }
  const [dx, dz] = [Math.cos(cue.aim), Math.sin(cue.aim)];
  return { eye: pubTablePoint(cue.x - dx * 0.95, cue.z - dz * 0.95, POOL.h + 0.34), at: pubTablePoint(cue.x + dx * 0.6, cue.z + dz * 0.6, POOL.h) };
}
/** The camera at the oche: back from him and out to the front's side, so he stands in its near corner throwing and
 * the regular beside the oche in its far one */
export function pubDartsView(): { eye: V3; at: V3 } {
  const [ex, ez] = pubWorld(DARTS.oche - 0.8, DARTS.v + 0.3);
  return { eye: { x: ex, y: PUB_FLOOR + 1.0, z: ez }, at: pubBoardPoint(0, -2.6) };
}

/* ---------- Who he plays ---------- */

/** The regulars he plays (made-up names): the oche's at the darts, the one watching the table at pool. Round the
 * clock is against the clock: the oche's regular stands back and watches */
export const PUB_RIVAL: Record<PubGame, string> = { pool8: 'Benny', pool9: 'Benny', darts: 'Dot', clock: 'Dot' };
/** A game's line with the regular for the house (the rules are the Emporium's) */
export const rivalLine = (g: PubGame, line: string) => line.replace(/\bhouse's\b/gi, `${PUB_RIVAL[g]}'s`).replace(/\bthe house\b/gi, PUB_RIVAL[g]).replace(/\bhouse\b/gi, PUB_RIVAL[g]);

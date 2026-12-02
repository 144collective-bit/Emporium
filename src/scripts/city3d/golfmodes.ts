/*
 * Golf's challenges and its caddie (docs/golf-game-plan.md Phase 5, the polish's pass 5): DOM-free (on `DOM_FREE`),
 * seeded, tested in tests/golfmodes.test.ts. The view (golfgame.ts) plays them with the round's own shots.
 *
 * - **The challenges** (`CHALLENGES`): Closest to the pin (the day's par 3 from its tee, three balls, the nearest
 *   counts; `dayHole()`), Long drive (the course's longest opening stretch, three drives, the longest that stays in
 *   play counts; `DRIVE_HOLE`), Putting (five putts on the day's green from further and further out, the holed ones
 *   count; `puttSpot()`, `PUTT_DISTS`). The same hole and the same wind for everyone on a day (`daySeed()`).
 * - **A shot scored** (`scoreShot()`), **the challenge's result** (`challengeResult()`) and **which is better**
 *   (`better()`).
 * - **A great shot** (`greatShot()`, the polish's pass 6): an ace, an eagle's or a chip-in from off the green, a long
 *   putt holed, an approach that stops by the pin: its words, for the replay and the crowd's applause.
 * - **The caddie** (`caddieTip()`): a line before each shot, the most useful thing first: the sand wedge in a bunker,
 *   a club more from the long grass, where the preview lands if it's trouble, laying up when the pin's out of reach,
 *   the wind into, behind or across, a putt's break.
 */
import { HOLES, nearestOn, onGreen, surfaceAt, type Pt, type Surface } from './golf';
import { BALL_R, groundAt, teeBall, type Ball, type ClubId, type ShotResult } from './golfgame-sim';

export type ChallengeId = 'closest' | 'drive' | 'putts';
export const CHALLENGES: Record<ChallengeId, { name: string; balls: number }> = {
  closest: { name: 'Closest to pin', balls: 3 },
  drive: { name: 'Long drive', balls: 3 },
  putts: { name: 'Putting', balls: 5 },
};
export const CHALLENGE_IDS = Object.keys(CHALLENGES) as ChallengeId[];

/** A day's seed (its key, `dayKey()`'s YYYY-MM-DD): the same for everyone that day */
export function daySeed(day: string): number {
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619);
  return ((h >>> 0) % 0x7ffffffe) + 1;
}
/** The course's par 3s (their indexes in `HOLES`) */
export const PAR3S = HOLES.flatMap((h, i) => (h.par === 3 ? [i] : []));
/** The day's par 3 (Closest to the pin's, and the green Putting is on) */
export const dayHole = (day: string) => PAR3S[daySeed(day) % PAR3S.length];
/** Long drive's hole: the one whose opening stretch (tee to its first turn) runs longest, a fairway down it */
export const DRIVE_HOLE = HOLES.reduce((best, h, i) => {
  const run = (k: number) => Math.hypot(HOLES[k].line[1][0] - HOLES[k].line[0][0], HOLES[k].line[1][1] - HOLES[k].line[0][1]);
  return h.fairway && run(i) > run(best) ? i : best;
}, HOLES.findIndex((h) => !!h.fairway));

/** Putting's spots: how far from the pin (tiles: about 2, 4, 6, 8 and 11 m) */
export const PUTT_DISTS = [1.2, 2.2, 3.4, 4.6, 6];
/** Where Putting's `k`th ball sits on the day's green: round the pin at its distance (turned a little each time, seeded
 * by the day), drawn in toward the pin till it's on the green */
export function puttSpot(hole: number, k: number, pin: Pt, seed: number): Ball {
  const h = HOLES[hole];
  const a0 = (seed % 628) / 100;
  const a = a0 + k * 1.9;
  for (let d = PUTT_DISTS[k] ?? 3; d > 0.5; d -= 0.2) {
    const [x, z] = [pin[0] + Math.sin(a) * d, pin[1] + Math.cos(a) * d];
    if (onGreen(h, x, z) < 0.92 && surfaceAt(x, z) === 'green') return { x, y: groundAt(x, z) + BALL_R, z };
  }
  const [x, z] = [pin[0] + Math.sin(a) * 0.8, pin[1] + Math.cos(a) * 0.8];
  return { x, y: groundAt(x, z) + BALL_R, z };
}
/** Where a challenge's `k`th ball starts */
export function startBall(id: ChallengeId, day: string, k: number, pinOf: (h: number) => Pt): Ball {
  if (id === 'drive') return teeBall(HOLES[DRIVE_HOLE]);
  const hole = dayHole(day);
  if (id === 'putts') return puttSpot(hole, k, pinOf(hole), daySeed(day));
  return teeBall(HOLES[hole]);
}
export const challengeHole = (id: ChallengeId, day: string) => (id === 'drive' ? DRIVE_HOLE : dayHole(day));

/** Long drive counts a drive that stays in play on these */
export const IN_PLAY: Surface[] = ['fairway', 'cut', 'fringe', 'green', 'tee'];

/** A shot's score in a challenge (null: it doesn't count) and its words: Closest the distance to the pin (tiles; 0 in
 * the cup), Long drive how far down the hole's line it went (tiles), Putting 1 holed, 0 not */
export function scoreShot(id: ChallengeId, res: ShotResult, from: Ball, hole: number, pin: Pt): { score: number | null; why: string } {
  if (res.penalty) return { score: id === 'putts' ? 0 : null, why: res.penalty === 'water' ? 'In the water' : 'Out of bounds' };
  if (id === 'closest') return res.holed ? { score: 0, why: 'In the cup' } : { score: Math.hypot(res.at.x - pin[0], res.at.z - pin[1]), why: '' };
  if (id === 'putts') return res.holed ? { score: 1, why: 'Holed' } : { score: 0, why: 'Missed' };
  const h = HOLES[hole];
  if (!res.lie || !IN_PLAY.includes(res.lie)) return { score: null, why: 'Off the fairway: no count' };
  return { score: Math.max(0, nearestOn(h, res.at.x, res.at.z).s - nearestOn(h, from.x, from.z).s), why: '' };
}
/** A challenge's result from its shots' scores (null: nothing counted): the nearest, the longest, the holed */
export function challengeResult(id: ChallengeId, scores: readonly (number | null)[]): number | null {
  const ok = scores.filter((s): s is number => s !== null);
  if (id === 'putts') return ok.reduce((a, b) => a + b, 0);
  if (!ok.length) return null;
  return id === 'closest' ? Math.min(...ok) : Math.max(...ok);
}
/** Is `a` a better result than `b` (null b: anything is) */
export function better(id: ChallengeId, a: number | null, b: number | null): boolean {
  if (a === null) return false;
  if (b === null) return true;
  return id === 'closest' ? a < b : a > b;
}

/* ---------- A great shot (the polish's pass 6) ---------- */

/** What makes one: a holed putt this long (tiles), a holed shot from off the green, an approach from this far out
 * (tiles) that stops this near (tiles) */
export const GREAT = { putt: 4, approach: 40, stiff: 1.6 };
/** A shot's great-shot words, or null: an ace, a chip-in, a long putt, an approach stiff to the pin */
export function greatShot(res: ShotResult, from: Ball, pin: Pt, strokes: number, putting: boolean): string | null {
  const d0 = Math.hypot(pin[0] - from.x, pin[1] - from.z);
  if (res.penalty) return null;
  if (res.holed) {
    if (strokes === 1) return 'Hole in one!';
    if (!putting) return d0 > 20 ? 'Holed out!' : 'Chip in!';
    return d0 >= GREAT.putt ? 'What a putt!' : null;
  }
  if (!putting && d0 >= GREAT.approach && Math.hypot(pin[0] - res.at.x, pin[1] - res.at.z) <= GREAT.stiff) return 'Stiff!';
  return null;
}

/* ---------- The caddie ---------- */

export interface TipIn {
  lie: Surface | null;
  club: ClubId;
  putting: boolean;
  /** To the pin, and how far the club carries at full power from here (tiles) */
  pinD: number;
  reachFull: number;
  /** What the preview comes down on ('out', 'trees' or a surface), at the pin's power or full */
  land: Surface | 'out' | 'trees' | null;
  /** The wind along the aim (+ behind), across it (+ blowing to the left), its speed (tiles a second) */
  windAlong: number;
  windAcross: number;
  /** A putt's break: how far its preview drifts right of its line (tiles; − left) */
  breakRight: number;
}
/** The caddie's line before a shot: the most useful thing first */
export function caddieTip(t: TipIn): string {
  if (t.putting) {
    if (t.pinD < 1) return 'Firm and straight';
    if (Math.abs(t.breakRight) > 0.12) return t.breakRight > 0 ? 'Breaks right: start it left' : 'Breaks left: start it right';
    return t.pinD > 8 ? 'Long one: get it close' : 'Straight putt';
  }
  if (t.lie === 'bunker' && t.club !== 'sw') return 'Sand: take the sand wedge';
  if ((t.lie === 'native' || t.lie === 'rough') && t.club !== 'sw' && t.club !== 'pw') return 'Long grass: it comes out short';
  if (t.land === 'water') return 'Careful: that lands in the water';
  if (t.land === 'out') return 'Careful: that goes out of bounds';
  if (t.land === 'trees') return 'Careful: that hits the trees';
  if (t.land === 'bunker') return 'Careful: that finds the sand';
  if (t.reachFull < t.pinD * 0.97) return t.lie === 'tee' ? 'Out of reach: find the fairway' : 'Out of reach: lay up safe';
  if (t.windAlong < -2) return 'Into the wind: a club more';
  if (t.windAlong > 2) return 'Wind behind: it will fly';
  if (Math.abs(t.windAcross) > 2) return t.windAcross > 0 ? 'Wind from the right: aim right' : 'Wind from the left: aim left';
  return 'Good number: swing easy';
}

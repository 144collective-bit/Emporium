/*
 * How a shot sounds from where he stands (docs/sound-plan.md Phase 2; no DOM, tested in tests/gunsound.test.ts):
 * quieter, duller and a touch late with distance, and past a street or so the bang gives way to the thump and roll a
 * gun makes from a long way off. sound.ts plays it.
 */

/** As far as another player's shot carries (tiles) */
export const SHOT_CARRIES = 110;
/** And a grenade going off */
export const BLAST_CARRIES = 200;
/** Between these the close recording gives way to the far one (of how far it carries) */
const FAR_FROM = 12 / 110;
const FAR_BY = 50 / 110;
/** Sound's speed in tiles a second (a tile's about a metre and a half), and the longest it's let lag: any more reads as a slow connection */
const SPEED = 230;
const LAG = 0.2;

export interface ShotHeard {
  /** 0..1 */
  gain: number;
  /** 0 the close recording, 1 the far one */
  far: number;
  /** The highest it still has in it, Hz */
  top: number;
  /** Seconds behind its flash */
  late: number;
}

export function shotHeard(dist: number, carries = SHOT_CARRIES): ShotHeard {
  const d = Math.max(0, Math.min(carries, dist));
  const k = d / carries;
  const f = Math.max(0, Math.min(1, (k - FAR_FROM) / (FAR_BY - FAR_FROM)));
  return { gain: (1 - k) ** 2, far: f * f * (3 - 2 * f), top: 18000 * (900 / 18000) ** (k ** 0.7), late: Math.min(LAG, d / SPEED) };
}

/** One of `n` takes, never the one before; `roll` 0..1 */
export const nextTake = (n: number, last: number, roll: number) => (n < 2 ? 0 : last < 0 ? Math.floor(roll * n) % n : (last + 1 + Math.floor(roll * (n - 1))) % n);

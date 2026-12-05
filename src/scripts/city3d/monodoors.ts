/*
 * The monorail's doors (docs/guide/neon-mile.md: the train in high detail), DOM-free: when they're open, from the
 * timetable alone (monorail.ts `monoAt()`). Kept out of monorail.ts, which the boot reads: only the drawing
 * (monorail3d.ts, the Strip's chunk) needs it.
 */
import { monoAt } from './monorail';

/**
 * The doors (the platform's side, north): how long they take to slide open or shut (seconds), how long after the train
 * stops they start to open, and how long before it leaves they've started to shut
 */
export const MONO_DOORS = { slide: 0.8, after: 1, before: 2.2 };

/**
 * Whether the doors are open (or opening) at the clock's t: at a station, a moment after it stops until before it
 * leaves. That's when it was standing at the same station `after` seconds ago and still will be `before` seconds on
 * (no run between two stops is short enough to leave and come back in between).
 */
export function monoDoorsAt(t: number): boolean {
  const now = monoAt(t);
  if (!now.stopped) return false;
  const was = monoAt(t - MONO_DOORS.after);
  const will = monoAt(t + MONO_DOORS.before);
  return was.stopped && will.stopped && was.x === now.x && will.x === now.x;
}

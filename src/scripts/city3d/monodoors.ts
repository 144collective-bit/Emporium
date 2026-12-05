/*
 * The monorail's doors (neon-mile.md): when they're open, on the train's clock (monorail.ts `monoAt()`). DOM-free,
 * tested in tests/monorail.test.ts. A file of its own so it loads with the train's drawing (monorail3d.ts), not in
 * the boot.
 */
import { monoAt } from './monorail';

/**
 * The doors (the platform's side, north): how long they take to slide open or shut (seconds), how long after the train
 * stops they start to open, and how long before it leaves they've started to shut
 */
export const MONO_DOORS = { slide: 0.8, after: 1, before: 2.2 };
/**
 * Whether the doors are open (or opening) at the clock's t: at a station, a moment after it stops until before it
 * leaves (stopped there `after` seconds ago and still `before` seconds on; a run between stations is always longer)
 */
export function monoDoorsAt(t: number): boolean {
  const a = monoAt(t - MONO_DOORS.after);
  const b = monoAt(t + MONO_DOORS.before);
  return a.stopped && b.stopped && a.x === b.x;
}

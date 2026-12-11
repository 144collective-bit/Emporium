/*
 * What can be climbed over that's taller than he is (docs/climb-plan.md,
 * DOM-free, tested in tests/wallclimb.test.ts): the walls and fences marked
 * for it, by the data that builds them. Nothing else is: a solid's box says
 * only where it is and how high, so a wall to climb is told from a
 * building, the city's wall or a car by being marked here.
 *
 * A box is known by its four plan numbers (the grids hold their own copies,
 * and a box on the south's rolling ground has its top lifted). The city's
 * own walls are marked as vault.ts loads; a lazy district marks its own
 * beside `addSolids()`.
 *
 * A wall or fence that slants across the grid is solid as a row of boxes
 * each fatter than it is, and some are a chain of small boxes or a box
 * wider than the fence drawn in it. So a run's boxes are marked with the
 * **run** too: the line it stands on and how thick it really is, which is
 * what he climbs (`tagRun()`, `tagSegs()`; Phase 2).
 */
export type ClimbKind = 'wall' | 'fence';
type BoxLike = readonly number[];

/** The line a wall or fence stands on (plan, end to end) and its thickness; `rise`, how much higher its real top is than its solid boxes' (a low wall's box under its coping, railings or hedge) */
export interface ClimbRun {
  a: readonly [number, number];
  b: readonly [number, number];
  t: number;
  rise?: number;
}

const TAGS = new Map<string, ClimbKind>();
const RUNS = new Map<string, ClimbRun>();
const key = (b: BoxLike) => `${b[0].toFixed(3)},${b[1].toFixed(3)},${b[2].toFixed(3)},${b[3].toFixed(3)}`;

/** Mark these boxes as a wall or a fence to climb */
export function tagClimb(boxes: Iterable<BoxLike>, kind: ClimbKind) {
  for (const b of boxes) TAGS.set(key(b), kind);
}
/** Mark a run's boxes, with the line they stand on */
export function tagRun(boxes: Iterable<BoxLike>, kind: ClimbKind, a: readonly [number, number], b: readonly [number, number], t: number, rise = 0) {
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) return;
  for (const x of boxes) {
    TAGS.set(key(x), kind);
    RUNS.set(key(x), rise ? { a, b, t, rise } : { a, b, t });
  }
}
/** A run to climb as the data that lays it out gives it: what it is, its line and thickness, its solid boxes */
export interface ClimbSeg extends ClimbRun {
  kind: ClimbKind;
  boxes: BoxLike[];
}
export function tagSegs(segs: Iterable<ClimbSeg>) {
  for (const s of segs) tagRun(s.boxes, s.kind, s.a, s.b, s.t, s.rise);
}
/** A chain of small boxes along a line as a run: from its first box's middle to its last's */
export function chainSeg<B extends BoxLike>(kind: ClimbKind, boxes: B[], t: number, rise = 0): ClimbSeg & { boxes: B[] } {
  const mid = (b: BoxLike): [number, number] => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  return { kind, a: mid(boxes[0]), b: mid(boxes[boxes.length - 1]), t, rise, boxes };
}
/** The run a marked box is a piece of, if it was marked with one */
export const climbRun = (b: BoxLike): ClimbRun | null => RUNS.get(key(b)) ?? null;
/** What a solid's box is to climb, if anything */
export const climbKind = (b: BoxLike): ClimbKind | null => TAGS.get(key(b)) ?? null;
/** Every box marked (its plan numbers as text) and what as: for the tests */
export const climbTags = (): ReadonlyMap<string, ClimbKind> => TAGS;
/** A box no thicker than `t` one way: a wall along x or z */
export const thin = (b: BoxLike, t: number) => Math.min(b[2] - b[0], b[3] - b[1]) <= t + 1e-6;

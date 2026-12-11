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
 */
export type ClimbKind = 'wall' | 'fence';
type BoxLike = readonly number[];

const TAGS = new Map<string, ClimbKind>();
const key = (b: BoxLike) => `${b[0].toFixed(3)},${b[1].toFixed(3)},${b[2].toFixed(3)},${b[3].toFixed(3)}`;

/** Mark these boxes as a wall or a fence to climb */
export function tagClimb(boxes: Iterable<BoxLike>, kind: ClimbKind) {
  for (const b of boxes) TAGS.set(key(b), kind);
}
/** What a solid's box is to climb, if anything */
export const climbKind = (b: BoxLike): ClimbKind | null => TAGS.get(key(b)) ?? null;
/** Every box marked (its plan numbers as text) and what as: for the tests */
export const climbTags = (): ReadonlyMap<string, ClimbKind> => TAGS;
/** A box no thicker than `t` one way: a wall along x or z (a slanted run's boxes are fatter than the wall drawn in them, and aren't climbed) */
export const thin = (b: BoxLike, t: number) => Math.min(b[2] - b[0], b[3] - b[1]) <= t + 1e-6;

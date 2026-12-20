/*
 * The crowd making way for a film (docs/film-plan.md Phase 4c; DOM-free,
 * tested in tests/filmpolish.test.ts): the spots a film keeps clear (Degen
 * where he stands or walks, the film's cars), each on while it's on screen.
 * The people on the sidewalks (life.ts) stand off at a spot's edge rather
 * than walk through it, so nobody crosses in front of him or stands in the
 * car's door. Empty outside a film: nothing changes in the city.
 */

/** A spot kept clear: its middle, how far round it, and whether it's on now (director.ts sets them each frame) */
export interface Clearing {
  x: number;
  z: number;
  r: number;
  on: boolean;
}

export const clearings: Clearing[] = [];

/**
 * Where someone at (x, z) stands: as they are, or, inside a spot that's kept clear, at its edge straight out from its
 * middle (from its middle itself: off to +x). Written into `out`.
 */
export function makeWay(x: number, z: number, out: { x: number; z: number }, spots: readonly Clearing[] = clearings) {
  out.x = x;
  out.z = z;
  for (const c of spots) {
    if (!c.on) continue;
    const dx = out.x - c.x;
    const dz = out.z - c.z;
    const d = Math.hypot(dx, dz);
    if (d >= c.r) continue;
    if (d < 1e-6) {
      out.x = c.x + c.r;
      continue;
    }
    out.x = c.x + (dx / d) * c.r;
    out.z = c.z + (dz / d) * c.r;
  }
  return out;
}

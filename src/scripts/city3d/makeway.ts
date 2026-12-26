/*
 * The crowd making way for a film (docs/film-plan.md Phase 4c; DOM-free,
 * tested in tests/filmpolish.test.ts): the spots a film keeps clear (Degen
 * where he stands or walks, the film's cars), each on while it's on screen.
 * The people on the sidewalks (life.ts) bend round a spot, turning with the
 * curve, rather than walk through it, so nobody crosses in front of him or stands in the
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

/** The city's own patrol drones (combat.ts, whenever target practice's chunk is in), away while a film's range scene is
 * on (filmrange3d.ts): it flies its own on the same loops, and one of the city's would hang in front of the camera */
export const patrol = {
  away: false,
  /** Told when that changes, and at once */
  onAway: null as ((away: boolean) => void) | null,
};
export function setPatrolAway(away: boolean) {
  if (patrol.away === away) return;
  patrol.away = away;
  patrol.onAway?.(away);
}
export function onPatrolAway(f: (away: boolean) => void) {
  patrol.onAway = f;
  f(patrol.away);
}

/** Something people standing about turn to watch (a cut scene's: Degen going by Lot 9's fire): those within `r` of (cx, cz) */
export const gaze = { on: false, x: 0, z: 0, cx: 0, cz: 0, r: 0 };

/** Streets kept empty for a cut scene (x0, z0, x1, z1): what drives there drives on, not drawn */
export const quiet: { rect: [number, number, number, number] | null } = { rect: null };

/** How far out a spot's soft edge reaches, in its radius: from there in, people bend round it (Phase 4c's tweak) */
export const SOFT = 2;

/**
 * Where someone at (x, z) stands: as they are, or, near a spot that's kept clear, bent round it: pushed straight out
 * from its middle by an amount that grows smoothly from nothing at its soft edge (`SOFT` times its radius) to its
 * radius at its middle, so someone walking past curves round it and is never inside it (from its middle itself: off
 * to +x). Written into `out`.
 */
export function makeWay(x: number, z: number, out: { x: number; z: number }, spots: readonly Clearing[] = clearings) {
  out.x = x;
  out.z = z;
  for (const c of spots) {
    if (!c.on) continue;
    const dx = out.x - c.x;
    const dz = out.z - c.z;
    const d = Math.hypot(dx, dz);
    const R = c.r * SOFT;
    if (d >= R) continue;
    if (d < 1e-6) {
      out.x = c.x + c.r;
      continue;
    }
    // (d + r(1 - d/R)²: r at the middle, d with no kink at R, and only ever out, with R at twice r)
    const k = 1 - d / R;
    const to = d + c.r * k * k;
    out.x = c.x + (dx / d) * to;
    out.z = c.z + (dz / d) * to;
  }
  return out;
}

const A = { x: 0, z: 0 };
const B = { x: 0, z: 0 };
/** How far ahead a walker's way is looked along to turn them with the curve (tiles) */
const AHEAD = 0.25;

/**
 * The way someone walking at (x, z), facing `face` (three's: forward is (sin, cos)), faces as they bend round a spot:
 * along the curve their way takes, or `face` where nothing bends it
 */
export function wayFace(x: number, z: number, face: number, spots: readonly Clearing[] = clearings) {
  makeWay(x, z, A, spots);
  makeWay(x + Math.sin(face) * AHEAD, z + Math.cos(face) * AHEAD, B, spots);
  if (A.x === x && A.z === z && B.x === x + Math.sin(face) * AHEAD && B.z === z + Math.cos(face) * AHEAD) return face;
  return Math.atan2(B.x - A.x, B.z - A.z);
}

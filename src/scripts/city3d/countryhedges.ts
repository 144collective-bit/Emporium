/*
 * The countryside's field hedges (the loop's H24: the open land outside the ring highway was a vast flat green with
 * clumps of trees and no field pattern). DOM-free, tested in tests/countryhedges.test.ts, read by rural3d.ts (the
 * country roads' chunk, loaded over the whole world) only.
 *
 * - `HEDGE_RUNS`: hedgerows laid across the open land in a loose grid, the lines wandering (no ruler-straight edges),
 *   cut wherever they'd meet anything kept (a road, a verge, the air base, the golf course, a district, the highway's
 *   reach, the wall), the short leftovers dropped, a field gate (a gap) in each long run.
 * - `HEDGE_SIDES`: which parts of the ring's outside are laid so far (H24 in steps: the north-west, the west, the north, the east, the south).
 */
import { fromHighway, insideHighway } from './highway';
import { keepsNear } from './landuse';
import { RIVER, WORLD_BOUNDS } from './layout';
import { inAirbase } from './airbase';
import { GOLF_RECT } from './golflift';
import { COPSES } from './stadiumroad';
import { HEDGES as SOUTH_HEDGES } from './south';

export type Pt = [number, number];
type Rect = [number, number, number, number];

/** The parts of the land outside the ring laid with hedges so far (x0, z0, x1, z1) */
export const HEDGE_SIDES: Record<string, Rect> = {
  // (the north-west: from the wall's corner in to the highway, the `countryside` review shot's view)
  northwest: [WORLD_BOUNDS[0] + 6, WORLD_BOUNDS[1] + 6, -150, -150],
  // (the west: on down from the north-west to short of the river's banks, the highway's outside)
  west: [WORLD_BOUNDS[0] + 6, -150, -215, RIVER[0] - 34],
  // (the north: over the highway's top from the north-west to Crestmont and the golf course, the air base's ground,
  // the stadium's old land's path and copses kept clear)
  north: [-150, WORLD_BOUNDS[1] + 6, 290, -176],
  // (the east: beyond the airport, Crestmont and the golf course, from the golf course's south edge down to the wall)
  east: [460, -24, WORLD_BOUNDS[2] - 6, WORLD_BOUNDS[3] - 6],
  // (the south: from the river's south banks down to the wall, west of the east's; round the south's own field hedges)
  south: [WORLD_BOUNDS[0] + 6, RIVER[1] + 34, 460, WORLD_BOUNDS[3] - 6],
};
/** A hedge's width, height; the gap left for a field gate; nothing of a hedge nearer the highway's line than this */
export const HEDGE = { w: 0.9, h: 1.25, gate: 3.6, highway: 22 };
/** The grid's spacing: a field line every this far across, and the step along a line */
const ACROSS: [number, number] = [52, 64];
const STEP = 4;

/** How far p is from the segment a to c */
function segDist(p: Pt, a: Pt, c: Pt) {
  const [dx, dz] = [c[0] - a[0], c[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
}
/** A line's wander off straight, about 3 either way */
const wander = (a: number, b: number) => 2.6 * Math.sin(a * 0.045 + b * 0.13) + 1.2 * Math.sin(a * 0.11 + b * 0.07 + 1.3);

/** Round the south's field hedges (nothing further off than their margin need be measured against them) */
const SOUTH_PTS = SOUTH_HEDGES.flat();
const SOUTH_BOX = [Math.min(...SOUTH_PTS.map((p) => p[0])), Math.min(...SOUTH_PTS.map((p) => p[1])), Math.max(...SOUTH_PTS.map((p) => p[0])), Math.max(...SOUTH_PTS.map((p) => p[1]))];
/** Open land a hedge may cross: outside the ring, clear of its reach, inside the wall, nothing kept there */
export function hedgeOpen(x: number, z: number) {
  const [wx0, wz0, wx1, wz1] = WORLD_BOUNDS;
  if (x < wx0 + 4 || z < wz0 + 4 || x > wx1 - 4 || z > wz1 - 4) return false;
  if (insideHighway(x, z) || fromHighway(x, z) < HEDGE.highway) return false;
  // (never through the copses on the stadium's old land: stadiumroad.ts, the loop's H21)
  for (const { at, r } of COPSES) if (Math.hypot(x - at[0], z - at[1]) < r + 2.5) return false;
  // (never on or beside the south's own field hedges: south.ts `HEDGES`)
  if (x > SOUTH_BOX[0] - 8 && z > SOUTH_BOX[1] - 8 && x < SOUTH_BOX[2] + 8 && z < SOUTH_BOX[3] + 8)
    for (const line of SOUTH_HEDGES) for (let i = 1; i < line.length; i++) if (segDist([x, z], line[i - 1], line[i]) < 8) return false;
  // (never on the golf course, which no keep holds: golflift.ts)
  if (x > GOLF_RECT[0] - 4 && z > GOLF_RECT[1] - 4 && x < GOLF_RECT[2] + 4 && z < GOLF_RECT[3] + 4) return false;
  // (the air base's fenced ground too, a margin round it: its keep is only its fence's line and what's by it)
  for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) if (inAirbase(x + dx, z + dz)) return false;
  for (const k of keepsNear(x, z)) if (!k.gone && k.hit(x, z, HEDGE.w / 2 + 1)) return false;
  return true;
}

/** A line's points cut into runs over open land, short leftovers dropped, a field gate in each long run */
function runsOf(line: Pt[], seed: number): Pt[][] {
  const runs: Pt[][] = [];
  let run: Pt[] = [];
  const close = () => {
    if (run.length * STEP >= 14) runs.push(run);
    run = [];
  };
  for (const p of line) {
    if (hedgeOpen(p[0], p[1])) run.push(p);
    else close();
  }
  close();
  // (a gate: a gap of `HEDGE.gate` somewhere along each run of forty or more, never at its ends)
  return runs.flatMap((r, i) => {
    if (r.length * STEP < 40) return [r];
    const at = 3 + ((seed * 7 + i * 13) % Math.max(1, r.length - 6));
    const skip = Math.ceil(HEDGE.gate / STEP);
    return [r.slice(0, at), r.slice(at + skip)].filter((q) => q.length >= 2);
  });
}

export const HEDGE_RUNS: Pt[][] = Object.values(HEDGE_SIDES).flatMap(([x0, z0, x1, z1]) => {
  const out: Pt[][] = [];
  let seed = 0;
  // Lines along x every `ACROSS[0]` in z, then lines along z every `ACROSS[1]` in x
  for (let z = z0 + ACROSS[0] * 0.6; z < z1; z += ACROSS[0] + ((seed * 5) % 9) - 4, seed++) {
    const line: Pt[] = [];
    for (let x = x0; x <= x1; x += STEP) line.push([x, z + wander(x, z)]);
    out.push(...runsOf(line, seed));
  }
  for (let x = x0 + ACROSS[1] * 0.55; x < x1; x += ACROSS[1] + ((seed * 3) % 11) - 5, seed++) {
    const line: Pt[] = [];
    for (let z = z0; z <= z1; z += STEP) line.push([x + wander(z, x), z]);
    out.push(...runsOf(line, seed));
  }
  return out;
});

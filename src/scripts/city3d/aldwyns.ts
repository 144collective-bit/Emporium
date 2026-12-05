/*
 * St Aldwyn's (docs/south-plan.md Phase 3, step 3b; the owner's call, 2026-11-16: Victorian Gothic): on the village's
 * hilltop in its churchyard (south.ts `CHURCHYARD`), laid east to west as churches are: the tower and its broach spire
 * at the west end (its tip 22.5 over its base, the owner's figure), the nave, the narrower chancel to the east, a porch
 * on the north side facing the lychgate on Church Road, the path between them (its churchyard's wall, graves and yews:
 * churchyard.ts). DOM-free, tested in tests/aldwyns.test.ts; drawn by village3d.ts.
 */
import { CHURCH_ROAD, type Pt } from './south';
import { southLift } from './southground';
import { cover, type Box } from './southblocks';

type Rect = [number, number, number, number];
const SLAB = 0.15;

/* ---------- The church (its parts as rects, x along the nave, east +x) ---------- */

/** The nave's middle line's z and its parts: each [x0, z0, x1, z1] and its walls' height (to the eaves), its roof's
 * rise over them */
const Z = 462;
export const NAVE: Rect = [-214, Z - 3.2, -199, Z + 3.2];
export const CHANCEL: Rect = [-199, Z - 2.3, -194.2, Z + 2.3];
export const TOWER: Rect = [-218.6, Z - 2.2, -214, Z + 2.2];
export const PORCH: Rect = [-209.4, Z - 3.2 - 2.4, -206.6, Z - 3.2];
export const HEIGHTS = { nave: 4.2, naveRoof: 3.4, chancel: 3.4, chancelRoof: 2.6, tower: 8.6, porch: 2.2, porchRoof: 1.2 };
/** The spire's tip over the church's base (the owner's figure), and its foot (the tower's top) */
export const SPIRE_TIP = 22.5;

/** The church's base: its floor over the hilltop's highest ground under it (a plinth where the ground falls) */
export const PARTS: Rect[] = [NAVE, CHANCEL, TOWER, PORCH];
const corners = (r: Rect): Pt[] => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
export const CHURCH_BASE = SLAB + Math.max(...PARTS.flatMap(corners).map(([x, z]) => southLift(x, z)));
export const CHURCH_LOW = SLAB + Math.min(...PARTS.flatMap(corners).map(([x, z]) => southLift(x, z)));

/* ---------- The way in ---------- */

/** The porch's door (its north face's middle) and where you stand at it */
export const PORCH_DOOR: Pt = [(PORCH[0] + PORCH[2]) / 2, PORCH[1]];
export const DOOR_SPOT: Pt = [PORCH_DOOR[0], PORCH_DOOR[1] - 0.8];
/** The lychgate: on the churchyard's north edge (churchyard.ts `YARD_EDGE`), in line with the porch, facing Church Road down the
 * gap between the rows; its roof's span */
export const LYCHGATE = { at: [PORCH_DOOR[0], 452.6] as Pt, w: 2.6, d: 1.6, h: 2.4 };

/** The path: from Church Road's sidewalk through the lychgate to the porch door */
export const CHURCH_PATH: Pt[] = (() => {
  const x = PORCH_DOOR[0];
  const road = CHURCH_ROAD.pts.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))[1];
  return [[x, road + CHURCH_ROAD.half + 0.8], [x, PORCH_DOOR[1] - 0.5]];
})();
export const PATH_W = 1.3;

/* ---------- Solids ---------- */

/** The church's parts (their tops over its base: not lifted again; the churchyard's own join with the village's chunk:
 * churchyard.ts `CHURCHYARD_SOLIDS`) */
export const CHURCH_SOLIDS: Box[] = [
  ...cover(corners(NAVE), CHURCH_BASE + HEIGHTS.nave + HEIGHTS.naveRoof, 0.6),
  ...cover(corners(CHANCEL), CHURCH_BASE + HEIGHTS.chancel + HEIGHTS.chancelRoof, 0.6),
  ...cover(corners(TOWER), CHURCH_BASE + SPIRE_TIP, 0.6),
  ...cover(corners(PORCH), CHURCH_BASE + HEIGHTS.porch + HEIGHTS.porchRoof, 0.6),
];

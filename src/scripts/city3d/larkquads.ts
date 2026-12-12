/*
 * Larkhill University's old stone (docs/campus-plan.md Phase 3): the Old Quad with its clock tower, the library under
 * its dome, the great hall, and the New Quad open to the river. DOM-free: the numbers, what's solid (solids.ts
 * `SOLIDS`) and where the doors are; larkquads3d.ts draws them in Larkhill's chunk.
 *
 * - **A quad** (`Quad`, `QUADS`) is ranges of two storeys under a pitched roof round a lawn: one along each side it
 *   has (`ranges()`), with gateways through them (`gates`): a passage at the ground, the range carrying on over it.
 *   Walked through from every side (nowhere is a dead end on foot): what's solid is each range but its passages
 *   (`rangeSolids()`).
 * - **The Old Quad** on the middle block, four ranges, a gateway on every side; **the clock tower** (`TOWER`) over
 *   its north gateway onto the road, under the old roof's cap as everything here is.
 * - **The library** (`LIBRARY`) east of it across a paved court (`COURT`): a square block, a portico of columns on
 *   its north front, a copper dome on a drum.
 * - **The great hall** (`HALL`) on the block east of Scholars' Lane: one tall roof, buttresses, a porch on its west
 *   end, a slim spire on the ridge.
 * - **The New Quad** on the south-east block: three ranges, open to the river.
 *
 * Fixed world numbers north of the river, nowhere near the edge. Made-up names only.
 */
import type { Rect } from './larkhill';
import type { Box } from './solids';

type Pt = [number, number];
/** The sidewalks' top (world.ts SLAB): what it all stands on */
export const S = 0.15;
export const UNIVERSITY_NAME = 'Larkhill University';
/** A passage's clear height under a range */
export const PASSAGE = 2.7;

export type Side = 'n' | 's' | 'w' | 'e';
export interface Quad {
  id: string;
  name: string;
  /** The block it stands on (larkhill.ts `LARK_BLOCKS`) */
  block: string;
  /** Its outside */
  rect: Rect;
  /** A range's depth, its eaves over the slab, its roof's rise */
  d: number;
  h: number;
  rise: number;
  /** The sides it has a range on */
  sides: Side[];
  /** Gateways: the side, the middle along it (x for n and s, z for w and e), the width */
  gates: { side: Side; at: number; w: number }[];
}
export const QUADS: Quad[] = [
  {
    id: 'old',
    name: 'The Old Quad',
    block: 'lark-bm',
    rect: [556.5, 20.6, 598.5, 39.4],
    d: 4.4,
    h: 5.2,
    rise: 1.9,
    sides: ['n', 's', 'w', 'e'],
    gates: [
      { side: 'n', at: 577.5, w: 2.6 },
      { side: 's', at: 577.5, w: 2.4 },
      { side: 'w', at: 30, w: 2.4 },
      { side: 'e', at: 30, w: 2.4 },
    ],
  },
  {
    id: 'new',
    name: 'The New Quad',
    block: 'lark-ce',
    rect: [649, 46.6, 681, 61.2],
    d: 4.2,
    h: 5.0,
    rise: 1.7,
    sides: ['n', 'w', 'e'],
    gates: [
      { side: 'n', at: 665, w: 2.6 },
      { side: 'w', at: 55, w: 2.2 },
    ],
  },
];

export interface Range {
  quad: string;
  side: Side;
  rect: Rect;
  /** The way its ridge runs */
  axis: 'x' | 'z';
  /** Its gateways as stretches along its axis */
  gaps: [number, number][];
}
/** A quad's ranges: the north and south ones its whole width, the west and east ones between them (or to its open end) */
export function ranges(q: Quad): Range[] {
  const [x0, z0, x1, z1] = q.rect;
  const [n, s] = [q.sides.includes('n'), q.sides.includes('s')];
  const [za, zb] = [n ? z0 + q.d : z0, s ? z1 - q.d : z1];
  const rects: Record<Side, Rect> = { n: [x0, z0, x1, z0 + q.d], s: [x0, z1 - q.d, x1, z1], w: [x0, za, x0 + q.d, zb], e: [x1 - q.d, za, x1, zb] };
  return q.sides.map((side) => ({
    quad: q.id,
    side,
    rect: rects[side],
    axis: side === 'n' || side === 's' ? 'x' : 'z',
    gaps: q.gates.filter((g) => g.side === side).map((g): [number, number] => [g.at - g.w / 2, g.at + g.w / 2]),
  }));
}
/** A range as the pieces either side of its gateways */
export function pieces(r: Range): Rect[] {
  const [x0, z0, x1, z1] = r.rect;
  const [a, b] = r.axis === 'x' ? [x0, x1] : [z0, z1];
  const cuts = [a, ...r.gaps.flatMap((g) => g), b];
  const out: Rect[] = [];
  for (let k = 0; k < cuts.length; k += 2) out.push(r.axis === 'x' ? [cuts[k], z0, cuts[k + 1], z1] : [x0, cuts[k], x1, cuts[k + 1]]);
  return out;
}
/** A quad's lawn: inside its ranges */
export function lawn(q: Quad): Rect {
  const [x0, z0, x1, z1] = q.rect;
  const has = (s: Side) => (q.sides.includes(s) ? q.d : 0);
  return [x0 + has('w'), z0 + has('n'), x1 - has('e'), z1 - has('s')];
}

/** The clock tower over the Old Quad's north gateway: its foot, its walls' top over the slab, its roof's rise */
export const TOWER = { rect: [575.2, 20.2, 579.8, 25.2] as Rect, h: 9.9, rise: 1.75, gate: QUADS[0].gates[0] };
/** The sundial in the Old Quad's middle */
export const SUNDIAL: Pt = [577.5, 30];

/** The paved court between the Old Quad and the library */
export const COURT: Rect = [598.5, 20.6, 606.5, 39.4];
/** The library: its block, its walls' top, the portico on its north front (its columns' line, how many), the dome */
export const LIBRARY = {
  rect: [606.5, 22.6, 634.5, 39.4] as Rect,
  h: 6.0,
  portico: { x0: 614.5, x1: 626.5, z: 20.7, columns: 6, h: 4.6 },
  dome: { x: 620.5, z: 31, r: 5.0, drum: 1.5, squash: 0.68, lantern: 0.75 },
};
/** The dome's top over the slab */
export const LIBRARY_TOP = LIBRARY.h + LIBRARY.dome.drum + LIBRARY.dome.r * LIBRARY.dome.squash + LIBRARY.dome.lantern;

/** The great hall: its walls, eaves and roof (the ridge along x), the porch on its west end, the spire on the ridge */
export const HALL = {
  rect: [655, 23, 680.5, 37] as Rect,
  h: 6.2,
  rise: 3.6,
  porch: [652.6, 28, 655, 32] as Rect,
  porchH: 3.3,
  buttresses: 6,
  spire: { x: 667.75, h: 1.8 },
};
export const HALL_TOP = HALL.h + HALL.rise + HALL.spire.h;

/** The tallest thing here, over the ground (the test: under the old roof) */
export const QUADS_TOP = S + Math.max(TOWER.h + TOWER.rise, LIBRARY_TOP, HALL_TOP, ...QUADS.map((q) => q.h + q.rise));

/** Where a visitor stands at each door (Phase 7's library opens at its) */
export const QUAD_DOORS = {
  library: { x: (LIBRARY.portico.x0 + LIBRARY.portico.x1) / 2, z: LIBRARY.portico.z - 0.9 },
  hall: { x: HALL.porch[0] - 0.9, z: (HALL.porch[1] + HALL.porch[3]) / 2 },
};

/* ---------- What's solid (solids.ts `SOLIDS`) ---------- */

const boxOf = (r: Rect, h: number): Box => [r[0], r[1], r[2], r[3], h];
const sq = (x: number, z: number, r: number, h: number): Box => [x - r, z - r, x + r, z + r, h];
/** The portico's columns (x) */
export const COLUMNS: number[] = Array.from({ length: LIBRARY.portico.columns }, (_, k) => LIBRARY.portico.x0 + 0.5 + (k * (LIBRARY.portico.x1 - LIBRARY.portico.x0 - 1)) / (LIBRARY.portico.columns - 1));
/** The tower's two piers, either side of the gateway */
export const TOWER_PIERS: Rect[] = (() => {
  const [x0, z0, x1, z1] = TOWER.rect;
  const [g0, g1] = [TOWER.gate.at - TOWER.gate.w / 2, TOWER.gate.at + TOWER.gate.w / 2];
  return [
    [x0, z0, g0, z1],
    [g1, z0, x1, z1],
  ];
})();
export const QUAD_SOLIDS: Box[] = [
  ...QUADS.flatMap((q) => ranges(q).flatMap((r) => pieces(r).map((p) => boxOf(p, q.h + q.rise)))),
  ...TOWER_PIERS.map((p) => boxOf(p, TOWER.h + TOWER.rise)),
  sq(SUNDIAL[0], SUNDIAL[1], 0.45, 1.2),
  boxOf(LIBRARY.rect, LIBRARY.h),
  ...COLUMNS.map((x) => sq(x, LIBRARY.portico.z, 0.28, LIBRARY.portico.h)),
  boxOf(HALL.rect, HALL.h + HALL.rise),
  // (the porch's two side walls: its front is the door)
  [HALL.porch[0], HALL.porch[1], HALL.porch[2], HALL.porch[1] + 0.35, HALL.porchH],
  [HALL.porch[0], HALL.porch[3] - 0.35, HALL.porch[2], HALL.porch[3], HALL.porchH],
  [HALL.porch[0] + 1.2, HALL.porch[1], HALL.porch[2], HALL.porch[3], HALL.porchH],
];

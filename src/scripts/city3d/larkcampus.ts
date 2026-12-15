/*
 * The rest of Larkhill's campus (docs/campus-plan.md Phase 4): Lark Row (the row of bookshops and cafés), the science
 * block with its lecture theatre, the students' union with its café terrace, and the halls of residence. DOM-free:
 * the numbers, what's solid (solids.ts `SOLIDS`) and where the doors are; larkcampus3d.ts draws them in Larkhill's
 * chunk.
 *
 * - **Lark Row** (`ROW`, `SHOPS`) on the north-west block: ten painted shopfronts under one roof line that steps,
 *   facing south onto the second road. Fixed made-up names.
 * - **The science block** (`SCIENCE`) on the north middle block: three floors of glass in a white frame, a small
 *   observatory dome on its roof; a glass link (`LINK`) to the round lecture theatre (`THEATRE`).
 * - **The students' union** (`UNION`) on the north-east block: brick and glass, its café terrace on the south side
 *   (`TERRACE`: tables under parasols).
 * - **The halls of residence** (`HALLS`) on the two south blocks west of the New Quad: five brick houses of three
 *   storeys under slate roofs, named after birds, ways through between them.
 *
 * Everything under the old roof's cap. Fixed world numbers north of the river, nowhere near the edge.
 */
import type { Rect } from './larkhill';
import type { Box } from './solids';

/** The sidewalks' top (world.ts SLAB) */
export const S = 0.15;

/* ---------- Lark Row ---------- */

export interface Shop {
  name: string;
  /** What it is (its front: a café has tables out) */
  kind: 'books' | 'cafe' | 'shop';
  /** Its painted front and its sign's letters */
  paint: string;
  ink: string;
  /** Its walls' top over the slab (the roof line steps) */
  h: number;
}
export const SHOPS: Shop[] = [
  { name: 'LARKHILL BOOKS', kind: 'books', paint: '#2f5d50', ink: '#f3e9c8', h: 5.6 },
  { name: 'QUILL & CRUMB', kind: 'cafe', paint: '#b5533c', ink: '#fff4dc', h: 5.2 },
  { name: 'THE DOG-EARED PAGE', kind: 'books', paint: '#27496d', ink: '#f6e7b0', h: 5.9 },
  { name: 'INKWELL STATIONERS', kind: 'shop', paint: '#5b3a6b', ink: '#f1e6ff', h: 5.4 },
  { name: "THE PORTER'S REST", kind: 'cafe', paint: '#c98b2b', ink: '#2b1d10', h: 5.2 },
  { name: 'GOWN & MORTAR', kind: 'shop', paint: '#1f2a44', ink: '#e8c56a', h: 5.8 },
  { name: 'FOLIO', kind: 'books', paint: '#7a2f3a', ink: '#f8ead0', h: 5.4 },
  { name: 'THE LAMP ROOM', kind: 'cafe', paint: '#2e6f7a', ink: '#fff1b8', h: 5.6 },
  { name: 'LARKHILL CYCLES', kind: 'shop', paint: '#3d6b35', ink: '#f2f2e6', h: 5.2 },
  { name: 'MARGIN NOTES', kind: 'books', paint: '#8a5a2b', ink: '#fbf0d4', h: 5.7 },
];
/** The row: its footprint (the fronts along its south side), a shop's width */
export const ROW = { rect: [490, 5.4, 540, 12.4] as Rect, shop: 5 };
/** A shop's footprint */
export const shopRect = (k: number): Rect => [ROW.rect[0] + k * ROW.shop, ROW.rect[1], ROW.rect[0] + (k + 1) * ROW.shop, ROW.rect[3]];

/* ---------- The science block ---------- */

export const SCIENCE = { name: 'SCIENCE', rect: [556, 1, 600, 12.5] as Rect, floors: 3, floor: 2.8, dome: { x: 566, z: 6.75, r: 2.0 } };
/** Its roof, and the dome's top, over the slab */
export const SCIENCE_H = SCIENCE.floors * SCIENCE.floor + 0.4;
export const SCIENCE_TOP = SCIENCE_H + 0.8 + SCIENCE.dome.r;
/** The glass link to the lecture theatre */
export const LINK = { rect: [600, 4.6, 615.2, 8.9] as Rect, h: 3.6 };
/** The lecture theatre: round, a low cone of a roof */
export const THEATRE = { x: 622, z: 6.75, r: 6.9, h: 6.4, rise: 1.5 };

/* ---------- The students' union ---------- */

export const UNION = { name: "STUDENTS' UNION", rect: [652, 0.2, 678, 8.6] as Rect, h: 6.6 };
/** Its terrace on the south side: the paving, the tables (x, z), the low wall along its outer edge */
export const TERRACE = {
  rect: [652, 8.6, 678, 13.6] as Rect,
  tables: [655.5, 660.5, 665.5, 670.5, 675].map((x, k): [number, number] => [x, k % 2 ? 11.6 : 10.6]),
  wall: { h: 0.6, w: 0.4, gap: [663.5, 666.5] as [number, number] },
};

/* ---------- The halls of residence ---------- */

export interface Hall {
  name: string;
  block: string;
  rect: Rect;
}
/** A hall: three storeys, its eaves and its roof's rise over the slab, its door's porch on the south side */
export const HALL_KIT = { h: 8.1, rise: 1.7, porch: { w: 2.4, d: 1.3, h: 2.9 } };
export const HALLS: Hall[] = [
  { name: 'WREN HOUSE', block: 'lark-cw', rect: [489, 48.2, 513, 57.4] },
  { name: 'FINCH HOUSE', block: 'lark-cw', rect: [518.5, 48.2, 542.5, 57.4] },
  { name: 'HERON HOUSE', block: 'lark-cm', rect: [557, 48.2, 581, 57.4] },
  { name: 'MARTIN HOUSE', block: 'lark-cm', rect: [584.5, 48.2, 608.5, 57.4] },
  { name: 'SWIFT HOUSE', block: 'lark-cm', rect: [612, 48.2, 636, 57.4] },
];
/** A hall's porch (on its south side, in the middle) */
export const porchRect = (h: Hall): Rect => {
  const x = (h.rect[0] + h.rect[2]) / 2;
  return [x - HALL_KIT.porch.w / 2, h.rect[3], x + HALL_KIT.porch.w / 2, h.rect[3] + HALL_KIT.porch.d];
};

/** The tallest thing here, over the ground (the test: under the old roof) */
export const CAMPUS_TOP = S + Math.max(SCIENCE_TOP, THEATRE.h + THEATRE.rise, UNION.h + 0.6, HALL_KIT.h + HALL_KIT.rise, ...SHOPS.map((s) => s.h + 0.5));

/** Where a visitor stands at each door (Phase 7's students' union opens at its) */
export const CAMPUS_DOORS = {
  union: { x: (TERRACE.wall.gap[0] + TERRACE.wall.gap[1]) / 2, z: TERRACE.rect[3] + 0.6 },
  science: { x: (SCIENCE.rect[0] + SCIENCE.rect[2]) / 2 + 6, z: SCIENCE.rect[3] + 0.9 },
};

/* ---------- What's solid (solids.ts `SOLIDS`) ---------- */

const boxOf = (r: Rect, h: number): Box => [r[0], r[1], r[2], r[3], h];
/** The terrace's wall as runs, broken at its gap */
export const TERRACE_WALLS: Rect[] = (() => {
  const [x0, z0, x1, z1] = TERRACE.rect;
  const { w, gap } = TERRACE.wall;
  return [
    [x0, z1 - w, gap[0], z1],
    [gap[1], z1 - w, x1, z1],
    [x0, z0 + 1.6, x0 + w, z1 - w],
    [x1 - w, z0 + 1.6, x1, z1 - w],
  ];
})();
export const CAMPUS_SOLIDS: Box[] = [
  boxOf(ROW.rect, 6.4),
  boxOf(SCIENCE.rect, SCIENCE_H),
  boxOf(LINK.rect, LINK.h),
  [THEATRE.x - THEATRE.r * 0.9, THEATRE.z - THEATRE.r * 0.9, THEATRE.x + THEATRE.r * 0.9, THEATRE.z + THEATRE.r * 0.9, THEATRE.h],
  boxOf(UNION.rect, UNION.h),
  ...TERRACE_WALLS.map((r) => boxOf(r, TERRACE.wall.h)),
  ...HALLS.map((h) => boxOf(h.rect, HALL_KIT.h + HALL_KIT.rise)),
  // (each porch's two posts: its front is the door)
  ...HALLS.flatMap((h) => {
    const [x0, , x1, z1] = porchRect(h);
    return [x0 + 0.1, x1 - 0.1].map((x): Box => [x - 0.1, z1 - 0.2, x + 0.1, z1, HALL_KIT.porch.h]);
  }),
];

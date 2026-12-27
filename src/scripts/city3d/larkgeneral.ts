/*
 * Larkhill General, the hospital on Larkhill's north block (docs/campus-plan.md Phase 2; the block is larkhill.ts
 * `HOSPITAL`, north of the top road, east of the golf club's drive). DOM-free: its numbers, what's solid
 * (solids.ts `SOLIDS`) and where its doors are; larkgeneral3d.ts draws them in Larkhill's chunk.
 *
 * - **The podium** (`PODIUM`): two wide storeys along the road, glass at the ground. The main entrance in the middle of
 *   its south front under a canopy (`ENTRANCE`), the emergency entrance at its west end under a deep canopy on posts
 *   with the ambulance bays before it (`EMERGENCY`), the pharmacy at its east end (`PHARMACY`).
 * - **The ward block** (`WARD`): five floors over the podium, ribbon windows, its lift core at the west end
 *   (`CORE`). The owner's one exception in Larkhill to the old roof's cap (12.5): to about 20 (`GENERAL_TOP`), well
 *   under the Emporium complex's towers and what flies.
 * - **The helipad** (`HELIPAD`) on the ward block's roof, east of the plant.
 * - **The car park** (`CAR_PARK`): three open decks at the block's east end, its stair tower at the corner.
 * - **The garden** (`GARDEN`): the patients', at the west end inside a clipped hedge: paths, a round bed, benches.
 * - **The forecourt** (`FORECOURT`): paved from the sidewalk to the doors; the flower stall by it (`STALL`).
 *
 * Scenery first: the doors are for the place the plan pins in Phase 7 ("coming soon"). Fixed world numbers, north of
 * the river, nowhere near the edge. Made-up names only.
 */
import { HOSPITAL, type Rect } from './larkhill';
import type { Box } from './solids';

/** The sidewalks' top (world.ts SLAB): what it all stands on */
export const S = 0.15;
export const GENERAL_NAME = 'Larkhill General';

const [BX0, BZ0, BX1, BZ1] = HOSPITAL;

/** The podium: its footprint, its height over the slab */
export const PODIUM = { rect: [522, -28.5, 552, -13.5] as Rect, h: 4.6 };
/** The ward block on it: its footprint, floors and a floor's height (its parapet a little over the last) */
export const WARD = { rect: [527, -27.5, 549, -17.5] as Rect, floors: 5, floor: 2.7, parapet: 0.5 };
/** The ward block's roof, over the slab */
export const WARD_TOP = PODIUM.h + WARD.floors * WARD.floor + WARD.parapet;
/** The lift core at its west end, a little proud of the block and over its roof */
export const CORE = { rect: [524.5, -25.5, 527.4, -19.5] as Rect, h: WARD_TOP + 1.2 };
/** The helipad on the roof: its middle, its radius, its deck over the roof */
export const HELIPAD = { x: 542.5, z: -22.5, r: 3.6, lift: 0.9 };
/** The roof's plant, west of the pad */
export const PLANT: Rect[] = [
  [529, -26, 533, -23],
  [529.5, -21.5, 532, -19.5],
];
/** The tallest thing here, over the ground (the test: about 20) */
export const GENERAL_TOP = S + CORE.h;

/** The main entrance: the middle of its doors on the podium's south front, its canopy's reach and half width */
export const ENTRANCE = { x: 540, z: PODIUM.rect[3], reach: 2.6, half: 3.4, h: 2.95 };
/** The emergency entrance: its canopy (on posts) off the podium's west end's south front, the bays before it */
export const EMERGENCY = { canopy: [522.5, PODIUM.rect[3], 532.5, -9.6] as Rect, h: 3.5, bays: 3 };
/** The pharmacy's shopfront on the south front, at the east end */
export const PHARMACY = { x0: 546.2, x1: 551.4 };
/** The forecourt's paving, from the sidewalk to the doors */
export const FORECOURT: Rect = [521, PODIUM.rect[3], 553, BZ1];
/** The flower stall by the forecourt */
export const STALL = { rect: [549.2, -9.4, 551.8, -8.0] as Rect, h: 2.3 };

/** The car park: its decks' footprint, a deck's height, how many (the top one open to the sky), its stair tower */
export const CAR_PARK = { rect: [555.5, -28.5, 567.5, -10.5] as Rect, deck: 2.5, decks: 3, parapet: 0.9, stair: [564.6, -13.4, 567.5, -10.5] as Rect, stairH: 9.2 };
/** Its way in, on the south side (x from, to) */
export const CAR_PARK_GATE: [number, number] = [557.2, 561.8];

/** The garden: inside its hedge, the round bed in its middle, its benches (x, z, the way each faces) */
export const GARDEN = {
  rect: [508.6, -28.6, 520, -9.2] as Rect,
  hedge: { w: 0.5, h: 0.7 },
  bed: { x: 514.3, z: -19, r: 1.7 },
  /** The gaps in the hedge: one onto the forecourt (east), one onto the sidewalk (south) */
  gaps: { east: [-20.4, -17.6] as [number, number], south: [513, 515.6] as [number, number] },
  benches: [
    [511, -22.5, Math.PI / 2],
    [517.6, -15.5, -Math.PI / 2],
    [511.6, -12.5, 0],
    [517, -26.2, Math.PI],
  ] as [number, number, number][],
  trees: [
    [510.6, -26.6, 1.15],
    [518.2, -22.4, 1],
    [510.4, -16.6, 1.05],
    [518.4, -11.6, 0.95],
    [514.3, -19, 1.25],
  ] as [number, number, number][],
};

/** Where a visitor stands at each way in (Phase 7's place opens at the main one) */
export const GENERAL_DOORS = {
  main: { x: ENTRANCE.x, z: ENTRANCE.z + 1.2 },
  emergency: { x: 527.5, z: PODIUM.rect[3] + 1.2 },
};

/* ---------- What's solid (solids.ts `SOLIDS`) ---------- */

const boxOf = (r: Rect, h: number): Box => [r[0], r[1], r[2], r[3], h];
const sq = (x: number, z: number, r: number, h: number): Box => [x - r, z - r, x + r, z + r, h];
/** The emergency canopy's posts, at its two outer corners */
export const CANOPY_POSTS: [number, number][] = [
  [EMERGENCY.canopy[0] + 0.3, EMERGENCY.canopy[3] - 0.3],
  [EMERGENCY.canopy[2] - 0.3, EMERGENCY.canopy[3] - 0.3],
];
/** The main canopy's two posts */
export const ENTRANCE_POSTS: [number, number][] = [-1, 1].map((s): [number, number] => [ENTRANCE.x + s * (ENTRANCE.half - 0.25), ENTRANCE.z + ENTRANCE.reach - 0.25]);
/** The garden's hedge as runs (x0, z0, x1, z1), broken at its gaps */
export const HEDGES: Rect[] = (() => {
  const [x0, z0, x1, z1] = GARDEN.rect;
  const w = GARDEN.hedge.w;
  const { east, south } = GARDEN.gaps;
  return [
    [x0, z0, x1, z0 + w],
    [x0, z0, x0 + w, z1],
    [x1 - w, z0, x1, east[0]],
    [x1 - w, east[1], x1, z1],
    [x0, z1 - w, south[0], z1],
    [south[1], z1 - w, x1, z1],
  ];
})();
export const GENERAL_SOLIDS: Box[] = [
  boxOf(PODIUM.rect, WARD_TOP),
  boxOf(CORE.rect, CORE.h),
  boxOf(CAR_PARK.rect, CAR_PARK.deck * CAR_PARK.decks + CAR_PARK.parapet),
  boxOf(CAR_PARK.stair, CAR_PARK.stairH),
  ...CANOPY_POSTS.map(([x, z]) => sq(x, z, 0.16, EMERGENCY.h)),
  ...ENTRANCE_POSTS.map(([x, z]) => sq(x, z, 0.12, ENTRANCE.h)),
  boxOf(STALL.rect, STALL.h),
  ...HEDGES.map((r) => boxOf(r, GARDEN.hedge.h)),
  sq(GARDEN.bed.x, GARDEN.bed.z, GARDEN.bed.r * 0.8, 0.5),
];

/** The block it all stands on (the test: everything inside it) */
export const GENERAL_BLOCK: Rect = [BX0, BZ0, BX1, BZ1];

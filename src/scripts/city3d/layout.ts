/*
 * The city's street plan, in world units (1 = one map tile, about 1.8 m:
 * Degen is about one tile tall). Shared by the 3D city and the game
 * server, so keep it free of the DOM and of scene code.
 *
 * Streets are sized for real cars: lanes 1.7 wide (a car is about 1 wide
 * and 2.5 long), with a 0.8 sidewalk along every block.
 * - Streets (the cross streets through downtown, and the diagonals): one
 *   lane each way.
 * - Avenues (the ring round downtown, and the south bank road): two lanes
 *   each way with a median.
 *
 * Downtown (0-60 on both axes, inside the ring) is crossed by two straight
 * streets each way (`CORE_ROADS`, at 17 and 43), which carry on out past the
 * ring between the districts. Three diagonals run in from the ring's corners
 * and the blocks between are cut into lots, infill and squares
 * (downtown.ts, streetplan.ts). Districts and the extra lots sit on lines
 * centred on downtown's thirds (`BLOCKS`).
 *
 * The landmarks were drawn on an older grid (blocks at 0, 11 and 22):
 * `design()` moves a point drawn there onto the landmark's lot today
 * (`SEATS`), so landmark code and the data that mirrors it (collision boxes,
 * doors, dummies) keep their original numbers.
 */

/** Block size (the lot, without its sidewalk) */
export const BS = 9;
export const LANE = 1.7;
/** Sidewalk round every block and district */
export const WALK_W = 0.8;
/** Raised strip down the middle of an avenue */
export const MEDIAN = 0.6;
export const AVENUE_GAP = 9;

export interface Road {
  /** Centre line (x for a north-south road, z for an east-west one) */
  c: number;
  /** Half the asphalt's width */
  half: number;
  /** Lanes each way */
  lanes: 1 | 2;
}
const street = (c: number): Road => ({ c, half: LANE, lanes: 1 });
const avenue = (c: number): Road => ({ c, half: MEDIAN / 2 + 2 * LANE, lanes: 2 });

/** Downtown's size: 0-60 on both axes, inside the ring avenues */
export const DOWNTOWN = 60;
const CORE_END = DOWNTOWN;
/** The middle of downtown */
export const CENTER_XZ = { x: CORE_END / 2, z: CORE_END / 2 };
/** The straight streets crossing downtown (x for north-south, z for east-west); they get traffic lights where they cross */
export const CORE_ROADS = [17, 43];
/** Downtown's thirds, between the ring and the cross streets: 0-14.5, 19.5-40.5, 45.5-60 (lots, sidewalks off) */
export const THIRDS: [number, number][] = [
  [0, CORE_ROADS[0] - LANE - WALK_W],
  [CORE_ROADS[0] + LANE + WALK_W, CORE_ROADS[1] - LANE - WALK_W],
  [CORE_ROADS[1] + LANE + WALK_W, CORE_END],
];
/** The lines the districts and the extra lots sit on (their x or z origins): 9-wide lots centred on downtown's thirds */
export const BLOCKS = THIRDS.map(([a, b]) => (a + b) / 2 - BS / 2); // 2.75, 25.5, 48.25

/** The ring avenues round downtown: west / north at -4.5, east / north bank at 64.5 */
export const RING_LO = -AVENUE_GAP / 2;
export const RING_HI = CORE_END + AVENUE_GAP / 2;
/** District blocks beyond the ring: their near edges sit one avenue out */
export const OUTER_LO = -AVENUE_GAP - BS; // -18
export const OUTER_HI = CORE_END + AVENUE_GAP; // 69

/** How wide the river runs (the owner had it widened five times over, from 3, then four times again, to 60: docs/river-plan.md) */
export const RIVER_W = 60;
/** The river, south of the north-bank avenue, with a 2-wide promenade either side */
export const RIVER: [number, number] = [RING_HI + AVENUE_GAP / 2 + 2, RING_HI + AVENUE_GAP / 2 + 2 + RIVER_W]; // 71-86
/**
 * How far everything south of the river moved when it was widened (from 3 to
 * `RIVER_W`). Places on the south bank written in fixed numbers (the Fight
 * Club, South Square, the airport) add it, so they kept their place on the bank.
 */
export const SOUTH_SHIFT = RIVER_W - 3;
/**
 * How far everything south of the river moved when it went from 15 to `RIVER_W` (the owner's call, four times as
 * wide). Places south of it written in fixed numbers after the first widening (The Trenches, the metro's south
 * end) add it; those from before add `SOUTH_SHIFT`, which carries both.
 */
export const WIDEN = RIVER_W - 15;
/** The south bank avenue, past the river and its riverside walk */
export const SOUTH_ROAD = RIVER[1] + 2.3 + AVENUE_GAP / 2 - WALK_W; // 92
/** Where the south row of districts starts */
export const SOUTH_ROW = SOUTH_ROAD + AVENUE_GAP / 2; // 96.5

/**
 * The districts round the core, one 9 x 9 pad each on its landscaped block
 * (x, z of the pad's corner; outer.ts PADS). North, west and east frame the
 * core; the south row sits across the river on the south bank avenue. They
 * were Build mode's plots until it was retired (the owner's call); the land
 * stays where it was.
 */
const COLUMNS = [OUTER_LO, ...BLOCKS, OUTER_HI];
export const DISTRICTS: { id: string; name: string; ox: number; oz: number }[] = [
  ...COLUMNS.map((ox, i) => ({ id: `N${i + 1}`, name: `North ${i + 1}`, ox, oz: OUTER_LO })),
  ...BLOCKS.map((oz, i) => ({ id: `W${i + 1}`, name: `West ${i + 1}`, ox: OUTER_LO, oz })),
  ...BLOCKS.map((oz, i) => ({ id: `E${i + 1}`, name: `East ${i + 1}`, ox: OUTER_HI, oz })),
  ...COLUMNS.map((ox, i) => ({ id: `S${i + 1}`, name: `South ${i + 1}`, ox, oz: SOUTH_ROW })),
];

/** The garage's lot on the south bank, east of the south row (S5), facing the south bank avenue */
export const GARAGE = { ox: OUTER_HI + BS + 4, oz: SOUTH_ROW }; // 82-91 x 141.5-150.5
/** The market square, east of the East districts, facing the north bank avenue (across the river from the garage) */
export const MARKET = { ox: OUTER_HI + BS + 4, oz: BLOCKS[2] }; // 82-91 x 48.25-57.25
/** Makers' Row: four units of your own, north of the market square across the street */
export const UNITS = { ox: OUTER_HI + BS + 4, oz: BLOCKS[1] }; // 82-91 x 25.5-34.5
/** The big lots (Phase 4, bought with Dorras): three 9 x 9 lots east of Makers' Row and the market */
export const BIG_LOTS = [0, 1, 2].map((k) => ({ ox: UNITS.ox + BS + 5, oz: BLOCKS[k] })); // 96-105
/** Lots outside the core and the districts (raised and paved like a block, with a sidewalk round) */
export const EXTRA_LOTS = [GARAGE, MARKET, UNITS, ...BIG_LOTS];

/** Liberty Bridge, the footbridge from beside West 3 over both river avenues and the river to beside South 1 (liberty.ts): its centre line, just west of the two plots */
export const FOOTBRIDGE_X = OUTER_LO - 5.5; // -23.5

/** Roads running north-south, at these x */
export const NS_ROADS: Road[] = [avenue(RING_LO), ...CORE_ROADS.map(street), avenue(RING_HI)];
/**
 * The north-south roads that cross the river on a bridge (river plan step 1: only the east ring avenue, the metro's;
 * the others end at the bank avenues). Each of the others is two streets in the plan: `ns<i>` north of the river and
 * `ns<i>s` south of it (`nsStreet()`).
 */
export const BRIDGED_NS = [NS_ROADS.length - 1];
/**
 * The north-south streets that stop at the Parkway (the owner's call: the mall's land north of downtown,
 * docs/mall-plan.md): road i's north end, a hair inside the Parkway's line (streetplan.ts ends each exactly at its
 * crossing). The others run on to the world's edge.
 */
export const SHORT_NS: Record<number, number> = { 1: -39, 2: -39 };
/** Does north-south road `i` run at z (the short ones not north of the Parkway) */
/** ...and where the south's two side streets end, bent in to the re-laid estate (docs/south-plan.md Phase 1b, the
 * owner's pick: ns1s into Endswood Road, ns2s into Marsh Lane, south.ts; their straight runs end at their bends) */
export const NS_SOUTH_END: Record<number, number> = { 1: 350, 2: 358 };
/**
 * The Emporium complex's car-free stretches (docs/emporium-plan.md Phase 1, the owner's call, 2026-11-28): downtown's
 * two north-south cross streets between the east-west ones, and the south east-west one between them, paved into one
 * plaza with the hangout square. Each road's stretch (along it) is closed from crossing to crossing; the piece past it
 * is a street of its own, `ns<i>p` / `ew<i>p` (`nsStreet()`, `ewStreet()`).
 */
export const CAR_FREE: { ns: Record<number, [number, number]>; ew: Record<number, [number, number]> } = {
  ns: { 1: [CORE_ROADS[0], CORE_ROADS[1]], 2: [CORE_ROADS[0], CORE_ROADS[1]] },
  ew: { 2: [CORE_ROADS[0], CORE_ROADS[1]] },
};
/** Is road `i` along `axis` closed to cars at `v` (along it), strictly between its stretch's crossings */
export const carFree = (axis: 'ns' | 'ew', i: number, v: number) => i in CAR_FREE[axis] && v > CAR_FREE[axis][i][0] + 1e-6 && v < CAR_FREE[axis][i][1] - 1e-6;
export const nsRuns = (i: number, z: number) => (!(i in SHORT_NS) || z > SHORT_NS[i]) && (!(i in NS_SOUTH_END) || z <= NS_SOUTH_END[i]) && !carFree('ns', i, z);
/**
 * The Neon Mile (docs/strip-plan.md Phase 1, strip.ts): downtown's two small east-west roads (`ew1`, `ew2`) stop at
 * the Parkway's east side (x, a hair inside its line: streetplan.ts ends each exactly at its crossing) and start again
 * at the Strip's east road (`STRIP_EAST_X`), its boulevard between them. The east pieces are `ew<i>e`.
 */
export const STRIP_EAST_X = 252;
export const STRIP_GAP: Record<number, [number, number]> = { 1: [123.09, STRIP_EAST_X], 2: [123.96, STRIP_EAST_X] };
/** Does east-west road `i` run at x (not across the Strip) */
export const ewRuns = (i: number, x: number) => (!(i in STRIP_GAP) || x <= STRIP_GAP[i][0] + 0.01 || x >= STRIP_GAP[i][1] - 1e-6) && !carFree('ew', i, x);
/** The plan's id for east-west road `i` at x (its east piece's, past the Strip) */
export const ewStreet = (i: number, x: number) => (i in STRIP_GAP && x >= STRIP_GAP[i][1] - 1e-6 ? `ew${i}e` : i in CAR_FREE.ew && x >= CAR_FREE.ew[i][1] - 1e-6 ? `ew${i}p` : `ew${i}`);
/** The Strip's boulevard (strip.ts): its line (z), half its paved width, its planted median's width */
export const STRIP_BLVD = { z: 30, half: 5.4, median: 4 };
/** The plan's id for north-south road `i` at z (its south half's, past the river, where it has no bridge) */
export const nsStreet = (i: number, z: number) => (BRIDGED_NS.includes(i) || z < (RIVER[0] + RIVER[1]) / 2 ? (i in CAR_FREE.ns && z >= CAR_FREE.ns[i][1] - 1e-6 ? `ns${i}p` : `ns${i}`) : `ns${i}s`);
/** Roads running east-west, at these z (the south bank avenue only runs east-west) */
export const EW_ROADS: Road[] = [avenue(RING_LO), ...CORE_ROADS.map(street), avenue(RING_HI), avenue(SOUTH_ROAD)];

/** A test run's own world size (scripts/test.mjs: `WORLD_EXT=-940,980 npm test`), unset in the site */
declare const __WORLD_EXT__: [number, number] | undefined;
/**
 * The world, edge to edge: grass, the river and every road run all the way. Room
 * to grow the city into; nothing is built past the districts and the garage yet.
 * The one place the world's size is set (growth plan Phase 5): everything that
 * reads the edge reads it from here, and the tests run at a bigger size too
 * (`npm run test:wide`, -940 to 980). Phase 6 moved it out from -200 to 240
 * (440 across) to -420 to 460, Phase 10 to -680 to 720 (1,400 across).
 */
export const EXT: [number, number] = typeof __WORLD_EXT__ !== 'undefined' ? __WORLD_EXT__ : [-680, 720];
/** The built-up part: traffic loops here and the outskirts' trees fill round it */
export const CITY_EXT: [number, number] = [-80, 140 + SOUTH_SHIFT];
/** How far past the edge the wall's inner face stands (wall.ts `WALL.out`, docs/wall-plan.md: where the grass ended) */
export const WALL_OUT = 80;
/** How far short of the wall's inner face walking and driving stop (the wall is solid too: wall.ts `WALL_SOLIDS`) */
export const WALL_MARGIN = 1;
/**
 * How far you can walk or drive: x0, z0, x1, z1. Since the wall plan's Phase 3 (the owner's call: "walk to the wall")
 * the wall's foot, `WALL_MARGIN` inside its inner face; the strip past `EXT` is grass to it
 */
export const WORLD_BOUNDS: [number, number, number, number] = [EXT[0] - WALL_OUT + WALL_MARGIN, EXT[0] - WALL_OUT + WALL_MARGIN, EXT[1] + WALL_OUT - WALL_MARGIN, EXT[1] + WALL_OUT - WALL_MARGIN];

/** Lane centres of a road, with the direction traffic runs (+1 / -1 along the road's axis) */
export function laneCentres(r: Road, axis: 'x' | 'z'): { coord: number; dir: 1 | -1 }[] {
  const out: { coord: number; dir: 1 | -1 }[] = [];
  const inner = r.lanes === 2 ? MEDIAN / 2 : 0;
  for (let k = 0; k < r.lanes; k++) {
    const off = inner + LANE * (k + 0.5);
    // Drive on the right: along +x on the +z side; along +z on the -x side
    if (axis === 'x') out.push({ coord: r.c + off, dir: 1 }, { coord: r.c - off, dir: -1 });
    else out.push({ coord: r.c - off, dir: 1 }, { coord: r.c + off, dir: -1 });
  }
  return out;
}

/* ---------- The landmarks' drawing grid ---------- */

/** Which old block (0, 11 or 22) a coordinate drawn on the old grid belongs to (its lot, its sidewalk and half the street past it) */
const oldBlock = (v: number) => (v < 10 ? 0 : v < 21 ? 11 : 22);

/**
 * Where each landmark's old block (x, z origin on the old grid) sits today:
 * its lot's origin. Every landmark's front (its door side) faces south (+z):
 * onto a street, or onto a walk-only courtyard lane open to one.
 */
export const SEATS: Record<string, [number, number]> = {
  '11,11': [25.5, 31.5], // the Emporium: the centre block, its front on the south cross street
  '11,0': [20.5, 5.5], // the Signal tower and
  '22,0': [31.5, 5.5], // the Apartments, side by side in the north block with an alley between
  '0,22': [5.5, 19.5], // the Post office (its front on a courtyard lane) and
  '0,11': [5.5, 31.5], // the Vault, in the west block
  '22,11': [45.5, 19.5], // Drop 001 (on a courtyard lane) and
  '11,22': [45.5, 31.5], // the Workshop, in the east block
  '22,22': [48, 48], // the Armoury: the south-east block
  '0,0': [3, 3], // (the old park, not drawn any more)
};

/** How far a landmark drawn in the old block at (bx, bz) moves */
export function seat(bx: number, bz: number): [number, number] {
  const [ox, oz] = SEATS[`${oldBlock(bx)},${oldBlock(bz)}`];
  return [ox - oldBlock(bx), oz - oldBlock(bz)];
}
/** A point drawn on the landmarks' old grid, on its lot today */
export const design = (x: number, z: number): [number, number] => {
  const [dx, dz] = seat(x, z);
  return [x + dx, z + dz];
};
/** The gun store counter in the Armoury (solids.ts; the game server checks who gears up at it) */
export const RACK = (([x, z]) => ({ x, z }))(design(24.7, 27.95));
/** An x0, z0, x1, z1, (height) box drawn on the old grid: moved whole, by the block its centre is in */
export function designBox<B extends number[]>(b: B): B {
  const [dx, dz] = seat((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
  const out = [...b] as B;
  out[0] += dx;
  out[2] += dx;
  out[1] += dz;
  out[3] += dz;
  return out;
}

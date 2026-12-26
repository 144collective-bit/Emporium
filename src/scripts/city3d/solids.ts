/*
 * The city's collision boxes, shared by walk mode (and its camera) and the
 * multiplayer game server (shots and movement checks). Keep this file free of
 * the DOM and of scene code so the server can bundle it.
 *
 * They mirror landmarks.ts: when a landmark moves or changes size, update here.
 * Like the landmarks they're written on the landmarks' drawing grid and moved
 * onto today's streets with `designBox()` (layout.ts).
 */
import { SUN_SOLIDS } from './sunridge';
import { SUNPLACE_SOLIDS } from './sunplaces';
import type { SpotId } from '../../lib/city';
import { DUMMIES } from './weapons';
import { BIG_LOTS, BS, GARAGE, MARKET, UNITS, design, designBox } from './layout';
import { ALLEYS, ALLEY_PROPS, BOLLARD_R, INFILL, PLAZA_BOLLARDS, SQUARE } from './downtown';
import { COMPLEX_DOORS, EMPORIUM_DOOR, centreSolids, podiumSolids } from './complex';
import { SQUARE_SOLIDS } from './outer';
import { AIRPORT_SOLIDS } from './airfield';
import { LIBERTY_SOLIDS } from './liberty';
import { HARBOUR_SOLIDS } from './harbour';
import { BAGS, BLEACHERS, COUNTER, LOCKERS, POSTS, POST_R, SHED, SIGN } from './fightsite';
import type { LotKind, UnitKind } from './tycoon';
import { BoxGrid } from './boxgrid';
import { METRO_SOLIDS } from './metro';
import { DECK_CAMERA, PIER_SOLIDS } from './viapiers';
import { UNDER_SOLIDS } from './viadress';
import { SWING_SOLIDS } from './swingbridge';
import { PROJECT_SOLIDS } from './projects';
import { COMMONS_SOLIDS } from './commons';
import { GRIT_SOLIDS } from './grit';
import { STREETWALL_SOLIDS } from './streetwall';
import { AVENUE_SOLIDS } from './avenue';
import { RIVERSIDE_SOLIDS } from './riverside';
import { YARD_SOLIDS } from './serviceyards';
import { WATERFRONT_SOLIDS } from './waterfront';
import { NIGHT_MARKET_SOLIDS } from './nightmarket';
import { WESTLAKE_SOLIDS } from './westlake';
import { GARDEN_SOLIDS } from './gardens';
import { CITYHALL_SOLIDS, FLAG_SOLIDS, FLANK_SOLIDS, FOUNTAIN_SOLIDS } from './civic';
import { PLAZA_SOLIDS } from './plaza';
import { HIGHRISE_SOLIDS } from './highrise';
import { KERBSIDE_SOLIDS } from './kerbside';
import { STREETLEVEL_SOLIDS } from './streetlevel';
import { STREETLIFE_SOLIDS } from './streetlife';
import { WHEEL_SOLIDS } from './wheel';
import { MALL_SOLIDS } from './mall';
import { CORAL_SOLIDS } from './coral';
import { ESTATE_SOLIDS } from './estates';
import { MANSION_SOLIDS } from './mansions';
import { SITE_SOLIDS } from './crestsites';
import { golfSolids } from './golflift';
import { PORT_SOLIDS } from './docksport';
import { GENERAL_SOLIDS } from './larkgeneral';
import { QUAD_SOLIDS } from './larkquads';
import { CAMPUS_SOLIDS } from './larkcampus';
import { GREEN_SOLIDS } from './larkgreen';
import { RESORT_SOLIDS } from './resorts';
import { MARK_SOLIDS } from './stripmarks';
import { MONO_SOLIDS } from './monorail';
import { SOUTHFIELD_SOLIDS } from './southfield';
import { LOT9_SOLIDS } from './lot9';
import { AIRBASE_SOLIDS, AIRFIELD_SOLIDS, BASE_SOLIDS } from './airbase';
import { ENDS_SOLIDS } from './endswood';
import { IRON_SOLIDS } from './industry';
import { HALL_SOLIDS, YARD_SOLIDS as POWER_YARD_SOLIDS } from './ironpower';
import { WATER_SOLIDS } from './ironwater';
import { WORKS_SOLIDS as IRON_WORKS_SOLIDS } from './ironworks';
import { SCRAP_SOLIDS } from './ironscrap';
import { FLOOD_SOLIDS as IRON_FLOOD_SOLIDS } from './ironlamps';
import { BLOCK_SOLIDS as SOUTH_BLOCK_SOLIDS } from './southblocks';
import { SKY_COVER } from './southsky';
import { YARD_SOLIDS as ENDS_YARD_SOLIDS } from './southyard';
import { TERRACE_GROUND_SOLIDS, TERRACE_SOLIDS } from './southterraces';
import { CHURCH_SOLIDS } from './aldwyns';
import { SHOP_SOLIDS } from './highroad';
import { REC_SOLIDS } from './rec';
import { HOME_SOLIDS } from './home';
import { FRINGE_SOLIDS } from './fringes';
import { NORTH_SOLIDS } from './uptownnorth';
import { MALL_INSIDE_SOLIDS } from './mallinside';
import { LINK_WALLS } from './malllink';
import { COURT_INSIDE_SOLIDS } from './courtinside';
import { UPTOWN_SITE_SOLIDS } from './uptownsites';
import { SKYDECK_SOLIDS } from './skydeck';
import { hillsAlong } from './terrain';
import { southLift } from './southground';
/** A box's top lifted by the ground under its middle (0 off the south's rolling ground) */
const onGround = (boxes: Box[]): Box[] => boxes.map((b) => {
  const l = southLift((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
  return l === 0 ? b : [b[0], b[1], b[2], b[3], b[4] + l];
});
import { rollsAlong } from './rolls';
import { VERGE_SOLIDS } from './verges';
import { FLOOD_SOLIDS, WALL_SOLIDS } from './wall';

/** x0, z0, x1, z1, height */
export type Box = [number, number, number, number, number];

/** Training dummies: Degen walks round them */
export const DUMMY_SOLIDS = DUMMIES.map(([x, z]): Box => [x - 0.3, z - 0.3, x + 0.3, z + 0.3, 1.3]);

/** The Armoury compound's blast walls (the design grid's numbers; open at the checkpoint) */
const BLAST_WALLS: Box[] = [
  [22.55, 22.475, 30.45, 22.975, 1.6],
  [22.475, 22.55, 22.975, 30.45, 1.6],
  [30.025, 22.55, 30.525, 30.45, 1.6],
  [22.55, 30.025, 24.9, 30.525, 1.6],
  [28.3, 30.025, 30.45, 30.525, 1.6],
];
/** ...where they stand: climbed over (docs/climb-plan.md Phase 1, vault.ts) */
export const ARMOURY_WALLS: Box[] = BLAST_WALLS.map(designBox);

/** Everything you can't walk through, matching landmarks.ts (on its drawing grid). Height is for the camera. */
// (the Vault, Drop 001, the Workshop and the post office moved into the complex's side podiums, docs/emporium-plan.md
// Phase 2: their solids are complex.ts `podiumSolids()`; the Emporium's, its centre, Phase 3: `centreSolids()`)
const DRAWN: Box[] = [
  // (the old Emporium went with the complex's centre, Phase 3: its solids are complex.ts `centreSolids()`)
  [11.7, 4.5, 15.7, 8.05, 2.6], // signal studio
  [16.0, 2.2, 18.4, 4.6, 13.5], // signal tower
  // The Armoury compound: blast walls (open at the checkpoint), watchtowers, the checkpoint,
  // the gun store and its counter, vehicles, supplies
  ...BLAST_WALLS,
  [22.5, 22.5, 23.4, 23.4, 2.6], // watchtowers
  [29.6, 22.5, 30.5, 23.4, 2.6],
  [22.5, 29.6, 23.4, 30.5, 2.6],
  [29.6, 29.6, 30.5, 30.5, 2.6],
  [24.95, 29.75, 25.85, 30.45, 1.4], // checkpoint booth
  [25.78, 30.18, 26.14, 30.4, 2.4], // gantry post and barrier post
  [28.06, 30.18, 28.4, 30.4, 2.4], // gantry post and barrier rest
  [23.3, 23.3, 27.9, 26.9, 2.8], // the gun store
  [23.85, 27.1, 25.55, 27.55, 0.7], // its counter
  [28.62, 24.55, 29.68, 26.25, 1.0], // tank
  [28.95, 28.05, 29.65, 29.15, 0.9], // jeep
  [28.1, 22.95, 30.05, 24.35, 1.4], // supply crates under the netting
  [23.05, 29.35, 23.8, 29.85, 0.6], // drums
  [23.3, 27.95, 23.55, 28.95, 0.7], // helmet rack
  [22.7, 0.9, 26.1, 4.3, 7.6], // apartments A
  [26.9, 1.5, 30.3, 5.3, 8.4], // apartments B and billboard
];
/**
 * The garage on the south bank (garage.ts draws it; it's outside the core, so no drawing grid):
 * the workshop building, the showroom turntable on the forecourt with your car on it, and the
 * office door where its menu opens.
 */
export const GARAGE_SITE = {
  building: [GARAGE.ox + 0.4, GARAGE.oz + 3.7, GARAGE.ox + 8.6, GARAGE.oz + 8.6, 2.9] as Box,
  turntable: { x: GARAGE.ox + 2.9, z: GARAGE.oz + 1.85, r: 1.6 },
  door: { x: GARAGE.ox + 7.4, z: GARAGE.oz + 3.1 },
  tyres: { x: GARAGE.ox + 5.5, z: GARAGE.oz + 3.25 },
};
const T = GARAGE_SITE.turntable;
/** The turntable with your car on it (your own car ignores it: it drives off from there) */
export const TURNTABLE_BOX: Box = [T.x - 1.5, T.z - 1.5, T.x + 1.5, T.z + 1.5, 1.1];
const GARAGE_SOLIDS: Box[] = [
  GARAGE_SITE.building,
  TURNTABLE_BOX,
  [GARAGE_SITE.tyres.x - 0.3, GARAGE_SITE.tyres.z - 0.3, GARAGE_SITE.tyres.x + 0.3, GARAGE_SITE.tyres.z + 0.3, 0.8],
];
/**
 * The market square (market.ts draws it): two rows of four stalls either side of an east-west
 * aisle, under a MARKET gantry at the west end. Stall 0 (north row, nearest the city) is yours;
 * STALL_SPOT is where you stand, in front of its counter, to run it.
 */
const STALL_W = 1.8;
const STALL_D = 1.5;
export const MARKET_SITE = {
  stalls: [0, 1].flatMap((row) =>
    [0, 1, 2, 3].map((k) => {
      const x = MARKET.ox + 0.45 + k * (STALL_W + 0.3) + STALL_W / 2;
      // North row faces south (+z) into the aisle; south row faces north
      const z0 = row === 0 ? MARKET.oz + 0.6 : MARKET.oz + 8.4 - STALL_D;
      return { x, z: z0 + STALL_D / 2, w: STALL_W, d: STALL_D, facing: row === 0 ? 1 : -1 };
    })
  ),
  gantry: { x: MARKET.ox + 0.2, z0: MARKET.oz + 2.4, z1: MARKET.oz + 6.6 },
  /** The pole at the aisle's east end that holds up the string lights */
  pole: { x: MARKET.ox + 8.8, z: MARKET.oz + 4.5 },
};
/** Your stall, and where you stand to run it */
export const MY_STALL = MARKET_SITE.stalls[0];
export const STALL_SPOT = { x: MY_STALL.x, z: MY_STALL.z + MY_STALL.d / 2 + 0.55 };
const MARKET_SOLIDS: Box[] = [
  ...MARKET_SITE.stalls.map((t): Box => [t.x - t.w / 2, t.z - t.d / 2, t.x + t.w / 2, t.z + t.d / 2, 2.1]),
  ...[MARKET_SITE.gantry.z0, MARKET_SITE.gantry.z1].map((z): Box => [MARKET_SITE.gantry.x - 0.1, z - 0.1, MARKET_SITE.gantry.x + 0.1, z + 0.1, 2.9]),
  [MARKET_SITE.pole.x - 0.08, MARKET_SITE.pole.z - 0.08, MARKET_SITE.pole.x + 0.08, MARKET_SITE.pole.z + 0.08, 2.6],
];
/**
 * Makers' Row (units.ts draws it): four units, 4.1 x 4.1, two either side of a cross path. The
 * north row faces the street to the north, the south row the street to the south (toward the
 * market). A unit is drawn in its own numbers: u across its front, v back from it. What stands on
 * it depends on what it's built as, so its footprints come from unitSolids(); `door` is where you
 * stand to run it.
 */
export const UNIT_SIZE = 4.1;
export const UNIT_SITE = [0, 1, 2, 3].map((i) => {
  const col = i % 2;
  const row = Math.floor(i / 2);
  const x0 = UNITS.ox + col * (UNIT_SIZE + 0.8);
  const z0 = UNITS.oz + row * (UNIT_SIZE + 0.8);
  /** -1: the front faces -z (north); +1: +z (south) */
  const facing = row === 0 ? -1 : 1;
  const at = (u: number, v: number): [number, number] => [x0 + u, facing < 0 ? z0 + v : z0 + UNIT_SIZE - v];
  const [dx, dz] = at(UNIT_SIZE / 2, 0.3);
  return { i, x0, z0, facing, at, door: { x: dx, z: dz } };
});
/** A box drawn in a unit's own numbers (u0, v0, u1, v1, height), in the world */
export function unitBox(i: number, b: Box): Box {
  const [x0, za] = UNIT_SITE[i].at(b[0], b[1]);
  const [x1, zb] = UNIT_SITE[i].at(b[2], b[3]);
  return [x0, Math.min(za, zb), x1, Math.max(za, zb), b[4]];
}
/** What each kind of unit puts in the way (in its own numbers): the shop, the shed, the garden's tool shed */
export const UNIT_SHAPES: Record<UnitKind, Box[]> = {
  shop: [[0.4, 0.6, 3.7, 3.3, 2.25]],
  warehouse: [[0.3, 0.7, 3.8, 3.8, 2.4]],
  garden: [[2.8, 2.9, 3.85, 3.85, 1.5]],
};
export const unitSolids = (i: number, kind: UnitKind | null): Box[] => (kind ? UNIT_SHAPES[kind].map((b) => unitBox(i, b)) : []);

/**
 * The big lots (biglots.ts draws them), drawn like a unit in their own numbers: u across the
 * front (0-9), v back from it. Lot A faces south onto the street between it and Lot B; Lots B
 * and C face north onto the streets in front of them. `door` is where you stand to run one;
 * what's built on it sets its footprints (lotSolids()).
 */
export const LOT_SITE = BIG_LOTS.map((l, i) => {
  /** -1: the front faces -z (north); +1: +z (south) */
  const facing = i === 0 ? 1 : -1;
  const at = (u: number, v: number): [number, number] => [l.ox + u, facing < 0 ? l.oz + v : l.oz + BS - v];
  const [dx, dz] = at(BS / 2, 0.35);
  return { i, ox: l.ox, oz: l.oz, facing, at, door: { x: dx, z: dz } };
});
export function lotBox(i: number, b: Box): Box {
  const [x0, za] = LOT_SITE[i].at(b[0], b[1]);
  const [x1, zb] = LOT_SITE[i].at(b[2], b[3]);
  return [x0, Math.min(za, zb), x1, Math.max(za, zb), b[4]];
}
/** What each kind of big building puts in the way, in a lot's own numbers (forecourts stay open) */
export const LOT_SHAPES: Record<LotKind, Box[]> = {
  superstore: [[0.8, 3.0, 8.2, 8.4, 3.0]],
  factory: [
    [0.6, 2.6, 6.6, 8.5, 3.2],
    [7.1, 6.3, 8.3, 7.5, 7.0],
  ],
  depot: [[0.5, 3.6, 8.5, 8.6, 3.4]],
  offices: [
    [2.4, 3.6, 6.6, 7.8, 8.8],
    [1.6, 2.6, 7.4, 3.6, 1.6],
  ],
};
export const lotSolids = (i: number, kind: LotKind | null): Box[] => (kind ? LOT_SHAPES[kind].map((b) => lotBox(i, b)) : []);

/**
 * Downtown round the landmarks (downtown.ts, drawn by infill.ts): the infill buildings, the
 * bollards at the alleys' mouths, the bins, crates and pallets in them, and the hangout square's fountain, kiosks, planters and
 * light poles. Benches and the pocket parks stay walkable.
 */
const sq = SQUARE;
export const DOWNTOWN_SOLIDS: Box[] = [
  ...INFILL.flatMap((f) => f.solids),
  ...ALLEYS.flatMap((a) => a.bollards.map(([x, z]): Box => [x - BOLLARD_R, z - BOLLARD_R, x + BOLLARD_R, z + BOLLARD_R, 0.6])),
  ...PLAZA_BOLLARDS.map(([x, z]): Box => [x - BOLLARD_R, z - BOLLARD_R, x + BOLLARD_R, z + BOLLARD_R, 0.6]),
  ...ALLEY_PROPS.map((p): Box => [...p.box, p.h]),
  [sq.fountain.at[0] - sq.fountain.r * 0.9, sq.fountain.at[1] - sq.fountain.r * 0.9, sq.fountain.at[0] + sq.fountain.r * 0.9, sq.fountain.at[1] + sq.fountain.r * 0.9, 0.55],
  ...sq.kiosks.map((k): Box => [...k, 2.2]),
  ...sq.trees.map(([x, z]): Box => [x - 0.45, z - 0.45, x + 0.45, z + 0.45, 0.5]),
  ...sq.poles.map(([x, z]): Box => [x - 0.08, z - 0.08, x + 0.08, z + 0.08, 3]),
  // The complex's side podiums and the planters at their feet (docs/emporium-plan.md Phase 2)
  ...podiumSolids(),
  // ...and its centre: the main podium, the towers (docs/emporium-plan.md Phase 3)
  ...centreSolids(),
];

/**
 * The Fight Club on the south bank, east of the garage (fightsite.ts has the numbers, fightclub.ts
 * draws it): where the shed's posts, the sign's posts and the yard's small things stand, shared by
 * the drawing and the footprints so they never drift apart.
 */
const SHED_IN = 0.3;
export const FIGHTCLUB_FIX = {
  /** The shed's four posts, inset from its roof's corners (the north-west one stays clear of the trainer's spot) */
  shedPosts: [
    [SHED.x0 + SHED_IN, SHED.z0 + SHED_IN],
    [SHED.x1 - SHED_IN, SHED.z0 + SHED_IN],
    [SHED.x0 + SHED_IN, SHED.z1 - SHED_IN],
    [SHED.x1 - SHED_IN, SHED.z1 - SHED_IN],
  ] as [number, number][],
  /** The sign gantry's posts, either end of its beam */
  signPosts: [SIGN.x - SIGN.w / 2, SIGN.x + SIGN.w / 2] as [number, number],
  /** The heavy bag's frame: half its span (its uprights stand north and south of the bag) */
  bagSpan: 0.65,
  /** Which locker doors stand open, and how far (hinged on the north edge, swung out east) */
  ajar: [3, 9],
  ajarAngle: 1.0,
  /** The bench by the lockers (not solid) and the water cooler at the row's south end */
  bench: { x: 96.9, z: LOCKERS.z1 - 1.2 },
  cooler: { x: 95.75, z: LOCKERS.z1 + 0.8 },
};
/**
 * What's solid at the Fight Club: the ring's corner posts (the canvas and the ropes stay open: you
 * step through them), the shed's posts and its two closed walls, the counter, the lockers and
 * their open doors, the bags' frames, the bleachers, the sign's posts and the water cooler.
 */
export const FIGHTCLUB_SITE: Box[] = [
  ...POSTS.map(([x, z]): Box => [x - POST_R - 0.02, z - POST_R - 0.02, x + POST_R + 0.02, z + POST_R + 0.02, 1.6]),
  ...FIGHTCLUB_FIX.shedPosts.map(([x, z]): Box => [x - 0.1, z - 0.1, x + 0.1, z + 0.1, SHED.h]),
  [SHED.x1 - 0.2, SHED.z0, SHED.x1, SHED.z1, SHED.h], // the east wall
  [SHED.x0, SHED.z1 - 0.2, SHED.x1, SHED.z1, SHED.h], // the south wall
  [COUNTER.x0, COUNTER.z0, COUNTER.x1, COUNTER.z1, 2.0],
  [LOCKERS.x0, LOCKERS.z0, LOCKERS.x1, LOCKERS.z1, 1.9],
  ...FIGHTCLUB_FIX.ajar.map((k): Box => {
    const z = LOCKERS.z0 + k * 0.5 + 0.03;
    return [LOCKERS.x1, z, LOCKERS.x1 + Math.sin(FIGHTCLUB_FIX.ajarAngle) * 0.44 + 0.03, z + Math.cos(FIGHTCLUB_FIX.ajarAngle) * 0.44 + 0.03, 1.9];
  }),
  [BAGS.heavy.x - 0.15, BAGS.heavy.z - FIGHTCLUB_FIX.bagSpan - 0.06, BAGS.heavy.x + 0.15, BAGS.heavy.z + FIGHTCLUB_FIX.bagSpan + 0.06, 2.3],
  [BAGS.speed.x - 0.2, BAGS.speed.z - 0.4, BAGS.speed.x + 0.2, BAGS.speed.z + 0.2, 1.8],
  [BLEACHERS.x0, BLEACHERS.z0, BLEACHERS.x1, BLEACHERS.z1, 1.5],
  ...FIGHTCLUB_FIX.signPosts.map((x): Box => [x - 0.1, SIGN.z - 0.1, x + 0.1, SIGN.z + 0.1, SIGN.h + 0.3]),
  [FIGHTCLUB_FIX.cooler.x - 0.2, FIGHTCLUB_FIX.cooler.z - 0.2, FIGHTCLUB_FIX.cooler.x + 0.2, FIGHTCLUB_FIX.cooler.z + 0.2, 1.4],
];

/** The outer squares' centrepieces, planters and kiosks (outer.ts); the pocket parks and lawns stay walkable */
/** ...and the kart park's fence, hut, garages and stand (kartcircuit.ts), the airport's buildings, masts and parked vehicles (airfield.ts), the Fight Club (fightsite.ts), Liberty Bridge, the metro and The Trenches' towers, rows and The Block (projects.ts) */
/** Every solid where it stands (the boxes on the south's rolling ground lifted with it: southground.ts, docs/south-plan.md
 * Phase 1c; their tops are heights over today's ground) */
export const SOLIDS: Box[] = onGround([...DRAWN.map(designBox), ...DOWNTOWN_SOLIDS, ...SQUARE_SOLIDS, ...GARAGE_SOLIDS, ...MARKET_SOLIDS, ...DUMMY_SOLIDS, ...AIRPORT_SOLIDS, ...FIGHTCLUB_SITE, ...LIBERTY_SOLIDS, ...HARBOUR_SOLIDS, ...METRO_SOLIDS, ...PROJECT_SOLIDS, ...COMMONS_SOLIDS, ...GRIT_SOLIDS, ...STREETWALL_SOLIDS, ...AVENUE_SOLIDS, ...RIVERSIDE_SOLIDS, ...YARD_SOLIDS, ...WATERFRONT_SOLIDS, ...NIGHT_MARKET_SOLIDS, ...WESTLAKE_SOLIDS, ...GARDEN_SOLIDS, ...CITYHALL_SOLIDS, ...FLANK_SOLIDS, ...FLAG_SOLIDS, ...FOUNTAIN_SOLIDS, ...PLAZA_SOLIDS, ...HIGHRISE_SOLIDS, ...KERBSIDE_SOLIDS, ...STREETLEVEL_SOLIDS, ...UPTOWN_SITE_SOLIDS, ...STREETLIFE_SOLIDS, ...WHEEL_SOLIDS, ...MALL_SOLIDS, ...MALL_INSIDE_SOLIDS, ...LINK_WALLS, ...COURT_INSIDE_SOLIDS, ...NORTH_SOLIDS, ...SKYDECK_SOLIDS, ...CORAL_SOLIDS, ...ESTATE_SOLIDS, ...MANSION_SOLIDS, ...SITE_SOLIDS, ...PORT_SOLIDS, ...SUN_SOLIDS, ...SUNPLACE_SOLIDS, ...RESORT_SOLIDS, ...MARK_SOLIDS, ...MONO_SOLIDS, ...SOUTHFIELD_SOLIDS, ...FRINGE_SOLIDS, ...VERGE_SOLIDS, ...LOT9_SOLIDS, ...ENDS_SOLIDS, ...IRON_SOLIDS, ...HALL_SOLIDS, ...POWER_YARD_SOLIDS, ...WATER_SOLIDS, ...IRON_WORKS_SOLIDS, ...SCRAP_SOLIDS, ...IRON_FLOOD_SOLIDS, ...GENERAL_SOLIDS, ...QUAD_SOLIDS, ...CAMPUS_SOLIDS, ...GREEN_SOLIDS, ...HOME_SOLIDS, ...PIER_SOLIDS, ...UNDER_SOLIDS, ...SWING_SOLIDS, ...WALL_SOLIDS, ...FLOOD_SOLIDS, ...AIRBASE_SOLIDS, ...AIRFIELD_SOLIDS, ...BASE_SOLIDS, ...ENDS_YARD_SOLIDS, ...TERRACE_GROUND_SOLIDS, ...REC_SOLIDS]).concat(
  // (Endswood's blocks: their tops already over their plinths, southblocks.ts, so not lifted again)
  SOUTH_BLOCK_SOLIDS,
  // (Aldwyn's Green's houses: theirs too, southterraces.ts)
  TERRACE_SOLIDS,
  // (St Aldwyn's: its tops over its base too, aldwyns.ts)
  CHURCH_SOLIDS,
  // (Knob Hill Golf Club's: their tops over the course's ground already, golflift.ts)
  golfSolids(),
  // (the High Road's buildings: theirs too, highroad.ts)
  SHOP_SOLIDS
  // (the council rows', the bungalows', the corner shops', the community centre's and the allotments' sheds join with the
  // estate's own chunk: council3d.ts `registerCouncil()`, through `addSolids()`; St Aldwyn's churchyard's with the
  // village's: village3d.ts)
);
/** What bullets stop on: everything solid except the dummies' footprints (they test their own shape) */
export const SHOT_SOLIDS = SOLIDS.filter((b) => !DUMMY_SOLIDS.includes(b));
/** What stops bullets only: Endswood's galleries' front walls, boxes with a bottom (their sixth number), docs/flats-plan.md */
export const SHOT_COVER: Box[] = SKY_COVER as unknown as Box[];

/** Where you can step in, and what opens there (drawn on the landmarks' grid, moved onto today's streets) */
// (the four in the complex's side podiums stand where it puts them, docs/emporium-plan.md Phase 2: `COMPLEX_DOORS`)
export const DOORS: { id: SpotId; x: number; z: number }[] = (
  [
    { id: 'emporium' },
    { id: 'shop' },
    { id: 'workshop' },
    { id: 'vault' },
    { id: 'signal', x: 13.7, z: 8.6 },
    { id: 'telegram' },
    { id: 'plan', x: 26.6, z: 30.95 },
    { id: 'apartments', x: 24.4, z: 4.55 },
  ] as { id: SpotId; x?: number; z?: number }[]
).map((d) => {
  const moved = d.id === 'emporium' ? EMPORIUM_DOOR : COMPLEX_DOORS.find((c) => c.id === d.id);
  if (moved) return { id: d.id, x: moved.x, z: moved.z };
  const [x, z] = design(d.x!, d.z!);
  return { id: d.id, x, z };
});

/** Where walk mode starts: by the Emporium's doors, then `back` steps back along `yaw` so the tower fills the view */
// (in front of the complex's grand front, facing it, docs/emporium-plan.md Phase 3: the main tower fills the view)
export const WALK_SPAWN = { x: EMPORIUM_DOOR.x, z: EMPORIUM_DOOR.z + 1.6, yaw: 0, back: 2.6 };

/** Things to do with E besides doors: the gun store counter in the Armoury (stand in front of it to gear up) */
export const RACK = (([x, z]) => ({ x, z }))(design(24.7, 27.95));
/** Only the camera bumps into these (tall parts above a walkable footprint) */
// (the old Emporium's glass tower was the one: the complex's towers are solid from the ground, `centreSolids()`)
export const CAMERA_ONLY: Box[] = [];

/** The same boxes sorted into the collision grid (boxgrid.ts): a check looks only at those near it */
export const SOLID_GRID = new BoxGrid(SOLIDS);
/** What the walk camera bumps into (and the raised ring highway's deck, which you walk under: its boxes have a bottom, [5]) */
// (and Endswood's galleries' slabs, their lintels and the bridges' floors and roofs, which he walks under and along:
// boxes with a bottom, endsdecks.ts)
// (the Emporium complex's floors, galleries and bridges: complexlifts.ts `cameraAt()`, near it)
export const CAMERA_GRID = new BoxGrid([...SOLIDS, ...CAMERA_ONLY, ...(DECK_CAMERA as Box[])]);
/** What bullets stop on */
const SHOT_GRID = new BoxGrid([...SHOT_SOLIDS, ...CAMERA_ONLY, ...SHOT_COVER]);
/** Every grid that holds the solids (walk.ts adds the car's, which leaves out the turntable) */
export const SOLID_GRIDS: BoxGrid[] = [SOLID_GRID, CAMERA_GRID, SHOT_GRID];

/**
 * Solid boxes added after the city's own (a district laid by a recipe:
 * growth plan Phase 4): into `SOLIDS` and every grid, so walking, the
 * camera, bullets, driving and flying all meet them
 */
export function addSolids(given: readonly Box[], lift = true) {
  // (on the south's rolling ground, lifted with it; `lift` false for boxes whose tops are already over their plinths)
  const boxes = lift ? onGround([...given]) : [...given];
  SOLIDS.push(...boxes);
  SHOT_SOLIDS.push(...boxes);
  for (const g of SOLID_GRIDS) g.add(boxes);
}

/**
 * Distance along a ray to the first solid box or the ground (y 0.1), up to
 * `max`. Boxes the ray starts inside or very near (the shooter's own
 * surroundings) are ignored. `extra` adds more boxes (placed buildings).
 */
export function rayBoxes(from: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, max: number, extra: Box[] = []) {
  let t = max;
  if (dir.y < 0) t = Math.min(t, (from.y - 0.1) / -dir.y);
  // (and Crestmont's hills, terrain.ts: the ground there rises)
  t = hillsAlong(from, dir, t, 0, 0.5);
  // (and the rolls outside the town, rolls.ts)
  t = rollsAlong(from, dir, t, 0.1, 0.5);
  const o = [from.x, from.y, from.z];
  const v = [dir.x, dir.y, dir.z];
  // Only the boxes under the ray's path can stop it
  for (const list of [SHOT_GRID.alongRay(from, dir, t), extra]) {
    for (const b of list) {
      if (b[4] < 0.3) continue;
      // (a box with a bottom, its sixth number: cover up off the ground, the galleries' fronts)
      const lo = [b[0], (b as number[])[5] ?? 0, b[1]];
      const hi = [b[2], b[4], b[3]];
      let t0 = 0;
      let t1 = t;
      let hit = true;
      for (let k = 0; k < 3 && hit; k++) {
        if (Math.abs(v[k]) < 1e-6) {
          if (o[k] < lo[k] || o[k] > hi[k]) hit = false;
          continue;
        }
        let a = (lo[k] - o[k]) / v[k];
        let c = (hi[k] - o[k]) / v[k];
        if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a);
        t1 = Math.min(t1, c);
        if (t0 > t1) hit = false;
      }
      if (hit && t0 > 0.6) t = Math.min(t, t0);
    }
  }
  return t;
}

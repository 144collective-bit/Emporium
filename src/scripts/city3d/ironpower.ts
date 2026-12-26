/*
 * Ironside Works' power station (docs/industry-plan.md Phase 2; the quarter's land and streets are industry.ts), on the
 * land inside the ring (`iron-core`): the quarter's landmark, seen from the river and the raceway's grandstand.
 * DOM-free, tested in tests/ironpower.test.ts. All of it is drawn (ironpower3d.ts) and
 * solid (`HALL_SOLIDS`, `YARD_SOLIDS`: solids.ts).
 *
 * - **The turbine hall** (`HALL`): a long shed along the ring's north side, its ridge east to west, a lower annexe
 *   along its south wall (the boiler house, `BOILERS`).
 * - **The chimneys** (`CHIMNEYS`): a pair south of the boiler house, each on a square plinth, a flue from the boiler
 *   house to each (`FLUES`). The only things in the quarter over the old roof's cap (the owner's call: to about 25).
 * - **The fuel yard** (`FUEL_YARD`): heaps in a walled yard (`HEAPS`), and the conveyor up from it between the
 *   chimneys to the boiler house (`CONVEYOR`, on legs).
 * - **The switchyard** (`SWITCHYARD`): fenced, with a gate on its east side onto the yard; transformers in a row
 *   (`TRANSFORMERS`) and gantries over them (`GANTRIES`).
 * - **The pylons** (`PYLONS`): the wires out of the switchyard, over the ring's south-east corner and east across the
 *   open land south of the raceway.
 *
 * Fixed world numbers, today's, as industry.ts's. Nothing here is named on a sign yet.
 */
import type { Pt, Rect } from './industry';

/** A solid: x0, z0, x1, z1 and its height (solids.ts `Box`) */
export type PowerBox = [number, number, number, number, number];

/** The old roof's cap (projects.ts `EMPORIUM_ROOF`): everything here but the chimneys stays under it */
export const CAP = 12.5;

/** The turbine hall: its walls, its eaves and its ridge (along x) */
export const HALL = {
  rect: [-698, 190, -662, 216] as Rect,
  eaves: 9,
  ridge: 11.2,
};
/** The hall's big door in its east end, and where you arrive (places.ts, the panel's Walk in): on the yard before it,
 * facing it (docs/industry-plan.md Phase 7: Ironside Works' one place on the map, the owner's pick) */
export const HALL_DOOR = { x: HALL.rect[2] + 0.1, z: (HALL.rect[1] + HALL.rect[3]) / 2 };
export const IRON_SPAWN = { x: HALL.rect[2] + 4.2, z: HALL_DOOR.z, yaw: Math.PI / 2 };
/** The boiler house along the hall's south wall, lower, flat-roofed */
export const BOILERS = { rect: [-694, 216, -666, 223] as Rect, h: 7.5 };

/** The chimneys: where each stands, its plinth's half width and height, its shaft's radius at the foot and the top */
export const CHIMNEY = {
  plinth: 2.6,
  plinthH: 1.6,
  r0: 1.9,
  r1: 1.25,
  top: 25,
  band: 0.5,
};
export const CHIMNEYS: Pt[] = [
  [-688, 230],
  [-672, 230],
];
/** The flues: a duct from the boiler house's south wall to each chimney, this high (its underside) and this deep */
export const FLUE = { y: 4.2, h: 1.6, w: 1.8 };
export const FLUES: [Pt, Pt][] = CHIMNEYS.map(([x, z]): [Pt, Pt] => [
  [x, BOILERS.rect[3]],
  [x, z - CHIMNEY.r0 + 0.2],
]);

/** The leg under each flue, midway */
export const FLUE_LEGS: Pt[] = FLUES.map(([a, b]): Pt => [a[0], (a[1] + b[1]) / 2]);

/** The fuel yard: a low wall round it, a gap in its north side for the conveyor and one in its east for the trucks */
export const FUEL_YARD = {
  rect: [-697, 240, -667, 262] as Rect,
  wall: 1.1,
  gate: [248, 254] as [number, number],
};
/** The heaps in it: x, z, the radius across and along, the height */
export const HEAPS: [number, number, number, number, number][] = [
  [-690, 247, 5, 4.5, 3.4],
  [-688.5, 256, 6, 4, 2.8],
  [-677, 256.5, 4.5, 3.5, 2.2],
];
/** The conveyor: from the yard up between the chimneys to the boiler house's roof, a belt this wide in a housing, on
 * legs at these points along it (0 to 1) */
export const CONVEYOR = {
  from: [-680, 246] as Pt,
  to: [-680, 221] as Pt,
  y0: 1.2,
  y1: BOILERS.h + 0.6,
  w: 1.5,
  h: 1.3,
  legs: [0.3, 0.62],
};

/** The switchyard: its fence (a gate in its east side), its transformers and the gantries over them */
export const SWITCHYARD = {
  rect: [-697, 272, -666, 297] as Rect,
  fence: 1.9,
  gate: [281, 286] as [number, number],
};
/** A transformer: its tank, the cooling fins either side, the bushings on top */
export const TRANSFORMER = { w: 3.2, d: 2.4, h: 2.6, fins: 0.5, top: 4.1 };
export const TRANSFORMERS: Pt[] = [
  [-690, 279],
  [-682, 279],
  [-674, 279],
];
/** A gantry: a portal frame across the yard (along x) at z, its legs' x and its beam's height */
export const GANTRY = { h: 7.2, leg: 0.35, beam: 0.5 };
export const GANTRIES: { z: number; x0: number; x1: number }[] = [
  { z: 285, x0: -694, x1: -670 },
  { z: 292, x0: -694, x1: -670 },
];

/** A pylon: a lattice tower this high, its foot this wide, its arms' reach */
export const PYLON = { h: 11.6, foot: 1.5, arm: 2.6 };
/** The pylons, from the switchyard out: over the ring's south-east corner, through the cottages' end and east across
 * the open land south of the raceway */
export const PYLONS: Pt[] = [
  [-668, 300],
  [-640, 322],
  [-604, 330],
  [-560, 322],
  [-520, 326],
  [-480, 332],
  [-440, 338],
];

/** The tallest thing here but the chimneys */
export const POWER_TALLEST = Math.max(HALL.ridge, BOILERS.h, CONVEYOR.y1 + CONVEYOR.h, GANTRY.h + GANTRY.beam, PYLON.h, TRANSFORMER.top, FLUE.y + FLUE.h);

const sq = ([x, z]: Pt, r: number, h: number): PowerBox => [x - r, z - r, x + r, z + r, h];
/** A wall's or a fence's boxes round a rect, `t` thick, with a gap in its east side from z g0 to g1 (and, for the
 * yard, one in its north side for the conveyor) */
function round(r: Rect, t: number, h: number, gate: [number, number], north?: [number, number]): PowerBox[] {
  const [x0, z0, x1, z1] = r;
  const out: PowerBox[] = [
    [x0, z1 - t, x1, z1, h],
    [x0, z0 + t, x0 + t, z1 - t, h],
    [x1 - t, z0 + t, x1, gate[0], h],
    [x1 - t, gate[1], x1, z1 - t, h],
  ];
  if (north) out.push([x0, z0, north[0], z0 + t, h], [north[1], z0, x1, z0 + t, h]);
  else out.push([x0, z0, x1, z0 + t, h]);
  return out;
}
/** The conveyor's legs' feet */
export const CONVEYOR_LEGS: Pt[] = CONVEYOR.legs.map((k): Pt => [CONVEYOR.from[0] + (CONVEYOR.to[0] - CONVEYOR.from[0]) * k, CONVEYOR.from[1] + (CONVEYOR.to[1] - CONVEYOR.from[1]) * k]);
/** What's solid of the hall's side (the city's since step 2b, solids.ts): the hall and the boiler house, the chimneys'
 * plinths, the flues' legs */
export const HALL_SOLIDS: PowerBox[] = [[...HALL.rect, HALL.ridge], [...BOILERS.rect, BOILERS.h], ...CHIMNEYS.map((c) => sq(c, CHIMNEY.plinth, CHIMNEY.top)), ...FLUE_LEGS.map((p) => sq(p, 0.16, FLUE.y))];
/** The fuel yard's wall and the switchyard's fence, piece by piece (their gaps left out) */
export const FUEL_WALL: PowerBox[] = round(FUEL_YARD.rect, 0.3, FUEL_YARD.wall, FUEL_YARD.gate, [CONVEYOR.from[0] - 1.6, CONVEYOR.from[0] + 1.6]);
export const SWITCH_FENCE: PowerBox[] = round(SWITCHYARD.rect, 0.12, SWITCHYARD.fence, SWITCHYARD.gate);
/** The wires: three a span, from arm to arm (and the middle one from the top), sagging this much at a span's middle */
export const WIRE = { sag: 1.3, y: [PYLON.h - 1.2, PYLON.h - 3.4] as [number, number] };
/** The land each pylon keeps clear (landuse.ts `KEEPS`: no tree or hedge under it, and the open land level round it,
 * as under everything that stands; it was within a few centimetres of level there already) */
export const PYLON_KEEPS: Rect[] = PYLONS.map(([x, z]): Rect => [x - PYLON.foot - 1, z - PYLON.foot - 1, x + PYLON.foot + 1, z + PYLON.foot + 1]);
/** The land the quarter's chunk is loaded round: the quarter and the pylons' line east of it (districts.ts) */
export const POWER_REACH_X = Math.max(...PYLONS.map((p) => p[0]));
/** ...and of the yards' (the city's since step 2c): the fuel yard's wall and its heaps (their middles), the
 * conveyor's legs, the switchyard's fence, its transformers and its gantries' legs, the pylons' feet */
export const YARD_SOLIDS: PowerBox[] = [
  ...FUEL_WALL,
  ...HEAPS.map(([x, z, rx, rz, h]): PowerBox => [x - rx * 0.6, z - rz * 0.6, x + rx * 0.6, z + rz * 0.6, h]),
  ...CONVEYOR_LEGS.map((p) => sq(p, 0.3, CONVEYOR.y1)),
  ...SWITCH_FENCE,
  ...TRANSFORMERS.map(([x, z]): PowerBox => [x - TRANSFORMER.w / 2 - TRANSFORMER.fins, z - TRANSFORMER.d / 2, x + TRANSFORMER.w / 2 + TRANSFORMER.fins, z + TRANSFORMER.d / 2, TRANSFORMER.top]),
  ...GANTRIES.flatMap((g) => [sq([g.x0, g.z], GANTRY.leg, GANTRY.h), sq([g.x1, g.z], GANTRY.leg, GANTRY.h)]),
  ...PYLONS.map((p) => sq(p, PYLON.foot, PYLON.h)),
];
/** Everything solid here */
export const POWER_SOLIDS: PowerBox[] = [...HALL_SOLIDS, ...YARD_SOLIDS];

/*
 * Ironside Works' factories and its depot (docs/industry-plan.md Phase 4; the quarter's land and streets are
 * industry.ts): five works, each a few sheds from one kit with its own look and its name on a board. DOM-free, tested
 * in tests/ironworks.test.ts. Step 4a is this file alone: nothing in the city reads it yet (the drawing, the signs and
 * the solids come with step 4b).
 *
 * - **Ironside Foundry** (east, by the ring's north-east corner): a saw-tooth casting shed, a flat-roofed annexe, a
 *   short stack, wide doors to the ring with a glow behind them.
 * - **Greystone Cement** (east, by the ring's south-east): a tall flat-roofed mill, three silos in a row and a gallery
 *   from them to the mill.
 * - **Silverfin Cannery** (west): a gabled shed and a pair of standing tanks.
 * - **Larch & Lowe Timber** (west): an open-fronted gabled sawmill and a yard of stacked planks.
 * - **Ironside Haulage** (south, at Depot Lane's end): a gabled garage, a weighbridge beside the lane, a hut by it,
 *   and trailers stood in a row.
 *
 * The names are the owner's pick (2026-12-25: "My set"): made up, as every sign in the city. The kit: a shed is a box
 * with a roof of one of three kinds (`Roof`), a wall colour and a door side; the rest is each works' own (`extras`).
 * Fixed world numbers, today's, as industry.ts's. Every shed stands clear of the quarter's footpaths, which were laid
 * first: the cannery and the sawmill east of the path along the wall, the cement works west of the knoll's.
 */
import type { Pt, Rect } from './industry';

/** A solid: x0, z0, x1, z1 and its height (solids.ts `Box`) */
export type WorksBox = [number, number, number, number, number];

/** The old roof's cap (projects.ts `EMPORIUM_ROOF`): everything here stays under it */
export const CAP = 12.5;

/** A shed's roof: saw-tooth (north lights), pitched (its ridge along the shed's longer side) or flat with a parapet */
export type Roof = 'saw' | 'gable' | 'flat';
/** A side of a shed: which way it faces */
export type Side = 'n' | 's' | 'e' | 'w';
export interface Shed {
  rect: Rect;
  /** The walls' top and the roof's highest point */
  eaves: number;
  top: number;
  roof: Roof;
  /** The side its big doors are on, how many, and whether a glow shows behind them at night (the foundry's) */
  doors: { side: Side; n: number; glow?: boolean };
  /** A side left open under the roof on posts (the sawmill's front) */
  open?: Side;
}
export type WorksId = 'foundry' | 'cement' | 'cannery' | 'sawmill' | 'depot';
export interface Works {
  id: WorksId;
  /** Its name, on its board (fixed made-up copy) */
  name: string;
  /** The block of the quarter it stands on (industry.ts `IRON_BLOCKS`) */
  block: 'iron-east' | 'iron-west' | 'iron-south';
  /** Its walls' and its roof's colours, its board's ground and lettering */
  paint: { wall: string; trim: string; roof: string; board: string; ink: string };
  sheds: Shed[];
  /** Its board: on a shed's side (the first shed's unless `shed` says), this wide */
  sign: { shed: number; side: Side; w: number };
}

export const WORKS: Works[] = [
  {
    id: 'foundry',
    name: 'IRONSIDE FOUNDRY',
    block: 'iron-east',
    paint: { wall: '#5a3a34', trim: '#2b2a33', roof: '#3b3a45', board: '#1d1b22', ink: '#f2a23a' },
    sheds: [
      { rect: [-644, 183, -616, 204], eaves: 7.4, top: 9.8, roof: 'saw', doors: { side: 'w', n: 2, glow: true } },
      { rect: [-616, 187, -603.5, 201], eaves: 5.6, top: 6, roof: 'flat', doors: { side: 's', n: 1 } },
    ],
    sign: { shed: 0, side: 'w', w: 9 },
  },
  {
    id: 'cement',
    name: 'GREYSTONE CEMENT',
    block: 'iron-east',
    paint: { wall: '#8d8a86', trim: '#6e6b66', roof: '#5a5a62', board: '#e9e6dc', ink: '#2b2a33' },
    sheds: [{ rect: [-646, 271, -628, 291], eaves: 9, top: 9.5, roof: 'flat', doors: { side: 'w', n: 1 } }],
    sign: { shed: 0, side: 'w', w: 9 },
  },
  {
    id: 'cannery',
    name: 'SILVERFIN CANNERY',
    block: 'iron-west',
    paint: { wall: '#6f8a8a', trim: '#e6e1d2', roof: '#44505c', board: '#12384a', ink: '#eaf4f4' },
    sheds: [{ rect: [-728, 188, -712, 206], eaves: 6.2, top: 8, roof: 'gable', doors: { side: 'e', n: 2 } }],
    sign: { shed: 0, side: 'e', w: 8.5 },
  },
  {
    id: 'sawmill',
    name: 'LARCH & LOWE TIMBER',
    block: 'iron-west',
    paint: { wall: '#7a5b40', trim: '#4a3626', roof: '#4a4038', board: '#2c4a34', ink: '#f1e6c4' },
    sheds: [{ rect: [-734, 214, -716, 229], eaves: 5.4, top: 7.4, roof: 'gable', doors: { side: 'e', n: 0 }, open: 'e' }],
    sign: { shed: 0, side: 'e', w: 9 },
  },
  {
    id: 'depot',
    name: 'IRONSIDE HAULAGE',
    block: 'iron-south',
    paint: { wall: '#8a3f34', trim: '#e2d8c2', roof: '#3f434d', board: '#f0c53d', ink: '#1d1b22' },
    sheds: [{ rect: [-668, 320, -650, 334], eaves: 5.8, top: 7.4, roof: 'gable', doors: { side: 'w', n: 3 } }],
    sign: { shed: 0, side: 'w', w: 8.5 },
  },
];
export const worksOf = (id: WorksId) => WORKS.find((w) => w.id === id)!;

/* ---------- Each works' own ---------- */

/** The foundry's stack: on its annexe's north side, a square brick flue this high */
export const STACK = { at: [-610, 185] as Pt, half: 0.9, top: 11.8 };
/** The cement works' silos (their middles, radius and height) and the gallery from their tops to the mill's roof */
export const SILO = { r: 3, h: 10.4, cone: 1 };
export const SILOS: Pt[] = [
  [-619, 274.5],
  [-619, 281],
  [-619, 287.5],
];
export const GALLERY = { y: 9.6, h: 1.3, w: 1.6 };
/** The cannery's standing tanks (their middles, radius and height), south of its shed */
export const CAN_TANK = { r: 1.5, h: 5.2 };
export const CAN_TANKS: Pt[] = [
  [-724.5, 208.6],
  [-720.5, 208.6],
];
/** The timber yard south of the sawmill: stacks of planks (x0, z0, x1, z1, height), aisles between */
export const TIMBER: WorksBox[] = [
  [-733, 231.5, -727, 233.6, 1.6],
  [-733, 235.2, -727, 237.3, 2.2],
  [-725, 231.5, -719, 233.6, 2.0],
  [-725, 235.2, -719, 237.3, 1.2],
  [-717.5, 231.5, -714, 237.3, 1.7],
];
/** The depot's weighbridge beside Depot Lane (a steel plate in the yard, walked and driven over), the hut by it, and
 * the trailers stood in a row (each x0, z0, x1, z1 and its height) */
export const WEIGHBRIDGE: Rect = [-681.6, 319.6, -678.6, 327.4];
export const HUT = { rect: [-684.9, 323, -682.6, 324.8] as Rect, h: 2.6 };
export const TRAILER = { w: 2.5, l: 7.2, h: 3.6 };
export const TRAILERS: WorksBox[] = [0, 1, 2, 3].map((k): WorksBox => [-699.5 + k * 3.7, 319.6, -699.5 + k * 3.7 + TRAILER.w, 319.6 + TRAILER.l, TRAILER.h]);

/** The tallest thing here */
export const WORKS_TALLEST = Math.max(STACK.top, SILO.h + SILO.cone, GALLERY.y + GALLERY.h, ...WORKS.flatMap((w) => w.sheds.map((s) => s.top)));

const sq = ([x, z]: Pt, r: number, h: number): WorksBox => [x - r, z - r, x + r, z + r, h];
/** What's solid (joined to the city's solids with the drawing, step 4b): every shed (the sawmill's too: its machines
 * fill it), the stack, the silos, the tanks, the planks, the hut and the trailers. The weighbridge is driven over */
export const WORKS_SOLIDS: WorksBox[] = [
  ...WORKS.flatMap((w) => w.sheds.map((s): WorksBox => [...s.rect, s.top])),
  sq(STACK.at, STACK.half, STACK.top),
  ...SILOS.map((p) => sq(p, SILO.r, SILO.h + SILO.cone)),
  ...CAN_TANKS.map((p) => sq(p, CAN_TANK.r, CAN_TANK.h)),
  ...TIMBER,
  [...HUT.rect, HUT.h],
  ...TRAILERS,
];

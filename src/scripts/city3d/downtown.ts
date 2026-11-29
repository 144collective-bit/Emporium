/*
 * Downtown as data: what stands where inside the ring, DOM-free like
 * layout.ts, so the 3D city (infill.ts), collisions (solids.ts),
 * the street plan (streetplan.ts) and the game server all read one layout.
 *
 * Downtown is 0-60 on both axes. Two straight streets each way cross it
 * (layout.ts `CORE_ROADS`, at 17 and 43), cutting it into nine blocks, and
 * three diagonals run in from the ring's corners to the cross streets,
 * cutting the corner blocks into triangles:
 *
 *        NW  /|  N (Signal, Apartments)  |\  NE
 *       W (Post office, Vault)  C (the Emporium)  E (Drop 001, Workshop)
 *        SW \|  S (the hangout square)   |   SE (the Armoury)
 *
 * The landmarks keep their 9 x 9 lots (layout.ts `SEATS`); round them,
 * tight rows of infill buildings face the streets with walk-only alleys
 * between (bollards at their mouths keep cars out), triangles become pocket
 * parks or saw-toothed infill, and the south block is the hangout square.
 *
 * Coordinates are world units on the ground: [x, z].
 */
import { BS, CAR_FREE, CORE_ROADS, DOWNTOWN, LANE, NS_ROADS, RING_HI, RING_LO, SEATS, THIRDS, WALK_W } from './layout';

export type Pt = [number, number];
/** x0, z0, x1, z1 */
export type Rect = [number, number, number, number];
/** Which way a building's front looks: towards -z (n), +z (s), +x (e) or -x (w) */
export type Face = 'n' | 's' | 'e' | 'w';

/* ---------- The diagonals ---------- */

/**
 * Diagonal streets, ring corner to cross street (one lane each way). The south-west one is a promenade now, closed to
 * cars (`walk`, the owner's call, 2026-11-28, docs/emporium-plan.md Phase 1: with the Emporium's plaza its end had
 * nowhere to turn but back on itself), paved as a block of its own (`PROMENADE_POLY`) from the ring's corner to the plaza
 */
export const DIAGONALS: { id: string; from: Pt; to: Pt; walk?: true }[] = [
  { id: 'diag-nw', from: [RING_LO, RING_LO], to: [CORE_ROADS[0], CORE_ROADS[0]] },
  { id: 'diag-ne', from: [RING_HI, RING_LO], to: [CORE_ROADS[1], CORE_ROADS[0]] },
  { id: 'diag-sw', from: [RING_LO, RING_HI], to: [CORE_ROADS[0], CORE_ROADS[1]], walk: true },
];
/** The diagonals cars drive */
export const CAR_DIAGONALS = DIAGONALS.filter((d) => !d.walk);
/** How far a diagonal's asphalt and sidewalk reach along x (or z) from its centre line: (half + sidewalk) * sqrt 2 */
export const DIAG_CUT = (LANE + WALK_W) * Math.SQRT2;

/* ---------- Blocks ---------- */

export type DowntownUse = 'landmark' | 'infill' | 'park' | 'plaza' | 'promenade';
export interface DowntownBlock {
  id: string;
  /** The lot's outline (inside its sidewalk), counter-clockwise seen from above */
  poly: Pt[];
  use: DowntownUse;
}

const [T0, T1, T2] = THIRDS;
const D = DOWNTOWN;
const c = DIAG_CUT;
const rect = ([x0, z0, x1, z1]: Rect): Pt[] => [
  [x0, z0],
  [x0, z1],
  [x1, z1],
  [x1, z0],
];
/** Counter-clockwise seen from above (as streetplan.ts `polyArea` counts it) */
function ccw(poly: Pt[]): Pt[] {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return a > 0 ? [...poly].reverse() : poly;
}

/**
 * The complex's T (inside its sidewalk), counter-clockwise seen from above: the middle row, the square under its middle.
 * It keeps a corner wherever the old blocks had one on a street (on its straight edges too), so the crowd's crossings
 * at the junctions still start and end there (pedestrians.ts `crossingLinks()`)
 */
const MID_POLY: Pt[] = ccw([
  [T0[0], T1[0]],
  [T0[1], T1[0]],
  [T1[0], T1[0]],
  [T1[1], T1[0]],
  [T2[0], T1[0]],
  [T2[1], T1[0]],
  [T2[1], T1[1]],
  [T2[0], T1[1]],
  [T1[1], T1[1]],
  [T1[1], T2[0]],
  [T1[1], T2[1]],
  [T1[0], T2[1]],
  [T1[0], T2[0]],
  [T1[0], T1[1]],
  [T0[1], T1[1]],
  [T0[0], T1[1]],
]);

/**
 * The south-west diagonal's promenade (inside its sidewalk): the strip between its two triangles, pulled in from each
 * so its sidewalk meets theirs, out to the ring at one end and the cross streets at the other. The diagonal is
 * x + z = D; each triangle's edge is `c` off it (along x), its sidewalk WALK_W further
 */
const PROMENADE_POLY: Pt[] = (() => {
  const k = WALK_W * 2 * Math.SQRT2;
  const [lo, hi] = [D - c + k, D + c - k];
  return ccw([
    [T0[0], lo - T0[0]],
    [T0[0], T2[1]],
    [hi - T2[1], T2[1]],
    [T0[1], hi - T0[1]],
    [T0[1], T2[0]],
    [lo - T2[0], T2[0]],
  ]);
})();

export const BLOCKS_DT: DowntownBlock[] = [
  // North-west, cut by its diagonal (x = z): infill to the north-east, a pocket park to the south-west
  {
    id: 'nw-a',
    use: 'infill',
    poly: ccw([
      [T0[0] + c, T0[0]],
      [T0[1], T0[0]],
      [T0[1], T0[1] - c],
    ]),
  },
  {
    id: 'nw-b',
    use: 'park',
    poly: ccw([
      [T0[0], T0[0] + c],
      [T0[0], T0[1]],
      [T0[1] - c, T0[1]],
    ]),
  },
  // North-east, cut by its diagonal (x + z = 60): infill towards the cross street, a pocket park at the ring
  {
    id: 'ne-a',
    use: 'infill',
    poly: ccw([
      [T2[0], T0[0]],
      [D - c, T0[0]],
      [T2[0], D - c - T2[0]],
    ]),
  },
  {
    id: 'ne-b',
    use: 'park',
    poly: ccw([
      [T2[1], T0[0] + c],
      [T2[1], T0[1]],
      [D + c - T0[1], T0[1]],
    ]),
  },
  // South-west, cut by its diagonal (x + z = 60): a pocket park at the ring, infill towards the cross street
  {
    id: 'sw-a',
    use: 'park',
    poly: ccw([
      [T0[0], T2[0]],
      [D - c - T2[0], T2[0]],
      [T0[0], D - c],
    ]),
  },
  {
    id: 'sw-b',
    use: 'infill',
    poly: ccw([
      [T0[1], D + c - T0[1]],
      [T0[1], T2[1]],
      [D + c - T2[1], T2[1]],
    ]),
  },
  { id: 'n', use: 'landmark', poly: rect([T1[0], T0[0], T1[1], T0[1]]) },
  // The Emporium complex's ground (docs/emporium-plan.md Phase 1, the owner's call, 2026-11-28): the west, centre and
  // east blocks, the hangout square and the stretches of the cross streets between them (layout.ts CAR_FREE) paved as
  // one block, a T: the middle row across, the square below its middle. Its edge is the kerb of every street left
  { id: 'mid', use: 'landmark', poly: MID_POLY },
  // ...and the south-west diagonal's promenade between its triangles, to the plaza's corner
  { id: 'prom', use: 'promenade', poly: PROMENADE_POLY },
  { id: 'se', use: 'landmark', poly: rect([T2[0], T2[0], T2[1], T2[1]]) },
];
/** The hangout square, the south block a block south of the Emporium (now the foot of the complex's T: `MID_POLY`) */
export const HANGOUT_POLY: Pt[] = rect([T1[0], T2[0], T1[1], T2[1]]);

/* ---------- The landmarks' lots ---------- */

/** Every landmark's 9 x 9 lot today, by its old block on the drawing grid */
export const LANDMARK_LOTS: Rect[] = Object.entries(SEATS)
  .filter(([k]) => k !== '0,0')
  .map(([, [x, z]]) => [x, z, x + BS, z + BS]);

/* ---------- Infill: tight rows of buildings with alleys between ---------- */

/**
 * What an infill building is (infill.ts draws each its own way):
 * - brownstone: a walk-up with a stoop, a bay window and a bracketed cornice
 * - shop: a shopfront with a fascia sign, an awning and a blade sign, flats above (fire escapes)
 * - diner: one storey, chrome and long windows, a rooftop sign, tables out front
 * - loft: an old warehouse, big windows, roll-up doors, a sawtooth roof
 * - office: a glass tower over a podium, set back, a lit crown and a mast
 * - hotel: tall and narrow, balconies, an entrance canopy and a vertical sign
 */
export type InfillType = 'brownstone' | 'shop' | 'diner' | 'loft' | 'office' | 'hotel';
/** Shop signs: fixed copy only (made-up names, nothing about the token) */
export const SIGNS = {
  coffee: { name: 'CRYPTO COFFEE', blade: 'CAFE', color: '#ffd36b', icon: 'cup' },
  validator: { name: "DAVE'S VALIDATOR", blade: 'TECH', color: '#00eaff', icon: 'chip' },
  crumpet: { name: 'GOLDEN CRUMPET', blade: 'BAKERY', color: '#f2c94c', icon: 'crumpet' },
  noodles: { name: 'NEON NOODLES', blade: 'RAMEN', color: '#ff6ad5' },
  records: { name: 'SPIN RECORDS', blade: 'VINYL', color: '#8f7bff' },
  laundry: { name: 'SUDS LAUNDRY', blade: 'WASH', color: '#7cf4ff' },
  pizza: { name: 'SLICE PIZZA', blade: 'PIZZA', color: '#ff8a3d' },
  mart: { name: '24/7 MART', blade: '24/7', color: '#2bff88' },
  books: { name: 'PIXEL BOOKS', blade: 'BOOKS', color: '#ffd36b' },
  barber: { name: 'FRESH CUTS', blade: 'CUTS', color: '#e219e5' },
  tacos: { name: 'TACO RIOT', blade: 'TACOS', color: '#ff6a2f' },
  // The diners and hotels take turns with these (the polish plan's Phase 2: no two alike side by side)
  diner: { name: 'STARLITE DINER', blade: 'EAT', color: '#ff3b8a' },
  blueplate: { name: 'BLUE PLATE', blade: 'EAT', color: '#4fe3ff' },
  rocket: { name: 'ROCKET DINER', blade: 'DINER', color: '#ffd36b' },
  hotel: { name: 'HOTEL NOVA', blade: 'HOTEL', color: '#ff6ad5' },
  grandview: { name: 'GRANDVIEW HOTEL', blade: 'HOTEL', color: '#ffd36b' },
  moonlight: { name: 'MOONLIGHT INN', blade: 'INN', color: '#7cf4ff' },
  palace: { name: 'PALACE ROYALE', blade: 'ROOMS', color: '#2bff88' },
  gm: { name: 'GM DEGENS', blade: 'GM', color: '#00eaff' },
  // The Trenches' tenement shops (the grit's step 2, streetwall.ts): made-up names
  chicken: { name: 'CLUCK HOUSE', blade: 'WINGS', color: '#ffd23f' },
  nails: { name: 'GLOSS NAILS', blade: 'NAILS', color: '#ff6ad5' },
  deli: { name: 'HERO DELI', blade: 'DELI', color: '#2bff88' },
  phones: { name: 'CELL FIX', blade: 'PHONES', color: '#00eaff' },
  kings: { name: "KING'S CUTS", blade: 'BARBER', color: '#ffd36b' },
  lucky7: { name: 'LUCKY 7 PHARMACY', blade: 'RX', color: '#2bff88' },
  bodega: { name: 'SUNRISE BODEGA', blade: 'BODEGA', color: '#ff8a3d' },
  spincycle: { name: 'SPIN CYCLE', blade: 'LAUNDRY', color: '#7cf4ff' },
  goldtop: { name: 'GOLD TOP BAKERY', blade: 'BAKERY', color: '#f2c94c' },
  blockbeats: { name: 'BLOCK BEATS', blade: 'RECORDS', color: '#8f7bff' },
  onestop: { name: 'ONE STOP WIRELESS', blade: 'MOBILE', color: '#00eaff' },
  fryking: { name: 'FRY KING FISH', blade: 'FISH', color: '#ff6a2f' },
  braids: { name: 'BRAIDS BY BEA', blade: 'HAIR', color: '#e219e5' },
  // The building kits' (kits.ts): a school, a mall and a stadium in a district
  school: { name: 'SECTOR 7 HIGH', blade: 'SCHOOL', color: '#ffd23f' },
  mall: { name: 'NEON MALL', blade: 'MALL', color: '#e219e5' },
  stadium: { name: 'SECTOR 7 STADIUM', blade: 'ARENA', color: '#2bff88' },
} as const satisfies Record<string, { name: string; blade: string; color: string; icon?: string }>;
export type SignId = keyof typeof SIGNS;
/** Your three shops (the owner's names), spread across downtown */
export const NAMED_SHOPS: SignId[] = ['coffee', 'validator', 'crumpet'];
/** Signs the other shops take turns with */
const SHOP_SIGNS: SignId[] = ['noodles', 'records', 'laundry', 'pizza', 'mart', 'books', 'barber', 'tacos'];
/** The hotels' and the diners' names, taken in turn as they're laid (so neighbours never share one; the test holds it) */
export const HOTEL_SIGNS: SignId[] = ['hotel', 'grandview', 'moonlight', 'palace'];
export const DINER_SIGNS: SignId[] = ['diner', 'blueplate', 'rocket'];

/** x0, z0, x1, z1, height (solids.ts `Box`) */
export type Footprint = [number, number, number, number, number];

export interface Infill {
  /** Its plot along the street (the building, and anything out front: a stoop, café tables) */
  box: Rect;
  /** Roof height */
  h: number;
  face: Face;
  /** Picks the facade, colours and details (stable from build to build) */
  seed: number;
  type: InfillType;
  /** Whole floors above the ground floor */
  floors: number;
  sign?: SignId;
  /** How far the building stands back from the front of its plot (room for a stoop or café tables) */
  front: number;
  /** What's solid: the building, and a stoop */
  solids: Footprint[];
  /** A shop with a fire escape up its front, or without one (The Trenches' tenements); unset, the shop picks */
  escape?: boolean;
  /** A shop's front: a roll shutter half up, a recessed doorway or a gate across it (The Trenches' tenements,
   * shopfronts.ts); unset, as it always was */
  shopfront?: 'open' | 'halfShutter' | 'recessed' | 'gated';
  /** A shop's ground floor painted this colour (pilasters, the stall riser; The Trenches' tenements) */
  paint?: string;
  /** A shop's walls in this brick (The Trenches' tenements); unset, the shop picks */
  wall?: 'brick' | 'brownstone' | 'brickTan' | 'brickDark' | 'brickOrange' | 'brickPurple' | 'brickPainted' | 'brickGlazed';
}
export interface Alley {
  /** The walk-only gap between two buildings, from the street front to the back */
  box: Rect;
  /** Bollards across its mouth, just inside the street front (x, z), so cars stay out */
  bollards: Pt[];
}

/** A strip of land along a street front, filled with buildings of varied width and height, an alley every few */
interface Zone {
  box: Rect;
  face: Face;
  /** Tallest a building here may be (the Emporium stays the tallest by far) */
  tall: number;
  seed: number;
  /** Offices and hotels here may rise to TOWER_FLOORS, breaking the skyline */
  tower?: boolean;
  /** Faces a back lane, not a street (no diners) */
  back?: boolean;
}

/** A small, stable random generator (the same city on every load, in the browser and on the server) */
function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALLEY_W = 1.6;
/** An infill building's shop floor, each floor above it, and its parapet */
export const SHOP_H = 1.25;
export const FLOOR = 1;
export const PARAPET = 0.35;
/** The tallest an office or hotel gets (its roof about 10.6 up, well under the Emporium's 12.5) */
export const TOWER_FLOORS = 9;
/** Bollards stand this far in from the front (the sidewalk stays clear for the people walking it) */
const BOLLARD_IN = 0.3;

const [X0, X1] = T1;
const ZONES: Zone[] = [
  // The centre block: a row along the north cross street, a row behind it facing the Emporium's back lane, and rows either side of the Emporium
  { box: [X0, T1[0], X1, T1[0] + 4.6], face: 'n', tall: 7.5, seed: 11, tower: true },
  { box: [X0, T1[0] + 5.7, X1, SEATS['11,11'][1] - 1.7], face: 's', tall: 6.5, seed: 12, back: true },
  { box: [X0, SEATS['11,11'][1], SEATS['11,11'][0] - 1.7, T1[1]], face: 'w', tall: 6.5, seed: 13 },
  { box: [SEATS['11,11'][0] + BS + 1.7, SEATS['11,11'][1], X1, T1[1]], face: 'e', tall: 6.5, seed: 14 },
  // Backs of the north, west and east blocks, facing the ring
  { box: [X0, T0[0], X1, SEATS['11,0'][1] - 1.3], face: 'n', tall: 5.5, seed: 21, tower: true },
  { box: [T0[0], T1[0], SEATS['0,11'][0] - 1.3, T1[1]], face: 'w', tall: 5.5, seed: 22, tower: true },
  { box: [SEATS['22,11'][0] + BS + 1.3, T1[0], T2[1], T1[1]], face: 'e', tall: 5.5, seed: 23, tower: true },
  // The triangles with infill: a row along each straight side from the right-angle corner, kept
  // clear of the diagonal (its side keeps a planted strip). Rows are ROW deep.
  ...triangleRows(),
];

/** The rows along an infill triangle's two straight sides (corner building in the first row) */
function triangleRows(): Zone[] {
  const R = 3.9;
  const g = 0.1;
  return [
    // North-west (right angle at the north-east corner, x - z >= c)
    { box: [T0[0] + c + R + g, T0[0], T0[1], T0[0] + R], face: 'n', tall: 4.5, seed: 31 },
    { box: [T0[1] - R, T0[0] + R, T0[1], T0[1] - R - c - g], face: 'e', tall: 4.5, seed: 32 },
    // North-east (right angle at the north-west corner, x + z <= 60 - c)
    { box: [T2[0], T0[0], D - c - R - g, T0[0] + R], face: 'n', tall: 4.5, seed: 33 },
    { box: [T2[0], T0[0] + R, T2[0] + R, D - c - T2[0] - R - g], face: 'w', tall: 4.5, seed: 34 },
    // South-west (right angle at the south-east corner, x + z >= 60 + c)
    { box: [D + c - T2[1] + R + g, T2[1] - R, T0[1], T2[1]], face: 's', tall: 4.5, seed: 35 },
    { box: [T0[1] - R, D + c - T0[1] + R + g, T0[1], T2[1] - R], face: 'e', tall: 4.5, seed: 36 },
  ];
}

/** Fill a zone: buildings 2.6-4.6 along its front, an alley after every two or three */
function fill(z: Zone, out: { infill: Infill[]; alleys: Alley[] }) {
  const r = rng(z.seed * 7919);
  const along: 'x' | 'z' = z.face === 'n' || z.face === 's' ? 'x' : 'z';
  const [x0, z0, x1, z1] = z.box;
  const [a0, a1] = along === 'x' ? [x0, x1] : [z0, z1];
  let a = a0;
  let since = 0;
  let k = 0;
  while (a1 - a > 2.4) {
    // An alley between buildings, now and then (never first, never last)
    if (since >= 2 && a1 - a > 2.4 + ALLEY_W + 2.6 && r() < 0.55) {
      const box: Rect = along === 'x' ? [a, z0, a + ALLEY_W, z1] : [x0, a, x1, a + ALLEY_W];
      const m = a + ALLEY_W / 2;
      const off = ALLEY_W * 0.32;
      const mouth: Pt[] =
        z.face === 'n'
          ? [
              [m - off, z0 + BOLLARD_IN],
              [m + off, z0 + BOLLARD_IN],
            ]
          : z.face === 's'
            ? [
                [m - off, z1 - BOLLARD_IN],
                [m + off, z1 - BOLLARD_IN],
              ]
            : z.face === 'w'
              ? [
                  [x0 + BOLLARD_IN, m - off],
                  [x0 + BOLLARD_IN, m + off],
                ]
              : [
                  [x1 - BOLLARD_IN, m - off],
                  [x1 - BOLLARD_IN, m + off],
                ];
      out.alleys.push({ box, bollards: mouth });
      a += ALLEY_W;
      since = 0;
      continue;
    }
    let w = 2.6 + r() * 2;
    if (a1 - (a + w) < 2.6) w = a1 - a;
    // What it is: wide plots take the big types, narrow ones walk-ups and shops; towers only where the zone allows
    const pick = r();
    const wide = w >= 3.5;
    let type: InfillType;
    if (z.tower && mix.towers < 6 && pick < 0.32) {
      type = wide ? 'office' : 'hotel';
      mix.towers++;
    } else if (wide && !z.back && mix.diners < 2 && pick < 0.48) {
      type = 'diner';
      mix.diners++;
    } else if (wide && pick < 0.62) type = 'loft';
    else if (pick < 0.8) type = 'shop';
    else type = 'brownstone';
    // Some sit back a little from the street, so the street wall isn't a ruler line (not the ones with a stoop or tables out front)
    const front = FRONTS[type];
    const depthCut = !front && r() < 0.35 ? 0.4 + r() * 0.5 : 0;
    let box: Rect = along === 'x' ? [a, z0, a + w, z1] : [x0, a, x1, a + w];
    if (depthCut) box = pull(box, z.face, depthCut);
    // A ground floor, whole floors above it, and the parapet
    const most = Math.max(1, Math.floor(z.tall - SHOP_H - PARAPET));
    const floors =
      type === 'diner'
        ? 0
        : type === 'office'
          ? 5 + Math.floor(r() * (TOWER_FLOORS - 4))
          : type === 'hotel'
            ? 5 + Math.floor(r() * (TOWER_FLOORS - 5))
            : type === 'brownstone'
              ? Math.min(most, 2 + Math.floor(r() * 3))
              : 1 + Math.floor(r() * most);
    const h = Math.round((SHOP_H + floors * FLOOR + PARAPET + (type === 'diner' ? 0.3 : 0)) * 100) / 100;
    const sign: SignId | undefined =
      type === 'diner' ? DINER_SIGNS[mix.dinerSigns++ % DINER_SIGNS.length] : type === 'hotel' ? HOTEL_SIGNS[mix.hotelSigns++ % HOTEL_SIGNS.length] : type === 'shop' ? SHOP_SIGNS[mix.signs++ % SHOP_SIGNS.length] : undefined;
    out.infill.push(withSolids({ box, h, face: z.face, seed: z.seed * 100 + k++, type, floors, sign, front, solids: [] }));
    a += w;
    since++;
  }
}

/** A plot pulled back from its front by d */
function pull(b: Rect, face: Face, d: number): Rect {
  if (face === 'n') return [b[0], b[1] + d, b[2], b[3]];
  if (face === 's') return [b[0], b[1], b[2], b[3] - d];
  if (face === 'w') return [b[0] + d, b[1], b[2], b[3]];
  return [b[0], b[1], b[2] - d, b[3]];
}
/** The building's own footprint (its plot without the strip out front) */
export const bodyOf = (f: Infill): Rect => (f.front ? pull(f.box, f.face, f.front) : f.box);

/** The stoop: steps up to a walk-up's door, from its plot's front strip (where along the front, and how wide) */
export function stoopOf(f: Infill): Rect {
  const [x0, z0, x1, z1] = f.box;
  const alongX = f.face === 'n' || f.face === 's';
  const len = alongX ? x1 - x0 : z1 - z0;
  const c = (alongX ? x0 : z0) + len * 0.3;
  const half = 0.42;
  const depth = f.front - 0.05;
  if (f.face === 'n') return [c - half, z0 + f.front - depth, c + half, z0 + f.front];
  if (f.face === 's') return [c - half, z1 - f.front, c + half, z1 - f.front + depth];
  if (f.face === 'w') return [x0 + f.front - depth, c - half, x0 + f.front, c + half];
  return [x1 - f.front, c - half, x1 - f.front + depth, c + half];
}

function withSolids(f: Infill): Infill {
  f.solids = [[...bodyOf(f), f.h]];
  if (f.type === 'brownstone') f.solids.push([...stoopOf(f), 0.45]);
  return f;
}

/** How far each type stands back from its plot's front: a stoop, café tables, planters and bikes, an entrance canopy (lofts load straight off the street) */
const FRONTS: Record<InfillType, number> = { brownstone: 0.8, shop: 0.5, diner: 0.9, loft: 0, office: 0.6, hotel: 0.7 };

/** Running counts while downtown is filled: a few towers and diners, and the shop, hotel and diner signs taking turns */
const mix = { towers: 0, diners: 0, signs: 0, hotelSigns: 0, dinerSigns: 0 };
const built = { infill: [] as Infill[], alleys: [] as Alley[] };
for (const z of ZONES) fill(z, built);

// Your shops: Dave's Validator in the north-east triangle, the Golden Crumpet in the south-west triangle by the square
// (Crypto Coffee stood beside the Emporium on the west cross street, until its block was cleared for the complex)
for (const [sign, seed] of [
  ['validator', 34],
  ['crumpet', 36],
] as [SignId, number][]) {
  const f = built.infill.find((b) => Math.floor(b.seed / 100) === seed && Math.min(b.box[2] - b.box[0], b.box[3] - b.box[1]) >= 2.6 && b.type !== 'office')!;
  f.type = 'shop';
  f.sign = sign;
  f.floors = Math.max(1, Math.min(f.floors, 3));
  // The café has tables out front
  f.front = sign === 'coffee' ? 0.9 : FRONTS.shop;
  f.h = Math.round((SHOP_H + f.floors * FLOOR + PARAPET) * 100) / 100;
  withSolids(f);
}

/**
 * The centre block's rows, cleared for the Emporium complex (docs/emporium-plan.md Phase 1, the owner's call: all of
 * them go, Crypto Coffee and Slice Pizza with its GM water tower among them). They're still laid above and taken out
 * here, so the running counts (`mix`) every later block's buildings, types and signs come from are as they were
 */
// (and, with the side podiums, Phase 2, the west and east middle blocks' rows: 22 and 23)
const CLEARED_ZONES = [11, 12, 13, 14, 22, 23];
/** In the complex's middle row (the west, centre and east blocks) */
const inComplex = ([x0, z0, x1, z1]: Rect) => z0 >= T1[0] - 1e-6 && z1 <= T1[1] + 1e-6 && (x1 <= T0[1] + 1e-6 || (x0 >= T1[0] - 1e-6 && x1 <= T1[1] + 1e-6) || x0 >= T2[0] - 1e-6);
/** Every infill building downtown */
export const INFILL: Infill[] = built.infill.filter((f) => !CLEARED_ZONES.includes(Math.floor(f.seed / 100)));
const keptAlleys = built.alleys.map((a, i) => ({ a, i })).filter(({ a }) => !inComplex(a.box));
/** Every walk-only alley downtown */
export const ALLEYS: Alley[] = keptAlleys.map(({ a }) => a);
/**
 * Bollards across each of the Emporium plaza's mouths (a row of five a mouth, in turn) (docs/emporium-plan.md Phase 1): where a street meets the closed
 * stretch of a cross street at its crossing, five across it, set in past the sidewalk's width so the people walking
 * along it keep their way; walkers and bikes through, no car (solid)
 */
export const PLAZA_BOLLARDS: Pt[] = (() => {
  const into = WALK_W + 0.3;
  const across = [-1.36, -0.68, 0, 0.68, 1.36];
  const out: Pt[] = [];
  for (const [i, [a, b]] of Object.entries(CAR_FREE.ns)) {
    const x = CORE_ROADS[Number(i) - 1];
    for (const z of [a + LANE + into, b - LANE - into]) for (const k of across) out.push([x + k, z]);
  }
  for (const [i, [a, b]] of Object.entries(CAR_FREE.ew)) {
    const z = CORE_ROADS[Number(i) - 1];
    for (const x of [a + LANE + into, b - LANE - into]) for (const k of across) out.push([x, z + k]);
  }
  // (and across the promenade's two ends, where its sidewalks meet the streets: square across it)
  for (const d of DIAGONALS.filter((q) => q.walk)) {
    const L = Math.hypot(d.to[0] - d.from[0], d.to[1] - d.from[1]);
    const [ux, uz] = [(d.to[0] - d.from[0]) / L, (d.to[1] - d.from[1]) / L];
    // (where its slab is its full width, past the corner its two sidewalks make with the street's kerb: the ring
    // avenue's kerb at one end, the cross street's at the other, at sqrt 2 times the road's half along it, then half
    // its width (its slab is the old asphalt's, LANE either side))
    const ends = [NS_ROADS[0].half * Math.SQRT2 + LANE + into, L - LANE * Math.SQRT2 - LANE - into];
    for (const t of ends) for (const k of across) out.push([d.from[0] + ux * t - uz * k, d.from[1] + uz * t + ux * k]);
  }
  return out;
})();
/** The rooftop the GM water tower stood on (Slice Pizza's, by the Emporium): gone with the centre block's rows */
export const WATER_TOWER: Infill | null = null;
/** A bollard's footprint: half its width */
export const BOLLARD_R = 0.1;

/** Clutter at the back of an alley and along its walls: footprint and height (solid when walking) */
export interface AlleyProp {
  kind: 'bin' | 'crates' | 'pallets';
  box: Rect;
  h: number;
}
/** A caged lamp on an alley wall: where it's fixed, which way it faces (into the alley) and how high */
export interface WallLamp {
  at: Pt;
  out: Pt;
  y: number;
}

/**
 * Each alley's dressing, from the bollards back: a drainpipe and a wall lamp on one wall with
 * stacked crates and a bin past them at the back, pallets leaning on the other wall. The middle
 * stays clear, so the alley can be walked end to end.
 */
function dressAlley(a: Alley) {
  const [x0, z0, x1, z1] = a.box;
  const alongX = x1 - x0 > z1 - z0;
  const len = alongX ? x1 - x0 : z1 - z0;
  const W = alongX ? z1 - z0 : x1 - x0;
  // Distance along from the mouth (t) and across from the first wall (s), to the world
  const [bx, bz] = a.bollards[0];
  const fromLow = alongX ? Math.abs(bx - x0) < Math.abs(bx - x1) : Math.abs(bz - z0) < Math.abs(bz - z1);
  const at = (t: number, s: number): Pt => {
    const along = fromLow ? (alongX ? x0 : z0) + t : (alongX ? x1 : z1) - t;
    return alongX ? [along, z0 + s] : [x0 + s, along];
  };
  const rect = (t0: number, t1: number, s0: number, s1: number): Rect => {
    const [p, q] = [at(t0, s0), at(t1, s1)];
    return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])];
  };
  const props: AlleyProp[] = [
    { kind: 'bin', box: rect(len - 0.95, len - 0.45, 0.08, 0.55), h: 0.6 },
    { kind: 'crates', box: rect(len - 1.55, len - 1.11, 0.08, 0.52), h: 0.72 },
    { kind: 'pallets', box: rect(len * 0.45 - 0.45, len * 0.45 + 0.45, W - 0.17, W - 0.02), h: 0.78 },
  ];
  const lamp: WallLamp = { at: at(len * 0.5, 0), out: alongX ? [0, 1] : [1, 0], y: 2.0 };
  const pipe = at(len * 0.5 - 0.7, 0.06);
  return { props, lamp, pipe };
}
const DRESSED = ALLEYS.map(dressAlley);
export const ALLEY_PROPS: AlleyProp[] = DRESSED.flatMap((d) => d.props);
export const ALLEY_LAMPS: WallLamp[] = DRESSED.map((d) => d.lamp);
/** Drainpipes, one per alley, hugging the lamp's wall (too thin to bump into) */
export const ALLEY_PIPES: Pt[] = DRESSED.map((d) => d.pipe);

/**
 * Walk-only lanes between two landmarks on one block: the alley between the
 * Signal tower and the Apartments, and the courtyard lanes the Post office and
 * Drop 001 front onto (each open to the cross street at one end).
 */
const ALL_LANES: Rect[] = [
  [SEATS['11,0'][0] + BS, SEATS['11,0'][1], SEATS['22,0'][0], SEATS['22,0'][1] + BS],
  [SEATS['0,22'][0], SEATS['0,22'][1] + BS, SEATS['0,11'][0] + BS, SEATS['0,11'][1]],
  [SEATS['22,11'][0], SEATS['22,11'][1] + BS, SEATS['11,22'][0] + BS, SEATS['11,22'][1]],
];
/** (the west and east blocks' lanes went with their landmarks into the side podiums: docs/emporium-plan.md Phase 2) */
const KEPT_LANES = ALL_LANES.map((r, i) => ({ r, i })).filter(({ r }) => !inComplex(r));
export const LANES: Rect[] = KEPT_LANES.map(({ r }) => r);
/**
 * The plan's names for the alleys and then the lanes (streetplan.ts), as they were before the complex took the middle
 * row's: each keeps its own (`alley<i>`, counted over every one ever laid), so nothing left is renamed
 */
export const ALLEY_IDS: string[] = [...keptAlleys.map(({ i }) => `alley${i}`), ...KEPT_LANES.map(({ i }) => `alley${built.alleys.length + i}`)];

/* ---------- Pocket parks and the hangout square ---------- */

export interface Park {
  id: string;
  poly: Pt[];
  trees: Pt[];
  /** Benches: where, and which way the sitter faces (0 is +z) */
  benches: { at: Pt; ry: number }[];
  lamps: Pt[];
}

/** Points inside a triangle, spread on a jittered grid */
function scatter(poly: Pt[], step: number, seed: number, margin: number): Pt[] {
  const r = rng(seed);
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  const out: Pt[] = [];
  for (let x = Math.min(...xs) + margin; x < Math.max(...xs) - margin; x += step)
    for (let z = Math.min(...zs) + margin; z < Math.max(...zs) - margin; z += step) {
      const p: Pt = [x + (r() - 0.5) * step * 0.6, z + (r() - 0.5) * step * 0.6];
      if (insideBy(poly, p, margin)) out.push(p);
    }
  return out;
}
/** Inside an outline and at least `m` from every edge */
export function insideBy(poly: Pt[], p: Pt, m = 0) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  if (!inside || !m) return inside;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j];
    const [bx, bz] = poly[i];
    const vx = bx - ax;
    const vz = bz - az;
    const l2 = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * vx + (p[1] - az) * vz) / l2));
    if (Math.hypot(p[0] - (ax + vx * t), p[1] - (az + vz * t)) < m) return false;
  }
  return true;
}

/** Target practice in the north-west pocket park: where three cardboard dummies stand (combat-sim.ts DUMMIES) */
export const PRACTICE: Pt[] = [
  [1.6, 8.4],
  [1.6, 11.2],
  [3.4, 12.9],
];

export const PARKS: Park[] = BLOCKS_DT.filter((b) => b.use === 'park').map((b, i) => {
  const trees = scatter(b.poly, 1.7, 400 + i, 0.7);
  // Benches round the middle of the triangle, facing it
  const mid: Pt = [b.poly.reduce((s, p) => s + p[0], 0) / 3, b.poly.reduce((s, p) => s + p[1], 0) / 3];
  const benches = [0, 2.1, 4.2]
    .map((a) => ({ at: [mid[0] + Math.cos(a + i) * 1.3, mid[1] + Math.sin(a + i) * 1.3] as Pt, a: a + i }))
    .filter((q) => insideBy(b.poly, q.at, 0.7))
    .map((q) => ({ at: q.at, ry: Math.atan2(mid[0] - q.at[0], mid[1] - q.at[1]) }));
  const clear = (p: Pt) =>
    Math.hypot(p[0] - mid[0], p[1] - mid[1]) > 2.1 &&
    benches.every((q) => Math.hypot(p[0] - q.at[0], p[1] - q.at[1]) > 1.1) &&
    PRACTICE.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 1.2);
  return { id: b.id, poly: b.poly, trees: trees.filter(clear), benches, lamps: [mid] };
});

/**
 * The hangout square: the whole south block (lot outline), an open plaza with a fountain, kiosks,
 * benches and room for a crowd, a block from the Emporium.
 */
export const SQUARE = (() => {
  const [x0, x1] = T1;
  const [z0, z1] = T2;
  const cx = (x0 + x1) / 2;
  return {
    box: [x0, z0, x1, z1] as Rect,
    /** A round fountain towards the south end */
    fountain: { at: [cx, z1 - 3.4] as Pt, r: 1.6 },
    /** Kiosks either side */
    kiosks: [
      [x0 + 0.8, z0 + 7.4, x0 + 3.0, z0 + 9.6],
      [x1 - 3.0, z0 + 7.4, x1 - 0.8, z0 + 9.6],
    ] as Rect[],
    /** Trees in planters round the edge */
    trees: [
      [x0 + 1.4, z0 + 1.4],
      [x1 - 1.4, z0 + 1.4],
      [x0 + 1.4, z1 - 1.4],
      [x1 - 1.4, z1 - 1.4],
      [x0 + 1.6, z1 - 4.4],
      [x1 - 1.6, z1 - 4.4],
    ] as Pt[],
    /** Benches facing the fountain (the sitter looks +z) */
    benches: [-6, -2.5, 2.5, 6].map((dx) => ({ at: [cx + dx, z0 + 8.4] as Pt, ry: 0 })),
    /** Poles for the string lights, round the square */
    poles: [
      [x0 + 0.5, z0 + 0.5],
      [x1 - 0.5, z0 + 0.5],
      [x1 - 0.5, z1 - 0.5],
      [x0 + 0.5, z1 - 0.5],
    ] as Pt[],
  };
})();

/** Lamps along downtown's diagonals (both sides, on the sidewalk) */
export const DIAGONAL_LAMPS: { at: Pt; ry: number }[] = DIAGONALS.flatMap((d) => {
  const [ax, az] = d.from;
  const [bx, bz] = d.to;
  const L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L;
  const uz = (bz - az) / L;
  const out: { at: Pt; ry: number }[] = [];
  for (let s = 9.5; s < L - 7; s += 6.5)
    for (const side of [1, -1]) {
      const off = LANE + WALK_W * 0.55;
      const at: Pt = [ax + ux * s - uz * off * side, az + uz * s + ux * off * side];
      // The arm reaches out over the road
      out.push({ at, ry: Math.atan2(ux * side, uz * side) });
    }
  return out;
});

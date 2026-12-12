/*
 * Larkhill, the hospital and university quarter (the owner's name; docs/campus-plan.md; the owner's call: the east
 * ward's learning and care, on the north bank east of Crestmont between the four country roads). Phase 1: the land and
 * the streets. DOM-free: the street plan (streetplan.ts `cityPlan()`: its blocks), the country roads' fences and
 * dressing (ruralfence.ts, rural3d.ts: `LARK_DRESS`), the trees (landuse.ts), the ground (ground.ts), the lamps
 * (index.ts, lampposts.ts) and the drawing (larkhill3d.ts as you approach: the lanes) read it.
 *
 * - **The four roads** (`LARK_ROADS`: `ew0-e`, `ew1e-e`, `ew2e-e`, `ew3-e`) stay where they are, country roads in the
 *   street plan as before (their lines, joins, loops and traffic untouched: nothing that exists moves). Along the
 *   quarter (`DRESSED`) they're dressed as town streets: no verge, ditch, fence or field gate on a side with one of
 *   Larkhill's blocks (`LARK_DRESS`), a sidewalk and lamps there instead.
 * - **The blocks** (`LARK_BLOCKS`): three rows between the four roads, each in three by the two lanes, and the
 *   hospital's block north of the top road east of the golf club's drive. Lawn inside a sidewalk until they're built on.
 * - **The lanes** (`LARK_LANES`): College Lane and Scholars' Lane, north to south between the rows, bending at each
 *   road they cross. Walked and cycled, not driven (bollards at each mouth): paved ground between the blocks, not
 *   streets in the plan, so no traffic turns off the country roads.
 * - **Larkhill Wood**: the pines north of the top road, either side of the hospital's block, are left standing
 *   (`inLarkhill()` is the built land only).
 * - **Lamps** (`LARK_LAMPS`): lanterns, as Crestmont's, along the sidewalks.
 *
 * Fixed world numbers, north of the river, and short of the country roads' turning loops (x 694 today; further out in
 * the wide test), so nothing reads the edge. Names are made up.
 */
import { EW_ROADS, LANE, WALK_W } from './layout';

type Pt = [number, number];
export type Rect = [number, number, number, number];

/** The district's name (the owner's): its signs and its places */
export const LARKHILL_NAME = 'Larkhill';

/** The four roads' lines (z), north to south, and their country roads in the street plan */
const C = [0, 1, 2, 3].map((i) => EW_ROADS[i].c);
export const LARK_ROADS: { id: string; c: number }[] = ['ew0-e', 'ew1e-e', 'ew2e-e', 'ew3-e'].map((id, i) => ({ id, c: C[i] }));
/** Along them, the stretch dressed as town streets (x): from past where each leaves Crestmont to short of the golf
 * course's footpath and the turning loops */
export const DRESSED: [number, number] = [484, 684];
const [X0, X1] = DRESSED;
const W = WALK_W;
/** A road's kerb to the far side of its sidewalk */
const IN = LANE + W;

/* ---------- The lanes ---------- */

/** A lane's half width (paved, walked and cycled) */
export const LANE_HALF = 1.5;
export interface LarkLane {
  id: string;
  name: string;
  /** Where its middle crosses each of the four roads' lines (x), north to south: it bends at each */
  xs: number[];
}
export const LARK_LANES: LarkLane[] = [
  { id: 'lark-college', name: 'College Lane', xs: [549, 546, 551, 548] },
  { id: 'lark-scholars', name: "Scholars' Lane", xs: [643, 646, 641, 644] },
];
/** A lane's middle at z in row `k` (between road k and road k + 1), and how much wider a slanted lane is across x */
const laneX = (l: LarkLane, k: number, z: number) => l.xs[k] + ((l.xs[k + 1] - l.xs[k]) * (z - C[k])) / (C[k + 1] - C[k]);
const slant = (l: LarkLane, k: number) => Math.hypot(1, (l.xs[k + 1] - l.xs[k]) / (C[k + 1] - C[k]));
/** Each lane's paved pieces, kerb to kerb between two roads: its middle's two ends */
export const LANE_PIECES: { lane: string; row: number; pts: [Pt, Pt] }[] = LARK_LANES.flatMap((l) =>
  [0, 1, 2].map((k) => {
    const [zn, zs] = [C[k] + LANE, C[k + 1] - LANE];
    return { lane: l.id, row: k, pts: [[laneX(l, k, zn), zn] as Pt, [laneX(l, k, zs), zs] as Pt] as [Pt, Pt] };
  })
);
/** Bollards across each lane's mouths (two a mouth, a bike's width between) */
export const BOLLARDS: Pt[] = LANE_PIECES.flatMap(({ pts }) => pts.flatMap(([x, z], e): Pt[] => [-0.7, 0.7].map((o): Pt => [x + o, z + (e ? -0.5 : 0.5)])));

/* ---------- The blocks ---------- */

export interface LarkBlock {
  id: string;
  name: string;
  /** Its outline inside its sidewalk, counter-clockwise from above as streetplan.ts's (west side going south first) */
  poly: Pt[];
  walk: number;
}
const ROWS = ['a', 'b', 'c'];
const COLS = ['w', 'm', 'e'];
/** What each is for (docs/campus-plan.md's draft: built on in Phases 2 to 4) */
const USES: Record<string, string> = {
  aw: 'Shops and cafés',
  am: 'Science block and lecture theatres',
  ae: "Students' union",
  bw: 'Staff houses',
  bm: 'The Old Quad and the library',
  be: 'Great hall',
  cw: 'Halls of residence',
  cm: 'Halls of residence',
  ce: 'New quad',
};
/** The hospital's block (Larkhill General): north of the top road, east of the golf club's drive, under the course */
export const HOSPITAL: Rect = [507, -30, 569, C[0] - IN];
export const LARK_BLOCKS: LarkBlock[] = [
  ...ROWS.flatMap((row, k) =>
    COLS.map((col, j): LarkBlock => {
      const [zn, zs] = [C[k] + IN, C[k + 1] - IN];
      // (its west and east sides: the quarter's ends, or a lane's sidewalk)
      const side = (z: number, east: boolean) => {
        const l = LARK_LANES[east ? j : j - 1];
        if (!l) return east ? X1 - W : X0 + W;
        return laneX(l, k, z) + (east ? -1 : 1) * (LANE_HALF + W) * slant(l, k);
      };
      return {
        id: `lark-${row}${col}`,
        name: USES[row + col],
        poly: [
          [side(zn, false), zn],
          [side(zs, false), zs],
          [side(zs, true), zs],
          [side(zn, true), zn],
        ],
        walk: W,
      };
    })
  ),
  {
    id: 'lark-hospital',
    name: 'Larkhill General',
    poly: [
      [HOSPITAL[0], HOSPITAL[1]],
      [HOSPITAL[0], HOSPITAL[3]],
      [HOSPITAL[2], HOSPITAL[3]],
      [HOSPITAL[2], HOSPITAL[1]],
    ],
    walk: W,
  },
];

/* ---------- The land ---------- */

/** The hospital's block with its sidewalk */
const HOSPITAL_LAND: Rect = [HOSPITAL[0] - W, HOSPITAL[1] - W, HOSPITAL[2] + W, HOSPITAL[3] + W];
/** The rows' land: the dressed stretch from the top road's north kerb to the bottom road's south kerb */
const ROWS_LAND: Rect = [X0, C[0] - LANE, X1, C[3] + LANE];
/** The quarter's built land's box (the drawing's district; the trees keep off what's in it: `inLarkhill()`) */
export const LARKHILL_RECT: Rect = [X0, HOSPITAL_LAND[1], X1, ROWS_LAND[3]];
const inRect = (r: Rect, x: number, z: number, m: number) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
/** Is x, z on Larkhill's built land (`m` round it): the rows and the hospital's block, not the wood north of the top road */
export const inLarkhill = (x: number, z: number, m = 0) => inRect(ROWS_LAND, x, z, m) || inRect(HOSPITAL_LAND, x, z, m);

/* ---------- The four roads' dressing ---------- */

/**
 * Where a country road's side is Larkhill's (a sidewalk there: no verge, ditch, fence or gate): its run in the street
 * plan, the side (-1 north, +1 south: ruraldress.ts `atRun()`'s across), from and to along it (x)
 */
export interface Dress {
  run: string;
  side: 1 | -1;
  from: number;
  to: number;
}
/** The botanic garden's gate on the top road's north side (x from, to: larkgreen.ts): the fence opens there */
export const BOTANIC_GATE: [number, number] = [630.5, 633.5];
export const LARK_DRESS: Dress[] = [
  { run: LARK_ROADS[0].id, side: -1, from: BOTANIC_GATE[0], to: BOTANIC_GATE[1] },
  // The top road: the hospital's block north of it (the wood keeps its fence), the first row south
  { run: LARK_ROADS[0].id, side: -1, from: HOSPITAL_LAND[0], to: HOSPITAL_LAND[2] },
  { run: LARK_ROADS[0].id, side: 1, from: X0, to: X1 },
  { run: LARK_ROADS[1].id, side: -1, from: X0, to: X1 },
  { run: LARK_ROADS[1].id, side: 1, from: X0, to: X1 },
  { run: LARK_ROADS[2].id, side: -1, from: X0, to: X1 },
  { run: LARK_ROADS[2].id, side: 1, from: X0, to: X1 },
  // The bottom road: the third row north of it (its south side is the river's bank)
  { run: LARK_ROADS[3].id, side: -1, from: X0, to: X1 },
];
/** The stretches of a run's side from a to b that aren't dressed (what the country road still draws there) */
export function undressed(run: string, side: number, a: number, b: number): [number, number][] {
  let out: [number, number][] = [[Math.min(a, b), Math.max(a, b)]];
  for (const d of LARK_DRESS) {
    if (d.run !== run || d.side !== side) continue;
    out = out.flatMap(([p, q]): [number, number][] => (d.to <= p || d.from >= q ? [[p, q]] : [...(d.from > p ? [[p, d.from] as [number, number]] : []), ...(d.to < q ? [[d.to, q] as [number, number]] : [])]));
  }
  return out;
}
const GAP_PAST = 2.4;
/** The same as gaps in the fences (x0, z0, x1, z1: ruralfence.ts leaves each open, and stands no field gate in it) */
export const LARK_GAPS: Rect[] = LARK_DRESS.map((d) => {
  const c = LARK_ROADS.find((r) => r.id === d.run)!.c;
  // (a little past the sidewalk's ends: a fence's last post stands off the slab and the hedge round its end, verges.ts)
  return d.side < 0 ? [d.from - GAP_PAST, c - 6, d.to + GAP_PAST, c - 0.5] : [d.from - GAP_PAST, c + 0.5, d.to + GAP_PAST, c + 6];
});

/* ---------- Lamps ---------- */

/** The sidewalks' top (world.ts SLAB) */
const SLAB_Y = 0.15;
/** Between the lamps along a sidewalk, and how far each stands from a lane's mouth */
const LAMP_GAP = 18;
const MOUTH_CLEAR = 4;
/** Where no lamp stands on a sidewalk: before the hospital's ambulance bays (larkgeneral.ts `EMERGENCY`) */
const LAMP_CLEAR: { run: string; side: number; from: number; to: number }[] = [{ run: 'ew0-e', side: -1, from: 521, to: 534 }];
/** Lamps: x, z, the way the arm reaches (over the street), the foot's height; lanterns (lampposts.ts) */
export const LARK_LAMPS: [number, number, number, number][] = LARK_ROADS.flatMap(({ id, c }, k) => {
  const out: [number, number, number, number][] = [];
  let n = 0;
  for (let x = X0 + 12; x < X1 - 6; x += LAMP_GAP, n++) {
    // (each side in turn, on a side that has a sidewalk there; clear of the lanes' mouths)
    const side = (n + k) % 2 ? 1 : -1;
    if (!LARK_DRESS.some((d) => d.run === id && d.side === side && x > d.from + 2 && x < d.to - 2)) continue;
    if (LARK_LANES.some((l) => Math.abs(x - l.xs[k]) < MOUTH_CLEAR)) continue;
    if (LAMP_CLEAR.some((c) => c.run === id && c.side === side && x > c.from && x < c.to)) continue;
    // (a lamp's arm reaches along cos ry, -sin ry: world.ts buildLamps())
    out.push([x, c + side * (LANE + 0.45), (side * Math.PI) / 2, SLAB_Y]);
  }
  return out;
});

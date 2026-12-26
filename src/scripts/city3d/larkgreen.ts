/*
 * Larkhill's green and its river (docs/campus-plan.md Phase 5). DOM-free: the numbers, what's solid (solids.ts
 * `SOLIDS`), the land the wood's trees keep off (landuse.ts) and where the doors are; larkgreen3d.ts draws them in
 * Larkhill's chunk.
 *
 * - **The sports ground** (`TRACK`, `PITCH`, `PAVILION`) on the middle-west block (`lark-bw`): a running track round
 *   a pitch, the pavilion at its east end with a veranda onto it.
 * - **The botanic garden** (`BOTANIC`) in a clearing of Larkhill Wood north of the top road, east of the hospital:
 *   inside a clipped hedge, the glasshouse (`GLASSHOUSE`), a round pond, planted beds, gravel paths. A gate onto the
 *   top road (`BOTANIC.gate`: the road's verge, ditch and fence open there, larkhill.ts `LARK_DRESS`) and one west
 *   onto a path through the wood to the hospital (`WOOD_PATH`): never a dead end. On the open ground (y 0), not a
 *   block's slab.
 * - **The river walk** is the promenade the bank had (world.ts), dressed along the quarter: benches (`WALK_BENCHES`),
 *   low lanterns (`WALK_LANTERNS`) and trees on the flat of the bank (`WALK_TREES`).
 * - **The boathouse** (`BOATHOUSE`) where the bank is widest, below the New Quad: its doors to the water, a slipway
 *   down the bank and a pontoon (`PONTOON`) short of the boats' lanes, racks of shells beside it.
 * - **The street trees** (`STREET_TREES`): along the blocks' edges by the four roads, clear of everything built.
 *
 * Fixed world numbers north of the river and in its bank, nowhere near the edge. Made-up names only.
 */
import { BOTANIC_GATE, DRESSED, LARK_LANES, LARK_ROADS, type Rect } from './larkhill';
import { LANE, WALK_W } from './layout';
import type { Box } from './solids';
import { GENERAL_BLOCK, GENERAL_SOLIDS, FORECOURT } from './larkgeneral';
import { COURT, QUADS, QUAD_SOLIDS, LIBRARY, HALL } from './larkquads';
import { CAMPUS_SOLIDS, HALLS, ROW, TERRACE, porchRect } from './larkcampus';

type Pt = [number, number];
/** The sidewalks' top (world.ts SLAB): what stands on a block */
export const S = 0.15;

/* ---------- The sports ground ---------- */

/** The running track: its middle, half its straights' length, its inner and outer radius */
export const TRACK = { x: 510, z: 30, half: 13, r0: 5.4, r1: 7.9 };
/** The pitch inside it */
export const PITCH: Rect = [TRACK.x - TRACK.half - 1, TRACK.z - TRACK.r0 + 0.9, TRACK.x + TRACK.half + 1, TRACK.z + TRACK.r0 - 0.9];
/** The pavilion at the east end: its walls, eaves and roof's rise, the veranda on its west side */
export const PAVILION = { name: 'PAVILION', rect: [536, 24.5, 541.5, 35.5] as Rect, h: 3.3, rise: 1.5, veranda: 1.8 };
/** Is x, z on the track or inside it */
export function onTrack(x: number, z: number, m = 0) {
  const dx = Math.max(0, Math.abs(x - TRACK.x) - TRACK.half);
  return Math.hypot(dx, z - TRACK.z) < TRACK.r1 + m;
}

/* ---------- The botanic garden ---------- */

export const BOTANIC = {
  name: 'BOTANIC GARDEN',
  /** Inside its hedge */
  rect: [600, -29, 660, -10.6] as Rect,
  hedge: { w: 0.5, h: 0.9 },
  /** Its gates: south onto the top road (x from, to), west onto the wood's path (z from, to) */
  gate: BOTANIC_GATE,
  west: [-14.5, -12] as [number, number],
  pond: { x: 611, z: -19.8, r: 3.1 },
  /** The planted beds */
  beds: [
    [604.5, -15.5, 609.5, -12.2],
    [613, -15.5, 624, -12.2],
    [634, -15.5, 645, -12.2],
    [648, -15.5, 657.5, -12.2],
    [648, -27.2, 657.5, -18.5],
  ] as Rect[],
  trees: [
    [603.2, -26.6, 1.2],
    [618.5, -26.8, 1.05],
    [646.3, -23.4, 1.1],
    [645.8, -19.6, 0.95],
    [620, -23.2, 1],
  ] as [number, number, number][],
  benches: [
    [611, -24.6, 0],
    [616.4, -19.8, -Math.PI / 2],
    [640, -18.3, 0],
  ] as [number, number, number][],
  /** The gravel paths inside: in from the west gate and down to the long walk, the long walk (it meets the gravel
   * round the pond), up from the south gate to the glasshouse's door */
  paths: [
    [600, -14.5, 602.6, -12],
    [601, -17.6, 602.6, -12],
    [601, -17.6, 659, -16.4],
    [630.5, -19.8, 633.5, -10.6],
  ] as Rect[],
};
/** The glasshouse: its walls, their height, the barrel roof's rise; the taller middle bay across it */
export const GLASSHOUSE = { rect: [622, -27.4, 642, -20.6] as Rect, h: 2.5, rise: 2.2, bay: [629.2, -28.2, 634.8, -19.8] as Rect, bayH: 3.4, bayRise: 2.4 };
export const GLASSHOUSE_TOP = GLASSHOUSE.bayH + GLASSHOUSE.bayRise;
/** The gap the hedge along the hospital block's east edge has (verges.ts: the test holds it open), z from, to */
const HEDGE_GAP: [number, number] = [-13.85, -12.55];
/** The footpath through the wood, from the hospital's block (through its hedge's gap) to the garden's west gate */
export const WOOD_PATH: Rect = [GENERAL_BLOCK[2] - 0.1, HEDGE_GAP[0], BOTANIC.rect[0], HEDGE_GAP[1]];
/** The way in from the top road: from its kerb to the south gate */
export const GATE_PATH: Rect = [BOTANIC.gate[0], BOTANIC.rect[3], BOTANIC.gate[1], LARK_ROADS[0].c - LANE];
/** The garden's land with its hedge (the wood's trees keep off it, and off the two paths) */
export const BOTANIC_LAND: Rect = [BOTANIC.rect[0] - BOTANIC.hedge.w, BOTANIC.rect[1] - BOTANIC.hedge.w, BOTANIC.rect[2] + BOTANIC.hedge.w, BOTANIC.rect[3] + BOTANIC.hedge.w];
/** The hedge as runs, broken at the two gates */
export const BOTANIC_HEDGES: Rect[] = (() => {
  const [x0, z0, x1, z1] = BOTANIC_LAND;
  const w = BOTANIC.hedge.w;
  const [g0, g1] = BOTANIC.gate;
  const [w0, w1] = BOTANIC.west;
  return [
    [x0, z0, x1, z0 + w],
    [x1 - w, z0 + w, x1, z1 - w],
    [x0, z1 - w, g0, z1],
    [g1, z1 - w, x1, z1],
    [x0, z0 + w, x0 + w, w0],
    [x0, w1, x0 + w, z1 - w],
  ];
})();

/* ---------- The river walk and the boathouse ---------- */

/** The promenade's line along the bank (world.ts: from the bank avenue's old kerb to the river's band) */
export const WALK = { z0: 68.2, z1: 70.75, x0: DRESSED[0] + 2, x1: DRESSED[1] - 2 };
/** The boathouse: its walls on the flat of the bank, eaves and roof's rise (the ridge along x), its doors south */
export const BOATHOUSE = { name: 'BOATHOUSE', rect: [646, 71.3, 658, 75.3] as Rect, h: 3.2, rise: 1.6 };
/** The slipway down the bank from its doors, and the pontoon on the water at its foot (x0, z0, x1, z1) */
export const SLIPWAY: Rect = [649.5, BOATHOUSE.rect[3], 654.5, 79.6];
export const PONTOON: Rect = [647.5, 79.2, 656.5, 81.4];
/** The racks of shells east of it (x, z of each rack's middle; the shells lie along x) */
export const RACKS: Pt[] = [
  [661.5, 72.4],
  [661.5, 74.2],
];
/** Benches along the walk, facing the water */
export const WALK_BENCHES: Pt[] = Array.from({ length: 9 }, (_, k): Pt => [WALK.x0 + 10 + k * 22, WALK.z0 + 0.45]).filter(([x]) => x < BOATHOUSE.rect[0] - 2 || x > BOATHOUSE.rect[2] + 2);
/** Low lanterns along the walk's water side, between the benches (drawn in the chunk, near only: not street lamps) */
export const WALK_LANTERNS: Pt[] = Array.from({ length: 8 }, (_, k): Pt => [WALK.x0 + 21 + k * 22, WALK.z1 - 0.3]);
/** Trees on the flat of the bank where it's wide (x, z, size) */
export const WALK_TREES: [number, number, number][] = [
  [489, 73.2, 1.25],
  [497, 74.4, 1.4],
  [506, 74.6, 1.3],
  [515, 73.6, 1.2],
  [636, 72.4, 1.15],
  [666.5, 73.2, 1.3],
  [674, 72.6, 1.2],
];

/* ---------- The street trees ---------- */

/** Where no street tree stands (with a little round each): the forecourts, courts, terraces and pavements */
const TREE_CLEAR: Rect[] = [
  FORECOURT,
  COURT,
  TERRACE.rect,
  [ROW.rect[0] - 1, ROW.rect[3], ROW.rect[2] + 1, ROW.rect[3] + 2.2],
  [LIBRARY.portico.x0 - 1, LIBRARY.portico.z - 2, LIBRARY.portico.x1 + 1, LIBRARY.rect[1]],
  [HALL.porch[0] - 2.5, HALL.porch[1] - 0.5, HALL.porch[2], HALL.porch[3] + 0.5],
  ...HALLS.map((h): Rect => [porchRect(h)[0] - 0.5, porchRect(h)[1], porchRect(h)[2] + 0.5, porchRect(h)[3] + 2.4]),
  // (every gateway's way in, out to the road)
  ...QUADS.flatMap((q) =>
    q.gates.map((g): Rect => (g.side === 'n' || g.side === 's' ? [g.at - g.w / 2 - 0.6, q.rect[1] - 3, g.at + g.w / 2 + 0.6, q.rect[3] + 3] : [q.rect[0] - 3, g.at - g.w / 2 - 0.6, q.rect[2] + 3, g.at + g.w / 2 + 0.6]))
  ),
];
const BUILT: Box[] = [...GENERAL_SOLIDS, ...QUAD_SOLIDS, ...CAMPUS_SOLIDS];
const hits = (x: number, z: number, r: readonly number[], m: number) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
/** Between the street trees along a block's edge, and how far in from the sidewalk they stand */
const TREE_GAP = 11;
const TREE_IN = 1.1;
/** The street trees: x, z, size (seeded by where each stands, so they don't change) */
export const STREET_TREES: [number, number, number][] = LARK_ROADS.flatMap(({ c }, k) =>
  ([-1, 1] as const).flatMap((side) => {
    // (the top road's north side is the hospital's block and the wood; the bottom road's south side is the bank)
    if ((k === 0 && side < 0) || (k === LARK_ROADS.length - 1 && side > 0)) return [];
    const z = c + side * (LANE + WALK_W + TREE_IN);
    const out: [number, number, number][] = [];
    for (let x = DRESSED[0] + 6 + (k % 2) * 4; x < DRESSED[1] - 4; x += TREE_GAP) {
      if (LARK_LANES.some((l) => Math.abs(x - l.xs[k]) < 5.5)) continue;
      if (BUILT.some((b) => hits(x, z, b, 1.6)) || TREE_CLEAR.some((r) => hits(x, z, r, 1.2)) || onTrack(x, z, 1.6) || hits(x, z, PAVILION.rect, 2.4)) continue;
      out.push([x, z, 0.95 + ((Math.round(x * 7 + c * 13) % 5) + 5) % 5 * 0.07]);
    }
    return out;
  })
);

/** The tallest thing here, over the ground (the test: under the old roof) */
export const GREEN_TOP = Math.max(S + PAVILION.h + PAVILION.rise, GLASSHOUSE_TOP, BOATHOUSE.h + BOATHOUSE.rise);

/** Where a visitor stands at each door */
export const GREEN_DOORS = {
  pavilion: { x: PAVILION.rect[0] - PAVILION.veranda - 0.7, z: (PAVILION.rect[1] + PAVILION.rect[3]) / 2 },
  glasshouse: { x: (GLASSHOUSE.bay[0] + GLASSHOUSE.bay[2]) / 2, z: GLASSHOUSE.bay[3] + 0.8 },
  boathouse: { x: BOATHOUSE.rect[0] - 0.8, z: (BOATHOUSE.rect[1] + BOATHOUSE.rect[3]) / 2 },
};

/* ---------- What's solid (solids.ts `SOLIDS`) ---------- */

const boxOf = (r: Rect, h: number): Box => [r[0], r[1], r[2], r[3], h];
const sq = (x: number, z: number, r: number, h: number): Box => [x - r, z - r, x + r, z + r, h];
/** The veranda's posts along its west edge */
export const VERANDA_POSTS: Pt[] = [0, 1, 2, 3].map((k): Pt => [PAVILION.rect[0] - PAVILION.veranda + 0.1, PAVILION.rect[1] + 0.2 + (k * (PAVILION.rect[3] - PAVILION.rect[1] - 0.4)) / 3]);
/** What stands off the blocks: in the garden's clearing and on the bank (the test: on open ground, not a slab) */
export const GREEN_OPEN_SOLIDS: Box[] = [
  ...BOTANIC_HEDGES.map((r) => boxOf(r, BOTANIC.hedge.h)),
  boxOf(GLASSHOUSE.rect, GLASSHOUSE.h + GLASSHOUSE.rise),
  boxOf(GLASSHOUSE.bay, GLASSHOUSE_TOP),
  sq(BOTANIC.pond.x, BOTANIC.pond.z, BOTANIC.pond.r * 0.85, 0.35),
  ...BOTANIC.beds.map((r) => boxOf(r, 0.3)),
  boxOf(BOATHOUSE.rect, BOATHOUSE.h + BOATHOUSE.rise),
  ...RACKS.map(([x, z]): Box => [x - 2.2, z - 0.4, x + 2.2, z + 0.4, 1.4]),
  // (the trees' trunks)
  ...WALK_TREES.map(([x, z]) => sq(x, z, 0.12, 2)),
  ...BOTANIC.trees.map(([x, z]) => sq(x, z, 0.12, 2)),
];
export const GREEN_SOLIDS: Box[] = [
  boxOf(PAVILION.rect, S + PAVILION.h + PAVILION.rise),
  ...VERANDA_POSTS.map(([x, z]) => sq(x, z, 0.08, S + PAVILION.h)),
  ...STREET_TREES.map(([x, z]) => sq(x, z, 0.1, 2)),
  ...GREEN_OPEN_SOLIDS,
];
/** What the wood's trees keep off (landuse.ts `KEEPS`): the garden, the two paths, the boathouse and its racks */
export const GREEN_KEEPS: { id: string; rect: Rect; m: number }[] = [
  { id: 'larkhill-botanic', rect: BOTANIC_LAND, m: 1.5 },
  { id: 'larkhill-woodpath', rect: WOOD_PATH, m: 0.8 },
  { id: 'larkhill-gatepath', rect: GATE_PATH, m: 0.8 },
  { id: 'larkhill-boathouse', rect: [BOATHOUSE.rect[0] - 1, WALK.z1, 664.5, BOATHOUSE.rect[3] + 1], m: 1 },
];

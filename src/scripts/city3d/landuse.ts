/*
 * Where the outskirts' trees may stand: one clearing rule (docs/blend-plan.md
 * Phase 1; DOM-free, tested in tests/landuse.test.ts and
 * tests/outskirts.test.ts). Everything the trees keep off is here as data, in
 * one list (`KEEPS`): the ring highway and every street of the plan with its
 * slip lanes, each district's land, the airport and the low end of its
 * approach, the river, the hills (which carry their own planting) and the
 * metro's line. Before, the list was spread over five modules
 * (`keepTreesOff()` calls, some made after the trees were placed), with a box
 * round every highway junction and a strip along every arterial.
 *
 * Every margin is wobbled (`wobble()`: a smooth seeded noise, 0 to `WOBBLE`
 * further out), so a tree line along a street or a district's edge comes out
 * ragged, as it grows, never as straight as a ruler. The wobble only ever
 * adds to a margin: nowhere a tree couldn't stand before can it stand now
 * (but where the junctions' boxes were wider than their slip lanes).
 *
 * The list is filed by tile (`TILE`) so a spot asks only what's near it.
 */
import { RACEWAY_PAD, RACEWAY_PATH } from './riverbus';
import { RURAL_KEEPS } from './ruraldress';
import { RAMP_CLEAR } from './viaduct';
import { EXT, LANE, RIVER } from './layout';
import { PLAN, type Pt, raised } from './streetplan';
import { HIGHWAY_HALF, fromHighway } from './highway';
import { MALL_AREA } from './mall';
import { BED, CREST_RECT, FOOTHILL_Z, nearHillRoad } from './crestmont';
import { naturalAt } from './terrain';
import { KART2_KEEP } from './kartswitch';
import { IRONSIDE_RECT, inIronside } from './industry';
import { PYLON_KEEPS } from './ironpower';
import { HEADWALL_KEEP } from './ironwater';
import { DOCKS_RECT, inDocks } from './docks';
import { LARKHILL_RECT, inLarkhill } from './larkhill';
import { GREEN_KEEPS } from './larkgreen';
import { SUNRIDGE_RECT, inSunridge } from './sunridge';
import { STRIP_RECT } from './strip';
import { SOUTHFIELD_RECT, YARDS_RECT } from './southfield';
import { BEND_REACH, PARKWAY, PROMENADE, SOUTHSIDE, inTown } from './outer';
import { TERRAIN_RECT } from './hills';
import { AIRPORT_AREAS, RUNWAY } from './airfield';
import { inChannel } from './river';
import { TRENCH_RECT } from './trenches';
import { WATERFRONT_RECT } from './waterfront';
import { UPTOWN_RECT } from './uptown';
import { WESTLAKE_RECT } from './westlake';
import { FIELD_PATH, FIELD_PATH_W, ROAD_RECTS as STADIUM_ROAD_RECTS } from './stadiumroad';
import { TRACKS } from './metro';
import { FRINGE_KEEPS } from './fringes';
import { FOOTPATH as LOT9_PATH, LOT9_RECT, inLot9 } from './lot9';
import { ENDSWOOD_RECT, inEndswood } from './endswood';
import { BROOK, BROOK_HALF, BROOK_WALK, REC, WATERSIDE } from './south';
import { distTo, inside } from './streetfaces';
import { RAMP, VERGES } from './verges';
import { TILE, tileKey } from './tiles';
import type { Rect } from './tiles';
import { AIRBASE_LAND, airbaseKeep } from './airbase';
import { FOOTPATH, GOLF_RECT, PATH_HALF, golfLand } from './golflift';

/** How far further out a margin may wobble (tiles), and the noise's size (tiles across a swell) */
export const WOBBLE = 3;
export const WOBBLE_CELL = 14;
/** A street's verge: trees keep this far off its asphalt (and its slip lanes', the highway's own is `HIGHWAY_VERGE`) */
export const STREET_VERGE = 0.8;
export const HIGHWAY_VERGE = 1.5;
/** How far the metro's line keeps the trees off (no tree under the el) */
export const EL_CLEAR = 6;

/** What a tree keeps off: its box (with its margin and the wobble's most, for filing it) and the test, given the wobble at the spot */
export interface Keep {
  id: string;
  box: Rect;
  /** Part of the ring highway */
  highway?: boolean;
  /** Land kept clear since the densities were measured (the districts built since, their streets, the metro): left
   * out with the highway when measuring the land as it was (`freeLand()` in outskirts.ts) */
  since?: boolean;
  /** Land that was kept clear when the densities were measured but isn't any more (the kart park's site north of the
   * highway before it moved west): counted when measuring, never kept off */
  gone?: boolean;
  hit(x: number, z: number, w: number): boolean;
}

/* ---------- The wobble ---------- */

/** A lattice point's own number, 0-1 (integer hash: asked for every tree tried) */
function corner(i: number, j: number) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** A smooth seeded noise, 0-1, on a lattice `WOBBLE_CELL` apart, turned off the world's grid so its swells come out round */
export function noise(x: number, z: number) {
  const u = (x * 0.8 + z * 0.6) / WOBBLE_CELL;
  const v = (z * 0.8 - x * 0.6) / WOBBLE_CELL;
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  const [a, b] = [ease(u - i), ease(v - j)];
  const top = corner(i, j) * (1 - a) + corner(i + 1, j) * a;
  const bottom = corner(i, j + 1) * (1 - a) + corner(i + 1, j + 1) * a;
  return top * (1 - b) + bottom * b;
}
/** How much further out than its margin a tree keeps at x, z (0 to `WOBBLE`) */
export const wobble = (x: number, z: number) => WOBBLE * noise(x, z);

/* ---------- What the trees keep off ---------- */

const grow = (r: Rect, m: number): Rect => [r[0] - m, r[1] - m, r[2] + m, r[3] + m];
const inRect = (r: Rect, x: number, z: number, m: number) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
/** The kart park's land north of the highway in the north-east, where it stood when the densities were measured (kartfacility.ts `KART_RECTS` then) */
const KARTS_GONE: Rect[] = [
  [113, -311.5, 225, -191.5],
  [64.5, -190.7, 140, -185.3],
  [72.3, -236.7, 109.7, -188],
];
/** A district's land as a rectangle, kept off by `m` (and the wobble) */
const land = (id: string, r: Rect, m: number, since = false): Keep => ({ id, since, box: grow(r, m + WOBBLE), hit: (x, z, w) => inRect(r, x, z, m + w) });
/** A line's or an outline's box */
const boxOf = (pts: readonly Pt[]): Rect => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
/** Land with a test of its own (`m` its margin), inside a box */
const shaped = (id: string, box: Rect, m: number, test: (x: number, z: number, m: number) => boolean): Keep => ({ id, box: grow(box, m + WOBBLE), hit: (x, z, w) => test(x, z, m + w) });
/** A line kept clear of by `m` either side (its segments' boxes, each its own keep) */
function line(id: string, pts: readonly Pt[], m: number, highway = false, since = false): Keep[] {
  const out: Keep[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const vx = b[0] - a[0];
    const vz = b[1] - a[1];
    const l2 = vx * vx + vz * vz;
    out.push({
      id,
      highway,
      since,
      box: [Math.min(a[0], b[0]) - m - WOBBLE, Math.min(a[1], b[1]) - m - WOBBLE, Math.max(a[0], b[0]) + m + WOBBLE, Math.max(a[1], b[1]) + m + WOBBLE],
      hit: (x, z, w) => {
        const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2)) : 0;
        const dx = x - (a[0] + vx * t);
        const dz = z - (a[1] + vz * t);
        const r = m + w;
        return dx * dx + dz * dz < r * r;
      },
    });
  }
  return out;
}
const WORLD: Rect = [EXT[0] - 50, EXT[0] - 50, EXT[1] + 50, EXT[1] + 50];
/** The town's box: the promenades' reach, the Parkway's top and the Southside Loop's bottom (outer.ts) */
export const TOWN_BOX: Rect = [PROMENADE.x[0], Math.min(...PARKWAY.map((p) => p[1])), PROMENADE.x[1], Math.max(...SOUTHSIDE.map((p) => p[1]))];

/** Everything the outskirts' trees keep off */
export const KEEPS: Keep[] = [
  // The ring highway and its verges (highway.ts)...
  { id: 'highway', highway: true, box: WORLD, hit: (x, z, w) => fromHighway(x, z) < HIGHWAY_HALF + HIGHWAY_VERGE + w },
  // ...and every street of the plan, its slip lanes too (the arterials out to the world's edge among them)
  // (the arterials, `ns`/`ew`, were the only streets out of town when the densities were measured)
  ...PLAN.streets.filter((s) => !raised(s)).flatMap((s) => line(`street:${s.id}`, s.loop ? [...s.pts, s.pts[0]] : s.pts, s.half + STREET_VERGE, false, !/^(ns|ew)\d/.test(s.id))),
  // The town (inside the bends, the river and its banks) and the bends themselves (outer.ts)
  shaped('town', grow(TOWN_BOX, BEND_REACH), 1.2, (x, z, m) => inTown([x, z], m)),
  // The shopping plaza, the mall, its loop and car parks, and Uptown North (mall.ts)
  land('mall', MALL_AREA, 0),
  // Crestmont: the Flats (their own planting), the hill roads and their beds, and the hills, which carry their own oaks and scrub
  land('crest-flats', [CREST_RECT[0], FOOTHILL_Z - LANE - 2, CREST_RECT[2], CREST_RECT[3]], 0),
  shaped('crest-roads', CREST_RECT, BED.shoulder + 1.5, (x, z, m) => nearHillRoad(x, z, m)),
  { id: 'hills', box: TERRAIN_RECT, hit: (x, z) => naturalAt(x, z) > 0.4 },
  // Riverside Raceway on the south bank west of the Docks (kartswitch.ts `KART2_KEEP`, docs/kart-harbour-plan.md
  // Phase 8); the kart park's land west of exit 8 is open again, and its land north of the highway in the north-east
  // as it was, for measuring only (open land again too)
  ...KART2_KEEP.map((r, i) => land(`karts-${i}`, r, 3, true)),
  ...KARTS_GONE.map((r, i): Keep => ({ ...land(`karts-gone-${i}`, r, 3), gone: true })),
  // The Docks (their own quays and yards, the basin), Sunridge (its own planting), The Trenches and its waterfront
  shaped('docks', DOCKS_RECT, 3, (x, z, m) => inDocks(x, z, m)),
  // Ironside Works west of the raceway (industry.ts, docs/industry-plan.md Phase 1): its yards and streets; the pines
  // between it and the raceway stay as its belt
  shaped('ironside', IRONSIDE_RECT, 1, (x, z, m) => inIronside(x, z, m)),
  // ...and its power station's pylons, east across the open land south of the raceway (ironpower.ts)
  // (the land's last faint rolls there, a few centimetres, go level under them, as under everything that stands)
  ...PYLON_KEEPS.map((r, i) => land(`pylon-${i}`, r, 1, true)),
  // ...and its water works' intake's headwall on the river's bank (ironwater.ts)
  land('iron-headwall', HEADWALL_KEEP, 1, true),
  // Larkhill's built land east of Crestmont (larkhill.ts): the wood north of its top road keeps its pines
  shaped('larkhill', LARKHILL_RECT, 3, (x, z, m) => inLarkhill(x, z, m)),
  // ...and the botanic garden's clearing in it, the paths to it, the boathouse on the bank (larkgreen.ts, Phase 5)
  ...GREEN_KEEPS.map((k) => land(k.id, k.rect, k.m, true)),
  shaped('sunridge', SUNRIDGE_RECT, 2, (x, z, m) => inSunridge(x, z, m)),
  // The Neon Mile: its boulevard and lots, laid out on the kart park's old land since (strip.ts)
  land('strip', STRIP_RECT, 3, true),
  // Southfield (southfield.ts, docs/blend-plan.md Phase 5a): its park, allotments and gardens, and the yards' blocks
  land('southfield', SOUTHFIELD_RECT, 1, true),
  land('southyards', YARDS_RECT, 2, true),
  // South of The Trenches re-laid (south.ts, docs/south-plan.md Phase 1b): its built-up land (its blocks and its
  // streets with their sidewalks: endswood.ts `inEndswood()`; the fields round it keep their trees), the brook and its
  // banks, the rec ground; Lot 9, the trailer park, south-east of it (lot9.ts), its land following its wandering fence
  { ...shaped('endswood', ENDSWOOD_RECT, 2, (x, z, m) => inEndswood(x, z, m)), since: true },
  ...line('south-brook', BROOK, BROOK_HALF + 2, false, true),
  // (the brook's bank path and its waterside trees: docs/brook-plan.md)
  ...line('brook-walk', BROOK_WALK.north, 1.6, false, true),
  ...line('brook-walk', BROOK_WALK.south, 1.6, false, true),
  ...WATERSIDE.map((p) => land('brook-tree', [p[0], p[1], p[0], p[1]], 3.5, true)),
  { ...shaped('south-rec', boxOf(REC), 1, (x, z, m) => inside(REC, [x, z]) || distTo(REC, [x, z], true) < m), since: true },
  { ...shaped('lot9', LOT9_RECT, 2, inLot9), since: true },
  // Northgate Air Base (airbase.ts, docs/military-plan.md Phase 1): its fence's line, gates, visitors' area, avenue and
  // the lots kept for later (the rest of it keeps its woods)
  { ...shaped('airbase', AIRBASE_LAND, 2, airbaseKeep), since: true },
  ...line('lot9-path', LOT9_PATH, 1.5, false, true),
  // The golf course (golflift.ts, docs/golf-plan.md Phases 2 and 3): all its land (its own woods stand there instead:
  // golflift.ts `golfTrees()`) and the footpath out to the country road (Clubhouse Drive's a street of the plan: above)
  { id: 'golf', since: true, box: GOLF_RECT, hit: (x, z) => golfLand(x, z) > 0 },
  ...line('golf-footpath', FOOTPATH, PATH_HALF + 1.5, false, true),
  // The slivers by the highway (fringes.ts, docs/blend-plan.md Phase 5c): the Kiln Lane substation and its drive, the
  // billboards, Sunridge's wash and the path beside it
  ...FRINGE_KEEPS.rects.map((r, i) => land(`fringe-${i}`, r, 1.2, true)),
  ...FRINGE_KEEPS.lines.flatMap((l) => line(l.id, l.pts, l.half + 0.8, false, true)),
  land('trenches', TRENCH_RECT, 2, true),
  // The country roads past the highway, with their verges, ditches, fences and turning loops (ruraldress.ts, docs/highway-plan.md Phase 7)
  ...RURAL_KEEPS.flatMap((k) => line(k.id, k.pts, k.half, false, true)),
  land('waterfront', WATERFRONT_RECT, 2, true),
  // Uptown, Westlake Park and Stadium Road and the walk north of the highway (the stadium itself removed, 2026-11-22)
  land('uptown', UPTOWN_RECT, 2, true),
  land('westlake', WESTLAKE_RECT, 2, true),
  ...STADIUM_ROAD_RECTS.map((r, i) => land(`stadium-${i}`, r, 2, true)),
  // (the field path across the stadium's old land to the air base's visitors, the loop's H21)
  ...line('stadium-field-path', FIELD_PATH, FIELD_PATH_W / 2 + 1.4, false, true),
  // The airport (airside, landside, the forecourt) and the low end of its approach, off the runway's west end
  ...AIRPORT_AREAS.map((r, i) => land(`airport-${i}`, r, 1)),
  land('approach', [RUNWAY.x0 - 200, RUNWAY.z - 14, RUNWAY.x0, RUNWAY.z + 14], 0),
  // The river: the promenades along the quay lines, and the water wherever its edges curve (trees grow on the banks it leaves)
  { id: 'quay-north', box: [WORLD[0], RIVER[0] - 2.8 - WOBBLE, WORLD[2], RIVER[0] + 0.5 + WOBBLE], hit: (_x, z, w) => z > RIVER[0] - 2.8 - w && z < RIVER[0] + 0.5 },
  { id: 'quay-south', box: [WORLD[0], RIVER[1] - 0.5 - WOBBLE, WORLD[2], RIVER[1] + 2.6 + WOBBLE], hit: (_x, z, w) => z > RIVER[1] - 0.5 && z < RIVER[1] + 2.6 + w },
  shaped('river', [WORLD[0], RIVER[0] - 30, WORLD[2], RIVER[1] + 30], 0.8, (x, z, m) => inChannel(x, z, m)),
  // The river bus's Riverside Raceway stop on the grass bank out west: its pad and its path to the riverside road
  // (riverbus.ts, docs/kart-harbour-plan.md Phase 6)
  land('raceway-pier', RACEWAY_PAD, 1, true),
  land('raceway-path', RACEWAY_PATH, 1, true),
  // The blocks' banks onto open land and the hedges and walls along their feet (verges.ts): a tree stands past them
  ...VERGES.flatMap((v) => line(`verge:${v.block}`, [[v.a[0] + v.n[0] * RAMP * 0.6, v.a[1] + v.n[1] * RAMP * 0.6], [v.b[0] + v.n[0] * RAMP * 0.6, v.b[1] + v.n[1] * RAMP * 0.6]], RAMP, false, true)),
  // The metro's line: no tree under the el (metro.ts)
  ...Object.values(TRACKS).flatMap((t) => line(`metro:${t.id}`, t.pts, EL_CLEAR, false, true)),
  // The raised highway's exits' ramps (docs/highway-plan.md Phase 1b; the new interchanges' since docs/exits-plan.md
  // Phase 7a2: the plan's ramp streets)
  ...PLAN.streets.filter((s) => s.kind === 'ramp').flatMap((s) => line(`ramp:${s.id.slice(5)}`, s.pts, s.half + RAMP_CLEAR, false, true)),
];

/* ---------- Filed by tile ---------- */

const BY_TILE = new Map<string, Keep[]>();
for (const k of KEEPS) {
  const [i0, j0, i1, j1] = [Math.floor(k.box[0] / TILE), Math.floor(k.box[1] / TILE), Math.floor(k.box[2] / TILE), Math.floor(k.box[3] / TILE)];
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const key = tileKey(i, j);
      (BY_TILE.get(key) ?? BY_TILE.set(key, []).get(key)!).push(k);
    }
}
/** What's kept off near x, z (the keeps filed under its tile) */
export const keepsNear = (x: number, z: number) => BY_TILE.get(tileKey(Math.floor(x / TILE), Math.floor(z / TILE))) ?? [];

/**
 * What keeps a tree off x, z, if anything (its keep's id). `all` false leaves out what came after the densities
 * were measured (the ring highway with its slip lanes, and `since`), and asks with the margins as they are, not
 * wobbled: for measuring the land a tree could stand on then
 */
export function keptOff(x: number, z: number, all = true): string | null {
  const w = all ? wobble(x, z) : 0;
  for (const k of keepsNear(x, z)) if ((all ? !k.gone : !(k.highway || k.since)) && k.hit(x, z, w)) return k.id;
  return null;
}

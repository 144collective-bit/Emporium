/*
 * Districts loaded as you approach (performance phase 4, item 10 in
 * docs/performance-plan.md; built with the first district after it, Westlake
 * Park). A district's drawing is a module of its own, a chunk the boot never
 * downloads: it's loaded when what the camera looks at comes within the
 * tier's `far` and `LEAD` of the district's land, and it registers its sites
 * then (and, on the main thread, anything else it draws: the lake's water).
 * The site worker loads the same module and builds those sites too
 * (sitework.ts). Everything the rest of the city needs to know about it
 * (its blocks in the street plan, its solids, where its trees and lamps
 * stand) is DOM-free data in the boot already, so walking, driving, traffic
 * and the world map never wait for it.
 *
 * Once built, it's held like the rest of the city: its tiles' near pieces go
 * when far away and the near forms held pass the budget (tilework.ts).
 */
import { POWER_REACH_X } from './ironpower';
import { IRONSIDE_RECT } from './industry';
import { GOLF_RECT } from './golflift';
import { SWING_RECT } from './swingbridge';
import type * as THREE from 'three';
import type { DistrictModule, SiteWorker } from './sitework';
import { rectDistance } from './tileplan';
import type { Rect } from './tiles';
import type { Tick } from './world';
import { WESTLAKE_RECT } from './westlake';
import { MARKET_DECK } from './waterfront';
import { FIELD_AREA, ROAD_AREA as STADIUM_ROAD_AREA } from './stadiumroad';
import { KARTS2, KART2_LAND } from './kartswitch';
import { EXIT_LANDS } from './exitswitch';
import { UPTOWN_RECT } from './uptown';
import { SITE } from './airfield';
import { EXT, GARAGE, RIVER } from './layout';
import { MALL_AREA } from './mall';
import { CREST_RECT } from './crestmont';
import { DOCKS_RECT } from './docks';
import { REGIONS } from './fringes';
import { LARKHILL_RECT } from './larkhill';
import { SF_RECT } from './southfield';
import { STRIP_RECT } from './strip';
import { SUNRIDGE_RECT } from './sunridge';
import { LOT9_RECT } from './lot9';
import { BROOK_LAND, COUNCIL_LAND, SOUTH_DRAWN } from './south';
import { BLOCKS_RECT } from './southblocks';
import { TERRACES_RECT } from './southterraces';
import { HIGHROAD_RECT } from './highroad';
import { REC_RECT } from './rec';
import { HIGHWAY_BOX } from './highway';
import { AIRBASE_LAND, AIRFIELD_RECT } from './airbase';
import { FIGHT_CLUB } from './fightsite';
import { TRENCH_RECT } from './trenches';
import { REFINERY, STORES, WHARF } from './riverside';
import { YARDS } from './serviceyards';
import { BARGE, BOARDWALK, CRANE } from './waterfront';

/** The riverside's and the waterfront's sites' land (riversidesites3d.ts): its three landmarks, its service yards, the
 *  boardwalk and the old docks' crane and barge, all of them together, and a little round */
const RIVERSIDE_LAND = ((): Rect => {
  const rs: Rect[] = [WHARF.lot, REFINERY.lot, STORES.lot, ...YARDS.map((y) => y.rect), BOARDWALK, [CRANE.portal[0] - 1, BARGE[1], CRANE.portal[2] + 1, CRANE.portal[3]], REGIONS.trenches];
  return [Math.min(...rs.map((r) => r[0])) - 4, Math.min(...rs.map((r) => r[1])) - 4, Math.max(...rs.map((r) => r[2])) + 4, Math.max(...rs.map((r) => r[3])) + 4];
})();

/** How much further out than its land Uptown loads (its towers stand over the whole town) */
const UPTOWN_REACH = 240;
const STRIP_REACH = 160;
const MARKET_REACH = 80;
const IRON_REACH = 160;

export interface LazyDistrict {
  id: string;
  /** Its land (x0, z0, x1, z1) */
  rect: Rect;
  load(): Promise<DistrictModule>;
  /** Only while this says yes (a district behind a switch) */
  when?: () => boolean;
}

const union = (a: Rect, b: Rect): Rect => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
export const LAZY_DISTRICTS: LazyDistrict[] = [
  // (with Stadium Road and the walk north of the highway beside it, stadiumgrounds3d.ts)
  { id: 'westlake', rect: union(union(WESTLAKE_RECT, STADIUM_ROAD_AREA), FIELD_AREA), load: () => import('./westlake3d') },
  // Riverside Raceway's grounds and track on the south bank west of the Docks, with its venue (kartgrounds2-3d.ts,
  // docs/kart-harbour-plan.md Phase 3)
  { id: 'karts2', rect: KART2_LAND, load: () => import('./kartgrounds2-3d'), when: () => KARTS2.on },
  // The motorway's new north interchange, behind `?exits=new` (exits3d.ts, docs/exits-plan.md Phase 4a)
  { id: 'exits-north', rect: EXIT_LANDS.north, load: () => import('./exits3d') },
  { id: 'exits-east', rect: EXIT_LANDS.east, load: () => import('./exits-east3d') },
  { id: 'exits-south', rect: EXIT_LANDS.south, load: () => import('./exits-south3d') },
  { id: 'exits-west', rect: EXIT_LANDS.west, load: () => import('./exits-west3d') },
  // The airport's grounds on the world's south edge (airportgrounds3d.ts): the runway, taxiways and aprons, the
  // concourses and airbridges, the maintenance hangar, the fire station, the fuel farm, the fence and the landside roads
  { id: 'airport', rect: SITE, load: () => import('./airportgrounds3d') },
  // Uptown, the financial centre west of town (uptown.ts, highrise.ts): its towers, open lots and lanes (uptown3d.ts),
  // loaded from well out (`UPTOWN_REACH`): its skyline is seen from across town
  { id: 'uptown', rect: [UPTOWN_RECT[0] - UPTOWN_REACH, UPTOWN_RECT[1] - UPTOWN_REACH, UPTOWN_RECT[2] + UPTOWN_REACH, UPTOWN_RECT[3] + UPTOWN_REACH], load: () => import('./uptown3d') },
  // The river's life (river plan step 4a, riverlife.ts): the cruise boat, the rowing eight and the dinghies (riverlife3d.ts)
  { id: 'river', rect: [EXT[0], RIVER[0], EXT[1], RIVER[1]], load: () => import('./riverlife3d') },
  // Palm Court and Starlight Mall north of downtown (mall.ts, docs/mall-plan.md): the shops, the cinema, the mall, the
  // loop, the car parks (mall3d.ts)
  { id: 'mall', rect: MALL_AREA, load: () => import('./mall3d') },
  // The golf course in the north-east corner (golf.ts, docs/golf-plan.md): its turf and its lakes' water (golf3d.ts)
  { id: 'golf', rect: GOLF_RECT, load: () => import('./golf3d') },
  // Crestmont, the north-east town (crestmont.ts, docs/crestmont-plan.md): its streets in the Flats and up the hills (crestmont3d.ts)
  { id: 'crestmont', rect: CREST_RECT, load: () => import('./crestmont3d') },
  // The Docks, the port west of The Trenches past the highway (docks.ts, docs/docks-plan.md): its streets and quays (docks3d.ts)
  { id: 'docks', rect: DOCKS_RECT, load: () => import('./docks3d') },
  // Ironside Works, the industrial quarter west of the raceway (industry.ts, docs/industry-plan.md): its streets and
  // footpaths (industry3d.ts)
  // (loaded from a way out, `IRON_REACH`: its chimneys are seen from the raceway and across the river)
  // (and round its pylons' line east of it, south of the raceway: ironpower.ts)
  { id: 'ironside', rect: [IRONSIDE_RECT[0] - IRON_REACH, IRONSIDE_RECT[1] - IRON_REACH, Math.max(IRONSIDE_RECT[2], POWER_REACH_X) + IRON_REACH, IRONSIDE_RECT[3] + IRON_REACH], load: () => import('./industry3d') },
  // Larkhill, the hospital and university quarter east of Crestmont (larkhill.ts, docs/campus-plan.md): its lanes (larkhill3d.ts)
  { id: 'larkhill', rect: LARKHILL_RECT, load: () => import('./larkhill3d') },
  // The Neon Mile, the Strip east of town (strip.ts, docs/strip-plan.md): its boulevard and east road (strip3d.ts)
  // (loaded from well out, `STRIP_REACH`: its towers and the Sphere are seen from across town)
  { id: 'strip', rect: [STRIP_RECT[0] - STRIP_REACH, STRIP_RECT[1] - STRIP_REACH, STRIP_RECT[2] + STRIP_REACH, STRIP_RECT[3] + STRIP_REACH], load: () => import('./strip3d') },
  // Sunridge, the suburb north-east inside the highway (sunridge.ts, docs/suburb-plan.md): its streets and walls (sunridge3d.ts)
  { id: 'sunridge', rect: SUNRIDGE_RECT, load: () => import('./sunridge3d') },
  // Southfield, the land south of the south row (southfield.ts, docs/blend-plan.md Phase 5a): its yards, park,
  // allotments, gardens and walks (southfield3d.ts)
  { id: 'southfield', rect: SF_RECT, load: () => import('./southfield3d') },
  // Lot 9, the trailer park south of the highway's south-west corner, and its tunnel (lot9.ts, docs/trailer-plan.md; lot9-3d.ts)
  { id: 'lot9', rect: [LOT9_RECT[0], 300, LOT9_RECT[2], LOT9_RECT[3]], load: () => import('./lot9-3d') },
  // South of The Trenches, re-laid (south.ts, docs/south-plan.md; south3d.ts): its streets, footpaths, brook, hedges and
  // the Circus, Degen's compound (home3d.ts) and Lot 9's tunnel's dressing
  { id: 'south', rect: SOUTH_DRAWN, load: () => import('./south3d') },
  // The brook done up: its water's and banks' detail, its crossings, the bank path and its life (brook3d.ts, docs/brook-plan.md)
  { id: 'brook', rect: BROOK_LAND, load: () => import('./brook3d') },
  // Endswood's blocks (southblocks.ts, docs/south-plan.md Phase 2; southblocks3d.ts): the Rampart, the twin towers, the
  // stairwell blocks and the sky network; their towers seen from further off, as Uptown's
  { id: 'south-blocks', rect: BLOCKS_RECT, load: () => import('./southblocks3d') },
  // Aldwyn's Green's terraces (southterraces.ts, docs/south-plan.md Phase 3a; village3d.ts), the High Road and its pub,
  // the Rec and St Aldwyn's
  {
    id: 'village',
    // (its terraces' land, the High Road's and the Rec's together; the council estate's too, as before the split, so
    // the village comes in no later than it did)
    rect: [Math.min(TERRACES_RECT[0], HIGHROAD_RECT[0], COUNCIL_LAND[0], REC_RECT[0]), Math.min(TERRACES_RECT[1], HIGHROAD_RECT[1], COUNCIL_LAND[1]), Math.max(TERRACES_RECT[2], HIGHROAD_RECT[2], COUNCIL_LAND[2], REC_RECT[2]), Math.max(TERRACES_RECT[3], HIGHROAD_RECT[3], COUNCIL_LAND[3], REC_RECT[3])],
    load: () => import('./village3d'),
  },
  // The council estate (council.ts, Phase 3d: laid out only with the chunk, its solids and people joining then;
  // council3d.ts): the semis, the bungalows, their gardens, the corner shops, the community centre and the allotments,
  // split from the village's chunk (docs/village-split-plan.md)
  // (a little past its land: a site's box takes in a garden's or a lot's reach)
  { id: 'council', rect: [COUNCIL_LAND[0] - 4, COUNCIL_LAND[1] - 4, COUNCIL_LAND[2] + 4, COUNCIL_LAND[3] + 4], load: () => import('./council3d') },
  // The raised ring highway's viaduct (viaduct.ts, docs/highway-plan.md Phase 2; viaduct3d.ts): all the way round the
  // town, so it comes in as soon as the city's up
  { id: 'viaduct', rect: [HIGHWAY_BOX[0] - 10, HIGHWAY_BOX[1] - 10, HIGHWAY_BOX[2] + 10, HIGHWAY_BOX[3] + 10], load: () => import('./viaduct3d') },
  // The swing bridge, Uptown to The Trenches (swingbridge.ts, docs/highway-plan.md Phase 5; swingbridge3d.ts)
  { id: 'swing', rect: [SWING_RECT[0] - 20, SWING_RECT[1] - 20, SWING_RECT[2] + 20, SWING_RECT[3] + 20], load: () => import('./swingbridge3d') },
  // The turn lanes painted at the busiest avenue junctions (turnlanes.ts, docs/highway-plan.md Phase 6; turnlanes3d.ts)
  // (all over the town and Crestmont: its junctions' data is the chunk's own, so the boot doesn't work it out)
  { id: 'turnlanes', rect: [EXT[0], EXT[0], EXT[1], EXT[1]], load: () => import('./turnlanes3d') },
  // The concrete-era look on the town's streets (streetwear.ts, docs/highway-plan.md Phase 8; streetwear3d.ts): gutters,
  // drains, patches, manholes, stop lines, inside the highway
  { id: 'streetwear', rect: [HIGHWAY_BOX[0], HIGHWAY_BOX[1], HIGHWAY_BOX[2], HIGHWAY_BOX[3]], load: () => import('./streetwear3d') },
  // The country roads past the highway (rural.ts, docs/highway-plan.md Phase 7; rural3d.ts): all four ways out of town
  { id: 'rural', rect: [EXT[0], EXT[0], EXT[1], EXT[1]], load: () => import('./rural3d') },
  // Northgate Air Base (airbase.ts, docs/military-plan.md; airbase3d.ts): its fence, gates, avenue and visitors' area
  { id: 'airbase-camp', rect: AIRBASE_LAND, load: () => import('./airbase3d') },
  // ...and its airfield (Phase 2; airbasefield3d.ts): the runway, the taxiways, the apron and its road
  { id: 'airbase-field', rect: AIRFIELD_RECT, load: () => import('./airbasefield3d') },
  // The Fight Club on the south bank (fightsite.ts, docs/fight-plan.md; fightclub.ts): the yard, the ring under its shed,
  // the bags, the lockers, the bleachers, the sign (out of the boot, 2026-11-25: its pin and lamps stay there)
  { id: 'fightclub', rect: [FIGHT_CLUB.x0 - 4, FIGHT_CLUB.z0 - 4, FIGHT_CLUB.x1 + 4, FIGHT_CLUB.z1 + 4], load: () => import('./fightclub') },
  // The Night Market on its deck in front of Harbor Stores (nightmarket3d.ts): the stalls, tables, gantry and lights; its
  // pools, people, pin and pick boxes are the boot's (index.ts). Loaded from a way out (`MARKET_REACH`): it's lit, and
  // seen from across the river
  { id: 'nightmarket', rect: [MARKET_DECK[0] - MARKET_REACH, MARKET_DECK[1] - MARKET_REACH, MARKET_DECK[2] + MARKET_REACH, MARKET_DECK[3] + MARKET_REACH], load: () => import('./nightmarket3d') },
  // The garage's building on the south bank (garage3d.ts, the boot's slimming, 2026-11-26): your car's and bike's
  // stands stay with the boot (garage.ts)
  { id: 'garage', rect: [GARAGE.ox - 4, GARAGE.oz - 4, GARAGE.ox + 13, GARAGE.oz + 13], load: () => import('./garage3d') },
  // The Trenches' sites (trenchsites3d.ts, the boot's room, 2026-12-05: docs/boot-room-plan.md): its towers, lawns, rows,
  // commons, grit and street walls; the trees, lamps, parked cars and people they place stay with the boot
  // (trenchplaced.ts), and its places (The Block, the avenue's, the riverside's) are built there as before
  { id: 'trenches', rect: [TRENCH_RECT[0] - 4, TRENCH_RECT[1] - 4, TRENCH_RECT[2] + 4, TRENCH_RECT[3] + 4], load: () => import('./trenchsites3d') },
  // The riverside's and the waterfront's sites (riversidesites3d.ts, the boot's room, 2026-12-06: docs/boot-room-plan.md
  // Phase 2): the Wharf, the Refinery, Harbor Stores, the service yards, the boardwalk and the old docks; their pools,
  // vans, lamps and trees stay with the boot (riversideplaced.ts), and Pier 7 and the Pier House are
  // built there as before
  { id: 'riverside', rect: RIVERSIDE_LAND, load: () => import('./riversidesites3d') },
];


/** How far past the tier's `far` a district starts loading (time to download it and build what's nearest) */
export const LEAD = 90;

export interface Districts {
  /** Load any district within reach of what the camera looks at (x, z), every frame (cheap) */
  step(x: number, z: number, far: number): void;
  /** Load every district now (the benchmark: it measures the whole city) */
  all(): void;
  /** Load one district now, by its id (waking at home: the south's chunk, with his house, before the room shows) */
  load(id: string): Promise<void>;
  /**
   * The same, for a street somebody's about to stand in: in the city as soon as its code is here, not once the worker
   * has taken it too (which, still starting, kept the press of Multiplayer up to 4 s: what's round him is built on the
   * main thread at once whoever could build it, and the worker takes the rest when it's ready)
   */
  loadNow(id: string): Promise<void>;
  /**
   * One wanted later: its code fetched and the worker told of it now, nothing in the city yet (`load()` puts it there).
   * The worker's side of it is a thread of its own, so it's done while the page does the rest of the boot
   */
  ahead(id: string): void;
  /**
   * Load every district one after another, in the list's order or the reverse (the texture bake: the textures a
   * district paints as it loads are counted in the order the districts arrive, so the bake's two runs load them in
   * opposite orders, and a key that depends on the order comes out different and isn't kept)
   */
  inTurn(reverse: boolean): Promise<void>;
  /** How many are loading, or within reach and not loaded yet */
  pending(): number;
  loaded(): string[];
  /** How many there are in all */
  total(): number;
}

export function createDistricts(opts: { scene: THREE.Scene; low: boolean; worker: SiteWorker | null; adopt(): void; tick?: (f: Tick) => void; list?: LazyDistrict[] }): Districts {
  // (a district behind a switch that's off isn't one: not loaded, not counted)
  const list = (opts.list ?? LAZY_DISTRICTS).filter((d) => !d.when || d.when());
  const state = new Map<string, 'loading' | 'done' | 'failed'>();
  /** Those on their way: asked for again, the same promise (waking up waits for the one the title screen began) */
  const coming = new Map<string, Promise<void>>();
  /** Those asked for ahead */
  const begun = new Map<string, Promise<Awaited<ReturnType<LazyDistrict['load']>>>>();
  /** The worker told of a district, once (a few seconds at most) */
  const told = new Map<string, Promise<unknown>>();
  const tell = (id: string, self: string) => {
    if (!told.has(id)) told.set(id, Promise.race([opts.worker!.load(self), new Promise((r) => setTimeout(r, 4000))]));
    return told.get(id)!;
  };
  /** Those that don't wait for the worker (`loadNow()`), and how to let go of one that's waiting already */
  const now = new Set<string>();
  const letGo = new Map<string, () => void>();
  let near = 0;
  function load(d: LazyDistrict): Promise<void> {
    if (state.has(d.id)) return coming.get(d.id) ?? Promise.resolve();
    state.set(d.id, 'loading');
    const p = (begun.get(d.id) ?? d.load())
      .then(async (m) => {
        m.register({ low: opts.low, scene: opts.scene, tick: opts.tick });
        // The worker registers the same sites before they're queued here, so it can take them (a few seconds at most)
        if (opts.worker) {
          const taken = tell(d.id, m.SELF);
          if (now.has(d.id)) taken.catch(() => {});
          else await Promise.race([taken, new Promise<void>((r) => letGo.set(d.id, r))]);
        }
        opts.adopt();
        state.set(d.id, 'done');
      })
      .catch(() => {
        // (a chunk that wouldn't load: tried again when it comes into reach again)
        state.delete(d.id);
        begun.delete(d.id);
        told.delete(d.id);
      })
      .finally(() => {
        coming.delete(d.id);
        letGo.delete(d.id);
      });
    coming.set(d.id, p);
    return p;
  }
  return {
    step(x, z, far) {
      near = 0;
      for (const d of list) {
        if (state.get(d.id) === 'done') continue;
        if (rectDistance(x, z, d.rect) > far + LEAD) continue;
        near++;
        load(d);
      }
    },
    all() {
      list.forEach(load);
    },
    load(id) {
      const d = list.find((q) => q.id === id);
      return d ? load(d) : Promise.resolve();
    },
    loadNow(id) {
      const d = list.find((q) => q.id === id);
      if (!d) return Promise.resolve();
      now.add(id);
      letGo.get(id)?.();
      return load(d);
    },
    ahead(id) {
      const d = list.find((q) => q.id === id);
      if (!d || state.has(id) || begun.has(id)) return;
      const p = d.load();
      begun.set(id, p);
      // (one that wouldn't come, or that the worker wouldn't take: asked for afresh when it's wanted)
      p.then((m) => opts.worker && tell(id, m.SELF)).catch(() => {
        begun.delete(id);
        told.delete(id);
      });
    },
    async inTurn(reverse) {
      for (const d of reverse ? [...list].reverse() : list) await load(d);
    },
    pending: () => Math.max(near, [...state.values()].filter((s) => s === 'loading').length),
    loaded: () => list.filter((d) => state.get(d.id) === 'done').map((d) => d.id),
    total: () => list.length,
  };
}

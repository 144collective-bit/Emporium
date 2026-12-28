/*
 * The ground under a point, for walking, driving and flying (the polish plan's Phase 10: walk.ts's `groundAt()`
 * split out along its seam; DOM-free, tested in tests/groundheight.test.ts). The city's ground is many things laid
 * over each other: the street, the blocks' slabs, the decks over the water, the bridges, the raised highway and the
 * airport's departures deck when you're up there, Liberty Bridge's two levels, the mall's two floors, Lot 9's tunnel
 * under the highway, Crestmont's hills, the open land's rolls, the verges' banks, the river's banks down to the water,
 * the garage's turntable, the park's jetty and terraces, Sector 7 Tower's sky deck, the civic quarter's steps, the air base's visitors'
 * centre's stair and terrace, the kart park's circuit and its
 * grass banks. Each is a `GroundLayer` here, asked in `GROUND_LAYERS`' order with what's known so far (`GroundCtx`:
 * the base the point stands on, and whether that's open ground or a slab), and answers with a height or nothing:
 *
 * - `take`: its height is the answer (the tunnel's floor, a verge's bank, the hills, the rolls, the mall's floors, the
 *   river's banks, the turntable);
 * - `over`: its height, or the base if that's higher, is the answer (the bridges' decks, the raised highway, the
 *   departures deck, Liberty Bridge: each up on something, never under the slab it rises from);
 * - `lift`: it raises the base if it's higher and the search goes on (the jetty, the terraces, the sky deck, the
 *   circuit, the banks: things that stand on the ground and are stood on in turn).
 *
 * The order resolves the overlaps: the tunnel is asked first (down there the ground is its floor, whatever lies over
 * it), the decks before the river's banks (a deck over the water is the deck), the mall's floors before the slab
 * (`yNow` says which floor), the kart park's circuit last (its flyover over the track below). `createGroundHeight()`
 * gives `groundAt(x, z, yNow)`; `yNow` is how high Degen (or his vehicle) is now, for the layers with two levels.
 */
import { homeFloorY } from './home';
import { sealedFloor } from './sealed';
import { DECK_Y, onDeck } from './waterfront';
import { onEsplanade } from './boulevard';
import { departuresY } from './airfield';
import { KARTS2, KART2_LAND } from './kartswitch';
import { footbridgeY } from './liberty';
import { swingY } from './swingbridge';
import { JETTY, LAKEHOUSE, bridgeY, grandY, onCafeDeck, onJetty, terraceY } from './westlake';
import { civicY } from './civic';
import { viaductY } from './viaground';
import { skyDeckY } from './skydeck';
import { mallFloor } from './mallinside';
import { linkFloorAt } from './malllink';
import { courtFloor } from './courtinside';
import { cxFloorAt } from './complexplan';
import { inChannel, shoreY } from './river';
import { LOT9_PASSAGE } from './lot9';
import { underworld } from './underground';
import { CIRCUS_SOLIDS, PLAZA, SUBWAYS } from './circus';
import { UNDERPASSES } from './underpasses';
import { BUILT_PASSAGES } from './southline';
import { heightAt, onHills } from './terrain';
import { rollsAt } from './rolls';
import { harbourY } from './harbour';
import { vergeY } from './verges';
import { onSouthGround, southLift } from './southground';
import { lobbyFloorAt, skyFloorAt } from './southsky';
import { recBridgeY } from './rec';
import { GARAGE_SITE } from './solids';
import { PLAN, inPoly, type Pt } from './streetplan';
import { interchanges } from './exits2';
import { fromHighway } from './highway';
import { visitorsFloorAt } from './airbase';
import { knollY } from './ironknoll';
import { TIP_MOUND } from './ironscrap';

/** A block's slab's height (world.ts's `SLAB`), and the street's: a hair over the asphalt */
export const SLAB = 0.15;
/** The sidewalk's ring on a big block's slab (world.ts): laid on the lot, so anything flat on that sidewalk goes on this,
 * `ON_WALK` over it, never on the slab (the same plane as the ring, the two flicker: the loop's H39) */
export const WALK_RING = SLAB + 0.004;
export const ON_WALK = WALK_RING + 0.005;
export const STREET = 0.035;

/** What's known when a layer is asked: the base under the point so far, and what it is */
export interface GroundCtx {
  base: number;
  /** Open ground (the street, the land): not a slab, not a deck */
  open: boolean;
  /** A block's slab */
  slab: boolean;
  /** Liberty Bridge's leaves are down (walk.ts: by the clock, always under reduced motion) */
  leavesOpen: boolean;
}
export interface GroundLayer {
  id: string;
  how: 'take' | 'over' | 'lift';
  at(x: number, z: number, yNow: number, g: GroundCtx): number | null;
}

/** Downtown's blocks, the districts and the extra lots with their sidewalks: the raised ground (a bounding box for a quick test first) */
const SLABS = PLAN.slabs.map((poly) => ({ poly, box: [Math.min(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[1]))] }));
const onSlab = (x: number, z: number) => SLABS.some((s) => x > s.box[0] && x < s.box[2] && z > s.box[1] && z < s.box[3] && inPoly(s.poly, [x, z] as Pt));
/** The garage's turntable's disc: stood on while getting into your car at home, its top over the forecourt */
const DISC = { ...GARAGE_SITE.turntable, top: 0.07 };
const inLand = (x: number, z: number) => x >= KART2_LAND[0] && x <= KART2_LAND[2] && z >= KART2_LAND[1] && z <= KART2_LAND[3];

/**
 * The interchanges' frontage roads' sidewalks (docs/exits-plan.md 7a3; drawn by exits3d.ts on each road's side away from
 * the deck, from its kerb out to `walk`): walked on at the sidewalk's height, as a block's slab is
 */
const FRONT_WALKS = interchanges(PLAN.streets).flatMap((x) =>
  x.frontage.map((f) => {
    const e = f.half + f.walk + 0.1;
    return { pts: f.pts, from: f.half + 0.2, to: f.half + f.walk, box: [Math.min(...f.pts.map((q) => q[0])) - e, Math.min(...f.pts.map((q) => q[1])) - e, Math.max(...f.pts.map((q) => q[0])) + e, Math.max(...f.pts.map((q) => q[1])) + e] };
  })
);
/** The sidewalk's top (exits3d.ts draws it at 0.14, its kerb at 0.15) */
export const FRONT_WALK_Y = 0.14;
export function onFrontWalk(x: number, z: number) {
  for (const w of FRONT_WALKS) {
    if (x < w.box[0] || x > w.box[2] || z < w.box[1] || z > w.box[3]) continue;
    // (the nearest point on its centre line; on the walk if between the kerb and the walk's edge, on the side away from the deck)
    let best = Infinity;
    let foot: Pt = w.pts[0];
    for (let i = 1; i < w.pts.length; i++) {
      const [a, b] = [w.pts[i - 1], w.pts[i]];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const q: Pt = [a[0] + dx * t, a[1] + dz * t];
      const d = Math.hypot(x - q[0], z - q[1]);
      if (d < best) [best, foot] = [d, q];
    }
    if (best >= w.from && best <= w.to && fromHighway(x, z) > fromHighway(foot[0], foot[1])) return true;
  }
  return false;
}

/** The base: a slab, a deck over the water, or the street */
export function baseAt(x: number, z: number): { base: number; open: boolean; slab: boolean } {
  if (onSlab(x, z)) return { base: SLAB, open: false, slab: true };
  if (onFrontWalk(x, z)) return { base: FRONT_WALK_Y, open: false, slab: true };
  if (onDeck(x, z) || onEsplanade(x, z)) return { base: DECK_Y, open: false, slab: false };
  return { base: STREET, open: true, slab: false };
}

/** What's below street level for walking (underground.ts): Lot 9's tunnel under the highway, the Circus's subways and its
 * sunken plaza (circus.ts, docs/south-plan.md Phase 4b), the underpasses under the avenue crossings (underpasses.ts, 4c),
 * the underground line's stations built so far (southline.ts, 4e) */
export const UNDER = underworld([LOT9_PASSAGE, ...SUBWAYS, ...UNDERPASSES, ...BUILT_PASSAGES], [PLAZA], CIRCUS_SOLIDS);

export const GROUND_LAYERS: GroundLayer[] = [
  // A deed's home's floor, under the ground, when `yNow` is in it (sealed.ts, docs/deeds-plan.md Phase 2)
  { id: 'sealed', how: 'take', at: (x, z, yNow) => sealedFloor(x, z, yNow) },
  // Degen's house's upper floors, when `yNow` is on one (home.ts: the upstairs, the roof terrace; the room under them)
  { id: 'home', how: 'take', at: (x, z, yNow) => homeFloorY(x, z, yNow) },
  // Below ground (underground.ts): Lot 9's tunnel under the highway and the Circus's subways and plaza, their ramps,
  // open floors and seats, and a floor under a roof when `yNow` is down there
  { id: 'tunnel', how: 'take', at: (x, z, yNow) => UNDER.y(x, z, yNow) },
  // Endswood's sky network (southsky.ts, docs/south-plan.md Phase 2c), when `yNow` is up there: the galleries, bridges,
  // the podium deck, the cores' landings and The Core's stair
  { id: 'sky', how: 'take', at: (x, z, yNow) => skyFloorAt(x, z, yNow) },
  // Endswood's lobbies (southsky.ts, docs/brutalist-plan.md Phase 6): a block's hall and its doorway, on its base
  { id: 'lobby', how: 'take', at: (x, z) => lobbyFloorAt(x, z) },
  // Northgate Air Base's visitors' centre (airbase.ts, docs/military-plan.md Phase 6): its stair, landing and roof
  // terrace when `yNow` is on the way up or up there
  { id: 'visitors', how: 'take', at: (x, z, yNow) => visitorsFloorAt(x, z, yNow) },
  // The rec's footbridge over the brook (rec.ts), humped over the valley: its deck when you're near it
  { id: 'recbridge', how: 'take', at: (x, z, yNow) => { const y = recBridgeY(x, z); return y !== null && Math.abs(yNow - y) < 1.2 ? y : null; } },
  // The south's rolling ground (southground.ts, docs/south-plan.md Phase 1c): its slabs, sidewalks, streets and land
  // all lifted by the ground under them, as what's drawn there is (kit.ts `Batch.build()`)
  {
    id: 'south',
    how: 'take',
    at: (x, z, _y, g) => {
      if (!onSouthGround(x, z) || (!g.slab && !g.open)) return null;
      const l = southLift(x, z);
      if (l === 0) return null;
      return (g.slab ? SLAB : STREET + Math.max(0, vergeY(x, z))) + l;
    },
  },
  // A block's edge onto open land eases down to the ground (verges.ts: the bank's slope)
  {
    id: 'verge',
    how: 'take',
    at: (x, z, _y, g) => {
      if (!g.open) return null;
      const v = vergeY(x, z);
      return v > 0 ? v + STREET : null;
    },
  },
  // Crestmont's hills (terrain.ts): open ground that rises; nothing else stands there
  { id: 'hills', how: 'take', at: (x, z, _y, g) => (g.open && onHills(x, z) ? heightAt(x, z) + STREET : null) },
  // The open land's gentle rolls outside the town (rolls.ts): exactly 0 wherever anything stands
  {
    id: 'rolls',
    how: 'take',
    at: (x, z, _y, g) => {
      if (!g.open) return null;
      const r = rollsAt(x, z);
      return r !== 0 ? r + STREET : null;
    },
  },
  // Ironside Works' knoll (ironknoll.ts, docs/industry-plan.md Phase 4c): a mound on its block's slab
  {
    id: 'knoll',
    how: 'take',
    at: (x, z, _y, g) => {
      if (!g.slab) return null;
      const k = knollY(x, z);
      return k > 0 ? SLAB + k : null;
    },
  },
  // and its tip's mound (ironscrap.ts, Phase 5c)
  {
    id: 'tip',
    how: 'take',
    at: (x, z, _y, g) => {
      if (!g.slab) return null;
      const k = TIP_MOUND.y(x, z);
      return k > 0 ? SLAB + k : null;
    },
  },
  // Harbour Bridge's deck, humped over the river (harbour.ts)
  { id: 'harbour', how: 'over', at: (x, z) => lift(harbourY(x, z)) },
  // The swing bridge's deck, low over the river on a ramp from each bank (swingbridge.ts)
  { id: 'swing', how: 'over', at: (x, z) => lift(swingY(x, z)) },
  // The raised highway's deck and its ramps, when `yNow` is up there: a car's, a bike's (viaground.ts)
  { id: 'viaduct', how: 'over', at: (x, z, yNow) => lift(viaductY(x, z, yNow)) },
  // The airport's departures deck and its ramps, when `yNow` is up there: the arrivals level is under it (airfield.ts)
  { id: 'departures', how: 'over', at: (x, z, yNow) => lift(departuresY(x, z, yNow)) },
  // Liberty Bridge's decks, when `yNow` is up there (liberty.ts; the leaves only while they're down)
  { id: 'liberty', how: 'over', at: (x, z, yNow, g) => footbridgeY(x, z, yNow, 0, g.leavesOpen) },
  // Starlight Mall's Skywalk over the east ring avenue (malllink.ts): the corridor, the bridge's two floors, the
  // pavilion's and its escalators, by `yNow` (under the bridge the avenue is the street)
  { id: 'link', how: 'take', at: (x, z, yNow) => linkFloorAt(x, z, yNow) },
  // Inside Starlight Mall: its two floors and the escalators between them, by `yNow` (mallinside.ts)
  { id: 'mall', how: 'take', at: (x, z, yNow) => mallFloor(x, z, yNow) },
  // Palm Court indoors (courtinside.ts): its galleries, bridges, food hall and escalators over the promenade, by `yNow`
  { id: 'court', how: 'take', at: (x, z, yNow) => courtFloor(x, z, yNow) },
  // Inside the Emporium complex (complexinside.ts, loaded near it: complexplan.ts): the grand hall, the podiums' upper floors and the galleries, every
  // floor of the towers and their roofs, the stairs between, by `yNow`
  { id: 'complex', how: 'take', at: (x, z, yNow) => cxFloorAt(x, z, yNow) },
  // The river's banks sloping down to the water (river plan step 2)
  { id: 'shore', how: 'take', at: (x, z, _y, g) => (g.open && inChannel(x, z) ? shoreY(x, z) + STREET : null) },
  // The garage's turntable: its disc's top, where your car stands and you step on to get in
  { id: 'turntable', how: 'take', at: (x, z, _y, g) => (g.slab && Math.hypot(x - DISC.x, z - DISC.z) < DISC.r ? SLAB + DISC.top : null) },
  // Westlake Park's jetty and its lakeside terraces (westlake.ts), Sector 7 Tower's sky deck (skydeck.ts)
  { id: 'jetty', how: 'lift', at: (x, z) => (onJetty(x, z) ? SLAB + JETTY.y : null) },
  // (the terraces step down the lake's embankment to the water, below the lawn: taken, not lifted, Phase 3b)
  { id: 'terrace', how: 'take', at: (x, z) => lift(terraceY(x, z), SLAB) },
  // (its grand terrace's sunken plaza and the steps down to it, below the lawn: taken, Phase 3b)
  { id: 'grand', how: 'take', at: (x, z) => lift(grandY(x, z), SLAB) },
  // (and its bridges' decks, over the arm and the inlet: docs/westlake-plan.md Phase 3a)
  { id: 'park-bridge', how: 'lift', at: (x, z) => lift(bridgeY(x, z), SLAB) },
  // (and the Lakehouse Café's deck out over the inlet, Phase 6)
  { id: 'cafe-deck', how: 'lift', at: (x, z) => (onCafeDeck(x, z) ? SLAB + LAKEHOUSE.deckY : null) },
  { id: 'skydeck', how: 'lift', at: (x, z, yNow) => lift(skyDeckY(x, z, yNow - SLAB), SLAB) },
  // City Hall's and the courthouse's steps and porticos' floors (civic.ts, docs/civic-plan.md): heights of their own
  { id: 'civic', how: 'lift', at: (x, z) => civicY(x, z) },
  // Riverside Raceway's ground (kartswitch.ts): the hill, the road over it, the tunnel's floor (kartcourse2.ts)
  { id: 'riverside', how: 'lift', at: (x, z, yNow) => (KARTS2.surfaceAt && inLand(x, z) ? lift(KARTS2.surfaceAt(x, z, yNow)) : null) },
];

/** A layer's height over its ground (`by`), or nothing where it isn't */
function lift(y: number | null | undefined, by = STREET) {
  return y === null || y === undefined ? null : y + by;
}

/**
 * `groundAt(x, z, yNow)`: the ground under x, z for someone `yNow` high (0: on the street). `leavesOpen`: whether
 * Liberty Bridge's leaves are down right now (walk.ts reads the clock)
 */
export function createGroundHeight(opts: { leavesOpen: () => boolean; layers?: GroundLayer[] }) {
  const layers = opts.layers ?? GROUND_LAYERS;
  return (x: number, z: number, yNow = 0) => {
    const b = baseAt(x, z);
    const g: GroundCtx = { ...b, leavesOpen: opts.leavesOpen() };
    for (const L of layers) {
      const y = L.at(x, z, yNow, g);
      if (y === null) continue;
      if (L.how === 'take') return y;
      if (L.how === 'over') return Math.max(g.base, y);
      g.base = Math.max(g.base, y);
    }
    return g.base;
  };
}

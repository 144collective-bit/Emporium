// The ground under a point (groundheight.ts, the polish plan's Phase 10): walk.ts's `groundAt()` as an ordered list of
// layers. Nothing changed hands: `reference()` below is the old `groundAt()` word for word, and the new one must agree
// with it everywhere, at every height. Then each layer answers alone where it stands, and the order resolves the
// overlaps (a deck over the water, the tunnel under the highway, the mall's upper floor).
import { test } from 'node:test';
import { onSouthGround, southLift } from '../src/scripts/city3d/southground';
import { SKY_LIFTS, skyFloorAt } from '../src/scripts/city3d/southsky';
import { LOBBIES, floorY } from '../src/scripts/city3d/southblocks';
import { BRIDGE as REC_BRIDGE, recBridgeY } from '../src/scripts/city3d/rec';
import assert from 'node:assert/strict';
import { FRONT_WALK_Y, GROUND_LAYERS, SLAB, STREET, UNDER, baseAt, createGroundHeight, onFrontWalk } from '../src/scripts/city3d/groundheight';
import { HOME, ROOF_Y, homeFloorY } from '../src/scripts/city3d/home';
import { DEED_DOORS } from '../src/scripts/city3d/deeddoors';
import { ROOM, roomAt } from '../src/scripts/city3d/deedroom';
import { setSealed } from '../src/scripts/city3d/sealed';
import { sealRoom } from '../src/scripts/city3d/sealedroom';
import { DECK_Y, MARKET_DECK, onDeck } from '../src/scripts/city3d/waterfront';
import { onEsplanade } from '../src/scripts/city3d/boulevard';
import { DEPARTURES, departuresY } from '../src/scripts/city3d/airfield';
import { CIRCUIT } from '../src/scripts/city3d/kartcircuit';
import { KARTS2 } from '../src/scripts/city3d/kartswitch';
import { riversideSurfaceAt } from '../src/scripts/city3d/kartcourse2';
import { CIRCUIT2 } from '../src/scripts/city3d/kartcircuit2';
import { HIGH_Y, LOW_Y, TOWERS, footbridgeY } from '../src/scripts/city3d/liberty';
import { FOOTBRIDGE_X, EXT } from '../src/scripts/city3d/layout';
import { SX as SWING_X, swingY } from '../src/scripts/city3d/swingbridge';
import { JETTY, TERRACES, onJetty, terraceY, BRIDGES, GRAND, grandAt, grandY, LAKEHOUSE, onCafeDeck, bridgeY } from '../src/scripts/city3d/westlake';
import { civicY, CITYHALL_SPAWN, COURT_PORTICO, PORTICO } from '../src/scripts/city3d/civic';
import { viaductY } from '../src/scripts/city3d/viaground';
import { DECK_Y as VIADUCT_Y, ringPoint } from '../src/scripts/city3d/viaduct';
import { DECK, skyDeckY } from '../src/scripts/city3d/skydeck';
import { HALL } from '../src/scripts/city3d/mall';
import { TERRAIN_RECT } from '../src/scripts/city3d/terrain';
import { SPIRE_LOT } from '../src/scripts/city3d/highrise';
import { UP, UPPER, mallFloor } from '../src/scripts/city3d/mallinside';
import { L1 as LINK_L1, LINK, linkFloorAt } from '../src/scripts/city3d/malllink';
import { L1 as COURT_L1, VOID as COURT_VOID, courtFloor } from '../src/scripts/city3d/courtinside';
import { cxFloorAt, podY as cxPodY } from '../src/scripts/city3d/complexinside';
import { MAIN_PODIUM as CX_MAIN } from '../src/scripts/city3d/complex';
import { inChannel, shoreY } from '../src/scripts/city3d/river';
import { TUNNEL } from '../src/scripts/city3d/lot9';
import { heightAt, onHills } from '../src/scripts/city3d/terrain';
import { rollsAt } from '../src/scripts/city3d/rolls';
import { HX, harbourY } from '../src/scripts/city3d/harbour';
import { vergeY } from '../src/scripts/city3d/verges';
import { GARAGE_SITE } from '../src/scripts/city3d/solids';
import { PLAN, inPoly, type Pt } from '../src/scripts/city3d/streetplan';
import { VISITOR_CENTRE_H, VISITOR_TERRACE } from '../src/scripts/city3d/airbase';
import { KNOLL, knollY } from '../src/scripts/city3d/ironknoll';
import { TIP, TIP_MOUND } from '../src/scripts/city3d/ironscrap';

/* ---------- The old groundAt(), word for word (walk.ts before the split) ---------- */
type Box = [number, number, number, number, number];
const slabOf = (poly: Pt[]) => ({ poly, box: [Math.min(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[1])), 0] as Box });
const slabs = PLAN.slabs.map(slabOf);
const DISC = { ...GARAGE_SITE.turntable, top: 0.07 };
const inBox = (b: Box, x: number, z: number, pad = 0) => x > b[0] - pad && x < b[2] + pad && z > b[1] - pad && z < b[3] + pad;
function reference(leavesOpen: () => boolean) {
  return (x: number, z: number, yNow = 0) => {
    // (Degen's upstairs and roof terrace, home.ts: new since the old groundAt(), so the reference takes them as the layers do)
    const roof = homeFloorY(x, z, yNow);
    if (roof !== null) return roof;
    const tn = UNDER.y(x, z, yNow);
    if (tn !== null) return tn;
    // (Endswood's sky network, southsky.ts: new since the old groundAt(), so the reference takes it as the layers do)
    const sky = skyFloorAt(x, z, yNow);
    if (sky !== null) return sky;
    // (the rec's footbridge, rec.ts: new since the old groundAt() too)
    const rb = recBridgeY(x, z);
    if (rb !== null && Math.abs(yNow - rb) < 1.2) return rb;
    // (the interchanges' frontage roads' sidewalks, docs/exits-plan.md 7a3: new since the old groundAt(), so the reference
    // takes them as the layers do, a slab at the sidewalk's height)
    const front = !slabs.some((s) => inBox(s.box, x, z) && inPoly(s.poly, [x, z])) && onFrontWalk(x, z);
    const slab = slabs.some((s) => inBox(s.box, x, z) && inPoly(s.poly, [x, z])) ? SLAB : front ? FRONT_WALK_Y : onDeck(x, z) || onEsplanade(x, z) ? DECK_Y : 0.035;
    // (the south's rolling ground, southground.ts: new since the old groundAt(), so the reference takes it as the layers do)
    if (onSouthGround(x, z) && (slab === SLAB || slab === 0.035)) {
      const l = southLift(x, z);
      if (l !== 0) return (slab === SLAB ? SLAB : 0.035 + Math.max(0, vergeY(x, z))) + l;
    }
    if (slab === 0.035) {
      const v = vergeY(x, z);
      if (v > 0) return v + 0.035;
    }
    if (slab === 0.035 && onHills(x, z)) return heightAt(x, z) + 0.035;
    if (slab === 0.035) {
      const r = rollsAt(x, z);
      if (r !== 0) return r + 0.035;
    }
    // (Ironside Works' knoll, ironknoll.ts: new since the old groundAt(), so the reference takes it as the layers do)
    if (slab === SLAB && knollY(x, z) > 0) return SLAB + knollY(x, z);
    // (and its tip's mound, ironscrap.ts)
    if (slab === SLAB && TIP_MOUND.y(x, z) > 0) return SLAB + TIP_MOUND.y(x, z);
    const hb = harbourY(x, z);
    if (hb !== null) return Math.max(slab, hb + 0.035);
    const sw = swingY(x, z);
    if (sw !== null) return Math.max(slab, sw + 0.035);
    const via = viaductY(x, z, yNow);
    if (via !== null) return Math.max(slab, via + 0.035);
    const dep = departuresY(x, z, yNow);
    if (dep !== null) return Math.max(slab, dep + 0.035);
    const fb = footbridgeY(x, z, yNow, 0, leavesOpen());
    if (fb !== null) return Math.max(slab, fb);
    // (Starlight Mall's Skywalk came after, malllink.ts: its floors by height, the one term added before the mall's)
    const link = linkFloorAt(x, z, yNow);
    if (link !== null) return link;
    const mall = mallFloor(x, z, yNow);
    if (mall !== null) return mall;
    // (Palm Court indoors came after, courtinside.ts: its floors by height, the one term added after the mall's)
    const court = courtFloor(x, z, yNow);
    if (court !== null) return court;
    // (the Emporium complex walked inside came after, complexinside.ts: its floors by height, the one term added after Palm Court's)
    const cx = cxFloorAt(x, z, yNow);
    if (cx !== null) return cx;
    if (slab === 0.035 && inChannel(x, z)) return shoreY(x, z) + 0.035;
    if (slab === SLAB && Math.hypot(x - DISC.x, z - DISC.z) < DISC.r) return SLAB + DISC.top;
    // (the civic quarter's steps and porticos came after, civic.ts: the one term added to the old groundAt())
    // (the lake's terraces step down its embankment to the water, below the lawn: taken as they stand, docs/westlake-plan.md Phase 3b)
    const tr = terraceY(x, z);
    if (tr !== null) return SLAB + tr;
    // (and the grand terrace's sunken plaza and its steps)
    const gr = grandY(x, z);
    if (gr !== null) return SLAB + gr;
    // (and the park's bridges' decks and the Lakehouse Café's deck over the water, Phases 3a and 6)
    const base = Math.max(slab, onJetty(x, z) ? SLAB + JETTY.y : 0, onCafeDeck(x, z) ? SLAB + LAKEHOUSE.deckY : 0, SLAB + (bridgeY(x, z) ?? -SLAB), SLAB + (skyDeckY(x, z, yNow - SLAB) ?? -SLAB), civicY(x, z) ?? 0);
    // (the kart park's circuit and banks were here until it moved to Riverside Raceway, docs/kart-harbour-plan.md Phase 8)
    return base;
  };
}

const mid = (r: readonly number[]): [number, number] => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
const ring = (s: number): [number, number] => [ringPoint(s, 0)[0], ringPoint(s, 0)[1]];
const sample = (i: number): [number, number] => [CIRCUIT.x[i], CIRCUIT.z[i]];
/** A point on a terrace's platform: out from the water's edge along u until the terrace answers */
const terraceSpot = (t: (typeof TERRACES)[number]): [number, number] => {
  for (let d = -3; d < 5; d += 0.25) {
    const p: [number, number] = [t.at[0] + t.u[0] * d, t.at[1] + t.u[1] * d];
    if (terraceY(p[0], p[1]) !== null) return p;
  }
  throw new Error('no terrace');
};
/** The first point in a rect where `ok` holds */
const find = (r: readonly number[], ok: (x: number, z: number) => boolean): [number, number] => {
  for (let x = r[0] + 1; x < r[2]; x += 3) for (let z = r[1] + 1; z < r[3]; z += 3) if (ok(x, z)) return [x, z];
  throw new Error('not found');
};
const HILL = find(TERRAIN_RECT, (x, z) => onHills(x, z) && heightAt(x, z) > 2);
const ROLL = find([-600, -500, -300, -300], (x, z) => rollsAt(x, z) !== 0);
const JETTY_AT: [number, number] = [JETTY.x, (JETTY.z0 + JETTY.z1) / 2];
/** A natural bank of the river (no deck or quay over it) */
const SHORE = find([-150, 60, 150, 150], (x, z) => inChannel(x, z) && baseAt(x, z).open && !onDeck(x, z));
/** The mall's east gallery, upstairs */
const GALLERY = mid(UPPER[2]);
/** The places the layers are: a point on each, and the heights they're asked at */
const SPOTS: [number, number][] = [
  // City Hall's steps (half way up) and its portico
  [CITYHALL_SPAWN.x + 3, CITYHALL_SPAWN.z - 4.4],
  [CITYHALL_SPAWN.x, (PORTICO[1] + PORTICO[3]) / 2],
  // and the courthouse's
  [COURT_PORTICO[0] - 1, (COURT_PORTICO[1] + COURT_PORTICO[3]) / 2],
  [(COURT_PORTICO[0] + COURT_PORTICO[2]) / 2, (COURT_PORTICO[1] + COURT_PORTICO[3]) / 2],
  mid(MARKET_DECK),
  [TUNNEL.x, (TUNNEL.z0 + TUNNEL.z1) / 2],
  [TUNNEL.x, TUNNEL.z0 + 1],
  mid(HALL.rect),
  GALLERY,
  [LINK[0] + 2, -128],
  [COURT_VOID[0] - 1, -90],
  SHORE,
  [FOOTBRIDGE_X, (TOWERS[0] + TOWERS[1]) / 2],
  [FOOTBRIDGE_X, TOWERS[0] - 6],
  [HX, 100],
  [SWING_X, 100],
  [DEPARTURES.x0 + 2, (DEPARTURES.z0 + DEPARTURES.z1) / 2],
  ...[0.1, 0.3, 0.6, 0.85].map(ring),
  mid(SPIRE_LOT),
  JETTY_AT,
  ...TERRACES.map(terraceSpot),
  sample(12),
  sample(40),
  sample(Math.floor(CIRCUIT.x.length / 2)),
  [DISC.x, DISC.z],
  HILL,
  ROLL,
  [0, 140],
];
const HEIGHTS = [0, 2, 4, 8, 14, 30, 45];

test('the layered ground agrees with the old groundAt() everywhere, at every height', () => {
  for (const open of [true, false]) {
    const was = reference(() => open);
    const now = createGroundHeight({ leavesOpen: () => open });
    let n = 0;
    const same = (x: number, z: number, y: number) => {
      const [a, b] = [was(x, z, y), now(x, z, y)];
      assert.ok(Math.abs(a - b) < 1e-9, `at ${x}, ${z} (${y} up): ${a} was, ${b} now`);
      n++;
    };
    // A grid over the whole world (coarse), and every spot the layers stand at, at every height
    for (let x = EXT[0] + 3; x < EXT[1]; x += 11) for (let z = EXT[0] + 5; z < EXT[1]; z += 13) for (const y of [0, 4, 30]) same(x, z, y);
    for (const [x, z] of SPOTS) for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) for (const y of HEIGHTS) same(x + dx * 0.7, z + dz * 0.7, y);
    assert.ok(n > 20000);
  }
});

test('every layer answers alone where it stands, and nowhere on the open street downtown', () => {
  const g = (x: number, z: number) => ({ ...baseAt(x, z), leavesOpen: true });
  const where: Record<string, [number, number, number]> = {
    home: [(HOME.house[0] + HOME.house[2]) / 2, (HOME.house[1] + HOME.house[3]) / 2, SLAB + ROOF_Y],
    // (the south's rolling ground on the village's hill, St Aldwyn's churchyard)
    south: [-205, 462, 0],
    // (Endswood's sky network: The Core's landing at the third floor)
    recbridge: [REC_BRIDGE.x, (REC_BRIDGE.z0 + REC_BRIDGE.z1) / 2, recBridgeY(REC_BRIDGE.x, (REC_BRIDGE.z0 + REC_BRIDGE.z1) / 2)!],
    sky: [SKY_LIFTS.find((l) => l.id === 'twin-core')!.at[0], SKY_LIFTS.find((l) => l.id === 'twin-core')!.at[1], floorY(SKY_LIFTS[0].base, 3)],
    tunnel: [TUNNEL.x, (TUNNEL.z0 + TUNNEL.z1) / 2, -2],
    hills: [HILL[0], HILL[1], 0],
    rolls: [ROLL[0], ROLL[1], 0],
    harbour: [HX, 100, 0],
    swing: [SWING_X, 100, 0],
    viaduct: [ring(0.3)[0], ring(0.3)[1], VIADUCT_Y],
    departures: [DEPARTURES.x0 + 2, (DEPARTURES.z0 + DEPARTURES.z1) / 2, DEPARTURES.y],
    liberty: [FOOTBRIDGE_X, (TOWERS[0] + TOWERS[1]) / 2, LOW_Y],
    link: [LINK[0] + 2, -128, LINK_L1],
    court: [COURT_VOID[0] - 1, -90, COURT_L1],
    // (the Emporium's grand hall, docs/emporium-plan.md Phase 4)
    complex: [(CX_MAIN[0] + CX_MAIN[2]) / 2 + 3.6, (CX_MAIN[1] + CX_MAIN[3]) / 2 + 3.4, cxPodY(0)],
    mall: [GALLERY[0], GALLERY[1], UP],
    shore: [SHORE[0], SHORE[1], 0],
    turntable: [DISC.x, DISC.z, 0],
    jetty: [JETTY_AT[0], JETTY_AT[1], 0],
    terrace: [terraceSpot(TERRACES[0])[0], terraceSpot(TERRACES[0])[1], 0],
    // (Westlake Park's bridges: the cast-iron one's deck at its middle, docs/westlake-plan.md Phase 3a)
    // (the grand terrace's plaza, at its fountain's side, Phase 3b)
    grand: [grandAt(GRAND.fountain.d - GRAND.fountain.r - 1, 0)[0], grandAt(GRAND.fountain.d - GRAND.fountain.r - 1, 0)[1], 0],
    // (the Lakehouse Café's deck over the inlet, Phase 6)
    'cafe-deck': [(LAKEHOUSE.deck[0] + LAKEHOUSE.deck[2]) / 2, (LAKEHOUSE.deck[1] + LAKEHOUSE.deck[3]) / 2, 0],
    'park-bridge': [BRIDGES[0].a[0] + BRIDGES[0].u[0] * (BRIDGES[0].len / 2), BRIDGES[0].a[1] + BRIDGES[0].u[1] * (BRIDGES[0].len / 2), 0],
    skydeck: [mid(SPIRE_LOT)[0], mid(SPIRE_LOT)[1], DECK.y + SLAB],
    civic: [CITYHALL_SPAWN.x, (PORTICO[1] + PORTICO[3]) / 2, 0],
    circuit: [sample(12)[0], sample(12)[1], 0],
    banks: [sample(12)[0], sample(12)[1], 0],
    // (an Endswood block's lobby: the Rampart's hall, docs/brutalist-plan.md Phase 6)
    lobby: [LOBBIES[0].poly.reduce((a, p) => a + p[0], 0) / 4, LOBBIES[0].poly.reduce((a, p) => a + p[1], 0) / 4, LOBBIES[0].base],
    // (Riverside Raceway behind ?karts=new: the road at the hill's top, its ground on only with the switch)
    riverside: [CIRCUIT2.x[CIRCUIT2.y.indexOf(Math.max(...CIRCUIT2.y))], CIRCUIT2.z[CIRCUIT2.y.indexOf(Math.max(...CIRCUIT2.y))], 3.5],
    // (the air base's visitors' centre: up on its roof's terrace)
    visitors: [(VISITOR_TERRACE[0] + VISITOR_TERRACE[2]) / 2, (VISITOR_TERRACE[1] + VISITOR_TERRACE[3]) / 2, VISITOR_CENTRE_H],
    // (Ironside Works' knoll: its top)
    knoll: [KNOLL.x, KNOLL.z, 0],
    // (a deed's home, under its house: there only once its door has opened, sealed.ts)
    sealed: [DEED_DOORS[0].mid[0], DEED_DOORS[0].mid[1], ROOM.floor],
    // (and the tip's)
    tip: [TIP.x, TIP.z, 0],
  };
  const sealed = GROUND_LAYERS.find((l) => l.id === 'sealed')!;
  assert.equal(sealed.at(where.sealed[0], where.sealed[1], where.sealed[2], g(where.sealed[0], where.sealed[1])), null, 'sealed: nothing until a door opens');
  setSealed(sealRoom(roomAt(DEED_DOORS[0].mid)));
  const river = GROUND_LAYERS.find((l) => l.id === 'riverside')!;
  assert.equal(river.at(where.riverside[0], where.riverside[1], where.riverside[2], g(where.riverside[0], where.riverside[1])), null, 'riverside: nothing with the switch off');
  KARTS2.surfaceAt = riversideSurfaceAt;
  for (const L of GROUND_LAYERS) {
    const w = where[L.id];
    if (!w) {
      assert.equal(L.id, 'verge', `${L.id}: no spot named for it`);
      continue;
    }
    assert.notEqual(L.at(w[0], w[1], w[2], g(w[0], w[1])), null, `${L.id} answers nothing at its own spot`);
    // (the open street downtown, the Emporium complex's north side: nothing but the street. Its south side was this
    // until it became the complex's plaza, docs/emporium-plan.md Phase 1)
    assert.equal(L.at(30, 16.5, 0, g(30, 16.5)), null, `${L.id} answers on the street`);
  }
  KARTS2.surfaceAt = null;
  setSealed(null);
  // A verge: somewhere along the first one's line
  const vg = GROUND_LAYERS.find((l) => l.id === 'verge')!;
  let found = false;
  for (let x = EXT[0]; x < EXT[1] && !found; x += 2) for (let z = EXT[0]; z < EXT[1] && !found; z += 2) if (vergeY(x, z) > 0) found = vg.at(x, z, 0, g(x, z)) !== null;
  assert.ok(found, 'the verge layer answers on a bank');
  assert.equal(baseAt(30, 16.5).base, STREET);
  // (and the plaza over the closed street is the slab's)
  assert.equal(baseAt(30, 43).base, SLAB);
});

test('the order resolves the overlaps: a deck over the water, the tunnel under the highway, the mall and Liberty by height, the hill over the raceway tunnel', () => {
  const ground = createGroundHeight({ leavesOpen: () => true });
  // The Night Market's deck stands over the river: the deck, not the river's bank
  const [mx, mz] = mid(MARKET_DECK);
  assert.ok(inChannel(mx, mz), 'the market deck is out over the water');
  assert.equal(ground(mx, mz), DECK_Y);
  // Lot 9's tunnel: down there its floor, up at street level the ground over it
  const tz = (TUNNEL.z0 + TUNNEL.z1) / 2;
  const down = UNDER.y(TUNNEL.x, tz, -2)!;
  assert.equal(ground(TUNNEL.x, tz, -2), down);
  assert.ok(down < 0 && ground(TUNNEL.x, tz, 0) > down, 'the ground over the tunnel is higher than its floor');
  // The mall's two floors by height
  const [hx, hz] = GALLERY;
  const low = ground(hx, hz, 0);
  const high = ground(hx, hz, UP + 0.5);
  assert.ok(high > low + UP * 0.9, `${low} ${high}`);
  // Liberty Bridge: the lower deck and the high walkway, each from its own height; the leaves gone when the gates are shut
  const lz = (TOWERS[0] + TOWERS[1]) / 2;
  assert.ok(Math.abs(ground(FOOTBRIDGE_X, lz, LOW_Y) - footbridgeY(FOOTBRIDGE_X, lz, LOW_Y, 0, true)!) < 1e-9);
  // (the high walkways run either side of the centre line, HIGH.walk)
  assert.ok(ground(FOOTBRIDGE_X + 2, lz, HIGH_Y) > ground(FOOTBRIDGE_X + 2, lz, LOW_Y) + 2);
  const shut = createGroundHeight({ leavesOpen: () => false });
  assert.ok(shut(FOOTBRIDGE_X, lz, LOW_Y) < ground(FOOTBRIDGE_X, lz, LOW_Y), 'the leaves up: the water below');
  // The raised highway: its deck for a car up there, the street under it for a walker
  const r = ring(0.3);
  assert.ok(ground(r[0], r[1], VIADUCT_Y) > VIADUCT_Y - 1 && ground(r[0], r[1], 0) < 2);
  // Riverside Raceway's tunnel: the road's floor for someone in it, the hill over it for someone up there
  KARTS2.surfaceAt = riversideSurfaceAt;
  let under: [number, number] | null = null;
  for (let i = 0; i < CIRCUIT2.x.length && !under; i += 3) {
    const [x, z] = [CIRCUIT2.x[i], CIRCUIT2.z[i]];
    if (ground(x, z, 20) > ground(x, z, 0) + 2) under = [x, z];
  }
  KARTS2.surfaceAt = null;
  assert.ok(under, 'the hill stands over the tunnel');
});

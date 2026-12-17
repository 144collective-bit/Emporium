// The river bus (riverbus.ts, riverroute.ts, river plan step 4b): two boats on a loop with five stops (Riverside
// Raceway's out west since docs/kart-harbour-plan.md Phase 6). The loop keeps to the water,
// clear of everything on it (but its own landings, where it lies beside them), under Liberty Bridge with room to
// spare; neither boat ever meets the tall ship, the cruise boat, the rowing eight or the other; the stops' prompts
// stand on the quay; rides take a sensible time and end at the stop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUS, GANGWAY, RACEWAY_PAD, RACEWAY_PATH, RACEWAY_X, STOPS, atGangway } from '../src/scripts/city3d/riverbus';
import { BUSES, CROSS, DINGHY_LINES, DINGHY_REACH, LINES, LOOP_T, ORDER, ROUTE, STOP_S, busAt, gap, offsetFor, ride, rideAt, RIDE_FAR, RIDE_MAX } from '../src/scripts/city3d/riverroute';
import { hullCorners, pointAlong, riverMovers } from '../src/scripts/city3d/riverlife';
import { WATER_Y, inWater } from '../src/scripts/city3d/river';
import { BOAT_LANES, BX, DECK_DEPTH, DECK_HALF, SHIP, lowY, shipAt } from '../src/scripts/city3d/liberty';
import { HALF, HX } from '../src/scripts/city3d/harbour';
import { BENCHES, BOLLARDS, LAMPS, boatZ, onDeck } from '../src/scripts/city3d/waterfront';
import { BENCH_XS, EDGE_LAMPS, ESPLANADE, WATER_TREES, onEsplanade } from '../src/scripts/city3d/boulevard';
import { PROMENADE } from '../src/scripts/city3d/outer';
import { OBSTACLES, inRect } from './water';

const near = (a: { x: number; z: number; yaw: number; len: number; beam: number }, b: { x: number; z: number; yaw: number; len: number; beam: number }, m: number) => {
  // (two boxes on the water: apart when some corner-free gap shows on either's axes; checked by their corners' spread)
  const ca = hullCorners(a.x, a.z, a.yaw, { len: a.len, beam: a.beam, top: 0 });
  const cb = hullCorners(b.x, b.z, b.yaw, { len: b.len, beam: b.beam, top: 0 });
  const axes = [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2].map((y): [number, number] => [Math.cos(y), -Math.sin(y)]);
  return axes.every(([ux, uz]) => {
    const pa = ca.map(([x, z]) => x * ux + z * uz);
    const pb = cb.map(([x, z]) => x * ux + z * uz);
    return Math.max(...pa) + m > Math.min(...pb) && Math.max(...pb) + m > Math.min(...pa);
  });
};

test('five stops, in order round the loop, each on its bank', () => {
  assert.equal(STOPS.length, 5);
  assert.deepEqual(new Set(ORDER), new Set(STOPS.map((s) => s.id)));
  for (const s of STOPS) {
    const p = pointAlong(ROUTE, STOP_S[s.id]).at;
    assert.ok(Math.hypot(p[0] - s.x, p[1] - s.berth) < 0.1, `${s.name}: the loop runs beside its landing`);
    // The landing reaches out to the boat, and lies on the water
    assert.ok(Math.abs(s.berth - (s.bank === 'north' ? s.landing[3] : s.landing[1])) < BUS.hull.beam / 2 + 0.2);
    for (const x of [s.landing[0] + 0.3, s.landing[2] - 0.3]) assert.ok(inWater(x, (s.landing[1] + s.landing[3]) / 2, -0.2), `${s.name}'s landing is in the water`);
    // Its prompt (and where you arrive) stand on the promenade, the esplanade or the boardwalk
    for (const at of [s.door, s.arrive]) {
      const onProm = at.x > PROMENADE.x[0] && at.x < PROMENADE.x[1] && ((at.z > PROMENADE.north[0] && at.z < PROMENADE.north[1]) || (at.z > PROMENADE.south[0] && at.z < PROMENADE.south[1]));
      const onPad = s.id === 'raceway' && inRect([at.x, at.z], RACEWAY_PAD, -0.3);
      assert.ok(onProm || onDeck(at.x, at.z) || onEsplanade(at.x, at.z) || onPad, `${s.name}: its prompt stands on the quay`);
    }
  }
  // (the loop was under 300 s round the town alone; out to the raceway and back it's about twice as long, on purpose)
  assert.ok(LOOP_T > 300 && LOOP_T < 600, `the loop takes ${LOOP_T.toFixed(0)} s`);
});

test('the loop keeps to the water, clear of everything on it, under Liberty Bridge with room to spare', () => {
  for (let s = 0; s < ROUTE.len; s += 0.25) {
    const p = pointAlong(ROUTE, s);
    const yaw = Math.atan2(-p.dir[1], p.dir[0]);
    for (const c of hullCorners(p.at[0], p.at[1], yaw, BUS.hull)) {
      assert.ok(inWater(c[0], c[1], 0.3), `on the bank at ${c.map((v) => v.toFixed(1))}`);
      for (const [what, r] of OBSTACLES) assert.ok(!inRect(c, r, 0.25), `meets ${what} at ${c.map((v) => v.toFixed(1))}`);
      if (Math.abs(c[0] - BX) < DECK_HALF + 0.2) assert.ok(WATER_Y + BUS.hull.top < lowY(c[1]) - DECK_DEPTH - 0.25, `scrapes under Liberty Bridge at ${c[1].toFixed(1)}`);
      assert.ok(Math.abs(c[0] - HX) > HALF + 1, 'never under Harbour Bridge');
    }
  }
  // Along the banks it keeps between the bank and the outer lanes; it crosses only east of the cruise boat and west of the tall ship
  assert.ok(LINES[0] - BUS.hull.beam / 2 > BOAT_LANES[0] + 0.35 + 1);
  assert.ok(LINES[1] + BUS.hull.beam / 2 < BOAT_LANES[2] - 0.35 - 1);
  assert.ok(CROSS[0] > 40 && CROSS[1] < -120);
  for (let s = 0; s < ROUTE.len; s += 0.5) {
    const [x, z] = pointAlong(ROUTE, s).at;
    if (Math.abs(z - boatZ(1, x)) < 2) assert.ok(x > 40 || x < -120, 'it crosses the middle lane only at its crossings');
  }
});

test('neither boat meets the tall ship, the cruise boat, the rowing eight or the other', () => {
  const bus = { len: BUS.hull.len, beam: BUS.hull.beam };
  for (let t = 0; t < 1440; t += 0.5) {
    const ship = shipAt(t);
    const boats = Array.from({ length: BUSES }, (_, i) => ({ ...busAt(i, t), ...bus }));
    for (const b of boats) {
      assert.ok(!near(b, { ...ship, x: ship.x + Math.cos(ship.yaw) * 0.8, z: ship.z - Math.sin(ship.yaw) * 0.8, len: SHIP.len + 1.6, beam: SHIP.beam }, 0.6), `meets the tall ship at ${t}`);
      for (const m of riverMovers(t)) assert.ok(!near(b, { ...m, len: m.hull.len, beam: m.hull.beam }, 0.6), `meets the ${m.id} at ${t}`);
    }
    assert.ok(!near(boats[0], boats[1], 1), `the two meet at ${t}`);
  }
});

test('a ride: straight there along the loop, quick, ending at the stop', () => {
  for (const a of STOPS)
    for (const b of STOPS) {
      if (a === b) continue;
      const r = ride(a.id, b.id);
      // (round the town at most RIDE_MAX; out to the raceway or back, the boat's quickest pace sets it: RIDE_FAR)
      const far = a.id === 'raceway' || b.id === 'raceway';
      assert.ok(r.total > 5 && r.total <= (far ? RIDE_FAR : RIDE_MAX) + 0.5, `${a.name} to ${b.name}: ${r.total.toFixed(1)} s`);
      assert.ok(Math.abs(r.at(r.total) - Math.min(gap(a.id, b.id), gap(b.id, a.id))) < 1e-6, 'the shorter way');
      const end = rideAt(a.id, b.id, r.total + 1);
      assert.ok(end.done && Math.hypot(end.x - b.x, end.z - b.berth) < 0.1);
      // Smooth: never a jump
      let prev = rideAt(a.id, b.id, 0);
      for (let s = 0.1; s < r.total; s += 0.1) {
        const p = rideAt(a.id, b.id, s);
        assert.ok(Math.hypot(p.x - prev.x, p.z - prev.z) < 1.2);
        prev = p;
      }
    }
});

test('the timetable: smooth, waiting at each stop, the same for everyone', () => {
  for (let i = 0; i < BUSES; i++) {
    let prev = busAt(i, 0);
    let waits = 0;
    for (let t = 0.25; t < LOOP_T; t += 0.25) {
      const p = busAt(i, t);
      assert.ok(Math.hypot(p.x - prev.x, p.z - prev.z) < BUS.v * 0.25 + 1e-6, `boat ${i} jumps at ${t}`);
      if (p.at) waits += 0.25;
      prev = p;
    }
    assert.ok(Math.abs(waits - BUS.dwell * STOPS.length) < 1.5);
    assert.deepEqual(busAt(i, 77.7), busAt(i, 77.7 + LOOP_T));
  }
});

test('after a ride the boat you came on lies at your stop; nothing on the quay is in a gangway mouth', () => {
  for (const s of STOPS)
    for (const t of [0, 123.4, 99999.9]) {
      const o = offsetFor(s.id, t);
      assert.equal(busAt(0, t + o).at, s.id);
      assert.equal(busAt(0, t + o - 0.1).at, null, 'it has just come in');
    }
  // Uptown's landing is off the esplanade's edge (boulevard.ts), its benches, lamps and trees clear of the gangway
  const up = STOPS.find((s) => s.id === 'uptown')!;
  assert.equal(up.quay, ESPLANADE[3]);
  for (const x of [...BENCH_XS, ...EDGE_LAMPS.map((l) => l[0]), ...WATER_TREES.map((t) => t[0])]) assert.ok(Math.abs(x - up.door.x) > GANGWAY.half + 0.5, `something at ${x} in Uptown's gangway`);
  // Pier 7's off the boardwalk: its lamps, benches and bollards clear of it
  const p7 = STOPS.find((s) => s.id === 'pier7')!;
  for (const x of [...LAMPS.map((l) => l[0]), ...BENCHES.filter((b) => b[1] < 130.5).map((b) => b[0]), ...BOLLARDS]) assert.ok(Math.abs(x - p7.door.x) > GANGWAY.half + 0.5, `something at ${x} in Pier 7's gangway`);
  for (const s of STOPS) assert.ok(atGangway(s.bank, s.door.x) && !atGangway(s.bank, s.door.x + 1));
});

test("Riverside Raceway's stop: in line with the gate, its pad and path on the bank's flat top, a way on foot to the riverside road", async () => {
  const { GATE2, GATE2_PATH } = await import('../src/scripts/city3d/kartpark2');
  const { shoreY, inChannel, edgesAt } = await import('../src/scripts/city3d/river');
  const { rollsAt } = await import('../src/scripts/city3d/rolls');
  const { treeSpot } = await import('../src/scripts/city3d/outskirts');
  const { RURAL_LAMPS } = await import('../src/scripts/city3d/ruraldress');
  const { SOLIDS } = await import('../src/scripts/city3d/solids');
  const { PLAN } = await import('../src/scripts/city3d/streetplan');
  const s = STOPS.find((o) => o.id === 'raceway')!;
  assert.equal(s.x, RACEWAY_X);
  assert.equal(RACEWAY_X, GATE2.x, "in line with the raceway's gate");
  assert.equal(s.bank, 'south');
  // The pad and the path: flat, dry, no rolls, no tree, no lamp, nothing solid; the pad behind the quay line, the path
  // on from it to the road's edge, opposite the gate's own path
  const road = PLAN.streets.find((o) => o.id === 'ew4-w')!;
  assert.equal(RACEWAY_PAD[1], s.quay);
  assert.equal(RACEWAY_PATH[1], RACEWAY_PAD[3]);
  assert.ok(Math.abs(RACEWAY_PATH[3] - (road.pts[0][1] - road.half)) < 1e-9, "the path reaches the road's edge");
  assert.ok(RACEWAY_PATH[0] >= RACEWAY_PAD[0] && RACEWAY_PATH[2] <= RACEWAY_PAD[2]);
  assert.ok(RACEWAY_PATH[0] >= GATE2_PATH[0] && RACEWAY_PATH[2] <= GATE2_PATH[2], "opposite the gate's path");
  assert.ok(Math.abs(GATE2_PATH[1] - (road.pts[0][1] + road.half)) < 1e-9, "the gate's path starts at the road's other edge");
  for (const r of [RACEWAY_PAD, RACEWAY_PATH])
    for (let x = r[0]; x <= r[2] + 1e-9; x += 0.5)
      for (let z = r[1]; z <= r[3] + 1e-9; z += 0.4) {
        assert.equal(shoreY(x, z), 0, `on the slope at ${x}, ${z}`);
        assert.ok(!inChannel(x, z), `in the channel at ${x}, ${z}`);
        assert.equal(rollsAt(x, z), 0, `on a roll at ${x}, ${z}`);
        assert.ok(!treeSpot(x, z), `a tree could stand at ${x}, ${z}`);
        for (const b of SOLIDS) assert.ok(!(x > b[0] && x < b[2] && z > b[1] && z < b[3]), `something solid at ${x}, ${z}`);
      }
  for (const [x, z] of RURAL_LAMPS) assert.ok(!inRect([x, z], RACEWAY_PATH, 1) && !inRect([x, z], RACEWAY_PAD, 1), 'a lamp on the way');
  // Its landing reaches out past the water's edge all along it: the pontoon afloat, the jetty over the slope
  const edge = s.landing[1];
  for (let x = s.landing[0]; x <= s.landing[2]; x += 0.5) assert.ok(edgesAt(x)[1] > edge + 1.4 + 1, `the pontoon aground at ${x}`);
  // The loop passes the dinghies' water closer in to each bank, and turns back just west of the stop
  assert.ok(CROSS[1] < s.landing[0] - 6 && CROSS[1] > s.x - 30);
  assert.ok(DINGHY_REACH[0] < -330 && DINGHY_REACH[1] > -250 && DINGHY_LINES[0] < LINES[0] && DINGHY_LINES[1] > LINES[1]);
});

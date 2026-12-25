// Sector 7 Airport (airfield.ts, docs/airport-plan.md Phase 3): the airport sits on open land on the world's south
// edge, outside the ring highway, off every road but its own; what's solid keeps the taxi lanes open; and every
// aircraft stays inside the world, high over the town, on the ground only at the airport, and never near another one
// (the airliners parked at the stands too).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AIRBRIDGES,
  AIRPORT_AREAS,
  AIRPORT_CROSSINGS,
  AIRPORT_SOLIDS,
  AIRPORT_STREETS,
  AIRSIDE,
  APRON,
  CAR_PARK,
  CONCOURSES,
  CONNECTORS,
  FENCE,
  GA_FENCE,
  FIRE,
  FLIGHTS,
  FLYING_STANDS,
  FUEL_TANKS,
  GA_CAR_PARK,
  GA_CROSSINGS,
  GA_GATE,
  GA_STREETS,
  AIR_ARRIVE,
  GA_APRON,
  HALL,
  HANGAR,
  HELIPAD,
  EXEC_PAD,
  MRO,
  PARKED,
  PARKED_JETS,
  PERIOD,
  REACH,
  ROAD,
  RUNWAY,
  SITE,
  STANDS,
  TAXILANE,
  TAXIWAY,
  TERMINAL,
  TOWER,
  poseAt,
  BUS_BAY,
  DECK_SOLIDS,
  DECK_WALLS,
  DEPARTURES,
  HOTEL,
  LOOP,
  MSCP,
  MSCP_CARS,
  PIERS,
  RANK,
  departuresRoadY,
  departuresSurface,
  departuresWall,
  departuresY,
  CARGO_APRON,
  CARGO_KIT,
  CARGO_OFFICE,
  CARGO_ROAD,
  CARGO_SHED,
  CARGO_STANDS,
  DOCKS,
  LANDSIDE,
  PARKED_FREIGHTERS,
  RIG,
  RIGS,
  YARD,
  rigRect,
  type Rect,
  BEDS,
  CARGO_TREES,
  FLAGS,
  GATEWAY,
  HEDGES,
  MASTS,
  MAST_POOLS,
  ROAD_SIGNS,
  SHRUBS,
  VDGS,
} from '../src/scripts/city3d/airfield';
import { SEATS, WORLD_BOUNDS } from '../src/scripts/city3d/layout';
import { PADS, inTown } from '../src/scripts/city3d/outer';
import { PLAN, distToStreet, onSlab } from '../src/scripts/city3d/streetplan';
import { fromHighway, HIGHWAY_HALF, insideHighway } from '../src/scripts/city3d/highway';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { CARS } from '../src/scripts/city3d/cars';

const inside = (r: Rect, x: number, z: number, m = 0) => x >= r[0] + m && x <= r[2] - m && z >= r[1] + m && z <= r[3] - m;
const gap = (a: Rect, b: Rect) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3]);
const runway: Rect = [RUNWAY.x0, RUNWAY.z - RUNWAY.half, RUNWAY.x1, RUNWAY.z + RUNWAY.half];
const taxiway: Rect = [TAXIWAY.x0, TAXIWAY.z - TAXIWAY.half, TAXIWAY.x1, TAXIWAY.z + TAXIWAY.half];
const rectOf = (f: readonly number[]): Rect => [f[0], f[1], f[2], f[3]];
/** Every aircraft's pose, every quarter second through the whole timetable */
const SAMPLES = (() => {
  const out: { t: number; poses: ReturnType<typeof poseAt>[] }[] = [];
  for (let t = 0; t < PERIOD; t += 0.25) out.push({ t, poses: FLIGHTS.map((f) => poseAt(f, t)) });
  return out;
})();

test('the airport: on open land inside the world, outside the ring highway and the town, off every road but its own', () => {
  const [bx0, bz0, bx1, bz1] = WORLD_BOUNDS;
  assert.ok(SITE[0] >= bx0 && SITE[1] >= bz0 && SITE[2] <= bx1 && SITE[3] <= bz1);
  const own = new Set([...AIRPORT_STREETS, ...GA_STREETS].map((a) => a.id));
  for (const r of AIRPORT_AREAS)
    for (let x = r[0]; x <= r[2]; x += 1)
      for (let z = r[1]; z <= r[3]; z += 1) {
        assert.ok(!insideHighway(x, z) && fromHighway(x, z) > HIGHWAY_HALF + 4, `the airport reaches the highway at ${x}, ${z}`);
        assert.ok(!inTown([x, z], 0), `the airport is in town at ${x}, ${z}`);
        // Only its own streets, and the south bank avenue along the landside's north edge
        for (const s of PLAN.streets) if (!own.has(s.id) && s.id !== 'ew4') assert.ok(distToStreet(s, [x, z]) > s.half + 1, `${s.id} runs through the airport at ${x}, ${z}`);
      }
  const ew4 = PLAN.streets.find((s) => s.id === 'ew4')!;
  for (const r of [AIRSIDE, ...AIRPORT_AREAS.filter((a) => a !== AIRPORT_AREAS[1])]) assert.ok(distToStreet(ew4, [(r[0] + r[2]) / 2, r[1]]) > ew4.half, 'the avenue runs over the airside');
  for (const p of PADS) for (const r of AIRPORT_AREAS) assert.ok(gap(r, p.rect) > 2, `the airport crowds ${p.id}`);
  // The runway, taxiways, aprons, buildings and pads are all airside, inside the fence
  for (const r of [runway, taxiway, APRON, GA_APRON, CARGO_APRON, rectOf(HANGAR), rectOf(MRO), rectOf(FIRE), ...CONCOURSES.map(rectOf)]) assert.ok(inside(AIRSIDE, r[0], r[1]) && inside(AIRSIDE, r[2], r[3]), `${r} is outside the fence`);
  for (const p of [HELIPAD, EXEC_PAD]) assert.ok(inside(AIRSIDE, p.x, p.z, p.r));
  // (the fuel farm landside, in its north-east corner: step 3 moved it for the cargo area)
  for (const p of FUEL_TANKS) assert.ok(inside(LANDSIDE, p.x, p.z, p.r + 1));
  // About twice the old airport's: a runway of 300, eight stands
  assert.ok(RUNWAY.x1 - RUNWAY.x0 >= 300 && STANDS.length === 8);
  // Nothing taller than the Emporium's roof (about 12.5 up)
  assert.ok(TOWER.top < 12.5);
  for (const f of [HALL, ...CONCOURSES, HANGAR, MRO, FIRE, CARGO_SHED, CARGO_OFFICE]) assert.ok(f[4] < 12.5);
});

test('the stands: on the apron, an airbridge from the terminal to each, clear of each other, the taxilane behind them', () => {
  for (const [k, [x, z]] of STANDS.entries()) {
    assert.ok(inside(APRON, x, z, 2), `stand ${k + 1} is off the apron`);
    if (k) assert.ok(x - STANDS[k - 1][0] >= 2 * REACH.jet + 4, `stands ${k} and ${k + 1} are too close`);
    // The terminal (hall and concourses) runs along behind every stand
    assert.ok(x > TERMINAL[0] && x < TERMINAL[2] && z > TERMINAL[3]);
    // A parked airliner's tail is clear of the taxilane's centre line
    assert.ok(TAXILANE.z - z > REACH.jet, `stand ${k + 1} blocks the taxilane`);
    const a = AIRBRIDGES[k];
    assert.ok(a.z0 === TERMINAL[3] && a.z1 > a.z0 && a.z1 < z);
  }
  // The taxilane joins the parallel taxiway at the first connector, the others join the taxiway to the runway
  assert.ok(CONNECTORS.every((c) => c >= TAXIWAY.x0 && c <= TAXIWAY.x1));
  assert.ok(TAXILANE.z < TAXIWAY.z && TAXIWAY.z < RUNWAY.z);
  assert.ok(FLYING_STANDS.every((k) => k >= 0 && k < STANDS.length));
});

test('the fence: round the airside, solid, with a gap to walk through to the kerb', () => {
  for (const { a, b } of FENCE) {
    assert.ok(a[0] === b[0] || a[1] === b[1], 'every run straight along x or z');
    for (const p of [a, b]) assert.ok(inside(AIRSIDE, p[0], p[1]) || inside(rectOf(HALL), p[0], p[1]));
  }
  // The perimeter: every side covered but the crew gate's gap on the north side, west of the hall
  const north = FENCE.filter(({ a, b }) => a[1] === b[1] && (a[1] === AIRSIDE[1] || a[1] === GA_FENCE.z)).map(({ a, b }) => [Math.min(a[0], b[0]), Math.max(a[0], b[0])]).sort((p, q) => p[0] - q[0]);
  const gaps: number[][] = [];
  let at = AIRSIDE[0];
  // (the hall and the cargo shed with its office stand in the fence's line, across it: the fence runs to them)
  for (const f of [CARGO_SHED, CARGO_OFFICE]) assert.ok(f[1] < AIRSIDE[1] && f[3] > AIRSIDE[1]);
  for (const [x0, x1] of [...north, [HALL[0], HALL[2]], [CARGO_SHED[0], CARGO_SHED[2]], [CARGO_OFFICE[0], CARGO_OFFICE[2]]].sort((p, q) => p[0] - q[0])) {
    if (x0 > at + 0.01) gaps.push([at, x0]);
    at = Math.max(at, x1);
  }
  assert.equal(at, AIRSIDE[2]);
  assert.equal(gaps.length, 1);
  assert.ok(gaps[0][1] < HALL[0] && gaps[0][1] - gaps[0][0] >= 3, 'the crew gate is wide enough');
  // Nothing solid in the gateway
  const gx = (gaps[0][0] + gaps[0][1]) / 2;
  assert.ok(!SOLIDS.some((s) => gx > s[0] - 0.5 && gx < s[2] + 0.5 && AIRSIDE[1] > s[1] - 1 && AIRSIDE[1] < s[3] + 1), 'the crew gate is blocked');
});

test('Airport Drive off the south bank avenue and the GA road off the east ring avenue: in the street plan, round their car parks; the parked cars are in their bays', () => {
  for (const a of [...AIRPORT_STREETS, ...GA_STREETS]) assert.ok(PLAN.streets.some((s) => s.id === a.id && s.lanes === 1));
  for (const c of GA_CROSSINGS) assert.ok(PLAN.crossings.some((p) => p.id === c.id), c.id);
  // You arrive at the GA car park's kerb, by the fence's gate, on nothing solid, and the gate's clear to walk through
  assert.ok(AIR_ARRIVE.x < AIRSIDE[0] && AIR_ARRIVE.z > GA_GATE.z0 && AIR_ARRIVE.z < GA_GATE.z1);
  assert.ok(!SOLIDS.some((b) => AIR_ARRIVE.x > b[0] - 0.3 && AIR_ARRIVE.x < b[2] + 0.3 && AIR_ARRIVE.z > b[1] - 0.3 && AIR_ARRIVE.z < b[3] + 0.3));
  for (let x = AIR_ARRIVE.x; x < AIRSIDE[0] + 3; x += 0.25) assert.ok(!SOLIDS.some((b) => x > b[0] - 0.3 && x < b[2] + 0.3 && AIR_ARRIVE.z > b[1] - 0.3 && AIR_ARRIVE.z < b[3] + 0.3), `the GA gate is blocked at ${x}`);
  const way = AIRPORT_CROSSINGS.find((c) => c.streets.includes('ew4'))!;
  assert.deepEqual(way.at, [ROAD.x, ROAD.z0]);
  assert.ok(PLAN.crossings.some((c) => c.streets.includes('ew4') && c.streets.includes('airport-drive') && c.at[0] === ROAD.x));
  assert.ok(!insideHighway(ROAD.x, ROAD.z0) && fromHighway(ROAD.x, ROAD.z0) > 20, 'the way in is clear of the highway junction');
  // Nothing solid on the asphalt (but under the departures deck and its ramps, lower than the road over it: the piers,
  // the ramps' embankments, the taxi rank and the bus bay)
  const roads = PLAN.streets.filter((s) => s.id.startsWith('airport'));
  const under = (b: number[]) => [b[0], b[2]].every((x) => [b[1], b[3]].every((z) => departuresSurface(x, z) !== null && b[4] <= departuresSurface(x, z)! + 1e-9));
  for (const s of AIRPORT_SOLIDS) {
    if (under(s)) continue;
    const box: Rect = [s[0], s[1], s[2], s[3]];
    for (const r of roads)
      for (let x = box[0]; x <= box[2]; x += 0.2)
        for (let z = box[1]; z <= box[3]; z += 0.2) assert.ok(distToStreet(r, [x, z]) > r.half, `something solid at ${x.toFixed(1)}, ${z.toFixed(1)} on ${r.id}`);
  }
  assert.ok(PARKED.length >= 12);
  for (const [, x, z] of PARKED) assert.ok(inside(CAR_PARK, x, z, 0.5) || inside(GA_CAR_PARK, x, z, 0.5), `a car parked off the car parks at ${x}, ${z}`);
  // The airport is solid for walking and driving, and on no slab
  for (const s of AIRPORT_SOLIDS) assert.ok(SOLIDS.includes(s));
  assert.ok(!onSlab(PLAN, [TERMINAL[0] - 2, TERMINAL[1] - 2]));
});

test("the departures deck: up its ramp from the loop, along the hall's upper storey and down again; walked and driven on, the arrivals level under it", () => {
  const D = DEPARTURES;
  // In front of the hall's upper storey (its floor band is at half the hall's height), its ramps gentle enough
  assert.ok(D.z1 === HALL[1] && D.y < HALL[4] / 2 && D.y > HALL[4] / 2 - 0.6);
  assert.ok(D.y / (D.foot - D.x1) < 0.12);
  // The loop's lanes: up the ramp westwards along `up`, back along `kerb`: at the street at the ramps' feet, on the deck west of them
  const lane = PLAN.streets.find((s) => s.id === 'airport-forecourt')!;
  assert.ok(lane.oneway === 1 && lane.lanes === 1);
  for (const z of [LOOP.up, LOOP.kerb]) {
    assert.ok(Math.abs(departuresRoadY(D.foot + 0.01, z)) < 1e-9 && Math.abs(departuresRoadY(D.foot, z)) < 1e-9);
    assert.equal(departuresRoadY(D.x1, z), D.y);
    assert.equal(departuresRoadY((D.x0 + D.x1) / 2, z), D.y);
    // Smooth all the way: no step bigger than a kerb
    for (let x = D.foot + 4; x > LOOP.west; x -= 0.25) assert.ok(Math.abs(departuresRoadY(x, z) - departuresRoadY(x + 0.25, z)) < 0.05, `a step at ${x}`);
  }
  // Off the loop's other stretches it's the street
  for (const [x, z] of [
    [ROAD.x, LOOP.out],
    [LOOP.east, (LOOP.z0 + LOOP.up) / 2],
    [LOOP.x1, (LOOP.out + LOOP.kerb) / 2],
  ])
    assert.equal(departuresRoadY(x, z), 0);
  // Walking: up there you stand on it and can't step off its edge (but at a ramp's foot), down below you walk under it
  const mid = (D.x0 + D.x1) / 2;
  assert.equal(departuresY(mid, LOOP.kerb, D.y), D.y);
  assert.equal(departuresY(mid, LOOP.kerb, 0.035), null);
  assert.ok(departuresWall(mid, D.z0 - 0.2, D.y, 0.3), 'you could step off the north edge');
  assert.ok(departuresWall(D.x0 - 0.2, LOOP.up, D.y, 0.3), 'or off the hairpin');
  assert.ok(!departuresWall(mid, D.z0 - 0.2, 0.035, 0.3), 'down below its edge is no wall');
  assert.ok(departuresWall(D.x1 + 10, (LOOP.up + LOOP.kerb) / 2, departuresSurface(D.x1 + 10, LOOP.up)!, 0.3), 'or between the ramps');
  assert.equal(departuresY(D.foot - 0.5, LOOP.up, 0.035), departuresSurface(D.foot - 0.5, LOOP.up), 'you step onto a ramp at its foot');
  // Its piers stand off the lanes over them (in the open below the deck) and hold it up; the walls for a car up there stand beside the lanes
  for (const [x, z] of PIERS) {
    assert.ok(departuresSurface(x, z) === D.y);
    for (const c of [LOOP.up, LOOP.kerb]) assert.ok(Math.abs(z - c) > LOOP.half + 0.32, `a pier under the lane at ${x}, ${z}`);
  }
  const lanes: Rect[] = [
    [LOOP.west - LOOP.half, LOOP.up - LOOP.half, D.foot, LOOP.up + LOOP.half],
    [LOOP.west - LOOP.half, LOOP.kerb - LOOP.half, D.foot, LOOP.kerb + LOOP.half],
    [LOOP.west - LOOP.half, LOOP.up, LOOP.west + LOOP.half, LOOP.kerb],
  ];
  for (const w of DECK_WALLS) for (const l of lanes) assert.ok(gap([w[0], w[1], w[2], w[3]], l) >= 0, `a parapet on the lane at ${w}`);
  // What's under it fits under it: the taxis, the bus, the piers; the embankments stay under the ramps' surface
  for (const b of DECK_SOLIDS) assert.ok(b[4] <= departuresSurface(b[2], b[1])! + 1e-9 && b[4] <= departuresSurface(b[2], b[3])! + 1e-9);
  for (const [, x, z] of RANK) assert.equal(departuresSurface(x, z), D.y);
  assert.equal(departuresSurface(BUS_BAY.x, BUS_BAY.z), D.y);
  assert.ok(D.y - D.slab > 2.4, 'room for the bus under it');
});

test("every car the airport parks is one of the city's models", () => {
  for (const [m] of [...PARKED, ...RANK, ...MSCP_CARS.flatMap((l) => l.cars)]) assert.ok(m in CARS, `no car model ${m}`);
});

test('the cargo area: the shed on the fence line between the truck yard and the cargo apron, the freighters at its stands, the trucks at its docks', () => {
  // The shed and its office straddle the fence: their docks landside onto the yard, their doors airside onto the apron
  assert.ok(CARGO_SHED[2] === CARGO_OFFICE[0] && CARGO_SHED[1] < AIRSIDE[1] && CARGO_SHED[3] === CARGO_APRON[1]);
  assert.ok(YARD[3] === CARGO_SHED[1] && inside(LANDSIDE, YARD[0], YARD[1]) && inside(LANDSIDE, YARD[2], YARD[3]));
  for (const x of DOCKS) assert.ok(x > CARGO_SHED[0] + 1 && x < CARGO_SHED[2] - 1);
  // Clear of the passenger apron's last stand and the fire station, the cargo stands on the cargo apron, nose in to
  // the shed, a freighter's reach apart, the first flown from on the timetable, the second's freighter parked
  assert.ok(gap(rectOf(FIRE), CARGO_APRON) < 0 && gap(rectOf(FIRE), [CARGO_STANDS[1][0] - REACH.jet, CARGO_STANDS[1][1] - REACH.jet, CARGO_STANDS[1][0] + REACH.jet, CARGO_STANDS[1][1] + REACH.jet]) > 2);
  for (const [x, z] of CARGO_STANDS) {
    assert.ok(inside(CARGO_APRON, x, z, 2) && z - REACH.jet > CARGO_SHED[3] && x - REACH.jet > STANDS.at(-1)![0] + REACH.jet, `the cargo stand at ${x} is off its apron`);
  }
  assert.ok(TAXILANE.x1 > CARGO_STANDS[0][0] && TAXIWAY.x1 > CARGO_STANDS[0][0], "the taxiways reach the freighter's stand");
  assert.ok(CARGO_STANDS[1][0] - CARGO_STANDS[0][0] >= 2 * REACH.jet + 4);
  const freighters = FLIGHTS.filter((f) => f.freight);
  assert.equal(freighters.length, 1);
  assert.ok(Math.hypot(freighters[0].parked.x - CARGO_STANDS[0][0], freighters[0].parked.z - CARGO_STANDS[0][1]) < 0.5);
  assert.ok(PARKED_FREIGHTERS.length === 1 && PARKED_FREIGHTERS[0].x === CARGO_STANDS[1][0]);
  // The kit on the apron and the people at work stand on the apron
  for (const k of CARGO_KIT) assert.ok(inside(CARGO_APRON, k.at[0], k.at[1], 1));
  // Cargo Road off the drive, the loop round the yard in the plan; the rigs in the yard, backed up to the docks or in rows inside the loop
  for (const id of ['airport-cargo', 'airport-cargo-loop']) assert.ok(PLAN.streets.some((s) => s.id === id));
  assert.ok(PLAN.streets.find((s) => s.id === 'airport-cargo-loop')!.oneway === -1);
  const docked = RIGS.filter((r) => r.z === CARGO_SHED[1] - 0.1);
  assert.ok(docked.length >= 3 && docked.every((r) => DOCKS.includes(r.x) && r.dir === -1));
  assert.ok(RIGS.length >= 16);
  for (const r of RIGS) {
    const b = rigRect(r);
    assert.ok(inside(YARD, b[0], b[1]) && inside(YARD, b[2], b[3]), `a truck off the yard at ${r.x}, ${r.z}`);
    assert.ok(b[3] - b[1] >= RIG.trailer - 1e-9);
  }
  // A truck in the loop's rows is clear of the loop's lanes either side
  const { loopX, x1, z, loopZ, half } = CARGO_ROAD;
  for (const r of RIGS.filter((r) => !docked.includes(r))) {
    const b = rigRect(r);
    assert.ok(b[0] > loopX + half + 0.5 && b[2] < x1 - half - 0.5 && b[1] > z + half && b[3] < loopZ - half);
  }
});

test('the multi-storey car park and the hotel: landside, off every road, clear of the highway, under the Emporium', () => {
  for (const r of [MSCP.rect, HOTEL.rect]) {
    for (const s of PLAN.streets) for (let x = r[0]; x <= r[2]; x += 1) for (let z = r[1]; z <= r[3]; z += 1) assert.ok(distToStreet(s, [x, z]) > s.half + 0.8, `${s.id} runs into ${r}`);
    for (const [x, z] of [
      [r[0], r[1]],
      [r[2], r[3]],
    ])
      assert.ok(!insideHighway(x, z) && fromHighway(x, z) > HIGHWAY_HALF + 4);
  }
  assert.ok(MSCP.top < 12.5 && HOTEL.top < 12.5);
  assert.ok(Math.abs(MSCP.levels * MSCP.decks - MSCP.top) < 1);
});

test('the roadside: its signs, the gateway, the flags and the planting off every street and its sidewalk, clear of the highway', () => {
  // Points that must stand off the streets: by how much past a street's half width
  const pts: [number, number, number, string][] = [];
  for (const g of ROAD_SIGNS) {
    if (g.posts.length) {
      // (a gantry's board is over the road; its posts are off it)
      for (const px of g.posts) pts.push([px, g.z, 0.8, `the ${g.text} gantry's post`]);
      assert.ok(g.posts[0] < g.x - g.w / 2 && g.posts[1] > g.x + g.w / 2, `the ${g.text} gantry's posts are either side of its board`);
    } else {
      const along = Math.abs(Math.sin(g.yaw)) < 0.5;
      for (const s of [-1, 1]) pts.push([g.x + (along ? (s * g.w) / 2 : 0), g.z + (along ? 0 : (s * g.w) / 2), 0.8, `the ${g.text} sign`]);
    }
    assert.ok(g.y - g.w / 16 > (g.posts.length ? 3.6 : 1.2), `the ${g.text} sign is up where it can be read (and driven under)`);
  }
  for (let x = GATEWAY.x0; x <= GATEWAY.x1; x += 0.5) pts.push([x, GATEWAY.z - 0.35 - GATEWAY.bed, 0.8, 'the gateway']);
  for (const [x, z] of FLAGS) pts.push([x, z, 0.8, 'a flagpole'], [x + 1.8, z, 0.8, 'a flag']);
  for (const [x, z] of BEDS) for (const [dx, dz] of [[-0.45, -1.1], [0.45, 1.1], [-0.45, 1.1], [0.45, -1.1]]) pts.push([x + dx, z + dz, 0.8, 'a flower bed']);
  for (const [x0, z0, x1, z1] of HEDGES) for (let x = x0; x <= x1; x += 1) for (const z of [z0, z1]) pts.push([x, z, 0, 'a hedge']);
  for (const [x, z] of SHRUBS) pts.push([x, z, 1.6, 'a shrub']);
  for (const [x, z] of CARGO_TREES) pts.push([x, z, 1.2, 'a tree on Cargo Road']);
  for (const [x, z, m, what] of pts) {
    for (const s of PLAN.streets) assert.ok(distToStreet(s, [x, z]) > s.half + m, `${what} at ${x.toFixed(1)}, ${z.toFixed(1)} is on ${s.id}`);
    assert.ok(fromHighway(x, z) > HIGHWAY_HALF + 2, `${what} at ${x}, ${z} is by the highway`);
  }
  // Nothing of it in the multi-storey, the hotel or the car parks' bays
  for (const [x, z, , what] of pts.filter((p) => p[3] !== 'a hedge' && p[3] !== 'a shrub'))
    for (const r of [MSCP.rect, HOTEL.rect, CAR_PARK, GA_CAR_PARK]) assert.ok(!(x > r[0] && x < r[2] && z > r[1] && z < r[3]), `${what} at ${x}, ${z} is in ${r}`);
});

test('the night lighting: a guidance board for every stand on the building it noses up to, the masts lighting the apron', () => {
  assert.equal(VDGS.length, STANDS.length + CARGO_STANDS.length);
  for (const { x, z, y, stand } of VDGS) {
    assert.equal(x, stand[0]);
    assert.ok(stand[1] - z > 10 && stand[1] - z < 20, `the board for the stand at ${stand} is on the face in front of its nose`);
    const face = [HALL, ...CONCOURSES, CARGO_SHED].find((r) => x > r[0] + 0.8 && x < r[2] - 0.8 && Math.abs(r[3] - z) < 1e-9);
    assert.ok(face && y + 0.8 < face[4], `the board at ${x}, ${z} is on a building's face, under its roof`);
  }
  assert.equal(MAST_POOLS.length, MASTS.length * 2);
  // (each mast's pools on the side it faces, on the airside)
  for (const [x, z] of MAST_POOLS) assert.ok(x > AIRSIDE[0] && x < AIRSIDE[2] && z > AIRSIDE[1] && z < AIRSIDE[3], `a mast's pool of light at ${x}, ${z} is off the airside`);
});

test('every aircraft keeps to its timetable: smooth, inside the world, never on the ground outside the airport', () => {
  for (const f of FLIGHTS) assert.equal(PERIOD % f.cycle, 0, `${f.id} drifts off the timetable`);
  let prev = SAMPLES[0].poses;
  for (const { t, poses } of SAMPLES) {
    poses.forEach((p, i) => {
      const f = FLIGHTS[i];
      for (const v of [p.x, p.y, p.z, p.yaw, p.pitch, p.roll]) assert.ok(Number.isFinite(v), `${f.id} at ${t}`);
      assert.ok(p.x > WORLD_BOUNDS[0] && p.x < WORLD_BOUNDS[2] && p.z > WORLD_BOUNDS[1] && p.z < WORLD_BOUNDS[3], `${f.id} leaves the world at ${t}`);
      assert.ok(p.y >= 0 && p.y < 60);
      if (p.y < 0.5) assert.ok(inside(AIRSIDE, p.x, p.z), `${f.id} is down outside the airport at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
      // No jumps: never further in a quarter second than its top speed allows
      const q = prev[i];
      assert.ok(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 40 * 0.25 + 0.5, `${f.id} jumps at ${t}`);
      // Banks and pitches stay gentle
      assert.ok(Math.abs(p.roll) <= 0.56 && Math.abs(p.pitch) < 0.35, `${f.id} tips over at ${t}`);
    });
    prev = poses;
  }
  // Every one actually flies, and comes back to where it parks
  for (const [i, f] of FLIGHTS.entries()) {
    assert.ok(Math.max(...SAMPLES.map((s) => s.poses[i].y)) > 18, `${f.id} never takes off`);
    assert.ok(f.parked.ground && inside(AIRSIDE, f.parked.x, f.parked.z));
  }
  // Under reduced motion the airliners stand at their stands
  const jets = FLIGHTS.filter((f) => f.kind === 'jet');
  for (const [i, k] of FLYING_STANDS.entries()) {
    const p = jets[i].parked;
    assert.ok(Math.hypot(p.x - STANDS[k][0], p.z - STANDS[k][1]) < 0.5);
  }
  // The other stands have their airliners parked, never moving
  for (const [k, s] of STANDS.entries()) if (!FLYING_STANDS.includes(k)) assert.ok(PARKED_JETS.some((p) => Math.hypot(p.x - s[0], p.z - s[1]) < 0.5), `stand ${k + 1} stands empty`);
});

test('high over the town: the airliners over downtown, the helicopter over the Emporium, the prop plane along the river', () => {
  const EMPORIUM: [number, number] = [SEATS['11,11'][0] + 4.5, SEATS['11,11'][1] + 4.5];
  let overTown = 0;
  for (const { poses } of SAMPLES)
    poses.forEach((p, i) => {
      const f = FLIGHTS[i];
      if (!inTown([p.x, p.z], 0)) return;
      overTown++;
      // Well over every roof (the tallest infill is about 10.6), the blimp (17) and the drones
      assert.ok(p.y > 20, `${f.id} is only ${p.y.toFixed(1)} up over the town at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
      if (f.kind === 'jet') assert.ok(p.y > 38);
      if (Math.hypot(p.x - EMPORIUM[0], p.z - EMPORIUM[1]) < 14) assert.ok(p.y > 22, `${f.id} is near the Emporium's hologram`);
    });
  assert.ok(overTown > 100, 'nobody flies over the town');
});

test('the aircraft never come near each other, in the air or on the ground, nor the airliners parked at the stands', () => {
  for (const { t, poses } of SAMPLES) {
    for (let i = 0; i < poses.length; i++)
      for (let j = i + 1; j < poses.length; j++) {
        const [a, b] = [poses[i], poses[j]];
        const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        assert.ok(d >= REACH[FLIGHTS[i].kind] + REACH[FLIGHTS[j].kind], `${FLIGHTS[i].id} and ${FLIGHTS[j].id} are ${d.toFixed(1)} apart at ${t}`);
      }
    poses.forEach((a, i) => {
      for (const p of [...PARKED_JETS, ...PARKED_FREIGHTERS]) {
        const d = Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z);
        assert.ok(d >= REACH[FLIGHTS[i].kind] + REACH.jet - 3, `${FLIGHTS[i].id} comes ${d.toFixed(1)} from a parked airliner at ${t}`);
      }
    });
  }
});

test('taxiing aircraft keep clear of everything solid at the airport', () => {
  for (const { poses } of SAMPLES)
    poses.forEach((p, i) => {
      if (p.y > 3) return;
      // An airliner's wings reach far, so only its fuselage line is checked against the solids it rolls past
      const r = FLIGHTS[i].kind === 'jet' ? 2 : 1.5;
      for (const s of AIRPORT_SOLIDS)
        assert.ok(p.x < s[0] - r || p.x > s[2] + r || p.z < s[1] - r || p.z > s[3] + r, `${FLIGHTS[i].id} rolls into something at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    });
});

import { readFileSync } from 'node:fs';
test("the aircraft's models out of the boot: the airport asks for them on the first frame, its traffic worked out without them", () => {
  const src = readFileSync('src/scripts/city3d/airport.ts', 'utf8');
  // (only a type, and the dynamic import through lazy(): a static import would bring aircraft.ts back into the boot)
  assert.ok(!/^import \{[^}]*\} from '\.\/aircraft'/m.test(src), 'a static import of aircraft.ts');
  assert.ok(src.includes("import('./aircraft')"), 'the lazy import');
  assert.ok(/fleet\?\.set\(/.test(src) && /current\.push\(/.test(src), 'the traffic kept whether the models are in or not');
});

test("the concourses' barrel roofs are ribbed every 3 with a rooflight strip along the crest (the loop's H31)", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { register } = await import('../src/scripts/city3d/airportgrounds3d');
  const { CONCOURSES } = await import('../src/scripts/city3d/airfield');
  takeSites();
  register({ low: false, scene: null });
  const g = new THREE.Group();
  for (const s of takeSites().filter((x) => x.id === 'airport concourses')) s.build(g);
  g.updateMatrixWorld(true);
  const meshes: InstanceType<typeof THREE.Object3D>[] = [];
  g.traverse((o) => (o as InstanceType<typeof THREE.Mesh>).isMesh && meshes.push(o));
  const ray = new THREE.Raycaster();
  const topAt = (x: number, z: number) => {
    ray.set(new THREE.Vector3(x, 30, z), new THREE.Vector3(0, -1, 0));
    return ray.intersectObjects(meshes, false)[0]?.point.y ?? -Infinity;
  };
  for (const [x0, z0, x1, z1, H] of CONCOURSES) {
    const cz = (z0 + z1) / 2;
    // (the rooflight on the crest)
    assert.ok(topAt((x0 + x1) / 2, cz) > H - 0.4 + 1.7 + 0.03, 'no rooflight along the crest');
    // (a rib stands over the barrel, between ribs the barrel itself)
    const off = cz + (z1 - z0) / 4;
    assert.ok(topAt(x0 + 1.5, off) - topAt(x0 + 3, off) > 0.015, 'no rib over the barrel');
  }
});

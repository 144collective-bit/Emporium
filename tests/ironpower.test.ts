// Ironside Works' power station (ironpower.ts; docs/industry-plan.md Phase 2; drawn and solid): everything on the land inside the ring, back from its sidewalk, nothing over anything else;
// the chimneys the only things over the old roof's cap, about 25, well under every flight; a way in to the fuel yard
// and the switchyard; the conveyor from the yard up between the chimneys to the boiler house; the pylons from the
// switchyard out across open land, off every street, sidewalk and the raceway.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALL_DOOR, IRON_SPAWN, BOILERS, CAP, CHIMNEY, CHIMNEYS, CONVEYOR, CONVEYOR_LEGS, FLUE, FLUES, FLUE_LEGS, FUEL_YARD, GANTRIES, GANTRY, HALL, HALL_SOLIDS, FUEL_WALL, SWITCH_FENCE, WIRE, PYLON_KEEPS, HEAPS, POWER_SOLIDS, YARD_SOLIDS, POWER_TALLEST, PYLON, PYLONS, SWITCHYARD, TRANSFORMER, TRANSFORMERS, type PowerBox } from '../src/scripts/city3d/ironpower';
import { IRON_BLOCKS, IRON_PATHS, PATH_W, distTo, inIronside, inside, toStreet, type Pt, type Rect } from '../src/scripts/city3d/industry';
import { EMPORIUM_ROOF } from '../src/scripts/city3d/projects';
import { PLAN, onSlab } from '../src/scripts/city3d/streetplan';
import { KART2_KEEP } from '../src/scripts/city3d/kartswitch';
import { SOLIDS as ALL_SOLIDS } from '../src/scripts/city3d/solids';
import { FLIGHTS, PERIOD, REACH, poseAt } from '../src/scripts/city3d/airfield';
import { BASE_FLIGHTS } from '../src/scripts/city3d/airbaseflights';
import { WALK_W } from '../src/scripts/city3d/layout';
import { PLACES } from '../src/scripts/city3d/places';
import { LIVE_PLACES } from '../src/scripts/city3d/live';
import { keptOff } from '../src/scripts/city3d/landuse';
import { rollsAt } from '../src/scripts/city3d/rolls';

/** Is a solid one of these (by its footprint) */
const among = (list: readonly (readonly number[])[], s: readonly number[]) => list.some((b) => [0, 1, 2, 3].every((k) => Math.abs(b[k] - s[k]) < 1e-9));
/** The city's solids but the power station's own */
const SOLIDS = ALL_SOLIDS.filter((s) => !among(POWER_SOLIDS, s));
const core = IRON_BLOCKS.find((b) => b.id === 'iron-core')!;
const corners = (r: readonly number[]): Pt[] => [
  [r[0], r[1]],
  [r[2], r[1]],
  [r[2], r[3]],
  [r[0], r[3]],
];
/** On the ring's inside, `m` back from its sidewalk */
const onCore = (p: Pt, m: number) => inside(core.poly, p) && distTo(core.poly, p, true) >= m;
const apart = (a: readonly number[], b: readonly number[], m = 0) => a[2] + m <= b[0] || b[2] + m <= a[0] || a[3] + m <= b[1] || b[3] + m <= a[1];

test('on the land inside the ring: the hall, the boiler house, the chimneys, the fuel yard and the switchyard, back from the sidewalk and apart', () => {
  assert.equal(CAP, EMPORIUM_ROOF);
  const plinths = CHIMNEYS.map(([x, z]): Rect => [x - CHIMNEY.plinth, z - CHIMNEY.plinth, x + CHIMNEY.plinth, z + CHIMNEY.plinth]);
  const lands: [string, Rect][] = [['the hall', HALL.rect], ['the boiler house', BOILERS.rect], ...plinths.map((r, i): [string, Rect] => [`chimney ${i}`, r]), ['the fuel yard', FUEL_YARD.rect], ['the switchyard', SWITCHYARD.rect]];
  for (const [what, r] of lands) for (const p of corners(r)) assert.ok(onCore(p, 1.5), `${what} off the ring's inside at ${p}`);
  // (the boiler house against the hall's south wall; everything else with a way round it)
  assert.equal(BOILERS.rect[1], HALL.rect[3]);
  assert.ok(BOILERS.rect[0] > HALL.rect[0] && BOILERS.rect[2] < HALL.rect[2]);
  for (const [i, [a, r]] of lands.entries()) for (const [b, q] of lands.slice(i + 1)) if (!(a === 'the hall' && b === 'the boiler house')) assert.ok(apart(r, q, 3), `${a} against ${b}`);
  // (nothing that exists stands there, and no footpath of the quarter's runs through)
  for (const [what, r] of lands) {
    for (const s of SOLIDS) assert.ok(apart(r, s), `${what} on a solid: ${s}`);
    for (const f of IRON_PATHS) for (const p of f.pts) assert.ok(p[0] < r[0] - PATH_W || p[0] > r[2] + PATH_W || p[1] < r[1] - PATH_W || p[1] > r[3] + PATH_W, `${what} on the path ${f.id}`);
  }
  assert.ok(HALL.rect[2] - HALL.rect[0] > 30 && HALL.rect[3] - HALL.rect[1] > 20, 'a long hall');
});

test('the heights: the chimneys the only things over the old cap, to about 25, well under every flight', () => {
  assert.ok(POWER_TALLEST < EMPORIUM_ROOF - 0.5, `${POWER_TALLEST}`);
  assert.ok(HALL.ridge > HALL.eaves + 1.5 && HALL.eaves > BOILERS.h);
  assert.ok(CHIMNEY.top >= 24 && CHIMNEY.top <= 25.5 && CHIMNEY.r1 < CHIMNEY.r0 && CHIMNEY.r0 < CHIMNEY.plinth);
  assert.equal(CHIMNEYS.length, 2);
  assert.ok(Math.abs(CHIMNEYS[0][1] - CHIMNEYS[1][1]) < 1e-9 && Math.abs(CHIMNEYS[0][0] - CHIMNEYS[1][0]) > 12, 'a pair, side by side');
  for (const b of POWER_SOLIDS) assert.ok(b[4] <= CAP || CHIMNEYS.some(([x, z]) => Math.abs((b[0] + b[2]) / 2 - x) < 1e-9 && Math.abs((b[1] + b[3]) / 2 - z) < 1e-9), `a solid over the cap: ${b}`);
  for (let t = 0; t < PERIOD; t += 0.25)
    for (const f of [...FLIGHTS, ...BASE_FLIGHTS]) {
      const p = poseAt(f, t);
      for (const [x, z] of CHIMNEYS) if (Math.hypot(p.x - x, p.z - z) < REACH[f.kind] + CHIMNEY.plinth + 6) assert.ok(p.y > CHIMNEY.top + 6, `${f.id} at ${p.y.toFixed(1)} over a chimney at t ${t}`);
    }
});

test('the works: a flue to each chimney, the conveyor up from the yard between them, ways in to the yard and the switchyard', () => {
  assert.equal(FLUES.length, CHIMNEYS.length);
  for (const [i, [a, b]] of FLUES.entries()) {
    assert.equal(a[1], BOILERS.rect[3]);
    assert.ok(Math.abs(a[0] - CHIMNEYS[i][0]) < 1e-9 && b[1] < CHIMNEYS[i][1] && b[1] > CHIMNEYS[i][1] - CHIMNEY.r0 - 0.01);
  }
  assert.ok(FLUE.y > 2.6 && FLUE.y + FLUE.h < BOILERS.h, 'walked under, and under the boiler house roof');
  // The conveyor: from inside the yard, between the chimneys, to the boiler house's roof
  const [yx0, yz0, yx1, yz1] = FUEL_YARD.rect;
  assert.ok(CONVEYOR.from[0] > yx0 + 2 && CONVEYOR.from[0] < yx1 - 2 && CONVEYOR.from[1] > yz0 + 2 && CONVEYOR.from[1] < yz1 - 2);
  assert.ok(CONVEYOR.to[1] < BOILERS.rect[3] && CONVEYOR.to[1] > BOILERS.rect[1] && CONVEYOR.y1 > BOILERS.h && CONVEYOR.y0 < 2);
  assert.ok(CONVEYOR.from[0] > CHIMNEYS[0][0] + CHIMNEY.plinth + 2 && CONVEYOR.from[0] < CHIMNEYS[1][0] - CHIMNEY.plinth - 2, 'between the chimneys');
  for (const p of CONVEYOR_LEGS) assert.ok(p[1] > BOILERS.rect[3] + 1 && p[1] < yz0 - 1, `a leg not in the yard between at ${p}`);
  for (const [x, z, rx, rz, h] of HEAPS) {
    assert.ok(x - rx > yx0 + 0.5 && x + rx < yx1 - 0.5 && z - rz > yz0 + 0.5 && z + rz < yz1 - 0.5, `a heap over the yard's wall at ${x}, ${z}`);
    assert.ok(h < 4 && Math.hypot(x - CONVEYOR.from[0], z - CONVEYOR.from[1]) > 2);
  }
  // (a gate each on the east side, wide enough for a truck, and nothing solid in it)
  for (const y of [FUEL_YARD, SWITCHYARD]) {
    assert.ok(y.gate[1] - y.gate[0] >= 5 && y.gate[0] > y.rect[1] + 2 && y.gate[1] < y.rect[3] - 2);
    const way: PowerBox = [y.rect[2] - 1, y.gate[0] + 0.2, y.rect[2] + 4, y.gate[1] - 0.2, 0];
    for (const b of POWER_SOLIDS) assert.ok(apart(way, b), `${b} in a gateway`);
  }
  const [sx0, sz0, sx1, sz1] = SWITCHYARD.rect;
  for (const [x, z] of TRANSFORMERS) assert.ok(x - TRANSFORMER.w > sx0 && x + TRANSFORMER.w < sx1 && z - TRANSFORMER.d > sz0 && z + TRANSFORMER.d < sz1);
  for (const g of GANTRIES) assert.ok(g.x0 > sx0 + 1 && g.x1 < sx1 - 1 && g.z > sz0 + 1 && g.z < sz1 - 1 && GANTRY.h > TRANSFORMER.top + 2);
  // All of it is the city's (the hall's side since step 2b, the yards' since 2c)
  for (const b of [...HALL_SOLIDS, ...YARD_SOLIDS]) assert.ok(among(ALL_SOLIDS, b), `${b} isn't solid in the city`);
  // (the wall's and the fence's pieces are what's solid of them)
  for (const b of [...FUEL_WALL, ...SWITCH_FENCE]) assert.ok(among(YARD_SOLIDS, b));
  assert.equal(HALL_SOLIDS.length + YARD_SOLIDS.length, POWER_SOLIDS.length);
  for (const [i, p] of FLUE_LEGS.entries()) assert.ok(p[1] > BOILERS.rect[3] + 1 && p[1] < CHIMNEYS[i][1] - CHIMNEY.plinth - 0.3 && Math.abs(p[0] - CHIMNEYS[i][0]) < 1e-9, `a flue's leg at ${p}`);
  // No two solids over one another
  for (const [i, a] of POWER_SOLIDS.entries()) for (const b of POWER_SOLIDS.slice(i + 1)) assert.ok(apart(a, b) || (a[0] === HALL.rect[0] && b[0] === BOILERS.rect[0]), `${a} on ${b}`);
});

test('the pylons: from the switchyard out, a span apart, off every street, sidewalk, path and the raceway, on open land past the quarter', () => {
  assert.ok(PYLONS.length >= 6 && PYLON.h < CAP - 0.5);
  const [sx0, sz0, sx1, sz1] = SWITCHYARD.rect;
  assert.ok(Math.hypot(Math.max(sx0 - PYLONS[0][0], 0, PYLONS[0][0] - sx1), Math.max(sz0 - PYLONS[0][1], 0, PYLONS[0][1] - sz1)) < 6, 'the first by the switchyard');
  for (const [i, p] of PYLONS.entries()) {
    if (i) {
      const d = Math.hypot(p[0] - PYLONS[i - 1][0], p[1] - PYLONS[i - 1][1]);
      assert.ok(d > 24 && d < 50, `a span of ${d.toFixed(0)}`);
      assert.ok(p[0] > PYLONS[i - 1][0], 'east, towards town');
    }
    for (const s of PLAN.streets) assert.ok(distTo(s.pts as Pt[], p) > s.half + WALK_W + PYLON.foot, `a pylon on ${s.id} at ${p}`);
    assert.ok(toStreet(p) > 2.5 + PYLON.foot);
    for (const f of IRON_PATHS) assert.ok(distTo(f.pts, p) > PATH_W + PYLON.foot, `a pylon on the path ${f.id}`);
    for (const r of KART2_KEEP) assert.ok(p[0] < r[0] - 3 || p[0] > r[2] + 3 || p[1] < r[1] - 3 || p[1] > r[3] + 3, `a pylon on the raceway at ${p}`);
    for (const s of SOLIDS) assert.ok(apart([p[0] - PYLON.foot, p[1] - PYLON.foot, p[0] + PYLON.foot, p[1] + PYLON.foot], s), `a pylon on a solid at ${p}`);
    // (on a yard of the quarter's, well in from its edge, or on open land past it: never on another district's block)
    if (inIronside(p[0], p[1]))
      assert.ok(
        IRON_BLOCKS.some((b) => inside(b.poly, p) && distTo(b.poly, p, true) > PYLON.foot + 0.5),
        `a pylon on a kerb at ${p}`,
      );
    else assert.ok(!onSlab(PLAN, p), `a pylon on a block at ${p}`);
  }
});

test('the wires and the land under the pylons: clear of the gantries and the ring, no tree under a pylon', () => {
  // (the lowest a wire hangs, at a span's middle, well over a truck on the ring and a walker's head)
  assert.ok(WIRE.y[1] - WIRE.sag > 5.5 && WIRE.y[0] > WIRE.y[1] + 1.5 && WIRE.y[0] < PYLON.h);
  assert.ok(WIRE.y[1] > GANTRY.h - 1, 'the wires climb from the gantries to the first pylon');
  assert.equal(PYLON_KEEPS.length, PYLONS.length);
  // (and the land level under each, as under everything that stands)
  for (const [x, z] of PYLONS) assert.equal(rollsAt(x, z), 0, `the land rolls under the pylon at ${x}, ${z}`);
  for (const [i, [x, z]] of PYLONS.entries()) {
    assert.ok(keptOff(x, z) !== null, `a tree could stand under pylon ${i}`);
    for (const dx of [-PYLON.foot, PYLON.foot]) for (const dz of [-PYLON.foot, PYLON.foot]) assert.ok(keptOff(x + dx, z + dz) !== null, `a tree at pylon ${i}'s foot`);
  }
});

test("Ironside Works' one place: arriving on the yard before the turbine hall's door, facing it", () => {
  const p = PLACES.find((q) => q.id === 'ironside')!;
  assert.ok(p && p.kind === 'spot' && p.spot === 'ironside' && LIVE_PLACES.some((q) => q.id === 'ironside'));
  assert.deepEqual(p.at, IRON_SPAWN);
  // (forward is (-sin yaw, -cos yaw): straight at the door, a few steps off)
  const [dx, dz] = [HALL_DOOR.x - p.at.x, HALL_DOOR.z - p.at.z];
  const d = Math.hypot(dx, dz);
  assert.ok(d > 2.5 && d < 6 && (dx * -Math.sin(p.at.yaw) + dz * -Math.cos(p.at.yaw)) / d > 0.99);
  assert.ok(inside(IRON_BLOCKS.find((b) => b.id === 'iron-core')!.poly, [p.at.x, p.at.z]));
  for (const s of ALL_SOLIDS) assert.ok(p.at.x < s[0] - 0.4 || p.at.x > s[2] + 0.4 || p.at.z < s[1] - 0.4 || p.at.z > s[3] + 0.4, `arriving in ${s}`);
});

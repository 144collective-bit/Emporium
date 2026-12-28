// Outside Degen's gates (gatesquare.ts; docs/gates-plan.md): the painted junction, the walls, Sparkle Hand Wash and the
// painted yard. All of it on its own land and in its lazy district; nothing solid on a road, a sidewalk, a footpath or in
// front of the gates, nor in a building or on another solid; the third bay and the yard walked; the lights over a rig's
// height; its people out of the solids.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BAYS, CART, CROSSINGS, DRUMS, FREE_WALL, GATE_IDLE, GATE_MOVERS, GATE_SOLIDS, KERBS, LAND_E, POLES, RAMP, ROAD_D, SEATS, SLAB, STRINGS, TABLES, TREES,
  WALL_RUNS, WASH, WASH_CARS, YARD_AT, onString, washAt, yardRing,
} from '../src/scripts/city3d/gatesquare';
import { GATES, PLOT } from '../src/scripts/city3d/endsfar';
import { FOOTPATHS, GATES_LAND, HIGH_ROAD, GATE_LANE, PATH_HALF, SOUTH_BLOCKS, SOUTH_STREETS, type Pt } from '../src/scripts/city3d/south';
import { ENDS_LAMPS } from '../src/scripts/city3d/endswood';
import { TRAILER } from '../src/scripts/city3d/carspec';
import { SOLIDS, type Box } from '../src/scripts/city3d/solids';
import { LAZY_DISTRICTS } from '../src/scripts/city3d/districts';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';
import { moment } from '../src/scripts/city3d/parklife';

const hit = (b: Box, p: Pt, r = 0.2) => p[0] > b[0] - r && p[0] < b[2] + r && p[1] > b[1] - r && p[1] < b[3] + r;
const corners = (b: Box): Pt[] => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]];
const meets = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const blocks = SOUTH_BLOCKS.filter((b) => b.id === 'south-b2' || b.id === 'south-b7');

test('its own lazy district, over all of it', () => {
  const d = LAZY_DISTRICTS.find((q) => q.id === 'gates');
  assert.ok(d);
  assert.deepEqual(d.rect, GATES_LAND);
  const pts: Pt[] = [...GATE_SOLIDS.flatMap(corners), ...yardRing(1.035), ...GATE_IDLE.map((p): Pt => [p.x, p.z]), ...KERBS.flatMap(([x, , a, b]): Pt[] => [[x, a], [x, b]])];
  for (const p of pts) assert.ok(p[0] > GATES_LAND[0] && p[0] < GATES_LAND[2] && p[1] > GATES_LAND[1] && p[1] < GATES_LAND[3], `${p} outside it`);
});

test('nothing solid on a road, a sidewalk or a footpath, nor in front of the gates: all of it on the blocks', () => {
  for (const b of GATE_SOLIDS)
    for (const p of corners(b)) {
      assert.ok(blocks.some((q) => inside(q.poly, p)), `a solid's corner at ${p} off the land`);
      for (const s of SOUTH_STREETS) assert.ok(distTo(s.pts, p) > s.half + 0.78, `${p} on ${s.name}'s sidewalk`);
      for (const f of FOOTPATHS) assert.ok(distTo(f.pts, p) > PATH_HALF, `${p} on ${f.id}`);
    }
  // (straight out of the gates, over the lane to the High Road)
  for (let x = GATES.x; x < LAND_E; x += 0.3) for (const z of [GATES.z0 + 0.3, 380, GATES.z1 - 0.3]) assert.ok(!GATE_SOLIDS.some((b) => hit(b, [x, z])));
});

test('nothing in a building or another solid, a lamp, or one another', () => {
  for (const b of GATE_SOLIDS) {
    for (const o of SOLIDS) assert.ok(!meets(b, o as Box), `${b} meets ${o}`);
    for (const l of ENDS_LAMPS) assert.ok(!hit(b, [l[0], l[1]], 0.1), `on the lamp at ${l[0]}, ${l[1]}`);
  }
  const things: [string, Pt, number][] = [
    ...TREES.map((t): [string, Pt, number] => ['a tree', t.at, 0.36]),
    ...DRUMS.map((t): [string, Pt, number] => ['a drum', t.at, 0.27]),
    ...POLES.map((p): [string, Pt, number] => ['a pole', p, 0.05]),
    ...TABLES.map((p): [string, Pt, number] => ['a table', p, 0.27]),
    ...SEATS.map((s): [string, Pt, number] => ['a seat', s.at, Math.max(s.hx, s.hz)]),
    ['the cart', CART.at, 1.2],
    ['the ramp', [(RAMP.x0 + RAMP.x1) / 2, (RAMP.z0 + RAMP.z1) / 2], 1.5],
  ];
  things.forEach(([a, p, r], i) => things.slice(i + 1).forEach(([c, q, s]) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > r + s - 0.02, `${a} at ${p} on ${c} at ${q}`)));
});

test('the third bay drives in, and you walk between the cars and through the yard', () => {
  const clear = (p: Pt) => !GATE_SOLIDS.some((b) => hit(b, p, 0.22));
  for (const k of [-1, 1]) for (let v = 0.4; v > -5; v -= 0.2) assert.ok(clear(washAt(BAYS[1] + k * 1.2, v)), `the middle bay's side shut at ${v}`);
  // (a way across the yard from the lane to the middle and out toward the shop on the east)
  for (let x = LAND_E; x < YARD_AT[0]; x += 0.2) assert.ok(clear([x, 361.6]), `the yard's way in shut at ${x}`);
  for (let z = 361.6; z > 357.4; z -= 0.2) assert.ok(clear([YARD_AT[0], z]), `the way to the free wall shut at ${z}`);
  for (let x = YARD_AT[0]; x < -201; x += 0.2) assert.ok(clear([x, 362.9]), `the way out east shut at ${x}`);
  // (inside the yard's paint)
  for (const p of FREE_WALL.pts) assert.ok(inside(yardRing(1.035), p), `the free wall off the yard at ${p}`);
});

test('the paint: on the road, the walls and the kerbs, clear of the gates', () => {
  assert.ok(distTo(GATE_LANE.pts, ROAD_D.at) < 0.1 && distTo(HIGH_ROAD.pts, ROAD_D.at) < 0.1 && ROAD_D.r < GATE_LANE.half);
  for (const c of CROSSINGS) for (const p of [c.a, c.b]) assert.ok(distTo(GATE_LANE.pts, p) < GATE_LANE.half, `a crossing off the lane at ${p}`);
  for (const c of CROSSINGS) assert.ok(Math.abs(c.a[1] - ROAD_D.at[1]) > ROAD_D.r + c.len / 2 + 0.3, 'a crossing over his D');
  for (const [a, b] of WALL_RUNS) assert.ok(a > PLOT[1] && b < PLOT[3] && (b < GATES.z0 - 0.5 || a > GATES.z1 + 0.5));
});

test('the lights over anything that drives under them', () => {
  for (const s of STRINGS)
    for (let i = 0; i <= 20; i++) {
      const [x, y, z] = onString(s, i / 20);
      const road = SOUTH_STREETS.some((q) => distTo(q.pts, [x, z]) < q.half);
      assert.ok(y - 0.1 > (road ? TRAILER.h + 0.12 : SLAB + 1.9), `a string at ${y.toFixed(2)} over ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
});

test('the people out of the solids, the runner on the yard the whole way round', () => {
  // (the barista's in the cart, the sitter on a seat)
  for (const p of GATE_IDLE) {
    const at: Pt = [p.x, p.z];
    if (p.act === 'sit') assert.ok(SEATS.some((s) => Math.abs(s.at[0] - at[0]) < s.hx && Math.abs(s.at[1] - at[1]) < s.hz), 'sat on nothing');
    else if (Math.abs(at[0] - CART.at[0]) < CART.hx && Math.abs(at[1] - CART.at[1]) < CART.hz) continue;
    else assert.ok(!GATE_SOLIDS.some((b) => hit(b, at, 0.12)), `someone in a solid at ${at}`);
  }
  const out = moment();
  for (const m of GATE_MOVERS)
    for (let t = 0; t < 60; t += 0.25) {
      m.at(t, out);
      assert.ok(Number.isFinite(out.x + out.z + out.ry));
      assert.ok(inside(yardRing(0.95), [out.x, out.z]), `${m.id} off the yard at ${t}`);
      assert.ok(!GATE_SOLIDS.some((b) => hit(b, [out.x, out.z], 0.12)), `${m.id} in a solid at ${out.x.toFixed(1)}, ${out.z.toFixed(1)}`);
    }
});

test("the wash is where it was, its cars in its bays, under its canopy", () => {
  assert.equal(WASH.name, 'Sparkle Hand Wash');
  for (const c of WASH_CARS) assert.ok(BAYS.includes(c.u) && c.v < -1.2 && c.v > -4.8);
});

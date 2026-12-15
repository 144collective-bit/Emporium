// Stadium Road and the walk north of the ring highway (stadiumroad.ts): what was left when Sector 7 Stadium was removed
// (2026-11-22, the owner's call). The road off the north road where it was, its crossing, the walk from the park's
// north gate under the deck to a zebra over it; the stadium's place, its loop and its solids all gone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IN, ROAD, ROAD_AREA, ROAD_LINE, ROAD_RECTS, STADIUM_CROSSINGS, STADIUM_LAMPS, STADIUM_STREETS, WALK, ZEBRA } from '../src/scripts/city3d/stadiumroad';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { PLACES } from '../src/scripts/city3d/places';
import { LIVE_PLACES } from '../src/scripts/city3d/live';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { MALL, Z0 } from '../src/scripts/city3d/westlake';

test('Stadium Road: off the north road where it was, one street, its one crossing, in the street plan', () => {
  assert.deepEqual(ROAD_LINE[0], [IN.x0, IN.z]);
  assert.deepEqual(ROAD_LINE.at(-1), [ROAD.x1, ROAD.z]);
  assert.deepEqual(STADIUM_STREETS.map((s) => s.id), ['stadium-road']);
  assert.deepEqual(STADIUM_CROSSINGS.map((c) => c.id), ['stadium-in']);
  const road = PLAN.streets.find((s) => s.id === 'stadium-road')!;
  assert.ok(road, 'not in the street plan');
  assert.ok(!PLAN.streets.some((s) => s.id === 'stadium-loop'), 'the loop is gone');
  assert.ok(!PLAN.blocks.some((b) => b.id === 'stadium'), "the stadium's block is gone");
  const ns0 = PLAN.streets.find((s) => s.id === 'ns0')!;
  assert.ok(distToStreet(ns0, [IN.x0, IN.z]) < ns0.half, 'it meets the north road');
  // (its lamps beside it, off its asphalt)
  for (const [x, z] of STADIUM_LAMPS) assert.ok(distToStreet(road, [x, z]) > road.half && distToStreet(road, [x, z]) < road.half + 1, `a lamp at ${x}, ${z}`);
});

test('the walk: from the park\'s north gate under the deck to a zebra over Stadium Road', () => {
  assert.equal(WALK.x, MALL.x);
  assert.equal(WALK.z0, Z0);
  assert.equal(WALK.z1, ROAD.z + ROAD.half);
  assert.equal(ZEBRA.x, WALK.x);
  assert.ok(ZEBRA.z0 === ROAD.z - ROAD.half && ZEBRA.z1 === ROAD.z + ROAD.half);
  // (all of it inside what loads with the park's chunk)
  for (const r of ROAD_RECTS) assert.ok(r[0] >= ROAD_AREA[0] && r[1] >= ROAD_AREA[1] && r[2] <= ROAD_AREA[2] && r[3] <= ROAD_AREA[3]);
});

test('the stadium is gone: no place, no live line, nothing solid on its old land north of the road', () => {
  assert.ok(!PLACES.some((p) => (p.id as string) === 'stadium'));
  assert.ok(!LIVE_PLACES.some((p) => (p.id as string) === 'stadium'));
  // (its old block, north of Stadium Road and west of its bend)
  const [x0, z0, x1, z1] = [-184, -262, -106, ROAD.z - ROAD.half - 1];
  assert.ok(!SOLIDS.some((b) => (b[0] + b[2]) / 2 > x0 && (b[0] + b[2]) / 2 < x1 && (b[1] + b[3]) / 2 > z0 && (b[1] + b[3]) / 2 < z1), 'something solid on its old land');
});

test("the field path (H21): from the zebra across the old land to the air base's visitors, off every street, solid and the base", async () => {
  const { FIELD_PATH, FIELD_PATH_W, FIELD_AREA, FIELD_RECTS } = await import('../src/scripts/city3d/stadiumroad');
  const { VISITORS, inAirbase } = await import('../src/scripts/city3d/airbase');
  const { LAZY_DISTRICTS } = await import('../src/scripts/city3d/districts');
  // (it starts at the zebra's north end and ends at the visitors' car park's west edge)
  const [first, last] = [FIELD_PATH[0], FIELD_PATH[FIELD_PATH.length - 1]];
  assert.ok(Math.abs(first[0] - ZEBRA.x) < 0.01 && Math.abs(first[1] - ZEBRA.z0) < 0.1, 'it starts at the zebra');
  assert.ok(last[0] < VISITORS[0] && VISITORS[0] - last[0] < 2.5 && last[1] < VISITORS[3] && last[1] > VISITORS[1], `it ends at the visitors' car park (${last})`);
  // (along it every half metre, beyond the zebra: off every street and solid, outside the base's fence)
  const h = FIELD_PATH_W / 2;
  for (let i = 1; i < FIELD_PATH.length; i++) {
    const [a, b] = [FIELD_PATH[i - 1], FIELD_PATH[i]];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5);
    for (let k = 0; k <= n; k++) {
      const p: [number, number] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      if (Math.hypot(p[0] - first[0], p[1] - first[1]) < 1) continue;
      for (const s of PLAN.streets) assert.ok(distToStreet(s, p) > s.half + h, `the path at ${p} on ${s.id}`);
      for (const [x0, z0, x1, z1] of SOLIDS) assert.ok(!(p[0] > x0 - h && p[0] < x1 + h && p[1] > z0 - h && p[1] < z1 + h), `the path at ${p} through a solid`);
      assert.ok(!inAirbase(p[0], p[1]), `the path at ${p} inside the base`);
    }
  }
  // (all of it inside what loads with the park's chunk)
  const d = LAZY_DISTRICTS.find((q) => q.id === 'westlake')!;
  for (const r of [...FIELD_RECTS, FIELD_AREA]) assert.ok(r[0] >= d.rect[0] && r[1] >= d.rect[1] && r[2] <= d.rect[2] && r[3] <= d.rect[3], `${r} off the park's chunk`);
});

test("the copses (H21): on the old land, clear of the field path, every street, every solid and the base", async () => {
  const { COPSES, FIELD_PATH, FIELD_PATH_W } = await import('../src/scripts/city3d/stadiumroad');
  const { inAirbase } = await import('../src/scripts/city3d/airbase');
  const segDist = (p: [number, number], a: [number, number], b: [number, number]) => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
  };
  for (const { at, r } of COPSES) {
    const reach = r + 1.2;
    const toPath = Math.min(...FIELD_PATH.slice(1).map((q, i) => segDist(at, FIELD_PATH[i], q)));
    assert.ok(toPath > reach + FIELD_PATH_W / 2 + 1, `the copse at ${at} on the path (${toPath.toFixed(1)})`);
    for (const s of PLAN.streets) assert.ok(distToStreet(s, at) > s.half + reach + 2, `the copse at ${at} by ${s.id}`);
    for (const [x0, z0, x1, z1] of SOLIDS) assert.ok(at[0] < x0 - reach || at[0] > x1 + reach || at[1] < z0 - reach || at[1] > z1 + reach, `the copse at ${at} on a solid`);
    for (let a = 0; a < 8; a++) assert.ok(!inAirbase(at[0] + Math.cos(a) * reach, at[1] + Math.sin(a) * reach), `the copse at ${at} inside the base`);
  }
});

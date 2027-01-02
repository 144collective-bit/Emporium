/** Where Multiplayer starts you (trenchstart.ts): on The Trenches' streets, clear of everything, nobody on top of anybody */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { TRENCH_STARTS, myNumber, myStart, startSpot } from '../src/scripts/city3d/trenchstart';
import { AVENUE_HALF, AVENUE_Z, BOTTOM_Z, EW_Z, STREET_HALF, TRENCH_STREETS, inTrenches } from '../src/scripts/city3d/trenches';

const near = SOLIDS.filter((b) => inTrenches((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 6));
const clear = (x: number, z: number, r: number) => !near.some(([x0, z0, x1, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r);

test("sixteen starts, a room's worth, on the pavement of The Trenches' cross streets", () => {
  assert.ok(near.length > 300, 'the towers are there to be clear of');
  assert.equal(TRENCH_STARTS.length, 16);
  for (const { x, z } of TRENCH_STARTS) {
    const at = `${x}, ${z}`;
    assert.ok(inTrenches(x, z, -1), at);
    const by = TRENCH_STREETS.find((s) => s.pts[0][0] === s.pts[1][0] && Math.abs(Math.abs(s.pts[0][0] - x) - 2.5) < 0.01);
    assert.ok(by && z > by.pts[0][1] && z < by.pts[1][1], `${at} by a street`);
    assert.ok(Math.abs(x - by.pts[0][0]) > STREET_HALF, `${at} off the road`);
    for (const c of [...EW_Z, BOTTOM_Z]) assert.ok(Math.abs(z - c) > STREET_HALF + 1, `${at} off the crossing`);
    assert.ok(Math.abs(z - AVENUE_Z) > AVENUE_HALF + 1, `${at} off the avenue`);
  }
});

test('clear all round, and open street ahead', () => {
  for (const { x, z, yaw } of TRENCH_STARTS) {
    assert.ok(clear(x, z, 0.7), `${x}, ${z}`);
    for (let d = 0; d <= 7; d += 0.25) assert.ok(clear(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, 0.35), `${x}, ${z}: ${d} ahead`);
  }
  TRENCH_STARTS.forEach((a, i) => TRENCH_STARTS.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 20, `${a.x}, ${a.z} and ${b.x}, ${b.z}`)));
});

test("a page keeps the start it picked, so the street it got ready is the one he's on, unless somebody's there", () => {
  const s = myStart();
  assert.ok(TRENCH_STARTS.includes(s));
  for (let i = 0; i < 20; i++) assert.equal(myStart(), s);
  assert.notEqual(myStart([s]), s);
  assert.equal(myStart(), s);
  assert.equal(TRENCH_STARTS[myNumber()], s);
  // (the server gave him another: that one)
  assert.equal(myStart([], 7), TRENCH_STARTS[7]);
});

test('each number has a start of its own, and never one with somebody by it', () => {
  assert.equal(new Set(Array.from({ length: 16 }, (_, i) => startSpot(i + 5, []))).size, 16);
  const s = startSpot(3, []);
  const t = startSpot(3, [{ x: s.x + 3, z: s.z }]);
  assert.notEqual(t, s);
  assert.ok(Math.hypot(t.x - s.x, t.z - s.z) > 12);
  // (somebody by every one of them: still a start)
  assert.equal(startSpot(3, TRENCH_STARTS), s);
});

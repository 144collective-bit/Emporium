// The countryside's field hedges (countryhedges.ts, the loop's H24): outside the ring, off every street, keep and
// solid, inside the wall, laid as runs with gates in the long ones, enough of them to give the land a field pattern.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HEDGE, HEDGE_RUNS, HEDGE_SIDES, hedgeOpen } from '../src/scripts/city3d/countryhedges';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { fromHighway, insideHighway } from '../src/scripts/city3d/highway';
import { inAirbase } from '../src/scripts/city3d/airbase';
import { WORLD_BOUNDS } from '../src/scripts/city3d/layout';
import { COPSES, FIELD_PATH } from '../src/scripts/city3d/stadiumroad';
import { GOLF_RECT } from '../src/scripts/city3d/golflift';
import { HEDGES as SOUTH_HEDGES } from '../src/scripts/city3d/south';

test("the countryside's hedges: a field pattern over each side laid", () => {
  assert.ok(HEDGE_RUNS.length >= 8, `only ${HEDGE_RUNS.length} runs`);
  const length = HEDGE_RUNS.reduce((n, r) => n + r.slice(1).reduce((m, q, i) => m + Math.hypot(q[0] - r[i][0], q[1] - r[i][1]), 0), 0);
  assert.ok(length > 600, `only ${length.toFixed(0)} of hedge`);
  for (const r of HEDGE_RUNS) assert.ok(r.length >= 2, 'a run of one point');
  const sides = Object.values(HEDGE_SIDES);
  for (const r of HEDGE_RUNS) for (const p of r) assert.ok(sides.some(([x0, z0, x1, z1]) => p[0] >= x0 - 4 && p[0] <= x1 + 4 && p[1] >= z0 - 4 && p[1] <= z1 + 4), `${p} off every side laid`);
  // (each side laid has hedges of its own)
  for (const [id, [x0, z0, x1, z1]] of Object.entries(HEDGE_SIDES)) assert.ok(HEDGE_RUNS.some((r) => r.some((p) => p[0] >= x0 && p[0] <= x1 && p[1] >= z0 && p[1] <= z1)), `no hedges on the ${id}`);
});

test("the hedges: outside the ring and its reach, inside the wall, off every street, solid and the air base", () => {
  const h = HEDGE.w / 2;
  const [wx0, wz0, wx1, wz1] = WORLD_BOUNDS;
  for (const r of HEDGE_RUNS)
    for (let i = 1; i < r.length; i++) {
      const [a, b] = [r[i - 1], r[i]];
      for (const t of [0, 0.5, 1]) {
        const p: [number, number] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        assert.ok(!insideHighway(p[0], p[1]) && fromHighway(p[0], p[1]) > HEDGE.highway - 1, `${p} by the highway`);
        assert.ok(p[0] > wx0 && p[1] > wz0 && p[0] < wx1 && p[1] < wz1, `${p} past the wall`);
        assert.ok(!inAirbase(p[0], p[1]), `${p} in the air base`);
        assert.ok(!COPSES.some(({ at, r: cr }) => Math.hypot(p[0] - at[0], p[1] - at[1]) < cr + 1), `${p} in a copse`);
        assert.ok(!(p[0] > GOLF_RECT[0] && p[1] > GOLF_RECT[1] && p[0] < GOLF_RECT[2] && p[1] < GOLF_RECT[3]), `${p} on the golf course`);
        assert.ok(SOUTH_HEDGES.every((l) => l.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 4)), `${p} on the south's own hedges`);
        assert.ok(FIELD_PATH.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 1.6), `${p} on the field path`);
        for (const s of PLAN.streets) assert.ok(distToStreet(s, p) > s.half + h, `${p} on ${s.id}`);
        for (const [sx0, sz0, sx1, sz1] of SOLIDS) assert.ok(!(p[0] > sx0 - h && p[0] < sx1 + h && p[1] > sz0 - h && p[1] < sz1 + h), `${p} through a solid`);
      }
    }
  // (and the rule itself says no to the town inside the ring)
  assert.ok(!hedgeOpen(30, 30));
});

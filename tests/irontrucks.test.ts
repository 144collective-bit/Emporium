// Ironside Haulage's truck's route (routes.ts `IRON_TRUCK_WAY`, docs/industry-plan.md Phase 6c): a loop of its own,
// the last but the south's bus's, from the ring by the depot to the Docks' gate and back, never into town.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IRON_TRUCK_ROUTE, IRON_TRUCK_WAY, ROUTES, SOUTH_BUS_ROUTE, SPOTS, pointOn } from '../src/scripts/city3d/routes';
import { GATE_Z, WEST_X } from '../src/scripts/city3d/docks';
import { IRON_LANES, distTo, toStreet } from '../src/scripts/city3d/industry';
import { HIGHWAY_BOX } from '../src/scripts/city3d/highway';

test("the trucks' route: a loop by the depot and the Docks' gate, and back, west of the highway", () => {
  assert.equal(IRON_TRUCK_ROUTE, SOUTH_BUS_ROUTE - 1);
  const r = ROUTES[IRON_TRUCK_ROUTE];
  const pts: [number, number][] = [];
  for (let p = 0; p < r.len; p += 1) pts.push(pointOn(r, p, 0).at);
  for (const w of IRON_TRUCK_WAY) assert.ok(pts.some((q) => Math.hypot(q[0] - w[0], q[1] - w[1]) < 5), `by ${w}`);
  // Past the depot's lane's mouth and the Docks' gate
  assert.ok(Math.min(...pts.map((q) => Math.hypot(q[0] - IRON_LANES[2].pts[0][0], q[1] - IRON_LANES[2].pts[0][1]))) < 4);
  assert.ok(Math.min(...pts.map((q) => distTo([[WEST_X, GATE_Z - 3], [WEST_X, GATE_Z + 3]], q))) < 2);
  // A good share of it in Ironside, none of it in town
  assert.ok(pts.filter((q) => toStreet(q) < 1.7).length > 100);
  for (const q of pts) assert.ok(q[0] < HIGHWAY_BOX[0] + 2, `in towards town at ${q.map((v) => v.toFixed(1))}`);
  assert.ok(r.len > 600 && r.len < 2600, `${r.len.toFixed(0)} long`);
  assert.ok(SPOTS.some((s) => s.r === IRON_TRUCK_ROUTE), 'nowhere to put the truck on it');
});

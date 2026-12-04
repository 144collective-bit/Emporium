// The traffic's routes on the street plan with the new interchanges in it (routes.ts `routesFor()`, exitsplan.ts;
// docs/exits-plan.md Phase 6a2): worked out as the city's are, every new ramp, frontage road and U-turn lane driven, the
// ramps leaving and joining the deck's third lane, every climb within the standard's grade; and the city's own routes
// and junctions untouched by working them out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import * as R from '../src/scripts/city3d/routes';
import { JUNCTIONS, ROUTES, heightOn, packRoutes, pointOn, routesFor } from '../src/scripts/city3d/routes';
import { useExitsTraffic } from '../src/scripts/city3d/exitsroutes';
import { makeExitsRoutes } from '../src/scripts/city3d/exitsbake';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { exitsPlan } from '../src/scripts/city3d/exitsplan';
import { EXIT_STD } from '../src/scripts/city3d/exitstd';
import { DECK3, interchanges } from '../src/scripts/city3d/exits2';
import { DECK_Y, ringS } from '../src/scripts/city3d/viaduct';

const NEW = exitsPlan();
const junctionsBefore = JUNCTIONS;
const OUT = routesFor(NEW);
const XS = interchanges(PLAN.streets);

test("working them out leaves the city's own routes and junctions as they are", () => {
  assert.equal(JUNCTIONS, junctionsBefore);
  // (the same seed on the city's own plan: the routes it drives today, exactly)
  assert.deepEqual(packRoutes(routesFor(PLAN, 'outer').routes), packRoutes(ROUTES));
  assert.equal(JUNCTIONS, junctionsBefore);
});

test("the routes' stops are the new plan's junctions", () => {
  assert.equal(OUT.junctions.length, NEW.crossings.length);
  for (const r of OUT.routes) for (const s of r.stops) assert.equal(OUT.junctions[s.j.ix], s.j);
});

test('every new ramp, frontage road and U-turn lane is driven, and nothing drives an old ramp', () => {
  for (const s of NEW.streets.filter((q) => /^(ramp-x\d|x\d-)/.test(q.id))) {
    assert.ok(OUT.routes.some((r) => r.pts.filter((p) => distToStreet(s, p) < 0.3).length >= 2), `${s.id} isn't driven`);
  }
  const old = PLAN.streets.filter((s) => s.kind === 'ramp');
  for (const r of OUT.routes)
    for (let p = 0; p < r.len; p += 2) {
      const q = pointOn(r, p, 0).at;
      // (off the deck: an old ramp's line, out past where the new ones run)
      if (Math.abs(ringS(q[0], q[1]).o) < DECK3.half + 6) continue;
      for (const s of old) assert.ok(distToStreet(s, q) > 0.3 || heightOn(r, p) === 0, `a route drives ${s.id}`);
    }
});

test("the ramps' traffic climbs within the standard's grade, and the deck's beside them stays on the deck", () => {
  const ramps = NEW.streets.filter((q) => q.id.startsWith('ramp-x'));
  const onRamp = (p: readonly number[]) => ramps.some((q) => distToStreet(q, [p[0], p[1]]) < 0.5);
  let n = 0;
  for (const r of OUT.routes.filter((q) => q.ys)) {
    for (let i = 1; i < r.pts.length; i++) {
      const l = r.cum[i] - r.cum[i - 1];
      if (l < 1 || !onRamp(r.pts[i]) || !onRamp(r.pts[i - 1])) continue;
      n++;
      assert.ok(Math.abs(r.ys![i] - r.ys![i - 1]) / l <= EXIT_STD.grade + 0.01, `too steep at ${r.pts[i]}`);
    }
  }
  assert.ok(n > 50, `only ${n} pieces of route on the new ramps`);
  // (the deck's third lane beside each ramp, halfway down it: at the deck's height)
  for (const x of XS)
    for (const ramp of x.ramps) {
      const mid = ramp.pts[Math.floor(ramp.pts.length / 2)];
      const s = ringS(mid[0], mid[1]);
      const hits = OUT.routes.flatMap((r) => {
        const out: number[] = [];
        for (let p = 0; p < r.len; p += 0.5) {
          const q = pointOn(r, p, 0).at;
          const o = ringS(q[0], q[1]);
          if (Math.abs(o.s - s.s) < 0.6 && Math.abs(Math.abs(o.o) - DECK3.laneMids[2]) < 0.3) out.push(heightOn(r, p));
        }
        return out;
      });
      assert.ok(hits.length > 0, `${ramp.id}: nothing drives the third lane beside it`);
      for (const y of hits) assert.ok(Math.abs(y - DECK_Y) < 1e-6, `${ramp.id}: the third lane beside it at ${y}`);
    }
});

// (last: it changes the module's traffic for good, as the switch does in the page)
test("the switch puts them in place of the city's: the routes, their junctions, the spots and the bus route", async () => {
  const cityBus = R.SOUTH_BUS_ROUTE;
  await useExitsTraffic(makeExitsRoutes);
  assert.deepEqual(packRoutes(R.ROUTES), packRoutes(OUT.routes));
  assert.equal(R.JUNCTIONS.length, NEW.crossings.length);
  for (const r of R.ROUTES) for (const s of r.stops) assert.equal(R.JUNCTIONS[s.j.ix], s.j);
  // (the ring's own first, up on the deck, as the city's are)
  for (let i = 0; i < R.RING_ROUTES; i++) assert.equal(R.ROUTES[i].deck, true);
  assert.equal(R.SOUTH_BUS_ROUTE, R.ROUTES.length - 1);
  assert.ok(cityBus >= 0 && R.SOUTH_BUS_ROUTE >= 0);
  assert.ok(R.SPOTS.length > 500);
  for (const sp of R.SPOTS) assert.ok(sp.r < R.ROUTES.length);
  // (spots on the new ramps: traffic can be put back on them)
  const ramps = NEW.streets.filter((q) => q.id.startsWith('ramp-x'));
  assert.ok(R.SPOTS.some((sp) => ramps.some((q) => distToStreet(q, [sp.x, sp.z]) < 0.5)));
  // (a taxi's drive works out on the new plan's graph)
  assert.ok(R.pathBetween([-40, 60], [120, -100]));
});

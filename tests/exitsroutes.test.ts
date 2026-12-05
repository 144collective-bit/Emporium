// The traffic's routes on the street plan with the new interchanges in it (routes.ts `routesFor()`, exitsplan.ts;
// docs/exits-plan.md Phase 6a2): worked out as the city's are, every new ramp, frontage road and U-turn lane driven, the
// ramps leaving and joining the deck's third lane, every climb within the standard's grade; and the city's own routes
// and junctions untouched by working them out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import * as R from '../src/scripts/city3d/routes';
import { JUNCTIONS, METER, ROUTES, heightOn, lightState, packRoutes, pointOn, routesFor } from '../src/scripts/city3d/routes';
import { groundRamps, useExitsTraffic } from '../src/scripts/city3d/exitsroutes';
import * as V from '../src/scripts/city3d/viaground';
import { fromHighway, HIGHWAY_HALF } from '../src/scripts/city3d/highway';
import { makeExitsRoutes } from '../src/scripts/city3d/exitsbake';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { exitsPlan } from '../src/scripts/city3d/exitsplan';
import { EXIT_STD } from '../src/scripts/city3d/exitstd';
import { BESIDE_O, DECK3, interchanges } from '../src/scripts/city3d/exits2';
import { DECK_Y, RING_LEN, ringS } from '../src/scripts/city3d/viaduct';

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

test("the meters let a car on every few seconds, and the frontage roads' lights give their traffic and the street's a phase each", () => {
  const meters = OUT.junctions.filter((j) => j.meter);
  assert.equal(meters.length, 8);
  for (const j of meters) {
    const seen: string[] = [];
    for (let t = 0; t < 60; t += 0.05) seen.push(lightState(j, 'x', t));
    assert.ok(!seen.includes('y'));
    const green = seen.filter((s) => s === 'g').length / seen.length;
    assert.ok(Math.abs(green - METER.green / METER.cycle) < 0.02, `${green}`);
    assert.ok(METER.cycle - METER.green >= 2.5 && METER.green >= 1);
  }
  const lit = OUT.junctions.filter((j) => j.signal);
  assert.equal(lit.length, XS.reduce((n, x) => n + x.streets.length * 2, 0));
  for (const j of lit) {
    const other = j.signal!.along === 'x' ? 'z' : 'x';
    // (a phase each: never both going at once, and each green in turn)
    let [a, b] = [false, false];
    for (let t = 0; t < 44; t += 0.25) {
      const [f, s] = [lightState(j, j.signal!.along, t), lightState(j, other, t)];
      assert.ok(f === 'r' || s === 'r', `${j.ix} at ${t}`);
      a ||= f === 'g';
      b ||= s === 'g';
    }
    assert.ok(a && b);
    // (in step with the street's other crossing)
    const twin = lit.find((k) => k !== j && k.signal!.sync === j.signal!.sync)!;
    for (let t = 0; t < 22; t += 0.5) assert.equal(lightState(twin, other, t), lightState(j, other, t));
  }
  // The routes' stops there: along the frontage road its phase, along the street the other
  let n = 0;
  for (const r of OUT.routes)
    for (const s of r.stops) {
      if (!s.j.signal) continue;
      const d = pointOn(r, s.enter, 0).dir;
      const front = s.j.signal.along === 'x' ? Math.abs(d[0]) : Math.abs(d[1]);
      assert.equal(s.phase, front > 0.7 ? s.j.signal.along : s.j.signal.along === 'x' ? 'z' : 'x');
      n++;
    }
  assert.ok(n > 40, `${n}`);
  // (the city's own: no meters, no frontage lights)
  for (const j of JUNCTIONS) assert.ok(!j.meter && !j.signal);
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

test('with the switch, the new ramps are the ground up there: their road all the way down, walled where they are up, the deck open where they meet it', async () => {
  const gr = groundRamps(NEW);
  assert.equal(gr.length, 16);
  const oldGap = V.DECK_GAPS[0];
  const oldS = (oldGap.s0 + oldGap.s1) / 2;
  await useExitsTraffic(makeExitsRoutes);
  assert.ok(!V.deckOpen(oldGap.q, oldS) || gr.some((r) => r.q === oldGap.q && r.pts.some((p) => Math.abs(ringS(p[0], p[1]).s - oldS) < 1)), "an old ramp's gap closed unless a new one meets the deck there");
  assert.ok(V.deckGap(oldGap.q, oldS), "the old ramps' own gaps stay as they were for what draws them");
  for (const r of gr) {
    assert.ok(r.half > 2 && r.half < 2.5, `two lanes wide: ${r.half}`);
    let walls = 0;
    let open = 0;
    let walk = 0;
    for (let k = 1; k < r.pts.length; k++) {
      const [a, b] = [r.pts[k - 1], r.pts[k]];
      for (let t = 0; t < 1; t += 0.1) {
        const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const want = r.ys[k - 1] + (r.ys[k] - r.ys[k - 1]) * t;
        const y = V.viaductSurface(x, z);
        assert.ok(y !== null && Math.abs(y - (fromHighway(x, z) <= HIGHWAY_HALF ? DECK_Y : want)) < 0.05, `the road under ${x.toFixed(1)}, ${z.toFixed(1)}: ${y} for ${want.toFixed(2)}`);
        // (nothing stands on the road itself)
        assert.ok(!V.viaWallsNear(x, z, 0, y + 0.1).some((w) => x > w[0] && x < w[2] && z > w[1] && z < w[3]), `a wall on the road at ${x.toFixed(1)}, ${z.toFixed(1)}`);
        if (V.walkOff(x, z)) walk++;
      }
      const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const s = ringS(mid[0], mid[1]).s;
      if (fromHighway(mid[0], mid[1]) < BESIDE_O - 0.3 && V.deckOpen(r.q, s)) open++;
      const hi = Math.max(r.ys[k - 1], r.ys[k]);
      if (hi > 1 && fromHighway(mid[0], mid[1]) > HIGHWAY_HALF + r.half) {
        // (its side away from the deck)
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [nx, nz] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        const sides = [1, -1].map((sd): [number, number] => [mid[0] + nx * sd * r.half, mid[1] + nz * sd * r.half]);
        const [px, pz] = sides.sort((p, q) => fromHighway(q[0], q[1]) - fromHighway(p[0], p[1]))[0];
        if (V.viaWallsNear(px, pz, 0.3, hi).length) walls++;
      }
    }
    assert.ok(open > 0, 'the deck is open where it meets the deck');
    assert.ok(walk > 0, 'walking is kept off its climb');
    assert.ok(walls > 0, 'walled where it is up away from the deck');
  }
  // The deck's parapet stands between the interchanges
  const xs = interchanges(PLAN.streets).map((x) => x.at).sort((a, b) => a - b);
  for (let i = 0; i < xs.length; i++) {
    const mid = i + 1 < xs.length ? (xs[i] + xs[i + 1]) / 2 : (xs[i] + xs[0] + RING_LEN) / 2 % RING_LEN;
    for (const q of [-1, 1] as const) assert.ok(!V.deckOpen(q, mid), `the parapet stands at ${mid.toFixed(0)}`);
  }
});

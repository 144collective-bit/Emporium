// Taxis and walking on the new interchanges (docs/exits-plan.md 6b; the city's own since 7a2): a taxi
// drives from any place to any other on the new plan's roads (never an old ramp), to the kerb nearest it, up the new
// ramps where they're quicker and waiting at their meters; and the crowd crosses where it did, and since 7a3 at the
// frontage roads' lit junctions too, their sidewalks on the far side from the deck. (Walking off the new ramps' low ends: exitsroutes.test.ts.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import * as R from '../src/scripts/city3d/routes';
import { pointOn } from '../src/scripts/city3d/routes';
import { PLAN, cityPlan, distToStreet } from '../src/scripts/city3d/streetplan';
import { crossingLinks, type Link } from '../src/scripts/city3d/pedestrians';
import { PLACES } from '../src/scripts/city3d/places';
import { HILL_ROADS } from '../src/scripts/city3d/crestmont';
import { RESORTS } from '../src/scripts/city3d/resorts';
import { STRIP_BLVD } from '../src/scripts/city3d/layout';
import { DECK_Y } from '../src/scripts/city3d/viaduct';

const NEW = PLAN;
const BLOCKS = PLAN.blocks.map((b) => b.poly);
const key = (l: Link) => `${l.a}>${l.b} ${l.from} ${l.to}`;
/** The crowd's crossings as they were before the interchanges went in: the city's plan then and its junctions */
const BASE = cityPlan();
const CITY_LINKS = crossingLinks(BLOCKS, BASE.streets, R.routesFor(BASE, 'outer').junctions);

test("a taxi drives from any place to any other on the new plan's roads, to the kerb nearest it", () => {
  const roads = NEW.streets.filter((s) => s.lanes > 0);
  const kerbs = roads.filter((s) => s.kind !== 'highway' && s.kind !== 'ramp' && !HILL_ROADS.some((r) => r.id === s.id && r.deadEnd));
  for (const a of PLACES)
    for (const b of PLACES) {
      if (a === b) continue;
      const r = R.pathBetween([a.at.x, a.at.z], [b.at.x, b.at.z]);
      assert.ok(r, `no way from ${a.id} to ${b.id}`);
      // (on the new plan's roads all the way: never an old ramp, gone from it)
      for (let p = 0; p <= r!.len; p += 2) {
        const q = pointOn(r!, p, 0).at;
        assert.ok(roads.some((s) => distToStreet(s, q) <= s.half - 0.3), `${a.id} to ${b.id} leaves the road at ${q.map((v) => v.toFixed(1))}`);
      }
      // (to the kerb nearest it, as in the city: tests/travel.test.ts)
      const end = r!.pts[r!.pts.length - 1];
      const club = b.id === 'golfclub';
      const nearest = Math.min(...kerbs.filter((s) => club || !s.id.startsWith('golf-')).map((s) => distToStreet(s, [b.at.x, b.at.z])));
      const across = RESORTS.some((q) => q.id === b.id) || b.id === 'sphere' ? STRIP_BLVD.half : 0;
      assert.ok(Math.hypot(end[0] - b.at.x, end[1] - b.at.z) < nearest + 4 + across, `${a.id} to ${b.id} stops ${Math.hypot(end[0] - b.at.x, end[1] - b.at.z).toFixed(1)} away`);
    }
});

test('a long ride takes a new on-ramp up to the deck, waiting its turn at the meter at its foot', () => {
  // (from out past Uptown round to the stadium, as the city's own test: tests/viaduct.test.ts)
  const r = R.pathBetween([-230, 0], [-4.5, -230])!;
  assert.ok(r.ys && r.ys.some((y) => y > DECK_Y - 0.01), 'up on the deck');
  assert.ok(r.stops.some((s) => s.j.meter), 'waits at a meter');
  // (and up a new ramp: its climb on one of the new plan's ramp streets)
  const ramps = NEW.streets.filter((s) => s.kind === 'ramp');
  let climb = 0;
  for (let p = 0; p <= r.len; p += 1) {
    const y = R.heightOn(r, p, 0);
    const q = pointOn(r, p, 0).at;
    if (y > 0.3 && y < DECK_Y - 0.3 && ramps.some((s) => distToStreet(s, q) <= s.half)) climb++;
  }
  assert.ok(climb > 10, `${climb} tiles up a new ramp`);
});

test("the crowd crosses where it did, and at the frontage roads' lit junctions too (7a3): over the arterial only, never under a ramp nor over a frontage road", () => {
  const links = crossingLinks(BLOCKS, PLAN.streets);
  const keys = new Set(links.map(key));
  // (every crossing there was before the interchanges still there)
  for (const l of CITY_LINKS) assert.ok(keys.has(key(l)), `gone: ${key(l)}`);
  const before = new Set(CITY_LINKS.map(key));
  const added = links.filter((l) => !before.has(key(l)));
  assert.ok(added.length >= 10, `${added.length} new crossings`);
  const ramps = PLAN.streets.filter((s) => s.kind === 'ramp');
  const fronts = PLAN.streets.filter((s) => /^x\d-.*-front$/.test(s.id));
  for (const l of added) {
    // (each at a frontage road's junction, waiting on its lights)
    assert.ok(l.j.streets.some((s) => fronts.includes(s)), `a new crossing at ${l.j.streets.map((s) => s.id).join(' and ')}`);
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const p: [number, number] = [l.from[0] + (l.to[0] - l.from[0]) * t, l.from[1] + (l.to[1] - l.from[1]) * t];
      for (const r of ramps) assert.ok(distToStreet(r, p) > r.half + 0.3, `a crossing under ${r.id}`);
      for (const f of fronts) assert.ok(distToStreet(f, p) > f.half, `a crossing over ${f.id}`);
    }
  }
});

// docs/exits-plan.md 7a3: the frontage roads' sidewalks walked at their height, their roads and the deck side not
import { baseAt } from '../src/scripts/city3d/groundheight';
import { interchanges } from '../src/scripts/city3d/exits2';

test("the frontage roads' sidewalks are walked at the sidewalk's height on their side away from the deck; the road and the deck side are the street", () => {
  let walked = 0;
  for (const x of interchanges(PLAN.streets))
    for (const f of x.frontage)
      for (let i = 1; i < f.pts.length; i++) {
        const [a, b] = [f.pts[i - 1], f.pts[i]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1) continue;
        const m: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const [nx, nz] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        const at = (w: number) => baseAt(m[0] + nx * w, m[1] + nz * w).base;
        const w = f.half + f.walk / 2 + 0.1;
        // (one side is the walk, the other isn't; the road between is the street)
        assert.ok(Math.abs(at(0) - 0.035) < 1e-9, `${f.id}: its road raised`);
        const sides = [at(w), at(-w)].sort((p, q) => p - q);
        if (sides[1] < 0.1) continue; // (where a block's slab or another road takes the strip)
        assert.ok(Math.abs(sides[1] - 0.14) < 1e-9 || Math.abs(sides[1] - 0.15) < 1e-9, `${f.id}: its walk at ${sides[1]}`);
        if (Math.abs(sides[1] - 0.14) < 1e-9) walked++;
      }
  // (the frontage roads' own walks, not only the blocks' slabs beside them)
  assert.ok(walked > 20, `${walked} segments walked`);
});

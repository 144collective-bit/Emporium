// Taxis and walking on the new interchanges behind `?exits=new` (docs/exits-plan.md 6b): with the switch, a taxi
// drives from any place to any other on the new plan's roads (never an old ramp), to the kerb nearest it, up the new
// ramps where they're quicker and waiting at their meters; and the crowd crosses where it crosses today, never at the
// frontage roads' junctions, whose sidewalks Phase 7 draws. (Walking off the new ramps' low ends: exitsroutes.test.ts.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import * as R from '../src/scripts/city3d/routes';
import { pointOn } from '../src/scripts/city3d/routes';
import { useExitsTraffic } from '../src/scripts/city3d/exitsroutes';
import { makeExitsRoutes } from '../src/scripts/city3d/exitsbake';
import { exitsPlan } from '../src/scripts/city3d/exitsplan';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { crossingLinks, type Link } from '../src/scripts/city3d/pedestrians';
import { PLACES } from '../src/scripts/city3d/places';
import { HILL_ROADS } from '../src/scripts/city3d/crestmont';
import { RESORTS } from '../src/scripts/city3d/resorts';
import { STRIP_BLVD } from '../src/scripts/city3d/layout';
import { DECK_Y } from '../src/scripts/city3d/viaduct';

const NEW = exitsPlan();
const BLOCKS = PLAN.blocks.map((b) => b.poly);
const key = (l: Link) => `${l.a}>${l.b} ${l.from} ${l.to}`;
/** The crowd's crossings on the city's own junctions, before the switch */
const CITY_LINKS = crossingLinks(BLOCKS, PLAN.streets);
await useExitsTraffic(makeExitsRoutes);

test("with the switch, a taxi drives from any place to any other on the new plan's roads, to the kerb nearest it", () => {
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

test("with the switch, the crowd crosses where it does today: never at a frontage road's junction", () => {
  const links = crossingLinks(BLOCKS, PLAN.streets);
  assert.deepEqual(links.map(key).sort(), CITY_LINKS.map(key).sort());
  const city = new Set(PLAN.streets);
  for (const l of links) assert.ok(l.j.streets.every((s) => city.has(s)), `at ${l.j.streets.map((s) => s.id).join(' and ')}`);
});

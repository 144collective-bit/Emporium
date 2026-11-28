// A map city's roads as they're driven (maproads.ts, docs/meridian-plan.md Phase 2): a street's height along it
// (its level, a ramp's eased change), junctions only where streets meet at the same height, markings clear of them,
// and the road under a point on every level; held on Port Meridian's own map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK_Y, RAMP_RUN, STREET_KINDS, STREET_WIDTH, SUNK_Y, cleanMap, groundAt } from '../src/scripts/city3d/citymap';
import { DASH, JUNCTION_CLEAR, KERB_H, PROFILE, dashesOf, junctionsOf, levelY, markRuns, nearestAlong, pointAt, riseAt, roadLine, roadsOf, spanOf, steepest } from '../src/scripts/city3d/maproads';
import { portMeridian } from '../src/scripts/city3d/maps/port-meridian';

const map = portMeridian();
const roads = roadsOf(map);
const line = (id: string) => roads.lines.find((l) => l.street.id === id)!;

test('a street runs at its level; a ramp eases to the level it ends on', () => {
  assert.deepEqual([levelY(-1), levelY(0), levelY(1)], [-SUNK_Y, 0, DECK_Y]);
  assert.equal(riseAt({ level: 1 }, 30, 100), DECK_Y);
  const ramp = { level: 1, to: 0 } as const;
  assert.equal(riseAt(ramp, 0, 40), DECK_Y);
  assert.equal(riseAt(ramp, 40, 40), 0);
  assert.ok(Math.abs(riseAt(ramp, 20, 40) - DECK_Y / 2) < 1e-9, 'half way down at the middle');
  // A long ramp is level until its last stretch
  assert.equal(riseAt(ramp, 100, 300), DECK_Y);
  assert.equal(riseAt(ramp, 300 - RAMP_RUN, 300), DECK_Y);
  assert.ok(riseAt(ramp, 300 - RAMP_RUN / 2, 300) < DECK_Y);
  let last = Infinity;
  for (let d = 0; d <= 40; d += 1) {
    const r = riseAt(ramp, d, 40);
    assert.ok(r <= last);
    last = r;
  }
});

test('every kind has a cross-section, pavements only where people walk beside cars', () => {
  for (const k of STREET_KINDS) {
    assert.ok(spanOf(k) >= STREET_WIDTH[k]);
    assert.ok(PROFILE[k].walk >= 0);
  }
  assert.equal(PROFILE.motorway.walk, 0);
  assert.ok(PROFILE.avenue.walk > PROFILE.street.walk && PROFILE.street.walk > PROFILE.lane.walk);
});

test('Port Meridian: the sky roads stay up, the tunnel comes up at the ring, no ramp is too steep', () => {
  assert.ok(line('ring-deck').rise.every((r) => r === DECK_Y));
  assert.ok(line('loop-deck').rise.every((r) => r === DECK_Y));
  assert.ok(line('channel').rise.every((r) => r === -SUNK_Y));
  const tunnel = line('tunnel');
  assert.equal(tunnel.rise[0], -SUNK_Y);
  assert.equal(tunnel.rise[tunnel.rise.length - 1], 0);
  const ramps = roads.lines.filter((l) => l.street.to !== undefined);
  assert.ok(ramps.length >= 16);
  for (const r of ramps) {
    assert.ok(steepest(r) < 0.42, `${r.street.id} climbs ${steepest(r).toFixed(2)}`);
    assert.ok(r.length > 24, `${r.street.id} is long enough to be a ramp`);
  }
  for (const l of roads.lines) if (l.street.to === undefined) assert.equal(steepest(l), 0);
});

test('two ways off the ring for every district its deck passes, and both ends of each land on a road', () => {
  const exits = roads.lines.filter((l) => l.street.id.startsWith('exit-'));
  assert.equal(exits.length, 8);
  const ring = line('ring-deck');
  for (const e of exits) {
    const top = nearestAlong(ring, e.pts[0][0], e.pts[0][1]);
    assert.ok(top.off < 3, `${e.street.id} leaves the ring`);
    const foot = roads.at(...e.pts[e.pts.length - 1]).filter((s) => s.id !== e.street.id && Math.abs(s.rise) < 0.5);
    assert.ok(foot.length > 0, `${e.street.id} lands on a street`);
  }
});

test('junctions: where streets meet at the same height, never under a sky road', () => {
  assert.ok(roads.junctions.length > 200, `a dense city has many junctions (${roads.junctions.length})`);
  const id = (i: number) => roads.lines[i].street.id;
  // The spine crosses the loop on the deck, twice
  assert.equal(roads.junctions.filter((j) => [id(j.a), id(j.b)].sort().join() === 'loop-deck,spine').length, 2);
  // The spine passes over The Spires' avenues without meeting them
  assert.ok(!roads.junctions.some((j) => [id(j.a), id(j.b)].includes('spine') && [id(j.a), id(j.b)].some((s) => s.startsWith('spires-'))));
  // The channel meets only what comes down into it
  for (const j of roads.junctions) if ([id(j.a), id(j.b)].includes('channel')) assert.ok(Math.abs(j.rise + SUNK_Y) < 1.3, `${id(j.a)} / ${id(j.b)}`);
  // Every ramp joins a road at each end
  for (const l of roads.lines)
    if (l.street.to !== undefined) {
      const i = roads.lines.indexOf(l);
      assert.ok(roads.meets[i].some((d) => d < 6), `${l.street.id} joins at its head`);
      assert.ok(roads.meets[i].some((d) => d > l.length - 6), `${l.street.id} joins at its foot`);
    }
  // Two crossing streets on a flat map
  const flat = cleanMap({ id: 'x', streets: [{ pts: [[-50, 0], [50, 0]] }, { pts: [[0, -50], [0, 50]] }, { level: 1, pts: [[-50, 20], [50, 20]] }] })!;
  const js = junctionsOf(flat.streets.map(roadLine));
  assert.equal(js.length, 1);
  assert.deepEqual(js[0].at.map(Math.round), [0, 0]);
});

test('lane markings stop round a junction; dashes fit their run', () => {
  assert.deepEqual(markRuns(100, []), [[0, 100]]);
  assert.deepEqual(markRuns(100, [50]), [[0, 50 - JUNCTION_CLEAR], [50 + JUNCTION_CLEAR, 100]]);
  assert.deepEqual(markRuns(100, [0, 100]), [[JUNCTION_CLEAR, 100 - JUNCTION_CLEAR]]);
  assert.deepEqual(markRuns(100, [48, 52]), [[0, 48 - JUNCTION_CLEAR], [52 + JUNCTION_CLEAR, 100]]);
  assert.deepEqual(markRuns(10, [5]), []);
  const ds = dashesOf([0, 40]);
  assert.ok(ds.length >= 4);
  for (const [a, b] of ds) assert.ok(a >= 0 && b <= 40 && Math.abs(b - a - DASH.on) < 1e-9);
  // No street's markings run through one of its junctions
  roads.lines.forEach((l, i) => {
    for (const [a, b] of roads.marks[i]) for (const d of roads.meets[i]) assert.ok(d <= a || d >= b, `${l.street.id} at ${d}`);
  });
  assert.equal(roads.marks[roads.lines.indexOf(line('channel'))].length, 0);
});

test('the road under a point: every level at once, the highest first', () => {
  // On the ring's deck over the harbour's mouth: the deck alone
  const mouth = roads.at(283, 0).filter((s) => s.kind === 'motorway');
  assert.equal(mouth.length, 1);
  assert.equal(mouth[0].rise, DECK_Y);
  assert.equal(mouth[0].y, groundAt(map, 283, 0) + DECK_Y);
  // Where the spine runs over the street beneath it
  const p = pointAt(line('under-spine'), 60).p;
  const stack = roads.at(p[0], p[1] + 5);
  const spine = stack.find((s) => s.id === 'spine');
  const under = roads.at(...p).find((s) => s.id === 'under-spine')!;
  assert.equal(under.rise, 0);
  assert.ok(!under.walk);
  if (spine) assert.ok(stack[0].y >= spine.y);
  // Off every road
  assert.deepEqual(roads.at(430, 430), []);
  // A pavement is a kerb up
  const av = line('spires-south');
  const mid = pointAt(av, av.length / 2);
  const side = roads.at(mid.p[0] - mid.dir[1] * (STREET_WIDTH.avenue / 2 + 0.6), mid.p[1] + mid.dir[0] * (STREET_WIDTH.avenue / 2 + 0.6)).find((s) => s.id === 'spires-south')!;
  assert.ok(side.walk);
  assert.equal(side.y, groundAt(map, mid.p[0], mid.p[1]) + KERB_H);
  // Half way down a ramp is half way between the levels, give or take its ease
  const ramp = line('exit-yard-south');
  const half = pointAt(ramp, ramp.length - RAMP_RUN / 2);
  assert.ok(Math.abs(half.rise - DECK_Y / 2) < 0.2);
});

// A map city's roads as they're driven (maproads.ts, docs/meridian-plan.md Phase 2): a street's height along it
// (its level, a ramp's eased change), junctions only where streets meet at the same height, markings clear of them,
// and the road under a point on every level; held on Port Meridian's own map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK_Y, RAMP_RUN, STREET_KINDS, STREET_WIDTH, SUNK_Y, cleanMap, groundAt } from '../src/scripts/city3d/citymap';
import { DASH, JUNCTION_CLEAR, KERB_H, PROFILE, RAIL_OVER, dashesOf, junctionsOf, levelY, markRuns, pointAt, riseAt, roadLine, roadsOf, spanOf, steepest } from '../src/scripts/city3d/maproads';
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

test('Port Meridian: the sky roads stay up, the motorway comes down to the ground, no ramp is too steep', () => {
  assert.ok(line('ring-east').rise.every((r) => r === DECK_Y));
  assert.ok(line('skyway').rise.every((r) => r === DECK_Y));
  assert.ok(line('channel').rise.every((r) => r === -SUNK_Y));
  for (const id of ['ring-north', 'ring-south']) {
    assert.equal(line(id).rise[0], DECK_Y);
    assert.equal(line(id).rise.at(-1), 0);
  }
  const ramps = roads.lines.filter((l) => l.street.to !== undefined);
  // (the motorway's two ways down, until the slip roads are built: R3)
  assert.ok(ramps.length >= 2);
  for (const r of ramps) {
    assert.ok(steepest(r) < 0.42, `${r.street.id} climbs ${steepest(r).toFixed(2)}`);
    assert.ok(r.length > 24, `${r.street.id} is long enough to be a ramp`);
  }
  for (const l of roads.lines) if (l.street.to === undefined && l.street.kind !== 'rail') assert.equal(steepest(l), 0);
  // The railway rides over the sky roads
  assert.ok(line('north-line').rise.every((r) => r === DECK_Y + RAIL_OVER));
});

test('junctions: where streets meet at the same height, never under a sky road or the railway', () => {
  assert.ok(roads.junctions.length > 100, `a city has many junctions (${roads.junctions.length})`);
  const id = (i: number) => roads.lines[i].street.id;
  const pair = (j: { a: number; b: number }) => [id(j.a), id(j.b)];
  // The sky road meets the motorway's deck at each end, and nothing on the ground
  const sky = roads.junctions.filter((j) => pair(j).includes('skyway'));
  assert.ok(sky.length >= 2);
  assert.ok(sky.every((j) => pair(j).every((s) => s === 'skyway' || s.startsWith('ring-'))));
  // The railways meet nothing
  assert.ok(!roads.junctions.some((j) => pair(j).some((s) => s.endsWith('-line'))));
  // Ground streets bridge the channel: it meets nothing either, until its ramps are built
  assert.ok(!roads.junctions.some((j) => pair(j).includes('channel')));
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
  // On the motorway's deck over the harbour's mouth: the deck alone
  const mouth = roads.at(283, 0).filter((s) => s.kind === 'motorway');
  assert.equal(mouth.length, 1);
  assert.equal(mouth[0].rise, DECK_Y);
  assert.equal(mouth[0].y, groundAt(map, 283, 0) + DECK_Y);
  // Where the sky road passes over a street: both, the sky road first; the railway over them is never one
  const sky = line('skyway');
  let stacked = 0;
  for (let d = 0; d < sky.length; d += 3) {
    const p = pointAt(sky, d).p;
    const under = roads.at(p[0], p[1]);
    assert.ok(under.every((s) => s.kind !== 'rail'));
    // (where it joins the motorway, the two are level: that's a junction, not a stack)
    if (under.length > 1 && under.every((s) => !s.id.startsWith('ring-'))) {
      assert.equal(under[0].id, 'skyway');
      assert.ok(under[1].y < under[0].y - 5);
      stacked++;
    }
  }
  assert.ok(stacked > 10, 'the sky road passes over many streets');
  // Off every road
  assert.deepEqual(roads.at(430, 430), []);
  // A pavement is a kerb up
  const av = line('cross-road-1') ?? line('cross-road');
  const mid = pointAt(av, av.length / 2);
  const [px, pz] = [mid.p[0] - mid.dir[1] * (STREET_WIDTH.avenue / 2 + 0.6), mid.p[1] + mid.dir[0] * (STREET_WIDTH.avenue / 2 + 0.6)];
  const side = roads.at(px, pz).find((s) => s.id === av.street.id)!;
  assert.ok(side.walk);
  // (the land's own height where the pavement is: the road may be on a hillside)
  assert.equal(side.y, groundAt(map, px, pz) + KERB_H);
  // Half way down a ramp is half way between the levels, give or take its ease
  const ramp = line('ring-south');
  const half = pointAt(ramp, ramp.length - RAMP_RUN / 2);
  assert.ok(Math.abs(half.rise - DECK_Y / 2) < 0.2);
});

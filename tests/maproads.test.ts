// A map city's roads as they're driven (maproads.ts, docs/meridian-plan.md Phase 2): a street's height along it
// (its level, a ramp's eased change), junctions only where streets meet at the same height, markings clear of them,
// and the road under a point on every level; held on Port Meridian's own map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK_Y, RAMP_FLAT, RAMP_RUN, STREET_KINDS, STREET_WIDTH, SUNK_Y, cleanMap, groundAt } from '../src/scripts/city3d/citymap';
import { CORNER_R, DASH, FLARE, JUNCTION_CLEAR, KERB_H, PROFILE, RAIL_OVER, STOP_BACK, halfAt, junctionKit, lampsOf, laneLines, lanesEachWay, nearestAlong, dashesOf, junctionsOf, levelY, markRuns, pointAt, riseAt, roadLine, roadsOf, spanOf, steepest } from '../src/scripts/city3d/maproads';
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
  // (level over its last stretch, where it lies in the road it joins; half way down at the middle of the rest)
  assert.equal(riseAt(ramp, 40 - RAMP_FLAT, 40), 0);
  assert.equal(riseAt(ramp, 40 - RAMP_FLAT / 2, 40), 0);
  assert.ok(Math.abs(riseAt(ramp, (40 - RAMP_FLAT) / 2, 40) - DECK_Y / 2) < 1e-9, 'half way down at the middle');
  // A long ramp is level until its last stretch
  assert.equal(riseAt(ramp, 100, 300), DECK_Y);
  assert.equal(riseAt(ramp, 300 - RAMP_RUN - RAMP_FLAT, 300), DECK_Y);
  assert.ok(riseAt(ramp, 300 - RAMP_FLAT - RAMP_RUN / 2, 300) < DECK_Y);
  assert.equal(riseAt(ramp, 300 - RAMP_FLAT, 300), 0);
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
  // (the motorway's two ways down, the slip roads, the two ways into the channel)
  assert.ok(ramps.length >= 12);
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
  // The sky road meets the motorway's deck at each end and its own slip roads, and nothing on the ground
  const sky = roads.junctions.filter((j) => pair(j).includes('skyway'));
  assert.ok(sky.length >= 2);
  assert.ok(sky.every((j) => pair(j).every((s) => s === 'skyway' || s.startsWith('ring-') || s.startsWith('sky-off-'))));
  assert.ok(sky.every((j) => j.rise === DECK_Y), 'all of them up on the deck');
  // The railways meet nothing
  assert.ok(!roads.junctions.some((j) => pair(j).some((s) => s.endsWith('-line'))));
  // Ground streets bridge the channel: it meets nothing but its own two ways in, on its floor
  const wet = roads.junctions.filter((j) => pair(j).includes('channel'));
  assert.equal(wet.length, 2);
  assert.ok(wet.every((j) => pair(j).some((s) => s.startsWith('channel-in-')) && Math.abs(j.rise + SUNK_Y) < 0.01));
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
    // (where it joins the motorway, or a slip road leaves it, the two are level: that's a junction, not a stack)
    if (under.length > 1 && under.every((s) => !s.id.startsWith('ring-') && !s.id.startsWith('sky-off-'))) {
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
  const run = Math.min(RAMP_RUN, ramp.length - RAMP_FLAT);
  const half = pointAt(ramp, ramp.length - RAMP_FLAT - run / 2);
  assert.ok(Math.abs(half.rise - DECK_Y / 2) < 0.2);
});

test('lanes: by the road\'s kind, drive on the right; a line parts the two ways', () => {
  assert.equal(lanesEachWay('motorway'), 3);
  assert.equal(lanesEachWay('avenue'), 2);
  assert.equal(lanesEachWay('street'), 1);
  for (const kind of ['motorway', 'avenue', 'street'] as const) {
    const lines = laneLines(kind);
    const half = STREET_WIDTH[kind] / 2;
    assert.equal(lines.filter((l) => l.centre).length, 1, `${kind} has one line between the two ways`);
    assert.equal(lines.find((l) => l.centre)!.off, 0);
    // A dashed line between each pair of lanes going the same way
    assert.equal(lines.filter((l) => !l.solid && !l.centre).length, (lanesEachWay(kind) - 1) * 2);
    for (const l of lines) assert.ok(Math.abs(l.off) < half, 'on the carriageway');
    // The same on both sides
    for (const l of lines) assert.ok(lines.some((o) => Math.abs(o.off + l.off) < 1e-9 && o.solid === l.solid));
    // Every lane is wide enough for a car (the Shrike is about a tile wide)
    const edges = [...new Set([-half, half, ...lines.map((l) => l.off)])].sort((a, b) => a - b);
    for (let i = 1; i < edges.length; i++) if (edges[i] - edges[i - 1] > 0.5) assert.ok(edges[i] - edges[i - 1] >= 1.4, `${kind}: a lane ${(edges[i] - edges[i - 1]).toFixed(2)} wide`);
  }
  assert.ok(laneLines('motorway').some((l) => l.solid && !l.centre), 'a motorway has edge lines');
  // A slip road is one lane between two edge lines
  assert.deepEqual(laneLines('slip').map((l) => [l.solid, l.centre]), [[true, false], [true, false]]);
  assert.ok(laneLines('slip')[1].off - laneLines('slip')[0].off >= 2.4);
  assert.deepEqual(laneLines('lane'), []);
  assert.deepEqual(laneLines('path'), []);
});

test('a T-junction: the stem gives way, and the kerb is rounded each side of it', () => {
  const flat = cleanMap({ id: 't', size: [300, 300], streets: [{ id: 'through', pts: [[-80, 0], [80, 0]] }, { id: 'stem', pts: [[0, 0], [0, 60]] }] })!;
  const r = roadsOf(flat);
  const kit = junctionKit(r);
  const w = STREET_WIDTH.street;
  assert.equal(kit.corners.length, 2);
  for (const c of kit.corners) {
    // Where the two kerbs would meet: half a road out from each middle, on the stem's side
    assert.ok(Math.abs(Math.abs(c.c[0]) - w / 2) < 1e-6 && Math.abs(c.c[1] - w / 2) < 1e-6);
    // The round touches each kerb a radius from the corner, and its middle is a radius from both
    assert.ok(Math.abs(Math.hypot(c.ta[0] - c.c[0], c.ta[1] - c.c[1]) - CORNER_R) < 1e-6);
    assert.ok(Math.abs(Math.hypot(c.tb[0] - c.c[0], c.tb[1] - c.c[1]) - CORNER_R) < 1e-6);
    assert.ok(Math.abs(Math.hypot(c.ta[0] - c.o[0], c.ta[1] - c.o[1]) - CORNER_R) < 1e-6);
    assert.ok(Math.abs(Math.hypot(c.tb[0] - c.o[0], c.tb[1] - c.o[1]) - CORNER_R) < 1e-6);
    // Its middle is out in the block, never on either carriageway
    assert.ok(c.o[1] > w / 2 && Math.abs(c.o[0]) > w / 2);
  }
  assert.equal(new Set(kit.corners.map((c) => Math.sign(c.c[0]))).size, 2, 'one each side of the stem');
  // One stop line, on the stem, back from the through road's kerb, facing the traffic coming up to it
  assert.equal(kit.stops.length, 1);
  const stop = kit.stops[0];
  assert.equal(r.lines[stop.line].street.id, 'stem');
  assert.ok(Math.abs(stop.d - (w / 2 + STOP_BACK)) < 1e-6);
  assert.equal(stop.way, -1, 'the stem is drawn away from the junction: its traffic comes the other way');
});

test('a crossing: four rounded corners; the narrower road gives way, both when they\'re alike', () => {
  const cross = (a: string, b: string) => junctionKit(roadsOf(cleanMap({ id: 'x', size: [300, 300], streets: [{ id: 'a', kind: a, pts: [[-80, 0], [80, 0]] }, { id: 'b', kind: b, pts: [[0, -80], [0, 80]] }] })!));
  const alike = cross('street', 'street');
  assert.equal(alike.corners.length, 4);
  assert.equal(new Set(alike.corners.map((c) => `${Math.sign(c.c[0])},${Math.sign(c.c[1])}`)).size, 4, 'one in each quarter');
  assert.equal(alike.stops.length, 4, 'a stop line on every arm');
  const minor = cross('avenue', 'street');
  assert.equal(minor.corners.length, 4);
  assert.equal(minor.stops.length, 2, 'only the street gives way');
  // A lane has too little pavement for... it has some: corners; a path has none: no corners, and nothing stops
  assert.equal(cross('street', 'path').corners.length, 0);
  // Two roads end to end are one road carrying on
  const on = junctionKit(roadsOf(cleanMap({ id: 'o', size: [300, 300], streets: [{ pts: [[-80, 0], [0, 0]] }, { pts: [[0, 0], [80, 0]] }] })!));
  assert.deepEqual(on, { corners: [], stops: [], signals: [], bends: [] });
  // A sky road over a street is no junction at all
  const over = junctionKit(roadsOf(cleanMap({ id: 'v', size: [300, 300], streets: [{ level: 1, pts: [[-80, 0], [80, 0]] }, { pts: [[0, -80], [0, 80]] }] })!));
  assert.deepEqual(over, { corners: [], stops: [], signals: [], bends: [] });
});

test('Port Meridian: every junction has its corners and stop lines, none on a roundabout\'s ring', () => {
  const kit = junctionKit(roads);
  assert.ok(kit.corners.length > 500, `${kit.corners.length} corners`);
  assert.ok(kit.stops.length > 250, `${kit.stops.length} stop lines`);
  for (const c of kit.corners) {
    assert.ok(Number.isFinite(c.o[0]) && Number.isFinite(c.o[1]));
    // A corner's round never reaches onto either road's carriageway
    for (const i of c.lines) {
      const l = roads.lines[i];
      assert.ok(nearestAlong(l, c.o[0], c.o[1]).off > STREET_WIDTH[l.street.kind] / 2 + c.r * 0.55, `a corner of ${l.street.id} keeps off its road`);
    }
  }
  // A roundabout's own ring never stops: the roads that join it do
  const loops = new Set(['circus', 'south-circus', 'lantern-circus']);
  assert.ok(kit.stops.every((s) => !loops.has(roads.lines[s.line].street.id)));
  for (const id of loops) {
    const i = roads.lines.findIndex((l) => l.street.id === id);
    assert.ok(roads.junctions.filter((j) => j.a === i || j.b === i).length >= 3, `${id} has roads joining it`);
  }
  // Every stop line is on its road, clear of both its ends
  for (const s of kit.stops) assert.ok(s.d > 1 && s.d < roads.lines[s.line].length - 1);
});

test('a slip road: wider than a street, its mouth flaring out in a curve from the edge of the road it joins', () => {
  const map = cleanMap({ id: 'slip', size: [400, 400], streets: [{ kind: 'avenue', pts: [[-100, 60], [100, 60]] }, { kind: 'slip', pts: [[0, -60], [0, 60]] }] })!;
  const net = roadsOf(map);
  const slip = net.lines[1];
  const base = STREET_WIDTH.slip / 2;
  assert.ok(STREET_WIDTH.slip > STREET_WIDTH.street);
  // Its mouth is where it reaches the avenue's kerb, not the avenue's middle
  assert.ok(slip.mouth);
  assert.ok(Math.abs(slip.length - slip.mouth.to - STREET_WIDTH.avenue / 2) < 0.6, `the mouth is at the kerb (${(slip.length - slip.mouth.to).toFixed(1)} from the end)`);
  assert.deepEqual(slip.mouth.end, [1, 1], 'square to the avenue: both sides flare alike');
  // Its own width along its middle; wider and wider towards the mouth, faster as it nears it; widest at the kerb
  assert.equal(halfAt(slip, slip.length / 2), base);
  const [a, b, c] = [0.75, 0.5, 0.25].map((f) => halfAt(slip, slip.mouth!.to - FLARE.run * f));
  assert.ok(a < b && b < c && c - b > b - a, 'it curves outwards');
  assert.ok(Math.abs(halfAt(slip, slip.mouth.to) - (base + FLARE.out)) < 1e-9);
  // Inside the avenue it draws back to its own width: nothing of it sticks out of the avenue's far side
  assert.equal(halfAt(slip, slip.length), base);
  assert.equal(halfAt(net.lines[0], 3), STREET_WIDTH.avenue / 2, 'no other road flares');
  // The mouth is road to drive on: well out to the side of the slip's line by the avenue's kerb, and not further up
  const on = (x: number, z: number) => net.at(x, z).some((s) => s.kind === 'slip' && !s.walk);
  assert.ok(on(8, 55) && on(-8, 55));
  assert.ok(!on(8, 20));
  assert.ok(on(2, 20));
  assert.ok(!net.at(0, 60 + STREET_WIDTH.avenue / 2 + 1).some((s) => s.kind === 'slip'));
  // The avenue's pavement is cut right across the mouth
  assert.ok(net.at(8, 60 - STREET_WIDTH.avenue / 2 - 0.5).every((s) => !s.walk));
  // Its edge lines stop at the mouth: none is painted across the avenue
  assert.ok(net.marks[1].every(([, to]) => to <= slip.mouth!.to - 1 + 1e-9));
});

test('a slip road that leaves at a slant: the mouth fills the inside of the bend, and nothing pokes out behind', () => {
  // A deck running east; a slip peeling off to the south-east at about 35 degrees
  const map = cleanMap({ id: 'peel', size: [600, 600], streets: [{ kind: 'motorway', level: 1, pts: [[-200, 0], [200, 0]] }, { kind: 'slip', level: 1, to: 0, pts: [[0, 0], [82, 57], [160, 112]] }, { kind: 'avenue', pts: [[160, 0], [160, 200]] }] })!;
  const net = roadsOf(map);
  const slip = net.lines[1];
  const m = slip.mouth!;
  // (going along it, its left is the side towards the deck's far end, the inside of the bend; its right the side behind)
  const [right, left] = m.start;
  assert.ok(left === 1 && right < 0.1, `the inside of the bend flares, the side behind hardly at all (${right.toFixed(2)}, ${left.toFixed(2)})`);
  assert.ok(m.from > STREET_WIDTH.motorway / 2, 'at a slant it takes longer to clear the deck');
  // No point of its carriageway lies outside the deck behind where its middle leaves the deck
  const leave = pointAt(slip, m.from).p;
  for (let d = 0; d <= m.from + 12; d += 0.5) {
    const p = pointAt(slip, d);
    for (const side of [1, -1] as const) {
      const h = halfAt(slip, d, side);
      const [x, z] = [p.p[0] - p.dir[1] * side * h, p.p[1] + p.dir[0] * side * h];
      const outside = Math.abs(z) > STREET_WIDTH.motorway / 2 + 0.2;
      assert.ok(!(outside && x < leave[0] - 5.5), `the mouth's edge at ${x.toFixed(1)}, ${z.toFixed(1)} is behind where it leaves`);
      assert.ok(!(outside && z < 0), 'and never out of the deck\'s far side');
    }
  }
});

test('stop lines stand further back where roads meet at a slant, so two crossings never overlap', () => {
  const at = (deg: number) => {
    const r = (deg * Math.PI) / 180;
    const map = cleanMap({ id: 'x', size: [400, 400], streets: [{ kind: 'avenue', pts: [[-100, 0], [100, 0]] }, { kind: 'avenue', pts: [[-100 * Math.cos(r), -100 * Math.sin(r)], [100 * Math.cos(r), 100 * Math.sin(r)]] }] })!;
    const net = roadsOf(map);
    const kit = junctionKit(net);
    const d = kit.stops.filter((s) => s.line === 0).map((s) => Math.abs(s.d - 100));
    return Math.min(...d);
  };
  const [square, slanted] = [at(90), at(55)];
  assert.ok(Math.abs(square - (STREET_WIDTH.avenue / 2 + STOP_BACK)) < 0.3, `square: a kerb's width back (${square.toFixed(1)})`);
  assert.ok(slanted > square + 2, `at a slant, further back (${slanted.toFixed(1)})`);
  // At the slanted one, the far corner of the stop line's road is still clear of the other road's carriageway
  const r = (55 * Math.PI) / 180;
  const edge = slanted * Math.sin(r) - (STREET_WIDTH.avenue / 2) * Math.cos(r);
  assert.ok(edge >= STREET_WIDTH.avenue / 2 + STOP_BACK * 0.5, `the line's far end is ${edge.toFixed(1)} from the other road's middle`);
});

test('two roads end to end at a bend: the outside of the bend is filled, a straight join is left alone', () => {
  const kitOf = (end: [number, number]) => junctionKit(roadsOf(cleanMap({ id: 'x', size: [400, 400], streets: [{ kind: 'avenue', pts: [[-100, 0], [0, 0]] }, { kind: 'avenue', pts: [[0, 0], end] }] })!));
  assert.equal(kitOf([100, 0]).bends.length, 0);
  const bent = kitOf([80, 60]).bends;
  assert.equal(bent.length, 1, 'one side is the outside');
  // (the road turns towards +z: the outside is the -z side)
  assert.ok(bent[0].from[1] < 0 && bent[0].to[1] < 0);
  assert.equal(bent[0].half, STREET_WIDTH.avenue / 2);
  assert.equal(bent[0].walk, PROFILE.avenue.walk);
});

test('no street lamp stands in another road', () => {
  const map = portMeridian();
  const net = roadsOf(map);
  // (a motorway's lamps stand at its own edge, a hand in from its barrier: nothing stands further in than that)
  for (const l of lampsOf(net)) assert.ok(net.at(l.x, l.z).every((s) => s.walk || s.off > s.half - 0.5 || Math.abs(s.y - l.y) > 1.5), `a lamp at ${l.x.toFixed(0)}, ${l.z.toFixed(0)} is in a carriageway`);
});

test('where three roads end at one point no bend is filled across the third; a footpath has no stop line', () => {
  const map = cleanMap({ id: 'x', size: [400, 400], streets: [{ kind: 'avenue', pts: [[-100, 0], [0, 0]] }, { kind: 'avenue', pts: [[0, 0], [80, 60]] }, { kind: 'avenue', pts: [[0, 0], [80, -60]] }, { kind: 'path', pts: [[-50, 0], [-50, 60]] }] })!;
  const kit = junctionKit(roadsOf(map));
  // (each pair of the three is end to end at a bend, and the outside of each bend is the third road's own mouth)
  assert.equal(kit.bends.length, 0);
  assert.ok(kit.stops.every((s) => s.line !== 3), 'nothing stops on a footpath');
});

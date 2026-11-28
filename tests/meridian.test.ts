// Port Meridian's map (maps/port-meridian.ts, docs/meridian-plan.md): the road plan as redone (R1), rings and spokes
// from Meridian Spire. The file is sound as written, the Spire stands in the middle of the Circus, six spokes run
// out, the rings go round, roads join the roundabouts rather than cross them, the junctions are spaced, the network
// is one, nothing is a dead end; the river, the railway and the parks keep to their places; and the map file's own
// rules (citymap.ts): the third level, a channel's cut, districts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANK, DISTRICT_KINDS, STREET_WIDTH, SUNK_Y, cleanMap, curveOf, districtAt, groundAt, groundOf, inMap, inPoly, inWater, lengthOf, shoreOf, type CityMap, type Pt } from '../src/scripts/city3d/citymap';
import { CENTRE, CIRCUS_R, HUBS, HUB_R, PORT_MERIDIAN, RINGS, SPOKES, portMeridian } from '../src/scripts/city3d/maps/port-meridian';
import { cityAsked, cityOf, destinations } from '../src/scripts/city3d/cities';
import { nearestOn } from '../src/scripts/city3d/mapedit';
import { roadsOf } from '../src/scripts/city3d/maproads';
import { SPIRE } from '../src/scripts/city3d/maplandmarks';

const map: CityMap = portMeridian();
const curves = map.streets.map((s) => curveOf(s.pts));
const at = (id: string) => map.streets.find((s) => s.id === id)!;
const some = (prefix: string) => map.streets.filter((s) => s.id.startsWith(prefix));
const fromCentre = (p: Pt) => Math.hypot(p[0] - CENTRE[0], p[1] - CENTRE[1]);
/** How near two streets come */
const gap = (a: Pt[], b: Pt[]) => Math.min(...a.map((p) => nearestOn(b, p).d), ...b.map((p) => nearestOn(a, p).d));
const closed = (pts: Pt[]) => pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
/** Roads to drive: everything but the railway */
const roadsOnly = map.streets.map((s, i) => [s, i] as const).filter(([s]) => s.kind !== 'rail');

test('the file is sound as written: a clean reads it back the same', () => {
  assert.equal(map.id, PORT_MERIDIAN);
  assert.equal(map.name, 'Port Meridian');
  assert.deepEqual(map.size, [900, 900]);
  assert.equal(map.sky, 'night');
  assert.deepEqual(cleanMap(JSON.parse(JSON.stringify(map))), map);
  assert.equal(new Set(map.streets.map((s) => s.id)).size, map.streets.length);
  // Every id is the one written, none made up for a missing or a doubled one
  for (const s of map.streets) assert.ok(!/^street-\d+$/.test(s.id), s.id);
  for (const s of map.streets) for (const p of s.pts) assert.ok(inMap(map, p, 50) || s.kind === 'channel', `${s.id} stays well inside the wall`);
  assert.ok(map.streets.length >= 90 && map.streets.length <= 600, `${map.streets.length} streets`);
  // The same map every time
  assert.deepEqual(portMeridian(), map);
});

test('it is a test city for now: reached by the address, never a flight', () => {
  assert.equal(cityAsked(`?city=${PORT_MERIDIAN}`)!.id, PORT_MERIDIAN);
  assert.equal(cityOf(PORT_MERIDIAN)!.test, true);
  assert.ok(!destinations().some((c) => c.id === PORT_MERIDIAN));
});

test('Meridian Spire stands in the middle of the Circus, and the plan is laid out from it', () => {
  const spire = map.places.find((p) => p.id === 'meridian-spire')!;
  assert.deepEqual(spire.at, CENTRE);
  assert.equal(CIRCUS_R, SPIRE.loop, 'the Circus is the Spire\'s own roundabout');
  const circus = at('circus');
  assert.equal(circus.kind, 'avenue');
  assert.ok(closed(circus.pts));
  for (const p of curveOf(circus.pts)) assert.ok(Math.abs(fromCentre(p) - CIRCUS_R) < 1, 'round');
  // Six spokes, each starting on the Circus and running out
  assert.equal(SPOKES.length, 6);
  for (let i = 1; i <= 6; i++) {
    const first = at(`spoke-${i}-1`);
    assert.equal(first.kind, 'avenue');
    assert.ok(Math.abs(fromCentre(first.pts[0]) - CIRCUS_R) < 0.6, `spoke ${i} starts on the Circus`);
    const pieces = some(`spoke-${i}-`);
    const far = Math.max(...pieces.flatMap((s) => s.pts.map(fromCentre)));
    assert.ok(far > 240, `spoke ${i} runs out past the fourth ring (${far.toFixed(0)})`);
    // It runs outward all the way: never back towards the centre
    for (const s of pieces) for (let k = 1; k < s.pts.length; k++) assert.ok(fromCentre(s.pts[k]) > fromCentre(s.pts[k - 1]) - 0.5, `${s.id} runs outward`);
  }
  // A spoke is a long curve, never a ruled line: it swings off its own straight line somewhere
  const pts = some('spoke-4-').flatMap((s) => s.pts);
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const off = Math.max(...pts.map((p) => Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1])));
  assert.ok(off > 6, `it bends (${off.toFixed(1)})`);
});

test('the rings go round the centre, each further out, avenues and streets in turn', () => {
  RINGS.forEach((r, k) => {
    const pieces = some(`ring-${k + 1}`).filter((s) => /^ring-\d+(-\d+)?$/.test(s.id));
    assert.ok(pieces.length > 0, `ring ${k + 1}`);
    for (const s of pieces) {
      assert.equal(s.kind, k % 2 ? 'avenue' : 'street');
      for (const p of s.pts) assert.ok(Math.abs(fromCentre(p) - r) < r * 0.05 + 1, `${s.id} keeps its radius`);
    }
    // All the way round: its pieces cover every bearing but the hubs' own gaps
    const seen = new Set(pieces.flatMap((s) => curveOf(s.pts).map((p) => Math.floor(((Math.atan2(p[1] - CENTRE[1], p[0] - CENTRE[0]) + Math.PI) / (Math.PI * 2)) * 36))));
    assert.ok(seen.size >= 33, `ring ${k + 1} goes all the way round (${seen.size} of 36)`);
  });
  for (let k = 1; k < RINGS.length; k++) assert.ok(RINGS[k] - RINGS[k - 1] >= 40, 'room for a block between rings');
  assert.ok(RINGS[0] - CIRCUS_R >= 30);
});

test('the hubs: roundabouts where spokes cross rings, and roads join them rather than cross them', () => {
  assert.ok(HUBS.length >= 4 && HUBS.length <= 6, 'a few big ones');
  const hubs = some('hub-');
  assert.equal(hubs.length, HUBS.length);
  const centres = hubs.map((h) => {
    assert.ok(closed(h.pts));
    const c: Pt = [h.pts.slice(0, -1).reduce((a, p) => a + p[0], 0) / (h.pts.length - 1), h.pts.slice(0, -1).reduce((a, p) => a + p[1], 0) / (h.pts.length - 1)];
    return c;
  });
  // No two roundabouts crowd each other, and none crowds the Circus
  for (let i = 0; i < centres.length; i++) {
    assert.ok(fromCentre(centres[i]) > CIRCUS_R + HUB_R + 40);
    for (let j = i + 1; j < centres.length; j++) assert.ok(Math.hypot(centres[i][0] - centres[j][0], centres[i][1] - centres[j][1]) > 100);
  }
  // Nothing but the roundabout itself runs inside one: every other ground street stops at its circle
  map.streets.forEach((s, n) => {
    if (s.level !== 0 || s.to !== undefined || s.id.startsWith('hub-') || s.kind === 'channel') return;
    for (const c of centres) for (const p of curves[n]) assert.ok(Math.hypot(p[0] - c[0], p[1] - c[1]) > HUB_R - 1.2, `${s.id} keeps out of a hub's middle`);
  });
  for (const p of curves.flatMap((c, n) => (map.streets[n].id === 'circus' || map.streets[n].level !== 0 || map.streets[n].kind === 'rail' ? [] : c))) assert.ok(fromCentre(p) > CIRCUS_R - 1.2, 'nothing on the ground crosses the Circus');
  // Four roads meet at each hub: the spoke each way, the ring each way
  centres.forEach((c, i) => {
    const arms = map.streets.filter((s) => !s.id.startsWith('hub-') && [s.pts[0], s.pts[s.pts.length - 1]].some((p) => Math.abs(Math.hypot(p[0] - c[0], p[1] - c[1]) - HUB_R) < 0.8));
    assert.equal(arms.length, 4, `hub ${i + 1} has four arms`);
  });
});

test('three levels: the channel below, the streets, the sky roads; the motorway a loop round the city', () => {
  assert.equal(at('channel').level, -1);
  assert.equal(at('ring-east').level, 1);
  assert.equal(at('ring-west').level, 0);
  assert.equal(at('sky-ring').level, 1);
  assert.ok(closed(at('sky-ring').pts));
  for (const lv of [-1, 0, 1]) assert.ok(map.streets.some((s) => s.level === lv));
  // The motorway's four parts meet end to end, and its deck comes down to the ground at each end of its west half
  const loop = ['ring-east', 'ring-south', 'ring-west', 'ring-north'].map(at);
  assert.deepEqual(loop[0].pts.at(-1), loop[1].pts[0]);
  assert.deepEqual(loop[1].pts.at(-1), loop[2].pts[0]);
  assert.deepEqual(loop[2].pts.at(-1), loop[3].pts.at(-1));
  assert.deepEqual(loop[3].pts[0], loop[0].pts[0]);
  assert.equal(loop[1].to, 0);
  assert.equal(loop[3].to, 0);
  assert.ok(loop.reduce((a, s) => a + lengthOf(curveOf(s.pts)), 0) > 2600);
  // One sky ring and three sky spokes, each from the sky ring out to the motorway
  const spokes = some('sky-spoke-');
  assert.equal(spokes.length, 3);
  const ring = curveOf(at('sky-ring').pts);
  const motorway = loop.flatMap((s) => curveOf(s.pts));
  for (const s of spokes) {
    assert.ok(nearestOn(ring, s.pts[0]).d < 1.5, `${s.id} leaves the sky ring`);
    assert.ok(nearestOn(motorway, s.pts[s.pts.length - 1]).d < 1.5, `${s.id} reaches the motorway`);
  }
  // The sky ring keeps clear of every roundabout below it
  assert.ok(some('hub-').every((h) => gap(curveOf(h.pts), ring) > 4));
});

test('one road network: every road joins the rest', () => {
  const group = roadsOnly.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])));
  for (let i = 0; i < roadsOnly.length; i++)
    for (let j = i + 1; j < roadsOnly.length; j++) {
      const [[a, ai], [b, bi]] = [roadsOnly[i], roadsOnly[j]];
      if (gap(curves[ai], curves[bi]) <= (STREET_WIDTH[a.kind] + STREET_WIDTH[b.kind]) / 2 + 1) group[find(i)] = find(j);
    }
  assert.deepEqual(roadsOnly.filter((_, i) => find(i) !== find(0)).map(([s]) => s.id), []);
});

test('nowhere a dead end: each end of every road meets another road', () => {
  const dead: string[] = [];
  for (const [s, i] of roadsOnly) {
    // (the channel's two ends are its mouths: the river and the harbour; a loop's ends meet each other)
    if (s.kind === 'channel' || closed(s.pts)) continue;
    for (const end of [s.pts[0], s.pts[s.pts.length - 1]]) {
      const near = roadsOnly.some(([o, j]) => j !== i && nearestOn(curves[j], end).d <= STREET_WIDTH[o.kind] / 2 + 3);
      if (!near) dead.push(`${s.id} at ${end}`);
    }
  }
  assert.deepEqual(dead, []);
});

test('the junctions are spaced: no two on the same ground road closer than a car needs', () => {
  const roads = roadsOf(map);
  const tight: string[] = [];
  roads.lines.forEach((l, i) => {
    if (l.street.kind === 'rail' || l.street.kind === 'channel' || l.street.level !== 0 || /breakwater|^yard-|^quay-|^harbour-/.test(l.street.id)) return;
    const meets = [...roads.meets[i]].sort((a, b) => a - b);
    for (let k = 1; k < meets.length; k++) {
      const d = meets[k] - meets[k - 1];
      // (the same crossing found twice is one; anything else must be a block apart)
      if (d > 3 && d < 12) tight.push(`${l.street.id}: ${d.toFixed(1)} apart at ${meets[k].toFixed(0)}`);
    }
  });
  assert.deepEqual(tight, []);
});

test('the districts: all six characters, each named, each with a road through it', () => {
  assert.deepEqual([...new Set(map.districts.map((d) => d.kind))].sort(), [...DISTRICT_KINDS].sort());
  assert.deepEqual([...new Set(map.districts.map((d) => d.name))].sort(), ['Arrivals', 'Breakwater', 'Ironside', 'Lantern Row', 'The Burn', 'The Spires']);
  for (const d of map.districts) assert.ok(curves.some((c, i) => map.streets[i].level === 0 && c.some((p) => inPoly(d.poly, p))), `${d.id} has a street on the ground`);
  assert.equal(districtAt(map, CENTRE)!.kind, 'towers');
  assert.equal(districtAt(map, [150, 10])!.kind, 'oldtown', 'Lantern Row faces the harbour');
});

test('the arrival: on dry, level land in Arrivals, by its pad, a road beside it', () => {
  assert.equal(districtAt(map, map.spawn.at)!.kind, 'arrivals');
  assert.ok(!inWater(map, map.spawn.at));
  const pad = map.places.find((p) => p.kind === 'airport')!;
  assert.equal(districtAt(map, pad.at)!.kind, 'arrivals');
  assert.ok(Math.hypot(pad.at[0] - map.spawn.at[0], pad.at[1] - map.spawn.at[1]) < 40);
  assert.ok(groundAt(map, ...map.spawn.at) < 1, 'no hill under the arrival');
  assert.ok(nearestOn(curveOf(at('arrivals-road').pts), map.spawn.at).d < 30);
  // The pad is clear of every road
  for (const [s, i] of roadsOnly) assert.ok(nearestOn(curves[i], pad.at).d > 14 + STREET_WIDTH[s.kind] / 2, `${s.id} keeps off the pad`);
});

test('the river winds round the north between two rings, and runs out down its channel to the harbour', () => {
  const river = map.water.find((w) => w.id === 'river')!;
  const channel = curveOf(at('channel').pts);
  const sea = shoreOf(map.water.find((w) => w.kind === 'sea')!.poly);
  // The channel takes over where the river stops, and ends in the harbour
  assert.ok(nearestOn(river.poly, channel[0]).d < 12, 'the river runs into its channel');
  assert.ok(inPoly(sea, channel[channel.length - 1]) || nearestOn(sea, channel[channel.length - 1]).d < 8, 'and the channel out to the harbour');
  // Round the north it keeps between the third and fourth rings, so no ring runs along it
  for (const p of channel.filter((q) => q[0] < 150)) assert.ok(fromCentre(p) > RINGS[2] + 14 && fromCentre(p) < RINGS[3] - 14, 'the channel keeps between the rings');
  // Streets cross it (bridges), never run along in it: a ground road has a point or two over the water at most
  for (const [s] of roadsOnly) if (s.level === 0) assert.ok(s.pts.filter((p) => inWater(map, p)).length <= 2, `${s.id} runs in the water`);
  assert.ok(roadsOnly.filter(([s, i]) => s.level === 0 && curves[i].some((p) => inPoly(shoreOf(river.poly), p))).length >= 4, 'several bridges over the river');
});

test('the railway: raised, west to east past the Spire, a station at each stop', () => {
  const rail = at('railway');
  assert.equal(rail.kind, 'rail');
  assert.equal(rail.level, 1);
  assert.ok(rail.pts[0][0] < -300 && rail.pts[rail.pts.length - 1][0] > 180, 'across the city');
  const stations = map.places.filter((p) => p.kind === 'station');
  assert.equal(stations.length, 4);
  for (const s of stations) assert.ok(nearestOn(curveOf(rail.pts), s.at).d < 1, `${s.name} is on the line`);
  assert.ok(stations.some((s) => fromCentre(s.at) < 80), 'one by the Spire');
  assert.ok(nearestOn(curveOf(rail.pts), CENTRE).d > CIRCUS_R + 8, 'it passes the Circus, not through the Spire');
});

test('parks and plazas: whole blocks, clear of the roads round them', () => {
  assert.ok(map.zones.filter((z) => z.use === 'park').length >= 3);
  assert.ok(map.zones.filter((z) => z.use === 'plaza').length >= 2);
  for (const z of map.zones) {
    const mid: Pt = [z.poly.reduce((a, p) => a + p[0], 0) / z.poly.length, z.poly.reduce((a, p) => a + p[1], 0) / z.poly.length];
    assert.ok(!inWater(map, mid), `${z.id} is on land`);
    for (const [s, i] of roadsOnly) {
      if (s.level !== 0 || s.kind === 'lane') continue;
      for (const p of z.poly) assert.ok(nearestOn(curves[i], p).d > STREET_WIDTH[s.kind] / 2, `${z.id} keeps off ${s.id}`);
    }
  }
});

test('the ground: cut for a channel, its banks sloping, level streets left to bridge it', () => {
  const g = groundOf(map);
  const line = curveOf(at('channel').pts);
  const mid = line[Math.floor(line.length / 2)];
  const k = Math.floor(line.length / 2);
  // (straight out from the channel's side there)
  const run = Math.hypot(line[k + 1][0] - line[k - 1][0], line[k + 1][1] - line[k - 1][1]);
  const out: Pt = [-(line[k + 1][1] - line[k - 1][1]) / run, (line[k + 1][0] - line[k - 1][0]) / run];
  assert.ok(Math.abs(g.cut(...mid) - SUNK_Y) < 1e-9);
  assert.equal(g.ground(...mid), groundAt(map, ...mid) - SUNK_Y);
  assert.equal(g.cut(CENTRE[0], CENTRE[1]), 0);
  let last = SUNK_Y;
  for (let d = 0; d <= STREET_WIDTH.channel / 2 + BANK + 2; d += 0.5) {
    const c = g.cut(mid[0] + d * out[0], mid[1] + d * out[1]);
    assert.ok(c <= last + 0.25, `the bank only rises, at ${d}`);
    last = c;
  }
  assert.ok(last < 0.2);
  const plain = cleanMap({ id: 'p', hills: [{ at: [0, 0], radius: 30, height: 9 }] })!;
  assert.equal(groundOf(plain).ground(0, 0), 9);
});

test('the map file: a channel is always sunk, and the old two-level files still read', () => {
  const m = cleanMap({ id: 'x', v: 1, streets: [{ kind: 'channel', level: 1, pts: [[0, 0], [50, 0]] }, { level: 1, pts: [[0, 9], [50, 9]] }, { level: -1, pts: [[0, 19], [50, 19]] }, { pts: [[0, 29], [50, 29]] }] })!;
  assert.deepEqual(m.streets.map((s) => s.level), [-1, 1, -1, 0]);
  assert.equal(m.sky, 'cycle');
  assert.deepEqual(m.districts, []);
  const d = cleanMap({ id: 'x', districts: [{ kind: 'moon', name: '<i>Row</i>', poly: [[0, 0], [9, 0], [9, 9]] }, { poly: [[0, 0], [9, 0]] }] })!;
  assert.equal(d.districts.length, 1);
  assert.equal(d.districts[0].kind, 'oldtown');
  assert.equal(d.districts[0].name, 'iRow/i');
});

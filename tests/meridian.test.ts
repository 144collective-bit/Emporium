// Port Meridian's map (maps/port-meridian.ts, docs/meridian-plan.md Phase 1): the file is sound as written (nothing
// dropped or clamped by cleanMap), on three levels, one road network with every district on it, the arrival on dry
// land in its district; and the map file's third level, channels and districts (citymap.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANK, DISTRICT_KINDS, STREET_WIDTH, SUNK_Y, cleanMap, curveOf, districtAt, groundAt, groundOf, inMap, inPoly, inWater, lengthOf, shoreOf, type CityMap, type Pt } from '../src/scripts/city3d/citymap';
import { PORT_MERIDIAN, portMeridian } from '../src/scripts/city3d/maps/port-meridian';
import { cityAsked, cityOf, destinations } from '../src/scripts/city3d/cities';
import { nearestOn } from '../src/scripts/city3d/mapedit';

const map: CityMap = portMeridian();
const curves = map.streets.map((s) => curveOf(s.pts));
/** How near two streets come */
const gap = (a: Pt[], b: Pt[]) => Math.min(...a.map((p) => nearestOn(b, p).d), ...b.map((p) => nearestOn(a, p).d));

test('the file is sound as written: a clean reads it back the same', () => {
  assert.equal(map.id, PORT_MERIDIAN);
  assert.equal(map.name, 'Port Meridian');
  assert.deepEqual(map.size, [900, 900]);
  assert.equal(map.sky, 'night');
  assert.equal(map.theme, 'neon');
  assert.deepEqual(cleanMap(JSON.parse(JSON.stringify(map))), map);
  assert.equal(new Set(map.streets.map((s) => s.id)).size, map.streets.length);
  // Every id is the one written, none made up for a missing or a doubled one
  for (const s of map.streets) assert.ok(!/^street-\d+$/.test(s.id), s.id);
  for (const s of map.streets) for (const p of s.pts) assert.ok(inMap(map, p, 50), `${s.id} stays well inside the wall`);
  assert.ok(map.streets.length >= 110, `a dense city (${map.streets.length} streets)`);
  assert.ok(map.streets.length <= 600);
});

test('it is a test city for now: reached by the address, never a flight', () => {
  assert.equal(cityAsked(`?city=${PORT_MERIDIAN}`)!.id, PORT_MERIDIAN);
  assert.equal(cityOf(PORT_MERIDIAN)!.test, true);
  assert.ok(!destinations().some((c) => c.id === PORT_MERIDIAN));
});

test('three levels: the channel and the tunnel below, the streets, the sky roads', () => {
  const at = (id: string) => map.streets.find((s) => s.id === id)!;
  assert.equal(at('channel').level, -1);
  assert.equal(at('channel').kind, 'channel');
  assert.equal(at('tunnel').level, -1);
  assert.equal(at('ring-deck').level, 1);
  assert.equal(at('ring-west').level, 0);
  assert.equal(at('spine').level, 1);
  for (const lv of [-1, 0, 1]) assert.ok(map.streets.some((s) => s.level === lv));
  // The ring is a loop: its two halves meet end to end, both ends, and it's long enough to be the fast way round
  const [deck, west] = [at('ring-deck').pts, at('ring-west').pts];
  assert.deepEqual(deck[0], west[west.length - 1]);
  assert.deepEqual(deck[deck.length - 1], west[0]);
  assert.ok(lengthOf(curveOf(deck)) + lengthOf(curveOf(west)) > 2600);
  // The spine comes down where its deck ends
  assert.deepEqual(at('spine').pts.at(-1), at('spine-foot').pts[0]);
  assert.deepEqual(at('spine-foot').pts.at(-1), at('spine-west').pts[0]);
  assert.equal(at('spine-foot').to, 0);
  // The tunnel starts in the channel
  assert.ok(nearestOn(curveOf(at('channel').pts), at('tunnel').pts[0]).d < 1);
});

test('one road network: every street joins the rest', () => {
  const group = map.streets.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])));
  for (let i = 0; i < curves.length; i++)
    for (let j = i + 1; j < curves.length; j++) {
      const reach = (STREET_WIDTH[map.streets[i].kind] + STREET_WIDTH[map.streets[j].kind]) / 2 + 1;
      if (gap(curves[i], curves[j]) <= reach) group[find(i)] = find(j);
    }
  const loose = map.streets.filter((_, i) => find(i) !== find(0)).map((s) => s.id);
  assert.deepEqual(loose, []);
});

test('nowhere a dead end: each end of every street meets another street', () => {
  const dead: string[] = [];
  map.streets.forEach((s, i) => {
    for (const end of [s.pts[0], s.pts[s.pts.length - 1]]) {
      const near = curves.some((c, j) => j !== i && nearestOn(c, end).d <= STREET_WIDTH[map.streets[j].kind] / 2 + 3);
      // (the channel's two ends are its mouths: the wasteland's head and the harbour; a loop's ends meet each other)
      const loop = s.pts[0][0] === s.pts[s.pts.length - 1][0] && s.pts[0][1] === s.pts[s.pts.length - 1][1];
      if (!near && !loop && s.kind !== 'channel') dead.push(`${s.id} at ${end}`);
    }
  });
  assert.deepEqual(dead, []);
});

test('the districts: all six characters, each named, each with a road through it', () => {
  assert.deepEqual([...new Set(map.districts.map((d) => d.kind))].sort(), [...DISTRICT_KINDS].sort());
  assert.deepEqual([...new Set(map.districts.map((d) => d.name))].sort(), ['Arrivals', 'Breakwater', 'Ironside', 'Lantern Row', 'The Burn', 'The Spires']);
  for (const d of map.districts) {
    assert.ok(curves.some((c, i) => map.streets[i].level === 0 && c.some((p) => inPoly(d.poly, p))), `${d.id} has a street on the ground`);
    // (no district stands in the sea)
    const mid: Pt = [d.poly.reduce((a, p) => a + p[0], 0) / d.poly.length, d.poly.reduce((a, p) => a + p[1], 0) / d.poly.length];
    assert.ok(!inPoly(shoreOf(map.water[0].poly), mid), `${d.id} is on land`);
  }
  // The ring has a way into every district: it passes each within a short drive
  const ring = [...curveOf(map.streets[0].pts), ...curveOf(map.streets[1].pts)];
  for (const d of map.districts) if (d.kind !== 'towers') assert.ok(Math.min(...d.poly.map((p) => nearestOn(ring, p).d)) < 120, `${d.id} is near the ring`);
  // (the towers are the middle: the spine runs through them, the ring to the ring)
  const spires = map.districts.find((d) => d.kind === 'towers')!;
  assert.ok(curveOf(map.streets.find((s) => s.id === 'spine')!.pts).some((p) => inPoly(spires.poly, p)));
});

test('the arrival: on dry, level land in Arrivals, by its pad, a safe way in', () => {
  assert.equal(districtAt(map, map.spawn.at)!.kind, 'arrivals');
  assert.ok(!inWater(map, map.spawn.at));
  const pad = map.places.find((p) => p.kind === 'airport')!;
  assert.equal(districtAt(map, pad.at)!.kind, 'arrivals');
  assert.ok(Math.hypot(pad.at[0] - map.spawn.at[0], pad.at[1] - map.spawn.at[1]) < 40);
  assert.ok(groundAt(map, ...map.spawn.at) < 1, 'no hill under the arrival');
  assert.equal(districtAt(map, map.places.find((p) => p.id === 'meridian-spire')!.at)!.kind, 'towers');
  assert.equal(map.places.filter((p) => p.kind === 'jump').length, 3);
});

test('no street on the ground is drawn through the sea', () => {
  const sea = shoreOf(map.water.find((w) => w.kind === 'sea')!.poly);
  for (const s of map.streets) if (s.level === 0) for (const p of s.pts) assert.ok(!inPoly(sea, p), `${s.id} at ${p}`);
});

test('the ground: cut for a channel, its banks sloping, level streets left to bridge it', () => {
  const g = groundOf(map);
  const line = curveOf(map.streets.find((s) => s.kind === 'channel')!.pts);
  const mid = line[40];
  // (straight out from the channel's side there)
  const run = Math.hypot(line[41][0] - line[39][0], line[41][1] - line[39][1]);
  const out: Pt = [-(line[41][1] - line[39][1]) / run, (line[41][0] - line[39][0]) / run];
  assert.ok(Math.abs(g.cut(...mid) - SUNK_Y) < 1e-9);
  assert.equal(g.ground(...mid), groundAt(map, ...mid) - SUNK_Y);
  assert.equal(g.cut(mid[0], mid[1] - 200), 0);
  // Across the bank the cut eases from full to nothing
  let last = SUNK_Y;
  for (let d = 0; d <= STREET_WIDTH.channel / 2 + BANK + 2; d += 0.5) {
    const c = g.cut(mid[0] + d * out[0], mid[1] + d * out[1]);
    assert.ok(c <= last + 0.25, `the bank only rises, at ${d}`);
    last = c;
  }
  assert.ok(last < 0.2);
  // A tunnel cuts nothing: it's under the ground
  const tunnel = map.streets.find((s) => s.id === 'tunnel')!;
  assert.equal(g.cut(...tunnel.pts[3]), 0);
  // A flat map with no channel is its hills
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

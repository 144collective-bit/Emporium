// Port Meridian's map (maps/port-meridian.ts, docs/meridian-plan.md): the road plan in the manner of the owner's
// example map (R1): an irregular web, never rings round a centre. The file is sound as written, the Spire stands in
// the Circus, the main roads bend and meet at angles, the small streets wander, roads join the roundabouts rather
// than cross them, the junctions are spaced, the network is one, nothing is a dead end; the river, the railway and the parks keep to their places; and the map file's own
// rules (citymap.ts): the third level, a channel's cut, districts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANK, DISTRICT_KINDS, STREET_WIDTH, SUNK_Y, cleanMap, curveOf, districtAt, groundAt, groundOf, inMap, inPoly, inWater, lengthOf, shoreOf, type CityMap, type Pt } from '../src/scripts/city3d/citymap';
import { CENTRE, CIRCUS_R, DOCK, GROW, HUBS, PORT_MERIDIAN, ROW, RULES, SLIPS, portMeridian } from '../src/scripts/city3d/maps/port-meridian';
import { cityAsked, cityOf, destinations } from '../src/scripts/city3d/cities';
import { nearestOn } from '../src/scripts/city3d/mapedit';
import { DECK, isLoop, nearestAlong, pointAt, roadsOf } from '../src/scripts/city3d/maproads';
import { DECK_Y, RAMP_FLAT, RAMP_RUN } from '../src/scripts/city3d/citymap';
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

test('Meridian Spire stands in the middle of the Circus, off the middle of the city', () => {
  const spire = map.places.find((p) => p.id === 'meridian-spire')!;
  assert.deepEqual(spire.at, CENTRE);
  assert.equal(CIRCUS_R, SPIRE.loop, 'the Circus is the Spire\'s own roundabout');
  const circus = at('circus');
  assert.equal(circus.kind, 'avenue');
  assert.ok(closed(circus.pts));
  for (const p of curveOf(circus.pts)) assert.ok(Math.abs(fromCentre(p) - CIRCUS_R) < 1, 'round');
  assert.ok(Math.hypot(CENTRE[0], CENTRE[1]) > 60, 'not the middle of the map');
  // The map's upper roundabout: in the north-west
  assert.ok(CENTRE[0] < -100 && CENTRE[1] < -100);
  // Five main roads meet it, each ending on its circle
  const arms = map.streets.filter((s) => s.kind === 'avenue' && s.id !== 'circus' && [s.pts[0], s.pts[s.pts.length - 1]].some((p) => Math.abs(fromCentre(p) - CIRCUS_R) < 0.8));
  assert.equal(arms.length, 5);
});

test('not rings round a centre: nothing but a roundabout keeps its distance from the Spire or from the middle', () => {
  // (the owner on the first try: "that's just concentric circles")
  // Rings are several streets round one centre. (One road of the owner's map that happens to sweep past a far
  // roundabout at a steady distance is no ring: two round the same centre would be.)
  const round: string[] = [];
  const perCentre = new Map<string, number>();
  map.streets.forEach((s, n) => {
    if (closed(s.pts) || s.kind === 'rail' || s.id.startsWith('ring-')) return;
    const line = curves[n];
    if (lengthOf(line) < 150) return;
    // (round the Spire or either other roundabout: the centres a plan of rings would be drawn from)
    for (const c of [CENTRE, ...HUBS.map((h) => h.at)]) {
      const rs = line.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]));
      const mean = rs.reduce((x, y) => x + y, 0) / rs.length;
      const spread = Math.sqrt(rs.reduce((x, y) => x + (y - mean) ** 2, 0) / rs.length);
      // (how far round that centre it goes: a straight street a long way off keeps its distance too, but turns no angle)
      const turn = line.slice(1).reduce((t, p, i) => {
        const d = Math.atan2(p[1] - c[1], p[0] - c[0]) - Math.atan2(line[i][1] - c[1], line[i][0] - c[0]);
        return t + Math.atan2(Math.sin(d), Math.cos(d));
      }, 0);
      if (spread < mean * 0.06 && Math.abs(turn) > 1.2) {
        perCentre.set(String(c), (perCentre.get(String(c)) ?? 0) + 1);
        // (close in, even one is a ring road)
        if (mean < 200 || perCentre.get(String(c))! > 1) round.push(`${s.id} circles ${c} at ${mean.toFixed(0)}`);
      }
    }
  });
  assert.deepEqual(round, []);
});

test('the main roads are the owner\'s map\'s: each where it is on the picture, each bent, none a ruled line', () => {
  /** Where a point of the picture (576 x 625) falls on the land inside the motorway */
  const pic = (u: number, v: number): Pt => [-385 + u * 1.024, -385 + v * 1.232];
  const on = (id: string, u: number, v: number, within = 9) => {
    const line = some(id).flatMap((s) => curveOf(s.pts));
    assert.ok(nearestOn(line, pic(u, v)).d < within, `${id} passes the picture's ${u}, ${v} (${nearestOn(line, pic(u, v)).d.toFixed(0)} off)`);
  };
  // The two roundabouts
  assert.ok(Math.hypot(CENTRE[0] - pic(203, 187)[0], CENTRE[1] - pic(203, 187)[1]) < 1);
  assert.ok(Math.hypot(HUBS[0].at[0] - pic(265, 530)[0], HUBS[0].at[1] - pic(265, 530)[1]) < 1);
  // The roads into and out of the upper one
  on('west-in', 60, 110);
  on('west-in', 110, 130);
  on('north-road', 215, 100);
  on('west-out', 110, 215);
  on('great-curve', 360, 212);
  on('great-curve', 500, 222);
  on('spine', 210, 337);
  // The long road across the middle, and the arc up through the centre
  on('cross-road', 100, 464);
  on('cross-road', 300, 455);
  on('cross-road', 470, 400);
  on('centre-arc', 250, 330);
  on('centre-arc', 270, 270);
  // Out of the lower roundabout
  on('east-road', 420, 500);
  on('arrivals-way', 170, 520);
  on('south-east', 340, 590);
  // The side roads and the north-east
  on('west-side', 62, 300);
  on('west-mid', 128, 300);
  on('east-side', 375, 300);
  on('north-cross', 400, 60);
  // Each bends: how far it swings off the straight line between its ends
  for (const id of ['west-in', 'north-road', 'great-curve', 'spine', 'cross-road', 'centre-arc', 'east-road', 'arrivals-way', 'north-cross']) {
    const pts = some(id).flatMap((s) => curveOf(s.pts));
    const [a, b] = [pts[0], pts[pts.length - 1]];
    const off = Math.max(...pts.map((p) => Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1])));
    assert.ok(off > 6, `${id} bends (${off.toFixed(1)} off straight)`);
  }
  // The Spine ends on the Cross Road in a T-junction
  const cross = some('cross-road').flatMap((s) => curveOf(s.pts));
  assert.ok(nearestOn(cross, at('spine').pts.at(-1)!).d < 1.5);
});

test('the roundabouts: a few, off-centre, and roads join them rather than cross them', () => {
  assert.ok(HUBS.length >= 2 && HUBS.length <= 5);
  const rounds = [{ id: 'circus', at: CENTRE, r: CIRCUS_R }, ...HUBS];
  for (const h of rounds) {
    const loop = at(h.id);
    assert.ok(closed(loop.pts));
    for (const p of curveOf(loop.pts)) assert.ok(Math.abs(Math.hypot(p[0] - h.at[0], p[1] - h.at[1]) - h.r) < 1.2);
  }
  for (let i = 0; i < rounds.length; i++) for (let j = i + 1; j < rounds.length; j++) assert.ok(Math.hypot(rounds[i].at[0] - rounds[j].at[0], rounds[i].at[1] - rounds[j].at[1]) > 150, 'far apart');
  // Nothing on the ground runs inside one: every other street stops at its circle
  map.streets.forEach((s, n) => {
    if (s.level !== 0 || s.to !== undefined || rounds.some((h) => h.id === s.id) || s.kind === 'channel') return;
    for (const h of rounds) for (const p of curves[n]) assert.ok(Math.hypot(p[0] - h.at[0], p[1] - h.at[1]) > h.r - 1.2, `${s.id} keeps out of ${h.id}'s middle`);
  });
  // Three or four roads meet at each
  for (const h of rounds) {
    const arms = map.streets.filter((s) => s.id !== h.id && [s.pts[0], s.pts[s.pts.length - 1]].some((p) => Math.abs(Math.hypot(p[0] - h.at[0], p[1] - h.at[1]) - h.r) < 0.8));
    assert.ok(arms.length >= 3 && arms.length <= 6, `${h.id} has ${arms.length} arms`);
  }
});

// The small streets' rules (the owner on a web that crossed itself at shallow angles and doubled back: "messy road
// design... this is the foundation of the city so it has to be right"). Each is held on the finished map.
/** Every grown street (the city's `st-`, Lantern Row's `row-`, the port's `dock-`), and the rules it was laid by */
const rulesOf = (id: string) => RULES[id.split('-')[0]];
const small = map.streets.map((s, i) => [s, i] as const).filter(([s]) => /^(st|row|dock)-\d+$/.test(s.id));
/** The way a line runs at its nearest point to p (a unit vector) */
function wayAt(line: Pt[], p: Pt): Pt {
  let best = 1;
  let d = Infinity;
  for (let i = 1; i < line.length; i++) {
    const n = nearestOn([line[i - 1], line[i]], p).d;
    if (n < d) [best, d] = [i, n];
  }
  const len = Math.hypot(line[best][0] - line[best - 1][0], line[best][1] - line[best - 1][1]) || 1;
  return [(line[best][0] - line[best - 1][0]) / len, (line[best][1] - line[best - 1][1]) / len];
}
const angle = (a: Pt, b: Pt) => (Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1]))) * 180) / Math.PI;
/** The other ground roads a small street's point is on (within a road's half width) */
const roadsAt = (p: Pt, but: number) => roadsOnly.filter(([o, j]) => j !== but && o.level === 0 && o.to === undefined && o.kind !== 'channel' && nearestOn(curves[j], p).d < 1.2);

test('small streets: plenty of them, in every built part of the city', () => {
  const by = (prefix: string) => small.filter(([s]) => s.id.startsWith(`${prefix}-`)).length;
  assert.ok(by('st') >= 100, `${by('st')} city streets`);
  assert.ok(by('row') >= 25, `${by('row')} lanes in Lantern Row`);
  assert.ok(by('dock') >= 16, `${by('dock')} yard roads in the port`);
  assert.ok(by('st') <= GROW.most && by('row') <= ROW.most && by('dock') <= DOCK.most);
  assert.ok(map.streets.length <= 600);
  for (const [kind, least] of [['towers', 40], ['industry', 12], ['oldtown', 25], ['port', 16]] as const) {
    const n = small.filter(([s]) => s.pts.some((p) => districtAt(map, p)?.kind === kind)).length;
    assert.ok(n >= least, `${kind} has ${n}`);
  }
  // Lantern Row is the densest: its blocks are the shortest
  assert.ok(ROW.gaps[0] < DOCK.gaps[0] && DOCK.gaps[0] < GROW.gaps[0]);
  // Its lanes are lanes and footways; the port's are streets and lanes
  assert.ok(small.filter(([s]) => s.id.startsWith('row-')).every(([s]) => s.kind === 'lane' || s.kind === 'path'));
});

test('small streets: each leaves a road and ends on a road, square to both', () => {
  const slant: string[] = [];
  for (const [s, i] of small) {
    const line = curves[i];
    for (const [end, k] of [[s.pts[0], 1], [s.pts[s.pts.length - 1], line.length - 1]] as const) {
      const met = roadsAt(end, i);
      assert.ok(met.length > 0, `${s.id} ends on a road at ${end}`);
      const mine: Pt = wayAt([line[k - 1], line[k]], end);
      for (const [o, j] of met) {
        const a = angle(mine, wayAt(curves[j], end));
        // (the street straight across a crossroads from it, end to end, is no slanted junction)
        if (a < 20 && [o.pts[0], o.pts[o.pts.length - 1]].some((e) => Math.hypot(e[0] - end[0], e[1] - end[1]) < 1.5)) continue;
        if (a < rulesOf(s.id).meet - 8) slant.push(`${s.id} meets ${o.id} at ${a.toFixed(0)} degrees`);
      }
    }
  }
  assert.deepEqual(slant, []);
});

test('small streets: none doubles back or kinks; each is one smooth line', () => {
  const kinked: string[] = [];
  for (const [s, i] of small) {
    const line = curves[i];
    let worst = 0;
    for (let k = 2; k < line.length; k++) {
      const a: Pt = [line[k - 1][0] - line[k - 2][0], line[k - 1][1] - line[k - 2][1]];
      const b: Pt = [line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]];
      const [la, lb] = [Math.hypot(...a), Math.hypot(...b)];
      if (la < 0.3 || lb < 0.3) continue;
      worst = Math.max(worst, (Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / (la * lb)))) * 180) / Math.PI);
    }
    if (worst > rulesOf(s.id).bend * 2.4) kinked.push(`${s.id} turns ${worst.toFixed(0)} degrees in one piece`);
    // And over its whole length it never turns back on itself
    const first: Pt = [line[1][0] - line[0][0], line[1][1] - line[0][1]];
    const last: Pt = [line[line.length - 1][0] - line[line.length - 2][0], line[line.length - 1][1] - line[line.length - 2][1]];
    const turn = (Math.acos(Math.max(-1, Math.min(1, (first[0] * last[0] + first[1] * last[1]) / (Math.hypot(...first) * Math.hypot(...last))))) * 180) / Math.PI;
    if (turn > 120) kinked.push(`${s.id} turns back ${turn.toFixed(0)} degrees end to end`);
  }
  assert.deepEqual(kinked, []);
});

test('small streets: none crosses another road; every junction it makes is a T at one of its ends', () => {
  const crossed: string[] = [];
  for (const [s, i] of small) {
    const line = curves[i];
    // Its middle (clear of both ends) touches no other ground road, unless that road ends there: a T onto this one
    for (let k = 0; k < line.length; k++) {
      const p = line[k];
      if (Math.hypot(p[0] - line[0][0], p[1] - line[0][1]) < 6 || Math.hypot(p[0] - line[line.length - 1][0], p[1] - line[line.length - 1][1]) < 6) continue;
      for (const [o, j] of roadsOnly) {
        if (j === i || o.level !== 0 || o.to !== undefined || o.kind === 'channel') continue;
        if (nearestOn(curves[j], p).d > 0.6) continue;
        const ends = [o.pts[0], o.pts[o.pts.length - 1]];
        if (!ends.some((e) => Math.hypot(e[0] - p[0], e[1] - p[1]) < 5)) crossed.push(`${s.id} is crossed by ${o.id} at ${p.map((v) => v.toFixed(0))}`);
      }
    }
  }
  assert.deepEqual([...new Set(crossed.map((c) => c.split(' at ')[0]))], []);
});

test('small streets: none runs alongside another road; a block between them', () => {
  const close: string[] = [];
  for (const [s, i] of small) {
    const line = curves[i];
    for (const p of line) {
      // (clear of its own two ends, where it joins)
      const R = rulesOf(s.id);
      if (Math.hypot(p[0] - line[0][0], p[1] - line[0][1]) < R.clearStart + 4 || Math.hypot(p[0] - line[line.length - 1][0], p[1] - line[line.length - 1][1]) < R.clearStart + 4) continue;
      for (const [o, j] of roadsOnly) {
        if (j === i || o.level !== 0 || o.to !== undefined || o.kind === 'channel') continue;
        const d = nearestOn(curves[j], p).d;
        // (a street that ends on this one comes up to it, square: that's a junction, not a neighbour)
        const joins = [o.pts[0], o.pts[o.pts.length - 1]].some((e) => Math.hypot(e[0] - p[0], e[1] - p[1]) < R.aside + 2);
        if (d < R.aside - 4 && !joins) close.push(`${s.id} and ${o.id}`);
      }
    }
  }
  assert.deepEqual([...new Set(close)], []);
});

test('small streets: they follow the lie of the main roads, so the grain turns across the city', () => {
  // Their bearings are spread: not a two-way grid
  const bins = new Array(12).fill(0);
  let total = 0;
  for (const [, i] of small) {
    const line = curves[i];
    for (let k = 1; k < line.length; k++) {
      const len = Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]);
      const a = ((Math.atan2(line[k][1] - line[k - 1][1], line[k][0] - line[k - 1][0]) % Math.PI) + Math.PI) % Math.PI;
      bins[Math.min(11, Math.floor((a / Math.PI) * 12))] += len;
      total += len;
    }
  }
  assert.ok(bins.filter((b) => b / total > 0.03).length >= 8, 'they run most ways');
});

test('three levels: the channel below, the streets, the sky road; the motorway a loop round the city', () => {
  assert.equal(at('channel').level, -1);
  assert.equal(at('ring-east').level, 1);
  assert.equal(at('ring-west').level, 0);
  assert.equal(at('skyway').level, 1);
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
  // The sky road: from the motorway's deck to the motorway's deck, a long snake over the city
  const sky = at('skyway');
  const motorway = loop.flatMap((s) => curveOf(s.pts));
  assert.ok(nearestOn(motorway, sky.pts[0]).d < 1.5 && nearestOn(motorway, sky.pts[sky.pts.length - 1]).d < 1.5);
  assert.ok(lengthOf(curveOf(sky.pts)) > 800);
  // It keeps clear of every roundabout below it
  for (const h of [{ at: CENTRE, r: CIRCUS_R }, ...HUBS]) assert.ok(nearestOn(curveOf(sky.pts), h.at).d > h.r + 12, 'its piers stand clear of a roundabout');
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

test('every road\'s end is a real join: it meets another road at its own height, never under a deck', () => {
  // (a ground road that stops under the motorway's deck looks joined on the plan and is a dead end in the city)
  const roads = roadsOf(map);
  const loose: string[] = [];
  roads.lines.forEach((l, i) => {
    const s = l.street;
    if (s.kind === 'rail' || s.kind === 'channel' || closed(s.pts)) return;
    if (!roads.meets[i].some((d) => d < 7)) loose.push(`${s.id} at its start`);
    if (!roads.meets[i].some((d) => d > l.length - 7)) loose.push(`${s.id} at its end`);
  });
  assert.deepEqual(loose, []);
});

test('the junctions are spaced: no two on the same ground road closer than a car needs', () => {
  const roads = roadsOf(map);
  const tight: string[] = [];
  roads.lines.forEach((l, i) => {
    if (l.street.kind === 'rail' || l.street.kind === 'channel' || l.street.level !== 0) return;
    const meets = [...roads.meets[i]].sort((a, b) => a - b);
    for (let k = 1; k < meets.length; k++) {
      const d = meets[k] - meets[k - 1];
      // (the same crossing found twice is one; anything else must be a block apart)
      // (a block apart on a main road; a small street's may be nearer, never on top of each other)
      if (d > 4 && d < 10) tight.push(`${l.street.id}: ${d.toFixed(1)} apart at ${meets[k].toFixed(0)}`);
    }
  });
  assert.deepEqual(tight, []);
});

test('the districts: all six characters, each named, each with a road through it', () => {
  assert.deepEqual([...new Set(map.districts.map((d) => d.kind))].sort(), [...DISTRICT_KINDS].sort());
  assert.deepEqual([...new Set(map.districts.map((d) => d.name))].sort(), ['Arrivals', 'Breakwater', 'Ironside', 'Lantern Row', 'The Burn', 'The Spires']);
  for (const d of map.districts) assert.ok(curves.some((c, i) => map.streets[i].level === 0 && c.some((p) => inPoly(d.poly, p))), `${d.id} has a street on the ground`);
  assert.equal(districtAt(map, CENTRE)!.kind, 'towers');
  assert.equal(districtAt(map, [180, 20])!.kind, 'oldtown', 'Lantern Row faces the harbour');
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

test('the river meanders across the north, and runs out down its channel to the harbour', () => {
  const river = map.water.find((w) => w.id === 'river')!;
  const channel = curveOf(at('channel').pts);
  const sea = shoreOf(map.water.find((w) => w.kind === 'sea')!.poly);
  // The channel takes over where the river stops, and ends in the harbour
  assert.ok(nearestOn(river.poly, channel[0]).d < 12, 'the river runs into its channel');
  assert.ok(inPoly(sea, channel[channel.length - 1]) || nearestOn(sea, channel[channel.length - 1]).d < 8, 'and the channel out to the harbour');
  // Streets cross it (bridges), never run along in it: a ground road has a point or two over the water at most
  for (const [s] of roadsOnly) if (s.level === 0) assert.ok(s.pts.filter((p) => inWater(map, p)).length <= 2, `${s.id} runs in the water`);
  assert.ok(roadsOnly.filter(([s, i]) => s.level === 0 && curves[i].some((p) => inPoly(shoreOf(river.poly), p))).length >= 3, 'several bridges over the river');
  for (const id of ['north-road', 'west-in']) assert.ok(some(id).some((s) => curveOf(s.pts).some((p) => inPoly(shoreOf(river.poly), p))), `${id} crosses the river`);
  // No main road runs along the river or the channel: it crosses, or keeps a block off
  for (const [s, i] of roadsOnly) {
    if (s.kind !== 'avenue' || s.level !== 0) continue;
    const along = curves[i].filter((p) => nearestOn(channel, p).d < 14 || nearestOn(river.poly, p).d < 6).length;
    assert.ok(along <= 12, `${s.id} runs along the water (${along} points)`);
  }
});

test('the railways: two, raised, a station at each stop', () => {
  const rails = map.streets.filter((s) => s.kind === 'rail');
  assert.equal(rails.length, 2);
  for (const r of rails) assert.equal(r.level, 1);
  const stations = map.places.filter((p) => p.kind === 'station');
  assert.ok(stations.length >= 4);
  for (const s of stations) assert.ok(rails.some((r) => nearestOn(curveOf(r.pts), s.at).d < 1), `${s.name} is on a line`);
  for (const r of rails) for (const h of [{ at: CENTRE, r: CIRCUS_R }, ...HUBS]) assert.ok(nearestOn(curveOf(r.pts), h.at).d > h.r + 8, 'a viaduct stands clear of a roundabout');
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

/* ---------- R3: the slip roads and the ways into the channel ---------- */

const net = roadsOf(map);
const netLine = (id: string) => net.lines.find((l) => l.street.id === id)!;
const slips = SLIPS.filter((s) => s.level === 1).map((s) => netLine(s.id));
const dives = SLIPS.filter((s) => s.level === 0).map((s) => netLine(s.id));

test('slip roads: off the sky road and the motorway\'s deck, each down to a ground road it meets square', () => {
  assert.ok(slips.filter((l) => l.street.id.startsWith('sky-off-')).length >= 4, 'the sky road has ways down along its length');
  assert.ok(slips.filter((l) => l.street.id.startsWith('ring-off-')).length >= 3, 'the motorway\'s deck has ways down to the port');
  for (const l of slips) {
    const id = l.street.id;
    assert.equal(l.street.kind, 'slip');
    assert.equal(l.rise[0], DECK_Y, `${id} leaves at the deck's height`);
    assert.equal(l.rise.at(-1), 0, `${id} lands on the ground`);
    assert.ok(l.length > RAMP_RUN + 24, `${id} is clear of the deck before it comes down (${l.length.toFixed(0)})`);
    assert.ok(l.length < 160);
    const i = net.lines.indexOf(l);
    // Its head is on a deck (the sky road or the motorway's), its foot on a ground road with pavements
    const head = net.junctions.filter((j) => (j.a === i || j.b === i) && Math.abs(j.rise - DECK_Y) < 0.01).map((j) => net.lines[j.a === i ? j.b : j.a]);
    assert.ok(head.some((o) => o.street.kind === 'motorway' && o.street.level === 1), `${id} leaves a deck`);
    const foot = net.junctions.filter((j) => (j.a === i || j.b === i) && Math.abs(j.rise) < 0.01);
    assert.equal(foot.length, 1, `${id} lands on one road`);
    const T = net.lines[foot[0].a === i ? foot[0].b : foot[0].a];
    const dT = foot[0].a === i ? foot[0].db : foot[0].da;
    assert.ok(T.street.level === 0 && T.street.to === undefined && !isLoop(T) && ['avenue', 'street'].includes(T.street.kind), `${id} lands on a street or an avenue`);
    // Square to it, and a block from the next junction along it
    const [e, t] = [pointAt(l, l.length - 1).dir, pointAt(T, dT).dir];
    assert.ok(Math.abs(e[0] * t[0] + e[1] * t[1]) < 0.4, `${id} meets ${T.street.id} near square`);
    const ti = net.lines.indexOf(T);
    for (const m of net.meets[ti]) assert.ok(Math.abs(m - dT) < 1 || Math.abs(m - dT) > 11, `${id} lands ${Math.abs(m - dT).toFixed(1)} from a junction on ${T.street.id}`);
  }
});

test('slip roads: nothing in the way: no road under one where it\'s low, no water, no park, no pier in a road', () => {
  for (const l of [...slips, ...dives]) {
    const id = l.street.id;
    const i = net.lines.indexOf(l);
    const mine = new Set(net.junctions.filter((j) => j.a === i || j.b === i).map((j) => (j.a === i ? j.b : j.a)));
    for (let k = 0; k < l.pts.length; k++) {
      const p = l.pts[k];
      assert.ok(!map.zones.some((z) => inPoly(z.poly, p)), `${id} keeps out of the parks`);
      if (l.rise[k] < 1) assert.ok(!net.wet(p[0], p[1]), `${id} is dry where it's on the ground`);
      for (const s of net.at(p[0], p[1], 1)) {
        // (the roads it joins, at its two ends; the channel, whose floor a way in comes down onto)
        if (s.line === i || (mine.has(s.line) && (l.at[k] < 30 || l.at[k] > l.length - 12)) || s.kind === 'channel') continue;
        // (under a slip road's slab there's the headroom of a tall lorry and more)
        assert.ok(Math.abs(s.rise - l.rise[k]) > DECK.slab + 3.4, `${id} passes ${Math.abs(s.rise - l.rise[k]).toFixed(1)} over ${s.id} at ${p.map((v) => v.toFixed(0))}`);
      }
    }
  }
  // No pier of any deck stands in a road that passes below it
  for (const pier of net.piers) for (const s of net.at(pier.x, pier.z)) assert.ok(s.y > pier.top - 1 || s.off > STREET_WIDTH[s.kind] / 2, `a pier at ${pier.x.toFixed(0)}, ${pier.z.toFixed(0)} stands in ${s.id}`);
});

test('the channel: two ways in off the Great Curve, each down a cut in the bank onto its floor', () => {
  assert.equal(dives.length, 2);
  const channel = netLine('channel');
  const along: number[] = [];
  for (const l of dives) {
    assert.equal(l.rise[0], 0);
    assert.equal(l.rise.at(-1), -SUNK_Y);
    assert.ok(l.length > RAMP_RUN + 10, `${l.street.id} has room to come down`);
    const end = l.pts[l.pts.length - 1];
    const n = nearestAlong(channel, end[0], end[1]);
    assert.ok(n.off < STREET_WIDTH.channel / 2 - 2, `${l.street.id} ends on the channel's floor`);
    along.push(n.d);
    // The ground is cut for it: where it's below the land, the ground is at the road's own height (a trench, not a tunnel)
    const i = net.lines.indexOf(l);
    assert.ok(net.under[i].every((u) => !u), `${l.street.id} is open to the sky`);
    const mid = pointAt(l, l.length - RAMP_FLAT - RAMP_RUN / 2);
    assert.ok(Math.abs(net.ground(mid.p[0], mid.p[1]) - (net.land(mid.p[0], mid.p[1]) + mid.rise)) < 0.6, 'a trench as deep as the road');
    // It leaves the Great Curve
    const head = net.junctions.filter((j) => (j.a === i || j.b === i) && Math.abs(j.rise) < 0.01).map((j) => net.lines[j.a === i ? j.b : j.a].street.id);
    assert.ok(head.some((h) => h.startsWith('great-curve')), `${l.street.id} leaves the Great Curve`);
  }
  assert.ok(Math.abs(along[0] - along[1]) > 80, 'one near its head, one near its mouth');
});

test('every level is reached by road: from Arrivals to the sky road, the motorway\'s deck and the channel\'s floor', () => {
  const drive = net.lines.map((l, i) => (l.street.kind === 'rail' ? -1 : i));
  const group = drive.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])));
  for (const j of net.junctions) if (drive[j.a] >= 0 && drive[j.b] >= 0) group[find(j.a)] = find(j.b);
  const home = find(net.lines.indexOf(netLine('arrivals-way-1') ?? netLine('arrivals-way')));
  const apart = net.lines.filter((l, i) => drive[i] >= 0 && find(i) !== home).map((l) => l.street.id);
  assert.deepEqual(apart, [], 'every road is joined to the rest by junctions at its own height');
  // And the high and low roads have more than one way on: a slip road closed is not the level lost
  const joins = (id: string) => net.junctions.filter((j) => [net.lines[j.a].street.id, net.lines[j.b].street.id].includes(id)).length;
  assert.ok(joins('skyway') >= 6, 'the sky road: its two ends and its slip roads');
  assert.ok(joins('ring-east') >= 6);
  assert.equal(joins('channel'), 2);
});

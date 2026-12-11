// The Sector 7 Metro (metro.ts, growth plan Phases 8 and 9): the line runs down the east ring avenue's median, bends
// west to The Trenches over Trench Avenue's median and on over the highway to Southbank Docks (docs/docks-plan.md
// Phase 2), north over the river on the red arch with nothing in the water, east along the north bank avenue's median
// and north into Uptown on portal frames, and the Airport's branch carries on south from the bend; its
// pillars stand only in a median clear of the junctions, or on open ground, over the river only in its bridge's median, never too far
// apart; its stations sit between junctions, their stair towers on open ground off every road, pad and solid; and the
// train keeps to its tracks and its timetable, and every ride takes about a minute at most.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AIRPORT_END,
  ARCH,
  BRANCH,
  BEND_R,
  CREST,
  CREST_END,
  CREST_S,
  DECK_HALF,
  NORTH_R,
  WEST_R,
  DECK_Y,
  HANGERS,
  LEGS,
  LINE_X,
  METRO_SOLIDS,
  NORTH_END,
  PILLARS,
  PILLAR_HALF,
  PLATFORM,
  PORTAL,
  PORTALS,
  ROUND_TRIP,
  STATIONS,
  SWITCH_S,
  TRACKS,
  TRAIN,
  TURN,
  TURN_S,
  nextTrain,
  UP_END,
  UP_R,
  UP_X,
  WEST_END,
  archY,
  carAt,
  pointOn,
  portalLeg,
  rideAt,
  sideAt,
  sideOf,
  stationAt,
  timetableAt,
  trainAt,
  LONG_SPANS,
  SPAN,
} from '../src/scripts/city3d/metro';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { DEPARTURES, LOOP } from '../src/scripts/city3d/airfield';
import { MEDIAN, RING_HI, RIVER, SOUTH_ROAD } from '../src/scripts/city3d/layout';
import { BASIN, CHANNEL, DOCKS_NAME, EL_X, inBasin, inDocks } from '../src/scripts/city3d/docks';
import { BOAT_LANES } from '../src/scripts/city3d/liberty';
import { laneAt } from '../src/scripts/city3d/river';
import { PADS } from '../src/scripts/city3d/outer';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { FLIGHTS, PERIOD, REACH, poseAt } from '../src/scripts/city3d/airfield';
import { ANCHOR_X, SHIP } from '../src/scripts/city3d/liberty';
import { WATER_Y } from '../src/scripts/city3d/river';
import { AVENUE_Z } from '../src/scripts/city3d/trenches';
import { HIGHWAY_HALF, fromHighway } from '../src/scripts/city3d/highway';
import { EXIT_LANDS } from '../src/scripts/city3d/exitswitch';
import { KART_PARK } from '../src/scripts/city3d/kartpark';
import { heightAt } from '../src/scripts/city3d/terrain';
import { PALMS } from '../src/scripts/city3d/landscape';

const roads = PLAN.streets.filter((s) => s.kind !== 'alley');
const near = (a: [number, number], b: [number, number], e = 1e-6) => Math.hypot(a[0] - b[0], a[1] - b[1]) < e;

test('the line runs down the east ring avenue, bends west onto Trench Avenue and on to the Docks and Uptown, and the Airport branch carries on south and out east to the terminal', () => {
  const { main, branch } = TRACKS;
  assert.ok(near(main.pts[0], [LINE_X, NORTH_END]));
  assert.ok(near(main.pts[main.pts.length - 1], [UP_X, UP_END]));
  assert.ok(main.pts.some((p) => near(p, [WEST_END, AVENUE_Z])));
  assert.ok(near(branch.pts[0], pointOn('main', SWITCH_S).at));
  assert.ok(near(branch.pts[branch.pts.length - 1], [AIRPORT_END, BRANCH.z]));
  // (since docs/airport-plan.md Phase 3 step 2: down the avenue's median, a quarter bend east, over the old site and the
  // highway's bend to the station by Airport Drive, just north of the terminal's forecourt; smooth all the way)
  for (let i = 2; i < branch.pts.length; i++) {
    const [a, b, c] = [branch.pts[i - 2], branch.pts[i - 1], branch.pts[i]];
    const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    assert.ok(Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < 0.05, `the branch kinks at ${b}`);
  }
  // It reaches the terminal: its station by the drive north of the forecourt's loop, a short walk from the departures deck
  const st = stationAt(STATIONS.find((s) => s.id === 'airport')!).at;
  assert.ok(Math.hypot(st[0] - (DEPARTURES.x0 + DEPARTURES.x1) / 2, st[1] - DEPARTURES.z0) < 60);
  assert.ok(st[1] < LOOP.out - LOOP.half - 3, 'the station stands over the loop');
  // The bends are quarter circles: about BEND_R * pi / 2 long and the rest; and the main line is smooth all the way
  const q = (r: number) => (r * Math.PI) / 2;
  const legs = [SWITCH_S, q(BEND_R), LINE_X - BEND_R - WEST_END, q(WEST_R), AVENUE_Z - WEST_R - (RING_HI + NORTH_R), q(NORTH_R), UP_X - UP_R - (EL_X + NORTH_R), q(UP_R), RING_HI - UP_R - UP_END];
  assert.ok(Math.abs(main.len - legs.reduce((a, b) => a + b, 0)) < 0.05);
  // West of The Trenches: along Trench Avenue's line into the docks, north on their line over the river, east along the
  // north bank avenue's median
  assert.ok(main.pts.some((p) => near(p, [EL_X, RING_HI + NORTH_R])) && main.pts.some((p) => near(p, [UP_X - UP_R, RING_HI])));
  // Crestmont's spur: off the main line north of Starlight Mall station (in the mall's Skywalk since docs/mall-plan.md
  // "One mall" Phase 2), round outside the highway's north-east corner, to its station past Alder Way; smooth all the
  // way, nothing under it on the highway or the kart park
  const { crest } = TRACKS;
  assert.ok(near(crest.pts[0], pointOn('main', CREST_S).at));
  assert.ok(near(crest.pts[crest.pts.length - 1], [CREST_END, CREST.station]));
  const starlight = STATIONS.find((s) => s.id === 'starlight')!;
  assert.ok(CREST_S < starlight.s - PLATFORM.half, "the spur leaves north of Starlight Mall's platform");
  // (a train between the two turns round past the spur, all of it clear of the spur and on the line)
  assert.ok(TURN_S + TRAIN.len / 2 < CREST_S && TURN_S - TRAIN.len / 2 >= 0, 'room to turn round past the spur');
  for (let i = 2; i < crest.pts.length; i++) {
    const [a, b, c] = [crest.pts[i - 2], crest.pts[i - 1], crest.pts[i]];
    const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    assert.ok(Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < 0.08, `the spur kinks at ${b}`);
  }
  for (let s = 12; s <= crest.len; s += 1) {
    const p = pointOn('crest', s).at;
    assert.ok(fromHighway(...p) > HIGHWAY_HALF + DECK_HALF + 1, `the spur over the highway at ${p.map((v) => v.toFixed(1))}`);
    assert.ok(!(p[0] > KART_PARK.x0 && p[0] < KART_PARK.x1 && p[1] > KART_PARK.z0 && p[1] < KART_PARK.z1 + DECK_HALF), 'the spur over the kart park');
    assert.ok(heightAt(...p) < 1, `the spur over the hills at ${p.map((v) => v.toFixed(1))}`);
  }
  // Nothing grows under it: no palm within reach of its deck
  for (const p of PALMS) for (let s = 0; s <= crest.len; s += 2) {
    const q = pointOn('crest', s).at;
    assert.ok(Math.hypot(q[0] - p.x, q[1] - p.z) > DECK_HALF + 1.5, `a palm under the spur at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  }
  // (the main line's length is held to its straights and quarter circles above); and it's smooth all the way
  for (let i = 2; i < main.pts.length; i++) {
    const [a, b, c] = [main.pts[i - 2], main.pts[i - 1], main.pts[i]];
    const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    assert.ok(Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < 0.05, `the main line kinks at ${b}`);
  }
  // Every point on the line is over a road's median, or open ground, or the river (on the deck): never under a building's footprint
  for (const t of Object.values(TRACKS))
    for (let s = 0; s <= t.len; s += 1) {
      const [x, z] = pointOn(t.id, s).at;
      for (const b of SOLIDS.filter((b) => !METRO_SOLIDS.includes(b))) assert.ok(!(x > b[0] && x < b[2] && z > b[1] && z < b[3] && (b[4] ?? 9) > 4.5), `${t.id} at ${s.toFixed(0)} through a box at ${b.join(', ')}`);
    }
});

test('the pillars stand in a median clear of every junction or on open ground, over the river only in its bridge\'s median, never more than 18 apart', () => {
  assert.ok(PILLAR_HALF < MEDIAN / 2);
  for (const p of PILLARS) {
    const [x, z] = p.at;
    if (z > RIVER[0] - 0.5 && z < RIVER[1] + 0.5) assert.ok(Math.abs(x - LINE_X) + PILLAR_HALF <= MEDIAN / 2 + 1e-6, `a pillar at ${x.toFixed(1)}, ${z.toFixed(1)} in the river off the bridge's median`);
    const hits = roads.filter((s) => distToStreet(s, p.at) <= s.half + PILLAR_HALF + 0.2);
    // At most one road, an avenue, with the pillar inside its median
    assert.ok(hits.length <= 1, `a pillar at ${x.toFixed(1)}, ${z.toFixed(1)} in a junction (${hits.map((s) => s.id)})`);
    if (hits.length) assert.ok(hits[0].kind === 'avenue' && distToStreet(hits[0], p.at) + PILLAR_HALF <= MEDIAN / 2 + 1e-6, `a pillar in ${hits[0].id}'s lanes`);
  }
  for (const t of Object.values(TRACKS)) {
    // (held up by pillars, portal frames where there's no median, and between the arch's feet its hangers)
    const ss = [...PILLARS, ...PORTALS].filter((p) => p.track === t.id).map((p) => p.s).concat(t.id === 'main' ? HANGERS : []).sort((a, b) => a - b);
    // (a spur's first stretch is held up by the main line's pillar at its junction)
    const all = t.id !== 'main' ? [0, ...ss] : ss;
    // (the owner's exception, 2026-12-11, docs/exits-plan.md 7a3: where the line crosses an interchange there's no
    // ground for a pillar between its frontage roads and the deck, so the span runs to 24 on deeper girders; such a
    // span is one of LONG_SPANS and its middle inside that interchange's land)
    for (let i = 1; i < all.length; i++) {
      const gap = all[i] - all[i - 1];
      if (gap <= SPAN.most + 0.1) continue;
      assert.ok(gap <= SPAN.long + 0.1, `${t.id}: ${all[i - 1].toFixed(1)} to ${all[i].toFixed(1)}`);
      const mid = pointOn(t.id, (all[i - 1] + all[i]) / 2).at;
      assert.ok(Object.values(EXIT_LANDS).some(([x0, z0, x1, z1]) => mid[0] > x0 && mid[0] < x1 && mid[1] > z0 && mid[1] < z1), `${t.id}: a long span at ${all[i - 1].toFixed(1)} off the interchanges`);
      assert.ok(LONG_SPANS.some((l) => l.track === t.id && Math.abs(l.s0 - all[i - 1]) < 1e-6), `${t.id}: a long span at ${all[i - 1].toFixed(1)} not in LONG_SPANS`);
    }
    assert.ok(all[0] < 3 && t.len - all[all.length - 1] < 3, `${t.id} is held up at both ends`);
  }
});

test('the platforms are between junctions; the stair towers on open ground, off every road, pad and solid, by their platforms', () => {
  for (const st of STATIONS) {
    const mid = stationAt(st);
    // The road the line runs down here (its median), if any: the platform may be over its lanes, never over another road
    const host = roads.find((s) => distToStreet(s, mid.at) < 0.5);
    for (let k = -PLATFORM.half; k <= PLATFORM.half; k += 0.5) {
      const p = pointOn(st.track, st.s + k);
      const n = sideOf(p.dir, sideAt(st));
      for (const w of [PLATFORM.from, PLATFORM.to]) {
        const q: [number, number] = [p.at[0] + n[0] * w, p.at[1] + n[1] * w];
        for (const o of roads) if (o !== host) assert.ok(distToStreet(o, q) > o.half + 0.3 || distToStreet(o, p.at) > o.half + 0.3, `${st.id}'s platform over ${o.id}`);
      }
      assert.ok(p.at[1] < RIVER[0] || p.at[1] > RIVER[1], `${st.id}'s platform over the river`);
    }
    // (Starlight Mall's is built into the Skywalk: its lift and door are the mall's, tests/malllink.test.ts)
    if (st.inside) continue;
    const [x0, z0, x1, z1] = st.tower;
    const corners: [number, number][] = [
      [x0, z0],
      [x1, z0],
      [x0, z1],
      [x1, z1],
      [(x0 + x1) / 2, (z0 + z1) / 2],
    ];
    for (const c of corners) for (const o of roads) assert.ok(distToStreet(o, c) > o.half, `${st.id}'s tower on ${o.id}`);
    for (const p of PADS) assert.ok(x1 < p.rect[0] - 0.3 || x0 > p.rect[2] + 0.3 || z1 < p.rect[1] - 0.3 || z0 > p.rect[3] + 0.3, `${st.id}'s tower on pad ${p.id}`);
    for (const b of SOLIDS.filter((b) => !METRO_SOLIDS.includes(b))) assert.ok(x1 <= b[0] || x0 >= b[2] || z1 <= b[1] || z0 >= b[3], `${st.id}'s tower in a box at ${b.join(', ')}`);
    // The tower is on the platform's side, its face within a skybridge's reach of the platform's outer edge, by the platform
    const c: [number, number] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const n = sideOf(mid.dir, sideAt(st));
    const out = (c[0] - mid.at[0]) * n[0] + (c[1] - mid.at[1]) * n[1];
    const half = Math.abs(n[0]) > 0.5 ? (x1 - x0) / 2 : (z1 - z0) / 2;
    assert.ok(out - half > PLATFORM.to - 0.2 && out - half - PLATFORM.to < 4, `${st.id}'s tower is ${(out - half - PLATFORM.to).toFixed(2)} from its platform`);
    const alongT = (c[0] - mid.at[0]) * mid.dir[0] + (c[1] - mid.at[1]) * mid.dir[1];
    assert.ok(Math.abs(alongT) <= PLATFORM.half, `${st.id}'s tower is by its platform`);
    // Its door at street level, just out of its face, the way you walk out pointing away from the tower
    const dx = st.door.x - c[0];
    const dz = st.door.z - c[1];
    assert.ok(dx * st.face[0] + dz * st.face[1] > 0, `${st.id}'s door faces out`);
    assert.ok(!(st.door.x > x0 && st.door.x < x1 && st.door.z > z0 && st.door.z < z1), `${st.id}'s door is outside the tower`);
    assert.ok(Math.min(Math.abs(st.door.x - x0), Math.abs(st.door.x - x1), Math.abs(st.door.z - z0), Math.abs(st.door.z - z1)) < 0.6);
    assert.ok(DECK_HALF <= PLATFORM.from);
  }
});

test('the train keeps to its tracks, stops at every station, and never jumps', () => {
  const seen = new Set<string>();
  let prev = trainAt(0);
  const pos = (t: ReturnType<typeof trainAt>) => pointOn(t.track, t.s).at;
  for (let t = 0; t <= ROUND_TRIP * 2; t += 0.05) {
    const p = trainAt(t);
    assert.ok(p.speed <= Math.max(TRAIN.speed, TRAIN.express) + 1e-9);
    // Its cars are on the line too (past the ends of the line by no more than half a car)
    for (const off of [-TRAIN.len / 2, TRAIN.len / 2]) {
      const c = carAt(p, off).at;
      const onLine = Object.values(TRACKS).some((tr) => {
        for (let s = -3; s <= tr.len + 3; s += 0.5) if (near(pointOn(tr.id, s).at, c, 0.5)) return true;
        return false;
      });
      assert.ok(onLine, `a car off the line at ${t.toFixed(2)}`);
    }
    // Between one moment and the next it moves no further than it could (a dwell turns it round in place)
    const [a, b] = [pos(prev), pos(p)];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) <= TRAIN.express * 0.05 + 1e-6, `a jump at ${t.toFixed(2)}`);
    if (p.at) seen.add(p.at);
    prev = p;
  }
  assert.deepEqual([...seen].sort(), STATIONS.map((s) => s.id).sort());
  // (since Crestmont's spur, docs/crestmont-plan.md Phase 9: out to Crestmont and back from Starlight Mall too; and since the
  // line runs round by the Docks, docs/docks-plan.md Phase 2, through them both ways; and since the kart park moved west,
  // docs/kart-west-plan.md, through its station both ways: about 424 s; since Starlight Mall's station moved into the
  // Skywalk, docs/mall-plan.md "One mall" Phase 2, turning round past Crestmont's spur both ways, two legs more)
  assert.ok(ROUND_TRIP > 60 && ROUND_TRIP < 450);
  assert.equal(LEGS.length, 18);
  assert.equal(LEGS.filter((l) => l.run.from === TURN || l.run.to === TURN).length, 4);
});

test('a ride goes there in about a minute at most, and the timetable carries on from where it stops', () => {
  for (const a of STATIONS)
    for (const b of STATIONS) {
      if (a === b) continue;
      const r = rideAt(a.id, b.id, 0);
      // (the longest: to Crestmont, the whole main line and the spur, turning round past the spur (Starlight Mall's station
      // in the Skywalk since docs/mall-plan.md "One mall" Phase 2, run through without stopping); Uptown's since the line
      // runs round by the Docks, docs/docks-plan.md Phase 2: about 75.4 s, Skip ride is there for it. Without
      // Crestmont, Uptown to the Airport is the longest, about 60.7 s)
      const limit = a.id === 'crestmont' || b.id === 'crestmont' ? 77 : 62;
      assert.ok(r.total < limit, `${a.id} to ${b.id} takes ${r.total.toFixed(1)}`);
      assert.ok(near(pointOn(r.track, r.s).at, stationAt(a).at));
      const end = rideAt(a.id, b.id, r.total);
      assert.ok(near(pointOn(end.track, end.s).at, stationAt(b).at, 1e-6), `${a.id} to ${b.id} ends at ${b.id}`);
      // Smoothly all the way (turning round at South Bank in place)
      let last = pointOn(r.track, r.s).at;
      for (let t = 0; t <= r.total; t += 0.05) {
        const p = rideAt(a.id, b.id, t);
        const q = pointOn(p.track, p.s).at;
        assert.ok(Math.hypot(q[0] - last[0], q[1] - last[1]) <= TRAIN.express * 0.05 + 1e-6, `${a.id} to ${b.id} jumps at ${t.toFixed(2)}`);
        last = q;
      }
      const lastRun = end.runs[end.runs.length - 1];
      const t = timetableAt(b.id, lastRun.pieces[lastRun.pieces.length - 1]);
      const on = trainAt(t);
      assert.equal(on.at, b.id, `after ${a.id} to ${b.id} the timetable stands it at ${b.id}`);
      assert.ok(near(pointOn(on.track, on.s).at, stationAt(b).at, 1e-6));
    }
});

test("west of The Trenches: portal frames on the blocks' edges either side of the street, the arch's feet off the water", () => {
  const others = SOLIDS.filter((b) => !METRO_SOLIDS.includes(b));
  for (const [i] of PORTALS.entries())
    for (const k of [-1, 1]) {
      // (x either side on the north-south lines, as they were built; a spur's across its track)
      const [x, z] = portalLeg(i, k);
      const box = [x - PORTAL.leg, z - PORTAL.leg, x + PORTAL.leg, z + PORTAL.leg];
      for (const o of roads) assert.ok(distToStreet(o, [x, z]) > o.half + 0.8 + PORTAL.leg - 1e-6, `a portal's leg at ${x.toFixed(1)}, ${z.toFixed(1)} on ${o.id} or its sidewalk`);
      for (const b of others) assert.ok(box[2] <= b[0] || box[0] >= b[2] || box[3] <= b[1] || box[1] >= b[3], `a portal's leg at ${x.toFixed(1)}, ${z.toFixed(1)} in a box at ${b.join(', ')}`);
      assert.ok(z < RIVER[0] - 0.5 || z > RIVER[1] + 0.5, 'a leg in the river');
    }
  // The arch: its feet off the water, its ribs clear of the deck beside it, its crown over the river
  assert.ok(ARCH.z1 < RIVER[0] - 0.5 && ARCH.z0 > RIVER[1] + 0.5);
  assert.ok(ARCH.half - ARCH.rib / 2 > DECK_HALF + 0.5);
  assert.ok(archY((RIVER[0] + RIVER[1]) / 2) > DECK_Y + 8);
});

test('the arch: the tall ship keeps east of it, the boats pass under its deck, and what flies over keeps well over its crown', () => {
  assert.ok(ANCHOR_X[0] - SHIP.len / 2 > ARCH.x + ARCH.half + 5);
  assert.ok(DECK_Y - 0.6 - WATER_Y > 4);
  // (its feet on the docks' east quay, clear of the basin's mouth, and on the north bank; the boats' lanes out in the river under it)
  assert.ok(ARCH.x - ARCH.half > CHANNEL[2] + 2 && ARCH.x - ARCH.half > BASIN[2] + 0.2);
  for (const z of BOAT_LANES) assert.ok(laneAt(z, ARCH.x) > ARCH.z1 + 2 && laneAt(z, ARCH.x) < ARCH.z0 - 2);
  for (let t = 0; t < PERIOD; t += 0.5)
    for (const f of FLIGHTS) {
      const p = poseAt(f, t);
      const r = REACH[f.kind] + 1;
      const over = Math.abs(p.x - ARCH.x) < ARCH.half + r && p.z > ARCH.z1 - r && p.z < ARCH.z0 + r;
      assert.ok(!over || p.y > ARCH.top + r, `${f.id} at ${t} over the arch at ${p.y.toFixed(1)}`);
    }
});

test('Southbank Docks: its station on the east quay between Dock Road and the bend, the line clear of the basin', () => {
  const st = STATIONS.find((s) => s.id === 'docks')!;
  assert.equal(st.name, DOCKS_NAME);
  const at = stationAt(st).at;
  assert.ok(inDocks(at[0], at[1]) && near(at, [at[0], AVENUE_Z]));
  for (const [x, z] of [
    [st.tower[0], st.tower[1]],
    [st.tower[2], st.tower[3]],
  ])
    assert.ok(inDocks(x, z) && !inBasin(x, z, -1));
  // The deck never over the basin's water, and the line over the docks' land from the avenue's south kerb to the quay
  for (let s = 0; s <= TRACKS.main.len; s += 0.5) {
    const [x, z] = pointOn('main', s).at;
    assert.ok(!inBasin(x, z, -DECK_HALF), `over the basin at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  assert.ok(ARCH.z0 > SOUTH_ROAD + 3.7 + 0.8);
});

test("a station's next train: boarding while it stands there, arriving and due as it comes, its next stop; words, no numbers", () => {
  const seen = new Set<string>();
  const to = new Set<string>();
  let last = '';
  for (let t = 0; t <= ROUND_TRIP; t += 0.5) {
    const n = nextTrain('starlight', t);
    const tr = trainAt(t);
    // Boarding exactly while the train stands there
    assert.equal(n.status === 'BOARDING', tr.at === 'starlight', `at ${t}: ${n.status}, the train at ${tr.at}`);
    // (as it comes in: on its way, due, arriving, boarding, in that order)
    if (last && last !== n.status) {
      const order = ['ON ITS WAY', 'DUE', 'ARRIVING', 'BOARDING'];
      const [a, b] = [order.indexOf(last), order.indexOf(n.status)];
      assert.ok(b === a + 1 || (last === 'BOARDING' && b < a), `${last} then ${n.status} at ${t}`);
    }
    last = n.status;
    seen.add(n.status);
    to.add(n.to);
    assert.ok(!/\d/.test(n.to) && !/\d/.test(n.status));
  }
  assert.deepEqual([...seen].sort(), ['ARRIVING', 'BOARDING', 'DUE', 'ON ITS WAY']);
  // From Starlight Mall: down the line, or out to Crestmont (past the turn round)
  assert.deepEqual([...to].sort(), ['Crestmont', 'Downtown']);
});

test("the metro's drawing out of the boot: its pools, the platform and the ride's handle stay, the rest a chunk loaded once the tiles are made", async () => {
  const { readFileSync } = await import('node:fs');
  const read = (f: string) => readFileSync(new URL(`../src/scripts/city3d/${f}`, import.meta.url), 'utf8');
  const boot = read('metro3d.ts');
  const index = read('index.ts');
  // The boot's part draws nothing: no three.js, no kit; the drawing is only imported lazily, after the tiles
  assert.ok(!/from 'three'|from '\.\/kit'/.test(boot), 'metro3d.ts draws nothing');
  assert.ok(!/import\s*\{[^}]*\}\s*from '\.\/metro-draw'/.test(index), 'no static import of the drawing');
  const lazyAt = index.indexOf("import('./metro-draw')");
  assert.ok(lazyAt > index.indexOf('works.attach(tiled)'), 'loaded once the tiles are made');
  assert.ok(index.slice(lazyAt, lazyAt + 600).includes('tiled.add(['), 'merged into the tiles');
  // The pools under the el: one per span, placed at the boot (the drawing places none)
  assert.equal((boot.match(/addPool\(/g) ?? []).length, 1);
  assert.ok(boot.includes('for (const sp of EL_SPANS) addPool('));
  assert.ok(!read('metro-draw.ts').includes('addPool('));
  // A ride's hold before the train's drawn is kept for it, and resume lets it go and moves the clock on
  const { buildMetro, METRO_LIVE, PLATFORM_Y } = await import('../src/scripts/city3d/metro3d');
  const { METRO_CLOCK, PLATFORM_UP } = await import('../src/scripts/city3d/metro');
  assert.equal(PLATFORM_Y, DECK_Y + PLATFORM_UP);
  const m = buildMetro();
  assert.equal(m.rumbleAt(0, 0), 0, 'silent until drawn');
  const at = trainAt(10);
  m.hold(at);
  assert.equal(METRO_LIVE.held, at);
  let put: unknown = null;
  METRO_LIVE.set = (a) => (put = a);
  m.hold(at);
  assert.equal(put, at, 'the drawn train is put where the ride holds it');
  const off = METRO_CLOCK.offset;
  m.resume(5);
  assert.equal(METRO_LIVE.held, null);
  assert.notEqual(METRO_CLOCK.offset, off);
  METRO_CLOCK.offset = off;
  METRO_LIVE.set = null;
});

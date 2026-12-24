// Where the traffic drives (routes.ts, generated from the street plan since growth plan Phase 7): every route
// is a closed loop that stays on the asphalt and off the sidewalks, inside the ring highway; between them they
// drive every lane of every street that goes anywhere, and the raised highway all the way round on its deck;
// the diagonals' routes turn in and out at both ends; and the lights never show two ways green at once.
import { test } from 'node:test';
import { MEDIAN, NS_ROADS } from '../src/scripts/city3d/layout';
import { LOT9_STREETS, inLot9 } from '../src/scripts/city3d/lot9';
import { inEndswood } from '../src/scripts/city3d/endswood';
import { ROAD_RECTS as STADIUM_ROAD_RECTS } from '../src/scripts/city3d/stadiumroad';
import { DRIVE_X, EW0, LOOP as K_LOOP } from '../src/scripts/city3d/kartpark';
import assert from 'node:assert/strict';
import { EXITS } from '../src/scripts/city3d/viaduct';
import { JUNCTIONS, RING_ROUTES, ROUTES, SPOTS, lightState, pointOn, type Phase, type Pt, type Route } from '../src/scripts/city3d/routes';
import { PLAN, distToStreet, lanePaths, onSlab, streetLength } from '../src/scripts/city3d/streetplan';
import { DIAGONALS } from '../src/scripts/city3d/downtown';
import { HIGHWAY_BOX, HIGHWAY_HALF, fromHighway, insideHighway } from '../src/scripts/city3d/highway';
import { CARGO_ROAD, GA_ROAD, LOOP as AIR_LOOP, ROAD as AIR_ROAD } from '../src/scripts/city3d/airfield';
import { CREST_RECT } from '../src/scripts/city3d/crestmont';
import { inDocks } from '../src/scripts/city3d/docks';

import { IRON_STREETS, distTo } from '../src/scripts/city3d/industry';
const roads = PLAN.streets.filter((s) => s.lanes > 0);
/** Every point of a route, about every half tile (worked out once a route and step: several tests walk them all) */
const POINTS = new Map<string, { at: Pt; dir: Pt }[]>();
function points(r: Route, step = 0.5) {
  const key = `${ROUTES.indexOf(r)}:${r.len}:${step}`;
  const had = POINTS.get(key);
  if (had) return had;
  const out: { at: Pt; dir: Pt }[] = [];
  for (let p = 0, seg = 0; p <= r.len; p += step) {
    const o = pointOn(r, p, seg);
    seg = o.seg;
    out.push(o);
  }
  POINTS.set(key, out);
  return out;
}

test('every route is a closed loop: round and round', () => {
  assert.ok(ROUTES.length >= 20);
  for (const [i, r] of ROUTES.entries()) {
    assert.ok(Math.hypot(r.pts[0][0] - r.pts.at(-1)![0], r.pts[0][1] - r.pts.at(-1)![1]) < 1e-9, `route ${i} is closed`);
    // No sudden turn at the seam
    const a = pointOn(r, 0.2, 0).dir;
    const b = pointOn(r, r.len - 0.2, 0).dir;
    assert.ok(a[0] * b[0] + a[1] * b[1] > 0.99, `route ${i} runs on smoothly over its seam`);
    for (const p of r.pts) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]));
  }
});

/** Stadium Road north of the highway (stadiumroad.ts; the stadium itself removed 2026-11-22) and the kart park's streets west of it, the roads out to them: driven too */
const stadiumWay = (q: Pt) =>
  STADIUM_ROAD_RECTS.some((r) => q[0] > r[0] - 3 && q[0] < r[2] + 12 && q[1] > r[1] - 3 && q[1] < -165) ||
  // ...and the kart park's west of the highway (kartpark.ts, docs/kart-west-plan.md): ew0 out from exit 8 to its drive,
  // the drive north, Kart Road and the car park's loop
  (q[0] > DRIVE_X - 3 && q[0] < HIGHWAY_BOX[0] && q[1] > K_LOOP.z1 - 3 && q[1] < EW0 + 4.5);

/** The airport's drive off the south bank avenue east of the highway (and the slip lanes on that junction's outer corners), and its streets round the car park (airfield.ts) */
/** Crestmont's streets east of the highway (crestmont.ts): the Flats, Foothill Road and the hill roads */
const crestWay = (q: Pt) => q[0] > HIGHWAY_BOX[2] && q[0] < CREST_RECT[2] && q[1] > CREST_RECT[1] && q[1] < CREST_RECT[3];
/** The Docks' streets west of the highway (docks.ts): the south bank avenue out to them, their ring and Quay Road */
const docksWay = (q: Pt) => q[0] < HIGHWAY_BOX[0] && inDocks(q[0], q[1], 30);
// (Ironside Works' road, ring and lanes, off the riverside road west: industry.ts)
const ironWay = (q: Pt) => IRON_STREETS.some((s) => distTo(s.pts, q) < s.half);
/** Lot 9's lane and loops south of the highway, and the south avenue down to them (lot9.ts) */
const lot9Way = (q: Pt) => inLot9(q[0], q[1], 6) || (Math.abs(q[0] - NS_ROADS[0].c) < NS_ROADS[0].half + 6 && q[1] > HIGHWAY_BOX[3] && q[1] < LOT9_STREETS[0].pts[0][1] + 6);
/** Endswood's streets south of the highway (endswood.ts, docs/estate-plan.md Phase 2): Endswood Road, the Circus and the avenues down to them */
const endsWay = (q: Pt) => inEndswood(q[0], q[1], 9);
const airportWay = (q: Pt) =>
  (q[0] > HIGHWAY_BOX[2] && q[0] < AIR_ROAD.x + 3 && q[1] > AIR_ROAD.z0 - 14 && q[1] < AIR_LOOP.out) ||
  // (Cargo Road off it and the truck yard's loop: step 3)
  (q[0] > AIR_ROAD.x - 3 && q[0] < CARGO_ROAD.x1 + 3 && q[1] > CARGO_ROAD.z - 3 && q[1] < CARGO_ROAD.loopZ + 3) ||
  // (its forecourt's loop, the departures deck's hairpin furthest west)
  (q[0] > AIR_LOOP.west - 3 && q[0] < AIR_LOOP.x1 + 3 && q[1] > AIR_LOOP.out - 3 && q[1] < AIR_LOOP.kerb + 3) ||
  // ...and general aviation's road off the east ring avenue south of the highway, round its car park
  (q[0] > GA_ROAD.x0 - 14 && q[0] < GA_ROAD.x1 + 3 && q[1] > HIGHWAY_BOX[3] && q[1] < GA_ROAD.z + 3) ||
  (q[0] > GA_ROAD.x0 + 4 && q[0] < GA_ROAD.x1 + 3 && q[1] > GA_ROAD.z && q[1] < GA_ROAD.loopZ + 3);

/** The raised highway's exits (docs/highway-plan.md Phase 3): on a ramp, or on an arterial between the deck and a ramp's foot outside it */
/** Exit 6A's road in and its link down to the south (cornerroad.ts, docs/south-plan.md Phase 5) */
const cornerWay = (q: Pt) => PLAN.streets.some((s) => s.id.startsWith('corner-') && distToStreet(s, q) <= s.half + 1);
const exitWay = (q: Pt) =>
  PLAN.streets.some((s) => s.kind === 'ramp' && distToStreet(s, q) <= s.half + 0.5) ||
  // (the interchanges' frontage roads and U-turn lanes, `x1-` to `x4-`, beside the deck either side: docs/exits-plan.md 7a2)
  PLAN.streets.some((s) => /^x\d-/.test(s.id) && distToStreet(s, q) <= s.half + 0.5) ||
  (fromHighway(q[0], q[1]) < 36 && EXITS.some((e) => distToStreet(PLAN.streets.find((s) => s.id === e.street)!, q) <= 5));

/** How far along a line a point lies (its nearest point's) */
function alongPts(pts: Pt[], p: Pt) {
  let best = Infinity;
  let at = 0;
  let run = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const [vx, vz] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(vx, vz);
    const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / (l * l))) : 0;
    const d = Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vz * t);
    if (d < best) [best, at] = [d, run + t * l];
    run += l;
  }
  return at;
}

test("every route stays on the asphalt, a car's width in from the kerb, off every slab, and inside the highway (or on Stadium Road, the kart park's, the airport's, Crestmont's, the Docks', Ironside Works', Lot 9's and Endswood's streets, exit 6A's road in, or the country roads)", () => {
  // (the country roads past the highway, their joins and turning loops: rural.ts, docs/highway-plan.md Phase 7)
  // (and the grid roads' town pieces out to them, past the last junction: the arterials, `ns` / `ew`)
  const ruralWay = (q: [number, number]) => PLAN.streets.some((s) => (s.kind === 'rural' || /^(ns|ew)\d+[es]?$/.test(s.id)) && distToStreet(s, q) < s.half + 4);
  for (const [i, r] of ROUTES.entries())
    for (const { at: q } of points(r)) {
      assert.ok(
        roads.some((s) => distToStreet(s, q) <= s.half - 0.45),
        `route ${i} leaves the road at ${q.map((v) => v.toFixed(1))}`
      );
      assert.ok(!onSlab(PLAN, q), `route ${i} drives over a sidewalk at ${q.map((v) => v.toFixed(1))}`);
      assert.ok(insideHighway(q[0], q[1]) || fromHighway(q[0], q[1]) < HIGHWAY_HALF || stadiumWay(q) || airportWay(q) || crestWay(q) || docksWay(q) || ironWay(q) || lot9Way(q) || endsWay(q) || cornerWay(q) || exitWay(q) || ruralWay(q), `route ${i} goes out past the highway at ${q.map((v) => v.toFixed(1))}`);
    }
});

test('between them the routes drive every street that goes anywhere, each way (an avenue in one lane or the other)', () => {
  const all = ROUTES.flatMap((r) => points(r, 0.5));
  const grid = new Map<string, { at: Pt; dir: Pt }[]>();
  const cell = (x: number, z: number) => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
  for (const p of all) {
    const k = cell(...p.at);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k)!.push(p);
  }
  const driven = (q: Pt, u: Pt) => {
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (const p of grid.get(`${Math.floor(q[0] / 10) + dx},${Math.floor(q[1] / 10) + dz}`) ?? [])
          if (Math.hypot(p.at[0] - q[0], p.at[1] - q[1]) < 0.9 && p.dir[0] * u[0] + p.dir[1] * u[1] > 0.9) return true;
    return false;
  };
  /** Either lane of an avenue that way: the other lane is LANE across (or two, where a planted median pushes them out: routes.ts `wide()`) */
  const drivenSide = (q: Pt, u: Pt) => [-2, -1, 1, 2].some((k) => driven([q[0] - u[1] * 1.7 * k, q[1] + u[0] * 1.7 * k], u));
  let checked = 0;
  // (Sunridge's cul-de-sacs go nowhere: no traffic down them, as Crestmont's spurs)
  for (const s of roads.filter((s) => !s.id.startsWith('sun-court')))
    for (const lane of lanePaths(s)) {
      const pts = lane.dir === 1 ? lane.pts : [...lane.pts].reverse();
      const street = { ...s, pts };
      const len = streetLength(street);
      for (let d = 0; d <= len; d += 6) {
        let at: Pt = pts[0];
        let u: Pt = [1, 0];
        // The point d along the lane and the way it runs there
        let run = 0;
        for (let i = 1; i < pts.length; i++) {
          const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          if (run + l >= d) {
            const f = (d - run) / (l || 1);
            at = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
            u = [(pts[i][0] - pts[i - 1][0]) / l, (pts[i][1] - pts[i - 1][1]) / l];
            break;
          }
          run += l;
        }
        // Only where it goes anywhere (inside the highway, or out to the stadium) and away from the junctions, where cars turn
        if (!insideHighway(at[0], at[1]) && fromHighway(at[0], at[1]) > 1 && !stadiumWay(at) && !airportWay(at)) continue;
        // (and between two of its junctions: past its last it runs on under the raised highway to the world's edge, a
        // dead end with no traffic, docs/highway-plan.md Phase 2)
        if (!s.loop) {
          const alongs = JUNCTIONS.filter((j) => j.streets.some((x) => x.id === s.id)).map((j) => alongPts(pts, j.at));
          if (!alongs.length || d < Math.min(...alongs) - 1 || d > Math.max(...alongs) + 1) continue;
        }
        if (JUNCTIONS.some((j) => Math.hypot(at[0] - j.at[0], at[1] - j.at[1]) < 14)) continue;
        // (and on Kart Road west along the kart park's loop: its cars leave the loop at its west end)
        if (s.id === 'kart-road' && lane.dir === -1 && at[0] > K_LOOP.x0) continue;
        // (and on Cargo Road west along the truck yard's loop: its cars leave the loop at its west end)
        if (s.id === 'airport-cargo' && lane.dir === -1 && at[0] > CARGO_ROAD.loopX) continue;
        checked++;
        // (an avenue's either lane that way: the lane a car keeps to depends on its next turn; a planted median wider than
        // the usual pushes both out, routes.ts wide())
        const w = s.median ? (s.median - MEDIAN) / 2 : 0;
        const q: Pt = [at[0] - u[1] * w, at[1] + u[0] * w];
        assert.ok(driven(q, u) || (s.lanes === 2 && drivenSide(q, u)), `nobody drives ${s.id} (${lane.dir === 1 ? 'with' : 'against'} its points) at ${at.map((v) => v.toFixed(1))}`);
      }
    }
  assert.ok(checked > 500);
});

test('the highway all the way round, both ways, in each of its three lanes, up on its deck: no lights on the way round (docs/highway-plan.md Phases 2 and 3, docs/exits-plan.md Phase 3c)', () => {
  const hw = PLAN.streets.find((s) => s.kind === 'highway')!;
  // (all along it: its points every half tile, not only its corners, which a straight run across town would hide)
  const round = ROUTES.filter((r) => points(r, 2).every(({ at: p }) => Math.abs(fromHighway(p[0], p[1])) < HIGHWAY_HALF));
  assert.equal(round.length, RING_ROUTES);
  assert.deepEqual(round, ROUTES.slice(0, RING_ROUTES));
  // (three lanes each way: each loop a lane's own distance out from the centre line, the third the deck's widening)
  const outs = round.map((r) => Math.round(Math.abs(fromHighway(r.pts[0][0], r.pts[0][1])) * 100) / 100).sort((a, b) => a - b);
  assert.deepEqual(outs, [1.15, 1.15, 2.85, 2.85, 4.55, 4.55]);
  for (const r of round) assert.ok(r.deck && Math.abs(r.len - streetLength(hw)) < 40, `${r.len} round the highway`);
  // (their only stops are where the exits' ramps leave or join the deck: unlit merges, docs/highway-plan.md Phase 3)
  for (const r of round) assert.ok(r.stops.every((s) => s.j.merge && !s.j.lit));
  assert.ok(round.some((r) => r.stops.length > 0), 'the outer lanes pass the merges');
  // ...and nothing else on the deck
  assert.ok(ROUTES.slice(RING_ROUTES).every((r) => !r.deck));
});

test("the diagonals' routes stop at both ends: the ring corner and the lit junction, which runs three phases", () => {
  // (the cars' diagonals: the south-west one is a promenade, docs/emporium-plan.md Phase 1)
  for (const d of DIAGONALS.filter((q) => !q.walk)) {
    const ends = JUNCTIONS.filter((j) => j.streets.some((s) => s.id === d.id));
    assert.equal(ends.length, 2);
    const lit = ends.find((j) => j.lit)!;
    assert.ok(lit.three, `${d.id} meets a lit junction with three phases`);
    // Down the diagonal both ways, passing both its ends: into each end along the diagonal (its own phase)
    for (const into of ends) assert.ok(ROUTES.some((r) => ends.every((j) => r.stops.some((s) => s.j === j)) && r.stops.some((s) => s.j === into && s.phase === 'd')), `${d.id} into ${into.ix}`);
  }
});

test('spots to put a car back on the road are on their routes, clear of the junctions', () => {
  assert.ok(SPOTS.length > 1000);
  for (const s of SPOTS) {
    const r = ROUTES[s.r];
    const q = pointOn(r, s.p, 0).at;
    assert.ok(Math.hypot(q[0] - s.x, q[1] - s.z) < 1e-6);
    assert.ok(!r.stops.some((t) => s.p > t.enter - 3 && s.p < t.exit + 2));
  }
});

test('the lights: one way green at a time, and every way gets its turn', () => {
  for (const j of JUNCTIONS.filter((j) => j.lit)) {
    const phases: Phase[] = j.three ? ['x', 'z', 'd'] : ['x', 'z'];
    const seen = new Set<Phase>();
    for (let t = 0; t < 60; t += 0.25) {
      const green = phases.filter((p) => lightState(j, p, t) !== 'r');
      assert.ok(green.length <= 1, `two ways open at junction ${j.ix} at ${t}`);
      for (const p of phases) if (lightState(j, p, t) === 'g') seen.add(p);
    }
    assert.equal(seen.size, phases.length, `junction ${j.ix} never lets every way go`);
  }
});

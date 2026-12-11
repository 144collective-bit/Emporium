// The brook done up (brookdress.ts; docs/brook-plan.md, the owner's pick, 2026-12-10): its stones, lilies, ducks and
// stepping stones in the water; its reeds, beaches and shallows at the water's edge; its trees on the banks, off the
// hedges, the fence and the path; nothing of it on a road, the allotments, the rec ground or the rec's footbridge; the
// stepping stones a stride apart, reached by a path from Church Road's field gate and on along the south bank to the
// rec; Southfold Lane's bridge faced each side; its people by day, on the land, out of the solids; all of it in its
// lazy district's land.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANGLER,
  BEACHES,
  BRIDGE_FACES,
  BRIDGE_PIERS,
  BROOK_DRESS_SOLIDS,
  BROOK_IDLE,
  BROOK_MOVERS,
  CLUMPS,
  DUCKS,
  FIELD_GATE,
  HERON,
  LILIES,
  PATH_N,
  PATH_S,
  SHALLOWS,
  STEPS,
  STONES,
  TREES,
  WATER,
} from '../src/scripts/city3d/brookdress';
import { BRIDGES, BROOK, BROOK_HALF, BROOK_LAND, CHURCH_ROAD, LOT9_EDGE, REC, SOUTH_STREETS, type Pt } from '../src/scripts/city3d/south';
import { ALLOTMENTS } from '../src/scripts/city3d/council';
import { BRIDGE as REC_BRIDGE, REC_SOLIDS } from '../src/scripts/city3d/rec';
import { FIELD_HEDGES } from '../src/scripts/city3d/fieldhedges';
import { LAZY_DISTRICTS } from '../src/scripts/city3d/districts';
import { southLift } from '../src/scripts/city3d/southground';
import { keptOff } from '../src/scripts/city3d/landuse';
import { moment } from '../src/scripts/city3d/parklife';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';
import type { Box } from '../src/scripts/city3d/solids';

const near = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const fromBrook = (p: Pt) => distTo(BROOK, p);
const hitsIn = (list: Box[], p: Pt, r = 0.18) => list.some((b) => p[0] > b[0] - r && p[0] < b[2] + r && p[1] > b[1] - r && p[1] < b[3] + r);
const inRect = (r: readonly number[], p: Pt) => p[0] >= r[0] && p[0] <= r[2] && p[1] >= r[1] && p[1] <= r[3];
const offRoads = (p: Pt, m = 0) => SOUTH_STREETS.every((s) => distTo(s.pts, p) > s.half + m);
const onRecBridge = (p: Pt, m = 0.5) => Math.abs(p[0] - REC_BRIDGE.x) < REC_BRIDGE.half + m && p[1] > REC_BRIDGE.z0 - m && p[1] < REC_BRIDGE.z1 + m;
const STEMS = CLUMPS.flatMap((c) => c.stems.map((s) => s.p));
const BANK_THINGS: Pt[] = [...STEMS, ...BEACHES.flatMap((b) => b.ring), ...TREES.map((t) => t.at)];
const WATER_THINGS: Pt[] = [...STONES.map((s) => s.at), ...LILIES.map((l) => l.at), ...DUCKS.map((d) => d.at), ...STEPS.map((s) => s.at), HERON.at];
const SHALLOW_PTS: Pt[] = SHALLOWS.flatMap((s) => [...s.edge, ...s.inner]);
const PATHS: Pt[] = [...PATH_N, ...PATH_S];

test('there is plenty of it, and a mix', () => {
  assert.ok(STONES.length >= 20, `${STONES.length} stones`);
  assert.ok(CLUMPS.length >= 50 && CLUMPS.some((c) => c.rush) && CLUMPS.some((c) => !c.rush), `${CLUMPS.length} clumps`);
  assert.ok(BEACHES.length >= 3, `${BEACHES.length} beaches`);
  assert.ok(LILIES.length >= 10 && LILIES.some((l) => l.flower), `${LILIES.length} lilies`);
  assert.ok(TREES.some((t) => t.kind === 'willow') && TREES.some((t) => t.kind === 'alder') && TREES.length >= 5, `${TREES.length} trees`);
  assert.ok(DUCKS.length >= 6 && DUCKS.some((d) => d.drake) && DUCKS.some((d) => !d.drake), `${DUCKS.length} ducks`);
  assert.ok(SHALLOWS.length >= 2);
  assert.equal(STEPS.length, 5);
});

test('all of it in its lazy district, which loads it', () => {
  const d = LAZY_DISTRICTS.find((q) => q.id === 'brook');
  assert.ok(d, 'no brook district');
  assert.deepEqual(d.rect, BROOK_LAND);
  for (const p of [...BANK_THINGS, ...WATER_THINGS, ...SHALLOW_PTS, ...PATHS, ...BRIDGE_PIERS, ...BRIDGE_FACES.flatMap((f) => [f.a, f.c])]) assert.ok(inRect(BROOK_LAND, p), `${p} outside the brook's land`);
});

test('what lies in the water is in it', () => {
  for (const s of STONES) assert.ok(fromBrook(s.at) + s.r < BROOK_HALF + 0.05, `a stone at ${s.at}`);
  for (const l of LILIES) assert.ok(fromBrook(l.at) + l.r < BROOK_HALF, `a lily at ${l.at}`);
  for (const d of DUCKS) assert.ok(fromBrook(d.at) < BROOK_HALF - 0.1, `a duck at ${d.at}`);
  for (const s of STEPS) assert.ok(fromBrook(s.at) < BROOK_HALF, `a stepping stone at ${s.at}`);
  assert.ok(fromBrook(HERON.at) < BROOK_HALF, 'the heron on dry land');
  for (const s of [...STONES, ...STEPS]) assert.ok(s.top > WATER, 'a stone under the water');
  // (the shallows at the water's edge, inside it)
  for (const p of SHALLOW_PTS) assert.ok(fromBrook(p) < BROOK_HALF, `the shallows out of the water at ${p}`);
});

test('the reeds at the water\'s edge, the beaches on the bank, the trees back from the water', () => {
  for (const c of CLUMPS) assert.ok(fromBrook(c.at) > BROOK_HALF - 0.05 && fromBrook(c.at) < BROOK_HALF + 0.65, `a clump at ${c.at}`);
  for (const b of BEACHES) for (const p of b.ring) assert.ok(fromBrook(p) > BROOK_HALF - 0.35 && fromBrook(p) < BROOK_HALF + 1.5, `a beach at ${p}`);
  for (const t of TREES) assert.ok(fromBrook(t.at) > BROOK_HALF + 2 && fromBrook(t.at) < BROOK_HALF + 4, `a tree at ${t.at}`);
  for (let i = 0; i < TREES.length; i++) for (let j = i + 1; j < TREES.length; j++) assert.ok(near(TREES[i].at, TREES[j].at) > 10, 'two trees together');
});

test('nothing of it on a road, the allotments, the rec ground or the rec\'s footbridge', () => {
  for (const p of [...BANK_THINGS, ...WATER_THINGS, ...SHALLOW_PTS]) {
    assert.ok(offRoads(p, 2), `on a road at ${p}`);
    assert.ok(!inside(ALLOTMENTS, p), `on the allotments at ${p}`);
    assert.ok(!inside(REC, p), `on the rec at ${p}`);
    assert.ok(!onRecBridge(p), `under the rec's footbridge at ${p}`);
  }
  for (const p of PATHS) {
    assert.ok(!inside(ALLOTMENTS, p) && !inside(REC, p), `the path on the allotments or the rec at ${p}`);
    assert.ok(offRoads(p) || near(p, FIELD_GATE) < 3, `the path on a road at ${p}`);
  }
});

test('the trees off the hedges, the fence and the path', () => {
  for (const t of TREES) {
    assert.ok(FIELD_HEDGES.every((h) => distTo(h, t.at) > 2.5), `a tree in a hedge at ${t.at}`);
    assert.ok(distTo(LOT9_EDGE, t.at, true) > 3, `a tree on Lot 9's fence at ${t.at}`);
    assert.ok(distTo(PATH_N, t.at) > 2 && distTo(PATH_S, t.at) > 2, `a tree on the path at ${t.at}`);
  }
});

test('the stepping stones a stride apart, reached from Church Road\'s field gate and on to the rec', () => {
  // (in a line across, each within a stride of the next, from bank to bank)
  const sorted = [...STEPS].sort((a, b) => distTo(PATH_N, a.at) - distTo(PATH_N, b.at));
  for (let i = 1; i < sorted.length; i++) assert.ok(near(sorted[i].at, sorted[i - 1].at) < 0.7, 'a stride too long');
  assert.ok(near(sorted[0].at, PATH_N[PATH_N.length - 1]) < 1.2, 'the north bank a stride from the first stone');
  assert.ok(near(sorted[sorted.length - 1].at, PATH_S[0]) < 1.2, 'the south bank a stride from the last stone');
  // (the gate a gap in the hedge along Church Road, the path through it, onto the road's edge)
  assert.ok(FIELD_HEDGES.every((h) => distTo(h, FIELD_GATE) > 1), 'no gap at the gate');
  assert.ok(distTo(CHURCH_ROAD.pts, FIELD_GATE) < CHURCH_ROAD.half + 4, 'the gate not by Church Road');
  // (the path never through a hedge, never in the water: across only on the stones)
  for (const p of PATHS) {
    assert.ok(FIELD_HEDGES.every((h) => distTo(h, p) > 0.9), `the path through a hedge at ${p}`);
    assert.ok(fromBrook(p) > BROOK_HALF + 0.4, `the path in the water at ${p}`);
  }
  // (its far end at the rec's corner, clear of its railing and goals)
  const end = PATH_S[PATH_S.length - 1];
  assert.ok(distTo(REC, end, true) < 3, 'the path stops short of the rec');
  for (const p of PATHS) assert.ok(!hitsIn([...REC_SOLIDS, ...BROOK_DRESS_SOLIDS], p, 0.3), `the path through something at ${p}`);
});

test("Southfold Lane's bridge faced either side, a pier at each end of each parapet", () => {
  assert.equal(BRIDGE_FACES.length, 2 * BRIDGES.length);
  assert.equal(BRIDGE_PIERS.length, 4 * BRIDGES.length);
  for (const f of BRIDGE_FACES) {
    assert.ok(fromBrook(f.mid) < 0.6, 'an arch off the brook');
    assert.ok(Math.abs(Math.hypot(...f.out) - 1) < 1e-6);
    // (across the water and its banks)
    assert.ok(near(f.a, f.c) > 2 * BROOK_HALF + 2);
  }
  const [a, b] = BRIDGE_FACES;
  // (one each side of the road, facing away from it)
  assert.ok((a.out[0] * (a.mid[0] - b.mid[0]) + a.out[1] * (a.mid[1] - b.mid[1])) > 0);
  assert.ok((b.out[0] * (b.mid[0] - a.mid[0]) + b.out[1] * (b.mid[1] - a.mid[1])) > 0);
});

test('its people by day, on the land and out of the solids; the walker along the path', () => {
  assert.equal(BROOK_IDLE.length, 3);
  for (const p of BROOK_IDLE) {
    assert.ok(p.when!(12) && !p.when!(23), 'out at night');
    assert.ok(Math.abs(p.y! - (0.15 + southLift(p.x, p.z))) < 1e-6, 'off the ground');
    assert.ok(fromBrook([p.x, p.z]) > BROOK_HALF + 0.5, `in the water at ${p.x}, ${p.z}`);
    assert.ok(!hitsIn(BROOK_DRESS_SOLIDS, [p.x, p.z]));
  }
  // (the angler on the bank, facing the water)
  const f: Pt = [Math.sin(ANGLER.yaw), Math.cos(ANGLER.yaw)];
  const ahead: Pt = [ANGLER.at[0] + f[0] * 2.1, ANGLER.at[1] + f[1] * 2.1];
  assert.ok(fromBrook(ahead) < 0.4, 'the angler facing away');
  const m = moment();
  for (const w of BROOK_MOVERS)
    for (let t = 0; t < 1200; t += 3) {
      w.at(t, m);
      const p: Pt = [m.x, m.z];
      assert.ok(distTo(PATH_S, p) < 0.05, `the walker off the path at ${p}`);
      assert.ok(Math.abs(m.y - (0.15 + southLift(m.x, m.z))) < 1e-6);
    }
});

test("the countryside's trees keep off the path and the waterside trees", () => {
  assert.ok(near(FIELD_GATE, PATH_N[0]) < 0.6, 'the path not from the field gate');
  for (const p of PATHS) assert.ok(keptOff(p[0], p[1]) !== null, `a tree could stand on the path at ${p}`);
  for (const t of TREES) assert.ok(keptOff(t.at[0], t.at[1]) !== null && keptOff(t.at[0] + 2.5, t.at[1]) !== null, `a tree could stand by ${t.at}`);
});

test('a solid trunk for each tree', () => {
  assert.equal(BROOK_DRESS_SOLIDS.length, TREES.length);
  for (const t of TREES) assert.ok(hitsIn(BROOK_DRESS_SOLIDS, t.at, 0));
});

// The allotments done up (allotdress.ts; docs/allotments-plan.md, the owner's ask): something growing in every bed,
// neighbours different, the crops off the sheds' ends; the butts and chairs on their own beds, clear of their sheds;
// the chip path inside the fence and between the beds; the gate on the east end, its way in clear; the bays, trough,
// board and barrow inside the fence, off the beds and the path, apart; its people inside the fence, out of every
// solid, by day only (but the walker), the walker on the path with their feet on the land; phones get half.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALLOTMENTS, ALLOTMENT_GATE, ALLOTMENT_SOLIDS, PLOTS } from '../src/scripts/city3d/council';
import {
  ALLOT_DRESS_SOLIDS,
  ALLOT_IDLE,
  ALLOT_MOVERS,
  BARROW,
  BEDS,
  BUTT_R,
  CHIP_HALF,
  CHIP_PATH,
  COMPOST,
  CROPS,
  EAST_RUNS,
  GATE_LEAF,
  GATE_POSTS,
  INWARD,
  NOTICEBOARD,
  PATH_LEN,
  SHEDS,
  TROUGH,
  alongPath,
  at,
} from '../src/scripts/city3d/allotdress';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';
import { southLift } from '../src/scripts/city3d/southground';
import { moment } from '../src/scripts/city3d/parklife';
import type { Pt } from '../src/scripts/city3d/south';

type R = readonly number[];
const corners = (r: R): Pt[] => [
  [r[0], r[1]],
  [r[2], r[1]],
  [r[2], r[3]],
  [r[0], r[3]],
];
const inBox = (b: R, x: number, z: number, m = 0) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
const SOLID = [...ALLOTMENT_SOLIDS, ...ALLOT_DRESS_SOLIDS];
const onBed = (p: Pt, m = 0) => PLOTS.some((pl) => inside(pl.ring, p) || (m > 0 && distTo(pl.ring, p, true) < m));
const d = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('every bed grows something, neighbours different, the crops short of a shed', () => {
  assert.equal(BEDS.length, PLOTS.length);
  for (const b of BEDS) assert.ok(CROPS.includes(b.crop), `a bed growing ${b.crop}`);
  assert.ok(new Set(BEDS.map((b) => b.crop)).size >= 4, 'at least four crops');
  for (let i = 1; i < BEDS.length; i++) assert.notEqual(BEDS[i].crop, BEDS[i - 1].crop, `beds ${i - 1} and ${i} the same`);
  for (const b of BEDS) {
    assert.ok(b.grow > 0.6 && b.grow <= b.frame.wid - 0.3 + 1e-9, 'a bed with no room to grow');
    // (a shed stands 0.8 in from the bed's far end, 1.1 deep: its front 1.35 in, a chair before it)
    if (b.plot.shed) assert.ok(b.grow < b.frame.wid - 1.35 - 0.5, 'crops under a shed or its chair');
  }
});

test("the sheds' butts and chairs on their own beds, clear of their sheds", () => {
  assert.equal(SHEDS.length, PLOTS.filter((p) => p.shed).length);
  for (const s of SHEDS) {
    const ring = PLOTS.find((p) => p.shed === s.at)!.ring;
    assert.ok(inside(ring, s.butt) && distTo(ring, s.butt, true) >= BUTT_R - 0.05, 'a butt off its bed');
    assert.ok(d(s.butt, s.at) > 0.65 + BUTT_R, 'a butt in its shed');
    if (s.chair) {
      assert.ok(inside(ring, s.chair), 'a chair off its bed');
      assert.ok(d(s.chair, s.at) > 0.55 + 0.3, 'a chair in its shed');
    }
  }
  assert.ok(SHEDS.some((s) => s.chair) && SHEDS.some((s) => !s.chair), 'chairs outside some sheds, not all');
});

test('the chip path inside the fence, between the beds, to the gate', () => {
  assert.ok(PATH_LEN > 25, `a path only ${PATH_LEN.toFixed(1)} long`);
  assert.ok(d(CHIP_PATH[CHIP_PATH.length - 1], ALLOTMENT_GATE) < 0.01, 'the path not to the gate');
  for (let s = 0; s <= PATH_LEN; s += 0.25) {
    const { p } = alongPath(s);
    assert.ok(inside(ALLOTMENTS, p), `the path outside the fence at ${p}`);
    assert.ok(!onBed(p, CHIP_HALF - 0.12), `the path over a bed at ${p}`);
    for (const b of SOLID) assert.ok(!inBox(b, p[0], p[1], 0.05), `a solid on the path at ${p}`);
  }
});

test('the east end fenced with a gate, its leaf in, its way in clear', () => {
  for (const p of GATE_POSTS) assert.ok(d(p, ALLOTMENT_GATE) < 0.8, 'a gate post away from the gate');
  assert.ok(d(EAST_RUNS[0][1], EAST_RUNS[1][0]) > 1.2, 'no gap for the gate');
  assert.ok(inside(ALLOTMENTS, GATE_LEAF[1]), 'the open leaf outside the fence');
  for (let u = 0.3; u <= 4; u += 0.25) {
    const p: Pt = [ALLOTMENT_GATE[0] + INWARD[0] * u, ALLOTMENT_GATE[1] + INWARD[1] * u];
    for (const b of SOLID) assert.ok(!inBox(b, p[0], p[1], 0.35), `the way in blocked ${u.toFixed(2)} in`);
  }
});

test('the bays, trough, board and barrow inside the fence, off the beds and the path, apart', () => {
  const spots = { COMPOST, TROUGH, NOTICEBOARD, BARROW };
  for (const [k, s] of Object.entries(spots)) {
    assert.ok(inside(ALLOTMENTS, s.at), `the ${k} outside the fence`);
    assert.ok(!onBed(s.at, Math.max(...s.half)), `the ${k} on a bed`);
    assert.ok(distTo(CHIP_PATH, s.at) > CHIP_HALF + Math.min(...s.half), `the ${k} on the path`);
    assert.ok(d(s.at, ALLOTMENT_GATE) < 9, `the ${k} far from the gate`);
  }
  const list = Object.values(spots);
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++)
      assert.ok(d(list[i].at, list[j].at) > Math.hypot(...list[i].half) + Math.hypot(...list[j].half), 'two things on each other');
  // (solids are boxes square to the world round things stood at an angle: a corner may reach a little past the fence)
  for (const b of ALLOT_DRESS_SOLIDS) {
    assert.ok(inside(ALLOTMENTS, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]), 'a solid outside the fence');
    for (const p of corners(b)) assert.ok(inside(ALLOTMENTS, p) || distTo(ALLOTMENTS, p, true) < 0.5, `a solid well outside the fence at ${p}`);
  }
});

test('its people inside the fence and out of every solid; by day, but the walker on the path all day; phones get half', () => {
  for (const p of ALLOT_IDLE) {
    assert.ok(inside(ALLOTMENTS, [p.x, p.z]), 'someone outside the fence');
    for (const b of SOLID) assert.ok(!inBox(b, p.x, p.z, 0.15), `someone in a solid at ${p.x},${p.z}`);
    assert.ok(p.when?.(12) && !p.when?.(23), 'someone there at night or not by day');
    assert.ok(Number.isFinite(p.y), 'someone with no height');
    if (p.act !== 'sit') assert.ok(!onBed([p.x, p.z]), 'someone stood in a bed');
  }
  for (let i = 0; i < ALLOT_IDLE.length; i++)
    for (let j = i + 1; j < ALLOT_IDLE.length; j++) assert.ok(d([ALLOT_IDLE[i].x, ALLOT_IDLE[i].z], [ALLOT_IDLE[j].x, ALLOT_IDLE[j].z]) > 0.5, 'two people in one spot');
  assert.ok(
    ALLOT_IDLE.some((p) => p.act === 'sit'),
    'nobody sat outside a shed',
  );
  const m = moment();
  for (const w of ALLOT_MOVERS)
    for (let t = 0; t < 400; t += 0.7) {
      w.at(t, m);
      assert.ok(inside(ALLOTMENTS, [m.x, m.z]), `the walker outside the fence at ${t}`);
      assert.ok(!onBed([m.x, m.z]), `the walker in a bed at ${t}`);
      assert.ok(distTo(CHIP_PATH, [m.x, m.z]) < 0.01, `the walker off the path at ${t}`);
      assert.ok(Math.abs(m.y - (0.15 + southLift(m.x, m.z))) < 1e-9, 'the walker off the land');
      for (const b of SOLID) assert.ok(!inBox(b, m.x, m.z, 0.15), `the walker in a solid at ${t}`);
    }
  assert.equal(ALLOT_IDLE.filter((_, i) => i % 2 === 0).length, Math.ceil(ALLOT_IDLE.length / 2));
});

test("a bed's frame: its corner, along and across", () => {
  const b = BEDS[0];
  const [a, c, , e] = b.plot.ring;
  assert.ok(d(at(b.frame, 0, 0), a) < 1e-9 && d(at(b.frame, b.frame.len, 0), c) < 1e-9 && d(at(b.frame, 0, b.frame.wid), e) < 1e-9);
});

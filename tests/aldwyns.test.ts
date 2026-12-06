// St Aldwyn's (aldwyns.ts; docs/south-plan.md Phase 3b, the owner's call: Victorian Gothic): the church laid east to
// west in its churchyard on the hilltop, its spire's tip 22.5 over its base; the lychgate on the churchyard's north edge
// in line with the porch, the path from Church Road through it to the porch door clear of everything; the graves and
// yews in the churchyard, off the path and clear of the church; nothing solid in the way in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHANCEL, CHURCH_BASE, CHURCH_LOW, CHURCH_PATH, CHURCH_SOLIDS, DOOR_SPOT, LYCHGATE, NAVE, PARTS, PATH_W, PORCH, PORCH_DOOR, SPIRE_TIP, TOWER } from '../src/scripts/city3d/aldwyns';
import { BENCH_L, CHURCHYARD_SOLIDS, FLOWER_BED, GRAVE_DRESS, GRAVES, YARD_BENCH, YARD_EDGE, YARD_PATH, YARD_PATH_W, YARD_WALL, YEWS } from '../src/scripts/city3d/churchyard';
import { FOOTPATHS, SOUTH_STREETS, type Pt } from '../src/scripts/city3d/south';
import { ALLEYS, HOUSES, houseFoot, plotOf } from '../src/scripts/city3d/southterraces';
import { GARDENS } from '../src/scripts/city3d/southgardens';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';
import { HILL_H } from '../src/scripts/city3d/southground';

const STREETS = PLAN.streets.filter((s) => s.kind !== 'highway' && s.kind !== 'ramp');
const offStreet = (p: Pt) => Math.min(...STREETS.map((s) => distToStreet(s, p) - s.half - 0.8));
const corners = (r: number[]): Pt[] => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const inBox = (b: readonly number[], x: number, z: number, m = 0) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;

test('the church in its churchyard on the hilltop: tower west, nave, chancel east, the porch north; its spire 22.5', () => {
  for (const r of [NAVE, CHANCEL, TOWER, PORCH]) for (const p of corners(r)) assert.ok(inside(YARD_EDGE, p), `a part at ${p} out of the churchyard`);
  assert.ok(TOWER[2] <= NAVE[0] && CHANCEL[0] >= NAVE[2], 'tower west, chancel east');
  assert.ok(CHANCEL[3] - CHANCEL[1] < NAVE[3] - NAVE[1], 'the chancel narrower');
  assert.ok(PORCH[3] <= NAVE[1] + 1e-9, 'the porch on the north side');
  assert.equal(SPIRE_TIP, 22.5);
  assert.ok(CHURCH_BASE > HILL_H * 0.7, 'up on the hill');
  assert.ok(CHURCH_BASE - CHURCH_LOW < 0.8, 'level enough a plinth takes it');
  for (const h of HOUSES) for (const p of houseFoot(h)) assert.ok(!inside(YARD_EDGE, p), `${h.id} in the churchyard`);
});

test('the way in: Church Road, the lychgate, the path to the porch door, clear of the houses, graves and anything solid', () => {
  assert.ok(Math.abs(LYCHGATE.at[0] - PORCH_DOOR[0]) < 0.5, 'the lychgate in line with the porch');
  assert.ok(distTo(YARD_EDGE, LYCHGATE.at, true) < 0.15, "the lychgate on the churchyard's edge");
  assert.ok(offStreet(CHURCH_PATH[0]) < 0.3 && offStreet(CHURCH_PATH[0]) > -0.9, 'the path from the sidewalk');
  assert.ok(Math.hypot(CHURCH_PATH[1][0] - PORCH_DOOR[0], CHURCH_PATH[1][1] - PORCH_DOOR[1]) < 0.8, 'to the porch door');
  for (let k = 0; k <= 20; k++) {
    const p: Pt = [CHURCH_PATH[0][0] + ((CHURCH_PATH[1][0] - CHURCH_PATH[0][0]) * k) / 20, CHURCH_PATH[0][1] + ((CHURCH_PATH[1][1] - CHURCH_PATH[0][1]) * k) / 20];
    for (const h of HOUSES) assert.ok(!inside(houseFoot(h), p), `the path through ${h.id}`);
    for (const b of [...CHURCH_SOLIDS, ...CHURCHYARD_SOLIDS]) assert.ok(!inBox(b, p[0], p[1], 0.25), `the path blocked at ${p}`);
  }
  assert.ok(!CHURCH_SOLIDS.some((b) => inBox(b, DOOR_SPOT[0], DOOR_SPOT[1], 0.3)), 'the door spot blocked');
});

test('the graves and yews: in the churchyard, off the path, clear of the church', () => {
  assert.ok(GRAVES.length > 40, `${GRAVES.length} graves`);
  for (const [x, z] of GRAVES) {
    assert.ok(inside(YARD_EDGE, [x, z]) && distTo(YARD_EDGE, [x, z], true) > 1.2, 'a grave out of the churchyard or against its wall');
    assert.ok(distTo(CHURCH_PATH, [x, z]) > PATH_W / 2 + 0.4, 'a grave on the path');
    assert.ok(!CHURCH_SOLIDS.some((b) => inBox(b, x, z, 0.8)), 'a grave against the church');
  }
  assert.ok(GRAVES.some((g) => g[3] === 1) && GRAVES.some((g) => g[3] === 2));
  assert.ok(YEWS.length >= 3);
  for (const [x, z] of YEWS) assert.ok(inside(YARD_EDGE, [x, z]) && distTo(CHURCH_PATH, [x, z]) > 1.2, 'a yew on the path or out of the yard');
});

test("the churchyard's new ground dressed: graves and a yew in the south-east, none on another, the first rows kept", () => {
  // (the ground the walled churchyard took in past its first south edge, z 474 or so)
  const south = GRAVES.filter(([, z]) => z > 473.8);
  assert.ok(south.length >= 10, `${south.length} graves on the new ground`);
  assert.ok(YEWS.some(([x, z]) => z > 475 && x > -212 && x < -200), 'no yew in the south-east corner');
  assert.equal(GRAVES.length, 87);
  // the first rows stand where they stood
  assert.deepEqual(GRAVES[0].map((v) => +v.toFixed(3)), [-195.978, 453.407, 0.018, 0]);
  for (let i = 0; i < GRAVES.length; i++)
    for (let j = i + 1; j < GRAVES.length; j++)
      assert.ok(Math.abs(GRAVES[i][0] - GRAVES[j][0]) > 0.5 || Math.abs(GRAVES[i][1] - GRAVES[j][1]) > 0.8, 'two graves on one spot');
  for (const [x, z] of GRAVES) for (const [yx, yz] of YEWS) assert.ok(Math.hypot(x - yx, z - yz) > 1.6, 'a grave under a yew');
});

test("the churchyard's wall: round its edge, open at the lychgate, clear of every house", () => {
  assert.ok(YARD_WALL.length > 20);
  for (const [p, q] of YARD_WALL) {
    assert.ok(distTo(YARD_EDGE, p, true) < 0.05 && distTo(YARD_EDGE, q, true) < 0.05, 'a wall off the edge');
    assert.ok(Math.hypot((p[0] + q[0]) / 2 - LYCHGATE.at[0], (p[1] + q[1]) / 2 - LYCHGATE.at[1]) > LYCHGATE.w / 2 - 0.3, 'the wall across the lychgate');
  }
});

test('the churchyard fitted to the rows round it: its wall just past their alleys, over no yard, alley or house', () => {
  // (its edge's points, and points along each of its sides, kept off everyone's plot, alley and house)
  const along: Pt[] = YARD_EDGE.flatMap((a, i) => {
    const c = YARD_EDGE[(i + 1) % YARD_EDGE.length];
    const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.25);
    return Array.from({ length: n }, (_, k): Pt => [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
  });
  const near = HOUSES.filter((h) => plotOf(h).some((p) => distTo(YARD_EDGE, p, true) < 8));
  assert.ok(near.length >= 13, `${near.length} houses round it`);
  for (const h of near) {
    const alley = ALLEYS.find((a) => a.house === h.id);
    for (const ring of [plotOf(h), houseFoot(h), ...(alley ? [alley.poly] : [])]) {
      assert.ok(!ring.some((p) => inside(YARD_EDGE, p) && distTo(YARD_EDGE, p, true) > 0.02), `${h.id} reaches into the churchyard`);
      assert.ok(!along.some((p) => inside(ring, p)), `the churchyard's wall through ${h.id}`);
    }
  }
  for (const g of GARDENS.filter((q) => near.some((h) => h.id === q.house))) for (const p of g.yard) assert.ok(!inside(YARD_EDGE, p) || distTo(YARD_EDGE, p, true) < 0.02, `${g.house}'s yard in the churchyard`);
  // (the rows that back onto it: the wall about 0.3 past their alleys' far side, no grass strip left between)
  const backing = ['house-139', 'house-140', 'house-141', 'house-142', 'house-143', 'house-144', 'house-145', 'house-147', 'house-148', 'house-149', 'house-150', 'house-151', 'house-152'];
  for (const id of backing) {
    const a = ALLEYS.find((q) => q.house === id);
    assert.ok(a, `${id} has its alley`);
    const mid: Pt = [(a.poly[2][0] + a.poly[3][0]) / 2, (a.poly[2][1] + a.poly[3][1]) / 2];
    const d = distTo(YARD_EDGE, mid, true);
    assert.ok(d > 0.1 && d < 0.6, `${id}'s alley ${d.toFixed(2)} from the wall`);
  }
  // (the lychgate on the wall's line, the path through it; nothing on a street or footpath)
  assert.ok(distTo(YARD_EDGE, LYCHGATE.at, true) < 0.15, 'the lychgate off the wall');
  assert.ok(inside(YARD_EDGE, PORCH_DOOR) || distTo(YARD_EDGE, PORCH_DOOR, true) > 1);
  for (const p of along) {
    assert.ok(SOUTH_STREETS.every((s) => distTo(s.pts, p, s.loop) > s.half + 2.5), 'the wall on a street or its sidewalk');
    assert.ok(FOOTPATHS.every((f) => distTo(f.pts, p) > 1), 'the wall across a footpath');
  }
});

test("the churchyard's corner: a bench and a flower bed by the yew, flowers on some graves, a few leaning", () => {
  const yew = YEWS[YEWS.length - 1];
  // the bench: by the yew, inside the wall, its ends clear of every grave and yew, facing into the churchyard
  const { at, yaw, face } = YARD_BENCH;
  assert.ok(Math.hypot(at[0] - yew[0], at[1] - yew[1]) < 3.5, 'the bench far from the yew');
  const t: Pt = [Math.cos(yaw), -Math.sin(yaw)];
  for (const u of [-BENCH_L / 2, 0, BENCH_L / 2])
    for (const v of [-0.25, 0.25]) {
      const p: Pt = [at[0] + t[0] * u + face[0] * v, at[1] + t[1] * u + face[1] * v];
      assert.ok(inside(YARD_EDGE, p) && distTo(YARD_EDGE, p, true) > 0.5, `the bench against the wall at ${p}`);
      assert.ok(GRAVES.every(([x, z]) => Math.hypot(x - p[0], z - p[1]) > 0.9), 'the bench on a grave');
      assert.ok(YEWS.every(([x, z]) => Math.hypot(x - p[0], z - p[1]) > 1), 'the bench in a yew');
    }
  const into: Pt = [at[0] + face[0] * 1.5, at[1] + face[1] * 1.5];
  assert.ok(distTo(YARD_EDGE, into, true) > distTo(YARD_EDGE, at, true), 'the bench faces the wall');
  // the bed: by the yew, inside the wall, clear of graves, yews and the bench
  assert.ok(Math.hypot(FLOWER_BED.at[0] - yew[0], FLOWER_BED.at[1] - yew[1]) < 5, 'the bed far from the yew');
  for (const p of FLOWER_BED.ring) {
    assert.ok(inside(YARD_EDGE, p) && distTo(YARD_EDGE, p, true) > 0.4, 'the bed against the wall');
    assert.ok(GRAVES.every(([x, z]) => Math.hypot(x - p[0], z - p[1]) > 0.6), 'the bed on a grave');
    assert.ok(YEWS.every(([x, z]) => Math.hypot(x - p[0], z - p[1]) > 1.2), 'the bed under a yew');
  }
  assert.ok(FLOWER_BED.plants.length >= 6 && FLOWER_BED.plants.every(([x, z]) => inside(FLOWER_BED.ring, [x, z])), 'a plant out of the bed');
  // the graves' dressing: one for each, flowers on some, a few leaning a little, never a chest tomb
  assert.equal(GRAVE_DRESS.length, GRAVES.length);
  const flowers = GRAVE_DRESS.filter((d) => d.flowers).length;
  const leaning = GRAVE_DRESS.filter((d) => d.lean !== 0).length;
  assert.ok(flowers > 12 && flowers < GRAVES.length / 2, `${flowers} with flowers`);
  assert.ok(leaning >= 4 && leaning < GRAVES.length / 4, `${leaning} leaning`);
  GRAVE_DRESS.forEach((d, i) => {
    assert.ok(Math.abs(d.lean) < 0.2, 'a grave leaning too far');
    if (GRAVES[i][3] === 2) assert.equal(d.lean, 0, 'a chest tomb leaning');
  });
});

test("the path to the bench: from the church path, round the church, clear of every grave, yew and the bed", () => {
  const h = YARD_PATH_W / 2;
  // it starts on the church path's edge and ends in front of the bench
  assert.ok(distTo(CHURCH_PATH, YARD_PATH[0]) < PATH_W / 2 + 0.1, 'the path not off the church path');
  const end = YARD_PATH[YARD_PATH.length - 1];
  const { at, face } = YARD_BENCH;
  const rel = (end[0] - at[0]) * face[0] + (end[1] - at[1]) * face[1];
  assert.ok(rel > 0.3 && rel < 1.2 && Math.hypot(end[0] - at[0], end[1] - at[1]) < 1.3, 'the path not in front of the bench');
  // every step of it, its full width, clear of the graves (and their flowers), the church, the yews and the bed
  for (let i = 1; i < YARD_PATH.length; i++) {
    const [a, c] = [YARD_PATH[i - 1], YARD_PATH[i]];
    const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.1);
    for (let k = 0; k <= n; k++) {
      const p: Pt = [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n];
      assert.ok(inside(YARD_EDGE, p) && distTo(YARD_EDGE, p, true) > h + 0.2, `the path against the wall at ${p}`);
      for (const q of PARTS) assert.ok(!inBox(q, p[0], p[1], h), `the path into the church at ${p}`);
      for (const [x, z, , g] of GRAVES) {
        const [hx, z0, z1] = g === 2 ? [0.55, 0.32, 0.5] : [0.32, 0.12, 0.35];
        assert.ok(!(p[0] > x - hx - h && p[0] < x + hx + h && p[1] > z - z0 - h && p[1] < z + z1 + h), `the path over a grave at ${p}`);
      }
      for (const [x, z, sc] of YEWS) assert.ok(Math.hypot(p[0] - x, p[1] - z) > sc + h, `the path through a yew at ${p}`);
      assert.ok(!inside(FLOWER_BED.ring, p) && distTo(FLOWER_BED.ring, p, true) > h, 'the path through the bed');
    }
  }
});

test('the flower bed thinned: its clumps apart, each to be seen', () => {
  const P = FLOWER_BED.plants;
  assert.ok(P.length >= 6 && P.length <= 8, `${P.length} clumps`);
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) assert.ok(Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) > 0.3, 'two clumps on one another');
  assert.ok(new Set(P.map((q) => q[2])).size >= 3, 'the bed all one colour');
});

// Aldwyn's Green's green (greendress.ts; docs/green-plan.md, the owner's pick, 2026-12-11): the open tip of the bungalows'
// block where Thorn Street, Church Road and Gate Lane meet. Its land is no garden's, no building's and off every road;
// the cross in the middle (no taller than the old roof's cap), the benches round it facing in and sat on (walk mode's
// `BENCHES`), the paths in from the roads to the ring, the posts along the roads (not the fences), the tree and the
// bunting's poles clear of them all; its people by day, on its paths and seats; all of it in its lazy district's land.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BENCH,
  BENCHES_ON_GREEN,
  BIN,
  BUNTING,
  CROSS,
  CROSS_DIMS,
  CROSS_H,
  FENCE_SIDE,
  GREEN_IDLE,
  GREEN_LAND,
  GREEN_MOVERS,
  GREEN_RING,
  GREEN_SOLIDS,
  PATHS,
  POLES,
  POLE_H,
  POSTS,
  RING,
  ROAD_SIDE,
  TREE_AT,
  TREE_SIZE,
  WALK_WAY,
  footY,
  inGreen,
  onPath,
} from '../src/scripts/city3d/greendress';
import { SOUTH_BLOCKS, SOUTH_STREETS, type Pt } from '../src/scripts/city3d/south';
import { OBSTACLES, ownerAt, plotSolids } from '../src/scripts/city3d/villageplots';
import { BENCHES } from '../src/scripts/city3d/pedestrians';
import { LAZY_DISTRICTS } from '../src/scripts/city3d/districts';
import { moment } from '../src/scripts/city3d/parklife';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';
import type { Box } from '../src/scripts/city3d/solids';

const d2 = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inLand = (p: Pt) => p[0] > GREEN_LAND[0] && p[0] < GREEN_LAND[2] && p[1] > GREEN_LAND[1] && p[1] < GREEN_LAND[3];
const inBox = (b: Box, p: Pt, m = 0) => p[0] > b[0] - m && p[0] < b[2] + m && p[1] > b[1] - m && p[1] < b[3] + m;
/** Points over the green, a half tile apart, at least `m` inside its edge */
const over = (m: number): Pt[] => {
  const out: Pt[] = [];
  for (let x = GREEN_LAND[0]; x < GREEN_LAND[2]; x += 0.5) for (let z = GREEN_LAND[1]; z < GREEN_LAND[3]; z += 0.5) if (inGreen([x, z]) > m) out.push([x, z]);
  return out;
};
const area = (r: Pt[]) => Math.abs(r.reduce((s, p, i) => s + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0) / 2);
const roadClear = (p: Pt) => Math.min(...SOUTH_STREETS.map((s) => distTo(s.pts, p) - s.half));
const b11 = SOUTH_BLOCKS.find((b) => b.id === 'south-b11')!;

test('the green is open land: in its block, no garden or building on it, off every road, about a hundred and fifty square metres', () => {
  const a = area(GREEN_RING);
  assert.ok(a > 120 && a < 170, `the green's ${a.toFixed(0)} m²`);
  const pts = over(0.15);
  assert.ok(pts.length > 250, `${pts.length} points`);
  for (const p of pts) {
    assert.ok(inside(b11.poly, p), `${p} out of the block`);
    assert.equal(ownerAt(p), null, `${p} in ${ownerAt(p)}'s garden`);
    assert.ok(!OBSTACLES.some((o) => inside(o, p)), `${p} on a building`);
    assert.ok(roadClear(p) > 0.3, `${p} on a road`);
  }
  // (the fences' side of the outline is on the fences; the rest by the roads)
  for (const p of ROAD_SIDE) assert.ok(roadClear(p) < 2.5, `${p} isn't by a road`);
});

test("the cross: in the middle, its steps clear of the edge, about three and a half tall (under the old roof's cap)", () => {
  const h = CROSS_DIMS.steps[0];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) assert.ok(inGreen([CROSS[0] + sx * h, CROSS[1] + sz * h]) > 1.5, 'a step near the edge');
  assert.ok(CROSS_H > 2.8 && CROSS_H < 4 && CROSS_H < 12.5, `${CROSS_H}`);
  assert.ok(inGreen(CROSS) > 3.5, `the cross ${inGreen(CROSS).toFixed(2)} from the edge`);
});

test('the benches face the cross from round it, off the gravel, clear of the edge; walk mode sits on them', () => {
  assert.equal(BENCHES_ON_GREEN.length, 3);
  for (const b of BENCHES_ON_GREEN) {
    const p: Pt = [b.x, b.z];
    const to = Math.atan2(CROSS[0] - b.x, CROSS[1] - b.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(to - b.ry), Math.cos(to - b.ry))) < 1e-6, 'a bench not facing the cross');
    assert.ok(!onPath(p, 0.15), `the bench at ${p} on the gravel`);
    // (its ends and its back)
    const ux = Math.cos(b.ry);
    const uz = -Math.sin(b.ry);
    for (const k of [-1, 1]) assert.ok(inGreen([b.x + ux * BENCH.half * k, b.z + uz * BENCH.half * k]) > 0.4, 'a bench end near the edge');
    assert.ok(inGreen([b.x - Math.sin(b.ry) * 0.3, b.z - Math.cos(b.ry) * 0.3]) > 0.4, "a bench's back near the edge");
    assert.ok(BENCHES.includes(b), 'not in walk mode’s benches');
    for (const o of BENCHES_ON_GREEN) if (o !== b) assert.ok(d2(p, [o.x, o.z]) > 2.5, 'benches too close');
  }
  assert.ok(inGreen(BIN) > 0.3 && !onPath(BIN, 0.1), 'the bin');
  assert.ok(Math.min(...BENCHES_ON_GREEN.map((b) => d2(BIN, [b.x, b.z]))) < 1.1, 'the bin by a bench');
});

test('the paths come in from the roads to the ring, on the green', () => {
  assert.equal(PATHS.length, 2);
  for (const [a, c] of PATHS) {
    assert.ok(inGreen(a) > 0 && inGreen(a) < 0.8, `a path's start ${inGreen(a).toFixed(2)} in`);
    assert.ok(roadClear(a) < 2.5, "a path's start not by a road");
    assert.ok(Math.abs(d2(c, CROSS) - RING.r) < 0.01, "a path's end off the ring");
    for (let t = 0; t <= 1; t += 0.05) assert.ok(inGreen([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]) > 0, 'a path off the green');
  }
  // (the ring clear of the bed round the steps)
  assert.ok(RING.r - RING.half > CROSS_DIMS.steps[0] * Math.SQRT2, 'the ring over the steps');
});

test('the white posts: along the roads a stride apart, none by the fences or across a way in', () => {
  assert.ok(POSTS.length >= 10, `${POSTS.length} posts`);
  for (const p of POSTS) {
    assert.ok(inGreen(p) > 0.2, `the post at ${p} near the edge`);
    assert.ok(distTo(ROAD_SIDE, p) < 0.6, `the post at ${p} isn't by a road`);
    assert.ok(distTo(FENCE_SIDE, p) > 0.8, `the post at ${p} by a fence`);
    assert.ok(!onPath(p, 0.1), `the post at ${p} on a path`);
    for (const o of POSTS) if (o !== p) assert.ok(d2(o, p) > 1.0, 'posts too close');
  }
});

test('the tree and the bunting’s poles clear of the cross, the benches, the paths and the fences', () => {
  const things: Pt[] = [TREE_AT, ...POLES];
  for (const p of things) {
    assert.ok(inGreen(p) > 0.3, `${p} near the edge`);
    assert.ok(!onPath(p, 0.1), `${p} on a path`);
    assert.ok(d2(p, CROSS) > 2.4, `${p} by the cross`);
    for (const b of BENCHES_ON_GREEN) assert.ok(d2(p, [b.x, b.z]) > 1.2, `${p} by a bench`);
  }
  assert.ok(distTo(FENCE_SIDE, TREE_AT) > 1, 'the tree on a fence');
  assert.ok(TREE_SIZE.trunk + TREE_SIZE.crown * 2 < 12.5, 'the tree too tall');
  // (the bunting's strings start high enough to walk under)
  for (const s of BUNTING) assert.ok(s.y > 2.3 && s.y <= POLE_H, `bunting at ${s.y}`);
});

test('the solids: the cross, the tree, the poles; none over a path or a bench, and every bench reachable', () => {
  assert.equal(GREEN_SOLIDS.length, 2 + POLES.length);
  assert.ok(GREEN_SOLIDS.some((s) => inBox(s, CROSS)), 'the cross not solid');
  assert.ok(GREEN_SOLIDS.some((s) => inBox(s, TREE_AT)), 'the tree not solid');
  for (const s of GREEN_SOLIDS) {
    for (const [a, c] of PATHS) for (let t = 0; t <= 1; t += 0.05) assert.ok(!inBox(s, [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]), 'a solid on a path');
    for (const b of BENCHES_ON_GREEN) {
      // (where walk mode stands him to sit: in front of the seat)
      const stand: Pt = [b.x + Math.sin(b.ry) * 0.5, b.z + Math.cos(b.ry) * 0.5];
      assert.ok(!inBox(s, stand, 0.3), 'a bench blocked');
    }
  }
  // The gardens' fences stop at the green's edge
  for (const s of plotSolids()) assert.ok(inGreen([(s[0] + s[2]) / 2, (s[1] + s[3]) / 2]) < 0.3, 'a fence across the green');
});

test('its people: sat on two benches by day, gone at night; the walker on the paths and the ring', () => {
  assert.equal(GREEN_IDLE.length, 2);
  for (const p of GREEN_IDLE) {
    assert.equal(p.act, 'sit');
    assert.ok(p.when!(12) && !p.when!(23), 'by day only');
    const b = BENCHES_ON_GREEN.find((q) => d2([q.x, q.z], [p.x, p.z]) < 0.2);
    assert.ok(b, 'a sitter off the benches');
    assert.ok(Math.abs(p.y! - (footY([p.x, p.z]) + BENCH.seat)) < 1e-6, 'a sitter off the seat');
  }
  assert.equal(GREEN_MOVERS.length, 1);
  const m = moment();
  for (let t = 0; t < 400; t += 0.7) {
    GREEN_MOVERS[0].at(t, m);
    const p: Pt = [m.x, m.z];
    assert.ok(onPath(p, 0.05) || distTo(WALK_WAY, p) < 0.05, `the walker off the paths at ${t}`);
    assert.ok(inGreen(p) > -0.05, `the walker off the green at ${t}`);
    assert.ok(Math.abs(m.y - footY(p)) < 1e-6, 'the walker off the ground');
    assert.ok(!GREEN_SOLIDS.some((s) => inBox(s, p)), 'the walker in a solid');
  }
});

test("the 'green' district's land holds all of it", () => {
  const dist = LAZY_DISTRICTS.find((d) => d.id === 'green');
  assert.ok(dist, 'no green district');
  assert.deepEqual(dist.rect, GREEN_LAND);
  const all: Pt[] = [...GREEN_RING, ...POSTS, ...POLES, TREE_AT, BIN, CROSS, ...BENCHES_ON_GREEN.map((b): Pt => [b.x, b.z])];
  for (const p of all) assert.ok(inLand(p), `${p} out of its land`);
  // (the tree's crown too)
  assert.ok(inLand([TREE_AT[0] - TREE_SIZE.crown * 1.2, TREE_AT[1] - TREE_SIZE.crown * 1.2]), "the tree's crown out of its land");
});

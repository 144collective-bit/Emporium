// Larkhill's green and its river (larkgreen.ts, docs/campus-plan.md Phase 5): the sports ground and its pavilion on
// their block, the botanic garden in its clearing of the wood with two ways in, the boathouse on the flat of the bank
// with its pontoon short of the boats' lanes, the river walk's dressing on the promenade, the street trees clear of
// everything built: all under the old roof's cap, off every street and lane, the names made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOATHOUSE, BOTANIC, BOTANIC_HEDGES, BOTANIC_LAND, GATE_PATH, GLASSHOUSE, GREEN_DOORS, GREEN_KEEPS, GREEN_SOLIDS, GREEN_TOP, PAVILION, PITCH, PONTOON, RACKS, S, SLIPWAY, STREET_TREES, TRACK, VERANDA_POSTS, WALK, WALK_BENCHES, WALK_LANTERNS, WALK_TREES, WOOD_PATH, onTrack } from '../src/scripts/city3d/larkgreen';
import { BOTANIC_GATE, DRESSED, LANE_HALF, LANE_PIECES, LARK_BLOCKS, LARK_GAPS, LARK_LAMPS, LARK_ROADS, inLarkhill, undressed } from '../src/scripts/city3d/larkhill';
import { GENERAL_BLOCK, GENERAL_SOLIDS } from '../src/scripts/city3d/larkgeneral';
import { QUAD_SOLIDS } from '../src/scripts/city3d/larkquads';
import { CAMPUS_SOLIDS } from '../src/scripts/city3d/larkcampus';
import { EMPORIUM_ROOF } from '../src/scripts/city3d/projects';
import { PLAN, distToStreet, inPoly } from '../src/scripts/city3d/streetplan';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { KEEPS } from '../src/scripts/city3d/landuse';
import { edgesAt, laneAt, topsAt } from '../src/scripts/city3d/river';
import { RIVER } from '../src/scripts/city3d/layout';
import { BOAT_LANES } from '../src/scripts/city3d/liberty';
import { SLAB } from '../src/scripts/city3d/groundheight';

type Rect = [number, number, number, number];
const corners = (r: readonly number[]): [number, number][] => [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]];
const block = (id: string) => LARK_BLOCKS.find((b) => b.id === id)!.poly;
const apart = (a: readonly number[], b: readonly number[], m = 0) => a[2] + m <= b[0] || b[2] + m <= a[0] || a[3] + m <= b[1] || b[3] + m <= a[1];
const inside = (r: readonly number[], x: number, z: number, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
const within = (inner: readonly number[], outer: readonly number[]) => inner[0] >= outer[0] && inner[1] >= outer[1] && inner[2] <= outer[2] && inner[3] <= outer[3];
const mine = new Set(GREEN_SOLIDS);
const others = SOLIDS.filter((b) => !GREEN_SOLIDS.some((s) => s[0] === b[0] && s[1] === b[1] && s[2] === b[2] && s[3] === b[3]));

test('the sports ground and its pavilion stand on their block', () => {
  assert.equal(S, SLAB);
  const bw = block('lark-bw');
  const oval: Rect = [TRACK.x - TRACK.half - TRACK.r1, TRACK.z - TRACK.r1, TRACK.x + TRACK.half + TRACK.r1, TRACK.z + TRACK.r1];
  for (const p of corners(oval)) assert.ok(inPoly(bw, p), 'the track on the block');
  for (const p of corners([PAVILION.rect[0] - PAVILION.veranda, PAVILION.rect[1] - 0.3, PAVILION.rect[2] + 0.5, PAVILION.rect[3] + 0.3])) assert.ok(inPoly(bw, p), 'the pavilion on the block');
  // The pitch lies inside the track's inner edge; the veranda stands clear of the track's east bend
  for (const [x, z] of corners(PITCH)) assert.ok(Math.hypot(Math.max(0, Math.abs(x - TRACK.x) - TRACK.half), z - TRACK.z) < TRACK.r0, 'the pitch inside the track');
  assert.ok(PAVILION.rect[0] - PAVILION.veranda - (TRACK.x + TRACK.half + TRACK.r1) > 1.5, 'a way between the track and the veranda');
  for (const [x, z] of VERANDA_POSTS) assert.ok(!onTrack(x, z, 1));
  assert.ok(onTrack(TRACK.x, TRACK.z) && !onTrack(TRACK.x, TRACK.z + TRACK.r1 + 0.1));
});

test('the botanic garden is a clearing in the wood with two ways in', () => {
  // North of the top road, east of the hospital's block, off Larkhill's built land, inside the fixed world
  assert.ok(BOTANIC_LAND[3] < LARK_ROADS[0].c - 4.5, "behind the top road's fence line");
  assert.ok(BOTANIC_LAND[0] > GENERAL_BLOCK[2] + 20 && BOTANIC_LAND[2] < DRESSED[1]);
  // The glasshouse, the pond and the beds inside the hedge, apart from one another and off the paths
  const pond: Rect = [BOTANIC.pond.x - BOTANIC.pond.r, BOTANIC.pond.z - BOTANIC.pond.r, BOTANIC.pond.x + BOTANIC.pond.r, BOTANIC.pond.z + BOTANIC.pond.r];
  const things: Rect[] = [GLASSHOUSE.rect, GLASSHOUSE.bay, pond, ...BOTANIC.beds];
  for (const t of things) assert.ok(within(t, [BOTANIC.rect[0] + 0.5, BOTANIC.rect[1] + 0.5, BOTANIC.rect[2] - 0.5, BOTANIC.rect[3] - 0.5]), 'inside the hedge');
  for (let i = 0; i < things.length; i++)
    for (let j = i + 1; j < things.length; j++) {
      if (i === 0 && j === 1) continue; // (the bay crosses the glasshouse)
      assert.ok(apart(things[i], things[j], 0.9), `${i} and ${j} apart`);
    }
  for (const p of BOTANIC.paths) {
    for (const bed of BOTANIC.beds) assert.ok(apart(p, bed, 0.2), 'a bed on a path');
    assert.ok(apart(p, GLASSHOUSE.rect) || p[1] >= GLASSHOUSE.bay[3] - 0.01, 'a path through the glasshouse');
  }
  for (const [x, z] of [...BOTANIC.trees, ...BOTANIC.benches]) {
    assert.ok(inside(BOTANIC.rect, x, z, -0.8), 'a tree or bench inside the hedge');
    for (const t of things) assert.ok(!inside(t, x, z, 0.5), 'a tree or bench in a bed, the pond or the glasshouse');
  }
  for (const [x, z] of BOTANIC.trees) for (const p of BOTANIC.paths) assert.ok(!inside(p, x, z, 0.3), 'a tree on a path');
  // The hedge is whole but for the two gates
  for (const h of BOTANIC_HEDGES) assert.ok(h[2] > h[0] && h[3] > h[1]);
  const gateMid: [number, number] = [(BOTANIC.gate[0] + BOTANIC.gate[1]) / 2, BOTANIC_LAND[3] - 0.25];
  const westMid: [number, number] = [BOTANIC_LAND[0] + 0.25, (BOTANIC.west[0] + BOTANIC.west[1]) / 2];
  for (const [x, z] of [gateMid, westMid]) assert.ok(!SOLIDS.some((b) => inside(b, x, z, 0.5)), 'a gate is open');
  assert.ok(BOTANIC_HEDGES.some((h) => inside(h, BOTANIC_LAND[2] - 0.25, -20)) && BOTANIC_HEDGES.some((h) => inside(h, 620, BOTANIC_LAND[1] + 0.25)));
  // The south gate: the top road's fence, ditch and verge open there, and the way up from the kerb is clear
  assert.deepEqual(BOTANIC.gate, BOTANIC_GATE);
  assert.ok(!undressed(LARK_ROADS[0].id, -1, BOTANIC.gate[0] + 0.1, BOTANIC.gate[1] - 0.1).length, 'the road is open at the gate');
  assert.ok(LARK_GAPS.some((g) => g[0] < BOTANIC.gate[0] && g[2] > BOTANIC.gate[1] && g[3] < LARK_ROADS[0].c));
  assert.ok(Math.abs(GATE_PATH[3] - (LARK_ROADS[0].c - 1.7)) < 0.01 && Math.abs(GATE_PATH[1] - BOTANIC.rect[3]) < 0.01);
  // The west gate: the path through the wood reaches the hospital's block, clear all the way
  assert.ok(WOOD_PATH[0] <= GENERAL_BLOCK[2] && WOOD_PATH[2] >= BOTANIC.rect[0] - 0.01);
  for (const [path, past] of [[WOOD_PATH, 1.2], [GATE_PATH, -0.3]] as [Rect, number][])
    for (let x = path[0] + 0.3; x <= path[2] + past; x += 0.5)
      for (let z = path[1] + 0.3; z <= path[3] - 0.3; z += 0.4) assert.ok(!SOLIDS.some((b) => inside(b, x, z, 0.25)), `the path is blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  // ...and from where it lands, the hospital's block is open ground on to the top road's sidewalk
  const [lx, lz] = [GENERAL_BLOCK[2] - 0.7, (WOOD_PATH[1] + WOOD_PATH[3]) / 2];
  for (let z = lz; z < GENERAL_BLOCK[3]; z += 0.4) assert.ok(!SOLIDS.some((b) => inside(b, lx, z, 0.25)), `the block's east edge is blocked at ${z.toFixed(1)}`);
  // The wood's trees keep off the garden and both paths
  const kept = (x: number, z: number) => KEEPS.some((k) => !k.gone && x >= k.box[0] && x <= k.box[2] && z >= k.box[1] && z <= k.box[3] && k.hit(x, z, 0));
  for (const [x, z] of [...corners(BOTANIC_LAND), [(WOOD_PATH[0] + WOOD_PATH[2]) / 2, lz], [gateMid[0], -9]] as [number, number][]) assert.ok(kept(x, z), `the wood is kept off ${x}, ${z}`);
  assert.equal(GREEN_KEEPS.length, new Set(GREEN_KEEPS.map((k) => k.id)).size);
});

test('the boathouse stands on the flat of the bank, its pontoon short of the boats', () => {
  const [x0, z0, x1, z1] = BOATHOUSE.rect;
  assert.ok(z0 >= WALK.z1 + 0.5, 'off the promenade');
  assert.ok(z0 > RIVER[0], "in the river's band");
  for (let x = x0; x <= x1; x += 1) assert.ok(z1 < topsAt(x)[0] - 0.5, `on the flat at ${x}`);
  for (const [x, z] of RACKS) for (const dx of [-2.2, 2.2]) assert.ok(z + 0.4 < topsAt(x + dx)[0] - 0.4 && z - 0.4 > WALK.z1, 'a rack on the flat');
  for (const [x] of RACKS) assert.ok(x - 2.2 > x1 + 0.9, 'a way between the boathouse and its racks');
  // The slipway runs from its doors to the water; the pontoon floats on it, well short of the nearest lane
  assert.ok(SLIPWAY[0] > x0 && SLIPWAY[2] < x1 && SLIPWAY[1] === z1);
  for (const x of [PONTOON[0], (PONTOON[0] + PONTOON[2]) / 2, PONTOON[2]]) {
    assert.ok(PONTOON[1] > edgesAt(x)[0], 'the pontoon on the water');
    assert.ok(SLIPWAY[3] > edgesAt(x)[0], 'the slipway reaches the water');
    assert.ok(laneAt(BOAT_LANES[0], x) - PONTOON[3] > 4, "clear of the boats' lane");
  }
});

test('the river walk is dressed on the promenade, nothing in the way', () => {
  for (const [x, z] of [...WALK_BENCHES, ...WALK_LANTERNS]) {
    assert.ok(z > WALK.z0 && z < WALK.z1 && x > WALK.x0 && x < WALK.x1, 'on the promenade');
    assert.ok(!SOLIDS.some((b) => inside(b, x, z, 0.3)));
  }
  // (benches at the back, lanterns at the front: the middle of the walk stays open)
  for (const [, z] of WALK_BENCHES) assert.ok(z < WALK.z0 + 0.7);
  for (const [, z] of WALK_LANTERNS) assert.ok(z > WALK.z1 - 0.5);
  for (const [bx] of WALK_BENCHES) for (const [lx] of WALK_LANTERNS) assert.ok(Math.abs(bx - lx) > 5);
  for (const [x, z] of WALK_TREES) {
    assert.ok(z > WALK.z1 + 1 && z < topsAt(x)[0] - 1, `a tree on the flat of the bank at ${x}`);
    assert.ok(!inside(BOATHOUSE.rect, x, z, 4) && !RACKS.some(([rx, rz]) => Math.abs(x - rx) < 3.5 && Math.abs(z - rz) < 2));
  }
});

test('the street trees stand in the blocks\' edges, clear of everything built', () => {
  assert.ok(STREET_TREES.length >= 40, `${STREET_TREES.length} trees`);
  const built = [...GENERAL_SOLIDS, ...QUAD_SOLIDS, ...CAMPUS_SOLIDS];
  for (const [x, z, s] of STREET_TREES) {
    assert.ok(s > 0.8 && s < 1.4);
    assert.ok(LARK_BLOCKS.some((b) => inPoly(b.poly, [x, z]) && [[x - 0.6, z], [x + 0.6, z], [x, z - 0.6], [x, z + 0.6]].every((p) => inPoly(b.poly, p as [number, number]))), `a tree off its block at ${x}, ${z}`);
    for (const b of built) assert.ok(!inside(b, x, z, 1.2), `a tree against a wall at ${x}, ${z}`);
    for (const d of Object.values(GREEN_DOORS)) assert.ok(Math.hypot(x - d.x, z - d.z) > 2);
    for (const l of LARK_LAMPS) assert.ok(Math.hypot(x - l[0], z - l[1]) > 1.2, `a tree on a lamp at ${x}, ${z}`);
    assert.ok(!onTrack(x, z, 1) && !inside(PAVILION.rect, x, z, 2));
    for (const l of LANE_PIECES) for (const p of l.pts) assert.ok(Math.hypot(x - p[0], z - p[1]) > LANE_HALF + 2, 'a tree in a lane\'s mouth');
  }
  for (let i = 0; i < STREET_TREES.length; i++) for (let j = i + 1; j < STREET_TREES.length; j++) assert.ok(Math.hypot(STREET_TREES[i][0] - STREET_TREES[j][0], STREET_TREES[i][1] - STREET_TREES[j][1]) > 5);
});

test('what\'s solid is in the city\'s solids, off every street and lane, under the old roof, nothing built in the way', () => {
  assert.ok(GREEN_TOP < EMPORIUM_ROOF, `${GREEN_TOP} under ${EMPORIUM_ROOF}`);
  for (const s of GREEN_SOLIDS) {
    assert.ok(SOLIDS.some((b) => b[0] === s[0] && b[1] === s[1] && b[2] === s[2] && b[3] === s[3]), 'in the city\'s solids');
    assert.ok(s[2] > s[0] && s[3] > s[1] && s[4] <= GREEN_TOP + S + 0.01, 'a real box');
    for (const p of corners(s)) for (const st of PLAN.streets) assert.ok(distToStreet(st, p) - st.half > 0.8, `a solid on ${st.id}'s sidewalk at ${p}`);
    for (const o of others) assert.ok(apart(s, o, 0.3), `a solid against another at ${s}`);
  }
  assert.ok(mine.size === GREEN_SOLIDS.length);
  // The buildings are on Larkhill's land or its wood and bank, never on the rows' land by accident
  assert.ok(corners(PAVILION.rect).every(([x, z]) => inLarkhill(x, z)));
  assert.ok(corners(GLASSHOUSE.rect).every(([x, z]) => !inLarkhill(x, z)) && corners(BOATHOUSE.rect).every(([x, z]) => !inLarkhill(x, z)));
});

test('the doors are clear and the names made up', () => {
  for (const [name, d] of Object.entries(GREEN_DOORS)) assert.ok(!SOLIDS.some((b) => inside(b, d.x, d.z, 0.3)), `${name}'s door is blocked`);
  for (const n of [PAVILION.name, BOTANIC.name, BOATHOUSE.name]) assert.match(n, /^[A-Z' ]+$/, 'letters only: no number on a sign');
});

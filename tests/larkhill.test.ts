// Larkhill (larkhill.ts, docs/campus-plan.md Phase 1): the blocks between the four country roads and the two lanes,
// clear of every street, the golf course and its drive; the roads themselves where they were (nothing that exists
// moves); their dressing (no verge, fence or gate where a sidewalk is); the lamps on the sidewalks; the wood kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOLLARDS, DRESSED, HOSPITAL, LANE_HALF, LANE_PIECES, LARKHILL_RECT, LARK_BLOCKS, LARK_DRESS, LARK_GAPS, LARK_LAMPS, LARK_LANES, LARK_ROADS, inLarkhill, undressed } from '../src/scripts/city3d/larkhill';
import { PLAN, distToStreet, inPoly } from '../src/scripts/city3d/streetplan';
import { EW_ROADS, LANE, RIVER, WALK_W, WORLD_BOUNDS } from '../src/scripts/city3d/layout';
import { FENCES, GATES } from '../src/scripts/city3d/ruralfence';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { GENERAL_BLOCK } from '../src/scripts/city3d/larkgeneral';
import { QUAD_SOLIDS } from '../src/scripts/city3d/larkquads';
import { CAMPUS_SOLIDS } from '../src/scripts/city3d/larkcampus';
import { GREEN_SOLIDS } from '../src/scripts/city3d/larkgreen';
import { lampStyle } from '../src/scripts/city3d/lampposts';
import { areaOfBlock } from '../src/scripts/city3d/areas';

type Pt = [number, number];
const run = (id: string) => PLAN.streets.find((s) => s.id === id)!;

test('the four roads are the country roads they were, and reach past the dressed stretch at both ends', () => {
  for (const [i, r] of LARK_ROADS.entries()) {
    const s = run(r.id);
    assert.ok(s, `${r.id} is in the plan`);
    assert.equal(s.kind, 'rural', `${r.id} is still a country road`);
    assert.equal(r.c, EW_ROADS[i].c);
    const xs = s.pts.map((p) => p[0]);
    assert.ok(Math.min(...xs) <= DRESSED[0] && Math.max(...xs) >= DRESSED[1], `${r.id} runs the whole stretch (${Math.min(...xs)}..${Math.max(...xs)})`);
    for (const p of s.pts) if (p[0] >= DRESSED[0] && p[0] <= DRESSED[1]) assert.ok(Math.abs(p[1] - r.c) < 0.01, `${r.id} is straight along the quarter`);
  }
});

test('the quarter is inside the world, north of the river', () => {
  assert.ok(LARKHILL_RECT[2] < WORLD_BOUNDS[2] - 10 && LARKHILL_RECT[3] < RIVER[0] + 0.01, 'short of the edge and the river');
});

test('ten blocks, each in the plan as Larkhill, clear of every street and of one another', () => {
  assert.equal(LARK_BLOCKS.length, 10);
  for (const b of LARK_BLOCKS) {
    const pb = PLAN.blocks.find((p) => p.id === b.id);
    assert.ok(pb, `${b.id} is in the plan`);
    assert.equal(areaOfBlock(pb!), 'larkhill', `${b.id} is Larkhill's`);
    const xs = b.poly.map((p) => p[0]);
    const zs = b.poly.map((p) => p[1]);
    assert.ok(Math.max(...xs) - Math.min(...xs) > 20 && Math.max(...zs) - Math.min(...zs) > 12, `${b.id} is a real block`);
    // (walk its edge and its middle: off every street by its sidewalk)
    const pts: Pt[] = [];
    for (let i = 0; i < b.poly.length; i++) {
      const [p, q] = [b.poly[i], b.poly[(i + 1) % b.poly.length]];
      for (let t = 0; t < 1; t += 0.05) pts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
    for (const p of pts) {
      for (const s of PLAN.streets) {
        const d = distToStreet(s, p) - s.half;
        assert.ok(d > b.walk - 0.01, `${b.id} at ${p[0].toFixed(1)}, ${p[1].toFixed(1)} is ${d.toFixed(2)} off ${s.id}`);
      }
      for (const o of PLAN.blocks) if (o.id !== b.id) assert.ok(!inPoly(o.poly, p), `${b.id} overlaps ${o.id}`);
      assert.ok(inLarkhill(p[0], p[1], 0.01), `${b.id}'s edge is Larkhill's land`);
    }
  }
});

test('nothing solid stood on the land but what Larkhill builds there (the hospital, larkgeneral.ts; the quads, larkquads.ts)', () => {
  for (const s of SOLIDS) {
    if (s[0] >= GENERAL_BLOCK[0] && s[2] <= GENERAL_BLOCK[2] && s[1] >= GENERAL_BLOCK[1] && s[3] <= GENERAL_BLOCK[3]) continue;
    if ([...QUAD_SOLIDS, ...CAMPUS_SOLIDS, ...GREEN_SOLIDS].some((q) => q[0] === s[0] && q[1] === s[1] && q[2] === s[2] && q[3] === s[3])) continue;
    const [x0, z0, x1, z1] = s;
    for (const b of LARK_BLOCKS) {
      const xs = b.poly.map((p) => p[0]);
      const zs = b.poly.map((p) => p[1]);
      assert.ok(x1 < Math.min(...xs) || x0 > Math.max(...xs) || z1 < Math.min(...zs) || z0 > Math.max(...zs), `a solid at ${x0}, ${z0} on ${b.id}`);
    }
  }
});

test('the lanes run kerb to kerb between the blocks, a sidewalk each side, bollards at each mouth', () => {
  assert.equal(LANE_PIECES.length, LARK_LANES.length * 3);
  for (const { lane, row, pts } of LANE_PIECES) {
    assert.ok(Math.abs(pts[0][1] - (LARK_ROADS[row].c + LANE)) < 0.01 && Math.abs(pts[1][1] - (LARK_ROADS[row + 1].c - LANE)) < 0.01, `${lane} row ${row} meets both kerbs`);
    for (let t = 0.1; t < 1; t += 0.1) {
      const [x, z] = [pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[0][1] + (pts[1][1] - pts[0][1]) * t];
      for (const o of [-LANE_HALF, 0, LANE_HALF]) for (const b of LARK_BLOCKS) assert.ok(!inPoly(b.poly, [x + o, z]), `${lane} runs through ${b.id}`);
      // (and the blocks start a sidewalk beyond the paving, no further)
      for (const o of [-1, 1]) assert.ok(LARK_BLOCKS.some((b) => inPoly(b.poly, [x + o * (LANE_HALF + WALK_W + 0.5), z])) || z < LARK_ROADS[row].c + LANE + WALK_W + 0.2 || z > LARK_ROADS[row + 1].c - LANE - WALK_W - 0.2, `${lane}: no block beside it at ${z.toFixed(1)}`);
    }
  }
  assert.equal(BOLLARDS.length, LANE_PIECES.length * 4);
});

test('the hospital stands north of the top road, off the golf club\'s drive', () => {
  const drive = run('golf-drive');
  assert.ok(drive, 'the drive is in the plan');
  for (const [x, z] of [[HOSPITAL[0], HOSPITAL[1]], [HOSPITAL[0], HOSPITAL[3]]] as Pt[]) assert.ok(distToStreet(drive, [x, z]) - drive.half > WALK_W, 'clear of the drive');
  assert.ok(HOSPITAL[3] < LARK_ROADS[0].c - LANE);
  // (the wood either side keeps its trees: not Larkhill's built land)
  assert.ok(!inLarkhill(HOSPITAL[0] - 8, -20) && !inLarkhill(HOSPITAL[2] + 8, -20) && inLarkhill(540, -20) && inLarkhill(600, 30));
});

test('a dressed side has no verge, fence or gate; the rest keeps them', () => {
  assert.deepEqual(undressed('ew1e-e', 1, 470, 700), [[470, DRESSED[0]], [DRESSED[1], 700]]);
  assert.deepEqual(undressed('ew3-e', 1, 470, 700), [[470, 700]], "the bottom road's river side is as it was");
  assert.deepEqual(undressed('ew0-e', -1, 470, 700).length, 3, "the top road's north side is open only by the hospital and at the botanic garden's gate");
  assert.deepEqual(undressed('ew4-e', 1, 470, 700), [[470, 700]]);
  assert.equal(LARK_GAPS.length, LARK_DRESS.length);
  // (no field gate, and no fence, in a sidewalk)
  for (const g of GATES) if (LARK_ROADS.some((r) => r.id === g.run)) assert.ok(undressed(g.run, g.side, g.v - 0.1, g.v + 0.1).length, `a field gate at ${g.v.toFixed(1)} on ${g.run} in a sidewalk`);
  let kept = 0;
  for (const f of FENCES) {
    const r = LARK_ROADS.find((q) => q.id === f.run);
    if (!r || f.pts.length !== 2) continue;
    const [[ax, az], [bx]] = f.pts;
    if (Math.abs(ax - bx) < 0.01) continue;
    assert.ok(bx > ax - 0.01, `${f.run}'s fence runs backwards (${ax.toFixed(1)} to ${bx.toFixed(1)})`);
    for (const g of LARK_GAPS) if (az > g[1] && az < g[3]) assert.ok(bx <= g[0] + 0.01 || ax >= g[2] - 0.01, `${f.run}'s fence from ${ax.toFixed(1)} to ${bx.toFixed(1)} stands in a sidewalk`);
    kept++;
  }
  assert.ok(kept >= 8, `the fences still stand outside the quarter (${kept})`);
});

test('the lamps are lanterns on the sidewalks, a lane\'s length apart, none in a mouth', () => {
  assert.ok(LARK_LAMPS.length > 20 && LARK_LAMPS.length < 60, `${LARK_LAMPS.length} lamps`);
  for (const [x, z] of LARK_LAMPS) {
    assert.equal(lampStyle(x, z), 'lantern');
    const r = LARK_ROADS.reduce((a, b) => (Math.abs(b.c - z) < Math.abs(a.c - z) ? b : a));
    const off = Math.abs(z - r.c);
    assert.ok(off > LANE && off < LANE + WALK_W, `on the sidewalk (${off.toFixed(2)} off ${r.id})`);
    assert.ok(!undressed(r.id, Math.sign(z - r.c), x - 1, x + 1).length, 'where the side is dressed');
    for (const p of LANE_PIECES) for (const e of p.pts) assert.ok(Math.hypot(x - e[0], z - e[1]) > 3, 'clear of a lane mouth');
    for (const b of LARK_BLOCKS) assert.ok(!inPoly(b.poly, [x, z]), 'not on a lot');
  }
});

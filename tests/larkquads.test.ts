// Larkhill University's old stone (larkquads.ts, docs/campus-plan.md Phase 3): the quads, the clock tower, the
// library and the great hall each on its block, off every street and lane, under the old roof's cap; every quad
// walked into through its gateways; the doors clear.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLUMNS, COURT, HALL, HALL_TOP, LIBRARY, LIBRARY_TOP, PASSAGE, QUADS, QUADS_TOP, QUAD_DOORS, QUAD_SOLIDS, S, SUNDIAL, TOWER, TOWER_PIERS, lawn, pieces, ranges } from '../src/scripts/city3d/larkquads';
import { LANE_HALF, LANE_PIECES, LARK_BLOCKS, LARK_LAMPS, inLarkhill } from '../src/scripts/city3d/larkhill';
import { EMPORIUM_ROOF } from '../src/scripts/city3d/projects';
import { PLAN, distToStreet, inPoly } from '../src/scripts/city3d/streetplan';
import { SOLIDS } from '../src/scripts/city3d/solids';

type Rect = [number, number, number, number];
const corners = (r: readonly number[]): [number, number][] => [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]];
const block = (id: string) => LARK_BLOCKS.find((b) => b.id === id)!.poly;
const onBlock = (id: string, r: readonly number[]) => corners(r).every((p) => inPoly(block(id), p));
const apart = (a: Rect, b: Rect, m = 0) => a[2] + m <= b[0] || b[2] + m <= a[0] || a[3] + m <= b[1] || b[3] + m <= a[1];

test('everything stands on its block, off every street and lane', () => {
  for (const q of QUADS) assert.ok(onBlock(q.block, q.rect), `${q.name} on ${q.block}`);
  assert.ok(onBlock('lark-bm', TOWER.rect) && onBlock('lark-bm', LIBRARY.rect) && onBlock('lark-bm', COURT), 'the tower, the library and the court on the middle block');
  assert.ok(onBlock('lark-bm', [LIBRARY.portico.x0 - 0.3, LIBRARY.portico.z - 1.1, LIBRARY.portico.x1 + 0.3, LIBRARY.rect[1]]), 'the portico and its steps');
  assert.ok(onBlock('lark-be', HALL.rect) && onBlock('lark-be', HALL.porch), 'the great hall and its porch');
  for (const s of QUAD_SOLIDS) {
    assert.ok(SOLIDS.some((b) => b[0] === s[0] && b[1] === s[1] && b[2] === s[2] && b[3] === s[3]), 'in the city\'s solids');
    assert.ok(s[2] > s[0] && s[3] > s[1], 'a real box');
    for (const p of corners(s)) {
      assert.ok(inLarkhill(p[0], p[1]), 'on Larkhill\'s land');
      for (const st of PLAN.streets) assert.ok(distToStreet(st, p) - st.half > 0.8, `a solid on ${st.id}'s sidewalk`);
      for (const l of LANE_PIECES) {
        const [a, b] = l.pts;
        const t = Math.max(0, Math.min(1, (p[1] - a[1]) / (b[1] - a[1])));
        assert.ok(Math.abs(p[0] - (a[0] + (b[0] - a[0]) * t)) > LANE_HALF + 0.8 || p[1] < a[1] - 1 || p[1] > b[1] + 1, `a solid on ${l.lane}`);
      }
    }
  }
});

test('all of it under the old roof', () => {
  assert.ok(QUADS_TOP < EMPORIUM_ROOF - 0.4, `the tallest at ${QUADS_TOP.toFixed(2)}`);
  assert.ok(S + TOWER.h + TOWER.rise === QUADS_TOP, 'the clock tower is the tallest');
  assert.ok(LIBRARY_TOP > 10 && HALL_TOP > 10, 'the dome and the spire stand up over the ranges');
  for (const q of QUADS) assert.ok(TOWER.h > q.h + q.rise + 2, 'the tower over the roofs');
  for (const s of QUAD_SOLIDS) assert.ok(s[4] <= QUADS_TOP);
});

test('a quad\'s ranges close round its lawn, and its gateways let you through', () => {
  for (const q of QUADS) {
    const rs = ranges(q);
    assert.equal(rs.length, q.sides.length);
    const l = lawn(q);
    assert.ok(l[2] - l[0] > 20 && l[3] - l[1] > 8, `${q.name}'s lawn is ${(l[2] - l[0]).toFixed(1)} by ${(l[3] - l[1]).toFixed(1)}`);
    for (const r of rs) {
      assert.ok(apart(r.rect, l) , 'a range off the lawn');
      for (const o of rs) if (o !== r) assert.ok(apart(r.rect, o.rect), `${q.id}'s ${r.side} and ${o.side} ranges overlap`);
      const ps = pieces(r);
      assert.equal(ps.length, r.gaps.length + 1);
      for (const p of ps) assert.ok(p[2] - p[0] > 1 && p[3] - p[1] > 1, 'a real piece of wall');
      for (const [g0, g1] of r.gaps) {
        assert.ok(g1 - g0 >= 2.2, 'wide enough to walk');
        // (the passage's middle is in no solid, through the range and a step either side)
        const mid = (g0 + g1) / 2;
        for (let t = -1; t <= q.d + 1; t += 0.5) {
          const [x, z] = r.axis === 'x' ? [mid, r.rect[1] + t] : [r.rect[0] + t, mid];
          for (const s of SOLIDS) assert.ok(!(x > s[0] - 0.3 && x < s[2] + 0.3 && z > s[1] - 0.3 && z < s[3] + 0.3), `${q.id}'s ${r.side} gateway is blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`);
        }
      }
    }
    // (in from at least two sides, or its open end: nowhere is a dead end on foot)
    assert.ok(q.gates.length + (4 - q.sides.length) >= 2, `${q.name} has a way through`);
    for (const g of q.gates) assert.ok(q.sides.includes(g.side));
  }
  assert.ok(PASSAGE >= 2.4, 'head room');
});

test('the clock tower stands over the Old Quad\'s north gateway', () => {
  const q = QUADS[0];
  assert.equal(TOWER.gate, q.gates[0]);
  assert.equal(q.gates[0].side, 'n');
  assert.ok(TOWER.rect[0] < TOWER.gate.at - TOWER.gate.w / 2 - 0.8 && TOWER.rect[2] > TOWER.gate.at + TOWER.gate.w / 2 + 0.8, 'a pier each side');
  assert.equal(TOWER_PIERS.length, 2);
  assert.ok(TOWER.rect[1] <= q.rect[1] && TOWER.rect[3] >= q.rect[1] + q.d, 'through the range');
  const l = lawn(q);
  assert.ok(SUNDIAL[0] > l[0] + 2 && SUNDIAL[0] < l[2] - 2 && SUNDIAL[1] > l[1] + 2 && SUNDIAL[1] < l[3] - 2, 'the sundial on the lawn');
});

test('the library, the court and the great hall stand apart, their doors clear', () => {
  assert.ok(apart(QUADS[0].rect, LIBRARY.rect, 6), 'the court between the quad and the library');
  assert.ok(COURT[0] >= QUADS[0].rect[2] && COURT[2] <= LIBRARY.rect[0]);
  const D = LIBRARY.dome;
  assert.ok(D.x - D.r > LIBRARY.rect[0] + 1 && D.x + D.r < LIBRARY.rect[2] - 1 && D.z - D.r > LIBRARY.rect[1] + 1 && D.z + D.r < LIBRARY.rect[3] - 1, 'the dome on the roof');
  assert.equal(COLUMNS.length, LIBRARY.portico.columns);
  for (let k = 1; k < COLUMNS.length; k++) assert.ok(COLUMNS[k] - COLUMNS[k - 1] > 1.6, 'room between the columns');
  assert.ok(HALL.spire.x > HALL.rect[0] && HALL.spire.x < HALL.rect[2]);
  for (const d of Object.values(QUAD_DOORS)) for (const s of SOLIDS) assert.ok(!(d.x > s[0] - 0.35 && d.x < s[2] + 0.35 && d.z > s[1] - 0.35 && d.z < s[3] + 0.35), `the door at ${d.x}, ${d.z} in a solid`);
  for (const [x, z] of LARK_LAMPS) for (const s of QUAD_SOLIDS) assert.ok(!(x > s[0] - 0.3 && x < s[2] + 0.3 && z > s[1] - 0.3 && z < s[3] + 0.3), 'a lamp in a wall');
});

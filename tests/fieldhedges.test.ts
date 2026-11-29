import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_EDGES, FIELD_HEDGES, FIELD_JOINS, clearForHedge } from '../src/scripts/city3d/fieldhedges';
import { FOOTPATHS, HEDGES, LOT9_EDGE, PATH_HALF, SOUTH_BLOCKS, SOUTH_STREETS } from '../src/scripts/city3d/south';
import { distTo, inside, type Pt } from '../src/scripts/city3d/streetfaces';

test('the field hedges (J8b): along the lanes and the fields edge, in the fields, off every street, path and block', () => {
  assert.ok(FIELD_EDGES.length >= 8, 'hedges along the lanes');
  for (const h of FIELD_HEDGES) {
    assert.ok(h.length >= 2);
    for (const p of h) {
      assert.ok(!inside(LOT9_EDGE, p), `a hedge in Lot 9 at ${p}`);
      assert.ok(!SOUTH_BLOCKS.some((b) => inside(b.poly, p)), `a hedge in a block at ${p}`);
      for (const s of SOUTH_STREETS) assert.ok(distTo(s.pts, p) > s.half + 0.6, `a hedge on ${s.id} at ${p}`);
      for (const f of FOOTPATHS) assert.ok(distTo(f.pts, p) > PATH_HALF + 0.6, `a hedge on ${f.id} at ${p}`);
    }
  }
  for (const e of FIELD_EDGES) for (const p of e) assert.ok(clearForHedge(p));
});

test('the field hedges (J8b): the old lines loose ends west of the bungalows each meet a hedge now', () => {
  const all: Pt[] = [...HEDGES, ...FIELD_HEDGES].flat();
  const loose = [HEDGES[1][0], HEDGES[1][HEDGES[1].length - 1], HEDGES[2][0], HEDGES[2][HEDGES[2].length - 1], HEDGES[3][HEDGES[3].length - 1], HEDGES[4][HEDGES[4].length - 1]];
  for (const end of loose) {
    const joined = FIELD_JOINS.some((j) => Math.hypot(j[0][0] - end[0], j[0][1] - end[1]) < 0.01) || FIELD_EDGES.some((e) => e.some((q) => Math.hypot(q[0] - end[0], q[1] - end[1]) < 0.8));
    assert.ok(joined, `the end at ${end} left loose`);
  }
  assert.ok(all.length > 0);
});

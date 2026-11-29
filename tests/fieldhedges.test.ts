// The fields west of the bungalows closed (fieldhedges.ts; the improvement loop's J8b, the owner's pick 2026-11-29:
// join the old field lines into closed fields, gapped for the streets and footpaths, a field gate here and there,
// nothing removed): every field closed by hedges and gates, none on a street, a footpath, a block or Lot 9, every old
// line kept, a gate into every field.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_HEDGES, FIELD_GATES, FIELD_LINKS, GATE_W, HEDGE_RUNS, VERGE } from '../src/scripts/city3d/fieldhedges';
import { FOOTPATHS, HEDGES, LOT9_EDGE, PATH_HALF, SOUTH_BLOCKS, type Pt } from '../src/scripts/city3d/south';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { cross, distTo, inside } from '../src/scripts/city3d/streetfaces';

const STREETS = PLAN.streets.filter((s) => s.kind !== 'highway' && s.kind !== 'ramp');
const along = (pts: Pt[], step = 0.5): Pt[] =>
  pts.slice(1).flatMap((q, i) => {
    const a = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / step));
    return Array.from({ length: n + 1 }, (_, k): Pt => [a[0] + ((q[0] - a[0]) * k) / n, a[1] + ((q[1] - a[1]) * k) / n]);
  });
/** The fields: a point well inside each (the nine between Field Lane and Church Road, the strip north of the lane) */
const FIELDS: Pt[] = [
  [-410, 370], [-370, 370], [-320, 370],
  [-410, 410], [-370, 410], [-320, 410],
  [-410, 450], [-370, 450], [-320, 452],
  [-350, 328],
];
const SEGS = ALL_HEDGES.flatMap((h) => h.slice(1).map((q, i): [Pt, Pt] => [h[i], q]));

test('every field closed: from inside each, every way out meets a hedge (a gate closes its gap)', () => {
  for (const f of FIELDS)
    for (let deg = 0; deg < 360; deg += 10) {
      const a = (deg * Math.PI) / 180;
      const to: Pt = [f[0] + Math.cos(a) * 200, f[1] + Math.sin(a) * 200];
      assert.ok(SEGS.some(([p, q]) => cross(f, to, p, q)), `the field at ${f} open at ${deg} degrees`);
    }
});

test('a gate into every field, each a gap in its hedge', () => {
  assert.ok(FIELD_GATES.length >= FIELDS.length);
  for (const f of FIELDS) assert.ok(FIELD_GATES.some((g) => Math.hypot(g.at[0] - f[0], g.at[1] - f[1]) < 40 && !SEGS.some(([p, q]) => cross(f, g.at, p, q) && distTo([p, q], g.at) > 0.5)), `no gate into the field at ${f}`);
  for (const g of FIELD_GATES) {
    assert.ok(distTo(ALL_HEDGES[g.line], g.at) < 0.01, 'a gate off its hedge');
    // (no hedge drawn across its gap)
    for (const r of HEDGE_RUNS) assert.ok(distTo(r, g.at) > GATE_W / 2 - 0.05, `a hedge across the gate at ${g.at}`);
  }
});

test('nothing removed: every point of every old line in a hedge as drawn or a gate\'s gap', () => {
  for (const h of HEDGES)
    for (const p of along(h)) assert.ok(HEDGE_RUNS.some((r) => distTo(r, p) < 0.05) || FIELD_GATES.some((g) => Math.hypot(g.at[0] - p[0], g.at[1] - p[1]) <= GATE_W / 2 + 0.05), `an old hedge gone at ${p}`);
});

test('the new hedges off the streets (a verge back), the blocks and Lot 9, gapped for every footpath', () => {
  for (const r of HEDGE_RUNS) for (const p of along(r)) for (const f of FOOTPATHS) assert.ok(distTo(f.pts, p) > PATH_HALF + 0.4, `a hedge across ${f.id} at ${p}`);
  for (const h of FIELD_LINKS)
    for (const p of along(h)) {
      for (const s of STREETS) assert.ok(distToStreet(s, p) > s.half + 0.8 + 0.5, `a hedge on ${s.id} at ${p}`);
      assert.ok(!SOUTH_BLOCKS.some((b) => inside(b.poly, p)), `a hedge in a block at ${p}`);
      assert.ok(!inside(LOT9_EDGE, p), 'a hedge in Lot 9');
    }
  assert.ok(VERGE > 3);
});

// The council semis round the compound dressed (semidress.ts; docs/semis-plan.md, the owner's ask, 2026-12-04): every
// half its own mix of boundaries, gardens, windows and things about, the same every time; each front boundary solid
// but for its gate, the gate wide enough to walk through; the sidewalk, the side passages to the side gates, the
// footpaths and the doors clear of it; the back garden's things in their own gardens, off the house and the shed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CURTAINS, FRONT, FRONT_SOLIDS, SEMI_DRESS, SEMI_DRESS_OF, SW, at, frontRunsX } from '../src/scripts/city3d/semidress';
import { SEMI, SEMIS, lotRing } from '../src/scripts/city3d/council';
import { lotUV, ownerAt, plots } from '../src/scripts/city3d/villageplots';
import { rollsOf } from '../src/scripts/city3d/terracedress';
import { FOOTPATHS, PATH_HALF, type Pt } from '../src/scripts/city3d/south';
import { DOORS } from '../src/scripts/city3d/solids';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';

const R = 0.18;
const hits = (p: Pt, r = R) => FRONT_SOLIDS.some((b) => p[0] > b[0] - r && p[0] < b[2] + r && p[1] > b[1] - r && p[1] < b[3] + r);
const along = (a: Pt, c: Pt, step = 0.1): Pt[] => {
  const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / step));
  return Array.from({ length: n + 1 }, (_, k): Pt => [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
};
const SEMI_OF = new Map(SEMIS.map((s) => [s.id, s]));

test('every half dressed its own way, the same every time, and the street a mix', () => {
  assert.equal(SEMI_DRESS.length, SEMIS.length * 2);
  assert.equal(new Set(SEMI_DRESS.map((d) => d.home)).size, SEMI_DRESS.length);
  const a = rollsOf('semi:semi-0-a');
  const b = rollsOf('semi:semi-0-a');
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
  const count = <K extends string>(f: (d: (typeof SEMI_DRESS)[number]) => K) => SEMI_DRESS.reduce((m, d) => m.set(f(d), (m.get(f(d)) ?? 0) + 1), new Map<K, number>());
  for (const [what, k] of [['boundaries', count((d) => d.boundary)], ['floors', count((d) => d.floor)], ['windows', count((d) => d.window)]] as const) assert.ok(k.size >= 3, `the ${what} too alike: ${[...k.entries()]}`);
  for (const d of SEMI_DRESS) assert.ok(d.curtain >= 0 && d.curtain < CURTAINS.length);
  assert.ok(SEMI_DRESS.some((d) => d.bike) && SEMI_DRESS.some((d) => d.dish) && SEMI_DRESS.some((d) => d.basket) && SEMI_DRESS.some((d) => d.windowBox));
  assert.ok(SEMI_DRESS.some((d) => d.bench) && SEMI_DRESS.some((d) => d.feeder) && SEMI_DRESS.some((d) => d.backCanopy));
  assert.ok(SEMI_DRESS.some((d) => d.bins > 0));
});

test('a hanging basket only where there is no porch over the door', () => {
  for (const d of SEMI_DRESS) if (d.basket) assert.ok(!SEMI_OF.get(d.semi)!.porch[d.side < 0 ? 0 : 1], d.home);
});

test("each half's boundary runs from the pair's end to the middle, gapped at its path; the halves meet in the middle", () => {
  for (const side of [-1, 1] as const) {
    const [[o0, g0], [g1, m]] = frontRunsX(side);
    assert.ok(Math.abs(o0) < SW / 2 && Math.abs(o0) > SW / 2 - 0.1);
    assert.ok(Math.abs(m) < 0.02);
    assert.ok(Math.abs(Math.abs(g0 - g1) - 2 * FRONT.gateHalf) < 1e-9);
    assert.ok(Math.abs((g0 + g1) / 2 - side * FRONT.door) < 1e-9);
  }
});

test('every front door is reached from the sidewalk through its gate', () => {
  for (const d of SEMI_DRESS) {
    const s = SEMI_OF.get(d.semi)!;
    const x = d.side * FRONT.door;
    for (const p of along(at(s, x, 0.35), at(s, x, SEMI.front + 0.3))) assert.ok(!hits(p), `${d.home}: its path blocked at ${p}`);
  }
});

test('the sidewalk, the side passages and the side gates are clear of the boundaries', () => {
  for (const b of FRONT_SOLIDS) {
    const c: Pt = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    const s = SEMIS.reduce((best, q) => (Math.hypot(q.at[0] - c[0], q.at[1] - c[1]) < Math.hypot(best.at[0] - c[0], best.at[1] - c[1]) ? q : best));
    const [u, v] = lotUV(s, c);
    assert.ok(v < SEMI.front - 0.05, `a boundary's box out on the sidewalk at ${c}`);
    assert.ok(v > 0.3, `a boundary's box against the house at ${c}`);
    assert.ok(Math.abs(u) < s.w / 2, `a boundary's box past its pair's end at ${c}`);
  }
  // (each side gate walked to from the sidewalk, in front of it and straight out)
  const P = plots();
  for (const g of P.gates) {
    if (!/^semi-/.test(g.home)) continue;
    const s = SEMI_OF.get(g.home.replace(/-[ab]$/, ''))!;
    const mid: Pt = [(g.a[0] + g.c[0]) / 2, (g.a[1] + g.c[1]) / 2];
    const [u] = lotUV(s, mid);
    const out = (v: number): Pt => [s.at[0] + s.face[1] * u + s.face[0] * v, s.at[1] - s.face[0] * u + s.face[1] * v];
    for (const p of along(out(0.1), out(SEMI.front + 0.3))) assert.ok(!hits(p), `${g.home}: its side gate shut off at ${p}`);
  }
});

test('the boundaries stand in no house, on no footpath, and before no door', () => {
  const feet = SEMIS.map((s) => lotRing(s, 0, SEMI.depth));
  for (const b of FRONT_SOLIDS) {
    const c: Pt = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    assert.ok(!feet.some((f) => inside(f, c)), `in a house at ${c}`);
    for (const f of FOOTPATHS) assert.ok(distTo(f.pts, c) > PATH_HALF, `on a footpath at ${c}`);
  }
  for (const d of DOORS) assert.ok(!hits([d.x, d.z], 0.3), `the door ${d.id} shut off`);
});

test("the back garden's bench and feeder in their own garden, on or by the patio, off the house and its things", () => {
  const P = plots();
  const feet = SEMIS.map((s) => lotRing(s, 0, SEMI.depth));
  for (const d of SEMI_DRESS) {
    const mine = [...P.lines, ...P.sheds, ...P.trees].filter((t) => t.home === d.home).map((t) => t.at);
    for (const [what, p, r] of [['bench', d.bench?.at, 1.2], ['feeder', d.feeder, 1.0]] as const) {
      if (!p) continue;
      assert.equal(ownerAt(p), d.home, `${d.home}: its ${what} in another's garden`);
      assert.ok(!feet.some((f) => inside(f, p) || distTo(f, p, true) < 0.5), `${d.home}: its ${what} against the house`);
      for (const q of mine) assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1]) > r, `${d.home}: its ${what} in its shed, line or tree`);
    }
  }
  assert.equal(SEMI_DRESS_OF.size, SEMI_DRESS.length);
});

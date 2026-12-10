// The bungalow quarter done up (bungalowdress.ts; docs/bungalows-plan.md, the owner's ask, 2026-12-08): every bungalow
// its own mix of drives, gardens, windows and things about, the same every time; the drive and the path laid where the
// front wall is gapped for them; every front door reached from the pavement up the path and along to the step, every
// garage up its drive; what's about in its own garden and off the house, the drive, the path, the bins and its shed,
// line and trees; its people by day on the land and out of every solid, the walkers on the pavement and up the path.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BBQ_AT, BEDS, BENCH_AT, BUNG_DRESS, BUNG_DRESS_OF, BUNG_IDLE, BUNG_MOVERS, BUNG_SOLIDS, CURTAINS, KIT, SPOT, TABLE_AT, WALKS, at, footY, uOf, xvOf } from '../src/scripts/city3d/bungalowdress';
import { BUNGALOW, BUNGALOWS, COUNCIL_SOLIDS, SEMIS, lotRing } from '../src/scripts/city3d/council';
import { HOMES, gapsOf, ownerAt, plotSolids, plots } from '../src/scripts/city3d/villageplots';
import { rollsOf } from '../src/scripts/city3d/terracedress';
import { FOOTPATHS, PATH_HALF, type Pt } from '../src/scripts/city3d/south';
import { PLAN, onSlab } from '../src/scripts/city3d/streetplan';
import { southLift } from '../src/scripts/city3d/southground';
import { moment } from '../src/scripts/city3d/parklife';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';
import type { Box } from '../src/scripts/city3d/solids';

const OF = new Map(BUNGALOWS.map((s) => [s.id, s]));
const R = 0.18;
const hitsIn = (list: Box[], p: Pt, r = R) => list.some((b) => p[0] > b[0] - r && p[0] < b[2] + r && p[1] > b[1] - r && p[1] < b[3] + r);
const PLOT_SOLIDS = plotSolids();
const ALL = [...BUNG_SOLIDS, ...PLOT_SOLIDS, ...COUNCIL_SOLIDS];
const along = (a: Pt, c: Pt, step = 0.1): Pt[] => {
  const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / step));
  return Array.from({ length: n + 1 }, (_, k): Pt => [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
};
const near = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const FEET = [...BUNGALOWS.map((s) => lotRing(s, 0, BUNGALOW.depth)), ...SEMIS.map((s) => lotRing(s, 0, 4.6))];

test('every bungalow dressed its own way, the same every time, and the quarter a mix', () => {
  assert.equal(BUNG_DRESS.length, BUNGALOWS.length);
  assert.equal(BUNG_DRESS_OF.size, BUNG_DRESS.length);
  const a = rollsOf('bungalow:bungalow-0');
  const b = rollsOf('bungalow:bungalow-0');
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
  const count = <K>(f: (d: (typeof BUNG_DRESS)[number]) => K) => BUNG_DRESS.reduce((m, d) => m.set(f(d), (m.get(f(d)) ?? 0) + 1), new Map<K, number>());
  for (const [what, k] of [['drives', count((d) => d.drive)], ['gardens', count((d) => d.garden)], ['windows', count((d) => d.window)], ['features', count((d) => d.feature?.kind)]] as const) assert.ok(k.size >= 3, `the ${what} too alike: ${[...k.entries()]}`);
  for (const d of BUNG_DRESS) assert.ok(d.curtain >= 0 && d.curtain < CURTAINS.length);
  for (const f of ['basket', 'milk', 'gnome', 'dish', 'bbq', 'greenhouse', 'feeder', 'washing'] as const) assert.ok(BUNG_DRESS.some((d) => d[f]), `no ${f} anywhere`);
  assert.ok(BUNG_DRESS.some((d) => d.sit === 'bench') && BUNG_DRESS.some((d) => d.sit === 'table'));
});

test("the drive and the path where the front wall is gapped for them (villageplots.ts gapsOf), the drive the garage's", () => {
  for (const s of BUNGALOWS) {
    const { gu, du } = gapsOf(HOMES.find((h) => h.id === s.id)!);
    assert.ok(Math.abs(uOf(s, SPOT.drive) - gu) < 1e-9, `${s.id}: its drive off its gap`);
    assert.ok(Math.abs(uOf(s, SPOT.path) - du) < 1e-9, `${s.id}: its path off its gap`);
    // (the drive's middle in front of the garage's, the path's off the house's front windows and outside the porch)
    assert.ok(SPOT.drive > SPOT.garage[0] + SPOT.driveW / 2 - 0.2 && SPOT.drive < SPOT.garage[1]);
    for (const w of SPOT.windows) assert.ok(Math.abs(SPOT.path - w.x) > w.w / 2 + SPOT.pathW / 2 - 0.05 || w.x > SPOT.door, `${s.id}: its path under a window`);
    // (the frame turns both ways: a point there and back)
    const p = at(s, 1.2, 0.7);
    const [x, v] = xvOf(s, p);
    assert.ok(Math.abs(x - 1.2) < 1e-9 && Math.abs(v - 0.7) < 1e-9);
  }
});

test('every front door is reached from the pavement, in through the gap and along to the step; every garage up its drive', () => {
  for (const d of BUNG_DRESS) {
    const s = OF.get(d.home)!;
    const mid = (SPOT.apron.v0 + SPOT.apron.v1) / 2;
    const way: Pt[] = [at(s, SPOT.path, d.wallLine + 0.4), at(s, SPOT.path, mid), at(s, SPOT.door, mid), at(s, SPOT.door, SPOT.step + 0.15)];
    for (let i = 0; i + 1 < way.length; i++) for (const p of along(way[i], way[i + 1])) assert.ok(!hitsIn(ALL, p, 0.15), `${d.home}: its way to the door blocked at ${p}`);
    for (const p of along(at(s, SPOT.drive, d.wallLine + 0.4), at(s, SPOT.drive, 0.8))) assert.ok(!hitsIn(ALL, p, 0.15), `${d.home}: its drive blocked at ${p}`);
  }
});

test("what's about in the front garden is inside it: off the drive, the path and its turn, the bins, the house and the wall", () => {
  for (const d of BUNG_DRESS) {
    const s = OF.get(d.home)!;
    const [A, B] = BEDS(d.wall);
    const things: [string, Pt | null, number][] = [
      ['feature', d.feature && [d.feature.x, d.feature.v], d.feature?.kind === 'conifer' ? KIT.conifer.r : d.feature?.kind === 'bath' ? KIT.bath.r : 0.3],
      ['rockery', d.rockery, KIT.rockery.r],
      ['gnome', d.gnome, 0.06],
    ];
    for (const [what, p, r] of things) {
      if (!p) continue;
      const [x, v] = p;
      const inA = x - r >= A.x0 - 0.05 && x + r <= A.x1 + 0.05;
      const inB = x - r >= B.x0 - 0.05 && x + r <= B.x1 + 0.05;
      assert.ok(inA || inB, `${d.home}: its ${what} off its beds (${x})`);
      assert.ok(v - r > 0 && v + r <= d.wall + 0.05, `${d.home}: its ${what} past the house or the wall (${v})`);
      // (off the path's turn to the step and the bins)
      const { x0, x1, v0, v1 } = SPOT.apron;
      assert.ok(!(x + r > x0 && x - r < x1 && v + r > v0 && v - r < v1), `${d.home}: its ${what} on the path's turn`);
      const [bx0, bx1, bv0, bv1] = SPOT.bins;
      assert.ok(!(x + r > bx0 && x - r < bx1 && v + r > bv0 && v - r < bv1), `${d.home}: its ${what} on the bins`);
      assert.equal(ownerAt(at(s, x, v)), d.home, `${d.home}: its ${what} in another's garden`);
    }
  }
});

test("the back garden's things in their own garden, off the house and its shed, line and trees, the greenhouse whole", () => {
  const P = plots();
  for (const d of BUNG_DRESS) {
    const s = OF.get(d.home)!;
    const mine = [...P.lines, ...P.trees].filter((t) => t.home === d.home).map((t) => t.at);
    const sheds = P.sheds.filter((t) => t.home === d.home).map((t) => t.at);
    const things: [string, Pt | null | undefined, number][] = [
      ['bench', d.sit === 'bench' ? at(s, BENCH_AT[0], BENCH_AT[1]) : null, 0.6],
      ['table', d.sit === 'table' ? at(s, TABLE_AT[0], TABLE_AT[1]) : null, 1.0],
      ['barbecue', d.bbq ? at(s, BBQ_AT[0], BBQ_AT[1]) : null, 0.3],
      ['greenhouse', d.greenhouse?.at, 1.2],
      ['feeder', d.feeder, 0.2],
    ];
    for (const [what, p, r] of things) {
      if (!p) continue;
      assert.equal(ownerAt(p), d.home, `${d.home}: its ${what} in another's garden`);
      assert.ok(!FEET.some((f) => inside(f, p) || distTo(f, p, true) < Math.min(r, 0.3)), `${d.home}: its ${what} in a house`);
      for (const q of mine) assert.ok(near(p, q) > r + 0.3, `${d.home}: its ${what} on its line or tree`);
      for (const q of sheds) assert.ok(near(p, q) > r + 0.9, `${d.home}: its ${what} on its shed`);
    }
    if (d.greenhouse) {
      // (every corner of it in its own garden, and no fence through it)
      const [x, v] = xvOf(s, d.greenhouse.at);
      const { w, d: dd } = KIT.greenhouse;
      for (const [a, b] of [[-w / 2, -dd / 2], [w / 2, -dd / 2], [w / 2, dd / 2], [-w / 2, dd / 2]]) assert.equal(ownerAt(at(s, x + a, v + b)), d.home, `${d.home}: its greenhouse over its fence`);
    }
  }
});

test('the solids on no footpath, in no house, before no door, and none on the pavement', () => {
  for (const b of BUNG_SOLIDS) {
    const c: Pt = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    assert.ok(!FEET.some((f) => inside(f, c)), `in a house at ${c}`);
    for (const f of FOOTPATHS) assert.ok(distTo(f.pts, c) > PATH_HALF, `on a footpath at ${c}`);
    const s = BUNGALOWS.reduce((best, q) => (near(q.at, c) < near(best.at, c) ? q : best));
    const [, v] = xvOf(s, c);
    assert.ok(v < BUNG_DRESS_OF.get(s.id)!.wallLine, `on the pavement at ${c}`);
  }
});

test('its people by day, on the land and out of every solid; the walkers on the pavement and up the path, and in', () => {
  assert.ok(BUNG_IDLE.length >= 6, `${BUNG_IDLE.length} about`);
  assert.ok(BUNG_MOVERS.length >= 2, `${BUNG_MOVERS.length} walking home`);
  for (const p of BUNG_IDLE) {
    assert.ok(p.when && p.when(12) && !p.when(23), 'out by day only');
    const q: Pt = [p.x, p.z];
    if (p.act !== 'sit') {
      assert.ok(!hitsIn(ALL, q, 0.12), `someone in a solid at ${q}`);
      assert.ok(Math.abs(p.y! - footY(q)) < 1e-9);
    }
    assert.ok(!FEET.some((f) => inside(f, q)), `someone in a house at ${q}`);
  }
  for (const { home, walk } of WALKS) {
    const s = OF.get(home)!;
    const d = BUNG_DRESS_OF.get(home)!;
    for (let i = 0; i + 1 < walk.length; i++)
      for (const p of along(walk[i], walk[i + 1], 0.1)) {
        assert.ok(!hitsIn(ALL, p, 0.12), `${home}: its walker through a solid at ${p}`);
        assert.ok(!FEET.some((f) => inside(f, p)), `${home}: its walker through a house at ${p}`);
        const [, v] = xvOf(s, p);
        // (out in the street: on its pavement, never off the kerb; in its own garden: its path)
        if (v > d.wallLine) assert.ok(onSlab(PLAN, p), `${home}: its walker off the kerb at ${p}`);
      }
  }
  // (the walkers go in a while and come back out: off the map while indoors, on the land while out)
  const out = moment();
  for (const m of BUNG_MOVERS) {
    let away = 0;
    for (let t = 0; t < 300; t += 0.5) {
      m.at(t, out);
      if (out.x < -1e4) away++;
      else assert.ok(Math.abs(out.y - (0.15 + southLift(out.x, out.z))) < 1e-9);
    }
    assert.ok(away > 0 && away < 600, `${m.id} never goes in, or never comes out`);
  }
});

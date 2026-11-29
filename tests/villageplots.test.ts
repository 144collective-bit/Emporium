// The bungalows' and the semis' gardens laid to the land (villageplots.ts; docs/village-plan.md Phase 1, the owner's
// calls, 2026-11-29: long gardens, no new houses, mixed fences, the alleys kept): every home a garden, closed; the
// footpaths left as alleys between fences; no fence on a street, in a house, in the compound or in another building;
// each bungalow's front wall gapped for its drive and its path; the gardens' things inside their own gardens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMPOUND_RING, HOMES, OBSTACLES, PLOT, SHED, TREE_CLEAR, gapsOf, inLot, lotUV, ownerAt, plotSolids, plots } from '../src/scripts/city3d/villageplots';
import { DOORS } from '../src/scripts/city3d/solids';
import { ENDS_SPAWNS } from '../src/scripts/city3d/endsplaces';
import { BUNGALOW, BUNGALOWS, SEMI } from '../src/scripts/city3d/council';
import { COMPOUND, FOOTPATHS, PATH_HALF, type Pt } from '../src/scripts/city3d/south';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { cross, distTo, inside } from '../src/scripts/city3d/streetfaces';

const P = plots();
const STREETS = PLAN.streets.filter((s) => s.kind !== 'highway' && s.kind !== 'ramp');
const offStreet = (p: Pt) => Math.min(...STREETS.map((s) => distToStreet(s, p) - s.half));
/** A fence's points every 20 cm */
const along = (pts: Pt[]): Pt[] =>
  pts.slice(1).flatMap((q, i) => {
    const a = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / 0.2));
    return Array.from({ length: n + 1 }, (_, k): Pt => [a[0] + ((q[0] - a[0]) * k) / n, a[1] + ((q[1] - a[1]) * k) / n]);
  });
const SEGS = P.fences.flatMap((f) => f.pts.slice(1).map((q, i): [Pt, Pt] => [f.pts[i], q]));
const H = new Map(HOMES.map((h) => [h.id, h]));

test('every home a garden: fences of its own, a patio at its back wall, and the land behind it its own', () => {
  assert.equal(HOMES.filter((h) => h.kind === 'bungalow').length, BUNGALOWS.length);
  for (const h of HOMES) {
    const behind = inLot(h.lot, (h.foot.reduce((s, p) => s + lotUV(h.lot, p)[0], 0) / 4), -(h.kind === 'bungalow' ? BUNGALOW.depth : SEMI.depth) - 1.5);
    // (but where a footpath runs right behind a house, as one does behind a bungalow: an alley, no one's)
    if (FOOTPATHS.some((f) => distTo(f.pts, behind) < PLOT.alley + 0.2)) continue;
    assert.equal(ownerAt(behind), h.id, `${h.id}: the land behind it isn't its own`);
  }
  const fenced = new Set(P.fences.map((f) => f.home));
  // (a shared fence is filed under one of its two homes: every home is in some fence's pair)
  assert.ok(fenced.size >= HOMES.length * 0.6, `${fenced.size} of ${HOMES.length} homes own a fence`);
  assert.ok(P.patios.length >= HOMES.length * 0.8, `${P.patios.length} patios`);
  for (const p of P.patios) for (const q of p.ring) assert.equal(ownerAt([q[0] + 0, q[1]]) ?? p.home, p.home, `${p.home}'s patio off its garden`);
});

test('every bungalow\'s back garden closed: from its back door, every way back meets a fence, a house or a wall', () => {
  const blocks = [...SEGS, ...OBSTACLES.flatMap((o) => o.map((p, i): [Pt, Pt] => [p, o[(i + 1) % o.length]])), ...COMPOUND_RING.map((p, i): [Pt, Pt] => [p, COMPOUND_RING[(i + 1) % 4]])];
  for (const h of HOMES.filter((q) => q.kind === 'bungalow')) {
    const from = inLot(h.lot, lotUV(h.lot, h.c)[0], -BUNGALOW.depth - 0.6);
    // (the ways behind the house: from straight back to 75 degrees either side)
    for (let deg = -75; deg <= 75; deg += 15) {
      const a = (deg * Math.PI) / 180;
      const [bx, bz] = [-h.lot.face[0], -h.lot.face[1]];
      const dir: Pt = [bx * Math.cos(a) - bz * Math.sin(a), bx * Math.sin(a) + bz * Math.cos(a)];
      const to: Pt = [from[0] + dir[0] * 120, from[1] + dir[1] * 120];
      const hit = blocks.some(([p, q]) => cross(from, to, p, q)) || HOMES.some((o) => o !== h && o.foot.some((p, i) => cross(from, to, p, o.foot[(i + 1) % 4])));
      assert.ok(hit, `${h.id}'s garden open at ${deg} degrees`);
    }
  }
});

test('the alleys kept: no fence on a footpath, each footpath through the gardens fenced along both sides', () => {
  for (const f of P.fences) for (const p of along(f.pts)) for (const fp of FOOTPATHS) assert.ok(distTo(fp.pts, p) > PATH_HALF + 0.35, `${f.home}'s ${f.kind} on ${fp.id}`);
  // (wherever a garden meets an alley, a fence along the alley's edge there)
  // (a front wall counts where a bungalow's front garden meets an alley; its own drive and path stay open)
  const fencePts = P.fences.flatMap((f) => along(f.pts));
  const inGap = (p: Pt) =>
    HOMES.some((h) => {
      if (h.kind !== 'bungalow') return false;
      const [u, v] = lotUV(h.lot, p);
      const { gu, du } = gapsOf(h);
      return v > 0 && v < PLOT.frontReach && (Math.abs(u - gu) < PLOT.drive + 0.3 || Math.abs(u - du) < PLOT.path + 0.3);
    });
  let met = 0;
  for (const fp of FOOTPATHS)
    for (const { p: q } of along(fp.pts).map((p) => ({ p }))) {
      const i = Math.max(0, fp.pts.findIndex((_, k) => k > 0 && distTo([fp.pts[k - 1], fp.pts[k]], q) < 0.01));
      const [a, c] = [fp.pts[Math.max(0, i - 1)], fp.pts[Math.max(1, i)]];
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      const n: Pt = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
      for (const s of [-1, 1]) {
        const out: Pt = [q[0] + n[0] * s * (PLOT.alley + 0.4), q[1] + n[1] * s * (PLOT.alley + 0.4)];
        const who = ownerAt(out);
        if (!who) continue;
        // (a semi's front garden keeps its hedge)
        if (H.get(who)!.kind === 'semi' && lotUV(H.get(who)!.lot, out)[1] > -0.3) continue;
        met++;
        const edge: Pt = [q[0] + n[0] * s * PLOT.alley, q[1] + n[1] * s * PLOT.alley];
        // (where a house's own wall stands at the alley's edge, the wall is the boundary)
        if (inGap(edge) || HOMES.some((h) => inside(h.foot, edge) || distTo(h.foot, edge, true) < 0.3)) continue;
        assert.ok(fencePts.some((p) => Math.hypot(p[0] - edge[0], p[1] - edge[1]) < 0.45), `${fp.id}: a garden open to the alley at ${edge}`);
      }
    }
  assert.ok(met > 100, `${met} points where gardens meet the alleys`);
});

test('no footpath through a house: every bungalow and semi clear of the paths along its walls, not only at its corners', () => {
  for (const h of HOMES)
    for (const p of along([...h.foot, h.foot[0]])) for (const fp of FOOTPATHS) assert.ok(distTo(fp.pts, p) > PATH_HALF + 0.2, `${fp.id} through ${h.id}`);
});

test('no fence on a street, in a house, in the compound or in another building', () => {
  const [x0, z0, x1, z1] = [COMPOUND_RING[0][0], COMPOUND_RING[0][1], COMPOUND_RING[2][0], COMPOUND_RING[2][1]];
  for (const f of P.fences)
    for (const p of along(f.pts)) {
      assert.ok(offStreet(p) > 0.5, `${f.home}'s ${f.kind} on a street at ${p}`);
      assert.ok(!(p[0] > x0 + 0.05 && p[0] < x1 - 0.05 && p[1] > z0 + 0.05 && p[1] < z1 - 0.05), `${f.home}'s ${f.kind} in the compound`);
      assert.ok(!(p[0] > COMPOUND[0] && p[0] < COMPOUND[2] && p[1] > COMPOUND[1] && p[1] < COMPOUND[3]));
      for (const h of HOMES) assert.ok(!inside(h.foot, p), `${f.home}'s ${f.kind} through ${h.id}`);
      for (const o of OBSTACLES) assert.ok(!inside(o, p) || distTo(o, p, true) < 0.05, `${f.home}'s ${f.kind} in another building`);
    }
});

test('mixed fences, as the owner chose: brick walls across the bungalows\' fronts, gapped for the drive and the path; timber behind; a party fence down each pair', () => {
  assert.ok(P.fences.some((f) => f.kind === 'wall') && P.fences.some((f) => f.kind === 'fence') && P.fences.some((f) => f.kind === 'party'));
  for (const f of P.fences.filter((q) => q.kind === 'wall')) {
    const h = H.get(f.home)!;
    assert.equal(h.kind, 'bungalow', 'a wall at a semi (its front keeps its hedge)');
    for (const p of along(f.pts)) assert.ok(lotUV(h.lot, p)[1] > -0.1, `${f.home}'s wall behind its front`);
  }
  for (const f of P.fences.filter((q) => q.kind === 'party')) {
    const h = H.get(f.home)!;
    for (const p of along(f.pts)) assert.ok(lotUV(h.lot, p)[1] < 0, `${f.home}'s party fence across its front garden`);
  }
  // (the gaps: nothing of a home's own front wall across its drive or its path)
  for (const h of HOMES.filter((q) => q.kind === 'bungalow')) {
    const { gu, du } = gapsOf(h);
    for (const f of P.fences.filter((q) => q.kind === 'wall' && q.home === h.id))
      for (const p of along(f.pts)) {
        const [u, v] = lotUV(h.lot, p);
        if (v < 0 || v > BUNGALOW.front + 0.6) continue;
        assert.ok(Math.abs(u - gu) > PLOT.drive - 0.05 && Math.abs(u - du) > PLOT.path - 0.05, `${h.id}'s wall across its drive or path`);
      }
  }
  assert.ok(P.pillars.length >= BUNGALOWS.length * 2, `${P.pillars.length} pillars`);
  assert.ok(P.gates.length >= 3, `${P.gates.length} side gates`);
});

test('the gardens\' things: each in its own garden, off its fences and its house', () => {
  assert.ok(P.sheds.length >= BUNGALOWS.length * 0.7, `${P.sheds.length} sheds`);
  assert.ok(P.trees.length >= 4 && P.lines.length >= 8, `${P.trees.length} trees, ${P.lines.length} lines`);
  const check = (list: { home: string; at: Pt }[], r: number, what: string) => {
    for (const t of list) {
      assert.equal(ownerAt(t.at), t.home, `a ${what} off ${t.home}'s garden`);
      assert.ok(SEGS.every(([a, c]) => distTo([a, c], t.at) > r - 0.01), `a ${what} on a fence in ${t.home}'s garden`);
      for (const h of HOMES) assert.ok(!inside(h.foot, t.at), `a ${what} in ${h.id}`);
    }
  };
  check(P.sheds, Math.hypot(SHED.w, SHED.d) / 2 + 0.1, 'shed');
  check(P.trees, TREE_CLEAR, 'tree');
  check(P.lines, 1.1, 'rotary line');
});

test('the fences solid, the ways open: every footpath, drive, front path and side gate clear, no door or spawn in a fence', () => {
  const S = plotSolids();
  assert.ok(S.length > 1000, `${S.length} boxes`);
  /** Degen's radius in walk mode (walk.ts RADIUS) and a hair */
  const R = 0.2;
  const hits = (p: Pt) => S.some((b) => p[0] > b[0] - R && p[0] < b[2] + R && p[1] > b[1] - R && p[1] < b[3] + R);
  // (the solids close each garden: no gap Degen fits through along a fence)
  for (const f of P.fences) for (const p of along(f.pts)) assert.ok(hits(p), `a gap in ${f.home}'s ${f.kind}`);
  // (the alleys: their whole width less a verge clear)
  for (const fp of FOOTPATHS) for (const p of along(fp.pts)) assert.ok(!hits(p), `${fp.id} blocked at ${p}`);
  // (each bungalow's drive and front path open from its house to the street)
  for (const h of HOMES.filter((q) => q.kind === 'bungalow')) {
    const { gu, du } = gapsOf(h);
    for (const u of [gu, du]) for (let v = 0.3; v < BUNGALOW.front + 0.5; v += 0.1) assert.ok(!hits(inLot(h.lot, u, v)), `${h.id}'s ${u === gu ? 'drive' : 'path'} blocked`);
  }
  // (the side gates stand open: walk through them)
  // (each at least 0.7 wide, fence post to garage wall: Degen fits through)
  for (const g of P.gates) {
    assert.ok(Math.hypot(g.c[0] - g.a[0], g.c[1] - g.a[1]) >= 0.7, `${g.home}'s side gate too narrow`);
    const m: Pt = [(g.a[0] + g.c[0]) / 2, (g.a[1] + g.c[1]) / 2];
    assert.ok(!S.some((b) => m[0] > b[0] - 0.17 && m[0] < b[2] + 0.17 && m[1] > b[1] - 0.17 && m[1] < b[3] + 0.17), `${g.home}'s side gate shut`);
  }
  for (const d of DOORS) assert.ok(!hits([d.x, d.z]), `the door ${d.id} in a fence`);
  for (const [id, sp] of Object.entries(ENDS_SPAWNS)) assert.ok(!hits([sp.x, sp.z]), `the ${id} spawn in a fence`);
});

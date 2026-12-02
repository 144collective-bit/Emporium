// Aldwyn's Green's terraces dressed (terracedress.ts; docs/townhouse-plan.md, the owner's ask, 2026-12-02): every
// house its own mix of front walls, floors, windows and things about, the same every time; each yard closed but for a
// gate onto its alley, the gate wide enough to walk through; the alleys, ginnels, footpaths, doors and spawns clear of
// the yards' solids; the yards' things in their own yards, off the walls, the houses and the sheds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CURTAINS, DRESS, DRESS_OF, YARD, YARD_SOLIDS, backRuns, inHouse, onWay } from '../src/scripts/city3d/terracedress';
import { GARDENS } from '../src/scripts/city3d/southgardens';
import { ALLEYS, GINNELS, HOUSES, TERRACE, TERRACE_GROUND_SOLIDS, houseFoot } from '../src/scripts/city3d/southterraces';
import { FOOTPATHS, PATH_HALF, SOUTH_BLOCKS, type Pt } from '../src/scripts/city3d/south';
import { DOORS } from '../src/scripts/city3d/solids';
import { ENDS_SPAWNS } from '../src/scripts/city3d/endsplaces';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';

const R = 0.18;
const hits = (p: Pt, r = R) => YARD_SOLIDS.some((b) => p[0] > b[0] - r && p[0] < b[2] + r && p[1] > b[1] - r && p[1] < b[3] + r);
const along = (a: Pt, c: Pt, step = 0.1): Pt[] => {
  const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / step));
  return Array.from({ length: n + 1 }, (_, k): Pt => [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
};
const G = new Map(GARDENS.map((g) => [g.house, g]));

test('every house dressed its own way, the same every time, and the street a mix', () => {
  assert.equal(DRESS.length, HOUSES.length);
  const count = <K extends string>(f: (d: (typeof DRESS)[number]) => K) => DRESS.reduce((m, d) => m.set(f(d), (m.get(f(d)) ?? 0) + 1), new Map<K, number>());
  for (const [what, k] of [['front walls', count((d) => d.front)], ['floors', count((d) => d.floor)], ['windows', count((d) => d.window)]] as const) {
    assert.ok(k.size >= 3, `the ${what} all alike`);
    for (const n of k.values()) assert.ok(n > HOUSES.length * 0.08, `the ${what} lopsided: ${[...k.entries()]}`);
  }
  for (const d of DRESS) assert.ok(d.curtain >= 0 && d.curtain < CURTAINS.length);
  assert.ok(DRESS.some((d) => d.bike) && DRESS.some((d) => d.dish) && DRESS.some((d) => d.basket) && DRESS.some((d) => d.windowBox));
  assert.ok(DRESS.some((d) => d.party === 'brick') && DRESS.some((d) => d.party === 'timber'));
});

test('each yard with an alley behind it has a gate onto it, a walk wide, away from the shed; the rest of the back wall whole', () => {
  let gates = 0;
  for (const a of ALLEYS) {
    const d = DRESS_OF.get(a.house)!;
    const g = G.get(a.house);
    if (!g || !d.gate) continue;
    gates++;
    const w = Math.hypot(d.gate[1][0] - d.gate[0][0], d.gate[1][1] - d.gate[0][1]);
    assert.ok(Math.abs(w - YARD.gate) < 1e-6, `${a.house}'s gate ${w.toFixed(2)} wide`);
    // (open: the middle of the gate clear of every solid by Degen's radius)
    const m: Pt = [(d.gate[0][0] + d.gate[1][0]) / 2, (d.gate[0][1] + d.gate[1][1]) / 2];
    assert.ok(!hits(m), `${a.house}'s gate shut`);
    if (g.shed) for (const p of g.shed) assert.ok(distTo(d.gate, p) > 0.2, `${a.house}'s gate onto its shed`);
    // (the back wall's runs and the gate add up to the wall)
    const runs = backRuns(a.house);
    const len = runs.reduce((s, [p, q]) => s + Math.hypot(q[0] - p[0], q[1] - p[1]), 0) + w;
    assert.ok(Math.abs(len - Math.hypot(g.back[1][0] - g.back[0][0], g.back[1][1] - g.back[0][1])) < 0.01, `${a.house}'s back wall in pieces`);
  }
  assert.ok(gates > ALLEYS.length * 0.8, `${gates} gates of ${ALLEYS.length} alleys`);
});

test('the yards solid, the ways open: no solid on an alley, a ginnel or a footpath, nor on a door or a spawn', () => {
  assert.ok(YARD_SOLIDS.length > 2000, `${YARD_SOLIDS.length} boxes`);
  // (every fence and back wall closed: no gap Degen fits through along one)
  for (const g of GARDENS) {
    // (but where one crosses an alley or a ginnel: left open)
    for (const [a, c] of g.fences) for (const p of along(a, c)) assert.ok(hits(p, 0.05) || onWay(p) || along(a, c).some((q) => onWay(q) && Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.25), `a gap in ${g.house}'s fence`);
    for (const [a, c] of backRuns(g.house)) for (const p of along(a, c)) assert.ok(hits(p, 0.05) || onWay(p) || along(a, c).some((q) => onWay(q) && Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.25), `a gap in ${g.house}'s back wall`);
  }
  // (the alleys' middles: a strip down each, clear)
  for (const a of ALLEYS) {
    const [p0, p1, p2, p3] = a.poly;
    const mid0: Pt = [(p0[0] + p3[0]) / 2, (p0[1] + p3[1]) / 2];
    const mid1: Pt = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
    // (its middle stretch: at its ends it meets the next house's alley, round a yard's corner where the row bends)
    const L = Math.hypot(mid1[0] - mid0[0], mid1[1] - mid0[1]);
    for (const p of along(mid0, mid1, 0.2).filter((q) => Math.min(Math.hypot(q[0] - mid0[0], q[1] - mid0[1]), Math.hypot(q[0] - mid1[0], q[1] - mid1[1])) > Math.min(0.5, L / 4)))
      assert.ok(!hits(p, 0.1), `${a.house}'s alley blocked at ${p}`);
  }
  for (const g of GINNELS) {
    const L = TERRACE.yard + TERRACE.depth + TERRACE.rear + TERRACE.alley;
    // (down its middle, from the street to the alley behind)
    const end: Pt = [g.at[0] - g.face[0] * (L - TERRACE.yard - 0.5), g.at[1] - g.face[1] * (L - TERRACE.yard - 0.5)];
    for (const p of along(g.at, end, 0.2)) assert.ok(!hits(p, 0.1), `a ginnel blocked at ${p}`);
  }
  for (const f of FOOTPATHS) for (let i = 1; i < f.pts.length; i++) for (const p of along(f.pts[i - 1], f.pts[i], 0.3)) assert.ok(!hits(p, PATH_HALF * 0.5), `${f.id} blocked`);
  for (const d of DOORS) assert.ok(!hits([d.x, d.z]), `the door ${d.id} in a yard's wall`);
  for (const [id, s] of Object.entries(ENDS_SPAWNS)) assert.ok(!hits([s.x, s.z]), `the ${id} spawn in a yard's wall`);
});

test("the yards' things: each in its own yard, off its walls, its house, its patio's edge and its shed", () => {
  const inYard = (house: string, p: Pt) => inside(G.get(house)!.yard, p);
  for (const d of DRESS) {
    const g = G.get(d.house);
    const things: [string, Pt, number][] = [...d.bins.map((p): [string, Pt, number] => ['a bin', p, YARD.bin.w / 2]), ...(d.feeder ? [['a feeder', d.feeder, 0.1] as [string, Pt, number]] : []), ...(d.line ? d.line.map((p): [string, Pt, number] => ['a line post', p, 0.05]) : [])];
    if (!g) {
      assert.equal(things.length, 0, `${d.house}: things with no yard`);
      continue;
    }
    for (const [what, p, r] of things) {
      assert.ok(inYard(d.house, p), `${what} out of ${d.house}'s yard`);
      assert.ok(!inHouse(p), `${what} in a house`);
      for (const [a, c] of [...g.fences, ...backRuns(d.house)]) assert.ok(distTo([a, c], p) > r, `${what} in ${d.house}'s wall`);
      if (g.shed) assert.ok(!inside(g.shed, p) && distTo(g.shed, p, true) > r, `${what} in ${d.house}'s shed`);
    }
    if (d.line) assert.ok(Math.hypot(d.line[1][0] - d.line[0][0], d.line[1][1] - d.line[0][1]) >= YARD.lineLeast, `${d.house}'s line too short`);
  }
  assert.ok(DRESS.filter((d) => d.line).length > HOUSES.length * 0.2 && DRESS.some((d) => d.feeder) && DRESS.some((d) => d.bins.length === 2));
});

test('on foot from the street: every alley and every yard gate still reached, round the yards\' walls and the houses', () => {
  const blocks = [...new Set(HOUSES.map((h) => h.block))].map((id) => SOUTH_BLOCKS.find((b) => b.id === id)!);
  const R2 = 0.17;
  const solids = [...YARD_SOLIDS, ...TERRACE_GROUND_SOLIDS];
  const feet = HOUSES.map((h) => houseFoot(h));
  const S = 0.2;
  for (const b of blocks) {
    const box = [Math.min(...b.poly.map((p) => p[0])) - 3, Math.min(...b.poly.map((p) => p[1])) - 3, Math.max(...b.poly.map((p) => p[0])) + 3, Math.max(...b.poly.map((p) => p[1])) + 3];
    const [nx, nz] = [Math.ceil((box[2] - box[0]) / S), Math.ceil((box[3] - box[1]) / S)];
    const at = (i: number, j: number): Pt => [box[0] + (i + 0.5) * S, box[1] + (j + 0.5) * S];
    const near = solids.filter((q) => q[2] > box[0] && q[0] < box[2] && q[3] > box[1] && q[1] < box[3]);
    const nearFeet = feet.filter((f) => f.some((p) => p[0] > box[0] && p[0] < box[2] && p[1] > box[1] && p[1] < box[3]));
    const blocked = new Uint8Array(nx * nz);
    // (each wall's box, grown by Degen's radius, stamped on the grid; each house's footprint filled)
    const cells = (x0: number, z0: number, x1: number, z1: number, f: (i: number, j: number) => void) => {
      for (let i = Math.max(0, Math.floor((x0 - box[0]) / S)); i <= Math.min(nx - 1, Math.floor((x1 - box[0]) / S)); i++)
        for (let j = Math.max(0, Math.floor((z0 - box[1]) / S)); j <= Math.min(nz - 1, Math.floor((z1 - box[1]) / S)); j++) f(i, j);
    };
    for (const q of near)
      cells(q[0] - R2, q[1] - R2, q[2] + R2, q[3] + R2, (i, j) => {
        const p = at(i, j);
        if (p[0] > q[0] - R2 && p[0] < q[2] + R2 && p[1] > q[1] - R2 && p[1] < q[3] + R2) blocked[i * nz + j] = 1;
      });
    for (const f of nearFeet)
      cells(Math.min(...f.map((p) => p[0])), Math.min(...f.map((p) => p[1])), Math.max(...f.map((p) => p[0])), Math.max(...f.map((p) => p[1])), (i, j) => {
        if (inside(f, at(i, j))) blocked[i * nz + j] = 1;
      });
    // (from every open cell outside the block: the streets round it)
    const seen = new Uint8Array(nx * nz);
    const queue: number[] = [];
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        if (!blocked[i * nz + j] && !inside(b.poly, at(i, j))) {
          seen[i * nz + j] = 1;
          queue.push(i * nz + j);
        }
    for (let k = 0; k < queue.length; k++) {
      const [i, j] = [Math.floor(queue[k] / nz), queue[k] % nz];
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [a, c] = [i + di, j + dj];
        if (a < 0 || c < 0 || a >= nx || c >= nz) continue;
        const q = a * nz + c;
        if (!seen[q] && !blocked[q]) {
          seen[q] = 1;
          queue.push(q);
        }
      }
    }
    const reached = (p: Pt) => {
      const [i, j] = [Math.floor((p[0] - box[0]) / S), Math.floor((p[1] - box[1]) / S)];
      // (the cell or one beside it: a point's cell may be just in a wall's margin)
      return [-1, 0, 1].some((di) => [-1, 0, 1].some((dj) => seen[(i + di) * nz + (j + dj)] === 1));
    };
    for (const a of ALLEYS.filter((q) => HOUSES.find((h) => h.id === q.house)!.block === b.id)) {
      const c: Pt = [a.poly.reduce((v, p) => v + p[0], 0) / 4, a.poly.reduce((v, p) => v + p[1], 0) / 4];
      assert.ok(reached(c), `${a.house}'s alley cut off`);
      const d = DRESS_OF.get(a.house)!;
      if (d.gate) assert.ok(reached([(d.gate[0][0] + d.gate[1][0]) / 2, (d.gate[0][1] + d.gate[1][1]) / 2]), `${a.house}'s yard gate cut off`);
    }
  }
});

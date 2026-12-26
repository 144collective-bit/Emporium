// The rest of Larkhill's campus (larkcampus.ts, docs/campus-plan.md Phase 4): Lark Row, the science block and its
// lecture theatre, the students' union and its terrace, the halls of residence: each on its block, off every street
// and lane, under the old roof's cap, apart from one another with ways through, the doors clear, the names made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAMPUS_DOORS, CAMPUS_SOLIDS, HALLS, HALL_KIT, LINK, ROW, S, SCIENCE, SCIENCE_TOP, TERRACE, TERRACE_WALLS, THEATRE, UNION, porchRect } from '../src/scripts/city3d/larkcampus';
import { CAMPUS_TOP, SHOPS, shopRect } from '../src/scripts/city3d/larkrow';
import { LANE_HALF, LANE_PIECES, LARK_BLOCKS, LARK_LAMPS, inLarkhill } from '../src/scripts/city3d/larkhill';
import { EMPORIUM_ROOF } from '../src/scripts/city3d/projects';
import { PLAN, distToStreet, inPoly } from '../src/scripts/city3d/streetplan';
import { SOLIDS } from '../src/scripts/city3d/solids';

type Rect = [number, number, number, number];
const corners = (r: readonly number[]): [number, number][] => [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]];
const block = (id: string) => LARK_BLOCKS.find((b) => b.id === id)!.poly;
const onBlock = (id: string, r: readonly number[]) => corners(r).every((p) => inPoly(block(id), p));
const apart = (a: Rect, b: Rect, m = 0) => a[2] + m <= b[0] || b[2] + m <= a[0] || a[3] + m <= b[1] || b[3] + m <= a[1];
const theatre: Rect = [THEATRE.x - THEATRE.r, THEATRE.z - THEATRE.r, THEATRE.x + THEATRE.r, THEATRE.z + THEATRE.r];

test('everything stands on its block, off every street and lane', () => {
  assert.ok(onBlock('lark-aw', [ROW.rect[0] - 0.5, ROW.rect[1], ROW.rect[2] + 0.5, ROW.rect[3] + 1.9]), 'Lark Row and its pavement');
  assert.ok(onBlock('lark-am', SCIENCE.rect) && onBlock('lark-am', LINK.rect) && onBlock('lark-am', theatre), 'the science block, the link, the theatre');
  assert.ok(onBlock('lark-ae', UNION.rect) && onBlock('lark-ae', [TERRACE.rect[0], TERRACE.rect[1], TERRACE.rect[2], TERRACE.rect[3] + 0.8]), 'the union and its terrace');
  for (const h of HALLS) assert.ok(onBlock(h.block, h.rect) && onBlock(h.block, [porchRect(h)[0], porchRect(h)[1], porchRect(h)[2], porchRect(h)[3] + 2.2]), `${h.name} on ${h.block}`);
  for (const s of CAMPUS_SOLIDS) {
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
  assert.ok(CAMPUS_TOP < EMPORIUM_ROOF - 0.4, `the tallest at ${CAMPUS_TOP.toFixed(2)}`);
  assert.ok(S + SCIENCE_TOP <= CAMPUS_TOP && S + HALL_KIT.h + HALL_KIT.rise <= CAMPUS_TOP);
  for (const s of CAMPUS_SOLIDS) assert.ok(s[4] <= CAMPUS_TOP);
});

test('Lark Row: ten shops side by side, made-up names, each its own', () => {
  assert.equal(SHOPS.length, 10);
  assert.ok(Math.abs(ROW.rect[2] - ROW.rect[0] - SHOPS.length * ROW.shop) < 1e-9, 'the shops fill the row');
  assert.equal(new Set(SHOPS.map((s) => s.name)).size, SHOPS.length);
  assert.equal(new Set(SHOPS.map((s) => s.paint)).size, SHOPS.length);
  for (const [k, s] of SHOPS.entries()) {
    assert.ok(/^[A-Z&' -]+$/.test(s.name), `${s.name}: letters only, no number or price`);
    assert.ok(s.h >= 5 && s.h <= 6);
    assert.ok(shopRect(k)[2] - shopRect(k)[0] === ROW.shop);
    if (k) assert.notEqual(s.h, SHOPS[k - 1].h, 'the roof line steps');
  }
  assert.ok(SHOPS.some((s) => s.kind === 'cafe') && SHOPS.some((s) => s.kind === 'books'));
});

test('the science block, its link and the theatre join up; the dome and the plant on the roof', () => {
  assert.equal(LINK.rect[0], SCIENCE.rect[2]);
  assert.ok(LINK.rect[2] > THEATRE.x - THEATRE.r && LINK.rect[2] < THEATRE.x, 'the link runs into the theatre');
  assert.ok(LINK.rect[1] > SCIENCE.rect[1] && LINK.rect[3] < SCIENCE.rect[3]);
  const D = SCIENCE.dome;
  assert.ok(D.x - D.r > SCIENCE.rect[0] + 1 && D.x + D.r < SCIENCE.rect[2] - 14 && D.z - D.r > SCIENCE.rect[1] + 1 && D.z + D.r < SCIENCE.rect[3] - 1, 'the dome on the roof, clear of the plant');
});

test('the union\'s terrace: a wall with a gap, the tables inside it', () => {
  assert.equal(TERRACE.rect[1], UNION.rect[3]);
  const [g0, g1] = TERRACE.wall.gap;
  assert.ok(g1 - g0 >= 2.4);
  for (const w of TERRACE_WALLS) assert.ok(!(w[3] === TERRACE.rect[3] && w[0] < g1 - 0.01 && w[2] > g0 + 0.01), 'the gap open');
  for (const [x, z] of TERRACE.tables) {
    assert.ok(x > TERRACE.rect[0] + 1.6 && x < TERRACE.rect[2] - 1.6 && z > TERRACE.rect[1] + 1.4 && z < TERRACE.rect[3] - 1.4, 'a table on the terrace');
    assert.ok(Math.abs(x - (g0 + g1) / 2) > 0.5 || z < TERRACE.rect[3] - 2, 'not in the way in');
  }
});

test('five halls, named after birds, ways through between them', () => {
  assert.equal(HALLS.length, 5);
  assert.equal(new Set(HALLS.map((h) => h.name)).size, 5);
  for (const h of HALLS) assert.ok(/^[A-Z]+ HOUSE$/.test(h.name));
  for (const a of HALLS) for (const b of HALLS) if (a !== b) assert.ok(apart(a.rect, b.rect, a.block === b.block ? 3 : 8), `${a.name} and ${b.name}`);
});

test('the doors clear, no lamp in a wall', () => {
  const doors = [...Object.values(CAMPUS_DOORS), ...HALLS.map((h) => ({ x: (porchRect(h)[0] + porchRect(h)[2]) / 2, z: porchRect(h)[3] + 0.7 }))];
  for (const d of doors) for (const s of SOLIDS) assert.ok(!(d.x > s[0] - 0.35 && d.x < s[2] + 0.35 && d.z > s[1] - 0.35 && d.z < s[3] + 0.35), `the door at ${d.x}, ${d.z} in a solid`);
  for (const [x, z] of LARK_LAMPS) for (const s of CAMPUS_SOLIDS) assert.ok(!(x > s[0] - 0.3 && x < s[2] + 0.3 && z > s[1] - 0.3 && z < s[3] + 0.3), 'a lamp in a wall');
});

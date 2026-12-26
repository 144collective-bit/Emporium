// Ironside Works' scrapyard and tip (ironscrap.ts; docs/industry-plan.md Phase 5): the yard on its block off every
// street and footpath, its fence with a gate at Breakers Lane's end and ways through where scrub has broken it;
// everything in it inside the fence and apart, a way clear from the gate to each gap; the tip a gentle mound of its
// own between the footpaths. No names: nothing here is signed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALER, BALES, CAP, CRANE, CRANE_TOP, FENCE, FENCES, GAPS, GATE, GRAB_AT, SCRAP_SOLIDS, SHELL, STACKS, TIP, TIP_BITS, TIP_GULLS, TIP_MOUND, TYRE_HEAPS, YARD } from '../src/scripts/city3d/ironscrap';
import { HALF, IRON_BLOCKS, IRON_LAMPS, IRON_LANES, IRON_PATHS, PATH_W, distTo, inside, toStreet, type Pt } from '../src/scripts/city3d/industry';
import { EMPORIUM_ROOF } from '../src/scripts/city3d/projects';
import { WALK_W } from '../src/scripts/city3d/layout';
import { CARS } from '../src/scripts/city3d/carspec';
import { SOLIDS as ALL_SOLIDS } from '../src/scripts/city3d/solids';
import { SLAB, baseAt, createGroundHeight } from '../src/scripts/city3d/groundheight';
import { rollsAt } from '../src/scripts/city3d/rolls';
import { FLIGHTS, PERIOD, REACH, poseAt } from '../src/scripts/city3d/airfield';
import { BASE_FLIGHTS } from '../src/scripts/city3d/airbaseflights';

const among = (s: readonly number[]) => SCRAP_SOLIDS.some((b) => [0, 1, 2, 3].every((k) => Math.abs(b[k] - s[k]) < 1e-9));
/** The city's solids but these */
const SOLIDS = ALL_SOLIDS.filter((s) => !among(s));
const corners = (r: readonly number[]): Pt[] => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const apart = (a: readonly number[], b: readonly number[], m = 0) => a[2] + m <= b[0] || b[2] + m <= a[0] || a[3] + m <= b[1] || b[3] + m <= a[1];
const block = (id: string) => IRON_BLOCKS.find((b) => b.id === id)!;
/** Points along a rect's edge, a half apart */
const edge = (r: readonly number[]): Pt[] => corners(r).flatMap((p, i, c): Pt[] => {
  const q = c[(i + 1) % 4];
  const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.5);
  return Array.from({ length: n }, (_, k): Pt => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
});

test('the yard stands on the west block, off every street and footpath, its gate at Breakers Lane\'s end', () => {
  for (const p of edge(YARD)) {
    assert.ok(inside(block('iron-west').poly, p), `the yard leaves its block at ${p}`);
    assert.ok(toStreet(p) > HALF + WALK_W, `the yard comes within ${toStreet(p).toFixed(1)} of a street at ${p}`);
    for (const f of IRON_PATHS) assert.ok(distTo(f.pts, p) > PATH_W / 2 + 0.6, `the yard on the ${f.id} path at ${p}`);
    assert.equal(rollsAt(p[0], p[1]), 0);
  }
  for (const l of IRON_LAMPS) assert.ok(l[0] < YARD[0] || l[0] > YARD[2] || l[1] < YARD[1] || l[1] > YARD[3], 'a lamp in the yard');
  // (the gate is wide enough for a truck and faces the lane's end)
  const end = IRON_LANES[1].pts[IRON_LANES[1].pts.length - 1];
  assert.ok(GATE[1] - GATE[0] > 4 && end[0] > GATE[0] && end[0] < GATE[1] && YARD[1] - end[1] < 7);
});

test('the fence closes the yard but for its gate and the gaps the scrub has made', () => {
  // Every point along the yard's edge is either fence, the gate or a gap (a gap's very ends are the fence's)
  const [x0, z0, x1, z1] = YARD;
  let open = 0;
  for (const [x, z] of edge([x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05])) {
    const fenced = FENCES.some((f) => x >= f[0] - 1e-9 && x <= f[2] + 1e-9 && z >= f[1] - 1e-9 && z <= f[3] + 1e-9);
    const gate = z < z0 + 0.1 && x > GATE[0] && x < GATE[1];
    const gap = GAPS.some((g) => (g.side === 's' ? z > z1 - 0.1 && x > g.from && x < g.to : x < x0 + 0.1 && z > g.from && z < g.to));
    assert.ok(fenced !== (gate || gap), `the fence at ${x}, ${z}`);
    if (!fenced) open++;
  }
  assert.ok(open > 10);
  // (ways through on foot on two sides, each wide enough to walk)
  assert.ok(GAPS.some((g) => g.side === 's') && GAPS.some((g) => g.side === 'w'));
  for (const g of GAPS) assert.ok(g.to - g.from > 2 && g.to - g.from < 4);
  assert.ok(FENCE.h > 1.5 && FENCES.every((f) => f[4] === FENCE.h));
});

test('everything in the yard is inside its fence, apart, under the cap and clear of what was built before', () => {
  assert.equal(CAP, EMPORIUM_ROOF);
  const things = SCRAP_SOLIDS.slice(FENCES.length);
  assert.equal(things.length, STACKS.length + 1 + 1 + BALES.length + TYRE_HEAPS.length);
  things.forEach((s, i) => {
    assert.ok(s[2] > s[0] && s[3] > s[1] && s[4] > 0 && s[4] < CAP);
    assert.ok(s[0] > YARD[0] + FENCE.t && s[1] > YARD[1] + FENCE.t && s[2] < YARD[2] - FENCE.t && s[3] < YARD[3] - FENCE.t, `${s} through the fence`);
    for (let j = 0; j < i; j++) assert.ok(apart(s, things[j], 0.05), `${s} on ${things[j]}`);
  });
  // (solid in the city, every one)
  assert.equal(ALL_SOLIDS.length - SOLIDS.length, SCRAP_SOLIDS.length);
  for (const s of SCRAP_SOLIDS) for (const o of SOLIDS) assert.ok(apart(s, o), `${s} on ${o}`);
  // The tyre heaps' whole spread too, clear of the rest
  for (const [x, z, r] of TYRE_HEAPS) for (const s of things) if (!(x > s[0] && x < s[2] && z > s[1] && z < s[3])) assert.ok(apart([x - r, z - r, x + r, z + r], s), 'a heap spread over something');
});

test('the stacks are cars pressed flat, the crane swings clear over them, the grab hangs over the yard', () => {
  // (a shell is the city's own hatch, flattened)
  assert.ok(Math.abs(SHELL.l - CARS.hatch.L) < 0.02 && Math.abs(SHELL.w - CARS.hatch.W) < 0.02);
  for (const s of STACKS) assert.ok(s.n >= 1 && s.n <= 5);
  assert.ok(new Set(STACKS.map((s) => s.n)).size >= 4, 'the stacks are all one height');
  const top = Math.max(...STACKS.map((s) => s.n * SHELL.h));
  assert.ok(CRANE_TOP > top + 3 && CRANE_TOP < CAP);
  assert.ok(CRANE.boom.tip[1] - CRANE.grab.drop - 0.8 > top, 'the grab hangs into the stacks');
  assert.ok(GRAB_AT[0] > YARD[0] + CRANE.grab.r && GRAB_AT[0] < YARD[2] && GRAB_AT[1] > YARD[1] && GRAB_AT[1] < YARD[3] - CRANE.grab.r);
  assert.ok(BALER.rect[2] - BALER.rect[0] > 4);
  // Every flight that comes near passes well over it
  for (const f of [...FLIGHTS, ...BASE_FLIGHTS])
    for (let t = 0; t < PERIOD; t += 0.5) {
      const p = poseAt(f, t);
      if (Math.hypot(p.x - CRANE.at[0], p.z - CRANE.at[1]) < REACH[f.kind] + CRANE.boom.tip[0] + 6) assert.ok(p.y > CRANE_TOP + 6, `${f.id} low over the crane at t ${t}`);
    }
});

test('a way is clear from the gate to every gap', () => {
  // A walk over the yard on a half-tile grid, a body's room from everything solid
  const free = (x: number, z: number) => SCRAP_SOLIDS.every((s) => x < s[0] - 0.35 || x > s[2] + 0.35 || z < s[1] - 0.35 || z > s[3] + 0.35);
  const key = (i: number, j: number) => `${i},${j}`;
  const at = (i: number, j: number): Pt => [YARD[0] - 2 + i * 0.5, YARD[1] - 2 + j * 0.5];
  const [W, H] = [Math.ceil((YARD[2] - YARD[0] + 4) / 0.5), Math.ceil((YARD[3] - YARD[1] + 4) / 0.5)];
  const within = (p: Pt) => p[0] > YARD[0] - 1 && p[0] < YARD[2] + 1 && p[1] > YARD[1] - 1 && p[1] < YARD[3] + 1;
  // (inside the yard only: starts just in from the gate, never round the outside)
  const inYard = (p: Pt) => p[0] > YARD[0] && p[0] < YARD[2] && p[1] > YARD[1] && p[1] < YARD[3];
  const start: [number, number] = [Math.round(((GATE[0] + GATE[1]) / 2 - YARD[0] + 2) / 0.5), Math.round(3.5 / 0.5)];
  const seen = new Set([key(...start)]);
  const queue = [start];
  while (queue.length) {
    const [i, j] = queue.pop()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [a, b] = [i + di, j + dj];
      const p = at(a, b);
      if (a < 0 || b < 0 || a > W || b > H || seen.has(key(a, b)) || !within(p) || !inYard(p) || !free(...p)) continue;
      seen.add(key(a, b));
      queue.push([a, b]);
    }
  }
  const reached = [...seen].map((k) => at(...(k.split(',').map(Number) as [number, number])));
  for (const g of GAPS) {
    const m: Pt = g.side === 's' ? [(g.from + g.to) / 2, YARD[3] - 0.5] : [YARD[0] + 0.5, (g.from + g.to) / 2];
    assert.ok(reached.some((p) => Math.hypot(p[0] - m[0], p[1] - m[1]) < 0.8), `no way from the gate to the gap on the ${g.side} side at ${g.from}`);
  }
});

test('the tip is a gentle mound on the south block, between the footpaths and clear of everything', () => {
  const { point, y, rect } = TIP_MOUND;
  let steepest = 0;
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const p = point(a, 1);
    assert.ok(inside(block('iron-south').poly, p), `the tip leaves its block at ${p}`);
    assert.ok(toStreet(p) > HALF + WALK_W + 1);
    for (const f of IRON_PATHS) assert.ok(distTo(f.pts, p) > PATH_W / 2 + 0.6, `the tip within ${distTo(f.pts, p).toFixed(1)} of the ${f.id} path`);
    assert.equal(baseAt(p[0], p[1]).base, SLAB);
    assert.equal(rollsAt(p[0], p[1]), 0);
    for (let f = 0.02; f <= 1; f += 0.02) {
      const [u, v] = [point(a, f - 0.02), point(a, f)];
      const fall = y(u[0], u[1]) - y(v[0], v[1]);
      assert.ok(fall > -1e-9, 'it rises going out');
      steepest = Math.max(steepest, fall / Math.hypot(v[0] - u[0], v[1] - u[1]));
    }
  }
  assert.equal(y(TIP.x, TIP.z), TIP.h);
  assert.ok(steepest > 0.2 && steepest < 0.5, `its steepest is ${steepest.toFixed(2)}`);
  // (no lamp and nothing solid on it)
  for (const l of IRON_LAMPS) assert.equal(y(l[0], l[1]), 0);
  for (const s of [...SOLIDS, ...SCRAP_SOLIDS]) assert.ok(apart(s, rect), `${s} on the tip`);
  // It's walked over: the ground is its dome on the slab, and the slab round it
  const groundAt = createGroundHeight({ leavesOpen: () => true });
  assert.ok(Math.abs(groundAt(TIP.x, TIP.z) - (SLAB + TIP.h)) < 1e-9);
  for (let i = 0; i < 24; i++) {
    const [m, o] = [point((i / 24) * Math.PI * 2, 0.5), point((i / 24) * Math.PI * 2, 1.06)];
    assert.ok(Math.abs(groundAt(m[0], m[1]) - (SLAB + y(m[0], m[1]))) < 1e-9 && y(m[0], m[1]) > 0.5);
    assert.equal(groundAt(o[0], o[1]), SLAB);
  }
  // Its gulls and its rubbish stand on it, apart
  const all = [...TIP_GULLS, ...TIP_BITS].map(([a, f]) => point(a, f as number));
  for (const p of all) assert.ok(y(p[0], p[1]) > 0);
  all.forEach((p, i) => all.slice(0, i).forEach((q) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.9)));
});

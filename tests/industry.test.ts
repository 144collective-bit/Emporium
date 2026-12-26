// Ironside Works, the industrial quarter (industry.ts; docs/industry-plan.md Phase 1; in the street plan since step
// 1b): its land inside the wall and a street's width off the raceway, on open ground (no other block,
// no solid); its road off the riverside road at a junction of its own, clear of that road's turning loop; its ring
// closed, its lanes off the ring's corners, every crossing on both its streets; its blocks never on a street, never
// over one another, on the land, turned the way the street plan's are; a footpath on from every lane's end; its lamps
// on the sidewalks, arms over the street.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOLLARD, HALF, IRON_BLOCKS, IRON_BOLLARDS, IRON_SOLIDS, IRON_CROSSINGS, IRON_EDGE, IRON_LAMPS, IRON_LANES, IRON_PATHS, IRON_STREETS, IRONSIDE_NAME, IRONSIDE_RECT, IRON_GAP, JUNCTION, ironDist, LOOP_CLEAR, PATH_W, RIVER_ROAD_Z, distTo, inIronside, inside, offsetLine, toStreet, type Pt } from '../src/scripts/city3d/industry';
import { PLAN } from '../src/scripts/city3d/streetplan';
import { SITE2 } from '../src/scripts/city3d/kartcircuit2';
import { WALL_INNER } from '../src/scripts/city3d/wall';
import { EXT, RIVER, WALK_W } from '../src/scripts/city3d/layout';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { AREAS, areaOfBlock } from '../src/scripts/city3d/areas';
import { keptOff } from '../src/scripts/city3d/landuse';
import { INFLUENCES } from '../src/scripts/city3d/ground';
import { lampStyle } from '../src/scripts/city3d/lampposts';
import { sodiumDepth } from '../src/scripts/city3d/lampmix';
import { RURAL_LAMPS } from '../src/scripts/city3d/ruraldress';

import { POWER_SOLIDS } from '../src/scripts/city3d/ironpower';
import { WATER_SOLIDS } from '../src/scripts/city3d/ironwater';
import { WORKS_SOLIDS } from '../src/scripts/city3d/ironworks';
import { SCRAP_SOLIDS } from '../src/scripts/city3d/ironscrap';
import { FLOOD_SOLIDS } from '../src/scripts/city3d/ironlamps';
const IN = HALF + WALK_W;
const area = (poly: Pt[]) => poly.reduce((a, p, i) => a + p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1], 0) / 2;
/** Points along an outline, about a metre apart */
function along(poly: Pt[], closed = true, step = 1): Pt[] {
  const out: Pt[] = [];
  for (let i = closed ? 0 : 1; i < poly.length; i++) {
    const [a, b] = [poly[(i + poly.length - 1) % poly.length], poly[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}
const crosses = (a: Pt, b: Pt, c: Pt, d: Pt) => {
  const o = (p: Pt, q: Pt, r: Pt) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};

test('the land: inside the wall, south of the river, a street off the raceway, wandering; nothing that exists stands on it', () => {
  assert.equal(IRONSIDE_NAME, 'Ironside Works');
  for (const p of IRON_EDGE) {
    // (the wall's inner face at today's size, less its floodlights' reach: the land is the same in the wide world)
    assert.ok(p[0] > -760 + 8 && p[0] > WALL_INNER[0] + 8, `the land on the wall at ${p}`);
    assert.ok(p[1] > RIVER[1] + 10, `the land in the river at ${p}`);
    assert.ok(p[0] < SITE2.x0 - 2 * IN, `the land on the raceway at ${p}`);
    assert.ok(p[1] > RIVER_ROAD_Z + HALF + 4.1, `the land over the riverside road's ditch at ${p}`);
  }
  // (no ruler-straight edge: no side of it runs square to the grid for long)
  for (const [i, p] of IRON_EDGE.entries()) {
    const q = IRON_EDGE[(i + 1) % IRON_EDGE.length];
    assert.ok(Math.min(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])) >= 1, `a ruled edge from ${p} to ${q}`);
  }
  assert.ok(Math.abs(area(IRON_EDGE)) > 25000, 'the quarter smaller than its draft');
  assert.ok(inIronside(-680, 250) && !inIronside(-560, 250) && !inIronside(-680, 120) && inIronside(-595, 250, 4) && !inIronside(-600, 250, -4));
  // (open ground today: no block's slab, no solid)
  for (const [i, b] of PLAN.blocks.entries()) if (b.ref !== 'ironside') for (const p of PLAN.slabs[i]) assert.ok(!inIronside(p[0], p[1], 1), `${b.id} on Ironside's land at ${p}`);
  const [x0, z0, x1, z1] = IRONSIDE_RECT;
  // (nothing solid on it but its own bollards and its power station: below)
  for (const s of SOLIDS) assert.ok(s[4] <= BOLLARD.h || [...POWER_SOLIDS, ...WATER_SOLIDS, ...WORKS_SOLIDS, ...SCRAP_SOLIDS, ...FLOOD_SOLIDS].some((h) => h[0] === s[0] && h[1] === s[1] && h[2] === s[2] && h[3] === s[3]) || s[2] < x0 || s[0] > x1 || s[3] < z0 || s[1] > z1 || ![[s[0], s[1]], [s[2], s[1]], [s[0], s[3]], [s[2], s[3]], [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2]].some((p) => inIronside(p[0], p[1])), `a solid on Ironside's land: ${s}`);
});

test('the streets: off the riverside road at a junction of its own, clear of its loop; the ring closed; lanes off its corners; crossings on both streets', () => {
  const ew = PLAN.streets.find((s) => s.id === 'ew4-w')!;
  assert.ok(ew, 'the riverside road gone from the plan');
  assert.ok(distTo(ew.pts as Pt[], JUNCTION) < 0.01, 'the junction off the riverside road');
  // (at today's size the road's loop stands west of the junction: Ironside Road and every block keep off it)
  if (EXT[0] === -680) {
    const stub = PLAN.streets.find((s) => s.id === 'ew4-w-stub')!;
    assert.ok(Math.hypot(stub.pts[0][0] - LOOP_CLEAR.stub[0], stub.pts[0][1] - LOOP_CLEAR.stub[1]) < 0.01, 'the loop has moved');
    const turn = PLAN.streets.find((s) => s.id === 'ew4-w-turn')!;
    for (const p of turn.pts) assert.ok(Math.hypot(p[0] - LOOP_CLEAR.at[0], p[1] - LOOP_CLEAR.at[1]) < LOOP_CLEAR.r - 4.5, 'the loop wider than its clearing');
    for (const c of PLAN.crossings) if (c.id !== 'iron-ew4' && c.streets.includes('ew4-w')) assert.ok(Math.hypot(c.at[0] - JUNCTION[0], c.at[1] - JUNCTION[1]) > 14, `the junction on top of ${c.id}`);
  }
  for (const s of IRON_STREETS) {
    assert.equal(s.half, HALF);
    for (const p of along(s.pts, false)) {
      assert.ok(Math.hypot(p[0] - LOOP_CLEAR.at[0], p[1] - LOOP_CLEAR.at[1]) > LOOP_CLEAR.r + HALF, `${s.id} on the loop at ${p}`);
      if (s.id !== 'iron-road') assert.ok(inIronside(p[0], p[1], -IN), `${s.id} off the land at ${p}`);
    }
    // (no hairpins: every bend gentler than a right angle, but where a lane leaves)
    for (let i = 1; i < s.pts.length - 1; i++) {
      const [a, b, c] = [s.pts[i - 1], s.pts[i], s.pts[i + 1]];
      const dot = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.hypot(c[0] - b[0], c[1] - b[1]);
      assert.ok(dot > 0.15, `${s.id} doubles back at ${b}`);
    }
  }
  const ring = IRON_STREETS.find((s) => s.loop)!;
  assert.deepEqual(ring.pts[0], ring.pts[ring.pts.length - 1]);
  // (the ring never crosses itself, and Ironside Road meets it only at its end)
  const segs = (pts: Pt[]) => pts.slice(1).map((p, i): [Pt, Pt] => [pts[i], p]);
  for (const [i, s] of segs(ring.pts).entries()) for (const [j, t] of segs(ring.pts).entries()) if (j > i + 1) assert.ok(!crosses(s[0], s[1], t[0], t[1]), 'the ring crosses itself');
  for (const s of segs(IRON_STREETS[0].pts).slice(0, -1)) for (const t of segs(ring.pts)) assert.ok(!crosses(s[0], s[1], t[0], t[1]));
  assert.equal(IRON_LANES.length, 3);
  for (const l of IRON_LANES) {
    assert.ok(ring.pts.some((p) => p[0] === l.pts[0][0] && p[1] === l.pts[0][1]), `${l.id} doesn't leave a corner of the ring`);
    const len = Math.hypot(l.pts[1][0] - l.pts[0][0], l.pts[1][1] - l.pts[0][1]);
    assert.ok(len > 12 && len < 30, `${l.id} is ${len} long`);
    // (nowhere a dead end on foot: a footpath on from its end)
    assert.ok(IRON_PATHS.some((p) => [p.pts[0], p.pts[p.pts.length - 1]].some((q) => q[0] === l.pts[1][0] && q[1] === l.pts[1][1])), `${l.id} is a dead end on foot`);
  }
  assert.equal(IRON_CROSSINGS.length, 5);
  // (in the street plan, laid after the country roads are split: the riverside road is still one country road)
  for (const s of IRON_STREETS) assert.deepEqual(PLAN.streets.find((t) => t.id === s.id)?.pts, s.pts, `${s.id} isn't in the plan`);
  for (const c of IRON_CROSSINGS) assert.ok(PLAN.crossings.some((d) => d.id === c.id), `${c.id} isn't in the plan`);
  for (const b of IRON_BLOCKS) assert.equal(PLAN.blocks.find((d) => d.id === b.id)?.ref, 'ironside', `${b.id} isn't in the plan`);
  assert.equal(ew.kind, 'rural');
  // (the riverside road's fence opens for the road, and no lamp or gate of its stands in the mouth)
  assert.ok(IRON_GAP[0] < JUNCTION[0] - IN && IRON_GAP[2] > JUNCTION[0] + IN && IRON_GAP[1] < RIVER_ROAD_Z + 4.5 && IRON_GAP[3] > RIVER_ROAD_Z + 4.5);
  for (const c of IRON_CROSSINGS) {
    assert.equal(c.streets.length, 2);
    for (const id of c.streets) {
      const s = IRON_STREETS.find((t) => t.id === id) ?? PLAN.streets.find((t) => t.id === id);
      assert.ok(s, `${c.id} names a street that isn't there: ${id}`);
      assert.ok(distTo(s.pts as Pt[], c.at) < 0.01, `${c.id} off ${id}`);
    }
  }
  assert.equal(new Set([...IRON_STREETS.map((s) => s.id), ...IRON_CROSSINGS.map((c) => c.id), ...IRON_BLOCKS.map((b) => b.id)]).size, IRON_STREETS.length + IRON_CROSSINGS.length + IRON_BLOCKS.length);
});

test('the blocks: five, on the land, a sidewalk off every street, off the loop, never over one another, turned as the plan\'s', () => {
  assert.equal(IRON_BLOCKS.length, 5);
  const turn = Math.sign(area(PLAN.blocks[0].poly as Pt[]));
  for (const b of IRON_BLOCKS) {
    assert.equal(b.walk, WALK_W);
    assert.equal(Math.sign(area(b.poly)), turn, `${b.id} turned the wrong way`);
    assert.ok(Math.abs(area(b.poly)) > 1500, `${b.id} is a sliver`);
    // (a simple outline: no side crossing another)
    const n = b.poly.length;
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (i || j < n - 1) assert.ok(!crosses(b.poly[i], b.poly[(i + 1) % n], b.poly[j], b.poly[(j + 1) % n]), `${b.id} crosses itself at ${b.poly[i]}`);
    for (const p of along(b.poly)) {
      // (its slab, a sidewalk out from this, stops at the kerb)
      assert.ok(toStreet(p) > IN - 1e-6, `${b.id} within ${toStreet(p).toFixed(2)} of a street at ${p}`);
      assert.ok(inIronside(p[0], p[1], -WALK_W), `${b.id} off the land at ${p}`);
      assert.ok(Math.hypot(p[0] - LOOP_CLEAR.at[0], p[1] - LOOP_CLEAR.at[1]) > LOOP_CLEAR.r + WALK_W, `${b.id} on the loop at ${p}`);
      assert.ok(Math.abs(p[0] - LOOP_CLEAR.stub[0]) > 4.5 + WALK_W || p[1] > LOOP_CLEAR.at[1], `${b.id} on the loop's stub at ${p}`);
      for (const o of IRON_BLOCKS) if (o !== b) assert.ok(!inside(o.poly, p) && distTo(o.poly, p, true) > 2 * WALK_W, `${b.id} on ${o.id} at ${p}`);
    }
  }
  // (every street has a block's sidewalk along both its sides, but Ironside Road's west, where the loop is, and the
  // mouths of the lanes)
  const mouth = (p: Pt) => IRON_CROSSINGS.some((c) => Math.hypot(c.at[0] - p[0], c.at[1] - p[1]) < IN + 3.6);
  for (const s of IRON_STREETS.slice(1)) {
    const [l, r] = [offsetLine(s.pts, -IN - 0.5), offsetLine(s.pts, IN + 0.5)];
    for (const side of [l, r]) for (const p of along(side, false, 3).slice(3, -3)) assert.ok(toStreet(p) < IN + 0.4 || mouth(p) || IRON_BLOCKS.some((b) => inside(b.poly, p) || distTo(b.poly, p, true) < WALK_W + 0.2), `no sidewalk beside ${s.id} at ${p}`);
  }
  // (a line moved to its right as it runs: north of one running west, z to the south)
  assert.deepEqual(offsetLine([[0, 0], [-10, 0]], 2), [[0, -2], [-10, -2]]);
});

test('the footpaths: on the land, each end on a street, a path or a lane\'s end; the lamps on a sidewalk, their arms over the street', () => {
  for (const f of IRON_PATHS) {
    const ends = [f.pts[0], f.pts[f.pts.length - 1]];
    for (const e of ends) assert.ok(toStreet(e) < 0.01 || IRON_PATHS.some((o) => o !== f && distTo(o.pts, e) < 0.01), `${f.id} ends nowhere at ${e}`);
    for (const p of along(f.pts, false)) assert.ok(inIronside(p[0], p[1], -PATH_W), `${f.id} off the land at ${p}`);
  }
  assert.ok(PATH_W < HALF);
  assert.ok(IRON_LAMPS.length >= 14 && IRON_LAMPS.length <= 28, `${IRON_LAMPS.length} lamps`);
  for (const [i, [x, z, ry, y]] of IRON_LAMPS.entries()) {
    const d = toStreet([x, z]);
    assert.ok(d > HALF + 0.3 && d < IN, `a lamp ${d.toFixed(2)} from its street at ${x}, ${z}`);
    assert.equal(y, 0.15);
    // (a lamp's arm reaches along cos ry, -sin ry: a step that way is nearer the street)
    assert.ok(toStreet([x + Math.cos(ry) * 0.4, z - Math.sin(ry) * 0.4]) < d - 0.3, `a lamp faces off its street at ${x}, ${z}`);
    for (const [j, o] of IRON_LAMPS.entries()) if (j > i) assert.ok(Math.hypot(o[0] - x, o[1] - z) > 8, `two lamps together at ${x}, ${z}`);
  }
});

test('in the city: an industrial area, its trees kept off, the ground worn round it, its lamps sodium cobra heads', () => {
  assert.equal(AREAS.find((a) => a.id === 'ironside')?.character, 'industry');
  for (const b of PLAN.blocks.filter((k) => k.ref === 'ironside')) assert.equal(areaOfBlock(b), 'ironside');
  // (no hedge or low wall along its yards' edges: the Docks' kind of edge, verges.ts)
  const [x0, z0, x1, z1] = IRONSIDE_RECT;
  // (the only things solid on it its footpaths' bollards: a pair at each street end of a path, on the sidewalk)
  const mine = SOLIDS.filter((s) => !(s[2] < x0 || s[0] > x1 || s[3] < z0 || s[1] > z1) && inIronside((s[0] + s[2]) / 2, (s[1] + s[3]) / 2));
  // (and, since Phase 2, the power station's: ironpower.ts `HALL_SOLIDS`)
  assert.equal(mine.length, IRON_BOLLARDS.length + [...POWER_SOLIDS, ...WATER_SOLIDS, ...WORKS_SOLIDS, ...SCRAP_SOLIDS, ...FLOOD_SOLIDS].filter((s) => inIronside((s[0] + s[2]) / 2, (s[1] + s[3]) / 2)).length);
  assert.equal(IRON_SOLIDS.length, IRON_BOLLARDS.length);
  assert.ok(IRON_BOLLARDS.length >= 12 && IRON_BOLLARDS.length % 2 === 0);
  for (const p of IRON_BOLLARDS) {
    assert.ok(toStreet(p) > HALF + 0.25 && toStreet(p) < IN + 1, `a bollard ${toStreet(p).toFixed(2)} from its street at ${p}`);
    assert.ok(IRON_PATHS.some((f) => Math.abs(distTo(f.pts, p) - (PATH_W / 2 + 0.22)) < 0.05), `a bollard off its path at ${p}`);
  }
  assert.ok(keptOff(-680, 250) !== null && keptOff(-720, 200) !== null, 'trees on the works');
  assert.equal(ironDist(-680, 250), 0);
  assert.ok(Math.abs(ironDist(-590, 250) - distTo(IRON_EDGE, [-590, 250], true)) < 1e-9 && ironDist(-590, 250) > 5);
  for (const id of ['ironside', 'ironside-yard']) {
    const f = INFLUENCES.find((k) => k.id === id)!;
    assert.ok(f && f.dist(-700, 200) === 0 && f.box[0] < x0 && f.box[3] > z1);
  }
  for (const [x, z] of IRON_LAMPS) {
    assert.equal(lampStyle(x, z), 'cobra');
    assert.ok(sodiumDepth(x, z) > 0, `a white lamp on the works at ${x}, ${z}`);
  }
  // (the riverside road's own lamps stay the town's, and no country road's anywhere takes the works')
  const riverside = RURAL_LAMPS.filter(([x, z]) => x < 0 && z > 130 && z < 145);
  assert.ok(riverside.length >= 3);
  for (const [x, z] of riverside) assert.equal(lampStyle(x, z), 'town');
  for (const [x, z] of RURAL_LAMPS) assert.notEqual(lampStyle(x, z), 'cobra');
});

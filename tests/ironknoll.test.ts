// Ironside Works' knoll (ironknoll.ts; docs/industry-plan.md Phase 4c): a mound on the east block's slab, between the
// ring and the footpath round its back; clear of every street, sidewalk, path, lamp and solid; level at its edge and
// its top, gentle everywhere; walked on (groundheight.ts's `knoll` layer), the ground round it unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KNOLL, KNOLL_RECT, KNOLL_SCRUB, KNOLL_STONES, domeY, knollD, knollPoint, knollY, reach } from '../src/scripts/city3d/ironknoll';
import { HALF, IRON_BLOCKS, IRON_LAMPS, IRON_PATHS, IRON_STREETS, PATH_W, distTo, inside, type Pt } from '../src/scripts/city3d/industry';
import { WALK_W } from '../src/scripts/city3d/layout';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { SLAB, baseAt, createGroundHeight } from '../src/scripts/city3d/groundheight';
import { rollsAt } from '../src/scripts/city3d/rolls';

/** The knoll's edge, all the way round */
const EDGE: Pt[] = Array.from({ length: 96 }, (_, i) => knollPoint((i / 96) * Math.PI * 2, 1));
const groundAt = createGroundHeight({ leavesOpen: () => true });

test('the knoll stands on the east block, back from the ring, the footpath and everything built', () => {
  const east = IRON_BLOCKS.find((b) => b.id === 'iron-east')!;
  for (const p of EDGE) {
    assert.ok(inside(east.poly, p), `its edge leaves the east block at ${p}`);
    assert.ok(p[0] > KNOLL_RECT[0] - 1e-9 && p[0] < KNOLL_RECT[2] + 1e-9 && p[1] > KNOLL_RECT[1] - 1e-9 && p[1] < KNOLL_RECT[3] + 1e-9, 'its edge leaves its own land');
    // (a block's slab, level: the land's own rolls are flat here)
    assert.ok(baseAt(p[0], p[1]).slab && baseAt(p[0], p[1]).base === SLAB);
    assert.equal(rollsAt(p[0], p[1]), 0);
    // Off every street and its sidewalk, with room to walk past
    for (const s of IRON_STREETS) assert.ok(distTo(s.pts, p) > HALF + WALK_W + 1, `it comes within ${distTo(s.pts, p).toFixed(1)} of ${s.name}`);
    // and off every footpath
    for (const f of IRON_PATHS) assert.ok(distTo(f.pts, p) > PATH_W / 2 + 1, `it comes within ${distTo(f.pts, p).toFixed(1)} of the ${f.id} path`);
  }
  // No lamp stands on it, nothing solid stands on it or touches it
  for (const l of IRON_LAMPS) assert.ok(knollD(l[0], l[1]) > 1.05, 'a lamp on the knoll');
  for (const s of SOLIDS) {
    if (s[2] < KNOLL_RECT[0] || s[0] > KNOLL_RECT[2] || s[3] < KNOLL_RECT[1] || s[1] > KNOLL_RECT[3]) continue;
    for (let x = s[0]; x <= s[2] + 1e-9; x += Math.max(0.25, (s[2] - s[0]) / 8)) for (let z = s[1]; z <= s[3] + 1e-9; z += Math.max(0.25, (s[3] - s[1]) / 8)) assert.equal(knollY(x, z), 0, `a solid on the knoll at ${x}, ${z}`);
  }
});

test('a low dome with a wandering edge: level at its top and its edge, gentle all over', () => {
  assert.equal(knollY(KNOLL.x, KNOLL.z), KNOLL.h);
  assert.ok(KNOLL.h > 1.5 && KNOLL.h < 2.6);
  // (its edge wanders: no ruler's oval)
  const rs = Array.from({ length: 64 }, (_, i) => reach((i / 64) * Math.PI * 2));
  assert.ok(Math.max(...rs) - Math.min(...rs) > 0.2 && Math.min(...rs) > 0.75);
  for (const p of EDGE) assert.ok(Math.abs(knollD(p[0], p[1]) - 1) < 1e-9 && knollY(p[0], p[1]) < 1e-9);
  // It falls all the way from the middle out, and nowhere steeper than a walk up a bank
  let steepest = 0;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    for (let f = 0.02; f <= 1.1; f += 0.02) {
      const [p, q] = [knollPoint(a, f - 0.02), knollPoint(a, f)];
      const [yp, yq] = [knollY(p[0], p[1]), knollY(q[0], q[1])];
      assert.ok(yq <= yp + 1e-9, 'it rises going out');
      steepest = Math.max(steepest, (yp - yq) / Math.hypot(q[0] - p[0], q[1] - p[1]));
    }
  }
  assert.ok(steepest > 0.15 && steepest < 0.4, `its steepest is ${steepest.toFixed(2)}`);
  assert.equal(domeY(1), 0);
  assert.equal(domeY(1.4), 0);
});

test('the knoll is walked on: the ground is its dome on the slab, and the slab round it', () => {
  assert.ok(Math.abs(groundAt(KNOLL.x, KNOLL.z) - (SLAB + KNOLL.h)) < 1e-9);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const [m, o] = [knollPoint(a, 0.5), knollPoint(a, 1.08)];
    assert.ok(Math.abs(groundAt(m[0], m[1]) - (SLAB + domeY(0.5))) < 1e-9);
    assert.equal(groundAt(o[0], o[1]), SLAB);
    // (whatever height you're at: it has one level)
    assert.equal(groundAt(m[0], m[1], 6), groundAt(m[0], m[1]));
  }
});

test('its scrub and stones are on it, apart, the stones too low to trip on', () => {
  const at = ([a, f]: readonly number[]) => knollPoint(a, f);
  const all = [...KNOLL_SCRUB, ...KNOLL_STONES];
  for (const s of all) assert.ok(s[1] > 0 && s[1] < 0.95 && knollY(...at(s)) > 0);
  for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(at(all[i])[0] - at(all[j])[0], at(all[i])[1] - at(all[j])[1]) > 1.5, `two too close: ${i}, ${j}`);
  for (const s of KNOLL_STONES) assert.ok(s[2] <= 0.5);
});

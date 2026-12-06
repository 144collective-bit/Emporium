/*
 * The golf course close up while a round's on (docs/golf-game-plan.md "The upgrade", Phase 1): the hole's sharp turf's
 * box and size, the long grass's tufts (src/scripts/city3d/golfnear.ts), and the lakes' water (golf3d.ts).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEAR, TUFTS, holeBox, nearSize, tuftsAt } from '../src/scripts/city3d/golfnear';
import { LAKE_RINGS, lakeGeometry, mixHex } from '../src/scripts/city3d/golf3d';
import { HOLES, LAKES, greenOf, surfaceAt } from '../src/scripts/city3d/golf';
import { GOLF_RECT, GOLF_STEP } from '../src/scripts/city3d/golflift';
import { FURNITURE } from '../src/scripts/city3d/golflife';

test("the sharp turf's box: the hole's tee, line and green inside it, on the course's grid, inside the course's box; its texture held to its size", () => {
  for (const [i, h] of HOLES.entries()) {
    const b = holeBox(i);
    for (const v of b) assert.ok(Math.abs(v / GOLF_STEP - Math.round(v / GOLF_STEP)) < 1e-9, `hole ${h.n}: off the grid`);
    assert.ok(b[0] >= GOLF_RECT[0] && b[1] >= GOLF_RECT[1] && b[2] <= GOLF_RECT[2] && b[3] <= GOLF_RECT[3], `hole ${h.n}: past the course's box`);
    const inside = ([x, z]: [number, number]) => x > b[0] && x < b[2] && z > b[1] && z < b[3];
    for (const p of [...h.line, greenOf(h).at, FURNITURE[i].pin]) assert.ok(inside(p), `hole ${h.n}: ${p} outside its box`);
    for (const low of [false, true]) {
      const [w, hh] = nearSize(b, low);
      const most = low ? NEAR.maxSideLow : NEAR.maxSide;
      assert.ok(w <= most && hh <= most, `hole ${h.n}: ${w} x ${hh}`);
      // (sharper than the course's own: a pixel a tile)
      assert.ok(w / (b[2] - b[0]) >= 2, `hole ${h.n}: ${(w / (b[2] - b[0])).toFixed(1)} pixels a tile`);
    }
  }
});

test('the tufts: in the long grass only, round the ball, the same for the same spot, no more than asked', () => {
  for (const h of HOLES) {
    const [x, z] = h.line[0];
    const t = tuftsAt(x, z, TUFTS.reach, TUFTS.max);
    assert.ok(t.length <= TUFTS.max);
    assert.deepEqual(tuftsAt(x, z, TUFTS.reach, TUFTS.max), t);
    for (const p of t) {
      assert.ok(['rough', 'native', 'cut'].includes(surfaceAt(p.x, p.z) ?? ''), `hole ${h.n}: a tuft on ${surfaceAt(p.x, p.z)}`);
      assert.ok(Math.hypot(p.x - x, p.z - z) <= TUFTS.reach + 1e-9);
    }
  }
  // (a tee's surrounds have long grass: some tufts somewhere)
  assert.ok(HOLES.some((h) => tuftsAt(...h.line[0], TUFTS.reach, TUFTS.max).length > 50));
  assert.ok(tuftsAt(...HOLES[0].line[0], TUFTS.reachLow, TUFTS.maxLow).length <= TUFTS.maxLow);
});

test("the lakes' water: laid in rings out to the shore, facing up, its shore's mark 0 at the middle and 1 at the shore", () => {
  for (const l of LAKES) {
    const g = lakeGeometry(l, 1, 48);
    const pos = g.getAttribute('position');
    const shore = g.getAttribute('shore');
    assert.equal(pos.count, 1 + 48 * LAKE_RINGS.length);
    assert.equal(shore.getX(0), 0);
    assert.equal(shore.getX(pos.count - 1), 1);
    const idx = g.getIndex()!;
    for (let t = 0; t < idx.count; t += 3) {
      const [a, b, c] = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
      const [ax, az, bx, bz, cx, cz] = [pos.getX(a), pos.getZ(a), pos.getX(b), pos.getZ(b), pos.getX(c), pos.getZ(c)];
      // (the face's normal up: (b - a) x (c - a) along y)
      assert.ok((bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 0, `${l.name}: a face turned down`);
    }
  }
  assert.equal(mixHex('#000000', '#ffffff', 0.5), '#808080');
});

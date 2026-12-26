// Ironside Works' factories and depot (ironworks.ts; docs/industry-plan.md Phase 4; drawn and solid since step 4b): five works with the owner's made-up names, each on its block and back from its
// sidewalks, off every street, lane and footpath of the quarter, apart from one another and from what's built
// already; everything under the old roof's cap; each board on a wall long enough for it, facing a street.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAN_TANK, CAN_TANKS, CAP, GALLERY, HUT, SILO, SILOS, STACK, TIMBER, TRAILERS, WEIGHBRIDGE, WORKS, WORKS_SOLIDS, WORKS_TALLEST, worksOf, type Side, type WorksBox } from '../src/scripts/city3d/ironworks';
import { HALF, IRON_BLOCKS, IRON_LANES, IRON_PATHS, PATH_W, distTo, inside, toStreet, type Pt, type Rect } from '../src/scripts/city3d/industry';
import { EMPORIUM_ROOF } from '../src/scripts/city3d/projects';
import { WALK_W } from '../src/scripts/city3d/layout';
import { SOLIDS as ALL_SOLIDS } from '../src/scripts/city3d/solids';
import { rollsAt } from '../src/scripts/city3d/rolls';
import { FLIGHTS, PERIOD, REACH, poseAt } from '../src/scripts/city3d/airfield';
import { BASE_FLIGHTS } from '../src/scripts/city3d/airbaseflights';

/** Is a solid one of these (by its footprint) */
const among = (list: readonly (readonly number[])[], s: readonly number[]) => list.some((b) => [0, 1, 2, 3].every((k) => Math.abs(b[k] - s[k]) < 1e-9));
/** The city's solids but the works' own */
const SOLIDS = ALL_SOLIDS.filter((s) => !among(WORKS_SOLIDS, s));
const corners = (r: readonly number[]): Pt[] => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const apart = (a: readonly number[], b: readonly number[], m = 0) => a[2] + m <= b[0] || b[2] + m <= a[0] || a[3] + m <= b[1] || b[3] + m <= a[1];
/** How near a rect comes to a line */
const rectToLine = (r: readonly number[], pts: Pt[]) => {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++)
    for (let k = 0; k <= 20; k++) {
      const p: Pt = [pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * k) / 20, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * k) / 20];
      best = Math.min(best, Math.hypot(Math.max(r[0] - p[0], 0, p[0] - r[2]), Math.max(r[1] - p[1], 0, p[1] - r[3])));
    }
  return best;
};

test('five works, the names the owner picked, each its own look', () => {
  assert.equal(CAP, EMPORIUM_ROOF);
  assert.deepEqual(WORKS.map((w) => w.name), ['IRONSIDE FOUNDRY', 'GREYSTONE CEMENT', 'SILVERFIN CANNERY', 'LARCH & LOWE TIMBER', 'IRONSIDE HAULAGE']);
  // (fixed made-up copy: letters, spaces and an ampersand; no number, no price)
  for (const w of WORKS) assert.match(w.name, /^[A-Z &]+$/);
  assert.equal(new Set(WORKS.map((w) => w.paint.wall)).size, WORKS.length, 'two works the same colour');
  assert.equal(new Set(WORKS.map((w) => w.id)).size, WORKS.length);
  assert.ok(WORKS.some((w) => w.sheds.some((s) => s.roof === 'saw')) && WORKS.some((w) => w.sheds.some((s) => s.roof === 'gable')) && WORKS.some((w) => w.sheds.some((s) => s.roof === 'flat')));
  assert.ok(worksOf('foundry').sheds[0].doors.glow && worksOf('sawmill').sheds[0].open === 'e');
});

test('everything on its block, back from the sidewalks, off the streets, lanes and footpaths, apart, on open ground', () => {
  for (const w of WORKS) {
    const block = IRON_BLOCKS.find((b) => b.id === w.block)!;
    for (const s of w.sheds) {
      for (const p of corners(s.rect)) {
        assert.ok(inside(block.poly, p) && distTo(block.poly, p, true) >= 1.5, `${w.id} off ${w.block} at ${p}`);
        assert.ok(toStreet(p) > HALF + WALK_W + 1.5, `${w.id} on a street at ${p}`);
      }
      assert.ok(s.top >= s.eaves && s.top < CAP - 1 && s.eaves > 4, `${w.id}'s heights`);
      assert.ok(s.rect[2] - s.rect[0] >= 12 && s.rect[3] - s.rect[1] >= 12, `${w.id}: a shed, not a hut`);
    }
  }
  for (const b of WORKS_SOLIDS) {
    assert.ok(b[0] < b[2] && b[1] < b[3] && b[4] > 0 && b[4] < CAP - 0.5, `${b}`);
    assert.ok(IRON_BLOCKS.some((k) => corners(b).every((p) => inside(k.poly, p) && distTo(k.poly, p, true) >= 1)), `${b} off the yards`);
    for (const f of IRON_PATHS) assert.ok(rectToLine(b, f.pts) > PATH_W / 2 + 0.6, `${b} on the path ${f.id}`);
    for (const l of IRON_LANES) assert.ok(rectToLine(b, l.pts) > HALF + WALK_W + 0.5, `${b} on ${l.id}`);
    for (const s of SOLIDS) assert.ok(apart(b, s), `${b} on a solid: ${s}`);
  }
  for (const [i, a] of WORKS_SOLIDS.entries()) for (const b of WORKS_SOLIDS.slice(i + 1)) assert.ok(apart(a, b), `${a} on ${b}`);
  // (all of it the city's, the land level under each)
  for (const b of WORKS_SOLIDS) {
    assert.ok(among(ALL_SOLIDS, b), `${b} isn't solid in the city`);
    assert.equal(rollsAt((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), 0);
  }
  assert.ok(WORKS_TALLEST < EMPORIUM_ROOF - 0.5, `${WORKS_TALLEST}`);
  // (nothing here is tall, but the stack and the silos are checked under every flight all the same)
  for (let t = 0; t < PERIOD; t += 0.5)
    for (const f of [...FLIGHTS, ...BASE_FLIGHTS]) {
      const p = poseAt(f, t);
      for (const [x, z] of [STACK.at, ...SILOS]) if (Math.hypot(p.x - x, p.z - z) < REACH[f.kind] + 8) assert.ok(p.y > WORKS_TALLEST + 6, `${f.id} low over the works at t ${t}`);
    }
});

test("each works' own: the stack by the annexe, the silos in a row with the gallery over, the tanks, the planks, the depot's yard", () => {
  const [casting, annexe] = worksOf('foundry').sheds;
  assert.ok(annexe.rect[0] === casting.rect[2] && annexe.top < casting.eaves, 'the annexe against the casting shed, lower');
  assert.ok(STACK.top > casting.top + 1.5 && Math.abs(STACK.at[1] + STACK.half - annexe.rect[1]) < 1.2, 'the stack by the annexe, over the roofs');
  const mill = worksOf('cement').sheds[0];
  for (const [i, [x, z]] of SILOS.entries()) {
    assert.ok(x - SILO.r > mill.rect[2] + 2 && z - SILO.r > mill.rect[1] && z + SILO.r < mill.rect[3], 'the silos beside the mill, a way between');
    if (i) assert.ok(z - SILOS[i - 1][1] > 2 * SILO.r);
  }
  assert.ok(GALLERY.y > mill.top && GALLERY.y + GALLERY.h < CAP - 0.5 && GALLERY.y < SILO.h + SILO.cone);
  const can = worksOf('cannery').sheds[0];
  for (const [x, z] of CAN_TANKS) assert.ok(z - CAN_TANK.r > can.rect[3] + 0.5 && x > can.rect[0] && x < can.rect[2] && CAN_TANK.h < can.top);
  const saw = worksOf('sawmill').sheds[0];
  for (const t of TIMBER) assert.ok(t[1] > saw.rect[3] + 2 && t[4] < 2.5, 'the planks in the yard south of the mill');
  assert.ok(TIMBER.length >= 4);
  // The depot: the weighbridge beside the lane (not on its sidewalk), nothing solid on it; the trailers in a row
  const lane = IRON_LANES.find((l) => l.id === 'iron-depot')!;
  assert.ok(rectToLine(WEIGHBRIDGE, lane.pts) > HALF + WALK_W && rectToLine(WEIGHBRIDGE, lane.pts) < HALF + WALK_W + 2.5);
  for (const b of WORKS_SOLIDS) assert.ok(apart(b, WEIGHBRIDGE, 0.5), `${b} on the weighbridge`);
  for (const f of IRON_PATHS) assert.ok(rectToLine(WEIGHBRIDGE, f.pts) > PATH_W / 2 + 0.3);
  assert.equal(TRAILERS.length, 4);
  for (const [i, t] of TRAILERS.entries()) if (i) assert.ok(t[0] - TRAILERS[i - 1][2] > 1, 'a way between two trailers');
  assert.ok(HUT.h < 3 && apart(HUT.rect, WEIGHBRIDGE, 0.5));
});

test("each board on a wall long enough for it, facing a street or a lane's end", () => {
  const len = (r: Rect, side: Side) => (side === 'n' || side === 's' ? r[2] - r[0] : r[3] - r[1]);
  for (const w of WORKS) {
    const s = w.sheds[w.sign.shed];
    assert.ok(len(s.rect, w.sign.side) >= w.sign.w + 2, `${w.id}'s board wider than its wall`);
    // (the wall the board is on looks at a street: a point a little way out from its middle is nearer one than the shed's middle is)
    const mid: Pt = [(s.rect[0] + s.rect[2]) / 2, (s.rect[1] + s.rect[3]) / 2];
    const out: Pt = w.sign.side === 'w' ? [s.rect[0] - 3, mid[1]] : w.sign.side === 'e' ? [s.rect[2] + 3, mid[1]] : w.sign.side === 'n' ? [mid[0], s.rect[1] - 3] : [mid[0], s.rect[3] + 3];
    assert.ok(toStreet(out) < toStreet(mid), `${w.id}'s board faces away from the street`);
    for (const b of WORKS_SOLIDS as WorksBox[]) if (b[0] !== s.rect[0] || b[1] !== s.rect[1]) assert.ok(!(out[0] > b[0] && out[0] < b[2] && out[1] > b[1] && out[1] < b[3]), `${w.id}'s board behind ${b}`);
  }
});

// Larkhill General (larkgeneral.ts, docs/campus-plan.md Phase 2): everything on the hospital's block, off its
// sidewalk, the golf club's drive and the road; the ward block to about 20 (the owner's one exception in Larkhill),
// the rest under the old roof's cap; the doors clear; the pieces not through one another.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CANOPY_POSTS, CAR_PARK, CAR_PARK_GATE, CORE, EMERGENCY, ENTRANCE, ENTRANCE_POSTS, FORECOURT, GARDEN, GENERAL_BLOCK, GENERAL_DOORS, GENERAL_SOLIDS, GENERAL_TOP, HEDGES, HELIPAD, PHARMACY, PLANT, PODIUM, S, STALL, WARD, WARD_TOP } from '../src/scripts/city3d/larkgeneral';
import { HOSPITAL, LARK_BLOCKS, LARK_LAMPS, inLarkhill } from '../src/scripts/city3d/larkhill';
import { EMPORIUM_ROOF } from '../src/scripts/city3d/projects';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { SOLIDS } from '../src/scripts/city3d/solids';

type Rect = [number, number, number, number];
const inside = (a: Rect, b: Rect, m = 0) => a[0] >= b[0] - m && a[1] >= b[1] - m && a[2] <= b[2] + m && a[3] <= b[3] + m;
const apart = (a: Rect, b: Rect) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];

test('it stands on the hospital\'s block, off every street', () => {
  assert.deepEqual(GENERAL_BLOCK, HOSPITAL);
  assert.ok(LARK_BLOCKS.some((b) => b.id === 'lark-hospital'));
  for (const s of GENERAL_SOLIDS) {
    assert.ok(inside([s[0], s[1], s[2], s[3]], GENERAL_BLOCK), `a solid at ${s[0]}, ${s[1]} off the block`);
    assert.ok(SOLIDS.some((b) => b[0] === s[0] && b[1] === s[1] && b[2] === s[2] && b[3] === s[3]), 'in the city\'s solids');
    for (const [x, z] of [[s[0], s[1]], [s[2], s[1]], [s[0], s[3]], [s[2], s[3]]]) {
      assert.ok(inLarkhill(x, z), 'on Larkhill\'s land (the trees keep off)');
      for (const st of PLAN.streets) assert.ok(distToStreet(st, [x, z]) - st.half > 0.8, `a solid on ${st.id}'s sidewalk`);
    }
  }
  for (const r of [PODIUM.rect, CAR_PARK.rect, GARDEN.rect, FORECOURT, STALL.rect, EMERGENCY.canopy]) assert.ok(inside(r, GENERAL_BLOCK), 'every piece on the block');
});

test('the ward block is the one thing over the old roof, to about 20', () => {
  assert.ok(GENERAL_TOP > 19 && GENERAL_TOP <= 20.6, `its top at ${GENERAL_TOP.toFixed(2)}`);
  assert.ok(S + WARD_TOP < GENERAL_TOP && S + WARD_TOP + HELIPAD.lift < GENERAL_TOP, 'the lift core is the top');
  assert.ok(S + CORE.h === GENERAL_TOP);
  // (everything else under the old roof: the podium, the car park and its tower, the canopies, the stall)
  for (const h of [PODIUM.h, CAR_PARK.stairH, CAR_PARK.deck * CAR_PARK.decks + CAR_PARK.parapet, EMERGENCY.h, ENTRANCE.h, STALL.h, GARDEN.hedge.h]) assert.ok(S + h < EMPORIUM_ROOF - 0.5, `${h} under the old roof`);
  for (const s of GENERAL_SOLIDS) assert.ok(s[4] <= GENERAL_TOP);
});

test('the ward, its core, the plant and the pad sit on the podium and the roof', () => {
  assert.ok(inside(WARD.rect, PODIUM.rect, -0.5), 'the ward block set back on the podium');
  assert.ok(inside(CORE.rect, PODIUM.rect) && CORE.rect[2] > WARD.rect[0], 'the core on the podium, into the ward');
  for (const p of PLANT) {
    assert.ok(inside(p, WARD.rect, -0.5), 'the plant on the roof');
    assert.ok(Math.hypot(Math.max(p[0] - HELIPAD.x, HELIPAD.x - p[2], 0), Math.max(p[1] - HELIPAD.z, HELIPAD.z - p[3], 0)) > HELIPAD.r + 1.5, 'clear of the pad');
  }
  assert.ok(inside([HELIPAD.x - HELIPAD.r, HELIPAD.z - HELIPAD.r, HELIPAD.x + HELIPAD.r, HELIPAD.z + HELIPAD.r], WARD.rect, -0.3), 'the pad on the roof');
});

test('the pieces stand apart, the doors and the ways in clear', () => {
  assert.ok(apart(PODIUM.rect, CAR_PARK.rect) && apart(PODIUM.rect, GARDEN.rect) && apart(GARDEN.rect, FORECOURT) && apart(CAR_PARK.rect, FORECOURT));
  assert.ok(CAR_PARK.rect[0] - PODIUM.rect[2] >= 3 && PODIUM.rect[0] - GARDEN.rect[2] >= 2, 'a way through between them');
  assert.ok(inside(CAR_PARK.stair, CAR_PARK.rect) && CAR_PARK_GATE[0] > CAR_PARK.rect[0] && CAR_PARK_GATE[1] < CAR_PARK.stair[0]);
  // (the canopies and the pharmacy share the south front without crossing)
  assert.ok(EMERGENCY.canopy[2] < ENTRANCE.x - ENTRANCE.half && ENTRANCE.x + ENTRANCE.half < PHARMACY.x0 && PHARMACY.x1 < PODIUM.rect[2]);
  for (const d of Object.values(GENERAL_DOORS)) {
    for (const s of SOLIDS) assert.ok(!(d.x > s[0] - 0.35 && d.x < s[2] + 0.35 && d.z > s[1] - 0.35 && d.z < s[3] + 0.35), `the door at ${d.x}, ${d.z} in a solid`);
    assert.ok(d.z > PODIUM.rect[3] && d.z < GENERAL_BLOCK[3]);
  }
  assert.ok(CANOPY_POSTS.length === 2 && ENTRANCE_POSTS.length === 2);
  // (the stall off the forecourt's middle and the canopies)
  assert.ok(STALL.rect[0] > ENTRANCE.x + ENTRANCE.half && STALL.rect[1] > ENTRANCE.z + ENTRANCE.reach);
});

test('the garden\'s hedge is broken at its two gaps, its benches and trees inside it', () => {
  const [x0, z0, x1, z1] = GARDEN.rect;
  assert.equal(HEDGES.length, 6);
  for (const h of HEDGES) assert.ok(inside(h, GARDEN.rect) && h[2] > h[0] && h[3] > h[1]);
  const { east, south } = GARDEN.gaps;
  for (const h of HEDGES) {
    assert.ok(!(h[2] === x1 && h[1] < east[1] - 0.01 && h[3] > east[0] + 0.01 && h[0] > x0), 'the east gap open');
    assert.ok(!(h[3] === z1 && h[0] < south[1] - 0.01 && h[2] > south[0] + 0.01 && h[1] > z0), 'the south gap open');
  }
  assert.ok(east[1] - east[0] >= 2 && south[1] - south[0] >= 2, 'wide enough to walk');
  for (const [x, z] of [...GARDEN.benches, ...GARDEN.trees]) assert.ok(x > x0 + 0.8 && x < x1 - 0.8 && z > z0 + 0.8 && z < z1 - 0.8, 'inside the hedge');
  assert.ok(GARDEN.bed.z > east[0] && GARDEN.bed.z < east[1] && GARDEN.bed.x > south[0] && GARDEN.bed.x < south[1], 'the paths in meet at the bed');
});

test('no lamp stands in a doorway or a way in', () => {
  for (const [x, z] of LARK_LAMPS) {
    assert.ok(!(z < GENERAL_BLOCK[3] + 2 && z > GENERAL_BLOCK[3] && x > EMERGENCY.canopy[0] - 1 && x < EMERGENCY.canopy[2] + 1), `a lamp at ${x} before the ambulance bays`);
    for (const s of GENERAL_SOLIDS) assert.ok(!(x > s[0] - 0.3 && x < s[2] + 0.3 && z > s[1] - 0.3 && z < s[3] + 0.3), `the lamp at ${x}, ${z} in a solid`);
  }
});

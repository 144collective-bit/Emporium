// Ironside Works' water works (ironwater.ts; docs/industry-plan.md Phase 3; drawn and solid since step 3b): the tanks and the pump house on the quarter's north block, back from its sidewalks, apart, off
// Tank Lane, its turning head and the footpath; everything under the old roof's cap; the intake's line from the pump
// house under the riverside road to a headwall on the bank, between the road and the water; the bank's wall round it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANK_WALL, CHAMBER, HEADWALL, INTAKE, PUMP_HOUSE, QUAY_Z, ROAD, TANK, TANKS, WATER_SOLIDS, WATER_TALLEST } from '../src/scripts/city3d/ironwater';
import { HALF, IRON_BLOCKS, IRON_LANES, IRON_PATHS, PATH_W, distTo, inside, toStreet, type Pt } from '../src/scripts/city3d/industry';
import { EMPORIUM_ROOF } from '../src/scripts/city3d/projects';
import { PLAN } from '../src/scripts/city3d/streetplan';
import { EW_ROADS, RIVER, WALK_W } from '../src/scripts/city3d/layout';
import { SOLIDS as ALL_SOLIDS } from '../src/scripts/city3d/solids';
import { BANKS, edgesAt, pullAt } from '../src/scripts/city3d/river';
import { keptOff } from '../src/scripts/city3d/landuse';
import { rollsAt } from '../src/scripts/city3d/rolls';
import { RURAL } from '../src/scripts/city3d/rural';
import { DOCKS_QUAY } from '../src/scripts/city3d/docks';

/** Is a solid one of these (by its footprint) */
const among = (list: readonly (readonly number[])[], s: readonly number[]) => list.some((b) => [0, 1, 2, 3].every((k) => Math.abs(b[k] - s[k]) < 1e-9));
/** The city's solids but the water works' own */
const SOLIDS = ALL_SOLIDS.filter((s) => !among(WATER_SOLIDS, s));
const north = IRON_BLOCKS.find((b) => b.id === 'iron-north')!;
const corners = (r: readonly number[]): Pt[] => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const onBlock = (p: Pt, m: number) => inside(north.poly, p) && distTo(north.poly, p, true) >= m;
const apart = (a: readonly number[], b: readonly number[], m = 0) => a[2] + m <= b[0] || b[2] + m <= a[0] || a[3] + m <= b[1] || b[3] + m <= a[1];
const lane = IRON_LANES.find((l) => l.id === 'iron-works')!;

test('the tanks and the pump house: on the north block, back from its sidewalks, apart, off Tank Lane and the footpath', () => {
  assert.equal(TANKS.length, 3);
  for (const [i, [x, z]] of TANKS.entries()) {
    for (let a = 0; a < 16; a++) assert.ok(onBlock([x + Math.cos((a / 8) * Math.PI) * TANK.r, z + Math.sin((a / 8) * Math.PI) * TANK.r], 1.5), `tank ${i} off the block`);
    if (i) assert.ok(Math.hypot(x - TANKS[i - 1][0], z - TANKS[i - 1][1]) > 2 * TANK.r + 3, 'a way between two tanks');
    // (clear of the lane's turning head and its kerb, and of every footpath)
    assert.ok(distTo(lane.pts, [x, z]) > TANK.r + HALF + WALK_W + 1.5, `tank ${i} on Tank Lane`);
    assert.ok(toStreet([x, z]) > TANK.r + HALF + WALK_W);
    for (const f of IRON_PATHS) assert.ok(distTo(f.pts, [x, z]) > TANK.r + PATH_W / 2 + 0.8, `tank ${i} on the path ${f.id}`);
  }
  for (const p of corners(PUMP_HOUSE.rect)) {
    assert.ok(onBlock(p, 1.5), `the pump house off the block at ${p}`);
    assert.ok(distTo(lane.pts, p) > HALF + WALK_W + HALF + 0.5, `the pump house on Tank Lane at ${p}`);
  }
  for (const f of IRON_PATHS) for (const p of f.pts) assert.ok(p[0] < PUMP_HOUSE.rect[0] - PATH_W || p[0] > PUMP_HOUSE.rect[2] + PATH_W || p[1] < PUMP_HOUSE.rect[1] - PATH_W || p[1] > PUMP_HOUSE.rect[3] + PATH_W);
  for (const [x, z] of TANKS) assert.ok(apart([x - TANK.r, z - TANK.r, x + TANK.r, z + TANK.r], PUMP_HOUSE.rect, 3));
  // (the lane's end is the works' way in: the pump house by it, the nearest tank a short walk)
  const end = lane.pts[1];
  assert.ok(Math.hypot(Math.max(PUMP_HOUSE.rect[0] - end[0], 0), Math.max(PUMP_HOUSE.rect[1] - end[1], 0, end[1] - PUMP_HOUSE.rect[3])) < 9);
  // Everything under the old cap, a tank's wall low enough to see over
  assert.ok(WATER_TALLEST < EMPORIUM_ROOF - 2 && PUMP_HOUSE.ridge > PUMP_HOUSE.eaves + 1 && TANK.wall < 1.5 && TANK.water < TANK.wall);
  // Nothing that exists stands there
  for (const b of WATER_SOLIDS) {
    assert.ok(b[0] < b[2] && b[1] < b[3] && b[4] > 0);
    for (const s of SOLIDS) assert.ok(apart(b, s), `${b} on a solid: ${s}`);
  }
  // (all of it the city's, the land level under each, no tree by the headwall)
  for (const b of WATER_SOLIDS) {
    assert.ok(among(ALL_SOLIDS, b), `${b} isn't solid in the city`);
    assert.equal(rollsAt((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), 0);
  }
  assert.ok(keptOff(INTAKE.x, (HEADWALL.rect[1] + HEADWALL.rect[3]) / 2) !== null);
  for (const [i, a] of WATER_SOLIDS.entries()) for (const b of WATER_SOLIDS.slice(i + 1)) assert.ok(apart(a, b), `${a} on ${b}`);
});

test('the intake: from the pump house, under the riverside road, to a headwall on the bank; the bank a wall round it', () => {
  const ew = PLAN.streets.find((s) => s.id === 'ew4-w')!;
  assert.equal(ew.pts[0][1], ROAD.z);
  assert.equal(ew.half, ROAD.half);
  assert.equal(RIVER[1], QUAY_Z);
  // (at today's size the road ends at its turning loop east of the intake's line; in the wide world it runs on over
  // it. The pipe is buried either way, and the headwall and the chamber stand clear of the road's line at both)
  assert.ok(INTAKE.x > PUMP_HOUSE.rect[0] + 1 && INTAKE.x < PUMP_HOUSE.rect[2] - 1 && INTAKE.from === PUMP_HOUSE.rect[1] && INTAKE.to < ROAD.z - ROAD.half);
  // The chamber between the pump house and the road's fence, on the works' side; the headwall between the road's
  // asphalt and the water's line, neither on the road
  assert.ok(CHAMBER.rect[3] < PUMP_HOUSE.rect[1] && CHAMBER.rect[1] > ROAD.z + RURAL.fence + 1 && CHAMBER.h < 1);
  assert.ok(HEADWALL.rect[1] >= QUAY_Z && HEADWALL.rect[3] < ROAD.z - ROAD.half - 0.5, 'the headwall on the road or in the water');
  // (and clear of the bank avenue's own width, which the road's line keeps out here: layout.ts `EW_ROADS`)
  const avenue = EW_ROADS.find((r) => r.c === ROAD.z)!;
  assert.ok(HEADWALL.rect[3] <= avenue.c - avenue.half, 'the headwall in the avenue\'s line');
  assert.ok(Math.abs((HEADWALL.rect[0] + HEADWALL.rect[2]) / 2 - INTAKE.x) < 1e-9 && Math.abs((CHAMBER.rect[0] + CHAMBER.rect[2]) / 2 - INTAKE.x) < 1e-9);
  // The wall's stretch: round the headwall with room either side, west of the Docks' quay, short
  // (the water at its quay line all along the wall, pulled back as it was a little way either side; the two stretches
  // either side wander as one did, on the same phase)
  for (let x = BANK_WALL[0]; x <= BANK_WALL[1]; x += 1) {
    assert.equal(pullAt('south', x), 0, `the bank pulled back at ${x}`);
    assert.equal(edgesAt(x)[1], QUAY_Z);
  }
  assert.ok(pullAt('south', BANK_WALL[0] - 40) > 0.9 && pullAt('south', BANK_WALL[1] + 40) > 0.9);
  const sides = BANKS.filter((s) => s.bank === 'south' && (s.x1 === BANK_WALL[0] || s.x0 === BANK_WALL[1]));
  assert.equal(sides.length, 2);
  assert.ok(sides[0].phase === sides[1].phase && sides[0].min === sides[1].min && sides[0].max === sides[1].max);
  assert.ok(BANK_WALL[0] < HEADWALL.rect[0] - 5 && BANK_WALL[1] > HEADWALL.rect[2] + 5 && BANK_WALL[1] - BANK_WALL[0] < 30 && BANK_WALL[1] < DOCKS_QUAY[0] - 100);
});

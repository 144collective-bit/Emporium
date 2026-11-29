// Downtown as data (downtown.ts): the infill and its alleys stay on their blocks and
// off the landmarks' lots, bollards keep cars (not people) out of the alleys, the
// parks and the hangout square hold what they say, and every landmark is near a
// street a car can use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLEYS,
  ALLEY_LAMPS,
  ALLEY_PROPS,
  BLOCKS_DT,
  BOLLARD_R,
  DIAGONALS,
  DIAGONAL_LAMPS,
  PLAZA_BOLLARDS,
  DINER_SIGNS,
  HOTEL_SIGNS,
  INFILL,
  LANDMARK_LOTS,
  LANES,
  NAMED_SHOPS,
  PARKS,
  PRACTICE,
  SIGNS,
  SQUARE,
  bodyOf,
  insideBy,
  stoopOf,
  type Rect,
} from '../src/scripts/city3d/downtown';
import { DOORS, SOLIDS } from '../src/scripts/city3d/solids';
import { CAR_FREE, CORE_ROADS, LANE, carFree } from '../src/scripts/city3d/layout';
import { PLAN, distToStreet, inPoly, onSlab } from '../src/scripts/city3d/streetplan';
import type { Street } from '../src/scripts/city3d/streetplan';
import { DUMMIES } from '../src/scripts/city3d/combat-sim';
import { overlaps, pointIn } from './world';

const corners = (b: Rect): [number, number][] => [
  [b[0] + 1e-6, b[1] + 1e-6],
  [b[2] - 1e-6, b[1] + 1e-6],
  [b[2] - 1e-6, b[3] - 1e-6],
  [b[0] + 1e-6, b[3] - 1e-6],
];
const onBlock = (b: Rect) => BLOCKS_DT.some((k) => corners(b).every((p) => inPoly(k.poly, p)));

test("infill: on its blocks, off the landmarks' lots, the lanes and each other, never near the Emporium's height", () => {
  // (the centre block's rows cleared for the Emporium complex, docs/emporium-plan.md Phase 1, and the side blocks' for
  // its side podiums, Phase 2)
  assert.ok(INFILL.length >= 15, 'downtown is packed');
  for (const f of INFILL) {
    assert.ok(f.box[0] < f.box[2] && f.box[1] < f.box[3], 'well formed');
    assert.ok(onBlock(f.box), `infill at ${f.box} is off its block`);
    for (const l of [...LANDMARK_LOTS, ...LANES]) assert.ok(!overlaps(f.box, l), `infill at ${f.box} is on a landmark's lot or a lane`);
    // Under the Emporium's roof (12.5 up) with room for a mast or a sign on top
    assert.ok(f.h >= 1.8 && f.h <= 10.6, `infill at ${f.box} is ${f.h} tall`);
    // A shop front wide and deep enough for a door
    const body = bodyOf(f);
    assert.ok(body[2] - body[0] >= 2.3 && body[3] - body[1] >= 2.3, `infill at ${f.box} is too small`);
    // What's solid is the building (and a walk-up's stoop), inside its plot
    for (const s of f.solids)
      assert.ok(s[0] >= f.box[0] - 1e-9 && s[2] <= f.box[2] + 1e-9 && s[1] >= f.box[1] - 1e-9 && s[3] <= f.box[3] + 1e-9, `a footprint of ${f.box} leaves its plot`);
    assert.ok(
      SOLIDS.some((s) => s[0] === body[0] && s[1] === body[1] && s[2] === body[2] && s[3] === body[3]),
      `${f.box} isn't solid`
    );
    if (f.type === 'brownstone') assert.ok(f.solids.length === 2 && stoopOf(f).every(Number.isFinite));
    // Shops, diners and hotels have signs, from the fixed list
    if (f.type === 'shop' || f.type === 'diner' || f.type === 'hotel') assert.ok(f.sign && f.sign in SIGNS, `${f.type} at ${f.box} has no sign`);
  }
  for (let i = 0; i < INFILL.length; i++) for (let j = i + 1; j < INFILL.length; j++) assert.ok(!overlaps(INFILL[i].box, INFILL[j].box), `infill ${i} and ${j} overlap`);
  // A few towers break the skyline, not a wall of them
  const towers = INFILL.filter((f) => f.h > 7);
  assert.ok(towers.length >= 1 && towers.length <= 6, `${towers.length} towers`);
  assert.ok(towers.every((f) => f.type === 'office' || f.type === 'hotel'));
});

test("your shops: Dave's Validator and the Golden Crumpet, once each, spread across downtown (Crypto Coffee cleared with the centre block)", () => {
  assert.deepEqual(SIGNS.coffee.name, 'CRYPTO COFFEE');
  assert.deepEqual(SIGNS.validator.name, "DAVE'S VALIDATOR");
  assert.deepEqual(SIGNS.crumpet.name, 'GOLDEN CRUMPET');
  // (Crypto Coffee stood on the Emporium's block, cleared for the complex: the owner's call, docs/emporium-plan.md)
  assert.equal(INFILL.filter((f) => f.sign === 'coffee').length, 0);
  const at = NAMED_SHOPS.filter((id) => id !== 'coffee').map((id) => {
    const found = INFILL.filter((f) => f.sign === id);
    assert.equal(found.length, 1, id);
    assert.equal(found[0].type, 'shop');
    const [x0, z0, x1, z1] = found[0].box;
    return [(x0 + x1) / 2, (z0 + z1) / 2];
  });
  for (let i = 0; i < at.length; i++)
    for (let j = i + 1; j < at.length; j++) assert.ok(Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]) > 20, 'two of your shops are side by side');
  // The other shops take turns with the made-up names, and nothing else goes on a sign
  const used = new Set(INFILL.map((f) => f.sign).filter(Boolean));
  // (fewer since the complex's side blocks were cleared, docs/emporium-plan.md Phase 2)
  assert.ok(used.size >= 8, `only ${used.size} different signs`);
  for (const sg of Object.values(SIGNS)) assert.match(sg.name, /^[A-Z0-9 '/]+$/);
  // Every name on the list once (the lists are what keeps two signs from reading alike)
  const names = Object.values(SIGNS).map((sg) => sg.name);
  assert.equal(new Set(names).size, names.length, 'a sign name twice');
  for (const list of [HOTEL_SIGNS, DINER_SIGNS]) {
    assert.ok(list.length >= 3 && new Set(list).size === list.length);
    for (const id of list) assert.ok(id in SIGNS);
  }
});

test('the hotels and diners take turns with their names: no two neighbours on a block face read the same (the polish plan, Phase 2)', () => {
  const hotels = INFILL.filter((f) => f.type === 'hotel');
  const diners = INFILL.filter((f) => f.type === 'diner');
  assert.ok(hotels.length >= 2 && diners.length >= 1);
  for (const f of hotels) assert.ok(HOTEL_SIGNS.includes(f.sign!), `${f.sign} on a hotel`);
  for (const f of diners) assert.ok(DINER_SIGNS.includes(f.sign!), `${f.sign} on a diner`);
  // No two hotels downtown share a name while the list has room for them all; the diners the same
  if (hotels.length <= HOTEL_SIGNS.length) assert.equal(new Set(hotels.map((f) => f.sign)).size, hotels.length, 'two hotels of one name');
  if (diners.length <= DINER_SIGNS.length) assert.equal(new Set(diners.map((f) => f.sign)).size, diners.length, 'two diners of one name');
  // Neighbours: on the same face, at most one building (or an alley) between them
  const signed = INFILL.filter((f) => f.sign);
  const near = (a: Rect, c: Rect, m: number) => overlaps([a[0] - m, a[1] - m, a[2] + m, a[3] + m], c);
  let pairs = 0;
  for (const a of signed)
    for (const c of signed) {
      if (a === c || a.face !== c.face || !near(a.box, c.box, 5.5)) continue;
      pairs++;
      assert.notEqual(a.sign, c.sign, `${SIGNS[a.sign!].name} twice side by side at ${a.box} and ${c.box}`);
    }
  assert.ok(pairs >= 10, `${pairs} neighbouring pairs checked`);
});

test('alleys run between buildings, walkable, with bollards that stop a car', () => {
  // (the east block's went with its rows into the complex's side podium: docs/emporium-plan.md Phase 2)
  assert.ok(ALLEYS.length >= 1);
  // The narrowest car you can drive (cars.ts: the City Hatch, 0.98 wide)
  const narrowest = 0.98;
  for (const a of ALLEYS) {
    assert.ok(onBlock(a.box), `alley at ${a.box} is off its block`);
    for (const f of INFILL) assert.ok(!overlaps(a.box, f.box), `alley at ${a.box} runs through a building`);
    // Walk it from end to end down the middle: nothing solid
    const alongX = a.box[2] - a.box[0] > a.box[3] - a.box[1];
    const [m, lo, hi] = alongX ? [(a.box[1] + a.box[3]) / 2, a.box[0], a.box[2]] : [(a.box[0] + a.box[2]) / 2, a.box[1], a.box[3]];
    for (let t = lo; t <= hi; t += 0.1) {
      const [x, z] = alongX ? [t, m] : [m, t];
      const hit = SOLIDS.filter((b) => pointIn(x, z, b, 0.22));
      // Only the bollards, and Degen fits between them
      assert.ok(
        hit.every((b) => b[2] - b[0] <= BOLLARD_R * 2 + 1e-9),
        `alley at ${a.box} is blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`
      );
    }
    // Across the mouth: the gaps between the bollards and the walls are narrower than any car, wider than Degen
    const w = alongX ? a.box[3] - a.box[1] : a.box[2] - a.box[0];
    const across = a.bollards.map((p) => (alongX ? p[1] - a.box[1] : p[0] - a.box[0])).sort((p, q) => p - q);
    const gaps = [across[0] - BOLLARD_R, ...across.slice(1).map((v, i) => v - across[i] - BOLLARD_R * 2), w - across.at(-1)! - BOLLARD_R];
    assert.ok(Math.max(...gaps) < narrowest, `a car fits past the bollards at ${a.box}`);
    assert.ok(Math.max(...gaps) > 0.44, `Degen can't get past the bollards at ${a.box}`);
  }
  // The dressing: every bin, crate stack and pallet stands in an alley, against its walls, and is solid
  assert.equal(ALLEY_PROPS.length, ALLEYS.length * 3);
  for (const p of ALLEY_PROPS) {
    assert.ok(
      ALLEYS.some((a) => p.box[0] >= a.box[0] - 1e-9 && p.box[1] >= a.box[1] - 1e-9 && p.box[2] <= a.box[2] + 1e-9 && p.box[3] <= a.box[3] + 1e-9),
      `${p.kind} at ${p.box} is out of its alley`
    );
    assert.ok(SOLIDS.some((s) => s[0] === p.box[0] && s[1] === p.box[1] && s[2] === p.box[2] && s[3] === p.box[3]));
  }
  assert.equal(ALLEY_LAMPS.length, ALLEYS.length);
});

test('pocket parks: trees, benches and a lamp inside, the practice dummies among them', () => {
  assert.equal(PARKS.length, 3);
  for (const p of PARKS) {
    assert.ok(p.trees.length >= 4, `${p.id} has trees`);
    for (const q of [...p.trees, ...p.benches.map((b) => b.at), ...p.lamps]) assert.ok(insideBy(p.poly, q, 0.3), `${p.id}: ${q} is off the park`);
  }
  const nw = PARKS.find((p) => p.id === 'nw-b')!;
  for (const q of PRACTICE) {
    assert.ok(insideBy(nw.poly, q, 0.5), `practice spot ${q} is off the park`);
    assert.ok(
      DUMMIES.some(([x, z]) => x === q[0] && z === q[1]),
      'a dummy stands there'
    );
    for (const t of nw.trees) assert.ok(Math.hypot(t[0] - q[0], t[1] - q[1]) > 1, 'a tree on the range');
  }
});

test('the hangout square: an open plaza, fountain, kiosks and benches inside it, clear from end to end', () => {
  const sq = SQUARE.box;
  const inSq = (b: Rect) => b[0] >= sq[0] && b[2] <= sq[2] && b[1] >= sq[1] && b[3] <= sq[3];
  for (const k of SQUARE.kiosks) assert.ok(inSq(k));
  const f = SQUARE.fountain;
  assert.ok(inSq([f.at[0] - f.r, f.at[1] - f.r, f.at[0] + f.r, f.at[1] + f.r]));
  for (const b of SQUARE.benches) assert.ok(pointIn(b.at[0], b.at[1], sq));
  // From the south edge to the north edge, beside the fountain, nothing solid
  const x = f.at[0] + f.r + 0.8;
  for (let z = sq[3] - 0.3; z > sq[1] + 0.3; z -= 0.1) assert.ok(!SOLIDS.some((b) => pointIn(x, z, b, 0.22)), `the plaza is blocked at z ${z.toFixed(1)}`);
});

test('lamps along the diagonals stand on the sidewalk', () => {
  assert.ok(DIAGONAL_LAMPS.length >= 12);
  // (measured from each diagonal's centre line: the south-west one is a promenade now, no street, its lamps lining it
  // from its triangles' sidewalks: docs/emporium-plan.md Phase 1)
  const diags = DIAGONALS.map((d) => ({ id: d.id, kind: 'street', pts: [d.from, d.to], half: LANE, lanes: 1 }) as Street);
  for (const l of DIAGONAL_LAMPS) {
    assert.ok(onSlab(PLAN, l.at), `lamp at ${l.at} is off the sidewalk`);
    const d = Math.min(...diags.map((s) => distToStreet(s, l.at)));
    assert.ok(d > LANE && d < LANE + 0.8, `lamp at ${l.at} is ${d.toFixed(2)} from its diagonal`);
  }
});

test("every landmark's door is near a street a car can use (deliveries reach 9)", () => {
  const roads = PLAN.streets.filter((s) => s.lanes > 0);
  // (but the Emporium's and Drop 001's: their streets are the car-free plaza now, the owner's call, and their doors
  // move into the complex's podiums, reached through the plaza's mouths: docs/emporium-plan.md Phases 1 to 3)
  for (const d of DOORS.filter((q) => q.id !== 'emporium' && q.id !== 'shop'))
    assert.ok(
      roads.some((s) => distToStreet(s, [d.x, d.z]) < 9),
      `${d.id} is too far from a street`
    );
});

test("the Emporium's plaza (docs/emporium-plan.md Phase 1): its streets closed to cars, one slab, bollards at every way in", () => {
  // No street a car drives runs on the closed stretches, and they're the complex's slab
  const roads = PLAN.streets.filter((q) => q.lanes > 0);
  for (const [i, [a, b]] of Object.entries(CAR_FREE.ns))
    for (let z = a + LANE + 0.2; z < b - LANE - 0.2; z += 0.5) {
      const at: [number, number] = [CORE_ROADS[Number(i) - 1], z];
      assert.ok(carFree('ns', Number(i), z) && !roads.some((q) => distToStreet(q, at) < q.half), `a street at ${at}`);
      assert.ok(onSlab(PLAN, at), `no slab at ${at}`);
    }
  for (const [i, [a, b]] of Object.entries(CAR_FREE.ew))
    for (let x = a + LANE + 0.2; x < b - LANE - 0.2; x += 0.5) {
      const at: [number, number] = [x, CORE_ROADS[Number(i) - 1]];
      assert.ok(carFree('ew', Number(i), x) && !roads.some((q) => distToStreet(q, at) < q.half), `a street at ${at}`);
      assert.ok(onSlab(PLAN, at), `no slab at ${at}`);
    }
  // The south-west diagonal is a promenade: no street down it, its middle on a slab end to end
  const walk = DIAGONALS.find((d) => d.walk)!;
  assert.ok(!PLAN.streets.some((q) => q.id === walk.id));
  for (let t = 0.25; t < 0.8; t += 0.05) {
    const at: [number, number] = [walk.from[0] + (walk.to[0] - walk.from[0]) * t, walk.from[1] + (walk.to[1] - walk.from[1]) * t];
    assert.ok(onSlab(PLAN, at) && !roads.some((q) => distToStreet(q, at) < q.half), `the promenade at ${at}`);
  }
  // Bollards: five across each way in (six off the streets, two off the promenade's ends), on the slab, solid; the
  // gaps between them narrower than any car (the City Hatch, 0.98 wide) and wider than Degen
  assert.equal(PLAZA_BOLLARDS.length, 8 * 5);
  for (const [x, z] of PLAZA_BOLLARDS) {
    assert.ok(onSlab(PLAN, [x, z]), `bollard at ${x}, ${z} is off the slab`);
    assert.ok(SOLIDS.some((q) => Math.abs((q[0] + q[2]) / 2 - x) < 1e-9 && Math.abs((q[1] + q[3]) / 2 - z) < 1e-9 && q[2] - q[0] <= BOLLARD_R * 2 + 1e-9), `bollard at ${x}, ${z} isn't solid`);
  }
  for (let k = 0; k < PLAZA_BOLLARDS.length; k += 5) {
    const row = PLAZA_BOLLARDS.slice(k, k + 5);
    for (let i = 1; i < row.length; i++) {
      const gap = Math.hypot(row[i][0] - row[i - 1][0], row[i][1] - row[i - 1][1]) - BOLLARD_R * 2;
      assert.ok(gap < 0.98 && gap > 0.17 * 2 + 0.05, `a gap of ${gap.toFixed(2)} at ${row[i]}`);
    }
  }
});

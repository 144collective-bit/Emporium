// The street plan as data (streetplan.ts): the arterials of layout.ts, the
// city as built on them (downtown's diagonals, blocks, alleys and squares, every
// district since), and the geometry helpers they're made with.
import { SUN_BLOCKS, SUN_CROSSINGS } from '../src/scripts/city3d/sunridge';
import { TRENCH_BLOCKS } from '../src/scripts/city3d/trenches';
import { WESTLAKE_BLOCKS } from '../src/scripts/city3d/westlake';
import { UPTOWN_BLOCKS } from '../src/scripts/city3d/uptown';
import { LARK_BLOCKS } from '../src/scripts/city3d/larkhill';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, blockAt, cityPlan, distToStreet, gridCrossings, gridStreets, inPoly, insetPoly, lanePaths, offsetLine, onSlab, outset, pointAt, polyArea, polyCentre, streetLength, tidyPoly, type Pt, type Street } from '../src/scripts/city3d/streetplan';
import { BRIDGED_NS, CORE_ROADS, EW_ROADS, EXT, EXTRA_LOTS, NS_ROADS, RING_HI, RING_LO, SHORT_NS, SOUTH_ROAD, STRIP_GAP, WALK_W, laneCentres, CAR_FREE } from '../src/scripts/city3d/layout';
import { BLOCKS_DT, DIAGONALS } from '../src/scripts/city3d/downtown';
import { BEND_KERBS, OUTER_BLOCKS } from '../src/scripts/city3d/outer';
import { exitsPlan } from '../src/scripts/city3d/exitsplan';
import { DISTRICTS } from '../src/scripts/city3d/layout';
import { CREST_BLOCKS, CREST_CROSSINGS } from '../src/scripts/city3d/crestmont';
import { DOCK_BLOCKS, DOCK_CROSSINGS } from '../src/scripts/city3d/docks';
import { BLVD_WEST, STRIP_BLOCKS, STRIP_CROSSINGS } from '../src/scripts/city3d/strip';
import { SF_BLOCKS, SF_CROSSINGS } from '../src/scripts/city3d/southfield';
import { SOUTH_BLOCKS } from '../src/scripts/city3d/south';

import { IRON_BLOCKS } from '../src/scripts/city3d/industry';
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;
/** The arterials and where they meet (the grid the city is built on) */
const gridPlan = () => ({ streets: gridStreets(), crossings: gridCrossings() });

test('the arterials: every road of layout.ts, edge to edge (but those with no bridge stop at the bank avenues)', () => {
  const p = gridPlan();
  const halves = NS_ROADS.length - BRIDGED_NS.length;
  // (downtown's two small east-west roads a piece either side of the Strip: layout.ts STRIP_GAP)
  // (...and the cross streets a piece either side of the Emporium's plaza: layout.ts CAR_FREE, docs/emporium-plan.md)
  const plaza = Object.keys(CAR_FREE.ns).length + Object.keys(CAR_FREE.ew).length;
  assert.equal(p.streets.length, NS_ROADS.length + halves + EW_ROADS.length + Object.keys(STRIP_GAP).length + plaza);
  for (const r of NS_ROADS) assert.ok(p.streets.some((s) => s.pts[0][0] === r.c && s.pts.at(-1)![0] === r.c && s.half === r.half && s.lanes === r.lanes), `north-south road at x ${r.c}`);
  for (const r of EW_ROADS) assert.ok(p.streets.some((s) => s.pts[0][1] === r.c && s.pts.at(-1)![1] === r.c && s.half === r.half && s.lanes === r.lanes), `east-west road at z ${r.c}`);
  for (const s of p.streets) {
    const i = NS_ROADS.findIndex((r) => s.pts[0][0] === r.c && s.pts.at(-1)![0] === r.c);
    const j = EW_ROADS.findIndex((r) => s.pts[0][1] === r.c && s.pts.at(-1)![1] === r.c);
    // (the pieces either side of the plaza: they stop and start at its crossings, and between them the road is a gap)
    if (i >= 0 && i in CAR_FREE.ns && !s.id.endsWith('s')) {
      const [a, b] = CAR_FREE.ns[i];
      if (s.id === `ns${i}`) assert.ok(s.pts.at(-1)![1] === a, `${s.id} stops at the plaza's crossing`);
      else assert.ok(s.id === `ns${i}p` && s.pts[0][1] === b && s.pts.at(-1)![1] === RING_HI, `${s.id} runs from the plaza's crossing to its bank avenue`);
      continue;
    }
    if (i < 0 && j in CAR_FREE.ew && (s.id === `ew${j}` || s.id === `ew${j}p`)) {
      const [a, b] = CAR_FREE.ew[j];
      if (s.id === `ew${j}`) assert.ok(s.pts[0][0] === EXT[0] && s.pts[1][0] === a, `${s.id} runs from the edge to the plaza's crossing`);
      else assert.ok(s.pts[0][0] === b && (!(j in STRIP_GAP) || Math.abs(s.pts[1][0] - STRIP_GAP[j][0]) < 0.01), `${s.id} runs from the plaza's crossing to the Parkway`);
      continue;
    }
    if (i < 0 && j in STRIP_GAP) {
      // (the west piece to the Parkway's crossing, the east one from the Strip's east road)
      if (s.id === `ew${j}`) assert.ok(s.pts[0][0] === EXT[0] && Math.abs(s.pts[1][0] - STRIP_GAP[j][0]) < 0.01, `${s.id} runs from the edge to the Parkway`);
      else assert.ok(s.id === `ew${j}e` && s.pts[0][0] === STRIP_GAP[j][1] && s.pts[1][0] === EXT[1], `${s.id} runs from the Strip's east road to the edge`);
    } else if (i < 0 || BRIDGED_NS.includes(i)) assert.ok(near(streetLength(s), EXT[1] - EXT[0]), `${s.id} runs edge to edge`);
    else if (s.id.endsWith('s') || !(i in SHORT_NS)) assert.ok(near(streetLength(s), s.id.endsWith('s') ? EXT[1] - SOUTH_ROAD : RING_HI - EXT[0]), `${s.id} runs from the edge to its bank avenue`);
    // (the short ones from the Parkway: the mall's land past it, docs/mall-plan.md)
    else assert.ok(s.pts[0][1] < SHORT_NS[i] && s.pts[0][1] > SHORT_NS[i] - 1 && s.pts.at(-1)![1] === RING_HI, `${s.id} runs from the Parkway to its bank avenue`);
  }
  assert.ok(p.streets.every((s) => s.kind !== 'alley'), 'no alleys yet');
});

test('a crossing wherever two roads meet, lights only on the core streets', () => {
  const p = gridPlan();
  assert.equal(p.crossings.length, NS_ROADS.length * EW_ROADS.length);
  const lit = p.crossings.filter((c) => c.lights);
  assert.equal(lit.length, CORE_ROADS.length * CORE_ROADS.length);
  for (const c of lit) assert.ok(CORE_ROADS.includes(c.at[0]) && CORE_ROADS.includes(c.at[1]));
  // Each crossing's streets really pass through it
  const byId = new Map(p.streets.map((s) => [s.id, s]));
  for (const c of p.crossings) for (const id of c.streets) assert.ok(distToStreet(byId.get(id)!, c.at) < 1e-6, `${id} at ${c.id}`);
});

test('the city as built: the grid\'s roads, three diagonals from the ring\'s corners, and walk-only alleys', () => {
  const p = cityPlan();
  const g = gridPlan();
  for (const s of g.streets) {
    const t = p.streets.find((q) => q.id === s.id)!;
    // (past the highway the grid's roads carry on as country roads, rural.ts, docs/highway-plan.md Phase 7: the town
    // piece is the grid's own, shortened to where the country starts)
    assert.deepEqual({ ...t, pts: [] }, { ...s, pts: [] }, `${s.id} is kept`);
    for (const q of t.pts) assert.ok(distToStreet(s, q) < 1e-6, `${s.id} moved`);
  }
  const diags = p.streets.filter((s) => s.id.startsWith('diag'));
  // (the south-west one a promenade now, no street: docs/emporium-plan.md Phase 1)
  assert.equal(diags.length, DIAGONALS.filter((d) => !d.walk).length);
  const corners = [RING_LO, RING_HI];
  for (const d of diags) {
    assert.equal(d.kind, 'street');
    assert.equal(d.lanes, 1);
    // From a ring corner to a crossing of the cross streets, at 45 degrees
    assert.ok(corners.includes(d.pts[0][0]) && corners.includes(d.pts[0][1]), `${d.id} starts at a ring corner`);
    assert.ok(CORE_ROADS.includes(d.pts[1][0]) && CORE_ROADS.includes(d.pts[1][1]), `${d.id} ends where the cross streets meet`);
    assert.ok(near(Math.abs(d.pts[1][0] - d.pts[0][0]), Math.abs(d.pts[1][1] - d.pts[0][1])));
    // Both ends are crossings that know it
    for (const end of d.pts) assert.ok(p.crossings.some((c) => c.at[0] === end[0] && c.at[1] === end[1] && c.streets.includes(d.id)), `${d.id} end ${end}`);
  }
  const alleys = p.streets.filter((s) => s.kind === 'alley');
  // (fewer since the Emporium complex took the middle row's: docs/emporium-plan.md Phases 1 and 2)
  assert.ok(alleys.length >= 2, 'downtown has its alleys and lanes');
  for (const a of alleys) assert.deepEqual(lanePaths(a), [], 'no cars down an alley');
  // Lights where downtown's cross streets meet, where the highway meets an arterial, along Trench Avenue (trenches.ts) and
  // at every junction in Uptown (uptown.ts) but round its circle (its traffic gives way), Crestmont's and the Docks' at
  // the avenues (Southfield Yards' and Endswood's too), and nowhere else
  for (const c of p.crossings) assert.equal(c.lights, (CORE_ROADS.includes(c.at[0]) && CORE_ROADS.includes(c.at[1])) || (c.id.startsWith('ramp-') && c.id.endsWith('-foot')) || c.streets.includes('trench-ave') || (c.streets.some((id) => id.startsWith('uptown-')) && !c.streets.includes('uptown-circle')) || CREST_CROSSINGS.some((k) => k.id === c.id && k.lights) || DOCK_CROSSINGS.some((k) => k.id === c.id && k.lights) || SUN_CROSSINGS.some((k) => k.id === c.id && k.lights) || STRIP_CROSSINGS.some((k) => k.id === c.id && k.lights) || SF_CROSSINGS.some((k) => k.id === c.id && k.lights) || c.streets.includes('swing'));
});

test('the city\'s blocks: downtown\'s outlines, every district and lot, off the asphalt, the landmarks on theirs', () => {
  const p = cityPlan();
  assert.equal(p.blocks.length, BLOCKS_DT.length + OUTER_BLOCKS.length + BEND_KERBS.length + TRENCH_BLOCKS.length + WESTLAKE_BLOCKS.length + UPTOWN_BLOCKS.length + CREST_BLOCKS.length + DOCK_BLOCKS.length + SUN_BLOCKS.length + STRIP_BLOCKS.length + SF_BLOCKS.length + SOUTH_BLOCKS.length + IRON_BLOCKS.length + LARK_BLOCKS.length + 1 + 3);
  // (Uptown North's block too, on Palm Court's old land)
  // (Uptown North's, and the mall's three: Palm Court, the mall, its car park; the stadium's went with it, 2026-11-22)
  // Every plot and every lot sits on an outer block
  for (const d of DISTRICTS) assert.equal(p.blocks.filter((b) => b.pads?.includes(d.id)).length, 1, `plot ${d.id}`);
  assert.equal(p.blocks.flatMap((b) => b.pads ?? []).length, DISTRICTS.length + EXTRA_LOTS.length);
  assert.equal(new Set(p.blocks.map((b) => b.id)).size, p.blocks.length, 'ids are unique');
  assert.equal(p.slabs.length, p.blocks.length);
  const roads = p.streets.filter((s) => s.kind !== 'alley');
  for (const b of p.blocks) {
    assert.ok(polyArea(b.poly) > 0, `${b.id} runs counter-clockwise`);
    // Every corner, with its sidewalk round it, stays off every road's asphalt (Uptown's circle's island: off its
    // carriageway, which its streets join at its middle)
    // (and Sunridge's entrances end on its loop's middle: a block across the loop, north of that, is off them)
    // (and the Strip's boulevard, which ends at a T on the Parkway's line: the blocks across the Parkway are past its end)
    for (const s of roads)
      if (b.id !== 'uptown-circle' || s.id === 'uptown-circle')
        for (const q of b.poly) if ((s.id !== 'strip-blvd' || q[0] > BLVD_WEST) && !(b.ref === 'sunridge' && s.id.startsWith('sun-entry') && q[1] < s.pts[1][1])) assert.ok(distToStreet(s, q) >= s.half + b.walk - 1e-6, `${b.id} corner ${q} on ${s.id}`);
  }
  // Every landmark has its block
  const places = p.blocks.flatMap((b) => b.places ?? []);
  assert.deepEqual([...places].sort(), ['apartments', 'emporium', 'plan', 'shop', 'signal', 'telegram', 'vault', 'workshop']);
  assert.ok(blockAt(p, [30, 36])?.places?.includes('emporium'));
  // The hangout square is the block south of the Emporium's, and there are pocket parks
  assert.ok(p.plazas.some((q) => q.kind === 'hangout' && inPoly(q.poly, [30, 52])));
  assert.equal(p.plazas.filter((q) => q.kind === 'park').length, 3 + 4, 'three pocket parks downtown, four further out');
  assert.equal(p.plazas.filter((q) => q.kind === 'square').length, 4, 'a small square on each side of town');
  // A street, or a diagonal, is on no slab
  assert.ok(!onSlab(p, [17, 10]) && !onSlab(p, [8, 8]) && !onSlab(p, [52, 8]));
  assert.ok(onSlab(p, [30, 36]) && onSlab(p, [19, 10]), 'a lot, and its sidewalk');
  // ...but the stretches closed for the Emporium's plaza are the complex's slab (docs/emporium-plan.md Phase 1), and
  // so is the south-west diagonal's promenade
  for (const q of [[17, 30], [43, 30], [30, 43], [7, 53]] as [number, number][]) assert.ok(onSlab(p, q), `the plaza at ${q}`);
});

test('the city is built from the city plan, with the motorway exits laid on it (Exits 7a2)', () => {
  assert.deepEqual(PLAN, exitsPlan(cityPlan()));
});

test('sidewalks round a triangle are cut square at its sharp tips', () => {
  const tri: Pt[] = [
    [0, 0],
    [0, 10],
    [10, 10],
  ];
  const o = outset(tri, 1);
  // The right-angle corner is mitred (one point), the two 45-degree tips cut (two each)
  assert.equal(o.length, 5);
  for (const q of o) assert.ok(q.every(Number.isFinite));
  assert.ok(o.some((q) => near(q[0], -1) && near(q[1], 11)), 'the square corner');
  // Nothing reaches more than the sidewalk past the outline's own bounds
  for (const q of o) assert.ok(q[0] >= -1 - 1e-9 && q[0] <= 11 + 1e-9 && q[1] >= -1 - 1e-9 && q[1] <= 11 + 1e-9);
});

test('lane paths match layout.ts laneCentres on the grid', () => {
  const p = gridPlan();
  NS_ROADS.forEach((r, i) => {
    const lanes = lanePaths(p.streets.find((s) => s.id === `ns${i}`)!);
    const want = laneCentres(r, 'z');
    assert.equal(lanes.length, want.length);
    for (const w of want) assert.ok(lanes.some((l) => l.dir === w.dir && near(l.pts[0][0], w.coord)), `x ${w.coord} dir ${w.dir}`);
  });
  EW_ROADS.forEach((r, i) => {
    const lanes = lanePaths(p.streets.find((s) => s.id === `ew${i}`)!);
    const want = laneCentres(r, 'x');
    for (const w of want) assert.ok(lanes.some((l) => l.dir === w.dir && near(l.pts[0][1], w.coord)), `z ${w.coord} dir ${w.dir}`);
  });
  const alley: Street = { id: 'a', kind: 'alley', pts: [[0, 0], [5, 0]], half: 0.7, lanes: 0 };
  assert.deepEqual(lanePaths(alley), [], 'no cars down an alley');
});

test('points along a bent street, and offsets that keep their width round the bend', () => {
  const s: Street = { id: 'b', kind: 'street', pts: [[0, 0], [10, 0], [10, 10]], half: 1.7, lanes: 1 };
  assert.ok(near(streetLength(s), 20));
  const mid = pointAt(s, 15);
  assert.deepEqual(mid.at, [10, 5]);
  assert.deepEqual(mid.dir, [0, 1]);
  assert.deepEqual(pointAt(s, 99).at, [10, 10], 'clamped to the end');
  // Offset 1 to the right of travel: along +x that's +z, then along +z it's -x
  const off = offsetLine(s.pts, 1);
  assert.deepEqual(off[0], [0, 1]);
  assert.ok(near(off[1][0], 9) && near(off[1][1], 1), 'the corner is mitred');
  assert.ok(near(off[2][0], 9) && near(off[2][1], 10));
});

test('outlines: inside, area and centre', () => {
  const sq: Pt[] = [
    [0, 0],
    [0, 4],
    [4, 4],
    [4, 0],
  ];
  assert.ok(inPoly(sq, [2, 2]));
  assert.ok(!inPoly(sq, [5, 2]));
  assert.equal(polyArea(sq), 16);
  assert.equal(polyArea([...sq].reverse()), -16);
  assert.deepEqual(polyCentre(sq), [2, 2]);
  // An L-shaped block (the kind the redesign brings)
  const L: Pt[] = [
    [0, 0],
    [0, 6],
    [6, 6],
    [6, 4],
    [2, 4],
    [2, 0],
  ];
  assert.ok(inPoly(L, [1, 1]) && inPoly(L, [5, 5]) && !inPoly(L, [4, 2]));
  assert.equal(polyArea(L), 6 * 2 + 4 * 2);
  assert.ok(WALK_W > 0);
});

// A repeated corner or a spike (the outline running straight back: Coral Drive's park-w2 cut to crest-0-2's corner,
// which outset() makes the sidewalk round the bay's end) left insetPoly() a zero to divide by: crest-0-2's lot, drawn
// inside its outline (world.ts), came out NaN and blacked out the screen behind the bloom
test('every block pulled in to its lot stays a number; tidied, an outline keeps its area and loses only repeats and spikes', () => {
  for (const b of PLAN.blocks) {
    for (const d of [0.4, b.walk + 0.4]) for (const p of insetPoly(b.poly, d)) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]), `${b.id}: pulled in ${d}, NaN`);
    const t = tidyPoly(b.poly);
    assert.ok(Math.abs(polyArea(t) - polyArea(b.poly)) < 1e-6, `${b.id}: tidied, its area changed`);
    t.forEach((p, i) => {
      const a = t[(i + t.length - 1) % t.length];
      const c = t[(i + 1) % t.length];
      const [ex, ez, fx, fz] = [p[0] - a[0], p[1] - a[1], c[0] - p[0], c[1] - p[1]];
      assert.ok(Math.hypot(ex, ez) > 1e-9, `${b.id}: corner ${i} repeated`);
      assert.ok(!(Math.abs(ex * fz - ez * fx) < 1e-9 && ex * fx + ez * fz < 0), `${b.id}: a spike at corner ${i}`);
    });
  }
  // The one that had both: its lot an L round the bay, every corner a number
  const lot = insetPoly(PLAN.blocks.find((b) => b.id === 'crest-0-2')!.poly, 0.4);
  assert.equal(lot.length, 6);
  // A square with a repeated corner and a spike is pulled in as the square
  const sq: Pt[] = [[0, 0], [0, 4], [4, 4], [4, 4], [3, 4], [4, 4], [4, 0]];
  assert.deepEqual(tidyPoly(sq), [[0, 0], [0, 4], [4, 4], [4, 0]]);
});

// The terraces' back alleys done up (alleydress.ts, alley3d.ts; docs/backalleys-plan.md, the owner's ask, 2026-12-08:
// "bins, gates, washing lines and cats"): the alleys joined at their bends and across back streets without paving over
// a house or a yard; bins out against their own walls with a way past; washing strung wall to wall over head height;
// cats on the walls off the gates; lamps on the walls' ends over the alley; a bollard at each open end, with room
// either side; nothing solid on a way through, a door or a spawn; and every house's piece drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALLEY, ALLEY_BOLLARDS, ALLEY_DRESS, ALLEY_LAMPS, ALLEY_SOLIDS, BINS_OUT, CATS, CHANNELS, DRAINS, FILLS, JOINS, LINES_ACROSS, PATCHES, STRIPS, WALL_TOP, area, onAlley, segDist } from '../src/scripts/city3d/alleydress';
import { DRESS_OF, YARD, YARD_SOLIDS, backRuns } from '../src/scripts/city3d/terracedress';
import { GARDENS } from '../src/scripts/city3d/southgardens';
import { GINNELS, HOUSES, TERRACE, houseFoot } from '../src/scripts/city3d/southterraces';
import { FOOTPATHS, PATH_HALF, SOUTH_BLOCKS, type Pt } from '../src/scripts/city3d/south';
import { WALK_W } from '../src/scripts/city3d/layout';
import { DOORS } from '../src/scripts/city3d/solids';
import { ENDS_SPAWNS } from '../src/scripts/city3d/endsplaces';
import { distTo, inside, selfCrossings } from '../src/scripts/city3d/streetfaces';

const H = new Map(HOUSES.map((h) => [h.id, h]));
const G = new Map(GARDENS.map((g) => [g.house, g]));
const S = new Map(STRIPS.map((s) => [s.house, s]));
const dist = (a: Pt, c: Pt) => Math.hypot(a[0] - c[0], a[1] - c[1]);
const lerp = (a: Pt, c: Pt, f: number): Pt => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f];
const centre = (poly: Pt[]): Pt => [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
/** In a house or a yard, a little in from their edges */
const inTaken = (p: Pt) => HOUSES.some((h) => inside(houseFoot(h), p) && distTo(houseFoot(h), p, true) > 0.06) || GARDENS.some((g) => inside(g.yard, p) && distTo(g.yard, p, true) > 0.06);
const hitsBox = (boxes: number[][], p: Pt, r: number) => boxes.some((b) => p[0] > b[0] - r && p[0] < b[2] + r && p[1] > b[1] - r && p[1] < b[3] + r);

test('the bends joined and the back streets paved, over no house, yard or pavement', () => {
  // (most of the neighbours' gaps along a row closed)
  let gaps = 0;
  for (let i = 0; i + 1 < HOUSES.length; i++) {
    const [h, n] = [HOUSES[i], HOUSES[i + 1]];
    const [s, t] = [S.get(h.id), S.get(n.id)];
    if (!s || !t || h.street !== n.street || h.block !== n.block) continue;
    const g = Math.min(Math.max(dist(s.poly[1], t.poly[0]), dist(s.poly[2], t.poly[3])), Math.max(dist(s.poly[0], t.poly[1]), dist(s.poly[3], t.poly[2])));
    if (g > 0.05 && g <= ALLEY.joinMost) gaps++;
  }
  assert.ok(JOINS.length >= gaps * 0.75, `${JOINS.length} joins of ${gaps} gaps`);
  assert.ok(FILLS.length >= 15 && FILLS.some((f) => f.paved), `${FILLS.length} back streets`);
  // (each back street once, its two rows facing each other)
  const pairs = FILLS.map((f) => [f.house, f.across].sort().join(' '));
  assert.equal(new Set(pairs).size, pairs.length, 'a back street twice');
  for (const f of FILLS) {
    const [a, b] = [H.get(f.house)!, H.get(f.across)!];
    assert.ok(a.face[0] * b.face[0] + a.face[1] * b.face[1] < -0.7, `${f.house} and ${f.across} don't back onto each other`);
  }
  for (const q of [...JOINS.map((j) => ({ id: j.from, poly: j.poly })), ...FILLS.filter((f) => f.paved).map((f) => ({ id: f.house, poly: f.poly }))]) {
    assert.ok(!selfCrossings(q.poly), `${q.id}'s piece twisted`);
    const b = SOUTH_BLOCKS.find((x) => x.id === H.get(q.id)!.block)!;
    const c = centre(q.poly);
    for (const p of [c, ...q.poly.map((v) => lerp(v, c, 0.15))]) {
      assert.ok(!inTaken(p), `${q.id}'s piece over a house or a yard at ${p}`);
      assert.ok(inside(b.poly, p) && distTo(b.poly, p, true) > WALK_W, `${q.id}'s piece on the pavement at ${p}`);
    }
  }
});

test('the grass left shut in where alleys meet paved: small, off houses, yards and pavement', () => {
  assert.ok(PATCHES.length >= 10, `${PATCHES.length} patches`);
  // (Brookside's back street, where the rows splay apart: no grass wedge)
  assert.ok(onAlley([-149, 459.5]) && onAlley([-148, 459]), "Brookside's wedge not paved");
  for (const x of PATCHES) {
    assert.ok(area(x.poly) <= ALLEY.patchMost * 1.2, `${x.house}'s patch ${area(x.poly).toFixed(1)} m²`);
    assert.ok(!selfCrossings(x.poly), `${x.house}'s patch twisted`);
    const b = SOUTH_BLOCKS.find((k) => k.id === H.get(x.house)!.block)!;
    const c = centre(x.poly);
    for (const p of [c, ...x.poly.map((v) => lerp(v, c, 0.15))]) {
      assert.ok(!inTaken(p), `${x.house}'s patch over a house or a yard at ${p}`);
      assert.ok(distTo(b.poly, p, true) > WALK_W, `${x.house}'s patch on the pavement at ${p}`);
    }
  }
});

test('the channel down each back street once, a drain every few houses', () => {
  const owners = new Set(CHANNELS.filter((c) => !c.join).map((c) => c.house));
  // (a back street's channel down its middle, drawn by one of its two rows only)
  for (const f of FILLS) assert.ok(owners.has(f.house) !== owners.has(f.across), `${f.house} and ${f.across}'s back street's channel`);
  for (const c of CHANNELS) assert.ok(onAlley(lerp(c.line[0], c.line[1], 0.5)), `${c.house}'s channel off the alley`);
  assert.ok(DRAINS.length >= STRIPS.length / 5, `${DRAINS.length} drains`);
});

test("bins out against their own back wall by the gate, on their own strip, a way past them", () => {
  const share = ALLEY_DRESS.filter((d) => d.binsOut.length).length / STRIPS.length;
  assert.ok(share > 0.15 && share < 0.4, `${(share * 100).toFixed(0)}% of houses with bins out`);
  for (const { house, at } of BINS_OUT) {
    const g = G.get(house)!;
    const s = S.get(house)!;
    const gate = DRESS_OF.get(house)!.gate!;
    assert.ok(gate, `${house}'s bins out with no gate`);
    assert.ok(inside(s.poly, at), `${house}'s bin off its alley`);
    const off = segDist(at, g.back[0], g.back[1]);
    assert.ok(off > 0.2 && off < 0.35, `${house}'s bin ${off.toFixed(2)} off its wall`);
    assert.ok(segDist(at, gate[0], gate[1]) > YARD.bin.w / 2 + 0.05, `${house}'s bin in its gateway`);
    // (from the bin's face out to the alley's far side, the way past)
    const face = off + YARD.bin.d / 2;
    assert.ok(TERRACE.alley - face >= ALLEY.clear, `${house}'s bin leaves ${(TERRACE.alley - face).toFixed(2)}`);
  }
});

test('washing strung wall to wall across a back street, over head height', () => {
  assert.ok(LINES_ACROSS.length >= 6, `${LINES_ACROSS.length} lines`);
  // (the washing's hem over a passer-by's head: the city's people stand about 1.2)
  assert.ok(ALLEY.hem >= 1.45 && ALLEY.lineH - 0.25 >= ALLEY.hem);
  for (const { house, across, ends } of LINES_ACROSS) {
    const [p, q] = ends;
    assert.ok(segDist(p, ...G.get(house)!.back) < 0.02, `${house}'s line's post off its wall`);
    assert.ok(segDist(q, ...G.get(across)!.back) < 0.02, `${house}'s line's far post off ${across}'s wall`);
    const L = dist(p, q);
    assert.ok(L >= 2 && L <= ALLEY.lineMost, `${house}'s line ${L.toFixed(2)} long`);
    for (let k = 1; k < 10; k++) assert.ok(!inTaken(lerp(p, q, k / 10)), `${house}'s line over a yard or a house`);
    for (const [id, e] of [[house, p], [across, q]] as const) {
      const gate = DRESS_OF.get(id)!.gate;
      if (gate) assert.ok(segDist(e, gate[0], gate[1]) > 0.2, `${id}'s line's post in its gateway`);
    }
  }
});

test('cats on the back walls, off the gates, every coat and pose', () => {
  assert.ok(CATS.length >= 12, `${CATS.length} cats`);
  for (const c of CATS) {
    const on = backRuns(c.house).some(([a, b]) => segDist(c.at, a, b) < 1e-6);
    assert.ok(on, `${c.house}'s cat off its wall`);
    const gate = DRESS_OF.get(c.house)!.gate;
    if (gate) assert.ok(segDist(c.at, gate[0], gate[1]) > ALLEY.cat / 2, `${c.house}'s cat in its gateway`);
    assert.ok(Math.abs(Math.hypot(...c.face) - 1) < 1e-6);
  }
  for (const coat of ['black', 'ginger', 'grey', 'tuxedo']) assert.ok(CATS.some((c) => c.coat === coat), `no ${coat} cat`);
  for (const pose of ['sit', 'loaf', 'stretch']) assert.ok(CATS.some((c) => c.pose === pose), `no cat ${pose}`);
  assert.ok(WALL_TOP > 1 && WALL_TOP < 1.1);
});

test("lamps on the back walls' ends, their heads over the alley, off the gates", () => {
  assert.ok(ALLEY_LAMPS.length >= STRIPS.length / 6, `${ALLEY_LAMPS.length} lamps`);
  for (const l of ALLEY_LAMPS) {
    const g = G.get(l.house)!;
    assert.ok(dist(l.at, g.back[0]) < 1e-6 || dist(l.at, g.back[1]) < 1e-6, `${l.house}'s lamp off its wall's end`);
    const head: Pt = [l.at[0] + l.out[0] * ALLEY.lampOut, l.at[1] + l.out[1] * ALLEY.lampOut];
    assert.ok(onAlley(head), `${l.house}'s lamp's head off the alley`);
    const gate = DRESS_OF.get(l.house)!.gate;
    if (gate) assert.ok(segDist(l.at, gate[0], gate[1]) > 0.05, `${l.house}'s lamp in its gateway`);
  }
});

test("a bollard at each alley's open end, on the alley, room to pass either side", () => {
  assert.ok(ALLEY_BOLLARDS.length >= 15, `${ALLEY_BOLLARDS.length} bollards`);
  for (const { house, at } of ALLEY_BOLLARDS) {
    const s = S.get(house)!;
    assert.ok(inside(s.poly, at), `${house}'s bollard off its alley`);
    // (from the back wall and from the alley's far side: a walk's width each way)
    const room = Math.min(segDist(at, s.poly[0], s.poly[1]), segDist(at, s.poly[3], s.poly[2])) - ALLEY.bollard.r;
    assert.ok(room > 0.55, `${house}'s bollard leaves ${room.toFixed(2)}`);
  }
});

test('nothing out there blocks a way: the alleys, ginnels and footpaths open, the doors and spawns clear', () => {
  assert.equal(ALLEY_SOLIDS.length, BINS_OUT.length + ALLEY_BOLLARDS.length);
  const R = 0.18;
  // (down each alley a walk's line, past the bins and either side of a bollard)
  for (const s of STRIPS) {
    const [a0, a1] = [s.poly[0], s.poly[1]];
    for (const off of [1.2]) {
      const [p, q]: Pt[] = [a0, a1].map((v): Pt => [v[0] + s.out[0] * off, v[1] + s.out[1] * off]);
      const L = dist(p, q);
      for (let k = 1; k < 10; k++) {
        const x = lerp(p, q, k / 10);
        if (Math.min(dist(x, p), dist(x, q)) < Math.min(0.5, L / 4)) continue;
        assert.ok(!hitsBox(ALLEY_SOLIDS, x, R) && !hitsBox(YARD_SOLIDS, x, 0.1), `${s.house}'s alley blocked at ${x}`);
      }
    }
  }
  for (const g of GINNELS) {
    const L = TERRACE.yard + TERRACE.depth + TERRACE.rear + TERRACE.alley;
    const end: Pt = [g.at[0] - g.face[0] * (L - TERRACE.yard - 0.5), g.at[1] - g.face[1] * (L - TERRACE.yard - 0.5)];
    for (let k = 0; k <= 10; k++) assert.ok(!hitsBox(ALLEY_SOLIDS, lerp(g.at, end, k / 10), 0.1), 'a ginnel blocked');
  }
  for (const f of FOOTPATHS) for (let i = 1; i < f.pts.length; i++) for (let k = 0; k <= 10; k++) assert.ok(!hitsBox(ALLEY_SOLIDS, lerp(f.pts[i - 1], f.pts[i], k / 10), PATH_HALF * 0.5), `${f.id} blocked`);
  for (const d of DOORS) assert.ok(!hitsBox(ALLEY_SOLIDS, [d.x, d.z], R), `the door ${d.id} blocked`);
  for (const [id, sp] of Object.entries(ENDS_SPAWNS)) assert.ok(!hitsBox(ALLEY_SOLIDS, [sp.x, sp.z], R), `the ${id} spawn blocked`);
});

test("every house's piece of the alley draws, near and far, on phones too", async () => {
  const THREE = await import('three');
  const { Batch } = await import('../src/scripts/city3d/kit');
  const { drawAlley } = await import('../src/scripts/city3d/alley3d');
  for (const low of [false, true]) {
    let meshes = 0;
    for (const h of HOUSES) {
      const b = new Batch();
      drawAlley(b, h.id, low);
      const g = new THREE.Group();
      b.build(g);
      g.traverse((o) => void ((o as InstanceType<typeof THREE.Mesh>).isMesh && meshes++));
    }
    assert.ok(meshes > STRIPS.length, `${meshes} meshes (${low ? 'phone' : 'desktop'})`);
  }
});

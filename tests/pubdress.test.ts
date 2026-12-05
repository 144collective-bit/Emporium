// The Brook & Lantern dressed (pubdress.ts; docs/pub-plan.md, the owner's ask, 2026-12-05): its beer garden on the open
// ground beside and behind it (off every street, footpath, shop and home), walled all round but for its two gates, the
// passage through it from the High Road to Yew Walk clear, every table and door reached, the festoons over head height;
// its front's windows and door inside its walls, its door's prompt open.
import '../src/scripts/city3d/golfbake';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACK_DOOR, BARRELS, FESTOONS, PIERS, POSTS, PUB, PUB_FRONT, PUB_SOLIDS, SIDE_DOOR, TABLES, YARD, YARD_RING, along, bulbs, pubAt, tableSize, yardWalls } from '../src/scripts/city3d/pubdress';
import { STREET, STREET_SOLIDS, local } from '../src/scripts/city3d/highroaddress';
import { SHOPS, SHOP_SOLIDS, doorOf, shopFoot } from '../src/scripts/city3d/highroad';
import { HOMES } from '../src/scripts/city3d/villageplots';
import { ENDS_SPAWNS } from '../src/scripts/city3d/endsplaces';
import { FOOTPATHS, PATH_HALF, SOUTH_STREETS, type Pt } from '../src/scripts/city3d/south';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';

const R = 0.18;
const ALL = [...PUB_SOLIDS, ...STREET_SOLIDS, ...SHOP_SOLIDS];
const near = (p: Pt, pad: number) => ALL.filter((b) => p[0] > b[0] - pad && p[0] < b[2] + pad && p[1] > b[1] - pad && p[1] < b[3] + pad);
const hits = (p: Pt, r = R, list = ALL) => list.some((b) => p[0] > b[0] - r && p[0] < b[2] + r && p[1] > b[1] - r && p[1] < b[3] + r);
const W = PUB.w / 2;
const D = PUB.d;

test('the yard on open ground: off every street (and its sidewalk), footpath, shop and home', () => {
  const pts: Pt[] = [];
  for (let x = YARD.west; x <= YARD.side + 1e-9; x += 0.25) for (let v = YARD.back; v <= YARD.front + 1e-9; v += 0.25) if (x > W || v < -D) pts.push(pubAt(x, v));
  for (const p of pts) {
    for (const s of SOUTH_STREETS) assert.ok(distTo(s.pts, p) > s.half + 0.9, `the yard on ${s.id} at ${local(PUB, p)}`);
    for (const f of FOOTPATHS) assert.ok(distTo(f.pts, p) > PATH_HALF, `the yard on the footpath ${f.id}`);
    for (const s of SHOPS) assert.ok(!inside(shopFoot(s), p), `the yard in ${s.id} at ${local(PUB, p)}`);
    for (const h of HOMES) assert.ok(!inside(h.foot, p), `the yard in ${h.id}`);
  }
  // (its outline meets the pub's side and back)
  assert.equal(YARD_RING[0][0], W);
  assert.equal(YARD_RING[YARD_RING.length - 1][1], -D);
});

test('the passage from the High Road to Yew Walk clear, straight through both gates', () => {
  // (from the High Road's sidewalk to Yew Walk's, along the passage's line)
  const [a, c] = [pubAt(YARD.passage, 0.6), pubAt(YARD.passage, YARD.back - 0.6)];
  const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.05);
  for (let i = 0; i <= n; i++) {
    const p: Pt = [a[0] + ((c[0] - a[0]) * i) / n, a[1] + ((c[1] - a[1]) * i) / n];
    assert.ok(!hits(p), `the passage shut at ${local(PUB, p)}`);
  }
  // (Yew Walk is there, past the back gate)
  const yew = SOUTH_STREETS.find((s) => s.id === 'south-yew')!;
  assert.ok(distTo(yew.pts, c) < yew.half + 1.5, 'the back gate opens on to Yew Walk');
});

// (the yard's cells walked from the front gate: what's reached)
function walk(): { reached: (x: number, v: number) => boolean; out: Pt[] } {
  const step = 0.1;
  const [x0, x1, v0, v1] = [YARD.west - 1, YARD.side + 1, YARD.back - 1, YARD.front + 1];
  const nx = Math.round((x1 - x0) / step);
  const nv = Math.round((v1 - v0) / step);
  const seen = new Uint8Array((nx + 1) * (nv + 1));
  const idx = (i: number, j: number) => i * (nv + 1) + j;
  const box = near(pubAt((x0 + x1) / 2, (v0 + v1) / 2), 20);
  const free = (i: number, j: number) => !hits(pubAt(x0 + i * step, v0 + j * step), R, box) && !(x0 + i * step < W - 0.05 && v0 + j * step > -D + 0.05);
  const start: [number, number] = [Math.round((YARD.passage - x0) / step), Math.round((YARD.front - 0.3 - v0) / step)];
  const q: [number, number][] = [start];
  seen[idx(...start)] = 1;
  const out: Pt[] = [];
  const inYard = (x: number, v: number) => x > YARD.west && x < YARD.side && v > YARD.back && v < YARD.front;
  while (q.length) {
    const [i, j] = q.pop()!;
    const [x, v] = [x0 + i * step, v0 + j * step];
    // (out of the yard: through a gate only; and no further, the walk is of the yard)
    if (!inYard(x, v)) {
      out.push([x, v]);
      continue;
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [a, c] = [i + di, j + dj];
      if (a < 0 || c < 0 || a > nx || c > nv || seen[idx(a, c)] || !free(a, c)) continue;
      seen[idx(a, c)] = 1;
      q.push([a, c]);
    }
  }
  return { reached: (x, v) => !!seen[idx(Math.round((x - x0) / step), Math.round((v - v0) / step))], out };
}

test('walled all round but for its two gates; every table, the side door and the back door reached', () => {
  const { reached, out } = walk();
  for (const [x, v] of out) {
    const gate = [YARD.front, YARD.back].some((g) => Math.abs(x - YARD.passage) < YARD.gate && Math.abs(v - g) < 0.5);
    assert.ok(gate, `out of the yard at ${x.toFixed(2)}, ${v.toFixed(2)}, not by a gate`);
  }
  for (const t of TABLES) {
    const [a, o] = tableSize(t);
    // (beside it, along one of its long sides or at an end: somewhere a Degen sits down)
    const spots: Pt[] = t.run === 'x' ? [[t.x, t.v + o / 2 + 0.35], [t.x, t.v - o / 2 - 0.35]] : [[t.x - a / 2 - 0.35, t.v], [t.x + a / 2 + 0.35, t.v]];
    assert.ok(spots.some(([x, v]) => reached(x, v)), `the table at ${t.x}, ${t.v} out of reach`);
  }
  assert.ok(reached(W + 0.4, SIDE_DOOR.v), 'the side door out of reach');
  assert.ok(reached(BACK_DOOR.x, -D - 0.4), 'the back door out of reach');
  // (the walls' runs closed: no gap a Degen gets through)
  for (const [a, c] of yardWalls()) {
    const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.05);
    for (let i = 0; i <= n; i++) {
      const [x, v] = [a[0] + ((c[0] - a[0]) * i) / n, a[1] + ((c[1] - a[1]) * i) / n];
      assert.ok(hits(pubAt(x, v), 0.03), `a gap in the wall at ${x.toFixed(2)}, ${v.toFixed(2)}`);
    }
  }
  assert.equal(PIERS.length, 4);
});

test('the festoons over head height, strung inside the yard; the posts and barrels in it', () => {
  for (const r of FESTOONS) {
    for (let t = 0; t <= 1; t += 0.02) assert.ok(along(r, t)[2] > 1.15, 'a festoon too low');
    for (const [x, v] of bulbs(r)) assert.ok(x >= YARD.west && x <= YARD.side && v >= YARD.back && v <= YARD.front && (x >= W || v <= -D), `a bulb out of the yard at ${x}, ${v}`);
  }
  for (const [x, v] of [...POSTS, ...BARRELS]) assert.ok(x > YARD.west && x < YARD.side && v > YARD.back && v < YARD.front && (x > W || v < -D), `${x}, ${v} out of the yard`);
});

test("the front's windows and door inside its walls, apart; its door's prompt and the bench clear", () => {
  const F = PUB_FRONT;
  const spans = [...F.windows.map((x) => [x - F.winW / 2, x + F.winW / 2]), [F.door - F.doorHalf, F.door + F.doorHalf]].sort((a, b) => a[0] - b[0]);
  assert.ok(spans[0][0] > -W + 0.2 && spans[spans.length - 1][1] < W - 0.2, 'an opening past its pilasters');
  for (let i = 1; i < spans.length; i++) assert.ok(spans[i][0] - spans[i - 1][1] > 0.3, 'two openings too close');
  assert.equal(F.inside.length, F.windows.length);
  assert.ok(F.fanTop < 1.1, 'the fanlight into the fascia');
  // (the door's prompt and the place's spawn open; the bench out on the sidewalk)
  const prompts: Pt[] = [doorOf(PUB), [ENDS_SPAWNS.brook.x, ENDS_SPAWNS.brook.z]];
  for (const p of prompts) assert.ok(!hits(p, 0.3), `the pub's door blocked at ${p}`);
  assert.ok(STREET.some((t) => t.shop === 'brook' && t.kind === 'bench'), 'no bench');
});

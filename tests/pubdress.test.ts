// The Brook & Lantern dressed (pubdress.ts; docs/pub-plan.md, the owner's ask, 2026-12-05): its beer garden on the open
// ground beside and behind it (off every street, footpath, shop and home, the terraces' houses, plots and alleys),
// walled all round but for its three gates, the passage from the High Road out to Bell Street clear, the garden's gate
// on Yew Walk, every table and door reached, the festoons over head height; its front's windows and door inside its
// walls, its door's prompt open.
import '../src/scripts/city3d/golfbake';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACK_DOOR, BARRELS, BIN, FESTOONS, GATES, PIERS, PLANTERS, POSTS, PUB, PUB_FRONT, PUB_SOLIDS, SIDE_DOOR, TABLES, YARD, YARD_RINGS, along, bulbs, inYard, pubAt, tableSize, yardWalls } from '../src/scripts/city3d/pubdress';
import { ALLEYS, HOUSES, TERRACE_GROUND_SOLIDS, TERRACE_SOLIDS, houseFoot, plotOf } from '../src/scripts/city3d/southterraces';
import { YARD_SOLIDS } from '../src/scripts/city3d/terracedress';
import { STREET, STREET_SOLIDS, local } from '../src/scripts/city3d/highroaddress';
import { SHOPS, SHOP_SOLIDS, doorOf, shopFoot } from '../src/scripts/city3d/highroad';
import { HOMES } from '../src/scripts/city3d/villageplots';
import { ENDS_SPAWNS } from '../src/scripts/city3d/endsplaces';
import { FOOTPATHS, PATH_HALF, SOUTH_STREETS, type Pt } from '../src/scripts/city3d/south';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';

const R = 0.18;
const ALL = [...PUB_SOLIDS, ...STREET_SOLIDS, ...SHOP_SOLIDS, ...TERRACE_SOLIDS, ...TERRACE_GROUND_SOLIDS, ...YARD_SOLIDS];
const near = (p: Pt, pad: number) => ALL.filter((b) => p[0] > b[0] - pad && p[0] < b[2] + pad && p[1] > b[1] - pad && p[1] < b[3] + pad);
const hits = (p: Pt, r = R, list = ALL) => list.some((b) => p[0] > b[0] - r && p[0] < b[2] + r && p[1] > b[1] - r && p[1] < b[3] + r);
const W = PUB.w / 2;
const D = PUB.d;

test("the yard on open ground: off every street (and its sidewalk), footpath, shop, home and the terraces' plots", () => {
  const pts: Pt[] = [];
  for (let x = YARD.west - 0.27; x <= YARD.side + 0.3; x += 0.2) for (let v = YARD.back - 0.27; v <= YARD.front + 0.3; v += 0.2) if (inYard(x, v)) pts.push(pubAt(x, v));
  assert.ok(pts.length > 1500);
  for (const p of pts) {
    for (const s of SOUTH_STREETS) assert.ok(distTo(s.pts, p) > s.half + 0.9, `the yard on ${s.id} at ${local(PUB, p)}`);
    for (const f of FOOTPATHS) assert.ok(distTo(f.pts, p) > PATH_HALF, `the yard on the footpath ${f.id}`);
    for (const s of SHOPS) assert.ok(!inside(shopFoot(s), p), `the yard in ${s.id} at ${local(PUB, p)}`);
    for (const h of HOMES) assert.ok(!inside(h.foot, p), `the yard in ${h.id}`);
    for (const h of HOUSES) assert.ok(!inside(houseFoot(h), p) && !inside(plotOf(h), p), `the yard in ${h.id}'s plot at ${local(PUB, p)}`);
    for (const a of ALLEYS) assert.ok(!inside(a.poly, p), `the yard in ${a.house}'s alley at ${local(PUB, p)}`);
  }
  // (its walls too, and its things: off the terraces' plots and alleys)
  const things: Pt[] = [...yardWalls().flat(), ...PIERS, ...POSTS, ...PLANTERS, BIN];
  for (const [x, v] of things) {
    const p = pubAt(x, v);
    for (const h of HOUSES) assert.ok(!inside(plotOf(h), p), `${x}, ${v} in ${h.id}'s plot`);
    for (const a of ALLEYS) assert.ok(!inside(a.poly, p), `${x}, ${v} in ${a.house}'s alley`);
  }
  // (its outlines meet the pub's side and back)
  assert.equal(YARD_RINGS[0][0][0], W);
  assert.equal(YARD_RINGS[1][0][1], -D);
});

test('the passage from the High Road down the side and out to Bell Street clear; the garden\'s gate on Yew Walk', () => {
  const line = (a: Pt, c: Pt) => {
    const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.05);
    for (let i = 0; i <= n; i++) {
      const p: Pt = [a[0] + ((c[0] - a[0]) * i) / n, a[1] + ((c[1] - a[1]) * i) / n];
      assert.ok(!hits(p), `the way shut at ${local(PUB, p)}`);
    }
  };
  line(pubAt(YARD.passage, 0.6), pubAt(YARD.passage, YARD.bellGate));
  line(pubAt(YARD.passage, YARD.bellGate), pubAt(YARD.side + 0.6, YARD.bellGate));
  line(pubAt(YARD.backGate, YARD.back - 0.6), pubAt(YARD.backGate, YARD.terrace[1]));
  // (Bell Street past its gate, Yew Walk past the garden's)
  const street = (id: string) => SOUTH_STREETS.find((s) => s.id === id)!;
  const bell = street('south-bell');
  const yew = street('south-yew');
  assert.ok(distTo(bell.pts, pubAt(YARD.side + 0.6, YARD.bellGate)) < bell.half + 1.5, 'the side gate opens on to Bell Street');
  assert.ok(distTo(yew.pts, pubAt(YARD.backGate, YARD.back - 0.6)) < yew.half + 1.5, 'the back gate opens on to Yew Walk');
  // (the terrace's back alley, whose head is at the pub's back, through the garden's side gate: not a dead end)
  assert.ok(ALLEYS.some((a) => inside(a.poly, pubAt(YARD.east + 0.5, YARD.alleyGate))), 'the side gate opens on to the alley');
  line(pubAt(YARD.east + 0.5, YARD.alleyGate), pubAt(YARD.east - 1.2, YARD.alleyGate));
});

// (the yard's cells walked from a gate: what's reached)
function walk(from: Pt): { reached: (x: number, v: number) => boolean; out: Pt[] } {
  const step = 0.1;
  const [x0, x1, v0, v1] = [YARD.west - 1, YARD.side + 1, YARD.back - 1, YARD.front + 1];
  const nx = Math.round((x1 - x0) / step);
  const nv = Math.round((v1 - v0) / step);
  const seen = new Uint8Array((nx + 1) * (nv + 1));
  const idx = (i: number, j: number) => i * (nv + 1) + j;
  const box = near(pubAt((x0 + x1) / 2, (v0 + v1) / 2), 20);
  const free = (i: number, j: number) => !hits(pubAt(x0 + i * step, v0 + j * step), R, box) && !(Math.abs(x0 + i * step) < W - 0.05 && v0 + j * step > -D + 0.05 && v0 + j * step < 0);
  const start: [number, number] = [Math.round((from[0] - x0) / step), Math.round((from[1] - v0) / step)];
  const q: [number, number][] = [start];
  seen[idx(...start)] = 1;
  const out: Pt[] = [];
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

test('walled all round but for its gates; every table, the side door and the back door reached', () => {
  const side = walk([YARD.passage, YARD.front - 0.3]);
  const garden = walk([YARD.backGate, YARD.back + 0.3]);
  for (const [x, v] of [...side.out, ...garden.out]) {
    const gate = GATES.some((g) => (g.run === 'x' ? Math.abs(x - g.x) < YARD.gate && Math.abs(v - g.v) < 0.5 : Math.abs(v - g.v) < YARD.gate && Math.abs(x - g.x) < 0.5));
    // (or into the pub by its side or back door, open since docs/pub-inside-plan.md: tests/pubroom.test.ts walks the room)
    const door = (Math.abs(v - SIDE_DOOR.v) < SIDE_DOOR.half && Math.abs(x - W) < 0.5) || (Math.abs(x - BACK_DOOR.x) < BACK_DOOR.half && Math.abs(v + D) < 0.5);
    assert.ok(gate || door, `out of the yard at ${x.toFixed(2)}, ${v.toFixed(2)}, not by a gate`);
  }
  const reached = (x: number, v: number) => side.reached(x, v) || garden.reached(x, v);
  // (the garden walked from Yew Walk's gate out to the alley's)
  assert.ok(garden.out.some(([x, v]) => x > YARD.east && Math.abs(v - YARD.alleyGate) < YARD.gate), "the alley's gate out of reach");
  for (const t of TABLES) {
    const [a, o] = tableSize(t);
    // (beside it, along one of its long sides or at an end: somewhere a Degen sits down)
    const spots: Pt[] = t.run === 'x' ? [[t.x, t.v + o / 2 + 0.35], [t.x, t.v - o / 2 - 0.35]] : [[t.x - a / 2 - 0.35, t.v], [t.x + a / 2 + 0.35, t.v]];
    assert.ok(spots.some(([x, v]) => reached(x, v)), `the table at ${t.x}, ${t.v} out of reach`);
  }
  assert.ok(side.reached(W + 0.4, SIDE_DOOR.v), 'the side door out of reach');
  assert.ok(garden.reached(BACK_DOOR.x, -D - 0.4), 'the back door out of reach');
  // (the walls' runs closed: no gap a Degen gets through)
  for (const [a, c] of yardWalls()) {
    const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.05);
    for (let i = 0; i <= n; i++) {
      const [x, v] = [a[0] + ((c[0] - a[0]) * i) / n, a[1] + ((c[1] - a[1]) * i) / n];
      assert.ok(hits(pubAt(x, v), 0.03), `a gap in the wall at ${x.toFixed(2)}, ${v.toFixed(2)}`);
    }
  }
  assert.equal(PIERS.length, GATES.length * 2);
});

test('the festoons over head height, strung inside the yard; the posts and barrels in it', () => {
  for (const r of FESTOONS) {
    for (let t = 0; t <= 1; t += 0.02) assert.ok(along(r, t)[2] > 1.15, 'a festoon too low');
    for (const [x, v] of bulbs(r)) assert.ok(inYard(x, v), `a bulb out of the yard at ${x}, ${v}`);
  }
  for (const [x, v] of [...POSTS, ...BARRELS, ...PLANTERS, BIN]) assert.ok(inYard(x, v), `${x}, ${v} out of the yard`);
});

test("the front's windows and door inside its walls, apart; its door's prompt and the bench clear", () => {
  const F = PUB_FRONT;
  const spans = [...F.windows.map((x) => [x - F.winW / 2, x + F.winW / 2]), [F.door - F.doorHalf, F.door + F.doorHalf]].sort((a, b) => a[0] - b[0]);
  assert.ok(spans[0][0] > -W + 0.2 && spans[spans.length - 1][1] < W - 0.2, 'an opening past its pilasters');
  for (let i = 1; i < spans.length; i++) assert.ok(spans[i][0] - spans[i - 1][1] > 0.3, 'two openings too close');
  assert.ok(F.fanTop < 1.1, 'the fanlight into the fascia');
  // (the door's prompt and the place's spawn open; the bench out on the sidewalk)
  const prompts: Pt[] = [doorOf(PUB), [ENDS_SPAWNS.brook.x, ENDS_SPAWNS.brook.z]];
  for (const p of prompts) assert.ok(!hits(p, 0.3), `the pub's door blocked at ${p}`);
  assert.ok(STREET.some((t) => t.shop === 'brook' && t.kind === 'bench'), 'no bench');
});

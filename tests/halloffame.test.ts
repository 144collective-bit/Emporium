// The daily challenge board and the hall of fame (docs/emporium-plan.md Phase 7)
import { miniFeet } from '../src/scripts/city3d/minigolf';
import { GAME_FLOORS } from '../src/scripts/city3d/gamefloors';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CX_DOORWAYS, CX_FLIGHTS, cxFloor, cxFloorAt, cxWall, toLocal, toWorld } from '../src/scripts/city3d/complexinside';
import { cxPlaces, liftDoors } from '../src/scripts/city3d/complexlifts';
import { MAIN_PODIUM, TOWERS, doorwayRect } from '../src/scripts/city3d/complex';
import { hallBlocks } from '../src/scripts/city3d/arcadehall';
import { ALL_GAMES, TIERS, dailyFor } from '../src/scripts/city3d/arcade';
import { emptyArcade } from '../src/scripts/city3d/tycoon';
import {
  DAILY_BOARD,
  FAME_BOARDS,
  FAME_CASES,
  FAME_FLOORS,
  dailyBoard,
  dailyFoot,
  aroundTheGlass,
  FAME_BOARD,
  fameFeet,
  fameKey,
  fameTable,
  starOf,
} from '../src/scripts/city3d/halloffame';

const main = TOWERS.find((t) => t.id === 'main')!;
type Rect = [number, number, number, number];
const overlap = (a: Rect, b: Rect, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;

test('a board a game on floor 14, a case a game on 15: every game once', () => {
  assert.deepEqual(FAME_BOARDS.map((b) => b.id), ALL_GAMES.map((g) => g.id));
  assert.deepEqual(FAME_CASES.map((b) => b.id), ALL_GAMES.map((g) => g.id));
  assert.equal(cxFloor(`main:t${FAME_FLOORS.boards + 1}`).zone, cxFloor(`main:t${FAME_FLOORS.cases + 1}`).zone, 'one zone, the stairs between');
});

test('the boards and cases: on the plate, clear of the core, the lift doors and the stairs; walked up to; they stop you', () => {
  for (const ft of fameFeet()) {
    const f = cxFloor(`main:t${ft.floor + 1}`);
    const [x0, z0, x1, z1] = ft.b;
    const lim = main.half - 0.3;
    assert.ok(Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) <= lim, `${f.id} on the plate`);
    // (each corner and the middle, in the world)
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [(x0 + x1) / 2, (z0 + z1) / 2]].map(([lx, lz]) => toWorld(main.cx, main.cz, f.turn, lx, lz));
    for (const [x, z] of pts) assert.ok(Math.hypot(x - f.core.cx, z - f.core.cz) > f.core.r + 0.5, `${f.id} clear of the core`);
    for (const d of liftDoors(f)) for (const [x, z] of pts) assert.ok(Math.hypot(x - d.x, z - d.z) > 0.7, `${f.id} clear of a lift door`);
    for (const fl of CX_FLIGHTS.filter((q) => q.lower === f.id || q.upper === f.id))
      for (const [x, z] of pts) {
        const [lx, lz] = toLocal(fl.cx, fl.cz, fl.th, x, z);
        assert.ok(!(lx > fl.b[0] - 0.4 && lx < fl.b[1] + 0.4 && lz > fl.b[2] - 0.4 && lz < fl.b[3] + 0.4), `${f.id} clear of the stairs`);
      }
    // (it stops you on its floor, not on the floor under it)
    const [mx, mz] = pts[4];
    assert.ok(cxWall(mx, mz, f.y + 0.1, 0.25), `${f.id} stops you`);
    // (the floor under, where nothing of its own stands there: mini golf's course is under the boards, Phase 11)
    const under = miniFeet().some((q) => q.floor === ft.floor - 1 && toLocal(main.cx, main.cz, cxFloor(`main:t${ft.floor}`).turn, mx, mz).every((v, n) => v >= q.b[n] - 0.3 && v <= q.b[n + 2] + 0.3));
    if (!under) assert.ok(!cxWall(mx, mz, cxFloor(`main:t${ft.floor}`).y + 0.1, 0.25), 'not the floor under');
  }
  // (you can stand in front of each: a board's face, a case's front toward the core)
  for (const [list, floor, out] of [[FAME_BOARDS, FAME_FLOORS.boards, 0.55], [FAME_CASES, FAME_FLOORS.cases, 0.6]] as const) {
    const f = cxFloor(`main:t${floor + 1}`);
    for (const s of list) {
      const [x, z] = toWorld(main.cx, main.cz, f.turn, s.lx + Math.sin(s.ry) * out, s.lz + Math.cos(s.ry) * out);
      assert.ok(!cxWall(x, z, f.y + 0.1, 0.2), `in front of ${s.id} on ${f.id}`);
      assert.ok(Math.abs((cxFloorAt(x, z, f.y + 0.1) ?? -1) - f.y) < 1e-6, `${s.id}: floor in front`);
    }
  }
});

test('the hall of fame\'s floors have no coming-soon spot; their neighbours keep theirs', () => {
  for (const i of [FAME_FLOORS.boards, FAME_FLOORS.cases]) {
    const f = cxFloor(`main:t${i + 1}`);
    assert.equal(f.spot, null);
    assert.ok(!cxPlaces(f.y + 0.1).some((p) => p.id.startsWith('cx-soon:main:t')));
  }
  // (under them T13 is mini golf's, Phase 11: a game floor, no spot; over them T16 keeps its)
  assert.ok(cxFloor('main:t13').spot === null && GAME_FLOORS.main.includes(12) && cxFloor('main:t16').spot);
});

test('the daily board: inside the grand front, clear of its doors\' ways in and of the hall\'s things; it stops you', () => {
  const foot = dailyFoot();
  const [x0, z0, x1, z1] = MAIN_PODIUM;
  assert.ok(foot[0] > x0 + 0.5 && foot[2] < x1 - 0.5 && foot[1] > z0 && foot[3] < z1 - 0.6);
  for (const d of CX_DOORWAYS.filter((q) => q.face === 's')) {
    const r = doorwayRect(d);
    assert.ok(!overlap(foot, [r[0], r[1] - 2.5, r[2], r[3]], 0.15), 'clear of a door\'s way in');
  }
  for (const b of hallBlocks()) if (b.floor === 'main:p1') assert.ok(!overlap(foot, b.rect, 0.4));
  assert.ok(cxWall(DAILY_BOARD.x, DAILY_BOARD.z, cxFloor('main:p1').y + 0.1, 0.25));
  // (in front of it, standing room)
  assert.ok(!cxWall(DAILY_BOARD.x + Math.sin(DAILY_BOARD.ry) * 0.8, DAILY_BOARD.z + Math.cos(DAILY_BOARD.ry) * 0.8, cxFloor('main:p1').y + 0.1, 0.2));
});

test('a board\'s table: names and bars, best first, yours always on it', () => {
  for (const g of ALL_GAMES) {
    const none = fameTable(g.id, 0);
    assert.equal(none.length, 7);
    assert.ok(none.some((r) => r.you), 'yours shows with nothing yet');
    assert.equal(none[0].bar, 1);
    for (let k = 1; k < none.length - 1; k++) assert.ok(none[k].bar <= none[k - 1].bar);
    for (const r of none) assert.ok(r.bar >= 0 && r.bar <= 1);
    const top = fameTable(g.id, g.id === 'claw' ? 9 : TIERS[g.id as keyof typeof TIERS][2] * 2);
    assert.ok(top[0].you && top[0].bar === 1, `${g.id}: a great best tops it`);
    // (gold alone isn't the top: the best rival's over it)
    if (g.id !== 'claw') assert.ok(!fameTable(g.id, TIERS[g.id as keyof typeof TIERS][2])[0].you);
  }
});

test('the stars and the daily board, from the save; the key changes with what they show', () => {
  const a = emptyArcade();
  assert.equal(starOf(a, 'breaker'), 0);
  a.best.breaker = TIERS.breaker[1];
  assert.equal(starOf(a, 'breaker'), 2);
  a.plushies[0] = 3;
  assert.equal(starOf(a, 'claw'), 1);
  const day = '2026-12-02';
  const dc = dailyFor(day);
  const k0 = fameKey(a, day);
  assert.deepEqual(dailyBoard(a, day), { id: dc.id, bar: 0, done: false });
  a.daily = { day, id: dc.id, best: Math.ceil(dc.target / 2), done: false };
  assert.ok(Math.abs(dailyBoard(a, day).bar - Math.ceil(dc.target / 2) / dc.target) < 1e-9);
  assert.notEqual(fameKey(a, day), k0);
  a.daily = { day, id: dc.id, best: dc.target * 3, done: true };
  assert.deepEqual(dailyBoard(a, day), { id: dc.id, bar: 1, done: true });
  // (yesterday's best doesn't count today)
  assert.equal(dailyBoard(a, '2026-12-03').bar, 0);
  const k1 = fameKey(a, day);
  a.best.dash = 5000;
  assert.notEqual(fameKey(a, day), k1);
});

test('the hall grows with the games: laid out by count round the glass, still apart at 32 (the run\'s end, Phase 15)', () => {
  for (const n of [ALL_GAMES.length, 32]) {
    for (const [out, along, gap] of [[5.75, 5.0, 1.2], [4.85, 4.4, 1.05]] as const) {
      const p = aroundTheGlass(n, out, along);
      assert.equal(p.length, n);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(p[i].lx - p[j].lx, p[i].lz - p[j].lz) >= gap, `${n}: ${i} and ${j} apart`);
    }
  }
  assert.ok(FAME_BOARD.w >= 0.9 && FAME_BOARD.w <= 1.6);
});

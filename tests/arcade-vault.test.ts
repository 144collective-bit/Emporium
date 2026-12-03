/*
 * Vault Run, a retro cabinet (arcade-vault.ts): the field and the contract, the same seed and keys give the same run,
 * the courier goes tile to tile (through doorways, never walls; a held arrow keeps going, a turn waits for its tile,
 * back the way it came at once), every coin of every vault can be reached from the door, the bots keep to routes on
 * the floor away from the door, a catch costs a life and resets the bots, a vault cleared pays its bonus and lays a
 * harder one, a simple player passes the mark, a still one keeps nothing, and the drawing is in whole pixels.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, arcadeRng, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  CAUGHT_T,
  CLEAR_T,
  COIN_POINTS,
  COLS,
  DOOR_CLEAR,
  DX,
  DY,
  FIXTURE,
  H,
  HALL,
  LIVES,
  ROOM,
  ROWS,
  SPEED,
  VAULT_BONUS,
  W,
  WALL,
  botAt,
  botSpeed,
  botsFor,
  idx,
  layVault,
  reach,
  rules,
  tileAt,
  walkable,
  type State,
} from '../src/scripts/city3d/arcade-vault';
import { draw } from '../src/scripts/city3d/arcade-vault-view';

const MARK = cabinet('vault').mark;
const KEYS = ['up', 'right', 'down', 'left'] as const;
const keys = (k: Partial<ArcadeInput>): ArcadeInput => ({ ...NO_INPUT, ...k });
/** The state without its generator, to compare */
const snap = (s: State) => JSON.stringify(s);
const steps = (s: State, input: ArcadeInput, n: number) => {
  for (let i = 0; i < n; i++) rules.step(s, input, STEP);
};

/** A vault drawn by hand (`#` wall, `.` floor, `%` a fixture), no bots, no coins, the courier at (x, y) */
function lab(rows: string[], x: number, y: number): State {
  const s = rules.create(1);
  s.map = Array<number>(COLS * ROWS).fill(WALL);
  rows.forEach((r, j) => r.split('').forEach((ch, i) => (s.map[idx(i, j)] = ch === '.' ? HALL : ch === '%' ? FIXTURE : WALL)));
  s.coins = s.map.map(() => 0);
  s.left = 1;
  s.bots = [];
  s.x = s.tx = s.doorX = x;
  s.y = s.ty = s.doorY = y;
  return s;
}

/** A player pressing at random */
function masher(seed: number) {
  const r = arcadeRng(seed);
  let k: ArcadeInput = NO_INPUT;
  return (): ArcadeInput => (r() < 0.05 ? (k = keys({ [KEYS[Math.floor(r() * 4)]]: true })) : k);
}

/**
 * A simple player: breadth-first through the tiles and the next few moves (a move a tile, or a wait), never onto a
 * tile a bot will be on about then (`AHEAD` moves), to the soonest coin; none in reach, the soonest safe tile nearer one
 */
const AHEAD = 6;
function bot() {
  const N = COLS * ROWS;
  const T = 1 / SPEED;
  let planned = -1;
  let move: ArcadeInput = NO_INPUT;
  return (s: State): ArcadeInput => {
    if (s.phase !== 'play') return (planned = -1), NO_INPUT;
    const from = idx(s.tx, s.ty);
    // Once a tile: the plan's made as it heads for one, from that tile
    if (s.dir >= 0 && from === planned) return move;
    planned = s.dir >= 0 ? from : -1;
    const t0 = (Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y)) / SPEED;
    // The tiles each bot will be near, every half move
    const near: Uint8Array[] = [];
    for (let j = 0; j <= 2 * AHEAD + 2; j++) {
      const d = new Uint8Array(N);
      for (const b of s.bots) {
        const p = botAt(b, t0 + ((j - 1) * T) / 2);
        for (let y = Math.ceil(p.y - 0.85); y <= Math.floor(p.y + 0.85); y++) for (let x = Math.ceil(p.x - 0.85); x <= Math.floor(p.x + 0.85); x++) d[idx(x, y)] = 1;
      }
      near.push(d);
    }
    const bad = (t: number, k: number) => near[2 * k][t] || near[2 * k + 1][t] || near[2 * k + 2][t];
    // How far each tile is from a coin
    const far = new Int16Array(N).fill(999);
    const q: number[] = [];
    s.coins.forEach((c, t) => c && ((far[t] = 0), q.push(t)));
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      for (let d = 0; d < 4; d++) {
        const [nx, ny] = [(c % COLS) + DX[d], Math.floor(c / COLS) + DY[d]];
        if (walkable(tileAt(s, nx, ny)) && far[idx(nx, ny)] > far[c] + 1) (far[idx(nx, ny)] = far[c] + 1), q.push(idx(nx, ny));
      }
    }
    // Through the tiles and the moves (moving before waiting), each reached keeping its first move
    const first = new Int8Array(N * (AHEAD + 1)).fill(-2);
    let layer = [from];
    let best = -1;
    let bestFar = far[from];
    for (let k = 1; k <= AHEAD && layer.length && bestFar > 0; k++) {
      const next: number[] = [];
      for (const c of layer)
        for (const d of [0, 1, 2, 3, -1]) {
          const [nx, ny] = d < 0 ? [c % COLS, Math.floor(c / COLS)] : [(c % COLS) + DX[d], Math.floor(c / COLS) + DY[d]];
          const n = idx(nx, ny);
          if (!walkable(tileAt(s, nx, ny)) || first[k * N + n] !== -2 || bad(n, k)) continue;
          first[k * N + n] = k === 1 ? d : first[(k - 1) * N + c];
          next.push(n);
          if (far[n] < bestFar) (bestFar = far[n]), (best = first[k * N + n]);
        }
      layer = next;
    }
    // (back the way it came: it stops at the tile first)
    move = best >= 0 && !(s.dir >= 0 && best === (s.dir + 2) % 4) ? keys({ [KEYS[best]]: true }) : NO_INPUT;
    return move;
  };
}

/** Play a run: each step's checks, until it's over or `max` steps */
function play(seed: number, input: (s: State) => ArcadeInput, max: number, each?: (s: State) => void) {
  const s = rules.create(seed);
  for (let n = 0; n < max && !rules.over(s); n++) {
    rules.step(s, input(s), STEP);
    each?.(s);
  }
  return s;
}

test('the contract: its field, a start, not over, three lives, the first vault', () => {
  assert.equal(rules.w, W);
  assert.equal(rules.h, H);
  assert.ok(W >= 128 && W <= 160 && H >= 112 && H <= 144);
  const s = rules.create(42);
  assert.equal(rules.over(s), false);
  assert.equal(rules.score(s), 0);
  assert.equal(s.lives, LIVES);
  assert.equal(s.vault, 1);
  assert.equal(s.hud, 'Vault 1');
  assert.deepEqual(s.ev, []);
  assert.equal(s.x, s.doorX);
  assert.equal(s.y, s.doorY);
  assert.ok(s.left > 50);
});

test('the same seed and keys: the same run; another seed, another vault', () => {
  const a = play(7, masher(3), 3000);
  const b = play(7, masher(3), 3000);
  assert.equal(snap(a), snap(b));
  const c = play(8, masher(3), 3000);
  assert.notEqual(snap(a), snap(c));
  assert.notDeepEqual(rules.create(1).map, rules.create(2).map);
});

test('tile to tile: through a doorway, never into a wall, stopping square on a tile', () => {
  const rooms = ['#######', '#..#..#', '#.....#', '#..#..#', '#######'];
  // Along the row with the doorway: through it and on to the far wall, where it stops (a bump)
  const s = lab(rooms, 1, 2);
  let bumps = 0;
  for (let i = 0; i < 90; i++) {
    rules.step(s, keys({ right: true }), STEP);
    bumps += s.ev.filter((e) => e === 'hit').length;
    assert.ok(walkable(tileAt(s, Math.floor(s.x), Math.floor(s.y))) && walkable(tileAt(s, Math.ceil(s.x), s.y)));
  }
  assert.equal(s.x, 5);
  assert.equal(s.y, 2);
  assert.equal(s.dir, -1);
  assert.equal(bumps, 1, 'one bump at the wall, not one a step');
  // Along a row with a wall in the middle: stops before it
  const t = lab(rooms, 1, 1);
  steps(t, keys({ right: true }), 60);
  assert.equal(t.x, 2);
  // Pressed into a wall from standing: no move, a bump
  const u = lab(rooms, 1, 1);
  rules.step(u, keys({ up: true }), STEP);
  assert.equal(u.y, 1);
  assert.deepEqual(u.ev, ['hit']);
  // Moving smoothly: part way between tiles after a step
  const v = lab(rooms, 1, 2);
  rules.step(v, keys({ right: true }), STEP);
  assert.ok(v.x > 1 && v.x < 2);
  assert.ok(Math.abs(v.x - 1 - SPEED * STEP) < 1e-9);
});

test('a held arrow keeps going; let go, it stops on the next tile', () => {
  const hall = ['##########', '#........#', '##########'];
  const s = lab(hall, 1, 1);
  steps(s, keys({ right: true }), 30);
  assert.ok(s.x > 3, 'held: it keeps going');
  steps(s, NO_INPUT, 30);
  assert.equal(s.dir, -1);
  assert.equal(s.x, Math.round(s.x), 'square on a tile');
  assert.ok(s.x < 8);
});

test('a turn pressed early waits for the first tile it fits; back the way it came is at once', () => {
  const tee = ['#########', '#.......#', '#####.###', '#####.###', '#########'];
  const s = lab(tee, 1, 1);
  steps(s, keys({ right: true }), 6);
  // Down pressed (and let go) while there's wall below: it waits, then turns at the gap
  rules.step(s, keys({ right: true, down: true }), STEP);
  steps(s, keys({ right: true }), 3);
  assert.equal(s.queued, 2);
  steps(s, keys({ right: true }), 60);
  assert.equal(s.x, 5);
  assert.equal(s.y, 2, 'turned down at the gap (and stopped: nothing held that way)');
  // Back the way it came: turns round between tiles, there and then
  const t = lab(tee, 1, 1);
  steps(t, keys({ right: true }), 9);
  const x = t.x;
  assert.ok(x > 1.5 && x < 2);
  rules.step(t, keys({ left: true }), STEP);
  assert.equal(t.dir, 3);
  assert.ok(t.x < x);
  steps(t, keys({ left: true }), 30);
  assert.equal(t.x, 1);
});

test('every vault: every coin reachable from the door, the bots on routes of floor, none near the door', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const s = rules.create(seed);
    for (let n = 1; n <= 5; n++) {
      if (n > 1) layVault(s, n);
      const where = reach(s.map, s.doorX, s.doorY);
      let coins = 0;
      s.coins.forEach((c, t) => {
        if (!c) return;
        coins++;
        assert.ok(where.has(t), `seed ${seed} vault ${n}: a coin out of reach`);
        assert.ok(s.map[t] === ROOM || s.map[t] === HALL);
      });
      assert.equal(coins, s.left);
      assert.ok(coins > 60, `seed ${seed} vault ${n}: only ${coins} coins`);
      assert.equal(s.coins[idx(s.doorX, s.doorY)], 0);
      // The door's in the bottom wall, the vault walled all round
      assert.equal(s.doorY, ROWS - 1);
      for (let x = 0; x < COLS; x++) {
        assert.ok(!walkable(s.map[idx(x, 0)]));
        if (x !== s.doorX) assert.ok(!walkable(s.map[idx(x, ROWS - 1)]));
      }
      for (let y = 0; y < ROWS; y++) assert.ok(!walkable(s.map[idx(0, y)]) && !walkable(s.map[idx(COLS - 1, y)]));
      // The bots: how many, how fast, on their routes
      assert.equal(s.bots.length, botsFor(n));
      for (const b of s.bots) {
        assert.equal(b.speed, botSpeed(n));
        assert.ok(b.route.length >= 4);
        b.route.forEach((r, k) => {
          assert.ok(walkable(s.map[r]) && where.has(r));
          const far = Math.abs((r % COLS) - s.doorX) + Math.abs(Math.floor(r / COLS) - s.doorY);
          assert.ok(far > DOOR_CLEAR, `seed ${seed} vault ${n}: a route by the door`);
          const o = b.route[(k + 1) % b.route.length];
          if (k + 1 < b.route.length || b.loop) assert.equal(Math.abs((o % COLS) - (r % COLS)) + Math.abs(Math.floor(o / COLS) - Math.floor(r / COLS)), 1, 'a step a tile');
        });
        // Wherever it is along its route, it's on it
        for (let a = 0; a < 20; a += 0.37) {
          const p = botAt(b, a);
          assert.ok(b.route.includes(idx(Math.round(p.x), Math.round(p.y))));
        }
      }
    }
  }
});

test('the bots keep to their routes, back and forth or round, and never chase', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = rules.create(seed);
    const last = s.bots.map((b) => botAt(b));
    for (let n = 0; n < 60 * 20; n++) {
      rules.step(s, NO_INPUT, STEP);
      s.bots.forEach((b, i) => {
        const p = botAt(b);
        // On its route, going no faster than its speed
        assert.ok(b.route.includes(idx(Math.round(p.x), Math.round(p.y))));
        assert.ok(Math.abs(p.x - last[i].x) + Math.abs(p.y - last[i].y) <= b.speed * STEP + 1e-9);
        last[i] = p;
      });
    }
  }
  // The same moves whatever the courier does: their places from the time alone
  const a = rules.create(5);
  const b = rules.create(5);
  steps(a, NO_INPUT, 100);
  steps(b, keys({ up: true }), 100);
  if (b.phase === 'play' && b.lives === LIVES) assert.deepEqual(a.bots.map((o) => botAt(o)), b.bots.map((o) => botAt(o)));
});

test('caught: a life gone, a pause, the courier back at the door and the bots at their starts; none left, over', () => {
  const s = rules.create(3);
  steps(s, keys({ up: true }), 20);
  const b = s.bots[0];
  // A bot put right on the courier
  const p = botAt(b);
  s.x = s.tx = Math.round(p.x);
  s.y = s.ty = Math.round(p.y);
  s.dir = -1;
  rules.step(s, NO_INPUT, STEP);
  assert.equal(s.lives, LIVES - 1);
  assert.ok(s.ev.includes('lose'));
  assert.equal(s.phase, 'caught');
  steps(s, NO_INPUT, Math.ceil(CAUGHT_T / STEP) + 1);
  assert.equal(s.phase, 'play');
  assert.equal(s.x, s.doorX);
  assert.equal(s.y, s.doorY);
  for (const o of s.bots) assert.ok(Math.abs(o.p - o.p0) < 0.2);
  // Caught three times: over, and over stays over
  for (let k = 0; k < 2; k++) {
    const q = botAt(s.bots[0]);
    s.x = s.tx = Math.round(q.x);
    s.y = s.ty = Math.round(q.y);
    rules.step(s, NO_INPUT, STEP);
    steps(s, NO_INPUT, Math.ceil(CAUGHT_T / STEP) + 1);
  }
  assert.equal(s.lives, 0);
  assert.ok(rules.over(s));
  const score = rules.score(s);
  steps(s, keys({ left: true }), 60);
  assert.equal(rules.score(s), score);
});

test('a coin is worth its points; the last one clears the vault: the bonus, then a new vault, more bots and faster', () => {
  const s = rules.create(9);
  // Every coin taken but one, next to the door
  const above = idx(s.doorX, s.doorY - 1);
  s.coins = s.coins.map((c, t) => (t === above ? 1 : 0));
  s.left = 1;
  s.bots = [];
  steps(s, keys({ up: true }), 1);
  let n = 0;
  while (s.phase === 'play' && n++ < 30) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.phase, 'clear');
  assert.equal(rules.score(s), COIN_POINTS + VAULT_BONUS);
  steps(s, NO_INPUT, Math.ceil(CLEAR_T / STEP) + 1);
  assert.equal(s.vault, 2);
  assert.equal(s.hud, 'Vault 2');
  assert.equal(s.phase, 'play');
  assert.equal(s.x, s.doorX);
  assert.ok(s.left > 60);
  assert.equal(s.lives, LIVES);
  assert.ok(botsFor(2) > botsFor(1) && botSpeed(2) > botSpeed(1));
  assert.equal(s.bots.length, botsFor(2));
});

test('standing still at the door: nothing reaches it, nothing scored', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const s = play(seed, () => NO_INPUT, 60 * 60);
    assert.equal(rules.score(s), 0);
    assert.equal(s.lives, LIVES);
    assert.ok(!rules.over(s));
  }
});

test('a simple player that heads for the coins and waits out the bots passes the mark on average', () => {
  const scores: number[] = [];
  for (let seed = 1; seed <= 8; seed++) {
    let was = 0;
    const s = play(seed, bot(), 60 * 120, (t) => {
      assert.ok(rules.score(t) >= was, 'the score only goes up');
      was = rules.score(t);
    });
    scores.push(rules.score(s));
  }
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  assert.ok(avg >= MARK, `average ${avg}: ${scores.join(', ')}`);
  assert.ok(scores.filter((n) => n >= MARK).length >= 6, `scores ${scores.join(', ')}`);
});

test('the drawing: whole pixels, in the field', () => {
  const calls: number[][] = [];
  const c = { fillStyle: '', globalAlpha: 1, fillRect: (...a: number[]) => calls.push(a) } as unknown as CanvasRenderingContext2D;
  const s = rules.create(4);
  const go = masher(4);
  for (let n = 0; n < 600; n++) {
    rules.step(s, go(), STEP);
    if (n % 50 === 0) draw(c, s, n * STEP);
  }
  assert.ok(calls.length > 1000);
  for (const a of calls) {
    assert.ok(a.every(Number.isInteger), `not whole: ${a.join(',')}`);
    assert.ok(a[0] >= 0 && a[1] >= 0 && a[0] + a[2] <= W && a[1] + a[3] <= H, `off the field: ${a.join(',')}`);
  }
});

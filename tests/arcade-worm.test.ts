/*
 * Neon Worm, a retro cabinet (arcade-worm.ts): the field and the contract, the same seed and keys give the same run,
 * a press turns it at the next move (never straight back; two can wait), a pellet's points and growth, a notch faster
 * every few, the bonus comes and blinks out, the blocks never cut the arena in two, crashing ends it, a still player
 * crashes fast, a simple player passes the mark on average, and the drawing is in whole pixels.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, arcadeRng, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  BLOCK_AT,
  BONUS_POINTS,
  BONUS_T,
  COLS,
  DEAD_T,
  DX,
  DY,
  GROW,
  H,
  PELLET_POINTS,
  PER_LEVEL,
  ROWS,
  START_LEN,
  W,
  cell,
  connected,
  interval,
  level,
  rules,
  type State,
} from '../src/scripts/city3d/arcade-worm';
import { draw } from '../src/scripts/city3d/arcade-worm-view';

const MARK = cabinet('worm').mark;
const KEYS = ['up', 'right', 'down', 'left'] as const;
const keys = (k: Partial<ArcadeInput>): ArcadeInput => ({ ...NO_INPUT, ...k });
const press = (d: number) => keys({ [KEYS[d]]: true });
/** The state without its generator, to compare */
const snap = (s: State) => JSON.stringify(s);
const head = (s: State) => [s.body[0] % COLS, Math.floor(s.body[0] / COLS)];
/** Step until the worm's made its next move (or it's crashed) */
function nextMove(s: State, input: ArcadeInput = NO_INPUT) {
  const m = s.moves;
  rules.step(s, input, STEP);
  for (let n = 0; n < 120 && s.moves === m && !s.dead; n++) rules.step(s, NO_INPUT, STEP);
}

/** A player pressing at random */
function masher(seed: number) {
  const r = arcadeRng(seed);
  return (): ArcadeInput => (r() < 0.08 ? press(Math.floor(r() * 4)) : NO_INPUT);
}

const inGrid = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
/** The shortest way from `from` to `to` through cells not `solid` (its cells after `from`), or null */
function way(from: number, solid: Set<number>, to: number): number[] | null {
  const prev = new Map<number, number>([[from, -1]]);
  const q = [from];
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    if (c === to) {
      const out: number[] = [];
      for (let t = c; t !== from; t = prev.get(t)!) out.unshift(t);
      return out;
    }
    for (let d = 0; d < 4; d++) {
      const [x, y] = [(c % COLS) + DX[d], Math.floor(c / COLS) + DY[d]];
      const n = cell(x, y);
      if (!inGrid(x, y) || prev.has(n) || (solid.has(n) && n !== to)) continue;
      prev.set(n, c);
      q.push(n);
    }
  }
  return null;
}
/** Whether a worm (head first) could still reach its own tail */
const tailOk = (body: number[], blocks: number[]) => body.length < 3 || way(body[0], new Set([...blocks, ...body.slice(1)]), body[body.length - 1]) !== null;
/** The worm once it's gone along `path` */
const after = (s: State, path: number[]) => [...path.slice().reverse(), ...s.body].slice(0, s.body.length + Math.min(s.grow, path.length));
/**
 * A simple player: the shortest way to the bonus or the pellet, if the worm could still reach its tail once there;
 * if not, the move that keeps its tail in reach, the long way round. A press on the step after each move
 */
function bot() {
  let seen = -1;
  return (s: State): ArcadeInput => {
    if (s.moves === seen || s.dead) return NO_INPUT;
    seen = s.moves;
    const solid = new Set([...s.blocks, ...s.body.slice(0, -1)]);
    const [hx, hy] = head(s);
    const dirTo = (n: number) => [0, 1, 2, 3].find((d) => cell(hx + DX[d], hy + DY[d]) === n)!;
    let want = -1;
    for (const goal of [s.bonus, s.pellet]) {
      if (goal < 0 || want >= 0) continue;
      const p = way(s.body[0], solid, goal);
      if (p && p.length && tailOk(after(s, p), s.blocks)) want = dirTo(p[0]);
    }
    if (want < 0) {
      let best = -1;
      for (let d = 0; d < 4; d++) {
        const n = cell(hx + DX[d], hy + DY[d]);
        if (!inGrid(hx + DX[d], hy + DY[d]) || solid.has(n) || d === (s.dir + 2) % 4) continue;
        const b = after(s, [n]);
        const p = tailOk(b, s.blocks) ? way(n, new Set([...s.blocks, ...b.slice(1)]), b[b.length - 1]) : null;
        const score = p ? 1000 + p.length : 0;
        if (score > best) (best = score), (want = d);
      }
    }
    return want < 0 || want === s.dir ? NO_INPUT : press(want);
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

test('the contract: its field, a start, not over, its length on the frame', () => {
  assert.equal(rules.w, W);
  assert.equal(rules.h, H);
  assert.ok(W >= 128 && W <= 160 && H >= 112 && H <= 144);
  assert.ok(COLS >= 18 && COLS <= 22 && ROWS >= 16 && ROWS <= 20);
  const s = rules.create(11);
  assert.equal(rules.over(s), false);
  assert.equal(rules.score(s), 0);
  assert.equal(s.body.length, START_LEN);
  assert.equal(s.dir, 1);
  assert.equal(s.hud, `Length ${START_LEN}`);
  assert.ok(s.pellet >= 0 && !s.body.includes(s.pellet));
  assert.equal(s.bonus, -1);
});

test('the same seed and keys: the same run; another seed, another', () => {
  const a = play(5, masher(2), 3000);
  const b = play(5, masher(2), 3000);
  assert.equal(snap(a), snap(b));
  const c = play(6, masher(2), 3000);
  assert.notEqual(snap(a), snap(c));
});

test('it moves a cell a tick, and a press turns it at the next', () => {
  const s = rules.create(1);
  s.pellet = cell(0, 0);
  const [x, y] = head(s);
  nextMove(s);
  assert.deepEqual(head(s), [x + 1, y]);
  assert.equal(s.body.length, START_LEN);
  nextMove(s, press(0));
  assert.deepEqual(head(s), [x + 1, y - 1]);
  assert.equal(s.dir, 0);
  // Pressed again the way it's going: nothing new
  nextMove(s, press(3));
  nextMove(s, press(3));
  assert.deepEqual(head(s), [x - 1, y - 1]);
  assert.equal(s.dir, 3);
});

test('never straight back into itself; two presses wait their turns', () => {
  const s = rules.create(1);
  s.pellet = cell(0, 0);
  const [x, y] = head(s);
  // Going right, left's ignored
  nextMove(s, press(3));
  assert.equal(s.dir, 1);
  assert.deepEqual(head(s), [x + 1, y]);
  // Up then left, pressed quickly between moves: up this move, left the next (not a reverse: it's turned by then)
  rules.step(s, press(0), STEP);
  rules.step(s, NO_INPUT, STEP);
  rules.step(s, press(3), STEP);
  nextMove(s);
  assert.equal(s.dir, 0);
  nextMove(s);
  assert.equal(s.dir, 3);
  assert.deepEqual(head(s), [x, y - 1]);
  // Right, straight back the way it's going: never queued
  rules.step(s, press(1), STEP);
  nextMove(s);
  assert.equal(s.dir, 3, 'right, straight back: ignored');
});

test('a pellet: its points, the worm grows, the next one on a free cell; a notch faster every few', () => {
  const s = rules.create(2);
  const [x, y] = head(s);
  s.pellet = cell(x + 1, y);
  nextMove(s);
  assert.equal(s.eaten, 1);
  assert.equal(rules.score(s), PELLET_POINTS);
  assert.ok(s.ev.includes('blip'));
  assert.equal(s.grow, GROW);
  assert.ok(s.pellet >= 0 && !s.body.includes(s.pellet) && !s.blocks.includes(s.pellet));
  s.pellet = cell(0, 0);
  for (let k = 0; k < GROW; k++) nextMove(s);
  assert.equal(s.body.length, START_LEN + GROW);
  assert.equal(s.hud, `Length ${START_LEN + GROW}`);
  // Faster a notch every PER_LEVEL pellets
  assert.equal(level(s), 0);
  s.eaten = PER_LEVEL;
  assert.equal(level(s), 1);
  assert.ok(interval(1) < interval(0) && interval(5) < interval(4));
  assert.ok(interval(50) >= 0.06, 'never too fast to play');
});

test('the bonus: it turns up every few pellets, pays its points, and blinks out if left', () => {
  const s = rules.create(3);
  const [x, y] = head(s);
  // Its pellet's the one before a bonus: eaten, the bonus turns up
  s.toBonus = 1;
  s.pellet = cell(x + 1, y);
  nextMove(s);
  assert.ok(s.bonus >= 0 && !s.body.includes(s.bonus) && s.bonus !== s.pellet);
  assert.ok(s.ev.includes('power'));
  assert.equal(s.bonusT, BONUS_T);
  assert.ok(BONUS_T >= 3 && BONUS_T <= 8, 'a few seconds');
  // Eaten: its points (and no more bonus)
  const before = rules.score(s);
  s.bonus = cell(x + 2, y);
  s.pellet = cell(0, 0);
  nextMove(s);
  assert.equal(rules.score(s), before + BONUS_POINTS);
  assert.equal(s.bonus, -1);
  assert.ok(s.ev.includes('score'));
  // Left alone: it blinks out when its time's up
  s.bonus = cell(0, ROWS - 1);
  s.bonusT = 0.05;
  for (let n = 0; n < 4; n++) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.bonus, -1);
  // In a run: one every few pellets
  let shown = 0;
  const r = play(1, bot(), 60 * 120, (t) => (shown += t.ev.filter((e) => e === 'power').length));
  assert.ok(r.eaten >= 12);
  assert.ok(shown >= 2 && shown <= Math.ceil(r.eaten / 3), `${shown} bonuses for ${r.eaten} pellets`);
});

test('into the wall, a block or itself: a flash, then over; over stays over', () => {
  // The wall: a still player heads right into it, fast
  for (let seed = 1; seed <= 6; seed++) {
    const s = play(seed, () => NO_INPUT, 60 * 6);
    assert.ok(rules.over(s), `seed ${seed}: still going`);
    assert.ok(s.t < 3);
    assert.ok(rules.score(s) < MARK);
  }
  // Itself: a long worm turned round on itself
  const s = rules.create(4);
  s.pellet = cell(0, 0);
  s.body = [cell(10, 9), cell(9, 9), cell(8, 9), cell(7, 9), cell(6, 9), cell(5, 9)];
  nextMove(s, press(0));
  nextMove(s, press(3));
  nextMove(s, press(2));
  assert.ok(s.dead);
  assert.ok(s.ev.includes('lose'));
  assert.ok(!rules.over(s));
  for (let n = 0; n < Math.ceil(DEAD_T / STEP) + 1; n++) rules.step(s, press(1), STEP);
  assert.ok(rules.over(s));
  const body = snap(s);
  rules.step(s, press(0), STEP);
  assert.equal(JSON.stringify(s.body), JSON.stringify(JSON.parse(body).body));
  // A block
  const b = rules.create(4);
  const [x, y] = head(b);
  b.blocks = [cell(x + 1, y)];
  nextMove(b);
  assert.ok(b.dead);
});

test('the blocks rise as it grows, never on the worm or near its head, never cutting the arena in two', () => {
  let rose = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = rules.create(seed);
    const go = bot();
    let had = 0;
    for (let n = 0; n < 60 * 120 && !rules.over(s); n++) {
      rules.step(s, go(s), STEP);
      if (s.blocks.length > had) {
        rose++;
        assert.ok(BLOCK_AT.includes(s.eaten));
        assert.ok(connected(s.blocks), `seed ${seed}: the arena cut in two`);
        const [hx, hy] = head(s);
        for (const c of s.blocks.slice(had)) {
          assert.ok(!s.body.includes(c));
          assert.ok(Math.max(Math.abs((c % COLS) - hx), Math.abs(Math.floor(c / COLS) - hy)) > 3);
        }
        had = s.blocks.length;
      }
    }
  }
  assert.ok(rose >= 12, `${rose} blocks`);
  assert.ok(connected([]));
  // A wall straight across: not whole
  assert.ok(!connected(Array.from({ length: COLS }, (_, x) => cell(x, 5))));
});

test('a simple player that eats and keeps its tail in reach passes the mark on average; the score only goes up', () => {
  const scores: number[] = [];
  for (let seed = 1; seed <= 8; seed++) {
    let was = 0;
    const s = play(seed, bot(), 60 * 180, (t) => {
      assert.ok(rules.score(t) >= was);
      was = rules.score(t);
    });
    scores.push(rules.score(s));
  }
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  assert.ok(avg >= MARK, `average ${avg}: ${scores.join(', ')}`);
  assert.ok(scores.filter((n) => n >= MARK).length >= 5, `scores ${scores.join(', ')}`);
});

test('the drawing: whole pixels, in the field', () => {
  const calls: number[][] = [];
  const c = { fillStyle: '', globalAlpha: 1, fillRect: (...a: number[]) => calls.push(a) } as unknown as CanvasRenderingContext2D;
  const s = rules.create(4);
  const go = bot();
  for (let n = 0; n < 3000 && !rules.over(s); n++) {
    rules.step(s, go(s), STEP);
    if (n % 100 === 0) draw(c, s, n * STEP);
  }
  assert.ok(calls.length > 500);
  for (const a of calls) {
    assert.ok(a.every(Number.isInteger), `not whole: ${a.join(',')}`);
    assert.ok(a[0] >= 0 && a[1] >= 0 && a[0] + a[2] <= W && a[1] + a[3] <= H, `off the field: ${a.join(',')}`);
  }
});

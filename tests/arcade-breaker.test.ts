/*
 * Pulse Breaker's rules (arcade-breaker.ts, the arcade's `breaker` cabinet): the same seed and keys give the same run,
 * the ball goes only on a press, the paddle stays in the walls, a simple player passes the mark, a still one loses,
 * lives, power-ups and the score.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  BALL_R,
  BH,
  BRICK_POINTS,
  BW,
  COLS,
  GRID_X,
  GRID_Y,
  LEVEL_BONUS,
  H,
  LIVES,
  PADDLE_W,
  PADDLE_WIDE,
  PADDLE_Y,
  POWER_TIME,
  SLOW,
  W,
  WALL,
  ballSpeed,
  paddleWidth,
  rules,
  type PowerKind,
  type State,
} from '../src/scripts/city3d/arcade-breaker';

const MARK = cabinet('breaker').mark;
const keys = (k: Partial<ArcadeInput>): ArcadeInput => ({ ...NO_INPUT, ...k });

/** A simple player: the paddle under the lowest falling ball (a little off its middle, to send it about), a press whenever one's resting */
function bot(s: State, n: number, still = false): ArcadeInput {
  const pressed = s.balls.some((b) => b.stuck);
  if (still) return keys({ pressed, action: pressed });
  const falling = s.balls.filter((b) => !b.stuck && b.vy > 0).sort((p, q) => q.y - p.y)[0] ?? s.balls.find((b) => !b.stuck);
  const aim = falling ? falling.x + Math.sin(n / 97) * paddleWidth(s) * 0.3 : W / 2;
  return keys({ left: aim < s.px - 2, right: aim > s.px + 2, pressed, action: pressed });
}

function play(seed: number, steps: number, still = false): { s: State; n: number; scores: number[] } {
  const s = rules.create(seed);
  const scores: number[] = [];
  let n = 0;
  for (; n < steps && !rules.over(s); n++) {
    rules.step(s, bot(s, n, still), STEP);
    scores.push(rules.score(s));
  }
  return { s, n, scores };
}

/** The state without its generator, to compare two runs */
const snap = (s: State) => JSON.stringify({ ...s, rng: null, grid: null });

test('the field and the contract', () => {
  assert.equal(rules.w, 160);
  assert.equal(rules.h, 208);
  const s = rules.create(1);
  assert.equal(s.lives, LIVES);
  assert.equal(s.level, 1);
  assert.equal(rules.score(s), 0);
  assert.ok(!rules.over(s));
  assert.ok(s.bricks.length >= 16);
  assert.ok(s.bricks.every((b) => b.kind !== 'steel'), 'no steel on the first level');
  // The grid and the list of bricks agree
  assert.equal(s.grid.filter(Boolean).length, s.bricks.length);
  for (const b of s.bricks) assert.equal(s.grid[b.r * COLS + b.c], b);
});

test('the same seed and keys give the same run; another seed another layout', () => {
  const a = play(42, 4000);
  const b = play(42, 4000);
  assert.equal(snap(a.s), snap(b.s));
  assert.deepEqual(a.scores, b.scores);
  const layout = (s: State) => s.bricks.map((k) => `${k.c},${k.r},${k.kind}`).join(' ');
  const seeds = [1, 2, 3, 4, 5, 6].map((n) => layout(rules.create(n)));
  assert.ok(new Set(seeds).size > 1, 'the seeds lay different levels');
  // Any dt up to 0.05 and none at all are taken
  const s = rules.create(9);
  rules.step(s, keys({ pressed: true }), 0.05);
  rules.step(s, NO_INPUT, 0);
  rules.step(s, NO_INPUT, -1);
  assert.ok(Number.isFinite(s.balls[0].x) && Number.isFinite(s.balls[0].y));
});

test('the ball rests on the paddle until the button is pressed', () => {
  const s = rules.create(3);
  for (let i = 0; i < 300; i++) rules.step(s, keys({ action: true, right: i < 40 }), STEP);
  assert.equal(s.balls.length, 1);
  assert.ok(s.balls[0].stuck);
  // It goes with the paddle
  assert.ok(Math.abs(s.balls[0].x - s.px) < 1e-9);
  assert.equal(s.balls[0].y, PADDLE_Y - BALL_R);
  rules.step(s, keys({ pressed: true, action: true }), STEP);
  assert.ok(!s.balls[0].stuck);
  assert.ok(s.balls[0].vy < 0, 'launched upward');
  const y = s.balls[0].y;
  rules.step(s, NO_INPUT, STEP);
  assert.ok(s.balls[0].y < y);
});

test('the paddle stays in the field, wide or not', () => {
  for (const wide of [false, true]) {
    const s = rules.create(5);
    if (wide) s.wide = 100;
    for (const dir of ['left', 'right'] as const) {
      for (let i = 0; i < 200; i++) {
        rules.step(s, keys({ [dir]: true }), STEP);
        const half = paddleWidth(s) / 2;
        assert.ok(s.px - half >= WALL - 1e-9 && s.px + half <= W - WALL + 1e-9);
      }
    }
    assert.equal(paddleWidth(s), wide ? PADDLE_WIDE : PADDLE_W);
  }
});

test('a simple player passes the mark for most seeds; the score never goes down', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  let passed = 0;
  for (const seed of seeds) {
    const { s, scores } = play(seed, 60 * 60 * 8);
    for (let i = 1; i < scores.length; i++) assert.ok(scores[i] >= scores[i - 1], 'the score only goes up');
    if (rules.score(s) >= MARK) passed++;
  }
  assert.ok(passed >= 6, `passed the mark on ${passed} of ${seeds.length}`);
});

test('a player who never moves loses every run, in bounded time', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { s, n } = play(seed, 60 * 60 * 20, true);
    assert.ok(rules.over(s), `seed ${seed} still going after ${n} steps`);
    assert.equal(s.lives, 0);
    // Over is over: nothing moves on
    const was = snap(s);
    rules.step(s, keys({ pressed: true, left: true }), STEP);
    assert.equal(snap(s), was);
  }
});

test('a missed ball is a life, and the next ball rests on the paddle', () => {
  const s = rules.create(11);
  rules.step(s, keys({ pressed: true }), STEP);
  // The ball, falling, far from the paddle (at the left wall, the paddle at the right)
  for (let i = 0; i < 120; i++) rules.step(s, keys({ right: true }), STEP);
  const b = s.balls[0];
  b.x = WALL + 4;
  b.y = PADDLE_Y + 4;
  b.vx = 0;
  b.vy = 100;
  for (let i = 0; i < 60 && s.lives === LIVES; i++) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.lives, LIVES - 1);
  assert.equal(s.balls.length, 1);
  assert.ok(s.balls[0].stuck);
  // One of several gone isn't a life
  rules.step(s, keys({ pressed: true }), STEP);
  for (let i = 0; i < 60; i++) rules.step(s, keys({ pressed: true }), STEP);
  s.balls.push({ ...s.balls[0], x: WALL + 4, y: H - 2, vx: 0, vy: 100 });
  for (let i = 0; i < 10; i++) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.lives, LIVES - 1);
});

/** Drops a power-up just over the paddle and steps till it's caught */
function catchOne(s: State, kind: PowerKind): void {
  s.drops = [{ x: s.px, y: PADDLE_Y - 6, kind }];
  for (let i = 0; i < 60 && s.drops.length; i++) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.drops.length, 0);
}

test('power-ups take effect when caught, and the timed ones run out', () => {
  // Wide
  let s = rules.create(21);
  let pts = s.points;
  catchOne(s, 'wide');
  assert.ok(s.points > pts, 'a catch scores');
  assert.equal(paddleWidth(s), PADDLE_WIDE);
  for (let i = 0; i < (POWER_TIME.wide + 1) * 60; i++) rules.step(s, NO_INPUT, STEP);
  assert.equal(paddleWidth(s), PADDLE_W);
  // Multi-ball: two more
  s = rules.create(22);
  rules.step(s, keys({ pressed: true }), STEP);
  catchOne(s, 'multi');
  assert.equal(s.balls.length, 3);
  // Slow
  s = rules.create(23);
  const fast = ballSpeed(s);
  catchOne(s, 'slow');
  assert.ok(Math.abs(ballSpeed(s) - fast * SLOW) < 1e-9);
  rules.step(s, keys({ pressed: true }), STEP);
  rules.step(s, NO_INPUT, STEP);
  assert.ok(Math.abs(Math.hypot(s.balls[0].vx, s.balls[0].vy) - fast * SLOW) < 1e-6);
  // Sticky: the ball's caught on the paddle and held till the button
  s = rules.create(24);
  pts = s.points;
  catchOne(s, 'sticky');
  rules.step(s, keys({ pressed: true }), STEP);
  const b = s.balls[0];
  assert.ok(!b.stuck);
  b.x = s.px + 3;
  b.y = PADDLE_Y - 10;
  b.vx = 0;
  b.vy = 90;
  for (let i = 0; i < 30 && !b.stuck; i++) rules.step(s, NO_INPUT, STEP);
  assert.ok(b.stuck, 'caught by the sticky paddle');
  for (let i = 0; i < 30; i++) rules.step(s, NO_INPUT, STEP);
  assert.ok(b.stuck, 'held');
  rules.step(s, keys({ pressed: true }), STEP);
  assert.ok(!b.stuck && b.vy < 0, 'and off again on a press');
});

/** Clears levels by hand (no breakable brick left), to lay the next */
function clearTo(s: State, level: number): void {
  while (s.level < level) {
    s.left = 0;
    s.wait = 0;
    rules.step(s, NO_INPUT, STEP);
  }
  s.wait = 0;
}

/** Sends a ball straight up at a brick from just under it */
function under(s: State, k: { c: number; r: number }): void {
  const b = s.balls[0];
  b.stuck = false;
  b.x = GRID_X + k.c * BW + 7;
  b.y = GRID_Y + k.r * BH + BH - 1 + BALL_R + 1;
  b.vx = 0;
  b.vy = -100;
}

test('a tough brick takes two hits and steel none; a level cleared pays its bonus and lays the next, a bit faster', () => {
  const s = rules.create(31);
  // Every breakable brick but one in the bottom row gone
  const bottom = Math.max(...s.bricks.map((k) => k.r));
  const last = s.bricks.find((k) => k.r === bottom)!;
  for (const k of [...s.bricks]) if (k !== last) (s.grid[k.r * COLS + k.c] = null), s.bricks.splice(s.bricks.indexOf(k), 1), s.left--;
  assert.equal(s.left, 1);
  last.kind = 'tough';
  last.hp = 2;
  const before = s.points;
  const speed = s.speed;
  under(s, last);
  for (let j = 0; j < 30 && s.balls[0].vy < 0; j++) rules.step(s, NO_INPUT, STEP);
  assert.equal(last.hp, 1, 'cracked, not broken');
  assert.equal(s.level, 1);
  assert.ok(s.points > before, 'a crack scores');
  under(s, last);
  for (let j = 0; j < 30 && s.level === 1; j++) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.level, 2);
  assert.ok(s.points >= before + BRICK_POINTS.tough + LEVEL_BONUS(1));
  assert.ok(s.bricks.length >= 16);
  assert.ok(s.balls[0].stuck && s.balls.length === 1);
  assert.ok(s.speed > speed, 'the ball a little faster');
  // Steel, on a later level, never breaks
  const t = rules.create(30);
  clearTo(t, 8);
  const st = t.bricks.find((k) => k.kind === 'steel' && !t.grid[(k.r + 1) * COLS + k.c]);
  assert.ok(st, 'steel by the eighth level');
  const pts = t.points;
  for (let i = 0; i < 10; i++) {
    under(t, st);
    for (let j = 0; j < 10 && t.balls[0].vy < 0; j++) rules.step(t, NO_INPUT, STEP);
  }
  assert.ok(t.bricks.includes(st));
  assert.equal(t.points, pts);
});

test('later levels lay steel and tough bricks, mirrored, every breakable one reachable', () => {
  let steel = 0;
  let tough = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = rules.create(seed);
    clearTo(s, 6);
    steel += s.bricks.filter((b) => b.kind === 'steel').length;
    tough += s.bricks.filter((b) => b.kind === 'tough').length;
    assert.ok(s.left >= 16);
    assert.equal(s.left, s.bricks.filter((b) => b.kind !== 'steel').length);
    for (const b of s.bricks) assert.equal(s.grid[b.r * COLS + (COLS - 1 - b.c)]?.kind, b.kind);
  }
  assert.ok(steel > 0 && tough > 0);
});

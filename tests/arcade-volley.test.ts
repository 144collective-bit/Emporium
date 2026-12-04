/*
 * Volley's rules (arcade-volley.ts, the arcade's `volley` retro cabinet): the same seed and keys give the same run,
 * your paddle stays on the court, the ball stays between the rails, a return comes back faster at an angle by where
 * it met the paddle and spun by its movement (the spin curving it), a point's counted and served again, a simple
 * player usually beats the machine and a still one loses nil to seven, first to seven ends it, the score.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, arcadeRng, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  BALL_R,
  BOTTOM,
  CONCEDE,
  CPU_FACE,
  H,
  MAX_SPEED,
  NET_X,
  PADDLE_H,
  POINT,
  SERVE_SPEED,
  SPEED_UP,
  TOP,
  WIN,
  WIN_BONUS,
  YOU_FACE,
  arrival,
  points,
  rules,
  type State,
} from '../src/scripts/city3d/arcade-volley';

const MARK = cabinet('volley').mark;
const keys = (k: Partial<ArcadeInput>): ArcadeInput => ({ ...NO_INPUT, ...k });

/** A simple player: toward where the ball will arrive, off by a share of its speed (a fresh guess each shot), back to
 * the middle while it's going away */
function makeBot(seed: number): (s: State) => ArcadeInput {
  const r = arcadeRng(seed * 7 + 3);
  let err = 0;
  let shot = -1;
  return (s) => {
    const b = s.ball;
    const key = s.rally * 100 + s.you * 10 + s.cpu;
    if (key !== shot) {
      shot = key;
      err = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()) * 0.03 * s.speed;
    }
    const ty = b.vx < 0 ? arrival(b, YOU_FACE + BALL_R) + err : H / 2;
    const d = ty - s.me.y;
    return keys({ up: d < -2, down: d > 2 });
  };
}

function play(seed: number, steps: number, still = false, watch?: (s: State) => void): { s: State; n: number; scores: number[] } {
  const s = rules.create(seed);
  const bot = makeBot(seed);
  const scores: number[] = [];
  let n = 0;
  for (; n < steps && !rules.over(s); n++) {
    rules.step(s, still ? NO_INPUT : bot(s), STEP);
    scores.push(rules.score(s));
    watch?.(s);
  }
  return { s, n, scores };
}

/** The state without its generator, to compare two runs (`quiet`: nor the step's sounds) */
const snap = (s: State, quiet = false) => JSON.stringify({ ...s, rng: null, ev: quiet ? null : s.ev });

/** A state with the serve's pause over and the ball placed */
function rally(seed: number, ball: State['ball'], speed = Math.hypot(ball.vx, ball.vy)): State {
  const s = rules.create(seed);
  s.wait = 0;
  s.ball = ball;
  s.speed = speed;
  return s;
}

test('the field and the contract', () => {
  assert.equal(rules.w, 160);
  assert.equal(rules.h, 120);
  const s = rules.create(1);
  assert.equal(s.you, 0);
  assert.equal(s.cpu, 0);
  assert.ok(!s.over && !rules.over(s));
  assert.equal(rules.score(s), 0);
  assert.deepEqual(s.ev, []);
  // The first serve comes from the net to you, after a pause
  assert.equal(s.ball.x, NET_X);
  assert.ok(s.ball.vx < 0 && s.wait > 0);
  // A win scores over the arcade's mark, whatever the machine got
  assert.ok(WIN * POINT + WIN_BONUS - (WIN - 1) * CONCEDE >= MARK);
  // A loss never does
  assert.ok((WIN - 1) * POINT - WIN * CONCEDE < MARK);
});

test('the same seed and keys give the same run; dt of nothing or too much is taken', () => {
  const a = play(42, 60 * 60);
  const b = play(42, 60 * 60);
  assert.equal(snap(a.s), snap(b.s));
  assert.deepEqual(a.scores, b.scores);
  const c = play(43, 60 * 60);
  assert.notEqual(snap(a.s), snap(c.s), 'another seed, another run');
  const s = rules.create(9);
  const was = snap(s);
  rules.step(s, keys({ up: true }), 0);
  rules.step(s, keys({ up: true }), -1);
  rules.step(s, keys({ up: true }), NaN);
  assert.equal(snap(s), was, 'no time, no change');
  for (let i = 0; i < 400; i++) rules.step(s, keys({ up: i % 40 < 20, down: i % 40 >= 20 }), 0.05);
  assert.ok([s.ball.x, s.ball.y, s.me.y, s.bot.y].every(Number.isFinite));
});

test('your paddle moves on up and down and stays on the court', () => {
  const s = rules.create(5);
  const y = s.me.y;
  rules.step(s, keys({ up: true }), STEP);
  assert.ok(s.me.y < y && y - s.me.y < 1, 'up, easing from rest');
  for (const d of [{ up: true }, { down: true }, { up: true }]) {
    for (let i = 0; i < 180; i++) {
      rules.step(s, keys(d), i % 3 ? STEP : 0.05);
      assert.ok(s.me.y - PADDLE_H / 2 >= TOP - 1e-9 && s.me.y + PADDLE_H / 2 <= BOTTOM + 1e-9);
      assert.ok(s.bot.y - PADDLE_H / 2 >= TOP - 1e-9 && s.bot.y + PADDLE_H / 2 <= BOTTOM + 1e-9);
    }
    assert.equal(s.me.y, d.up ? TOP + PADDLE_H / 2 : BOTTOM - PADDLE_H / 2);
  }
});

test('the ball stays between the rails and under its top speed, and is never lost but for a point', () => {
  for (const seed of [1, 2, 3]) {
    let pts = 0;
    play(seed, 60 * 60 * 2, false, (s) => {
      const b = s.ball;
      assert.ok(b.y >= TOP + BALL_R - 1e-6 && b.y <= BOTTOM - BALL_R + 1e-6, `off the court at ${b.y}`);
      assert.ok(Math.hypot(b.vx, b.vy) <= MAX_SPEED + 1e-6);
      assert.ok(s.speed >= SERVE_SPEED - 1e-9);
      if (s.you + s.cpu !== pts) {
        pts = s.you + s.cpu;
        assert.equal(b.x, NET_X, 'served from the net');
        assert.ok(s.ev.includes('score') || s.ev.includes('lose'));
      } else assert.ok(b.x >= -BALL_R * 2 - 6 && b.x <= rules.w + BALL_R * 2 + 6);
    });
  }
});

test('a return comes back faster, its angle by where it met the paddle', () => {
  // Square on the middle: straight back, a little faster
  const s = rally(3, { x: YOU_FACE + 10, y: H / 2, vx: -120, vy: 0, spin: 0 });
  s.me.y = H / 2;
  for (let i = 0; i < 10 && s.ball.vx < 0; i++) rules.step(s, NO_INPUT, STEP);
  assert.ok(s.ball.vx > 0, 'back the other way');
  assert.ok(Math.abs(s.ball.vy) < 1);
  assert.ok(Math.abs(s.speed - 120 * SPEED_UP) < 1e-6);
  assert.equal(s.rally, 1);
  // Off the paddle's lower end: away down the court
  const t = rally(3, { x: YOU_FACE + 10, y: H / 2 + 8, vx: -120, vy: 0, spin: 0 });
  t.me.y = H / 2;
  for (let i = 0; i < 10 && t.ball.vx < 0; i++) rules.step(t, NO_INPUT, STEP);
  assert.ok(t.ball.vx > 0 && t.ball.vy > 20, 'angled down');
  // Missed: past the paddle and the machine's point
  const m = rally(3, { x: YOU_FACE + 10, y: TOP + 6, vx: -150, vy: 0, spin: 0 });
  m.me.y = BOTTOM - PADDLE_H / 2;
  let ev = false;
  for (let i = 0; i < 60 && m.cpu === 0; i++) {
    rules.step(m, NO_INPUT, STEP);
    if (m.ev.includes('lose')) ev = true;
  }
  assert.equal(m.cpu, 1);
  assert.ok(ev);
  assert.ok(m.ball.vx < 0, 'served to you, who lost it');
});

test("the paddle's movement at the hit spins the ball, and the spin curves its flight", () => {
  const s = rally(4, { x: YOU_FACE + 6, y: H / 2, vx: -120, vy: 0, spin: 0 });
  s.me.y = H / 2 - 4;
  // Moving down as it meets the ball
  for (let i = 0; i < 10 && s.ball.vx < 0; i++) rules.step(s, keys({ down: true }), STEP);
  assert.ok(s.ball.vx > 0);
  assert.ok(s.ball.spin > 0, 'spun the way the paddle moved');
  const vy = s.ball.vy;
  for (let i = 0; i < 20; i++) rules.step(s, NO_INPUT, STEP);
  assert.ok(s.ball.vy > vy + 3, 'and curving that way');
  // A still paddle: no spin
  const t = rally(4, { x: YOU_FACE + 6, y: H / 2, vx: -120, vy: 0, spin: 0 });
  t.me.y = H / 2;
  for (let i = 0; i < 10 && t.ball.vx < 0; i++) rules.step(t, NO_INPUT, STEP);
  assert.equal(t.ball.spin, 0);
});

test("the score: your points, the win, less the machine's, never under nothing", () => {
  const s = rules.create(1);
  const at = (you: number, cpu: number) => {
    s.you = you;
    s.cpu = cpu;
    s.over = you >= WIN || cpu >= WIN;
    return points(s);
  };
  assert.equal(at(7, 0), 10000);
  assert.equal(at(7, 3), 7 * POINT + WIN_BONUS - 3 * CONCEDE);
  assert.equal(at(7, 6), 8800);
  assert.equal(at(3, 2), 2600);
  assert.equal(at(2, 7), 600);
  assert.equal(at(1, 7), 0, 'floored');
  assert.equal(at(0, 7), 0);
});

test('first to seven ends the run, and over is over', () => {
  const s = rally(21, { x: CPU_FACE - 10, y: TOP + 6, vx: 160, vy: 0, spin: 0 });
  s.you = WIN - 1;
  s.cpu = 4;
  s.bot.y = BOTTOM - PADDLE_H / 2;
  for (let i = 0; i < 60 && !rules.over(s); i++) rules.step(s, NO_INPUT, STEP);
  assert.ok(s.over && rules.over(s));
  assert.equal(s.you, WIN);
  assert.equal(rules.score(s), WIN * POINT + WIN_BONUS - 4 * CONCEDE);
  const was = snap(s, true);
  rules.step(s, keys({ up: true }), STEP);
  assert.equal(snap(s, true), was);
});

test('a simple player usually beats the machine, over the mark on average, in bounded time', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const got: number[] = [];
  let won = 0;
  for (const seed of seeds) {
    const { s, n } = play(seed, 60 * 60 * 10);
    assert.ok(rules.over(s), `seed ${seed} still going after ${n} steps (${s.you}-${s.cpu})`);
    if (s.you >= WIN) won++;
    got.push(rules.score(s));
  }
  const avg = got.reduce((a, b) => a + b, 0) / got.length;
  assert.ok(won > seeds.length / 2, `won ${won} of ${seeds.length}`);
  assert.ok(avg >= MARK, `average ${avg}: ${got.join(' ')}`);
});

test('a player who never moves loses to seven, well under the mark, in bounded time', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { s, n } = play(seed, 60 * 60 * 5, true);
    assert.ok(rules.over(s), `seed ${seed} still going after ${n} steps (${s.you}-${s.cpu})`);
    assert.equal(s.cpu, WIN);
    assert.ok(rules.score(s) < MARK / 2);
  }
});

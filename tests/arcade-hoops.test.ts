/*
 * Hoop Shot's rules (arcade-hoops.ts, the skill alley's `hoops` machine): the same seed and keys give the same run, the
 * aim turns and holds in its range, the meter fills only while the button's held and a ball goes only on its release,
 * rapid fire (the next ball's wait, no more than three up), a ball through the rim's a basket and one off the rim or
 * the board comes back, the late seconds' three, the hoop sliding after twenty seconds, a simple player passes the
 * mark, a still one scores nothing, and the clock ends the run.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, arcadeRng, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  AIM0,
  AIM_MAX,
  AIM_MIN,
  BALL_R,
  GRAVITY,
  HOOP_X,
  LATE,
  LATE_POINTS,
  LAUNCH,
  MAX_AIR,
  POINTS,
  READY,
  RIM_HALF,
  RIM_Y,
  ROUND,
  SLIDE,
  SLIDE_AT,
  VMAX,
  VMIN,
  boardX,
  canShoot,
  clockText,
  hoopAt,
  rules,
  speedOf,
  type State,
} from '../src/scripts/city3d/arcade-hoops';

/** The machine's mark (arcade.ts `ALLEY_GAMES` 'hoops') */
const MARK = cabinet('hoops').mark;
const keys = (k: Partial<ArcadeInput>): ArcadeInput => ({ ...NO_INPUT, ...k });

/** The meter's reading that sends a ball at the aim through the hoop's middle at `hx` */
function powerFor(aim: number, hx: number): number {
  const dx = hx - LAUNCH.x;
  const dy = LAUNCH.y - RIM_Y;
  const v = Math.sqrt((GRAVITY * dx * dx) / (2 * Math.cos(aim) ** 2 * (dx * Math.tan(aim) - dy)));
  return (v - VMIN) / (VMAX - VMIN);
}

/** A simple player: keeps the aim it starts with, reads where the hoop is now, wants the power for a little past its
 * middle (clear of the front edge) give or take a little (`err`, its own seeded hand), and lets go as the meter rises
 * past it */
function bot(seed: number, err = 0.06) {
  const r = arcadeRng(seed * 7919 + 1);
  let want = 0;
  return (s: State): ArcadeInput => {
    if (!s.charging) {
      if (!canShoot(s)) return NO_INPUT;
      want = powerFor(s.aim, s.hoopX + 3) + (r() + r() + r() - 1.5) * err * 2;
      return keys({ pressed: true, action: true });
    }
    return keys({ action: s.rising && s.power < want - 0.01 });
  };
}

function play(seed: number, steps: number, still = false): { s: State; n: number; scores: number[] } {
  const s = rules.create(seed);
  const b = bot(seed);
  const scores: number[] = [];
  let n = 0;
  for (; n < steps && !rules.over(s); n++) {
    rules.step(s, still ? NO_INPUT : b(s), STEP);
    scores.push(rules.score(s));
  }
  return { s, n, scores };
}

/** The state without its generator, to compare two runs */
const snap = (s: State) => JSON.stringify({ ...s, rng: null });

/** A ball put in the air by hand */
const put = (s: State, x: number, y: number, vx: number, vy: number) => s.balls.push({ x, y, vx, vy, age: 0, scored: false, under: false, hit: 0 });

test('the field and the contract', () => {
  assert.equal(rules.w, 160);
  assert.equal(rules.h, 208);
  const s = rules.create(1);
  assert.ok(!s.over && !rules.over(s));
  assert.equal(rules.score(s), 0);
  assert.equal(s.balls.length, 0);
  assert.equal(s.aim, AIM0);
  assert.ok(canShoot(s), 'a ball ready from the start');
  assert.equal(s.hud, '0:45');
  assert.deepEqual(s.ev, []);
  assert.equal(clockText(31.2), '0:32');
  assert.equal(clockText(0), '0:00');
  // Every basket's possible: the power for the hoop's middle is on the meter wherever it slides
  for (const hx of [HOOP_X - SLIDE, HOOP_X, HOOP_X + SLIDE]) {
    const p = powerFor(AIM0, hx);
    assert.ok(p > 0.2 && p < 0.9, `power ${p} for the hoop at ${hx}`);
  }
});

test('the same seed and keys give the same run; dt of nothing or too much is taken', () => {
  const a = play(42, 60 * 50);
  const b = play(42, 60 * 50);
  assert.equal(snap(a.s), snap(b.s));
  assert.deepEqual(a.scores, b.scores);
  const c = play(43, 60 * 50);
  assert.notEqual(snap(a.s), snap(c.s), 'another seed, another run');
  const s = rules.create(9);
  const was = snap(s);
  rules.step(s, keys({ left: true, action: true, pressed: true }), 0);
  rules.step(s, keys({ left: true, action: true, pressed: true }), -1);
  rules.step(s, keys({ left: true, action: true, pressed: true }), NaN);
  assert.equal(snap(s), was, 'no time, no change');
  for (let i = 0; i < 400; i++) rules.step(s, keys({ action: i % 30 < 20, pressed: i % 30 === 0, left: i % 50 < 25 }), 0.05);
  assert.ok(s.balls.every((b) => Number.isFinite(b.x) && Number.isFinite(b.y)));
  assert.ok(Number.isFinite(s.aim) && s.power >= 0 && s.power <= 1);
});

test('left and right turn the aim, held in its range', () => {
  const s = rules.create(2);
  rules.step(s, keys({ left: true }), STEP);
  assert.ok(s.aim > AIM0, 'left turns it up');
  for (let i = 0; i < 200; i++) rules.step(s, keys({ left: true }), STEP);
  assert.equal(s.aim, AIM_MAX);
  for (let i = 0; i < 400; i++) rules.step(s, keys({ right: true }), STEP);
  assert.equal(s.aim, AIM_MIN);
  assert.equal(s.balls.length, 0, 'aiming throws nothing');
});

test('the meter fills while the button is held, rises and falls, and the ball goes on its release', () => {
  const s = rules.create(3);
  rules.step(s, keys({ pressed: true, action: true }), STEP);
  assert.ok(s.charging);
  let top = 0;
  let fell = false;
  for (let i = 0; i < 90; i++) {
    const was = s.power;
    rules.step(s, keys({ action: true }), STEP);
    top = Math.max(top, s.power);
    if (s.power < was) fell = true;
    assert.ok(s.power >= 0 && s.power <= 1);
  }
  assert.ok(top > 0.98 && fell, 'up to full and back down');
  assert.equal(s.balls.length, 0, 'nothing goes while it is held');
  const power = s.power;
  rules.step(s, NO_INPUT, STEP);
  assert.equal(s.balls.length, 1);
  assert.ok(s.ev.includes('blip'));
  const b = s.balls[0];
  assert.ok(Math.abs(Math.hypot(b.vx, b.vy - GRAVITY * STEP) - speedOf(power)) < 1, 'at the meter\'s speed');
  assert.ok(b.vx > 0 && b.vy < 0, 'up and toward the hoop');
  assert.ok(!s.charging && s.power === 0 && !canShoot(s), 'the next ball not ready yet');
});

test('rapid fire: the next ball a moment after a shot, never more than three up', () => {
  const s = rules.create(4);
  // Tapping as fast as the machine allows, the balls as high as they'll go
  let most = 0;
  let shots = 0;
  for (let i = 0; i < 60 * 3; i++) {
    const n = s.balls.length;
    rules.step(s, s.charging ? keys({ action: s.power < 0.5 }) : keys({ pressed: true, action: true }), STEP);
    if (s.balls.length > n) shots++;
    most = Math.max(most, s.balls.length);
    assert.ok(s.balls.length <= MAX_AIR);
  }
  assert.equal(most, MAX_AIR, 'three up at once');
  // A tap fired the moment one's ready: no sooner than `READY` apart
  const t = rules.create(5);
  const at: number[] = [];
  for (let i = 0; i < 60 * 2; i++) {
    rules.step(t, keys({ pressed: true, action: false }), STEP);
    if (t.shots > at.length) at.push(t.t);
  }
  assert.ok(at.length >= 3 && shots > 3);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= READY - 1e-6, 'a ball no sooner than its wait');
});

test('a ball dropped through the rim is a basket; one on the rim or the board comes back off it', () => {
  const s = rules.create(6);
  put(s, HOOP_X, RIM_Y - 30, 0, 0);
  let basket = false;
  for (let i = 0; i < 60 && !basket; i++) (rules.step(s, NO_INPUT, STEP), (basket = s.ev.includes('score')));
  assert.ok(basket);
  assert.equal(s.baskets, 1);
  assert.equal(rules.score(s), POINTS);
  assert.ok(s.flash > 0);
  // Onto the front edge: it comes off it, no basket
  const t = rules.create(7);
  put(t, HOOP_X - RIM_HALF - 2, RIM_Y - 30, 0, 0);
  let hit = false;
  for (let i = 0; i < 120; i++) (rules.step(t, NO_INPUT, STEP), (hit ||= t.ev.includes('hit')));
  assert.ok(hit);
  assert.equal(t.baskets, 0);
  // Flat into the board above the rim: back off its face, never through it
  const u = rules.create(8);
  put(u, HOOP_X, RIM_Y - 24, 300, 0);
  for (let i = 0; i < 30; i++) {
    rules.step(u, NO_INPUT, STEP);
    for (const b of u.balls) assert.ok(b.x <= boardX(u.hoopX) - BALL_R + 0.01, 'never through the board');
  }
  assert.ok(u.balls.length === 0 || u.balls[0].vx < 0, 'it came back');
  // Up through the rim from under it: never a basket on the way back down
  const w = rules.create(9);
  put(w, HOOP_X, RIM_Y + 20, 0, -230);
  for (let i = 0; i < 120; i++) rules.step(w, NO_INPUT, STEP);
  assert.equal(w.baskets, 0);
});

test('the last ten seconds every basket is three', () => {
  const s = rules.create(10);
  s.t = ROUND - LATE - 0.5;
  put(s, HOOP_X, RIM_Y - 30, 0, 0);
  for (let i = 0; i < 60 && !s.baskets; i++) rules.step(s, NO_INPUT, STEP);
  assert.equal(rules.score(s), POINTS, 'still two just before');
  // (the hoop held still, so the ball dropped on it goes in)
  const t = rules.create(10);
  t.t = ROUND - LATE + 0.5;
  t.dir = 0;
  assert.equal(hoopAt(t, t.t), HOOP_X);
  put(t, HOOP_X, RIM_Y - 30, 0, 0);
  for (let i = 0; i < 60 && !t.baskets; i++) rules.step(t, NO_INPUT, STEP);
  assert.equal(t.baskets, 1);
  assert.equal(rules.score(t), LATE_POINTS);
  // The late seconds' start is a chip of its own
  const u = rules.create(11);
  let power = 0;
  for (let i = 0; i < 60 * (ROUND - LATE + 1); i++) (rules.step(u, NO_INPUT, STEP), (power += u.ev.filter((e) => e === 'power').length));
  assert.equal(power, 1);
});

test('the hoop holds still for twenty seconds, then slides, within its reach', () => {
  const s = rules.create(12);
  const xs: number[] = [];
  for (let i = 0; i < 60 * ROUND; i++) (rules.step(s, NO_INPUT, STEP), xs.push(s.hoopX));
  const early = xs.slice(0, 60 * SLIDE_AT - 2);
  assert.ok(early.every((x) => x === HOOP_X));
  const late = xs.slice(60 * SLIDE_AT + 2);
  assert.ok(Math.max(...late) - Math.min(...late) > SLIDE, 'it slides both ways');
  assert.ok(late.every((x) => Math.abs(x - HOOP_X) <= SLIDE + 1e-9));
  assert.ok(boardX(HOOP_X + SLIDE) < rules.w - 8, 'the board stays in the machine');
});

test('a simple player passes the mark on average, and the score only goes up', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const got: number[] = [];
  for (const seed of seeds) {
    const { s, n, scores } = play(seed, 60 * 60);
    assert.ok(rules.over(s), `seed ${seed} still going after ${n} steps`);
    for (let i = 1; i < scores.length; i++) assert.ok(scores[i] >= scores[i - 1], 'the score only goes up');
    got.push(rules.score(s));
  }
  const avg = got.reduce((a, b) => a + b, 0) / got.length;
  assert.ok(avg >= MARK + 10 && avg <= 80, `average ${avg}: ${got.join(' ')}`);
  assert.ok(Math.min(...got) >= MARK - 10, `the worst ${Math.min(...got)}`);
});

test('a player who never presses scores nothing, and the clock still ends the run', () => {
  for (const seed of [1, 2, 3]) {
    const { s, n } = play(seed, 60 * 60, true);
    assert.ok(rules.over(s));
    assert.ok(n <= Math.ceil(ROUND * 60) + 1, `over at the buzzer (${n} steps)`);
    assert.equal(rules.score(s), 0);
    assert.equal(s.shots, 0);
    assert.equal(s.hud, '0:00');
  }
});

test('no shot after the buzzer; a ball still up counts, and the run ends when it lands', () => {
  const s = rules.create(13);
  s.t = ROUND - 0.05;
  s.dir = 0;
  put(s, HOOP_X, RIM_Y - 40, 0, 0);
  for (let i = 0; i < 10; i++) rules.step(s, keys({ pressed: true, action: true }), STEP);
  assert.ok(s.t >= ROUND && !rules.over(s), 'still a ball up');
  assert.ok(!s.charging && s.shots === 0, 'no shot after the buzzer');
  for (let i = 0; i < 120 && !rules.over(s); i++) rules.step(s, keys({ pressed: true, action: true }), STEP);
  assert.ok(rules.over(s));
  assert.equal(rules.score(s), LATE_POINTS);
  const was = snap({ ...s, ev: [] });
  rules.step(s, keys({ pressed: true, action: true, left: true }), STEP);
  assert.equal(snap(s), was, 'over is over');
});

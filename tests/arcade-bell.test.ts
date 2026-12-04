/*
 * Bell Ringer's rules (arcade-bell.ts, the skill alley's `bell` machine): the same seed and presses give the same run,
 * the needle runs up and down the meter faster each swing, a swing only on a press, the sweet spot rings the bell for
 * its hundred, a swing short of it scores by its power, five swings end the run, a simple player passes the mark on
 * average, a still one never swings and scores nothing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, arcadeRng, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import { BELL_POINTS, RING, SWEET, SWINGS, SWING_POINTS, needleSpeed, pointsOf, powerOf, rules, type State } from '../src/scripts/city3d/arcade-bell';

const MARK = cabinet('bell').mark;
const swing = { ...NO_INPUT, action: true, pressed: true };

/** A simple player: once the needle's within `win` of the sweet spot it presses, a step or two late (its own seed's) */
function bot(seed: number, win = 0.03) {
  const r = arcadeRng(seed * 7 + 1);
  let due = -1;
  return (s: State): ArcadeInput => {
    if (s.phase !== 'aim') return (due = -1), NO_INPUT;
    if (due < 0 && Math.abs(s.needle - SWEET) < win) due = r() < 0.5 ? 2 : 1;
    else if (due > 0 && --due === 0) return (due = -1), swing;
    return NO_INPUT;
  };
}

function play(seed: number, still = false, limit = 60 * 120): { s: State; n: number; scores: number[] } {
  const s = rules.create(seed);
  const b = bot(seed);
  const scores: number[] = [];
  let n = 0;
  for (; n < limit && !rules.over(s); n++) {
    rules.step(s, still ? NO_INPUT : b(s), STEP);
    scores.push(rules.score(s));
  }
  return { s, n, scores };
}

/** The state without its generator, to compare two runs */
const snap = (s: State) => JSON.stringify({ ...s, rng: null });
/** Steps until the puck's back down and the next swing's up (or the run's over), its sounds gathered */
function settle(s: State): string[] {
  const ev: string[] = [];
  for (let i = 0; i < 600 && s.phase !== 'aim' && !s.over; i++) (rules.step(s, NO_INPUT, STEP), ev.push(...s.ev));
  return ev;
}
/** A swing with the needle where it's wanted as the press lands */
function swingAt(s: State, needle: number): string[] {
  s.run = needle - needleSpeed(s.swing) * STEP;
  rules.step(s, swing, STEP);
  return [...s.ev, ...settle(s)];
}

test('the field and the contract', () => {
  assert.equal(rules.w, 128);
  assert.equal(rules.h, 192);
  const s = rules.create(1);
  assert.ok(!s.over && !rules.over(s));
  assert.equal(rules.score(s), 0);
  assert.equal(s.hud, 'Swing 1/5');
  assert.equal(s.phase, 'aim');
  assert.deepEqual(s.ev, []);
});

test('the same seed and presses give the same run; dt of nothing or too much is taken', () => {
  const a = play(42);
  const b = play(42);
  assert.equal(snap(a.s), snap(b.s));
  assert.deepEqual(a.scores, b.scores);
  const s = rules.create(9);
  for (let i = 0; i < 30; i++) rules.step(s, NO_INPUT, STEP);
  const was = snap(s);
  rules.step(s, swing, 0);
  rules.step(s, swing, -1);
  rules.step(s, swing, NaN);
  assert.equal(snap(s), was, 'no time, no change');
  const t0 = s.t;
  for (let i = 0; i < 50; i++) rules.step(s, i % 9 === 0 ? swing : NO_INPUT, 0.5);
  assert.ok(s.t <= t0 + 50 * 0.05 + 1e-9, 'a long frame is taken a short step at most');
  assert.ok(Number.isFinite(s.points) && s.puck >= 0 && s.puck <= 1);
});

test('the needle runs up and down the meter, faster each swing', () => {
  const s = rules.create(3);
  let lo = 1;
  let hi = 0;
  let turns = 0;
  let last = s.needle;
  let up = true;
  for (let i = 0; i < 60 * 4; i++) {
    rules.step(s, NO_INPUT, STEP);
    assert.ok(s.needle >= 0 && s.needle <= 1);
    lo = Math.min(lo, s.needle);
    hi = Math.max(hi, s.needle);
    if (s.needle < last === up) (turns++, (up = !up));
    last = s.needle;
  }
  assert.ok(lo < 0.05 && hi > 0.95, 'it runs the meter end to end');
  assert.ok(turns >= 2, 'up and down');
  for (let i = 1; i < SWINGS; i++) assert.ok(needleSpeed(i) > needleSpeed(i - 1));
});

test('a swing only on a press, and not while the puck is up', () => {
  const s = rules.create(4);
  for (let i = 0; i < 60 * 3; i++) rules.step(s, { ...NO_INPUT, action: true }, STEP);
  assert.equal(s.swing, 0, 'the button held is no swing');
  assert.equal(s.phase, 'aim');
  rules.step(s, swing, STEP);
  assert.equal(s.swing, 1);
  assert.equal(s.phase, 'fly');
  assert.deepEqual(s.ev, ['blip']);
  assert.equal(s.hud, 'Swing 1/5');
  for (let i = 0; i < 10; i++) rules.step(s, swing, STEP);
  assert.equal(s.swing, 1, 'pressed again mid-flight: nothing');
  settle(s);
  assert.equal(s.phase, 'aim');
  assert.equal(s.hud, 'Swing 2/5');
});

test('the sweet spot rings the bell for its hundred; short of it scores by its power', () => {
  assert.equal(powerOf(SWEET, 0.5), 1);
  assert.equal(pointsOf(1), BELL_POINTS);
  assert.equal(pointsOf(RING), BELL_POINTS);
  assert.equal(pointsOf(0.9), Math.round(0.9 * SWING_POINTS));
  assert.equal(powerOf(0, 0.5), 0);
  assert.ok(powerOf(1, 0.5) < RING, 'the very top is past the sweet spot');
  const s = rules.create(5);
  const ev = swingAt(s, SWEET);
  assert.equal(s.points, BELL_POINTS);
  assert.equal(s.bells, 1);
  assert.ok(ev.includes('score') && ev.includes('hit'), `rang and landed (${ev.join(' ')})`);
  assert.deepEqual(s.results, [BELL_POINTS]);
  // Off the sweet spot: short of the bell, its power's points
  const ev2 = swingAt(s, SWEET - 0.1);
  assert.ok(!ev2.includes('score'));
  assert.ok(s.results[1] < BELL_POINTS && s.results[1] > 50, `a near one (${s.results[1]})`);
  // At the meter's foot: nothing
  swingAt(s, 0.02);
  assert.equal(s.results[2], 0);
  assert.equal(s.bells, 1);
});

test('five swings end the run, and over is over', () => {
  const s = rules.create(6);
  for (let i = 0; i < SWINGS; i++) swingAt(s, SWEET);
  assert.ok(s.over && rules.over(s));
  assert.equal(rules.score(s), SWINGS * BELL_POINTS);
  assert.equal(s.hud, 'Swing 5/5');
  rules.step(s, NO_INPUT, STEP);
  const was = snap(s);
  rules.step(s, swing, STEP);
  assert.equal(snap(s), was);
});

test('a simple player passes the mark on average, in bounded time; a still one never swings', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  let sum = 0;
  const all: number[] = [];
  for (const seed of seeds) {
    const { s, n, scores } = play(seed);
    assert.ok(rules.over(s), `seed ${seed} over in ${n} steps`);
    assert.equal(s.results.length, SWINGS);
    for (let i = 1; i < scores.length; i++) assert.ok(scores[i] >= scores[i - 1], 'the score only goes up');
    sum += rules.score(s);
    all.push(rules.score(s));
    const still = play(seed, true, 60 * 60);
    assert.ok(!rules.over(still.s), 'no swing, no end');
    assert.equal(still.s.swing, 0);
    assert.equal(rules.score(still.s), 0);
  }
  const avg = sum / seeds.length;
  assert.ok(avg >= MARK && avg <= SWINGS * BELL_POINTS, `average ${avg} (${all.join(' ')})`);
});

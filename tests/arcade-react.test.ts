/*
 * Flash Wall's rules (arcade-react.ts, the skill alley's `react` machine): the same seed and keys give the same round,
 * the cursor moves a button a press (repeating while held) and stays on the wall, a lit button hit scores (more when
 * fast), a dark one breaks the run, a run of five pays its bonus, a light missed breaks it too, the lights come
 * thicker and shorter as the round goes, a simple player passes the mark, a still one scores nothing, the clock ends it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  COLS,
  FAST,
  FAST_POINTS,
  HIT_POINTS,
  LIFE_END,
  LIFE_START,
  REPEAT,
  ROUND,
  ROWS,
  RUN_BONUS,
  RUN_POINTS,
  lifeAt,
  rules,
  type State,
} from '../src/scripts/city3d/arcade-react';

const MARK = cabinet('react').mark;
const keys = (k: Partial<ArcadeInput>): ArcadeInput => ({ ...NO_INPUT, ...k });
const hit = keys({ action: true, pressed: true });

/** A simple player: steers for the nearest lit button (across first, then up or down), presses on it */
function bot(s: State): ArcadeInput {
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < s.lit.length; i++) {
    if (s.lit[i] <= 0) continue;
    const d = Math.abs((i % COLS) - s.cx) + Math.abs(Math.floor(i / COLS) - s.cy);
    if (d < bd) (bd = d), (best = i);
  }
  if (best < 0) return NO_INPUT;
  const tx = best % COLS;
  const ty = Math.floor(best / COLS);
  if (tx === s.cx && ty === s.cy) return hit;
  if (tx !== s.cx) return keys({ left: tx < s.cx, right: tx > s.cx });
  return keys({ up: ty < s.cy, down: ty > s.cy });
}

function play(seed: number, still = false, watch?: (s: State) => void): { s: State; n: number; scores: number[] } {
  const s = rules.create(seed);
  const scores: number[] = [];
  let n = 0;
  for (; n < 60 * 60 && !rules.over(s); n++) {
    rules.step(s, still ? NO_INPUT : bot(s), STEP);
    scores.push(rules.score(s));
    watch?.(s);
  }
  return { s, n, scores };
}

/** The state without its generator, to compare two runs */
const snap = (s: State) => JSON.stringify({ ...s, rng: null });
/** A light lit on the cursor's button, `gone` of its time gone */
function light(s: State, gone: number, life = 1.2): void {
  const i = s.cy * COLS + s.cx;
  s.life[i] = life;
  s.lit[i] = life * (1 - gone);
}
/** A state with no waves coming (to test the scoring alone) */
function quiet(seed = 1): State {
  const s = rules.create(seed);
  s.next = 1e9;
  return s;
}

test('the field and the contract', () => {
  assert.equal(rules.w, 160);
  assert.equal(rules.h, 172);
  const s = rules.create(1);
  assert.ok(!s.over && !rules.over(s));
  assert.equal(rules.score(s), 0);
  assert.equal(s.hud, '0:30');
  assert.deepEqual(s.ev, []);
  assert.equal(s.lit.length, COLS * ROWS);
  assert.ok(s.lit.every((v) => v === 0), 'the wall starts dark');
  assert.ok(s.cx >= 0 && s.cx < COLS && s.cy >= 0 && s.cy < ROWS);
});

test('the same seed and keys give the same round; dt of nothing or too much is taken', () => {
  const a = play(42);
  const b = play(42);
  assert.equal(snap(a.s), snap(b.s));
  assert.deepEqual(a.scores, b.scores);
  assert.notEqual(snap(play(43).s), snap(a.s), 'another seed, another round');
  const s = rules.create(9);
  for (let i = 0; i < 90; i++) rules.step(s, NO_INPUT, STEP);
  rules.step(s, NO_INPUT, STEP);
  const was = snap(s);
  rules.step(s, hit, 0);
  rules.step(s, hit, -1);
  rules.step(s, hit, NaN);
  assert.equal(snap(s), was, 'no time, no change');
  const t0 = s.t;
  for (let i = 0; i < 100; i++) rules.step(s, keys({ right: i % 7 < 3, up: i % 5 < 2, pressed: i % 4 === 0 }), 0.5);
  assert.ok(s.t <= t0 + 100 * 0.05 + 1e-9, 'a long frame is taken a short step at most');
  assert.ok(Number.isFinite(s.points) && s.lit.every(Number.isFinite));
});

test('the cursor moves a button a press, repeats while held, and stays on the wall', () => {
  const s = quiet();
  const x = s.cx;
  rules.step(s, keys({ right: true }), STEP);
  assert.equal(s.cx, x + 1, 'a press moves it at once');
  for (let i = 0; i < Math.floor(REPEAT / STEP) - 2; i++) rules.step(s, keys({ right: true }), STEP);
  assert.equal(s.cx, x + 1, 'held, it waits');
  for (let i = 0; i < 4; i++) rules.step(s, keys({ right: true }), STEP);
  assert.equal(s.cx, x + 2, 'then repeats');
  rules.step(s, NO_INPUT, STEP);
  rules.step(s, keys({ left: true }), STEP);
  assert.equal(s.cx, x + 1, 'let go and pressed again, it moves at once');
  // Across held, up and down wait
  const y = s.cy;
  rules.step(s, NO_INPUT, STEP);
  rules.step(s, keys({ right: true, up: true }), STEP);
  assert.equal(s.cy, y);
  // Held any way for long, it stays on the wall
  const dirs: Partial<ArcadeInput>[] = [{ left: true }, { right: true }, { up: true }, { down: true }, { up: true, left: true }, { down: true, right: true }];
  for (const d of dirs) {
    for (let i = 0; i < 120; i++) {
      rules.step(s, keys(d), STEP);
      assert.ok(s.cx >= 0 && s.cx < COLS && s.cy >= 0 && s.cy < ROWS, `on the wall at ${s.cx},${s.cy}`);
    }
  }
  assert.equal(s.cx, COLS - 1, 'it reached the far side');
  assert.equal(s.cy, ROWS - 1, 'and up and down waited while across was held');
});

test('a hit: a fast one scores more, a slow one less; a dark button breaks the run and costs nothing', () => {
  const s = quiet();
  light(s, 0.1);
  rules.step(s, hit, STEP);
  assert.equal(s.points, HIT_POINTS + FAST_POINTS);
  assert.deepEqual(s.ev, ['score']);
  assert.equal(s.fast, 1);
  assert.ok(s.lit.every((v) => v === 0), 'the light goes out');
  light(s, FAST + 0.1);
  rules.step(s, hit, STEP);
  assert.equal(s.points, 2 * HIT_POINTS + FAST_POINTS);
  assert.deepEqual(s.ev, ['hit']);
  assert.equal(s.run, 2);
  rules.step(s, hit, STEP);
  assert.equal(s.points, 2 * HIT_POINTS + FAST_POINTS, 'a dark button costs nothing');
  assert.deepEqual(s.ev, ['blip']);
  assert.equal(s.run, 0, 'but breaks the run');
  rules.step(s, NO_INPUT, STEP);
  assert.deepEqual(s.ev, [], 'the sounds are the step’s own');
});

test('a run of five pays its bonus, and a light missed breaks the run', () => {
  const s = quiet();
  for (let k = 1; k <= RUN_BONUS * 2; k++) {
    light(s, 0.5);
    rules.step(s, hit, STEP);
    assert.equal(s.ev.includes('power'), k % RUN_BONUS === 0, `the bonus on hit ${k}`);
  }
  assert.equal(s.points, RUN_BONUS * 2 * HIT_POINTS + 2 * RUN_POINTS);
  // A light let fade: missed, and the run's gone
  light(s, 0.95);
  let lost = false;
  for (let i = 0; i < 30; i++) {
    rules.step(s, NO_INPUT, STEP);
    lost ||= s.ev.includes('lose');
  }
  assert.ok(lost);
  assert.equal(s.missed, 1);
  assert.equal(s.run, 0);
  assert.equal(s.points, RUN_BONUS * 2 * HIT_POINTS + 2 * RUN_POINTS, 'a miss costs no points');
});

test('the lights come on away from the cursor, thicker and shorter as the round goes', () => {
  assert.equal(lifeAt(0), LIFE_START);
  assert.equal(lifeAt(ROUND), LIFE_END);
  let most = 0;
  let early = 0;
  let late = Infinity;
  const s = rules.create(7);
  let was = s.lit.slice();
  for (let n = 0; !rules.over(s); n++) {
    rules.step(s, NO_INPUT, STEP);
    most = Math.max(most, s.lit.filter((v) => v > 0).length);
    for (let i = 0; i < s.lit.length; i++) {
      if (s.lit[i] > 0 && was[i] <= 0) {
        assert.notEqual(i, s.cy * COLS + s.cx, 'not under the cursor');
        if (s.t < 5) early = Math.max(early, s.life[i]);
        if (s.t > ROUND - 5) late = Math.min(late, s.life[i]);
      }
    }
    was = s.lit.slice();
  }
  assert.ok(most >= 3, `three at once by the end (${most})`);
  assert.ok(early > 1.4 && late < 1, `long at first (${early}), short at the end (${late})`);
});

test('a simple player passes the mark on average; a still one scores nothing; the clock ends it', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const end = Math.ceil(ROUND / STEP) + 2;
  let sum = 0;
  const all: number[] = [];
  for (const seed of seeds) {
    const { s, n, scores } = play(seed);
    assert.ok(rules.over(s) && n <= end, `seed ${seed} over in ${n} steps`);
    for (let i = 1; i < scores.length; i++) assert.ok(scores[i] >= scores[i - 1], 'the score only goes up');
    sum += rules.score(s);
    all.push(rules.score(s));
    const still = play(seed, true);
    assert.ok(rules.over(still.s) && still.n <= end);
    assert.equal(rules.score(still.s), 0);
    assert.equal(still.s.hud, '0:00');
  }
  const avg = sum / seeds.length;
  assert.ok(avg >= MARK && avg <= 75, `average ${avg} (${all.join(' ')})`);
});

test('over is over', () => {
  const { s } = play(3);
  assert.ok(s.over);
  assert.ok(s.lit.every((v) => v === 0), 'the wall goes dark');
  rules.step(s, NO_INPUT, STEP);
  const was = snap(s);
  rules.step(s, keys({ right: true, pressed: true }), STEP);
  assert.equal(snap(s), was);
});

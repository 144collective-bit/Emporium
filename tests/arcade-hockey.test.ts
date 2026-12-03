/*
 * Air Hockey's rules (arcade-hockey.ts, the arcade's `hockey` floor game): the same seed and keys give the same run,
 * your mallet stays in its half and the rink, the puck stays on the rink but for a goal, a goal's counted and the puck
 * laid again, a simple player beats the machine, a still one loses nil to seven, first to seven ends it, the score.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  BOTTOM,
  GOAL_DEPTH,
  GOAL_POINTS,
  GOAL_X0,
  GOAL_X1,
  HOLD,
  HOME,
  MALLET_R,
  MARGIN_POINTS,
  MID,
  PUCK_MAX,
  PUCK_R,
  TOP,
  W,
  WIN,
  WIN_POINTS,
  inRink,
  rules,
  type State,
} from '../src/scripts/city3d/arcade-hockey';

const MARK = cabinet('hockey').mark;
const keys = (k: Partial<ArcadeInput>): ArcadeInput => ({ ...NO_INPUT, ...k });

/** A simple player: gets below the puck (round it if it's above), then drives up through it; back home while it's away */
function bot(s: State): ArcadeInput {
  const p = s.puck;
  const m = s.me;
  let tx: number;
  let ty: number;
  if (p.y > MID - 6) {
    const reach = PUCK_R + MALLET_R;
    if (m.y > p.y + 4 && Math.abs(m.x - p.x) < 7) (tx = p.x + (W / 2 - p.x) * 0.15), (ty = p.y - 10);
    else if (m.y > p.y + 4) (tx = p.x), (ty = p.y + reach + 4);
    else (tx = p.x + (m.x >= p.x ? 1 : -1) * (reach + 6)), (ty = p.y + reach + 6);
  } else (tx = W / 2 + (p.x - W / 2) * 0.4), (ty = BOTTOM - HOME);
  return keys({ left: tx < m.x - 1.5, right: tx > m.x + 1.5, up: ty < m.y - 1.5, down: ty > m.y + 1.5 });
}

function play(seed: number, steps: number, still = false, watch?: (s: State) => void): { s: State; n: number; scores: number[] } {
  const s = rules.create(seed);
  const scores: number[] = [];
  let n = 0;
  for (; n < steps && !rules.over(s); n++) {
    rules.step(s, still ? NO_INPUT : bot(s), STEP);
    scores.push(rules.score(s));
    watch?.(s);
  }
  return { s, n, scores };
}

/** The state without its generator, to compare two runs */
const snap = (s: State) => JSON.stringify({ ...s, rng: null });

test('the field and the contract', () => {
  assert.equal(rules.w, 144);
  assert.equal(rules.h, 216);
  const s = rules.create(1);
  assert.equal(s.you, 0);
  assert.equal(s.cpu, 0);
  assert.ok(!s.over && !rules.over(s));
  assert.equal(rules.score(s), 0);
  // You start with the puck, at rest in your half
  assert.ok(s.puck.y > MID && s.puck.vx === 0 && s.puck.vy === 0);
  assert.ok(inRink(s.puck.x, s.puck.y, PUCK_R));
  // A win scores over the arcade's mark
  assert.ok(WIN * GOAL_POINTS + WIN_POINTS >= MARK);
});

test('the same seed and keys give the same run; dt of nothing or too much is taken', () => {
  const a = play(42, 60 * 60 * 2);
  const b = play(42, 60 * 60 * 2);
  assert.equal(snap(a.s), snap(b.s));
  assert.deepEqual(a.scores, b.scores);
  const c = play(43, 60 * 60 * 2);
  assert.notEqual(snap(a.s), snap(c.s), 'another seed, another run');
  const s = rules.create(9);
  const was = snap(s);
  rules.step(s, keys({ up: true }), 0);
  rules.step(s, keys({ up: true }), -1);
  rules.step(s, keys({ up: true }), NaN);
  assert.equal(snap(s), was, 'no time, no change');
  for (let i = 0; i < 200; i++) rules.step(s, keys({ up: i % 40 < 20, left: i % 30 < 15, right: i % 30 >= 15 }), 0.05);
  assert.ok([s.puck.x, s.puck.y, s.me.x, s.me.y, s.bot.x, s.bot.y].every(Number.isFinite));
  assert.ok(inRink(s.puck.x, s.puck.y, PUCK_R - 0.01));
});

test('your mallet stays in your half and the rink, held any way', () => {
  const s = rules.create(5);
  const dirs: Partial<ArcadeInput>[] = [{ up: true }, { down: true }, { left: true }, { right: true }, { up: true, left: true }, { up: true, right: true }, { down: true, left: true }, { down: true, right: true }];
  for (const d of dirs) {
    for (let i = 0; i < 90; i++) {
      rules.step(s, keys(d), i % 3 ? STEP : 0.05);
      assert.ok(s.me.y >= MID + MALLET_R - 1e-9, 'not over the centre line');
      assert.ok(inRink(s.me.x, s.me.y, MALLET_R - 1e-6), `in the rink at ${s.me.x},${s.me.y}`);
      assert.ok(s.bot.y <= MID - MALLET_R + 1e-9 && inRink(s.bot.x, s.bot.y, MALLET_R - 1e-6), "the machine's in its own");
    }
  }
  // It eases up to speed: a step's move from rest is short
  const t = rules.create(6);
  const x = t.me.x;
  rules.step(t, keys({ left: true }), STEP);
  assert.ok(x - t.me.x > 0 && x - t.me.x < 1);
});

test('the puck stays on the rink but for a goal, and never goes faster than its cap', () => {
  for (const seed of [1, 2, 3, 4]) {
    let goals = 0;
    play(seed, 60 * 60 * 3, false, (s) => {
      const g = s.you + s.cpu;
      if (g !== goals) {
        goals = g;
        return;
      }
      const p = s.puck;
      assert.ok(Math.hypot(p.vx, p.vy) <= PUCK_MAX + 1e-6);
      if (inRink(p.x, p.y, PUCK_R - 0.01)) return;
      // Off the rink's floor only into a goal's mouth: between its posts, clear of them, no deeper than a goal
      const at = `off the rink at ${p.x},${p.y}`;
      assert.ok(p.x > GOAL_X0 && p.x < GOAL_X1, at);
      for (const x of [GOAL_X0, GOAL_X1]) for (const y of [TOP, BOTTOM]) assert.ok(Math.hypot(p.x - x, p.y - y) >= PUCK_R - 0.01, at);
      assert.ok(p.y >= TOP - GOAL_DEPTH && p.y <= BOTTOM + GOAL_DEPTH, at);
      if (p.y < TOP || p.y > BOTTOM) assert.ok(p.x >= GOAL_X0 + PUCK_R - 0.01 && p.x <= GOAL_X1 - PUCK_R + 0.01, at);
    });
  }
});

test('a puck fired at a board comes back, and it never tunnels through one at top speed', () => {
  const s = rules.create(7);
  s.puck = { x: 20, y: MID + 20, vx: -PUCK_MAX, vy: 0 };
  for (let i = 0; i < 3; i++) rules.step(s, NO_INPUT, 0.05);
  assert.ok(s.puck.vx > 0 && s.puck.vx < PUCK_MAX, 'off the side board, a little slower');
  assert.ok(inRink(s.puck.x, s.puck.y, PUCK_R - 0.01));
  // Into the end board beside the goal: back off it
  const t = rules.create(8);
  t.me.x = 120;
  t.puck = { x: 22, y: BOTTOM - 40, vx: 0, vy: PUCK_MAX };
  for (let i = 0; i < 10; i++) rules.step(t, NO_INPUT, 0.05);
  assert.equal(t.cpu, 0);
  assert.ok(t.puck.y < BOTTOM && inRink(t.puck.x, t.puck.y, PUCK_R - 0.01));
});

test('a goal is counted, flashed, and the puck laid at rest in the half that let it in', () => {
  const s = rules.create(11);
  // Into the machine's goal: yours
  s.bot.x = 20;
  s.puck = { x: W / 2, y: MID - 40, vx: 0, vy: -200 };
  for (let i = 0; i < 60 && s.you === 0; i++) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.you, 1);
  assert.equal(s.cpu, 0);
  assert.equal(s.scorer, 'you');
  assert.ok(s.flash > 0 && s.wait > 0);
  assert.equal(rules.score(s), GOAL_POINTS);
  assert.ok(s.puck.y < MID && s.puck.vx === 0 && s.puck.vy === 0, "laid in the machine's half");
  // Nothing moves in the pause
  const was = snap({ ...s, wait: 0, t: 0, flash: 0, laid: 0, hit: 0 });
  rules.step(s, keys({ up: true }), STEP);
  assert.equal(snap({ ...s, wait: 0, t: 0, flash: 0, laid: 0, hit: 0 }), was);
  // Into yours: the machine's, laid in your half
  const t = rules.create(12);
  t.me.x = 20;
  t.puck = { x: W / 2, y: MID + 40, vx: 0, vy: 200 };
  for (let i = 0; i < 60 && t.cpu === 0; i++) rules.step(t, NO_INPUT, STEP);
  assert.equal(t.cpu, 1);
  assert.equal(t.scorer, 'cpu');
  assert.equal(rules.score(t), 0);
  assert.ok(t.puck.y > MID && t.puck.vy === 0);
});

test('the puck held in one half too long goes over to the other side', () => {
  const s = rules.create(13);
  assert.ok(s.puck.y > MID);
  for (let i = 0; i < (HOLD + 0.5) * 60; i++) rules.step(s, NO_INPUT, STEP);
  assert.ok(s.puck.y < MID || s.cpu > 0, 'given to the machine');
});

test('a simple player beats the machine on most seeds, within bounded time; the score never goes down', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  let won = 0;
  const lines: string[] = [];
  for (const seed of seeds) {
    const { s, n, scores } = play(seed, 60 * 60 * 20);
    assert.ok(rules.over(s), `seed ${seed} still going after ${n} steps (${s.you}-${s.cpu})`);
    for (let i = 1; i < scores.length; i++) assert.ok(scores[i] >= scores[i - 1], 'the score only goes up');
    lines.push(`${s.you}-${s.cpu}`);
    if (s.you >= WIN) {
      won++;
      assert.equal(rules.score(s), WIN * GOAL_POINTS + WIN_POINTS + MARGIN_POINTS * (s.you - s.cpu));
      assert.ok(rules.score(s) >= MARK);
    }
  }
  assert.ok(won >= seeds.length / 2, `won ${won} of ${seeds.length}: ${lines.join(' ')}`);
});

test('a player who never moves loses nil to seven, in bounded time', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { s, n } = play(seed, 60 * 60 * 20, true);
    assert.ok(rules.over(s), `seed ${seed} still going after ${n} steps (${s.you}-${s.cpu})`);
    assert.equal(s.you, 0);
    assert.equal(s.cpu, WIN);
    assert.equal(rules.score(s), 0);
  }
});

test('first to seven ends the run, and over is over', () => {
  const s = rules.create(21);
  s.you = WIN - 1;
  s.cpu = 3;
  s.bot.x = 20;
  s.puck = { x: W / 2, y: MID - 40, vx: 0, vy: -200 };
  for (let i = 0; i < 60 && !rules.over(s); i++) rules.step(s, NO_INPUT, STEP);
  assert.ok(s.over && rules.over(s));
  assert.equal(s.you, WIN);
  assert.equal(rules.score(s), WIN * GOAL_POINTS + WIN_POINTS + MARGIN_POINTS * (WIN - 3));
  const was = snap(s);
  rules.step(s, keys({ up: true, left: true }), STEP);
  assert.equal(snap(s), was);
});

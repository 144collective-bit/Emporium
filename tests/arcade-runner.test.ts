/*
 * Neon Runner's rules (the arcade's second cabinet, docs/emporium-plan.md Phase 5): src/scripts/city3d/arcade-runner.ts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  BODY,
  COIN_POINTS,
  COYOTE,
  GRAVITY,
  HALF,
  H,
  JUMP_V,
  RUNNER_X,
  SPEED_MAX,
  TOP_MAX,
  TOP_MIN,
  W,
  extend,
  jumpReach,
  rules,
  speedAt,
  type State,
} from '../src/scripts/city3d/arcade-runner';

const MARK = cabinet('runner').mark;
const press: ArcadeInput = { ...NO_INPUT, pressed: true, action: true };
const hold: ArcadeInput = { ...NO_INPUT, action: true };
const tap: ArcadeInput = { ...NO_INPUT, pressed: true };

/** The test player: jumps at a roof's very edge and a little before a box, holding the button on the way up */
function bot(s: State): ArcadeInput {
  if (!s.ground) return { ...NO_INPUT, action: s.vy < 0 };
  const v = s.speed;
  const l = s.x - HALF;
  const rt = s.x + HALF;
  const roof = s.roofs.find((r) => rt > r.x0 && l < r.x1 && Math.abs(r.top - s.y) < 0.5);
  let jump = !!roof && roof.x1 - l <= v * STEP * 1.5;
  for (const b of s.blocks) {
    const d = b.x - rt;
    if (d >= 0 && d <= 0.1 * v + 8 && b.top - b.h < s.y) jump = true;
  }
  return jump ? press : NO_INPUT;
}
/** A run with the bot: its score each step, its end */
function play(seed: number, steps: number) {
  const s = rules.create(seed);
  const scores: number[] = [];
  for (let i = 0; i < steps && !rules.over(s); i++) {
    rules.step(s, bot(s), STEP);
    scores.push(rules.score(s));
  }
  return { s, scores };
}
const snap = (s: State) => JSON.stringify(s);

test('the field and the contract', () => {
  assert.equal(rules.w, 240);
  assert.equal(rules.h, 135);
  assert.equal(W, rules.w);
  assert.equal(H, rules.h);
  const s = rules.create(1);
  assert.ok(!rules.over(s));
  assert.equal(rules.score(s), 0);
  assert.ok(s.ground);
  // Roofs laid past the screen's right edge, all on the field
  assert.ok(s.roofs.at(-1)!.x1 > s.x + W);
  for (const r of s.roofs.slice(1)) assert.ok(r.top >= TOP_MIN && r.top <= TOP_MAX);
});

test('the same seed and the same keys run the same; another seed lays other roofs', () => {
  const a = play(3, 1500).s;
  const b = play(3, 1500).s;
  assert.equal(snap(a), snap(b));
  assert.equal(rules.score(a), rules.score(b));
  // A scripted run of presses and holds too
  const keys = (i: number): ArcadeInput => (i % 47 === 0 ? press : i % 47 < 9 ? hold : NO_INPUT);
  const c = rules.create(11);
  const d = rules.create(11);
  for (let i = 0; i < 900; i++) rules.step(c, keys(i), STEP), rules.step(d, keys(i), STEP);
  assert.equal(snap(c), snap(d));
  assert.notEqual(snap(rules.create(3)), snap(rules.create(4)));
});

test('with no keys the run ends at the first gap', () => {
  for (const seed of [1, 2, 3]) {
    const s = rules.create(seed);
    const first = s.roofs[0].x1;
    let n = 0;
    while (!rules.over(s) && n < 600) rules.step(s, NO_INPUT, STEP), n++;
    assert.ok(rules.over(s), `seed ${seed} still running`);
    assert.ok(s.end === 'fall' || s.end === 'wall');
    // It got as far as the gap and no further than the next roof
    assert.ok(s.x > first && s.x < first + 200);
    assert.equal(s.jumps, 0);
    // Over is over: a step changes nothing
    const was = snap(s);
    rules.step(s, press, STEP);
    assert.equal(snap(s), was);
  }
});

test('a jump only from a roof (and a moment after its edge, or a press a moment before landing)', () => {
  const s = rules.create(5);
  rules.step(s, NO_INPUT, STEP);
  assert.ok(s.ground);
  rules.step(s, press, STEP);
  assert.ok(s.vy < 0 && !s.ground);
  assert.equal(s.jumps, 1);
  // In the air: a press doesn't jump again
  for (let i = 0; i < 12; i++) rules.step(s, hold, STEP);
  const vy = s.vy;
  rules.step(s, press, STEP);
  assert.ok(Math.abs(s.vy - (vy + GRAVITY * STEP)) < 1e-6, 'pressed in the air: only gravity');
  assert.equal(s.jumps, 1);
  // Back down; a press a few steps before landing jumps as it lands
  const jumped = s.jumps;
  let early = -1;
  for (let n = 0; n < 200 && s.jumps === jumped; n++) {
    const near = early < 0 && s.vy > 0 && s.y + s.vy * STEP * 4 >= s.roofs[0].top;
    if (near) early = n;
    rules.step(s, near ? tap : NO_INPUT, STEP);
    if (near) assert.ok(!s.ground && s.vy > 0, 'not yet');
  }
  assert.ok(early >= 0);
  assert.equal(s.jumps, jumped + 1, 'the buffered press jumps on landing');
  assert.ok(s.vy < 0);

  // Off the first roof's edge with no keys: a press within the coyote time still jumps, one after it doesn't
  const late = (wait: number) => {
    const t = rules.create(5);
    while (t.ground) rules.step(t, NO_INPUT, STEP);
    for (let i = 0; i < wait; i++) rules.step(t, NO_INPUT, STEP);
    rules.step(t, press, STEP);
    return t.jumps;
  };
  assert.equal(late(1), 1);
  assert.equal(late(Math.ceil(COYOTE / STEP) + 3), 0);
});

test('up jumps on its rising edge; holding the button jumps higher than a tap', () => {
  const s = rules.create(8);
  rules.step(s, { ...NO_INPUT, up: true }, STEP);
  assert.equal(s.jumps, 1);
  // Up held on landing doesn't jump again; up let go and pressed again does
  let n = 0;
  while (!(s.ground && s.vy === 0) && n++ < 200) rules.step(s, { ...NO_INPUT, up: true }, STEP);
  rules.step(s, { ...NO_INPUT, up: true }, STEP);
  assert.equal(s.jumps, 1);
  rules.step(s, NO_INPUT, STEP);
  rules.step(s, { ...NO_INPUT, up: true }, STEP);
  assert.equal(s.jumps, 2);

  const apex = (first: ArcadeInput, after: ArcadeInput) => {
    const t = rules.create(8);
    const y0 = t.y;
    rules.step(t, first, STEP);
    let top = t.y;
    for (let i = 0; i < 60; i++) rules.step(t, after, STEP), (top = Math.min(top, t.y));
    return y0 - top;
  };
  const tapped = apex(tap, NO_INPUT);
  const held = apex(press, hold);
  assert.ok(tapped > 6, `a tap rises ${tapped}`);
  assert.ok(held > tapped * 2.5, `held ${held} against a tap's ${tapped}`);
  // Near what the numbers say a full jump rises
  assert.ok(Math.abs(held - (JUMP_V * JUMP_V) / (2 * GRAVITY)) < 4);
  // Let go half way up: in between
  const half = (() => {
    const t = rules.create(8);
    const y0 = t.y;
    rules.step(t, press, STEP);
    let top = t.y;
    for (let i = 0; i < 60; i++) rules.step(t, i < 5 ? hold : NO_INPUT, STEP), (top = Math.min(top, t.y));
    return y0 - top;
  })();
  assert.ok(half > tapped && half < held);
});

test('the world speeds up the further it runs, to its top speed', () => {
  assert.ok(speedAt(0) < speedAt(1000));
  assert.ok(speedAt(1000) < speedAt(3000));
  assert.equal(speedAt(1e6), SPEED_MAX);
  const { s } = play(2, 60 * 30);
  assert.ok(!rules.over(s));
  const v30 = s.speed;
  const early = rules.create(2);
  for (let i = 0; i < 60; i++) rules.step(early, NO_INPUT, STEP);
  assert.ok(v30 > early.speed * 1.4, `${early.speed} then ${v30}`);
});

test('the bot passes the mark on most seeds', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  let passed = 0;
  const report: string[] = [];
  for (const seed of seeds) {
    const s = rules.create(seed);
    let n = 0;
    while (!rules.over(s) && rules.score(s) < MARK && n < 60 * 90) rules.step(s, bot(s), STEP), n++;
    if (rules.score(s) >= MARK) passed++;
    report.push(`${seed}:${rules.score(s)}${rules.over(s) ? `(${s.end})` : ''}@${(n / 60).toFixed(0)}s coins ${s.coins}`);
  }
  assert.ok(passed >= 8, report.join(' '));
});

test('every gap can be jumped at the speed it comes, and every roof landed on', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const s = rules.create(seed);
    extend(s, 30000);
    const roofs = s.roofs.map((r) => ({ ...r }));
    for (let i = 0; i + 1 < roofs.length; i++) {
      const a = roofs[i];
      const b = roofs[i + 1];
      const gap = b.x0 - a.x1;
      const dh = a.top - b.top;
      assert.ok(gap >= 14, `seed ${seed} gap ${gap}`);
      assert.ok(dh <= 20, `seed ${seed} a roof ${dh} higher`);
      // The slowest it's met at, its edge: a full jump carries well over it
      assert.ok(gap - 2 * HALF <= jumpReach(speedAt(a.x1 - RUNNER_X), dh) * 0.7, `seed ${seed} gap ${gap} at ${a.x1}`);
      // And played out: a full jump at the edge's last moment lands on the next roof
      const t = rules.create(seed);
      t.roofs = [{ ...a }, { ...b }];
      t.blocks = s.blocks.filter((k) => k.x >= b.x0 && k.x < b.x1).map((k) => ({ ...k }));
      t.coinList = [];
      t.genX = 1e9;
      t.x = a.x1 + HALF - 0.5;
      t.y = a.top;
      t.vy = 0;
      t.ground = true;
      rules.step(t, press, STEP);
      let n = 0;
      while (!t.ground && !rules.over(t) && n++ < 120) rules.step(t, hold, STEP);
      assert.ok(!rules.over(t), `seed ${seed}: the gap at ${a.x1} (${gap}, up ${dh}) ends the run: ${t.end}`);
      assert.equal(t.y, b.top, `seed ${seed}: landed on the next roof at ${a.x1}`);
      assert.ok(t.x - HALF < b.x1);
    }
    // The boxes: on their roof, low enough to hop
    for (const k of s.blocks) {
      const on = roofs.find((r) => k.x >= r.x0 && k.x + k.w <= r.x1);
      assert.ok(on && on.top === k.top);
      assert.ok(k.h <= 16 && k.h < BODY + 4);
    }
  }
});

test('the score is the distance and the coins, and never goes down', () => {
  const { s, scores } = play(4, 60 * 40);
  for (let i = 1; i < scores.length; i++) assert.ok(scores[i] >= scores[i - 1]);
  assert.ok(s.coins > 0, 'coins picked up');
  assert.ok(rules.score(s) >= s.coins * COIN_POINTS);
  // Steps of any size up to 0.05 s, and none at all, keep it sane
  const t = rules.create(4);
  let last = 0;
  for (let i = 0; i < 400 && !rules.over(t); i++) {
    rules.step(t, bot(t), i % 3 === 0 ? 0.05 : i % 3 === 1 ? 0.031 : 0);
    assert.ok(rules.score(t) >= last);
    last = rules.score(t);
  }
  assert.ok(last > 0);
  const u = rules.create(4);
  const was = snap(u);
  rules.step(u, press, 0);
  rules.step(u, press, -1);
  assert.equal(snap(u), was);
});

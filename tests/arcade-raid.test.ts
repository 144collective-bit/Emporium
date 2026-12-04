/*
 * Star Lanes' rules (arcade-raid.ts, the arcade's `raid` retro cabinet): the same seed and keys give the same run,
 * the ship hops lane by lane and stays in the five, bolts go up their lane two at most, armour takes two hits, a
 * hopper changes lane, a wave cleared pays its bonus, a raider through costs a life, a simple player passes the mark
 * and a still one doesn't, and over is over.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  BOLT_SPEED,
  HOP_DELAY,
  HOP_REPEAT,
  LANES,
  LIVES,
  MAX_BOLTS,
  POINTS,
  REACH,
  SHIP_Y,
  WAVE_BONUS,
  fallSpeed,
  laneX,
  rules,
  waveSize,
  type Kind,
  type Raider,
  type State,
} from '../src/scripts/city3d/arcade-raid';

const MARK = cabinet('raid').mark;
const keys = (k: Partial<ArcadeInput>): ArcadeInput => ({ ...NO_INPUT, ...k });

/** A simple player: to the lane of the lowest raider, and fire when there */
function bot(s: State): ArcadeInput {
  let low: Raider | null = null;
  for (const r of s.raiders) if (!low || r.y > low.y) low = r;
  if (!low) return NO_INPUT;
  let lane = 0;
  for (let i = 1; i < LANES; i++) if (Math.abs(laneX(i) - low.x) < Math.abs(laneX(lane) - low.x)) lane = i;
  return keys({ left: lane < s.lane, right: lane > s.lane, pressed: lane === s.lane });
}

function play(seed: number, steps: number, still = false): { s: State; n: number; scores: number[] } {
  const s = rules.create(seed);
  const scores: number[] = [];
  let n = 0;
  for (; n < steps && !rules.over(s); n++) {
    rules.step(s, still ? NO_INPUT : bot(s), STEP);
    scores.push(rules.score(s));
  }
  return { s, n, scores };
}

/** The state without its generator, to compare two runs (`quiet`: nor the step's sounds) */
const snap = (s: State, quiet = false) => JSON.stringify({ ...s, rng: null, ev: quiet ? null : s.ev });

/** A quiet field to try things on: no wave coming for a while, one raider placed */
function quiet(seed: number, kind: Kind, lane: number, y: number): { s: State; r: Raider } {
  const s = rules.create(seed);
  s.pause = 1000;
  const r: Raider = { kind, lane, x: laneX(lane), y, hp: kind === 'armour' ? 2 : 1, speed: 0, hopAt: 0, hopTo: -1, flash: 0 };
  s.raiders = [r];
  return { s, r };
}

test('the field and the contract', () => {
  assert.equal(rules.w, 128);
  assert.equal(rules.h, 144);
  const s = rules.create(1);
  assert.equal(s.lives, LIVES);
  assert.equal(s.wave, 1);
  assert.equal(s.left, waveSize(1));
  assert.equal(rules.score(s), 0);
  assert.ok(!s.over && !rules.over(s));
  assert.deepEqual(s.ev, []);
  // The lanes fit the field, the ship in the middle one
  assert.ok(laneX(0) > 0 && laneX(LANES - 1) < rules.w);
  assert.equal(s.x, laneX(s.lane));
  assert.ok(SHIP_Y > REACH && SHIP_Y < rules.h);
  // Faster each wave
  for (let n = 1; n < 10; n++) assert.ok(fallSpeed(n + 1) > fallSpeed(n));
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
  rules.step(s, keys({ left: true, pressed: true }), 0);
  rules.step(s, keys({ left: true, pressed: true }), -1);
  rules.step(s, keys({ left: true, pressed: true }), NaN);
  assert.equal(snap(s), was, 'no time, no change');
  for (let i = 0; i < 300; i++) rules.step(s, keys({ left: i % 50 < 20, right: i % 50 >= 30, pressed: i % 7 === 0 }), 0.05);
  assert.ok(Number.isFinite(s.x) && s.raiders.every((r) => Number.isFinite(r.x) && Number.isFinite(r.y)));
});

test('a press hops one lane; held, it repeats after a delay; the ship never leaves the five lanes', () => {
  const s = rules.create(3);
  s.pause = 1000;
  assert.equal(s.lane, 2);
  rules.step(s, keys({ left: true }), STEP);
  assert.equal(s.lane, 1, 'a press, a hop');
  rules.step(s, NO_INPUT, STEP);
  rules.step(s, keys({ right: true }), STEP);
  assert.equal(s.lane, 2);
  // Held: no second hop before the delay, then one each repeat
  let steps = 1;
  for (; (steps + 1) * STEP < HOP_DELAY - 1e-9; steps++) rules.step(s, keys({ right: true }), STEP);
  assert.equal(s.lane, 2, 'not before the delay');
  for (let i = 0; i < 3; i++) rules.step(s, keys({ right: true }), STEP);
  assert.equal(s.lane, 3, 'then again');
  for (let i = 0; i < Math.ceil(HOP_REPEAT / STEP); i++) rules.step(s, keys({ right: true }), STEP);
  assert.equal(s.lane, 4, 'and on repeat');
  for (const dir of [{ right: true }, { left: true }, { right: true }]) {
    for (let i = 0; i < 240; i++) {
      rules.step(s, keys(dir), STEP);
      assert.ok(s.lane >= 0 && s.lane < LANES);
      assert.ok(s.x >= laneX(0) - 1e-9 && s.x <= laneX(LANES - 1) + 1e-9);
    }
    assert.equal(s.lane, dir.right ? LANES - 1 : 0);
  }
  // The ship slides to its lane
  for (let i = 0; i < 30; i++) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.x, laneX(s.lane));
});

test('the button fires a bolt up the lane, two at most in the air', () => {
  const s = rules.create(4);
  s.pause = 1000;
  rules.step(s, keys({ pressed: true }), STEP);
  assert.equal(s.bolts.length, 1);
  assert.ok(s.ev.includes('blip'));
  assert.equal(s.bolts[0].x, laneX(s.lane));
  const y = s.bolts[0].y;
  rules.step(s, NO_INPUT, STEP);
  assert.ok(Math.abs(y - s.bolts[0].y - BOLT_SPEED * STEP) < 1e-9, 'up at its speed');
  for (let i = 0; i < 30; i++) rules.step(s, keys({ pressed: true }), STEP);
  assert.ok(s.bolts.length <= MAX_BOLTS);
  // Held without pressing again: no more bolts
  for (let i = 0; i < 120; i++) rules.step(s, keys({ action: true }), STEP);
  assert.equal(s.bolts.length, 0, 'gone off the top');
});

/** Fires up the ship's lane and waits for the bolt to land or leave */
function shoot(s: State): void {
  rules.step(s, keys({ pressed: true }), STEP);
  for (let i = 0; i < 120 && s.bolts.length; i++) rules.step(s, NO_INPUT, STEP);
}

test('a plain raider takes one hit, an armoured one two (a flash at the first), each its points', () => {
  const p = quiet(5, 'plain', 2, 50);
  shoot(p.s);
  assert.equal(p.s.raiders.length, 0);
  assert.equal(rules.score(p.s), POINTS.plain);

  const a = quiet(5, 'armour', 2, 50);
  rules.step(a.s, keys({ pressed: true }), STEP);
  let hit = false;
  for (let i = 0; i < 120 && a.s.bolts.length; i++) {
    rules.step(a.s, NO_INPUT, STEP);
    if (a.s.ev.includes('hit')) hit = true;
  }
  assert.ok(hit);
  assert.equal(a.s.raiders.length, 1, 'still there after one');
  assert.equal(a.r.hp, 1);
  assert.ok(a.r.flash > 0, 'and flashing');
  assert.equal(rules.score(a.s), 0);
  shoot(a.s);
  assert.equal(a.s.raiders.length, 0);
  assert.equal(rules.score(a.s), POINTS.armour);

  // A bolt up another lane misses
  const m = quiet(5, 'plain', 4, 50);
  shoot(m.s);
  assert.equal(m.s.raiders.length, 1);
});

test('a hopper changes lane partway down', () => {
  const { s, r } = quiet(6, 'hopper', 1, 10);
  r.speed = 30;
  r.hopAt = 40;
  r.hopTo = 2;
  for (let i = 0; i < 60 * 3; i++) rules.step(s, NO_INPUT, STEP);
  assert.equal(r.lane, 2);
  assert.equal(r.hopTo, -1);
  assert.equal(r.x, laneX(2));
  shoot(s);
  assert.equal(rules.score(s), POINTS.hopper);
  // And the seed's hoppers stay in the lanes
  for (const seed of [1, 2, 3]) {
    const t = rules.create(seed);
    t.wave = 6;
    for (let i = 0; i < 60 * 30 && !t.over; i++) {
      rules.step(t, NO_INPUT, STEP);
      for (const q of t.raiders) assert.ok(q.lane >= 0 && q.lane < LANES && q.hopTo < LANES);
    }
  }
});

test('a wave cleared pays its bonus and brings the next, bigger and faster', () => {
  const s = rules.create(7);
  s.left = 0;
  s.pause = 0;
  s.raiders = [];
  s.score = 300;
  rules.step(s, NO_INPUT, STEP);
  assert.equal(rules.score(s), 300 + WAVE_BONUS);
  assert.ok(s.ev.includes('score'));
  assert.equal(s.wave, 2);
  assert.equal(s.left, waveSize(2));
  assert.ok(waveSize(2) > waveSize(1));
  assert.ok(s.pause > 0);
  // Not while a raider's still about
  const t = quiet(7, 'plain', 0, 20);
  t.s.left = 0;
  t.s.pause = 0;
  rules.step(t.s, NO_INPUT, STEP);
  assert.equal(t.s.wave, 1);
});

test('a raider reaching the bottom row bursts there and costs a life; none left, the run is over', () => {
  const { s, r } = quiet(8, 'plain', 3, REACH - 0.5);
  r.speed = 60;
  rules.step(s, NO_INPUT, STEP);
  assert.equal(s.lives, LIVES - 1);
  assert.ok(s.ev.includes('lose'));
  assert.equal(s.raiders.length, 0);
  assert.ok(s.bursts.some((b) => b.low));
  assert.ok(!s.over);
  s.lives = 1;
  s.raiders = [{ ...r, y: REACH - 0.5 }];
  rules.step(s, NO_INPUT, STEP);
  assert.equal(s.lives, 0);
  assert.ok(s.over && rules.over(s));
  const was = snap(s, true);
  rules.step(s, keys({ left: true, pressed: true }), STEP);
  assert.equal(snap(s, true), was, 'over is over');
});

test('a simple player passes the mark on average; the score only goes up', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const got: number[] = [];
  for (const seed of seeds) {
    const { s, scores } = play(seed, 60 * 60 * 5);
    for (let i = 1; i < scores.length; i++) assert.ok(scores[i] >= scores[i - 1], 'the score only goes up');
    assert.ok(s.wave >= 3, `seed ${seed} only reached wave ${s.wave}`);
    got.push(rules.score(s));
  }
  const avg = got.reduce((a, b) => a + b, 0) / got.length;
  assert.ok(avg >= MARK, `average ${avg}: ${got.join(' ')}`);
  assert.ok(avg >= 5000 && avg <= 10000, `average ${avg} in the tuned range: ${got.join(' ')}`);
});

test('a still player loses every life, under the mark', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { s, n } = play(seed, 60 * 60 * 5, true);
    assert.ok(rules.over(s), `seed ${seed} still going after ${n} steps`);
    assert.equal(s.lives, 0);
    assert.ok(rules.score(s) < MARK);
  }
});

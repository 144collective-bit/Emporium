/*
 * Ring Roll's rules (arcade-roll.ts, the skill alley's `roll` ramp): the same seed and keys give the same run, the aim
 * turns and holds in its range, the meter fills only while the button's held and a ball rolls only on its release,
 * a weak roll comes back for nothing, more power lands further up, where a ball settles scores (the rings, the 100
 * pockets, the gutter), nine balls and done, a simple player passes the mark, a still one scores nothing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, arcadeRng, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import {
  AIM_MAX,
  BALLS,
  HUMP_Y,
  LEFT,
  POCKETS,
  POCKET_R,
  POCKET_VALUE,
  RIGHT,
  RINGS,
  SCATTER,
  START,
  holeOf,
  landingOf,
  rules,
  speedOf,
  valueAt,
  type State,
} from '../src/scripts/city3d/arcade-roll';

/** The ramp's mark (arcade.ts `ALLEY_GAMES` 'roll') */
const MARK = cabinet('roll').mark;
const keys = (k: Partial<ArcadeInput>): ArcadeInput => ({ ...NO_INPUT, ...k });

/** The meter's reading (to a quarter of a hundredth) that lands a straight roll nearest a height up the board */
function powerTo(y: number, aim = 0): number {
  let best = 0;
  let bd = Infinity;
  for (let p = 0; p <= 1; p += 0.0025) {
    const l = landingOf(p, aim);
    if (l && Math.abs(l.y - y) < bd) (bd = Math.abs(l.y - y)), (best = p);
  }
  return best;
}
const FIFTY = powerTo(RINGS[RINGS.length - 1].y);

/** A simple player: straight up at the 50, wanting its power give or take a little (`err`, its own seeded hand), and
 * letting go as the meter rises past it */
function bot(seed: number, err = 0.04) {
  const r = arcadeRng(seed * 7919 + 1);
  let want = 0;
  return (s: State): ArcadeInput => {
    if (s.phase !== 'aim') return NO_INPUT;
    if (!s.charging) {
      want = FIFTY + (r() + r() + r() - 1.5) * err * 2;
      return keys({ pressed: true, action: true });
    }
    return keys({ action: s.rising && s.power < want - 0.008 });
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

/** Holds the button for `hold` steps from a press, then lets go */
function roll(s: State, hold: number, aim: Partial<ArcadeInput> = {}): void {
  rules.step(s, keys({ ...aim, pressed: true, action: true }), STEP);
  for (let i = 0; i < hold; i++) rules.step(s, keys({ ...aim, action: true }), STEP);
  rules.step(s, keys(aim), STEP);
}
/** Steps until the ball's done and the next waits (or the run's over) */
function settle(s: State): void {
  for (let i = 0; i < 60 * 10 && s.phase !== 'aim' && !rules.over(s); i++) rules.step(s, NO_INPUT, STEP);
}

test('the field and the contract', () => {
  assert.equal(rules.w, 144);
  assert.equal(rules.h, 216);
  const s = rules.create(1);
  assert.ok(!s.over && !rules.over(s));
  assert.equal(rules.score(s), 0);
  assert.equal(s.phase, 'aim');
  assert.equal(s.hud, 'Ball 1/9');
  assert.deepEqual(s.ev, []);
  assert.ok(BALLS * POCKET_VALUE === 900, 'nine balls, at most 900');
  // The rings nest, the smaller higher up; the pockets in the corners, clear of them
  for (let i = 1; i < RINGS.length; i++) {
    const [a, b] = [RINGS[i - 1], RINGS[i]];
    assert.ok(b.value > a.value && b.r < a.r && b.y < a.y);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) + b.r < a.r, 'inside the one round it');
  }
  for (const p of POCKETS) assert.ok(Math.hypot(p.x - RINGS[0].x, p.y - RINGS[0].y) > RINGS[0].r + POCKET_R);
});

test('the same seed and keys give the same run; dt of nothing or too much is taken', () => {
  const a = play(42, 60 * 40);
  const b = play(42, 60 * 40);
  assert.equal(snap(a.s), snap(b.s));
  assert.deepEqual(a.scores, b.scores);
  const c = play(43, 60 * 40);
  assert.notEqual(snap(a.s), snap(c.s), 'another seed, another run');
  const s = rules.create(9);
  const was = snap(s);
  rules.step(s, keys({ left: true, action: true, pressed: true }), 0);
  rules.step(s, keys({ left: true, action: true, pressed: true }), -1);
  rules.step(s, keys({ left: true, action: true, pressed: true }), NaN);
  assert.equal(snap(s), was, 'no time, no change');
  for (let i = 0; i < 600; i++) rules.step(s, keys({ action: i % 50 < 40, pressed: i % 50 === 0, left: i % 70 < 35, right: i % 70 >= 35 }), 0.05);
  assert.ok([s.x, s.y, s.z, s.total].every(Number.isFinite));
});

test('left and right turn the aim, held in its range', () => {
  const s = rules.create(2);
  rules.step(s, keys({ right: true }), STEP);
  assert.ok(s.aim > 0);
  for (let i = 0; i < 120; i++) rules.step(s, keys({ right: true }), STEP);
  assert.equal(s.aim, AIM_MAX);
  for (let i = 0; i < 240; i++) rules.step(s, keys({ left: true }), STEP);
  assert.equal(s.aim, -AIM_MAX);
  assert.equal(s.phase, 'aim', 'aiming rolls nothing');
  // Aimed right, it goes right
  const t = rules.create(3);
  roll(t, 40, { right: true });
  for (let i = 0; i < 10; i++) rules.step(t, NO_INPUT, STEP);
  assert.ok(t.x > START.x);
});

test('the meter fills while the button is held, rises and falls, and the ball rolls on its release', () => {
  const s = rules.create(4);
  rules.step(s, keys({ pressed: true, action: true }), STEP);
  assert.ok(s.charging && s.phase === 'aim');
  let top = 0;
  let fell = false;
  for (let i = 0; i < 100; i++) {
    const was = s.power;
    rules.step(s, keys({ action: true }), STEP);
    top = Math.max(top, s.power);
    if (s.power < was) fell = true;
    assert.ok(s.power >= 0 && s.power <= 1);
  }
  assert.ok(top > 0.98 && fell, 'up to full and back down');
  assert.equal(s.phase, 'aim', 'nothing rolls while it is held');
  const power = s.power;
  rules.step(s, NO_INPUT, STEP);
  assert.equal(s.phase, 'roll');
  assert.equal(s.thrown, 1);
  assert.ok(s.ev.includes('blip'));
  assert.ok(s.vy < 0 && Math.abs(Math.hypot(s.vx, s.vy) - speedOf(power)) < 5, "up the lane at the meter's speed");
  assert.equal(s.hud, 'Ball 1/9');
});

test('a weak roll comes back down for nothing; more power lands further up the board', () => {
  const s = rules.create(5);
  roll(s, 3);
  settle(s);
  assert.equal(s.scores[0], 0);
  assert.equal(s.landed, null, 'it never made the hump');
  assert.equal(s.hud, 'Ball 2/9');
  // Landings by power: each a little further up, till the back wall throws it back
  let last = Infinity;
  for (let p = 0.4; p <= 0.8; p += 0.05) {
    const l = landingOf(p, 0)!;
    assert.ok(l && l.y < last && l.y < HUMP_Y, `${p}: ${l?.y}`);
    last = l.y;
  }
  assert.equal(landingOf(0.1, 0), null);
});

test('where a ball settles is its score: the smallest ring round it, the pockets, the gutter', () => {
  for (const r of RINGS) assert.equal(valueAt(r.x, r.y + r.r - 1), r.value, `the foot of the ${r.value}`);
  assert.equal(valueAt(RINGS[4].x, RINGS[4].y), 50);
  for (const p of POCKETS) assert.equal(valueAt(p.x, p.y), POCKET_VALUE);
  // Short of the rings, or wide of them low down: the gutter
  assert.equal(valueAt(72, HUMP_Y - 12), 0);
  assert.equal(valueAt(LEFT + 5, 90), 0);
  // Above the rings it runs down into the first it meets; in a top corner clear of the pocket, the gutter
  assert.ok(valueAt(72, 14) > 0);
  assert.equal(valueAt(POCKETS[0].x, POCKETS[0].y - POCKET_R - 1.5), 0);
  // Each hole's inside its own band
  for (const r of RINGS) {
    const h = holeOf(r.value, r.x, r.y);
    assert.equal(valueAt(h.x, h.y), r.value, `the ${r.value}'s hole`);
  }
  for (const p of POCKETS) assert.deepEqual(holeOf(POCKET_VALUE, p.x + 1, p.y), p);
});

test('a ball rolled at a corner pocket can drop in for 100', () => {
  // A pocket's reached by some aim and power (the landing within its catch, less the scatter)
  let found: { p: number; aim: number } | null = null;
  for (let aim = -AIM_MAX; aim <= AIM_MAX && !found; aim += 0.01) {
    for (let p = 0.5; p <= 1 && !found; p += 0.005) {
      const l = landingOf(p, aim);
      if (l && Math.hypot(l.x - POCKETS[0].x, l.y - POCKETS[0].y) < POCKET_R - SCATTER * Math.SQRT2) found = { p, aim };
    }
  }
  assert.ok(found, 'the left pocket is in reach');
  // Rolled at it in a run: 100 on the card
  const s = rules.create(6);
  s.aim = found.aim;
  s.charging = true;
  s.power = found.p;
  rules.step(s, NO_INPUT, STEP);
  settle(s);
  assert.equal(s.scores[0], POCKET_VALUE);
  assert.equal(rules.score(s), POCKET_VALUE);
  assert.equal(s.lit, POCKET_VALUE);
  // A ball laid in a pocket by hand settles there too, whatever the scatter
  for (const seed of [1, 2, 3, 4, 5]) {
    const t = rules.create(seed);
    t.phase = 'air';
    t.x = POCKETS[1].x;
    t.y = POCKETS[1].y;
    t.z = 0.1;
    t.vx = t.vy = 0;
    t.vz = -1;
    for (let i = 0; i < 10 && t.phase === 'air'; i++) rules.step(t, NO_INPUT, STEP);
    assert.equal(t.phase, 'settle');
    assert.equal(t.value, POCKET_VALUE);
  }
});

test('nine balls and the run is over, its score their sum', () => {
  const s = rules.create(7);
  const seen: string[] = [];
  for (let b = 0; b < BALLS; b++) {
    seen.push(s.hud);
    roll(s, 40 + b * 2);
    settle(s);
  }
  assert.deepEqual(seen, Array.from({ length: BALLS }, (_, i) => `Ball ${i + 1}/9`));
  assert.ok(rules.over(s));
  assert.equal(s.scores.length, BALLS);
  assert.equal(rules.score(s), s.scores.reduce((a, b) => a + b, 0));
  const was = snap({ ...s, ev: [] });
  rules.step(s, keys({ pressed: true, action: true }), STEP);
  assert.equal(snap(s), was, 'over is over');
});

test('a simple player passes the mark on average, in bounded time; the score only goes up', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const got: number[] = [];
  for (const seed of seeds) {
    const { s, n, scores } = play(seed, 60 * 60);
    assert.ok(rules.over(s), `seed ${seed} still going after ${n} steps`);
    assert.ok(n < 60 * 40, `nine balls in under forty seconds (${n} steps)`);
    for (let i = 1; i < scores.length; i++) assert.ok(scores[i] >= scores[i - 1]);
    got.push(rules.score(s));
  }
  const avg = got.reduce((a, b) => a + b, 0) / got.length;
  assert.ok(avg >= 350 && avg <= 450, `average ${avg}: ${got.join(' ')}`);
  assert.ok(Math.min(...got) >= MARK, `the worst ${Math.min(...got)}`);
});

test('a player who never presses rolls nothing and scores nothing', () => {
  const { s } = play(1, 60 * 60, true);
  assert.ok(!rules.over(s), 'it waits for the first ball');
  assert.equal(s.phase, 'aim');
  assert.equal(s.thrown, 0);
  assert.equal(rules.score(s), 0);
  assert.ok(RIGHT > LEFT);
});

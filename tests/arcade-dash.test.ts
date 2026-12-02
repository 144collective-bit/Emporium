/*
 * Trench Dash, the arcade's lane dodger (arcade-dash.ts): the same run from the same seed and keys, a lane a press,
 * never a row of traffic across every lane, standing still ends it, a simple player passes the mark, the street
 * speeds up, the score only goes up.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, arcadeRng, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import { LANES, PLAYER_Y, SPIN, VMAX, blocksAll, laneX, reachable, rules, speedAt, type State } from '../src/scripts/city3d/arcade-dash';

const MARK = cabinet('dash').mark;
const press = (dir: 'left' | 'right'): ArcadeInput => ({ ...NO_INPUT, [dir]: true });
/** The state without its generator, to compare */
const snap = (s: State) => JSON.stringify(s);

/** How much street (in pixels of the street going by) before lane `l`'s next vehicle reaches the scooter, at most `cap` */
function room(s: State, l: number, cap: number) {
  let r = cap;
  for (const v of s.vehicles) {
    if (v.lane !== l || v.y - v.h / 2 > PLAYER_Y + 8) continue;
    const gap = PLAYER_Y - 7 - (v.y + v.h / 2);
    if (gap < 0) return -1;
    r = Math.min(r, gap / v.m);
  }
  return r;
}
/** A simple player: heads for the lane with the most room ahead, through lanes with some room, a press at a time */
function bot() {
  let last = NO_INPUT;
  return (s: State): ArcadeInput => {
    if (last.left || last.right || Math.abs(s.x - laneX(s.lane)) > 0.01) return (last = NO_INPUT);
    const rs = Array.from({ length: LANES }, (_, l) => room(s, l, 300));
    let best = s.lane;
    for (const d of [-1, 1])
      for (let l = s.lane + d; l >= 0 && l < LANES && rs[l] > 30; l += d)
        if (rs[l] > rs[best] + 1 || (rs[l] > rs[best] - 1 && Math.abs(l - s.lane) < Math.abs(best - s.lane))) best = l;
    return (last = best < s.lane ? press('left') : best > s.lane ? press('right') : NO_INPUT);
  };
}
/** A player pressing at random */
function masher(seed: number) {
  const r = arcadeRng(seed);
  return (): ArcadeInput => ({ ...NO_INPUT, left: r() < 0.04, right: r() < 0.04 });
}

/** Play a run: each step's checks, until it's over or `max` steps */
function play(seed: number, input: (s: State) => ArcadeInput, max: number, each?: (s: State) => void, dt = STEP) {
  const s = rules.create(seed);
  for (let n = 0; n < max && !rules.over(s); n++) {
    rules.step(s, input(s), dt);
    each?.(s);
  }
  return s;
}

test('the same seed and keys: the same run; another seed, another', () => {
  const a = play(7, masher(3), 3000);
  const b = play(7, masher(3), 3000);
  assert.equal(snap(a), snap(b));
  assert.ok(a.vehicles.length + a.coinsTaken + a.t > 0);
  const c = play(8, masher(3), 3000);
  assert.notEqual(snap(a), snap(c));
});

test('a lane a press: held, it moves once; it slides over; it stays on the street', () => {
  const s = rules.create(1);
  assert.equal(s.lane, 1);
  assert.equal(s.x, laneX(1));
  rules.step(s, press('right'), STEP);
  assert.equal(s.lane, 2);
  assert.ok(s.x > laneX(1) && s.x < laneX(2), 'it slides, not jumps');
  for (let i = 0; i < 30; i++) rules.step(s, press('right'), STEP);
  assert.equal(s.lane, 2, 'held: no more');
  assert.equal(s.x, laneX(2));
  rules.step(s, NO_INPUT, STEP);
  rules.step(s, press('right'), STEP);
  assert.equal(s.lane, 3);
  rules.step(s, NO_INPUT, STEP);
  rules.step(s, press('right'), STEP);
  assert.equal(s.lane, 3, 'the last lane holds');
  for (let i = 0; i < 6; i++) rules.step(s, press('left'), STEP), rules.step(s, NO_INPUT, STEP);
  assert.equal(s.lane, 0);
  for (let i = 0; i < 20; i++) rules.step(s, NO_INPUT, STEP);
  assert.equal(s.x, laneX(0));
  assert.ok(!s.hit);
  // Both at once: they cancel out
  rules.step(s, { ...NO_INPUT, left: true, right: true }, STEP);
  assert.equal(s.lane, 1);
  // Any lane pressed into by anyone stays one of the four
  play(5, masher(9), 4000, (t) => assert.ok(t.lane >= 0 && t.lane < LANES && t.x >= laneX(0) && t.x <= laneX(LANES - 1)));
});

test('never a row of traffic across every lane, nor two in a lane on top of each other', () => {
  for (let seed = 1; seed <= 40; seed++)
    for (const input of [bot(), masher(seed)])
      play(seed, input, 60 * 60, (s) => {
        if (s.hit) return;
        assert.ok(!blocksAll(s.vehicles, s.vehicles.map((v) => v.y), 2), `seed ${seed}: a row across the street at ${s.t.toFixed(2)}s`);
        for (const v of s.vehicles)
          for (const o of s.vehicles) if (o !== v && o.lane === v.lane) assert.ok(Math.abs(o.y - v.y) >= (o.h + v.h) / 2, `seed ${seed}: two on top of each other`);
      });
});

test('a row across the street, and a way round it or not', () => {
  const v = (lane: number, y: number) => ({ lane, kind: 'car' as const, w: 12, h: 20, y, m: 0.5, hue: 0 });
  assert.ok(blocksAll([v(0, 0), v(1, 5), v(2, 10), v(3, 15)], [0, 5, 10, 15], 0));
  assert.ok(!blocksAll([v(0, 0), v(1, 5), v(2, 10), v(3, 40)], [0, 5, 10, 40], 0));
  assert.ok(!blocksAll([v(0, 0), v(1, 5), v(2, 10)], [0, 5, 10], 0));
  // A lane change takes two samples, both lanes clear all the way
  const T = true;
  const F = false;
  assert.ok(reachable([[T, T, T, T], [T, T, T, T], [T, T, T, T], [F, T, T, T]], 0, 2));
  assert.ok(!reachable([[T, T, T, T], [T, T, T, T], [F, T, T, T], [F, T, T, T]], 0, 2), 'left too late');
  assert.ok(!reachable([[T, T, T, T], [T, F, T, T], [F, T, T, T], [F, T, T, T]], 0, 2), 'the lane next to it closed while changing');
  assert.ok(!reachable([[T, T, T, T], [T, T, T, T], [T, T, T, T], [F, F, F, F]], 0, 1), 'a wall');
  assert.ok(!reachable([[F, T, T, T]], 0, 1), 'touched already');
});

test('standing still: the traffic comes down its lane and the run ends, soon', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = play(seed, () => NO_INPUT, 60 * 40 + Math.ceil(SPIN / STEP) + 2);
    assert.ok(rules.over(s), `seed ${seed}: still going at ${s.t.toFixed(1)}s`);
    assert.ok(rules.score(s) < MARK);
  }
});

test('a simple player that heads for the most room passes the mark, most runs', () => {
  const scores = [];
  for (let seed = 1; seed <= 10; seed++) {
    const s = rules.create(seed);
    const go = bot();
    for (let n = 0; n < 60 * 300 && !rules.over(s) && rules.score(s) < MARK; n++) rules.step(s, go(s), STEP);
    scores.push(rules.score(s));
  }
  assert.ok(scores.filter((n) => n >= MARK).length >= 6, `scores ${scores.join(', ')}`);
});

test('the street speeds up, to its top speed', () => {
  assert.ok(speedAt(30) > speedAt(1));
  assert.equal(speedAt(1000), VMAX);
  const s = rules.create(3);
  const go = bot();
  let early = 0;
  for (let n = 0; n < 60 * 40 && !s.hit; n++) {
    rules.step(s, go(s), STEP);
    if (n === 60) early = s.speed;
  }
  assert.ok(s.hit || s.speed > early + 50, `${early} then ${s.speed}`);
});

test('the score only goes up; touched, it holds, spins, then the run is over', () => {
  for (let seed = 1; seed <= 12; seed++) {
    let was = 0;
    let atHit = -1;
    const s = play(seed, seed % 2 ? bot() : masher(seed), 60 * 120, (t) => {
      assert.ok(rules.score(t) >= was);
      was = rules.score(t);
      if (t.hit && atHit < 0) atHit = was;
      if (t.hit) assert.equal(rules.score(t), atHit);
    });
    if (!s.hit) continue;
    assert.ok(rules.over(s));
    assert.ok(s.spin > 0 && s.drift > 0);
    assert.equal(rules.score(s), Math.floor(rules.score(s)));
    // Over is over: more steps change nothing that counts
    rules.step(s, press('left'), STEP);
    assert.equal(rules.score(s), atHit);
  }
});

test('any step up to the frame cap plays fair; none, or a backwards one, does nothing', () => {
  const s = rules.create(4);
  const before = snap(s);
  rules.step(s, press('right'), 0);
  rules.step(s, press('right'), -1);
  assert.equal(snap(s), before);
  for (let seed = 1; seed <= 10; seed++) {
    const t = play(seed, bot(), 20 * 120, (u) => assert.ok(u.hit || !blocksAll(u.vehicles, u.vehicles.map((v) => v.y), 2)), 0.05);
    assert.ok(t.t > 5);
    const idle = play(seed, () => NO_INPUT, 20 * 60, undefined, 0.05);
    assert.ok(rules.over(idle), `seed ${seed}: standing still at the frame cap, still going`);
  }
});

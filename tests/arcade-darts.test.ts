// Darts' rules: 501 against the house and round the clock (docs/emporium-plan.md Phase 8)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AIM_LIMIT,
  CLOCK,
  END,
  REACH,
  RINGS,
  SEGMENTS,
  START,
  TIME,
  VISITS,
  WOBBLE,
  aimFor,
  checkout,
  rules501,
  rulesClock,
  scoreAt,
  type State,
} from '../src/scripts/city3d/arcade-darts';
import { NO_INPUT, STEP, type ArcadeInput, type ArcadeRules } from '../src/scripts/city3d/arcade';

const run = (r: ArcadeRules<State>, s: State, input: (s: State) => ArcadeInput, max = 60 * 60 * 30) => {
  let k = 0;
  for (; k < max && !r.over(s); k++) r.step(s, input(s), STEP);
  return k;
};
/** A player who steers the sight to a target and throws when it's within `tol` of it */
const bot =
  (tol: number, target: (s: State) => { x: number; y: number }) =>
  (s: State): ArcadeInput => {
    if (s.turn !== 'you' || s.phase !== 'aim') return NO_INPUT;
    const t = target(s);
    const [ax, ay] = [t.x - s.aim.x, t.y - s.aim.y];
    return { left: ax < -0.01, right: ax > 0.01, down: ay < -0.01, up: ay > 0.01, action: false, pressed: Math.hypot(t.x - s.sight.x, t.y - s.sight.y) < tol };
  };
/** 501's good player: the house's own checkouts, thrown with care */
const good = (tol: number) =>
  bot(tol, (s) => {
    const c = checkout(s.left.you);
    return aimFor(c.n, c.mult);
  });
/** A player who throws every dart off the board (the sight steered to the top left's corner, past the wire) */
const wide = (s: State): ArcadeInput => ({ ...NO_INPUT, left: true, up: true, pressed: s.phase === 'aim' && Math.hypot(s.sight.x, s.sight.y) > 1.1 });
/** Throws your next dart to land exactly at a point (the scatter put aside by moving the flying dart) */
const throwAt = (s: State, x: number, y: number) => {
  rules501.step(s, { ...NO_INPUT, pressed: true }, STEP);
  assert.equal(s.phase, 'flying');
  Object.assign(s.flying!, { x, y });
  for (let k = 0; k < 60 && s.phase === 'flying'; k++) rules501.step(s, NO_INPUT, STEP);
};
const clockThrowAt = (s: State, x: number, y: number) => {
  rulesClock.step(s, { ...NO_INPUT, pressed: true }, STEP);
  assert.equal(s.phase, 'flying');
  Object.assign(s.flying!, { x, y });
  for (let k = 0; k < 60 && s.phase === 'flying'; k++) rulesClock.step(s, NO_INPUT, STEP);
};
const untilAim = (r: ArcadeRules<State>, s: State, input: (s: State) => ArcadeInput = () => NO_INPUT) => {
  for (let k = 0; k < 60 * 60 && !(s.phase === 'aim' && s.turn === 'you') && s.phase !== 'done'; k++) r.step(s, input(s), STEP);
};

test('the board: the bulls, treble 20 at the top, double 3 at the bottom, nothing off it', () => {
  assert.deepEqual(scoreAt(0, 0), { n: 25, mult: 2, points: 50, bull: 'inner' });
  assert.deepEqual(scoreAt(0.07, 0), { n: 25, mult: 1, points: 25, bull: 'outer' });
  assert.deepEqual(scoreAt(0, 103 / 170), { n: 20, mult: 3, points: 60, bull: null });
  assert.deepEqual(scoreAt(0, -166 / 170), { n: 3, mult: 2, points: 6, bull: null });
  assert.deepEqual(scoreAt(0, 0.4), { n: 20, mult: 1, points: 20, bull: null });
  assert.equal(scoreAt(0, 1.01).mult, 0);
  assert.equal(scoreAt(0.9, -0.9).points, 0);
  assert.equal(scoreAt(NaN, 0).points, 0);
  // (6 to the right, 11 to the left)
  assert.equal(scoreAt(0.5, 0).n, 6);
  assert.equal(scoreAt(-0.5, 0).n, 11);
  assert.ok(RINGS.innerBull < RINGS.outerBull && RINGS.outerBull < RINGS.trebleIn && RINGS.trebleOut < RINGS.doubleIn);
});

test('every segment\'s middle gives its number, clockwise from the top; aimFor round-trips through scoreAt', () => {
  const round: number[] = [];
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10;
    round.push(scoreAt(0.75 * Math.sin(a), 0.75 * Math.cos(a)).n);
  }
  assert.deepEqual(round, [...SEGMENTS]);
  assert.equal(new Set(SEGMENTS).size, 20);
  for (const n of SEGMENTS) {
    for (const mult of [1, 2, 3] as const) {
      const p = aimFor(n, mult);
      assert.deepEqual(scoreAt(p.x, p.y), { n, mult, points: n * mult, bull: null }, `${n} × ${mult}`);
    }
  }
  const b = aimFor(25, 2);
  assert.equal(scoreAt(b.x, b.y).bull, 'inner');
});

test('the sight drifts with no input, stays in reach, and drifts the same from the same seed', () => {
  const a = rules501.create(4);
  const b = rules501.create(4);
  const seen: { x: number; y: number }[] = [];
  for (let k = 0; k < 180; k++) {
    rules501.step(a, NO_INPUT, STEP);
    rules501.step(b, NO_INPUT, STEP);
    seen.push({ ...a.sight });
    assert.deepEqual(a.sight, b.sight);
  }
  const spread = Math.max(...seen.map((p) => Math.hypot(p.x - seen[0].x, p.y - seen[0].y)));
  assert.ok(spread > 0.02, `it drifted ${spread}`);
  for (const p of seen) assert.ok(Math.hypot(p.x, p.y) <= Math.SQRT2 * WOBBLE.max + 1e-9, 'within its wobble of where it was steered');
  assert.notDeepEqual(rules501.create(5).wob, a.wob);
  // (steered hard to an edge for a long while: never past its reach)
  const c = rules501.create(6);
  for (let k = 0; k < 60 * 5; k++) {
    rules501.step(c, { ...NO_INPUT, right: true, down: true }, STEP);
    assert.ok(Math.hypot(c.sight.x, c.sight.y) <= REACH + 1e-9 && Math.hypot(c.aim.x, c.aim.y) <= REACH + 1e-9);
    if (c.phase !== 'aim') break;
  }
});

test('a throw lands near the sight, scores when it lands, and the board keeps it for the visit', () => {
  let far = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = rules501.create(seed);
    for (let k = 0; k < 30; k++) rules501.step(s, NO_INPUT, STEP);
    const at = { ...s.sight };
    rules501.step(s, { ...NO_INPUT, pressed: true }, STEP);
    assert.equal(s.phase, 'flying');
    assert.equal(s.flying!.from, 'you');
    assert.equal(s.left.you, START, 'not scored in the air');
    far = Math.max(far, Math.hypot(s.flying!.x - at.x, s.flying!.y - at.y));
    for (let k = 0; k < 60 && s.phase === 'flying'; k++) rules501.step(s, NO_INPUT, STEP);
    assert.equal(s.darts.length, 1);
    assert.equal(s.left.you, START - scoreAt(s.darts[0].x, s.darts[0].y).points);
    assert.equal(s.phase, 'aim');
  }
  assert.ok(far < 0.15, `the furthest landed ${far} from the sight`);
});

test('501: a visit\'s points come off; three darts and the house throws; the darts cleared for its visit', () => {
  const s = rules501.create(2);
  const t20 = aimFor(20, 3);
  throwAt(s, t20.x, t20.y);
  throwAt(s, t20.x, t20.y);
  assert.match(s.hud, /^You 381 · House 501 · dart 3$/);
  throwAt(s, 0, 0.4);
  assert.equal(s.left.you, 501 - 140);
  assert.equal(s.phase, 'pause');
  assert.equal(s.hud, 'You scored 140');
  assert.equal(s.darts.length, 3);
  assert.equal(s.visits.you, 1);
  for (let k = 0; k < 60 * 2 && s.phase === 'pause'; k++) rules501.step(s, NO_INPUT, STEP);
  assert.equal(s.turn, 'house');
  assert.equal(s.phase, 'house');
  assert.equal(s.hud, 'House to throw');
  assert.equal(s.darts.length, 0);
  // (the house's three darts, then yours again)
  untilAim(rules501, s);
  assert.equal(s.thrown.house, 3);
  assert.equal(s.visits.house, 1);
  assert.ok(s.left.house < START);
  assert.equal(s.turn, 'you');
});

test('501: a bust (under 0, 1 left, or 0 not on a double) puts the visit back; 0 on a double wins', () => {
  const t20 = aimFor(20, 3);
  const d20 = aimFor(20, 2);
  // Under 0
  let s = rules501.create(3);
  s.left.you = s.visit.start = 70;
  throwAt(s, 0, 0.4); // 20, 50 left
  throwAt(s, t20.x, t20.y); // 60: under 0
  assert.equal(s.left.you, 70);
  assert.ok(s.visit.bust);
  assert.equal(s.hud, 'Bust');
  assert.equal(s.phase, 'pause');
  // 1 left
  s = rules501.create(3);
  s.left.you = s.visit.start = 21;
  throwAt(s, 0, 0.4);
  assert.equal(s.left.you, 21);
  assert.equal(s.phase, 'pause');
  // 0 on a single, then on a treble
  s = rules501.create(3);
  s.left.you = s.visit.start = 20;
  throwAt(s, 0, 0.4);
  assert.equal(s.left.you, 20);
  assert.equal(s.winner, null);
  s = rules501.create(3);
  s.left.you = s.visit.start = 60;
  throwAt(s, t20.x, t20.y);
  assert.equal(s.left.you, 60);
  // 0 on a double: a win, over a moment after
  s = rules501.create(3);
  s.left.you = s.visit.start = 60;
  throwAt(s, 0, 0.4);
  throwAt(s, d20.x, d20.y);
  assert.equal(s.left.you, 0);
  assert.equal(s.winner, 'you');
  assert.equal(s.phase, 'done');
  assert.equal(s.hud, 'You win');
  assert.equal(rules501.score(s), 10000 + 100 * (60 - 2));
  assert.ok(!rules501.over(s));
  for (let k = 0; k < Math.ceil(END / STEP) + 2; k++) rules501.step(s, NO_INPUT, STEP);
  assert.ok(rules501.over(s));
  // The inner bull's a double
  s = rules501.create(3);
  s.left.you = s.visit.start = 50;
  throwAt(s, 0, 0);
  assert.equal(s.winner, 'you');
});

test('the house\'s checkouts: treble 20 from afar, a double to finish, never a target that busts from where it is', () => {
  assert.deepEqual(checkout(501), { n: 20, mult: 3 });
  assert.deepEqual(checkout(40), { n: 20, mult: 2 });
  assert.deepEqual(checkout(32), { n: 16, mult: 2 });
  assert.deepEqual(checkout(50), { n: 25, mult: 2 });
  for (let left = 2; left <= START; left++) {
    const c = checkout(left);
    const p = aimFor(c.n, c.mult);
    const h = scoreAt(p.x, p.y);
    const after = left - h.points;
    assert.ok(after === 0 ? h.mult === 2 : after >= 2, `${left}: ${c.n} × ${c.mult}`);
    // (in reach of a finish it sets one up: a double or an even 40 or under next)
    if (left <= 100) assert.ok(after === 0 || (after <= 60 && (after > 40 || after % 2 === 0)), `${left} leaves ${after}`);
  }
});

test('501: the house finishes from 501 in a sensible number of visits', () => {
  const visits: number[] = [];
  for (let seed = 1; seed <= 15; seed++) {
    const s = rules501.create(seed);
    run(rules501, s, wide);
    assert.equal(s.winner, 'house', `seed ${seed}`);
    assert.equal(s.left.you, START);
    assert.equal(rules501.score(s), 0);
    assert.equal(s.hud, 'House wins');
    visits.push(s.visits.house);
  }
  visits.sort((a, b) => a - b);
  assert.ok(visits[7] < 20 && visits[7] >= 4, `the median ${visits[7]}: ${visits.join(' ')}`);
});

test('501: a careful player beats the house more often than not, and loses some', () => {
  let won = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = rules501.create(seed);
    run(rules501, s, good(0.05));
    assert.ok(rules501.over(s));
    if (s.winner === 'you') {
      won++;
      assert.ok(rules501.score(s) > 10000);
    } else assert.equal(rules501.score(s), (START - s.left.you) * 10);
  }
  assert.ok(won >= 11 && won <= 19, `won ${won} of 20`);
});

test('501: the game always ends; a player who never throws has each dart thrown for them', () => {
  const s = rules501.create(8);
  for (let k = 0; k < Math.ceil(AIM_LIMIT / STEP) - 5; k++) rules501.step(s, NO_INPUT, STEP);
  assert.equal(s.phase, 'aim');
  for (let k = 0; k < 10; k++) rules501.step(s, NO_INPUT, STEP);
  assert.equal(s.thrown.you, 1);
  for (let seed = 1; seed <= 4; seed++) {
    const t = rules501.create(seed);
    run(rules501, t, () => NO_INPUT);
    assert.ok(rules501.over(t), `seed ${seed}`);
    assert.ok(t.visits.house <= VISITS && t.visits.you <= VISITS);
  }
});

test('501: the cap: after the last visits each, the fewer left wins', () => {
  const s = rules501.create(5);
  s.visits.you = s.visits.house = VISITS - 1;
  s.left.you = s.visit.start = 100;
  s.left.house = 300;
  untilAim(rules501, s);
  for (let k = 0; k < 3; k++) {
    const a = { x: -0.8, y: 0.8 };
    throwAt(s, a.x, a.y);
  }
  assert.equal(s.visits.you, VISITS);
  run(rules501, s, () => NO_INPUT);
  assert.equal(s.visits.house, VISITS);
  assert.equal(s.phase, 'done');
  assert.equal(s.winner, 'you');
  assert.equal(rules501.score(s), 10000 + 100 * Math.max(0, 60 - s.thrown.you));
  // Level: a draw, scored as a loss (the house's last dart of its last visit in the air, off the board)
  const t = rules501.create(5);
  Object.assign(t, { turn: 'house', phase: 'flying', left: { you: 100, house: 100 }, visits: { you: VISITS, house: VISITS - 1 } });
  t.visit = { start: 100, darts: 2, points: 0, bust: false };
  t.flying = { from: 'house', x: -0.8, y: 0.8, f: 0.9 };
  run(rules501, t, () => NO_INPUT);
  assert.equal(t.winner, null);
  assert.equal(t.hud, 'Level');
  assert.equal(rules501.score(t), (START - 100) * 10);
});

test('round the clock: the targets in order, any part of the segment; the bull ends it, scored with the time left', () => {
  const s = rulesClock.create(1);
  assert.equal(s.hud, 'Next: 1 · 1:30');
  assert.equal(s.target, 1);
  // (a miss: 20 when it wants 1)
  clockThrowAt(s, 0, 0.4);
  assert.equal(s.target, 1);
  const parts = [3, 2, 1];
  for (const n of CLOCK.slice(0, 20)) {
    untilAim(rulesClock, s);
    const p = aimFor(n, parts[n % 3]);
    clockThrowAt(s, p.x, p.y);
    assert.equal(s.hits, n);
  }
  assert.equal(s.target, 25);
  untilAim(rulesClock, s);
  assert.match(s.hud, /^Next: Bull · /);
  clockThrowAt(s, 0.07, 0);
  assert.ok(s.finished);
  assert.equal(s.phase, 'done');
  assert.equal(s.hud, 'Round done');
  assert.equal(rulesClock.score(s), 400 * 21 + 2000 + 50 * Math.floor(s.time));
  assert.ok(s.time > 0 && s.time < TIME);
  assert.equal(s.winner, null);
  for (let k = 0; k < Math.ceil(END / STEP) + 2; k++) rulesClock.step(s, NO_INPUT, STEP);
  assert.ok(rulesClock.over(s));
});

test('round the clock: the clock runs out; it stops while the darts are pulled; a careful player finishes in time', () => {
  const s = rulesClock.create(2);
  const p = aimFor(1, 1);
  clockThrowAt(s, p.x, p.y);
  clockThrowAt(s, 0.9, -0.9);
  clockThrowAt(s, 0.9, -0.9);
  assert.equal(s.phase, 'pause');
  const at = s.time;
  rulesClock.step(s, NO_INPUT, STEP);
  assert.equal(s.time, at, 'stopped in the pause');
  run(rulesClock, s, () => NO_INPUT, Math.ceil((TIME + 5) / STEP));
  assert.equal(s.phase, 'done');
  assert.equal(s.hud, 'Time up');
  assert.equal(s.time, 0);
  assert.equal(rulesClock.score(s), 400);
  assert.ok(rulesClock.over(s));
  // (the careful player)
  let done = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const t = rulesClock.create(seed);
    run(rulesClock, t, bot(0.03, (q) => aimFor(q.target, 1)));
    assert.ok(rulesClock.over(t));
    if (t.finished) done++, assert.ok(rulesClock.score(t) >= 400 * 21 + 2000);
  }
  assert.ok(done >= 6, `finished ${done} of 8`);
});

test('odd steps: none, negative or NaN change nothing; a long one is clamped; a finished game stays finished', () => {
  for (const r of [rules501, rulesClock]) {
    const s = r.create(3);
    const before = JSON.stringify({ ...s, rng: 0 });
    r.step(s, { ...NO_INPUT, pressed: true }, 0);
    r.step(s, { ...NO_INPUT, pressed: true }, -1);
    r.step(s, { ...NO_INPUT, pressed: true }, NaN);
    assert.equal(JSON.stringify({ ...s, rng: 0 }), before);
    r.step(s, NO_INPUT, 10);
    assert.ok(s.t <= 0.05 + 1e-9);
    run(r, s, wide);
    assert.ok(r.over(s));
    const end = JSON.stringify({ ...s, rng: 0, t: 0, sight: 0, aim: 0 });
    for (let k = 0; k < 30; k++) r.step(s, { ...NO_INPUT, pressed: true, left: true }, STEP);
    assert.equal(JSON.stringify({ ...s, rng: 0, t: 0, sight: 0, aim: 0 }), end);
    assert.equal(r.w, 1);
    assert.equal(r.h, 1);
  }
});

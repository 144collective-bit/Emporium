// The claw machine's rules (docs/emporium-plan.md Phase 6)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHUTE, GRIP, TIME, TOYS, holdFor, nearest, rules, type State } from '../src/scripts/city3d/arcade-claw';
import { NO_INPUT, STEP, type ArcadeInput } from '../src/scripts/city3d/arcade';
import { PLUSHIE_KINDS } from '../src/scripts/city3d/tycoon';

const run = (s: State, input: (s: State) => ArcadeInput, max = 60 * 60) => {
  for (let k = 0; k < max && !rules.over(s); k++) rules.step(s, input(s), STEP);
  return s;
};
/** A player who steers over the nearest plushie and presses when right over it */
const aimer = (s: State): ArcadeInput => {
  if (s.phase !== 'aim') return NO_INPUT;
  const t = s.toys[nearest(s).i];
  const [dx, dz] = [t.x - s.x, t.z - s.z];
  return { left: dx < -0.01, right: dx > 0.01, up: dz < -0.01, down: dz > 0.01, action: false, pressed: Math.hypot(dx, dz) < 0.02 };
};

test('the case: a seeded pile of plushies, none in the chute\'s corner, the same from the same seed', () => {
  const a = rules.create(9);
  const b = rules.create(9);
  assert.deepEqual(a.toys, b.toys);
  assert.equal(a.toys.length, TOYS);
  for (const t of a.toys) {
    assert.ok(Math.abs(t.x) <= 0.85 && Math.abs(t.z) <= 0.85 && Math.hypot(t.x - CHUTE.x, t.z - CHUTE.z) >= 0.45);
    assert.ok(t.kind >= 0 && t.kind < PLUSHIE_KINDS);
  }
  assert.notDeepEqual(rules.create(10).toys, a.toys);
});

test('aiming: the claw moves within the case, drops on a press or when the clock runs out', () => {
  const s = rules.create(1);
  for (let k = 0; k < 600; k++) rules.step(s, { ...NO_INPUT, right: true, down: true }, STEP);
  assert.ok(s.x <= 0.9 && s.z <= 0.9 && s.phase === 'aim');
  rules.step(s, { ...NO_INPUT, pressed: true }, STEP);
  assert.equal(s.phase, 'drop');
  const t = rules.create(1);
  run(t, () => NO_INPUT, Math.ceil(TIME / STEP) + 5);
  assert.notEqual(t.phase, 'aim', 'the clock dropped it');
});

test('the hold: by how near the middle; nothing out of reach', () => {
  assert.equal(holdFor(GRIP.reach + 0.01), 0);
  assert.ok(Math.abs(holdFor(0) - GRIP.best) < 1e-9);
  assert.ok(holdFor(0.05) > holdFor(0.15));
});

test('a careful player wins often, a careless one seldom; a win is a plushie, the run over after it', () => {
  let won = 0;
  let careless = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = run(rules.create(seed), aimer);
    assert.ok(rules.over(s));
    if (rules.score(s) === 1) {
      won++;
      assert.ok(s.won >= 0 && s.won < PLUSHIE_KINDS);
      assert.equal(s.toys.length, TOYS - 1);
    }
    // (dropped where it starts, without aiming)
    const c = run(rules.create(seed), (q) => (q.phase === 'aim' ? { ...NO_INPUT, pressed: true } : NO_INPUT));
    if (rules.score(c) === 1) careless++;
  }
  assert.ok(won >= 16, `a careful player won ${won} of 40`);
  assert.ok(careless < won, `careless ${careless}, careful ${won}`);
});

test('odd steps: none, negative or long ones are safe; a finished run stays finished', () => {
  const s = rules.create(3);
  const before = JSON.stringify({ ...s, rng: 0 });
  rules.step(s, NO_INPUT, 0);
  rules.step(s, NO_INPUT, -1);
  assert.equal(JSON.stringify({ ...s, rng: 0 }), before);
  run(s, aimer);
  const end = JSON.stringify({ ...s, rng: 0 });
  rules.step(s, { ...NO_INPUT, pressed: true, left: true }, 0.05);
  assert.equal(JSON.parse(JSON.stringify({ ...s, rng: 0 })).won, JSON.parse(end).won);
});

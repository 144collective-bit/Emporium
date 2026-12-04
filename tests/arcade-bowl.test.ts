// Ten-Pin's rules, the Emporium's lanes (docs/emporium-plan.md Phase 10)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HEAD, LANE_HALF, SPOTS, crossAt, frameScores, houseShot, planAim, release, rules, runningTotal, type State } from '../src/scripts/city3d/arcade-bowl';
import { NO_INPUT, STEP } from '../src/scripts/city3d/arcade';

/** Roll your ball (already released) until it and the pins are done */
function play(s: State) {
  s.phase = 'roll';
  for (let k = 0; k < 60 * 14 && s.you.rolling; k++) rules.step(s, NO_INPUT, STEP);
}
/** A whole game bowled at the pocket, your power held to about 0.6 */
function game(seed: number): State {
  const s = rules.create(seed);
  for (let k = 0; k < 60 * 60 * 10 && s.phase !== 'over'; k++) {
    if (s.phase === 'aim') {
      const h = houseShot({ ...s, house: s.you });
      (s.aim = h.aim), (s.spin = h.spin);
      rules.step(s, { ...NO_INPUT, pressed: true, action: true }, STEP);
    } else if (s.phase === 'power') rules.step(s, { ...NO_INPUT, action: Math.abs(s.power - 0.6) > 0.03 }, STEP);
    else rules.step(s, NO_INPUT, STEP);
  }
  return s;
}

test('the score: strikes, spares, the tenth', () => {
  assert.deepEqual(frameScores(Array(12).fill(10)).at(-1), 300);
  assert.equal(frameScores(Array(20).fill(0)).at(-1), 0);
  assert.equal(frameScores(Array(21).fill(5)).at(-1), 150);
  assert.deepEqual(frameScores([10, 3, 4]), [17, 24]);
  assert.deepEqual(frameScores([7, 3, 4, 2]), [14, 20]);
  // (a strike waits for its two balls; the running total counts what's down)
  assert.deepEqual(frameScores([10, 3]), []);
  assert.equal(runningTotal([10, 3]), 13);
  assert.equal(runningTotal([]), 0);
});

test('the rack: ten pins a foot apart, the head pin on its line', () => {
  assert.equal(SPOTS.length, 10);
  assert.deepEqual(SPOTS[0], [0, HEAD]);
  for (const [x] of SPOTS) assert.ok(Math.abs(x) < LANE_HALF);
});

test('the hook: spin bends the ball left, the plan finds its line', () => {
  assert.ok(crossAt(0, 0.6, 0.8) < crossAt(0, 0.6, 0) - 0.1);
  const a = planAim(0.07, 0.6, 0.55);
  assert.ok(Math.abs(crossAt(a, 0.6, 0.55) - 0.07) < 0.01);
});

test('a gutter ball knocks nothing; a pocket ball knocks most', () => {
  const g = rules.create(1);
  release(g.you, 0.06, 0.6, -1);
  play(g);
  assert.equal(g.you.rolls[0], 0);
  let tot = 0;
  for (let i = 1; i <= 10; i++) {
    const s = rules.create(i);
    release(s.you, planAim(0.07, 0.6, 0.6) + (i - 5) * 0.0004, 0.6, 0.6);
    play(s);
    tot += s.you.rolls[0];
  }
  assert.ok(tot / 10 >= 8, `pocket average ${tot / 10}`);
});

test('a game: ten frames each, seeded, both bowlers done, the score your pinfall', () => {
  const a = game(3);
  const b = game(3);
  assert.equal(a.phase, 'over');
  assert.deepEqual(a.you.rolls, b.you.rolls);
  assert.deepEqual(a.house.rolls, b.house.rolls);
  for (const side of [a.you, a.house]) {
    assert.equal(frameScores(side.rolls).length, 10);
    assert.ok(side.done);
  }
  assert.equal(rules.score(a), frameScores(a.you.rolls)[9]);
  assert.ok(rules.over(a));
  assert.match(a.hud, /You \d+ · House \d+/);
});

test('the house bowls a fair game', () => {
  let sum = 0;
  for (let seed = 1; seed <= 4; seed++) sum += frameScores(game(seed).house.rolls)[9];
  const avg = sum / 4;
  assert.ok(avg > 80 && avg < 200, `house average ${avg}`);
});

test('the controls: the aim and spin move, holding fills the power, letting go rolls', () => {
  const s = rules.create(2);
  for (let k = 0; k < 30; k++) rules.step(s, { ...NO_INPUT, right: true, up: true }, STEP);
  assert.ok(s.aim > 0 && s.spin > 0.4);
  // (↑ alone presses in the arcade: it doesn't start the power)
  rules.step(s, { ...NO_INPUT, pressed: true, up: true }, STEP);
  assert.equal(s.phase, 'aim');
  rules.step(s, { ...NO_INPUT, pressed: true, action: true }, STEP);
  assert.equal(s.phase, 'power');
  const aim = s.aim;
  const spin = s.spin;
  for (let k = 0; k < 20; k++) rules.step(s, { ...NO_INPUT, action: true, right: true }, STEP);
  assert.ok(s.power > 0.2);
  assert.equal(s.aim, aim);
  assert.ok(s.spin < spin);
  rules.step(s, NO_INPUT, STEP);
  assert.equal(s.phase, 'roll');
  assert.ok(s.you.rolling && s.house.rolling);
  assert.ok(s.ev.includes('blip'));
});

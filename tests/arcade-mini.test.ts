// Holo Links' rules (arcade-mini.ts, docs/emporium-plan.md Phase 11): golf's swing on the mini golf course, the ball
// off the rails, the river, the loop and the cup, a round of all eighteen from any floor's tee.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as golf from '../src/scripts/city3d/golfgame-sim';
import {
  DROP,
  MAX_STROKES,
  METER,
  PULL,
  SPEED,
  aimAtCup,
  createMini,
  holePoints,
  pullShot,
  pullStroke,
  reading,
  rollStep,
  rules,
  rulesFrom,
  spinnerAt,
  stepMini,
  strike,
  type MiniBall,
  type State,
} from '../src/scripts/city3d/arcade-mini';
import { HOLES, holePatch } from '../src/scripts/city3d/minigolf';
import { TIERS, arcadeRng, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import { ARCADE_IDS } from '../src/scripts/city3d/tycoon';

const none: ArcadeInput = { left: false, right: false, up: false, down: false, action: false, pressed: false };
const press: ArcadeInput = { ...none, action: true, pressed: true };
const STEP = 1 / 60;
const roll = (s: State) => {
  for (let n = 0; n < 60 * 30 && s.phase === 'roll'; n++) stepMini(s, none, STEP);
};

test('golf\'s swing: the meter and the pull-back the same as Knob Hill\'s', () => {
  assert.deepEqual(METER, golf.METER);
  assert.deepEqual(PULL, golf.PULL);
  for (const [dx, dy] of [[0, 100], [30, 200], [-50, 150], [2, 300]]) assert.deepEqual(pullShot(dx, dy, 200), golf.pullShot(dx, dy, 200));
  assert.equal(reading(0), 0);
  assert.ok(Math.abs(reading(METER.top / METER.rate) - METER.top) < 1e-9);
  assert.ok(ARCADE_IDS.includes('mini'));
  assert.equal(cabinet('mini').name, 'Holo Links');
  assert.ok(TIERS.mini[0] < TIERS.mini[1] && TIERS.mini[1] < TIERS.mini[2]);
});

test('a hole\'s points: a hole in one the most, par 300, a stroke under or over 100 either way, never under none', () => {
  assert.equal(holePoints(1, 2), 500);
  assert.equal(holePoints(3, 3), 300);
  assert.equal(holePoints(2, 3), 400);
  assert.equal(holePoints(5, 3), 100);
  assert.equal(holePoints(MAX_STROKES + 1, 3), 0);
});

test('the meter: the first press starts it, the second sets the power, the third the accuracy and the stroke', () => {
  const s = createMini(1);
  assert.equal(s.phase, 'aim');
  const aim0 = s.aim;
  stepMini(s, { ...none, right: true }, 0.5);
  assert.ok(s.aim > aim0);
  stepMini(s, press, STEP);
  assert.equal(s.phase, 'power');
  for (let n = 0; n < 40; n++) stepMini(s, none, STEP);
  stepMini(s, press, STEP);
  assert.equal(s.phase, 'accuracy');
  assert.ok(s.power > 0.5 && s.power < 0.8, `power ${s.power}`);
  while (reading(s.meter) > 0.01) stepMini(s, none, STEP);
  stepMini(s, press, STEP);
  assert.equal(s.phase, 'roll');
  assert.equal(s.strokes, 1);
  assert.ok(Math.abs(s.accuracy) < 0.3, 'pressed near the line: straight');
  // (let it run past the end: a stroke anyway, pushed)
  const t = createMini(2);
  stepMini(t, press, STEP);
  stepMini(t, none, 0.4);
  stepMini(t, press, STEP);
  for (let n = 0; n < 200 && t.phase === 'accuracy'; n++) stepMini(t, none, STEP);
  assert.equal(t.phase, 'roll');
  assert.equal(t.accuracy, 1);
});

test('the pull-back: too short nothing, pulling shows the stroke, letting go plays it', () => {
  const s = createMini(3);
  pullStroke(s, 2, 5, 200, true);
  assert.equal(s.phase, 'aim');
  pullStroke(s, 0, 120, 200, false);
  assert.ok(s.drag && Math.abs(s.drag.power - 0.6) < 1e-9);
  assert.equal(s.phase, 'aim');
  pullStroke(s, 0, 120, 200, true);
  assert.equal(s.phase, 'roll');
  assert.equal(s.drag, null);
  assert.ok(Math.hypot(s.ball.vx, s.ball.vz) > 0.6 * SPEED * 0.95);
});

test('the cup: slow over it drops, too quick lips out', () => {
  const k = 0;
  const h = HOLES[k];
  const p = holePatch(k);
  const [cx, cz] = [h.cup[0] * p.L, h.cup[1] * p.W];
  const rng = arcadeRng(1);
  const slow: MiniBall = { x: cx - 0.2, z: cz, vx: 0.5, vz: 0 };
  let end = 'roll';
  for (let n = 0; n < 600 && end === 'roll'; n++) end = rollStep(k, slow, 0, STEP, null, rng);
  assert.equal(end, 'holed');
  const fast: MiniBall = { x: cx - 0.2, z: cz, vx: DROP * 2.2, vz: 0 };
  end = rollStep(k, fast, 0, STEP * 12, null, rng);
  assert.notEqual(end, 'holed');
  assert.ok(Math.hypot(fast.x - cx, fast.z - cz) > 0.05, 'out past it');
});

test('the river: a stroke\'s penalty and back where it was played from', () => {
  const k = HOLES.findIndex((h) => h.name === 'The Crossing');
  const s = createMini(4, 0);
  s.hole = k;
  const p = holePatch(k);
  s.ball = { x: 0.3 * p.L, z: 0.35 * p.W, vx: 0, vz: 0 };
  s.aim = 0;
  strike(s, 0.7, 0);
  roll(s);
  assert.equal(s.phase, 'aim');
  assert.equal(s.strokes, 2);
  assert.equal(s.word, 'Splash');
  assert.deepEqual([s.ball.x, s.ball.z], [0.3 * p.L, 0.35 * p.W]);
});

test('the loop: without the speed it rolls back out; with it, through', () => {
  const k = HOLES.findIndex((h) => h.name === 'The Loop');
  const h = HOLES[k];
  const p = holePatch(k);
  const gate = h.loop!.b[0] * p.L;
  const rng = arcadeRng(1);
  const go = (v: number) => {
    const b: MiniBall = { x: gate - 0.3, z: 0, vx: v, vz: 0 };
    const s = { looped: 0 };
    for (let n = 0; n < 60 * 10; n++) if (rollStep(k, b, 0, STEP, null, rng, s) !== 'roll') break;
    return { b, s };
  };
  const slow = go(Math.sqrt(h.loop!.speed ** 2 * 0.7 + 2 * 0.55 * 0.3));
  assert.ok(slow.b.x < gate && slow.s.looped === 0, 'back out');
  const fast = go(2.4);
  assert.equal(fast.s.looped, 1);
  assert.ok(fast.b.x > h.loop!.b[2] * p.L);
});

test('a spinner\'s bar turns on the round\'s clock', () => {
  const k = HOLES.findIndex((h) => h.spinners);
  const sp = HOLES[k].spinners![0];
  const p = holePatch(k);
  const [a, b] = [spinnerAt(sp, p, 0), spinnerAt(sp, p, 0.5)];
  assert.notDeepEqual(a, b);
  assert.ok(Math.abs(Math.hypot(a[2] - a[0], a[3] - a[1]) - sp.arm) < 1e-9);
});

test('a round: all eighteen from the floor\'s tee round the course, the card filled, the score its points', () => {
  for (const f of [0, 2]) {
    const s = rulesFrom(f).create(7);
    assert.equal(s.hole, f * 6);
    const seen: number[] = [];
    for (let n = 0; n < 60 * 60 * 40 && !rules.over(s); n++) {
      if (s.phase === 'aim') {
        if (seen[seen.length - 1] !== s.hole) seen.push(s.hole);
        // (a fair putter: straight at the cup, firm)
        s.aim = aimAtCup(s.hole, s.ball);
        strike(s, 0.75, 0);
      }
      stepMini(s, none, STEP);
    }
    assert.ok(rules.over(s), 'over');
    assert.equal(seen.length, 18);
    assert.equal(seen[0], f * 6);
    assert.deepEqual([...seen].sort((a, b) => a - b), HOLES.map((_, k) => k));
    assert.ok(s.card.every((c) => c !== null && c >= 1 && c <= MAX_STROKES + 1));
    assert.equal(rules.score(s), s.card.reduce((a: number, c, k) => a + holePoints(c!, HOLES[k].par), 0));
    assert.match(s.hud, /^Card \d+/);
  }
});

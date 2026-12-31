// The feel of your car (drivefeel.ts, car models plan Phase 2g): the wheel and the pedals eased before the driving's
// rules get them, gentler at speed, with nothing the car can do taken away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PEDAL, ease, newHands } from '../src/scripts/city3d/drivefeel.ts';
import { newCar, slipOf, stepCar, tune, type DriveInput } from '../src/scripts/city3d/drive-sim.ts';
import { CARS } from '../src/scripts/city3d/carspec.ts';
import { DRIVE, FEEL, PLAYER_CARS, type PlayerCar } from '../src/scripts/city3d/mycar.ts';

const HUGE: [number, number, number, number, number] = [-1e5, -1e5, 1e5, 1e5, 0];
const inp = (steer: number, throttle = 0, handbrake = false): DriveInput => ({ steer, throttle, handbrake });

/** Drive a model from `share` of its top speed, through the feel or straight to the rules */
function drive(id: PlayerCar, share: number, ask: (t: number) => DriveInput, seconds: number, eased: boolean, hz = 60) {
  const c = CARS[id];
  const t = tune(DRIVE[id], { L: c.L, W: c.W, wheelbase: c.axles[1] - c.axles[0] }, FEEL[id]);
  const s = newCar(0, 0, 0);
  s.speed = s.vx = t.top * share;
  const h = newHands();
  h.throttle = ask(0).throttle;
  for (let i = 0; i < Math.round(seconds * hz); i++) {
    const a = ask(i / hz);
    stepCar(s, eased ? ease(h, a, Math.abs(s.speed) / t.top, 1 / hz) : a, t, 1 / hz, { boxes: [], soft: [], up: true }, HUGE);
  }
  return s;
}

test('a tap of the wheel at speed is a nudge, not a swerve; slow, it does what it did', () => {
  const tap = (t: number) => inp(t < 0.1 - 1e-9 ? 1 : 0, 0.5);
  for (const id of PLAYER_CARS) {
    const [was, now] = [false, true].map((e) => Math.abs(drive(id, 0.95, tap, 1, e).yaw));
    assert.ok(now < was * 0.75 && now > 0.02, `${id}: ${now.toFixed(3)} of ${was.toFixed(3)}`);
    const [slowWas, slowNow] = [false, true].map((e) => Math.abs(drive(id, 0.15, tap, 1, e).yaw));
    assert.ok(slowNow > slowWas * 0.7, `${id} slow: ${slowNow.toFixed(3)} of ${slowWas.toFixed(3)}`);
  }
});

test('held over, every car still turns as tightly and goes as fast as its rules let it', () => {
  for (const id of PLAYER_CARS) {
    const [a, b] = [false, true].map((e) => drive(id, 0.6, () => inp(1, 0.5), 3, e));
    assert.ok(Math.abs(a.yawRate - b.yawRate) < 0.02 * Math.abs(a.yawRate), id);
    const [c, d] = [false, true].map((e) => drive(id, 0, () => inp(0, 1), 12, e));
    assert.ok(Math.abs(c.speed - d.speed) < 0.05, id);
  }
});

test('turning the other way catches it quicker than it went on, and letting go centres the wheel', () => {
  const time = (from: number, to: number) => {
    const h = { steer: from, throttle: 0 };
    let n = 0;
    while (Math.abs(h.steer - to) > 1e-9 && n < 600) ease(h, inp(to), 1, 1 / 240), n++;
    return n / 240;
  };
  assert.ok(time(1, 0) < time(0, 1), 'back quicker than on');
  assert.ok(time(1, -1) < 2 * time(0, 1), 'over the other way quicker still');
  assert.ok(time(0, 1) < 0.3);
});

test('a stick a little over turns less at speed, right over is right over', () => {
  const held = (x: number, pace: number) => {
    const h = newHands();
    for (let i = 0; i < 120; i++) ease(h, inp(x), pace, 1 / 60);
    return h.steer;
  };
  assert.ok(Math.abs(held(0.3, 0) - 0.3) < 1e-9);
  assert.ok(held(0.3, 1) < 0.2 && held(0.3, 1) > 0.08);
  assert.ok(Math.abs(held(-0.3, 1) + held(0.3, 1)) < 1e-12);
  for (const pace of [0, 0.5, 1]) assert.equal(held(1, pace), 1);
});

test('the pedals squeeze on in about a tenth of a second, and the brake never waits for the gas to come off', () => {
  const h = newHands();
  let n = 0;
  while (h.throttle < 1) ease(h, inp(0, 1), 0.5, 1 / 240), n++;
  assert.ok(n / 240 < 0.13);
  assert.ok(ease(h, inp(0, -1), 0.5, 1 / 60).throttle <= -PEDAL.brake / 60 + 1e-9, 'braking the very next frame');
  const kept = ease(newHands(), { ...inp(0, 1, true), boost: 1 }, 0.5, 1 / 60);
  assert.ok(kept.handbrake && kept.boost === 1);
});

test('the loose cars still drift: the handbrake and counter-steer do their work through it', () => {
  const slide = drive('muscle', 0.6, (t) => inp(t < 1.2 ? 1 : 0, 1, t < 0.5), 1.2, true);
  assert.ok(Math.abs(slipOf(slide)) > 0.2 && slide.drift > 0.4, `${slipOf(slide).toFixed(2)}`);
  const after = drive('muscle', 0.6, (t) => inp(t < 1.2 ? 1 : 0, t < 1.2 ? 1 : 0, t < 0.5), 4, true);
  assert.ok(Math.abs(slipOf(after)) < 0.05, 'and it settles');
});

test('the same at any frame rate, near enough', () => {
  const [a, b] = [30, 120].map((hz) => drive('super', 0.7, (t) => inp(t < 0.6 ? 1 : 0, 0.6), 1.2, true, hz));
  assert.ok(Math.abs(a.yaw - b.yaw) < 0.08, `${a.yaw} ${b.yaw}`);
});

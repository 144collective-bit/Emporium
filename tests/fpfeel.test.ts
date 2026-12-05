// First person's feel on foot (fpfeel.ts, docs/fp-arms-plan.md Phase 1): his steps' clock and the view's step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP_FEEL, STRIDE, newStepCam, newStride, pick, stepCam, stepCamReset, stepGap, strideFollow, strideStep, type StepOut } from '../src/scripts/city3d/fpfeel';

const out = (): StepOut => ({ x: 0, y: 0, roll: 0, pitch: 0, fov: 0 });

/** His feet stepping at `rate` steps a second for `secs`, from the left, each foot down for `duty` of its two steps */
function walkFeet(rate: number, secs: number, dt: number, each: (down: [boolean, boolean], t: number) => void, start = 0) {
  for (let t = 0; t < secs; t += dt) {
    const steps = (t + start) * rate;
    const at = steps % 2;
    each([at < 0.6, at >= 1 && at < 1.6], t);
  }
}

test('the stride clock keeps time with his feet: the left down at 0, the right at 1, its rate from his steps', () => {
  const s = newStride();
  const dt = 1 / 60;
  const hits: { foot: number; phase: number }[] = [];
  walkFeet(3.2, 4, dt, (down) => {
    const hit = strideStep(s, dt, down);
    if (hit >= 0) hits.push({ foot: hit, phase: s.phase });
  });
  assert.ok(Math.abs(s.rate - 3.2) < 0.15, `rate ${s.rate.toFixed(2)}`);
  // (the feet in turn, and once in time, each footfall finds the clock on its own foot)
  for (let i = 1; i < hits.length; i++) assert.notEqual(hits[i].foot, hits[i - 1].foot);
  for (const h of hits.slice(-4)) assert.ok(Math.abs(stepGap(h.foot, h.phase)) < 0.08, `foot ${h.foot} at ${h.phase.toFixed(2)}`);
});

test('the clock never jumps: a footfall out of time is pulled in over a moment', () => {
  const s = newStride();
  s.rate = 3;
  s.phase = 0.6;
  s.was = [false, false];
  const dt = 1 / 60;
  let last = s.phase;
  // (the right foot lands well before the clock expected it)
  strideStep(s, dt, [false, true]);
  assert.ok(Math.abs(stepGap(s.phase, last)) < 0.25, 'not all at once');
  for (let i = 0; i < 20; i++) {
    last = s.phase;
    strideStep(s, dt, [false, true]);
    assert.ok(Math.abs(stepGap(s.phase, last)) < 0.25);
  }
  // (a moment later it's on the right foot's beat, running on)
  assert.ok(Math.abs(stepGap(1 + 21 * dt * s.rate, s.phase)) < 0.05, `phase ${s.phase.toFixed(2)}`);
});

test('stopped or in the air, the clock waits; steps out of any likely rate leave the rate be', () => {
  const s = newStride();
  s.rate = 3;
  const dt = 1 / 60;
  for (let i = 0; i < 120; i++) strideStep(s, dt, [true, false]);
  const held = s.phase;
  for (let i = 0; i < 60; i++) strideStep(s, dt, [true, false]);
  assert.equal(s.phase, held, 'waits');
  // (the right foot down two seconds later: not a step's rate)
  strideStep(s, dt, [true, true]);
  assert.equal(s.rate, 3);
  assert.ok(STRIDE.rate[0] < 3 && STRIDE.rate[1] > 3);
});

test('the procedural walk\'s cycle reads straight onto the clock, a footfall at each step', () => {
  const s = newStride();
  const feet: number[] = [];
  for (let c = 0; c < 2; c += 0.01) {
    const hit = strideFollow(s, c % 1);
    if (hit >= 0) feet.push(hit);
  }
  assert.deepEqual(feet, [1, 0, 1]);
  assert.ok(Math.abs(s.phase - ((1.99 % 1) * 2)) < 1e-9);
});

test('the view\'s step: side to side over the foot he\'s on, rolling with it; a walk smallest, a sprint biggest', () => {
  const c = newStepCam();
  const o = out();
  const run = { hit: -1, move: 1, walk: 0, sprint: 0, air: 0, jolts: true };
  stepCam(c, 1 / 60, { ...run, phase: 0.5 }, o);
  const onLeft = { x: o.x, roll: o.roll };
  stepCam(c, 1 / 60, { ...run, phase: 1.5 }, o);
  assert.ok(onLeft.x < 0 && o.x > 0, 'over each foot');
  assert.ok(Math.sign(onLeft.roll) === -Math.sign(o.roll) && onLeft.roll !== 0);
  assert.ok(Math.abs(o.x - STEP_FEEL.sway[1]) < 1e-9);
  // (the triples: a walk, a jog, a sprint)
  assert.equal(pick([1, 2, 3], 1, 0), 1);
  assert.equal(pick([1, 2, 3], 0, 0), 2);
  assert.equal(pick([1, 2, 3], 0, 1), 3);
  // (standing, or in the air, none)
  stepCam(c, 1 / 60, { ...run, phase: 0.5, move: 0 }, o);
  assert.ok(o.x === 0 && o.roll === 0);
  stepCam(c, 1 / 60, { ...run, phase: 0.5, air: 1 }, o);
  assert.ok(o.x === 0 && o.roll === 0);
});

test('a footfall dips the eye and nods the view, springing back with a touch past; none with the jolts off', () => {
  const c = newStepCam();
  const o = out();
  const base = { phase: 0, move: 1, walk: 0, sprint: 1, air: 0, jolts: true };
  stepCam(c, 1 / 60, { ...base, hit: 0 }, o);
  let low = 0;
  let over = 0;
  let nod = 0;
  for (let i = 0; i < 90; i++) {
    stepCam(c, 1 / 60, { ...base, hit: -1 }, o);
    low = Math.min(low, o.y);
    over = Math.max(over, o.y);
    nod = Math.max(nod, o.pitch);
  }
  assert.ok(low < -0.005 && low > -0.05, `dip ${low.toFixed(4)}`);
  assert.ok(over > 0 && over < -low * 0.5, 'a touch past, no more');
  assert.ok(nod > 0, 'nods down');
  assert.ok(Math.abs(o.y) < 1e-3 && Math.abs(o.pitch) < 1e-3, 'settled');
  // (Camera shake off: none)
  const q = newStepCam();
  stepCam(q, 1 / 60, { ...base, hit: 0, jolts: false }, o);
  stepCam(q, 1 / 60, { ...base, hit: -1, jolts: false }, o);
  assert.equal(o.y, 0);
  assert.equal(o.pitch, 0);
});

test('going into a sprint the view punches wider once, quickly up and slowly back', () => {
  const c = newStepCam();
  const o = out();
  const base = { phase: 0, hit: -1, move: 1, walk: 0, air: 0, jolts: true };
  stepCam(c, 1 / 60, { ...base, sprint: 0 }, o);
  assert.equal(o.fov, 0);
  const seen: number[] = [];
  for (let i = 0; i < 60; i++) {
    stepCam(c, 1 / 60, { ...base, sprint: 1 }, o);
    seen.push(o.fov);
  }
  const top = Math.max(...seen);
  const at = seen.indexOf(top);
  assert.ok(Math.abs(top - STEP_FEEL.punch) < 0.3, `top ${top.toFixed(2)}`);
  assert.ok(at / 60 < STEP_FEEL.punchIn + 0.03, 'up quickly');
  assert.equal(seen[seen.length - 1], 0, 'back');
  // (only once, still sprinting)
  for (let i = 0; i < 30; i++) stepCam(c, 1 / 60, { ...base, sprint: 1 }, o);
  assert.equal(o.fov, 0);
  stepCamReset(c);
  assert.equal(c.punchT, -1);
});

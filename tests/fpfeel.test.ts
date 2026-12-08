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

// Phase 2: the moments (fpfeel.ts MOMENTS, momentsStep())
import { MOMENTS, momentsReset, momentsStep, newMoments, newMomentsOut, type MomentsIn } from '../src/scripts/city3d/fpfeel';

/** Run the moments for `secs` with `at(t)` the frame's input; returns every frame's output */
function runMoments(secs: number, at: (t: number) => Partial<MomentsIn>, m = newMoments()) {
  const dt = 1 / 60;
  const frames: ReturnType<typeof newMomentsOut>[] = [];
  for (let t = 0; t < secs; t += dt) frames.push({ ...momentsStep(m, dt, { air: 0, vy: 0, land: 0, pace: 0, sprint: 0, ...at(t) }, newMomentsOut()) });
  return frames;
}

test('a jump: the arms rise into it going up, a touch higher falling, and ease out after the landing', () => {
  const f = runMoments(1.6, (t) => (t < 0.7 ? { air: 1, vy: 3 - 8.9 * t } : {}));
  const up = f[Math.round(0.15 * 60)];
  const down = f[Math.round(0.65 * 60)];
  assert.ok(up.air > 0.6 && up.rise > 0.5, `up ${up.air.toFixed(2)} ${up.rise.toFixed(2)}`);
  assert.ok(down.air > 0.9 && down.rise < -0.5, `down ${down.rise.toFixed(2)}`);
  assert.ok(f[f.length - 1].air < 0.01, 'eased out once down');
  // (never a jump in the share)
  for (let i = 1; i < f.length; i++) assert.ok(Math.abs(f[i].air - f[i - 1].air) < 0.2);
});

test('a landing kicks the eye; only a hard one stumbles, a quick lurch and a slow recovery, the side the other each time', () => {
  const soft = runMoments(1, (t) => (t < 1 / 60 ? { land: 0.3 } : {}));
  assert.ok(soft[0].kick < 0 && soft.every((o) => o.stumble === 0), 'a soft landing: a kick, no stumble');
  const m = newMoments();
  const hard = runMoments(1, (t) => (t < 1 / 60 ? { land: 0.9 } : {}), m);
  const most = Math.max(...hard.map((o) => o.stumble));
  const peakAt = hard.findIndex((o) => o.stumble === most) / 60;
  assert.ok(most > 0.95 && peakAt < MOMENTS.land.time * 0.35, `peak ${most.toFixed(2)} at ${peakAt.toFixed(2)} s`);
  assert.equal(hard[hard.length - 1].stumble, 0, 'over');
  const side = hard[0].side;
  const again = runMoments(0.1, (t) => (t < 1 / 60 ? { land: 0.9 } : {}), m);
  assert.equal(again[0].side, -side, 'the other side');
});

test('pulling up from a run: the arms swing on forward into view, back a little, and settle; a walk to a stop does nothing', () => {
  // (running, then pulling up as walk.ts slows him: his speed on a spring, half of it gone each 0.1 s, movesim.ts MOVE.stop)
  const f = runMoments(2, (t) => ({ pace: t < 0.5 ? 1 : Math.pow(0.5, (t - 0.5) / 0.1) }));
  const on = f.filter((o) => o.stop > 0);
  assert.ok(on.length > 0, 'it plays');
  const front = Math.max(...on.map((o) => o.swing));
  assert.ok(front > 0.5, `forward ${front.toFixed(2)}`);
  assert.equal(f[f.length - 1].stop, 0, 'settled');
  for (let i = 1; i < f.length; i++) assert.ok(Math.abs(f[i].stop - f[i - 1].stop) < 0.25 && Math.abs(f[i].swing - f[i - 1].swing) < 0.3, `smooth at ${i}`);
  const walk = runMoments(2, (t) => ({ pace: t < 0.5 ? 0.3 : 0 }));
  assert.ok(walk.every((o) => o.stop === 0), 'a walk stopping: nothing');
  // (slowing gently from a run to a walk and stopping later: nothing either)
  const slow = runMoments(3, (t) => ({ pace: t < 0.5 ? 1 : t < 1.5 ? 0.3 : 0 }));
  assert.ok(slow.every((o) => o.stop === 0), 'a run, a walk, then a stop: nothing');
});

test("the sprint: thrown into it, the view leaning in and back; easing out of it, straightening past level and settling", () => {
  const f = runMoments(2, (t) => ({ pace: 1, sprint: t > 0.2 && t < 1 ? 1 : 0 }));
  const boost = Math.max(...f.map((o) => o.boost));
  const lean = Math.max(...f.map((o) => o.lean));
  const back = Math.min(...f.map((o) => o.lean));
  assert.ok(boost > 0.95 && Math.abs(lean - MOMENTS.sprint.lean) < 0.003, `boost ${boost.toFixed(2)}, lean ${lean.toFixed(3)}`);
  assert.ok(back < -MOMENTS.sprint.back * 0.9, `back ${back.toFixed(3)}`);
  assert.ok(Math.abs(f[f.length - 1].lean) < 1e-9 && f[f.length - 1].boost === 0, 'settled');
  // (once into it, holding the sprint: no more throw)
  assert.ok(f[Math.round(0.9 * 60)].boost === 0);
});

test('the moments reset to still', () => {
  const m = newMoments();
  const o = newMomentsOut();
  momentsStep(m, 1 / 60, { air: 1, vy: 3, land: 0.9, pace: 1, sprint: 1 }, o);
  momentsReset(m, o);
  assert.ok(o.air === 0 && o.stumble === 0 && o.stop === 0 && o.boost === 0 && o.lean === 0 && o.kick === 0);
  assert.ok(m.air === 0 && m.stumbleT < 0 && m.sprintT < 0);
});

// Phase 3: standing still (fpfeel.ts IDLE, idleStep())
import { IDLE, idleReset, idleStep, newIdle, newIdleOut } from '../src/scripts/city3d/fpfeel';

/** Stand (or not) for `secs`: `at(t)` the frame's stillness and look; every frame's output */
function runIdle(secs: number, at: (t: number) => { still: boolean; look?: number }, i = newIdle()) {
  const dt = 1 / 60;
  const o = newIdleOut();
  const frames: ReturnType<typeof newIdleOut>[] = [];
  for (let t = 0; t < secs; t += dt) {
    const f = at(t);
    frames.push({ ...idleStep(i, dt, f.still, f.look ?? 0, o) });
  }
  return frames;
}

test('standing still: a slow breath comes on; moving it goes', () => {
  const f = runIdle(10, (t) => ({ still: t < 6 }));
  const breath = (from: number, to: number) => Math.max(...f.slice(from * 60, to * 60).map((o) => Math.abs(o.breath)));
  assert.ok(breath(3, 6) > 0.8, `breathing ${breath(3, 6).toFixed(2)}`);
  assert.ok(breath(7, 10) < 0.05, 'gone once moving');
  // (smooth: eased out quickly as he moves off, IDLE.out, a 2.5 mm breath, never a jump)
  for (let k = 1; k < f.length; k++) assert.ok(Math.abs(f[k].breath - f[k - 1].breath) < 1 - Math.exp(-IDLE.out / 60) + 0.03, 'smooth');
});

test('a glance at his hands: after standing a while, up, turned over and back, down; then again later, never on a fixed beat', () => {
  const f = runIdle(80, () => ({ still: true }));
  const starts: number[] = [];
  for (let k = 1; k < f.length; k++) if (f[k].glance > 0 && f[k - 1].glance === 0) starts.push(k / 60);
  assert.ok(Math.abs(starts[0] - IDLE.glance.first) < 0.1, `first at ${starts[0]}`);
  assert.ok(starts.length >= 3, `${starts.length} glances`);
  const gaps = starts.slice(1).map((s, k) => s - starts[k]);
  for (const g of gaps) assert.ok(g >= IDLE.glance.time + IDLE.glance.every[0] - 0.1 && g <= IDLE.glance.time + IDLE.glance.every[1] + 0.1, `gap ${g.toFixed(1)}`);
  assert.ok(Math.abs(gaps[0] - gaps[1]) > 0.05, 'not on a beat');
  // (one glance: up to all of it, turned over in the middle, down to nothing, smoothly)
  const one = f.slice(Math.round(starts[0] * 60), Math.round((starts[0] + IDLE.glance.time) * 60) + 2);
  assert.ok(Math.max(...one.map((o) => o.glance)) > 0.99 && Math.max(...one.map((o) => o.turn)) > IDLE.glance.turn * 0.95);
  assert.equal(one[one.length - 1].glance, 0);
  for (let k = 1; k < one.length; k++) assert.ok(Math.abs(one[k].glance - one[k - 1].glance) < 0.1, 'smooth');
});

test('moving or looking about calls a glance off, fading from where it was, and starts the wait again', () => {
  for (const cut of [(t: number) => ({ still: t < IDLE.glance.first + 1 }), (t: number) => ({ still: true, look: t > IDLE.glance.first + 1 && t < IDLE.glance.first + 1.5 ? 2 : 0 })]) {
    const f = runIdle(IDLE.glance.first + 8, cut);
    const k0 = Math.round((IDLE.glance.first + 1) * 60);
    assert.ok(f[k0 - 1].glance > 0.5, 'under way');
    for (let k = k0; k < k0 + 60; k++) assert.ok(f[k].glance <= f[k - 1].glance + 1e-9 && f[k - 1].glance - f[k].glance < 0.2, `fading at ${k}`);
    assert.ok(f[k0 + 60].glance < 0.01, 'gone');
    // (no new glance until he's stood still `first` seconds again)
    assert.ok(f.slice(k0 + 60).every((o) => o.glance < 0.01));
  }
});

test('idle resets to still', () => {
  const i = newIdle();
  const o = newIdleOut();
  for (let k = 0; k < 900; k++) idleStep(i, 1 / 60, true, 0, o);
  idleReset(i, o);
  assert.ok(o.breath === 0 && o.glance === 0 && o.turn === 0 && i.calm === 0 && i.still === 0 && i.glanceT < 0);
});

// The neck (the owner's call, 2026-12-07): the view his head, the arms with his chest
import { NECK, chestPitch, neckStep, newNeck } from '../src/scripts/city3d/fpfeel';

const wrapped = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

test('the neck: a small look turns the head alone; past it the body follows, smoothly, and settles on the head', () => {
  const n = newNeck();
  assert.equal(neckStep(n, 1 / 60, 0.3, 0), 0.3, 'fresh: facing the head');
  // (a look a little to the side, standing: the body stays)
  for (let i = 0; i < 120; i++) neckStep(n, 1 / 60, 0.3 + NECK.turn * 0.8, 0);
  assert.ok(Math.abs(n.yaw - 0.3) < 1e-9, `the body stayed: ${n.yaw}`);
  // (further: the body sets off after it, never jumping, and ends within settle of the head)
  const head = 0.3 + NECK.turn + 0.3;
  let last = n.yaw;
  let biggest = 0;
  for (let i = 0; i < 180; i++) {
    neckStep(n, 1 / 60, head, 0);
    biggest = Math.max(biggest, Math.abs(n.yaw - last));
    last = n.yaw;
  }
  assert.ok(Math.abs(wrapped(head - n.yaw)) <= NECK.settle + 1e-9, `caught up: ${wrapped(head - n.yaw)}`);
  assert.ok(biggest < 0.1, `smooth: ${biggest}`);
  assert.equal(n.turning, false, 'stopped turning');
  // (then a small look back the other way turns the head alone again)
  const at = n.yaw;
  for (let i = 0; i < 60; i++) neckStep(n, 1 / 60, head - NECK.turn * 0.5, 0);
  assert.ok(Math.abs(n.yaw - at) < 1e-9);
});

test('the neck: a flick leaves the body at most `most` behind; at a run the body keeps closer; across ±π', () => {
  const n = newNeck();
  neckStep(n, 1 / 60, 0, 0);
  neckStep(n, 1 / 60, 2.5, 0);
  assert.ok(Math.abs(wrapped(2.5 - n.yaw)) <= NECK.most + 1e-9, `at most most behind: ${wrapped(2.5 - n.yaw)}`);
  // (running: a look inside the standing window still turns the body)
  const r = newNeck();
  neckStep(r, 1 / 60, 0, 1);
  for (let i = 0; i < 120; i++) neckStep(r, 1 / 60, NECK.turn * 0.8, 1);
  assert.ok(Math.abs(r.yaw - NECK.turn * 0.8) <= NECK.settle + 1e-9, `followed at a run: ${r.yaw}`);
  // (turning through the back, from just under π to just over -π: the short way round)
  const b = newNeck();
  neckStep(b, 1 / 60, 3.0, 0);
  for (let i = 0; i < 240; i++) neckStep(b, 1 / 60, -3.0 + i * 0.005, 0);
  assert.ok(Math.abs(wrapped(b.yaw - (-3.0 + 239 * 0.005))) < NECK.turn + 1e-6, `the short way: ${b.yaw}`);
  assert.ok(Number.isFinite(b.yaw) && Math.abs(b.yaw) <= Math.PI);
});

test('the chest: level looking up and a little down, following the head past `down`', () => {
  assert.equal(chestPitch(0.8), 0);
  assert.equal(chestPitch(0), 0);
  assert.equal(chestPitch(-NECK.down * 0.9), 0);
  assert.ok(Math.abs(chestPitch(-1.35) - (-1.35 + NECK.down)) < 1e-12);
  // (no step where it starts following)
  assert.ok(Math.abs(chestPitch(-NECK.down - 1e-6)) < 1e-5);
});

// How he carries the gun when he isn't using it (the owner's picks, 2026-12-08)
import { GUN_CARRY, carryPose, carryStep, newCarry, type CarryIn } from '../src/scripts/city3d/fpfeel';

const carryIn = (o: Partial<CarryIn> = {}): CarryIn => ({ move: 0, sprint: 0, air: 0, aim: false, reload: false, shot: false, looking: false, wall: Infinity, ...o });
const runCarry = (c: ReturnType<typeof newCarry>, secs: number, i: CarryIn) => {
  for (let t = 0; t < secs; t += 1 / 60) carryStep(c, 1 / 60, i);
  return c;
};

test('the carry: moving, the low ready; sprinting, across his chest; aiming, a reload or a shot brings it straight up', () => {
  const c = runCarry(newCarry(), 2, carryIn({ move: 1 }));
  assert.ok(c.low > 0.99 && c.sprint < 0.01, 'the low ready jogging');
  const pose = carryPose(c, []);
  assert.ok(pose[3] < -0.2 && pose[1] < 0, 'muzzle down, lower');
  runCarry(c, 2, carryIn({ move: 1, sprint: 1 }));
  assert.ok(c.sprint > 0.99, 'the sprint carry');
  const sprintPose = carryPose(c, []);
  assert.ok(sprintPose[3] < pose[3] && sprintPose[4] > 0.5 && sprintPose[1] < pose[1], 'further down, across, lower');
  // (aiming: up in well under the time it took to come down)
  runCarry(c, 0.25, carryIn({ move: 1, sprint: 1, aim: true }));
  assert.ok(c.low < 0.05 && c.sprint < 0.05, `up to aim: ${c.low.toFixed(3)}`);
  // (a shot from the low ready: up, and held up a while after)
  const f = runCarry(newCarry(), 2, carryIn({ move: 1 }));
  carryStep(f, 1 / 60, carryIn({ move: 1, shot: true }));
  runCarry(f, 0.25, carryIn({ move: 1 }));
  assert.ok(f.low < 0.05, 'up after a shot');
  runCarry(f, GUN_CARRY.hold, carryIn({ move: 1 }));
  assert.ok(f.low > 0.3, 'and down again once the shooting stops');
  // (a reload: up)
  const r = runCarry(newCarry(), 2, carryIn({ move: 1 }));
  runCarry(r, 0.3, carryIn({ move: 1, reload: true }));
  assert.ok(r.low < 0.05);
  // (standing, none of it; walking slowly, a little)
  assert.equal(runCarry(newCarry(), 2, carryIn()).low, 0);
});

test('the carry: relaxed standing a while, back up at anything; the wall lifts the muzzle and pulls it in', () => {
  const c = runCarry(newCarry(), GUN_CARRY.idle.after - 0.5, carryIn());
  assert.ok(c.idle < 0.01, 'not yet');
  runCarry(c, 3, carryIn());
  assert.ok(c.idle > 0.9, 'relaxed');
  const p = carryPose(c, []);
  assert.ok(p[3] < 0 && p[1] < 0 && p[6] > 1, 'down a little, breathing deeper');
  for (const what of [{ looking: true }, { move: 0.5 }, { aim: true }, { shot: true }] as Partial<CarryIn>[]) {
    const d = runCarry(newCarry(), GUN_CARRY.idle.after + 3, carryIn());
    runCarry(d, 0.25, carryIn(what));
    assert.ok(d.idle < 0.05 && d.still === 0, `up again: ${JSON.stringify(what)}`);
  }
  // (the wall: nothing past reach; all the way by reach - span; muzzle up, gun in, the carry's tip gone under it)
  const w = runCarry(newCarry(), 2, carryIn({ move: 1, wall: GUN_CARRY.wall.reach + 0.1 }));
  assert.ok(w.wall < 0.01);
  runCarry(w, 1, carryIn({ move: 1, wall: GUN_CARRY.wall.reach - GUN_CARRY.wall.span }));
  assert.ok(w.wall > 0.99);
  const q = carryPose(w, []);
  assert.ok(Math.abs(q[3] - GUN_CARRY.wall.pitch) < 0.02 && q[2] > 0.05 && Math.abs(q[4]) < 0.01, `muzzle up, in: ${q.map((n) => n.toFixed(3))}`);
  // (aiming or shooting at the wall: back on the sight)
  runCarry(w, 0.5, carryIn({ aim: true, wall: 0.2 }));
  assert.ok(w.wall < 0.01, `aimed at a wall: ${w.wall}`);
  runCarry(w, 1, carryIn({ wall: 0.2 }));
  assert.ok(w.wall > 0.99);
  runCarry(w, 0.3, carryIn({ shot: true, wall: 0.2 }));
  assert.ok(w.wall < 0.05, `shooting at a wall: ${w.wall}`);
});

test('the carry: smooth whatever happens, at any frame rate', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
    const c = newCarry();
    let last = carryPose(c, []);
    let worst = 0;
    const script: [number, Partial<CarryIn>][] = [[1, { move: 1 }], [1, { move: 1, sprint: 1 }], [0.5, { move: 1, aim: true }], [6, {}], [0.5, { looking: true }], [1, { wall: 0.4 }], [1, {}]];
    for (const [secs, i] of script)
      for (let t = 0; t < secs; t += dt) {
        carryStep(c, dt, carryIn(i));
        const p = carryPose(c, []);
        worst = Math.max(worst, ...p.map((v, k) => Math.abs(v - last[k]) / dt));
        last = p;
      }
    // (no faster than coming straight up to aim: the biggest share a second times the biggest offset)
    assert.ok(worst < GUN_CARRY.up * 1.5 + 1e-6, `dt ${dt.toFixed(4)}: ${worst.toFixed(2)} a second`);
  }
});

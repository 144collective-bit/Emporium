// The racing simulators' race: the kart park's time trial on a rig (docs/emporium-plan.md Phase 13)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, TIERS, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import { PAR, SIM_LAPS, createSim, rules, rulesFor, simPoints, simProgress, simScore, stepSim } from '../src/scripts/city3d/arcade-sim';
import { SIM_COURSES } from '../src/scripts/city3d/simrig';

const run = (s: ReturnType<typeof createSim>, inp: ArcadeInput | ((t: number) => ArcadeInput), max = 400) => {
  for (let n = 0; n < max * 60 && !s.over; n++) stepSim(s, typeof inp === 'function' ? inp(n / 60) : inp, 1 / 60);
};

test('par is the park\'s own driver\'s time on every course, a little up; finishing at it scores ten thousand', () => {
  for (const c of SIM_COURSES) {
    const s = createSim(c, 3, true);
    run(s, NO_INPUT);
    assert.ok(s.over && s.sim.player.finished && !s.timeUp, c);
    const t = s.sim.player.finishT;
    assert.ok(t <= PAR[c] && t > PAR[c] - 3, `${c}: ${t.toFixed(2)} against par ${PAR[c]}`);
    assert.ok(simPoints(s) >= 10000 && simPoints(s) < 10600);
    assert.equal(s.sim.player.lap, SIM_LAPS[c]);
    assert.ok(s.best > 0 && s.best <= t);
    assert.match(s.hud, /^Time /);
  }
  assert.equal(simScore(PAR.circuit, PAR.circuit), 10000);
  assert.ok(simScore(PAR.circuit * 1.25, PAR.circuit) === 8000);
  // (its tiers: par in reach of gold; the mark under bronze)
  assert.ok(TIERS.sim[2] <= 10000 && cabinet('sim').mark < TIERS.sim[0]);
});

test('a still kart is out of time at twice par with nothing to show; one held flat out gets somewhere', () => {
  const s = createSim('circuit', 1);
  assert.equal(s.limit, PAR.circuit * 2);
  run(s, NO_INPUT);
  assert.ok(s.over && s.timeUp);
  assert.equal(simPoints(s), 0);
  assert.equal(s.hud, 'Out of time');
  // (gas, no steering: off into the run-off and put back, round some of it)
  const g = createSim('circuit', 1);
  run(g, { ...NO_INPUT, up: true });
  assert.ok(g.over && g.timeUp);
  assert.ok(simProgress(g) > 0 && simPoints(g) > 0 && simPoints(g) <= 2000);
});

test('the controls are the park\'s: gas, brake, steer, drift; the countdown and the laps on the header', () => {
  const s = createSim('circuit', 2);
  assert.match(s.hud, /^Lap 1 of 2/);
  // (the lights first: nothing moves)
  run(s, { ...NO_INPUT, up: true }, 2);
  assert.ok(s.sim.countdown > 0 && Math.hypot(s.sim.player.vx, s.sim.player.vz) < 0.01);
  run(s, { ...NO_INPUT, up: true }, 3);
  assert.ok(s.sim.started && s.sim.player.speed > 3, 'away on the gas');
  const v = s.sim.player.speed;
  run(s, { ...NO_INPUT, down: true }, 0.6);
  assert.ok(s.sim.player.speed < v, 'the brake');
  const y0 = s.sim.player.yaw;
  run(s, { ...NO_INPUT, up: true, right: true }, 0.5);
  assert.ok(s.sim.player.yaw < y0, 'right turns it right (the park\'s yaw goes down)');
  assert.match(s.hud, /^Lap 1 of 2 · 0:/);
  // (rules for each rig's course; the default the circuit)
  assert.equal(rules.create(1).course, 'circuit');
  for (const c of SIM_COURSES) assert.equal(rulesFor(c).create(1).course, c);
});

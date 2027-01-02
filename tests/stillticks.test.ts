// A still city's ticks (stillticks.ts): under reduced motion they run on the first frame, then once the sky has
// settled somewhere that's moved on by a step, so what follows the sky (the murk, the night lights) catches up
// without anything moving, and without running (and drawing the city) on every step of the sky's glide; the ticks a
// district's chunk adds later run once as they come, and all of them again once the camera's moved on
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EYE_STEP, HOUR_STEP, SKY_STEP, createStillTicks, runTicks, skyMoved, type SkyState, type StillTick } from '../src/scripts/city3d/stillticks';

const DAY: SkyState = { night: 0, day: 1, rain: 0, hour: 13 };
const NIGHT: SkyState = { night: 1, day: 0, rain: 0, hour: 23 };
/** How many ticks the city starts with */
const N = 10;
/** Whether all of them ran, the camera staying put and none added */
const all = (still: ReturnType<typeof createStillTicks>, s: SkyState) => still.due(s, N, 0, 0) === 0;
const nan = { night: NaN, day: NaN, rain: NaN, hour: NaN };

/** The sky gliding from one state to another as sky.ts eases it (a share of what's left each frame), then held */
function glide(from: SkyState, to: SkyState, frames = 200, hold = 5): SkyState[] {
  const out: SkyState[] = [];
  let s = { ...from };
  for (let k = 0; k < frames; k++) {
    s = { night: s.night + (to.night - s.night) * 0.08, day: s.day + (to.day - s.day) * 0.08, rain: s.rain + (to.rain - s.rain) * 0.08, hour: s.hour + (to.hour - s.hour) * 0.08 };
    out.push(s);
  }
  for (let k = 0; k < hold; k++) out.push({ ...to });
  return out;
}

test('a step is a step: night, day, rain or the hour (round the clock); never ran counts as moved', () => {
  assert.equal(skyMoved(nan, DAY), true);
  assert.equal(skyMoved(DAY, DAY), false);
  assert.equal(skyMoved(DAY, NIGHT), true);
  assert.equal(skyMoved(DAY, { ...DAY, rain: SKY_STEP * 2 }), true);
  assert.equal(skyMoved(DAY, { ...DAY, hour: 13 + HOUR_STEP * 2 }), true);
  assert.equal(skyMoved(DAY, { night: SKY_STEP / 2, day: 1 - SKY_STEP / 2, rain: SKY_STEP / 2, hour: 13 + HOUR_STEP / 2 }), false);
  assert.equal(skyMoved({ ...NIGHT, hour: 23.95 }, { ...NIGHT, hour: 0.05 }), false);
});

test('the first frame runs them; a sky that holds never runs them again', () => {
  const still = createStillTicks();
  assert.equal(all(still, DAY), true);
  for (let k = 0; k < 100; k++) assert.equal(all(still, DAY), false);
});

test('day to night (the menu, the review shots): once, when the sky has settled, not on every step of the glide', () => {
  const still = createStillTicks();
  all(still, DAY);
  const frames = glide(DAY, NIGHT);
  const runs = frames.map((s) => all(still, s));
  assert.equal(runs.filter(Boolean).length, 1);
  // (and on the settled night, not on the way: within a step of it)
  assert.equal(skyMoved(frames[runs.indexOf(true)], NIGHT), false);
  // Then back to day, and rain coming on: once each
  assert.equal(glide(NIGHT, DAY).map((s) => all(still, s)).filter(Boolean).length, 1);
  assert.equal(glide(DAY, { ...DAY, rain: 1 }).map((s) => all(still, s)).filter(Boolean).length, 1);
});

test("the live clock's hour going on runs them once it's a step on, its minutes counting as settled", () => {
  const still = createStillTicks();
  all(still, DAY);
  let runs = 0;
  // (a frame a second for an hour: the hour creeps on by a 3600th each frame)
  for (let k = 0; k < 3600; k++) if (all(still, { ...DAY, hour: 13 + k / 3600 })) runs++;
  assert.ok(runs >= 3 && runs <= 4, `ran ${runs} times`);
});

test("a district's ticks, added after the first frame, run once as they come, the others left alone", () => {
  const still = createStillTicks();
  assert.equal(still.due(DAY, N, 0, 0), 0);
  assert.equal(still.due(DAY, N, 0, 0), N);
  // (two from a chunk: from the first of them on)
  assert.equal(still.due(DAY, N + 2, 0, 0), N);
  for (let k = 0; k < 100; k++) assert.equal(still.due(DAY, N + 2, 0, 0), N + 2);
  assert.equal(still.due(DAY, N + 3, 0, 0), N + 2);
  assert.equal(still.due(DAY, N + 3, 0, 0), N + 3);
});

test("ticks added in the middle of the sky's glide: the new ones there and then, all of them only once it's settled", () => {
  const still = createStillTicks();
  still.due(DAY, N, 0, 0);
  const runs = glide(DAY, NIGHT).map((s, k) => still.due(s, k < 20 ? N : N + 1, 0, 0));
  assert.equal(runs[20], N);
  assert.equal(runs.filter((r) => r === 0).length, 1);
  assert.equal(runs.filter((r) => r === N + 1).length, runs.length - 22);
});

test('the camera moving on runs them all once a step, so what they hide far off shows when you get there', () => {
  const still = createStillTicks();
  still.due(DAY, N, 0, 0);
  assert.equal(still.due(DAY, N, EYE_STEP * 0.7, 0), N);
  // (a cut to somewhere else, held)
  assert.equal(still.due(DAY, N, 600, 100), 0);
  for (let k = 0; k < 100; k++) assert.equal(still.due(DAY, N, 600, 100), N);
  // (a walk of five steps' length, a quarter of a unit a frame: once a step, not once a frame)
  let runs = 0;
  for (let d = 0; d <= EYE_STEP * 5; d += 0.25) if (still.due(DAY, N, 600, 100 + d) === 0) runs++;
  assert.equal(runs, 5);
});

test("a tick marked always (Degen's clothes upstairs, his curtains) runs every frame, and asks for no drawing by itself", () => {
  const ran: string[] = [];
  const tick = (id: string, always?: boolean): StillTick<number> => Object.assign(() => void ran.push(id), { always });
  const ticks = [tick('a'), tick('clothes', true), tick('b')];
  assert.equal(runTicks(ticks, 0, 0), true);
  assert.deepEqual(ran.splice(0), ['a', 'clothes', 'b']);
  assert.equal(runTicks(ticks, 0, 3), false);
  assert.deepEqual(ran.splice(0), ['clothes']);
  assert.equal(runTicks(ticks, 0, 2), true);
  assert.deepEqual(ran, ['clothes', 'b']);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAR_BANDS, CARS_SOUND, ENGINE_CARRIES, ENGINES_HEARD, SOURCES, bandsAt, engineHeard, heardHere, nearestEngines, passing, revsAt } from '../src/scripts/city3d/enginesound';
import { AIR, airHeard, airRevs, isAircraft } from '../src/scripts/city3d/airsound';
import { TUNES } from '../src/scripts/city3d/flight-sim';
import { PLAYER_AIRCRAFT } from '../src/scripts/city3d/vehicleids';
import { gearOf } from '../src/scripts/city3d/drive-sim';

test('an engine is louder and brighter the nearer and the harder it is going, and gone past where it carries', () => {
  for (const r of [0, 0.5, 1]) {
    let last = engineHeard(0, r);
    for (let d = 2; d <= ENGINE_CARRIES; d += 2) {
      const h = engineHeard(d, r);
      assert.ok(h.gain <= last.gain && h.top <= last.top, `${d}`);
      last = h;
    }
    assert.ok(engineHeard(ENGINE_CARRIES, r).gain < 1e-9);
  }
  assert.ok(engineHeard(20, 1).gain > engineHeard(20, 0).gain * 3);
  assert.equal(engineHeard(30, 0).gain, 0);
});

test('higher coming, lower going, never wild when a connection jumps', () => {
  assert.equal(passing(0), 1);
  assert.ok(passing(12) > 1.05 && passing(-12) < 0.96);
  for (const v of [-1e4, -100, 100, 190, 1e4]) assert.ok(passing(v) >= 0.75 && passing(v) <= 1.25, `${v}`);
});

test('the nearest few are heard, without two at the same distance taking turns', () => {
  const at = (...d: number[]) => d.map((dist, i) => ({ id: `${i}`, dist }));
  assert.deepEqual(nearestEngines(at(30, 5, 90, 8, 12, 20), new Set()).map((e) => e.dist), [5, 8, 12, 20]);
  const cars = at(10, 10, 10, 10.5, 10);
  const had = new Set(['0', '1', '2', '3']);
  assert.deepEqual(new Set(nearestEngines(cars, had).map((e) => e.id)), had);
  assert.equal(nearestEngines(cars, had).length, ENGINES_HEARD);
  // (one that's a lot nearer does take a place)
  assert.ok(nearestEngines(at(10, 10, 10, 10, 2), had).some((e) => e.id === '4'));
});

test('an engine climbs through its recordings evenly', () => {
  const bands = [{ clip: 'a', hz: 30 }, { clip: 'b', hz: 60 }, { clip: 'c', hz: 110 }];
  let last = 0;
  for (let hz = 20; hz < 200; hz += 1) {
    const on = bandsAt(bands, hz);
    assert.ok(Math.abs(on.reduce((n, b) => n + b.gain ** 2, 0) - 1) < 1e-9);
    for (const b of on) assert.ok(b.rate >= 0.5 && b.rate <= 3);
    // (every one playing sounds the same note)
    const note = on.map((b) => b.rate * bands.find((x) => x.clip === b.clip)!.hz);
    assert.ok(note.every((n) => Math.abs(n - hz) < 1e-6));
    assert.ok(note[0] > last);
    last = note[0];
  }
  assert.deepEqual(bandsAt(bands, 60).filter((b) => b.gain > 1e-6).map((b) => b.clip), ['b']);
});

test('another player is heard before the traffic, unless a car is right beside him', () => {
  const cars = [3, 9, 10, 11].map((dist, i) => ({ id: `t${i}`, dist }));
  const ids = nearestEngines([...cars, { id: 'p1', dist: 22, first: true }, { id: 'p2', dist: 40, first: true }], new Set()).map((e) => e.id);
  assert.ok(ids.includes('p1') && ids.includes('t0') && !ids.includes('p2'), ids.join());
});

test('no car is played further from its recordings than they go', () => {
  for (const [voice, s] of Object.entries(CARS_SOUND)) {
    assert.ok(s.from / CAR_BANDS[0].hz >= 0.48 && s.to / CAR_BANDS[CAR_BANDS.length - 1].hz <= 3, voice);
    assert.ok(s.from < CAR_BANDS[1].hz && s.to > CAR_BANDS[1].hz, voice);
  }
});

test('what is about is kept where it is now, one of each', () => {
  heardHere('p7', 'v8', 1, 0, 2, 6);
  heardHere('p7', 'v8', 3, 0, 2, 7);
  heardHere('c1', 'cycle', 0, 0, 0);
  assert.equal(SOURCES.size, 2);
  assert.deepEqual([SOURCES.get('p7')!.x, SOURCES.get('p7')!.speed, SOURCES.get('c1')!.speed], [3, 7, 0]);
  SOURCES.clear();
});

test('somebody else is in the gear his own would be in', () => {
  // (a car's top as TOPS has it)
  for (let v = 0.3; v < 13; v += 0.1) assert.ok(Math.abs(revsAt(v, 'car') - gearOf(v, 13).revs) < 1e-9, `${v}`);
  assert.equal(revsAt(0, 'v8'), 0);
  assert.equal(revsAt(99, 'race') <= 1, true);
  assert.ok(revsAt(7, 'kart') > revsAt(6, 'kart'));
});

test('aircraft carry by type: the prop least, the jets furthest, quieter and duller all the way', () => {
  assert.deepEqual(PLAYER_AIRCRAFT.map((id) => AIR[id].carries), [110, 200, 150, 200, 150]);
  for (const id of PLAYER_AIRCRAFT) {
    const { carries, speed } = AIR[id];
    assert.equal(speed, TUNES[id].top, id);
    const revs = airRevs(id, speed, true);
    let last = airHeard(0, carries, revs);
    for (let d = 5; d <= carries; d += 5) {
      const h = airHeard(d, carries, revs);
      assert.ok(h.gain <= last.gain && h.top <= last.top, `${id} ${d}`);
      last = h;
    }
    assert.ok(airHeard(carries * 0.8, carries, revs).gain > 0.03 && last.gain < 1e-3, id);
    // (one standing with its engine turning isn't heard across town)
    assert.ok(airHeard(carries * 0.8, carries, airRevs(id, 0, false)).gain === 0, id);
    assert.ok(airRevs(id, 0, false) < airRevs(id, 5, true) && airRevs(id, 999, true) <= 1, id);
  }
  assert.ok(isAircraft('chopper') && !isAircraft('car') && !isAircraft('cycle'));
});

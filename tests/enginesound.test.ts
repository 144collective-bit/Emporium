import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENGINE_CARRIES, ENGINES_HEARD, bandsAt, engineHeard, nearestEngines, passing } from '../src/scripts/city3d/enginesound';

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
    for (const b of on) assert.ok(b.rate >= 0.5 && b.rate <= 2);
    // (every one playing sounds the same note)
    const note = on.map((b) => b.rate * bands.find((x) => x.clip === b.clip)!.hz);
    assert.ok(note.every((n) => Math.abs(n - hz) < 1e-6));
    assert.ok(note[0] > last);
    last = note[0];
  }
  assert.deepEqual(bandsAt(bands, 60).filter((b) => b.gain > 1e-6).map((b) => b.clip), ['b']);
});

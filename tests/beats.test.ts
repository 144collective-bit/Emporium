import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addHits, findBeats, newHits } from '../src/scripts/editor/beats';

const RATE = 48000;
/** A tune: a kick on each beat, a hat between, a bass under it, from `lead` seconds in */
function tune(bpm: number, secs: number, lead = 0, tail = 0): Float32Array {
  const d = new Float32Array(secs * RATE);
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const beat = 60 / bpm;
  for (let i = 0; i < d.length; i++) {
    const t = i / RATE - lead;
    if (t < 0 || i / RATE > secs - tail) continue;
    const a = t % beat;
    const b = (t + beat / 2) % beat;
    d[i] = 0.7 * Math.sin(2 * Math.PI * (50 * a + 6 * (1 - Math.exp(-a * 30)))) * Math.exp(-a * 14) + 0.12 * noise() * Math.exp(-b * 60) + 0.08 * Math.sin(2 * Math.PI * 330 * t) + 0.02 * noise();
  }
  return d;
}
function beatsOf(d: Float32Array): number[] {
  const h = newHits(d.length / RATE);
  // (in pieces, as they're decoded)
  for (let i = 0; i < d.length; i += 1024) addHits(h, d.subarray(i, i + 1024), RATE, i / RATE);
  return findBeats(h);
}

test('the beat found at any tempo, each mark on its kick', () => {
  for (const bpm of [84, 97.3, 120, 128, 140, 165]) {
    const beats = beatsOf(tune(bpm, 20, 0.35));
    const gap = 60 / bpm;
    assert.ok(Math.abs(beats.length - 19.65 / gap) <= 2, `${bpm}: ${beats.length} beats`);
    for (const b of beats) {
      const off = (((b - 0.35 + gap / 2) % gap) + gap) % gap - gap / 2;
      assert.ok(Math.abs(off) <= 0.025, `${bpm}: ${b} is ${off} off`);
    }
  }
});

test('no beats in the quiet before and after, and none where there is no beat', () => {
  const beats = beatsOf(tune(120, 16, 3, 4));
  assert.ok(beats[0] >= 2.95 && beats[0] <= 3.6, `starts at ${beats[0]}`);
  assert.ok(beats[beats.length - 1] <= 12.1, `ends at ${beats[beats.length - 1]}`);
  assert.deepEqual(beatsOf(new Float32Array(10 * RATE)), []);
  assert.deepEqual(beatsOf(new Float32Array(10 * RATE).map((_, i) => Math.sin(i / 20) * 0.5)), [], 'one held note');
  let seed = 3;
  assert.deepEqual(beatsOf(new Float32Array(20 * RATE).map(() => (((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1) * 0.3)), [], 'a hiss');
  assert.deepEqual(beatsOf(tune(120, 1)), []);
});

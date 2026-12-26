import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDrum, play, wavOf, type Note, type Played } from '../src/scripts/music/synth';
import { scoreOf, SECS, shapeOf, TRACKS } from '../src/scripts/music/tracks';

const RATE = 22050;
function made(notes: readonly Note[], secs: number, beat = 0.5): Played {
  const g = play(notes, secs, beat, RATE);
  let was = 0;
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
    assert.ok(r.value >= was && r.value <= 1);
    was = r.value;
  }
}
const loud = (a: Float32Array, from: number, to: number) => {
  let s = 0;
  const [x, y] = [Math.floor(from * RATE), Math.min(a.length, Math.floor(to * RATE))];
  for (let i = x; i < y; i++) s += a[i] * a[i];
  return Math.sqrt(s / Math.max(1, y - x));
};
/** How much of one pitch there is */
const pitch = (a: Float32Array, hz: number) => {
  let [c, q] = [0, 0];
  for (let i = 0; i < a.length; i++) {
    c += a[i] * Math.cos((2 * Math.PI * hz * i) / RATE);
    q += a[i] * Math.sin((2 * Math.PI * hz * i) / RATE);
  }
  return Math.hypot(c, q);
};

test('every track, at any length: in its own scale, on its own grid, home at the end', () => {
  assert.equal(new Set(TRACKS.map((t) => t.id)).size, TRACKS.length);
  for (const t of TRACKS)
    for (const want of [6, 9.7, 15, 30, 61.3, 180, 999]) {
      const s = scoreOf(t, want);
      assert.equal(s.secs, Math.min(SECS.max, want));
      assert.ok(s.end < s.secs - 0.7 && s.end > s.secs - 4.6, `${t.id} at ${want}: its last chord at ${s.end}`);
      assert.ok(Math.abs(60 / s.beat / t.bpm - 1) < 0.08, `${t.id} at ${want}: ${60 / s.beat} a minute`);
      assert.equal(s.notes[0].at, 0, 'straight in');
      // (the editor's marks: something's struck at every bar's start, all the way)
      for (let b = 0; b * s.beat < s.end - 0.01; b += 4) assert.ok(s.notes.some((n) => Math.abs(n.at - b * s.beat) < 1e-6), `${t.id}: nothing on beat ${b}`);
      for (const n of s.notes) {
        assert.ok(n.at >= 0 && n.at <= s.end + 1e-9 && n.len > 0 && n.gain > 0 && n.gain <= 1.2, t.id);
        if (isDrum(n.on)) continue;
        assert.ok(t.scale.includes(((n.key % 12) + 12) % 12), `${t.id}: ${n.on} plays ${n.key}`);
        assert.ok(n.key >= 21 && n.key <= 100, `${t.id}: ${n.on} plays ${n.key}`);
      }
    }
});

test('it builds: a way in, going, all of it, a lull in a long one, all of it at the end', () => {
  for (let n = 1; n <= 120; n++) {
    const s = shapeOf(n);
    assert.equal(s.length, n);
    assert.equal(s[n - 1], 3);
    if (n >= 3) assert.equal(s[0], 1);
    if (n >= 16) assert.ok(s.lastIndexOf(1) > s.indexOf(3), `${n}: a lull`);
  }
});

test('every track played: as long as asked, loud enough, never past full, both sides, let down to nothing', () => {
  for (const t of TRACKS) {
    const s = scoreOf(t, 24);
    const p = made(s.notes, s.secs, s.beat);
    assert.equal(p.l.length, 24 * RATE);
    let top = 0;
    let mean = 0;
    for (const a of [p.l, p.r]) for (const v of a) {
      assert.ok(Number.isFinite(v));
      top = Math.max(top, Math.abs(v));
      mean += v;
    }
    assert.ok(top <= 0.97 && top > 0.4, `${t.id}: its loudest is ${top}`);
    assert.ok(Math.abs(mean / (2 * p.l.length)) < 0.002, 'level');
    const all = loud(p.l, 0, s.end);
    assert.ok(all > 0.1 && all < 0.3, `${t.id}: ${all}`);
    assert.ok(Math.abs(loud(p.r, 0, s.end) / all - 1) < 0.25, `${t.id}: leans to one side`);
    assert.ok(loud(p.l, 0, 0.5) > 0.01, `${t.id}: heard from the start`);
    assert.ok(Math.abs(p.l[p.l.length - 1]) < 1e-3 && loud(p.l, 23.95, 24) < 0.02, `${t.id}: down to nothing`);
    // fuller in the thick of it than on the way in, and never a hole
    const bar = s.beat * 4;
    assert.ok(loud(p.l, s.end - bar * 2, s.end) > loud(p.l, 0, bar), `${t.id}: it grows`);
    for (let x = 0; x < s.end; x += 0.5) assert.ok(loud(p.l, x, x + 0.5) > 0.005, `${t.id}: a hole at ${x}`);
  }
});

test('every instrument in tune, and the same every time', () => {
  for (const on of ['bass', 'grit', 'pluck', 'pad', 'wide', 'lead', 'brass', 'bow', 'round', 'low', 'keys', 'bell'] as const) {
    const p = made([{ at: 0, len: 1, on, key: 69, gain: 1, pan: 0 }], 1.5);
    const at = pitch(p.l, 440) + pitch(p.l, 880) * 0.5;
    for (const wrong of [415.3, 466.2]) assert.ok(at > 3 * pitch(p.l, wrong), `${on} is out of tune`);
  }
  const s = scoreOf(TRACKS[0], 8);
  assert.deepEqual(made(s.notes, 8).l, made(s.notes, 8).l);
});

test('a WAV file of it', () => {
  const p = made([{ at: 0, len: 0.5, on: 'keys', key: 60, gain: 1, pan: -1 }], 1);
  const b = wavOf(p);
  const v = new DataView(b.buffer);
  assert.equal(b.length, 44 + RATE * 4);
  assert.equal(new TextDecoder().decode(b.subarray(0, 4)) + new TextDecoder().decode(b.subarray(8, 16)), 'RIFFWAVEfmt ');
  assert.deepEqual([v.getUint32(4, true), v.getUint16(22, true), v.getUint32(24, true), v.getUint32(40, true)], [b.length - 8, 2, RATE, RATE * 4]);
  assert.ok(Math.abs(v.getInt16(44 + 4000 * 4, true) / 32767 - p.l[4000]) < 1e-4);
});

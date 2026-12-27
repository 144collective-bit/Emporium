/*
 * The city's own music (docs/editor-plan.md Phase 4), written here as notes and played by synth.ts: seven tracks, each
 * made to whatever length is asked for, with a way in, a rise and an ending of its own (never cut off or looped).
 * DOM-free, tested in tests/music.test.ts. Another track: a line in `TRACKS` with its tempo, scale, chords and `bar()`.
 */
import type { Note, Voice } from './synth';

/** Steps to a bar (sixteenths) */
const BAR = 16;
/** The shortest and longest one's made (s) */
export const SECS = { min: 6, max: 180 };
/** How long the last chord rings, and how far a tempo's bent to make it fit */
export const RING = 2.2;
const BEND = 0.07;

/** How full it is: 1 on the way in and in a lull, 2 as it gets going, 3 all of it */
type Level = 1 | 2 | 3;
interface Bar {
  /** Which bar, and of how many */
  i: number;
  of: number;
  level: Level;
  chord: readonly number[];
  /** The first at this level; the last before it changes */
  first: boolean;
  last: boolean;
  /** A note `step` sixteenths in, `len` long */
  put(on: Voice, step: number, len: number, key: number, gain?: number, pan?: number): void;
  /** Drums from a line of steps: `x` a hit, `o` a soft one, anything else a rest */
  beat(on: Voice, line: string, gain?: number, pan?: number, key?: number): void;
}
export interface Track {
  id: string;
  name: string;
  /** What it's for */
  mood: string;
  bpm: number;
  /** The notes it keeps to (0 to 11, from C) */
  scale: readonly number[];
  /** A chord a bar, round and round, and the one it ends on (MIDI, its root first) */
  chords: readonly (readonly number[])[];
  home: readonly number[];
  /** How late every other sixteenth is (0: dead straight) */
  swing?: number;
  bar(b: Bar): void;
  /** What the last chord's played on */
  end: readonly Voice[];
  /** Let down gently at the end, or gentle all through: no crash or rush up into what's fuller either */
  easy?: 'end' | 'all';
}

/** Up and down a chord over so many octaves */
const climb = (chord: readonly number[], octaves: number) => {
  const up = Array.from({ length: octaves }, (_, o) => chord.map((k) => k + 12 * o)).flat();
  return [...up, ...up.slice(1, -1).reverse()];
};
/** A tune over four bars: [step, length, key] */
type Tune = readonly (readonly (readonly [number, number, number])[])[];
const sing = (b: Bar, on: Voice, tune: Tune, gain = 1, up = 0) => tune[b.i % tune.length].forEach(([s, l, k]) => b.put(on, s, l, k + up, gain));

const NIGHT: Tune = [
  [[0, 6, 76], [6, 2, 74], [8, 6, 72], [14, 2, 74]],
  [[0, 6, 72], [8, 6, 69], [14, 2, 72]],
  [[0, 4, 76], [4, 6, 79], [10, 6, 76]],
  [[0, 11, 74], [12, 4, 71]],
];
const RISE: Tune = [
  [[0, 3, 79], [3, 3, 75], [6, 6, 72], [12, 4, 74]],
  [[0, 3, 75], [3, 3, 72], [6, 10, 80]],
  [[0, 3, 79], [3, 3, 75], [6, 6, 70], [12, 4, 72]],
  [[0, 6, 74], [6, 6, 77], [12, 4, 74]],
];
const RACE: Tune = [
  [[0, 6, 74], [6, 6, 77], [12, 4, 81]],
  [[0, 10, 82], [12, 4, 81]],
  [[0, 6, 79], [6, 6, 76], [12, 4, 72]],
  [[0, 8, 76], [8, 8, 69]],
];
const DAWN: Tune = [
  [[4, 4, 76], [8, 6, 72]],
  [[2, 2, 71], [4, 8, 74]],
  [[4, 4, 72], [8, 3, 69], [11, 5, 72]],
  [[0, 10, 67]],
];

/** Tallow Row's: like something wound up and left playing in a front room */
const LAMPLIGHT: Tune = [
  [[0, 6, 74], [6, 2, 76], [8, 6, 71], [14, 2, 69]],
  [[0, 6, 67], [6, 2, 69], [8, 8, 71]],
  [[0, 6, 76], [6, 2, 74], [8, 4, 72], [12, 4, 71]],
  [[0, 8, 69], [10, 6, 74]],
];

export const TRACKS: readonly Track[] = [
  {
    id: 'night',
    name: 'Night Drive',
    mood: 'Neon and open road',
    bpm: 112,
    scale: [9, 11, 0, 2, 4, 5, 7],
    chords: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]],
    home: [45, 57, 60, 64, 69],
    end: ['pad', 'pluck'],
    bar(b) {
      const [root, ...top] = b.chord;
      top.forEach((k, i) => b.put('pad', 0, 16, k, 1, i - 1));
      const run = climb(top, 2);
      for (let s = 0; s < 16; s++) b.put('pluck', s, 1, run[(b.i * 16 + s) % run.length], s % 4 ? 0.75 : 1, s % 2 ? 0.5 : -0.5);
      if (b.level === 1) return void b.beat('hat', '..x...x...x...x.', 0.6);
      for (let s = 0; s < 16; s += 2) b.put('bass', s, 1.7, root - 12 + (s % 4 ? 12 : 0), s % 4 ? 0.8 : 1);
      b.beat('kick', 'x...x...x...x...');
      b.beat('snare', b.last ? '....x.......x.xx' : '....x.......x...', 0.95);
      b.beat('hat', 'x.x.x.x.x.x.x.x.', 0.7, 0.2);
      if (b.level < 3) return;
      b.beat('open', '..x...x...x...x.', 0.7, -0.25);
      b.beat('clap', '....x.......x...', 0.7);
      sing(b, 'lead', NIGHT);
    },
  },
  {
    id: 'bell',
    name: 'First Bell',
    mood: 'A fight',
    bpm: 142,
    scale: [4, 6, 7, 9, 11, 0, 2],
    chords: [[40, 52, 55, 59], [40, 52, 55, 59], [36, 52, 55, 60], [38, 54, 57, 62]],
    home: [40, 52, 55, 59, 64],
    end: ['brass', 'grit'],
    bar(b) {
      const [root, ...top] = b.chord;
      if (b.i === 0) for (const s of [0, 3]) b.put('ring', s, 8, 76, 0.9);
      // (up to the chord's third and down to the note under it; held on the root where it leaves home)
      const riff = [0, 0, root % 12 === 4 ? 3 : root % 12 === 2 ? 4 : 0, 0, root % 12 ? -2 : 0, 0].map((d) => root + 12 + d);
      [0, 3, 6, 8, 11, 14].forEach((s, i) => b.put('grit', s, 1.6, b.level > 1 || i % 2 === 0 ? riff[i] : root + 12, s % 8 ? 0.85 : 1));
      if (b.level === 1) {
        b.beat('hat', 'x.x.x.x.x.x.x.x.', 0.6);
        if (b.last) b.beat('tom', '........x.x.xxxx', 0.8, 0, 43);
        return;
      }
      b.beat('kick', b.i % 2 ? 'x.....x...x.....' : 'x.........x..x..');
      b.beat('snare', b.last ? '........x...x.xx' : '........x.......', 1.05);
      b.beat('clap', '........x.......', 0.8);
      b.beat('hat', b.i % 2 ? 'x.x.x.x.x.xxx.xx' : 'x.x.x.xxx.x.x.x.', 0.75, 0.15);
      b.put('low', 0, 6, root - 12);
      b.put('low', 10, 5, root - 12, 0.9);
      if (b.level < 3) return;
      const stabs = b.i % 4 === 3 ? [0, 4, 8, 12] : [0, 6];
      for (const s of stabs) top.forEach((k, i) => b.put('brass', s, 2.2, k + 12, 1, i - 1));
      if (b.i % 4 === 3) b.beat('tom', '..x..x..x.x.x.x.', 0.6, 0.3, 45);
    },
  },
  {
    id: 'dawn',
    name: 'Slow Morning',
    mood: 'Warm and easy',
    bpm: 82,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [[41, 57, 60, 64], [40, 55, 59, 62], [38, 57, 60, 65], [43, 55, 60, 65]],
    home: [36, 55, 59, 64, 67],
    swing: 0.22,
    end: ['keys', 'pad'],
    easy: 'end',
    bar(b) {
      const [root, ...top] = b.chord;
      top.forEach((k, i) => {
        b.put('keys', 0, 9, k, 0.9, (i - 1) * 0.4);
        b.put('keys', b.i % 2 ? 11 : 10, 5, k, 0.6, (i - 1) * 0.4);
        b.put('pad', 0, 16, k, 0.45, i - 1);
      });
      b.put('round', 0, 7, root - (root > 40 ? 12 : 0));
      if (b.level === 1) return;
      b.put('round', 10, 4, root - (root > 40 ? 12 : 0), 0.75);
      b.beat('soft', b.i % 2 ? 'x......x..x.....' : 'x.........x.....');
      b.beat('rim', '....x.......x...', 0.9);
      b.beat('hat', 'x.o.x.ox..o.x.o.', 0.5, 0.25);
      if (b.level === 3) sing(b, 'bell', DAWN);
    },
  },
  {
    id: 'rise',
    name: 'Neon Rise',
    mood: 'Lights, a big arrival',
    bpm: 124,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [[48, 60, 63, 67], [44, 60, 63, 68], [51, 58, 63, 67], [46, 58, 62, 65]],
    home: [48, 60, 63, 67, 72],
    end: ['wide', 'pad'],
    bar(b) {
      const [root, ...top] = b.chord;
      top.forEach((k, i) => b.put('pad', 0, 16, k, b.level === 1 ? 1.1 : 0.7, i - 1));
      const run = climb(top, 2);
      for (let s = 0; s < 16; s += b.level === 1 ? 2 : 1) b.put('pluck', s, 1, run[(b.i * 16 + s) % run.length] + 12, 0.6, Math.sin(s));
      if (b.level === 1) return void b.beat('kick', b.i ? 'x...x...x...x...' : 'x.......x.......', 0.7);
      b.beat('kick', 'x...x...x...x...');
      b.beat('open', '..x...x...x...x.', 0.85, 0.2);
      b.beat('clap', b.last ? '....x.......x.xx' : '....x.......x...', 0.95);
      for (const s of [2, 6, 10, 14]) b.put('bass', s, 1.8, root - 12);
      if (b.level < 3) return;
      b.beat('hat', 'x.xxx.xxx.xxx.xx', 0.5, -0.25);
      for (const s of [0, 3, 6, 10, 13]) top.forEach((k, i) => b.put('wide', s, 2, k, 1, (i - 1) * 0.5));
      sing(b, 'lead', RISE, 0.8);
    },
  },
  {
    id: 'throttle',
    name: 'Full Throttle',
    mood: 'A race, a chase',
    bpm: 172,
    scale: [2, 4, 5, 7, 9, 10, 0],
    chords: [[38, 57, 62, 65], [34, 58, 62, 65], [36, 55, 60, 64], [45, 57, 60, 64]],
    home: [38, 57, 62, 65, 69],
    end: ['wide', 'reese'],
    bar(b) {
      const [root, ...top] = b.chord;
      top.forEach((k, i) => b.put('pad', 0, 16, k, 0.8, i - 1));
      const run = climb(top, 2);
      for (const s of [0, 3, 6, 8, 11, 14]) b.put('pluck', s, 1.5, run[(b.i * 6 + s) % run.length], s % 8 ? 0.8 : 1, s % 2 ? 0.5 : -0.5);
      if (b.level === 1) {
        b.beat('hat', 'x.x.x.x.x.x.x.x.', 0.6);
        b.beat('kick', 'x.........x.....', 0.8);
        return;
      }
      b.beat('kick', b.i % 2 ? 'x.....x...x.....' : 'x.........x.....');
      b.beat('snare', b.last ? '....x..x.x..x.xx' : '....x..o.o..x...', 1.05);
      b.beat('hat', 'x.x.x.x.x.x.x.x.', 0.8, 0.2);
      const low = root > 40 ? root - 12 : root;
      b.put('reese', 0, 9.5, low);
      b.put('reese', 10, 5.5, low, 0.9);
      if (b.level < 3) return;
      b.beat('open', '..x...x...x...x.', 0.45, -0.3);
      sing(b, 'lead', RACE);
    },
  },
  {
    id: 'seven',
    name: 'Sector 7',
    mood: 'A trailer, building',
    bpm: 96,
    scale: [2, 4, 5, 7, 9, 10, 0],
    chords: [[38, 57, 62, 65], [34, 58, 62, 65], [41, 57, 60, 65], [36, 55, 60, 64]],
    home: [38, 57, 62, 65, 69],
    end: ['brass', 'pad'],
    bar(b) {
      const [root, ...top] = b.chord;
      const [a, c, e] = top;
      // (the same figure all the way, an octave added as it grows)
      const run = [a, a, c, a, e, a, c, a, a, a, c, a, e, c, a, c];
      for (let s = 0; s < 16; s++) b.put('bow', s, 0.8, run[s], s % 4 ? 0.7 : 1, -0.4);
      b.put('boom', 0, 8, 0, b.first ? 1 : 0.7);
      b.put('round', 0, 15, root - (root > 36 ? 12 : 0), 0.8);
      if (b.level === 1) return;
      for (let s = 0; s < 16; s++) b.put('bow', s, 0.8, run[s] + 12, s % 4 ? 0.5 : 0.8, 0.4);
      b.beat('tom', b.last ? 'x..x..x.x.xxxxxx' : 'x..x..x.x..x..x.', 0.85, 0.2, 41);
      top.forEach((k, i) => b.put('brass', 0, 14, k, 0.8, i - 1));
      if (b.level < 3) return;
      b.beat('kick', 'x..x..x.x..x..x.', 0.9);
      b.beat('snare', '....x.......x...', 0.9);
      b.beat('clap', '....x.......x...', 0.6);
      top.forEach((k, i) => b.put('brass', b.i % 2 ? 8 : 0, 8, k + 12, 0.7, 1 - i));
    },
  },
  {
    id: 'lamplight',
    name: 'Leave a Light On',
    mood: 'Gaslight, going home',
    bpm: 76,
    scale: [7, 9, 11, 0, 2, 4, 6],
    chords: [[43, 59, 62, 67], [40, 59, 64, 67], [36, 60, 64, 67], [38, 57, 62, 66]],
    home: [43, 59, 62, 67, 71],
    end: ['keys', 'bell', 'pad'],
    easy: 'all',
    bar(b) {
      const [root, ...top] = b.chord;
      top.forEach((k, i) => b.put('pad', 0, 16, k, 0.7, i - 1));
      b.put('round', 0, 10, root, 0.75);
      // (a chord let go a note at a time, up and back)
      const run = climb(top, 1);
      for (let s = 0; s < 16; s += 2) b.put('keys', s, 3, run[(s / 2) % run.length], s % 8 ? 0.42 : 0.6, s % 4 ? 0.35 : -0.35);
      if (b.level === 1) return;
      sing(b, 'bell', LAMPLIGHT, b.level === 3 ? 0.8 : 0.6);
      b.put('round', 10, 5, root + 12, 0.45);
      if (b.level < 3) return;
      top.forEach((k, i) => b.put('bow', 0, 15, k, 0.5, 1 - i));
      b.beat('soft', 'x.........o.....', 0.5);
    },
  },
];
export const trackOf = (id: string) => TRACKS.find((t) => t.id === id);

/** How full each of `n` bars is: a way in, getting going, all of it, and in a long one a lull before all of it again */
export function shapeOf(n: number): Level[] {
  const out: Level[] = [];
  const way = n < 3 ? 0 : Math.max(1, Math.min(4, Math.round(n * 0.14)));
  const going = n < 2 ? 0 : Math.max(1, Math.min(8, Math.round(n * 0.25)));
  for (let i = 0; i < n; i++) out.push(i < way ? 1 : i < way + going ? 2 : 3);
  if (n >= 16) {
    // (on a four, so it falls where the chords come round)
    const at = Math.round((n * 0.62) / 4) * 4;
    for (let i = at; i < Math.min(n - 4, at + 2); i++) out[i] = 1;
  }
  return out;
}

export interface Score {
  notes: Note[];
  /** Its length, how long a beat is, and when the last chord lands (s) */
  secs: number;
  beat: number;
  end: number;
}
/** A track written out at a length: its tempo bent a little so the last chord lands with room to ring */
export function scoreOf(t: Track, want: number): Score {
  const secs = Math.max(SECS.min, Math.min(SECS.max, want));
  const plain = (60 / t.bpm) * 4;
  const n = Math.max(1, Math.round((secs - RING) / plain));
  const bar = Math.max(plain * (1 - BEND), Math.min(plain * (1 + BEND), (secs - RING) / n));
  const step = bar / BAR;
  const shape = shapeOf(n);
  const notes: Note[] = [];
  const add = (from: number) => (on: Voice, s: number, len: number, key: number, gain = 1, pan = 0) =>
    void notes.push({ at: from + (s + (Math.floor(s) % 2 ? (t.swing ?? 0) : 0)) * step, len: len * step, on, key, gain, pan: Math.max(-1, Math.min(1, pan)) });
  for (let i = 0; i < n; i++) {
    const put = add(i * bar);
    const level = shape[i];
    const first = i === 0 || shape[i - 1] !== level;
    const last = i === n - 1 || shape[i + 1] !== level;
    // (the last bar's always the one that leads home)
    const chord = t.chords[i === n - 1 ? t.chords.length - 1 : i % t.chords.length];
    t.bar({
      i, of: n, level, chord, first, last, put,
      beat: (on, line, gain = 1, pan = 0, key = 60) => [...line].forEach((c, s) => (c === 'x' || c === 'o') && put(on, s, 1, key, gain * (c === 'o' ? 0.45 : 1), pan)),
    });
    if (t.easy === 'all') continue;
    if (level > 1 && first) put('crash', 0, 16, 0, 0.8);
    // (a rush up into whatever's fuller next)
    if (i < n - 1 && shape[i + 1] > level) put('rise', 0, 16, 0, 0.8);
  }
  const end = n * bar;
  const put = add(end);
  const ring = (secs - end) / step;
  const [root, ...top] = t.home;
  for (const on of t.end) top.forEach((k, i) => put(on, 0, ring * 0.7, k, 1, (i - 1) * 0.6));
  put('bass', 0, ring * 0.5, root - (root > 40 ? 12 : 0));
  put(t.easy ? 'soft' : 'kick', 0, 1, 0);
  if (t.easy !== 'all') put('crash', 0, 16, 0, t.easy ? 0.35 : 1);
  if (!t.easy) put('boom', 0, 8, 0, 0.8);
  notes.sort((a, b) => a.at - b.at);
  return { notes, secs, beat: bar / 4, end };
}

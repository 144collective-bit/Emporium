/*
 * The beat in a piece of music (docs/editor-plan.md Phase 3), so cuts can be put on it: how hard it hits through its
 * length (`Hits`, added to a decoded piece at a time), its tempo from how that repeats, then the run of beats that
 * best sits on the hits while keeping that tempo (Ellis's beat tracking by dynamic programming). DOM-free, tested in
 * tests/beats.test.ts.
 */

/** Steps a second the hits are kept at */
export const STEPS = 100;
const BPM = { min: 70, max: 180, likely: 120 };
/** Under this (hertz) is the kick and the bass, which carry the beat */
const LOW = 150;

/** How loud each step is, low down and in all */
export interface Hits {
  low: Float32Array;
  all: Float32Array;
  /** The low pass's own memory, and where it's got to */
  a: number;
  b: number;
}
export const newHits = (secs: number): Hits => ({ low: new Float32Array(Math.ceil(secs * STEPS)), all: new Float32Array(Math.ceil(secs * STEPS)), a: 0, b: 0 });
export function addHits(h: Hits, data: Float32Array, rate: number, ts: number) {
  const k = 1 - Math.exp((-2 * Math.PI * LOW) / rate);
  const step = STEPS / rate;
  for (let i = 0; i < data.length; i++) {
    h.a += (data[i] - h.a) * k;
    h.b += (h.a - h.b) * k;
    const s = Math.floor(ts * STEPS + i * step + 1e-6);
    if (s < 0 || s >= h.low.length) continue;
    h.low[s] += h.b * h.b * step;
    h.all[s] += data[i] * data[i] * step;
  }
}

/** Less than this (in the log of how loud) is a held note's own ripple, not a hit */
const RIPPLE = 0.05;

/** Where it gets louder all at once, by how much more than usual round there (null: nowhere does) */
function onsets(h: Hits): Float32Array | null {
  const n = h.low.length;
  const raw = new Float32Array(n);
  const db = (v: number) => Math.log(1 + 3000 * v);
  for (let i = 1; i < n; i++) raw[i] = Math.max(0, db(h.low[i]) - db(h.low[i - 1])) + 0.5 * Math.max(0, db(h.all[i]) - db(h.all[i - 1]));
  const out = new Float32Array(n);
  const half = STEPS / 2;
  let sum = 0;
  for (let i = -half; i < n; i++) {
    if (i + half < n) sum += raw[i + half];
    if (i - half - 1 >= 0) sum -= raw[i - half - 1];
    if (i >= 0) out[i] = Math.max(0, raw[i] - sum / (2 * half + 1));
  }
  const rms = Math.sqrt(out.reduce((s, v) => s + v * v, 0) / Math.max(1, n));
  if (rms < RIPPLE) return null;
  for (let i = 0; i < n; i++) out[i] /= rms;
  return out;
}

/** The beats in a piece (s from its start), or none when it has no steady one */
export function findBeats(h: Hits): number[] {
  const o = h.low.length < STEPS * 3 ? null : onsets(h);
  if (!o) return [];
  const n = o.length;
  const like = (lag: number) => {
    let s = 0;
    for (let i = lag; i < n; i++) s += o[i] * o[i - lag];
    return s / (n - lag);
  };
  const least = Math.floor((60 / BPM.max) * STEPS);
  const most = Math.ceil((60 / BPM.min) * STEPS);
  const r = Array.from({ length: Math.min(n - 1, most * 2 + 2) }, (_, lag) => (lag < least - 1 ? 0 : like(lag)));
  /** (a hit's never on just one step: its neighbours count) */
  const at = (lag: number) => Math.max(r[lag - 1] ?? 0, r[lag] ?? 0, r[lag + 1] ?? 0);
  let gap = 0;
  let best = 0;
  for (let lag = least; lag <= most; lag++) {
    const octaves = Math.log2((60 * STEPS) / lag / BPM.likely);
    const s = (r[lag] + 0.5 * at(lag * 2)) * Math.exp(-0.5 * (octaves / 0.9) ** 2);
    if (s > best) {
      best = s;
      gap = lag;
    }
  }
  // (hits that come round no more often than by chance: no beat to it)
  const mean = o.reduce((s, v) => s + v, 0) / n;
  const steady = gap ? (at(gap) - mean * mean) / (1 - mean * mean) : 0;
  if (!gap || steady < 0.2) return [];

  const score = new Float32Array(n);
  const from = new Int32Array(n).fill(-1);
  const near = Array.from({ length: Math.floor(gap * 2) + 1 }, (_, d) => (d ? -60 * Math.log(d / gap) ** 2 : 0));
  for (let i = 0; i < n; i++) {
    let top = 0;
    for (let d = Math.ceil(gap / 2); d < near.length && d <= i; d++) {
      const s = score[i - d] + near[d];
      if (s > top) {
        top = s;
        from[i] = i - d;
      }
    }
    score[i] = o[i] + top;
  }
  let i = n - 1;
  for (let k = Math.max(0, n - gap); k < n; k++) if (score[k] > score[i]) i = k;
  const run: number[] = [];
  for (; i >= 0; i = from[i]) run.push(i);
  run.reverse();
  // (none in the quiet before it starts and after it stops)
  const hit = (s: number) => {
    let m = 0;
    for (let k = Math.max(0, s - 3); k <= Math.min(n - 1, s + 3); k++) m = Math.max(m, o[k]);
    return m > 1;
  };
  const first = run.findIndex(hit);
  if (first < 0) return [];
  let last = run.length - 1;
  while (!hit(run[last])) last--;
  return run.slice(first, last + 1).map((s) => s / STEPS);
}

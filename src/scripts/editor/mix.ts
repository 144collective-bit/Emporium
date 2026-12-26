/*
 * The editor's sound (docs/editor-plan.md): what of a decoded piece of a file is heard and when, the one curve that
 * keeps the whole from clipping, and the peaks a waveform's drawn from. The preview and the export both play by these.
 * DOM-free, tested in tests/cut.test.ts.
 */
import { FPS, type Clip } from './cut';

/** A decoded piece's part that's heard: when on the timeline (s), from where in the piece, how long (null: none of it) */
export interface Piece {
  when: number;
  offset: number;
  dur: number;
}
/** `ts`, `dur`: the piece's place in its file (s). `start`: the timeline's second the play begins at (nothing's heard before it) */
export function pieceOf(c: Clip, ts: number, dur: number, start = 0): Piece | null {
  const from = c.from / FPS;
  const at = c.at / FPS;
  const lo = Math.max(ts, from, from + (start - at));
  const hi = Math.min(ts + dur, from + c.len / FPS);
  return hi - lo > 1e-6 ? { when: at + (lo - from), offset: lo - ts, dur: hi - lo } : null;
}

/** A level's points from a moment on (s, from there): where it is then, and each change after */
export function levelsFrom(points: readonly (readonly [number, number])[], start: number): { at: number; level: number }[] {
  const f = start * FPS;
  const i = points.findIndex((p) => p[0] > f);
  if (i <= 0) return points.length ? (i ? [{ at: 0, level: points[points.length - 1][1] }] : points.map(([x, level]) => ({ at: (x - f) / FPS, level }))) : [];
  const [a, b] = [points[i - 1], points[i]];
  return [{ at: 0, level: a[1] + ((b[1] - a[1]) * (f - a[0])) / (b[0] - a[0]) }, ...points.slice(i).map(([x, level]) => ({ at: (x - f) / FPS, level }))];
}

/** How loud the shaper takes in (as a multiple of full), and where it starts to bend */
export const SHAPE_IN = 8;
const KNEE = 0.9;
/** One level through the limiter: as it is to the knee, then bent so it never passes full */
export function limit(x: number): number {
  const a = Math.abs(x);
  return a <= KNEE ? x : Math.sign(x) * (KNEE + (1 - KNEE) * Math.tanh((a - KNEE) / (1 - KNEE)));
}
/** The limiter as a WaveShaper's curve, for a level scaled down by `SHAPE_IN` first */
export function limitCurve(n = 16385): Float32Array<ArrayBuffer> {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = limit(((i / (n - 1)) * 2 - 1) * SHAPE_IN);
  return out;
}

/** Peaks kept a second */
export const PEAKS = 50;
/** A piece's loudest moments put into a file's peaks (0 to 255), by where it is in the file */
export function addPeaks(into: Uint8Array, data: Float32Array, rate: number, ts: number) {
  const step = rate / PEAKS;
  for (let i = 0; i < data.length; i++) {
    const p = Math.floor(ts * PEAKS + i / step + 1e-6);
    if (p < 0 || p >= into.length) continue;
    const v = Math.min(255, Math.round(Math.abs(data[i]) * 255));
    if (v > into[p]) into[p] = v;
  }
}

/*
 * A film's action slowed round its big moments (docs/film-plan.md: Phase 5's fight, Phase 6's range, Phase 7's race).
 * DOM-free, tested through tests/filmfight.test.ts and its neighbours. An action scene's own clock (a sim's seconds
 * from its start) runs slower than the film's round each `Zone`, eased in and out; worked out once a run as a table
 * of the film's (unslowed) seconds at each step of the sim's, and read both ways.
 */

/** A slowed stretch (sim seconds): the moment, how far before it and after it the slow holds, how slow (a share of real time) */
export interface Zone {
  at: number;
  before: number;
  after: number;
  rate: number;
}
/** The ease into a slowed stretch and out of it (sim seconds) */
export const EASE = 0.15;
/** The table's steps a sim second */
export const TABLE = 120;

const smooth = (x: number) => x * x * (3 - 2 * x);
/** How fast the sim runs against the film at sim second `s` (1: real time), eased in and out of each slowed stretch */
export function rateAt(zones: readonly Zone[], s: number): number {
  let r = 1;
  for (const z of zones) {
    const a = z.at - z.before;
    const b = z.at + z.after;
    if (s <= a - EASE || s >= b + EASE) continue;
    const k = s < a ? smooth((s - (a - EASE)) / EASE) : s > b ? smooth((b + EASE - s) / EASE) : 1;
    r = Math.min(r, 1 + (z.rate - 1) * k);
  }
  return r;
}

/** The film's (unslowed) seconds at each step of the sim's, over `span` sim seconds */
export function slowTable(zones: readonly Zone[], span: number): Float32Array {
  const n = Math.ceil(span * TABLE) + 1;
  const t = new Float32Array(n + 1);
  for (let i = 0; i < n; i++) t[i + 1] = t[i] + 1 / TABLE / rateAt(zones, (i + 0.5) / TABLE);
  return t;
}

/** The sim's seconds since its start for `b` of the film's unslowed seconds since then (past the table: real time) */
export function simSeconds(t: Float32Array, b: number): number {
  if (b <= 0) return b;
  const n = t.length - 1;
  if (b >= t[n]) return n / TABLE + (b - t[n]);
  let lo = 0;
  let hi = n;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (t[m] <= b) lo = m;
    else hi = m;
  }
  return (lo + (b - t[lo]) / (t[hi] - t[lo])) / TABLE;
}
/** The other way: the film's unslowed seconds since the start for `s` of the sim's */
export function unslowed(t: Float32Array, s: number): number {
  if (s <= 0) return s;
  const n = t.length - 1;
  const u = s * TABLE;
  if (u >= n) return t[n] + (s - n / TABLE);
  const i = Math.floor(u);
  return t[i] + (t[i + 1] - t[i]) * (u - i);
}

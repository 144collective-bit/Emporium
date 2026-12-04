/*
 * Orbit, the rhythm hall's second new game (docs/emporium-plan.md Phase 13: two new rhythm games on the east tower's
 * T9-12). DOM-free (on `DOM_FREE`), seeded, tested in tests/arcade-orbit.test.ts; drawn by arcade-orbit-view.ts full
 * screen as a cabinet is.
 *
 * - **The song**, the windows, points, combo, bonuses and life are the dance floor's (arcade-dance.ts), as Beat Lanes'.
 * - **The needle** sweeps round the ring once a bar (four beats), starting at the top going clockwise. **Marks** sit on
 *   the ring where the needle will be on their beat: a **tap** (the button as the needle crosses it) and a **flip**
 *   (← or → as it crosses: the needle turns back and sweeps the other way from there). The needle turns at a flip
 *   whether it's hit or not, so the marks ahead are always where it'll be (`angleAt()`).
 * - **The chart** (`orbitChart()`): from the seed, on the beat and in the busier parts the half beat; a flip now and then,
 *   never within a beat of another; marks shown from `AHEAD` beats before theirs.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';
import { CLEAR_BONUS, DRAIN, END_DELAY, FULL_BONUS, OUTRO, POINTS, REFILL, SECTIONS, SONG_BEATS, SONG_TIME, STRAY, WINDOWS, judge, multiplier, tempoAt, timeOfBeat, type Judge } from './arcade-dance';

export const W = 168;
export const H = 168;
/** The ring's middle and radius (pixels); the marks shown this many beats ahead */
export const RING = { x: W / 2, y: H / 2 + 4, r: 62 } as const;
export const AHEAD = 3.5;
/** A lap's beats */
export const LAP = 4;
const MAX_DT = 0.05;
const EPS = 1e-9;

export interface Mark {
  t: number;
  beat: number;
  kind: 'tap' | 'flip';
  /** Where on the ring (radians from the top, clockwise) */
  a: number;
  judge: Judge | null;
  at: number;
}
export interface State {
  t: number;
  marks: Mark[];
  next: number;
  /** The flips' beats in order, for the needle */
  flips: number[];
  score: number;
  combo: number;
  best: number;
  misses: number;
  life: number;
  ended: boolean;
  endT: number;
  over: boolean;
  prevTap: boolean;
  prevFlip: boolean;
  /** The last judge and when (the ring's flash) */
  flash: { judge: Judge; at: number; a: number };
  beat: number;
  ev: ChipEv[];
}

/** The needle's angle at beat `b`, turning back at each flip in `flips` (beats, in order) */
export function angleAt(b: number, flips: number[]): number {
  let a = 0;
  let dir = 1;
  let from = 0;
  for (const f of flips) {
    if (f >= b) break;
    a += dir * ((f - from) / LAP) * Math.PI * 2;
    dir = -dir;
    from = f;
  }
  return a + dir * ((b - from) / LAP) * Math.PI * 2;
}

export function orbitChart(seed: number): { marks: Mark[]; flips: number[] } {
  const r = arcadeRng(seed);
  const raw: { beat: number; kind: 'tap' | 'flip' }[] = [];
  let lastFlip = -9;
  let beat = SECTIONS[0].beats;
  let si = 1;
  let inSec = 0;
  let lastBeat = -9;
  while (beat < SONG_BEATS - 1) {
    const sec = SECTIONS[si];
    const half = beat % 1 > 0.25;
    if (r() < (half ? sec.off * 0.8 : sec.on) && beat - lastBeat >= 0.5 - EPS) {
      const flip = !half && beat - lastFlip >= 2 && r() < 0.16 + si * 0.015;
      raw.push({ beat, kind: flip ? 'flip' : 'tap' });
      if (flip) lastFlip = beat;
      lastBeat = beat;
    }
    beat += sec.grid === 1 ? 1 : 0.5;
    inSec += sec.grid === 1 ? 1 : 0.5;
    if (inSec >= sec.beats && si < SECTIONS.length - 1) {
      si++;
      inSec = 0;
    }
  }
  const flips = raw.filter((m) => m.kind === 'flip').map((m) => m.beat);
  return { flips, marks: raw.map((m) => ({ t: timeOfBeat(m.beat), beat: m.beat, kind: m.kind, a: angleAt(m.beat, flips), judge: null, at: 0 })) };
}

export function create(seed: number): State {
  const { marks, flips } = orbitChart(seed);
  return { t: 0, marks, next: 0, flips, score: 0, combo: 0, best: 0, misses: 0, life: 1, ended: false, endT: 0, over: false, prevTap: true, prevFlip: true, flash: { judge: 'miss', at: -9, a: 0 }, beat: 0, ev: [] };
}

export function step(s: State, inp: ArcadeInput, dtIn: number): void {
  s.ev.length = 0;
  if (s.over) return;
  const dt = Math.min(dtIn, MAX_DT);
  s.t += dt;
  s.beat = tempoAt(s.t).beat;
  if (s.ended) {
    if (s.t - s.endT >= END_DELAY) s.over = true;
    return;
  }
  const tap = inp.action || inp.up || inp.down;
  const flip = inp.left || inp.right;
  for (const [kind, down] of [
    ['tap', tap && !s.prevTap],
    ['flip', flip && !s.prevFlip],
  ] as const) {
    if (!down) continue;
    let best: Mark | null = null;
    for (let k = s.next; k < s.marks.length; k++) {
      const m = s.marks[k];
      if (m.t - s.t > WINDOWS.good + EPS) break;
      if (m.kind !== kind || m.judge) continue;
      if (!best || Math.abs(m.t - s.t) < Math.abs(best.t - s.t)) best = m;
    }
    const j = best ? judge(s.t - best.t) : null;
    if (best && j) {
      best.judge = j;
      best.at = s.t;
      s.combo++;
      s.best = Math.max(s.best, s.combo);
      s.score += POINTS[j] * multiplier(s.combo) * (kind === 'flip' ? 2 : 1);
      s.life = Math.min(1, s.life + REFILL[j]);
      s.flash = { judge: j, at: s.t, a: best.a };
      s.ev.push(kind === 'flip' ? 'power' : j === 'perfect' ? 'score' : 'blip');
    } else s.life = Math.max(0, s.life - STRAY);
  }
  s.prevTap = tap;
  s.prevFlip = flip;
  for (let k = s.next; k < s.marks.length; k++) {
    const m = s.marks[k];
    if (m.t > s.t - WINDOWS.good - EPS) break;
    if (!m.judge) {
      m.judge = 'miss';
      m.at = s.t;
      s.combo = 0;
      s.misses++;
      s.life = Math.max(0, s.life - DRAIN);
      s.flash = { judge: 'miss', at: s.t, a: m.a };
      s.ev.push('lose');
    }
  }
  while (s.next < s.marks.length && s.marks[s.next].judge) s.next++;
  const done = s.t >= SONG_TIME + OUTRO;
  if (s.life <= 0 || done) {
    s.ended = true;
    s.endT = s.t;
    if (done && s.life > 0) s.score += CLEAR_BONUS + (s.misses === 0 ? FULL_BONUS : 0);
  }
}

/** The needle's angle now */
export const needle = (s: State) => angleAt(s.beat, s.flips);

export const rules: ArcadeRules<State> = { w: W, h: H, create, step, score: (s) => s.score, over: (s) => s.over };

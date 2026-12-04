/*
 * Beat Lanes, the rhythm hall's first new game (docs/emporium-plan.md Phase 13, the owner's calls, 2026-12-03: two new
 * rhythm games on the east tower's T9-12). DOM-free (on `DOM_FREE`), seeded, tested in tests/arcade-beat.test.ts; drawn
 * by arcade-beat-view.ts full screen as a cabinet is. No sound but the frame's blips: the beat is the clock.
 *
 * - **The song** is the dance floor's (arcade-dance.ts `SECTIONS`, `tempoAt()`), its timing windows, points, combo
 *   multiplier, bonuses and life bar the same, so the two play alike.
 * - **Three lanes** (left, middle, right: ← , the button or ↑ , →), notes falling to the line near the bottom
 *   (`HIT_Y`). Some are **holds** (`len`): pressed on time and held to their end for `HOLD_TICK` points a beat held,
 *   let go early and the rest is lost (no miss: the hit already counted).
 * - **The chart** (`beatChart()`): from the seed, on the beat and in the busier parts the half beat; now and then two
 *   at once, never three; no lane's notes closer than `MIN_GAP`, a lane free until a hold in it has ended.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';
import { CLEAR_BONUS, DRAIN, END_DELAY, FULL_BONUS, MIN_GAP, OUTRO, POINTS, REFILL, SECTIONS, SONG_BEATS, SONG_TIME, STRAY, WINDOWS, judge, multiplier, tempoAt, timeOfBeat, type Judge } from './arcade-dance';

export const W = 160;
export const H = 216;
export const LANES = 3;
/** The hit line's middle (pixels down), the notes' fall (pixels a second), a lane's width and the first's left edge */
export const HIT_Y = H - 30;
export const SPEED = 120;
export const LANE_W = 40;
export const LANE_X = (W - LANES * LANE_W) / 2;
/** Points a beat a hold is held (times the multiplier); the shortest and longest hold (beats) */
export const HOLD_TICK = 20;
export const HOLD_BEATS = [1, 2] as const;
/** A hold let go this near its end counts as held */
export const HOLD_SLACK = 0.12;
const MAX_DT = 0.05;
const EPS = 1e-9;

export interface Note {
  t: number;
  beat: number;
  lane: 0 | 1 | 2;
  /** A hold's length (seconds; 0 a tap) and its end's beat */
  len: number;
  judge: Judge | null;
  at: number;
  /** A hold: being held, held to the end, or let go */
  hold: 'on' | 'done' | 'lost' | null;
}
export interface State {
  t: number;
  notes: Note[];
  /** The next note not yet judged (they're in time order) */
  next: number;
  score: number;
  combo: number;
  best: number;
  misses: number;
  life: number;
  ended: boolean;
  endT: number;
  over: boolean;
  prev: [boolean, boolean, boolean];
  /** Each lane's last judge and when (for the line's burst) */
  flash: { judge: Judge; at: number }[];
  beat: number;
  ev: ChipEv[];
}

export function beatChart(seed: number): Note[] {
  const r = arcadeRng(seed);
  const notes: Note[] = [];
  const free = [0, 0, 0];
  let beat = SECTIONS[0].beats;
  let si = 1;
  let inSec = 0;
  while (beat < SONG_BEATS - 1) {
    const sec = SECTIONS[si];
    const half = beat % 1 > 0.25;
    const p = half ? sec.off : sec.on;
    if (r() < p) {
      const t = timeOfBeat(beat);
      const lanes = [0, 1, 2].filter((l) => free[l] <= t + EPS);
      const count = lanes.length > 1 && !half && r() < sec.pair ? 2 : lanes.length ? 1 : 0;
      for (let n = 0; n < count; n++) {
        const lane = lanes.splice(Math.floor(r() * lanes.length), 1)[0] as 0 | 1 | 2;
        // (a hold now and then on the beat in a steadier part)
        const hb = !half && sec.grid === 1 && r() < 0.22 && beat + 3 < SONG_BEATS ? HOLD_BEATS[Math.floor(r() * HOLD_BEATS.length)] : 0;
        const len = hb ? timeOfBeat(beat + hb) - t : 0;
        notes.push({ t, beat, lane, len, judge: null, at: 0, hold: null });
        free[lane] = t + len + MIN_GAP;
      }
    }
    beat += sec.grid === 1 ? 1 : 0.5;
    inSec += sec.grid === 1 ? 1 : 0.5;
    if (inSec >= sec.beats && si < SECTIONS.length - 1) {
      si++;
      inSec = 0;
    }
  }
  return notes;
}

export function create(seed: number): State {
  return { t: 0, notes: beatChart(seed), next: 0, score: 0, combo: 0, best: 0, misses: 0, life: 1, ended: false, endT: 0, over: false, prev: [true, true, true], flash: [0, 1, 2].map(() => ({ judge: 'miss' as Judge, at: -9 })), beat: 0, ev: [] };
}

const lit = (inp: ArcadeInput): [boolean, boolean, boolean] => [inp.left, inp.action || inp.up || inp.down, inp.right];

function hit(s: State, n: Note, j: Exclude<Judge, 'miss'>) {
  n.judge = j;
  n.at = s.t;
  s.combo++;
  s.best = Math.max(s.best, s.combo);
  s.score += POINTS[j] * multiplier(s.combo);
  s.life = Math.min(1, s.life + REFILL[j]);
  s.flash[n.lane] = { judge: j, at: s.t };
  if (n.len > 0) n.hold = 'on';
  s.ev.push(j === 'perfect' ? 'score' : 'blip');
}
function miss(s: State, n: Note) {
  n.judge = 'miss';
  n.at = s.t;
  s.combo = 0;
  s.misses++;
  s.life = Math.max(0, s.life - DRAIN);
  s.flash[n.lane] = { judge: 'miss', at: s.t };
  s.ev.push('lose');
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
  const now = lit(inp);
  for (let lane = 0; lane < LANES; lane++) {
    const down = now[lane] && !s.prev[lane];
    // (a hold: kept while held; let go early and the rest is lost)
    for (const n of s.notes) {
      if (n.lane !== lane || n.hold !== 'on') continue;
      const end = n.t + n.len;
      if (!now[lane] && s.t < end - HOLD_SLACK) n.hold = 'lost';
      else if (s.t >= end) {
        n.hold = 'done';
        s.score += Math.round(HOLD_TICK * multiplier(s.combo) * Math.max(1, Math.round((n.len * tempoAt(n.t).bpm) / 60)));
        s.ev.push('power');
      }
    }
    if (!down) continue;
    let best: Note | null = null;
    for (let k = s.next; k < s.notes.length; k++) {
      const n = s.notes[k];
      if (n.t - s.t > WINDOWS.good + EPS) break;
      if (n.lane !== lane || n.judge) continue;
      if (!best || Math.abs(n.t - s.t) < Math.abs(best.t - s.t)) best = n;
    }
    const j = best ? judge(s.t - best.t) : null;
    if (best && j) hit(s, best, j);
    else s.life = Math.max(0, s.life - STRAY);
  }
  s.prev = now;
  // (notes past the line unhit)
  for (let k = s.next; k < s.notes.length; k++) {
    const n = s.notes[k];
    if (n.t > s.t - WINDOWS.good - EPS) break;
    if (!n.judge) miss(s, n);
  }
  while (s.next < s.notes.length && s.notes[s.next].judge) s.next++;
  const last = s.notes.length ? s.notes[s.notes.length - 1] : null;
  const done = s.t >= Math.max(SONG_TIME, last ? last.t + last.len : 0) + OUTRO;
  if (s.life <= 0 || done) {
    s.ended = true;
    s.endT = s.t;
    if (done && s.life > 0) s.score += CLEAR_BONUS + (s.misses === 0 ? FULL_BONUS : 0);
  }
}

/** A note's y on the screen at song time t (its head; a hold's tail is `len` above) */
export const noteY = (at: number, t: number) => HIT_Y - (at - t) * SPEED;
export const laneMid = (lane: number) => LANE_X + lane * LANE_W + LANE_W / 2;

export const rules: ArcadeRules<State> = { w: W, h: H, create, step, score: (s) => s.score, over: (s) => s.over };

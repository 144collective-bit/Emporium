/*
 * The Dance Floor, the Emporium mezzanine's step game (arcade.ts `FLOOR_GAMES`, id `dance`; docs/emporium-plan.md
 * Phase 6, the owner's call, 2026-12-02: the arrows full screen over the 3D view, Degen dancing the steps you hit).
 * DOM-free, its rules only (`rules`, the frame's `ArcadeRules`), drawn by arcade-dance-view.ts as a tall strip over the
 * city, tested in tests/arcade-dance.test.ts. No sound: the beat is the clock.
 *
 * - **The song**: `SECTIONS`, a count-in and six parts at a tempo each (120 bpm rising to 140), about ninety seconds;
 *   `tempoAt()` reads the beat and the bpm at any moment, kept in the state (`beat`, `bpm`, `section`) for the frame's
 *   lights.
 * - **The chart**: made once from `arcadeRng(seed)` (`chart()`), arrows on the beat and, in the busier parts, on the
 *   half beat, in four lanes (`LANES`: left, down, up, right), now and then two at once on a beat, never more. No lane
 *   has two arrows closer than `MIN_GAP` (wider than a press's whole window, so a press can only ever mean one arrow),
 *   and no two rows come closer than half a beat.
 * - **The arrows** scroll up from the bottom to the target row near the top (`TARGET_Y`) at `SPEED` pixels a second.
 * - **A press** is a lane's key going down (`ArcadeInput`'s left, down, up, right, each on its rising edge: the state
 *   keeps what was held, and a key held as the run starts isn't a press until it's let go). It's timed at the end of
 *   the step it comes in (a 60th of a second at most out) and judged against the nearest unjudged arrow in its lane:
 *   within `WINDOWS.perfect` of it a perfect, `WINDOWS.great` a great, `WINDOWS.good` a good (`judge()`, each edge
 *   counting as inside). A press with no arrow that near costs a sliver of life (`STRAY`) and nothing else, so mashing
 *   doesn't pay. An arrow that passes the line by more than `WINDOWS.good` unhit is a miss.
 * - **The score**: `POINTS` a judge, times the combo's multiplier (`multiplier()`: one more every `COMBO_STEP` hits in a
 *   row, up to `MULT_MAX`); reaching the song's end adds `CLEAR_BONUS`, and with no miss at all `FULL_BONUS` more. It
 *   never goes down. The mark is 20000: a player who hits most steps well clears it.
 * - **The life bar**: full at the start; a miss takes `DRAIN`, a hit gives a little back (`REFILL`). Empty ends the run;
 *   so does the song's end (`end`). Either way the run is over `END_DELAY` later, for the frame's last move.
 * - **For the 3D frame** (Degen's moves and the lights): `lastStep` (the lane, the judge, the song time), `combo`,
 *   `life`, `beat`, `bpm`, `t`, and `ended`.
 *
 * The state is plain data: the same seed and presses play the same run.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules } from './arcade';

/** The overlay's strip, in pixels (the frame draws it over the 3D view) */
export const W = 120;
export const H = 200;

/** The lanes, left to right, and the key that steps each */
export const LANES = ['left', 'down', 'up', 'right'] as const;
export type Lane = 0 | 1 | 2 | 3;
export type Judge = 'perfect' | 'great' | 'good' | 'miss';

/** How far off an arrow's time (seconds, either side) a press still counts as each judge; the edges count as inside */
export const WINDOWS = { perfect: 0.045, great: 0.09, good: 0.135 } as const;
/** What each judge scores before the multiplier */
export const POINTS: Record<Judge, number> = { perfect: 50, great: 30, good: 10, miss: 0 };
/** The multiplier: one more every `COMBO_STEP` hits in a row, no more than `MULT_MAX` */
export const COMBO_STEP = 10;
export const MULT_MAX = 4;
/** The song's end reached, and reached with no miss */
export const CLEAR_BONUS = 2000;
export const FULL_BONUS = 5000;
/** The life bar: full is 1; a miss drains, a hit gives back a little, a stray press takes a sliver */
export const DRAIN = 0.08;
export const REFILL: Record<Judge, number> = { perfect: 0.02, great: 0.015, good: 0.005, miss: 0 };
export const STRAY = 0.01;

/** The target row's middle, pixels down from the strip's top, and the arrows' climb (pixels a second) */
export const TARGET_Y = 24;
export const SPEED = 110;
/** The arrows' size (their bitmap, square, ink edge included) and the lanes' width and first left edge */
export const ARROW = 17;
export const LANE_W = 26;
export const LANE_X = 4;
/** The shortest gap between two arrows in one lane, and between two rows of arrows (seconds) */
export const MIN_GAP = 0.3;
export const ROW_GAP = 0.2;
/** Seconds after the last arrow's window before the song's done, and after the end before the run is over */
export const OUTRO = 1.5;
export const END_DELAY = 1;
/** The longest step taken as it comes (a longer one is held to it) */
export const MAX_DT = 0.05;
/** A hit's or miss's burst at the line lasts this long (seconds) */
export const BURST = 0.35;
/** Float slack for the windows' edges and the gaps */
const EPS = 1e-9;

/**
 * The song's parts: beats, tempo, the grid arrows fall on (1 a beat, 0.5 the half beat too), how likely an arrow is on
 * a beat (`on`) and on a half beat (`off`), and how likely an on-beat arrow comes with a second
 */
export interface Section {
  beats: number;
  bpm: number;
  grid: 1 | 0.5;
  on: number;
  off: number;
  pair: number;
}
export const SECTIONS: Section[] = [
  { beats: 8, bpm: 120, grid: 1, on: 0, off: 0, pair: 0 },
  { beats: 32, bpm: 120, grid: 1, on: 0.85, off: 0, pair: 0.05 },
  { beats: 32, bpm: 124, grid: 0.5, on: 0.8, off: 0.3, pair: 0.1 },
  { beats: 32, bpm: 128, grid: 0.5, on: 0.85, off: 0.4, pair: 0.12 },
  { beats: 16, bpm: 132, grid: 1, on: 0.75, off: 0, pair: 0.25 },
  { beats: 32, bpm: 136, grid: 0.5, on: 0.85, off: 0.45, pair: 0.12 },
  { beats: 40, bpm: 140, grid: 0.5, on: 0.9, off: 0.5, pair: 0.15 },
];
/** Each part's first beat and the song time it starts */
const STARTS = (() => {
  let beat = 0;
  let t = 0;
  return SECTIONS.map((sec) => {
    const at = { beat, t };
    beat += sec.beats;
    t += (sec.beats * 60) / sec.bpm;
    return at;
  });
})();
/** The song's beats, and when its last part ends (seconds) */
export const SONG_BEATS = SECTIONS.reduce((n, sec) => n + sec.beats, 0);
export const SONG_TIME = STARTS[STARTS.length - 1].t + (SECTIONS[SECTIONS.length - 1].beats * 60) / SECTIONS[SECTIONS.length - 1].bpm;

/** The beat, the bpm and the part at song time `t` (past the end, the last tempo carries on) */
export function tempoAt(t: number): { beat: number; bpm: number; section: number } {
  let i = 0;
  while (i < SECTIONS.length - 1 && t >= STARTS[i + 1].t) i++;
  const bpm = SECTIONS[i].bpm;
  return { beat: STARTS[i].beat + ((t - STARTS[i].t) * bpm) / 60, bpm, section: i };
}
/** The song time of beat `b` (`tempoAt()` the other way) */
export function timeOfBeat(b: number): number {
  let i = 0;
  while (i < SECTIONS.length - 1 && b >= STARTS[i + 1].beat) i++;
  return STARTS[i].t + ((b - STARTS[i].beat) * 60) / SECTIONS[i].bpm;
}

export interface Note {
  /** Its time (seconds into the song) and its beat */
  t: number;
  beat: number;
  lane: Lane;
  /** How it was judged (null: still to come), and the song time it was */
  judge: Judge | null;
  at: number;
}
/** A step judged: the lane, the judge, the song time */
export interface Step {
  lane: Lane;
  judge: Judge;
  at: number;
}

/** The chart from a seed: arrows in time order (a pair in lane order), the rules above kept */
export function chart(seed: number): Note[] {
  const rng = arcadeRng(seed);
  const notes: Note[] = [];
  const last = [-Infinity, -Infinity, -Infinity, -Infinity];
  let lastRow = -Infinity;
  SECTIONS.forEach((sec, i) => {
    const slots = sec.beats / sec.grid;
    const spb = 60 / sec.bpm;
    for (let k = 0; k < slots; k++) {
      const offBeat = k * sec.grid !== Math.floor(k * sec.grid);
      const beat = STARTS[i].beat + k * sec.grid;
      const t = STARTS[i].t + k * sec.grid * spb;
      // Draw every roll whether it's used or not, so one choice never shifts the rest of the song
      const r = rng();
      const rPair = rng();
      const rLane = rng();
      const rLane2 = rng();
      if (r >= (offBeat ? sec.off : sec.on) || t - lastRow < ROW_GAP - EPS) continue;
      const free = ([0, 1, 2, 3] as Lane[]).filter((l) => t - last[l] >= MIN_GAP - EPS);
      if (!free.length) continue;
      const a = free[Math.floor(rLane * free.length)];
      const row: Lane[] = [a];
      if (!offBeat && rPair < sec.pair && free.length > 1) {
        const rest = free.filter((l) => l !== a);
        row.push(rest[Math.floor(rLane2 * rest.length)]);
      }
      row.sort((p, q) => p - q);
      for (const lane of row) {
        notes.push({ t, beat, lane, judge: null, at: 0 });
        last[lane] = t;
      }
      lastRow = t;
    }
  });
  return notes;
}

/** The judge for a press `off` seconds from its arrow (either side), or null if it's too far off to count */
export function judge(off: number): Exclude<Judge, 'miss'> | null {
  const a = Math.abs(off);
  if (a <= WINDOWS.perfect + EPS) return 'perfect';
  if (a <= WINDOWS.great + EPS) return 'great';
  if (a <= WINDOWS.good + EPS) return 'good';
  return null;
}
/** The multiplier `combo` hits in a row earn */
export const multiplier = (combo: number) => Math.min(MULT_MAX, 1 + Math.floor(combo / COMBO_STEP));

export interface State {
  notes: Note[];
  /** Song time (seconds), the beat, the tempo and the part now (for the frame's lights) */
  t: number;
  beat: number;
  bpm: number;
  section: number;
  /** The song's end: the last arrow's window past, then `OUTRO` */
  end: number;
  /** The lanes' keys as held last step (for the rising edge) */
  held: [boolean, boolean, boolean, boolean];
  /** The first arrow not yet judged (every one before it is) */
  next: number;
  /** The score so far */
  points: number;
  combo: number;
  bestCombo: number;
  /** The life bar, 0 to 1 */
  life: number;
  counts: Record<Judge, number>;
  /** The last step judged, for Degen's move */
  lastStep: Step | null;
  /** The steps judged in the last `BURST` seconds (the view's bursts at the line) */
  bursts: Step[];
  /** Why the run ended (null: still dancing), and the seconds since */
  ended: 'song' | 'life' | null;
  endT: number;
}

function create(seed: number): State {
  const notes = chart(seed);
  const tp = tempoAt(0);
  return {
    notes,
    t: 0,
    beat: tp.beat,
    bpm: tp.bpm,
    section: tp.section,
    end: Math.max(SONG_TIME, (notes.length ? notes[notes.length - 1].t : 0) + WINDOWS.good) + OUTRO,
    // A key held as the run starts isn't a press until it's let go
    held: [true, true, true, true],
    next: 0,
    points: 0,
    combo: 0,
    bestCombo: 0,
    life: 1,
    counts: { perfect: 0, great: 0, good: 0, miss: 0 },
    lastStep: null,
    bursts: [],
    ended: null,
    endT: 0,
  };
}

function judged(s: State, n: Note, j: Judge) {
  n.judge = j;
  n.at = s.t;
  s.counts[j]++;
  if (j === 'miss') {
    s.combo = 0;
    s.life = Math.max(0, s.life - DRAIN);
  } else {
    s.combo++;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    s.points += POINTS[j] * multiplier(s.combo);
    s.life = Math.min(1, s.life + REFILL[j]);
  }
  const st: Step = { lane: n.lane, judge: j, at: s.t };
  s.lastStep = st;
  s.bursts.push(st);
}

/** A lane's key went down: the nearest unjudged arrow in it near enough is judged, or it's a stray */
function press(s: State, lane: Lane) {
  let best: Note | null = null;
  for (let i = s.next; i < s.notes.length && s.notes[i].t <= s.t + WINDOWS.good + EPS; i++) {
    const n = s.notes[i];
    if (n.lane !== lane || n.judge) continue;
    if (!best || Math.abs(n.t - s.t) < Math.abs(best.t - s.t)) best = n;
  }
  const j = best ? judge(best.t - s.t) : null;
  if (best && j) judged(s, best, j);
  else s.life = Math.max(0, s.life - STRAY);
}

function step(s: State, input: ArcadeInput, dt: number) {
  if (!(dt > 0)) return;
  dt = Math.min(dt, MAX_DT);
  s.t += dt;
  const tp = tempoAt(s.t);
  s.beat = tp.beat;
  s.bpm = tp.bpm;
  s.section = tp.section;
  s.bursts = s.bursts.filter((b) => s.t - b.at < BURST);
  const keys = [input.left, input.down, input.up, input.right];
  if (s.ended) {
    s.endT += dt;
    s.held = [keys[0], keys[1], keys[2], keys[3]];
    return;
  }
  // The presses, timed at this step's end
  for (let l = 0; l < 4; l++) {
    if (keys[l] && !s.held[l]) press(s, l as Lane);
    s.held[l] = keys[l];
  }
  // The arrows gone past the line unhit
  for (let i = s.next; i < s.notes.length && s.notes[i].t + WINDOWS.good + EPS < s.t; i++) if (!s.notes[i].judge) judged(s, s.notes[i], 'miss');
  while (s.next < s.notes.length && s.notes[s.next].judge) s.next++;
  if (s.life <= 0) s.ended = 'life';
  else if (s.t >= s.end) {
    s.ended = 'song';
    s.points += CLEAR_BONUS + (s.counts.miss === 0 ? FULL_BONUS : 0);
  }
}

/** Where an arrow due at song time `at` is, pixels down from the strip's top, at song time `t` */
export const arrowY = (at: number, t: number) => TARGET_Y + (at - t) * SPEED;
/** A lane's left edge, and its middle */
export const laneX = (lane: number) => LANE_X + lane * LANE_W;
export const laneMid = (lane: number) => laneX(lane) + LANE_W / 2;

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: (s) => s.points,
  over: (s) => s.ended !== null && s.endT >= END_DELAY,
};

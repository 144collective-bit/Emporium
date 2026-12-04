/*
 * Flash Wall, a machine in the west tower's skill alley (arcade.ts `ALLEY_GAMES` 'react', docs/emporium-plan.md
 * Phase 10, its mark 40): a wall of round buttons seen face on, lights popping on at them, a ring to steer onto a lit
 * one and the button to hit it before it fades. DOM-free (the arcade's `ArcadeRules`), its randomness the seed's only
 * (`arcadeRng`, kept on the state), drawn by arcade-react-view.ts, run by arcade-ui.ts, tested in
 * tests/arcade-react.test.ts.
 *
 * - **The wall** is `COLS` by `ROWS` buttons (`cellX()`, `cellY()` their centres, `BUTTON_R` their faces), a bar over
 *   it for the round's clock and a row of pips under it for the run.
 * - **The cursor** (a ring on one button) moves a button a press on the arrows, held repeating every `REPEAT`; one way
 *   at a time (across held, up and down wait). It never leaves the wall.
 * - **The lights** come in waves (`waveGap()`, `waveSize()`: one at a time, then two, then up to three), on unlit
 *   buttons away from the cursor, each lit for `lifeAt()` (`LIFE_START` down to `LIFE_END` as the round goes) and
 *   fading as it goes. A light that fades unhit is missed (`'lose'`) and breaks the run.
 * - **The button** hits the button under the ring: a lit one scores `HIT_POINTS`, and `FAST_POINTS` more in the first
 *   `FAST` of its time (`'score'`, else `'hit'`); an unlit one costs nothing but breaks the run (`'blip'`). Every
 *   `RUN_BONUS` hits in a row without a miss is `RUN_POINTS` more (`'power'`).
 * - **The round** is `ROUND` seconds; the score is the points.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';

/** The field, in pixels */
export const W = 160;
export const H = 172;
/** The wall: its buttons across and down, their spacing, their faces' radius */
export const COLS = 4;
export const ROWS = 4;
export const CELL = 36;
export const BUTTON_R = 11;
/** A button's centre, by its column and its row */
export const cellX = (c: number) => 26 + CELL * c;
export const cellY = (r: number) => 30 + CELL * r;
/** The clock's bar over the wall, and the run's pips under it */
export const BAR_Y = 5;
export const PIPS_Y = 161;
/** Seconds in a round */
export const ROUND = 30;
/** Seconds a light stays lit: at the round's start and at its end */
export const LIFE_START = 1.6;
export const LIFE_END = 0.8;
/** The share of a light's time, from its start, in which a hit is fast */
export const FAST = 1 / 3;
/** Points: a hit, a fast hit's extra, and a run's bonus every `RUN_BONUS` hits in a row */
export const HIT_POINTS = 1;
export const FAST_POINTS = 1;
export const RUN_BONUS = 5;
export const RUN_POINTS = 1;
/** Seconds between the cursor's moves while an arrow's held (the first move's on the press) */
export const REPEAT = 0.14;
/** Seconds before the first light */
export const FIRST = 0.8;
/** No new wave this close to the bell */
export const LAST = 0.4;
/** Seconds of a button's flash after a hit or a miss */
export const POP = 0.3;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
/** The round's share gone by */
const share = (t: number) => clamp(t / ROUND, 0, 1);
/** How long a light lit at `t` stays lit */
export const lifeAt = (t: number) => LIFE_START + (LIFE_END - LIFE_START) * share(t);
/** Seconds from one wave to the next */
export const waveGap = (t: number) => 1.95 - 0.6 * share(t);
/** How many lights a wave lights (`r` a draw from the seed): one, then one or two, then two or three */
export function waveSize(t: number, r: number): number {
  const p = share(t);
  if (p < 0.25) return 1;
  if (p < 0.6) return r < 0.45 ? 2 : 1;
  return r < 0.35 ? 3 : 2;
}

/** What a button's last flash was for (the view's): a hit, a fast hit, a press on an unlit one, a light that faded */
export type Pop = 'hit' | 'fast' | 'blank' | 'fade';

/** An arrow pair's hold: which way (−1, 0, 1) and the seconds to its next repeat */
interface Hold {
  dir: number;
  wait: number;
}

export interface State {
  rng: () => number;
  /** Seconds played; the round's over at `ROUND` */
  t: number;
  over: boolean;
  points: number;
  /** Lights hit (fast ones among them), lights missed, the run now and the round's best */
  hits: number;
  fast: number;
  missed: number;
  run: number;
  bestRun: number;
  /** The cursor's button */
  cx: number;
  cy: number;
  hx: Hold;
  hy: Hold;
  /** Each button's light (row by row, `cy * COLS + cx`): seconds lit left (0 dark) and its whole time */
  lit: number[];
  life: number[];
  /** Each button's flash: seconds left, and what for */
  pop: number[];
  popKind: (Pop | null)[];
  /** Seconds to the next wave */
  next: number;
  /** The chip sounds this step */
  ev: ChipEv[];
  /** The header's line: the clock */
  hud: string;
}

const clockLine = (t: number) => {
  const left = Math.max(0, Math.ceil(ROUND - t - 1e-9));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
};

export function create(seed: number): State {
  const n = COLS * ROWS;
  return {
    rng: arcadeRng(seed),
    t: 0,
    over: false,
    points: 0,
    hits: 0,
    fast: 0,
    missed: 0,
    run: 0,
    bestRun: 0,
    cx: 1,
    cy: 2,
    hx: { dir: 0, wait: 0 },
    hy: { dir: 0, wait: 0 },
    lit: new Array<number>(n).fill(0),
    life: new Array<number>(n).fill(0),
    pop: new Array<number>(n).fill(0),
    popKind: new Array<Pop | null>(n).fill(null),
    next: FIRST,
    ev: [],
    hud: clockLine(0),
  };
}

/** An arrow pair held this step: a move on the press, then one every `REPEAT` while it's held */
function hold(h: Hold, dir: number, dt: number): number {
  if (dir === 0) {
    h.dir = 0;
    h.wait = 0;
    return 0;
  }
  if (dir !== h.dir) {
    h.dir = dir;
    h.wait = REPEAT;
    return dir;
  }
  h.wait -= dt;
  if (h.wait <= 1e-9) {
    h.wait += REPEAT;
    return dir;
  }
  return 0;
}

function popAt(s: State, i: number, kind: Pop): void {
  s.pop[i] = POP;
  s.popKind[i] = kind;
}

function press(s: State): void {
  const i = s.cy * COLS + s.cx;
  if (s.lit[i] > 0) {
    const quick = s.life[i] - s.lit[i] <= s.life[i] * FAST + 1e-9;
    s.points += HIT_POINTS + (quick ? FAST_POINTS : 0);
    s.hits++;
    if (quick) s.fast++;
    s.run++;
    s.bestRun = Math.max(s.bestRun, s.run);
    s.lit[i] = 0;
    popAt(s, i, quick ? 'fast' : 'hit');
    s.ev.push(quick ? 'score' : 'hit');
    if (s.run % RUN_BONUS === 0) {
      s.points += RUN_POINTS;
      s.ev.push('power');
    }
  } else {
    s.run = 0;
    popAt(s, i, 'blank');
    s.ev.push('blip');
  }
}

/** A wave: lights on unlit buttons, not the cursor's, picked from the seed */
function wave(s: State): void {
  const k = waveSize(s.t, s.rng());
  const here = s.cy * COLS + s.cx;
  const life = lifeAt(s.t);
  for (let j = 0; j < k; j++) {
    const free: number[] = [];
    for (let i = 0; i < s.lit.length; i++) if (s.lit[i] <= 0 && i !== here) free.push(i);
    if (!free.length) return;
    const i = free[Math.floor(s.rng() * free.length)];
    s.lit[i] = life;
    s.life[i] = life;
  }
}

export function step(s: State, input: ArcadeInput, dt: number): void {
  s.ev = [];
  if (!(dt > 0) || s.over) return;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  for (let i = 0; i < s.pop.length; i++) if (s.pop[i] > 0) s.pop[i] = Math.max(0, s.pop[i] - dt);
  // The cursor (one way at a time: across over up and down), then the button on where it's got to
  const across = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  s.cx = clamp(s.cx + hold(s.hx, across, dt), 0, COLS - 1);
  s.cy = clamp(s.cy + hold(s.hy, across ? 0 : (input.down ? 1 : 0) - (input.up ? 1 : 0), dt), 0, ROWS - 1);
  if (input.pressed) press(s);
  // The lights fade; one gone dark unhit is missed
  for (let i = 0; i < s.lit.length; i++) {
    if (s.lit[i] <= 0) continue;
    s.lit[i] -= dt;
    if (s.lit[i] <= 1e-9) {
      s.lit[i] = 0;
      s.missed++;
      s.run = 0;
      popAt(s, i, 'fade');
      s.ev.push('lose');
    }
  }
  s.next -= dt;
  if (s.next <= 1e-9 && s.t < ROUND - LAST) {
    wave(s);
    s.next += waveGap(s.t);
  }
  if (s.t >= ROUND - 1e-9) {
    s.over = true;
    s.lit.fill(0);
  }
  s.hud = clockLine(s.t);
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: (s) => s.points,
  over: (s) => s.over,
};

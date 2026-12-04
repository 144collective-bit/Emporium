/*
 * Bell Ringer, a machine in the west tower's skill alley (arcade.ts `ALLEY_GAMES` 'bell', docs/emporium-plan.md
 * Phase 10, its mark 300): the fairground's strength tester, a tall tower with a puck on a rail and a bell on top, a
 * pad and a mallet at its foot, and a swing meter beside it. Five swings, each timed on the meter. DOM-free (the
 * arcade's `ArcadeRules`), its randomness the seed's only (`arcadeRng`, kept on the state), drawn by
 * arcade-bell-view.ts, run by arcade-ui.ts, tested in tests/arcade-bell.test.ts.
 *
 * - **The meter**'s needle runs up and down it (0 the foot, 1 the top) at `needleSpeed()` meter-heights a second,
 *   faster each swing. Its sweet spot is a narrow band near the top (`SWEET`, `SWEET_HALF` the band drawn).
 * - **The button** swings the mallet (`'blip'`), only while the meter's live: the swing's power is how close the
 *   needle is to `SWEET` (falling `FALLOFF` a meter-height off it), with a sliver of the seed's wobble (`WOBBLE`).
 *   Nothing swings without a press, so a still player never ends a run (nor scores).
 * - **The puck** flies up the rail (`GRAVITY`, in rails a second squared) to the swing's height and drops back
 *   (`'hit'` as it lands). Power of `RING` or more reaches the bell: `BELL_POINTS`, a flash (`'score'`); less stops
 *   short (its height `power * SHORT` of the rail) for `round(power * SWING_POINTS)`. Points count as the puck tops out.
 * - **Between swings** a short pause (`PAUSE`) after the puck lands; after the fifth, the run's over.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';

/** The field, in pixels: portrait */
export const W = 128;
export const H = 192;
/** The tower: its rail's middle (x), the puck's rest and the bell's lip (y), the pad, the bell */
export const RAIL_X = 50;
export const RAIL_BOTTOM = 160;
export const RAIL_TOP = 38;
export const PAD_Y = 166;
export const BELL_Y = 28;
/** The meter: its middle (x), its foot and its top (y) */
export const METER_X = 106;
export const METER_BOTTOM = 166;
export const METER_TOP = 30;
/** Swings in a run */
export const SWINGS = 5;
/** The sweet spot on the meter (0 to 1), the band drawn round it, and how fast power falls off away from it */
export const SWEET = 0.9;
export const SWEET_HALF = 0.015;
export const FALLOFF = 4;
/** The seed's wobble on a swing's power: up to half this either way */
export const WOBBLE = 0.02;
/** Power that rings the bell, and the points: a ring, and a swing's best short of it */
export const RING = 0.97;
export const BELL_POINTS = 100;
export const SWING_POINTS = 90;
/** How high a swing short of the bell sends the puck, as a share of its power */
export const SHORT = 0.92;
/** The puck's fall, in rails a second squared */
export const GRAVITY = 4.2;
/** Seconds of the pause after the puck lands; of the bell's flash; of the mallet's swing */
export const PAUSE = 0.6;
export const FLASH = 0.9;
export const STRIKE = 0.25;

/** The needle's speed on a swing (0 the first), meter-heights a second */
export const needleSpeed = (swing: number) => 0.8 * 1.2 ** swing;
/** A swing's power from where the needle is and the wobble's draw (0 to 1) */
export const powerOf = (needle: number, r: number) => Math.max(0, Math.min(1, 1 - FALLOFF * Math.abs(needle - SWEET) + (r - 0.5) * WOBBLE));
/** A swing's points from its power */
export const pointsOf = (power: number) => (power >= RING ? BELL_POINTS : Math.round(power * SWING_POINTS));

export type Phase = 'aim' | 'fly' | 'rest' | 'done';

export interface State {
  rng: () => number;
  /** Swings taken (the one in the air among them) */
  swing: number;
  phase: Phase;
  /** The needle's run (0 to 2: up then down) and where that puts it (0 to 1) */
  run: number;
  needle: number;
  /** The swing in the air: its power, how high it goes (0 to 1 of the rail), whether it rings */
  power: number;
  top: number;
  rings: boolean;
  /** The puck: its height on the rail (0 to 1) and speed (rails a second, up's plus); counted once it tops out */
  puck: number;
  vy: number;
  counted: boolean;
  /** Seconds left: of the pause, the bell's flash, the mallet's swing */
  wait: number;
  flash: number;
  strike: number;
  /** Each swing's points so far, and the bells rung */
  results: number[];
  bells: number;
  points: number;
  over: boolean;
  t: number;
  /** The chip sounds this step */
  ev: ChipEv[];
  /** The header's line: the swing */
  hud: string;
}

const swingLine = (s: State) => `Swing ${Math.min(SWINGS, s.swing + (s.phase === 'aim' ? 1 : 0))}/${SWINGS}`;

export function create(seed: number): State {
  const s: State = {
    rng: arcadeRng(seed),
    swing: 0,
    phase: 'aim',
    run: 0,
    needle: 0,
    power: 0,
    top: 0,
    rings: false,
    puck: 0,
    vy: 0,
    counted: false,
    wait: 0,
    flash: 0,
    strike: 0,
    results: [],
    bells: 0,
    points: 0,
    over: false,
    t: 0,
    ev: [],
    hud: '',
  };
  s.hud = swingLine(s);
  return s;
}

function swing(s: State): void {
  s.power = powerOf(s.needle, s.rng());
  s.rings = s.power >= RING;
  s.top = s.rings ? 1 : s.power * SHORT;
  s.vy = Math.sqrt(2 * GRAVITY * s.top);
  s.puck = 0;
  s.counted = false;
  s.swing++;
  s.phase = 'fly';
  s.strike = STRIKE;
  s.ev.push('blip');
}

export function step(s: State, input: ArcadeInput, dt: number): void {
  s.ev = [];
  if (!(dt > 0) || s.over) return;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  s.flash = Math.max(0, s.flash - dt);
  s.strike = Math.max(0, s.strike - dt);
  if (s.phase === 'aim') {
    s.run = (s.run + needleSpeed(s.swing) * dt) % 2;
    s.needle = s.run <= 1 ? s.run : 2 - s.run;
    if (input.pressed) swing(s);
  } else if (s.phase === 'fly') {
    s.vy -= GRAVITY * dt;
    s.puck += s.vy * dt;
    // Topped out: at the bell (it rings, and the puck drops from it) or short of it
    if (!s.counted && (s.vy <= 0 || s.puck >= s.top)) {
      s.counted = true;
      const p = pointsOf(s.power);
      s.points += p;
      s.results.push(p);
      if (s.rings) {
        s.bells++;
        s.flash = FLASH;
        s.ev.push('score');
      }
      s.puck = Math.min(s.puck, s.top);
      s.vy = Math.min(s.vy, 0);
    }
    if (s.puck <= 0) {
      s.puck = 0;
      s.vy = 0;
      s.ev.push('hit');
      s.phase = 'rest';
      s.wait = PAUSE;
    }
  } else if (s.phase === 'rest') {
    s.wait -= dt;
    if (s.wait <= 1e-9) {
      s.wait = 0;
      if (s.swing >= SWINGS) (s.phase = 'done'), (s.over = true);
      else (s.phase = 'aim'), (s.run = 0), (s.needle = 0);
    }
  }
  s.hud = swingLine(s);
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: (s) => s.points,
  over: (s) => s.over,
};

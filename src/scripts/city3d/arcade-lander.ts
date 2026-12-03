/*
 * Moon Hop, a retro cabinet in the west tower's museum (arcade.ts `RETRO_GAMES`, id `lander`, its mark 1500): its
 * rules, DOM-free (on `DOM_FREE`), drawn by arcade-lander-view.ts, run by arcade-ui.ts, tested in
 * tests/arcade-lander.test.ts. A made-up game from the arcade's made-up past: a little hopper set down on a moon.
 *
 * - **The hopper** (`tick()`): left and right turn it (`TURN`, no further over than `MAX_TILT`), the button holds its
 *   thrust (`THRUST`, along the way it points) while there's fuel (`BURN` a second); the moon's gravity pulls, and from
 *   the third level a wind pushes sideways. The field's sides and top hold it in.
 * - **The ground** (`layLevel()`): seeded from the run's own `arcadeRng()`, jagged, points `COL` apart; three flat
 *   pads on it, 1x (widest), 2x and 5x (narrowest, in a notch between peaks), marked under each by its ticks.
 * - **A landing**: its middle over a pad and no foot down off it, falling no faster than `SAFE_VY`, sliding no faster than `SAFE_VX`, no more
 *   than `SAFE_TILT` over: `PAD_POINTS` times the pad's multiplier and `FUEL_POINTS` for each unit of fuel left, then
 *   the next level (new ground, a little less fuel, more gravity, more wind).
 * - **A crash**: too fast, tilted, off the pads or a body into the rock: a life lost (`LIVES`) and the level again, its
 *   fuel topped back to the level's start. The run's over when the last is gone.
 * - **The score** is the landings' total; it never goes down.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';

/** The field, in pixels */
export const W = 160;
export const H = 144;
/** The ground's points, this far apart (the field's width is a whole number of them) */
export const COL = 4;
export const POINTS = W / COL + 1;
/** The ground's highest and lowest (on the field), and the pads' highest */
export const GROUND_TOP = 84;
export const GROUND_BOTTOM = 138;
/** The hopper's spawn height, and where its feet and body are about its middle (the view draws to these) */
export const SPAWN_Y = 16;
export const FOOT_X = 3;
export const FOOT_Y = 4;
/** Gravity (pixels a second, a second) at the first level, its rise a level, its most */
export const GRAVITY0 = 15;
export const GRAVITY_STEP = 0.7;
export const GRAVITY_MAX = 23;
/** The thrust's push, the turn (radians a second), the furthest over */
export const THRUST = 42;
export const TURN = 2.6;
export const MAX_TILT = 1.4;
/** The fuel at the first level, the less a level, the least; its burn a second of thrust */
export const FUEL0 = 100;
export const FUEL_STEP = 5;
export const FUEL_MIN = 30;
export const BURN = 8;
/** A soft landing: no faster down, no faster sideways, no more over (radians) */
export const SAFE_VY = 14;
export const SAFE_VX = 9;
export const SAFE_TILT = 0.28;
/** The fastest the hopper moves either way */
export const MAX_V = 90;
/** The wind from this level, its rise a level, its most */
export const WIND_FROM = 3;
export const WIND_STEP = 0.8;
export const WIND_MAX = 4;
export const LIVES = 3;
/** A landing's points: this times the pad's multiplier, and this a unit of fuel left */
export const PAD_POINTS = 50;
export const FUEL_POINTS = 2;
/** The pads' multipliers and their widths (in the ground's points apart) */
export const MULTS = [1, 2, 5] as const;
const PAD_SPANS = [7, 5, 4];
/** How long a landing or a crash holds before the next go (seconds) */
export const PAUSE = 1.2;

export interface Pad {
  x0: number;
  x1: number;
  y: number;
  mult: number;
}
export type Phase = 'fly' | 'landed' | 'crashed';
/** Why the last crash: down too fast or sliding (`fast`), tilted over (`tilt`), feet off the pads (`rough`), the body into the rock (`rock`) */
export type Cause = 'fast' | 'tilt' | 'rough' | 'rock';

export interface State {
  rng: () => number;
  ev: ChipEv[];
  /** The hopper: its middle, its speed (down is +), its tilt (right is +), its thrust on */
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  thrust: boolean;
  fuel: number;
  /** The level's fuel at its start, its gravity and wind, where the hopper starts it and how it's drifting */
  fuelStart: number;
  gravity: number;
  wind: number;
  spawnX: number;
  spawnVx: number;
  level: number;
  /** The ground's heights, a point every `COL` pixels; the pads on it */
  ground: number[];
  pads: Pad[];
  phase: Phase;
  /** The landing's or the crash's pause left, and seconds since it */
  timer: number;
  since: number;
  /** The last landing's pad (its multiplier) and its points */
  lastMult: number;
  lastPoints: number;
  cause: Cause | null;
  lives: number;
  score: number;
  landings: number;
  crashes: number;
  time: number;
  over: boolean;
  hud: string;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The ground's height at `x` (between its points, a straight line) */
export function groundAt(s: State, x: number): number {
  const f = clamp(x, 0, W) / COL;
  const i = Math.min(POINTS - 2, Math.floor(f));
  const k = f - i;
  return s.ground[i] * (1 - k) + s.ground[i + 1] * k;
}
/** A point of the hopper (`lx`, `ly` about its middle, up is -) in the field, tilted as it is */
export function partAt(s: State, lx: number, ly: number): [number, number] {
  const c = Math.cos(s.angle);
  const n = Math.sin(s.angle);
  return [s.x + lx * c - ly * n, s.y + lx * n + ly * c];
}
/** The pad under `x`, if any */
export const padAt = (s: State, x: number) => s.pads.find((p) => x >= p.x0 && x <= p.x1) ?? null;

/** A level's ground, pads, gravity, wind and fuel, from the run's rng */
function layLevel(s: State): void {
  const r = s.rng;
  const g: number[] = [];
  let y = 104 + r() * 24;
  for (let i = 0; i < POINTS; i++) {
    y = clamp(y + (r() - 0.5) * 22 + (114 - y) * 0.12, GROUND_TOP + 6, GROUND_BOTTOM);
    g.push(Math.round(y));
  }
  // The pads: placed at random clear of each other and the field's sides, in a random order of multipliers
  const pads: Pad[] = [];
  const used: [number, number][] = [];
  for (let k = 0; k < MULTS.length; k++) {
    const span = PAD_SPANS[k];
    let i0 = 2;
    for (let tries = 0; tries < 60; tries++) {
      i0 = 2 + Math.floor(r() * (POINTS - 4 - span));
      if (used.every(([a, b]) => i0 + span + 2 < a || i0 > b + 2)) break;
    }
    used.push([i0, i0 + span]);
    let py = 0;
    for (let i = i0; i <= i0 + span; i++) py = Math.max(py, g[i]);
    py = clamp(py - 2, GROUND_TOP + 10, GROUND_BOTTOM - 4);
    for (let i = i0; i <= i0 + span; i++) g[i] = py;
    // The 5x's in a notch: a peak either side
    if (MULTS[k] === 5) {
      g[i0 - 1] = Math.min(g[i0 - 1], py - 6 - Math.floor(r() * 5));
      g[i0 + span + 1] = Math.min(g[i0 + span + 1], py - 6 - Math.floor(r() * 5));
    } else {
      // (the others' ground falls away at their ends)
      g[i0 - 1] = Math.max(g[i0 - 1], py + 2);
      g[i0 + span + 1] = Math.max(g[i0 + span + 1], py + 2);
    }
    pads.push({ x0: i0 * COL, x1: (i0 + span) * COL, y: py, mult: MULTS[k] });
  }
  s.ground = g;
  s.pads = pads.sort((a, b) => a.x0 - b.x0);
  const lv = s.level;
  s.gravity = Math.min(GRAVITY_MAX, GRAVITY0 + (lv - 1) * GRAVITY_STEP);
  s.wind = lv >= WIND_FROM ? (r() < 0.5 ? -1 : 1) * Math.min(WIND_MAX, (lv - WIND_FROM + 1) * WIND_STEP) : 0;
  s.fuelStart = Math.max(FUEL_MIN, FUEL0 - (lv - 1) * FUEL_STEP);
  s.spawnX = Math.round(24 + r() * (W - 48));
  s.spawnVx = Math.round((r() - 0.5) * 2 * Math.min(18, 4 + lv * 2));
}

/** The hopper back at the level's start, its fuel topped back up */
function spawn(s: State): void {
  s.x = s.spawnX;
  s.y = SPAWN_Y;
  s.vx = s.spawnVx;
  s.vy = 0;
  s.angle = 0;
  s.thrust = false;
  s.fuel = s.fuelStart;
  s.phase = 'fly';
  s.timer = 0;
  s.since = 0;
}

function setHud(s: State): void {
  s.hud = `Lives ${s.lives} · Fuel ${Math.ceil(s.fuel)}`;
}

export function create(seed: number): State {
  const s: State = {
    rng: arcadeRng(seed),
    ev: [],
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    thrust: false,
    fuel: 0,
    fuelStart: 0,
    gravity: GRAVITY0,
    wind: 0,
    spawnX: 0,
    spawnVx: 0,
    level: 1,
    ground: [],
    pads: [],
    phase: 'fly',
    timer: 0,
    since: 0,
    lastMult: 0,
    lastPoints: 0,
    cause: null,
    lives: LIVES,
    score: 0,
    landings: 0,
    crashes: 0,
    time: 0,
    over: false,
    hud: '',
  };
  layLevel(s);
  spawn(s);
  setHud(s);
  return s;
}

/** The feet and the body's corners, about the hopper's middle */
const FEET: [number, number][] = [
  [-FOOT_X, FOOT_Y],
  [FOOT_X, FOOT_Y],
];
const BODY: [number, number][] = [
  [-FOOT_X, 0],
  [FOOT_X, 0],
  [0, -FOOT_Y - 1],
];

function land(s: State, pad: Pad): void {
  s.y -= Math.max(...FEET.map(([lx, ly]) => partAt(s, lx, ly)[1])) - pad.y;
  s.vx = s.vy = 0;
  s.thrust = false;
  const points = PAD_POINTS * pad.mult + Math.floor(s.fuel) * FUEL_POINTS;
  s.score += points;
  s.lastMult = pad.mult;
  s.lastPoints = points;
  s.landings++;
  s.phase = 'landed';
  s.timer = PAUSE;
  s.since = 0;
  s.ev.push('score');
}
function crash(s: State, cause: Cause): void {
  s.cause = cause;
  s.thrust = false;
  s.lives--;
  s.crashes++;
  s.phase = 'crashed';
  s.timer = PAUSE;
  s.since = 0;
  s.ev.push('lose');
}

function tick(s: State, input: ArcadeInput, h: number): void {
  s.time += h;
  if (s.phase !== 'fly') {
    s.since += h;
    s.timer -= h;
    if (s.timer > 0) return;
    if (s.phase === 'landed') {
      s.level++;
      layLevel(s);
      spawn(s);
      s.ev.push('power');
    } else if (s.lives > 0) spawn(s);
    else s.over = true;
    return;
  }
  if (input.left) s.angle -= TURN * h;
  if (input.right) s.angle += TURN * h;
  s.angle = clamp(s.angle, -MAX_TILT, MAX_TILT);
  const on = input.action && s.fuel > 0;
  if (on && !s.thrust) s.ev.push('blip');
  s.thrust = on;
  let ax = s.wind;
  let ay = s.gravity;
  if (on) {
    s.fuel = Math.max(0, s.fuel - BURN * h);
    ax += THRUST * Math.sin(s.angle);
    ay -= THRUST * Math.cos(s.angle);
  }
  s.vx = clamp(s.vx + ax * h, -MAX_V, MAX_V);
  s.vy = clamp(s.vy + ay * h, -MAX_V, MAX_V);
  s.x += s.vx * h;
  s.y += s.vy * h;
  // The field's sides and its top hold it in
  if (s.x < 5 || s.x > W - 5) {
    s.x = clamp(s.x, 5, W - 5);
    s.vx = -s.vx * 0.3;
    s.ev.push('hit');
  }
  if (s.y < 6) {
    s.y = 6;
    s.vy = Math.max(0, s.vy);
  }
  // The ground: a body part into it is a crash; the feet on it a landing if soft, square and on a pad
  if (BODY.some(([lx, ly]) => {
    const [px, py] = partAt(s, lx, ly);
    return py >= groundAt(s, px);
  })) return crash(s, 'rock');
  const feet = FEET.map(([lx, ly]) => partAt(s, lx, ly));
  if (!feet.some(([px, py]) => py >= groundAt(s, px))) return;
  // (its middle over a pad, and every foot that's down on that pad: one hanging over the pad's edge is fine)
  const pad = padAt(s, s.x);
  if (!pad || feet.some(([px, py]) => py >= groundAt(s, px) && (px < pad.x0 || px > pad.x1))) crash(s, 'rough');
  else if (s.vy > SAFE_VY || Math.abs(s.vx) > SAFE_VX) crash(s, 'fast');
  else if (Math.abs(s.angle) > SAFE_TILT) crash(s, 'tilt');
  else land(s, pad);
}

export function step(s: State, input: ArcadeInput, dt: number): void {
  s.ev = [];
  if (s.over || !(dt > 0)) return;
  const n = Math.max(1, Math.ceil(dt * 60 - 1e-6));
  for (let i = 0; i < n && !s.over; i++) tick(s, input, dt / n);
  setHud(s);
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: (s) => s.score,
  over: (s) => s.over,
};

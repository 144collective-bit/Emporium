/*
 * Hoop Shot, the west tower's skill alley machine (arcade.ts `ALLEY_GAMES` 'hoops', docs/emporium-plan.md Phase 10,
 * its mark 40): sink all you can in 45 seconds, seen from the side on a portrait field of 160 by 208 pixels. DOM-free
 * (the arcade's `ArcadeRules`), its randomness the seed's only (`arcadeRng`, kept on the state), drawn by
 * arcade-hoops-view.ts, run by arcade-ui.ts, tested in tests/arcade-hoops.test.ts.
 *
 * - **The shot**: left and right turn the aim (`AIM_MIN` to `AIM_MAX`, up from flat); hold the button and the power
 *   meter rises and falls (`METER` a second, a triangle); let go and the ball leaves the shooter's spot (`LAUNCH`) at
 *   a speed from the meter (`VMIN` to `VMAX`), along the aim, and flies under `GRAVITY`.
 * - **Rapid fire** as a real machine: the next ball's ready `READY` seconds after a shot, up to `MAX_AIR` in the air.
 * - **The hoop**: a rim (its two edges, `RIM_HALF` either side of its middle, each a small round post `RIM_R`) at
 *   `RIM_Y`, the backboard behind it (`BOARD_GAP` past the back edge, `BOARD_TOP` to `BOARD_BOT`). The ball comes off
 *   the rim's edges (`RIM_E`) and the board (`BOARD_E`); its middle falling through the rim between the edges is a
 *   basket. It's moved in substeps of under a pixel, so it never passes through the rim or the board.
 * - **The round**: `ROUND` seconds; after `SLIDE_AT` the hoop slides side to side (`SLIDE`, its period and which way
 *   first the seed's); a basket's `POINTS`, and `LATE_POINTS` in the last `LATE` seconds (their start a chip of its
 *   own). No shot once the clock's
 *   done; the run's over when it is and no ball's still in the air. Score = points.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';


/** The field, in pixels: portrait */
export const W = 160;
export const H = 208;
/** Pixels a second squared, down */
export const GRAVITY = 260;
export const BALL_R = 4;
/** Where each ball leaves from */
export const LAUNCH = { x: 20, y: 168 } as const;
/** The aim, in radians up from flat: its range, where it starts, how fast it turns */
export const AIM_MIN = (40 * Math.PI) / 180;
export const AIM_MAX = (84 * Math.PI) / 180;
export const AIM0 = (68 * Math.PI) / 180;
export const AIM_RATE = 0.9;
/** The power meter: the share it rises (or falls) a second; the ball's speed at none and at full */
export const METER = 1.25;
export const VMIN = 150;
export const VMAX = 300;
/** Seconds from a shot to the next ball, and how many may be in the air at once */
export const READY = 0.4;
export const MAX_AIR = 3;
/** The hoop: the rim's height, its middle (before it slides), its half-width to each edge's post, the posts' radius */
export const RIM_Y = 84;
export const HOOP_X = 114;
export const RIM_HALF = 11;
export const RIM_R = 1.5;
/** The backboard: how far behind the rim's back edge, its top and bottom, its face's half-thickness */
export const BOARD_GAP = 4;
export const BOARD_TOP = RIM_Y - 34;
export const BOARD_BOT = RIM_Y + 6;
export const BOARD_R = 1.5;
/** What the rim and the board give back */
export const RIM_E = 0.5;
export const BOARD_E = 0.6;
/** The round, when the hoop starts sliding and how far each way, the late seconds' and the points */
export const ROUND = 45;
export const SLIDE_AT = 20;
export const SLIDE = 16;
export const LATE = 10;
export const POINTS = 2;
export const LATE_POINTS = 3;
/** A ball in the air longer than this is gone (it can't, but nothing waits for ever) */
const LIFE = 6;

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds in the air */
  age: number;
  /** Gone through the hoop (counted), or come up under the rim (can't count) */
  scored: boolean;
  under: boolean;
  /** Seconds of the flash for touching the rim or the board */
  hit: number;
}

export interface State {
  rng: () => number;
  /** Seconds played */
  t: number;
  /** The aim (radians up from flat) and the meter (0 to 1), whether it's filling and which way it's going */
  aim: number;
  power: number;
  charging: boolean;
  rising: boolean;
  /** Seconds until the next ball's ready */
  ready: number;
  balls: Ball[];
  /** The hoop's middle, and how it slides: which way first (1 or −1) and its period (seconds) */
  hoopX: number;
  dir: number;
  period: number;
  points: number;
  baskets: number;
  shots: number;
  /** Seconds of a basket's flash and its net's swish, and whether it was a late one (3) */
  flash: number;
  late: boolean;
  over: boolean;
  /** What happened this step, for the chip sounds */
  ev: ChipEv[];
  /** The header's line: the clock */
  hud: string;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** The clock as the header shows it */
export function clockText(left: number): string {
  const n = Math.max(0, Math.ceil(left - 1e-9));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
}

/** Where the hoop is at a time (still before `SLIDE_AT`, then sliding side to side) */
export function hoopAt(s: Pick<State, 'dir' | 'period'>, t: number): number {
  if (t < SLIDE_AT) return HOOP_X;
  return HOOP_X + s.dir * SLIDE * Math.sin(((t - SLIDE_AT) * 2 * Math.PI) / s.period);
}
/** The rim's edges' posts and the board's face, for a hoop's middle */
export const rimFront = (hx: number) => hx - RIM_HALF;
export const rimBack = (hx: number) => hx + RIM_HALF;
export const boardX = (hx: number) => hx + RIM_HALF + BOARD_GAP;

/** The ball's speed for a meter's reading */
export const speedOf = (power: number) => VMIN + clamp(power, 0, 1) * (VMAX - VMIN);

/** A ball ready to go: the clock's not done, the last one's long enough gone, not too many up */
export const canShoot = (s: State) => !s.over && s.t < ROUND && s.ready <= 0 && s.balls.length < MAX_AIR;

export function create(seed: number): State {
  const rng = arcadeRng(seed);
  const dir = rng() < 0.5 ? -1 : 1;
  const period = 6 + rng() * 2;
  return {
    rng,
    t: 0,
    aim: AIM0,
    power: 0,
    charging: false,
    rising: true,
    ready: 0,
    balls: [],
    hoopX: HOOP_X,
    dir,
    period,
    points: 0,
    baskets: 0,
    shots: 0,
    flash: 0,
    late: false,
    over: false,
    ev: [],
    hud: clockText(ROUND),
  };
}

/** Pushes the ball out of a round post at (px, py) of radius `r`, its speed into it given back `e` of */
function post(b: Ball, px: number, py: number, r: number, e: number): boolean {
  const dx = b.x - px;
  const dy = b.y - py;
  const d = Math.hypot(dx, dy);
  const min = BALL_R + r;
  if (d >= min || d < 1e-9) return false;
  const nx = dx / d;
  const ny = dy / d;
  b.x = px + nx * min;
  b.y = py + ny * min;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    // Back off it, a little of its slide along it lost too
    const tx = b.vx - vn * nx;
    const ty = b.vy - vn * ny;
    b.vx = tx * 0.92 - e * vn * nx;
    b.vy = ty * 0.92 - e * vn * ny;
  }
  return true;
}

/** One ball moved a substep: gravity, the rim's posts, the board, a basket */
function move(s: State, b: Ball, h: number): void {
  const hx = s.hoopX;
  const y0 = b.y;
  b.vy += GRAVITY * h;
  b.x += b.vx * h;
  b.y += b.vy * h;
  let touched = false;
  for (const px of [rimFront(hx), rimBack(hx)]) if (post(b, px, RIM_Y, RIM_R, RIM_E)) touched = true;
  // The board: its face a line, `BOARD_TOP` to `BOARD_BOT`
  const bx = boardX(hx);
  if (post(b, bx, clamp(b.y, BOARD_TOP, BOARD_BOT), BOARD_R, BOARD_E)) touched = true;
  if (touched) {
    if (b.hit <= 0) s.ev.push('hit');
    b.hit = 0.1;
  }
  // Through the rim: its middle crossing the rim's line between the edges, falling (or up under it, never to count)
  const inside = b.x > rimFront(hx) && b.x < rimBack(hx);
  if (!b.scored && inside && y0 < RIM_Y && b.y >= RIM_Y && b.vy > 0 && !b.under) {
    b.scored = true;
    const late = s.t >= ROUND - LATE;
    s.points += late ? LATE_POINTS : POINTS;
    s.baskets++;
    s.flash = 0.5;
    s.late = late;
    s.ev.push('score');
    // The net takes its speed
    b.vx *= 0.35;
    b.vy = Math.min(b.vy, 70);
  } else if (inside && y0 > RIM_Y && b.y <= RIM_Y) b.under = true;
}

/** The ball let go, at the meter's speed along the aim */
function shoot(s: State): void {
  const v = speedOf(s.power);
  s.balls.push({ x: LAUNCH.x, y: LAUNCH.y, vx: Math.cos(s.aim) * v, vy: -Math.sin(s.aim) * v, age: 0, scored: false, under: false, hit: 0 });
  s.shots++;
  s.ready = READY;
  s.charging = false;
  s.power = 0;
  s.rising = true;
  s.ev.push('blip');
}

export function step(s: State, input: ArcadeInput, dt: number): void {
  s.ev = [];
  if (!(dt > 0) || s.over) return;
  dt = Math.min(dt, 0.05);
  if (s.t < ROUND - LATE && s.t + dt >= ROUND - LATE) s.ev.push('power');
  s.t += dt;
  s.flash = Math.max(0, s.flash - dt);
  s.ready = Math.max(0, s.ready - dt);
  s.hoopX = hoopAt(s, s.t);
  // The aim
  const turn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  s.aim = clamp(s.aim + turn * AIM_RATE * dt, AIM_MIN, AIM_MAX);
  // The meter: filling from a press while a ball's ready, rising and falling while it's held, let go to shoot
  if (s.t >= ROUND) (s.charging = false), (s.power = 0);
  else if (!s.charging && (input.pressed || input.action) && canShoot(s)) (s.charging = true), (s.power = 0), (s.rising = true);
  else if (s.charging && input.action) {
    s.power += (s.rising ? 1 : -1) * METER * dt;
    if (s.power >= 1) (s.power = 2 - s.power), (s.rising = false);
    if (s.power <= 0) (s.power = -s.power), (s.rising = true);
    s.power = clamp(s.power, 0, 1);
  }
  if (s.charging && !input.action) shoot(s);
  // The balls, in substeps of under a pixel
  for (const b of s.balls) {
    b.age += dt;
    b.hit = Math.max(0, b.hit - dt);
    const n = Math.min(40, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 0.75) + 1);
    for (let i = 0; i < n; i++) move(s, b, dt / n);
  }
  const kept = s.balls.filter((b) => b.age < LIFE && b.y < H + BALL_R + 2 && b.x > -BALL_R - 20 && b.x < W + BALL_R + 20);
  if (kept.length < s.balls.length && s.balls.some((b) => !b.scored && !kept.includes(b))) s.ev.push('lose');
  s.balls = kept;
  if (s.t >= ROUND && s.balls.length === 0) s.over = true;
  s.hud = clockText(ROUND - s.t);
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: (s) => s.points,
  over: (s) => s.over,
};

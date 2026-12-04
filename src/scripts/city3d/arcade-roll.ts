/*
 * Ring Roll, the west tower's skill alley ramp (arcade.ts `ALLEY_GAMES` 'roll', docs/emporium-plan.md Phase 10, its
 * mark 250): nine balls rolled up a ramp, over a hump and into the rings, seen from above on a portrait field of 144
 * by 216 pixels, the ramp running up the screen. DOM-free (the arcade's `ArcadeRules`), its randomness the seed's only
 * (`arcadeRng`, kept on the state), drawn by arcade-roll-view.ts, run by arcade-ui.ts, tested in
 * tests/arcade-roll.test.ts.
 *
 * - **The roll**: left and right turn the aim (up to `AIM_MAX` either side of straight up the lane); hold the button
 *   and the power meter rises and falls (`METER` a second, a triangle); let go and the ball leaves the foot of the
 *   lane (`START`) at a speed from the meter (`VMIN` to `VMAX`). The ramp slows it (`SLOPE`) and the rails turn it
 *   back (`RAIL_E`); one too slow to reach the hump rolls back down, nothing scored.
 * - **The hop**: over the hump (`HUMP_Y`) it's thrown up by its speed (`HOP`), flies on under `GZ`, off the back wall
 *   (`BACK`, `BACK_E` of its speed back) and the rails, and lands. Where it lands, give or take a little of the seed's
 *   (`SCATTER`), says where it goes: a corner pocket (`POCKETS`, 100), else the smallest ring round it (`RINGS`: 10
 *   to 50, nested, the smaller ones higher up), else, above the rings, it runs down into the first ring it meets;
 *   short of them, or wide, it's the gutter (0). It runs to that ring's hole (`holeOf()`) and drops.
 * - **The run**: `BALLS` balls; the score is their sum (at most `BALLS` × 100). Over once the last has dropped.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';


/** The field, in pixels: portrait, the ramp running up it */
export const W = 144;
export const H = 216;
/** The rails either side of the lane and the board */
export const LEFT = 12;
export const RIGHT = 132;
/** The back wall's face */
export const BACK = 12;
export const BALL_R = 4;
/** Where each ball's rolled from */
export const START = { x: 72, y: 200 } as const;
/** The hump's crest, and the gutter's line in front of it */
export const HUMP_Y = 120;
export const GUTTER_Y = 110;
/** The aim (radians off straight up the lane, right +): its widest and how fast it turns */
export const AIM_MAX = 0.3;
export const AIM_RATE = 0.5;
/** The power meter: the share it rises (or falls) a second; the ball's speed at none and at full */
export const METER = 1;
export const VMIN = 120;
export const VMAX = 330;
/** The ramp's pull back down (pixels a second squared), what a rail gives back */
export const SLOPE = 200;
export const RAIL_E = 0.7;
/** The hop: how fast it's thrown up for its speed, the pull down in the air, what the back wall gives back */
export const HOP = 0.325;
export const GZ = 400;
export const BACK_E = 0.4;
/** How far a landing may wander (pixels, either way) */
export const SCATTER = 3;
/** The rings, outside in: each its points, its middle and its radius */
export const RINGS: { value: number; x: number; y: number; r: number }[] = [
  { value: 10, x: 72, y: 62, r: 40 },
  { value: 20, x: 72, y: 55, r: 31 },
  { value: 30, x: 72, y: 49, r: 23 },
  { value: 40, x: 72, y: 43, r: 15 },
  { value: 50, x: 72, y: 37, r: 8 },
];
/** The two corner pockets */
export const POCKET_VALUE = 100;
export const POCKET_R = 6;
export const POCKETS: { x: number; y: number }[] = [
  { x: 26, y: 26 },
  { x: 118, y: 26 },
];
export const BALLS = 9;
/** Seconds a ball takes running to its hole, and dropping in */
export const SETTLE = 0.35;
export const DROP = 0.45;

export type Phase = 'aim' | 'roll' | 'air' | 'settle' | 'drop' | 'done';

export interface State {
  rng: () => number;
  phase: Phase;
  /** The aim, and the meter (0 to 1), whether it's filling and which way it's going */
  aim: number;
  power: number;
  charging: boolean;
  rising: boolean;
  /** The ball: where it is on the ramp, its height over it, and how fast each way */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Where it came down (before the scatter; null rolled back), where it settled (after it), the hole it's running to, its points, and the seconds of this part */
  landed: { x: number; y: number } | null;
  from: { x: number; y: number };
  hole: { x: number; y: number };
  value: number;
  timer: number;
  /** Balls rolled, and each one's points */
  thrown: number;
  scores: number[];
  total: number;
  /** Seconds of the last ball's flash, and its points (0 the gutter) */
  flash: number;
  lit: number;
  /** Seconds played */
  t: number;
  over: boolean;
  /** What happened this step, for the chip sounds */
  ev: ChipEv[];
  /** The header's line: which ball */
  hud: string;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** The ball's speed for a meter's reading */
export const speedOf = (power: number) => VMIN + clamp(power, 0, 1) * (VMAX - VMIN);

/** Where a ball that's settled at a point goes, and its points: a pocket, the smallest ring round it, down into the
 * first ring under it, or the gutter */
export function valueAt(x: number, y: number): number {
  for (const p of POCKETS) if (Math.hypot(x - p.x, y - p.y) <= POCKET_R) return POCKET_VALUE;
  const inner = (px: number, py: number) => {
    for (let i = RINGS.length - 1; i >= 0; i--) if (Math.hypot(px - RINGS[i].x, py - RINGS[i].y) <= RINGS[i].r) return RINGS[i].value;
    return 0;
  };
  const v = inner(x, y);
  if (v || y >= RINGS[0].y) return v;
  // Above the rings: it runs down the board into the first it meets (or past them all, to the gutter)
  for (let yy = y; yy < RINGS[0].y; yy += 0.5) {
    const w = inner(x, yy);
    if (w) return w;
  }
  return 0;
}

/** The hole a ring's ball drops through: the foot of its band (the 50's its middle); a pocket's its own; the
 * gutter's in front of the hump, under where it landed */
export function holeOf(value: number, x: number, y: number): { x: number; y: number } {
  if (value === POCKET_VALUE) {
    const p = POCKETS.reduce((a, b) => (Math.hypot(x - a.x, y - a.y) <= Math.hypot(x - b.x, y - b.y) ? a : b));
    return { x: p.x, y: p.y };
  }
  const i = RINGS.findIndex((r) => r.value === value);
  if (i < 0) return { x: clamp(x, LEFT + BALL_R, RIGHT - BALL_R), y: GUTTER_Y };
  const r = RINGS[i];
  const next = RINGS[i + 1];
  return next ? { x: r.x, y: Math.round((r.y + r.r + next.y + next.r) / 2) } : { x: r.x, y: r.y };
}

function ballText(s: State): string {
  const n = s.phase === 'aim' ? s.thrown + 1 : s.thrown;
  return `Ball ${clamp(n, 1, BALLS)}/${BALLS}`;
}

export function create(seed: number): State {
  const s: State = {
    rng: arcadeRng(seed),
    phase: 'aim',
    aim: 0,
    power: 0,
    charging: false,
    rising: true,
    x: START.x,
    y: START.y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    landed: null,
    from: { x: START.x, y: START.y },
    hole: { x: START.x, y: START.y },
    value: 0,
    timer: 0,
    thrown: 0,
    scores: [],
    total: 0,
    flash: 0,
    lit: 0,
    t: 0,
    over: false,
    ev: [],
    hud: '',
  };
  s.hud = ballText(s);
  return s;
}

/** Off the rails (the lane's and the board's) */
function rails(s: State): void {
  if (s.x < LEFT + BALL_R) (s.x = LEFT + BALL_R), (s.vx = Math.abs(s.vx) * RAIL_E), s.ev.push('hit');
  else if (s.x > RIGHT - BALL_R) (s.x = RIGHT - BALL_R), (s.vx = -Math.abs(s.vx) * RAIL_E), s.ev.push('hit');
}

/** The ball's come to rest somewhere: its points worked out, off to its hole */
function land(s: State): void {
  s.landed = { x: s.x, y: s.y };
  const fx = clamp(s.x + (s.rng() * 2 - 1) * SCATTER, LEFT + BALL_R, RIGHT - BALL_R);
  const fy = clamp(s.y + (s.rng() * 2 - 1) * SCATTER, BACK + BALL_R, GUTTER_Y);
  s.value = valueAt(fx, fy);
  s.from = { x: fx, y: fy };
  s.hole = holeOf(s.value, fx, fy);
  s.x = fx;
  s.y = fy;
  s.z = s.vx = s.vy = s.vz = 0;
  s.phase = 'settle';
  s.timer = 0;
  s.ev.push('hit');
}

/** A ball's done: counted, and the next one (or the end) */
function drop(s: State, value: number): void {
  s.scores.push(value);
  s.total += value;
  s.lit = value;
  s.flash = 1;
  s.ev.push(value === POCKET_VALUE ? 'power' : value > 0 ? 'score' : 'lose');
  s.phase = 'drop';
  s.timer = 0;
}

export function step(s: State, input: ArcadeInput, dt: number): void {
  s.ev = [];
  if (!(dt > 0) || s.over) return;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  s.flash = Math.max(0, s.flash - dt);
  // The aim turns any time a ball's waiting
  if (s.phase === 'aim') {
    const turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    s.aim = clamp(s.aim + turn * AIM_RATE * dt, -AIM_MAX, AIM_MAX);
    if (!s.charging && (input.pressed || input.action)) (s.charging = true), (s.power = 0), (s.rising = true);
    else if (s.charging && input.action) {
      s.power += (s.rising ? 1 : -1) * METER * dt;
      if (s.power >= 1) (s.power = 2 - s.power), (s.rising = false);
      if (s.power <= 0) (s.power = -s.power), (s.rising = true);
      s.power = clamp(s.power, 0, 1);
    }
    if (s.charging && !input.action) {
      // Let go: rolled up the lane
      const v = speedOf(s.power);
      s.vx = Math.sin(s.aim) * v;
      s.vy = -Math.cos(s.aim) * v;
      s.x = START.x;
      s.y = START.y;
      s.charging = false;
      s.power = 0;
      s.thrown++;
      s.phase = 'roll';
      s.landed = null;
      s.ev.push('blip');
    }
  } else if (s.phase === 'roll') {
    s.vy += SLOPE * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    rails(s);
    if (s.y <= HUMP_Y) {
      // Over the hump: thrown up by its speed
      s.y = HUMP_Y;
      s.vz = HOP * Math.hypot(s.vx, s.vy);
      s.phase = 'air';
    } else if (s.vy > 0 && s.y >= START.y) {
      // Too weak: back down to the player, nothing
      s.y = START.y;
      s.value = 0;
      s.from = s.hole = { x: s.x, y: s.y };
      drop(s, 0);
    }
  } else if (s.phase === 'air') {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.vz -= GZ * dt;
    rails(s);
    if (s.y < BACK + BALL_R) (s.y = BACK + BALL_R), (s.vy = Math.abs(s.vy) * BACK_E), (s.vx *= BACK_E), s.ev.push('hit');
    if (s.z <= 0 && s.vz < 0) land(s);
  } else if (s.phase === 'settle') {
    s.timer += dt;
    const k = Math.min(1, s.timer / SETTLE);
    const e = k * k * (3 - 2 * k);
    s.x = s.from.x + (s.hole.x - s.from.x) * e;
    s.y = s.from.y + (s.hole.y - s.from.y) * e;
    if (k >= 1) drop(s, s.value);
  } else if (s.phase === 'drop') {
    s.timer += dt;
    if (s.timer >= DROP) {
      if (s.thrown >= BALLS) (s.phase = 'done'), (s.over = true);
      else (s.phase = 'aim'), (s.x = START.x), (s.y = START.y), (s.z = 0), (s.timer = 0);
    }
  }
  s.hud = ballText(s);
}

/** Where a ball rolled at a power and an aim comes down (before the scatter), or null if it rolls back: the same
 * steps as a run, for a player that knows the ramp (the tests' simple one) */
export function landingOf(power: number, aim: number, dt = 1 / 60): { x: number; y: number } | null {
  const s = create(1);
  s.aim = clamp(aim, -AIM_MAX, AIM_MAX);
  s.charging = true;
  s.power = clamp(power, 0, 1);
  const none = { left: false, right: false, up: false, down: false, action: false, pressed: false };
  step(s, none, dt);
  for (let i = 0; i < 600 && (s.phase === 'roll' || s.phase === 'air'); i++) step(s, none, dt);
  return s.landed;
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: (s) => s.total,
  over: (s) => s.over,
};

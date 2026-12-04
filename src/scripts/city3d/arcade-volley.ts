/*
 * Volley, a cabinet in the west tower's retro museum (arcade.ts `RETRO_GAMES` 'volley', docs/emporium-plan.md
 * Phase 10, its mark 6000): a paddle duel across a table court against the machine, first to seven, on a field of 160
 * by 120 pixels. DOM-free (the arcade's `ArcadeRules`), its randomness the seed's only (`arcadeRng`, kept on the
 * state), drawn by arcade-volley-view.ts, run by arcade-ui.ts, tested in tests/arcade-volley.test.ts.
 *
 * - **The court** runs side to side between its rails (`TOP`, `BOTTOM`), a net across the middle (`NET_X`, drawn only:
 *   the ball flies over it). You're on the left (`YOU_X`), the machine on the right (`CPU_X`).
 * - **Your paddle** moves on up and down, easing to its top speed (`PADDLE_SPEED`, `PADDLE_ACCEL`), kept on the court.
 * - **The ball** comes off a paddle at an angle by where it meets it (the middle flat, the ends up to `MAX_ANGLE`), a
 *   little faster each return (`SPEED_UP`, to `MAX_SPEED`), and with spin from the paddle's own movement at the hit
 *   (`SPIN_K`): the spin curves its flight (fading, `SPIN_FADE`) and turns over at a rail, so it bends back off it.
 * - **The machine's paddle** (`think()`): it reads the ball a moment late (`aiLag()`), works out where it'll arrive
 *   off the rails but not the spin, a little wrong (`aiErr()`, the more the faster the ball), means to meet it a
 *   little off the middle for an angle back (`AI_AIM`), and goes there no faster than `aiSpeed()`; it gets quicker
 *   and surer as the score goes, and is never perfect.
 * - **A point**: the ball past either end. A short pause (`POINT_PAUSE`) and a serve from the net to the side that
 *   lost it. The run's over when either side reaches `WIN`.
 * - **The score** for the arcade card: `POINT` a point of yours, `WIN_BONUS` for the win, less `CONCEDE` a point of the
 *   machine's, never under nothing. `ev` holds the chip sounds of the step (arcade.ts `ChipEv`).
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';

/** The field, in pixels: landscape */
export const W = 160;
export const H = 120;
/** The court's rails: the play between `TOP` and `BOTTOM` */
export const TOP = 10;
export const BOTTOM = H - 10;
/** The net's line across the middle */
export const NET_X = W / 2;
/** The paddles: their size, each one's left edge (the faces: `YOU_FACE`, `CPU_FACE`) */
export const PADDLE_W = 4;
export const PADDLE_H = 20;
export const YOU_X = 10;
export const CPU_X = W - 10 - PADDLE_W;
export const YOU_FACE = YOU_X + PADDLE_W;
export const CPU_FACE = CPU_X;
/** Your paddle's top speed and how fast it gets there (pixels a second, and a second squared) */
export const PADDLE_SPEED = 120;
export const PADDLE_ACCEL = 1400;
/** The ball: its half-size (4 pixels across), a serve's speed, the speed-up a return, the most, the steepest off a
 * paddle (radians from flat), the steepest it may ever fly */
export const BALL_R = 2;
export const SERVE_SPEED = 95;
export const SPEED_UP = 1.08;
export const MAX_SPEED = 210;
export const MAX_ANGLE = 0.9;
export const STEEPEST = 1.1;
/** Spin: a paddle's speed at the hit to the curve (pixels a second squared), the most, how fast it fades (a second) */
export const SPIN_K = 0.4;
export const SPIN_MAX = 50;
export const SPIN_FADE = 0.9;
/** Seconds of the pause after a point (and before the first serve) */
export const POINT_PAUSE = 1;
/** First to this wins */
export const WIN = 7;
/** Points: a point of yours, the win, a point of the machine's (taken off) */
export const POINT = 1000;
export const WIN_BONUS = 3000;
export const CONCEDE = 200;

/** The machine's top speed, by the points so far */
export const aiSpeed = (you: number, cpu: number) => Math.min(112, 78 + 4 * you + 1.5 * cpu);
/** How late it reads the ball (seconds, a range), less as you score */
export const aiLag = (you: number): [number, number] => [Math.max(0.06, 0.12 - 0.008 * you), Math.max(0.12, 0.24 - 0.015 * you)];
/** How far off the middle it means to meet a return of yours (pixels, either way), for an angle back */
export const AI_AIM = 6;
/** How far off it reckons the ball's arrival (pixels, either way): more the faster the ball, less as you score */
export const aiErr = (you: number, speed: number) => Math.max(6, 10 - 0.5 * you) * (speed / SERVE_SPEED) ** 0.8;

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Its curve (pixels a second squared, up or down the court) */
  spin: number;
}
export interface Paddle {
  /** Its middle, and how fast it moved the last step */
  y: number;
  vy: number;
}
export type Side = 'you' | 'cpu';

export interface State {
  rng: () => number;
  /** Seconds played */
  t: number;
  ev: ChipEv[];
  you: number;
  cpu: number;
  over: boolean;
  ball: Ball;
  /** The ball's speed (its velocity kept at it as it curves) and the returns this rally */
  speed: number;
  rally: number;
  me: Paddle;
  bot: Paddle;
  /** The machine's read of the ball, the seconds to its next, its error on where it'll arrive */
  ai: { seen: Ball; lag: number; err: number; aim: number };
  /** The ball's last few places (drawing only, but kept here so the run's the same every time) */
  trail: { x: number; y: number }[];
  /** Seconds of the pause before the serve, and which way it goes (−1 to you, 1 to the machine) */
  wait: number;
  serveTo: number;
  /** Seconds of a point's flash left, and who won it */
  flash: number;
  scorer: Side | null;
  /** Seconds of a hit's flash, and whose paddle */
  hit: number;
  hitBy: Side | null;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
/** A paddle's middle kept on the court */
const LO = TOP + PADDLE_H / 2;
const HI = BOTTOM - PADDLE_H / 2;

/** The ball laid at the net for a serve toward `dir` (−1 you, 1 the machine), its angle the seed's */
function lay(s: State, dir: number): void {
  const a = (s.rng() - 0.5) * 0.9;
  s.speed = SERVE_SPEED;
  s.rally = 0;
  s.ball = { x: NET_X, y: (TOP + BOTTOM) / 2 + (s.rng() - 0.5) * 40, vx: dir * Math.cos(a) * SERVE_SPEED, vy: Math.sin(a) * SERVE_SPEED, spin: 0 };
  s.trail = [];
  s.serveTo = dir;
  s.wait = POINT_PAUSE;
}

export function create(seed: number): State {
  const s: State = {
    rng: arcadeRng(seed),
    t: 0,
    ev: [],
    you: 0,
    cpu: 0,
    over: false,
    ball: { x: NET_X, y: H / 2, vx: 0, vy: 0, spin: 0 },
    speed: SERVE_SPEED,
    rally: 0,
    me: { y: H / 2, vy: 0 },
    bot: { y: H / 2, vy: 0 },
    ai: { seen: { x: NET_X, y: H / 2, vx: 0, vy: 0, spin: 0 }, lag: 0, err: 0, aim: 0 },
    trail: [],
    wait: 0,
    serveTo: -1,
    flash: 0,
    scorer: null,
    hit: 0,
    hitBy: null,
  };
  lay(s, -1);
  return s;
}

/** Where a ball (flying as it is, no spin) crosses `x`, off the rails: its middle's y */
export function arrival(b: Ball, x: number): number {
  if (Math.abs(b.vx) < 1e-6) return b.y;
  const t = (x - b.x) / b.vx;
  if (t < 0) return b.y;
  const lo = TOP + BALL_R;
  const span = BOTTOM - BALL_R - lo;
  let u = (b.y + b.vy * t - lo) % (2 * span);
  if (u < 0) u += 2 * span;
  return lo + (u > span ? 2 * span - u : u);
}

/** A paddle eased toward a wanted speed, no faster than `top`, kept on the court; its vy what it really moved */
function move(p: Paddle, want: number, accel: number, dt: number): void {
  const dv = want - p.vy;
  const most = accel * dt;
  const vy = Math.abs(dv) <= most ? want : p.vy + Math.sign(dv) * most;
  const from = p.y;
  p.y = clamp(p.y + vy * dt, LO, HI);
  p.vy = (p.y - from) / dt;
}

/** Where the machine wants its paddle: its whole mind */
function think(s: State, dt: number): number {
  const a = s.ai;
  a.lag -= dt;
  if (a.lag <= 0) {
    const [lo, hi] = aiLag(s.you);
    a.lag = lo + s.rng() * (hi - lo);
    a.seen = { ...s.ball };
    a.err = (s.rng() * 2 - 1) * aiErr(s.you, s.speed);
  }
  // Coming its way: where it'll arrive, by its read; going away: back toward the middle, leaning to the ball
  if (a.seen.vx > 0 && s.wait <= 0) return arrival(a.seen, CPU_FACE - BALL_R) + a.err + a.aim;
  return H / 2 + (a.seen.y - H / 2) * 0.3;
}

/** The ball off a paddle: its angle by where it met it, faster, spun by the paddle's movement */
function hit(s: State, p: Paddle, by: Side, at: number): void {
  const off = clamp((at - p.y) / (PADDLE_H / 2 + BALL_R), -1, 1);
  s.speed = Math.min(MAX_SPEED, s.speed * SPEED_UP);
  const a = off * MAX_ANGLE;
  const dir = by === 'you' ? 1 : -1;
  const b = s.ball;
  b.vx = dir * Math.cos(a) * s.speed;
  b.vy = Math.sin(a) * s.speed;
  b.spin = clamp(p.vy * SPIN_K, -SPIN_MAX, SPIN_MAX);
  b.x = by === 'you' ? YOU_FACE + BALL_R : CPU_FACE - BALL_R;
  s.rally++;
  if (by === 'you') s.ai.aim = (s.rng() * 2 - 1) * AI_AIM;
  s.hit = 0.12;
  s.hitBy = by;
  s.ev.push('hit');
}

/** A point: counted, the flash, the serve to the side that lost it */
function point(s: State, scorer: Side): void {
  if (scorer === 'you') s.you++;
  else s.cpu++;
  s.ev.push(scorer === 'you' ? 'score' : 'lose');
  s.scorer = scorer;
  s.flash = 1;
  if (s.you >= WIN || s.cpu >= WIN) s.over = true;
  lay(s, scorer === 'you' ? 1 : -1);
}

export function step(s: State, input: ArcadeInput, dt: number): void {
  s.ev = [];
  if (!(dt > 0) || s.over) return;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  s.flash = Math.max(0, s.flash - dt);
  s.hit = Math.max(0, s.hit - dt);
  // The paddles move in the pause too
  const ky = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  move(s.me, ky * PADDLE_SPEED, PADDLE_ACCEL, dt);
  const want = think(s, dt);
  const gap = want - s.bot.y;
  move(s.bot, Math.abs(gap) < 1 ? 0 : clamp(gap * 12, -aiSpeed(s.you, s.cpu), aiSpeed(s.you, s.cpu)), PADDLE_ACCEL * 0.8, dt);
  if (s.wait > 0) {
    s.wait = Math.max(0, s.wait - dt);
    if (s.wait === 0) s.ev.push('blip');
    return;
  }
  // The ball, in substeps of under a pixel and a half: curved by its spin, off the rails and the paddles
  const b = s.ball;
  const n = Math.ceil((s.speed * dt) / 1.5) + 1;
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    // The curve: its spin bends it up or down the court, its speed kept
    b.vy += b.spin * h;
    const dir = b.vx < 0 ? -1 : 1;
    const ang = clamp(Math.atan2(b.vy, Math.abs(b.vx)), -STEEPEST, STEEPEST);
    b.vx = dir * Math.cos(ang) * s.speed;
    b.vy = Math.sin(ang) * s.speed;
    const px = b.x;
    const py = b.y;
    b.x += b.vx * h;
    b.y += b.vy * h;
    // The rails: back off them, the spin turned over so it bends away
    if (b.y < TOP + BALL_R) (b.y = 2 * (TOP + BALL_R) - b.y), (b.vy = Math.abs(b.vy)), (b.spin *= -0.6), s.ev.push('blip');
    else if (b.y > BOTTOM - BALL_R) (b.y = 2 * (BOTTOM - BALL_R) - b.y), (b.vy = -Math.abs(b.vy)), (b.spin *= -0.6), s.ev.push('blip');
    // The paddles' faces, crossed this substep within their reach
    if (b.vx < 0 && px - BALL_R >= YOU_FACE - 0.01 && b.x - BALL_R < YOU_FACE) {
      const at = py + ((b.y - py) * (px - BALL_R - YOU_FACE)) / (px - b.x);
      if (Math.abs(at - s.me.y) <= PADDLE_H / 2 + BALL_R) hit(s, s.me, 'you', at);
    } else if (b.vx > 0 && px + BALL_R <= CPU_FACE + 0.01 && b.x + BALL_R > CPU_FACE) {
      const at = py + ((b.y - py) * (CPU_FACE - px - BALL_R)) / (b.x - px);
      if (Math.abs(at - s.bot.y) <= PADDLE_H / 2 + BALL_R) hit(s, s.bot, 'cpu', at);
    }
    if (b.x < -BALL_R * 2) return point(s, 'cpu');
    if (b.x > W + BALL_R * 2) return point(s, 'you');
  }
  b.spin *= Math.exp(-SPIN_FADE * dt);
  s.trail.unshift({ x: b.x, y: b.y });
  if (s.trail.length > 6) s.trail.length = 6;
}

/** The run's score: your points, the win's bonus, less the machine's points; never under nothing */
export function points(s: State): number {
  const won = s.over && s.you >= WIN;
  return Math.max(0, s.you * POINT + (won ? WIN_BONUS : 0) - s.cpu * CONCEDE);
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: points,
  over: (s) => s.over,
};

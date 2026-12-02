/*
 * Pulse Breaker, the arcade's first cabinet (docs/emporium-plan.md Phase 5; arcade.ts `CABINETS`, id `breaker`, its
 * mark 3000): a brick breaker on a field of 160 by 208 pixels. DOM-free (the arcade's `ArcadeRules`), its randomness
 * the seed's only (`arcadeRng`, kept on the state), drawn by arcade-breaker-view.ts, run by arcade-ui.ts, tested in
 * tests/arcade-breaker.test.ts.
 *
 * - **The paddle** runs along the bottom on left and right, held in the walls. The ball rests on it until the button's
 *   pressed; it comes off the paddle at an angle by where it lands (the middle straight up, the ends steep).
 * - **The bricks** are laid from the seed a level at a time (`layLevel()`: a pattern, mirrored): plain ones in the
 *   neon tints, tough ones that take two hits, and from the second level a few of steel that never break. A level's
 *   cleared when every breakable brick's gone: its bonus, the next layout, the ball a little faster.
 * - **Power-ups** fall from some broken bricks (the seed's), caught on the paddle (`POWERS`): wide (timed), multi-ball
 *   (two more balls), slow (timed), sticky (timed: the ball's caught and held until the button).
 * - **Three lives**: one's lost when the last ball falls out of the bottom; the run's over when they're gone.
 * - **The score** (`BRICK_POINTS`, more on later levels, `LEVEL_BONUS`, `POWER_POINTS`) only ever goes up.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules } from './arcade';

/** The field, in pixels */
export const W = 160;
export const H = 208;
/** The walls' (and the ceiling's) thickness */
export const WALL = 4;
/** The bricks' grid: its columns, its most rows, a cell's size (a brick's drawn a pixel smaller), its top-left */
export const COLS = 10;
export const MAX_ROWS = 9;
export const BW = 15;
export const BH = 7;
export const GRID_X = 5;
export const GRID_Y = 26;
/** The ball's half-size (it's 3 pixels square) */
export const BALL_R = 1.5;
/** The paddle: its top, its height, its widths, its speed (pixels a second) */
export const PADDLE_Y = 194;
export const PADDLE_H = 4;
export const PADDLE_W = 24;
export const PADDLE_WIDE = 38;
export const PADDLE_SPEED = 170;
/** The steepest a ball comes off the paddle, from straight up (radians) */
export const MAX_ANGLE = 1.1;
/** A falling power-up's size and speed */
export const DROP_W = 9;
export const DROP_H = 5;
export const DROP_FALL = 42;
export const LIVES = 3;
export const MAX_BALLS = 8;

export type BrickKind = 'brick' | 'tough' | 'steel';
export type PowerKind = 'wide' | 'multi' | 'slow' | 'sticky';
export const POWERS: PowerKind[] = ['wide', 'multi', 'slow', 'sticky'];
/** How long the timed power-ups last (seconds) */
export const POWER_TIME = { wide: 12, slow: 10, sticky: 12 } as const;
/** The slow power-up's share of the ball's speed */
export const SLOW = 0.6;
/** A broken brick's chance of dropping a power-up */
export const DROP_CHANCE = 0.13;

/** The plain bricks' tints (by row), the tough ones', the steel's */
export const BRICK_TINTS = ['#00eaff', '#ff3ea5', '#7cf4a0', '#9a7cff'] as const;
export const TOUGH_COLOUR = '#ffd36a';
export const STEEL_COLOUR = '#8d88b0';
/** Each power-up's colour (its capsule; its icon's a shape, no letters) */
export const POWER_COLOURS: Record<PowerKind, string> = { wide: '#00eaff', multi: '#ff3ea5', slow: '#9a7cff', sticky: '#7cf4a0' };

/** Points: a plain brick, a tough one broken, a tough one cracked (its first hit); times `levelMult()` */
export const BRICK_POINTS = { brick: 30, tough: 80, crack: 10 } as const;
/** A power-up caught */
export const POWER_POINTS = 50;
/** A level cleared */
export const LEVEL_BONUS = (level: number) => 500 * level;
export const levelMult = (level: number) => 1 + 0.25 * (level - 1);
/** The ball's speed as a level starts (pixels a second); it gains a little with every brick broken, to `+SPEED_GAIN` */
export const baseSpeed = (level: number) => Math.min(170, 110 + 8 * (level - 1));
export const SPEED_GAIN = 20;

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Resting on the paddle (at the start, after a life, or caught by sticky), `off` from its middle */
  stuck: boolean;
  off: number;
}
export interface Brick {
  c: number;
  r: number;
  kind: BrickKind;
  /** Hits left (steel's never runs out) */
  hp: number;
  /** Its tint's index in `BRICK_TINTS` (plain bricks) */
  tint: number;
  /** Seconds of its hit flash left */
  flash: number;
}
export interface Drop {
  x: number;
  y: number;
  kind: PowerKind;
}
/** A speck thrown off a broken brick (drawing only, but kept here so the run's the same every time) */
export interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  colour: string;
}

export interface State {
  rng: () => number;
  /** The level (from 1) and the lives left */
  level: number;
  lives: number;
  points: number;
  /** The paddle's middle, and which way it's moving (-1, 0, 1) */
  px: number;
  pdir: number;
  /** Seconds of the paddle's hit flash left */
  pflash: number;
  balls: Ball[];
  /** The bricks standing, and the grid of them (row by row, `COLS` a row) */
  bricks: Brick[];
  grid: (Brick | null)[];
  /** Breakable bricks left: the level's cleared at none */
  left: number;
  drops: Drop[];
  bits: Bit[];
  /** The timed power-ups' seconds left (0 off) */
  wide: number;
  slow: number;
  sticky: number;
  /** The ball's speed this level (before slow) */
  speed: number;
  /** Seconds of the pause after a life lost or a level cleared (nothing moves but the paddle) */
  wait: number;
  /** Seconds of the flashes for a level cleared and a life lost (drawing only) */
  cleared: number;
  lost: number;
  /** Seconds played */
  t: number;
}

export const paddleWidth = (s: State) => (s.wide > 0 ? PADDLE_WIDE : PADDLE_W);
/** The ball's speed now, slow and all */
export const ballSpeed = (s: State) => s.speed * (s.slow > 0 ? SLOW : 1);
export const brickColour = (b: Brick) => (b.kind === 'steel' ? STEEL_COLOUR : b.kind === 'tough' ? TOUGH_COLOUR : BRICK_TINTS[b.tint % BRICK_TINTS.length]);
/** A brick's rectangle, as drawn and as the ball meets it */
export const brickRect = (b: Brick) => ({ x: GRID_X + b.c * BW, y: GRID_Y + b.r * BH, w: BW - 1, h: BH - 1 });

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Whether a half-row's cell (c of 0..4) is filled in a pattern */
function filled(pattern: number, r: number, c: number, rng: () => number): boolean {
  switch (pattern) {
    case 1:
      return (r + c) % 2 === 0;
    case 2:
      return c >= 3 - r;
    case 3:
      return r % 3 !== 2;
    case 4:
      return rng() > 0.22;
    default:
      return true;
  }
}

/** Every breakable brick can be reached: none walled in by steel (a flood from above and below through what isn't) */
function reachable(grid: (Brick | null)[], rows: number): boolean {
  const seen = new Uint8Array(COLS * rows);
  const open: number[] = [];
  for (let c = 0; c < COLS; c++) for (const r of [0, rows - 1]) if (grid[r * COLS + c]?.kind !== 'steel') open.push(r * COLS + c);
  while (open.length) {
    const i = open.pop()!;
    if (seen[i]) continue;
    seen[i] = 1;
    const r = Math.floor(i / COLS);
    const c = i % COLS;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || rr >= rows || cc < 0 || cc >= COLS) continue;
      const j = rr * COLS + cc;
      if (!seen[j] && grid[j]?.kind !== 'steel') open.push(j);
    }
  }
  for (let i = 0; i < COLS * rows; i++) if (grid[i] && grid[i]!.kind !== 'steel' && !seen[i]) return false;
  return true;
}

/** Lays the level's bricks from the seed: a pattern mirrored left to right, tougher and with steel as levels go on */
export function layLevel(s: State): void {
  const L = s.level;
  const rng = s.rng;
  const rows = Math.min(MAX_ROWS, 5 + Math.floor((L - 1) / 2) + (rng() < 0.5 ? 0 : 1));
  const toughP = Math.min(0.45, 0.1 + 0.06 * (L - 1));
  const steelP = L < 2 ? 0 : Math.min(0.08, 0.03 + 0.01 * L);
  for (let tries = 0; ; tries++) {
    const pattern = tries < 4 ? Math.floor(rng() * 5) : 0;
    const grid: (Brick | null)[] = new Array(COLS * MAX_ROWS).fill(null);
    let steel = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < COLS / 2; c++) {
        if (!filled(pattern, r, c, rng)) continue;
        let kind: BrickKind = 'brick';
        if (tries < 4 && rng() < steelP && steel < 6) (kind = 'steel'), (steel += 2);
        else if (rng() < toughP) kind = 'tough';
        const tint = (r + L) % BRICK_TINTS.length;
        for (const cc of [c, COLS - 1 - c]) grid[r * COLS + cc] = { c: cc, r, kind, hp: kind === 'tough' ? 2 : 1, tint, flash: 0 };
      }
    }
    const bricks = grid.filter((b): b is Brick => !!b);
    const left = bricks.filter((b) => b.kind !== 'steel').length;
    if (tries < 4 && (left < 16 || !reachable(grid, rows))) continue;
    s.grid = grid;
    s.bricks = bricks;
    s.left = left;
    return;
  }
}

const restingBall = (s: State): Ball => ({ x: s.px, y: PADDLE_Y - BALL_R, vx: 0, vy: 0, stuck: true, off: 0 });

/** A fresh ball on the paddle, the power-ups gone (after a life lost or a level cleared) */
function resetBalls(s: State): void {
  s.balls = [restingBall(s)];
  s.drops = [];
  s.wide = s.slow = s.sticky = 0;
}

export function create(seed: number): State {
  const s: State = {
    rng: arcadeRng(seed),
    level: 1,
    lives: LIVES,
    points: 0,
    px: W / 2,
    pdir: 0,
    pflash: 0,
    balls: [],
    bricks: [],
    grid: [],
    left: 0,
    drops: [],
    bits: [],
    wide: 0,
    slow: 0,
    sticky: 0,
    speed: baseSpeed(1),
    wait: 0,
    cleared: 0,
    lost: 0,
    t: 0,
  };
  layLevel(s);
  resetBalls(s);
  return s;
}

/** Sends a ball off at an angle from straight up */
function aim(b: Ball, angle: number, speed: number): void {
  const a = clamp(angle, -MAX_ANGLE, MAX_ANGLE);
  b.vx = Math.sin(a) * speed;
  b.vy = -Math.cos(a) * speed;
}

function launch(s: State): void {
  const half = paddleWidth(s) / 2;
  for (const b of s.balls) {
    if (!b.stuck) continue;
    let a = (b.off / half) * MAX_ANGLE * 0.8;
    if (Math.abs(a) < 0.2) a = (s.pdir || (s.rng() < 0.5 ? -1 : 1)) * (0.2 + s.rng() * 0.15);
    b.stuck = false;
    aim(b, a, ballSpeed(s));
  }
}

function brickHit(s: State, b: Ball): Brick | null {
  const x0 = b.x - BALL_R;
  const x1 = b.x + BALL_R;
  const y0 = b.y - BALL_R;
  const y1 = b.y + BALL_R;
  const c0 = Math.max(0, Math.floor((x0 - GRID_X) / BW));
  const c1 = Math.min(COLS - 1, Math.floor((x1 - GRID_X) / BW));
  const r0 = Math.max(0, Math.floor((y0 - GRID_Y) / BH));
  const r1 = Math.min(MAX_ROWS - 1, Math.floor((y1 - GRID_Y) / BH));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const k = s.grid[r * COLS + c];
      if (!k) continue;
      const q = brickRect(k);
      if (x1 > q.x && x0 < q.x + q.w && y1 > q.y && y0 < q.y + q.h) return k;
    }
  }
  return null;
}

function breakBrick(s: State, k: Brick): void {
  const q = brickRect(k);
  const cx = q.x + q.w / 2;
  const cy = q.y + q.h / 2;
  const colour = brickColour(k);
  s.grid[k.r * COLS + k.c] = null;
  s.bricks.splice(s.bricks.indexOf(k), 1);
  s.left--;
  s.points += Math.round((k.kind === 'tough' ? BRICK_POINTS.tough : BRICK_POINTS.brick) * levelMult(s.level));
  s.speed = Math.min(baseSpeed(s.level) + SPEED_GAIN, s.speed + 0.25);
  for (let i = 0; i < 6 && s.bits.length < 120; i++) {
    const a = (i * Math.PI) / 3 + k.c * 0.4 + k.r * 0.7;
    const v = 30 + (i % 2) * 18;
    s.bits.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, life: 0.4, colour });
  }
  if (s.rng() < DROP_CHANCE && s.drops.length < 3) s.drops.push({ x: cx, y: cy, kind: POWERS[Math.floor(s.rng() * POWERS.length)] });
}

function hitBrick(s: State, k: Brick): void {
  k.flash = 0.12;
  if (k.kind === 'steel') return;
  if (k.kind === 'tough' && k.hp > 1) {
    k.hp--;
    s.points += Math.round(BRICK_POINTS.crack * levelMult(s.level));
    return;
  }
  breakBrick(s, k);
}

function moveBall(s: State, b: Ball, dt: number): void {
  const sp = ballSpeed(s);
  const v = Math.hypot(b.vx, b.vy) || 1;
  b.vx = (b.vx / v) * sp;
  b.vy = (b.vy / v) * sp;
  const n = Math.max(1, Math.ceil(sp * dt));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    // Across: the walls, then the bricks (back out and turn)
    b.x += b.vx * h;
    if (b.x - BALL_R < WALL) (b.x = WALL + BALL_R), (b.vx = Math.abs(b.vx));
    else if (b.x + BALL_R > W - WALL) (b.x = W - WALL - BALL_R), (b.vx = -Math.abs(b.vx));
    else {
      const k = brickHit(s, b);
      if (k) (b.x -= b.vx * h), (b.vx = -b.vx), hitBrick(s, k);
    }
    // Up and down: the ceiling, the bricks, the paddle
    const was = b.y;
    b.y += b.vy * h;
    if (b.y - BALL_R < WALL) (b.y = WALL + BALL_R), (b.vy = Math.abs(b.vy));
    else {
      const k = brickHit(s, b);
      if (k) (b.y -= b.vy * h), (b.vy = -b.vy), hitBrick(s, k);
    }
    const half = paddleWidth(s) / 2;
    if (b.vy > 0 && was + BALL_R <= PADDLE_Y && b.y + BALL_R >= PADDLE_Y && b.x + BALL_R >= s.px - half && b.x - BALL_R <= s.px + half) {
      b.y = PADDLE_Y - BALL_R;
      s.pflash = 0.1;
      if (s.sticky > 0) {
        b.stuck = true;
        b.off = clamp(b.x - s.px, -half + 1, half - 1);
        b.vx = b.vy = 0;
        return;
      }
      // By where it lands, and a hair of the seed's so no bounce repeats for ever
      aim(b, clamp((b.x - s.px) / half, -1, 1) * MAX_ANGLE + (s.rng() - 0.5) * 0.08, sp);
    }
  }
}

function catchPower(s: State, kind: PowerKind): void {
  s.points += POWER_POINTS;
  if (kind === 'wide') s.wide = POWER_TIME.wide;
  else if (kind === 'slow') s.slow = POWER_TIME.slow;
  else if (kind === 'sticky') s.sticky = POWER_TIME.sticky;
  else {
    const from = s.balls.find((b) => !b.stuck) ?? s.balls[0];
    if (!from) return;
    const y = from.stuck ? PADDLE_Y - BALL_R - 2 : from.y;
    for (const side of [-1, 1]) {
      if (s.balls.length >= MAX_BALLS) break;
      const b: Ball = { x: from.x, y, vx: 0, vy: 0, stuck: false, off: 0 };
      aim(b, side * 0.55, ballSpeed(s));
      s.balls.push(b);
    }
  }
}

export function step(s: State, input: ArcadeInput, dt: number): void {
  if (!(dt > 0) || s.lives <= 0) return;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  // What's only drawn: the specks, the flashes
  for (const p of s.bits) (p.x += p.vx * dt), (p.y += p.vy * dt), (p.vy += 120 * dt), (p.life -= dt);
  s.bits = s.bits.filter((p) => p.life > 0);
  for (const k of s.bricks) k.flash = Math.max(0, k.flash - dt);
  s.pflash = Math.max(0, s.pflash - dt);
  s.cleared = Math.max(0, s.cleared - dt);
  s.lost = Math.max(0, s.lost - dt);
  // The paddle, held in the walls; the balls resting on it go with it
  s.wide = Math.max(0, s.wide - dt);
  s.slow = Math.max(0, s.slow - dt);
  s.sticky = Math.max(0, s.sticky - dt);
  s.pdir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const half = paddleWidth(s) / 2;
  s.px = clamp(s.px + s.pdir * PADDLE_SPEED * dt, WALL + half, W - WALL - half);
  for (const b of s.balls) if (b.stuck) (b.off = clamp(b.off, -half + 1, half - 1)), (b.x = s.px + b.off), (b.y = PADDLE_Y - BALL_R);
  if (s.wait > 0) {
    s.wait = Math.max(0, s.wait - dt);
    return;
  }
  if (input.pressed) launch(s);
  for (const b of s.balls) if (!b.stuck) moveBall(s, b, dt);
  // The power-ups falling, caught on the paddle
  for (const d of s.drops) d.y += DROP_FALL * dt;
  s.drops = s.drops.filter((d) => {
    const caught = d.y + DROP_H / 2 >= PADDLE_Y && d.y - DROP_H / 2 <= PADDLE_Y + PADDLE_H && d.x + DROP_W / 2 >= s.px - half && d.x - DROP_W / 2 <= s.px + half;
    if (caught) catchPower(s, d.kind);
    return !caught && d.y - DROP_H / 2 < H;
  });
  // The balls gone out of the bottom: the last one's a life
  s.balls = s.balls.filter((b) => b.y - BALL_R < H);
  if (!s.balls.length) {
    s.lives--;
    s.lost = 0.8;
    s.drops = [];
    if (s.lives > 0) resetBalls(s), (s.wait = 0.6);
    return;
  }
  // Every breakable brick gone: the bonus, the next level
  if (s.left <= 0) {
    s.points += LEVEL_BONUS(s.level);
    s.level++;
    s.speed = baseSpeed(s.level);
    layLevel(s);
    resetBalls(s);
    s.wait = 1;
    s.cleared = 1.2;
  }
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: (s) => s.points,
  over: (s) => s.lives <= 0,
};

/*
 * Air Hockey, the Emporium arcade's mezzanine table (arcade.ts `FLOOR_GAMES` 'hockey', docs/emporium-plan.md Phase 6,
 * its mark 7): first to seven against the machine, seen from above on a portrait field of 144 by 216 pixels. DOM-free
 * (the arcade's `ArcadeRules`), its randomness the seed's only (`arcadeRng`, kept on the state), drawn by
 * arcade-hockey-view.ts, run by arcade-ui.ts, tested in tests/arcade-hockey.test.ts.
 *
 * - **The rink** has rounded corners (`CORNER`) and a goal in each end wall (`GOAL_X0` to `GOAL_X1`): yours at the
 *   bottom, the machine's at the top. A goal's counted when the puck's centre is over the line (`GOAL_DEPTH`).
 * - **Your mallet** moves on the four directions, easing up to its top speed (`MALLET_SPEED`, `MALLET_ACCEL`), kept in
 *   your half and the rink. There's no button: the puck moves when it's struck.
 * - **The machine's mallet** (`think()`): it reads the puck a moment late and a little wrong (`ai.seen`, read again
 *   every `aiLag()`, its sideways speed off by up to `aiMisread()`). While the puck's in your half it sits back on its
 *   guard line; a puck coming at its goal it meets across the line it's on (off the side boards too); in its own half
 *   it gets behind the puck and drives through it (`aiStrike()`) at a spot in your goal's mouth (`ai.aimX`, the seed's,
 *   mostly the gap your mallet leaves, now and then banked off a board: `BANK`). It moves, reads and strikes better as
 *   the score goes on (`aiSpeed()`), and is never perfect.
 * - **The puck** glides with little friction (`FRICTION`), comes off the walls and the posts with a little lost
 *   (`WALL_E`), and off a mallet by the contact's normal and the mallet's own motion (`HIT_E`), no faster than
 *   `PUCK_MAX`. It's moved in substeps of under a pixel, so it never passes through a wall or a mallet.
 * - **After a goal** a flash and a short pause (`GOAL_PAUSE`); the mallets go home and the puck rests in the
 *   conceder's half (`SERVE`) until it's struck. You start with it. The puck held in one half for `HOLD` seconds goes
 *   over to the other side, resting (as the real game's time rule), so nobody can stall.
 * - **The score** for the arcade card: your goals (`GOAL_POINTS` each), and a win's bonus (`WIN_POINTS`, and
 *   `MARGIN_POINTS` a goal of the margin). It only ever goes up. The run's over when either side reaches `WIN`.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules } from './arcade';

/** The field, in pixels: portrait */
export const W = 144;
export const H = 216;
/** The boards' thickness, and the rink inside them */
export const WALL = 6;
export const LEFT = WALL;
export const RIGHT = W - WALL;
export const TOP = WALL;
export const BOTTOM = H - WALL;
/** The centre line */
export const MID = H / 2;
/** The rink's corners' radius */
export const CORNER = 16;
/** The goals: a gap in each end board, `GOAL_X0` to `GOAL_X1` */
export const GOAL_W = 50;
export const GOAL_X0 = (W - GOAL_W) / 2;
export const GOAL_X1 = GOAL_X0 + GOAL_W;
/** How far past the line the puck's centre goes for a goal */
export const GOAL_DEPTH = 2;
/** The centre circle's radius */
export const CIRCLE_R = 18;
/** The puck's and the mallets' radii */
export const PUCK_R = 4;
export const MALLET_R = 8;
/** Your mallet's top speed and how fast it gets there (pixels a second, and a second squared) */
export const MALLET_SPEED = 170;
export const MALLET_ACCEL = 1500;
/** The puck: its top speed, its friction (a share of its speed lost a second), what a wall and a mallet give back */
export const PUCK_MAX = 320;
export const FRICTION = 0.25;
export const WALL_E = 0.88;
export const HIT_E = 0.8;
/** Slower than this the puck stops */
export const REST = 1.5;
/** Seconds the puck may stay in one half before it goes to the other side */
export const HOLD = 7;
/** Seconds of the pause after a goal */
export const GOAL_PAUSE = 0.9;
/** How far from the centre line the puck's laid for a serve */
export const SERVE = 30;
/** First to this wins */
export const WIN = 7;
/** Points: a goal of yours, a win, and a goal of the winning margin */
export const GOAL_POINTS = 1000;
export const WIN_POINTS = 3000;
export const MARGIN_POINTS = 500;
/** The share of the machine's shots it banks off a side board */
export const BANK = 0.3;
/** Where each mallet waits: the middle, this far in front of its goal */
export const HOME = 24;

/** The machine's top speed getting about, by the goals so far (its accel `AI_ACCEL`); how late it reads the puck
 * (seconds, a range) is `aiLag()` */
export const aiSpeed = (you: number, cpu: number) => Math.min(130, 80 + 5 * you + 2 * cpu);
/** How fast it drives through the puck on a strike */
export const aiStrike = (you: number) => Math.min(190, 140 + 6 * you);
export const AI_ACCEL = 1100;
export const aiLag = (you: number): [number, number] => [Math.max(0.03, 0.08 - 0.006 * you), Math.max(0.08, 0.2 - 0.015 * you)];
/** How far off its read of the puck's sideways speed can be (pixels a second), less as you score */
export const aiMisread = (you: number) => Math.max(24, 70 - 6 * you);

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
export interface Ai {
  /** The puck as the machine last read it, and the seconds to its next read */
  seen: Body;
  lag: number;
  /** Where on your goal line it's shooting at (x; outside the rink for a shot banked off a board, the spot in the
   * mouth seen in the board), picked as it goes on the attack */
  aimX: number;
  attacking: boolean;
}
export type Side = 'you' | 'cpu';

export interface State {
  rng: () => number;
  /** Goals: yours and the machine's */
  you: number;
  cpu: number;
  /** Either side's reached `WIN` */
  over: boolean;
  puck: Body;
  /** Your mallet and the machine's (`vx`, `vy`: how fast each moved the last step) */
  me: Body;
  bot: Body;
  ai: Ai;
  /** The puck's last few places (drawing only, but kept here so the run's the same every time) */
  trail: { x: number; y: number }[];
  /** Seconds of the pause after a goal left (nothing moves) */
  wait: number;
  /** Seconds of a goal's flash left, and who scored it */
  flash: number;
  scorer: Side | null;
  /** Seconds of the flash for a strike, the puck laid for a serve */
  hit: number;
  laid: number;
  /** Which half the puck's in (-1 the machine's, 1 yours) and for how long */
  half: number;
  hold: number;
  /** Seconds played */
  t: number;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** The rink's corners' centres (inset `CORNER`), with which way each one's out */
const CORNERS = [
  { cx: LEFT + CORNER, cy: TOP + CORNER, sx: -1, sy: -1 },
  { cx: RIGHT - CORNER, cy: TOP + CORNER, sx: 1, sy: -1 },
  { cx: LEFT + CORNER, cy: BOTTOM - CORNER, sx: -1, sy: 1 },
  { cx: RIGHT - CORNER, cy: BOTTOM - CORNER, sx: 1, sy: 1 },
];
/** The goals' posts: the board's ends either side of each gap */
const POSTS = [
  { x: GOAL_X0, y: TOP },
  { x: GOAL_X1, y: TOP },
  { x: GOAL_X0, y: BOTTOM },
  { x: GOAL_X1, y: BOTTOM },
];

/** Whether a point's on the rink's floor (in the rounded rectangle), `r` in from its edge */
export function inRink(x: number, y: number, r = 0): boolean {
  if (x < LEFT + r - 1e-6 || x > RIGHT - r + 1e-6 || y < TOP + r - 1e-6 || y > BOTTOM - r + 1e-6) return false;
  for (const c of CORNERS) {
    if ((x - c.cx) * c.sx > 0 && (y - c.cy) * c.sy > 0 && Math.hypot(x - c.cx, y - c.cy) > CORNER - r + 1e-6) return false;
  }
  return true;
}

/** A mallet's limits: its half, the rink, its radius in from the boards */
export const zone = (who: Side) => (who === 'you' ? { y0: MID + MALLET_R, y1: BOTTOM - MALLET_R } : { y0: TOP + MALLET_R, y1: MID - MALLET_R });

/** A mallet held in its half and the rink (the rounded corners too) */
function keepMallet(m: Body, who: Side): void {
  const z = zone(who);
  m.x = clamp(m.x, LEFT + MALLET_R, RIGHT - MALLET_R);
  m.y = clamp(m.y, z.y0, z.y1);
  const lim = CORNER - MALLET_R;
  for (const c of CORNERS) {
    const dx = m.x - c.cx;
    const dy = m.y - c.cy;
    if (dx * c.sx > 0 && dy * c.sy > 0) {
      const d = Math.hypot(dx, dy);
      if (d > lim) (m.x = c.cx + (dx / d) * lim), (m.y = c.cy + (dy / d) * lim);
    }
  }
}

/** Takes the part of a body's velocity going along `n` (unit, pointing back into the play) out, `e` of it back */
function bounce(b: Body, nx: number, ny: number, e: number): void {
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) (b.vx -= (1 + e) * vn * nx), (b.vy -= (1 + e) * vn * ny);
}

function capPuck(p: Body): void {
  const v = Math.hypot(p.vx, p.vy);
  if (v > PUCK_MAX) (p.vx *= PUCK_MAX / v), (p.vy *= PUCK_MAX / v);
}

/** The puck kept on the rink: the side boards, the end boards but for the goals, the posts, the corners */
function boards(p: Body): void {
  const r = PUCK_R;
  if (p.x < LEFT + r) (p.x = LEFT + r), bounce(p, 1, 0, WALL_E);
  else if (p.x > RIGHT - r) (p.x = RIGHT - r), bounce(p, -1, 0, WALL_E);
  for (const q of POSTS) {
    const dx = p.x - q.x;
    const dy = p.y - q.y;
    const d = Math.hypot(dx, dy);
    if (d < r && d > 1e-9) (p.x = q.x + (dx / d) * r), (p.y = q.y + (dy / d) * r), bounce(p, dx / d, dy / d, WALL_E);
  }
  const mouth = p.x > GOAL_X0 && p.x < GOAL_X1;
  if (!mouth) {
    if (p.y < TOP + r) (p.y = TOP + r), bounce(p, 0, 1, WALL_E);
    else if (p.y > BOTTOM - r) (p.y = BOTTOM - r), bounce(p, 0, -1, WALL_E);
  } else if (p.y < TOP || p.y > BOTTOM) {
    // In the goal's mouth: its sides
    if (p.x < GOAL_X0 + r) (p.x = GOAL_X0 + r), bounce(p, 1, 0, WALL_E);
    else if (p.x > GOAL_X1 - r) (p.x = GOAL_X1 - r), bounce(p, -1, 0, WALL_E);
  }
  const lim = CORNER - r;
  for (const c of CORNERS) {
    const dx = p.x - c.cx;
    const dy = p.y - c.cy;
    if (dx * c.sx > 0 && dy * c.sy > 0) {
      const d = Math.hypot(dx, dy);
      if (d > lim) (p.x = c.cx + (dx / d) * lim), (p.y = c.cy + (dy / d) * lim), bounce(p, -dx / d, -dy / d, WALL_E);
    }
  }
}

/** The puck struck by a mallet (`m` where it is this substep, moving at its step's velocity): out along the normal,
 * and back off it with the mallet's motion */
function strike(s: State, m: Body, mx: number, my: number, who: Side): boolean {
  const p = s.puck;
  const min = PUCK_R + MALLET_R;
  let dx = p.x - mx;
  let dy = p.y - my;
  let d = Math.hypot(dx, dy);
  if (d >= min) return false;
  if (d < 1e-6) (dx = 0), (dy = who === 'you' ? -1 : 1), (d = 1);
  const nx = dx / d;
  const ny = dy / d;
  p.x = mx + nx * min;
  p.y = my + ny * min;
  const rel = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny;
  if (rel < 0) {
    p.vx -= (1 + HIT_E) * rel * nx;
    p.vy -= (1 + HIT_E) * rel * ny;
    capPuck(p);
    s.hit = 0.12;
    return true;
  }
  return false;
}

const home = (who: Side): Body => ({ x: W / 2, y: who === 'you' ? BOTTOM - HOME : TOP + HOME, vx: 0, vy: 0 });

/** The puck laid at rest in a side's half, for it to strike */
function lay(s: State, who: Side): void {
  s.puck = { x: W / 2, y: who === 'you' ? MID + SERVE : MID - SERVE, vx: 0, vy: 0 };
  s.trail = [];
  s.half = who === 'you' ? 1 : -1;
  s.hold = 0;
  s.laid = 0.6;
  s.ai.seen = { ...s.puck };
  s.ai.attacking = false;
}

/** A new spot in your goal's mouth for the machine to shoot at: toward the side your mallet leaves open, mostly */
function newAim(s: State): void {
  const lo = GOAL_X0 + PUCK_R + 2;
  const hi = GOAL_X1 - PUCK_R - 2;
  // The gaps either side of your mallet, the wider one mostly
  const gaps = [
    [lo, Math.min(hi, s.me.x - PUCK_R - MALLET_R)],
    [Math.max(lo, s.me.x + PUCK_R + MALLET_R), hi],
  ].filter(([a, b]) => b > a);
  gaps.sort((p, q) => q[1] - q[0] - (p[1] - p[0]));
  const r = s.rng();
  const [a, b] = gaps.length && r < 0.75 ? gaps[0] : gaps.length > 1 && r < 0.9 ? gaps[1] : [lo, hi];
  const x = a + s.rng() * (b - a);
  // Now and then off a side board: the same spot, seen in the board
  const bank = s.rng();
  s.ai.aimX = bank < BANK / 2 ? 2 * (LEFT + PUCK_R) - x : bank < BANK ? 2 * (RIGHT - PUCK_R) - x : x;
}

export function create(seed: number): State {
  const s: State = {
    rng: arcadeRng(seed),
    you: 0,
    cpu: 0,
    over: false,
    puck: { x: W / 2, y: MID + SERVE, vx: 0, vy: 0 },
    me: home('you'),
    bot: home('cpu'),
    ai: { seen: { x: W / 2, y: MID + SERVE, vx: 0, vy: 0 }, lag: 0, aimX: W / 2, attacking: false },
    trail: [],
    wait: 0,
    flash: 0,
    scorer: null,
    hit: 0,
    laid: 0,
    half: 1,
    hold: 0,
    t: 0,
  };
  lay(s, 'you');
  return s;
}

/** Steers a mallet's velocity toward a wanted one, no faster than `accel` */
function steer(m: Body, wx: number, wy: number, accel: number, dt: number): void {
  const dx = wx - m.vx;
  const dy = wy - m.vy;
  const d = Math.hypot(dx, dy);
  const most = accel * dt;
  if (d <= most) (m.vx = wx), (m.vy = wy);
  else (m.vx += (dx / d) * most), (m.vy += (dy / d) * most);
}

/** Where the machine wants its mallet, and how fast it may go: its whole mind */
function think(s: State, dt: number): { x: number; y: number; strike?: boolean } {
  const a = s.ai;
  a.lag -= dt;
  if (a.lag <= 0) {
    const [lo, hi] = aiLag(s.you);
    a.lag = lo + s.rng() * (hi - lo);
    // Off by a pixel or so, and its sideways speed misjudged the more the faster it goes
    const fast = Math.min(1, Math.hypot(s.puck.vx, s.puck.vy) / 150);
    a.seen = { x: s.puck.x + (s.rng() - 0.5) * 2, y: s.puck.y + (s.rng() - 0.5) * 2, vx: s.puck.vx + (s.rng() - 0.5) * aiMisread(s.you) * fast, vy: s.puck.vy };
  }
  const m = s.bot;
  // The puck where it'll be in a moment, by its last read
  const px = clamp(a.seen.x + a.seen.vx * 0.08, LEFT + PUCK_R, RIGHT - PUCK_R);
  const py = clamp(a.seen.y + a.seen.vy * 0.08, TOP + PUCK_R, BOTTOM - PUCK_R);
  const z = zone('cpu');
  const guardY = TOP + HOME - 4;
  const coming = a.seen.vy < -25;
  // In your half, or coming at its goal from in front of it: back on its guard line
  if (py >= MID + 2 || (coming && py > m.y - 2)) {
    a.attacking = false;
    if (!coming) return { x: clamp(W / 2 + (px - W / 2) * 0.45, GOAL_X0 + 2, GOAL_X1 - 2), y: guardY };
    // Across from where the puck's headed (off the side boards and back), the goal's mouth covered
    const y = Math.min(guardY, m.y);
    const span = RIGHT - LEFT - 2 * PUCK_R;
    let u = (px + (a.seen.vx * (py - y)) / -a.seen.vy - LEFT - PUCK_R) % (2 * span);
    if (u < 0) u += 2 * span;
    return { x: clamp(LEFT + PUCK_R + (u > span ? 2 * span - u : u), GOAL_X0 - 2, GOAL_X1 + 2), y };
  }
  // In its half: get behind the puck, then drive through it at a spot in your goal
  if (!a.attacking) (a.attacking = true), newAim(s);
  const gx = a.aimX - px;
  const gy = BOTTOM + 6 - py;
  const gd = Math.hypot(gx, gy) || 1;
  const dx = gx / gd;
  const dy = gy / gd;
  const reach = PUCK_R + MALLET_R;
  const along = (m.x - px) * dx + (m.y - py) * dy;
  const across = (m.x - px) * -dy + (m.y - py) * dx;
  if (along < -reach * 0.6 && Math.abs(across) < 1.5) return { x: px + dx * 10, y: clamp(py + dy * 10, z.y0, z.y1), strike: true };
  // Not behind it: round it on the side it's on, to the spot behind
  const side = across >= 0 ? 1 : -1;
  const wide = along > -reach * 0.6 && Math.abs(across) < reach + 3 ? reach + 4 : 0;
  return { x: px - dx * (reach + 4) - dy * side * wide, y: py - dy * (reach + 4) + dx * side * wide };
}

/** Moves a mallet toward where it wants to be, at no more than `top` */
function chase(m: Body, tx: number, ty: number, top: number, accel: number, dt: number): void {
  const dx = tx - m.x;
  const dy = ty - m.y;
  const d = Math.hypot(dx, dy);
  const sp = Math.min(top, d * 10);
  steer(m, d > 1e-6 ? (dx / d) * sp : 0, d > 1e-6 ? (dy / d) * sp : 0, accel, dt);
}

/** A goal: counted, the flash, the pause, the mallets home and the puck laid in the conceder's half */
function goal(s: State, scorer: Side): void {
  if (scorer === 'you') s.you++;
  else s.cpu++;
  s.scorer = scorer;
  s.flash = 1.2;
  s.wait = GOAL_PAUSE;
  s.me = home('you');
  s.bot = home('cpu');
  lay(s, scorer === 'you' ? 'cpu' : 'you');
  if (s.you >= WIN || s.cpu >= WIN) s.over = true;
}

export function step(s: State, input: ArcadeInput, dt: number): void {
  if (!(dt > 0) || s.over) return;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  s.flash = Math.max(0, s.flash - dt);
  s.hit = Math.max(0, s.hit - dt);
  s.laid = Math.max(0, s.laid - dt);
  if (s.wait > 0) {
    s.wait = Math.max(0, s.wait - dt);
    return;
  }
  // Your mallet, easing to the keys' direction
  const kx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const ky = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const kd = Math.hypot(kx, ky) || 1;
  steer(s.me, (kx / kd) * MALLET_SPEED, (ky / kd) * MALLET_SPEED, MALLET_ACCEL, dt);
  // The machine's, to where it wants
  const want = think(s, dt);
  chase(s.bot, want.x, want.y, want.strike ? aiStrike(s.you) : aiSpeed(s.you, s.cpu), AI_ACCEL, dt);
  // Both moved and held in their halves; their velocity what they really moved
  const from = [
    { m: s.me, who: 'you' as Side, x: s.me.x, y: s.me.y },
    { m: s.bot, who: 'cpu' as Side, x: s.bot.x, y: s.bot.y },
  ];
  let far = 0;
  for (const f of from) {
    f.m.x += f.m.vx * dt;
    f.m.y += f.m.vy * dt;
    keepMallet(f.m, f.who);
    f.m.vx = (f.m.x - f.x) / dt;
    f.m.vy = (f.m.y - f.y) / dt;
    far = Math.max(far, Math.hypot(f.m.x - f.x, f.m.y - f.y));
  }
  // The puck, in substeps of under a pixel, the mallets swept along with it
  const p = s.puck;
  const n = Math.min(80, Math.ceil(Math.max(far, Math.hypot(p.vx, p.vy) * dt) / 0.75) + 1);
  const h = dt / n;
  let struck = false;
  for (let i = 1; i <= n; i++) {
    p.x += p.vx * h;
    p.y += p.vy * h;
    const k = i / n;
    for (const f of from) {
      if (strike(s, f.m, f.x + (f.m.x - f.x) * k, f.y + (f.m.y - f.y) * k, f.who) && f.who === 'cpu') struck = true;
    }
    boards(p);
    if (p.y < TOP - GOAL_DEPTH) return goal(s, 'you');
    if (p.y > BOTTOM + GOAL_DEPTH) return goal(s, 'cpu');
  }
  if (struck) s.ai.attacking = false;
  // Friction, and still when slow
  const f = Math.exp(-FRICTION * dt);
  p.vx *= f;
  p.vy *= f;
  if (Math.hypot(p.vx, p.vy) < REST) p.vx = p.vy = 0;
  s.trail.unshift({ x: p.x, y: p.y });
  if (s.trail.length > 4) s.trail.length = 4;
  // Held in one half too long: over to the other side
  const half = p.y < MID ? -1 : 1;
  if (half !== s.half) (s.half = half), (s.hold = 0);
  else if ((s.hold += dt) >= HOLD) lay(s, half < 0 ? 'you' : 'cpu');
}

/** The run's score: your goals, and a win's bonus by its margin */
export function points(s: State): number {
  const won = s.over && s.you >= WIN;
  return s.you * GOAL_POINTS + (won ? WIN_POINTS + MARGIN_POINTS * (s.you - s.cpu) : 0);
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: points,
  over: (s) => s.over,
};

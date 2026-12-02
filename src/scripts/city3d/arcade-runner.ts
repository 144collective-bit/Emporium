/*
 * Neon Runner, the arcade's second cabinet (arcade.ts `CABINETS`, docs/emporium-plan.md Phase 5): its rules, DOM-free
 * (on `DOM_FREE`), drawn by arcade-runner-view.ts, run by arcade-ui.ts, tested in tests/arcade-runner.test.ts.
 *
 * A hooded runner in a cap runs right across Sector 7's roofs at night by itself; the world scrolls left, faster the
 * further it goes (`speedAt()`: by the distance run, so the same at the same spot whatever the player does).
 *
 * - **The jump** (`step()`): the button pressed (or up, its rising edge) on a roof or on top of a box; held, the jump
 *   rises to its full height (`JUMP_V`), let go early, the rise is cut short (`CUT_V`). A press a moment before landing
 *   still counts (`BUFFER`), and so does one a moment after running off an edge (`COYOTE`).
 * - **The roofs** (`extend()`): seeded from the run's own `arcadeRng()`, each roof's height and length and the gap
 *   before it; every gap is worked out from the speed it's met at (`airtime()`, `rise()`: no more than `SAFE` of a full
 *   jump's reach, wide enough not to hit a higher roof's wall on the way up), every roof long enough to land on from a
 *   full jump. On the roofs, boxes to hop (air units, vents, aerials: `Block`), clear of where a jump lands.
 * - **The end**: falling into a gap, or running into a box's or a roof's side (`over`, `end`).
 * - **The score**: a point for every `PER_POINT` pixels run, `COIN_POINTS` for each coin picked up; it never goes down.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules } from './arcade';

/** The field, in pixels */
export const W = 240;
export const H = 135;
/** Where the runner stands on the screen (its middle), and where the run starts in the world */
export const RUNNER_X = 56;
/** The runner's box: half its width, its height (its feet at `y`) */
export const HALF = 4;
export const BODY = 14;
/** Gravity, the jump's launch, the rise a jump let go of is cut to, the fastest fall (pixels a second) */
export const GRAVITY = 900;
export const JUMP_V = 270;
export const CUT_V = 150;
export const MAX_FALL = 520;
/** A press still counts this long after running off an edge, and this long before landing (seconds) */
export const COYOTE = 0.08;
export const BUFFER = 0.1;
/** The run's speed: its start, how fast it gains (pixels a second, a second), its top */
export const SPEED0 = 90;
export const ACCEL = 3;
export const SPEED_MAX = 210;
/** The widest gap is this share of a full jump's reach at the speed it's met */
export const SAFE = 0.62;
export const GAP_MIN = 14;
/** Roof tops (the highest and the lowest on the field), and how far one roof can be above or below the last */
export const TOP_MIN = 62;
export const TOP_MAX = 112;
export const UP_MAX = 20;
export const DOWN_MAX = 30;
/** Pixels run a point, and a coin's points */
export const PER_POINT = 4;
export const COIN_POINTS = 20;
/** How far ahead of the screen the roofs are laid */
const AHEAD = W + 240;
/** The first roof's length, and the gap after it */
const FIRST = 300;
const FIRST_GAP = 28;

/** A roof: its span in the world, its top's height on the field; its look (the building's tone, its neon's colour) */
export interface Roof {
  x0: number;
  x1: number;
  top: number;
  tone: number;
  neon: number;
}
/** A box on a roof to hop: an air unit (0), a vent (1), an aerial (2); it stands on `top` */
export interface Block {
  x: number;
  w: number;
  h: number;
  top: number;
  kind: number;
}
export interface Coin {
  x: number;
  y: number;
}
/** A coin picked up: where, and how long ago (the view's sparkle) */
export interface Pop {
  x: number;
  y: number;
  t: number;
}
export type End = 'fall' | 'wall';

export interface State {
  rng: () => number;
  /** The runner: its middle in the world, its feet on the field, its rise or fall (down is +) */
  x: number;
  y: number;
  vy: number;
  speed: number;
  /** On a roof or a box's top */
  ground: boolean;
  /** The coyote time and the jump buffer left */
  coyote: number;
  buffer: number;
  /** Up held last step (its rising edge jumps) */
  prevUp: boolean;
  /** Seconds run, pixels run (the view's run cycle), coins picked up, jumps made */
  time: number;
  run: number;
  coins: number;
  jumps: number;
  score: number;
  over: boolean;
  end: End | null;
  roofs: Roof[];
  blocks: Block[];
  coinList: Coin[];
  pops: Pop[];
  /** Where the next gap starts, and the last roof's top */
  genX: number;
  lastTop: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The run's speed this far from the start */
export const speedAt = (d: number) => Math.min(SPEED_MAX, Math.sqrt(SPEED0 * SPEED0 + 2 * ACCEL * Math.max(0, d)));
/** A full jump's time in the air until its feet are back at `dh` above where it left (up +), on the way down */
export const airtime = (dh: number) => (JUMP_V + Math.sqrt(Math.max(0, JUMP_V * JUMP_V - 2 * GRAVITY * dh))) / GRAVITY;
/** A full jump's time until its feet are `dh` above where it left, on the way up (0 for a roof no higher) */
export const rise = (dh: number) => (dh <= 0 ? 0 : (JUMP_V - Math.sqrt(Math.max(0, JUMP_V * JUMP_V - 2 * GRAVITY * dh))) / GRAVITY);
/** How far a full jump carries at `v` to a roof `dh` higher (up +) */
export const jumpReach = (v: number, dh: number) => v * airtime(dh);
/** The screen's left edge in the world */
export const camera = (s: State) => s.x - RUNNER_X;

export function create(seed: number): State {
  const top = 100;
  const s: State = {
    rng: arcadeRng(seed),
    x: RUNNER_X,
    y: top,
    vy: 0,
    speed: SPEED0,
    ground: true,
    coyote: 0,
    buffer: 0,
    prevUp: false,
    time: 0,
    run: 0,
    coins: 0,
    jumps: 0,
    score: 0,
    over: false,
    end: null,
    roofs: [{ x0: -40, x1: FIRST, top, tone: 0, neon: 0 }],
    blocks: [],
    coinList: [],
    pops: [],
    genX: FIRST,
    lastTop: top,
  };
  // A row of coins to start on
  for (let i = 0; i < 4; i++) s.coinList.push({ x: 150 + i * 12, y: top - BODY / 2 });
  extend(s, s.x + AHEAD);
  return s;
}

/** Lay roofs (their gaps, boxes and coins) until the next gap starts at or past `to` */
export function extend(s: State, to: number): void {
  const r = s.rng;
  while (s.genX < to) {
    const at = s.genX - RUNNER_X;
    // The slowest the gap is met at (its edge), and the fastest anything on the roof after it is (it's under 500 long)
    const vGap = speedAt(at);
    const vAhead = speedAt(at + 500);
    const top0 = s.lastTop;
    // The first gap level and too wide to walk off across; then up or down, drawn back towards the field's middle
    const first = s.genX === FIRST;
    const step = clamp(Math.round((r() - 0.5) * 44 + ((TOP_MIN + TOP_MAX) / 2 - top0) * 0.3), -UP_MAX, DOWN_MAX);
    const top = first ? top0 : clamp(top0 + step, TOP_MIN, TOP_MAX);
    const dh = top0 - top;
    const ramp = Math.min(1, 0.45 + at / 6000);
    const lo = Math.max(GAP_MIN, Math.ceil(2 * HALF + rise(dh) * vAhead + 4));
    const hi = Math.max(lo, Math.floor(SAFE * jumpReach(vGap, dh)));
    const gap = first ? FIRST_GAP : Math.round(lo + (hi - lo) * ramp * r());
    const x0 = s.genX + gap;
    // Long enough to land on from a full jump off the last edge, and more
    const land = Math.ceil(jumpReach(vAhead, dh)) + 16;
    const hop = Math.ceil(jumpReach(vAhead, 0));
    const len = Math.round(land + r() * (60 + vAhead * 1.2));
    const x1 = x0 + len;
    s.roofs.push({ x0, x1, top, tone: Math.floor(r() * 3), neon: Math.floor(r() * 3) });
    // Coins in an arc over the gap, on a full jump's line off its edge
    if (r() < 0.55) {
      const t = airtime(dh);
      for (let k = 1; k <= 4; k++) {
        const tk = (t * k) / 5;
        s.coinList.push({ x: Math.round(s.genX + HALF + vGap * tk), y: Math.round(top0 - BODY / 2 - (JUMP_V * tk - (GRAVITY * tk * tk) / 2)) });
      }
    }
    // Boxes, clear of where a jump onto the roof lands and of the run-up to its far edge
    let bx = x0 + land + 14;
    const end = x1 - hop - 12;
    let placed = 0;
    while (bx < end - 16 && r() < (placed ? 0.35 : 0.7)) {
      const kind = Math.floor(r() * 3);
      const w = kind === 0 ? 12 + Math.floor(r() * 3) : kind === 1 ? 6 + Math.floor(r() * 3) : 4;
      const h = kind === 0 ? 8 + Math.floor(r() * 3) : kind === 1 ? 6 + Math.floor(r() * 3) : 13 + Math.floor(r() * 4);
      const x = Math.round(bx + r() * Math.max(0, Math.min(60, end - w - bx)));
      if (x + w > end) break;
      s.blocks.push({ x, w, h, top, kind });
      if (r() < 0.6) s.coinList.push({ x: x + Math.floor(w / 2), y: top - h - 14 });
      placed++;
      bx = x + w + hop + 20;
    }
    // A row of coins along a roof with nothing on it
    if (!placed && r() < 0.45) {
      const n = 3 + Math.floor(r() * 3);
      const from = x0 + land;
      for (let i = 0; i < n && from + i * 12 < x1 - 12; i++) s.coinList.push({ x: from + i * 12, y: top - BODY / 2 });
    }
    s.genX = x1;
    s.lastTop = top;
  }
}

/** The tops under the runner's feet this side of `x` (roofs and boxes), the highest it can stand on */
function landOn(s: State, prev: number): number | null {
  let best: number | null = null;
  const l = s.x - HALF;
  const rgt = s.x + HALF;
  for (const r of s.roofs) if (rgt > r.x0 && l < r.x1 && prev <= r.top + 0.01 && s.y >= r.top && (best === null || r.top < best)) best = r.top;
  for (const b of s.blocks) {
    const t = b.top - b.h;
    if (rgt > b.x && l < b.x + b.w && prev <= t + 0.01 && s.y >= t && (best === null || t < best)) best = t;
  }
  return best;
}
/** The runner's box into a roof's or a box's side */
function hitSide(s: State): boolean {
  const l = s.x - HALF;
  const rgt = s.x + HALF;
  const head = s.y - BODY;
  for (const r of s.roofs) if (rgt > r.x0 && l < r.x1 && s.y > r.top + 0.5) return true;
  for (const b of s.blocks) if (rgt > b.x && l < b.x + b.w && s.y > b.top - b.h + 0.5 && head < b.top) return true;
  return false;
}

function tick(s: State, hold: boolean, h: number): void {
  s.time += h;
  if (s.buffer > 0 && (s.ground || s.coyote > 0)) {
    s.vy = -JUMP_V;
    s.ground = false;
    s.coyote = 0;
    s.buffer = 0;
    s.jumps++;
  }
  s.buffer = Math.max(0, s.buffer - h);
  s.coyote = Math.max(0, s.coyote - h);
  // Let go on the way up: the rise cut short
  if (!hold && s.vy < -CUT_V) s.vy = -CUT_V;
  s.speed = speedAt(s.x - RUNNER_X);
  const dx = s.speed * h;
  s.x += dx;
  s.run += dx;
  const prev = s.y;
  s.vy = Math.min(MAX_FALL, s.vy + GRAVITY * h);
  s.y += s.vy * h;
  const was = s.ground;
  const top = s.vy >= 0 ? landOn(s, prev) : null;
  if (top !== null) {
    s.y = top;
    s.vy = 0;
    s.ground = true;
  } else {
    s.ground = false;
    if (was) s.coyote = COYOTE;
  }
  if (hitSide(s)) {
    s.over = true;
    s.end = 'wall';
  } else if (s.y - BODY > H) {
    s.over = true;
    s.end = 'fall';
  }
  // Coins
  for (let i = s.coinList.length - 1; i >= 0; i--) {
    const c = s.coinList[i];
    if (Math.abs(c.x - s.x) <= HALF + 3 && c.y >= s.y - BODY - 3 && c.y <= s.y + 3) {
      s.coinList.splice(i, 1);
      s.coins++;
      s.pops.push({ x: c.x, y: c.y, t: 0 });
    }
  }
  s.score = Math.max(s.score, Math.floor((s.x - RUNNER_X) / PER_POINT) + s.coins * COIN_POINTS);
}

export function step(s: State, input: ArcadeInput, dt: number): void {
  if (s.over || !(dt > 0)) return;
  const hold = input.action || input.up;
  if (input.pressed || (input.up && !s.prevUp)) s.buffer = BUFFER;
  s.prevUp = input.up;
  // A step at most 1/60 s at a time, so nothing's run through at the top speed
  const n = Math.max(1, Math.ceil(dt * 60 - 1e-6));
  for (let i = 0; i < n && !s.over; i++) tick(s, hold, dt / n);
  for (const p of s.pops) p.t += dt;
  s.pops = s.pops.filter((p) => p.t < 0.35);
  // Lay what's ahead, drop what's gone off the left
  extend(s, s.x + AHEAD);
  const cam = camera(s) - 16;
  s.roofs = s.roofs.filter((r) => r.x1 > cam);
  s.blocks = s.blocks.filter((b) => b.x + b.w > cam);
  s.coinList = s.coinList.filter((c) => c.x > cam);
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: (s) => s.score,
  over: (s) => s.over,
};

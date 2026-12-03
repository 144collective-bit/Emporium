/*
 * Pool in the Emporium's pool hall, the west tower's T1-4 (docs/emporium-plan.md Phase 8, the owner's calls,
 * 2026-12-03: played in 3D at the real table, the camera over it; aim along a guide line, pull back for power, spin;
 * **8-ball and 9-ball against the house's player**). These are its rules only: DOM-free, its randomness the seed's
 * only (`arcadeRng`, kept on the state), stepped by the arcade's frame (`ArcadeRules`, `w` and `h` 1: it's drawn in 3D,
 * not on the canvas), tested in tests/arcade-pool.test.ts. The drawing and the card read the state and nothing else.
 *
 * - **The table** is in its own units: x −1 to 1 along its length, z −0.5 to 0.5 across (`TABLE`), the balls discs of
 *   `BALL_R`. Six pockets (`POCKETS`): the corners, and the middles of the long sides; a ball's in when its centre's
 *   inside a pocket's `r`. The cushions are the table's edges (`CUSHION_E` of the speed back), but a ball that reaches
 *   one inside a pocket's mouth drops rather than bounces.
 * - **The balls** roll with a constant slowing and a little more the faster they go (`FRICTION`), stop under `STOP`,
 *   knock each other as equal masses (`BALL_E`). They're moved in substeps of under half a ball, so nothing passes
 *   through anything, and any overlap's parted before the step ends. `ax`, `az` are the distance each has rolled along
 *   x and z over its radius, for the drawing to turn it by.
 * - **Your shot**: left and right turn the aim (fine at first, faster held past `AIM_EASE`; right adds to the angle,
 *   turning the cue right as seen from behind it), up and down set the spin a notch (`SPIN_STEP`: top for follow,
 *   back for draw). The button pressed and held pulls the cue back: the power rises and falls (`CHARGE` seconds up);
 *   let go and the cue ball goes along `aim` at that power (`speedOf()`). After its first hit the spin carries it on
 *   or draws it back along the shot (`SPIN_K`). `take()` plays a shot outright (a touch drag, the tests).
 * - **The rules.** 8-ball: you break; the table's open till a ball's potted legally after the break, which gives the
 *   groups; your own potted keeps the table; a foul (the cue ball potted, nothing hit, or the wrong ball hit first:
 *   on an open table anything but the black's fine) passes it, the cue ball back on its spot (`CUE_SPOT`, nudged
 *   clear: no ball in hand). The black once your group's cleared wins; any earlier, or on a foul, loses. 9-ball: the
 *   lowest ball first, any ball potted on a legal shot keeps the table, the 9 on a legal shot wins (on the break or a
 *   combination too); a 9 potted on a foul comes back to `FOOT_SPOT`.
 * - **The house's player** (`plan()`): a moment's think (`THINK`, `phase` 'house', its cue turning to its pick so
 *   the view can show it), then the ghost-ball shot for each of its balls and each pocket, skipping the blocked and the
 *   too thin, the straightest and shortest first, at the pace to drop it; off by a seeded error (`HOUSE_AIM`,
 *   `HOUSE_POWER`), so it misses now and then and long cuts often. Nothing on: a soft safety onto its ball.
 * - **The score** for the arcade card: a win is `WIN_POINTS` and `LEFT_POINTS` for each of the house's balls still
 *   up, so a cleaner win scores more; a loss `POT_POINTS` a ball you potted (on fair shots). `MAX_SHOTS` shots and the
 *   one with more potted wins (a tie the house's), so a game always ends; a shot's roll is cut off at `ROLL_CAP`. Over
 *   `END_PAUSE` after it's decided (the clock runs on).
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules } from './arcade';

/** The playing surface's half-length (x) and half-width (z) */
export const TABLE = { hx: 1, hz: 0.5 };
/** A ball's radius */
export const BALL_R = 0.028;
/** The six pockets, where each catches a ball's centre: the corners a bit over a ball across, the middles a little less */
export const POCKETS: { x: number; z: number; r: number }[] = [
  { x: -1, z: -0.5, r: 0.062 },
  { x: 0, z: -0.5, r: 0.05 },
  { x: 1, z: -0.5, r: 0.062 },
  { x: -1, z: 0.5, r: 0.062 },
  { x: 0, z: 0.5, r: 0.05 },
  { x: 1, z: 0.5, r: 0.062 },
];
/** Where the cue ball starts and comes back to after a scratch, and the rack's front spot (a fouled 9 comes back to it) */
export const CUE_SPOT = { x: -0.5, z: 0 };
export const FOOT_SPOT = { x: 0.5, z: 0 };
/** The cue ball's speed for no power and for full (table units a second) */
export const SPEED = { min: 0.1, max: 4.5 };
/** The cloth's slowing: a constant (units a second squared) and a share of the speed a second */
export const FRICTION = { slow: 0.35, drag: 0.25 };
/** Slower than this a ball stops */
export const STOP = 0.01;
/** What a ball-on-ball knock and a cushion give back */
export const BALL_E = 0.94;
export const CUSHION_E = 0.7;
/** How much of the cue ball's speed at its first hit the spin adds on (follow) or takes back (draw), at full spin */
export const SPIN_K = 0.6;
/** Seconds for the power to rise from none to full while the button's held (then it falls, and rises again) */
export const CHARGE = 1.2;
/** The aim's turn: radians a second, fine at first and faster once held past `AIM_EASE` seconds */
export const AIM_SLOW = 0.12;
export const AIM_FAST = 1.2;
export const AIM_EASE = 0.4;
/** A notch of spin, up or down */
export const SPIN_STEP = 0.25;
/** The house's think before its shot (seconds) */
export const THINK = 0.8;
/** The house's error: its aim's spread (radians, one standard deviation) and its power's (a share) */
export const HOUSE_AIM = 0.006;
export const HOUSE_POWER = 0.08;
/** A shot's longest roll (seconds) before everything's stopped where it is, the game's most shots, the pause at the end */
export const ROLL_CAP = 20;
export const MAX_SHOTS = 120;
export const END_PAUSE = 1.5;
/** Points: a win, each of the house's balls left on a win, each of yours potted on a loss */
export const WIN_POINTS = 10000;
export const LEFT_POINTS = 500;
export const POT_POINTS = 300;

export type Side = 'you' | 'house';
export type Group = 'solids' | 'stripes';
export type Phase = 'aim' | 'charge' | 'rolling' | 'house' | 'done';

export interface Ball {
  /** 0 the cue ball; 1-7 solids, 8 the black, 9-15 stripes (9-ball: 1-9) */
  n: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** On the table (false once potted) */
  on: boolean;
  /** Distance rolled along x and along z over `BALL_R`, for the drawing to turn the ball by */
  ax: number;
  az: number;
}
/** The shot in play: who took it, what the cue ball hit first (0 nothing yet), what went down */
export interface Shot {
  by: Side;
  first: number;
  potted: number[];
  /** The cue ball went down */
  scratch: boolean;
  /** The balls it may hit first, and whether the shooter's group was cleared, as it was taken */
  legal: number[];
  cleared: boolean;
  /** The break (the game's first shot) */
  brk: boolean;
  /** The shot's direction and spin, and whether the spin's been spent (on the first hit) */
  dx: number;
  dz: number;
  spin: number;
  spun: boolean;
}
/** How the last shot came out, for the card's toast */
export interface Outcome {
  by: Side;
  foul: boolean;
  /** Why it was a foul or how the game ended ('' none) */
  why: string;
  potted: number[];
  /** The shooter keeps the table */
  keep: boolean;
}
/** The house's pick: where it aims, how hard, with what spin, at which ball and pocket (−1 a safety) */
export interface Plan {
  aim: number;
  power: number;
  spin: number;
  ball: number;
  pocket: number;
}

export interface State {
  rng: () => number;
  /** 8-ball or 9-ball */
  kind: 8 | 9;
  /** Seconds played; runs on once it's done */
  t: number;
  /** The balls, `balls[n].n === n`: 16 for 8-ball, 10 for 9-ball */
  balls: Ball[];
  /** The cue's direction across the table (radians: 0 along +x, π/2 along +z) */
  aim: number;
  /** The cue pulled back, 0 to 1 (while charging; the house's as it's about to strike) */
  power: number;
  /** −1 full draw … 1 full follow */
  spin: number;
  phase: Phase;
  /** Whose shot it is (while rolling, who took it) */
  turn: Side;
  /** A short line for the card */
  hud: string;
  /** 8-ball's groups, by yours (the house has the other); null while the table's open */
  groups: { you: Group | null };
  winner: Side | null;
  /** Shots taken, and balls each side's potted on fair shots */
  shots: number;
  pots: { you: number; house: number };
  /** The shot in play, and how the last one came out */
  shot: Shot | null;
  last: Outcome | null;
  /** Seconds the aim keys have been held; seconds charging; seconds rolling */
  hold: number;
  charge: number;
  roll: number;
  /** The up and down keys as they were last step (the spin moves a notch on each press) */
  keys: { up: boolean; down: boolean };
  /** The house's think left, and its pick (null till it's picked) */
  think: number;
  plan: Plan | null;
  /** This step's sounds: the hardest ball-on-ball knock and cushion hit (speeds, 0 none), the balls that dropped */
  clack: number;
  thud: number;
  drops: number[];
  /** When it was decided */
  endT: number;
}

/* ---------- Small helpers ---------- */

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
/** An angle brought into −π to π */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** How far from the cushions a ball's centre may go */
const LX = TABLE.hx - BALL_R;
const LZ = TABLE.hz - BALL_R;
const D2 = 2 * BALL_R;
/** The longest a ball moves in a substep */
const SUB = 0.01;
/** A ball's group in 8-ball */
export const groupOf = (n: number): Group | null => (n >= 1 && n <= 7 ? 'solids' : n >= 9 && n <= 15 ? 'stripes' : null);
const other = (w: Side): Side => (w === 'you' ? 'house' : 'you');
/** A side's group in 8-ball (null while the table's open) */
export function sideGroup(s: State, who: Side): Group | null {
  const g = s.groups.you;
  if (!g) return null;
  return who === 'you' ? g : g === 'solids' ? 'stripes' : 'solids';
}

/** The cue ball's speed for a power (a tiny power just taps it) */
export const speedOf = (power: number) => SPEED.min + (SPEED.max - SPEED.min) * clamp(power, 0, 1);
/** How far a ball rolls from a speed before it stops, on open cloth */
export function reach(v: number): number {
  if (!(v > 0)) return 0;
  const { slow: a, drag: k } = FRICTION;
  return (v - (a / k) * Math.log(1 + (k * v) / a)) / k;
}
/** The speed that rolls a ball `d` and no further */
export function speedFor(d: number): number {
  let lo = 0;
  let hi = 30;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (reach(m) < d) lo = m;
    else hi = m;
  }
  return hi;
}

/** The balls a side may hit first: 9-ball the lowest; 8-ball its group (on an open table any but the black), the
 * black once they're gone */
export function legal(s: State, who: Side): number[] {
  const on = s.balls.filter((b) => b.on && b.n > 0).map((b) => b.n);
  if (s.kind === 9) return on.length ? [Math.min(...on)] : [];
  const g = sideGroup(s, who);
  const mine = on.filter((n) => n !== 8 && (g === null || groupOf(n) === g));
  return mine.length ? mine : on.filter((n) => n === 8);
}
/** Whether 8-ball's side has its group cleared (only the black's left for it) */
const cleared = (s: State, who: Side) => s.kind === 8 && legal(s, who).every((n) => n === 8);

/** Whether a ball at (x, z) would touch any on the table but those in `skip` */
function crowded(s: State, x: number, z: number, skip: number): boolean {
  return s.balls.some((b) => b.on && b.n !== skip && Math.hypot(b.x - x, b.z - z) < D2 + 1e-4);
}
/** A ball put back on a spot, nudged clear of any there (along `dir`'s line first, then round about) */
function place(s: State, b: Ball, x: number, z: number, dir: number): void {
  b.vx = b.vz = 0;
  b.on = true;
  for (let d = 0; d < 1; d += 0.005) {
    for (let k = 0; k < 16; k++) {
      const a = dir + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      if (Math.abs(px) > LX || Math.abs(pz) > LZ || crowded(s, px, pz, b.n)) continue;
      if (POCKETS.some((p) => Math.hypot(px - p.x, pz - p.z) < p.r + 0.01)) continue;
      b.x = px;
      b.z = pz;
      return;
    }
  }
  b.x = x;
  b.z = z;
}

/* ---------- The rack ---------- */

function shuffle<T>(a: T[], rng: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function create(kind: 8 | 9, seed: number): State {
  const rng = arcadeRng(seed);
  const count = kind === 8 ? 16 : 10;
  const balls: Ball[] = Array.from({ length: count }, (_, n) => ({ n, x: 0, z: 0, vx: 0, vz: 0, on: true, ax: 0, az: 0 }));
  // The rack's places, row by row from its front spot, a hair apart (so none starts touching)
  const gap = D2 + 0.0008;
  const rows = kind === 8 ? [1, 2, 3, 4, 5] : [1, 2, 3, 2, 1];
  const spots: { x: number; z: number; row: number; k: number }[] = [];
  rows.forEach((c, row) => {
    for (let k = 0; k < c; k++) spots.push({ x: FOOT_SPOT.x + row * gap * (Math.sqrt(3) / 2), z: (k - (c - 1) / 2) * gap, row, k });
  });
  const order: number[] = new Array(spots.length).fill(0);
  const middle = spots.findIndex((p) => p.row === 2 && p.k === 1);
  if (kind === 8) {
    // The black in the middle, a solid and a stripe in the back corners (either way round), the rest as they fall
    order[middle] = 8;
    const solids = shuffle([1, 2, 3, 4, 5, 6, 7], rng);
    const stripes = shuffle([9, 10, 11, 12, 13, 14, 15], rng);
    const corners = rng() < 0.5 ? [solids.pop()!, stripes.pop()!] : [stripes.pop()!, solids.pop()!];
    order[spots.findIndex((p) => p.row === 4 && p.k === 0)] = corners[0];
    order[spots.findIndex((p) => p.row === 4 && p.k === 4)] = corners[1];
    const rest = shuffle([...solids, ...stripes], rng);
    order.forEach((n, i) => {
      if (n === 0) order[i] = rest.pop()!;
    });
  } else {
    // The 1 at the front, the 9 in the middle, the rest as they fall
    order[0] = 1;
    order[middle] = 9;
    const rest = shuffle([2, 3, 4, 5, 6, 7, 8], rng);
    order.forEach((n, i) => {
      if (n === 0) order[i] = rest.pop()!;
    });
  }
  spots.forEach((p, i) => Object.assign(balls[order[i]], { x: p.x, z: p.z }));
  Object.assign(balls[0], CUE_SPOT);
  return {
    rng,
    kind,
    t: 0,
    balls,
    aim: 0,
    power: 0,
    spin: 0,
    phase: 'aim',
    turn: 'you',
    hud: 'Your break',
    groups: { you: null },
    winner: null,
    shots: 0,
    pots: { you: 0, house: 0 },
    shot: null,
    last: null,
    hold: 0,
    charge: 0,
    roll: 0,
    keys: { up: false, down: false },
    think: 0,
    plan: null,
    clack: 0,
    thud: 0,
    drops: [],
    endT: 0,
  };
}

/* ---------- The physics ---------- */

/** Down a pocket, if its centre's in one */
function pocket(s: State, b: Ball): void {
  if (!POCKETS.some((p) => Math.hypot(b.x - p.x, b.z - p.z) < p.r)) return;
  b.on = false;
  b.vx = b.vz = 0;
  s.drops.push(b.n);
  if (s.shot) {
    if (b.n === 0) s.shot.scratch = true;
    else s.shot.potted.push(b.n);
  }
}
/** Kept off the cushions: back on the table, the speed into it given back by `CUSHION_E` (a little lost along it) */
function cushions(s: State, b: Ball): void {
  const hit = (into: number) => (s.thud = Math.max(s.thud, Math.abs(into)));
  if (b.x > LX || b.x < -LX) {
    const sx = Math.sign(b.x);
    b.x = sx * LX;
    if (b.vx * sx > 0) hit(b.vx), (b.vx = -b.vx * CUSHION_E), (b.vz *= 0.97);
  }
  if (b.z > LZ || b.z < -LZ) {
    const sz = Math.sign(b.z);
    b.z = sz * LZ;
    if (b.vz * sz > 0) hit(b.vz), (b.vz = -b.vz * CUSHION_E), (b.vx *= 0.97);
  }
}
/** How far a ball can move along (ux, uz) before a cushion stops it */
function room(b: Ball, ux: number, uz: number): number {
  let r = Infinity;
  if (ux > 1e-9) r = Math.min(r, (LX - b.x) / ux);
  else if (ux < -1e-9) r = Math.min(r, (b.x + LX) / -ux);
  if (uz > 1e-9) r = Math.min(r, (LZ - b.z) / uz);
  else if (uz < -1e-9) r = Math.min(r, (b.z + LZ) / -uz);
  return Math.max(0, r);
}
/** Two touching balls parted (each half, or the free one all of it when the other's against a cushion); true if moved */
function part(a: Ball, b: Ball): boolean {
  let dx = b.x - a.x;
  let dz = b.z - a.z;
  let d = Math.hypot(dx, dz);
  if (d >= D2) return false;
  if (d < 1e-9) (dx = 1), (dz = 0), (d = 1);
  const nx = dx / d;
  const nz = dz / d;
  const need = D2 - Math.min(d, D2) + 1e-7;
  const ra = room(a, -nx, -nz);
  const rb = room(b, nx, nz);
  let pa = need / 2;
  let pb = need / 2;
  if (pa > ra) (pb += pa - ra), (pa = ra);
  if (pb > rb) (pa = Math.min(ra, pa + pb - rb)), (pb = rb);
  a.x -= nx * pa;
  a.z -= nz * pa;
  b.x += nx * pb;
  b.z += nz * pb;
  return true;
}
/** Two balls that meet: wound back to the moment they touched (within the substep `h`, so the line between them is
 * true), their speeds along that line swapped (`BALL_E` of it), and on again */
function knock(s: State, a: Ball, b: Ball, h: number): void {
  let dx = b.x - a.x;
  let dz = b.z - a.z;
  let d = Math.hypot(dx, dz);
  if (d >= D2 || d < 1e-9) return;
  if ((a.vx - b.vx) * dx + (a.vz - b.vz) * dz <= 0) return;
  // (when they touched: |d − (vb − va)τ| = 2r, the root back in time)
  const rx = b.vx - a.vx;
  const rz = b.vz - a.vz;
  const A = rx * rx + rz * rz;
  const B = -2 * (dx * rx + dz * rz);
  const C = d * d - D2 * D2;
  const tau = A > 1e-12 ? clamp((-B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A), 0, h) : 0;
  const shift = (q: Ball, k: number) => {
    q.x += q.vx * k;
    q.z += q.vz * k;
    q.ax += (q.vx * k) / BALL_R;
    q.az += (q.vz * k) / BALL_R;
  };
  shift(a, -tau);
  shift(b, -tau);
  dx = b.x - a.x;
  dz = b.z - a.z;
  d = Math.hypot(dx, dz) || 1;
  const rel = (a.vx - b.vx) * (dx / d) + (a.vz - b.vz) * (dz / d);
  if (rel > 0) hit(s, a, b, dx / d, dz / d, rel);
  shift(a, tau);
  shift(b, tau);
}
/** The knock itself along the line (nx, nz) from `a` to `b`; the cue ball's first hit counted, and its spin spent then */
function hit(s: State, a: Ball, b: Ball, nx: number, nz: number, rel: number): void {
  const cue = a.n === 0 ? a : b.n === 0 ? b : null;
  const was = cue ? Math.hypot(cue.vx, cue.vz) : 0;
  const j = (rel * (1 + BALL_E)) / 2;
  a.vx -= j * nx;
  a.vz -= j * nz;
  b.vx += j * nx;
  b.vz += j * nz;
  s.clack = Math.max(s.clack, rel);
  const sh = s.shot;
  if (cue && sh && sh.first === 0) {
    sh.first = cue === a ? b.n : a.n;
    if (!sh.spun) {
      sh.spun = true;
      cue.vx += sh.dx * sh.spin * SPIN_K * was;
      cue.vz += sh.dz * sh.spin * SPIN_K * was;
    }
  }
}

/** The balls moved `dt` on: in substeps of under `SUB`, potted, knocked, parted, kept on the table, slowed */
function physics(s: State, dt: number): void {
  const on = s.balls.filter((b) => b.on);
  let fast = 0;
  for (const b of on) fast = Math.max(fast, Math.hypot(b.vx, b.vz));
  if (fast === 0) return;
  const n = Math.min(60, Math.max(1, Math.ceil((fast * dt) / SUB)));
  const h = dt / n;
  const { slow, drag } = FRICTION;
  for (let i = 0; i < n; i++) {
    const live = s.balls.filter((b) => b.on);
    for (const b of live) {
      const mx = b.vx * h;
      const mz = b.vz * h;
      b.x += mx;
      b.z += mz;
      b.ax += mx / BALL_R;
      b.az += mz / BALL_R;
      pocket(s, b);
    }
    let up = live.filter((b) => b.on);
    for (let p = 0; p < up.length; p++) for (let q = p + 1; q < up.length; q++) knock(s, up[p], up[q], h);
    for (const b of up) cushions(s, b);
    for (let it = 0; it < 8; it++) {
      let moved = false;
      for (let p = 0; p < up.length; p++) for (let q = p + 1; q < up.length; q++) if (part(up[p], up[q])) moved = true;
      for (const b of up) cushions(s, b);
      if (!moved) break;
    }
    for (const b of up) pocket(s, b);
    up = up.filter((b) => b.on);
    for (const b of up) {
      const v = Math.hypot(b.vx, b.vz);
      if (v === 0) continue;
      const w = v - (slow + drag * v) * h;
      if (w < STOP) b.vx = b.vz = 0;
      else (b.vx *= w / v), (b.vz *= w / v);
    }
  }
}

/* ---------- The shot and the turn ---------- */

/** The cue ball struck: along `aim` at `power`'s speed, the spin kept for its first hit */
function strike(s: State, aim: number, power: number, spin: number): void {
  const who = s.turn;
  const dx = Math.cos(aim);
  const dz = Math.sin(aim);
  const v = speedOf(power);
  const cue = s.balls[0];
  cue.vx = dx * v;
  cue.vz = dz * v;
  s.aim = wrap(aim);
  s.power = clamp(power, 0, 1);
  s.spin = clamp(spin, -1, 1);
  s.shot = { by: who, first: 0, potted: [], scratch: false, legal: legal(s, who), cleared: cleared(s, who), brk: s.shots === 0, dx, dz, spin: s.spin, spun: false };
  s.shots++;
  s.phase = 'rolling';
  s.roll = 0;
  s.plan = null;
}

/** Plays your shot outright (a touch drag, the tests): on your turn while aiming or charging; false if it isn't */
export function take(s: State, aim: number, power: number, spin = s.spin): boolean {
  if (s.turn !== 'you' || (s.phase !== 'aim' && s.phase !== 'charge') || !Number.isFinite(aim) || !Number.isFinite(power) || !Number.isFinite(spin)) return false;
  strike(s, aim, power, spin);
  return true;
}

/** What your turn's line says: your group (or the open table, or the black), 9-ball the ball you're on */
function yourLine(s: State): string {
  if (s.kind === 9) return `Your shot · on the ${legal(s, 'you')[0] ?? 9}`;
  if (cleared(s, 'you')) return 'Your shot · on the 8';
  return `Your shot · ${s.groups.you ?? 'open table'}`;
}

/** A side's turn begins: you aiming (the cue turned to your nearest ball to start), or the house thinking */
function begin(s: State, who: Side, note = ''): void {
  s.turn = who;
  s.power = 0;
  s.charge = 0;
  s.hold = 0;
  s.plan = null;
  if (who === 'you') {
    s.phase = 'aim';
    s.spin = 0;
    const cue = s.balls[0];
    let best = Infinity;
    for (const n of legal(s, 'you')) {
      const b = s.balls[n];
      const d = Math.hypot(b.x - cue.x, b.z - cue.z);
      if (d < best) (best = d), (s.aim = Math.atan2(b.z - cue.z, b.x - cue.x));
    }
    s.hud = note || yourLine(s);
  } else {
    s.phase = 'house';
    s.think = THINK;
    s.hud = note || 'House to play';
  }
}

/** The game decided */
function finish(s: State, winner: Side, why: string): void {
  s.winner = winner;
  s.phase = 'done';
  s.endT = s.t;
  s.power = 0;
  s.hud = winner === 'you' ? 'You win' : 'House wins';
  if (s.last) s.last.why = why;
}

/** Everything's stopped: the shot judged by the game's rules, and the next turn (or the end) */
function settle(s: State): void {
  for (const b of s.balls) b.vx = b.vz = 0;
  const sh = s.shot!;
  s.shot = null;
  const who = sh.by;
  const wrong = sh.first !== 0 && !sh.legal.includes(sh.first);
  const foul = sh.scratch || sh.first === 0 || wrong;
  const why = sh.scratch ? 'Scratch' : sh.first === 0 ? 'No ball hit' : wrong ? 'Wrong ball first' : '';
  const got = sh.potted;
  let keep = false;
  let won: Side | null = null;
  let end = '';
  if (s.kind === 8) {
    if (got.includes(8)) {
      won = !foul && sh.cleared ? who : other(who);
      end = won === who ? 'The 8 down' : foul ? 'The 8 on a foul' : 'The 8 too early';
    } else {
      // The groups: from the first ball potted on a fair shot after the break
      const first = got.find((n) => n !== 8);
      if (!foul && !sh.brk && s.groups.you === null && first !== undefined) {
        const g = groupOf(first)!;
        s.groups.you = who === 'you' ? g : g === 'solids' ? 'stripes' : 'solids';
      }
      const g = sideGroup(s, who);
      const mine = got.filter((n) => n !== 8 && (g === null || sh.brk || groupOf(n) === g));
      keep = !foul && mine.length > 0;
      if (!foul) s.pots[who] += mine.length;
    }
  } else {
    if (got.includes(9) && !foul) {
      won = who;
      end = 'The 9 down';
    } else if (got.includes(9)) place(s, s.balls[9], FOOT_SPOT.x, FOOT_SPOT.z, 0);
    keep = !foul && got.length > 0;
    if (!foul) s.pots[who] += got.length;
  }
  if (sh.scratch) place(s, s.balls[0], CUE_SPOT.x, CUE_SPOT.z, Math.PI);
  s.last = { by: who, foul, why, potted: got.slice(), keep: keep && !won };
  if (won) return finish(s, won, end);
  if (s.shots >= MAX_SHOTS) return finish(s, s.pots.you > s.pots.house ? 'you' : 'house', 'Out of shots');
  const next = keep ? who : other(who);
  const note = foul ? (who === 'you' ? "Foul · house's turn" : 'House foul · your shot') : '';
  begin(s, next, note);
}

/* ---------- The house's player ---------- */

/** Whether any ball but those in `skip` lies within a ball's width of the line from (x0, z0) to (x1, z1) */
function blocked(s: State, x0: number, z0: number, x1: number, z1: number, skip: number[]): boolean {
  const lx = x1 - x0;
  const lz = z1 - z0;
  const l2 = lx * lx + lz * lz || 1;
  return s.balls.some((b) => {
    if (!b.on || skip.includes(b.n)) return false;
    const u = clamp(((b.x - x0) * lx + (b.z - z0) * lz) / l2, 0, 1);
    return Math.hypot(b.x - (x0 + lx * u), b.z - (z0 + lz * u)) < D2 - 1e-4;
  });
}
/** The thinnest cut it'll try (the cosine of the angle between the cue ball's path and the object ball's) */
const THIN = Math.cos((66 * Math.PI) / 180);

/**
 * A side's best shot as the house sees it, with no error: for each ball it may hit and each pocket, the ghost-ball
 * aim (the cue ball to a ball's width behind the object ball on the line from the pocket), skipping a path that's
 * blocked, a cut too thin, a middle pocket come at too flat; the straightest and shortest first, at the pace to roll
 * the ball in with a little to spare. Nothing on: a soft safety straight onto its nearest ball.
 */
export function plan(s: State, who: Side): Plan {
  const cue = s.balls[0];
  let best: Plan | null = null;
  let top = -Infinity;
  const balls = legal(s, who);
  for (const n of balls) {
    const b = s.balls[n];
    for (let k = 0; k < POCKETS.length; k++) {
      const p = POCKETS[k];
      const tx = p.x - b.x;
      const tz = p.z - b.z;
      const dTP = Math.hypot(tx, tz);
      const ux = tx / dTP;
      const uz = tz / dTP;
      if (p.x === 0 && Math.abs(uz) < 0.6) continue;
      const gx = b.x - ux * D2;
      const gz = b.z - uz * D2;
      if (Math.abs(gx) > LX || Math.abs(gz) > LZ) continue;
      const ax = gx - cue.x;
      const az = gz - cue.z;
      const dCG = Math.hypot(ax, az);
      if (dCG < 1e-6) continue;
      const cos = (ax * ux + az * uz) / dCG;
      if (cos < THIN) continue;
      if (blocked(s, cue.x, cue.z, gx, gz, [0, n]) || blocked(s, b.x, b.z, p.x, p.z, [0, n])) continue;
      const score = 2 * cos - 0.6 * (dCG + dTP);
      if (score <= top) continue;
      top = score;
      // The pace: the object ball to the pocket with some to spare, so the cue ball's at its ghost that fast
      const hit = speedFor(dTP + 0.3) / (((1 + BALL_E) / 2) * cos);
      const v = speedFor(dCG + reach(hit));
      const power = clamp((v - SPEED.min) / (SPEED.max - SPEED.min), 0.06, 1);
      // (a nearly straight shot with a touch of draw, so the cue ball doesn't follow it in)
      best = { aim: Math.atan2(az, ax), power, spin: cos > 0.97 ? -0.3 : 0, ball: n, pocket: k };
    }
  }
  if (best) return best;
  // A safety: straight onto the nearest ball it may hit, softly
  let near = balls[0] ?? 0;
  let nd = Infinity;
  for (const n of balls) {
    const d = Math.hypot(s.balls[n].x - cue.x, s.balls[n].z - cue.z);
    if (d < nd) (nd = d), (near = n);
  }
  const b = s.balls[near];
  const v = speedFor((Number.isFinite(nd) ? nd : 0.5) + 0.35);
  return { aim: Math.atan2(b.z - cue.z, b.x - cue.x), power: clamp((v - SPEED.min) / (SPEED.max - SPEED.min), 0.05, 1), spin: 0, ball: near, pocket: -1 };
}

/** A spread of about one either side (a sum of three draws, centred) */
const spread = (rng: () => number) => (rng() + rng() + rng() - 1.5) * 2;

/** The house's turn: it picks (its error rolled in), turns its cue to it over its think, pulls back and strikes */
function house(s: State, dt: number): void {
  if (!s.plan) {
    const p = plan(s, 'house');
    p.aim = wrap(p.aim + spread(s.rng) * HOUSE_AIM);
    p.power = clamp(p.power * (1 + spread(s.rng) * HOUSE_POWER), 0.03, 1);
    s.plan = p;
    s.spin = p.spin;
  }
  const p = s.plan;
  const left = Math.max(s.think, dt);
  s.aim = wrap(s.aim + wrap(p.aim - s.aim) * Math.min(1, dt / left));
  s.think -= dt;
  // (its cue drawn back over the think's last moment)
  s.power = p.power * clamp((0.35 - s.think) / 0.35, 0, 1);
  if (s.think <= 0) strike(s, p.aim, p.power, p.spin);
}

/* ---------- The step ---------- */

function step(s: State, input: ArcadeInput, dt: number): void {
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.05);
  // (the clock runs on once it's done, so the run ends a moment after)
  s.t += dt;
  s.clack = 0;
  s.thud = 0;
  if (s.drops.length) s.drops = [];
  switch (s.phase) {
    case 'aim': {
      const turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      s.hold = turn ? s.hold + dt : 0;
      if (turn) s.aim = wrap(s.aim + turn * (s.hold > AIM_EASE ? AIM_FAST : AIM_SLOW) * dt);
      if (input.up && !s.keys.up) s.spin = clamp(Math.round((s.spin + SPIN_STEP) / SPIN_STEP) * SPIN_STEP, -1, 1);
      if (input.down && !s.keys.down) s.spin = clamp(Math.round((s.spin - SPIN_STEP) / SPIN_STEP) * SPIN_STEP, -1, 1);
      if (input.pressed) (s.phase = 'charge'), (s.charge = 0), (s.power = 0);
      break;
    }
    case 'charge': {
      if (!input.action) {
        strike(s, s.aim, s.power, s.spin);
        break;
      }
      s.charge += dt;
      const u = (s.charge / CHARGE) % 2;
      s.power = u <= 1 ? u : 2 - u;
      break;
    }
    case 'house':
      house(s, dt);
      break;
    case 'rolling': {
      physics(s, dt);
      s.roll += dt;
      const still = s.balls.every((b) => !b.on || (b.vx === 0 && b.vz === 0));
      if (still || s.roll >= ROLL_CAP) settle(s);
      break;
    }
    case 'done':
      break;
  }
  s.keys = { up: input.up, down: input.down };
}

/** The run's score: a win and the house's balls left; a loss, the balls you potted on fair shots */
export function points(s: State): number {
  if (s.winner !== 'you') return POT_POINTS * s.pots.you;
  const up = s.balls.filter((b) => b.on && b.n > 0);
  let left: number;
  if (s.kind === 9) left = up.length;
  else {
    const g = sideGroup(s, 'house');
    const solids = up.filter((b) => groupOf(b.n) === 'solids').length;
    const stripes = up.filter((b) => groupOf(b.n) === 'stripes').length;
    // (the table still open: half what's left)
    left = g === 'solids' ? solids : g === 'stripes' ? stripes : Math.floor((solids + stripes) / 2);
  }
  return WIN_POINTS + LEFT_POINTS * left;
}

const over = (s: State) => s.phase === 'done' && s.t - s.endT >= END_PAUSE;

/** 8-ball against the house's player */
export const rules8: ArcadeRules<State> = { w: 1, h: 1, create: (seed) => create(8, seed), step, score: points, over };
/** 9-ball against the house's player */
export const rules9: ArcadeRules<State> = { w: 1, h: 1, create: (seed) => create(9, seed), step, score: points, over };

/*
 * Rotor Run, a retro cabinet in the west tower's museum (arcade.ts `RETRO_GAMES`, id `rotor`, its mark 1500): its
 * rules, DOM-free (on `DOM_FREE`), drawn by arcade-rotor-view.ts, run by arcade-ui.ts, tested in
 * tests/arcade-rotor.test.ts. A made-up game from the arcade's made-up past: a little rotor craft threads a cave.
 *
 * - **The craft** (`tick()`): held, the button lifts it (`LIFT`); let go, it sinks (`GRAVITY`); its climb and its fall
 *   no faster than `MAX_UP` and `MAX_DOWN`. It flies right by itself; the cave scrolls by, faster the further it goes
 *   (`speedAt()`: by the distance flown, so the same at the same spot whatever the player does).
 * - **The cave** (`extend()`): seeded from the run's own `arcadeRng()`, a ceiling and a floor a point every `COL`
 *   pixels, wandering (no steeper than the craft can follow) and narrowing slowly from `GAP0` to `GAP_MIN`. Now and
 *   then a pillar of rock (`Pillar`) juts down from the roof or up from the floor, always leaving a way past; now and
 *   then a gem in the gap, `GEM_POINTS` picked up.
 * - **The end**: the craft's box into the rock (the roof, the floor or a pillar); one life.
 * - **The score**: a point for every `PER_POINT` pixels flown and the gems; it never goes down.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';

/** The field, in pixels */
export const W = 160;
export const H = 120;
/** Where the craft flies on the screen (its middle), and its box (half its width, half its height) */
export const CRAFT_X = 40;
export const HALF_W = 4;
export const HALF_H = 3;
/** The lift held, the sink let go (pixels a second, a second), the fastest climb and fall */
export const LIFT = 210;
export const GRAVITY = 190;
export const MAX_UP = 80;
export const MAX_DOWN = 95;
/** The scroll: its start, how fast it gains (by the distance), its top (pixels a second) */
export const SPEED0 = 42;
export const ACCEL = 0.45;
export const SPEED_MAX = 92;
/** The cave's points, this far apart; its gap at the start, its narrowing a pixel every `NARROW` flown, its least */
export const COL = 4;
export const GAP0 = 80;
export const NARROW = 110;
export const GAP_MIN = 32;
/** The rock always this thick at the field's top and bottom */
export const EDGE = 6;
/** The way past a pillar: at least this share of the gap, and this many pixels */
export const PASS = 0.6;
export const PASS_MIN = 26;
export const PILLAR_W = 8;
/** Pixels flown a point, a gem's points, a gem's half-size */
export const PER_POINT = 5;
export const GEM_POINTS = 100;
export const GEM_R = 2;
/** A chime every this many points of distance */
export const MILESTONE = 500;
/** How far ahead of the screen the cave is laid, and kept behind it */
const AHEAD = W + 64;
const BEHIND = 16;
/** The calm, wide start before the cave wanders (in its points) */
const CALM = 40;

/** A pillar of rock: its span in the world, from the roof (`down`) or the floor, reaching to `tip` */
export interface Pillar {
  x: number;
  w: number;
  down: boolean;
  tip: number;
}
export interface Gem {
  x: number;
  y: number;
}
/** A gem picked up: where, and how long ago (the view's sparkle) */
export interface Pop {
  x: number;
  y: number;
  t: number;
}

export interface State {
  rng: () => number;
  ev: ChipEv[];
  /** The craft: its middle in the world (x) and on the field (y), its climb or fall (down is +) */
  x: number;
  y: number;
  vy: number;
  speed: number;
  /** The button held last step (its rising edge chimes) */
  held: boolean;
  /** The cave: its roof and floor, a point every `COL` pixels from the point `first` (world x = index × `COL`) */
  first: number;
  roof: number[];
  floor: number[];
  pillars: Pillar[];
  gems: Gem[];
  pops: Pop[];
  /** The cave's laying: its middle, its drift, the points it holds level for (past a pillar), the points laid until the next pillar and the next gem */
  mid: number;
  drift: number;
  flat: number;
  nextPillar: number;
  nextGem: number;
  time: number;
  /** Gems picked up, the score's distance part, the last milestone chimed */
  gemCount: number;
  dist: number;
  milestone: number;
  score: number;
  over: boolean;
  hud: string;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The scroll's speed this far from the start */
export const speedAt = (d: number) => Math.min(SPEED_MAX, Math.sqrt(SPEED0 * SPEED0 + 2 * ACCEL * Math.max(0, d)));
/** The cave's gap this far into the world */
export const gapAt = (x: number) => Math.max(GAP_MIN, GAP0 - Math.max(0, x - CALM * COL) / NARROW);
/** The screen's left edge in the world */
export const camera = (s: State) => s.x - CRAFT_X;

/** The roof's and the floor's height at world `x` (between their points, a straight line) */
export function caveAt(s: State, x: number): [number, number] {
  const f = x / COL - s.first;
  const i = clamp(Math.floor(f), 0, s.roof.length - 2);
  const k = clamp(f - i, 0, 1);
  return [s.roof[i] * (1 - k) + s.roof[i + 1] * k, s.floor[i] * (1 - k) + s.floor[i + 1] * k];
}

/** Lay the cave's points (and its pillars and gems) until it reaches world `to` */
export function extend(s: State, to: number): void {
  const r = s.rng;
  while ((s.first + s.roof.length - 1) * COL < to) {
    const i = s.first + s.roof.length;
    const x = i * COL;
    const gap = gapAt(x);
    // The middle wanders (no steeper than the craft can follow at the speed it's met), drawn back to the field's middle
    if (i > CALM && s.flat > 0) s.flat--;
    else if (i > CALM) {
      const steep = (COL * MAX_UP * 0.42) / speedAt(x - CRAFT_X);
      s.drift = clamp(s.drift * 0.95 + (r() - 0.5) * 1.3 + (H / 2 - s.mid) * 0.004, -steep, steep);
      s.mid = clamp(s.mid + s.drift, EDGE + gap / 2, H - EDGE - gap / 2);
    }
    s.roof.push(Math.round((s.mid - gap / 2) * 2) / 2);
    s.floor.push(Math.round((s.mid + gap / 2) * 2) / 2);
    if (i <= CALM + 10) continue;
    // A pillar now and then, from the roof or the floor, leaving a way past
    if (--s.nextPillar <= 0) {
      const down = r() < 0.5;
      const pass = Math.max(PASS_MIN, gap * (PASS + r() * 0.15));
      const reach = Math.round(gap - pass);
      const top = s.mid - gap / 2;
      const bot = s.mid + gap / 2;
      s.pillars.push({ x, w: PILLAR_W, down, tip: down ? top + reach : bot - reach });
      // (the cave holds level past it)
      s.flat = PILLAR_W / COL + 1;
      s.nextPillar = 26 + Math.floor(r() * 30);
      s.nextGem = Math.max(s.nextGem, 6);
    }
    // A gem now and then, in the gap, clear of the pillars
    if (--s.nextGem <= 0) {
      s.gems.push({ x: x + COL / 2, y: Math.round(s.mid + (r() - 0.5) * gap * 0.7) });
      s.nextGem = 60 + Math.floor(r() * 60);
      s.nextPillar = Math.max(s.nextPillar, 6);
    }
  }
}

export function create(seed: number): State {
  const s: State = {
    rng: arcadeRng(seed),
    ev: [],
    x: CRAFT_X,
    y: H / 2,
    vy: 0,
    speed: SPEED0,
    held: false,
    first: 0,
    roof: [],
    floor: [],
    pillars: [],
    gems: [],
    pops: [],
    mid: H / 2,
    drift: 0,
    flat: 0,
    nextPillar: 20,
    nextGem: 6,
    time: 0,
    gemCount: 0,
    dist: 0,
    milestone: 0,
    score: 0,
    over: false,
    hud: 'Gems 0',
  };
  extend(s, s.x + AHEAD);
  return s;
}

/** The craft's box into the rock */
export function hitRock(s: State): boolean {
  const top = s.y - HALF_H;
  const bot = s.y + HALF_H;
  for (const x of [s.x - HALF_W, s.x, s.x + HALF_W]) {
    const [roof, floor] = caveAt(s, x);
    if (top < roof || bot > floor) return true;
  }
  for (const p of s.pillars) {
    if (s.x + HALF_W <= p.x || s.x - HALF_W >= p.x + p.w) continue;
    if (p.down ? top < p.tip : bot > p.tip) return true;
  }
  return false;
}

function tick(s: State, hold: boolean, h: number): void {
  s.time += h;
  s.speed = speedAt(s.x - CRAFT_X);
  s.x += s.speed * h;
  s.vy = clamp(s.vy + (hold ? -LIFT : GRAVITY) * h, -MAX_UP, MAX_DOWN);
  s.y += s.vy * h;
  for (let i = s.gems.length - 1; i >= 0; i--) {
    const g = s.gems[i];
    if (Math.abs(g.x - s.x) <= HALF_W + GEM_R + 1 && Math.abs(g.y - s.y) <= HALF_H + GEM_R + 1) {
      s.gems.splice(i, 1);
      s.gemCount++;
      s.pops.push({ x: g.x, y: g.y, t: 0 });
      s.ev.push('score');
    }
  }
  if (hitRock(s)) {
    s.over = true;
    s.ev.push('lose');
  }
  s.dist = Math.max(s.dist, Math.floor((s.x - CRAFT_X) / PER_POINT));
  const m = Math.floor(s.dist / MILESTONE);
  if (m > s.milestone) {
    s.milestone = m;
    s.ev.push('power');
  }
  s.score = Math.max(s.score, s.dist + s.gemCount * GEM_POINTS);
}

export function step(s: State, input: ArcadeInput, dt: number): void {
  s.ev = [];
  if (s.over || !(dt > 0)) return;
  const hold = input.action || input.up;
  if (hold && (!s.held || input.pressed)) s.ev.push('blip');
  s.held = hold;
  const n = Math.max(1, Math.ceil(dt * 60 - 1e-6));
  for (let i = 0; i < n && !s.over; i++) tick(s, hold, dt / n);
  for (const p of s.pops) p.t += dt;
  s.pops = s.pops.filter((p) => p.t < 0.4);
  // Lay what's ahead, drop what's gone off the left
  extend(s, s.x + AHEAD);
  const cam = camera(s) - BEHIND;
  const drop = Math.max(0, Math.floor(cam / COL) - s.first);
  if (drop > 0) {
    s.roof.splice(0, drop);
    s.floor.splice(0, drop);
    s.first += drop;
  }
  s.pillars = s.pillars.filter((p) => p.x + p.w > cam);
  s.gems = s.gems.filter((g) => g.x > cam);
  s.hud = `Gems ${s.gemCount}`;
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: (s) => s.score,
  over: (s) => s.over,
};

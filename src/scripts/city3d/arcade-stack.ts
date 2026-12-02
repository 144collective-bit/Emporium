/*
 * Sky Stack, the Emporium arcade's third cabinet (arcade.ts `CABINETS`, id `stack`; docs/emporium-plan.md Phase 5).
 * DOM-free, its rules only (`rules`, the frame's `ArcadeRules`), drawn by arcade-stack-view.ts, run by arcade-ui.ts,
 * tested in tests/arcade-stack.test.ts.
 *
 * - **The tower**: a plinth (`floors[0]`) and the floors stacked on it, each a slab `FLOOR_H` pixels tall, its x and
 *   width in whole pixels, its neon tone (cycling floor by floor, `TONES` of them) and its windows (`win`, a seeded
 *   bit pattern the view lights).
 * - **The slab** slides side to side just over the top floor, coming in from either side (seeded) and bouncing between the
 *   field's edges, faster as the tower grows (`speedAt()`). The button (`input.pressed`) drops it: the part hanging past the floor below is cut off and
 *   falls away (`cuts`), the rest becomes the new top. Missing the top entirely loses the run: the slab falls, and the
 *   run is over once it has (`END_DELAY`).
 * - **A perfect**: a drop within `PERFECT` pixels of centred snaps exactly onto the floor below; from the second in a
 *   row, each grows the next slab back `GROW` pixels (never wider than it started, `START_W`).
 * - **The score**: a point a floor stacked and one more a perfect (the cabinet's mark is 15).
 * - **The sky**: seeded stars and a blimp drifting across now and then; the view follows the top with `cam`.
 *
 * Every random thing comes from `arcadeRng(seed)` kept in the state: the same seed and presses play the same run.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules } from './arcade';

/** The field, in pixels (portrait) */
export const W = 144;
export const H = 216;
/** A floor's height, in pixels */
export const FLOOR_H = 8;
/** The street under the plinth, on screen at the start: the bottom `GROUND` pixels */
export const GROUND = 24;
/** The plinth's and the first slab's width; nothing grows past it */
export const START_W = 64;
/** How far off centre (pixels) a drop still counts as perfect */
export const PERFECT = 3;
/** What a perfect from the second in a row gives the next slab back, in pixels */
export const GROW = 4;
/** The slab's slide (pixels a second): from `SPEED0`, `RISE` more a floor, no faster than `SPEED_MAX` */
export const SPEED0 = 48;
export const RISE = 3;
export const SPEED_MAX = 150;
/** The slide's edges: the slab stays `EDGE` pixels in from either side of the field */
export const EDGE = 2;
/** The first moment of a run, in which the button doesn't drop (the press that started the game isn't a drop) */
export const START_DELAY = 0.3;
/** After a miss, how long the lost slab falls before the run is over (seconds) */
export const END_DELAY = 1;
/** How many neon tones the floors cycle through (the view's colours) */
export const TONES = 5;
/** Where the moving slab's top sits, in pixels from the field's top, once the tower is tall enough to scroll */
export const TOP_AT = 76;
/** A falling cut-off's pull (pixels a second, squared) */
export const FALL = 320;
/** How many stars */
export const STAR_COUNT = 46;

export interface Floor {
  /** Its left edge and width, whole pixels */
  x: number;
  w: number;
  /** Its neon tone, 0 to `TONES` - 1 */
  tone: number;
  /** Its windows' pattern: bit k lights the k-th window along (by the field's own grid, so a trim cuts them true) */
  win: number;
}
/** The slab on the move: its x (fractional while sliding), width and heading */
export interface Slab extends Floor {
  dir: 1 | -1;
}
/** A cut-off (or the lost slab) falling away */
export interface Cut extends Floor {
  /** Its bottom, in the tower's pixels (0 the street, up) */
  y: number;
  vx: number;
  vy: number;
}
/** A star: where in the sky (screen pixels, before the slow scroll), its twinkle's phase, a bright one */
export interface Star {
  x: number;
  y: number;
  tw: number;
  big: boolean;
}
/** The blimp: on screen (x its nose's side), its heading, and how long until it next comes by when it's away */
export interface Blimp {
  x: number;
  y: number;
  dir: 1 | -1;
  away: boolean;
  wait: number;
}

export interface State {
  rng: () => number;
  /** Seconds since the start */
  t: number;
  /** The plinth (0) and every floor on it */
  floors: Floor[];
  slab: Slab;
  /** The slide's speed now (pixels a second) */
  speed: number;
  /** The view's lift (pixels the tower has scrolled down), eased toward the top */
  cam: number;
  cuts: Cut[];
  stars: Star[];
  blimp: Blimp;
  /** The low rooftops behind the plinth, a height (pixels) for each 8-pixel column across the field */
  roofs: number[];
  /** Floors stacked (the plinth not counted), perfects, the run of perfects now, and the longest */
  stacked: number;
  perfects: number;
  combo: number;
  bestCombo: number;
  /** Seconds left of a perfect's flash, and of the tower's bump as a floor lands */
  flash: number;
  bump: number;
  /** The slab missed: no more drops; `endT` counts the fall */
  lost: boolean;
  endT: number;
}

/** The slide's speed with `n` floors stacked */
export const speedAt = (n: number) => Math.min(SPEED_MAX, SPEED0 + RISE * n);
/** A floor's bottom, in the tower's pixels (the plinth's is 0) */
export const floorY = (i: number) => i * FLOOR_H;
/** A point `y` up the tower, on screen (pixels down from the field's top) with the view's lift `cam` */
export const screenY = (cam: number, y: number) => H - GROUND - (y - cam);
/** The top floor */
export const top = (s: State) => s.floors[s.floors.length - 1];
/** Where the view's lift heads: the moving slab's top at `TOP_AT`, never below the start */
export const camTarget = (s: State) => Math.max(0, floorY(s.floors.length + 1) - (H - GROUND - TOP_AT));

const windows = (rng: () => number) => (Math.floor(rng() * 0x100000000) | 0) >>> 0;

/** The next slab: the top's width (grown back on a run of perfects), in from a seeded side */
function nextSlab(s: State, grow: boolean): Slab {
  const t = top(s);
  const w = grow ? Math.min(START_W, t.w + GROW) : t.w;
  const fromLeft = s.rng() < 0.5;
  return { x: fromLeft ? EDGE : W - EDGE - w, w, dir: fromLeft ? 1 : -1, tone: (s.floors.length - 1) % TONES, win: windows(s.rng) };
}

function create(seed: number): State {
  const rng = arcadeRng(seed);
  const stars: Star[] = [];
  for (let i = 0; i < STAR_COUNT; i++) stars.push({ x: Math.floor(rng() * W), y: Math.floor(rng() * H), tw: rng() * Math.PI * 2, big: rng() < 0.15 });
  const roofs: number[] = [];
  for (let i = 0; i < W / 8; i++) roofs.push(6 + Math.floor(rng() * 18));
  const s: State = {
    rng,
    t: 0,
    floors: [{ x: Math.round((W - START_W) / 2), w: START_W, tone: 0, win: windows(rng) }],
    slab: { x: 0, w: 0, dir: 1, tone: 0, win: 0 },
    speed: speedAt(0),
    cam: 0,
    cuts: [],
    stars,
    blimp: { x: -30, y: 30, dir: 1, away: true, wait: 1.5 + rng() * 4 },
    roofs,
    stacked: 0,
    perfects: 0,
    combo: 0,
    bestCombo: 0,
    flash: 0,
    bump: 0,
    lost: false,
    endT: 0,
  };
  s.slab = nextSlab(s, false);
  return s;
}

/** The slab dropped where it is: trimmed, snapped on a perfect, or lost */
function drop(s: State) {
  const b = top(s);
  const sl = s.slab;
  const x = Math.round(sl.x);
  const y = floorY(s.floors.length);
  const lo = Math.max(x, b.x);
  const hi = Math.min(x + sl.w, b.x + b.w);
  if (hi <= lo) {
    // Missed: the whole slab falls, and that's the run
    s.cuts.push({ x, w: sl.w, tone: sl.tone, win: sl.win, y, vx: x + sl.w / 2 < b.x + b.w / 2 ? -14 : 14, vy: 0 });
    s.lost = true;
    s.combo = 0;
    return;
  }
  let placed: Floor;
  const perfect = Math.abs(x + sl.w / 2 - (b.x + b.w / 2)) <= PERFECT;
  if (perfect) {
    // Snapped: centred on the floor below, whole
    placed = { x: Math.round(b.x + (b.w - sl.w) / 2), w: sl.w, tone: sl.tone, win: sl.win };
    s.perfects++;
    s.combo++;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    s.flash = 0.4;
  } else {
    placed = { x: lo, w: hi - lo, tone: sl.tone, win: sl.win };
    if (x < lo) s.cuts.push({ x, w: lo - x, tone: sl.tone, win: sl.win, y, vx: -18, vy: 0 });
    if (x + sl.w > hi) s.cuts.push({ x: hi, w: x + sl.w - hi, tone: sl.tone, win: sl.win, y, vx: 18, vy: 0 });
    s.combo = 0;
  }
  s.floors.push(placed);
  s.stacked++;
  s.bump = 0.15;
  s.speed = speedAt(s.stacked);
  s.slab = nextSlab(s, perfect && s.combo >= 2);
}

function step(s: State, input: ArcadeInput, dt: number) {
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  if (s.lost) s.endT += dt;
  else {
    if (input.pressed && s.t > START_DELAY) drop(s);
    if (!s.lost) {
      // The slide, bouncing at the edges
      const sl = s.slab;
      const max = W - EDGE - sl.w;
      sl.x += sl.dir * s.speed * dt;
      if (sl.x > max) (sl.x = Math.max(EDGE, 2 * max - sl.x)), (sl.dir = -1);
      if (sl.x < EDGE) (sl.x = Math.min(max, 2 * EDGE - sl.x)), (sl.dir = 1);
    }
  }
  // The cut-offs falling, gone once well below the view
  for (const c of s.cuts) {
    c.vy -= FALL * dt;
    c.y += c.vy * dt;
    c.x += c.vx * dt;
  }
  s.cuts = s.cuts.filter((c) => screenY(s.cam, c.y + FLOOR_H) < H + 8);
  // The view eases up after the top
  s.cam += (camTarget(s) - s.cam) * Math.min(1, dt * 4);
  s.flash = Math.max(0, s.flash - dt);
  s.bump = Math.max(0, s.bump - dt);
  // The blimp: across now and then, at its own height and heading
  const bl = s.blimp;
  if (bl.away) {
    bl.wait -= dt;
    if (bl.wait <= 0) {
      bl.away = false;
      bl.dir = s.rng() < 0.5 ? 1 : -1;
      bl.x = bl.dir === 1 ? -24 : W + 24;
      bl.y = 14 + Math.floor(s.rng() * 60);
    }
  } else {
    bl.x += bl.dir * 7 * dt;
    if (bl.x < -26 || bl.x > W + 26) (bl.away = true), (bl.wait = 6 + s.rng() * 10);
  }
}

/** The score: a point a floor stacked, one more a perfect */
export const scoreOf = (s: State) => s.stacked + s.perfects;

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create,
  step,
  score: scoreOf,
  over: (s) => s.lost && s.endT >= END_DELAY,
};

/*
 * The golf game's play (the upgrade's Phase 3: docs/golf-game-plan.md "The upgrade"), its rules: DOM-free (on
 * `DOM_FREE`), the golf game's chunk's, read by golfgame-sim.ts `strike()` and drawn by golfgame.ts. Tested in
 * tests/golfplay.test.ts.
 *
 * - **The shot's shape** (`SHAPES`, `shapesFor()`): straight, a draw (out to the right, curling back left, running on),
 *   a fade (out left, curling right, stopping sooner), a punch (low under the wind, running out: the irons) and a flop
 *   (high and soft, stopping dead: the wedges). A draw or fade starts off its line by as much as it curls back
 *   (`shapeStart()`), so it lands about where it's aimed.
 * - **The spin** (`SPINS`, `spinRun()`): back spin checks it up where it first lands (a wedge's spins it back on the
 *   green, `SPIN_BACK`), top spin runs it on.
 * - **The stance** (`stanceAt()`, `STANCE`): the ground under him along the aim and across it: uphill launches it
 *   higher and shorter, downhill lower; the ball above his feet pulls it left, below them right. A ball that comes down
 *   steep into a bunker plugs (`PLUG`): the next shot out of it goes shorter and wilder.
 * - **The greens** (`greenFeel()`, `GREENS`): each green its own speed (`speed`: the roll's hold divided by it) and
 *   grain (a gentle pull along `grain`); a ball over the cup too fast to drop lips out (`LIP`, `lipOut()`).
 * - **The landing** (`burstOf()`): what's thrown up where the ball comes down (a puff of sand, a splash, a little turf;
 *   a pitch mark on the green), for the view.
 */
import { HOLES, onGreen, type Pt, type Surface } from './golf';
import { COVER, SOIL } from './palette';

const deg = (d: number) => (d * Math.PI) / 180;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ---------- The shot's shape ---------- */

export type ShapeId = 'straight' | 'draw' | 'fade' | 'punch' | 'flop';
export interface Shape {
  name: string;
  /** Its curl through the air (as a miss: negative left, a draw; positive right, a fade) */
  curl: number;
  /** Its loft and carry against the club's own, its run after it lands, and the wind's say over it */
  loft: number;
  carry: number;
  run: number;
  wind: number;
}
export const SHAPES: Record<ShapeId, Shape> = {
  straight: { name: 'Straight', curl: 0, loft: 1, carry: 1, run: 1, wind: 1 },
  draw: { name: 'Draw', curl: -0.22, loft: 0.94, carry: 1.03, run: 1.25, wind: 1 },
  fade: { name: 'Fade', curl: 0.22, loft: 1.06, carry: 0.97, run: 0.78, wind: 1 },
  punch: { name: 'Punch', curl: 0, loft: 0.55, carry: 0.82, run: 1.6, wind: 0.45 },
  flop: { name: 'Flop', curl: 0, loft: 1.45, carry: 0.6, run: 0.3, wind: 1.15 },
};
export const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[];
/** The shapes a club can play: none with the putter, the punch with the irons and the wedge, the flop with the wedges */
export function shapesFor(club: string): ShapeId[] {
  if (club === 'putter') return ['straight'];
  const iron = club.startsWith('iron') || club === 'pw';
  const wedge = club === 'pw' || club === 'sw';
  return SHAPE_IDS.filter((s) => (s === 'punch' ? iron : s === 'flop' ? wedge : true));
}
/** How far off its aim a draw or fade starts (radians, as a heading: x = sin, z = cos, so more is to the left), so its
 * curl brings it back to land about on its line: the curl's drift over the flight (half its sideways pull, by its time
 * up; `START` for the air's drag), `curve` the sim's hook-and-slice pull. A draw (curling left) starts right */
export const START = 1.0;
export function shapeStart(curl: number, curve: number, launchSpeed: number, loft: number, gravity: number): number {
  const time = (2 * launchSpeed * Math.sin(loft)) / gravity;
  return 0.5 * curve * curl * time * START;
}

/* ---------- The spin ---------- */

export type SpinId = 'back' | 'none' | 'top';
/** Each spin's dial: back is +1, top -1 */
export const SPINS: Record<SpinId, { name: string; k: number }> = { back: { name: 'Back spin', k: 1 }, none: { name: 'No spin', k: 0 }, top: { name: 'Top spin', k: -1 } };
export const SPIN_IDS: SpinId[] = ['none', 'back', 'top'];
/** The spin's say: back spin keeps this much less of a lofted shot's run where it first lands (at the sand wedge's loft;
 * less on a long club), top spin this much more; top spin also gives up a little carry */
export const SPIN_FX = { back: 0.55, top: 0.45, topCarry: 0.04 };
/** A wedge's back spin on the green: at a loft past `loft` it spins back, as much as `back` of its run */
export const SPIN_BACK = { loft: deg(42), back: 0.28 };
/** How much of its run the first landing keeps for the spin (`k` the dial, 1 back), its club's loft and where it lands:
 * negative is a spin back */
export function spinRun(k: number, loft: number, s: Surface | null): number {
  if (!k) return 1;
  const lofted = clamp(loft / deg(56), 0.25, 1);
  if (k < 0) return 1 + SPIN_FX.top * -k;
  const holds = s === 'green' || s === 'fringe' || s === 'fairway' || s === 'tee';
  if (!holds) return 1 - SPIN_FX.back * k * lofted * 0.4;
  if (s === 'green' && loft >= SPIN_BACK.loft) return -SPIN_BACK.back * k;
  return 1 - SPIN_FX.back * k * lofted;
}

/* ---------- The stance ---------- */

/** The stance: how steep a slope counts in full (its rise a tile), the launch's tilt uphill or down (radians), the carry
 * given up on a slope, the pull left or right with the ball above or below his feet (as a miss), the share that's said */
export const STANCE = { full: 0.04, loft: deg(6), carry: 0.08, pull: 0.25, said: 0.3 };
export interface Stance {
  /** Uphill (+1) to downhill (-1), along the aim */
  up: number;
  /** The ball above his feet (+1) to below them (-1): he stands to its left, side-on, the target to his left */
  above: number;
  /** What's said of it on the HUD (none on flat ground) */
  words: string[];
}
/** The stance at the ball for an aim (`slope` the ground's rise east and south, golfgame-sim.ts `slopeAt()`) */
export function stanceAt(slope: readonly [number, number], aim: number): Stance {
  const [dx, dz] = [Math.sin(aim), Math.cos(aim)];
  // (the aim's right: facing +z the right is -x; he stands on the aim's left, so ground rising to the right lifts the ball)
  const [rx, rz] = [-dz, dx];
  const up = clamp((slope[0] * dx + slope[1] * dz) / STANCE.full, -1, 1);
  const above = clamp((slope[0] * rx + slope[1] * rz) / STANCE.full, -1, 1);
  const words: string[] = [];
  if (up > STANCE.said) words.push('Uphill');
  else if (up < -STANCE.said) words.push('Downhill');
  if (above > STANCE.said) words.push('Above feet');
  else if (above < -STANCE.said) words.push('Below feet');
  return { up, above, words };
}
/** A plugged ball: how fast it must come down into the sand to plug (tiles a second: a full wedge comes down at about
 * 12, a full flop at about 14, so only the steepest plug), and what's left of the next shot's distance and how much
 * wilder it is */
export const PLUG = { fall: 13.2, take: 0.6, spray: 2.2 };

/* ---------- The greens ---------- */

/** The greens' speeds (the slowest and fastest: the roll's hold is divided by it) and grain (its pull, tiles a second a
 * second at its most) */
export const GREENS = { speed: [0.82, 1.22] as const, grain: 0.09 };
export interface GreenFeel {
  speed: number;
  /** The grain's heading (radians: x = sin, z = cos) and pull */
  grain: number;
  pull: number;
}
/** A seeded number in [0, 1) from a hole's number and a salt */
const hash = (n: number, salt: number) => {
  let h = Math.imul(n * 374761393 + salt * 668265263, 1274126177) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1597334677) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Each green's own feel (fixed: the same every round) */
export const FEELS: GreenFeel[] = HOLES.map((h) => ({
  speed: GREENS.speed[0] + (GREENS.speed[1] - GREENS.speed[0]) * hash(h.n, 1),
  grain: hash(h.n, 2) * Math.PI * 2,
  pull: GREENS.grain * (0.35 + 0.65 * hash(h.n, 3)),
}));
/** The green under a point and its feel (null off every green; its fringe in) */
export function greenFeel(x: number, z: number): GreenFeel | null {
  for (let i = 0; i < HOLES.length; i++) {
    const g = HOLES[i].line.at(-1)!;
    if (Math.abs(x - g[0]) > 30 || Math.abs(z - g[1]) > 30) continue;
    if (onGreen(HOLES[i], x, z) < 1.05) return FEELS[i];
  }
  return null;
}
/** How a green reads on the HUD: its speed in a word, its grain against the aim (with it, into it, left or right) */
export function greenWords(f: GreenFeel, aim: number): string {
  const speed = f.speed > 1.08 ? 'Fast' : f.speed < 0.92 ? 'Slow' : 'Medium';
  const rel = Math.atan2(Math.sin(f.grain - aim), Math.cos(f.grain - aim));
  const grain = Math.abs(rel) < Math.PI / 4 ? 'with you' : Math.abs(rel) > (3 * Math.PI) / 4 ? 'into you' : rel > 0 ? 'left' : 'right';
  return `${speed} · grain ${grain}`;
}
/** A lip-out: a ball over the cup faster than it drops, but slower than this (a share past the cup's own speed), is
 * turned round the lip by up to `turn` and keeps `keep` of its pace */
export const LIP = { fast: 2.4, turn: 1.35, keep: 0.45 };
/** A ball's way out of the cup's lip: `v` its velocity, `off` how far off the cup's middle it's passing (tiles, right of
 * its way positive), `r` the cup's radius; the new velocity (the nearer the middle, the more it's turned) */
export function lipOut(v: Pt, off: number, r: number): Pt {
  const a = Math.sign(off || 1) * LIP.turn * (1 - clamp(Math.abs(off) / r, 0, 1) * 0.5);
  // (turned toward the side it's passing, round the lip and out: its way's right is (-vz, vx), so v cos a + right sin a)
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [(v[0] * c - v[1] * s) * LIP.keep, (v[0] * s + v[1] * c) * LIP.keep];
}

/* ---------- The landing ---------- */

/** What's thrown up where a ball comes down: how many bits, how fast up and out (tiles a second), how long they last
 * (seconds), their colour; a pitch mark (on the green) */
export interface Burst {
  n: number;
  up: number;
  out: number;
  life: number;
  colour: string;
  mark: boolean;
}
export function burstOf(s: Surface | null, fall: number): Burst | null {
  const hard = clamp(fall / 12, 0.4, 1);
  switch (s) {
    case 'bunker':
      return { n: Math.round(18 * hard), up: 3.2 * hard, out: 1.2, life: 0.9, colour: COVER.sand, mark: false };
    case 'water':
      return { n: Math.round(22 * hard), up: 4.2 * hard, out: 1, life: 0.8, colour: '#d8ecf5', mark: false };
    case 'green':
      return { n: 0, up: 0, out: 0, life: 0, colour: COVER.green, mark: true };
    case 'fairway':
    case 'tee':
    case 'fringe':
    case 'cut':
      return { n: Math.round(7 * hard), up: 1.6 * hard, out: 0.7, life: 0.6, colour: COVER.fairway, mark: false };
    case 'rough':
    case 'native':
      return { n: Math.round(9 * hard), up: 1.4 * hard, out: 0.6, life: 0.7, colour: COVER.courseRough, mark: false };
    case 'path':
    case 'drive':
      return { n: Math.round(6 * hard), up: 1.2 * hard, out: 0.8, life: 0.5, colour: COVER.cartPath, mark: false };
    default:
      return null;
  }
}
/** A pitch mark's colour: the green's, darkened to its soil */
export const PITCH_MARK = SOIL.garden;

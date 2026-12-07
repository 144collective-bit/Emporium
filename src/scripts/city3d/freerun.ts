/*
 * The free-run course (docs/emporium-plan.md Phase 12, the owner's call, 2026-12-03: a timed course of ledges and gaps
 * on the main tower's T20-22 with walk mode's jump, vault and crouch). DOM-free (on `DOM_FREE`), tested in
 * tests/freerun.test.ts; walked by walk.ts through complexinside.ts (the ledges stood on, the bars vaulted, the beams
 * ducked under), drawn by freerun3d.ts, run by freerun-ui.ts.
 *
 * - **The course** runs round the outer band of each floor's plate, between the glass and a glass partition round the
 *   middle (`PANES`, walls that block), from the start on T20 up the stairs to T21 and T22 and the finish. Ends shut the
 *   band behind the start and past each floor's way out, so it goes one way round.
 * - **Its pieces**, on each floor's plate (x, z on the plate, turned with it): `ledges` to jump up onto (a top's
 *   height; the stepping stones are low ones), `bars` to vault (Jump at one) or hop, `beams` to duck under (crouched or
 *   sliding: walk.ts stops you otherwise), and `pits`, the drop: the glowing floor between the ledges. Feet on the floor
 *   in a pit sends you back to the last checkpoint.
 * - **The run**: from the start, through the checkpoints in order (`CHECKS`; the last the finish), against the clock.
 *   Points by the time (`runScore()`); out of time (`LIMIT`), so much a checkpoint.
 */
import { TOWERS, towerTurn } from './complex';
import { toLocal, toWorld, towerY } from './complexplan';
import type { ChipEv } from './arcade';

type Rect = [number, number, number, number];
type Pt = [number, number];
const main = TOWERS.find((t) => t.id === 'main')!;

/** The course's floors (0-based: T20-22) */
export const FREE_FLOORS = [19, 20, 21];
/** The band: the partition round the middle (from `IN` out to `PART`), the walkable edge by the glass (`OUT`) */
export const BAND = { IN: 3.75, PART: 3.9, OUT: 6.32, mid: 5.1 } as const;
/** A ledge you can't step onto is a wall to your feet until they're this far below its top; a bar likewise */
export const LEDGE_UP = 0.32;
export const BAR_UP = 0.25;
/** The ceiling's underside under the floor above's top (its slab, towers.ts) */
export const CEIL = 0.12;
/**
 * His head over his feet, with a little room (walk.ts's figure, 1.1 × `FIGURE_SCALE`): a jump stops it under the
 * ceiling, so the ledges stay low enough to stand on and to jump between with the head room there is
 */
export const HEAD = 0.76;
/** The run's time limit (seconds) */
export const LIMIT = 300;
/** How near the floor (over it) your feet count as on it, in a pit */
export const ON_FLOOR = 0.06;

export const freeY = (i: number) => towerY(main, i);
export const freeTurn = (i: number) => towerTurn(main, i);
export const onFree = (i: number, lx: number, lz: number) => toWorld(main.cx, main.cz, freeTurn(i), lx, lz);
export const toFree = (i: number, x: number, z: number) => toLocal(main.cx, main.cz, freeTurn(i), x, z);

export type PieceKind = 'pane' | 'ledge' | 'bar' | 'beam' | 'pit';
export interface Piece {
  floor: number;
  kind: PieceKind;
  /** On the plate: x0, z0, x1, z1 */
  b: Rect;
  /** A ledge's or a bar's top, a beam's underside (over the floor); a pane's height (drawn) */
  h: number;
}

/* ---------- The band and its pieces ---------- */

const { IN, PART, OUT } = BAND;
/** Across the band at x0..x1 on the south side (z from the partition to the glass) and the like */
const S = (x0: number, x1: number): Rect => [x0, PART, x1, OUT];
const N = (x0: number, x1: number): Rect => [x0, -OUT, x1, -PART];
const W = (z0: number, z1: number): Rect => [-OUT, z0, -PART, z1];
const E = (z0: number, z1: number): Rect => [PART, z0, OUT, z1];
/** The partition round the middle, open where `gaps` say ([side, from, to] along it) */
function partition(floor: number, gaps: ['s' | 'n' | 'w' | 'e', number, number][]): Piece[] {
  const out: Piece[] = [];
  const along = (side: 's' | 'n' | 'w' | 'e') => {
    const cuts = gaps.filter((g) => g[0] === side).sort((p, q) => p[1] - q[1]);
    let a = -PART;
    const runs: Pt[] = [];
    for (const [, g0, g1] of cuts) {
      if (g0 > a) runs.push([a, g0]);
      a = g1;
    }
    if (a < PART) runs.push([a, PART]);
    return runs;
  };
  for (const [a, b] of along('s')) out.push({ floor, kind: 'pane', b: [a, IN, b, PART], h: 1.1 });
  for (const [a, b] of along('n')) out.push({ floor, kind: 'pane', b: [a, -PART, b, -IN], h: 1.1 });
  for (const [a, b] of along('w')) out.push({ floor, kind: 'pane', b: [-PART, a, -IN, b], h: 1.1 });
  for (const [a, b] of along('e')) out.push({ floor, kind: 'pane', b: [IN, a, PART, b], h: 1.1 });
  return out;
}
/** A pane across the band (its end) at x on the south or north side, z on the west or east */
const endS = (floor: number, x: number): Piece => ({ floor, kind: 'pane', b: [x - 0.075, PART, x + 0.075, OUT], h: 1.1 });
const endN = (floor: number, x: number): Piece => ({ floor, kind: 'pane', b: [x - 0.075, -OUT, x + 0.075, -PART], h: 1.1 });

const ledge = (floor: number, b: Rect, h: number): Piece => ({ floor, kind: 'ledge', b, h });
const bar = (floor: number, b: Rect, h: number): Piece => ({ floor, kind: 'bar', b, h });
/** How deep a beam is, its underside (its `h`) to its top: drawn so (freerun3d.ts), the camera's box (complexlifts.ts) */
export const BEAM_DEEP = 0.12;
const beam = (floor: number, b: Rect, h = 0.62): Piece => ({ floor, kind: 'beam', b, h });
const pit = (floor: number, b: Rect): Piece => ({ floor, kind: 'pit', b, h: 0 });

/**
 * T20 (19): from the start in the south band westward (a bar, a gap onto a ledge, a gap onto the corner's), north up the
 * west band (a beam, a bar, stepping stones over the drop), east along the north to the way out, to the stairs up.
 * T21 (20): in from the stairs' head to the south band, eastward over three ledges above the drop; north up the east
 * band (a beam, a bar, a gap, a beam); the north-east corner's two-step climb and down to the way out.
 * T22 (21): in to the south band, westward (a bar, a beam, stones over the drop onto the corner's ledge); north up the
 * west (a beam, two bars, a stone over the drop); east along the north over two ledges to the finish, a way out past it.
 * (A beam never comes just after a bar: off a vault he's too slow to slide, and sprinting stands him up out of a crouch.)
 */
export const PIECES: Piece[] = [
  // T20
  ...partition(19, [['s', 2.4, 3.4], ['n', -3.4, -2.3]]),
  endS(19, 4.2),
  endN(19, -2.0),
  bar(19, S(1.4, 1.56), 0.42),
  pit(19, S(-3.6, 0.4)),
  ledge(19, S(-2.9, -0.6), 0.35),
  ledge(19, [-OUT, PART, -3.6, OUT], 0.45),
  beam(19, W(1.6, 1.8)),
  bar(19, W(0.2, 0.36), 0.5),
  pit(19, W(-3.3, -0.9)),
  ledge(19, [-5.6, -2.4, -4.6, -1.8], 0.3),
  beam(19, N(-3.75, -3.55)),
  // T21
  ...partition(20, [['s', -3.4, -2.3], ['n', 2.3, 3.4]]),
  endS(20, -3.7),
  endN(20, 2.0),
  pit(20, S(-1.2, 4.6)),
  ledge(20, S(-1.2, -0.2), 0.3),
  ledge(20, S(0.6, 1.8), 0.45),
  ledge(20, S(2.6, 3.8), 0.3),
  beam(20, E(1.6, 1.8)),
  bar(20, E(0.4, 0.56), 0.45),
  pit(20, E(-1.5, -0.8)),
  beam(20, E(-3.3, -3.1)),
  ledge(20, [4.4, -OUT, OUT, -PART], 0.4),
  ledge(20, [3.5, -OUT, 4.4, -PART], 0.7),
  // T22
  ...partition(21, [['s', 2.3, 3.4], ['n', 0.0, 1.0]]),
  endS(21, 3.7),
  endN(21, 1.3),
  bar(21, S(1.6, 1.76), 0.5),
  beam(21, S(-0.45, -0.25)),
  pit(21, S(-3.4, -1.0)),
  ledge(21, S(-1.9, -1.4), 0.3),
  ledge(21, S(-2.9, -2.4), 0.45),
  ledge(21, [-OUT, PART, -3.4, OUT], 0.55),
  beam(21, W(1.6, 1.8)),
  bar(21, W(0.4, 0.56), 0.45),
  bar(21, W(-0.6, -0.44), 0.55),
  pit(21, W(-3.0, -2.0)),
  ledge(21, [-5.6, -2.7, -4.6, -2.3], 0.3),
  ledge(21, N(-4.4, -3.2), 0.3),
  pit(21, N(-3.2, -2.6)),
  ledge(21, N(-2.6, -1.2), 0.5),
];
/** A floor's pieces of a kind */
export const piecesOf = (floor: number, kind: PieceKind) => PIECES.filter((p) => p.floor === floor && p.kind === kind);

/* ---------- The checkpoints ---------- */

export interface Check {
  floor: number;
  /** Where crossing it counts (on the plate) */
  b: Rect;
  /** Where you're put back to, and facing (a way on the plate: x, z) */
  at: Pt;
  way: Pt;
}
/** The start (where a run begins), the checkpoints in order, the finish */
export const CHECKS: Check[] = [
  { floor: 19, b: S(2.6, 3.9), at: [3.4, 5.1], way: [-1, 0] },
  { floor: 19, b: W(2.4, 3.0), at: [-5.1, 2.9], way: [0, -1] },
  { floor: 19, b: [-3.4, -3.9, -2.3, -3.3], at: [-2.85, -3.4], way: [0, 1] },
  { floor: 20, b: S(-3.4, -2.3), at: [-2.6, 5.1], way: [1, 0] },
  { floor: 20, b: E(2.4, 3.0), at: [5.1, 2.9], way: [0, -1] },
  { floor: 20, b: [2.3, -3.9, 3.4, -3.3], at: [2.85, -3.4], way: [0, 1] },
  { floor: 21, b: S(2.0, 3.4), at: [2.2, 5.1], way: [-1, 0] },
  { floor: 21, b: W(2.4, 3.0), at: [-5.1, 2.9], way: [0, -1] },
  { floor: 21, b: N(-0.6, -0.2), at: [-0.4, -5.1], way: [1, 0] },
];
/** Where the prompt stands to start (inside the middle, by the start's way in) and where a run puts him */
export const START_SPOT: Pt = [2.9, 3.0];
export function freeStart(): { x: number; z: number; y: number; yaw: number } {
  const [x, z] = onFree(19, ...START_SPOT);
  const [tx, tz] = onFree(19, START_SPOT[0], START_SPOT[1] + 1);
  return { x, z, y: freeY(19), yaw: Math.atan2(-(tx - x), -(tz - z)) };
}
/** Checkpoint `k`'s pose: where you're put, facing its way */
export function checkPose(k: number): { x: number; z: number; y: number; yaw: number } {
  const c = CHECKS[k];
  const [x, z] = onFree(c.floor, ...c.at);
  const [tx, tz] = onFree(c.floor, c.at[0] + c.way[0], c.at[1] + c.way[1]);
  return { x, z, y: freeY(c.floor), yaw: Math.atan2(-(tx - x), -(tz - z)) };
}

/* ---------- The rules of a run ---------- */

const inRect = (b: Rect, lx: number, lz: number, m = 0) => lx >= b[0] - m && lx <= b[2] + m && lz >= b[1] - m && lz <= b[3] + m;
/** Which course floor feet `y` high are on the level of (null: none) */
export function freeFloorAt(y: number): number | null {
  for (const i of FREE_FLOORS) if (y >= freeY(i) - 0.3 && y < freeY(i) + 1.25) return i;
  return null;
}
/** Feet at x, y, z down in a pit (on the floor, not on a ledge over it) */
export function inPit(x: number, y: number, z: number): boolean {
  const i = freeFloorAt(y);
  if (i === null || y > freeY(i) + ON_FLOOR) return false;
  const [lx, lz] = toFree(i, x, z);
  return piecesOf(i, 'pit').some((p) => inRect(p.b, lx, lz)) && !piecesOf(i, 'ledge').some((p) => inRect(p.b, lx, lz));
}
/** In the course's band at all (a run ends if you leave it: a lift, the stairs down) */
export function inCourse(x: number, y: number, z: number): boolean {
  const i = freeFloorAt(y);
  if (i === null) return false;
  const [lx, lz] = toFree(i, x, z);
  return Math.abs(lx) < OUT + 0.2 && Math.abs(lz) < OUT + 0.2;
}

export interface RunState {
  phase: 'run' | 'done' | 'over';
  /** The next checkpoint to cross; the last one crossed (where a fall puts you back) */
  next: number;
  back: number;
  t: number;
  time: number;
  falls: number;
  ev: ChipEv[];
  hud: string;
}
/** Points for a finish in `time` seconds, or for the checkpoints got out of time */
export const runScore = (time: number | null, checks: number) => (time === null ? checks * 200 : Math.max(1500, Math.round(12000 - time * 100)));
export function createRun(): RunState {
  const s: RunState = { phase: 'run', next: 1, back: 0, t: 0, time: 0, falls: 0, ev: [], hud: '' };
  hud(s);
  return s;
}
function hud(s: RunState) {
  const clock = (v: number) => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
  const last = CHECKS.length - 1;
  s.hud = s.phase === 'run' ? `Check ${Math.min(s.next, last)} of ${last} · ${clock(s.t)}` : s.next > last ? `Finished · ${clock(s.time)}` : `Out of time · ${s.next - 1} checks`;
}
/**
 * The run a step on with his feet at x, y, z: a checkpoint crossed in order, the finish, a fall into the drop
 * (`'fall'`: put him back at `checkPose(s.back)`), out of time
 */
export function stepRun(s: RunState, x: number, y: number, z: number, dt: number): 'fall' | null {
  s.ev.length = 0;
  if (s.phase !== 'run') {
    if (s.phase === 'done') s.phase = 'over';
    return null;
  }
  s.t += dt;
  let out: 'fall' | null = null;
  const c = CHECKS[s.next];
  if (c && y >= freeY(c.floor) - 0.3 && y < freeY(c.floor) + 1.25) {
    const [lx, lz] = toFree(c.floor, x, z);
    if (inRect(c.b, lx, lz)) {
      s.back = s.next;
      s.next++;
      s.ev.push(s.next >= CHECKS.length ? 'score' : 'blip');
      if (s.next >= CHECKS.length) {
        s.time = s.t;
        s.phase = 'done';
      }
    }
  }
  if (s.phase === 'run' && inPit(x, y, z)) {
    s.falls++;
    s.ev.push('hit');
    out = 'fall';
  }
  if (s.phase === 'run' && s.t >= LIMIT) {
    s.phase = 'done';
    s.ev.push('lose');
  }
  hud(s);
  return out;
}
export const runOver = (s: RunState) => s.phase === 'over';
export const runPoints = (s: RunState) => (s.phase === 'run' ? (s.next - 1) * 200 : runScore(s.next >= CHECKS.length ? s.time : null, s.next - 1));

/* ---------- What complexinside.ts asks: the pieces as shapes on a floor ---------- */

/** A floor's pieces of a kind as boxes on its plate: [x0, x1, z0, z1] (complexinside.ts's turned box) and the height */
export function freeFeet(kind: PieceKind): { floor: number; b: Rect; h: number }[] {
  return PIECES.filter((p) => p.kind === kind).map((p) => ({ floor: p.floor, b: p.b, h: p.h }));
}

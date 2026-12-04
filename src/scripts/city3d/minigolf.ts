/*
 * Hologram mini golf in the Emporium's main tower, T11-13 (docs/emporium-plan.md Phase 11, the owner's calls,
 * 2026-12-03: eighteen holes, played with Knob Hill golf's swing and camera; par a hole, a scorecard, hologram
 * scenery: ramps, a loop, a spinner, a river). DOM-free (on `DOM_FREE`), tested in tests/minigolf.test.ts; the
 * putting's rules are arcade-mini.ts, the drawing minigolf3d.ts (in the inside's chunk), the prompts complexlifts.ts
 * (through gamefloors.ts `GAME_SPOTS`), the walls complexinside.ts.
 *
 * - **The holes**: six a floor (floors 10, 11 and 12, 0-based), each on its own patch of the plate round the core:
 *   two along the north side, one down the east, two along the south, one up the west (`PATCHES`), played round the
 *   floor in that order. Each patch is a hole's frame: `u` along it from its start (0) to its end (1), `v` across
 *   (−0.5 to 0.5, + to the right as you play), `L` and `W` its length and width on the plate.
 * - **A hole** (`HOLES`): its tee and cup, its par, and its pieces in the frame's units: walls (`walls`, the rails
 *   round the patch always), posts and bumpers (`posts`), ramps and plateaus (`ramps`: a height along u or v),
 *   water (`water`, with `bridges` over it dry), a loop (a gate you need the speed to get through: `loop`) and
 *   spinners (`spinners`: a bar turning round a post).
 *
 * Positions are on the main tower's plate (x, z out from its middle, turned with its floor: complexplan.ts
 * `toWorld()`).
 */
import { TOWERS, towerTurn } from './complex';
import { toWorld, towerY } from './complexplan';

type Pt = [number, number];
type Rect = [number, number, number, number];
const main = TOWERS.find((t) => t.id === 'main')!;

export const MINI_FLOORS = [10, 11, 12];
export const miniY = (i: number) => towerY(main, i);
export const miniTurn = (i: number) => towerTurn(main, i);
export const onMini = (i: number, lx: number, lz: number): Pt => toWorld(main.cx, main.cz, miniTurn(i), lx, lz);

/** A patch of the plate a hole is played on: where it starts (`o`, the middle of its start's end), the way along
 * (`ud`), its length and width; its rect on the plate */
export interface Patch {
  o: Pt;
  ud: Pt;
  L: number;
  W: number;
  rect: Rect;
}
const patch = (rect: Rect, way: 'e' | 'w' | 'n' | 's'): Patch => {
  const [x0, z0, x1, z1] = rect;
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const along = way === 'e' || way === 'w';
  const L = along ? x1 - x0 : z1 - z0;
  const W = along ? z1 - z0 : x1 - x0;
  const o: Pt = way === 'e' ? [x0, mz] : way === 'w' ? [x1, mz] : way === 'n' ? [mx, z0] : [mx, z1];
  const ud: Pt = way === 'e' ? [1, 0] : way === 'w' ? [-1, 0] : way === 'n' ? [0, 1] : [0, -1];
  return { o, ud, L, W, rect };
};
/** Round the floor: the north's two (east), the east (south), the south's two (west), the west (north) */
export const PATCHES: Patch[] = [
  patch([-6.1, 2.8, -0.45, 6.1], 'e'),
  patch([0.45, 2.8, 6.1, 6.1], 'e'),
  patch([3.75, -2.35, 6.1, 2.35], 's'),
  patch([0.45, -6.1, 6.1, -2.8], 'w'),
  patch([-6.1, -6.1, -0.45, -2.8], 'w'),
  patch([-6.1, -2.35, -3.75, 2.35], 'n'),
];
/** A hole's frame's point (u along 0 to 1, v across −0.5 to 0.5) on the plate */
export function toPlate(p: Patch, u: number, v: number): Pt {
  const [ux, uz] = p.ud;
  // (the right as you face along: (−uz, ux))
  return [p.o[0] + ux * u * p.L - uz * v * p.W, p.o[1] + uz * u * p.L + ux * v * p.W];
}

/* ---------- The holes ---------- */

export interface Ramp {
  b: Rect;
  axis: 'u' | 'v';
  /** Its height at the low end of its axis and the high (a plateau: the same) */
  h: [number, number];
}
export interface Hole {
  name: string;
  par: number;
  tee: Pt;
  cup: Pt;
  walls?: Rect[];
  /** u, v, radius (world); a bumper kicks the ball back harder */
  posts?: [number, number, number, boolean?][];
  ramps?: Ramp[];
  water?: Rect[];
  bridges?: Rect[];
  /** A loop: its gate (the ball needs `speed` along its way through it, or it rolls back) */
  loop?: { b: Rect; speed: number };
  /** A bar `arm` long (world) turning round its middle at `w` radians a second */
  spinners?: { at: Pt; arm: number; w: number }[];
}
const P = (u: number, v: number, r = 0.1, kick = false): [number, number, number, boolean] => [u, v, r, kick];
/** The eighteen: floor 10's first six, floor 11's next, floor 12's last (each on `PATCHES` in turn) */
export const HOLES: Hole[] = [
  // T11
  { name: 'Warm Up', par: 2, tee: [0.08, 0], cup: [0.88, 0], posts: [P(0.5, -0.22), P(0.5, 0.22)] },
  { name: 'The Bend', par: 3, tee: [0.1, -0.25], cup: [0.86, -0.28], walls: [[0.52, -0.5, 0.56, 0.12]], posts: [P(0.8, 0.2, 0.09)] },
  {
    name: 'Up the Ramp',
    par: 2,
    tee: [0.08, 0],
    cup: [0.85, 0],
    ramps: [
      { b: [0.35, -0.5, 0.6, 0.5], axis: 'u', h: [0, 0.12] },
      { b: [0.6, -0.5, 1, 0.5], axis: 'u', h: [0.12, 0.12] },
    ],
  },
  { name: 'The Crossing', par: 3, tee: [0.08, 0.25], cup: [0.88, -0.2], water: [[0.4, -0.5, 0.6, 0.5]], bridges: [[0.4, -0.13, 0.6, 0.13]] },
  { name: 'The Spinner', par: 3, tee: [0.08, 0], cup: [0.88, 0], spinners: [{ at: [0.5, 0], arm: 1.5, w: 1.6 }] },
  {
    name: 'The Loop',
    par: 3,
    tee: [0.1, 0],
    cup: [0.85, 0.12],
    walls: [
      [0.4, -0.5, 0.42, -0.22],
      [0.4, 0.22, 0.42, 0.5],
      [0.4, -0.24, 0.66, -0.22],
      [0.4, 0.22, 0.66, 0.24],
    ],
    loop: { b: [0.46, -0.22, 0.6, 0.22], speed: 1.25 },
  },
  // T12
  { name: 'Pinball', par: 3, tee: [0.08, 0], cup: [0.9, 0], posts: [P(0.35, -0.25, 0.12, true), P(0.35, 0.25, 0.12, true), P(0.55, 0, 0.12, true), P(0.75, -0.22, 0.12, true), P(0.75, 0.24, 0.12, true)] },
  {
    name: 'The Valley',
    par: 3,
    tee: [0.08, -0.2],
    cup: [0.85, 0.2],
    ramps: [
      { b: [0.3, -0.5, 0.5, 0.5], axis: 'u', h: [0.1, 0] },
      { b: [0.5, -0.5, 0.7, 0.5], axis: 'u', h: [0, 0.1] },
      { b: [0.7, -0.5, 1, 0.5], axis: 'u', h: [0.1, 0.1] },
      { b: [0, -0.5, 0.3, 0.5], axis: 'u', h: [0.1, 0.1] },
    ],
  },
  {
    name: 'Zig Zag',
    par: 4,
    tee: [0.08, -0.28],
    cup: [0.9, 0.28],
    walls: [
      [0.34, -0.5, 0.37, 0.2],
      [0.64, -0.2, 0.67, 0.5],
    ],
  },
  {
    name: 'The Island',
    par: 3,
    tee: [0.08, 0],
    cup: [0.83, 0],
    water: [
      [0.55, -0.5, 0.63, 0.5],
      [0.63, -0.5, 1, -0.28],
      [0.63, 0.28, 1, 0.5],
    ],
    bridges: [[0.55, -0.1, 0.63, 0.1]],
  },
  {
    name: 'Twin Spinners',
    par: 3,
    tee: [0.08, 0],
    cup: [0.9, 0],
    spinners: [
      { at: [0.38, 0], arm: 1.2, w: 1.4 },
      { at: [0.68, 0], arm: 1.2, w: -1.8 },
    ],
  },
  { name: 'The Tilt', par: 2, tee: [0.1, 0.3], cup: [0.88, 0.05], ramps: [{ b: [0, -0.5, 1, 0.5], axis: 'v', h: [0, 0.08] }] },
  // T13
  { name: 'Riverside', par: 3, tee: [0.08, 0.25], cup: [0.9, 0.2], water: [[0.25, -0.5, 0.78, -0.12]], posts: [P(0.5, 0.25, 0.1)] },
  {
    name: 'High Loop',
    par: 3,
    tee: [0.08, 0],
    cup: [0.88, 0],
    ramps: [
      { b: [0.2, -0.5, 0.4, 0.5], axis: 'u', h: [0, 0.1] },
      { b: [0.4, -0.5, 1, 0.5], axis: 'u', h: [0.1, 0.1] },
    ],
    walls: [
      [0.5, -0.5, 0.52, -0.2],
      [0.5, 0.2, 0.52, 0.5],
      [0.5, -0.22, 0.72, -0.2],
      [0.5, 0.2, 0.72, 0.22],
    ],
    loop: { b: [0.55, -0.2, 0.68, 0.2], speed: 1.15 },
  },
  {
    name: 'Double Bend',
    par: 4,
    tee: [0.08, -0.25],
    cup: [0.88, 0.25],
    walls: [
      [0.3, -0.5, 0.33, 0.24],
      [0.6, -0.24, 0.63, 0.5],
    ],
    posts: [P(0.82, -0.1, 0.08)],
  },
  {
    name: 'Two Bridges',
    par: 3,
    tee: [0.08, 0],
    cup: [0.88, 0],
    water: [[0.3, -0.5, 0.7, 0.5]],
    bridges: [
      [0.3, -0.36, 0.7, -0.1],
      [0.3, 0.1, 0.7, 0.36],
    ],
  },
  {
    name: 'The Gate',
    par: 3,
    tee: [0.08, 0],
    cup: [0.88, 0],
    walls: [
      [0.49, -0.5, 0.51, -0.3],
      [0.49, 0.3, 0.51, 0.5],
    ],
    spinners: [{ at: [0.5, 0], arm: 1.1, w: 2.2 }],
  },
  {
    name: 'The Finale',
    par: 3,
    tee: [0.08, 0],
    cup: [0.86, 0.1],
    ramps: [
      { b: [0.22, -0.5, 0.42, 0.5], axis: 'u', h: [0, 0.12] },
      { b: [0.42, -0.5, 1, 0.5], axis: 'u', h: [0.12, 0.12] },
    ],
    walls: [
      [0.52, -0.5, 0.54, -0.22],
      [0.52, 0.22, 0.54, 0.5],
      [0.52, -0.24, 0.72, -0.22],
      [0.52, 0.22, 0.72, 0.24],
    ],
    loop: { b: [0.56, -0.22, 0.7, 0.22], speed: 1.15 },
    posts: [P(0.8, -0.2, 0.08, true)],
  },
];
export const PAR = HOLES.reduce((p, h) => p + h.par, 0);
/** Hole `k`'s floor and patch */
export const holeFloor = (k: number) => MINI_FLOORS[Math.floor(k / 6)];
export const holePatch = (k: number) => PATCHES[k % 6];

/** What stands on each floor (on the plate, `[x0, z0, x1, z1]`), for the walls: each hole's patch */
export function miniFeet(): { floor: number; b: Rect }[] {
  return MINI_FLOORS.flatMap((floor) => PATCHES.map((p) => ({ floor, b: p.rect })));
}

/** Where you start a round on floor `i` (its first hole's): beside the tee, outside the rail, facing along */
export function miniStand(i: number): { x: number; z: number; y: number; yaw: number } {
  const p = PATCHES[0];
  // (by the first patch's inner side, the core's, a way along it, clear of the west patch's corner, facing down it)
  const [lx, lz] = [p.rect[0] + 3.6, p.rect[1] - 0.35];
  const [x, z] = onMini(i, lx, lz);
  const [tx, tz] = onMini(i, lx + 1, lz);
  return { x, z, y: miniY(i), yaw: Math.atan2(-(tx - x), -(tz - z)) };
}

/* ---------- The camera (golf's: behind the ball down the aim) ---------- */

type V3 = { x: number; y: number; z: number };
/** A point on hole `k` in the rules' units (x along, z across: arcade-mini.ts's) at height `h` over its floor */
export function holePoint(k: number, x: number, z: number, h: number): V3 {
  const p = holePatch(k);
  const [lx, lz] = toPlate(p, x / p.L, z / p.W);
  const [wx, wz] = onMini(holeFloor(k), lx, lz);
  return { x: wx, y: miniY(holeFloor(k)) + h, z: wz };
}
/** The plate's way for an aim on hole `k` (radians off its way, + to the right) */
const plateDir = (p: Patch, a: number): Pt => {
  const [ux, uz] = p.ud;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [ux * c - uz * s, uz * c + ux * s];
};
/** Keep a plate point inside the plate and off the core (the camera's eye) */
function keepIn(lx: number, lz: number): Pt {
  const E = 6.05;
  let [x, z] = [Math.max(-E, Math.min(E, lx)), Math.max(-E, Math.min(E, lz))];
  const r = Math.hypot(x, z);
  if (r < 2.1) [x, z] = r < 1e-6 ? [2.1, 0] : [(x / r) * 2.1, (z / r) * 2.1];
  return [x, z];
}
/** Golf's camera on a hole: behind the ball down the aim, over the rails (`ball` in the rules' units) */
export function miniView(k: number, ball: { x: number; z: number }, aim: number, rolling = false): { eye: V3; at: V3 } {
  const p = holePatch(k);
  const i = holeFloor(k);
  const [lx, lz] = toPlate(p, ball.x / p.L, ball.z / p.W);
  const [dx, dz] = plateDir(p, aim);
  // (lining up: low behind it, the ball well above the strip along the bottom; rolling: further back and up)
  const back = rolling ? 1.5 : 1.0;
  const [ex, ez] = keepIn(lx - dx * back, lz - dz * back);
  // (kept in by the glass or the core: lower and looking nearer as it comes in, the ball where it was in the view)
  const near = Math.min(1, Math.hypot(ex - lx, ez - lz) / back);
  const ahead = Math.max(0.15, (rolling ? 0.4 : 0.5) * near);
  const [ax, az] = [lx + dx * ahead, lz + dz * ahead];
  const [wx, wz] = onMini(i, ex, ez);
  const [tx, tz] = onMini(i, ax, az);
  const y = miniY(i);
  const h = Math.max(0.35, (rolling ? 1.15 : 0.75) * near);
  return { eye: { x: wx, y: y + h, z: wz }, at: { x: tx, y: y + 0.05, z: tz } };
}

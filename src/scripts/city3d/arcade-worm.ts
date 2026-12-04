/*
 * Neon Worm, a retro cabinet in the west tower's museum (arcade.ts `RETRO_GAMES`, id `worm`, its mark 300): a glowing
 * worm on a grid of 20 by 18 cells, on a field of 146 by 132 pixels. DOM-free (on `DOM_FREE`), its randomness the
 * seed's only (`arcadeRng`, kept on the state), drawn by arcade-worm-view.ts, run by arcade-ui.ts, tested in
 * tests/arcade-worm.test.ts.
 *
 * - **The worm** moves a cell a tick (`interval()`), starting `START_LEN` long in the middle heading right. An arrow's
 *   press turns it at the next tick (two can wait their turn, `QUEUE`); never straight back into itself.
 * - **One pellet** at a time (`PELLET_POINTS`): eaten, the worm grows (`GROW`) and the next appears on a free cell.
 *   Every `PER_LEVEL` pellets it goes a notch faster.
 * - **A bonus** (`BONUS_POINTS`) turns up every few pellets and blinks out after `BONUS_T` seconds.
 * - **Blocks**: as it grows, a few seeded wall blocks rise inside the arena (`BLOCK_AT`), never near its head and
 *   never cutting the arena in two.
 * - **One life**: into the wall, a block or itself, it's over (a flash first, `DEAD_T`). The score only goes up.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';

/** The grid, its cells' size in pixels, and the wall round it */
export const COLS = 20;
export const ROWS = 18;
export const CELL = 7;
export const BORDER = 3;
export const W = COLS * CELL + BORDER * 2;
export const H = ROWS * CELL + BORDER * 2;

export const START_LEN = 4;
/** Cells the worm grows by a pellet, and by a bonus */
export const GROW = 2;
export const BONUS_GROW = 1;
export const PELLET_POINTS = 10;
export const BONUS_POINTS = 50;
/** Pellets to a notch faster; the seconds a move takes at notch `n` */
export const PER_LEVEL = 5;
export const interval = (n: number) => Math.max(0.065, 0.15 * Math.pow(0.88, n));
/** How long a bonus stays (it blinks out over its last seconds), and how many pellets between them (seeded in range) */
export const BONUS_T = 5;
export const BONUS_EVERY: [number, number] = [3, 6];
/** The pellets eaten at which a block rises, and the blocks' shapes (cells from a corner) */
export const BLOCK_AT = [6, 12, 18, 25, 32, 40];
export const SHAPES: [number, number][][] = [
  [[0, 0], [1, 0]],
  [[0, 0], [0, 1]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [0, 1]],
];
/** Turns that can wait for a tick */
export const QUEUE = 2;
/** The flash before it's over, seconds */
export const DEAD_T = 0.8;

/** Directions: up, right, down, left */
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
const KEYS = ['up', 'right', 'down', 'left'] as const;

export const cell = (x: number, y: number) => y * COLS + x;

export interface State {
  /** The run's only randomness (arcade.ts `arcadeRng()`) */
  rng: () => number;
  /** Seconds since the start, and towards the next move */
  t: number;
  acc: number;
  /** The worm's cells, head first (`y * COLS + x`) */
  body: number[];
  /** Which way it's going (the last move's), and the turns waiting */
  dir: number;
  queue: number[];
  /** The arrows held at the last step (their presses) */
  prev: boolean[];
  /** Cells still to grow */
  grow: number;
  /** Moves made */
  moves: number;
  pellet: number;
  /** The bonus's cell (−1 none) and its seconds left; pellets to the next */
  bonus: number;
  bonusT: number;
  toBonus: number;
  /** The blocks' cells */
  blocks: number[];
  eaten: number;
  points: number;
  dead: boolean;
  deadT: number;
  /** What happened this step (the chip sounds) */
  ev: ChipEv[];
  /** The frame's line: its length */
  hud: string;
}

/** The notch it's at */
export const level = (s: State) => Math.floor(s.eaten / PER_LEVEL);

const free = (s: State, c: number) => !s.body.includes(c) && !s.blocks.includes(c) && c !== s.pellet && c !== s.bonus;

/** A free cell picked by the seed (−1 none) */
function freeCell(s: State): number {
  const cells: number[] = [];
  for (let c = 0; c < COLS * ROWS; c++) if (free(s, c)) cells.push(c);
  return cells.length ? cells[Math.floor(s.rng() * cells.length) % cells.length] : -1;
}

/** Whether every cell not a block can still be reached from every other (the worm's own cells counted open) */
export function connected(blocks: readonly number[]): boolean {
  const solid = new Set(blocks);
  const start = [...Array(COLS * ROWS).keys()].find((c) => !solid.has(c));
  if (start === undefined) return false;
  const seen = new Set([start]);
  const q = [start];
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    const x = c % COLS;
    const y = (c - x) / COLS;
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d];
      const ny = y + DY[d];
      const n = cell(nx, ny);
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || solid.has(n) || seen.has(n)) continue;
      seen.add(n);
      q.push(n);
    }
  }
  return seen.size === COLS * ROWS - solid.size;
}

/** A block rises: a seeded shape on free cells, clear of the head and the way it's going, the arena still whole */
function raiseBlock(s: State) {
  const hx = s.body[0] % COLS;
  const hy = (s.body[0] - hx) / COLS;
  for (let tries = 0; tries < 40; tries++) {
    const shape = SHAPES[Math.floor(s.rng() * SHAPES.length) % SHAPES.length];
    const x0 = 1 + Math.floor(s.rng() * (COLS - 4));
    const y0 = 1 + Math.floor(s.rng() * (ROWS - 4));
    const cells = shape.map(([dx, dy]) => cell(x0 + dx, y0 + dy));
    const near = shape.some(([dx, dy]) => {
      const x = x0 + dx;
      const y = y0 + dy;
      if (Math.max(Math.abs(x - hx), Math.abs(y - hy)) <= 3) return true;
      // (nor in the next few cells ahead of it)
      for (let k = 1; k <= 6; k++) if (x === hx + DX[s.dir] * k && y === hy + DY[s.dir] * k) return true;
      return false;
    });
    if (near || !cells.every((c) => free(s, c)) || !connected([...s.blocks, ...cells])) continue;
    s.blocks.push(...cells);
    s.ev.push('hit');
    return;
  }
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create(seed: number): State {
    const y = Math.floor(ROWS / 2);
    const x = Math.floor(COLS / 2);
    const s: State = {
      rng: arcadeRng(seed),
      t: 0,
      acc: 0,
      body: Array.from({ length: START_LEN }, (_, k) => cell(x - k, y)),
      dir: 1,
      queue: [],
      prev: [false, false, false, false],
      grow: 0,
      moves: 0,
      pellet: -1,
      bonus: -1,
      bonusT: 0,
      toBonus: 0,
      blocks: [],
      eaten: 0,
      points: 0,
      dead: false,
      deadT: 0,
      ev: [],
      hud: `Length ${START_LEN}`,
    };
    s.toBonus = BONUS_EVERY[0] + Math.floor(s.rng() * (BONUS_EVERY[1] - BONUS_EVERY[0] + 1));
    s.pellet = freeCell(s);
    return s;
  },
  step(s: State, input: ArcadeInput, dt: number) {
    s.ev = [];
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.05);
    s.t += dt;
    if (s.dead) {
      s.deadT += dt;
      return;
    }
    // A press: a turn for the next tick (not straight back, nor the way it's already going)
    const held = KEYS.map((k) => input[k]);
    for (let d = 0; d < 4; d++) {
      if (!held[d] || s.prev[d]) continue;
      const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
      if (d === last || d === (last + 2) % 4) continue;
      if (s.queue.length < QUEUE) s.queue.push(d);
    }
    s.prev = held;
    // The bonus blinks out
    if (s.bonus >= 0 && (s.bonusT -= dt) <= 0) s.bonus = -1;
    s.acc += dt;
    const iv = interval(level(s));
    while (s.acc >= iv && !s.dead) {
      s.acc -= iv;
      if (s.queue.length) s.dir = s.queue.shift()!;
      const hx = (s.body[0] % COLS) + DX[s.dir];
      const hy = Math.floor(s.body[0] / COLS) + DY[s.dir];
      const head = cell(hx, hy);
      // Into the wall, a block or itself (its tail's cell is free as it moves on, unless it's growing)
      const tailGoes = s.grow === 0;
      const hitsSelf = s.body.some((c, k) => c === head && !(tailGoes && k === s.body.length - 1));
      if (hx < 0 || hy < 0 || hx >= COLS || hy >= ROWS || s.blocks.includes(head) || hitsSelf) {
        s.dead = true;
        s.ev.push('lose');
        break;
      }
      s.body.unshift(head);
      if (s.grow > 0) s.grow--;
      else s.body.pop();
      s.moves++;
      if (head === s.pellet) {
        s.eaten++;
        s.points += PELLET_POINTS;
        s.grow += GROW;
        s.ev.push('blip');
        if (BLOCK_AT.includes(s.eaten)) raiseBlock(s);
        s.pellet = freeCell(s);
        if (--s.toBonus <= 0) {
          s.toBonus = BONUS_EVERY[0] + Math.floor(s.rng() * (BONUS_EVERY[1] - BONUS_EVERY[0] + 1));
          if (s.bonus < 0) {
            s.bonus = freeCell(s);
            s.bonusT = BONUS_T;
            if (s.bonus >= 0) s.ev.push('power');
          }
        }
      } else if (head === s.bonus) {
        s.points += BONUS_POINTS;
        s.grow += BONUS_GROW;
        s.bonus = -1;
        s.ev.push('score');
      }
      s.hud = `Length ${s.body.length}`;
    }
  },
  score: (s) => s.points,
  over: (s) => s.dead && s.deadT >= DEAD_T,
};

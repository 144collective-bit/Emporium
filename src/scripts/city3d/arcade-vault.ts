/*
 * Vault Run, a retro cabinet in the west tower's museum (arcade.ts `RETRO_GAMES`, id `vault`, its mark 2000): a
 * top-down tile game on a field of 152 by 128 pixels. DOM-free (on `DOM_FREE`), its randomness the seed's only
 * (`arcadeRng`, kept on the state), drawn by arcade-vault-view.ts, run by arcade-ui.ts, tested in
 * tests/arcade-vault.test.ts.
 *
 * - **The vault** (`layVault()`): a 3 by 3 block of room slots, each given one of a few hand-made rooms
 *   (`ROOMS`: halls, a strongroom round a safe, deposit rows, a cross of passages), flipped by the seed. Each slot
 *   joins its neighbours by a corridor through the walls between (a seeded tree of them, so every room's reachable,
 *   and a couple more for loops). The courier comes in at the vault's door in the bottom wall.
 * - **Coins** lie on every floor tile but the door (`COIN_POINTS` each). All taken: the vault's cleared
 *   (`VAULT_BONUS`), and the next is laid with more patrol bots, faster (`botsFor()`, `botSpeed()`).
 * - **The courier** goes tile to tile, smoothly between: a held arrow keeps going, a press while moving is a turn
 *   queued for the first tile it fits, a press back the way it came turns at once. It never chases or is chased.
 * - **Patrol bots** each keep to a fixed route (`Bot`): up and down a straight run, turning where it ends, or round a
 *   room's loop. Their routes are marked on the floor; none comes near the door. A touch costs one of three lives
 *   (`LIVES`): the courier's back at the door, the bots at their starts.
 * - **The score** (coins and bonuses) only ever goes up.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';

/** A tile's size in pixels, and the vault's size in tiles: 3 slots of 5 by 4 tiles each way, a wall between and round */
export const TILE = 8;
export const COLS = 19;
export const ROWS = 16;
export const W = COLS * TILE;
export const H = ROWS * TILE;
/** A room slot's size and where slot (i, j) starts (its walls' gaps between, the corridors' runs) */
export const SLOT_W = 5;
export const SLOT_H = 4;
export const slotX = (i: number) => 1 + 6 * i;
export const slotY = (j: number) => 1 + 5 * j;

/** What a tile is */
export const WALL = 0;
export const ROOM = 1;
export const HALL = 2;
export const DOOR = 3;
/** A fixture inside a room: a safe, a deposit stack, a pillar (as solid as a wall, drawn as furniture) */
export const FIXTURE = 4;
export const walkable = (k: number) => k === ROOM || k === HALL || k === DOOR;

/** The hand-made rooms, a slot's size: `.` floor, `#` a fixture, ` ` solid (the wall round it) */
export const ROOMS: string[][] = [
  // A hall
  ['.....', '.....', '.....', '.....'],
  // A strongroom round its safe
  ['.....', '.###.', '.###.', '.....'],
  // Pillars
  ['.....', '.#.#.', '.....', '.....'],
  // A small office
  [' ... ', ' ... ', ' ... ', '     '],
  // A long counter room
  ['.....', '.....', '     ', '     '],
  // An L of two rooms
  ['...  ', '...  ', '.....', '.....'],
  // A cross of passages
  ['  .  ', '  .  ', '.....', '  .  '],
  // Deposit rows
  ['.#.#.', '.....', '.....', '.#.#.'],
  // A corner office
  ['...  ', '...  ', '...  ', '     '],
];
/** The rooms the door's slot may have (floor along its bottom, room to come in) */
const DOOR_ROOMS = [0, 1, 2, 5];

export const LIVES = 3;
/** Points: a coin, a vault cleared */
export const COIN_POINTS = 10;
export const VAULT_BONUS = 500;
/** The courier's speed, tiles a second */
export const SPEED = 5;
/** The bots: how many in vault `n` (from 1), and their speed (tiles a second) */
export const botsFor = (n: number) => Math.min(8, 2 + n);
export const botSpeed = (n: number) => Math.min(4.4, 2.3 + 0.6 * (n - 1));
/** How near (in tiles, across and down) a bot has to be to catch the courier */
export const CATCH = 0.7;
/** No bot's route comes within this many tiles (steps) of the door */
export const DOOR_CLEAR = 4;
/** The pauses after a catch and after a vault's cleared, seconds */
export const CAUGHT_T = 1.2;
export const CLEAR_T = 1.5;

/** Directions: up, right, down, left */
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
const KEYS = ['up', 'right', 'down', 'left'] as const;

export interface Bot {
  /** Its route, tile indices (`y * COLS + x`) in order */
  route: number[];
  /** Round and round (a room's loop), or up and back (a straight run) */
  loop: boolean;
  /** How far along it is, in tiles, and where it starts */
  p: number;
  p0: number;
  /** Its speed, tiles a second */
  speed: number;
}

export interface State {
  /** The run's only randomness (arcade.ts `arcadeRng()`) */
  rng: () => number;
  /** Seconds since the start */
  t: number;
  /** Which vault, from 1 */
  vault: number;
  /** The tiles (`WALL`, `ROOM`, `HALL`, `DOOR`, `FIXTURE`), `y * COLS + x` */
  map: number[];
  /** Whether each tile has a coin (1) */
  coins: number[];
  left: number;
  /** The door's tile */
  doorX: number;
  doorY: number;
  bots: Bot[];
  /** The courier: where it is (tiles, its centre), the tile it's on or heading to, its direction (−1 still) */
  x: number;
  y: number;
  tx: number;
  ty: number;
  dir: number;
  /** A turn pressed and waiting for a tile it fits (−1 none) */
  queued: number;
  /** The arrows held at the last step (their presses) */
  prev: boolean[];
  /** Which way it last faced (the sprite's) */
  face: number;
  lives: number;
  points: number;
  /** Playing, caught (the pause before the restart, or the end) or cleared (the pause before the next vault) */
  phase: 'play' | 'caught' | 'clear';
  /** Seconds in the pause */
  pauseT: number;
  done: boolean;
  /** What happened this step (the chip sounds) */
  ev: ChipEv[];
  /** The frame's line: which vault */
  hud: string;
}

export const idx = (x: number, y: number) => y * COLS + x;
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const tileAt = (s: { map: number[] }, x: number, y: number) => (inside(x, y) ? s.map[idx(x, y)] : WALL);

/** A room laid in slot (i, j): its template's rows flipped by the seed */
function roomRows(rng: () => number, kind: number): string[] {
  let rows = ROOMS[kind].slice();
  if (rng() < 0.5) rows = rows.map((r) => r.split('').reverse().join(''));
  if (rng() < 0.5) rows = rows.reverse();
  return rows;
}

/**
 * A slot's way out on a side (0 up, 1 right, 2 down, 3 left): its floor tile furthest that way along a line with only
 * solid beyond it (never through a fixture), picked by the seed. In the vault's tiles
 */
function exitOf(rows: string[], i: number, j: number, side: number, rng: () => number): [number, number] {
  const opts: [number, number][] = [];
  const horiz = side === 1 || side === 3;
  const n = horiz ? SLOT_H : SLOT_W;
  for (let k = 0; k < n; k++) {
    const line = horiz ? rows[k].split('') : rows.map((r) => r[k]);
    const ord = side === 1 || side === 2 ? [...line.keys()].reverse() : [...line.keys()];
    const at = ord.find((m) => line[m] === '.');
    if (at === undefined) continue;
    const beyond = side === 1 || side === 2 ? line.slice(at + 1) : line.slice(0, at);
    if (beyond.some((c) => c !== ' ')) continue;
    opts.push(horiz ? [at, k] : [k, at]);
  }
  const [lx, ly] = opts[Math.floor(rng() * opts.length) % opts.length];
  return [slotX(i) + lx, slotY(j) + ly];
}

/** Carve a run of tiles as corridor (what's floor already stays) */
function carve(map: number[], x0: number, y0: number, x1: number, y1: number) {
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) if (map[idx(x, y)] === WALL) map[idx(x, y)] = HALL;
}

/** The tiles reachable on foot from a tile */
export function reach(map: number[], x: number, y: number): Set<number> {
  const seen = new Set([idx(x, y)]);
  const q = [idx(x, y)];
  while (q.length) {
    const c = q.pop()!;
    const cx = c % COLS;
    const cy = (c - cx) / COLS;
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      if (!inside(nx, ny) || !walkable(map[idx(nx, ny)]) || seen.has(idx(nx, ny))) continue;
      seen.add(idx(nx, ny));
      q.push(idx(nx, ny));
    }
  }
  return seen;
}

/** A bot's place along its route after `p` tiles, in tiles (its centre) */
function along(b: Bot, p: number): { x: number; y: number } {
  const L = b.route.length;
  let a: number;
  let f: number;
  let c: number;
  if (b.loop) {
    const q = ((p % L) + L) % L;
    a = Math.floor(q);
    f = q - a;
    c = (a + 1) % L;
  } else {
    const span = 2 * (L - 1);
    const q = ((p % span) + span) % span;
    if (q <= L - 1) (a = Math.floor(q)), (f = q - a), (c = Math.min(L - 1, a + 1));
    else (a = Math.ceil(span - q)), (f = a - (span - q)), (c = Math.max(0, a - 1));
  }
  const ax = b.route[a] % COLS;
  const ay = (b.route[a] - ax) / COLS;
  const cx = b.route[c] % COLS;
  const cy = (b.route[c] - cx) / COLS;
  return { x: ax + (cx - ax) * f, y: ay + (cy - ay) * f };
}
/** Where a bot is now, or `ahead` seconds on (it never strays from its route, so this is exact) */
export const botAt = (b: Bot, ahead = 0) => along(b, b.p + b.speed * ahead);

/** The routes a vault offers its bots: its rooms' loops and its straight runs, none near the door */
export function routesOf(map: number[], loops: number[][], doorX: number, doorY: number): { route: number[]; loop: boolean }[] {
  const far = (t: number) => Math.abs((t % COLS) - doorX) + Math.abs(Math.floor(t / COLS) - doorY) > DOOR_CLEAR;
  const out: { route: number[]; loop: boolean }[] = loops.filter((r) => r.every(far)).map((route) => ({ route, loop: true }));
  const floor = (x: number, y: number) => inside(x, y) && walkable(map[idx(x, y)]);
  // Straight runs: as long as they go, at least 4 tiles, mostly corridor, a way off at each end (never a dead end)
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (!floor(x, y) || floor(x - dx, y - dy)) continue;
        const run: number[] = [];
        for (let k = 0; floor(x + dx * k, y + dy * k); k++) run.push(idx(x + dx * k, y + dy * k));
        if (run.length < 4 || !run.every(far)) continue;
        if (run.filter((t) => map[t] === HALL).length * 2 < run.length) continue;
        const offEnd = (t: number) => {
          const tx = t % COLS;
          const ty = (t - tx) / COLS;
          return [0, 1, 2, 3].some((d) => !(DX[d] === dx && DY[d] === dy) && !(DX[d] === -dx && DY[d] === -dy) && floor(tx + DX[d], ty + DY[d]));
        };
        if (!offEnd(run[0]) || !offEnd(run[run.length - 1])) continue;
        out.push({ route: run, loop: false });
      }
  }
  return out;
}

/** Lay vault `n`: its rooms, its corridors, its door, its coins and its bots */
export function layVault(s: State, n: number) {
  const rng = s.rng;
  const map = Array<number>(COLS * ROWS).fill(WALL);
  const rows: string[][] = [];
  const loops: number[][] = [];
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const door = i === 1 && j === 2;
      const pool = door ? DOOR_ROOMS : ROOMS.map((_, k) => k);
      const kind = pool[Math.floor(rng() * pool.length) % pool.length];
      let r = roomRows(rng, kind);
      // The door's room keeps its floor along the bottom (no flip that puts the wall there)
      if (door && r[SLOT_H - 1].trim() === '') r = r.reverse();
      rows.push(r);
      for (let y = 0; y < SLOT_H; y++)
        for (let x = 0; x < SLOT_W; x++) {
          const ch = r[y][x];
          if (ch !== ' ') map[idx(slotX(i) + x, slotY(j) + y)] = ch === '.' ? ROOM : FIXTURE;
        }
      // A loop round the room, where its edge is all floor and it's at least 3 by 3
      const xs = [...Array(SLOT_W).keys()].filter((x) => r.some((l) => l[x] !== ' '));
      const ys = [...Array(SLOT_H).keys()].filter((y) => r[y].trim() !== '');
      const [x0, x1, y0, y1] = [xs[0], xs[xs.length - 1], ys[0], ys[ys.length - 1]];
      if (x1 - x0 >= 2 && y1 - y0 >= 2) {
        const ring: number[] = [];
        for (let x = x0; x < x1; x++) ring.push(idx(slotX(i) + x, slotY(j) + y0));
        for (let y = y0; y < y1; y++) ring.push(idx(slotX(i) + x1, slotY(j) + y));
        for (let x = x1; x > x0; x--) ring.push(idx(slotX(i) + x, slotY(j) + y1));
        for (let y = y1; y > y0; y--) ring.push(idx(slotX(i) + x0, slotY(j) + y));
        if (ring.every((t) => map[t] === ROOM)) loops.push(ring);
      }
    }
  // The corridors: a seeded tree joining every slot, and a couple more for loops round
  const edges: [number, number][] = [];
  for (let k = 0; k < 9; k++) {
    if (k % 3 < 2) edges.push([k, k + 1]);
    if (k < 6) edges.push([k, k + 3]);
  }
  for (let k = edges.length - 1; k > 0; k--) {
    const m = Math.floor(rng() * (k + 1)) % (k + 1);
    [edges[k], edges[m]] = [edges[m], edges[k]];
  }
  const root = [...Array(9).keys()];
  const find = (a: number): number => (root[a] === a ? a : (root[a] = find(root[a])));
  const extra = 2 + Math.floor(rng() * 2);
  let added = 0;
  for (const [a, b] of edges) {
    const joined = find(a) === find(b);
    if (joined && added >= extra) continue;
    if (joined) added++;
    root[find(a)] = find(b);
    const [ai, aj, bi, bj] = [a % 3, Math.floor(a / 3), b % 3, Math.floor(b / 3)];
    if (bi > ai) {
      // Side by side: out of a's right, along the gap's column, into b's left
      const [ax, ay] = exitOf(rows[a], ai, aj, 1, rng);
      const [bx, by] = exitOf(rows[b], bi, bj, 3, rng);
      const g = slotX(ai) + SLOT_W;
      carve(map, ax, ay, g, ay);
      carve(map, g, ay, g, by);
      carve(map, g, by, bx, by);
    } else {
      const [ax, ay] = exitOf(rows[a], ai, aj, 2, rng);
      const [bx, by] = exitOf(rows[b], bi, bj, 0, rng);
      const g = slotY(aj) + SLOT_H;
      carve(map, ax, ay, ax, g);
      carve(map, ax, g, bx, g);
      carve(map, bx, g, bx, by);
    }
  }
  // The door: in the bottom wall, below the bottom middle room
  const [dx, dy] = exitOf(rows[7], 1, 2, 2, rng);
  carve(map, dx, dy, dx, ROWS - 1);
  map[idx(dx, ROWS - 1)] = DOOR;
  s.map = map;
  s.doorX = dx;
  s.doorY = ROWS - 1;
  s.coins = map.map((k) => (k === ROOM || k === HALL ? 1 : 0));
  s.left = s.coins.reduce((a, b) => a + b, 0);
  // The bots: their routes picked by the seed, apart where it can, more and faster each vault
  const routes = routesOf(map, loops, dx, ROWS - 1);
  for (let k = routes.length - 1; k > 0; k--) {
    const m = Math.floor(rng() * (k + 1)) % (k + 1);
    [routes[k], routes[m]] = [routes[m], routes[k]];
  }
  const want = botsFor(n);
  const used = new Set<number>();
  const picked: { route: number[]; loop: boolean }[] = [];
  for (const r of routes) if (picked.length < want && r.route.every((t) => !used.has(t))) picked.push(r), r.route.forEach((t) => used.add(t));
  // Not enough apart: a second bot on the longest routes (the loops first), part way along from the first
  const longest = picked.slice().sort((p, q) => Number(q.loop) - Number(p.loop) || q.route.length - p.route.length);
  for (let k = 0; picked.length < want && k < longest.length * 3; k++) picked.push(longest[k % longest.length]);
  const speed = botSpeed(n);
  s.bots = [];
  picked.forEach((r, k) => {
    const len = r.loop ? r.route.length : 2 * (r.route.length - 1);
    // (more than one on a route: spread evenly along it from the first)
    const first = picked.indexOf(r);
    const m = picked.slice(0, k).filter((o) => o === r).length;
    const all = picked.filter((o) => o === r).length;
    const p0 = first === k ? Math.floor(rng() * len) % len : (s.bots[first].p0 + (len * m) / all) % len;
    s.bots.push({ route: r.route, loop: r.loop, p: p0, p0, speed });
  });
  s.vault = n;
  s.hud = `Vault ${n}`;
  home(s);
}

/** The courier back at the door, still; the bots at their starts */
function home(s: State) {
  s.x = s.tx = s.doorX;
  s.y = s.ty = s.doorY;
  s.dir = -1;
  s.queued = -1;
  s.face = 0;
  for (const b of s.bots) b.p = b.p0;
}

const open = (s: State, x: number, y: number, d: number) => walkable(tileAt(s, x + DX[d], y + DY[d]));

/** At a tile's centre: the coin, then which way next (−1 stop) */
function arrive(s: State, held: boolean[]): number {
  const t = idx(s.tx, s.ty);
  if (s.coins[t]) {
    s.coins[t] = 0;
    s.left--;
    s.points += COIN_POINTS;
    s.ev.push('blip');
  }
  if (s.queued >= 0 && open(s, s.tx, s.ty, s.queued)) {
    const d = s.queued;
    s.queued = -1;
    return d;
  }
  if (s.dir >= 0 && held[s.dir] && open(s, s.tx, s.ty, s.dir)) return s.dir;
  for (let d = 0; d < 4; d++) if (held[d] && open(s, s.tx, s.ty, d)) return d;
  return -1;
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create(seed: number): State {
    const s: State = {
      rng: arcadeRng(seed),
      t: 0,
      vault: 1,
      map: [],
      coins: [],
      left: 0,
      doorX: 0,
      doorY: 0,
      bots: [],
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      dir: -1,
      queued: -1,
      prev: [false, false, false, false],
      face: 0,
      lives: LIVES,
      points: 0,
      phase: 'play',
      pauseT: 0,
      done: false,
      ev: [],
      hud: '',
    };
    layVault(s, 1);
    return s;
  },
  step(s: State, input: ArcadeInput, dt: number) {
    s.ev = [];
    if (!(dt > 0) || s.done) return;
    dt = Math.min(dt, 0.05);
    s.t += dt;
    const held = KEYS.map((k) => input[k]);
    // A press: the turn to take (back the way it came, at once; any other, at the first tile it fits)
    for (let d = 0; d < 4; d++) if (held[d] && !s.prev[d]) s.queued = d;
    const pressedInto = s.queued >= 0 && s.dir < 0 && !open(s, s.tx, s.ty, s.queued);
    s.prev = held;
    if (s.phase !== 'play') {
      s.queued = -1;
      s.pauseT += dt;
      if (s.phase === 'caught' && s.pauseT >= CAUGHT_T) {
        if (s.lives <= 0) s.done = true;
        else (s.phase = 'play'), home(s);
      } else if (s.phase === 'clear' && s.pauseT >= CLEAR_T) {
        s.phase = 'play';
        layVault(s, s.vault + 1);
      }
      return;
    }
    // The courier
    if (pressedInto) s.ev.push('hit'), (s.queued = -1);
    if (s.dir >= 0 && s.queued === (s.dir + 2) % 4) {
      s.tx -= DX[s.dir];
      s.ty -= DY[s.dir];
      s.dir = s.face = s.queued;
      s.queued = -1;
    }
    let go = SPEED * dt;
    if (s.dir < 0) {
      const d = arrive(s, held);
      if (d >= 0) (s.dir = s.face = d), (s.tx += DX[d]), (s.ty += DY[d]);
    }
    while (s.dir >= 0 && go > 0) {
      const rem = Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y);
      if (go < rem) {
        s.x += DX[s.dir] * go;
        s.y += DY[s.dir] * go;
        break;
      }
      go -= rem;
      s.x = s.tx;
      s.y = s.ty;
      const d = arrive(s, held);
      if (d < 0) {
        if (held.some(Boolean) || s.queued >= 0) s.ev.push('hit');
        s.dir = -1;
        s.queued = -1;
        break;
      }
      s.dir = s.face = d;
      s.tx += DX[d];
      s.ty += DY[d];
    }
    // The bots
    for (const b of s.bots) b.p += b.speed * dt;
    if (s.left <= 0) {
      s.points += VAULT_BONUS;
      s.ev.push('score');
      s.phase = 'clear';
      s.pauseT = 0;
      return;
    }
    if (s.bots.some((b) => {
      const p = botAt(b);
      return Math.abs(p.x - s.x) < CATCH && Math.abs(p.y - s.y) < CATCH;
    })) {
      s.lives--;
      s.ev.push('lose');
      s.phase = 'caught';
      s.pauseT = 0;
    }
  },
  score: (s) => s.points,
  over: (s) => s.done,
};

/*
 * Trench Dash, the Emporium arcade's lane dodger (arcade.ts `CABINETS` 'dash', docs/emporium-plan.md Phase 5):
 * DOM-free (on `DOM_FREE`), the arcade's chunk's, drawn by arcade-dash-view.ts, tested in tests/arcade-dash.test.ts.
 *
 * A scooter on a four-lane neon street seen from above, the street scrolling down. Left and right change lane, once a
 * press (`lane`; the scooter slides over, `x`). Made-up cars, cabs, vans and buses (`Vehicle`: shapes and colours
 * only) come down the lanes at their own seeded speeds (`m`, a share of the street's), and coins come down in short
 * rows to grab. The street's speed rises with the time (`speedAt()`). A touch ends the run: a flash and a spin, then
 * it's over (`SPIN`). The score is the distance (`DIST_PER_POINT`) plus the coins (`COIN_POINTS`).
 *
 * Always a way through: every vehicle's whole run down the screen is worked out before it's let in (`fits()`; all of
 * them move in step with the street, so it's exact). It's turned away if it would ever close a row across all four
 * lanes (with room to spare, `WALL_GAP`), if it would catch up the one ahead in its lane, or if from the scooter's
 * lane there'd be no way round it, changing lanes as fast as the scooter can (`reachable()`). Every so often one is
 * sent down the scooter's own lane (`THREAT_EVERY`): standing still ends the run.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules } from './arcade';

/** The field, in pixels: portrait */
export const W = 144;
export const H = 216;
/** The street: four lanes from `ROAD_X`, each `LANE_W` wide, with the kerbs and pavements either side */
export const LANES = 4;
export const ROAD_X = 16;
export const LANE_W = 28;
export const ROAD_END = ROAD_X + LANES * LANE_W;
/** A lane's centre */
export const laneX = (l: number) => ROAD_X + LANE_W * l + LANE_W / 2;
/** The scooter: its centre's height on the field, its drawn size, and the box a touch counts in (a little smaller) */
export const PLAYER_Y = 184;
export const PLAYER_W = 8;
export const PLAYER_H = 14;
const HIT_HW = 3;
const HIT_HH = 6;
/** How fast the scooter slides between lanes, pixels a second */
export const SLIDE = 240;

/** The street's speed, pixels a second: from `V0`, rising `ACCEL` a second, up to `VMAX` */
export const V0 = 90;
export const ACCEL = 2.2;
export const VMAX = 250;
export const speedAt = (t: number) => Math.min(VMAX, V0 + ACCEL * t);

/** The made-up vehicles, by their size seen from above */
export type Kind = 'car' | 'cab' | 'van' | 'bus';
export const KINDS: Record<Kind, { w: number; h: number }> = {
  car: { w: 12, h: 20 },
  cab: { w: 12, h: 18 },
  van: { w: 14, h: 26 },
  bus: { w: 16, h: 42 },
};
/** How many colours the traffic comes in (the view's palette) */
export const HUES = 8;

export interface Vehicle {
  lane: number;
  kind: Kind;
  w: number;
  h: number;
  /** Its centre's height on the field */
  y: number;
  /** Its speed down the screen, a share of the street's */
  m: number;
  /** Its colour (0 to `HUES` - 1) */
  hue: number;
}
export interface Coin {
  lane: number;
  y: number;
}
/** A coin just grabbed: where, and how long ago */
export interface Pop {
  x: number;
  y: number;
  age: number;
}

/** Points: a point for every `DIST_PER_POINT` pixels of street, `COIN_POINTS` a coin */
export const DIST_PER_POINT = 8;
export const COIN_POINTS = 25;
/** How long the spin after a touch lasts before the run's over, seconds */
export const SPIN = 1;
/** Street (in pixels) without a vehicle sent down the scooter's lane, at most */
export const THREAT_EVERY = 420;
/** The least room left between rows of traffic in every lane, pixels each side */
export const WALL_GAP = 6;

export interface State {
  /** The run's only randomness (arcade.ts `arcadeRng()`) */
  rng: () => number;
  /** Seconds since the start */
  t: number;
  /** Pixels of street gone by */
  dist: number;
  /** The street's speed now, pixels a second */
  speed: number;
  /** The lane the scooter's in, or sliding to */
  lane: number;
  /** The scooter's centre across the field */
  x: number;
  /** The keys at the last step (a lane change on a press, not a hold) */
  prevLeft: boolean;
  prevRight: boolean;
  vehicles: Vehicle[];
  coins: Coin[];
  pops: Pop[];
  /** Coins grabbed */
  coinsTaken: number;
  /** The score so far */
  points: number;
  /** Touched: the spin's on, then the run's over */
  hit: boolean;
  /** Seconds since the touch */
  hitT: number;
  /** The spin's turn, in turns, and how far the scooter's slid back */
  spin: number;
  drift: number;
  /** Where the next traffic and the next coins come in (in `dist`), and street since one came down the scooter's lane */
  nextCar: number;
  nextCoin: number;
  sinceThreat: number;
}

/** A vehicle's box against the scooter's at the scooter's height */
const touches = (s: State, v: Vehicle) => Math.abs(laneX(v.lane) - s.x) < HIT_HW + v.w / 2 - 1 && Math.abs(v.y - (PLAYER_Y + s.drift)) < HIT_HH + v.h / 2 - 1;

/** The lane nearest a point across the field */
export const laneAt = (x: number) => Math.max(0, Math.min(LANES - 1, Math.round((x - ROAD_X - LANE_W / 2) / LANE_W)));

/**
 * Whether some height has every lane covered by a vehicle (each one's length grown by `gap` above and below): a row
 * with no way through. `ys` is each vehicle's centre (in the order of `vs`)
 */
export function blocksAll(vs: readonly Vehicle[], ys: readonly number[], gap: number): boolean {
  const spans: [number, number][][] = Array.from({ length: LANES }, () => []);
  vs.forEach((v, i) => spans[v.lane].push([ys[i] - v.h / 2 - gap, ys[i] + v.h / 2 + gap]));
  if (spans.some((l) => !l.length)) return false;
  for (const lane of spans)
    for (const [p] of lane) if (spans.every((l) => l.some(([a, b]) => a <= p && p <= b))) return true;
  return false;
}

/** The step the look-ahead works in, pixels of street */
const SAMPLE = 4;
/** Room either side of the scooter the look-ahead keeps */
const PAD = 3;
/** A lane change as the look-ahead counts it: nearly twice the scooter's own slide, room for a person's reactions */
const CHANGE_ROOM = 1.8;

/**
 * Whether a run from lane `from` gets by: `free` the lanes clear at the scooter's height at each sample of the street
 * ahead, a change of lane taking `c` samples with both lanes clear all the way
 */
export function reachable(free: boolean[][], from: number, c: number): boolean {
  const K = free.length;
  let reach = Array.from({ length: LANES }, (_, l) => l === from && free[0][l]);
  // Changes under way: arrivals due at a later sample
  const due: boolean[][] = Array.from({ length: K + c + 1 }, () => Array<boolean>(LANES).fill(false));
  for (let k = 0; k < K - 1; k++) {
    const next = Array.from({ length: LANES }, (_, l) => (reach[l] || due[k + 1][l]) && free[k + 1][l]);
    for (let l = 0; l < LANES; l++) {
      if (!reach[l]) continue;
      for (const n of [l - 1, l + 1]) {
        if (n < 0 || n >= LANES) continue;
        let ok = true;
        for (let j = 1; j <= c && ok; j++) if (k + j < K) ok = free[k + j][l] && free[k + j][n];
        if (!ok) continue;
        if (k + c < K) due[k + c][n] = true;
        else return true;
      }
    }
    reach = next;
  }
  return reach.some(Boolean);
}

/** Whether `v` can come in: no row across the street, nothing caught up in its lane, a way round from the scooter's */
function fits(s: State, v: Vehicle): boolean {
  const all = [...s.vehicles, v];
  // Its lane: the vehicles still ahead of it there it mustn't catch (it's slowed to the slowest; turned away if too near)
  for (const o of s.vehicles) {
    if (o.lane !== v.lane) continue;
    if (o.y - o.h / 2 - (v.y + v.h / 2) < WALL_GAP * 2) return false;
    if (o.y - o.h / 2 < H) v.m = Math.min(v.m, o.m);
  }
  // Nor on a coin, nor below one (the coins go faster: it'd catch it up)
  for (const c of s.coins) if (c.lane === v.lane && c.y < v.y + v.h / 2 + 6) return false;
  // Its run down to past the scooter, and a lane change's worth more
  const c = Math.ceil((speedAt(s.t + 3) * CHANGE_ROOM * (LANE_W / SLIDE)) / SAMPLE);
  const K = Math.ceil((PLAYER_Y + HIT_HH + PAD + v.h - v.y) / v.m / SAMPLE) + c + 2;
  const free: boolean[][] = [];
  const ys = all.map((o) => o.y);
  const py = PLAYER_Y + s.drift;
  for (let k = 0; k < K; k++) {
    const d = k * SAMPLE;
    const on: Vehicle[] = [];
    const at: number[] = [];
    all.forEach((o, i) => {
      const y = ys[i] + o.m * d;
      if (y - o.h / 2 > H + 4) return;
      on.push(o), at.push(y);
    });
    if (blocksAll(on, at, WALL_GAP)) return false;
    const row = Array<boolean>(LANES).fill(true);
    on.forEach((o, i) => {
      if (Math.abs(at[i] - py) < o.h / 2 + HIT_HH + PAD) row[o.lane] = false;
    });
    free.push(row);
  }
  return reachable(free, s.lane, c);
}

/** A wave of traffic: one to three vehicles, in lanes of their own, each let in only if it fits */
function spawnTraffic(s: State) {
  const f = Math.min(1, s.t / 90);
  const r = s.rng();
  const n = r < 0.55 - 0.25 * f ? 1 : r < 0.92 - 0.12 * f ? 2 : 3;
  const lanes = [0, 1, 2, 3];
  for (let i = lanes.length - 1; i > 0; i--) {
    const j = Math.floor(s.rng() * (i + 1));
    [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
  }
  // Every so often, one down the scooter's own lane
  if (s.sinceThreat > THREAT_EVERY) {
    const at = lanes.indexOf(s.lane);
    [lanes[0], lanes[at]] = [lanes[at], lanes[0]];
  }
  for (let i = 0; i < n; i++) {
    const k = s.rng();
    const kind: Kind = k < 0.5 ? 'car' : k < 0.68 ? 'cab' : k < 0.86 ? 'van' : 'bus';
    const { w, h } = KINDS[kind];
    const v: Vehicle = { lane: lanes[i], kind, w, h, y: -h / 2 - Math.floor(s.rng() * 16), m: 0.5 + s.rng() * 0.42, hue: Math.floor(s.rng() * HUES) % HUES };
    if (!fits(s, v)) continue;
    s.vehicles.push(v);
    if (v.lane === s.lane) s.sinceThreat = 0;
  }
  s.nextCar = s.dist + (130 - 66 * f) * (0.75 + s.rng() * 0.5);
}

/** A row of three to five coins down a lane, where no vehicle's in the way of it */
function spawnCoins(s: State) {
  const lane = Math.floor(s.rng() * LANES) % LANES;
  const n = 3 + Math.floor(s.rng() * 3);
  const top = -4 - (n - 1) * 14;
  // Coins go at the street's speed, faster than the traffic: not on top of one now, nor catching one up on the screen
  const clear = s.vehicles.every((v) => {
    if (v.lane !== lane) return true;
    const gap = v.y - v.h / 2 - 4;
    if (gap < 0) return v.y + v.h / 2 < top - 4;
    return v.y + (v.m * gap) / (1 - v.m) > H + v.h;
  });
  if (clear) for (let i = 0; i < n; i++) s.coins.push({ lane, y: -4 - i * 14 });
  s.nextCoin = s.dist + 150 + s.rng() * 200;
}

export const rules: ArcadeRules<State> = {
  w: W,
  h: H,
  create(seed: number): State {
    const s: State = {
      rng: arcadeRng(seed),
      t: 0,
      dist: 0,
      speed: V0,
      lane: 1,
      x: laneX(1),
      prevLeft: false,
      prevRight: false,
      vehicles: [],
      coins: [],
      pops: [],
      coinsTaken: 0,
      points: 0,
      hit: false,
      hitT: 0,
      spin: 0,
      drift: 0,
      nextCar: 60,
      nextCoin: 40,
      sinceThreat: 0,
    };
    return s;
  },
  step(s: State, input: ArcadeInput, dt: number) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.05);
    s.t += dt;
    for (const p of s.pops) p.age += dt;
    s.pops = s.pops.filter((p) => p.age < 0.4);
    if (s.hit) {
      // The spin: the street eases to a stop, the scooter turns and slides back a little
      s.hitT += dt;
      s.speed *= Math.exp(-dt * 8);
      const ds = s.speed * dt;
      for (const v of s.vehicles) v.y += v.m * ds;
      for (const c of s.coins) c.y += ds;
      s.dist += ds;
      s.spin += dt * 2.5 * Math.max(0, 1 - s.hitT / SPIN);
      s.drift = Math.min(18, s.drift + dt * 40 * Math.max(0, 1 - s.hitT / SPIN));
      return;
    }
    // A lane on each press
    if (input.left && !s.prevLeft) s.lane = Math.max(0, s.lane - 1);
    if (input.right && !s.prevRight) s.lane = Math.min(LANES - 1, s.lane + 1);
    s.prevLeft = input.left;
    s.prevRight = input.right;
    const to = laneX(s.lane);
    const dx = SLIDE * dt;
    s.x = Math.abs(to - s.x) <= dx ? to : s.x + Math.sign(to - s.x) * dx;
    // The street and everything on it
    s.speed = speedAt(s.t);
    const ds = s.speed * dt;
    s.dist += ds;
    s.sinceThreat += ds;
    for (const v of s.vehicles) v.y += v.m * ds;
    for (const c of s.coins) c.y += ds;
    s.vehicles = s.vehicles.filter((v) => v.y - v.h / 2 <= H + 4);
    s.coins = s.coins.filter((c) => c.y - 3 <= H + 4);
    if (s.dist >= s.nextCar) spawnTraffic(s);
    if (s.dist >= s.nextCoin) spawnCoins(s);
    // Coins grabbed
    s.coins = s.coins.filter((c) => {
      const got = Math.abs(laneX(c.lane) - s.x) < HIT_HW + 4 && Math.abs(c.y - PLAYER_Y) < HIT_HH + 4;
      if (got) s.coinsTaken++, s.pops.push({ x: laneX(c.lane), y: c.y, age: 0 });
      return !got;
    });
    s.points = Math.max(s.points, Math.floor(s.dist / DIST_PER_POINT) + s.coinsTaken * COIN_POINTS);
    // A touch
    if (s.vehicles.some((v) => touches(s, v))) s.hit = true;
  },
  score: (s) => s.points,
  over: (s) => s.hit && s.hitT >= SPIN,
};

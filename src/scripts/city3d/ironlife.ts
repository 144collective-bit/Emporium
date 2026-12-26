/*
 * Ironside Works' life (docs/industry-plan.md Phase 6; the quarter's land is industry.ts). DOM-free, tested in
 * tests/ironlife.test.ts; everything a function of the clock, the same for everyone, and standing still under reduced
 * motion (drawn at `STILL`).
 *
 * - **Smoke and steam** (`SMOKES`, `puffAt()`): puffs rising off the power station's chimneys, the foundry's stack, the
 *   cannery's roof and the boiler house's, leaning the wind's way and thinning as they go.
 * - **The scrapyard's crane** (`grabAt()`, `CRANE_CYCLE` round): its boom swings a crushed shell from by the stacks round
 *   to the baler's end and back again. One shell goes round: nothing appears or vanishes.
 * - **The water works' scrapers** (`scraperAt()`): each tank's arm turning slowly round.
 * - **Two forklifts** (`FORKLIFTS`, `forkliftAt()`), one round the timber yard and one round the cement works' silos,
 *   stopping twice a lap with their forks up.
 * - **Gulls** wheeling over the tip (`gullAt()`); the ones stood on it are ironscrap.ts's.
 * - **The workers**: some at work about the yards (`WORKERS`), and the shifts (`SHIFTS`, `shiftAt()`): at each change
 *   (`SHIFT_EVERY`) those out by the gate walk in to the doors as those by the doors walk out.
 * - **The floodlight masts** over the yards (`FLOODS`, lit at night).
 */
import type { Pt } from './industry';
import { CHIMNEYS, CHIMNEY, BOILERS } from './ironpower';
import { TANKS } from './ironwater';
import { CRANE, SHELL, TIP } from './ironscrap';
import { STACK } from './ironworks';
import type { Idle } from './idle';
import type { Moment, ParkPerson } from './parklife';

/** The yards' top (world.ts SLAB) */
const S = 0.15;
/** The moment shown under reduced motion: the crane on its way round with the shell, the forklifts mid-lap */
export const STILL = 14;

const mod = (a: number, n: number) => ((a % n) + n) % n;
const ease = (k: number) => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};

/* ---------- Smoke and steam ---------- */

export interface Smoke {
  id: string;
  x: number;
  z: number;
  /** Where it comes out (over the ground) */
  y: number;
  /** A puff's size as it leaves, how far it climbs, how far it leans by then, how long it takes */
  r: number;
  rise: number;
  lean: number;
  secs: number;
  n: number;
  /** Steam is white and quick; smoke's grey */
  steam: boolean;
}
export const SMOKES: Smoke[] = [
  ...CHIMNEYS.map(([x, z], i): Smoke => ({ id: `chimney ${i}`, x, z, y: CHIMNEY.top, r: 0.95, rise: 8.5, lean: 6.5, secs: 11 + i, n: 7, steam: false })),
  { id: 'foundry', x: STACK.at[0], z: STACK.at[1], y: STACK.top, r: 0.6, rise: 5, lean: 3.6, secs: 8, n: 5, steam: false },
  { id: 'boilers', x: BOILERS.rect[2] - 4, z: (BOILERS.rect[1] + BOILERS.rect[3]) / 2, y: BOILERS.h, r: 0.42, rise: 3.2, lean: 1.8, secs: 4.5, n: 4, steam: true },
  { id: 'cannery', x: -720, z: 197, y: 8, r: 0.42, rise: 3, lean: 1.8, secs: 5, n: 4, steam: true },
];
/** Which way the smoke leans: east, a little south (away from the wall, over the quarter) */
export const LEAN: Pt = [0.94, 0.34];
/** Puff `i` of a smoke at t: where, and how big (0 as it starts and as it's gone) */
export function puffAt(s: Smoke, i: number, t: number): { x: number; y: number; z: number; r: number } {
  const k = mod(t / s.secs + i / s.n, 1);
  // (each a little off the last one's line)
  const off = Math.sin(i * 2.4) * s.r * 0.5 * k;
  const lean = s.lean * k ** 1.4;
  const r = s.r * (0.55 + 1.15 * k) * ease(k / 0.08) * (1 - ease((k - 0.62) / 0.38));
  return { x: s.x + LEAN[0] * lean - LEAN[1] * off, y: s.y + s.rise * k ** 0.85, z: s.z + LEAN[1] * lean + LEAN[0] * off, r };
}

/* ---------- The scrapyard's crane ---------- */

/** How long the crane takes there and back, and its two ends (the boom's bearing over each): by the stacks, by the baler */
export const CRANE_CYCLE = 56;
export const ENDS: [number, number] = [CRANE.turn, 5.95];
/** The grab up (carrying) and down (its tines round a shell on the ground), over the yard's slab */
export const GRAB_UP = CRANE.boom.tip[1] - CRANE.grab.drop;
export const GRAB_DOWN = SHELL.h + 0.75;
/** How far under the grab's middle the shell's foot hangs */
export const HANG = GRAB_DOWN;
/** The crane at t: the boom's bearing, the grab's height, and the shell (its foot's height, and its bearing round the
 * crane: with the boom while it's carried, at the end it was left at otherwise) */
export function grabAt(t: number): { turn: number; grab: number; shell: { turn: number; y: number; held: boolean } } {
  const u = mod(t, CRANE_CYCLE);
  const half = CRANE_CYCLE / 2;
  const back = u >= half;
  const v = back ? u - half : u;
  const [a, b] = back ? [ENDS[1], ENDS[0]] : ENDS;
  // Down 4, up with it 4, round 11, down 4, up without 4, a breath
  const lower = (from: number, to: number) => ease((v - from) / (to - from));
  const turn = a + (b - a) * ease((v - 8) / 11);
  let grab = GRAB_UP;
  if (v < 4) grab = GRAB_UP + (GRAB_DOWN - GRAB_UP) * lower(0, 4);
  else if (v < 8) grab = GRAB_DOWN + (GRAB_UP - GRAB_DOWN) * lower(4, 8);
  else if (v >= 19 && v < 23) grab = GRAB_UP + (GRAB_DOWN - GRAB_UP) * lower(19, 23);
  else if (v >= 23) grab = GRAB_DOWN + (GRAB_UP - GRAB_DOWN) * lower(23, 27);
  const held = v >= 4 && v < 23;
  // (the boom goes home the way it came, so the other half starts where this one ends)
  return { turn, grab, shell: held ? { turn, y: grab - HANG, held } : { turn: v < 4 ? a : b, y: 0, held } };
}
/** A point `out` along a bearing from the crane's middle */
export const fromCrane = (turn: number, out = CRANE.boom.tip[0]): Pt => [CRANE.at[0] + Math.cos(turn) * out, CRANE.at[1] + Math.sin(turn) * out];

/* ---------- The scrapers ---------- */

/** How long an arm takes round its tank */
export const SCRAPER_SECS = 150;
/** Tank `i`'s arm's bearing at t (each from where it stood drawn still, the middle one the other way) */
export const scraperAt = (i: number, t: number) => 2.2 + i * 1.9 + ((i % 2 ? -1 : 1) * Math.PI * 2 * mod(t, SCRAPER_SECS)) / SCRAPER_SECS;
export const SCRAPERS = TANKS.length;

/* ---------- The forklifts ---------- */

/** A forklift: its length (forks and all) and width, how high its mast stands and its forks lift */
export const FORKLIFT = { l: 1.9, w: 0.86, h: 1.35, lift: 0.8, speed: 1.5 };
export interface ForkLoop {
  id: string;
  /** Its lap: a rectangle with rounded corners, clockwise from above (x0, z0, x1, z1), and its corners' radius */
  rect: [number, number, number, number];
  r: number;
  /** Where on its lap it stops (shares of it), and how long */
  stops: number[];
  wait: number;
}
export const FORKLIFTS: ForkLoop[] = [
  { id: 'timber', rect: [-735.4, 230.25, -712.2, 239], r: 1.1, stops: [0.12, 0.62], wait: 7 },
  { id: 'silos', rect: [-625.2, 269.4, -613.2, 292.2], r: 1.6, stops: [0.3, 0.8], wait: 9 },
];
/** How long a lap is */
export const lapOf = ({ rect: [x0, z0, x1, z1], r }: ForkLoop) => 2 * (x1 - x0 + z1 - z0) - 8 * r + 2 * Math.PI * r;
/** A point `d` along a lap, and which way it faces there (yaw as a car's: +x its front, turned about y) */
function onLap({ rect: [x0, z0, x1, z1], r }: ForkLoop, d: number): { x: number; z: number; yaw: number } {
  const [w, h, q] = [x1 - x0 - 2 * r, z1 - z0 - 2 * r, (Math.PI / 2) * r];
  // East along the north side, south, west, north, a quarter turn at each corner
  const sides: [number, number, number, number, number, number, number][] = [
    [x0 + r, z0, 1, 0, w, x1 - r, z0 + r],
    [x1, z0 + r, 0, 1, h, x1 - r, z1 - r],
    [x1 - r, z1, -1, 0, w, x0 + r, z1 - r],
    [x0, z1 - r, 0, -1, h, x0 + r, z0 + r],
  ];
  for (let i = 0; i < 4; i++) {
    const [sx, sz, dx, dz, len, cx, cz] = sides[i];
    if (d <= len) return { x: sx + dx * d, z: sz + dz * d, yaw: Math.atan2(-dz, dx) };
    d -= len;
    if (d <= q || i === 3) {
      // (from the corner's middle: the way out to where the side ended, turned as far round as it's gone)
      const a = Math.atan2(dz, dx) - Math.PI / 2 + Math.min(d, q) / r;
      return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, yaw: -(a + Math.PI / 2) };
    }
    d -= q;
  }
  return { x: x0 + r, z: z0, yaw: 0 };
}
/** How long a forklift's lap takes, its stops with it */
export const lapSecs = (f: ForkLoop) => lapOf(f) / FORKLIFT.speed + f.stops.length * f.wait;
/** A forklift at t: where, which way, and how high its forks are */
export function forkliftAt(f: ForkLoop, t: number): { x: number; z: number; yaw: number; forks: number } {
  let u = mod(t, lapSecs(f));
  const L = lapOf(f);
  let from = 0;
  for (const s of f.stops) {
    const run = (s * L - from) / FORKLIFT.speed;
    if (u < run) return { ...onLap(f, from + u * FORKLIFT.speed), forks: 0.12 };
    u -= run;
    from = s * L;
    if (u < f.wait) {
      // (up in the first part of the stop, down in the last)
      const up = ease(u / 2) * (1 - ease((u - f.wait + 2) / 2));
      return { ...onLap(f, from), forks: 0.12 + (FORKLIFT.lift - 0.12) * up };
    }
    u -= f.wait;
  }
  return { ...onLap(f, Math.min(L - 1e-6, from + u * FORKLIFT.speed)), forks: 0.12 };
}

/* ---------- Gulls over the tip ---------- */

export const GULLS = 5;
/** Gull `i` at t: where, which way it flies (yaw: +x its front), how far it banks, its wings' beat (-1 to 1; held out for part of it) */
export function gullAt(i: number, t: number): { x: number; y: number; z: number; yaw: number; bank: number; beat: number } {
  const way = i % 2 ? -1 : 1;
  const [rx, rz] = [5 + i * 1.3, 4.2 + ((i * 3) % 5) * 0.8];
  const a = way * (t * (0.42 - i * 0.035) + 0) + i * 1.9;
  const [dx, dz] = [-Math.sin(a) * rx * way, Math.cos(a) * rz * way];
  const flap = Math.sin(t * 0.5 + i * 2.1) > -0.1 ? 1 : 0.15;
  return { x: TIP.x + 1 + Math.cos(a) * rx, y: 5.2 + i * 0.7 + Math.sin(t * 0.31 + i) * 0.6, z: TIP.z + Math.sin(a) * rz, yaw: Math.atan2(-dz, dx), bank: way * 0.35, beat: Math.sin(t * 9 + i) * flap };
}

/* ---------- The workers ---------- */

/** At work about the yards (the crowd's: life.ts `addPeople()`; ry: 0 is +z, PI / 2 is +x) */
export const WORKERS: Idle[] = [
  // Two by the foundry's doors, talking
  { x: -646.4, z: 206.4, y: S, ry: Math.PI / 2, act: 'chat' },
  { x: -645.2, z: 206.4, y: S, ry: -Math.PI / 2, act: 'chat' },
  // One watching the crane from the scrapyard's gate, one by the baler
  { x: -723.4, z: 280.4, y: S, ry: -2.4, act: 'look' },
  { x: -715.2, z: 291.4, y: S, ry: -Math.PI / 2, act: 'look' },
  // The weighbridge's man by his hut, checking a list
  { x: -682, z: 326.6, y: S, ry: Math.PI / 2, act: 'phone' },
  // One by the cement works' silos, looking up
  { x: -611, z: 283, y: S, ry: -Math.PI / 2, act: 'look' },
  // Two at the water works, by the tanks
  { x: -707.4, z: 168.2, y: S, ry: Math.PI, act: 'look' },
  { x: -724.6, z: 168.6, y: S, ry: Math.PI, act: 'phone' },
];

/** How often the shifts change (seconds), and how fast they walk */
export const SHIFT_EVERY = 240;
export const SHIFT_PACE = 0.5;
export interface Shift {
  id: string;
  /** By the works' doors, and out in the yard by its gate */
  door: Pt;
  gate: Pt;
  /** How many each way */
  n: number;
}
export const SHIFTS: Shift[] = [
  { id: 'cannery', door: [-710.7, 192.5], gate: [-709.8, 207.5], n: 2 },
  { id: 'sawmill', door: [-714.2, 220.5], gate: [-709, 232.5], n: 1 },
  { id: 'cement', door: [-647.4, 276], gate: [-649, 290], n: 1 },
  { id: 'foundry', door: [-645.4, 187], gate: [-647.8, 201.5], n: 2 },
];
/** One worker of a shift at t: `k` which of them, `out` whether they start out by the gate (each change they swap ends) */
export function shiftAt(s: Shift, k: number, out: boolean, t: number, m: Moment): Moment {
  const turnNo = Math.floor(t / SHIFT_EVERY);
  const u = mod(t, SHIFT_EVERY);
  const [dx, dz] = [s.gate[0] - s.door[0], s.gate[1] - s.door[1]];
  const len = Math.hypot(dx, dz);
  const [ux, uz] = [dx / len, dz / len];
  // (each keeps a line of their own: those going out on one side, those coming in on the other, one behind the next)
  const side = (out ? 1 : -1) * 0.42;
  const [ox, oz] = [-uz * side, ux * side];
  const inset = k * 0.9;
  const goingOut = mod(turnNo, 2) === (out ? 1 : 0);
  const secs = (len - inset) / SHIFT_PACE;
  const start = 2 + k * 1.6;
  const f = Math.min(1, Math.max(0, (u - start) / secs));
  const d = goingOut ? f * (len - inset) : (1 - f) * (len - inset);
  m.x = s.door[0] + ux * d + ox;
  m.z = s.door[1] + uz * d + oz;
  m.y = S;
  const walking = f > 0 && f < 1;
  const way = goingOut ? 1 : -1;
  // (facing 0 is +z; waiting, they turn to face across to the others)
  m.ry = walking ? Math.atan2(ux * way, uz * way) : Math.atan2(-ox, -oz);
  m.clip = walking ? 'walk' : k % 2 ? 'look' : 'chat';
  m.speed = walking ? SHIFT_PACE : 0;
  return m;
}
/** The shifts' people as the crowd takes them (life.ts `addPeople()`); phones leave out the trimmed */
export const SHIFT_PEOPLE: ParkPerson[] = SHIFTS.flatMap((s) =>
  [false, true].flatMap((out) => Array.from({ length: s.n }, (_, k): ParkPerson => ({ id: `ironworker-${s.id}-${out ? 'out' : 'in'}-${k}`, trim: k > 0 || s.n === 1, at: (t, m) => shiftAt(s, k, out, t, m) })))
);

/* ---------- Floodlights ---------- */

/** The yards' floodlight masts: x, z (each a slim post, its lamps at `FLOOD.h`, a pool of light at its foot) */
export const FLOOD = { h: 7.6, half: 0.14, pool: 9 };
export const FLOODS: Pt[] = [
  // The scrapyard, the timber yard, the depot, the foundry's yard, the silos
  [-717.5, 281.5],
  [-710.4, 239.6],
  [-685.4, 328.6],
  [-627, 206.6],
  [-624.6, 294],
];
export type LifeBox = [number, number, number, number, number];
export const FLOOD_SOLIDS: LifeBox[] = FLOODS.map(([x, z]) => [x - FLOOD.half, z - FLOOD.half, x + FLOOD.half, z + FLOOD.half, FLOOD.h]);

/*
 * Outside Degen's gates (docs/gates-plan.md, the owner's picks, 2026-12-28: street art and graffiti, the car wash redone,
 * the walls painted, street life; no showpiece): what stands and what's painted on the junction, along Gate Lane's walls,
 * at Sparkle Hand Wash across from the gates and on the green north of it, now a painted yard. DOM-free, drawing-only but
 * for the solids and the people; gatesquare3d.ts draws it, a lazy district of its own (districts.ts id `gates`). Nothing
 * that was there moves: the wash's canopy, posts and bay, the walls, the houses and the lamps stand where they stood.
 */
import type { Box } from './solids';
import type { Idle } from './idle';
import type { ParkPerson } from './parklife';
import { GATES, HEAD, LANE_HALF, LANE_X, PLOT } from './endsfar';
import { BACK_IN, HEIGHT, SHOPS, type Shop } from './highroad';
import type { Pt } from './south';

export const SLAB = 0.15;
/** The land's edge along the lane, past its sidewalk (each side), and the kerbs' line */
export const KERB_W = LANE_X - LANE_HALF;
export const KERB_E = LANE_X + LANE_HALF;
export const LAND_E = KERB_E + 0.8;

/* ---------- The junction and the lane: painted ---------- */

/** His D in its ring, on the road in front of the gates, read as you walk out (up is away from them) */
export const ROAD_D = { at: HEAD, r: 1.45 };
/** Painted crossings: bars along the traffic's way (`along`), from `a` to `b` across the road, `len` long */
export const CROSSINGS: { a: Pt; b: Pt; along: 'x' | 'z'; len: number }[] = [
  { a: [KERB_W + 0.2, 375.9], b: [KERB_E - 0.2, 375.9], along: 'z', len: 1.1 },
  { a: [KERB_W + 0.2, 384.4], b: [KERB_E - 0.2, 384.4], along: 'z', len: 1.1 },
];
/** The kerbs painted in blocks: [the kerb's x, which side the sidewalk is (-1 west, 1 east), from, to] */
export const KERBS: [number, -1 | 1, number, number][] = [
  [KERB_W, -1, 366.4, 377.2],
  [KERB_W, -1, 382.8, 394.2],
  [KERB_E, 1, 356.4, 375.8],
  [KERB_E, 1, 384.8, 394.2],
];
/** The paint trail down the sidewalks: from the gates both ways, and from the crossing up to the yard */
export const TRAILS: [number, number, number][] = [
  [KERB_W - 0.42, 368.2, 377.2],
  [KERB_W - 0.42, 382.8, 391.6],
  [KERB_E + 0.42, 361.4, 376.6],
];

/* ---------- The compound's walls ---------- */

/** The wall's face on the lane, and the two runs of it either side of the gates (their piers left alone) */
export const WALL_X = PLOT[2];
export const WALL_RUNS: [number, number][] = [
  [PLOT[1] + 0.25, GATES.z0 - 0.6],
  [GATES.z1 + 0.6, PLOT[3] - 0.25],
];
/** Climbers hanging over the coping: [z, how far along, how far down] */
export const CLIMBERS: [number, number, number][] = [
  [368.7, 1.0, 0.95],
  [373.3, 0.7, 0.45],
  [386.6, 0.7, 0.4],
  [391.1, 1.1, 1.05],
];
/** Cats asleep on the coping */
export const CATS: { at: Pt; pose: 'loaf' | 'sit' }[] = [
  { at: [WALL_X - 0.12, 375.4], pose: 'loaf' },
  { at: [WALL_X - 0.12, 384.9], pose: 'sit' },
];

/* ---------- Sparkle Hand Wash ---------- */

export const WASH: Shop = SHOPS.find((s) => s.kind === 'carwash')!;
/** A point of the wash's frame (u along its front, v out of it) in the world */
export const washAt = (u: number, v: number): Pt => [WASH.at[0] + WASH.face[1] * u + WASH.face[0] * v, WASH.at[1] - WASH.face[0] * u + WASH.face[1] * v];
/** The way its front faces, for a person or a car in it */
export const WASH_YAW = Math.atan2(WASH.face[0], WASH.face[1]);
export const WASH_TOP = HEIGHT.canopy + 0.35;
/** The three bays' middles (u), their width, from the back (v) to the front */
export const BAYS = [-3.95, 0, 3.95];
export const BAY = { w: 3.3, back: -5.7, front: -0.9 };
/** The wash's own back building's front (v), half its width */
export const BAY_HOUSE = { v: -WASH.d + 4, half: WASH.w * 0.225, back: -WASH.d + BACK_IN };
/** Low painted walls between the bays */
export const DIVIDERS = [-1.975, 1.975].map((u) => ({ u, v0: -5.3, v1: -2.2, h: 0.55, t: 0.16 }));
/** The vacuums, in front of them */
export const VACUUMS = [-1.975, 1.975].map((u) => ({ u, v: -1.45, r: 0.2, h: 1.15 }));
/** The cars in: their bay, how far in, a hair of a turn, their paint, and what's being done to them */
export const WASH_CARS: { id: 'sedan' | 'coupe' | 'hatch'; u: number; v: number; turn: number; paint: string; is: 'foam' | 'rinse' | 'done' }[] = [
  { id: 'hatch', u: BAYS[0], v: -3.35, turn: 0.04, paint: '#ff8a3d', is: 'foam' },
  { id: 'coupe', u: BAYS[1], v: -3.4, turn: -0.03, paint: '#e219e5', is: 'rinse' },
  { id: 'coupe', u: BAYS[2], v: -2.7, turn: 0.1, paint: '#00c2ff', is: 'done' },
];
/** The big duck on the canopy */
export const DUCK = { u: -3.6, v: -2.7, s: 1 };

/* ---------- The painted yard ---------- */

/** Its painted ground: an outline that wanders (never a rectangle on the grass) */
export const YARD_AT: Pt = [-206.9, 360.3];
export const yardRing = (k = 1, wob = 1): Pt[] =>
  Array.from({ length: 44 }, (_, i) => {
    const a = (i / 44) * Math.PI * 2;
    const r = 1 + wob * (0.035 * Math.sin(a * 3 + 0.6) + 0.03 * Math.sin(a * 5 + 2) + 0.018 * Math.sin(a * 9));
    // (a rounded square rather than a circle, so it fills the green)
    const sq = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 3.2) + Math.pow(Math.abs(Math.sin(a)), 3.2), 1 / 3.2);
    return [YARD_AT[0] + Math.cos(a) * 5.75 * k * r * sq, YARD_AT[1] + Math.sin(a) * 5.3 * k * r * sq];
  });
/** The free wall: anyone's to paint; two leaves, bent in the middle */
export const FREE_WALL = { pts: [[-210.5, 356.3], [-207, 355.5], [-203.3, 356.1]] as Pt[], h: 1.75, t: 0.2 };
/** Bright concrete blocks to sit on: middle, half sizes, their colour */
export const SEATS: { at: Pt; hx: number; hz: number; colour: string }[] = [
  { at: [-211.6, 359.4], hx: 0.25, hz: 0.95, colour: '#ffd23f' },
  { at: [-207.2, 364.9], hx: 1.05, hz: 0.26, colour: '#00b8d9' },
  { at: [-204.6, 364.6], hx: 0.7, hz: 0.26, colour: '#ff5fb0' },
];
export const SEAT_H = 0.42;
/** A little quarter pipe, its foot to the west */
export const RAMP = { x0: -203.5, x1: -202.1, z0: 358.9, z1: 361.9, h: 0.78, deck: 0.5 };
/** The coffee cart, its hatch on the lane */
export const CART = { at: [-211.1, 363.5] as Pt, hx: 0.55, hz: 1.15, y: 0.26, h: 1.32 };
/** Tall tables by it */
export const TABLES: Pt[] = [[-209.3, 363.3]];
/** Trees in painted drums, and drums of flowers */
export const TREES: { at: Pt; s: number; colour: string }[] = [
  { at: [-212.3, 356.9], s: 1, colour: '#ff5fb0' },
  { at: [-202.2, 364.9], s: 1.15, colour: '#00b8d9' },
  { at: [-201.9, 356.6], s: 0.9, colour: '#ffd23f' },
];
export const DRUMS: { at: Pt; colour: string }[] = [
  { at: [-212.85, 366.0], colour: '#8a4dff' },
  { at: [-212.6, 383.2], colour: '#ff5fb0' },
  { at: [-208.2, 383.35], colour: '#00b8d9' },
  { at: [-200.6, 377.2], colour: '#ffd23f' },
];
export const DRUM = { r: 0.27, h: 0.5 };
/** The poles the lights hang from, and the strings: over the junction from the gates' piers, up the lane, over the yard */
export const POLE_H = 2.95;
export const POLES: Pt[] = [[-213.2, 377.2], [-213.2, 383.2], [-213.0, 366.9], [-212.9, 358], [-201.2, 358], [-201.3, 366]];
const TOP = SLAB + POLE_H - 0.06;
const PIER_Y = SLAB + 2.36;
const [NE, SE, YW, YN, YE, YS] = POLES;
const [PN, PS]: Pt[] = [[GATES.x + 0.06, GATES.z0 - 0.25], [GATES.x + 0.06, GATES.z1 + 0.25]];
export const STRINGS: { a: Pt; b: Pt; ya: number; yb: number; sag: number }[] = [
  { a: PN, b: NE, ya: PIER_Y, yb: TOP, sag: 0.12 },
  { a: PS, b: SE, ya: PIER_Y, yb: TOP, sag: 0.12 },
  { a: PN, b: SE, ya: PIER_Y, yb: TOP, sag: 0.16 },
  { a: PS, b: NE, ya: PIER_Y, yb: TOP, sag: 0.16 },
  { a: NE, b: YW, ya: TOP, yb: TOP, sag: 0.35 },
  { a: YW, b: YE, ya: TOP, yb: TOP, sag: 0.4 },
  { a: YN, b: YS, ya: TOP, yb: TOP, sag: 0.4 },
  { a: YN, b: YE, ya: TOP, yb: TOP, sag: 0.4 },
  { a: YW, b: YS, ya: TOP, yb: TOP, sag: 0.4 },
  { a: YW, b: YN, ya: TOP, yb: TOP, sag: 0.3 },
];
/** A point `t` (0 to 1) along a string: x, y, z */
export const onString = (s: (typeof STRINGS)[number], t: number): [number, number, number] => [s.a[0] + (s.b[0] - s.a[0]) * t, s.ya + (s.yb - s.ya) * t - s.sag * 4 * t * (1 - t), s.a[1] + (s.b[1] - s.a[1]) * t];

/* ---------- What's solid ---------- */

const about = ([x, z]: Pt, hx: number, hz: number, h: number): Box => [x - hx, z - hz, x + hx, z + hz, h];
/** A straight thing on a slant: a row of small boxes along it */
function run(a: Pt, b: Pt, t: number, h: number): Box[] {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3));
  return Array.from({ length: n }, (_, i): Box => {
    const p = [i / n, (i + 1) / n].map((k): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    return [Math.min(p[0][0], p[1][0]) - t / 2, Math.min(p[0][1], p[1][1]) - t / 2, Math.max(p[0][0], p[1][0]) + t / 2, Math.max(p[0][1], p[1][1]) + t / 2, h];
  });
}
export const CAR_HALF: Pt = [0.45, 1];
export const GATE_SOLIDS: Box[] = [
  ...DIVIDERS.flatMap((d) => run(washAt(d.u, d.v0), washAt(d.u, d.v1), d.t, SLAB + d.h)),
  ...VACUUMS.map((v) => about(washAt(v.u, v.v), v.r, v.r, SLAB + v.h)),
  ...WASH_CARS.map((c) => about(washAt(c.u, c.v), CAR_HALF[0], CAR_HALF[1], SLAB + 0.86)),
  ...FREE_WALL.pts.slice(1).flatMap((p, i) => run(FREE_WALL.pts[i], p, FREE_WALL.t, SLAB + FREE_WALL.h)),
  ...SEATS.map((s) => about(s.at, s.hx, s.hz, SLAB + SEAT_H)),
  // (the ramp in steps up to its deck: a jump's height at most each)
  ...[0, 1, 2, 3].map((i): Box => {
    const w = (RAMP.x1 - RAMP.x0) / 4;
    return [RAMP.x0 + w * i, RAMP.z0, RAMP.x1 + RAMP.deck, RAMP.z1, SLAB + RAMP.h * Math.pow((i + 1) / 4, 1.8)];
  }),
  about(CART.at, CART.hx, CART.hz, SLAB + CART.y + CART.h),
  ...TABLES.map((p) => about(p, 0.2, 0.2, SLAB + 0.8)),
  ...TREES.map((t) => about(t.at, 0.36, 0.36, SLAB + 0.62)),
  ...DRUMS.map((d) => about(d.at, DRUM.r, DRUM.r, SLAB + DRUM.h)),
  ...POLES.map((p) => about(p, 0.05, 0.05, SLAB + POLE_H)),
];

/* ---------- Its people ---------- */

/** By day into the evening */
const open = (h: number) => h >= 7 && h < 21;
const late = (h: number) => h >= 9 && h < 23;
const ON = SLAB + 0.02;
const who = (p: Pt, ry: number, act: Idle['act'], when = open, y = ON, scale?: number): Idle => ({ x: p[0], z: p[1], ry, act, when, y, ...(scale ? { scale } : {}) });
/** The way from a to b, as a person faces it */
const to = (a: Pt, b: Pt) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const beside = (u: number, v: number, at: Pt): Idle => who(washAt(u, v), to(washAt(u, v), at), 'serve');
export const GATE_IDLE: Idle[] = [
  // (eight in all with the runner: the crowd's last spare slots, tests/spareslots.test.ts; phones take every third: the foam, the coffee, a seat)
  beside(BAYS[0] + 0.82, -3.0, washAt(BAYS[0], -3.0)),
  beside(BAYS[1] - 0.85, -2.6, washAt(BAYS[1], -2.9)),
  who([-209.75, 362.85], to([-209.75, 362.85], [-208.95, 362.7]), 'chat', late),
  who([CART.at[0] + 0.12, CART.at[1]], -Math.PI / 2, 'serve', open, SLAB + CART.y),
  who([-208.95, 362.7], to([-208.95, 362.7], [-209.75, 362.85]), 'chat', late),
  who([-205.3, 356.6], Math.PI, 'serve', late),
  who([-207.4, 364.9], Math.PI, 'sit', late, ON + SEAT_H),
];
/** A child running rings round the painted yard */
const LAP: Pt[] = yardRing(0.5, 0);
const LAP_CUM = LAP.reduce<number[]>((c, p, i) => [...c, c[i] + Math.hypot(LAP[(i + 1) % LAP.length][0] - p[0], LAP[(i + 1) % LAP.length][1] - p[1])], [0]);
export const GATE_MOVERS: ParkPerson[] = [
  {
    id: 'gates-runner',
    trim: true,
    scale: 0.72,
    at(t, out) {
      const [run, rest] = [16, 9];
      const k = t % (run + rest);
      const len = LAP_CUM[LAP_CUM.length - 1];
      const speed = (len * 1) / run;
      const d = k < run ? k * speed : 0;
      const i = Math.min(LAP.length - 1, LAP_CUM.findIndex((c, j) => d < (LAP_CUM[j + 1] ?? Infinity) && d >= c));
      const [a, b] = [LAP[i], LAP[(i + 1) % LAP.length]];
      const f = (d - LAP_CUM[i]) / (LAP_CUM[i + 1] - LAP_CUM[i]);
      out.x = a[0] + (b[0] - a[0]) * f;
      out.z = a[1] + (b[1] - a[1]) * f;
      out.ry = to(a, b);
      out.y = ON;
      out.clip = k < run ? 'jog' : 'look';
      out.speed = k < run ? speed : 0;
      return out;
    },
  },
];

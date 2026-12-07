/*
 * Aldwyn's Green Rec done up (docs/rec-plan.md, the owner's ask, 2026-12-06): the pavilion's windows, door, tea hatch,
 * gutters and veranda things; the pitch's spots, corner flags, worn goalmouths and the goals' nets; the skate park's
 * coping, ledge, sprayed shapes, scuffs, bin and wall; the playground's swing seats, roundabout, spring rider, railing
 * and gate; and its people (a kickabout, kids on the swings and at the slide, a parent on the playground's bench, two
 * at the tea hatch, three at the skate park). DOM-free, drawing-only but for the solids and the people (recdress3d.ts
 * draws it, in the village's lazy chunk; the solids are joined and the people added there, on the main thread),
 * tested in tests/recdress.test.ts. A Degen is about 0.86 tall; heights are over the rec's ground (`G`).
 */
import { BOWL, FUNBOX, GOALS, PAVILION, PAVILION_H, PITCH, PLAYGROUND, QUARTER, REC_BASE, SKATE, SLIDE, SWINGS, VERANDA } from './rec';
import { rng } from './recipes';
import { KID, KID_RUN, loopOf, runner, still } from './play';
import type { ParkPerson } from './parklife';
import type { Idle } from './landmarks';
import type { Box } from './solids';
import type { Pt } from './south';

type Rect = [number, number, number, number];
/** The rec's ground (level there: rec.ts `REC_BASE`) */
export const G = REC_BASE;

/* ---------- The pavilion (its brick from x PAVILION[0] to [2]; its roof's ridge along z, eaves west and east) ---------- */

const [PX0, PZ0, PX1, PZ1] = PAVILION;
const PZM = (PZ0 + PZ1) / 2;
/** The roof's eaves out over the veranda's front and the east wall (village3d.ts's `gabled()`, 0.2 over) */
export const EAVES = { y: PAVILION_H.eaves, west: VERANDA[0] - 0.2, east: PX1 + 0.2, z0: PZ0 - 0.2, z1: PZ1 + 0.2 };
export const RIDGE_X = (VERANDA[0] + PX1) / 2;

export interface Window {
  /** Which wall: west (to the veranda and the pitch), north, east, south */
  face: 'w' | 'n' | 'e' | 's';
  /** Its middle along the wall (z on the west and east walls, x on the north and south) */
  u: number;
  w: number;
  y0: number;
  y1: number;
}
/** Its windows: the two to the pitch (their panes village3d.ts's), two down each long side... */
export const PAV_WINDOWS: Window[] = [
  { face: 'w', u: PZM - 1.8, w: 1.2, y0: 0.7, y1: 1.6 },
  { face: 'w', u: PZM + 1.8, w: 1.2, y0: 0.7, y1: 1.6 },
  { face: 'n', u: PX0 + 2.4, w: 1.0, y0: 0.8, y1: 1.6 },
  { face: 'n', u: PX1 - 2.4, w: 1.0, y0: 0.8, y1: 1.6 },
  { face: 'e', u: PZ0 + 1.7, w: 1.0, y0: 0.8, y1: 1.6 },
  { face: 'e', u: PZ1 - 1.7, w: 1.0, y0: 0.8, y1: 1.6 },
  { face: 's', u: PX1 - 1.6, w: 0.8, y0: 1.0, y1: 1.6 },
];
/** ...its door on the veranda (village3d.ts's), framed */
export const PAV_DOOR = { z: PZM, w: 0.9, y0: 0.12, y1: 1.5 };
/** The tea hatch in its south gable: an opening with a counter under it and its shutter rolled up in a box over it; a
 * blank board beside it */
export const HATCH = { x: PX0 + 3.7, w: 1.4, y0: 0.55, y1: 1.3, counter: 0.3 };
export const BOARD = { x: HATCH.x + 1.55, w: 0.7, y0: 0.6, y1: 1.35 };
/** Downpipes at the eaves' corners */
export const DOWNPIPES: Pt[] = [
  [EAVES.west + 0.05, PZ0 - 0.05],
  [EAVES.west + 0.05, PZ1 + 0.05],
  [PX1 + 0.08, PZ0 + 0.15],
  [PX1 + 0.08, PZ1 - 0.15],
];
/** On the veranda: a bench against the wall under the north window, a kit bag, a net of balls; the lamp over the door */
export const VERANDA_BENCH: Rect = [PX0 - 0.42, PZM - 2.25, PX0 - 0.02, PZM - 0.75];
export const KIT_BAG: Rect = [PX0 - 0.75, PZM + 1.35, PX0 - 0.45, PZM + 1.85];
export const BALL_NET: Pt = [PX0 - 0.35, PZ1 - 0.45];
export const DOOR_LAMP = { x: PX0 - 0.08, y: 1.65, z: PZM };

/* ---------- The pitch ---------- */

const [X0, Z0, X1, Z1] = PITCH;
const XM = (X0 + X1) / 2;
const ZM = (Z0 + Z1) / 2;
/** The centre spot and the penalty spots */
export const SPOTS: Pt[] = [
  [XM, ZM],
  [X0 + 3, ZM],
  [X1 - 3, ZM],
];
/** The corner flags (thin: you go by them) */
export const CORNER_FLAGS: Pt[] = [
  [X0, Z0],
  [X1, Z0],
  [X1, Z1],
  [X0, Z1],
];
export const FLAG_H = 1.0;
/** Worn to bare earth: each goalmouth and the centre (an outline wandering round an oval) */
export const WEAR: Pt[][] = (() => {
  const r = rng(551);
  const patch = (cx: number, cz: number, rx: number, rz: number): Pt[] =>
    Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      const k = 0.78 + r() * 0.3;
      return [cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k];
    });
  return [patch(X0 + 1.3, ZM, 1.3, 2.0), patch(X1 - 1.3, ZM, 1.3, 2.0), patch(XM, ZM, 1.4, 1.1)];
})();
/** The goals' nets: back from the goal line `NET.depth`, down to `NET.back` of the crossbar's height at the back */
export const NET = { depth: 0.9, back: 0.8, mesh: 0.22 };
/** Which way out of the pitch a goal's net goes (-1 at the west end, +1 at the east) */
export const netDir = (g: (typeof GOALS)[number]) => (g.at[0] < XM ? -1 : 1);

/* ---------- The skate park ---------- */

/** A lip of steel along the bowl's rim (its walls 0.35 high, 0.3 thick: village3d.ts) and the quarter pipe's top */
export const BOWL_RIM = 0.35;
/** A ledge to grind, along the skate park's south side; a low wall behind it to sit on; a bin */
export const LEDGE: Rect = [SKATE[0] + 1.7, SKATE[3] - 0.9, SKATE[0] + 5.5, SKATE[3] - 0.45];
export const LEDGE_H = 0.38;
export const SKATE_WALL: Rect = [SKATE[0] + 0.3, SKATE[3] + 0.15, SKATE[2] - 0.3, SKATE[3] + 0.55];
export const SKATE_WALL_H = 0.42;
export const BIN: Pt = [SKATE[2] - 0.45, (QUARTER[3] + FUNBOX[1]) / 2];
export const BIN_R = 0.22;

/** The panels sprayed with made-up shapes (no words): the quarter pipe's back (facing north) and the funbox's sides */
export interface Panel {
  id: string;
  /** Its bottom edge's ends on the ground, the way it faces (out of the concrete), its height */
  a: Pt;
  b: Pt;
  n: Pt;
  h: number;
}
export const PANELS: Panel[] = [
  { id: 'quarter', a: [QUARTER[0], QUARTER[1]], b: [QUARTER[2], QUARTER[1]], n: [0, -1], h: 1.1 },
  { id: 'funbox-w', a: [FUNBOX[0], FUNBOX[1]], b: [FUNBOX[0], FUNBOX[3]], n: [-1, 0], h: 0.5 },
  { id: 'funbox-e', a: [FUNBOX[2], FUNBOX[1]], b: [FUNBOX[2], FUNBOX[3]], n: [1, 0], h: 0.5 },
];
export const SPRAY_COLOURS = ['#ff3d8b', '#2aabee', '#ffd23f', '#7cf05a', '#b04fc4', '#ff7a2f'];
export interface Spray {
  panel: string;
  /** Its middle along the panel (from `a`) and up it, its size, its shape, its colour (`SPRAY_COLOURS`), turned by */
  u: number;
  v: number;
  r: number;
  kind: 'blob' | 'star' | 'bolt' | 'ring';
  colour: number;
  turn: number;
}
/** The shapes, apart on each panel (their circles don't touch), inside it */
export const SPRAYS: Spray[] = (() => {
  const r = rng(733);
  const out: Spray[] = [];
  const kinds: Spray['kind'][] = ['blob', 'star', 'bolt', 'ring'];
  for (const p of PANELS) {
    const L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
    const want = Math.round(L * 1.1);
    for (let tries = 0, got = 0; tries < 200 && got < want; tries++) {
      const rad = Math.min(p.h * 0.42, 0.14 + r() * 0.3);
      const s: Spray = { panel: p.id, u: rad + r() * (L - 2 * rad), v: rad + 0.04 + r() * Math.max(0, p.h - 2 * rad - 0.08), r: rad, kind: kinds[Math.floor(r() * 4)], colour: Math.floor(r() * SPRAY_COLOURS.length), turn: r() * Math.PI * 2 };
      if (out.some((o) => o.panel === p.id && Math.hypot(o.u - s.u, o.v - s.v) < o.r + s.r + 0.03)) continue;
      out.push(s);
      got++;
    }
  }
  return out;
})();
/** A shape's outline in its panel's (u, v), round its middle */
export function sprayOutline(s: Spray): Pt[] {
  const pts: Pt[] = [];
  const add = (a: number, k: number) => pts.push([s.u + Math.cos(a + s.turn) * s.r * k, s.v + Math.sin(a + s.turn) * s.r * k]);
  if (s.kind === 'star') for (let i = 0; i < 10; i++) add((i / 10) * Math.PI * 2, i % 2 ? 0.45 : 1);
  else if (s.kind === 'bolt')
    for (const [x, y] of [[-0.3, 1], [0.35, 0.15], [0.05, 0.1], [0.3, -1], [-0.35, -0.15], [-0.05, -0.1]]) pts.push([s.u + (x * Math.cos(s.turn) - y * Math.sin(s.turn)) * s.r, s.v + (x * Math.sin(s.turn) + y * Math.cos(s.turn)) * s.r]);
  else {
    const r = rng(Math.round(s.u * 100 + s.v * 1000));
    for (let i = 0; i < 12; i++) add((i / 12) * Math.PI * 2, s.kind === 'ring' ? 1 : 0.72 + r() * 0.28);
  }
  return pts;
}
/** Wheel marks on the flat concrete, clear of the bowl, the ramps, the ledge and the bin */
export const SCUFFS: { at: Pt; len: number; turn: number }[] = (() => {
  const r = rng(907);
  const out: { at: Pt; len: number; turn: number }[] = [];
  const clear = (p: Pt) => ![BOWL, QUARTER, FUNBOX, LEDGE].some((q) => p[0] > q[0] - 0.4 && p[0] < q[2] + 0.4 && p[1] > q[1] - 0.4 && p[1] < q[3] + 0.4) && Math.hypot(p[0] - BIN[0], p[1] - BIN[1]) > 0.8;
  for (let tries = 0; tries < 300 && out.length < 18; tries++) {
    const at: Pt = [SKATE[0] + 0.6 + r() * (SKATE[2] - SKATE[0] - 1.2), SKATE[1] + 0.6 + r() * (SKATE[3] - SKATE[1] - 1.2)];
    const len = 0.5 + r() * 1.1;
    const turn = r() * Math.PI;
    const ends: Pt[] = [-1, 1].map((k): Pt => [at[0] + (Math.cos(turn) * len * k) / 2, at[1] + (Math.sin(turn) * len * k) / 2]);
    if (![at, ...ends].every(clear)) continue;
    out.push({ at, len, turn });
  }
  return out;
})();

/* ---------- The playground ---------- */

const SWING_Z = (SWINGS[1] + SWINGS[3]) / 2;
/** The swings' seats (on chains from the bar, 1.5 up), each with a kid on it */
export const SWING_SEATS: Pt[] = [
  [SWINGS[0] + 0.95, SWING_Z],
  [SWINGS[2] - 0.95, SWING_Z],
];
export const SEAT_Y = 0.5;
export const BAR_Y = 1.55;
/** A roundabout and a spring rider on the bark */
export const ROUNDABOUT = { at: [PLAYGROUND[0] + 2.0, PLAYGROUND[3] - 1.45] as Pt, r: 0.75 };
export const RIDER: Pt = [PLAYGROUND[2] - 1.9, PLAYGROUND[1] + 1.4];
/** A low railing round it, 0.4 out from the bark, its gate on the east side towards the pitch (open: a gap) */
export const RAIL_RECT: Rect = [PLAYGROUND[0] - 0.4, PLAYGROUND[1] - 0.4, PLAYGROUND[2] + 0.4, PLAYGROUND[3] + 0.4];
export const RAIL_H = 0.6;
export const PLAY_GATE = { x: RAIL_RECT[2], z0: PLAYGROUND[1] + 2.6, z1: PLAYGROUND[1] + 3.8 };
/** The railing's runs, the gate's gap left out */
export function railRuns(): [Pt, Pt][] {
  const [x0, z0, x1, z1] = RAIL_RECT;
  return [
    [[x0, z0], [x1, z0]],
    [[x1, z0], [x1, PLAY_GATE.z0]],
    [[x1, PLAY_GATE.z1], [x1, z1]],
    [[x1, z1], [x0, z1]],
    [[x0, z1], [x0, z0]],
  ];
}
/** A parent's bench inside, along its south side, facing in (north) */
export const PARENT_BENCH: Rect = [PLAYGROUND[2] - 2.6, PLAYGROUND[3] - 0.45, PLAYGROUND[2] - 1.2, PLAYGROUND[3] - 0.05];
export const SLIDE_FOOT: Pt = [SLIDE[2] + 0.35, (SLIDE[1] + SLIDE[3]) / 2];

/* ---------- Solids (on the ground: lifted with it, solids.ts; joined by recdress3d.ts on the main thread) ---------- */

const thin = (a: Pt, c: Pt, h: number, w = 0.06): Box => [Math.min(a[0], c[0]) - w / 2, Math.min(a[1], c[1]) - w / 2, Math.max(a[0], c[0]) + w / 2, Math.max(a[1], c[1]) + w / 2, h];
export const REC_DRESS_SOLIDS: Box[] = [
  [...VERANDA_BENCH, 0.45],
  [...KIT_BAG, 0.28],
  [HATCH.x - HATCH.w / 2 - 0.05, PZ1, HATCH.x + HATCH.w / 2 + 0.05, PZ1 + HATCH.counter, HATCH.y0],
  // (the goals' nets: their backs and sides, the mouth open)
  ...GOALS.flatMap((g): Box[] => {
    const s = netDir(g);
    const back = g.at[0] + s * NET.depth;
    const h = g.h * NET.back;
    return [thin([back, g.at[1] - g.w / 2], [back, g.at[1] + g.w / 2], h), thin([g.at[0], g.at[1] - g.w / 2], [back, g.at[1] - g.w / 2], h), thin([g.at[0], g.at[1] + g.w / 2], [back, g.at[1] + g.w / 2], h)];
  }),
  [...LEDGE, LEDGE_H],
  [...SKATE_WALL, SKATE_WALL_H],
  [BIN[0] - BIN_R, BIN[1] - BIN_R, BIN[0] + BIN_R, BIN[1] + BIN_R, 0.6],
  [ROUNDABOUT.at[0] - ROUNDABOUT.r, ROUNDABOUT.at[1] - ROUNDABOUT.r, ROUNDABOUT.at[0] + ROUNDABOUT.r, ROUNDABOUT.at[1] + ROUNDABOUT.r, 0.6],
  [RIDER[0] - 0.3, RIDER[1] - 0.15, RIDER[0] + 0.3, RIDER[1] + 0.15, 0.6],
  ...railRuns().map(([a, c]) => thin(a, c, RAIL_H)),
  [...PARENT_BENCH, 0.45],
];

/* ---------- Its people (the crowd's spare slots, when the village's chunk loads: life.ts `addPeople()`) ---------- */

/** Standing or sitting about (life.ts `Idle`: ry 0 faces +z); by day */
const byDay = (h: number) => h >= 8 && h < 20;
export const REC_IDLE: Idle[] = [
  // At the tea hatch: two waiting
  { x: HATCH.x - 0.2, z: PZ1 + 0.75, ry: Math.PI, act: 'queue', when: byDay },
  { x: HATCH.x + 0.75, z: PZ1 + 1.1, ry: Math.PI - 0.5, act: 'chat', when: byDay },
  // The skate park: two on its wall, one watching the bowl
  { x: SKATE[0] + 3.0, z: (SKATE_WALL[1] + SKATE_WALL[3]) / 2, y: G + SKATE_WALL_H, ry: Math.PI, act: 'sit', when: byDay },
  { x: SKATE[0] + 3.9, z: (SKATE_WALL[1] + SKATE_WALL[3]) / 2, y: G + SKATE_WALL_H, ry: Math.PI, act: 'sit', when: byDay },
  { x: (BOWL[0] + BOWL[2]) / 2, z: BOWL[1] - 0.55, ry: 0, act: 'look', when: byDay },
  // A parent on the playground's bench
  { x: (PARENT_BENCH[0] + PARENT_BENCH[2]) / 2, z: (PARENT_BENCH[1] + PARENT_BENCH[3]) / 2, y: G + 0.45, ry: Math.PI, act: 'sit', when: byDay },
].map((p) => ({ ...p, y: p.y ?? G }) as Idle);

/** On the move or playing: the kickabout (round each half, a keeper in each goal), kids on the swings, one at the slide */
export const REC_MOVERS: ParkPerson[] = (() => {
  const out: ParkPerson[] = [];
  const halves: Rect[] = [
    [X0, Z0, XM, Z1],
    [XM, Z0, X1, Z1],
  ];
  halves.forEach((h, k) => {
    const loop = loopOf(h, 2.6);
    const n = k === 0 ? 2 : 3;
    for (let i = 0; i < n; i++) out.push(runner(`rec-run-${k}-${i}`, loop, i / n + k * 0.17, KID_RUN, KID, i === n - 1));
  });
  GOALS.forEach((g, k) => {
    const s = netDir(g);
    out.push(still(`rec-keeper-${k}`, g.at[0] - s * 0.8, g.at[1], s > 0 ? -Math.PI / 2 : Math.PI / 2, 'look', KID, k === 1, G));
  });
  SWING_SEATS.forEach(([x, z], k) => out.push(still(`rec-swing-${k}`, x, z, 0, 'swing', KID, k === 1, G + SEAT_Y)));
  out.push(still('rec-slide', SLIDE_FOOT[0], SLIDE_FOOT[1], -Math.PI / 2, 'look', KID, true, G));
  return out;
})();

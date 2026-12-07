/*
 * The community centre done up (docs/centre-plan.md, the owner's ask, 2026-12-07): open again, no longer derelict.
 * Its windows and doors glazed (in the openings the plywood covered), two windows down one side, a sign board, a
 * canopy and lamp over the door; the front garden paved as a forecourt level with the floor, a bike rack, a bench,
 * planters and a noticeboard; a mural on the other side wall, bins round the back; and its people. DOM-free,
 * drawing-only but for the solids and the people (centredress3d.ts draws it, in the village's lazy chunk; the solids
 * are joined and the people added there, on the main thread), tested in tests/centredress.test.ts.
 *
 * Everything's in the lot's own frame, as council3d.ts draws the hall (`frameOf()`): `x` across its front (+x the
 * lot's `[nz, -nx]`), `z` out from its front wall (the wall at 0, its back at -`CENTRE.depth`), `y` up from its floor
 * (`base`). `world()` gives a point in the world; the people's heights are the world's.
 */
import { CENTRE, COMMUNITY_CENTRE, type Lot } from './council';
import type { ParkPerson } from './parklife';
import type { Idle } from './landmarks';
import type { Box } from './solids';
import type { Pt } from './south';

/** The hall (council.ts lays one; never none in this world: tested) */
export const HALL: Lot = COMMUNITY_CENTRE!;
export const HALF_W = HALL.w / 2;
export const DEPTH = CENTRE.depth;
export const EAVES = CENTRE.eaves;

/** A point in the lot's frame, in the world */
export function world(x: number, z: number): Pt {
  const [nx, nz] = HALL.face;
  return [HALL.at[0] + nz * x + nx * z, HALL.at[1] - nx * x + nz * z];
}
/** A heading in the lot's frame (0 out of the front, +PI/2 towards +x) as the world's (0 is +z, PI / 2 is +x) */
export function heading(a: number) {
  const [nx, nz] = HALL.face;
  const d: Pt = [nz * Math.sin(a) + nx * Math.cos(a), -nx * Math.sin(a) + nz * Math.cos(a)];
  return Math.atan2(d[0], d[1]);
}

/* ---------- Phase 1: the hall reopened ---------- */

/** An opening on a wall: across it (`u`, from its middle), its sill and head over the floor, its width */
export interface Opening {
  u: number;
  y0: number;
  y1: number;
  w: number;
}
/** The front's four windows and its door: where council3d.ts boarded them */
export const FRONT_WINDOWS: Opening[] = [-4.5, -2.5, 2.5, 4.5].map((u) => ({ u, y0: 0.9, y1: 2.2, w: 1.4 }));
export const DOOR: Opening = { u: 0, y0: 0.04, y1: 2.2, w: 2.0 };
/** The side the mural's on (-1: the -x wall, 1: the +x), the windows on the other */
export const MURAL_SIDE: -1 | 1 = -1;
/** The side windows, along that wall from its front (`u` is -z here, out from the front wall's line) */
export const SIDE_WINDOWS: Opening[] = [1.8, 4.6].map((u) => ({ u, y0: 0.9, y1: 2.2, w: 1.3 }));
/** The sign board over the door, the canopy under it, the lamp under that */
export const SIGN = { w: 4.2, y0: 2.42, y1: 2.86 };
export const CANOPY = { w: 3.0, out: 1.15, y: 2.3, t: 0.08 };
export const LAMP = { y: CANOPY.y - 0.12, z: 0.6 };
/** The hall's made-up name, on its board */
export const HALL_NAME = 'FENNEL WAY CENTRE';

/* ---------- Phase 2: the front ---------- */

/** The forecourt: across the front garden (council.ts's `front`), its top level with the floor */
export const FORECOURT = { x0: -HALF_W, x1: HALF_W, z0: 0, z1: CENTRE.front, top: 0.02 };
/** The bike rack's hoops (out from the wall), the bench under a window, the planters, the noticeboard on the wall */
export const HOOPS: Pt[] = [3.4, 4.3, 5.2].map((x): Pt => [x, 1.55]);
export const HOOP = { len: 0.7, h: 0.8 };
export const BENCH = { x: -4.6, z: 0.45, w: 1.3, d: 0.42, seat: 0.45 };
export const PLANTERS: Pt[] = [
  [-5.65, 0.45],
  [-3.5, 0.45],
];
export const PLANTER_R = 0.32;
export const BOARD = { u: -1.4, w: 0.62, y0: 1.05, y1: 1.85 };
/** The cards on the noticeboard (no words): across its face (-1..1) and up it (0..1) */
export const CARDS: { u: number; v: number; w: number; h: number; tilt: number; colour: string }[] = [
  { u: -0.55, v: 0.75, w: 0.16, h: 0.12, tilt: 0.06, colour: '#ffd84a' },
  { u: 0.05, v: 0.78, w: 0.2, h: 0.14, tilt: -0.08, colour: '#8fd3ff' },
  { u: 0.55, v: 0.72, w: 0.14, h: 0.18, tilt: 0.04, colour: '#ff8fb1' },
  { u: -0.4, v: 0.32, w: 0.22, h: 0.16, tilt: -0.05, colour: '#f4e9c8' },
  { u: 0.3, v: 0.3, w: 0.16, h: 0.13, tilt: 0.09, colour: '#b7f08a' },
];
/** The way in: a lane from the forecourt's front to the door, kept clear */
export const WAY_IN = { x0: -DOOR.w / 2 - 0.1, x1: DOOR.w / 2 + 0.1, z0: 0, z1: CENTRE.front };

/* ---------- Phase 3: the sides and back ---------- */

/** The mural: bright made-up shapes (no words) on the mural side's wall, `u` back from the front, `v` up */
export const MURAL_SHAPES: { kind: 'disc' | 'ring' | 'star' | 'wave'; u: number; v: number; r: number; colour: string }[] = [
  { kind: 'wave', u: 3.5, v: 0.55, r: 3.2, colour: '#2aabee' },
  { kind: 'disc', u: 1.4, v: 1.9, r: 0.55, colour: '#ffd84a' },
  { kind: 'ring', u: 2.9, v: 1.75, r: 0.45, colour: '#ff6fae' },
  { kind: 'star', u: 4.4, v: 2.05, r: 0.42, colour: '#ffffff' },
  { kind: 'disc', u: 5.6, v: 1.5, r: 0.5, colour: '#7ad66a' },
  { kind: 'ring', u: 0.7, v: 1.0, r: 0.3, colour: '#f2833a' },
  { kind: 'star', u: 6.2, v: 2.35, r: 0.28, colour: '#ffd84a' },
];
/** Wheelie bins round the back, by the mural side's corner */
export const BINS: Pt[] = [
  [MURAL_SIDE * (HALF_W - 0.5), -DEPTH - 0.55],
  [MURAL_SIDE * (HALF_W - 1.2), -DEPTH - 0.55],
];
export const BIN_SIZE = { w: 0.58, d: 0.7, h: 1.05 };

/* ---------- Solids ---------- */

/** A box square to the world round the given corners in the lot's frame, `h` tall over the floor */
function boxOf(pts: Pt[], h: number): Box {
  const w = pts.map(([x, z]) => world(x, z));
  return [Math.min(...w.map((p) => p[0])), Math.min(...w.map((p) => p[1])), Math.max(...w.map((p) => p[0])), Math.max(...w.map((p) => p[1])), h];
}
const around = ([x, z]: Pt, hx: number, hz: number): Pt[] => [
  [x - hx, z - hz],
  [x + hx, z - hz],
  [x + hx, z + hz],
  [x - hx, z + hz],
];
/** The rack, bench, planters and bins (the hall's floor level with the land: not lifted, `base` added) */
export const CENTRE_DRESS_SOLIDS: Box[] = [
  boxOf(around([(HOOPS[0][0] + HOOPS[2][0]) / 2, HOOPS[0][1]], (HOOPS[2][0] - HOOPS[0][0]) / 2 + 0.05, HOOP.len / 2), HALL.base + HOOP.h),
  boxOf(around([BENCH.x, BENCH.z], BENCH.w / 2, BENCH.d / 2), HALL.base + BENCH.seat + 0.35),
  ...PLANTERS.map((p) => boxOf(around(p, PLANTER_R, PLANTER_R), HALL.base + 0.6)),
  ...BINS.map((p) => boxOf(around(p, BIN_SIZE.w / 2, BIN_SIZE.d / 2), HALL.base + BIN_SIZE.h)),
];

/* ---------- Phase 4: its people ---------- */

/** By day into the evening (its classes): nine till nine */
const open = (h: number) => h >= 9 && h < 21;
/** On the forecourt: the floor's level and its paving's */
const ON_FORECOURT = HALL.base + FORECOURT.top;
const person = (x: number, z: number, a: number, act: Idle['act'], y = ON_FORECOURT): Idle => {
  const [wx, wz] = world(x, z);
  return { x: wx, z: wz, ry: heading(a), act, when: open, y };
};
export const CENTRE_IDLE: Idle[] = [
  // Two chatting by the door, to its side (the way in clear), facing each other
  person(1.75, 1.0, Math.atan2(0.7, 0.55), 'chat'),
  person(2.45, 1.55, Math.atan2(-0.7, -0.55), 'chat'),
  // One at the bike rack, by the end hoop
  person(HOOPS[2][0] + 0.55, HOOPS[2][1] + 0.1, -Math.PI / 2, 'look'),
  // One sat on the bench
  person(BENCH.x, BENCH.z + 0.08, 0, 'sit', ON_FORECOURT + BENCH.seat),
  // One reading the noticeboard (facing the wall)
  person(BOARD.u, 0.55, Math.PI, 'look'),
];

/** Walking from the door to the rack and back, a pause at each end */
const PATH: Pt[] = [
  [0.3, 0.7],
  [1.0, 2.05],
  [2.9, 2.2],
];
const PACE = 0.45;
const LEGS = PATH.slice(1).map((p, i) => Math.hypot(p[0] - PATH[i][0], p[1] - PATH[i][1]));
export const WALK_LEN = LEGS.reduce((a, b) => a + b, 0);
/** The point `s` along the walk (in the lot's frame) and the way it heads */
export function walkAt(s: number): { p: Pt; dir: Pt } {
  let d = Math.max(0, Math.min(WALK_LEN, s));
  for (let i = 0; i < LEGS.length; i++) {
    if (d <= LEGS[i] || i === LEGS.length - 1) {
      const [a, b] = [PATH[i], PATH[i + 1]];
      const k = Math.min(1, d / LEGS[i]);
      return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], dir: [(b[0] - a[0]) / LEGS[i], (b[1] - a[1]) / LEGS[i]] };
    }
    d -= LEGS[i];
  }
  return { p: PATH[0], dir: [1, 0] };
}
export const CENTRE_MOVERS: ParkPerson[] = [
  {
    id: 'centre-walker',
    trim: true,
    at(t, out) {
      const leg = WALK_LEN / PACE;
      const pause = 5;
      const k = t % (2 * (leg + pause));
      const back = k >= leg + pause;
      const q = back ? k - leg - pause : k;
      const s = back ? WALK_LEN - Math.min(q, leg) * PACE : Math.min(q, leg) * PACE;
      const { p, dir } = walkAt(s);
      const still = q >= leg;
      const [wx, wz] = world(p[0], p[1]);
      const a = Math.atan2(back ? -dir[0] : dir[0], back ? -dir[1] : dir[1]);
      out.x = wx;
      out.z = wz;
      out.ry = heading(a);
      out.y = ON_FORECOURT;
      out.clip = still ? 'look' : 'walk';
      out.speed = still ? 0 : PACE;
      return out;
    },
  },
];

/*
 * The village's corner shops done up (docs/shops-plan.md, the owner's ask, 2026-12-07): each front redrawn at a
 * person's height (a stall riser, the lit window, a glazed door, the fascia and sign raised over them, an awning, a lamp
 * over the door), a stand of fruit and veg and a rack of papers under the window, an ice-cream A-board, a bin, a bike
 * leant on a side wall, and people popping in and out. DOM-free, drawing-only but for the solids and the people
 * (shopdress3d.ts draws it, in the village's lazy chunk; the solids are joined and the people added there, on the main
 * thread), tested in tests/shopdress.test.ts.
 *
 * Worked out for any shop the street plan lays (the wide world lays others): which side has room for the bike, whether
 * the shop stands on its own apron (off the road: council.ts `SHOP_PATHS`) or at a pavement, the door's side. All in
 * each shop's own frame, as council3d.ts draws it (`frameOf()`): `x` across its front (+x the lot's `[nz, -nx]`), `z`
 * out from its front wall, `y` up from its floor (`base`). `world()` gives a point in the world; the people's heights
 * are the world's.
 */
import { BUNGALOW, BUNGALOWS, CENTRE, COMMUNITY_CENTRE, CORNER, CORNER_SHOPS, COUNCIL_SOLIDS, SEMI, SEMIS, SHOP_PATHS, lotRing, type CornerShop } from './council';
import { inside } from './streetfaces';
import { SOUTH_STREETS, type Pt } from './south';
import { southLift } from './southground';
import { plotSolids } from './villageplots';
import { FRONT_SOLIDS } from './semidress';
import type { ParkPerson } from './parklife';
import type { Idle } from './landmarks';
import type { Box } from './solids';

/** A point in a shop's frame, in the world */
export function world(s: CornerShop, x: number, z: number): Pt {
  const [nx, nz] = s.face;
  return [s.at[0] + nz * x + nx * z, s.at[1] - nx * x + nz * z];
}
/** A world point in a shop's frame */
export function local(s: CornerShop, [x, z]: Pt): Pt {
  const [nx, nz] = s.face;
  const [dx, dz] = [x - s.at[0], z - s.at[1]];
  return [dx * nz - dz * nx, dx * nx + dz * nz];
}
/** A heading in a shop's frame (0 out of the front, +PI/2 towards +x) as the world's (0 is +z, PI / 2 is +x) */
export function heading(s: CornerShop, a: number) {
  const [nx, nz] = s.face;
  return Math.atan2(nz * Math.sin(a) + nx * Math.cos(a), -nx * Math.sin(a) + nz * Math.cos(a));
}

/* ---------- The front (the same for every shop, across its width) ---------- */

/** Heights up the front: the stall riser, the glass's top, the door's, the fascia (the sign on it), the awning */
export const FRONT = { riser: 0.42, glass: 1.86, door: 1.9, fascia: [1.97, 2.37] as [number, number], height: 2.6 };
export const AWNING = { y: 1.95, drop: 0.14, out: 0.62 };
/** The door: its width, and how far in from the corner its middle stands */
export const DOOR_W = 0.9;
const DOOR_IN = 0.7;
/** The papers' rack, the fruit stand, the bin: across the front (`w`), out (`d`), tall (`h`) */
export const STAND = { w: 1.4, d: 0.34, h: 0.82 };
export const RACK = { w: 0.6, d: 0.28, h: 0.95 };
export const BIN = { r: 0.19, h: 0.74 };
export const BOARD = { w: 0.46, d: 0.34, h: 0.78 };
export const BIKE = { len: 1.04, lean: 0.14 };
/** How far back the bike's front wheel stands (the shops' back yards walled from 1.9 back) */
const BIKE_AT = 0.35;
/** The fruit in the crates (made-up colours: oranges, apples, greens, lemons, plums) */
export const FRUIT = ['#f08a24', '#c8312f', '#7cc242', '#f2d03b', '#7b3f8c'];

/* ---------- Each shop's lay-out ---------- */

export interface ShopDress {
  shop: CornerShop;
  half: number;
  /** The side with room down it (-1: -x, 1: +x): the bike leant on its wall; the door at that end of the front */
  side: -1 | 1;
  /** Off the road on its own apron (its depth out from the front), or at a pavement (its clear depth to the kerb) */
  apron: boolean;
  room: number;
  /** The door's middle across the front; the window's span across it */
  door: number;
  window: [number, number];
  /** Under the window: the bin, the fruit stand, the papers (their middles across the front, `z` their middles out) */
  bin: Pt;
  stand: Pt;
  rack: Pt;
  /** The ice-cream board (its middle) and the bike (its wheels' middles along the side wall, out from it) */
  board: Pt;
  bike: [Pt, Pt];
  /** The street end of the way in, for the walker (the world's), and the walk to the door (the shop's frame) */
  walk: Pt[];
}

const SOLIDS: Box[] = [...COUNCIL_SOLIDS, ...plotSolids(), ...FRONT_SOLIDS];
const inBox = (b: Box, [x, z]: Pt, m: number) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
/** How near the middle of a street (less its half) a point is: under 0 on the road */
function kerbGap([x, z]: Pt) {
  let best = Infinity;
  for (const st of SOUTH_STREETS)
    for (let i = 1; i < st.pts.length; i++) {
      const [a, b] = [st.pts[i - 1], st.pts[i]];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const L = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L));
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - st.half);
    }
  return best;
}
/** A point clear of every building, fence and wall but its own shop's, and off the road */
function clear(s: CornerShop, p: Pt, m: number) {
  const ring = lotRing(s, 0.05, CORNER.depth + 0.05, 0.05);
  const own = (b: Box) => inside(ring, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]);
  return kerbGap(p) > m && SOLIDS.every((b) => own(b) || !inBox(b, p, m));
}

/** Every council lot with its front garden (the shops' first, in order): a neighbour's ground, not a yard */
const LOTS: Pt[][] = [
  ...CORNER_SHOPS.map((l) => lotRing(l, CORNER.front, CORNER.depth + CORNER.rear)),
  ...SEMIS.map((l) => lotRing(l, SEMI.front, SEMI.depth + SEMI.rear)),
  ...BUNGALOWS.map((l) => lotRing(l, BUNGALOW.front, BUNGALOW.depth + BUNGALOW.rear)),
  ...(COMMUNITY_CENTRE ? [lotRing(COMMUNITY_CENTRE, CENTRE.front, CENTRE.depth + CENTRE.rear)] : []),
];

/** A way kept off the shop (the path to an apron can clip its corner): points by the walls or the front's stands dropped, the corner gone round */
function roundCorner(way: Pt[], half: number): Pt[] {
  const by = ([x, z]: Pt) => z < 0.9 && Math.abs(x) < half + 0.4;
  const out: Pt[] = [];
  for (const p of way) {
    if (!by(p)) {
      out.push(p);
      continue;
    }
    const k = Math.sign(p[0]) || 1;
    const c: Pt = [k * (half + 0.5), 1.0];
    const last = out[out.length - 1];
    if (!last || Math.hypot(last[0] - c[0], last[1] - c[1]) > 1e-6) out.push(c);
  }
  return out;
}

function dressOf(s: CornerShop): ShopDress {
  const half = s.w / 2;
  // The side with room for a bike down its wall: how far back each side's clear along the bike's line, the deeper
  const depth = (k: -1 | 1) => {
    let d = 0.4;
    while (d < 3 && [0.1, 0.24, 0.4].every((o) => clear(s, world(s, k * (half + o), -d - 0.1), 0.03))) d += 0.1;
    return d;
  };
  // (and how wide: the bike in the wider of the sides it fits down, seen from the street; else the deeper side)
  const width = (k: -1 | 1) => {
    let o = 0.1;
    const free = (p: Pt) => clear(s, p, 0.03) && !LOTS.some((r) => r !== mine && inside(r, p));
    while (o < 2 && free(world(s, k * (half + o + 0.1), -BIKE_AT - BIKE.len / 2))) o += 0.1;
    return o;
  };
  const mine = LOTS[CORNER_SHOPS.indexOf(s)];
  const fits = ([-1, 1] as const).filter((k) => depth(k) >= BIKE_AT + BIKE.len + 0.35);
  const side: -1 | 1 = fits.length === 2 ? (width(-1) > width(1) + 0.05 ? -1 : 1) : fits.length ? fits[0] : depth(-1) > depth(1) + 0.05 ? -1 : 1;
  // Off the road on its apron (council.ts `SHOP_PATHS`: its path from the door's front, 1.6 out)
  const door16 = world(s, 0, 1.6);
  const path = SHOP_PATHS.find((f) => Math.hypot(f.path[0][0] - door16[0], f.path[0][1] - door16[1]) < 0.05);
  const apron = !!path;
  // (at a pavement: the clear depth in front to the kerb, the least along the front)
  const gap = Math.min(...[-half, 0, half].map((x) => kerbGap(world(s, x, 0))));
  const deep = apron ? 2.4 : Math.max(0.6, gap);
  const door = side * (half - DOOR_IN);
  const window: [number, number] = side > 0 ? [-half + 0.25, door - DOOR_W / 2 - 0.1] : [door + DOOR_W / 2 + 0.1, half - 0.25];
  // Under the window from its far end in: the bin, the fruit, the papers
  const far = -side * half;
  const z = (d: number) => d / 2 + 0.05;
  const bin: Pt = [far + side * 0.32, z(BIN.r * 2)];
  const stand: Pt = [far + side * (0.62 + STAND.w / 2), z(STAND.d)];
  const rack: Pt = [far + side * (0.62 + STAND.w + 0.18 + RACK.w / 2), z(RACK.d)];
  // The ice-cream board: out on the apron by the door, or at the pavement in the side's mouth, out of the way past
  const board: Pt = apron ? [door + side * 0.9, 1.7] : [side * (half + 0.42), BOARD.d / 2 + 0.05];
  const bx = side * (half + 0.24);
  const bike: [Pt, Pt] = [
    [bx, -BIKE_AT],
    [bx, -BIKE_AT - BIKE.len],
  ];
  // The walker's way: up the path from the street (its far end), or along the pavement from beyond the far end
  const atDoor: Pt = [door, 0.35];
  const walk: Pt[] = apron
    ? [...roundCorner([...path!.path].reverse().map((p) => local(s, p)), half), [door * 0.5, 1.25], [door, 0.9], atDoor]
    : [[-side * (half + 1.4), Math.min(0.75, deep - 0.3)], [door, Math.min(0.75, deep - 0.3)], atDoor];
  return { shop: s, half, side, apron, room: deep, door, window, bin, stand, rack, board, bike, walk };
}
export const SHOP_DRESS: ShopDress[] = CORNER_SHOPS.map(dressOf);

/* ---------- Solids ---------- */

/** A box square to the world round the given corners in a shop's frame, `h` tall over its floor */
function boxOf(s: CornerShop, pts: Pt[], h: number): Box {
  const w = pts.map(([x, z]) => world(s, x, z));
  return [Math.min(...w.map((p) => p[0])), Math.min(...w.map((p) => p[1])), Math.max(...w.map((p) => p[0])), Math.max(...w.map((p) => p[1])), s.base + h];
}
const around = ([x, z]: Pt, hx: number, hz: number): Pt[] => [
  [x - hx, z - hz],
  [x + hx, z - hz],
  [x + hx, z + hz],
  [x - hx, z + hz],
];
/** The bin, the stand, the rack, the board and the bike (the shops' floors level with the land: not lifted, `base` added) */
export const SHOP_DRESS_SOLIDS: Box[] = SHOP_DRESS.flatMap((d) => {
  const s = d.shop;
  return [
    boxOf(s, around(d.bin, BIN.r, BIN.r), BIN.h),
    boxOf(s, around(d.stand, STAND.w / 2, STAND.d / 2), STAND.h),
    boxOf(s, around(d.rack, RACK.w / 2, RACK.d / 2), RACK.h),
    boxOf(s, around(d.board, BOARD.w / 2, BOARD.d / 2), BOARD.h),
    boxOf(s, around([d.bike[0][0], (d.bike[0][1] + d.bike[1][1]) / 2], 0.14, (BIKE.len + 0.6) / 2), 0.95),
  ];
});

/* ---------- Its people ---------- */

/** Open seven till nine */
const open = (h: number) => h >= 7 && h < 21;
/** On the land: the slab and its lift */
export const footY = ([x, z]: Pt) => 0.15 + southLift(x, z);
function person(d: ShopDress, x: number, z: number, a: number, act: Idle['act']): Idle {
  const p = world(d.shop, x, z);
  return { x: p[0], z: p[1], ry: heading(d.shop, a), act, when: open, y: footY(p) };
}
export const SHOP_IDLE: Idle[] = SHOP_DRESS.flatMap((d) => {
  // Someone browsing the fruit, facing it
  const list = [person(d, d.stand[0], d.stand[1] + STAND.d / 2 + (d.apron ? 0.5 : 0.32), Math.PI, 'look')];
  if (d.apron) {
    // Two chatting on the apron, on the far side from the door, facing each other
    const a: Pt = [-d.side * 0.7, 1.55];
    const b: Pt = [-d.side * 1.45, 1.95];
    list.push(person(d, a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1]), 'chat'), person(d, b[0], b[1], Math.atan2(a[0] - b[0], a[1] - b[1]), 'chat'));
  }
  return list;
});

/** The walk's legs, along a way in a shop's frame */
export function legsOf(walk: Pt[]) {
  const legs = walk.slice(1).map((p, i) => Math.hypot(p[0] - walk[i][0], p[1] - walk[i][1]));
  return { legs, len: legs.reduce((a, b) => a + b, 0) };
}
/** The point `s` along a way and the way it heads (in the shop's frame) */
export function alongWalk(walk: Pt[], s: number): { p: Pt; dir: Pt } {
  const { legs, len } = legsOf(walk);
  let d = Math.max(0, Math.min(len, s));
  for (let i = 0; i < legs.length; i++) {
    if (d <= legs[i] || i === legs.length - 1) {
      const [a, b] = [walk[i], walk[i + 1]];
      const L = legs[i] || 1;
      const k = Math.min(1, d / L);
      return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], dir: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] };
    }
    d -= legs[i];
  }
  return { p: walk[0], dir: [0, -1] };
}
/** The walker's pace, the wait at the street end, the time inside */
export const PACE = 0.5;
export const WAIT = 6;
export const INSIDE = 14;
/** Out of the world (inside the shop) */
export const AWAY = -1e5;
export const SHOP_MOVERS: ParkPerson[] = SHOP_DRESS.map((d, i) => {
  const { len } = legsOf(d.walk);
  const leg = len / PACE;
  const cycle = 2 * leg + WAIT + INSIDE;
  return {
    id: `shop-walker-${i}`,
    trim: true,
    at(t, out) {
      // In: walk up to the door; inside a while; out: walk back; a wait at the street end
      const k = (t + i * 17) % cycle;
      if (k >= leg && k < leg + INSIDE) {
        out.x = AWAY;
        out.z = AWAY;
        out.clip = 'look';
        out.speed = 0;
        return out;
      }
      const back = k >= leg + INSIDE;
      const q = back ? k - leg - INSIDE : k;
      const waiting = q >= leg;
      const s = back ? (waiting ? 0 : len - q * PACE) : q * PACE;
      const { p, dir } = alongWalk(d.walk, s);
      const [wx, wz] = world(d.shop, p[0], p[1]);
      out.x = wx;
      out.z = wz;
      out.ry = heading(d.shop, Math.atan2(back ? -dir[0] : dir[0], back ? -dir[1] : dir[1]));
      out.y = footY([wx, wz]);
      out.clip = waiting ? 'look' : 'walk';
      out.speed = waiting ? 0 : PACE;
      return out;
    },
  };
});

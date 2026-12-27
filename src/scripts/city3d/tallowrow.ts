/*
 * Tallow Row (docs/lot9-story-plan.md Phase 2): the street the city was built on top of, under Lot 9. Where it runs,
 * its house fronts, its lamps and what's solid on it. DOM-free, tested in tests/tallowrow.test.ts; drawn by
 * tallowrow3d.ts, walked through the kit for what's below ground (underground.ts, dug into `UNDER` with the Row's own
 * chunk, so none of it is in the boot).
 *
 * - Everything on it is placed by **how far along it is** (`s`, from the stairs' foot west), **how far across** (`u`,
 *   the right hand side + on the way in, north) and its height over the cobbles: `spot()` turns that into the world.
 * - It bends gently, so the far end's never in sight from the stairs.
 * - The last lamp's out till he lights it (Phase 3): then every window's lit too (`ALL_LIT`), and there are more of its
 *   people about (`FOLK`). The end's a bricked-up arch with a line of light under it.
 */
import { CARAVAN } from './lot9story';
import { straight, type Box, type Passage, type Pt } from './underground';

/** The cobbles, under the ground; the headroom the walk and its camera have; the vault's crown over the cobbles */
export const ROW_Y = -6.6;
export const ROW_HEAD = 2.75;
export const CROWN = 4.15;
/** Where the vault springs from, over the cobbles */
export const SPRING = 2.75;
/** Half the street: as he walks it, and wall to wall */
export const ROW_HALF = 2.12;
export const WALL = 2.5;
/** The cobbles' half; past it the flagstones to the fronts */
export const COBBLES = 1.45;
/** From the stairs' foot to the arch */
export const ROW_LEN = 60;
/** The way it goes at the stairs' foot (from +x towards +z), and how far round it has bent by the arch */
const START = (163 * Math.PI) / 180;
const BEND = (42 * Math.PI) / 180;
const TURN = BEND / ROW_LEN;
/** The stairs' foot: under the caravan, a little west of its door */
export const FOOT: Pt = [CARAVAN.door[0] - 3.4, CARAVAN.door[1] + 0.4];

/** The street's way at `s` (radians, from +x towards +z) */
export const headingAt = (s: number) => START + TURN * s;
/** `s` along the Row and `u` across it, in the world */
export function spot(s: number, u = 0): Pt {
  const h = headingAt(s);
  const x = FOOT[0] + (Math.sin(h) - Math.sin(START)) / TURN;
  const z = FOOT[1] - (Math.cos(h) - Math.cos(START)) / TURN;
  return [x - Math.sin(h) * u, z + Math.cos(h) * u];
}
/** Where x, z is along the Row and across it */
export function alongRow(x: number, z: number): { s: number; u: number } {
  // (the bend's middle, and the angle round it)
  const cx = FOOT[0] - Math.sin(START) / TURN;
  const cz = FOOT[1] + Math.cos(START) / TURN;
  const r = Math.hypot(x - cx, z - cz);
  let h = Math.atan2(x - cx, -(z - cz));
  while (h < START - Math.PI) h += Math.PI * 2;
  while (h > START + Math.PI) h -= Math.PI * 2;
  return { s: (h - START) / TURN, u: 1 / TURN - r };
}
/** Is (x, y, z) down in the Row (`m` past its walls and ends): what's drawn there, and whether the city over it is */
export function inRow(x: number, y: number, z: number, m = 0) {
  if (y > ROW_Y + CROWN + 0.3 || y < ROW_Y - 1) return false;
  const { s, u } = alongRow(x, z);
  return Math.abs(u) < WALL + m && s > -STAIRS.n * STAIRS.run - 1 - m && s < ROW_LEN + 1 + m;
}
/** The yaw (walk.ts) that looks along the Row at `s`, or back up it */
export const yawAt = (s: number, back = false) => {
  const h = headingAt(s);
  return back ? Math.atan2(Math.cos(h), Math.sin(h)) : Math.atan2(-Math.cos(h), -Math.sin(h));
};

/* ---------- The stairs ---------- */

/** The stairs up from the Row's foot (drawn, not walked: the way up's a fade): the steps, and their width's half */
export const STAIRS = { n: 17, run: 0.3, rise: 0.21, half: 0.8 } as const;
/** Where he's put, coming down, and where the way up is */
export const ARRIVE = { s: 1.25 };
export const UP_AT: Pt = spot(0.35);
export const arrival = () => {
  const [x, z] = spot(ARRIVE.s);
  return { x, z, y: ROW_Y, yaw: yawAt(ARRIVE.s) };
};
/** Where he comes out of the caravan, on its step, his back to its door */
export const OUT = { x: CARAVAN.door[0] + 0.85, z: CARAVAN.door[1], y: CARAVAN.porchY, yaw: -Math.PI / 2 };

/* ---------- The lamps ---------- */

export interface RowLamp {
  s: number;
  side: 1 | -1;
}
/** How high the light is over the cobbles, and how far across the posts stand */
export const LAMP_H = 1.72;
export const LAMP_U = 1.68;
/** The gas lamps, down one side then the other; the last of them is out */
export const LAMPS: readonly RowLamp[] = [3, 10.5, 18, 25.5, 33, 40.5, 48, 55.5].map((s, i) => ({ s, side: i % 2 ? -1 : 1 }));
export const LAST = LAMPS.length - 1;
/** Each lamp's light as it is to walk (1 lit, 0 out) */
export const LIT: readonly number[] = LAMPS.map((_, i) => (i === LAST ? 0 : 1));
/** And once he's lit the last of them */
export const ALL_LIT: readonly number[] = LAMPS.map(() => 1);
/** Where he lights it from: in front of its post */
export const LAMP_AT: Pt = spot(LAMPS[LAST].s, LAMPS[LAST].side * (LAMP_U - 0.45));
/** The hook on its post, over the cobbles, and how far out it holds a lantern (towards the middle) */
export const HOOK = { y: 0.98, out: 0.15 };

/* ---------- The fronts ---------- */

export type FrontKind = 'house' | 'shop' | 'cinema';
export interface RowFront {
  kind: FrontKind;
  side: 1 | -1;
  s0: number;
  s1: number;
  /** Its front's height over the cobbles */
  h: number;
  /** Which of the paints, and its own seed */
  paint: number;
  seed: number;
  /** What's on its board (a row of the signs' picture) */
  sign?: RowSign;
  /** A pair of boots by its door: the last lamp's */
  boots?: boolean;
  /** Plants in its window box, and somebody waters them */
  box?: boolean;
}
export const ROW_SIGNS = ['TALLOW & TWINE', 'MORNING LOAF', 'GOOD SOLES', 'THE GLOWWORM', 'LAMP OFFICE', 'ODDS & ENDS'] as const;
export type RowSign = (typeof ROW_SIGNS)[number];
/** What stands down each side, from the stairs to the arch: a kind, its width, and what's on its board */
const ROW: Record<'right' | 'left', [FrontKind, number, RowSign?][]> = {
  right: [['house', 3.4], ['shop', 4.4, 'TALLOW & TWINE'], ['house', 3.2], ['house', 3.6], ['shop', 4.8, 'GOOD SOLES'], ['house', 3.4], ['house', 3.1], ['cinema', 6.2, 'THE GLOWWORM'], ['house', 3.5], ['house', 3.2], ['shop', 4.6, 'ODDS & ENDS'], ['house', 3.3], ['house', 3.6], ['house', 3.4]],
  left: [['house', 3.6], ['house', 3.2], ['shop', 4.6, 'MORNING LOAF'], ['house', 3.3], ['house', 3.7], ['house', 3.2], ['shop', 4.4, 'LAMP OFFICE'], ['house', 3.4], ['house', 3.5], ['house', 3.1], ['house', 3.6], ['house', 3.3], ['house', 3.7], ['house', 3.2], ['house', 3.4], ['house', 3.6]],
};
/** Between one front and the next: a strip of the brick behind */
const PARTY = 0.12;
export const FRONTS: readonly RowFront[] = (['right', 'left'] as const).flatMap((k) => {
  const list = ROW[k];
  const side = k === 'right' ? 1 : -1;
  const all = list.reduce((t, f) => t + f[1] + PARTY, 0);
  // (spread over the whole side: its fronts and the strips between them)
  const scale = (ROW_LEN - 1.4) / all;
  let s = 0.9;
  return list.map(([kind, w, sign], i): RowFront => {
    const s0 = s;
    s += (w + PARTY) * scale;
    const seed = (i * 37 + (side > 0 ? 11 : 5)) % 97;
    return { kind, side, s0, s1: s - PARTY * scale, h: kind === 'cinema' ? 2.72 : 2.2 + ((seed * 7) % 5) * 0.11, paint: (i * 3 + (side > 0 ? 0 : 4)) % 7, seed, sign, box: kind === 'house' && seed % 3 !== 0 };
  });
}).map((f, _, all) => {
  // (the boots: the house by the lamp that's out)
  const lamp = LAMPS[LAST];
  const by = all.filter((q) => q.side === lamp.side && q.kind === 'house').reduce((a, b) => (Math.abs((b.s0 + b.s1) / 2 - lamp.s) < Math.abs((a.s0 + a.s1) / 2 - lamp.s) ? b : a));
  return f === by ? { ...f, boots: true } : f;
});

/** Where a house's door and its window are along the Row */
export function doorAndWindow(f: RowFront) {
  const w = f.s1 - f.s0;
  const mid = (f.s0 + f.s1) / 2;
  const flip = f.seed % 2 ? 1 : -1;
  return { door: mid + flip * w * 0.25, window: mid - flip * w * 0.2, flip };
}

/* ---------- What stands on it ---------- */

export interface RowThing {
  kind: 'barrel' | 'crates' | 'bench' | 'cart' | 'can';
  s: number;
  u: number;
}
/** What's stood about, by the fronts, and swept round */
export const THINGS: readonly RowThing[] = [
  { kind: 'barrel', s: 6.6, u: 1.86 },
  { kind: 'crates', s: 13.4, u: -1.82 },
  { kind: 'bench', s: 22.6, u: 1.86 },
  { kind: 'can', s: 16.6, u: -1.95 },
  { kind: 'cart', s: 30, u: -1.62 },
  { kind: 'crates', s: 36.4, u: 1.84 },
  { kind: 'can', s: 43.2, u: 1.95 },
  { kind: 'bench', s: 44.6, u: -1.86 },
  { kind: 'barrel', s: 51.2, u: 1.86 },
];
/** Half how far each reaches: along the Row, across it, and its height (what's low he walks past: a watering can) */
export const SIZE: Record<RowThing['kind'], [number, number, number]> = { barrel: [0.2, 0.2, 0.5], crates: [0.36, 0.22, 0.62], bench: [0.55, 0.17, 0.36], cart: [0.75, 0.34, 0.55], can: [0.1, 0.08, 0.2] };

/* ---------- Its people ---------- */

export type FolkDoes = 'sweep' | 'water' | 'sit' | 'chat' | 'door';
export interface RowPerson {
  id: string;
  does: FolkDoes;
  s: number;
  u: number;
  /** The way they face: along the Row (1 on towards the arch, -1 back to the stairs), or across it (in at the front they're by, out at the street) */
  face: 'on' | 'back' | 'in' | 'out';
  /** Only once the last lamp's lit: home */
  home?: true;
}
/** Half how much room one of them takes up */
export const FOLK_R = 0.17;
/** How far out from the middle the one with the watering can stands */
const BY_BOX = 1.78;
export const FOLK: readonly RowPerson[] = (() => {
  // (the watering's at a window box on the left, past the baker's; the door's the one with the boots by it)
  const box = FRONTS.filter((f) => f.side < 0 && f.box && f.s0 > 13 && LAMPS.every((l) => l.side > 0 || Math.abs(l.s - doorAndWindow(f).window) > 0.6) && THINGS.every((t) => t.u > 0 || Math.abs(t.s - doorAndWindow(f).window) > SIZE[t.kind][0] + 0.5))[0];
  const boots = FRONTS.find((f) => f.boots)!;
  const [one, two] = THINGS.filter((t) => t.kind === 'bench');
  return [
    { id: 'sweeper', does: 'sweep', s: 13.2, u: 1.7, face: 'back' },
    { id: 'waterer', does: 'water', s: doorAndWindow(box).window, u: -BY_BOX, face: 'in' },
    { id: 'sitter', does: 'sit', s: one.s + 0.2, u: one.u, face: 'out' },
    { id: 'talker', does: 'chat', s: 34.9, u: 1.72, face: 'on', home: true },
    { id: 'listener', does: 'chat', s: 35.6, u: 1.72, face: 'back', home: true },
    { id: 'second', does: 'sit', s: two.s - 0.2, u: two.u, face: 'out', home: true },
    { id: 'boots', does: 'door', s: doorAndWindow(boots).door, u: boots.side * 2.2, face: 'out', home: true },
  ];
})();
/** Which way one faces, as a figure's turn (0 to +z) */
export function folkYaw(p: RowPerson) {
  const h = headingAt(p.s);
  const across = p.face === 'in' ? Math.sign(p.u) : -Math.sign(p.u);
  const [x, z] = p.face === 'on' ? [Math.cos(h), Math.sin(h)] : p.face === 'back' ? [-Math.cos(h), -Math.sin(h)] : [-Math.sin(h) * across, Math.cos(h) * across];
  return Math.atan2(x, z);
}
/** How near he is when they look up at him, and how far off he's gone when they'd nod again */
export const NOTICE = { near: 2.6, gone: 6 };
/** How long a nod is (s), and how far their head's down `t` into it: down, then up again, once */
export const NOD_T = 0.95;
export const nodAt = (t: number) => (t <= 0 || t >= NOD_T ? 0 : 0.34 * Math.sin((t / NOD_T) * Math.PI) ** 2);

/* ---------- To walk on ---------- */

/** How many straight pieces the bend's walked as, and how far each runs on into the next */
const PIECES = 8;
const LAP = 0.35;
/** The Row for walking: straight pieces round the bend, roofed all the way */
export const ROW_PASSAGES: readonly Passage[] = Array.from({ length: PIECES }, (_, i) => {
  const s0 = (i * ROW_LEN) / PIECES;
  const s1 = ((i + 1) * ROW_LEN) / PIECES;
  const [ax, az] = spot(s0);
  const [bx, bz] = spot(s1);
  const len = Math.hypot(bx - ax, bz - az);
  const a0 = i ? -LAP : 0;
  const a1 = len + (i < PIECES - 1 ? LAP : 0);
  return straight(`tallow-row-${i}`, ax, az, (Math.atan2(bz - az, bx - ax) * 180) / Math.PI, { a0, ramp0: a0, ramp1: a1, a1, roof0: a0 - 1, roof1: a1 + 1, half: ROW_HALF, wall: 0.3, floor: ROW_Y, ceil: ROW_Y + ROW_HEAD, rail: 0 });
});
/** The caravan's deck, to stand on (the way down's by its door): a floor of its own, level with its boards */
export const DECK: Passage = (() => {
  const [x0, z0, x1, z1] = CARAVAN.porch;
  const y = CARAVAN.porchY;
  return { id: 'caravan-deck', axis: 'x', c: (z0 + z1) / 2, half: (z1 - z0) / 2, wall: 0, floor: y, ceil: 9, a0: x0, ramp0: x0, ramp1: x1, a1: x1, y0: y, y1: y, roofs: [], rail: 0 };
})();
/** What's solid down there: the lamps' posts, and what stands about (boxes square to the world round each) */
export const ROW_SOLIDS: readonly Box[] = [
  ...LAMPS.map((l): Box => {
    const [x, z] = spot(l.s, l.side * LAMP_U);
    return [x - 0.09, z - 0.09, x + 0.09, z + 0.09, ROW_Y + LAMP_H + 0.3];
  }),
  ...THINGS.filter((t) => t.kind !== 'can').map((t): Box => {
    const [a, c, h] = SIZE[t.kind];
    const [x, z] = spot(t.s, t.u);
    const [cs, sn] = [Math.abs(Math.cos(headingAt(t.s))), Math.abs(Math.sin(headingAt(t.s)))];
    const [ex, ez] = [a * cs + c * sn, a * sn + c * cs];
    return [x - ex, z - ez, x + ex, z + ez, ROW_Y + h];
  }),
  // (those always about on their feet; the others only ever stand clear of his way)
  ...FOLK.filter((p) => p.does !== 'sit' && !p.home).map((p): Box => {
    const [x, z] = spot(p.s, p.u);
    return [x - FOLK_R, z - FOLK_R, x + FOLK_R, z + FOLK_R, ROW_Y + 1];
  }),
];

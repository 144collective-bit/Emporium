/*
 * Ironside Works' knoll (docs/industry-plan.md Phase 4c; the quarter's land and streets are industry.ts): the rise
 * the ring bends round on its east side, between the foundry and the cement works, left rough. DOM-free, tested in
 * tests/ironknoll.test.ts. Drawn by industry3d.ts, and walked on (groundheight.ts's `knoll` layer).
 *
 * The land's own rolls go flat under every block and street (rolls.ts), and the knoll's land is in the east block, so
 * the rise is a mound of its own on the block's slab: a low dome whose edge wanders (`reach()`: no ruler's oval), at
 * its highest in the middle and level where it meets the slab, gentle enough to walk and drive over. Nothing stands
 * on it but scrub and a few stones (drawn only: too low to be solid). The footpath round its back (`IRON_PATHS`'
 * `knoll`) passes east of it.
 */
import type { Rect } from './industry';

export const KNOLL = {
  /** Its middle */
  x: -637,
  z: 240.5,
  /** Its radii east-west and north-south before its edge wanders */
  rx: 12.5,
  rz: 16.5,
  /** Its top over the slab (tiles: about 2.5 m) */
  h: 1.35,
  /** How its edge wanders round it: waves a turn, their size and where they start */
  lobes: [
    [2, 0.09, 1.0],
    [3, 0.07, 2.1],
    [5, 0.03, 0.4],
  ],
} as const;

/** How far the knoll's edge reaches along a bearing (radians, in its own squashed circle), as a share of its radii */
export function reach(a: number) {
  let r = 1;
  for (const [n, amp, ph] of KNOLL.lobes) r += amp * Math.sin(n * a + ph);
  return r;
}
/** The most its edge reaches */
const MOST = 1 + KNOLL.lobes.reduce((s, l) => s + l[1], 0);

/** A point of the knoll: `f` of the way from its middle (0) to its edge (1) along bearing `a` */
export function knollPoint(a: number, f: number): [number, number] {
  const r = reach(a) * f;
  return [KNOLL.x + Math.cos(a) * KNOLL.rx * r, KNOLL.z + Math.sin(a) * KNOLL.rz * r];
}

/** How far a point is from the knoll's middle: 0 there, 1 on its edge, more outside */
export function knollD(x: number, z: number) {
  const [dx, dz] = [(x - KNOLL.x) / KNOLL.rx, (z - KNOLL.z) / KNOLL.rz];
  const d = Math.hypot(dx, dz);
  return d === 0 ? 0 : d / reach(Math.atan2(dz, dx));
}
/** The knoll's height at `d` (`knollD()`): a dome, level at its top and where it meets the ground */
export const domeY = (d: number) => (d >= 1 ? 0 : KNOLL.h * (1 - d * d) ** 2);
/** The knoll's height over the slab at a point: 0 off it */
export const knollY = (x: number, z: number) => domeY(knollD(x, z));

/** The land the knoll covers at its widest */
export const KNOLL_RECT: Rect = [KNOLL.x - KNOLL.rx * MOST, KNOLL.z - KNOLL.rz * MOST, KNOLL.x + KNOLL.rx * MOST, KNOLL.z + KNOLL.rz * MOST];

/** Scrub on the knoll: its bearing, how far out (0 to 1), its size */
export const KNOLL_SCRUB: [number, number, number][] = [
  [0.4, 0.55, 0.9],
  [1.3, 0.3, 0.7],
  [2.2, 0.62, 1.0],
  [3.0, 0.42, 0.75],
  [3.9, 0.7, 0.85],
  [4.7, 0.25, 0.6],
  [5.5, 0.6, 0.95],
  [0.9, 0.82, 0.7],
  [2.7, 0.86, 0.65],
  [4.3, 0.9, 0.7],
];
/** Stones showing through the grass: bearing, how far out, size */
export const KNOLL_STONES: [number, number, number][] = [
  [0.1, 0.2, 0.5],
  [1.8, 0.5, 0.38],
  [3.4, 0.68, 0.45],
  [5.0, 0.44, 0.34],
  [5.9, 0.8, 0.4],
];

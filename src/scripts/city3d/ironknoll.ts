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
  /** Its top over the slab (tiles: about 4 m) */
  h: 2.1,
  /** How its edge wanders round it: waves a turn, their size and where they start */
  lobes: [
    [2, 0.09, 1.0],
    [3, 0.07, 2.1],
    [5, 0.03, 0.4],
  ],
} as const;

/** A mound's shape: its middle, its radii before its edge wanders, its height, its edge's waves (`KNOLL`'s fields) */
export interface MoundSpec {
  readonly x: number;
  readonly z: number;
  readonly rx: number;
  readonly rz: number;
  readonly h: number;
  readonly lobes: readonly (readonly [number, number, number])[];
}
/** A mound worked out from its shape: the knoll here, the tip's (ironscrap.ts) */
export function mound(m: MoundSpec) {
  /** How far its edge reaches along a bearing (radians, in its own squashed circle), as a share of its radii */
  const reach = (a: number) => {
    let r = 1;
    for (const [n, amp, ph] of m.lobes) r += amp * Math.sin(n * a + ph);
    return r;
  };
  /** A point of it: `f` of the way from its middle (0) to its edge (1) along bearing `a` */
  const point = (a: number, f: number): [number, number] => {
    const r = reach(a) * f;
    return [m.x + Math.cos(a) * m.rx * r, m.z + Math.sin(a) * m.rz * r];
  };
  /** How far a point is from its middle: 0 there, 1 on its edge, more outside */
  const dist = (x: number, z: number) => {
    const [dx, dz] = [(x - m.x) / m.rx, (z - m.z) / m.rz];
    const d = Math.hypot(dx, dz);
    return d === 0 ? 0 : d / reach(Math.atan2(dz, dx));
  };
  /** Its height at `d` (`dist()`): a dome, level at its top and where it meets the ground */
  const dome = (d: number) => (d >= 1 ? 0 : m.h * (1 - d * d) ** 2);
  const most = 1 + m.lobes.reduce((s, l) => s + l[1], 0);
  return {
    reach,
    point,
    dist,
    dome,
    /** Its height over the slab at a point: 0 off it */
    y: (x: number, z: number) => dome(dist(x, z)),
    /** The land it covers at its widest */
    rect: [m.x - m.rx * most, m.z - m.rz * most, m.x + m.rx * most, m.z + m.rz * most] as Rect,
  };
}
export type Mound = ReturnType<typeof mound>;
/** The knoll's own: see `mound()` */
export const KNOLL_MOUND = mound(KNOLL);
export const { reach, point: knollPoint, dist: knollD, dome: domeY, y: knollY, rect: KNOLL_RECT } = KNOLL_MOUND;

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

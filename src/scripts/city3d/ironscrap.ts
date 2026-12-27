/*
 * Ironside Works' scrapyard and its tip (docs/industry-plan.md Phase 5; the quarter's land and streets are
 * industry.ts). DOM-free, tested in tests/ironscrap.test.ts.
 *
 * - **The scrapyard** (`YARD`, on the west block south of Breakers Lane, by the wall): a tin fence round it with its
 *   gate at the lane's end, broken by scrub on the sides towards the wall and the tip (`GAPS`: ways through on foot,
 *   so it's no dead end); crushed car shells in stacks (`STACKS`) along three sides, a crane with a grab in the middle
 *   (`CRANE`), the baler and its bales, tyre heaps.
 * - **The tip** (`TIP`, the south block's west corner): a low mound of its own, as the knoll is (ironknoll.ts
 *   `mound()`), between the footpaths; gulls standing about on it, and rubbish showing through.
 *
 * No name and no sign: the plan gives none. Nothing here moves (the grab, the gulls: Phase 6's).
 */
import type { Pt, Rect } from './industry';
import { mound } from './ironknoll';

/** A solid's footprint and its top: x0, z0, x1, z1, height over the slab */
export type ScrapBox = [number, number, number, number, number];
/** Everything here stays under this (the old roof's cap: projects.ts `EMPORIUM_ROOF`; a test holds the two together) */
export const CAP = 12.5;

const sq = ([x, z]: Pt, half: number, h: number): ScrapBox => [x - half, z - half, x + half, z + half, h];

/** The yard inside its fence */
export const YARD: Rect = [-743.5, 275, -710.5, 299];
/** The fence: its height, its thickness */
export const FENCE = { h: 1.9, t: 0.14 };
/** The gate at Breakers Lane's end (from x to x, in the north side) */
export const GATE: [number, number] = [-724.5, -719];
/** Where the fence is down and scrub has grown through: the side, from and to along it */
export const GAPS: { side: 's' | 'w'; from: number; to: number }[] = [
  { side: 's', from: -737.5, to: -734.6 },
  { side: 's', from: -721, to: -718.4 },
  { side: 'w', from: 284.4, to: 287 },
];
/** The fence's standing pieces */
export const FENCES: ScrapBox[] = (() => {
  const [x0, z0, x1, z1] = YARD;
  const { h, t } = FENCE;
  /** A side's runs between its gaps */
  const runs = (a: number, b: number, gaps: [number, number][]) => {
    const out: [number, number][] = [];
    let from = a;
    for (const [g0, g1] of gaps.slice().sort((p, q) => p[0] - q[0])) {
      out.push([from, g0]);
      from = g1;
    }
    out.push([from, b]);
    return out;
  };
  const of = (side: 's' | 'w') => GAPS.filter((g) => g.side === side).map((g): [number, number] => [g.from, g.to]);
  return [
    ...runs(x0, x1, [GATE]).map(([a, b]): ScrapBox => [a, z0, b, z0 + t, h]),
    ...runs(x0, x1, of('s')).map(([a, b]): ScrapBox => [a, z1 - t, b, z1, h]),
    ...runs(z0 + t, z1 - t, of('w')).map(([a, b]): ScrapBox => [x0, a, x0 + t, b, h]),
    [x1 - t, z0 + t, x1, z1 - t, h],
  ];
})();

/** A crushed car's shell: its length, width and how high one stands (a car's size: carspec.ts `CARS`, pressed flat) */
export const SHELL = { l: 1.94, w: 0.86, h: 0.48 };
/** The stacks: middle x, z, the way its cars lie, how many high. Rows two deep along the west, the south and the ring's
 * side, higher and lower, clear of the fence's gaps */
export interface Stack {
  at: Pt;
  along: 'x' | 'z';
  n: number;
}
export const STACKS: Stack[] = [
  // The west side, by the wall
  ...[278, 280.3, 282.6].flatMap((z, i): Stack[] => [
    { at: [-742.2, z], along: 'z', n: [4, 5, 3][i] },
    { at: [-741.1, z], along: 'z', n: [3, 4, 2][i] },
  ]),
  ...[289.4, 291.7, 294].flatMap((z, i): Stack[] => [
    { at: [-742.2, z], along: 'z', n: [5, 4, 5][i] },
    { at: [-741.1, z], along: 'z', n: [2, 4, 3][i] },
  ]),
  // The south side, towards the tip
  ...[-732.6, -730.3, -728, -725.7, -723.4].flatMap((x, i): Stack[] => [
    { at: [x, 297.8], along: 'x', n: [3, 5, 4, 5, 2][i] },
    { at: [x, 296.7], along: 'x', n: [2, 4, 4, 3, 1][i] },
  ]),
  // The ring's side
  ...[279, 281.3, 283.6, 285.9].map((z, i): Stack => ({ at: [-711.7, z], along: 'z', n: [2, 4, 3, 4][i] })),
];

/** The crane: a grab on a long boom, on a turntable on its own footing. `boom` its foot, elbow and tip (out along `turn`,
 * up), the grab hung under the tip */
export const CRANE = {
  at: [-731, 286.5] as Pt,
  /** Its footing's half width and height, the turntable's radius, the cab's size */
  base: 1.5,
  baseH: 0.9,
  deck: { r: 1.25, y: 1.15 },
  /** Which way the boom points (radians from +x towards +z): out over the yard's stacks */
  turn: 2.5,
  boom: { foot: [0.3, 1.8], elbow: [2.6, 7.4], tip: [7.2, 6.2] } as Record<'foot' | 'elbow' | 'tip', [number, number]>,
  /** How far the grab hangs under the tip, its reach open */
  grab: { drop: 2.2, r: 0.75 },
};
/** Where the grab hangs (x, z) and the crane's top */
export const GRAB_AT: Pt = [CRANE.at[0] + Math.cos(CRANE.turn) * CRANE.boom.tip[0], CRANE.at[1] + Math.sin(CRANE.turn) * CRANE.boom.tip[0]];
export const CRANE_TOP = CRANE.boom.elbow[1];

/** The baler: a press in a frame with a hopper over one end */
export const BALER = { rect: [-722.5, 287.5, -716.5, 290] as Rect, h: 2.2, hopper: 1.1 };
/** Its bales, stood by it: x, z, how many high (each `BALE` a side) */
export const BALE = 0.9;
export const BALES: [number, number, number][] = [
  [-721.6, 292.4, 2],
  [-720.6, 292.4, 1],
  [-719.6, 292.4, 2],
  [-718.6, 292.4, 1],
  [-720.6, 293.5, 1],
];
/** Tyre heaps: x, z, radius, height */
export const TYRE_HEAPS: [number, number, number, number][] = [
  [-733.5, 278.2, 1.8, 1.3],
  [-729.8, 277.6, 1.3, 0.9],
  [-714.6, 295.6, 1.7, 1.2],
];

/** The tip's mound */
export const TIP = {
  x: -735,
  z: 317.5,
  rx: 8.4,
  rz: 8.6,
  h: 2.3,
  lobes: [
    [2, 0.06, 0.6],
    [3, 0.06, 1.2],
    [5, 0.03, 2.2],
  ],
} as const;
/** The tip worked out: its height at a point, its land (ironknoll.ts `mound()`) */
export const TIP_MOUND = mound(TIP);
/** Gulls stood about on it: bearing, how far out, which way each faces */
export const TIP_GULLS: [number, number, number][] = [
  [0.3, 0.12, 0.4],
  [1.1, 0.34, 2.6],
  [2.4, 0.22, 4.1],
  [3.3, 0.5, 1.2],
  [4.2, 0.36, 5.4],
  [5.1, 0.58, 3.3],
  [5.9, 0.4, 0.9],
];
/** Rubbish showing through: bearing, how far out, what */
export const TIP_BITS: [number, number, 'tyre' | 'drum' | 'panel'][] = [
  [0.8, 0.6, 'tyre'],
  [1.7, 0.72, 'panel'],
  [2.9, 0.74, 'drum'],
  [3.8, 0.25, 'panel'],
  [4.7, 0.76, 'tyre'],
  [5.5, 0.8, 'drum'],
  [0.1, 0.78, 'panel'],
];

/** What's solid: the fence's pieces, the stacks, the crane's footing, the baler, its bales, the tyre heaps (their
 * middles). The tip is walked over */
export const SCRAP_SOLIDS: ScrapBox[] = [
  ...FENCES,
  ...STACKS.map(({ at: [x, z], along, n }): ScrapBox => {
    const [a, b] = along === 'x' ? [SHELL.l / 2, SHELL.w / 2] : [SHELL.w / 2, SHELL.l / 2];
    return [x - a, z - b, x + a, z + b, n * SHELL.h];
  }),
  sq(CRANE.at, CRANE.base, CRANE.boom.foot[1]),
  [...BALER.rect, BALER.h + BALER.hopper],
  ...BALES.map(([x, z, n]) => sq([x, z], BALE / 2, n * BALE)),
  ...TYRE_HEAPS.map(([x, z, r, h]) => sq([x, z], r * 0.6, h)),
];

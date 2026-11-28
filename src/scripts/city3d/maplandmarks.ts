/*
 * A map city's landmarks (docs/meridian-plan.md, Phase 4; DOM-free, tested in tests/maplandmarks.test.ts): the big
 * buildings that are designed, not grown: their sizes, and what a car runs into. Keyed by the place's id in the map
 * file (citymap.ts `places`); a landmark that isn't here is drawn as the stage's plain stand-in. The drawing is each
 * city's own chunk (meridian3d.ts).
 */
import type { Pt } from './citymap';
import type { Solid } from './mapdrive';

/**
 * Meridian Spire (the owner's pictures, 2026-11-28: a sheer dark glass shaft, a lit seam down its face, a notched
 * crown, roads curling round its foot): the tallest thing in the game. All in tiles, from the place's own spot.
 */
export const SPIRE = {
  /** The podium: eight-sided, this far to its flats, this high */
  podium: { r: 19, h: 9 },
  /** The canopy over the drive round the podium: a ring from the podium out to here, its underside this high, on columns at its corners */
  canopy: { r: 27, y: 6.2, t: 0.6, column: 0.9 },
  /** The shaft, in stages that step in: each from y0 to y1, half its width at the foot and at the top */
  stages: [
    { y0: 9, y1: 112, half0: 13, half1: 12.2 },
    { y0: 112, y1: 190, half0: 11.4, half1: 10.4 },
  ],
  /** The crown: two blades, one each side of the notch, from the shaft's top up to here at their outer edges; the notch's foot this far up */
  crown: { top: 238, notch: 14, inner: 4.2 },
  /** The lit seam down the north and south faces: this wide, from here up to the crown */
  seam: { w: 3.2, y0: 13 },
  /** The grand roundabout it stands in the middle of: the road's radius (the map's `circus`), and the paved forecourt's inside it */
  loop: 38,
  forecourt: 32,
} as const;

/** The spire's whole height */
export const SPIRE_H = SPIRE.crown.top;

/** What a car runs into at the spire: its podium (an eight-sided thing as three boxes) and the canopy's four columns */
export function spireSolids(at: Pt): Solid[] {
  const [x, z] = at;
  const { r, h } = SPIRE.podium;
  // (an octagon's flats are at r; its corners cut at r * tan(22.5°))
  const cut = r * Math.tan(Math.PI / 8);
  const box = (hx: number, hz: number): Solid => [x - hx, z - hz, x + hx, z + hz, 0, h];
  const c = SPIRE.canopy.r * 0.78;
  const col = SPIRE.canopy.column / 2;
  return [
    box(r, cut),
    box(cut, r),
    box((r + cut) / 2 - 0.4, (r + cut) / 2 - 0.4),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz): Solid => [x + sx * c - col, z + sz * c - col, x + sx * c + col, z + sz * c + col, 0, SPIRE.canopy.y])),
  ];
}

/** Where the canopy's columns stand (the drawing and the solids agree) */
export const spireColumns = (at: Pt): Pt[] => [-1, 1].flatMap((sx) => [-1, 1].map((sz): Pt => [at[0] + sx * SPIRE.canopy.r * 0.78, at[1] + sz * SPIRE.canopy.r * 0.78]));

/** The landmarks there are, by place id: what each is called in the code, and its solids */
export const LANDMARKS: Record<string, { solids(at: Pt): Solid[]; height: number }> = {
  'meridian-spire': { solids: spireSolids, height: SPIRE_H },
};

/** A place's solids: its landmark's, or the plain stand-in shaft's */
export const placeSolids = (id: string, at: Pt): Solid[] => LANDMARKS[id]?.solids(at) ?? [[at[0] - 7, at[1] - 7, at[0] + 7, at[1] + 7, -10, 110]];

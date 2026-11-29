/*
 * The Emporium complex (docs/emporium-plan.md), what the rules, the boot and the tests need of it: DOM-free. Phase 2
 * the side podiums (the main podium, the dome and the towers are Phase 3): their footprints, the four places'
 * shopfronts and doors in them, what's solid.
 */
import { THIRDS } from './layout';

type Rect = [number, number, number, number];
type Box = [number, number, number, number, number];

const [T0, T1, T2] = THIRDS;

/** A podium: three storeys of glass, each `floor` high, on a low plinth; its corners rounded `r` */
export const PODIUM = { floors: 3, floor: 1.6, plinth: 0.2, r: 1.6 } as const;
/** Its height over the slab (the roof's top) */
export const PODIUM_H = PODIUM.plinth + PODIUM.floors * PODIUM.floor;

export type PodiumId = 'west' | 'east';
/**
 * The west and east podiums, x0, z0, x1, z1: on the side blocks of the complex's middle row, set in from their
 * sidewalks (more on the south, where the shopfronts open, so there's room before the kerb)
 */
export const PODIUMS: Record<PodiumId, Rect> = {
  west: [T0[0] + 1.2, T1[0] + 1.2, T0[1] - 1.2, T1[1] - 1.5],
  east: [T2[0] + 1.2, T1[0] + 1.2, T2[1] - 1.2, T1[1] - 1.5],
};

/** The four places moved into them (Phase 2): their shopfronts along each podium's south face, each `w` wide, its middle at x */
export const SHOPFRONTS: { id: 'telegram' | 'vault' | 'shop' | 'workshop'; podium: PodiumId; x: number; w: number }[] = [
  { id: 'telegram', podium: 'west', x: PODIUMS.west[0] + 3.1, w: 3.2 },
  { id: 'vault', podium: 'west', x: PODIUMS.west[2] - 3.1, w: 3.2 },
  { id: 'shop', podium: 'east', x: PODIUMS.east[0] + 3.1, w: 3.2 },
  { id: 'workshop', podium: 'east', x: PODIUMS.east[2] - 3.1, w: 3.2 },
];
/** How far out from the face a door's prompt stands */
const DOOR_OUT = 0.35;
/** Their doors (solids.ts `DOORS`): in the middle of each shopfront, facing south as every landmark's does */
export const COMPLEX_DOORS = SHOPFRONTS.map(({ id, podium, x }) => ({ id, x, z: PODIUMS[podium][3] + DOOR_OUT }));

/** The Workshop's car bay: a roller door in the east podium's north face, on `ew1` (the plan's), x0 to x1 */
export const WORKSHOP_BAY: [number, number] = [PODIUMS.east[2] - 5.2, PODIUMS.east[2] - 2.4];

/**
 * What's solid of a podium: its body as three boxes round its rounded corners (each corner's curve between the
 * three, a hand's width off it at most), and the planters at its foot (`podiumPlanters()`)
 */
export function podiumSolids(): Box[] {
  const out: Box[] = [];
  for (const [x0, z0, x1, z1] of Object.values(PODIUMS)) {
    const r = PODIUM.r;
    const k = r * (1 - Math.SQRT1_2);
    out.push([x0, z0 + r, x1, z1 - r, PODIUM_H], [x0 + r, z0, x1 - r, z1, PODIUM_H], [x0 + k, z0 + k, x1 - k, z1 - k, PODIUM_H]);
  }
  return [...out, ...podiumPlanters().map(([a, b, c, d]): Box => [a, b, c, d, PLANTER_H])];
}

/** The planters' height over the slab */
export const PLANTER_H = 0.4;
/**
 * The planters at the podiums' feet, x0, z0, x1, z1 (no straight run of the plinth meets the plaza bare: the plan's,
 * CLAUDE.md): beds along the north and side faces in lengths, gaps between them for the side doors; the south face
 * is the shopfronts'
 */
export function podiumPlanters(): Rect[] {
  const D = 0.55;
  const out: Rect[] = [];
  for (const [id, [x0, z0, x1, z1]] of Object.entries(PODIUMS) as [PodiumId, Rect][]) {
    const r = PODIUM.r;
    // North face: two beds, a gap in the middle for its side door (and, on the east, the Workshop's bay clear)
    const mid = (x0 + x1) / 2;
    const north: [number, number][] = id === 'east' ? [[x0 + r, WORKSHOP_BAY[0] - 0.6]] : [[x0 + r, mid - 0.9], [mid + 0.9, x1 - r]];
    for (const [a, b] of north) if (b - a > 0.8) out.push([a, z0 - D, b, z0]);
    // The faces on the ring (west of the west podium, east of the east one) and on the plaza: beds either side of
    // each side's door, at its middle
    const zm = (z0 + z1) / 2;
    for (const x of [x0, x1]) for (const [a, b] of [[z0 + r, zm - 0.9], [zm + 0.9, z1 - r]]) out.push(x === x0 ? [x0 - D, a, x0, b] : [x1, a, x1 + D, b]);
  }
  return out;
}

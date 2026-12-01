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
 * three, a hand's width off it at most) to its first floor's height (the shops; Phase 4 walks the floors above:
 * complexinside.ts), its core up through them, and the planters at its foot (`podiumPlanters()`)
 */
export function podiumSolids(): Box[] {
  const out: Box[] = [];
  for (const [x0, z0, x1, z1] of Object.values(PODIUMS)) {
    const r = PODIUM.r;
    const k = r * (1 - Math.SQRT1_2);
    out.push([x0, z0 + r, x1, z1 - r, P2_H], [x0 + r, z0, x1 - r, z1, P2_H], [x0 + k, z0 + k, x1 - k, z1 - k, P2_H]);
    out.push(...coreBoxes((x0 + x1) / 2, (z0 + z1) / 2, 1.5, PODIUM_H + 0.1));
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

/* ---------- Phase 3: the centre (the main podium, the dome, the towers, the bridges, the galleries) ---------- */

/** The main podium on the centre block, as the side ones (its grand front on the south, over the plaza) */
export const MAIN_PODIUM: Rect = [T1[0] + 1.2, T1[0] + 1.2, T1[1] - 1.2, T1[1] - 1.5];

/**
 * A twisting tower (the old Emporium's design, far bigger): a square plate `half` either side of its middle, `floors`
 * floors `fh` apart standing on its podium's roof, each turned a little further, `twist` over its whole height
 * (the twins turn the other way from the main tower's)
 */
export interface Tower {
  id: 'main' | 'west' | 'east';
  cx: number;
  cz: number;
  half: number;
  floors: number;
  fh: number;
  twist: number;
}
const centre = ([x0, z0, x1, z1]: Rect): [number, number] => [(x0 + x1) / 2, (z0 + z1) / 2];
export const TOWERS: Tower[] = [
  { id: 'main', cx: centre(MAIN_PODIUM)[0], cz: centre(MAIN_PODIUM)[1], half: 6.5, floors: 34, fh: PODIUM.floor, twist: Math.PI / 3 },
  { id: 'west', cx: centre(PODIUMS.west)[0], cz: centre(PODIUMS.west)[1], half: 4.5, floors: 22, fh: PODIUM.floor, twist: -Math.PI / 3 },
  { id: 'east', cx: centre(PODIUMS.east)[0], cz: centre(PODIUMS.east)[1], half: 4.5, floors: 22, fh: PODIUM.floor, twist: -Math.PI / 3 },
];
/** A tower's floor `i`'s height (its slab's top) and turn */
export const towerFloorY = (t: Tower, i: number) => PODIUM_H + 0.1 + i * t.fh;
export const towerTurn = (t: Tower, i: number) => (i / t.floors) * t.twist;
/** A tower's roof's height */
export const towerRoof = (t: Tower) => towerFloorY(t, t.floors);
/** The main tower's crown's top, and Degen's hologram's on it (the skyline's tallest: the plan's ~75) */
export const CROWN_H = 4.2;
export const HOLO_TOP = towerRoof(TOWERS[0]) + CROWN_H + 11;

/** The dome over the main podium: a shallow glass cap, `r` round the tower's middle at the podium's roof, `h` high */
export const DOME = { r: (MAIN_PODIUM[2] - MAIN_PODIUM[0]) / 2 - 0.25, h: 4.2 };

/**
 * The sky bridges: from the main tower to each twin at these floors (0-based: the plan's T8 and T16, the floors tinted
 * as their lounges; they stood a floor higher till Phase 4 walked them), two walkways each
 */
export const BRIDGE_FLOORS = [7, 15];
export const BRIDGE = { w: 1.4, gap: 0.6, h: 1.2 };
export const BRIDGES = BRIDGE_FLOORS.flatMap((f) =>
  (['west', 'east'] as const).map((id) => {
    const twin = TOWERS.find((t) => t.id === id)!;
    const main = TOWERS[0];
    return { floor: f, twin: id, y: towerFloorY(main, f), x0: Math.min(twin.cx, main.cx), x1: Math.max(twin.cx, main.cx), z: main.cz };
  }),
);

/**
 * The glass galleries across the closed streets (`ns1` and `ns2` between the podiums), on the upper two storeys: the
 * three podiums one building, and the street walked under them. x0 to x1 across the street, z0 to z1 along it, from
 * `y0` to the podiums' roof
 */
export const GALLERIES = (['west', 'east'] as const).map((id) => {
  const [a, b] = id === 'west' ? [PODIUMS.west[2], MAIN_PODIUM[0]] : [MAIN_PODIUM[2], PODIUMS.east[0]];
  const zm = (MAIN_PODIUM[1] + MAIN_PODIUM[3]) / 2;
  return { id, x0: a, x1: b, z0: zm - 3.2, z1: zm + 3.2, y0: PODIUM.plinth + PODIUM.floor };
});

/** The Emporium's door: the grand front's middle on the main podium's south face (Phase 3) */
export const EMPORIUM_DOOR = { x: centre(MAIN_PODIUM)[0], z: MAIN_PODIUM[3] + 0.35 };

/** The grand hall's doors (Phase 4): the grand front's three and a side door north, west and east; along the face, `w` wide */
export const CX_DOORWAYS: { face: 'n' | 's' | 'w' | 'e'; at: number; w: number }[] = [
  ...[-2.4, 0, 2.4].map((d) => ({ face: 's' as const, at: EMPORIUM_DOOR.x + d, w: 1.4 })),
  { face: 'n', at: EMPORIUM_DOOR.x, w: 1.3 },
  { face: 'w', at: centre(MAIN_PODIUM)[1] + 4.5, w: 1.3 },
  { face: 'e', at: centre(MAIN_PODIUM)[1] + 4.5, w: 1.3 },
];
/** A doorway's rectangle across its face, `out` either side of it */
export function doorwayRect(d: (typeof CX_DOORWAYS)[number], out = 0.4): Rect {
  const [x0, z0, x1, z1] = MAIN_PODIUM;
  const h = d.w / 2;
  if (d.face === 's') return [d.at - h, z1 - out, d.at + h, z1 + out];
  if (d.face === 'n') return [d.at - h, z0 - out, d.at + h, z0 + out];
  return d.face === 'w' ? [x0 - out, d.at - h, x0 + out, d.at + h] : [x1 - out, d.at - h, x1 + out, d.at + h];
}
const inRect = ([x0, z0, x1, z1]: Rect, x: number, z: number) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

type Pt = [number, number];
/** A podium's face round its rounded corners as short pieces (each at most `step`), clockwise from its north side */
export function facePieces([x0, z0, x1, z1]: Rect, r: number, step = 0.5): [Pt, Pt][] {
  const pts: Pt[] = [];
  const corners: [number, number, number][] = [[x1 - r, z0 + r, -Math.PI / 2], [x1 - r, z1 - r, 0], [x0 + r, z1 - r, Math.PI / 2], [x0 + r, z0 + r, Math.PI]];
  for (const [cx, cz, a0] of corners) for (let k = 0; k <= 6; k++) pts.push([cx + Math.cos(a0 + (k * Math.PI) / 12) * r, cz + Math.sin(a0 + (k * Math.PI) / 12) * r]);
  const out: [Pt, Pt][] = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([[a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n]]);
  });
  return out;
}
const pieceBox = ([a, b]: [Pt, Pt], d: number): Rect => [Math.min(a[0], b[0]) - d, Math.min(a[1], b[1]) - d, Math.max(a[0], b[0]) + d, Math.max(a[1], b[1]) + d];
const midOf = ([a, b]: [Pt, Pt]): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** The podiums' first floor's height over the slab: their solids stop there, the floors above walked (complexinside.ts) */
export const P2_H = PODIUM.plinth + PODIUM.floor;
/** A round core as three boxes (a square and a cross), inside its circle */
const coreBoxes = (cx: number, cz: number, r: number, h: number): Box[] =>
  [[0.92, 0.38], [0.38, 0.92], [0.69, 0.69]].map(([a, b]): Box => [cx - a * r, cz - b * r, cx + a * r, cz + b * r, h]);

/**
 * What's solid of the centre (Phase 4: the grand hall walked): the main podium's walls round its face to its first
 * floor's height, open at its doorways (the floors above keep you in themselves: complexinside.ts `cxWall()`); the
 * main tower's core up through the hall; the planters at its foot. The towers stand on the podiums' roofs, walked on
 * every floor (complexinside.ts); the galleries and the bridges are walked through
 */
export function centreSolids(): Box[] {
  const out: Box[] = [];
  for (const p of facePieces(MAIN_PODIUM, PODIUM.r)) {
    const [mx, mz] = midOf(p);
    if (CX_DOORWAYS.some((d) => inRect(doorwayRect(d), mx, mz))) continue;
    out.push([...pieceBox(p, 0.08), P2_H]);
  }
  const main = TOWERS[0];
  return [...out, ...coreBoxes(main.cx, main.cz, main.half * 0.24, PODIUM_H + 0.1)];
}
/** Boxes with a bottom, x0, z0, x1, z1, top, bottom (world heights) */
type CamBox = [number, number, number, number, number, number];
const SLAB = 0.15;
/**
 * What the walk camera bumps into of the complex (Phase 4, walked): the podiums' faces over their first floor (open
 * where the galleries meet them on the second), their upper floors' slabs and roofs (the main one's round the open
 * hall), the galleries' and the bridges' floors, roofs and sides. The towers' floors are complexinside.ts
 * `cxCameraAt()`'s, the one you're on
 */
export function complexCamera(): CamBox[] {
  const out: CamBox[] = [];
  const pY = (k: number) => SLAB + PODIUM.plinth + k * PODIUM.floor + 0.012;
  const top = SLAB + PODIUM_H + 0.12;
  const galleryAt = (x: number, z: number) => GALLERIES.some((g) => x >= g.x0 - 0.5 && x <= g.x1 + 0.5 && z >= g.z0 && z <= g.z1);
  for (const rect of [MAIN_PODIUM, PODIUMS.west, PODIUMS.east]) {
    for (const p of facePieces(rect, PODIUM.r, 0.8)) {
      const [mx, mz] = midOf(p);
      out.push([...pieceBox(p, 0.08), top, galleryAt(mx, mz) ? pY(2) - 0.15 : SLAB + P2_H - 0.05]);
    }
    // (the side podiums' upper floors whole; the main one's rings round its open hall, in four bands)
    const [x0, z0, x1, z1] = rect;
    const bands: Rect[] = rect === MAIN_PODIUM ? [[x0, z0, x1, z0 + 3.6], [x0, z1 - 3.6, x1, z1], [x0, z0, x0 + 3.6, z1], [x1 - 3.6, z0, x1, z1]] : [rect];
    for (const k of rect === MAIN_PODIUM ? [1, 2] : [2]) for (const b of bands) out.push([...b, pY(k), pY(k) - 0.15]);
    out.push([...rect, top, SLAB + PODIUM_H - 0.04]);
  }
  for (const g of GALLERIES) {
    out.push([g.x0, g.z0, g.x1, g.z1, pY(1), pY(1) - 0.15], [g.x0, g.z0, g.x1, g.z1, top, SLAB + PODIUM_H - 0.04]);
    for (const z of [g.z0, g.z1]) out.push([g.x0, z - 0.06, g.x1, z + 0.06, top, pY(1)]);
  }
  for (const b of BRIDGES) for (const s of [-1, 1]) {
    const [za, zb] = [b.z + s * (BRIDGE.gap / 2), b.z + s * (BRIDGE.gap / 2 + BRIDGE.w)].sort((p, q) => p - q);
    const y = SLAB + b.y;
    out.push([b.x0, za, b.x1, zb, y, y - 0.12], [b.x0, za, b.x1, zb, y + BRIDGE.h + 0.07, y + BRIDGE.h - 0.02]);
    for (const z of [za, zb]) out.push([b.x0, z - 0.04, b.x1, z + 0.04, y + BRIDGE.h, y]);
  }
  return out;
}

/*
 * The homes' office on the High Road (docs/estate-agent-plan.md step 2; this branch's experiment only): Endswood Homes,
 * where the Page Turners bookshop was. Its door opens the homes menu (netparts.ts), its window shows a card for every home:
 * the house and its address, never a price. DOM-free.
 *
 * The shop is one of highroad.ts's rows, dressed by highroaddress.ts and drawn with them. Its door and windows are written
 * down here, not read from there, so a page asks for none of that: tests/homesale.test.ts holds the two together.
 */
import type { Place } from './places';

export const OFFICE = {
  name: 'Endswood Homes',
  /** Its front's middle on the sidewalk's edge, the way it faces, how high it stands (highroad.ts `SHOPS`) */
  at: [-193.905, 384.972],
  face: [0.181, -0.983],
  base: 0.17,
  /** Its door's middle along its front, and its windows either side (highroad3d.ts `spans()`) */
  door: -0.35,
  windows: [[-2.12, -0.65], [-0.05, 1.52]],
} as const;

/** The cards in a window: four across, two down, `v` out of the shop's front: on the board across it (highroad3d.ts `goods()`), behind the glass */
export const CARDS = { across: 4, down: 2, v: -0.12, y0: 0.29, y1: 0.86, gap: 0.03 } as const;
export interface CardRect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
/** Where each card is in a window (its ends along the front), left to right as it's looked at from the street, the top row first */
export function cardRects([a, c]: readonly [number, number]): CardRect[] {
  const w = (c - a - 0.1 - CARDS.gap * (CARDS.across - 1)) / CARDS.across;
  const h = (CARDS.y1 - CARDS.y0 - CARDS.gap * (CARDS.down - 1)) / CARDS.down;
  return Array.from({ length: CARDS.across * CARDS.down }, (_, i) => {
    const x0 = a + 0.05 + (i % CARDS.across) * (w + CARDS.gap);
    const y1 = CARDS.y1 - Math.floor(i / CARDS.across) * (h + CARDS.gap);
    return { x0, x1: x0 + w, y0: y1 - h, y1 };
  });
}

/** The High Road's shutters, drawn once its chunk has loaded (highroad3d.ts names them so): no cards hung in the air before their shop */
export const STREET_UP = 'high road shutters';

/** A point of the office's: x along its front from its middle, v out of it */
export const officeAt = (x: number, v: number): [number, number] => [OFFICE.at[0] + OFFICE.face[1] * x + OFFICE.face[0] * v, OFFICE.at[1] - OFFICE.face[0] * x + OFFICE.face[1] * v];

/** The way its front faces, as a turn */
export const OFFICE_TURN = Math.atan2(OFFICE.face[0], OFFICE.face[1]);

const [px, pz] = officeAt(OFFICE.door, 0.6);
/** Its door's prompt */
export const OFFICE_DOOR = { id: 'homes:office', x: px, z: pz, label: OFFICE.name };
// (between the bike stand and the street lamp out at the kerb)
const [sx, sz] = officeAt(-0.05, 0.75);
/** Its place on the world map, so a taxi, a waypoint and fast travel find it */
export const OFFICE_PLACE: Place = { id: 'homes', kind: 'lot', name: OFFICE.name, at: { x: sx, z: sz, yaw: OFFICE_TURN } };

/** A card in the world: its middle and its size */
export interface CardSpot {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
}
/** Every card in both windows, the homes in their NFTs' order */
export const cardSpots = (): CardSpot[] =>
  OFFICE.windows.flatMap((w) => cardRects(w)).map((r) => {
    const [x, z] = officeAt((r.x0 + r.x1) / 2, CARDS.v);
    return { x, y: OFFICE.base + (r.y0 + r.y1) / 2, z, w: r.x1 - r.x0, h: r.y1 - r.y0 };
  });

/** Its A-board out on the sidewalk (highroaddress.ts `STREET`, drawn by highroad3d.ts): where it stands, its size, how far its leaves lean */
export const BOARD = { x: -2.28, v: 0.14, out: 0.2, h: 0.42, lean: 0.22, w: 0.26, tall: 0.36 } as const;

interface P3 {
  x: number;
  y: number;
  z: number;
}
/**
 * The card he's looking at, stood on the sidewalk at a window: its place in `cardSpots()`, or -1. `eye` and `to`, the camera
 * and the way it looks: the card nearest where that meets the window. Before the door, none (the door's own prompt)
 */
export function cardLookedAt(p: P3, eye: P3, to: P3): number {
  const [fx, fz] = OFFICE.face;
  const along = (q: P3) => fz * (q.x - OFFICE.at[0]) - fx * (q.z - OFFICE.at[1]);
  const off = (q: P3) => fx * (q.x - OFFICE.at[0]) + fz * (q.z - OFFICE.at[1]);
  const x = along(p);
  const v = off(p);
  const ends = OFFICE.windows.flat();
  if (v < 0 || v > 1.2 || p.y > 1 || x < Math.min(...ends) - 0.2 || x > Math.max(...ends) + 0.2 || Math.abs(x - OFFICE.door) < 0.35) return -1;
  const toward = -(fx * to.x + fz * to.z);
  if (toward < 0.3) return -1;
  const far = (off(eye) - CARDS.v) / toward;
  const hx = along(eye) + (fz * to.x - fx * to.z) * far;
  const hy = eye.y + to.y * far - OFFICE.base;
  if (hx < Math.min(...ends) - 0.3 || hx > Math.max(...ends) + 0.3) return -1;
  let best = -1;
  let d = Infinity;
  OFFICE.windows.flatMap((w) => cardRects(w)).forEach((r, i) => {
    const e = Math.hypot((r.x0 + r.x1) / 2 - hx, (r.y0 + r.y1) / 2 - hy);
    if (e < d) [best, d] = [i, e];
  });
  return best;
}
/** A card's prompt's id, and the home's number it stands for (0 for the door's) */
export const CARD_ID = 'homes:card:';
export const cardHome = (id: string) => (id.startsWith(CARD_ID) ? +id.slice(CARD_ID.length) : 0);

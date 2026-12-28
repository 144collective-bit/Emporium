/*
 * The inside of a bungalow a deed opens (docs/deeds-plan.md Phase 2): one layout for every bungalow, set under the one
 * he's in. DOM-free, in the deeds' own chunk; walking reads it through sealed.ts, deedroom3d.ts draws it.
 *
 * In its own frame: the middle of the house's floor is 0, 0; +x is the front (the door's wall), z along it. The front
 * half is one room, a lounge and a kitchen; behind a partition, the bedroom and the bathroom. It's a little inside the
 * drawn house (5 deep, 5.3 wide without its garage), its door where the drawn one is.
 */
import type { SealedRect, SealedSeat } from './sealed';
import type { SealedRoom } from './sealedroom';

export const ROOM = { x: 2.35, z: 2.5, ceil: 1.5, floor: -2.45 } as const;
/** The front door's middle along the front wall, its half width and height; how far in the prompt and the fade stand */
export const DOOR = { z: 1.19, half: 0.33, h: 1.2, prompt: 0.35, stand: 1 } as const;
/** The openings' height, under their lintels (over the camera's own: lower, a lintel filled the top of the view) */
export const OPENING_H = 1.36;
export const SPLIT_X: readonly [number, number] = [-0.4, -0.3];
/** The openings in the partition behind the front room: the bedroom's, the bathroom's (z from, to) */
export const OPENINGS: readonly [number, number][] = [
  [-0.75, 0.05],
  [1.0, 1.75],
];

export type ThingKind =
  | 'wall' | 'lintel' | 'sofa' | 'table' | 'tv' | 'shelf' | 'plant' | 'lamp' | 'counter' | 'fridge' | 'bed' | 'bedside' | 'wardrobe' | 'bath' | 'toilet' | 'basin';
export interface Thing {
  kind: ThingKind;
  rect: SealedRect;
  h: number;
  y0?: number;
}
const [sx0, sx1] = SPLIT_X;
const [bed, wash] = OPENINGS;
export const THINGS: readonly Thing[] = [
  // The partition across the house, with its two openings, and the one between the bedroom and the bathroom
  { kind: 'wall', rect: [sx0, -ROOM.z, sx1, bed[0]], h: ROOM.ceil },
  { kind: 'wall', rect: [sx0, bed[1], sx1, wash[0]], h: ROOM.ceil },
  { kind: 'wall', rect: [sx0, wash[1], sx1, ROOM.z], h: ROOM.ceil },
  ...OPENINGS.map((o): Thing => ({ kind: 'lintel', rect: [sx0, o[0], sx1, o[1]], h: ROOM.ceil, y0: OPENING_H })),
  { kind: 'wall', rect: [-ROOM.x, 0.6, sx0, 0.7], h: ROOM.ceil },
  // The lounge: the sofa under the front window, the television on the partition across from it
  { kind: 'sofa', rect: [1.75, -2.1, 2.3, -0.4], h: 0.46 },
  { kind: 'table', rect: [0.95, -1.6, 1.3, -0.9], h: 0.2 },
  { kind: 'tv', rect: [-0.3, -2.0, -0.04, -0.95], h: 0.26 },
  { kind: 'shelf', rect: [0.45, -2.5, 1.45, -2.28], h: 1.12 },
  { kind: 'plant', rect: [-0.25, -2.45, 0.05, -2.15], h: 0.7 },
  { kind: 'lamp', rect: [2.05, -2.45, 2.3, -2.2], h: 1.0 },
  // The kitchen, along the wall to the door's right as you go in
  { kind: 'counter', rect: [0.15, 2.1, 1.85, 2.5], h: 0.5 },
  { kind: 'fridge', rect: [-0.3, 2.08, 0.15, 2.5], h: 1.05 },
  // The bedroom
  { kind: 'bed', rect: [-2.35, -2.35, -0.95, -1.35], h: 0.3 },
  { kind: 'bedside', rect: [-2.35, -1.3, -2.1, -1.0], h: 0.28 },
  { kind: 'wardrobe', rect: [-2.35, 0.25, -1.3, 0.6], h: 1.15 },
  // The bathroom
  { kind: 'bath', rect: [-2.35, 2.02, -0.95, 2.5], h: 0.32 },
  { kind: 'toilet', rect: [-2.35, 1.25, -1.95, 1.55], h: 0.3 },
  { kind: 'basin', rect: [-1.7, 0.7, -1.3, 0.95], h: 0.48 },
];
/** The sofa's two places, facing the television, and the bed's side */
export const SEATS: readonly SealedSeat[] = [
  { id: 'sofa', x: 1.95, z: -1.6, ry: -Math.PI / 2, h: 0.29, back: 0 },
  { id: 'sofa2', x: 1.95, z: -0.9, ry: -Math.PI / 2, h: 0.29, back: 0 },
  { id: 'bed', x: -1.45, z: -1.5, ry: 0, h: 0.37, back: 0 },
];

/** The room under a house whose floor's middle is at `mid`, for walking */
export function roomAt([x, z]: readonly [number, number]): SealedRoom {
  const move = (r: SealedRect): SealedRect => [r[0] + x, r[1] + z, r[2] + x, r[3] + z];
  return {
    rect: move([-ROOM.x, -ROOM.z, ROOM.x, ROOM.z]),
    floor: ROOM.floor,
    ceil: ROOM.ceil,
    things: THINGS.map((t) => ({ rect: move(t.rect), h: t.h, y0: t.y0 })),
    seats: SEATS.map((s) => ({ ...s, x: s.x + x, z: s.z + z })),
  };
}

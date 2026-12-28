/*
 * A sealed room (docs/deeds-plan.md Phase 2): an inside of its own under a house, reached only by a fade, for walking to
 * ask about (walk.ts, groundheight.ts). Only the asking is here, for the boot: the room itself (its walls and furniture,
 * sealedroom.ts, and its drawing) loads with the first door that opens. DOM-free.
 *
 * It's square to the map whichever way its house stands, and its ceiling is under the ground, so it touches nothing in
 * the street and nobody outside sees in. Who's in it is worked out from where he is, never remembered: leave by any way
 * at all (a door, fast travel, the City view) and he's out.
 */
export type SealedRect = readonly [number, number, number, number];
export interface SealedSeat {
  id: string;
  x: number;
  z: number;
  /** The way the sitter faces (0 south, PI / 2 east) */
  ry: number;
  /** His hips over the floor */
  h: number;
  back?: number;
}
export interface Sealed {
  /** Its floor's height in the world */
  floor: number;
  seats: readonly SealedSeat[];
  /** Is a point, `y` high, in the room? */
  inside(x: number, z: number, y: number): boolean;
  /** Does someone `r` wide in the room touch its walls or anything standing in it? */
  wall(x: number, z: number, r: number): boolean;
  /** The walk camera's boxes while he's in it: its walls, its ceiling and what's tall in it */
  camera: number[][];
}

let room: Sealed | null = null;
/** The room under the house he's going into (sealedroom.ts `sealRoom()`), or none */
export const setSealed = (r: Sealed | null) => void (room = r);
export const inSealed = (x: number, z: number, y: number) => !!room?.inside(x, z, y);
/** Its floor under a point for someone `y` high in it; null for everyone else */
export const sealedFloor = (x: number, z: number, y: number) => (inSealed(x, z, y) ? room!.floor : null);
export const sealedWall = (x: number, z: number, r: number) => !!room?.wall(x, z, r);
export const sealedCamera = () => room?.camera ?? [];
export const sealedSeats = () => room?.seats ?? [];

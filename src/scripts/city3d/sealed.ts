/*
 * A sealed room (docs/deeds-plan.md Phase 2): an inside of its own under a house, reached only by a fade, for walking to
 * ask about (walk.ts, groundheight.ts). Small, for the boot: the room itself (its lists and its drawing) loads with the
 * first door that opens. DOM-free.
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
export interface SealedRoom {
  /** Its inside, wall to wall (x0, z0, x1, z1) */
  rect: SealedRect;
  /** Its floor's height in the world, and its ceiling's over that */
  floor: number;
  ceil: number;
  /** What stops him: partitions and furniture, each `h` tall over the floor (`y0`: its foot, a lintel's) */
  things: readonly { rect: SealedRect; h: number; y0?: number }[];
  seats: readonly SealedSeat[];
}

/** A thing this tall is in the camera's way; it looks over the rest */
const TALL = 0.8;
let room: SealedRoom | null = null;
let boxes: [number, number, number, number, number, number][] = [];

export function setSealed(r: SealedRoom | null) {
  room = r;
  boxes = [];
  if (!r) return;
  const [x0, z0, x1, z1] = r.rect;
  const [lo, hi, t] = [r.floor - 1, r.floor + r.ceil + 1, 0.5];
  // (x0, z0, x1, z1, top, bottom: walk.ts `cameraRoom()`)
  boxes = [
    [x0 - t, z0 - t, x0, z1 + t, hi, lo],
    [x1, z0 - t, x1 + t, z1 + t, hi, lo],
    [x0 - t, z0 - t, x1 + t, z0, hi, lo],
    [x0 - t, z1, x1 + t, z1 + t, hi, lo],
    [x0 - t, z0 - t, x1 + t, z1 + t, hi, r.floor + r.ceil],
    ...r.things.filter((f) => f.h >= TALL).map((f): (typeof boxes)[number] => [f.rect[0], f.rect[1], f.rect[2], f.rect[3], r.floor + f.h, r.floor + (f.y0 ?? 0)]),
  ];
}

/** Is a point, `y` high, in the room? */
export const inSealed = (x: number, z: number, y: number) =>
  !!room && y > room.floor - 0.5 && y < room.floor + room.ceil && x > room.rect[0] - 0.3 && x < room.rect[2] + 0.3 && z > room.rect[1] - 0.3 && z < room.rect[3] + 0.3;
/** Its floor under a point for someone `y` high in it; null for everyone else */
export const sealedFloor = (x: number, z: number, y: number) => (inSealed(x, z, y) ? room!.floor : null);
/** Does someone `r` wide in the room touch its walls or anything standing in it? */
export function sealedWall(x: number, z: number, r: number) {
  if (!room) return false;
  const [x0, z0, x1, z1] = room.rect;
  if (x - r < x0 || x + r > x1 || z - r < z0 || z + r > z1) return true;
  return room.things.some(({ rect: f, y0 }) => !y0 && x + r > f[0] && x - r < f[2] && z + r > f[1] && z - r < f[3]);
}
/** The walk camera's boxes while he's in it: its walls, its ceiling and what's tall in it */
export const sealedCamera = () => boxes;
export const sealedSeats = (): readonly SealedSeat[] => room?.seats ?? [];

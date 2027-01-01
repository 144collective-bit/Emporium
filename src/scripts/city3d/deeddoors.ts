/*
 * The homes whose front doors work (docs/deeds-plan.md Phase 2; this branch's experiment only): Endswood's sixteen
 * bungalows. DOM-free, in a chunk only a build with a game server has.
 *
 * Written down here, not read from the list of homes (deedhomes.ts): the list is the server's, and 16 KB the page doesn't
 * need for these. tests/deedroom.test.ts holds the two together, and each room under its own house, clear of the others.
 */
import { DOOR, ROOM } from './deedroom';
import { SLAB } from './groundheight';
import { officeRoomOf } from './officerect';
import { inSealed } from './sealed';
import { moveOk } from '../net/protocol';

export interface DeedDoor {
  home: string;
  /** Its number on its street, as the list has it: on the plate by its door */
  no: number;
  street: string;
  /** Its front door's middle and the way out of it (a unit), as the list has them */
  door: readonly [number, number];
  out: readonly [number, number];
  /** The middle of its house's floor, without its garage */
  mid: readonly [number, number];
  /** How high its house stands (council.ts `base`) */
  base: number;
}
export const DEED_DOORS: readonly DeedDoor[] = [
  { home: 'bungalow-0', no: 10, street: 'Gate Lane', door: [-235.996, 434.744], out: [0.894, 0.449], mid: [-237.706, 432.576], base: 1.412 },
  { home: 'bungalow-1', no: 4, street: 'Poppy Gardens', door: [-236.608, 418.331], out: [0.901, -0.435], mid: [-239.369, 418.364], base: 0.725 },
  { home: 'bungalow-2', no: 2, street: 'Poppy Gardens', door: [-254.489, 388.113], out: [0.998, -0.065], mid: [-256.908, 389.442], base: 0.174 },
  { home: 'bungalow-3', no: 2, street: 'Alder Crescent', door: [-266.554, 408.065], out: [-0.946, -0.324], mid: [-264.569, 409.983], base: 0.153 },
  { home: 'bungalow-4', no: 2, street: 'Bramble Lane', door: [-285.911, 420.09], out: [-0.978, -0.21], mid: [-283.22, 419.472], base: 0.15 },
  { home: 'bungalow-5', no: 4, street: 'Thorn Street', door: [-274.479, 431.263], out: [-0.466, 0.885], mid: [-274.349, 428.506], base: 0.288 },
  { home: 'bungalow-6', no: 3, street: 'Thorn Street', door: [-266.168, 435.824], out: [-0.495, 0.869], mid: [-265.947, 433.073], base: 0.565 },
  { home: 'bungalow-7', no: 1, street: 'Thorn Street', door: [-257.809, 440.871], out: [-0.556, 0.831], mid: [-255.447, 439.443], base: 0.74 },
  { home: 'bungalow-8', no: 2, street: 'Thorn Street', door: [-270.295, 444.753], out: [0.501, -0.866], mid: [-270.534, 447.503], base: 0.504 },
  { home: 'bungalow-9', no: 3, street: 'Bramble Lane', door: [-285.505, 443.481], out: [-0.981, 0.192], mid: [-283.276, 441.852], base: 0.188 },
  { home: 'bungalow-10', no: 1, street: 'Field Lane', door: [-240.255, 343.877], out: [0.122, -0.993], mid: [-239.4, 346.501], base: 0.266 },
  { home: 'bungalow-11', no: 1, street: 'Bramble Lane', door: [-262.364, 351.237], out: [-0.919, -0.393], mid: [-260.525, 353.296], base: 0.667 },
  { home: 'bungalow-12', no: 1, street: 'Poppy Gardens', door: [-259.325, 367.781], out: [-0.223, 0.975], mid: [-259.908, 365.083], base: 0.669 },
  { home: 'bungalow-13', no: 3, street: 'Poppy Gardens', door: [-233.004, 403.291], out: [-0.943, 0.332], mid: [-230.257, 403.564], base: 0.301 },
  { home: 'bungalow-14', no: 1, street: 'Gate Lane', door: [-220.89, 356.838], out: [1, 0.008], mid: [-223.38, 355.648], base: 0.161 },
  { home: 'bungalow-15', no: 1, street: 'Alder Crescent', door: [-275.17, 402.107], out: [0.991, 0.136], mid: [-277.488, 400.608], base: 0.15 },
];

/** "1 Gate Lane, Endswood": what its door's prompt says, and its NFT's name (deedhomes.ts `homeAddress()` is every home's) */
export const addressOf = (d: DeedDoor) => `${d.no} ${d.street}, Endswood`;

/** The number plate by a door: its size, and how far along the wall from the door's middle, on the side away from the
 * porch lamp (between the door and the hanging basket: council3d.ts `BUNG_PIECES`), and how high its middle is */
export const PLATE = { w: 0.32, h: 0.27, deep: 0.03, along: 0.56, up: 0.98 } as const;
export function plateAt(d: DeedDoor) {
  // (the middle of the house without its garage is always on the lamp's other side)
  const [tx, tz] = [-d.out[1], d.out[0]];
  const side = Math.sign((d.mid[0] - d.door[0]) * tx + (d.mid[1] - d.door[1]) * tz) * PLATE.along;
  const off = PLATE.deep / 2 + 0.005;
  return { x: d.door[0] + tx * side + d.out[0] * off, y: d.base + PLATE.up, z: d.door[1] + tz * side + d.out[1] * off };
}

/** Where the prompt stands in front of a door, and where he comes out to */
export const OUTSIDE = { prompt: 0.75, stand: 1.3 } as const;
const outBy = (d: DeedDoor, by: number) => ({ x: d.door[0] + d.out[0] * by, z: d.door[1] + d.out[1] * by });
/** Walking's yaw for looking along a direction (0 north, PI south, PI / 2 west) */
const yawOf = (x: number, z: number) => Math.atan2(-x, -z);

/** Where the fade puts him: just inside, looking across the lounge (which gives the camera room behind him too); back out on the path, looking at the street */
export const goingIn = (d: DeedDoor) => ({ x: d.mid[0] + ROOM.x - DOOR.stand, z: d.mid[1] + DOOR.z, y: ROOM.floor - SLAB, yaw: yawOf(-0.6, -0.8) });
export const goingOut = (d: DeedDoor) => ({ ...outBy(d, OUTSIDE.stand), y: 0, yaw: yawOf(d.out[0], d.out[1]) });

export const IN = 'deed:in:';
export const OUT = 'deed:out:';
/** Every front door's prompt, out in the street */
const FRONT = DEED_DOORS.map((d) => ({ id: IN + d.home, ...outBy(d, OUTSIDE.prompt), label: addressOf(d) }));
/** The doors' prompts for someone at x, z, `y` high: in a home its way out alone, outside every front door */
export function deedPrompts(x: number, z: number, y: number): readonly { id: string; x: number; z: number; label: string }[] {
  if (!inSealed(x, z, y)) return FRONT;
  const d = DEED_DOORS.find((q) => q.home === homeInside(x, z, y));
  return d ? [{ id: OUT + d.home, x: d.mid[0] + ROOM.x - DOOR.prompt, z: d.mid[1] + DOOR.z, label: 'Go out' }] : [];
}
export const deedDoor = (id: string) => DEED_DOORS.find((d) => id === IN + d.home || id === OUT + d.home);
/** The home someone at x, z, `y` high is inside (or the homes' office or its show home, officerect.ts), or null: worked out from the doors, so it holds before any has opened
 * (remote.ts: those in a home and those in the street don't see each other, nor each other's names) */
export function homeInside(x: number, z: number, y: number): string | null {
  const office = officeRoomOf(x, z, y);
  if (office) return office;
  if (y > ROOM.floor + ROOM.ceil || y < ROOM.floor - 0.5) return null;
  return DEED_DOORS.find((d) => Math.abs(x - d.mid[0]) < ROOM.x + 0.3 && Math.abs(z - d.mid[1]) < ROOM.z + 0.3)?.home ?? null;
}
type Spot = { x: number; y: number; z: number };
/**
 * Whether the page tells the room it jumped there (FLAG.warp): further than it could have gone, or through one of these
 * doors. They're a short jump, 3 tiles for a home's: with a few pictures a second it passes for a sprint on the page's
 * own clock, and a room that heard the two a little closer together put them back in the street.
 */
export const isJump = (from: Spot, to: Spot, dt: number, fl: number) => !moveOk(from, to, dt, fl) || homeInside(from.x, from.z, from.y) !== homeInside(to.x, to.z, to.y);

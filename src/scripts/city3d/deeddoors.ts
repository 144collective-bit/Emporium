/*
 * The homes whose front doors work (docs/deeds-plan.md Phase 2; this branch's experiment only): Endswood's sixteen
 * bungalows. DOM-free, in a chunk only a build with a game server has.
 *
 * Written down here, not read from the list of homes (deedhomes.ts): the list is the server's, and 16 KB the page doesn't
 * need for these. tests/deedroom.test.ts holds the two together, and each room under its own house, clear of the others.
 */
import { DOOR, ROOM } from './deedroom';
import { SLAB } from './groundheight';
import { inSealed } from './sealed';

export interface DeedDoor {
  home: string;
  street: string;
  /** Its front door's middle and the way out of it (a unit), as the list has them */
  door: readonly [number, number];
  out: readonly [number, number];
  /** The middle of its house's floor, without its garage */
  mid: readonly [number, number];
}
export const DEED_DOORS: readonly DeedDoor[] = [
  { home: 'bungalow-0', street: 'Gate Lane', door: [-235.996, 434.744], out: [0.894, 0.449], mid: [-237.706, 432.576] },
  { home: 'bungalow-1', street: 'Poppy Gardens', door: [-236.608, 418.331], out: [0.901, -0.435], mid: [-239.369, 418.364] },
  { home: 'bungalow-2', street: 'Poppy Gardens', door: [-254.489, 388.113], out: [0.998, -0.065], mid: [-256.908, 389.442] },
  { home: 'bungalow-3', street: 'Alder Crescent', door: [-266.554, 408.065], out: [-0.946, -0.324], mid: [-264.569, 409.983] },
  { home: 'bungalow-4', street: 'Bramble Lane', door: [-285.911, 420.09], out: [-0.978, -0.21], mid: [-283.22, 419.472] },
  { home: 'bungalow-5', street: 'Thorn Street', door: [-274.479, 431.263], out: [-0.466, 0.885], mid: [-274.349, 428.506] },
  { home: 'bungalow-6', street: 'Thorn Street', door: [-266.168, 435.824], out: [-0.495, 0.869], mid: [-265.947, 433.073] },
  { home: 'bungalow-7', street: 'Thorn Street', door: [-257.809, 440.871], out: [-0.556, 0.831], mid: [-255.447, 439.443] },
  { home: 'bungalow-8', street: 'Thorn Street', door: [-270.295, 444.753], out: [0.501, -0.866], mid: [-270.534, 447.503] },
  { home: 'bungalow-9', street: 'Bramble Lane', door: [-285.505, 443.481], out: [-0.981, 0.192], mid: [-283.276, 441.852] },
  { home: 'bungalow-10', street: 'Field Lane', door: [-240.255, 343.877], out: [0.122, -0.993], mid: [-239.4, 346.501] },
  { home: 'bungalow-11', street: 'Bramble Lane', door: [-262.364, 351.237], out: [-0.919, -0.393], mid: [-260.525, 353.296] },
  { home: 'bungalow-12', street: 'Poppy Gardens', door: [-259.325, 367.781], out: [-0.223, 0.975], mid: [-259.908, 365.083] },
  { home: 'bungalow-13', street: 'Poppy Gardens', door: [-233.004, 403.291], out: [-0.943, 0.332], mid: [-230.257, 403.564] },
  { home: 'bungalow-14', street: 'Gate Lane', door: [-220.89, 356.838], out: [1, 0.008], mid: [-223.38, 355.648] },
  { home: 'bungalow-15', street: 'Alder Crescent', door: [-275.17, 402.107], out: [0.991, 0.136], mid: [-277.488, 400.608] },
];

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
const FRONT = DEED_DOORS.map((d) => ({ id: IN + d.home, ...outBy(d, OUTSIDE.prompt), label: 'Front door' }));
/** The doors' prompts for someone at x, z, `y` high: in a home its way out alone, outside every front door */
export function deedPrompts(x: number, z: number, y: number): readonly { id: string; x: number; z: number; label: string }[] {
  if (!inSealed(x, z, y)) return FRONT;
  const d = DEED_DOORS.find((q) => q.home === homeInside(x, z, y));
  return d ? [{ id: OUT + d.home, x: d.mid[0] + ROOM.x - DOOR.prompt, z: d.mid[1] + DOOR.z, label: 'Go out' }] : [];
}
export const deedDoor = (id: string) => DEED_DOORS.find((d) => id === IN + d.home || id === OUT + d.home);
/** The home someone at x, z, `y` high is inside, or null: worked out from the doors, so it holds before any has opened
 * (remote.ts: those in a home and those in the street don't see each other, nor each other's names) */
export function homeInside(x: number, z: number, y: number): string | null {
  if (y > ROOM.floor + ROOM.ceil || y < ROOM.floor - 0.5) return null;
  return DEED_DOORS.find((d) => Math.abs(x - d.mid[0]) < ROOM.x + 0.3 && Math.abs(z - d.mid[1]) < ROOM.z + 0.3)?.home ?? null;
}

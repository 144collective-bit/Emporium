/*
 * The homes whose front doors work (docs/deeds-plan.md Phase 2; this branch's experiment only): one so far, a bungalow on
 * Gate Lane up the road from Degen's own gate. DOM-free, in a chunk only a build with a game server has.
 *
 * Written down here, not read from the list of homes (deedhomes.ts): the list is the server's, and 16 KB the page doesn't
 * need for one door. tests/deedroom.test.ts holds the two together.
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
export const DEED_DOORS: readonly DeedDoor[] = [{ home: 'bungalow-14', street: 'Gate Lane', door: [-220.89, 356.838], out: [1, 0.008], mid: [-223.38, 355.648] }];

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
/** The doors' prompts for someone at x, z, `y` high: in the room its way out, outside every front door */
export function deedPrompts(x: number, z: number, y: number): { id: string; x: number; z: number; label: string }[] {
  const inside = inSealed(x, z, y);
  return DEED_DOORS.map((d) => (inside ? { id: OUT + d.home, x: d.mid[0] + ROOM.x - DOOR.prompt, z: d.mid[1] + DOOR.z, label: 'Go out' } : { id: IN + d.home, ...outBy(d, OUTSIDE.prompt), label: 'Front door' }));
}
export const deedDoor = (id: string) => DEED_DOORS.find((d) => id === IN + d.home || id === OUT + d.home);
/** The home someone at x, z, `y` high is inside, or null: worked out from the doors, so it holds before any has opened
 * (remote.ts: those in a home and those in the street don't see each other, nor each other's names) */
export function homeInside(x: number, z: number, y: number): string | null {
  if (y > ROOM.floor + ROOM.ceil || y < ROOM.floor - 0.5) return null;
  return DEED_DOORS.find((d) => Math.abs(x - d.mid[0]) < ROOM.x + 0.3 && Math.abs(z - d.mid[1]) < ROOM.z + 0.3)?.home ?? null;
}

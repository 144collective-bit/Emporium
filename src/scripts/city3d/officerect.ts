/*
 * Where the homes' office's inside is (officeroom.ts), alone: what deeddoors.ts's `homeInside()` asks, on the page and on
 * the server, so neither needs the room's furniture for it. DOM-free.
 */
import { OFFICE, officeAt } from './homeoffice';

/** Half its size each way, its ceiling, its floor's height in the world (as the homes' rooms, deedroom.ts) */
export const OFFICE_ROOM = { x: 2.9, z: 2.5, ceil: 1.5, floor: -2.45 } as const;
/** The middle of its floor: back from the shop's door, its own under that one */
export const OFFICE_MID = officeAt(OFFICE.door, -OFFICE_ROOM.z - 0.3);
/** What `homeInside()` says of somebody in it */
export const OFFICE_ID = 'homes:office';
export const officeHas = (x: number, z: number, y: number) =>
  y > OFFICE_ROOM.floor - 0.5 && y < OFFICE_ROOM.floor + OFFICE_ROOM.ceil && Math.abs(x - OFFICE_MID[0]) < OFFICE_ROOM.x + 0.3 && Math.abs(z - OFFICE_MID[1]) < OFFICE_ROOM.z + 0.3;

/*
 * Where the homes' office's inside is (officeroom.ts), and the show home's (showhome.ts), alone: what deeddoors.ts's `homeInside()` asks, on the page and on
 * the server, so neither needs the office's furniture for it. DOM-free.
 */
import { ROOM } from './deedroom';
import { OFFICE, officeAt } from './homeoffice';

/** Half its size each way, its ceiling, its floor's height in the world (as the homes' rooms, deedroom.ts) */
export const OFFICE_ROOM = { x: 2.9, z: 2.5, ceil: 1.5, floor: -2.45 } as const;
/** The middle of its floor: back from the shop's door, its own under that one */
export const OFFICE_MID = officeAt(OFFICE.door, -OFFICE_ROOM.z - 0.3);
/** What `homeInside()` says of somebody in it */
export const OFFICE_ID = 'homes:office';
/** The show home behind it (showhome.ts), a home's own room (deedroom.ts): the middle of its floor, and what `homeInside()` says in there */
export const SHOW_MID = [OFFICE_MID[0], OFFICE_MID[1] + 7.6] as const;
export const SHOW_ID = 'homes:show';
const within = (mid: readonly number[], hx: number, hz: number, x: number, z: number, y: number) =>
  y > OFFICE_ROOM.floor - 0.5 && y < OFFICE_ROOM.floor + OFFICE_ROOM.ceil && Math.abs(x - mid[0]) < hx + 0.3 && Math.abs(z - mid[1]) < hz + 0.3;
/** Which of the two somebody's in, or null */
export const officeRoomOf = (x: number, z: number, y: number) =>
  within(OFFICE_MID, OFFICE_ROOM.x, OFFICE_ROOM.z, x, z, y) ? OFFICE_ID : within(SHOW_MID, ROOM.x, ROOM.z, x, z, y) ? SHOW_ID : null;
export const officeHas = (x: number, z: number, y: number) => officeRoomOf(x, z, y) !== null;

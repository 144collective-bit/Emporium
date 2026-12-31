/*
 * The show home (docs/estate-agent-plan.md step 2d; this branch's experiment only): the homes' own inside (deedroom.ts),
 * open to everybody behind a door in the homes' office, with a paint chart by its front door. Look at a scheme and use it:
 * the whole home's repainted, for whoever's looking alone; look at the one it's in: the homes that have it. DOM-free; the
 * chart's drawn by showhome3d.ts, and office-ui.ts walks him in and out.
 */
import { LOOKS, type LookId } from './deedlooks';
import { DOOR, ROOM, roomAt } from './deedroom';
import { SLAB } from './groundheight';
import { SHOW_MID as MID } from './officerect';
import type { Sealed } from './sealed';

export const LOOK_IDS = Object.keys(LOOKS) as LookId[];
export const colours = (id: LookId) => `${id[0].toUpperCase()}${id.slice(1)}`;
/** What it says as he comes in */
export const ABOUT = 'Same rooms in every home';

/** The chart on the front wall between the window and the door: its middle along it and up, its size; a column a scheme, the first on the left */
export const CHART = { z: 0.2, y: 0.86, w: 1, h: 0.5 } as const;
/** What of its height a column has, under the heading across the top (scripts/homethumbs.mjs: 80 to 510 of 512) */
export const COLUMN = { h: (430 / 512) * CHART.h, y: CHART.y - (39 / 512) * CHART.h } as const;
/** A column's middle along the wall */
export const chartAt = (i: number) => CHART.z - CHART.w / 2 + ((i + 0.5) * CHART.w) / LOOK_IDS.length;

export const showRoom = () => roomAt(MID);
/** Where the fade puts him: just inside its front door, looking across the lounge (as in a home of his own, deeddoors.ts) */
export const showIn = () => ({ x: MID[0] + ROOM.x - DOOR.stand, z: MID[1] + DOOR.z, y: ROOM.floor - SLAB, yaw: Math.atan2(0.6, 0.8) });

export const SHOW_OUT = 'homes:show:out';
export const PAINT_ID = 'homes:paint:';
export const SAME_ID = 'homes:same:';

interface P3 {
  x: number;
  y: number;
  z: number;
}
/** The scheme he's looking at on the chart, stood near it, or null */
export function chartLookedAt(p: P3, eye: P3, to: P3): LookId | null {
  const wall = MID[0] + ROOM.x;
  if (to.x < 0.3 || wall - p.x > 1.5 || Math.abs(p.z - MID[1] - CHART.z) > 1) return null;
  const t = (wall - eye.x) / to.x;
  const [y, z] = [eye.y + to.y * t - ROOM.floor, eye.z + to.z * t - MID[1]];
  if (Math.abs(y - CHART.y) > CHART.h || Math.abs(z - CHART.z) > CHART.w / 2 + 0.05) return null;
  return LOOK_IDS[Math.min(LOOK_IDS.length - 1, Math.max(0, Math.floor(((z - CHART.z) / CHART.w + 0.5) * LOOK_IDS.length)))];
}
/** Its prompts: the scheme looked at (`now`, the one it's painted in: its homes), and the way back to the office */
export function showPrompts(p: P3, seen: LookId | null, now: LookId) {
  if (seen) return [{ id: (seen === now ? SAME_ID : PAINT_ID) + seen, x: p.x, z: p.z, label: seen === now ? `Homes in ${colours(seen)}` : `Paint it ${colours(seen)}` }];
  return [{ id: SHOW_OUT, x: MID[0] + ROOM.x - DOOR.prompt, z: MID[1] + DOOR.z, label: 'Back to the office' }];
}

/** Two rooms a door apart as one, for walking: he's in one or the other, and the fade between them needn't change what's under him */
export const bothRooms = (a: Sealed, b: Sealed): Sealed => ({
  floor: a.floor,
  seats: [...a.seats, ...b.seats],
  inside: (x, z, y) => a.inside(x, z, y) || b.inside(x, z, y),
  wall: (x, z, r) => (a.inside(x, z, a.floor) ? a : b).wall(x, z, r),
  camera: [...a.camera, ...b.camera],
});

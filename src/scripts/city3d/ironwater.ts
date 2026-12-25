/*
 * Ironside Works' water works (docs/industry-plan.md Phase 3; the quarter's land and streets are industry.ts), on the
 * quarter's north block (`iron-north`), between the riverside road and the ring, at the end of Tank Lane. DOM-free,
 * tested in tests/ironwater.test.ts. Drawn by ironwater3d.ts, solid (`WATER_SOLIDS`: solids.ts), and the
 * bank's stretch a wall (river.ts).
 *
 * - **The settling tanks** (`TANKS`): three round open tanks in a row west of Tank Lane, a low wall round each, a
 *   bridge across to its middle (`TANK`).
 * - **The pump house** (`PUMP_HOUSE`): brick, east of the lane's end, its ridge north to south.
 * - **The intake** (`INTAKE`): a pipe from the pump house under the riverside road's line to a headwall on the river's
 *   bank (`HEADWALL`); buried but for the headwall and a valve chamber by the pump house (`CHAMBER`). The road itself
 *   ends at its turning loop east of the pipe at today's size of world, and runs on over it in the wide one: the
 *   headwall and the chamber stand clear of its line either way.
 * - **The bank's wall** (`BANK_WALL`): the stretch of the river's south bank the headwall stands on, where the water
 *   keeps to its quay line against a stone wall (river.ts `BANKS`); the rest wanders as it does.
 *
 * Fixed world numbers, today's, as industry.ts's. Nothing here is named on a sign yet.
 */
import type { Pt, Rect } from './industry';

/** A solid: x0, z0, x1, z1 and its height (solids.ts `Box`) */
export type WaterBox = [number, number, number, number, number];

/** A settling tank: its radius, its wall's height and thickness, the water's height in it, the bridge's width and
 * how high its rail stands */
export const TANK = { r: 6.5, wall: 1.3, t: 0.35, water: 1.0, bridge: 1.1, rail: 2.3 };
/** The tanks' middles, west to east */
export const TANKS: Pt[] = [
  [-733, 160.5],
  [-716, 160.5],
  [-699, 159.5],
];

/** The pump house: its walls, its eaves and its ridge (along z) */
export const PUMP_HOUSE = { rect: [-686, 151, -672, 162] as Rect, eaves: 5.2, ridge: 7.2 };

/** The riverside road (`ew4-w`: its line and half width) and the river's south quay line (layout.ts `RIVER`) */
export const ROAD = { z: 137, half: 1.7 };
export const QUAY_Z = 131;
/** The intake: the pipe's line from the pump house's north wall to the bank, and how wide it is */
export const INTAKE = { x: -679, from: PUMP_HOUSE.rect[1], to: QUAY_Z + 0.4, w: 1.2 };
/** The valve chamber on it by the pump house: a low concrete box, a hatch on top */
export const CHAMBER = { rect: [INTAKE.x - 1.2, 148.4, INTAKE.x + 1.2, 150.2] as Rect, h: 0.7 };
/** The headwall on the bank: a concrete block at the quay line, the screen in its river face, a rail round its top */
export const HEADWALL = { rect: [INTAKE.x - 3, QUAY_Z + 0.1, INTAKE.x + 3, QUAY_Z + 2.2] as Rect, h: 0.9, rail: 1.0 };
/** The stretch of the south bank made a wall: x0 to x1 (the water at its quay line there; easing back to the wandering
 * bank either side, river.ts) */
export const BANK_WALL: [number, number] = [-690, -668];

/** The tallest thing here */
export const WATER_TALLEST = Math.max(PUMP_HOUSE.ridge, TANK.rail, HEADWALL.h + HEADWALL.rail);

/** The land the headwall keeps clear on the bank (landuse.ts `KEEPS`: no tree by it) */
export const HEADWALL_KEEP: Rect = [HEADWALL.rect[0] - 1.5, HEADWALL.rect[1], HEADWALL.rect[2] + 1.5, HEADWALL.rect[3] + 1];

/** What's solid (the city's: solids.ts): the tanks (a box round each: a ring would
 * leave its water to walk on), the pump house, the valve chamber and the headwall */
export const WATER_SOLIDS: WaterBox[] = [
  ...TANKS.map(([x, z]): WaterBox => [x - TANK.r, z - TANK.r, x + TANK.r, z + TANK.r, TANK.wall]),
  [...PUMP_HOUSE.rect, PUMP_HOUSE.ridge],
  [...CHAMBER.rect, CHAMBER.h],
  [...HEADWALL.rect, HEADWALL.h + HEADWALL.rail],
];

/*
 * The west tower's pool hall and darts lounge (docs/emporium-plan.md Phase 8, the owner's calls, 2026-12-03: pool in
 * 3D at the table, darts in 3D at the oche): where the tables and the boards stand, where you stand to play each, the
 * camera's views, and their feet for the walls. DOM-free (on `DOM_FREE`), tested in tests/poolhall.test.ts; the rules
 * are arcade-pool.ts and arcade-darts.ts, the drawing poolhall3d.ts, the prompts complexlifts.ts, the walls
 * complexinside.ts.
 *
 * - **The pool hall**, the tower's floors 1 to 4 (its first zone): two tables a floor, along the plate's x, north and
 *   south of the core (8-ball the north's, 9-ball the south's), each lit by a long lamp over it.
 * - **The darts lounge**, floors 5 and 6: two boards a floor on a dark backboard along the plate's north, the oche a
 *   line on the floor in front of each (501 the west board's, round the clock the east's).
 *
 * Positions are on the tower's plate (x, z out from its middle, turned with its floor: complexplan.ts `toWorld()`).
 * The rules' table is x −1 to 1 by z −0.5 to 0.5 (arcade-pool.ts `TABLE`), drawn `TABLE_K` to the unit; their board
 * is radius 1 to the double's edge (arcade-darts.ts), drawn `BOARD_R` across.
 */
import type { ArcadeId } from './tycoon';
import { TOWERS, towerTurn } from './complex';
import { toWorld, towerY } from './complexplan';

const west = TOWERS.find((t) => t.id === 'west')!;

/** The table: the rules' unit in the world, its bed's size, its frame round it, its height */
export const TABLE_K = 0.78;
export const POOL_TABLE = { bed: [2 * TABLE_K, TABLE_K] as const, rail: 0.1, h: 0.52 } as const;
/** Its whole footprint (bed and rails), half across x and z */
export const TABLE_HALF = [TABLE_K + POOL_TABLE.rail, TABLE_K / 2 + POOL_TABLE.rail] as const;

/** A table: its floor (0-based), its middle on the plate, its game, where you stand to play it (its west end) */
export interface PoolTable {
  floor: number;
  lx: number;
  lz: number;
  game: Extract<ArcadeId, 'pool8' | 'pool9'>;
  stand: { lx: number; lz: number };
}
export const POOL_FLOORS = [0, 1, 2, 3];
export const POOL_TABLES: PoolTable[] = POOL_FLOORS.flatMap((floor) =>
  ([
    [2.95, 'pool8'],
    [-2.95, 'pool9'],
  ] as const).map(([lz, game]) => ({ floor, lx: 0, lz, game, stand: { lx: -(TABLE_HALF[0] + 0.42), lz } })),
);

/** The board: its scoring ring's radius (the rules' 1), the whole board's, its middle's height, the backboard */
export const BOARD_R = 0.117;
export const BOARD = { r: 0.16, y: 1.18, back: { w: 0.9, h: 1.3, y0: 0.45, d: 0.08 } } as const;
/** How far the oche is from the board */
export const OCHE = 1.6;
/** A board: its floor, its middle on the plate (on the backboard's face, facing −z), its game, the oche's spot */
export interface DartLane {
  floor: number;
  lx: number;
  lz: number;
  game: Extract<ArcadeId, 'darts' | 'clock'>;
  stand: { lx: number; lz: number };
}
export const DART_FLOORS = [4, 5];
const BOARD_Z = 4.0;
export const DART_LANES: DartLane[] = DART_FLOORS.flatMap((floor) =>
  ([
    [-1.0, 'darts'],
    [1.0, 'clock'],
  ] as const).map(([lx, game]) => ({ floor, lx, lz: BOARD_Z, game, stand: { lx, lz: BOARD_Z - OCHE } })),
);

/** Every spot's games in one list (a prompt's index: `arcade:<game>@<index>`) */
export type TableSpot = (PoolTable & { kind: 'pool' }) | (DartLane & { kind: 'darts' });
export const TABLE_SPOTS: TableSpot[] = [...POOL_TABLES.map((t) => ({ ...t, kind: 'pool' as const })), ...DART_LANES.map((l) => ({ ...l, kind: 'darts' as const }))];

/** A floor's height (its slab's top: the walking height) and turn */
export const floorY = (i: number) => towerY(west, i);
export const floorTurn = (i: number) => towerTurn(west, i);
/** A point on floor `i`'s plate in the world */
export const onPlate = (i: number, lx: number, lz: number) => toWorld(west.cx, west.cz, floorTurn(i), lx, lz);
export const WEST = { cx: west.cx, cz: west.cz, half: west.half } as const;

type Rect = [number, number, number, number];
/** What stands on each floor (on the plate, `[x0, z0, x1, z1]`), for the walls: the tables, the backboards */
export function hallFeet(): { floor: number; b: Rect }[] {
  const out: { floor: number; b: Rect }[] = POOL_TABLES.map((t) => ({ floor: t.floor, b: [t.lx - TABLE_HALF[0], t.lz - TABLE_HALF[1], t.lx + TABLE_HALF[0], t.lz + TABLE_HALF[1]] }));
  for (const l of DART_LANES) out.push({ floor: l.floor, b: [l.lx - BOARD.back.w / 2, l.lz, l.lx + BOARD.back.w / 2, l.lz + BOARD.back.d + 0.1] });
  return out;
}

/** Where he stands to play a spot (the world, and facing it: walk.ts's yaw, 0 facing −z) */
export function standAt(s: PoolTable | DartLane): { x: number; z: number; y: number; yaw: number } {
  const [x, z] = onPlate(s.floor, s.stand.lx, s.stand.lz);
  const [tx, tz] = onPlate(s.floor, s.lx, s.lz);
  return { x, z, y: floorY(s.floor), yaw: Math.atan2(-(tx - x), -(tz - z)) };
}

type V3 = { x: number; y: number; z: number };
/** A table's point in the world: the rules' x, z on its bed, `h` over the floor */
export function tablePoint(t: PoolTable, x: number, z: number, h: number = POOL_TABLE.h): V3 {
  const [wx, wz] = onPlate(t.floor, t.lx + x * TABLE_K, t.lz + z * TABLE_K);
  return { x: wx, y: floorY(t.floor) + h, z: wz };
}
/** A board's point in the world: the rules' x (right as you face it), y (up), `out` off its face */
export function boardPoint(l: DartLane, x: number, y: number, out = 0): V3 {
  // (it faces −z on the plate: its right, as you face it from the oche, is the plate's −x)
  const [wx, wz] = onPlate(l.floor, l.lx - x * BOARD_R, l.lz - out);
  return { x: wx, y: floorY(l.floor) + BOARD.y + y * BOARD_R, z: wz };
}

/**
 * The camera at a table: behind the cue ball along the aim, looking down the shot (the rules' cue ball at `cx, cz`,
 * aiming `aim`); between shots (`null`), from his end of it
 */
export function poolView(t: PoolTable, cue: { x: number; z: number; aim: number } | null): { eye: V3; at: V3 } {
  if (!cue) {
    // (from over his shoulder at its end, under the ceiling)
    const at = tablePoint(t, 0.1, 0, POOL_TABLE.h);
    const eye = tablePoint(t, -1.75, 0.12, POOL_TABLE.h + 0.8);
    return { eye, at };
  }
  const [dx, dz] = [Math.cos(cue.aim), Math.sin(cue.aim)];
  const eye = tablePoint(t, cue.x - dx * 0.95, cue.z - dz * 0.95, POOL_TABLE.h + 0.55);
  const at = tablePoint(t, cue.x + dx * 0.6, cue.z + dz * 0.6, POOL_TABLE.h);
  return { eye, at };
}
/** The camera at the oche: over his shoulder, on the board */
export function dartsView(l: DartLane): { eye: V3; at: V3 } {
  // (back from him and out to the lane's outer side, so he stands in the frame's near corner, throwing)
  const [ex, ez] = onPlate(l.floor, l.stand.lx + Math.sign(l.lx) * 0.38, l.stand.lz - 1.05);
  return { eye: { x: ex, y: floorY(l.floor) + 1.38, z: ez }, at: boardPoint(l, 0, -2.6) };
}

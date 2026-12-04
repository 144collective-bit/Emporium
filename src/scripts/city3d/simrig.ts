/*
 * The east tower's racing simulators (docs/emporium-plan.md Phase 13, the owner's calls, 2026-12-03: a rig to sit in,
 * racing the kart park's circuits on the kart's own physics against the clock). DOM-free (on `DOM_FREE`), tested in
 * tests/simrig.test.ts; the race's rules arcade-sim.ts (kart-sim.ts underneath), its picture arcade-sim-view.ts, the
 * rigs drawn by simrig3d.ts in the inside's chunk, the prompts complexlifts.ts (through gamefloors.ts `GAME_SPOTS`),
 * the walls complexinside.ts.
 *
 * - **The floors**: the east tower's T1-4 (`SIM_FLOORS`), a course each (`SIM_COURSES`): the circuit, the circuit the
 *   other way, Riverside Raceway, Riverside the other way.
 * - **The rigs**: four a floor, two along the plate's north edge and two along its south (`RIGS`), each facing out
 *   at the glass: a bucket seat at its back, the wheel and pedals in front of it, three screens round the front.
 *   You walk up beside it, and the game sits him in it (`rigStand()`, its `seat`).
 *
 * Positions are on the tower's plate (x, z out from its middle, turned with its floor: complexplan.ts `toWorld()`).
 */
import { TOWERS, towerTurn } from './complex';
import { toWorld, towerY } from './complexplan';
import type { RaceCourseId } from './kartcircuit';

type Rect = [number, number, number, number];
type V3 = { x: number; y: number; z: number };
const east = TOWERS.find((t) => t.id === 'east')!;

/** The sims' floors (the east tower's, 0-based: T1-4) and each one's course */
export const SIM_FLOORS = [0, 1, 2, 3];
export const SIM_COURSES: RaceCourseId[] = ['circuit', 'circuit-reverse', 'riverside', 'riverside-reverse'];
export const simCourse = (floor: number): RaceCourseId => SIM_COURSES[Math.max(0, SIM_FLOORS.indexOf(floor))];

/** A rig: `w` across, `l` from the seat's back to the screens' front; how far out its middle stands; the seat's
 * middle from the rig's back, its hips' height; the screens' middle height */
export const RIG = { w: 0.92, l: 1.6, z: 3.32, seat: 0.42, hip: 0.4, screen: 0.92 } as const;
export interface Rig {
  floor: number;
  /** Its middle across the plate's x; its side (1: the plate's +z edge, facing +z; −1 the other) */
  lx: number;
  side: 1 | -1;
}
/** The rigs' x across the plate, two a side (clear of the stairs' ends and the lift doors in the middle) */
export const RIG_X = [-1.6, 1.6];
export const RIGS: Rig[] = SIM_FLOORS.flatMap((floor) => ([1, -1] as const).flatMap((side) => RIG_X.map((lx) => ({ floor, lx, side }))));

export const simY = (i: number) => towerY(east, i);
export const simTurn = (i: number) => towerTurn(east, i);
export const onSim = (i: number, lx: number, lz: number): [number, number] => toWorld(east.cx, east.cz, simTurn(i), lx, lz);
const v3 = (i: number, lx: number, lz: number, h: number): V3 => {
  const [x, z] = onSim(i, lx, lz);
  return { x, y: simY(i) + h, z };
};
/** Along a rig from its back (0) to its front (`RIG.l`), as the plate's z */
export const rigZ = (r: Rig, along: number) => r.side * (RIG.z - RIG.l / 2 + along);

/** A rig's footprint on the plate (x0, z0, x1, z1) */
export function rigRect(r: Rig): Rect {
  const [a, b] = [rigZ(r, 0), rigZ(r, RIG.l)];
  return [r.lx - RIG.w / 2, Math.min(a, b), r.lx + RIG.w / 2, Math.max(a, b)];
}
/** What stops you on the sims' floors: the rigs */
export function simFeet(): { floor: number; b: Rect }[] {
  return RIGS.map((r) => ({ floor: r.floor, b: rigRect(r) }));
}

/**
 * Where you stand to get in: beside the rig on its inner side (toward the plate's middle), by the seat, facing the
 * way the rig faces; `seat` is where he's sat (its middle, its hips' height over the floor) when the race starts
 */
export function rigStand(r: Rig): { x: number; z: number; y: number; yaw: number; seat: { x: number; z: number; h: number } } {
  const inner = -Math.sign(r.lx) || 1;
  const [x, z] = onSim(r.floor, r.lx + inner * (RIG.w / 2 + 0.34), rigZ(r, RIG.seat));
  const [tx, tz] = onSim(r.floor, r.lx + inner * (RIG.w / 2 + 0.34), rigZ(r, RIG.l + 1));
  const [sx, sz] = onSim(r.floor, r.lx, rigZ(r, RIG.seat));
  return { x, z, y: simY(r.floor), yaw: Math.atan2(-(tx - x), -(tz - z)), seat: { x: sx, z: sz, h: RIG.hip } };
}
/** The camera onto the rig's screens: from behind the seat, over his head */
export function rigView(r: Rig): { eye: V3; at: V3 } {
  return { eye: v3(r.floor, r.lx, rigZ(r, -0.55), 1.3), at: v3(r.floor, r.lx, rigZ(r, RIG.l - 0.1), RIG.screen) };
}

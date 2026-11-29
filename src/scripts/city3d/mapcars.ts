/*
 * The cars to drive in a map city (docs/meridian-plan.md, "The cars"; DOM-free, tested in tests/mapcars.test.ts):
 * Sector 7's own (carspec.ts `CARS`, mycar.ts `DRIVE` and `FEEL`: the same models, the same feel each), and the
 * Shrike made for Port Meridian. They're all free to pick here (the owner's call, 2026-11-29: "allow car selection
 * too"); nothing is bought or owned in a map city yet.
 *
 * A map city's roads are long and wide, so its cars run at a faster pace than Sector 7's streets allow (the owner:
 * "the car needs to be faster"): `PACE` scales the top speed, the pick-up and the brakes of every one of them, and
 * nothing else of how they handle.
 */
import { CARS } from './carspec';
import { tune, type DriveTune } from './carstep';
import { SHRIKE } from './mapdrive';
import { CAR_PAINTS, DRIVE, FEEL, PLAYER_CARS, type PlayerCar } from './mycar';

export type MapCarId = 'shrike' | PlayerCar;
/** The cars on offer, the city's own first */
export const MAP_CARS: readonly MapCarId[] = ['shrike', ...PLAYER_CARS];
export const DEFAULT_MAP_CAR: MapCarId = 'shrike';
export const cleanMapCar = (v: unknown): MapCarId => (MAP_CARS.includes(v as MapCarId) ? (v as MapCarId) : DEFAULT_MAP_CAR);

/** How much faster than on Sector 7's streets a car is in a map city: its top speed, its pick-up, its brakes */
export const PACE = { top: 1.8, accel: 1.55, brake: 1.4 } as const;

/** What the picker shows of a car, and what the drawing and the driving need of it */
export interface MapCarCard {
  id: MapCarId;
  name: string;
  kind: string;
  /** 0..1, for the three bars */
  speed: number;
  accel: number;
  grip: number;
  /** Its size in the world: length, width, wheel radius */
  L: number;
  W: number;
  r: number;
  /** One gear (an electric car) */
  electric: boolean;
  /** Its paint, when it's one of Sector 7's models (the Shrike is its own colour) */
  paint: string;
}
export function mapCar(id: MapCarId): MapCarCard {
  if (id === 'shrike') return { id, name: SHRIKE.name, kind: 'Port special', ...SHRIKE.drive, L: SHRIKE.L, W: SHRIKE.W, r: SHRIKE.r, electric: false, paint: '#d9dde8' };
  const [s, d] = [CARS[id], DRIVE[id]];
  // (each model its own paint, by its place in the list)
  const paint = CAR_PAINTS[(PLAYER_CARS.indexOf(id) * 5 + 4) % CAR_PAINTS.length].hex;
  return { id, name: s.name, kind: d.kind, speed: d.speed, accel: d.accel, grip: d.grip, L: s.L, W: s.W, r: s.r, electric: !!d.electric, paint };
}

/** A car's handling in a map city: its own, as Sector 7 has it, at the map cities' pace */
export function mapTune(id: MapCarId): DriveTune {
  const t =
    id === 'shrike'
      ? tune(SHRIKE.drive, { L: SHRIKE.L, W: SHRIKE.W, wheelbase: SHRIKE.wheelbase }, SHRIKE.feel)
      : tune(DRIVE[id], { L: CARS[id].L, W: CARS[id].W, wheelbase: CARS[id].axles[1] - CARS[id].axles[0] }, FEEL[id]);
  return { ...t, top: t.top * PACE.top, accel: t.accel * PACE.accel, brake: t.brake * PACE.brake };
}

/** The cameras at the wheel, a press of V at a time (as Sector 7's: near, far, then the driver's eye) */
export const MAP_VIEWS = ['near', 'far', 'first'] as const;
export type MapView = (typeof MAP_VIEWS)[number];
export const nextMapView = (v: MapView): MapView => MAP_VIEWS[(MAP_VIEWS.indexOf(v) + 1) % MAP_VIEWS.length];

/** How far the body leans in a turn and tips under the pedals, from what the car's doing (radians, small) */
export function leanOf(c: { speed: number; yawRate: number }, accel: number): { roll: number; pitch: number } {
  const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  return { roll: clamp(c.yawRate * c.speed * 0.0035, 0.07), pitch: clamp(-accel * 0.0025, 0.035) };
}

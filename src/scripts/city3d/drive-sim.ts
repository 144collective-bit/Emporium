/*
 * How your car drives: arcade handling and soft collisions. Like the combat
 * rules it's kept free of the DOM and of scene code (drive.ts is the view),
 * so a game server could run it later.
 *
 * Units are tiles (about 1.8 m) and seconds. The car faces +x at yaw 0;
 * turning left raises the yaw (three.js's rotation about y).
 *
 * - Speed builds and tapers to the car's top speed (its model's number plus
 *   the garage's engine mods); brake, then reverse.
 * - Steering is a bicycle model: tighter at low speed, gentler when fast.
 * - Grip decides how quickly the car's slide follows its nose.
 * - Each model has its own feel (vehicle plan Phase 4, `Feel`: mycar.ts
 *   `FEEL`): its weight (how quickly it answers the wheel), how loose its
 *   tail is, whether the back wheels drive it, its steering's speed and
 *   lock.
 * - **Drifting** (`CarState.drift`, 0..1): a held slide. The handbrake at a
 *   roll starts one, and so does full power through a turn in a rear-drive
 *   car (as much as its tail is loose); throttle keeps it going while the
 *   tail is out, steering into the turn holds the angle and counter-steer
 *   brings the nose back; lift off and straighten and the grip comes back.
 *   Still arcade: the slide never goes past `DRIFT.most` from the nose,
 *   and with the wheel straight every slide recovers.
 * - Collisions are soft and safe: the car is three circles along its length;
 *   it slides along walls and bumps off other cars and people, losing speed,
 *   never hurting anyone.
 */
import type { Box } from './solids';
import { RIVER, WALL_OUT } from './layout';
import { edgeSamples, topsAt } from './river';
import { riverCrossings } from './streetplan';
import { LAKE_C, LAKE_WALLS } from './westlake';
import { BASIN_WALLS, inDocks } from './docks';

export * from './carstep';
import { stepCarIn, type CarState, type DriveInput, type DriveTune } from './carstep';

export interface DriveWorld {
  /** Solid boxes: x0, z0, x1, z1, height */
  boxes: Box[];
  /** Things to bump softly: other cars, people (circles) */
  soft: { x: number; z: number; r: number }[];
  /** Up on the raised highway (viaground.ts): the river's, the lake's and the basin's walls are below */
  up?: boolean;
}

/**
 * How far round a car the solid boxes need gathering for a step (the collision
 * grid's `near()`): its length, how far it goes and a push or two. The tests
 * check a step with only these boxes ends exactly where it would with all.
 */
export const reachOf = (c: { speed: number }) => 8 + Math.abs(c.speed) * 0.05;

/** How long each piece of the river's wall is along x (it follows the water's edges: river.ts) */
export const WALL_STEP = 2;
/**
 * The river is a wall except where the bridges cross it (the river's run and its bridges from the street plan:
 * growth plan Phase 5): in pieces `WALL_STEP` long, west to east, each over the water there, the further of its
 * edges along the piece and a little more (river plan step 1: the banks curve)
 */
export const RIVER_WALLS: Box[] = (() => {
  const { run, bridges } = riverCrossings();
  const out: Box[] = [];
  const stretch = (a: number, b: number) => {
    const k = Math.max(1, Math.ceil((b - a) / WALL_STEP));
    for (let i = 0; i < k; i++) {
      const [p0, p1] = [a + ((b - a) * i) / k, a + ((b - a) * (i + 1)) / k];
      // (at the tops of the banks' slopes, where they slope down to the water: river plan step 2)
      const e = edgeSamples(p0, p1, (p1 - p0) / 2).map((q) => topsAt(q.x));
      out.push([p0, Math.min(...e.map((q) => q[0])) - 0.3, p1, Math.max(...e.map((q) => q[1])) + 0.3, 2]);
    }
  };
  let at = run[0] - WALL_OUT;
  for (const [g0, g1] of bridges) {
    stretch(at, g0 + 0.1);
    at = g1 - 0.1;
  }
  // (on to the wall's foot at either end: the river runs to its inner face, docs/wall-plan.md Phase 3)
  stretch(at, run[1] + WALL_OUT);
  return out;
})();
/** The river's walls a car at x might touch (`reach` either way): they're in order along x */
export function riverWallsNear(x: number, reach: number): Box[] {
  let lo = 0;
  let hi = RIVER_WALLS.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (RIVER_WALLS[mid][2] < x - reach) lo = mid + 1;
    else hi = mid;
  }
  const out: Box[] = [];
  for (let i = lo; i < RIVER_WALLS.length && RIVER_WALLS[i][0] <= x + reach; i++) out.push(RIVER_WALLS[i]);
  return out;
}

/**
 * One step in Sector 7: the shared step (carstep.ts) with the city's own walls round the car's boxes. Returns how
 * hard it hit something (0 if nothing), for a bump sound and a shake.
 */
export function stepCar(c: CarState, inp: DriveInput, t: DriveTune, dt: number, world: DriveWorld, bounds: Box): number {
  // (Westlake Park's lake only when the car's anywhere near it)
  // (and the Docks' basin when it's in the docks: docks.ts)
  const walls = world.up ? world.boxes : world.boxes.concat(
    c.z > RIVER[0] - 8 && c.z < RIVER[1] + 8 ? riverWallsNear(c.x, 6) : [],
    Math.hypot(c.x - LAKE_C[0], c.z - LAKE_C[1]) < 50 ? LAKE_WALLS : [],
    inDocks(c.x, c.z, 8) ? BASIN_WALLS : []
  );
  return stepCarIn(c, inp, t, dt, walls, world.soft, bounds);
}

/* ---------- What the car shows and sounds (city life plan, Phase 2) ---------- */

/** The car's lights this frame */
export interface CarLights {
  /** Brake lights: braking from a roll, or the handbrake on the move */
  brake: boolean;
  /** Reversing lights */
  reverse: boolean;
  /** The indicator flashing, if any */
  turn: 'L' | 'R' | null;
}

/** Below this speed (tiles/s) steering is a turn, not a lane change: the indicators follow the wheel */
export const SIGNAL_SPEED = 2.5;
/** How long an indicator stays on after the wheel straightens (seconds) */
export const SIGNAL_HOLD = 1.2;

/** The indicators' memory: the side lit and how long it has left */
export interface TurnSignal {
  side: 'L' | 'R' | null;
  hold: number;
}
export const newSignal = (): TurnSignal => ({ side: null, hold: 0 });

/**
 * The lights from the car's state and the driver's input. The indicators come on with the wheel below
 * SIGNAL_SPEED (and at a stop) and stay SIGNAL_HOLD after it straightens, so they don't flicker with the stick.
 */
export function carLights(c: CarState, inp: DriveInput, sig: TurnSignal, dt: number): CarLights {
  const brake = (inp.throttle < -0.05 && c.speed > 0.3) || (inp.handbrake && Math.abs(c.speed) > 0.3);
  const reverse = c.speed < -0.2;
  if (Math.abs(c.speed) < SIGNAL_SPEED && Math.abs(inp.steer) > 0.5) {
    sig.side = inp.steer > 0 ? 'R' : 'L';
    sig.hold = SIGNAL_HOLD;
  } else if (sig.side) {
    sig.hold -= dt;
    if (sig.hold <= 0) sig.side = null;
  }
  return { brake, reverse, turn: sig.side };
}

/** Where the gearbox shifts up, as shares of the top speed */
export const GEARS = [0.22, 0.45, 0.7];

/**
 * The gear for a speed: 'R' in reverse, 'N' stopped with no throttle, else 1-4; and the engine's revs
 * (0..1) climbing through each gear and dropping at the shift
 */
export function gearOf(speed: number, top: number, throttle = 0): { gear: 'R' | 'N' | 1 | 2 | 3 | 4; revs: number } {
  if (speed < -0.2) return { gear: 'R', revs: Math.min(1, -speed / 3.5) };
  if (Math.abs(speed) < 0.2 && Math.abs(throttle) < 0.05) return { gear: 'N', revs: 0 };
  const f = Math.max(0, speed / top);
  let g = 0;
  while (g < GEARS.length && f >= GEARS[g]) g++;
  const lo = g ? GEARS[g - 1] : 0;
  const hi = g < GEARS.length ? GEARS[g] : 1.08;
  return { gear: (g + 1) as 1 | 2 | 3 | 4, revs: Math.min(1, 0.25 + 0.75 * ((f - lo) / (hi - lo))) };
}

/**
 * A single-speed's one gear: an electric car's (vehicle plan Phase 6, the Glow Pod) or your kart's (the polish
 * pass's sound phase: a kart has no gearbox). 'R', 'N' as gearOf, else `drive` ('D' for the motor, 1 for the
 * kart); the revs climb smoothly with the speed, no shifts
 */
export function motorOf<D extends 'D' | 1 = 'D'>(speed: number, top: number, throttle = 0, drive: D = 'D' as D): { gear: 'R' | 'N' | D; revs: number } {
  if (speed < -0.2) return { gear: 'R', revs: Math.min(1, -speed / 3.5) };
  if (Math.abs(speed) < 0.2 && Math.abs(throttle) < 0.05) return { gear: 'N', revs: 0 };
  return { gear: drive, revs: Math.min(1, Math.max(0, speed / top)) };
}

/** A tyre leaves a mark past this much sideways speed (tiles/s) */
export const SKID_SLIP = 1.2;

/**
 * How hard the tyres are sliding: the speed sideways to the nose (tiles/s), 0 under SKID_SLIP unless the
 * handbrake is on at a roll. The marks and the screech follow it.
 */
export function skidding(c: CarState, inp: DriveInput): number {
  const nx = Math.cos(c.yaw);
  const nz = -Math.sin(c.yaw);
  const side = Math.abs(c.vx * nz - c.vz * nx);
  if (inp.handbrake && Math.abs(c.speed) > 1.5) return Math.max(side, 1.5);
  return side >= SKID_SLIP ? side : 0;
}

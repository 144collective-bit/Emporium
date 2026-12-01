/*
 * Driving in a map city (docs/meridian-plan.md, Phase 3; DOM-free, tested in tests/mapdrive.test.ts): the car's
 * own rules are Sector 7's (carstep.ts: the same handling, drifting and soft collisions), and this adds what a city
 * on several levels needs: which road or ground the car stands on, at what height; driving off an edge and falling
 * to the level below (the owner's call: no barrier holds you on a sky road); landing; leaving the ground over a
 * crest at speed (the jumps); a tunnel's walls; and the water, which puts you back on the last road you were on.
 *
 * Nobody is hurt and nothing breaks: a fall or a splash costs speed, never the car.
 */
import { circles, newCar, stepCarIn, tune, type Box, type CarState, type DriveInput, type DriveTune, type Feel } from './carstep';
import type { Roads, Surface } from './maproads';

/** The car made for Port Meridian (the owner's call, 2026-11-28: a new car for this city): a made-up name and its numbers */
export const SHRIKE = {
  name: 'Shrike',
  /** Length, width, wheelbase, wheel radius, roof height (tiles: a Sector 7 sports car's size) */
  L: 2.5,
  W: 1.06,
  wheelbase: 1.6,
  r: 0.2,
  h: 0.62,
  /** Its handling as Sector 7's cars have theirs (mycar.ts `DRIVE`, `FEEL`): quick, rear-driven, a tail that steps out */
  drive: { speed: 0.9, accel: 0.85, grip: 0.8 },
  feel: { mass: 0.85, loose: 0.45, rwd: true, steerRate: 4.2, lock: 0.64 } satisfies Feel,
} as const;
export const shrikeTune = (): DriveTune => tune(SHRIKE.drive, { L: SHRIKE.L, W: SHRIKE.W, wheelbase: SHRIKE.wheelbase }, SHRIKE.feel);

/** Falling, in tiles/s² */
export const GRAVITY = 24;
/** The highest step a car climbs without a ramp (a kerb), and the drop it rolls down without leaving the ground */
export const STEP_UP = 0.5;
export const STEP_DOWN = 0.45;
/** How fast upward a car must be going over a crest to leave the ground, and how sharply the ground must fall away (tiles/s in a step, past gravity's) */
export const LAUNCH = 2.2;
export const LIP = 1;
/** A grounded car's climb or drop, in tiles/s, is never counted past this (a kerb is a jolt, not a launch) */
const VY_MAX = 22;
/** The steepest ground that counts as a slope: a sharper change of height is a step (a kerb), which gives the car no upward speed */
const SLOPE_MAX = 1.3;

export interface MapCar extends CarState {
  /** Its wheels' height */
  y: number;
  vy: number;
  /** Off the ground: falling or flying */
  air: boolean;
  /** The road under it, by its street's id ('' on open ground or in the air) */
  on: string;
  /** Up on a pavement (a kerb up from its road) */
  kerb?: boolean;
  /** Where it last stood on a road: where the water puts it back */
  last: { x: number; z: number; y: number; yaw: number };
}
export const newMapCar = (x: number, y: number, z: number, yaw: number): MapCar => ({ ...newCar(x, z, yaw), y, vy: 0, air: false, on: '', last: { x, z, y, yaw } });

/** A solid thing with a height: x0, z0, x1, z1, its foot and its top (a pier, a tower) */
export type Solid = [number, number, number, number, number, number];

/**
 * A solid thing turned to any angle (a building, a pylon): its middle, half its size along its own two ways, those
 * ways (`c`, `s`: the cos and sin of its turn; its width runs along (c, s), its depth along (-s, c)), its foot and top
 */
export interface Block {
  x: number;
  z: number;
  hw: number;
  hd: number;
  c: number;
  s: number;
  foot: number;
  top: number;
}
/** Blocks filed by square, for finding the ones near a car quickly */
export interface BlockGrid {
  near(x: number, z: number): readonly Block[];
  readonly all: readonly Block[];
}
const BLOCK_CELL = 16;
export function blockGrid(blocks: readonly Block[]): BlockGrid {
  const cells = new Map<number, Block[]>();
  const key = (cx: number, cz: number) => (cx + 1024) * 4096 + (cz + 1024);
  for (const b of blocks) {
    // (filed under every square its turned footprint can reach)
    const r = Math.hypot(b.hw, b.hd) + 2;
    for (let cx = Math.floor((b.x - r) / BLOCK_CELL); cx <= Math.floor((b.x + r) / BLOCK_CELL); cx++)
      for (let cz = Math.floor((b.z - r) / BLOCK_CELL); cz <= Math.floor((b.z + r) / BLOCK_CELL); cz++) {
        const k = key(cx, cz);
        const list = cells.get(k);
        if (list) list.push(b);
        else cells.set(k, [b]);
      }
  }
  const none: Block[] = [];
  return { all: blocks, near: (x, z) => cells.get(key(Math.floor(x / BLOCK_CELL), Math.floor(z / BLOCK_CELL))) ?? none };
}

export interface MapWorld {
  roads: Pick<Roads, 'at' | 'ground' | 'wet'>;
  solids: readonly Solid[];
  /** What stands turned to any angle: the monorail's pylons and cores (mapmono.ts), buildings to come */
  blocks?: BlockGrid;
  /** The edge of the level: x0, z0, x1, z1 */
  bounds: [number, number, number, number];
}

/** What a step did, for the sound, the shake and the hint */
export interface DriveEvents {
  /** How hard it hit a wall (0 if nothing) */
  hit: number;
  /** How hard it landed (the speed it came down at; 0 if it didn't land this step) */
  landed: number;
  /** It left the ground this step */
  launched: boolean;
  /** It went into the water and was put back on the road */
  splash: boolean;
}

/**
 * What a car at height `y` stands on at a point: the highest road or ground it can be on, that is, not more than a
 * kerb above its wheels (a sky road overhead isn't it; under the land in a tunnel, the land isn't either). Null when
 * there's nothing: it's inside something (a tunnel's wall, the ground beside a tunnel).
 */
export function supportAt(roads: MapWorld['roads'], x: number, z: number, y: number): { y: number; road: Surface | null } | null {
  let best: { y: number; road: Surface | null } | null = null;
  for (const s of roads.at(x, z)) if (s.y <= y + STEP_UP && (!best || s.y > best.y)) best = { y: s.y, road: s };
  const g = roads.ground(x, z);
  if (g <= y + STEP_UP && (!best || g > best.y + 0.02)) best = { y: g, road: null };
  return best;
}

/** One step of a car in a map city. Changes `car`; returns what happened. */
export function stepMapCar(car: MapCar, inp: DriveInput, t: DriveTune, dt: number, world: MapWorld): DriveEvents {
  const ev: DriveEvents = { hit: 0, landed: 0, launched: false, splash: false };
  const [px, pz] = [car.x, car.z];
  const [x0, z0, x1, z1] = world.bounds;
  if (!car.air) {
    // What stands at the car's own height: a pier beside it, not the deck's piers far below or a tower's top above
    const walls: Box[] = [];
    for (const s of world.solids) if (car.y < s[5] - 0.2 && car.y + 0.9 > s[4] && Math.abs((s[0] + s[2]) / 2 - car.x) < 40 && Math.abs((s[1] + s[3]) / 2 - car.z) < 40) walls.push([s[0], s[1], s[2], s[3], 1]);
    ev.hit = stepCarIn(car, inp, t, dt, walls, [], [x0, z0, x1, z1, 0]);
    if (world.blocks) ev.hit = Math.max(ev.hit, pushOutOfBlocks(car, t, world.blocks));
  } else {
    // In the air: it goes where it was going
    car.x = Math.min(x1, Math.max(x0, car.x + car.vx * dt));
    car.z = Math.min(z1, Math.max(z0, car.z + car.vz * dt));
  }
  let sup = supportAt(world.roads, car.x, car.z, car.y);
  if (!sup) {
    // Into a tunnel's wall, or the land beside one: back where it was, the speed gone
    ev.hit = Math.max(ev.hit, Math.abs(car.speed));
    car.x = px;
    car.z = pz;
    car.speed *= -0.25;
    car.vx = Math.cos(car.yaw) * car.speed;
    car.vz = -Math.sin(car.yaw) * car.speed;
    sup = supportAt(world.roads, px, pz, car.y) ?? { y: car.y, road: null };
  }
  if (!car.air) {
    // (the ground's own climb here, and whether it's falling away under a car going up faster than gravity can bend
    // its way: the top of a bank, the lip of a jump)
    const climb = (sup.y - car.y) / dt;
    // (the owner, 2026-11-30: "stop the car jumping". A car on a road stays on it: over the top of a ramp, across a
    // junction on a hill, up a kerb, however fast. It only flies off a crest of open ground, a bank or a jump, and
    // it still falls off an edge)
    const crest = !sup.road && car.on === '' && car.vy > LAUNCH && climb < car.vy - GRAVITY * dt - LIP;
    if (car.y - sup.y > STEP_DOWN || crest) {
      // Off an edge, or over a crest going up fast: it flies on as it was going
      car.air = true;
      ev.launched = true;
    } else {
      const run = Math.hypot(car.x - px, car.z - pz);
      // (up or down a kerb is a jolt, however fast it's taken: at speed a kerb's rise over a step's run is as gentle
      // as a ramp's, and counted as a climb it threw the car into the air)
      const kerbed = !!sup.road?.walk !== !!car.kerb;
      car.vy = !kerbed && Math.abs(sup.y - car.y) <= run * SLOPE_MAX + 1e-6 ? Math.min(VY_MAX, Math.max(-VY_MAX, climb)) : 0;
      car.y = sup.y;
    }
  }
  if (car.air) {
    car.vy -= GRAVITY * dt;
    car.y += car.vy * dt;
    if (car.y <= sup.y) {
      ev.landed = -car.vy;
      car.y = sup.y;
      car.vy = 0;
      car.air = false;
      // (a hard landing scrubs speed; a soft one doesn't)
      const keep = 1 - Math.min(0.5, Math.max(0, ev.landed - 6) * 0.04);
      car.speed *= keep;
      car.vx *= keep;
      car.vz *= keep;
    }
  }
  car.on = car.air || !sup.road ? '' : sup.road.id;
  if (!car.air) car.kerb = !!sup.road?.walk;
  if (!car.air) {
    if (sup.road) car.last = { x: car.x, z: car.z, y: car.y, yaw: car.yaw };
    else if (world.roads.wet(car.x, car.z)) {
      // In the water: back on the last road it was on, stopped
      ev.splash = true;
      Object.assign(car, newCar(car.last.x, car.last.z, car.last.yaw), { y: car.last.y, vy: 0, air: false });
    }
  }
  return ev;
}

/**
 * Pushes the car out of any block it's in at its own height, as carstep.ts pushes it out of a wall: along the way
 * out, losing the speed it had going in, sliding along the face. Returns how hard it hit.
 */
function pushOutOfBlocks(car: MapCar, t: DriveTune, grid: BlockGrid) {
  let hit = 0;
  for (let pass = 0; pass < 2; pass++)
    for (const cc of circles(car, t))
      for (const b of grid.near(cc.x, cc.z)) {
        if (car.y >= b.top - 0.2 || car.y + 0.9 <= b.foot) continue;
        const dx = cc.x - b.x;
        const dz = cc.z - b.z;
        // (into the block's own frame)
        const lx = dx * b.c + dz * b.s;
        const lz = -dx * b.s + dz * b.c;
        if (Math.abs(lx) > b.hw + cc.r || Math.abs(lz) > b.hd + cc.r) continue;
        const px = Math.max(-b.hw, Math.min(lx, b.hw));
        const pz = Math.max(-b.hd, Math.min(lz, b.hd));
        let nx = lx - px;
        let nz = lz - pz;
        let depth: number;
        const d = Math.hypot(nx, nz);
        if (d >= cc.r) continue;
        if (d < 1e-4) {
          // Its middle inside: out by the nearest face
          const sides = [b.hw + lx, b.hw - lx, b.hd + lz, b.hd - lz];
          const m = sides.indexOf(Math.min(...sides));
          [nx, nz] = [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ][m];
          depth = sides[m] + cc.r;
        } else {
          nx /= d;
          nz /= d;
          depth = cc.r - d;
        }
        // (back into the world's frame)
        const wx = nx * b.c - nz * b.s;
        const wz = nx * b.s + nz * b.c;
        car.x += wx * depth;
        car.z += wz * depth;
        cc.x += wx * depth;
        cc.z += wz * depth;
        const into = -(car.vx * wx + car.vz * wz);
        if (into > 0) {
          hit = Math.max(hit, into);
          car.vx += wx * into * 1.05;
          car.vz += wz * into * 1.05;
        }
        car.speed = car.vx * Math.cos(car.yaw) - car.vz * Math.sin(car.yaw);
      }
  return hit;
}

/** The car's nose-up tilt (radians) from how it's climbing or falling, for the drawing */
export const pitchOf = (car: Pick<MapCar, 'vy' | 'speed'>) => Math.atan2(car.vy, Math.max(4, Math.abs(car.speed))) * Math.sign(car.speed || 1);

/** A city yaw (0 fronts +z, as a map's spawn has it) as the car's (0 faces +x, turning left raises it) */
export const carYaw = (mapYaw: number) => mapYaw - Math.PI / 2;

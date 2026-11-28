/*
 * How a car drives, wherever it is (DOM-free; split from drive-sim.ts for docs/meridian-plan.md Phase 3, so a map
 * city's driving, mapdrive.ts, runs on the very rules Sector 7's does): the handling, drifting and soft collisions
 * drive-sim.ts describes at its top, with nothing of any one city in it. drive-sim.ts adds Sector 7's own walls (the
 * river's, the lake's, the Docks' basin) and hands everything here on, so everyone else still reads it there.
 * Tested through tests/drive.test.ts and tests/mapdrive.test.ts.
 */
import { nitroAccel, nitroTop } from './boosts';

/** A solid box: x0, z0, x1, z1, height (solids.ts's, kept here so this file reads nothing of Sector 7's) */
export type Box = [number, number, number, number, number];

export interface DriveTune {
  /** Top speed and reverse top speed (tiles/s) */
  top: number;
  reverse: number;
  /** Acceleration and braking (tiles/s²) */
  accel: number;
  brake: number;
  /** How quickly the slide follows the nose (1/s) */
  grip: number;
  /** Length, width, wheelbase (tiles) */
  L: number;
  W: number;
  wheelbase: number;
  /** The model's feel (`Feel`) */
  mass: number;
  loose: number;
  rwd: boolean;
  steerRate: number;
  lock: number;
}

/**
 * A model's feel (vehicle plan Phase 4): `mass` (1 a saloon: heavier answers the wheel later), `loose` (0..1, how
 * readily the tail steps out under power), `rwd` (the back wheels drive it: power can start a drift), `steerRate`
 * (how fast the front wheels turn, rad/s) and `lock` (as far as they turn at a crawl, radians)
 */
export interface Feel {
  mass: number;
  loose: number;
  rwd: boolean;
  steerRate: number;
  lock: number;
}
/** A feel in the middle (the kart's, and any car without its own) */
export const NEUTRAL: Feel = { mass: 1, loose: 0.3, rwd: false, steerRate: 3.2, lock: 0.62 };

/**
 * Drifting: `min` the speed a drift needs (tiles/s); `power` the speed, throttle and wheel full power needs to
 * break the tail away; `hold` the slide (radians) under which throttle no longer keeps one going; `grip` the share
 * of the grip a full drift loses; `turn` how much quicker the nose comes round in one; `most` the most the slide
 * can be from the nose; `scrub` the speed it costs; `into` / `out` how fast a drift builds and fades
 */
export const DRIFT = { min: 3, power: { speed: 5, throttle: 0.7, wheel: 0.5 }, hold: 0.12, grip: 0.82, turn: 0.45, most: 1.05, scrub: 0.25, into: 3, out: 1.2, brake: 6 };

/**
 * A car's 0..1 handling (mycar.ts DRIVE, with the garage's mods on: carStatsOf in
 * tycoon.ts can go past 1 a little) and size, as numbers the sim uses
 */
export function tune(d: { speed: number; accel: number; grip: number }, size: { L: number; W: number; wheelbase: number }, feel: Feel = NEUTRAL): DriveTune {
  return {
    top: 7 + d.speed * 9,
    reverse: 3.5,
    accel: 3.2 + d.accel * 5,
    brake: 13,
    grip: 3.5 + d.grip * 9,
    ...size,
    ...feel,
  };
}

export interface CarState {
  x: number;
  z: number;
  yaw: number;
  /** Speed along the nose (negative in reverse) */
  speed: number;
  /** The way it's actually moving (it can slide) */
  vx: number;
  vz: number;
  /** Front wheels' angle (radians, positive to the right) */
  steer: number;
  /** How fast it's turning (radians/s), for the body's lean */
  yawRate: number;
  /** How far into a drift (0 gripping, 1 a full slide) */
  drift: number;
}

export interface DriveInput {
  /** Gas (up to 1) or brake / reverse (down to -1) */
  throttle: number;
  /** Left (-1) to right (1) */
  steer: number;
  handbrake: boolean;
  /** A nitro can burning (0..1; the inventory plan's Phase 5, boosts.ts `NITRO`): more top speed and pick-up */
  boost?: number;
}

export const newCar = (x: number, z: number, yaw: number): CarState => ({ x, z, yaw, speed: 0, vx: 0, vz: 0, steer: 0, yawRate: 0, drift: 0 });

/** The slide: the angle from the nose to the way the car is moving (radians; positive, moving to the nose's right) */
export function slipOf(c: CarState) {
  const fwd = c.vx * Math.cos(c.yaw) - c.vz * Math.sin(c.yaw);
  const side = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw);
  return Math.hypot(fwd, side) < 0.5 ? 0 : Math.atan2(side, Math.abs(fwd));
}

const approach = (v: number, target: number, step: number) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

/** The car's three collision circles (centres along its length, one radius) */
export function circles(c: { x: number; z: number; yaw: number }, t: DriveTune) {
  const fx = Math.cos(c.yaw);
  const fz = -Math.sin(c.yaw);
  const r = t.W * 0.5;
  const reach = t.L / 2 - r;
  return [-reach, 0, reach].map((o) => ({ x: c.x + fx * o, z: c.z + fz * o, r }));
}

/**
 * One step, anywhere: `walls` are the solid boxes round the car (x0, z0, x1, z1, height), `soft` what it bumps gently
 * (other cars, people, as circles), `bounds` where the land ends. Returns how hard it hit something (0 if nothing),
 * for a bump sound and a shake.
 */
export function stepCarIn(c: CarState, inp: DriveInput, t: DriveTune, dt: number, walls: readonly Box[], soft: readonly { x: number; z: number; r: number }[], bounds: Box): number {
  // Gas, brake, reverse
  const th = Math.max(-1, Math.min(1, inp.throttle));
  const boost = Math.max(0, Math.min(1, inp.boost ?? 0));
  if (th > 0.02) {
    if (c.speed < -0.3) c.speed = approach(c.speed, 0, t.brake * th * dt);
    else c.speed += nitroAccel(t.accel, boost) * th * Math.max(0, 1 - (c.speed / nitroTop(t.top, boost)) ** 2) * dt;
  } else if (th < -0.02) {
    if (c.speed > 0.3) c.speed = approach(c.speed, 0, t.brake * -th * dt);
    else c.speed = approach(c.speed, -t.reverse * -th, t.accel * 0.7 * -th * dt);
  } else c.speed = approach(c.speed, 0, (1.6 + Math.abs(c.speed) * 0.08) * dt);
  if (inp.handbrake) c.speed = approach(c.speed, 0, 3.5 * dt);

  // Drifting: the handbrake at a roll, or full power through a turn in a rear-drive car, breaks the tail away;
  // throttle keeps it going while it's out; otherwise the grip comes back
  const wheel = Math.max(-1, Math.min(1, inp.steer));
  const slip = slipOf(c);
  const power = t.rwd && th > DRIFT.power.throttle && Math.abs(wheel) > DRIFT.power.wheel && c.speed > DRIFT.power.speed;
  const held = c.drift > 0.2 && th > 0.25 && Math.abs(slip) > DRIFT.hold;
  const want = c.speed < DRIFT.min ? 0 : inp.handbrake ? 1 : power ? Math.max(c.drift, t.loose) : held ? c.drift : 0;
  c.drift = approach(c.drift, want, (want > c.drift ? (inp.handbrake ? DRIFT.brake : DRIFT.into) : DRIFT.out) * dt);
  // (a slide costs speed)
  c.speed -= c.speed * DRIFT.scrub * c.drift * Math.abs(Math.sin(slip)) * dt;

  // Steering: as quick as the model's rack, the wheels turning less the faster it goes; the nose answers as quickly
  // as its weight lets it, and comes round quicker in a drift
  const max = t.lock / (1 + Math.abs(c.speed) / 5);
  c.steer = approach(c.steer, wheel * max, t.steerRate * dt);
  const yawTo = ((-c.speed * Math.tan(c.steer)) / t.wheelbase) * (1 + DRIFT.turn * c.drift);
  c.yawRate += (yawTo - c.yawRate) * (1 - Math.exp((-14 / t.mass) * dt));
  c.yaw += c.yawRate * dt;

  // The slide catches up with the nose, slower in a drift
  const grip = t.grip * (1 - DRIFT.grip * c.drift);
  const k = 1 - Math.exp(-grip * dt);
  const nfx = Math.cos(c.yaw);
  const nfz = -Math.sin(c.yaw);
  c.vx += (nfx * c.speed - c.vx) * k;
  c.vz += (nfz * c.speed - c.vz) * k;
  // Never further round than `most` from the nose: the slide is held there, never a spin
  const after = slipOf(c);
  if (Math.abs(after) > DRIFT.most) {
    const v = Math.hypot(c.vx, c.vz);
    const a = Math.sign(after) * DRIFT.most;
    const dir = Math.sign(c.vx * nfx + c.vz * nfz) || 1;
    // (the nose's way, turned `a` to its right: right is (sin yaw, cos yaw))
    c.vx = v * (dir * nfx * Math.cos(a) + Math.sin(c.yaw) * Math.sin(a));
    c.vz = v * (dir * nfz * Math.cos(a) + Math.cos(c.yaw) * Math.sin(a));
  }
  c.x += c.vx * dt;
  c.z += c.vz * dt;

  // Soft collisions: push each circle out of whatever it overlaps and lose the speed going into it
  let hit = 0;
  /** Move the car (and the circle being checked) out along n */
  const push = (cc: { x: number; z: number }, nx: number, nz: number, depth: number, soft: boolean) => {
    c.x += nx * depth;
    c.z += nz * depth;
    cc.x += nx * depth;
    cc.z += nz * depth;
    const into = -(c.vx * nx + c.vz * nz);
    if (into > 0) {
      hit = Math.max(hit, into);
      // Slide along a wall; people and cars stop it gently instead
      c.vx += nx * into * (soft ? 1.2 : 1.05);
      c.vz += nz * into * (soft ? 1.2 : 1.05);
    }
    c.speed = c.vx * Math.cos(c.yaw) - c.vz * Math.sin(c.yaw);
  };
  for (let pass = 0; pass < 2; pass++) {
    for (const cc of circles(c, t)) {
      for (const b of walls) {
        if (b[4] < 0.3) continue;
        if (cc.x < b[0] - cc.r || cc.x > b[2] + cc.r || cc.z < b[1] - cc.r || cc.z > b[3] + cc.r) continue;
        const px = Math.max(b[0], Math.min(cc.x, b[2]));
        const pz = Math.max(b[1], Math.min(cc.z, b[3]));
        let dx = cc.x - px;
        let dz = cc.z - pz;
        const d = Math.hypot(dx, dz);
        if (d >= cc.r) continue;
        if (d < 1e-4) {
          // Centre inside the box: out the nearest side
          const sides = [cc.x - b[0], b[2] - cc.x, cc.z - b[1], b[3] - cc.z];
          const m = sides.indexOf(Math.min(...sides));
          [dx, dz] = [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ][m];
          push(cc, dx, dz, sides[m] + cc.r, false);
        } else push(cc, dx / d, dz / d, cc.r - d, false);
      }
      for (const s of soft) {
        const dx = cc.x - s.x;
        const dz = cc.z - s.z;
        const d = Math.hypot(dx, dz);
        const min = cc.r + s.r;
        if (d >= min || d < 1e-4) continue;
        push(cc, dx / d, dz / d, min - d, true);
      }
    }
  }

  // The edge of the world
  const [x0, z0, x1, z1] = bounds;
  if (c.x < x0 || c.x > x1 || c.z < z0 || c.z > z1) {
    c.x = Math.max(x0, Math.min(x1, c.x));
    c.z = Math.max(z0, Math.min(z1, c.z));
    hit = Math.max(hit, Math.abs(c.speed));
    c.speed *= 0.3;
    c.vx *= 0.3;
    c.vz *= 0.3;
  }
  return hit;
}

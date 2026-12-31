/*
 * Grenades (online PvP, docs/guide/multiplayer.md; the owner's call,
 * 2026-12-28: two each life, cars left as they are). DOM-free, shared: the
 * server flies each one and decides what its blast does, and every browser
 * flies the same one from the same throw to draw it (tests/grenade.test.ts).
 *
 * - A grenade moves in fixed ticks from the rounded start and speed the server
 *   sends, so both ends agree; where it went off is the server's word.
 * - It bounces off what shots stop at (`SOLID_GRIDS`' last) and rolls on the
 *   city's ground (`createGroundHeight()`), and goes off when its fuse is out.
 *   A parked car, bike or kart is as solid (`cars`, both ends' own list of them).
 * - The blast weakens with distance, and with how much of a body something
 *   solid covers (`exposed()`): behind a wall it does nothing. It hurts whoever
 *   threw it too.
 */
import { createGroundHeight } from './groundheight';
import { FIGURE_SCALE } from './figure';
import { inParked, type Left } from './cover';
import { CHEST, EYE, GORE, PVP, heightOf, type Low, type V } from './pvp-sim';
import { SOLID_GRIDS } from './solids';

export const NADE = {
  /** Seconds from the hand to the blast */
  fuse: 2.4,
  /** How fast it leaves the hand (tiles a second), how much higher than the look, and what pulls it down */
  speed: 14,
  loft: 0.2,
  gravity: 13,
  /** Its own size, and what a bounce keeps of its speed: into the thing it met, and along the ground */
  size: 0.06,
  bounce: 0.36,
  slide: 0.62,
  /** Shortest gap between two throws (ms) */
  gap: 700,
} as const;
/** The blast: full to `near` tiles, gone at `far`. A whole body in the open dies within about four tiles (the owner's call; three at first) */
export const BLAST = { damage: 170, near: 1.25, far: 8 } as const;

const TICK = 1 / 60;
/** Ground this much higher than the grenade is a wall to it, not a step */
const STEP = 0.35;

export interface GrenadeWorld {
  ground(x: number, z: number, y: number): number;
  solid(x: number, y: number, z: number): boolean;
}
/** The city as a grenade meets it (Liberty Bridge taken as down: its leaves lift by each browser's own clock) */
export function grenadeWorld() {
  const shots = SOLID_GRIDS[SOLID_GRIDS.length - 1];
  const w: GrenadeWorld & { cars: readonly Left[] } = {
    /** The cars, bikes and karts parked now: whoever flies the grenades keeps it up to date */
    cars: [],
    ground: createGroundHeight({ leavesOpen: () => true }),
    solid: (x, y, z) => shots.near(x, z, NADE.size).some((b) => b[4] >= 0.3 && y < b[4] && y > ((b as number[])[5] ?? -1)) || w.cars.some((v) => inParked(v, { x, y, z }, NADE.size)),
  };
  return w;
}

export interface Grenade {
  p: V;
  v: V;
  /** Seconds it's flown, in whole ticks, and the part of one still owed */
  t: number;
  owed: number;
  /** Lying still */
  still: boolean;
  /** Bounces so far (the view's clink) */
  bounces: number;
}

/** How it leaves the hand of someone standing at `feet`, looking along `dir` (any length) */
export function toss(feet: V, dir: V): { p: V; v: V } {
  const n = Math.hypot(dir.x, dir.y, dir.z) || 1;
  // (over the look: a flat throw still carries; never straight up into the camera's own arc)
  const d = { x: dir.x / n, y: Math.min(0.92, dir.y / n + NADE.loft), z: dir.z / n };
  const m = Math.hypot(d.x, d.y, d.z);
  const s = NADE.speed / m;
  return { p: { x: feet.x, y: feet.y + EYE, z: feet.z }, v: { x: d.x * s, y: d.y * s, z: d.z * s } };
}

export const newGrenade = (p: V, v: V): Grenade => ({ p: { ...p }, v: { ...v }, t: 0, owed: 0, still: false, bounces: 0 });

function tick(g: Grenade, w: GrenadeWorld) {
  g.t += TICK;
  if (g.still) return;
  const { p, v } = g;
  v.y -= NADE.gravity * TICK;
  // (steps shorter than any wall is thick)
  const n = Math.max(1, Math.ceil((Math.hypot(v.x, v.y, v.z) * TICK) / 0.08));
  const h = TICK / n;
  let hit = false;
  for (let i = 0; i < n; i++) {
    // An axis at a time: what it meets turns that part of its speed round. (Started inside something: let out)
    const inside = w.solid(p.x, p.y, p.z);
    for (const k of ['x', 'z'] as const) {
      const was = p[k];
      p[k] += v[k] * h;
      if ((!inside && w.solid(p.x, p.y, p.z)) || w.ground(p.x, p.z, p.y) > p.y + STEP) {
        p[k] = was;
        v[k] *= -NADE.bounce;
        hit = true;
      }
    }
    const was = p.y;
    p.y += v.y * h;
    const floor = w.ground(p.x, p.z, was) + NADE.size;
    const top = !inside && w.solid(p.x, p.y, p.z);
    if (p.y > floor && !top) continue;
    p.y = top ? was : floor;
    const down = v.y < 0;
    if (Math.abs(v.y) > 0.9) {
      v.y *= -NADE.bounce;
      hit = true;
      v.x *= NADE.slide;
      v.z *= NADE.slide;
    } else {
      // Rolling to a stop
      v.y = 0;
      const drag = Math.exp(-2.2 * h);
      v.x *= drag;
      v.z *= drag;
      if (down && Math.hypot(v.x, v.z) < 0.12) g.still = true;
    }
  }
  if (hit) g.bounces++;
}

/** Time passes; true once its fuse is out */
export function flyGrenade(g: Grenade, dt: number, w: GrenadeWorld): boolean {
  g.owed += dt;
  while (g.owed >= TICK && g.t < NADE.fuse) {
    g.owed -= TICK;
    tick(g, w);
  }
  return g.t >= NADE.fuse - 1e-9;
}

/** The damage of a blast `dist` tiles away to a body in the open */
export function blastDamage(dist: number): number {
  const t = (dist - BLAST.near) / (BLAST.far - BLAST.near);
  return BLAST.damage * Math.min(1, Math.max(0, 1 - t));
}

type Ray = (from: V, dir: V, max: number) => number;
/**
 * The share (0 to 1) of a body standing at `feet` that a blast at `at` reaches: its shins, its chest and its head,
 * each if nothing solid is in between. Looked at from both ends, as a ray passes over what it starts right beside
 * (solids.ts `rayBoxes()`), and a grenade comes to rest against walls.
 */
export function exposed(at: V, feet: V & { low?: Low }, ray: Ray): number {
  const from = { x: at.x, y: at.y + 0.12, z: at.z };
  const open = (a: V, b: V) => {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const n = Math.hypot(d.x, d.y, d.z);
    if (n < 0.05) return true;
    const r = ray(a, { x: d.x / n, y: d.y / n, z: d.z / n }, n);
    // (below the street the ray's own ground is behind it: the other end's look decides)
    return r < 0 || r >= n - 0.02;
  };
  let seen = 0;
  for (const h of [0.2 * FIGURE_SCALE, heightOf(CHEST, feet.low), heightOf(EYE, feet.low)]) {
    const b = { x: feet.x, y: feet.y + h, z: feet.z };
    if (open(from, b) && open(b, from)) seen++;
  }
  return seen / 3;
}

/** The way a blast throws someone: away from it, and up */
export function blastDir(at: V, feet: V): V {
  const x = feet.x - at.x;
  const z = feet.z - at.z;
  const n = Math.hypot(x, z);
  const [ux, uz] = n < 0.05 ? [0, 0] : [x / n, z / n];
  const m = Math.hypot(ux, 0.55, uz);
  return { x: ux / m, y: 0.55 / m, z: uz / m };
}

/**
 * What a killing blast takes off: close enough, the body torn open, two limbs (three right on top of it, and the
 * head as often as not); further off, a leg or both. `roll` 0..1 picks which.
 */
export function blastGore(damage: number, roll: number): number {
  const limbs = [GORE.legL, GORE.armR, GORE.legR, GORE.armL];
  const i = Math.min(3, Math.floor(roll * 4));
  if (damage >= PVP.hp * 1.25) {
    let off = GORE.burst | limbs[i] | limbs[(i + 1) % 4];
    if (damage >= PVP.hp * 1.6) off |= limbs[(i + 2) % 4] | (roll * 8 - Math.floor(roll * 8) < 0.5 ? GORE.head : 0);
    return off;
  }
  return i < 2 ? GORE.legL : i === 2 ? GORE.legR : GORE.legL | GORE.legR;
}

/*
 * The finishing move, a neck snapped from behind (docs/multiplayer-plan.md "PvP rules", the owner's call, 2026-12-28):
 * who can be taken, where the two of them stand, and how long it takes. Online only.
 *
 * - No DOM, no scene, no Math.random: the server decides by it (server/src/room.ts), and the browser reads the same
 *   rule to offer it (pvp-view.ts). Drawing it is finishview.ts's.
 * - Running up is heard (`stepLoud()`, played by remote.ts), from where it is (`heardFrom()`): walking, crouching and
 *   aiming aren't.
 * - From behind, whatever their health. Neither can move or fight till it's over, and anyone else can hurt either of
 *   them: kill the one doing it and the other gets away.
 */
import { rayBoxes } from './solids';
import { GAITS } from './movesim';
import { CHEST, type Stood } from './pvp-sim';

export const FINISH = {
  /** Seconds from the grab until the neck goes (dead then), and the arms' way down after it */
  snap: 1.5,
  after: 0.5,
  /** How close (tiles, middle to middle), and how far apart in height */
  reach: 1.3,
  step: 0.35,
  /** How far off straight behind them he may be, and how far off facing them (radians) */
  behind: 1.05,
  facing: 1.05,
  /** Where he stands behind them while it plays */
  gap: 0.25,
  /** How much further off they may have got by now than his screen showed (the trip there and back) */
  lag: 1.2,
  /** The shortest time between two tries (ms) */
  every: 600,
} as const;

const off = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Is `me` close behind `them`, and facing them? */
export function behind(me: Stood, them: Stood): boolean {
  const dx = them.x - me.x;
  const dz = them.z - me.z;
  const d = Math.hypot(dx, dz);
  if (d > FINISH.reach || d < 0.02 || Math.abs(them.y - me.y) > FINISH.step) return false;
  const way = Math.atan2(dx, dz);
  return off(way, them.face) <= FINISH.behind && off(way, me.face) <= FINISH.facing;
}
/** Where he stands to do it: right behind them, facing as they do */
export const graspAt = (them: Stood): Stood => ({ x: them.x - Math.sin(them.face) * FINISH.gap, y: them.y, z: them.z - Math.cos(them.face) * FINISH.gap, face: them.face });

/** Slower than this (tiles a second) makes no sound: a walk, a crouch, aiming */
const QUIET = 1.4;
/**
 * How fast somebody's going (tiles a second) by their last few snapshots and the server's own clock. Not by where
 * they're drawn from one frame to the next: a slow machine's frames are cut short (index.ts), and a walk there would
 * pass for a run. A jump (fast travel, coming back) is no speed at all.
 */
export function pace(s: readonly { t: number; x: number; z: number }[]): number {
  let far = 0;
  const first = Math.max(0, s.length - 6);
  for (let i = first + 1; i < s.length; i++) far += Math.hypot(s[i].x - s[i - 1].x, s[i].z - s[i - 1].z);
  const time = s.length > 1 ? s[s.length - 1].t - s[first].t : 0;
  const v = time > 0 ? far / time : 0;
  return v > 9 ? 0 : v;
}
/** How loud a step of somebody going `speed` is from `dist` tiles away, 0 (not heard) to 1: a run from about 9 tiles, a sprint from 13 (the owner's call, 2026-12-29) */
export function stepLoud(speed: number, dist: number): number {
  if (speed < QUIET) return 0;
  const hard = Math.min(1, (speed - QUIET) / (GAITS.sprint - QUIET));
  return Math.max(0, 1 - dist / (6.2 + 6.8 * hard)) * (0.55 + 0.45 * hard);
}

/** Where a sound comes from to somebody looking: -1 (his left ear) to 1 (his right), and 0 to 1 for how far behind him */
export interface Heard {
  pan: number;
  back: number;
  /** A shot's distance (tiles): it dulls and lags with it (gunsound.ts), and `gain` is only how loud it is close by */
  dist?: number;
  /** A footstep's place and how fast they're going: what it's on (footsteps.ts) */
  foot?: { x: number; y: number; z: number; speed: number };
}
/**
 * A sound `dx`, `dz` from him, by the camera's right (`rx`, `rz`: it lies flat however he looks up or down). Never all
 * in one ear, and right on top of him it's from nowhere in particular, so it doesn't jump across as they brush past.
 * Two ears can't tell in front from behind: `back` is for the sound to be duller (sound.ts).
 */
export function heardFrom(dx: number, dz: number, rx: number, rz: number): Heard {
  const d = Math.hypot(dx, dz) * Math.hypot(rx, rz);
  if (d < 1e-6) return { pan: 0, back: 0 };
  const near = Math.min(1, Math.hypot(dx, dz) / 0.6);
  return { pan: ((dx * rx + dz * rz) / d) * 0.9 * near, back: Math.max(0, (dz * rx - dx * rz) / d) * near };
}
/** The same for a place, from a camera, with how far off it is (sound.ts: quieter, duller and later with it) */
export function heardAt(cam: { position: { x: number; y: number; z: number }; matrixWorld: { elements: ArrayLike<number> } }, at: { x: number; y: number; z: number }): Heard & { dist: number } {
  const p = cam.position;
  const look = cam.matrixWorld.elements;
  return { ...heardFrom(at.x - p.x, at.z - p.z, look[0], look[2]), dist: Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z) };
}

type Ray = (from: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, max: number) => number;
/** Nothing in between them, and room to stand behind them */
export function roomFor(me: Stood, them: Stood, ray: Ray = rayBoxes): boolean {
  const from = { x: them.x, y: them.y + CHEST, z: them.z };
  const clear = (x: number, z: number, more: number) => {
    const d = Math.hypot(x - from.x, z - from.z);
    return d < 1e-6 || ray(from, { x: (x - from.x) / d, y: 0, z: (z - from.z) / d }, d + more) >= d + more - 1e-6;
  };
  const g = graspAt(them);
  return clear(me.x, me.z, 0) && clear(g.x, g.z, 0.1);
}

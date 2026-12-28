/*
 * The finishing move, a neck snapped from behind (docs/multiplayer-plan.md "PvP rules", the owner's call, 2026-12-28):
 * who can be taken, where the two of them stand, and how long it takes. Online only.
 *
 * - No DOM, no scene, no Math.random: the server decides by it (server/src/room.ts), and the browser reads the same
 *   rule to offer it (pvp-view.ts). Drawing it is finishview.ts's.
 * - From behind, whatever their health. Neither can move or fight till it's over, and anyone else can hurt either of
 *   them: kill the one doing it and the other gets away.
 */
import { rayBoxes } from './solids';
import { CHEST, type Stood } from './pvp-sim';

export const FINISH = {
  /** Seconds from the grab until the neck goes (dead then), and the arms' way down after it */
  snap: 1.5,
  after: 0.5,
  /** How close (tiles, middle to middle), and how far apart in height */
  reach: 0.95,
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

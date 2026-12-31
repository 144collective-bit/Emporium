/*
 * Parked cars as cover (online PvP, docs/guide/multiplayer.md; the owner's
 * call, 2026-12-31): a shot stops on a car somebody has left parked, theirs
 * or yours. DOM-free and shared (tests/cover.test.ts): the server decides by
 * it, and each browser stops its own shots by it before the server says so.
 *
 * - A car is two boxes: its body, to the ground, and its cabin (carspec.ts,
 *   each model's own). You can shoot over the bonnet and the boot, not
 *   through the windows. A bike or a kart is too slight to hide behind.
 * - A shot flies from the shooter's camera, which is behind them: a car
 *   between the two isn't in its way (`coverFrom()`).
 * - It shelters whoever is behind it from a grenade too (grenade.ts
 *   `exposed()`), and a grenade bounces off it (`inCar()`).
 */
import { CARS, type CarId } from './carspec';
import { CHEST, rayBox, type V } from './pvp-sim';

/** A vehicle left parked, as the room has it (protocol.ts `Parked`): where it stands, x, y, z and its heading */
export interface Left {
  k: string;
  id: string;
  at: readonly [number, number, number, number];
}
type Six = [number, number, number, number, number, number];

const shapes = new Map<string, Six[]>();
/** A model's body and cabin, from its middle on the ground: along its length, up, across */
export function carBoxes(id: string): Six[] {
  let b = shapes.get(id);
  if (!b) {
    const c = CARS[id as CarId];
    const w = c.W / 2;
    const cw = w * c.cabinW;
    const [rb, rr, fr, fb] = c.cabin;
    b = [
      [-c.L / 2, 0, -w, c.L / 2, Math.max(...c.top.map((p) => p[1])), w],
      // (halfway up its sloping ends)
      [(rb[0] + rr[0]) / 2, 0, -cw, (fr[0] + fb[0]) / 2, Math.max(rr[1], fr[1]), cw],
    ];
    shapes.set(id, b);
  }
  return b;
}

/** A point and a direction in a car's own space: along its length, up, across */
const into = (v: Left, p: V) => {
  const c = Math.cos(v.at[3]);
  const s = Math.sin(v.at[3]);
  const x = p.x - v.at[0];
  const z = p.z - v.at[2];
  return [x * c - z * s, p.y - v.at[1], x * s + z * c];
};
/** Is a point in a parked car, or within `m` of its outside? */
export function inCar(v: Left, at: V, m = 0): boolean {
  if (v.k !== 'car') return false;
  const p = into(v, at);
  return carBoxes(v.id).some((b) => p.every((n, k) => n >= b[k] - m && n <= b[k + 3] + m));
}
/**
 * The cars that shelter anyone from a blast at `at`: not one it went off in (left there on top of the grenade),
 * which would otherwise keep all of it in
 */
export const clearOf = (at: V, list: Iterable<Left>): Left[] => [...list].filter((v) => v.k === 'car' && !inCar(v, at));

/** How far a ray gets before a parked car stops it, at most `max` (`dir` a unit vector). One it starts inside doesn't */
export function rayParked(from: V, dir: V, max: number, list: Iterable<Left>): number {
  for (const v of list) {
    if (v.k !== 'car') continue;
    const o = into(v, from);
    const d = into({ ...v, at: [0, 0, 0, v.at[3]] }, dir);
    const hits = carBoxes(v.id).map((b) => rayBox(o, d, b, max));
    if (hits.includes(0)) continue;
    for (const t of hits) if (t !== null && t < max) max = t;
  }
  return max;
}

/** The same for a shot from the camera behind `feet`: only what's past the shooter stops it */
export function coverFrom(feet: V, from: V, dir: V, max: number, list: Iterable<Left>): number {
  const past = Math.min(max, Math.max(0, (feet.x - from.x) * dir.x + (feet.y + CHEST - from.y) * dir.y + (feet.z - from.z) * dir.z));
  return past + rayParked({ x: from.x + dir.x * past, y: from.y + dir.y * past, z: from.z + dir.z * past }, dir, max - past, list);
}

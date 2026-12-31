/*
 * Parked cars as cover (online PvP, docs/guide/multiplayer.md; the owner's
 * call, 2026-12-31): a shot stops on a car, a bike or a kart somebody has left
 * parked, theirs or yours. DOM-free and shared (tests/cover.test.ts): the server decides by
 * it, and each browser stops its own shots by it before the server says so.
 *
 * - A car is two boxes: its body, to the ground, and its cabin (carspec.ts,
 *   each model's own). You can shoot over the bonnet and the boot, not
 *   through the windows.
 * - A bike is a few boxes (`BIKE_BOXES`), with what you can see through left
 *   open; it hides you to about the chest. A kart hides your shins.
 * - A shot flies from the shooter's camera, which is behind them: what's
 *   parked between the two isn't in its way (`coverFrom()`).
 * - It shelters whoever is behind it from a grenade too (grenade.ts
 *   `exposed()`), as much of them as it hides. A grenade bounces off a car
 *   (`inCar()`), and rolls through a bike or a kart.
 */
import { CARS, type CarId } from './carspec';
import { CHEST, rayBox, type V } from './pvp-sim';
import type { BikeId, KartId } from './vehicleids';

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

/** Each bike as drawn, upright (bikes.ts; tests/cover.test.ts holds them to it): along its length, up, across */
export const BIKE_BOXES: Record<BikeId, Six[]> = {
  // (the seat, the top box, the footboard you can see over, the leg shield, the bars and the front wheel)
  scooter: [
    [-0.6, 0, -0.15, -0.1, 0.46, 0.15],
    [-0.72, 0.46, -0.12, -0.48, 0.66, 0.12],
    [-0.1, 0.08, -0.15, 0.12, 0.15, 0.15],
    [0.14, 0.28, -0.15, 0.36, 0.54, 0.15],
    [0.04, 0.5, -0.17, 0.24, 0.64, 0.17],
    [0.1, 0, -0.1, 0.5, 0.3, 0.1],
  ],
  streetbike: [
    [-0.64, 0, -0.12, 0.6, 0.34, 0.12],
    [-0.62, 0.34, -0.12, 0.34, 0.52, 0.12],
    [0.02, 0.52, -0.17, 0.3, 0.66, 0.17],
  ],
  sportbike: [
    [-0.62, 0, -0.14, 0.6, 0.35, 0.14],
    [-0.52, 0.35, -0.08, -0.28, 0.4, 0.08],
    [-0.08, 0.35, -0.16, 0.52, 0.5, 0.16],
    [-0.6, 0.44, -0.12, -0.08, 0.56, 0.12],
    [0.04, 0.5, -0.2, 0.36, 0.62, 0.2],
  ],
  atv: [
    [-0.63, 0, -0.32, 0.63, 0.42, 0.32],
    [-0.54, 0.42, -0.16, 0.2, 0.52, 0.16],
    [0.2, 0.42, -0.24, 0.58, 0.5, 0.24],
    [-0.48, 0.52, -0.16, -0.1, 0.6, 0.16],
    [0.04, 0.52, -0.22, 0.2, 0.62, 0.22],
  ],
};
/** A kart's deck and wheels, then its seat and engine, and its wheel (karts.ts: the four are within a hand of each other) */
const kart = (seat: number): Six[] => [
  [-0.48, 0, -0.4, 0.5, 0.12, 0.4],
  [-0.38, 0.12, -0.16, -0.08, seat, 0.24],
  [0.06, 0.12, -0.12, 0.24, 0.27, 0.12],
];
export const KART_BOXES: Record<KartId, Six[]> = { rocket: kart(0.3), bigwheel: kart(0.4), zip: kart(0.24), tank: kart(0.36) };

const boxesOf = (v: Left): Six[] => (v.k === 'car' ? carBoxes(v.id) : v.k === 'bike' ? BIKE_BOXES[v.id as BikeId] : v.k === 'kart' ? KART_BOXES[v.id as KartId] : null) ?? [];

/** A point and a direction in its own space: along its length, up, across */
const into = (v: Left, p: V) => {
  const c = Math.cos(v.at[3]);
  const s = Math.sin(v.at[3]);
  const x = p.x - v.at[0];
  const z = p.z - v.at[2];
  return [x * c - z * s, p.y - v.at[1], x * s + z * c];
};
/** Is a point in something parked, or within `m` of its outside? */
function within(v: Left, at: V, m = 0): boolean {
  const p = into(v, at);
  return boxesOf(v).some((b) => p.every((n, k) => n >= b[k] - m && n <= b[k + 3] + m));
}
/** The same of a parked car: what a grenade bounces off */
export const inCar = (v: Left, at: V, m = 0): boolean => v.k === 'car' && within(v, at, m);
/**
 * What shelters anyone from a blast at `at`: not one it went off in (left there on top of the grenade),
 * which would otherwise keep all of it in
 */
export const clearOf = (at: V, list: Iterable<Left>): Left[] => [...list].filter((v) => !within(v, at));

/** How far a ray gets before something parked stops it, at most `max` (`dir` a unit vector). One it starts inside doesn't */
export function rayParked(from: V, dir: V, max: number, list: Iterable<Left>): number {
  for (const v of list) {
    const o = into(v, from);
    const d = into({ ...v, at: [0, 0, 0, v.at[3]] }, dir);
    const hits = boxesOf(v).map((b) => rayBox(o, d, b, max));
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

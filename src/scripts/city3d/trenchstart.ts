/*
 * Where Multiplayer starts you (docs/multiplayer-plan.md, the owner's call, 2026-12-28): on the pavements of The
 * Trenches' streets, among the towers. DOM-free: the browser picks its own (multiplayer.ts), and the server brings
 * the dead back to them too when they're near (server/src/room.ts). tests/trenchstart.test.ts holds them to clear
 * ground, open street ahead and room between them. `yaw` as walk.ts has it: 0 looks along -z, half a turn along +z.
 */
export interface Start {
  x: number;
  z: number;
  yaw: number;
}
const N = 0;
const S = Math.PI;
export const TRENCH_STARTS: readonly Start[] = (
  [
    [-109.5, 199, S],
    [-71.5, 165, N],
    [-152.5, 200, N],
    [-38.5, 196, S],
    [-114.5, 280, N],
    [-76.5, 214, N],
    [-190.5, 214, S],
    [-147.5, 165, N],
    [-38.5, 246, S],
    [-147.5, 272, S],
    [-109.5, 144, S],
    [-190.5, 182, N],
    [-190.5, 143, S],
    [-190.5, 251, S],
    [-76.5, 189, S],
    [-114.5, 165, N],
  ] as const
).map(([x, z, yaw]) => ({ x, z, yaw }));

/** Nobody starts closer to somebody than this, if there's a spot left */
const APART = 12;
/** The spot for player `id`: the next one round from the last to join, past any with somebody by it */
export function startSpot(id: number, others: readonly { x: number; z: number }[]): Start {
  const n = TRENCH_STARTS.length;
  const round = TRENCH_STARTS.map((_, i) => TRENCH_STARTS[(id + i) % n]);
  return round.find((s) => others.every((o) => Math.hypot(o.x - s.x, o.z - s.z) >= APART)) ?? round[0];
}

/*
 * Where somebody fades in at a door (the homes' office and the show home, officeroom.ts, showhome.ts): not all on one
 * spot. Whoever's in a room isn't sent to anybody outside it (homeInside()), so nobody can look for a clear one first:
 * each player has their own, by their number in the city. DOM-free.
 */
export interface Arrival {
  x: number;
  z: number;
  y: number;
  yaw: number;
}
/** To his right, and back from where he'd be alone */
export const SPOTS: readonly (readonly [number, number])[] = [[0, 0], [0.45, 0], [-0.45, 0], [0.24, 0.42], [-0.24, 0.42]];
/** Player `id`'s spot round `to`: the next one along if there's something in it */
export function arrive(to: Arrival, id: number, blocked: (x: number, z: number) => boolean = () => false): Arrival {
  // (walking's yaw: ahead is -sin, -cos)
  const [s, c] = [Math.sin(to.yaw), Math.cos(to.yaw)];
  for (let i = 0; i < SPOTS.length; i++) {
    const [r, b] = SPOTS[(id + i) % SPOTS.length];
    const [x, z] = [to.x + r * c + b * s, to.z - r * s + b * c];
    if (!blocked(x, z)) return { ...to, x, z };
  }
  return to;
}

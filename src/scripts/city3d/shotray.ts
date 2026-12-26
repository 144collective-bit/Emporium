/*
 * What a shot (or a camera's line) meets: the rules both sides run (DOM-free, no data of its own). The city hands them
 * its walls and ground as it works them out (solids.ts `rayBoxes()`, terrain.ts `hillsAlong()`, rolls.ts
 * `rollsAlong()`); the game server hands them the same, worked out when it's built (net/walls.ts).
 */
export type At = { x: number; y: number; z: number };
type Rect = readonly [number, number, number, number];
type Height = (x: number, z: number) => number;

/** The first of `list`'s boxes (x0, z0, x1, z1, top, bottom) along a ray, at most `t`. One he's in or up against
 * (nearer than 0.6: the shooter's own surroundings) and one too low to stop anything don't count */
export function boxesAlong(list: readonly (readonly number[])[], from: At, dir: At, t: number) {
  const o = [from.x, from.y, from.z];
  const v = [dir.x, dir.y, dir.z];
  for (const b of list) {
    if (b[4] < 0.3) continue;
    // (a box with a bottom, its sixth number: cover up off the ground, the galleries' fronts)
    const lo = [b[0], b[5] ?? 0, b[1]];
    const hi = [b[2], b[4], b[3]];
    let t0 = 0;
    let t1 = t;
    let hit = true;
    for (let k = 0; k < 3 && hit; k++) {
      if (Math.abs(v[k]) < 1e-6) {
        if (o[k] < lo[k] || o[k] > hi[k]) hit = false;
        continue;
      }
      let a = (lo[k] - o[k]) / v[k];
      let c = (hi[k] - o[k]) / v[k];
      if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, c);
      if (t0 > t1) hit = false;
    }
    if (hit && t0 > 0.6) t = Math.min(t, t0);
  }
  return t;
}

/** Where a ray first comes within `pad` of the ground `at`, over the rectangle `R` only, marched in steps of about `step` */
export function groundAlong(at: Height, R: Rect, from: At, dir: At, t: number, pad: number, step: number) {
  // The stretch of the ray over the rectangle (in the ray's own lengths)
  let a = 0;
  let b = t;
  for (const [o, v, lo, hi] of [
    [from.x, dir.x, R[0], R[2]],
    [from.z, dir.z, R[1], R[3]],
  ]) {
    if (Math.abs(v) < 1e-9) {
      if (o <= lo || o >= hi) return t;
      continue;
    }
    let p = (lo - o) / v;
    let q = (hi - o) / v;
    if (p > q) [p, q] = [q, p];
    a = Math.max(a, p);
    b = Math.min(b, q);
    if (a >= b) return t;
  }
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const steps = Math.max(2, Math.ceil(((b - a) * len) / step));
  let prev = a;
  for (let k = 0; k <= steps; k++) {
    const s = a + ((b - a) * k) / steps;
    if (from.y + dir.y * s < at(from.x + dir.x * s, from.z + dir.z * s) + pad) return k === 0 ? s : prev;
    prev = s;
  }
  return t;
}

/** Where a ray first comes within `pad` of low swells `at`, none higher than `up`: only a ray that comes down below that is marched */
export function swellsAlong(at: Height, up: number, from: At, dir: At, t: number, pad: number, step: number) {
  if (Math.min(from.y, from.y + dir.y * t) > up + pad) return t;
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const steps = Math.min(400, Math.max(2, Math.ceil((t * len) / step)));
  let prev = 0;
  for (let k = 0; k <= steps; k++) {
    const s = (t * k) / steps;
    const y = from.y + dir.y * s;
    if (y < up + pad && y < at(from.x + dir.x * s, from.z + dir.z * s) + pad) return k === 0 ? s : prev;
    prev = s;
  }
  return t;
}

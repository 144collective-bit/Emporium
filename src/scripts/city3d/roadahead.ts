/*
 * What's in the road ahead of a car in the traffic, and how fast it may go
 * to stop short of it (life.ts): you, the other players and their vehicles,
 * and whatever's left parked. Straight ahead of it, or along its own road
 * round the corner it's coming to: looking only straight ahead, a car came
 * round onto one just past the corner and stopped inside it. DOM-free and
 * tested (tests/roadahead.test.ts); its own small file, fetched after the
 * start.
 */
import type { Pt } from './routes';

interface Road {
  pts: Pt[];
  cum: number[];
  len: number;
}

/** How hard a car brakes for something in the road (tiles a second squared: life.ts slows at up to 5) */
const STOP = 4;
/** How fast a car may go to stop short of something `ahead` of its nose: gently close to it, no faster than it can brake from further off */
export const paceFor = (ahead: number) => {
  const d = Math.max(0, ahead - 0.8);
  return Math.min(d * 1.8, Math.sqrt(2 * STOP * d));
};
/** How far ahead a car at speed `v` has to look to stop in time */
export const lookAhead = (v: number) => Math.max(4, 1.5 + (v * v) / (2 * STOP));
/**
 * How far along its own road a car's nose is from something in it (Infinity: not on its road, or further than `reach`):
 * round the corners it's about to take, where looking straight ahead (`shortOf()` once did only that) misses it. `p` the car's
 * middle along the route, `seg` the segment it's on, `w.r` about half the length of what's there.
 */
export function aheadOnRoute(r: Road, p: number, seg: number, len: number, w: { x: number; z: number; r: number }, reach: number): number {
  const n = r.pts.length - 1;
  const far = len / 2 + w.r + reach;
  let near = 1;
  let ahead = Infinity;
  // (`lap`: past the loop's seam, on round it)
  for (let i = seg, lap = 0; ; i++) {
    if (i >= n) {
      if (lap) break;
      i = 0;
      lap = r.len;
    }
    const s0 = r.cum[i] + lap - p;
    if (s0 > far) break;
    const [ax, az] = r.pts[i];
    const l = r.cum[i + 1] - r.cum[i];
    if (l < 1e-6) continue;
    const dx = (r.pts[i + 1][0] - ax) / l;
    const dz = (r.pts[i + 1][1] - az) / l;
    // (the nearest its middle comes to it on this stretch, from where it is now)
    const k = Math.max(Math.min(l, Math.max(0, -s0)), Math.min(l, far - s0, (w.x - ax) * dx + (w.z - az) * dz));
    const d = Math.hypot(ax + dx * k - w.x, az + dz * k - w.z);
    if (d < near) {
      near = d;
      ahead = s0 + k - len / 2 - w.r;
    }
  }
  return ahead > -0.2 - w.r && ahead < reach ? ahead : Infinity;
}

/** How fast a car may go to stop short of `w` in the road: Infinity when it isn't */
export function shortOf(v: { x: number; z: number; fx: number; fz: number; len: number; v: number; route: Road; p: number; seg: number }, w: { x: number; z: number; r: number }): number {
  const reach = lookAhead(v.v);
  const dx = w.x - v.x;
  const dz = w.z - v.z;
  if (Math.hypot(dx, dz) > v.len + w.r + reach) return Infinity;
  const ahead = dx * v.fx + dz * v.fz - v.len / 2 - w.r;
  const side = Math.abs(dx * v.fz - dz * v.fx);
  const straight = ahead > -0.2 - w.r && ahead < reach && side < 1.0 + w.r * 0.6 ? ahead : Infinity;
  return paceFor(Math.min(straight, aheadOnRoute(v.route, v.p, v.seg, v.len, w, reach)));
}

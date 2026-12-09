/*
 * The banking on the raised highway (docs/exits-plan.md 6c2; DOM-free, tested in
 * tests/banking.test.ts): the ring's corners tilted 6% and the new interchanges' ramps' curves 4%, the outside of each
 * curve up. Its own chunk, loaded at the boot (index.ts puts `useBanking()`'s lookup on `EXITS_NEW.bank`).
 *
 * - `ringBank(s)`: how much of the corners' tilt the deck has at `s` round the ring: all of it round a corner's arc,
 *   easing in over `BANK.runoff` before it and out after (the arcs meet their straights with no transition of their
 *   own).
 * - `rampBanks(r)`: a ramp's tilt at each point, from how sharply it curves there (all of it at the standard's least
 *   radius by the deck, less on a gentler curve, none on a straight), eased along it. The new ramps are straight
 *   slips beside the deck but for the bend where each leaves or joins its third lane: that's where they tilt.
 * - `bankAt(x, z, y)`: the road's slope across at a point up there, as a world-space vector (the way it rises, its
 *   size the rise per unit across): the deck's or a ramp's, null off them. drive-sim.ts `bankRoll()` turns it into a
 *   tilt across the car whichever way it faces.
 */
import { radiusThrough, EXIT_STD } from './exitstd';
import { fromHighway, HIGHWAY_HALF } from './highway';
import { DECK_Y, RING_LEN, ringAt, ringS, type Pt } from './viaduct';
import { groundRamps, type GroundRamp } from './viaground';
import { PLAN } from './streetplan';

export const BANK = {
  /** The ring's corners and the ramps' curves at their sharpest: rise per unit across */
  ring: 0.06,
  ramp: 0.04,
  /** How far before and after a corner's arc its tilt comes in and goes out */
  runoff: 25,
  /** A ramp's curve this sharp or sharper gets all of its tilt */
  fullRadius: EXIT_STD.deckRadius,
  /** How far above or below the road a car can be and still be on it */
  near: 1,
} as const;

/** The ring's corners: where each arc starts and ends along it (found from how its way turns, a unit at a time) */
export const RING_CORNERS: [number, number][] = (() => {
  const out: [number, number][] = [];
  let from: number | null = null;
  const n = Math.ceil(RING_LEN);
  for (let k = 0; k <= n; k++) {
    const s = (k * RING_LEN) / n;
    const [a, b] = [ringAt(s), ringAt(s + 1)];
    const turning = Math.abs(a.tx * b.tz - a.tz * b.tx) > 1e-4;
    if (turning && from === null) from = s;
    if (!turning && from !== null) {
      out.push([from, s]);
      from = null;
    }
  }
  if (from !== null) out.push([from, RING_LEN]);
  return out;
})();

/** A smooth step from 0 at a to 1 at b */
const ease = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How much of the corners' tilt the deck has at s (0 on the straights, 1 round an arc, eased between) */
export function ringBank(s: number): number {
  const w = ((s % RING_LEN) + RING_LEN) % RING_LEN;
  let best = 0;
  for (const [s0, s1] of RING_CORNERS)
    for (const shift of [-RING_LEN, 0, RING_LEN]) {
      const v = w - shift;
      best = Math.max(best, Math.min(ease(s0 - BANK.runoff, s0, v), 1 - ease(s1, s1 + BANK.runoff, v)));
    }
  return best;
}

/** A ramp's tilt at each of its points: its share of `BANK.ramp` from its curve there, the rising side's normal */
export function rampBanks(r: Pick<GroundRamp, 'pts'>): Pt[] {
  const n = r.pts.length;
  const raw: Pt[] = r.pts.map((p, i) => {
    if (i === 0 || i === n - 1) return [0, 0];
    const [a, c] = [r.pts[i - 1], r.pts[i + 1]];
    const rad = radiusThrough(a, p, c);
    if (!Number.isFinite(rad)) return [0, 0];
    const share = Math.min(1, BANK.fullRadius / rad) * BANK.ramp;
    // (the outside of the curve: away from the way it turns)
    const [ux, uz] = [p[0] - a[0], p[1] - a[1]];
    const [vx, vz] = [c[0] - p[0], c[1] - p[1]];
    const turn = Math.sign(ux * vz - uz * vx);
    const l = Math.hypot(ux + vx, uz + vz) || 1;
    // (turning towards +z of its way (turn > 0) the curve's centre is on that side, so the road rises on the other,
    // (tz, -tx) from the way it goes; turning the other way, the opposite)
    const [tx, tz] = [(ux + vx) / l, (uz + vz) / l];
    return [tz * turn * share, -tx * turn * share];
  });
  // Eased along it: each point takes the strongest of its own tilt and its neighbours' tapered by how far off they
  // are (two thirds a step away, a third two away), so a bend keeps its full tilt and it comes in and goes out round it
  return raw.map((_, i) => {
    let best: Pt = [0, 0];
    for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) {
      const k = 1 - Math.abs(i - j) / 3;
      const g: Pt = [raw[j][0] * k, raw[j][1] * k];
      if (Math.hypot(...g) > Math.hypot(...best)) best = g;
    }
    return best;
  });
}

/** The ramps' tilts, ready to look up: each ramp's points, heights, half width and tilts */
let RAMPS: { r: GroundRamp; g: Pt[] }[] = [];
/** The ramps the banking reads */
export function useBankedRamps(ramps: GroundRamp[]) {
  RAMPS = ramps.map((r) => ({ r, g: rampBanks(r) }));
}
/** The city's ramps banked (index.ts, at the boot): the lookup for exitswitch.ts `EXITS_NEW.bank` */
export function useBanking() {
  useBankedRamps(groundRamps(PLAN));
  return bankAt;
}

/** The road's slope across at x, z for something `y` high: the deck's or a ramp's, as a world-space vector; else null */
export function bankAt(x: number, z: number, y: number): Pt | null {
  if (fromHighway(x, z) <= HIGHWAY_HALF && Math.abs(y - DECK_Y) < BANK.near) {
    const { s } = ringS(x, z);
    const k = ringBank(s) * BANK.ring;
    if (!k) return [0, 0];
    const a = ringAt(s);
    return [a.nx * k, a.nz * k];
  }
  for (const { r, g } of RAMPS)
    for (let i = 1; i < r.pts.length; i++) {
      const [a, b] = [r.pts[i - 1], r.pts[i]];
      const [vx, vz] = [b[0] - a[0], b[1] - a[1]];
      const L2 = vx * vx + vz * vz;
      if (!L2) continue;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / L2));
      if (Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t) > r.half) continue;
      const ry = r.ys[i - 1] + (r.ys[i] - r.ys[i - 1]) * t;
      if (Math.abs(y - ry) > BANK.near) continue;
      return [g[i - 1][0] + (g[i][0] - g[i - 1][0]) * t, g[i - 1][1] + (g[i][1] - g[i - 1][1]) * t];
    }
  return null;
}

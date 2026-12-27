/*
 * Lot 9's doings in its cut scene (scenefilms.ts, the owner's pick of 2026-12-26: a tease, nothing explained): a kid on
 * a BMX out across Degen's way, the ones by the fire turning to watch him go by, every light in the place out at once,
 * then one coming on inside the condemned caravan on the far lane, boarded up, where nobody lives. Worked out from the
 * film's time; DOM-free, tested in tests/scenes.test.ts. Drawn and done by lot9stage3d.ts.
 */
import { rideSpot, RIDE_LEN, RIDER } from './lot9';

export interface Lot9Stage {
  /** When a kid on a bike comes out of the north lane onto the road (the film's seconds) */
  kid: number;
  /** When the lights go, and when the one in the caravan comes on */
  out: number;
  lit: number;
  /** Who the fire's people watch, and from when to when */
  watch: { prop: string; from: number; to: number };
}

/** The condemned caravan's lot (lot9homes.ts) */
export const DARK_LOT = 'lot9-5-9';

/** The lights' power at `t`: a dip, back, then gone, all at once (well under three flashes in a second) */
export function powerAt(s: Lot9Stage, t: number) {
  const d = t - s.out;
  if (d < -0.3) return 1;
  if (d < -0.18) return 0.35;
  if (d < 0) return 1;
  return Math.max(0, 1 - d / 0.07);
}
/** The light in the caravan: it catches, sinks and holds; then something goes past in front of it, the window first, then the door */
const past = (t: number, at: number) => 1 - 0.85 * Math.max(0, 1 - Math.abs(t - at) / 0.22);
export function litAt(s: Lot9Stage, t: number): { window: number; door: number } {
  const d = t - s.lit;
  if (d < 0) return { window: 0, door: 0 };
  const k = d < 0.12 ? 0.55 * (d / 0.12) : d < 0.32 ? 0.55 - 0.4 * ((d - 0.12) / 0.2) : Math.min(1, 0.15 + (d - 0.32) / 0.35);
  return { window: k * past(d, 1.1), door: k * past(d, 1.45) };
}

/** Where along their loop the road takes a rider coming down the east lane */
const CORNER = (() => {
  let best = 0;
  let far = -Infinity;
  for (let s = 0; s < RIDE_LEN; s += 0.05) {
    const p = rideSpot(s);
    if (p.x + p.z > far) {
      far = p.x + p.z;
      best = s;
    }
  }
  return best;
})();
/** How far on the kids have to be for the first of them to be at that corner at the film's `kid`, the city's clock at `now` and `since` past it */
export function kidAhead(now: number, since: number) {
  const a = (CORNER + RIDER.pace * (since - now)) % RIDE_LEN;
  return a < 0 ? a + RIDE_LEN : a;
}

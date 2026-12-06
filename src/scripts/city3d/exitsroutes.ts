/*
 * The traffic on the new interchanges' street plan, behind `?exits=new` (docs/exits-plan.md Phase 6a2; the owner's
 * call, 2026-12-04: "own file, switch only"). Its routes are worked out when the site is built, as the city's are
 * (exitsbake.ts, which only the bake and the tests load: the route generator stays out of the browser's code), but
 * baked into a file of their own (baked.ts `bakedApart()`, bake.mjs `APART`), so a visit without the switch never
 * fetches them; and this module is a chunk of its own, loaded only when the switch is on (index.ts), which puts the
 * new plan's graph and routes in place of the city's before the traffic is built (routes.ts `useTraffic()`).
 * 6a3 adds the new junctions' signal phases and the ramp meters; 6c1 puts their ramps in as the ground the city drives
 * and walks on in place of the old ones (viaground.ts `useGround()`); 6c2 banks the ring's corners and their ramps'
 * curves (banking.ts, `EXITS_NEW.bank`). Phase 7 makes this the city's plan.
 */
import { bakedApart } from './baked';
import { exitsPlan } from './exitsplan';
import { useTraffic, type PackedRoute } from './routes';
import type { StreetPlan } from './streetplan';
import { useGround, type GroundRamp } from './viaground';
import { ringS } from './viaduct';
import { BESIDE_O, EX2 } from './exits2';
import { bankAt, useBankedRamps } from './banking';
import { EXITS_NEW } from './exitswitch';

/** The baked file's key */
export const EXITS_ROUTES = 'exits-routes';

/**
 * The traffic on the new interchanges' plan from here on: their routes from their baked file (or, with no build,
 * from `make`: exitsbake.ts `makeExitsRoutes`)
 */
export async function useExitsTraffic(make?: () => PackedRoute[]): Promise<void> {
  const plan = exitsPlan();
  useTraffic(plan, await bakedApart(EXITS_ROUTES, make));
  useExitsGround(plan);
}

/** The new interchanges' ramps as the ground up there, banked, and their plan for what's drawn at grade (the site
 * worker's too, which has no traffic) */
export function useExitsGround(plan = exitsPlan()) {
  const ramps = groundRamps(plan);
  useGround(ramps, BESIDE_O, EX2.deckHalf);
  useBankedRamps(ramps);
  EXITS_NEW.bank = bankAt;
  EXITS_NEW.plan = plan;
}

/** A plan's ramps as ground: each ramp street's line, heights and half width, and its side of the ring by its middle */
export function groundRamps(plan: StreetPlan): GroundRamp[] {
  return plan.streets
    .filter((st) => st.kind === 'ramp' && st.ys)
    .map((st) => {
      const mid = st.pts[Math.floor(st.pts.length / 2)];
      return { pts: st.pts, ys: st.ys!, half: st.half, q: ringS(mid[0], mid[1]).o < 0 ? -1 : 1 };
    });
}

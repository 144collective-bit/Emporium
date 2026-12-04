/*
 * The traffic on the new interchanges' street plan, behind `?exits=new` (docs/exits-plan.md Phase 6a2; the owner's
 * call, 2026-12-04: "own file, switch only"). Its routes are worked out when the site is built, as the city's are
 * (exitsbake.ts, which only the bake and the tests load: the route generator stays out of the browser's code), but
 * baked into a file of their own (baked.ts `bakedApart()`, bake.mjs `APART`), so a visit without the switch never
 * fetches them; and this module is a chunk of its own, loaded only when the switch is on (index.ts), which puts the
 * new plan's graph and routes in place of the city's before the traffic is built (routes.ts `useTraffic()`).
 * 6a3 adds the new junctions' signal phases and the ramp meters; Phase 7 makes this the city's plan.
 */
import { bakedApart } from './baked';
import { exitsPlan } from './exitsplan';
import { useTraffic, type PackedRoute } from './routes';

/** The baked file's key */
export const EXITS_ROUTES = 'exits-routes';

/**
 * The traffic on the new interchanges' plan from here on: their routes from their baked file (or, with no build,
 * from `make`: exitsbake.ts `makeExitsRoutes`)
 */
export async function useExitsTraffic(make?: () => PackedRoute[]): Promise<void> {
  useTraffic(exitsPlan(), await bakedApart(EXITS_ROUTES, make));
}

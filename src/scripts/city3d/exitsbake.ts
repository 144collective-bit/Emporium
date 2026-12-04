/*
 * The new interchanges' traffic worked out for their baked file (exitsroutes.ts, docs/exits-plan.md Phase 6a2):
 * loaded only by the bake (scripts/bake.mjs) and the tests, never by the city's code, so the route generator
 * (routes.ts `routesFor()`) stays out of what the browser downloads.
 */
import { BAKING_NOW, bakedApart } from './baked';
import { exitsPlan } from './exitsplan';
import { packRoutes, routesFor, type PackedRoute } from './routes';
import { EXITS_ROUTES } from './exitsroutes';

/** The routes on the new interchanges' plan, packed as they're baked */
export const makeExitsRoutes = (): PackedRoute[] => packRoutes(routesFor(exitsPlan()).routes);
// (a bake run makes them as it loads this, as every baking module does)
if (BAKING_NOW) await bakedApart(EXITS_ROUTES, makeExitsRoutes);

/*
 * The motorway's new interchanges' switch (docs/exits-plan.md; on for everyone since Phase 7a1, `?exits=old` the old
 * ramps to compare until 7a2 retires them). Read once as the code loads, so what's fixed then (the old ramps' piers'
 * solids: viaground.ts) knows it: in the page from its address; in the site worker from the page's (sitework.ts sets
 * `__cityExitsOld` first); with no page at all (the tests, the bake) off, the city as it was. DOM-free and light, so
 * the boot holds it without loading the interchanges, whose drawing loads as districts (districts.ts `exits-<side>`).
 */
import type { StreetPlan } from './streetplan';

const g = globalThis as { __cityExitsOld?: boolean; location?: Location };

export const EXITS_NEW: {
  /** The new interchanges are on (unless the page asked for the old ramps, `?exits=old`) */
  on: boolean;
  /** The highway's banking up there (banking.ts `bankAt()`, put here by exitsroutes.ts with the switch: docs/exits-plan.md 6c2) */
  bank?: (x: number, z: number, y: number) => [number, number] | null;
  /** The street plan with them in (exitsplan.ts, put here by exitsroutes.ts: Phase 7a1), for what's drawn at grade */
  plan?: StreetPlan;
} = { on: !(g.__cityExitsOld ?? (!g.location || new URLSearchParams(g.location.search).get('exits') === 'old')) };

/** Each new interchange's land (its ramps, frontage roads, U-turns and gores, 6 round them: written out so the boot
 * needn't load exits2.ts; tested equal in tests/exits2.test.ts) */
export const EXIT_LANDS: Record<'north' | 'east' | 'south' | 'west', [number, number, number, number]> = {
  north: [-117, -185, 177, -155],
  east: [260, -118, 290, 249],
  south: [-117, 305, 177, 335],
  west: [-230, -118, -200, 249],
};

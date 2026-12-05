/*
 * The motorway's new interchanges' switch (docs/exits-plan.md: built behind `?exits=new` until Phase 7 turns them on
 * for everyone). DOM-free and light, so the boot can hold it without loading the interchanges: index.ts turns it on
 * when the page asks, and their drawing loads as a district (districts.ts `exits-<side>`, `when`).
 */

export const EXITS_NEW: {
  /** The new interchanges are on (this page asked for them) */
  on: boolean;
  /** The highway's banking up there (banking.ts `bankAt()`, put here by exitsroutes.ts with the switch: docs/exits-plan.md 6c2) */
  bank?: (x: number, z: number, y: number) => [number, number] | null;
} = { on: false };

/** Whether a page's query asks for the new interchanges (`?exits=new`) */
export const exitsNewAsked = (search: string) => new URLSearchParams(search).get('exits') === 'new';

/** Each new interchange's land (its ramps, frontage roads, U-turns and gores, 6 round them: written out so the boot
 * needn't load exits2.ts; tested equal in tests/exits2.test.ts) */
export const EXIT_LANDS: Record<'north' | 'east' | 'south' | 'west', [number, number, number, number]> = {
  north: [-117, -185, 177, -155],
  east: [260, -118, 290, 249],
  south: [-117, 305, 177, 335],
  west: [-230, -118, -200, 249],
};

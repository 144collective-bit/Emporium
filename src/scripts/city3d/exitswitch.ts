/*
 * The motorway's interchanges' hooks and land (docs/exits-plan.md): DOM-free and light, so the boot holds it without
 * loading their drawing (districts.ts `exits-<side>`) or the banking (banking.ts, which puts `bankAt()` here at the
 * boot: index.ts). The switch they were built behind (`?exits=new`, then `?exits=old`) retired with the old ramps in
 * Phase 7a2.
 */
export const EXITS_NEW: {
  /** The highway's banking up there (banking.ts `bankAt()`: docs/exits-plan.md 6c2) */
  bank?: (x: number, z: number, y: number) => [number, number] | null;
} = {};

/** Each new interchange's land (its ramps, frontage roads, U-turns and gores, 6 round them: written out so the boot
 * needn't load exits2.ts; tested equal in tests/exits2.test.ts) */
export const EXIT_LANDS: Record<'north' | 'east' | 'south' | 'west', [number, number, number, number]> = {
  north: [-117, -185, 177, -155],
  east: [260, -118, 290, 249],
  south: [-117, 305, 177, 335],
  west: [-230, -118, -200, 249],
};

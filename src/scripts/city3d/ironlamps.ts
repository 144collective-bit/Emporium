/*
 * What the city's boot needs of Ironside Works' life (docs/industry-plan.md Phase 6), on its own so the rest of it
 * (ironlife.ts: the crane, the smoke, the forklifts, the shifts) loads with the quarter's chunk: the yards' floodlight
 * masts (their pools of light are index.ts's, their posts solids.ts's) and how often the shifts change (sound.ts's
 * whistle). DOM-free, tested in tests/ironlife.test.ts.
 */
import type { Pt } from './industry';

/** How often the shifts change (seconds) */
export const SHIFT_EVERY = 240;

/** The yards' floodlight masts: x, z (each a slim post, its lamps at `FLOOD.h`, a pool of light at its foot) */
export const FLOOD = { h: 7.6, half: 0.14, pool: 9 };
export const FLOODS: Pt[] = [
  // The scrapyard, the timber yard, the depot, the foundry's yard, the silos
  [-717.5, 281.5],
  [-710.4, 239.6],
  [-685.4, 328.6],
  [-627, 206.6],
  [-624.6, 294],
];
export const FLOOD_SOLIDS: [number, number, number, number, number][] = FLOODS.map(([x, z]) => [x - FLOOD.half, z - FLOOD.half, x + FLOOD.half, z + FLOOD.half, FLOOD.h]);

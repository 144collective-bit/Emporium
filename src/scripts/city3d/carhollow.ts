/*
 * Where your own car is open inside (carcabin.ts reads it, in the cars'
 * fine-detail chunk: kept out of carinside.ts, which the boot carries).
 * DOM-free, tested in `tests/carspec.test.ts`.
 */
import type { CarSpec } from './carspec';
import type { Interior } from './carinside';

/**
 * Where your own car is hollow (carcabin.ts cuts it open there): from the back of the cabin where there's a rear
 * window, else from just behind the seats (a van's load space, a pickup's bed stay solid), to the windscreen's foot
 */
export function hollowFrom(s: CarSpec, n: Interior) {
  return s.rearGlass ? s.cabin[0][0] : Math.max(s.cabin[0][0], n.hip[0] - 0.42);
}
export const hollowTo = (s: CarSpec) => s.cabin[3][0];

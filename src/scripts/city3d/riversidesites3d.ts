/*
 * The riverside's and the waterfront's sites, a district of their own (docs/boot-room-plan.md Phase 2; districts.ts
 * `LAZY_DISTRICTS`, `riverside`): the Wharf, the Refinery, Harbor Stores and the service yards (riverside3d.ts), and
 * the boardwalk and the old docks (boardwalk3d.ts), the vacant lot east of it (fringes3d.ts, `REGIONS.trenches`), registered when the riverside comes into reach, on the main thread
 * and in the site worker alike. Everything else about it (its places, Pier 7 and the Pier House, and
 * the pools, vans, lamps and trees its builders placed: riversideplaced.ts) is the boot's, so nothing waits on this chunk.
 */
import type * as THREE from 'three';
import { buildRiverside } from './riverside3d';
import { buildWaterfront } from './boardwalk3d';
import { registerFringes } from './fringes3d';
import type { Tick } from './world';

export const SELF = import.meta.url;

/** Its sites, in the order the boot used to build them */
export function register({ low }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  buildRiverside(low);
  buildWaterfront(low);
  // The vacant lot east of its last block, under the monorail: scrub in clumps and a worn path across (fringes3d.ts,
  // the loop's hunt H10)
  registerFringes(['trenches'], low);
}

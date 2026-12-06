/*
 * The Trenches' sites, a district of their own (docs/boot-room-plan.md; districts.ts `LAZY_DISTRICTS`, `trenches`):
 * the towers, lawns, rows, alleys and car parks (projects3d.ts), the commons (commons3d.ts), the grit (grit3d.ts) and
 * the street walls (streetwall3d.ts), registered when The Trenches comes into reach, on the main thread and in the
 * site worker alike. Everything else about it (its streets and blocks, solids, places, and the trees, lamps, parked
 * cars and people its builders placed: trenchplaced.ts) is the boot's, so nothing waits on this chunk.
 */
import type * as THREE from 'three';
import { buildProjects } from './projects3d';
import { buildCommons } from './commons3d';
import { buildGrit } from './grit3d';
import { buildStreetWalls } from './streetwall3d';
import type { Tick } from './world';

export const SELF = import.meta.url;

/** Its sites, in the order the boot used to build them */
export function register({ low }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  buildProjects(low);
  buildCommons();
  buildGrit(low);
  buildStreetWalls(low);
}

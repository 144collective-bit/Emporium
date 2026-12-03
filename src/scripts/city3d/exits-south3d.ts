/*
 * The motorway's new south interchange drawn (docs/exits-plan.md Phase 4c), behind `?exits=new`: its own district
 * (districts.ts `exits-south`), drawn as the north's is (exits3d.ts `registerInterchange()`).
 */
import type * as THREE from 'three';
import type { Tick } from './world';
import { registerInterchange } from './exits3d';

export const SELF = import.meta.url;

/** The district's hook (sitework.ts `DistrictModule`) */
export function register(_opts: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  registerInterchange('south');
}

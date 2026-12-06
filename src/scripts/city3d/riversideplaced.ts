/*
 * The riverside's and the waterfront's pools, vans, lamps and trees, placed at the boot (docs/boot-room-plan.md
 * Phase 2): what the district's builders (riverside3d.ts, boardwalk3d.ts, in riversidesites3d.ts's chunk) placed
 * besides their sites, in their order, so the lamps, trees and parked vans are where and in the order they always were.
 */
import type * as THREE from 'three';
import { SLAB as S, addLamp, addPool, addTree } from './world';
import { parkedCars, type CarId } from './cars';
import { YARDS } from './serviceyards';
import { DECK_Y as T, LAMPS, PLANTERS } from './waterfront';

/** Everything the riverside and the boardwalk place that isn't a site: in the builders' order (index.ts, where they were) */
export function placeRiverside(scene: THREE.Scene | null) {
  // The service yards (riverside3d.ts): a pool under each yard's lamp, then the vans parked in them
  for (const y of YARDS) for (const l of y.lamps) addPool(l.x, l.z - 0.7, 1.7, S + 0.03);
  if (scene) parkedCars(scene, S, YARDS.flatMap((y) => y.vans.map((v): [CarId, number, number, number, string] => [v.id, v.x, v.z, v.ry, v.paint])));
  // The boardwalk (boardwalk3d.ts): the lamps on the deck at the water, their arms reaching in over the walk; the
  // planters' trees
  for (const [x, z] of LAMPS) addLamp(x, z, -Math.PI / 2, T);
  for (const [x, z] of PLANTERS) addTree(x, z, 0.75, false, T + 0.44);
}

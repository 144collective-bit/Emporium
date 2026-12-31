/*
 * Liberty Bridge and Harbour Bridge at the boot: their places. Their drawing
 * (libertybridge.ts, harbour3d.ts) is a chunk of its own, landmarks-draw.ts,
 * fetched while the boot goes on and drawn into the groups made here once the
 * city's tiles are made (index.ts), as the metro's is. What stays is what the
 * boot needs before that: each one's spot (its group, where the camera looks,
 * its pin) and its pools of light, placed with the street lamps'. What you
 * walk, drive and bump into on them is data already (liberty.ts, harbour.ts).
 */
import * as THREE from 'three';
import { addPool } from './world';
import * as L from './liberty';
import * as H from './harbour';
import type { Spot } from './landmarks';

const place = (scene: THREE.Scene, id: 'liberty' | 'harbour', x: number, focus: [number, number], size: number, pin: [number, number]): Spot => {
  const group = new THREE.Group();
  group.name = id;
  scene.add(group);
  // (the hover ring every spot comes with is retired: an empty one)
  return { id, group, focus: new THREE.Vector3(x, ...focus), size, pin: new THREE.Vector3(x, ...pin), ring: new THREE.Mesh() };
};

/** Liberty Bridge's place, and its lanterns' light on the deck and the high walkways, and on each flame's drum */
export function libertyPlace(scene: THREE.Scene) {
  const { flame, cornice } = L.TOWER;
  const [w0, w1] = L.HIGH.walk;
  for (const a of L.APPROACHES) for (const z of L.deckLanterns(a)) for (const e of [-1, 1]) addPool(L.BX + e * 0.7, z, 2.2, L.lowY(z) + 0.02);
  for (const e of [-1, 1]) for (const z of L.walkwayLamps()) addPool(L.BX + (e * (w0 + w1)) / 2, z, 1.6, L.HIGH_Y + 0.02);
  for (const z of L.TOWERS) addPool(L.BX, z, 2.0, cornice + 0.02);
  return place(scene, 'liberty', L.BX, [4, (L.TOWERS[0] + L.TOWERS[1]) / 2], 30, [flame.base + flame.h + 1.0, L.TOWERS[0]]);
}

/** Harbour Bridge's place, and the lanterns' light on its footways */
export function harbourPlace(scene: THREE.Scene) {
  for (const run of H.RUNS) for (const z of H.lanternsAt(run)) for (const e of [-1, 1]) addPool(H.HX + (e * (H.FOOTWAY[0] + H.FOOTWAY[1])) / 2, z, 2.4, H.deckY(z) + H.FOOT_H + 0.01);
  return place(scene, 'harbour', H.HX, [5, H.MID], 46, [H.TOWER.saddle + 1.6, H.TOWERS[0]]);
}

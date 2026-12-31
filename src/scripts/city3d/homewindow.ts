/*
 * The homes' cards in the office's windows (homeoffice.ts; docs/estate-agent-plan.md step 2, this branch's experiment
 * only): every home's picture over its address, one mesh and one picture (`npm run homethumbs`), lit after dark. Drawn
 * only near the office, in a chunk loaded the first time he's near it (netparts.ts); till then the window has its bare board.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import sheet from '../../assets/homes-window.webp?url';
import type { CardSpot } from './homeoffice';
import { lit } from './kit';

/** The cards at their `spots` (handed over, so this chunk shares no code with netparts.ts's), facing `turn` */
export function createHomeWindow(spots: CardSpot[], turn: number) {
  const map = new THREE.TextureLoader().load(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const cards = spots.map((r, i) => {
    const g = new THREE.PlaneGeometry(r.w, r.h);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    // (the sheet is four by four, the homes in their NFTs' order)
    for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 4) + uv.getX(k)) / 4, 1 - (Math.floor(i / 4) + 1 - uv.getY(k)) / 4);
    return g.rotateY(turn).translate(r.x, r.y, r.z);
  });
  const mesh = new THREE.Mesh(mergeGeometries(cards), lit(new THREE.MeshBasicMaterial({ map }), 0.92, 0.85));
  mesh.name = 'homes window';
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/*
 * The homes' cards in the office's windows (homeoffice.ts; docs/estate-agent-plan.md step 2, this branch's experiment
 * only): every home's picture over its address, one mesh and one picture (`npm run homethumbs`), lit after dark. Drawn
 * only near the office, in a chunk loaded the first time he's near it (netparts.ts); till then the window has its bare board.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import sheet from '../../assets/homes-window.webp?url';
import type { BOARD, CardSpot } from './homeoffice';
import { lit } from './kit';

/** The sheet (scripts/homethumbs.mjs): the cards' share of its height, and of its width the board's picture's */
const CARDS_TO = 864 / 1152;
const BOARD_TO = 208 / 1024;

/** The cards at their `spots` (handed over, so this chunk shares no code with netparts.ts's), facing `turn`,
 * and the office's name on both leaves of its A-board (`at` its foot) */
export function createHomeWindow(spots: CardSpot[], turn: number, board: typeof BOARD, at: { x: number; y: number; z: number }) {
  const map = new THREE.TextureLoader().load(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const cards = spots.map((r, i) => {
    const g = new THREE.PlaneGeometry(r.w, r.h);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    // (the sheet is four by four, the homes in their NFTs' order, the board's picture under them)
    for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 4) + uv.getX(k)) / 4, 1 - ((Math.floor(i / 4) + 1 - uv.getY(k)) / 4) * CARDS_TO);
    return g.rotateY(turn).translate(r.x, r.y, r.z);
  });
  // (each leaf leans in to meet the other, as highroad3d.ts draws it; the picture 6 mm out of it)
  for (const k of [1, -1]) {
    const g = new THREE.PlaneGeometry(board.w, board.tall);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * BOARD_TO, uv.getY(i) * (1 - CARDS_TO));
    if (k < 0) g.rotateY(Math.PI);
    g.translate(0, 0, k * 0.016).rotateX(-k * board.lean).translate(0, board.h / 2, k * (board.out / 2 - 0.05));
    cards.push(g.rotateY(turn).translate(at.x, at.y, at.z));
  }
  const mesh = new THREE.Mesh(mergeGeometries(cards), lit(new THREE.MeshBasicMaterial({ map }), 0.92, 0.85));
  mesh.name = 'homes window';
  mesh.matrixAutoUpdate = false;
  return mesh;
}

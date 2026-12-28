/*
 * The bungalows' house numbers (docs/home-cards-plan.md; this branch's experiment only, the owner's call, 2026-12-28): a
 * small enamel plate by each front door a deed can open, so a home can be found by its address. All sixteen are one mesh
 * and one draw call, drawn only near them, in a chunk loaded the first time he's near one (deed-ui.ts).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEED_DOORS, PLATE, plateAt } from './deeddoors';
import { canvasTex, toon } from './kit';

/** The numbers painted, 1 to 12, four across: tests/deedroom.test.ts holds every home's to them */
const [ACROSS, DOWN] = [4, 3];

export function createDoorPlates() {
  const map = canvasTex(256, 192, (c) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 44px Arial, Helvetica, sans-serif';
    for (let i = 0; i < 12; i++) {
      const [x, y] = [(i % 4) * 64, Math.floor(i / 4) * 64];
      c.fillStyle = '#1b1a22';
      c.fillRect(x, y, 64, 64);
      c.fillStyle = '#f3e8d2';
      c.fillRect(x + 5, y + 7, 54, 50);
      c.fillStyle = '#1b1a22';
      c.fillText(String(i + 1), x + 32, y + 34);
    }
  });
  const plates = DEED_DOORS.map((d) => {
    const g = new THREE.BoxGeometry(PLATE.w, PLATE.h, PLATE.deep);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const [col, row] = [(d.no - 1) % ACROSS, Math.floor((d.no - 1) / ACROSS)];
    // (its face is the box's fifth side, four corners; the rest take the dark of the plate's rim)
    for (let i = 0; i < uv.count; i++) {
      const face = i >= 16 && i < 20;
      uv.setXY(i, (col + (face ? uv.getX(i) : 0.02)) / ACROSS, 1 - (row + (face ? 1 - uv.getY(i) : 0.02)) / DOWN);
    }
    const p = plateAt(d);
    return g.rotateY(Math.atan2(d.out[0], d.out[1])).translate(p.x, p.y, p.z);
  });
  const mesh = new THREE.Mesh(mergeGeometries(plates), toon('#ffffff', { map }));
  mesh.name = 'door plates';
  mesh.matrixAutoUpdate = false;
  return mesh;
}

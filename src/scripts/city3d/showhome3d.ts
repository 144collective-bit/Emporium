/*
 * The show home's paint chart, drawn (showhome.ts; the rooms are deedroom3d.ts's): one plane and one picture
 * (`npm run homethumbs`), a gold bar under the scheme it's painted in and a frame round the one looked at. Loaded with the show home's first visit.
 */
import * as THREE from 'three';
import chart from '../../assets/homes-chart.webp?url';
import { ROOM } from './deedroom';
import type { LookId } from './deedlooks';
import { lit } from './kit';
import { frameOf, paint, shade } from './roompaint';
import { CHART, chartAt, COLUMN, LOOK_IDS } from './showhome';

export { createDeedRoom } from './deedroom3d';

export function createChart() {
  const map = new THREE.TextureLoader().load(chart);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const g = new THREE.Group();
  g.name = 'paint chart';
  const board = new THREE.Mesh(new THREE.PlaneGeometry(CHART.w, CHART.h).rotateY(-Math.PI / 2), lit(new THREE.MeshBasicMaterial({ map }), 0.96, 0.9));
  board.position.set(ROOM.x - 0.014, CHART.y, CHART.z);
  const gold = lit(new THREE.MeshBasicMaterial({ vertexColors: true }), 0.95, 0.9);
  const bar = new THREE.Mesh(paint(new THREE.BoxGeometry(0.02, 0.025, CHART.w / LOOK_IDS.length - 0.02), '#e2ad3b', shade), gold);
  // (inside its column, so it's clear of the bar)
  const frame = new THREE.Mesh(frameOf(CHART.w / LOOK_IDS.length - 0.036, COLUMN.h - 0.036, 0.018, '#e2ad3b'), gold);
  frame.visible = false;
  g.add(board, bar, frame);
  return {
    g,
    /** The scheme he's looking at, framed, or none */
    seen(id: LookId | null) {
      if ((frame.visible = !!id)) frame.position.set(ROOM.x - 0.016, COLUMN.y, chartAt(LOOK_IDS.indexOf(id!)));
    },
    now: (id: LookId) => void bar.position.set(ROOM.x - 0.012, CHART.y - CHART.h / 2 - 0.02, chartAt(LOOK_IDS.indexOf(id))),
  };
}

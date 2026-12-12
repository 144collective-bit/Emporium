/*
 * Larkhill drawn (docs/campus-plan.md Phase 1; the data is larkhill.ts), a district loaded as you approach
 * (districts.ts `LAZY_DISTRICTS`), as sites (tilework.ts): the two lanes between the rows, paved kerb to kerb with a
 * darker edge each side, and near only the bollards across their mouths. The blocks and their sidewalks are the boot's
 * (world.ts), the lamps too (index.ts, `LARK_LAMPS`); the four roads are the country roads' (rural3d.ts). The
 * hospital (Phase 2) is larkgeneral3d.ts's, registered here.
 */
import * as THREE from 'three';
import { Batch, toon } from './kit';
import { site } from './tilework';
import { STONE } from './palette';
import { BOLLARDS, LANE_HALF, LANE_PIECES } from './larkhill';
import { registerGeneral } from './larkgeneral3d';
import { registerQuads } from './larkquads3d';
import { registerCampus } from './larkcampus3d';
import { registerGreen } from './larkgreen3d';
import { registerLife } from './larklife3d';
import type { Tick } from './world';

/** This module's address, for the site worker (districts.ts) */
export const SELF = import.meta.url;

/** The lanes' paving, a hair over the ground, and its edging a hair over that (nothing flush) */
const Y = 0.03;
const EDGE = 0.18;

/** A flat strip along a to b, from l to r across it (left negative), at y */
function strip(a: [number, number], b: [number, number], l: number, r: number, y: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  return new THREE.PlaneGeometry(len, r - l)
    .rotateX(-Math.PI / 2)
    .translate(0, y, (l + r) / 2)
    .rotateY(ry)
    .translate((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
}

export function register({ low, scene, tick }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  // Larkhill General on the north block (Phase 2, larkgeneral3d.ts)
  registerGeneral(low);
  // The university's old stone: the quads, the clock tower, the library, the great hall (Phase 3, larkquads3d.ts)
  registerQuads(low);
  // The rest of the campus: Lark Row, the science block, the students' union, the halls (Phase 4, larkcampus3d.ts)
  registerCampus(low);
  // The green and the river: the sports ground, the botanic garden, the river walk, the boathouse, the street trees
  // (Phase 5, larkgreen3d.ts)
  registerGreen(low);
  // Its life: the people, the riders' bikes, the ambulances, the lanterns (Phase 6, larklife3d.ts)
  registerLife(low, scene, tick);
  for (const { lane, row, pts } of LANE_PIECES) {
    const [a, b] = pts;
    const pad = LANE_HALF + 1;
    site(`larkhill lane ${lane} ${row}`, [Math.min(a[0], b[0]) - pad, a[1] - 1, Math.max(a[0], b[0]) + pad, b[1] + 1], (into) => {
      const batch = new Batch();
      const paving = toon(STONE.paving);
      const edge = toon(STONE.edge);
      const iron = toon('#2b2a33');
      batch.add(strip(a, b, -LANE_HALF, LANE_HALF, Y), paving);
      for (const s of [-1, 1]) batch.add(strip(a, b, s * LANE_HALF - EDGE / 2, s * LANE_HALF + EDGE / 2, Y + 0.005), edge);
      batch.detail(() => {
        for (const [x, z] of BOLLARDS) {
          if (Math.abs(z - a[1]) > 1 && Math.abs(z - b[1]) > 1) continue;
          if (Math.abs(x - a[0]) > 2 && Math.abs(x - b[0]) > 2) continue;
          batch.add(new THREE.CylinderGeometry(0.09, 0.11, 0.8, 8).translate(x, 0.4, z), iron);
        }
      });
      batch.build(into, { cast: true, receive: true });
    });
  }
}

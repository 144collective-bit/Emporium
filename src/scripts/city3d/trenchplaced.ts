/*
 * The Trenches' trees, lamps, parked cars and people, placed at the boot (docs/boot-room-plan.md): what the district's
 * builders (projects3d.ts, commons3d.ts, grit3d.ts, streetwall3d.ts, in trenchsites3d.ts's chunk) placed besides their
 * sites, in their order, so the trees, lamps, cars and crowd are where and in the order they always were.
 */
import type * as THREE from 'three';
import { SLAB as S, addLamp, addTree } from './world';
import { parkedCars, type CarId } from './cars';
import { TOWERS, type Tower } from './projects';
import { AVENUE_Z, TRENCH_BLOCKS } from './trenches';
import { rng } from './recipes';
import { BAYS, BAY_CARS, REC, REC_DOORS, commonsPeople } from './commons';
import { KID } from './play';
import { BOOMBOXES, YARD_TREES } from './grit';
import { LOWRISE, LOW_CARS, lowFrame, type LowLot } from './streetwall';
import type { Idle } from './landmarks';
import type { Pt } from './downtown';

type Car = [CarId, number, number, number, string];
const FACE_N: Record<Tower['door']['face'] | LowLot['face'], Pt> = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
const hash = (a: number, b: number) => {
  const h = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return h - Math.floor(h);
};
const bounds = (poly: Pt[]) => [Math.min(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[1]))];

/** Everything The Trenches places that isn't a site: in the builders' order (index.ts, where they were) */
export function placeTrenches(scene: THREE.Scene, crowd: Idle[], low: boolean) {
  // The towers (projects3d.ts): a lamp by each door's path, block by block
  const blocks = [...new Set(TOWERS.map((t) => t.block))];
  for (const id of blocks)
    for (const t of TOWERS.filter((o) => o.block === id)) {
      const n = FACE_N[t.door.face];
      addLamp(t.door.x + n[0] * 1.6 + n[1] * 1.1, t.door.z + n[1] * 1.6 - n[0] * 1.1, Math.atan2(-n[1], n[0]));
    }
  // ...and behind Bottom Street's row, trees along the highway (by its car park)
  for (const blk of TRENCH_BLOCKS.filter((o) => o.row === 'C')) {
    const [x0, , x1, z1] = bounds(blk.poly);
    const px0 = x0 + (blk.poly.length > 4 ? 6 : 1);
    const r = rng(x0 * 3 + 11);
    for (let x = px0 + 1; x < x1 - 1; x += 3.2) if (r() < 0.8) addTree(x, z1 - 1.2, 0.9 + r() * 0.4, r() < 0.35);
  }

  // The commons (commons3d.ts): the bays' parked cars, a lot to a block; the rec block's lamps; the people on the lawns
  const byBlock = new Map<string, Car[]>();
  for (const { bay: id, car } of BAY_CARS) {
    const block = BAYS.find((y) => y.id === id)!.block;
    byBlock.set(block, [...(byBlock.get(block) ?? []), car as Car]);
  }
  for (const list of byBlock.values()) parkedCars(scene, S, list);
  for (const d of Object.values(REC_DOORS)) addLamp(d.x + 2.2, d.z + 1.8, 0);
  addLamp(REC.path[0] - 0.6, REC.rect[3] - 6, Math.PI / 2);
  addLamp(REC.path[0] - 0.6, (REC.pavilion[1] + REC.pavilion[3]) / 2 - 4, Math.PI / 2);
  for (const p of commonsPeople(low)) crowd.push({ x: p.x, z: p.z, ry: p.ry, act: p.act, y: p.seat !== undefined ? S + p.seat : undefined, scale: p.kid ? KID : undefined });

  // The grit (grit3d.ts): the yards' trees, and the people round the boombox
  for (const t of YARD_TREES) addTree(t.x, t.z, t.s, false);
  for (const bx of BOOMBOXES) {
    for (const [x, z, ry] of bx.chairs) crowd.push({ x, z, ry, act: 'lounge', y: S + 0.42 });
    for (const [x, z, ry] of bx.standing) crowd.push({ x, z, ry, act: 'chat' });
  }

  // The street walls (streetwall3d.ts): the cars on the aprons and in the car wash; trees along the highway behind
  // the strip (none under the metro's el, carried on west along Trench Avenue's line: docs/docks-plan.md Phase 2);
  // people at work
  parkedCars(scene, S, LOW_CARS as Car[]);
  const [x0, z0, , z1] = bounds(TRENCH_BLOCKS.find((b) => b.row === 'W')!.poly);
  for (let z = z0 + 1.5; z < z1 - 1; z += 3.4) if (hash(z, 7) < 0.8 && Math.abs(z - AVENUE_Z) > 3) addTree(x0 + 1.2, z, 0.9 + hash(z, 3) * 0.35, hash(z, 11) < 0.4);
  for (const l of LOWRISE) {
    if (l.kind === 'lockups' || l.kind === 'warehouse') continue;
    const F = lowFrame(l);
    const [u, v] = l.kind === 'carwash' ? [F.W - 1.2, 0.9] : l.kind === 'scrap' ? [F.W - 2.1, 3.3] : [F.W * 0.55, 2.7];
    const [x, z] = F.at(u, v);
    const n = FACE_N[l.face];
    crowd.push({ x, z, ry: Math.atan2(n[0], n[1]), act: 'look' });
  }
}

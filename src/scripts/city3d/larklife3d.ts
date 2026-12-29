/*
 * Larkhill's life drawn (docs/campus-plan.md Phase 6; the data is larklife.ts), in Larkhill's chunk (larkhill3d.ts
 * `register()`): its people handed to the city's crowd (life.ts `addPeople()`; two in three left out on phones),
 * the riders' bikes under them along the river walk (one instanced mesh moved on the main thread's tick, only while
 * the camera's near, as Uptown's), the two ambulances parked in the emergency bays (the city's parked cars, a teal band
 * and a light bar on each, solid as the chunk comes in) and the low lanterns in the quads, the court and the garden.
 * The rowers are the river's (riverlife3d.ts).
 */
import * as THREE from 'three';
import { Batch, neon, paintMat, toon } from './kit';
import { site } from './tilework';
import { addPeople } from './life';
import { parkedCars } from './cars';
import { addSolids } from './solids';
import { bikeGeometry } from './bike3d';
import { heardHere } from './enginesound';
import { CROWD_VIEW } from './character';
import type { Tick } from './world';
import { S } from './larkgreen';
import { lantern } from './larkgreen3d';
import { EMERGENCY } from './larkgeneral';
import { AMBULANCES, AMBULANCE_SOLIDS, LANTERNS, LARK_IDLE, LARK_MOVERS, LARK_RIDERS, RIDE_LOOP, RIDE_Y, VAN, riderAt } from './larklife';

const TEAL = toon('#1f8f8c');
/** The ambulances' light bars: a small blue light, steady (nothing flashes) */
const BAR = neon('#4aa8ff', 0.5, 1.6);
const BIKE_PAINTS = ['#7a1f2e', '#1d2550'];

/** The riders' bikes under them */
function bikes(scene: THREE.Scene, tick?: (f: Tick) => void) {
  const mesh = new THREE.InstancedMesh(bikeGeometry(), paintMat(), LARK_RIDERS.length);
  mesh.name = 'larkhill-bikes';
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  LARK_RIDERS.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(BIKE_PAINTS[i % BIKE_PAINTS.length])));
  scene.add(mesh);
  const at = { x: 0, z: 0, ry: 0 };
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const update = (t: number) => {
    LARK_RIDERS.forEach((r, i) => {
      riderAt(r, t, at);
      mesh.setMatrixAt(i, m.compose(pos.set(at.x, RIDE_Y, at.z), q.setFromAxisAngle(up, at.ry), one));
      heardHere(`lark-${i}`, 'cycle', at.x, RIDE_Y, at.z);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  const xs = RIDE_LOOP.pts.map((p) => p[0]);
  const [x0, x1, z] = [Math.min(...xs), Math.max(...xs), RIDE_LOOP.pts[0][1]];
  tick?.(({ t }) => {
    const e = CROWD_VIEW.eye;
    mesh.visible = Math.hypot(Math.max(x0 - e.x, e.x - x1, 0), z - e.z) < 180;
    if (mesh.visible) update(t);
  });
}

export function registerLife(low: boolean, scene: THREE.Scene | null, tick?: (f: Tick) => void) {
  // The ambulances' band and light bar (the vans themselves are the city's parked cars, below)
  const [cx0, cz0, cx1, cz1] = EMERGENCY.canopy;
  site('larkhill ambulances', [cx0, cz0, cx1, cz1 + 1], (into) => {
    const b = new Batch();
    for (const [x, z] of AMBULANCES) {
      // (nose to +z: the box body runs from behind the cab to the tail)
      for (const s of [-1, 1]) b.box(x + s * (VAN.w - 0.03) - 0.012, S + 0.66, z - 1.18, 0.024, 0.12, 1.66, TEAL);
      b.box(x - 0.3, S + 1.075, z + 0.2, 0.6, 0.07, 0.12, BAR);
    }
    b.build(into, { cast: false, receive: true });
  });
  // The lanterns, a site a cluster (by the tens of tiles: each quad's, the court's, the garden's)
  const groups = new Map<string, [number, number, number][]>();
  for (const l of LANTERNS) {
    const key = `${Math.round(l[0] / 45)} ${Math.round(l[1] / 45)}`;
    groups.set(key, [...(groups.get(key) ?? []), l]);
  }
  for (const [key, list] of groups) {
    const xs = list.map((l) => l[0]);
    const zs = list.map((l) => l[1]);
    site(`larkhill lanterns ${key}`, [Math.min(...xs) - 1, Math.min(...zs) - 1, Math.max(...xs) + 1, Math.max(...zs) + 1], (into) => {
      const b = new Batch();
      b.detail(() => list.forEach(([x, z, y]) => lantern(b, x, y, z)));
      b.build(into, { cast: false, receive: false });
    });
  }
  // The main thread's: the people, the bikes, the vans and their solids
  if (!scene) return;
  addPeople(
    LARK_IDLE.filter((_, i) => !low || i % 3 === 0),
    LARK_MOVERS.filter((p) => !(low && p.trim))
  );
  bikes(scene, tick);
  parkedCars(scene, S, AMBULANCES.map(([x, z, ry]) => ['van', x, z, ry, '#f4f6f8']));
  addSolids(AMBULANCE_SOLIDS, false);
}

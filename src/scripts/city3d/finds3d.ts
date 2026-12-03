/*
 * The finds lying about the city (docs/inventory-plan.md Phase 7), drawn: a
 * small gem a find, each set in its own colour, turning and bobbing a hand's
 * height over the pavement. A chunk of its own, fetched when walking starts
 * (walk.ts); the rules and the spots are finds.ts's.
 *
 * - One instanced mesh for all of them (one draw call), only those not yet
 *   picked up within `NEAR` of Degen drawn (fine detail is near only); none
 *   at all when none is near.
 * - Under reduced motion they hold still.
 */
import * as THREE from 'three';
import { toon } from './kit';
import { FINDS, findSet } from './finds';

/** Drawn within this of him (tiles) */
const NEAR = 45;
/** The gem's size, and how high it floats over the ground (tiles) */
const SIZE = 0.13;
const LIFT = 0.32;

export function createFinds(parent: THREE.Object3D, groundAt: (x: number, z: number) => number, reduced: boolean) {
  const geo = new THREE.OctahedronGeometry(SIZE, 0);
  geo.scale(1, 1.5, 1);
  // (white, so each one's colour is its set's: instanceColor multiplies it)
  const mesh = new THREE.InstancedMesh(geo, toon('#ffffff', { emissive: new THREE.Color('#2a2a2a') }), FINDS.length);
  mesh.name = 'finds';
  mesh.frustumCulled = false;
  mesh.count = 0;
  const col = new THREE.Color();
  const ys = new Map<string, number>();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  parent.add(mesh);
  return {
    /** Every frame on foot: those near him (x, z) not yet found, turning (t seconds) */
    update(t: number, x: number, z: number, found: (id: string) => boolean) {
      let n = 0;
      for (const [i, f] of FINDS.entries()) {
        if (Math.abs(f.x - x) > NEAR || Math.abs(f.z - z) > NEAR || found(f.id)) continue;
        let y = ys.get(f.id);
        if (y === undefined) ys.set(f.id, (y = groundAt(f.x, f.z)));
        const spin = reduced ? i : t * 1.6 + i;
        const bob = reduced ? 0 : Math.sin(t * 2.2 + i * 1.3) * 0.05;
        q.setFromAxisAngle(up, spin);
        mesh.setMatrixAt(n, m.compose(p.set(f.x, y + LIFT + bob, f.z), q, one));
        mesh.setColorAt(n, col.set(findSet(f.set).colour));
        n++;
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (!n) return;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    /** Walk mode ending */
    hide() {
      mesh.visible = false;
    },
  };
}
export type FindsView = ReturnType<typeof createFinds>;

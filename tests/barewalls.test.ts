// Walls that stood bare on phones, dressed (the loop's hunt): the air base's aircraft shelters keep their ribs and have
// a vent and a way out in their back walls (airbasefield3d.ts, H53); the builder's merchant's store in Southfield Yards
// has its cladding's joints and, onto its own yard, a shutter, a door and a window (southfield3d.ts, H54).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { takeSites } from '../src/scripts/city3d/tilework';
import { SLAB } from '../src/scripts/city3d/world';

/** The sites named, built on the phone tier: what a ray meets, and how far off */
async function phone(mod: { register: (o: { low: boolean; scene: null }) => void }, want: RegExp) {
  takeSites();
  mod.register({ low: true, scene: null });
  const g = new THREE.Group();
  for (const s of takeSites().filter((q) => want.test(q.id))) s.build(g);
  g.updateMatrixWorld(true);
  const ms: THREE.Object3D[] = [];
  g.traverse((o) => (o as THREE.Mesh).isMesh && ms.push(o));
  assert.ok(ms.length, `no site like ${want}`);
  return (from: [number, number, number], dir: [number, number, number]) => new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...dir), 0, 6).intersectObjects(ms, false)[0]?.distance ?? Infinity;
}
/** How many separate stretches of `d` stand at least `by` nearer than the furthest met */
const proud = (d: number[], by: number) => {
  const wall = Math.max(...d.filter(Number.isFinite));
  return d.filter((v, i) => v < wall - by && !(i && d[i - 1] < wall - by)).length;
};

test('an aircraft shelter on phones: ribs down its vault, a louvre and a way out in its back wall', async () => {
  const { SHELTER, SHELTERS } = await import('../src/scripts/city3d/airbase');
  const hit = await phone(await import('../src/scripts/city3d/airbasefield3d'), /shelter/);
  const [x, z] = SHELTERS[4];
  const crown = Array.from({ length: 300 }, (_, i) => hit([x, SHELTER.h + 2, z - 1.5 - (i / 300) * (SHELTER.d - 3)], [0, -1, 0]));
  assert.ok(proud(crown, 0.04) >= 4, `only ${proud(crown, 0.04)} ribs`);
  const back = z - SHELTER.d + 0.05;
  const off = (dx: number, y: number) => 2 - hit([x + dx, y, back - 2], [0, 0, 1]);
  assert.ok(off(0, 2.2) > 0.05 && off(4.2, 1) > 0.05, 'a bare back wall');
  assert.ok(Math.abs(off(-4.5, 1)) < 0.03, 'the wall itself beside them');
});

test("the merchant's store on phones: joints down its back and sides, a shutter, a door and a window onto its yard", async () => {
  const { MERCHANT } = await import('../src/scripts/city3d/southfield');
  const hit = await phone(await import('../src/scripts/city3d/southfield3d'), /^southfield merchant$/);
  const [x0, z0, x1, z1] = MERCHANT.rect;
  const along = (n: number, at: (k: number) => number) => Array.from({ length: n }, (_, i) => at((i + 0.5) / n));
  const back = (u: number, y: number) => hit([x0 + u, SLAB + y, z1 + 2], [0, 0, -1]);
  const high = along(1000, (k) => back(0.3 + k * (x1 - x0 - 0.6), 3.0));
  assert.ok(proud(high, 0.01) >= 7, `only ${proud(high, 0.01)} joints and pipes along its back`);
  for (const [x, dir] of [[x0, 1], [x1, -1]] as const) {
    const side = along(600, (k) => hit([x - dir * 2, SLAB + 2, z0 + 0.3 + k * (z1 - z0 - 0.6)], [dir, 0, 0]));
    assert.ok(proud(side, 0.01) >= 2, 'a bare end wall');
  }
  for (const [u, y, what] of [[6.5, 1.45, 'shutter'], [12.5, 1, 'door'], [15, 1.6, 'window']] as [number, number, string][]) assert.ok(2 - back(u, y) > 0.025, `no ${what}`);
});

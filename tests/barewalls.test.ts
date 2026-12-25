// Walls that stood bare on phones, dressed (the loop's hunt): the air base's aircraft shelters keep their ribs and have
// a vent and a way out in their back walls (airbasefield3d.ts, H53); the builder's merchant's store in Southfield Yards
// has its cladding's joints and, onto its own yard, a shutter, a door and a window (southfield3d.ts, H54); the Runway
// Hotel's lobby is glazed on every side (airportgrounds3d.ts, H55); the bus depot's back and ends are jointed (H56);
// the air base's visitors' centre's back is finished (airbase3d.ts, H57), the boathouse's windows framed (H58).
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

test("the Runway Hotel's lobby on phones: glass or its frames out at its face on every side, a door at the back", async () => {
  const { HOTEL } = await import('../src/scripts/city3d/airfield');
  const hit = await phone(await import('../src/scripts/city3d/airportgrounds3d'), /^airport hotel$/);
  const [x0, z0, x1, z1] = HOTEL.rect;
  for (let k = 0.08; k < 0.93; k += 0.03) {
    const [x, z] = [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k];
    for (const [d, side] of [[hit([x, 1, z0 - 2], [0, 0, 1]), 'north'], [hit([x, 1, z1 + 2], [0, 0, -1]), 'south'], [hit([x1 + 2, 1, z], [-1, 0, 0]), 'back']] as [number, string][])
      assert.ok(d < 2.1, `the ${side} side's dark core shows at ${k.toFixed(2)} (${(d - 2).toFixed(2)} in)`);
  }
  assert.ok(hit([x1 + 2, 1, (z0 + z1) / 2], [-1, 0, 0]) < 1.95, 'no service door');
});

test("the bus depot on phones: joints down its back and both ends", async () => {
  const { DEPOT_SHED } = await import('../src/scripts/city3d/southfield');
  const hit = await phone(await import('../src/scripts/city3d/southfield3d'), /^southfield depot$/);
  const [x0, z0, x1, z1] = DEPOT_SHED.rect;
  const y = SLAB + 2.8;
  const line = (n: number, at: (k: number) => number) => Array.from({ length: n }, (_, i) => at((i + 0.5) / n));
  const back = line(2400, (k) => hit([x0 + 0.6 + k * (x1 - x0 - 1.2), y, z1 + 2], [0, 0, -1]));
  assert.ok(proud(back, 0.01) >= 10, `only ${proud(back, 0.01)} along its back`);
  for (const [x, dir] of [[x0, 1], [x1, -1]] as const) {
    const end = line(1600, (k) => hit([x - dir * 2, y, z0 + 0.6 + k * (z1 - z0 - 1)], [dir, 0, 0]));
    assert.ok(proud(end, 0.01) >= 5, `only ${proud(end, 0.01)} along an end`);
  }
});

test("the visitors' centre on phones: joints, windows and a service door on its back, joints on its east end", async () => {
  const { VISITOR_CENTRE: r } = await import('../src/scripts/city3d/airbase');
  const hit = await phone(await import('../src/scripts/city3d/airbase3d'), /visitor|centre/);
  const line = (n: number, at: (k: number) => number) => Array.from({ length: n }, (_, i) => at((i + 0.5) / n));
  const back = (y: number) => line(2400, (k) => hit([r[0] + 1 + k * (r[2] - r[0] - 2), y, r[1] - 1], [0, 0, 1]));
  assert.ok(proud(back(2.8), 0.01) >= 7, `only ${proud(back(2.8), 0.01)} joints along its back`);
  assert.ok(back(4.2).filter((d) => d < 0.97).length > 300, 'no windows on the upper floor');
  assert.ok(hit([(r[0] + r[2]) / 2, 1, r[1] - 1], [0, 0, 1]) < 0.92, 'no service door');
  assert.ok(proud(line(900, (k) => hit([r[2] + 1, 2.8, r[1] + 0.5 + k * (r[3] - r[1] - 1)], [-1, 0, 0])), 0.01) >= 2, 'a bare east end');
});

test("the boathouse's end windows are framed, with a bar down and one across", async () => {
  const { BOATHOUSE } = await import('../src/scripts/city3d/westlake');
  const { registerParkSites } = await import('../src/scripts/city3d/parklife3d');
  const hit = await phone({ register: registerParkSites }, /^westlake boathouse$/);
  const [x0, z0, , z1] = BOATHOUSE.rect;
  const at = (dz: number, y: number) => hit([x0 - 1, SLAB + y, (z0 + z1) / 2 + dz], [1, 0, 0]);
  const pane = at(0.2, 1.4);
  for (const [dz, y, what] of [[0, 1.4, 'bar down'], [0.2, 1.62, 'bar across'], [0.43, 1.4, 'frame'], [0.2, 1.17, 'sill']] as [number, number, string][]) assert.ok(pane - at(dz, y) > 0.01, `no ${what}`);
});

// (the loop's H59: a slit of sky between the back wall's top and the roof)
test("the boathouse's long walls reach its roof: nothing seen through under the eaves", async () => {
  const { BOATHOUSE } = await import('../src/scripts/city3d/westlake');
  const { registerParkSites, eavesGap } = await import('../src/scripts/city3d/parklife3d');
  const hit = await phone({ register: registerParkSites }, /^westlake boathouse$/);
  const [x0, z0, x1] = BOATHOUSE.rect;
  assert.ok(eavesGap() > 0.02, 'no gap to close');
  for (let x = x0 + 0.5; x < x1 - 0.4; x += 0.5)
    for (const f of [0.2, 0.5, 0.8]) assert.ok(hit([x, SLAB + BOATHOUSE.h + eavesGap() * f, z0 - 0.3], [0, 0, 1]) < 0.4, `sky under the eaves at ${x.toFixed(1)}`);
});

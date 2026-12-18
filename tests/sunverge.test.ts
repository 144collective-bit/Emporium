// Sunridge's verge outside its wall (sunridge3d.ts): where the open land outside is a narrow gap with a slab beyond it,
// as against Palm Court's back, the gravel fills it from edge to edge (the improvement loop's H27)
import { test } from 'node:test';
import assert from 'node:assert/strict';

test("the gap between Sunridge's wall and Palm Court is gravel from edge to edge, no bare ground (H27)", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { register } = await import('../src/scripts/city3d/sunridge3d');
  const { PLAN, onSlab } = await import('../src/scripts/city3d/streetplan');
  const { COURT } = await import('../src/scripts/city3d/mall');
  const { FRINGE_PATH, PATH_W } = await import('../src/scripts/city3d/fringes');
  const { distTo } = await import('../src/scripts/city3d/sunridge');
  takeSites();
  register({ low: false, scene: null });
  const near = (r: number[]) => r[2] > COURT[2] - 1 && r[0] < COURT[2] + 6 && r[3] > -125 && r[1] < -60;
  const g = new THREE.Group();
  for (const s of takeSites().filter((x) => x.id.startsWith('sunridge verge ') && near(x.rect))) s.build(g);
  g.updateMatrixWorld(true);
  const meshes: InstanceType<typeof THREE.Object3D>[] = [];
  g.traverse((o) => (o as InstanceType<typeof THREE.Mesh>).isMesh && meshes.push(o));
  assert.ok(meshes.length, 'no verge drawn by Palm Court');
  const ray = new THREE.Raycaster();
  let open = 0;
  let covered = 0;
  for (let z = -120; z <= -62; z += 1.5)
    for (let x = COURT[2] + 0.4; x < COURT[2] + 6; x += 0.35) {
      // (the slabs, and the fringe's path where it runs along the gap into Sunridge: drawn by their own)
      if (onSlab(PLAN, [x, z]) || distTo(FRINGE_PATH, [x, z]) < PATH_W / 2 + 0.35) continue;
      open++;
      ray.set(new THREE.Vector3(x, 0.5, z), new THREE.Vector3(0, -1, 0));
      ray.far = 0.6;
      if (ray.intersectObjects(meshes, false).length) covered++;
    }
  assert.ok(open > 50, `only ${open} open points`);
  assert.ok(covered / open > 0.9, `${covered} of ${open} open points by Palm Court gravelled`);
});

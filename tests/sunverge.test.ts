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

test("the planting in the gap by Palm Court is clumps a few metres apart, not a row (H27b)", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { register } = await import('../src/scripts/city3d/sunridge3d');
  const { COURT } = await import('../src/scripts/city3d/mall');
  const { SLAB } = await import('../src/scripts/city3d/world');
  takeSites();
  register({ low: false, scene: null });
  const [z0, z1] = [-110, -64];
  const near = (r: number[]) => r[2] > COURT[2] - 1 && r[0] < COURT[2] + 6 && r[3] > z0 && r[1] < z1;
  const g = new THREE.Group();
  for (const s of takeSites().filter((x) => x.id.startsWith('sunridge verge ') && near(x.rect))) s.build(g);
  g.updateMatrixWorld(true);
  // (the shrubs are the only thing this high on the verge: their tops, by half metre along the gap)
  const v = new THREE.Vector3();
  const rows = new Set<number>();
  g.traverse((o) => {
    const m = o as InstanceType<typeof THREE.Mesh>;
    if (!m.isMesh) return;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      if (v.y > SLAB + 0.3 && v.x > COURT[2] && v.x < COURT[2] + 6 && v.z > z0 && v.z < z1) rows.add(Math.round(v.z * 2));
    }
  });
  // Clumps: runs of neighbouring half metres
  const zs = [...rows].sort((a, b) => a - b);
  let clumps = 0;
  zs.forEach((z, i) => (i === 0 || z - zs[i - 1] > 2) && clumps++);
  assert.ok(clumps >= 4 && clumps <= (z1 - z0) / 2.5, `${clumps} clumps of shrubs along ${z1 - z0} m of the gap`);
});

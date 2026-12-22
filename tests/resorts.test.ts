// The Neon Mile's resorts (resorts.ts, docs/strip-plan.md Phase 2): seven made-up resorts on the Strip's two rows,
// each on its own land facing the boulevard, their towers over the Emporium but Wild Ace's, well under every flight;
// their doors at their fronts, the spots you walk in at on the lot facing them, clear of everything solid; Big City's
// rollercoaster clear of its towers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIG_CITY, COASTER, COASTER_SAMPLES, RESORTS, RESORT_SOLIDS, RESORT_TALLEST, SPHERE_LOT, coasterAt, polyStrips, type Part } from '../src/scripts/city3d/resorts';
import { ROWS, STRIP_BLOCKS, inStrip } from '../src/scripts/city3d/strip';
import { PLAN, distToStreet, onSlab } from '../src/scripts/city3d/streetplan';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { EMPORIUM_ROOF } from '../src/scripts/city3d/projects';
import { FLIGHTS, PERIOD, REACH, poseAt } from '../src/scripts/city3d/airfield';

type Rect = [number, number, number, number];
const inside = (a: Rect, b: Rect, m = 0) => a[0] >= b[0] - m && a[1] >= b[1] - m && a[2] <= b[2] + m && a[3] <= b[3] + m;
const overlaps = (a: readonly number[], b: readonly number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
/** The row's lot outline's west edge at z (the Parkway's side) */
const westAt = (row: 'north' | 'south', z: number) => {
  const poly = STRIP_BLOCKS[row === 'north' ? 0 : 1].poly;
  return Math.max(...poly.filter((p) => p[0] < 200 && Math.abs(p[1] - z) < 2.1).map((p) => p[0]));
};

test('seven resorts with made-up names, each on its own land along a row, none overlapping', () => {
  assert.equal(RESORTS.length, 7);
  assert.equal(new Set(RESORTS.map((r) => r.name)).size, 7);
  assert.equal(RESORTS.filter((r) => r.row === 'north').length, 4);
  for (const r of RESORTS) {
    const [z0, z1] = ROWS[r.row];
    assert.ok(Math.abs(r.land[1] - z0) < 1e-6 && Math.abs(r.land[3] - z1) < 1e-6, `${r.id} the row's depth`);
    assert.ok(r.x0 > westAt(r.row, z0) && r.x0 > westAt(r.row, z1) && r.x1 <= 249.1 + 1e-6, `${r.id} on its row`);
    assert.equal(r.face, r.row === 'north' ? 1 : -1);
    for (const p of r.parts) assert.ok(inside(p.rect, r.land, 0.01), `${r.id}'s part ${p.rect} off its land`);
    for (const w of r.water) assert.ok(inside(w, r.land), `${r.id}'s water`);
    assert.ok(inside(r.pylon.rect, r.land) && inside(r.porte.rect, r.land));
  }
  const lands = [...RESORTS.map((r) => r.land), SPHERE_LOT];
  lands.forEach((a, i) => lands.forEach((b, j) => i < j && assert.ok(!overlaps(a, b), `lands ${i} and ${j} overlap`)));
  assert.ok(inside(SPHERE_LOT, [0, ROWS.south[0], 249.1, ROWS.south[1]]));
});

test('their towers rise over the Emporium, but Wild Ace by the welcome sign; Orbit the tallest', () => {
  for (const r of RESORTS) {
    const tower = Math.max(...r.parts.map((p) => p.y1));
    if (r.id === 'wildace') assert.ok(r.top < EMPORIUM_ROOF - 0.5 && tower < EMPORIUM_ROOF - 0.5, `Wild Ace at ${r.top}`);
    else assert.ok(tower >= 20 && tower <= 38.6, `${r.id}'s tower at ${tower}`);
    assert.ok(r.top >= tower && r.top >= r.pylon.h, `${r.id}'s top`);
    // (the hotel floors: 20 to 35)
    for (const p of r.parts) if (p.windows) assert.ok(p.y1 <= 35, `${r.id}'s floors to ${p.y1}`);
  }
  assert.equal(RESORT_TALLEST, RESORTS.find((r) => r.id === 'orbit')!.top);
  assert.ok(RESORTS.every((r) => r.id === 'orbit' || r.top < RESORT_TALLEST - 5));
});

test('well under every flight', () => {
  for (let t = 0; t < PERIOD; t += 0.25)
    for (const f of FLIGHTS) {
      const p = poseAt(f, t);
      for (const r of RESORTS) {
        const [x0, z0, x1, z1] = r.land;
        const d = Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(z0 - p.z, 0, p.z - z1));
        if (d < REACH[f.kind] + 4) assert.ok(p.y > r.top + 4, `${f.id} at ${p.y.toFixed(1)} over ${r.id} at t ${t}`);
      }
    }
});

test('the doors at the fronts, the spots you walk in at on the lot facing them, clear of everything solid', () => {
  for (const r of RESORTS) {
    const { door, spawn } = r;
    assert.ok(onSlab(PLAN, [spawn.x, spawn.z]) && inStrip(spawn.x, spawn.z), `${r.id}'s spawn`);
    for (const b of SOLIDS) {
      assert.ok(!(spawn.x > b[0] - 0.4 && spawn.x < b[2] + 0.4 && spawn.z > b[1] - 0.4 && spawn.z < b[3] + 0.4), `${r.id}'s spawn in ${b}`);
      assert.ok(!(door.x > b[0] && door.x < b[2] && door.z > b[1] && door.z < b[3]), `${r.id}'s door in ${b}`);
    }
    // Facing the door, a few steps from it, on the boulevard's side of it
    const [fx, fz] = [-Math.sin(spawn.yaw), -Math.cos(spawn.yaw)];
    const [dx, dz] = [door.x - spawn.x, door.z - spawn.z];
    const dist = Math.hypot(dx, dz);
    assert.ok(dist > 1.5 && dist < 6, `${r.id}'s spawn ${dist.toFixed(1)} from the door`);
    assert.ok((fx * dx + fz * dz) / dist > 0.85, `${r.id}'s spawn faces the door`);
    assert.ok(Math.sign(spawn.z - door.z) === r.face, `${r.id}'s spawn in front`);
    // The door a hair outside a building's face
    const face = r.parts.some((p) => p.solid !== false && door.x > p.rect[0] && door.x < p.rect[2] && Math.abs((r.face > 0 ? p.rect[3] : p.rect[1]) - door.z) < 1.0);
    assert.ok(face || r.id === 'scarab', `${r.id}'s door off its front`);
  }
});

test('everything solid on the lots, off the streets', () => {
  const roads = PLAN.streets.filter((s) => s.kind !== 'alley');
  for (const b of RESORT_SOLIDS) {
    assert.ok(b[4] > 0.3, `${b} too low`);
    for (const q of [
      [b[0], b[1]],
      [b[2], b[3]],
      [b[0], b[3]],
      [b[2], b[1]],
    ] as [number, number][]) {
      assert.ok(inStrip(q[0], q[1]), `${b} off the Strip`);
      for (const s of roads) assert.ok(distToStreet(s, q) > s.half + 0.6, `${b} on ${s.id}`);
    }
  }
  for (const b of RESORT_SOLIDS) assert.ok(SOLIDS.includes(b), 'in SOLIDS');
});

test('a convex outline as strips covers it', () => {
  const poly: [number, number][] = [
    [0, 0],
    [0, 4],
    [3, 5],
    [4, 1],
  ];
  const strips = polyStrips(poly, 3);
  assert.ok(strips.length >= 4);
  for (const [x, z] of poly) assert.ok(strips.some((b) => x >= b[0] - 1e-9 && x <= b[2] + 1e-9 && z >= b[1] - 1e-9 && z <= b[3] + 1e-9));
  assert.ok(strips.every((b) => b[4] === 3 && b[2] - b[0] <= 1 + 1e-9));
});

test("Big City's rollercoaster: round the cluster on its land, clear of its towers, over its podium", () => {
  const big = RESORTS.find((r) => r.id === 'bigcity')!;
  const towers = big.parts.filter((p: Part) => p.windows);
  const podium = big.parts[0];
  for (let k = 0; k < COASTER_SAMPLES; k++) {
    const [x, y, z] = coasterAt(k / COASTER_SAMPLES);
    assert.ok(x > big.land[0] + 0.4 && x < big.land[2] - 0.4 && z > big.land[1] + 0.3 && z < big.land[3] - 0.3, `the track off its land at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.ok(y > 6, `the track low at ${y.toFixed(1)}`);
    for (const p of towers) {
      const d = Math.hypot(Math.max(p.rect[0] - x, 0, x - p.rect[2]), Math.max(p.rect[1] - z, 0, z - p.rect[3]));
      assert.ok(d > 0.7 || y > p.y1 + 1, `the track by a tower at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`);
    }
    if (x > podium.rect[0] && x < podium.rect[2] && z > podium.rect[1] && z < podium.rect[3]) assert.ok(y > podium.y1 + 1.6, 'over the podium');
  }
  assert.ok(COASTER.length > 10);
  // (and under its own tall tower's spire)
  assert.ok(Math.max(...COASTER.map((p) => p[1])) < BIG_CITY.spire.y0);
});

test("Lava Lagoon's podium roof is a garden where no tower stands (the loop's H25): a paved deck, planters and palms", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { registerResorts } = await import('../src/scripts/city3d/resorts3d');
  const { SLAB } = await import('../src/scripts/city3d/world');
  takeSites();
  registerResorts({ low: false, scene: null });
  const sites = takeSites().filter((s) => s.id.startsWith('strip resort lagoon'));
  const g = new THREE.Group();
  for (const s of sites) s.build(g);
  g.updateMatrixWorld(true);
  const r = RESORTS.find((x) => x.id === 'lagoon')!;
  const pod = r.parts[0];
  const roofY = SLAB + pod.y1;
  // What a ray straight down at a point meets first, just over the podium's roof (the deck's top is 1.5 cm up)
  const meshes: InstanceType<typeof THREE.Object3D>[] = [];
  g.traverse((o) => (o as InstanceType<typeof THREE.Mesh>).isMesh && meshes.push(o));
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const topAt = (x: number, z: number) => {
    ray.set(new THREE.Vector3(x, roofY + 0.4, z), down);
    ray.far = 0.6;
    return ray.intersectObjects(meshes, false)[0]?.point.y ?? -Infinity;
  };
  let high = 0;
  const v = new THREE.Vector3();
  for (const o of meshes) {
    const m = o as InstanceType<typeof THREE.Mesh>;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      if (v.x > pod.rect[0] && v.x < pod.rect[2] && v.z > pod.rect[1] && v.z < pod.rect[3] && v.y > roofY + 0.8 && v.y < roofY + 1.1) high++;
    }
  }
  // The podium's open cells: inside it (off its coping), not under a tower, not the pool deck
  const pool = r.pool!.rect;
  const under = (x: number, z: number) => r.parts.slice(1).some((q) => x > q.rect[0] - 0.5 && x < q.rect[2] + 0.5 && z > q.rect[1] - 0.5 && z < q.rect[3] + 0.5);
  let open = 0;
  let paved = 0;
  for (let x = Math.ceil(pod.rect[0] + 1); x < pod.rect[2] - 1; x++)
    for (let z = Math.ceil(pod.rect[1] + 1); z < pod.rect[3] - 1; z++) {
      const [cx, cz] = [x + 0.5, z + 0.5];
      if (under(cx, cz) || (cx > pool[0] - 1.5 && cx < pool[2] + 1.5 && cz > pool[1] - 1.5 && cz < pool[3] + 1.5)) continue;
      open++;
      if (Math.abs(topAt(cx, cz) - (roofY + 0.015)) < 0.004) paved++;
    }
  assert.ok(open > 20, `only ${open} open cells`);
  assert.ok(paved / open > 0.8, `${paved} of ${open} open cells paved`);
  // (the planters' hedging stands about 0.9 up along the back)
  assert.ok(high > 20, 'no planters on the podium');
});

test("every tower standing on the ground over 10 high meets it on a base course round its sides and back (the loop's H26, H26b)", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { registerResorts } = await import('../src/scripts/city3d/resorts3d');
  const { SLAB } = await import('../src/scripts/city3d/world');
  takeSites();
  registerResorts({ low: false, scene: null });
  const sites = takeSites();
  let checked = 0;
  for (const r of RESORTS) {
    const g = new THREE.Group();
    for (const s of sites.filter((x) => x.id === `strip resort ${r.id}`)) s.build(g);
    g.updateMatrixWorld(true);
    const meshes: InstanceType<typeof THREE.Object3D>[] = [];
    g.traverse((o) => (o as InstanceType<typeof THREE.Mesh>).isMesh && meshes.push(o));
    const ray = new THREE.Raycaster();
    for (const p of r.parts) {
      if (p.y0 !== 0 || p.y1 <= 10 || !p.windows || p.shape !== 'box') continue;
      const [x0, z0, x1, z1] = p.rect;
      const back = r.face > 0 ? z0 : z1;
      const out = -r.face;
      const x = (x0 + x1) / 2 + (x1 - x0) * 0.1;
      // (a back another part stands against is no foot to see)
      if (r.parts.some((q) => q !== p && q.y0 < 3.2 && x > q.rect[0] && x < q.rect[2] && back + out * 0.5 > q.rect[1] && back + out * 0.5 < q.rect[3])) continue;
      ray.set(new THREE.Vector3(x, SLAB + 1.5, back + out * 3), new THREE.Vector3(0, 0, -out));
      ray.far = 3.2;
      const hit = ray.intersectObjects(meshes, false)[0];
      assert.ok(hit && hit.distance < 2.95, `${r.id}: the back of a tower meets the ground with no base course (${hit?.distance})`);
      checked++;
    }
  }
  assert.ok(checked >= 4, `only ${checked} towers checked`);
  // (the Golden Scarab's pyramid on one too: from behind, at waist height, met before its sloping face would be)
  const sc = RESORTS.find((x) => x.id === 'scarab')!;
  const py = sc.parts.find((p) => p.shape === 'pyramid')!;
  const g = new THREE.Group();
  for (const s of sites.filter((x) => x.id === 'strip resort scarab')) s.build(g);
  g.updateMatrixWorld(true);
  const ms: InstanceType<typeof THREE.Object3D>[] = [];
  g.traverse((o) => (o as InstanceType<typeof THREE.Mesh>).isMesh && ms.push(o));
  const back = sc.face > 0 ? py.rect[1] : py.rect[3];
  const ray = new THREE.Raycaster(new THREE.Vector3((py.rect[0] + py.rect[2]) / 2, SLAB + 1.5, back - sc.face * 3), new THREE.Vector3(0, 0, sc.face), 0, 3.2);
  const hit = ray.intersectObjects(ms, false)[0];
  assert.ok(hit && hit.distance < 2.95, `the pyramid's back meets the ground with no base course (${hit?.distance})`);
  // (H32: its plinth broken by pilasters: along the back, at waist height, some rays meet one well proud of the rest)
  const ds: number[] = [];
  for (let x = py.rect[0] + 1; x < py.rect[2] - 1; x += 0.2) {
    const r = new THREE.Raycaster(new THREE.Vector3(x, SLAB + 1.5, back - sc.face * 3), new THREE.Vector3(0, 0, sc.face), 0, 3.2);
    const h = r.intersectObjects(ms, false)[0];
    if (h) ds.push(h.distance);
  }
  const near = Math.min(...ds);
  const proud = ds.filter((d) => d < near + 0.03).length;
  assert.ok(Math.max(...ds) - near > 0.06 && proud >= 3 && proud < ds.length / 2, `the pyramid's plinth has no pilasters (${proud} of ${ds.length})`);
});

test("the pyramid's beam is soft: brighter down its middle than at its sides, fading to nothing at its top (H43)", async () => {
  const { RAY, beamGeometry } = await import('../src/scripts/city3d/resorts3d');
  const g = beamGeometry();
  const pos = g.getAttribute('position');
  const col = g.getAttribute('color');
  assert.equal(col.itemSize, 4, 'its fade is in the vertices');
  // How much light a level holds, and the most any one shell does
  const at = (y: number) => {
    const a = new Map<string, number>();
    for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getY(i) - y) < 1e-3) a.set(Math.hypot(pos.getX(i), pos.getZ(i)).toFixed(3), col.getW(i));
    return a;
  };
  const foot = at(0);
  assert.equal(foot.size, RAY.shells.length, 'a ring for each shell');
  const sum = [...foot.values()].reduce((n, v) => n + v, 0);
  assert.ok(Math.abs(sum - 1) < 1e-6, `the middle keeps the whole light (${sum})`);
  assert.ok(Math.max(...foot.values()) < 0.4, 'its side is a fraction of its middle');
  let last = Infinity;
  for (let k = 0; k <= RAY.steps; k++) {
    const v = Math.max(...at((RAY.h * k) / RAY.steps).values());
    assert.ok(v < last, 'fainter the higher it goes');
    last = v;
  }
  assert.ok(last < 1e-6, 'nothing left at its top, so no edge there');
});

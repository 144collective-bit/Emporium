// The riverside's and the waterfront's sites a district of their own (riversidesites3d.ts, docs/boot-room-plan.md
// Phase 2): every site it registers on its land, each its own name, building from the chunk alone, both tiers;
// registering places nothing (the yards' pools and vans, the boardwalk's lamps and trees are riversideplaced.ts's, at
// the boot), and the boot and the site worker's start no longer hold its builders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test("The riverside's sites: on its land, each building, placing nothing", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { placed } = await import('../src/scripts/city3d/world');
  const { LAZY_DISTRICTS } = await import('../src/scripts/city3d/districts');
  const mod = await import('../src/scripts/city3d/riversidesites3d');
  const d = LAZY_DISTRICTS.find((q) => q.id === 'riverside');
  assert.ok(d, 'the riverside district');
  for (const low of [false, true]) {
    const p = placed();
    const before = [p.trees.length, p.lamps.length, p.pools.length];
    takeSites();
    mod.register({ low, scene: null });
    const sites = takeSites();
    assert.deepEqual([p.trees.length, p.lamps.length, p.pools.length], before, 'registering placed trees, lamps or pools');
    assert.equal(new Set(sites.map((s) => s.id)).size, sites.length, 'two sites of one name');
    for (const kind of ['riverside wharf', 'riverside refinery', 'riverside stores', 'riverside yard ', 'boardwalk ', 'docks crane'])
      assert.ok(sites.some((s) => s.id.startsWith(kind)), `no ${kind.trim()}`);
    for (const s of sites) {
      const [x0, z0, x1, z1] = s.rect;
      assert.ok(x0 >= d!.rect[0] && z0 >= d!.rect[1] && x1 <= d!.rect[2] && z1 <= d!.rect[3], `${s.id} off the riverside's land`);
    }
    // (each builds from the chunk alone)
    let drawn = 0;
    for (const s of sites) {
      const g = new THREE.Group();
      s.build(g);
      if (g.children.length) drawn++;
    }
    assert.ok(drawn >= sites.length - 1, `${drawn} of ${sites.length} sites drew`);
  }
});

test("The riverside's pools, vans, lamps and trees stay at the boot; its builders don't", async () => {
  const THREE = await import('three');
  const { initFarCars, theFarCars } = await import('../src/scripts/city3d/cars');
  const { placed } = await import('../src/scripts/city3d/world');
  const { placeRiverside } = await import('../src/scripts/city3d/riversideplaced');
  const { LAMPS, PLANTERS } = await import('../src/scripts/city3d/waterfront');
  const { YARDS } = await import('../src/scripts/city3d/serviceyards');
  const scene = new THREE.Scene();
  initFarCars(scene, 400, true);
  let cars = 0;
  const fleet = theFarCars();
  const add = fleet.add;
  fleet.add = (m, c, at) => (cars++, add(m, c, at));
  const p = placed();
  const before = [p.trees.length, p.lamps.length, p.pools.length];
  placeRiverside(scene);
  assert.equal(p.trees.length - before[0], PLANTERS.length, "the planters' trees");
  assert.equal(p.lamps.length - before[1], LAMPS.length, "the boardwalk's lamps");
  assert.equal(p.pools.length - before[2], YARDS.reduce((n, y) => n + y.lamps.length, 0), "the yards' pools");
  assert.ok(cars >= YARDS.reduce((n, y) => n + y.vans.length, 0), 'the vans');
  // (the boot's and the site worker's start import none of the builders: they're the district's chunk)
  for (const f of ['index.ts', 'sitework.ts', 'riversideplaced.ts', 'waterfront3d.ts', 'nightmarket3d.ts', 'docksport3d.ts']) {
    const src = readFileSync(`src/scripts/city3d/${f}`, 'utf8');
    for (const m of ['riverside3d', 'boardwalk3d', 'riversidesites3d']) assert.ok(!src.includes(`from './${m}'`), `${f} imports ${m}`);
  }
});

// The Trenches' sites a district of their own (trenchsites3d.ts, docs/boot-room-plan.md): every site it registers on
// its land, each its own name, building from the chunk alone, both tiers; registering places nothing (the trees,
// lamps, parked cars and people are trenchplaced.ts's, at the boot), and the boot and the site worker's start no longer
// hold its builders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test("The Trenches' sites: on its land, each building, placing nothing", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { placed } = await import('../src/scripts/city3d/world');
  const { LAZY_DISTRICTS } = await import('../src/scripts/city3d/districts');
  const mod = await import('../src/scripts/city3d/trenchsites3d');
  const d = LAZY_DISTRICTS.find((q) => q.id === 'trenches');
  assert.ok(d, 'the trenches district');
  for (const low of [false, true]) {
    const p = placed();
    const before = [p.trees.length, p.lamps.length, p.pools.length];
    takeSites();
    mod.register({ low, scene: null });
    const sites = takeSites();
    assert.deepEqual([p.trees.length, p.lamps.length, p.pools.length], before, 'registering placed trees, lamps or pools');
    assert.equal(new Set(sites.map((s) => s.id)).size, sites.length, 'two sites of one name');
    for (const kind of ['trench tower ', 'trench lawn ', 'trench row ', 'trench rec block', 'trench yard ', 'trench tenements ', 'trench low ', 'trench el pillar '])
      assert.ok(sites.some((s) => s.id.startsWith(kind)), `no ${kind.trim()}`);
    for (const s of sites) {
      const [x0, z0, x1, z1] = s.rect;
      assert.ok(x0 >= d!.rect[0] && z0 >= d!.rect[1] && x1 <= d!.rect[2] && z1 <= d!.rect[3], `${s.id} off The Trenches' land`);
    }
    // (each builds from the chunk alone; the phone tier's a sample)
    let drawn = 0;
    for (const s of low ? sites.filter((_, i) => i % 7 === 0) : sites) {
      const g = new THREE.Group();
      s.build(g);
      if (g.children.length) drawn++;
    }
    assert.ok(drawn > (low ? 5 : 100), `${drawn} sites drew`);
  }
});

test("The Trenches' trees, lamps, parked cars and people stay at the boot; its builders don't", async () => {
  const THREE = await import('three');
  const { initFarCars, theFarCars } = await import('../src/scripts/city3d/cars');
  const { placed } = await import('../src/scripts/city3d/world');
  const { placeTrenches } = await import('../src/scripts/city3d/trenchplaced');
  const scene = new THREE.Scene();
  initFarCars(scene, 400, true);
  let cars = 0;
  const fleet = theFarCars();
  const add = fleet.add;
  fleet.add = (m, c, at) => (cars++, add(m, c, at));
  const p = placed();
  const before = [p.trees.length, p.lamps.length];
  const crowd: unknown[] = [];
  placeTrenches(scene, crowd as never, false);
  assert.ok(p.trees.length - before[0] > 50 && p.lamps.length - before[1] > 10, 'the trees and lamps');
  assert.ok(cars > 30, 'the parked cars');
  assert.ok(crowd.length > 50, 'the people');
  const fewer: unknown[] = [];
  placeTrenches(new THREE.Scene(), fewer as never, true);
  assert.ok(fewer.length < crowd.length, 'a phone has fewer people');
  // (the boot's and the site worker's start import none of the builders: they're the district's chunk)
  for (const f of ['index.ts', 'sitework.ts', 'trenchplaced.ts']) {
    const src = readFileSync(`src/scripts/city3d/${f}`, 'utf8');
    for (const m of ['projects3d', 'commons3d', 'grit3d', 'streetwall3d']) assert.ok(!src.includes(`from './${m}'`), `${f} imports ${m}`);
  }
});

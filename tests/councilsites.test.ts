// The council estate a district of its own (council3d.ts, docs/village-split-plan.md): split from the village's chunk,
// every site it registers on its land (`COUNCIL_LAND` and 4 m round), each its own name, building from the chunk alone, both tiers;
// the village's chunk (village3d.ts) and what it draws with no longer reach the estate's drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test("The council estate's sites: on its land, each building, the village's chunk without them", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { LAZY_DISTRICTS } = await import('../src/scripts/city3d/districts');
  const { COUNCIL_LAND } = await import('../src/scripts/city3d/south');
  const council = await import('../src/scripts/city3d/council3d');
  const village = await import('../src/scripts/city3d/village3d');
  const d = LAZY_DISTRICTS.find((q) => q.id === 'council');
  assert.ok(d, 'the council district');
  assert.deepEqual(d!.rect, [COUNCIL_LAND[0] - 4, COUNCIL_LAND[1] - 4, COUNCIL_LAND[2] + 4, COUNCIL_LAND[3] + 4], "the district's land");
  const v = LAZY_DISTRICTS.find((q) => q.id === 'village')!;
  // (the village comes in no later than it did: its land still reaches over the estate's)
  const L = COUNCIL_LAND;
  assert.ok(v.rect[0] <= L[0] && v.rect[1] <= L[1] && v.rect[2] >= L[2] && v.rect[3] >= L[3], "the village's land");
  for (const low of [false, true]) {
    takeSites();
    council.register({ low, scene: null });
    const sites = takeSites();
    assert.equal(new Set(sites.map((s) => s.id)).size, sites.length, 'two sites of one name');
    for (const kind of ['village semis ', 'village bungalows ', 'village corner shops', 'village allotments'])
      assert.ok(sites.some((s) => s.id.startsWith(kind)), `no ${kind.trim()}`);
    for (const s of sites) {
      const [x0, z0, x1, z1] = s.rect;
      assert.ok(x0 >= d!.rect[0] && z0 >= d!.rect[1] && x1 <= d!.rect[2] && z1 <= d!.rect[3], `${s.id} off the estate's land: ${s.rect.map((n) => n.toFixed(1))}`);
    }
    let drawn = 0;
    for (const s of sites) {
      const g = new THREE.Group();
      s.build(g);
      if (g.children.length) drawn++;
    }
    assert.equal(drawn, sites.length, `${drawn} of ${sites.length} sites drew`);
    // (the village registers none of them now)
    village.register({ low, scene: null });
    const left = takeSites();
    assert.ok(left.length, "the village's sites");
    for (const s of left) assert.ok(!sites.some((q) => q.id === s.id), `${s.id} in both`);
  }
  // (nothing the village's chunk draws with imports the estate's drawing)
  for (const f of ['village3d.ts', 'highroad3d.ts', 'recdress3d.ts', 'pubgames3d.ts', 'gardenkit3d.ts', 'index.ts', 'sitework.ts']) {
    const src = readFileSync(`src/scripts/city3d/${f}`, 'utf8');
    for (const m of ['council3d', 'shopdress3d', 'centredress3d', 'allotdress3d']) assert.ok(!src.includes(`from './${m}'`), `${f} imports ${m}`);
  }
});

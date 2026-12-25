// Northgate Air Base drawn (airbase3d.ts, docs/military-plan.md Phase 1): every site builds; the wall (Phase 6: the
// fence became a concrete wall) solid, its posts, lights and razor wire near only; the parts stand where airbase.ts puts them
import { test } from 'node:test';
import assert from 'node:assert/strict';

test("the base's sites build: the wall a stretch a site, the gates, the avenue, the visitors' area and the names", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { FENCE_RUNS, GATES, VISITOR_CENTRE_H } = await import('../src/scripts/city3d/airbase');
  const mod = await import('../src/scripts/city3d/airbase3d');
  takeSites();
  mod.register({ low: false });
  const sites = takeSites();
  const fence = sites.filter((s) => s.id.startsWith('airbase wall '));
  assert.ok(fence.length >= FENCE_RUNS.length && fence.length < 200, `${fence.length} stretches of wall`);
  for (const g of GATES) assert.ok(sites.some((s) => s.id === `airbase gate ${g.id}`));
  for (const id of ['airbase visitors', 'airbase name', 'airbase gate drive', 'airbase parade', 'airbase hq', 'airbase services', 'airbase motor pool', 'airbase wall gate']) assert.ok(sites.some((s) => s.id === id), `no ${id}`);
  assert.ok(sites.some((s) => s.id.startsWith('airbase avenue ')) && sites.some((s) => s.id.startsWith('airbase wall road ')));
  // (every site its own name; nothing left of what went with the base's east)
  assert.equal(new Set(sites.map((s) => s.id)).size, sites.length);
  for (const gone of ['heliport', 'radar', 'service board', 'gate service']) assert.ok(!sites.some((s) => s.id.includes(gone)), `${gone} still drawn`);
  // Each builds, inside its own rect (a little over, for the arms leaning out)
  for (const s of sites) {
    const g = new THREE.Group();
    s.build(g);
    assert.ok(g.children.length, `${s.id} drew nothing`);
    const box = new THREE.Box3().setFromObject(g);
    assert.ok(box.min.x > s.rect[0] - 1 && box.max.x < s.rect[2] + 1 && box.min.z > s.rect[1] - 1 && box.max.z < s.rect[3] + 1, `${s.id} spills out of its site`);
    // (nothing over the Emporium's roof, 12.5; Phase 1's no higher than the visitors' centre's terrace rail)
    const phase1 = /^airbase (wall \d|gate (main|drive)|avenue|wall road|visitors|name)/.test(s.id);
    assert.ok(box.max.y < (phase1 ? VISITOR_CENTRE_H + 1.2 : 12.5), `${s.id} stands ${box.max.y.toFixed(1)} high`);
  }
  // A stretch of wall: solid (nothing see-through in the FX layer now), its posts, lights and wire near only
  const g = new THREE.Group();
  fence[0].build(g);
  const levels = new Set<string>();
  let fx = 0;
  g.traverse((o) => {
    const m = o as InstanceType<typeof THREE.Mesh>;
    if (!m.isMesh) return;
    levels.add(String(m.userData.lod ?? 'all'));
    if (m.layers.mask !== 1) fx++;
  });
  assert.equal(fx, 0, 'a see-through mesh on the wall');
  assert.ok(levels.has('near') && levels.has('all'), [...levels].join());
  // On phones: no posts, lights or wire (the low tier's trim)
  takeSites();
  mod.register({ low: true });
  const low = takeSites().find((s) => s.id === fence[0].id)!;
  const lg = new THREE.Group();
  low.build(lg);
  lg.traverse((o) => assert.ok(!(o as InstanceType<typeof THREE.Mesh>).isMesh || o.userData.lod !== 'near', 'near detail on a phone'));
  // (two materials a stretch, so two draws on a phone: the slab, and the footing, capping and posts; Phase 6's polish)
  const mats = new Set<unknown>();
  lg.traverse((o) => {
    const m = o as InstanceType<typeof THREE.Mesh>;
    if (m.isMesh) for (const x of [m.material].flat()) mats.add(x);
  });
  assert.ok(mats.size <= 2, `${mats.size} materials on a stretch of wall on a phone`);
});

test("the visitors' terrace has its rail round the roof on phones too (Phase 6's polish)", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { VISITOR_CENTRE_H, VISITOR_TERRACE } = await import('../src/scripts/city3d/airbase');
  const mod = await import('../src/scripts/city3d/airbase3d');
  for (const low of [false, true]) {
    takeSites();
    mod.register({ low });
    const g = new THREE.Group();
    takeSites()
      .find((s) => s.id === 'airbase visitors')!
      .build(g);
    // (out east from the terrace's middle at a rail's top: the roof's rail is all that stands there)
    const z = (VISITOR_TERRACE[1] + VISITOR_TERRACE[3]) / 2;
    const at = new THREE.Raycaster(new THREE.Vector3(VISITOR_TERRACE[2] - 1, VISITOR_CENTRE_H + 1.0, z), new THREE.Vector3(1, 0, 0));
    const hits = at.intersectObject(g, true).filter((h) => h.distance < 2);
    assert.ok(hits.length, `no rail round the roof (${low ? 'phone' : 'desktop'})`);
  }
});

test("the airfield's strips build (Phase 2): runway, taxiways, apron, its lights small and lit", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { AIRFIELD_RECT } = await import('../src/scripts/city3d/airbase');
  const mod = await import('../src/scripts/city3d/airbasefield3d');
  for (const low of [false, true]) {
    takeSites();
    mod.register({ low });
    const sites = takeSites().filter((s) => s.id.startsWith('airbase field '));
    assert.equal(sites.length, Math.ceil((AIRFIELD_RECT[2] - AIRFIELD_RECT[0]) / 30));
    let tris = 0;
    for (const s of sites) {
      const g = new THREE.Group();
      s.build(g);
      const box = new THREE.Box3().setFromObject(g);
      if (box.isEmpty()) continue;
      // (inside its strip, but for a connector's or a stub's half straddling its edge, and under 2.5 high: the approach lights)
      assert.ok(box.min.x > s.rect[0] - 8 && box.max.x < s.rect[2] + 8 && box.min.z > s.rect[1] - 1 && box.max.z < s.rect[3] + 1, `${s.id} spills out`);
      assert.ok(box.max.y < 2.5, `${s.id} stands ${box.max.y.toFixed(2)} high`);
      g.traverse((o) => {
        const m = o as InstanceType<typeof THREE.Mesh>;
        if (m.isMesh) tris += (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3;
      });
    }
    // (cheap: the whole field's flat ground and lights)
    assert.ok(tris > 2000 && tris < (low ? 60000 : 90000), `${tris} triangles`);
  }
});

test("the airfield's buildings (Phase 2): each on its own ground, standing on it, under the Emporium", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { AIRFIELD_SOLIDS } = await import('../src/scripts/city3d/airbase');
  const mod = await import('../src/scripts/city3d/airbasefield3d');
  takeSites();
  mod.register({ low: false });
  const built = takeSites().filter((s) => !s.id.startsWith('airbase field '));
  assert.ok(built.length >= 3 + 1 + 1 + 1 + 3, built.map((s) => s.id).join());
  for (const s of built) {
    const g = new THREE.Group();
    s.build(g);
    const box = new THREE.Box3().setFromObject(g);
    assert.ok(box.min.y > -0.01, `${s.id} below the ground (${box.min.y.toFixed(2)})`);
    assert.ok(box.max.y < 12.5, `${s.id} over the Emporium (${box.max.y.toFixed(2)})`);
    assert.ok(box.min.x > s.rect[0] - 1 && box.max.x < s.rect[2] + 1 && box.min.z > s.rect[1] - 1 && box.max.z < s.rect[3] + 1, `${s.id} spills out`);
    // (what's drawn stands inside the solids round it, near enough: a solid for every building)
    const mid: [number, number] = [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2];
    // (but the apron's kit: its tug, its bowser and the windsock, and the ground kit by the aircraft: small things in the open, as the airport's)
    if (s.id !== 'airbase apron kit' && s.id !== 'airbase ground kit') assert.ok(AIRFIELD_SOLIDS.some((b) => mid[0] > b[0] - 30 && mid[0] < b[2] + 30 && mid[1] > b[1] - 30 && mid[1] < b[3] + 30), `${s.id} has no solid`);
  }
});

test("the wall's lights (Phase 6): along every run, outside the base, facing out, evenly", async () => {
  const { WALL_LIGHTS, WALL_LIGHT_GAP } = await import('../src/scripts/city3d/airbasedress');
  const { FENCE_RUNS, inAirbase } = await import('../src/scripts/city3d/airbase');
  const total = FENCE_RUNS.reduce((n, [a, c]) => n + Math.hypot(c[0] - a[0], c[1] - a[1]), 0);
  assert.ok(WALL_LIGHTS.length > total / WALL_LIGHT_GAP - FENCE_RUNS.length && WALL_LIGHTS.length <= total / WALL_LIGHT_GAP);
  for (const l of WALL_LIGHTS) {
    assert.ok(Math.abs(Math.hypot(l.nx, l.nz) - 1) < 1e-9);
    // (out: a step out is outside the base, a step in is in it)
    assert.ok(!inAirbase(l.x + l.nx * 2, l.z + l.nz * 2) && inAirbase(l.x - l.nx * 2, l.z - l.nz * 2), `a light facing in at ${l.x}, ${l.z}`);
  }
});

test("the wall's lights clear of the panels' joints, and a lamp on each gate pier facing out (Phase 6's polish)", async () => {
  const { WALL_LIGHTS, PIER_LIGHTS } = await import('../src/scripts/city3d/airbasedress');
  const { FENCE_RUNS, GATES, PIER, WALL_PANEL, inAirbase, piersOf } = await import('../src/scripts/city3d/airbase');
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  for (const l of WALL_LIGHTS) {
    const run = FENCE_RUNS.find(([a, c]) => {
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const t = ((l.x - a[0]) * (c[0] - a[0]) + (l.z - a[1]) * (c[1] - a[1])) / (len * len);
      return t >= 0 && t <= 1 && Math.abs((l.x - a[0]) * (c[1] - a[1]) - (l.z - a[1]) * (c[0] - a[0])) / len < 0.05;
    });
    assert.ok(run, `a light off the line at ${l.x}, ${l.z}`);
    const [a, c] = run;
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const panels = Math.max(1, Math.round(len / WALL_PANEL));
    const along = (Math.hypot(l.x - a[0], l.z - a[1]) / len) * panels;
    // (a joint at every whole panel: the light half a panel from the nearest)
    assert.ok(Math.abs(along - Math.floor(along) - 0.5) < 0.01, `a light on a joint at ${l.x}, ${l.z}`);
  }
  assert.equal(PIER_LIGHTS.length, GATES.length * 2);
  for (const l of PIER_LIGHTS) {
    assert.ok(GATES.some((g) => piersOf(g).some(([x, z]) => near(Math.hypot(l.x - x, l.z - z), PIER / 2) && near(l.x - x, (l.nx * PIER) / 2) && near(l.z - z, (l.nz * PIER) / 2))), `a pier's lamp off its pier at ${l.x}, ${l.z}`);
    assert.ok(!inAirbase(l.x + l.nx * 2, l.z + l.nz * 2) && inAirbase(l.x - l.nx * 3, l.z - l.nz * 3), `a pier's lamp facing in at ${l.x}, ${l.z}`);
  }
});

test("the base's lit glass shares its site's one neon draw with the lamps on phones (the polish loop's speed round)", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const draws = new Map<string, number>();
  for (const mod of [await import('../src/scripts/city3d/airbase3d'), await import('../src/scripts/city3d/airbasefield3d')]) {
    takeSites();
    mod.register({ low: true });
    for (const s of takeSites().filter((x) => x.id.startsWith('airbase'))) {
      const g = new THREE.Group();
      s.build(g);
      let n = 0;
      g.traverse((o) => {
        const m = o as InstanceType<typeof THREE.Mesh>;
        if (m.isMesh) n += [m.material].flat().length;
      });
      draws.set(s.id, n);
    }
  }
  // (the base material and the shared neon: the glass no draw of its own, even with lamps in the site)
  for (const [id, n] of draws) if (/^airbase (watchtower|tower$|wall gate$|barracks|hq$|hangar)/.test(id)) assert.ok(n <= 2, `${id}: ${n} draws on a phone`);
  // (the visitors' centre: and its sign; the whole base no more than this)
  assert.ok(draws.get('airbase visitors')! <= 3);
  // (and the glass lit: steady neon, warm and near white in colour, dark by day, brighter at night)
  const { WINDOWS, CENTRE_GLASS } = await import('../src/scripts/city3d/airbase3d');
  const { CAB, HALL_GLASS } = await import('../src/scripts/city3d/airbasefield3d');
  for (const m of [WINDOWS, CENTRE_GLASS, CAB, HALL_GLASS]) {
    const n = m.userData.neon as { color: InstanceType<typeof THREE.Color>; day: number; night: number; flicker: number };
    assert.ok(n && !n.flicker && n.color.r > 0.9 && n.color.b < n.color.r && n.day <= 0.1 && n.night >= 1, 'glass not lit warm at night');
  }
  // (the wall's stretches left out: how many there are follows the world's edge, and each has its own cap, above;
  // the rest 109 on a phone, 117 in the wide world, its wall road longer)
  const total = [...draws].filter(([id]) => !/^airbase wall \d/.test(id)).reduce((a, [, n]) => a + n, 0);
  assert.ok(total <= 120, `${total} draws over the base's sites on a phone`);
});

test("the base's sites draw only meshes of their own (a group inside a site is dropped when merged: sitework.ts)", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const mods = [await import('../src/scripts/city3d/airbase3d'), await import('../src/scripts/city3d/airbasefield3d')] as unknown as { register: (o: { low: boolean }) => void }[];
  for (const mod of mods) {
    takeSites();
    mod.register({ low: false });
    for (const s of takeSites()) {
      const g = new THREE.Group();
      s.build(g);
      for (const c of g.children) assert.ok((c as InstanceType<typeof THREE.Mesh>).isMesh, `${s.id}: a ${c.type} inside it`);
    }
  }
});

// (the improvement loop's H36: on phones the main gate's shut leaf read from the road as a dark blank wall) Its ribs on
// both tiers: along the leaf from outside, low down, some rays meet a rib a little proud of the rest
test("the main gate's leaf has its ribs on phones too", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { MAIN_GATE, gatePt } = await import('../src/scripts/city3d/airbase');
  const mod = await import('../src/scripts/city3d/airbase3d');
  for (const low of [false, true]) {
    takeSites();
    mod.register({ low });
    const g = new THREE.Group();
    takeSites()
      .find((s) => s.id === 'airbase gate main')!
      .build(g);
    g.updateMatrixWorld(true);
    const ds: number[] = [];
    for (let a = -MAIN_GATE.half + 0.3; a < MAIN_GATE.half - 0.3; a += 0.05) {
      const [x0, z0] = gatePt(MAIN_GATE, a, 0.8);
      const [x1, z1] = gatePt(MAIN_GATE, a, -0.8);
      const dir = new THREE.Vector3(x1 - x0, 0, z1 - z0).normalize();
      const h = new THREE.Raycaster(new THREE.Vector3(x0, 0.6, z0), dir, 0, 1.6).intersectObject(g, true)[0];
      if (h) ds.push(h.distance);
    }
    assert.ok(ds.length > 100, `the leaf not met (${ds.length})`);
    const near = Math.min(...ds);
    const ribs = ds.filter((d) => d < near + 0.01).length;
    assert.ok(Math.max(...ds) - near > 0.02 && ribs >= 5 && ribs < ds.length / 2, `the leaf has no ribs (${low ? 'phone' : 'desktop'}: ${ribs} of ${ds.length})`);
  }
});

// (the improvement loop's H38: by night from its bench view the runway read unlit on phones, its edge lights 0.2 a side
// every 60) A light every 30 along each edge (60 on phones: the base's phone draws are capped); on phones each wide
// enough to show far off
test("the runway's edge lights: every 30 (60 on phones), big enough on phones to show from afar", async () => {
  const THREE = await import('three');
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { RUNWAY } = await import('../src/scripts/city3d/airbase');
  const mod = await import('../src/scripts/city3d/airbasefield3d');
  for (const low of [false, true]) {
    takeSites();
    mod.register({ low });
    const g = new THREE.Group();
    for (const s of takeSites().filter((q) => q.id.startsWith('airbase field '))) s.build(g);
    g.updateMatrixWorld(true);
    const off = low ? 0.18 : 0.05;
    let met = 0;
    let n = 0;
    for (let x = RUNWAY.x0 + 60; x < RUNWAY.x1 - 60; x += low ? 60 : 30) {
      n++;
      const z = RUNWAY.z + RUNWAY.half + 0.8;
      const h = new THREE.Raycaster(new THREE.Vector3(x + off, 5, z + off), new THREE.Vector3(0, -1, 0), 0, 6).intersectObject(g, true)[0];
      if (h && h.point.y > 0.25) met++;
    }
    assert.ok(n > 5 && met === n, `${low ? 'phones' : 'desktop'}: ${met} of ${n} edge lights met`);
  }
});

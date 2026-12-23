// The Emporium's floors and ceilings finished (cxfinish.ts; the loop's hunt, H48: each was one plain sheet): each
// sheet's pattern laid in its floor's own turned frame, the stairs' openings still cut. And the
// Brook & Lantern's side and back windows keep their glazing bars on phones (pubinside3d.ts, H49).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { CEILING_STEP, FLOOR_STEP, tileUv } from '../src/scripts/city3d/cxfinish';
import { toLocal } from '../src/scripts/city3d/complexplan';

test('a sheet carries its pattern in its own frame, however far apart its corners', () => {
  const g = tileUv(new THREE.PlaneGeometry(12, 8).rotateX(-Math.PI / 2), 2);
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i++) assert.ok(Math.abs(uv.getX(i) * 2 - p.getX(i)) < 1e-6 && Math.abs(uv.getY(i) * 2 - p.getZ(i)) < 1e-6);
});

test("a turned floor's pattern turns with it, and its openings stay cut", () => {
  const [cx, cz, th, H] = [52.75, 29.85, -0.43, 4.4];
  const sh = new THREE.Shape([new THREE.Vector2(-H, -H), new THREE.Vector2(H, -H), new THREE.Vector2(H, H), new THREE.Vector2(-H, H)]);
  sh.holes.push(new THREE.Path([new THREE.Vector2(1, 1), new THREE.Vector2(3, 1), new THREE.Vector2(3, 2), new THREE.Vector2(1, 2)]));
  for (const [step, tilt] of [[FLOOR_STEP, -Math.PI / 2], [CEILING_STEP, Math.PI / 2]]) {
    const g = tileUv(new THREE.ShapeGeometry(sh).rotateX(tilt), step).rotateY(th).translate(cx, 9, cz);
    const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
    assert.equal(p.count, 8, 'its corners and its opening\'s');
    for (let i = 0; i < p.count; i++) {
      const [lx, lz] = toLocal(cx, cz, th, p.getX(i), p.getZ(i));
      assert.ok(Math.abs(uv.getX(i) * step - lx) < 1e-4 && Math.abs(uv.getY(i) * step - lz) < 1e-4);
    }
  }
});

test("the towers' floors and ceilings and the grand hall's floor all take the patterns", () => {
  const src = readFileSync(new URL('../src/scripts/city3d/towers.ts', import.meta.url), 'utf8');
  for (const want of ['toon(\'#8b98b5\', { map: floorTiles() })', 'color: c, map: floorTiles()', 'map: ceilingPanels()']) assert.ok(src.includes(want), want);
  assert.equal(src.split('tileUv(').length - 1, 6, 'every sheet: the hall and its rings, two floors, two ceilings');
});

test("the pub's side windows have their glazing bars on phones", async () => {
  const { takeSites } = await import('../src/scripts/city3d/tilework');
  const { registerPubInside } = await import('../src/scripts/city3d/pubinside3d');
  const { PUB_FLOOR, ROOM, pubWorld } = await import('../src/scripts/city3d/pubroom');
  const { SIDE_WINDOWS } = await import('../src/scripts/city3d/pubdress');
  takeSites();
  registerPubInside(true);
  const g = new THREE.Group();
  for (const s of takeSites()) s.build(g);
  g.updateMatrixWorld(true);
  const ms: THREE.Object3D[] = [];
  g.traverse((o) => (o as THREE.Mesh).isMesh && ms.push(o));
  // How far off the pane is from half a tile in, `off` along from the window's middle
  const reach = (v: number, off: number) => {
    const a = pubWorld(ROOM.x1 - 0.25, v + off);
    const c = pubWorld(ROOM.x1, v + off);
    const from = new THREE.Vector3(a[0], PUB_FLOOR + 0.8, a[1]);
    const dir = new THREE.Vector3(c[0], PUB_FLOOR + 0.8, c[1]).sub(from).normalize();
    return new THREE.Raycaster(from, dir, 0, 1).intersectObjects(ms, false)[0]?.distance ?? Infinity;
  };
  for (const v of SIDE_WINDOWS.ground) for (const off of [-0.12, 0.12]) assert.ok(reach(v, 0) - reach(v, off) > 0.005, `no bar in the window at ${v}`);
});

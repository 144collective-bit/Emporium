// The Emporium complex (docs/emporium-plan.md): the side podiums (Phase 2) and the centre (Phase 3)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIDGES,
  BRIDGE_FLOORS,
  COMPLEX_DOORS,
  DOME,
  EMPORIUM_DOOR,
  GALLERIES,
  HOLO_TOP,
  MAIN_PODIUM,
  P2_H,
  PODIUMS,
  PODIUM_H,
  SHOPFRONTS,
  TOWERS,
  centreSolids,
  complexCamera,
  podiumSolids,
  towerFloorY,
  towerRoof,
} from '../src/scripts/city3d/complex';
import { CAR_FREE, CORE_ROADS, THIRDS } from '../src/scripts/city3d/layout';
import { DOORS, WALK_SPAWN } from '../src/scripts/city3d/solids';
import { DRONE_LOOPS } from '../src/scripts/city3d/combat-sim';
import { TALLEST as UPTOWN_TALLEST } from '../src/scripts/city3d/highrise';

const inside = ([x0, z0, x1, z1]: number[], [a0, b0, a1, b1]: number[]) => x0 >= a0 - 1e-9 && z0 >= b0 - 1e-9 && x1 <= a1 + 1e-9 && z1 <= b1 + 1e-9;

test('the podiums: one on each block of the middle row, inside its lots, their places\' shopfronts on their south faces', () => {
  const [T0, T1, T2] = THIRDS;
  assert.ok(inside(PODIUMS.west, [T0[0], T1[0], T0[1], T1[1]]));
  assert.ok(inside(PODIUMS.east, [T2[0], T1[0], T2[1], T1[1]]));
  assert.ok(inside(MAIN_PODIUM, [T1[0], T1[0], T1[1], T1[1]]));
  assert.deepEqual(SHOPFRONTS.map((s) => s.id).sort(), ['shop', 'telegram', 'vault', 'workshop']);
  for (const s of SHOPFRONTS) {
    const [x0, , x1, z1] = PODIUMS[s.podium];
    assert.ok(s.x - s.w / 2 > x0 && s.x + s.w / 2 < x1, `${s.id} on its podium's face`);
    const door = DOORS.find((d) => d.id === s.id)!;
    assert.deepEqual(door, COMPLEX_DOORS.find((d) => d.id === s.id));
    assert.ok(door.z > z1 && door.z - z1 < 0.5, `${s.id}'s door just out of its face`);
  }
  // Two shopfronts on one face, apart
  for (const p of ['west', 'east'] as const) {
    const [a, b] = SHOPFRONTS.filter((s) => s.podium === p);
    assert.ok(Math.abs(a.x - b.x) > (a.w + b.w) / 2 + 1);
  }
  // The Emporium's door on the grand front, the walk starting in front of it on the plaza
  const em = DOORS.find((d) => d.id === 'emporium')!;
  assert.deepEqual({ x: em.x, z: em.z }, EMPORIUM_DOOR);
  assert.ok(em.z > MAIN_PODIUM[3] && Math.abs(em.x - (MAIN_PODIUM[0] + MAIN_PODIUM[2]) / 2) < 1e-9);
  assert.ok(WALK_SPAWN.z > em.z && WALK_SPAWN.yaw === 0);
});

test('the towers: the main one the skyline\'s tallest by far, its hologram to about 75; the twins to about 40, turning the other way; all standing in their podiums', () => {
  const [main, west, east] = TOWERS;
  assert.ok(towerRoof(main) > 58 && towerRoof(main) < 61, `the main roof at ${towerRoof(main)}`);
  assert.ok(HOLO_TOP > 72 && HOLO_TOP < 77, `the hologram's top at ${HOLO_TOP}`);
  assert.ok(towerRoof(main) > UPTOWN_TALLEST.roof + 10, 'over Uptown\'s spire');
  for (const t of [west, east]) {
    assert.ok(towerRoof(t) > 38 && towerRoof(t) < 42);
    assert.ok(Math.sign(t.twist) === -Math.sign(main.twist));
  }
  // (each tower's plate, at any turn, over its podium: its corners reach half × √2, overhanging it by a hand at most up
  // where they turn furthest)
  for (const t of TOWERS) {
    const p = t.id === 'main' ? MAIN_PODIUM : PODIUMS[t.id];
    const reach = t.half * Math.SQRT2;
    assert.ok(t.cx - reach > p[0] - 0.5 && t.cx + reach < p[2] + 0.5 && t.cz - reach > p[1] - 0.6 && t.cz + reach < p[3] + 0.6, `${t.id} over its podium`);
  }
  // The dome round the main tower's foot, inside its podium
  assert.ok(DOME.r > TOWERS[0].half && DOME.r <= (MAIN_PODIUM[2] - MAIN_PODIUM[0]) / 2);
  // (Phase 4, walked: no tower solid from the ground; the podiums solid to their first floor, their cores up through
  // them, the grand hall's walls round it: complexinside.ts keeps you on the floors above)
  for (const t of TOWERS) assert.ok(!centreSolids().some((b) => b[4] >= towerRoof(t)));
  assert.equal(podiumSolids().filter((b) => b[4] === P2_H).length, 6);
  assert.equal(podiumSolids().filter((b) => b[4] === PODIUM_H + 0.1).length, 6);
  assert.ok(centreSolids().filter((b) => b[4] === P2_H).length > 40);
});

test('the sky bridges join the main tower to each twin at T8 and T16; the galleries cross the closed streets over the plaza, walked under', () => {
  assert.equal(BRIDGES.length, BRIDGE_FLOORS.length * 2);
  for (const b of BRIDGES) assert.ok(Math.abs(b.y - towerFloorY(TOWERS[0], b.floor)) < 1e-9 && b.x1 - b.x0 > 15);
  for (const g of GALLERIES) {
    const street = CORE_ROADS[g.id === 'west' ? 0 : 1];
    assert.ok(g.x0 < street && g.x1 > street, `the ${g.id} gallery across its street`);
    // (over the closed stretch only, and high enough to walk and ride under)
    const [a, b] = CAR_FREE.ns[g.id === 'west' ? 1 : 2];
    assert.ok(g.z0 > a && g.z1 < b);
    assert.ok(g.y0 >= 1.6, 'room under it');
  }
  // To the camera, overhead: boxes with a bottom
  for (const c of complexCamera()) assert.ok(c[5] > 1.5 && c[4] > c[5]);
});

test('nothing flies through it: the drones\' loop over the closed streets rides over the galleries\' roof', () => {
  const [x0, z0, x1, z1, y] = DRONE_LOOPS[0];
  for (const g of GALLERIES) {
    const crosses = (x0 >= g.x0 && x0 <= g.x1) || (x1 >= g.x0 && x1 <= g.x1);
    if (crosses && z0 < g.z1 && z1 > g.z0) assert.ok(y > PODIUM_H + 0.5, `the loop at ${y} over the galleries`);
  }
});

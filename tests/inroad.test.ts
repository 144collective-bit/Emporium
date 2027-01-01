// Other players' vehicles in the road (remoteveh.ts `inRoad()`, life.ts `bodies.others`): what the traffic stops short
// of and your own car bumps. (The traffic drove straight through them: each player's traffic is their own.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STAND, inRoad, parkedBy, parkedVehicle } from '../src/scripts/city3d/remoteveh';
import { REST } from '../src/scripts/city3d/bike-sim';
import { vehFace } from '../src/scripts/net/protocol';
import { CARS } from '../src/scripts/city3d/carspec';
import { paintHex } from '../src/scripts/city3d/mycar';
import { BIKES } from '../src/scripts/city3d/mybike';
import { PLAYER_BIKES, PLAYER_CARS } from '../src/scripts/city3d/vehicleids';

test("another player's car, bike or kart takes up its own length and width where it is, facing as they drive", () => {
  for (const id of PLAYER_CARS) {
    const b = inRoad({ k: 'car', id, p: 'white' } as never, 3, 0.02, 40, vehFace(1.2), 6)!;
    assert.deepEqual([b.x, b.y, b.z, b.len, b.w, b.on], [3, 0.02, 40, CARS[id].L, CARS[id].W, true]);
    assert.ok(Math.abs(b.yaw - 1.2) < 1e-9);
    assert.ok(b.r > 0.5 && b.r <= 1);
    assert.equal(b.parked, false);
  }
  for (const id of PLAYER_BIKES) assert.equal(inRoad({ k: 'bike', id, p: 'white' } as never, 0, 0, 0, 0, 0)!.len, BIKES[id].L);
  assert.ok(inRoad({ k: 'kart', id: 'sprint', p: 'white' } as never, 0, 0, 0, 0, 0)!.parked);
});

test('an aircraft or a boat is never in the road', () => {
  for (const k of ['plane', 'boat']) assert.equal(inRoad({ k, id: 'prop', p: 'white' } as never, 0, 0, 0, 0, 0), null);
});

test('a parked bike rests as your own does', () => assert.equal(STAND, REST.lean));

test("somebody's parked car stops your feet, but never holds you if it was put down on you", () => {
  const car = inRoad({ k: 'car', id: 'hatch', p: 'white' } as never, 10, 0, 10, vehFace(Math.PI / 2), 0)!;
  const out = { x: 12, y: 0.1, z: 10 };
  assert.ok(parkedBy([car], 10.3, 10, 0.17, out), 'into its side');
  assert.ok(parkedBy([car], 10, 10 + car.len / 2, 0.17, out), 'its length lies along its heading');
  assert.ok(!parkedBy([car], 10 + car.len / 2, 10, 0.17, out), 'and its width across');
  assert.ok(!parkedBy([car], 10.3, 10, 0.17, { x: 10, y: 0.1, z: 10 }), 'already in it: out he walks');
  assert.ok(!parkedBy([car], 10.3, 10, 0.17, { x: 12, y: 6, z: 10 }), 'not from a deck over it');
  assert.ok(!parkedBy([{ ...car, parked: false }], 10.3, 10, 0.17, out), 'nor one going by');
});

test("another player's camouflaged car has its patches, over its own paint; the next one is plain", () => {
  const scene = new THREE.Scene();
  const at = [0, 0, 0, 0] as [number, number, number, number];
  const skins = () => scene.children.map((g) => (g.userData.theirs.car.parts.body.material as THREE.MeshToonMaterial));
  const away = parkedVehicle(scene, { k: 'car', id: 'offroad', p: 'olive', c: 'forest', at });
  parkedVehicle(scene, { k: 'car', id: 'offroad', p: 'black', at });
  const [camo, plain] = skins();
  assert.equal(camo.customProgramCacheKey(), 'car-camo');
  assert.notEqual(plain.customProgramCacheKey(), 'car-camo');
  assert.equal(`#${camo.color.getHexString()}`, paintHex('olive'));
  assert.equal(`#${plain.color.getHexString()}`, paintHex('black'));
  let gone = 0;
  camo.addEventListener('dispose', () => gone++);
  away();
  assert.equal(gone, 1);
  assert.equal(scene.children.length, 1);
});

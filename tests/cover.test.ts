// Parked cars as cover (cover.ts): a shot stops on one, over the bonnet it goes by, and the car behind the shooter
// never stops theirs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carBoxes, coverFrom, rayParked, type Left } from '../src/scripts/city3d/cover';
import { CARS } from '../src/scripts/city3d/carspec';
import { PLAYER_CARS } from '../src/scripts/city3d/vehicleids';
import { CHEST, EYE, clearShot } from '../src/scripts/city3d/pvp-sim';

/** Along +x at yaw 0, its middle at x, z */
const car = (id: string, x: number, z: number, yaw = 0): Left => ({ k: 'car', id, at: [x, 0, z, yaw] });
const Z = { x: 0, y: 0, z: 1 };

test('a shot at the chest stops on the side of every car, whichever way it points', () => {
  for (const id of PLAYER_CARS) {
    const { L, W } = CARS[id];
    assert.ok(Math.abs(rayParked({ x: 0, y: 0.35, z: 0 }, Z, 50, [car(id, 0, 10)]) - (10 - W / 2)) < 1e-6, `${id} side on`);
    assert.ok(Math.abs(rayParked({ x: 0, y: 0.35, z: 0 }, Z, 50, [car(id, 0, 10, Math.PI / 2)]) - (10 - L / 2)) < 1e-6, `${id} end on`);
    assert.equal(rayParked({ x: L, y: 0.35, z: 0 }, Z, 50, [car(id, 0, 10)]), 50, `${id} missed`);
  }
});

test('over the bonnet it goes by; through the cabin it does not', () => {
  const [body, cabin] = carBoxes('sedan');
  const y = (body[4] + cabin[4]) / 2;
  assert.ok(cabin[4] > body[4]);
  assert.equal(rayParked({ x: (cabin[3] + body[3]) / 2, y, z: 0 }, Z, 50, [car('sedan', 0, 10)]), 50);
  assert.ok(rayParked({ x: 0, y, z: 0 }, Z, 50, [car('sedan', 0, 10)]) < 10);
  assert.equal(rayParked({ x: 0, y: cabin[4] + 0.05, z: 0 }, Z, 50, [car('sedan', 0, 10)]), 50, 'over the roof');
});

test('the nearest of two, up to where the shot ends anyway; bikes, karts and a car it starts in do not count', () => {
  const two = [car('van', 0, 20), car('van', 0, 10)];
  assert.ok(rayParked({ x: 0, y: 0.35, z: 0 }, Z, 50, two) < 10);
  assert.equal(rayParked({ x: 0, y: 0.35, z: 0 }, Z, 5, two), 5);
  assert.equal(rayParked({ x: 0, y: 0.35, z: 0 }, Z, 50, [{ k: 'bike', id: 'scooter', at: [0, 0, 10, 0] }, { k: 'kart', id: 'zip', at: [0, 0, 12, 0] }]), 50);
  assert.equal(rayParked({ x: 0, y: 0.35, z: 10 }, Z, 50, [car('van', 0, 10)]), 50);
});

test('the car behind the shooter, between them and the camera, is not in the way; the one in front is', () => {
  const feet = { x: 0, y: 0, z: 0 };
  const cam = { x: 0, y: CHEST, z: -2.5 };
  assert.equal(coverFrom(feet, cam, Z, 40, [car('hatch', 0, -1.2)]), 40);
  const d = coverFrom(feet, cam, Z, 40, [car('hatch', 0, -1.2), car('hatch', 0, 6)]);
  assert.ok(Math.abs(d - (2.5 + 6 - carBoxes('hatch')[1][5])) < 1e-6, 'its cabin, at chest height');
  // (stopped short of him by a wall already: no further)
  assert.equal(coverFrom(feet, cam, Z, 1, [car('hatch', 0, 6)]), 1);
});

test('nobody behind a car is hit by a camera that looks over it, nor hits', () => {
  const list = [car('suv', 0, 5)];
  const ray = (f: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, m: number) => rayParked(f, d, m, list);
  const a = { x: 0, y: 0, z: 0 };
  const b = { x: 0, y: 0, z: 6.5 };
  const chest = (p: typeof a) => ({ x: p.x, y: p.y + CHEST, z: p.z });
  assert.ok(!clearShot(a, chest(b), ray));
  assert.ok(!clearShot(b, chest(a), ray));
  assert.ok(clearShot(a, chest({ x: 6, y: 0, z: 6.5 }), ray), 'out in the open again');
  assert.ok(EYE > carBoxes('hatch')[0][4], 'an eye sees over a bonnet');
});

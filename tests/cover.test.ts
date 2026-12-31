// Parked cars, bikes and karts as cover (cover.ts): a shot stops on one, over the bonnet it goes by, and the one
// behind the shooter never stops theirs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIKE_BOXES, carBoxes, clearOf, coverFrom, inCar, KART_BOXES, rayParked, type Left } from '../src/scripts/city3d/cover';
import { CARS } from '../src/scripts/city3d/carspec';
import { KART_SIZE } from '../src/scripts/city3d/mykart';
import { PLAYER_BIKES, PLAYER_CARS, PLAYER_KARTS } from '../src/scripts/city3d/vehicleids';
import { exposed } from '../src/scripts/city3d/grenade';
import { CHEST, EYE, clearShot, type Low, type V } from '../src/scripts/city3d/pvp-sim';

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

test('the nearest of two, up to where the shot ends anyway; a car it starts in does not count', () => {
  const two = [car('van', 0, 20), car('van', 0, 10)];
  assert.ok(rayParked({ x: 0, y: 0.35, z: 0 }, Z, 50, two) < 10);
  assert.equal(rayParked({ x: 0, y: 0.35, z: 0 }, Z, 5, two), 5);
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

test('something parked shelters whoever is behind it from a grenade, a car all of them crouched; not from one it was left on top of, nor out in the open', () => {
  /** As the server has it (room.ts `blast()`): the share of somebody the blast reaches */
  const reach = (at: V, feet: V, list: Left[], low: Low = 0) => {
    const cars = clearOf({ ...at, y: at.y + 0.12 }, list);
    return exposed(at, { ...feet, low }, (f, d, m) => rayParked(f, d, m, cars));
  };
  const feet = { x: 0, y: 0, z: 0 };
  for (const id of ['hatch', 'sedan', 'muscle', 'van', 'suv']) {
    const parked = [car(id, 0, 0.8)];
    const by = { x: 0, y: 0.06, z: 1.9 };
    assert.equal(reach(by, feet, []), 1, 'no car');
    assert.equal(reach(by, feet, parked), 0, `${id}: right on the other side`);
    assert.equal(reach({ ...by, z: 5 }, feet, parked, 1), 0, `${id}: further off, crouched`);
    assert.equal(reach({ x: 0, y: 0.06, z: 0.8 }, feet, parked), 1, `${id}: under it`);
    assert.equal(reach({ x: 0, y: 0.06, z: -2 }, feet, parked), 1, `${id}: on your side of it`);
    assert.equal(reach(by, { x: 4, y: 0, z: 1.9 }, parked), 1, `${id}: out in the open`);
  }
  // One car it's under and another between: the other still shelters
  assert.equal(reach({ x: 0, y: 0.06, z: 3 }, feet, [car('van', 0, 0.8), car('van', 0, 3)]), 0);
  // A bike or a kart shelters as much of them as it hides: a bike all of them crouched, a kart no more than their legs
  // and what's low behind its seat
  const by = { x: 0, y: 0.06, z: 1.9 };
  const at = (k: string, id: string, x = 0.2): Left[] => [{ k, id, at: [x, 0, 0.8, 0] }];
  const third = (n: number) => Math.round(n * 3);
  for (const id of ['streetbike', 'atv']) {
    assert.equal(reach(by, feet, at('bike', id)), 0, `${id}: right on the other side`);
    assert.equal(reach({ ...by, z: 4 }, feet, at('bike', id), 1), 0, `${id}: further off, crouched`);
    assert.equal(third(reach({ ...by, z: 4 }, feet, at('bike', id))), 1, `${id}: further off, standing: the head`);
  }
  for (const [k, ids] of [['bike', PLAYER_BIKES], ['kart', PLAYER_KARTS]] as const)
    for (const id of ids) {
      const less = third(reach(by, feet, at(k, id)));
      assert.ok(k === 'bike' ? less <= 1 : less === 1 || less === 2, `${id}: ${less} thirds of them`);
      assert.equal(reach({ x: 0, y: 0, z: 0.8 }, feet, at(k, id)), 1, `${id}: under it`);
      assert.equal(reach({ ...by, z: -2 }, feet, at(k, id)), 1, `${id}: on your side of it`);
      assert.equal(reach(by, { x: 4, y: 0, z: 1.9 }, at(k, id)), 1, `${id}: out in the open`);
    }
});

test('a shot stops on a parked bike or kart as it is drawn: not over it, not past its ends, nor where you can see through it', () => {
  const left = (k: string, id: string, yaw = 0): Left => ({ k, id, at: [0, 0, 10, yaw] });
  const far = (x: number, y: number, v: Left) => rayParked({ x, y, z: 0 }, Z, 50, [v]);
  for (const id of PLAYER_BIKES) {
    assert.ok(far(-0.35, 0.25, left('bike', id)) < 10, `${id}: its back end`);
    assert.ok(far(0, 0.3, left('bike', id, Math.PI / 2)) < 10, `${id}: end on`);
    assert.equal(far(0, 0.75, left('bike', id)), 50, `${id}: over it`);
    assert.equal(far(0.8, 0.3, left('bike', id)), 50, `${id}: past its end`);
  }
  assert.equal(far(0.03, 0.35, left('bike', 'scooter')), 50, "over the scooter's footboard");
  for (const id of PLAYER_KARTS) {
    assert.ok(far(0, 0.08, left('kart', id)) < 10, `${id}: its deck`);
    assert.equal(far(0, CHEST, left('kart', id)), 50, `${id}: over it, at the chest`);
    for (const b of KART_BOXES[id]) assert.ok(b[0] >= -KART_SIZE.L / 2 && b[3] <= KART_SIZE.L / 2 && Math.max(-b[2], b[5]) <= KART_SIZE.W / 2, `${id}: no bigger than it is`);
  }
  // Standing behind one your legs are safe, and your chest is not
  const feet = { x: 0, y: 0, z: 0 };
  const aim = (y: number) => coverFrom(feet, { x: -0.3, y, z: -2 }, Z, 40, [{ k: 'bike', id: 'streetbike', at: [0, 0, 5, 0] }]);
  assert.ok(aim(0.3) < 8);
  assert.equal(aim(CHEST), 40);
  // A grenade does not bounce off one
  assert.ok(!inCar({ k: 'bike', id: 'atv', at: [0, 0, 0, 0] }, { x: 0, y: 0.2, z: 0 }));
});

test("a bike's boxes are its drawn outline, from the side", async () => {
  const { bikeGeometry } = await import('../src/scripts/city3d/bikes');
  const STEP = 0.04;
  for (const id of PLAYER_BIKES) {
    const drawn = new Set<string>();
    const g = bikeGeometry(id);
    for (const geo of [g.paint, g.detail]) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i += 3)
        for (let a = 0; a <= 12; a++)
          for (let b = 0; b <= 12 - a; b++) {
            const at = (f: 'getX' | 'getY') => (p[f](i) * a + p[f](i + 1) * b + p[f](i + 2) * (12 - a - b)) / 12;
            drawn.add(`${Math.floor(at('getX') / STEP)},${Math.floor(at('getY') / STEP)}`);
          }
    }
    // (seen through where the drawing is, and solid where it isn't: neither by more than a step)
    const boxed = (x: number, y: number) => BIKE_BOXES[id].some((b) => (x + 0.5) * STEP > b[0] && (x + 0.5) * STEP < b[3] && (y + 0.5) * STEP > b[1] && (y + 0.5) * STEP < b[4]);
    const ink = (x: number, y: number) => drawn.has(`${x},${y}`);
    const near = (is: typeof ink, x: number, y: number) => [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => is(x + i, y + j)));
    let cells = 0;
    let off = 0;
    for (let x = -20; x < 20; x++)
      for (let y = 0; y < 20; y++) {
        if (ink(x, y) || boxed(x, y)) cells++;
        if ((ink(x, y) && !near(boxed, x, y)) || (boxed(x, y) && !near(ink, x, y))) off++;
      }
    assert.ok(off / cells < 0.05, `${id}: ${off} of ${cells} out`);
  }
});

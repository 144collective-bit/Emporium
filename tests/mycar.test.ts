// Your car (mycar.ts): eight models with handling numbers and cargo (five free
// starters and three the garage sells), fourteen paints, and cars from the browser
// (or a server, later) made safe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARGO, CAR_PAINTS, DEFAULT_CAR, DRIVE, PLAYER_CARS, STOCK_LOOK, cleanCar, paintHex } from '../src/scripts/city3d/mycar';
import { CAR_CATALOG, STARTER_CARS } from '../src/scripts/city3d/catalog';
import { CARS } from '../src/scripts/city3d/carspec';

test('twelve player cars, the bus left out, each with 0-1 handling, cargo and copy', () => {
  assert.deepEqual([...PLAYER_CARS], ['hatch', 'sedan', 'coupe', 'pickup', 'van', 'muscle', 'suv', 'super', 'classic', 'offroad', 'ev', 'exec']);
  for (const id of PLAYER_CARS) {
    const d = DRIVE[id];
    for (const k of ['speed', 'accel', 'grip'] as const) assert.ok(d[k] >= 0 && d[k] <= 1, `${id} ${k}`);
    assert.ok(d.kind && d.blurb);
    assert.ok(Number.isInteger(CARGO[id]) && CARGO[id] > 0, `${id} cargo`);
  }
});

test('the five starters are free and come first; the three for sale cost Dorras and need a level', () => {
  assert.deepEqual(STARTER_CARS, ['hatch', 'sedan', 'coupe', 'pickup', 'van']);
  for (const id of ['muscle', 'suv', 'super', 'classic', 'offroad', 'ev', 'exec'] as const) {
    assert.ok(CAR_CATALOG[id].price > 0 && CAR_CATALOG[id].level > 1, id);
    assert.ok(CAR_CATALOG[id].pitch);
  }
  // Dearer cars are faster, so there's something to save for
  assert.ok(DRIVE.super.speed > DRIVE.muscle.speed && CAR_CATALOG.super.price > CAR_CATALOG.muscle.price);
});

test('the three more (vehicle plan Phase 6): the names, prices and levels the plan settled, and only the Glow Pod electric', () => {
  assert.deepEqual(
    (['classic', 'offroad', 'ev'] as const).map((id) => [CARS[id].name, CAR_CATALOG[id].price, CAR_CATALOG[id].level]),
    [
      ['Boulevardier', 22000, 5],
      ['Mud Buster', 30000, 7],
      ['Glow Pod', 40000, 8],
    ]
  );
  // (and the Midnight Exec, the owner's numbers: docs/car-models-plan.md Phase 4)
  assert.deepEqual([CARS.exec.name, CAR_CATALOG.exec.price, CAR_CATALOG.exec.level, CARGO.exec], ['Midnight Exec', 48000, 9, 28]);
  assert.deepEqual(
    PLAYER_CARS.filter((id) => DRIVE[id].electric),
    ['ev']
  );
  // Instant pick-up: the quickest off the line but for the supercar
  assert.ok(DRIVE.ev.accel >= Math.max(...PLAYER_CARS.filter((id) => id !== 'super' && id !== 'ev').map((id) => DRIVE[id].accel)));
  // Every model a name of its own
  assert.equal(new Set(PLAYER_CARS.map((id) => CARS[id].name)).size, PLAYER_CARS.length);
});

test('fourteen paints, each its own id and colour', () => {
  assert.equal(CAR_PAINTS.length, 14);
  assert.equal(new Set(CAR_PAINTS.map((p) => p.id)).size, 14);
  assert.equal(new Set(CAR_PAINTS.map((p) => p.hex)).size, 14);
  for (const p of CAR_PAINTS) assert.match(p.hex, /^#[0-9a-f]{6}$/);
  assert.equal(paintHex('red'), '#e23b3b');
});

test('cleanCar keeps good cars and falls back for anything else', () => {
  const look = STOCK_LOOK;
  assert.deepEqual(cleanCar({ model: 'coupe', paint: 'pink' }), { model: 'coupe', paint: 'pink', look });
  assert.deepEqual(cleanCar({ model: 'bus', paint: 'pink' }), { model: DEFAULT_CAR.model, paint: 'pink', look });
  assert.deepEqual(cleanCar({ model: 'van', paint: '#ff0000' }), { model: 'van', paint: DEFAULT_CAR.paint, look });
  for (const junk of [null, undefined, 'hatch', 7, [], { model: { x: 1 } }]) assert.deepEqual(cleanCar(junk), DEFAULT_CAR);
  // Only the three fields come back (the look: tests/carlook.test.ts)
  assert.deepEqual(Object.keys(cleanCar({ model: 'van', paint: 'red', price: 5 })).sort(), ['look', 'model', 'paint']);
});

test("every car model has an engine voice (the polish pass's sound phase): the hatch small, the muscle car and the classic a V8, the Glow Pod a whine", async () => {
  const { VOICE } = await import('../src/scripts/city3d/mycar');
  const { VOICES } = await import('../src/scripts/city3d/vehicleids');
  for (const id of Object.keys(CARS) as (keyof typeof CARS)[]) assert.ok(VOICES.includes(VOICE[id]), `${id}: ${VOICE[id]}`);
  for (const id of PLAYER_CARS) assert.ok(VOICE[id], id);
  assert.equal(VOICE.hatch, 'small');
  assert.equal(VOICE.muscle, 'v8');
  assert.equal(VOICE.classic, 'v8');
  assert.equal(VOICE.super, 'race');
  assert.equal(VOICE.ev, 'whine');
  // Only the electric car whines
  assert.deepEqual(
    PLAYER_CARS.filter((id) => VOICE[id] === 'whine'),
    PLAYER_CARS.filter((id) => DRIVE[id].electric)
  );
});

// Driving in a map city (mapdrive.ts, docs/meridian-plan.md Phase 3): Sector 7's own car rules (carstep.ts) on a
// city with levels: what the car stands on, falling off a sky road and landing, ramps without a jolt, a jump over a
// crest, a tunnel's walls, piers only at their own height, the water putting you back; on small maps and on Port
// Meridian's own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK_Y, SUNK_Y, cleanMap, type CityMap } from '../src/scripts/city3d/citymap';
import { pointAt, roadsOf, type Roads } from '../src/scripts/city3d/maproads';
import { GRAVITY, SHRIKE, STEP_UP, carYaw, newMapCar, pitchOf, shrikeTune, stepMapCar, supportAt, type MapWorld, type Solid } from '../src/scripts/city3d/mapdrive';
import { stepCar, stepCarIn, newCar, tune } from '../src/scripts/city3d/drive-sim';
import { portMeridian } from '../src/scripts/city3d/maps/port-meridian';

const DT = 1 / 60;
const t = shrikeTune();
const worldOf = (map: CityMap, solids: Solid[] = []): MapWorld & { roads: Roads } => ({ roads: roadsOf(map), solids, bounds: [-map.size[0] / 2, -map.size[1] / 2, map.size[0] / 2, map.size[1] / 2] });
const gas = { throttle: 1, steer: 0, handbrake: false };
const coast = { throttle: 0, steer: 0, handbrake: false };

test('the shared step is Sector 7\'s own: the same car, the same inputs, the same place', () => {
  const tn = tune({ speed: 0.7, accel: 0.6, grip: 0.65 }, { L: 2.4, W: 1, wheelbase: 1.6 });
  const a = newCar(300, 300, 0.4);
  const b = newCar(300, 300, 0.4);
  const far: [number, number, number, number, number] = [-9000, -9000, 9000, 9000, 0];
  for (let i = 0; i < 240; i++) {
    const inp = { throttle: 1, steer: Math.sin(i / 30), handbrake: i > 200 };
    // (up on the highway: Sector 7 adds none of its own walls)
    stepCar(a, inp, tn, DT, { boxes: [], soft: [], up: true }, far);
    stepCarIn(b, inp, tn, DT, [], [], far);
  }
  assert.deepEqual(a, b);
});

test('on the flat: it drives, and stays on the ground', () => {
  const w = worldOf(cleanMap({ id: 'flat', size: [400, 400], streets: [{ pts: [[-150, 0], [150, 0]] }] })!);
  const car = newMapCar(-100, 0, 0, 0);
  for (let i = 0; i < 300; i++) {
    const ev = stepMapCar(car, gas, t, DT, w);
    assert.ok(!ev.launched && !ev.splash);
  }
  assert.ok(car.x > -60, 'it went forward');
  assert.equal(car.y, 0);
  assert.ok(!car.air);
  assert.ok(car.on.length > 0, 'it knows the street under it');
});

test('off the side of a sky road: it falls to the ground below and lands', () => {
  const w = worldOf(cleanMap({ id: 'deck', size: [400, 400], streets: [{ level: 1, pts: [[-150, 0], [150, 0]] }] })!);
  // Across the deck, heading for its edge
  const car = newMapCar(0, DECK_Y, 0, Math.PI / 2);
  assert.equal(supportAt(w.roads, 0, 0, DECK_Y)!.y, DECK_Y);
  let launched = false;
  let landed = 0;
  for (let i = 0; i < 360 && !landed; i++) {
    const ev = stepMapCar(car, gas, t, DT, w);
    launched ||= ev.launched;
    landed = ev.landed;
    // (a kerb over the deck at most: its pavement)
    assert.ok(car.y >= 0 && car.y <= DECK_Y + 0.2);
  }
  assert.ok(launched, 'it left the deck');
  assert.ok(landed > 0, 'it came down');
  assert.equal(car.y, 0);
  assert.ok(Math.abs(landed - Math.sqrt(2 * GRAVITY * DECK_Y)) < 2, 'at the speed a fall from the deck gives');
  // Under the deck now: the deck overhead isn't what it stands on
  assert.equal(supportAt(w.roads, 0, 0, 0)!.y, 0);
});

test('a ramp: down from the deck without a jolt, never off the ground', () => {
  const w = worldOf(cleanMap({ id: 'ramp', size: [400, 400], streets: [{ level: 1, to: 0, pts: [[-100, 0], [100, 0]] }, { pts: [[100, -50], [100, 50]] }] })!);
  const car = newMapCar(-90, DECK_Y, 0, 0);
  let last = car.y;
  for (let i = 0; i < 1200 && car.x < 98; i++) {
    const ev = stepMapCar(car, { ...gas, throttle: 0.5 }, t, DT, w);
    assert.ok(!ev.launched, `on the ground at ${car.x.toFixed(1)}`);
    assert.ok(Math.abs(car.y - last) < 0.2);
    last = car.y;
  }
  assert.ok(car.x >= 98);
  assert.ok(car.y < 0.2, 'at the foot');
});

test('a jump: up a channel\'s bank at speed and it leaves the ground', () => {
  const w = worldOf(cleanMap({ id: 'bank', size: [400, 400], streets: [{ kind: 'channel', pts: [[0, -150], [0, 150]] }] })!);
  assert.equal(w.roads.ground(0, 0), -SUNK_Y);
  const car = newMapCar(-6, -SUNK_Y, 0, 0);
  car.speed = car.vx = 15;
  let launched = false;
  let top = -Infinity;
  for (let i = 0; i < 200; i++) {
    const ev = stepMapCar(car, gas, t, DT, w);
    launched = launched || ev.launched;
    top = Math.max(top, car.y);
  }
  assert.ok(launched, 'it left the bank');
  assert.ok(top > 0.4, `it cleared the ground (${top.toFixed(2)})`);
  assert.ok(!car.air && car.y === 0, 'and came down on it');
  // Slowly, it just climbs out
  const slow = newMapCar(-6, -SUNK_Y, 0, 0);
  let flew = false;
  for (let i = 0; i < 900; i++) {
    const ev = stepMapCar(slow, { ...gas, throttle: slow.speed > 2.5 ? 0 : 1 }, t, DT, w);
    flew = flew || ev.launched;
  }
  assert.ok(!flew && slow.y === 0);
});

test('a tunnel: the land overhead is not its floor, and its walls hold', () => {
  const w = worldOf(cleanMap({ id: 'tunnel', size: [400, 400], streets: [{ level: -1, pts: [[-150, 0], [150, 0]] }] })!);
  assert.equal(supportAt(w.roads, 0, 0, -SUNK_Y)!.y, -SUNK_Y);
  assert.equal(supportAt(w.roads, 0, 0, 0)!.y, 0, 'on the land over it, the land');
  assert.equal(supportAt(w.roads, 0, 9, -SUNK_Y), null, 'beside it underground there is nothing to stand on');
  // Across the tunnel into its wall
  const car = newMapCar(0, -SUNK_Y, 0, Math.PI / 2);
  let hit = 0;
  for (let i = 0; i < 240; i++) hit = Math.max(hit, stepMapCar(car, gas, t, DT, w).hit);
  assert.ok(hit > 0);
  assert.ok(Math.abs(car.z) < 4, 'still in the tunnel');
  assert.ok(Math.abs(car.y + SUNK_Y) < 0.2, 'on its road or its pavement');
});

test('a pier stops a car on the ground, not one on the deck over it', () => {
  const map = cleanMap({ id: 'pier', size: [400, 400], streets: [{ level: 1, pts: [[-150, 0], [150, 0]] }] })!;
  const pier: Solid = [29.5, -0.5, 30.5, 0.5, 0, DECK_Y - 0.5];
  const w = worldOf(map, [pier]);
  const low = newMapCar(0, 0, 0, 0);
  const high = newMapCar(0, DECK_Y, 0, 0);
  for (let i = 0; i < 420; i++) {
    stepMapCar(low, gas, t, DT, w);
    stepMapCar(high, gas, t, DT, w);
  }
  assert.ok(low.x < 30 || Math.abs(low.z) > 0.5, 'the one below is stopped or sent round');
  assert.ok(high.x > 40 && Math.abs(high.z) < 0.01 && high.y === DECK_Y, 'the one above drives on');
});

test('the water puts you back on the last road, stopped', () => {
  const w = worldOf(cleanMap({ id: 'wet', size: [400, 400], streets: [{ pts: [[-150, 0], [-20, 0]] }], water: [{ kind: 'lake', poly: [[0, -60], [80, -60], [80, 60], [0, 60]] }] })!);
  const car = newMapCar(-60, 0, 0, 0);
  let splash = false;
  for (let i = 0; i < 900 && !splash; i++) splash = stepMapCar(car, gas, t, DT, w).splash;
  assert.ok(splash);
  assert.ok(car.x < -15 && car.speed === 0, 'back on the street');
  assert.ok(!w.roads.wet(car.x, car.z));
});

test('Port Meridian: every road holds a car along its whole length, at its own height', () => {
  const map = portMeridian();
  const w = worldOf(map);
  for (const l of w.roads.lines) {
    // (the railway's track is nothing to drive on)
    if (l.street.kind === 'rail') continue;
    let prev: number | null = null;
    for (let d = 0; d <= l.length; d += 2) {
      const p = pointAt(l, d);
      const y = w.roads.land(p.p[0], p.p[1]) + p.rise;
      const sup = supportAt(w.roads, p.p[0], p.p[1], y);
      assert.ok(sup, `${l.street.id} at ${d}: something to stand on`);
      // (where two roads meet, the higher of the two within a kerb is stood on)
      assert.ok(Math.abs(sup.y - y) <= STEP_UP + 0.01, `${l.street.id} at ${d}: ${sup.y.toFixed(2)} for ${y.toFixed(2)}`);
      if (prev !== null) assert.ok(Math.abs(y - prev) < 0.9, `${l.street.id} at ${d}: no step in the road`);
      prev = y;
    }
  }
  // The spawn: on the land in Arrivals, facing north
  const car = newMapCar(map.spawn.at[0], w.roads.ground(...map.spawn.at), map.spawn.at[1], carYaw(map.spawn.yaw));
  for (let i = 0; i < 120; i++) stepMapCar(car, gas, t, DT, w);
  assert.ok(car.z < map.spawn.at[1] - 3 && Math.abs(car.x - map.spawn.at[0]) < 1, 'gas takes it north');
});

test('Port Meridian: off the ring over the harbour, into the water, and back on the ring', () => {
  const map = portMeridian();
  const w = worldOf(map);
  // On the ring's deck over the harbour's mouth, pointing out to sea
  const car = newMapCar(283, w.roads.land(283, 0) + DECK_Y, 0, 0);
  for (let i = 0; i < 20; i++) stepMapCar(car, coast, t, DT, w);
  assert.equal(car.on, 'ring-east');
  let splash = false;
  for (let i = 0; i < 900 && !splash; i++) splash = stepMapCar(car, gas, t, DT, w).splash;
  assert.ok(splash, 'it went in');
  assert.ok(Math.abs(car.y - DECK_Y) < 0.5 && Math.abs(car.x - 283) < 8, 'and is back up on the ring');
});

test('the car: a sports car\'s size, a made-up name, a tilt that follows its climb', () => {
  assert.ok(SHRIKE.L > 2 && SHRIKE.L < 3 && SHRIKE.W < 1.7, 'inside a lane');
  assert.equal(SHRIKE.name, 'Shrike');
  assert.ok(t.top > 12 && t.rwd);
  assert.ok(pitchOf({ vy: 3, speed: 10 }) > 0);
  assert.ok(pitchOf({ vy: -3, speed: 10 }) < 0);
  assert.equal(pitchOf({ vy: 0, speed: 10 }), 0);
  // A map's yaw of pi faces north (-z): the car's nose points -z
  const yaw = carYaw(Math.PI);
  assert.ok(Math.abs(Math.cos(yaw)) < 1e-9 && Math.abs(-Math.sin(yaw) + 1) < 1e-9);
});

test('a kerb is a jolt, never a jump: over a pavement and off it at any speed, at any angle, the car stays down', () => {
  const w = worldOf(cleanMap({ id: 'kerb', size: [600, 600], streets: [{ kind: 'avenue', pts: [[-250, 0], [250, 0]] }] })!);
  for (const top of [9, 16, 30])
    for (const angle of [0.08, 0.3, 0.8, 1.4]) {
      const fast = { ...t, top, accel: 30 };
      // Along the avenue, then steered off across its pavement onto the open ground, and back on again
      const car = newMapCar(-200, 0, 0, 0);
      let mounted = false;
      for (let i = 0; i < 60 * 18; i++) {
        const want = i < 90 ? 0 : i < 600 ? -angle : angle;
        const turn = Math.atan2(Math.sin(want - car.yaw), Math.cos(want - car.yaw));
        const ev = stepMapCar(car, { throttle: 1, steer: Math.max(-1, Math.min(1, -turn * 3)), handbrake: false }, fast, DT, w);
        mounted ||= !!car.kerb;
        assert.ok(!ev.launched && !car.air, `at ${top} tiles/s, ${angle} off the road's line: in the air at ${car.x.toFixed(0)}, ${car.z.toFixed(1)}`);
      }
      assert.ok(mounted, `it went over the pavement (at ${top}, ${angle})`);
    }
});

test('on a road the car stays on the road: flat out up a ramp and over its top, it never leaves the ground', () => {
  const w = worldOf(cleanMap({ id: 'crest', size: [800, 800], streets: [{ level: 0, to: 1, pts: [[-300, 0], [-100, 0]] }, { level: 1, pts: [[-100, 0], [300, 0]] }, { pts: [[-300, -60], [-300, 60]] }] })!);
  for (const top of [16, 28, 40]) {
    const fast = { ...t, top, accel: 40 };
    const car = newMapCar(-290, 0, 0, 0);
    let fastest = 0;
    for (let i = 0; i < 60 * 60 && car.x < 250; i++) {
      const ev = stepMapCar(car, gas, fast, DT, w);
      fastest = Math.max(fastest, car.speed);
      assert.ok(!ev.launched && !car.air, `at ${car.speed.toFixed(0)} tiles/s it left the road at ${car.x.toFixed(0)}`);
    }
    assert.ok(car.x >= 250 && fastest > top * 0.6, `it got up there at speed (${fastest.toFixed(0)} of ${top}, to ${car.x.toFixed(0)})`);
    assert.ok(Math.abs(car.y - DECK_Y) < 0.05, 'and it is on the deck');
  }
});

// The cars of a map city (mapcars.ts, docs/meridian-plan.md "The cars"): Sector 7's own models and the Shrike, each
// with its own handling at the map cities' faster pace; every one of them holds Port Meridian's big roads flat out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STREET_WIDTH } from '../src/scripts/city3d/citymap';
import { DECK, isLoop, nearestAlong, pointAt, roadsOf, type RoadLine } from '../src/scripts/city3d/maproads';
import { newMapCar, shrikeTune, stepMapCar, type MapWorld, type Solid } from '../src/scripts/city3d/mapdrive';
import { DEFAULT_MAP_CAR, MAP_CARS, MAP_VIEWS, PACE, cleanMapCar, leanOf, mapCar, mapTune, nextMapView } from '../src/scripts/city3d/mapcars';
import { DRIVE, FEEL, PLAYER_CARS } from '../src/scripts/city3d/mycar';
import { tune } from '../src/scripts/city3d/carstep';
import { CARS } from '../src/scripts/city3d/carspec';
import { portMeridian } from '../src/scripts/city3d/maps/port-meridian';

test('the cars on offer: the Shrike and every one of Sector 7\'s, each named, none twice', () => {
  assert.equal(MAP_CARS[0], 'shrike');
  assert.deepEqual(MAP_CARS.slice(1), [...PLAYER_CARS]);
  assert.equal(new Set(MAP_CARS).size, MAP_CARS.length);
  for (const id of MAP_CARS) {
    const c = mapCar(id);
    assert.ok(c.name && c.kind, id);
    for (const v of [c.speed, c.accel, c.grip]) assert.ok(v > 0 && v <= 1);
    assert.ok(c.L > 1.5 && c.W > 0.7 && c.r > 0.1);
    assert.match(c.paint, /^#[0-9a-f]{6}$/);
    if (id !== 'shrike') assert.equal(c.name, CARS[id].name, 'Sector 7\'s own name for it');
  }
  assert.equal(mapCar('ev').electric, true);
  assert.equal(cleanMapCar('super'), 'super');
  assert.equal(cleanMapCar('bus'), DEFAULT_MAP_CAR, 'the bus is the city\'s, not yours');
  assert.equal(cleanMapCar(undefined), DEFAULT_MAP_CAR);
});

test('faster than on Sector 7\'s streets, and nothing else changed: each model keeps its own feel', () => {
  assert.ok(PACE.top > 1.5 && PACE.accel > 1.2);
  for (const id of PLAYER_CARS) {
    const own = tune(DRIVE[id], { L: CARS[id].L, W: CARS[id].W, wheelbase: CARS[id].axles[1] - CARS[id].axles[0] }, FEEL[id]);
    const t = mapTune(id);
    assert.ok(Math.abs(t.top - own.top * PACE.top) < 1e-9);
    assert.ok(Math.abs(t.accel - own.accel * PACE.accel) < 1e-9);
    assert.deepEqual({ ...t, top: 0, accel: 0, brake: 0 }, { ...own, top: 0, accel: 0, brake: 0 }, `${id} handles as it does in Sector 7`);
  }
  assert.ok(mapTune('super').top > mapTune('van').top * 1.3, 'the supercar is far the faster');
  assert.ok(mapTune('shrike').top > shrikeTune().top * 1.5);
  // (never so fast a sixtieth of a second's step skips a lane)
  assert.ok(mapTune('super').top / 120 < 0.5, 'the stage steps it a hundred and twenty times a second');
});

test('the cameras step near, far, the driver\'s eye, and round again; the body leans a little, never far', () => {
  assert.deepEqual([...MAP_VIEWS], ['near', 'far', 'first']);
  assert.equal(nextMapView('near'), 'far');
  assert.equal(nextMapView('first'), 'near');
  assert.deepEqual(leanOf({ speed: 0, yawRate: 0 }, 0), { roll: 0, pitch: -0 });
  const hard = leanOf({ speed: 30, yawRate: 3 }, -40);
  assert.ok(hard.roll > 0 && hard.roll <= 0.07 && hard.pitch > 0 && hard.pitch <= 0.035);
  assert.ok(leanOf({ speed: 30, yawRate: -3 }, 40).roll < 0);
});

const map = portMeridian();
const roads = roadsOf(map);
const solids: Solid[] = roads.piers.map((p): Solid => [p.x - DECK.pier / 2, p.z - DECK.pier / 2, p.x + DECK.pier / 2, p.z + DECK.pier / 2, p.foot, p.top]);
const world: MapWorld = { roads, solids, bounds: [-450, -450, 450, 450] };

/** Flat out down a road in the right-hand lane; what went wrong, or '' */
function flatOut(l: RoadLine, id: (typeof MAP_CARS)[number], way: 1 | -1): string {
  const t = mapTune(id);
  const lane = STREET_WIDTH[l.street.kind] / 4;
  const d0 = way > 0 ? 3 : l.length - 3;
  const s = pointAt(l, d0);
  const go = [s.dir[0] * way, s.dir[1] * way];
  const [x, z] = [s.p[0] - go[1] * lane, s.p[1] + go[0] * lane];
  const car = newMapCar(x, roads.land(x, z) + s.rise, z, Math.atan2(-go[1], go[0]));
  let d = d0;
  let fastest = 0;
  for (let i = 0; i < 120 * 240; i++) {
    const n = nearestAlong(l, car.x, car.z);
    if (Math.abs(n.d - d) < 14) d = n.d;
    if (way > 0 ? d > l.length - 6 : d < 6) return fastest > t.top * 0.8 ? '' : `${id} never got up to speed on ${l.street.id} (${fastest.toFixed(1)} of ${t.top.toFixed(1)})`;
    const aim = pointAt(l, Math.min(l.length, Math.max(0, d + way * (5 + car.speed * 0.3))));
    const ag = [aim.dir[0] * way, aim.dir[1] * way];
    let turn = Math.atan2(-(aim.p[1] + ag[0] * lane - car.z), aim.p[0] - ag[1] * lane - car.x) - car.yaw;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    // (flat out, easing off as a driver would where the road bends hard ahead: a loose-tailed car taken flat through
    // the sky road's tightest bend slides off it, as it should)
    const ev = stepMapCar(car, { throttle: Math.abs(turn) > 0.12 ? (car.speed > t.top * 0.55 ? -0.6 : 0.3) : 1, steer: Math.max(-1, Math.min(1, -turn * 2.5)), handbrake: false }, t, 1 / 120, world);
    fastest = Math.max(fastest, car.speed);
    const where = `${id} on ${l.street.id} (${way > 0 ? 'forward' : 'back'}) ${d.toFixed(0)} of ${l.length.toFixed(0)} along at ${car.speed.toFixed(0)} tiles/s`;
    if (ev.launched) return `left the ground: ${where}`;
    if (ev.hit > 0.5) return `hit something: ${where}`;
    if (ev.splash) return `in the water: ${where}`;
    if (n.off > STREET_WIDTH[l.street.kind] / 2 + 0.4 && Math.abs(n.d - d) < 14) return `ran off: ${where}`;
  }
  return `${id} never reached the end of ${l.street.id}`;
}

test('at speed: every car holds the motorway and the sky road, flat out on the straights and easing off for the bends', () => {
  const bad: string[] = [];
  const big = roads.lines.filter((l) => l.street.kind === 'motorway' && !isLoop(l) && l.street.to === undefined);
  assert.ok(big.length >= 3);
  for (const id of MAP_CARS) for (const l of big) for (const way of [1, -1] as const) {
    const why = flatOut(l, id, way);
    if (why) bad.push(why);
  }
  assert.deepEqual(bad, []);
});

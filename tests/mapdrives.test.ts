// Port Meridian driven (docs/meridian-plan.md, "The roads driven"): a car is driven down every road of the city
// both ways, by the real driving rules (mapdrive.ts), steering for its own lane. It must never leave the ground,
// hit anything, end in the water or run off the carriageway: so no junction has a kerb across it, no ramp has a lip
// or a kink, no pier stands in a lane. The big roads are driven again, fast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STREET_WIDTH, type StreetKind } from '../src/scripts/city3d/citymap';
import { DECK, isLoop, nearestAlong, pointAt, roadsOf, type RoadLine } from '../src/scripts/city3d/maproads';
import { blockGrid, newMapCar, shrikeTune, stepMapCar, type MapWorld, type Solid } from '../src/scripts/city3d/mapdrive';
import { buildingBlocks, cityOf } from '../src/scripts/city3d/mapbuildings';
import { monoBlocks } from '../src/scripts/city3d/mapmono';
import { placeSolids } from '../src/scripts/city3d/maplandmarks';
import { portMeridian } from '../src/scripts/city3d/maps/port-meridian';

const map = portMeridian();
const roads = roadsOf(map);
const solids: Solid[] = [...roads.piers.map((p): Solid => [p.x - DECK.pier / 2, p.z - DECK.pier / 2, p.x + DECK.pier / 2, p.z + DECK.pier / 2, p.foot, p.top]), ...map.places.filter((p) => p.kind === 'landmark').flatMap((p) => placeSolids(p.id, p.at))];
// (with the city built: its buildings, its bridges over the streets, the monorail's pylons and cores, all solid)
const built = cityOf(map, roads);
const world: MapWorld = { roads, solids, bounds: [-map.size[0] / 2, -map.size[1] / 2, map.size[0] / 2, map.size[1] / 2], blocks: blockGrid([...buildingBlocks(built.city), ...monoBlocks(built.mono, roads)]) };
const t = shrikeTune();
const DT = 1 / 60;
/** How far right of a road's middle its driving lane is (drive on the right; a lane or a slip road is driven down its middle) */
const laneOf = (k: StreetKind) => (k === 'motorway' || k === 'avenue' ? STREET_WIDTH[k] / 4 : k === 'street' ? 1 : 0);

/** Drives a road end to end at `speed`, steering for a point ahead in its lane. What went wrong, or '' */
function drive(l: RoadLine, way: 1 | -1, speed: number): string {
  const k = l.street.kind;
  const lane = laneOf(k);
  const d0 = way > 0 ? 3 : l.length - 3;
  const s = pointAt(l, d0);
  const go = [s.dir[0] * way, s.dir[1] * way];
  const [x, z] = [s.p[0] - go[1] * lane, s.p[1] + go[0] * lane];
  const car = newMapCar(x, roads.land(x, z) + s.rise, z, Math.atan2(-go[1], go[0]));
  let d = d0;
  for (let i = 0; i < 60 * 300; i++) {
    const n = nearestAlong(l, car.x, car.z);
    // (it only ever goes on along the line: where a road comes back near itself, the nearest point isn't the next)
    if (Math.abs(n.d - d) < 12) d = n.d;
    if (way > 0 ? d > l.length - 5 : d < 5) return '';
    const aim = pointAt(l, Math.min(l.length, Math.max(0, d + way * (5 + speed * 0.25))));
    const ag = [aim.dir[0] * way, aim.dir[1] * way];
    let turn = Math.atan2(-(aim.p[1] + ag[0] * lane - car.z), aim.p[0] - ag[1] * lane - car.x) - car.yaw;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const ev = stepMapCar(car, { throttle: car.speed < speed ? 0.7 : 0, steer: Math.max(-1, Math.min(1, -turn * 2.5)), handbrake: false }, t, DT, world);
    const where = `${l.street.id} (${way > 0 ? 'forward' : 'back'}, ${speed} tiles/s) ${d.toFixed(0)} of ${l.length.toFixed(0)} along, at ${car.x.toFixed(0)}, ${car.z.toFixed(0)}`;
    if (ev.launched) return `left the ground on ${where}`;
    if (ev.hit > 0.5) return `hit something on ${where}`;
    if (ev.splash) return `went into the water on ${where}`;
    if (n.off > STREET_WIDTH[k] / 2 + 0.3 && Math.abs(n.d - d) < 12) return `ran off ${where}`;
  }
  return `never reached the end of ${l.street.id}`;
}

test('every road, both ways, at a steady speed: never off the ground, nothing hit, never off the road', () => {
  const bad: string[] = [];
  let driven = 0;
  for (const l of roads.lines) {
    if (l.street.kind === 'rail' || l.street.kind === 'path') continue;
    for (const way of [1, -1] as const) {
      // (a roundabout is one way)
      if (isLoop(l) && way < 0) continue;
      const why = drive(l, way, 9);
      driven++;
      if (why) bad.push(why);
    }
  }
  assert.ok(driven > 400, `${driven} drives`);
  assert.deepEqual(bad, []);
});

test('the big roads, fast: the motorway, the sky road, the avenues and the channel hold a car at speed', () => {
  const bad: string[] = [];
  for (const l of roads.lines) {
    const k = l.street.kind;
    if (isLoop(l) || l.street.to !== undefined || !['motorway', 'avenue', 'channel'].includes(k)) continue;
    for (const way of [1, -1] as const) {
      const why = drive(l, way, k === 'avenue' ? 15 : 22);
      if (why) bad.push(why);
    }
  }
  assert.deepEqual(bad, []);
});

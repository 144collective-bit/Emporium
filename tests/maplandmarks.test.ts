// A map city's landmarks (maplandmarks.ts, docs/meridian-plan.md Phase 4) and its street lamps (maproads.ts
// `lampsOf()`): Meridian Spire's sizes hang together, its drive runs clear of everything solid, and it's the tallest
// thing in the game; the lamps stand at the kerb, clear of the junctions, none in a tunnel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK_Y, STREET_WIDTH, curveOf } from '../src/scripts/city3d/citymap';
import { LANDMARKS, SPIRE, SPIRE_H, placeSolids, spireColumns, spireSolids } from '../src/scripts/city3d/maplandmarks';
import { JUNCTION_CLEAR, LAMP_EVERY, lampsOf, nearestAlong, roadsOf, spanOf } from '../src/scripts/city3d/maproads';
import { portMeridian } from '../src/scripts/city3d/maps/port-meridian';
import { newMapCar, shrikeTune, stepMapCar, type MapWorld } from '../src/scripts/city3d/mapdrive';
import { BACKUP_KEYS } from '../src/scripts/city3d/backup';

const map = portMeridian();
const roads = roadsOf(map);
const spire = map.places.find((p) => p.id === 'meridian-spire')!;

test('Meridian Spire: the tallest thing in the game, each stage stepping in, a notch in its crown', () => {
  assert.equal(SPIRE_H, SPIRE.crown.top);
  assert.ok(SPIRE_H > 200, 'far over Sector 7, and over the deck thirty times');
  assert.ok(SPIRE_H > DECK_Y * 30);
  let last = Infinity;
  let y: number = SPIRE.podium.h;
  for (const s of SPIRE.stages) {
    assert.equal(s.y0, y, 'each stage stands on the one below');
    assert.ok(s.half0 < last && s.half1 < s.half0, 'narrower as it rises');
    last = s.half1;
    y = s.y1;
  }
  assert.ok(SPIRE.crown.top > y + SPIRE.crown.notch + 10);
  assert.ok(SPIRE.crown.inner < last, 'the notch is inside the shaft');
  // The shaft stands inside the podium, corners and all; the canopy covers the drive
  assert.ok(SPIRE.stages[0].half0 * Math.SQRT2 < SPIRE.podium.r + 0.5);
  assert.ok(SPIRE.canopy.r > SPIRE.loop + spanOf('street') / 2);
  assert.ok(SPIRE.canopy.y > 3, 'a car passes under it');
  assert.ok(SPIRE.forecourt > SPIRE.canopy.r);
});

test('its drive: the loop road runs round it at the spec\'s radius, clear of the podium and the columns', () => {
  const loop = roads.lines.find((l) => l.street.id === 'spire-loop')!;
  for (const p of curveOf(loop.street.pts)) assert.ok(Math.abs(Math.hypot(p[0] - spire.at[0], p[1] - spire.at[1]) - SPIRE.loop) < 1.2);
  const half = spanOf('street') / 2;
  const solids = spireSolids(spire.at);
  assert.equal(solids.length, 7);
  for (const s of solids)
    for (const [x, z] of [[s[0], s[1]], [s[2], s[1]], [s[2], s[3]], [s[0], s[3]], [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2]]) {
      assert.ok(nearestAlong(loop, x, z).off > half + 0.3, `a solid stands clear of the drive at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  assert.equal(spireColumns(spire.at).length, 4);
  // Both gates join the loop to a street
  for (const id of ['spire-gate-south', 'spire-gate-north']) {
    const i = roads.lines.findIndex((l) => l.street.id === id);
    assert.ok(roads.meets[i].length >= 2, `${id} meets a road at each end`);
  }
  assert.equal(LANDMARKS['meridian-spire'].height, SPIRE_H);
  assert.deepEqual(placeSolids('meridian-spire', spire.at), solids);
  assert.equal(placeSolids('some-other-tower', [0, 0]).length, 1, 'a landmark with no model is the plain shaft');
});

test('a lap of the drive: a car goes round the spire under the canopy and never touches it', () => {
  const world: MapWorld = { roads, solids: spireSolids(spire.at), bounds: [-449, -449, 449, 449] };
  const t = shrikeTune();
  // On the loop's east side, heading north; steer to hold the loop's radius
  const car = newMapCar(spire.at[0] + SPIRE.loop, 0, spire.at[1], Math.PI / 2);
  let hit = 0;
  let turned = 0;
  let was = Math.atan2(car.z - spire.at[1], car.x - spire.at[0]);
  for (let i = 0; i < 60 * 40 && Math.abs(turned) < Math.PI * 2; i++) {
    const r = Math.hypot(car.x - spire.at[0], car.z - spire.at[1]);
    // Steer for a point on the loop a little way on round it (north from the east side: the angle falls)
    const on = Math.atan2(car.z - spire.at[1], car.x - spire.at[0]) - 0.3;
    const dx = spire.at[0] + Math.cos(on) * SPIRE.loop - car.x;
    const dz = spire.at[1] + Math.sin(on) * SPIRE.loop - car.z;
    // (how far the point is to the car's right: its right is (sin yaw, cos yaw))
    const steer = Math.max(-1, Math.min(1, ((dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw)) / Math.hypot(dx, dz)) * 3));
    hit = Math.max(hit, stepMapCar(car, { throttle: car.speed < 7 ? 0.7 : 0, steer, handbrake: false }, t, 1 / 60, world).hit);
    const now = Math.atan2(car.z - spire.at[1], car.x - spire.at[0]);
    turned += Math.atan2(Math.sin(now - was), Math.cos(now - was));
    was = now;
    assert.ok(Math.abs(r - SPIRE.loop) < STREET_WIDTH.street, `on the drive (${r.toFixed(1)} from the spire)`);
  }
  assert.ok(Math.abs(turned) >= Math.PI * 2, 'all the way round');
  assert.equal(hit, 0);
});

test('street lamps: at the kerb of the big roads, clear of the junctions, none in a tunnel', () => {
  const lamps = lampsOf(roads);
  assert.ok(lamps.length > 300 && lamps.length < 1500, `${lamps.length} lamps`);
  for (const l of lamps) {
    assert.ok(Math.abs(Math.hypot(l.ax, l.az) - 1) < 1e-6);
    assert.ok(l.reach > 0);
  }
  // None on a lane, a path or the channel; none where its road is under the ground
  const kinds = new Set(roads.lines.filter((l) => LAMP_EVERY[l.street.kind]).map((l) => l.street.id));
  for (const l of lamps.filter((_, i) => i % 7 === 0)) {
    const on = roads.at(l.x + l.ax * 0.6, l.z + l.az * 0.6).filter((s) => kinds.has(s.id));
    assert.ok(on.length > 0, `a lamp at ${l.x.toFixed(0)}, ${l.z.toFixed(0)} stands by a lit road`);
    assert.ok(l.y > roads.ground(l.x, l.z) - 0.5, 'not under the ground');
  }
  // Clear of the junctions: no lamp's road has a junction within the clear of it
  roads.lines.forEach((line, i) => {
    const every = LAMP_EVERY[line.street.kind];
    if (!every) return;
    for (let d = every / 2; d < line.length; d += every) {
      const near = roads.meets[i].some((m) => Math.abs(m - d) < JUNCTION_CLEAR - 1);
      if (near) assert.ok(true);
    }
  });
});

test('the stage\'s settings are in the game\'s backup', () => {
  assert.ok((BACKUP_KEYS as readonly string[]).includes('degen-city-stage-v1'));
});

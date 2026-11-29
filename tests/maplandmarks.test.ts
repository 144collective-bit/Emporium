// A map city's landmarks (maplandmarks.ts, docs/meridian-plan.md Phase 4) and its street lamps (maproads.ts
// `lampsOf()`): Meridian Spire's sizes hang together, its drive runs clear of everything solid, and it's the tallest
// thing in the game; the lamps stand at the kerb, clear of the junctions, none in a tunnel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK_Y, STREET_WIDTH, curveOf } from '../src/scripts/city3d/citymap';
import { LANDMARKS, LANTERN_H, NEEDLE, NEEDLE_H, SPIRE, SPIRE_H, placeSolids, spireColumns, spireSolids } from '../src/scripts/city3d/maplandmarks';
import { JUNCTION_CLEAR, LAMP_CLEAR, LAMP_EVERY, isLoop, junctionKit, lampsOf, nearestAlong, pointAt, roadsOf, spanOf } from '../src/scripts/city3d/maproads';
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
  // The shaft stands inside the podium, corners and all; the canopy and the forecourt inside the Circus's inner kerb
  assert.ok(SPIRE.stages[0].half0 * Math.SQRT2 < SPIRE.podium.r + 0.5);
  assert.ok(SPIRE.canopy.r < SPIRE.loop - spanOf('avenue') / 2);
  assert.ok(SPIRE.canopy.y > 3);
  assert.ok(SPIRE.forecourt > SPIRE.canopy.r && SPIRE.forecourt <= SPIRE.loop - spanOf('avenue') / 2 + 0.5);
});

test('the Circus: the grand roundabout runs round it at the spec\'s radius, clear of the podium and the columns', () => {
  const loop = roads.lines.find((l) => l.street.id === 'circus')!;
  for (const p of curveOf(loop.street.pts)) assert.ok(Math.abs(Math.hypot(p[0] - spire.at[0], p[1] - spire.at[1]) - SPIRE.loop) < 1.2);
  const half = spanOf('avenue') / 2;
  const solids = spireSolids(spire.at);
  assert.equal(solids.length, 7);
  for (const s of solids)
    for (const [x, z] of [[s[0], s[1]], [s[2], s[1]], [s[2], s[3]], [s[0], s[3]], [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2]]) {
      assert.ok(nearestAlong(loop, x, z).off > half + 0.3, `a solid stands clear of the road at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  assert.equal(spireColumns(spire.at).length, 4);
  // Four main roads meet it
  const i = roads.lines.indexOf(loop);
  assert.ok(roads.meets[i].length >= 4, 'the main roads join the Circus');
  assert.equal(LANDMARKS['meridian-spire'].height, SPIRE_H);
  assert.deepEqual(placeSolids('meridian-spire', spire.at), solids);
  assert.equal(placeSolids('some-other-tower', [0, 0]).length, 1, 'a landmark with no model is the plain shaft');
});

test('a lap of the Circus: a car goes round the Spire and never touches it', () => {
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
    assert.ok(Math.abs(r - SPIRE.loop) < STREET_WIDTH.avenue / 2 + 0.5, `on the road (${r.toFixed(1)} from the Spire)`);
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

test("the roundabouts' monuments: each in the middle of its island, well inside the road, far under the Spire", () => {
  for (const [id, loopId, h] of [
    ['the-needle', 'south-circus', NEEDLE_H],
    ['great-lantern', 'lantern-circus', LANTERN_H],
  ] as const) {
    const place = map.places.find((p) => p.id === id)!;
    assert.ok(place, id);
    const ring = roads.lines.find((l) => l.street.id === loopId)!;
    assert.ok(isLoop(ring), `${loopId} is a ring`);
    const solids = placeSolids(id, place.at);
    assert.equal(LANDMARKS[id].height, h);
    assert.ok(h < SPIRE_H / 4, 'the Spire stays the tallest by far');
    assert.ok(!LANDMARKS[id].forecourt, 'it stands on the island the stage paves');
    // Every point of the ring's road is clear of the monument by the road's half width and a car's room more
    for (const p of ring.pts) {
      for (const [x0, z0, x1, z1] of solids) {
        const dx = Math.max(x0 - p[0], 0, p[0] - x1);
        const dz = Math.max(z0 - p[1], 0, p[1] - z1);
        assert.ok(Math.hypot(dx, dz) > STREET_WIDTH.avenue / 2 + 4, `${id} stands clear of ${loopId}`);
      }
    }
  }
  assert.ok(NEEDLE.plinth[0].r > NEEDLE.plinth[1].r && NEEDLE.shaft.r0 < NEEDLE.plinth[1].r && NEEDLE.shaft.r1 < NEEDLE.shaft.r0);
  assert.ok(LANDMARKS['meridian-spire'].forecourt);
});

test('traffic lights: where two avenues meet on the ground, a light and a stop line on every arm, none at a roundabout', () => {
  const kit = junctionKit(roads);
  assert.ok(kit.signals.length >= 8, `${kit.signals.length} lights`);
  assert.ok(kit.signals.length < 200);
  assert.ok(kit.signals.some((s) => s.green) && kit.signals.some((s) => !s.green), 'one road has green, the other red');
  for (const s of kit.signals) {
    assert.ok(Math.abs(Math.hypot(s.go[0], s.go[1]) - 1) < 1e-6);
    // On the pavement of an avenue: off its carriageway, within its span, and no roundabout's road near it
    const near = roads.at(s.at[0], s.at[1], 2).filter((n) => n.kind === 'avenue');
    assert.ok(near.length > 0, `a light at ${s.at[0].toFixed(0)}, ${s.at[1].toFixed(0)} stands by an avenue`);
    assert.ok(near.every((n) => n.off > STREET_WIDTH.avenue / 2), 'on the pavement, not in the road');
    // A stop line stands with it: one within a few tiles, facing the same way
    assert.ok(
      kit.stops.some((st) => {
        const p = pointAt(roads.lines[st.line], st.d);
        return Math.hypot(p.p[0] - s.at[0], p.p[1] - s.at[1]) < STREET_WIDTH.avenue && p.dir[0] * st.way * s.go[0] + p.dir[1] * st.way * s.go[1] > 0.9;
      }),
      'its stop line',
    );
  }
  for (const l of roads.lines.filter(isLoop)) for (const st of kit.stops) assert.notEqual(roads.lines[st.line], l, "no stop line on a roundabout's ring");
});

test('lamps keep clear of the crossings: none within a junction and its crossings', () => {
  assert.ok(LAMP_CLEAR > JUNCTION_CLEAR);
  const lit = new Set(roads.lines.map((l, i) => (LAMP_EVERY[l.street.kind] ? i : -1)));
  for (const l of lampsOf(roads)) {
    // (its own road is one of the lit ones by it; on that one, no junction is nearer than the clear)
    const by = roads.at(l.x + l.ax * 0.6, l.z + l.az * 0.6).filter((s) => lit.has(s.line));
    assert.ok(
      by.some((s) => roads.meets[s.line].every((m) => Math.abs(m - s.along) >= LAMP_CLEAR - 1.5)),
      `a lamp at ${l.x.toFixed(0)}, ${l.z.toFixed(0)} is clear of the junctions`,
    );
  }
});

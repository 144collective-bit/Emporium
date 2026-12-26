// Larkhill's life (larklife.ts, docs/campus-plan.md Phase 6): its people stand and walk clear of everything solid, on
// the ground they're on, in the crowd's campus and hospital styles; the riders keep to the river walk, clear of its
// strollers, benches and lanterns; the ambulances are parked in the bays with the doors' bay clear; the lanterns
// stand clear; the rowers are the river's (riverlife.test.ts); the quarter has its own sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AMBULANCES, AMBULANCE_SOLIDS, FORECOURT_BEAT, GARDEN_BEAT, JOG_LOOP, LANE_BEATS, LANTERNS, LARK_IDLE, LARK_MOVERS, LARK_RIDERS, QUAD_LOOPS, RIDE_LOOP, RIDE_SEAT, RIDE_Y, WALK_BEAT, beat, riderAt, sampleMovers } from '../src/scripts/city3d/larklife';
import { LARK_CREW, larkCrewAt } from '../src/scripts/city3d/riverlife';
import { BOTANIC, S, TRACK, WALK, WALK_BENCHES, WALK_LANTERNS, onTrack } from '../src/scripts/city3d/larkgreen';
import { EMERGENCY, GENERAL_DOORS } from '../src/scripts/city3d/larkgeneral';
import { QUADS, TOWER, lawn } from '../src/scripts/city3d/larkquads';
import { TERRACE } from '../src/scripts/city3d/larkcampus';
import { HOSPITAL, LARK_ROADS } from '../src/scripts/city3d/larkhill';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { PLAN, distToStreet } from '../src/scripts/city3d/streetplan';
import { STYLES, cityOutfit, districtAt, roleOf, seeded } from '../src/scripts/city3d/crowdlook';
import { CAMPUS_BIRDS, HUMS, ambienceAt } from '../src/scripts/city3d/ambience';
import { BOAT_LANES } from '../src/scripts/city3d/liberty';
import { laneAt } from '../src/scripts/city3d/river';

const inside = (r: readonly number[], x: number, z: number, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
const blocked = (x: number, z: number, m: number, but: readonly (readonly number[])[] = []) => SOLIDS.find((b) => !but.includes(b) && inside(b, x, z, m));
const offStreets = (x: number, z: number) => PLAN.streets.every((st) => distToStreet(st, [x, z]) - st.half > 0.3);

test('the people standing about are clear of everything solid, off the streets, in Larkhill', () => {
  assert.ok(LARK_IDLE.length >= 40, `${LARK_IDLE.length} people`);
  for (const p of LARK_IDLE) {
    // (someone sitting is on a bench, which isn't solid; nobody stands in a wall, a hedge, a bed or a tree)
    assert.ok(!blocked(p.x, p.z, 0.2), `someone stands in something solid at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} (${p.act})`);
    assert.ok(offStreets(p.x, p.z), `someone stands in a street at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    assert.ok(['campus', 'hospital'].includes(districtAt(p.x, p.z)), `someone outside the quarter at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    assert.ok((p.y ?? 0) >= 0 && (p.y ?? 0) < 0.6);
  }
  for (let i = 0; i < LARK_IDLE.length; i++)
    for (let j = i + 1; j < LARK_IDLE.length; j++) assert.ok(Math.hypot(LARK_IDLE[i].x - LARK_IDLE[j].x, LARK_IDLE[i].z - LARK_IDLE[j].z) > 0.55, `two people in one place at ${LARK_IDLE[i].x.toFixed(1)}, ${LARK_IDLE[i].z.toFixed(1)}`);
  // The emergency doors stay clear
  for (const p of LARK_IDLE) assert.ok(Math.hypot(p.x - GENERAL_DOORS.emergency.x, p.z - GENERAL_DOORS.emergency.z) > 1.5);
});

test('the movers keep to their lines: clear of everything solid and of those standing, never in a street', () => {
  assert.equal(new Set(LARK_MOVERS.map((p) => p.id)).size, LARK_MOVERS.length);
  const pts = sampleMovers(0.5, 700);
  for (const p of pts) {
    assert.ok(!blocked(p.x, p.z, 0.22), `${p.id} walks into something solid at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    assert.ok(offStreets(p.x, p.z), `${p.id} in a street at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    for (const q of LARK_IDLE) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.42, `${p.id} walks through someone at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`);
  }
  // Where each kind goes
  for (const p of pts) {
    if (p.id.startsWith('lark-quad-')) assert.ok(QUADS.some((q) => inside(lawn(q), p.x, p.z)), 'on a quad\'s lawn');
    if (p.id.startsWith('lark-jog-')) assert.ok(onTrack(p.x, p.z) && Math.hypot(Math.max(0, Math.abs(p.x - TRACK.x) - TRACK.half), p.z - TRACK.z) > TRACK.r0 && p.clip === 'jog', 'on the track');
    if (p.id.startsWith('lark-walk-') || p.id.includes('cyclist')) assert.ok(p.z > WALK.z0 + 0.3 && p.z < WALK.z1 - 0.3 && p.x > WALK.x0 && p.x < WALK.x1, `${p.id} on the promenade`);
    if (p.id.startsWith('lark-garden-')) assert.ok(inside(BOTANIC.rect, p.x, p.z, -1));
    if (p.id.startsWith('lark-ward-')) assert.ok(inside(HOSPITAL, p.x, p.z) && districtAt(p.x, p.z) === 'hospital');
    if (p.id.startsWith('lark-lane-')) assert.ok(p.z > LARK_ROADS[1].c + 2.5 && p.z < LARK_ROADS[2].c - 2.5, 'between the second and third roads');
  }
  assert.equal(QUAD_LOOPS.length, QUADS.length);
  assert.equal(LANE_BEATS.length, 2);
  for (const b of [WALK_BEAT, GARDEN_BEAT, FORECOURT_BEAT, ...LANE_BEATS]) {
    const a = beat(b[0], b[1], 0);
    const len = Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]);
    const back = beat(b[0], b[1], 2 * len);
    assert.ok(Math.hypot(a.x - back.x, a.z - back.z) < 1e-6 && len > 8, 'a beat comes back to where it began');
  }
  assert.ok(JOG_LOOP.len > 60);
});

test('the riders: on the river walk, sat on their saddles, clear of the strollers, the benches and the lanterns', () => {
  assert.equal(LARK_RIDERS.length, 2);
  const at = { x: 0, z: 0, ry: 0 };
  const strollers = LARK_MOVERS.filter((p) => p.id.startsWith('lark-walk-'));
  const m = { x: 0, z: 0, ry: 0, y: 0, clip: 'look' as const, speed: 0 };
  for (let t = 0; t < 600; t += 0.25) {
    const where = LARK_RIDERS.map((r) => ({ ...riderAt(r, t, at) }));
    for (const r of where) {
      for (const [bx, bz] of WALK_BENCHES) assert.ok(Math.hypot(r.x - bx, r.z - bz) > 0.75, 'a rider through a bench');
      for (const [lx, lz] of WALK_LANTERNS) assert.ok(Math.hypot(r.x - lx, r.z - lz) > 0.3, 'a rider through a lantern');
      for (const s of strollers) {
        s.at(t, m);
        assert.ok(Math.hypot(r.x - m.x, r.z - m.z) > 0.4, `a rider through a stroller (t ${t})`);
      }
    }
    assert.ok(Math.hypot(where[0].x - where[1].x, where[0].z - where[1].z) > 0.4, `the riders meet (t ${t})`);
  }
  const rider = LARK_MOVERS.find((p) => p.id === LARK_RIDERS[0].id)!;
  rider.at(3, m);
  assert.equal(m.y, RIDE_Y + RIDE_SEAT);
  assert.equal(roleOf({ id: rider.id, clip: 'sit' }), 'cyclist');
  assert.ok(RIDE_LOOP.len > 300);
});

test('the ambulances: parked under the canopy, the doors\' bay clear, apart from everything else solid', () => {
  assert.equal(AMBULANCES.length, 2);
  for (const b of AMBULANCE_SOLIDS) {
    assert.ok(b[0] > EMERGENCY.canopy[0] && b[2] < EMERGENCY.canopy[2] && b[1] > EMERGENCY.canopy[1] && b[3] < EMERGENCY.canopy[3] + 0.3, 'in a bay');
    assert.ok(!inside(b, GENERAL_DOORS.emergency.x, GENERAL_DOORS.emergency.z, 0.8), 'the doors\' bay is clear');
    for (const o of SOLIDS) assert.ok(o[2] <= b[0] - 0.1 || o[0] >= b[2] + 0.1 || o[3] <= b[1] - 0.1 || o[1] >= b[3] + 0.1, `an ambulance against something solid: ${o}`);
    for (const p of LARK_IDLE) assert.ok(!inside(b, p.x, p.z, 0.25), 'someone stands in an ambulance');
  }
  for (const p of sampleMovers(0.5, 300)) for (const b of AMBULANCE_SOLIDS) assert.ok(!inside(b, p.x, p.z, 0.25), `${p.id} walks through an ambulance`);
});

test('the lanterns stand clear of everything solid, the walkers and each other', () => {
  assert.ok(LANTERNS.length >= 16);
  for (const [x, z, y] of LANTERNS) {
    assert.ok(!blocked(x, z, 0.15), `a lantern in something solid at ${x}, ${z}`);
    assert.ok(offStreets(x, z) && (y === S || y < 0.1));
    for (const p of LARK_IDLE) assert.ok(Math.hypot(p.x - x, p.z - z) > 0.4, `someone stands on a lantern at ${x}, ${z}`);
  }
  for (const p of sampleMovers(0.5, 400)) for (const [x, z] of LANTERNS) assert.ok(Math.hypot(p.x - x, p.z - z) > 0.4, `${p.id} walks through a lantern at ${x}, ${z}`);
  for (let i = 0; i < LANTERNS.length; i++) for (let j = i + 1; j < LANTERNS.length; j++) assert.ok(Math.hypot(LANTERNS[i][0] - LANTERNS[j][0], LANTERNS[i][1] - LANTERNS[j][1]) > 2);
});

test('the crowd wears the quarter\'s styles', () => {
  const [ox, oz] = [(QUADS[0].rect[0] + QUADS[0].rect[2]) / 2, (QUADS[0].rect[1] + QUADS[0].rect[3]) / 2];
  assert.equal(districtAt(ox, oz), 'campus');
  assert.equal(districtAt(GENERAL_DOORS.main.x, GENERAL_DOORS.main.z), 'hospital');
  assert.equal(districtAt(BOTANIC.pond.x, BOTANIC.pond.z + 5), 'campus');
  assert.equal(districtAt(WALK_BENCHES[0][0], WALK_BENCHES[0][1]), 'campus');
  assert.notEqual(districtAt(ox, 200), 'campus');
  assert.notEqual(districtAt(400, oz), 'campus');
  // Students carry backpacks more than the town does; the hospital's people wear nothing on their heads
  assert.ok(STYLES.campus.backpack > STYLES.town.backpack && STYLES.hospital.cap === 0 && STYLES.hospital.hood === 0);
  let scrubs = 0;
  for (let k = 0; k < 200; k++) {
    const o = cityOutfit(seeded((k + 0.5) / 200), { district: 'hospital', role: 'walk' });
    assert.ok(!o.cap && !o.beanie, 'a hat in the hospital');
    if (o.kind === 'track') scrubs++;
    cityOutfit(seeded((k + 0.5) / 200), { district: 'campus', role: 'walk' });
  }
  assert.ok(scrubs > 80, `${scrubs} in scrubs of 200`);
});

test('the university\'s eight rows off the boathouse between the first two lanes', () => {
  for (let t = 0; t < LARK_CREW.loop.len / LARK_CREW.v; t += 1) {
    const p = larkCrewAt(t);
    assert.ok(p.x > 560 && p.x < 680);
    assert.ok(p.z - laneAt(BOAT_LANES[0], p.x) > 2 && laneAt(BOAT_LANES[1], p.x) - p.z > 2, `the eight in a lane at ${p.x.toFixed(0)}`);
  }
});

test('the quarter\'s sound: a quiet hum, birds, the terrace\'s murmur, the clock across it; none of it far away', () => {
  const [ox, oz] = [(QUADS[0].rect[0] + QUADS[0].rect[2]) / 2, (QUADS[0].rect[1] + QUADS[0].rect[3]) / 2];
  const on = ambienceAt(ox, oz, 0, 0);
  assert.ok(on.campus > 0.95 && on.clock > 0.9, `in the Old Quad ${on.campus.toFixed(2)}, ${on.clock.toFixed(2)}`);
  assert.ok(on.park >= CAMPUS_BIRDS - 0.05 && on.city >= HUMS.campus.level - 0.02 && on.city < 0.6, `birds ${on.park.toFixed(2)}, hum ${on.city.toFixed(2)}`);
  const terrace = ambienceAt((TERRACE.rect[0] + TERRACE.rect[2]) / 2, (TERRACE.rect[1] + TERRACE.rect[3]) / 2, 0, 0);
  assert.ok(terrace.cafe > 0.9 && on.cafe < 0.05);
  const tower = ambienceAt((TOWER.rect[0] + TOWER.rect[2]) / 2, TOWER.rect[3] + 2, 0, 0);
  assert.ok(tower.clock > 0.95);
  const garden = ambienceAt(BOTANIC.pond.x, BOTANIC.pond.z, 0, 0);
  assert.ok(garden.campus > 0.95);
  const far = ambienceAt(0, 0, 0, 0);
  assert.ok(far.campus === 0 && far.clock === 0, 'downtown hears none of it');
  const high = ambienceAt(ox, oz, 80, 0);
  assert.ok(high.campus < 0.05, 'nor from high over it');
});

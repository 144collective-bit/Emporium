// A map city's monorail (mapmono.ts, docs/meridian-plan.md "The monorail"): Port Meridian's two railways as
// monorail lines, twin beams on pylons clear of every road, stations with lift cores on clear ground, and two trains
// a line on a timetable that stops at every station and never runs faster than its top.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK_Y } from '../src/scripts/city3d/citymap';
import { RAIL_OVER, pointAt, roadsOf } from '../src/scripts/city3d/maproads';
import { MONO, PLATFORM_HALF, TRAIN_L, beamAt, carsAlong, monoBlocks, monoOf, runAt, runTime, trainAt, trainSide } from '../src/scripts/city3d/mapmono';
import { portMeridian } from '../src/scripts/city3d/maps/port-meridian';

const map = portMeridian();
const roads = roadsOf(map);
const mono = monoOf(map, roads);

test('two lines, on the railways\' routes, every station on one', () => {
  assert.deepEqual(mono.lines.map((l) => l.id).sort(), ['north-line', 'south-line']);
  const stations = mono.lines.flatMap((l) => l.stations);
  assert.equal(stations.length, map.places.filter((p) => p.kind === 'station').length);
  for (const ml of mono.lines) {
    const l = roads.lines[ml.line];
    // The beams' tops at the railway's height, just over the sky roads
    for (let d = 0; d < l.length; d += 37) {
      const q = beamAt(roads, l, d, 1);
      const p = pointAt(l, d);
      assert.ok(Math.abs(q.y - (roads.land(p.p[0], p.p[1]) + DECK_Y + RAIL_OVER)) < 1e-6);
      assert.ok(Math.abs(Math.hypot(q.x - p.p[0], q.z - p.p[1]) - MONO.gauge / 2) < 1e-6, 'a beam each side of the line');
    }
  }
  // The platform fits between the two trains, with room
  assert.ok(PLATFORM_HALF > 1.4);
});

test('pylons: about every twenty tiles, never in a road at any level, never in the water', () => {
  for (const ml of mono.lines) {
    assert.ok(ml.pylons.length > ml.length / 30, `${ml.id} has ${ml.pylons.length}`);
    for (const p of ml.pylons) {
      assert.deepEqual(roads.at(p.at[0], p.at[1], MONO.pylon.w / 2 + 0.4), [], `a pylon of ${ml.id} at ${p.at.map((v) => v.toFixed(0))} stands in a road`);
      assert.ok(!roads.wet(p.at[0], p.at[1]));
    }
    // (a span is longer only where the line crosses something wide: never past forty)
    for (let i = 1; i < ml.pylons.length; i++) assert.ok(ml.pylons[i].d - ml.pylons[i - 1].d <= 40, `${ml.id}: ${(ml.pylons[i].d - ml.pylons[i - 1].d).toFixed(0)} between pylons`);
  }
});

test('stations: each on its line, its lift core on clear ground under its platform', () => {
  for (const ml of mono.lines)
    for (const st of ml.stations) {
      assert.ok(Math.abs(st.coreD - st.d) <= MONO.station.len / 2, `${st.name}'s core is under its platform`);
      assert.deepEqual(roads.at(st.core[0], st.core[1], MONO.station.core / 2 + 0.6), [], `${st.name}'s core stands in a road`);
      assert.ok(st.d >= MONO.end && st.d <= ml.length - MONO.end);
    }
});

test('a run: from a stand to a stand, never faster than the top, smooth', () => {
  for (const len of [8, 60, 300]) {
    const T = runTime(len);
    assert.equal(runAt(len, 0), 0);
    assert.ok(Math.abs(runAt(len, T) - len) < 1e-9);
    let last = 0;
    for (let t = 0.1; t <= T; t += 0.1) {
      const s = runAt(len, t);
      assert.ok(s >= last - 1e-9 && (s - last) / 0.1 <= MONO.run.top + 1e-6);
      last = s;
    }
  }
});

test('the trains: two a line, one on each beam, stopping at every station, within the line, never too fast', () => {
  for (const ml of mono.lines) {
    assert.equal(trainSide(0), 1);
    assert.equal(trainSide(1), -1);
    for (const k of [0, 1]) {
      const stopped = new Set<number>();
      let last = trainAt(ml, k, 0).d;
      for (let t = 0; t <= ml.cycle; t += 0.5) {
        const tr = trainAt(ml, k, t);
        assert.ok(tr.d >= MONO.end - 1e-6 && tr.d <= ml.length - MONO.end + 1e-6, 'within the line');
        assert.ok(Math.abs(tr.d - last) <= MONO.run.top * 0.5 + 1e-6, 'never faster than its top');
        last = tr.d;
        if (!tr.moving) for (const st of ml.stations) if (Math.abs(tr.d - st.d) < 0.01) stopped.add(st.d);
        // Every car on its beam, over the line
        for (const d of carsAlong(tr)) assert.ok(d >= -MONO.car.L && d <= ml.length + MONO.car.L);
      }
      assert.equal(stopped.size, ml.stations.length, `train ${k} of ${ml.id} stops at every station`);
      // The same time on the clock puts it in the same place for everyone, and a cycle later too
      const [one, two] = [trainAt(ml, k, 1234.5), trainAt(ml, k, 1234.5 + ml.cycle)];
      assert.ok(Math.abs(one.d - two.d) < 1e-6 && one.dir === two.dir);
    }
    // A train is three cars, a little apart
    const cars = carsAlong({ d: 100, dir: 1 });
    assert.equal(cars.length, MONO.cars);
    assert.ok(Math.abs(cars[0] - cars[2] - (TRAIN_L - MONO.car.L)) < 1e-9);
  }
});

test('what a car runs into: every pylon and every station\'s core, from the ground to under the beams', () => {
  const blocks = monoBlocks(mono, roads);
  assert.equal(blocks.length, mono.lines.reduce((a, l) => a + l.pylons.length + l.stations.length, 0));
  for (const b of blocks) {
    assert.ok(b.top - b.foot > DECK_Y, 'from the ground up to near the beams');
    assert.ok(b.top < roads.land(b.x, b.z) + DECK_Y + RAIL_OVER, 'under the beams');
  }
});

// The east tower's hologram theatre (docs/emporium-plan.md Phase 13)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CX_FLIGHTS, cxFloor, cxFloorAt, cxWall, toLocal } from '../src/scripts/city3d/complexinside';
import { liftDoors } from '../src/scripts/city3d/complexlifts';
import { cxSeat } from '../src/scripts/city3d/complexplan';
import { TOWERS } from '../src/scripts/city3d/complex';
import { GAME_FLOORS } from '../src/scripts/city3d/gamefloors';
import { ACTS, ACT_LEN, FADE, SEAT, SEATS, SHOW_LEN, STAGE, STAGES, THEATRE_FLOORS, onTheatre, seatFoot, STILL, showAt, theatreFeet, theatreSeat, theatreY } from '../src/scripts/city3d/theatre';

const east = TOWERS.find((t) => t.id === 'east')!;
const fid = (i: number) => `east:t${i + 1}`;
const STAND = 0.33;

test('the theatre: a stage on each of the east tower\'s T5-7, near the glass, sides taking turns; seats round each', () => {
  assert.deepEqual(THEATRE_FLOORS, [4, 5, 6]);
  assert.deepEqual(STAGES.map((s) => s.side), [-1, 1, -1]);
  for (const s of STAGES) {
    assert.ok(Math.abs(s.at[1]) + STAGE.r < east.half - 0.15);
    assert.equal(SEATS.filter((q) => q.floor === s.floor).length, 14);
    assert.equal(cxFloor(fid(s.floor)).spot, null);
  }
  for (const i of THEATRE_FLOORS) assert.ok(GAME_FLOORS.east.includes(i));
});

test('every seat: on the plate, clear of the core, the lift doors, the stairs and the others, facing the stage', () => {
  for (const s of SEATS) {
    const f = cxFloor(fid(s.floor));
    const stage = STAGES.find((q) => q.floor === s.floor)!;
    const [x0, z0, x1, z1] = seatFoot(s);
    assert.ok(Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) < east.half - 0.15, 'on the plate');
    // (its whole pan, not just its solid back half, kept clear; and where he stands to sit)
    const pan = [-1, 1].flatMap((u) => [-1, 1].map((v) => [s.x + Math.cos(s.ry) * u * SEAT.w * 0.5 + Math.sin(s.ry) * v * SEAT.d * 0.5, s.z - Math.sin(s.ry) * u * SEAT.w * 0.5 + Math.cos(s.ry) * v * SEAT.d * 0.5]));
    const stand = [s.x + Math.sin(s.ry) * STAND, s.z + Math.cos(s.ry) * STAND];
    const pts = [...pan, stand].map(([lx, lz]) => onTheatre(s.floor, lx, lz));
    for (const [x, z] of pts) {
      assert.ok(Math.hypot(x - f.core.cx, z - f.core.cz) > f.core.r + 0.5, 'clear of the core');
      for (const d of liftDoors(f)) assert.ok(Math.hypot(x - d.x, z - d.z) > 0.6, `${f.id} clear of a lift door`);
      for (const fl of CX_FLIGHTS.filter((q) => q.lower === f.id || q.upper === f.id)) {
        const [lx, lz] = toLocal(fl.cx, fl.cz, fl.th, x, z);
        assert.ok(!(lx > fl.b[0] - 0.3 && lx < fl.b[1] + 0.3 && lz > fl.b[2] - 0.3 && lz < fl.b[3] + 0.3), `${f.id} clear of the stairs`);
      }
      // (off the stage)
      assert.ok(Math.hypot(...([0, 1].map((k) => [x, z][k] - onTheatre(s.floor, stage.at[0], stage.at[1])[k]) as [number, number])) > STAGE.r + 0.15);
    }
    for (const o of SEATS) if (o !== s && o.floor === s.floor) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) > SEAT.w + 0.04, 'apart');
    // (facing the stage's middle)
    const to = Math.atan2(stage.at[0] - s.x, stage.at[1] - s.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(to - s.ry), Math.cos(to - s.ry))) < 1e-9);
  }
});

test('the seats: where he stands to sit is clear and on the floor, the hook finds that seat; the backs and the stage stop you', () => {
  for (const s of SEATS) {
    const y = theatreY(s.floor);
    const [x, z] = onTheatre(s.floor, s.x + Math.sin(s.ry) * STAND, s.z + Math.cos(s.ry) * STAND);
    assert.ok(!cxWall(x, z, y + 0.1, 0.17), 'his spot clear');
    assert.ok(Math.abs((cxFloorAt(x, z, y + 0.1) ?? -1) - y) < 1e-6, 'on the floor');
    const got = cxSeat(x, z, y + 0.05, STAND);
    const [wx, wz] = onTheatre(s.floor, s.x, s.z);
    assert.ok(got && Math.hypot(got.x - wx, got.z - wz) < 1e-9, 'the hook finds it');
    assert.equal(got!.h, SEAT.hip);
    // (the world's facing: from the seat toward his spot in front of it)
    assert.ok(Math.abs(Math.sin(got!.ry) - (x - wx) / STAND) < 1e-6 && Math.abs(Math.cos(got!.ry) - (z - wz) / STAND) < 1e-6);
    // (not from a floor away, nor from far off)
    assert.equal(theatreSeat(x, z, y + 1.6, STAND), null);
  }
  assert.equal(cxSeat(east.cx, east.cz, theatreY(4) + 0.05, STAND), null);
  for (const ft of theatreFeet()) {
    const [x0, z0, x1, z1] = ft.b;
    const y = theatreY(ft.floor);
    let stops = 0;
    for (const [lx, lz] of [[(x0 + x1) / 2, z0 + 0.04], [(x0 + x1) / 2, z1 - 0.04], [x0 + 0.04, (z0 + z1) / 2], [x1 - 0.04, (z0 + z1) / 2]]) {
      const [x, z] = onTheatre(ft.floor, lx, lz);
      if (cxWall(x, z, y + 0.1, 0.17)) stops++;
    }
    assert.equal(stops, 4, 'it stops you');
  }
});

test('the show: four acts in a loop, faded in and out, the three floors never on the same act; a still each', () => {
  assert.equal(SHOW_LEN, ACTS.length * ACT_LEN);
  for (let t = 0; t < SHOW_LEN * 2; t += 0.5) {
    const now = STAGES.map((_, k) => showAt(t, k).act);
    assert.equal(new Set(now).size, STAGES.length);
    const a = showAt(t, 0);
    assert.ok(a.fade >= 0 && a.fade <= 1 && a.at >= 0 && a.at < ACT_LEN);
  }
  assert.equal(showAt(0, 0).act, 'dancer');
  assert.equal(showAt(ACT_LEN * 1.5, 0).act, 'tower');
  assert.equal(showAt(0, 0).fade, 0);
  assert.equal(showAt(FADE, 0).fade, 1);
  assert.ok(showAt(ACT_LEN - 0.1, 0).fade < 0.1);
  assert.deepEqual(showAt(-1, 0), showAt(SHOW_LEN - 1, 0));
  STAGES.forEach((_, k) => {
    const s = showAt(STILL, k);
    assert.equal(s.fade, 1);
    assert.equal(s.act, ACTS[k]);
  });
});

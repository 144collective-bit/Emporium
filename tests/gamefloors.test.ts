// The lanes, skill alley and the retro museum, laid out (docs/emporium-plan.md Phase 10)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CX_FLIGHTS, cxFloor, cxFloorAt, cxWall, toLocal } from '../src/scripts/city3d/complexinside';
import { cxPlaces, liftDoors } from '../src/scripts/city3d/complexlifts';
import { TOWERS } from '../src/scripts/city3d/complex';
import {
  ALLEY_FLOORS,
  DECK_X,
  FOUL_X,
  GAME_FLOORS,
  GAME_SPOTS,
  LANE_FLOORS,
  LANE_PAIRS,
  MACHINES,
  MUSEUM_FLOORS,
  PIT_X,
  RETRO_CABS,
  laneFeet,
  lanePoint,
  laneView,
  laneX,
  onFloor,
  westFeet,
} from '../src/scripts/city3d/gamefloors';
import { TABLE_SPOTS } from '../src/scripts/city3d/poolhall';
import { miniFeet } from '../src/scripts/city3d/minigolf';
import { hangarFeet } from '../src/scripts/city3d/drone';
import { simFeet } from '../src/scripts/city3d/simrig';
import { DECK_FROM } from '../src/scripts/city3d/gamefloors';
import { HEAD, PIT } from '../src/scripts/city3d/arcade-bowl';
import { ALLEY_GAMES, RETRO_GAMES } from '../src/scripts/city3d/arcade';

const half = (t: 'main' | 'west' | 'east') => TOWERS.find((q) => q.id === t)!.half;
const fid = (t: string, i: number) => `${t}:t${i + 1}`;

test('the lanes: two pairs a floor on T9-10; skill alley a game a floor; the museum all six', () => {
  assert.deepEqual(LANE_FLOORS, [8, 9]);
  assert.equal(LANE_PAIRS.length, 4);
  assert.deepEqual(Object.keys(ALLEY_FLOORS).map(Number), [6, 12, 13, 14]);
  assert.deepEqual([...new Set(MACHINES.map((m) => m.game))].sort(), ALLEY_GAMES.map((g) => g.id).sort());
  assert.deepEqual([...new Set(RETRO_CABS.map((c) => c.game))].sort(), RETRO_GAMES.map((g) => g.id).sort());
  for (const i of MUSEUM_FLOORS) assert.ok(RETRO_CABS.some((c) => c.floor === i));
  // (T12 has all six)
  assert.equal(new Set(RETRO_CABS.filter((c) => c.floor === 11).map((c) => c.game)).size, 6);
  // (the museum one zone, the plan's T9-12; skill alley's T13-15 one)
  assert.equal(new Set(MUSEUM_FLOORS.map((i) => cxFloor(fid('west', i)).zone)).size, 1);
  assert.equal(new Set([12, 13, 14].map((i) => cxFloor(fid('west', i)).zone)).size, 1);
});

test('the lane drawn: the foul line, the shortened middle, the deck at its own scale, in the plate', () => {
  assert.equal(laneX(0), FOUL_X);
  assert.ok(Math.abs(laneX(DECK_FROM) - DECK_X) < 1e-9);
  assert.ok(Math.abs(laneX(PIT) - PIT_X) < 1e-9);
  assert.ok(laneX(HEAD) > DECK_X && laneX(HEAD) < PIT_X);
  assert.ok(PIT_X < half('main') - 0.2 && laneX(-2.6) > -half('main') + 0.1);
  // (the camera at rest and down the lane: inside the glass)
  for (const p of LANE_PAIRS)
    for (const ball of [null, { x: 0, z: 0 }, { x: 0.4, z: 17 }]) {
      const v = laneView(p, ball);
      const [lx, lz] = toLocal(TOWERS[0].cx, TOWERS[0].cz, 0, v.eye.x, v.eye.z);
      assert.ok(Number.isFinite(lx + lz));
      const f = cxFloor(fid('main', p.floor));
      assert.ok(v.eye.y > f.y + 0.5 && v.eye.y < f.y + 1.5);
    }
  const p = LANE_PAIRS[0];
  const a = lanePoint(p, 'you', 0, 0, 0);
  const [ax, az] = onFloor('main', p.floor, FOUL_X, p.side * 3.85);
  assert.ok(Math.hypot(a.x - ax, a.z - az) < 1e-9);
});

const towersFeet = [
  ['main', [...laneFeet(), ...miniFeet(), ...hangarFeet()]],
  ['west', westFeet()],
  ['east', simFeet()],
] as const;
test('what stands there: on the plate, clear of the core, the lift doors, the stairs; it stops you, not the floor over', () => {
  for (const [t, feet] of towersFeet)
    for (const ft of feet) {
      const f = cxFloor(fid(t, ft.floor));
      const [x0, z0, x1, z1] = ft.b;
      assert.ok(Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) <= half(t) - 0.15, `${f.id} on the plate`);
      const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [(x0 + x1) / 2, (z0 + z1) / 2]].map(([lx, lz]) => onFloor(t, ft.floor, lx, lz));
      // (the lanes' long sides run past the core: their nearest edge kept clear)
      const near = (x: number, z: number) => Math.hypot(x - f.core.cx, z - f.core.cz);
      for (const [x, z] of pts) assert.ok(near(x, z) > f.core.r + 0.6, `${f.id} clear of the core`);
      for (const d of liftDoors(f)) {
        for (const [x, z] of pts) assert.ok(Math.hypot(x - d.x, z - d.z) > 0.8, `${f.id} clear of a lift door`);
        // (and the door's way out not into it)
        assert.ok(!cxWall(d.x, d.z, f.y + 0.1, 0.3), `${f.id}: its lift door clear`);
      }
      for (const fl of CX_FLIGHTS.filter((q) => q.lower === f.id || q.upper === f.id))
        for (const [x, z] of pts) {
          const [lx, lz] = toLocal(fl.cx, fl.cz, fl.th, x, z);
          assert.ok(!(lx > fl.b[0] - 0.4 && lx < fl.b[1] + 0.4 && lz > fl.b[2] - 0.4 && lz < fl.b[3] + 0.4), `${f.id} clear of the stairs`);
        }
      // (walking into it: just in from each side's middle; a wide one's deep middle is never reached)
      for (const [lx, lz] of [[(x0 + x1) / 2, z0 + 0.1], [(x0 + x1) / 2, z1 - 0.1], [x0 + 0.1, (z0 + z1) / 2], [x1 - 0.1, (z0 + z1) / 2]]) {
        const [x, z] = onFloor(t, ft.floor, lx, lz);
        assert.ok(cxWall(x, z, f.y + 0.1, 0.25), `${f.id}: it stops you`);
      }
    }
});

test('every spot: on its floor, clear, its prompt there, facing its game; the pool hall\'s kept first', () => {
  TABLE_SPOTS.forEach((t, k) => assert.equal(GAME_SPOTS[k].game, t.game));
  GAME_SPOTS.forEach((s, k) => {
    const f = cxFloor(fid(s.tower, s.floor));
    assert.ok(!cxWall(s.stand.x, s.stand.z, f.y + 0.1, 0.2), `${s.game}@${k} clear`);
    assert.ok(Math.abs((cxFloorAt(s.stand.x, s.stand.z, f.y + 0.1) ?? -1) - f.y) < 1e-6, `${s.game}@${k} on its floor`);
    const p = cxPlaces(f.y + 0.1).find((q) => q.id === `arcade:${s.game}@${k}`);
    assert.ok(p && Math.hypot(p.x - s.stand.x, p.z - s.stand.z) < 1e-6, `${s.game}@${k}'s prompt`);
    // (the view looks the way he faces, roughly)
    const [fx, fz] = [-Math.sin(s.stand.yaw), -Math.cos(s.stand.yaw)];
    const [dx, dz] = [s.view.at.x - s.view.eye.x, s.view.at.z - s.view.eye.z];
    assert.ok(fx * dx + fz * dz > 0.5 * Math.hypot(dx, dz), `${s.game}@${k}'s view`);
  });
  for (const [t, floors] of Object.entries(GAME_FLOORS))
    for (const i of floors) {
      assert.equal(cxFloor(fid(t, i)).spot, null);
      assert.ok(!cxPlaces(cxFloor(fid(t, i)).y + 0.1).some((p) => p.id === `cx-soon:${fid(t, i)}`), `${t}:${i} no coming-soon`);
    }
});

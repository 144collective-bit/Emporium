// The west tower's pool hall and darts lounge, laid out (docs/emporium-plan.md Phase 8)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CX_FLIGHTS, cxFloor, cxFloorAt, cxWall, toLocal } from '../src/scripts/city3d/complexinside';
import { cxPlaces, liftDoors } from '../src/scripts/city3d/complexlifts';
import { TOWERS } from '../src/scripts/city3d/complex';
import {
  BOARD,
  DART_FLOORS,
  DART_LANES,
  POOL_FLOORS,
  POOL_TABLES,
  TABLE_SPOTS,
  boardPoint,
  dartsView,
  floorY,
  hallFeet,
  onPlate,
  poolView,
  standAt,
  tablePoint,
} from '../src/scripts/city3d/poolhall';
import { BALL } from '../src/scripts/city3d/poolhall3d';
import { GAME_FLOORS } from '../src/scripts/city3d/gamefloors';
import { BALL_R, TABLE } from '../src/scripts/city3d/arcade-pool';

const west = TOWERS.find((t) => t.id === 'west')!;
const id = (i: number) => `west:t${i + 1}`;

test('two tables a floor on the pool hall\'s four (8-ball north, 9-ball south), two boards a floor in the darts lounge (501, the clock)', () => {
  for (const i of POOL_FLOORS) assert.deepEqual(POOL_TABLES.filter((t) => t.floor === i).map((t) => t.game).sort(), ['pool8', 'pool9']);
  for (const i of DART_FLOORS) assert.deepEqual(DART_LANES.filter((t) => t.floor === i).map((t) => t.game).sort(), ['clock', 'darts']);
  // (the pool hall one zone, the darts lounge the next: the plan's T1-4 and T5-6)
  assert.equal(new Set(POOL_FLOORS.map((i) => cxFloor(id(i)).zone)).size, 1);
  assert.equal(new Set(DART_FLOORS.map((i) => cxFloor(id(i)).zone)).size, 1);
  assert.notEqual(cxFloor(id(POOL_FLOORS[0])).zone, cxFloor(id(DART_FLOORS[0])).zone);
  assert.equal(TABLE_SPOTS.length, POOL_TABLES.length + DART_LANES.length);
  for (const i of [...POOL_FLOORS, ...DART_FLOORS]) assert.ok(Math.abs(floorY(i) - cxFloor(id(i)).y) < 1e-9, 'the walking height');
});

test('what stands there: on the plate, clear of the core, the lift doors, the stairs and each other; it stops you, not the floor over', () => {
  const feet = hallFeet();
  for (const ft of feet) {
    const f = cxFloor(id(ft.floor));
    const [x0, z0, x1, z1] = ft.b;
    assert.ok(Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) <= west.half - 0.25, `${f.id} on the plate`);
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [(x0 + x1) / 2, (z0 + z1) / 2]].map(([lx, lz]) => onPlate(ft.floor, lx, lz));
    for (const [x, z] of pts) assert.ok(Math.hypot(x - f.core.cx, z - f.core.cz) > f.core.r + 0.6, `${f.id} clear of the core`);
    for (const d of liftDoors(f)) for (const [x, z] of pts) assert.ok(Math.hypot(x - d.x, z - d.z) > 0.8, `${f.id} clear of a lift door`);
    for (const fl of CX_FLIGHTS.filter((q) => q.lower === f.id || q.upper === f.id))
      for (const [x, z] of pts) {
        const [lx, lz] = toLocal(fl.cx, fl.cz, fl.th, x, z);
        assert.ok(!(lx > fl.b[0] - 0.4 && lx < fl.b[1] + 0.4 && lz > fl.b[2] - 0.4 && lz < fl.b[3] + 0.4), `${f.id} clear of the stairs`);
      }
    const [mx, mz] = pts[4];
    assert.ok(cxWall(mx, mz, f.y + 0.1, 0.25), `${f.id}: it stops you`);
    // (on the floor over it, if nothing stands there too: the hall's top floors)
    if (!feet.some((o) => o.floor === ft.floor + 1)) assert.ok(!cxWall(mx, mz, cxFloor(id(ft.floor + 1)).y + 0.1, 0.1), 'not on the floor over');
  }
  for (const a of feet) for (const b of feet) if (a !== b && a.floor === b.floor) assert.ok(a.b[2] < b.b[0] - 0.8 || b.b[2] < a.b[0] - 0.8 || a.b[3] < b.b[1] - 0.8 || b.b[3] < a.b[1] - 0.8, 'room between them');
});

test('where you stand to play each: on the floor, clear, its prompt there; the floors have no coming-soon spot', () => {
  TABLE_SPOTS.forEach((s, k) => {
    const at = standAt(s);
    const f = cxFloor(id(s.floor));
    assert.ok(!cxWall(at.x, at.z, f.y + 0.1, 0.2), `${s.game}@${k} clear`);
    assert.ok(Math.abs((cxFloorAt(at.x, at.z, f.y + 0.1) ?? -1) - f.y) < 1e-6, `${s.game}@${k} on its floor`);
    const p = cxPlaces(f.y + 0.1).find((q) => q.id === `arcade:${s.game}@${k}`);
    assert.ok(p && Math.hypot(p.x - at.x, p.z - at.z) < 1e-6, `${s.game}@${k}'s prompt`);
    // (facing it: walk.ts's yaw, 0 facing −z)
    const [tx, tz] = onPlate(s.floor, s.lx, s.lz);
    const [fx, fz] = [-Math.sin(at.yaw), -Math.cos(at.yaw)];
    assert.ok(fx * (tx - at.x) + fz * (tz - at.z) > 0.9 * Math.hypot(tx - at.x, tz - at.z));
  });
  for (const i of [...POOL_FLOORS, ...DART_FLOORS]) {
    assert.equal(cxFloor(id(i)).spot, null);
    assert.ok(!cxPlaces(cxFloor(id(i)).y + 0.1).some((p) => p.id === `cx-soon:${id(i)}`));
  }
  // (the floor above is skill alley's since Phase 10: the first after with no game keeps its spot)
  let free = DART_FLOORS[DART_FLOORS.length - 1] + 1;
  while (GAME_FLOORS.west.includes(free)) free++;
  assert.ok(cxFloor(id(free)).spot, 'a floor with no game keeps its spot');
});

test('the views: inside the glass and under the ceiling, not inside a table; the board\'s points', () => {
  const inside = (i: number, p: { x: number; y: number; z: number }) => {
    const [lx, lz] = toLocal(west.cx, west.cz, cxFloor(id(i)).turn, p.x, p.z);
    assert.ok(Math.abs(lx) < west.half - 0.1 && Math.abs(lz) < west.half - 0.1, 'inside the glass');
    assert.ok(p.y > floorY(i) + 0.3 && p.y < floorY(i) + 1.5, 'under the ceiling');
  };
  for (const t of POOL_TABLES) {
    inside(t.floor, poolView(t, null).eye);
    for (const aim of [0, 1, 2, 3, 4, 5, 6]) {
      const v = poolView(t, { x: 0.9 * Math.cos(aim + 1), z: 0.4 * Math.sin(aim), aim });
      inside(t.floor, v.eye);
      assert.ok(v.eye.y > tablePoint(t, 0, 0).y + 0.3, 'over the table');
    }
  }
  for (const l of DART_LANES) {
    const eye = dartsView(l).eye;
    inside(l.floor, eye);
    const f = cxFloor(id(l.floor));
    assert.ok(Math.hypot(eye.x - f.core.cx, eye.z - f.core.cz) > f.core.r + 0.3, 'the oche\'s camera clear of the core');
    assert.ok(Math.hypot(eye.x - standAt(l).x, eye.z - standAt(l).z) > 0.6, 'back from him, so he\'s in it');
    const c = boardPoint(l, 0, 0);
    assert.ok(Math.abs(c.y - (floorY(l.floor) + BOARD.y)) < 1e-9);
    // (its right as you face it from the oche)
    const at = standAt(l);
    const right = boardPoint(l, 1, 0);
    const [fx, fz] = [-Math.sin(at.yaw), -Math.cos(at.yaw)];
    const [rx, rz] = [-fz, fx];
    assert.ok((right.x - c.x) * rx + (right.z - c.z) * rz > 0, 'x is to the right');
  }
});

test('the drawn balls are the rules\' size, and the rules\' table the drawn bed', () => {
  assert.equal(BALL, BALL_R);
  assert.equal(TABLE.hx * 2, 2);
  assert.equal(TABLE.hz * 2, 1);
});

// The east tower's rhythm hall and VR rooms, laid out (docs/emporium-plan.md Phase 13)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CX_FLIGHTS, cxFloor, cxFloorAt, cxWall, toLocal } from '../src/scripts/city3d/complexinside';
import { cxPlaces, liftDoors } from '../src/scripts/city3d/complexlifts';
import { TOWERS } from '../src/scripts/city3d/complex';
import { GAME_FLOORS, GAME_SPOTS } from '../src/scripts/city3d/gamefloors';
import { BOOTH, BOOTHS, RHYTHM_CAB, RHYTHM_CABS, RHYTHM_FLOORS, VR_FLOORS, VR_WORLDS, boothAt, boothStand, boothView, eastFeet, eastY, onEast, rhythmPad, rhythmStand, rhythmView, vrWorld } from '../src/scripts/city3d/eastfloors';

const east = TOWERS.find((t) => t.id === 'east')!;
const fid = (i: number) => `east:t${i + 1}`;
const yawTo = (st: { x: number; z: number }, x: number, z: number) => Math.atan2(-(x - st.x), -(z - st.z));
const near = (a: number, b: number, tol: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < tol;

test('the rhythm hall: four cabinets on each of T9-12, both games each side; the VR rooms: four booths on each of T13-15, a world a floor', () => {
  assert.deepEqual(RHYTHM_FLOORS, [8, 9, 10, 11]);
  assert.deepEqual(VR_FLOORS, [12, 13, 14]);
  for (const i of RHYTHM_FLOORS) {
    const on = RHYTHM_CABS.filter((c) => c.floor === i);
    assert.equal(on.length, 4);
    for (const side of [1, -1]) assert.deepEqual(on.filter((c) => c.side === side).map((c) => c.game).sort(), ['beat', 'orbit']);
  }
  for (const i of VR_FLOORS) assert.equal(BOOTHS.filter((b) => b.floor === i).length, 4);
  assert.deepEqual(VR_FLOORS.map(vrWorld), [...VR_WORLDS]);
  for (const i of [...RHYTHM_FLOORS, ...VR_FLOORS]) {
    assert.ok(GAME_FLOORS.east.includes(i));
    assert.equal(cxFloor(fid(i)).spot, null, 'no coming-soon spot');
  }
});

test('the cabinets, pads, booths and posts: on the plate, clear of the core, the lift doors, the stairs and each other', () => {
  const feet = eastFeet();
  assert.equal(feet.length, RHYTHM_CABS.length + BOOTHS.length * 2);
  // (the pads and the booths' pads walked on, so kept clear too)
  const pads = [...RHYTHM_CABS.map((c) => ({ floor: c.floor, b: [rhythmPad(c)[0] - RHYTHM_CAB.pad / 2, rhythmPad(c)[1] - RHYTHM_CAB.pad / 2, rhythmPad(c)[0] + RHYTHM_CAB.pad / 2, rhythmPad(c)[1] + RHYTHM_CAB.pad / 2] })), ...BOOTHS.map((b) => ({ floor: b.floor, b: [boothAt(b)[0] - BOOTH.r, boothAt(b)[1] - BOOTH.r, boothAt(b)[0] + BOOTH.r, boothAt(b)[1] + BOOTH.r] }))];
  for (const q of [...feet, ...pads]) {
    const f = cxFloor(fid(q.floor));
    const [x0, z0, x1, z1] = q.b;
    assert.ok(Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) < east.half - 0.15, 'on the plate');
    for (const [lx, lz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]]) {
      const [x, z] = onEast(q.floor, lx, lz);
      assert.ok(Math.hypot(x - f.core.cx, z - f.core.cz) > f.core.r + 0.5, 'clear of the core');
      for (const d of liftDoors(f)) assert.ok(Math.hypot(x - d.x, z - d.z) > 0.6, 'clear of a lift door');
      for (const fl of CX_FLIGHTS.filter((o) => o.lower === f.id || o.upper === f.id)) {
        const [sx, sz] = toLocal(fl.cx, fl.cz, fl.th, x, z);
        assert.ok(!(sx > fl.b[0] - 0.3 && sx < fl.b[1] + 0.3 && sz > fl.b[2] - 0.3 && sz < fl.b[3] + 0.3), 'clear of the stairs');
      }
    }
  }
  // (no two solids, nor a solid and a pad, overlapping on a floor)
  const all = [...feet.map((q) => ({ ...q, pad: false })), ...pads.map((q) => ({ ...q, pad: true }))];
  for (const a of all)
    for (const b of all) {
      if (a === b || a.floor !== b.floor || (a.pad && b.pad)) continue;
      const [p, q] = [a.b, b.b];
      assert.ok(p[2] <= q[0] + 1e-9 || q[2] <= p[0] + 1e-9 || p[3] <= q[1] + 1e-9 || q[3] <= p[1] + 1e-9, 'apart');
    }
});

test('each cabinet stops you; its pad is clear and on the floor, he faces the screen; its prompt there', () => {
  for (const c of RHYTHM_CABS) {
    const y = eastY(c.floor);
    const z = c.side * (RHYTHM_CAB.z - RHYTHM_CAB.d / 2);
    for (const [lx, lz] of [[c.lx - RHYTHM_CAB.w / 2 + 0.1, z], [c.lx + RHYTHM_CAB.w / 2 - 0.1, z], [c.lx, c.side * (RHYTHM_CAB.z - RHYTHM_CAB.d + 0.1)]]) {
      const [x, zz] = onEast(c.floor, lx, lz);
      assert.ok(cxWall(x, zz, y + 0.1, 0.25), 'the cabinet stops you');
    }
    const st = rhythmStand(c);
    assert.ok(!cxWall(st.x, st.z, y + 0.1, 0.17), 'his pad clear');
    assert.ok(Math.abs((cxFloorAt(st.x, st.z, y + 0.1) ?? -1) - y) < 1e-6, 'on the floor');
    const [fx, fz] = onEast(c.floor, c.lx, c.side * RHYTHM_CAB.z);
    assert.ok(near(st.yaw, yawTo(st, fx, fz), 1e-6), 'facing the cabinet');
    const v = rhythmView(c);
    assert.ok(v.eye.y > y + 0.8 && v.eye.y < y + 1.3);
  }
  for (const b of BOOTHS) {
    const y = eastY(b.floor);
    const st = boothStand(b);
    const [bx, bz] = onEast(b.floor, ...boothAt(b));
    assert.ok(Math.hypot(st.x - bx, st.z - bz) < 1e-9, 'in the pad\'s middle');
    assert.ok(!cxWall(st.x, st.z, y + 0.1, 0.17), 'the pad clear');
    assert.ok(Math.abs((cxFloorAt(st.x, st.z, y + 0.1) ?? -1) - y) < 1e-6, 'on the floor');
    // (the rail behind the pad, toward the glass, stops you)
    const [rx, rz] = onEast(b.floor, boothAt(b)[0], boothAt(b)[1] + b.side * (BOOTH.r + 0.09));
    assert.ok(cxWall(rx, rz, y + 0.1, 0.1), 'the rail stops you');
    const [gx, gz] = onEast(b.floor, boothAt(b)[0], b.side * 6);
    assert.ok(near(st.yaw, yawTo(st, gx, gz), 1e-6), 'facing the glass');
    const v = boothView(b);
    assert.ok(Math.hypot(v.eye.x - v.at.x, v.eye.z - v.at.z) > 1);
  }
  for (const [game, n] of [['beat', 8], ['orbit', 8], ['vr', BOOTHS.length]] as const) {
    const spots = GAME_SPOTS.filter((s) => s.game === game);
    assert.equal(spots.length, game === 'vr' ? n : RHYTHM_CABS.length / 2);
    for (const s of spots) {
      const k = GAME_SPOTS.indexOf(s);
      const p = cxPlaces(eastY(s.floor) + 0.1).find((q) => q.id === `arcade:${game}@${k}`);
      assert.ok(p && Math.hypot(p.x - s.stand.x, p.z - s.stand.z) < 1e-6, 'its prompt');
    }
  }
});

// The east tower's racing simulators, laid out (docs/emporium-plan.md Phase 13)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cxFloor, cxFloorAt, cxWall } from '../src/scripts/city3d/complexinside';
import { cxPlaces } from '../src/scripts/city3d/complexlifts';
import { GAME_FLOORS, GAME_SPOTS } from '../src/scripts/city3d/gamefloors';
import { RIG, RIGS, SIM_COURSES, SIM_FLOORS, onSim, rigRect, rigStand, rigView, rigZ, simCourse, simFeet, simY } from '../src/scripts/city3d/simrig';

const fid = (i: number) => `east:t${i + 1}`;

test('the sims: four rigs on each of the east tower\'s T1-4, a course a floor, every way round both circuits', () => {
  assert.deepEqual(SIM_FLOORS, [0, 1, 2, 3]);
  assert.equal(RIGS.length, 16);
  for (const i of SIM_FLOORS) assert.equal(RIGS.filter((r) => r.floor === i).length, 4);
  assert.deepEqual([...SIM_COURSES].sort(), ['circuit', 'circuit-reverse', 'riverside', 'riverside-reverse']);
  SIM_FLOORS.forEach((i, k) => assert.equal(simCourse(i), SIM_COURSES[k]));
  for (const i of SIM_FLOORS) assert.ok(GAME_FLOORS.east.includes(i));
  // (no coming-soon spot on a sims floor)
  for (const i of SIM_FLOORS) assert.equal(cxFloor(fid(i)).spot, null);
  // (the rigs don't overlap)
  for (const a of RIGS)
    for (const b of RIGS) {
      if (a === b || a.floor !== b.floor) continue;
      const [p, q] = [rigRect(a), rigRect(b)];
      assert.ok(p[2] <= q[0] || q[2] <= p[0] || p[3] <= q[1] || q[3] <= p[1]);
    }
});

test('a rig stands in the way, its spot beside it is clear and on its floor, its prompt there, the seat in it', () => {
  for (const r of RIGS) {
    const y = simY(r.floor);
    const [x0, z0, x1, z1] = rigRect(r);
    // (walking into it: just in from each side's middle)
    for (const [lx, lz] of [[(x0 + x1) / 2, z0 + 0.1], [(x0 + x1) / 2, z1 - 0.1], [x0 + 0.1, (z0 + z1) / 2], [x1 - 0.1, (z0 + z1) / 2]]) {
      const [x, z] = onSim(r.floor, lx, lz);
      assert.ok(cxWall(x, z, y + 0.1, 0.25), 'the rig stops you');
    }
    const st = rigStand(r);
    assert.ok(!cxWall(st.x, st.z, y + 0.1, 0.2), 'its spot clear');
    assert.ok(Math.abs((cxFloorAt(st.x, st.z, y + 0.1) ?? -1) - y) < 1e-6, 'on its floor');
    // (the seat's middle inside the rig, his hips at the seat)
    const [sx, sz] = onSim(r.floor, r.lx, rigZ(r, RIG.seat));
    const sl = rigZ(r, RIG.seat);
    assert.ok(Math.hypot(sx - st.seat.x, sz - st.seat.z) < 1e-9 && sl > z0 + 0.2 && sl < z1 - 0.2, 'the seat in the rig');
    assert.equal(st.seat.h, RIG.hip);
    // (facing the rig's front: out toward the glass)
    const [fx, fz] = onSim(r.floor, r.lx - Math.sign(r.lx) * (RIG.w / 2 + 0.34), r.side * 5);
    const toward = Math.atan2(-(fx - st.x), -(fz - st.z));
    assert.ok(Math.abs(Math.atan2(Math.sin(toward - st.yaw), Math.cos(toward - st.yaw))) < 0.05, 'facing the way the rig faces');
    // (the camera from behind the seat over his head, onto the screens, inside the glass)
    const v = rigView(r);
    assert.ok(v.eye.y > y + 1 && v.eye.y < y + 1.5);
    assert.ok(Math.hypot(v.eye.x - v.at.x, v.eye.z - v.at.z) > 1.2);
  }
  const spots = GAME_SPOTS.filter((s) => s.game === 'sim');
  assert.equal(spots.length, RIGS.length);
  for (const s of spots) {
    const k = GAME_SPOTS.indexOf(s);
    assert.equal(s.tower, 'east');
    assert.ok(s.stand.seat);
    const p = cxPlaces(simY(s.floor) + 0.1).find((q) => q.id === `arcade:sim@${k}`);
    assert.ok(p && Math.hypot(p.x - s.stand.x, p.z - s.stand.z) < 1e-6, 'its prompt');
  }
  assert.equal(simFeet().length, RIGS.length);
});

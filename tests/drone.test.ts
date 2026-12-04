// The drone hangar and its race (drone.ts, docs/emporium-plan.md Phase 12): the hangar on the main tower's T17-19, the
// doors out of T17, the rings round the three towers clear of every solid, a bot that flies the course in time, the
// drone kept out of the towers and the bridges, the rings counted only the way they face, the points.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOX,
  DOOR,
  DRONE,
  FLOOR_Y,
  HANGAR_FLOORS,
  LAUNCH,
  LIMIT,
  RINGS,
  RING_R,
  collide,
  createDrone,
  doorOut,
  droneStand,
  droneView,
  hangarY,
  inHangar,
  launchPose,
  onHangar,
  raceScore,
  rules,
  stepDrone,
  through,
  type State,
} from '../src/scripts/city3d/drone';
import { HANGAR_DOOR, TOWERS } from '../src/scripts/city3d/complex';
import { cxFloor } from '../src/scripts/city3d/complexinside';
import { ZONE_STARTS, zoneOf } from '../src/scripts/city3d/complexplan';
import { GAME_FLOORS, GAME_SPOTS } from '../src/scripts/city3d/gamefloors';
import { ARCADE_IDS } from '../src/scripts/city3d/tycoon';
import { cabinet } from '../src/scripts/city3d/arcade';

const main = TOWERS.find((t) => t.id === 'main')!;
const STEP = 1 / 60;
const idle = { left: false, right: false, up: false, down: false, action: false, sink: false, pressed: false };

/** A bot: steers at a point just behind the next ring, then through it */
function fly(s: State, limit = 60 * 200) {
  let n = 0;
  while (s.phase !== 'over' && n++ < limit) {
    const g = RINGS[Math.min(s.next, RINGS.length - 1)];
    const along = (s.pos.x - g.at.x) * g.dir[0] + (s.pos.z - g.at.z) * g.dir[1];
    const lead = along < -2.5 ? -2 : 3;
    const [tx, tz] = [g.at.x + g.dir[0] * lead, g.at.z + g.dir[1] * lead];
    let d = Math.atan2(tx - s.pos.x, tz - s.pos.z) - s.yaw;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const dy = g.at.y - s.pos.y;
    stepDrone(s, { ...idle, left: d > 0.05, right: d < -0.05, up: Math.abs(d) < 0.9, action: dy > 0.2, sink: dy < -0.2 }, STEP);
  }
}

test('the hangar: T17-19, one zone, a game floor (no coming-soon spot), the game on the arcade card', () => {
  assert.deepEqual(HANGAR_FLOORS, [16, 17, 18]);
  assert.equal(LAUNCH, HANGAR_DOOR.floor);
  assert.ok(HANGAR_FLOORS.includes(LAUNCH));
  assert.ok(ZONE_STARTS.main.includes(HANGAR_FLOORS[0] + 1));
  assert.ok(HANGAR_FLOORS.every((i) => zoneOf('main', i) === zoneOf('main', HANGAR_FLOORS[0])));
  assert.notEqual(zoneOf('main', HANGAR_FLOORS[0] - 1), zoneOf('main', HANGAR_FLOORS[0]));
  for (const i of HANGAR_FLOORS) {
    assert.ok(GAME_FLOORS.main.includes(i));
    assert.equal(cxFloor(`main:t${i + 1}`).spot, null);
  }
  const spots = GAME_SPOTS.filter((g) => g.game === 'drone');
  assert.equal(spots.length, 1);
  assert.equal(spots[0].floor, LAUNCH);
  assert.deepEqual(spots[0].stand, droneStand());
  assert.ok((ARCADE_IDS as readonly string[]).includes('drone'));
  assert.equal(cabinet('drone').name, 'Ring Run');
});

test('the stand on the launch floor, the doors in front of him; the drone starts on the pad inside', () => {
  const st = droneStand();
  assert.equal(st.y, cxFloor(`main:t${LAUNCH + 1}`).y);
  assert.ok(inHangar(st.x, st.y + 0.5, st.z, 0.3));
  const { pos, yaw } = launchPose();
  assert.ok(inHangar(pos.x, pos.y, pos.z, 0.3));
  // (it faces the doors: out along the way out)
  const out = doorOut(3);
  const [dx, dz] = [out.x - pos.x, out.z - pos.z];
  assert.ok((Math.sin(yaw) * dx + Math.cos(yaw) * dz) / Math.hypot(dx, dz) > 0.95);
  // (resting where it starts, nothing moves it)
  const p = { ...pos };
  collide(p, { x: 0, y: 0, z: 0 });
  assert.ok(Math.hypot(p.x - pos.x, p.y - pos.y, p.z - pos.z) < 1e-9);
});

test('the rings: in the race\'s box, over the roofs, and nothing in the way of any of them', () => {
  assert.equal(RINGS.length, 16);
  for (const [k, g] of RINGS.entries()) {
    assert.ok(Math.abs(Math.hypot(...g.dir) - 1) < 1e-9, `ring ${k}'s way`);
    assert.ok(g.at.x > BOX[0] && g.at.x < BOX[2] && g.at.z > BOX[1] && g.at.z < BOX[3] && g.at.y < BOX[4], `ring ${k} in the box`);
    const atDoor = k === 0 || k === RINGS.length - 1;
    if (!atDoor) assert.ok(g.at.y > FLOOR_Y + RING_R, `ring ${k} over the roofs`);
    // (its middle and four points round it, in from its rim by the drone's size, stay where they are)
    const r = atDoor ? 0 : RING_R - DRONE.r;
    for (const [dx, dy, dz] of [[0, 0, 0], [0, r, 0], [0, -r, 0], [-g.dir[1] * r, 0, g.dir[0] * r], [g.dir[1] * r, 0, -g.dir[0] * r]]) {
      const p = { x: g.at.x + dx, y: g.at.y + dy, z: g.at.z + dz };
      const q = { ...p };
      collide(p, { x: 0, y: 0, z: 0 });
      assert.ok(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 1e-6, `ring ${k} clear at ${dx.toFixed(1)},${dy.toFixed(1)},${dz.toFixed(1)}`);
    }
  }
});

test('a bot flies the course: every ring in order, in good time, points by the time', () => {
  const s = createDrone(1);
  fly(s);
  assert.equal(s.phase, 'over');
  assert.equal(s.next, RINGS.length);
  assert.ok(s.time > 10 && s.time < LIMIT * 0.4, `finished in ${s.time.toFixed(1)} s`);
  assert.equal(rules.score(s), raceScore(s.time, RINGS.length));
  assert.ok(rules.score(s) > cabinet('drone').mark);
  assert.match(s.hud, /Finished/);
});

test('the doors: straight ahead from the pad it flies out through them and the first ring', () => {
  const s = createDrone(2);
  for (let n = 0; n < 60 * 3 && s.next === 0; n++) stepDrone(s, { ...idle, up: true }, STEP);
  assert.equal(s.next, 1);
  assert.ok(!inHangar(s.pos.x, s.pos.y, s.pos.z));
});

test('the hangar\'s walls, floor and ceiling hold it; out only through the doors\' opening', () => {
  const y0 = hangarY(LAUNCH);
  // (through the north face beside the doors: kept in)
  for (const lx of [-DOOR.w / 2 - 0.6, DOOR.w / 2 + 0.6, 4]) {
    const [x, z] = onHangar(LAUNCH, lx, -main.half - 0.3);
    const [ix, iz] = onHangar(LAUNCH, lx, -main.half + 0.6);
    const p = { x: ix, y: y0 + 0.6, z: iz };
    const v = { x: (x - ix) * 10, y: 0, z: (z - iz) * 10 };
    p.x = x;
    p.z = z;
    // (it was inside a moment ago: the room's walls push it back)
    const q = { x: ix + (x - ix) * 0.6, y: y0 + 0.6, z: iz + (z - iz) * 0.6 };
    collide(q, v);
    assert.ok(inHangar(q.x, q.y, q.z), `kept in at ${lx}`);
  }
  // (the floor and the ceiling)
  const [mx, mz] = onHangar(LAUNCH, 0, -2);
  const lo = { x: mx, y: y0 - 0.1, z: mz };
  collide(lo, { x: 0, y: -3, z: 0 });
  assert.ok(lo.y >= y0 + DRONE.r - 1e-9);
  const hi = { x: mx, y: y0 + main.fh - 0.05, z: mz };
  collide(hi, { x: 0, y: 3, z: 0 });
  assert.ok(hi.y <= y0 + main.fh - 0.15 - DRONE.r + 1e-9);
  // (the racks along the sides)
  const [rx, rz] = onHangar(LAUNCH, 5.8, 0);
  const rk = { x: rx, y: y0 + 0.6, z: rz };
  collide(rk, { x: 0, y: 0, z: 0 });
  assert.ok(Math.hypot(rk.x - rx, rk.z - rz) > 0.5);
});

test('the towers and the bridges: it never ends up inside one, from anywhere it\'s pushed', () => {
  for (const t of TOWERS) {
    for (const y of [20, 30, 38]) {
      const p = { x: t.cx + 0.4, y: y, z: t.cz - 0.3 };
      const v = { x: 0, y: 0, z: 0 };
      collide(p, v);
      const d = Math.max(Math.abs(p.x - t.cx), Math.abs(p.z - t.cz));
      assert.ok(d > t.half * 0.7, `${t.id} at ${y}: pushed out`);
    }
  }
  // (under the roofs' line away from the doors: lifted)
  const p = { x: 5, y: FLOOR_Y - 3, z: 50 };
  collide(p, { x: 0, y: -2, z: 0 });
  assert.equal(p.y, FLOOR_Y);
  // (out of the box: held in)
  const q = { x: BOX[2] + 5, y: 30, z: 30 };
  collide(q, { x: 3, y: 0, z: 0 });
  assert.equal(q.x, BOX[2]);
});

test('a ring counts only flown through the way it faces, inside its rim', () => {
  const g = RINGS[3];
  const a = { x: g.at.x - g.dir[0], y: g.at.y, z: g.at.z - g.dir[1] };
  const b = { x: g.at.x + g.dir[0], y: g.at.y, z: g.at.z + g.dir[1] };
  assert.ok(through(g, a, b));
  assert.ok(!through(g, b, a));
  const off = (o: typeof a) => ({ ...o, y: o.y + RING_R + 0.1 });
  assert.ok(!through(g, off(a), off(b)));
});

test('out of time: a hundred a ring got, then over; the hud says so', () => {
  const s = createDrone(3);
  for (let n = 0; n < 60 * (LIMIT + 3) && s.phase !== 'over'; n++) stepDrone(s, idle, STEP);
  assert.equal(s.phase, 'over');
  assert.equal(rules.score(s), 0);
  assert.equal(raceScore(null, 5), 500);
  assert.equal(raceScore(30, RINGS.length), 9000);
  assert.equal(raceScore(500, RINGS.length), 2000);
  assert.match(s.hud, /Out of time/);
});

test('the chase camera: behind and over it, kept in the hangar\'s room while it\'s inside', () => {
  const { pos, yaw } = launchPose();
  const v = droneView(pos, yaw);
  assert.ok(inHangar(v.eye.x, v.eye.y, v.eye.z, 0.2));
  const out = doorOut(10, 3);
  const w = droneView(out, yaw);
  assert.ok(w.eye.y > out.y);
  assert.ok(Math.sin(yaw) * (w.at.x - w.eye.x) + Math.cos(yaw) * (w.at.z - w.eye.z) > 0);
});

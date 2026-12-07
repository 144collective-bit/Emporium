// Inside the Emporium complex, walked (docs/emporium-plan.md Phase 4)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CX_DOORWAYS,
  CX_FLIGHTS,
  CX_FLOORS,
  GALLERY_FLOORS,
  cxFloor,
  cxFloorAt,
  cxWall,
  flightY,
  podY,
  roofY,
  setComplexOpen,
  toLocal,
  toWorld,
  towerY,
  zoneOf,
} from '../src/scripts/city3d/complexinside';
import { cxCameraAt } from '../src/scripts/city3d/complexplan';
import { ARRIVE_OUT, BRIDGE_REACH, CX_LIFTS, LIFT_LEVEL, cameraAt, cameraTop, clearOn, cxArrival, cxPlaces, cxStopAt, floorName, liftDoors, podiumCamera, zoneName } from '../src/scripts/city3d/complexlifts';
import { SLAB as S } from '../src/scripts/city3d/world';
import { BRIDGE, BRIDGES, MAIN_PODIUM, bridgeSpan, towerTurn, P2_H, PODIUMS, PODIUM_H, TOWERS, centreSolids, podiumSolids } from '../src/scripts/city3d/complex';

const R = 0.25;
const [MX, MZ] = [(MAIN_PODIUM[0] + MAIN_PODIUM[2]) / 2, (MAIN_PODIUM[1] + MAIN_PODIUM[3]) / 2];
/** Walk a line on the level `y`, the ground followed: the heights stood at, and whether anything stopped him */
function walk(a: [number, number], b: [number, number], y: number, step = 0.05) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
  let at = y;
  const ys: number[] = [];
  for (let k = 0; k <= n; k++) {
    const [x, z] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
    if (cxWall(x, z, at, R)) return { stopped: [x, z], ys, at };
    at = cxFloorAt(x, z, at) ?? 0.15;
    ys.push(at);
  }
  return { stopped: null, ys, at };
}

test('the floors: the main tower\'s 34 and the twins\' 22 each, their roofs, the podiums\' upper floors; every lift stops at all of its tower\'s', () => {
  const by = (t: string) => CX_LIFTS.find((l) => l.tower === t)!.stops;
  assert.equal(by('main').length, 3 + 34 + 1);
  assert.equal(by('west').length, 2 + 22 + 1);
  assert.equal(by('east').length, 2 + 22 + 1);
  assert.deepEqual(by('main').slice(0, 3), ['main:p1', 'main:p2', 'main:p3']);
  assert.equal(by('main').at(-1), 'main:roof');
  for (const t of TOWERS) {
    assert.ok(Math.abs(cxFloor(`${t.id}:t1`).y - towerY(t, 0)) < 1e-9);
    assert.ok(roofY(t) > towerY(t, t.floors - 1) + 1.4);
  }
  // Names: short (a number and a zone, 1-3 words), no prices, every tower floor in a zone
  for (const f of CX_FLOORS) assert.ok(floorName(f).split(' ').filter((w) => w !== '·' && !/^\d+$/.test(w)).length <= 3, floorName(f));
  assert.equal(zoneName(cxFloor('main:t1')), 'The Cabinets');
  assert.equal(zoneName(cxFloor('main:t34')), 'Sky deck');
  assert.equal(floorName(cxFloor('main:t8')), '8 · Bridge lounge');
  assert.equal(floorName(cxFloor('main:p1')), 'Grand hall');
  assert.equal(floorName(cxFloor('west:roof')), 'Roof');
  // (every zone named, the plan's count of them)
  for (const f of CX_FLOORS) if (f.index !== null) assert.ok(zoneName(f), f.id);
});

test('every lift door lets you out on its floor, clear, the ground under you the floor\'s', () => {
  for (const l of CX_LIFTS) {
    for (const id of l.stops) {
      const f = cxFloor(id);
      assert.ok(liftDoors(f).length > 0, `a lift door on ${id}`);
      const a = cxArrival(id);
      assert.ok(clearOn(f, a.x, a.z, 0.3), `${id}'s arrival clear`);
      assert.ok(Math.abs(cxFloorAt(a.x, a.z, a.y + 0.15)! - f.y) < 1e-6, `${id}'s floor under its arrival`);
      assert.ok(!cxWall(a.x, a.z, f.y, R), `${id}'s arrival not in a wall`);
      assert.equal(cxStopAt(l.tower, f.y), id);
    }
  }
});

test('a ride lets you out stepped out from the lift, facing out, the shaft behind you stopping the camera', () => {
  let full = 0;
  for (const f of CX_FLOORS) {
    const a = cxArrival(f.id);
    const [ux, uz] = [a.x - f.core.cx, a.z - f.core.cz];
    const out = Math.hypot(ux, uz) - f.core.r;
    // (out past the door's own spot: the full step but where a floor's flights hem the core in)
    assert.ok(out > 0.8 && out < ARRIVE_OUT + 1e-6, `${f.id} stepped out (${out.toFixed(2)})`);
    if (out > ARRIVE_OUT - 1e-6) full++;
    // (facing straight out: the camera's line behind him meets the core)
    const k = liftDoors(f).find((d) => Math.abs(Math.atan2(d.x - f.core.cx, d.z - f.core.cz) - Math.atan2(ux, uz)) < 1e-6);
    assert.ok(k && k.yaw === a.yaw, `${f.id} facing out of its door`);
    // (and everything between the door and there clear to walk)
    for (let s = 0; s <= 1; s += 0.1) assert.ok(clearOn(f, k.x + (a.x - k.x) * s, k.z + (a.z - k.z) * s, 0.3), `${f.id} clear from its door`);
    // (up a tower and on the roofs, the core's among the camera's boxes there, to the ceiling or the lift house's top)
    if (f.index !== null || f.id.endsWith(':roof')) {
      const core = cameraAt(a.x, a.z, f.y + 0.05).find((b) => b[0] <= f.core.cx - f.core.r + 1e-6 && b[2] >= f.core.cx + f.core.r - 1e-6 && b[1] <= f.core.cz - f.core.r + 1e-6 && b[3] >= f.core.cz + f.core.r - 1e-6 && b[4] - f.y > 1.4 && b[5] < f.y);
      assert.ok(core, `${f.id}: the shaft stops the camera`);
    }
  }
  assert.ok(full >= CX_FLOORS.length - 6, `the full step out on most floors (${full} of ${CX_FLOORS.length})`);
});

test('a lift\'s prompt is only on its floor, never halfway up a flight going past its doors', () => {
  for (const fl of CX_FLIGHTS) {
    const lx = (fl.b[0] + fl.b[1]) / 2;
    for (let t = 0.2; t <= 0.8; t += 0.05) {
      const [x, z] = toWorld(fl.cx, fl.cz, fl.th, lx, fl.b[2] + t * (fl.b[3] - fl.b[2]));
      const y = flightY(fl, x, z)!;
      if (y - fl.y0 < LIFT_LEVEL || fl.y1 - y < LIFT_LEVEL) continue;
      assert.ok(!cxPlaces(y).some((p) => p.id.startsWith('cx-lift') && Math.hypot(p.x - x, p.z - z) < 1), `${fl.lower} up to ${fl.upper}, ${t.toFixed(2)} up`);
    }
  }
  // (and still at every door, stood on the floor)
  for (const f of CX_FLOORS) for (const d of liftDoors(f)) assert.ok(cxPlaces(f.y).some((p) => p.id === `cx-lift:${f.tower}` && p.x === d.x && p.z === d.z), f.id);
});

test('the stairs: a flight between every two floors of a zone, walked up from the one to the other', () => {
  for (const t of TOWERS) {
    for (let i = 0; i < t.floors - 1; i++) {
      const has = CX_FLIGHTS.some((f) => f.lower === `${t.id}:t${i + 1}` && f.upper === `${t.id}:t${i + 2}`);
      assert.equal(has, zoneOf(t.id, i) === zoneOf(t.id, i + 1), `${t.id} ${i + 1} to ${i + 2}`);
    }
  }
  assert.ok(CX_FLIGHTS.some((f) => f.lower === 'main:p1' && f.upper === 'main:p2'));
  assert.ok(CX_FLIGHTS.some((f) => f.lower === 'main:p2' && f.upper === 'main:p3'));
  for (const f of CX_FLIGHTS) {
    const lx = (f.b[0] + f.b[1]) / 2;
    const from = toWorld(f.cx, f.cz, f.th, lx, f.b[2] - 0.5);
    const to = toWorld(f.cx, f.cz, f.th, lx, f.b[3] + 0.5);
    const lower = cxFloor(f.lower);
    const w = walk(from, to, lower.y);
    assert.equal(w.stopped, null, `up ${f.lower} to ${f.upper}: stopped at ${w.stopped}`);
    assert.ok(Math.abs(w.at - f.y1) < 1e-6, `${f.lower} to ${f.upper}: ends at ${w.at}, the floor at ${f.y1}`);
    for (let k = 1; k < w.ys.length; k++) assert.ok(w.ys[k] >= w.ys[k - 1] - 1e-9, 'never down on the way up');
    // and back down
    const d = walk(to, from, f.y1);
    assert.equal(d.stopped, null, `down ${f.upper} to ${f.lower}`);
    assert.ok(Math.abs(d.at - lower.y) < 1e-6);
    // (its height along it)
    assert.ok(Math.abs(flightY(f, ...toWorld(f.cx, f.cz, f.th, lx, f.b[3] - 1e-6))! - f.y1) < 1e-4);
  }
});

test('the stairs\' openings: the floor above stops you at its edge; the floor below at the flight\'s sides', () => {
  const f = CX_FLIGHTS.find((q) => q.lower === 'main:t1')!;
  const up = cxFloor(f.upper);
  const [x0, x1, , z1] = f.b;
  // From the floor above, across the opening's side
  const side = toWorld(f.cx, f.cz, f.th, x1 + 0.6, z1 - 0.6);
  assert.ok(walk(side, toWorld(f.cx, f.cz, f.th, (x0 + x1) / 2, z1 - 0.6), up.y).stopped);
  // From the floor below, under the flight's high end
  const below = toWorld(f.cx, f.cz, f.th, (x0 + x1) / 2, z1 + 0.8);
  assert.ok(walk(below, toWorld(f.cx, f.cz, f.th, (x0 + x1) / 2, z1 - 0.5), cxFloor(f.lower).y).stopped);
});

test('the grand hall walked into through its doors; its walls solid but there; the doors shut while the Emporium\'s closed', () => {
  const [, , , z1] = MAIN_PODIUM;
  for (const d of CX_DOORWAYS.filter((q) => q.face === 's')) {
    const w = walk([d.at, z1 + 1.2], [d.at, z1 - 2.5], 0.15);
    assert.equal(w.stopped, null);
    assert.ok(Math.abs(w.at - podY(0)) < 1e-6, 'on the grand hall\'s floor');
    // (no solid in the way)
    for (let z = z1 + 1; z > z1 - 2.5; z -= 0.1) assert.ok(!centreSolids().some((b) => d.at + R > b[0] && d.at - R < b[2] && z + R > b[1] && z - R < b[3]), `a solid in the door at ${z}`);
  }
  // Between the doors, a wall
  assert.ok(centreSolids().some((b) => MX + 1.2 > b[0] && MX + 1.2 < b[2] && z1 > b[1] - 0.01 && z1 < b[3] + 0.01 && b[4] === P2_H));
  setComplexOpen(false);
  assert.ok(walk([MX, z1 + 1.2], [MX, z1 - 2.5], 0.15).stopped, 'shut');
  setComplexOpen(true);
  // The towers aren't solid from the ground any more; the podiums to their first floor
  assert.ok(!centreSolids().some((b) => b[4] > PODIUM_H + 1));
  for (const b of podiumSolids()) assert.ok(b[4] <= P2_H + 1e-9 || b[2] - b[0] < 3.1, 'the bodies to the first floor, the cores up through');
});

test('the mezzanine, the galleries and the side podiums\' floors are one level, walked across; the core\'s bridge to its lifts', () => {
  const y = podY(1);
  for (const id of ['west', 'east'] as const) {
    const p = PODIUMS[id];
    const to: [number, number] = [id === 'west' ? p[2] - 2.5 : p[0] + 2.5, MZ];
    const from: [number, number] = [id === 'west' ? MAIN_PODIUM[0] + 1.5 : MAIN_PODIUM[2] - 1.5, MZ];
    const w = walk(from, to, y);
    assert.equal(w.stopped, null, `to the ${id} podium: stopped at ${w.stopped}`);
    assert.ok(w.ys.every((v) => Math.abs(v - y) < 0.2));
  }
  assert.equal(GALLERY_FLOORS.length, 2);
  // Off the mezzanine into the open hall: stopped
  assert.ok(walk([MX + 6.5, MZ], [MX + 4.5, MZ], y).stopped);
  // Along the core's bridge to its south door
  const a = cxArrival('main:p2');
  assert.ok(Math.abs(a.x - MX) < 1e-6 && a.z > MZ);
  assert.equal(walk([MX, MZ + 7], [a.x, a.z], y).stopped, null);
});

test('the towers\' floors: their glass and cores stop you; the sky bridges walked from tower to tower', () => {
  const t = TOWERS[0];
  const f = cxFloor('main:t20');
  const [ex, ez] = toWorld(t.cx, t.cz, f.turn, 0, -(t.half - 0.1));
  assert.ok(cxWall(ex, ez, f.y, R), 'the glass');
  assert.ok(cxWall(t.cx + t.half * 0.24 + 0.15, t.cz, f.y, R), 'the core');
  assert.ok(!cxWall(...toWorld(t.cx, t.cz, f.turn, 0, -3), f.y, R), 'the floor');
  for (const br of BRIDGES) {
    const twin = TOWERS.find((q) => q.id === br.twin)!;
    const y = towerY(t, br.floor);
    for (const s of [-1, 1]) {
      const z = br.z + s * 1.1;
      const w = walk([t.cx + Math.sign(twin.cx - t.cx) * 2.5, z], [twin.cx - Math.sign(twin.cx - t.cx) * 1.6, z], y);
      assert.equal(w.stopped, null, `the bridge to the ${br.twin} at ${br.floor + 1}: stopped at ${w.stopped}`);
    }
  }
  // (the walk camera kept under a bridge's low roof out between the towers; not inside them)
  const br = BRIDGES[0];
  const twin = TOWERS.find((q) => q.id === br.twin)!;
  const yb = towerY(t, br.floor);
  const top = cameraTop((t.cx + twin.cx) / 2, br.z + 1.1, yb);
  assert.ok(top !== null && top > yb + 0.85 && top < yb + 1.2, `under the roof (${top})`);
  assert.equal(cameraTop(t.cx - 3, br.z + 1.1, yb), null);
  // (on the bridge floors only: a floor up, the glass)
  const up = towerY(t, BRIDGES[0].floor + 1);
  assert.ok(walk([t.cx - 3, BRIDGES[0].z + 1.1], [t.cx - 9, BRIDGES[0].z + 1.1], up).stopped);
});

test('the sky bridges: drawn from face to face, the camera under their roofs by their doors and out through them', () => {
  const inside = (id: string, i: number, x: number, z: number) => {
    const t = TOWERS.find((q) => q.id === id)!;
    const [lx, lz] = toLocal(t.cx, t.cz, towerTurn(t, i), x, z);
    return Math.abs(lx) <= t.half && Math.abs(lz) <= t.half;
  };
  for (const br of BRIDGES) {
    const twin = TOWERS.find((q) => q.id === br.twin)!;
    const [wid, eid] = twin.cx < TOWERS[0].cx ? [twin.id, 'main'] : ['main', twin.id];
    const y = S + br.y;
    for (const sd of [-1, 1] as const) {
      const { za, zb, w, e } = bridgeSpan(br, sd);
      assert.ok(Math.abs(zb - za - BRIDGE.w) < 1e-9);
      // (each end on its tower's face: just in, inside it; just out, not)
      for (let zz = za; zz <= zb + 1e-9; zz += BRIDGE.w / 10) {
        assert.ok(inside(wid, br.floor, w(zz) - 0.03, zz) && !inside(wid, br.floor, w(zz) + 0.03, zz), `${br.twin} ${br.floor + 1}: its western end on the face`);
        assert.ok(inside(eid, br.floor, e(zz) + 0.03, zz) && !inside(eid, br.floor, e(zz) - 0.03, zz), `${br.twin} ${br.floor + 1}: its eastern end on the face`);
      }
      const z = (za + zb) / 2;
      const [x0, x1] = [w(z), e(z)];
      // (the camera held under the roof all along it and in either tower by its door; not deep inside)
      for (let x = x0 - BRIDGE_REACH + 0.6; x < x1 + BRIDGE_REACH - 0.6; x += 0.25) {
        const top = cameraTop(x, z, y);
        assert.ok(top !== null && top < y + BRIDGE.h - 0.1, `${br.twin} ${br.floor + 1} at ${x.toFixed(2)}: under the roof`);
      }
      assert.equal(cameraTop(x0 - BRIDGE_REACH - 0.5, z, y), null);
      assert.equal(cameraTop(x1 + BRIDGE_REACH + 0.5, z, y), null);
      // (stood in a tower by the door, the camera behind him has the door's width to go out through, its glass's boxes
      // cut round it: never one stood in the door)
      for (const [from, dir] of [[x0 - 0.6, 1], [x1 + 0.6, -1]] as const) {
        const boxes = cameraAt(from, z, y);
        for (let s = 0; s <= 1.6; s += 0.05) {
          const [px, pz, py] = [from + dir * s, z, y + 1.0];
          const hit = boxes.find((b) => px > b[0] - 0.18 && px < b[2] + 0.18 && pz > b[1] - 0.18 && pz < b[3] + 0.18 && py > (b[5] ?? 0) && py < b[4] + 0.15);
          assert.ok(!hit, `${br.twin} ${br.floor + 1} side ${sd}: out through the door at ${s.toFixed(2)} (${hit?.map((v) => v.toFixed(2))})`);
        }
      }
    }
  }
});

test('the roofs: walked round the crown, railed', () => {
  for (const t of TOWERS) {
    const f = cxFloor(`${t.id}:roof`);
    const a = cxArrival(f.id);
    assert.ok(Math.abs(a.y + 0.15 - f.y) < 1e-6);
    const [ex, ez] = toWorld(t.cx, t.cz, f.turn, t.half - 0.1, 0);
    assert.ok(cxWall(ex, ez, f.y, R), 'the rail');
    const [lx, lz] = toLocal(t.cx, t.cz, f.turn, a.x, a.z);
    assert.ok(Math.abs(lx) < t.half && Math.abs(lz) < t.half);
  }
});

test('the prompts: the lifts\' doors and the zones\' coming-soon spots on every floor but the hall of fame\'s; the camera\'s glass and ceiling up a tower', () => {
  for (const f of CX_FLOORS) {
    const here = cxPlaces(f.y).filter((p) => cxFloorAt(p.x, p.z, f.y + 0.1) !== null);
    assert.ok(here.some((p) => p.id === `cx-lift:${f.tower}` && p.label === 'Lift'), `a lift on ${f.id}`);
    // (but the hall of fame's floors, 14 and 15 of the main tower: its boards and cases there, tests/halloffame.test.ts)
    if (f.index !== null && f.spot) {
      const soon = here.find((p) => p.id === `cx-soon:${f.id}`);
      assert.ok(soon && soon.label === zoneName(f), `${f.id}'s spot`);
      assert.ok(clearOn(f, soon.x, soon.z, 0.3), `${f.id}'s spot clear`);
    }
  }
  const f = cxFloor('main:t12');
  const t = TOWERS[0];
  const boxes = cxCameraAt(...toWorld(t.cx, t.cz, f.turn, 0, -3), f.y);
  assert.ok(boxes.length > 20 && boxes.some((b) => b[5] > f.y + 1.3), 'glass and a ceiling');
  assert.equal(cxCameraAt(MX, MAIN_PODIUM[3] + 3, 0.15).length, 0);
  // The podiums', the galleries' and the bridges': overhead, boxes with a bottom; near the grand hall, some
  for (const c of podiumCamera()) assert.ok(c[5] > 1.5 && c[4] > c[5]);
  assert.ok(cxCameraAt(MX, MZ, 0.4).length > 5);
});

import { SOLIDS } from '../src/scripts/city3d/solids';
import { solidStops } from '../src/scripts/city3d/complexplan';
import { onFloor } from '../src/scripts/city3d/complexinside';
test("up on the complex's floors no solid of the city's holds him: the side podiums' bodies are under his feet (he was taken for stuck, and walked out through the twins' glass)", () => {
  const R = 0.17;
  const bad: string[] = [];
  for (const f of CX_FLOORS) {
    let n = 0;
    const xs = f.areas.flatMap((a) => (a.k === 'rr' ? [a.rect[0], a.rect[2]] : []));
    const zs = f.areas.flatMap((a) => (a.k === 'rr' ? [a.rect[1], a.rect[3]] : []));
    const [x0, x1, z0, z1] = xs.length ? [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] : [-1e9, -1e9, 0, 0];
    const tower = TOWERS.find((t) => t.id === f.tower)!;
    const [a0, a1, b0, b1] = f.id.includes(':p') ? [x0, x1, z0, z1] : [tower.cx - tower.half * 1.5, tower.cx + tower.half * 1.5, tower.cz - tower.half * 1.5, tower.cz + tower.half * 1.5];
    for (let x = a0; x <= a1; x += 0.37)
      for (let z = b0; z <= b1; z += 0.37) {
        if (!onFloor(f, x, z) || cxWall(x, z, f.y, R)) continue;
        n++;
        const hit = SOLIDS.find((b) => x > b[0] - R && x < b[2] + R && z > b[1] - R && z < b[3] + R && solidStops(b, x, z, f.y));
        // (the grand hall at street level: its walls are the city's solids, complex.ts `centreSolids()`, and stop him)
        if (hit && f.id !== 'main:p1') bad.push(`${f.id} ${x.toFixed(2)},${z.toFixed(2)} in [${hit.map((v) => v.toFixed(1))}]`);
      }
    assert.ok(n > 10, `${f.id}: walked`);
  }
  assert.deepEqual(bad.slice(0, 8), [], `${bad.length} spots`);
  // (out in the city every solid stops him, whatever his height)
  assert.ok(solidStops([0, 0, 1, 1, 0.4], 0.5, 0.5 - 500, 3));
});

import { BEAM_DEEP, freeFeet } from '../src/scripts/city3d/freerun';
import { cxDuck as cxDuckAt, cxStuckStep, towerY as tY } from '../src/scripts/city3d/complexplan';
test("under a free-run beam he's down (walk.ts puts him down there, however he came); stuck, he never steps off his floor", () => {
  const main = TOWERS.find((t) => t.id === 'main')!;
  const beams = freeFeet('beam');
  assert.ok(beams.length > 0);
  for (const p of beams) {
    const [x, z] = toWorld(main.cx, main.cz, towerTurn(main, p.floor), (p.b[0] + p.b[2]) / 2, (p.b[1] + p.b[3]) / 2);
    const y = tY(main, p.floor);
    assert.ok(cxDuckAt(x, z, y, 0.17), `under the beam on floor ${p.floor}`);
    // (and stuck there, a step along the floor under it is his to take)
    assert.ok(cxStuckStep(x + 0.02, z, y), `a step on floor ${p.floor}`);
    // (the camera's boxes hold the beam, underside to top, in pieces no wider than a tower's turn makes them: crouched
    // under it, the camera comes in under it, not over it with the beam between it and him)
    const mid = y + p.h + BEAM_DEEP / 2;
    const held = cameraAt(x, z, y).filter((b) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && mid <= b[4] && mid >= b[5]);
    assert.ok(held.some((b) => b[4] - b[5] < 0.2 && b[2] - b[0] < 1 && b[3] - b[1] < 1), `the camera's box round the beam on floor ${p.floor}`);
  }
  // (the fourth walk's fall: off the floor's edge into the open column at main:t22, and out through the glass)
  for (const i of [10, 20, 21, 22, 30]) {
    const y = tY(main, i);
    const f = CX_FLOORS.find((q) => q.id === `main:t${i}`)!;
    let on = 0;
    let off = 0;
    for (let x = main.cx - main.half * 1.3; x <= main.cx + main.half * 1.3; x += 0.29)
      for (let z = main.cz - main.half * 1.3; z <= main.cz + main.half * 1.3; z += 0.29) {
        const fl = cxFloorAt(x, z, y + 0.3);
        if (onFloor(f, x, z) && fl !== null && Math.abs(fl - y) < 0.05) {
          on++;
          assert.ok(cxStuckStep(x, z, y), `on main:t${i} at ${x.toFixed(2)},${z.toFixed(2)}`);
        } else if (fl === null || fl < y - 0.5) {
          off++;
          assert.ok(!cxStuckStep(x, z, y), `off main:t${i} at ${x.toFixed(2)},${z.toFixed(2)}`);
        }
      }
    assert.ok(on > 100 && off > 20, `main:t${i}: ${on} on, ${off} off`);
  }
});

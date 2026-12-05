// The towers' top floors, laid out (docs/emporium-plan.md Phase 14): the studio, the club, the lounges, the deck
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CX_FLIGHTS, cxFloor, cxFloorAt, cxWall, toLocal } from '../src/scripts/city3d/complexinside';
import { cxPlaces, liftDoors } from '../src/scripts/city3d/complexlifts';
import { cxSeat } from '../src/scripts/city3d/complexplan';
import { TOWERS } from '../src/scripts/city3d/complex';
import { BOOTH_FLOOR, CHAIR, CHAIRS, CLUB, CLUB_FLOOR, DECK_FLOORS, DECK_GLASS, DECK_VOIDS, JUICES, LOUNGE_FLOORS, SKY_FLOORS, SKY_SPOTS, STUDIO, STUDIO_FLOOR, chairFoot, juiceFor, loungeLook, onSky, skyFeet, skySeat, skyTurn, skyY, studioView, boothView, type TowerId } from '../src/scripts/city3d/skyfloors';

const TS: TowerId[] = ['main', 'west', 'east'];
const fid = (t: TowerId, i: number) => `${t}:t${i + 1}`;
const tw = (t: TowerId) => TOWERS.find((q) => q.id === t)!;
const STAND = 0.33;

test('the floors: the studio on T23, the club on T24, lounges up to T31 and the twins\' T17-22, the deck T32-34; no coming-soon spot', () => {
  assert.equal(STUDIO_FLOOR, 22);
  assert.equal(CLUB_FLOOR, 23);
  assert.deepEqual(LOUNGE_FLOORS.main, [24, 25, 26, 27, 28, 29, 30]);
  assert.deepEqual(DECK_FLOORS, [31, 32, 33]);
  for (const t of TS) for (const i of SKY_FLOORS[t]) assert.equal(cxFloor(fid(t, i)).spot, null, `${t} ${i}`);
  assert.deepEqual(LOUNGE_FLOORS.west, [16, 17, 18, 19, 20, 21]);
  // (each floor's look the next's different, a juice of the made-up list)
  for (const t of TS) for (const i of LOUNGE_FLOORS[t].slice(1)) assert.notEqual(loungeLook(t, i).name, loungeLook(t, i - 1).name);
  for (const t of TS) for (const i of LOUNGE_FLOORS[t]) assert.ok((JUICES as readonly string[]).includes(juiceFor(t, i)));
});

test('everything stands on the plate, clear of the core, the lift doors, the stairs and each other', () => {
  for (const t of TS) {
    const feet = skyFeet(t);
    for (const q of feet) {
      const f = cxFloor(fid(t, q.floor));
      const [x0, z0, x1, z1] = q.b;
      assert.ok(Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) <= tw(t).half - 0.18 + 1e-9, `${t} ${q.floor} on the plate ${q.b}`);
      for (const [lx, lz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]]) {
        const [x, z] = onSky(t, q.floor, lx, lz);
        assert.ok(Math.hypot(x - f.core.cx, z - f.core.cz) > f.core.r + 0.5, `${t} ${q.floor} clear of the core`);
        for (const d of liftDoors(f)) assert.ok(Math.hypot(x - d.x, z - d.z) > 0.7, `${t} ${q.floor} clear of a lift door`);
        for (const fl of CX_FLIGHTS.filter((o) => o.lower === f.id || o.upper === f.id)) {
          const [sx, sz] = toLocal(fl.cx, fl.cz, fl.th, x, z);
          assert.ok(!(sx > fl.b[0] - 0.4 && sx < fl.b[1] + 0.4 && sz > fl.b[2] - 0.4 && sz < fl.b[3] + 0.4), `${t} ${q.floor} clear of the stairs`);
        }
        // (off the deck's drop)
        for (const v of DECK_VOIDS.filter((o) => t === 'main' && o.floor === q.floor)) assert.ok(!(lx > v.b[0] - 0.3 && lx < v.b[2] + 0.3 && lz > v.b[1] - 0.3 && lz < v.b[3] + 0.3), 'off the drop');
      }
    }
    for (const a of feet)
      for (const b of feet) {
        if (a === b || a.floor !== b.floor) continue;
        const [p, q] = [a.b, b.b];
        assert.ok(p[2] <= q[0] + 1e-9 || q[2] <= p[0] + 1e-9 || p[3] <= q[1] + 1e-9 || q[3] <= p[1] + 1e-9, `${t} ${a.floor} apart ${p} ${q}`);
      }
  }
});

test('every prompt\'s spot is clear, on its floor, offered there; the studio\'s and the booth\'s cameras inside the glass', () => {
  for (const s of SKY_SPOTS) {
    const y = skyY(s.tower, s.floor);
    assert.ok(!cxWall(s.stand.x, s.stand.z, y + 0.1, 0.2), `${s.id} clear`);
    assert.ok(Math.abs((cxFloorAt(s.stand.x, s.stand.z, y + 0.1) ?? -1) - y) < 1e-6, `${s.id} on its floor`);
    const p = cxPlaces(y + 0.1).find((q) => q.id === s.id);
    assert.ok(p && Math.hypot(p.x - s.stand.x, p.z - s.stand.z) < 1e-6, `${s.id} offered`);
  }
  assert.equal(SKY_SPOTS.filter((s) => s.id.startsWith('juice:')).length, 1 + LOUNGE_FLOORS.main.length + LOUNGE_FLOORS.west.length * 2);
  const m = tw('main');
  for (const v of [studioView(), boothView()]) {
    for (const p of [v.eye, v.at]) assert.ok(Math.max(...toLocal(m.cx, m.cz, 0, p.x, p.z).map(Math.abs)) < Math.hypot(m.half, m.half));
    assert.ok(Math.hypot(v.eye.x - v.at.x, v.eye.z - v.at.z) > 1.5);
  }
  // (the studio's mark on its paper, the dance spot on the dance floor)
  assert.ok(STUDIO.mark[1] > STUDIO.paper && STUDIO.mark[1] < STUDIO.wall[1]);
  assert.ok(CLUB.dance[1] > CLUB.floor[1] && CLUB.dance[1] < CLUB.floor[3]);
});

test('the armchairs: sat on from in front, facing out at the glass; their backs stop you', () => {
  for (const c of CHAIRS) {
    const y = skyY(c.tower, c.floor);
    const [x, z] = onSky(c.tower, c.floor, c.x + Math.sin(c.ry) * STAND, c.z + Math.cos(c.ry) * STAND);
    assert.ok(!cxWall(x, z, y + 0.1, 0.17), `${c.tower} ${c.floor} his spot clear`);
    assert.ok(Math.abs((cxFloorAt(x, z, y + 0.1) ?? -1) - y) < 1e-6, 'on the floor');
    const got = cxSeat(x, z, y + 0.05, STAND);
    const [wx, wz] = onSky(c.tower, c.floor, c.x, c.z);
    assert.ok(got && Math.hypot(got.x - wx, got.z - wz) < 1e-9, 'the hook finds it');
    assert.equal(got!.h, CHAIR.hip);
    // (facing out: the way it faces points at the glass, away from the middle)
    assert.ok(Math.sin(c.ry) * c.x + Math.cos(c.ry) * c.z > 0, 'facing out');
    assert.equal(skySeat(x, z, y + 0.8, STAND), null, 'not from between floors');
    const [fx0, fz0, fx1, fz1] = chairFoot(c);
    const [bx, bz] = onSky(c.tower, c.floor, (fx0 + fx1) / 2, (fz0 + fz1) / 2);
    assert.ok(cxWall(bx + 0.001, bz + 0.001, y + 0.1, 0.05) || cxWall(bx, bz, y + 0.1, 0.2), 'its back stops you');
  }
});

test('the deck: the glass floor walked on, the openings under it in the floors below, railed', () => {
  const m = tw('main');
  const [x0, z0, x1, z1] = DECK_GLASS.b;
  const y = skyY('main', DECK_GLASS.floor);
  const [gx, gz] = onSky('main', DECK_GLASS.floor, (x0 + x1) / 2, (z0 + z1) / 2);
  assert.ok(Math.abs((cxFloorAt(gx, gz, y + 0.1) ?? -1) - y) < 1e-6, 'the glass is a floor');
  assert.equal(DECK_VOIDS.length, 2);
  for (const v of DECK_VOIDS) {
    const vy = skyY('main', v.floor);
    // (the glass's middle is over the opening on each floor below: open there, and a wall to walk into)
    assert.notEqual(cxFloorAt(gx, gz, vy + 0.1), vy);
    const [ex, ez] = onSky('main', v.floor, (v.b[0] + v.b[2]) / 2, v.b[1] + 0.05);
    assert.ok(cxWall(ex, ez, vy + 0.1, 0.2), 'railed');
    // (the opening wider than the glass over it, so the drop's seen whole)
    for (const [lx, lz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
      const [wx, wz] = onSky('main', DECK_GLASS.floor, lx, lz);
      const [px, pz] = toLocal(m.cx, m.cz, skyTurn('main', v.floor), wx, wz);
      assert.ok(px > v.b[0] && px < v.b[2] && pz > v.b[1] && pz < v.b[3], 'under the glass');
    }
  }
  assert.ok(BOOTH_FLOOR === 31);
});

// The lifts' pickers say what's on each floor (complexlifts.ts `floorName()`): every lounge floor "Sky lounges", the
// studio's and the club's "Studio and club", the deck's "Sky deck" (the main tower's T25, a lounge in the studio and
// club's zone, was called "Studio and club")
test("the lifts' pickers name the top floors for what's on them", async () => {
  const { floorName } = await import('../src/scripts/city3d/complexlifts');
  const { cxFloor } = await import('../src/scripts/city3d/complexinside');
  const name = (t: TowerId, i: number) => floorName(cxFloor(`${t}:t${i + 1}`));
  for (const t of ['main', 'west', 'east'] as const) for (const i of LOUNGE_FLOORS[t]) assert.equal(name(t, i), `${i + 1} · Sky lounges`);
  for (const i of [STUDIO_FLOOR, CLUB_FLOOR]) assert.equal(name('main', i), `${i + 1} · Studio and club`);
  for (const i of DECK_FLOORS) assert.equal(name('main', i), `${i + 1} · Sky deck`);
});

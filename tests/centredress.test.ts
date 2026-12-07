// The community centre done up (centredress.ts; docs/centre-plan.md, the owner's ask): glazed where the plywood was,
// its windows on its walls, under its eaves and apart; the sign over the door under the eaves, the canopy over the
// door and the lamp under it over everyone's heads; its name made up, no number; the forecourt the front garden's
// width and depth, the way in to the door clear; the rack, bench, planters and board on the forecourt or the wall,
// apart and off the windows; the mural on the wall with no windows, inside its ground; the bins round the back; its
// people on the forecourt, out of every solid, by day into the evening; the walker between the door and the rack.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CENTRE, COMMUNITY_CENTRE, COUNCIL_SOLIDS } from '../src/scripts/city3d/council';
import {
  BENCH,
  BINS,
  BIN_SIZE,
  BOARD,
  CANOPY,
  CENTRE_DRESS_SOLIDS,
  CENTRE_IDLE,
  CENTRE_MOVERS,
  DEPTH,
  DOOR,
  EAVES,
  FORECOURT,
  FRONT_WINDOWS,
  HALF_W,
  HALL,
  HALL_NAME,
  HOOP,
  HOOPS,
  LAMP,
  MURAL_SHAPES,
  MURAL_SIDE,
  PLANTERS,
  PLANTER_R,
  SIDE_WINDOWS,
  SIGN,
  WALK_LEN,
  WAY_IN,
  heading,
  walkAt,
  world,
  type Opening,
} from '../src/scripts/city3d/centredress';
import { moment } from '../src/scripts/city3d/parklife';
import type { Pt } from '../src/scripts/city3d/south';

const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;
/** A world point in the hall's frame */
function local(x: number, z: number): Pt {
  const [nx, nz] = HALL.face;
  const [dx, dz] = [x - HALL.at[0], z - HALL.at[1]];
  return [dx * nz - dz * nx, dx * nx + dz * nz];
}
const inBox = (b: readonly number[], x: number, z: number, m = 0) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
const SOLID = [...COUNCIL_SOLIDS, ...CENTRE_DRESS_SOLIDS];
const span = (o: Opening): [number, number] => [o.u - o.w / 2, o.u + o.w / 2];
const apart = (a: [number, number], b: [number, number], gap: number) => a[1] + gap <= b[0] || b[1] + gap <= a[0];

test("a hall laid, the frame the lot's own", () => {
  assert.ok(COMMUNITY_CENTRE, 'no community centre in this world');
  assert.equal(HALL, COMMUNITY_CENTRE);
  const [x0, z0] = world(0, 0);
  assert.ok(near(x0, HALL.at[0]) && near(z0, HALL.at[1]));
  const [x1, z1] = world(0, 1);
  assert.ok(near(x1 - x0, HALL.face[0]) && near(z1 - z0, HALL.face[1]), 'z not out of the front');
  const [x2, z2] = world(1, 0);
  assert.ok(near(x2 - x0, HALL.face[1]) && near(z2 - z0, -HALL.face[0]), 'x not across the front');
  const [lx, lz] = local(...world(2.5, -3));
  assert.ok(near(lx, 2.5) && near(lz, -3));
  assert.ok(near(heading(0), Math.atan2(HALL.face[0], HALL.face[1])), 'heading 0 not out of the front');
  assert.ok(near(heading(Math.PI / 2), Math.atan2(HALL.face[1], -HALL.face[0])), 'heading PI / 2 not towards +x');
});

test('glazed where the plywood was: the windows and door on the front, apart, under the eaves', () => {
  assert.deepEqual(
    FRONT_WINDOWS.map((o) => o.u),
    [-4.5, -2.5, 2.5, 4.5],
  );
  const all = [...FRONT_WINDOWS, DOOR];
  for (const o of all) {
    const [a, b] = span(o);
    assert.ok(a > -HALF_W + 0.3 && b < HALF_W - 0.3, `an opening off the front at ${o.u}`);
    assert.ok(o.y0 >= 0 && o.y1 < EAVES - 0.5, `an opening up into the eaves at ${o.u}`);
  }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(apart(span(all[i]), span(all[j]), 0.3), `openings ${i} and ${j} touching`);
  assert.ok(DOOR.y0 < 0.1 && DOOR.y1 > 2, 'a door you can walk through');
  for (const o of SIDE_WINDOWS) {
    const [a, b] = span(o);
    assert.ok(a > 0.3 && b < DEPTH - 0.3, `a side window off its wall at ${o.u}`);
    assert.ok(o.y1 < EAVES - 0.5);
  }
  assert.ok(apart(span(SIDE_WINDOWS[0]), span(SIDE_WINDOWS[1]), 0.3));
});

test('the sign over the door under the eaves; the canopy over the door; the lamp under it, over heads', () => {
  assert.ok(SIGN.y0 > CANOPY.y + 0.08 && SIGN.y1 + 0.05 < EAVES - 0.025, 'the sign not between the canopy and the eaves');
  assert.ok(SIGN.w / 2 < HALF_W - 0.5 && SIGN.w > DOOR.w, 'the sign off the front or narrower than the door');
  assert.ok(CANOPY.y > DOOR.y1 + 0.05 && CANOPY.w > DOOR.w + 0.4 && CANOPY.out > 0.8, 'the canopy not over the door');
  assert.ok(LAMP.y > 2.1 && LAMP.y < CANOPY.y && LAMP.z < CANOPY.out, 'the lamp not under the canopy, over heads');
  assert.match(HALL_NAME, /^[A-Z ]+$/, 'a name with a number or a mark in it');
});

test('the forecourt is the front garden, the way in to the door clear', () => {
  assert.ok(near(FORECOURT.x0, -HALF_W) && near(FORECOURT.x1, HALF_W) && near(FORECOURT.z1, CENTRE.front));
  assert.ok(FORECOURT.top > 0 && FORECOURT.top < 0.05, 'the forecourt not level with the floor');
  assert.ok(WAY_IN.x0 < -DOOR.w / 2 && WAY_IN.x1 > DOOR.w / 2 && near(WAY_IN.z1, CENTRE.front));
  const inWay = ([x, z]: Pt, m: number) => x > WAY_IN.x0 - m && x < WAY_IN.x1 + m && z > WAY_IN.z0 - m && z < WAY_IN.z1 + m;
  for (const p of [...HOOPS, ...PLANTERS, [BENCH.x, BENCH.z] as Pt]) assert.ok(!inWay(p, 0.5), `${p} in the way in`);
  for (const c of CENTRE_IDLE) assert.ok(!inWay(local(c.x, c.z), 0.2), 'someone stood in the way in');
  // (the solids' boxes, square to the world, off the door's lane at its middle)
  for (let z = 0.3; z < CENTRE.front; z += 0.3) {
    const [x, wz] = world(0, z);
    for (const s of CENTRE_DRESS_SOLIDS) assert.ok(!inBox(s, x, wz), `a solid across the door at ${z.toFixed(1)}`);
  }
});

test('the rack, bench, planters and board on the forecourt or the wall, apart, off the windows', () => {
  const inCourt = ([x, z]: Pt, r: number) => x - r > FORECOURT.x0 && x + r < FORECOURT.x1 && z - r > 0 && z + r < FORECOURT.z1;
  for (const p of HOOPS) assert.ok(inCourt(p, HOOP.len / 2), `a hoop off the forecourt at ${p}`);
  for (const p of PLANTERS) assert.ok(inCourt(p, PLANTER_R), `a planter off the forecourt at ${p}`);
  assert.ok(BENCH.x - BENCH.w / 2 > FORECOURT.x0 && BENCH.x + BENCH.w / 2 < FORECOURT.x1 && BENCH.z - BENCH.d / 2 > 0 && BENCH.z + BENCH.d / 2 < FORECOURT.z1, 'the bench off the forecourt');
  // (rough footprints across the front, none touching)
  const feet: [number, number][] = [
    [HOOPS[0][0] - 0.1, HOOPS.at(-1)![0] + 0.1],
    [BENCH.x - BENCH.w / 2, BENCH.x + BENCH.w / 2],
    ...PLANTERS.map(([x]): [number, number] => [x - PLANTER_R, x + PLANTER_R]),
  ];
  for (let i = 0; i < feet.length; i++) for (let j = i + 1; j < feet.length; j++) assert.ok(apart(feet[i], feet[j], 0.05), `pieces ${i} and ${j} touching`);
  // The bench's back under a window's sill (0.8 under 0.84)
  const under = FRONT_WINDOWS.find((o) => Math.abs(o.u - BENCH.x) < 0.3);
  assert.ok(under && BENCH.seat + 0.34 < under.y0 - 0.06, 'the bench not under a window, or over its sill');
  // The board on the wall between the door and the next window
  const board: [number, number] = [BOARD.u - BOARD.w / 2 - 0.04, BOARD.u + BOARD.w / 2 + 0.04];
  for (const o of [...FRONT_WINDOWS, DOOR]) assert.ok(apart(board, [o.u - o.w / 2 - 0.04, o.u + o.w / 2 + 0.04], 0.005), `the board over the opening at ${o.u}`);
  assert.ok(BOARD.y0 > 0.8 && BOARD.y1 < 2.1, 'the board out of reach');
});

test('the mural on the wall with no windows, inside its ground; the bins round the back', () => {
  assert.ok(MURAL_SIDE === -1 || MURAL_SIDE === 1);
  // (the side windows go on the other side: centredress3d.ts)
  for (const s of MURAL_SHAPES) {
    // (a wave runs `r` either way along the wall's foot, its top 0.2 over `v`)
    const r = s.kind === 'wave' ? 0 : s.r;
    assert.ok(s.u - s.r >= 0.3 - 1e-9 && s.u + s.r <= 6.7 + 1e-9, `a shape off the mural's ground at ${s.u}`);
    assert.ok(s.v - r >= 0.25 && s.v + (s.kind === 'wave' ? 0.2 : r) <= 2.75, `a shape off the mural's ground at ${s.v}`);
    assert.match(s.colour, /^#[0-9a-f]{6}$/);
  }
  assert.ok(new Set(MURAL_SHAPES.map((s) => s.colour)).size >= 4, 'a dull mural');
  for (const [x, z] of BINS) {
    assert.ok(z + BIN_SIZE.d / 2 < -DEPTH && z - BIN_SIZE.d / 2 > -DEPTH - CENTRE.rear, 'a bin off the back');
    assert.ok(Math.abs(x) + BIN_SIZE.w / 2 < HALF_W, 'a bin round the side');
  }
});

test('its people on the forecourt, out of every solid, by day into the evening', () => {
  assert.ok(CENTRE_IDLE.length >= 5);
  for (const c of CENTRE_IDLE) {
    const [x, z] = local(c.x, c.z);
    assert.ok(x > FORECOURT.x0 + 0.2 && x < FORECOURT.x1 - 0.2 && z > 0.3 && z < FORECOURT.z1 - 0.2, `someone off the forecourt at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    if (c.act !== 'sit') for (const s of SOLID) assert.ok(!inBox(s, c.x, c.z, 0.15), `someone in a solid at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.ok(c.when?.(10) && c.when(20) && !c.when(8) && !c.when(22), 'someone there out of hours');
    assert.ok(c.y !== undefined && c.y > HALL.base && c.y < HALL.base + 0.6);
  }
  assert.equal(CENTRE_IDLE.filter((c) => c.act === 'sit').length, 1, 'one on the bench');
  assert.equal(CENTRE_IDLE.filter((c) => c.act === 'chat').length, 2, 'two chatting');
  // The two chatting face each other
  const [a, b] = CENTRE_IDLE.filter((c) => c.act === 'chat');
  const toB = Math.atan2(b.x - a.x, b.z - a.z);
  assert.ok(Math.abs(Math.atan2(Math.sin(a.ry - toB), Math.cos(a.ry - toB))) < 0.05, 'the chatters not facing');
  // The one at the board faces it
  const reader = CENTRE_IDLE.find((c) => Math.abs(local(c.x, c.z)[0] - BOARD.u) < 0.2)!;
  assert.ok(reader && near(reader.ry, heading(Math.PI)), 'nobody reading the board');
});

test('the walker goes between the door and the rack, out of every solid, the way they face', () => {
  assert.equal(CENTRE_MOVERS.length, 1);
  const [w] = CENTRE_MOVERS;
  assert.ok(w.trim, 'phones keep the walker');
  const start = walkAt(0).p;
  const end = walkAt(WALK_LEN).p;
  assert.ok(Math.abs(start[0]) < DOOR.w / 2 && start[1] < 1, 'the walk not from the door');
  assert.ok(Math.abs(end[0] - HOOPS[0][0]) < 0.8, 'the walk not to the rack');
  const m = moment();
  let walked = 0;
  for (let t = 0; t < 120; t += 0.25) {
    w.at(t, m);
    const [x, z] = local(m.x, m.z);
    assert.ok(x > FORECOURT.x0 && x < FORECOURT.x1 && z > 0.3 && z < FORECOURT.z1, `the walker off the forecourt at ${t}`);
    for (const s of SOLID) assert.ok(!inBox(s, m.x, m.z, 0.1), `the walker in a solid at ${t}`);
    assert.ok(near(m.y, HALL.base + FORECOURT.top));
    if (m.clip === 'walk') {
      walked++;
      const before = { ...m };
      w.at(t + 0.05, m);
      if (m.clip === 'walk') {
        const step = Math.atan2(m.x - before.x, m.z - before.z);
        // (at a bend the step's between the two legs' headings)
        const off = (ry: number) => Math.abs(Math.atan2(Math.sin(step - ry), Math.cos(step - ry)));
        assert.ok(Math.min(off(before.ry), off(m.ry)) < 0.05 || off(before.ry) + off(m.ry) < Math.abs(Math.atan2(Math.sin(m.ry - before.ry), Math.cos(m.ry - before.ry))) + 0.05, `the walker walking sideways at ${t}`);
      }
    }
  }
  assert.ok(walked > 50, 'the walker hardly walks');
});

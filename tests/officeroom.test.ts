/*
 * The homes' office's inside (docs/estate-agent-plan.md step 2c): clear of every other room, everything in it reached on
 * foot, each home picked by looking at its picture or its house on the model, and safe by the one rule the page and the
 * server share: shut to anybody in a fight, a moment's protection on the way out.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEED_DOORS, deedPrompts, homeInside } from '../src/scripts/city3d/deeddoors';
import { ROOM } from '../src/scripts/city3d/deedroom';
import { createGroundHeight, SLAB } from '../src/scripts/city3d/groundheight';
import { OFFICE, OFFICE_PLACE } from '../src/scripts/city3d/homeoffice';
import { homesNow } from '../src/scripts/city3d/homesale';
import { AGENT, agentFaces, comingIn, comingOut, DESK, DOOR, lookedAt, MARNIE, officePrompts, officeRoom, onModel, PICS, pics, readyFor, says, SEATS, TABLE, THINGS, visitLines } from '../src/scripts/city3d/officeroom';
import { OFFICE_ID, OFFICE_MID, OFFICE_ROOM, officeHas } from '../src/scripts/city3d/officerect';
import { createPvp, PVP } from '../src/scripts/city3d/pvp-sim';
import { inSealed, sealedFloor, setSealed } from '../src/scripts/city3d/sealed';
import { sealRoom } from '../src/scripts/city3d/sealedroom';
import { SOLIDS } from '../src/scripts/city3d/solids';

const R = 0.17; // walk.ts RADIUS
const [MX, MZ] = OFFICE_MID;
const IN = comingIn();
const HOMES = homesNow({}).map((h) => h.door);
const walls = sealRoom(officeRoom());
const EYE = 0.77;

/** Every spot he can walk to from where the fade puts him, on a grid of 0.05 */
const reached = (() => {
  const q = 0.05;
  const key = (i: number, j: number) => `${i},${j}`;
  const seen = new Map<string, [number, number]>([[key(0, 0), [IN.x, IN.z]]]);
  const todo: [number, number][] = [[0, 0]];
  for (let n = todo.pop(); n; n = todo.pop())
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [i, j] = [n[0] + a, n[1] + b];
      const [x, z] = [IN.x + i * q, IN.z + j * q];
      if (seen.has(key(i, j)) || walls.wall(x, z, R)) continue;
      seen.set(key(i, j), [x, z]);
      todo.push([i, j]);
    }
  return [...seen.values()];
})();
const near = (x: number, z: number) => Math.min(...reached.map((p) => Math.hypot(p[0] - x, p[1] - z)));

test('its room is under its shop, clear of every home, and says who is in it', () => {
  for (const d of DEED_DOORS) assert.ok(Math.abs(d.mid[0] - MX) > ROOM.x + OFFICE_ROOM.x + 2 || Math.abs(d.mid[1] - MZ) > ROOM.z + OFFICE_ROOM.z + 2, d.home);
  assert.ok(Math.hypot(MX - OFFICE.at[0], MZ - OFFICE.at[1]) < 4);
  assert.equal(homeInside(IN.x, IN.z, IN.y + SLAB), OFFICE_ID);
  assert.equal(homeInside(IN.x, IN.z, SLAB), null, 'the shop over it');
  assert.equal(homeInside(IN.x + 8, IN.z, OFFICE_ROOM.floor), null);
  for (const d of DEED_DOORS) assert.equal(officeHas(d.mid[0], d.mid[1], ROOM.floor), false);
});

test('he stands on its floor, and the ground there is as it was with nobody in it', () => {
  const ground = createGroundHeight({ leavesOpen: () => true });
  const before = ground(IN.x, IN.z, SLAB);
  setSealed(walls);
  assert.ok(inSealed(IN.x, IN.z, IN.y + SLAB));
  assert.equal(sealedFloor(IN.x, IN.z, OFFICE_ROOM.floor), OFFICE_ROOM.floor);
  assert.equal(ground(IN.x, IN.z, SLAB), before);
  assert.deepEqual(deedPrompts(IN.x, IN.z, OFFICE_ROOM.floor), [], "no home's prompt in there");
  setSealed(null);
});

test('everything in it is reached on foot from the door', () => {
  assert.ok(!walls.wall(IN.x, IN.z, R));
  for (const p of officePrompts()) assert.ok(near(p.x, p.z) < 0.1, p.id);
  for (const p of pics()) assert.ok(near(MX + p.side * (OFFICE_ROOM.x - 0.6), MZ + p.z) < 0.35, `picture ${p.i + 1}`);
  assert.ok(near(MX + TABLE.rect[0] - 0.25, MZ + 1.5) < 0.1 && near(MX + 1.6, MZ + TABLE.rect[1] - 0.25) < 0.1, 'two sides of the model');
  for (const s of SEATS) assert.ok(near(MX + s.x, MZ + s.z) < 0.6, s.id);
});

test('nothing in it stands in anything else, or in front of a picture', () => {
  for (const a of THINGS) {
    const [x0, z0, x1, z1] = a.rect;
    assert.ok(x0 > -OFFICE_ROOM.x && x1 < OFFICE_ROOM.x && z0 > -OFFICE_ROOM.z && z1 < OFFICE_ROOM.z, a.kind);
    for (const b of THINGS) if (a !== b) assert.ok(x1 <= b.rect[0] || x0 >= b.rect[2] || z1 <= b.rect[1] || z0 >= b.rect[3], `${a.kind} and ${b.kind}`);
  }
  const all = pics();
  assert.deepEqual(all.map((p) => p.i), [...Array(16).keys()]);
  for (const p of all) {
    assert.ok(p.y + PICS.h / 2 < OFFICE_ROOM.ceil - 0.05 && p.y - PICS.h / 2 > 0.17, 'over the skirting, under the ceiling');
    for (const q of all) if (p.i < q.i && p.side === q.side) assert.ok(Math.abs(p.z - q.z) > PICS.w || Math.abs(p.y - q.y) > PICS.h);
  }
  assert.ok(AGENT.z > DESK.rect[3] && AGENT.x > DESK.rect[0] && AGENT.x < DESK.rect[2]);
});

const unit = (x: number, y: number, z: number) => {
  const n = Math.hypot(x, y, z);
  return { x: x / n, y: y / n, z: z / n };
};
/** Looking from a spot in the room at another, by eye or from over his shoulder `back` behind it */
function look(from: [number, number], at: [number, number, number], back: number) {
  const p = { x: MX + from[0], y: OFFICE_ROOM.floor, z: MZ + from[1] };
  const to = unit(at[0] - from[0], at[1] - EYE, at[2] - from[1]);
  const eye = { x: p.x - to.x * back, y: p.y + EYE - to.y * back, z: p.z - to.z * back };
  return lookedAt(p, eye, to, HOMES);
}

test("every home's picture is picked by looking at it, by eye and over his shoulder", () => {
  for (const back of [0, 0.9]) for (const p of pics()) assert.deepEqual(look([p.side * (OFFICE_ROOM.x - 0.9), p.z], [p.side * OFFICE_ROOM.x, p.y, p.z], back), { on: 'wall', i: p.i }, `${p.i + 1}, ${back} back`);
  assert.equal(look([0, 0], [OFFICE_ROOM.x, 0.8, 0], 0), null, 'not from the middle of the room');
  assert.equal(look([0, -OFFICE_ROOM.z + DOOR.prompt], [OFFICE_ROOM.x, 1, -1.5], 0), null, "nor stood at the door, whose prompt's the way out");
});

test('every home is on the model, apart from the next, and picked by looking at it', () => {
  const [x0, z0, x1, z1] = TABLE.rect;
  const at = HOMES.map((h) => onModel(h.mid[0], h.mid[1]));
  at.forEach(([x, z], i) => {
    assert.ok(x > x0 + 0.05 && x < x1 - 0.05 && z > z0 + 0.05 && z < z1 - 0.05, HOMES[i].home);
    at.forEach((q, k) => k > i && assert.ok(Math.hypot(q[0] - x, q[1] - z) > 0.06, `${HOMES[i].home} and ${HOMES[k].home}`));
    for (const back of [0, 0.7]) assert.deepEqual(look([x0 - 0.25, 1.3], [x, TABLE.h, z], back), { on: 'model', i });
  });
  // (facing it is enough, his eyes level: something's picked, from each side he can stand at)
  for (const [from, at2] of [[[x0 - 0.25, 1.5], [x1, 1.5]], [[1.6, z0 - 0.25], [1.6, z1]]] as [[number, number], [number, number]][]) assert.equal(look(from, [at2[0], EYE - 0.05, at2[1]], 0)?.on, 'model');
  assert.notEqual(look([x0 - 0.25, 1.5], [x1, 2.2, 1.5], 0)?.on, 'model', 'not looking up at the ceiling');
  const [ox, oz] = onModel(OFFICE.at[0], OFFICE.at[1]);
  assert.ok(ox < x1 - 0.03 && oz > z0 + 0.03, 'and the office');
});

test('the way out puts him on the sidewalk outside, clear of everything', () => {
  const out = comingOut();
  assert.ok(Math.hypot(out.x - OFFICE_PLACE.at.x, out.z - OFFICE_PLACE.at.z) < 0.01);
  assert.ok(!SOLIDS.some((b) => out.x + R > b[0] && out.x - R < b[2] && out.z + R > b[1] && out.z - R < b[3]));
  // (walking's yaw: forward is -sin, -cos)
  assert.ok(-Math.sin(out.yaw) * OFFICE.face[0] - Math.cos(out.yaw) * OFFICE.face[1] > 0.99, 'his back to the shop');
});

test('nobody gets in out of a fight, and coming out is safe for a moment', () => {
  const pvp = createPvp();
  for (const id of ['a', 'b']) pvp.add(id).safe = 0;
  assert.ok(pvp.mayHide('a') && pvp.mayHide('b'));
  assert.equal(pvp.mayHide('nobody'), false);
  pvp.fired('a');
  pvp.hurt('a', 'b', 20);
  assert.ok(!pvp.mayHide('a') && !pvp.mayHide('b'), 'neither the one shooting nor the one shot');
  pvp.step(PVP.hideAfter - 0.1);
  assert.ok(!pvp.mayHide('a') && !pvp.mayHide('b'));
  pvp.step(0.2);
  assert.ok(pvp.mayHide('a') && pvp.mayHide('b'));
  pvp.cameOut('b');
  assert.equal(pvp.open('b'), false);
  assert.equal(pvp.hurt('a', 'b', 200), null);
  pvp.step(PVP.safe + 0.01);
  assert.ok(pvp.open('b'));
  pvp.cameOut('b');
  pvp.fired('b');
  assert.ok(pvp.open('b'), 'his first shot ends it');
});

test("Marnie's lines: short, and no price, number or talk of value", () => {
  // (a line's 50 letters on a phone 390 wide)
  for (const s of [...MARNIE.hello, MARNIE.back, MARNIE.looking, MARNIE.marked].map(says)) assert.ok(s.length <= 50, s);
  for (const h of HOMES) assert.ok(says(readyFor(`${h.no} ${h.street}`)).length <= 50, h.street);
  for (const s of [...MARNIE.hello, MARNIE.back, MARNIE.looking, MARNIE.marked, readyFor('')]) {
    assert.doesNotMatch(s, /\d|£|\$|PLS|price|worth|value|invest|cheap|bargain|profit|Dorra/i, s);
  }
});

test('each line for what he does is said once a visit', () => {
  const line = visitLines();
  assert.equal(line('back'), says(MARNIE.back));
  assert.equal(line('back'), null);
  assert.equal(line('marked'), says(MARNIE.marked));
  assert.equal(visitLines()('back'), says(MARNIE.back), 'and again the next');
});

test('Marnie turns to him near the desk, no further than a turn of the shoulders, and faces the room when he is not', () => {
  const at = (x: number, z: number) => agentFaces({ x: MX + AGENT.x + x, z: MZ + AGENT.z + z });
  assert.ok(Math.abs(at(0, -1.2) - Math.PI) < 1e-9, 'straight ahead');
  for (const x of [-0.6, 0.6]) {
    const a = at(x, -1.2);
    assert.ok(Math.sin(a) * x > 0 && Math.cos(a) < 0, 'to the side he is on');
    const d = Math.hypot(x, 1.2);
    assert.ok(Math.abs(Math.sin(a) - x / d) < 1e-9 && Math.abs(Math.cos(a) + 1.2 / d) < 1e-9, 'right at him');
  }
  assert.ok(Math.abs(at(2.2, -0.3) - Math.PI) < 0.86);
  assert.equal(at(1, -3), Math.PI, 'away down the room');
  assert.equal(at(0.2, 0.3), Math.PI, 'behind');
});

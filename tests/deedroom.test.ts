/*
 * The first home a deed opens (docs/deeds-plan.md Phase 2): who its door opens for (the server's rule, and the page's
 * reading of it), its door held to the list of homes, and its inside: every part of it reached on foot, nothing standing
 * in a doorway, the city's ground and walls untouched by it.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DEED_HOMES, deedHome } from '../src/scripts/city3d/deedhomes';
import { LOOKS, lookOf, type DeedLook } from '../src/scripts/city3d/deedlooks';
import { DEED_DOORS, deedDoor, deedPrompts, goingIn, goingOut, IN, OUT, OUTSIDE, homeInside } from '../src/scripts/city3d/deeddoors';
import { DOOR, OPENING_H, OPENINGS, ROOM, roomAt, SEATS, SPLIT_X, THINGS } from '../src/scripts/city3d/deedroom';
import { createGroundHeight, SLAB } from '../src/scripts/city3d/groundheight';
import { BUNGALOWS } from '../src/scripts/city3d/council';
import { at as onBungalow, SPOT } from '../src/scripts/city3d/bungalowdress';
import { inSealed, sealedCamera, sealedFloor, sealedSeats, sealedWall, setSealed } from '../src/scripts/city3d/sealed';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { doorAnswer, pretendHolders } from '../src/scripts/net/deeds';
import { pretendName, readAnswer } from '../src/scripts/net/door';

const R = 0.17; // walk.ts RADIUS
const D = DEED_DOORS[0];
const estate = readFileSync('server/wrangler.estate.jsonc', 'utf8');
const SETTING = /"DEEDS_PRETEND": "([^"]*)"/.exec(estate)![1];

test('the door opens for its holder alone', () => {
  assert.deepEqual(doorAnswer(D.home, 'tester', SETTING), { home: D.home, state: 'yours' });
  for (const who of [null, undefined, '', 'someone', 'Tester', 'tester ', 'tester=', 7, ['tester'], {}]) assert.equal(doorAnswer(D.home, who, SETTING)!.state, 'held', String(who));
  assert.equal(doorAnswer('bungalow-0', 'tester', SETTING)!.state, 'free');
  for (const home of ['', 'bungalow-999', '__proto__', null, 3]) assert.equal(doorAnswer(home, 'tester', SETTING), null);
});

test("nobody holds a home by a broken setting, and nobody's name is ever an empty one", () => {
  for (const bad of ['', '=', 'bungalow-14', 'bungalow-14=', 'bungalow-999=tester', 'bungalow-14=tester=x', 'bungalow-14=0xabc']) assert.equal(pretendHolders(bad).size, 0, bad);
  for (const who of [null, '', undefined]) assert.equal(doorAnswer(D.home, who, 'bungalow-14=')!.state, 'free');
  assert.deepEqual([...pretendHolders(SETTING).keys()], DEED_DOORS.map((d) => d.home), 'the homes held are the ones with a door');
  assert.equal(pretendName('<script>'), null);
});

test('the page opens only on a clear yes for this home', () => {
  assert.equal(readAnswer({ home: D.home, state: 'yours' }, D.home), 'yours');
  assert.equal(readAnswer({ home: D.home, state: 'held', holder: 'x' }, D.home), 'held');
  for (const v of [null, undefined, 'yours', true, [], {}, { state: 'yours' }, { home: 'bungalow-1', state: 'yours' }, { home: D.home, state: 'open' }, { home: D.home, state: true }]) assert.equal(readAnswer(v, D.home), null);
});

test('the door is the one in the list of homes, and the room stands under its house', () => {
  for (const d of DEED_DOORS) {
    const h = deedHome(d.home)!;
    assert.deepEqual([[...d.door], [...d.out], d.street], [h.door, h.out, h.street]);
    const b = BUNGALOWS.find((q) => q.id === d.home)!;
    const [a, c] = [onBungalow(b, SPOT.house[0], 0), onBungalow(b, SPOT.house[1], -5)];
    assert.ok(Math.hypot((a[0] + c[0]) / 2 - d.mid[0], (a[1] + c[1]) / 2 - d.mid[1]) < 0.02, 'its middle is the house, not the garage');
    // The inside door is where the outside one is (this house stands square enough to the map)
    assert.ok(Math.abs(d.mid[1] + DOOR.z - d.door[1]) < 0.05 && Math.abs(d.mid[0] + ROOM.x - d.door[0]) < 0.25);
  }
});

test('outside: the prompt and where he comes out stand clear on the path, facing the street', () => {
  for (const by of [OUTSIDE.prompt, OUTSIDE.stand]) {
    const [x, z] = [D.door[0] + D.out[0] * by, D.door[1] + D.out[1] * by];
    assert.equal(SOLIDS.find((b) => x + R > b[0] && x - R < b[2] && z + R > b[1] && z - R < b[3]), undefined);
  }
  const o = goingOut(D);
  assert.ok(-Math.sin(o.yaw) * D.out[0] - Math.cos(o.yaw) * D.out[1] > 0.99);
});

const things = THINGS.filter((t) => !t.y0);
const stops = (x: number, z: number) => x - R < -ROOM.x || x + R > ROOM.x || z - R < -ROOM.z || z + R > ROOM.z || things.some(({ rect: f }) => x + R > f[0] && x - R < f[2] && z + R > f[1] && z - R < f[3]);

test('four colour schemes, four bungalows each, and none like a neighbour', () => {
  const homes = DEED_HOMES.filter((h) => h.id.startsWith('bungalow-'));
  assert.equal(homes.length, 16);
  for (const id of Object.keys(LOOKS)) assert.equal(homes.filter((h) => lookOf(h.id) === id).length, 4, id);
  assert.equal(lookOf('bungalow-14'), 'harbour', 'the first home keeps the colours it was built in');
  for (const a of homes)
    for (const b of homes) if (a !== b && lookOf(a.id) === lookOf(b.id)) assert.ok(Math.hypot(a.door[0] - b.door[0], a.door[1] - b.door[1]) > 20, `${a.id} and ${b.id}`);
});

test('every scheme can be told from the others, and its furniture from its walls and floors', () => {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const apart = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  const all = Object.values(LOOKS) as DeedLook[];
  for (const l of all) {
    for (const c of Object.values(l).flat()) assert.match(c, /^#[0-9a-f]{6}$/);
    for (const [a, b] of [[l.sofa, l.wall], [l.sofa, l.boards[0]], [l.feature, l.wall], [l.units, l.wall], [l.bed, l.carpet], [l.door, l.wall], [l.curtains[0], l.wall], [l.curtains[1], l.wall], [l.cushions[0], l.sofa], [l.cushions[1], l.sofa]]) assert.ok(apart(a, b) > 45, `${a} on ${b}`);
    // (no brighter than the first home's walls: nothing washes out)
    assert.ok(Math.max(...rgb(l.wall)) <= 0xf0);
  }
  for (const a of all) for (const b of all) if (a !== b) assert.ok(apart(a.sofa, b.sofa) > 45 && apart(a.feature, b.feature) > 45);
});

test("the inside doorways are over the walk camera's height, so none fills the top of the view", () => {
  // (level behind him the camera's about 1.24 over the floor: walk.ts)
  assert.ok(OPENING_H >= 1.3 && OPENING_H < ROOM.ceil);
});

test('inside: every room is reached on foot from the door, and he can stand up from every seat', () => {
  const STEP = 0.05;
  const key = (i: number, j: number) => `${i},${j}`;
  const start: [number, number] = [Math.round((ROOM.x - DOOR.stand) / STEP), Math.round(DOOR.z / STEP)];
  assert.ok(!stops(start[0] * STEP, start[1] * STEP), 'he comes in clear of everything');
  const seen = new Set([key(...start)]);
  const queue = [start];
  for (let q = queue.pop(); q; q = queue.pop())
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n: [number, number] = [q[0] + di, q[1] + dj];
      if (seen.has(key(...n)) || stops(n[0] * STEP, n[1] * STEP)) continue;
      seen.add(key(...n));
      queue.push(n);
    }
  const reached = (x: number, z: number, m = 0.15) => [...seen].some((k) => { const [i, j] = k.split(',').map(Number); return Math.hypot(i * STEP - x, j * STEP - z) < m; });
  assert.ok(reached(ROOM.x - DOOR.prompt, DOOR.z), 'the way out');
  for (const [a, b] of OPENINGS) assert.ok(reached(SPLIT_X[0] - 0.3, (a + b) / 2), 'through each opening');
  assert.ok(reached(1.2, 1.9) && reached(-1.5, 1.2) && reached(-1.6, -0.4) && reached(0.6, -1.2), 'the kitchen, the bathroom, the bedroom, the lounge');
  // (walk.ts sits him from within 0.8 of where he'd stand up)
  for (const s of SEATS) assert.ok(reached(s.x + Math.sin(s.ry) * 0.4, s.z + Math.cos(s.ry) * 0.4, 0.3), s.id);
});

test('the room is found by where he is, under the ground, and is nothing to anybody in the street', () => {
  const ground = createGroundHeight({ leavesOpen: () => true });
  const spot = goingIn(D);
  const street = ground(spot.x, spot.z, SLAB);
  assert.equal(inSealed(spot.x, spot.z, ROOM.floor), false, 'no room until a door has opened');
  setSealed(roomAt(D.mid));
  try {
    assert.equal(ground(spot.x, spot.z, SLAB + spot.y), ROOM.floor, 'the fade puts him on its floor');
    assert.equal(ground(spot.x, spot.z, SLAB), street, 'the ground over it is as it was');
    assert.ok(ROOM.floor + ROOM.ceil < -0.5, 'its ceiling is under the ground');
    assert.equal(inSealed(spot.x, spot.z, street), false);
    assert.equal(sealedFloor(spot.x + 20, spot.z, ROOM.floor), null);
    assert.equal(sealedWall(spot.x, spot.z, R), false);
    assert.equal(sealedWall(D.mid[0] + ROOM.x, spot.z, R), true);
    assert.equal(sealedSeats().length, SEATS.length);
    assert.ok(sealedCamera().length > 5);
    // The prompt: its way out inside, the front door outside
    assert.deepEqual(deedPrompts(spot.x, spot.z, ROOM.floor).map((p) => p.id), [OUT + D.home]);
    assert.deepEqual(deedPrompts(...D.door, SLAB).map((p) => p.id), [IN + D.home]);
    assert.equal(deedDoor(OUT + D.home), D);
    assert.equal(deedDoor('home:in'), undefined);
  } finally {
    setSealed(null);
  }
});

test('people in a home and people in the street are kept apart, whether or not a door has opened yet', () => {
  const spot = goingIn(D);
  assert.equal(homeInside(spot.x, spot.z, ROOM.floor), D.home);
  assert.equal(homeInside(spot.x, spot.z, ROOM.floor + 0.8), D.home, 'and the camera over his shoulder');
  assert.equal(homeInside(spot.x, spot.z, SLAB), null, 'the ground over it');
  assert.equal(homeInside(...D.door, SLAB), null, 'the front door');
  assert.equal(homeInside(spot.x + 20, spot.z, ROOM.floor), null, 'the underground, anywhere else');
});

test("the page never loads the server's rule or its list of homes, and only a build with a game server has the doors", () => {
  const read = (f: string) => readFileSync(`src/scripts/city3d/${f}`, 'utf8');
  for (const f of ['deed-ui.ts', 'deeddoors.ts', 'deedroom.ts', 'deedlooks.ts', 'deedroom3d.ts', 'sealed.ts', 'index.ts']) assert.ok(!/net\/deeds'|deedhomes/.test(read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')), f);
  assert.match(read('index.ts'), /const net = server \? await Promise\.all\(\[[^\]]*import\('\.\/deed-ui'\)\]\) : null;/);
  // (nothing here may ask a wallet for anything)
  assert.ok(!/eth_|wallet|sendTransaction/i.test(read('deed-ui.ts').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')));
});

/*
 * The first home a deed opens (docs/deeds-plan.md Phase 2): who its door opens for (the server's rule, and the page's
 * reading of it), its door held to the list of homes, and its inside: every part of it reached on foot, nothing standing
 * in a doorway, the city's ground and walls untouched by it.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DEED_HOMES, deedHome, homeAddress } from '../src/scripts/city3d/deedhomes';
import { LOOKS, lookOf, type DeedLook } from '../src/scripts/city3d/deedlooks';
import { addressOf, DEED_DOORS, deedDoor, deedPrompts, goingIn, goingOut, IN, isJump, OUT, OUTSIDE, homeInside, PLATE, plateAt } from '../src/scripts/city3d/deeddoors';
import { DOOR, OPENING_H, OPENINGS, ROOM, roomAt, SEATS, SPLIT_X, THINGS } from '../src/scripts/city3d/deedroom';
import { createGroundHeight, SLAB } from '../src/scripts/city3d/groundheight';
import { BUNGALOWS } from '../src/scripts/city3d/council';
import { at as onBungalow, SPOT, xvOf } from '../src/scripts/city3d/bungalowdress';
import { inSealed, sealedCamera, sealedFloor, sealedSeats, sealedWall, setSealed } from '../src/scripts/city3d/sealed';
import { sealRoom } from '../src/scripts/city3d/sealedroom';
import { SOLIDS } from '../src/scripts/city3d/solids';
import { OFFICE_MID, OFFICE_ROOM, SHOW_MID } from '../src/scripts/city3d/officerect';
import { modeBits, moveOk } from '../src/scripts/net/protocol';
import { doorAnswer, pretendHolders } from '../src/scripts/net/deeds';
import { pretendName, readAnswer } from '../src/scripts/net/door';

const R = 0.17; // walk.ts RADIUS
const D = DEED_DOORS.find((d) => d.home === 'bungalow-14')!;
// What the Worker's setting leaves shut to `tester`, so each answer can be tried
const [HELD, FREE] = ['bungalow-10', 'bungalow-12'];
// The home with a deed (tests/deedcheck.test.ts): made up for these tests alone, never in the setting
const DEED = 'bungalow-14';
const estate = readFileSync('server/wrangler.estate.jsonc', 'utf8');
const REAL = /"DEEDS_PRETEND": "([^"]*)"/.exec(estate)![1];
const SETTING = `${REAL},${DEED}=tester`;

test('the door opens for its holder alone', () => {
  assert.deepEqual(doorAnswer(D.home, 'tester', SETTING), { home: D.home, state: 'yours' });
  for (const who of [null, undefined, '', 'someone', 'Tester', 'tester ', 'tester=', 7, ['tester'], {}]) assert.equal(doorAnswer(D.home, who, SETTING)!.state, 'held', String(who));
  for (const d of DEED_DOORS) assert.equal(doorAnswer(d.home, 'tester', SETTING)!.state, d.home === HELD ? 'held' : d.home === FREE ? 'free' : 'yours', d.home);
  for (const home of ['', 'bungalow-999', '__proto__', null, 3]) assert.equal(doorAnswer(home, 'tester', SETTING), null);
});

test("nobody holds a home by a broken setting, and nobody's name is ever an empty one", () => {
  for (const bad of ['', '=', 'bungalow-14', 'bungalow-14=', 'bungalow-999=tester', 'bungalow-14=tester=x', 'bungalow-14=0xabc']) assert.equal(pretendHolders(bad).size, 0, bad);
  for (const who of [null, '', undefined]) assert.equal(doorAnswer(D.home, who, 'bungalow-14=')!.state, 'free');
  assert.equal(doorAnswer(DEED, 'tester', REAL)!.state, 'free', "with its deed taken away, it's nobody's");
  const held = [...pretendHolders(SETTING).keys(), FREE];
  assert.deepEqual(held.sort(), DEED_DOORS.map((d) => d.home).sort(), 'the homes held are ones with a door');
  assert.equal(pretendName('<script>'), null);
});

test('the page opens only on a clear yes for this home', () => {
  assert.equal(readAnswer({ home: D.home, state: 'yours' }, D.home), 'yours');
  assert.equal(readAnswer({ home: D.home, state: 'held', holder: 'x' }, D.home), 'held');
  for (const v of [null, undefined, 'yours', true, [], {}, { state: 'yours' }, { home: 'bungalow-1', state: 'yours' }, { home: D.home, state: 'open' }, { home: D.home, state: true }]) assert.equal(readAnswer(v, D.home), null);
});

test('every bungalow has its door, once', () => {
  assert.deepEqual(DEED_DOORS.map((d) => d.home).sort(), DEED_HOMES.filter((h) => h.kind === 'bungalow').map((h) => h.id).sort());
});

test('each door is the one in the list of homes, and its room stands under its house, clear of every other', () => {
  for (const d of DEED_DOORS) {
    const h = deedHome(d.home)!;
    assert.deepEqual([[...d.door], [...d.out], d.street, d.no], [h.door, h.out, h.street, h.no]);
    assert.equal(addressOf(d), homeAddress(h));
    const b = BUNGALOWS.find((q) => q.id === d.home)!;
    const [a, c] = [onBungalow(b, SPOT.house[0], 0), onBungalow(b, SPOT.house[1], -5)];
    assert.ok(Math.hypot((a[0] + c[0]) / 2 - d.mid[0], (a[1] + c[1]) / 2 - d.mid[1]) < 0.02, 'its middle is the house, not the garage');
    // (0.6: what a room's edge is given on each side, `inSealed()` and `homeInside()`, and a tile and a half of earth between)
    for (const o of DEED_DOORS) if (o !== d) assert.ok(Math.abs(o.mid[0] - d.mid[0]) > ROOM.x * 2 + 2.1 || Math.abs(o.mid[1] - d.mid[1]) > ROOM.z * 2 + 2.1, `${d.home} and ${o.home}`);
  }
  // (the first one's inside door is where the outside one is: its house stands square to the map, as the room does)
  assert.ok(Math.abs(D.mid[1] + DOOR.z - D.door[1]) < 0.05 && Math.abs(D.mid[0] + ROOM.x - D.door[0]) < 0.25);
});

test("every home's number plate is on its wall by the door, clear of the door, the basket and the big window", () => {
  for (const d of DEED_DOORS) {
    const b = BUNGALOWS.find((q) => q.id === d.home)!;
    assert.ok(Math.abs(d.base - b.base) < 0.001, `${d.home} stands at ${b.base}`);
    assert.ok(d.no >= 1 && d.no <= 12, 'a number doorplates.ts paints');
    const p = plateAt(d);
    const [x, v] = xvOf(b, [p.x, p.z]);
    assert.ok(v - PLATE.deep / 2 > 0.003 && v < 0.05, `${d.home}: on the wall (${v})`);
    const half = PLATE.w / 2 / (b.w / 8);
    assert.ok(x + half < SPOT.door - SPOT.doorHalf - 0.03, `${d.home}: off the door (${x})`);
    // (the basket's, 0.12 either side of its bracket)
    assert.ok(x - half > SPOT.path + 0.1 + 0.12, `${d.home}: off the basket (${x})`);
  }
});

test('outside every home: the prompt and where he comes out stand clear on the path, on the ground, facing the street', () => {
  const ground = createGroundHeight({ leavesOpen: () => true });
  for (const d of DEED_DOORS) {
    for (const by of [OUTSIDE.prompt, OUTSIDE.stand]) {
      const [x, z] = [d.door[0] + d.out[0] * by, d.door[1] + d.out[1] * by];
      assert.equal(SOLIDS.find((b) => x + R > b[0] && x - R < b[2] && z + R > b[1] && z - R < b[3]), undefined, `${d.home} at ${by}`);
      // (nobody's prompt but its own)
      assert.deepEqual(deedPrompts(x, z, SLAB).filter((p) => Math.hypot(p.x - x, p.z - z) < 3).map((p) => p.id), [IN + d.home]);
    }
    const o = goingOut(d);
    assert.ok(-Math.sin(o.yaw) * d.out[0] - Math.cos(o.yaw) * d.out[1] > 0.99);
    // (walk.ts `placeAt()`: some of these stand on ground well over the street's)
    assert.equal(ground(o.x, o.z, SLAB + o.y), ground(o.x, o.z, 5), `${d.home}: out on the ground, not under it`);
  }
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
  setSealed(sealRoom(roomAt(D.mid)));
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
    assert.equal(deedPrompts(...D.door, SLAB).length, DEED_DOORS.length);
    assert.equal(deedDoor(OUT + D.home), D);
    assert.equal(deedDoor('home:in'), undefined);
  } finally {
    setSealed(null);
  }
});

test('every home: in at its own door, out by it and no other', () => {
  const ground = createGroundHeight({ leavesOpen: () => true });
  for (const d of DEED_DOORS) {
    const spot = goingIn(d);
    setSealed(sealRoom(roomAt(d.mid)));
    try {
      assert.equal(ground(spot.x, spot.z, SLAB + spot.y), ROOM.floor, d.home);
      assert.equal(homeInside(spot.x, spot.z, ROOM.floor), d.home);
      assert.deepEqual(deedPrompts(spot.x, spot.z, ROOM.floor).map((p) => p.id), [OUT + d.home]);
      assert.equal(deedDoor(OUT + d.home), d);
    } finally {
      setSealed(null);
    }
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
  for (const f of ['deed-ui.ts', 'deeddoors.ts', 'deedroom.ts', 'deedlooks.ts', 'deedroom3d.ts', 'sealed.ts', 'sealedroom.ts', 'netparts.ts', 'index.ts']) assert.ok(!/net\/deeds'|deedhomes/.test(read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')), f);
  assert.match(read('index.ts'), /const net = server && wallet \? \(await import\('\.\/netparts'\)\)/);
  assert.ok(!/from '\.\/(deed-ui|netparts|sealedroom|deedroom|multiplayer|online)'/.test(read('index.ts').replace(/^import type .*$/gm, '')), 'none of it in the boot');
  // (nothing here may ask a wallet for anything)
  assert.ok(!/eth_|wallet|sendTransaction/i.test(read('deed-ui.ts').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')));
});

test('online, a home is safe: on the server nobody in one shoots, punches, throws, or is hurt', () => {
  const room = readFileSync('server/src/room.ts', 'utf8');
  assert.match(room, /if \(!me \|\| indoors\(me\.pos\)\) return \[\];/);
  assert.match(room, /if \(!s \|\| indoors\(s\) \|\| indoors\(p\.pos\)/);
  assert.equal(room.match(/\|\| indoors\(p\.pos\) \|\| !this\.(pvp\.open|allow)\(/g)?.length, 3, 'shots and fists, a blast, a throw');
});

test("through a home's or the office's door is a jump however slow the page, and a walk isn't", () => {
  const walk = modeBits('walk');
  const at = (p: { x: number; z: number; y: number }) => ({ x: p.x, z: p.z, y: p.y + SLAB });
  const pairs = DEED_DOORS.map((d) => [at({ x: d.door[0] + d.out[0] * OUTSIDE.prompt, z: d.door[1] + d.out[1] * OUTSIDE.prompt, y: d.base }), at(goingIn(d)), at(goingOut(d))]);
  pairs.push([{ x: OFFICE_MID[0], z: OFFICE_MID[1] - 4, y: SLAB }, { x: OFFICE_MID[0], z: OFFICE_MID[1], y: OFFICE_ROOM.floor }, { x: OFFICE_MID[0], z: OFFICE_MID[1] - 4, y: SLAB }]);
  pairs.push([{ x: OFFICE_MID[0], z: OFFICE_MID[1], y: OFFICE_ROOM.floor }, { x: SHOW_MID[0], z: SHOW_MID[1], y: OFFICE_ROOM.floor }, { x: OFFICE_MID[0], z: OFFICE_MID[1], y: OFFICE_ROOM.floor }]);
  for (const [out, inside, back] of pairs)
    for (const dt of [0.01, 0.07, 0.3, 0.35, 0.5, 1, 2.9]) {
      assert.ok(isJump(out, inside, dt, walk), `in after ${dt} s`);
      assert.ok(isJump(inside, back, dt, walk), `out after ${dt} s`);
    }
  // (what went wrong: by distance alone, at 3 pictures a second, it's no jump)
  assert.ok(moveOk(pairs[2][0], pairs[2][1], 0.35, walk) && !moveOk(pairs[2][0], pairs[2][1], 0.2, walk));
  const s = pairs[2][0];
  assert.ok(!isJump(s, { ...s, x: s.x + 0.6 }, 0.07, walk));
  assert.ok(!isJump(pairs[2][1], { ...pairs[2][1], x: pairs[2][1].x + 0.3 }, 0.07, walk));
  assert.ok(isJump(s, { ...s, x: s.x + 30 }, 0.3, walk));
});

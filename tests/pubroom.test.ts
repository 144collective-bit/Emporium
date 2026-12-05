// The Brook & Lantern walked in (pubroom.ts, pubround.ts, pubdress.ts `PUB_ROOM_SOLIDS`, highroad.ts `pubWalls()`;
// docs/pub-inside-plan.md, the owner's ask, 2026-12-05): its walls closed but for its three doors, each door walked
// through, every free seat, the bar's prompt and the back of the room reached from the front door, its furniture and
// people in the room, the seats found by where you'd stand up, a round bought for its Dorras and booked.
import '../src/scripts/city3d/golfbake';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARMCHAIRS, PUB_FLOOR, PUB_PEOPLE, PUB_PLACES, PUB_PLAY, PUB_SEATS, ROOM, SEAT_H, STOOL, TAKEN, inPub, pubLocal, pubPeople, pubSeatNear, pubWorld, pubYaw } from '../src/scripts/city3d/pubroom';
import { ARMCHAIR, BOOTH, DARTS, POOL, SETTLE, SNUG } from '../src/scripts/city3d/pubfurniture';
import { BAR_SPOT, PUB_GAMES, pubPlaces } from '../src/scripts/city3d/pubgames';

// (the prompts as the village's chunk fills them in)
PUB_PLACES.push(...pubPlaces());
import { ROUND, orderRound } from '../src/scripts/city3d/pubround';
import { PUB, PUB_ROOM_SOLIDS, PUB_SOLIDS } from '../src/scripts/city3d/pubdress';
import { PUB_CAMERA, PUB_DOORS, PUB_SHELL, SHOP_SOLIDS, topOf } from '../src/scripts/city3d/highroad';
import { STREET_SOLIDS } from '../src/scripts/city3d/highroaddress';
import { ENTRIES, newSave } from '../src/scripts/city3d/tycoon';
import { FREE_PLAY } from '../src/scripts/city3d/freeplay';

type Pt = [number, number];
/** Degen's radius on foot (walk.ts `RADIUS`) */
const R = 0.17;
const ALL = [...SHOP_SOLIDS, ...PUB_SOLIDS, ...PUB_ROOM_SOLIDS, ...STREET_SOLIDS];
const hits = (p: Pt, r = R) => ALL.some((b) => p[0] > b[0] - r && p[0] < b[2] + r && p[1] > b[1] - r && p[1] < b[3] + r);
const clear = (x: number, v: number) => !hits(pubWorld(x, v));
const W = PUB.w / 2;
const D = PUB.d;

/** A flood over the room (and a step out of each door) on a fine grid, from just inside the front door */
function flood() {
  const step = 0.05;
  const key = (i: number, j: number) => `${i},${j}`;
  const [i0, j0] = [Math.round(-W / step) - 4, Math.round(-D / step) - 12];
  const [i1, j1] = [Math.round(W / step) + 12, Math.round(0 / step) + 10];
  const seen = new Set<string>();
  const start: [number, number] = [0, Math.round(-0.6 / step)];
  const todo = [start];
  seen.add(key(...start));
  while (todo.length) {
    const [i, j] = todo.pop()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [a, c] = [i + di, j + dj];
      if (a < i0 || a > i1 || c < j0 || c > j1 || seen.has(key(a, c))) continue;
      // (the room, and outside only within a step of a door: never round the building)
      const [x, v] = [a * step, c * step];
      const inRoom = x > ROOM.x0 - 0.2 && x < ROOM.x1 + 0.2 && v > ROOM.v0 - 0.2 && v < ROOM.v1 + 0.4;
      const outFront = Math.abs(x - PUB_DOORS.front.x) < 0.6 && v >= ROOM.v1 && v < 0.5;
      const outSide = Math.abs(v - PUB_DOORS.side.v) < 0.6 && x >= ROOM.x1 && x < W + 0.5;
      const outBack = Math.abs(x - PUB_DOORS.back.x) < 0.6 && v <= ROOM.v0 && v > -D - 0.5;
      if (!(inRoom || outFront || outSide || outBack) || !clear(x, v)) continue;
      seen.add(key(a, c));
      todo.push([a, c]);
    }
  }
  return (x: number, v: number) => {
    for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) if (seen.has(key(Math.round(x / step) + a, Math.round(v / step) + c))) return true;
    return false;
  };
}
const reached = flood();

test('the walls are closed all round but for the three doors, which are walked through', () => {
  const strip = SHOP_SOLIDS.filter((b) => {
    const [u, v] = pubLocal((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
    return Math.abs(u) < W + 0.3 && v < 0.3 && v > -D - 0.3;
  });
  assert.ok(strip.length > 100);
  const solid = (x: number, v: number) => strip.some((b) => {
    const [px, pz] = pubWorld(x, v);
    return px >= b[0] && px <= b[2] && pz >= b[1] && pz <= b[3];
  });
  const door = (along: number, d: { half: number }, at: number) => Math.abs(along - at) < d.half;
  const t = PUB_SHELL.wall;
  // (along each wall's middle, every 5 cm: solid but in a door)
  for (let x = -W + 0.05; x < W - 0.05; x += 0.05) {
    if (!door(x, PUB_DOORS.front, PUB_DOORS.front.x)) assert.ok(solid(x, -PUB_SHELL.recess / 2), `front ${x.toFixed(2)}`);
    if (!door(x, PUB_DOORS.back, PUB_DOORS.back.x)) assert.ok(solid(x, -D + t / 2), `back ${x.toFixed(2)}`);
  }
  for (let v = -D + 0.05; v < -PUB_SHELL.recess - 0.05; v += 0.05) {
    assert.ok(solid(-W + t / 2, v), `west ${v.toFixed(2)}`);
    if (!door(v, PUB_DOORS.side, PUB_DOORS.side.v)) assert.ok(solid(W - t / 2, v), `east ${v.toFixed(2)}`);
  }
  // (straight through each door, in and out)
  const line = (p: Pt, q: Pt) => {
    for (let k = 0; k <= 40; k++) assert.ok(clear(p[0] + ((q[0] - p[0]) * k) / 40, p[1] + ((q[1] - p[1]) * k) / 40), `${p} to ${q} at ${k}`);
  };
  line([PUB_DOORS.front.x, -1.0], [PUB_DOORS.front.x, 0.5]);
  line([W - 0.7, PUB_DOORS.side.v], [W + 0.45, PUB_DOORS.side.v]);
  line([PUB_DOORS.back.x, -D + 0.9], [PUB_DOORS.back.x, -D - 0.45]);
  assert.ok(reached(PUB_DOORS.front.x, 0.4) && reached(W + 0.4, PUB_DOORS.side.v) && reached(PUB_DOORS.back.x, -D - 0.4));
});

test('every free seat, the bar and the back of the room are reached on foot from the front door', () => {
  assert.equal(PUB_SEATS.length, 26);
  PUB_SEATS.forEach((s, i) => {
    if (TAKEN.has(i)) return;
    const at = s.stand ?? [s.x + Math.sin(s.a) * 0.33, s.v + Math.cos(s.a) * 0.33];
    assert.ok(clear(at[0], at[1]), `seat ${i} stood up onto at ${at}`);
    assert.ok(reached(at[0], at[1]), `seat ${i} reached`);
    assert.ok(s.x > ROOM.x0 && s.x < ROOM.x1 && s.v > ROOM.v0 && s.v < ROOM.v1, `seat ${i} in the room`);
  });
  assert.ok(clear(...BAR_SPOT) && reached(...BAR_SPOT), 'the bar');
  for (const [x, v] of [[-3.1, -7.6], [-4.0, -4.5], [4.0, -5.5], [3.94, -2.75]] as Pt[]) assert.ok(reached(x, v), `${x}, ${v}`);
  // (the bar's prompt doesn't take the free stools' "Sit": a prompt answers within 1)
  PUB_SEATS.forEach((s, i) => {
    if (TAKEN.has(i) || !s.stand) return;
    assert.ok(Math.hypot(s.stand[0] - BAR_SPOT[0], s.stand[1] - BAR_SPOT[1]) > 1, `seat ${i} by the bar's prompt`);
  });
});

test('the furniture and the people are in the room; the standing ones clear; the camera box over it', () => {
  for (const b of PUB_ROOM_SOLIDS) {
    const [u, v] = pubLocal((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
    assert.ok(u > ROOM.x0 - 0.12 && u < ROOM.x1 + 0.12 && v > ROOM.v0 - 0.12 && v < ROOM.v1 + 0.12, `${u}, ${v}`);
    assert.ok(b[4] > PUB_FLOOR && b[4] <= PUB_FLOOR + PUB_SHELL.ceil + 0.01);
  }
  // (eight in, and the oche's regular a second time, stood back while he throws)
  assert.equal(PUB_PEOPLE.length, 9);
  assert.equal(PUB_PEOPLE.filter((p) => !p.darts).length, 8);
  assert.equal(PUB_PEOPLE[0].act, 'serve');
  for (const p of PUB_PEOPLE) {
    assert.ok(inPub(...pubWorld(p.x, p.v)));
    if (p.on === undefined) assert.ok(clear(p.x, p.v), `${p.act} at ${p.x}, ${p.v}`);
    else assert.ok(TAKEN.has(p.on));
  }
  // (sat at their seat's height; the one at the oche by the board, the other by the pool table, as the furniture stands)
  for (const p of PUB_PEOPLE) if (p.on !== undefined) assert.ok(Math.abs(PUB_SEATS[p.on].h - (p.seat ?? 0)) < 0.05, `on ${p.on}`);
  assert.ok(PUB_PEOPLE.some((p) => p.act === 'look' && Math.abs(p.x - (DARTS.oche + 0.12)) < 1e-9 && p.v === DARTS.v));
  assert.ok(PUB_PEOPLE.some((p) => p.act === 'chat' && Math.abs(p.x - POOL.at[0]) < 0.3 && Math.abs(p.v - (POOL.at[1] - POOL.across / 2 - 0.45)) < 1e-9));
  // (the seats' heights are the furniture's)
  assert.deepEqual([BOOTH.bench.seat, SETTLE.seat, SNUG.bench.seat, ARMCHAIR.seat], [SEAT_H.bench, SEAT_H.bench, SEAT_H.bench, SEAT_H.arm]);
  assert.ok(STOOL.h > STOOL.low);
  const world = pubPeople();
  assert.equal(world.length, PUB_PEOPLE.length);
  assert.ok(world.every((p) => p.y >= PUB_FLOOR && p.y < PUB_FLOOR + 0.5));
  // (the camera's box: the ceiling's underside up to the roof, never walked)
  for (const b of PUB_CAMERA) {
    assert.ok(b[5] > PUB_FLOOR + 1.1 && b[5] < PUB_FLOOR + PUB_SHELL.ceil);
    assert.ok(Math.abs(b[4] - (PUB.base + topOf(PUB))) < 1e-9);
  }
  assert.ok(PUB_CAMERA.length > 10);
});

test("a seat is found by where you'd stand up onto it, never one a regular's on", () => {
  PUB_SEATS.forEach((s, i) => {
    const at = s.stand ?? [s.x + Math.sin(s.a) * 0.33, s.v + Math.cos(s.a) * 0.33];
    const found = pubSeatNear(...pubWorld(at[0], at[1]));
    if (TAKEN.has(i)) return assert.ok(!found || Math.hypot(...(pubLocal(found.s.x, found.s.z).map((q, k) => q - [s.x, s.v][k]) as Pt)) > 0.05);
    assert.ok(found, `seat ${i}`);
    const [u, v] = pubLocal(found!.s.x, found!.s.z);
    assert.ok(Math.hypot(u - s.x, v - s.v) < 1e-6, `seat ${i} is itself`);
    assert.ok(Math.abs(found!.s.ry - pubYaw(s.a)) < 1e-9);
    assert.equal(!!found!.s.stand, !!s.stand);
  });
  assert.equal(pubSeatNear(...pubWorld(0, 3)), null);
  assert.ok(inPub(...pubWorld(0, -4)) && !inPub(...pubWorld(0, 0.5)) && !inPub(...pubWorld(W + 0.5, -4)));
  // (the armchairs face across the hearth: the front one back, the other front)
  assert.deepEqual(ARMCHAIRS.map((c) => c.a), [Math.PI, 0]);
  // (the frame's facing in the world: out of its front is the way the pub faces)
  const [fx, fz] = [Math.sin(pubYaw(0)), Math.cos(pubYaw(0))];
  assert.ok(Math.abs(fx - PUB.face[0]) < 1e-9 && Math.abs(fz - PUB.face[1]) < 1e-9);
});

test('a round at the bar: its prompt, its price booked as Drinks, refused without the Dorras', () => {
  // (the bar's, then the games': docs/pub-games-plan.md)
  assert.deepEqual(PUB_PLACES.map((p) => p.id), ['pub:order', 'arcade:pool8@pub', 'arcade:pool9@pub', 'arcade:darts@pub', 'arcade:clock@pub']);
  assert.equal(PUB_PLACES[0].id, 'pub:order');
  assert.equal(PUB_PLACES[0].label, 'Bar · Order a drink');
  assert.equal(FREE_PLAY, false);
  assert.equal(ENTRIES.drinks.in, false);
  const s = newSave(Date.UTC(2026, 11, 5));
  s.dorras = 1000;
  const r = orderRound(s);
  assert.ok(r.ok);
  assert.equal(s.dorras, 1000 - ROUND.price);
  assert.equal(s.ledger.totals.drinks, ROUND.price);
  s.dorras = ROUND.price - 1;
  const no = orderRound(s);
  assert.ok(!no.ok && no.why === 'money');
  assert.equal(s.dorras, ROUND.price - 1);
});

test("the games' prompts are walked up to from the front door, on clear floor, each the nearest at its own spot", () => {
  for (const g of PUB_GAMES) {
    assert.ok(clear(...g.at) && reached(...g.at), g.game);
    const [x, z] = pubWorld(...g.at);
    // (walk.ts takes the nearest prompt within a metre: here, its own)
    const nearest = [...PUB_PLACES].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    assert.equal(nearest.id, `arcade:${g.game}@pub`);
  }
  // (no two within half a metre: walking between them, each comes up in turn)
  for (const a of PUB_PLACES) for (const b of PUB_PLACES) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.5, `${a.id} ${b.id}`);
});

test("the oche's regular stands back beside it while a darts game's on, and only then", () => {
  const people = pubPeople();
  const oche = PUB_PEOPLE.findIndex((p) => p.darts === false);
  const back = PUB_PEOPLE.findIndex((p) => p.darts === true);
  assert.ok(oche >= 0 && back > oche);
  // (on phones every other one is kept: both of them)
  assert.ok(oche % 2 === 0 && back % 2 === 0);
  for (const on of [false, true]) {
    PUB_PLAY.darts = on;
    assert.equal(people[oche].when!(), !on);
    assert.equal(people[back].when!(), on);
    assert.ok(people.every((p, i) => i === oche || i === back || !p.when));
  }
  PUB_PLAY.darts = false;
  // (stood back clear of the oche's line and of anything solid, facing the board)
  assert.ok(clear(PUB_PEOPLE[back].x, PUB_PEOPLE[back].v));
  assert.ok(PUB_PEOPLE[back].x < DARTS.oche - 0.3);
  assert.equal(PUB_PEOPLE[back].a, Math.PI / 2);
});

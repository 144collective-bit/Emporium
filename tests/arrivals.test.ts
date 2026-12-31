/*
 * Fading in at the office's doors (arrivals.ts): two players through one together don't stand on one spot, and every
 * spot is in the room he's sent to, clear of its walls and furniture.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrive, SPOTS, type Arrival } from '../src/scripts/city3d/arrivals';
import { comingBack, comingIn, comingOut, officeRoom } from '../src/scripts/city3d/officeroom';
import { sealRoom } from '../src/scripts/city3d/sealedroom';
import { bothRooms, showIn, showRoom } from '../src/scripts/city3d/showhome';

const R = 0.17; // walk.ts RADIUS
const both = bothRooms(sealRoom(officeRoom()), sealRoom(showRoom()));
const walls = (x: number, z: number) => both.wall(x, z, 0.2);
const IDS = Array.from({ length: 40 }, (_, i) => i);

test('the first spot is where he always was, and the way he faces never changes', () => {
  for (const to of [comingIn(), showIn(), comingBack(), comingOut()] as Arrival[]) {
    assert.deepEqual(arrive(to, 0), to);
    for (const id of IDS) assert.deepEqual([arrive(to, id).yaw, arrive(to, id).y], [to.yaw, to.y]);
  }
});

test('players one after another are a body apart, whatever way the door faces', () => {
  for (const yaw of [0, 1, Math.PI / 2, Math.PI, -2.2]) {
    const at = IDS.slice(0, SPOTS.length).map((id) => arrive({ x: 3, z: -7, y: 0, yaw }, id));
    for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(at[i].x - at[j].x, at[i].z - at[j].z) > R * 2, `${i} and ${j} at ${yaw}`);
  }
});

test('in the office and the show home nobody comes in through a wall or a table, and there are two spots or more at each door', () => {
  for (const [name, to] of [['office', comingIn()], ['show home', showIn()], ['back', comingBack()]] as const) {
    const at = IDS.map((id) => arrive(to, id, walls));
    for (const p of at) assert.ok(both.inside(p.x, p.z, p.y) && !both.wall(p.x, p.z, R), `${name} ${p.x}, ${p.z}`);
    const spots = new Set(at.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`));
    console.log(name, spots.size);
    assert.ok(spots.size >= 2, name);
  }
});

test('with every spot taken he is sent where he would have been', () => {
  const to = comingIn();
  assert.deepEqual(arrive(to, 3, () => true), to);
});

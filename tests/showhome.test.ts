/*
 * The show home (docs/estate-agent-plan.md step 2d): clear of the office and every home, its rooms walked as one with the
 * office's, a scheme picked by looking at the chart, and its chart's homes the ones that have each scheme.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type * as THREE from 'three';
import { createDeedRoom } from '../src/scripts/city3d/deedroom3d';
import { homeInside, DEED_DOORS } from '../src/scripts/city3d/deeddoors';
import { lookOf } from '../src/scripts/city3d/deedlooks';
import { DOOR, ROOM, THINGS } from '../src/scripts/city3d/deedroom';
import { HOME_NFTS } from '../src/scripts/city3d/homenfts';
import { comingBack, comingIn, officePrompts, officeRoom, SHOW_DOOR, SHOW_IN } from '../src/scripts/city3d/officeroom';
import { OFFICE_ID, OFFICE_MID, OFFICE_ROOM, officeHas, SHOW_ID, SHOW_MID } from '../src/scripts/city3d/officerect';
import { sealRoom } from '../src/scripts/city3d/sealedroom';
import { bothRooms, CHART, chartAt, chartLookedAt, LOOK_IDS, PAINT_ID, SAME_ID, SHOW_OUT, showIn, showPrompts, showRoom } from '../src/scripts/city3d/showhome';

const R = 0.17; // walk.ts RADIUS
const EYE = 0.77;
const both = bothRooms(sealRoom(officeRoom()), sealRoom(showRoom()));

test('it is a room of its own, clear of the office and every home', () => {
  assert.ok(SHOW_MID[1] - OFFICE_MID[1] > ROOM.z + OFFICE_ROOM.z + 1.5);
  assert.deepEqual([ROOM.floor, ROOM.ceil], [OFFICE_ROOM.floor, OFFICE_ROOM.ceil]);
  for (const d of DEED_DOORS) assert.ok(Math.hypot(d.mid[0] - SHOW_MID[0], d.mid[1] - SHOW_MID[1]) > 10, d.home);
  const [a, b] = [comingIn(), showIn()];
  assert.equal(homeInside(a.x, a.z, ROOM.floor), OFFICE_ID);
  assert.equal(homeInside(b.x, b.z, ROOM.floor), SHOW_ID, 'so who is in one is out of sight of the other');
  assert.ok(officeHas(a.x, a.z, ROOM.floor) && officeHas(b.x, b.z, ROOM.floor), 'the server has both as the one safe place: no protection to be had going between');
  assert.equal(officeHas(b.x, b.z, 0.15), false, 'the ground over it');
});

test('the two are walked as one: each has its own walls, and neither is reached from the other but by its door', () => {
  for (const q of [comingIn(), comingBack(), showIn()]) assert.ok(both.inside(q.x, q.z, ROOM.floor) && !both.wall(q.x, q.z, R));
  assert.ok(!both.inside(SHOW_MID[0], (SHOW_MID[1] - ROOM.z + OFFICE_MID[1] + OFFICE_ROOM.z) / 2, ROOM.floor), 'earth between');
  assert.ok(both.wall(OFFICE_MID[0], OFFICE_MID[1] + OFFICE_ROOM.z, R) && both.wall(SHOW_MID[0], SHOW_MID[1] - ROOM.z, R));
  const ids = both.seats.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("its door in the office is clear of the model and the desk, and he comes back beside it, not on the other doors' prompts", () => {
  const p = officePrompts().find((q) => q.id === SHOW_IN)!;
  assert.ok(!both.wall(p.x, p.z, R));
  for (const t of officeRoom().things) assert.ok(t.rect[2] < OFFICE_MID[0] + SHOW_DOOR.x - SHOW_DOOR.half - 0.1 || t.rect[0] > OFFICE_MID[0] + SHOW_DOOR.x + SHOW_DOOR.half + 0.1 || t.rect[3] < OFFICE_MID[1], 'nothing across it');
  const back = comingBack();
  assert.ok(Math.hypot(back.x - p.x, back.z - p.z) > 0.6);
});

test('the chart hangs clear between the window and the door, nothing in front of it', () => {
  assert.ok(CHART.z + CHART.w / 2 < DOOR.z - DOOR.half - 0.05 && CHART.z - CHART.w / 2 > -0.4);
  assert.ok(CHART.y + CHART.h / 2 < ROOM.ceil - 0.1);
  for (const t of THINGS) assert.ok(t.rect[2] < 1.4 || t.rect[1] > CHART.z + CHART.w / 2 || t.rect[3] < CHART.z - CHART.w / 2, t.kind);
});

test('each scheme is picked by looking at it, by eye and over his shoulder; the one it has shows its homes', () => {
  LOOK_IDS.forEach((id, i) => {
    for (const back of [0, 0.8]) {
      const p = { x: SHOW_MID[0] + ROOM.x - 0.8, y: ROOM.floor, z: SHOW_MID[1] + CHART.z };
      const v = [0.8, CHART.y - EYE, chartAt(i) - CHART.z];
      const n = Math.hypot(...v);
      const to = { x: v[0] / n, y: v[1] / n, z: v[2] / n };
      const eye = { x: p.x - to.x * back, y: p.y + EYE - to.y * back, z: p.z - to.z * back };
      assert.equal(chartLookedAt(p, eye, to), id);
      assert.equal(chartLookedAt(p, eye, { ...to, x: -to.x }), null, 'his back to it');
      assert.equal(chartLookedAt({ ...p, x: p.x - 1.2 }, eye, to), null, 'from across the room');
    }
    assert.equal(showPrompts(showIn(), id, id)[0].id, SAME_ID + id);
    assert.equal(showPrompts(showIn(), id, LOOK_IDS[(i + 1) % 4])[0].id, PAINT_ID + id);
  });
  assert.deepEqual(showPrompts(showIn(), null, 'harbour').map((q) => q.id), [SHOW_OUT]);
});

test('each scheme is four homes, and the cards the chart is made from say the same', () => {
  HOME_NFTS.forEach((home, i) => {
    const card = JSON.parse(readFileSync(`docs/home-cards/metadata/${i + 1}.json`, 'utf8')) as { attributes: { trait_type: string; value: string }[] };
    assert.equal(card.attributes.find((a) => a.trait_type === 'Inside')!.value.toLowerCase(), lookOf(home), home);
  });
  for (const id of LOOK_IDS) assert.equal(HOME_NFTS.filter((h) => lookOf(h) === id).length, 4);
});

test("a scheme only changes the home's colours: its shapes are the same corner for corner, so the paint can go on a bit at a time", () => {
  const rooms = LOOK_IDS.map((id) => createDeedRoom(id).g.children.map((m) => (m as THREE.Mesh).geometry));
  for (const r of rooms.slice(1))
    r.forEach((geo, i) => {
      const [a, b] = [rooms[0][i], geo].map((q) => q.getAttribute('position').array);
      assert.ok(a.length === b.length && a.every((v, k) => v === b[k]));
    });
  const home = createDeedRoom('harbour');
  const colour = (g: THREE.Group) => Array.from(((g.children[0] as THREE.Mesh).geometry.getAttribute('color') as THREE.BufferAttribute).array);
  const [from, to] = [colour(home.g), colour(createDeedRoom('midnight').g)];
  home.wear('midnight', true);
  assert.deepEqual(colour(home.g), from, 'softly: nothing yet');
  home.frame(0.3);
  const half = colour(home.g);
  assert.ok(half.every((v, i) => v >= Math.min(from[i], to[i]) - 1e-6 && v <= Math.max(from[i], to[i]) + 1e-6) && half.some((v, i) => Math.abs(v - from[i]) > 0.05 && Math.abs(v - to[i]) > 0.05));
  home.frame(1);
  assert.deepEqual(colour(home.g), to);
  home.wear('harbour');
  assert.deepEqual(colour(home.g), from, 'at once, for a home gone into');
});

// A lazy district asked for twice (districts.ts `load()`): the title screen begins his house's chunk and the press of
// Single player asks for it again (docs/spawn-plan.md 3b1), so the second ask has to wait for the first, not come back
// at once as if it were in; and one that failed is fetched again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDistricts, type LazyDistrict } from '../src/scripts/city3d/districts';

const make = (load: () => Promise<unknown>) => {
  const list = [{ id: 'house', rect: [0, 0, 1, 1], load }] as unknown as LazyDistrict[];
  return createDistricts({ scene: new THREE.Scene(), low: false, worker: null, adopt() {}, list });
};

test('asked for again while it comes in, the same wait; once in, no wait and no second fetch', async () => {
  let let_in = (_: unknown) => {};
  let fetched = 0;
  const d = make(() => (fetched++, new Promise((r) => (let_in = r))));
  const first = d.load('house');
  let done = false;
  const second = d.load('house').then(() => (done = true));
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(done, false, 'the second ask came back before the chunk was in');
  let_in({ register() {}, SELF: 'house' });
  await Promise.all([first, second]);
  assert.deepEqual(d.loaded(), ['house']);
  await d.load('house');
  assert.equal(fetched, 1);
});

test("a chunk that won't load is tried again the next time it's asked for", async () => {
  let fetched = 0;
  const d = make(() => (++fetched === 1 ? Promise.reject(new Error('offline')) : Promise.resolve({ register() {}, SELF: 'house' })));
  await d.load('house');
  assert.deepEqual(d.loaded(), []);
  await d.load('house');
  assert.deepEqual(d.loaded(), ['house']);
  assert.equal(fetched, 2);
});

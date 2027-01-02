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

test('asked for ahead: fetched and the worker told at once, in the city only when it is wanted, and nothing done twice', async () => {
  let [fetched, registered, adopted] = [0, 0, 0];
  const told: string[] = [];
  const list = [{ id: 'house', rect: [0, 0, 1, 1], load: async () => (fetched++, { register: () => registered++, SELF: 'house.js' }) }] as unknown as LazyDistrict[];
  const d = createDistricts({ scene: new THREE.Scene(), low: false, worker: { load: async (s: string) => void told.push(s) } as any, adopt: () => adopted++, list });
  d.ahead('house');
  d.ahead('house');
  d.ahead('nowhere');
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual([fetched, told, registered, adopted, d.loaded()], [1, ['house.js'], 0, 0, []]);
  await d.load('house');
  d.ahead('house');
  assert.deepEqual([fetched, told, registered, adopted, d.loaded()], [1, ['house.js'], 1, 1, ['house']]);
});

test("one that wouldn't come ahead, or that the worker wouldn't take, is asked for afresh when it's wanted", async () => {
  for (const bad of ['fetch', 'worker']) {
    let [fetched, told] = [0, 0];
    const load = async () => {
      if (++fetched === 1 && bad === 'fetch') throw new Error('offline');
      return { register() {}, SELF: 'house.js' };
    };
    const worker = { load: async () => { if (++told === 1 && bad === 'worker') throw new Error('no'); } };
    const d = createDistricts({ scene: new THREE.Scene(), low: false, worker: worker as any, adopt() {}, list: [{ id: 'house', rect: [0, 0, 1, 1], load }] as unknown as LazyDistrict[] });
    d.ahead('house');
    await new Promise((r) => setTimeout(r, 5));
    await d.load('house');
    assert.deepEqual(d.loaded(), ['house'], bad);
    assert.equal(fetched, 2, bad);
  }
});

test("a street somebody's about to stand in doesn't wait for the worker, even when it was waiting already", async () => {
  for (const first of [true, false]) {
    let adopted = 0;
    const told: string[] = [];
    // (a worker that's still starting: it hears, and never answers)
    const worker = { load: (s: string) => (told.push(s), new Promise(() => {})) };
    const d = createDistricts({ scene: new THREE.Scene(), low: false, worker: worker as any, adopt: () => adopted++, list: [{ id: 'house', rect: [0, 0, 1, 1], load: async () => ({ register() {}, SELF: 'house.js' }) }] as unknown as LazyDistrict[] });
    d.ahead('house');
    await new Promise((r) => setTimeout(r, 5));
    if (first) {
      void d.load('house');
      await new Promise((r) => setTimeout(r, 5));
      assert.equal(adopted, 0, 'others wait for it');
    }
    const t0 = performance.now();
    await d.loadNow('house');
    assert.ok(performance.now() - t0 < 1000, `waited ${performance.now() - t0} ms`);
    assert.deepEqual([adopted, told, d.loaded()], [1, ['house.js'], ['house']]);
  }
});

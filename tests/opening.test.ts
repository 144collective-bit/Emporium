import assert from 'node:assert/strict';
import { test } from 'node:test';
import { opening } from '../server/src/opening';

test('a city that fails to open is opened again for the next one in, not kept shut', async () => {
  let tries = 0;
  const city = opening(async () => {
    if (++tries === 1) throw new Error('no load');
    return `city ${tries}`;
  });
  assert.equal(city.now, null);
  // (two at once share the one try, and both hear it failed)
  const both = await Promise.allSettled([city.get(), city.get()]);
  assert.deepEqual(both.map((b) => b.status), ['rejected', 'rejected']);
  assert.equal(tries, 1);
  assert.equal(city.now, null);
  assert.equal(await city.get(), 'city 2');
  // (and once open it stays the same one)
  assert.equal(await city.get(), 'city 2');
  assert.equal(tries, 2);
});

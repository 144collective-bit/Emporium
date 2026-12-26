/* Multiplayer's loading screen: what it says and its bar (src/scripts/net/joining.ts) */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GIVE_UP, SLOW, STEPS, joinView, type JoinNow } from '../src/scripts/net/joining';

const now = (o: Partial<JoinNow>): JoinNow => ({ waited: 0, awake: null, state: 'off', ...o });

test("the bar only goes forward, and never ends a step the server hasn't", () => {
  let last = 0;
  for (let t = 0; t < 40_000; t += 250) {
    const v = joinView(now({ waited: t }));
    assert.ok(v.p >= last && v.p < STEPS.server && !v.done && !v.failed, `waiting ${t}`);
    last = v.p;
  }
  for (let t = 0; t < 15_000; t += 250) {
    const v = joinView(now({ waited: 40_000 + t, awake: t, state: t % 500 ? 'connecting' : 'retrying' }));
    assert.ok(v.p >= last && v.p < STEPS.city && !v.done && !v.failed, `finding ${t}`);
    last = v.p;
  }
  const v = joinView(now({ waited: 56_000, awake: 16_000, state: 'online' }));
  assert.deepEqual([v.p, v.done, v.failed], [1, true, false]);
});

test('it says what it waits for, and why it stopped', () => {
  assert.equal(joinView(now({ waited: SLOW - 1 })).text, 'Starting the server…');
  assert.equal(joinView(now({ waited: SLOW })).text, 'Still starting the server…');
  assert.equal(joinView(now({ waited: SLOW, awake: 0, state: 'connecting' })).text, 'Finding a city…');
  for (const v of [joinView(now({ waited: GIVE_UP })), joinView(now({ waited: GIVE_UP, awake: 9000, state: 'retrying' }))]) assert.deepEqual([v.text, v.failed], ["Can't reach the server", true]);
  assert.ok(joinView(now({ awake: 1, state: 'full' })).failed);
  assert.equal(joinView(now({ awake: 1, state: 'error', detail: 'Old version' })).text, 'Old version');
  // (in at the last moment is still in)
  assert.ok(joinView(now({ waited: GIVE_UP + 1, awake: 1, state: 'online' })).done);
});

test("the screen is in multiplayer's chunk, never the page's", () => {
  for (const f of ['src/components/CityMap.astro', 'src/scripts/city3d/index.ts', 'src/scripts/city3d/online.ts']) assert.ok(!/joinscreen'|net\/joining'/.test(readFileSync(f, 'utf8')), f);
});

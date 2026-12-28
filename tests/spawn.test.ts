// Waking at home (spawn.ts, docs/spawn-plan.md): the street round his house is ready when the districts near it have
// loaded and nothing near it is waiting to be built, and the doors never wait for ever.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GIVE_UP_MS, READY_AT, READY_REACH, dueDistricts, streetReady, wakesAt } from '../src/scripts/city3d/spawn';
import { LINE_AFTER, LINE_COPY, createStreetWait } from '../src/scripts/city3d/streetwait';
import { DEN_WAKE, HOME, HOME_WAKE, onHome } from '../src/scripts/city3d/home';
import { rectDistance } from '../src/scripts/city3d/tileplan';
import { SOUTH_DRAWN } from '../src/scripts/city3d/south';

test('round the house is measured from the gates, on his land, reaching the Close and past the yard', () => {
  assert.ok(Math.abs(READY_AT[0] - HOME.gates.x) < 1e-9);
  assert.ok(onHome(READY_AT[0] - 0.5, READY_AT[1]), 'at the gates');
  assert.ok(Math.hypot(HOME_WAKE.x - READY_AT[0], HOME_WAKE.z - READY_AT[1]) < READY_REACH / 3, 'the room well inside it');
  assert.ok(Math.hypot(DEN_WAKE.x - READY_AT[0], DEN_WAKE.z - READY_AT[1]) < READY_REACH / 3, 'the den, where he wakes, well inside it');
  assert.ok(READY_REACH >= 40 && READY_REACH <= 90, 'the street, not the whole city');
});

test("the districts due are the near ones not loaded yet, and the south's (his house's) is one of them", () => {
  assert.ok(rectDistance(READY_AT[0], READY_AT[1], SOUTH_DRAWN) === 0, 'his house is in the south');
  const list = [
    { id: 'south', rect: SOUTH_DRAWN },
    { id: 'near', rect: [READY_AT[0] + 30, READY_AT[1], READY_AT[0] + 40, READY_AT[1] + 10] as [number, number, number, number] },
    { id: 'far', rect: [READY_AT[0] + 500, READY_AT[1], READY_AT[0] + 510, READY_AT[1] + 10] as [number, number, number, number] },
  ];
  assert.deepEqual(dueDistricts(list, []), ['south', 'near']);
  assert.deepEqual(dueDistricts(list, ['south']), ['near']);
  assert.deepEqual(dueDistricts(list, ['south', 'near']), []);
});

test('ready once nothing near is due or waiting, and never stuck past the wait', () => {
  assert.equal(streetReady({ due: 0, waiting: 0, waitedMs: 0 }), true);
  assert.equal(streetReady({ due: 1, waiting: 0, waitedMs: 1000 }), false, 'a district still coming');
  assert.equal(streetReady({ due: 0, waiting: 3, waitedMs: 1000 }), false, 'sites still to build');
  assert.equal(streetReady({ due: 2, waiting: 40, waitedMs: GIVE_UP_MS }), true, 'the doors open anyway');
  assert.ok(GIVE_UP_MS >= 10000 && GIVE_UP_MS <= 60000);
});

test('where Single player starts him: one rule for what the title screen makes ready and for the press', () => {
  const o = { explore: true, walkShut: false, spawn: false, flat: false, homeShut: false };
  assert.equal(wakesAt(o), 'den');
  assert.equal(wakesAt({ ...o, flat: true }), 'flat');
  assert.equal(wakesAt({ ...o, homeShut: true }), 'yard', 'his house closed by the owner');
  assert.equal(wakesAt({ ...o, flat: true, homeShut: true }), 'flat', 'his flat is its own place');
  assert.equal(wakesAt({ ...o, spawn: true, flat: true }), 'spot', '?spawn= wins');
  assert.equal(wakesAt({ ...o, walkShut: true, spawn: true }), null, 'walking closed: the fly-in');
  assert.equal(wakesAt({ ...o, explore: false }), null);
});

test('the loading line: how far the street has come never goes back, and it says so when it is ready', () => {
  const step = createStreetWait();
  const at = (due: number, waiting: number, ms: number, ready = false) => step({ due, waiting, ms, ready });
  assert.equal(at(2, 10, 0).on, false, 'not in the first moment');
  assert.equal(at(2, 10, LINE_AFTER).on, true);
  assert.equal(at(2, 10, LINE_AFTER).part, 0);
  assert.equal(at(2, 10, LINE_AFTER).text, LINE_COPY.wait);
  const half = at(1, 5, 2000).part;
  assert.ok(half > 0.4 && half < 0.6, `${half}`);
  // (a district in, with more sites of its own than it was counted for)
  assert.equal(at(0, 80, 3000).part, half, 'never back');
  let last = half;
  for (let n = 80; n > 0; n -= 5) {
    const p = at(0, n, 4000).part;
    assert.ok(p >= last && p < 1, `${p} after ${last}`);
    last = p;
  }
  const done = at(0, 0, 5000, true);
  assert.deepEqual(done, { part: 1, text: LINE_COPY.ready, on: true });
});

test('the loading line: a street up at once says nothing', () => {
  const step = createStreetWait();
  step({ due: 0, waiting: 4, ms: 200, ready: false });
  assert.equal(step({ due: 0, waiting: 0, ms: LINE_AFTER - 1, ready: true }).on, false);
});

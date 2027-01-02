// The game server's lobby (net/cities.ts): which city a new player is sent to
import test from 'node:test';
import assert from 'node:assert/strict';
import { REPORT_EVERY, STALE, createCities } from '../src/scripts/net/cities';
import { ROOM_SIZE } from '../src/scripts/net/protocol';

test('a city fills, then the next one opens', () => {
  const c = createCities();
  for (let i = 0; i < ROOM_SIZE; i++) assert.equal(c.assign(0), 'City 1');
  assert.equal(c.assign(0), 'City 2');
  c.report('City 1', ROOM_SIZE - 1, 1000);
  assert.equal(c.assign(1000), 'City 1');
});

test('a full city that keeps reporting stays full, however long nobody comes or goes', () => {
  const c = createCities();
  let now = 0;
  for (; now < STALE * 5; now += REPORT_EVERY) c.report('City 1', ROOM_SIZE, now);
  assert.equal(c.assign(now), 'City 2');
  // (a report or two lost on the way changes nothing)
  assert.ok(REPORT_EVERY * 3 < STALE);
});

test('a city that turned someone away is full from then on, and one gone quiet is empty', () => {
  const c = createCities();
  assert.equal(c.assign(0), 'City 1');
  c.report('City 1', ROOM_SIZE, 1);
  assert.equal(c.assign(2), 'City 2');
  assert.equal(c.assign(STALE + 2), 'City 1');
});

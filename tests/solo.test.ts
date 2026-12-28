import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FULL_AGAIN, lostNote, SOLO } from '../src/scripts/net/solo';

test('nobody plays alone on a site with a game server', () => assert.equal(SOLO, false));

test('a player out of his city is told, and only then', () => {
  assert.equal(lostNote('online'), null);
  assert.equal(lostNote('connecting'), null);
  assert.equal(lostNote('off'), null);
  assert.match(lostNote('retrying')!, /rejoining/);
  assert.match(lostNote('full')!, /trying again/);
  assert.match(lostNote('error', 'Playing in another tab')!, /^Playing in another tab · Menu/);
  assert.match(lostNote('error')!, /Disconnected/);
  // (often enough to get in, not so often it's a nuisance to a full server)
  assert.ok(FULL_AGAIN >= 5000 && FULL_AGAIN <= 30_000);
});

test('the title screen with a game server: no log-in screen, Single player and Leave hidden', () => {
  const page = readFileSync(new URL('../src/components/CityMap.astro', import.meta.url), 'utf8');
  assert.match(page, /const together = server && !SOLO;/);
  assert.match(page, /\{!together && <form class="city-start-login"/);
  assert.match(page, /data-start-single hidden=\{together\}/);
  assert.match(page, /data-mp-join hidden=\{together\}/);
});

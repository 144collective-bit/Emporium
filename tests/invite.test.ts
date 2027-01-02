// Friends' links (net/invite.ts): what's read from an address, the link made, and which city it gets you into
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, canTake, cityName, cityNumber, inviteLink, invitedTo, numberOf } from '../src/scripts/net/invite';
import { ROOM_SIZE } from '../src/scripts/net/protocol';

test('a link made in a city asks for that city, and carries nothing else of the address', () => {
  for (const n of [1, 12, CITIES]) {
    const link = new URL(inviteLink(new URL('https://game.test/city/?spawn=1,2#x'), n));
    assert.equal(link.href, `https://game.test/city/?city=${n}`);
    assert.equal(invitedTo(link.search), n);
    assert.equal(numberOf(cityName(n)), n);
  }
});

test('anything but a city’s plain number is no invitation', () => {
  for (const v of ['', '0', '-1', '01', '1.5', '1e2', ' 3', '3 ', String(CITIES + 1), '9999', 'City 3', '<b>', null, undefined, 3]) assert.equal(cityNumber(v), null, String(v));
  assert.equal(invitedTo(''), null);
  assert.equal(invitedTo('?spawn=3'), null);
});

test('only into a city with somebody in it, and room', () => {
  assert.deepEqual([0, 1, ROOM_SIZE - 1, ROOM_SIZE].map(canTake), [false, true, true, false]);
});

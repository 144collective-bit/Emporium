// The browser's connection (net/client.ts) when the city it's sent to turns out to be full: it asks again
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetClient, type NetState } from '../src/scripts/net/client';

class Sock {
  static all: Sock[] = [];
  readyState = 1;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  constructor(readonly url: string) {
    Sock.all.push(this);
  }
  send() {}
  close(code = 1000) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onclose?.({ code });
  }
  get(m: unknown) {
    this.onmessage?.({ data: JSON.stringify(m) });
  }
}

function setup(t: { mock: { timers: { enable(o: { apis: ('setTimeout' | 'setInterval')[] }): void } } }) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  Sock.all = [];
  Object.assign(globalThis, { window: globalThis, WebSocket: Sock });
  const net = createNetClient('http://localhost:1');
  const states: NetState[] = [];
  net.onState((s) => states.push(s));
  net.connect({ total: 0, skin: 'olive' });
  return { net, states };
}
const refuse = () => {
  const s = Sock.all.at(-1)!;
  s.get({ t: 'full' });
  s.close(4005);
};

test('a full city: tried again at once, and in', (t) => {
  const { net, states } = setup(t);
  refuse();
  assert.equal(net.state, 'connecting');
  t.mock.timers.tick(400);
  assert.equal(Sock.all.length, 2);
  Sock.all[1].get({ t: 'welcome' });
  assert.equal(net.state, 'online');
  assert.ok(!states.includes('full') && !states.includes('retrying'));
  net.disconnect();
});

test('every city full: it says so, and stops asking', (t) => {
  const { net } = setup(t);
  for (let i = 0; i < 5; i++) {
    refuse();
    t.mock.timers.tick(400);
  }
  assert.equal(net.state, 'full');
  t.mock.timers.tick(60_000);
  assert.equal(Sock.all.length, 5);
});

test('leaving while it waits to ask again: it stays left', (t) => {
  const { net } = setup(t);
  refuse();
  net.disconnect();
  t.mock.timers.tick(60_000);
  assert.equal(net.state, 'off');
  assert.equal(Sock.all.length, 1);
});

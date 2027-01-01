// Playing online takes a wallet: the Online / Offline switch (online.ts), the log-in card (account-ui.ts) and the
// connection (net/client.ts), on a stand-in page: only the handful of things they ask of one.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { bannedLine, createNetClient, type NetState } from '../src/scripts/net/client';
import { createOnlineSwitch, onlineNow } from '../src/scripts/city3d/online';
import { createAccountUI, type AccountHooks } from '../src/scripts/city3d/account-ui';
import { PROTOCOL } from '../src/scripts/net/protocol';

const KEY = 'degen-city-online-v1';
const TOKEN = 'a'.repeat(64);

/** As much of an element as is used here */
class El {
  dataset: Record<string, string> = {};
  attrs: Record<string, string> = {};
  on: Record<string, ((e: any) => void)[]> = {};
  classes = new Set<string>();
  classList = { add: (c: string) => this.classes.add(c), remove: (c: string) => this.classes.delete(c), toggle: () => {} };
  textContent = '';
  innerHTML = '';
  title = '';
  hidden = true;
  parts: Record<string, El[]> = {};
  querySelector(s: string) {
    return this.parts[s]?.[0] ?? null;
  }
  querySelectorAll(s: string) {
    return this.parts[s] ?? [];
  }
  setAttribute(k: string, v: string) {
    this.attrs[k] = v;
  }
  addEventListener(k: string, f: (e: any) => void) {
    (this.on[k] ??= []).push(f);
  }
  getClientRects() {
    return [1];
  }
  closest() {
    return this;
  }
  focus() {}
  click() {
    this.on.click?.forEach((f) => f({ target: this }));
  }
}

const store = new Map<string, string>();
const g = globalThis as any;
const real = { window: g.window, document: g.document, localStorage: g.localStorage, WebSocket: g.WebSocket };
/** (not plain assignment: newer Nodes have a localStorage of their own) */
const put = (k: string, value: unknown) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  store.clear();
  put('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
  put('window', globalThis);
  put('document', new El());
});
afterEach(() => {
  mock.timers.reset();
  for (const [k, v] of Object.entries(real)) put(k, v);
});

/** An account that logs in and out when told to */
function fakeAccount(token: string | null = null) {
  const fs: (() => void)[] = [];
  return {
    token,
    address: token && `0x${'a'.repeat(40)}`,
    me: null,
    subscribe: (f: () => void) => fs.push(f),
    set(t: string | null) {
      this.token = t;
      this.address = t && `0x${'a'.repeat(40)}`;
      fs.forEach((f) => f());
    },
    wallets: async () => [{ id: 'w', name: 'Test wallet', icon: '', provider: {} }],
    refresh: async () => null,
  };
}

/** The switch on its page */
function page(token: string | null = null, chosen?: 'on' | 'off') {
  if (chosen) store.set(KEY, chosen);
  const root = new El();
  const box = new El();
  const [on, off, toast] = [new El(), new El(), new El()];
  on.dataset.onlineSet = 'on';
  off.dataset.onlineSet = 'off';
  box.parts = { '[data-online-dot]': [new El()], '[data-online-set]': [on, off] };
  root.parts = { '[data-online-switch]': [box], '[data-toast]': [toast] };
  const account = fakeAccount(token);
  const p = { root, on, off, toast, account, cards: 0, told: '', heard: [] as boolean[], sw: null as unknown as ReturnType<typeof createOnlineSwitch> };
  p.sw = createOnlineSwitch(root as any, account, () => p.cards++, (why) => (p.told = why));
  p.sw.onChange((v) => p.heard.push(v));
  return p;
}

test('online takes the choice and a log-in, both', () => {
  assert.equal(onlineNow(true, TOKEN), true);
  for (const [c, t] of [[true, null], [false, TOKEN], [false, null], [true, '']] as const) assert.equal(onlineNow(c, t), false);
});

test('without a log-in the city starts offline and says nothing; Online opens the card; logging in goes online, out goes offline', () => {
  const p = page();
  assert.equal(p.sw.on, false);
  assert.equal(p.root.dataset.online, 'off');
  assert.deepEqual([p.cards, p.toast.textContent, p.heard], [0, '', []]);
  p.on.click();
  assert.equal(p.sw.on, false);
  assert.deepEqual([p.cards, p.toast.textContent, p.heard], [1, '', []]);
  p.account.set(TOKEN);
  assert.equal(p.sw.on, true);
  assert.equal(p.root.dataset.online, 'on');
  assert.deepEqual([p.cards, p.toast.textContent, p.heard], [1, 'Online · walk to join others', [true]]);
  // (other news of the account changes nothing)
  p.account.set(TOKEN);
  assert.deepEqual(p.heard, [true]);
  p.account.set(null);
  assert.equal(p.sw.on, false);
  assert.deepEqual([p.toast.textContent, p.heard], ['Offline · solo walking', [true, false]]);
});

test('the saved choice survives: whoever chose Offline stays offline after logging in', () => {
  const p = page(null, 'off');
  p.account.set(TOKEN);
  assert.equal(p.sw.on, false);
  assert.equal(store.get(KEY), 'off');
  assert.deepEqual(p.heard, []);
  p.on.click();
  assert.deepEqual([p.sw.on, p.cards, store.get(KEY)], [true, 0, 'on']);
  // Logging out isn't choosing Offline
  p.account.set(null);
  assert.equal(store.get(KEY), 'on');
  // ... and choosing it while logged out is
  p.off.click();
  assert.equal(store.get(KEY), 'off');
  p.account.set(TOKEN);
  assert.equal(p.sw.on, false);
});

test('logged in, the city starts online as before', () => {
  const p = page(TOKEN);
  assert.deepEqual([p.sw.on, p.cards, p.toast.textContent], [true, 0, '']);
});

test('turned away, the city goes offline and says why; the choice is kept, and Online tries again', () => {
  const p = page(TOKEN, 'on');
  p.sw.refuse('Not now.');
  assert.deepEqual([p.sw.on, p.sw.refused, p.told, p.toast.textContent, p.heard], [false, 'Not now.', 'Not now.', '', [false]]);
  assert.equal(store.get(KEY), 'on');
  p.on.click();
  assert.ok(p.toast.classes.has('is-on'));
  assert.deepEqual([p.sw.on, p.sw.refused, p.cards, p.heard], [true, '', 0, [false, true]]);
  // Another wallet isn't held to it
  p.sw.refuse('Not now.');
  assert.ok(!p.toast.classes.has('is-on'));
  p.account.set(null);
  // (logged out by it: no second word)
  assert.ok(!p.toast.classes.has('is-on'));
  p.account.set('b'.repeat(64));
  assert.equal(p.sw.on, true);
});

test('what a banned player reads', () => {
  const until = new Date(2027, 0, 7, 18, 0).getTime();
  assert.equal(bannedLine(until, 'cheating'), "You can't play online until 7 Jan, 18:00. Reason: cheating.");
  assert.equal(bannedLine(null, 'cheating'), "You can't play online with this wallet. Reason: cheating.");
  assert.equal(bannedLine(null, 'harassment'), "You can't play online with this wallet. Reason: harassment.");
  assert.equal(bannedLine(null, 'disruptive'), "You can't play online with this wallet. Reason: disruptive play.");
  assert.equal(bannedLine(null, 'evading'), "You can't play online with this wallet. Reason: getting round a ban.");
  for (const why of ['', 'other', 'toString', '<b>']) assert.equal(bannedLine(null, why), "You can't play online with this wallet.");
  // Never a minute too early
  assert.equal(bannedLine(until + 1, ''), "You can't play online until 7 Jan, 18:01.");
  assert.equal(bannedLine(new Date(2027, 0, 8, 0, 5).getTime(), ''), "You can't play online until 8 Jan, 00:05.");
});

/** A connection whose server does as it's told */
function wire() {
  const socks: any[] = [];
  put('WebSocket', class {
    readyState = 1;
    sent: any[] = [];
    onopen!: () => void;
    onmessage!: (e: unknown) => void;
    onclose!: (e: unknown) => void;
    constructor() {
      socks.push(this);
    }
    send(s: string) {
      this.sent.push(JSON.parse(s));
    }
    close() {}
  });
  const net = createNetClient('https://game.test', () => TOKEN);
  const states: [NetState, string?, number?][] = [];
  net.onState((...s) => states.push(s));
  net.connect();
  return { net, socks, states };
}

test('the browser says hello with its log-in alone', () => {
  const { socks } = wire();
  socks[0].onopen();
  assert.deepEqual(socks[0].sent, [{ t: 'hello', v: PROTOCOL, auth: TOKEN }]);
});

test('a banned player is told once, and doesn’t come back by themselves', () => {
  const { socks, states } = wire();
  socks[0].onmessage({ data: JSON.stringify({ t: 'banned', until: null, why: 'cheating' }) });
  socks[0].onclose({ code: 4007 });
  mock.timers.tick(60_000);
  assert.equal(socks.length, 1);
  assert.deepEqual(states.slice(1), [['error', "You can't play online with this wallet. Reason: cheating.", 4007]]);
});

test('no good log-in, or a ban whose message was lost: no coming straight back either; a dropped line does', () => {
  for (const [code, line] of [[4006, 'Log in to play online'], [4007, "You can't play online right now"]] as const) {
    const { socks, states } = wire();
    socks[0].onclose({ code });
    mock.timers.tick(60_000);
    assert.equal(socks.length, 1);
    assert.deepEqual(states.at(-1), ['error', line, code]);
  }
  const { socks } = wire();
  socks[0].onclose({ code: 1011 });
  mock.timers.tick(60_000);
  assert.ok(socks.length > 1);
});

/** The card, open */
async function card(token: string | null, hooks: Partial<AccountHooks> = {}) {
  const root = new El();
  const box = new El();
  const body = new El();
  const opener = new El();
  box.parts = { '[data-account-body]': [body] };
  root.parts = { '[data-account]': [box], '[data-account-open]': [opener] };
  const account = fakeAccount(token);
  createAccountUI(root as any, account as any, { online: () => false, goOnline() {}, rename() {}, opened() {}, refused: () => '', ...hooks });
  opener.click();
  await new Promise((r) => setImmediate(r));
  return body.innerHTML;
}

test('the card logs in with the city offline, and says what is kept', async () => {
  const html = await card(null);
  assert.match(html, /data-account-wallet="w"/);
  assert.match(html, /Your wallet address and play record are kept to run the online city\./);
  assert.doesNotMatch(html, /data-account-online/);
});

test('logged in but offline, the card offers to go online, and says why not if turned away', async () => {
  const html = await card(TOKEN);
  assert.match(html, /data-account-online/);
  assert.match(html, /data-account-logout/);
  assert.match(await card(TOKEN, { refused: () => "You can't play online <now>." }), /You can&#39;t play online &#60;now&#62;\./);
});

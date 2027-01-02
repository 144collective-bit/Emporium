// Playing online takes a wallet: the Online / Offline switch (online.ts), the log-in card (account-ui.ts) and the
// connection (net/client.ts), on a stand-in page: only the handful of things they ask of one.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { bannedLine, createNetClient, type NetState } from '../src/scripts/net/client';
import { createOnlineSwitch, onlineNow } from '../src/scripts/city3d/online';
import { createAccount } from '../src/scripts/city3d/account';
import { createMultiplayer } from '../src/scripts/city3d/multiplayer';
import { createPvpView } from '../src/scripts/city3d/pvp-view';
import { lostNote } from '../src/scripts/net/solo';
import { createAccountUI, type AccountHooks } from '../src/scripts/city3d/account-ui';
import { PROTOCOL } from '../src/scripts/net/protocol';

const KEY = 'degen-city-online-v1';
const TOKEN = 'a'.repeat(64);

/** A page with everything on it (`walking()`): whatever's looked for is there */
let whole = false;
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
  style = { setProperty() {}, getPropertyValue: () => '' } as Record<string, unknown>;
  children: El[] = [];
  prepend() {}
  querySelector(s: string) {
    return this.parts[s]?.[0] ?? (whole ? (this.parts[s] = [new El()])[0] : null);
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
  append() {}
  before() {}
  after() {}
  remove() {}
  replaceChildren() {}
  createElement() {
    return new El();
  }
  click() {
    this.on.click?.forEach((f) => f({ target: this }));
  }
}

const store = new Map<string, string>();
const g = globalThis as any;
const real = { fetch: g.fetch, window: g.window, document: g.document, localStorage: g.localStorage, WebSocket: g.WebSocket };
/** (not plain assignment: newer Nodes have a localStorage of their own) */
const put = (k: string, value: unknown) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  store.clear();
  put('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
  put('window', globalThis);
  put('document', new El());
  put('HTMLInputElement', class {});
  put('IntersectionObserver', class { observe() {} });
  put('matchMedia', () => ({ matches: false, addEventListener() {} }));
  put('addEventListener', () => {});
});
afterEach(() => {
  mock.timers.reset();
  whole = false;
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
    profileChanged() {},
    refused: [] as (string | null)[],
    expired(t: string | null) {
      this.refused.push(t);
      this.set(null);
    },
  };
}

/** The switch on its page; `solo`: with playing alone brought back (net/solo.ts), which is when there's a switch to press */
function page(token: string | null = null, chosen?: 'on' | 'off', solo = true) {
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
  p.sw = createOnlineSwitch(root as any, account, () => p.cards++, (why) => (p.told = why), solo);
  p.sw.onChange((v) => p.heard.push(v));
  return p;
}

test('online takes the choice and a log-in, both', () => {
  assert.equal(onlineNow(true, TOKEN, true), true);
  for (const [c, t] of [[true, null], [false, TOKEN], [false, null], [true, '']] as const) assert.equal(onlineNow(c, t, true), false);
});

test('with nobody playing alone the city is always the shared one, and only the way in asks for a log-in', () => {
  for (const [token, chosen] of [[null, 'on'], [null, 'off'], [TOKEN, 'off']] as const) {
    const p = page(token, chosen, false);
    assert.equal(p.sw.on, true);
    p.sw.set(false);
    assert.deepEqual([p.sw.on, store.get(KEY), p.heard], [true, chosen, []]);
    p.sw.refuse('Not now.');
    assert.deepEqual([p.sw.on, p.sw.refused, p.told], [true, 'Not now.', '']);
    p.sw.set(true);
    assert.deepEqual([p.sw.refused, p.cards, store.get(KEY), p.toast.textContent], ['', token ? 0 : 1, chosen, '']);
  }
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

/** Connections, whose server does as it's told */
function sockets() {
  const socks: any[] = [];
  put('WebSocket', class {
    readyState = 1;
    sent: any[] = [];
    onopen!: () => void;
    onmessage!: (e: unknown) => void;
    onclose!: (e: unknown) => void;
    url: string;
    constructor(url: string) {
      this.url = url;
      socks.push(this);
    }
    send(s: string) {
      this.sent.push(JSON.parse(s));
    }
    close() {}
  });
  return socks;
}
function wire() {
  const socks = sockets();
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

test('somebody coming in says which start his page has ready; once he walks, no more', () => {
  const socks = sockets();
  let start: number | undefined = 4;
  createNetClient('https://game.test', () => TOKEN, () => null, () => start).connect();
  socks[0].onopen();
  assert.equal(socks[0].sent[0].s, 4);
  start = undefined;
  socks[0].onclose({ code: 1006 });
  mock.timers.tick(1000);
  socks[1].onopen();
  assert.ok(!('s' in socks[1].sent[0]));
});

test('a friend’s link asks for its city, and a dropped connection for the one he was in', () => {
  const socks = sockets();
  let city: number | null = null;
  const net = createNetClient('https://game.test', () => TOKEN, () => city);
  net.connect();
  assert.equal(socks[0].url, 'wss://game.test/play');
  city = 7;
  socks[0].onclose({ code: 1006 });
  mock.timers.tick(1000);
  assert.equal(socks[1].url, 'wss://game.test/play?city=7');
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
function cardOn(token: string | null, hooks: Partial<AccountHooks> = {}) {
  const root = new El();
  const box = new El();
  const body = new El();
  const opener = new El();
  box.parts = { '[data-account-body]': [body] };
  root.parts = { '[data-account]': [box], '[data-account-open]': [opener] };
  const account = fakeAccount(token);
  const ui = createAccountUI(root as any, account as any, { online: () => false, goOnline() {}, rename() {}, opened() {}, refused: () => '', ...hooks });
  /** Presses one of its buttons, by what's on it */
  const press = (dataset: Record<string, string>) => box.on.click.forEach((f) => f({ target: Object.assign(new El(), { dataset }) }));
  return { ui, account, body, opener, press };
}
async function card(token: string | null, hooks: Partial<AccountHooks> = {}) {
  const { opener, body } = cardOn(token, hooks);
  opener.click();
  await new Promise((r) => setImmediate(r));
  return body.innerHTML;
}

test('Play without a log-in: the card, then on by itself once logged in; closed without, back', async () => {
  const c = cardOn(null, { online: () => true });
  const said: boolean[] = [];
  void c.ui.logIn().then((v) => said.push(v));
  assert.equal(c.ui.isOpen, true);
  c.ui.close();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(said, [false]);
  void c.ui.logIn().then((v) => said.push(v));
  c.account.set(TOKEN);
  await new Promise((r) => setImmediate(r));
  assert.deepEqual([said, c.ui.isOpen], [[false, true], false]);
  // Logged in already: nothing to ask
  void c.ui.logIn().then((v) => said.push(v));
  await new Promise((r) => setImmediate(r));
  assert.deepEqual([said.length, c.ui.isOpen], [3, false]);
});
test('... asked before anything loads, and with nothing of it where there is no game server', () => {
  const src = readFileSync('src/components/CityMap.astro', 'utf8');
  const enter = src.slice(src.indexOf('async function enter('), src.indexOf("start.querySelector('[data-start-single]')!.addEventListener"));
  assert.ok(enter.indexOf('.ui.logIn()') > 0 && enter.indexOf('.ui.logIn()') < enter.indexOf("classList.add('is-joining')"));
  assert.match(src, /const wallet = server \? import\('\.\.\/scripts\/city3d\/walletstart'\)/);
});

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

test('the delete page says what goes from the game and what stays', async () => {
  const c = cardOn(TOKEN, { online: () => true });
  c.account.me = { address: c.account.address, chain: 943, profile: { name: 'Neon Fox 001', rank: 'rookie', total: 0 } } as any;
  c.opener.click();
  await new Promise((r) => setImmediate(r));
  c.press({ accountPage: 'delete' });
  await new Promise((r) => setImmediate(r));
  assert.match(c.body.innerHTML, /Delete profile\?/);
  assert.match(c.body.innerHTML, /name, look, rank and score go from the game\./);
  assert.match(c.body.innerHTML, /play record kept with your wallet stays\./);
  assert.doesNotMatch(c.body.innerHTML, /for good/);
});

/** Walking in the city, with the switch and the connection wired together as netparts.ts does, on a site with a game server */
function walking(token: string | null) {
  const socks = sockets();
  const p = page(token, undefined, false);
  whole = true;
  const mp = createMultiplayer({
    server: 'https://game.test',
    root: p.root as any,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    low: true,
    sfx() {},
    walk: { active: true, own: { vehicle: null, left: [] }, position: new THREE.Vector3() } as any,
    combat: { setNet() {} } as any,
    profile: { setOnline() {}, onLookChange() {}, onRename() {} } as any,
    online: p.sw,
    wallet: { account: p.account as any, hooks: {} as any, ui: { refresh() {} } as any },
    opened() {},
  });
  mp.walkChanged(true);
  const part = (s: string) => p.root.querySelector(s)!;
  return { ...p, sw: p.sw, mp, socks, page: p, status: () => part('[data-mp-status]').textContent, toastText: () => (part('[data-mp-toast]').hidden ? '' : part('[data-mp-toast]').textContent), rejoin: () => part('[data-mp-join]').click() };
}

test('logging in while walking joins once; another wallet joins again; logged out is out', () => {
  const c = walking(null);
  mock.timers.tick(60_000);
  assert.deepEqual([c.socks.length, c.page.cards], [0, 0]);
  c.account.set(TOKEN);
  assert.equal(c.socks.length, 1);
  c.socks[0].onopen();
  assert.equal(c.socks[0].sent[0].auth, TOKEN);
  // (other news of the account changes nothing)
  c.account.set(TOKEN);
  assert.equal(c.socks.length, 1);
  c.account.set('b'.repeat(64));
  assert.equal(c.socks.length, 2);
  c.socks[1].onopen();
  assert.equal(c.socks[1].sent[0].auth, 'b'.repeat(64));
  c.account.set(null);
  mock.timers.tick(60_000);
  assert.deepEqual([c.socks.length, c.toastText()], [2, 'Log in to play online · Menu › Online to rejoin']);
  c.account.set(TOKEN);
  assert.equal(c.socks.length, 3);
});

test('turned away while walking: it says why and stays said; only a log-in the server refused is forgotten', () => {
  for (const [code, line, refused] of [[4006, 'Log in to play online', [TOKEN]], [4007, "You can't play online with this wallet. Reason: cheating.", []]] as const) {
    const c = walking(TOKEN);
    assert.equal(c.socks.length, 1);
    c.socks[0].onopen();
    if (code === 4007) c.socks[0].onmessage({ data: JSON.stringify({ t: 'banned', until: null, why: 'cheating' }) });
    c.socks[0].onclose({ code });
    assert.deepEqual([c.sw.refused, c.status(), store.get(KEY)], [line, line, undefined]);
    assert.deepEqual(c.account.refused, refused);
    assert.equal(c.account.token, code === 4006 ? null : TOKEN);
    // (a ban's line is the whole of it)
    assert.equal(c.toastText(), code === 4007 ? line : `${line} · Menu › Online to rejoin`);
    // Stopping and walking on, and news of the account, don't try again by themselves
    c.mp.walkChanged(false);
    c.mp.walkChanged(true);
    c.account.set(c.account.token);
    mock.timers.tick(60_000);
    assert.equal(c.socks.length, 1);
    // Rejoin does, with a log-in; without one it opens the card
    c.rejoin();
    assert.deepEqual([c.socks.length, c.page.cards], code === 4006 ? [1, 1] : [2, 0]);
  }
  // A full city, or the other tab, isn't being turned away: nor do they come back on any news
  const c = walking(TOKEN);
  c.socks[0].onclose({ code: 4001 });
  c.account.set(TOKEN);
  assert.deepEqual([c.sw.on, c.sw.refused, c.account.token, c.socks.length], [true, '', TOKEN, 1]);
  c.rejoin();
  assert.equal(c.socks.length, 2);
});

test('put out of the city as he lies dead, he is stood up where he fell, once', () => {
  whole = true;
  document.createElement = (() => Object.assign(new El(), { children: [new El(), new El(), new El()] })) as any;
  const ups: { x: number; z: number; yaw: number }[] = [];
  const walk = { position: new THREE.Vector3(3, 0, 4), facing: Math.PI, die() {}, rise: (at: (typeof ups)[0]) => ups.push(at), layer: () => false };
  const view = createPvpView({ root: new El(), scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), low: true, sfx() {}, walk, combat: {}, other: () => null, fell() {}, back() {}, hold() {}, parked: () => [], groundAt: () => 0, rayWorld: () => null } as any);
  view.join(1, null as any);
  view.leave();
  assert.equal(ups.length, 0, 'alive, he is left as he is');
  view.join(1, null as any);
  view.event(['d', 2, 1, 0, 3, 1, 4, 0, 0, 1, 0, -1, 1] as any);
  assert.equal(view.dead, true);
  view.leave();
  view.leave();
  assert.deepEqual([view.dead, ups.map((u) => [u.x, u.z, u.yaw])], [false, [[3, 4, 0]]]);
});

test("the safe seconds show as he arrives, before the server's first word, and go by the clock until it agrees", () => {
  whole = true;
  document.createElement = (() => Object.assign(new El(), { children: [new El(), new El(), new El()] })) as any;
  let now = 50_000;
  const clock = mock.method(performance, 'now', () => now);
  const walk = { position: new THREE.Vector3(3, 0, 4), facing: 0, die() {}, rise() {}, layer: () => false };
  const view = createPvpView({ root: new El(), scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), low: true, sfx() {}, walk, combat: {}, near: () => null, other: () => null, fell() {}, back() {}, hold() {}, parked: () => [], groundAt: () => 0, rayWorld: () => null } as any);
  const me = (told: number) => view.me(100, 0, 2, told);
  const frame = (ms: number) => ((now += ms), view.update(Math.min(0.1, ms / 1000)));
  try {
    view.join(1, null as any);
    frame(16);
    assert.equal(view.safe, 0, 'not in the street yet');
    // There: at once, with no frame between; a frame of 1.2 s, which the game counts as 0.1, takes 1.2 off
    view.arrived();
    assert.equal(view.safe, 3);
    frame(1200);
    assert.equal(view.safe, 2);
    // Late messages from before the server knew where he was, then from the start: neither moves it
    me(0.4);
    frame(1);
    assert.equal(view.safe, 2);
    me(2.97);
    me(2.1);
    frame(1);
    assert.equal(view.safe, 2);
    // A shot ended them
    me(0);
    frame(16);
    assert.equal(view.safe, 0);

    // With no word at all they end by themselves, and a late one doesn't bring them back for a blink
    view.join(1, null as any);
    view.arrived();
    frame(3100);
    assert.equal(view.safe, 0);
    me(0.9);
    frame(16);
    assert.equal(view.safe, 0);
    me(0);
    // Later, out of a door: the server's, from the top
    me(3);
    frame(16);
    assert.equal(view.safe, 3);
  } finally {
    clock.mock.restore();
  }
});

test('a ban is said as it is, with nothing after it', () => {
  assert.equal(lostNote('error', bannedLine(null, 'cheating'), 4007), "You can't play online with this wallet. Reason: cheating.");
});

test('logging out in an old tab ends its own log-in there and on the server, never a newer one from another tab', async () => {
  const KEPT = 'degen-city-account-v1';
  const logIn = (token: string) => JSON.stringify({ address: `0x${'a'.repeat(40)}`, token });
  const fresh = logIn('b'.repeat(64));
  const ended: string[] = [];
  put('fetch', async (url: string, init: any) => (ended.push(`${url} ${init.headers.Authorization}`), new Response('{}')));
  for (const [kept, after] of [[logIn(TOKEN), undefined], [fresh, fresh]]) {
    store.set(KEPT, logIn(TOKEN));
    const tab = createAccount('https://game.test');
    store.set(KEPT, kept!);
    await tab.logout();
    assert.deepEqual([tab.token, tab.address, store.get(KEPT)], [null, null, after]);
    assert.deepEqual(ended.splice(0), [`https://game.test/auth/logout Bearer ${TOKEN}`]);
    // (pressed again: nothing left to end)
    await tab.logout();
    assert.deepEqual([store.get(KEPT), ended], [after, []]);
  }
});

test('a log-in the server refuses is forgotten, but never a newer one from another tab', async () => {
  const KEPT = 'degen-city-account-v1';
  const logIn = (token: string) => JSON.stringify({ address: `0x${'a'.repeat(40)}`, token });
  const [old, fresh] = [logIn(TOKEN), logIn('b'.repeat(64))];
  type A = ReturnType<typeof createAccount>;
  const ways: Record<string, (a: A) => unknown> = { room: (a) => a.expired(TOKEN), refresh: (a) => a.refresh(), rename: (a) => a.rename(), name: (a) => a.setName('Trench77').catch(() => {}), everywhere: (a) => a.everywhere().catch(() => {}) };
  put('fetch', async () => new Response('{}', { status: 401 }));
  for (const [name, way] of Object.entries(ways)) {
    store.set(KEPT, old);
    const alone = createAccount('https://game.test');
    await way(alone);
    assert.deepEqual([alone.token, store.get(KEPT)], [null, undefined], name);
    store.set(KEPT, old);
    const stale = createAccount('https://game.test');
    store.set(KEPT, fresh);
    await way(stale);
    assert.deepEqual([stale.token, store.get(KEPT)], [null, fresh], name);
  }
  // Word of an old one doesn't end the one held now
  store.set(KEPT, fresh);
  const now = createAccount('https://game.test');
  now.expired(TOKEN);
  assert.equal(now.token, 'b'.repeat(64));
});

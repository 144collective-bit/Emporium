// The Desk (server/src/desk.ts) and its rules (desk-rules.ts): the game server's one exchange with its records. Who is
// online and who left, bans, and wiping a player's record. The database is a stand-in, and so is an object's storage.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  ERASED_MAX, LEFT_MAX, LINES_MAX, addLeft, banFor, cleanSeat, deskLink, lookWords, nextExchange, plainText, readAnswer, rosterOf, saidOf, scramble,
  type Erasure, type Roster, type Seat,
} from '../server/src/desk-rules';
import { DEFAULT_LOOK } from '../src/scripts/net/profile-data';
import { PROTOCOL } from '../src/scripts/net/protocol';
import { Storage, context, namespace, serverModule } from './serverkit';
import { TRENCH_STARTS } from '../src/scripts/city3d/trenchstart';

const T0 = Date.parse('2027-01-01T12:00:00Z');
const wallet = (c: string) => `0x${c.repeat(40)}`;
const [A, B, C] = ['a', 'b', 'c'].map(wallet);
const iso = (ms: number) => new Date(ms).toISOString();
const seat = (w: string, more: Partial<Seat> = {}): Seat => ({ wallet: w, name: 'Neon Fox 001', look: ['suit'], rank: 'rookie', score: 10, city: 'City 1', since: iso(T0 - 60_000), ...more });
const many = (n: number, make: (w: string, i: number) => Seat) => Array.from({ length: n }, (_, i) => make(`0x${i.toString(16).padStart(40, '0')}`, i));
const hash = (salt: string, w: string) => createHash('sha256').update(salt + w).digest('hex');
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const state = (more: Partial<Roster> = {}): Roster => ({ rooms: new Map(), left: [], erase: [], tried: 0, fails: 0, stuck: 0, ...more });

/* ---------- The rules ---------- */

test('a wallet is scrambled the way the records scramble it, in any case', async () => {
  const known = '964400ba708783622167ec1c9197f6416d95460c783234865bf487648bed5168';
  assert.equal(await scramble('salt', A), known);
  assert.equal(await scramble('salt', A.toUpperCase()), known);
});

test('a ban holds until its time, for good with none, and the longest of several counts', () => {
  const h = hash('s', A);
  const day = { h, until: T0 + 1000, reason: 'cheating' };
  const ever = { h, until: null, reason: 'harassment' };
  assert.equal(banFor([day], h, T0), day);
  assert.equal(banFor([day], h, T0 + 1000), null);
  assert.equal(banFor([day], hash('s', B), T0), null);
  assert.equal(banFor([day, ever], h, T0), ever);
  assert.equal(banFor([ever, day], h, T0), ever);
  assert.equal(banFor([day, { ...day, until: T0 + 5000 }], h, T0)?.until, T0 + 5000);
});

test('a room silent for 60 seconds is empty, and its players have left', () => {
  const rooms = new Map([
    ['City 1', { at: T0 - 59_000, seats: [seat(A)] }],
    ['City 2', { at: T0 - 60_000, seats: [seat(B)] }],
  ]);
  assert.deepEqual(rosterOf(rooms, T0), { online: [seat(A)], left: [seat(B)] });
});

test('an exchange every 30 seconds while anyone is online or anything is queued, and none otherwise', () => {
  const online = { rooms: new Map([['City 1', { at: T0, seats: [seat(A)] }]]) };
  assert.equal(nextExchange(state(), T0), null);
  assert.equal(nextExchange(state({ fails: 3, tried: T0 }), T0), null);
  assert.equal(nextExchange(state(online), T0), T0);
  assert.equal(nextExchange(state({ ...online, tried: T0 - 10_000 }), T0), T0 + 20_000);
  assert.equal(nextExchange(state({ left: [seat(A)], tried: T0 }), T0), T0 + 30_000);
  assert.equal(nextExchange(state({ erase: [{ id: id(1), wallet: A, at: null }], tried: T0 }), T0), T0 + 30_000);
  // (a room gone silent still has players to say have left)
  assert.equal(nextExchange(state({ rooms: new Map([['City 1', { at: 0, seats: [seat(A)] }]]), tried: T0 }), T0), T0 + 30_000);
});

test('after a failure it waits 30, 60, 120, then 300 seconds', () => {
  const waits = [1, 2, 3, 4, 5, 50].map((fails) => nextExchange(state({ left: [seat(A)], tried: T0, fails }), T0)! - T0);
  assert.deepEqual(waits, [30, 60, 120, 300, 300, 300].map((s) => s * 1000));
  // A wipe that keeps failing waits longer too, but never holds up an exchange somebody online needs
  const erase: Erasure[] = [{ id: id(1), wallet: B, at: null }];
  assert.equal(nextExchange(state({ erase, tried: T0, stuck: 9 }), T0), T0 + 300_000);
  assert.equal(nextExchange(state({ erase, tried: T0, stuck: 9, rooms: new Map([['City 1', { at: T0, seats: [seat(A)] }]]) }), T0), T0 + 30_000);
});

test('text is cleaned of what the records refuse, and cut to 40 characters', () => {
  assert.equal(plainText('a\u0000b\ud800c\udc00d'), 'abcd');
  assert.equal(plainText('🦊🦊'), '🦊🦊');
  assert.equal([...plainText('🦊'.repeat(60))].length, 40);
  assert.equal(plainText(7), '');
  const s = cleanSeat({ ...seat(A.toUpperCase().replace('0X', '0x')), name: 'x\u0000', look: ['ok\ud800', 5], city: 'c'.repeat(99), score: 3.7, extra: 'no' })!;
  assert.deepEqual(s, seat(A, { name: 'x', look: ['ok', ''], city: 'c'.repeat(40), score: 3 }));
  assert.equal(cleanSeat({ ...seat(A), score: NaN })!.score, 0);
  assert.equal(cleanSeat({ ...seat(A), look: Array(99).fill('x') })!.look.length, 40);
  for (const bad of [null, 'x', { ...seat(A), wallet: '0x12' }, { ...seat(A), since: 'yesterday' }]) assert.equal(cleanSeat(bad), null);
});

test('a look is sent as the pieces worn, by their ids', () => {
  assert.deepEqual(lookWords(DEFAULT_LOOK), ['suit', 'trousers', 'dress', 'cap']);
  assert.deepEqual(lookWords({ ...DEFAULT_LOOK, character: 'smilex', hat: null, faceGear: 'ski', bag: 'sling' }), ['smilex', 'suit', 'trousers', 'dress', 'ski', 'sling']);
});

test('those who left are kept one line a wallet, from their latest visit, up to a limit', () => {
  const old = seat(A, { score: 1, since: iso(T0 - 9000) });
  const now = seat(A, { score: 2, since: iso(T0) });
  assert.deepEqual(addLeft([old, seat(B)], [now]), [seat(B), now]);
  assert.deepEqual(addLeft([now], [old]), [now]);
  const lots = many(LEFT_MAX + 5, (w) => seat(w));
  assert.deepEqual(addLeft(lots, []), lots.slice(5));
});

test('what is said never goes over what the records take, and some of those who left always fit', () => {
  const online = many(LINES_MAX + 50, (w, i) => seat(w, { since: iso(T0 - i) }));
  const left = many(LINES_MAX + 50, (w) => seat(w.replace('0x0', '0xf')));
  const erase = Array.from({ length: ERASED_MAX + 9 }, (_, i): Erasure => ({ id: id(i), wallet: C, at: T0 }));
  const said = saidOf(state({ rooms: new Map([['City 1', { at: T0, seats: online }]]), left, erase }), T0);
  assert.equal(said.online.length + said.left.length, LINES_MAX);
  assert.ok(said.left.length >= 500);
  assert.equal(said.left[0], left[0]);
  assert.equal(said.erased.length, ERASED_MAX);
  assert.ok(LINES_MAX <= 2000 && ERASED_MAX <= 2000);
  assert.equal(saidOf(state({ left }), T0).left.length, LINES_MAX);
});

test('nothing is said of a wallet being wiped, and only a finished wipe is acknowledged', () => {
  const erase: Erasure[] = [{ id: id(1), wallet: A, at: null }, { id: id(2), wallet: B, at: T0 }];
  const rooms = new Map([['City 1', { at: T0, seats: [seat(A), seat(C)] }]]);
  assert.deepEqual(saidOf(state({ rooms, erase, left: [seat(B)] }), T0), { online: [seat(C)], left: [], erased: [id(2)] });
});

test('an answer is read strictly, but for fields nobody knows and missing wipes', () => {
  const h = hash('s', A);
  const ban = { h, until: '2027-01-02T08:50:00.123456+00:00', reason: 'cheating', more: 1 };
  assert.deepEqual(readAnswer({ salt: 's', bans: [ban, { ...ban, until: null }], erase: [{ id: id(1), wallet: A }], drops: [] }), {
    salt: 's',
    bans: [{ h, until: Date.parse('2027-01-02T08:50:00.123Z'), reason: 'cheating' }, { h, until: null, reason: 'cheating' }],
    erase: [{ id: id(1), wallet: A }],
  });
  assert.deepEqual(readAnswer({ salt: 's', bans: [] }), { salt: 's', bans: [], erase: [] });
  const wrong = [
    null, [], 'x', {}, { salt: 's' }, { bans: [] }, { salt: '', bans: [] }, { salt: 's', bans: null }, { salt: 's', bans: {} },
    { salt: 's', bans: [null] }, { salt: 's', bans: [{ ...ban, h: 'x' }] }, { salt: 's', bans: [{ h, reason: 'x' }] }, { salt: 's', bans: [{ ...ban, until: 'soon' }] },
    { salt: 's', bans: [], erase: {} }, { salt: 's', bans: [], erase: [{ id: id(1) }] }, { salt: 's', bans: [], erase: [{ id: 'x', wallet: A }] },
  ];
  for (const w of wrong) assert.equal(readAnswer(w), null, JSON.stringify(w));
});

test('any setting missing or empty: no records', () => {
  const all = { RECORDS_URL: 'https://records.test/', RECORDS_PUBLIC_KEY: 'pub', RECORDS_KEY: 'key' };
  assert.deepEqual(deskLink(all), { url: 'https://records.test/rest/v1/rpc/game_sync', publicKey: 'pub', key: 'key' });
  for (const k of Object.keys(all)) for (const v of ['', ' ', undefined]) assert.equal(deskLink({ ...all, [k]: v }), null);
});

/* ---------- The Desk itself ---------- */

const { Desk } = await serverModule('desk');
const { Accounts } = await serverModule('accounts');
const { Profile } = await serverModule('profile');
const { City } = await serverModule('room');
const { Room } = await serverModule('door');
const { Boards } = await serverModule('boards');
const { Deeds } = await serverModule('deeds');

type Reply = { status?: number; body?: unknown } | 'down' | 'hang';
/** The owner's wallet: with one, players may type a name */
const OWNER = wallet('e');
const NAMES = { OWNER_WALLET: OWNER };
const ON = { RECORDS_URL: 'https://records.test', RECORDS_PUBLIC_KEY: 'public', RECORDS_KEY: 'the-secret-key' };
const realFetch = globalThis.fetch;
const realWarn = console.warn;

/** Lets everything that isn't waiting on the clock run */
const settle = async () => {
  for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r));
};

/** A Desk with the database, the log-ins, the profiles and the rooms it talks to */
function world(settings: Record<string, string> = ON) {
  const w = {
    storage: new Storage(),
    /** Each exchange: what was asked, and how */
    asked: [] as { url: string; init: any; said: any }[],
    replies: [] as Reply[],
    answer: { salt: 's', bans: [], erase: [] } as Record<string, unknown>,
    /** What was done, in order */
    did: [] as string[],
    orders: [] as { room: string; out: any[] }[],
    warned: [] as string[],
    fail: new Set<string>(),
    desk: null as any,
    ctx: null as ReturnType<typeof context> | null,
    env: { ...settings } as any,
  };
  const call = (what: string) => async () => {
    if (w.fail.has(what.split(' ')[0])) throw new Error(`no ${what}`);
    w.did.push(what);
  };
  w.env.ACCOUNTS = namespace(() => ({ forget: (a: string) => call(`forget ${a}`)(), erase: (a: string) => call(`erase ${a}`)() }));
  w.env.ROOMS = namespace((room) => ({
    async orders(o: any) {
      await call(`orders ${room}`)();
      w.orders.push({ room, out: o.out });
    },
  }));
  globalThis.fetch = (async (url: string, init: any) => {
    w.asked.push({ url, init, said: JSON.parse(init.body).p_said });
    w.did.push('ask');
    const r = w.replies.shift() ?? {};
    if (r === 'down') throw new TypeError(`fetch failed ${init.body}`);
    if (r === 'hang') return new Promise((_, no) => init.signal.addEventListener('abort', () => no(new Error('aborted'))));
    return new Response(JSON.stringify(r.body ?? w.answer), { status: r.status ?? 200 });
  }) as typeof fetch;
  console.warn = (...a: unknown[]) => void w.warned.push(a.join(' '));
  return w;
}
type World = ReturnType<typeof world>;

/** Cloudflare starts the Desk (again): a new object on the same storage, which the old one can't reach any more */
async function start(w: World) {
  if (w.ctx) w.ctx.storage = new Storage();
  const ctx = (w.ctx = context(w.storage));
  w.desk = new Desk(ctx, w.env);
  await ctx.ready;
}
async function desk(settings?: Record<string, string>) {
  const w = world(settings);
  await start(w);
  return w;
}
/** The clock on by `ms`, the timer going off when it's due */
async function pass(w: World, ms: number) {
  const end = Date.now() + ms;
  while (w.storage.alarm !== null && w.storage.alarm <= end) {
    mock.timers.tick(Math.max(0, w.storage.alarm - Date.now()));
    w.storage.alarm = null;
    let done = false;
    void w.desk.alarm().then(() => (done = true));
    await settle();
    // (a request that hangs is given up after 10 seconds)
    while (!done) {
      mock.timers.tick(1000);
      await settle();
    }
  }
  mock.timers.tick(Math.max(0, end - Date.now()));
  await settle();
}
/** As `pass`, with these players staying in City 1 */
async function play(w: World, ms: number, seats: Seat[]) {
  for (const end = Date.now() + ms; Date.now() < end; ) {
    await w.desk.seats('City 1', seats);
    await pass(w, Math.min(10_000, end - Date.now()));
  }
}
const banned = (w: string, until: string | null = null) => ({ h: hash('s', w), until, reason: 'cheating' });

beforeEach((t) => {
  mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: T0 });
  // Hashed at once: Node's own does it on another thread, which `settle` can't wait for (the first test uses the real one)
  if (!(t as { name?: string }).name?.startsWith('a wallet is scrambled')) mock.method(crypto.subtle, 'digest', async (_: string, b: Uint8Array) => new Uint8Array(createHash('sha256').update(b).digest()).buffer);
});
afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
  globalThis.fetch = realFetch;
  console.warn = realWarn;
});

test('the first player starts the exchange, and it goes on every 30 seconds until all are gone', async () => {
  const w = await desk();
  assert.equal(w.storage.alarm, null);
  await w.desk.seats('City 1', [seat(A)]);
  await pass(w, 0);
  assert.equal(w.asked.length, 1);
  const { url, init, said } = w.asked[0];
  assert.equal(url, 'https://records.test/rest/v1/rpc/game_sync');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.apikey, 'public');
  assert.equal(JSON.parse(init.body).p_key, 'the-secret-key');
  assert.deepEqual(said, { online: [seat(A)], left: [], erased: [] });
  await play(w, 60_000, [seat(A, { score: 50 })]);
  assert.equal(w.asked.length, 3);
  assert.deepEqual(w.orders[0], { room: 'City 1', out: [] });

  await w.desk.seats('City 1', []);
  await pass(w, 30_000);
  assert.deepEqual(w.asked[3].said, { online: [], left: [seat(A, { score: 50 })], erased: [] });
  assert.equal(w.storage.alarm, null);
  await pass(w, 3_600_000);
  assert.equal(w.asked.length, 4);
  // Nothing about them is kept
  assert.ok(!JSON.stringify([...w.storage.data]).includes(A));
});

test('a room that goes silent is emptied, and its players are said to have left once', async () => {
  const w = await desk();
  await w.desk.seats('City 1', [seat(A)]);
  await pass(w, 95_000);
  assert.deepEqual(w.asked.map((a) => [a.said.online.length, a.said.left.length]), [[1, 0], [1, 0], [0, 1]]);
  assert.equal(w.storage.alarm, null);
});

test('players of a room gone silent are kept to be said to have left, through a restart too', async () => {
  const w = await desk();
  await w.desk.seats('City 1', [seat(A)]);
  await pass(w, 0);
  w.replies = ['hang'];
  mock.timers.tick(60_000);
  w.storage.alarm = null;
  void w.desk.alarm();
  await settle();
  // The Desk goes in the middle of that exchange: the room is no longer kept, the player who left it is
  assert.deepEqual([...w.storage.data.keys()].filter((k) => k.startsWith('room:')), []);
  assert.deepEqual((w.storage.data.get('queue') as any).left, [seat(A)]);
  await start(w);
  await w.desk.mayJoin(B);
  assert.deepEqual(w.asked.at(-1)!.said, { online: [], left: [seat(A)], erased: [] });
});

test('an answer that points somewhere else isn’t followed: the key goes nowhere else', async () => {
  const w = await desk();
  w.replies = [{ status: 302 }];
  await w.desk.seats('City 1', [seat(A)]);
  await pass(w, 0);
  assert.equal(w.asked[0].init.redirect, 'manual');
  assert.deepEqual([w.asked.length, w.warned], [1, ['records: refused (302)']]);
});

test('no settings: no exchange, nothing kept, and everybody may join', async () => {
  for (const off of Object.keys(ON)) {
    const w = await desk({ ...ON, [off]: '' });
    await w.desk.seats('City 1', [seat(A)]);
    assert.deepEqual(await w.desk.mayJoin(A), { ok: true });
    await pass(w, 60_000);
    assert.equal(w.asked.length, 0);
    assert.equal(w.storage.data.size, 0);
    assert.equal(w.storage.alarm, null);
  }
});

test('with the records down the last bans still refuse, others play, and what is queued arrives once', async () => {
  const w = await desk();
  w.answer.bans = [banned(A)];
  await w.desk.seats('City 1', [seat(B), seat(C)]);
  await pass(w, 0);
  w.replies = Array(40).fill('down');
  await w.desk.seats('City 1', [seat(C)]);
  await play(w, 3_600_000, [seat(C)]);
  const tries = w.asked.length;
  assert.ok(tries >= 13 && tries <= 17, `${tries} tries in the hour`);
  assert.deepEqual(await w.desk.mayJoin(A), { ok: false, until: null, reason: 'cheating' });
  assert.deepEqual(await w.desk.mayJoin(C), { ok: true });
  // Back: the queued line goes with the next exchange, and not again
  w.replies = [];
  w.asked.length = 0;
  await play(w, 400_000, [seat(C)]);
  assert.deepEqual(w.asked[0].said.left, [seat(B)]);
  assert.ok(w.asked.length > 1 && w.asked.slice(1).every((a) => a.said.left.length === 0));
});

test('a failure says what kind it was, never who, the key or the answer', async () => {
  const w = await desk();
  await w.desk.seats('City 1', [seat(A)]);
  w.replies = ['down', { status: 401, body: { message: 'the-secret-key' } }, { body: { salt: 's', oops: A } }, { body: [] }, 'hang'];
  await play(w, 1_200_000, [seat(A)]);
  assert.equal(w.warned.length, 5);
  assert.match(w.warned[1], /401/);
  for (const line of w.warned) assert.ok(!/0x|secret|Neon|oops/.test(line), line);
});

test('a ban ends by itself between exchanges', async () => {
  const w = await desk();
  w.answer.bans = [banned(A, iso(T0 + 20_000))];
  assert.deepEqual(await w.desk.mayJoin(A), { ok: false, until: T0 + 20_000, reason: 'cheating' });
  mock.timers.tick(20_000);
  assert.deepEqual(await w.desk.mayJoin(A), { ok: true });
  assert.equal(w.asked.length, 1);
  // (nobody is online: asking didn't start the timer)
  assert.equal(w.storage.alarm, null);
});

test('an old copy is refreshed before anybody joins; two at once share one exchange', async () => {
  const w = await desk();
  await w.desk.mayJoin(A);
  mock.timers.tick(30_000);
  await w.desk.mayJoin(A);
  assert.equal(w.asked.length, 1);
  mock.timers.tick(1);
  w.answer.bans = [banned(A)];
  const [a, b] = await Promise.all([w.desk.mayJoin(A), w.desk.mayJoin(B)]);
  assert.deepEqual([a.ok, b.ok], [false, true]);
  assert.equal(w.asked.length, 2);
});

test('a join waits 2 seconds at most, then goes by the old copy, and a hanging request is given up', async () => {
  const w = await desk();
  w.answer.bans = [banned(A)];
  await w.desk.mayJoin(A);
  mock.timers.tick(31_000);
  w.replies = ['hang'];
  const said: unknown[] = [];
  for (const who of [A, B]) void w.desk.mayJoin(who).then((v: unknown) => said.push(v));
  await settle();
  mock.timers.tick(1_999);
  await settle();
  assert.equal(said.length, 0);
  mock.timers.tick(1);
  await settle();
  assert.deepEqual(said, [{ ok: false, until: null, reason: 'cheating' }, { ok: true }]);
  assert.equal(w.asked.length, 2);
  // It doesn't hang for ever: the next one can go
  mock.timers.tick(10_000);
  await settle();
  assert.equal(w.warned.length, 1);
  assert.deepEqual(await w.desk.mayJoin(B), { ok: true });
  assert.equal(w.asked.length, 3);
});

test('with the records down, a rush of joins is not a rush of requests', async () => {
  const w = await desk();
  w.replies = Array(50).fill('down');
  for (let i = 0; i < 20; i++) assert.deepEqual(await w.desk.mayJoin(A), { ok: true });
  assert.equal(w.asked.length, 1);
});

test('an answer that is not the expected shape changes nothing', async () => {
  const w = await desk();
  w.answer.bans = [banned(A)];
  await w.desk.seats('City 1', [seat(B)]);
  await pass(w, 0);
  await w.desk.seats('City 1', []);
  for (const body of [{ salt: 's' }, { salt: 's', bans: null }, { salt: 's', bans: [], erase: 'x' }, 'ok']) {
    const before = structuredClone([w.storage.data.get('known'), w.storage.data.get('queue')]);
    w.replies = [{ body }];
    await pass(w, w.storage.alarm! - Date.now());
    assert.deepEqual([w.storage.data.get('known'), w.storage.data.get('queue')], before);
    w.replies = ['down'];
    assert.equal((await w.desk.mayJoin(A)).ok, false);
  }
  w.replies = [];
  await pass(w, 300_000);
  assert.deepEqual(w.asked.at(-1)!.said.left, [seat(B)]);
});

test('a restart in the middle of an exchange: the same is said again, and the last bans hold', async () => {
  const w = await desk();
  w.answer.bans = [banned(A)];
  await w.desk.seats('City 1', [seat(B), seat(C)]);
  await pass(w, 0);
  await w.desk.seats('City 1', [seat(C)]);
  w.replies = ['hang'];
  mock.timers.tick(30_000);
  void w.desk.alarm();
  await settle();
  const cut = w.asked.at(-1)!;
  assert.deepEqual(cut.said.left, [seat(B)]);

  // The object is gone with its request. Cloudflare runs the alarm again on a new one
  w.replies = ['down'];
  w.storage.alarm = null;
  await start(w);
  await w.desk.alarm();
  assert.equal(w.asked.length, 3);
  assert.deepEqual(w.asked[2].said, cut.said);
  assert.equal((await w.desk.mayJoin(A)).ok, false);
  await w.desk.seats('City 1', [seat(C)]);
  await pass(w, 30_000);
  assert.equal(w.asked.length, 4);
  assert.deepEqual(w.asked[3].said, cut.said);
  await w.desk.seats('City 1', [seat(C)]);
  await pass(w, 30_000);
  assert.deepEqual(w.asked.at(-1)!.said.left, []);
});

test('the pace outlives the object: a restart neither hurries a failing exchange nor asks twice', async () => {
  const w = await desk();
  await w.desk.seats('City 1', [seat(A)]);
  await pass(w, 0);
  await w.desk.seats('City 1', []);
  w.replies = Array(9).fill('down');
  const at: number[] = [];
  for (let i = 0; i < 5; i++) {
    at.push(w.storage.alarm! - Date.now());
    await pass(w, w.storage.alarm! - Date.now());
    await start(w);
  }
  assert.deepEqual(at, [30, 30, 60, 120, 300].map((s) => s * 1000));
  // A heartbeat doesn't touch a timer that's already set
  const set = w.storage.alarms;
  await w.desk.seats('City 1', [seat(A)]);
  await w.desk.seats('City 1', [seat(A)]);
  assert.ok(w.storage.alarms - set <= 1);
});

test('somebody who leaves while an exchange is under way is said to have left in the next', async () => {
  const w = await desk();
  await w.desk.seats('City 1', [seat(A), seat(B)]);
  await pass(w, 0);
  await w.desk.seats('City 1', [seat(B)]);
  mock.timers.tick(30_000);
  w.storage.alarm = null;
  const run = w.desk.alarm();
  const late = seat(A, { score: 99, since: iso(T0 + 1000) });
  await w.desk.seats('City 1', [seat(B), late]);
  await w.desk.seats('City 1', [seat(B)]);
  await settle();
  await run;
  assert.deepEqual(w.asked[1].said.left, [seat(A)]);
  await pass(w, 30_000);
  assert.deepEqual(w.asked[2].said.left, [late]);
});

test('a banned player who is online is put out of their city', async () => {
  const w = await desk();
  w.answer.bans = [banned(A, iso(T0 + 1e6)), banned(C)];
  await w.desk.seats('City 1', [seat(A), seat(B)]);
  await w.desk.seats('City 2', [seat(wallet('d'))]);
  await pass(w, 0);
  assert.deepEqual(w.orders, [
    { room: 'City 1', out: [{ wallet: A, until: T0 + 1e6, reason: 'cheating' }] },
    { room: 'City 2', out: [] },
  ]);
});

const key = (w: string) => createHash('sha256').update(`wallet:${w}`).digest('hex');

test('a banned player in a city is named even when nothing can be written down, and the log says so', async () => {
  const w = await desk();
  w.answer.bans = [banned(A)];
  await w.desk.seats('City 1', [seat(B)], { run: 'r', n: 1 });
  await pass(w, 0);
  w.warned.length = 0;
  w.storage.put = async () => Promise.reject(new Error(`no room for ${A}`));
  const out = [{ wallet: A, until: null, reason: 'cheating' }];
  assert.deepEqual(await w.desk.seats('City 1', [seat(A), seat(B)], { run: 'r', n: 3 }), out);
  assert.deepEqual(w.warned, ['desk: who is in a city was not written down']);
  // (one that comes late is still passed over, and the next is heard)
  assert.deepEqual(await w.desk.seats('City 1', [seat(A)], { run: 'r', n: 2 }), []);
  assert.deepEqual(await w.desk.seats('City 1', [seat(A)], { run: 'r', n: 4 }), out);
  await settle();
});

test('a wipe: log-ins ended, put out, all that is kept erased, then acknowledged, once', async () => {
  const w = await desk();
  await w.desk.seats('City 1', [seat(A), seat(B)]);
  await w.desk.seats('City 1', [seat(B)]);
  w.replies = ['down'];
  await pass(w, 0);
  w.did.length = 0;
  w.answer.erase = [{ id: id(1), wallet: A }];
  await pass(w, 30_000);
  assert.deepEqual(w.did, ['ask', `forget ${A}`, 'orders City 1', `erase ${A}`]);
  assert.deepEqual(w.orders.at(-1)!.out, [{ wallet: A }]);

  // The answer to the acknowledgement is lost: it's said again, and no more once it got through
  w.answer.erase = [];
  w.replies = ['down'];
  await play(w, 120_000, [seat(B)]);
  const said = w.asked.slice(2).map((a) => a.said);
  assert.deepEqual(said.map((s) => s.erased), [[id(1)], [id(1)], [], []]);
  assert.ok(said.every((s) => !JSON.stringify(s).includes(A)));
  assert.equal(w.did.filter((d) => d.startsWith('erase')).length, 1);
  assert.ok(!JSON.stringify([...w.storage.data]).includes(A));
});

test('a wipe that fails anywhere is not acknowledged, and is tried again, with nobody online too', async () => {
  for (const part of ['forget', 'orders', 'erase']) {
    const w = await desk();
    await w.desk.seats('City 1', [seat(B)]);
    w.fail.add(part);
    w.answer.erase = [{ id: id(1), wallet: A }];
    await play(w, 60_000, [seat(B)]);
    await w.desk.seats('City 1', []);
    assert.ok(w.asked.length >= 2);
    assert.ok(w.asked.every((a) => a.said.erased.length === 0), part);
    if (part !== 'erase') assert.ok(!w.did.some((d) => d.startsWith('erase')), part);
    w.fail.clear();
    await start(w);
    await pass(w, 300_000);
    assert.ok(w.did.includes(`erase ${A}`), part);
    assert.ok(w.asked.some((a) => a.said.erased[0] === id(1)), part);
    assert.ok(!w.warned.some((l) => l.includes('0x')), part);
  }
});

test('a wiped player’s old lines never come back, and a new log-in is a new record', async () => {
  const w = await desk();
  await w.desk.seats('City 1', [seat(A), seat(B)]);
  w.answer.erase = [{ id: id(1), wallet: A }];
  await pass(w, 0);
  w.answer.erase = [];
  // Their city says they're going, from before the wipe
  await w.desk.seats('City 1', [seat(B)]);
  // They log in afresh, play, and leave before the wipe is acknowledged
  const fresh = seat(A, { since: iso(Date.now() + 5000) });
  await w.desk.seats('City 1', [seat(B), fresh]);
  await w.desk.seats('City 1', [seat(B)]);
  await pass(w, 30_000);
  assert.deepEqual(w.asked[1].said, { online: [seat(B)], left: [], erased: [id(1)] });
  await w.desk.seats('City 1', [seat(B)]);
  await pass(w, 30_000);
  assert.deepEqual(w.asked[2].said, { online: [seat(B)], left: [fresh], erased: [] });
});

test('a player who leaves while their wipe is still being tried doesn’t come back either', async () => {
  const w = await desk();
  await w.desk.seats('City 1', [seat(A), seat(B)]);
  w.fail.add('forget');
  w.answer.erase = [{ id: id(1), wallet: A }];
  await pass(w, 0);
  await w.desk.seats('City 1', [seat(B)]);
  w.fail.clear();
  await play(w, 30_000, [seat(B)]);
  w.answer.erase = [];
  await play(w, 90_000, [seat(B)]);
  assert.deepEqual(w.asked.map((a) => a.said.erased.length), [0, 0, 1, 0, 0]);
  assert.ok(w.asked.slice(1).every((a) => !JSON.stringify(a.said).includes(A)));
  assert.ok(!JSON.stringify([...w.storage.data]).includes(A));
});

test('found still in a city while the wipe is being acknowledged, they are wiped again all the same', async () => {
  const w = await desk();
  await w.desk.seats('City 1', [seat(B)]);
  w.answer.erase = [{ id: id(1), wallet: A }];
  await pass(w, 0);
  w.answer.erase = [];
  mock.timers.tick(30_000);
  w.storage.alarm = null;
  const run = w.desk.alarm();
  while (w.asked.length < 2) await Promise.resolve();
  await w.desk.seats('City 2', [seat(A)]);
  await settle();
  await run;
  assert.deepEqual(w.asked[1].said.erased, [id(1)]);
  assert.equal(w.did.filter((d) => d.startsWith('erase')).length, 2);
  await w.desk.seats('City 2', []);
  await w.desk.seats('City 1', [seat(B)]);
  await pass(w, 30_000);
  assert.deepEqual([w.asked[2].said.left, w.asked[2].said.erased], [[], [id(1)]]);
});

test('somebody still in a city after their wipe is wiped again before it is acknowledged', async () => {
  const w = await desk();
  await w.desk.seats('City 1', [seat(B)]);
  w.answer.erase = [{ id: id(1), wallet: A }];
  await pass(w, 0);
  // They were joining as it happened, in a city that wasn't open yet
  await w.desk.seats('City 2', [seat(A, { since: iso(T0 - 1) })]);
  await pass(w, 30_000);
  assert.deepEqual(w.asked[1].said.erased, []);
  assert.deepEqual(w.orders.at(-1), { room: 'City 2', out: [{ wallet: A }] });
  assert.equal(w.did.filter((d) => d.startsWith('erase')).length, 2);
  await w.desk.seats('City 2', []);
  await w.desk.seats('City 1', [seat(B)]);
  await pass(w, 30_000);
  assert.deepEqual(w.asked[2].said, { online: [seat(B)], left: [], erased: [id(1)] });
});

/* ---------- The objects it asks ---------- */

test('forgetting a wallet ends all its log-ins and nobody else’s', async () => {
  const storage = new Storage();
  const accounts = new Accounts(context(storage), {});
  const token = (n: number) => n.toString(16).padStart(64, '0');
  const sha = (s: string) => createHash('sha256').update(s).digest('hex');
  for (let i = 0; i < 300; i++) storage.data.set(`session:${sha(token(i))}`, { address: i % 3 ? A : B, exp: T0 + 1e9 });
  storage.data.set('nonce:1', { address: A, message: A, exp: T0 + 1000 });
  await accounts.forget(A.toUpperCase().replace('0X', '0x'));
  assert.equal(await accounts.check(token(1)), null);
  assert.equal(await accounts.check(token(3)), B);
  assert.equal(storage.data.size, 100);
  assert.ok(!JSON.stringify([...storage.data]).includes(A));
});

test('a wiped profile is gone: points still owed don’t bring it back, a new log-in starts fresh', async () => {
  const storage = new Storage();
  const profile = new Profile(context(storage), {});
  await profile.open(A);
  await profile.sit('City 1');
  await profile.addScore(500);
  await profile.wipe();
  assert.equal(storage.data.size, 0);
  await assert.rejects(profile.addScore(5));
  // (nor a name on its way, nor the city of somebody who was joining)
  assert.equal(await profile.setName('Late'), null);
  await profile.sit('City 1');
  assert.equal(storage.data.size, 0);
  assert.equal((await profile.open(A)).total, 0);
});

type Order = { run: string; n: number };
type Desks = { seats?: (room: string, seats: Seat[], order: Order) => Promise<any>; mayJoin?: (wallet: string) => Promise<any> };
const day = T0 + 86_400_000;

/** A city with a stand-in Desk, the real log-ins and profiles, and players joining it */
function city(settings: Record<string, string> = ON, desk: Desks = {}) {
  const told: { room: string; seats: Seat[] }[] = [];
  const orders: Order[] = [];
  const asked: string[] = [];
  /** The room's head count, each time it told the Lobby */
  const heads: number[] = [];
  const profiles = new Map<string, any>();
  const logins = new Storage();
  const env: any = {
    ...settings,
    LOBBY: namespace(() => ({ report: async (_: string, n: number) => void heads.push(n) })),
    DESK: namespace(() => ({
      seats: async (room: string, seats: Seat[], order: Order) => {
        told.push({ room, seats });
        orders.push(order);
        return (await desk.seats?.(room, seats, order)) ?? [];
      },
      mayJoin: async (who: string) => {
        asked.push(who);
        return desk.mayJoin ? desk.mayJoin(who) : { ok: true };
      },
    })),
    PROFILES: namespace((k) => profiles.get(k) ?? (profiles.set(k, new Profile(context(new Storage()), {})), profiles.get(k))),
  };
  const accounts = new Accounts(context(logins), env);
  env.ACCOUNTS = namespace(() => accounts);
  const boards = new Boards(context(new Storage()), env);
  env.BOARDS = namespace(() => boards);
  const deeds = new Deeds(context(new Storage()), env);
  env.DEEDS = namespace(() => deeds);
  const room = new City(env);
  env.ROOMS = namespace(() => room);
  /** A wallet logs in (again, with another `n`): its session token */
  const login = (who: string, n = 0) => {
    const token = createHash('sha256').update(`${who}${n}`).digest('hex');
    logins.data.set(`session:${createHash('sha256').update(token).digest('hex')}`, { address: who, exp: T0 + 1e9 });
    return token;
  };
  const socket = () => {
    const ws = { readyState: 1, sent: [] as any[], closed: null as number | null, why: '', send: (s: string) => {
        // (as a real one: nothing goes out once it's closed)
        if (ws.closed !== null) throw new Error('closed');
        ws.sent.push(JSON.parse(s));
      }, close: (code: number, why = '') => void ((ws.closed ??= code), (ws.why ||= why)) };
    return ws;
  };
  const hello = async (auth: unknown, more = {}) => {
    const ws = socket();
    const player = await room.join(ws, { t: 'hello', v: PROTOCOL, auth, ...more });
    await settle();
    return { ws, player };
  };
  const join = (who: string) => hello(login(who));
  const ask = (path: string, token: string, body: unknown = {}) => accounts.fetch(new Request(`https://game.test${path}`, { method: path === '/auth/me' ? 'GET' : 'POST', headers: { Authorization: `Bearer ${token}` }, ...(path === '/auth/me' ? {} : { body: JSON.stringify(body) }) }));
  const profile = (who: string) => env.PROFILES.get(key(who));
  /** What this wallet's profile keeps */
  const kept = (who: string) => profile(who).ctx.storage.data.size;
  const empty = () => [...room.players.values()].forEach((p: any) => room.leave(p));
  return { room, told, orders, asked, heads, accounts, logins, boards, deeds, login, hello, join, ask, profile, kept, empty, socket };
}

test('a city tells the Desk who is in it, and again every 20 seconds', async () => {
  const { room, told, join } = city();
  const { player } = await join(A);
  const other = await join(B);
  assert.equal(told.length, 2);
  const [s] = told[0].seats;
  assert.deepEqual(told[0], { room: 'City 1', seats: [{ wallet: A, name: player.me.name, look: ['suit', 'trousers', 'dress', 'cap'], rank: 'rookie', score: 0, city: 'City 1', since: iso(T0) }] });
  assert.deepEqual(cleanSeat(s), s);
  player.owed = 12;
  for (const p of [player, other.player]) p.posAt = T0 + 20_000;
  mock.timers.tick(20_000);
  await settle();
  assert.equal(told.length, 3);
  // Leaving: their last score, then the city without them
  player.owed = 30;
  const before = told.at(-1)!.seats[0].score;
  room.leave(player);
  await settle();
  assert.equal(before, 12);
  assert.deepEqual(told.slice(3).map((t) => t.seats.map((x) => x.score)), [[42, 0], [0]]);
  room.leave(other.player);
  await settle();
  assert.deepEqual(told.at(-1)!.seats, []);
});

test('points on their way to the profile count in the score a player leaves with, once', async () => {
  const { room, told, join, profile } = city();
  const { player } = await join(A);
  const p = profile(A);
  const add = p.addScore.bind(p);
  let arrive!: () => void;
  const slow = new Promise<void>((r) => (arrive = r));
  p.addScore = async (n: number) => (await slow, add(n));
  player.owed = 30;
  room.save(player);
  player.owed = 5;
  room.leave(player);
  await settle();
  assert.deepEqual(told.slice(1).map((t) => t.seats.map((x) => x.score)), [[35], []]);
  arrive();
  await settle();
  assert.equal(player.saving, 0);
  assert.equal(player.me.total, 35);
  // A save that fails gives its points back to be tried again, and they still count once
  const again = await join(B);
  profile(B).addScore = async () => Promise.reject(new Error('down'));
  again.player.owed = 7;
  room.save(again.player);
  await settle();
  assert.deepEqual([again.player.owed, again.player.saving], [7, 0]);
  room.leave(again.player);
  await settle();
  assert.equal(told.at(-2)!.seats[0].score, 7);
});

test('a city’s reports reach the Desk in order, and one that hangs is given up after 10 seconds', async () => {
  const held: (() => void)[] = [];
  const { told, join, empty } = city(ON, { seats: () => new Promise<void>((r) => held.push(r)) });
  await join(A);
  await join(B);
  // (the second waits for the first)
  assert.deepEqual(told.map((t) => t.seats.length), [1]);
  held[0]();
  await settle();
  assert.deepEqual(told.map((t) => t.seats.length), [1, 2]);
  await join(C);
  assert.equal(told.length, 2);
  mock.timers.tick(10_000);
  await settle();
  assert.deepEqual(told.map((t) => t.seats.length), [1, 2, 3]);
  empty();
});

test('a city tells and asks the Desk nothing with no settings', async () => {
  const { room, told, asked, join } = city({ ...ON, RECORDS_KEY: '' });
  const { player } = await join(A);
  assert.ok(player);
  room.leave(player);
  await settle();
  assert.deepEqual([told, asked], [[], []]);
});

test('nobody gets into a city without a good log-in, and a city of guests says nothing', async () => {
  const { room, told, asked, heads, login, hello } = city();
  const old = login(A);
  const expired = login(B);
  mock.timers.tick(1e9 + 1);
  for (const auth of [undefined, null, 7, '', 'x', 'f'.repeat(64), old, expired]) {
    const { ws, player } = await hello(auth, { token: 'g'.repeat(40) });
    assert.equal(player, null);
    assert.equal(ws.closed, 4006);
    assert.deepEqual(ws.sent, []);
  }
  assert.equal(room.players.size, 0);
  // (the place the Lobby kept for each is given back)
  assert.deepEqual(heads, Array(8).fill(0));
  assert.deepEqual([told, asked], [[], []]);
  // A tab from before says it's old, whatever it holds
  const { ws } = await hello(undefined, { v: PROTOCOL - 1 });
  assert.deepEqual(ws.sent, [{ t: 'error', m: 'Reload the page to get the latest version.' }]);
  assert.equal(ws.closed, 4000);
});

test('a banned wallet is told and kept out; an unknown one plays', async () => {
  const { room, asked, join, kept, empty } = city(ON, { mayJoin: async (who) => (who === A ? { ok: false, until: day, reason: 'cheating' } : { ok: true }) });
  const a = await join(A);
  assert.equal(a.player, null);
  assert.deepEqual(a.ws.sent, [{ t: 'banned', until: day, why: 'cheating' }]);
  assert.equal(a.ws.closed, 4007);
  assert.equal(kept(A), 0);
  assert.ok((await join(B)).player);
  assert.equal(room.players.size, 1);
  assert.deepEqual(asked, [A, B]);
  empty();
});

test('with the Desk silent or broken, the bans a city has heard still hold and everyone else plays on', async () => {
  for (const broken of [() => new Promise(() => {}), async () => Promise.reject(new Error('no Desk'))]) {
    let down = false;
    const day = Date.now() + 86_400_000;
    const answers: Record<string, unknown> = { [A]: { ok: false, until: day, reason: 'cheating' } };
    const c = city(ON, { mayJoin: (who) => (down ? broken() : Promise.resolve(answers[who] ?? { ok: true })) });
    /** Joins, the clock on by the 3 seconds a join waits for the Desk */
    const late = async (who: string) => {
      const coming = c.join(who);
      await settle();
      mock.timers.tick(3000);
      return coming;
    };
    assert.equal((await c.join(A)).player, null);
    const b = await c.join(B);
    down = true;
    await c.room.orders({ out: [{ wallet: B, until: null, reason: 'harassment' }] });
    assert.equal(b.ws.closed, 4007);
    assert.deepEqual((await late(A)).ws.sent, [{ t: 'banned', until: day, why: 'cheating' }]);
    assert.deepEqual((await late(B)).ws.sent, [{ t: 'banned', until: null, why: 'harassment' }]);
    assert.ok((await late(C)).player);
    // It ends by itself, and as soon as the Desk says so
    c.empty();
    mock.timers.setTime(day);
    assert.ok((await late(A)).player);
    down = false;
    assert.ok((await c.join(B)).player);
    down = true;
    assert.ok((await late(B)).player);
    c.empty();
  }
});

test('a city puts out who the Desk says, and only them: a ban is said, a deleted record is a log-in that has ended', async () => {
  const { room, join, empty } = city();
  const [a, b, c] = [await join(A), await join(B), await join(C)];
  await room.orders({ out: [] });
  assert.equal(room.players.size, 3);
  await room.orders({ out: [{ wallet: A, until: day, reason: 'cheating' }, { wallet: B }] });
  assert.deepEqual([a.ws.closed, b.ws.closed, c.ws.closed], [4007, 4006, null]);
  assert.deepEqual(a.ws.sent.at(-1), { t: 'banned', until: day, why: 'cheating' });
  assert.ok(!b.ws.sent.some((m) => m.t === 'banned'));
  for (const gone of [a, b]) assert.ok(c.ws.sent.some((m) => m.t === 'leave' && m.id === gone.player.id));
  assert.equal(room.players.size, 1);
  empty();
});

test('once somebody is put out, nothing late brings them back to the others: points that raise their rank, a look, a name', async () => {
  const late: Record<string, (c: ReturnType<typeof city>, p: any) => void> = {
    points: (_, p) => void (p.owed = 100_000),
    look: (c, p) => c.room.onMessage(p, { t: 'look', look: { ...p.me.look, body: 'hoodie' } }),
    name: (c, p) => c.room.onMessage(p, { t: 'rename' }),
  };
  for (const [what, owe] of Object.entries(late)) {
    const c = city();
    const [a, b] = [await c.join(A), await c.join(B)];
    b.ws.sent.length = 0;
    owe(c, a.player);
    const tellings = c.told.length;
    await c.room.orders({ out: [{ wallet: A, until: null, reason: 'cheating' }] });
    await settle();
    // (it did reach their profile)
    const kept = await c.profile(A).now();
    if (what === 'points') assert.notEqual(kept.rank, 'rookie');
    assert.deepEqual(b.ws.sent.filter((m) => ['info', 'leave'].includes(m.t)).map((m) => [m.t, m.id ?? m.p.id]), [['leave', a.player.id]], what);
    // (the last with them in, and the first without)
    assert.equal(c.told.length - tellings, 2, what);
    c.empty();
  }
});

test('... and those still here are seen as they change', async () => {
  const c = city();
  const [a, b] = [await c.join(A), await c.join(B)];
  a.player.owed = 100_000;
  c.room.save(a.player);
  await settle();
  c.room.onMessage(a.player, { t: 'rename' });
  await settle();
  assert.deepEqual(b.ws.sent.filter((m) => m.t === 'info').map((m) => m.p.id), [a.player.id, a.player.id]);
  c.empty();
});

/** The real Desk and a real city, each talking to the other; `late`: what the city's asking meets in place of the Desk */
async function both(late: Desks = {}) {
  const w = await desk();
  const c = city(ON, {
    seats: async (...a) => (await late.seats?.(...a), w.desk.seats(...a)),
    mayJoin: async (who) => (await late.mayJoin?.(who), w.desk.mayJoin(who)),
  });
  w.env.ROOMS = namespace(() => c.room);
  const inCity = () => [...c.room.players.values()].map((p: any) => p.wallet);
  return { w, c, inCity };
}
const isBanned = (ws: { sent: any[]; closed: number | null }) => {
  assert.deepEqual([ws.sent.at(-1), ws.closed], [{ t: 'banned', until: null, why: 'cheating' }, 4007]);
};

test('a ban the Desk hears of while its player is joining puts them out at once', async () => {
  const { w, c, inCity } = await both();
  await c.join(B);
  slowOpen(c, A, async () => {
    w.answer.bans = [banned(A)];
    await pass(w, 30_000);
  });
  const { ws } = await c.join(A);
  assert.equal((await w.desk.mayJoin(A)).ok, false);
  isBanned(ws);
  assert.deepEqual(inCity(), [B]);
  c.empty();
});

test('... and with the city’s word lost and the records down since, the next word it sends does', async () => {
  let lost = false;
  const { w, c, inCity } = await both({
    seats: async (_, seats) => {
      if (lost || !seats.some((s) => s.wallet === A)) return;
      lost = true;
      throw new Error('lost');
    },
  });
  const b = await c.join(B);
  slowOpen(c, A, async () => {
    w.answer.bans = [banned(A)];
    await pass(w, 30_000);
    w.replies = Array(50).fill('down');
  });
  const { ws } = await c.join(A);
  assert.deepEqual([lost, inCity()], [true, [B, A]]);
  const heard = w.desk.heard;
  await pass(w, 21_000);
  isBanned(ws);
  assert.deepEqual([inCity(), b.ws.closed, w.desk.heard], [[B], null, heard]);
  c.empty();
});

test('a Desk too slow for a join puts them out by the bans it holds, the records down; one that has ended puts out nobody', async () => {
  const { w, c, inCity } = await both({ mayJoin: () => new Promise(() => {}) });
  w.storage.data.set('known', { salt: 's', bans: [{ ...banned(A) }, { ...banned(B), until: T0 + 1000 }] });
  await start(w);
  w.replies = Array(50).fill('down');
  const late = async (who: string) => {
    const coming = c.join(who);
    await settle();
    mock.timers.tick(3000);
    return coming;
  };
  isBanned((await late(A)).ws);
  assert.ok((await late(B)).player);
  await pass(w, 21_000);
  assert.deepEqual(inCity(), [B]);
  c.empty();
  // ... nor one that ends on its way to the city
  const { room, join, empty } = city();
  const { ws } = await join(A);
  await room.orders({ out: [{ wallet: A, until: Date.now(), reason: 'cheating' }] });
  assert.equal(ws.closed, null);
  empty();
});

test('a ban that reaches a city while its player joins in a second tab keeps that one out too', async () => {
  const c = city();
  const first = await c.join(A);
  slowOpen(c, A, () => c.room.orders({ out: [{ wallet: A, until: null, reason: 'cheating' }] }));
  const second = await c.join(A);
  // (the second tab had already taken the first one's place)
  assert.equal(first.ws.closed, 4001);
  isBanned(second.ws);
  assert.equal(second.player, null);
  assert.ok(!second.ws.sent.some((m) => m.t === 'welcome'));
  assert.equal(c.room.players.size, 0);
});

test('a word from a city that lands after a newer one is passed over, but never one from a city started again', async () => {
  const w = await desk();
  const online = () => [...w.desk.rooms.values()].flatMap((r: any) => r.seats.map((s: Seat) => s.wallet));
  await w.desk.seats('City 1', [seat(A)], { run: 'x', n: 1 });
  await w.desk.seats('City 1', [seat(A), seat(B)], { run: 'x', n: 3 });
  await w.desk.seats('City 1', [seat(A)], { run: 'x', n: 2 });
  assert.deepEqual(online(), [A, B]);
  assert.deepEqual(w.desk.left, []);
  // (an empty city's too: it's kept nowhere else)
  await w.desk.seats('City 1', [], { run: 'x', n: 5 });
  await w.desk.seats('City 1', [seat(A), seat(B)], { run: 'x', n: 4 });
  assert.deepEqual(online(), []);
  // Each city counts its own
  await w.desk.seats('City 2', [seat(C)], { run: 'z', n: 1 });
  await w.desk.seats('City 1', [seat(B)], { run: 'y', n: 1 });
  assert.deepEqual(online(), [C, B]);
});

test('a city numbers its words to the Desk, and starts again as another', async () => {
  const [one, two] = [city(), city()];
  for (const c of [one, two]) {
    await c.join(A);
    await c.join(B);
    c.empty();
    await settle();
    assert.deepEqual(c.orders.map((o) => o.n), c.orders.map((_, i) => i + 1));
    assert.equal(new Set(c.orders.map((o) => o.run)).size, 1);
  }
  assert.notEqual(one.orders[0].run, two.orders[0].run);
});

test('a number in a city is never given out again', async () => {
  const { room, join, empty } = city();
  const a = await join(A);
  const b = await join(B);
  room.leave(a.player);
  const c = await join(C);
  // (the same wallet again is a new number too)
  const b2 = await join(B);
  assert.deepEqual([a, b, c, b2].map((x) => x.player.id), [1, 2, 3, 4]);
  empty();
  assert.equal((await join(A)).player.id, 5);
  empty();
});

test('no player ever receives another’s wallet: not in a city, on a board, at a home’s door nor with a name', async () => {
  const c0 = city({ ...ON, ...NAMES }, { mayJoin: async (who) => (who === C ? { ok: false, until: null, reason: 'cheating' } : { ok: true }) });
  const { room, join, empty, ask, login, deeds } = c0;
  assert.equal((await ask('/auth/name', login(B), { name: 'Trench77' })).status, 200);
  const a = await join(A);
  const b = await join(B);
  const c = await join(C);
  // A fight, its boards, and a name reported
  a.player.posAt = b.player.posAt = Date.now();
  room.pvp.all.get(String(b.player.id)).safe = 0;
  room.broadcastRaw(JSON.stringify({ t: 'ev', e: room.wound(a.player.id, b.player.id, 999, 0, { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 'rifle') }));
  room.onMessage(a.player, { t: 'report', id: b.player.id });
  for (const x of [a, b]) room.onMessage(x.player, { t: 'board', b: 'day' });
  await settle();
  assert.deepEqual(b.ws.sent.find((m) => m.t === 'board').top.map((x: unknown[]) => x[1]), [a.player.me.name]);
  // What the log-in's own page, the owner's list and the homes say
  deeds.standing = async (d: unknown[], who: string) => d.map(() => (who === A ? 'yours' : 'locked'));
  const tokens = [login(A), login(B), login(OWNER)];
  const pages = await Promise.all(tokens.map(async (k) => [await (await ask('/auth/me', k)).text(), await deeds.stands([{ home: 'bungalow-0' }], k, 'x'), await deeds.door({ home: 'bungalow-0' }, k, 'x')]));
  assert.ok(JSON.stringify(pages[2]).includes('Trench77'));
  pages.forEach((page, i) => {
    for (const w of [A, B, C, OWNER]) if (w !== [A, B, OWNER][i]) assert.ok(!JSON.stringify(page).includes(w), `page ${i} names ${w}`);
  });
  for (const m of [{ t: 'rename' }, { t: 'skin', skin: 'olive' }, { t: 'look', look: {} }, { t: 'veh', v: { k: 'car', id: 'hatch', p: 'red' } }, { t: 'emote', e: 'wave' }, { t: 'say', i: 0 }, { t: 'equip', w: 'rifle' }]) room.onMessage(a.player, m);
  a.player.owed = 1e6;
  room.save(a.player);
  await settle();
  a.player.posAt = b.player.posAt = Date.now();
  room.snapshot(Date.now());
  await room.orders({ out: [{ wallet: A, until: day, reason: 'cheating' }] });
  const fields = ['id', 'name', 'typed', 'look', 'skin', 'rank', 'weapon', 'veh', 'parked', 'kd'];
  const infos = [...a.ws.sent, ...b.ws.sent].flatMap((m) => (m.t === 'welcome' ? m.players : m.t === 'join' || m.t === 'info' ? [m.p] : []));
  assert.ok(['welcome', 'info', 'leave', 'snap'].every((t) => b.ws.sent.some((m) => m.t === t)) && a.ws.sent.some((m) => m.t === 'join'));
  for (const i of infos) assert.deepEqual(Object.keys(i).filter((k) => !fields.includes(k)), []);
  const wallets = [A, B, C];
  for (const [i, x] of [a, b, c].entries()) {
    const text = JSON.stringify([x.ws.sent, x.ws.why]);
    for (const w of wallets) if (w !== wallets[i]) assert.ok(!text.includes(w), `${i} received ${w}`);
  }
  empty();
});

/** What deleting a player's record does, here all at once: the log-ins, then all that's kept (desk.ts `act()`) */
const erased = async (c: ReturnType<typeof city>, who: string) => {
  await c.accounts.forget(who);
  await c.accounts.erase(who);
};
/** Each way in that opens a profile; true if it was let in */
const ways: Record<string, (c: ReturnType<typeof city>, token: string) => Promise<boolean>> = {
  join: async (c, token) => !!(await c.hello(token)).player,
  me: async (c, token) => (await c.ask('/auth/me', token)).status === 200,
  rename: async (c, token) => (await c.ask('/auth/rename', token)).status === 200,
  name: async (c, token) => (await c.ask('/auth/name', token, { name: 'Trench77' })).status === 200,
};
/** The next open of this wallet's profile waits until `meanwhile` is done */
function slowOpen(c: ReturnType<typeof city>, who: string, meanwhile: () => Promise<unknown>) {
  const p = c.profile(who);
  const open = p.open.bind(p);
  p.open = async (...a: unknown[]) => {
    p.open = open;
    await meanwhile();
    return open(...a);
  };
}

test('a record deleted between the log-in’s check and the profile opening stays deleted', async () => {
  for (const [name, way] of Object.entries(ways)) {
    const c = city({ ...ON, ...NAMES });
    const token = c.login(A);
    slowOpen(c, A, () => erased(c, A));
    assert.equal(await way(c, token), false, name);
    assert.equal(c.kept(A), 0, name);
    assert.equal(c.room.players.size, 0, name);
    c.empty();
  }
  const c = city({ ...ON, ...NAMES });
  slowOpen(c, A, () => erased(c, A));
  assert.equal((await c.join(A)).ws.closed, 4006);
});

test('... but the fresh profile of a new log-in made meanwhile isn’t touched', async () => {
  for (const [name, way] of Object.entries(ways)) {
    const c = city({ ...ON, ...NAMES });
    const token = c.login(A);
    slowOpen(c, A, async () => {
      await erased(c, A);
      c.login(A, 1);
    });
    assert.equal(await way(c, token), false, name);
    assert.ok(c.profile(A).ctx.storage.data.has('profile'), name);
    c.empty();
  }
});

test('logging out while a city is opening keeps the profile, whatever it holds', async () => {
  for (const [name, way] of Object.entries(ways)) {
    const c = city({ ...ON, ...NAMES });
    await c.profile(A).open(A);
    await c.profile(A).addScore(900);
    mock.timers.tick(3_600_000);
    const token = c.login(A);
    slowOpen(c, A, () => c.ask('/auth/logout', token));
    assert.equal(await way(c, token), false, name);
    assert.equal((await c.profile(A).open(A)).total, 900, name);
    c.empty();
  }
});

test('a join that breaks part way is closed, for the browser to try again', async () => {
  const c = city({ ...ON, ...NAMES });
  c.profile(A).open = async () => Promise.reject(new Error('no profile'));
  const { ws, player } = await c.join(A);
  assert.equal(player, null);
  assert.equal(ws.closed, 1011);
  assert.ok(!ws.why.includes(A));
});

/* ---------- With player against player, typed names, homes and boards ---------- */

const HEAD = 0;
const AT = { x: 0, y: 1, z: 0 };
const DIR = { x: 1, y: 0, z: 0 };
/** `a` kills `b`, as a rifle's shot to the head does */
const kills = (c: ReturnType<typeof city>, a: any, b: any) => {
  for (const f of c.room.pvp.all.values()) Object.assign(f, { safe: 0, dead: 0, hp: 100 });
  return c.room.wound(a.id, b.id, 999, HEAD, AT, DIR, 'rifle');
};
const board = async (c: ReturnType<typeof city>, who: string, b = 'all') => (await c.boards.read(b, key(who))) as { top: unknown[][]; you: unknown[] | null };
/** `by` has `to` by the neck, and has thrown a grenade */
function fight(c: ReturnType<typeof city>, by: any, to: any) {
  for (const f of c.room.pvp.all.values()) Object.assign(f, { safe: 0, dead: 0, hp: 100 });
  c.room.holds.push({ by: by.id, to: to.id, left: 1 });
  c.room.nades.push({ id: 1, by: by.id, g: {} }, { id: 2, by: to.id, g: {} });
}

test('a ban in the middle of a finishing move: whoever did it goes, and the other is free', async () => {
  const c = city();
  const [a, b] = [await c.join(A), await c.join(B)];
  fight(c, a.player, b.player);
  await c.room.orders({ out: [{ wallet: A, until: null, reason: 'cheating' }] });
  await settle();
  isBanned(a.ws);
  assert.ok(b.ws.sent.some((m) => m.t === 'ev' && m.e.some((e: unknown[]) => e[0] === 'u' && e[1] === a.player.id)), 'told they are let go');
  assert.deepEqual([c.room.holds, c.room.nades.map((n: any) => n.by)], [[], [b.player.id]]);
  assert.deepEqual([[...c.room.players.keys()], [...c.room.pvp.all.keys()]], [[b.player.id], [String(b.player.id)]]);
  assert.equal(c.room.dead(b.player), false);
  assert.deepEqual((await board(c, B)).top, []);
  c.empty();
});

test('... and one put out while held by the neck is a kill all the same, on the boards once', async () => {
  for (const out of [{ wallet: B, until: null, reason: 'cheating' }, { wallet: B }]) {
    const c = city();
    const [a, b] = [await c.join(A), await c.join(B)];
    fight(c, a.player, b.player);
    await c.room.orders({ out: [out] });
    await settle();
    assert.equal(b.ws.closed, out.reason ? 4007 : 4006);
    assert.ok(a.ws.sent.some((m) => m.t === 'ev' && m.e.some((e: unknown[]) => e[0] === 'd' && e[2] === b.player.id)));
    assert.deepEqual([c.room.holds, c.room.nades.map((n: any) => n.by)], [[], [a.player.id]]);
    assert.equal(a.player.owed + a.player.saving + a.player.me.total, 200);
    assert.deepEqual((await board(c, A)).top.map((r) => [r[1], r[2]]), [[a.player.me.name, 1]]);
    c.empty();
  }
});

test('numbers past a full city’s are as good as the first ones: shots, kills and holds', async () => {
  const c = city();
  for (let i = 0; i < 300; i++) c.room.leave((await c.room.join(c.socket(), { t: 'hello', v: PROTOCOL, auth: c.login(A) }))!);
  const [a, b] = [await c.join(A), await c.join(B)];
  assert.deepEqual([a.player.id, b.player.id], [301, 302]);
  assert.deepEqual([...c.room.pvp.all.keys()], ['301', '302']);
  assert.deepEqual([...c.room.sim.players.keys()], ['301', '302']);
  const now = Date.now();
  for (const p of [a.player, b.player]) p.posAt = now;
  c.room.snapshot(now);
  assert.deepEqual(a.ws.sent.find((m) => m.t === 'snap').p.map((r: number[]) => r[0]), [301, 302]);
  const out = kills(c, a.player, b.player);
  assert.ok(out.some((e: unknown[]) => e[0] === 'd' && e[1] === 301 && e[2] === 302));
  assert.deepEqual(c.room.kd(a.player), [1, 0]);
  c.empty();
});

test('the record has the name other players see: a typed one, a new one, and any name at all', async () => {
  const c = city({ ...ON, ...NAMES });
  const token = c.login(A);
  const a = await c.hello(token);
  assert.equal(c.told.at(-1)!.seats[0].name, a.player.me.name);
  const res = await c.ask('/auth/name', token, { name: 'Trench77' });
  assert.equal(res.status, 200);
  await settle();
  assert.equal(c.room.info(a.player).name, 'Trench77');
  assert.equal(c.told.at(-1)!.seats[0].name, 'Trench77');
  // The owner takes it back: a made-up one again, there too
  assert.equal((await c.ask('/auth/names/reset', c.login(OWNER), { name: 'Trench77' })).status, 200);
  await settle();
  assert.notEqual(a.player.me.name, 'Trench77');
  assert.equal(c.told.at(-1)!.seats[0].name, a.player.me.name);
  // One the records wouldn't take is cut to what they do: the player is recorded all the same
  const s = cleanSeat({ ...c.told.at(-1)!.seats[0], name: `Long\u0000${'x'.repeat(60)}` })!;
  assert.deepEqual([s.wallet, [...s.name].length], [A, 40]);
  c.empty();
});

/** What everything here keeps, as text: the log-ins and names, a profile, the boards, the homes' answers */
const allKept = async (c: ReturnType<typeof city>, who: string) => {
  const rows = ['tally', 'pair', 'run'].flatMap((t) => c.boards.ctx.storage.sql.exec(`SELECT * FROM ${t}`).toArray());
  return JSON.stringify([[...c.logins.data], [...c.profile(who).ctx.storage.data], rows, [...c.deeds.ctx.storage.data]]);
};

test('a deleted record takes all that is kept here with it, deleted in the game or by the records', async () => {
  const ways: Record<string, (c: ReturnType<typeof city>, token: string) => Promise<unknown>> = {
    game: async (c, token) => assert.equal((await c.ask('/auth/delete', token, { sure: true })).status, 200),
    records: async (c) => {
      const w = await desk();
      Object.assign(w.env, { ACCOUNTS: namespace(() => c.accounts), ROOMS: namespace(() => c.room) });
      await w.desk.seats('City 1', c.told.at(-1)!.seats);
      w.answer.erase = [{ id: id(1), wallet: A }];
      await pass(w, 30_000);
      assert.deepEqual(w.asked.at(-1)!.said.erased, [id(1)]);
    },
  };
  for (const [name, way] of Object.entries(ways)) {
    const c = city({ ...ON, ...NAMES });
    const token = c.login(A);
    c.logins.data.set('nonce:1', { address: A, message: A, exp: T0 + 1000 });
    assert.equal((await c.ask('/auth/name', token, { name: 'Trench77' })).status, 200);
    await c.ask('/auth/name', c.login(B), { name: 'Gravel42' });
    const [a, b] = [await c.hello(token), await c.join(B)];
    kills(c, a.player, b.player);
    kills(c, b.player, a.player);
    // They reported a name, and somebody reported theirs; a home's last answer names them
    c.room.onMessage(a.player, { t: 'report', id: b.player.id });
    c.room.onMessage(b.player, { t: 'report', id: a.player.id });
    for (const [n, holder] of [[0, A], [1, B]]) c.deeds.ctx.storage.data.set(`holder:0xc:${n}`, { holder, block: 1, at: T0 });
    await settle();
    assert.ok((await allKept(c, A)).includes(A) && (await allKept(c, A)).includes('Trench77'));
    await way(c, token);
    await settle();
    assert.equal(a.ws.closed, 4006, name);
    // (but for how long till this wallet may take a name again: its hash, and the time)
    c.logins.data.delete(`wait:${key(A)}`);
    const left = await allKept(c, A);
    for (const gone of [A, key(A), 'Trench77']) assert.ok(!left.includes(gone), `${name}: ${gone} in ${left}`);
    // Nobody else's goes
    for (const kept of [B, key(B), 'Gravel42']) assert.ok(left.includes(kept), `${name}: ${kept}`);
    assert.deepEqual((await board(c, B)).top.map((r) => r.slice(1, 3)), [['Gravel42', 1]]);
    assert.deepEqual(JSON.parse(await (await c.ask('/auth/me', c.login(OWNER))).text()).reported, [{ name: 'Gravel42', n: 1 }]);
    c.empty();
  }
});

test('a kill still on its way to the boards doesn’t bring a deleted player back to them; a new one counts', async () => {
  const c = city();
  const [a, b] = [await c.join(A), await c.join(B)];
  const record = c.boards.record.bind(c.boards);
  c.boards.record = async () => Promise.reject(new Error('away'));
  kills(c, a.player, b.player);
  kills(c, b.player, a.player);
  await c.accounts.forget(A);
  await c.room.orders({ out: [{ wallet: A }] });
  await settle();
  mock.timers.tick(1000);
  await c.accounts.erase(A);
  c.boards.record = record;
  c.room.tell();
  await settle();
  assert.ok(!(await allKept(c, A)).includes(a.player.me.name));
  assert.equal((await board(c, A)).you, null);
  assert.equal((await board(c, B)).you![2], 1);
  mock.timers.tick(1000);
  const again = await c.join(A);
  kills(c, again.player, b.player);
  c.room.tell();
  await settle();
  assert.equal((await board(c, A)).you![2], 1);
  c.empty();
});

test('a name still being claimed as the record is deleted goes with it', async () => {
  const c = city({ ...ON, ...NAMES });
  const token = c.login(A);
  await c.join(A);
  // (the erasing done before the claim is written down)
  const claim = c.accounts.book.claim;
  c.accounts.book.claim = async (...a: unknown[]) => (await erased(c, A), claim(...a));
  assert.equal((await c.ask('/auth/name', token, { name: 'Trench77' })).status, 401);
  c.accounts.book.claim = claim;
  const left = JSON.stringify([...c.logins.data].filter(([k]) => !k.startsWith('wait:')));
  assert.ok(!left.includes(A), left);
  assert.equal(c.kept(A), 0);
  c.empty();
});

test('a name asked for as its player logs out stays theirs', async () => {
  const c = city({ ...ON, ...NAMES });
  const token = c.login(A);
  await c.ask('/auth/me', token);
  slowOpen(c, A, () => c.ask('/auth/logout', token));
  assert.equal((await c.ask('/auth/name', token, { name: 'Trench77' })).status, 401);
  const me = JSON.parse(await (await c.ask('/auth/me', c.login(A, 1))).text());
  assert.equal(me.profile.name, 'Trench77');
});

test('logged out everywhere, they are put out of their city as the Desk puts somebody out', async () => {
  const c = city();
  const token = c.login(A);
  const a = await c.hello(token);
  assert.equal((await c.ask('/auth/everywhere', token)).status, 200);
  await settle();
  assert.deepEqual([a.ws.closed, c.room.players.size, c.told.at(-1)!.seats], [4006, 0, []]);
});

test('orders for a city nobody has opened don’t open it', async () => {
  const door = new Room(context(new Storage()), ON);
  await door.orders({ out: [{ wallet: A }] });
  assert.equal(door.city.now, null);
});

test('two coming in at once never get the same start: it is kept till they have moved, then it is where they are that counts', async () => {
  const { login, hello, room } = city();
  const at = async (n: number, more: object) => {
    const { ws, player } = await hello(login(`0x${String(n).padStart(40, '0')}`), more);
    return { s: ws.sent.find((m) => m.t === 'welcome').s, player };
  };
  const a = await at(1, { s: 15 });
  const b = await at(2, { s: 15 });
  const c = await at(3, { s: 15 });
  // (his own, then the next ones round)
  assert.deepEqual([a.s, b.s, c.s], [15, 0, 1]);
  // Gone off his start: free again. Stood on another: that one isn't
  Object.assign(a.player, { posAt: 1 });
  a.player.pos.set(TRENCH_STARTS[5].x + 2, 0, TRENCH_STARTS[5].z);
  assert.equal((await at(4, { s: 15 })).s, 15);
  assert.equal((await at(5, { s: 5 })).s, 6);
  // Left before he moved: free
  room.leave(b.player);
  assert.equal((await at(6, { s: 0 })).s, 0);
  // Nothing said (already walking, or an old page), or nonsense: none kept, none given
  for (const [i, s] of [undefined, -1, 16, 1.5, '3', null].entries()) assert.equal((await at(20 + i, { s })).s, undefined);
});

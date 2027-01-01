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
const { Room } = await serverModule('room');

type Reply = { status?: number; body?: unknown } | 'down' | 'hang';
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
  w.env.ACCOUNTS = namespace(() => ({ forget: (a: string) => call(`forget ${a}`)() }));
  w.env.PROFILES = namespace((key) => ({ wipe: call(`wipe ${key}`) }));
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

test('a wipe: log-ins ended, put out, the profile wiped, then acknowledged, once', async () => {
  const w = await desk();
  await w.desk.seats('City 1', [seat(A), seat(B)]);
  await w.desk.seats('City 1', [seat(B)]);
  w.replies = ['down'];
  await pass(w, 0);
  w.did.length = 0;
  w.answer.erase = [{ id: id(1), wallet: A }];
  await pass(w, 30_000);
  assert.deepEqual(w.did, ['ask', `forget ${A}`, 'orders City 1', `wipe ${key(A)}`]);
  assert.deepEqual(w.orders.at(-1)!.out, [{ wallet: A }]);

  // The answer to the acknowledgement is lost: it's said again, and no more once it got through
  w.answer.erase = [];
  w.replies = ['down'];
  await play(w, 120_000, [seat(B)]);
  const said = w.asked.slice(2).map((a) => a.said);
  assert.deepEqual(said.map((s) => s.erased), [[id(1)], [id(1)], [], []]);
  assert.ok(said.every((s) => !JSON.stringify(s).includes(A)));
  assert.equal(w.did.filter((d) => d.startsWith('wipe')).length, 1);
  assert.ok(!JSON.stringify([...w.storage.data]).includes(A));
});

test('a wipe that fails anywhere is not acknowledged, and is tried again, with nobody online too', async () => {
  for (const part of ['forget', 'orders', 'wipe']) {
    const w = await desk();
    await w.desk.seats('City 1', [seat(B)]);
    w.fail.add(part);
    w.answer.erase = [{ id: id(1), wallet: A }];
    await play(w, 60_000, [seat(B)]);
    await w.desk.seats('City 1', []);
    assert.ok(w.asked.length >= 2);
    assert.ok(w.asked.every((a) => a.said.erased.length === 0), part);
    if (part !== 'wipe') assert.ok(!w.did.some((d) => d.startsWith('wipe')), part);
    w.fail.clear();
    await start(w);
    await pass(w, 300_000);
    assert.ok(w.did.includes(`wipe ${key(A)}`), part);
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
  assert.equal(w.did.filter((d) => d.startsWith('wipe')).length, 2);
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
  assert.equal(w.did.filter((d) => d.startsWith('wipe')).length, 2);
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
  await profile.open(undefined, A);
  await profile.addScore(500);
  await profile.wipe();
  assert.equal(storage.data.size, 0);
  await assert.rejects(profile.addScore(5));
  assert.equal(storage.data.size, 0);
  assert.equal((await profile.open(undefined, A)).total, 0);
});

/** A city with a stand-in Desk, and players joining it */
function city(settings: Record<string, string>) {
  const told: { room: string; seats: Seat[] }[] = [];
  const profiles = new Map<string, any>();
  const env = {
    ...settings,
    LOBBY: namespace(() => ({ report: async () => {} })),
    DESK: namespace(() => ({ seats: async (room: string, seats: Seat[]) => void told.push({ room, seats }) })),
    ACCOUNTS: namespace(() => ({ check: async (t: string) => t })),
    PROFILES: namespace((k) => profiles.get(k) ?? (profiles.set(k, new Profile(context(new Storage()), {})), profiles.get(k))),
  };
  const room = new Room({}, env);
  const join = async (auth?: string) => {
    const ws = { readyState: 1, sent: [] as any[], closed: null as number | null, send: (s: string) => ws.sent.push(JSON.parse(s)), close: (code: number) => (ws.closed = code) };
    const player = await room.join(ws, { t: 'hello', v: PROTOCOL, token: 'g'.repeat(40), auth });
    await settle();
    return { ws, player };
  };
  return { room, told, join };
}

test('a city tells the Desk who is in it, guests left out, and again every 20 seconds', async () => {
  const { room, told, join } = city(ON);
  const guest = await join();
  assert.equal(told.length, 0);
  const { player } = await join(A);
  assert.equal(told.length, 1);
  const [s] = told[0].seats;
  assert.deepEqual(told[0], { room: 'City 1', seats: [{ wallet: A, name: player.me.name, look: ['suit', 'trousers', 'dress', 'cap'], rank: 'rookie', score: 0, city: 'City 1', since: iso(T0) }] });
  assert.deepEqual(cleanSeat(s), s);
  player.owed = 12;
  for (const p of [player, guest.player]) p.posAt = T0 + 20_000;
  mock.timers.tick(20_000);
  await settle();
  assert.equal(told.length, 2);
  // Leaving: their last score, then the city without them
  player.owed = 30;
  const before = told.at(-1)!.seats[0].score;
  room.leave(player);
  await settle();
  assert.equal(before, 12);
  assert.deepEqual(told.slice(2).map((t) => t.seats.map((x) => x.score)), [[42], []]);
  room.leave(guest.player);
  await settle();
  assert.equal(told.length, 4);
});

test('a city tells the Desk nothing with no settings', async () => {
  const { room, told, join } = city({ ...ON, RECORDS_KEY: '' });
  const { player } = await join(A);
  room.leave(player);
  await settle();
  assert.equal(told.length, 0);
});

test('a city puts out who the Desk says, and only them', async () => {
  const { room, join } = city(ON);
  const [a, b] = [await join(A), await join(B)];
  await room.orders({ out: [] });
  assert.equal(room.players.size, 2);
  await room.orders({ out: [{ wallet: A }] });
  assert.equal(a.ws.closed, 4006);
  assert.equal(b.ws.closed, null);
  assert.ok(b.ws.sent.some((m) => m.t === 'leave' && m.id === a.player.id));
  assert.ok(!JSON.stringify(b.ws.sent).includes(A));
  room.leave(b.player);
});

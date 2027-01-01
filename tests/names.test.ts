// Typed screen names (docs/deeds-plan.md "Screen names"): what a name may be (server/src/namerules.ts), and the book of
// who has which (server/src/namebook.ts), run on a store of its own in place of Cloudflare's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { NAME_WAIT, nameShape } from '../src/scripts/net/names';
import { ADJECTIVES, NOUNS, guestName } from '../src/scripts/net/profile-data';
import { createNameBook, type Store } from '../server/src/namebook';
import { foldName, nameAllowed, privateList } from '../server/src/namerules';

/** Storage that answers late, so anything that could overlap does */
function late() {
  const m = new Map<string, unknown>();
  const soon = () => new Promise<void>((r) => setTimeout(r, Math.random() * 2));
  const store: Store = {
    get: async <T>(k: string) => (await soon(), structuredClone(m.get(k)) as T | undefined),
    put: async (k, v) => (await soon(), void m.set(k, structuredClone(v))),
    delete: async (ks) => (await soon(), assert.ok(ks.length <= 128), ks.forEach((k) => m.delete(k))),
    list: async <T>({ prefix }: { prefix: string }) => (await soon(), new Map([...m].filter(([k]) => k.startsWith(prefix))) as Map<string, T>),
  };
  return { m, store };
}
const A = '0xaaaa';
const B = '0xbbbb';
const keyOf = async (a: string) => `key-${a}`;
function book(secret: string[] = []) {
  let t = 1_000_000;
  const { m, store } = late();
  const b = createNameBook(store, secret, () => t);
  return { m, b, ask: (who: string, name: string) => b.claim(who, `key-${who}`, name), pass: (ms: number) => (t += ms) };
}

test('3 to 16 plain letters and numbers', () => {
  for (const ok of ['Bob', 'Trench77', 'ABCDEFGH12345678', '007']) assert.ok(nameShape(ok), ok);
  for (const no of ['ab', 'ABCDEFGH123456789', 'a b c', 'Dégen', 'Dеgen' /* a Cyrillic e */, 'x_x', '<b>hi', 'bob\n', '', null, 7, ['bob']]) assert.ok(!nameShape(no), String(no));
});

test('look-alikes are one name, and others are not', () => {
  for (const [a, b] of [['Degen', 'DEGEN'], ['Degen', 'Deg3n'], ['Bill', 'B1ll'], ['Bill', 'BIIl'], ['Modern7', 'ModemT'], ['Savvy0', 'SawyO']]) assert.equal(foldName(a), foldName(b), `${a} ${b}`);
  assert.notEqual(foldName('Degen'), foldName('Degens'));
  assert.notEqual(foldName('Tiger'), foldName('Tigre'));
});

test('ordinary names are let through, though a bad word hides in them', () => {
  const fine = ['Degen', 'Raccoon', 'Peacock', 'Grapes', 'Therapist', 'Torpedo', 'Cocktail', 'Spicy', 'Pakistan', 'Classy', 'Assassin', 'Titan', 'Janus', 'Swank', 'Cucumber', 'Parsec', 'Modesty', 'Devil', 'Helper7', 'Robot', 'PomPom', 'Nigeria', 'Analyst', 'Vandyke'];
  for (const n of fine) assert.ok(nameAllowed(n), n);
});

test('bad ones are not, however they are dressed up; nor the staff, nor a made-up name', () => {
  // (rot13, as in namerules.ts)
  const rot = (s: string) => s.replace(/[a-z]/gi, (c) => String.fromCharCode(c.charCodeAt(0) + (c.toLowerCase() < 'n' ? 13 : -13)));
  for (const n of ['shpxre', 'FuvgUnccraf', 'fu1gurnq', 'shhhhpx', 'OvtQvpx99', 'a1ttre', 'u1gyre', 'Encvfg'].map(rot)) assert.ok(!nameAllowed(n), n);
  for (const n of ['Admin', 'xAdm1nx', 'TheOfficial', 'Mod', 'Staff99', 'Emporium', 'x1488x']) assert.ok(!nameAllowed(n), n);
  for (const n of ['NeonTiger216', 'neontiger2l6', 'Ne0nT1ger000']) assert.ok(!nameAllowed(n), n);
  assert.ok(nameAllowed('NeonTiger') && nameAllowed('NeonTigerCub'));
  // Every made-up name there can be, without its spaces
  for (const a of ADJECTIVES) for (const n of NOUNS) if ((a + n).length <= 13) assert.ok(!nameAllowed(`${a}${n}042`), a + n);
  assert.ok(!nameShape(guestName(() => 0.5)));
});

test("the owner's private words are blocked in any dress, and an empty list blocks nothing", () => {
  const secret = privateList(' Zorp , blixxo,');
  assert.deepEqual(secret.length, 2);
  for (const n of ['Zorp', 'z0rp', 'TheZORPman', 'Zoooorp', 'Blixxo99', 'BL1XX0']) assert.ok(!nameAllowed(n, secret), n);
  assert.ok(nameAllowed('Zebra', secret));
  for (const none of [undefined, '', ' , ']) assert.deepEqual(privateList(none), []);
});

test('two wallets asking at once: one gets it, whoever they are and however they spell it', async () => {
  for (let i = 0; i < 20; i++) {
    const { b, ask, m } = book();
    const got = await Promise.all(['Trench', 'TRENCH', 'Tr3nch', 'trencH', 'TRench'].map((n, w) => ask(`0x${w}`, n)));
    assert.equal(got.filter((g) => g.ok).length, 1);
    for (const g of got) if (!g.ok) assert.equal(g.why, 'no');
    assert.equal([...m.keys()].filter((k) => k.startsWith('named:')).length, 1);
    assert.equal(await b.of('0x0'), 'Trench');
  }
});

test('one wallet asking for two at once gets one', async () => {
  const { ask, m } = book();
  const got = await Promise.all([ask(A, 'First'), ask(A, 'Second')]);
  assert.deepEqual(got.map((g) => g.ok), [true, false]);
  assert.deepEqual([...m.keys()].filter((k) => k.startsWith('name:')), [`name:${foldName('First')}`]);
});

test('a change every 30 days, and the old name held as long', async () => {
  const { ask, pass, b } = book();
  assert.ok((await ask(A, 'Trench')).ok);
  assert.ok((await ask(A, 'Trench')).ok, 'the same again is no change');
  const soon = await ask(A, 'Harbour');
  assert.ok(!soon.ok && soon.why === 'wait' && soon.until === 1_000_000 + NAME_WAIT);
  pass(NAME_WAIT);
  assert.ok((await ask(A, 'Harbour')).ok);
  assert.equal(await b.of(A), 'Harbour');
  assert.ok(!(await ask(B, 'Tr3nch')).ok, 'held');
  pass(NAME_WAIT + 1);
  assert.ok((await ask(B, 'Tr3nch')).ok, 'free after');
  assert.ok(!(await ask(A, 'Trench')).ok);
});

test('waiting says nothing about the name asked for', async () => {
  const { ask } = book(privateList('zorp'));
  await ask(A, 'Trench');
  await ask(B, 'Harbour');
  for (const n of ['Zorp', 'Harbour', 'Fresh1']) assert.deepEqual(await ask(A, n), { ok: false, why: 'wait', until: 1_000_000 + NAME_WAIT });
});

test('a refusal is the same for a taken name, a bad one and a private one', async () => {
  const { ask } = book(privateList('zorp'));
  await ask(B, 'Harbour');
  for (const n of ['Zorp', 'Harbour', 'Admin']) assert.deepEqual(await ask(A, n), { ok: false, why: 'no' });
});

test('the owner takes a name away: gone for good, and its player waits', async () => {
  const { ask, b, pass } = book();
  await ask(A, 'Rotten');
  assert.equal(await b.reset('r0tten', keyOf), A);
  assert.equal(await b.of(A), null);
  assert.ok(!(await ask(A, 'Better')).ok);
  pass(NAME_WAIT * 5);
  assert.ok(!(await ask(B, 'Rotten')).ok && !(await ask(A, 'Rotten')).ok);
  assert.ok((await ask(A, 'Better')).ok);
  // One nobody has: blocked, and nobody's name touched; nor one its player has left
  assert.equal(await b.reset('Unheard', keyOf), null);
  assert.ok(!(await ask(B, 'Unheard')).ok);
  pass(NAME_WAIT);
  await ask(A, 'Third');
  assert.equal(await b.reset('Better', keyOf), null);
  assert.equal(await b.of(A), 'Third');
});

test('reports: once a player, the most reported first, gone once judged or changed', async () => {
  const { ask, b, pass } = book();
  await ask(A, 'Rotten');
  await ask(B, 'Harbour');
  await Promise.all([b.report(A, 'Rotten', 'p1'), b.report(A, 'Rotten', 'p1'), b.report(A, 'Rotten', 'p2'), b.report(B, 'Harbour', 'p1'), b.report(B, 'NotTheirs', 'p1')]);
  assert.deepEqual(await b.reported(), [{ name: 'Rotten', n: 2 }, { name: 'Harbour', n: 1 }]);
  await b.keep('Harbour');
  await b.report(B, 'Harbour', 'p3');
  assert.deepEqual((await b.reported()).map((r) => r.name), ['Rotten']);
  pass(NAME_WAIT);
  await ask(A, 'Better');
  assert.deepEqual(await b.reported(), []);
  await b.report(A, 'Better', 'p1');
  await b.reset('Better', keyOf);
  assert.deepEqual(await b.reported(), []);
});

test('what a deleted player reported still counts, from nobody', async () => {
  const { ask, b, m } = book();
  await ask(B, 'Rotten');
  await b.report(B, 'Rotten', 'p1');
  await b.report(B, 'Rotten', `key-${A}`);
  await b.drop(A, `key-${A}`);
  assert.deepEqual((await b.reported()).map((r) => [r.name, r.n]), [['Rotten', 2]]);
  assert.ok(!JSON.stringify([...m]).includes(A));
});

test('a deleted profile leaves no address behind, and its names are held a while', async () => {
  const { ask, b, m, pass } = book();
  await ask(A, 'Trench');
  pass(NAME_WAIT);
  await ask(A, 'Harbour');
  await b.report(A, 'Harbour', 'p1');
  await b.drop(A, `key-${A}`);
  assert.ok(!JSON.stringify([...m]).replaceAll('key-0xaaaa', '').includes(A), 'no address');
  assert.deepEqual(await b.reported(), []);
  assert.ok(!(await ask(B, 'Harbour')).ok && !(await ask(B, 'Trench')).ok);
  // Back again at once: still waits, so names can't be tied up by the dozen
  assert.ok(!(await ask(A, 'Another')).ok);
  pass(NAME_WAIT + 1);
  await b.tidy();
  assert.equal(m.size, 0);
  assert.ok((await ask(B, 'Harbour')).ok);
});

test('the page never gets the words', () => {
  const dir = 'src/scripts';
  for (const f of readdirSync(dir, { recursive: true, encoding: 'utf8' })) if (f.endsWith('.ts')) assert.ok(!/from '[^']*(namerules|namebook)'/.test(readFileSync(`${dir}/${f}`, 'utf8')), f);
});

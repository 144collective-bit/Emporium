/*
 * Who holds a home's NFT (docs/deeds-check-plan.md): the reading of PulseChain (server/src/chain.ts) and how long an answer
 * is kept (holders.ts), run against a pretend PulseChain; the door's rule and the test deed's setting (net/deeds.ts);
 * and that nothing in the site can ask a wallet for more than its address and a signed login.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createReader, ownerCall, type Nft, type ReaderDeps } from '../server/src/chain';
import { createHolders, LOCKED_FOR, REST, STANDS_FOR, YOURS_FOR } from '../server/src/holders';
import { doorState, testDeed } from '../src/scripts/net/deeds';
import { DOOR_SAYS, readAnswer } from '../src/scripts/net/door';

const who = (c: string) => `0x${c.repeat(40)}`;
const [ANN, BOB, CONTRACT] = [who('a'), who('b'), who('c')];
const NFT: Nft = { contract: who('1'), token: '7' };
const START = 1_800_000_000_000;

type Node = { owner: string | null; chain: number; lag: number; code: string; say: Record<string, Reply | undefined> };
type Reply = { result?: unknown; error?: { code?: number; message: string } } | 'silent' | 'nonsense' | 'busy';
/** A pretend node: `owner` holds the NFT; `say` changes what it answers to one question */
function world() {
  const w = { t: START, asked: [] as { node: string; method: string; body: string }[], nodes: new Map<string, Node>() };
  const add = (name: string, owner: string | null = ANN) => {
    const n: Node = { owner, chain: 369, lag: 0, code: '0x', say: {} };
    w.nodes.set(name, n);
    return n;
  };
  const block = (n: { lag: number }) => Math.floor((w.t - n.lag) / 10_000);
  const fetch = async (url: string, init: RequestInit) => {
    const n = w.nodes.get(url)!;
    const q = JSON.parse(String(init.body)) as { id: number; method: string; params: unknown[] };
    w.asked.push({ node: url, method: q.method, body: String(init.body) });
    const hex = (v: number) => `0x${v.toString(16)}`;
    const usual = (): Reply => {
      if (q.method === 'eth_chainId') return { result: hex(n.chain) };
      if (q.method === 'eth_getBlockByNumber') return { result: { number: hex(block(n)), timestamp: hex(block(n) * 10) } };
      if (q.method === 'eth_getCode') return { result: n.code };
      assert.deepEqual(q.params, [ownerCall(NFT), hex(block(n))], 'asked as of the block it named');
      return n.owner ? { result: `0x${'0'.repeat(24)}${n.owner.slice(2)}` } : { error: { code: 3, message: 'execution reverted: ERC721: invalid token ID' } };
    };
    const r = n.say[q.method] ?? usual();
    if (r === 'silent')
      return new Promise<Response>((_, no) => {
        // (Node doesn't wait for a signal's own clock)
        const awake = setInterval(() => {}, 10);
        init.signal!.addEventListener('abort', () => (clearInterval(awake), no(new Error('timed out'))));
      });
    if (r === 'nonsense') return new Response('<html>hello</html>');
    if (r === 'busy') return new Response(JSON.stringify({ error: 'busy' }), { status: 429 });
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: q.id, ...r }));
  };
  const read = () => one({ nodes: [...w.nodes.keys()], chain: 369, fetch, now: () => w.t, wait: 40 });
  return { w, add, read };
}
/** A reader asked about one NFT */
function one(d: ReaderDeps) {
  const r = createReader(d);
  return async (n: Nft) => (await r.holders([n]))[0];
}
const quiet = async <T>(fn: () => Promise<T>) => {
  const warn = console.warn;
  const said: string[] = [];
  console.warn = (...a: unknown[]) => void said.push(a.join(' '));
  try {
    return { got: await fn(), said };
  } finally {
    console.warn = warn;
  }
};

test('it reads who holds an NFT, asking about the NFT and nothing else', async () => {
  const { w, add, read } = world();
  const n = add('one');
  assert.deepEqual(await read()(NFT), { holder: ANN, block: START / 10_000 });
  assert.deepEqual([...new Set(w.asked.map((a) => a.method))].sort(), ['eth_call', 'eth_chainId', 'eth_getBlockByNumber', 'eth_getCode'], 'only questions');
  assert.equal(ownerCall(NFT).data, `0x6352211e${'7'.padStart(64, '0')}`);
  assert.equal(ownerCall({ ...NFT, token: String(2n ** 256n - 1n) }).data, `0x6352211e${'f'.repeat(64)}`);
  n.owner = ANN.toUpperCase().replace('0X', '0x');
  assert.equal((await read()(NFT))!.holder, ANN, 'capitals or not');
});

test("nobody's: burned, never made, or held by no address; a contract's: said so, a person's wallet with borrowed code isn't one", async () => {
  const { add, read } = world();
  const n = add('one', null);
  assert.equal((await read()(NFT))!.holder, null);
  n.say.eth_call = { error: { code: -32000, message: 'execution reverted' } };
  assert.equal((await read()(NFT))!.holder, null, 'without the code');
  n.say.eth_call = undefined;
  n.owner = who('0');
  assert.equal((await read()(NFT))!.holder, null);
  n.owner = CONTRACT;
  n.code = '0x6080604052';
  assert.equal((await read()(NFT))!.contract, true);
  n.code = `0xef0100${'d'.repeat(40)}`;
  assert.equal((await read()(NFT))!.contract, undefined);
  n.say.eth_getCode = 'nonsense';
  assert.equal((await read()(NFT))!.holder, CONTRACT, 'and no answer to that spoils nothing');
});

test("a node that's on another network, behind, silent, busy or talking nonsense is no answer, and the next one's asked", async () => {
  const word = (s: string) => ({ result: s });
  const bad: [string, (n: Node) => void][] = [
    ['the test network', (n) => (n.chain = 943)],
    ['behind', (n) => (n.lag = 180_000)],
    ['silent', (n) => (n.say.eth_chainId = 'silent')],
    ['silent at the last', (n) => (n.say.eth_call = 'silent')],
    ['nonsense', (n) => (n.say.eth_getBlockByNumber = 'nonsense')],
    ['busy', (n) => (n.say.eth_call = 'busy')],
    ['no block', (n) => (n.say.eth_getBlockByNumber = word('0x1'))],
    ['an error', (n) => (n.say.eth_call = { error: { code: -32000, message: 'header not found' } })],
    ['nothing there', (n) => (n.say.eth_call = word('0x'))],
    ['a bare address', (n) => (n.say.eth_call = word(BOB))],
    ['a dirty word', (n) => (n.say.eth_call = word(`0x${'1'.repeat(24)}${BOB.slice(2)}`))],
    ['two words', (n) => (n.say.eth_call = word(`0x${'0'.repeat(24)}${BOB.slice(2)}${'0'.repeat(64)}`))],
    ['null', (n) => (n.say.eth_call = { result: null })],
  ];
  for (const [what, spoil] of bad) {
    const { add, read } = world();
    spoil(add('one', BOB));
    const alone = await quiet(() => read()(NFT));
    assert.equal(alone.got, null, `${what}: no answer`);
    assert.ok(alone.said.length && !alone.said.join().includes(BOB), `${what}: noted, and nobody's address in it`);
    add('two', ANN);
    assert.equal((await quiet(() => read()(NFT))).got!.holder, ANN, `${what}: the second's answer`);
  }
  assert.equal(await one({ nodes: [], chain: 369, fetch: () => Promise.reject(new Error('asked')) })(NFT), null, 'and with nobody to ask, none');
});

/** The kept answers over a pretend PulseChain with one node */
function kept() {
  const { w, add, read } = world();
  const node = add('one');
  const map = new Map<string, unknown>();
  const holderOf = createHolders({ get: async <T>(k: string) => map.get(k) as T | undefined, put: async (k, v) => void map.set(k, v) }, async (ns) => Promise.all(ns.map(read())), () => w.t);
  const calls = () => w.asked.filter((a) => a.method === 'eth_call').length;
  const door = async (me: string) => {
    const got = (await quiet(() => holderOf([NFT], me))).got[0];
    return got && doorState(got, me);
  };
  const down = (yes = true) => (node.say.eth_chainId = yes ? 'busy' : undefined);
  return { w, node, calls, door, down, map };
}

test('after a sale the new holder is in within 30 seconds and the old one out within 5 minutes', async () => {
  const k = kept();
  assert.deepEqual([await k.door(ANN), await k.door(BOB)], ['yours', 'held']);
  k.node.owner = BOB;
  k.w.t += LOCKED_FOR - 1;
  assert.equal(await k.door(BOB), 'held', 'the answer kept');
  assert.equal(k.calls(), 1);
  k.w.t += 1;
  assert.equal(await k.door(BOB), 'yours');
  assert.equal(await k.door(ANN), 'held', 'and the old one out as soon as anyone knows');
  const alone = kept();
  await alone.door(ANN);
  alone.node.owner = BOB;
  alone.w.t += YOURS_FOR - 1;
  assert.equal(await alone.door(ANN), 'yours');
  alone.w.t += 1;
  assert.equal(await alone.door(ANN), 'held');
  assert.ok(LOCKED_FOR === 30_000 && YOURS_FOR === 300_000 && STANDS_FOR === 3_600_000);
});

test('a crowd at the door asks the blockchain once', async () => {
  const k = kept();
  const all = await Promise.all(Array.from({ length: 50 }, (_, i) => k.door(i % 2 ? ANN : BOB)));
  assert.equal(all.filter((s) => s === 'yours').length, 25);
  assert.equal(k.calls(), 1);
});

test("out of reach: the last answer stands an hour, then nobody's let in; and it isn't asked at every knock", async () => {
  const k = kept();
  await k.door(ANN);
  k.down();
  k.w.t += STANDS_FOR - 1;
  assert.deepEqual([await k.door(ANN), await k.door(BOB)], ['yours', 'held']);
  k.w.t += 1;
  assert.deepEqual([await k.door(ANN), await k.door(BOB)], [null, null]);
  k.w.t += REST;
  const before = k.w.asked.length;
  for (let i = 0; i < 20; i++) assert.equal(await k.door(ANN), null);
  assert.ok(k.w.asked.length - before <= 2, 'one try');
  k.down(false);
  k.w.t += REST;
  assert.equal(await k.door(ANN), 'yours', 'and back when it is');
  const never = kept();
  never.down();
  assert.equal(await never.door(ANN), null, 'never on a guess');
});

test("a node a little behind can't bring the old holder back", async () => {
  const k = kept();
  k.node.owner = BOB;
  assert.equal(await k.door(BOB), 'yours');
  k.node.owner = ANN;
  k.node.lag = 100_000;
  k.w.t += LOCKED_FOR;
  assert.equal(await k.door(ANN), 'held');
  k.node.lag = 0;
  k.w.t += REST;
  assert.equal(await k.door(ANN), 'yours', 'sold back since: a newer block says so');
});

test('asked with no login, as the menu may, a home is taken, nobody\'s or in a contract, and never yours', () => {
  assert.equal(doorState({ holder: null }, ''), 'free');
  assert.equal(doorState({ holder: ANN }, ''), 'held');
  assert.equal(doorState({ holder: CONTRACT, contract: true }, ''), 'contract');
});

test('the door: open to its holder alone, and every other word has its own line', () => {
  assert.equal(doorState({ holder: ANN }, ANN), 'yours');
  assert.equal(doorState({ holder: CONTRACT, contract: true }, CONTRACT), 'yours', 'a wallet that is a contract, if one ever logs in');
  assert.equal(doorState({ holder: BOB }, ANN), 'held');
  assert.equal(doorState({ holder: CONTRACT, contract: true }, ANN), 'contract');
  assert.equal(doorState({ holder: null }, ANN), 'free');
  for (const s of Object.keys(DOOR_SAYS)) assert.equal(readAnswer({ home: 'bungalow-14', state: s }, 'bungalow-14'), s);
  for (const s of ['toString', '__proto__', 'constructor', 'slow', ['yours']]) assert.equal(readAnswer({ home: 'bungalow-14', state: s }, 'bungalow-14'), null, String(s));
});

test("the test deed's setting: one home, one NFT; none is none, and a slip opens nothing", () => {
  const mixed = '0xAbCdEf0123456789aBcDeF0123456789AbCdEf01';
  assert.deepEqual(testDeed(` bungalow-14=${mixed}:12 `), { home: 'bungalow-14', contract: mixed.toLowerCase(), token: '12' });
  for (const none of [undefined, '', '  ']) assert.equal(testDeed(none), null);
  const a = NFT.contract;
  for (const bad of ['bungalow-14', `bungalow-14=${a}`, `bungalow-14=${a}:`, `bungalow-14=${a}:0x1`, `bungalow-14=${a}:01`, `bungalow-14=${a}:-1`, `bungalow-14=${a.slice(0, -1)}:1`, `bungalow-999=${a}:1`, `${a}:1`, `bungalow-14=${a}:1,bungalow-15=${a}:2`, `bungalow-14=${a}:${2n ** 256n}`, 'bungalow-14=tester'])
    assert.equal(testDeed(bad), 'unreadable', bad);
});

test("the site can't ask a wallet for anything but its address and a signed login", () => {
  const code = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g, '');
  const files = ['src', 'server/src'].flatMap((d) => readdirSync(d, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(ts|astro)$/.test(f)).map((f) => `${d}/${f}`));
  assert.ok(files.length > 100);
  for (const f of files) assert.ok(!/eth_send|eth_sign|sendTransaction|sendCalls|sendRawTransaction|signTypedData|setApprovalForAll|safeTransferFrom|wallet_[a-z]+[A-Z]/.test(code(f)), f);
  const wallet = code('src/scripts/city3d/wallet.ts');
  assert.deepEqual([...new Set(wallet.match(/\b(eth|personal|wallet)_\w+/g))].sort(), ['eth_accounts', 'eth_requestAccounts', 'personal_sign']);
  assert.match(wallet, /optionalMethods: \['personal_sign'\]/, 'nor for leave to, over WalletConnect');
});

/*
 * All sixteen homes linked by one setting, the collection's address (docs/homes-link-plan.md): which NFT is whose home,
 * that each has to say so itself, sixteen asked about as one, and that nobody is inside a linked home on their page's word.
 * Against a pretend PulseChain and pretend IPFS gateways.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createReader, readText, type Nft } from '../server/src/chain';
import { ASK_AGAIN, createHomePass, WAIT_FOR, YES_FOR } from '../server/src/homepass';
import { LOCKED_FOR, WRITE_EVERY } from '../server/src/holders';
import { createLinked, detailsPath, homeIn, UNREAD_FOR, WRONG_FOR } from '../server/src/linked';
import { HOME_NFTS } from '../src/scripts/city3d/homenfts';
import { linksOf, pretendStands, type Deed } from '../src/scripts/net/deeds';

const who = (c: string) => `0x${c.repeat(40)}`;
const [ANN, BOB, MARKET, HOMES, OTHER] = [who('a'), who('b'), who('c'), who('1'), who('2')];
const FOLDER = `bafy${'b'.repeat(55)}`;
const links = linksOf(HOMES, undefined) as ReadonlyMap<string, Deed>;
const DEEDS = [...links.values()];
const card = (n: number) => JSON.parse(readFileSync(`docs/home-cards/metadata/${n}.json`, 'utf8'));

/** The first asking of all sixteen reads eight homes' details; this is once they've all been */
async function settled(stands: ReturnType<typeof createLinked>, me: string) {
  await stands(DEEDS, me);
  return stands(DEEDS, me);
}
/** A contract's line of text */
const text = (s: string) => `0x${'20'.padStart(64, '0')}${s.length.toString(16).padStart(64, '0')}${Buffer.from(s).toString('hex').padEnd(Math.ceil(s.length / 32) * 64, '0')}`;
function world() {
  const w = {
    t: 1_800_000_000_000,
    owner: new Map<string, string | null>(DEEDS.map((d, i) => [d.token, i < 8 ? ANN : BOB])),
    uri: (n: string) => `ipfs://${FOLDER}/${n}.json`,
    page: (n: string): unknown => card(Number(n)),
    nodes: [{ down: false, apart: false, mute: new Set<string>() }, { down: true, apart: false, mute: new Set<string>() }],
    gateways: [{ down: false }, { down: false }],
    trips: 0,
    pages: [] as string[],
    held: null as Promise<void> | null,
  };
  const chain = async (url: string, init: RequestInit) => {
    w.trips++;
    const n = w.nodes[Number(url)];
    if (n.down) return new Response('busy', { status: 429 });
    const body = JSON.parse(String(init.body));
    const one = (q: { id: number; method: string; params: { to: string; data: string }[] }) => {
      const say = (result: unknown) => ({ jsonrpc: '2.0', id: q.id, result });
      const block = Math.floor(w.t / 10_000);
      if (q.method === 'eth_chainId') return say('0x171');
      if (q.method === 'eth_getBlockByNumber') return say({ number: `0x${block.toString(16)}`, timestamp: `0x${(block * 10).toString(16)}` });
      if (q.method === 'eth_getCode') return say((q.params[0] as unknown) === MARKET ? '0x6080' : '0x');
      assert.equal(q.params[0].to, HOMES, 'the collection in the setting, and no other');
      const token = String(BigInt(`0x${q.params[0].data.slice(10)}`));
      if (n.mute.has(token)) return { jsonrpc: '2.0', id: q.id, error: { code: -32000, message: 'try later' } };
      const owner = w.owner.get(token);
      if (!owner) return { jsonrpc: '2.0', id: q.id, error: { code: 3, message: 'execution reverted' } };
      return say(q.params[0].data.startsWith('0x6352211e') ? `0x${'0'.repeat(24)}${owner.slice(2)}` : text(w.uri(token)));
    };
    assert.ok(!Array.isArray(body) || body.length <= 4, 'no more together than the real node takes');
    if (!Array.isArray(body)) return Response.json(one(body));
    // (in no order of theirs: an answer goes by its number)
    return Response.json(n.apart ? { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'one at a time' } } : body.map(one).reverse());
  };
  const page = async (url: string) => {
    w.pages.push(url);
    await w.held;
    const m = /^https:\/\/g([01])\/ipfs\/(\w+)\/(\d+)\.json$/.exec(url);
    assert.ok(m && m[2] === FOLDER, `only ever a gateway's own page of it: ${url}`);
    if (w.gateways[Number(m[1])].down) return new Response('no', { status: 504 });
    const p = w.page(m[3]);
    return new Response(typeof p === 'string' ? p : JSON.stringify(p));
  };
  const kept = new Map<string, unknown>();
  let writes = 0;
  const start = () =>
    createLinked({
      store: { get: async <T>(k: string) => kept.get(k) as T | undefined, put: async (k, v) => void (writes++, kept.set(k, v)) },
      read: createReader({ nodes: ['0', '1'], chain: 369, fetch: chain, now: () => w.t, wait: 500 }),
      gateways: ['https://g0', 'https://g1'],
      fetch: page,
      now: () => w.t,
      patience: 60,
    });
  return { w, kept, start, writes: () => writes };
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

test('the address alone links all sixteen, each by its own settled number, and a slip links none', () => {
  assert.deepEqual([...links.keys()], [...HOME_NFTS]);
  DEEDS.forEach((d, i) => {
    assert.deepEqual(d, { home: HOME_NFTS[i], contract: HOMES, token: String(i + 1), named: true });
    assert.equal(homeIn(card(i + 1)), d.home, "its card's own word");
  });
  const mixed = '0xAbCdEf0123456789aBcDeF0123456789AbCdEf01';
  assert.equal((linksOf(` ${mixed} `, undefined) as typeof links).get('bungalow-14')!.contract, mixed.toLowerCase());
  for (const bad of ['0x', HOMES.slice(0, -1), `${HOMES}1`, `${HOMES}:1`, `bungalow-14=${HOMES}:1`, `${HOMES},${OTHER}`, who('0'), 'tester', HOMES.slice(2)]) assert.equal(linksOf(bad, undefined), 'unreadable', bad);
  // Without it, the one for a try, or none; with it, that one counts for nothing
  const test1 = `bungalow-14=${OTHER}:1`;
  for (const none of [undefined, '', '  ']) {
    assert.deepEqual([...(linksOf(none, test1) as typeof links).keys()], ['bungalow-14']);
    assert.equal((linksOf(none, test1) as typeof links).get('bungalow-14')!.named, undefined, 'a try needs no name');
    assert.equal((linksOf(none, none) as typeof links).size, 0);
    assert.equal(linksOf(none, 'nonsense'), 'unreadable');
  }
  assert.deepEqual(linksOf(HOMES, test1), links);
  assert.deepEqual(linksOf(HOMES, 'nonsense'), links);
  assert.equal(linksOf('nonsense', test1), 'unreadable');
  // ...and no made-up holder is left at any
  assert.deepEqual(pretendStands('tester', HOME_NFTS.map((h) => `${h}=tester`).join(), links), {});
});

test("sixteen homes are a few trips and under fifty fetches at worst, and looked at again and again are written down seldom", async () => {
  const { w, start, writes } = world();
  const stands = start();
  assert.deepEqual(await stands(DEEDS, ANN), DEEDS.map((_, i) => (i < 8 ? 'yours' : null)), 'eight at first');
  assert.deepEqual([w.trips, w.pages.length], [2 + 4 + 1 + 2 + 2, 8]);
  assert.deepEqual(await stands(DEEDS, ANN), DEEDS.map((_, i) => (i < 8 ? 'yours' : 'held')));
  assert.equal(w.pages.length, 16);
  const worst = world();
  worst.w.nodes[1].down = false;
  worst.w.gateways[0].down = worst.w.gateways[1].down = true;
  DEEDS.forEach((d, i) => worst.w.owner.set(d.token, who(i.toString(16))));
  worst.w.owner.set('1', ANN);
  for (let i = 9; i < 17; i++) worst.w.nodes[0].mute.add(String(i));
  await quiet(() => worst.start()(DEEDS, ''));
  assert.ok(worst.w.trips + worst.w.pages.length < 50, `${worst.w.trips} and ${worst.w.pages.length}`);
  assert.deepEqual(await stands(DEEDS, ''), DEEDS.map(() => 'held'), 'and to nobody, taken');
  const [trips, wrote] = [w.trips, writes()];
  await Promise.all([ANN, BOB, '', ANN].map((m) => stands(DEEDS, m)));
  assert.equal(w.trips, trips, 'kept for everybody');
  for (let t = 0; t < WRITE_EVERY - LOCKED_FOR; t += LOCKED_FOR) (w.t += LOCKED_FOR), await stands(DEEDS, '');
  assert.ok(w.trips > trips);
  assert.equal(writes(), wrote, 'the same answers, not written again');
  w.owner.set('3', BOB);
  w.t += LOCKED_FOR;
  assert.equal((await stands(DEEDS, BOB))[2], 'yours');
  assert.ok(writes() > wrote && writes() <= wrote + 16, 'the sale at once, and the rest as their five minutes are up');
});

test('a home whose NFT says another home, or none, is shut alone; the rest are as they were', async () => {
  const wrong: [string, (n: string) => unknown][] = [
    ['another home', () => card(5)],
    ['no Home ID', () => ({ name: '1 Gate Lane, Endswood', attributes: [] })],
    ['two', () => ({ attributes: [...card(3).attributes, ...card(5).attributes] })],
    ['nothing', () => null],
    ['a page', () => '<html>hello</html>'],
    ['far too big', () => JSON.stringify({ ...card(3), description: 'x'.repeat(30_000) })],
  ];
  for (const [what, page] of wrong) {
    const { w, start, kept } = world();
    w.page = (n) => (n === '3' ? page(n) : card(Number(n)));
    const { got, said } = await quiet(() => settled(start(), ANN));
    assert.deepEqual(got, DEEDS.map((_, i) => (i === 2 ? null : i < 8 ? 'yours' : 'held')), what);
    assert.ok(said.join().includes(HOME_NFTS[2]) && !/0x/i.test(said.join()), `${what}: the log says which home, and nobody's address`);
    assert.equal(kept.get(`named:${HOMES}:3`), undefined);
  }
  // Put right, it's found out within five minutes, and not asked about at every knock till then
  const { w, start } = world();
  w.page = () => card(5);
  const stands = start();
  const one = [DEEDS[2]];
  await quiet(() => stands(one, ANN));
  const asked = w.pages.length;
  w.page = (n) => card(Number(n));
  w.t += WRONG_FOR - 1;
  assert.deepEqual((await quiet(() => stands(one, ANN))).got, [null]);
  assert.equal(w.pages.length, asked);
  w.t += 1;
  assert.deepEqual(await stands(one, ANN), ['yours']);
});

test("details are only ever read from a gateway, and only at the collection's own number", async () => {
  assert.equal(detailsPath(`ipfs://${FOLDER}/3.json`, '3'), `/ipfs/${FOLDER}/3.json`);
  assert.equal(detailsPath(`ipfs://ipfs/${FOLDER}/3`, '3'), `/ipfs/${FOLDER}/3`);
  const bad = [`ipfs://${FOLDER}/4.json`, `ipfs://${FOLDER}/../3.json`, `ipfs://${FOLDER}`, `ipfs://${FOLDER}/3.json?x=1`, `https://evil.example/${FOLDER}/3.json`, 'http://127.0.0.1/3.json', `ipfs://a.evil/3.json`, 'data:application/json,{}', ''];
  for (const uri of bad) {
    assert.equal(detailsPath(uri, '3'), null, uri);
    const { w, start } = world();
    w.uri = () => uri;
    assert.deepEqual((await quiet(() => start()([DEEDS[2]], ANN))).got, [null], uri);
    assert.equal(w.pages.length, 0, `${uri}: nothing fetched`);
  }
  assert.equal(readText(text('ipfs://a')), 'ipfs://a');
  for (const odd of ['0x', text(''), text('two words'), text('x'.repeat(301)), `${text('abc')}00`, text('abc').slice(0, -2), 7, null]) assert.equal(readText(odd), undefined, String(odd).slice(0, 20));
});

test('no gateway: shut, asked again in a minute; one of two is enough; once read, never again, even started afresh', async () => {
  const { w, start, kept } = world();
  w.gateways[0].down = w.gateways[1].down = true;
  const stands = start();
  assert.deepEqual((await quiet(() => stands(DEEDS, ANN))).got, DEEDS.map(() => null));
  w.gateways[1].down = false;
  w.t += UNREAD_FOR;
  assert.deepEqual(await stands([DEEDS[0]], ANN), ['yours']);
  assert.equal(kept.get(`named:${HOMES}:1`), HOME_NFTS[0]);
  w.gateways[1].down = true;
  const before = w.pages.length;
  w.t += LOCKED_FOR;
  assert.deepEqual(await start()([DEEDS[0]], ANN), ['yours']);
  assert.equal(w.pages.length, before);
});

test("a slow gateway keeps nobody waiting: can't say for now, and the answer's there for the next one", async () => {
  const { w, start } = world();
  let go = () => {};
  w.held = new Promise((r) => (go = r));
  const stands = start();
  assert.deepEqual(await stands([DEEDS[0]], ANN), [null]);
  go();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(await stands([DEEDS[0]], ANN), ['yours']);
  assert.equal(w.pages.length, 1, 'asked once');
});

test('not made yet is nobody\'s, whatever it says; at auction, in a contract; and one that gets no answer leaves the others theirs', async () => {
  const { w, start } = world();
  w.owner.set('1', null);
  w.owner.set('2', MARKET);
  assert.deepEqual((await start()(DEEDS, ANN)).slice(0, 3), ['free', 'contract', 'yours']);
  assert.ok(!w.pages.some((p) => p.endsWith('/1.json')));
  const two = world();
  two.w.nodes[0].mute.add('4');
  assert.deepEqual((await quiet(() => settled(two.start(), ANN))).got.map((s) => s === null), DEEDS.map((_, i) => i === 3), 'the second node out too');
  const three = world();
  three.w.nodes[0].mute.add('4');
  three.w.nodes[1].down = false;
  assert.ok((await quiet(() => settled(three.start(), ANN))).got.every((s) => s !== null), 'and that one alone asked of the second');
  // A node that won't take several together: the menu asks the next, and a door, which asks one, still has it
  const four = world();
  four.w.nodes[0].apart = true;
  const stands = four.start();
  assert.deepEqual((await quiet(() => stands(DEEDS, ANN))).got, DEEDS.map(() => null));
  four.w.t += LOCKED_FOR;
  assert.deepEqual(await stands([DEEDS[0]], ANN), ['yours']);
});

test("inside a linked home: on the server's word about the login's wallet, never the page's", async () => {
  let t = 1000;
  const asked: string[] = [];
  let say: (yes: boolean) => void = () => {};
  const pass = createHomePass((home, w) => (asked.push(`${home} ${w}`), new Promise((r) => (say = r))), () => t);
  const settle = async (yes: boolean) => (say(yes), await new Promise((r) => setTimeout(r, 0)));
  assert.equal(pass('bungalow-0', null), 'out', 'a guest, without asking');
  assert.deepEqual(asked, []);
  assert.deepEqual([pass('bungalow-0', ANN), pass('bungalow-0', ANN), pass('bungalow-1', ANN)], ['wait', 'wait', 'out']);
  await settle(true);
  assert.equal(pass('bungalow-0', ANN), 'in');
  t += YES_FOR;
  assert.equal(pass('bungalow-0', ANN), 'wait', 'asked again the next time');
  await settle(false);
  for (const h of ['bungalow-0', 'bungalow-1', 'bungalow-2']) assert.equal(pass(h, ANN), 'out');
  assert.equal(asked.length, 2, 'trying every door asks no faster');
  t += ASK_AGAIN;
  assert.equal(pass('bungalow-1', ANN), 'wait');
  t += WAIT_FOR;
  assert.equal(pass('bungalow-1', ANN), 'out', 'no answer is a no');
  t += ASK_AGAIN;
  const broken = createHomePass(() => Promise.reject(new Error('away')), () => t);
  assert.equal(broken('bungalow-0', ANN), 'wait');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(broken('bungalow-0', ANN), 'out');
});

test("the game room asks before anybody's put inside, and each home's NFT is asked about, not the page", () => {
  const room = readFileSync('server/src/room.ts', 'utf8');
  const input = room.slice(room.indexOf('private input('), room.indexOf('The game loop'));
  assert.ok(input.indexOf('p.pass(home') > 0 && input.indexOf('p.pass(home') < input.indexOf('p.pos.set(x, y, z)'));
  assert.match(input, /p\.pass\(home, p\.me\.wallet \?\? null\)/, "the login's own wallet");
  const nft: Nft = DEEDS[0];
  assert.equal(nft.contract, HOMES);
});

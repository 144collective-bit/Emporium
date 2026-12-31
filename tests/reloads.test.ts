import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { withRetry } from '../scripts/retry-load.mjs';

const code = /<script is:inline>([\s\S]*?)<\/script>/.exec(readFileSync('src/layouts/Base.astro', 'utf8'))![1];

/** One load of the page: `store` is the tab's, kept from one load to the next */
type At = { joining?: boolean; up?: boolean; start?: boolean; gone?: (url: string) => boolean; v?: string; health?: () => string; page?: () => string; sw?: boolean };
const PAGE = '<link rel="modulepreload" href="/_astro/city3d.a-1.js"><link rel="stylesheet" href="/_astro/x.css"><link href="/_astro/baked.b_2.json"><img src="/_astro/a.png">';
const settle = () => new Promise((r) => setImmediate(r));
function load(store: Map<string, string>, now: number, at: At = {}) {
  const on: Record<string, ((e: unknown) => void)[]> = {};
  const status = { textContent: '' };
  const out = { waits: [] as number[], asked: [] as string[], reloads: 0, status, get: null as unknown as (load: () => Promise<unknown>, err: unknown) => Promise<unknown>, held: null as null | (() => void), hold: false, again: null as unknown as (ask?: boolean) => boolean, early: null as unknown as () => boolean, fire: (type: string, target: object) => on[type]?.forEach((f) => f({ target })) };
  const window: Record<string, unknown> = {};
  vm.runInNewContext(code, {
    window,
    addEventListener: (t: string, f: (e: unknown) => void) => (on[t] ??= []).push(f),
    removeEventListener: (t: string, f: (e: unknown) => void) => (on[t] = (on[t] ?? []).filter((g) => g !== f)),
    sessionStorage: { removeItem: (k: string) => store.delete(k), getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    document: { querySelector: (q: string) => {
        if (q === 'meta[name="game-server"]') return at.v ? { content: 'https://x', dataset: { v: at.v } } : null;
        if (q === '[data-start-status]') return status;
        if (q.includes('is-joining')) return at.joining ? {} : null;
        return at.up && !(q.includes(':not(.has-start)') && at.start) ? {} : null;
      } },
    fetch: async (url: string) => (out.asked.push(url), { ok: !at.gone?.(url), text: async () => (url.includes('/health') ? (at.health?.() ?? 'ok') : (at.page?.() ?? PAGE)), arrayBuffer: async () => null }),
    AbortSignal,
    navigator: at.sw ? { serviceWorker: { controller: {} } } : at.sw === false ? { serviceWorker: { register: () => undefined, addEventListener: () => {} } } : undefined,
    location: { href: 'https://x/', reload: () => out.reloads++ },
    setTimeout: (f: () => void, ms: number) => (out.waits.push(ms), out.hold ? (out.held = f) : f()),
    Date: { now: () => now },
  });
  out.again = window.__cityAgain as typeof out.again;
  out.early = window.__cityPressed as typeof out.early;
  out.get = window.__cityLoad as typeof out.get;
  return out;
}
const script = { tagName: 'SCRIPT', src: 'https://x/_astro/page.js' };
const press = { closest: () => ({}) };

test("the page's own script missing: it reloads at once, then slower, then stops and says so", async () => {
  const store = new Map<string, string>();
  const waits: number[] = [];
  for (let i = 0; i < 8; i++) {
    const p = load(store, 1e6 + i * 5000);
    p.fire('error', script);
    await settle();
    assert.equal(p.reloads, 1);
    waits.push(...p.waits);
  }
  assert.deepEqual(waits, [0, 2000, 4000, 6000, 8000, 10000, 10000, 10000]);
  const last = load(store, 1e6 + 45_000);
  last.fire('error', script);
  await settle();
  assert.equal(last.reloads, 0);
  assert.match(last.status.textContent, /being updated/);
  // (a minute on, it may try again)
  const later = load(store, 1e6 + 110_000);
  later.fire('error', script);
  await settle();
  assert.equal(later.reloads, 1);
});

test('Multiplayer pressed is kept over the reload, and only then', async () => {
  const pressed = async (go: (p: ReturnType<typeof load>) => void, joining = false) => {
    const store = new Map<string, string>();
    go(load(store, 1e6, { joining }));
    await settle();
    return store.has('degen-city-pressed');
  };
  assert.ok(await pressed((p) => (p.fire('click', press), p.fire('error', script))));
  assert.ok(!(await pressed((p) => p.fire('error', script))));
  // (the page's script running: it knows whether he's waiting to join, a press he went Back from doesn't count)
  assert.ok(await pressed((p) => p.again(), true));
  assert.ok(!(await pressed((p) => (p.early(), p.fire('click', press), p.again()))));
  // (pressed before that script was in: handed over once, reload or not)
  const store = new Map([['degen-city-pressed', '1']]);
  const back = load(store, 1e6);
  assert.deepEqual([back.early(), back.early()], [true, false]);
  const quick = load(new Map(), 1e6);
  quick.fire('click', press);
  assert.ok(quick.early());
  assert.ok(!load(new Map(), 1e6).early());
});

test('it reloads only once the page and all it names are there, saying so till then', async () => {
  let left = 3;
  const p = load(new Map(), 1e6, { gone: (url) => url.includes('city3d') && left-- > 0 });
  p.fire('error', script);
  await settle();
  assert.equal(p.reloads, 1);
  assert.deepEqual(p.waits, [0, 500, 500, 500]);
  assert.match(p.status.textContent, /opens by itself/);
  assert.deepEqual(p.asked.slice(-4), ['https://x/', '/_astro/city3d.a-1.js', '/_astro/x.css', '/_astro/baked.b_2.json']);
  // (the page itself not answering counts as not ready)
  let down = 1;
  const q = load(new Map(), 1e6, { gone: (url) => url === 'https://x/' && down-- > 0 });
  q.fire('error', script);
  await settle();
  assert.deepEqual([q.reloads, q.waits.length], [1, 2]);
});

const paged = (v: string) => `<meta name="game-server" content="https://x" data-v="${v}">` + PAGE;
/** Long enough for a few rounds of asking */
const rounds = async () => {
  for (let i = 0; i < 12; i++) await settle();
};

test("a page older than its server goes as it opens, once the page to be had is the server's version, each file asked for till it's come once", async () => {
  let asks = 0;
  let left = 2;
  const p = load(new Map(), 1e6, { v: '11', sw: true, health: () => 'ok 12', page: () => paged(asks++ < 2 ? '11' : '12'), gone: (url) => url.includes('city3d') && left-- > 0 });
  await rounds();
  assert.equal(p.reloads, 1);
  // (two old pages, then two rounds short of a file: the others weren't asked for again)
  assert.equal(p.asked.filter((u) => u.includes('city3d')).length, 3);
  assert.equal(p.asked.filter((u) => u.includes('x.css')).length, 1);
  assert.equal(p.asked.filter((u) => u.includes('/health?city')).length, 6);
  assert.match(p.status.textContent, /opens by itself/);
  // (nowhere to keep them: a browser that won't have the site's store still goes, every file asked for again)
  const q = load(new Map(), 1e6, { v: '11', sw: false, health: () => 'ok 12', page: () => paged('12') });
  await rounds();
  assert.equal(q.reloads, 1);
});

test('the same version, one behind the page, or one the server does not say: the page stays', async () => {
  for (const said of ['ok 11', 'ok 10', 'ok']) {
    const p = load(new Map(), 1e6, { v: '11', health: () => said, page: () => paged('11') });
    await rounds();
    assert.deepEqual([p.reloads, p.again(true)], [0, false], said);
  }
});

test('landing on the old page again and again, it keeps trying, slower in the end, and never spends the tries a missing file has', async () => {
  const store = new Map<string, string>();
  const waits: number[] = [];
  for (let i = 0; i < 22; i++) {
    const p = load(store, 1e6 + i * 1000, { v: '11', sw: true, health: () => 'ok 12', page: () => paged('12') });
    await rounds();
    assert.equal(p.reloads, 1);
    waits.push(p.waits.filter((w) => w !== 30_000)[0]);
  }
  assert.deepEqual([waits[0], waits[19], waits[20]], [300, 300, 10000]);
  const p = load(store, 1e6 + 23_000);
  p.fire('error', script);
  assert.equal(p.waits[0], 0);
});

test("the server says its version, the city's own", () => {
  assert.match(readFileSync('server/src/door.ts', 'utf8'), /version\(\) {\s+return PROTOCOL;/);
  assert.match(readFileSync('src/layouts/Base.astro', 'utf8'), /<meta name="game-server" content=\{server\} data-v=\{PROTOCOL\}/);
});

test('other things failing, and asking, reload nothing', () => {
  const p = load(new Map(), 1e6);
  p.fire('error', { tagName: 'IMG', src: 'https://x/_astro/a.png' });
  p.fire('error', { tagName: 'LINK', rel: 'stylesheet', href: 'https://fonts.example/css' });
  p.fire('error', {});
  assert.equal(p.again(true), false);
  assert.equal(p.reloads, 0);
});

test('in the city, nothing reloads the page, even a reload already on its way', async () => {
  const p = load(new Map(), 1e6, { up: true });
  assert.equal(p.again(), false);
  p.fire('error', { tagName: 'LINK', rel: 'stylesheet', href: 'https://x/_astro/a.css' });
  assert.equal(p.reloads, 0);
  // (asked for on the title screen, he's in before it goes: it's called off)
  const at: At = { up: true, start: true };
  const q = load(new Map(), 1e6, at);
  q.hold = true;
  assert.equal(q.again(), true);
  at.start = false;
  q.held!();
  await settle();
  assert.equal(q.reloads, 0);
  assert.equal(q.again(true), false);
});

test('a part missing once the city is up is asked for again; in the city for longer than on the way in', async () => {
  const missing = (times: number) => {
    let n = 0;
    return Object.assign(() => (n++ < times ? Promise.reject(new Error(`missing ${n}`)) : Promise.resolve('the bikes')), { tries: () => n });
  };
  const city = load(new Map(), 1e6, { up: true });
  assert.equal(await city.get(missing(3), new Error('first')), 'the bikes');
  assert.deepEqual(city.waits, [500, 1000, 2000, 4000]);
  // (gone for good: half a minute, then its caller hears of it)
  const gone = missing(99);
  await assert.rejects(load(new Map(), 1e6, { up: true }).get(gone, new Error('first')), /missing 6/);
  assert.equal(gone.tries(), 6);
  const start = missing(99);
  await assert.rejects(load(new Map(), 1e6, { up: true, start: true }).get(start, new Error('first')), /missing 4/);
  // (still loading: three times, then on to the reload; with the page on its way out already, not at all)
  const boot = missing(99);
  await assert.rejects(load(new Map(), 1e6, { start: true }).get(boot, new Error('first')), /missing 3/);
  const out = load(new Map(), 1e6, { start: true });
  out.hold = true;
  out.again();
  const none = missing(99);
  await assert.rejects(out.get(none, new Error('first')), /first/);
  assert.equal(none.tries(), 0);
});

test("Vite's helper, as installed, takes the second chance", () => {
  const dir = 'node_modules/vite/dist/node/chunks/';
  const src = readdirSync(dir).map((f) => readFileSync(dir + f, 'utf8')).find((s) => s.includes('function handlePreloadError'))!;
  assert.match(withRetry(src), /__cityLoad/);
  assert.throws(() => withRetry('other'), /has changed/);
});

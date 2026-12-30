import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { withRetry } from '../scripts/retry-load.mjs';

const code = /<script is:inline>([\s\S]*?)<\/script>/.exec(readFileSync('src/layouts/Base.astro', 'utf8'))![1];

/** One load of the page: `store` is the tab's, kept from one load to the next */
type At = { joining?: boolean; up?: boolean; start?: boolean };
function load(store: Map<string, string>, now: number, at: At = {}) {
  const on: Record<string, ((e: unknown) => void)[]> = {};
  const status = { textContent: '' };
  const out = { waits: [] as number[], reloads: 0, status, get: null as unknown as (load: () => Promise<unknown>, err: unknown) => Promise<unknown>, held: null as null | (() => void), hold: false, again: null as unknown as (ask?: boolean) => boolean, early: null as unknown as () => boolean, fire: (type: string, target: object) => on[type]?.forEach((f) => f({ target })) };
  const window: Record<string, unknown> = {};
  vm.runInNewContext(code, {
    window,
    addEventListener: (t: string, f: (e: unknown) => void) => (on[t] ??= []).push(f),
    removeEventListener: (t: string, f: (e: unknown) => void) => (on[t] = (on[t] ?? []).filter((g) => g !== f)),
    sessionStorage: { removeItem: (k: string) => store.delete(k), getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    document: { querySelector: (q: string) => {
        if (q === '[data-start-status]') return status;
        if (q.includes('is-joining')) return at.joining ? {} : null;
        return at.up && !(q.includes(':not(.has-start)') && at.start) ? {} : null;
      } },
    location: { reload: () => out.reloads++ },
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

test("the page's own script missing: it reloads at once, then slower, then stops and says so", () => {
  const store = new Map<string, string>();
  const waits: number[] = [];
  for (let i = 0; i < 4; i++) {
    const p = load(store, 1e6 + i * 5000);
    p.fire('error', script);
    assert.equal(p.reloads, 1);
    waits.push(...p.waits);
  }
  assert.deepEqual(waits, [0, 2000, 4000, 6000]);
  const last = load(store, 1e6 + 20_000);
  last.fire('error', script);
  assert.equal(last.reloads, 0);
  assert.match(last.status.textContent, /being updated/);
  // (a minute on, it may try again)
  const later = load(store, 1e6 + 90_000);
  later.fire('error', script);
  assert.equal(later.reloads, 1);
});

test('Multiplayer pressed is kept over the reload, and only then', () => {
  const pressed = (go: (p: ReturnType<typeof load>) => void, joining = false) => {
    const store = new Map<string, string>();
    go(load(store, 1e6, { joining }));
    return store.has('degen-city-pressed');
  };
  assert.ok(pressed((p) => (p.fire('click', press), p.fire('error', script))));
  assert.ok(!pressed((p) => p.fire('error', script)));
  // (the page's script running: it knows whether he's waiting to join, a press he went Back from doesn't count)
  assert.ok(pressed((p) => p.again(), true));
  assert.ok(!pressed((p) => (p.early(), p.fire('click', press), p.again())));
  // (pressed before that script was in: handed over once, reload or not)
  const store = new Map([['degen-city-pressed', '1']]);
  const back = load(store, 1e6);
  assert.deepEqual([back.early(), back.early()], [true, false]);
  const quick = load(new Map(), 1e6);
  quick.fire('click', press);
  assert.ok(quick.early());
  assert.ok(!load(new Map(), 1e6).early());
});

test('other things failing, and asking, reload nothing', () => {
  const p = load(new Map(), 1e6);
  p.fire('error', { tagName: 'IMG', src: 'https://x/_astro/a.png' });
  p.fire('error', { tagName: 'LINK', rel: 'stylesheet', href: 'https://fonts.example/css' });
  p.fire('error', {});
  assert.equal(p.again(true), false);
  assert.equal(p.reloads, 0);
});

test('in the city, nothing reloads the page, even a reload already on its way', () => {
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
  // (still loading: straight on to the reload)
  const boot = missing(99);
  await assert.rejects(load(new Map(), 1e6, { start: true }).get(boot, new Error('first')), /first/);
  assert.equal(boot.tries(), 0);
});

test("Vite's helper, as installed, takes the second chance", () => {
  const dir = 'node_modules/vite/dist/node/chunks/';
  const src = readdirSync(dir).map((f) => readFileSync(dir + f, 'utf8')).find((s) => s.includes('function handlePreloadError'))!;
  assert.match(withRetry(src), /__cityLoad/);
  assert.throws(() => withRetry('other'), /has changed/);
});

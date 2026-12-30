import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const code = /<script is:inline>([\s\S]*?)<\/script>/.exec(readFileSync('src/layouts/Base.astro', 'utf8'))![1];

/** One load of the page: `store` is the tab's, kept from one load to the next */
function load(store: Map<string, string>, now: number, joining = false) {
  const on: Record<string, ((e: unknown) => void)[]> = {};
  const status = { textContent: '' };
  const out = { waits: [] as number[], reloads: 0, status, again: null as unknown as (ask?: boolean) => boolean, early: null as unknown as () => boolean, fire: (type: string, target: object) => on[type]?.forEach((f) => f({ target })) };
  const window: Record<string, unknown> = {};
  vm.runInNewContext(code, {
    window,
    addEventListener: (t: string, f: (e: unknown) => void) => (on[t] ??= []).push(f),
    removeEventListener: (t: string, f: (e: unknown) => void) => (on[t] = (on[t] ?? []).filter((g) => g !== f)),
    sessionStorage: { removeItem: (k: string) => store.delete(k), getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    document: { querySelector: (q: string) => (q === '[data-start-status]' ? status : joining ? {} : null) },
    location: { reload: () => out.reloads++ },
    setTimeout: (f: () => void, ms: number) => (out.waits.push(ms), f()),
    Date: { now: () => now },
  });
  out.again = window.__cityAgain as typeof out.again;
  out.early = window.__cityPressed as typeof out.early;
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
    go(load(store, 1e6, joining));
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

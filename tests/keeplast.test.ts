// The files of the version an update replaces, carried in the new build (scripts/keep-last.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { keepLast, namesIn } from '../scripts/keep-last.mjs';

/** A site that's up: its page and its files, and what the new build has already */
function keep(files: Record<string, string>, mine: Record<string, string> = {}) {
  const saved: string[] = [];
  const asked: string[] = [];
  const get = async (url: string) => {
    const f = url.replace('https://x/', '').replace('_astro/', '');
    asked.push(f);
    const text = files[f];
    return new Response(text ?? '<h1>404</h1>', { status: text === undefined ? 404 : 200, headers: { 'content-type': f ? 'text/javascript' : 'text/html' } });
  };
  const done = keepLast({ site: 'https://x', get: get as typeof fetch, has: (f: string) => f in mine, read: (f: string) => mine[f], save: (f: string) => void saved.push(f) });
  return done.then((r) => ({ ...r, saved: saved.sort(), asked }));
}

test("everything the page that's up needs is kept, and what that needs, a file the new build has not fetched again", async () => {
  const page = '<script src="/_astro/page.a1.js"></script><link href="/_astro/x.css"><script type="application/json">{"file":"tex/0af3.ktx2"}</script>';
  const r = await keep(
    { '': page, 'page.a1.js': 'import"./same.b2.js";const d=["_astro/late.c3.js"];import("./late.c3.js")', 'late.c3.js': 'from"./deep.d4.js"', 'deep.d4.js': '"/_astro/tree.e5.webp"', 'tree.e5.webp': 'x', 'x.css': '', 'tex/0af3.ktx2': 'x' },
    { 'same.b2.js': 'import"./only.f6.js"' }
  );
  assert.deepEqual(r.saved, ['deep.d4.js', 'late.c3.js', 'page.a1.js', 'tex/0af3.ktx2', 'tree.e5.webp', 'x.css']);
  assert.ok(!r.asked.includes('same.b2.js'));
  // (named, but gone: left out, and no harm done)
  assert.deepEqual([r.kept, r.missing], [6, 1]);
});

test("no page up: it says so, and its caller goes on with the deploy", async () => {
  await assert.rejects(keep({}), /404/);
  assert.match(readFileSync('scripts/keep-last.mjs', 'utf8'), /catch \(e\) {\s+console\.log\(`keep-last: nothing kept/);
});

test('only files in the site\'s own folder', () => {
  assert.deepEqual(namesIn('"/_astro/../../etc/x.js" "/_astro/a/b.c1.js" "./n.js"'), ['a/b.c1.js']);
});

test('every server\'s build ends with it, asking its own address', () => {
  for (const f of ['server/wrangler.jsonc', 'server/wrangler.estate.jsonc'])
    for (const [cmd] of readFileSync(f, 'utf8').matchAll(/"command": ".*"/g)) {
      const own = /PUBLIC_GAME_SERVER=(\S+)/.exec(cmd)![1];
      assert.ok(cmd.endsWith(` && node scripts/keep-last.mjs ${own}"`), f);
    }
});

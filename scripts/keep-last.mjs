// The last step of a server's build (server/wrangler*.jsonc "build"): the files of the site that's up now, fetched
// into the new build beside its own. An update takes about half a minute to reach all of Cloudflare, old and new
// answering in turns, and whoever has the old page then, or was in the city already, went on asking for files the new
// version hadn't got (docs/guide/multiplayer.md "A part missing in an update"). Only what the page that's up asks for:
// the version before it isn't in there, so nothing piles up. It never stops a deploy: what can't be had is left out.
//   node scripts/keep-last.mjs <the site's address> [dist]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** At once, for how long in all (ms), and how much at most (bytes) */
const LANES = 16;
const FOR = 90_000;
const MOST = 60e6;

/** The files in /_astro/ that a page or a file of code names (in full, or as its neighbour: "./x.js"; the baked textures by their folder) */
export function namesIn(text, code = false) {
  const names = [...text.matchAll(/_astro\/((?:[\w-]+\/)*[\w-][\w.-]*\.[a-z][a-z0-9]+)\b/g)];
  names.push(...text.matchAll(/["'](tex\/[\w-]+\.ktx2)["']/g));
  if (code) names.push(...text.matchAll(/["'`]\.\/([\w-][\w.-]*\.[a-z][a-z0-9]+)["'`]/g));
  return [...new Set(names.map((m) => m[1]))].filter((f) => !f.includes('..'));
}

/**
 * Every file the page up at `site` needs, and those those need: `has` says what the new build has already (`read` its
 * text), `save` takes the rest
 */
export async function keepLast({ site, get = fetch, has, read, save, until = Date.now() + FOR }) {
  const signal = () => AbortSignal.timeout(Math.max(1, until - Date.now()));
  const page = await get(`${site}/`, { signal: signal() });
  if (!page.ok) throw new Error(`the page answered ${page.status}`);
  const all = new Set(namesIn(await page.text()));
  const todo = [...all];
  const out = { kept: 0, bytes: 0, missing: 0 };
  const one = async (f) => {
    const code = /\.(?:js|css|json)$/.test(f);
    let text = '';
    if (has(f)) text = code ? read(f) : '';
    else {
      const res = await get(`${site}/_astro/${f}`, { signal: signal() }).catch(() => null);
      if (!res?.ok || /text\/html/.test(res.headers.get('content-type') ?? '')) return void out.missing++;
      const data = Buffer.from(await res.arrayBuffer());
      if (out.bytes + data.length > MOST) return void out.missing++;
      out.kept++;
      out.bytes += data.length;
      save(f, data);
      if (code) text = data.toString('utf8');
    }
    for (const n of namesIn(text, true))
      if (!all.has(n)) {
        all.add(n);
        todo.push(n);
      }
  };
  const going = new Set();
  while ((todo.length || going.size) && Date.now() < until) {
    while (todo.length && going.size < LANES) {
      const p = one(todo.pop()).catch(() => void out.missing++).finally(() => going.delete(p));
      going.add(p);
    }
    await Promise.race(going);
  }
  out.missing += todo.length;
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [site, dist = 'dist'] = process.argv.slice(2);
  const at = (f) => join(dist, '_astro', f);
  try {
    const r = await keepLast({
      site: site.replace(/\/$/, ''),
      has: (f) => existsSync(at(f)),
      read: (f) => readFileSync(at(f), 'utf8'),
      save: (f, data) => {
        mkdirSync(dirname(at(f)), { recursive: true });
        writeFileSync(at(f), data);
      },
    });
    console.log(`keep-last: ${r.kept} files of the version that's up kept (${(r.bytes / 1e6).toFixed(1)} MB), ${r.missing} not to be had`);
  } catch (e) {
    console.log(`keep-last: nothing kept (${e.message})`);
  }
}

// The game server's copy of the city's baked data (server/wrangler.jsonc `build`, after `npm run build`): the keys
// its own code asks for, taken out of the very file the built site gives its visitors (dist/_astro/baked.<hash>.json),
// written to server/.baked/city.json, which server/src/walls.ts hands to baked.ts. Never committed: made by every
// `wrangler deploy` and `wrangler dev`. Anything missing or out of date stops the build here.
//   npm run build && node scripts/server-data.mjs
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Where server/src/walls.ts reads it */
export const SERVER_DATA = 'server/.baked/city.json';
const AGAIN = 'Run `npm run build` at the top of the repository, then this again.';

/** Every key the server's code can ask `baked()` for, as it loads or later (the rolls: at the first shot) */
export async function serverKeys() {
  const out = await build({
    entryPoints: ['server/src/index.ts'],
    bundle: true,
    write: false,
    format: 'esm',
    minifyWhitespace: true,
    packages: 'external',
    external: ['cloudflare:*', '*/city.json'],
    logLevel: 'error',
  });
  const code = out.outputFiles[0].text;
  if (/(?<!function )\bbaked\((?!")/.test(code)) throw new Error("server data: a module the game server uses asks baked() for a key that isn't written out where it's asked, so the server's copy can't be made up");
  return [...new Set([...code.matchAll(/\bbaked\("([^"]+)"/g)].map((m) => m[1]))].sort();
}

/** Those keys out of the site's data, as they are; one that isn't there is an error */
export function pick(data, keys) {
  const missing = keys.filter((k) => !(k in data));
  if (missing.length) throw new Error(`server data: the built site has no ${missing.join(', ')}, which the game server needs. ${AGAIN}`);
  return Object.fromEntries(keys.map((k) => [k, data[k]]));
}

/** The built site's data, if there is a built site and nothing that data is worked out from has changed since */
export function siteData(dist = 'dist', sources = ['src/scripts/city3d', 'scripts/bake.mjs']) {
  const dir = join(dist, '_astro');
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /^baked\..+\.json$/.test(f)) : [];
  if (files.length !== 1) throw new Error(`server data: ${files.length ? `${files.length} baked files` : 'no built site'} in ${dist}. ${AGAIN}`);
  const file = join(dir, files[0]);
  const made = statSync(file).mtimeMs;
  const all = sources.flatMap((s) => (statSync(s).isDirectory() ? readdirSync(s, { recursive: true }).map((f) => join(s, String(f))) : [s]));
  const newer = all.find((f) => statSync(f).mtimeMs > made);
  if (newer) throw new Error(`server data: ${newer} has changed since the site in ${dist} was built. ${AGAIN}`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

if (process.argv[1]?.endsWith('server-data.mjs')) {
  try {
    const data = pick(siteData(), await serverKeys());
    const json = JSON.stringify(data);
    mkdirSync(dirname(SERVER_DATA), { recursive: true });
    writeFileSync(SERVER_DATA, json);
    console.log(`[server data] ${Object.keys(data).length} keys, ${Math.round(json.length / 1024)} KB, to ${SERVER_DATA}`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}

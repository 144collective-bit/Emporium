// What shots stop on, for the game server (src/scripts/net/shotworld.ts): every solid box, the ground's height and the gun
// stores' counters, read from the city's own modules here and written to server/gen/shotworld.json, which the server
// bundles. Run by the server's scripts and its deploy (server/wrangler.jsonc "build"), so it's always today's city.
//   npm run shotworld
import { build } from 'esbuild';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const dir = mkdtempSync(join(tmpdir(), 'shotworld-'));
try {
  const out = join(dir, 'shotworld.mjs');
  await build({
    // (the golf course's ground's maker first, as the tests have it: scripts/test.mjs)
    stdin: { contents: "import './golfbake';\nexport { shotWorldData } from './shotworlddata';", resolveDir: join(root, 'src/scripts/city3d'), loader: 'ts' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: out,
    logLevel: 'error',
  });
  const { shotWorldData } = await import(pathToFileURL(out).href);
  const data = shotWorldData();
  const json = JSON.stringify(data);
  // (not in server/src: `wrangler dev` builds again whenever that changes)
  mkdirSync(join(root, 'server/gen'), { recursive: true });
  writeFileSync(join(root, 'server/gen/shotworld.json'), json);
  console.log(`[shotworld] ${data.boxes.length} boxes, ${Math.round(json.length / 1024)} KB`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

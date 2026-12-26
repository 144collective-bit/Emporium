// The game server's walls (src/scripts/net/walls.ts): `npm run server:walls` works out every wall and the ground's
// heights from the city and writes them to server/walls.txt, which the server is bundled with. Part of the
// experiment's Worker's build (server/wrangler.estate.jsonc); the file isn't kept in git, so it's never out of date.
import { build } from 'esbuild';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bake } from './bake.mjs';

const OUT = 'server/walls.txt';
const dir = mkdtempSync(join(tmpdir(), 'server-walls-'));
const out = join(dir, 'walls.mjs');
await build({
  stdin: { contents: `import './golfbake';\nexport { cityWalls } from './wallsfrom';`, resolveDir: resolve('src/scripts/city3d'), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
});
// (the city's baked data handed to it, as the tests are: scripts/test-baked.mjs)
globalThis.__cityTestBaked = await bake({ quiet: true });
const { cityWalls } = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });
const walls = cityWalls();
const text = JSON.stringify(walls);
writeFileSync(OUT, text);
console.log(`[server] ${walls.boxes.length} walls and the ground, ${(text.length / 1e6).toFixed(1)} MB in ${OUT}`);

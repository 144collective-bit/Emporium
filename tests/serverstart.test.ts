// The game server starts (server/src/index.ts, bundled as `wrangler deploy` does, with a stand-in for Cloudflare's
// own module) well inside Cloudflare's limit on the work a Worker may do as it starts (1 second), and a city's walls
// and ground there are the site's own. Run in a Node of its own, which has none of the tests' baked data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import ts from 'typescript';
import { bake, splitBaked } from '../scripts/bake.mjs';
import { pick, serverKeys, siteData } from '../scripts/server-data.mjs';
import { KART2_LAND } from '../src/scripts/city3d/kartswitch';
import { flattenRolls } from '../src/scripts/city3d/rolls';
import { RACK, SHOT_COVER, SHOT_SOLIDS, rayBoxes } from '../src/scripts/city3d/solids';

/** CPU ms allowed: to start (Cloudflare allows 1,000; it takes about 50), and for a city to load its walls (30,000; about 1,700) */
const BUDGET = { start: 500, walls: 15_000 };

/** What the site's build bakes (scripts/test.mjs made it once for the run) */
const site: Record<string, unknown> = splitBaked(process.env.TEST_BAKED_FILE && existsSync(process.env.TEST_BAKED_FILE) ? JSON.parse(readFileSync(process.env.TEST_BAKED_FILE, 'utf8')) : await bake({ quiet: true })).main;
const keys: string[] = await serverKeys();
const data = pick(site, keys);
const config = ts.parseConfigFileTextToJson('wrangler.jsonc', readFileSync('server/wrangler.jsonc', 'utf8')).config;

const STAND_INS: Record<string, string> = {
  'cloudflare:workers': 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }',
  // (only where the server's own packages aren't installed: the "Build site" Action)
  '@noble/curves/secp256k1.js': 'export const secp256k1 = {};',
  '@noble/hashes/sha3.js': 'export const keccak_256 = () => new Uint8Array(32);',
  '@noble/hashes/utils.js': 'export const bytesToHex = () => ""; export const hexToBytes = () => new Uint8Array();',
};
const ownPackages = existsSync('server/node_modules/@noble/curves');

const dir = mkdtempSync(join(tmpdir(), 'serverstart-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

/** Bundles the Worker (with `more` exported beside it) and runs `script` after it has started: what the script returns, and the CPU ms the start took */
async function start(script: string, more = '', given: unknown = data): Promise<{ ms: number; out: any }> {
  const outfile = join(dir, 'worker.mjs');
  await build({
    stdin: { contents: `export * from './server/src/index'; export { default } from './server/src/index'; ${more}`, resolveDir: process.cwd(), loader: 'ts' },
    outfile,
    bundle: true,
    format: 'esm',
    conditions: ['workerd', 'worker', 'browser'],
    // (the bigger world's edge, as scripts/test.mjs sets it: npm run test:wide)
    define: { ...config.define, ...(process.env.WORLD_EXT ? { __WORLD_EXT__: JSON.stringify(process.env.WORLD_EXT.split(',').map(Number)) } : {}) },
    logLevel: 'error',
    plugins: [
      {
        name: 'stand-ins',
        setup(b) {
          b.onResolve({ filter: ownPackages ? /^cloudflare:/ : /^(cloudflare:|@noble\/)/ }, (a) => ({ path: a.path, namespace: 'stand-in' }));
          b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (a) => ({ contents: STAND_INS[a.path] }));
          b.onResolve({ filter: /\.baked\/city\.json$/ }, () => ({ path: 'city.json', namespace: 'given' }));
          b.onLoad({ filter: /.*/, namespace: 'given' }, () => ({ contents: JSON.stringify(given), loader: 'json' }));
        },
      },
    ],
  });
  const run = join(dir, 'run.mjs');
  writeFileSync(
    run,
    `import { writeFileSync } from 'node:fs';
const cpu = (from) => { const u = process.cpuUsage(from); return (u.user + u.system) / 1000; };
const from = process.cpuUsage();
const worker = await import('./worker.mjs');
const ms = cpu(from);
const out = await (async () => { ${script} })();
writeFileSync(${JSON.stringify(join(dir, 'out.json'))}, JSON.stringify({ ms, out }));`
  );
  const r = spawnSync(process.execPath, [run], { encoding: 'utf8' });
  assert.equal(r.status, 0, `the game server doesn't start:\n${r.stderr}`);
  return JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8'));
}

test('the game server starts well inside its budget, and answers /health', async () => {
  const { ms, out } = await start("return (await worker.default.fetch(new Request('https://game.test/health'), {})).text();");
  assert.equal(out, 'ok');
  assert.ok(ms < BUDGET.start, `starting took ${Math.round(ms)} ms of CPU, over ${BUDGET.start}`);
});

/** Level and falling shots all over the world, a good share over the golf course, the hills, the south, the raceway and the lake */
const RAYS = (() => {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const over = [
    [-680, -680, 720, 720],
    [-585, 138, -410, 342],
    ...[[0, 0], [350, -350], [350, 350], [-350, -350], [-350, 350]].map(([x, z]) => [x - 300, z - 300, x + 300, z + 300]),
  ];
  return Array.from({ length: 4000 }, (_, i) => {
    const [x0, z0, x1, z1] = over[i % over.length];
    const a = rnd() * Math.PI * 2;
    const down = -rnd() * 0.25;
    return [{ x: x0 + rnd() * (x1 - x0), y: 1 + rnd() * 6, z: z0 + rnd() * (z1 - z0) }, { x: Math.cos(a), y: down, z: Math.sin(a) }, 60] as const;
  });
})();

test("a city's walls, ground and counters on the game server are the site's", async () => {
  const { out } = await start(
    `globalThis.WebSocketPair = class { 0 = {}; 1 = { accept() {}, close() {}, addEventListener() {} }; };
    globalThis.Response = class { constructor(body, init) { this.status = init.status; } };
    globalThis.setTimeout = () => 0;
    const from = process.cpuUsage();
    const room = new worker.Room({}, {});
    const { status } = await room.fetch(new Request('https://game.test/play'));
    const ms = cpu(from);
    const w = await worker.walls();
    const s = await worker.solids();
    return { status, ms, counters: w.counters, hits: ${JSON.stringify(RAYS)}.map((r) => w.ray(...r)), solids: s.SHOT_SOLIDS, cover: s.SHOT_COVER };`,
    "export { walls } from './server/src/walls'; export const solids = () => import('./src/scripts/city3d/solids');"
  );
  assert.equal(out.status, 101);
  assert.ok(out.ms < BUDGET.walls, `a city's walls took ${Math.round(out.ms)} ms of CPU, over ${BUDGET.walls}`);
  const plain = (v: unknown) => JSON.parse(JSON.stringify(v));
  // (the site levels the raceway's land as it boots, index.ts)
  flattenRolls([KART2_LAND]);
  assert.deepEqual(out.hits, RAYS.map((r) => rayBoxes(...r)));
  assert.ok(new Set(out.hits).size > 1000);
  assert.deepEqual(out.counters[0], RACK);
  assert.deepEqual(out.solids, plain(SHOT_SOLIDS));
  assert.deepEqual(out.cover, plain(SHOT_COVER));
});

test("the server's data is the site's, key for key, and nothing it can ask for is left out", async () => {
  assert.ok(keys.includes('golf-ground') && keys.includes('rolls'));
  for (const k of keys) assert.deepEqual(data[k], site[k], k);
  const { 'golf-ground': _, ...rest } = site;
  assert.throws(() => pick(rest, keys), /the built site has no golf-ground/);
});

test('with no built site, or one older than the city, the build of the server stops and says so', () => {
  const dist = join(dir, 'dist');
  const source = join(dir, 'city.ts');
  writeFileSync(source, '');
  assert.throws(() => siteData(dist, [source]), /no built site.*npm run build/);
  mkdirSync(join(dist, '_astro'), { recursive: true });
  const baked = join(dist, '_astro', 'baked.abc.json');
  writeFileSync(baked, '{"rolls":"0"}');
  utimesSync(source, 1000, 1000);
  assert.deepEqual(siteData(dist, [source]), { rolls: '0' });
  utimesSync(baked, 500, 500);
  assert.throws(() => siteData(dist, [source]), /has changed since.*npm run build/);
});

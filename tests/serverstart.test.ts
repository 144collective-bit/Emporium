/* The game server's start (server/src/door.ts): Cloudflare gives it a second, so none of the city's walls, ground or baked data in it */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from 'esbuild';
import { bake } from '../scripts/bake.mjs';
import * as brawlsite from '../src/scripts/city3d/brawlsite';
import * as kartside2 from '../src/scripts/city3d/kartside2';
import * as kartswitch from '../src/scripts/city3d/kartswitch';
import * as kartvenue2 from '../src/scripts/city3d/kartvenue2';
import { flattenRolls } from '../src/scripts/city3d/rolls';
import { SHOT_SOLIDS, addSolids, rayBoxes } from '../src/scripts/city3d/solids';
import { bootSteps, changesIn, stepsIn } from './bootwalls';

test("the server's start never works the city out: a city loads as its room opens", async () => {
  const { metafile } = await build({
    entryPoints: ['server/src/index.ts'],
    bundle: true,
    splitting: true,
    outdir: 'out',
    format: 'esm',
    write: false,
    metafile: true,
    logLevel: 'error',
    external: ['cloudflare:workers'],
    // (the server's own packages may not be installed where the tests run, nor its baked data made)
    plugins: [{ name: 'elsewhere', setup: (b) => void b.onResolve({ filter: /baked\.gen\.json$|^@noble\// }, (a) => ({ path: a.path, external: true })) }],
  });
  // What the entry loads at once: its own file and every chunk it imports outright, never one asked for later
  const files = new Set<string>();
  const seen = new Set<string>();
  const walk = (out: string) => {
    if (seen.has(out)) return;
    seen.add(out);
    for (const f of Object.keys(metafile.outputs[out].inputs)) files.add(f);
    for (const i of metafile.outputs[out].imports) if (i.kind === 'import-statement' && metafile.outputs[i.path]) walk(i.path);
  };
  walk(Object.keys(metafile.outputs).find((o) => metafile.outputs[o].entryPoint === 'server/src/index.ts')!);
  assert.ok(files.size > 5, [...files].join());
  for (const f of ['solids', 'terrain', 'rolls', 'southground', 'golflift', 'golfground', 'landuse', 'streetplan', 'baked', 'pvp-sim', 'grenade', 'finish']) assert.ok(![...files].some((p) => p.endsWith(`/city3d/${f}.ts`)), f);
  assert.ok(![...files].some((p) => p.endsWith('server/src/room.ts')));
  // (the Desk is there from the start, and light)
  assert.ok([...files].some((p) => p.endsWith('server/src/desk.ts')));
  // (and the city is there to be loaded)
  assert.ok(Object.keys(metafile.inputs).some((p) => p.endsWith('/city3d/solids.ts')));
});

/** Level and falling shots all over the world, a good share over the raceway, the golf course, the hills and the south */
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

/** Opens two cities in the real way in (door.ts), in a Node of its own, and hands back what shots meet there */
async function opened(): Promise<{ solids: unknown[]; hits: number[] }> {
  const dir = mkdtempSync(join(tmpdir(), 'serverstart-'));
  try {
    const baked = process.env.TEST_BAKED_FILE && existsSync(process.env.TEST_BAKED_FILE) ? readFileSync(process.env.TEST_BAKED_FILE, 'utf8') : JSON.stringify(await bake({ quiet: true }));
    const stand: Record<string, string> = {
      'cloudflare:workers': 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }',
      // (the server's own packages may not be installed where the tests run)
      '@noble/curves/secp256k1.js': 'export const secp256k1 = {};',
      '@noble/hashes/sha3.js': 'export const keccak_256 = () => new Uint8Array(32);',
      '@noble/hashes/utils.js': 'export const bytesToHex = () => ""; export const hexToBytes = () => new Uint8Array();',
    };
    await build({
      stdin: { contents: "export { Room } from './server/src/door'; export const solids = () => import('./src/scripts/city3d/solids');", resolveDir: process.cwd(), loader: 'ts' },
      outfile: join(dir, 'door.mjs'),
      bundle: true,
      format: 'esm',
      // (the bigger world's edge, as scripts/test.mjs sets it: npm run test:wide)
      define: { __FREE_PLAY__: 'true', ...(process.env.WORLD_EXT ? { __WORLD_EXT__: JSON.stringify(process.env.WORLD_EXT.split(',').map(Number)) } : {}) },
      logLevel: 'error',
      plugins: [
        {
          name: 'stand-ins',
          setup(b) {
            b.onResolve({ filter: /^(cloudflare:|@noble\/)/ }, (a) => ({ path: a.path, namespace: 'stand-in' }));
            b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (a) => ({ contents: stand[a.path] }));
            b.onResolve({ filter: /baked\.gen\.json$/ }, () => ({ path: 'baked', namespace: 'given' }));
            b.onLoad({ filter: /.*/, namespace: 'given' }, () => ({ contents: baked, loader: 'json' }));
          },
        },
      ],
    });
    writeFileSync(
      join(dir, 'run.mjs'),
      `import { writeFileSync } from 'node:fs';
      import { Room, solids } from './door.mjs';
      // (two cities in one Worker share its walls)
      await new Room({}, {}).ready();
      await new Room({}, {}).ready();
      const s = await solids();
      writeFileSync(${JSON.stringify(join(dir, 'out.json'))}, JSON.stringify({ solids: s.SHOT_SOLIDS, hits: ${JSON.stringify(RAYS)}.map((r) => s.rayBoxes(...r)) }));
      process.exit(0);`
    );
    const r = spawnSync(process.execPath, [join(dir, 'run.mjs')], { encoding: 'utf8' });
    assert.equal(r.status, 0, `a city doesn't open:\n${r.stderr}`);
    return JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("a city's walls and ground on the game server are the site's, once each however many cities are open", async () => {
  const out = await opened();
  // (what the site's boot does to them for every visitor, and for everyone on foot, read from its own code: bootwalls.ts)
  const steps = await bootSteps({ ...kartswitch, ...kartvenue2, ...kartside2, ...brawlsite });
  assert.ok(steps.length >= 4);
  for (const { step, args } of steps) (({ addSolids, flattenRolls }) as Record<string, (...a: any[]) => void>)[step](...args);
  const hits = RAYS.map((r) => rayBoxes(...r));
  const through = hits.filter((t, i) => out.hits[i] > t + 1e-6).length;
  assert.equal(through, 0, `${through} of ${RAYS.length} shots go through something on the server that stops them on the site`);
  assert.equal(out.solids.length, SHOT_SOLIDS.length, 'as many walls as the site has');
  assert.deepEqual(out.hits, hits);
  assert.ok(new Set(hits).size > 1000);
  assert.deepEqual(out.solids, JSON.parse(JSON.stringify(SHOT_SOLIDS)));
});

test("the reading of the boot's steps misses no way of adding walls: a plain call is a step, anything else stops it", () => {
  const laid = new Set(['src/scripts/city3d/solids.ts', 'src/scripts/city3d/rolls.ts']);
  const file = 'src/scripts/city3d/index.ts';
  const top = "import { addSolids } from './solids';\nimport { flattenRolls as level } from './rolls';\nimport * as solids from './solids';\n";
  const names = (body: string) => stepsIn(file, laid, top + body).map((c) => c.name);
  assert.deepEqual(names('level([LAND]);\naddSolids(venue.WALLS);\nvoid addSolids(side.WALLS);\nsolids.addSolids(MORE);'), ['flattenRolls', 'addSolids', 'addSolids', 'addSolids']);
  // (walk.ts's: a statement in what runs once a chunk is in)
  assert.deepEqual(names("import('./brawl').then((m) => {\n  addSolids(m.WALLS);\n});"), ['addSolids']);
  for (const loose of [
    "void import('./kartvenue2').then((m) => addSolids(m.FENCE2_BOXES));",
    '[x].forEach((b) => addSolids(b));',
    '[x].forEach(addSolids);',
    'const add = addSolids; add(x);',
    "(await import('./solids')).addSolids(x);",
    'const g = () => addSolids(x); g();',
    '[x].forEach(level);',
    'const { addSolids: add } = solids; add(x);',
    "solids['addSolids'](x);",
    "export { addSolids } from './solids';",
  ]) {
    const line = /index\.ts:5\b/;
    // (in any boot file, not only those whose steps the server takes)
    for (const read of [stepsIn, changesIn]) assert.throws(() => read(file, laid, `${top}\n${loose}`), line, loose);
  }
  for (const maybe of ["if (tier !== 'low') addSolids(x);", "if (low) {\n} else {\n  addSolids(x);\n}", "tier !== 'low' && addSolids(x);", 'low ? null : addSolids(x);', 'if (low) void go(() => { addSolids(x); });'])
    assert.throws(() => names(maybe), /index\.ts:\d+.*only sometimes/, maybe);
});

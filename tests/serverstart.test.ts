/* The game server's start (server/src/door.ts): Cloudflare gives it a second, so none of the city's walls, ground or baked data in it */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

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

/* The game server's walls (net/walls.ts, packed by wallsfrom.ts): what the city's own say, and out of its start */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { build } from 'esbuild';
import { EXT } from '../src/scripts/city3d/layout';
import { TERRAIN_RECT } from '../src/scripts/city3d/hills';
import { rollsAt } from '../src/scripts/city3d/rolls';
import { rayBoxes } from '../src/scripts/city3d/solids';
import { SOUTH_GROUND_RECT } from '../src/scripts/city3d/southground';
import { GOLF_RECT } from '../src/scripts/city3d/golflift';
import { heightAt } from '../src/scripts/city3d/terrain';
import { DUMMIES } from '../src/scripts/city3d/weapons';
import { cityWalls } from '../src/scripts/city3d/wallsfrom';
import { openWalls } from '../src/scripts/net/walls';

const ray = openWalls(JSON.stringify(cityWalls()));
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const between = (a: number, b: number) => a + (b - a) * rnd();
const aim = (pitch: number) => {
  const yaw = between(0, Math.PI * 2);
  return { x: Math.cos(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.sin(yaw) * Math.cos(pitch) };
};

test('a shot anywhere on the flat goes exactly as far as in the city', () => {
  let met = 0;
  let asked = 0;
  while (asked < 4000) {
    const from = { x: between(EXT[0], EXT[1]), y: between(0.6, 5), z: between(EXT[0], EXT[1]) };
    const dir = aim(between(-0.1, 0.15));
    // (clear of the hills', the south's and the golf course's land, below)
    if ([TERRAIN_RECT, SOUTH_GROUND_RECT, GOLF_RECT].some((r) => from.x > r[0] - 60 && from.x < r[2] + 60 && from.z > r[1] - 60 && from.z < r[3] + 60)) continue;
    asked++;
    const [was, is] = [rayBoxes(from, dir, 60), ray(from, dir, 60)];
    if (was < 60) met++;
    assert.ok(Math.abs(was - is) < 0.02 || (rollsAt(from.x, from.z) !== 0 && Math.abs(was - is) < 1.1), `${JSON.stringify([from, dir])}: ${was} in the city, ${is} on the server`);
  }
  assert.ok(met > 1000, `${met} of them met something`);
});

test('and round every dummy, where shots count', () => {
  let met = 0;
  for (const [dx, dz] of DUMMIES)
    for (let k = 0; k < 40; k++) {
      const from = { x: dx + between(-14, 14), y: 1.2, z: dz + between(-14, 14) };
      const dir = aim(between(-0.05, 0.05));
      const was = rayBoxes(from, dir, 40);
      if (was < 40) met++;
      assert.ok(Math.abs(was - ray(from, dir, 40)) < 0.02);
    }
  assert.ok(met > DUMMIES.length * 10, `${met} met something`);
});

test('on the hills and the rolling ground, as near as makes no odds', () => {
  for (const r of [TERRAIN_RECT, SOUTH_GROUND_RECT, GOLF_RECT]) {
    let far = 0;
    const n = 1500;
    for (let k = 0; k < n; k++) {
      const [x, z] = [between(r[0], r[2]), between(r[1], r[3])];
      const from = { x, y: heightAt(x, z) + 1.2, z };
      const dir = aim(between(-0.12, 0.12));
      if (Math.abs(rayBoxes(from, dir, 60) - ray(from, dir, 60)) > 1) far++;
    }
    assert.ok(far <= n * 0.02, `${far} of ${n} over ${r}`);
  }
});

test("the server's start never works the city out: none of its walls, ground or baked data in its code", async () => {
  const { metafile, outputFiles } = await build({
    entryPoints: ['server/src/index.ts'],
    bundle: true,
    format: 'esm',
    write: false,
    metafile: true,
    logLevel: 'error',
    external: ['cloudflare:workers'],
    // (the server's own packages may not be installed where the tests run)
    plugins: [
      { name: 'walls', setup: (b) => void b.onResolve({ filter: /walls\.txt$|^@noble\// }, (a) => ({ path: a.path, external: true })) },
    ],
  });
  const files = Object.keys(metafile.inputs);
  for (const f of ['solids', 'terrain', 'rolls', 'southground', 'golflift', 'golfbake', 'golfground', 'landuse', 'streetplan', 'wallsfrom', 'baked']) assert.ok(!files.some((p) => p.endsWith(`/city3d/${f}.ts`)), f);
  const city = files.filter((p) => p.includes('/city3d/'));
  assert.ok(city.length < 30, `${city.length} of the city's files: ${city.join(', ')}`);
  assert.ok(outputFiles[0].contents.length < 2_000_000);
  // (and the walls are opened by a room, never as the file loads)
  assert.match(readFileSync('server/src/room.ts', 'utf8'), /rayWorld: \(walls \?\?= openWalls\(WALLS\)\)/);
});

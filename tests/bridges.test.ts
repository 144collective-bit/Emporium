// Liberty Bridge's, Harbour Bridge's and the Armoury's drawing out of the boot (bridges.ts, landmarks.ts, landmarks-draw.ts): their places and their
// pools of light stay at the boot, the rest is a chunk fetched while the boot goes on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../src/scripts/city3d/liberty';
import * as H from '../src/scripts/city3d/harbour';
import { cuts } from '../src/scripts/city3d/river';

const read = (f: string) => readFileSync(new URL(`../src/scripts/city3d/${f}`, import.meta.url), 'utf8');

test('the drawing is only imported lazily, once the tiles are made, and places no pools of its own', () => {
  const index = read('index.ts');
  for (const f of ['landmarks-draw', 'libertybridge', 'harbour3d', 'armoury']) {
    assert.ok(!new RegExp(`from '\\./${f}'`).test(index), `no static import of ${f}`);
    assert.ok(!new RegExp(`from '\\./${f}'`).test(read('landmarks.ts')), `nor in landmarks.ts`);
  }
  assert.ok(!/landmarks-draw'|libertybridge'|harbour3d'|from '\.\/kit'/.test(read('bridges.ts')), 'the boot part draws nothing');
  const at = index.indexOf('const landmarksIn = landmarksDraw');
  assert.ok(at > index.indexOf('works.attach(tiled)'), 'drawn once the tiles are made');
  assert.ok(index.indexOf("import('./landmarks-draw')") > 0 && index.indexOf("import('./landmarks-draw')") < index.indexOf('buildLandmarks(scene'), 'asked for with the art');
  // (their far forms are asked for once they're in, and only then: twice would nest one in the other)
  assert.ok(index.slice(at, at + 900).includes('FAR_LATER.add(sp.group)'));
  assert.ok(index.includes('spots.filter((sp) => !drawnLater.includes(sp))'));
  // (the Armoury's by the opening view: the reveal waits for it, with a limit)
  assert.ok(index.includes('Promise.race([landmarksIn.then(() => loadBuiltTextures(renderer)), new Promise('));
  for (const f of ['libertybridge.ts', 'harbour3d.ts', 'armoury.ts']) assert.ok(!/add(Pool|Lamp|Tree)\(/.test(read(f)), `${f} places no pool, lamp or tree`);
});

test('the lanterns stand on the bridges, evenly', () => {
  assert.deepEqual(cuts(0, 10, 4).map((v) => +v.toFixed(3)), [0, 3.333, 6.667, 10]);
  assert.deepEqual(cuts(3, 0, 2), [3, 1.5, 0]);
  for (const [a, b] of L.APPROACHES) for (const z of L.deckLanterns([a, b])) assert.ok(z > Math.min(a, b) && z < Math.max(a, b));
  for (const z of L.walkwayLamps()) assert.ok(z > L.FACES[0] && z < L.FACES[1]);
  for (const run of H.RUNS) for (const z of H.lanternsAt(run)) assert.ok(z > run[0] && z < run[1] && z > H.Z0 && z < H.Z1);
});

// What shots stop on, as the game server has it (net/shotworld.ts, from shotworlddata.ts): the city's own answer
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMS } from '../src/scripts/city3d/avenue';
import { WORLD_BOUNDS } from '../src/scripts/city3d/layout';
import { rollsAt } from '../src/scripts/city3d/rolls';
import { shotWorldData } from '../src/scripts/city3d/shotworlddata';
import { RACK, rayBoxes } from '../src/scripts/city3d/solids';
import { heightAt } from '../src/scripts/city3d/terrain';
import { createShotWorld, packGround } from '../src/scripts/net/shotworld';

// (through JSON, as it travels)
const world = createShotWorld(JSON.parse(JSON.stringify(shotWorldData())));
const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const ground = (x: number, z: number) => Math.max(heightAt(x, z), rollsAt(x, z));
const aim = (r: () => number) => {
  const a = r() * Math.PI * 2;
  const p = (r() - 0.5) * 0.6;
  return { x: Math.cos(a) * Math.cos(p), y: Math.sin(p), z: Math.sin(a) * Math.cos(p) };
};
/** The share of `n` shots from round about a place that go as far on the server as in the city, within `off` tiles */
function agree(n: number, r: () => number, spot: () => [number, number], range: number, off = 0.1) {
  let same = 0;
  for (let i = 0; i < n; i++) {
    const [x, z] = spot();
    const from = { x, y: ground(x, z) + 1.4, z };
    const dir = aim(r);
    if (Math.abs(world.ray(from, dir, range) - rayBoxes(from, dir, range)) < off) same++;
  }
  return same / n;
}

test('round the Armoury and the dummies, every shot goes exactly as far as in the city', () => {
  const r = rng(7);
  assert.equal(agree(4000, r, () => [RACK.x + (r() - 0.5) * 60, RACK.z + (r() - 0.5) * 60], 60), 1);
});

test('across the whole world, hills and all, nearly every shot does, within a step of its march', () => {
  const r = rng(11);
  const [x0, z0, x1, z1] = WORLD_BOUNDS;
  const k = agree(6000, r, () => [x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)], 60, 0.6);
  assert.ok(k > 0.95, `${k}`);
});

test('the ground is the city’s, within a few centimetres', () => {
  const r = rng(3);
  const [x0, z0, x1, z1] = WORLD_BOUNDS;
  const off: number[] = [];
  for (let i = 0; i < 20000; i++) {
    const [x, z] = [x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)];
    off.push(Math.abs(world.groundAt(x, z) - ground(x, z)));
  }
  off.sort((a, b) => a - b);
  assert.ok(off[Math.floor(off.length * 0.99)] < 0.08, `${off[Math.floor(off.length * 0.99)]}`);
  assert.ok(off.at(-1)! < 0.5, `${off.at(-1)}`);
});

test('the counters are the gun stores’', () => {
  const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) < 0.01;
  assert.ok(near(world.counters[0], RACK) && near(world.counters[1], ARMS.counter));
});

test('the ground packs and unpacks, and a short file is refused', () => {
  const g = packGround(0, 1, 4, (x, z) => (x > 0 && z === 2 ? x : 0));
  const w = createShotWorld({ boxes: [], ground: g, counters: [] });
  assert.equal(w.groundAt(1, 2), 1);
  assert.equal(w.groundAt(1.5, 2), 1.5);
  assert.equal(w.groundAt(0, 0), 0);
  assert.throws(() => createShotWorld({ boxes: [], ground: { ...g, h: g.h.slice(1) }, counters: [] }));
});

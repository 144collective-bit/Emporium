// The street's cars made from a model (carstreet.ts, docs/car-models-plan.md Phase 2): the light Hyper Comet fits the
// code-built one's numbers, has a driver only in the traffic, its lamps on its bodywork, and stays light.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { MODELS } from '../src/scripts/city3d/carmesh';
import { FIGURE } from '../src/scripts/city3d/carparts';
import { CAR_SCALE, carGeometry } from '../src/scripts/city3d/cars';
import { DRAWN } from '../src/scripts/city3d/carspec';
import { LAMPS, dress, streetShape } from '../src/scripts/city3d/carstreet';
import { readGlb } from '../src/scripts/city3d/glb';

const FILE = 'src/assets/models/hyper-comet-street.glb';
const file = readFileSync(FILE);
const s = DRAWN.super;
const shape = streetShape(await readGlb(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer), MODELS.super!, s);
const box = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute);
const has = (g: THREE.BufferGeometry, hex: string) => {
  const c = new THREE.Color(hex);
  const a = g.attributes.color;
  return Array.from({ length: a.count }, (_, i) => Math.abs(a.getX(i) - c.r) + Math.abs(a.getY(i) - c.g) + Math.abs(a.getZ(i) - c.b) < 0.01).some(Boolean);
};

test('the street\'s Hyper Comet is its own size, even about its middle, its wheels on the road', () => {
  const b = box(shape.paint).union(box(shape.detail(true)));
  assert.ok(Math.abs(b.max.x - b.min.x - s.L) < 0.08, `length ${b.max.x - b.min.x}`);
  // (its door mirrors stand out past its numbers, as every model's do)
  assert.ok(Math.abs(b.max.z + b.min.z) < 2e-3 && b.max.z - b.min.z < s.W + 0.1, 'width');
  assert.ok(Math.abs(b.min.y) < 0.006 && b.max.y < 0.8, `on the road (${b.min.y})`);
});

test('there\'s a driver in the traffic\'s and nobody in a parked one', () => {
  assert.ok(has(shape.detail(true), FIGURE));
  assert.ok(!has(shape.detail(false), FIGURE));
});

test('it stays light: its triangles and its file', () => {
  const n = (shape.paint.attributes.position.count + shape.detail(true).attributes.position.count) / 3;
  assert.ok(n > 6000 && n < 9500, `${n} triangles`);
  assert.ok(statSync(FILE).size < 60 * 1024);
});

test('its lamps are on its bodywork', () => {
  const pts = [shape.paint, shape.detail(false)].map((g) => g.attributes.position);
  for (const [name, [x, y, z]] of Object.entries(LAMPS.super!)) {
    let best = 9;
    for (const p of pts) for (let i = 0; i < p.count; i++) best = Math.min(best, Math.hypot(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z));
    assert.ok(best < 0.08, `${name}: ${best.toFixed(3)} from the body`);
  }
});

test('it goes onto the fleet\'s model in place, at its size in the world, and leaves yours alone', () => {
  const g = carGeometry('super', { crew: true });
  const { paint, detail } = g;
  const was = Object.keys(detail.attributes).sort();
  const w = box(paint).max.x;
  dress('super:true:true:false', g, shape);
  assert.ok(g.paint === paint && g.detail === detail, 'the same geometries, new shapes');
  assert.deepEqual(Object.keys(detail.attributes).sort(), was, 'the same attributes, so the same shader');
  assert.ok(Math.abs(box(paint).max.x - w) < 0.08, 'its size');
  assert.ok(Math.abs(g.head[0][0] - LAMPS.super!.head[0] * CAR_SCALE) < 1e-6 && g.head[1][2] === -g.head[0][2] && g.turn.length === 4);
  const mine = carGeometry('super', { wheels: false, own: true });
  const n = mine.paint.attributes.position.count;
  dress('super:false:false:true', mine, shape);
  assert.equal(mine.paint.attributes.position.count, n);
});

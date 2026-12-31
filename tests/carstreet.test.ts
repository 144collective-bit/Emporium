// The street's cars made from a model (carstreet.ts, docs/car-models-plan.md Phase 2): the light Hyper Comet fits the
// code-built one's numbers, has a driver only in the traffic, its lamps on its bodywork, and stays light.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { MODELS } from '../src/scripts/city3d/carmesh';
import { FIGURE } from '../src/scripts/city3d/carparts';
import { CAR_SCALE, carGeometry, initFarCars, sized } from '../src/scripts/city3d/cars';
import { DRAWN } from '../src/scripts/city3d/carspec';
import { LAMPS, LAMPS_ON, dress, farShape, refar, streetShape } from '../src/scripts/city3d/carstreet';
import { readGlb } from '../src/scripts/city3d/glb';
import { nightU } from '../src/scripts/city3d/kit';

const FILE = 'src/assets/models/hyper-comet-street.glb';
const file = readFileSync(FILE);
const s = DRAWN.super;
const glb = await readGlb(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
const shape = streetShape(glb, MODELS.super!, s);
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
  const { slash, ...spots } = LAMPS.super!;
  for (const [name, [x, y, z]] of Object.entries({ ...spots, from: slash.from, to: slash.to })) {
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
  // (its headlamps' glow only once it's darker: by day the model's own lens is what you see)
  nightU.value = 0;
  assert.equal(g.head.length, 0, 'no glow by day');
  assert.equal(g.tail.length, 2, 'its brake lamps all day');
  nightU.value = LAMPS_ON + 0.01;
  assert.equal(g.head.length, 2, 'on at dusk');
  // (its lit lens is laid along the slash: slim, its ends on it, right way out on both sides)
  for (const [n, side] of [[0, 1], [1, -1]] as const) {
    const lens = g.head[n][4]!;
    assert.ok(lens.determinant() > 0);
    const { from, to } = LAMPS.super!.slash;
    for (const [z, p] of [[-0.085, from], [0.085, to]] as const)
      assert.ok(new THREE.Vector3(0, 0, z).applyMatrix4(lens).distanceTo(new THREE.Vector3(p[0], p[1], p[2] * side).multiplyScalar(CAR_SCALE)) < 1e-6);
    const e = lens.elements;
    assert.ok(Math.hypot(e[4], e[5], e[6]) * 0.08 < 0.05 * CAR_SCALE, 'slim');
  }
  assert.ok(Math.abs(g.head[0][0] - LAMPS.super!.head[0] * CAR_SCALE) < 1e-6 && g.head[1][2] === -g.head[0][2] && g.turn.length === 4);
  // (one built after the file's in is brought to its size by cars.ts, once)
  const late = carGeometry('super');
  const fresh = { ...late, paint: late.paint.clone(), detail: late.detail.clone(), head: [...late.head], tail: [...late.tail], turn: [...late.turn], sized: undefined };
  dress('super:true:false:false', fresh, shape);
  sized(fresh);
  assert.ok(Math.abs(fresh.head[0][0] - LAMPS.super!.head[0] * CAR_SCALE) < 1e-6);
  nightU.value = 0;
  const mine = carGeometry('super', { wheels: false, own: true });
  const n = mine.paint.attributes.position.count;
  dress('super:false:false:true', mine, shape);
  assert.equal(mine.paint.attributes.position.count, n);
});

test('its far form is its size, on the road and lighter still', () => {
  const far = farShape(glb);
  const b = box(far.paint).union(box(far.trim));
  assert.ok(Math.abs(b.max.x - b.min.x - s.L * CAR_SCALE) < 0.12, `length ${b.max.x - b.min.x}`);
  assert.ok(Math.abs(b.min.y) < 0.006, `on the road (${b.min.y})`);
  const n = (far.paint.attributes.position.count + far.trim.attributes.position.count) / 3;
  assert.ok(n > 800 && n < 2000, `${n} triangles`);
});

test('the far cars take it: those there and those added later, each with its unpainted twin beside it, the others as they were', () => {
  const scene = new THREE.Scene();
  const fleet = initFarCars(scene, 4);
  const bm = scene.getObjectByName('far-cars') as THREE.BatchedMesh;
  const at = (x: number) => new THREE.Matrix4().setPosition(x, 0, 0);
  const early = fleet.add('super', '#ff0000', at(5));
  const other = fleet.add('sedan', '#00ff00', at(9));
  fleet.show(early, true);
  const was = bm.getGeometryIdAt(other);
  refar(bm, 'super', farShape(glb));
  // (past the room it was made with)
  const later = [1, 2, 3].map((x) => fleet.add('super', '#0000ff', at(x)));
  assert.equal(bm.getGeometryIdAt(other), was);
  assert.equal(bm.instanceCount, 5 + 4, 'a twin each');
  const paint = bm.getGeometryIdAt(early);
  const M = new THREE.Matrix4();
  const c = new THREE.Color();
  const twins = () => Array.from({ length: bm.instanceCount }, (_, i) => i).filter((i) => ![paint, was].includes(bm.getGeometryIdAt(i)));
  const xOf = (i: number) => bm.getMatrixAt(i, M).elements[12];
  assert.deepEqual(twins().map(xOf).sort(), [1, 2, 3, 5]);
  for (const i of twins()) assert.equal((bm.getColorAt(i, c) as THREE.Color).getHexString(), 'ffffff');
  assert.equal((bm.getColorAt(early, c) as THREE.Color).getHexString(), 'ff0000');
  fleet.place(later[0], at(7));
  fleet.show(later[0], true);
  fleet.show(early, false);
  for (const i of twins()) assert.equal(bm.getVisibleAt(i), xOf(i) === 7, `the twin at ${xOf(i)}`);
  // (what stands at an instance's place is still the car asked for)
  for (const i of later) assert.equal(bm.getGeometryIdAt(i), paint);
});

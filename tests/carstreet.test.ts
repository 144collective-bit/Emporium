// The street's cars made from a model (carstreet.ts, docs/car-models-plan.md Phases 2 and 3b): the light Hyper Comet and
// Street GT each fit the code-built one's numbers, have a driver only in the traffic, their lamps on their bodywork, and stay light.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { MODELS } from '../src/scripts/city3d/carmesh';
import { FIGURE } from '../src/scripts/city3d/carparts';
import { CAR_SCALE, carGeometry, createCar, initFarCars, sized } from '../src/scripts/city3d/cars';
import { DRAWN } from '../src/scripts/city3d/carspec';
import { CREAM, LAMPS, LAMPS_ON, dress, farShape, refar, streetShape, wearStreet } from '../src/scripts/city3d/carstreet';
import { readGlb } from '../src/scripts/city3d/glb';
import { nightU } from '../src/scripts/city3d/kit';

const STREET = { super: ['Hyper Comet', 'hyper-comet'], coupe: ['Street GT', 'street-gt'], offroad: ['Mud Buster', 'mud-buster'] } as const;
for (const id of ['super', 'coupe', 'offroad'] as const) {
  const [NAME, NAMED] = STREET[id];
  const FILE = `src/assets/models/${NAMED}-street.glb`;
  const file = readFileSync(FILE);
  const s = DRAWN[id];
  const glb = await readGlb(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
  const shape = streetShape(glb, MODELS[id]!, s);
  const box = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute);
  const has = (g: THREE.BufferGeometry, hex: string) => {
    const c = new THREE.Color(hex);
    const a = g.attributes.color;
    return Array.from({ length: a.count }, (_, i) => Math.abs(a.getX(i) - c.r) + Math.abs(a.getY(i) - c.g) + Math.abs(a.getZ(i) - c.b) < 0.01).some(Boolean);
  };

  test(`the street's ${NAME} is its own size, even about its middle, its wheels on the road`, () => {
    const b = box(shape.paint).union(box(shape.detail(true)));
    assert.ok(Math.abs(b.max.x - b.min.x - s.L) < 0.08, `length ${b.max.x - b.min.x}`);
    // (its door mirrors stand out past its numbers, as every model's do)
    assert.ok(Math.abs(b.max.z + b.min.z) < 2e-3 && b.max.z - b.min.z < s.W + (id === 'offroad' ? 0.13 : 0.1), `width ${b.min.z} ${b.max.z}`);
    assert.ok(Math.abs(b.min.y) < 0.006 && b.max.y < (id === 'offroad' ? 1.6 : 0.8), `on the road (${b.min.y})`);
  });

  test(`${NAME}: there's a driver in the traffic's and nobody in a parked one`, () => {
    assert.ok(has(shape.detail(true), FIGURE));
    assert.ok(!has(shape.detail(false), FIGURE));
  });

  test(`${NAME}: it stays light: its triangles and its file`, () => {
    const n = (shape.paint.attributes.position.count + shape.detail(true).attributes.position.count) / 3;
    assert.ok(n > 6000 && n < 9500, `${n} triangles`);
    assert.ok(statSync(FILE).size < 60 * 1024);
  });

  test(`${NAME}: its lamps are on its bodywork`, () => {
    const pts = [shape.paint, shape.detail(false)].map((g) => g.attributes.position);
    const { slash, blade = slash, ...spots } = LAMPS[id]!;
    for (const [name, [x, y, z]] of Object.entries({ ...spots, from: slash.from, to: slash.to, in: blade.from, out: blade.to })) {
      let best = 9;
      for (const p of pts) for (let i = 0; i < p.count; i++) best = Math.min(best, Math.hypot(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z));
      assert.ok(best < 0.08, `${name}: ${best.toFixed(3)} from the body`);
    }
  });

  test(`${NAME}: it goes onto the fleet's model in place, at its size in the world, and leaves yours alone`, () => {
    const g = carGeometry(id, { crew: true });
    const { paint, detail } = g;
    const was = Object.keys(detail.attributes).sort();
    dress(`${id}:true:true:false`, g, shape);
    assert.ok(g.paint === paint && g.detail === detail, 'the same geometries, new shapes');
    assert.deepEqual(Object.keys(detail.attributes).sort(), was, 'the same attributes, so the same shader');
    // (its bumpers in with its paint: the Mud Buster's are black)
    const end = box(paint).union(box(detail)).max.x;
    assert.ok(Math.abs(end - (s.L / 2) * CAR_SCALE) < 0.08, `its size (${end})`);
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
      const { from, to } = LAMPS[id]!.slash;
      for (const [z, p] of [[-0.085, from], [0.085, to]] as const)
        assert.ok(new THREE.Vector3(0, 0, z).applyMatrix4(lens).distanceTo(new THREE.Vector3(p[0], p[1], p[2] * side).multiplyScalar(CAR_SCALE)) < 1e-6);
      const e = lens.elements;
      assert.ok(Math.hypot(e[4], e[5], e[6]) * 0.08 < 0.05 * CAR_SCALE, 'slim');
    }
    assert.ok(Math.abs(g.head[0][0] - LAMPS[id]!.head[0] * CAR_SCALE) < 1e-6 && g.head[1][2] === -g.head[0][2] && g.turn.length === 4);
    // (a tail lamp that's a blade is lit along itself, on both sides)
    const { blade } = LAMPS[id]!;
    assert.equal(!!g.tail[0][4], !!blade);
    if (blade) for (const k of [0, 1]) assert.ok(g.tail[k][4]!.determinant() > 0 && new THREE.Vector3(0, 0, 0.075).applyMatrix4(g.tail[k][4]!).distanceTo(new THREE.Vector3(blade.to[0], blade.to[1], blade.to[2] * (k ? -1 : 1)).multiplyScalar(CAR_SCALE)) < 1e-6);
    // (one built after the file's in is brought to its size by cars.ts, once)
    const late = carGeometry(id);
    const fresh = { ...late, paint: late.paint.clone(), detail: late.detail.clone(), head: [...late.head], tail: [...late.tail], turn: [...late.turn], sized: undefined };
    dress(`${id}:true:false:false`, fresh, shape);
    sized(fresh);
    assert.ok(Math.abs(fresh.head[0][0] - LAMPS[id]!.head[0] * CAR_SCALE) < 1e-6);
    nightU.value = 0;
    const mine = carGeometry(id, { wheels: false, own: true });
    const n = mine.paint.attributes.position.count;
    dress(`${id}:false:false:true`, mine, shape);
    assert.equal(mine.paint.attributes.position.count, n);
  });

  test(`${NAME}: another player's wears it on the meshes it's made of: its wheels apart, its stripes its owner's, its lamps on its own`, () => {
    const cars = [createCar(id, '#ffffff'), createCar(id, '#0000ff'), createCar(id, '#ffffff')];
    const meshes = (c: (typeof cars)[number]) => {
      let n = 0;
      c.group.traverse((o) => void ((o as THREE.Mesh).isMesh && n++));
      return n;
    };
    const was = meshes(cars[0]);
    nightU.value = 0;
    cars.forEach((c, i) => wearStreet(c, i < 2, shape));
    const [white, blue, parked] = cars;
    assert.equal(meshes(white), was, 'nothing more to draw');
    assert.ok(white.parts.body.geometry === blue.parts.body.geometry, 'one shape for every one of them');
    // (with its wheels it's the traffic's, triangle for triangle)
    const n = (g: THREE.BufferGeometry) => g.attributes.position.count;
    assert.equal(n(white.parts.trim.geometry) + 4 * n(shape.wheel), n(shape.detail(true)));
    for (const g of [white.parts.trim.geometry, shape.wheel]) assert.deepEqual(Object.keys(g.attributes).sort(), Object.keys(shape.paint.attributes).sort());
    for (const { pivot, front } of white.parts.wheels) assert.deepEqual([pivot.position.x, pivot.position.y, Math.abs(pivot.position.z)], [front ? MODELS[id]!.front : MODELS[id]!.rear, MODELS[id]!.r, MODELS[id]!.z]);
    // (the stripes: red on white, as its owner sees them, white on blue; the traffic's stay as they were)
    const count = (g: THREE.BufferGeometry, hex: string) => {
      const c = new THREE.Color(hex);
      const a = g.attributes.color;
      let k = 0;
      for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - c.r) + Math.abs(a.getY(i) - c.g) + Math.abs(a.getZ(i) - c.b) < 0.01) k++;
      return k;
    };
    const cream = CREAM[id];
    if (cream) {
      const stripes = count(shape.detail(true), cream);
      assert.ok(stripes > 300);
      assert.ok(count(white.parts.trim.geometry, '#e0243c') >= stripes && !count(white.parts.trim.geometry, cream));
      assert.equal(count(blue.parts.trim.geometry, cream), stripes);
    } else assert.ok(white.parts.trim.geometry === blue.parts.trim.geometry);
    // (its lamps: the brakes' where its own are, the headlamps' glow from dusk, all of them off once it's parked)
    white.group.updateMatrixWorld(true);
    for (const [list, at] of [[white.parts.heads, LAMPS[id]!.head], [white.parts.tails, LAMPS[id]!.tail]] as const) {
      const z = list.map((l) => new THREE.Vector3().setFromMatrixPosition(l.matrixWorld).z).sort((a, b) => a - b);
      assert.ok(Math.abs(z[0] + z[1]) < 1e-6 && z[1] > 0, 'one a side');
      for (const l of list) {
        const p = new THREE.Vector3().setFromMatrixPosition(l.matrixWorld).divideScalar(CAR_SCALE);
        assert.ok(Math.hypot(p.x - at[0], p.y - at[1], Math.abs(p.z) - at[2]) < 0.06, `${p.toArray()}`);
        assert.ok(l.matrixWorld.determinant() > 0);
      }
    }
    const on = (c: (typeof cars)[number]) => [...c.parts.heads, ...c.parts.tails].map((l) => l.visible);
    assert.deepEqual(on(white), [false, false, true, true]);
    nightU.value = LAMPS_ON + 0.01;
    for (const c of cars) c.lights(false, false, null);
    assert.deepEqual(on(white), [true, true, true, true]);
    assert.deepEqual(on(parked), [false, false, false, false]);
    nightU.value = 0;
    // (one taken away leaves the others their shapes)
    let gone = 0;
    for (const g of [shape.paint, shape.wheel, white.parts.trim.geometry]) g.addEventListener('dispose', () => gone++);
    white.dispose();
    assert.equal(gone, 0);
  });

  test(`${NAME}: its far form is its size, on the road and lighter still`, () => {
    const far = farShape(glb);
    const b = box(far.paint).union(box(far.trim));
    assert.ok(Math.abs(b.max.x - b.min.x - s.L * CAR_SCALE) < 0.12, `length ${b.max.x - b.min.x}`);
    assert.ok(Math.abs(b.min.y) < 0.006, `on the road (${b.min.y})`);
    const n = (far.paint.attributes.position.count + far.trim.attributes.position.count) / 3;
    assert.ok(n > 800 && n < 2000, `${n} triangles`);
  });

  test(`${NAME}: the far cars take it: those there and those added later, each with its unpainted twin beside it, the others as they were`, () => {
    const scene = new THREE.Scene();
    const fleet = initFarCars(scene, 4);
    const bm = scene.getObjectByName('far-cars') as THREE.BatchedMesh;
    const at = (x: number) => new THREE.Matrix4().setPosition(x, 0, 0);
    const early = fleet.add(id, '#ff0000', at(5));
    const other = fleet.add('sedan', '#00ff00', at(9));
    fleet.show(early, true);
    const was = bm.getGeometryIdAt(other);
    refar(bm, id, farShape(glb));
    // (past the room it was made with)
    const later = [1, 2, 3].map((x) => fleet.add(id, '#0000ff', at(x)));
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
}

test('every model can take their far forms in the far cars\' one mesh', async () => {
  const scene = new THREE.Scene();
  const fleet = initFarCars(scene, 8);
  const bm = scene.getObjectByName('far-cars') as THREE.BatchedMesh;
  for (const [id, [, file]] of Object.entries(STREET) as ['super' | 'coupe' | 'offroad', readonly [string, string]][]) {
    fleet.add(id, '#ff0000', new THREE.Matrix4());
    const f = readFileSync(`src/assets/models/${file}-street.glb`);
    refar(bm, id, farShape(await readGlb(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)));
  }
  fleet.add('super', '#ff0000');
  fleet.add('coupe', '#ff0000');
  fleet.add('offroad', '#ff0000');
  assert.equal(bm.instanceCount, 12, 'a car and a twin, two of each');
  assert.equal(new Set(Array.from({ length: 12 }, (_, i) => bm.getGeometryIdAt(i))).size, 6);
});

/*
 * The traffic's and the parked cars made from a model (docs/car-models-plan.md
 * Phase 2; the cars' fine-detail chunk, carfine.ts's): the same mesh as your
 * own (carmesh.ts) cut far lighter by `scripts/car-model.mjs` (the Street
 * GT's by `street-gt.mjs`, the Mud Buster's by `mud-buster.mjs`), each in its own small file, fetched once the
 * city's up.
 *
 * cars.ts builds every model in code and keeps it in `cache`; when the file's
 * in, `street()` puts its shapes into what's there, in place, so the fleets'
 * and the lots' two draws a model carry on as they are, and dresses each one
 * built after it too (a district loaded as you come near). Your own car's
 * isn't touched. `farShape()` and `refar()` do the same for the far cars' one
 * mesh (cars.ts `initFarCars()`), from the same file. If the file never
 * comes, the code-built car and the plain box stay.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import cometUrl from '../../assets/models/hyper-comet-street.glb?url';
import gtUrl from '../../assets/models/street-gt-street.glb?url';
import busterUrl from '../../assets/models/mud-buster-street.glb?url';
import { MODELS, part, type Model } from './carmesh';
import { CARS, CAR_SCALE, GLASS, cache, sized, type CarGeometry, type Spot } from './cars';
import { FIGURE, REST, STREAK } from './carparts';
import type { CarId, CarSpec } from './carspec';
import { readGlb, type Glb } from './glb';
import { nightU } from './kit';

const FILES: Partial<Record<CarId, string>> = { super: cometUrl, coupe: gtUrl, offroad: busterUrl };

/** A lamp that's a line: from its inner end to its outer, how tall it's lit and how deep the lit lens is */
interface Slash {
  from: V3;
  to: V3;
  tall: number;
  deep: number;
}
type V3 = [x: number, y: number, z: number];
/** The traffic's lit lens (life.ts's `head`), which is laid along it */
const LENS = [0.03, 0.08, 0.17] as const;
/** ... and its lit brake lamp (its `tail`) */
const BRAKE = [0.03, 0.07, 0.15] as const;

/** Where its lamps are (cars.ts `Spot`), the right's: the headlamp, the tail lamp, the indicators front and back;
 * `slash` what the headlamp's lens is laid along, `blade` the brake lamp's where it isn't upright */
export const LAMPS: Partial<Record<CarId, { head: Spot; tail: Spot; front: Spot; rear: Spot; slash: Slash; blade?: Slash }>> = {
  super: { head: [1.106, 0.318, 0.366, -0.67], tail: [-1.198, 0.39, 0.34, 0.36], front: [1.133, 0.25, 0.392, -0.67], rear: [-1.16, 0.355, 0.425, 0.6], slash: { from: [1.212, 0.293, 0.287], to: [1.048, 0.341, 0.458], tall: 0.015, deep: 0.018 } },
  coupe: {
    head: [1.133, 0.348, 0.35, -0.25],
    tail: [-1.235, 0.4535, 0.25],
    front: [1.2, 0.208, 0.315],
    rear: [-1.235, 0.4035, 0.33],
    // (its twin lamps, and the upper of its two blades)
    slash: { from: [1.151, 0.345, 0.277], to: [1.112, 0.35, 0.422], tall: 0.04, deep: 0.012 },
    blade: { from: [-1.235, 0.4535, 0.105], to: [-1.235, 0.4535, 0.394], tall: 0.028, deep: 0.008 },
  },
  offroad: {
    head: [1.205, 0.692, 0.302],
    tail: [-1.31, 0.844, 0.377],
    front: [1.145, 0.692, 0.43, -0.8],
    rear: [-1.31, 0.844, 0.274],
    slash: { from: [1.204, 0.692, 0.258], to: [1.204, 0.692, 0.346], tall: 0.045, deep: 0.014 },
    blade: { from: [-1.312, 0.844, 0.31], to: [-1.312, 0.844, 0.444], tall: 0.04, deep: 0.008 },
  },
};

export interface StreetShape {
  paint: THREE.BufferGeometry;
  /** Everything else, with a driver behind the glass or nobody */
  detail(crew: boolean): THREE.BufferGeometry;
}
/** The far form in two: what's painted, and what isn't (its glass, trim, lamps and wheels) */
export interface FarShape {
  paint: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
}

/** The glass's marks (car-model.mjs): the glass, the driver, a headrest, a highlight */
const [, DRIVER, HEADREST, SHINE] = [0, 1, 2, 3];

/** A street file read into the two shapes a fleet draws, in the drawing's numbers */
export function streetShape({ parts }: Glb, model: Pick<Model, 'front' | 'rear' | 'z' | 'r' | 'rim'>, s: CarSpec): StreetShape {
  const get = (name: string) => {
    const p = parts.find((q) => q.name === name);
    if (!p) throw new Error(`no ${name}`);
    return p;
  };
  const side = (name: string, z: 1 | -1, paint = false) => part(get(name).geo, get(name).matrix, z, paint, model.rim ?? s.rim);
  const cols = [GLASS, FIGURE, REST, STREAK].map((h) => new THREE.Color(h));
  const glass = (name: string, z: 1 | -1, crew: boolean) => {
    const g = part(get(name).geo, get(name).matrix, z, true);
    const c = g.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < c.count; i++) {
      const mark = Math.round(c.getX(i) * 255);
      // (the windscreen's two halves differ: he sits on the left, the highlight's on the right)
      const front = name === 'glass-screen';
      const on = mark === SHINE ? z > 0 : mark === HEADREST ? crew && (!front || z > 0) : mark === DRIVER ? crew && (!front || z < 0) : false;
      cols[on ? mark : 0].toArray(c.array, i * 3);
    }
    return g;
  };
  const wheels = () =>
    [model.front, model.rear].flatMap((x) =>
      ([1, -1] as const).map((z) => {
        const g = side('wheel', 1);
        if (z < 0) g.rotateY(Math.PI);
        return g.translate(x, model.r, z * model.z);
      }),
    );
  const both = (f: (z: 1 | -1) => THREE.BufferGeometry[]) => [1, -1].flatMap((z) => f(z as 1 | -1));
  // (the city's cars carry a picture's place on every point, unused: theirs has to match to share a shader's inputs)
  const done = (list: THREE.BufferGeometry[]) => {
    const g = mergeGeometries(list)!;
    return g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  };
  const made = new Map<boolean, THREE.BufferGeometry>();
  return {
    paint: done(both((z) => [side('paint', z, true)])),
    detail(crew) {
      let g = made.get(crew);
      if (!g) made.set(crew, (g = done([...both((z) => [...['trim', 'panels', 'tail'].filter((k) => k !== 'panels' || parts.some((q) => q.name === k)).map((k) => side(k, z)), ...['glass-screen', 'glass-deck', 'glass-side'].map((k) => glass(k, z, crew))]), ...(parts.some((q) => q.name === 'extras') ? [side('extras', 1)] : []), ...wheels()])));
      return g;
    },
  };
}

/** How far into the night its headlamps' glow comes on: from here it's brighter than the lamp's own lens */
export const LAMPS_ON = 0.2;

/** The lit lens laid along a slash, on the right (`side` 1) or the left, at its size in the world: slim, upright at its ends */
export function alongSlash({ from, to, tall, deep }: Slash, side: 1 | -1, lens: readonly [number, number, number] = LENS) {
  const at = (p: V3) => new THREE.Vector3(p[0], p[1], p[2] * side).multiplyScalar(CAR_SCALE);
  const [a, b] = [at(from), at(to)];
  const along = b.clone().sub(a);
  const up = new THREE.Vector3(0, 1, 0);
  // (right-handed on both sides: a mirrored box would show its inside)
  const out = new THREE.Vector3().crossVectors(up, along).normalize();
  return new THREE.Matrix4()
    .makeBasis(out.multiplyScalar((deep * CAR_SCALE) / lens[0]), up.multiplyScalar((tall * CAR_SCALE) / lens[1]), along.multiplyScalar(1 / lens[2]))
    .setPosition(a.add(b).multiplyScalar(0.5));
}

/** Put a street shape on a model cars.ts built (`key`: its own, `id:wheels:crew:own`), at the size that one's at */
export function dress(key: string, g: CarGeometry, shape: StreetShape) {
  const [id, wheels, crew, own] = key.split(':');
  const lamps = LAMPS[id as CarId];
  if (own === 'true' || wheels !== 'true' || !lamps) return;
  const was = g.sized;
  g.paint.dispose();
  g.detail.dispose();
  g.paint.copy(shape.paint);
  g.detail.copy(shape.detail(crew === 'true'));
  const mirror = ([x, y, z, yaw = 0]: Spot): Spot => [x, y, -z, -yaw];
  const pair = (p: Spot): Spot[] => [[...p], mirror(p)];
  // The headlamps' glow (life.ts lays a box over each) is off by day, when it's a dull strip across the model's own
  // slash: no spots then, so none's drawn. (Till it's at its size it has them, for `sized()` to bring with it)
  const head = pair(lamps.head);
  head.forEach((p, k) => (p[4] = alongSlash(lamps.slash, k ? -1 : 1)));
  Object.defineProperty(g, 'head', { configurable: true, enumerable: true, get: () => (!g.sized || nightU.value > LAMPS_ON ? head : []) });
  const tail = pair(lamps.tail);
  if (lamps.blade) for (const [k, p] of tail.entries()) p[4] = alongSlash(lamps.blade, k ? -1 : 1, BRAKE);
  g.tail.splice(0, 2, ...tail);
  g.turn.splice(0, 4, ...pair(lamps.front), ...pair(lamps.rear));
  g.sized = false;
  if (was) sized(g);
}

/** A street file's far form, at its size in the world */
export function farShape({ parts }: Glb): FarShape {
  const both = (name: string, paint: boolean) => {
    const p = parts.find((q) => q.name === name);
    if (!p) throw new Error(`no ${name}`);
    return mergeGeometries([part(p.geo, p.matrix, 1, paint), part(p.geo, p.matrix, -1, paint)])!.scale(CAR_SCALE, CAR_SCALE, CAR_SCALE);
  };
  return { paint: both('far-paint', true), trim: both('far-trim', false) };
}

/**
 * Give a model its far form in the far cars' mesh (still one draw call): its cars take the new painted shape, and each
 * gets a twin beside it in the mesh for what isn't painted (a car's paint colours the whole of its instance), which
 * goes where it goes. The ones added from now on too.
 */
export function refar(bm: THREE.BatchedMesh, id: CarId, shape: FarShape) {
  // (cars.ts adds the models' boxes in this order)
  const box = Object.keys(CARS).indexOf(id);
  const { count } = bm.geometry.attributes.position;
  bm.setGeometrySize(count + shape.paint.attributes.position.count + shape.trim.attributes.position.count, 0);
  const paint = bm.addGeometry(shape.paint);
  const trim = bm.addGeometry(shape.trim);
  const add = bm.addInstance.bind(bm);
  const place = bm.setMatrixAt.bind(bm);
  const show = bm.setVisibleAt.bind(bm);
  const twins = new Map<number, number>();
  const white = new THREE.Color('#ffffff');
  const twin = (i: number) => {
    if (bm.instanceCount >= bm.maxInstanceCount) bm.setInstanceCount(bm.maxInstanceCount + 64);
    const t = add(trim);
    bm.setColorAt(t, white);
    twins.set(i, t);
    return t;
  };
  const M = new THREE.Matrix4();
  for (let i = 0, n = bm.instanceCount; i < n; i++) {
    if (bm.getGeometryIdAt(i) !== box) continue;
    bm.setGeometryIdAt(i, paint);
    const t = twin(i);
    place(t, bm.getMatrixAt(i, M));
    show(t, bm.getVisibleAt(i));
  }
  bm.addInstance = (g) => {
    const i = add(g === box ? paint : g);
    if (g === box) twin(i);
    return i;
  };
  bm.setMatrixAt = (i, m) => {
    const t = twins.get(i);
    if (t !== undefined) place(t, m);
    return place(i, m);
  };
  bm.setVisibleAt = (i, on) => {
    const t = twins.get(i);
    if (t !== undefined) show(t, on);
    return show(i, on);
  };
}

/** Fetch the street's shapes and put them on (carfine.ts, once its own detail's on); `done` when the city's have changed */
export function street(scene: THREE.Object3D, done: () => void) {
  for (const [id, url] of Object.entries(FILES) as [CarId, string][])
    void fetch(url)
      .then(async (r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        const mine = (key: string) => key.startsWith(`${id}:`);
        let shape: StreetShape | undefined;
        const glb = await readGlb(await r.arrayBuffer());
        const put = (key: string, g: CarGeometry) => dress(key, g, (shape ??= streetShape(glb, MODELS[id]!, g.spec)));
        for (const [key, g] of cache) if (mine(key)) put(key, g);
        // The ones built from now on, as cars.ts keeps them
        const keep = cache.set.bind(cache);
        cache.set = (key, g) => {
          if (mine(key)) put(key, g);
          return keep(key, g);
        };
        const far = scene.getObjectByName('far-cars') as THREE.BatchedMesh | undefined;
        if (far) refar(far, id, farShape(glb));
        done();
      })
      .catch(() => {});
}

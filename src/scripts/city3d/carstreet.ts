/*
 * The traffic's and the parked cars made from a model (docs/car-models-plan.md
 * Phase 2; the cars' fine-detail chunk, carfine.ts's): the same mesh as your
 * own (carmesh.ts) cut far lighter by `scripts/car-model.mjs`, in its own
 * small file, fetched once the city's up.
 *
 * cars.ts builds every model in code and keeps it in `cache`; when the file's
 * in, `street()` puts its shapes into what's there, in place, so the fleets'
 * and the lots' two draws a model carry on as they are, and dresses each one
 * built after it too (a district loaded as you come near). Your own car's
 * isn't touched, nor the plain far form. If the file never comes, the
 * code-built car stays.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import cometUrl from '../../assets/models/hyper-comet-street.glb?url';
import { MODELS, part, type Model } from './carmesh';
import { GLASS, cache, sized, type CarGeometry, type Spot } from './cars';
import { FIGURE, REST, STREAK } from './carparts';
import type { CarId, CarSpec } from './carspec';
import { readGlb, type Glb } from './glb';

const FILES: Partial<Record<CarId, string>> = { super: cometUrl };

/** Where its lamps are (cars.ts `Spot`), the right's: the headlamp, the tail lamp, the indicators front and back */
export const LAMPS: Partial<Record<CarId, { head: Spot; tail: Spot; front: Spot; rear: Spot }>> = {
  super: { head: [1.106, 0.318, 0.366, -0.67], tail: [-1.198, 0.39, 0.34, 0.36], front: [1.133, 0.25, 0.392, -0.67], rear: [-1.16, 0.355, 0.425, 0.6] },
};

export interface StreetShape {
  paint: THREE.BufferGeometry;
  /** Everything else, with a driver behind the glass or nobody */
  detail(crew: boolean): THREE.BufferGeometry;
}

/** The glass's marks (car-model.mjs): the glass, the driver, a headrest, a highlight */
const [, DRIVER, HEADREST, SHINE] = [0, 1, 2, 3];

/** A street file read into the two shapes a fleet draws, in the drawing's numbers */
export function streetShape({ parts }: Glb, model: Pick<Model, 'front' | 'rear' | 'z' | 'r'>, s: CarSpec): StreetShape {
  const get = (name: string) => {
    const p = parts.find((q) => q.name === name);
    if (!p) throw new Error(`no ${name}`);
    return p;
  };
  const side = (name: string, z: 1 | -1, paint = false) => part(get(name).geo, get(name).matrix, z, paint, s.rim);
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
      if (!g) made.set(crew, (g = done([...both((z) => [...['trim', 'panels', 'tail'].map((k) => side(k, z)), ...['glass-screen', 'glass-deck', 'glass-side'].map((k) => glass(k, z, crew))]), ...wheels()])));
      return g;
    },
  };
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
  g.head.splice(0, 2, ...pair(lamps.head));
  g.tail.splice(0, 2, ...pair(lamps.tail));
  g.turn.splice(0, 4, ...pair(lamps.front), ...pair(lamps.rear));
  if (was) sized(g);
}

/** Fetch the street's shapes and put them on (carfine.ts, once its own detail's on); `done` when the city's have changed */
export function street(done: () => void) {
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
        done();
      })
      .catch(() => {});
}

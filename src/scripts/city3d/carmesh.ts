/*
 * The cars made from a model (docs/car-models-plan.md; the cars'
 * fine-detail chunk, carcabin.ts's, its file fetched when the first one is
 * fitted out): your own Hyper Comet's body from the owner's Meshy mesh,
 * cut up and brought down by `scripts/car-model.mjs`
 * (`src/assets/models/hyper-comet.glb`).
 *
 * The file has the car's right half in car space (carspec.ts's drawing
 * numbers), mirrored here: the body, the door, the wing, each in what's
 * painted (white, a shut line's darker shade on its points) and its trim;
 * the lining inside; the lamps; the glass over each opening; one wheel.
 *
 * carcabin.ts fits the car out as it does every other (its springs, doors,
 * seat, dash, livery, kit), then `wear()` puts these shapes on the same
 * meshes in place of the code-built ones, so the paint, the liveries, the
 * lamps' materials and everything that moves work as they did. Until the
 * file's in, or if it never comes, the code-built car is what you see.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import cometUrl from '../../assets/models/hyper-comet.glb?url';
import type { CarId, CarSpec } from './carspec';
import type { Interior } from './carinside';
import type { CarLook } from './mycar';
import { RIM_HEX } from './carlook';
import { paintAll } from './carparts';
import { readGlb } from './glb';

/** What each model's file says it is: where its wheels stand (x, y, z out from the middle) and their radius */
export interface Model {
  url: string;
  front: number;
  rear: number;
  z: number;
  r: number;
}
export const MODELS: Partial<Record<CarId, Model>> = { super: { url: cometUrl, front: 0.71, rear: -0.826, z: 0.475, r: 0.2185 } };

const LINING = '#2f2c3a';
const AMBER_OUT = 0.004;

/** A part as the game's cars are made: whole numbers unpacked, its colours as three reads them, on the side asked for */
export function part(geo: THREE.BufferGeometry, matrix: THREE.Matrix4, side: 1 | -1, paint: boolean, rim = '#ffffff') {
  const g = geo.toNonIndexed();
  const n = g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3).fill(1);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  const rimC = new THREE.Color(rim);
  const { position, normal, color } = g.attributes;
  for (let i = 0; i < n; i++) {
    // (the mirrored side's triangles are turned round, so they still face out)
    const to = side < 0 ? i - (i % 3) + ((3 - (i % 3)) % 3) : i;
    v.fromBufferAttribute(position, i).applyMatrix4(matrix);
    pos.set([v.x, v.y, v.z * side], to * 3);
    v.fromBufferAttribute(normal, i).normalize();
    nor.set([v.x, v.y, v.z * side], to * 3);
    if (!color) continue;
    if (paint) c.setRGB(color.getX(i), color.getY(i), color.getZ(i));
    else if (color.getW(i) < 0.5) c.copy(rimC);
    else c.setRGB(color.getX(i), color.getY(i), color.getZ(i), THREE.SRGBColorSpace);
    c.toArray(col, to * 3);
  }
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

type Side = 1 | -1;
export interface Shape {
  model: Model;
  /** The body with its own wing, or without it when the garage put another (or none) on */
  body(wing: boolean): { paint: THREE.BufferGeometry; detail: THREE.BufferGeometry };
  glass: THREE.BufferGeometry;
  /** The driver's (the left's), then the passenger's, about their hinges */
  doors: { paint: THREE.BufferGeometry; detail: THREE.BufferGeometry; glass: THREE.BufferGeometry }[];
  head: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
  /** The indicators, the left's then the right's: the lamps' own lenses in amber */
  turn: THREE.BufferGeometry[];
  /** A wheel in a rim colour */
  wheel(rim: string): THREE.BufferGeometry;
}

/** A model's file read into the game's pieces */
export async function shapeOf(file: ArrayBuffer, model: Model, s: CarSpec, n: Interior): Promise<Shape> {
  const { parts } = await readGlb(file);
  const get = (name: string, side: Side) => {
    const p = parts.find((q) => q.name === name);
    if (!p) throw new Error(`no ${name}`);
    const g = part(p.geo, p.matrix, side, name.endsWith('-paint'));
    return name.endsWith('-lining') ? paintAll(g, LINING) : g;
  };
  const join = (names: string[], sides: Side[] = [1, -1]) => mergeGeometries(names.flatMap((k) => sides.map((side) => get(k, side))))!;
  const once = <K, T>(make: (k: K) => T) => {
    const had = new Map<K, T>();
    return (k: K) => (had.has(k) ? had.get(k)! : (had.set(k, make(k)), had.get(k)!));
  };
  // (about its hinge, as carcabin.ts's: at the door's front seam, on the outside of the skin)
  const hinge = (g: THREE.BufferGeometry, side: Side) => g.translate(-(n.door?.hinge ?? 0), 0, (-side * s.W) / 2);
  const amber = (side: Side) => {
    const g = join(['head', 'tail'], [side]);
    const { position: p, normal: m } = g.attributes;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + Math.sign(p.getX(i)) * AMBER_OUT, p.getY(i) + m.getY(i) * AMBER_OUT, p.getZ(i) + m.getZ(i) * AMBER_OUT);
    return g;
  };
  return {
    model,
    body: once((wing: boolean) => ({
      paint: join(['body-paint', ...(wing ? ['wing-paint'] : [])]),
      detail: join(['body-trim', 'panels', 'body-lining', ...(wing ? ['wing-trim'] : [])]),
    })),
    glass: join(['glass-screen', 'glass-deck']),
    doors: ([-1, 1] as Side[]).map((side) => ({
      paint: hinge(join(['door-paint'], [side]), side),
      detail: hinge(join(['door-trim', 'door-lining'], [side]), side),
      glass: hinge(join(['glass-side'], [side]), side),
    })),
    head: join(['head']),
    tail: join(['tail']),
    turn: [amber(-1), amber(1)],
    wheel: once((rim: string) => {
      const p = parts.find((q) => q.name === 'wheel')!;
      return part(p.geo, p.matrix, 1, false, rim);
    }),
  };
}

const shapes = new Map<CarId, Promise<Shape>>();
/** A model's pieces, fetched once (tried again the next time one's fitted out if it failed); none for a car built in code */
export function carShape(s: CarSpec, n: Interior): Promise<Shape> | null {
  const model = MODELS[s.id];
  if (!model) return null;
  let p = shapes.get(s.id);
  if (!p) {
    p = fetch(model.url).then(async (r) => {
      if (!r.ok) throw new Error(`${r.status}`);
      return shapeOf(await r.arrayBuffer(), model, s, n);
    });
    shapes.set(s.id, p);
    p.catch(() => shapes.delete(s.id));
  }
  return p;
}

/** A fitted car's meshes that change shape (carcabin.ts hands them over) */
export interface Worn {
  paint: THREE.Mesh;
  detail: THREE.Mesh;
  glass: THREE.Mesh;
  /** The seats, the floor and the dash */
  inside: THREE.Mesh;
  doors: { paint: THREE.Mesh; detail: THREE.Mesh; glass: THREE.Mesh; inside?: THREE.Mesh }[];
  heads: THREE.Mesh[];
  tails: THREE.Mesh[];
  /** The indicators' lenses: the left's, the right's */
  turns: THREE.Mesh[];
  /** The wheels' pivots, and the height each rests at (carride.ts springs them from it) */
  wheels: THREE.Object3D[];
  rest: number[];
  wipers: THREE.Object3D[];
}

/** What's inside without what this body has of its own (`drop`: the headliner's and the door cards' colours) */
const trimmed = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
export function without(g: THREE.BufferGeometry, drop: string[]) {
  let out = trimmed.get(g);
  if (out) return out;
  const cs = drop.map((h) => new THREE.Color(h));
  const { color } = g.attributes;
  const keep: number[] = [];
  for (let i = 0; i < color.count; i += 3) if (!cs.some((c) => Math.abs(c.r - color.getX(i)) + Math.abs(c.g - color.getY(i)) + Math.abs(c.b - color.getZ(i)) < 1e-4)) keep.push(i, i + 1, i + 2);
  out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) {
    const to = new Float32Array(keep.length * a.itemSize);
    keep.forEach((v, i) => {
      for (let c = 0; c < a.itemSize; c++) to[i * a.itemSize + c] = a.array[v * a.itemSize + c];
    });
    out.setAttribute(k, new THREE.BufferAttribute(to, a.itemSize));
  }
  trimmed.set(g, out);
  return out;
}

/** Put a model's shapes on a fitted car, dressed as the garage left it */
export function wear(m: Worn, shape: Shape, s: CarSpec, look: CarLook, drop: string[]) {
  const { model } = shape;
  const b = shape.body(look.spoiler === 'stock');
  m.paint.geometry = b.paint;
  m.detail.geometry = b.detail;
  m.glass.geometry = shape.glass;
  m.inside.geometry = without(m.inside.geometry, drop);
  for (const [i, d] of m.doors.entries()) {
    d.paint.geometry = shape.doors[i].paint;
    d.detail.geometry = shape.doors[i].detail;
    d.glass.geometry = shape.doors[i].glass;
    if (d.inside) d.inside.visible = false;
  }
  // The lamps: one lens piece an end where the code car has a box a side (they keep the materials they swap between)
  for (const [list, geo] of [[m.heads, shape.head], [m.tails, shape.tail], [m.turns.slice(0, 1), shape.turn[0]], [m.turns.slice(1), shape.turn[1]]] as const)
    for (const [i, l] of list.entries()) {
      if (i) {
        l.removeFromParent();
        continue;
      }
      l.geometry = geo;
      l.position.set(0, 0, 0);
      l.rotation.set(0, 0, 0);
    }
  // The wheels where this body's arches are; the garage's own rims made to its size
  const stock = look.rim === 'stock' && look.rimSize === 'stock';
  const rim = look.rimColour === 'stock' ? (s.rim ?? '#c9c4e6') : RIM_HEX[look.rimColour];
  for (const [i, w] of m.wheels.entries()) {
    const wheel = w.children[0] as THREE.Mesh;
    w.position.x = w.position.x > 0 ? model.front : model.rear;
    w.position.z = Math.sign(w.position.z) * model.z;
    w.position.y += model.r - m.rest[i];
    m.rest[i] = model.r;
    if (stock) wheel.geometry = shape.wheel(rim);
    else wheel.scale.setScalar(model.r / s.r);
  }
  // (its windscreen's a curve a straight wiper can't lie on)
  for (const w of m.wipers) w.visible = false;
}

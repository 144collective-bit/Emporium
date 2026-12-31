/*
 * Building a sealed room's drawing (docs/deeds-plan.md Phase 2): boxes and tubes painted on their corners in flat shades
 * (unlit: a top, a side and an end each in its shade), for one merged mesh. The homes' rooms (deedroom3d.ts) and the
 * homes' office's (officeroom3d.ts) are made with it; both load with the first door that opens.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const [TOP, SIDE_Z, SIDE_X, UNDER] = [1, 0.88, 0.78, 0.6];
export type Box6 = readonly [number, number, number, number, number, number];
export type Shade = (n: THREE.Vector3) => number;
export type Parts = THREE.BufferGeometry[];

/** A shape in one colour, `k` its shade or how it goes by the way a face looks */
export function paint(g: THREE.BufferGeometry, hex: string, k: number | Shade) {
  const [c, n] = [new THREE.Color(hex), g.getAttribute('normal')];
  const out = new Float32Array(n.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    const s = typeof k === 'number' ? k : k(v.fromBufferAttribute(n, i));
    out.set([c.r * s, c.g * s, c.b * s], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}
export const shade: Shade = (n) => (n.y > 0.5 ? TOP : n.y < -0.5 ? UNDER : Math.abs(n.z) > Math.abs(n.x) ? SIDE_Z : SIDE_X);

/** The two everything's made of, into `parts` unless told otherwise */
export function painter(parts: Parts) {
  return {
    /** A box x0, y0, z0 to x1, y1, z1 (heights over the floor) */
    box: ([x0, y0, z0, x1, y1, z1]: Box6, hex: string, into = parts, k: Shade | number = shade) =>
      into.push(paint(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), hex, k)),
    tube: (x: number, y0: number, z: number, r0: number, r1: number, h: number, hex: string, into = parts, k: Shade | number = shade) =>
      into.push(paint(new THREE.CylinderGeometry(r1, r0, h, 12).translate(x, y0 + h / 2, z), hex, k)),
  };
}

/** One mesh's shape of many, the many let go of */
export function merged(list: Parts) {
  const m = mergeGeometries(list)!;
  for (const one of list) one.dispose();
  return m;
}

/** A frame round something `w` by `h` on a wall that faces along x, its bars `t` wide outside it and as deep */
export function frameOf(w: number, h: number, t: number, hex: string) {
  const parts: Parts = [];
  const { box } = painter(parts);
  const [y, z, d] = [h / 2, w / 2, t / 2];
  for (const s of [-1, 1]) {
    const [a, b] = [s * y, s * (y + t)].sort((m, n) => m - n);
    box([-d, a, -z - t, d, b, z + t], hex);
    const [e, f] = [s * z, s * (z + t)].sort((m, n) => m - n);
    box([-d, -y, e, d, y, f], hex);
  }
  return merged(parts);
}

/*
 * The aircraft's building blocks (split out of aircraft.ts, docs/airbase-aircraft-plan.md): the colours, `Parts` (a
 * model's geometry collected by role), `loft()` (a body of revolution from stations), `surface()` and `onBody()`
 * (things stuck on it), the gear's legs, the belly fairing and the nav lights. aircraft.ts builds the airport's
 * models with them, milcraft.ts the air base's own.
 *
 * Model space: +x the nose, y up, +z the right wing; the origin on the ground under the middle.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { neon, sharedFor } from './kit';
import type { AircraftKind } from './airfield';
import { baseGrey, FAIRINGS, LEGS, PANELS, frames, legLength, notched, place, type Frame, type FrameKind, type Leg, type PanelId } from './airframe';

/** The air base's own models (milcraft.ts, docs/airbase-aircraft-plan.md) */
export const BASE_KINDS = ['transport', 'trainer', 'utility', 'fighter'] as const;
export type BaseKind = (typeof BASE_KINDS)[number];
/** Every model: the airport's three kinds, the freighter (an airliner in cargo trim), the players' small jet (Phase 2)
 * and the air base's own */
export type ModelKind = AircraftKind | 'bizjet' | 'freighter' | BaseKind;

export type Role = 'body' | 'accent' | 'neon' | 'strobe' | 'gear' | 'decal';
interface Spinner {
  blades: THREE.BufferGeometry;
  blur: THREE.BufferGeometry;
  /** Where it turns about, and on which axis (model space) */
  pivot: THREE.Vector3;
  axis: THREE.Vector3;
  /** Turns a second at full power */
  rate: number;
}
export interface AircraftModel {
  kind: ModelKind;
  parts: { role: Role; geo: THREE.BufferGeometry }[];
  spinners: Spinner[];
  /** The control surfaces, and the gear's legs by kind (each kind's geometry hangs from its pivot at the origin) */
  frames: Frame[];
  legs: { geo: THREE.BufferGeometry; legs: Leg[] }[];
  /** Nose to tail, wingtip to wingtip, and its blob shadow's size */
  length: number;
  span: number;
}

/* ---------- Building blocks ---------- */

export const C = (hex: string) => new THREE.Color(hex);
/** A colour in the air base's grey (airframe.ts `baseGrey`) */
export const greyed = (c: THREE.Color) => new THREE.Color(...baseGrey(c.r, c.g, c.b));
export const WHITE = C('#eceaf6');
export const BELLY = C('#b9b4d6');
export const GREY = C('#d9d4ef');
export const INK = C('#1b1830');
export const GLASS = C('#24305e');
export const METAL = C('#8f8ab0');
export const TYRE = C('#17151f');
/** The PulseChain gradient, for stripes */
const PULSE = ['#ff0000', '#f10e7d', '#e219e5', '#8000ff', '#037dff', '#00b0ff', '#00eaff'].map(C);
export const pulseAt = (f: number, out = new THREE.Color()) => {
  const k = Math.max(0, Math.min(1, f)) * (PULSE.length - 1);
  const i = Math.min(PULSE.length - 2, Math.floor(k));
  return out.copy(PULSE[i]).lerp(PULSE[i + 1], k - i);
};

/** Strip a geometry to positions and normals (and uvs or vertex colours), non-indexed, so the parts merge */
export function clean(g: THREE.BufferGeometry, uv = false, color = false) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && !(uv && k === 'uv') && !(color && k === 'color')) n.deleteAttribute(k);
  if (!n.attributes.normal) n.computeVertexNormals();
  return n;
}
/** One colour on every vertex */
export function tint(g: THREE.BufferGeometry, c: THREE.Color) {
  const n = clean(g);
  const a = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return n;
}

/** The lights' brightness by day and at night: the nav lights', the beacons' (the fleets' neon draws read it a vertex) */
export const LIGHT_LIT: [number, number] = [0.35, 2.4];
export const BEACON_LIT: [number, number] = [0.6, 2.4];
/** A cockpit's glass: dark by day, the instruments' soft glow at night */
export const COCKPIT_LIT: [number, number] = [0.07, 0.95];
export const COCKPIT_GLOW = new THREE.Color('#7fd6ff');

/** Collects a model's geometry by role */
export class Parts {
  lists = new Map<Role, THREE.BufferGeometry[]>();
  spinners: Spinner[] = [];
  /** `lit`: a light's brightness by day and at night (the nav lights' and the beacons' by default) */
  add(role: Role, g: THREE.BufferGeometry, c?: THREE.Color, lit?: [number, number]) {
    if (!this.lists.has(role)) this.lists.set(role, []);
    // Roles in one colour (accent, decal) carry no vertex colours; the rest always do
    const plain = role === 'accent' || role === 'decal';
    const n = plain ? clean(g, role === 'decal') : c ? tint(g, c) : g.attributes.color ? clean(g, false, true) : tint(g, WHITE);
    // (a light's brightness a vertex: the fleets draw their lights with the city's shared neon, which reads it; without
    // it they were black)
    if (role === 'neon' || role === 'strobe') {
      const [day, night] = lit ?? (role === 'strobe' ? BEACON_LIT : LIGHT_LIT);
      const a = new Float32Array(n.attributes.position.count * 2);
      for (let i = 0; i < a.length; i += 2) (a[i] = day), (a[i + 1] = night);
      n.setAttribute('lit', new THREE.BufferAttribute(a, 2));
    }
    this.lists.get(role)!.push(n);
  }
  /** Cockpit glass: dark by day, glowing at night (a light, in the fleet's one neon draw) */
  glass(g: THREE.BufferGeometry) {
    this.add('neon', g, g.attributes.color ? undefined : COCKPIT_GLOW, COCKPIT_LIT);
  }
  /** A box from its centre and size, turned (yaw, pitch, roll as Euler YZX) */
  box(role: Role, c: THREE.Color | undefined, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YZX')));
    g.translate(x, y, z);
    this.add(role, g, c);
  }
  /** A cylinder along x */
  tubeX(role: Role, c: THREE.Color | undefined, x0: number, x1: number, r0: number, r1: number, y: number, z: number, seg = 14) {
    const g = new THREE.CylinderGeometry(r1, r0, Math.abs(x1 - x0), seg).rotateZ(-Math.PI / 2);
    g.translate((x0 + x1) / 2, y, z);
    this.add(role, g, c);
  }
  /** A flat shape (outline in u, v) given thickness, laid by `place` (maps u, v, w to x, y, z) */
  slab(role: Role, c: THREE.Color | undefined, outline: [number, number][], t: number, place: (u: number, v: number, w: number) => [number, number, number]) {
    const shape = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false });
    g.translate(0, 0, -t / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...place(p.getX(i), p.getY(i), p.getZ(i)));
    // A mapping that mirrors (a left wing) turns the faces inside out: wind them back
    const o = new THREE.Vector3(...place(0, 0, 0));
    const [du, dv, dw] = [place(1, 0, 0), place(0, 1, 0), place(0, 0, 1)].map((q) => new THREE.Vector3(...q).sub(o));
    let flat = g.index ? g.toNonIndexed() : g;
    if (du.dot(dv.clone().cross(dw)) < 0) {
      const a = flat.attributes.position;
      for (let i = 0; i < a.count; i += 3) {
        const [x, y, z] = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)];
        a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
        a.setXYZ(i + 2, x, y, z);
      }
    }
    flat = clean(flat);
    flat.computeVertexNormals();
    this.add(role, flat, c);
  }
  /** Something that turns: blades and a blur disc, both made round the origin, moved to the pivot */
  spin(blades: THREE.BufferGeometry, blur: THREE.BufferGeometry, pivot: THREE.Vector3, axis: THREE.Vector3, rate: number) {
    const b = blades.attributes.color ? clean(blades, false, true) : tint(blades, INK);
    this.spinners.push({ blades: b.translate(pivot.x, pivot.y, pivot.z), blur: clean(blur).translate(pivot.x, pivot.y, pivot.z), pivot, axis, rate });
  }
  /** A panel from airframe.ts, its surfaces cut out of its trailing edge */
  panel(role: Role, c: THREE.Color | undefined, kind: FrameKind, id: PanelId, side: 1 | -1) {
    const p = PANELS[kind]![id];
    this.slab(role, c, notched(kind, id), p.thick, (u, v, t) => place(p, side, u, v, t));
  }
  model(kind: ModelKind, length: number, span: number): AircraftModel {
    const parts = [...this.lists].map(([role, geos]) => ({ role, geo: mergeGeometries(geos, false)! }));
    // The gear's legs, one geometry for each kind of leg (the mains are alike)
    const legs = new Map<string, { geo: THREE.BufferGeometry; legs: Leg[] }>();
    for (const l of LEGS[kind] ?? []) {
      const key = [l.r, l.w, l.twin, legLength(l), l.strut].join(':');
      if (!legs.has(key)) legs.set(key, { geo: legGeometry(l), legs: [] });
      legs.get(key)!.legs.push(l);
    }
    return { kind, parts, spinners: this.spinners, frames: frames(kind), legs: [...legs.values()], length, span };
  }
}

/** A leg hanging from the origin: the oleo strut, its torque link, the axle and the wheels on it */
export function legGeometry(l: Leg) {
  const L = legLength(l);
  const g: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, c: THREE.Color) => g.push(tint(geo, c));
  add(new THREE.CylinderGeometry(l.strut, l.strut, L * 0.6, 10).translate(0, -L * 0.3, 0), METAL);
  add(new THREE.CylinderGeometry(l.strut * 0.7, l.strut * 0.7, L * 0.45, 10).translate(0, -L * 0.75, 0), C('#c9c4e6'));
  add(new THREE.BoxGeometry(l.strut * 2.4, L * 0.22, l.strut * 0.6).translate(l.strut * 1.4, -L * 0.62, 0), INK);
  const zs = l.twin ? [-l.twin, l.twin] : [0];
  if (l.twin) add(new THREE.CylinderGeometry(l.strut * 0.6, l.strut * 0.6, l.twin * 2, 8).rotateX(Math.PI / 2).translate(0, -L, 0), METAL);
  for (const z of zs) {
    add(new THREE.CylinderGeometry(l.r, l.r, l.w, 16).rotateX(Math.PI / 2).translate(0, -L, z), TYRE);
    const side = l.twin ? Math.sign(z) : 1;
    add(new THREE.CylinderGeometry(l.r * 0.55, l.r * 0.55, 0.02, 12).rotateX(Math.PI / 2).translate(0, -L, z + side * (l.w / 2 + 0.006)), METAL);
    if (!l.twin) add(new THREE.CylinderGeometry(l.r * 0.55, l.r * 0.55, 0.02, 12).rotateX(Math.PI / 2).translate(0, -L, z - (l.w / 2 + 0.006)), METAL);
  }
  return mergeGeometries(g, false)!;
}
/** The belly fairing at the wing's root, where the mains fold */
export function fairing(P: Parts, kind: FrameKind) {
  const f = FAIRINGS[kind]!;
  P.add('body', new THREE.SphereGeometry(1, 28, 14).scale(...f.half).translate(...f.at), BELLY);
}

/**
 * A body of revolution along x from stations (x, radius, centre height,
 * height scale), coloured per vertex by `paint`. `from`/`to` (0-1 round
 * the ring, 0 at the right side, 0.25 the top) make a patch instead of a
 * whole ring, `out` lifts it off the surface (stripes, glazing).
 */
export function loft(
  stations: [number, number, number, number?][],
  paint: (x: number, a: number) => THREE.Color,
  o: { seg?: number; from?: number; to?: number; out?: number; width?: number } = {}
) {
  const seg = o.seg ?? 18;
  const [a0, a1] = [o.from ?? 0, o.to ?? 1];
  const full = a1 - a0 >= 1;
  const n = full ? seg : Math.max(2, Math.round(seg * (a1 - a0)));
  const cols = full ? n : n + 1;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const out = o.out ?? 0;
  const wz = o.width ?? 1;
  for (const [x, r, cy, sy = 1] of stations)
    for (let k = 0; k < cols; k++) {
      const a = (a0 + ((a1 - a0) * k) / n) * Math.PI * 2;
      const rr = r + out;
      pos.push(x, cy + Math.sin(a) * rr * sy, Math.cos(a) * rr * wz);
      paint(x, (a0 + ((a1 - a0) * k) / n) % 1).toArray(col, col.length);
    }
  for (let s = 0; s < stations.length - 1; s++)
    for (let k = 0; k < (full ? cols : cols - 1); k++) {
      const k1 = full ? (k + 1) % cols : k + 1;
      const [p, q, r, t] = [s * cols + k, s * cols + k1, (s + 1) * cols + k, (s + 1) * cols + k1];
      idx.push(p, q, r, q, t, r);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  // Smooth normals round the body (worked out while the rings share their vertices), kept when split
  g.computeVertexNormals();
  return g.toNonIndexed();
}
/** Where a station-lofted body's surface is at (x, a): radius and centre, interpolated */
export function surface(stations: [number, number, number, number?][], x: number, a: number, out = 0) {
  let i = 0;
  while (i < stations.length - 2 && stations[i + 1][0] > x) i++;
  const [s0, s1] = [stations[i], stations[i + 1]];
  const f = (x - s0[0]) / (s1[0] - s0[0] || 1);
  const r = s0[1] + (s1[1] - s0[1]) * f + out;
  const cy = s0[2] + (s1[2] - s0[2]) * f;
  const sy = (s0[3] ?? 1) + ((s1[3] ?? 1) - (s0[3] ?? 1)) * f;
  const ang = a * Math.PI * 2;
  return new THREE.Vector3(x, cy + Math.sin(ang) * r * sy, Math.cos(ang) * r);
}
/** A little flat pad stuck onto a lofted body, facing out (windows, doors) */
export function onBody(P: Parts, role: Role, c: THREE.Color, st: [number, number, number, number?][], x: number, a: number, w: number, h: number) {
  const p = surface(st, x, a, 0.02);
  // Its thin side (z) turned out from the centre line
  P.box(role, c, p.x, p.y, p.z, w, h, 0.05, -a * Math.PI * 2, 0, 0);
}

/** The nav lights: red on the left wingtip, green on the right, white at the tail */
export function navLights(P: Parts, tipX: number, tipY: number, tipZ: number, tail: [number, number, number]) {
  const lamp = (c: string) => sharedFor(neon(c, 0.35, 2.4))!.color;
  P.add('neon', new THREE.SphereGeometry(0.14, 8, 6).translate(tipX, tipY, -tipZ), lamp('#ff2b2b'));
  P.add('neon', new THREE.SphereGeometry(0.14, 8, 6).translate(tipX, tipY, tipZ), lamp('#2bff88'));
  P.add('neon', new THREE.SphereGeometry(0.12, 8, 6).translate(...tail), lamp('#fff6c8'));
}

/* ---------- The airliner ---------- */

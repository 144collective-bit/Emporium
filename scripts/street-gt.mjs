// The Street GT's model (docs/car-models-plan.md, Phase 3): the owner's Meshy mesh (200,000 triangles, one piece, one
// picture) made into a car of the city's own.
//
//   node scripts/street-gt.mjs <mesh.fbx> [out.glb]
//
// Two files: yours (out.glb), and the traffic's, the parked and the far ones' beside it (out-street.glb:
// street-gt-street.mjs).
//
// The mesh isn't kept in the repository: the owner's upload of 2026-12-31. It's close to a real make, so only its
// stance is used (the body, the flares, the roof, the bonnet), its dents, badges and scoops ironed out; its picture
// isn't used at all. The nose, the lamps, the tail, the wing, the wheels, the engine and every colour's line are drawn
// here. Worked out on the car's right half (z > 0) and mirrored by the game (carmesh.ts), as the Hyper Comet's.
// In car space, as carspec.ts: +x the front, y up from the ground, +z the right.
import fs from 'node:fs';
import * as THREE from 'three';
import { parts } from './street-gt-parts.mjs';
import { street } from './street-gt-street.mjs';
import { hex, inPoly, joined, lining, log, noScraps, normals, reduce, rounded, seamed, slice, smooth, sub, unit, write } from './car-tools.mjs';

const [, , FBX, OUT = 'src/assets/models/street-gt.glb'] = process.argv;

/* ---------- Where things are, measured off the mesh ---------- */

const K = 2.5 / 192.3;
/** Its flares brought in to the car's width; every z here is the mesh's, times this */
const WIDE = 0.915;
const Zs = (poly, at = 0) => poly.map((q) => q.map((v, i) => (i === at ? v * WIDE : v)));
const [REAR, FRONT, R] = [-0.723, 0.753, 0.193];
/** The wheels' middles out from the car's, and half their width */
const [WHEEL_Z, HALF_W] = [0.45, 0.094];

/** From above: [z, x] */
const SCREEN = rounded(Zs([[-0.05, 0.306], [0.12, 0.302], [0.25, 0.292], [0.34, 0.276], [0.392, 0.255], [0.398, 0.23], [0.385, 0.1], [0.37, 0.09], [0.25, 0.097], [0.12, 0.105], [-0.05, 0.108]]), 0.02);
const BACK = rounded(Zs([[-0.05, -0.535], [0.32, -0.535], [0.335, -0.55], [0.292, -0.875], [0.27, -0.895], [-0.05, -0.9]]), 0.03);
const BAY = rounded(Zs([[-0.05, 0.425], [0.3, 0.425], [0.325, 0.45], [0.31, 0.845], [0.285, 0.872], [-0.05, 0.878]]), 0.03);
/** From the side: [x, y] */
const WINDOW = rounded([[-0.425, 0.522], [-0.445, 0.56], [-0.437, 0.62], [-0.405, 0.65], [-0.33, 0.678], [-0.2, 0.697], [-0.06, 0.695], [0.02, 0.678], [0.065, 0.65], [0.12, 0.6], [0.192, 0.534], [0.186, 0.522]], 0.02);
const DOOR = rounded([[0.285, 0.145], [0.285, 0.3], [0.278, 0.45], [0.255, 0.508], [0.21, 0.528], [-0.4, 0.528], [-0.43, 0.505], [-0.434, 0.42], [-0.43, 0.3], [-0.422, 0.2], [-0.415, 0.145]], 0.02);
const QUARTER = rounded([[-0.492, 0.572], [-0.505, 0.65], [-0.53, 0.653], [-0.7, 0.581], [-0.692, 0.57]], 0.012);
/** From the front, and from the back: [z, y] */
const MOUTH = rounded(Zs([[-0.05, 0.421], [0.1, 0.419], [0.2, 0.409], [0.3, 0.4], [0.42, 0.402], [0.478, 0.395], [0.49, 0.372], [0.478, 0.322], [0.455, 0.303], [0.4, 0.297], [-0.05, 0.297]]), 0.012);
const INTAKE = rounded(Zs([[-0.05, 0.268], [0.205, 0.268], [0.232, 0.25], [0.212, 0.17], [0.19, 0.158], [-0.05, 0.158]]), 0.015);
const TAIL = rounded(Zs([[-0.05, 0.49], [0.4, 0.49], [0.44, 0.478], [0.455, 0.45], [0.446, 0.395], [0.42, 0.374], [-0.05, 0.366]]), 0.015);
/** The arches' openings from the side: round over the wheel, wider at the foot */
const arch = (cx, foot) => {
  const r = R + 0.014;
  const top = Array.from({ length: 25 }, (_, i) => Math.PI * (0.08 + (0.84 * i) / 24)).map((a) => [cx + Math.cos(a) * r, R + Math.sin(a) * r]);
  return [...top, ...foot];
};
const ARCHES = [arch(FRONT, [[0.545, 0.19], [0.503, 0.09], [0.503, -0.1], [0.99, -0.1], [0.99, 0.16], [0.962, 0.225]]), arch(REAR, [[-0.938, 0.2], [-0.955, 0.14], [-0.955, -0.1], [-0.503, -0.1], [-0.503, 0.1], [-0.515, 0.19]])];

/* ---------- Reading it ---------- */

globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
const warn = console.warn;
console.warn = () => {};
const file = fs.readFileSync(FBX);
const root = new FBXLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '');
console.warn = warn;
root.updateMatrixWorld(true);
let src;
root.traverse((o) => o.isMesh && (src = o.geometry.applyMatrix4(o.matrixWorld)));
let car = (() => {
  const a = src.attributes.position.array;
  const at = new Map();
  const p = [];
  const f = new Uint32Array(a.length / 3);
  for (let i = 0; i < f.length; i++) {
    const k = `${a[i * 3]},${a[i * 3 + 1]},${a[i * 3 + 2]}`;
    let v = at.get(k);
    if (v === undefined) at.set(k, (v = p.push(-(a[i * 3] + 0.08) * K, (a[i * 3 + 1] + 29.66) * K, -(a[i * 3 + 2] + 0.11) * K * WIDE) / 3 - 1));
    f[i] = v;
  }
  return { p: Float32Array.from(p), f };
})();
log('read', car.f.length / 3, 'triangles', car.p.length / 3, 'points');

/* ---------- Its skin ironed out ---------- */

const [X, Y, Z] = [0, 1, 2];
/** Where a mesh's furthest out along `w` is over the plane (u, v), off a grid `step` apart: from triangles `use` says */
function heights(m, [u, v, w], [u0, u1, v0, v1], step, use) {
  const [nu, nv] = [Math.ceil((u1 - u0) / step) + 1, Math.ceil((v1 - v0) / step) + 1];
  const h = new Float32Array(nu * nv).fill(-9);
  const { p, f } = m;
  for (let i = 0; i < f.length; i += 3) {
    const [a, b, c] = [f[i] * 3, f[i + 1] * 3, f[i + 2] * 3];
    const [au, bu, cu, av, bv, cv] = [p[a + u], p[b + u], p[c + u], p[a + v], p[b + v], p[c + v]].map((q, k) => (q - (k < 3 ? u0 : v0)) / step);
    const [lu, hu, lv, hv] = [Math.max(0, Math.ceil(Math.min(au, bu, cu))), Math.min(nu - 1, Math.floor(Math.max(au, bu, cu))), Math.max(0, Math.ceil(Math.min(av, bv, cv))), Math.min(nv - 1, Math.floor(Math.max(av, bv, cv)))];
    if (lu > hu || lv > hv) continue;
    const d = (bu - au) * (cv - av) - (bv - av) * (cu - au);
    if (Math.abs(d) < 1e-9 || !use((p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3)) continue;
    for (let x = lu; x <= hu; x++)
      for (let y = lv; y <= hv; y++) {
        const s = ((x - au) * (cv - av) - (y - av) * (cu - au)) / d;
        const t = ((bu - au) * (y - av) - (bv - av) * (x - au)) / d;
        if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue;
        const k = x * nv + y;
        h[k] = Math.max(h[k], p[a + w] + (p[b + w] - p[a + w]) * s + (p[c + w] - p[a + w]) * t);
      }
  }
  return { h, nu, nv };
}
/**
 * The surface that runs on smoothly over an outline from what's round it (a bent sheet's: its curve carries on too), as
 * a function of (u, v). `rim` how wide a band round it is held to
 */
function bridge(m, poly, axes, use = () => true, step = 0.006, rim = 0.02, pin = null) {
  const margin = rim + step * 3;
  const [us, vs] = [poly.map((q) => q[0]), poly.map((q) => q[1])];
  const mirror = axes[0] === Z && Math.min(...us) < 0;
  const box = [mirror ? 0 : Math.min(...us) - margin, Math.max(...us) + margin, Math.min(...vs) - margin, Math.max(...vs) + margin];
  const { h, nu, nv } = heights(m, axes, box, step, use);
  const N = nu * nv;
  const pinned = new Uint8Array(N);
  if (pin)
    for (let k = 0; k < N; k++) {
      const z = pin(box[0] + ((k / nv) | 0) * step, box[2] + (k % nv) * step);
      if (z !== null) (h[k] = z), (pinned[k] = 1);
    }
  const inside = Float32Array.from({ length: N }, (_, k) => inPoly(poly, box[0] + ((k / nv) | 0) * step, box[2] + (k % nv) * step));
  const free = Uint8Array.from(inside, (d, k) => (!pinned[k] && (d > -step * 0.5 || h[k] < -5) ? 1 : 0));
  // (what's held: the band round it; what's further is only filled in)
  const mean = (() => {
    let [s, n] = [0, 0];
    for (let k = 0; k < N; k++) if (!free[k] && inside[k] > -rim) (s += h[k]), n++;
    return s / n;
  })();
  for (let k = 0; k < N; k++) if (free[k]) h[k] = mean;
  // Bent least: the sum of its bends squared, by conjugate gradients
  const at = (a, b) => (mirror ? Math.abs(a) : Math.max(0, Math.min(nu - 1, a))) * nv + Math.max(0, Math.min(nv - 1, b));
  const near = new Int32Array(N * 4);
  for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) near.set([at(a - 1, b), at(Math.min(nu - 1, a + 1), b), at(a, b - 1), at(a, b + 1)], (a * nv + b) * 4);
  const apply = (x) => {
    const l = new Float64Array(N);
    for (let k = 0; k < N; k++) l[k] = x[near[k * 4]] + x[near[k * 4 + 1]] + x[near[k * 4 + 2]] + x[near[k * 4 + 3]] - 4 * x[k];
    const o = new Float64Array(N);
    for (let k = 0; k < N; k++) {
      o[k] -= 4 * l[k];
      for (let e = 0; e < 4; e++) o[near[k * 4 + e]] += l[k];
    }
    return o;
  };
  const x = Float64Array.from(h);
  const r = apply(x).map((v, k) => (free[k] ? -v : 0));
  let d = r.slice();
  let rr = r.reduce((s, v) => s + v * v, 0);
  for (let it = 0; it < 4000 && rr > 1e-13; it++) {
    const q = apply(d);
    let dq = 0;
    for (let k = 0; k < N; k++) if (free[k]) dq += d[k] * q[k];
    const al = rr / dq;
    let r2 = 0;
    for (let k = 0; k < N; k++) if (free[k]) (x[k] += al * d[k]), (r[k] -= al * q[k]), (r2 += r[k] * r[k]);
    const be = r2 / rr;
    for (let k = 0; k < N; k++) d[k] = free[k] ? r[k] + be * d[k] : 0;
    rr = r2;
  }
  const read = (u, v) => {
    const [a, b] = [Math.max(0, Math.min(nu - 1.001, ((mirror ? Math.abs(u) : u) - box[0]) / step)), Math.max(0, Math.min(nv - 1.001, (v - box[2]) / step))];
    const [i, k, s, t] = [a | 0, b | 0, a % 1, b % 1];
    return (x[i * nv + k] * (1 - s) + x[(i + 1) * nv + k] * s) * (1 - t) + (x[i * nv + k + 1] * (1 - s) + x[(i + 1) * nv + k + 1] * s) * t;
  };
  return read;
}
// Taubin's smoothing: the scan's ripples gone, its size kept
const relax = (m, k, only) => {
  const s = smooth(m, m.p, 3, 1);
  for (let i = 0; i < m.p.length; i++) if (!only || only[(i / 3) | 0]) m.p[i] += (s[i] - m.p[i]) * 2 * k * (only ? only[(i / 3) | 0] : 1);
};
for (let i = 0; i < 12; i++) relax(car, 0.5), relax(car, -0.53);
/** Bolts, bumps and lumps melted into what's round them: [x, y, z (the mesh's), how far] */
const LUMPS = [[0.51, 0.315, 0.55, 0.04], [0.99, 0.3, 0.53, 0.05], [1.03, 0.2, 0.52, 0.05], [0.47, 0.17, 0.53, 0.03], [0.75, 0.45, 0.55, 0.03], [0.6, 0.41, 0.56, 0.035], [0.9, 0.41, 0.56, 0.035], [0.98, 0.49, 0.25, 0.03], [1.11, 0.47, 0.25, 0.04], [-1.19, 0.36, 0.5, 0.06], [-1.09, 0.24, 0.5, 0.045], [-0.91, 0.43, 0.55, 0.035], [-0.54, 0.39, 0.56, 0.035], [-0.47, 0.22, 0.53, 0.035], [-0.93, 0.285, 0.55, 0.03], [1.16, 0.21, 0.42, 0.1], [1.07, 0.22, 0.5, 0.08], [1.17, 0.2, 0.33, 0.07], [1.1, 0.36, 0.5, 0.07], ...[0.16, 0.24, 0.32, 0.4].map((z) => [1.13 - z * 0.15, 0.415, z, 0.1])];
for (const [x, y, z, r] of LUMPS)
  for (const s of [1, -1]) {
    const far = (v) => Math.hypot(car.p[v * 3] - x, car.p[v * 3 + 1] - y, (car.p[v * 3 + 2] - z * WIDE * s) * 0.6) / r;
    const f = car.f.filter((_, i) => Math.min(...[0, 1, 2].map((k) => far(car.f[i - (i % 3) + k]))) < 1);
    const ids = [...new Set(f)];
    const to = new Map(ids.map((v, i) => [v, i]));
    const m = { p: Float32Array.from(ids.flatMap((v) => [0, 1, 2].map((k) => car.p[v * 3 + k]))), f: f.map((v) => to.get(v)) };
    const only = Float32Array.from(ids, (v) => Math.max(0, Math.min(1, (1 - far(v)) * 4)));
    for (let i = 0; i < 60; i++) relax(m, 0.5, only);
    ids.forEach((v, i) => car.p.set(m.p.subarray(i * 3, i * 3 + 3), v * 3));
  }
log('ironed');
{
  // The right half, cut clean along the middle
  const [m, side] = slice(car, Float32Array.from({ length: car.p.length / 3 }, (_, v) => car.p[v * 3 + 2]));
  car = sub(m, (t) => side[t]);
}
/** An even net over an outline (`inset` from its edge) on a surface, `down` under it, facing out */
function sheet(poly, [u, v, w], h, down, step, inset = 0) {
  const [us, vs] = [poly.map((q) => q[0]), poly.map((q) => q[1])];
  const [u0, v0] = [u === Z ? 0 : Math.min(...us), Math.min(...vs)];
  const [nu, nv] = [Math.ceil((Math.max(...us) - u0) / step) + 1, Math.ceil((Math.max(...vs) - v0) / step) + 1];
  const p = new Float32Array(nu * nv * 3);
  const f = [];
  for (let a = 0; a < nu; a++)
    for (let b = 0; b < nv; b++) {
      const i = a * nv + b;
      const [x, y] = [u0 + a * step, v0 + b * step];
      p[i * 3 + u] = x;
      p[i * 3 + v] = y;
      p[i * 3 + w] = h(x, y) - down;
      if (a < nu - 1 && b < nv - 1) f.push(i, i + 1, i + nv, i + 1, i + nv + 1, i + nv);
    }
  const [c, side] = slice({ p, f: Uint32Array.from(f) }, Float32Array.from({ length: nu * nv }, (_, i) => inPoly(poly, p[i * 3 + u], p[i * 3 + v]) - inset));
  const q = sub(c, (t) => side[t]);
  const n = normals(q);
  let s = 0;
  for (let i = w; i < n.length; i += 3) s += n[i];
  if (s < 0) for (let i = 0; i < q.f.length; i += 3) [q.f[i], q.f[i + 1]] = [q.f[i + 1], q.f[i]];
  return q;
}
/** How far out the side's foot is, along the car: drawn in between the wheels, out to meet the flares */
const ease = (t) => Math.max(0, Math.min(1, t)) ** 2 * (3 - 2 * Math.max(0, Math.min(1, t)));
const sideFoot = (x) => 0.43 + 0.05 * ease((x - 0.3) / 0.24) + 0.05 * ease((-x - 0.27) / 0.24);
const inArch = (x, y) => ARCHES.some((q) => inPoly(q, x, y) > -0.006);
const underWing = (x, y) => y < 0.545 + Math.max(0, x + 1.12) * 0.18;
/**
 * The body's skin drawn over again where the mesh has a scoop, a handle, a louvre, a lump: [its outline, the axes,
 * what holds the new sheet, what's laid on it, where it's pinned]
 */
const SMOOTHED = [
  // (the side between the wheels, under the window's line)
  [[[-0.5, 0.487], [0.57, 0.487], [0.6, 0.41], [0.62, 0.36], [0.62, 0.08], [-0.6, 0.08], [-0.6, 0.36], [-0.53, 0.42]], [X, Y, Z], (x, y, z) => z > 0.35 && y > 0.14 && !inArch(x, y), (x, y, z) => z > 0.35, (x, y) => (y < 0.115 ? sideFoot(x) : null)],
  // (behind the window)
  [[[-0.9, 0.515], [-0.474, 0.515], [-0.466, 0.662], [-0.6, 0.665], [-0.78, 0.6]], [X, Y, Z], (x, y, z) => z > 0.25],
  // (the bonnet round the engine, back to the windscreen's foot)
  [[[-0.05, 0.306], [0.32, 0.29], [0.33, 0.45], [0.315, 0.9], [-0.05, 0.9]], [Z, X, Y], (x, y) => y > 0.45 && x > 0.3, (x, y) => y > 0.4],
  // (round the lower intake)
  [Zs([[-0.05, 0.283], [0.235, 0.283], [0.258, 0.262], [0.24, 0.15], [0.21, 0.138], [-0.05, 0.138]]), [Z, Y, X], (x) => x > 0.98, (x) => x > 0.9],
  // (the deck under the wing)
  [[[-0.05, -0.905], [0.29, -0.9], [0.31, -0.96], [0.31, -1.17], [-0.05, -1.17]], [Z, X, Y], (x, y) => y > 0.45 && x < -0.895 && underWing(x, y), (x, y) => y > 0.45],
];
const sheets = [];
for (const [poly, axes, use, take = use, pin] of SMOOTHED) {
  const h = bridge(car, poly, axes, use, 0.006, 0.02, pin);
  sheets.push(h);
  // (round its edge the mesh is drawn over onto the new surface; inside that it goes whole, in however many folds, and
  // a net on that surface takes its place, its edge lapping over a hair proud)
  const [i, j, w] = axes;
  const [EASE, HOLE] = [0.012, 0.014];
  const deep = (m) => Float32Array.from({ length: m.p.length / 3 }, (_, v) => (take(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]) ? inPoly(poly, m.p[v * 3 + i], m.p[v * 3 + j]) : -1));
  const [m, side] = slice(car, deep(car));
  const d = deep(m);
  const on = new Uint8Array(d.length);
  side.forEach((s, t) => s && [0, 1, 2].forEach((k) => (on[m.f[t * 3 + k]] = 1)));
  on.forEach((o, v) => o && (m.p[v * 3 + w] += (h(m.p[v * 3 + i], m.p[v * 3 + j]) - m.p[v * 3 + w]) * ease(d[v] / EASE)));
  const way = (j - i + 3) % 3 === 1 ? 1 : -1;
  const q = (v, k) => m.p[v * 3 + k];
  const flat = sub({ p: m.p, f: m.f }, (t, a, b, c) => !side[t] || ((q(b, i) - q(a, i)) * (q(c, j) - q(a, j)) - (q(b, j) - q(a, j)) * (q(c, i) - q(a, i))) * way > 0);
  const [n, gone] = slice(flat, deep(flat).map((v) => v - HOLE));
  const kept = sub(n, (t) => !gone[t]);
  const s = sheet(poly, axes, h, -0.0002, axes[0] === Z ? 0.008 : poly.length > 7 ? 0.01 : 0.006, HOLE - 0.003);
  car = { p: Float32Array.from([...kept.p, ...s.p]), f: Uint32Array.from([...kept.f, ...s.f.map((v) => v + kept.p.length / 3)]) };
}
log('smoothed', car.f.length / 3);

/* ---------- Cut: what's the mesh's own goes, the openings clean ---------- */

/** Everything a field says is inside taken out, along its line */
const cutOut = (m, field) => {
  const [c, side] = slice(m, Float32Array.from({ length: m.p.length / 3 }, (_, v) => field(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2])));
  return sub(c, (t) => !side[t]);
};
// The glass first, stretched over the openings from the skin round them
const above = (poly) => bridge(car, poly, [Z, X, Y], (x, y) => y > 0.45 && !(x > 0.33 && inPoly(BAY, 0, x) > -0.02));
const lay = { screen: above(SCREEN), back: above(BACK), side: bridge(car, WINDOW, [X, Y, Z], (x, y, z) => z > 0.25) };
for (const a of ARCHES) car = cutOut(car, (x, y, z) => (z > 0.26 ? inPoly(a, x, y) : -1));
// (the wheels' insides, the blower and the wing stand clear of the body: what's left of them is loose)
car = cutOut(car, (x, y, z) => (y > 0.3 ? Math.max(x > 0.35 ? inPoly(BAY, z, x) : -1, x > 0 && x < 0.35 && y > 0.45 ? inPoly(SCREEN, z, x) : -1, x < -0.5 && y > 0.5 ? inPoly(BACK, z, x) : -1) : -1));
// (but not the deck drawn over under it, which stands a little higher in the middle)
const deckTop = (x, z) => (inPoly(SMOOTHED[4][0], z, x) > 0.004 ? sheets[4](z, x) + 0.004 : 0);
car = cutOut(car, (x, y, z) => Math.min(y - Math.max(0.549 + Math.max(0, x + 1.12) * 0.18, deckTop(x, z)), -0.94 - x));
car = cutOut(car, (x, y, z) => (z > 0.25 && y > 0.45 ? inPoly(WINDOW, x, y) : -1));
car = cutOut(car, (x, y, z) => (x > 0.95 ? Math.max(inPoly(MOUTH, z, y), inPoly(INTAKE, z, y)) : x < -1.1 ? inPoly(TAIL, z, y) : -1));
// (the side ends at its foot: a dark skirt under it)
car = cutOut(car, (x, y, z) => (z > 0.3 && x > -0.62 && x < 0.62 ? 0.118 - y : -1));
// (under the tail's foot, and the flat floor)
car = cutOut(car, (x, y) => Math.min(0.205 - y, -0.94 - x));
{
  const n = normals(car);
  car = sub(car, (_, a, b, c) => {
    const y = (car.p[a * 3 + 1] + car.p[b * 3 + 1] + car.p[c * 3 + 1]) / 3;
    const [x, z] = [0, 2].map((k) => (car.p[a * 3 + k] + car.p[b * 3 + k] + car.p[c * 3 + k]) / 3);
    if (y < 0.16 && (n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1]) / 3 < -0.6 && x < 0.95) return false;
    // (inside the arches, and what's in the middle under the body)
    return !(z < 0.4 && y < 0.36 && x > -1.02 && x < 0.95) && !(z < 0.42 && ARCHES.some((q) => inPoly(q, x, y) > -0.05) && y < 0.42);
  });
}
car = noScraps(car, 900);
log('cut', car.f.length / 3);
car.n = unit(smooth(car, normals(car), 3, 4));
const meet = (m) => {
  for (let i = 2; i < m.p.length; i += 3) if (m.p[i] < 0.0005) (m.p[i] = 0), (m.n[i] = 0);
  return m;
};
unit(meet(car).n);

/* ---------- The marks: the paint, its stripes, the door, its shut line ---------- */

const [STRIPE, DOOR_BIT, GROOVE, BLACK] = [1, 2, 4, 8];
let tag = new Uint8Array(car.f.length / 3);
function split(field, bit) {
  const d = Float32Array.from({ length: car.p.length / 3 }, (_, v) => field(car.p[v * 3], car.p[v * 3 + 1], car.p[v * 3 + 2]));
  const [old, was] = [car, tag];
  const [m, side] = slice(old, d);
  tag = new Uint8Array(m.f.length / 3);
  const pos = (v) => (Math.abs(d[v]) < 1e-6 ? true : d[v] > 0);
  let j = 0;
  for (let i = 0; i < was.length; i++) {
    const [a, b, c] = [pos(old.f[i * 3]), pos(old.f[i * 3 + 1]), pos(old.f[i * 3 + 2])];
    for (let e = a === b && b === c ? 1 : 3; e > 0; e--, j++) tag[j] = was[i] | (side[j] ? bit : 0);
  }
  car = m;
}
/** The twin stripes, nose to tail: from the middle, [in, out] */
const [S0, S1] = [0.03, 0.125];
split((x, y, z) => (y > (x > 0.9 ? 0.27 : 0.12) ? Math.min(z - S0, S1 - z) : -1), STRIPE);
// (and one along the sill, its ends cut on a slant)
const sill = (x, y, z) => (z > 0.36 && y < 0.3 ? Math.min(y - 0.162, 0.198 - y, x + 0.475 - (y - 0.16) * 0.7, 0.475 - x + (y - 0.16) * 0.7) : -1);
split(sill, STRIPE);
split((x, y, z) => (z > 0.33 ? inPoly(DOOR, x, y) : -1), DOOR_BIT);
split((x, y, z) => (z > 0.33 && inPoly(WINDOW, x, y) < -0.02 ? 0.003 - Math.abs(inPoly(DOOR, x, y)) : -1), GROOVE);
split((x, y, z) => (z > 0.25 ? inPoly(QUARTER, x, y) : -1), BLACK);

/* ---------- Brought down ---------- */

const skin = reduce(noScraps(seamed(car, tag, () => true), 4), 12000, 0.004, 0.3, true);
unit(skin.n);
const doorSkin = sub(skin, (_, a) => skin.tag[a] & DOOR_BIT);
const bodySkin = sub(skin, (_, a) => !(skin.tag[a] & DOOR_BIT));

/* ---------- Drawing parts: shapes with their colours on their points ---------- */

const C = { trim: hex('#2a2838'), black: hex('#14121b'), chrome: hex('#dcdaea'), steel: hex('#8e8aa3'), red: hex('#e0243c'), engine: hex('#c9263a'), brass: hex('#d9a441'), tyre: hex('#17151f'), white: hex('#f3f2f7'), amber: hex('#ff9d2e'), dark: hex('#211f2c'), lamp: hex('#fff3c4'), glass: hex('#5cc8e8'), rim: hex('#c9c4e6') };
/** A shape sharp where its faces meet over `crease` radians, smooth under it */
function crisp(p, f, crease) {
  const n = f.length / 3;
  const face = new Float32Array(n * 3);
  const at = new Map();
  const key = (v) => `${Math.round(p[v * 3] * 2e4)},${Math.round(p[v * 3 + 1] * 2e4)},${Math.round(p[v * 3 + 2] * 2e4)}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [f[i * 3] * 3, f[i * 3 + 1] * 3, f[i * 3 + 2] * 3];
    const [u, w] = [[0, 1, 2].map((k) => p[b + k] - p[a + k]), [0, 1, 2].map((k) => p[c + k] - p[a + k])];
    const q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...q);
    if (l < 1e-12) continue;
    face.set(q.map((v) => v / l), i * 3);
    for (let k = 0; k < 3; k++) {
      const id = key(f[i * 3 + k]);
      if (at.has(id)) at.get(id).push([i, l]);
      else at.set(id, [[i, l]]);
    }
  }
  const o = { p: [], n: [], f: [] };
  const least = Math.cos(crease);
  const had = new Map();
  for (let i = 0; i < n; i++) {
    if (!face[i * 3] && !face[i * 3 + 1] && !face[i * 3 + 2]) continue;
    for (let k = 0; k < 3; k++) {
      const v = f[i * 3 + k];
      const s = [0, 0, 0];
      for (const [j, l] of at.get(key(v))) {
        const dot = face[i * 3] * face[j * 3] + face[i * 3 + 1] * face[j * 3 + 1] + face[i * 3 + 2] * face[j * 3 + 2];
        if (dot >= least) for (let c = 0; c < 3; c++) s[c] += face[j * 3 + c] * l;
      }
      const l = Math.hypot(...s) || 1;
      const id = `${key(v)}|${s.map((q) => Math.round((q / l) * 100)).join()}`;
      let to = had.get(id);
      if (to === undefined) {
        had.set(id, (to = o.p.length / 3));
        o.p.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);
        o.n.push(s[0] / l, s[1] / l, s[2] / l);
      }
      o.f.push(to);
    }
  }
  return { p: Float32Array.from(o.p), n: Float32Array.from(o.n), f: Uint32Array.from(o.f) };
}
/** A set of coloured shapes; what crosses the car's middle is cut there (the game mirrors the half) */
class Kit {
  list = [];
  add(p, f, colour, { crease = 0.6, half = true, a = 255 } = {}) {
    let m = crisp(p, f, crease);
    let low = 9;
    for (let i = 2; i < m.p.length; i += 3) low = Math.min(low, m.p[i]);
    if (half && low < -1e-6) {
      const [c, side] = slice(m, Float32Array.from({ length: m.p.length / 3 }, (_, v) => m.p[v * 3 + 2]));
      m = sub(c, (t) => side[t]);
    }
    if (!m.f.length) return this;
    m.c = Uint8Array.from({ length: (m.p.length / 3) * 4 }, (_, i) => [...colour, a][i % 4]);
    this.list.push(m);
    return this;
  }
  geo(g, colour, o) {
    const f = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i);
    return this.add(g.attributes.position.array, f, colour, o);
  }
  /** A box with its corners taken off: its middle, its size, turned (about z, then y) */
  box([x, y, z], [w, h, d], colour, { bevel = 0.003, rz = 0, ry = 0, rx = 0, ...o } = {}) {
    const b = Math.min(bevel, w / 2.5, h / 2.5, d / 2.5);
    const s = new THREE.Shape([[-w / 2 + b, -h / 2], [w / 2 - b, -h / 2], [w / 2, -h / 2 + b], [w / 2, h / 2 - b], [w / 2 - b, h / 2], [-w / 2 + b, h / 2], [-w / 2, h / 2 - b], [-w / 2, -h / 2 + b]].map((q) => new THREE.Vector2(...q)));
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b * 0.999, bevelThickness: b, bevelOffset: -b * 0.999, bevelSegments: 1 }).translate(0, 0, -d / 2 + b);
    return this.geo(g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), colour, { crease: 0.3, ...o });
  }
  /** A round bar along points */
  tube(line, r, colour, { sides = 8, steps = (line.length - 1) * 5, closed = false, ...o } = {}) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.map((q) => new THREE.Vector3(...q)), closed), steps, r, sides, closed);
    return this.geo(g, colour, { crease: 1.2, ...o });
  }
  /** Turned about an axis along `dir` ('x', 'y' or 'z') through a point: [radius, along] */
  turned(rows, [x, y, z], dir, colour, { sides = 24, crease = 0.7, ...o } = {}) {
    const g = new THREE.LatheGeometry(rows.map((q) => new THREE.Vector2(Math.max(1e-4, q[0]), q[1])), sides);
    if (dir === 'x') g.rotateZ(-Math.PI / 2);
    if (dir === 'z') g.rotateX(Math.PI / 2);
    return this.geo(g.translate(x, y, z), colour, { crease, ...o });
  }
  /** A skin over rows of points */
  skin(rows, colour, { flip = false, ...o } = {}) {
    const w = rows[0].length;
    const f = [];
    for (let i = 0; i < rows.length - 1; i++)
      for (let k = 0; k < w - 1; k++) {
        const [a, b, c, d] = [i * w + k, i * w + k + 1, i * w + w + k + 1, i * w + w + k];
        f.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
      }
    return this.add(Float32Array.from(rows.flat(2)), Uint32Array.from(f), colour, o);
  }
  /** A plate cut to an outline [u, v]: `at(u, v, off)` where a point of it is, `deep` thick, its edges bevelled */
  plate(poly, at, deep, colour, { bevel = 0.003, back = false, ...o } = {}) {
    const inner = (k) => {
      // (each side brought in by k)
      const n = poly.length;
      const area = poly.reduce((s, q, i) => s + q[0] * poly[(i + 1) % n][1] - q[1] * poly[(i + 1) % n][0], 0);
      const e = Math.sign(area);
      return poly.map((b, i) => {
        const [a, c] = [poly[(i + n - 1) % n], poly[(i + 1) % n]];
        const nm = ([p, q]) => {
          const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
          const l = Math.hypot(dx, dy) || 1;
          return [(-dy / l) * e, (dx / l) * e];
        };
        const [m, w] = [nm([a, b]), nm([b, c])];
        const d = 1 + m[0] * w[0] + m[1] * w[1];
        return [b[0] + ((m[0] + w[0]) * k) / Math.max(0.5, d), b[1] + ((m[1] + w[1]) * k) / Math.max(0.5, d)];
      });
    };
    const top = inner(bevel);
    const n = poly.length;
    const rings = [poly.map((q) => at(...q, -deep)), poly.map((q) => at(...q, -bevel)), top.map((q) => at(...q, 0))];
    const p = rings.flat(2);
    const f = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) f.push(r * n + i, r * n + ((i + 1) % n), r * n + n + ((i + 1) % n), r * n + i, r * n + n + ((i + 1) % n), r * n + n + i);
    const tri = THREE.ShapeUtils.triangulateShape(top.map((q) => new THREE.Vector2(...q)), []);
    for (const t of tri) f.push(...t.map((v) => v + 2 * n));
    if (back) for (const t of tri) f.push(...[...t].reverse());
    // (turned to face the way `at` says out is)
    const [a, b, c] = tri[0].map((v) => rings[2][v]);
    const out = at(...top[0], 1).map((v, k) => v - rings[2][0][k]);
    const [u, w] = [b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k])];
    const side = (u[1] * w[2] - u[2] * w[1]) * out[0] + (u[2] * w[0] - u[0] * w[2]) * out[1] + (u[0] * w[1] - u[1] * w[0]) * out[2];
    const area = poly.reduce((s, q, i) => s + q[0] * poly[(i + 1) % n][1] - q[1] * poly[(i + 1) % n][0], 0);
    // (the triangulation follows the outline's own turn, the walls too)
    void area;
    if (side < 0) for (let i = 0; i < f.length; i += 3) [f[i], f[i + 1]] = [f[i + 1], f[i]];
    return this.add(Float32Array.from(p), Uint32Array.from(f), colour, { crease: 0.4, ...o });
  }
  one() {
    const [p, n, c, f] = [[], [], [], []];
    for (const m of this.list) {
      const o = p.length / 3;
      for (const v of m.p) p.push(v);
      for (const v of m.n) n.push(v);
      for (const v of m.c) c.push(v);
      for (const v of m.f) f.push(v + o);
    }
    return { p: Float32Array.from(p), n: Float32Array.from(n), c: Uint8Array.from(c), f: Uint32Array.from(f) };
  }
  /** Meshes of the tools' kind, in one colour */
  mesh(m, colour) {
    if (m.f.length) this.list.push({ p: m.p, n: m.n, f: m.f, c: Uint8Array.from({ length: (m.p.length / 3) * 4 }, (_, i) => [...colour, 255][i % 4]) });
    return this;
  }
}

/* ---------- The glass and its seals ---------- */

/** A pane over an outline on its sheet, `down` under it */
const pane = (poly, axes, h, down, tris) => {
  const q = sheet(poly, axes, h, down, 0.01);
  q.n = normals(q);
  return reduce(q, tris, 0.003, 0.2);
};
/** An outline walked in even steps, an open one's ends on the car's middle: [u, v] and which way is out of it */
function walk(poly, step, half) {
  const pts = poly.flatMap((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  });
  let line = pts;
  if (half) {
    const first = pts.findIndex((q, i) => q[0] > 0.004 && pts[(i + pts.length - 1) % pts.length][0] <= 0.004);
    line = [];
    for (let i = 0; i < pts.length && pts[(first + i) % pts.length][0] > 0.004; i++) line.push(pts[(first + i) % pts.length]);
    line.unshift([0, line[0][1]]);
    line.push([0, line.at(-1)[1]]);
  }
  const N = line.length;
  return line.map((b, i) => {
    const [a, c] = half ? [line[Math.max(0, i - 1)], line[Math.min(N - 1, i + 1)]] : [line[(i + N - 1) % N], line[(i + 1) % N]];
    let [x, y] = half && (i === 0 || i === N - 1) ? [0, 1] : [c[1] - a[1], a[0] - c[0]];
    const l = Math.hypot(x, y) || 1;
    [x, y] = [x / l, y / l];
    return inPoly(poly, b[0] + x * 0.003, b[1] + y * 0.003) > 0 ? [b, [-x, -y]] : [b, [x, y]];
  });
}
/** What a bead lies on: the finished skin's points by where they are, the highest near a spot */
function rider([u, v, w], use) {
  const cell = 0.006;
  const at = new Map();
  const { p, f } = skin;
  const id = (a, b) => Math.round(a / cell) * 4096 + Math.round(b / cell);
  for (let i = 0; i < f.length; i += 3) {
    const [a, b, c] = [f[i] * 3, f[i + 1] * 3, f[i + 2] * 3];
    if (!use(p[a], p[a + 1], p[a + 2])) continue;
    const long = Math.max(...[[a, b], [b, c], [a, c]].map(([q, r]) => Math.hypot(p[q + u] - p[r + u], p[q + v] - p[r + v])));
    const n = Math.ceil(long / 0.003) || 1;
    for (let s = 0; s <= n; s++)
      for (let t = 0; t <= n - s; t++) {
        const q = [0, 1, 2].map((k) => p[a + k] + ((p[b + k] - p[a + k]) * s + (p[c + k] - p[a + k]) * t) / n);
        const k = id(q[u], q[v]);
        at.set(k, Math.max(at.get(k) ?? -9, q[w]));
      }
  }
  return (a, b) => {
    let h = -9;
    for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) h = Math.max(h, at.get(id(a + i * cell, b + k * cell)) ?? -9);
    return h;
  };
}
/** A rubber bead round an opening: `rows` [out from its edge, up off the skin]; `part` which of its steps */
function bead(kit, poly, axes, h, ride, colour, { half = true, wide = 1, part = () => true, tuck = 0.012 } = {}) {
  const [u, v, w] = axes;
  const line = walk(poly, 0.014, half);
  const N = line.length;
  const rows = [[0.0115 * wide, -0.006], [0.01 * wide, 0.002], [0.002, 0.0035], [-0.007 * wide, 0.001], [-0.009 * wide, -tuck]].map(([o, up]) => {
    const at = line.map(([b, n]) => [half ? Math.max(0, b[0] + n[0] * o) : b[0] + n[0] * o, b[1] + n[1] * o]);
    let y = at.map(([a, b]) => {
      const [s, r] = [h(a, b), ride(a, b)];
      return r > -5 && Math.abs(r - s) < 0.03 ? Math.max(r, s) : s;
    });
    const nb = (i) => (half ? Math.max(0, Math.min(N - 1, i)) : (i + N) % N);
    y = y.map((_, i) => Math.max(y[nb(i - 1)], y[i], y[nb(i + 1)]));
    for (let k = 0; k < 6; k++) y = y.map((_, i) => (y[nb(i - 1)] + 2 * y[i] + y[nb(i + 1)]) / 4);
    return at.map(([a, b], i) => {
      const q = [0, 0, 0];
      q[u] = a;
      q[v] = b;
      q[w] = y[i] + up;
      return q;
    });
  });
  const runs = [];
  for (let i = 0; i < (half ? N - 1 : N); i++) {
    if (!part(line[i][0]) || !part(line[(i + 1) % N][0])) continue;
    if (runs.length && runs.at(-1).at(-1) === i) runs.at(-1).push(i + 1);
    else runs.push([i, i + 1]);
  }
  for (const run of runs) {
    const pts = run.map((i) => rows.map((r) => r[i % N]));
    // (facing out: told by its top)
    const [a, b, c] = [pts[0][1], pts[0][2], pts[1][1]];
    const [s, t] = [b.map((q, k) => q - a[k]), c.map((q, k) => q - a[k])];
    const nm = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
    kit.skin(pts, colour, { flip: nm[w] > 0, crease: 1 });
  }
  return rows;
}
const body = new Kit();
const door = new Kit();
const rideTop = rider([Z, X, Y], (x, y) => y > 0.42);
const rideSide = rider([X, Y, Z], (x, y, z) => z > 0.25);
bead(body, SCREEN, [Z, X, Y], lay.screen, rideTop, C.black, { wide: 1.3, tuck: 0.02 });
bead(body, BACK, [Z, X, Y], lay.back, rideTop, C.black, { wide: 1.2 });
const foot = ([x, y]) => y < 0.532 && x > -0.418 && x < 0.18;
bead(body, WINDOW, [X, Y, Z], lay.side, rideSide, C.black, { half: false, part: (q) => !foot(q) });
bead(door, WINDOW, [X, Y, Z], lay.side, rideSide, C.black, { half: false, part: foot });
const panes = { screen: pane(SCREEN, [Z, X, Y], lay.screen, 0.006, 500), deck: pane(BACK, [Z, X, Y], lay.back, 0.008, 300), side: pane(WINDOW, [X, Y, Z], lay.side, 0.006, 400) };
log('glass');

/* ---------- The edges the cuts leave ---------- */

/** Each open edge of a mesh joined to where `to` puts it (null: left) */
function edges(m, to, colour, kit) {
  const key = (v) => [0, 1, 2].map((k) => Math.round(m.p[v * 3 + k] * 1e5)).join();
  const once = new Map();
  for (let i = 0; i < m.f.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const [a, b] = [m.f[i + k], m.f[i + ((k + 1) % 3)]];
      const back = `${key(b)}|${key(a)}`;
      if (once.has(back)) once.delete(back);
      else once.set(`${key(a)}|${key(b)}`, [a, b]);
    }
  const [p, f] = [[], []];
  for (const [a, b] of once.values()) {
    const [A, B] = [a, b].map((v) => [m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]]);
    const [q, r] = [to(...A), to(...B)];
    if (!q || !r) continue;
    const o = p.length / 3;
    p.push(...A, ...B, ...q, ...r);
    f.push(o + 1, o, o + 2, o + 1, o + 2, o + 3);
  }
  if (f.length) kit.add(Float32Array.from(p), Uint32Array.from(f), colour, { crease: 0.8, half: false });
}
const by = (poly, a, b, d = 0.004) => Math.abs(inPoly(poly, a, b)) < d;
// The arches' lips, and dark in behind them
edges(bodySkin, (x, y, z) => (z > 0.27 && ARCHES.some((q) => by(q, x, y)) ? [x, y, Math.min(z, 0.35)] : null), C.black, body);
for (const [i, cx] of [FRONT, REAR].entries()) {
  const line = ARCHES[i].filter((q) => q[1] > -0.05);
  void cx;
  const [z0, z1] = [0.3, 0.46];
  body.skin([line.map(([x, y]) => [x, y, z1]), line.map(([x, y]) => [x, y, z0])], C.black, { crease: 1 });
  const mid = [cx, 0.2, z0];
  body.skin([line.map(([x, y]) => [x, y, z0]), line.map(() => mid)], C.black, { crease: 1 });
}
// The mouth's, the intake's and the tail's: in to where their panels are
edges(bodySkin, (x, y, z) => (x > 0.9 && (by(MOUTH, z, y) || by(INTAKE, z, y)) ? [x - 0.075, y, z] : null), C.dark, body);
edges(bodySkin, (x, y, z) => (x < -1 && by(TAIL, z, y) ? [x + 0.045, y, z] : null), C.dark, body);
// The bay's walls, and its floor
edges(bodySkin, (x, y, z) => (x > 0.35 && y > 0.4 && by(BAY, z, x) ? [x, 0.3, z] : null), C.dark, body);
body.plate(BAY.map(([z, x]) => [Math.max(0, z), x]).filter((q, i, a) => q[0] > 0 || i === 0 || a[i - 1][0] > 0 || a[(i + 1) % a.length][0] > 0), (z, x, o) => [x, 0.302 + o, z], 0.01, C.black, { bevel: 0.0001 });
// The doorway: the body's edge in, the door's in to its card; a lip of paint under the shut line
const at = (x, y, z) => z > 0.33 && by(DOOR, x, y);
edges(bodySkin, (x, y, z) => (at(x, y, z) ? [x, y, z - 0.05] : null), C.trim, body);

/* ---------- The door's card ---------- */

const side = (() => {
  // (the door's skin as a smooth curve, the card a hand's breadth in from it)
  const terms = (x, y) => [1, x, y, x * x, x * y, y * y];
  const M = Array.from({ length: 6 }, () => new Array(7).fill(0));
  const pts = [];
  for (let i = 0; i < doorSkin.p.length; i += 3) pts.push([doorSkin.p[i], doorSkin.p[i + 1], doorSkin.p[i + 2]]);
  for (const [x, y, z] of pts) terms(x, y).forEach((a, i) => (terms(x, y).forEach((b, k) => (M[i][k] += a * b)), (M[i][6] += a * z)));
  for (let i = 0; i < 6; i++) {
    let best = i;
    for (let k = i; k < 6; k++) if (Math.abs(M[k][i]) > Math.abs(M[best][i])) best = k;
    [M[i], M[best]] = [M[best], M[i]];
    for (let k = 0; k < 6; k++) if (k !== i) for (let w = M[k][i] / M[i][i], c = i; c < 7; c++) M[k][c] -= M[i][c] * w;
  }
  const fit = (x, y) => terms(x, y).reduce((t, a, i) => t + (a * M[i][6]) / M[i][i], 0);
  const back = pts.reduce((m, [x, y, z]) => Math.max(m, fit(x, y) - z), 0) + 0.03;
  log('the door is', (back * 1000).toFixed(0), 'thousandths deep');
  return (x, y) => fit(x, y) - back;
})();
const lined = new Kit();
lined.plate(DOOR, (x, y, o) => [x, y, side(x, y) - o], 0.004, C.trim, { bevel: 0.0001 });
edges(doorSkin, (x, y) => (by(DOOR, x, y) || by(WINDOW, x, y, 0.012) ? [x, y, side(x, y)] : null), C.trim, lined);
edges(bodySkin, (x, y, z) => {
  if (!at(x, y, z)) return null;
  const [gx, gy] = [inPoly(DOOR, x + 1e-3, y) - inPoly(DOOR, x - 1e-3, y), inPoly(DOOR, x, y + 1e-3) - inPoly(DOOR, x, y - 1e-3)];
  const l = Math.hypot(gx, gy) || 1;
  return [x + (gx / l) * 0.003, y + (gy / l) * 0.003, z - 0.002];
}, C.black, body);

/** Where the finished skin is, looking along an axis: its furthest out (`way` 1) or furthest back (-1), a hole's filled */
const probe = (axes, way, box, use) => {
  const m = way > 0 ? skin : { p: skin.p.map((v, i) => (i % 3 === axes[2] ? -v : v)), f: skin.f };
  const step = 0.005;
  let { h, nu, nv } = heights(m, axes, box, step, (x, y, z) => use(...[x, y, z].map((v, k) => (k === axes[2] ? v * way : v))));
  for (let it = 0; it < 200 && h.some((v) => v < -5); it++)
    h = h.map((v, k) => {
      if (v > -5) return v;
      const [a, b] = [(k / nv) | 0, k % nv];
      const near = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([i, j]) => (a + i >= 0 && a + i < nu && b + j >= 0 && b + j < nv ? h[(a + i) * nv + b + j] : -9)).filter((q) => q > -5);
      return near.length ? near.reduce((s, q) => s + q, 0) / near.length : v;
    });
  return (u, v) => way * h[Math.max(0, Math.min(nu - 1, Math.round((u - box[0]) / step))) * nv + Math.max(0, Math.min(nv - 1, Math.round((v - box[2]) / step)))];
};
const at3 = {
  nose: probe([Z, Y, X], 1, [0, 0.47, 0.06, 0.48], (x) => x > 0.95),
  tail: probe([Z, Y, X], -1, [0, 0.47, 0.2, 0.52], (x) => x < -1),
  side: probe([X, Y, Z], 1, [-1.2, 1.15, 0.1, 0.52], (x, y, z) => z > 0.3),
  top: probe([X, Z, Y], 1, [-1.2, 1.2, 0, 0.45], (x, y) => y > 0.4),
};
const made = parts({ nose: sheets[3], C, Kit, body, door, lay, at: at3, MOUTH, INTAKE, TAIL, BACK, R, HALF_W, S0, S1 });

/* ---------- Written ---------- */

const out = [];
const emit = (name, m, c) => m.f.length && out.push({ name, p: m.p, n: m.n, c: c ?? m.c, f: m.f });
for (const [name, m, kit] of [['body', bodySkin, body], ['door', doorSkin, door]]) {
  const pick = (test) => sub(m, (_, a) => test(m.tag[a]));
  const shade = (q) => Uint8Array.from({ length: q.tag.length * 4 }, (_, i) => (i % 4 < 3 && q.tag[i >> 2] & GROOVE ? 153 : 255));
  const paint = pick((t) => !(t & (STRIPE | BLACK)));
  emit(`${name}-paint`, paint, shade(paint));
  const stripe = pick((t) => t & STRIPE);
  emit(`${name}-stripe`, stripe, shade(stripe));
  const dark = pick((t) => t & BLACK);
  if (dark.f.length) kit.mesh(dark, C.black);
  emit(`${name}-trim`, kit.one());
}
emit('body-lining', lining(joined([bodySkin]), 0.014, (x, y) => x > -0.95 && x < 0.4 && y > 0.35, (x, y, z) => by(WINDOW, x, y, 0.012) || by(DOOR, x, y) || by(SCREEN, z, x) || by(BACK, z, x)));
emit('door-lining', lined.one());
for (const [k, g] of Object.entries(panes)) emit(`glass-${k}`, g);
for (const [k, kit] of Object.entries(made)) emit(k, kit.one());
write(OUT, out, 'scripts/street-gt.mjs');

/* ---------- The street's: the traffic's, the parked and the far ones' ---------- */

{
  // (black round the glass is on its skin there, in place of the seals)
  const round = (poly, a, b) => 0.011 - Math.abs(inPoly(poly, a, b));
  split((x, y, z) => (y > 0.45 ? Math.max(x > 0 && x < 0.36 ? round(SCREEN, z, x) : -1, x < -0.5 && x > -0.93 ? round(BACK, z, x) : -1, z > 0.25 ? round(WINDOW, x, y) : -1) : -1), BLACK);
  const marks = Uint8Array.from(tag, (t) => (t & BLACK ? 4 : t & STRIPE ? 3 : t & GROOVE ? 2 : 1));
  write(OUT.replace('.glb', '-street.glb'), street({ car, marks, C, Kit, at: at3, lay, nose: sheets[3], quarter: [SMOOTHED[1][0], sheets[1]], sheet, edges, by, ARCHES, MOUTH, INTAKE, TAIL, BAY, SCREEN, BACK, WINDOW, REAR, FRONT, R, WHEEL_Z, HALF_W, S0, S1 }), 'scripts/street-gt.mjs');
}

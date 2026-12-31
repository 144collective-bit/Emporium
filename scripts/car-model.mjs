// The Hyper Comet's model (docs/car-models-plan.md): the owner's Meshy mesh (3.86 million triangles, one piece, one
// picture) cut into what the game's own car is made of, and brought down to its size.
//
//   node --max-old-space-size=9000 scripts/car-model.mjs <mesh.fbx> <its colour .png> [out.glb]
//
// Two files: yours (out.glb), and the traffic's and the parked ones' beside it (out-street.glb): about 9,000 triangles
// with its wheels, in one piece, its glass solid with the driver drawn in it.
//
// The mesh isn't kept in the repository (170 MB): the owner's upload of 2026-12-30. Everything is worked out on the car's right
// half (z > 0) and mirrored by the game (carmesh.ts), so both sides are the same and the file is half the size.
// In car space, as carspec.ts: +x the front, y up from the ground, +z the right.
import fs from 'node:fs';
import sharp from 'sharp';
import { MeshoptSimplifier as Simplifier, MeshoptEncoder as Encoder } from 'meshoptimizer';

const [, , FBX, PNG, OUT = 'src/assets/models/hyper-comet.glb'] = process.argv;
const t0 = Date.now();
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
await Simplifier.ready;
await Encoder.ready;

/* ---------- Where things are, measured off the mesh (car space, before the roof's stretch) ---------- */

const K = 2.65 / 190.04;
/** The rear wheel's middle and radius; the front axle */
const REAR = [-0.826, 0.2185];
const FRONT = [0.71, 0.2185];
/** The windscreen's glass, on the middle of its black frame, seen from above: [z, x] */
const SCREEN = [[-0.02, 0.625], [0.1, 0.615], [0.2, 0.585], [0.3, 0.535], [0.37, 0.47], [0.385, 0.43], [0.365, 0.36], [0.328, 0.25], [0.29, 0.13], [0.28, 0.118], [0.15, 0.135], [-0.02, 0.145]];
/** The openings over the engine, from above */
const DECK = [[0.07, -0.425], [0.125, -0.29], [0.22, -0.29], [0.25, -0.45], [0.07, -0.46]];
/** The side window's opening seen from the side: [x, y] */
const SIDE = [[-0.245, 0.606], [-0.2, 0.613], [-0.1, 0.622], [-0.04, 0.623], [0.05, 0.612], [0.12, 0.592], [0.2, 0.553], [0.28, 0.505], [0.33, 0.468], [0.35, 0.452], [0.28, 0.446], [0.17, 0.452], [0, 0.465], [-0.15, 0.481], [-0.245, 0.491]];
/** The door along the mesh's own shut lines, its top just over the window's foot */
const DOOR = [[0.312, 0.117], [0.342, 0.21], [0.388, 0.33], [0.426, 0.442], [0.36, 0.4535], [0.28, 0.455], [0.17, 0.462], [0, 0.476], [-0.15, 0.493], [-0.272, 0.507], [-0.283, 0.42], [-0.262, 0.362], [-0.12, 0.157]];
/** The roof raised for him to sit under: 0.06 at its top, from the window's foot up */
const raise = (y) => (y > 0.44 ? y + 0.06 * Math.pow((y - 0.44) / 0.24, 1.4) : y);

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
const { data: tex, info } = await sharp(PNG).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const RP = src.attributes.position.array;
const RU = src.attributes.uv.array;
const corners = RP.length / 3;
log('read', corners / 3, 'triangles');

// Welded by position, each vertex its picture's mean colour; every corner's in one pass
const cap = 1 << 23;
const table = new Int32Array(cap).fill(-1);
let P = new Float32Array(corners);
let C = new Float32Array(corners);
const hits = new Uint8Array(corners);
let F = new Uint32Array(corners);
let nv = 0;
{
  const bits = new Int32Array(RP.buffer, RP.byteOffset, RP.length);
  const at = new Uint32Array(corners);
  for (let i = 0; i < corners; i++) {
    let h = Math.imul(bits[i * 3], 73856093) ^ Math.imul(bits[i * 3 + 1], 19349663) ^ Math.imul(bits[i * 3 + 2], 83492791);
    h = (h ^ (h >>> 13)) & (cap - 1);
    let v;
    for (; ; h = (h + 1) & (cap - 1)) {
      v = table[h];
      if (v < 0) {
        v = table[h] = nv++;
        at[v] = i;
        break;
      }
      const j = at[v];
      if (bits[j * 3] === bits[i * 3] && bits[j * 3 + 1] === bits[i * 3 + 1] && bits[j * 3 + 2] === bits[i * 3 + 2]) break;
    }
    F[i] = v;
    const tx = Math.min(info.width - 1, Math.max(0, Math.floor(RU[i * 2] * info.width)));
    const ty = Math.min(info.height - 1, Math.max(0, Math.floor((1 - RU[i * 2 + 1]) * info.height)));
    const t = (ty * info.width + tx) * 3;
    for (let c = 0; c < 3; c++) C[v * 3 + c] += tex[t + c] / 255;
    hits[v]++;
  }
  for (let v = 0; v < nv; v++) {
    const i = at[v];
    P[v * 3] = -(RP[i * 3] + 0.155) * K;
    P[v * 3 + 1] = (RP[i * 3 + 1] + 24.524) * K;
    P[v * 3 + 2] = -(RP[i * 3 + 2] - 0.075) * K;
    for (let c = 0; c < 3; c++) C[v * 3 + c] /= hits[v];
  }
}
P = P.slice(0, nv * 3);
C = C.slice(0, nv * 3);
log('welded', nv);

/* ---------- Tools: a mesh is { p, c, f } with fields per vertex ---------- */

/** Only the triangles `keep` says, their vertices packed; `extra` per-vertex arrays (of `w` numbers) go along */
function sub(m, keep) {
  const map = new Int32Array(m.p.length / 3).fill(-1);
  const f = [];
  let n = 0;
  for (let i = 0; i < m.f.length; i += 3) {
    if (!keep(i / 3, m.f[i], m.f[i + 1], m.f[i + 2])) continue;
    for (let k = 0; k < 3; k++) {
      const v = m.f[i + k];
      if (map[v] < 0) map[v] = n++;
      f.push(map[v]);
    }
  }
  const out = { f: Uint32Array.from(f) };
  for (const key of Object.keys(m)) {
    if (key === 'f') continue;
    const w = m[key].length / map.length;
    const a = new Float32Array(n * w);
    for (let v = 0; v < map.length; v++) if (map[v] >= 0) for (let c = 0; c < w; c++) a[map[v] * w + c] = m[key][v * w + c];
    out[key] = a;
  }
  return out;
}
/** Cut every triangle a field (one number a vertex) changes sign in, along its zero line */
function slice(m, field) {
  const n = m.p.length / 3;
  const keys = Object.keys(m).filter((k) => k !== 'f');
  const width = Object.fromEntries(keys.map((k) => [k, m[k].length / n]));
  const more = Object.fromEntries(keys.map((k) => [k, []]));
  const d = Float32Array.from(field, (x) => (Math.abs(x) < 1e-6 ? 1e-6 : x));
  const mids = new Map();
  let next = n;
  const mid = (a, b) => {
    const id = a < b ? a * n + b : b * n + a;
    let v = mids.get(id);
    if (v === undefined) {
      const t = d[a] / (d[a] - d[b]);
      for (const k of keys) for (let c = 0; c < width[k]; c++) more[k].push(m[k][a * width[k] + c] * (1 - t) + m[k][b * width[k] + c] * t);
      mids.set(id, (v = next++));
    }
    return v;
  };
  const f = [];
  const side = [];
  for (let i = 0; i < m.f.length; i += 3) {
    const t = [m.f[i], m.f[i + 1], m.f[i + 2]];
    const s = t.map((v) => d[v] > 0);
    if (s[0] === s[1] && s[1] === s[2]) {
      f.push(...t);
      side.push(s[0]);
      continue;
    }
    const k = s[0] === s[1] ? 2 : s[0] === s[2] ? 1 : 0;
    const [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]];
    const ab = mid(a, b);
    const ac = mid(a, c);
    f.push(a, ab, ac, ab, b, c, ab, c, ac);
    side.push(s[k], !s[k], !s[k]);
  }
  const out = { f: Uint32Array.from(f) };
  for (const k of keys) {
    out[k] = new Float32Array(m[k].length + more[k].length);
    out[k].set(m[k]);
    out[k].set(more[k], m[k].length);
  }
  return [out, side];
}
/** Smooth a per-vertex field over the mesh's edges */
function smooth(m, a, w, times) {
  const n = m.p.length / 3;
  let from = Float32Array.from(a);
  const count = new Float32Array(n);
  for (let i = 0; i < m.f.length; i++) count[m.f[i]] += 2;
  for (let r = 0; r < times; r++) {
    const to = new Float32Array(n * w);
    for (let i = 0; i < m.f.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const v = m.f[i + k];
        const x = m.f[i + ((k + 1) % 3)];
        const y = m.f[i + ((k + 2) % 3)];
        for (let c = 0; c < w; c++) to[v * w + c] += from[x * w + c] + from[y * w + c];
      }
    for (let v = 0; v < n; v++) for (let c = 0; c < w; c++) to[v * w + c] = count[v] ? 0.5 * from[v * w + c] + (0.5 * to[v * w + c]) / count[v] : from[v * w + c];
    from = to;
  }
  return from;
}
function normals(m) {
  const a = new Float32Array(m.p.length);
  const { p, f } = m;
  for (let i = 0; i < f.length; i += 3) {
    const [x, y, z] = [f[i] * 3, f[i + 1] * 3, f[i + 2] * 3];
    const [ux, uy, uz, vx, vy, vz] = [p[y] - p[x], p[y + 1] - p[x + 1], p[y + 2] - p[x + 2], p[z] - p[x], p[z + 1] - p[x + 1], p[z + 2] - p[x + 2]];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const v of [x, y, z]) for (let c = 0; c < 3; c++) a[v + c] += n[c];
  }
  return unit(a);
}
function unit(a) {
  for (let i = 0; i < a.length; i += 3) {
    const l = Math.hypot(a[i], a[i + 1], a[i + 2]) || 1;
    a[i] /= l;
    a[i + 1] /= l;
    a[i + 2] /= l;
  }
  return a;
}
/** How far inside a polygon a point is (negative outside) */
function inPoly(poly, x, y) {
  let inside = false;
  let best = 1e9;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  }
  return inside ? best : -best;
}
/** Bring a mesh down to about `tris`, its normals, seams between colours and edges kept */
function reduce(m, tris, error = 0.01, weight = 0.35, across = false) {
  if (across) {
    // (a strip of the other half with it, so its middle isn't an edge to pull back from; cut off again after)
    const n = m.p.length / 3;
    const map = new Map();
    const strip = [];
    for (let i = 0; i < m.f.length; i += 3) {
      const t = [m.f[i], m.f[i + 1], m.f[i + 2]];
      if (t.some((v) => m.p[v * 3 + 2] > 0.05)) continue;
      const [a, b, c] = t.map((v) => (m.p[v * 3 + 2] === 0 ? v : (map.has(v) || map.set(v, n + map.size), map.get(v))));
      strip.push(a, c, b);
    }
    const both = { f: Uint32Array.from([...m.f, ...strip]) };
    for (const k of Object.keys(m)) {
      if (k === 'f') continue;
      const w = m[k].length / n;
      both[k] = new Float32Array((n + map.size) * w);
      both[k].set(m[k]);
      for (const [v, to] of map) for (let c = 0; c < w; c++) both[k][to * w + c] = m[k][v * w + c] * (c === 2 && (k === 'p' || k === 'n') ? -1 : 1);
    }
    const r = reduce(both, tris, error, weight);
    const [cutR, side] = slice(r, Float32Array.from({ length: r.p.length / 3 }, (_, v) => r.p[v * 3 + 2] + 1e-5));
    const half = sub(cutR, (t) => side[t]);
    for (let i = 2; i < half.p.length; i += 3) if (half.p[i] < 2e-5) half.p[i] = half.n[i] = 0;
    return half;
  }
  const [f, err] = Simplifier.simplifyWithAttributes(m.f, m.p, 3, m.n, 3, [weight, weight, weight], null, tris * 3, error, []);
  const out = sub({ ...m, f }, () => true);
  log('  reduced', m.f.length / 3, 'to', out.f.length / 3, 'error', err.toFixed(4));
  return out;
}

/* ---------- The wheel: the rear right one, a piece of its own in the mesh ---------- */

const whole = { p: P, c: C, f: F };
const parent = new Int32Array(nv).map((_, i) => i);
const find = (x) => {
  while (parent[x] !== x) x = parent[x] = parent[parent[x]];
  return x;
};
for (let i = 0; i < F.length; i += 3) {
  const a = find(F[i]);
  parent[find(F[i + 1])] = a;
  parent[find(F[i + 2])] = a;
}
const main = (() => {
  const n = new Map();
  for (let i = 0; i < F.length; i += 3) n.set(find(F[i]), (n.get(find(F[i])) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0][0];
})();
const wheelPart = sub(whole, (_, a) => find(a) !== main && P[a * 3] < 0 && P[a * 3 + 2] > 0.3 && Math.hypot(P[a * 3] - REAR[0], P[a * 3 + 1] - REAR[1]) < 0.25);
log('wheel', wheelPart.f.length / 3);

/* ---------- The body's right half, less the wheels ---------- */

const inFront = (x, y, z) => z > 0.25 && ((Math.hypot(x - FRONT[0], y - FRONT[1]) < 0.2235 && x < 0.888) || Math.hypot(x - REAR[0], y - REAR[1]) < 0.19);
let body = sub(whole, (_, a, b, c) => {
  if (find(a) !== main) return false;
  let z = 0;
  let wheel = 0;
  for (const v of [a, b, c]) {
    z = Math.max(z, P[v * 3 + 2]);
    if (inFront(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])) wheel++;
  }
  return z > 0 && wheel < 2;
});
{
  // (cut clean along the middle, and laid on it)
  const n = body.p.length / 3;
  const [m, side] = slice(body, Float32Array.from({ length: n }, (_, v) => body.p[v * 3 + 2]));
  body = sub(m, (t) => side[t]);
}
log('half', body.f.length / 3);

/* ---------- The glass: skins stretched over each opening from its frame ---------- */

/**
 * A pane over an opening drawn as `poly` in the plane (u, v), standing on the surface round it (the furthest out along
 * w). `[u, v, w]` are which axes; `inset` how far under its frame it sits, `bow` how much it's blown outward
 */
function membrane(poly, [u, v, w], step, inset, bow = 0) {
  const us = poly.map((q) => q[0]);
  const vs = poly.map((q) => q[1]);
  // (drawn past the car's middle, where it's its own mirror: the grid starts there)
  const lo = [u === 2 ? Math.max(0, Math.min(...us)) : Math.min(...us), Math.min(...vs)];
  const nu = Math.ceil((Math.max(...us) - lo[0]) / step) + 1;
  const nx = Math.ceil((Math.max(...vs) - lo[1]) / step) + 1;
  const high = new Float32Array(nu * nx).fill(-9);
  for (let i = 0; i < body.p.length; i += 3) {
    const a = Math.round((body.p[i + u] - lo[0]) / step);
    const b = Math.round((body.p[i + v] - lo[1]) / step);
    // (the wing mirror stands over the side window: not its frame)
    if (w === 2 && body.p[i + 2] > 0.44 && body.p[i + 1] > 0.44) continue;
    if (a >= 0 && b >= 0 && a < nu && b < nx) high[a * nx + b] = Math.max(high[a * nx + b], body.p[i + w]);
  }
  const inside = new Float32Array(nu * nx);
  for (let a = 0; a < nu; a++) for (let b = 0; b < nx; b++) inside[a * nx + b] = inPoly(poly, lo[0] + a * step, lo[1] + b * step);
  // The rim: the surface along the outline, its odd ones out left out (a running median)
  const rim = [];
  for (let i = 0; i < poly.length; i++) {
    const [p, q] = [poly[i], poly[(i + 1) % poly.length]];
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
    for (let k = 0; k < n; k++) {
      const x = [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n];
      if (u === 2 && x[0] < 0) continue;
      let h = -9;
      const a = Math.round((x[0] - lo[0]) / step);
      const b = Math.round((x[1] - lo[1]) / step);
      for (let da = -2; da <= 2; da++) for (let db = -2; db <= 2; db++) if (a + da >= 0 && b + db >= 0 && a + da < nu && b + db < nx) h = Math.max(h, high[(a + da) * nx + b + db]);
      rim.push([...x, h]);
    }
  }
  const good = rim.map((r, i) => {
    const near = Array.from({ length: 25 }, (_, k) => rim[(i + k - 12 + rim.length) % rim.length][2]).filter((h) => h > -5).sort((a, b) => a - b);
    return [r[0], r[1], near[near.length >> 1]];
  });
  // Stretched flat over the rest (Laplace, the rim held)
  const h = new Float32Array(nu * nx);
  const held = new Uint8Array(nu * nx);
  for (let a = 0; a < nu; a++)
    for (let b = 0; b < nx; b++) {
      const i = a * nx + b;
      if (inside[i] > step) {
        h[i] = good.reduce((s, r) => s + r[2], 0) / good.length;
        continue;
      }
      let best = 1e9;
      for (const r of good) {
        const d = Math.hypot(r[0] - lo[0] - a * step, r[1] - lo[1] - b * step);
        if (d < best) (best = d), (h[i] = r[2]);
      }
      held[i] = inside[i] <= step ? 1 : 0;
    }
  for (let it = 0; it < 3000; it++)
    for (let a = 0; a < nu; a++)
      for (let b = 1; b < nx - 1; b++) {
        const i = a * nx + b;
        // (over-relaxed; at the car's middle it's its own mirror)
        if (!held[i]) h[i] += 1.8 * ((h[(a ? a - 1 : a + 1) * nx + b] + h[Math.min(nu - 1, a + 1) * nx + b] + h[i - 1] + h[i + 1] + bow * step * step) / 4 - h[i]);
      }
  const p = new Float32Array(nu * nx * 3);
  const f = [];
  for (let a = 0; a < nu; a++)
    for (let b = 0; b < nx; b++) {
      const i = a * nx + b;
      p[i * 3 + u] = lo[0] + a * step;
      p[i * 3 + v] = lo[1] + b * step;
      p[i * 3 + w] = h[i] - inset;
      if (a < nu - 1 && b < nx - 1) f.push(i, i + 1, i + nx, i + 1, i + nx + 1, i + nx);
    }
  let m = { p, f: Uint32Array.from(f) };
  const [cutM, side] = slice(m, inside);
  m = sub(cutM, (t) => side[t]);
  if (u === 2) {
    const [c2, s2] = slice(m, Float32Array.from({ length: m.p.length / 3 }, (_, i) => m.p[i * 3 + 2] + 1e-5));
    m = sub(c2, (t) => s2[t]);
  }
  // (facing out)
  const nrm = normals(m);
  let s = 0;
  for (let i = w; i < nrm.length; i += 3) s += nrm[i];
  if (s < 0) for (let i = 0; i < m.f.length; i += 3) [m.f[i], m.f[i + 1]] = [m.f[i + 1], m.f[i]];
  return m;
}
const glass = { screen: membrane(SCREEN, [2, 0, 1], 0.004, 0.004, 1.1), deck: membrane(DECK, [2, 0, 1], 0.004, 0.012), side: membrane(SIDE, [0, 1, 2], 0.004, 0.004, 0.5) };
log('glass', Object.values(glass).map((g) => g.f.length / 3).join(' '));

/* ---------- Dark panels where the mesh is open: the front arch, behind the nose's and the tail's vents, behind the seats ---------- */

const panels = (() => {
  const p = [];
  const f = [];
  /** A flat panel across the car at x, its outline [z, y], facing `way` along x */
  const wall = (x, pts, way) => {
    const o = p.length / 3;
    for (const [z, y] of pts) p.push(x, y, z);
    for (let i = 1; i < pts.length - 1; i++) f.push(o, o + (way > 0 ? i + 1 : i), o + (way > 0 ? i : i + 1));
  };
  wall(1.0, [[0, 0.07], [0.44, 0.07], [0.44, 0.28], [0.3, 0.34], [0, 0.37]], 1);
  wall(-1.05, [[0, 0.07], [0.42, 0.09], [0.45, 0.43], [0, 0.44]], -1);
  wall(-0.43, [[0, 0.1], [0.45, 0.1], [0.45, 0.44], [0.33, 0.52], [0.27, 0.6], [0, 0.6]], 1);
  // The front arch's liner: over the wheel and its inner wall
  const [R, Z0, Z1, N] = [0.234, 0.31, 0.505, 14];
  const o = p.length / 3;
  for (let i = 0; i <= N; i++) {
    const a = -0.55 + ((Math.PI + 1.1) * i) / N;
    for (const z of [Z0, Z1]) p.push(FRONT[0] + Math.cos(a) * R, FRONT[1] + Math.sin(a) * R, z);
    if (i < N) f.push(o + i * 2, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 3);
  }
  // The dash's top: from over the dash forward to the windscreen's foot, so nothing under the bonnet shows through it
  {
    const g = glass.screen.p;
    const foot = new Map();
    for (let i = 0; i < g.length; i += 3) {
      const k = Math.round(g[i + 2] / 0.02);
      if (!foot.has(k) || g[i] > foot.get(k)[0]) foot.set(k, [g[i], g[i + 1]]);
    }
    const line = [...foot].sort((a, b) => a[0] - b[0]).filter(([, q]) => q[0] > 0.3);
    const o2 = p.length / 3;
    line.forEach(([k, [x, y]], i) => {
      const z = k * 0.02;
      p.push(0.28, 0.375, z, 0.36, 0.398, z, x - 0.004, y - 0.006, z);
      if (i) for (let q = 0; q < 2; q++) f.push(o2 + i * 3 - 3 + q, o2 + i * 3 + q, o2 + i * 3 - 2 + q, o2 + i * 3 + q, o2 + i * 3 + 1 + q, o2 + i * 3 - 2 + q);
    });
  }
  const c = p.length / 3;
  p.push(FRONT[0], FRONT[1], Z0);
  for (let i = 0; i < N; i++) f.push(c, o + i * 2, o + i * 2 + 2);
  f.push(c, o + N * 2, o);
  const m = { p: Float32Array.from(p), f: Uint32Array.from(f) };
  m.n = normals(m);
  return m;
})();

/* ---------- What's seen from outside with the glass in ---------- */

{
  // The mesh's own cabin goes (the game's has a wheel that turns, gauges and a seat for him): what's under the roof and
  // the glass, behind the side glass, or behind the door's skin
  const CABIN = [[-0.02, 0.625], [0.2, 0.585], [0.3, 0.535], [0.37, 0.47], [0.385, 0.43], [0.36, 0.33], [0.28, 0.1], [0.27, -0.2], [0.255, -0.42], [-0.02, -0.42]];
  const S = 0.01;
  const top = new Map();
  const out = new Map();
  const id = (a, b) => Math.round(a / S) * 1000 + Math.round(b / S);
  const up = (map, k, x) => map.set(k, Math.max(map.get(k) ?? -9, x));
  for (const m of [body, ...Object.values(glass)])
    for (let i = 0; i < m.p.length; i += 3) {
      const [x, y, z] = [m.p[i], m.p[i + 1], m.p[i + 2]];
      up(top, id(x, z), y);
      if (!(y > 0.44 && z > 0.44)) up(out, id(x, y), z);
    }
  const { p } = body;
  const inside = Uint8Array.from({ length: p.length / 3 }, (_, v) => {
    const [x, y, z] = [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]];
    if (x < -0.42 || x > 0.63) return 0;
    if (inPoly(CABIN, z, x) > 0 && y < top.get(id(x, z)) - 0.035) return 1;
    if (z < 0.44 && inPoly(SIDE, x, y) > 0.012 && z < out.get(id(x, y)) - 0.02) return 1;
    return x > -0.27 && x < 0.43 && y > 0.1 && y < 0.435 && z < out.get(id(x, y)) - 0.04 ? 1 : 0;
  });
  body = sub(body, (_, a, b, c) => inside[a] + inside[b] + inside[c] < 2);
  log('less its cabin', body.f.length / 3);
}
body.n = normals(body);
{
  // Line of sight: the whole car (its other half mirrored, the glass and the panels in) drawn as points into a depth
  // picture from every way round it, and none from underneath; a point's seen where it's the nearest and faces you
  const PX = 0.003;
  const dense = (m) => {
    // (big flat triangles as points a pixel apart)
    const q = [];
    for (let i = 0; i < m.f.length; i += 3) {
      const [a, b, c] = [m.f[i] * 3, m.f[i + 1] * 3, m.f[i + 2] * 3];
      const long = Math.max(...[[a, b], [b, c], [a, c]].map(([u, v]) => Math.hypot(m.p[u] - m.p[v], m.p[u + 1] - m.p[v + 1], m.p[u + 2] - m.p[v + 2])));
      const n = Math.ceil(long / (PX * 0.7));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) for (let k = 0; k < 3; k++) q.push(m.p[a + k] + ((m.p[b + k] - m.p[a + k]) * u + (m.p[c + k] - m.p[a + k]) * v) / n);
    }
    return Float32Array.from(q);
  };
  const { p, n, f } = body;
  const mids = new Float32Array(f.length);
  for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k++) mids[i + k] = (p[f[i] * 3 + k] + p[f[i + 1] * 3 + k] + p[f[i + 2] * 3 + k]) / 3;
  const clouds = [p, mids, ...Object.values(glass).map(dense), dense(panels)];
  const W = Math.ceil(3.1 / PX);
  const depth = new Float32Array(W * W);
  const count = new Uint8Array(p.length / 3);
  const N = 170;
  let looks = 0;
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    if (y < -0.12) continue;
    looks++;
    const r = Math.sqrt(1 - y * y);
    const D = [Math.cos(i * 2.399963) * r, y, Math.sin(i * 2.399963) * r];
    const l = Math.hypot(D[0], D[2]) || 1;
    const U = [D[2] / l, 0, -D[0] / l];
    const V = [D[1] * U[2] - D[2] * U[1], D[2] * U[0] - D[0] * U[2], D[0] * U[1] - D[1] * U[0]];
    depth.fill(-9);
    for (const q of clouds)
      for (let j = 0; j < q.length; j += 3)
        for (const s of [1, -1]) {
          const z = q[j + 2] * s;
          const o = (((q[j] * U[0] + z * U[2]) / PX + W / 2) | 0) + (((q[j] * V[0] + (q[j + 1] - 0.35) * V[1] + z * V[2]) / PX + W / 2) | 0) * W;
          const d = q[j] * D[0] + q[j + 1] * D[1] + z * D[2];
          if (d > depth[o]) depth[o] = d;
        }
    for (let v = 0; v < count.length; v++) {
      const j = v * 3;
      if (count[v] > 200 || n[j] * D[0] + n[j + 1] * D[1] + n[j + 2] * D[2] < 0.05) continue;
      const o = (((p[j] * U[0] + p[j + 2] * U[2]) / PX + W / 2) | 0) + (((p[j] * V[0] + (p[j + 1] - 0.35) * V[1] + p[j + 2] * V[2]) / PX + W / 2) | 0) * W;
      if (p[j] * D[0] + p[j + 1] * D[1] + p[j + 2] * D[2] > depth[o] - 0.005) count[v]++;
    }
  }
  // (what's glimpsed from one way only, through a crack, goes; the holes that leaves in what stays are closed by a blur)
  const seen = smooth(body, Float32Array.from(count, (c) => Math.min(1, c / 3)), 1, 6);
  const before = f.length / 3;
  body = sub(body, (_, a, b, c) => seen[a] + seen[b] + seen[c] > 0.75);
  log('seen from', looks, 'ways round:', body.f.length / 3, 'of', before);
}
/** Drop loose scraps under `least` triangles */
function noScraps(m, least) {
  const par = new Int32Array(m.p.length / 3).map((_, i) => i);
  const root = (x) => {
    while (par[x] !== x) x = par[x] = par[par[x]];
    return x;
  };
  for (let i = 0; i < m.f.length; i += 3) {
    par[root(m.f[i + 1])] = root(m.f[i]);
    par[root(m.f[i + 2])] = root(m.f[i]);
  }
  const n = new Map();
  for (let i = 0; i < m.f.length; i += 3) n.set(root(m.f[i]), (n.get(root(m.f[i])) ?? 0) + 1);
  return sub(m, (_, a) => n.get(root(a)) >= least);
}
body = noScraps(body, 1500);
log('no scraps', body.f.length / 3);

/* ---------- Paint or trim, cut along a smooth line; the lamps; the door; the wing ---------- */

const red = (m, times) => {
  const n = m.p.length / 3;
  return smooth(m, Float32Array.from({ length: n }, (_, v) => {
    const [r, g, b] = [m.c[v * 3], m.c[v * 3 + 1], m.c[v * 3 + 2]];
    return Math.max(-1, Math.min(1, ((r - Math.max(g, b)) / Math.max(r, 0.12) - 0.55) * 4));
  }), 1, times);
};
// The normals: the smoothed surface's, so the cartoon's bands run clean
{
  // (the trim's woven bumps ironed out, the paint's edges kept; the cut down the middle stays on the middle)
  const mid = Float32Array.from({ length: body.p.length / 3 }, (_, v) => (body.p[v * 3 + 2] < 1e-5 ? 1 : 0));
  const r = red(body, 8);
  const [a, b] = [smooth(body, body.p, 3, 2), smooth(body, body.p, 3, 10)];
  body.p = a.map((x, i) => x + (b[i] - x) * Math.max(0, Math.min(1, 0.4 - r[(i / 3) | 0])));
  mid.forEach((on, v) => on && (body.p[v * 3 + 2] = 0));
}
body.n = unit(smooth(body, normals(body), 3, 6));
/** The middle's points on the middle, facing neither side: the two halves meet */
const meet = (m) => {
  for (let i = 2; i < m.p.length; i += 3) if (m.p[i] < 0.0004) (m.p[i] = 0), (m.n[i] = 0);
  return m;
};
meet(body);
/** Cut `m` by a field and mark each triangle with which side it's on, over the marks it has */
const parts = { m: body, tag: new Uint8Array(body.f.length / 3) };
function split(field, bit, only) {
  const n = parts.m.p.length / 3;
  // (each triangle's marks carried through the cut by a vertex-free walk: the cut keeps the triangles' order)
  const d = Float32Array.from({ length: n }, (_, v) => field(v, parts.m));
  const old = parts.m;
  const oldTag = parts.tag;
  const [m, side] = slice(old, d);
  const tag = new Uint8Array(m.f.length / 3);
  let j = 0;
  const pos = (v) => (Math.abs(d[v]) < 1e-6 ? true : d[v] > 0);
  for (let i = 0; i < old.f.length / 3; i++) {
    const s = [pos(old.f[i * 3]), pos(old.f[i * 3 + 1]), pos(old.f[i * 3 + 2])];
    const k = s[0] === s[1] && s[1] === s[2] ? 1 : 3;
    for (let e = 0; e < k; e++, j++) tag[j] = oldTag[i] | (side[j] && (!only || only(oldTag[i])) ? bit : 0);
  }
  parts.m = m;
  parts.tag = tag;
}
const PAINT = 1;
const HEAD = 2;
const DOOR_BIT = 8;
const WING = 16;
const BLACK = 32;
/** A panel's shut line: a darker shade of the car's own paint, never a black strip (the owner's call) */
const GROOVE = 64;
/** What's inside the cabin: behind the street car's solid glass */
const INSIDE = 128;
{
  const r = red(body, 14);
  parts.m.wide = red(body, 70);
  split((v) => r[v], PAINT);
  // (what's thin and dark in the middle of paint)
  split((v) => parts.m.wide[v] + 0.05, GROOVE, (t) => !(t & PAINT));
  parts.tag = parts.tag.map((t) => (t & GROOVE ? t | PAINT : t));
  const lum = smooth(parts.m, Float32Array.from({ length: parts.m.p.length / 3 }, (_, v) => {
    const c = parts.m.c;
    return (c[v * 3] + c[v * 3 + 1] + c[v * 3 + 2]) / 3;
  }), 1, 6);
  // The headlamps' slashes: what's bright by the nose
  const p = () => parts.m.p;
  split((v) => (p()[v * 3] > 0.95 && p()[v * 3 + 1] > 0.19 && p()[v * 3 + 1] < 0.38 && p()[v * 3 + 2] > 0.2 ? lum[v] - 0.36 : -1), HEAD);
}
{
  const p = () => parts.m.p;
  const n = () => parts.m.n;
  // (nor is what's under the roof or the glass: the ceiling, the mirror, the windscreen's foot)
  const top = new Map();
  const col = (x, z) => Math.round(x / 0.012) * 1000 + Math.round(z / 0.012);
  for (const m of [parts.m, glass.screen, glass.deck])
    for (let i = 0; i < m.p.length; i += 3) top.set(col(m.p[i], m.p[i + 2]), Math.max(top.get(col(m.p[i], m.p[i + 2])) ?? -9, m.p[i + 1]));
  // (the insides of its walls round the cabin aren't paint)
  for (let t = 0; t < parts.tag.length; t++) {
    const v = parts.m.f[t * 3] * 3;
    const [x, y, z] = [p()[v], p()[v + 1], p()[v + 2]];
    const up = Math.max(0, y - 0.42);
    const under = x > -0.36 && x < 0.6 && z < 0.4 && y > 0.36 && y < (top.get(col(x, z)) ?? -9) - 0.012;
    if (under) parts.tag[t] = (parts.tag[t] & ~(PAINT | GROOVE)) | INSIDE;
    else if (x > -0.44 && x < 0.6 && z < 0.42 && y > 0.43 && n()[v + 2] * z + n()[v + 1] * up < 0) parts.tag[t] = (parts.tag[t] & ~(PAINT | GROOVE)) | INSIDE;
    // (the crease down the middle of its roof is the car's colour: no black line there)
    else if (n()[v + 1] > 0.4 && y > 0.6 && z < 0.06 && x > -0.4 && x < 0.07) parts.tag[t] |= PAINT;
  }
  // The door and the mirror on it
  split((v) => {
    const [x, y, z] = [p()[v * 3], p()[v * 3 + 1], p()[v * 3 + 2]];
    const mirror = Math.min(z - 0.445, x - 0.14, 0.37 - x, y - 0.39, 0.6 - y);
    return Math.max(z > 0.34 ? inPoly(DOOR, x, y) : -0.02, mirror);
  }, DOOR_BIT);
  // The wing: over the deck at the tail, its posts cut where they stand
  split((v) => {
    const [x, y] = [p()[v * 3], p()[v * 3 + 1]];
    return Math.min(y - (0.515 + Math.max(0, x + 1.2) * 0.02), -0.9 - x);
  }, WING);
  // The windows' black frames, darker than the rest of the trim
  const lum = smooth(parts.m, Float32Array.from({ length: parts.m.p.length / 3 }, (_, v) => (parts.m.c[v * 3] + parts.m.c[v * 3 + 1] + parts.m.c[v * 3 + 2]) / 3), 1, 6);
  split((v) => (p()[v * 3] > -0.55 && p()[v * 3 + 1] > 0.44 ? 0.075 - lum[v] : -1), BLACK, (t) => !(t & PAINT));
}
log('marked', parts.m.f.length / 3);

/* ---------- Your own car's doorway, cleaned up (the street's cut keeps the marks as they are here) ---------- */

const before = { m: parts.m, tag: parts.tag };
/** The marks of a cut that's thrown away, and of a shut line drawn on: let go of again once they're used */
const SPARE = 4;
const SHUT = INSIDE;
/** An outline with its corners rounded, no more than `r` off each side of one */
const rounded = (poly, r, times = 3) => {
  let q = poly;
  for (let i = 0; i < times; i++, r /= 2)
    q = q.flatMap((b, k) => {
      const [a, c] = [q[(k + q.length - 1) % q.length], q[(k + 1) % q.length]];
      const on = (to) => {
        const l = Math.hypot(to[0] - b[0], to[1] - b[1]);
        const t = Math.min(0.3, r / l);
        return [b[0] + (to[0] - b[0]) * t, b[1] + (to[1] - b[1]) * t];
      };
      return [on(a), on(c)];
    });
  return q;
};
/* The body's colours drawn again: the texture's edges are blurred and torn, so its paint ends along smooth lines here */

/** The windscreen's edge and the engine cover's, from above: [z, x] (past the middle, where each is its own mirror) */
const WINDSCREEN = rounded(SCREEN, 0.02);
const COVER = rounded([[-0.3, -0.312], [0.17, -0.312], [0.224, -0.33], [0.292, -0.56], [0.275, -0.72], [0.235, -0.9], [0.205, -0.985], [-0.3, -1.0]], 0.03);
/** The bonnet's slits, from above: [x, z] */
const SLIT = rounded([[0.7, 0.278], [0.8, 0.262], [0.93, 0.222], [1.152, 0.1], [0.93, 0.124], [0.82, 0.185]], 0.02);
/** The nose's ducts and the tail's, from the front and the back: [z, y] */
const DUCTS = [
  [[0.388, 0.256], [0.415, 0.297], [0.452, 0.3], [0.474, 0.288], [0.492, 0.25], [0.499, 0.2], [0.497, 0.136]],
  [[0.298, 0.2], [0.26, 0.211], [0.284, 0.238], [0.33, 0.236], [0.427, 0.132], [0.42, 0.107], [0.27, 0.111], [0.213, 0.124]],
].map((q) => rounded(q, 0.008));
const VENTS = [
  [[0.268, 0.337], [0.42, 0.337], [0.432, 0.31], [0.468, 0.215], [0.476, 0.165], [0.436, 0.163], [0.39, 0.205]],
  [[0.45, 0.336], [0.493, 0.352], [0.5, 0.3], [0.501, 0.17], [0.468, 0.265]],
  // (the lip and the lamps' recess, one dark band; and all within its lower bars, the diffuser too)
  [[-0.1, 0.56], [0.236, 0.56], [0.24, 0.48], [0.38, 0.475], [0.49, 0.408], [0.472, 0.368], [0.435, 0.357], [0.26, 0.361], [0.224, 0.381], [-0.1, 0.366]],
  [[-0.1, 0.39], [0.2, 0.39], [0.222, 0.354], [0.262, 0.322], [0.385, 0.142], [0.56, 0.1], [0.56, -0.1], [-0.1, -0.1]],
].map((q) => rounded(q, 0.008));
/** The headlamps' two slashes, from the front: [z, y] */
const SLASHES = [
  [[0.286, 0.303], [0.37, 0.326], [0.456, 0.346], [0.461, 0.352], [0.452, 0.357], [0.37, 0.338], [0.29, 0.313]],
  [[0.232, 0.213], [0.245, 0.206], [0.258, 0.217], [0.296, 0.286], [0.38, 0.306], [0.453, 0.322], [0.459, 0.329], [0.45, 0.334], [0.37, 0.319], [0.283, 0.299]],
].map((q) => rounded(q, 0.006));
{
  const at = (v) => [parts.m.p[v * 3], parts.m.p[v * 3 + 1], parts.m.p[v * 3 + 2]];
  const mid = (t) => [0, 1, 2].map((k) => [0, 1, 2].reduce((q, e) => q + parts.m.p[parts.m.f[t * 3 + e] * 3 + k] / 3, 0));
  const drop = (gone) => {
    const keep = parts.tag.map((t, i) => (gone(t, i) ? 0 : 1));
    parts.m = sub(parts.m, (t) => keep[t]);
    parts.tag = parts.tag.filter((_, t) => keep[t]);
  };
  parts.tag = parts.tag.map((t) => t & ~(PAINT | GROOVE | BLACK | HEAD));
  // (the haunches' tops aren't the wing, nor what's in the engine's bay)
  parts.tag = parts.tag.map((t, i) => {
    const [x, y, z] = mid(i);
    return t & WING && x > -1.09 && y < 0.545 && ((z > 0.29 && z < 0.495) || (z < 0.236 && x > -1)) ? t & ~WING : t;
  });
  const r = red(parts.m, 45);
  split((v) => r[v], PAINT, (t) => !(t & INSIDE));
  // The glass's openings cut clean, and what was under the engine's cover gone (the game puts an engine there)
  split((v) => {
    const [x, y, z] = at(v);
    return y > 0.3 ? Math.max(inPoly(COVER, z, x), x > 0 ? inPoly(WINDSCREEN, z, x) : -1) : -1;
  }, SPARE, (t) => !(t & WING));
  drop((t) => t & SPARE);
  // The pinholes in its skin filled in: every short loop of open edges, a fan over it
  {
    const { p, f } = parts.m;
    const n = p.length / 3;
    const open = new Map();
    for (let i = 0; i < f.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const [a, b] = [f[i + k], f[i + ((k + 1) % 3)]];
        if (!open.delete(b * n + a)) open.set(a * n + b, i / 3);
      }
    const next = new Map();
    for (const id of open.keys()) {
      const a = Math.floor(id / n);
      if (!next.has(a)) next.set(a, []);
      next.get(a).push(id - a * n);
    }
    const more = [];
    const tags = [];
    const add = Object.fromEntries(Object.keys(parts.m).filter((k) => k !== 'f').map((k) => [k, []]));
    let count = n;
    const used = new Set();
    for (const id of open.keys()) {
      if (used.has(id)) continue;
      const loop = [Math.floor(id / n)];
      let long = 0;
      for (let v = id - loop[0] * n; ; ) {
        const a = loop.at(-1);
        used.add(a * n + v);
        long += Math.hypot(...[0, 1, 2].map((c) => p[a * 3 + c] - p[v * 3 + c]));
        if (v === loop[0] || long > 0.26) break;
        loop.push(v);
        const w = next.get(v)?.find((q) => !used.has(v * n + q));
        if (w === undefined) {
          long = 9;
          break;
        }
        v = w;
      }
      if (long > 0.26 || loop.length < 3 || loop.some((v) => p[v * 3 + 2] === 0)) continue;
      for (const k of Object.keys(add)) {
        const w = parts.m[k].length / n;
        for (let c = 0; c < w; c++) add[k].push(loop.reduce((q, v) => q + parts.m[k][v * w + c], 0) / loop.length);
      }
      const t = parts.tag[open.get(id)];
      loop.forEach((v, i) => (more.push(loop[(i + 1) % loop.length], v, count), tags.push(t)));
      count++;
    }
    const m = { f: Uint32Array.from([...f, ...more]) };
    for (const k of Object.keys(add)) {
      m[k] = new Float32Array(parts.m[k].length + add[k].length);
      m[k].set(parts.m[k]);
      m[k].set(add[k], parts.m[k].length);
    }
    unit(m.n);
    parts.m = m;
    parts.tag = Uint8Array.from([...parts.tag, ...tags]);
    log('pinholes', count - n);
  }
  // Islands of one in the other: specks, not lines
  {
    const { p, f } = parts.m;
    const par = new Int32Array(parts.tag.length).map((_, i) => i);
    const root = (x) => {
      while (par[x] !== x) x = par[x] = par[par[x]];
      return x;
    };
    const edge = new Map();
    const n = p.length / 3;
    for (let t = 0; t < parts.tag.length; t++)
      for (let k = 0; k < 3; k++) {
        const [a, b] = [f[t * 3 + k], f[t * 3 + ((k + 1) % 3)]];
        const id = a < b ? a * n + b : b * n + a;
        const o = edge.get(id);
        if (o === undefined) edge.set(id, t);
        else if (!((parts.tag[o] ^ parts.tag[t]) & PAINT)) par[root(o)] = root(t);
      }
    const size = new Float64Array(par.length);
    for (let t = 0; t < par.length; t++) {
      const [a, b, c] = [f[t * 3] * 3, f[t * 3 + 1] * 3, f[t * 3 + 2] * 3];
      const [u, w] = [b, c].map((e) => [p[e] - p[a], p[e + 1] - p[a + 1], p[e + 2] - p[a + 2]]);
      size[root(t)] += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
    }
    parts.tag = parts.tag.map((t, i) => (size[root(i)] < 0.0016 && !(t & INSIDE) ? t ^ PAINT : t));
  }
  // The lines that are drawn: the slits and ducts dark all through, the paint up to the glass's seals
  split((v) => {
    const [x, y, z] = at(v);
    const n = parts.m.n;
    if (x > 0.66 && y > 0.3 && n[v * 3 + 1] > -0.2 && inPoly(SLIT, x, z) > -0.03) return inPoly(SLIT, x, z);
    if (x > 0.85 && y < 0.31) return Math.max(...DUCTS.map((q) => inPoly(q, z, y)));
    if (x < -1.06 && y < 0.54) return Math.max(...VENTS.map((q) => inPoly(q, z, y)));
    return -1;
  }, SPARE);
  parts.tag = parts.tag.map((t, i) => {
    if (t & SPARE) return t & ~(PAINT | SPARE);
    const [x, y, z] = mid(i);
    if (!(t & WING) && x > 0.5 && x < 0.86 && z < 0.47 && y > 0.415 && inPoly(SLIT, x, z) < 0) return (t | PAINT) & ~INSIDE;
    // (its top's skin, up to the glass: some of it was taken for what's under a roof)
    if (!(t & WING) && parts.m.n[parts.m.f[i * 3] * 3 + 1] > 0.3 && y > 0.4 && ((x > 0.28 && x < 0.76 && z < 0.44 && inPoly(SLIT, x, z) < 0) || (x > -0.985 && x < -0.2 && y > 0.5))) return (t | PAINT) & ~INSIDE;
    // (nor any paint left in the tail's dark band or its diffuser)
    if (x < -1.06 && y < 0.5 && (inPoly(VENTS[2], z, y) > 0 || inPoly(VENTS[3], z, y) > 0)) return t & ~PAINT;
    if (t & (WING | INSIDE)) return t;
    // (the deck behind the cover is dark right across)
    if (x < -0.985 && x > -1.18 && z < 0.236 && y > 0.4) return t & ~PAINT;
    if (y > 0.4 && x > 0 && Math.abs(inPoly(WINDSCREEN, z, x)) < 0.045) return t | PAINT;
    if (y > 0.4 && x > -0.985 && x < -0.25 && inPoly(COVER, z, x) > -0.04) return t | PAINT;
    if (x > 0.66 && x < 1.2 && y > 0.3 && inPoly(SLIT, x, z) > -0.025) return t | PAINT;
    // (the crease down the middle of its roof)
    if (y > 0.6 && z < 0.06 && x > -0.4 && x < 0.07 && parts.m.n[parts.m.f[i * 3] * 3 + 1] > 0.2) return t | PAINT;
    return t;
  });
  split((v) => {
    const [x, y, z] = at(v);
    return x > 0.95 && parts.m.n[v * 3] > -0.1 ? Math.max(...SLASHES.map((q) => inPoly(q, z, y))) : -1;
  }, HEAD);
  parts.tag = parts.tag.map((t) => (t & HEAD ? t & ~PAINT : t));
}
/** The skins over the windscreen and the engine, stretched over the new openings */
glass.cover = membrane(COVER.filter((q) => q[0] > -0.1), [2, 0, 1], 0.006, 0.004, 0.25);
/** The mesh is torn at the top of each slit: dark behind it */
const plug = membrane([[0.268, 0.708], [0.284, 0.703], [0.289, 0.72], [0.282, 0.755], [0.262, 0.79], [0.235, 0.79], [0.25, 0.74]], [2, 0, 1], 0.004, 0.003);
for (let i = 1; i < plug.p.length; i += 3) plug.p[i] -= 0.007;
plug.n = normals(plug);
if (plug.n[1] < 0) {
  for (let i = 0; i < plug.f.length; i += 3) [plug.f[i], plug.f[i + 1]] = [plug.f[i + 1], plug.f[i]];
  plug.n = normals(plug);
}
const DOORWAY = rounded(DOOR, 0.02);
const WINDOW = rounded(SIDE, 0.02);
/** The small dark window behind the door's */
const QUARTER = rounded([[-0.243, 0.608], [-0.31, 0.603], [-0.37, 0.583], [-0.5, 0.549], [-0.4, 0.531], [-0.31, 0.518], [-0.262, 0.511], [-0.243, 0.511]], 0.01);
/** The mirror on the door, over its skin */
const isMirror = (x, y, z) => z > 0.445 && x > 0.14 && x < 0.37 && y > 0.39 && y < 0.6;
/** The car's side as a smooth sheet over (x, y): the furthest out there, its gaps filled in, the odd ones ironed out */
const sheet = (() => {
  const G = 0.006;
  const [X0, Y0, NX, NY] = [-0.4, 0.06, 150, 105];
  const z = new Float32Array(NX * NY).fill(-9);
  const { p } = parts.m;
  for (let i = 0; i < p.length; i += 3) {
    const [a, b] = [Math.round((p[i] - X0) / G), Math.round((p[i + 1] - Y0) / G)];
    if (a < 0 || b < 0 || a >= NX || b >= NY || p[i + 2] < 0.2 || isMirror(p[i], p[i + 1], p[i + 2])) continue;
    z[a * NY + b] = Math.max(z[a * NY + b], p[i + 2]);
  }
  const g = glass.side.p;
  for (let i = 0; i < g.length; i += 3) {
    const o = Math.round((g[i] - X0) / G) * NY + Math.round((g[i + 1] - Y0) / G);
    if (inPoly(WINDOW, g[i], g[i + 1]) > 0.01) z[o] = g[i + 2];
  }
  const near = (o, a, b, w) => {
    const v = [];
    for (let i = -w; i <= w; i++) for (let k = -w; k <= w; k++) if (a + i >= 0 && b + k >= 0 && a + i < NX && b + k < NY && o[(a + i) * NY + b + k] > -5) v.push(o[(a + i) * NY + b + k]);
    return v;
  };
  let now = z;
  for (let it = 0; it < 60 && now.some((v) => v < -5); it++) now = now.map((v, o) => (v > -5 ? v : ((q) => (q.length ? q.reduce((x, y) => x + y) / q.length : -9))(near(now, (o / NY) | 0, o % NY, 1))));
  now = now.map((_, o) => near(now, (o / NY) | 0, o % NY, 2).sort((x, y) => x - y)[12] ?? now[o]);
  for (let it = 0; it < 2; it++) now = now.map((_, o) => ((q) => q.reduce((x, y) => x + y) / q.length)(near(now, (o / NY) | 0, o % NY, 1)));
  return (x, y) => {
    const [a, b] = [Math.max(0, Math.min(NX - 1.001, (x - X0) / G)), Math.max(0, Math.min(NY - 1.001, (y - Y0) / G))];
    const [i, k, u, v] = [a | 0, b | 0, a % 1, b % 1];
    return (now[i * NY + k] * (1 - u) + now[(i + 1) * NY + k] * u) * (1 - v) + (now[i * NY + k + 1] * (1 - u) + now[(i + 1) * NY + k + 1] * u) * v;
  };
})();
{
  const at = (v) => [parts.m.p[v * 3], parts.m.p[v * 3 + 1], parts.m.p[v * 3 + 2]];
  const drop = () => {
    const keep = parts.tag.map((t) => (t & SPARE ? 0 : 1));
    parts.m = sub(parts.m, (t) => keep[t]);
    parts.tag = parts.tag.filter((_, t) => keep[t]);
  };
  parts.tag = parts.tag.map((t) => t & ~(DOOR_BIT | INSIDE));
  // The skin to the window's edge, cut clean; the scraps behind the door's skin gone (it has a card of its own)
  split((v) => {
    const [x, y, z] = at(v);
    return isMirror(x, y, z) ? -1 : Math.min(inPoly(WINDOW, x, y), z - sheet(x, y) + 0.06);
  }, SPARE);
  drop();
  parts.tag = parts.tag.map((t, i) => {
    const [x, y, z] = [0, 1, 2].map((k) => (parts.m.p[parts.m.f[i * 3] * 3 + k] + parts.m.p[parts.m.f[i * 3 + 1] * 3 + k] + parts.m.p[parts.m.f[i * 3 + 2] * 3 + k]) / 3);
    if (z > 0.2 && z < sheet(x, y) - 0.015 && inPoly(DOORWAY, x, y) > -0.004) return t | SPARE;
    if (isMirror(x, y, z) || z < sheet(x, y) - 0.03) return t;
    // (the door's skin is all paint, to the mirror's foot)
    if (inPoly(DOORWAY, x, y) > 0) return (t | PAINT) & ~(GROOVE | BLACK);
    // The mesh's own shut line and the black smeared round the window are the paint's: both are drawn again, clean
    if (Math.abs(inPoly(DOORWAY, x, y)) < 0.022 && y > 0.135) return (t | PAINT) & ~(GROOVE | BLACK);
    if (z > 0.25 && inPoly(QUARTER, x, y) > -0.025 && x < -0.25) return (t | PAINT) & ~(GROOVE | BLACK);
    if (y > 0.44 && x > -0.225 && x < 0.42 && inPoly(WINDOW, x, y) > -0.03) return (t | PAINT) & ~(GROOVE | BLACK);
    return t;
  });
  drop();
  split((v) => {
    const [x, y, z] = at(v);
    return z > 0.25 ? inPoly(QUARTER, x, y) : -1;
  }, SHUT);
  parts.tag = parts.tag.map((t) => (t & SHUT ? (t | BLACK) & ~(PAINT | GROOVE | SHUT) : t));
  split((v) => {
    const [x, y, z] = at(v);
    return Math.max(z > 0.34 ? inPoly(DOORWAY, x, y) : -0.02, Math.min(z - 0.445, x - 0.14, 0.37 - x, y - 0.39, 0.6 - y));
  }, DOOR_BIT);
  // Its shut line: an even line both sides of the cut, but under the window, where the seal is
  split((v) => {
    const [x, y, z] = at(v);
    return isMirror(x, y, z) || z < 0.34 ? -1 : Math.min(0.0032 - Math.abs(inPoly(DOORWAY, x, y)), -0.022 - inPoly(WINDOW, x, y));
  }, SHUT, (t) => t & PAINT);
  parts.tag = parts.tag.map((t) => (t & SHUT ? t | GROOVE : t) & ~(SHUT | SPARE));
}
/** Meshes in one (points, normals, marks) */
const joined = (list) => {
  const [p, n, tag, f] = [[], [], [], []];
  for (const m of list) {
    const o = p.length / 3;
    for (const x of m.p) p.push(x);
    for (const x of m.n) n.push(x);
    for (let i = 0; i < m.p.length / 3; i++) tag.push(m.tag ? m.tag[i] : BLACK);
    for (const i of m.f) f.push(i + o);
  }
  return { p: Float32Array.from(p), n: Float32Array.from(n), tag: Float32Array.from(tag), f: Uint32Array.from(f) };
};
/** Points all over the skin along the window's edge, as it's drawn: what the seal lies on */
const skinned = [];
const lieOn = ({ p, f }) => {
  for (let i = 0; i < f.length; i += 3) {
    const [a, b, c] = [f[i] * 3, f[i + 1] * 3, f[i + 2] * 3];
    const n = Math.ceil(Math.max(...[[a, b], [b, c], [a, c]].map(([u, v]) => Math.hypot(p[u] - p[v], p[u + 1] - p[v + 1]))) / 0.003);
    for (let u = 0; u <= n; u++)
      for (let v = 0; v <= n - u; v++) {
        const [x, y, z] = [0, 1, 2].map((k) => p[a + k] + ((p[b + k] - p[a + k]) * u + (p[c + k] - p[a + k]) * v) / (n || 1));
        if (z > 0.25 && y > 0.42 && x > -0.3 && x < 0.42 && !isMirror(x, y, z) && Math.abs(inPoly(WINDOW, x, y)) < 0.022) skinned.push([x, y, z]);
      }
  }
};
/** The window's rubber seal: a bead round its opening, over the edge of the paint and the glass; on the body, or (its foot) on the door */
const seal = (onDoor) => {
  const pts = [];
  WINDOW.forEach((a, i) => {
    const b = WINDOW[(i + 1) % WINDOW.length];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02));
    for (let k = 0; k < n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  });
  const N = pts.length;
  const p = [];
  const f = [];
  // (the skin's height along it evened out, so the bead runs smooth)
  const even = (off) => {
    let h = off;
    for (let k = 0; k < 12; k++) h = h.map((z, i) => (h[(i + N - 1) % N] + 2 * z + h[(i + 1) % N]) / 4);
    return h;
  };
  // (over the skin as it is, where that stands proud of the evened sheet)
  const over = (h) => h.map((z, i) => Math.max(z, h[(i + N - 1) % N], h[(i + 1) % N]));
  const ride = (x, y) => {
    const s = sheet(x, y);
    return skinned.reduce((h, q) => (Math.hypot(q[0] - x, q[1] - y) < 0.006 && q[2] < s + 0.015 ? Math.max(h, q[2]) : h), s);
  };
  const foot = (i) => {
    const [x, y] = pts[i % N];
    return x > -0.238 && x < 0.34 && y < 0.491 - (x + 0.245) * 0.0756 + 0.005;
  };
  const out2 = [];
  for (let i = 0; i < N; i++) {
    const [a, b, c] = [pts[(i + N - 1) % N], pts[i], pts[(i + 1) % N]];
    let [nx, ny] = [c[1] - a[1], a[0] - c[0]];
    const l = Math.hypot(nx, ny);
    [nx, ny] = [nx / l, ny / l];
    if (inPoly(WINDOW, b[0] + nx * 0.004, b[1] + ny * 0.004) > 0) [nx, ny] = [-nx, -ny];
    out2.push([nx, ny]);
  }
  // (out from the opening's edge, and up off the skin)
  const rows = [[0.013, -0.006], [0.0115, 0.0025], [0.002, 0.004], [-0.007, 0.0015], [-0.008, -0.012], [0.004, -0.016]].map(([o, h]) => {
    const at = pts.map(([x, y], i) => [x + out2[i][0] * o, y + out2[i][1] * o]);
    const z = even(over(at.map(([x, y]) => ride(x, y))));
    return at.map(([x, y], i) => [x, y, z[i] + h]);
  });
  for (let i = 0; i < N; i++) for (const q of rows) p.push(...q[i]);
  for (let i = 0; i < N; i++) {
    if (foot(i) && foot(i + 1) ? !onDoor : onDoor) continue;
    const j = (i + 1) % N;
    for (let k = 0; k < 5; k++) f.push(i * 6 + k, i * 6 + k + 1, j * 6 + k + 1, i * 6 + k, j * 6 + k + 1, j * 6 + k);
  }
  // (turned to face out: told by the bead's top)
  const top = f.slice(6, 9).map((v) => p.slice(v * 3, v * 3 + 3));
  const [u, w] = [1, 2].map((k) => top[k].map((x, c) => x - top[0][c]));
  if (u[0] * w[1] - u[1] * w[0] < 0) for (let i = 0; i < f.length; i += 3) [f[i], f[i + 1]] = [f[i + 1], f[i]];
  const m = sub({ p: Float32Array.from(p), f: Uint32Array.from(f) }, () => true);
  m.n = normals(m);
  return m;
};
/** Another seal: round a pane seen from above, `line` [z, x] from the middle out and back to it; `lie` its points' skin */
const topSeal = (outline, pane, lie, wide = 1) => {
  // (the half this side of the middle, its ends on it)
  const all = outline.flatMap((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02));
    return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  });
  const first = all.findIndex((q, i) => q[0] > 0.004 && all[(i + all.length - 1) % all.length][0] <= 0.004);
  const line = [];
  for (let i = 0; i < all.length && all[(first + i) % all.length][0] > 0.004; i++) line.push(all[(first + i) % all.length]);
  line.unshift([0, line[0][1]]);
  line.push([0, line.at(-1)[1]]);
  const N = line.length;
  const near = (z, x) => {
    let [best, h] = [1e9, 0];
    for (let i = 0; i < pane.p.length; i += 3) {
      const d = (pane.p[i + 2] - z) ** 2 + (pane.p[i] - x) ** 2;
      if (d < best) [best, h] = [d, pane.p[i + 1]];
    }
    return lie.reduce((m, q) => ((q[2] - z) ** 2 + (q[0] - x) ** 2 < 5e-5 && Math.abs(q[1] - h) < 0.05 ? Math.max(m, q[1]) : m), h);
  };
  const out = line.map((b, i) => {
    const [a, c] = [line[Math.max(0, i - 1)], line[Math.min(N - 1, i + 1)]];
    let [u, v] = i === 0 || i === N - 1 ? [0, 1] : [c[1] - a[1], a[0] - c[0]];
    const l = Math.hypot(u, v) || 1;
    [u, v] = [u / l, v / l];
    return inPoly(outline, b[0] + u * 0.004, b[1] + v * 0.004) > 0 ? [-u, -v] : [u, v];
  });
  const rows = [[0.012 * wide, -0.008], [0.01 * wide, 0.002], [0.002, 0.0035], [-0.008 * wide, 0.001], [-0.009 * wide, -0.012], [0.075, -0.022]].map(([o, h]) => {
    const at = line.map(([z, x], i) => [Math.max(0, z + out[i][0] * o), x + out[i][1] * o]);
    let y = at.map(([z, x]) => near(z, x));
    y = y.map((v, i) => Math.max(v, y[Math.max(0, i - 1)], y[Math.min(N - 1, i + 1)]));
    for (let k = 0; k < 10; k++) y = y.map((v, i) => (y[Math.max(0, i - 1)] + 2 * v + y[Math.min(N - 1, i + 1)]) / 4);
    return at.map(([z, x], i) => [x, y[i] + h, z]);
  });
  const p = [];
  const f = [];
  for (let i = 0; i < N; i++) for (const q of rows) p.push(...q[i]);
  // (its last row runs out under the skin, so there's no seeing between the two from inside)
  const w = rows.length;
  for (let i = 0; i < N - 1; i++) for (let k = 0; k < w - 1; k++) f.push(i * w + k, i * w + k + 1, i * w + k + w + 1, i * w + k, i * w + k + w + 1, i * w + k + w);
  const m = { p: Float32Array.from(p), f: Uint32Array.from(f) };
  m.n = normals(m);
  if (m.n[2 * 3 + 1] < 0) {
    for (let i = 0; i < m.f.length; i += 3) [m.f[i], m.f[i + 1]] = [m.f[i + 1], m.f[i]];
    m.n = normals(m);
  }
  for (let i = 0; i < p.length; i += 3) if (p[i + 2] === 0) m.n[i + 2] = 0;
  return { ...m, line, rows };
};
/** The engine's bay: walls down from its cover's edge to a floor */
const bay = (rim) => {
  const p = [];
  const f = [];
  const N = rim.length;
  for (const [x, y, z] of rim) p.push(x, y - 0.004, z, x, 0.24, z);
  for (let i = 0; i < N - 1; i++) f.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  const c = p.length / 3;
  p.push(-0.65, 0.24, 0);
  for (let i = 0; i < N - 1; i++) f.push(c, i * 2 + 3, i * 2 + 1);
  const m = { p: Float32Array.from(p), f: Uint32Array.from(f) };
  // (its floor faces up)
  const [a, b, d] = [c, 3, 1].map((v) => [p[v * 3], p[v * 3 + 2]]);
  if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0) for (let i = 0; i < f.length; i += 3) [m.f[i], m.f[i + 1]] = [m.f[i + 1], m.f[i]];
  m.n = normals(m);
  // (and its outside, so there's no seeing in through the tail)
  const o = { p: m.p, f: m.f.map((_, i) => m.f[i - (i % 3) + 2 - (i % 3)]) };
  o.n = normals(o);
  return [m, o];
};
/** How deep the doorway's edge is */
const JAMB = 0.05;
/** The edges a cut leaves along the doorway, each joined to the point `to(x, y, z)`: the door's own, or the body's */
const edges = (m, to, at = (x, y, z) => Math.abs(inPoly(DOORWAY, x, y)) < 0.012 && z > sheet(x, y) - 0.02) => {
  const key = (v) => [0, 1, 2].map((k) => Math.round(m.p[v * 3 + k] * 1e5)).join();
  const once = new Map();
  for (let i = 0; i < m.f.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const [a, b] = [m.f[i + k], m.f[i + ((k + 1) % 3)]];
      const back = `${key(b)}|${key(a)}`;
      if (once.has(back)) once.delete(back);
      else once.set(`${key(a)}|${key(b)}`, [a, b]);
    }
  const p = [];
  const f = [];
  const n = [];
  for (const [a, b] of once.values()) {
    const [A, B] = [a, b].map((v) => [m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]]);
    if (![A, B].every(([x, y, z]) => z > 0.3 && at(x, y, z) && !isMirror(x, y, z))) continue;
    const o = p.length / 3;
    p.push(...A, ...B, ...to(...A), ...to(...B));
    for (const v of [a, b, a, b]) n.push(m.n[v * 3], m.n[v * 3 + 1], m.n[v * 3 + 2]);
    f.push(o + 1, o, o + 2, o + 1, o + 2, o + 3);
  }
  const r = { p: Float32Array.from(p), f: Uint32Array.from(f) };
  r.n = normals(r);
  r.skin = Float32Array.from(n);
  return r;
};
/** The door's inside: one smooth card a door's depth behind its skin: the curve that fits it best, clear of it all over */
const inner = (() => {
  const terms = (x, y) => [1, x, y, x * x, x * y, y * y];
  const at = [];
  for (let x = -0.28; x < 0.42; x += 0.01) for (let y = 0.12; y < 0.5; y += 0.01) if (inPoly(DOORWAY, x, y) > 0) at.push([x, y, sheet(x, y)]);
  const M = Array.from({ length: 6 }, () => new Array(7).fill(0));
  for (const [x, y, z] of at) terms(x, y).forEach((a, i) => (terms(x, y).forEach((b, k) => (M[i][k] += a * b)), (M[i][6] += a * z)));
  for (let i = 0; i < 6; i++) {
    let best = i;
    for (let k = i; k < 6; k++) if (Math.abs(M[k][i]) > Math.abs(M[best][i])) best = k;
    [M[i], M[best]] = [M[best], M[i]];
    for (let k = 0; k < 6; k++) if (k !== i) { const w = M[k][i] / M[i][i]; for (let c = i; c < 7; c++) M[k][c] -= M[i][c] * w; }
  }
  const fit = (x, y) => terms(x, y).reduce((t, a, i) => t + (a * M[i][6]) / M[i][i], 0);
  const back = at.reduce((m, [x, y, z]) => Math.max(m, fit(x, y) - z), 0) + 0.012;
  log('the door is', (back * 1000).toFixed(0), 'thousandths deep');
  return (x, y) => fit(x, y) - back;
})();
/** A patch of paint just under the skin at the mirror's foot, where the mesh is open */
const patch = () => {
  const [G, N, M] = [0.02, 10, 4];
  const p = [];
  const f = [];
  for (let a = 0; a < N; a++)
    for (let b = 0; b < M; b++) {
      const [x, y] = [0.24 + a * G, 0.405 + b * G];
      p.push(x, y, sheet(x, y) - 0.009);
      if (a < N - 1 && b < M - 1) f.push(a * M + b, a * M + M + b, a * M + b + 1, a * M + M + b, a * M + M + b + 1, a * M + b + 1);
    }
  const m = { p: Float32Array.from(p), f: Uint32Array.from(f) };
  m.n = normals(m);
  const [c, side] = slice(m, Float32Array.from({ length: N * M }, (_, i) => Math.min(inPoly(DOORWAY, p[i * 3], p[i * 3 + 1]) - 0.004, -0.004 - inPoly(WINDOW, p[i * 3], p[i * 3 + 1]))));
  const q = sub(c, (t) => side[t]);
  q.tag = new Float32Array(q.p.length / 3).fill(PAINT);
  return q;
};
const card = () => {
  const G = 0.008;
  const [X0, Y0, NX, NY] = [-0.3, 0.1, 94, 54];
  const p = new Float32Array(NX * NY * 3);
  const f = [];
  for (let a = 0; a < NX; a++)
    for (let b = 0; b < NY; b++) {
      const i = a * NY + b;
      const [x, y] = [X0 + a * G, Y0 + b * G];
      p.set([x, y, inner(x, y)], i * 3);
      if (a < NX - 1 && b < NY - 1) f.push(i, i + 1, i + NY, i + 1, i + NY + 1, i + NY);
    }
  const m = { p, f: Uint32Array.from(f) };
  const [c, side] = slice(m, Float32Array.from({ length: NX * NY }, (_, i) => inPoly(DOORWAY, p[i * 3], p[i * 3 + 1])));
  const q = sub(c, (t) => side[t]);
  q.n = normals(q);
  // (it faces into the car)
  if (q.n.reduce((t, v, i) => (i % 3 === 2 ? t + v : t), 0) > 0) for (let i = 0; i < q.f.length; i += 3) [q.f[i], q.f[i + 1]] = [q.f[i + 1], q.f[i]];
  q.n = normals(q);
  return reduce(q, 500, 0.01, 0.2);
};
log('doorway', parts.m.f.length / 3);

/* ---------- Brought down, and each part's colours on its points ---------- */

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const COLOURS = { trim: hex('#2a2838'), black: hex('#14121b'), head: hex('#fff6c8'), tail: hex('#ff2b2b') };
/** Split the vertices where the marks change, so a colour's edge is a seam the reducing keeps */
function seamed(m, tag, keep) {
  const map = new Map();
  const n = m.p.length / 3;
  const idx = [];
  const f = [];
  const tags = [];
  for (let t = 0; t < tag.length; t++) {
    if (!keep(tag[t])) continue;
    for (let k = 0; k < 3; k++) {
      const v = m.f[t * 3 + k];
      const key = v + tag[t] * n;
      let i = map.get(key);
      if (i === undefined) map.set(key, (i = idx.push(v) - 1)), tags.push(tag[t]);
      f.push(i);
    }
  }
  const take = (a) => {
    const o = new Float32Array(idx.length * 3);
    idx.forEach((v, i) => o.set(a.subarray(v * 3, v * 3 + 3), i * 3));
    return o;
  };
  return { p: take(m.p), n: take(m.n), tag: Float32Array.from(tags), f: Uint32Array.from(f) };
}
let out = [];
const emit = (name, m, colour) => m.f.length && out.push({ name, p: m.p, n: m.n, c: colour, f: m.f });
const colourOf = (tags) => {
  const c = new Uint8Array(tags.length * 4).fill(255);
  tags.forEach((t, i) => c.set(t & BLACK ? COLOURS.black : COLOURS.trim, i * 4));
  return c;
};
const lift = (m) => {
  for (let i = 1; i < m.p.length; i += 3) m.p[i] = raise(m.p[i]);
  return m;
};
/** The inside of a skin: turned round and set in, joined to it along its open edges (the windows, the doorway) */
function lining(m, thick, where) {
  // (from what faces out only: some of the mesh's walls are double)
  const { p, n, f } = m;
  const key = (v) => `${Math.round(p[v * 3] * 1e5)},${Math.round(p[v * 3 + 1] * 1e5)},${Math.round(p[v * 3 + 2] * 1e5)}`;
  const id = new Map();
  const w = Array.from({ length: p.length / 3 }, (_, v) => {
    const k = key(v);
    if (!id.has(k)) id.set(k, v);
    return id.get(k);
  });
  const P2 = [];
  const F2 = [];
  const made = new Map();
  const inner = (v) => {
    if (!made.has(v)) made.set(v, P2.push([0, 1, 2].map((c) => (c === 2 && p[v * 3 + 2] < 1e-4 ? 0 : p[v * 3 + c] - n[v * 3 + c] * thick))) - 1);
    return made.get(v);
  };
  const count = new Map();
  for (let i = 0; i < f.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const [a, b] = [w[f[i + k]], w[f[i + ((k + 1) % 3)]]];
      const e = a < b ? `${a}_${b}` : `${b}_${a}`;
      count.set(e, (count.get(e) ?? 0) + 1);
    }
  for (let i = 0; i < f.length; i += 3) {
    const t = [w[f[i]], w[f[i + 1]], w[f[i + 2]]];
    if (!t.every((v) => where(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]) && n[v * 3 + 2] * p[v * 3 + 2] + n[v * 3 + 1] * Math.max(0, p[v * 3 + 1] - 0.42) > 0.35 * Math.hypot(p[v * 3 + 2], Math.max(0, p[v * 3 + 1] - 0.42)))) continue;
    F2.push(inner(t[0]), inner(t[2]), inner(t[1]));
    for (let k = 0; k < 3; k++) {
      const [a, b] = [t[k], t[(k + 1) % 3]];
      if (count.get(a < b ? `${a}_${b}` : `${b}_${a}`) !== 1 || (p[a * 3 + 2] < 1e-4 && p[b * 3 + 2] < 1e-4)) continue;
      const [oa, ob] = [a, b].map((v) => P2.push([p[v * 3], p[v * 3 + 1], p[v * 3 + 2]]) - 1);
      F2.push(ob, oa, inner(a), ob, inner(a), inner(b));
    }
  }
  const r = { p: Float32Array.from(P2.flat()), f: Uint32Array.from(F2) };
  r.n = normals(r);
  return r;
}
const marks = parts.tag;
const TRIS = { body: 22000, wing: 900, wheel: 2600 };
// (the body and its door brought down as one, so the two sides of the shut line stay one line)
const skin = reduce(noScraps(seamed(parts.m, marks, (t) => !(t & WING) || t & DOOR_BIT), 60), TRIS.body, 0.01, 0.35, true);
const doorSkin = sub(skin, (_, a) => skin.tag[a] & DOOR_BIT);
const bodySkin = sub(skin, (_, a) => !(skin.tag[a] & DOOR_BIT));
lieOn(skin);
const lieTop = [];
for (let i = 0; i < skin.f.length; i += 3) {
  const [a, b, c] = [0, 1, 2].map((k) => skin.p.subarray(skin.f[i + k] * 3, skin.f[i + k] * 3 + 3));
  if (a[1] < 0.4 || Math.max(inPoly(WINDSCREEN, a[2], a[0]), inPoly(COVER, a[2], a[0])) < -0.12) continue;
  for (let u = 0; u <= 6; u++) for (let v = 0; v <= 6 - u; v++) {
    const q = [0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * u + (c[k] - a[k]) * v) / 6);
    if (Math.max(inPoly(WINDSCREEN, q[2], q[0]), inPoly(COVER, q[2], q[0])) > -0.03) lieTop.push(q);
  }
}
const seals = [topSeal(WINDSCREEN, glass.screen, lieTop, 1.2), topSeal(COVER, glass.cover, lieTop, 1.3)];
const plugged = reduce(plug, 60, 0.01, 0.2);
plugged.tag = new Float32Array(plugged.p.length / 3);
const engineBay = bay(seals[1].rows[4]);
const jamb = lift(edges(bodySkin, (x, y, z) => [x, y, z - JAMB]));
// (a lip of the body's paint under the door's edge: no crack shows through the shut line)
const lip = edges(bodySkin, (x, y, z) => {
  const [gx, gy] = [inPoly(DOORWAY, x + 1e-3, y) - inPoly(DOORWAY, x - 1e-3, y), inPoly(DOORWAY, x, y + 1e-3) - inPoly(DOORWAY, x, y - 1e-3)];
  const l = Math.hypot(gx, gy) || 1;
  return [x + (gx / l) * 0.003, y + (gy / l) * 0.003, z - 0.002];
});
lip.n = lip.skin;
lip.tag = new Float32Array(lip.p.length / 3).fill(PAINT | GROOVE);
const lined = lift(joined([card(), edges(doorSkin, (x, y) => [x, y, inner(x, y)], () => true)]));
let streetTail;
/** Your own car's tail lamps: how far back they reach over z, clear of the lumps in the recess and its lip */
const reach = (z) => {
  const at = [[0.22, -1.27], [0.3, -1.252], [0.36, -1.23], [0.42, -1.203], [0.47, -1.168]];
  const w = at.map((q) => Math.exp(-(((q[0] - z) / 0.045) ** 2)));
  return at.reduce((q, l, k) => q + l[1] * w[k], 0) / w.reduce((q, k) => q + k, 0);
};
/** The lamp's blade and its dark housing, from the back: [z, y under, y over] */
const LAMP = [[0.222, 0.357, 0.376], [0.231, 0.357, 0.395], [0.24, 0.361, 0.4], [0.254, 0.381, 0.401], [0.36, 0.384, 0.401], [0.44, 0.387, 0.4], [0.466, 0.395, 0.398]];
const HOUSING = [[0.212, 0.35, 0.378], [0.226, 0.349, 0.406], [0.25, 0.355, 0.41], [0.36, 0.362, 0.411], [0.44, 0.37, 0.41], [0.478, 0.39, 0.404]];
/** One of them cut out: smooth along the car's back, `out` proud of it and `deep` thick */
const slate = (rows, out, deep) => {
  const line = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const n = Math.max(1, Math.round((rows[i + 1][0] - rows[i][0]) / 0.014));
    for (let k = 0; k < n; k++) line.push(rows[i].map((v, c) => v + ((rows[i + 1][c] - v) * k) / n));
  }
  line.push(rows.at(-1));
  const p = [];
  const f = [];
  const quad = (a, b, c, d) => {
    const o = p.length / 3;
    p.push(...a, ...b, ...c, ...d);
    f.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  // (its edges bevelled)
  const e = 0.0025;
  const at = line.map(([z, a, b]) => {
    const x = reach(z) - out;
    const m = Math.min(e, (b - a) / 3);
    return [[x + deep, a, z], [x + e, a, z], [x, a + m, z], [x, b - m, z], [x + e, b, z], [x + deep, b, z]];
  });
  for (let i = 0; i < at.length - 1; i++) for (let k = 0; k < 5; k++) quad(at[i][k], at[i + 1][k], at[i + 1][k + 1], at[i][k + 1]);
  for (const [q, flip] of [[at[0], false], [at.at(-1), true]]) for (const [a, b, c, d] of [[0, 1, 4, 5], [1, 2, 3, 4]]) flip ? quad(q[d], q[c], q[b], q[a]) : quad(q[a], q[b], q[c], q[d]);
  const m = { p: Float32Array.from(p), f: Uint32Array.from(f) };
  // (its face looks back)
  m.n = normals(m);
  const face = m.f[6 * 2];
  if (m.n[face * 3] > 0) {
    for (let i = 0; i < m.f.length; i += 3) [m.f[i], m.f[i + 1]] = [m.f[i + 1], m.f[i]];
    m.n = normals(m);
  }
  m.tag = new Float32Array(p.length / 3);
  return m;
};
for (const name of ['body', 'door', 'wing']) {
  const all = lift(name === 'body' ? joined([bodySkin, lip]) : name === 'door' ? joined([doorSkin, patch()]) : reduce(noScraps(seamed(parts.m, marks, (t) => t & WING && !(t & DOOR_BIT)), 60), TRIS.wing, 0.01, 0.35, true));
  all.n = unit(all.n);
  const pick = (test) => sub(all, (_, a) => test(all.tag[a]));
  const paint = pick((t) => t & PAINT);
  emit(`${name}-paint`, paint, Uint8Array.from({ length: paint.tag.length * 4 }, (_, i) => (i % 4 < 3 && paint.tag[i >> 2] & GROOVE ? 153 : 255)));
  let trim = pick((t) => !(t & (PAINT | HEAD)));
  if (name !== 'wing') trim = joined([trim, lift(seal(name === 'door')), ...(name === 'body' ? [...seals, ...engineBay, plugged, slate(HOUSING, 0, 0.05)].map(lift) : [])]);
  emit(`${name}-trim`, trim, colourOf(trim.tag));
  if (name === 'body') {
    emit('panels', lift(panels), colourOf(Float32Array.from({ length: panels.p.length / 3 }, () => BLACK)));
    emit('head', pick((t) => t & HEAD && !(t & PAINT)));
    // The tail lamps: a blade along each recess's upper lip, turning down at its inner end
    const LIP = [[0.236, -1.243], [0.28, -1.236], [0.32, -1.225], [0.36, -1.211], [0.4, -1.198], [0.44, -1.168], [0.462, -1.142]];
    const bladeOf = (line) => {
      const p = [];
      const f = [];
      const slab = (pts) => {
        // (pts: [z, x, y under, y over]; its face to the back, its thickness under it)
        const o = p.length / 3;
        for (const [z, x, y0, y1] of pts) p.push(x - 0.013, y0, z, x - 0.013, y1, z, x + 0.02, y0, z, x + 0.02, y1, z);
        const quad = (a, b, c, d) => f.push(o + a, o + b, o + c, o + a, o + c, o + d);
        for (let i = 0; i < pts.length - 1; i++) {
          const [a, b] = [i * 4, i * 4 + 4];
          quad(a, b, b + 1, a + 1);
          quad(a + 1, b + 1, b + 3, a + 3);
          quad(a, a + 2, b + 2, b);
        }
        const e = (pts.length - 1) * 4;
        quad(0, 1, 3, 2);
        quad(e, e + 2, e + 3, e + 1);
      };
      slab(line);
      slab([[0.222, -1.25, 0.352, 0.366], [0.236, -1.243, 0.352, 0.398], [0.25, -1.24, 0.366, 0.398]]);
      const blade = { p: Float32Array.from(p), f: Uint32Array.from(f) };
      blade.n = normals(blade);
      return blade;
    };
    streetTail = bladeOf(LIP.map(([z, x]) => [z, x, 0.383, 0.398]));
    emit('tail', slate(LAMP, 0.006, 0.02));
    emit('body-lining', joined([lining(all, 0.014, (x, y, z) => x > -0.44 && x < 0.62 && y > 0.1 && !(x > 0.45 && z > 0.42)), jamb]));
  }
  if (name === 'door') emit('door-lining', lined);
}
for (const [k, g] of Object.entries({ screen: glass.screen, deck: glass.cover, side: glass.side })) {
  g.n = normals(g);
  const m = lift(reduce(g, 500, 0.004, 0.2));
  // (the door's set back behind its seal)
  if (k !== 'side') for (let i = 1; i < m.p.length; i += 3) m.p[i] -= 0.003;
  else for (let i = 2; i < m.p.length; i += 3) m.p[i] -= 0.006;
  m.n = normals(m);
  emit(`glass-${k}`, m);
}

/* ---------- The wheel's colours: the tyre, the rim, the hub, the disc ---------- */
let wheelOf;
{
  const m = wheelPart;
  for (let i = 0; i < m.p.length; i += 3) {
    m.p[i] -= REAR[0];
    m.p[i + 1] -= REAR[1];
  }
  let [z0, z1, r1] = [9, -9, 0];
  for (let i = 0; i < m.p.length; i += 3) {
    z0 = Math.min(z0, m.p[i + 2]);
    z1 = Math.max(z1, m.p[i + 2]);
    r1 = Math.max(r1, Math.hypot(m.p[i], m.p[i + 1]));
  }
  for (let i = 2; i < m.p.length; i += 3) m.p[i] -= (z0 + z1) / 2;
  log('wheel radius', r1.toFixed(4), 'width', (z1 - z0).toFixed(4));
  m.n = unit(smooth(m, normals(m), 3, 3));
  const lum = smooth(m, Float32Array.from({ length: m.p.length / 3 }, (_, v) => (m.c[v * 3] + m.c[v * 3 + 1] + m.c[v * 3 + 2]) / 3), 1, 5);
  const rd = red(m, 5);
  // (the rim is what's grey inside the tyre; the disc, red in the picture, behind it)
  const field = Float32Array.from({ length: lum.length }, (_, v) => Math.min((0.171 - Math.hypot(m.p[v * 3], m.p[v * 3 + 1])) * 8, rd[v] > 0 ? 0.2 : lum[v] - 0.2));
  const [cutM, side] = slice({ ...m, rd }, field);
  const tag = side.map((s, t) => {
    if (!s) return Math.hypot(cutM.p[cutM.f[t * 3] * 3], cutM.p[cutM.f[t * 3] * 3 + 1]) > 0.166 ? 0 : 1;
    // (what's deep behind the spokes, its caliper, is dark: it would turn with them)
    return cutM.rd[cutM.f[t * 3]] > 0 ? 3 : cutM.p[cutM.f[t * 3] * 3 + 2] < 0.035 ? 1 : 2;
  });
  /** Your own car's spokes, turned and cut rather than the mesh's: five, each forking to the rim, over a drilled disc; `tag` which of the wheel's colours */
  const spokes = () => {
    const [p, n, tags, f] = [[], [], [], []];
    const face = (pts, k) => {
      // (flat, facing the way its corners run round)
      const [a, b, c] = pts;
      const [u, v] = [b.map((x, i) => x - a[i]), c.map((x, i) => x - a[i])];
      const q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...q) || 1;
      const o = p.length / 3;
      for (const x of pts) p.push(...x), n.push(q[0] / l, q[1] / l, q[2] / l), tags.push(k);
      for (let i = 1; i < pts.length - 1; i++) f.push(o, o + i, o + i + 1);
    };
    // A bar along points [r, angle, half its width, how far out its face is]: a ridge down its middle, bevelled sides
    const bar = (line, turn, k) => {
      const rows = line.map(([rad, a, w, z], i) => {
        const at = (q) => [Math.cos(q[1] + turn) * q[0], Math.sin(q[1] + turn) * q[0]];
        const [c, before, after] = [at(line[i]), at(line[Math.max(0, i - 1)]), at(line[Math.min(line.length - 1, i + 1)])];
        const d = [after[0] - before[0], after[1] - before[1]];
        const l = Math.hypot(...d);
        const s = [-d[1] / l, d[0] / l];
        const on = (e, h) => [c[0] + s[0] * e, c[1] + s[1] * e, h];
        return [on(w, z - 0.034), on(w, z - 0.007), on(w * 0.45, z), on(-w * 0.45, z), on(-w, z - 0.007), on(-w, z - 0.034)];
      });
      for (let i = 0; i < rows.length - 1; i++) for (let e = 0; e < 5; e++) face([rows[i][e], rows[i][e + 1], rows[i + 1][e + 1], rows[i + 1][e]], k);
    };
    const ring = (r0, z0, r1, z1, k, N = 40) => {
      for (let i = 0; i < N; i++) {
        const at = (rad, z, j) => [Math.cos((j / N) * Math.PI * 2) * rad, Math.sin((j / N) * Math.PI * 2) * rad, z];
        face(r0 ? [at(r0, z0, i), at(r1, z1, i), at(r1, z1, i + 1), at(r0, z0, i + 1)] : [at(0, z0, i), at(r1, z1, i), at(r1, z1, i + 1)], k);
      }
    };
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + (i * Math.PI * 2) / 5;
      bar([[0.03, 0, 0.015, 0.064], [0.07, 0, 0.012, 0.07], [0.088, 0, 0.0115, 0.0735]], a, 2);
      for (const e of [-1, 1]) bar([[0.074, 0.03 * e, 0.0085, 0.0712], [0.1, 0.1 * e, 0.0075, 0.0765], [0.135, 0.205 * e, 0.0075, 0.083], [0.17, 0.275 * e, 0.0095, 0.0875]], a, 2);
      // (a nut between each two)
      const b = a + Math.PI / 5;
      const [x, y] = [Math.cos(b) * 0.027, Math.sin(b) * 0.027];
      const nut = (h, r) => Array.from({ length: 6 }, (_, k) => [x + Math.cos((k * Math.PI) / 3) * r, y + Math.sin((k * Math.PI) / 3) * r, h]);
      const [low, top] = [nut(0.06, 0.0062), nut(0.07, 0.0055)];
      face(top, 3);
      for (let k = 0; k < 6; k++) face([low[k], low[(k + 1) % 6], top[(k + 1) % 6], top[k]], 3);
    }
    // The hub and its cap; the disc behind, its bell and a ring of holes
    ring(0.017, 0.066, 0.036, 0.063, 2, 30);
    ring(0.036, 0.063, 0.038, 0.035, 2, 30);
    ring(0, 0.074, 0.0145, 0.072, 1, 20);
    ring(0.0145, 0.072, 0.017, 0.066, 1, 20);
    ring(0.038, 0.036, 0.062, 0.03, 1, 30);
    ring(0.062, 0.03, 0.128, 0.03, 3);
    ring(0.128, 0.03, 0.128, 0.018, 3);
    ring(0.128, 0.012, 0.166, 0.012, 0);
    for (let i = 0; i < 24; i++) {
      const [a, rad] = [(i * Math.PI) / 12, i % 2 ? 0.082 : 0.106];
      face(Array.from({ length: 6 }, (_, k) => [Math.cos(a) * rad + Math.cos((k * Math.PI) / 3) * 0.0042, Math.sin(a) * rad + Math.sin((k * Math.PI) / 3) * 0.0042, 0.0308]), 0);
    }
    return { p: Float32Array.from(p), n: Float32Array.from(n), tag: Float32Array.from(tags), f: Uint32Array.from(f) };
  };
  wheelOf = (tris, SIDES, street) => {
  // (the street's: only the spokes' faces, over a dark plate)
  const shown = street ? tag.map((k, t) => (k === 2 && [0, 1, 2].some((c) => cutM.n[cutM.f[t * 3 + c] * 3 + 2] > 0.25) ? 2 : 0)) : tag;
  const w = reduce(noScraps(seamed(cutM, shown, (k) => k > 0), street ? 1200 : 150), tris, street ? 0.12 : 0.03, 0.2);
  if (!street) Object.assign(w, spokes());
  const palette = [hex('#17151f'), hex('#2a2838'), hex('#ffffff'), hex('#8e8aa3')];
  const c = new Uint8Array(w.tag.length * 4).fill(255);
  w.tag.forEach((t, i) => c.set(palette[t], i * 4));
  // (the rim's points marked by their alpha: the game gives them the rim's own colour)
  w.tag.forEach((t, i) => (c[i * 4 + 3] = t === 2 ? 0 : 255));
  w.n = unit(w.n);
  // The tyre and the rim's lip turned on a lathe, truly round: [radius, z, colour, smooth from the last]
  const h = 0.0923;
  const [TYRE, WALL, LIP] = [[...palette[0], 255], [...hex('#3e3a4c'), 255], [255, 255, 255, 0]];
  const rings = street ? [
    [[0.166, h - 0.02], [0.17, h - 0.001], [0.176, h - 0.006], LIP],
    [[0.174, h - 0.004], [0.197, h - 0.001], TYRE],
    [[0.197, h - 0.001], [0.203, h - 0.002], WALL],
    [[0.203, h - 0.002], [0.2185, h - 0.026], [0.2185, -h + 0.026], [0.19, -h], TYRE],
    [[0.001, h - 0.05], [0.17, h - 0.05], [...palette[1], 255]],
    [[0.166, h - 0.05], [0.166, h - 0.02], [...palette[1], 255]],
  ] : [
    [[0.166, h - 0.02], [0.166, h - 0.004], [0.173, h - 0.001], [0.176, h - 0.006], LIP],
    [[0.174, h - 0.006], [0.182, h - 0.001], [0.197, h - 0.001], TYRE],
    [[0.197, h - 0.001], [0.2, h + 0.0008], [0.203, h - 0.002], WALL],
    [[0.203, h - 0.002], [0.213, h - 0.012], [0.2185, h - 0.03], [0.2185, h - 0.075], TYRE],
    [[0.216, h - 0.075], [0.216, h - 0.083], WALL],
    [[0.2185, h - 0.083], [0.2185, h - 0.102], TYRE],
    [[0.216, h - 0.102], [0.216, h - 0.11], WALL],
    [[0.2185, h - 0.11], [0.2185, -h + 0.03], [0.213, -h + 0.012], [0.19, -h], [0.15, -h], TYRE],
    [[0.15, -h], [0.02, -h], TYRE],
    [[0.162, -h + 0.02], [0.166, h - 0.02], [...palette[1], 255]],
  ];
  const [q, qn, qc, qf] = [[], [], [], []];
  for (const ring of rings) {
    const col = ring.at(-1);
    const line = ring.slice(0, -1);
    const o = q.length / 3;
    line.forEach(([rad, z], i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      // (out of the tyre: to the left of the way the line runs, which is from the face round to the back)
      let [nr, nz] = [-(b[1] - a[1]), b[0] - a[0]];
      if (ring === rings.at(-1)) [nr, nz] = [-1, 0];
      const l = Math.hypot(nr, nz) || 1;
      for (let s = 0; s <= SIDES; s++) {
        const an = (s / SIDES) * Math.PI * 2;
        q.push(Math.cos(an) * rad, Math.sin(an) * rad, z);
        qn.push((Math.cos(an) * nr) / l, (Math.sin(an) * nr) / l, nz / l);
        qc.push(...col);
      }
    });
    for (let i = 0; i < line.length - 1; i++)
      for (let s = 0; s < SIDES; s++) {
        const a = o + i * (SIDES + 1) + s;
        const b = a + SIDES + 1;
        const tri = [a, b, a + 1, b, b + 1, a + 1];
        // (wound to face the way its normals do)
        const e = [0, 1, 2].map((k) => [q[b * 3 + k] - q[a * 3 + k], q[(a + 1) * 3 + k] - q[a * 3 + k]]);
        const cr = [e[1][0] * e[2][1] - e[2][0] * e[1][1], e[2][0] * e[0][1] - e[0][0] * e[2][1], e[0][0] * e[1][1] - e[1][0] * e[0][1]];
        qf.push(...(cr[0] * qn[a * 3] + cr[1] * qn[a * 3 + 1] + cr[2] * qn[a * 3 + 2] > 0 ? tri : tri.reverse()));
      }
  }
  const n0 = w.p.length / 3;
  const join = (T, a, b) => T.from([...a, ...b]);
  emit('wheel', { p: join(Float32Array, w.p, q), n: join(Float32Array, w.n, qn), f: join(Uint32Array, w.f, qf.map((i) => i + n0)) }, join(Uint8Array, c, qc));
  };
  wheelOf(TRIS.wheel, 48, false);
}

/* ---------- Written: small whole numbers, packed with meshopt (glb.ts reads it) ---------- */

function write(OUT) {
const bufs = [];
let size = 0;
const json = { asset: { version: '2.0', generator: 'scripts/car-model.mjs' }, extensionsUsed: ['EXT_meshopt_compression', 'KHR_mesh_quantization'], extensionsRequired: ['EXT_meshopt_compression', 'KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [{}], accessors: [], bufferViews: [], buffers: [] };
let plain = 0;
const viewOf = (bytes, count, stride, mode) => {
  const packed = Encoder.encodeGltfBuffer(bytes, count, stride, mode);
  json.bufferViews.push({ buffer: 1, byteOffset: plain, byteLength: bytes.byteLength, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: size, byteLength: packed.length, byteStride: stride, count, mode } } });
  plain += (bytes.byteLength + 3) & ~3;
  const pad = (4 - (packed.length % 4)) % 4;
  bufs.push(Buffer.from(packed), Buffer.alloc(pad));
  size += packed.length + pad;
  return json.bufferViews.length - 1;
};
const accessor = (a) => json.accessors.push(a) - 1;
let total = 0;
for (const o of out) {
  const f = Uint32Array.from(o.f);
  const [remap, count] = Encoder.reorderMesh(f, true, true);
  const lo = [0, 1, 2].map((k) => o.p.reduce((m, x, i) => (i % 3 === k ? Math.min(m, x) : m), 9));
  const hi = [0, 1, 2].map((k) => o.p.reduce((m, x, i) => (i % 3 === k ? Math.max(m, x) : m), -9));
  const span = Math.max(...hi.map((h, k) => h - lo[k])) || 1;
  const pos = new Uint16Array(count * 4);
  const nor = new Int8Array(count * 4);
  const col = new Uint8Array(count * 4);
  for (let v = 0; v < remap.length; v++) {
    const t = remap[v];
    if (t === 0xffffffff) continue;
    for (let k = 0; k < 3; k++) {
      pos[t * 4 + k] = Math.round(((o.p[v * 3 + k] - lo[k]) / span) * 65535);
      nor[t * 4 + k] = Math.round(Math.max(-1, Math.min(1, o.n[v * 3 + k])) * 127);
    }
    if (o.c) col.set(o.c.subarray(v * 4, v * 4 + 4), t * 4);
  }
  const small = count < 65536;
  const at = { POSITION: accessor({ bufferView: viewOf(new Uint8Array(pos.buffer), count, 8, 'ATTRIBUTES'), componentType: 5123, normalized: true, count, type: 'VEC3', min: [0, 0, 0], max: hi.map((h, k) => (h - lo[k]) / span) }), NORMAL: accessor({ bufferView: viewOf(new Uint8Array(nor.buffer), count, 4, 'ATTRIBUTES'), componentType: 5120, normalized: true, count, type: 'VEC3' }) };
  if (o.c) at.COLOR_0 = accessor({ bufferView: viewOf(col, count, 4, 'ATTRIBUTES'), componentType: 5121, normalized: true, count, type: 'VEC4' });
  const ix = small ? Uint16Array.from(f) : f;
  const indices = accessor({ bufferView: viewOf(new Uint8Array(ix.buffer), f.length, small ? 2 : 4, 'TRIANGLES'), componentType: small ? 5123 : 5125, count: f.length, type: 'SCALAR' });
  json.meshes.push({ name: o.name, primitives: [{ attributes: at, indices, material: 0 }] });
  json.nodes.push({ name: o.name, mesh: json.meshes.length - 1, translation: lo, scale: [span, span, span] });
  json.scenes[0].nodes.push(json.nodes.length - 1);
  total += f.length / 3;
  log(o.name.padEnd(12), f.length / 3, 'triangles', count, 'points');
}
json.buffers = [{ byteLength: size }, { byteLength: plain, extensions: { EXT_meshopt_compression: { fallback: true } } }];
let head = Buffer.from(JSON.stringify(json));
head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
const top = Buffer.alloc(20);
top.write('glTF', 0);
top.writeUInt32LE(2, 4);
top.writeUInt32LE(28 + head.length + size, 8);
top.writeUInt32LE(head.length, 12);
top.write('JSON', 16);
const bin = Buffer.alloc(8);
bin.writeUInt32LE(size, 0);
bin.write('BIN\0', 4);
fs.writeFileSync(OUT, Buffer.concat([top, head, bin, ...bufs]));
log(OUT, (28 + head.length + size) / 1024, 'KB,', total, 'triangles in the half');
}
write(OUT);

/* ---------- The street's: the same shapes in one piece and far fewer triangles ---------- */

const STREET = { body: 1700, glass: { screen: 100, deck: 16, side: 100 }, wheel: 260 };
const FAR = { body: 520, wing: 60 };
/** Who's drawn in the glass, seen from the side [x, y] and from the front [z, y] (carinside.ts's seat): the driver's head, shoulders and headrest */
const SEEN = {
  side: { head: [-0.055, 0.6, 0.06, 0.07], rest: [-0.17, 0.585, 0.045, 0.055], torso: [-0.075, 0.44, 0.1, 0.105] },
  screen: { head: [0.185, 0.6, 0.065, 0.06], rest: [0.185, 0.6, 0.06, 0.05], torso: [0.185, 0.45, 0.13, 0.09] },
};
{
  const tail = streetTail;
  out = [];
  Object.assign(parts, before);
  delete glass.cover;
  glass.deck.n = normals(glass.deck);
  // What's over each spot, for what's in the cabin and the engine's bay
  const { p, n, f } = parts.m;
  const top = new Map();
  const col = (x, z) => Math.round(x / 0.012) * 1000 + Math.round(z / 0.012);
  for (const m of [parts.m, glass.screen, glass.deck]) for (let i = 0; i < m.p.length; i += 3) top.set(col(m.p[i], m.p[i + 2]), Math.max(top.get(col(m.p[i], m.p[i + 2])) ?? -9, m.p[i + 1]));
  // Its colours as marks: 0 trim, 1 paint, 2 a shut line in the paint, 4 the headlamps; 9 left out: what's behind the solid
  // glass, and the dark floor
  const kind = parts.tag.map((t, i) => {
    if (t & INSIDE) return 9;
    if (t & PAINT) return t & GROOVE ? 2 : 1;
    if (t & HEAD) return 4;
    const v = f[i * 3] * 3;
    const [x, y, z] = [p[v], p[v + 1], p[v + 2]];
    const cabin = x > -0.26 && x < 0.5 && z < 0.4 && y > 0.12 && y < 0.46 - Math.max(0, x - 0.2) * 0.5 && y < (top.get(col(x, z)) ?? -9) - 0.03;
    return cabin || (y < 0.2 && n[v + 1] < -0.5) ? 9 : 0;
  });
  const all = lift(reduce(noScraps(seamed(parts.m, kind, (k) => k < 9), 300), STREET.body, 0.05, 0.35, true));
  all.n = unit(all.n);
  const pick = (test) => sub(all, (_, a) => test(all.tag[a]));
  const paint = pick((k) => k === 1 || k === 2);
  emit('paint', paint, Uint8Array.from({ length: paint.tag.length * 4 }, (_, i) => (i % 4 < 3 && paint.tag[i >> 2] === 2 ? 153 : 255)));
  const trim = pick((k) => k !== 1 && k !== 2);
  const flat = (n, col) => Uint8Array.from({ length: n * 4 }, (_, i) => [...col, 255][i % 4]);
  emit('trim', trim, Uint8Array.from({ length: trim.tag.length * 4 }, (_, i) => [...(trim.tag[i >> 2] === 4 ? COLOURS.head : COLOURS.trim), 255][i % 4]));
  const dark = lift(reduce({ ...panels }, 60, 0.05, 0.1));
  dark.n = normals(dark);
  emit('panels', dark, flat(dark.p.length / 3, COLOURS.black));
  emit('tail', tail, flat(tail.p.length / 3, COLOURS.tail));
  // The glass, cut along who's behind it; the marks (red on its points, 0 to 3: glass, driver, headrest, highlight) are the
  // game's to colour: a driver in the traffic, nobody in a parked one
  for (const [name, g0] of Object.entries(glass)) {
    let g = { p: g0.p, n: g0.n, f: g0.f };
    let mark = new Uint8Array(g.f.length / 3);
    const cut = (field, k) => {
      const d = Float32Array.from({ length: g.p.length / 3 }, (_, v) => field(g.p[v * 3], raise(g.p[v * 3 + 1]), g.p[v * 3 + 2]));
      const [m, side] = slice(g, d);
      const to = new Uint8Array(m.f.length / 3);
      const pos = (v) => (Math.abs(d[v]) < 1e-6 ? true : d[v] > 0);
      let j = 0;
      for (let i = 0; i < g.f.length; i += 3) {
        const [a, b, c] = [pos(g.f[i]), pos(g.f[i + 1]), pos(g.f[i + 2])];
        for (let e = a === b && b === c ? 1 : 3; e > 0; e--, j++) to[j] = side[j] ? k : mark[i / 3];
      }
      [g, mark] = [m, to];
    };
    const seen = SEEN[name];
    if (seen) {
      const across = (x, z) => (name === 'side' ? x : z);
      const oval = ([a, b, ra, rb]) => (x, y, z) => 1 - Math.hypot((across(x, z) - a) / ra, (y - b) / rb);
      if (name === 'screen') cut((x, y, z) => 0.02 - Math.abs(z - 0.045 - (y - 0.5) * 0.12), 3);
      cut(oval(seen.rest), 2);
      cut(oval(seen.torso), 1);
      cut(oval(seen.head), 1);
    }
    const m = lift(reduce(seamed(g, mark, () => true), STREET.glass[name], 0.05, 0.1, true));
    m.n = unit(m.n);
    emit(`glass-${name}`, m, Uint8Array.from({ length: m.tag.length * 4 }, (_, i) => (i % 4 ? 255 : m.tag[i >> 2])));
  }
  wheelOf(STREET.wheel, 16, true);

  // From far away (and the phones' parked ones): a skin shrunk onto it, seen along its length: at each step (NX) the
  // outermost point round its middle (NA), from under the floor up over the roof; then the wing, and plain round wheels.
  // In two: what takes the car's paint, and what doesn't
  const [NX, NA] = [132, 72];
  const [X0, X1] = [-1.3, 1.31];
  const bodyOnly = (i) => !(parts.tag[i] & WING);
  const pts = [];
  const add = (m, of, use) => {
    for (let t = 0; t < m.f.length / 3; t++) {
      if (!use(t)) continue;
      const c = [0, 1, 2].map((k) => [0, 1, 2].reduce((q, e) => q + m.p[m.f[t * 3 + e] * 3 + k] / 3, 0));
      // (the door mirrors left off)
      if (c[2] > 0.445 && c[0] > 0.14 && c[0] < 0.4 && c[1] > 0.4) continue;
      pts.push([...c, of(t)]);
    }
  };
  add(parts.m, (t) => (kind[t] === 1 || kind[t] === 2 ? 1 : kind[t] === 4 ? 4 : 0), bodyOnly);
  for (const g of Object.values(glass)) add(g, () => 3, () => true);
  const low = new Float32Array(NX).fill(9);
  const high = new Float32Array(NX).fill(-9);
  const step = (x) => Math.max(0, Math.min(NX - 1, Math.floor(((x - X0) / (X1 - X0)) * NX)));
  for (const [x, y] of pts) (low[step(x)] = Math.min(low[step(x)], y)), (high[step(x)] = Math.max(high[step(x)], y));
  let mid = Array.from(low, (l, i) => l + (high[i] - l) * 0.42);
  for (let k = 0; k < 6; k++) mid = mid.map((v, i) => (mid[Math.max(0, i - 1)] + v + mid[Math.min(NX - 1, i + 1)]) / 3);
  const R = new Float32Array(NX * NA);
  const T = new Uint8Array(NX * NA);
  for (const [x, y, z, k] of pts) {
    const i = step(x);
    const j = Math.min(NA - 1, Math.floor(((Math.atan2(y - mid[i], z) + Math.PI / 2) / Math.PI) * NA));
    const r = Math.hypot(y - mid[i], z);
    if (r > R[i * NA + j]) (R[i * NA + j] = r), (T[i * NA + j] = k);
  }
  // (an empty step takes its neighbours'; one that stands out from all round it, or falls in, is brought back)
  for (let pass = 0; pass < 3; pass++) {
    const [r0, t0] = [R.slice(), T.slice()];
    for (let i = 0; i < NX; i++)
      for (let j = 0; j < NA; j++) {
        const near = [];
        const votes = [0, 0, 0, 0, 0, 0];
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          const q = Math.max(0, Math.min(NX - 1, i + a)) * NA + Math.max(0, Math.min(NA - 1, j + b));
          if (r0[q]) near.push(r0[q]), votes[t0[q]]++;
        }
        if (!near.length) continue;
        near.sort((a, b) => a - b);
        R[i * NA + j] = near[near.length >> 1];
        // (the lamps' thin lines are kept as they are)
        if (t0[i * NA + j] < 4 || !r0[i * NA + j]) T[i * NA + j] = votes.indexOf(Math.max(...votes));
      }
  }
  const skin = { p: [], f: [] };
  const tags = [];
  for (let i = 0; i < NX; i++)
    for (let j = 0; j <= NA; j++) {
      const an = (j / NA) * Math.PI - Math.PI / 2;
      const r = (R[i * NA + Math.max(0, j - 1)] + R[i * NA + Math.min(NA - 1, j)]) / 2;
      skin.p.push(X0 + ((i + 0.5) / NX) * (X1 - X0), Math.max(0.05, mid[i] + Math.sin(an) * r), j % NA ? Math.cos(an) * r : 0);
    }
  for (let i = 0; i < NX - 1; i++)
    for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j;
      const b = a + NA + 1;
      skin.f.push(a, b, a + 1, b, b + 1, a + 1);
      tags.push(T[i * NA + j], T[i * NA + j]);
    }
  // Its ends closed
  for (const i of [0, NX - 1]) {
    const c = skin.p.push(X0 + ((i + 0.5) / NX) * (X1 - X0), mid[i], 0) / 3 - 1;
    for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j;
      skin.f.push(...(i ? [c, a + 1, a] : [c, a, a + 1]));
      tags.push(T[i * NA + j]);
    }
  }
  const whole = { p: Float32Array.from(skin.p), f: Uint32Array.from(skin.f) };
  whole.n = normals(whole);
  const far = [lift(reduce(seamed(whole, tags, () => true), FAR.body, 0.02, 0.15, true))];
  const wing = reduce(noScraps(seamed(parts.m, parts.tag.map((t) => (t & WING ? (t & PAINT ? 1 : 0) : 9)), (k) => k < 9), 1200), FAR.wing, 0.2, 0.1, true);
  far.push(lift(wing));
  // The tail lamps' blades, stood out of the skin
  far.push({ p: tail.p.map((v, i) => (i % 3 ? v : v - 0.03)), n: tail.n, f: Uint32Array.from(tail.f), tag: new Float32Array(tail.p.length / 3).fill(5) });
  // The wheels: a tyre with a silver face and five dark gaps
  const round = { p: [], n: [], tag: [], f: [] };
  const disc = (cx, r, z, side, k, from = 0, to = Math.PI * 2, r0 = 0) => {
    const o = round.p.length / 3;
    const steps = Math.max(1, Math.round(((to - from) / (Math.PI * 2)) * 14));
    for (let q = 0; q <= steps; q++)
      for (const rr of [r0, r]) {
        const an = from + ((to - from) * q) / steps;
        round.p.push(cx + Math.cos(an) * rr, REAR[1] + Math.sin(an) * rr, z);
        round.n.push(0, 0, side);
        round.tag.push(k);
      }
    for (let q = 0; q < steps; q++) round.f.push(o + q * 2, o + q * 2 + 1, o + q * 2 + 3, o + q * 2, o + q * 2 + 3, o + q * 2 + 2);
  };
  for (const cx of [REAR[0], FRONT[0]]) {
    const o = round.p.length / 3;
    for (let q = 0; q <= 14; q++)
      for (const z of [0.38, 0.565]) {
        const an = (q / 14) * Math.PI * 2;
        round.p.push(cx + Math.cos(an) * 0.2185, REAR[1] + Math.sin(an) * 0.2185, z);
        round.n.push(Math.cos(an), Math.sin(an), 0);
        round.tag.push(6);
      }
    for (let q = 0; q < 14; q++) round.f.push(o + q * 2, o + q * 2 + 2, o + q * 2 + 1, o + q * 2 + 1, o + q * 2 + 2, o + q * 2 + 3);
    disc(cx, 0.2185, 0.565, 1, 6);
    disc(cx, 0.17, 0.572, 1, 7);
    for (let k = 0; k < 5; k++) disc(cx, 0.148, 0.579, 1, 6, k * 1.2566 + 0.3, k * 1.2566 + 0.98, 0.05);
  }
  far.push({ p: Float32Array.from(round.p), n: Float32Array.from(round.n), tag: Float32Array.from(round.tag), f: Uint32Array.from(round.f) });
  const FAR_COLOURS = { 0: COLOURS.trim, 3: hex('#5cc8e8'), 4: COLOURS.head, 5: COLOURS.tail, 6: hex('#17151f'), 7: hex('#b9bfd2') };
  for (const [name, use] of [['far-paint', (k) => k === 1], ['far-trim', (k) => k !== 1]]) {
    const some = far.map((m) => sub(m, (_, a) => use(m.tag[a])));
    const o = { p: [], n: [], f: [], c: [] };
    for (const m of some) {
      const at = o.p.length / 3;
      o.p.push(...m.p);
      o.n.push(...unit(m.n));
      for (const v of m.f) o.f.push(v + at);
      for (const k of m.tag) o.c.push(...(FAR_COLOURS[k] ?? [255, 255, 255]), 255);
    }
    emit(name, { p: Float32Array.from(o.p), n: Float32Array.from(o.n), f: Uint32Array.from(o.f) }, Uint8Array.from(o.c));
  }
  write(OUT.replace('.glb', '-street.glb'));
}

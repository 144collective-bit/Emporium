// What the cars' converters share (car-model.mjs, the Hyper Comet's; street-gt.mjs, the Street GT's): cutting a mesh
// along a line, smoothing it, bringing it down, and writing the packed file glb.ts reads.
import fs from 'node:fs';
import { MeshoptSimplifier as Simplifier, MeshoptEncoder as Encoder } from 'meshoptimizer';

const t0 = Date.now();
export const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
await Simplifier.ready;
await Encoder.ready;

/* ---------- Tools: a mesh is { p, c, f } with fields per vertex ---------- */

/** Only the triangles `keep` says, their vertices packed; `extra` per-vertex arrays (of `w` numbers) go along */
export function sub(m, keep) {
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
export function slice(m, field) {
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
export function smooth(m, a, w, times) {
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
export function normals(m) {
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
export function unit(a) {
  for (let i = 0; i < a.length; i += 3) {
    const l = Math.hypot(a[i], a[i + 1], a[i + 2]) || 1;
    a[i] /= l;
    a[i + 1] /= l;
    a[i + 2] /= l;
  }
  return a;
}
/** How far inside a polygon a point is (negative outside) */
export function inPoly(poly, x, y) {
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
export function reduce(m, tris, error = 0.01, weight = 0.35, across = false, flags = []) {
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
  const [f, err] = Simplifier.simplifyWithAttributes(m.f, m.p, 3, m.n, 3, [weight, weight, weight], null, tris * 3, error, flags);
  const out = sub({ ...m, f }, () => true);
  log('  reduced', m.f.length / 3, 'to', out.f.length / 3, 'error', err.toFixed(4));
  return out;
}

/** Drop loose scraps under `least` triangles */
export function noScraps(m, least) {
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
/** An outline with its corners rounded, no more than `r` off each side of one */
export const rounded = (poly, r, times = 3) => {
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
/** Meshes in one (points, normals, marks) */
export const joined = (list, mark = 0) => {
  const [p, n, tag, f] = [[], [], [], []];
  for (const m of list) {
    const o = p.length / 3;
    for (const x of m.p) p.push(x);
    for (const x of m.n) n.push(x);
    for (let i = 0; i < m.p.length / 3; i++) tag.push(m.tag ? m.tag[i] : mark);
    for (const i of m.f) f.push(i + o);
  }
  return { p: Float32Array.from(p), n: Float32Array.from(n), tag: Float32Array.from(tag), f: Uint32Array.from(f) };
};
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Split the vertices where the marks change, so a colour's edge is a seam the reducing keeps */
export function seamed(m, tag, keep) {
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
/** The inside of a skin: turned round and set in, joined to it along its open edges (the windows, the doorway) where `join` says */
export function lining(m, thick, where, join = () => true) {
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
      if (count.get(a < b ? `${a}_${b}` : `${b}_${a}`) !== 1 || (p[a * 3 + 2] < 1e-4 && p[b * 3 + 2] < 1e-4) || !join(p[a * 3], p[a * 3 + 1], p[a * 3 + 2])) continue;
      const [oa, ob] = [a, b].map((v) => P2.push([p[v * 3], p[v * 3 + 1], p[v * 3 + 2]]) - 1);
      F2.push(ob, oa, inner(a), ob, inner(a), inner(b));
    }
  }
  const r = { p: Float32Array.from(P2.flat()), f: Uint32Array.from(F2) };
  r.n = normals(r);
  return r;
}
/**
 * The street cars' glass, solid, cut along who's behind it: a mark a triangle (0 the glass, 1 the driver, 2 a headrest,
 * 3 a highlight, from `shine`). `seen` its ovals [across, up, half its width, half its height], from the side or the front
 */
export function behind(glass, side, seen, shine, raise = (y) => y) {
  let g = glass;
  let mark = new Uint8Array(g.f.length / 3);
  const cut = (field, k) => {
    const d = Float32Array.from({ length: g.p.length / 3 }, (_, v) => field(g.p[v * 3], raise(g.p[v * 3 + 1]), g.p[v * 3 + 2]));
    const [m, on] = slice(g, d);
    const to = new Uint8Array(m.f.length / 3);
    const pos = (v) => (Math.abs(d[v]) < 1e-6 ? true : d[v] > 0);
    let j = 0;
    for (let i = 0; i < g.f.length; i += 3) {
      const [a, b, c] = [pos(g.f[i]), pos(g.f[i + 1]), pos(g.f[i + 2])];
      for (let e = a === b && b === c ? 1 : 3; e > 0; e--, j++) to[j] = on[j] ? k : mark[i / 3];
    }
    [g, mark] = [m, to];
  };
  const oval = ([a, b, ra, rb]) => (x, y, z) => 1 - Math.hypot(((side ? x : z) - a) / ra, (y - b) / rb);
  if (shine) cut(shine, 3);
  cut(oval(seen.rest), 2);
  cut(oval(seen.torso), 1);
  cut(oval(seen.head), 1);
  return [g, mark];
}

/* ---------- Written: small whole numbers, packed with meshopt (glb.ts reads it) ---------- */

export function write(OUT, out, generator) {
const bufs = [];
let size = 0;
const json = { asset: { version: '2.0', generator }, extensionsUsed: ['EXT_meshopt_compression', 'KHR_mesh_quantization'], extensionsRequired: ['EXT_meshopt_compression', 'KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [{}], accessors: [], bufferViews: [], buffers: [] };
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

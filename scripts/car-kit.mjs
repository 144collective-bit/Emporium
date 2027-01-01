// What the cars' own parts are drawn with (street-gt.mjs, mud-buster.mjs): shapes with their colours on their points,
// sharp where their faces meet and smooth under that, and the edges a cut leaves joined to what's behind them.
import * as THREE from 'three';
import { slice, sub } from './car-tools.mjs';

/** A shape sharp where its faces meet over `crease` radians, smooth under it */
export function crisp(p, f, crease) {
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
export class Kit {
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
  /** A plate cut to an outline [u, v]: `at(u, v, off)` where a point of it is, `deep` thick, its edges bevelled (`bevel` 0: square) */
  plate(poly, at, deep, colour, { bevel = 0.003, back = false, ...o } = {}) {
    const flat = (i) => [0, -deep].every((h) => Math.abs(at(...poly[i], h)[2]) < 1e-6);
    const mid = (i) => flat(i) && flat((i + 1) % poly.length);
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
        // (the edge on the car's middle stays there: its other half carries on from it)
        const [x, y] = [mid((i + n - 1) % n), mid(i)];
        const turn = m[0] * w[1] - m[1] * w[0];
        if (x !== y && Math.abs(turn) > 0.05) {
          const [s, t] = [x ? 0 : k, y ? 0 : k];
          return [b[0] + (s * w[1] - t * m[1]) / turn, b[1] + (t * m[0] - s * w[0]) / turn];
        }
        return [b[0] + ((m[0] + w[0]) * k) / Math.max(0.5, d), b[1] + ((m[1] + w[1]) * k) / Math.max(0.5, d)];
      });
    };
    const top = inner(bevel);
    const n = poly.length;
    const rings = [poly.map((q) => at(...q, -deep)), ...(bevel ? [poly.map((q) => at(...q, -bevel))] : []), top.map((q) => at(...q, 0))];
    const last = rings.length - 1;
    const p = rings.flat(2);
    const f = [];
    for (let r = 0; r < last; r++) for (let i = 0; i < n; i++) if (!mid(i)) f.push(r * n + i, r * n + ((i + 1) % n), r * n + n + ((i + 1) % n), r * n + i, r * n + n + ((i + 1) % n), r * n + n + i);
    const tri = THREE.ShapeUtils.triangulateShape(top.map((q) => new THREE.Vector2(...q)), []);
    for (const t of tri) f.push(...t.map((v) => v + last * n));
    if (back) for (const t of tri) f.push(...[...t].reverse());
    // (turned to face the way `at` says out is)
    const [a, b, c] = tri[0].map((v) => rings[last][v]);
    const out = at(...top[0], 1).map((v, k) => v - rings[last][0][k]);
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
/** Each open edge of a mesh joined to where `to` puts it (null: left) */
export function edges(m, to, colour, kit) {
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

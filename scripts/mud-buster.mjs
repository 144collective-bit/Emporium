// The Mud Buster's model (docs/car-models-plan.md, Phase 5): the owner's Meshy mesh of an armoured 4x4, drawn again in clean
// plates.
//
//   node scripts/mud-buster.mjs [out.glb]
//
// Two files: yours (out.glb), and the base's, the parked and the far ones' beside it (out-street.glb).
//
// The mesh (the owner's upload of 2027-01-01) isn't kept in the repository, nor read here: it's all flat armour, lumpy
// where a scan is, so its plates were measured off it (the stance, the sloped screen, the humped back and its long
// slope, the angled flares, the bumpers, the light bar, the spotlight, the aerials) and are put together here as solids
// with their edges taken off. Its badge, its tail's tangle of hooks and its speckle are left out. Taller than it by a
// fifth, to take Degen and the Mud Buster's big wheels. Worked out on the right half (z > 0) and mirrored by the game
// (carmesh.ts), but for what's on one side only (`extras`). In car space: +x the front, y up, +z the right.
import * as THREE from 'three';
import { Kit, edges } from './car-kit.mjs';
import { behind, hex, inPoly, joined, log, reduce, rounded, seamed, slice, sub, unit, write } from './car-tools.mjs';

const [, , OUT = 'src/assets/models/mud-buster.glb'] = process.argv;
const mix = (a, b, t) => a + (b - a) * t;
const C = { trim: hex('#35333f'), black: hex('#16141d'), dark: hex('#24222d'), steel: hex('#8e8aa3'), red: hex('#e0243c'), tyre: hex('#1b1922'), tread: hex('#26242f'), white: hex('#f3f2f7'), amber: hex('#ff9d2e'), lamp: hex('#fff3c4'), glass: hex('#5cc8e8'), rim: hex('#4d4a5c') };

/* ---------- Where things are ---------- */

const [REAR, FRONT, R] = [-0.735, 0.81, 0.3];
const [WHEEL_Z, HALF_W] = [0.465, 0.112];
/** Its side: how far out it is under its belt line, and how it leans in over it */
const [SIDE, BELT, LEAN] = [0.505, 0.8, 0.3824];
const sideZ = (y) => (y < 0.4 ? SIDE - (0.4 - y) * 0.385 : y < BELT ? SIDE : SIDE - (y - BELT) * LEAN);
/** The screen's slope, and the long one down its back: x and y along each */
const screenX = (y) => 0.465 - ((y - 0.86) * 0.195) / 0.28;
const backY = (x) => 1.2 + ((x + 0.64) * 0.275) / 0.63;
/** Its nose's face */
const noseX = (y) => 1.165 + ((y - 0.5) * 0.03) / 0.265;

/** From the side: [x, y] */
const DOOR = rounded([[0.372, 0.345], [0.372, 0.86], [0.362, 0.905], [0.283, 1.082], [0.262, 1.095], [-0.385, 1.095], [-0.4, 1.08], [-0.4, 0.66], [-0.315, 0.5], [-0.315, 0.345]], 0.014, 2);
const WINDOW = rounded([[0.325, 0.842], [0.322, 0.885], [0.25, 1.05], [-0.315, 1.05], [-0.352, 1.014], [-0.352, 0.88], [-0.312, 0.842]], 0.014, 2);
/** From the front: [z, y] */
const SCREEN = rounded([[-0.05, 1.105], [0.315, 1.105], [0.345, 1.085], [0.408, 0.91], [0.4, 0.893], [-0.05, 0.893]], 0.014, 2);
const GRILLE = rounded([[-0.05, 0.752], [0.215, 0.752], [0.229, 0.738], [0.229, 0.64], [0.215, 0.626], [-0.05, 0.626]], 0.008, 2);
/** From above, on the long slope: [z, x] */
const BACK = rounded([[-0.05, -0.705], [0.272, -0.705], [0.29, -0.725], [0.29, -0.862], [0.272, -0.88], [-0.05, -0.88]], 0.01, 2);
/** An arch's opening: eight-sided over the wheel */
const arch = (cx, points = 1) => {
  const k = 0.337;
  const t = k * Math.tan(Math.PI / 8);
  // (cut away under the bumpers: ahead of the front one, behind the back one)
  const way = cx > 0 ? 1 : -1;
  const foot = cx > 0 ? [[cx + 0.5, 0.602], [cx + t + 0.035, 0.602]] : [[cx - 0.5, 0.5], [cx - k + 0.05, 0.5]];
  const q = [[cx + way * 0.5, -0.1], ...foot, [cx + way * t, R + k], [cx - way * t, R + k], [cx - way * k, R + t], [cx - way * k, -0.1]];
  return points ? rounded(q, 0.02, 2) : q;
};
const ARCHES = [arch(FRONT), arch(REAR)];

/* ---------- Solids with flat faces, their edges taken off ---------- */

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit3 = (a) => a.map((v) => v / Math.hypot(...a));
/** A face: which way is out, and how far; `open` it isn't drawn and its edges stay sharp (another solid carries on there) */
const face = (n, at, open = false) => ({ n: unit3(n), d: dot(unit3(n), at), open });
/** Through three points, its outside the side `out` is on */
const through = (a, b, c, out, open) => {
  const n = cross(minus(b, a), minus(c, a));
  return face(dot(n, minus(out, a)) > 0 ? n : n.map((v) => -v), a, open);
};
/** The faces along x's side view: an outline [x, y, open] going round (the face from each point to the next) */
const round = (poly) => {
  const area = poly.reduce((s, q, i) => s + q[0] * poly[(i + 1) % poly.length][1] - q[1] * poly[(i + 1) % poly.length][0], 0);
  return poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const n = [b[1] - a[1], a[0] - b[0], 0];
    return face(area > 0 ? n : n.map((v) => -v), [a[0], a[1], 0], !!a[2]);
  });
};
/** ... along the car, from [y, z] to [y, z]; and standing up, from [x, z] to [x, z] */
const along = ([y0, z0], [y1, z1]) => face(y1 > y0 ? [0, z0 - z1, y1 - y0] : [0, z1 - z0, y0 - y1], [0, y0, z0]);
const plan = ([x0, z0], [x1, z1]) => face(x1 > x0 ? [z0 - z1, 0, x1 - x0] : [z1 - z0, 0, x0 - x1], [x0, 0, z0]);
const MID = { n: [0, 0, -1], d: 0, open: true };

/** A solid's skin from its faces, `bevel` off each edge: the faces flat, the strips between them turning from one to the next */
function solid(faces, bevel) {
  const clip = (poly, { n, d }, e) => {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const [a, b] = [poly[i], poly[(i + 1) % poly.length]];
      const [s, t] = [dot(n, a.p) - d, dot(n, b.p) - d];
      const at = () => a.p.map((v, k) => v + ((b.p[k] - v) * s) / (s - t));
      if (s <= 0) out.push(a);
      if (s <= 0 && t > 0) out.push({ p: at(), e });
      if (s > 0 && t <= 0) out.push({ p: at(), e: a.e });
    }
    return out;
  };
  const cut = (i, by) => {
    const { n, d } = faces[i];
    const u = unit3(Math.abs(n[1]) < 0.9 ? cross(n, [0, 1, 0]) : cross(n, [1, 0, 0]));
    const v = cross(n, u);
    let poly = [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([a, b]) => ({ p: n.map((q, k) => q * d + u[k] * a + v[k] * b), e: -1 }));
    faces.forEach((q, j) => {
      if (j === i) return;
      const sin = Math.sqrt(Math.max(0, 1 - dot(n, q.n) ** 2));
      if (sin < 1e-4) return;
      // (a soft corner needs less off it)
      poly = clip(poly, { n: q.n, d: q.d - (q.open ? 0 : by * sin) }, j);
    });
    return poly;
  };
  const [p, n, f, slants] = [[], [], [], []];
  const put = (pts, ns) => {
    const o = p.length / 3;
    pts.forEach((q, k) => (p.push(...q), n.push(...ns[k])));
    const want = ns.reduce((s, q) => [s[0] + q[0], s[1] + q[1], s[2] + q[2]], [0, 0, 0]);
    for (let k = 1; k + 1 < pts.length; k++) f.push(...(dot(cross(minus(pts[k], pts[0]), minus(pts[k + 1], pts[0])), want) > 0 ? [o, o + k, o + k + 1] : [o, o + k + 1, o + k]));
  };
  const near = (a, b) => Math.hypot(...minus(a, b)) < 1e-6;
  const inner = faces.map((q, i) => (q.open ? [] : cut(i, bevel)));
  const outer = faces.map((q, i) => (q.open ? [] : cut(i, 0)));
  inner.forEach((poly, i) => poly.length > 2 && put(poly.map((q) => q.p), poly.map(() => faces[i].n)));
  if (bevel) {
    // (the strips)
    const edge = (i, j) => {
      const k = inner[i].findIndex((q) => q.e === j);
      return k < 0 ? null : [inner[i][k].p, inner[i][(k + 1) % inner[i].length].p];
    };
    for (let i = 0; i < faces.length; i++)
      for (let j = i + 1; j < faces.length; j++) {
        if (faces[i].open || faces[j].open) continue;
        const [a, b] = [edge(i, j), edge(j, i)];
        if (!a || !b) continue;
        const [q, r] = Math.hypot(...minus(a[0], b[0])) < Math.hypot(...minus(a[0], b[1])) ? [b[0], b[1]] : [b[1], b[0]];
        put([a[0], a[1], r, q], [faces[i].n, faces[i].n, faces[j].n, faces[j].n]);
        const m = unit3(faces[i].n.map((v, k) => v + faces[j].n[k]));
        slants.push({ n: m, d: dot(m, a[0]) });
      }
    // (the corners: what's still open, filled)
    const key = (v) => [0, 1, 2].map((k) => Math.round(p[v * 3 + k] * 1e5)).join();
    const next = new Map();
    for (let i = 0; i < f.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const [a, b] = [f[i + k], f[i + ((k + 1) % 3)]];
        if (key(a) === key(b)) continue;
        const back = `${key(b)}|${key(a)}`;
        const [way, there] = [`${key(a)}|${key(b)}`, next.get(back)];
        // (an edge can be open twice over, where four faces meet)
        if (there?.length) there.pop();
        else next.set(way, [...(next.get(way) ?? []), [b, a]]);
      }
    const from = new Map();
    for (const [a, b] of [...next.values()].flat()) from.set(key(a), [...(from.get(key(a)) ?? []), [a, b]]);
    const loops = [];
    while (from.size) {
      // (two gaps can meet at a point: each time the walk comes back to where it's been, that's one closed)
      const path = [];
      let at = from.keys().next().value;
      while (from.has(at)) {
        const [[a, b], ...rest] = from.get(at);
        if (rest.length) from.set(at, rest);
        else from.delete(at);
        path.push(a);
        at = key(b);
        const i = path.findIndex((v) => key(v) === at);
        if (i >= 0) loops.push(path.splice(i));
      }
    }
    for (const loop of loops) {
      if (loop.length < 3 || loop.length > 9) continue;
      const [pts, ns] = [p, n].map((l) => loop.map((v) => l.slice(v * 3, v * 3 + 3)));
      put(pts, ns);
      // (what's over the corner isn't inside it either: another solid's skin there stays)
      const m = unit3([0, 1, 2].map((k) => ns.reduce((s, q) => s + q[k], 0)));
      slants.push({ n: m, d: Math.max(...pts.map((q) => dot(m, q))) });
    }
  }
  return { m: { p: Float32Array.from(p), n: Float32Array.from(n), f: Uint32Array.from(f) }, slants };
}

/* ---------- The body's ---------- */

const FRONT_END = [
  MID,
  ...round([[0.3, 0.3], [1.0, 0.3], [1.165, 0.5], [1.195, 0.765], [1.16, 0.802], [0.3, 0.887, true]]),
  // (its sides closing to the nose, the corner the indicator's on, its shoulders)
  face([0, 0, 1], [0, 0, SIDE]),
  plan([0.5, SIDE], [1.17, 0.47]),
  plan([1.085, 0.478], [1.19, 0.375]),
  through([0.465, BELT, SIDE], [0.465, 0.874, 0.43], [1.16, 0.742, 0.47], [0.6, 1.2, 0.8]),
  along([0.27, 0.455], [0.4, SIDE]),
];
const CABIN = [
  MID,
  ...round([[-0.44, 0.27], [0.42, 0.27], [0.465, 0.86], [0.27, 1.14], [-0.44, 1.145, true]]),
  face([0, 0, 1], [0, 0, SIDE]),
  along([BELT, SIDE], [1.14, sideZ(1.14)]),
  along([0.27, sideZ(0.27)], [0.4, SIDE]),
  along([1.108, sideZ(1.108)], [1.145, 0.33]),
];
const HUMP = [
  MID,
  ...round([[-0.36, 0.3], [-0.36, 1.09], [-0.455, 1.2], [-0.64, 1.2], [-1.27, 0.925], [-1.3, 0.888], [-1.285, 0.72], [-1.08, 0.42], [-1.0, 0.3]].map((q, i) => (i === 0 ? [...q, true] : q))),
  face([0, 0, 1], [0, 0, SIDE]),
  along([BELT + 0.01, SIDE + 0.001], [1.2, sideZ(1.2) + 0.008]),
  along([1.165, sideZ(1.165) + 0.008], [1.2, 0.31]),
  plan([-1.02, SIDE], [-1.3, 0.47]),
  along([0.27, sideZ(0.27)], [0.4, SIDE]),
];
/** A flare: eight-sided, its edge standing out, sloping back to the side all round */
const flare = (cx) => {
  const slope = (a, lip, base) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return through([cx + c * lip, R + s * lip, 0.573], [cx + c * lip - s, R + s * lip + c, 0.573], [cx + c * base, R + s * base, SIDE], [cx + c * 3, R + s * 3, 3]);
  };
  const out = (a, r) => face([Math.cos(a), Math.sin(a), 0], [cx + Math.cos(a) * r, R + Math.sin(a) * r, 0]);
  const at = [0, 1, 2, 3, 4].map((k) => (k * Math.PI) / 4);
  const [lip, base] = [[0.366, 0.378, 0.4, 0.378, 0.366], [0.39, 0.43, 0.49, 0.43, 0.39]];
  return [face([0, 0, 1], [0, 0, 0.573]), { ...face([0, 0, -1], [0, 0, 0.44]), open: true }, face([0, -1, 0], [0, 0.335, 0]), ...at.map((a, k) => slope(a, lip[k], base[k])), ...at.map((a, k) => out(a, base[k] + 0.02))];
};
/** The bonnet's raised middle, and the roof's hatch */
const DOME = [MID, face([0.0985, 1, 0], [1.16, 0.82, 0]), plan([0.56, 0.3], [1.1, 0.262]), through([0.56, 0.895, 0.262], [1.1, 0.84, 0.228], [0.56, 0.86, 0.3], [0.8, 1, 1]), through([1.1, 0.84, 0], [1.1, 0.84, 1], [1.15, 0.79, 0], [2, 1, 0]), face([-1, 0.6, 0], [0.56, 0.87, 0]), { ...face([0, -1, 0], [0, 0.78, 0]), open: true }];
const HATCH = [MID, face([0, 1, 0], [0, 1.159, 0]), plan([-0.3, 0.19], [0, 0.19]), face([1, 0.6, 0], [0.04, 1.145, 0]), face([-1, 0.6, 0], [-0.33, 1.145, 0]), plan([-0.33, 0.14], [-0.27, 0.2]), plan([-0.03, 0.2], [0.04, 0.13]), { ...face([0, -1, 0], [0, 1.1, 0]), open: true }];

const SOLIDS = { front: FRONT_END, cabin: CABIN, hump: HUMP, flareF: flare(FRONT), flareR: flare(REAR), dome: DOME, hatch: HATCH };

/** Every edge over `most` split at its middle, so a line can be cut across it */
function finer(m, most) {
  for (let again = true; again; ) {
    again = false;
    const [p, n, f] = [[...m.p], [...m.n], []];
    const mids = new Map();
    const mid = (a, b) => {
      const l = Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
      if (l <= most) return -1;
      const id = a < b ? `${a},${b}` : `${b},${a}`;
      if (!mids.has(id)) {
        mids.set(id, p.length / 3);
        for (let k = 0; k < 3; k++) p.push((p[a * 3 + k] + p[b * 3 + k]) / 2);
        const q = unit3([0, 1, 2].map((k) => n[a * 3 + k] + n[b * 3 + k]));
        n.push(...q);
      }
      return mids.get(id);
    };
    for (let i = 0; i < m.f.length; i += 3) {
      const t = [m.f[i], m.f[i + 1], m.f[i + 2]];
      const e = [mid(t[0], t[1]), mid(t[1], t[2]), mid(t[2], t[0])];
      const c = e.filter((v) => v >= 0).length;
      if (!c) f.push(...t);
      else if (c === 3) f.push(t[0], e[0], e[2], e[0], t[1], e[1], e[2], e[1], t[2], e[0], e[1], e[2]);
      else if (c === 1) {
        const k = e.findIndex((v) => v >= 0);
        f.push(t[k], e[k], t[(k + 2) % 3], e[k], t[(k + 1) % 3], t[(k + 2) % 3]);
      } else {
        const k = e.findIndex((v) => v < 0);
        const [a, b, d, x, y] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3], e[(k + 1) % 3], e[(k + 2) % 3]];
        f.push(a, b, x, a, x, y, y, x, d);
      }
      again ||= c > 0;
    }
    m = { p: Float32Array.from(p), n: Float32Array.from(n), f: Uint32Array.from(f) };
  }
  return m;
}
const fieldOf = (m, field) => Float32Array.from({ length: m.p.length / 3 }, (_, v) => field(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]));
/** What a field says is inside taken out, along its line */
const cutOut = (m, field) => {
  const [c, side] = slice(m, fieldOf(m, field));
  return sub(c, (t) => !side[t]);
};
/** What's outside a solid, cut along its faces one at a time */
function outside(m, faces) {
  const kept = [];
  for (const { n, d } of faces) {
    const [c, side] = slice(m, fieldOf(m, (x, y, z) => n[0] * x + n[1] * y + n[2] * z - d));
    kept.push(sub(c, (t) => side[t]));
    m = sub(c, (t) => !side[t]);
    if (!m.f.length) break;
  }
  return joined(kept.filter((q) => q.f.length));
}
/** The body in one: each solid's skin outside all the others (where two lie in one plane, the first has it) */
function whole(bevel, step, exact) {
  const names = Object.keys(SOLIDS);
  const made = Object.fromEntries(names.map((k) => [k, solid(SOLIDS[k], bevel)]));
  return joined(
    names.map((k, i) => {
      let m = finer(made[k].m, step);
      names.forEach((o, j) => {
        if (j === i) return;
        // (where the two lie in one plane the first keeps it; anywhere else each runs a hair into the other)
        const mine = [...SOLIDS[k], ...made[k].slants];
        const same = (q) => mine.some((w) => !w.open && dot(w.n, q.n) > 0.99999 && Math.abs(w.d - q.d) < 1e-4);
        const cut = [...SOLIDS[o], ...made[o].slants].filter((q) => q !== MID).map((q) => ({ ...q, d: q.d + (j < i && same(q) ? 0.002 : -0.0008) }));
        // (the light ones' in one go: near enough, in far fewer pieces)
        m = exact ? outside(m, cut) : cutOut(m, (x, y, z) => -cut.reduce((s, q) => Math.max(s, q.n[0] * x + q.n[1] * y + q.n[2] * z - q.d), -9));
      });
      return m;
    }),
  );
}
const inArch = (x, y, z) => (z > 0.2 ? Math.max(...ARCHES.map((a) => inPoly(a, x, y))) : -1);
const openings = (m, windows = true) => {
  m = cutOut(m, inArch);
  m = cutOut(m, (x, y, z) => (x > 1.1 && y > 0.55 ? inPoly(GRILLE, z, y) : -1));
  // (its own floor's drawn below)
  m = cutOut(m, (x, y, z) => (z < 0.44 ? 0.302 - y : -1));
  if (!windows) return m;
  m = cutOut(m, (x, y, z) => (y > 0.87 && x > 0.2 && x < 0.5 ? inPoly(SCREEN, z, y) : -1));
  m = cutOut(m, (x, y, z) => (x < -0.66 && y > 0.9 ? inPoly(BACK, z, x) : -1));
  return cutOut(m, (x, y, z) => (z > 0.3 && y > BELT ? inPoly(WINDOW, x, y) : -1));
};
let car = openings(whole(0.009, 0.045, true));
log('the body', car.f.length / 3);

/* ---------- The marks: the door, its shut line, the bonnet's ---------- */

const [DOOR_BIT, GROOVE] = [2, 4];
let tag = new Uint8Array(car.f.length / 3);
delete car.tag;
function split(field, bit) {
  const d = fieldOf(car, field);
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
split((x, y, z) => (z > 0.3 ? inPoly(DOOR, x, y) : -1), DOOR_BIT);
const line = (d, half = 0.003) => half - Math.abs(d);
/** A groove along where a field's nought: cut down its middle first, so there are points on it however far apart the skin's are */
const groove = (d, within) => {
  split((x, y, z) => (within(x, y, z) > -0.02 ? d(x, y, z) : -1), 0);
  split((x, y, z) => Math.min(line(d(x, y, z)), within(x, y, z)), GROOVE);
};
split((x, y, z) => (z > 0.3 && y < 1.11 && y > 0.33 ? line(inPoly(DOOR, x, y)) : -1), GROOVE);
// (the bonnet's edge, along its shoulders and over the nose)
split((x, y, z) => (y > 0.77 && x > 0.5 && x < 1.13 ? Math.min(line(z - 0.395 + (x - 0.5) * 0.045), 1.128 - x, x - 0.5) : -1), GROOVE);
split((x, y, z) => (y > 0.77 && x > 0.4 && z < 0.4 ? Math.max(Math.min(line(x - 1.128), 0.3675 - z, z - 0.285), Math.min(line(x - 0.5), 0.398 - z, z - 0.325)) : -1), GROOVE);
// (the armour's joints: the hump's plate, and the tail's)
for (const at of [-0.66, -1.205]) groove((x) => x - at, (x, y) => Math.min(y - 0.87, -0.4 - x));

const LOCK = ['LockBorder'];
const skin = reduce(seamed(car, tag, () => true), 9000, 0.0025, 0.5, true, LOCK);
unit(skin.n);
const doorSkin = sub(skin, (_, a) => skin.tag[a] & DOOR_BIT);
const bodySkin = sub(skin, (_, a) => !(skin.tag[a] & DOOR_BIT));

/* ---------- Its parts ---------- */

const half = (poly) => poly.map(([a, b]) => [Math.max(0, a), b]).filter((q, i, l) => q[0] > 0 || l[(i + l.length - 1) % l.length][0] > 0 || l[(i + 1) % l.length][0] > 0);
const by = (poly, a, b, d = 0.004) => Math.abs(inPoly(poly, a, b)) < d;
/** A solid in a kit, in one colour */
const lump = (kit, faces, colour, bevel = 0.006) => kit.mesh(solid(faces, bevel).m, colour);
/** A box of a solid's kind (fewer faces than the kit's), or with no bevel a plain one */
const brick = (kit, [x, y, z], [w, h, d], colour, { bevel = 0.004, rx = 0, ry = 0, rz = 0, a = 255 } = {}) => {
  const e = new THREE.Euler(rx, ry, rz);
  const faces = [[1, 0, 0, w], [-1, 0, 0, w], [0, 1, 0, h], [0, -1, 0, h], [0, 0, 1, d], [0, 0, -1, d]].map(([i, j, k, l]) => {
    const n = new THREE.Vector3(i, j, k).applyEuler(e).toArray();
    return { n, d: dot(n, [x, y, z]) + l / 2, open: false };
  });
  if (z - d / 2 < 1e-6 && z < 1e-6) faces.push(MID);
  const { m } = solid(faces, Math.min(bevel, w / 4, h / 4, d / 4));
  if (m.f.length) kit.list.push({ ...m, c: Uint8Array.from({ length: (m.p.length / 3) * 4 }, (_, i) => [...colour, a][i % 4]) });
  return kit;
};
/** A frame round an opening: from `wide` out of its edge to `lap` in over the glass, standing `up`, and `deep` back to the lining inside */
const frame = (kit, poly, at, colour, { wide = 0.014, lap = 0.012, up = 0.006, mid = false, deep = 0 } = {}) => {
  const n = poly.length;
  const area = poly.reduce((s, q, i) => s + q[0] * poly[(i + 1) % n][1] - q[1] * poly[(i + 1) % n][0], 0);
  const out = (k) =>
    poly.map((b, i) => {
      const nm = (p, q) => {
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        return [((q[1] - p[1]) / l) * Math.sign(area), ((p[0] - q[0]) / l) * Math.sign(area)];
      };
      const [u, w] = [nm(poly[(i + n - 1) % n], b), nm(b, poly[(i + 1) % n])];
      const d = Math.max(0.5, 1 + u[0] * w[0] + u[1] * w[1]);
      return [b[0] + ((u[0] + w[0]) * k) / d, b[1] + ((u[1] + w[1]) * k) / d];
    });
  const rings = [[wide, -0.002], [wide - 0.003, up], [-lap + 0.004, up], [-lap, up - 0.004], [-lap, -(deep || 0.02)], ...(deep ? [[0.005, -deep]] : [])].map(([k, o]) => out(k).map(([a, b]) => at(a, b, o)));
  const use = Array.from({ length: n + 1 }, (_, i) => i % n);
  const one = (r, i) => rings[r][i];
  const [a, b, c] = [one(1, 0), one(1, 1), one(2, 0)];
  const want = minus(at(...poly[0], 1), at(...poly[0], 0));
  const flip = dot(cross(minus(b, a), minus(c, a)), want) < 0;
  kit.skin(rings.map((r) => use.map((i) => r[i])), colour, { crease: 0.5, flip, half: mid });
};
/** A bolt's head on a face: where, which way out */
const bolt = (kit, at, n, r = 0.0065, colour = C.steel, sides = 6) => {
  const g = new THREE.CylinderGeometry(r * 0.8, r, 0.006, sides).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...unit3(n)))).translate(...at);
  kit.geo(g, colour, { crease: 0.3 });
};
const onSide = (x, y, o = 0) => [x, y + (y > BELT ? o * 0.357 : 0), sideZ(y) + (y > BELT ? o * 0.934 : o)];
const onScreen = (z, y, o = 0) => [screenX(y) + o * 0.82, y + o * 0.571, z];
const onBack = (z, x, o = 0) => [x - o * 0.4, backY(x) + o * 0.9165, z];
const onNose = (z, y, o = 0) => [noseX(y) + o, y, z];
const bonnetY = (x) => 0.802 + ((1.16 - x) * 0.085) / 0.86;

/** Everything that isn't skin: `n(own, near, far)` how much of it, by which of the three it's for */
function parts(level) {
  const n = (...a) => a[level];
  const [own, near, far] = [level === 0, level < 2, level === 2];
  const kits = Object.fromEntries(['body', 'door', 'head', 'tail', 'turn', 'panels', 'extras', 'wing'].map((k) => [k, new Kit()]));
  const { body, door, head, tail, turn, panels, extras } = kits;
  const bv = (b) => (own ? b : 0);

  /* The nose: the grille's slats in its mouth, round lamps, the amber ones on its corners */
  body.plate(half(GRILLE.map(([z, y]) => [z * 1.03, y + (y > 0.7 ? 0.01 : -0.01)])), (z, y, o) => onNose(z, y, o - 0.036), 0.004, C.black, { bevel: 0 });
  for (const y of far ? [0.66, 0.72] : [0.646, 0.667, 0.688, 0.709, 0.73]) brick(body, [noseX(y) - 0.014, y, 0], [0.016, n(0.0085, 0.0085, 0.02), 0.456], C.trim, { bevel: bv(0.002), rz: 0.25 });
  if (own) for (const z of [0.075, 0.152]) brick(body, [noseX(0.69) - 0.022, 0.689, z], [0.012, 0.122, 0.006], C.trim, { bevel: 0.001 });
  if (own) frame(body, GRILLE, onNose, C.dark, { wide: 0.011, lap: 0.003, up: 0.006, mid: true });
  {
    const [y, z] = [0.692, 0.302];
    const x = noseX(y);
    const o = { sides: n(28, 12, 8), crease: 0.5 };
    if (near) body.turned([[0.062, -0.01], [0.062, 0.012], [0.057, 0.018], [0.05, 0.014]], [x, y, z], 'x', C.dark, o);
    body.turned(own ? [[0.05, 0.008], [0, 0.008]] : [[0.05, 0.014], [0, 0.014]], [x, y, z], 'x', own ? C.black : C.lamp, o);
    if (own) head.turned([[0.047, 0.008], [0.046, 0.014], [0.036, 0.0215], [0.018, 0.0255], [0, 0.0265]], [x, y, z], 'x', C.white, { sides: 28, crease: 1.2 });
  }
  {
    // (on the corner's own face)
    const [a, b] = [[1.19, 0.375], [1.085, 0.478]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const on = (s, y, o) => [a[0] + u[0] * s - 0.002 + u[1] * o, y, a[1] + u[1] * s - u[0] * o];
    const q = [[0.022, 0.666], [0.022, 0.718], [0.128, 0.718], [0.128, 0.678], [0.116, 0.666]];
    if (near) body.plate(q.map(([s, y]) => [mix(0.075, s, 1.12), mix(0.692, y, 1.3)]), (s, y, o) => on(s, y, o + 0.006), 0.012, C.dark, { bevel: own ? 0.003 : 0 });
    (own ? turn : body).plate(q, (s, y, o) => on(s, y, o + n(0.0115, 0.009, 0.004)), n(0.008, 0.004, 0.003), C.amber, { bevel: own ? 0.003 : 0 });
    if (own) body.plate(q, (s, y, o) => on(s, y, o + 0.0095), 0.006, C.amber, { bevel: 0.002 });
  }

  /* The front bumper: a thick one, its corners swept back, a slot in its middle, two eyes, a plate under it */
  lump(body, [MID, ...round([[1.03, 0.43], [1.2, 0.43], [1.298, 0.5], [1.298, 0.575], [1.268, 0.612], [1.03, 0.612]]), plan([1.298, 0.3], [1.13, 0.563]), face([0, 0, 1], [0, 0, 0.556])], C.trim, bv(0.009));
  if (near) {
    lump(body, [MID, ...round([[1.2, 0.6], [1.262, 0.6], [1.25, 0.642], [1.212, 0.642]]), plan([1.25, 0.2], [1.2, 0.246])], C.trim, bv(0.006));
    brick(body, [1.2985, 0.541, 0], [0.006, 0.03, n(0.34, 0.34)], C.black, { bevel: bv(0.002) });
    for (const z of own ? [0.245] : []) {
      brick(body, [1.3, 0.54, z], [0.02, 0.05, 0.05], C.dark, { bevel: 0.004 });
      body.tube([[1.303, 0.552, z - 0.013], [1.318, 0.552, z - 0.013], [1.322, 0.53, z - 0.011], [1.318, 0.522, z], [1.322, 0.53, z + 0.011], [1.318, 0.552, z + 0.013], [1.303, 0.552, z + 0.013]], 0.0045, C.steel, { sides: 7, steps: 24, half: false });
    }
    if (own) for (const z of [0.05, 0.13]) bolt(body, [1.3, 0.512, z], [1, 0, 0]);
  }
  lump(body, [MID, ...round([[0.98, 0.32], [1.03, 0.28], [1.215, 0.425], [1.165, 0.45]]), plan([1.2, 0.26], [1.0, 0.31])], C.steel, bv(0.005));
  if (own) for (const z of [0.07, 0.15, 0.23]) brick(body, [1.118, 0.346, z], [0.13, 0.006, 0.022], C.dark, { bevel: 0.002, rz: 0.665 });

  /* The bonnet's: louvres either side of its middle, two catches; the screen's wipers */
  const pitch = Math.atan2(0.085, 0.86);
  if (near) {
    const k = n(6, 2);
    brick(body, [0.72, bonnetY(0.72) + 0.001, 0.335], [0.2, 0.006, 0.062], C.black, { bevel: bv(0.002), rz: -pitch });
    for (let i = 0; i < k; i++) {
      const x = 0.72 + ((i - (k - 1) / 2) * 0.18) / k;
      brick(body, [x, bonnetY(x) + 0.006, 0.335], [0.19 / k, 0.004, 0.058], C.dark, { bevel: bv(0.001), rz: 0.3 });
    }
    brick(body, [1.118, bonnetY(1.118) + 0.006, 0.31], [0.045, 0.014, 0.026], C.trim, { bevel: bv(0.004), rz: -pitch });
  }
  if (own) {
    for (const [z0, z1] of [[0.045, 0.285]]) {
      body.tube([onScreen(z0, 0.882, 0.012), onScreen(mix(z0, z1, 0.5), 0.915, 0.018), onScreen(z1 - 0.02, 0.948, 0.014)], 0.0045, C.black, { sides: 6, steps: 10, half: false });
      body.tube([onScreen(z1 - 0.15, 0.908, 0.01), onScreen(z1 + 0.055, 0.972, 0.01)], 0.0055, C.black, { sides: 5, steps: 1, half: false });
      body.turned([[0.012, 0], [0.012, 0.012], [0.008, 0.016], [0, 0.016]], [screenX(0.88) + 0.006, 0.876, z0], 'y', C.dark, { sides: 12 });
    }
  }

  /* The roof's: the light bar over the screen */
  {
    const [x, y] = [0.232, 1.172];
    if (near) for (const z of [0.07, 0.275]) brick(body, [x - 0.006, 1.149, z], [0.04, 0.026, 0.03], C.black, { bevel: bv(0.003) });
    brick(body, [x, y + 0.006, n(0.175, 0.175, 0.16)], [0.06, 0.044, n(0.31, 0.31, 0.32)], C.trim, { bevel: bv(0.008) });
    for (const z of far ? [0.175] : [0.06, 0.1175, 0.175, 0.2325, 0.29]) {
      const w = far ? 0.27 : 0.044;
      const amber = !far && Math.abs(z - 0.175) < 0.07;
      if (own) brick(body, [x + 0.029, y + 0.006, z], [0.008, 0.033, 0.05], C.black, { bevel: 0.002 });
      brick(own && !amber ? head : body, [x + n(0.034, 0.031, 0.031), y + 0.006, z], [n(0.008, 0.006, 0.004), 0.025, w], amber ? C.amber : own ? C.white : C.lamp, { bevel: bv(0.003) });
    }
  }
  if (own) {
    // (the hatch's hinges and its pull, the gutter along the roof's edge)
    for (const z of [0.06, 0.13]) brick(body, [-0.325, 1.158, z], [0.03, 0.014, 0.035], C.trim, { bevel: 0.003 });
    body.tube([[-0.02, 1.157, 0.03], [-0.02, 1.172, 0.035], [-0.02, 1.172, 0.09], [-0.02, 1.157, 0.095]], 0.0055, C.trim, { sides: 6, steps: 14, half: false });
    for (const [x, z] of [[0.02, 0.165], [-0.14, 0.175], [-0.305, 0.165]]) bolt(body, [x, 1.16, z], [0, 1, 0], 0.006);
  }

  /* The side's: the door's hinges, its handle and mirror; the vents behind it, the filler, the step */
  if (near) {
    const pad = (kit, x, y, w, h, o, t, colour, b = 0.004) => kit.plate([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], (a, c, q) => onSide(a, c, o + q), t, colour, { bevel: own ? b : 0 });
    pad(door, -0.3, 0.715, 0.125, 0.052, 0.002, 0.008, C.black);
    brick(door, [-0.297, 0.722, SIDE + 0.012], [0.095, 0.017, 0.013], C.trim, { bevel: bv(0.005) });
    if (own) {
      door.turned([[0.008, 0], [0.007, 0.004], [0, 0.0045]], [-0.335, 0.697, SIDE + 0.003], 'z', C.steel, { sides: 12 });
      for (const y of [0.47, 0.73]) {
        brick(door, [0.335, y, SIDE + 0.006], [0.062, 0.042, 0.012], C.trim, { bevel: 0.004 });
        door.turned([[0.0095, -0.024], [0.0095, 0.024]], [0.377, y, SIDE + 0.01], 'y', C.dark, { sides: 10 });
        door.turned([[0.0095, 0.024], [0.006, 0.028], [0, 0.028]], [0.377, y, SIDE + 0.01], 'y', C.dark, { sides: 10 });
        for (const x of [0.317, 0.345]) bolt(door, [x, y, SIDE + 0.014], [0, 0, 1], 0.006);
      }
      // (a plate bolted along the door's foot)
      door.plate([[-0.285, 0.415], [0.34, 0.415], [0.34, 0.45], [0.325, 0.465], [-0.285, 0.465]], (x, y, o) => [x, y, SIDE + 0.006 + o], 0.01, C.trim, { bevel: 0.004 });
      for (let i = 0; i < 6; i++) bolt(door, [-0.255 + i * 0.113, 0.44, SIDE + 0.008], [0, 0, 1], 0.006);
    }
    // (the mirror: two arms, a tall box, its glass to the back)
    for (const y of own ? [0.868, 0.94] : [0.9]) door.tube([[0.33, y, sideZ(y) - 0.005], [0.345, y + 0.004, sideZ(y) + 0.05], [0.347, y + 0.006, 0.57]], 0.0075, C.trim, { sides: n(8, 4), steps: n(8, 1), half: false });
    brick(door, [0.35, 0.917, 0.585], [0.038, 0.13, 0.072], C.trim, { bevel: bv(0.01), ry: 0.12 });
    brick(door, [0.3295, 0.917, 0.5875], [0.004, 0.108, 0.054], C.steel, { bevel: bv(0.002), ry: 0.12 });
    // (the vents)
    pad(body, -0.555, 0.985, 0.14, 0.075, 0.011, 0.01, C.black);
    for (const y of own ? [0.965, 0.986, 1.007] : [0.985]) body.plate([[-0.617, y - 0.007], [-0.493, y - 0.007], [-0.493, y + 0.007], [-0.617, y + 0.007]], (x, c, o) => onSide(x, c, 0.016 + o + (y + 0.007 - c) * 0.35), 0.004, C.trim, { bevel: own ? 0.0015 : 0 });
    if (own) {
      // (the filler's cap, and a step let into the corner)
      pad(body, -0.72, 0.945, 0.075, 0.06, 0.012, 0.01, C.dark);
      const c = onSide(-0.72, 0.945, 0.016);
      const g = new THREE.CylinderGeometry(0.019, 0.021, 0.012, 14).rotateX(Math.PI / 2 - 0.365).translate(...c);
      body.geo(g, C.steel, { crease: 0.5 });
      for (const x of [-0.5, -0.61]) bolt(body, onSide(x, 1.04, 0.009), [0, 0.357, 0.934]);
    }
  }
  // The black band along its back, its corner's box, and their lamps
  const band = (x0, x1, y0, y1, z, cut = 0) => [...round([[x0, y0], [x1, y0], [x1 + cut, y1], [x0 - cut, y1]]), face([0, 0, 1], [0, 0, z]), along([y1 - 0.03, z], [y1, z - 0.014]), { ...face([0, 0, -1], [0, 0, 0.36]), open: true }];
  lump(body, band(-1.03, -0.43, 0.798, 0.862, 0.521), C.trim, bv(0.005));
  lump(body, [...round([[-1.0, 0.875], [-1.3, 0.875], [-1.312, 0.84], [-1.3, 0.69], [-1.17, 0.62], [-1.1, 0.72], [-1.0, 0.79]]), face([0, 0, 1], [0, 0, 0.5215]), plan([-1.25, 0.5215], [-1.31, 0.475]), { ...face([0, 0, -1], [0, 0, 0.44]), open: true }], C.trim, bv(0.006));
  for (const [x, w] of near ? [[-0.53, 0.075], [-0.72, 0.1], [-0.91, 0.1]] : []) {
    if (own) turn.plate([[x - w / 2, 0.822], [x + w / 2, 0.822], [x + w / 2, 0.84], [x - w / 2, 0.84]], (a, y, o) => [a, y, 0.5255 + o - Math.max(0, y - 0.832) * 0.45], 0.005, C.amber, { bevel: 0.002 });
    body.plate([[x - w / 2, 0.822], [x + w / 2, 0.822], [x + w / 2, 0.84], [x - w / 2, 0.84]], (a, y, o) => [a, y, 0.5235 + o - Math.max(0, y - 0.832) * 0.45], 0.005, C.amber, { bevel: own ? 0.002 : 0 });
  }
  for (const y of far ? [0.806] : [0.784, 0.828]) {
    const q = [[-1.235, y - n(0.015, 0.015, 0.034)], [-1.1, y - n(0.015, 0.015, 0.034)], [-1.1, y + n(0.015, 0.015, 0.034)], [-1.235, y + n(0.015, 0.015, 0.034)]];
    if (own) turn.plate(q, (x, c, o) => [x, c, 0.5275 + o], 0.006, C.amber, { bevel: 0.003 });
    body.plate(q, (x, c, o) => [x, c, 0.5255 + o], 0.006, C.amber, { bevel: own ? 0.003 : 0 });
  }
  // The step: a tube on brackets, grips along it
  {
    const [y, z] = [0.222, 0.535];
    const o = { sides: n(14, 7, 5), crease: 0.9, half: false };
    const g = new THREE.CylinderGeometry(0.026, 0.026, n(0.7, 0.7, 0.7), o.sides).rotateZ(Math.PI / 2).translate(0.035, y, z);
    body.geo(g, C.trim, { crease: 0.9 });
    if (near) for (const x of [-0.22, 0.29]) brick(body, [x, y + 0.03, z - 0.045], [0.034, 0.022, 0.12], C.black, { bevel: bv(0.003), rx: 0.55 });
    if (own) {
      for (const x of [-0.325, 0.395]) body.turned([[0, -0.012], [0.029, -0.012], [0.03, 0.01], [0.026, 0.013]], [x, y, z], 'x', C.black, { sides: 14 });
      for (let i = 0; i < 9; i++) brick(body, [-0.205 + i * 0.06, y + 0.026, z], [0.034, 0.007, 0.034], C.black, { bevel: 0.002 });
    }
  }

  /* The long slope's black panel, and the glass let into it */
  {
    const q = [[0, -0.668], [0.3, -0.668], [0.326, -0.694], [0.326, -1.15], [0.3, -1.176], [0, -1.176]];
    const hole = BACK;
    const on = (o1) => (z, x, o) => onBack(z, x, o1 + o);
    if (own) {
      // (round the glass: its four sides)
      const [x0, x1, z1] = [-0.88, -0.705, 0.29];
      void hole;
      for (const s of [[[0, -0.668], [0.3, -0.668], [0.326, -0.694], [0.326, x1], [0, x1]], [[z1, x1], [0.326, x1], [0.326, x0], [z1, x0]], [[0, x0], [0.326, x0], [0.326, -1.15], [0.3, -1.176], [0, -1.176]]]) body.plate(s, on(0.007), 0.012, C.dark, { bevel: 0.0008 });
      frame(body, BACK, (z, x, o) => onBack(z, x, o + 0.006), C.black, { wide: 0.012, lap: 0.01, up: 0.006, mid: true });
      // (ribs pressed in it, a hinge each side, its bolts)
      for (const x of [-0.95, -1.005, -1.06, -1.115]) body.plate([[0.05, x - 0.011], [0.265, x - 0.011], [0.275, x], [0.265, x + 0.011], [0.05, x + 0.011]], on(0.012), 0.008, C.trim, { bevel: 0.003 });
      for (const x of [-0.69, -0.9, -1.03, -1.155]) bolt(body, onBack(0.307, x, 0.009), [-0.4, 0.9165, 0], 0.006);
    } else {
      body.plate(q, on(0.007), 0.012, C.dark, { bevel: 0 });
      if (near) for (const x of [-0.97, -1.06]) body.plate([[0.05, x - 0.014], [0.27, x - 0.014], [0.27, x + 0.014], [0.05, x + 0.014]], on(0.012), 0.006, C.trim, { bevel: 0 });
    }
  }
  // The aerial on its hump
  {
    const o = { half: false, sides: n(12, 5, 3) };
    body.turned([[0.021, -0.01], [0.021, 0.008], [0.014, 0.014], [0.011, 0.05], [0.006, 0.056]], [-0.548, 1.2, 0], 'y', C.black, o);
    body.turned([[0.0042, 0.05], [0.0026, 0.33], [0, 0.332]], [-0.548, 1.2, 0], 'y', C.black, { ...o, sides: n(7, 4, 3) });
  }

  /* The tail: red lamps, its bumper with the plate on it, the hitch, two pipes */
  {
    const tailX = (y) => mix(-1.285, -1.3, (y - 0.72) / 0.168);
    const on = (o1) => (z, y, o) => [tailX(y) - o1 - o, y, z];
    const q = (z0, z1, y0, y1) => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];
    body.plate(q(0.235, 0.452, 0.812, 0.876), on(0.006), 0.01, C.trim, { bevel: own ? 0.003 : 0 });
    if (own) turn.plate(q(0.245, 0.302, 0.821, 0.867), on(0.0125), 0.008, C.amber, { bevel: 0.004 });
    body.plate(q(0.245, 0.302, 0.821, 0.867), on(0.0105), 0.006, C.amber, { bevel: own ? 0.003 : 0 });
    for (const [z0, z1] of far ? [[0.31, 0.444]] : [[0.31, 0.374], [0.38, 0.444]]) tail.plate(q(z0, z1, 0.821, 0.867), on(0.0125), 0.008, C.red, { bevel: own ? 0.004 : 0 });
    lump(body, [MID, ...round([[-1.0, 0.44], [-1.14, 0.47], [-1.325, 0.66], [-1.325, 0.755], [-1.3, 0.79], [-1.0, 0.79]]), plan([-1.325, 0.39], [-1.2, 0.515]), face([0, 0, 1], [0, 0, 0.506])], C.trim, bv(0.009));
    const back = (o1) => (z, y, o) => [-1.325 - o1 - o, y, z];
    body.plate([[0, 0.68], [0.1, 0.68], [0.1, 0.742], [0, 0.742]], back(0.004), 0.006, C.black, { bevel: own ? 0.002 : 0 });
    if (near) body.plate([[0, 0.686], [0.093, 0.686], [0.093, 0.736], [0, 0.736]], back(0.0065), 0.004, C.white, { bevel: own ? 0.001 : 0 });
    if (near) body.plate([[0, 0.704], [0.07, 0.704], [0.07, 0.718], [0, 0.718]], back(0.0085), 0.003, C.trim, { bevel: 0 });
    if (own) {
      for (const z of [0.2, 0.33]) brick(body, [-1.326, 0.71, z], [0.008, 0.02, 0.1], C.black, { bevel: 0.002 });
      brick(body, [-1.24, 0.532, 0], [0.1, 0.05, 0.07], C.black, { bevel: 0.005 });
      for (const z of [0.155, 0.36]) bolt(body, [-1.328, 0.735, z], [-1, 0, 0]);
      for (const z of [0.3]) {
        const p = [-1.19, 0.462, z];
        body.turned([[0.022, 0.05], [0.022, 0], [0.028, 0], [0.029, 0.02], [0.028, 0.2]], p, 'x', C.steel, { sides: 18, crease: 0.5 });
        body.turned([[0, 0.03], [0.022, 0.03]], p, 'x', C.black, { sides: 18 });
      }
    }
  }

  /* Under it: the arches' insides, the floor, the axles and their springs, the flaps */
  for (const [i, a] of ARCHES.entries()) {
    const cx = [FRONT, REAR][i];
    // (its inside stops at the wheel's own width, ahead of it and behind)
    const foot = (own ? a : arch(cx, 0)).map(([x, y]) => [Math.max(cx - 0.345, Math.min(cx + 0.345, x)), Math.max(cx > 0 && x > cx ? 0.44 : 0.27, y)]);
    if (near) body.skin([foot.map(([x, y]) => [x, y, 0.53]), foot.map(([x, y]) => [x, y, 0.3])], C.black, { crease: 1 });
    const z = n(0.3, 0.3, 0.4);
    body.skin([foot.map(([x, y]) => [x, y, z]), foot.map(() => [cx, 0.27, z])], C.black, { crease: 1 });
    if (own) {
      panels.turned([[0.03, 0], [0.03, 0.4], [0, 0.4]], [cx, R, 0], 'z', C.dark, { sides: 12 });
      panels.turned([[0, -0.085], [0.05, -0.07], [0.075, -0.03], [0.075, 0.03], [0.05, 0.07], [0, 0.085]], [cx, R - 0.01, 0.06], 'x', C.trim, { sides: 16, crease: 0.9 });
      // (a spring's coils)
      panels.tube(Array.from({ length: 41 }, (_, k) => [cx + Math.cos(k * 0.785) * 0.033, R + 0.03 + k * 0.0055, 0.245 + Math.sin(k * 0.785) * 0.033]), 0.0065, C.steel, { sides: 5, steps: 80, half: false });
    }
  }
  panels.plate([[-1.06, 0], [1.05, 0], [1.05, 0.3], [0.46, 0.44], [-0.38, 0.44], [-1.06, 0.3]], (x, z, o) => [x, 0.262 - o, z], 0.02, C.black, { bevel: 0, back: true });
  panels.skin([[-0.38, 0.262], [0.46, 0.262]].map(([x, y]) => [[x, y, 0.44], [x, 0.275, 0.46]]), C.black, { flip: true });
  // (the tail's underside, in the dark)
  body.skin([[-1.215, 0.6], [-1.094, 0.412], [-1.0, 0.27]].map(([x, y]) => [[x, y, 0], [x, y, 0.45]]), C.black, { flip: true, crease: 0.5 });
  if (near) brick(body, [REAR - 0.355, 0.33, 0.465], [0.012, 0.24, 0.17], C.black, { bevel: 0, rz: -0.08 });

  /* On one side only: the spotlight on its post by the driver, and the short aerial on the bonnet */
  {
    const o = { half: false, sides: n(18, 6, 5) };
    const at = [0.03, 1.232, -0.265];
    extras.turned([[0.02, 0], [0.02, 0.01], [0.01, 0.016], [0.01, 0.06]], [at[0], 1.142, at[2]], 'y', C.black, { ...o, sides: n(12, 6, 4) });
    extras.turned([[0, -0.05], [0.026, -0.046], [0.043, -0.02], [0.047, 0.02], [0.047, 0.032], [0.041, 0.032]], at, 'x', C.trim, { ...o, crease: 0.7 });
    extras.turned([[0.041, 0.024], [0, 0.024]], at, 'x', C.black, o);
    extras.turned(own ? [[0.039, 0.024], [0.035, 0.03], [0.018, 0.035], [0, 0.036]] : [[0.04, 0.028], [0, 0.028]], at, 'x', C.amber, { ...o, crease: 1.2 });
    const a = [0.56, 0.855, 0.44];
    extras.turned([[0.015, -0.02], [0.015, 0.008], [0.009, 0.012], [0.008, 0.034], [0.004, 0.038]], a, 'y', C.black, { ...o, sides: n(12, 5, 4) });
    extras.turned([[0.0036, 0.03], [0.0022, 0.25], [0, 0.252]], a, 'y', C.black, { ...o, sides: n(6, 3, 3) });
  }
  return kits;
}
/** A wheel: a tall tyre with blocks round its tread, a ring of bolts, eight holes, a deep hub */
function wheelOf(level) {
  const n = (...a) => a[level];
  const own = level === 0;
  const wheel = new Kit();
  const h = HALF_W;
  const o = { half: false };
  const turn = (rows, colour, more) => wheel.turned(rows, [0, 0, 0], 'z', colour, { sides: n(40, 14), crease: 0.5, ...o, ...more });
  const r = R - 0.016;
  turn([[0.17, -h], [0.262, -h], [0.276, -h + 0.01], [r, -h + 0.03], [r, h - 0.03], [0.276, h - 0.01], [0.262, h], ...n([[0.246, h], [0.242, h + 0.004], [0.224, h + 0.004], [0.22, h]], []), [0.186, h - 0.002], [0.182, h - 0.008]], C.tyre, { crease: 0.7 });
  // (its blocks: one over each shoulder, turn about, and bars slanting in from them)
  const N = n(20, 10);
  for (let i = 0; i < N * 2; i++) {
    const s = i % 2 ? -1 : 1;
    const a = (i * Math.PI) / N;
    const put = ([e, q, z]) => [Math.cos(a) * q - Math.sin(a) * e, Math.sin(a) * q + Math.cos(a) * e, z * s];
    const w = n(0.0255, 0.05);
    const box = (pts) => {
      // (eight corners: the foot's four, then the top's)
      const f = [4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
      const p = pts.map(put);
      const c = p.reduce((m, q) => m.map((v, k) => v + q[k] / 8), [0, 0, 0]);
      for (let k = 0; k < f.length; k += 3) {
        const [x, y, z] = [p[f[k]], p[f[k + 1]], p[f[k + 2]]];
        if (dot(cross(minus(y, x), minus(z, x)), minus(x, c)) < 0) [f[k], f[k + 1]] = [f[k + 1], f[k]];
      }
      wheel.add(Float32Array.from(p.flat()), Uint32Array.from(f), C.tread, { crease: 0.3, ...o });
    };
    const b = w * 0.82;
    box([[-w, r - 0.012, h - 0.046], [w, r - 0.012, h - 0.046], [w, 0.262, h - 0.004], [-w, 0.262, h - 0.004], [-b, R, h - 0.042], [b, R, h - 0.042], [b, 0.27, h + 0.003], [-b, 0.27, h + 0.003]]);
    if (own) {
      const e = 0.02;
      box([[-w + e, r - 0.01, -0.012], [w + e - 0.008, r - 0.01, -0.012], [w, r - 0.01, h - 0.05], [-w + 0.006, r - 0.01, h - 0.05], [-b + e, R, -0.009], [b + e - 0.008, R, -0.009], [b, R, h - 0.053], [-b + 0.006, R, h - 0.053]]);
    }
  }
  const rim = { a: 0 };
  turn([[0.184, h - 0.03], [0.184, h + 0.003], [0.18, h + 0.007], [0.158, h + 0.007], [0.154, h + 0.002], [0.15, h - 0.035]], C.white, { ...rim, crease: 0.6 });
  turn([[0.15, h - 0.035], [0.14, h - 0.05], [0.085, h - 0.056], [0.078, h - 0.05], [0.072, h - 0.018], [0.066, h - 0.013], [0.05, h - 0.013]], C.white, { ...rim, crease: 0.6 });
  turn([[0.05, h - 0.013], [0.048, h + 0.008], [0.042, h + 0.014], [0, h + 0.015]], C.trim, { sides: n(20, 8) });
  const ring = (count, q, f) => Array.from({ length: count }, (_, i) => ((i + 0.5) * Math.PI * 2) / count).forEach((a) => f(Math.cos(a) * q, Math.sin(a) * q, a));
  ring(8, 0.113, (x, y, a) => {
    const pts = [[-0.018, -0.02], [-0.018, 0.02], [0.018, 0.027], [0.018, -0.027]].map(([e, t]) => [x + Math.cos(a) * e - Math.sin(a) * t, y + Math.sin(a) * e + Math.cos(a) * t, h - 0.0495]);
    wheel.add(Float32Array.from(pts.flat()), Uint32Array.from([0, 2, 1, 0, 3, 2]), C.black, o);
  });
  if (own) {
    ring(16, 0.169, (x, y) => wheel.turned([[0.0058, 0], [0.0052, 0.006], [0, 0.0065]], [x, y, h + 0.006], 'z', C.steel, { sides: 6, crease: 0.3, ...o }));
    ring(6, 0.059, (x, y) => wheel.turned([[0.0066, 0], [0.0062, 0.009], [0, 0.0095]], [x, y, h - 0.014], 'z', C.steel, { sides: 6, crease: 0.3, ...o }));
  }
  turn([[0, -0.03], [0.17, -0.03], [0.17, -h]], C.black, { sides: n(24, 10) });
  return wheel.one();
}

/* ---------- Yours ---------- */

const out = [];
const emitTo = (list) => (name, m, c) => m.f.length && list.push({ name, p: m.p, n: m.n, c: c ?? m.c, f: m.f });
const shade = (q) => Uint8Array.from({ length: q.tag.length * 4 }, (_, i) => (i % 4 < 3 && q.tag[i >> 2] & GROOVE ? 153 : 255));
{
  const emit = emitTo(out);
  const k = parts(0);
  const { body, door } = k;
  // The edges the cuts leave: the arches', the grille's, the doorway's
  edges(bodySkin, (x, y, z) => (z > 0.4 && ARCHES.some((q) => by(q, x, y)) ? [x, y, Math.min(z, 0.46)] : null), C.black, body);
  edges(bodySkin, (x, y, z) => (x > 1.1 && by(GRILLE, z, y) ? [x - 0.04, y, z] : null), C.dark, body);
  const at = (x, y, z) => z > 0.3 && y > 0.33 && by(DOOR, x, y);
  edges(bodySkin, (x, y, z) => (at(x, y, z) ? [x, y, z - 0.05] : null), C.trim, body);
  edges(bodySkin, (x, y, z) => {
    if (!at(x, y, z)) return null;
    const [gx, gy] = [inPoly(DOOR, x + 1e-3, y) - inPoly(DOOR, x - 1e-3, y), inPoly(DOOR, x, y + 1e-3) - inPoly(DOOR, x, y - 1e-3)];
    const l = Math.hypot(gx, gy) || 1;
    return [x + (gx / l) * 0.003, y + (gy / l) * 0.003, z - 0.002];
  }, C.black, body);
  // The glass in its frames
  frame(body, SCREEN, onScreen, C.black, { wide: 0.02, lap: 0.012, mid: true, deep: 0.0175 });
  frame(door, WINDOW, onSide, C.black, { wide: 0.016, lap: 0.012, deep: 0.0315 });
  const pane = (poly, on, middle) => {
    const g = new Kit();
    g.plate(middle ? half(poly) : poly, (a, b, o) => on(a, b, o - 0.006), 0.002, C.white, { bevel: 0, half: middle });
    const m = g.one();
    return { p: m.p, n: m.n, f: m.f };
  };
  // (behind his seat, a wall across; the door's card, its rest and its pull)
  body.plate([[0, 0.29], [0.47, 0.29], [0.47, 0.82], [0.374, 1.1], [0.335, 1.134], [0, 1.134]], (z, y, o) => [-0.425 + o, y, z], 0.01, C.trim, { bevel: 0 });
  const lined = new Kit();
  lined.plate([[-0.3, 0.36], [0.355, 0.36], [0.355, 0.8], [0.34, 0.825], [-0.37, 0.825], [-0.385, 0.8], [-0.385, 0.67], [-0.3, 0.51]], (x, y, o) => [x, y, SIDE - 0.05 - o], 0.02, C.trim, { bevel: 0.006 });
  lined.box([-0.02, 0.655, SIDE - 0.075], [0.36, 0.035, 0.05], C.dark, { bevel: 0.008 });
  lined.tube([[0.2, 0.7, SIDE - 0.07], [0.19, 0.72, SIDE - 0.095], [0.09, 0.735, SIDE - 0.095], [0.08, 0.72, SIDE - 0.07]], 0.008, C.steel, { sides: 8, half: false });
  // (from the screen's foot back to the dash, and down in front of it: his feet's side of the bonnet)
  body.skin([[0.474, 0.885, 0.405], [0.44, 0.866, 0.425], [0.35, 0.775, 0.47]].map(([x, y, z]) => [[x, y, 0], [x, y, z]]), C.black, { crease: 1.2, half: true });
  body.skin([[0.455, 0.88, 0.41], [0.455, 0.79, 0.49], [0.455, 0.28, 0.45]].map(([x, y, z]) => [[x, y, 0], [x, y, z]]), C.black, { crease: 0.3, half: true });
  // The insides: the cabin's own shape a little smaller, seen from in it, open where the door and the screen are
  const inside = (by, open) => {
    let m = finer(solid(CABIN.map((q) => (q.open ? q : { ...q, d: q.d - by })), 0).m, 0.06);
    for (const q of open) m = cutOut(m, q);
    // (the door's has none of the screen's slope)
    if (by > 0.02) m = sub({ ...m, c: new Uint8Array((m.p.length / 3) * 4) }, (_, a) => Math.abs(m.n[a * 3]) < 0.5);
    for (let i = 0; i < m.f.length; i += 3) [m.f[i + 1], m.f[i + 2]] = [m.f[i + 2], m.f[i + 1]];
    return { p: m.p, n: m.n.map((v) => -v), f: m.f };
  };
  for (const [name, m, kit] of [['body', bodySkin, body], ['door', doorSkin, door]]) {
    emit(`${name}-paint`, m, shade(m));
    emit(`${name}-trim`, kit.one());
  }
  emit('body-lining', inside(0.016, [(x, y, z) => (z > 0.3 ? inPoly(DOOR, x, y) : -1), (x, y, z) => (x > 0.2 && y > 0.87 ? inPoly(SCREEN, z, y + 0.01) : -1), (x) => -0.43 - x]));
  const door0 = (x, y, z) => (z > 0.3 ? -inPoly(DOOR, x, y) : 1);
  edges(doorSkin, (x, y, z) => (by(DOOR, x, y) || by(WINDOW, x, y) ? [x, y - (y > BELT ? 0.011 : 0), z - 0.032] : null), C.trim, lined);
  emit('door-lining', joined([inside(0.03, [door0, (x, y) => (y > BELT ? inPoly(WINDOW, x, y + 0.0112) : -1)]), lined.one()]));
  emit('glass-screen', pane(SCREEN, onScreen, true));
  emit('glass-deck', pane(BACK, onBack, true));
  emit('glass-side', pane(WINDOW, onSide, false));
  for (const name of ['head', 'tail', 'turn', 'panels', 'extras']) emit(name, k[name].one());
  emit('wheel', wheelOf(0));
  write(OUT, out, 'scripts/mud-buster.mjs');
}

/* ---------- The base's: the parked, the driven round and the far ones' ---------- */

/** Who's drawn in its glass, from the side [x, y] and from the front [z, y] (carinside.ts's seat): the driver's head, shoulders and headrest */
const SEEN = {
  side: { head: [-0.14, 0.945, 0.058, 0.07], rest: [-0.245, 0.93, 0.04, 0.05], torso: [-0.18, 0.8, 0.1, 0.095] },
  screen: { head: [0.2, 0.97, 0.06, 0.055], rest: [0.2, 0.97, 0.055, 0.045], torso: [0.2, 0.84, 0.125, 0.085] },
};
{
  const list = [];
  const emit = emitTo(list);
  const plain = (poly) => poly.filter((_, i) => i % 3 !== 1);
  const PANES = { screen: [half(plain(SCREEN)), onScreen], deck: [half(plain(BACK)), onBack], side: [plain(WINDOW), onSide] };
  for (const level of [1, 2]) {
    const far = level === 2;
    // (its windows aren't cut: dark panes lie on it)
    car = openings(whole(0, far ? 0.25 : 0.07), false);
    tag = new Uint8Array(car.f.length / 3);
    delete car.tag;
    if (!far) split((x, y, z) => (z > 0.3 ? inPoly(DOOR, x, y) : -1), DOOR_BIT);
    if (!far) split((x, y, z) => (z > 0.3 && y < 1.11 && y > 0.33 ? line(inPoly(DOOR, x, y), 0.0045) : -1), GROOVE);
    const m = reduce(seamed(car, tag.map((t) => t & GROOVE), () => true), far ? 290 : 1040, far ? 0.03 : 0.006, 0.4, true);
    unit(m.n);
    const k = parts(level);
    const kit = k.body;
    edges(m, (x, y, z) => (z > 0.4 && ARCHES.some((q) => by(q, x, y)) ? [x, y, Math.min(z, 0.46)] : null), C.black, kit);
    if (!far) edges(m, (x, y, z) => (x > 1.1 && by(GRILLE, z, y) ? [x - 0.04, y, z] : null), C.dark, kit);
    kit.list.push(...k.door.list, ...k.panels.list);
    const glassOf = (name, kind) => {
      const [poly, on] = PANES[name];
      const g = new Kit();
      // (the slope's panel stands out further)
      g.plate(poly, (a, b, o) => on(a, b, o + (name === 'deck' ? 0.013 : 0.008)), 0.002, C.white, { bevel: 0, half: kind });
      return g.one();
    };
    for (const name of ['screen', 'deck', 'side']) {
      const [poly, on] = PANES[name];
      const c = [poly.reduce((q, v) => q + v[0], 0) / poly.length, poly.reduce((q, v) => q + v[1], 0) / poly.length];
      // (black round each)
      if (!far) kit.plate(poly.map(([a, b]) => [a === 0 ? 0 : a + Math.sign(a - c[0]) * 0.017, b + Math.sign(b - c[1]) * 0.017]), (a, b, o) => on(a, b, o + (name === 'deck' ? 0.01 : 0.004)), 0.004, C.black, { bevel: 0 });
      const g = glassOf(name, name !== 'side');
      if (far) {
        kit.list.push({ ...g, c: Uint8Array.from(g.c, (_, i) => [...C.glass, 255][i % 4]) });
        continue;
      }
      const [q, mark] = SEEN[name] ? behind(finer({ p: g.p, n: g.n, f: g.f }, 0.05), name === 'side', SEEN[name], name === 'screen' ? (x, y, z) => 0.022 - Math.abs(z - 0.06 - (y - 1) * 0.25) : null) : [g, new Uint8Array(g.f.length / 3)];
      let w = seamed({ p: q.p, n: q.n, f: q.f }, mark, () => true);
      if (SEEN[name]) unit((w = reduce(w, 150, 0.004, 0.3, false)).n);
      emit(`glass-${name}`, w, Uint8Array.from({ length: w.tag.length * 4 }, (_, i) => (i % 4 ? 255 : w.tag[i >> 2])));
    }
    if (far) {
      for (const x of [REAR, FRONT]) {
        const turn = (rows, colour) => kit.turned(rows, [x, R, WHEEL_Z], 'z', colour, { sides: 8, crease: 0.5, half: false });
        turn([[0, -HALF_W], [R, -HALF_W], [R, HALF_W - 0.02], [0.18, HALF_W]], C.tyre);
        turn([[0.18, HALF_W], [0.06, HALF_W - 0.03]], C.rim);
        turn([[0.06, HALF_W - 0.03], [0, HALF_W]], C.trim);
      }
      kit.list.push(...k.tail.list);
      emit('far-paint', m, shade(m));
      emit('far-trim', kit.one());
      continue;
    }
    emit('paint', m, shade(m));
    emit('trim', kit.one());
    emit('tail', k.tail.one());
    emit('extras', k.extras.one());
    emit('wheel', wheelOf(1));
  }
  write(OUT.replace('.glb', '-street.glb'), list, 'scripts/mud-buster.mjs');
}

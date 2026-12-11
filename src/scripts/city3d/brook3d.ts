/*
 * The brook done up, drawn (docs/brook-plan.md; the data is brookdress.ts), a district loaded as you come near
 * (districts.ts `LAZY_DISTRICTS` id `brook`, `BROOK_LAND`), so the boot's size and the south's chunk don't change: a site
 * a tile of what lies along the brook (the shallows, stones and riffles, lily pads, beaches, reeds and rushes, the
 * waterside trees, the stepping stones, the bank path, the ducks, the heron and the angler's rod), and one for Southfold
 * Lane's bridge (its stone faces and arches, drawn at the land's own heights, and its piers). On the rolling ground
 * and lifted with it; the fine pieces (pebbles, reed heads, flowers) near only, and fewer reeds on phones. The solids
 * (the trees' trunks) are joined and the people added on the main thread.
 */
import * as THREE from 'three';
import { Batch, toon } from './kit';
import { site } from './tilework';
import { addSolids } from './solids';
import { addPeople } from './life';
import { BANK, OUTCROP, PLANT, SOIL, STONE, TREE } from './palette';
import { TILE } from './tiles';
import { southLift } from './southground';
import type { Tick } from './world';
import type { Pt } from './south';
import {
  ANGLER,
  BEACHES,
  BRIDGE_FACES,
  BRIDGE_PIERS,
  BROOK_DRESS_SOLIDS,
  BROOK_IDLE,
  BROOK_MOVERS,
  CLUMPS,
  DUCKS,
  GROUND,
  HERON,
  LILIES,
  ON_GROUND,
  ON_WATER,
  PATH_HALF,
  PATH_N,
  PATH_S,
  PIER,
  SHALLOWS,
  STEPS,
  STONES,
  TREES,
  WATER,
  type Waterside,
} from './brookdress';

/** This module's address, for the site worker (districts.ts) */
export const SELF = import.meta.url;

const SHALLOW = toon('#4d7d98');
const RIFFLE = toon('#8fb6cc');
const ROCK = toon(BANK.rock);
const PEBBLE_BED = toon(BANK.pebbles);
const PEBBLE = toon(STONE.edge);
const STEP_TOP = toon(OUTCROP.top);
const REED = toon(TREE.reed);
const RUSH = toon(PLANT.cropDark);
const HEAD = toon(TREE.bark);
const LILY = toon(TREE.lily);
const FLOWER = toon(TREE.lilyFlower);
const WILLOW = toon(TREE.willow);
const ALDER = toon(TREE.elm);
const BARK = toon(TREE.bark);
const TRACK = toon(SOIL.garden);
const FACE = toon(STONE.edge);
const RING = toon(STONE.kerb);
const COPE = toon(STONE.cap);
const DARK = toon('#16141f');
const DUCK = toon('#7a5f45');
const DRAKE = toon('#2a6e48');
const BILL = toon('#e0a63a');
const PALE = toon('#ece8e0');
const HERON_GREY = toon('#8d93a3');
const HERON_DARK = toon('#3a3d4a');
const ROD = toon('#1e1c28');
const LINE = toon('#e8e2f0');
const BUCKET = toon('#2a8a55');

/* ---------- Helpers ---------- */

const V = (p: Pt, y: number) => new THREE.Vector3(p[0], y, p[1]);
/** A flat strip between two lines, facing up */
function strip(a: Pt[], c: Pt[], y: number) {
  const pos: number[] = [];
  const tri = (p: Pt, q: Pt, t: Pt) => {
    const up = (q[1] - p[1]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[1] - p[1]) > 0;
    for (const w of up ? [p, q, t] : [p, t, q]) pos.push(w[0], y, w[1]);
  };
  for (let i = 1; i < a.length; i++) {
    tri(a[i - 1], c[i - 1], c[i]);
    tri(a[i - 1], c[i], a[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
/** A line's two edges `half` either side */
function edges(pts: Pt[], half: number): [Pt[], Pt[]] {
  const l: Pt[] = [];
  const r: Pt[] = [];
  pts.forEach((p, i) => {
    const [a, c] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const n: Pt = [-(c[1] - a[1]) / d, (c[0] - a[0]) / d];
    l.push([p[0] - n[0] * half, p[1] - n[1] * half]);
    r.push([p[0] + n[0] * half, p[1] + n[1] * half]);
  });
  return [l, r];
}
/** A flat outline (x, z) at y, facing up */
function flatPoly(ring: Pt[], y: number) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z))));
  g.rotateX(-Math.PI / 2).translate(0, y, 0);
  g.deleteAttribute('uv');
  return g;
}
/** A box from `a` to `c` (its length), `w` across, y0 to y1 */
function along(b: Batch, a: Pt, c: Pt, w: number, y0: number, y1: number, m: THREE.Material) {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const g = new THREE.BoxGeometry(l, y1 - y0, w)
    .rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0]))
    .translate((a[0] + c[0]) / 2, (y0 + y1) / 2, (a[1] + c[1]) / 2);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** A rod between two points */
function bar(b: Batch, a: THREE.Vector3, c: THREE.Vector3, r: number, m: THREE.Material) {
  const d = c.clone().sub(a);
  const g = new THREE.CylinderGeometry(r * 0.6, r, d.length(), 4)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()))
    .translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2);
  g.deleteAttribute('uv');
  b.add(g, m);
}
const seededAt = (x: number, z: number, k: number) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};
const UP = new THREE.Vector3(0, 1, 0);

/* ---------- What's drawn, by tile ---------- */

interface Cell {
  /** What's drawn flat on the water or the ground (no shadows) */
  flat: ((b: Batch, low: boolean) => void)[];
  /** What stands (casts) */
  tall: ((b: Batch, low: boolean) => void)[];
  reeds: THREE.Matrix4[];
  rushes: THREE.Matrix4[];
  heads: THREE.Matrix4[];
  pebbles: THREE.Matrix4[];
}
const cells = new Map<string, Cell>();
const cellOf = (p: Pt): Cell => {
  const k = `${Math.floor(p[0] / TILE)},${Math.floor(p[1] / TILE)}`;
  let c = cells.get(k);
  if (!c) cells.set(k, (c = { flat: [], tall: [], reeds: [], rushes: [], heads: [], pebbles: [] }));
  return c;
};
/** A line's index ranges by the tile each piece starts in (inclusive, each sharing its last point with the next) */
function runsByCell(pts: Pt[]): [number, number][] {
  const key = (p: Pt) => `${Math.floor(p[0] / TILE)},${Math.floor(p[1] / TILE)}`;
  const out: [number, number][] = [];
  let start = 0;
  for (let i = 1; i < pts.length; i++)
    if (key(pts[i]) !== key(pts[start])) {
      out.push([start, i]);
      start = i;
    }
  if (pts.length - 1 > start) out.push([start, pts.length - 1]);
  return out;
}

function fileAll() {
  // The shallows: pale strips along each edge of the water
  for (const sh of SHALLOWS)
    for (const [i0, i1] of runsByCell(sh.edge)) cellOf(sh.edge[i0]).flat.push((b) => b.add(strip(sh.edge.slice(i0, i1 + 1), sh.inner.slice(i0, i1 + 1), ON_WATER), SHALLOW));
  // The stones, each with a riffle behind it
  for (const s of STONES)
    cellOf(s.at).flat.push((b) => {
      const g = new THREE.DodecahedronGeometry(s.r, 0)
        .scale(1, 0.55, 0.85)
        .rotateY(seededAt(s.at[0], s.at[1], 1) * Math.PI)
        .translate(s.at[0], s.top - s.r * 0.55, s.at[1]);
      g.deleteAttribute('uv');
      b.add(g, ROCK);
      const n: Pt = [-s.t[1], s.t[0]];
      const tail = (k: number, side: number): Pt => [s.at[0] + s.t[0] * (s.r + k * 0.4) + n[0] * side * (0.05 + k * 0.2), s.at[1] + s.t[1] * (s.r + k * 0.4) + n[1] * side * (0.05 + k * 0.2)];
      for (const side of [-1, 1]) b.add(strip([tail(0, side), tail(1, side)], [tail(0, side * 0.4), tail(1, side * 0.75)], ON_WATER + 0.003), RIFFLE);
    });
  // The lily pads (a notch out of each), a flower on some
  for (const l of LILIES)
    cellOf(l.at).flat.push((b, low) => {
      const g = new THREE.CircleGeometry(l.r, 10, l.rot + 0.25, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2).translate(l.at[0], ON_WATER + 0.004, l.at[1]);
      g.deleteAttribute('uv');
      b.add(g, LILY);
      if (l.flower && !low)
        b.detail(() => {
          const f = new THREE.ConeGeometry(0.05, 0.06, 6).translate(l.at[0], ON_WATER + 0.035, l.at[1]);
          f.deleteAttribute('uv');
          b.add(f, FLOWER);
        });
    });
  // The beaches: a bed of pebbles on the bank where the water pulls back
  for (const bc of BEACHES) {
    const c = cellOf(bc.ring[0]);
    c.flat.push((b) => b.add(flatPoly(bc.ring, ON_WATER + 0.006), PEBBLE_BED));
    for (const q of bc.pebbles) c.pebbles.push(new THREE.Matrix4().compose(V(q.p, ON_WATER + 0.006), new THREE.Quaternion(), new THREE.Vector3(q.r, q.r * 0.5, q.r)));
  }
  // The reeds and rushes: thin blades leaning out of each clump, a brown head on some of the reeds
  CLUMPS.forEach((cl, i) => {
    const c = cellOf(cl.at);
    cl.stems.forEach((st, k) => {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.sin(st.yaw), 0, -Math.cos(st.yaw)), st.lean);
      const m = new THREE.Matrix4().compose(V(st.p, GROUND - 0.08), q, new THREE.Vector3(1, st.h, 1));
      // (phones: every other clump, half their stems)
      (m as THREE.Matrix4 & { trim?: boolean }).trim = i % 2 === 1 || k % 2 === 1;
      (cl.rush ? c.rushes : c.reeds).push(m);
      if (!cl.rush && k % 3 === 0) {
        const top = new THREE.Vector3(0, st.h * 0.86, 0).applyQuaternion(q).add(V(st.p, GROUND - 0.08));
        c.heads.push(new THREE.Matrix4().compose(top, q, new THREE.Vector3(1, 1, 1)));
      }
    });
  });
  // The waterside trees
  for (const t of TREES) cellOf(t.at).tall.push((b) => drawTree(b, t));
  // The stepping stones
  for (const s of STEPS)
    cellOf(s.at).tall.push((b) => {
      const g = new THREE.CylinderGeometry(s.r, s.r * 1.12, s.top - (WATER - 0.12), 8).translate(s.at[0], (s.top + WATER - 0.12) / 2, s.at[1]);
      g.deleteAttribute('uv');
      b.add(g, STEP_TOP);
    });
  // The worn path
  for (const line of [PATH_N, PATH_S]) {
    const [l, r] = edges(line, PATH_HALF);
    for (const [i0, i1] of runsByCell(line)) cellOf(line[i0]).flat.push((b) => b.add(strip(l.slice(i0, i1 + 1), r.slice(i0, i1 + 1), ON_GROUND), TRACK));
  }
  // The ducks, the heron, the angler's rod, line and bucket
  for (const d of DUCKS) cellOf(d.at).tall.push((b) => drawDuck(b, d.at, d.yaw, d.drake));
  cellOf(HERON.at).tall.push((b) => drawHeron(b, HERON.at, HERON.yaw));
  cellOf(ANGLER.at).tall.push((b, low) => {
    const dir = new THREE.Vector3(Math.sin(ANGLER.yaw), 0, Math.cos(ANGLER.yaw));
    const a = V(ANGLER.at, GROUND + 0.78).addScaledVector(dir, 0.28);
    const c = a.clone().addScaledVector(dir, 1.7).add(new THREE.Vector3(0, 0.85, 0));
    bar(b, a, c, 0.018, ROD);
    bar(b, c, new THREE.Vector3(c.x + dir.x * 0.3, WATER, c.z + dir.z * 0.3), 0.004, LINE);
    if (!low) {
      const g = new THREE.CylinderGeometry(0.13, 0.11, 0.24, 8).translate(ANGLER.bucket[0], GROUND + 0.12, ANGLER.bucket[1]);
      g.deleteAttribute('uv');
      b.add(g, BUCKET);
    }
  });
}

function drawTree(b: Batch, t: Waterside) {
  const [x, z] = t.at;
  const s = t.size;
  const y = GROUND - 0.05;
  const r = (k: number) => seededAt(x, z, k);
  const blob = (cx: number, cy: number, cz: number, rad: number, sy: number, m: THREE.Material) => {
    const g = new THREE.IcosahedronGeometry(rad, 1).scale(1, sy, 1).rotateY(r(9) * Math.PI).translate(cx, cy, cz);
    g.deleteAttribute('uv');
    b.add(g, m);
  };
  if (t.kind === 'alder') {
    // A straight grey-brown trunk, a narrow dark crown in three masses up it
    const g = new THREE.CylinderGeometry(0.09 * s, 0.15 * s, 2.4 * s, 7).translate(x, y + 1.2 * s, z);
    g.deleteAttribute('uv');
    b.add(g, BARK);
    blob(x, y + 1.9 * s, z, 0.8 * s, 0.9, ALDER);
    blob(x + 0.2 * s, y + 2.6 * s, z - 0.1 * s, 0.65 * s, 1.0, ALDER);
    blob(x - 0.1 * s, y + 3.2 * s, z + 0.1 * s, 0.42 * s, 1.1, ALDER);
    return;
  }
  // A willow: its trunk leaning out over the water, a dome of a crown at its top, its curtains falling round towards
  // the water (as Westlake Park's, parktrees3d.ts)
  const [lx, lz] = [Math.cos(t.lean), Math.sin(t.lean)];
  const top: Pt = [x + lx * 0.9 * s, z + lz * 0.9 * s];
  const trunk = new THREE.CylinderGeometry(0.11 * s, 0.17 * s, 1.8 * s, 7).translate(0, 0.9 * s, 0);
  trunk.rotateZ(-0.45).rotateY(-t.lean);
  trunk.deleteAttribute('uv');
  b.add(trunk.translate(x, y, z), BARK);
  blob(top[0], y + 2.05 * s, top[1], 1.1 * s, 0.5, WILLOW);
  const n = 16;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + r(k) * 0.3;
    const toward = Math.cos(a - t.lean);
    const fall = (1.2 + 0.6 * Math.max(0, toward) + r(k + 20) * 0.3) * s;
    const rim = 0.95 * s;
    const strand = new THREE.ConeGeometry(0.16 * s, fall, 4, 1, true).rotateX(Math.PI).translate(0, -fall / 2, 0);
    strand.rotateZ(0.12 * (k % 2 ? 1 : -1));
    strand.deleteAttribute('uv');
    b.add(strand.rotateY(-a).translate(top[0] + Math.cos(a) * rim, y + 2.0 * s, top[1] + Math.sin(a) * rim), WILLOW);
  }
}

function drawDuck(b: Batch, at: Pt, yaw: number, drake: boolean) {
  // (facing `yaw`: 0 is +z)
  const f: Pt = [Math.sin(yaw), Math.cos(yaw)];
  const o = (u: number): Pt => [at[0] + f[0] * u, at[1] + f[1] * u];
  const body = new THREE.IcosahedronGeometry(1, 1).scale(0.1, 0.07, 0.17).rotateY(yaw).translate(at[0], ON_WATER + 0.035, at[1]);
  body.deleteAttribute('uv');
  b.add(body, DUCK);
  const h = o(0.15);
  const head = new THREE.IcosahedronGeometry(0.05, 1).translate(h[0], ON_WATER + 0.13, h[1]);
  head.deleteAttribute('uv');
  b.add(head, drake ? DRAKE : DUCK);
  const k = o(0.21);
  const bill = new THREE.BoxGeometry(0.035, 0.015, 0.06).rotateY(yaw).translate(k[0], ON_WATER + 0.12, k[1]);
  bill.deleteAttribute('uv');
  b.add(bill, BILL);
  if (drake) {
    const c = o(0.11);
    const ring = new THREE.CylinderGeometry(0.045, 0.05, 0.015, 8).translate(c[0], ON_WATER + 0.09, c[1]);
    ring.deleteAttribute('uv');
    b.add(ring, PALE);
  }
}

function drawHeron(b: Batch, at: Pt, yaw: number) {
  const f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const base = V(at, WATER - 0.04);
  for (const side of [-1, 1]) {
    const foot = base.clone().add(new THREE.Vector3(f.z * 0.05 * side, 0, -f.x * 0.05 * side));
    bar(b, foot, foot.clone().add(new THREE.Vector3(0, 0.46, 0)), 0.014, HERON_DARK);
  }
  const body = new THREE.IcosahedronGeometry(1, 1).scale(0.13, 0.13, 0.26).rotateX(0.35).rotateY(yaw).translate(base.x, base.y + 0.6, base.z);
  body.deleteAttribute('uv');
  b.add(body, HERON_GREY);
  const neck0 = base.clone().add(new THREE.Vector3(0, 0.66, 0)).addScaledVector(f, 0.15);
  const neck1 = neck0.clone().add(new THREE.Vector3(0, 0.26, 0)).addScaledVector(f, 0.05);
  bar(b, neck0, neck1, 0.03, PALE);
  const head = new THREE.IcosahedronGeometry(0.045, 1).translate(neck1.x, neck1.y + 0.03, neck1.z);
  head.deleteAttribute('uv');
  b.add(head, PALE);
  bar(b, neck1.clone().add(new THREE.Vector3(0, 0.03, 0)), neck1.clone().add(new THREE.Vector3(0, 0.01, 0)).addScaledVector(f, 0.17), 0.014, BILL);
  // (the dark crest down the back of its head)
  bar(b, neck1.clone().add(new THREE.Vector3(0, 0.05, 0)), neck1.clone().add(new THREE.Vector3(0, 0.02, 0)).addScaledVector(f, -0.12), 0.01, HERON_DARK);
}

/** Southfold Lane's bridge: a stone face each side where the brook goes in and out of the road's bank, a dark arch in
 * it over the water and a ring of stones round that, a coping along its top; at the land's own heights (it stands where
 * the bank drops from the road to the water: lifted point by point it would lean) */
function drawBridgeFaces(b: Batch) {
  for (const fc of BRIDGE_FACES) {
    const push = (p: Pt, d: number): Pt => [p[0] + fc.out[0] * d, p[1] + fc.out[1] * d];
    // (from the water's end back to the parapet's side, the road's stonework coming out over the water: the water runs
    // out of the arch)
    const [a, c] = [push(fc.a, -fc.back / 2), push(fc.c, -fc.back / 2)];
    const behind = push(fc.mid, -fc.back);
    const road = Math.max(southLift(behind[0], behind[1]), southLift(fc.mid[0], fc.mid[1]) + 0.5);
    const water = southLift(fc.mid[0], fc.mid[1]) + WATER;
    const top = road + 0.06;
    along(b, a, c, fc.back, water - 0.3, top, FACE);
    along(b, push(fc.a, -0.1), push(fc.c, -0.1), 0.32, top, top + 0.07, COPE);
    // (the arch: a half-ellipse a hair proud of the face, its ring of stones round it a hair prouder)
    const span = 1.15;
    const rise = Math.max(0.2, Math.min(0.55, top - water - 0.14));
    // (across the face, so that it, up and out make a right hand: the arch faces out)
    const x = new THREE.Vector3(fc.out[1], 0, -fc.out[0]);
    const arch = (r: number, h: number, d: number, m: THREE.Material) => {
      const shape = new THREE.Shape();
      const n = 14;
      shape.moveTo(-r, 0);
      for (let k = 1; k <= n; k++) {
        const t = Math.PI - (k / n) * Math.PI;
        shape.lineTo(Math.cos(t) * r, Math.sin(t) * h);
      }
      shape.lineTo(-r, 0);
      const g = new THREE.ShapeGeometry(shape);
      g.deleteAttribute('uv');
      const mid = push(fc.mid, d);
      g.applyMatrix4(new THREE.Matrix4().makeBasis(x, UP, new THREE.Vector3(fc.out[0], 0, fc.out[1])));
      g.translate(mid[0], water - 0.02, mid[1]);
      b.add(g, m);
    };
    arch(span + 0.16, rise + 0.16, 0.005, RING);
    arch(span, rise, 0.011, DARK);
  }
}

export function register({ low, scene }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  if (scene) {
    addSolids(BROOK_DRESS_SOLIDS);
    addPeople(
      BROOK_IDLE.filter((_, i) => !low || i % 2 === 0),
      BROOK_MOVERS.filter((p) => !(low && p.trim)),
    );
  }
  cells.clear();
  fileAll();
  for (const [k, c] of cells) {
    const [i, j] = k.split(',').map(Number);
    site(`brook ${k}`, [i * TILE - 4, j * TILE - 4, (i + 1) * TILE + 4, (j + 1) * TILE + 4], (into) => {
      const flat = new Batch();
      for (const f of c.flat) f(flat, low);
      const keep = (ms: THREE.Matrix4[]) => (low ? ms.filter((m) => !(m as THREE.Matrix4 & { trim?: boolean }).trim) : ms);
      if (c.reeds.length) flat.instances(new THREE.ConeGeometry(0.032, 1, 4).translate(0, 0.5, 0), REED, keep(c.reeds));
      if (c.rushes.length) flat.instances(new THREE.ConeGeometry(0.024, 1, 4).translate(0, 0.5, 0), RUSH, keep(c.rushes));
      if (!low && (c.heads.length || c.pebbles.length))
        flat.detail(() => {
          if (c.heads.length) flat.instances(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 5), HEAD, c.heads);
          if (c.pebbles.length) flat.instances(new THREE.DodecahedronGeometry(1, 0), PEBBLE, c.pebbles);
        });
      flat.build(into, { cast: false, receive: true });
      if (c.tall.length) {
        const tall = new Batch();
        for (const f of c.tall) f(tall, low);
        tall.build(into, { cast: true, receive: true });
      }
    });
  }
  // The bridge: its faces at the land's heights, its piers on the ground and lifted with it
  const pts = [...BRIDGE_FACES.flatMap((f) => [f.a, f.c]), ...BRIDGE_PIERS];
  site('brook bridge', [Math.min(...pts.map((p) => p[0])) - 2, Math.min(...pts.map((p) => p[1])) - 2, Math.max(...pts.map((p) => p[0])) + 2, Math.max(...pts.map((p) => p[1])) + 2], (into) => {
    const faces = new Batch();
    drawBridgeFaces(faces);
    faces.build(into, { cast: true, receive: true, lift: false });
    const piers = new Batch();
    for (const p of BRIDGE_PIERS) {
      const g = new THREE.BoxGeometry(PIER.half * 2, PIER.h, PIER.half * 2).translate(p[0], PIER.h / 2, p[1]);
      g.deleteAttribute('uv');
      piers.add(g, FACE);
      const cap = new THREE.BoxGeometry(PIER.half * 2 + 0.08, 0.07, PIER.half * 2 + 0.08).translate(p[0], PIER.h + 0.035, p[1]);
      cap.deleteAttribute('uv');
      piers.add(cap, COPE);
    }
    piers.build(into, { cast: true, receive: true });
  });
}

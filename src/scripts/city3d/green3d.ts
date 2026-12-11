/*
 * Aldwyn's Green's green, drawn (docs/green-plan.md; the data is greendress.ts), a district loaded as you come near
 * (districts.ts `LAZY_DISTRICTS` id `green`, `GREEN_LAND`), so the boot's size doesn't change: one site, on the rolling
 * ground and lifted with it. The lawn's mown stripes, the gravel paths and ring, the flower bed and the white posts lie
 * flat (no shadows); the cross, the benches, the bin, the tree, the bunting's poles and strings stand. The flowers are
 * near only. The solids (the cross's steps, the tree's trunk, the poles) are joined and the people added on the main
 * thread.
 */
import * as THREE from 'three';
import { Batch, PAL, toon } from './kit';
import { site } from './tilework';
import { addSolids } from './solids';
import { addPeople } from './life';
import { COVER, ORNATE, SOIL, STONE, TREE } from './palette';
import { inside } from './streetfaces';
import type { Tick } from './world';
import type { Pt } from './south';
import {
  BED,
  BENCH,
  BENCHES_ON_GREEN,
  BIN,
  BUNTING,
  CROSS,
  CROSS_DIMS,
  ARMS_Y,
  GREEN_IDLE,
  GREEN_LAND,
  GREEN_MOVERS,
  GREEN_RING,
  GREEN_SOLIDS,
  GROUND,
  LAWN_IN,
  PATHS,
  PATH_HALF,
  POLES,
  POLE_H,
  POSTS,
  POST_H,
  RING,
  STRIPE_DIR,
  STRIPE_W,
  TREE_AT,
  TREE_SIZE,
} from './greendress';

/** This module's address, for the site worker (districts.ts) */
export const SELF = import.meta.url;

const LAWN = toon(COVER.lawn);
const STRIPE = toon(COVER.garden);
const GRAVEL = toon(STONE.gravel);
const EDGING = toon(STONE.kerb);
const STEP = toon(ORNATE.stone);
const SHAFT = toon(ORNATE.dressed);
const BEDSOIL = toon(SOIL.bed);
const WHITE = toon(ORNATE.iron);
const WOOD = toon(ORNATE.plank);
const IRON = toon('#2a2833');
const BIN_GREEN = toon('#2a5a44');
const BARK = toon(TREE.bark);
const CROWN = toon(TREE.elm);
const CROWN_LIGHT = toon(TREE.crowns[1]);
const STRING = toon('#1e1c28');
const FLAGS = [PAL.cyan, PAL.pink, '#ffffff', PAL.violet].map((c) => toon(c));
const FLOWERS = [COVER.flowerWhite, COVER.flowerYellow, COVER.flowerPurple, TREE.lilyFlower].map((c) => toon(c));

/* ---------- Helpers ---------- */

const V = (p: Pt, y: number) => new THREE.Vector3(p[0], y, p[1]);
const UP = new THREE.Vector3(0, 1, 0);
/** A flat outline (x, z) at y, facing up (concave allowed) */
function flatPoly(ring: Pt[], y: number) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z))));
  g.rotateX(-Math.PI / 2).translate(0, y, 0);
  g.deleteAttribute('uv');
  return g;
}
/** A box centred at `p`, turned `ry` (0: its depth along z), from y0 to y1 */
function box(b: Batch, p: Pt, w: number, d: number, y0: number, y1: number, ry: number, m: THREE.Material) {
  const g = new THREE.BoxGeometry(w, y1 - y0, d)
    .rotateY(ry)
    .translate(p[0], (y0 + y1) / 2, p[1]);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** A rod between two points */
function bar(b: Batch, a: THREE.Vector3, c: THREE.Vector3, r: number, m: THREE.Material, sides = 4) {
  const d = c.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), sides)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()))
    .translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** An outline pulled in by `m` (each point toward the green's middle: the green is nearly round enough for it) */
const shrink = (ring: Pt[], m: number): Pt[] =>
  ring.map((p) => {
    const l = Math.hypot(p[0] - CROSS[0], p[1] - CROSS[1]) || 1;
    return [p[0] - ((p[0] - CROSS[0]) / l) * m, p[1] - ((p[1] - CROSS[1]) / l) * m];
  });
const seededAt = (x: number, z: number, k: number) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/* ---------- The ground: the lawn's stripes, the paths and ring, the bed, the posts ---------- */

/** The lighter stripes: bands across the green (every other one), clipped to the lawn */
function stripes(b: Batch, lawn: Pt[], y: number) {
  const n: Pt = [-STRIPE_DIR[1], STRIPE_DIR[0]];
  const proj = (p: Pt) => (p[0] - CROSS[0]) * n[0] + (p[1] - CROSS[1]) * n[1];
  const along = (p: Pt) => (p[0] - CROSS[0]) * STRIPE_DIR[0] + (p[1] - CROSS[1]) * STRIPE_DIR[1];
  const [lo, hi] = [Math.min(...lawn.map(proj)), Math.max(...lawn.map(proj))];
  const [a0, a1] = [Math.min(...lawn.map(along)) - 1, Math.max(...lawn.map(along)) + 1];
  const at = (u: number, v: number): Pt => [CROSS[0] + STRIPE_DIR[0] * u + n[0] * v, CROSS[1] + STRIPE_DIR[1] * u + n[1] * v];
  for (let v = lo + STRIPE_W, k = 1; v < hi; v += STRIPE_W, k++) {
    if (k % 2 === 0) continue;
    // (each band as small quads kept where all four corners are on the lawn: the lawn's edge stays the darker green)
    const step = 0.5;
    for (let u = a0; u < a1; u += step) {
      const q: Pt[] = [at(u, v), at(u + step, v), at(u + step, v + STRIPE_W), at(u, v + STRIPE_W)];
      if (!q.every((p) => inside(lawn, p))) continue;
      b.add(flatPoly(q, y), STRIPE);
    }
  }
}

function drawGround(b: Batch, low: boolean) {
  const lawn = shrink(GREEN_RING, LAWN_IN);
  b.add(flatPoly(lawn, GROUND + 0.012), LAWN);
  stripes(b, lawn, GROUND + 0.022);
  // The paths in and the ring round the bed (the ring's own edging a pale kerb stone)
  for (const [a, c] of PATHS) {
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const g = new THREE.PlaneGeometry(l + 0.3, PATH_HALF * 2)
      .rotateX(-Math.PI / 2)
      .rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0]))
      .translate((a[0] + c[0]) / 2, GROUND + 0.034, (a[1] + c[1]) / 2);
    g.deleteAttribute('uv');
    b.add(g, GRAVEL);
  }
  const ring = new THREE.RingGeometry(RING.r - RING.half, RING.r + RING.half, 40).rotateX(-Math.PI / 2).translate(CROSS[0], GROUND + 0.036, CROSS[1]);
  ring.deleteAttribute('uv');
  b.add(ring, GRAVEL);
  const kerb = new THREE.RingGeometry(BED, BED + 0.1, 40).rotateX(-Math.PI / 2).translate(CROSS[0], GROUND + 0.048, CROSS[1]);
  kerb.deleteAttribute('uv');
  b.add(kerb, EDGING);
  const bed = new THREE.CircleGeometry(BED, 40).rotateX(-Math.PI / 2).translate(CROSS[0], GROUND + 0.046, CROSS[1]);
  bed.deleteAttribute('uv');
  b.add(bed, BEDSOIL);
  // The flowers round the steps (near only)
  if (!low)
    b.detail(() => {
      const clump = new THREE.OctahedronGeometry(0.11, 0).scale(1, 0.7, 1);
      const r0 = CROSS_DIMS.steps[0] * Math.SQRT2 + 0.05;
      for (let k = 0; k < 44; k++) {
        const a = (k / 44) * Math.PI * 2;
        const r = r0 + (BED - r0) * (0.25 + 0.6 * seededAt(k, 1, 3));
        const p: Pt = [CROSS[0] + Math.cos(a) * r, CROSS[1] + Math.sin(a) * r];
        // (only round the steps, not under them: the steps are square, the bed round)
        if (Math.max(Math.abs(p[0] - CROSS[0]), Math.abs(p[1] - CROSS[1])) < CROSS_DIMS.steps[0] + 0.08) continue;
        b.add(clump.clone().translate(p[0], GROUND + 0.1, p[1]), FLOWERS[k % FLOWERS.length]);
      }
    });
}

function drawPosts(b: Batch) {
  for (const p of POSTS) {
    box(b, p, 0.12, 0.12, GROUND, GROUND + POST_H, 0, WHITE);
    // (a shallow pyramid cap, as a green's timber posts)
    const cap = new THREE.ConeGeometry(0.095, 0.08, 4).rotateY(Math.PI / 4).translate(p[0], GROUND + POST_H + 0.04, p[1]);
    cap.deleteAttribute('uv');
    b.add(cap, WHITE);
  }
}

/* ---------- What stands: the cross, the benches and bin, the tree, the poles and bunting ---------- */

function drawCross(b: Batch) {
  const d = CROSS_DIMS;
  let y = GROUND;
  for (const h of d.steps) {
    box(b, CROSS, h * 2, h * 2, y, y + d.stepH, 0, STEP);
    y += d.stepH;
  }
  // The shaft, tapering, and its head: the arms through it and the top over them
  const shaft = new THREE.CylinderGeometry(d.shaft.top * Math.SQRT2, d.shaft.foot * Math.SQRT2, d.shaft.h, 4)
    .rotateY(Math.PI / 4)
    .translate(CROSS[0], y + d.shaft.h / 2, CROSS[1]);
  shaft.deleteAttribute('uv');
  b.add(shaft, SHAFT);
  const top = y + d.shaft.h;
  box(b, CROSS, d.head.span * 2, d.head.half * 2, ARMS_Y - d.head.half, ARMS_Y + d.head.half, 0, SHAFT);
  box(b, CROSS, d.head.half * 2, d.head.half * 2, top - 0.02, top + d.head.half, 0, SHAFT);
}

function drawBench(b: Batch, bn: { x: number; z: number; ry: number }) {
  // (built facing +z, then turned to face the cross: its back on the far side from the sitter)
  const g = (w: number, h: number, dd: number, x: number, y: number, z: number, m: THREE.Material) => {
    const geo = new THREE.BoxGeometry(w, h, dd)
      .translate(x, y + h / 2, z)
      .rotateY(bn.ry)
      .translate(bn.x, GROUND, bn.z);
    geo.deleteAttribute('uv');
    b.add(geo, m);
  };
  const L = BENCH.half * 2;
  g(L, 0.06, 0.32, 0, BENCH.seat - 0.06, 0, WOOD);
  g(L, 0.28, 0.05, 0, BENCH.seat + 0.04, -BENCH.depth, WOOD);
  for (const sx of [-BENCH.half + 0.07, BENCH.half - 0.07]) g(0.05, BENCH.seat - 0.06, 0.3, sx, 0, 0, IRON);
}

function drawTree(b: Batch) {
  const [x, z] = TREE_AT;
  const { trunk, crown } = TREE_SIZE;
  const t = new THREE.CylinderGeometry(0.13, 0.2, trunk + 0.3, 6).translate(x, GROUND + (trunk + 0.3) / 2 - 0.05, z);
  t.deleteAttribute('uv');
  b.add(t, BARK);
  const blobs: [number, number, number, number, THREE.Material][] = [
    [0, trunk + crown * 0.75, 0, crown, CROWN],
    [crown * 0.55, trunk + crown * 0.55, crown * 0.3, crown * 0.7, CROWN_LIGHT],
    [-crown * 0.45, trunk + crown * 0.6, -crown * 0.35, crown * 0.75, CROWN],
    [0.1, trunk + crown * 1.35, 0.15, crown * 0.6, CROWN_LIGHT],
  ];
  for (const [dx, dy, dz, r, m] of blobs) {
    const g = new THREE.IcosahedronGeometry(r, 0).scale(1, 0.85, 1).translate(x + dx, GROUND + dy, z + dz);
    g.deleteAttribute('uv');
    b.add(g, m);
  }
}

/** A string of little triangle flags from `from` to `to`, sagging */
function bunting(b: Batch, from: THREE.Vector3, to: THREE.Vector3, sag: number) {
  const n = Math.max(3, Math.round(from.distanceTo(to) / 0.42));
  const pt = (t: number) => new THREE.Vector3(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - sag * 4 * t * (1 - t), from.z + (to.z - from.z) * t);
  for (let k = 0; k < n; k++) {
    const a = pt(k / n);
    const c = pt((k + 1) / n);
    bar(b, a, c, 0.012, STRING, 3);
    if (k === 0) continue;
    const l = a.clone().lerp(c, 0.14);
    const r = a.clone().lerp(c, 0.86);
    const tip = a.clone().lerp(c, 0.5);
    tip.y -= 0.24;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...l.toArray(), ...r.toArray(), ...tip.toArray(), ...l.toArray(), ...tip.toArray(), ...r.toArray()]), 3));
    g.computeVertexNormals();
    b.add(g, FLAGS[k % FLAGS.length]);
  }
}

function drawStanding(b: Batch) {
  drawCross(b);
  for (const bn of BENCHES_ON_GREEN) drawBench(b, bn);
  const bin = new THREE.CylinderGeometry(0.2, 0.18, 0.72, 8).translate(BIN[0], GROUND + 0.36, BIN[1]);
  bin.deleteAttribute('uv');
  b.add(bin, BIN_GREEN);
  drawTree(b);
  for (const p of POLES) {
    bar(b, V(p, GROUND), V(p, GROUND + POLE_H), 0.045, WHITE, 6);
    const knob = new THREE.SphereGeometry(0.07, 6, 4).translate(p[0], GROUND + POLE_H + 0.05, p[1]);
    knob.deleteAttribute('uv');
    b.add(knob, WHITE);
  }
  // The bunting: from each pole's top and the tree to the cross's arms (the near arm's end)
  for (const s of BUNTING) {
    const dx = s.from[0] - CROSS[0];
    const dz = s.from[1] - CROSS[1];
    const l = Math.hypot(dx, dz) || 1;
    const end = V([CROSS[0] + (dx / l) * CROSS_DIMS.head.span * 0.7, CROSS[1] + (dz / l) * CROSS_DIMS.head.span * 0.7], GROUND + ARMS_Y);
    bunting(b, V(s.from, GROUND + s.y), end, 0.35);
  }
}

export function register({ low, scene }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  if (scene) {
    addSolids(GREEN_SOLIDS);
    addPeople(
      GREEN_IDLE.filter((_, i) => !low || i === 0),
      GREEN_MOVERS.filter((p) => !(low && p.trim)),
    );
  }
  site('green', GREEN_LAND, (into) => {
    const flat = new Batch();
    drawGround(flat, low);
    drawPosts(flat);
    flat.build(into, { cast: false, receive: true });
    const tall = new Batch();
    drawStanding(tall);
    tall.build(into, { cast: true, receive: true });
  });
}

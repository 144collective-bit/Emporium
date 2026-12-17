/*
 * The outer districts' lawns dressed (outerdress.ts holds where): paved walks
 * with a stone edge, round flower beds with a stone kerb, benches, bins and a
 * picnic table, and shrubs at the feet of some of the lawn trees. A site a
 * block (tilework.ts), built in the worker too (sitework.ts); the walks and
 * the beds' kerbs at every distance, the rest near only. Not solid.
 */
import * as THREE from 'three';
import { Batch, toon } from './kit';
import { SLAB as S } from './world';
import { site } from './tilework';
import { SOLID_GRID } from './solids';
import { OUTER_BLOCKS, PADS, inside, type Pt } from './outer';
import { PATH_W, SITE_FENCE, dressing, plotGate, type DressPath } from './outerdress';
import type { Rect } from './tiles';
import { COVER, PLANT, SOIL as PAL_SOIL, STONE } from './palette';

/** Is a point on (or within m of) anything solid */
const solidAt = ([x, z]: Pt, m: number) => SOLID_GRID.near(x, z, m + 0.5).some((b) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m);
/** The dressing, worked out once (the boot's trees and the sites both read it) */
export const DRESS = dressing(solidAt);

const PATH = toon(STONE.path);
const EDGE = toon(STONE.edge);
const KERB = toon(STONE.kerb);
const SOIL = toon(PAL_SOIL.bed);
const WOOD = toon('#8a5a3c');
const INK = toon('#1b1830');
const BIN = toon('#2f4b3c');
const SHRUB = toon(PLANT.shrub);
const SHRUB_DARK = toon(PLANT.shrubDark);
/** The plots' sites (the improvement loop's J16): worn gravel, bare patches, the fence's timber, the blank board */
const GRAVEL = toon(COVER.gravel);
const BARE = toon(COVER.bare);
const FENCE = toon('#9a7a52');
const BOARD = toon('#e9e4d6');
const BAND = toon('#2f6db0');
/** The beds' flowers, a scheme each: pinks, sunshine, violets, whites and reds */
const SCHEMES = [
  [toon('#ff6fa8'), toon('#ffc2dc'), toon('#c43d7a')],
  [toon('#ffd23f'), toon('#ff9a3d'), toon('#fff1a8')],
  [toon('#9d7ad6'), toon('#c8b6ff'), toon('#5a3d9a')],
  [toon('#f3f1ea'), toon('#e23b3b'), toon('#ff8a8a')],
];

/** A walk: paving a hair over the lawn, a darker edge either side (pieces never longer than a tile) */
function walk(b: Batch, a: Pt, c: Pt) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const ry = Math.atan2(c[0] - a[0], c[1] - a[1]);
  const mid: Pt = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
  const strip = (w: number, y: number, off: number, mat: THREE.Material) =>
    b.add(
      new THREE.PlaneGeometry(w, len)
        .rotateX(-Math.PI / 2)
        .translate(off, y, 0)
        .rotateY(ry)
        .translate(mid[0], 0, mid[1]),
      mat
    );
  strip(PATH_W, S + 0.014, 0, PATH);
  for (const s of [-1, 1]) strip(0.12, S + 0.02, s * (PATH_W / 2 + 0.03), EDGE);
}

function bed(b: Batch, at: Pt, r: number, kind: number) {
  const [x, z] = at;
  // A low stone kerb round soil, a clipped ball in the middle (at every distance)
  b.add(new THREE.CylinderGeometry(r, r, 0.22, 20, 1, true).translate(x, S + 0.11, z), KERB);
  b.add(new THREE.TorusGeometry(r, 0.06, 4, 20).rotateX(Math.PI / 2).translate(x, S + 0.22, z), KERB);
  b.add(new THREE.CircleGeometry(r - 0.04, 20).rotateX(-Math.PI / 2).translate(x, S + 0.16, z), SOIL);
  b.add(new THREE.IcosahedronGeometry(0.42, 1).scale(1, 0.85, 1).translate(x, S + 0.5, z), SHRUB);
  // Flowers in two rings round it (near only)
  const scheme = SCHEMES[kind % SCHEMES.length];
  b.detail(() => {
    for (const [ring, n] of [
      [r * 0.72, 12],
      [r * 0.42, 7],
    ] as const)
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + ring;
        b.add(new THREE.IcosahedronGeometry(0.15, 0).scale(1, 0.8, 1).translate(x + Math.cos(a) * ring, S + 0.26, z + Math.sin(a) * ring), scheme[(k + (ring > r * 0.5 ? 0 : 1)) % scheme.length]);
      }
  });
}

/** A bench, the sitter facing `ry` (as neighbourhoods.ts's) */
function bench(b: Batch, [x, z]: Pt, ry: number) {
  const g = (w: number, h: number, d: number, px: number, y: number, pz: number) =>
    new THREE.BoxGeometry(w, h, d)
      .translate(px, y + h / 2, pz)
      .rotateY(ry)
      .translate(x, S, z);
  b.add(g(0.9, 0.06, 0.3, 0, 0.24, 0), WOOD);
  b.add(g(0.9, 0.3, 0.05, 0, 0.32, -0.15), WOOD);
  for (const sx of [-0.36, 0.36]) b.add(g(0.05, 0.26, 0.28, sx, 0, 0), INK);
}

function picnic(b: Batch, [x, z]: Pt, ry: number) {
  const g = (w: number, h: number, d: number, px: number, y: number, pz: number) =>
    new THREE.BoxGeometry(w, h, d)
      .translate(px, y + h / 2, pz)
      .rotateY(ry)
      .translate(x, S, z);
  b.add(g(1.5, 0.06, 0.7, 0, 0.5, 0), WOOD);
  for (const s of [-1, 1]) {
    b.add(g(1.5, 0.05, 0.24, 0, 0.3, s * 0.6), WOOD);
    // (the A-frame legs at each end)
    for (const px of [-0.6, 0.6]) b.add(g(0.06, 0.5, 1.3, px, 0, 0), INK);
  }
}

/**
 * An empty plot as a site waiting to build (the improvement loop's J16: Build mode retired, the plots stay empty): worn
 * gravel over its pad with bare patches and two ruts in from the gate, a low timber site fence round it (posts and the
 * top rail at every distance, so it reads from the air), the gate where its walk leaves, and a site board with no words
 * by it; near only, a spoil heap and weeds along the fence. Drawing only, not solid.
 */
function plotSite(b: Batch, r: Rect, paths: DressPath[], k: number) {
  const [x0, z0, x1, z1] = r;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const gate = plotGate(r, paths);
  const flat = (w: number, d: number, x: number, z: number, y: number, mat: THREE.Material) => b.add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), mat);
  flat(x1 - x0 - 0.7, z1 - z0 - 0.7, cx, cz, S + 0.016, GRAVEL);
  // (bare patches where the gravel's worn through, placed from the plot's number so each differs)
  for (let j = 0; j < 3; j++) {
    const a = k * 1.7 + j * 2.3;
    b.add(new THREE.CircleGeometry(0.9 + (j % 2) * 0.5, 10).rotateX(-Math.PI / 2).translate(cx + Math.cos(a) * 2.2, S + 0.019, cz + Math.sin(a) * 2.2), BARE);
  }
  // The ruts in from the gate
  if (gate) {
    const along = gate.out[0] !== 0;
    for (const off of [-0.7, 0.7]) {
      const [rx, rz] = along ? [cx + gate.out[0] * 1.6, gate.at[1] + off] : [gate.at[0] + off, cz + gate.out[1] * 1.6];
      flat(along ? 5 : 0.35, along ? 0.35 : 5, rx, rz, S + 0.021, BARE);
    }
  }
  // The fence round the rim: posts every `gap`, the top rail, the gate's gap where the walk leaves
  const F = SITE_FENCE;
  const [fx0, fz0, fx1, fz1] = [x0 + F.inset, z0 + F.inset, x1 - F.inset, z1 - F.inset];
  const inGate = (x: number, z: number) => !!gate && Math.hypot(x - gate.at[0], z - gate.at[1]) < F.gate / 2 + F.inset;
  const sides: [Pt, Pt][] = [
    [[fx0, fz0], [fx1, fz0]],
    [[fx1, fz0], [fx1, fz1]],
    [[fx1, fz1], [fx0, fz1]],
    [[fx0, fz1], [fx0, fz0]],
  ];
  for (const [a, c] of sides) {
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.round(len / F.gap);
    const [ux, uz] = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
    for (let i = 0; i < n; i++) {
      const [p, q] = [i / n, (i + 1) / n].map((t): Pt => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]);
      const mid: Pt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (!inGate(p[0], p[1])) b.box(p[0] - 0.06, S, p[1] - 0.06, 0.12, F.h, 0.12, FENCE);
      if (inGate(mid[0], mid[1])) continue;
      const seg = len / n;
      const rail = (y: number, h: number) => b.add(new THREE.BoxGeometry(Math.abs(ux) * seg + Math.abs(uz) * 0.06, h, Math.abs(uz) * seg + Math.abs(ux) * 0.06).translate(mid[0], S + y, mid[1]), FENCE);
      rail(F.h - 0.08, 0.1);
      b.detail(() => rail(0.4, 0.08));
    }
  }
  // The site board with no words, by the gate, facing out along the walk: a pale panel with a coloured band
  if (gate) {
    const [ox, oz] = gate.out;
    const side: Pt = [-oz, ox];
    const [bx, bz] = [gate.at[0] - ox * 0.5 + side[0] * (F.gate / 2 + 0.9), gate.at[1] - oz * 0.5 + side[1] * (F.gate / 2 + 0.9)];
    const ry = Math.atan2(ox, oz);
    for (const s2 of [-0.6, 0.6]) b.box(bx + side[0] * s2 - 0.05, S, bz + side[1] * s2 - 0.05, 0.1, 1.9, 0.1, INK);
    b.add(new THREE.BoxGeometry(1.5, 0.95, 0.06).rotateY(ry).translate(bx + ox * 0.06, S + 1.45, bz + oz * 0.06), BOARD);
    b.add(new THREE.BoxGeometry(1.5, 0.18, 0.02).rotateY(ry).translate(bx + ox * 0.1, S + 1.72, bz + oz * 0.1), BAND);
  }
  b.detail(() => {
    // A spoil heap in a far corner, weeds along the fence
    const [hx, hz] = gate ? [cx - gate.out[0] * 2.4 + gate.out[1] * 2.2, cz - gate.out[1] * 2.4 - gate.out[0] * 2.2] : [cx, cz];
    b.add(new THREE.SphereGeometry(1.1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 0.8).translate(hx, S + 0.016, hz), BARE);
    for (let j = 0; j < 8; j++) {
      const t = (j + 0.5) / 8;
      const [wx, wz] = j % 2 ? [fx0 + 0.3 + t * (fx1 - fx0 - 0.6), j % 4 === 1 ? fz0 + 0.25 : fz1 - 0.25] : [j % 4 === 0 ? fx0 + 0.25 : fx1 - 0.25, fz0 + 0.3 + t * (fz1 - fz0 - 0.6)];
      if (inGate(wx, wz)) continue;
      b.add(new THREE.IcosahedronGeometry(0.16, 0).scale(1, 1.4, 1).translate(wx, S + 0.12, wz), j % 3 ? SHRUB : SHRUB_DARK);
    }
  });
}

export function buildOuterDress(low = false) {
  OUTER_BLOCKS.forEach((blk, i) => {
    const xs = blk.poly.map((p) => p[0]);
    const zs = blk.poly.map((p) => p[1]);
    const rect: Rect = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    const paths = DRESS.paths.filter((p) => p.block === blk.id);
    const beds = DRESS.beds.filter((p) => p.block === blk.id);
    const furniture = DRESS.furniture.filter((p) => p.block === blk.id);
    const trees = DRESS.trees.filter((t) => inside(blk.poly, t));
    const plots = PADS.filter((p) => p.kind === 'plot' && blk.pads.includes(p.id));
    if (!paths.length && !beds.length && !furniture.length && !trees.length && !plots.length) return;
    site(`outer dress ${blk.id}`, rect, (into) => {
      const b = new Batch();
      for (const p of paths) walk(b, p.a, p.b);
      for (const d of beds) bed(b, d.at, d.r, d.kind);
      plots.forEach((p) => plotSite(b, p.rect, paths, i * 7 + PADS.indexOf(p)));
      b.detail(() => {
        for (const f of furniture) {
          if (f.kind === 'bench') bench(b, f.at, f.ry);
          else if (f.kind === 'picnic') picnic(b, f.at, f.ry);
          else {
            b.add(new THREE.CylinderGeometry(0.17, 0.15, 0.62, 8).translate(f.at[0], S + 0.31, f.at[1]), BIN);
            b.add(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 8).translate(f.at[0], S + 0.64, f.at[1]), INK);
          }
        }
        // Shrubs at the feet of every third lawn tree (phones: every sixth)
        trees.forEach(([x, z], k) => {
          if (k % (low ? 6 : 3)) return;
          for (let j = 0; j < 3; j++) {
            const a = j * 2.1 + k;
            b.add(new THREE.IcosahedronGeometry(0.3 + (j % 2) * 0.08, 0).scale(1, 0.7, 1).translate(x + Math.cos(a) * 0.6, S + 0.18, z + Math.sin(a) * 0.6), j % 2 ? SHRUB_DARK : SHRUB);
          }
        });
      });
      b.build(into, { cast: true, receive: true });
    });
  });
}

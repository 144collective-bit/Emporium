/*
 * Ironside Works' scrapyard drawn (docs/industry-plan.md Phase 5b; the data is ironscrap.ts), from the quarter's chunk
 * (industry3d.ts `register()`), two sites: the fence and what's stacked along it, and the crane, the baler and the
 * heaps. All of it plain paint, so a site is a draw.
 *
 * - **The fence**: patched tin in three weathered tones on posts, its ribs near only; scrub grown through its gaps.
 * - **The stacks**: crushed shells, each a pressed body and a flattened cabin in a faded colour of its own, turned a
 *   touch out of line; their dark windows, bumpers and hubs near only.
 * - **The crane**: a turntable on a concrete footing, a cab, a boom in two lengths with its ram, the grab hung from its
 *   tip. It stands still (its swing is Phase 6's).
 * - **The baler**: a press in a frame, a hopper over one end, its bales by it; **the tyre heaps**: tyres lying in tiers
 *   near, a dark core from afar.
 */
import * as THREE from 'three';
import { Batch, toon } from './kit';
import { site } from './tilework';
import { SLAB } from './world';
import { COVER, PLANT } from './palette';
import { BALE, BALER, BALES, CRANE, FENCE, FENCES, GAPS, SHELL, STACKS, TYRE_HEAPS, YARD } from './ironscrap';
import { GLASS } from './ironpower3d';
import type { Rect } from './industry';

const S = SLAB;
type V3 = [number, number, number];

const STEEL = toon('#2b2a33');
const GREY = toon('#6b6878');
const CONCRETE = toon('#9c98a6');
const YELLOW = toon('#d9a52c');
const RUST = toon('#8a4a32');
const RUST_DARK = toon('#64372a');
const GLASS_DARK = toon('#20242e');
const TYRE = toon('#1e1d22');
const TYRE_LIT = toon('#34323b');
const DIRT = toon(COVER.gravel);
/** The fence's tin: three weathered tones */
const TIN = ['#7f8791', '#6c747f', '#8a6a55'].map((c) => toon(c));
/** The shells' faded paint */
const PAINT = ['#8d3f3a', '#4f6f86', '#b09a5e', '#5f7a5c', '#8b8f98', '#a8653a', '#5a4a72'].map((c) => toon(c));

/** A fixed scatter, 0 to 1, from two numbers and a salt */
const hash01 = (a: number, b: number, k: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const box = (b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: THREE.Material) =>
  b.box(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), m);
function beam(b: Batch, p: V3, q: V3, w: number, h: number, m: THREE.Material) {
  const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const g = new THREE.BoxGeometry(w, h, d.length());
  // (its long side along the line, its height kept upright: never rolled over)
  g.applyMatrix4(new THREE.Matrix4().lookAt(new THREE.Vector3(...q), new THREE.Vector3(...p), new THREE.Vector3(0, 1, 0)));
  b.add(g.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), m);
}

function drawFence(b: Batch, low: boolean) {
  FENCES.forEach(([x0, z0, x1, z1, h], n) => {
    const alongX = x1 - x0 > z1 - z0;
    const len = alongX ? x1 - x0 : z1 - z0;
    // Sheets of about 2.4 a piece, each its own tone and its top a little up or down
    const sheets = Math.max(1, Math.round(len / 2.4));
    for (let i = 0; i < sheets; i++) {
      const [a, c] = [(len * i) / sheets, (len * (i + 1)) / sheets];
      const r = hash01(n, i, 3);
      const top = S + h - 0.16 * hash01(i, n, 7);
      const m = TIN[r < 0.45 ? 0 : r < 0.8 ? 1 : 2];
      if (alongX) box(b, x0 + a, S, z0 + 0.03, x0 + c, top, z1 - 0.03, m);
      else box(b, x0 + 0.03, S, z0 + a, x1 - 0.03, top, z0 + c, m);
      // (a post where two sheets meet, standing proud either side)
      if (alongX) box(b, x0 + a, S, z0, x0 + a + 0.1, S + h + 0.05, z1, STEEL);
      else box(b, x0, S, z0 + a, x1, S + h + 0.05, z0 + a + 0.1, STEEL);
      if (!low)
        b.detail(() => {
          for (let k = a + 0.35; k < c - 0.1; k += 0.4) {
            if (alongX) box(b, x0 + k, S + 0.05, z0, x0 + k + 0.06, top - 0.05, z1, m);
            else box(b, x0, S + 0.05, z0 + k, x1, top - 0.05, z0 + k + 0.06, m);
          }
        });
    }
    if (alongX) box(b, x1 - 0.1, S, z0, x1, S + h + 0.05, z1, STEEL);
    else box(b, x0, S, z1 - 0.1, x1, S + h + 0.05, z1, STEEL);
  });
  // Scrub at the ends of each gap, the way between left clear
  for (const g of GAPS) {
    const at = (t: number, off: number): [number, number] => (g.side === 's' ? [t, YARD[3] + off] : [YARD[0] - off, t]);
    [
      [g.from + 0.1, 0.25, 0.6],
      [g.from - 0.5, 0.65, 0.45],
      [g.to - 0.05, 0.3, 0.55],
      [g.to + 0.6, 0.6, 0.5],
    ].forEach(([t, off, size], i) => {
      const [x, z] = at(t, off);
      b.add(new THREE.DodecahedronGeometry(size, 0).scale(1, 0.85, 1).rotateY(t + i).translate(x, S + size * 0.55, z), toon(i % 2 ? PLANT.shrub : PLANT.shrubDark));
    });
  }
}

/** One crushed shell, its middle at x, z and its foot at y, turned `turn` */
function shell(b: Batch, x: number, y: number, z: number, turn: number, m: THREE.Material, low: boolean) {
  const { l, w, h } = SHELL;
  const put = (g: THREE.BufferGeometry, mat: THREE.Material) => b.add(g.rotateY(turn).translate(x, y, z), mat);
  put(new THREE.BoxGeometry(l, h * 0.52, w).translate(0, h * 0.3, 0), m);
  put(new THREE.BoxGeometry(l * 0.5, h * 0.4, w * 0.86).translate(-l * 0.08, h * 0.76, 0), m);
  b.detail(() => {
    for (const s of [-1, 1]) put(new THREE.BoxGeometry(l * 0.42, h * 0.2, 0.02).translate(-l * 0.08, h * 0.74, s * (w * 0.43 + 0.012)), GLASS_DARK);
    if (low) return;
    for (const s of [-1, 1]) {
      put(new THREE.BoxGeometry(0.05, h * 0.2, w * 0.92).translate(s * (l / 2 + 0.015), h * 0.2, 0), STEEL);
      for (const e of [-1, 1]) put(new THREE.CylinderGeometry(h * 0.27, h * 0.27, 0.03, 8).rotateX(Math.PI / 2).translate(e * l * 0.31, h * 0.27, s * (w / 2 + 0.012)), TYRE);
    }
  });
}
function drawStacks(b: Batch, low: boolean) {
  STACKS.forEach(({ at: [x, z], along, n }, i) => {
    for (let k = 0; k < n; k++) {
      const [r, q] = [hash01(i, k, 11), hash01(k, i, 5)];
      shell(b, x, S + k * SHELL.h, z, (along === 'x' ? 0 : Math.PI / 2) + (q - 0.5) * 0.09, PAINT[Math.floor(r * PAINT.length)], low);
    }
  });
}

function drawCrane(b: Batch, low: boolean) {
  const { at: [x, z], base, baseH, deck, turn, boom, grab } = CRANE;
  /** A point `out` along the boom's way, `up`, `side` across it */
  const p = (out: number, up: number, side = 0): V3 => [x + Math.cos(turn) * out - Math.sin(turn) * side, S + up, z + Math.sin(turn) * out + Math.cos(turn) * side];
  const block = (o0: number, o1: number, y0: number, y1: number, s0: number, s1: number, m: THREE.Material) =>
    b.add(new THREE.BoxGeometry(o1 - o0, y1 - y0, s1 - s0).rotateY(-turn).translate(...p((o0 + o1) / 2, (y0 + y1) / 2, (s0 + s1) / 2)), m);
  box(b, x - base, S, z - base, x + base, S + baseH, z + base, CONCRETE);
  b.add(new THREE.CylinderGeometry(deck.r * 0.8, deck.r * 0.8, deck.y - baseH + 0.02, low ? 10 : 16).translate(x, S + (deck.y + baseH) / 2, z), STEEL);
  // The deck, the engine house behind, the cab beside the boom's foot
  block(-1.7, 1.1, deck.y, deck.y + 0.25, -0.95, 0.95, STEEL);
  block(-1.65, -0.35, deck.y + 0.25, deck.y + 1.35, -0.85, 0.85, YELLOW);
  block(0.05, 1.0, deck.y + 0.25, deck.y + 1.65, 0.28, 0.92, YELLOW);
  block(0.12, 1.015, deck.y + 0.85, deck.y + 1.5, 0.34, 0.86, GLASS);
  // The boom: two lengths, its elbow's pin, the ram under it
  const [f, e, t] = [boom.foot, boom.elbow, boom.tip];
  beam(b, p(f[0], f[1], -0.2), p(e[0], e[1], -0.2), 0.34, 0.5, YELLOW);
  beam(b, p(e[0], e[1], -0.2), p(t[0], t[1], -0.2), 0.26, 0.36, YELLOW);
  beam(b, p(0.95, deck.y + 0.3, -0.2), p(f[0] + (e[0] - f[0]) * 0.62, f[1] + (e[1] - f[1]) * 0.62, -0.2), 0.16, 0.16, GREY);
  // The grab: its rope, its head, its tines closed in
  const y = t[1] - grab.drop;
  beam(b, p(t[0], t[1], -0.2), p(t[0], y, -0.2), 0.07, 0.07, STEEL);
  const g = p(t[0], y, -0.2);
  b.add(new THREE.CylinderGeometry(0.2, 0.3, 0.34, 8).translate(g[0], g[1], g[2]), GREY);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    beam(b, [g[0] + c * 0.22, g[1] - 0.1, g[2] + s * 0.22], [g[0] + c * grab.r, g[1] - 0.42, g[2] + s * grab.r], 0.12, 0.1, RUST);
    beam(b, [g[0] + c * grab.r, g[1] - 0.4, g[2] + s * grab.r], [g[0] + c * 0.24, g[1] - 0.95, g[2] + s * 0.24], 0.12, 0.08, RUST);
  }
}

function drawBaler(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = BALER.rect;
  const { h, hopper } = BALER;
  box(b, x0, S, z0 + 0.15, x1, S + h * 0.72, z1 - 0.15, RUST);
  // The frame's portals over it, the press's head on the end one, the hopper over the other end
  for (const x of [x0, x0 + 2.2, x1 - 0.3]) {
    box(b, x, S, z0, x + 0.3, S + h, z0 + 0.25, YELLOW);
    box(b, x, S, z1 - 0.25, x + 0.3, S + h, z1, YELLOW);
    box(b, x, S + h - 0.25, z0 + 0.25, x + 0.3, S + h, z1 - 0.25, YELLOW);
  }
  const mid = (z0 + z1) / 2;
  b.add(new THREE.CylinderGeometry(1.5, 0.95, hopper + 0.55, 4).rotateY(Math.PI / 4).scale(1.15, 1, 1).translate(x1 - 1.6, S + h * 0.72 + (hopper + 0.55) / 2, mid), GREY);
  box(b, x0 + 0.5, S + h * 0.72, mid - 0.45, x0 + 2, S + h * 0.72 + 0.4, mid + 0.45, STEEL);
  b.detail(() => {
    if (!low) for (let x = x0 + 0.7; x < x1 - 0.4; x += 0.8) for (const [z, n] of [[z0 + 0.15, -1], [z1 - 0.15, 1]]) box(b, x, S + 0.1, z, x + 0.12, S + h * 0.68, z + n * 0.05, RUST_DARK);
  });
  BALES.forEach(([x, z, n], i) => {
    for (let k = 0; k < n; k++) {
      const s = BALE / 2 - 0.02;
      const y = S + k * BALE;
      box(b, x - s, y, z - s, x + s, y + BALE - 0.03, z + s, PAINT[(i * 3 + k * 2) % PAINT.length]);
      // (the straps round it)
      b.detail(() => {
        for (const d of [-0.2, 0.16]) box(b, x + d, y, z - s - 0.012, x + d + 0.05, y + BALE - 0.015, z + s + 0.012, STEEL);
      });
    }
  });
}

/** A tyre heap: tyres lying in tiers, each tier in from the one under it, over a dark core (all that's seen from afar) */
function drawTyres(b: Batch, low: boolean) {
  const tyre = new THREE.TorusGeometry(0.21, 0.09, low ? 4 : 6, low ? 7 : 10).rotateX(Math.PI / 2);
  TYRE_HEAPS.forEach(([x, z, r, h], n) => {
    b.add(new THREE.ConeGeometry(r * 0.86, h * 0.92, low ? 7 : 10).translate(x, S + h * 0.46, z), TYRE);
    const tiers = Math.round(h / 0.22);
    const at: [THREE.Matrix4[], THREE.Matrix4[]] = [[], []];
    for (let k = 0; k < tiers; k++) {
      const ring = (r - 0.28) * (1 - k / tiers);
      const count = Math.max(1, Math.floor((Math.PI * 2 * ring) / (low ? 0.62 : 0.5)));
      for (let i = 0; i < count; i++) {
        const a = ((i + hash01(i, k, n) * 0.35) / count) * Math.PI * 2 + k * 0.7;
        const [u, v] = [hash01(k, i, 3 + n) - 0.5, hash01(i, k, 8 + n) - 0.5];
        // (lying out down the heap's side a little, no two quite level)
        const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(a) * 0.3 + u * 0.3, 0, -Math.cos(a) * 0.3 + v * 0.3));
        at[hash01(i, n, k) < 0.4 ? 1 : 0].push(turn.setPosition(x + Math.cos(a) * ring, S + 0.1 + k * 0.22, z + Math.sin(a) * ring));
      }
    }
    b.detail(() => {
      b.instances(tyre, TYRE, at[0]);
      b.instances(tyre, TYRE_LIT, at[1]);
    });
  });
}

/** Trodden ground where the machines work: a patch whose edge wanders */
function drawGround(b: Batch, low: boolean) {
  const seg = low ? 16 : 26;
  const g = new THREE.CircleGeometry(1, seg).rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 1; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    const k = 1 + 0.16 * Math.sin(2 * a + 0.8) + 0.12 * Math.sin(3 * a + 2) + 0.07 * Math.sin(5 * a);
    pos.setXYZ(i, Math.cos(a) * k * 7, 0, Math.sin(a) * k * 3.6);
  }
  b.add(g.translate(CRANE.at[0] + 4.5, S + 0.012, CRANE.at[1] - 2), DIRT);
}

export function registerScrap(low: boolean) {
  site('ironside scrapyard', [YARD[0] - 1.6, YARD[1] - 0.5, YARD[2] + 0.5, YARD[3] + 1.6], (into) => {
    const b = new Batch();
    drawFence(b, low);
    drawStacks(b, low);
    b.build(into, { cast: true, receive: true });
  });
  const reach = CRANE.boom.tip[0] + 1;
  const rect: Rect = [CRANE.at[0] - reach, YARD[1] + 0.5, YARD[2] - 0.5, YARD[3] - 1.5];
  site('ironside scrapyard machines', rect, (into) => {
    const b = new Batch();
    drawCrane(b, low);
    drawBaler(b, low);
    drawTyres(b, low);
    drawGround(b, low);
    b.build(into, { cast: true, receive: true });
  });
}

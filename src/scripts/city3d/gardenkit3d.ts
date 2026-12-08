/*
 * The village's garden kit (docs/village-plan.md Phase 2): close-boarded timber fences, low brick walls and their
 * pillars, side gates, sheds, rotary washing lines and fruit trees, drawn into a Batch on the rolling ground (lifted with
 * it). Each at two levels: the plain shape at every distance (a fence's panel, a wall's body), the detail near only and
 * not on phones (a fence's posts, gravel board and capping rail; a wall's coping; a gate's brace). Shared by the
 * bungalows and the semis (council3d.ts) and the terraces' back gardens (village3d.ts). All plain `toon()` colours: one
 * draw with the rest of the paint.
 */
import * as THREE from 'three';
import { Batch, toon } from './kit';
import { STONE, TREE } from './palette';

type Pt = [number, number];

/** The ground's level the gardens stand on (their lawns' slab) */
export const GROUND = 0.15;

export const TIMBER = toon('#6b4a32');
const TIMBER_DARK = toon('#4d3424');
const TIMBER_POST = toon('#5a3d29');
const GRAVEL_BOARD = toon('#6f6a78');
const GATE = toon('#7a5638');
const BRICK = toon('#9b4a36');
const COPING = toon(STONE.cap);
const SHED_WALL = toon('#5f7a4a');
const SHED_ROOF = toon('#3e4352');
const SHED_DOOR = toon('#4c6340');
const LINE_POLE = toon('#c8c6cf');
const CROWN = toon(TREE.crowns[2]);
const CROWN_LIGHT = toon(TREE.crowns[3]);
const TRUNK = toon(TREE.trunk);
const BLOSSOM = toon(TREE.lilyFlower);

/** A box along a to c, `w` across, y0 to y1 */
export function along(b: Batch, a: Pt, c: Pt, w: number, y0: number, y1: number, m: THREE.Material) {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  if (l < 1e-3) return;
  const g = new THREE.BoxGeometry(l, y1 - y0, w).rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0])).translate((a[0] + c[0]) / 2, (y0 + y1) / 2, (a[1] + c[1]) / 2);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** A post (a square box) at p, `s` across, y0 to y1 */
function post(b: Batch, p: Pt, s: number, y0: number, y1: number, m: THREE.Material, rot = 0) {
  const g = new THREE.BoxGeometry(s, y1 - y0, s).rotateY(rot).translate(p[0], (y0 + y1) / 2, p[1]);
  g.deleteAttribute('uv');
  b.add(g, m);
}
const dirOf = (a: Pt, c: Pt) => -Math.atan2(c[1] - a[1], c[0] - a[0]);
/** Points along a line every `gap` at most (its own points kept), for posts */
function spaced(pts: Pt[], gap: number): Pt[] {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [a, c] = [pts[i - 1], pts[i]];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.max(1, Math.ceil(l / gap));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
  }
  return out;
}

/**
 * A close-boarded fence along a line, `h` tall: its panels at every distance; near (not on phones), a concrete gravel
 * board along its foot, a capping rail along its top, and (unless the posts are drawn on their own, `fencePost()`: where
 * fences meet, one post) a post at each corner and every 1.8
 */
export function boardFence(b: Batch, pts: Pt[], h: number, low: boolean, posts = true) {
  const top = GROUND + h;
  for (let i = 1; i < pts.length; i++) along(b, pts[i - 1], pts[i], 0.05, GROUND + 0.1, top, TIMBER);
  if (low) return;
  b.detail(() => {
    for (let i = 1; i < pts.length; i++) {
      along(b, pts[i - 1], pts[i], 0.07, GROUND, GROUND + 0.11, GRAVEL_BOARD);
      along(b, pts[i - 1], pts[i], 0.08, top - 0.005, top + 0.03, TIMBER_DARK);
    }
    if (!posts) return;
    const ps = spaced(pts, 1.8);
    ps.forEach((p, k) => {
      const [a, c] = [ps[Math.max(0, k - 1)], ps[Math.min(ps.length - 1, k + 1)]];
      post(b, p, 0.1, GROUND, top + 0.06, TIMBER_POST, dirOf(a, c));
    });
  });
}

/** A fence's post on its own (where fences meet: one post for all of them), near only, not on phones */
export function fencePost(b: Batch, p: Pt, rot: number, h: number, low: boolean) {
  if (low) return;
  b.detail(() => post(b, p, 0.1, GROUND, GROUND + h + 0.06, TIMBER_POST, rot));
}

/**
 * A low brick wall along a line, `h` to its coping: the brick at every distance, its coping near. `step` (0 to 3) lifts
 * its coping a few millimetres, so two walls meeting at a corner don't lay their copings in one plane
 */
export function brickWall(b: Batch, pts: Pt[], h: number, low: boolean, step = 0) {
  for (let i = 1; i < pts.length; i++) along(b, pts[i - 1], pts[i], 0.2, GROUND, GROUND + h, BRICK);
  if (low) return;
  const y = GROUND + h + step * 0.006;
  b.detail(() => {
    for (let i = 1; i < pts.length; i++) along(b, pts[i - 1], pts[i], 0.26, y, y + 0.05, COPING);
  });
}

/** A brick pillar at a gap in a front wall, `h` to its cap */
export function pillar(b: Batch, p: Pt, h: number, low: boolean) {
  post(b, p, 0.3, GROUND, GROUND + h, BRICK);
  if (low) return;
  b.detail(() => post(b, p, 0.36, GROUND + h, GROUND + h + 0.06, COPING));
}

/** A timber side gate from a to c (a house's corner to its side fence), `h` tall, in its timber or a `paint`; near, its frame's brace */
export function sideGate(b: Batch, a: Pt, c: Pt, h: number, low: boolean, paint: THREE.Material = GATE) {
  along(b, a, c, 0.05, GROUND + 0.05, GROUND + h, paint);
  if (low) return;
  b.detail(() => {
    // (its ledges and brace on the garden side read as a gate, not a panel: two rails and a diagonal, just proud)
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n: Pt = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
    const off = (p: Pt): Pt => [p[0] + n[0] * 0.035, p[1] + n[1] * 0.035];
    for (const y of [0.25, h - 0.2]) along(b, off(a), off(c), 0.02, GROUND + y, GROUND + y + 0.08, TIMBER_DARK);
    const g = new THREE.BoxGeometry(Math.hypot(l, h - 0.45), 0.07, 0.02)
      .rotateZ(Math.atan2(h - 0.45, l))
      .rotateY(dirOf(a, c))
      .translate((a[0] + c[0]) / 2 + n[0] * 0.035, GROUND + h / 2 + 0.02, (a[1] + c[1]) / 2 + n[1] * 0.035);
    g.deleteAttribute('uv');
    b.add(g, TIMBER_DARK);
    post(b, c, 0.1, GROUND, GROUND + h + 0.06, TIMBER_POST, dirOf(a, c));
  });
}

/** A garden shed at p, `rot` its door's way (towards the house), w across, d deep, h to its eaves: an apex roof */
export function shed(b: Batch, p: Pt, rot: number, size: { w: number; d: number; h: number }, low: boolean) {
  const { w, d, h } = size;
  const at = (g: THREE.BufferGeometry) => {
    g.rotateY(rot).translate(p[0], 0, p[1]);
    g.deleteAttribute('uv');
    return g;
  };
  b.add(at(new THREE.BoxGeometry(w, h, d).translate(0, GROUND + h / 2, 0)), SHED_WALL);
  // (the roof: a ridge along its width, two slopes over the walls by a little)
  const rise = 0.35;
  const r = new THREE.BufferGeometry();
  const [x, z] = [w / 2 + 0.08, d / 2 + 0.1];
  const y = GROUND + h;
  // prettier-ignore
  r.setAttribute('position', new THREE.Float32BufferAttribute([
    -x, y, z, x, y, z, x, y + rise, 0, -x, y, z, x, y + rise, 0, -x, y + rise, 0,
    x, y, -z, -x, y, -z, -x, y + rise, 0, x, y, -z, -x, y + rise, 0, x, y + rise, 0,
  ], 3));
  r.computeVertexNormals();
  b.add(at(r), SHED_ROOF);
  // (its gables)
  const gb = new THREE.BufferGeometry();
  // prettier-ignore
  gb.setAttribute('position', new THREE.Float32BufferAttribute([
    w / 2, y, d / 2, w / 2, y, -d / 2, w / 2, y + rise - 0.02, 0,
    -w / 2, y, -d / 2, -w / 2, y, d / 2, -w / 2, y + rise - 0.02, 0,
  ], 3));
  gb.computeVertexNormals();
  b.add(at(gb), SHED_WALL);
  if (low) return;
  b.detail(() => {
    // (its door on the front, a little window beside it)
    b.add(at(new THREE.BoxGeometry(0.55, h - 0.12, 0.02).translate(-w / 2 + 0.45, GROUND + (h - 0.12) / 2 + 0.02, d / 2 + 0.012)), SHED_DOOR);
    b.add(at(new THREE.BoxGeometry(0.4, 0.3, 0.02).translate(w / 2 - 0.4, GROUND + h - 0.42, d / 2 + 0.012)), SHED_ROOF);
  });
}

/** A rotary washing line at p: its pole at every distance, its arms near */
export function rotaryLine(b: Batch, p: Pt, rot: number, low: boolean) {
  post(b, p, 0.05, GROUND, GROUND + 1.45, LINE_POLE);
  if (low) return;
  b.detail(() => {
    for (let k = 0; k < 4; k++) {
      const a = rot + (k * Math.PI) / 2;
      const g = new THREE.BoxGeometry(0.9, 0.025, 0.025).translate(0.45, 0, 0).rotateZ(-0.12).rotateY(a).translate(p[0], GROUND + 1.42, p[1]);
      g.deleteAttribute('uv');
      b.add(g, LINE_POLE);
    }
  });
}

/** A fruit tree at p: a short trunk and a rounded crown (blossom on some), smaller than the street's trees */
export function fruitTree(b: Batch, p: Pt, rot: number, low: boolean, blossom: boolean) {
  const t = new THREE.CylinderGeometry(0.07, 0.1, 1.0, 6).translate(p[0], GROUND + 0.5, p[1]);
  t.deleteAttribute('uv');
  b.add(t, TRUNK);
  const s = 0.95 + 0.25 * Math.sin(rot * 3);
  const c = new THREE.IcosahedronGeometry(0.85 * s, low ? 0 : 1).scale(1, 0.8, 1).rotateY(rot).translate(p[0], GROUND + 1.35 + 0.5 * s, p[1]);
  c.deleteAttribute('uv');
  b.add(c, blossom ? BLOSSOM : rot % 1 < 0.5 ? CROWN : CROWN_LIGHT);
}

/*
 * The terraces' back alleys drawn (docs/backalleys-plan.md; the data is alleydress.ts): each house's piece of its
 * alley, into its own site's lifted Batch (village3d.ts `drawGround()`, the village's lazy chunk). The setts, the
 * bends' joins, the back streets' middles and the channel at every distance; the drains, the weeds, the bins out,
 * the washing across and the cats near only, not on phones; the lamps and the bollards everywhere.
 */
import * as THREE from 'three';
import { Batch, neon, toon } from './kit';
import { PLANT, STONE } from './palette';
import { GARDENS } from './southgardens';
import { YARD } from './terracedress';
import { ALLEY, ALLEY_BOLLARDS, ALLEY_DRESS_OF, ALLEY_LAMPS, CHANNELS, DRAINS, FILLS, JOINS, PATCHES, LINES_ACROSS, STRIPS, WALL_TOP, WEEDS, type Coat, type Pose } from './alleydress';

type Pt = [number, number];

/** The ground's top under the yards (the village's lifted ground's slab) */
const G = 0.15;
const ON = G + 0.006;

const SETTS = toon(STONE.setts);
const CHANNEL = toon(STONE.edge);
const WEED = toon(PLANT.shrubDark);
const IRON = toon('#1e2128');
const BIN = toon('#2f4a3a');
const LIDS = [toon('#2f4a3a'), toon('#2a4f8a'), toon('#6b4a32'), toon('#2b2d3a')];
const LINE = toon('#c8c6cf');
const WASHING = [toon('#f2ecd9'), toon('#7a9ad0'), toon('#d9608a'), toon('#e7dfa6'), toon('#5f8a6a')];
/** A lamp's glass: dim by day, warm at night (small: nothing washes out) */
const LAMP = neon('#ffd99a', 0.12, 1.05);
const BOLLARD_BAND = toon(STONE.cap);
const COATS: Record<Coat, THREE.Material> = {
  black: toon('#1f1d26'),
  ginger: toon('#d9823a'),
  grey: toon('#8b8a96'),
  tuxedo: toon('#1f1d26'),
};
const WHITE = toon('#efece4');

const GARDEN_OF = new Map(GARDENS.map((g) => [g.house, g]));
const STRIP_OF = new Map(STRIPS.map((s) => [s.house, s]));
const groupBy = <T extends { house: string }>(list: T[]) => {
  const m = new Map<string, T[]>();
  for (const x of list) m.set(x.house, [...(m.get(x.house) ?? []), x]);
  return m;
};
const JOINS_OF = groupBy(JOINS.map((j) => ({ ...j, house: j.from })));
const FILLS_OF = groupBy(FILLS);
const PATCHES_OF = groupBy(PATCHES);
const CHANNELS_OF = groupBy(CHANNELS);
const DRAINS_OF = groupBy(DRAINS);
const LINES_OF = groupBy(LINES_ACROSS);
const LAMPS_OF = groupBy(ALLEY_LAMPS);
const BOLLARDS_OF = groupBy(ALLEY_BOLLARDS);
const WEEDS_OF = new Map(STRIPS.map((s, i) => [s.house, WEEDS[i]]));

/** A flat outline at y, facing up */
function flat(b: Batch, ring: Pt[], y: number, m: THREE.Material) {
  const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** A box along a to c, `w` across, y0 to y1 */
function along(b: Batch, a: Pt, c: Pt, w: number, y0: number, y1: number, m: THREE.Material) {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  if (l < 1e-3) return;
  const g = new THREE.BoxGeometry(l, y1 - y0, w).rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0])).translate((a[0] + c[0]) / 2, (y0 + y1) / 2, (a[1] + c[1]) / 2);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** A strip `w` wide down the line a–c, flat at y */
function band(b: Batch, a: Pt, c: Pt, w: number, y: number, m: THREE.Material) {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  if (l < 1e-3) return;
  const [px, pz] = [(-(c[1] - a[1]) / l) * (w / 2), ((c[0] - a[0]) / l) * (w / 2)];
  flat(b, [[a[0] + px, a[1] + pz], [c[0] + px, c[1] + pz], [c[0] - px, c[1] - pz], [a[0] - px, a[1] - pz]], y, m);
}

/** A cat at `at` on a wall's coping (y its paws), its nose along `face`: sitting up, curled up or stretched out */
function cat(b: Batch, at: Pt, face: Pt, y: number, pose: Pose, coat: Coat) {
  const C = COATS[coat];
  const parts: [THREE.BufferGeometry, THREE.Material][] = [];
  const ball = (r: number, sx: number, sy: number, sz: number, x: number, py: number, z = 0) => new THREE.SphereGeometry(r, 8, 6).scale(sx, sy, sz).translate(x, py, z);
  const ear = (x: number, py: number, z: number) => new THREE.ConeGeometry(0.018, 0.04, 4).translate(x, py, z);
  if (pose === 'sit') {
    parts.push([ball(0.07, 1, 1.45, 0.9, -0.02, 0.095), C]);
    parts.push([ball(0.048, 1, 0.95, 1, 0.015, 0.215), C]);
    parts.push([ear(0.02, 0.265, -0.026), C], [ear(0.02, 0.265, 0.026), C]);
    // (its tail round its paws)
    parts.push([new THREE.TorusGeometry(0.06, 0.012, 4, 10, Math.PI * 1.1).rotateX(Math.PI / 2).translate(0.0, 0.012, 0), C]);
    if (coat === 'tuxedo') parts.push([ball(0.04, 0.7, 1.4, 0.9, 0.04, 0.11), WHITE]);
  } else if (pose === 'loaf') {
    parts.push([ball(0.075, 1.7, 0.85, 1, -0.02, 0.06), C]);
    parts.push([ball(0.045, 1, 0.95, 1, 0.1, 0.1), C]);
    parts.push([ear(0.11, 0.145, -0.024), C], [ear(0.11, 0.145, 0.024), C]);
    parts.push([new THREE.TorusGeometry(0.075, 0.012, 4, 10, Math.PI * 0.9).rotateX(Math.PI / 2).rotateY(Math.PI * 0.55).translate(-0.02, 0.015, 0), C]);
    if (coat === 'tuxedo') parts.push([ball(0.03, 1, 0.8, 1.2, 0.12, 0.08), WHITE]);
  } else {
    parts.push([ball(0.06, 2.2, 0.75, 0.95, 0, 0.045), C]);
    parts.push([ball(0.043, 1.05, 0.9, 1, 0.155, 0.055), C]);
    parts.push([ear(0.165, 0.098, -0.022), C], [ear(0.165, 0.098, 0.022), C]);
    // (its front paws out ahead, its tail straight behind)
    parts.push([new THREE.BoxGeometry(0.07, 0.02, 0.05).translate(0.215, 0.012, 0), coat === 'tuxedo' ? WHITE : C]);
    parts.push([new THREE.CylinderGeometry(0.011, 0.013, 0.17, 4).rotateZ(Math.PI / 2).translate(-0.21, 0.03, 0), C]);
  }
  const turn = -Math.atan2(face[1], face[0]);
  for (const [g, m] of parts) {
    g.rotateY(turn).translate(at[0], y, at[1]);
    g.deleteAttribute('uv');
    b.add(g, m);
  }
}

/** A house's piece of the back alley (the strip behind it, its joins and back street's middle, and what's out there) */
export function drawAlley(b: Batch, house: string, low: boolean) {
  const s = STRIP_OF.get(house);
  if (s) flat(b, s.poly, ON + 0.002, SETTS);
  for (const j of JOINS_OF.get(house) ?? []) flat(b, j.poly, ON + 0.002, SETTS);
  for (const f of FILLS_OF.get(house) ?? []) if (f.paved) flat(b, f.poly, ON + 0.002, SETTS);
  for (const x of PATCHES_OF.get(house) ?? []) flat(b, x.poly, ON + 0.002, SETTS);
  for (const { line } of CHANNELS_OF.get(house) ?? []) band(b, line[0], line[1], ALLEY.channel, ON + 0.004, CHANNEL);
  // The lamps and the bollards, everywhere (the lamps light the alley at night; the bollards are solid)
  for (const l of LAMPS_OF.get(house) ?? []) {
    const head: Pt = [l.at[0] + l.out[0] * ALLEY.lampOut, l.at[1] + l.out[1] * ALLEY.lampOut];
    const [top, wall] = [G + ALLEY.lampH, G + WALL_TOP];
    along(b, [l.at[0] - l.out[0] * 0.025, l.at[1] - l.out[1] * 0.025], [l.at[0] + l.out[0] * 0.025, l.at[1] + l.out[1] * 0.025], 0.05, wall - 0.05, top, IRON);
    along(b, l.at, head, 0.035, top - 0.05, top - 0.015, IRON);
    // (the lantern under the arm's end: its cap, the glass)
    along(b, [head[0] - l.out[0] * 0.07, head[1] - l.out[1] * 0.07], [head[0] + l.out[0] * 0.07, head[1] + l.out[1] * 0.07], 0.14, top - 0.075, top - 0.05, IRON);
    along(b, [head[0] - l.out[0] * 0.045, head[1] - l.out[1] * 0.045], [head[0] + l.out[0] * 0.045, head[1] + l.out[1] * 0.045], 0.09, top - 0.2, top - 0.075, LAMP);
  }
  for (const { at } of BOLLARDS_OF.get(house) ?? []) {
    const { r, h } = ALLEY.bollard;
    const post = new THREE.CylinderGeometry(r * 0.85, r, h, low ? 6 : 10).translate(at[0], G + h / 2, at[1]);
    post.deleteAttribute('uv');
    b.add(post, IRON);
    if (low) continue;
    const ring = new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.05, 10).translate(at[0], G + h - 0.12, at[1]);
    ring.deleteAttribute('uv');
    b.add(ring, BOLLARD_BAND);
  }
  if (low) return;
  b.detail(() => {
    // The weeds at the back wall's foot, the drains in the channel
    const w = WEEDS_OF.get(house);
    if (w && s) {
      const [a, c] = w;
      flat(b, [a, c, [c[0] + s.out[0] * ALLEY.weeds, c[1] + s.out[1] * ALLEY.weeds], [a[0] + s.out[0] * ALLEY.weeds, a[1] + s.out[1] * ALLEY.weeds]], ON + 0.003, WEED);
    }
    for (const d of DRAINS_OF.get(house) ?? []) {
      const h = ALLEY.drain / 2;
      band(b, [d.at[0] - d.along[0] * h, d.at[1] - d.along[1] * h], [d.at[0] + d.along[0] * h, d.at[1] + d.along[1] * h], ALLEY.drain, ON + 0.005, IRON);
    }
    const dr = ALLEY_DRESS_OF.get(house);
    const g = GARDEN_OF.get(house);
    // Its bins out against the back wall
    if (dr && g) {
      const [bl, br] = g.back;
      const l = Math.hypot(br[0] - bl[0], br[1] - bl[1]);
      const [tx, tz] = [(br[0] - bl[0]) / l, (br[1] - bl[1]) / l];
      const { w: bw, d: bd, h: bh } = YARD.bin;
      dr.binsOut.forEach((q, k) => {
        along(b, [q[0] - tx * bw * 0.5, q[1] - tz * bw * 0.5], [q[0] + tx * bw * 0.5, q[1] + tz * bw * 0.5], bd, G, G + bh, BIN);
        along(b, [q[0] - tx * bw * 0.53, q[1] - tz * bw * 0.53], [q[0] + tx * bw * 0.53, q[1] + tz * bw * 0.53], bd + 0.03, G + bh, G + bh + 0.04, LIDS[(k + house.length) % LIDS.length]);
      });
      // A cat on the wall
      if (dr.cat) cat(b, dr.cat.at, dr.cat.face, G + WALL_TOP, dr.cat.pose, dr.cat.coat);
    }
    // Washing across the back street: an iron post up from each wall, the line over head height, a few things pegged
    for (const { ends, house: id } of LINES_OF.get(house) ?? []) {
      const [p, q] = ends;
      const y = G + ALLEY.lineH;
      for (const e of ends) along(b, [e[0] - 0.02, e[1]], [e[0] + 0.02, e[1]], 0.04, G + WALL_TOP - 0.05, y + 0.06, IRON);
      along(b, p, q, 0.012, y - 0.006, y + 0.006, LINE);
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const n = Math.max(2, Math.floor(L / 0.42));
      for (let k = 0; k < n; k++) {
        const f = (k + 0.6) / (n + 0.2);
        const wide = 0.16 + ((k * 7 + id.length) % 3) * 0.04;
        const [ca, cc]: Pt[] = [[p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], [p[0] + (q[0] - p[0]) * (f + wide / L), p[1] + (q[1] - p[1]) * (f + wide / L)]];
        const drop = 0.12 + ((k * 5 + id.length) % 3) * 0.05;
        along(b, ca, cc, 0.01, Math.max(G + ALLEY.hem, y - 0.006 - drop), y - 0.006, WASHING[(k + id.length) % WASHING.length]);
      }
    }
  });
}

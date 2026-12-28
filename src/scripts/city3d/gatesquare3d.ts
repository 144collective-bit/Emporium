/*
 * Outside Degen's gates, drawn (docs/gates-plan.md; the data is gatesquare.ts, the walls' art gatesart.ts), a district
 * loaded as you come near (districts.ts id `gates`): the painted junction, crossings and kerbs, the murals and climbers
 * on the compound's lane walls, the terrace's and the shops' end walls painted, Sparkle Hand Wash's forecourt, foam and
 * duck, the painted yard with its free wall and coffee cart, and the lights strung over it all. The parked cars, the
 * bubbles, the solids and the people are the main thread's.
 */
import * as THREE from 'three';
import { Batch, PAL, fx, glowMat, lit, moving, neon, siteMat, toon } from './kit';
import { site } from './tilework';
import { buildFx } from './grime';
import { addSolids } from './solids';
import { addPeople } from './life';
import { parkedCars } from './cars';
import { BLOSSOM, CREAM, PAINT_COLOURS, STEEL } from './gatespaint';
import { ART, ART_MAT, artUv } from './gatesart';
import { rng } from './recipes';
import { PLANT, SOIL, STONE, TREE } from './palette';
import type { Tick } from './world';
import type { Pt } from './south';
import { WALL_H } from './home';
import { HOUSES, TERRACE, houseFoot } from './southterraces';
import { HEIGHT, SHOPS, shopFoot } from './highroad';
import {
  BAY, BAYS, BAY_HOUSE, CART, CATS, CLIMBERS, CROSSINGS, DIVIDERS, DRUM, DRUMS, DUCK, FREE_WALL, GATE_IDLE, GATE_MOVERS, GATE_SOLIDS, KERBS, KERB_E,
  KERB_W, LAND_E, POLES, POLE_H, RAMP, ROAD_D, SEATS, SEAT_H, SLAB as S, STRINGS, TABLES, TRAILS, TREES, VACUUMS, WALL_RUNS, WALL_X, WASH, WASH_CARS,
  WASH_TOP, WASH_YAW, YARD_AT, onString, washAt, yardRing,
} from './gatesquare';

/** This module's address, for the site worker (districts.ts) */
export const SELF = import.meta.url;

const [PINK, CYAN, YELLOW, VIOLET, GREEN, ORANGE] = PAINT_COLOURS.map((c) => toon(c));
const PAINTS = [PINK, CYAN, YELLOW, VIOLET, GREEN, ORANGE];
const WHITE = toon(CREAM);
/** The same paints on the ground and the kerbs, bright by day and still showing under the lights at night */
const UNDER_LIGHTS = (c: string) => neon(c, 0.9, 0.62);
const [G_PINK, G_CYAN, G_YELLOW, G_VIOLET, G_GREEN, G_ORANGE] = PAINT_COLOURS.map(UNDER_LIGHTS);
const G_PAINTS = [G_PINK, G_CYAN, G_YELLOW, G_VIOLET, G_GREEN, G_ORANGE];
const G_WHITE = UNDER_LIGHTS(CREAM);
const INKED = toon('#1b1828');
const METAL = toon(STEEL);
const TARMAC = toon('#4a4560');
const COURT = neon('#5b4a94', 0.9, 0.42);
const SLABS = toon(STONE.edge);
const LEAF = toon(PLANT.cropDark);
const LEAF_LIGHT = toon(TREE.crowns[0]);
const BARK = toon(TREE.bark);
const EARTH = toon(SOIL.garden);
const PETAL = toon(BLOSSOM);
const FOAM = toon('#f4fbff');
const FOAM_SHADE = toon('#cfe6f5');
/** The duck, lit from the canopy's edge at night */
const DUCK_YELLOW = siteMat('gates-duck', lit(toon('#ffcf1f', { emissive: '#e08a00' }), 0, 0.5));
/** Pools of light on the ground at night */
const POOL = { warm: siteMat('gates-pool-warm', lit(glowMat(PAL.warm, 1), 0, 0.2)), pink: siteMat('gates-pool-pink', lit(glowMat(PAL.pink, 1), 0, 0.2)), cyan: siteMat('gates-pool-cyan', lit(glowMat(PAL.cyan, 1), 0, 0.17)) };
const CONCRETE = toon('#b9b2c4');
/** The lights: strung bulbs, tubes (small and bright: under a glow only at night) */
const GLOW = { pink: neon(PAL.pink, 0.75, 1.7), cyan: neon(PAL.cyan, 0.75, 1.5), warm: neon(PAL.warm, 0.8, 1.7) };
const BULBS = [GLOW.warm, GLOW.pink, GLOW.warm, GLOW.cyan];
/** The cart's paint, glowing a little at night */
const BODY = siteMat('gates-cart', lit(toon(PAINT_COLOURS[0], { emissive: '#c02a78' }), 0, 0.4));
const WARM_IN = neon('#ffd9a0', 0.55, 1.05);

/* ---------- Helpers ---------- */

const bare = <G extends THREE.BufferGeometry>(g: G) => (g.deleteAttribute('uv'), g);
function box(b: Batch, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, m: THREE.Material) {
  b.add(bare(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)), m);
}
/** A box from a to c, `w` across, y0 to y1 */
function along(b: Batch, a: Pt, c: Pt, w: number, y0: number, y1: number, m: THREE.Material) {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  b.add(bare(new THREE.BoxGeometry(l, y1 - y0, w).rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0])).translate((a[0] + c[0]) / 2, (y0 + y1) / 2, (a[1] + c[1]) / 2)), m);
}
/** A flat outline facing up */
function flat(b: Batch, ring: Pt[], y: number, m: THREE.Material) {
  b.add(bare(new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, y, 0)), m);
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function rod(b: Batch, a: THREE.Vector3, c: THREE.Vector3, r: number, m: THREE.Material, sides = 5) {
  const d = c.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), sides);
  b.add(bare(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2)), m);
}
const drum = (b: Batch, [x, z]: Pt, r0: number, r1: number, y0: number, y1: number, m: THREE.Material, n = 12) => b.add(bare(new THREE.CylinderGeometry(r1, r0, y1 - y0, n).translate(x, (y0 + y1) / 2, z)), m);
const ball = (b: Batch, x: number, y: number, z: number, r: number, m: THREE.Material, [sx, sy, sz] = [1, 1, 1], d = 1) => b.add(bare(new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz).translate(x, y, z)), m);
/** A splash of paint: a ragged round and its drops */
function splash(b: Batch, [x, z]: Pt, r: number, y: number, m: THREE.Material, seed: number) {
  const r0 = rng(seed);
  const n = 18;
  flat(b, Array.from({ length: n }, (_, i): Pt => {
    const a = (i / n) * Math.PI * 2;
    const k = r * (i % 2 ? 0.62 + r0() * 0.16 : 0.86 + r0() * 0.4);
    return [x + Math.cos(a) * k, z + Math.sin(a) * k];
  }), y, m);
  for (let i = 0; i < 5; i++) {
    const [a, d] = [r0() * Math.PI * 2, r * (1.25 + r0() * 0.55)];
    b.add(bare(new THREE.CircleGeometry(r * (0.06 + r0() * 0.1), 8).rotateX(-Math.PI / 2).translate(x + Math.cos(a) * d, y, z + Math.sin(a) * d)), m);
  }
}
/** A wall's painting: `w` wide from its left foot, `h` high, `right` along the wall as you face it */
function painting(b: Batch, part: keyof typeof ART, foot: THREE.Vector3, right: THREE.Vector3, w: number, h: number, u0 = 0, u1 = 1) {
  const out = right.clone().cross(V(0, 1, 0));
  const g = artUv(new THREE.PlaneGeometry(w, h).translate(w / 2, h / 2, 0), part, u0, u1);
  b.add(g.applyMatrix4(new THREE.Matrix4().makeBasis(right, V(0, 1, 0), out).setPosition(foot)), ART_MAT);
}

/* ---------- The junction, the crossings, the kerbs, the trails ---------- */

const [ROAD_Y, WALK_Y, YARD_Y] = [0.06, 0.168, 0.164];
function drawRoad(b: Batch) {
  const [x, z] = ROAD_D.at;
  const r = ROAD_D.r;
  // Splashes under his ring, the ring, and his D in it: read from the gates, its top away from them (east)
  ([[-0.75, -0.95, 0.72, G_CYAN, 3], [0.85, 0.9, 0.8, G_YELLOW, 5], [-0.95, 0.95, 0.5, G_ORANGE, 8], [0.95, -0.95, 0.52, G_GREEN, 9]] as const).forEach(([dx, dz, s, m, seed], i) => splash(b, [x + dx, z + dz], s, ROAD_Y + i * 0.0015, m, seed));
  const ring = (r0: number, r1: number, y: number, m: THREE.Material, n = 40) => b.add(bare(new THREE.RingGeometry(r0, r1, n).rotateX(-Math.PI / 2).translate(x, y, z)), m);
  b.add(bare(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2).translate(x, ROAD_Y + 0.01, z)), INKED);
  ring(r - 0.13, r, ROAD_Y + 0.016, G_WHITE);
  ring(r - 0.3, r - 0.19, ROAD_Y + 0.016, G_PINK);
  // (the letter's shape: across it is north to south as he looks at it, up it is east)
  const D = (k: number, y: number, m: THREE.Material) => {
    const s = new THREE.Shape();
    const [h, w] = [0.78 + k, 0.62 + k];
    s.moveTo(-0.52 - k, -h);
    s.lineTo(0, -h);
    s.bezierCurveTo(w * 1.35, -h, w * 1.35, h, 0, h);
    s.lineTo(-0.52 - k, h);
    s.closePath();
    const [ih, iw] = [0.42 - k, 0.27 - k];
    const hole = new THREE.Path();
    hole.moveTo(-0.17 + k, -ih);
    hole.lineTo(-0.17 + k, ih);
    hole.lineTo(0, ih);
    hole.bezierCurveTo(iw * 1.35, ih, iw * 1.35, -ih, 0, -ih);
    s.holes.push(hole);
    // (drawn upright, then laid down with its top to the east and its left to the north)
    b.add(bare(new THREE.ShapeGeometry(s, 10).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(x, y, z + 0.06)), m);
  };
  D(0.1, ROAD_Y + 0.02, G_WHITE);
  D(0, ROAD_Y + 0.026, G_PINK);
  CROSSINGS.forEach((c, k) => {
    const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]);
    const n = Math.round(L / 0.42);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const p: Pt = [c.a[0] + (c.b[0] - c.a[0]) * t, c.a[1] + (c.b[1] - c.a[1]) * t];
      const [hx, hz] = c.along === 'z' ? [0.14, c.len / 2] : [c.len / 2, 0.14];
      flat(b, [[p[0] - hx, p[1] - hz], [p[0] + hx, p[1] - hz], [p[0] + hx, p[1] + hz], [p[0] - hx, p[1] + hz]], ROAD_Y + 0.008, G_PAINTS[(i + k * 2) % G_PAINTS.length]);
    }
  });
}
function drawKerbs(b: Batch, low: boolean) {
  for (const [x, side, z0, z1] of KERBS) {
    const n = Math.round((z1 - z0) / 0.6);
    const l = (z1 - z0) / n;
    for (let i = 0; i < n; i++) {
      const m = i % 2 ? G_WHITE : G_PAINTS[(i >> 1) % G_PAINTS.length];
      const [a, c] = [z0 + i * l, z0 + (i + 1) * l];
      const [x0, x1] = side < 0 ? [x - 0.13, x] : [x, x + 0.13];
      flat(b, [[x0, a], [x1, a], [x1, c], [x0, c]], WALK_Y, m);
      b.add(bare(new THREE.PlaneGeometry(l, 0.1).rotateY(side < 0 ? Math.PI / 2 : -Math.PI / 2).translate(x - side * 0.014, 0.112, (a + c) / 2)), m);
    }
  }
  for (const [x, z0, z1] of TRAILS)
    ([G_PINK, G_YELLOW, G_CYAN] as const).forEach((m, k) => {
      const n = Math.round((z1 - z0) / (low ? 0.5 : 0.25));
      const at = (i: number) => x + (k - 1) * 0.1 + Math.sin((z0 + ((z1 - z0) * i) / n) * 1.5) * 0.13;
      const w = 0.042;
      const pts = Array.from({ length: n + 1 }, (_, i): Pt => [at(i), z0 + ((z1 - z0) * i) / n]);
      flat(b, [...pts.map(([px, pz]): Pt => [px - w, pz]), ...pts.reverse().map(([px, pz]): Pt => [px + w, pz])], WALK_Y, m);
    });
}

/* ---------- The walls ---------- */

function drawWalls(b: Batch, low: boolean) {
  const [y0, y1] = [S + 0.2, S + WALL_H - 0.16];
  WALL_RUNS.forEach(([z0, z1], k) => {
    painting(b, k ? 'south' : 'north', V(WALL_X + 0.014, y0, z1), V(0, 0, -1), z1 - z0, y1 - y0);
    // A tube of light under the coping and one along the painting's foot
    box(b, WALL_X + 0.02, z0, WALL_X + 0.05, z1, y1 + 0.02, y1 + 0.05, k ? GLOW.cyan : GLOW.pink);
    if (!low) box(b, WALL_X + 0.02, z0, WALL_X + 0.045, z1, y0 - 0.035, y0 - 0.012, k ? GLOW.pink : GLOW.cyan);
  });
  const r0 = rng(19);
  for (const [z, l, drop] of CLIMBERS) {
    const n = low ? 6 : 15;
    for (let i = 0; i < n; i++) {
      const [u, d] = [(r0() - 0.5) * l, r0()];
      // (thick over the coping, thinning as it falls)
      const y = S + WALL_H + 0.05 - d * d * drop * (1 - Math.abs(u / l));
      ball(b, WALL_X + 0.04 + r0() * 0.05, y, z + u, 0.13 - d * 0.045 + r0() * 0.03, i % 3 ? LEAF : LEAF_LIGHT, [0.6, 1, 1], 0);
      if (!low && i % 3 === 0) ball(b, WALL_X + 0.14, y + 0.02, z + u, 0.035, PETAL, [1, 1, 1], 0);
    }
  }
  if (!low)
    CATS.forEach(({ at: [x, z], pose }, i) => {
      const coat = i ? toon('#3a3644') : ORANGE;
      const y = S + WALL_H;
      if (pose === 'loaf') ball(b, x, y + 0.075, z, 0.09, coat, [0.95, 0.85, 1.7]);
      else ball(b, x, y + 0.11, z, 0.085, coat, [0.95, 1.4, 0.95]);
      const [hy, hz] = pose === 'loaf' ? [y + 0.14, z + 0.13] : [y + 0.26, z + 0.02];
      ball(b, x + 0.015, hy, hz, 0.058, coat);
      for (const s of [-1, 1]) b.add(bare(new THREE.ConeGeometry(0.02, 0.045, 4).translate(x + s * 0.028, hy + 0.06, hz)), coat);
    });
  // The terrace's end wall over the corner: his portrait, up into the gable
  const h = HOUSES.find((q) => q.id === 'house-50')!;
  const foot = houseFoot(h);
  const [xa, xb] = [Math.min(...foot.map((p) => p[0])) + 0.3, Math.max(...foot.map((p) => p[0])) - 0.16];
  const z = Math.min(...foot.map((p) => p[1])) - 0.03;
  const [w, y2] = [xb - xa, h.base + 0.3];
  const mid = (Math.min(...foot.map((p) => p[0])) + Math.max(...foot.map((p) => p[0]))) / 2;
  const top = (x: number) => h.base + TERRACE.eaves + TERRACE.ridge * (1 - Math.abs(x - mid) / (TERRACE.depth / 2)) - 0.22;
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, top(xa) - y2), new THREE.Vector2(xb - mid, top(mid) - y2), new THREE.Vector2(0, top(xb) - y2)]);
  const g = new THREE.ShapeGeometry(shape);
  const H = top(mid) - y2;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w, uv.getY(i) / H);
  b.add(artUv(g, 'gable').rotateY(Math.PI).translate(xb, y2, z), ART_MAT);
  // (two lamps on arms over it)
  for (const x of [xa + 0.8, xb - 0.8]) {
    rod(b, V(x, top(x) + 0.05, z), V(x, top(x) + 0.12, z - 0.3), 0.012, INKED, 4);
    box(b, x - 0.12, z - 0.36, x + 0.12, z - 0.26, top(x) + 0.07, top(x) + 0.13, INKED);
    box(b, x - 0.1, z - 0.345, x + 0.1, z - 0.275, top(x) + 0.055, top(x) + 0.069, GLOW.warm);
  }
  // The shops' end wall down the High Road
  const shop = SHOPS.filter((s) => s.kind === 'row').reduce((p, q) => (q.at[0] < p.at[0] ? q : p));
  const f = shopFoot(shop);
  const [front, back] = [f[0], f[3]];
  const dir = V(back[0] - front[0], 0, back[1] - front[1]).normalize();
  const L = Math.hypot(front[0] - back[0], front[1] - back[1]);
  const out = dir.clone().cross(V(0, 1, 0));
  painting(b, 'shop', V(front[0] + dir.x * 0.3 + out.x * 0.02, shop.base + 0.28, front[1] + dir.z * 0.3 + out.z * 0.02), dir, L - 0.6, HEIGHT.shop + HEIGHT.storey - 0.45);
}

/* ---------- Sparkle Hand Wash ---------- */

function drawWash(b: Batch, low: boolean) {
  const quad = (u0: number, u1: number, v0: number, v1: number): Pt[] => [washAt(u0, v0), washAt(u1, v0), washAt(u1, v1), washAt(u0, v1)];
  /** A box in the wash's frame */
  const put = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, m: THREE.Material) => along(b, washAt(u0, (v0 + v1) / 2), washAt(u1, (v0 + v1) / 2), Math.abs(v1 - v0), y0, y1, m);
  // The forecourt: tarmac to the sidewalks, its far edges wandering into the grass
  const edge = (a: Pt, c: Pt, n: number, wob: number): Pt[] => Array.from({ length: n }, (_, i): Pt => {
    const t = i / n;
    const s = Math.sin(t * Math.PI) * (Math.sin(t * 17) * 0.5 + Math.sin(t * 7 + 1)) * wob;
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    return [a[0] + (c[0] - a[0]) * t - ((c[1] - a[1]) / l) * s, a[1] + (c[1] - a[1]) * t + ((c[0] - a[0]) / l) * s];
  });
  const [nw, ne, se]: Pt[] = [[LAND_E + 0.02, 367.2], washAt(6.7, -10.2), washAt(6.75, 0.42)];
  flat(b, [...edge(nw, ne, 24, 0.22), ...edge(ne, se, 18, 0.16), se, washAt(3, 0.14), washAt(0, 0.04), washAt(-3, 0.0), washAt(-6, -0.06), [LAND_E + 0.02, 377.5]], YARD_Y, TARMAC);
  // Each bay a colour, its number of stripes at the mouth; suds and puddles on them
  BAYS.forEach((u, i) => {
    const m = [G_PINK, G_YELLOW, G_CYAN][i];
    flat(b, quad(u - BAY.w / 2, u + BAY.w / 2, BAY.back, BAY.front), YARD_Y + 0.006, m);
    flat(b, quad(u - BAY.w / 2 + 0.16, u + BAY.w / 2 - 0.16, BAY.back + 0.16, BAY.front - 0.16), YARD_Y + 0.011, G_VIOLET);
    for (let k = 0; k <= i; k++) flat(b, quad(u - 0.2 - i * 0.2 + k * 0.4, u - i * 0.2 + k * 0.4, BAY.front - 0.7, BAY.front - 0.26), YARD_Y + 0.016, G_WHITE);
  });
  splash(b, washAt(BAYS[0] + 0.5, -4.7), 0.5, YARD_Y + 0.021, FOAM, 31);
  splash(b, washAt(BAYS[0] - 0.9, -2.2), 0.36, YARD_Y + 0.021, FOAM, 33);
  splash(b, washAt(BAYS[1] + 0.95, -2.1), 0.42, YARD_Y + 0.021, FOAM_SHADE, 35);
  // Arrows in from the High Road
  for (const u of [-3.95, 3.95]) {
    const p = (du: number, v: number) => washAt(u + du, v);
    flat(b, [p(-0.08, -0.05), p(0.08, -0.05), p(0.08, -0.4), p(0.24, -0.4), p(0, -0.72), p(-0.24, -0.4), p(-0.08, -0.4)], YARD_Y + 0.016, G_WHITE);
  }
  // Between the bays: low painted walls, a bright cap on each; the back building's painted front and its shutters' hood
  for (const d of DIVIDERS) {
    put(d.u - d.t / 2, d.u + d.t / 2, d.v0, d.v1, S, S + d.h, INKED);
    put(d.u - d.t / 2 - 0.02, d.u + d.t / 2 + 0.02, d.v0 - 0.02, d.v1 + 0.02, S + d.h, S + d.h + 0.05, d.u < 0 ? PINK : CYAN);
  }
  const hv = BAY_HOUSE.v + 0.014;
  const a = washAt(-BAY_HOUSE.half + 0.06, hv);
  const c = washAt(BAY_HOUSE.half - 0.06, hv);
  painting(b, 'wash', V(a[0], S + 0.08, a[1]), V(c[0] - a[0], 0, c[1] - a[1]).normalize(), BAY_HOUSE.half * 2 - 0.12, 2.0);
  put(-BAY_HOUSE.half, BAY_HOUSE.half, hv, hv + 0.22, S + 2.12, S + 2.2, YELLOW);
  // The canopy: tubes round its fascia and along under it, a chequer on its front edge
  const [cu, cf, cb, cy] = [WASH.w / 2 - 0.3, -0.3, -WASH.d + 0.5, S + HEIGHT.canopy];
  for (const [y, m] of [[cy + 0.01, GLOW.pink], [cy + 0.335, GLOW.cyan]] as const) {
    put(-cu - 0.03, cu + 0.03, cf + 0.004, cf + 0.03, y, y + 0.03, m);
    for (const u of [-cu, cu]) along(b, washAt(u + Math.sign(u) * 0.017, cb), washAt(u + Math.sign(u) * 0.017, cf), 0.026, y, y + 0.03, m);
  }
  for (const u of low ? [-3.95, 3.95] : [-5.2, -2.7, 0, 2.7, 5.2]) along(b, washAt(u, cb + 0.6), washAt(u, cf - 0.5), 0.06, cy - 0.03, cy - 0.006, GLOW.warm);
  // The posts wound in stripes
  for (const u of [-WASH.w / 2 + 0.6, WASH.w / 2 - 0.6])
    for (const v of [-0.8, -WASH.d + 1]) for (let k = 0; k < 6; k++) put(u - 0.112, u + 0.112, v - 0.112, v + 0.112, S + 0.1 + k * 0.42, S + 0.3 + k * 0.42, PAINTS[k % 3]);
  // The soft strips hung in each bay's mouth
  const r0 = rng(12);
  BAYS.forEach((u, i) => {
    const n = low ? 7 : 14;
    for (let k = 0; k < n; k++) {
      const x = u - BAY.w / 2 + (BAY.w * (k + 0.5)) / n;
      const l = 0.5 + 0.24 * Math.abs(k - (n - 1) / 2) / (n / 2) + r0() * 0.1;
      put(x - (BAY.w / n) * 0.36, x + (BAY.w / n) * 0.36, -0.62, -0.58, cy - l, cy - 0.01, k % 2 ? [G_PINK, G_YELLOW, G_CYAN][i] : G_WHITE);
    }
  });
  // The vacuums: striped drums with a dome, a hose looped on each
  for (const v of VACUUMS) {
    const p = washAt(v.u, v.v);
    for (let k = 0; k < 4; k++) drum(b, p, v.r, v.r, S + 0.02 + k * 0.23, S + 0.25 + k * 0.23, k % 2 ? WHITE : v.u < 0 ? PINK : CYAN);
    ball(b, p[0], S + 0.94, p[1], v.r, METAL, [1, 0.8, 1]);
    b.detail(() => {
      b.add(bare(new THREE.TorusGeometry(0.17, 0.028, 6, 16).translate(p[0], S + 0.62, p[1] + v.r + 0.03)), INKED);
      ball(b, p[0], S + 1.12, p[1], 0.05, GLOW.warm);
    });
  }
  // Foam all over the first car; the second's run-off
  const [car] = WASH_CARS;
  for (let i = 0; i < (low ? 14 : 34); i++) {
    // (over its roof and bonnet, its nose in; down its tail; along its sides)
    const [r, q] = [r0(), r0() - 0.5];
    const [du, dv, y] = i % 3 === 0 ? [q * 0.8, r * 0.95, 0.84] : i % 3 === 1 ? [q * 0.85, 0.97, 0.34 + r * 0.42] : [q < 0 ? -0.44 : 0.44, r * 1.6 - 0.75, 0.42 + Math.abs(q) * 0.3];
    const p = washAt(car.u + du, car.v + dv);
    ball(b, p[0], S + y, p[1], 0.08 + r0() * 0.09, i % 4 ? FOAM : FOAM_SHADE, [1, 0.8, 1], low ? 0 : 1);
  }
  b.detail(() => {
    // Buckets with sponges in, a trolley of bottles, towels over the wall, the hose reels on the back wall
    for (const [u, v, m] of [[-2.55, -3.6, YELLOW], [-5.3, -2.3, PINK], [1.35, -3.2, CYAN], [5.35, -3.4, YELLOW]] as const) {
      const p = washAt(u, v);
      drum(b, p, 0.08, 0.11, S + 0.02, S + 0.22, m);
      drum(b, p, 0.1, 0.1, S + 0.2, S + 0.225, FOAM);
      box(b, p[0] - 0.02, p[1] - 0.04, p[0] + 0.1, p[1] + 0.04, S + 0.21, S + 0.27, ORANGE);
    }
    const t = washAt(-6.05, -4.6);
    for (const y of [0.18, 0.5]) box(b, t[0] - 0.16, t[1] - 0.34, t[0] + 0.16, t[1] + 0.34, S + y, S + y + 0.03, METAL);
    for (const [dx, dz] of [[-0.14, -0.32], [0.14, -0.32], [-0.14, 0.32], [0.14, 0.32]]) box(b, t[0] + dx - 0.012, t[1] + dz - 0.012, t[0] + dx + 0.012, t[1] + dz + 0.012, S + 0.02, S + 0.74, METAL);
    for (let i = 0; i < 10; i++) drum(b, [t[0] + (i % 2 ? 0.07 : -0.07), t[1] - 0.27 + (i >> 1) * 0.135], 0.035, 0.028, S + (i % 3 ? 0.53 : 0.21), S + (i % 3 ? 0.7 : 0.38), PAINTS[i % 6], 8);
    DIVIDERS.forEach((d, i) => [-4.6, -3.4].forEach((v, k) => put(d.u - 0.12, d.u + 0.12, v, v + 0.34, S + d.h + 0.052, S + d.h + 0.066, PAINTS[(i * 2 + k + 1) % 6])));
    for (const u of [-3.4, 3.4]) {
      const p = washAt(u, -6.2);
      b.add(bare(new THREE.TorusGeometry(0.24, 0.05, 6, 18).translate(p[0], S + 1.1, p[1])), u < 0 ? PINK : CYAN);
      drum(b, p, 0.05, 0.05, S + 0.02, S + 1.1, METAL, 6);
    }
  });
  // On the roof: a very big duck in shades, sat in suds
  const [dx, dz] = washAt(DUCK.u, DUCK.v);
  const Y = S + WASH_TOP;
  const face = -Math.PI * 0.78;
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(bare(g).scale(DUCK.s, DUCK.s, DUCK.s).rotateY(face).translate(dx, Y, dz), m);
  const seg = low ? [12, 8] : [22, 14];
  add(new THREE.SphereGeometry(0.72, seg[0], seg[1]).scale(0.95, 0.74, 1.18).translate(0, 0.52, 0), DUCK_YELLOW);
  add(new THREE.ConeGeometry(0.3, 0.55, 10).rotateX(-0.95).translate(0, 0.86, -0.82), DUCK_YELLOW);
  add(new THREE.SphereGeometry(0.46, seg[0], seg[1]).translate(0, 1.3, 0.42), DUCK_YELLOW);
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.36, 12, 8).scale(0.34, 0.62, 1).translate(s * 0.64, 0.6, -0.08), toon('#f2b400'));
  add(new THREE.SphereGeometry(0.2, 12, 8).scale(1.25, 0.42, 1.2).translate(0, 1.2, 0.92), ORANGE);
  // (its shades, wrapped round, a line of light along the top)
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.34, 0.2, 0.08).rotateY(s * 0.32).translate(s * 0.2, 1.42, 0.83), INKED);
    add(new THREE.BoxGeometry(0.3, 0.02, 0.02).rotateY(s * 0.32).translate(s * 0.205, 1.5, 0.878), GLOW.cyan);
    add(new THREE.BoxGeometry(0.03, 0.05, 0.62).rotateY(s * -0.12).translate(s * 0.43, 1.44, 0.5), INKED);
  }
  for (let i = 0; i < (low ? 8 : 20); i++) {
    const [q, r] = [r0() * Math.PI * 2, 0.75 + r0() * 0.35];
    ball(b, dx + Math.cos(q) * r, Y + 0.08 + r0() * 0.06, dz + Math.sin(q) * r * 1.1, 0.14 + r0() * 0.16, i % 4 ? FOAM : FOAM_SHADE, [1, 0.8, 1], low ? 0 : 1);
  }
}

/* ---------- The painted yard ---------- */

function drawYard(b: Batch, low: boolean) {
  // Its ground: a border of slabs, the colour in it, big shapes across it, a ring in the middle
  flat(b, yardRing(1.035), YARD_Y, SLABS);
  flat(b, yardRing(0.985), YARD_Y + 0.005, COURT);
  const [cx, cz] = YARD_AT;
  const wave = (z: number, h: number, ph: number, m: THREE.Material, y: number) => {
    const n = 26;
    const at = (i: number, k: number): Pt => {
      const x = cx - 4.4 + (8.8 * i) / n;
      const fat = Math.sin((i / n) * Math.PI);
      return [x, z + Math.sin(i * 0.42 + ph) * 0.5 + k * h * fat];
    };
    flat(b, [...Array.from({ length: n + 1 }, (_, i) => at(i, -1)), ...Array.from({ length: n - 1 }, (_, i) => at(n - 1 - i, 1))], y, m);
  };
  wave(cz - 2.0, 0.62, 0, G_PINK, YARD_Y + 0.01);
  wave(cz + 0.2, 0.5, 1.4, G_CYAN, YARD_Y + 0.013);
  wave(cz + 2.3, 0.6, 2.9, G_YELLOW, YARD_Y + 0.016);
  b.add(bare(new THREE.RingGeometry(1.35, 1.55, 40).rotateX(-Math.PI / 2).translate(cx, YARD_Y + 0.021, cz)), G_WHITE);
  b.add(bare(new THREE.CircleGeometry(0.5, 28).rotateX(-Math.PI / 2).translate(cx, YARD_Y + 0.021, cz)), G_WHITE);
  splash(b, [cx - 3.2, cz - 0.6], 0.5, YARD_Y + 0.024, G_ORANGE, 51);
  splash(b, [cx + 2.6, cz + 1.1], 0.6, YARD_Y + 0.024, G_GREEN, 53);
  splash(b, [cx + 1.2, cz - 3.3], 0.42, YARD_Y + 0.024, G_VIOLET, 55);
  // The free wall, painted both sides: a leaf's half of the picture each
  FREE_WALL.pts.slice(1).forEach((q, i) => {
    const p = FREE_WALL.pts[i];
    along(b, p, q, FREE_WALL.t, S, S + FREE_WALL.h, CONCRETE);
    along(b, p, q, FREE_WALL.t + 0.08, S + FREE_WALL.h, S + FREE_WALL.h + 0.05, INKED);
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const dir = V((q[0] - p[0]) / l, 0, (q[1] - p[1]) / l);
    const out = dir.clone().cross(V(0, 1, 0)).multiplyScalar(FREE_WALL.t / 2 + 0.012);
    const [u0, u1] = i ? [0.5, 1] : [0, 0.5];
    painting(b, 'free', V(p[0] + out.x, S + 0.06, p[1] + out.z), dir, l, FREE_WALL.h - 0.1, u0, u1);
    painting(b, 'shop', V(q[0] - out.x, S + 0.06, q[1] - out.z), dir.clone().negate(), l, FREE_WALL.h - 0.1, i ? 0 : 0.5, i ? 0.5 : 1);
  });
  for (const s of SEATS) {
    box(b, s.at[0] - s.hx + 0.06, s.at[1] - s.hz + 0.06, s.at[0] + s.hx - 0.06, s.at[1] + s.hz - 0.06, S, S + 0.07, INKED);
    box(b, s.at[0] - s.hx, s.at[1] - s.hz, s.at[0] + s.hx, s.at[1] + s.hz, S + 0.07, S + SEAT_H, toon(s.colour));
  }
  // The quarter pipe: a curve of ply between two painted sides, its deck and rail behind
  {
    const [x0, x1, w, h] = [RAMP.x0, RAMP.x1, RAMP.x1 - RAMP.x0, RAMP.h];
    const n = low ? 6 : 12;
    const top = (t: number) => S + 0.02 + h * (1 - Math.cos((t * Math.PI) / 2.35)) / (1 - Math.cos(Math.PI / 2.35));
    for (let i = 0; i < n; i++) {
      const [ta, tb] = [i / n, (i + 1) / n];
      const [a, c] = [V(x0 + w * ta, top(ta), 0), V(x0 + w * tb, top(tb), 0)];
      const l = a.distanceTo(c);
      const g = new THREE.PlaneGeometry(l + 0.004, RAMP.z1 - RAMP.z0).rotateX(-Math.PI / 2).rotateZ(Math.atan2(c.y - a.y, c.x - a.x)).translate((a.x + c.x) / 2, (a.y + c.y) / 2, (RAMP.z0 + RAMP.z1) / 2);
      b.add(bare(g), i % 4 < 2 ? CYAN : VIOLET);
    }
    const side = new THREE.Shape([new THREE.Vector2(x0, S), new THREE.Vector2(x1 + RAMP.deck, S), new THREE.Vector2(x1 + RAMP.deck, S + h), ...Array.from({ length: n + 1 }, (_, i) => new THREE.Vector2(x0 + w * (1 - i / n), top(1 - i / n) - 0.012))]);
    for (const z of [RAMP.z0, RAMP.z1 - 0.06]) b.add(bare(new THREE.ExtrudeGeometry(side, { depth: 0.06, bevelEnabled: false }).translate(0, 0, z)), PINK);
    box(b, x1, RAMP.z0 + 0.06, x1 + RAMP.deck, RAMP.z1 - 0.06, S, S + h - 0.006, INKED);
    rod(b, V(x1, S + h + 0.02, RAMP.z0), V(x1, S + h + 0.02, RAMP.z1), 0.026, METAL, 8);
    for (const z of [RAMP.z0 + 0.05, (RAMP.z0 + RAMP.z1) / 2, RAMP.z1 - 0.05]) rod(b, V(x1 + RAMP.deck - 0.04, S + h, z), V(x1 + RAMP.deck - 0.04, S + h + 0.6, z), 0.018, INKED);
    rod(b, V(x1 + RAMP.deck - 0.04, S + h + 0.6, RAMP.z0 + 0.05), V(x1 + RAMP.deck - 0.04, S + h + 0.6, RAMP.z1 - 0.05), 0.02, YELLOW);
  }
  drawCart(b, low);
  for (const p of TABLES) {
    drum(b, p, 0.2, 0.2, S + 0.02, S + 0.05, INKED);
    drum(b, p, 0.03, 0.03, S + 0.05, S + 0.78, METAL, 6);
    drum(b, p, 0.27, 0.27, S + 0.78, S + 0.82, PINK, 16);
    b.detail(() => [[-0.1, 0.05], [0.09, -0.08]].forEach(([x, z]) => (drum(b, [p[0] + x, p[1] + z], 0.026, 0.034, S + 0.82, S + 0.91, WHITE, 8), drum(b, [p[0] + x, p[1] + z], 0.036, 0.036, S + 0.905, S + 0.92, ORANGE, 8))));
  }
  // Cans and a crate by whoever's painting; a boombox on a block
  b.detail(() => {
    const [kx, kz] = [-204.5, 356.6];
    box(b, kx - 0.16, kz - 0.12, kx + 0.16, kz + 0.12, YARD_Y + 0.02, S + 0.2, toon('#a3804f'));
    for (let i = 0; i < 8; i++) {
      const p: Pt = i < 5 ? [kx - 0.11 + (i % 3) * 0.11, kz - 0.05 + (i > 2 ? 0.1 : 0)] : [kx - 0.35 - (i - 5) * 0.16, kz - 0.1 + (i % 2) * 0.13];
      const y = i < 5 ? S + 0.14 : S + 0.02;
      drum(b, p, 0.034, 0.034, y, y + 0.15, PAINTS[i % 6], 8);
      drum(b, p, 0.018, 0.024, y + 0.15, y + 0.185, WHITE, 8);
    }
    const [bx, bz, by] = [-204.35, 364.6, S + SEAT_H];
    box(b, bx - 0.22, bz - 0.07, bx + 0.22, bz + 0.07, by, by + 0.22, INKED);
    for (const s of [-1, 1]) b.add(bare(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 14).rotateX(Math.PI / 2).translate(bx + s * 0.13, by + 0.11, bz + 0.075)), s < 0 ? PINK : CYAN);
    rod(b, V(bx - 0.16, by + 0.28, bz), V(bx + 0.16, by + 0.28, bz), 0.012, METAL);
  });
}
function drawCart(b: Batch, low: boolean) {
  const [x, z] = CART.at;
  const [x0, x1, z0, z1] = [x - CART.hx, x + CART.hx, z - CART.hz, z + CART.hz];
  const [y0, y1] = [S + CART.y, S + CART.y + CART.h];
  const [sill, head] = [y0 + 0.52, y1 - 0.16];
  // Its body open on the lane, lit inside; the counter, the hatch's awning in stripes, the name over it
  box(b, x0, z0, x1, z1, y0 - 0.06, y0, INKED);
  box(b, x1 - 0.05, z0, x1, z1, y0, y1, BODY);
  for (const zz of [z0, z1 - 0.05]) box(b, x0, zz, x1 - 0.05, zz + 0.05, y0, y1, BODY);
  box(b, x0, z0 + 0.05, x0 + 0.05, z1 - 0.05, y0, sill, BODY);
  box(b, x0, z0 + 0.05, x0 + 0.05, z1 - 0.05, head, y1, BODY);
  box(b, x0 - 0.06, z0 - 0.06, x1 + 0.06, z1 + 0.06, y1, y1 + 0.07, YELLOW);
  box(b, x1 - 0.07, z0 + 0.06, x1 - 0.055, z1 - 0.06, y0 + 0.1, y1 - 0.05, WARM_IN);
  box(b, x0 - 0.2, z0 + 0.05, x0 + 0.04, z1 - 0.05, sill, sill + 0.045, WHITE);
  box(b, x0 - 0.012, z0, x0, z1, y0 + 0.18, y0 + 0.28, CYAN);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const l = (CART.hz * 2) / n;
    b.add(bare(new THREE.BoxGeometry(0.52, 0.025, l).rotateZ(0.42).translate(x0 - 0.22, head + 0.05, z0 + l * (i + 0.5))), i % 2 ? G_WHITE : G_CYAN);
  }
  // (the sign stands on the roof, read from the lane)
  box(b, x0 + 0.08, z - 0.85, x0 + 0.13, z + 0.85, y1 + 0.07, y1 + 0.44, INKED);
  painting(b, 'coffee', V(x0 + 0.066, y1 + 0.095, z - 0.8), V(0, 0, 1), 1.6, 0.32);
  box(b, x0 + 0.05, z - 0.87, x0 + 0.08, z + 0.87, y1 + 0.44, y1 + 0.465, GLOW.pink);
  painting(b, 'cup', V(x1 + 0.012, y0 + 0.45, z + 0.3), V(0, 0, -1), 0.6, 0.6);
  for (const zz of [z0 + 0.4, z1 - 0.4]) for (const xx of [x0 + 0.02, x1 - 0.02]) b.add(bare(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 14).rotateZ(Math.PI / 2).translate(xx, S + 0.18, zz)), INKED);
  b.detail(() => {
    // The machine, cups in towers, cakes under a dome
    box(b, x0 + 0.02, z - 0.95, x0 + 0.3, z - 0.45, sill + 0.045, sill + 0.36, METAL);
    for (const dz of [-0.82, -0.58]) box(b, x0 - 0.04, z + dz, x0 + 0.02, z + dz + 0.05, sill + 0.2, sill + 0.24, INKED);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) drum(b, [x0 - 0.02, z + 0.5 + i * 0.11], 0.028, 0.036, sill + 0.05 + k * 0.055, sill + 0.1 + k * 0.055, k % 2 ? WHITE : ORANGE, 8);
    for (const dz of [-0.12, 0.04, 0.2]) ball(b, x0 - 0.06, sill + 0.085, z + dz, 0.05, dz < 0 ? PINK : ORANGE, [1, 0.8, 1]);
    // A board on the ground, its cup on both faces
    const [ax, az] = [x0 - 0.62, z1 + 0.15];
    for (const s of [-1, 1]) b.add(bare(new THREE.BoxGeometry(0.03, 0.72, 0.5).rotateZ(s * 0.22).translate(ax + s * 0.08, S + 0.37, az)), INKED);
    const g = artUv(new THREE.PlaneGeometry(0.42, 0.42), 'cup').rotateY(-Math.PI / 2).rotateZ(-0.22).translate(ax - 0.1, S + 0.4, az);
    b.add(g, ART_MAT);
  });
  if (!low) for (let i = 0; i <= 10; i++) ball(b, x0 - 0.45, head - 0.09, z0 + 0.08 + ((CART.hz * 2 - 0.16) * i) / 10, 0.026, BULBS[i % 4], [1, 1, 1], 0);
}

/* ---------- Green things, and the lights ---------- */

function drawPlants(b: Batch, low: boolean) {
  const r0 = rng(61);
  /** A drum of paint reused: its bands, its rim, its earth */
  const tub = ([x, z]: Pt, r: number, h: number, colour: string, band: THREE.Material) => {
    const m = toon(colour);
    drum(b, [x, z], r, r, S, S + h, m, low ? 10 : 16);
    for (const k of [0.32, 0.68]) drum(b, [x, z], r + 0.012, r + 0.012, S + h * k, S + h * k + 0.05, band, low ? 10 : 16);
    drum(b, [x, z], r - 0.03, r - 0.03, S + h, S + h + 0.012, EARTH, 12);
  };
  for (const d of DRUMS) {
    tub(d.at, DRUM.r, DRUM.h, d.colour, WHITE);
    for (let i = 0; i < (low ? 5 : 11); i++) {
      const [a, r] = [r0() * Math.PI * 2, r0() * DRUM.r];
      const [px, pz, py] = [d.at[0] + Math.cos(a) * r, d.at[1] + Math.sin(a) * r, S + DRUM.h + 0.1 + r0() * 0.16];
      ball(b, px, py, pz, 0.12, i % 2 ? LEAF : LEAF_LIGHT, [1, 1.1, 1], 0);
      ball(b, px, py + 0.12, pz, 0.05, [PETAL, YELLOW, WHITE][i % 3], [1, 1, 1], 0);
    }
  }
  for (const t of TREES) {
    tub(t.at, 0.36, 0.6, t.colour, YELLOW);
    const [x, z] = t.at;
    drum(b, t.at, 0.075, 0.05, S + 0.6, S + 0.6 + 1.0 * t.s, BARK, 7);
    const y = S + 0.6 + 1.25 * t.s;
    for (const [dx, dy, dz, r] of [[0, 0.25, 0, 0.56], [0.38, 0, 0.12, 0.4], [-0.34, 0.02, -0.18, 0.42], [0.02, -0.04, 0.38, 0.36], [-0.02, 0.02, -0.4, 0.34]]) ball(b, x + dx * t.s, y + dy * t.s, z + dz * t.s, r * t.s, dy > 0.1 ? LEAF_LIGHT : LEAF);
    if (!low) for (let i = 0; i < 16; i++) {
      const [a, h] = [i * 2.4, (i % 8) / 8];
      ball(b, x + Math.cos(a) * 0.62 * t.s * (1 - h * 0.45), y - 0.12 + h * 0.7 * t.s, z + Math.sin(a) * 0.62 * t.s * (1 - h * 0.45), 0.024, BULBS[i % 4], [1, 1, 1], 0);
    }
  }
}
function drawLights(b: Batch, low: boolean) {
  for (const p of POLES) {
    drum(b, p, 0.09, 0.07, S, S + 0.14, INKED, 8);
    for (let k = 0; k < 5; k++) drum(b, p, 0.036, 0.036, S + 0.14 + k * 0.56, S + 0.14 + (k + 1) * 0.56, k % 2 ? WHITE : PAINTS[k], 6);
    b.add(bare(new THREE.TorusGeometry(0.15, 0.02, 5, 18).translate(p[0], S + POLE_H + 0.14, p[1])), GLOW.pink);
  }
  // (the wires; the bulbs on them are `drawBulbs()`'s)
  for (const s of STRINGS) {
    const n = low ? 5 : 9;
    for (let i = 0; i < n; i++) rod(b, V(...onString(s, i / n)), V(...onString(s, (i + 1) / n)), 0.009, INKED, 3);
  }
}

/* ---------- Bubbles off the wash ---------- */

function bubbles(scene: THREE.Scene, tick: ((f: Tick) => void) | undefined, low: boolean) {
  const n = low ? 14 : 34;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mesh = moving(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#d8f3ff', transparent: true, opacity: 0.5, depthWrite: false }), n));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name = 'gates-bubbles';
  const r0 = rng(88);
  const of = Array.from({ length: n }, (_, i) => {
    const [x, z] = i % 3 ? washAt(BAYS[i % 2] + (r0() - 0.5) * 2.4, -5 + r0() * 5) : washAt(DUCK.u + (r0() - 0.5) * 2, DUCK.v + (r0() - 0.5) * 2);
    return { x, z, y: i % 3 ? S + 0.7 : S + WASH_TOP + 0.3, r: 0.03 + r0() * 0.07, rise: i % 3 ? 1.5 : 2.4, t: r0() * 9, life: 5 + r0() * 5, a: r0() * 6 };
  });
  const m = new THREE.Matrix4();
  const place = (t: number) => {
    of.forEach((o, i) => {
      const k = ((t + o.t) % o.life) / o.life;
      // (grown as it leaves the suds, gone at the top)
      const s = o.r * Math.min(1, k * 6) * (k > 0.96 ? 0.001 : 1);
      mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(o.x + Math.sin(o.a + k * 5) * 0.28 + k * 0.3, o.y + k * o.rise, o.z + Math.cos(o.a * 2 + k * 4) * 0.22 + k * 0.5));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place(3);
  mesh.computeBoundingSphere();
  mesh.boundingSphere!.radius += 2;
  scene.add(fx(mesh));
  // (only drawn, and only moved, near the wash)
  let seen = false;
  mesh.onBeforeRender = () => void (seen = true);
  if (!still)
    tick?.(({ t }) => {
      if (!seen) return;
      seen = false;
      place(t);
    });
}

/** The bulbs and the pools of light: never inked, casting nothing (the wires and poles are `drawLights()`'s) */
function drawBulbs(b: Batch, low: boolean) {
  for (const s of STRINGS) {
    const n = Math.max(3, Math.round(Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) / (low ? 0.95 : 0.48)));
    for (let i = 1; i < n; i++) {
      const [x, y, z] = onString(s, i / n);
      ball(b, x, y - 0.06, z, 0.045, BULBS[i % 4], [1, 1.25, 1], low ? 0 : 1);
    }
  }
  const pool = ([x, z]: Pt, r: number, y: number, m: THREE.Material) => b.add(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2).translate(x, y, z), m);
  BAYS.forEach((u, i) => pool(washAt(u, -3.2), 2.9, YARD_Y + 0.05, [POOL.pink, POOL.warm, POOL.cyan][i]));
  pool(ROAD_D.at, 3.1, ROAD_Y + 0.05, POOL.warm);
  pool([YARD_AT[0], YARD_AT[1]], 5.2, YARD_Y + 0.05, POOL.warm);
  pool([CART.at[0] - 1.1, CART.at[1]], 1.7, YARD_Y + 0.055, POOL.pink);
  pool([-210, 383.2], 1.7, YARD_Y + 0.05, POOL.warm);
}

/** Everything of it, a site a part (districts.ts) */
export function register({ low, scene, tick }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  if (scene) {
    addSolids(GATE_SOLIDS);
    addPeople(
      GATE_IDLE.filter((_, i) => !low || i % 3 === 0),
      GATE_MOVERS.filter((p) => !(low && p.trim)),
    );
    parkedCars(scene, S + 0.02, WASH_CARS.map((c) => {
      const [x, z] = washAt(c.u, c.v);
      return [c.id, x, z, WASH_YAW - Math.PI / 2 + Math.PI + c.turn, c.paint];
    }));
    bubbles(scene, tick, low);
  }
  const part = (id: string, rect: [number, number, number, number], draws: ((b: Batch, low: boolean) => void)[], flatOnes: ((b: Batch, low: boolean) => void)[] = []) =>
    site(`gates ${id}`, rect, (into) => {
      const tall = new Batch();
      for (const d of draws) d(tall, low);
      tall.build(into, { cast: true, receive: true });
      if (!flatOnes.length) return;
      const paint = new Batch();
      for (const d of flatOnes) d(paint, low);
      paint.build(into, { cast: false, receive: true });
    });
  part('street', [KERB_W - 1.6, 356, KERB_E + 8.5, 395], [drawWalls, drawLights], [drawRoad, drawKerbs]);
  // (on its own: the lights' layer, which is never inked)
  site('gates bulbs', [KERB_W - 1.8, 352, -198.6, 386], (into) => {
    const glow = new Batch();
    drawBulbs(glow, low);
    buildFx(glow, into);
  });
  part('wash', [LAND_E - 0.2, 366, -198.6, 378.6], [drawWash]);
  part('yard', [LAND_E - 0.2, 354, -200, 384.2], [drawYard, drawPlants]);
}

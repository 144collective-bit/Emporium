/*
 * Larkhill's green and its river drawn (docs/campus-plan.md Phase 5; the numbers are larkgreen.ts's), in Larkhill's
 * chunk (larkhill3d.ts `register()`), as sites: the sports ground (a clay track round a mown pitch, the white timber
 * pavilion and its veranda), the botanic garden in the wood (its hedge, lawn, gravel paths, pond and beds, the
 * glasshouse under its barrel roofs, the paths to it), the river walk's benches, low lanterns and trees, the boathouse
 * with its slipway, pontoon and racks of shells, and the street trees along the four roads.
 *
 * One small sign atlas of fixed made-up copy. Walls, roofs, the track and the trees at every distance; lines, goals,
 * flowers, benches, lanterns, shells and rails near only, and phones leave out the finest.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, canvasTex, lit, neon, siteMat, toon } from './kit';
import { site } from './tilework';
import { BANK, COVER, PLANT, SOIL, STONE } from './palette';
import { WATER_Y } from './river';
import type { Rect } from './larkhill';
import { box, cyl, flat, gable, pane, pitched, windows } from './larkquads3d';
import { tree } from './larkgeneral3d';
import {
  BOATHOUSE,
  BOTANIC,
  BOTANIC_HEDGES,
  BOTANIC_LAND,
  GATE_PATH,
  GLASSHOUSE,
  PAVILION,
  PITCH,
  PONTOON,
  RACKS,
  S,
  SLIPWAY,
  STREET_TREES,
  TRACK,
  VERANDA_POSTS,
  WALK,
  WALK_BENCHES,
  WALK_LANTERNS,
  WALK_TREES,
  WOOD_PATH,
} from './larkgreen';

type Pt = [number, number];

/* ---------- Paint ---------- */

const CLAY = toon('#c2583f');
const LINE = toon('#f2f2ee');
const MOWN = [toon(COVER.lawn), toon(COVER.pad)];
const TIMBER = toon('#f1ece0');
const TRIM = toon('#ffffff');
const ROOF_GREEN = toon('#3f6f5c');
const ROOF_RED = toon('#8f4638');
const BOARDS_BLUE = toon('#35506e');
const DOOR_BLUE = toon('#22364f');
const DECK = toon('#a07a54');
const WOOD = toon('#8a5a3a');
const IRON = toon('#2b2a33');
const PLINTH = toon(STONE.cap);
const GRAVEL = toon(STONE.gravel);
const PAVING = toon(STONE.paving);
const CONCRETE = toon(BANK.quay);
const LAWN = toon(COVER.garden);
const HEDGE = toon(PLANT.hedge);
const HEDGE_TOP = toon(PLANT.hedgeTop);
const SHRUB = toon(PLANT.shrub);
const BED_SOIL = toon(SOIL.bed);
const POND = toon('#2f86a8');
const PAD = toon(PLANT.crop);
const PANES = toon('#a9dcd2');
const PALM = toon(PLANT.clipped);
const FLOWERS = [toon('#e58aa6'), toon('#f2c53d'), toon('#f4f1ea'), toon(PLANT.wisteria), toon('#e0603f')];
const SHELLS = [toon('#f4f1ea'), toon('#f2c53d'), toon('#c8322b'), toon('#3f7fc4')];
/** The windows: dark by day, warm at night */
const GLASS = siteMat('lark-green-glass', lit(toon('#2a3550', { emissive: '#ffd9a0' }), 0, 0.85));
const LANTERN = neon('#fff1b8', 0.4, 1.3);

/* ---------- The sign atlas: boards of 512 x 64 ---------- */

const BOARDS = [PAVILION.name, BOTANIC.name, BOATHOUSE.name, 'RIVER WALK'];
const [AW, AH] = [512, 256];
const ATLAS_TEX = canvasTex(AW, AH, (c) => {
  BOARDS.forEach((text, i) => {
    const y = i * 64;
    c.fillStyle = '#254a3a';
    c.fillRect(0, y, 512, 64);
    c.strokeStyle = '#e8dfc4';
    c.lineWidth = 3;
    c.strokeRect(5, y + 5, 502, 54);
    c.fillStyle = '#f3ecd6';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let size = 40;
    c.font = `800 ${size}px ${FONT_DISPLAY}`;
    const w = c.measureText(text).width;
    if (w > 460) {
      size = Math.floor((size * 460) / w);
      c.font = `800 ${size}px ${FONT_DISPLAY}`;
    }
    c.fillText(text, 256, y + 34);
  });
});
const PAINTED = siteMat('lark-green-paint', toon('#ffffff', { map: ATLAS_TEX }));
/** Board i on a plane facing n, w wide */
function board(b: Batch, i: number, x: number, y: number, z: number, n: Pt, w: number) {
  const g = new THREE.PlaneGeometry(w, w / 8);
  const [v0, v1] = [1 - ((i + 1) * 64) / AH, 1 - (i * 64) / AH];
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, v1, 1, v1, 0, v0, 1, v0], 2));
  b.add(g.rotateY(Math.atan2(n[0], n[1])).translate(x + n[0] * 0.02, y, z + n[1] * 0.02), PAINTED);
}

/* ---------- Helpers ---------- */

/** A bench: a slatted seat and back on two iron ends, standing at y, facing ry (0: south) */
function bench(b: Batch, x: number, y: number, z: number, ry: number) {
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g.rotateY(ry).translate(x, y, z), m);
  add(new THREE.BoxGeometry(1.5, 0.06, 0.42).translate(0, 0.44, 0), WOOD);
  add(new THREE.BoxGeometry(1.5, 0.36, 0.05).translate(0, 0.72, -0.2), WOOD);
  for (const s of [-0.62, 0.62]) add(new THREE.BoxGeometry(0.06, 0.44, 0.4).translate(s, 0.22, 0), IRON);
}
/** A track's outline round (0, 0): two straights of half-length `half`, a half circle of r at each end */
function oval(half: number, r: number, into: THREE.Shape | THREE.Path) {
  into.moveTo(-half, -r);
  into.lineTo(half, -r);
  into.absarc(half, 0, r, -Math.PI / 2, Math.PI / 2, false);
  into.lineTo(-half, r);
  into.absarc(-half, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  return into;
}
/** The band between two ovals, flat at y round the track's middle */
function band(b: Batch, r0: number, r1: number, y: number, m: THREE.Material) {
  const s = oval(TRACK.half, r1, new THREE.Shape()) as THREE.Shape;
  s.holes.push(oval(TRACK.half, r0, new THREE.Path()) as THREE.Path);
  // (a shape is drawn in x, y: laid down, its y is the world's z)
  b.add(new THREE.ShapeGeometry(s, 10).rotateX(-Math.PI / 2).translate(TRACK.x, y, TRACK.z), m);
}
/** A barrel roof over a rect from y: half a cylinder along `axis`, squashed to `rise` */
function barrel(b: Batch, r: Rect, y: number, rise: number, axis: 'x' | 'z', m: THREE.Material, grow = 0) {
  const [x0, z0, x1, z1] = r;
  const [span, len] = axis === 'x' ? [z1 - z0, x1 - x0] : [x1 - x0, z1 - z0];
  const rad = span / 2 + grow;
  // (half a cylinder, the half on +x: turned about z it lies along x, that half up; its ends closed)
  const g = new THREE.CylinderGeometry(rad, rad, len, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
  g.scale(1, (rise + grow) / rad, 1);
  if (axis === 'z') g.rotateY(Math.PI / 2);
  b.add(g.translate((x0 + x1) / 2, y, (z0 + z1) / 2), m);
}

/** A low lantern standing on y: an iron post, a lit head, a cap (the river walk's; the quads' and the garden's, larklife3d.ts) */
export function lantern(b: Batch, x: number, y: number, z: number) {
  cyl(b, 0.05, 1.05, x, y, z, IRON, 6, 0.07);
  box(b, x - 0.1, y + 1.05, z - 0.1, x + 0.1, y + 1.27, z + 0.1, LANTERN);
  box(b, x - 0.14, y + 1.27, z - 0.14, x + 0.14, y + 1.32, z + 0.14, IRON);
}

/* ---------- The sports ground ---------- */

function drawSports(b: Batch, low: boolean) {
  const T = TRACK;
  band(b, T.r0, T.r1, S + 0.03, CLAY);
  // The pitch: mown in stripes
  const [px0, pz0, px1, pz1] = PITCH;
  const stripes = 8;
  for (let k = 0; k < stripes; k++) flat(b, [px0 + ((px1 - px0) * k) / stripes, pz0, px0 + ((px1 - px0) * (k + 1)) / stripes, pz1], S + 0.02, MOWN[k % 2]);
  // The pavilion: white boards under a green roof, its gables, the veranda on its posts
  const P = PAVILION;
  const [x0, z0, x1, z1] = P.rect;
  box(b, x0, S, z0, x1, S + P.h, z1, TIMBER);
  pitched(b, P.rect, S + P.h, P.rise, 'z', ROOF_GREEN, 0.3, 0.25);
  gable(b, P.rect, S + P.h, P.rise, 'z', 0, TIMBER);
  gable(b, P.rect, S + P.h, P.rise, 'z', 1, TIMBER);
  const vx = x0 - P.veranda;
  box(b, vx, S, z0, x0, S + 0.12, z1, DECK);
  box(b, vx - 0.15, S + 2.55, z0 - 0.15, x0, S + 2.67, z1 + 0.15, ROOF_GREEN);
  for (const [x, z] of VERANDA_POSTS) box(b, x - 0.06, S + 0.12, z - 0.06, x + 0.06, S + 2.55, z + 0.06, TRIM);
  // Its door and windows onto the pitch, windows behind
  const mz = (z0 + z1) / 2;
  pane(b, x0, S + 1.12, mz, [-1, 0], 1.3, 2.0, DOOR_BLUE);
  for (const dz of [-3.4, -1.9, 1.9, 3.4]) pane(b, x0, S + 1.5, mz + dz, [-1, 0], 0.9, 1.1, GLASS);
  windows(b, z0, z1, x1, [1, 0], S + 1.6, 0.9, 1.1, 2.2, GLASS);
  b.detail(() => {
    // The track's lanes, the pitch's lines and its goals
    for (const r of [T.r0 + 0.03, T.r0 + (T.r1 - T.r0) / 3, T.r0 + ((T.r1 - T.r0) * 2) / 3, T.r1 - 0.09]) band(b, r, r + 0.06, S + 0.036, LINE);
    const w = 0.07;
    for (const z of [pz0, pz1 - w]) flat(b, [px0, z, px1, z + w], S + 0.027, LINE);
    for (const x of [px0, (px0 + px1) / 2 - w / 2, px1 - w]) flat(b, [x, pz0, x + w, pz1], S + 0.027, LINE);
    b.add(new THREE.RingGeometry(1.45, 1.52, 24).rotateX(-Math.PI / 2).translate((px0 + px1) / 2, S + 0.027, T.z), LINE);
    for (const [gx, d] of [
      [px0, -1],
      [px1, 1],
    ]) {
      for (const dz of [-1.5, 1.5]) box(b, gx - 0.06, S, T.z + dz - 0.06, gx + 0.06, S + 1.3, T.z + dz + 0.06, TRIM);
      box(b, gx - 0.06, S + 1.3, T.z - 1.56, gx + 0.06, S + 1.42, T.z + 1.56, TRIM);
      if (!low) for (const dz of [-1.5, 1.5]) box(b, gx, S, T.z + dz - 0.03, gx + d * 0.7, S + 0.06, T.z + dz + 0.03, TRIM);
    }
    // The veranda's rail, a bench on it, the name over the door
    for (let k = 0; k < VERANDA_POSTS.length - 1; k++) {
      const [a, c] = [VERANDA_POSTS[k][1], VERANDA_POSTS[k + 1][1]];
      if (k === 1) continue;
      box(b, vx + 0.07, S + 0.85, a, vx + 0.13, S + 0.92, c, TRIM);
    }
    board(b, 0, x0 - 0.03, S + 2.9, mz, [-1, 0], 3.2);
    bench(b, x0 - 0.5, S + 0.12, mz + 3.6, -Math.PI / 2);
    bench(b, x0 - 0.5, S + 0.12, mz - 3.6, -Math.PI / 2);
  });
}

/* ---------- The botanic garden ---------- */

/** The open ground's top there, and the garden's layers over it (nothing flush) */
const G0 = 0.04;

function drawBotanic(b: Batch, low: boolean) {
  const B = BOTANIC;
  flat(b, BOTANIC_LAND, G0 + 0.006, LAWN);
  for (const [x0, z0, x1, z1] of BOTANIC_HEDGES) {
    box(b, x0, G0, z0, x1, B.hedge.h - 0.04, z1, HEDGE);
    box(b, x0 + 0.02, B.hedge.h - 0.04, z0 + 0.02, x1 - 0.02, B.hedge.h, z1 - 0.02, HEDGE_TOP);
  }
  B.paths.forEach((r, k) => flat(b, r, G0 + 0.014 + k * 0.004, GRAVEL));
  // The pond: a stone rim, its water, gravel round it
  const { x: px, z: pz, r } = B.pond;
  b.add(new THREE.CircleGeometry(r + 1.3, 24).rotateX(-Math.PI / 2).translate(px, G0 + 0.032, pz), GRAVEL);
  cyl(b, r, 0.35, px, G0, pz, PLINTH, 20);
  cyl(b, r - 0.22, 0.03, px, G0 + 0.33, pz, POND, 20);
  // The beds: a stone edge, soil, clipped shrubs
  B.beds.forEach(([x0, z0, x1, z1], k) => {
    box(b, x0, G0, z0, x1, 0.3, z1, PLINTH);
    box(b, x0 + 0.15, 0.3, z0 + 0.15, x1 - 0.15, 0.34, z1 - 0.15, BED_SOIL);
    for (let x = x0 + 1; x < x1 - 0.6; x += 2.2) b.add(new THREE.IcosahedronGeometry(0.42, 0).translate(x, 0.6, (z0 + z1) / 2 + (k % 2 ? 0.4 : -0.4)), SHRUB);
  });
  // The glasshouse: a stone plinth, glass walls and a barrel roof, white ribs; the taller bay across its middle
  const H = GLASSHOUSE;
  const [x0, z0, x1, z1] = H.rect;
  const [bx0, bz0, bx1, bz1] = H.bay;
  box(b, x0 - 0.1, G0, z0 - 0.1, x1 + 0.1, 0.55, z1 + 0.1, PLINTH);
  box(b, x0, 0.55, z0, x1, H.h, z1, PANES);
  barrel(b, H.rect, H.h, H.rise, 'x', PANES);
  box(b, bx0 - 0.1, G0, bz0 - 0.1, bx1 + 0.1, 0.55, bz1 + 0.1, PLINTH);
  box(b, bx0, 0.55, bz0, bx1, H.bayH, bz1, PANES);
  barrel(b, H.bay, H.bayH, H.bayRise, 'z', PANES);
  // (its frame: the eaves, the corners, the ribs over the roofs)
  for (const z of [z0, z1]) box(b, x0 - 0.05, H.h - 0.08, z - 0.05, x1 + 0.05, H.h + 0.08, z + 0.05, TRIM);
  for (const x of [bx0, bx1]) box(b, x - 0.05, H.bayH - 0.08, bz0 - 0.05, x + 0.05, H.bayH + 0.08, bz1 + 0.05, TRIM);
  for (let x = x0; x <= x1 + 0.01; x += 2.5) {
    if (x > bx0 - 0.3 && x < bx1 + 0.3) continue;
    barrel(b, [x - 0.06, z0, x + 0.06, z1], H.h, H.rise, 'x', TRIM, 0.04);
    for (const z of [z0, z1]) box(b, x - 0.06, 0.55, z - 0.04, x + 0.06, H.h, z + 0.04, TRIM);
  }
  for (const z of [bz0 + 0.3, (bz0 + bz1) / 2, bz1 - 0.3]) barrel(b, [bx0, z - 0.06, bx1, z + 0.06], H.bayH, H.bayRise, 'z', TRIM, 0.04);
  for (const x of [bx0, bx1]) for (const z of [bz0, bz1]) box(b, x - 0.07, 0.55, z - 0.07, x + 0.07, H.bayH, z + 0.07, TRIM);
  // Its door, south; the palms showing through the glass
  const mx = (bx0 + bx1) / 2;
  pane(b, mx, 1.55, bz1, [0, 1], 1.7, 2.0, DOOR_BLUE, 0.012);
  for (const dx of [-6.5, -3.6, 3.6, 6.5]) pane(b, mx + dx, 1.5, z1, [0, 1], 1.5, 1.5, PALM, 0.012);
  B.trees.forEach(([x, z, s], k) => tree(b, x, z, G0, s, k));
  // The gates' piers, the name by the south one
  const [g0, g1] = B.gate;
  const [w0, w1] = B.west;
  for (const x of [g0 - 0.18, g1 + 0.18]) box(b, x - 0.22, G0, BOTANIC_LAND[3] - 0.6, x + 0.22, 1.35, BOTANIC_LAND[3] + 0.1, PLINTH);
  for (const z of [w0 - 0.18, w1 + 0.18]) box(b, BOTANIC_LAND[0] - 0.1, G0, z - 0.22, BOTANIC_LAND[0] + 0.6, 1.35, z + 0.22, PLINTH);
  b.detail(() => {
    board(b, 1, g1 + 2.2, 1.25, BOTANIC_LAND[3] + 0.02, [0, 1], 3.2);
    for (const x of [g1 + 0.8, g1 + 3.6]) box(b, x - 0.05, G0, BOTANIC_LAND[3] - 0.06, x + 0.05, 1.3, BOTANIC_LAND[3], IRON);
    for (const [x, z, ry] of B.benches) bench(b, x, G0, z, ry);
    if (low) return;
    // Flowers in the beds, lily pads on the pond
    B.beds.forEach(([bx, bz, ex, ez], k) => {
      for (let x = bx + 0.5, i = 0; x < ex - 0.3; x += 0.8, i++) {
        const z = i % 2 ? bz + 0.55 : ez - 0.55;
        b.add(new THREE.IcosahedronGeometry(0.17, 0).translate(x, 0.47, z), FLOWERS[(i + k) % FLOWERS.length]);
      }
    });
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4;
      const d = 0.7 + (k % 3) * 0.75;
      b.add(new THREE.CircleGeometry(0.2 + (k % 2) * 0.08, 8).rotateX(-Math.PI / 2).translate(px + Math.cos(a) * d, G0 + 0.37, pz + Math.sin(a) * d), PAD);
    }
  });
}

/** The two ways to the garden: the gravel through the wood from the hospital's block, the way up from the top road */
function drawPaths(b: Batch) {
  flat(b, WOOD_PATH, G0 + 0.01, GRAVEL);
  flat(b, [GATE_PATH[0] - 0.4, GATE_PATH[1] - 0.2, GATE_PATH[2] + 0.4, GATE_PATH[3]], G0 + 0.01, PAVING);
  b.detail(() => {
    const mz = (WOOD_PATH[1] + WOOD_PATH[3]) / 2;
    for (const x of [WOOD_PATH[0] + 1.6, WOOD_PATH[2] - 1.2]) cyl(b, 0.09, 0.8, x, G0, mz, IRON, 8);
  });
}

/* ---------- The river walk and the boathouse ---------- */

/** The promenade's top (world.ts) */
const WALK_Y = 0.05;

function drawWalk(b: Batch, from: number, to: number) {
  const inside = (x: number) => x >= from && x < to;
  WALK_TREES.forEach(([x, z, s], k) => inside(x) && tree(b, x, z, 0.02, s, k));
  b.detail(() => {
    for (const [x, z] of WALK_BENCHES) if (inside(x)) bench(b, x, WALK_Y, z, 0);
    for (const [x, z] of WALK_LANTERNS) {
      if (!inside(x)) continue;
      lantern(b, x, WALK_Y, z);
    }
  });
}

function drawBoathouse(b: Batch, low: boolean) {
  const H = BOATHOUSE;
  const [x0, z0, x1, z1] = H.rect;
  // Its apron on the bank, from the walk to its doors and round the racks
  flat(b, [x0 - 1.2, WALK.z1, 664.3, z1 + 1], WALK_Y + 0.004, CONCRETE);
  box(b, x0, 0.02, z0, x1, H.h, z1, BOARDS_BLUE);
  pitched(b, H.rect, H.h, H.rise, 'x', ROOF_RED, 0.3, 0.3);
  gable(b, H.rect, H.h, H.rise, 'x', 0, BOARDS_BLUE);
  gable(b, H.rect, H.h, H.rise, 'x', 1, BOARDS_BLUE);
  // Three boat doors to the water (the middle one open), windows to the walk, a door at its west end
  const bay = (x1 - x0) / 3;
  for (let k = 0; k < 3; k++) pane(b, x0 + bay * (k + 0.5), 1.38, z1, [0, 1], bay - 0.7, 2.6, k === 1 ? IRON : TRIM, 0.012);
  windows(b, x0, x1, z0, [0, -1], 1.9, 1.0, 0.9, 2.4, GLASS);
  pane(b, x0, 1.1, (z0 + z1) / 2, [-1, 0], 1.1, 2.0, DOOR_BLUE, 0.012);
  box(b, x0 - 0.06, H.h - 0.1, z0 - 0.06, x1 + 0.06, H.h + 0.06, z1 + 0.06, TRIM);
  // The slipway down the bank and the pontoon at its foot
  const [sx0, sz0, sx1] = SLIPWAY;
  const top = sz0 + 1.0;
  flat(b, [sx0, sz0, sx1, top], WALK_Y + 0.02, CONCRETE);
  const [run, drop] = [3.0, 1.62];
  const len = Math.hypot(run, drop);
  b.add(
    new THREE.PlaneGeometry(sx1 - sx0, len)
      .rotateX(-Math.PI / 2 + Math.atan2(drop, run))
      .translate((sx0 + sx1) / 2, WALK_Y + 0.05 - drop / 2, top + run / 2),
    CONCRETE
  );
  const [px0, pz0, px1, pz1] = PONTOON;
  box(b, px0, WATER_Y - 0.1, pz0, px1, WATER_Y + 0.25, pz1, DECK);
  for (const x of [px0 + 0.3, px1 - 0.3]) cyl(b, 0.11, 1.5, x, WATER_Y - 0.5, pz1 - 0.2, IRON, 8);
  b.detail(() => {
    board(b, 2, (x0 + x1) / 2, H.h - 0.42, z0, [0, -1], 3.4);
    // The racks and their shells, one more by the water
    const shell = (x: number, y: number, z: number, k: number, ry = 0) =>
      b.add(new THREE.IcosahedronGeometry(1, 1).scale(2.05, 0.12, 0.17).rotateY(ry).translate(x, y, z), SHELLS[k % SHELLS.length]);
    RACKS.forEach(([x, z], k) => {
      for (const dx of [-1.6, 1.6]) {
        box(b, x + dx - 0.05, 0.03, z - 0.3, x + dx + 0.05, 1.4, z - 0.2, IRON);
        box(b, x + dx - 0.05, 0.03, z + 0.2, x + dx + 0.05, 1.4, z + 0.3, IRON);
        for (const y of [0.55, 1.15]) box(b, x + dx - 0.04, y, z - 0.3, x + dx + 0.04, y + 0.06, z + 0.3, IRON);
      }
      shell(x, 0.74, z, k);
      shell(x, 1.34, z, k + 2);
    });
    if (low) return;
    shell(px0 + 2.4, WATER_Y + 0.38, pz0 + 0.6, 1);
    for (const x of [px0 + 0.3, px1 - 0.3]) box(b, x - 0.13, WATER_Y + 0.95, pz1 - 0.33, x + 0.13, WATER_Y + 1.02, pz1 - 0.07, LINE);
  });
}

/* ---------- Sites ---------- */

const pad = (r: Rect, m: number): Rect => [r[0] - m, r[1] - m, r[2] + m, r[3] + m];
const each = (id: string, rect: Rect, draw: (b: Batch) => void) =>
  site(id, rect, (into) => {
    const b = new Batch();
    draw(b);
    b.build(into, { cast: true, receive: true });
  });

export function registerGreen(low: boolean) {
  each('larkhill sports ground', [TRACK.x - TRACK.half - TRACK.r1 - 1, TRACK.z - TRACK.r1 - 1, PAVILION.rect[2] + 1, TRACK.z + TRACK.r1 + 1], (b) => drawSports(b, low));
  each('larkhill botanic garden', pad(BOTANIC_LAND, 1), (b) => drawBotanic(b, low));
  each('larkhill garden paths', [WOOD_PATH[0], WOOD_PATH[1] - 1, GATE_PATH[2] + 1, GATE_PATH[3]], drawPaths);
  const mid = (WALK.x0 + WALK.x1) / 2;
  each('larkhill river walk west', [WALK.x0, WALK.z0, mid, WALK.z1 + 5], (b) => drawWalk(b, -Infinity, mid));
  each('larkhill river walk east', [mid, WALK.z0, WALK.x1, WALK.z1 + 5], (b) => drawWalk(b, mid, Infinity));
  each('larkhill boathouse', [BOATHOUSE.rect[0] - 2, WALK.z1, 665, PONTOON[3] + 1], (b) => drawBoathouse(b, low));
  // The street trees, a site a quarter of the quarter
  const [cx, cz] = [584, 30];
  for (const west of [true, false])
    for (const north of [true, false]) {
      const trees = STREET_TREES.filter(([x, z]) => x < cx === west && z < cz === north);
      if (!trees.length) continue;
      const xs = trees.map((t) => t[0]);
      const zs = trees.map((t) => t[1]);
      each(`larkhill street trees ${west ? 'w' : 'e'}${north ? 'n' : 's'}`, [Math.min(...xs) - 1, Math.min(...zs) - 1, Math.max(...xs) + 1, Math.max(...zs) + 1], (b) => trees.forEach(([x, z, s], k) => tree(b, x, z, S, s, k)));
    }
}

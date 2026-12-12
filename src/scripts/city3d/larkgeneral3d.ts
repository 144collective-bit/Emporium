/*
 * Larkhill General drawn (docs/campus-plan.md Phase 2; the numbers are larkgeneral.ts's), in Larkhill's chunk
 * (larkhill3d.ts `register()`), as sites, a piece each: the podium and the ward block with its lift core, plant and
 * helipad; the forecourt with the two canopies, the pharmacy's front and the flower stall; the car park; the garden.
 *
 * A clean modern hospital (the owner's answer 7): white cladding, ribbon windows, a teal line. One small sign atlas of
 * fixed made-up copy (the name and EMERGENCY lit a little at night). Walls, windows, canopies, decks and trees at
 * every distance; fins, frames, posts' feet, benches, the stall's flowers and the pad's lights near only, and phones
 * leave out the finest.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, canvasTex, lit, neon, siteMat, toon } from './kit';
import { site } from './tilework';
import { PLANT as PLANTING, STONE, TREE } from './palette';
import type { Rect } from './larkhill';
import { CANOPY_POSTS, CAR_PARK, CAR_PARK_GATE, CORE, EMERGENCY, ENTRANCE, ENTRANCE_POSTS, FORECOURT, GARDEN, HEDGES, HELIPAD, PHARMACY, PLANT, PODIUM, S, STALL, WARD, WARD_TOP } from './larkgeneral';

type Pt = [number, number];

/* ---------- Paint ---------- */

const WHITE = toon('#eef0f4');
const CLAD = toon('#dfe3ea');
const BAND = toon('#c9ced8');
const TEAL = toon('#1f8f8c');
const TEAL_DARK = toon('#166b69');
const RED = toon('#c8322b');
const GREEN = toon('#1f7a4c');
const GREY = toon('#7c8090');
const DARK = toon('#2a2c36');
const DECK = toon('#5a5c68');
const STEEL = toon('#3b3f4a');
const YELLOW = toon('#f2c53d');
const CREAM = toon('#f3e3c4');
const PINK = toon('#e58aa6');
const WOOD = toon('#8a5a3a');
const SOIL = toon('#5a4636');
const PAVING = toon(STONE.paving);
const PATH = toon(STONE.path);
const EDGE = toon(STONE.cap);
const HEDGE = toon(PLANTING.hedge);
const HEDGE_TOP = toon(PLANTING.hedgeTop);
const TRUNK = toon(TREE.trunk);
const LEAF = [toon(TREE.crowns[0]), toon(TREE.crowns[3])];
/** The windows: dark by day, warm at night */
const GLASS = siteMat('lark-glass', lit(toon('#27405a', { emissive: '#ffe2a8' }), 0, 0.9));
/** The lobby's and the shop's glass: a little lit by day too */
const LOBBY = siteMat('lark-lobby', lit(toon('#3a6a8c', { emissive: '#fff0cc' }), 0.03, 1.1));
const PAD_LIGHT = neon('#59f0a0', 0.6, 2.2);
const WARN = neon('#ff2d3a', 0.8, 2.4);

/* ---------- The sign atlas: fixed made-up copy, cells of 512 x 64, and the pad's H ---------- */

interface Cell {
  text: string;
  bg: string;
  fg: string;
}
const CELLS: Cell[] = [
  { text: 'LARKHILL GENERAL', bg: '#f4f6f8', fg: '#0f6f73' },
  { text: 'EMERGENCY', bg: '#c8322b', fg: '#ffffff' },
  { text: 'PHARMACY', bg: '#1f7a4c', fg: '#ffffff' },
  { text: 'CAR PARK', bg: '#1d4f9c', fg: '#ffffff' },
  { text: 'FLOWERS', bg: '#f3e3c4', fg: '#7a2f4a' },
  { text: 'MAIN ENTRANCE', bg: '#1f8f8c', fg: '#ffffff' },
];
const [AW, AH] = [1024, 512];
/** The pad's mark: a square under the cells */
const H_CELL = { x: 0, y: 256, s: 256 };
const ATLAS_TEX = canvasTex(AW, AH, (c) => {
  c.fillStyle = '#000';
  c.fillRect(0, 0, AW, AH);
  CELLS.forEach((cell, i) => {
    const [x, y] = [(i % 2) * 512, Math.floor(i / 2) * 64];
    c.fillStyle = cell.bg;
    c.fillRect(x, y, 512, 64);
    c.fillStyle = cell.fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let size = 44;
    c.font = `800 ${size}px ${FONT_DISPLAY}`;
    const w = c.measureText(cell.text).width;
    if (w > 460) {
      size = Math.floor((size * 460) / w);
      c.font = `800 ${size}px ${FONT_DISPLAY}`;
    }
    c.fillText(cell.text, x + 256, y + 34);
  });
  // The helipad: a teal deck, a white ring, a white H
  const { x, y, s } = H_CELL;
  c.fillStyle = '#1f8f8c';
  c.fillRect(x, y, s, s);
  c.strokeStyle = '#ffffff';
  c.lineWidth = 12;
  c.beginPath();
  c.arc(x + s / 2, y + s / 2, s / 2 - 22, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#ffffff';
  c.fillRect(x + 84, y + 70, 22, 116);
  c.fillRect(x + 150, y + 70, 22, 116);
  c.fillRect(x + 84, y + 117, 88, 22);
});
const PAINTED = siteMat('lark-paint', toon('#ffffff', { map: ATLAS_TEX }));
const LIT_SIGN = siteMat('lark-lit-sign', lit(new THREE.MeshBasicMaterial({ map: ATLAS_TEX }), 0.95, 1.3));

/* ---------- Helpers ---------- */

const box = (b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: THREE.Material) =>
  b.box(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), m);
const cyl = (b: Batch, r: number, h: number, x: number, y: number, z: number, m: THREE.Material, seg = 12, r0 = r) => b.add(new THREE.CylinderGeometry(r, r0, h, seg, 1).translate(x, y + h / 2, z), m);
/** A flat plane facing n (x, z), its middle at (x, y, z), w x h, laid `off` proud */
function pane(b: Batch, x: number, y: number, z: number, n: Pt, w: number, h: number, m: THREE.Material, off = 0.008) {
  b.add(new THREE.PlaneGeometry(w, h).rotateY(Math.atan2(n[0], n[1])).translate(x + n[0] * off, y, z + n[1] * off), m);
}
/** A sign from the atlas facing n, its middle at (x, y, z) */
function sign(b: Batch, cell: number, x: number, y: number, z: number, n: Pt, w: number, h: number, m: THREE.Material = PAINTED, off = 0.03) {
  const g = new THREE.PlaneGeometry(w, h);
  const [px, py] = [(cell % 2) * 512, Math.floor(cell / 2) * 64];
  const [u0, v0, u1, v1] = [px / AW, 1 - (py + 64) / AH, (px + 512) / AW, 1 - py / AH];
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v1, u1, v1, u0, v0, u1, v0], 2));
  b.add(g.rotateY(Math.atan2(n[0], n[1])).translate(x + n[0] * off, y, z + n[1] * off), m);
}
/** Flat on the ground (or a roof): a rect at y */
const flat = (b: Batch, r: Rect, y: number, m: THREE.Material) => b.add(new THREE.PlaneGeometry(r[2] - r[0], r[3] - r[1]).rotateX(-Math.PI / 2).translate((r[0] + r[2]) / 2, y, (r[1] + r[3]) / 2), m);
/** A band of glass round a rect's four faces, from y0 to y1, `inset` in from each corner */
function ribbon(b: Batch, r: Rect, y0: number, y1: number, m: THREE.Material, inset = 0.6) {
  const [x0, z0, x1, z1] = r;
  const [cx, cz, y, h] = [(x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2, y1 - y0];
  pane(b, cx, y, z1, [0, 1], x1 - x0 - inset * 2, h, m);
  pane(b, cx, y, z0, [0, -1], x1 - x0 - inset * 2, h, m);
  pane(b, x1, y, cz, [1, 0], z1 - z0 - inset * 2, h, m);
  pane(b, x0, y, cz, [-1, 0], z1 - z0 - inset * 2, h, m);
}
/** A flat roof's parapet round a rect, from y up */
function parapet(b: Batch, r: Rect, y: number, h: number, m: THREE.Material, t = 0.2) {
  const [x0, z0, x1, z1] = r;
  box(b, x0, y, z0, x1, y + h, z0 + t, m);
  box(b, x0, y, z1 - t, x1, y + h, z1, m);
  box(b, x0, y, z0 + t, x0 + t, y + h, z1 - t, m);
  box(b, x1 - t, y, z0 + t, x1, y + h, z1 - t, m);
}
/** A small round tree: a trunk and three clumps */
export function tree(b: Batch, x: number, z: number, y: number, s: number, k: number) {
  cyl(b, 0.07 * s, 1.5 * s, x, y, z, TRUNK, 6, 0.1 * s);
  for (const [dx, dy, dz, r, m] of [
    [0, 1.95, 0, 0.8, 0],
    [0.4, 1.6, 0.2, 0.52, 1],
    [-0.35, 1.7, -0.25, 0.5, k % 2],
  ] as const)
    b.add(new THREE.IcosahedronGeometry(r * s, 0).translate(x + dx * s, y + dy * s, z + dz * s), LEAF[m]);
}
/** A bench: a slatted seat and back on two iron ends, facing ry (0: south) */
function bench(b: Batch, x: number, z: number, ry: number) {
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g.rotateY(ry).translate(x, S, z), m);
  add(new THREE.BoxGeometry(1.5, 0.06, 0.42).translate(0, 0.44, 0), WOOD);
  add(new THREE.BoxGeometry(1.5, 0.36, 0.05).translate(0, 0.72, -0.2), WOOD);
  for (const s of [-0.62, 0.62]) add(new THREE.BoxGeometry(0.06, 0.44, 0.4).translate(s, 0.22, 0), STEEL);
}

/* ---------- The podium, the ward block, the roof ---------- */

function drawBlock(b: Batch, low: boolean) {
  const [px0, pz0, px1, pz1] = PODIUM.rect;
  const ptop = S + PODIUM.h;
  // The podium: its cladding, a plinth, a teal fascia under its roof's edge, its upper floor's windows
  box(b, px0, S, pz0, px1, ptop, pz1, CLAD);
  box(b, px0 - 0.04, S, pz0 - 0.04, px1 + 0.04, S + 0.35, pz1 + 0.04, GREY);
  box(b, px0 - 0.06, ptop - 0.3, pz0 - 0.06, px1 + 0.06, ptop, pz1 + 0.06, TEAL);
  parapet(b, [px0, pz0, px1, pz1], ptop, 0.3, WHITE);
  flat(b, [px0 + 0.2, pz0 + 0.2, px1 - 0.2, pz1 - 0.2], ptop + 0.02, BAND);
  ribbon(b, PODIUM.rect, S + 2.95, S + 3.95, GLASS, 0.8);
  // Its ground floor: the lobby's glass between the emergency canopy and the pharmacy, the back's windows
  const lobby: [number, number] = [EMERGENCY.canopy[2] + 0.6, PHARMACY.x0 - 0.5];
  pane(b, (lobby[0] + lobby[1]) / 2, S + 1.55, pz1, [0, 1], lobby[1] - lobby[0], 2.3, LOBBY);
  pane(b, (px0 + px1) / 2, S + 1.6, pz0, [0, -1], px1 - px0 - 3, 1.2, GLASS);
  // The ward block: white, a ribbon of windows a floor, a teal line under its parapet
  const [wx0, wz0, wx1, wz1] = WARD.rect;
  const wtop = S + WARD_TOP;
  box(b, wx0, ptop, wz0, wx1, wtop, wz1, WHITE);
  for (let f = 0; f < WARD.floors; f++) {
    const y = ptop + f * WARD.floor;
    ribbon(b, WARD.rect, y + 0.95, y + 2.2, GLASS, 0.7);
  }
  box(b, wx0 - 0.05, wtop - WARD.parapet - 0.12, wz0 - 0.05, wx1 + 0.05, wtop - WARD.parapet + 0.08, wz1 + 0.05, TEAL);
  flat(b, [wx0 + 0.2, wz0 + 0.2, wx1 - 0.2, wz1 - 0.2], wtop - WARD.parapet + 0.1, BAND);
  // The lift core: teal, a strip of glass up its south face, a red light on top
  const [cx0, cz0, cx1, cz1] = CORE.rect;
  box(b, cx0, ptop, cz0, cx1, S + CORE.h, cz1, TEAL_DARK);
  pane(b, (cx0 + cx1) / 2, (ptop + wtop) / 2, cz1, [0, 1], 0.9, wtop - ptop - 1.6, GLASS);
  box(b, cx0 - 0.08, S + CORE.h - 0.16, cz0 - 0.08, cx1 + 0.08, S + CORE.h, cz1 + 0.08, WHITE);
  // The roof's plant
  const roof = wtop - WARD.parapet + 0.1;
  for (const [x0, z0, x1, z1] of PLANT) box(b, x0, roof, z0, x1, roof + 1.1, z1, GREY);
  // The helipad: a deck on a drum over the roof, its mark flat on top
  const { x: hx, z: hz, r, lift } = HELIPAD;
  const deck = roof + lift;
  cyl(b, r * 0.55, lift - 0.2, hx, roof, hz, GREY, 10);
  cyl(b, r, 0.2, hx, deck - 0.2, hz, TEAL_DARK, 20);
  const g = new THREE.PlaneGeometry(r * 1.9, r * 1.9);
  const [u0, v0, u1, v1] = [H_CELL.x / AW, 1 - (H_CELL.y + H_CELL.s) / AH, (H_CELL.x + H_CELL.s) / AW, 1 - H_CELL.y / AH];
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v1, u1, v1, u0, v0, u1, v0], 2));
  b.add(g.rotateX(-Math.PI / 2).translate(hx, deck + 0.012, hz), PAINTED);
  b.detail(() => {
    // The ward's fins between its bays, south and north; the pad's lights and the core's; the plant's railing
    if (!low)
      for (let x = wx0 + 2.2; x < wx1 - 1; x += 2.2)
        for (const [z, d] of [
          [wz1, 0.1],
          [wz0, -0.1],
        ])
          box(b, x - 0.06, ptop + 0.5, z, x + 0.06, wtop - WARD.parapet - 0.2, z + d, WHITE);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      box(b, hx + Math.cos(a) * (r - 0.15) - 0.05, deck, hz + Math.sin(a) * (r - 0.15) - 0.05, hx + Math.cos(a) * (r - 0.15) + 0.05, deck + 0.08, hz + Math.sin(a) * (r - 0.15) + 0.05, PAD_LIGHT);
    }
    box(b, (cx0 + cx1) / 2 - 0.07, S + CORE.h, (cz0 + cz1) / 2 - 0.07, (cx0 + cx1) / 2 + 0.07, S + CORE.h + 0.16, (cz0 + cz1) / 2 + 0.07, WARN);
  });
}

/* ---------- The forecourt: the canopies, the doors, the pharmacy, the stall ---------- */

function drawForecourt(b: Batch, low: boolean) {
  const z = PODIUM.rect[3];
  flat(b, FORECOURT, S + 0.03, PAVING);
  // The main entrance: its doors, its canopy on two posts, the name over it
  const E = ENTRANCE;
  pane(b, E.x, S + 1.2, z, [0, 1], 3.4, 2.4, LOBBY, 0.02);
  box(b, E.x - E.half, S + E.h - 0.22, z, E.x + E.half, S + E.h, z + E.reach, TEAL);
  for (const [x, pz] of ENTRANCE_POSTS) box(b, x - 0.08, S, pz - 0.08, x + 0.08, S + E.h - 0.22, pz + 0.08, WHITE);
  sign(b, 0, E.x, S + 3.68, z + 0.06, [0, 1], 8.4, 1.0, LIT_SIGN);
  sign(b, 5, E.x, S + E.h - 0.11, z + E.reach, [0, 1], 3.2, 0.2, PAINTED, 0.012);
  // The emergency entrance: its doors, the deep canopy with its red fascia, its name south and west, the bays' paint
  const [ex0, , ex1, ez1] = EMERGENCY.canopy;
  const top = S + EMERGENCY.h;
  pane(b, (ex0 + ex1) / 2, S + 1.3, z, [0, 1], 4.4, 2.6, LOBBY, 0.02);
  box(b, (ex0 + ex1) / 2 - 2.5, S + 2.65, z, (ex0 + ex1) / 2 + 2.5, S + 2.9, z + 0.05, RED);
  box(b, ex0, top - 0.3, z, ex1, top, ez1, WHITE);
  box(b, ex0 - 0.03, top - 0.42, ez1 - 0.02, ex1 + 0.03, top + 0.04, ez1 + 0.03, RED);
  box(b, ex0 - 0.03, top - 0.42, z, ex0 + 0.02, top + 0.04, ez1, RED);
  box(b, ex1 - 0.02, top - 0.42, z, ex1 + 0.03, top + 0.04, ez1, RED);
  for (const [x, pz] of CANOPY_POSTS) box(b, x - 0.11, S, pz - 0.11, x + 0.11, top - 0.3, pz + 0.11, WHITE);
  sign(b, 1, (ex0 + ex1) / 2, top - 0.19, ez1 + 0.03, [0, 1], 3.4, 0.4, LIT_SIGN, 0.012);
  sign(b, 1, ex0 - 0.03, top - 0.19, (z + ez1) / 2, [-1, 0], 3.0, 0.36, LIT_SIGN, 0.012);
  const bay = (ex1 - ex0 - 1) / EMERGENCY.bays;
  for (let k = 0; k <= EMERGENCY.bays; k++) flat(b, [ex0 + 0.5 + k * bay - 0.06, z + 0.5, ex0 + 0.5 + k * bay + 0.06, ez1 - 0.4], S + 0.04, YELLOW);
  // The pharmacy: its window, its awning, its sign
  const [fx0, fx1] = [PHARMACY.x0, PHARMACY.x1];
  pane(b, (fx0 + fx1) / 2, S + 1.45, z, [0, 1], fx1 - fx0 - 0.6, 2.1, LOBBY, 0.02);
  box(b, fx0, S + 2.6, z, fx1, S + 2.72, z + 0.9, GREEN);
  sign(b, 2, (fx0 + fx1) / 2, S + 3.45, z + 0.06, [0, 1], 3.8, 0.5, PAINTED, 0.036);
  // The flower stall: a counter, four posts, a striped awning, its name
  const [sx0, sz0, sx1, sz1] = STALL.rect;
  box(b, sx0, S, sz0, sx1, S + 0.9, sz1 - 0.3, CREAM);
  const strips = 6;
  for (let k = 0; k < strips; k++) box(b, sx0 - 0.15 + (k * (sx1 - sx0 + 0.3)) / strips, S + STALL.h - 0.12, sz0 - 0.1, sx0 - 0.15 + ((k + 1) * (sx1 - sx0 + 0.3)) / strips, S + STALL.h, sz1 + 0.25, k % 2 ? WHITE : PINK);
  sign(b, 4, (sx0 + sx1) / 2, S + 0.5, sz1 - 0.3, [0, 1], 1.9, 0.26, PAINTED, 0.012);
  b.detail(() => {
    for (const x of [sx0 + 0.05, sx1 - 0.05]) for (const pz of [sz0 + 0.05, sz1 - 0.05]) box(b, x - 0.035, S, pz - 0.035, x + 0.035, S + STALL.h - 0.12, pz + 0.035, STEEL);
    // (buckets of flowers on the counter and before it)
    if (!low)
      for (let k = 0; k < 7; k++) {
        const x = sx0 + 0.25 + k * ((sx1 - sx0 - 0.5) / 6);
        const front = k % 2 === 0;
        const [y, pz] = front ? [S, sz1 - 0.1] : [S + 0.9, sz0 + 0.45];
        cyl(b, 0.11, 0.24, x, y, pz, STEEL, 8, 0.09);
        b.add(new THREE.IcosahedronGeometry(0.17, 0).translate(x, y + 0.36, pz), [PINK, YELLOW, RED, WHITE][k % 4]);
      }
    // (the doors' frames, and a bollard light each side of the main doors' path)
    for (const s of [-1, 0, 1]) box(b, E.x + s * 1.7 - 0.04, S, z + 0.02, E.x + s * 1.7 + 0.04, S + 2.4, z + 0.07, WHITE);
    for (const s of [-1, 0, 1]) box(b, (ex0 + ex1) / 2 + s * 2.2 - 0.04, S, z + 0.02, (ex0 + ex1) / 2 + s * 2.2 + 0.04, S + 2.6, z + 0.07, WHITE);
  });
}

/* ---------- The car park ---------- */

function drawCarPark(b: Batch, low: boolean) {
  const C = CAR_PARK;
  const [x0, z0, x1, z1] = C.rect;
  const [g0, g1] = CAR_PARK_GATE;
  const top = S + C.deck * C.decks;
  // The dark of its open decks, each deck's white band and parapet round it, the roof deck
  box(b, x0 + 0.15, S, z0 + 0.15, x1 - 0.15, top, z1 - 0.15, DARK);
  for (let k = 1; k <= C.decks; k++) {
    const y = S + k * C.deck;
    parapet(b, C.rect, y - 0.25, 0.25 + C.parapet, WHITE, 0.16);
  }
  flat(b, [x0 + 0.16, z0 + 0.16, x1 - 0.16, z1 - 0.16], top + 0.02, DECK);
  // Its plinth, open at the way in; the height bar over it
  box(b, x0, S, z0, g0, S + 0.7, z1, BAND);
  box(b, g1, S, z0, x1, S + 0.7, z1, BAND);
  box(b, g0, S + 2.0, z1 - 0.02, g1, S + 2.14, z1 + 0.06, YELLOW);
  // The stair tower: white, glass up its south face, its name south and east
  const [tx0, tz0, tx1, tz1] = C.stair;
  box(b, tx0, S, tz0, tx1 + 0.05, S + C.stairH, tz1 + 0.05, WHITE);
  pane(b, (tx0 + tx1) / 2, S + C.stairH / 2 - 0.4, tz1 + 0.05, [0, 1], 0.9, C.stairH - 2.6, GLASS);
  sign(b, 3, (tx0 + tx1) / 2, S + C.stairH - 0.6, tz1 + 0.05, [0, 1], 2.5, 0.42, PAINTED, 0.012);
  sign(b, 3, tx1 + 0.05, S + C.stairH - 0.6, (tz0 + tz1) / 2, [1, 0], 2.5, 0.42, PAINTED, 0.012);
  b.detail(() => {
    // The columns on its south, west and east faces between the bands; the barrier at the way in
    for (let k = 0; k < C.decks; k++) {
      const [y0, y1] = [S + k * C.deck + (k ? C.parapet : 0.7), S + (k + 1) * C.deck - 0.25];
      for (let x = x0 + 3; x < tx0 - 0.5; x += 3) box(b, x - 0.12, y0, z1 - 0.16, x + 0.12, y1, z1 - 0.01, WHITE);
      if (!low)
        for (let pz = z0 + 3; pz < z1 - 1; pz += 3)
          for (const [x, d] of [
            [x0, 0.15],
            [x1, -0.15],
          ])
            if (!(x === x1 && pz > tz0)) box(b, x + (d > 0 ? 0.01 : -0.01), y0, pz - 0.12, x + d, y1, pz + 0.12, WHITE);
    }
    box(b, g0 + 0.2, S, z1 + 0.1, g0 + 0.4, S + 0.95, z1 + 0.3, YELLOW);
    box(b, g0 + 0.3, S + 0.85, z1 + 0.17, g1 - 0.3, S + 0.93, z1 + 0.23, WHITE);
  });
}

/* ---------- The garden ---------- */

function drawGarden(b: Batch, low: boolean) {
  const G = GARDEN;
  const [x0, z0, x1, z1] = G.rect;
  const { x: bx, z: bz, r } = G.bed;
  // The hedge, its top a shade lighter
  for (const [hx0, hz0, hx1, hz1] of HEDGES) {
    box(b, hx0, S, hz0, hx1, S + G.hedge.h - 0.04, hz1, HEDGE);
    box(b, hx0 + 0.02, S + G.hedge.h - 0.04, hz0 + 0.02, hx1 - 0.02, S + G.hedge.h, hz1 - 0.02, HEDGE_TOP);
  }
  // The paths: in from the south gap and the east one to the round bed, on round it and to the back
  const w = 0.6;
  flat(b, [bx - w, z0 + 1.2, bx + w, z1], S + 0.03, PATH);
  flat(b, [x0 + 1.2, bz - w, x1, bz + w], S + 0.034, PATH);
  b.add(new THREE.CircleGeometry(r + 1.1, 20).rotateX(-Math.PI / 2).translate(bx, S + 0.038, bz), PATH);
  // The round bed: a stone rim, soil, planting, its tree
  cyl(b, r, 0.42, bx, S, bz, EDGE, 16);
  cyl(b, r - 0.16, 0.04, bx, S + 0.4, bz, SOIL, 16);
  G.trees.forEach(([x, z, s], k) => tree(b, x, z, x === bx && z === bz ? S + 0.42 : S, s, k));
  b.detail(() => {
    for (const [x, z, ry] of G.benches) bench(b, x, z, ry);
    if (!low)
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        b.add(new THREE.IcosahedronGeometry(0.2, 0).translate(bx + Math.cos(a) * (r - 0.55), S + 0.54, bz + Math.sin(a) * (r - 0.55)), [PINK, YELLOW, WHITE][k % 3]);
      }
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

export function registerGeneral(low: boolean) {
  each('larkhill general block', pad(PODIUM.rect, 0.5), (b) => drawBlock(b, low));
  each('larkhill general forecourt', pad(FORECOURT, 0.5), (b) => drawForecourt(b, low));
  each('larkhill general car park', pad(CAR_PARK.rect, 0.5), (b) => drawCarPark(b, low));
  each('larkhill general garden', pad(GARDEN.rect, 0.5), (b) => drawGarden(b, low));
}

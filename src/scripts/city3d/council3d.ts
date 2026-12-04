/*
 * The council rows, the bungalows, the corner shops, the community centre and the allotments drawn (docs/south-plan.md
 * Phase 3, step 3d; the data is council.ts), in the village's chunk (village3d.ts calls `registerCouncil()`).
 *
 * - **A pair of semis**: one shape made once and copied to every pair (stretched to its frontage, level on its base):
 *   walls (pale brick, render or pebble-dash), a hipped roof, a shared chimney, a door at each end (its colour), a
 *   porch over some, windows lit at night by each home's rooms; a hedged front garden with a path to each door.
 * - **A bungalow**: the house and its garage beside it (to its left or right), a low hipped roof, a lawn and a drive,
 *   a caravan on a few drives.
 * - **A corner shop** (two storeys, its shopfront and sign) and **the community centre** (one storey, boarded).
 * - **The allotments**: the plots' soil, grass between, sheds on some, a fence round with a gate.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, canvasTex, lit, neon, roundRect, siteMat, toon } from './kit';
import { site } from './tilework';
import { PLAN, onSlab } from './streetplan';
import { addSolids } from './solids';
import { COVER, PLANT, SOIL, STONE } from './palette';
import { ribbon } from './roads3d';
import { PLOT, plotSolids, plots, SHED as VILLAGE_SHED } from './villageplots';
import { boardFence, brickWall, fencePost, fruitTree, pillar, rotaryLine, shed, sideGate } from './gardenkit3d';
import { ALLOTMENTS, ALLOTMENT_GATE, ALLOTMENT_TRACK, SHOP_PATHS, ALLOTMENT_SOLIDS, BUNGALOW, BUNGALOWS, CENTRE, COMMUNITY_CENTRE, CORNER, CORNER_SHOPS, COUNCIL_SOLIDS, PLOTS, SEMI, SEMIS, lotRing, type Bungalow, type Finish, type Lot, type Semi } from './council';

type Pt = [number, number];

/* ---------- Materials ---------- */

const FINISH: Record<Finish, THREE.Material> = { brick: toon('#b8946e'), render: toon('#e8e1cf'), pebbledash: toon('#bdb5a5') };
const TILE = toon('#5a4a46');
const CHIMNEY = toon('#8a5a44');
const WIN_LIT = neon('#ffd99a', 0.12, 1.05);
const WIN_DARK = toon('#27324a');
const CANOPY = toon('#e8e2d4');
const GARAGE_DOOR = toon('#c9c4bc');
const CARAVAN = toon('#efeae0');
const POT = toon('#a0522d');
const GUTTER = toon('#2b2e38');
const STEP = toon(STONE.cap);
const RIB = toon('#a8a39b');
const BIN = toon('#2f4a3a');
const BIN_LID = toon('#26392e');
const SHOPGLASS = neon('#ffe7b8', 0.22, 1.2);
const PLY = toon('#a3804f');
const LAWN = toon(COVER.garden);
const HEDGE = toon(PLANT.hedge);
const PATH = toon(STONE.paving);
const BED = toon(SOIL.bed);
const SHED = toon('#5f7a4a');
const FENCE = toon('#6e6a8c');
const doors = new Map<string, THREE.Material>();
const doorOf = (c: string) => doors.get(c) ?? (doors.set(c, toon(c)), doors.get(c)!);

/* ---------- Shapes in a lot's frame (x along its front, z out of it, y up from its base) ---------- */

function tris(list: { p: number[][]; n: number[] }[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const { p, n } of list) {
    const [a, b, c] = p.map((q) => new THREE.Vector3(...q));
    const f = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const order = f.dot(new THREE.Vector3(...n)) >= 0 ? [a, b, c] : [a, c, b];
    const nn = new THREE.Vector3(...n).normalize();
    for (const q of order) (pos.push(q.x, q.y, q.z), nor.push(nn.x, nn.y, nn.z));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex([...Array(pos.length / 3).keys()]);
  return g;
}
const quad = (a: number[], b: number[], c: number[], d: number[], n: number[]) => [{ p: [a, b, c], n }, { p: [a, c, d], n }];
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  g.deleteAttribute('uv');
  return g;
};
const merge = (gs: THREE.BufferGeometry[]) => {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const g of gs) {
    const ng = g.index ? g.toNonIndexed() : g;
    pos.push(...ng.getAttribute('position').array);
    nor.push(...ng.getAttribute('normal').array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex([...Array(pos.length / 3).keys()]);
  return out;
};
const win = (x: number, y0: number, y1: number, w: number, z = 0.012) => tris(quad([x - w / 2, y0, z], [x + w / 2, y0, z], [x + w / 2, y1, z], [x - w / 2, y1, z], [0, 0, 1]));
/** A window (or door) on a back wall at z, facing out of the back */
const back = (x: number, y0: number, y1: number, w: number, z: number) => tris(quad([x - w / 2, y0, z - 0.012], [x + w / 2, y0, z - 0.012], [x + w / 2, y1, z - 0.012], [x - w / 2, y1, z - 0.012], [0, 0, -1]));
/**
 * A window's white frame and its glazing bars, flat strips just proud of the glass at z (on a back wall: `out` -1),
 * and its sill: what reads as a window from the street, near only (docs/village-plan.md Phase 3)
 */
function frame(x: number, y0: number, y1: number, w: number, z: number, out: 1 | -1 = 1) {
  const zz = z + out * 0.008;
  const strip = (x0: number, x1: number, a: number, c: number) => tris(quad([x0, a, zz], [x1, a, zz], [x1, c, zz], [x0, c, zz], [0, 0, out]));
  return [
    strip(x - w / 2 - 0.05, x + w / 2 + 0.05, y1 - 0.01, y1 + 0.05),
    strip(x - w / 2 - 0.05, x - w / 2 + 0.01, y0, y1),
    strip(x + w / 2 - 0.01, x + w / 2 + 0.05, y0, y1),
    strip(x - 0.015, x + 0.015, y0, y1),
    ...(w > 1 ? [strip(x - w / 2, x + w / 2, y1 - (y1 - y0) * 0.3 - 0.015, y1 - (y1 - y0) * 0.3 + 0.015)] : []),
    box(w + 0.16, 0.05, 0.1, x, y0 - 0.03, z + out * 0.05),
  ];
}
/** A hipped roof over x0..x1, z0..z1 from its eaves y, rising `rise`, its ridge along x (shortened by the hips) */
function hipped(x0: number, x1: number, z0: number, z1: number, y: number, rise: number) {
  const zm = (z0 + z1) / 2;
  const hip = Math.min(rise * 1.2, (x1 - x0) / 2 - 0.1);
  const [r0, r1] = [x0 + hip, x1 - hip];
  return tris([
    ...quad([x0, y, z1], [x1, y, z1], [r1, y + rise, zm], [r0, y + rise, zm], [0, z1 - zm, rise]),
    ...quad([x1, y, z0], [x0, y, z0], [r0, y + rise, zm], [r1, y + rise, zm], [0, z1 - zm, -rise]),
    { p: [[x0, y, z0], [x0, y, z1], [r0, y + rise, zm]], n: [-rise, hip, 0] },
    { p: [[x1, y, z1], [x1, y, z0], [r1, y + rise, zm]], n: [rise, hip, 0] },
  ]);
}

/* ---------- The semis (a pair, 6.8 wide; each home its half) ---------- */

const SW = 6.8;
const { depth: SD, eaves: SE, roof: SR } = SEMI;
const SEMI_PIECES = (() => {
  const h = SW / 2;
  return {
    body: box(SW, SE, SD, 0, SE / 2, -SD / 2),
    plinth: box(SW, 1, SD, 0, -0.5, -SD / 2),
    roof: hipped(-h - 0.25, h + 0.25, -SD - 0.25, 0.25, SE, SR),
    chimney: box(0.7, 1.0, 0.5, 0, SE + SR - 0.1, -SD / 2),
    // (each half: its door at its outer end, its ground and first-floor windows towards the middle, a small one over
    // the door; the left half's (x < 0) pieces, the right's mirrored)
    // (and at the back, Phase 3 of docs/village-plan.md: a back door, a kitchen window and a bedroom's over it, each half)
    doorL: merge([win(-h + 0.75, 0.04, 1.05, 0.6), back(-h + 0.85, 0.04, 1.05, 0.6, -SD)]),
    doorR: merge([win(h - 0.75, 0.04, 1.05, 0.6), back(h - 0.85, 0.04, 1.05, 0.6, -SD)]),
    winL: merge([win(-1.25, 0.35, 1.05, 1.2), win(-1.25, 1.4, 2.0, 1.2), win(-h + 0.75, 1.5, 1.95, 0.5), back(-1.5, 0.45, 1.05, 0.9, -SD), back(-1.5, 1.4, 2.0, 0.9, -SD)]),
    winR: merge([win(1.25, 0.35, 1.05, 1.2), win(1.25, 1.4, 2.0, 1.2), win(h - 0.75, 1.5, 1.95, 0.5), back(1.5, 0.45, 1.05, 0.9, -SD), back(1.5, 1.4, 2.0, 0.9, -SD)]),
    frames: merge([-1, 1].flatMap((k) => [
      ...frame(k * 1.25, 0.35, 1.05, 1.2, 0.012),
      ...frame(k * 1.25, 1.4, 2.0, 1.2, 0.012),
      ...frame(k * (h - 0.75), 1.5, 1.95, 0.5, 0.012),
      ...frame(k * 1.5, 0.45, 1.05, 0.9, -SD - 0.012, -1),
      ...frame(k * 1.5, 1.4, 2.0, 0.9, -SD - 0.012, -1),
    ])),
    // (the fascia round the eaves, under the roof's edge; a downpipe at each end, front and back)
    fascia: merge([box(SW + 0.56, 0.1, 0.06, 0, SE - 0.01, 0.25), box(SW + 0.56, 0.1, 0.06, 0, SE - 0.01, -SD - 0.25), box(0.06, 0.1, SD + 0.5, -h - 0.25, SE - 0.01, -SD / 2), box(0.06, 0.1, SD + 0.5, h + 0.25, SE - 0.01, -SD / 2)]),
    pipes: merge([-1, 1].flatMap((k) => [box(0.06, SE - 0.08, 0.06, k * (h - 0.12), (SE - 0.08) / 2, 0.04), box(0.06, 0.06, 0.26, k * (h - 0.12), SE - 0.12, 0.15), box(0.06, SE - 0.08, 0.06, k * (h - 0.12), (SE - 0.08) / 2, -SD - 0.04), box(0.06, 0.06, 0.26, k * (h - 0.12), SE - 0.12, -SD - 0.15)])),
    porchL: merge([box(1.1, 0.08, 0.7, -h + 0.75, 1.2, 0.35)]),
    porchR: merge([box(1.1, 0.08, 0.7, h - 0.75, 1.2, 0.35)]),
  };
})();
function frameOf(l: Lot, unit: number, sy = 1, mirror = false) {
  const [nx, nz] = l.face;
  const sx = (l.w / unit) * (mirror ? -1 : 1);
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(nz * sx, 0, -nx * sx), new THREE.Vector3(0, sy, 0), new THREE.Vector3(nx, 0, nz)).setPosition(l.at[0], l.base, l.at[1]);
}
function drawSemis(b: Batch, list: Semi[], low: boolean) {
  const P = SEMI_PIECES;
  const F = (s: Semi) => frameOf(s, SW);
  const by = <K,>(key: (s: Semi) => K) => {
    const m = new Map<K, Semi[]>();
    for (const s of list) m.set(key(s), [...(m.get(key(s)) ?? []), s]);
    return m;
  };
  b.detail(() => {
    for (const [f, ss] of by((s) => s.finish)) {
      b.instances(P.body, FINISH[f], ss.map(F));
      b.instances(P.plinth, FINISH[f], ss.map((s) => frameOf(s, SW, s.base - s.low + 0.12)));
    }
    b.instances(P.roof, TILE, list.map(F));
    b.instances(P.chimney, CHIMNEY, list.map(F));
    for (const [c, ss] of by((s) => s.doors[0])) b.instances(P.doorL, doorOf(c), ss.map(F));
    for (const [c, ss] of by((s) => s.doors[1])) b.instances(P.doorR, doorOf(c), ss.map(F));
    b.instances(P.winL, WIN_LIT, list.filter((s) => s.lit & 1).map(F));
    b.instances(P.winL, WIN_DARK, list.filter((s) => !(s.lit & 1)).map(F));
    b.instances(P.winR, WIN_LIT, list.filter((s) => s.lit & 4).map(F));
    b.instances(P.winR, WIN_DARK, list.filter((s) => !(s.lit & 4)).map(F));
    b.instances(P.porchL, CANOPY, list.filter((s) => s.porch[0]).map(F));
    b.instances(P.porchR, CANOPY, list.filter((s) => s.porch[1]).map(F));
  }, 'all');
  if (low) return;
  b.detail(() => {
    const all = list.map(F);
    b.instances(P.frames, CANOPY, all);
    b.instances(P.fascia, GUTTER, all);
    b.instances(P.pipes, GUTTER, all);
  });
}

/* ---------- The bungalows (8 wide: the house 5.4, the garage 2.6) ---------- */

const BW = 8;
const BUNG_PIECES = (() => {
  const [hx0, hx1] = [-BW / 2, -BW / 2 + BUNGALOW.house];
  const [gx0, gx1] = [hx1, BW / 2];
  const E = BUNGALOW.eaves;
  return {
    body: box(hx1 - hx0, E, BUNGALOW.depth, (hx0 + hx1) / 2, E / 2, -BUNGALOW.depth / 2),
    plinth: box(BW, 1, BUNGALOW.depth, 0, -0.5, -BUNGALOW.depth / 2),
    garage: box(gx1 - gx0, 1.7, BUNGALOW.depth - 0.6, (gx0 + gx1) / 2, 0.85, -BUNGALOW.depth / 2 - 0.3),
    roof: hipped(hx0 - 0.3, hx1 + 0.3, -BUNGALOW.depth - 0.3, 0.3, E, BUNGALOW.roof),
    garageRoof: box(gx1 - gx0 + 0.2, 0.12, BUNGALOW.depth - 0.4, (gx0 + gx1) / 2, 1.76, -BUNGALOW.depth / 2 - 0.3),
    // (on the garage's front, 0.6 back from the house's: it hung 0.3 in front of it before Phase 3)
    garageDoor: win((gx0 + gx1) / 2, 0.02, 1.55, gx1 - gx0 - 0.4, -0.588),
    // (its front door, and a back door to the garden: docs/village-plan.md Phase 3)
    door: merge([win(hx0 + 3.9, 0.04, 1.2, 0.65), back(hx0 + 3.0, 0.04, 1.2, 0.65, -BUNGALOW.depth)]),
    wins: merge([win(hx0 + 1.4, 0.45, 1.45, 1.8), win(hx0 + 4.9, 0.55, 1.35, 0.6), back(hx0 + 1.2, 0.5, 1.4, 1.4, -BUNGALOW.depth), back(hx0 + 4.4, 0.75, 1.35, 0.55, -BUNGALOW.depth)]),
    // Phase 3's detail: a chimney through the roof, the fascia round its eaves, downpipes, the windows' frames and sills,
    // a porch canopy on posts over the door, a step, the garage door's ribs, two wheelie bins by the house's corner
    chimney: box(0.5, 1.3, 0.55, hx0 + 2.3, E + 0.9, -1.7),
    pots: merge([new THREE.CylinderGeometry(0.07, 0.08, 0.22, 6).translate(hx0 + 2.18, E + 1.65, -1.7), new THREE.CylinderGeometry(0.07, 0.08, 0.22, 6).translate(hx0 + 2.42, E + 1.65, -1.7)]),
    fascia: merge([
      box(hx1 - hx0 + 0.66, 0.1, 0.06, (hx0 + hx1) / 2, E - 0.01, 0.3),
      box(hx1 - hx0 + 0.66, 0.1, 0.06, (hx0 + hx1) / 2, E - 0.01, -BUNGALOW.depth - 0.3),
      box(0.06, 0.1, BUNGALOW.depth + 0.6, hx0 - 0.3, E - 0.01, -BUNGALOW.depth / 2),
      box(0.06, 0.1, BUNGALOW.depth + 0.6, hx1 + 0.3, E - 0.01, -BUNGALOW.depth / 2),
    ]),
    pipes: merge([box(0.06, E - 0.08, 0.06, hx0 + 0.12, (E - 0.08) / 2, 0.04), box(0.06, 0.06, 0.28, hx0 + 0.12, E - 0.12, 0.16), box(0.06, E - 0.08, 0.06, hx0 + 0.12, (E - 0.08) / 2, -BUNGALOW.depth - 0.04), box(0.06, 0.06, 0.28, hx0 + 0.12, E - 0.12, -BUNGALOW.depth - 0.16)]),
    frames: merge([
      ...frame(hx0 + 1.4, 0.45, 1.45, 1.8, 0.012),
      ...frame(hx0 + 4.9, 0.55, 1.35, 0.6, 0.012),
      ...frame(hx0 + 1.2, 0.5, 1.4, 1.4, -BUNGALOW.depth - 0.012, -1),
      ...frame(hx0 + 4.4, 0.75, 1.35, 0.55, -BUNGALOW.depth - 0.012, -1),
    ]),
    porch: merge([box(1.4, 0.07, 0.8, hx0 + 3.9, 1.38, 0.4), box(0.06, 1.35, 0.06, hx0 + 3.3, 0.675, 0.74), box(0.06, 1.35, 0.06, hx0 + 4.5, 0.675, 0.74)]),
    step: box(1.0, 0.1, 0.42, hx0 + 3.9, 0.05, 0.22),
    ribs: merge([0.32, 0.64, 0.96, 1.28].map((y) => box(gx1 - gx0 - 0.4, 0.035, 0.016, (gx0 + gx1) / 2, y, -0.58))),
    bins: merge([box(0.5, 0.92, 0.55, hx0 + 0.45, 0.46, 0.55), box(0.5, 0.92, 0.55, hx0 + 1.05, 0.46, 0.55)]),
    lids: merge([box(0.54, 0.05, 0.6, hx0 + 0.45, 0.945, 0.55), box(0.54, 0.05, 0.6, hx0 + 1.05, 0.945, 0.55)]),
  };
})();
function drawBungalows(b: Batch, list: Bungalow[], low: boolean) {
  const P = BUNG_PIECES;
  // (its garage to its right as drawn; mirrored where it's to its left: the frame flipped, its triangles turned back)
  const F = (s: Bungalow) => frameOf(s, BW, 1, s.garageLeft);
  const flip = (g: THREE.BufferGeometry) => {
    const c = g.clone();
    const idx = c.index!.array as Uint16Array | Uint32Array;
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    c.index!.needsUpdate = true;
    // (the mirrored frame turns the normals itself, as it's applied; only the winding needs turning back)
    return c;
  };
  const put = (g: THREE.BufferGeometry, m: THREE.Material, ss: Bungalow[]) => {
    b.instances(g, m, ss.filter((s) => !s.garageLeft).map(F));
    b.instances(flip(g), m, ss.filter((s) => s.garageLeft).map(F));
  };
  b.detail(() => {
    for (const f of ['brick', 'render'] as Finish[]) {
      const ss = list.filter((s) => s.finish === f);
      put(P.body, FINISH[f], ss);
      put(P.garage, FINISH[f], ss);
      b.instances(P.plinth, FINISH[f], ss.map((s) => frameOf(s, BW, s.base - s.low + 0.12)));
    }
    put(P.roof, TILE, list);
    put(P.garageRoof, TILE, list);
    put(P.garageDoor, GARAGE_DOOR, list);
    for (const c of new Set(list.map((s) => s.door))) put(P.door, doorOf(c), list.filter((s) => s.door === c));
    put(P.wins, WIN_LIT, list.filter((s) => s.lit & 1));
    put(P.wins, WIN_DARK, list.filter((s) => !(s.lit & 1)));
    // (a caravan on the drive, in front of the garage)
    const cv = box(1.7, 1.6, 3.4, BW / 2 - 1.3, 0.95, BUNGALOW.front - 1.9);
    put(cv, CARAVAN, list.filter((s) => s.caravan));
    put(P.chimney, CHIMNEY, list);
    put(P.porch, CANOPY, list);
  }, 'all');
  if (low) return;
  b.detail(() => {
    put(P.pots, POT, list);
    put(P.fascia, GUTTER, list);
    put(P.pipes, GUTTER, list);
    put(P.frames, CANOPY, list);
    put(P.step, STEP, list);
    put(P.ribs, RIB, list);
    put(P.bins, BIN, list);
    put(P.lids, BIN_LID, list);
  });
}

/* ---------- The gardens, the hedges, the drives (on the rolling ground: lifted) ---------- */

const ON = 0.15 + 0.006;
function flat(b: Batch, ring: Pt[], y: number, m: THREE.Material) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, y, 0);
  g.deleteAttribute('uv');
  b.add(g, m);
}
function along(b: Batch, a: Pt, c: Pt, w: number, y0: number, y1: number, m: THREE.Material) {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  if (l < 1e-3) return;
  const g = new THREE.BoxGeometry(l, y1 - y0, w).rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0])).translate((a[0] + c[0]) / 2, (y0 + y1) / 2, (a[1] + c[1]) / 2);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** The dropped kerbs at the bungalows' drives (R2), from the palette's stone */
const DROPPED_KERB = toon(STONE.cap);
/** How far past a bungalow's front line (v) at u along it the sidewalk's kerb is: where the block's slab ends (R2) */
function kerbAhead(s: Bungalow, u: number): number {
  for (let t = BUNGALOW.front + 0.2; t < BUNGALOW.front + 2; t += 0.02) if (!onSlab(PLAN, inFrame(s, u, t))) return t;
  return 99;
}
const inFrame = (l: Lot, u: number, v: number): Pt => [l.at[0] + l.face[1] * u + l.face[0] * v, l.at[1] - l.face[0] * u + l.face[1] * v];
/** The fences' heights (docs/village-plan.md Phase 2): close-boarded timber, a low front wall, its pillars */
const { fenceH: FENCE_H, wallH: WALL_H, pillarH: PILLAR_H } = PLOT;
function drawGardens(b: Batch, semis: Semi[], bungalows: Bungalow[], low: boolean) {
  for (const s of semis) {
    flat(b, lotRing(s, SEMI.front - 0.05, 0), ON, LAWN);
    flat(b, lotRing({ ...s, at: [s.at[0] - s.face[0] * SEMI.depth, s.at[1] - s.face[1] * SEMI.depth] }, 0, SEMI.rear), ON, LAWN);
    // (the hedge along the front, a gap at each door's path; the paths)
    const sx = s.w / SW;
    const gaps = [-(SW / 2 - 0.75) * sx, (SW / 2 - 0.75) * sx];
    const v = SEMI.front - 0.35;
    const runs: [number, number][] = [[-s.w / 2, gaps[0] - 0.45], [gaps[0] + 0.45, gaps[1] - 0.45], [gaps[1] + 0.45, s.w / 2]];
    for (const [u0, u1] of runs) along(b, inFrame(s, -u0, v), inFrame(s, -u1, v), 0.5, 0.15, 0.85, HEDGE);
    for (const u of gaps) along(b, inFrame(s, -u, 0.05), inFrame(s, -u, SEMI.front - 0.05), 0.8, ON, ON + 0.004, PATH);
  }
  for (const s of bungalows) {
    flat(b, lotRing(s, BUNGALOW.front - 0.05, 0), ON, LAWN);
    const gu = (s.garageLeft ? -1 : 1) * (BW / 2 - 1.3) * (s.w / BW);
    along(b, inFrame(s, -gu, 0.05), inFrame(s, -gu, BUNGALOW.front - 0.05), 2.4, ON, ON + 0.004, PATH);
    // (the improvement loop's R2 sweep, the owner's pick for Endswood, as Sunridge's: the drive stops at the sidewalk,
    // the sidewalk runs on unbroken, and at the kerb a dropped kerb in pale stone over the drive's width and a flare
    // each side, its face dressed, so it reads as a way in; the kerb found where the block's slab ends, each side)
    const [ua, uc] = [-gu - 1.7, -gu + 1.7];
    const [ka, kc] = [kerbAhead(s, ua), kerbAhead(s, uc)];
    if (ka - BUNGALOW.front < 1.6 && kc - BUNGALOW.front < 1.6 && Math.abs(ka - kc) < 0.4) {
      along(b, inFrame(s, ua, ka - 0.09), inFrame(s, uc, kc - 0.09), 0.16, ON - 0.004, ON + 0.006, DROPPED_KERB);
      along(b, inFrame(s, ua, ka + 0.005), inFrame(s, uc, kc + 0.005), 0.012, 0.02, ON + 0.002, DROPPED_KERB);
    }
    const du = -Math.sign(gu) * 1.3 * (s.w / BW);
    along(b, inFrame(s, -du, 0.05), inFrame(s, -du, BUNGALOW.front - 0.05), 0.8, ON, ON + 0.004, PATH);
  }
  // Their gardens laid to the land (villageplots.ts, docs/village-plan.md): the fences and walls, the pillars and gates,
  // the patios at every distance; the sheds, lines and trees
  const mine = new Set([...semis.flatMap((s) => [`${s.id}-a`, `${s.id}-b`]), ...bungalows.map((s) => s.id)]);
  const P = plots();
  P.fences.forEach((f, k) => {
    if (!mine.has(f.home)) return;
    if (f.kind === 'wall') brickWall(b, f.pts, WALL_H, low, k % 4);
    else boardFence(b, f.pts, FENCE_H, low, false);
  });
  for (const p of P.posts) if (mine.has(p.home)) fencePost(b, p.at, p.rot, FENCE_H, low);
  for (const p of P.pillars) if (mine.has(p.home)) pillar(b, p.at, PILLAR_H, low);
  for (const g of P.gates) if (mine.has(g.home)) sideGate(b, g.a, g.c, FENCE_H - 0.05, low);
  for (const p of P.patios) if (mine.has(p.home)) flat(b, p.ring, ON + 0.003, PATH);
  for (const t of P.sheds) if (mine.has(t.home)) shed(b, t.at, t.rot, VILLAGE_SHED, low);
  for (const t of P.lines) if (mine.has(t.home)) rotaryLine(b, t.at, t.rot, low);
  P.trees.forEach((t, k) => mine.has(t.home) && fruitTree(b, t.at, t.rot, low, k % 3 === 0));
}
/** Everything a site's gardens reach: its homes' fences and things (the long gardens reach far past their lots) */
function gardenReach(semis: Semi[], bungalows: Bungalow[]): Pt[] {
  const mine = new Set([...semis.flatMap((s) => [`${s.id}-a`, `${s.id}-b`]), ...bungalows.map((s) => s.id)]);
  const P = plots();
  return [...P.fences.filter((f) => mine.has(f.home)).flatMap((f) => f.pts), ...[...P.sheds, ...P.trees, ...P.lines].filter((t) => mine.has(t.home)).map((t) => t.at)];
}

/* ---------- Corner shops, the community centre ---------- */

const SIGNS = (() => {
  const W = 512;
  const H = 64;
  const tex = canvasTex(W, H * Math.max(1, CORNER_SHOPS.length), (c) => {
    CORNER_SHOPS.forEach((s, i) => {
      const y = i * H;
      c.fillStyle = '#14121f';
      c.fillRect(0, y, W, H);
      c.strokeStyle = s.colour;
      c.lineWidth = 5;
      roundRect(c, 6, y + 6, W - 12, H - 12, 8);
      c.stroke();
      c.fillStyle = '#fff6e0';
      c.font = `800 34px ${FONT_DISPLAY}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(s.name.toUpperCase(), W / 2, y + H / 2 + 2);
    });
  });
  return siteMat('corner-signs', lit(new THREE.MeshBasicMaterial({ map: tex, toneMapped: true }), 0.95, 1.15));
})();
function drawCornerShops(b: Batch) {
  CORNER_SHOPS.forEach((s, i) => {
    const M = frameOf(s, s.w);
    const add = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g.applyMatrix4(M), m);
    const w = s.w / 2;
    add(box(s.w, 2.6 + (s.base - s.low) + 0.1, CORNER.depth, 0, (2.6 - (s.base - s.low) - 0.1) / 2, -CORNER.depth / 2), FINISH.brick);
    add(box(s.w + 0.1, 0.3, CORNER.depth + 0.1, 0, 2.75, -CORNER.depth / 2), FINISH.render);
    add(win(0, 0.25, 1.05, s.w - 0.8), SHOPGLASS);
    add(merge([win(-w + 1.2, 1.55, 2.2, 0.9), win(w - 1.2, 1.55, 2.2, 0.9)]), WIN_DARK);
    add(box(s.w, 0.3, 0.1, 0, 1.25, 0.05), doorOf(s.colour));
    const g = new THREE.PlaneGeometry(s.w - 0.4, 0.24);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const n = Math.max(1, CORNER_SHOPS.length);
    const [v0, v1] = [1 - (i + 1) / n, 1 - i / n];
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) > 0.5 ? v1 - 0.002 : v0 + 0.002);
    add(g.translate(0, 1.25, 0.105), SIGNS);
  });
  const c = COMMUNITY_CENTRE;
  if (!c) return;
  const M = frameOf(c, c.w);
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g.applyMatrix4(M), m);
  add(box(c.w, CENTRE.eaves + (c.base - c.low) + 0.1, CENTRE.depth, 0, (CENTRE.eaves - (c.base - c.low) - 0.1) / 2, -CENTRE.depth / 2), FINISH.brick);
  add(box(c.w + 0.3, 0.25, CENTRE.depth + 0.3, 0, CENTRE.eaves + 0.1, -CENTRE.depth / 2), FINISH.render);
  // (boarded: its windows and doors under plywood)
  add(merge([...[-4.5, -2.5, 2.5, 4.5].map((x) => win(x, 0.9, 2.2, 1.4)), win(0, 0.04, 2.0, 2.2)]), PLY);
}

/* ---------- The allotments ---------- */

const BED_UP = 0.16;
const TRACK = toon(SOIL.garden);
function drawAllotments(b: Batch, low: boolean) {
  flat(b, ALLOTMENTS, ON - 0.002, LAWN);
  // (raised beds, boarded round: soil laid a hair over the lawn tore on the rolling ground, docs/endswood-repair-plan.md Phase 7)
  for (const p of PLOTS) {
    flat(b, p.ring, ON + BED_UP, BED);
    p.ring.forEach((a, i) => along(b, a, p.ring[(i + 1) % p.ring.length], 0.08, ON - 0.1, ON + BED_UP + 0.02, FENCE));
  }
  for (const p of PLOTS) {
    if (!p.shed) continue;
    const g = box(1.3, 1.5, 1.1, 0, 0.75, 0).rotateY(-p.rot).translate(p.shed[0], 0.15, p.shed[1]);
    b.add(g, SHED);
    b.add(box(1.5, 0.08, 1.3, 0, 1.55, 0).rotateY(-p.rot).translate(p.shed[0], 0.15, p.shed[1]), TILE);
  }
  // The track to its gate: worn earth on the grass, a ribbon of short lengths so it lies on the land
  if (ALLOTMENT_TRACK.length > 1) b.add(ribbon(ALLOTMENT_TRACK, -0.7, 0.7, () => 0.035), TRACK);
  // The fence round it (posts and a rail), its gate left open
  for (let i = 0; i < ALLOTMENTS.length; i++) {
    const [a, c] = [ALLOTMENTS[i], ALLOTMENTS[(i + 1) % ALLOTMENTS.length]];
    const m: Pt = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    if (Math.hypot(m[0] - ALLOTMENT_GATE[0], m[1] - ALLOTMENT_GATE[1]) < 1.5) continue;
    along(b, a, c, 0.06, 0.95, 1.02, FENCE);
    if (!low) b.detail(() => along(b, a, [a[0] + 0.01, a[1] + 0.01], 0.08, 0.15, 1.05, FENCE));
  }
}

/* ---------- Registered ---------- */

const rectOf = (pts: Pt[], pad: number): [number, number, number, number] => [Math.min(...pts.map((p) => p[0])) - pad, Math.min(...pts.map((p) => p[1])) - pad, Math.max(...pts.map((p) => p[0])) + pad, Math.max(...pts.map((p) => p[1])) + pad];
export function registerCouncil(low: boolean, scene: THREE.Scene | null) {
  // (on the main thread: the houses, shops and sheds join the grids, so walking, driving and shots meet them; the
  // houses' tops already over their plinths, the sheds on the ground and lifted with it)
  if (scene) {
    addSolids(COUNCIL_SOLIDS, false);
    addSolids(ALLOTMENT_SOLIDS);
    // (the gardens' fences, walls and pillars: docs/village-plan.md, on the ground and lifted with it)
    addSolids(plotSolids());
  }
  const lifted = { cast: true, receive: true };
  const level = { cast: true, receive: true, lift: false };
  for (let i = 0; i < SEMIS.length; i += 8) {
    const list = SEMIS.slice(i, i + 8);
    site(`village semis ${i}`, rectOf([...list.flatMap((s) => lotRing(s, SEMI.front, SEMI.depth + SEMI.rear)), ...gardenReach(list, [])], 1), (into) => {
      const b = new Batch();
      drawSemis(b, list, low);
      b.build(into, level);
      const g = new Batch();
      drawGardens(g, list, [], low);
      g.build(into, lifted);
    });
  }
  for (let i = 0; i < BUNGALOWS.length; i += 8) {
    const list = BUNGALOWS.slice(i, i + 8);
    site(`village bungalows ${i}`, rectOf([...list.flatMap((s) => lotRing(s, BUNGALOW.front, BUNGALOW.depth + BUNGALOW.rear)), ...gardenReach([], list)], 1), (into) => {
      const b = new Batch();
      drawBungalows(b, list, low);
      b.build(into, level);
      const g = new Batch();
      drawGardens(g, [], list, low);
      g.build(into, lifted);
    });
  }
  if (CORNER_SHOPS.length || COMMUNITY_CENTRE)
    site('village corner shops', rectOf([...CORNER_SHOPS.flatMap((s) => lotRing(s, 1, CORNER.depth)), ...SHOP_PATHS.flatMap((f) => f.path), ...(COMMUNITY_CENTRE ? lotRing(COMMUNITY_CENTRE, 1, CENTRE.depth) : [])], 2), (into) => {
      const b = new Batch();
      drawCornerShops(b);
      b.build(into, level);
      // (a shop off the road: its apron and the path to it, on the land)
      const g = new Batch();
      for (const f of SHOP_PATHS) {
        flat(g, f.apron, ON + 0.003, PATH);
        g.add(ribbon(f.path, -0.8, 0.8, () => ON + 0.002), PATH);
      }
      g.build(into, lifted);
    });
  site('village allotments', rectOf([...ALLOTMENTS, ...ALLOTMENT_TRACK], 1), (into) => {
    const b = new Batch();
    drawAllotments(b, low);
    b.build(into, lifted);
  });
}

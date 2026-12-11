/*
 * The council rows, the bungalows, the corner shops, the community centre and the allotments drawn (docs/south-plan.md
 * Phase 3, step 3d; the data is council.ts), a district of its own loaded as you approach (districts.ts
 * `LAZY_DISTRICTS` id `council`, on `COUNCIL_LAND` and 4 m round; split from the village's chunk: docs/village-split-plan.md).
 *
 * - **A pair of semis**: one shape made once and copied to every pair (stretched to its frontage, level on its base):
 *   walls (pale brick, render or pebble-dash), a hipped roof, a shared chimney, a door at each end (its colour), a
 *   porch over some, windows lit at night by each home's rooms; a hedged front garden with a path to each door.
 * - **A bungalow**: the house and its garage beside it (to its left or right), a low hipped roof, a lawn and a drive
 *   (done up: docs/bungalows-plan.md, bungalowdress.ts),
 *   a caravan on a few drives.
 * - **A corner shop** (one storey, its shopfront at a person's height: docs/shops-plan.md) and **the community centre**
 *   (one storey, open again: docs/centre-plan.md).
 * - **The allotments**: the plots' soil, grass between, sheds on some, a fence round with a gate.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, canvasTex, lit, neon, roundRect, siteMat, toon } from './kit';
import { site } from './tilework';
import type { Tick } from './world';
import { PLAN, onSlab } from './streetplan';
import { addSolids } from './solids';
import { addPeople } from './life';
import { BANK, COVER, PLANT, ROAD, SOIL, STONE, TREE } from './palette';
import { ribbon } from './roads3d';
import { PLOT, plotRuns, plotSolids, plots, SHED as VILLAGE_SHED } from './villageplots';
import { tagSegs } from './climbable';
import { boardFence, brickWall, fencePost, fruitTree, pillar, rotaryLine, shed, sideGate } from './gardenkit3d';
import { CURTAINS, FRONT, FRONT_RUNS, FRONT_SOLIDS, SEMI_DRESS_OF, at as semiAt, frontRuns, type SemiDress } from './semidress';
import { BBQ_AT, BENCH_AT, BEDS, BUNG_DRESS_OF, BUNG_IDLE, BUNG_MOVERS, BUNG_SOLIDS, KIT, SPOT, TABLE_AT, at as bungAt, type BungDress } from './bungalowdress';
import { BED_UP } from './allotdress';
import { drawAllotDress, registerAllotDress } from './allotdress3d';
import { drawCentreDress, registerCentreDress } from './centredress3d';
import { drawShopDress, registerShopDress } from './shopdress3d';
import { FRONT as SHOP_FRONT } from './shopdress';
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
const LAWN = toon(COVER.garden);
const HEDGE = toon(PLANT.hedge);
const PATH = toon(STONE.paving);
const BED = toon(SOIL.bed);
const FENCE = toon('#6e6a8c');
// (the semis in detail: docs/semis-plan.md)
const PLINTH_COURSE = toon('#3a2a28');
const RIDGE = toon('#43363a');
const BRASS = toon('#c9a14a');
const NETS = toon('#efece4');
const BLIND = toon('#d9cdb4');
const WOOD = toon('#7a5638');
const FLOWER = toon('#d9608a');
const IRON = toon('#1e2128');
const DISH = toon('#d7d9de');
const MAT = toon('#5a4636');
const TYRE = toon('#1b1b1f');
const BIKE = toon('#2c9a92');
const LIDS = [toon('#2f4a3a'), toon('#2a4f8a'), toon('#6b4a32'), toon('#2b2d3a')];
const LINE_POST = toon('#c8c6cf');
const WALL_BRICK = toon('#9a6650');
const GRAVEL = toon(STONE.gravel);
const SHRUB = toon(PLANT.shrub);
const CURTAIN_MATS = CURTAINS.map((c) => toon(c));
// (the bungalows done up: docs/bungalows-plan.md)
const TARMAC = toon(ROAD.asphalt);
const BLOCKS = toon(STONE.setts);
const EDGING = toon(STONE.edge);
const ROCK = toon(BANK.rock);
const SOIL_MOUND = toon(SOIL.garden);
const TRUNK = toon(TREE.trunk);
const CROWNS = TREE.crowns.map((c) => toon(c));
const PINE = toon(TREE.pine);
const LEAD = toon('#5d6270');
const GLASS = toon('#cfe3e2');
const GNOME_COAT = toon('#2f5fa8');
const GNOME_HAT = toon('#c8323a');
const SKIN = toon('#e9b896');
const MILK = toon('#f4f2ec');
const FOIL = toon('#c9cfd8');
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
    ...semiDetail(h),
  };
})();
/** A rod from a to c (a roll of tiles along a ridge or a hip: square, turned 45° about its length) */
function rod(a: number[], c: number[], s: number) {
  const [va, vc] = [new THREE.Vector3(...a), new THREE.Vector3(...c)];
  const d = vc.clone().sub(va);
  const g = new THREE.BoxGeometry(d.length(), s, s).rotateX(Math.PI / 4);
  g.deleteAttribute('uv');
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize()));
  return g.translate((va.x + vc.x) / 2, (va.y + vc.y) / 2, (va.z + vc.z) / 2);
}
/**
 * The semis in detail (docs/semis-plan.md): Phase 1's brick, doors and roof for every pair; Phases 3 and 4's dressing
 * for each half, the left (x < 0, its home `-a`) and the right (`-b`), drawn where semidress.ts says
 */
function semiDetail(h: number) {
  const [x0, x1, z0, z1] = [-h - 0.25, h + 0.25, -SD - 0.25, 0.25];
  const zm = (z0 + z1) / 2;
  const hip = Math.min(SR * 1.2, (x1 - x0) / 2 - 0.1);
  const top = SE + SR;
  const door = (k: number) => k * (h - 0.75);
  const backDoor = (k: number) => k * (h - 0.85);
  // A dark plinth course round the foot (2 cm proud), broken at the doors
  const course = (xa: number, xb: number, z: number) => box(xb - xa, 0.22, 0.02, (xa + xb) / 2, 0.11, z);
  const plinthCourse = merge([
    course(-h, door(-1) - 0.36, 0.01),
    course(door(-1) + 0.36, door(1) - 0.36, 0.01),
    course(door(1) + 0.36, h, 0.01),
    course(-h, backDoor(-1) - 0.36, -SD - 0.01),
    course(backDoor(-1) + 0.36, backDoor(1) - 0.36, -SD - 0.01),
    course(backDoor(1) + 0.36, h, -SD - 0.01),
    box(0.02, 0.22, SD, -h - 0.01, 0.11, -SD / 2),
    box(0.02, 0.22, SD, h + 0.01, 0.11, -SD / 2),
  ]);
  // Concrete lintels over every opening, front and back (clear of the frames' heads)
  const lintel = (x: number, y1: number, w: number, z: number) => box(w + 0.3, 0.09, 0.04, x, y1 + 0.1, z);
  const lintels = merge([-1, 1].flatMap((k) => [
    lintel(k * 1.25, 1.05, 1.2, 0.02),
    lintel(k * 1.25, 2.0, 1.2, 0.02),
    lintel(door(k), 1.95, 0.5, 0.02),
    lintel(door(k), 1.05, 0.6, 0.02),
    lintel(k * 1.5, 1.05, 0.9, -SD - 0.02),
    lintel(k * 1.5, 2.0, 0.9, -SD - 0.02),
    lintel(backDoor(k), 1.05, 0.6, -SD - 0.02),
  ]));
  // The steps, front and back (their tops just under the doors' foot, down into the garden)
  const steps = merge([-1, 1].flatMap((k) => [box(0.9, 0.3, 0.34, door(k), -0.115, 0.17), box(0.85, 0.3, 0.32, backDoor(k), -0.115, -SD - 0.16)]));
  // The roof: ridge and hip tiles; the chimney's oversailing cap and its four pots; a hopper at each downpipe's head
  const [r0, r1] = [x0 + hip, x1 - hip];
  const tiles = merge([
    rod([r0 - 0.02, top + 0.01, zm], [r1 + 0.02, top + 0.01, zm], 0.09),
    rod([x0, SE + 0.01, z1], [r0, top + 0.01, zm], 0.08),
    rod([x0, SE + 0.01, z0], [r0, top + 0.01, zm], 0.08),
    rod([x1, SE + 0.01, z1], [r1, top + 0.01, zm], 0.08),
    rod([x1, SE + 0.01, z0], [r1, top + 0.01, zm], 0.08),
  ]);
  const cap = box(0.82, 0.08, 0.62, 0, SE + SR + 0.445, -SD / 2);
  const pots = merge([-0.27, -0.09, 0.09, 0.27].map((x) => new THREE.CylinderGeometry(0.065, 0.075, 0.24, 6).translate(x, SE + SR + 0.61, -SD / 2)));
  const hoppers = merge([-1, 1].flatMap((k) => [box(0.13, 0.12, 0.11, k * (h - 0.12), SE - 0.21, 0.065), box(0.13, 0.12, 0.11, k * (h - 0.12), SE - 0.21, -SD - 0.065)]));
  // The doors' panels (in their own paint, two below), the glazed light above them (lit with the hall), the brass
  const panels = (k: number) => [-0.13, 0.13].map((x) => box(0.2, 0.36, 0.03, door(k) + x, 0.34, 0.03));
  const light = (k: number) => win(door(k), 0.66, 0.96, 0.32, 0.02);
  const brass = merge([-1, 1].flatMap((k) => [box(0.22, 0.045, 0.012, door(k), 0.6, 0.03), box(0.04, 0.12, 0.03, door(k) - k * 0.22, 0.6, 0.036)]));
  /* ---- Phases 3 and 4: each half's dressing ---- */
  // (between the glass and the frame: 3 mm off the glass, in from the frame's edges, as the terraces' panes)
  const pane = (x: number, w: number, y0: number, y1: number) => box(w - 0.024, y1 - y0 - 0.024, 0.002, x, (y0 + y1) / 2, 0.015);
  const OPEN = (k: number) => [
    { x: k * 1.25, w: 1.2, y0: 0.35, y1: 1.05 },
    { x: k * 1.25, w: 1.2, y0: 1.4, y1: 2.0 },
    { x: door(k), w: 0.5, y0: 1.5, y1: 1.95 },
  ];
  const side = (k: number) => {
    const curtains = merge(OPEN(k).flatMap((o) => [pane(o.x - o.w / 2 + 0.1, 0.2, o.y0, o.y1), pane(o.x + o.w / 2 - 0.1, 0.2, o.y0, o.y1)]));
    const nets = merge(OPEN(k).map((o) => pane(o.x, o.w, o.y0, o.y0 + (o.y1 - o.y0) * 0.6)));
    const blinds = merge(OPEN(k).map((o) => pane(o.x, o.w, o.y1 - (o.y1 - o.y0) * 0.36, o.y1)));
    // A window box on brackets under the front bedroom's sill, its flowers
    const windowBox = box(1.0, 0.11, 0.13, k * 1.25, 1.27, 0.12);
    const flowers = merge([-0.36, -0.18, 0, 0.18, 0.36].map((x, i) => box(0.14, 0.08 + (i % 2) * 0.03, 0.08, k * 1.25 + x, 1.37 + (i % 2) * 0.015, 0.12)));
    // A hanging basket on a bracket on the door's outer side (where there's no porch)
    const bx = k * (h - 0.22);
    const basket = merge([box(0.03, 0.03, 0.22, bx, 1.24, 0.11), new THREE.SphereGeometry(0.11, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(bx, 1.12, 0.2)]);
    const basketFlowers = new THREE.SphereGeometry(0.12, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(bx, 1.12, 0.2);
    basketFlowers.deleteAttribute('uv');
    // A satellite dish high on the end wall, near the front, on its arm
    const dish = merge([
      new THREE.CylinderGeometry(0.15, 0.13, 0.03, 12).rotateZ(k * (Math.PI / 2 - 0.5)).rotateY(k * -0.5).translate(k * (h + 0.17), 2.0, -0.7),
      box(0.14, 0.03, 0.03, k * (h + 0.07), 1.97, -0.7),
    ]);
    // A small canopy over the back door, on two brackets
    const backCanopy = merge([box(0.95, 0.06, 0.45, backDoor(k), 1.32, -SD - 0.225), ...[-0.4, 0.4].map((x) => box(0.04, 0.2, 0.04, backDoor(k) + x, 1.2, -SD - 0.25))]);
    return { curtains, nets, blinds, windowBox, flowers, basket, basketFlowers, dish, backCanopy };
  };
  return {
    plinthCourse,
    lintels,
    steps,
    tiles,
    cap,
    pots,
    hoppers,
    brass,
    panelsL: merge(panels(-1)),
    panelsR: merge(panels(1)),
    lightL: light(-1),
    lightR: light(1),
    dressL: side(-1),
    dressR: side(1),
  };
}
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
    // (docs/semis-plan.md Phase 1: the plinth course, the lintels, the steps, the roof's tiles and the chimney's cap)
    const all = list.map(F);
    b.instances(P.plinthCourse, PLINTH_COURSE, all);
    b.instances(P.lintels, STEP, all);
    b.instances(P.steps, STEP, all);
    b.instances(P.tiles, RIDGE, all);
    b.instances(P.cap, CHIMNEY, all);
  }, 'all');
  if (low) return;
  b.detail(() => {
    const all = list.map(F);
    b.instances(P.frames, CANOPY, all);
    b.instances(P.fascia, GUTTER, all);
    b.instances(P.pipes, GUTTER, all);
    // (Phase 1's fine detail: the pots, the hoppers, the doors' panels, lights and brass)
    b.instances(P.pots, POT, all);
    b.instances(P.hoppers, GUTTER, all);
    b.instances(P.brass, BRASS, all);
    for (const [c, ss] of by((s) => s.doors[0])) b.instances(P.panelsL, doorOf(c), ss.map(F));
    for (const [c, ss] of by((s) => s.doors[1])) b.instances(P.panelsR, doorOf(c), ss.map(F));
    b.instances(P.lightL, WIN_LIT, list.filter((s) => s.lit & 1).map(F));
    b.instances(P.lightL, WIN_DARK, list.filter((s) => !(s.lit & 1)).map(F));
    b.instances(P.lightR, WIN_LIT, list.filter((s) => s.lit & 4).map(F));
    b.instances(P.lightR, WIN_DARK, list.filter((s) => !(s.lit & 4)).map(F));
    // (Phases 3 and 4: each half dressed as semidress.ts has it)
    for (const side of [-1, 1] as const) {
      const D = side < 0 ? P.dressL : P.dressR;
      const dress = (s: Semi) => SEMI_DRESS_OF.get(`${s.id}-${side < 0 ? 'a' : 'b'}`)!;
      const where = (f: (d: SemiDress) => boolean) => list.filter((s) => f(dress(s))).map(F);
      CURTAIN_MATS.forEach((m, k) => b.instances(D.curtains, m, where((d) => d.window === 'curtains' && d.curtain === k)));
      b.instances(D.nets, NETS, where((d) => d.window === 'nets'));
      b.instances(D.blinds, BLIND, where((d) => d.window === 'blinds'));
      b.instances(D.windowBox, WOOD, where((d) => d.windowBox));
      b.instances(D.flowers, FLOWER, where((d) => d.windowBox));
      b.instances(D.basket, IRON, where((d) => d.basket));
      b.instances(D.basketFlowers, FLOWER, where((d) => d.basket));
      b.instances(D.dish, DISH, where((d) => d.dish));
      b.instances(D.backCanopy, CANOPY, where((d) => d.backCanopy));
    }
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
    ...bungDetail(hx0, hx1, gx0, gx1),
  };
})();
/**
 * The bungalows done up (docs/bungalows-plan.md): Phase 1's brick, roof, door, porch lamp and garage for every one;
 * Phase 3's dressing (curtains, nets or blinds, a hanging basket, a dish, milk on the step) drawn where
 * bungalowdress.ts says
 */
function bungDetail(hx0: number, hx1: number, gx0: number, gx1: number) {
  const E = BUNGALOW.eaves;
  const D = BUNGALOW.depth;
  const door = SPOT.door;
  const half = SPOT.doorHalf + 0.03;
  const gd = SPOT.garageBack;
  // A dark plinth course round the foot (2 cm proud), broken at the doors (the garage's front is all door)
  const run = (xa: number, xb: number, z: number) => box(xb - xa, 0.22, 0.02, (xa + xb) / 2, 0.11, z);
  const end = (x: number, za: number, zb: number) => box(0.02, 0.22, za - zb, x, 0.11, (za + zb) / 2);
  const plinthCourse = merge([
    run(hx0, door - half, 0.01),
    run(door + half, hx1, 0.01),
    run(hx0, SPOT.backDoor - half, -D - 0.01),
    run(SPOT.backDoor + half, gx1, -D - 0.01),
    end(hx0 - 0.01, 0, -D),
    end(hx1 + 0.01, 0, -gd),
    end(gx1 + 0.01, -gd, -D),
  ]);
  // A soldier course (a band of upright brick) over each front window
  const soldiers = merge(SPOT.windows.map((w) => box(w.w + 0.16, 0.09, 0.03, w.x, w.y1 + 0.1, 0.015)));
  // The roof's ridge and hip tiles (the hipped roof's own lines), the chimney's oversailing cap, a hopper at each
  // downpipe's head
  const [x0, x1, z0, z1] = [hx0 - 0.3, hx1 + 0.3, -D - 0.3, 0.3];
  const zm = (z0 + z1) / 2;
  const hip = Math.min(BUNGALOW.roof * 1.2, (x1 - x0) / 2 - 0.1);
  const [r0, r1] = [x0 + hip, x1 - hip];
  const top = E + BUNGALOW.roof + 0.01;
  const tiles = merge([
    rod([r0 - 0.02, top, zm], [r1 + 0.02, top, zm], 0.09),
    rod([x0, E + 0.01, z1], [r0, top, zm], 0.08),
    rod([x0, E + 0.01, z0], [r0, top, zm], 0.08),
    rod([x1, E + 0.01, z1], [r1, top, zm], 0.08),
    rod([x1, E + 0.01, z0], [r1, top, zm], 0.08),
  ]);
  const cap = box(0.62, 0.07, 0.67, hx0 + 2.3, E + 1.585, -1.7);
  const hoppers = merge([box(0.13, 0.12, 0.11, hx0 + 0.12, E - 0.24, 0.065), box(0.13, 0.12, 0.11, hx0 + 0.12, E - 0.24, -D - 0.065)]);
  // The front door's two raised panels (in its own paint), a glazed light in its head (lit with the hall), the brass
  const panels = merge([-0.14, 0.14].map((x) => box(0.2, 0.32, 0.03, door + x, 0.36, 0.03)));
  const light = win(door, 0.82, 1.1, 0.4, 0.028);
  const brass = merge([box(0.2, 0.04, 0.012, door, 0.66, 0.034), box(0.04, 0.1, 0.03, door + 0.24, 0.62, 0.04)]);
  // The porch canopy's lead edge, 5 mm over it; a coach lamp on the wall by the door, under the canopy
  const lead = box(1.46, 0.04, 0.86, door, 1.44, 0.4);
  const lampX = door + 0.51;
  const lampIron = merge([box(0.03, 0.03, 0.12, lampX, 1.2, 0.06), box(0.12, 0.03, 0.12, lampX, 1.19, 0.13), box(0.1, 0.02, 0.1, lampX, 1.02, 0.13)]);
  const lampGlass = box(0.08, 0.14, 0.08, lampX, 1.1, 0.13);
  // The garage door's handle and the weather strip at its foot
  const garageKit = merge([box(0.16, 0.04, 0.03, (gx0 + gx1) / 2, 0.75, -gd + 0.03), box(gx1 - gx0 - 0.4, 0.05, 0.02, (gx0 + gx1) / 2, 0.045, -gd + 0.022)]);
  /* ---- Phase 3: each bungalow's dressing ---- */
  // (between the glass and the frame: 3 mm off the glass, in from the frame's edges, as the semis' panes)
  const pane = (x: number, w: number, y0: number, y1: number) => box(w - 0.024, y1 - y0 - 0.024, 0.002, x, (y0 + y1) / 2, 0.015);
  const curtains = merge(SPOT.windows.flatMap((o) => [pane(o.x - o.w / 2 + 0.12, Math.min(0.24, o.w / 3), o.y0, o.y1), pane(o.x + o.w / 2 - 0.12, Math.min(0.24, o.w / 3), o.y0, o.y1)]));
  const nets = merge(SPOT.windows.map((o) => pane(o.x, o.w, o.y0, o.y0 + (o.y1 - o.y0) * 0.6)));
  const blinds = merge(SPOT.windows.map((o) => pane(o.x, o.w, o.y1 - (o.y1 - o.y0) * 0.36, o.y1)));
  // A hanging basket on a bracket between the big window and the porch
  const bx = SPOT.path + 0.1;
  const basket = merge([box(0.03, 0.03, 0.22, bx, 1.3, 0.11), new THREE.SphereGeometry(0.11, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(bx, 1.18, 0.2)]);
  const basketFlowers = new THREE.SphereGeometry(0.12, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(bx, 1.18, 0.2);
  basketFlowers.deleteAttribute('uv');
  // A satellite dish on the garage's flat roof, or on the chimney's front
  const dishOn = (x: number, y: number, z: number, arm: number) => merge([new THREE.CylinderGeometry(0.15, 0.13, 0.03, 12).rotateX(Math.PI / 2 - 0.5).translate(x, y, z + arm), box(0.03, 0.03, arm, x, y - 0.02, z + arm / 2)]);
  const dishGarage = merge([new THREE.CylinderGeometry(0.15, 0.13, 0.03, 12).rotateX(Math.PI / 2 - 0.5).translate(gx1 - 0.4, 2.05, -gd - 0.45), box(0.03, 0.26, 0.03, gx1 - 0.4, 1.94, -gd - 0.6)]);
  const dishChimney = dishOn(hx0 + 2.3, E + 1.25, -1.7 + 0.29, 0.1);
  // Two pints of milk on the step, their foil tops
  const milk = merge([door + 0.24, door + 0.34].map((x) => new THREE.CylinderGeometry(0.035, 0.04, 0.16, 7).translate(x, 0.18, 0.3)));
  const foil = merge([door + 0.24, door + 0.34].map((x) => new THREE.CylinderGeometry(0.03, 0.03, 0.015, 7).translate(x, 0.265, 0.3)));
  return { plinthCourse, soldiers, tiles, cap, hoppers, panels, light, brass, lead, lampIron, lampGlass, garageKit, curtains, nets, blinds, basket, basketFlowers, dishGarage, dishChimney, milk, foil };
}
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
    // (Phase 1's build, at every distance and on phones: the course, the soldiers, the ridge and hips, the cap)
    put(P.plinthCourse, PLINTH_COURSE, list);
    put(P.soldiers, WALL_BRICK, list);
    put(P.tiles, RIDGE, list);
    put(P.cap, CHIMNEY, list);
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
    // (Phase 1's fine detail: the hoppers, the door's panels, light and brass, the lead, the lamp, the garage's kit)
    put(P.hoppers, GUTTER, list);
    for (const c of new Set(list.map((s) => s.door))) put(P.panels, doorOf(c), list.filter((s) => s.door === c));
    put(P.light, WIN_LIT, list.filter((s) => s.lit & 1));
    put(P.light, WIN_DARK, list.filter((s) => !(s.lit & 1)));
    put(P.brass, BRASS, list);
    put(P.lead, LEAD, list);
    put(P.lampIron, IRON, list);
    put(P.lampGlass, WIN_LIT, list);
    put(P.garageKit, IRON, list);
    // (Phase 3: each dressed as bungalowdress.ts has it)
    const dress = (s: Bungalow) => BUNG_DRESS_OF.get(s.id)!;
    const where = (f: (d: BungDress) => boolean) => list.filter((s) => f(dress(s)));
    CURTAIN_MATS.forEach((m, k) => put(P.curtains, m, where((d) => d.window === 'curtains' && d.curtain === k)));
    put(P.nets, NETS, where((d) => d.window === 'nets'));
    put(P.blinds, BLIND, where((d) => d.window === 'blinds'));
    put(P.basket, IRON, where((d) => d.basket));
    put(P.basketFlowers, FLOWER, where((d) => d.basket));
    put(P.dishGarage, DISH, where((d) => d.dish === 'garage'));
    put(P.dishChimney, DISH, where((d) => d.dish === 'chimney'));
    put(P.milk, MILK, where((d) => d.milk));
    put(P.foil, FOIL, where((d) => d.milk));
  });
}

/* ---------- The gardens, the hedges, the drives (on the rolling ground: lifted) ---------- */

const ON = 0.15 + 0.006;
// (what the bungalows' do-up lays on the lawn: a centimetre clear of it, since the lawn's long faces and the drive's
// short ones are lifted onto the rolling ground split differently, and so part by up to a centimetre: docs/bungalows-plan.md)
const LAID = ON + 0.012;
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
    // (the paths, one to each door)
    const sx = s.w / SW;
    const gaps = [-(SW / 2 - 0.75) * sx, (SW / 2 - 0.75) * sx];
    for (const u of gaps) along(b, inFrame(s, -u, 0.05), inFrame(s, -u, SEMI.front - 0.05), 0.8, ON, ON + 0.004, PATH);
    // Each half's front and back as semidress.ts has it (docs/semis-plan.md Phases 2 to 4)
    for (const side of [-1, 1] as const) semiHalf(b, s, SEMI_DRESS_OF.get(`${s.id}-${side < 0 ? 'a' : 'b'}`)!, low);
  }
  for (const s of bungalows) {
    flat(b, lotRing(s, BUNGALOW.front - 0.05, 0), ON, LAWN);
    // (the drive in front of the garage and the path by the porch, where the front wall is gapped for them: they were
    // drawn mirrored, off the gaps, before docs/bungalows-plan.md)
    const gu = (s.garageLeft ? -1 : 1) * (BW / 2 - 1.3) * (s.w / BW);
    // (the improvement loop's R2 sweep, the owner's pick for Endswood, as Sunridge's: the drive stops at the sidewalk,
    // the sidewalk runs on unbroken, and at the kerb a dropped kerb in pale stone over the drive's width and a flare
    // each side, its face dressed, so it reads as a way in; the kerb found where the block's slab ends, each side)
    const [ua, uc] = [gu - 1.7, gu + 1.7];
    const [ka, kc] = [kerbAhead(s, ua), kerbAhead(s, uc)];
    if (ka - BUNGALOW.front < 1.6 && kc - BUNGALOW.front < 1.6 && Math.abs(ka - kc) < 0.4) {
      along(b, inFrame(s, ua, ka - 0.09), inFrame(s, uc, kc - 0.09), 0.16, ON - 0.004, ON + 0.006, DROPPED_KERB);
      along(b, inFrame(s, ua, ka + 0.005), inFrame(s, uc, kc + 0.005), 0.012, 0.02, ON + 0.002, DROPPED_KERB);
    }
    bungFront(b, s, BUNG_DRESS_OF.get(s.id)!, low);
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
/**
 * A semi's half: its front garden's floor, its boundary (a hedge, a coped wall with brick piers and an iron gate, or a
 * picket fence with its posts and a timber gate; the gates open into the garden), and what's about out front and at
 * the back (docs/semis-plan.md)
 */
function semiHalf(b: Batch, s: Semi, d: SemiDress, low: boolean) {
  const k = d.side;
  const P = (x: number, v: number) => semiAt(s, x, v);
  const [nx, nz] = s.face;
  const sx = s.w / SW;
  const T = FRONT.thick[d.boundary];
  const inner = FRONT.line - T / 2 - 0.03;
  const [xo, xm] = [k * (SW / 2 - FRONT.end), k * 0.02];
  const door = k * FRONT.door;
  // Its floor over the lawn (the path over it): paved, gravel, or a planted border inside the boundary
  const quad4 = (xa: number, xb: number, va: number, vb: number) => [P(xa, va), P(xb, va), P(xb, vb), P(xa, vb)];
  const ring = (xa: number, xb: number, va: number, vb: number) => {
    const q = quad4(xa, xb, va, vb);
    // (wound one way whichever side: the shape's triangles face up)
    const area = q.reduce((t, p, i) => t + p[0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * p[1], 0);
    return area < 0 ? q : q.reverse();
  };
  if (d.floor === 'paved' || d.floor === 'gravel') flat(b, ring(xo, xm, 0.05, inner), ON + 0.002, d.floor === 'paved' ? PATH : GRAVEL);
  if (d.floor === 'border') {
    const [g0, g1] = [door + k * (FRONT.gateHalf + 0.05), door - k * (FRONT.gateHalf + 0.05)];
    for (const [xa, xb] of [[xo, g0], [g1, xm]]) flat(b, ring(xa, xb, inner - 0.5, inner), ON + 0.002, BED);
    if (!low)
      b.detail(() => {
        for (const [xa, xb] of [[xo, g0], [g1, xm]]) {
          const n = Math.floor(Math.abs(xb - xa) / 0.7);
          for (let i = 0; i < n; i++) {
            const q = P(xa + ((xb - xa) * (i + 0.5)) / n, inner - 0.25);
            const g = new THREE.IcosahedronGeometry(0.2 + (i % 2) * 0.05, 0).scale(1, 0.8, 1).translate(q[0], 0.15 + 0.16, q[1]);
            g.deleteAttribute('uv');
            b.add(g, i % 3 === 1 ? FLOWER : SHRUB);
          }
        }
      });
  }
  // Its boundary
  const top = 0.15 + FRONT.height[d.boundary];
  const runs = frontRuns(s, k);
  if (d.boundary === 'hedge') for (const [a, c] of runs) along(b, a, c, T, 0.15, top, HEDGE);
  if (d.boundary === 'wall')
    for (const [a, c] of runs) {
      along(b, a, c, T, 0.15, top - 0.04, WALL_BRICK);
      if (!low) b.detail(() => along(b, a, c, T + 0.04, top - 0.04, top, STEP));
    }
  if (d.boundary === 'picket')
    for (const [a, c] of runs) {
      // (two rails at every distance; the pickets near only, a board on phones)
      for (const y of [0.32, top - 0.14]) along(b, a, c, 0.03, y, y + 0.05, CANOPY);
      if (low) along(b, a, c, 0.02, 0.2, top - 0.05, CANOPY);
      else
        b.detail(() => {
          const n = Math.max(2, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.12));
          for (let i = 0; i <= n; i++) {
            const q: Pt = [a[0] + ((c[0] - a[0]) * i) / n, a[1] + ((c[1] - a[1]) * i) / n];
            const e: Pt = [(c[0] - a[0]) / n / 3, (c[1] - a[1]) / n / 3];
            along(b, [q[0] - e[0], q[1] - e[1]], [q[0] + e[0], q[1] + e[1]], 0.02 + 0.026, 0.17, top - 0.02 - (i % 2) * 0.03, CANOPY);
          }
        });
    }
  if (low) return;
  b.detail(() => {
    // The gate's piers or posts and the gate swung open into the garden, on its hinge on the door's outer side
    if (d.boundary !== 'hedge') {
      const wall = d.boundary === 'wall';
      const ph = wall ? top + 0.12 : top + 0.08;
      const half = (wall ? FRONT.pier : 0.09) / 2;
      for (const x of [door + k * (FRONT.gateHalf + half), door - k * (FRONT.gateHalf + half)]) {
        const q = P(x, FRONT.line);
        const t: Pt = [nz * half * sx, -nx * half * sx];
        along(b, [q[0] - t[0], q[1] - t[1]], [q[0] + t[0], q[1] + t[1]], half * 2, 0.15, ph, wall ? WALL_BRICK : CANOPY);
        if (wall) along(b, [q[0] - t[0] * 1.2, q[1] - t[1] * 1.2], [q[0] + t[0] * 1.2, q[1] + t[1] * 1.2], half * 2.4, ph, ph + 0.05, STEP);
      }
      const hinge = P(door + k * (FRONT.gateHalf - 0.03), FRONT.line - 0.05);
      const leaf = 2 * FRONT.gateHalf - 0.08;
      const end: Pt = [hinge[0] - nx * leaf, hinge[1] - nz * leaf];
      const m = wall ? IRON : CANOPY;
      for (const y of [0.24, top - 0.12]) along(b, hinge, end, 0.03, y, y + 0.04, m);
      for (let i = 0; i <= 5; i++) {
        const q: Pt = [hinge[0] + (end[0] - hinge[0]) * (i / 5), hinge[1] + (end[1] - hinge[1]) * (i / 5)];
        along(b, [q[0] - nx * 0.015, q[1] - nz * 0.015], [q[0] + nx * 0.015, q[1] + nz * 0.015], wall ? 0.025 : 0.05, 0.2, top - 0.04, m);
      }
    }
    // What's about out front: a mat at the step, pots by the door, the bins inside the boundary, a bike by the house
    flat(b, ring(door - 0.22, door + 0.22, 0.38, 0.52), ON + 0.008, MAT);
    for (const [x, v] of [[door - k * 0.62, 0.26], [door + k * 0.55, 0.22]].slice(0, d.pots)) {
      const q = P(x, v);
      const pot = new THREE.CylinderGeometry(0.09, 0.065, 0.16, 8).translate(q[0], 0.15 + 0.08, q[1]);
      pot.deleteAttribute('uv');
      b.add(pot, POT);
      const leaf = new THREE.IcosahedronGeometry(0.12, 0).scale(1, 1.2, 1).translate(q[0], 0.15 + 0.26, q[1]);
      leaf.deleteAttribute('uv');
      b.add(leaf, SHRUB);
    }
    const { w: bw, d: bd, h: bh } = FRONT.bin;
    for (let i = 0; i < d.bins; i++) {
      const x = k * (0.42 + i * (bw + 0.08));
      const v = inner - 0.05 - bd / 2;
      along(b, P(x - (k * bw) / 2, v), P(x + (k * bw) / 2, v), bd, 0.15, 0.15 + bh, BIN);
      along(b, P(x - (k * bw * 0.53), v), P(x + (k * bw * 0.53), v), bd + 0.04, 0.15 + bh, 0.15 + bh + 0.05, LIDS[(i + s.lit + (k < 0 ? 0 : 1)) % LIDS.length]);
    }
    if (d.bike) {
      const [w0, w1] = [P(k * 0.95, 0.22), P(k * 1.75, 0.22)];
      const dir = -Math.atan2(w1[1] - w0[1], w1[0] - w0[0]);
      for (const q of [w0, w1]) {
        const wheel = new THREE.TorusGeometry(0.17, 0.02, 4, 12).rotateY(dir).translate(q[0], 0.15 + 0.18, q[1]);
        wheel.deleteAttribute('uv');
        b.add(wheel, TYRE);
      }
      along(b, w0, w1, 0.03, 0.15 + 0.31, 0.15 + 0.34, BIKE);
      along(b, P(k * 1.2, 0.22), P(k * 1.55, 0.22), 0.03, 0.15 + 0.48, 0.15 + 0.51, BIKE);
    }
    // At the back: a bench on the patio facing the house, a bird feeder on its pole
    if (d.bench) {
      const { at: q, rot } = d.bench;
      const [tx, tz] = [Math.cos(rot), -Math.sin(rot)];
      const [ox, oz] = [Math.sin(rot), Math.cos(rot)];
      const o = (along_: number, out: number): Pt => [q[0] + tx * along_ + ox * out, q[1] + tz * along_ + oz * out];
      along(b, o(-0.5, 0), o(0.5, 0), 0.36, 0.15 + 0.4, 0.15 + 0.45, WOOD);
      along(b, o(-0.5, -0.19), o(0.5, -0.19), 0.04, 0.15 + 0.5, 0.15 + 0.8, WOOD);
      for (const a of [-0.44, 0.44]) along(b, o(a - 0.03, -0.05), o(a + 0.03, -0.05), 0.3, 0.15, 0.15 + 0.4, IRON);
    }
    if (d.feeder) {
      const q = d.feeder;
      along(b, [q[0] - 0.015, q[1]], [q[0] + 0.015, q[1]], 0.03, 0.15, 1.45, LINE_POST);
      along(b, [q[0] - 0.12, q[1]], [q[0] + 0.12, q[1]], 0.18, 1.3, 1.33, WOOD);
      along(b, [q[0] - 0.14, q[1]], [q[0] + 0.14, q[1]], 0.2, 1.5, 1.53, WOOD);
      along(b, [q[0] - 0.05, q[1]], [q[0] + 0.05, q[1]], 0.08, 1.33, 1.5, NETS);
    }
  });
}
/**
 * A bungalow's front and back as bungalowdress.ts has it (docs/bungalows-plan.md): its drive's surface, its path in
 * by the porch and along to the step, its front garden's floor, its rockery, tree, conifer or bird bath, its gnome and
 * pots; at the back, its bench or table, barbecue, greenhouse, feeder and the washing on its line
 */
function bungFront(b: Batch, s: Bungalow, d: BungDress, low: boolean) {
  const P = (x: number, v: number) => bungAt(s, x, v);
  // (a rectangle in the drawn frame, wound so its triangles face up whichever way the frame is mirrored)
  const rect = (xa: number, xb: number, va: number, vb: number): Pt[] => {
    const q = [P(xa, va), P(xb, va), P(xb, vb), P(xa, vb)];
    const area = q.reduce((t, p, i) => t + p[0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * p[1], 0);
    return area < 0 ? q : q.reverse();
  };
  const blob = (q: Pt, r: number, h: number, y: number, m: THREE.Material, detail = 0) => {
    const g = new THREE.IcosahedronGeometry(r, detail).scale(1, h / r, 1).translate(q[0], y, q[1]);
    g.deleteAttribute('uv');
    b.add(g, m);
  };
  const G = 0.15;
  const front = BUNGALOW.front - 0.05;
  // The drive: concrete, tarmac, block paving with an edging, or two concrete strips with the lawn between
  const [dx0, dx1] = [SPOT.drive - SPOT.driveW / 2, SPOT.drive + SPOT.driveW / 2];
  if (d.drive === 'strips') for (const x of [SPOT.drive - 0.65, SPOT.drive + 0.65]) flat(b, rect(x - 0.27, x + 0.27, 0.05, front), LAID + 0.004, PATH);
  else flat(b, rect(dx0, dx1, 0.05, front), LAID + 0.004, d.drive === 'tarmac' ? TARMAC : d.drive === 'blocks' ? BLOCKS : PATH);
  if (d.drive === 'blocks') for (const x of [dx0, dx1 - 0.1]) flat(b, rect(x, x + 0.1, 0.05, front), LAID + 0.007, EDGING);
  // The path: in through the wall's gap by the porch, then along to the step
  const { x0: ax0, x1: ax1, v0: av0, v1: av1 } = SPOT.apron;
  flat(b, rect(SPOT.path - SPOT.pathW / 2, SPOT.path + SPOT.pathW / 2, 0.05, front), LAID + 0.004, PATH);
  flat(b, rect(ax0, ax1, av0, av1), LAID + 0.007, PATH);
  // The front garden's floor: the beds either side of the path (the path and its turn laid over them)
  const beds = BEDS(d.wall);
  if (d.garden === 'gravel' || d.garden === 'paved') for (const r of beds) flat(b, rect(r.x0, r.x1, r.v0, r.v1), LAID, d.garden === 'paved' ? PATH : GRAVEL);
  if (d.garden === 'border') for (const r of beds) flat(b, rect(r.x0, r.x1, d.wall - KIT.border, d.wall), LAID, BED);
  if (low) return;
  b.detail(() => {
    // The border's plants, a gravel or paved garden's shrubs and tubs
    if (d.garden === 'border')
      beds.forEach((r, j) => {
        const n = Math.max(1, Math.floor((r.x1 - r.x0) / 0.55));
        for (let i = 0; i < n; i++) blob(P(r.x0 + ((r.x1 - r.x0) * (i + 0.5)) / n, d.wall - KIT.border / 2), 0.2 + ((i + j) % 2) * 0.05, 0.17, G + 0.16, (i + j) % 3 === 1 ? FLOWER : SHRUB);
      });
    if (d.garden === 'gravel') for (const [x, v] of [[beds[0].x0 + 0.4, d.wall - 0.45], [beds[1].x1 - 0.35, d.wall - 0.4]]) blob(P(x, v), 0.24, 0.2, G + 0.18, SHRUB);
    if (d.garden === 'paved')
      for (const [x, v] of [[beds[0].x0 + 0.35, d.wall - 0.35], [beds[1].x1 - 0.3, d.wall - 0.35]]) {
        const q = P(x, v);
        const tub = new THREE.CylinderGeometry(0.17, 0.13, 0.3, 8).translate(q[0], G + 0.15, q[1]);
        tub.deleteAttribute('uv');
        b.add(tub, POT);
        blob(q, 0.2, 0.2, G + 0.42, SHRUB);
      }
    // The rockery: a low mound, its stones and the small plants between
    if (d.rockery) {
      const c = P(d.rockery[0], d.rockery[1]);
      blob(c, KIT.rockery.r, KIT.rockery.h * 0.55, G, SOIL_MOUND, 1);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const rr = i === 0 ? 0 : 0.22 + (i % 3) * 0.1;
        const q = P(d.rockery[0] + Math.cos(a) * rr, d.rockery[1] + Math.sin(a) * rr * 0.8);
        blob(q, 0.11 + (i % 3) * 0.04, 0.09 + (i % 2) * 0.04, G + 0.1 + (rr < 0.3 ? 0.08 : 0), i % 3 === 2 ? SHRUB : ROCK);
      }
    }
    // A corner's small tree, clipped conifer or bird bath
    if (d.feature) {
      const q = P(d.feature.x, d.feature.v);
      if (d.feature.kind === 'tree') {
        const t = new THREE.CylinderGeometry(0.05, 0.08, KIT.tree.h * 0.6, 6).translate(q[0], G + KIT.tree.h * 0.3, q[1]);
        t.deleteAttribute('uv');
        b.add(t, TRUNK);
        blob(q, KIT.tree.crown, KIT.tree.crown * 0.85, G + KIT.tree.h * 0.6 + 0.35, CROWNS[(s.lit + s.w * 10) % CROWNS.length | 0], 1);
      }
      if (d.feature.kind === 'conifer') {
        const c = new THREE.ConeGeometry(KIT.conifer.r, KIT.conifer.h, 8).translate(q[0], G + KIT.conifer.h / 2, q[1]);
        c.deleteAttribute('uv');
        b.add(c, PINE);
      }
      if (d.feature.kind === 'bath') {
        const ped = new THREE.CylinderGeometry(0.06, 0.09, KIT.bath.h - 0.08, 7).translate(q[0], G + (KIT.bath.h - 0.08) / 2, q[1]);
        const bowl = new THREE.CylinderGeometry(KIT.bath.r, 0.1, 0.08, 10).translate(q[0], G + KIT.bath.h - 0.04, q[1]);
        for (const g of [ped, bowl]) (g.deleteAttribute('uv'), b.add(g, STEP));
      }
    }
    // A gnome: his coat, his face, his red hat
    if (d.gnome) {
      const q = P(d.gnome[0], d.gnome[1]);
      const coat = new THREE.CylinderGeometry(0.045, 0.065, 0.14, 7).translate(q[0], G + 0.07, q[1]);
      const head = new THREE.SphereGeometry(0.045, 7, 5).translate(q[0], G + 0.18, q[1]);
      const hat = new THREE.ConeGeometry(0.05, 0.12, 7).translate(q[0], G + 0.27, q[1]);
      for (const [g, m] of [[coat, GNOME_COAT], [head, SKIN], [hat, GNOME_HAT]] as const) (g.deleteAttribute('uv'), b.add(g, m));
    }
    // A mat at the step, pots by the door
    flat(b, rect(SPOT.door - 0.28, SPOT.door + 0.28, SPOT.step + 0.02, SPOT.step + 0.32), LAID + 0.011, MAT);
    for (const [x, v] of [[SPOT.door - SPOT.doorHalf - 0.38, 0.24], [SPOT.door + SPOT.doorHalf + 0.33, 0.24]].slice(0, d.pots)) {
      const q = P(x, v);
      const pot = new THREE.CylinderGeometry(0.09, 0.065, 0.16, 8).translate(q[0], G + 0.08, q[1]);
      pot.deleteAttribute('uv');
      b.add(pot, POT);
      blob(q, 0.12, 0.14, G + 0.26, SHRUB);
    }
    // At the back: the bench against the back wall facing the garden, or the table and its two chairs
    const outward = Math.atan2(-s.face[0], -s.face[1]);
    if (d.sit === 'bench') bench(b, P(BENCH_AT[0], BENCH_AT[1]), outward);
    if (d.sit === 'table') {
      const q = P(TABLE_AT[0], TABLE_AT[1]);
      const topG = new THREE.CylinderGeometry(KIT.table.r, KIT.table.r, 0.04, 12).translate(q[0], G + 0.72, q[1]);
      const leg = new THREE.CylinderGeometry(0.03, 0.05, 0.7, 6).translate(q[0], G + 0.35, q[1]);
      for (const g of [topG, leg]) (g.deleteAttribute('uv'), b.add(g, g === topG ? CANOPY : IRON));
      // (a chair either side: its seat, its back on the far side, a frame down each side)
      for (const k of [-1, 1]) {
        const x = TABLE_AT[0] + k * 0.72;
        along(b, P(x, TABLE_AT[1] - 0.2), P(x, TABLE_AT[1] + 0.2), 0.4, G + 0.42, G + 0.46, CANOPY);
        along(b, P(x + k * 0.2, TABLE_AT[1] - 0.2), P(x + k * 0.2, TABLE_AT[1] + 0.2), 0.04, G + 0.46, G + 0.82, CANOPY);
        for (const dv of [-0.17, 0.17]) along(b, P(x - 0.18, TABLE_AT[1] + dv), P(x + 0.18, TABLE_AT[1] + dv), 0.03, G, G + 0.42, IRON);
      }
    }
    // A kettle barbecue on its legs
    if (d.bbq) {
      const q = P(BBQ_AT[0], BBQ_AT[1]);
      const bowl = new THREE.SphereGeometry(0.23, 9, 6).scale(1, 0.85, 1).translate(q[0], G + 0.66, q[1]);
      bowl.deleteAttribute('uv');
      b.add(bowl, IRON);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const f: Pt = [q[0] + Math.cos(a) * 0.17, q[1] + Math.sin(a) * 0.17];
        along(b, [f[0] - 0.015, f[1]], [f[0] + 0.015, f[1]], 0.03, G, G + 0.55, IRON);
      }
    }
    // A greenhouse: a low brick base, its glass, its pitched roof, its frame at the corners
    if (d.greenhouse) {
      const { w, d: dd, h } = KIT.greenhouse;
      const { at: c, rot } = d.greenhouse;
      const [tx, tz] = [Math.cos(rot), -Math.sin(rot)];
      const o = (a: number, e: number): Pt => [c[0] + tx * a + Math.sin(rot) * e, c[1] + tz * a + Math.cos(rot) * e];
      along(b, o(-w / 2, 0), o(w / 2, 0), dd, G, G + 0.3, WALL_BRICK);
      along(b, o(-w / 2 + 0.02, 0), o(w / 2 - 0.02, 0), dd - 0.04, G + 0.3, G + h - 0.45, GLASS);
      // (a triangular prism along its length, a ridge up, flattened: its base the glass's width)
      const R = dd / Math.sqrt(3);
      const roof = new THREE.CylinderGeometry(R, R, w - 0.04, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.75, 1).rotateY(rot).translate(c[0], G + h - 0.45 + 0.375 * R, c[1]);
      roof.deleteAttribute('uv');
      b.add(roof, GLASS);
      for (const a of [-w / 2 + 0.03, w / 2 - 0.03])
        for (const e of [-dd / 2 + 0.03, dd / 2 - 0.03]) {
          const q = o(a, e);
          along(b, [q[0] - 0.025, q[1]], [q[0] + 0.025, q[1]], 0.05, G + 0.3, G + h - 0.44, CANOPY);
        }
    }
    // A bird feeder on its pole
    if (d.feeder) {
      const q = d.feeder;
      along(b, [q[0] - 0.015, q[1]], [q[0] + 0.015, q[1]], 0.03, G, G + KIT.feeder.h - 0.15, LINE_POST);
      along(b, [q[0] - 0.12, q[1]], [q[0] + 0.12, q[1]], 0.18, G + 1.15, G + 1.18, WOOD);
      along(b, [q[0] - 0.14, q[1]], [q[0] + 0.14, q[1]], 0.2, G + 1.35, G + 1.38, WOOD);
      along(b, [q[0] - 0.05, q[1]], [q[0] + 0.05, q[1]], 0.08, G + 1.18, G + 1.35, NETS);
    }
    // The washing out on its rotary line: a few things pegged along two of its arms
    if (d.washing)
      for (const t of plots().lines)
        if (t.home === s.id)
          for (let k = 0; k < 2; k++) {
            const a = t.rot + k * Math.PI;
            const [cx, cz] = [Math.cos(a), -Math.sin(a)];
            for (let j = 0; j < 3; j++) {
              const [r0, r1] = [0.18 + j * 0.24, 0.36 + j * 0.24];
              const yTop = G + 1.4 - 0.12 * ((r0 + r1) / 2 / 0.9) - 0.02;
              const len = 0.22 + ((j + k + s.lit) % 3) * 0.08;
              along(b, [t.at[0] + cx * r0, t.at[1] + cz * r0], [t.at[0] + cx * r1, t.at[1] + cz * r1], 0.012, yTop - len, yTop, CURTAIN_MATS[(j * 2 + k + s.lit) % CURTAIN_MATS.length]);
            }
          }
  });
}
/** A garden bench at q, facing `rot` (0 is +z), its back behind it: the seat, the back rail, two iron ends */
function bench(b: Batch, q: Pt, rot: number) {
  const [tx, tz] = [Math.cos(rot), -Math.sin(rot)];
  const [ox, oz] = [Math.sin(rot), Math.cos(rot)];
  const o = (a: number, out: number): Pt => [q[0] + tx * a + ox * out, q[1] + tz * a + oz * out];
  const half = KIT.bench.w / 2;
  along(b, o(-half, 0), o(half, 0), 0.36, 0.15 + 0.4, 0.15 + 0.45, WOOD);
  along(b, o(-half, -0.19), o(half, -0.19), 0.04, 0.15 + 0.5, 0.15 + 0.8, WOOD);
  for (const a of [-half + 0.06, half - 0.06]) along(b, o(a - 0.03, -0.05), o(a + 0.03, -0.05), 0.3, 0.15, 0.15 + 0.4, IRON);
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
function drawCornerShops(b: Batch, low: boolean) {
  CORNER_SHOPS.forEach((s, i) => {
    const M = frameOf(s, s.w);
    const add = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g.applyMatrix4(M), m);
    add(box(s.w, 2.6 + (s.base - s.low) + 0.1, CORNER.depth, 0, (2.6 - (s.base - s.low) - 0.1) / 2, -CORNER.depth / 2), FINISH.brick);
    add(box(s.w + 0.1, 0.3, CORNER.depth + 0.1, 0, 2.75, -CORNER.depth / 2), FINISH.render);
    // (the fascia and its sign raised over the front at a person's height: docs/shops-plan.md, shopdress3d.ts draws the
    // rest; the knee-high window and the upstairs windows a person couldn't stand in gone)
    const [f0, f1] = SHOP_FRONT.fascia;
    add(box(s.w, f1 - f0, 0.1, 0, (f0 + f1) / 2, 0.05), doorOf(s.colour));
    const g = new THREE.PlaneGeometry(s.w - 0.4, 0.28);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const n = Math.max(1, CORNER_SHOPS.length);
    const [v0, v1] = [1 - (i + 1) / n, 1 - i / n];
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) > 0.5 ? v1 - 0.002 : v0 + 0.002);
    add(g.translate(0, (f0 + f1) / 2, 0.105), SIGNS);
  });
  // Done up (docs/shops-plan.md, shopdress3d.ts): the fronts, the stands, the boards, the bins and the bikes
  drawShopDress(b, low);
  const c = COMMUNITY_CENTRE;
  if (!c) return;
  const M = frameOf(c, c.w);
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g.applyMatrix4(M), m);
  add(box(c.w, CENTRE.eaves + (c.base - c.low) + 0.1, CENTRE.depth, 0, (CENTRE.eaves - (c.base - c.low) - 0.1) / 2, -CENTRE.depth / 2), FINISH.brick);
  add(box(c.w + 0.3, 0.25, CENTRE.depth + 0.3, 0, CENTRE.eaves + 0.1, -CENTRE.depth / 2), FINISH.render);
  // Open again (docs/centre-plan.md, centredress3d.ts): glazed and lit where the plywood was, its sign, canopy and lamp,
  // the forecourt, rack, bench, planters and board, the mural and the bins
  drawCentreDress(b, low);
}

/* ---------- The allotments ---------- */

const TRACK = toon(SOIL.garden);
function drawAllotments(b: Batch, low: boolean) {
  flat(b, ALLOTMENTS, ON - 0.002, LAWN);
  // (raised beds, boarded round: soil laid a hair over the lawn tore on the rolling ground, docs/endswood-repair-plan.md Phase 7)
  for (const p of PLOTS) {
    flat(b, p.ring, ON + BED_UP, BED);
    p.ring.forEach((a, i) => along(b, a, p.ring[(i + 1) % p.ring.length], 0.08, ON - 0.1, ON + BED_UP + 0.02, FENCE));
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
  // Done up (docs/allotments-plan.md, allotdress3d.ts): the crops, the sheds (the garden kit's, where the flat boxes
  // stood) with their butts and chairs, the chip path, the east end's fence and gate, the bays, trough, board, barrow
  drawAllotDress(b, low);
}

/* ---------- Registered ---------- */

const rectOf = (pts: Pt[], pad: number): [number, number, number, number] => [Math.min(...pts.map((p) => p[0])) - pad, Math.min(...pts.map((p) => p[1])) - pad, Math.max(...pts.map((p) => p[0])) + pad, Math.max(...pts.map((p) => p[1])) + pad];
export const SELF = import.meta.url;
/** The district's sites, and on the main thread its solids and people (districts.ts) */
export function register({ low, scene }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  registerCouncil(low, scene);
}

export function registerCouncil(low: boolean, scene: THREE.Scene | null) {
  // (on the main thread: the houses, shops and sheds join the grids, so walking, driving and shots meet them; the
  // houses' tops already over their plinths, the sheds on the ground and lifted with it)
  if (scene) {
    addSolids(COUNCIL_SOLIDS, false);
    addSolids(ALLOTMENT_SOLIDS);
    // (the allotments' do-up: its bays, trough, board and butts, and its people: allotdress3d.ts)
    registerAllotDress(low);
    // (the community centre's do-up: its rack, bench, planters and bins, and its people: centredress3d.ts)
    registerCentreDress(low);
    // (the corner shops' do-up: their stands, boards, bins and bikes, and their people: shopdress3d.ts)
    registerShopDress(low);
    // (the gardens' fences, walls and pillars: docs/village-plan.md, on the ground and lifted with it)
    addSolids(plotSolids());
    tagSegs(plotRuns());
    // (the semis' front boundaries, their gates open: docs/semis-plan.md Phase 2)
    addSolids(FRONT_SOLIDS);
    tagSegs(FRONT_RUNS);
    // (the bungalows done up: what's about in their gardens, and their people: docs/bungalows-plan.md)
    addSolids(BUNG_SOLIDS);
    addPeople(
      BUNG_IDLE.filter((_, i) => !low || i % 2 === 0),
      BUNG_MOVERS.filter((p) => !(low && p.trim)),
    );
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
    site('village corner shops', rectOf([...CORNER_SHOPS.flatMap((s) => lotRing(s, 2.4, CORNER.depth, 1)), ...SHOP_PATHS.flatMap((f) => f.path), ...(COMMUNITY_CENTRE ? lotRing(COMMUNITY_CENTRE, CENTRE.front, CENTRE.depth + CENTRE.rear) : [])], 2), (into) => {
      const b = new Batch();
      drawCornerShops(b, low);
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

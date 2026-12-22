/*
 * The High Road's places drawn (docs/south-plan.md Phase 3, step 3c; the data is highroad.ts), in the village's chunk
 * (village3d.ts calls `registerHighRoad()`): the Victorian rows (brick, three storeys, shopfronts with a fascia and its
 * sign, sash windows over, a slate roof behind a parapet), Endswood Parade (60s, two storeys, a canopy along its
 * shops), the Brook & Lantern (two storeys under a big gable, its ground floor painted, lit warm at night), the boarded
 * Duke of Endswood, Kestrel Fuel (a canopy on posts over two pump islands, the kiosk behind), Aldwyn's Green Bus Garage
 * (Victorian brick, a gable to the street, two arched doors), Sparkle Hand Wash (a canopy over its bay), the gap site
 * and the station's site behind hoardings. Every sign from one atlas (made-up names only, no numbers), lit at night.
 * Each building level on its base (a plinth where the hill falls), not lifted onto the ground.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, OCC, PAL, canvasTex, fx, lit, neon, nightU, roundRect, siteMat, toon } from './kit';
import { site } from './tilework';
import { SLAB } from './groundheight';
import { southLift } from './southground';
import { PLAN, onSlab } from './streetplan';
import { COVER, PLANT, SOIL, STONE as STONE_PAL } from './palette';
import { addSolids } from './solids';
import { fruitTree } from './gardenkit3d';
import { tagSegs } from './climbable';
import { FRONT as SF, GAP, GREEN, GREEN_WALL_RUNS, SHOP_DRESS, SHOP_DRESS_OF, STREET, STREET_SOLIDS, greenBack, greenRails, pathX, type ShopDress, type StreetThing } from './highroaddress';
import { BACK_IN, HEIGHT, PUB_SHELL, SHOPS, STATION_DOOR, STATION_WALL, shopFoot, type Shop } from './highroad';
import { BACK_DOOR, BACK_WINDOWS, BARREL, BARRELS, BIN, CHIMNEYS, FESTOONS, GATES, HATCH, PARASOL, PIERS, PLANTERS, POSTS, POST_H, PUB, PUB_FRONT, PUB_ROOM_SOLIDS, PUB_SOLIDS, PUB_WALL_RUNS, SIDE_DOOR, SIDE_WINDOWS, TABLE, TABLES, YARD, YARD_RINGS, along, bulbs, pubAt, yardWalls } from './pubdress';
import { registerPubInside } from './pubinside3d';
import { BUILDING_STAIRS as STATION_STAIRS, LINE_COLOUR, STAIR_RUN as STATION_STAIR_RUN } from './southline';

type Pt = [number, number];

/* ---------- The signs: one atlas, a row a name ---------- */

const NAMED = SHOPS.filter((s) => s.name);
const SIGNS = (() => {
  const W = 512;
  const H = 64;
  const tex = canvasTex(W, H * NAMED.length, (c) => {
    NAMED.forEach((s, i) => {
      const y = i * H;
      const dim = s.kind === 'boarded';
      c.fillStyle = dim ? '#2a2830' : '#14121f';
      c.fillRect(0, y, W, H);
      c.strokeStyle = dim ? '#5a5560' : s.colour;
      c.lineWidth = 5;
      roundRect(c, 6, y + 6, W - 12, H - 12, 8);
      c.stroke();
      // (the pub's name in gold: docs/pub-plan.md Phase 1)
      c.fillStyle = dim ? '#8a8490' : s.kind === 'pub' ? '#f0c75a' : '#fff6e0';
      c.font = `800 34px ${FONT_DISPLAY}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const size = Math.min(34, (34 * (W - 50)) / c.measureText(s.name.toUpperCase()).width);
      c.font = `800 ${size}px ${FONT_DISPLAY}`;
      c.fillText(s.name.toUpperCase(), W / 2, y + H / 2 + 2);
    });
  });
  return { mat: siteMat('highroad-signs', lit(new THREE.MeshBasicMaterial({ map: tex, toneMapped: true }), 0.95, 1.15)), rows: NAMED.length };
})();

/* ---------- Materials ---------- */

const BRICK = toon('#9b3b2a');
const YELLOW = toon('#c9a85a');
const CONCRETE = toon('#b3aa9e');
const SLATE = toon('#3e4352');
const STONE = toon('#d9d1c2');
const DARK = toon('#2b2e38');
const GLASS_LIT = neon('#ffd99a', 0.14, 1.05);
const GLASS_DARK = toon('#27324a');
const SHOP_GLASS = neon('#ffe7b8', 0.22, 1.2);
const PLY = toon('#a3804f');
const STATION_STONE = toon('#e3dccd');
const HOARD_LINE = toon(LINE_COLOUR);
/** The city's M mark (as the raised metro's, metro3d.ts): a magenta disc with a white M, over the station's door */
let mark: THREE.Material | null = null;
const stationMark = () =>
  (mark ??= siteMat(
    'station-mark',
    lit(
      new THREE.MeshBasicMaterial({
        map: canvasTex(256, 128, (c) => {
          c.fillStyle = '#100d1e';
          c.fillRect(0, 0, 256, 128);
          c.fillStyle = PAL.magenta;
          c.beginPath();
          c.arc(128, 64, 56, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#ffffff';
          c.font = `900 80px ${FONT_DISPLAY}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('M', 128, 68);
        }),
      }),
      0.9,
      1.2
    )
  ));
const POST = toon('#d8d4e6');
const PUMP = toon('#2b2d3a');
const paints = new Map<string, THREE.Material>();
const paintOf = (c: string) => paints.get(c) ?? (paints.set(c, toon(c)), paints.get(c)!);

/** Triangles both ways round (a roof's and a gable's faces seen from either side, whichever way they were wound) */
const both = (pos: number[]) => {
  const back: number[] = [];
  for (let i = 0; i < pos.length; i += 9) back.push(...pos.slice(i, i + 3), ...pos.slice(i + 6, i + 9), ...pos.slice(i + 3, i + 6));
  return [...pos, ...back];
};

/* ---------- In a building's frame (x along its front, z out of it, y up from its base) ---------- */

function frameOf(s: Shop) {
  const [nx, nz] = s.face;
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)).setPosition(s.at[0], s.base, s.at[1]);
}
function kit(b: Batch, s: Shop) {
  const M = frameOf(s);
  const put = (g: THREE.BufferGeometry, m: THREE.Material) => {
    // (a textured material keeps its uv: the signs, the station's M mark)
    if (g.getAttribute('uv') && m !== SIGNS.mat && !(m as THREE.MeshBasicMaterial).map) g.deleteAttribute('uv');
    if (!g.index) g.setIndex([...Array(g.getAttribute('position').count).keys()]);
    b.add(g.applyMatrix4(M), m);
  };
  /** A box x0..x1, y0..y1, z0..z1 in the frame */
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material) =>
    put(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m);
  /** A panel on the front (z out), x0..x1, y0..y1 */
  const pane = (x0: number, x1: number, y0: number, y1: number, z: number, m: THREE.Material) => put(new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z), m);
  /** A panel on the back (facing -z), x0..x1, y0..y1 */
  const backPane = (x0: number, x1: number, y0: number, y1: number, z: number, m: THREE.Material) =>
    put(new THREE.PlaneGeometry(x1 - x0, y1 - y0).rotateY(Math.PI).translate((x0 + x1) / 2, (y0 + y1) / 2, z), m);
  /** Its sign, x0..x1 at y (the atlas's row for its name) */
  const sign = (x0: number, x1: number, y: number, h: number, z: number) => {
    const row = NAMED.indexOf(s);
    if (row < 0) return;
    const g = new THREE.PlaneGeometry(x1 - x0, h);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const [v0, v1] = [1 - (row + 1) / SIGNS.rows, 1 - row / SIGNS.rows];
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) > 0.5 ? v1 - 0.002 : v0 + 0.002);
    put(g.translate((x0 + x1) / 2, y, z), SIGNS.mat);
  };
  /** A gabled roof over x0..x1, z0..z1 from its eaves y: its ridge along x (or along z: a gable to the street) */
  const gable = (x0: number, x1: number, z0: number, z1: number, y: number, rise: number, alongX: boolean, roof: THREE.Material, end: THREE.Material) => {
    const pos: number[] = [];
    const tri = (a: number[], c: number[], d: number[]) => pos.push(...a, ...c, ...d);
    if (alongX) {
      const zm = (z0 + z1) / 2;
      tri([x0, y, z1], [x1, y, z1], [x1, y + rise, zm]);
      tri([x0, y, z1], [x1, y + rise, zm], [x0, y + rise, zm]);
      tri([x1, y, z0], [x0, y, z0], [x0, y + rise, zm]);
      tri([x1, y, z0], [x0, y + rise, zm], [x1, y + rise, zm]);
      const e: number[] = [];
      e.push(x0, y, z0, x0, y, z1, x0, y + rise, zm, x1, y, z1, x1, y, z0, x1, y + rise, zm);
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.Float32BufferAttribute(both(e), 3));
      g2.computeVertexNormals();
      put(g2, end);
    } else {
      const xm = (x0 + x1) / 2;
      tri([x0, y, z0], [x0, y, z1], [xm, y + rise, z1]);
      tri([x0, y, z0], [xm, y + rise, z1], [xm, y + rise, z0]);
      tri([x1, y, z1], [x1, y, z0], [xm, y + rise, z0]);
      tri([x1, y, z1], [xm, y + rise, z0], [xm, y + rise, z1]);
      const e: number[] = [];
      e.push(x1, y, z1, x0, y, z1, xm, y + rise, z1, x0, y, z0, x1, y, z0, xm, y + rise, z0);
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.Float32BufferAttribute(both(e), 3));
      g2.computeVertexNormals();
      put(g2, end);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(both(pos), 3));
    g.computeVertexNormals();
    put(g, roof);
  };
  return { box, pane, backPane, sign, gable, put };
}

/** A row's, parade's or the boarded pub's back (H34): what's at the ground and the windows over, in the frame's -z face */
function backOf(b: Batch, k: Kit, s: Shop, low: boolean, floor: number, top: number) {
  if (s.kind !== 'row' && s.kind !== 'parade' && s.kind !== 'boarded') return;
  const w = s.w / 2;
  const z = -s.d - 0.012;
  const boarded = s.kind === 'boarded';
  const glassOf = (n: number) => (boarded ? PLY : pick(s, n + 40) < 0.5 ? GLASS_LIT : GLASS_DARK);
  // (the back door towards one end, the kitchen window towards the other)
  const door = pick(s, 31) < 0.5 ? -1 : 1;
  k.backPane(door * (w - 0.9) - 0.32, door * (w - 0.9) + 0.32, 0, Math.min(1.0, floor - 0.15), z, boarded ? PLY : DARK);
  k.backPane(-door * (w - 1.0) - 0.35, -door * (w - 1.0) + 0.35, 0.45, Math.min(1.05, floor - 0.2), z, glassOf(0));
  const wins: [number, number][] = s.kind === 'parade' ? [[0, s.w - 0.8]] : [[-w + 1.1, 0.7], [w - 1.1, 0.7]];
  const rows: [number, number][] = [];
  for (let f = 1; f < s.storeys; f++) {
    const y0 = floor + (f - 1) * HEIGHT.storey + 0.25;
    const y1 = y0 + (s.kind === 'parade' ? 0.5 : 0.6);
    if (y1 > top - 0.05) continue;
    rows.push([y0, y1]);
    wins.forEach(([x, ww], i) => k.backPane(x - ww / 2, x + ww / 2, y0, y1, z, glassOf(f * 5 + i)));
  }
  if (low) return;
  b.detail(() => {
    for (const [y0] of rows) for (const [x, ww] of wins) k.box(x - ww / 2 - 0.05, x + ww / 2 + 0.05, y0 - 0.06, y0, -s.d - 0.08, -s.d, STONE);
    k.box(door * (w - 0.9) - 0.38, door * (w - 0.9) + 0.38, Math.min(1.0, floor - 0.15), Math.min(1.0, floor - 0.15) + 0.06, -s.d - 0.06, -s.d, STONE);
  });
}

/** A sash window's glass on the front, lit or dark by a seeded pick */
const pick = (s: Shop, k: number) => ((s.at[0] * 13.1 + s.at[1] * 7.7 + k * 3.3) % 1 + 1) % 1;

/** The dropped kerbs at the forecourts (R2), from the palette's stone */
const DROPPED_KERB = toon(STONE_PAL.cap);
/** How far out from a shop's front line, at u along it, the sidewalk's kerb is: where the block's slab ends (R2) */
function kerbOut(s: Shop, u: number): number {
  const [nx, nz] = s.face;
  const on = (t: number) => onSlab(PLAN, [s.at[0] + nz * u + nx * t, s.at[1] - nx * u + nz * t]);
  for (let t = 0.2; t < 4; t += 0.05) {
    if (on(t)) continue;
    // (then to the millimetre, so the kerb's line runs smooth)
    let [a, b] = [t - 0.05, t];
    while (b - a > 0.001) on((a + b) / 2) ? (a = (a + b) / 2) : (b = (a + b) / 2);
    return b;
  }
  return 99;
}
/** The kerb along a forecourt's frontage, in the frame ([along it, out to the kerb, the sidewalk's height there]), a run
 * each stretch it's found on. (The shop stands on the highest ground under it, so on a slope the sidewalk is below it) */
export function kerbRuns(s: Shop): [number, number, number][][] {
  const [nx, nz] = s.face;
  const half = s.w / 2 - 0.6;
  const n = Math.max(2, Math.ceil((half * 2) / 0.25));
  const runs: [number, number, number][][] = [[]];
  for (let i = 0; i <= n; i++) {
    const u = -half + (half * 2 * i) / n;
    const kk = kerbOut(s, u);
    const run = runs[runs.length - 1];
    if (kk > 3 || (run.length && Math.abs(run[run.length - 1][1] - kk) > 0.3)) runs.push([]);
    if (kk <= 3) runs[runs.length - 1].push([u, kk, SLAB + southLift(s.at[0] + nz * u + nx * kk, s.at[1] - nx * u + nz * kk) - s.base]);
  }
  return runs.filter((r) => r.length > 1);
}
/** A strip of quads between pairs of points (one side, the other, and on), facing up or out */
function strip(p: number[][]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  const index: number[] = [];
  for (let i = 0; i + 3 < p.length; i += 2) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
function drawShop(b: Batch, s: Shop, low: boolean) {
  const k = kit(b, s);
  const w = s.w / 2;
  // (the improvement loop's R2 sweep: where cars and buses cross the sidewalk into the petrol station's, the car
  // wash's and the bus garage's forecourts, a dropped kerb in pale stone over the frontage, its face dressed, the
  // sidewalk unbroken, as the Docks gate's)
  if (s.kind === 'petrol' || s.kind === 'carwash' || s.kind === 'garage') {
    // (one strip along the kerb as it runs, found every quarter of a metre: square pieces stepped like a saw where the
    // road bends, the loop's H40; broken where another street comes in)
    for (const run of kerbRuns(s)) {
      k.put(strip(run.flatMap(([u, kk, y]) => [[u, y + 0.006, kk - 0.17], [u, y + 0.006, kk - 0.005]])), DROPPED_KERB);
      k.put(strip(run.flatMap(([u, kk, y]) => [[u, y + 0.004, kk + 0.012], [u, y - 0.13, kk + 0.012]])), DROPPED_KERB);
    }
  }
  const plinth = s.base - s.low + 0.12;
  const floor = HEIGHT.shop;
  const top = floor + (s.storeys - 1) * HEIGHT.storey;
  const brick = s.kind === 'row' && pick(s, 9) < 0.3 ? YELLOW : BRICK;
  const glass = (x: number, y0: number, y1: number, ww: number, n: number) => k.pane(x - ww / 2, x + ww / 2, y0, y1, 0.012, pick(s, n) < 0.55 ? GLASS_LIT : GLASS_DARK);
  b.detail(() => {
    switch (s.kind) {
      case 'row':
      case 'parade':
      case 'pub':
      case 'boarded': {
        const parade = s.kind === 'parade';
        const pub = s.kind === 'pub' || s.kind === 'boarded';
        const dress = SHOP_DRESS_OF.get(s.id);
        if (dress) {
          // (docs/highroad-plan.md: the shopfront set back in its piers, its windows' goods, the flat's door, its
          // shutter's box; the walls round it)
          k.box(-w, w, -plinth, top, -s.d, -SF.recess, parade ? CONCRETE : brick);
          k.box(-w, w, floor - 0.3, top, -SF.recess, 0, parade ? CONCRETE : brick);
          shopfront(b, k, s, dress, low, parade ? CONCRETE : brick, plinth);
        } else if (s.kind === 'pub') {
          // (docs/pub-plan.md: its ground floor set back behind its painted front, its windows and door in it; hollow
          // since docs/pub-inside-plan.md: its room walked in, under the floor over it, its walls round it with its side
          // and back doors open, the room itself pubinside3d.ts)
          const [R, t, ceil] = [PUB_FRONT.recess, PUB_SHELL.wall, PUB_SHELL.ceil];
          const [sd, bd] = [SIDE_DOOR, BACK_DOOR];
          k.box(-w, w, -plinth, 0, -s.d, -R, brick);
          k.box(-w, w, ceil, top, -s.d, -R, brick);
          k.box(-w, -w + t, 0, ceil, -s.d, -R, brick);
          k.box(w - t, w, 0, ceil, -s.d, sd.v - sd.half, brick);
          k.box(w - t, w, 0, ceil, sd.v + sd.half, -R, brick);
          k.box(w - t, w, DOOR_TOP, ceil, sd.v - sd.half, sd.v + sd.half, brick);
          k.box(-w + t, bd.x - bd.half, 0, ceil, -s.d, -s.d + t, brick);
          k.box(bd.x + bd.half, w - t, 0, ceil, -s.d, -s.d + t, brick);
          k.box(bd.x - bd.half, bd.x + bd.half, DOOR_TOP, ceil, -s.d, -s.d + t, brick);
          k.box(-w, w, floor - 0.3, top, -PUB_FRONT.recess, 0, brick);
          k.box(-w, w, -plinth, 0, -PUB_FRONT.recess, 0, brick);
          pubFront(b, k, s, low);
          pubSide(b, k, s, low, top, brick);
        } else k.box(-w, w, -plinth, top, -s.d, 0, parade ? CONCRETE : brick);
        // The ground floor's front: its shopfront glass, the fascia and its sign over it
        if (dress || s.kind === 'pub') {
          // (drawn above)
        } else if (s.kind === 'boarded') {
          k.pane(-w + 0.4, w - 0.4, 0.3, floor - 0.3, 0.012, PLY);
          for (let x = -w + 1; x < w - 0.5; x += 1.6) k.pane(x - 0.4, x + 0.4, floor + 0.3, floor + 0.9, 0.012, PLY);
        } else {
          k.pane(-w + 0.25, w - 0.25, 0.25, floor - 0.32, 0.012, SHOP_GLASS);
        }
        k.box(-w, w, floor - 0.3, floor, 0, 0.12, s.kind === 'boarded' ? DARK : paintOf(s.colour));
        k.sign(-w + 0.2, w - 0.2, floor - 0.15, 0.24, 0.125);
        // Its storeys over: sash windows (a parade's a long band), a parapet (or a big gable over the pub)
        for (let f = 1; f < s.storeys; f++) {
          const y0 = floor + (f - 1) * HEIGHT.storey + 0.25;
          if (parade) glass(0, y0, y0 + 0.55, s.w - 0.6, f);
          else if (s.kind !== 'boarded') for (const x of pub ? [-w + 1.5, -w + 4, w - 4, w - 1.5] : [-w + 1.1, w - 1.1]) glass(x, y0, y0 + 0.62, 0.7, f * 7 + x);
          // (the windows' sills, and up close their frames: docs/highroad-plan.md Phase 3)
          if (parade) upstairs(b, k, low, [[0, s.w - 0.6]], y0, y0 + 0.55, 0.7);
          else if (s.kind !== 'boarded') upstairs(b, k, low, (pub ? [-w + 1.5, -w + 4, w - 4, w - 1.5] : [-w + 1.1, w - 1.1]).map((x) => [x, 0.7]), y0, y0 + 0.62, 0);
        }
        // The back (the improvement loop's H34: from the Field the rows' backs read as long blank walls): a back door and
        // a kitchen window at the ground, two sashes a storey over (a parade's a long band), boarded on the Duke; the same
        // glass, paint and stone as the front, so no new draws; their sills near only
        backOf(b, k, s, low, floor, top);
        if (s.kind === 'row') roofline(b, k, s, low, brick, top);
        if (s.kind === 'pub') pubSign(b, k, s, low);
        if (pub) k.gable(-w, w, -s.d - 0.2, 0.2, top, 2.2, false, SLATE, s.kind === 'boarded' ? DARK : brick);
        else {
          k.box(-w, w, top, top + 0.35, -0.15, 0, parade ? CONCRETE : brick);
          if (!parade) k.gable(-w, w, -s.d + 0.15, -0.15, top, 1.2, true, SLATE, brick);
          else k.box(-w + 0.05, w - 0.05, top - 0.05, top + 0.02, -s.d + 0.05, -0.05, DARK);
          // (the parade's canopy along its shops)
          if (parade) k.box(-w, w, floor - 0.02, floor + 0.06, 0, 1.0, CONCRETE);
        }
        if (!low && !parade && s.kind !== 'boarded')
          b.detail(() => {
            // Up close: a stone sill under each window, the pilasters either side of the shopfront
            k.box(-w, -w + 0.18, 0, floor, 0, 0.1, STONE);
            k.box(w - 0.18, w, 0, floor, 0, 0.1, STONE);
          });
        break;
      }
      case 'petrol': {
        // The canopy on four posts over the forecourt, its fascia and sign; two pump islands; the kiosk at the back
        const h = HEIGHT.canopy;
        const [c0, c1] = [-s.d + 4.5, -0.6];
        for (const x of [-w + 1.5, w - 1.5]) for (const z of [c0 + 0.8, c1 - 0.8]) k.box(x - 0.12, x + 0.12, 0, h, z - 0.12, z + 0.12, POST);
        k.box(-w + 0.6, w - 0.6, h, h + 0.4, c0, c1, paintOf(s.colour));
        k.box(-w + 0.7, w - 0.7, h - 0.02, h + 0.02, c0 + 0.1, c1 - 0.1, POST);
        k.sign(-w + 2, w - 2, h + 0.2, 0.32, c1 + 0.012);
        for (const x of [-w / 2.2, w / 2.2]) {
          k.box(x - 0.9, x + 0.9, 0, 0.18, (c0 + c1) / 2 - 0.35, (c0 + c1) / 2 + 0.35, CONCRETE);
          for (const dx of [-0.45, 0.45]) k.box(x + dx - 0.2, x + dx + 0.2, 0.18, 1.1, (c0 + c1) / 2 - 0.15, (c0 + c1) / 2 + 0.15, PUMP);
        }
        const kw = s.w * 0.45 / 2;
        k.box(-kw, kw, -plinth, 2.2, -s.d + BACK_IN, -s.d + 4, CONCRETE);
        k.box(-kw, kw, 2.2, 2.35, -s.d + BACK_IN, -s.d + 4.2, paintOf(s.colour));
        // (the kiosk's glass front: to the forecourt)
        put(k, s, -kw + 0.3, kw - 0.3, 0.3, 1.8, -s.d + 4 + 0.012);
        break;
      }
      case 'garage': {
        // Victorian brick: tall walls, a gable to the street, two arched doors, its name over them
        const h = HEIGHT.garage;
        k.box(-w, w, -plinth, h, -s.d, 0, BRICK);
        k.gable(-w - 0.2, w + 0.2, -s.d - 0.2, 0.25, h, HEIGHT.garageRidge, false, SLATE, BRICK);
        for (const x of [-w / 2, w / 2]) {
          k.pane(x - 2.6, x + 2.6, 0, 3.4, 0.012, DARK);
          k.box(x - 2.8, x + 2.8, 3.4, 3.7, 0, 0.08, STONE);
        }
        k.sign(-w + 1.5, w - 1.5, 4.15, 0.42, 0.06);
        // (a band of high windows down each side, lit at night)
        for (let z = -1.5; z > -s.d + 1; z -= 2) for (const x of [-w - 0.012, w + 0.012]) {
          const g = new THREE.PlaneGeometry(1.2, 0.7).rotateY(x < 0 ? -Math.PI / 2 : Math.PI / 2).translate(x, 3.6, z);
          g.deleteAttribute('uv');
          b.add(g.applyMatrix4(frameOf(s)), GLASS_LIT);
        }
        break;
      }
      case 'carwash': {
        // A canopy on posts over its bay, its sign; the wash bay's back wall
        const h = HEIGHT.canopy;
        for (const x of [-w + 0.6, w - 0.6]) for (const z of [-0.8, -s.d + 1]) k.box(x - 0.1, x + 0.1, 0, h, z - 0.1, z + 0.1, POST);
        k.box(-w + 0.3, w - 0.3, h, h + 0.35, -s.d + 0.5, -0.3, paintOf(s.colour));
        k.sign(-w + 1.5, w - 1.5, h + 0.18, 0.3, -0.3 + 0.012);
        const kw = s.w * 0.45 / 2;
        k.box(-kw, kw, -plinth, 2.2, -s.d + BACK_IN, -s.d + 4, CONCRETE);
        break;
      }
      case 'station': {
        // The underground station's building (docs/south-plan.md Phase 4e): pale walls round it, its door at its
        // front's east end on to the landing, the stairs down inside (no floor over them: southline.ts), a band in the
        // line's colour with its name, the city's M mark over the door, glass along the rest of its front, a flat roof
        const h = HEIGHT.station;
        const t = STATION_WALL;
        const [d0, d1] = STATION_DOOR;
        k.box(-w, d0, -plinth, h, -t, 0, STATION_STONE);
        k.box(d1, w, -plinth, h, -t, 0, STATION_STONE);
        k.box(d0, d1, 1.55, h, -t, 0, STATION_STONE);
        k.box(-w, w, -plinth, h, -s.d, -s.d + t, STATION_STONE);
        for (const x of [-w, w - t]) k.box(x, x + t, -plinth, h, -s.d + t, -t, STATION_STONE);
        k.box(-w - 0.08, w + 0.08, h, h + 0.12, -s.d - 0.08, 0.08, CONCRETE);
        k.box(-w, w, h - 0.42, h, 0, 0.06, HOARD_LINE);
        k.sign(-w + 0.5, d0 - 0.3, h - 0.21, 0.3, 0.065);
        k.pane(-w + 0.4, d0 - 0.3, 0.35, 1.45, 0.012, SHOP_GLASS);
        k.pane(d0 + 0.45, d1 - 0.45, h - 0.38, h - 0.04, 0.07, stationMark());
        // The floor inside: the landing inside the door, and past the stairs' foot at the west end (none over them)
        const [top, foot] = [STATION_STAIRS.at, STATION_STAIRS.at - STATION_STAIR_RUN];
        k.box(top, w - t, -plinth, 0, -s.d + t, -t, CONCRETE);
        k.box(-w + t, foot, -plinth, 0, -s.d + t, -t, CONCRETE);
        if (!low) k.box(top - 0.1, top + 0.1, 0, 0.9, -s.d + t, -s.d + t + 0.1, HOARD_LINE);
        break;
      }
      case 'gap': {
        // (the pocket green now, the owner's pick: docs/highroad-plan.md; drawn with the sidewalk's things, on the
        // ground, `drawStreet()`)
        break;
      }
    }
  }, 'all');
}
/** A pane on the front at depth z (the kiosk's glass) */
function put(k: ReturnType<typeof kit>, _s: Shop, x0: number, x1: number, y0: number, y1: number, z: number) {
  k.pane(x0, x1, y0, y1, z, SHOP_GLASS);
}

const rectOf = (pts: Pt[], pad: number): [number, number, number, number] => [Math.min(...pts.map((p) => p[0])) - pad, Math.min(...pts.map((p) => p[1])) - pad, Math.max(...pts.map((p) => p[0])) + pad, Math.max(...pts.map((p) => p[1])) + pad];

/** The High Road's buildings, a site of a few each, in the order they stand; the sidewalk's things and the pocket green
 * (on the ground, lifted with it), their solids, and the shutters (on the main thread: `scene`) */
export function registerHighRoad(low: boolean, scene: THREE.Scene | null = null) {
  for (let i = 0; i < SHOPS.length; i += 5) {
    const list = SHOPS.slice(i, i + 5);
    site(`village high road ${i}`, rectOf(list.flatMap((s) => shopFoot(s)), 3), (into) => {
      const b = new Batch();
      for (const s of list) drawShop(b, s, low);
      b.build(into, { cast: true, receive: true, lift: false });
    });
  }
  const spots = [...STREET.map((t) => SHOPS.find((s) => s.id === t.shop)!.at), ...(GAP ? shopFoot(GAP) : []), ...YARD_RINGS.flat().map(([x, v]) => pubAt(x, v))];
  site('village high road street', rectOf(spots, 3), (into) => {
    const b = new Batch();
    for (const t of STREET) drawThing(b, t, low);
    if (GAP) drawGreen(b, GAP, low);
    drawYard(b, low);
    b.build(into, { cast: true, receive: true });
  });
  // (the Brook & Lantern's room, docs/pub-inside-plan.md: a site of its own, no shadows, lit from inside)
  registerPubInside(low);
  if (scene) {
    addSolids(STREET_SOLIDS);
    addSolids(PUB_SOLIDS);
    // (the green's railings and back wall, the pub's yard walls: gone over, docs/climb-plan.md Phase 3)
    tagSegs([...GREEN_WALL_RUNS, ...PUB_WALL_RUNS]);
    addSolids(PUB_ROOM_SOLIDS);
    const m = shutters();
    if (m) scene.add(m);
  }
}

/* ---------- The shops dressed (docs/highroad-plan.md, the owner's ask, 2026-12-04; the data is highroaddress.ts) ---------- */

type Kit = ReturnType<typeof kit>;
const IRON = toon('#1e2128');
const METAL = toon('#5d6270');
const CREAM = toon('#f1e6cf');
const WOOD = toon('#a07a4e');
const DARK_WOOD = toon('#5a3d28');
const STEEL = toon('#c8ccd6');
const WHITE = toon('#eceef2');
const DRUM = toon('#3a4152');
const MIRROR = toon('#bcd6e6');
const RED = toon('#c23a3a');
const GOODS = ['#d9443a', '#f08a2a', '#6cbf3a', '#f2d23c', '#3a7bd5', '#b04fc4', '#2aabee', '#e86fa0'].map((c) => toon(c));
const BOTTLES = ['#2f6a4a', '#7a1f2b', '#c9a85a'].map((c) => toon(c));
const MENU = neon('#ffe0a0', 0.35, 1.3);
const SCREEN = neon('#8fe3ff', 0.4, 1.2);
const CROSS = neon('#3fd07a', 0.6, 1.6);
const LANTERN = neon('#ffc870', 0.3, 1.5);
const GRASS = toon(COVER.lawn);
const PAVING = toon(STONE_PAL.paving);
const COPING = toon(STONE_PAL.cap);
const SOIL_BED = toon(SOIL.bed);
const SHRUB = toon(PLANT.shrub);
const FLOWERS = ['#d9608a', '#f2d23c', '#e8e8ee'].map((c) => toon(c));
const BIN_GREEN = toon('#2f4a3a');
const POST_RED = toon('#c8262e');
const FLAT_DOORS = ['#2b2e38', '#2f4a3a', '#1f3a5f', '#7a1f2b'].map((c) => toon(c));

/** A shop's shopfront's spans: the shop's whole (between its piers, short of the flat's door), its windows either side of its door */
function spans(s: Shop, d: ShopDress) {
  const w = s.w / 2 - SF.pier;
  const [s0, s1] = d.flat == null ? [-w, w] : d.flat < 0 ? [d.flat + SF.flatDoor / 2 + 0.05, w] : [-w, d.flat - SF.flatDoor / 2 - 0.05];
  const wins: [number, number][] = [[s0, d.door - SF.door / 2], [d.door + SF.door / 2, s1]].filter(([a, c]) => c - a > 0.2) as [number, number][];
  return { s0, s1, wins };
}
/** The windows' tops (under the shutter's box, under the fascia) */
const winTop = () => HEIGHT.shop - 0.3 - SF.shutterBox;

/** A shopfront: set back between its piers, a stall riser under its windows, their frames, its door, the flat's door
 * (a row's), the shutter's box under the fascia, the shop lit inside; its goods in the window; an awning over some */
function shopfront(b: Batch, k: Kit, s: Shop, d: ShopDress, low: boolean, wall: THREE.Material, plinth: number) {
  const w = s.w / 2;
  const R = SF.recess;
  const fl = HEIGHT.shop - 0.3;
  const wt = winTop();
  const paint = paintOf(s.colour);
  const { s0, s1, wins } = spans(s, d);
  // (the floor of the recess, the piers either end, the shop lit inside at the back)
  k.box(-w, w, -plinth, 0, -R, 0, wall);
  k.box(-w, -w + SF.pier, 0, fl, -R, 0, wall);
  k.box(w - SF.pier, w, 0, fl, -R, 0, wall);
  k.pane(s0, s1, 0, fl, -R + 0.006, d.late ? SHOP_GLASS : SHOP_INSIDE);
  // (the flat's door and the brick round it)
  if (d.flat != null) {
    const f = d.flat;
    const [f0, f1] = d.flat < 0 ? [-w + SF.pier, f + SF.flatDoor / 2 + 0.05] : [f - SF.flatDoor / 2 - 0.05, w - SF.pier];
    k.box(f0, f - SF.flatDoor / 2, 0, fl, -R, 0, wall);
    k.box(f + SF.flatDoor / 2, f1, 0, fl, -R, 0, wall);
    k.box(f - SF.flatDoor / 2, f + SF.flatDoor / 2, wt + 0.02, fl, -R, 0, wall);
    k.box(f - SF.flatDoor / 2, f + SF.flatDoor / 2, 0, wt + 0.02, -R, -0.08, FLAT_DOORS[Math.floor(pick(s, 4) * FLAT_DOORS.length)]);
    k.box(f - SF.flatDoor / 2 - 0.03, f + SF.flatDoor / 2 + 0.03, wt + 0.02, wt + 0.07, -0.08, 0.02, STONE);
  }
  // (the stall riser and its sill under each window; the frames: the transom over, the mullions)
  for (const [a, c] of wins) {
    k.box(a, c, 0, SF.riser, -R, -0.05, paint);
    k.box(a - 0.02, c + 0.02, SF.riser, SF.riser + 0.03, -R, 0.01, STONE);
    k.box(a, c, wt - 0.05, wt, -0.06, 0, paint);
    const n = Math.max(1, Math.round((c - a) / 0.8));
    for (let i = 0; i <= n; i++) {
      const x = a + ((c - a) * i) / n;
      k.box(x - 0.025, x + 0.025, SF.riser + 0.03, wt - 0.05, -0.06, 0, paint);
    }
  }
  // (the door: its leaf set back, glazed over its middle rail; the transom over it)
  const dx = d.door;
  k.box(dx - SF.door / 2, dx + SF.door / 2, wt - 0.05, wt, -0.06, 0, paint);
  k.box(dx - SF.door / 2, dx + SF.door / 2, 0, wt - 0.05, -R, -R + 0.04, paint);
  k.pane(dx - SF.door / 2 + 0.07, dx + SF.door / 2 - 0.07, 0.42, wt - 0.12, -R + 0.046, d.late ? SHOP_GLASS : GLASS_DARK);
  // (the shutter's box under the fascia, over the shop's whole front: its shutter rolls down at dusk, `shutters()`)
  k.box(s0, s1, fl - SF.shutterBox, fl, -0.07, 0.08, METAL);
  if (d.awning) awning(b, k, s0, s1, paint, low);
  if (low) return;
  b.detail(() => {
    // (the door's handle and kick plate, the step)
    k.box(dx + SF.door / 2 - 0.13, dx + SF.door / 2 - 0.09, 0.45, 0.55, -R + 0.04, -R + 0.07, BRASS_HR);
    k.box(dx - SF.door / 2 + 0.04, dx + SF.door / 2 - 0.04, 0.03, 0.14, -R + 0.04, -R + 0.05, STEEL);
    goods(k, s, d, wins);
    // (on the pier at the end away from the flat's door)
    if (d.trade === 'barber') pole(k, d.flat != null && d.flat > 0 ? -w + 0.09 : w - 0.09, wt);
    if (d.trade === 'pharmacy') {
      // (the green cross out from the wall over the fascia, lit)
      // (at the party wall's end, clear of the window over)
      const x = w - 0.12;
      k.box(x - 0.02, x + 0.02, HEIGHT.shop + 0.15, HEIGHT.shop + 0.45, 0.02, 0.42, METAL);
      k.box(x - 0.03, x + 0.03, HEIGHT.shop + 0.21, HEIGHT.shop + 0.39, 0.13, 0.37, CROSS);
      k.box(x - 0.03, x + 0.03, HEIGHT.shop + 0.27, HEIGHT.shop + 0.33, 0.07, 0.43, CROSS);
    }
  });
}
const SHOP_INSIDE = neon('#ffe7b8', 0.22, 0.05);
const BRASS_HR = toon('#c9a14a');

/** An awning over a shop's windows: striped (in its paint and cream), sloping out from under the fascia to its valance */
function awning(b: Batch, k: Kit, a: number, c: number, paint: THREE.Material, low: boolean) {
  const y0 = HEIGHT.shop - 0.3 - 0.02;
  const y1 = SF.awningLow + 0.08;
  const z0 = 0.12;
  const z1 = SF.awningOut;
  const len = Math.hypot(z1 - z0, y0 - y1);
  const tilt = Math.atan2(y0 - y1, z1 - z0);
  const n = low ? 1 : Math.max(2, Math.round((c - a) / 0.22));
  for (let i = 0; i < n; i++) {
    const [x0, x1] = [a + ((c - a) * i) / n, a + ((c - a) * (i + 1)) / n];
    const m = n === 1 || i % 2 ? paint : CREAM;
    k.put(new THREE.BoxGeometry(x1 - x0, 0.025, len).rotateX(tilt).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m);
    k.box(x0, x1, SF.awningLow, y1, z1 - 0.02, z1, m);
  }
  // (its arms either end, back to the wall)
  if (!low) b.detail(() => [a + 0.04, c - 0.04].forEach((x) => k.put(new THREE.BoxGeometry(0.02, 0.02, len).rotateX(tilt).translate(x, (y0 + y1) / 2 - 0.03, (z0 + z1) / 2), IRON)));
}

/** A barber's pole on the wall by the door: red and white bands, a cap and a foot */
function pole(k: Kit, x: number, wt: number) {
  for (let i = 0; i < 6; i++) {
    const y = wt - 0.5 + i * 0.07;
    k.put(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 8).translate(x, y + 0.035, 0.16), i % 2 ? WHITE : RED);
  }
  // (its cap and foot, and its bracket back to the pilaster's face)
  k.box(x - 0.045, x + 0.045, wt - 0.08, wt - 0.06, 0.115, 0.205, STEEL);
  k.box(x - 0.045, x + 0.045, wt - 0.52, wt - 0.5, 0.115, 0.205, STEEL);
  k.box(x - 0.01, x + 0.01, wt - 0.2, wt - 0.18, 0.0, 0.13, STEEL);
}

/** What's in a shop's windows, by its trade: on the riser's shelf and back into the shop */
function goods(k: Kit, s: Shop, d: ShopDress, wins: [number, number][]) {
  const R = SF.recess;
  const y = SF.riser + 0.03;
  const wt = winTop();
  const back = -R + 0.01;
  const g = (i: number) => GOODS[Math.floor(pick(s, i) * GOODS.length * 7) % GOODS.length];
  for (const [wi, [a, c]] of wins.entries()) {
    const span = c - a - 0.12;
    const x0 = a + 0.06;
    const each = (step: number, f: (x: number, i: number) => void) => {
      const n = Math.max(1, Math.floor(span / step));
      for (let i = 0; i < n; i++) f(x0 + (span * (i + 0.5)) / n, i + wi * 31);
    };
    // (shelves across the back of the window: the corner shops, the chemist's, the bookshop, the cellar, the phones)
    const shelves = (rows: number[], m: THREE.Material = WOOD) => rows.forEach((h) => k.box(a + 0.04, c - 0.04, h, h + 0.02, back, back + 0.14, m));
    switch (d.trade) {
      case 'grocer':
      case 'pharmacy': {
        shelves([y + 0.18, y + 0.42], d.trade === 'pharmacy' ? WHITE : WOOD);
        for (const [r, h] of [[y, 0.12], [y + 0.2, 0.14], [y + 0.44, 0.12]] as const) each(0.1, (x, i) => k.box(x - 0.035, x + 0.035, r, r + h * (0.7 + 0.3 * pick(s, i + r)), back + 0.02, back + 0.11, d.trade === 'pharmacy' ? (i % 3 ? WHITE : g(i)) : g(i + r * 9)));
        break;
      }
      case 'books': {
        shelves([y + 0.2, y + 0.44]);
        for (const r of [y, y + 0.22, y + 0.46]) each(0.045, (x, i) => k.box(x - 0.018, x + 0.018, r, r + 0.12 + 0.06 * pick(s, i * 3 + r), back + 0.02, back + 0.12, g(i * 5 + r * 7)));
        // (and a few face out on the sill)
        each(0.35, (x, i) => k.box(x - 0.08, x + 0.08, y, y + 0.2, -0.16, -0.14, g(i + 2)));
        break;
      }
      case 'cellar': {
        shelves([y + 0.16, y + 0.36, y + 0.56], DARK_WOOD);
        for (const r of [y, y + 0.18, y + 0.38]) each(0.07, (x, i) => k.put(new THREE.CylinderGeometry(0.018, 0.022, 0.15, 6).translate(x, r + 0.075, back + 0.07), BOTTLES[(i + Math.round(r * 10)) % BOTTLES.length]));
        break;
      }
      case 'phones': {
        each(0.22, (x, i) => {
          k.box(x - 0.05, x + 0.05, y, y + 0.04, -0.2, -0.1, METAL);
          k.box(x - 0.035, x + 0.035, y + 0.04, y + 0.17, -0.16, -0.15, DRUM);
          k.box(x - 0.028, x + 0.028, y + 0.05, y + 0.16, -0.145, -0.14, i % 2 ? SCREEN : g(i));
        });
        k.box(a + 0.1, c - 0.1, wt - 0.32, wt - 0.12, back, back + 0.01, SCREEN);
        break;
      }
      case 'laundrette': {
        // (the washers along the back, their round doors)
        each(0.36, (x) => {
          k.box(x - 0.16, x + 0.16, 0, 0.36, back, back + 0.3, WHITE);
          k.put(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 12).rotateX(Math.PI / 2).translate(x, 0.2, back + 0.31), DRUM);
        });
        break;
      }
      case 'takeaway':
      case 'chippy': {
        // (the counter, the menu board lit over the back, the fryers behind for the chippy)
        k.box(a + 0.05, c - 0.05, 0, 0.4, back + 0.06, back + 0.2, d.trade === 'chippy' ? STEEL : WHITE);
        k.box(a + 0.05, c - 0.05, 0.4, 0.43, back + 0.05, back + 0.22, DARK);
        k.pane(a + 0.12, c - 0.12, wt - 0.3, wt - 0.08, back + 0.002, MENU);
        if (d.trade === 'chippy') each(0.4, (x) => k.box(x - 0.12, x + 0.12, 0.43, 0.55, back + 0.02, back + 0.06, STEEL));
        break;
      }
      case 'cafe': {
        // (a table and two chairs in each window, the cake stand on the sill)
        const x = (a + c) / 2;
        k.put(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 10).translate(x, 0.34, -0.17), WHITE);
        k.box(x - 0.015, x + 0.015, 0, 0.33, -0.185, -0.155, IRON);
        for (const sx of [-0.22, 0.22]) {
          k.box(x + sx - 0.07, x + sx + 0.07, 0.2, 0.22, -0.24, -0.1, WOOD);
          k.box(x + sx - 0.07, x + sx + 0.07, 0.22, 0.42, -0.25, -0.24, WOOD);
        }
        k.put(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10).translate(c - 0.15, y + 0.03, -0.12), toon('#e8a0b8'));
        break;
      }
      case 'barber': {
        // (the chairs facing the mirror along the back)
        k.pane(a + 0.06, c - 0.06, 0.32, wt - 0.15, back + 0.002, MIRROR);
        each(0.5, (x) => {
          k.box(x - 0.09, x + 0.09, 0.18, 0.24, back + 0.1, back + 0.26, RED);
          k.box(x - 0.09, x + 0.09, 0.24, 0.46, back + 0.24, back + 0.27, RED);
          k.box(x - 0.025, x + 0.025, 0, 0.18, back + 0.15, back + 0.21, STEEL);
        });
        break;
      }
      case 'cards': {
        // (racks of cards facing out, a balloon or two)
        each(0.3, (x, i) => {
          k.box(x - 0.1, x + 0.1, 0, 0.7, back + 0.04, back + 0.07, WHITE);
          for (let r = 0; r < 4; r++) k.box(x - 0.08, x + 0.08, 0.08 + r * 0.16, 0.2 + r * 0.16, back + 0.075, back + 0.08, g(i * 4 + r));
        });
        k.put(new THREE.IcosahedronGeometry(0.07, 0).translate(c - 0.2, wt - 0.2, -0.18), GOODS[7]);
        break;
      }
      case 'greengrocer':
      case 'hardware': {
        // (crates of produce on the sill / the tools on a board at the back, buckets under it)
        if (d.trade === 'greengrocer')
          each(0.3, (x, i) => {
            k.box(x - 0.13, x + 0.13, y, y + 0.1, -0.24, -0.06, WOOD);
            k.box(x - 0.11, x + 0.11, y + 0.1, y + 0.13, -0.22, -0.08, GOODS[[0, 1, 2, 3][i % 4]]);
          });
        else {
          k.box(a + 0.06, c - 0.06, 0.3, wt - 0.08, back, back + 0.015, PLY);
          each(0.16, (x, i) => k.box(x - 0.015, x + 0.015, 0.45 + 0.1 * (i % 3), 0.7 + 0.08 * (i % 2), back + 0.02, back + 0.04, i % 3 ? METAL : RED));
          each(0.3, (x, i) => k.put(new THREE.CylinderGeometry(0.07, 0.06, 0.14, 8).translate(x, y + 0.07, -0.15), g(i)));
        }
        break;
      }
    }
  }
}

/** The upstairs windows' sills (every distance) and their frames (near): each window x and width (a band's: its mullions every `bars`) */
function upstairs(b: Batch, k: Kit, low: boolean, wins: [number, number][], y0: number, y1: number, bars: number) {
  for (const [x, ww] of wins) k.box(x - ww / 2 - 0.05, x + ww / 2 + 0.05, y0 - 0.05, y0, 0, 0.06, STONE);
  if (low) return;
  b.detail(() => {
    for (const [x, ww] of wins) {
      const [a, c] = [x - ww / 2, x + ww / 2];
      k.box(a - 0.04, a, y0, y1, 0, 0.03, STONE);
      k.box(c, c + 0.04, y0, y1, 0, 0.03, STONE);
      k.box(a - 0.04, c + 0.04, y1, y1 + 0.04, 0, 0.03, STONE);
      if (bars) for (let u = a + bars; u < c - 0.1; u += bars) k.box(u - 0.02, u + 0.02, y0, y1, 0, 0.025, STONE);
      else {
        // (a sash's meeting rail and its glazing bar)
        k.box(a, c, (y0 + y1) / 2 - 0.015, (y0 + y1) / 2 + 0.015, 0, 0.025, STONE);
        k.box(x - 0.012, x + 0.012, y0, y1, 0, 0.02, STONE);
      }
    }
  });
}

/** A row's roofline: a chimney stack at its party wall with its pots, the gutter's down pipe, a dish on some */
function roofline(b: Batch, k: Kit, s: Shop, low: boolean, brick: THREE.Material, top: number) {
  const w = s.w / 2;
  const zm = -s.d / 2;
  k.box(w - 0.42, w - 0.02, top + 0.4, top + 1.75, zm - 0.3, zm + 0.3, brick);
  k.box(w - 0.46, w + 0.0, top + 1.75, top + 1.82, zm - 0.34, zm + 0.34, COPING);
  const x = pick(s, 6) < 0.5 ? -w + 0.08 : w - 0.08;
  k.box(x - 0.035, x + 0.035, 0, top + 0.3, 0.005, 0.075, DARK);
  if (low) return;
  b.detail(() => {
    for (const dz of [-0.15, 0.0, 0.15]) k.put(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 6).translate(w - 0.22, top + 1.92, zm + dz), CHIMNEY_POT);
    k.box(x - 0.06, x + 0.06, top + 0.26, top + 0.35, -0.02, 0.1, DARK);
    if (pick(s, 8) < 0.35) {
      const dx = -x * 0.6;
      k.put(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 12).rotateX(Math.PI / 2 - 0.3).translate(dx, top - 0.3, 0.2), WHITE);
      k.box(dx - 0.015, dx + 0.015, top - 0.32, top - 0.28, 0, 0.2, METAL);
    }
  });
}
const CHIMNEY_POT = toon('#b5653a');

/** The pub's hanging sign: an iron bracket out from the wall over the door's side, the board in its paint framed in
 * gold, a lantern on each face (lit at night); its hanging baskets and the lamps by its door up close */
function pubSign(b: Batch, k: Kit, s: Shop, low: boolean) {
  const w = s.w / 2;
  const x = -w + 0.8;
  const y = HEIGHT.shop;
  k.box(x - 0.02, x + 0.02, y + 0.58, y + 0.62, 0, 0.66, IRON);
  k.box(x - 0.02, x + 0.02, y + 0.06, y + 0.54, 0.16, 0.6, BRASS_HR);
  for (const sx of [-1, 1]) {
    k.box(x + sx * 0.026 - 0.003, x + sx * 0.026 + 0.003, y + 0.1, y + 0.5, 0.2, 0.56, paintOf(s.colour));
    k.box(x + sx * 0.034 - 0.005, x + sx * 0.034 + 0.005, y + 0.2, y + 0.38, 0.32, 0.44, LANTERN);
  }
  if (low) return;
  b.detail(() => {
    for (const bx of [-1.4, 1.4]) {
      k.box(bx - 0.01, bx + 0.01, y + 0.15, y + 0.4, 0, 0.3, IRON);
      k.put(new THREE.IcosahedronGeometry(0.15, 0).scale(1, 0.75, 1).translate(bx, y + 0.02, 0.3), SHRUB);
      for (let i = 0; i < 4; i++) k.put(new THREE.IcosahedronGeometry(0.04, 0).translate(bx + Math.cos(i * 1.6) * 0.13, y - 0.02 + (i % 2) * 0.06, 0.3 + Math.sin(i * 1.6) * 0.13), FLOWERS[i % FLOWERS.length]);
      k.box(bx * 0.55 - 0.05, bx * 0.55 + 0.05, y - 0.4, y - 0.22, 0.04, 0.12, LANTERN);
    }
  });
}

/* ---------- Out on the sidewalk, and the pocket green (lifted with the ground) ---------- */

/** In a shop's frame, on the ground (the sidewalk's, the green's: lifted by the Batch), a box x0..x1 along, v0..v1 out */
function groundKit(b: Batch, s: Shop) {
  const [nx, nz] = s.face;
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)).setPosition(s.at[0], GROUND_Y, s.at[1]);
  const put = (g: THREE.BufferGeometry, m: THREE.Material) => {
    if (g.getAttribute('uv')) g.deleteAttribute('uv');
    b.add(g.applyMatrix4(M), m);
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material) => put(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m);
  return { put, box, M };
}
const GROUND_Y = 0.15;

/** The things on the sidewalk (highroaddress.ts `STREET`) */
function drawThing(b: Batch, t: StreetThing, low: boolean) {
  const s = SHOPS.find((q) => q.id === t.shop)!;
  const g = groundKit(b, s);
  const { x, v } = t;
  const [al, out, h] = t.size;
  switch (t.kind) {
    case 'bin':
      g.put(new THREE.CylinderGeometry(0.12, 0.11, h - 0.04, 10).translate(x, (h - 0.04) / 2, v), BIN_GREEN);
      g.put(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 10).translate(x, h - 0.02, v), IRON);
      break;
    case 'postbox':
      g.box(x - 0.11, x + 0.11, 0, 0.05, v - 0.11, v + 0.11, IRON);
      g.put(new THREE.CylinderGeometry(0.1, 0.1, h - 0.12, 12).translate(x, 0.05 + (h - 0.12) / 2, v), POST_RED);
      g.put(new THREE.SphereGeometry(0.11, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, h - 0.07, v), POST_RED);
      if (!low) b.detail(() => g.box(x - 0.05, x + 0.05, h - 0.2, h - 0.18, v - 0.105, v - 0.095, IRON));
      break;
    case 'bikes': {
      // (a cycle stand: an inverted U along the kerb; a bike locked to it up close)
      for (const k of [-1, 1]) g.box(x + (k * al) / 2 - 0.02, x + (k * al) / 2 + 0.02, 0, h, v - 0.02, v + 0.02, STEEL);
      g.box(x - al / 2 - 0.02, x + al / 2 + 0.02, h - 0.04, h, v - 0.02, v + 0.02, STEEL);
      if (!low && pick(s, x * 3) < 0.7)
        b.detail(() => {
          for (const k of [-1, 1]) g.put(new THREE.TorusGeometry(0.15, 0.012, 4, 14).translate(x + k * 0.26, 0.16, v - 0.06), IRON);
          g.box(x - 0.26, x + 0.26, 0.28, 0.3, v - 0.07, v - 0.05, POST_RED);
          g.box(x - 0.02, x + 0.02, 0.16, 0.36, v - 0.07, v - 0.05, POST_RED);
        });
      break;
    }
    case 'aboard': {
      // (an A-board: two leaves leaning together, dark, its chalked lines)
      // (each leaf's foot out from the middle, its top leaning in to meet the other's)
      const lean = 0.22;
      const leaf = (geo: THREE.BufferGeometry, k: number) => geo.rotateX(-k * lean).translate(x, h / 2, v + k * (out / 2 - 0.05));
      for (const k of [-1, 1]) g.put(leaf(new THREE.BoxGeometry(al, h, 0.02), k), DARK_WOOD);
      if (!low) b.detail(() => [0.32, 0.25, 0.18].forEach((yy, i) => [-1, 1].forEach((k) => g.put(leaf(new THREE.BoxGeometry(0.2 - i * 0.04, 0.02, 0.004).translate(0, yy - h / 2, k * 0.013), k), CREAM))));
      break;
    }
    case 'crates':
      // (a tiered stand of crates against the window: fruit and veg on top)
      g.box(x - al / 2, x + al / 2, 0, 0.16, v - out / 2, v + out / 2, WOOD);
      g.box(x - al / 2, x + al / 2, 0.16, h, v - out / 2, v, WOOD);
      if (!low)
        b.detail(() => {
          const n = 4;
          for (let i = 0; i < n; i++) {
            const [x0, x1] = [x - al / 2 + (al * i) / n + 0.02, x - al / 2 + (al * (i + 1)) / n - 0.02];
            g.box(x0, x1, 0.16, 0.2, v + 0.01, v + out / 2 - 0.02, GOODS[i % 4]);
            g.box(x0, x1, h, h + 0.04, v - out / 2 + 0.02, v - 0.01, GOODS[(i + 2) % 4]);
          }
        });
      break;
    case 'buckets':
      for (let i = 0; i < 3; i++) g.put(new THREE.CylinderGeometry(0.09, 0.07, 0.17, 10).translate(x - al / 2 + 0.1 + i * 0.17, 0.085 + (i === 1 ? 0.17 : 0), v), GOODS[[4, 3, 0][i]]);
      g.box(x - al / 2 + 0.03, x + al / 2 - 0.03, 0.17, 0.18, v - 0.08, v + 0.08, WOOD);
      if (!low)
        b.detail(() => {
          for (const k of [0, 1]) {
            const bx = x + al / 2 - 0.08 - k * 0.07;
            g.put(new THREE.CylinderGeometry(0.01, 0.01, h, 4).rotateX(-0.15).translate(bx, h / 2, v - 0.06), WOOD);
            g.box(bx - 0.06, bx + 0.06, 0, 0.07, v - 0.02, v + 0.04, k ? RED : DARK);
          }
        });
      break;
    case 'bench': {
      // (a bench against the pub's front under its window: its seat, its back to the wall, iron ends)
      g.box(x - al / 2, x + al / 2, 0.2, 0.23, v - out / 2 + 0.03, v + out / 2, WOOD);
      g.box(x - al / 2, x + al / 2, 0.25, h, v - out / 2, v - out / 2 + 0.03, WOOD);
      for (const lx of [-al / 2 + 0.06, al / 2 - 0.06]) g.box(x + lx - 0.02, x + lx + 0.02, 0, h, v - out / 2, v + out / 2 - 0.02, IRON);
      break;
    }
    case 'bistro': {
      // (a round table and two chairs against the pub's front)
      g.put(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 10).translate(x, 0.36, v), IRON);
      g.box(x - 0.015, x + 0.015, 0, 0.35, v - 0.015, v + 0.015, IRON);
      for (const k of [-1, 1]) {
        const cx = x + k * 0.27;
        g.box(cx - 0.08, cx + 0.08, 0.2, 0.22, v - 0.08, v + 0.08, IRON);
        g.box(cx + k * 0.07 - 0.01, cx + k * 0.07 + 0.01, 0.22, 0.42, v - 0.08, v + 0.08, IRON);
        for (const lx of [-0.06, 0.06]) g.box(cx + lx - 0.01, cx + lx + 0.01, 0, 0.2, v - 0.01, v + 0.01, IRON);
      }
      break;
    }
  }
}

/** The pocket green on the gap site: grass inside low railings, its gate open on the footpath from the close behind (its
 * paved way through, the back wall open where it leaves), a paved strip off it with two benches facing the street,
 * two trees, planters at the front corners, a bin */
function drawGreen(b: Batch, s: Shop, low: boolean) {
  const g = groundKit(b, s);
  const w = s.w / 2;
  const d = s.d;
  const lift = 0.008;
  g.box(-w + 0.06, w - 0.06, 0, lift, -d + 0.22, -0.1, GRASS);
  // (the way: along the footpath's line, front to back)
  const [f, k0] = [pathX(0), pathX(-d)];
  const tilt = Math.atan2(k0 - f, d);
  g.put(new THREE.BoxGeometry(GREEN.path * 2, lift + 0.006, d + 0.1).translate(0, (lift + 0.006) / 2, 0).rotateY(tilt).translate((f + k0) / 2, 0, -d / 2), PAVING);
  const padX = pathX((GREEN.pad[0] + GREEN.pad[1]) / 2);
  g.box(padX, w - 0.5, 0, lift + 0.006, GREEN.pad[0], GREEN.pad[1], PAVING);
  // (the railings either side of the gate: a rail top and bottom, the bars between, near only; brick piers at the gate)
  for (const [a, c] of greenRails(s)) {
    const [x0, x1] = [Math.min(a[0], c[0]), Math.max(a[0], c[0])];
    for (const y of [0.08, GREEN.railing - 0.03]) g.box(x0, x1, y, y + 0.03, -0.075, -0.045, IRON);
    if (!low)
      b.detail(() => {
        for (let x = x0 + 0.06; x < x1; x += 0.12) g.box(x - 0.012, x + 0.012, 0, GREEN.railing, -0.072, -0.048, IRON);
      });
  }
  for (const k of [-1, 1]) {
    const px = f + k * (GREEN.gate + 0.06);
    g.box(px - 0.06, px + 0.06, 0, GREEN.railing + 0.12, -0.12, 0, BRICK);
    g.box(px - 0.08, px + 0.08, GREEN.railing + 0.12, GREEN.railing + 0.16, -0.14, 0.02, COPING);
    // (each gate's leaf swung open, in against the railing)
    const hx = f + k * (GREEN.gate - 0.02);
    g.box(hx - 0.012, hx + 0.012, 0.06, GREEN.railing - 0.02, -0.55, -0.15, IRON);
  }
  // (the low wall at the back with its coping, open on the way out)
  for (const [a, c] of greenBack(s)) {
    const [x0, x1] = [Math.min(a[0], c[0]), Math.max(a[0], c[0])];
    g.box(x0, x1, 0, GREEN.backWall, -d + 0.06, -d + 0.2, BRICK);
    g.box(x0 - 0.02, x1 + 0.02, GREEN.backWall, GREEN.backWall + 0.05, -d + 0.04, -d + 0.22, COPING);
  }
  // (the benches facing the street)
  for (const [bx, bv] of GREEN.benches) {
    g.box(bx - 0.5, bx + 0.5, 0.2, 0.24, bv - 0.16, bv + 0.14, WOOD);
    g.box(bx - 0.5, bx + 0.5, 0.26, 0.44, bv - 0.18, bv - 0.15, WOOD);
    for (const lx of [-0.42, 0.42]) g.box(bx + lx - 0.03, bx + lx + 0.03, 0, 0.44, bv - 0.17, bv + 0.12, IRON);
  }
  // (the planters: brick, soil, a shrub and flowers)
  for (const [px, pv] of GREEN.planters) {
    g.box(px - 0.55, px + 0.55, 0, 0.35, pv - 0.3, pv + 0.3, BRICK);
    g.box(px - 0.5, px + 0.5, 0.35, 0.36, pv - 0.25, pv + 0.25, SOIL_BED);
    g.put(new THREE.IcosahedronGeometry(0.22, low ? 0 : 1).scale(1.4, 0.8, 0.9).translate(px, 0.48, pv), SHRUB);
    if (!low)
      b.detail(() => {
        for (let i = 0; i < 7; i++) g.put(new THREE.IcosahedronGeometry(0.045, 0).translate(px - 0.42 + i * 0.14, 0.4, pv + 0.18 * (i % 2 ? 1 : -1)), FLOWERS[i % FLOWERS.length]);
      });
  }
  // (the bin by the benches; the trees)
  g.put(new THREE.CylinderGeometry(0.12, 0.11, 0.41, 10).translate(GREEN.bin[0], 0.205, GREEN.bin[1]), BIN_GREEN);
  g.put(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 10).translate(GREEN.bin[0], 0.43, GREEN.bin[1]), IRON);
  GREEN.trees.forEach(([tx, tv], i) => fruitTree(b, shopPoint(s, tx, tv), 0.3 + i * 0.4, low, false));
}

/** The roller shutters of the shops shut after dark (highroaddress.ts `LATE` stay open): one mesh, out of the ink
 * (drawn, never inked: kit.ts FX), each shutter rolled up into its box by day and down over the shopfront at dusk by
 * its shader (`aTop` its top: every vertex drawn up to it by day), its slats and frame painted in it */
let shutterMat: THREE.MeshBasicMaterial | null = null;
/** The shutters' stand-in in the ink pre-pass (`OCC`), rolled down as they are: the displays' outlines hidden behind them */
let shutterOcc: THREE.ShaderMaterial | null = null;
function shutters(): THREE.Mesh | null {
  const pos: number[] = [];
  const uv: number[] = [];
  const tops: number[] = [];
  const idx: number[] = [];
  const v = new THREE.Vector3();
  for (const d of SHOP_DRESS) {
    if (d.late) continue;
    const s = SHOPS.find((q) => q.id === d.id)!;
    const M = frameOf(s);
    const { s0, s1 } = spans(s, d);
    const top = winTop();
    const n = pos.length / 3;
    for (const [x, y, u, t] of [[s0, 0, 0, 0], [s1, 0, 1, 0], [s1, top, 1, 1], [s0, top, 0, 1]]) {
      v.set(x, y, 0.035).applyMatrix4(M);
      pos.push(v.x, v.y, v.z);
      uv.push(u, t);
      tops.push(s.base + top);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aTop', new THREE.Float32BufferAttribute(tops, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  shutterMat ??= (() => {
    const m = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = nightU;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aTop;\nuniform float uNight;\nvarying float vShDepth;\nvarying vec2 vShUv;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float shRoll = smoothstep(0.3, 0.65, uNight);
          transformed.y = aTop - (aTop - transformed.y) * shRoll;
          vShDepth = aTop - transformed.y;
          vShUv = uv;`
        );
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying float vShDepth;\nvarying vec2 vShUv;')
        .replace(
          'vec4 diffuseColor = vec4( diffuse, opacity );',
          `float shSlat = step(0.78, fract(vShDepth * 16.0));
          float shEdge = clamp(step(vShUv.x, 0.012) + step(0.988, vShUv.x) + step(vShUv.y, 0.04), 0.0, 1.0);
          vec3 shC = mix(vec3(0.40, 0.43, 0.50), vec3(0.20, 0.22, 0.27), shSlat);
          shC = mix(shC, vec3(0.035, 0.035, 0.05), shEdge);
          vec4 diffuseColor = vec4(shC * mix(1.0, 0.32, uNight), opacity);`
        );
    };
    m.customProgramCacheKey = () => 'highroad-shutters';
    return m;
  })();
  shutterOcc ??= new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uNight: nightU },
    vertexShader: /* glsl */ `
      attribute float aTop; uniform float uNight; varying vec3 vN;
      void main() {
        vec3 p = position;
        p.y = aTop - (aTop - p.y) * smoothstep(0.3, 0.65, uNight);
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      void main() { vec3 n = gl_FrontFacing ? vN : -vN; gl_FragColor = vec4(n * 0.5 + 0.5, 1.0); }
    `,
  });
  const mesh = new THREE.Mesh(g, shutterMat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  fx(mesh);
  // (after fx(), which leaves a stand-in on the OCC layer as it is)
  const stand = new THREE.Mesh(g, shutterOcc);
  stand.layers.set(OCC);
  stand.castShadow = false;
  mesh.add(stand);
  return mesh;
}
const shopPoint = (s: Shop, x: number, v: number): Pt => [s.at[0] + s.face[1] * x + s.face[0] * v, s.at[1] - s.face[0] * x + s.face[1] * v];

/* ---------- The Brook & Lantern dressed (docs/pub-plan.md, the owner's ask, 2026-12-05; the data is pubdress.ts) ---------- */

const ETCHED = neon('#efe4c8', 0.62, 0.8);
const FANLIGHT = neon('#ffd99a', 0.3, 1.3);
const PUB_DOOR = toon('#1c2f25');
const LEAD = toon('#2a2622');
const BULB = neon('#ffd98a', 0.35, 1.9);
const BEER = toon('#d99a2b');

/** Its front: the painted front round its openings, each window's etched lower half and leaded panes over, the room
 * through them (up close: the bar, the drinkers), its door set back with its glass, fanlight and step */
function pubFront(b: Batch, k: Kit, s: Shop, low: boolean) {
  const w = s.w / 2;
  const F = PUB_FRONT;
  const R = F.recess;
  const paint = paintOf(s.colour);
  const foot = HEIGHT.shop - 0.3;
  const [y0, y1] = F.winY;
  const [d, h] = [F.door, F.doorHalf];
  const open: [number, number, number, number][] = [...F.windows.map((x): [number, number, number, number] => [x - F.winW / 2, x + F.winW / 2, y0, y1]), [d - h, d + h, 0, F.fanTop]];
  open.sort((p, q) => p[0] - q[0]);
  let x = -w;
  for (const [a, c, oy0, oy1] of open) {
    k.box(x, a, 0, foot, -R, 0.03, paint);
    if (oy0 > 0) k.box(a, c, 0, oy0, -R, 0.03, paint);
    k.box(a, c, oy1, foot, -R, 0.03, paint);
    x = c;
  }
  k.box(x, w, 0, foot, -R, 0.03, paint);
  // The windows
  F.windows.forEach((m, i) => {
    const [a, c] = [m - F.winW / 2, m + F.winW / 2];
    // (its upper panes open on to the room inside, docs/pub-inside-plan.md: the leads over them; the etched half's
    // glass seen from both sides)
    k.box(a - 0.05, c + 0.05, y0 - 0.04, y0, -R, 0.09, STONE);
    k.pane(a, c, y0, F.etch, -0.06, ETCHED);
    k.put(new THREE.PlaneGeometry(c - a, F.etch - y0).rotateY(Math.PI).translate(m, (y0 + F.etch) / 2, -0.066), ETCHED);
    k.box(a, c, F.etch - 0.02, F.etch + 0.02, -0.09, -0.04, paint);
    k.box(m - 0.025, m + 0.025, y0, y1, -0.09, -0.04, paint);
    if (low) return;
    b.detail(() => {
      // (the leaded panes over the rail; the etched half's border)
      for (let u = a + 0.15; u < c - 0.05; u += 0.15) if (Math.abs(u - m) > 0.05) k.box(u - 0.006, u + 0.006, F.etch + 0.02, y1, -0.056, -0.046, LEAD);
      for (let y = F.etch + 0.13; y < y1 - 0.03; y += 0.13) k.box(a, c, y - 0.006, y + 0.006, -0.056, -0.046, LEAD);
      for (const [p, q] of [[a + 0.06, m - 0.06], [m + 0.06, c - 0.06]]) {
        k.box(p, q, y0 + 0.05, y0 + 0.058, -0.059, -0.054, LEAD);
        k.box(p, q, F.etch - 0.06, F.etch - 0.052, -0.059, -0.054, LEAD);
      }
    });
  });
  // The door: open (docs/pub-inside-plan.md), its leaf swung in against the room's side of its west jamb; the
  // fanlight over it, its frame, the step
  const zi = -F.doorIn;
  openLeaf(k, d - h + 0.05, zi - 0.03, 2 * h - 0.1, 'v', -1);
  k.pane(d - h + 0.05, d + h - 0.05, F.doorH + 0.02, F.fanTop - 0.005, zi + 0.012, FANLIGHT);
  k.box(d - h + 0.05, d + h - 0.05, F.doorH, F.doorH + 0.02, zi - 0.03, zi + 0.025, paint);
  for (const e of [d - h, d + h - 0.05]) k.box(e, e + 0.05, 0, F.fanTop, zi - 0.03, zi + 0.025, paint);
  k.box(d - h - 0.04, d + h + 0.04, 0, 0.04, zi - 0.03, 0.07, STONE);
  if (low) return;
  b.detail(() => {
    for (const t of [-0.6, 0, 0.6]) k.box(d + Math.sin(t) * 0.12 - 0.005, d + Math.sin(t) * 0.12 + 0.005, F.doorH + 0.02, F.fanTop - 0.01, zi + 0.014, zi + 0.02, LEAD);
  });
}
const PAINT_PANEL = toon('#26402f');

/** A door's leaf open, swung in: its hinge at (x, z) in the frame, `w` wide, lying along z (into the room: `dir` -1)
 * or along x (`dir` the way it lies), its panels, glass over its rail and brass handle on both faces */
function openLeaf(k: Kit, x: number, z: number, w: number, run: 'v' | 'x', dir: 1 | -1) {
  const T = 0.035;
  const [x0, x1, z0, z1] = run === 'v' ? [x, x + T, Math.min(z, z + dir * w), Math.max(z, z + dir * w)] : [Math.min(x, x + dir * w), Math.max(x, x + dir * w), z, z + T];
  k.box(x0, x1, 0.04, DOOR_TOP - 0.01, z0, z1, PUB_DOOR);
  // (the glass over its rail and two panels under it, on both faces)
  const [m0, m1] = run === 'v' ? [z0, z1] : [x0, x1];
  const along = (p: number) => m0 + (m1 - m0) * p;
  for (const e of [-0.004, T + 0.004]) {
    const at = (a0: number, a1: number, y0: number, y1: number, mat: THREE.Material) =>
      run === 'v' ? k.box(x + e - 0.002, x + e + 0.002, y0, y1, along(a0), along(a1), mat) : k.box(along(a0), along(a1), y0, y1, z + e - 0.002, z + e + 0.002, mat);
    at(0.18, 0.82, 0.56, 0.9, FANLIGHT);
    at(0.12, 0.46, 0.16, 0.48, PAINT_PANEL);
    at(0.54, 0.88, 0.16, 0.48, PAINT_PANEL);
  }
}
/** The doors' openings' head (a leaf's top), over the floor */
const DOOR_TOP = 0.98;

/** A pane on a side wall (facing +x, or -x at the far side), its middle at v */
const sidePane = (k: Kit, x: number, y0: number, y1: number, v: number, wv: number, m: THREE.Material, out = 1) =>
  k.put(new THREE.PlaneGeometry(wv, y1 - y0).rotateY((out * Math.PI) / 2).translate(x, (y0 + y1) / 2, v), m);
/** A pane on the back wall (facing out of it) */
const backPane = (k: Kit, x: number, y0: number, y1: number, z: number, wx: number, m: THREE.Material) => k.put(new THREE.PlaneGeometry(wx, y1 - y0).rotateY(Math.PI).translate(x, (y0 + y1) / 2, z), m);

/** Its side and back: chimney stacks, barge boards and finials on both gables, the side door on the passage with a lamp
 * over it and its windows, the back door on the terrace between two lanterns and its windows, a down pipe */
function pubSide(b: Batch, k: Kit, s: Shop, low: boolean, top: number, brick: THREE.Material) {
  const w = s.w / 2;
  const d = s.d;
  const floor = HEIGHT.shop;
  const paint = paintOf(s.colour);
  for (const [cx, cz] of CHIMNEYS) {
    const [x0, x1] = cx > 0 ? [w - 0.48, w + 0.04] : [-w - 0.04, -w + 0.48];
    k.box(x0, x1, top, top + 1.55, cz - 0.35, cz + 0.35, brick);
    k.box(x0 - 0.04, x1 + 0.04, top + 1.55, top + 1.62, cz - 0.39, cz + 0.39, COPING);
    if (!low) b.detail(() => [-0.15, 0.15].forEach((dz) => k.put(new THREE.CylinderGeometry(0.06, 0.07, 0.24, 6).translate((x0 + x1) / 2, top + 1.74, cz + dz), CHIMNEY_POT)));
  }
  // (the barge boards up both gables' edges, a finial at each apex)
  const L = Math.hypot(w + 0.08, 2.2);
  const ang = Math.atan2(2.2, w + 0.08);
  for (const z of [0.23, -d - 0.23]) {
    for (const sx of [-1, 1]) k.put(new THREE.BoxGeometry(L, 0.14, 0.05).rotateZ(sx < 0 ? ang : -ang).translate((sx * (w + 0.08)) / 2, top + 1.1, z), CREAM);
    k.put(new THREE.CylinderGeometry(0.025, 0.035, 0.3, 6).translate(0, top + 2.35, z), CREAM);
    if (!low) b.detail(() => k.put(new THREE.IcosahedronGeometry(0.05, 0).translate(0, top + 2.53, z), BRASS_HR));
  }
  // The side door on the passage, its frame, fanlight, step and the lamp over it
  const sd = SIDE_DOOR;
  // (open, docs/pub-inside-plan.md: swung in against the room's side of the wall, toward the front)
  openLeaf(k, w - PUB_SHELL.wall - 0.035, sd.v + sd.half - 0.02, 2 * sd.half - 0.04, 'x', -1);
  k.box(w, w + 0.05, 0.98, 1.08, sd.v - sd.half - 0.05, sd.v + sd.half + 0.05, paint);
  for (const e of [sd.v - sd.half - 0.05, sd.v + sd.half]) k.box(w, w + 0.05, 0, 0.98, e, e + 0.05, paint);
  sidePane(k, w + 0.056, 1.0, 1.06, sd.v, sd.half * 2, FANLIGHT);
  k.box(w, w + 0.2, 0, 0.04, sd.v - sd.half - 0.05, sd.v + sd.half + 0.05, STONE);
  k.box(w, w + 0.1, 1.26, 1.28, sd.v - 0.01, sd.v + 0.01, IRON);
  k.box(w + 0.06, w + 0.14, 1.12, 1.26, sd.v - 0.05, sd.v + 0.05, LANTERN);
  // (its windows down that side, lit or not)
  for (const v of SIDE_WINDOWS.ground) {
    sidePane(k, w + 0.012, 0.4, 1.0, v, 0.7, GLASS_LIT);
    k.box(w, w + 0.07, 0.36, 0.4, v - 0.4, v + 0.4, STONE);
  }
  for (const v of SIDE_WINDOWS.upper) {
    sidePane(k, w + 0.012, floor + 0.25, floor + 0.87, v, 0.7, pick(s, v * 3) < 0.5 ? GLASS_LIT : GLASS_DARK);
    k.box(w, w + 0.07, floor + 0.21, floor + 0.25, v - 0.4, v + 0.4, STONE);
  }
  // The back door on the terrace, a lantern either side; the back windows; a down pipe at the corner
  const bd = BACK_DOOR;
  // (open: swung in along the room's side of its west jamb)
  openLeaf(k, bd.x - bd.half + 0.02, -d + PUB_SHELL.wall, 2 * bd.half - 0.04, 'v', 1);
  k.box(bd.x - bd.half - 0.05, bd.x + bd.half + 0.05, 0.98, 1.06, -d - 0.05, -d, paint);
  for (const e of [bd.x - bd.half - 0.05, bd.x + bd.half]) k.box(e, e + 0.05, 0, 0.98, -d - 0.05, -d, paint);
  k.box(bd.x - bd.half - 0.05, bd.x + bd.half + 0.05, 0, 0.04, -d - 0.2, -d, STONE);
  for (const sx of [-1, 1]) k.box(bd.x + sx * 0.55 - 0.05, bd.x + sx * 0.55 + 0.05, 1.1, 1.24, -d - 0.12, -d - 0.02, LANTERN);
  for (const x of BACK_WINDOWS) {
    backPane(k, x, 0.4, 1.0, -d - 0.012, 0.7, GLASS_LIT);
    k.box(x - 0.4, x + 0.4, 0.36, 0.4, -d - 0.07, -d, STONE);
    backPane(k, x, floor + 0.25, floor + 0.87, -d - 0.012, 0.7, pick(s, x * 7) < 0.45 ? GLASS_LIT : GLASS_DARK);
    k.box(x - 0.4, x + 0.4, floor + 0.21, floor + 0.25, -d - 0.07, -d, STONE);
  }
  k.box(w - 0.12, w - 0.05, 0, top + 0.02, -d - 0.07, -d - 0.005, DARK);
}

/** A thin rod from p to q (in a kit's frame: x, y, z) */
function rod(put: (g: THREE.BufferGeometry, m: THREE.Material) => void, p: THREE.Vector3, q: THREE.Vector3, r: number, m: THREE.Material) {
  const dir = q.clone().sub(p);
  const g = new THREE.CylinderGeometry(r, r, dir.length(), 3);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  put(g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), m);
}

/** The beer garden and its passage (on the ground, lifted with it): grass, the paved passage and terrace, the walls,
 * piers and open gates, the hedge, the tables (two under parasols), the posts and the festoons strung from the pub's
 * walls to them, the barrels and the cellar's hatch, the planters by the back door, the bin */
function drawYard(b: Batch, low: boolean) {
  const g = groundKit(b, PUB);
  const W = PUB.w / 2;
  const D = PUB.d;
  const Y = YARD;
  const lift = 0.008;
  const pave = lift + 0.006;
  const [pa, pc] = [W + 0.02, Y.passage + Y.paving];
  // (the grass: the side yard, the garden behind; the paving over it: the passage and its turn out to Bell Street, the
  // terrace behind the pub and the path from it to the back gate)
  g.box(W + 0.02, Y.side - 0.06, 0, lift, Y.end + 0.04, Y.front - 0.02, GRASS);
  g.box(Y.west + 0.06, Y.east - 0.06, 0, lift, Y.back + 0.06, -D, GRASS);
  const turn: [number, number] = [Y.bellGate - Y.gate - 0.15, Y.bellGate + Y.gate + 0.15];
  g.box(pa, pc, 0, pave, turn[0], Y.front - 0.02, PAVING);
  g.box(pc, Y.side - 0.06, 0, pave, turn[0], turn[1], PAVING);
  g.box(Y.west + 0.06, Y.east - 0.06, 0, pave, Y.terrace[1], -D, PAVING);
  g.box(Y.backGate - Y.gate - 0.1, Y.backGate + Y.gate + 0.1, 0, pave, Y.back + 0.06, Y.terrace[1], PAVING);
  // The walls (each corner the run along x's), their coping; the piers and the gates' leaves swung open
  const xRuns = yardWalls().filter(([a, c]) => a[1] === c[1]);
  const ends = xRuns.flatMap(([a, c]) => [a, c]);
  for (const [a, c] of yardWalls()) {
    if (a[1] === c[1]) {
      const [x0, x1] = [Math.min(a[0], c[0]), Math.max(a[0], c[0])];
      g.box(x0 - 0.07, x1 + 0.07, 0, Y.wall, a[1] - 0.07, a[1] + 0.07, BRICK);
      g.box(x0 - 0.09, x1 + 0.09, Y.wall, Y.wall + 0.05, a[1] - 0.09, a[1] + 0.09, COPING);
    } else {
      const trim = (p: Pt) => (ends.some((e) => e[0] === p[0] && e[1] === p[1]) ? 0.09 : 0);
      const [lo, hi] = a[1] < c[1] ? [a, c] : [c, a];
      g.box(a[0] - 0.07, a[0] + 0.07, 0, Y.wall, lo[1] + trim(lo), hi[1] - trim(hi), BRICK);
      g.box(a[0] - 0.09, a[0] + 0.09, Y.wall, Y.wall + 0.05, lo[1] + trim(lo), hi[1] - trim(hi), COPING);
    }
  }
  for (const [x, v] of PIERS) {
    g.box(x - 0.07, x + 0.07, 0, Y.pier, v - 0.07, v + 0.07, BRICK);
    g.box(x - 0.09, x + 0.09, Y.pier, Y.pier + 0.05, v - 0.09, v + 0.09, COPING);
  }
  for (const gt of GATES)
    for (const sx of [-1, 1]) {
      const [o0, o1] = [Math.min(gt.inward * 0.1, gt.inward * 0.5), Math.max(gt.inward * 0.1, gt.inward * 0.5)];
      if (gt.run === 'x') {
        const hx = gt.x + sx * (Y.gate - 0.04);
        g.box(hx - 0.012, hx + 0.012, 0.05, Y.wall - 0.02, gt.v + o0, gt.v + o1, IRON);
      } else {
        const hv = gt.v + sx * (Y.gate - 0.04);
        g.box(gt.x + o0, gt.x + o1, 0.05, Y.wall - 0.02, hv - 0.012, hv + 0.012, IRON);
      }
    }
  // (the hedge inside Bell Street's wall along the side yard)
  const hx = Y.side - 0.06 - Y.hedgeDepth / 2;
  g.box(hx - Y.hedgeDepth / 2, hx + Y.hedgeDepth / 2, 0, 0.55, Y.hedge[1], Y.hedge[0], SHRUB);
  if (!low)
    b.detail(() => {
      for (let v = Y.hedge[0] - 0.25; v > Y.hedge[1] + 0.2; v -= 0.45) g.put(new THREE.IcosahedronGeometry(0.24, 0).scale(0.9, 0.5, 1.1).translate(hx, 0.55, v), SHRUB);
    });
  // The tables, two under parasols, a pint or two on some
  for (const t of TABLES) {
    const onX = t.run === 'x';
    const tb = (a0: number, a1: number, y0: number, y1: number, o0: number, o1: number, m: THREE.Material) =>
      onX ? g.box(t.x + a0, t.x + a1, y0, y1, t.v + o0, t.v + o1, m) : g.box(t.x + o0, t.x + o1, y0, y1, t.v + a0, t.v + a1, m);
    const L = TABLE.len / 2;
    tb(-L, L, TABLE.top - 0.03, TABLE.top, -0.18, 0.18, WOOD);
    for (const k2 of [-1, 1]) tb(-L, L, TABLE.bench - 0.03, TABLE.bench, k2 * 0.3 - 0.07, k2 * 0.3 + 0.07, WOOD);
    for (const e of [-L + 0.1, L - 0.1]) {
      tb(e - 0.02, e + 0.02, 0, TABLE.top - 0.03, -0.03, 0.03, DARK_WOOD);
      tb(e - 0.02, e + 0.02, TABLE.bench - 0.06, TABLE.bench - 0.03, -0.36, 0.36, DARK_WOOD);
      for (const k2 of [-1, 1]) tb(e - 0.02, e + 0.02, 0, TABLE.bench - 0.06, k2 * 0.3 - 0.02, k2 * 0.3 + 0.02, DARK_WOOD);
    }
    if (t.parasol) {
      g.put(new THREE.CylinderGeometry(0.015, 0.015, PARASOL.h - TABLE.top, 6).translate(t.x, (PARASOL.h + TABLE.top) / 2, t.v), CREAM);
      g.put(new THREE.ConeGeometry(PARASOL.r, 0.17, 8).translate(t.x, PARASOL.h - 0.085, t.v), paintOf(PUB.colour));
      g.put(new THREE.CylinderGeometry(PARASOL.r + 0.005, PARASOL.r + 0.005, 0.04, 8, 1, true).translate(t.x, PARASOL.h - 0.19, t.v), CREAM);
    }
    if (!low && pick(PUB, t.x + t.v) < 0.7)
      b.detail(() => {
        for (const o of [-0.22, 0.18]) {
          const [px, pv] = onX ? [t.x + o, t.v + 0.06] : [t.x + 0.06, t.v + o];
          g.put(new THREE.CylinderGeometry(0.022, 0.018, 0.07, 8).translate(px, TABLE.top + 0.035, pv), BEER);
          g.put(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 8).translate(px, TABLE.top + 0.076, pv), CREAM);
        }
      });
  }
  // The posts and the festoons strung from the pub's walls to them: the wires up close, the bulbs (lit at night)
  for (const [x, v] of POSTS) {
    g.box(x - 0.03, x + 0.03, 0, POST_H + 0.06, v - 0.03, v + 0.03, DARK_WOOD);
    g.box(x - 0.045, x + 0.045, POST_H + 0.06, POST_H + 0.08, v - 0.045, v + 0.045, DARK_WOOD);
  }
  const P = (q: [number, number, number]) => new THREE.Vector3(q[0], q[2], q[1]);
  for (const r of FESTOONS) {
    for (const [x, v, y] of bulbs(r, low ? 0.84 : 0.42)) g.put(new THREE.IcosahedronGeometry(0.028, 0).translate(x, y - 0.035, v), BULB);
    if (!low)
      b.detail(() => {
        const n = 10;
        for (let i = 0; i < n; i++) rod(g.put, P(along(r, i / n)), P(along(r, (i + 1) / n)), 0.005, IRON);
      });
  }
  // The barrels against the side wall, the cellar's hatch in the passage
  for (const [x, v] of BARRELS) {
    g.put(new THREE.CylinderGeometry(BARREL.r, BARREL.r * 0.92, BARREL.h, 10).translate(x, BARREL.h / 2, v), DARK_WOOD);
    if (!low) b.detail(() => [0.06, BARREL.h - 0.06].forEach((y) => g.put(new THREE.CylinderGeometry(BARREL.r + 0.006, BARREL.r + 0.006, 0.02, 10, 1, true).translate(x, y, v), METAL)));
  }
  g.box(HATCH.x[0], HATCH.x[1], 0, pave + 0.008, HATCH.v[1], HATCH.v[0], METAL);
  if (!low) b.detail(() => g.box((HATCH.x[0] + HATCH.x[1]) / 2 - 0.01, (HATCH.x[0] + HATCH.x[1]) / 2 + 0.01, pave + 0.008, pave + 0.014, HATCH.v[1], HATCH.v[0], DARK));
  // The planters by the back door; the bin by the back gate
  for (const [px, pv] of PLANTERS) {
    g.box(px - 0.3, px + 0.3, 0, 0.32, pv - 0.16, pv + 0.16, BRICK);
    g.box(px - 0.26, px + 0.26, 0.32, 0.33, pv - 0.12, pv + 0.12, SOIL_BED);
    g.put(new THREE.IcosahedronGeometry(0.16, low ? 0 : 1).scale(1.4, 0.8, 0.8).translate(px, 0.42, pv), SHRUB);
    if (!low) b.detail(() => [0, 1, 2, 3].forEach((i) => g.put(new THREE.IcosahedronGeometry(0.04, 0).translate(px - 0.2 + i * 0.13, 0.38, pv + 0.1 * (i % 2 ? 1 : -1)), FLOWERS[i % FLOWERS.length])));
  }
  g.put(new THREE.CylinderGeometry(0.12, 0.11, 0.41, 10).translate(BIN[0], 0.205, BIN[1]), BIN_GREEN);
  g.put(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 10).translate(BIN[0], 0.43, BIN[1]), IRON);
}

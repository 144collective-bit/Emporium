/*
 * Palm Court and Starlight Mall on screen (docs/mall-plan.md; the numbers are
 * mall.ts), a district loaded as you approach (`LAZY_DISTRICTS` id `mall` in
 * districts.ts); the site worker loads it too. A modern mall and lifestyle
 * centre (the owner's call): white and grey cladding, glass curtain walls in
 * black steel, timber soffits, stone paving, warm white light; every name
 * made up, from one sign atlas. The paint and the surfaces are mallkit.ts's.
 *
 * - **Palm Court** (sites): Paradise Cinema (a dark clad box, a
 *   double-height glazed lobby, poster lightboxes), the water feature with
 *   its steel ring and benches; the wing round them, indoors since the joined
 *   mall's Phase 3, is courtinside3d.ts's (its rows, vault, entrances, and
 *   inside the shopfronts on both floors, galleries, bridges, food hall).
 * - **Starlight Mall** (sites): the hall's curtain wall between clad piers,
 *   the entrance's dark feature wall with the mall's name and its star, the
 *   cantilevered canopy with a timber soffit, the doors open behind bollards;
 *   the glass vault and the rooftop plant; Maxwell's (light panels, black fins,
 *   a glazed ground floor) and Bright & Co. (dark panels, a double-height glass
 *   front, a timber band), each with its loading dock at the back; the totem,
 *   the bus shelter, the forecourt's paving, planters and pay stations; the
 *   loop, its zebras, the car park's islands with trolley shelters, the
 *   multi-storey behind perforated metal screens.
 * - **On the main thread:** the parked cars and the cabs.
 */
import * as THREE from 'three';
import { Batch, canvasTex, fx, lit, siteMat, toon } from './kit';
import type { Tick } from './world';
import { site } from './tilework';
import { NS_ROADS } from './layout';
import { parkedCars, type CarId } from './cars';
import { TAXI_YELLOW } from './kerbside';
import { FILMS } from './uptownsites';
import {
  ASPHALT,
  CHARCOAL,
  CLAD,
  CLAD_DARK,
  CONCRETE,
  CURTAIN,
  DARK,
  GLASS,
  GOLD,
  GREY,
  LED,
  LIGHT,
  MID,
  PAINT,
  PANEL,
  PAVING,
  PERF,
  SHRUB,
  SOIL,
  SPRAY,
  STEEL,
  STONE,
  TEAL_LED,
  TIMBER,
  WATER,
  WHITE,
  WOOD,
  Y,
  box,
  cyl,
  face,
  flat,
  glassZ,
  planter,
  signAtlas,
} from './mallkit';
import {
  ANCHORS,
  BAY,
  BAYS,
  BENCHES,
  CINEMA,
  FOUNTAIN,
  HALL,
  ISLANDS,
  islandTrees,
  ISLAND_WALK,
  FIT,
  LOOP,
  LOOP_ZEBRA,
  TOWER_ZEBRA,
  MALL_BLOCK,
  MALL_NAME,
  MSCP,
  MSCP_CARS,
  MSCP_YARD,
  PARKED,
  PAY_STATIONS,
  PLANTER,
  PLANTERS,
  PORCH,
  PYLON,
  RANK_CABS,
  SHELTER,
  SHOPS,
  SHOP_NAMES,
  ZEBRA,
  type Rect,
} from './mall';
import { BOLLARD, BOLLARDS, CORRIDOR_Z, DOOR, WALL, WALLS } from './mallinside';
import { registerInside } from './mallinside3d';
import { BOARD, CORRIDOR_H, KIOSK, L1 } from './malllink';
import { registerLink } from './malllink3d';
import { registerCourt } from './courtinside3d';
import { ANCHOR_PLANT, HALL_PLANT } from './mallroofs';
import { registerRoofs } from './mallroofs3d';
import { COVER, PLANT, ROAD } from './palette';

export const SELF = import.meta.url;

/* ---------- Signs ---------- */

/**
 * The outside's signs (4 x 8, full): the shops, the anchors, the cinema, the mall, the court, and the rest; and the
 * Skywalk's (malllink3d.ts): the café the pavilion moved to its kiosk, the platform floor's board
 */
const CELLS = [...SHOP_NAMES.map((s) => s.name).filter((n) => n === KIOSK.name || SHOPS.some((s) => s.name === n)), ...ANCHORS.map((a) => a.name), CINEMA.name, 'NOW SHOWING', MALL_NAME, 'PALM COURT', 'TAXI', 'BUS', 'P', 'ENTRANCE', BOARD.text];
/** Charcoal letters on white for the rendered and timber shops' signs and Bright & Co. (on its dark panels) */
const LIGHT_SIGNS = new Set([...SHOPS.filter((s) => s.style === 'render' || s.style === 'timber').map((s) => s.name), ANCHORS[1].name]);
const sign = signAtlas('mall-signs', CELLS, LIGHT_SIGNS);

/** The cinema's poster lightboxes: made-up films, four to a row, two rows */
const POSTERS = siteMat(
  'mall-posters',
  lit(
    new THREE.MeshBasicMaterial({
      map: canvasTex(512, 512, (c) => {
        const tops = ['#1f3b57', '#5a2a3c', '#2d4a3a', '#3d2f5c', '#5c3b1f', '#1f4d4f'];
        const marks = ['#f2c12e', '#e4775a', '#9fd3c7', '#c9b6f2', '#f0a14a', '#7fd0e0'];
        FILMS.forEach((name, k) => {
          const [x, y] = [(k % 4) * 128, Math.floor(k / 4) * 256];
          const g = c.createLinearGradient(0, y, 0, y + 256);
          g.addColorStop(0, tops[k % tops.length]);
          g.addColorStop(1, '#111216');
          c.fillStyle = g;
          c.fillRect(x + 4, y + 4, 120, 248);
          // (one bold shape: a disc, a slash or a band)
          c.fillStyle = marks[k % marks.length];
          if (k % 3 === 0) {
            c.beginPath();
            c.arc(x + 64, y + 96, 34, 0, Math.PI * 2);
            c.fill();
          } else if (k % 3 === 1) {
            c.beginPath();
            c.moveTo(x + 24, y + 150);
            c.lineTo(x + 104, y + 40);
            c.lineTo(x + 112, y + 52);
            c.lineTo(x + 32, y + 162);
            c.fill();
          } else c.fillRect(x + 4, y + 84, 120, 22);
          c.fillStyle = '#ffffff';
          c.textAlign = 'center';
          c.font = '700 15px Inter, "Helvetica Neue", Arial, sans-serif';
          const [a, ...rest] = name.split(' ');
          c.fillText(a, x + 64, y + 196);
          c.fillText(rest.join(' '), x + 64, y + 216);
        });
      }),
    }),
    0.95,
    1.15
  )
);
function poster(b: Batch, k: number, x: number, y: number, z: number, ry: number) {
  const g = new THREE.PlaneGeometry(1.1, 2.2);
  const uv = g.attributes.uv;
  const [u0, v1] = [(k % 4) / 4 + 0.004, 1 - Math.floor(k / 4) / 2 - 0.004];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (0.25 - 0.008), v1 - (1 - uv.getY(i)) * (0.5 - 0.008));
  b.add(g.rotateY(ry).translate(x, y, z), POSTERS);
}
/** The totem's faces: the mall's star and name on a white panel, its tenants on charcoal strips under it */
const TOTEM = siteMat(
  'mall-totem',
  lit(
    new THREE.MeshBasicMaterial({
      map: canvasTex(128, 512, (c) => {
        c.fillStyle = '#26282c';
        c.fillRect(0, 0, 128, 512);
        c.fillStyle = '#f1f1ee';
        c.fillRect(8, 8, 112, 150);
        // (the star)
        c.fillStyle = '#d9a94a';
        c.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          const r = k % 2 ? 11 : 26;
          c.lineTo(64 + Math.cos(a) * r, 52 + Math.sin(a) * r);
        }
        c.fill();
        c.fillStyle = '#26282c';
        c.textAlign = 'center';
        c.font = '700 21px Inter, "Helvetica Neue", Arial, sans-serif';
        c.fillText('STARLIGHT', 64, 112);
        c.font = '600 18px Inter, "Helvetica Neue", Arial, sans-serif';
        c.fillText('MALL', 64, 138);
        const tenants = ["MAXWELL'S", 'BRIGHT & CO.', 'FOOD COURT', 'CINEMA', 'PALM COURT'];
        tenants.forEach((t, i) => {
          const y = 176 + i * 62;
          c.fillStyle = '#3a3d42';
          c.fillRect(8, y, 112, 54);
          c.fillStyle = '#fff3df';
          c.font = '600 14px Inter, "Helvetica Neue", Arial, sans-serif';
          c.fillText(t, 64, y + 32);
        });
      }),
    }),
    0.95,
    1.2
  )
);

/* ---------- Helpers ---------- */

/** The islands' grass, hedges, grasses, flowers, and the EV bays' paint */
const LAWN = toon(COVER.island);
const HEDGE = toon('#2f6430');
/** The islands' beds: a low ground cover (J19) */
const COVER_PLANT = toon(PLANT.shrubDark);
const GRASS = toon(COVER.dry);
const FLOWERS = [toon('#e58fb3'), toon('#f3f1ea'), toon('#9d7ad6'), toon('#f2c14e')];
const EV_GREEN = toon('#3f8f5a');

const PX: [number, number] = [1, 0];
const NX: [number, number] = [-1, 0];
const PZ: [number, number] = [0, 1];
const NZ: [number, number] = [0, -1];
/** A ceiling or soffit facing down at y (a surface laid on in world units keeps its pattern) */
function under(b: Batch, x0: number, z0: number, x1: number, z1: number, y: number, mat: THREE.Material) {
  const rep = mat.userData.worldUV as [number, number] | undefined;
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  if (rep) {
    const uv = g.attributes.uv;
    const pos = g.attributes.position;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, pos.getX(k) / rep[0], pos.getZ(k) / rep[1]);
  }
  b.add(g, mat);
}
/** Rooftop plant: an air handler (a box, seen from afar so its patch of roof isn't bare; its fan grille near only)
 * and a louvred screen beside it (near only) */
function plant(b: Batch, x: number, z: number, y: number) {
  box(b, x - 1, y, z - 0.6, x + 1, y + 0.9, z + 0.6, GREY);
  b.detail(() => {
    for (const dx of [-0.5, 0.5]) b.add(new THREE.CircleGeometry(0.32, 12).rotateX(-Math.PI / 2).translate(x + dx, y + 0.905, z), STEEL);
    for (let i = 0; i < 6; i++) box(b, x + 1.3 + i * 0.25, y, z - 0.7, x + 1.36 + i * 0.25, y + 1.1, z + 0.7, MID);
  });
}
/** A parapet's metal coping round a roof (x0, z0, x1, z1) at its top y */
function coping(b: Batch, x0: number, z0: number, x1: number, z1: number, y: number) {
  const t = 0.12;
  box(b, x0 - 0.04, y, z0 - 0.04, x1 + 0.04, y + t, z0 + 0.25, MID);
  box(b, x0 - 0.04, y, z1 - 0.25, x1 + 0.04, y + t, z1 + 0.04, MID);
  box(b, x0 - 0.04, y, z0 + 0.25, x0 + 0.25, y + t, z1 - 0.25, MID);
  box(b, x1 - 0.25, y, z0 + 0.25, x1 + 0.04, y + t, z1 - 0.25, MID);
}

/* ---------- Palm Court ---------- */

function centre(b: Batch) {
  // The water feature: a round pool in a stone rim, a steel ring standing in it, jets round it
  const { x, z, r } = FOUNTAIN;
  cyl(b, r, 0.45, x, Y, z, STONE, 32);
  box(b, x - r + 0.05, Y + 0.45, z - 0.02, x + r - 0.05, Y + 0.46, z + 0.02, STONE);
  b.add(new THREE.CircleGeometry(r - 0.2, 32).rotateX(-Math.PI / 2).translate(x, Y + 0.38, z), WATER);
  box(b, x - 0.3, Y + 0.3, z - 0.3, x + 0.3, Y + 0.55, z + 0.3, CHARCOAL);
  b.add(new THREE.TorusGeometry(0.95, 0.09, 8, 32).translate(x, Y + 1.5, z), LIGHT);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    b.add(new THREE.CylinderGeometry(0.014, 0.035, 1.0, 5, 1, true).translate(0, 0.5, 0).rotateZ(0.35).rotateY(-a).translate(x + Math.cos(a) * (r - 0.6), Y + 0.38, z + Math.sin(a) * (r - 0.6)), SPRAY);
  }
  b.add(new THREE.TorusGeometry(r - 0.02, 0.025, 4, 40).rotateX(Math.PI / 2).translate(x, Y + 0.47, z), LED);
  // Benches: timber slats on concrete plinths
  for (const s of BENCHES) {
    for (const sd of [-1, 1]) box(b, s.x + sd * 0.85 - 0.18, Y, s.z - 0.25, s.x + sd * 0.85 + 0.18, Y + FIT.seat - 0.06, s.z + 0.25, CONCRETE);
    box(b, s.x - 1.15, Y + FIT.seat - 0.06, s.z - 0.28, s.x + 1.15, Y + FIT.seat, s.z + 0.28, WOOD);
  }
}

function cinema(b: Batch) {
  const [x0, z0, x1, z1] = CINEMA.rect;
  const xm = (x0 + x1) / 2;
  const h = CINEMA.h;
  box(b, x0, Y, z0, x1, Y + h, z1, CHARCOAL);
  coping(b, x0, z0, x1, z1, Y + h);
  for (const [ax, az, bx, bz, n] of [
    [x0, z0, x1, z0, NZ],
    [x0, z0, x0, z1, NX],
    [x1, z0, x1, z1, PX],
  ] as const)
    face(b, CLAD_DARK, ax, az, bx, bz, Y, Y + h, n as [number, number]);
  // The front: dark panels either side, the double-height glazed lobby, the canopy over its doors
  face(b, CLAD_DARK, x0, z1, xm - 7, z1, Y, Y + h, PZ);
  face(b, CLAD_DARK, xm + 7, z1, x1, z1, Y, Y + h, PZ);
  face(b, CLAD_DARK, xm - 7, z1, xm + 7, z1, Y + 6.2, Y + h, PZ);
  face(b, CURTAIN, xm - 7, z1, xm + 7, z1, Y, Y + 6.2, PZ);
  for (let x = xm - 7; x <= xm + 7.01; x += 3.5) box(b, x - 0.06, Y, z1, x + 0.06, Y + 6.2, z1 + 0.25, STEEL);
  glassZ(b, z1 + 0.25, 1, xm - 3, xm + 3, Y, Y + 2.6, GLASS);
  // (no canopy since Palm Court was enclosed: the food hall's terrace runs across over its doors, courtinside3d.ts)
  // The name in lit letters on the band over the glass; NOW SHOWING over the canopy
  sign(b, CINEMA.name, xm, Y + 7.4, z1 + 0.03, 12, 1.1, 0);
  // (over its doors upstairs, on the food hall's terrace since Palm Court was enclosed)
  sign(b, 'NOW SHOWING', xm, Y + 6.45, z1 + 0.03, 4.6, 0.55, 0);
  // Poster lightboxes either side of the lobby
  for (let k = 0; k < FILMS.length; k++) {
    const side = k < 3 ? -1 : 1;
    const x = xm + side * (8.4 + (k % 3) * 1.9);
    box(b, x - 0.68, Y + 0.6, z1, x + 0.68, Y + 3.3, z1 + 0.12, STEEL);
    poster(b, k, x, Y + 1.95, z1 + 0.13, 0);
  }
}

/* ---------- Starlight Mall ---------- */

function anchor(b: Batch, k: number) {
  const a = ANCHORS[k];
  const [x0, z0, x1, z1] = a.rect;
  const xm = (x0 + x1) / 2;
  const h = a.h;
  const dark = a.wall === 'dark';
  const clad = dark ? CLAD_DARK : CLAD;
  // (Bright & Co.'s upper floor has the Skywalk's corridor through it, malllink.ts: the store round it)
  const [c0, c1] = CORRIDOR_Z;
  const [lo, hi] = [L1, L1 + CORRIDOR_H];
  if (k) {
    box(b, x0, Y, z0, x1, Y + h, c0, CHARCOAL);
    box(b, x0, Y, c1, x1, Y + h, z1, CHARCOAL);
    box(b, x0, Y, c0, x1, lo, c1, CHARCOAL);
    box(b, x0, hi, c0, x1, Y + h, c1, CHARCOAL);
  } else box(b, x0, Y, z0, x1, Y + h, z1, LIGHT);
  coping(b, x0, z0, x1, z1, Y + h);
  // (where mallroofs.ts keeps its solar arrays clear of)
  for (const [px, pz] of ANCHOR_PLANT[k]) plant(b, px, pz, Y + h);
  // The sides: panels all round (above the hall on its inner side), its avenue side with its name
  const outer = k ? x1 : x0;
  const on: [number, number] = k ? PX : NX;
  if (k) {
    // (its avenue side: open at the corridor, where the Skywalk's bridge meets it; its name north of the bridge)
    face(b, clad, outer, z0, outer, c0, Y, Y + h, on);
    face(b, clad, outer, c1, outer, z1, Y, Y + h, on);
    face(b, clad, outer, c0, outer, c1, Y, lo, on);
    face(b, clad, outer, c0, outer, c1, hi, Y + h, on);
  } else face(b, clad, outer, z0, outer, z1, Y, Y + h, on);
  face(b, clad, k ? x0 : x1, z0, k ? x0 : x1, z1, Y + HALL.h, Y + h, k ? NX : PX);
  sign(b, a.name, outer + on[0] * 0.03, Y + h - 1.4, k ? z0 + 6.5 : (z0 + z1) / 2 + 4, 9, 0.95, on[0] * (Math.PI / 2));
  face(b, CURTAIN, outer, (z0 + z1) / 2 - 8, outer, (z0 + z1) / 2 - 4.8, Y + 0.6, Y + h - 0.8, on, 0.014);
  // The back: panels, the loading dock (two roller doors, bumpers, a canopy)
  face(b, clad, x0, z0, x1, z0, Y, Y + h, NZ);
  for (const dx of [-3.4, 0.6]) {
    box(b, xm + dx, Y, z0 - 0.05, xm + dx + 2.8, Y + 3.2, z0, GREY);
    b.detail(() => {
      for (let y = 0.3; y < 3.1; y += 0.3) box(b, xm + dx, Y + y, z0 - 0.07, xm + dx + 2.8, Y + y + 0.03, z0 - 0.05, MID);
      for (const bx of [xm + dx + 0.2, xm + dx + 2.4]) box(b, bx, Y + 0.6, z0 - 0.25, bx + 0.2, Y + 1.1, z0, DARK);
    });
  }
  box(b, xm - 4, Y + 3.5, z0 - 1.6, xm + 4, Y + 3.7, z0, STEEL);
  // The front
  if (!dark) {
    // Maxwell's: light panels, a glazed ground floor in a black frame, black fins upstairs either side of its name
    face(b, CLAD, x0, z1, x1, z1, Y + 3.9, Y + h, PZ);
    glassZ(b, z1, 1, x0 + 0.5, x1 - 0.5, Y + 0.15, Y + 3.5);
    box(b, x0 + 0.3, Y + 3.5, z1, x1 - 0.3, Y + 3.9, z1 + 0.12, STEEL);
    for (const x of [x0 + 0.3, xm - 3.05, xm + 2.95, x1 - 0.4]) box(b, x, Y, z1, x + 0.1, Y + 3.5, z1 + 0.1, STEEL);
    for (let x = x0 + 0.8; x < x1 - 0.5; x += 0.9) if (Math.abs(x - xm) > 5) box(b, x, Y + 4.2, z1, x + 0.08, Y + h - 0.3, z1 + 0.35, STEEL);
    box(b, xm - 4.8, Y + 4.6, z1, xm + 4.8, Y + 6.4, z1 + 0.1, CHARCOAL);
    sign(b, a.name, xm, Y + 5.5, z1 + 0.11, 8.8, 1.05, 0);
    glassZ(b, z1 + 0.13, 1, xm - 2.8, xm + 2.8, Y, Y + 3.0, GLASS);
    box(b, xm - 3.4, Y + 3.3, z1, xm + 3.4, Y + 3.5, z1 + 1.8, STEEL);
    box(b, xm - 3.4, Y + 3.32, z1 + 1.78, xm + 3.4, Y + 3.38, z1 + 1.82, LED);
  } else {
    // Bright & Co.: dark panels, a double-height glass front in the middle under a timber band, its name on a white panel
    face(b, CLAD_DARK, x0, z1, xm - 4.5, z1, Y, Y + h, PZ);
    face(b, CLAD_DARK, xm + 4.5, z1, x1, z1, Y, Y + h, PZ);
    face(b, CURTAIN, xm - 4.5, z1, xm + 4.5, z1, Y, Y + h - 1.4, PZ);
    face(b, TIMBER, xm - 4.5, z1, xm + 4.5, z1, Y + h - 1.4, Y + h, PZ);
    for (let x = xm - 4.5; x <= xm + 4.51; x += 1.5) box(b, x - 0.05, Y, z1, x + 0.05, Y + h - 1.4, z1 + 0.22, STEEL);
    sign(b, a.name, xm, Y + h - 0.7, z1 + 0.03, 6.4, 0.85, 0);
    for (const sx of [x0 + 0.6, xm + 5.1]) glassZ(b, z1, 1, sx, sx + (xm - 4.5 - x0 - 1.2), Y + 0.15, Y + 3.0);
    glassZ(b, z1 + 0.23, 1, xm - 2.5, xm + 2.5, Y, Y + 3.0, GLASS);
    box(b, xm - 5, Y + 3.4, z1, xm + 5, Y + 3.6, z1 + 2, STEEL);
    under(b, xm - 5, z1, xm + 5, z1 + 2, Y + 3.395, TIMBER);
    box(b, xm - 5, Y + 3.42, z1 + 1.98, xm + 5, Y + 3.48, z1 + 2.02, LED);
  }
}

function hall(b: Batch) {
  const [x0, z0, x1, z1] = HALL.rect;
  const h = HALL.h;
  // Its walls (hollow: mallinside3d.ts draws inside), open at the doors behind the porch, a wall over them; the east
  // wall open on the upper floor where the Skywalk's corridor goes through (malllink.ts)
  for (const [a0, c0, a1, c1] of WALLS) box(b, a0, Y, c0, a1, Y + h, c1, LIGHT);
  box(b, x1 - WALL, Y, CORRIDOR_Z[0], x1, L1, CORRIDOR_Z[1], LIGHT);
  box(b, x1 - WALL, L1 + CORRIDOR_H, CORRIDOR_Z[0], x1, Y + h, CORRIDOR_Z[1], LIGHT);
  box(b, DOOR.x0, Y + DOOR.h, z1 - WALL, DOOR.x1, Y + h, z1, LIGHT);
  // The front: clad piers at the ends, the curtain wall between, a floor band across it, a dark band at the top
  const [p0, p1] = [x0 + 2.2, x1 - 2.2];
  face(b, CLAD, x0, z1, p0, z1, Y, Y + h, PZ);
  face(b, CLAD, p1, z1, x1, z1, Y, Y + h, PZ);
  face(b, CURTAIN, p0, z1, DOOR.x0, z1, Y, Y + h - 0.9, PZ);
  face(b, CURTAIN, DOOR.x1, z1, p1, z1, Y, Y + h - 0.9, PZ);
  face(b, CURTAIN, DOOR.x0, z1, DOOR.x1, z1, Y + DOOR.h, Y + h - 0.9, PZ);
  face(b, CLAD_DARK, p0, z1, p1, z1, Y + h - 0.9, Y + h, PZ, 0.02);
  box(b, p0, Y + 3.0, z1, p1, Y + 3.45, z1 + 0.06, LIGHT);
  b.detail(() => {
    for (let x = p0 + 3.2; x < p1 - 0.5; x += 3.2) if (x < DOOR.x0 - 0.2 || x > DOOR.x1 + 0.2) box(b, x - 0.04, Y, z1, x + 0.04, Y + h - 0.9, z1 + 0.22, STEEL);
  });
  // The back: panels, a service door
  face(b, CLAD, x0, z0, x1, z0, Y, Y + h, NZ);
  box(b, (x0 + x1) / 2 - 0.7, Y, z0 - 0.04, (x0 + x1) / 2 + 0.7, Y + 2.3, z0, MID);
  // The roof: a membrane round the skylight's opening, the coping, the plant
  const zc = (z0 + z1) / 2;
  const [vx0, vx1, vz0, vz1] = [x0 + 3.5, x1 - 3.5, zc - 4.2, zc + 4.2];
  const [i0, j0, i1, j1] = [x0 + WALL, z0 + WALL, x1 - WALL, z1 - WALL];
  for (const [a0, c0, a1, c1] of [
    [i0, j0, i1, vz0],
    [i0, vz1, i1, j1],
    [i0, vz0, vx0, vz1],
    [vx1, vz0, i1, vz1],
  ])
    box(b, a0, Y + h - 0.25, c0, a1, Y + h - 0.006, c1, GREY);
  coping(b, x0, z0, x1, z1, Y + h);
  for (const [px, pz] of HALL_PLANT) plant(b, px, pz, Y + h);
  // The skylight: a glass vault over the opening on a grey curb, black steel ribs over it
  for (const [a0, c0, a1, c1] of [
    [vx0 - 0.5, vz0 - 0.4, vx1 + 0.5, vz0],
    [vx0 - 0.5, vz1, vx1 + 0.5, vz1 + 0.4],
    [vx0 - 0.5, vz0, vx0, vz1],
    [vx1, vz0, vx1 + 0.5, vz1],
  ])
    box(b, a0, Y + h, c0, a1, Y + h + 0.5, c1, GREY);
  const vault = new THREE.CylinderGeometry(4.2, 4.2, vx1 - vx0, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.45, 1);
  b.add(vault.translate((x0 + x1) / 2, Y + h + 0.5, zc), GLASS);
  for (let x = vx0; x <= vx1 + 0.01; x += (vx1 - vx0) / 6) {
    const ribs: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const t = (k / 10) * Math.PI;
      ribs.push(new THREE.Vector3(x, Y + h + 0.5 + Math.sin(t) * 4.2 * 0.45 + 0.03, zc + Math.cos(t) * 4.2));
    }
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribs), 12, 0.05, 4, false), STEEL);
  }
  box(b, vx0, Y + h + 0.5 + 4.2 * 0.45, zc - 0.05, vx1, Y + h + 0.5 + 4.2 * 0.45 + 0.08, zc + 0.05, STEEL);
  for (const x of [vx0, vx1]) b.add(new THREE.CircleGeometry(4.2, 16, 0, Math.PI).scale(1, 0.45, 1).rotateY(Math.PI / 2).translate(x, Y + h + 0.5, zc), GLASS);
}

function porch(b: Batch) {
  const [x0, z0, x1, z1] = PORCH.rect;
  const xm = (x0 + x1) / 2;
  // The entrance's feature wall over the porch: dark panels standing proud, the mall's name, its gold star
  const [fx0, fx1] = [x0 - 0.5, x1 + 0.5];
  box(b, fx0, Y + 4.6, z0, fx1, Y + 8, z0 + 0.3, CHARCOAL);
  face(b, CLAD_DARK, fx0, z0 + 0.3, fx1, z0 + 0.3, Y + 4.6, Y + 8, PZ);
  coping(b, fx0, z0, fx1, z0 + 0.3, Y + 8);
  sign(b, MALL_NAME, xm + 0.6, Y + 6.3, z0 + 0.32, 8, 0.95, 0);
  const star = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + Math.PI / 2;
    const r = k % 2 ? 0.2 : 0.48;
    if (k) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  b.add(new THREE.ExtrudeGeometry(star, { depth: 0.08, bevelEnabled: false }).translate(xm - 4.3, Y + 6.3, z0 + 0.3), GOLD);
  box(b, fx0, Y + 7.3, z0 + 0.3, fx1, Y + 7.36, z0 + 0.34, LED);
  // The cantilevered canopy: white edges, a timber soffit with downlights, a LED line along its front; two black columns
  box(b, x0 - 1, Y + PORCH.h, z0, x1 + 1, Y + PORCH.h + 0.35, z1, WHITE);
  under(b, x0 - 1, z0, x1 + 1, z1, Y + PORCH.h - 0.005, TIMBER);
  box(b, x0 - 1, Y + PORCH.h + 0.05, z1, x1 + 1, Y + PORCH.h + 0.12, z1 + 0.04, LED);
  for (const x of [x0 + 0.2, x1 - 0.2]) cyl(b, 0.16, PORCH.h, x, Y, z1 - 0.2, STEEL, 12);
  b.detail(() => {
    for (let x = x0; x <= x1; x += 2.5) b.add(new THREE.CircleGeometry(0.14, 10).rotateX(Math.PI / 2).translate(x, Y + PORCH.h - 0.012, (z0 + z1) / 2), PANEL);
  });
  // The doors, open: a black frame, the glass leaves slid aside, ENTRANCE over them
  box(b, DOOR.x0 - 0.15, Y, z0, DOOR.x0, Y + DOOR.h + 0.15, z0 + 0.08, STEEL);
  box(b, DOOR.x1, Y, z0, DOOR.x1 + 0.15, Y + DOOR.h + 0.15, z0 + 0.08, STEEL);
  box(b, DOOR.x0 - 0.15, Y + DOOR.h, z0, DOOR.x1 + 0.15, Y + DOOR.h + 0.15, z0 + 0.08, STEEL);
  for (const [a, c] of [
    [DOOR.x0, DOOR.x0 + 1.1],
    [DOOR.x1 - 1.1, DOOR.x1],
  ])
    b.add(new THREE.PlaneGeometry(c - a, DOOR.h - 0.1).translate((a + c) / 2, Y + DOOR.h / 2, z0 - 0.12), GLASS);
  sign(b, 'ENTRANCE', xm, Y + DOOR.h + 0.45, z0 + 0.03, 2.2, 0.42, 0);
  // The bollards across the doors: brushed steel, a LED ring near the top
  for (const [bx, bz] of BOLLARDS) {
    cyl(b, BOLLARD, 0.48, bx, Y, bz, GREY, 12);
    cyl(b, BOLLARD + 0.006, 0.04, bx, Y + 0.38, bz, LED, 12);
  }
}

function forecourt(b: Batch) {
  // Paving along the front and in front of the hall, the planters (their trees are the city's), the pay stations, bike racks
  flat(b, MALL_BLOCK[0], ANCHORS[0].rect[3], MALL_BLOCK[2], MALL_BLOCK[3] - 0.05, Y + 0.006, PAVING, 12);
  flat(b, ANCHORS[0].rect[2], HALL.rect[3], ANCHORS[1].rect[0], ANCHORS[0].rect[3], Y + 0.006, PAVING, 12);
  for (const [x, z] of PLANTERS) planter(b, x, z, Y, PLANTER, 0.55);
  for (const [x, z] of PAY_STATIONS) {
    box(b, x - 0.25, Y, z - 0.18, x + 0.25, Y + 0.85, z + 0.18, STEEL);
    box(b, x - 0.18, Y + 0.5, z + 0.18, x + 0.18, Y + 0.75, z + 0.2, PANEL);
    sign(b, 'P', x, Y + 1.0, z + 0.02, 0.24, 0.24, 0);
    box(b, x - 0.08, Y + 0.85, z - 0.01, x + 0.08, Y + 1.12, z + 0.01, STEEL);
  }
  b.detail(() => {
    for (let i = 0; i < 4; i++) {
      const x = PORCH.rect[0] - 6.5 + i * 0.8;
      const z = MALL_BLOCK[3] - 1.3;
      b.add(new THREE.TorusGeometry(0.32, 0.025, 4, 12, Math.PI).translate(x, Y + 0.02, z), STEEL);
    }
  });
}

function pylon(b: Batch) {
  const { x, z, w, d, h } = PYLON;
  box(b, x - w / 2 - 0.2, Y, z - d / 2 - 0.2, x + w / 2 + 0.2, Y + 0.4, z + d / 2 + 0.2, STONE);
  box(b, x - w / 2, Y + 0.4, z - d / 2, x + w / 2, Y + h, z + d / 2, CHARCOAL);
  for (const s of [-1, 1]) b.add(new THREE.PlaneGeometry(w - 0.2, h - 1.2).rotateY(s === 1 ? 0 : Math.PI).translate(x, Y + 0.4 + (h - 0.4) / 2 + 0.2, z + s * (d / 2 + 0.01)), TOTEM);
  for (const sx of [-1, 1]) box(b, x + sx * (w / 2) - 0.02, Y + 0.4, z - d / 2 - 0.02, x + sx * (w / 2) + 0.02, Y + h, z + d / 2 + 0.02, LED);
  box(b, x - w / 2 - 0.05, Y + h, z - d / 2 - 0.05, x + w / 2 + 0.05, Y + h + 0.12, z + d / 2 + 0.05, MID);
}

function shelter(b: Batch) {
  const [x0, z0, x1, z1] = SHELTER;
  // A black steel frame, glass back and roof, a timber bench, a lit ad panel at its end, the BUS sign on a post
  const top = Y + FIT.door + 0.1;
  for (const x of [x0, x1 - 0.08]) box(b, x, Y, z0, x + 0.08, top, z1, STEEL);
  b.add(new THREE.PlaneGeometry(x1 - x0, top - Y - 0.2).translate((x0 + x1) / 2, (Y + top) / 2, z0 + 0.04), GLASS);
  box(b, x0 - 0.1, top, z0 - 0.1, x1 + 0.1, top + 0.08, z1 + 0.15, STEEL);
  box(b, x0 + 0.2, Y + FIT.seat - 0.06, z0 + 0.1, x1 - 0.2, Y + FIT.seat, z0 + 0.45, WOOD);
  box(b, x1 - 0.06, Y + 0.2, z0 + 0.1, x1 - 0.02, top - 0.15, z1 - 0.1, PANEL);
  box(b, x1 + 0.3, Y, z1 - 0.05, x1 + 0.38, top + 0.15, z1 + 0.03, STEEL);
  sign(b, 'BUS', x1 + 0.34, top + 0.3, z1 + 0.04, 0.6, 0.3, 0);
}

/* ---------- The loop, the car parks ---------- */

const ROAD_Y = 0.036;
const PAINT_Y = 0.046;
const NS0 = NS_ROADS[0];
const NS3 = NS_ROADS[NS_ROADS.length - 1];

/** A zebra across a north-south avenue at z */
function zebraOver(b: Batch, road: { c: number; half: number }, at: { z: number; half: number }) {
  for (let x = road.c - road.half + 0.3; x < road.c + road.half - 0.2; x += 0.85) b.add(new THREE.PlaneGeometry(0.45, at.half * 2).rotateX(-Math.PI / 2).translate(x + 0.22, PAINT_Y, at.z), PAINT);
}

function loopRoad(b: Batch) {
  const { zN, zS, xE, half } = LOOP;
  const xw = NS0.c + NS0.half;
  flat(b, xw, zN - half, xE + half, zN + half, ROAD_Y, ASPHALT);
  flat(b, xw, zS - half, xE + half, zS + half, ROAD_Y, ASPHALT);
  flat(b, xE - half, zN + half, xE + half, zS - half, ROAD_Y, ASPHALT);
  b.detail(() => {
    // A dashed white centre line round it (two-way)
    for (let x = xw + 1; x < xE - half - 0.4; x += 1.3) for (const z of [zN, zS]) if (Math.abs(x - LOOP_ZEBRA.x) > LOOP_ZEBRA.half + 0.4) box(b, x, PAINT_Y - 0.002, z - 0.04, x + 0.6, PAINT_Y, z + 0.04, PAINT);
    for (let z = zN + half + 0.6; z < zS - half - 0.4; z += 1.3) box(b, xE - 0.04, PAINT_Y - 0.002, z, xE + 0.04, PAINT_Y, z + 0.6, PAINT);
    // The zebras: over the north avenue from Uptown North's square, and over the loop from the car park to the porch
    zebraOver(b, NS0, TOWER_ZEBRA);
    for (let z = zN - half + 0.2; z < zN + half - 0.2; z += 0.85) b.add(new THREE.PlaneGeometry(LOOP_ZEBRA.half * 2, 0.45).rotateX(-Math.PI / 2).translate(LOOP_ZEBRA.x, PAINT_Y, z + 0.22), PAINT);
  });
}

/**
 * A car park island: a granite kerb round a lawn, a paved walk down the middle with low light bollards at its
 * ends, either side a bed of mulch with a clipped hedge along the bays, flowering shrubs, grasses and a boulder
 * round the trees (the city's, mall.ts `islandTrees()`); every other island has EV chargers at its ends with
 * their bays painted green, the rest a trolley shelter.
 */
function island(b: Batch, [ix0, iz0, ix1, iz1]: Rect, i: number, low: boolean) {
  const xm = (ix0 + ix1) / 2;
  const zm = (iz0 + iz1) / 2;
  const top = Y + 0.22;
  const hw = ISLAND_WALK / 2;
  box(b, ix0, Y, iz0, ix1, top, iz1, STONE);
  b.add(new THREE.PlaneGeometry(ix1 - ix0 - 0.3, iz1 - iz0 - 0.3).rotateX(-Math.PI / 2).translate(xm, top + 0.006, zm), LAWN);
  // The walk: paving across, a dark granite edge either side
  flat(b, xm - hw, iz0 + 0.02, xm + hw, iz1 - 0.02, top + 0.012, PAVING);
  for (const s of [-1, 1]) box(b, xm + s * hw - 0.06, top, iz0 + 0.02, xm + s * hw + 0.06, top + 0.03, iz1 - 0.02, CHARCOAL);
  // The beds either side: mulch round the trees
  const half = (ix1 - ix0) / 2;
  const bedW = half - hw - 1.3;
  for (const s of [-1, 1]) {
    const bx = xm + s * (hw + 0.5 + bedW / 2);
    // (the improvement loop's J19: from the air the beds read as bare brown soil) The bed a low ground cover, mulch
    // left only in a ring round each tree
    b.add(new THREE.PlaneGeometry(bedW, iz1 - iz0 - 1.6).rotateX(-Math.PI / 2).translate(bx, top + 0.01, zm), COVER_PLANT);
    for (const [tx, tz] of islandTrees([ix0, iz0, ix1, iz1])) if (Math.sign(tx - xm) === s) b.add(new THREE.CircleGeometry(0.9, 12).rotateX(-Math.PI / 2).translate(tx, top + 0.016, tz), SOIL);
  }
  // (J19) The clipped hedge along the bays at each end, drawn at every distance: it frames the island from the air
  for (const s of [-1, 1]) {
    const edge = s === -1 ? ix0 : ix1;
    const cuts = i % 2 === 0 ? [iz0 + 2, iz1 - 2] : [];
    let z0h = iz0 + 0.5;
    for (const c of [...cuts, iz1 - 0.5 + 0.45]) {
      const z1h = c - 0.45;
      if (z1h - z0h > 0.3) box(b, Math.min(edge - s * 0.75, edge - s * 0.3), top, z0h, Math.max(edge - s * 0.75, edge - s * 0.3), top + 0.6, z1h, HEDGE);
      z0h = c + 0.45;
    }
  }
  b.detail(() => {
    // Light bollards at the walk's ends (not on phones)
    if (!low) for (const z of [iz0 + 0.35, iz1 - 0.35])
      for (const s of [-1, 1]) {
        cyl(b, 0.09, 0.75, xm + s * (hw + 0.2), top, z, STEEL, 8);
        cyl(b, 0.095, 0.08, xm + s * (hw + 0.2), top + 0.6, z, LED, 8);
      }
    for (const s of [-1, 1]) {
      const bx = xm + s * (hw + 0.5 + bedW / 2);
      // flowering shrubs and grasses in drifts along the bed, a boulder
      let k = 0;
      for (let z = iz0 + 1.1; z < iz1 - 1; z += 0.62, k++) {
        const dx = ((k * 7) % 5) / 5 - 0.4;
        const flower = k % 3 === 1;
        b.add(new THREE.IcosahedronGeometry(flower ? 0.24 : 0.3, 0).scale(1, 0.75, 1).translate(bx + dx * bedW * 0.6, top + 0.22, z), flower ? FLOWERS[(i + k + (s > 0 ? 1 : 0)) % FLOWERS.length] : SHRUB);
        if (k % 4 === 2) b.add(new THREE.ConeGeometry(0.22, 0.75, 5, 1, true).translate(bx - dx * bedW * 0.5, top + 0.37, z + 0.25), GRASS);
      }
      b.add(new THREE.DodecahedronGeometry(0.32, 0).scale(1.3, 0.7, 1).translate(bx + s * bedW * 0.25, top + 0.12, zm), CONCRETE);
    }
    if (i % 2 === 0) {
      // EV chargers at both ends of both rows, facing the end bays, those bays painted green
      for (const s of [-1, 1])
        for (const zr of [iz0 + 2, iz1 - 2]) {
          const edge = s === -1 ? ix0 : ix1;
          const cx = edge - s * 0.45;
          box(b, cx - 0.14, top, zr - 0.2, cx + 0.14, top + 1.35, zr + 0.2, WHITE);
          box(b, cx + s * 0.14, top + 0.75, zr - 0.13, cx + s * 0.15, top + 1.15, zr + 0.13, PANEL);
          box(b, cx + s * 0.145, top + 1.2, zr - 0.15, cx + s * 0.155, top + 1.28, zr + 0.15, TEAL_LED);
          box(b, cx - 0.16, top + 1.35, zr - 0.22, cx + 0.16, top + 1.4, zr + 0.22, CHARCOAL);
          // the cable coiled on its hook
          b.add(new THREE.TorusGeometry(0.12, 0.022, 4, 10).rotateY(Math.PI / 2).translate(cx + s * 0.16, top + 0.55, zr), DARK);
          const bay = BAYS.find((q) => Math.abs(q.z - zr) < 0.05 && Math.abs(q.x - (edge + s * (BAY.w / 2 + 0.15))) < 0.3);
          if (bay) b.add(new THREE.PlaneGeometry(BAY.w - 0.2, BAY.d - 0.3).rotateX(-Math.PI / 2).translate(bay.x, Y + 0.01, bay.z), EV_GREEN);
        }
    } else {
      // a trolley shelter on the lawn by the walk: a steel frame, a glass roof, the trolleys
      const [sx, sz] = [xm + hw + 1.3, zm];
      for (const dz of [-1, 1]) box(b, sx - 0.65, top, sz + dz * 1.1 - 0.04, sx - 0.57, top + 1.8, sz + dz * 1.1 + 0.04, STEEL);
      box(b, sx - 0.75, top + 1.8, sz - 1.25, sx + 0.75, top + 1.86, sz + 1.25, STEEL);
      b.add(new THREE.PlaneGeometry(1.5, 2.5).rotateX(-Math.PI / 2).translate(sx, top + 1.87, sz), GLASS);
      for (let t = 0; t < 4; t++) box(b, sx - 0.3, top + 0.08, sz - 0.8 + t * 0.4, sx + 0.3, top + 0.8, sz - 0.62 + t * 0.4, GREY);
    }
  });
}

function carPark(b: Batch, x0: number, x1: number, low: boolean) {
  // Asphalt over the car park in this stretch, the bays' lines, the islands (a kerb, planting, a trolley shelter on some)
  const [, cz0, , cz1] = [0, BAYS[0].z - BAY.d / 2 - 0.4, 0, BAYS[BAYS.length - 1].z + BAY.d / 2 + 0.4];
  flat(b, x0, cz0, x1, cz1, Y + 0.006, ASPHALT, 12);
  b.detail(() => {
    for (const bay of BAYS) {
      if (bay.x < x0 || bay.x >= x1) continue;
      for (const s of [-1, 1]) b.add(new THREE.PlaneGeometry(0.08, BAY.d).rotateX(-Math.PI / 2).translate(bay.x + (s * BAY.w) / 2, Y + 0.012, bay.z), PAINT);
    }
  });
  ISLANDS.forEach((r, i) => {
    const xm = (r[0] + r[2]) / 2;
    if (xm < x0 || xm >= x1) return;
    island(b, r, i, low);
  });
  // The rank's board by its bays
  const cab = RANK_CABS.find((c) => c.x >= x0 && c.x < x1);
  if (cab) {
    const [rx, rz] = [Math.min(...RANK_CABS.map((c) => c.x)) - BAY.w / 2 - 0.3, cab.z - BAY.d / 2 - 0.2];
    box(b, rx - 0.05, Y, rz - 0.05, rx + 0.05, Y + 2.4, rz + 0.05, STEEL);
    sign(b, 'TAXI', rx, Y + 2.25, rz - 0.06, 1, 0.25, Math.PI);
    sign(b, 'TAXI', rx, Y + 2.25, rz + 0.06, 1, 0.25, 0);
  }
}

/** The multi-storey's top deck's wearing course (R1, H4) */
const DECK_TOP = toon(ROAD.asphalt);
function multiStorey(b: Batch) {
  const [x0, z0, x1, z1] = MSCP.rect;
  const { deck, decks } = MSCP;
  const top = Y + deck * (decks + 1);
  // Its decks on columns, a barrier round the roof, perforated metal screens in panels round each level
  for (let d = 1; d <= decks + 1; d++) box(b, x0, Y + d * deck - 0.3, z0, x1, Y + d * deck, z1, CONCRETE);
  box(b, x0, top, z0, x1, top + 0.9, z0 + 0.12, MID);
  box(b, x0, top, z1 - 0.12, x1, top + 0.9, z1, MID);
  box(b, x0, top, z0, x0 + 0.12, top + 0.9, z1, MID);
  box(b, x1 - 0.12, top, z0, x1, top + 0.9, z1, MID);
  for (let x = x0 + 0.2; x < x1; x += (x1 - x0 - 0.6) / 3) for (let z = z0 + 0.2; z < z1; z += (z1 - z0 - 0.6) / 5) box(b, x, Y, z, x + 0.4, top - 0.3, z + 0.4, CONCRETE);
  for (let d = 0; d <= decks; d++) {
    const [ya, yb] = [Y + d * deck + 0.5, Y + (d + 1) * deck - 0.35];
    for (let x = x0 + 0.4; x + 2.4 < x1; x += 3.4) {
      face(b, PERF, x, z1, x + 2.4, z1, ya, yb, PZ, 0.2);
      face(b, PERF, x, z0, x + 2.4, z0, ya, yb, NZ, 0.2);
    }
    for (let z = z0 + 0.4; z + 2.4 < z1; z += 3.4) {
      face(b, PERF, x1, z, x1, z + 2.4, ya, yb, PX, 0.2);
      if (z < z1 - 3.4) face(b, PERF, x0, z, x0, z + 2.4, ya, yb, NX, 0.2);
    }
  }
  // (the improvement loop's R1 sweep, the mall, and the hunt's H4: the top deck no longer a bare beige slab: an
  // asphalt wearing course inside the barrier, its bays' lines as the ground's, a steel cap on the barrier, two lamp
  // posts down its middle; the lines and posts near only)
  box(b, x0 + 0.12, top, z0 + 0.12, x1 - 0.12, top + 0.006, z1 - 0.12, DECK_TOP);
  box(b, x0 - 0.03, top + 0.9, z0 - 0.03, x1 + 0.03, top + 0.95, z0 + 0.15, STEEL);
  box(b, x0 - 0.03, top + 0.9, z1 - 0.15, x1 + 0.03, top + 0.95, z1 + 0.03, STEEL);
  box(b, x0 - 0.03, top + 0.9, z0 + 0.15, x0 + 0.15, top + 0.95, z1 - 0.15, STEEL);
  box(b, x1 - 0.15, top + 0.9, z0 + 0.15, x1 + 0.03, top + 0.95, z1 - 0.15, STEEL);
  b.detail(() => {
    for (const x of [x0 + 0.4, x1 - 4.4]) for (let z = z0 + 0.7; z < z1 - 3.4; z += BAY.w) box(b, x, top + 0.006, z, x + 4, top + 0.012, z + 0.08, PAINT);
    const mx = (x0 + x1) / 2;
    for (const z of [z0 + (z1 - z0) / 3, z0 + (2 * (z1 - z0)) / 3]) {
      box(b, mx - 0.06, top, z - 0.06, mx + 0.06, top + 3.2, z + 0.06, STEEL);
      box(b, mx - 0.5, top + 3.2, z - 0.12, mx + 0.5, top + 3.3, z + 0.12, CHARCOAL);
    }
  });
  // The stair and lift core, glazed, the P sign on it
  const [cx0, cz0, cx1, cz1] = [x0 - 0.3, z1 - 3.2, x0 + 2.4, z1 - 0.2];
  box(b, cx0, Y, cz0, cx1, top + 1.4, cz1, CHARCOAL);
  face(b, CURTAIN, cx0, cz1, cx1, cz1, Y, top + 1.4, PZ);
  face(b, CURTAIN, cx0, cz0, cx0, cz1, Y, top + 1.4, NX);
  coping(b, cx0, cz0, cx1, cz1, top + 1.4);
  box(b, cx0 - 0.04, top + 0.1, cz0 + 0.4, cx0, top + 1.2, cz1 - 0.4, STEEL);
  sign(b, 'P', cx0 - 0.05, top + 0.65, (cz0 + cz1) / 2, 1, 1, -Math.PI / 2);
  // The ground's bays' lines
  b.detail(() => {
    for (const x of [x0 + 0.4, x1 - 4.4]) for (let z = z0 + 0.7; z < z1 - 1; z += BAY.w) box(b, x, Y + 0.004, z, x + 4, Y + 0.01, z + 0.08, PAINT);
  });
}

/**
 * The multi-storey's forecourt (the improvement loop's J19): asphalt, the way in and the way out to its south face with
 * the kerbed island between them, its ticket posts and barriers; motorbike bays and a cycle shelter west of them; a
 * planted verge along the loop. The surfaces, kerbs, verge, island and shelter at every distance (the hunt's aerial
 * views saw the bare slab); the paint, arrows, posts and stands near only
 */
function mscpYard(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = MSCP_YARD.rect;
  const { lanes, gateZ, verge, bikes } = MSCP_YARD;
  const [ax1, az1] = [x1 - verge, z1 - verge];
  flat(b, x0, z0, ax1, az1, Y + 0.006, ASPHALT, 12);
  // The lanes run on through the verge to the loop
  flat(b, lanes[0][0], az1, lanes[1][1], z1, Y + 0.006, ASPHALT, 12);
  // The verge along the loop's south and east legs: a kerb, the low cover, shrubs in a wandering line
  const beds: Rect[] = [
    [x0, az1, lanes[0][0] - 0.4, z1],
    [lanes[1][1] + 0.4, az1, x1, z1],
    [ax1, z0, x1, az1],
  ];
  for (const [bx0, bz0, bx1, bz1] of beds) {
    box(b, bx0, Y, bz0, bx1, Y + 0.14, bz1, STONE);
    b.add(new THREE.PlaneGeometry(bx1 - bx0 - 0.24, bz1 - bz0 - 0.24).rotateX(-Math.PI / 2).translate((bx0 + bx1) / 2, Y + 0.146, (bz0 + bz1) / 2), COVER_PLANT);
    const along = bx1 - bx0 > bz1 - bz0;
    const n = Math.floor((along ? bx1 - bx0 : bz1 - bz0) / 1.1);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const wob = (((k * 7) % 5) / 5 - 0.4) * 0.6;
      const [sx, sz] = along ? [bx0 + t * (bx1 - bx0), (bz0 + bz1) / 2 + wob] : [(bx0 + bx1) / 2 + wob, bz0 + t * (bz1 - bz0)];
      if (MSCP_YARD.trees.some(([tx, tz]) => Math.hypot(tx - sx, tz - sz) < 0.9)) continue;
      const flower = k % 4 === 2;
      b.add(new THREE.IcosahedronGeometry(flower ? 0.26 : 0.36, 0).scale(1, 0.7, 1).translate(sx, Y + 0.3, sz), flower ? FLOWERS[k % FLOWERS.length] : SHRUB);
    }
    for (const [tx, tz] of MSCP_YARD.trees) if (tx > bx0 && tx < bx1 && tz > bz0 && tz < bz1) b.add(new THREE.CircleGeometry(0.7, 12).rotateX(-Math.PI / 2).translate(tx, Y + 0.152, tz), SOIL);
  }
  // The island between the lanes: a kerb, paving, a ticket post and a barrier arm either side
  const [ix0, ix1] = [lanes[0][1] + 0.05, lanes[1][0] - 0.05];
  const [iz0, iz1] = [z0 + 0.6, gateZ + 3];
  box(b, ix0, Y, iz0, ix1, Y + 0.15, iz1, STONE);
  flat(b, ix0 + 0.1, iz0 + 0.1, ix1 - 0.1, iz1 - 0.1, Y + 0.156, PAVING);
  box(b, (ix0 + ix1) / 2 - 0.35, Y + 0.15, gateZ - 0.6, (ix0 + ix1) / 2 + 0.35, Y + 2.3, gateZ + 0.6, CLAD_DARK);
  box(b, (ix0 + ix1) / 2 - 0.45, Y + 2.3, gateZ - 0.75, (ix0 + ix1) / 2 + 0.45, Y + 2.4, gateZ + 0.75, STEEL);
  // The cycle shelter: a mono-pitch steel canopy on posts, its back to the multi-storey's core
  const [cx0, cx1] = bikes;
  const [cz0, cz1] = [z0 + 0.8, z0 + 6.8];
  for (const z of [cz0, cz1]) for (const x of [cx0 + 0.1, cx1 - 0.1]) box(b, x - 0.05, Y, z - 0.05, x + 0.05, Y + 2.2, z + 0.05, STEEL);
  box(b, cx0, Y + 2.2, cz0 - 0.2, cx1, Y + 2.28, cz1 + 0.2, CLAD);
  // The motorbike bays south of it: a pad in a lighter grey
  flat(b, cx0, cz1 + 1, cx1, az1 - 0.6, Y + 0.01, CONCRETE);
  b.detail(() => {
    // The lanes' edge lines, an arrow down each, a stop line at the barriers
    for (const [l0, l1] of lanes) for (const x of [l0 + 0.1, l1 - 0.1]) box(b, x - 0.05, Y + 0.008, z0 + 0.3, x + 0.05, Y + 0.012, z1, PAINT);
    lanes.forEach(([l0, l1], k) => {
      const xm = (l0 + l1) / 2;
      const s = k === 0 ? -1 : 1;
      const zm = gateZ + 7;
      box(b, xm - 0.08, Y + 0.008, zm - 1.6, xm + 0.08, Y + 0.012, zm + 1.6, PAINT);
      const head = new THREE.ConeGeometry(0.5, 1, 3).rotateX((s * Math.PI) / 2).scale(1, 0.01, 1);
      b.add(head.translate(xm, Y + 0.01, zm + s * 2.1), PAINT);
      box(b, l0 + 0.1, Y + 0.008, gateZ + s * 1.2 - 0.1, l1 - 0.1, Y + 0.012, gateZ + s * 1.2 + 0.1, PAINT);
      // the barrier's arm across the lane, its post on the island
      const ax = k === 0 ? ix0 : ix1;
      box(b, ax - 0.12, Y + 0.15, gateZ + s * 0.9 - 0.12, ax + 0.12, Y + 1.1, gateZ + s * 0.9 + 0.12, WHITE);
      box(b, Math.min(ax, k === 0 ? l0 + 0.2 : l1 - 0.2), Y + 0.95, gateZ + s * 0.9 - 0.04, Math.max(ax, k === 0 ? l0 + 0.2 : l1 - 0.2), Y + 1.03, gateZ + s * 0.9 + 0.04, WHITE);
      // the ticket post at the driver's window
      box(b, ax - 0.2, Y + 0.15, gateZ - s * 0.8 - 0.15, ax + 0.2, Y + 1.25, gateZ - s * 0.8 + 0.15, STEEL);
    });
    // The motorbike bays' lines, the cycle stands under the shelter
    for (let z = cz1 + 1; z <= az1 - 0.6; z += 1.2) box(b, cx0, Y + 0.012, z - 0.04, cx1 - 1, Y + 0.016, z + 0.04, PAINT);
    if (!low) for (let z = cz0 + 0.6; z < cz1 - 0.3; z += 0.9) box(b, cx0 + 0.5, Y, z - 0.03, cx0 + 1.4, Y + 0.8, z + 0.03, STEEL);
  });
}

/* ---------- Registering ---------- */

/*
 * Starlight Mall's far form (the improvement loop's exits 8c: from the interchanges, 235 to 300 off, the mall drew each
 * of its fifteen or so materials and their outlines): past the tier's far its buildings are massing in the shared
 * paint, the anchors in their walls' colours with a roof cap (Bright & Co.'s glass front a band), the hall, the porch's
 * canopy, the totem and the forecourt's paving; their detail near only. Nothing of their own to draw far off
 */
const FAR_ROOF = toon('#a9adb4');
const FAR_GLASS = toon('#4b6475');
const FAR_PAVING = toon('#c9c4bb');
const FAR_STEEL = toon('#2b2d33');
function farAnchor(b: Batch, k: number) {
  const a = ANCHORS[k];
  const [x0, z0, x1, z1] = a.rect;
  box(b, x0, Y, z0, x1, Y + a.h, z1, a.wall === 'dark' ? CHARCOAL : LIGHT);
  box(b, x0 + 0.2, Y + a.h + 0.01, z0 + 0.2, x1 - 0.2, Y + a.h + 0.06, z1 - 0.2, FAR_ROOF);
  const xm = (x0 + x1) / 2;
  if (a.wall === 'dark') box(b, xm - 4.5, Y, z1, xm + 4.5, Y + a.h - 1.4, z1 + 0.03, FAR_GLASS);
  else box(b, x0 + 0.5, Y + 0.15, z1, x1 - 0.5, Y + 3.5, z1 + 0.03, FAR_GLASS);
}
function farHall(b: Batch) {
  const [x0, z0, x1, z1] = HALL.rect;
  box(b, x0, Y, z0, x1, Y + HALL.h, z1, LIGHT);
  box(b, x0 + 0.2, Y + HALL.h + 0.01, z0 + 0.2, x1 - 0.2, Y + HALL.h + 0.06, z1 - 0.2, FAR_ROOF);
}
function farPorch(b: Batch) {
  const [x0, z0, x1, z1] = PORCH.rect;
  box(b, x0, Y + PORCH.h - 0.4, z0, x1, Y + PORCH.h, z1, LIGHT);
  box(b, PYLON.x - PYLON.w / 2, Y, PYLON.z - PYLON.d / 2, PYLON.x + PYLON.w / 2, Y + PYLON.h, PYLON.z + PYLON.d / 2, FAR_STEEL);
}
function farForecourt(b: Batch) {
  box(b, MALL_BLOCK[0], Y, HALL.rect[3], MALL_BLOCK[2], Y + 0.004, MALL_BLOCK[3], FAR_PAVING);
}

export function register({ low, scene, tick }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  const build = (draw: (b: Batch, f: Batch) => void, cast = true, far?: (b: Batch) => void) => (into: THREE.Object3D) => {
    const b = new Batch();
    const f = new Batch();
    // (with a far form: everything drawn near only, the far form in its place past the tier's far)
    if (far) {
      f.lod = 'near';
      b.detail(() => draw(b, f), 'near');
      b.detail(() => far(b), 'far');
    } else draw(b, f);
    b.build(into, { cast, receive: true });
    // (what the ink pass mustn't outline, in the FX layer)
    const g = new THREE.Group();
    f.build(g, { cast: false, receive: false });
    fx(g);
    for (const c of [...g.children]) into.add(c);
  };
  // Palm Court: the cinema, the water feature; the wing round them, indoors (courtinside3d.ts)
  site('mall cinema', [CINEMA.rect[0] - 1, CINEMA.rect[1] - 1, CINEMA.rect[2] + 1, CINEMA.rect[3] + 3], build(cinema));
  site('mall fountain', [FOUNTAIN.x - 4, FOUNTAIN.z - 5, FOUNTAIN.x + 4, FOUNTAIN.z + 5], build(centre));
  registerCourt({ build, signs: sign });
  // The roofs dressed: membranes, solar arrays, rooflights, plant (mallroofs3d.ts)
  // (their dressing near only: far off the buildings' far forms carry a roof cap)
  registerRoofs((draw, cast) => build(draw, cast, () => {}));
  // (the zebra over the east ring avenue from its west row's passage to the mall's forecourt)
  site('mall court zebra', [NS3.c - NS3.half, ZEBRA.z - ZEBRA.half, NS3.c + NS3.half, ZEBRA.z + ZEBRA.half], build((b) => b.detail(() => zebraOver(b, NS3, ZEBRA)), false));
  // Starlight Mall: each anchor, the hall, the porch, the forecourt, the totem and the shelter
  ANCHORS.forEach((a, k) => site(`mall anchor ${k}`, [a.rect[0] - 0.5, a.rect[1] - 2, a.rect[2] + 0.5, a.rect[3] + 2], build((b) => anchor(b, k), true, (b) => farAnchor(b, k))));
  // (its shell casts no shadow: inside, the day comes in as through the skylight)
  site('mall hall', [HALL.rect[0], HALL.rect[1], HALL.rect[2], HALL.rect[3] + 0.5], build(hall, false, farHall));
  site('mall porch', [PORCH.rect[0], PORCH.rect[1], PORCH.rect[2], PORCH.rect[3]], build((b) => (porch(b), pylon(b), shelter(b)), true, farPorch));
  site('mall forecourt', [MALL_BLOCK[0], HALL.rect[3], MALL_BLOCK[2], MALL_BLOCK[3]], build(forecourt, false, farForecourt));
  // The loop, the car parks (in pieces), the multi-storey
  site('mall loop', [NS0.c, LOOP.zN - LOOP.half, LOOP.xE + LOOP.half, LOOP.zS + LOOP.half], build(loopRoad, false));
  for (let x = MALL_BLOCK[0]; x < MSCP.rect[0]; x += 18) {
    const x1 = Math.min(MSCP.rect[0], x + 18);
    site(`mall car park ${Math.round(x)}`, [x, LOOP.zN, x1, LOOP.zS], build((b) => carPark(b, x, x1, low), false));
  }
  site('mall multi-storey', MSCP.rect, build(multiStorey));
  site('mall multi-storey yard', MSCP_YARD.rect, build((b) => mscpYard(b, low), false));
  // Inside the hall (step 2: near only)
  registerInside({ low, tick });
  // The Skywalk over the east ring avenue to Palm Court (malllink3d.ts)
  registerLink({ build, signs: sign, scene, tick });
  if (!scene) return;
  // The cabs at the rank, the cars in the car park and on the multi-storey's decks
  type Car = [CarId, number, number, number, string];
  parkedCars(scene, Y, [...RANK_CABS.map((c): Car => ['sedan', c.x, c.z, c.yaw, TAXI_YELLOW]), ...(PARKED as Car[])]);
  for (let d = 0; d <= MSCP.decks; d++) {
    const cars = MSCP_CARS.filter((c) => c[5] === d * MSCP.deck).map(([id, x, z, yaw, colour]): Car => [id as CarId, x, z, yaw, colour]);
    if (cars.length) parkedCars(scene, Y + d * MSCP.deck, cars);
  }
}

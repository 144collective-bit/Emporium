/*
 * Degen's compound, drawn (docs/ends-far-west-plan.md Phase 2; the numbers are home.ts's): a site in the far west's
 * chunk (endsfar3d.ts registers it, in the worker too), on the plot's paving (endsfar3d.ts lays that):
 *
 * - **Done up** (docs/compound-plan.md Phase 1, the owner's pick: made good, with his neon): black steel (the gates,
 *   the canopy, the window frames, the garage's fascia, the workshop's door frame) and his neon, thin magenta tubes
 *   only (along the gates' tops, under the roof's edge on the yard and Close sides, the canopy's lip, the fascia's
 *   foot), all one paint so it costs no draw call of its own; his mark, a D (`mark()`), in neon on the gate pier's
 *   plaque and in stone in the paving before the garage; the yard's bollards with lit caps and the planters by the
 *   front door (home.ts `BOLLARDS`, `PLANTERS`); a hoop on the garage's pier; a pegboard of tools in the garage.
 * - **The wall** round the plot in the estate's brick under a pale coping, a taller pier each side of the gates with
 *   a cap and a small lamp, the black plaque with his D on one; **the gates** (two leaves of black steel, a kick
 *   plate and bars) standing open along the drive's edges, the back gate open against the wall.
 * - **The double garage**, hollow: brick walls, a flat felt roof behind a coping, its two up-and-over doors in the
 *   east wall up under the ceiling (the car and the bike stand inside: garage.ts's home stands), a concrete lintel
 *   over each, the fascia over them with a downlight over each door; inside a strip light, a workbench, shelves, a
 *   pegboard and tyres.
 * - **The house**: a modern villa (docs/house-plan.md Phase 4): pale render over a dark stone base, the roof's edge a
 *   deep white band over timber soffits under a steel coping, the windows deep in white surrounds, the front door in a
 *   stone portal under a canopy with his mark lit on it, the bedroom's glass balcony, a side door onto the lawn; a flat
 *   roof behind the parapet with the terrace's rail, a sofa and a string of lights on it.
 * - **The workshop**: a brick lean-to against the north wall, its roller door half up, a bench and a stack of tyres
 *   seen under it.
 * - **The lawns**: a tree and a bench in the north-west corner, a washing line on the east one; a path of flags
 *   from the front door to the gates' side.
 * - **Inside**: the room on the ground floor, behind the house's own walls: its four walls' inner faces with a
 *   window front and back and the two doors, a laminate floor, the ceiling and its lights, and what stands in it
 *   (home.ts `FURNITURE`). Drawn without shadows and lit from inside (the shared neon paint, `DAY` / `NIGHT`, each
 *   box's faces in three shades), so it's a lit room by day and at night.
 *
 * All in the shared paint (plain colours), the walls, roofs, doors and lawns at every distance, the rest near only;
 * phones leave out the finest (the shelves, the rail's bars, the string lights).
 */
import * as THREE from 'three';
import { Batch, PAL, canvasTex, fx, glowMat, lit, moving, neon, rng, siteMat, toon } from './kit';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CROWD_VIEW } from './character';
import type { Tick } from './world';
import { site } from './tilework';
import { crown, trunk } from './palms3d';
import { SWAY } from './dusk';
import { COVER, KERB, TREE, VERGE } from './palette';
import { glow, METAL } from './infill';
import { SHELF, type TrophySlot, PLUSHIE_LOOKS } from './hometrophies';
import { CUTS, LOOK_FEED, foldedOf, hatsOf, railOf, shoesOf, type Cut } from './garments';
import type { Hat, ShoeStyle } from '../net/profile-data';
import {
  BASE_CEIL, BASE_Y, DEN_CHAIR_SEAT, BOLLARD, BOLLARDS, CEIL, CURTAIN, CABANA, CABANA_H, HELIPAD, CABANA_POSTS, CABANA_SOFA, FIRE_ESCAPE, FOUNTAIN, LOUNGERS, POOL, POOL_EDGE, GATE_LEAF, GATE_LEAF_H, GATEHOUSE, GATEHOUSE_H, PALM_PLANTER, PALMS, YARD_TREE, YARD_TREES, PATH_LIGHT, PATH_LIGHTS, pathStones, KITCHEN, KITCHEN_H, KITCHEN_STOOLS, STOOL, PERGOLA, PERGOLA_POSTS, FIREPIT, FIRE_BENCH, fireBench, FIRE_CHAIR, FIRE_CHAIRS, inHouse, HOME, HOME_LAND, WARDROBE_RECT, HOME_SLAB, PIER, PLANTER_H, PLANTERS, WORKSHOP_BAY, WORKSHOP_BIKE, WORKSHOP_THINGS, ROOF_THINGS, ROOF_Y, ROOM, ROOM_WINDOWS, SHELL, UP_CEIL, UP_Y, WALL, WALL_H, WALL_T,
  HOUSE_GEO, curtainPanels, STAIR, ROOF_STEPS, HATCH, HATCH_KERB, HATCH_WAY, DEN_STEPS, SOFA_CUSHION, LIGHT_SWITCH, homeLights,
} from './home';
import { houseRooms, type BaseThing, type Furniture, type UpThing } from './homerooms';
import { curtains } from './spawn';
import type { Rect } from './endswood';

const { FURNITURE, UPSTAIRS, BASEMENT, DRESS_X, BED_DOOR, BATH_DOOR, BATH_Z, SPLIT_Z, LAND_X, PART, UP_DOORS } = houseRooms(HOUSE_GEO);
/** The dressing room's rails' height (their cap) over the floor */

const S = HOME_SLAB;
/** On the plot: what lies on its ground 24 mm over the slab (the paving is at 6 and its darker courses at 12:
 * endsfar3d.ts; nothing flush), what lies on that 6 more */
const ON = S + 0.024;
const OVER = ON + 0.006;
const COPING = toon('#a9a5ad');
const FELT = toon('#2e2b36');
const JOINT = toon('#6a6772');
const FLAGS = toon(KERB.grit);
const DOOR = toon('#4a3270');
const MAT = toon('#2a2622');
const LINTEL = toon('#8b8791');
const GATE = toon('#24222b');
const GARAGE_FLOOR = '#8a8791';
const GARAGE_CEILING = '#c9c5cc';
const GARAGE_BRICK = '#7a4337';
const BENCH = toon('#7a5a3a');
const TOOLBOX = toon('#b8322c');
const TYRE = toon('#1f1e25');
const LAWN = toon(COVER.lawn);
const TRUNK_M = toon(TREE.trunk);
const CROWN = toon(TREE.crowns[1]);
const SHUTTER = toon('#6f737c');
const DARK = toon('#16151b');
const CHAIR = toon('#3f7f88');
/**
 * Done up (docs/compound-plan.md Phase 1): black steel for the gates, the canopy, the window frames, the garage's
 * fascia and the workshop's door frame; his neon (PulseChain magenta) as thin tubes only (about 36 mm across, so a line holds together from the
 * Close and the terrace, not breaking into dashes), the same paint everywhere
 * so a Batch folds it into its one shared neon; the bollards' caps soft, under the bloom's threshold
 */
const STEEL_BLACK = toon('#17161c');
const HIS_NEON = neon(PAL.magenta, 0.6, 2.4);
const CAP = neon('#fff1d6', 0.4, 1.3);
const PLANTER = toon('#1d1c22');
const SHRUB = toon(VERGE.hedge);
const BACKBOARD = toon('#ecebe6');
const RIM = toon('#e0563a');
const PEGBOARD = toon('#6b5a44');

/**
 * His mark, a D, as neon tubes (`tube`: a stem and a bowl) or laid flat (`tube` 0: a stem and a half ring, `t` wide),
 * `h` tall; built in the letter's own frame (x to its right, y up it, z out of it) and turned into the world by the
 * three directions given, its middle at `at`
 */
function mark(b: Batch, m: THREE.Material, h: number, at: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, out: THREE.Vector3, opts: { tube?: number; t?: number } = {}) {
  const R = h / 2;
  const sx = -R * 0.55;
  const parts: THREE.BufferGeometry[] = [];
  if (opts.tube) {
    parts.push(new THREE.CylinderGeometry(opts.tube, opts.tube, h, 5).translate(sx, 0, 0));
    parts.push(new THREE.TorusGeometry(R, opts.tube, 5, 14, Math.PI).rotateZ(-Math.PI / 2).scale(1.15, 1, 1).translate(sx, 0, 0));
  } else {
    const t = opts.t ?? h * 0.18;
    parts.push(new THREE.PlaneGeometry(t, h).translate(sx + t / 2, 0, 0));
    parts.push(new THREE.RingGeometry(R - t, R, 20, 1, -Math.PI / 2, Math.PI).scale(1.15, 1, 1).translate(sx + t, 0, 0));
  }
  const place = new THREE.Matrix4().makeBasis(right, up, out).setPosition(at);
  for (const g of parts) {
    g.deleteAttribute('uv');
    b.add(g.applyMatrix4(place), m);
  }
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A darker course round a rect's foot, `h` high: four strips a hair proud of the walls (never a slab across the floor) */
function course(b: Batch, [x0, z0, x1, z1]: Rect, h: number, m: THREE.Material) {
  const [P, T] = [0.012, 0.03];
  cube(b, [x0 - P, z0 - P, x1 + P, z0 - P + T], S, S + h, m);
  cube(b, [x0 - P, z1 + P - T, x1 + P, z1 + P], S, S + h, m);
  cube(b, [x0 - P, z0 - P + T, x0 - P + T, z1 + P - T], S, S + h, m);
  cube(b, [x1 + P - T, z0 - P + T, x1 + P, z1 + P - T], S, S + h, m);
}
const cube = (b: Batch, [x0, z0, x1, z1]: Rect, y0: number, y1: number, m: THREE.Material) => b.box(x0, y0, z0, x1 - x0, y1 - y0, z1 - z0, m);
function flat(b: Batch, [x0, z0, x1, z1]: Rect, y: number, m: THREE.Material) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2);
  g.deleteAttribute('uv');
  b.add(g.translate((x0 + x1) / 2, y, (z0 + z1) / 2), m);
}

/** The wall round the plot, the gates' piers and the gates themselves */
function wall(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = HOME.plot;
  const { gates: G, backGate: B } = HOME;
  const runs: Rect[] = [
    [x0, z0, x1, z0 + WALL_T],
    [x0, z1 - WALL_T, x1, z1],
    [x0, z0 + WALL_T, x0 + WALL_T, B.z0],
    [x0, B.z1, x0 + WALL_T, z1 - WALL_T],
    [x1 - WALL_T, z0 + WALL_T, x1, G.z0 - PIER.w],
    [x1 - WALL_T, G.z1 + PIER.w, x1, z1 - WALL_T],
  ];
  // The wall in the loft's black brick under a stone coping (Phase 6b: taller, the kingpin's compound)
  for (const r of runs) {
    cube(b, r, S, S + WALL_H - 0.08, LOFT_BRICK);
    cube(b, [r[0] - 0.03, r[1] - 0.03, r[2] + 0.03, r[3] + 0.03], S + WALL_H - 0.08, S + WALL_H, LOFT_STONE);
  }
  for (const z of [G.z0 - PIER.w, G.z1]) {
    cube(b, [x1 - PIER.w, z, x1, z + PIER.w], S, S + PIER.h - 0.1, LOFT_BRICK);
    cube(b, [x1 - PIER.w - 0.04, z - 0.04, x1 + 0.04, z + PIER.w + 0.04], S + PIER.h - 0.1, S + PIER.h, LOFT_STONE);
  }
  // Over the gates, from pier to pier: a black steel beam and his crest on it facing down the Close, a gold ring
  // round a black disc with his D in neon (at every distance: it's what you see coming down the road)
  {
    const [za, zb] = [G.z0 - PIER.w + 0.05, G.z1 + PIER.w - 0.05];
    const bx = x1 - PIER.w / 2;
    cube(b, [bx - 0.12, za, bx + 0.12, zb], S + PIER.h, S + PIER.h + 0.22, STEEL_BLACK);
    const mz = (G.z0 + G.z1) / 2;
    const cy = S + PIER.h + 0.62;
    const disc = new THREE.CylinderGeometry(0.4, 0.4, 0.05, low ? 16 : 28).rotateZ(Math.PI / 2);
    disc.deleteAttribute('uv');
    b.add(disc.translate(bx, cy, mz), STEEL_BLACK);
    const ring = new THREE.TorusGeometry(0.4, 0.04, 6, low ? 16 : 28).rotateY(Math.PI / 2);
    ring.deleteAttribute('uv');
    b.add(ring.translate(bx, cy, mz), GOLD);
    for (const z of [mz - 0.2, mz + 0.16]) cube(b, [bx - 0.02, z, bx + 0.02, z + 0.04], S + PIER.h + 0.22, cy - 0.38, GOLD);
    mark(b, HIS_NEON, 0.4, V(bx + 0.05, cy, mz + 0.03), V(0, 0, -1), V(0, 1, 0), V(1, 0, 0), { tube: 0.018 });
    // (and on its back, read from the yard)
    mark(b, HIS_NEON, 0.4, V(bx - 0.05, cy, mz - 0.03), V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0), { tube: 0.018 });
  }
  // The gate: one black steel leaf slid open along the inside of the wall north of the gates (home.ts `GATE_LEAF`),
  // on its track: a frame, a solid lower half, bars over it, his neon along the top rail
  {
    const [lx0, lz0, lx1, lz1] = GATE_LEAF;
    const H = GATE_LEAF_H;
    flat(b, [lx0 - 0.02, lz0, lx1 + 0.02, G.z0 - 0.1], OVER, JOINT);
    cube(b, [lx0, lz0, lx1, lz1], S + 0.04, S + 0.1, STEEL_BLACK);
    cube(b, [lx0, lz0, lx1, lz1], S + H - 0.06, S + H, STEEL_BLACK);
    for (const z of [lz0, lz1 - 0.06]) cube(b, [lx0, z, lx1, z + 0.06], S + 0.04, S + H, STEEL_BLACK);
    cube(b, [lx0 + 0.01, lz0 + 0.06, lx1 - 0.01, lz1 - 0.06], S + 0.1, S + 0.8, STEEL_BLACK);
    cube(b, [lx0 + 0.012, lz0 + 0.02, lx1 - 0.012, lz1 - 0.02], S + H, S + H + 0.036, HIS_NEON);
    if (!low) for (let z = lz0 + 0.2; z < lz1 - 0.1; z += 0.16) cube(b, [lx0 + 0.02, z, lx1 - 0.02, z + 0.03], S + 0.8, S + H - 0.06, STEEL_BLACK);
  }
  b.detail(() => {
    // A lamp on each pier, the black plaque with his neon D on the south one, a darker course at the wall's foot
    for (const z of [G.z0 - PIER.w / 2, G.z1 + PIER.w / 2]) b.add(new THREE.SphereGeometry(0.09, 8, 6).translate(x1 - PIER.w / 2, S + PIER.h + 0.09, z), glow(PAL.warm));
    cube(b, [x1 + 0.006, G.z1 + 0.06, x1 + 0.03, G.z1 + PIER.w - 0.06], S + 0.82, S + 1.28, STEEL_BLACK);
    mark(b, HIS_NEON, 0.3, V(x1 + 0.05, S + 1.05, G.z1 + PIER.w / 2 + 0.02), V(0, 0, -1), V(0, 1, 0), V(1, 0, 0), { tube: 0.012 });
    for (const r of runs) course(b, r, 0.14, LOFT_BRICK_DARK);
    // A camera on each pier's outer corner, turned to the lane (looks only)
    for (const z of [G.z0 - PIER.w + 0.05, G.z1 + PIER.w - 0.12]) {
      cube(b, [x1 + 0.004, z, x1 + 0.06, z + 0.07], S + PIER.h - 0.32, S + PIER.h - 0.26, STEEL_BLACK);
      cube(b, [x1 + 0.06, z - 0.02, x1 + 0.22, z + 0.09], S + PIER.h - 0.36, S + PIER.h - 0.24, PALE_CAM);
      b.add(new THREE.SphereGeometry(0.012, 5, 4).translate(x1 + 0.225, S + PIER.h - 0.3, z + 0.035), glow(PAL.red));
    }
    // Lights on the wall's outer faces (the lane's side and the bungalows'), and a small lit cap on its coping, along
    // every run (phones: every other one)
    const every = low ? 6 : 3;
    const lamp = (x: number, z: number, nx: number, nz: number) => {
      cube(b, [x - 0.05 + nx * 0.03, z - 0.05 + nz * 0.03, x + 0.05 + nx * 0.03, z + 0.05 + nz * 0.03], S + WALL_H - 0.42, S + WALL_H - 0.3, STEEL_BLACK);
      b.add(new THREE.SphereGeometry(0.03, 5, 4).translate(x + nx * 0.08, S + WALL_H - 0.38, z + nz * 0.08), glow(PAL.warm));
    };
    for (let z = z0 + 1.5; z < z1 - 1; z += every) if (z < G.z0 - PIER.w - 0.6 || z > G.z1 + PIER.w + 0.6) lamp(x1, z, 1, 0);
    for (let x = x0 + 1.5; x < x1 - 1; x += every) {
      lamp(x, z0, 0, -1);
      lamp(x, z1, 0, 1);
    }
    for (const r of runs) {
      const along = r[2] - r[0] > r[3] - r[1];
      const [a, c] = along ? [r[0], r[2]] : [r[1], r[3]];
      for (let t = a + 1.2; t < c - 0.6; t += every) {
        const [cx, cz] = along ? [t, (r[1] + r[3]) / 2] : [(r[0] + r[2]) / 2, t];
        cube(b, [cx - 0.06, cz - 0.06, cx + 0.06, cz + 0.06], S + WALL_H, S + WALL_H + 0.04, CAP);
      }
    }
    // The back gate, open against the wall inside
    cube(b, [x0 + WALL_T + 0.02, B.z1, x0 + WALL_T + 0.07, B.z1 + 0.95], S + 0.05, S + 1.6, BENCH);
  });
  gatehouse(b, low);
}

/**
 * The gatehouse inside the gates (home.ts `GATEHOUSE`, Phase 6b): black brick under a black steel roof that overhangs
 * it, his neon under the roof's edge, a wide window on the gates (lit at night: `houseLights()`), its door on the yard,
 * a lamp by it, a camera on its corner
 */
function gatehouse(b: Batch, low: boolean) {
  const [gx0, gz0, gx1, gz1] = GATEHOUSE;
  const H = GATEHOUSE_H;
  cube(b, [gx0, gz0, gx1, gz1], S, S + H, LOFT_BRICK);
  cube(b, [gx0 - 0.12, gz0 - 0.12, gx1 + 0.06, gz1 + 0.06], S + H, S + H + 0.1, STEEL_BLACK);
  cube(b, [gx0 - 0.1, gz0 - 0.144, gx1 + 0.02, gz0 - 0.12], S + H + 0.02, S + H + 0.044, HIS_NEON);
  // (the window on the gates, its glass and steel frame; the door on the west, onto the yard)
  const [wa, wb] = [gx0 + 0.2, gx1 - 0.25];
  cube(b, [wa, gz0 - 0.02, wb, gz0 - 0.004], S + 0.6, S + 1.1, LOFT_GLASS);
  for (const [a, c, y0, y1] of [[wa - 0.03, wb + 0.03, 0.57, 0.6], [wa - 0.03, wb + 0.03, 1.1, 1.13], [wa - 0.03, wa, 0.6, 1.1], [wb, wb + 0.03, 0.6, 1.1], [(wa + wb) / 2 - 0.012, (wa + wb) / 2 + 0.012, 0.6, 1.1]] as [number, number, number, number][])
    cube(b, [a, gz0 - 0.034, c, gz0 - 0.004], S + y0, S + y1, STEEL_BLACK);
  cube(b, [gx0 - 0.02, gz0 + 0.45, gx0 - 0.004, gz0 + 0.95], S, S + 1.05, STEEL_BLACK);
  b.detail(() => {
    course(b, GATEHOUSE, 0.12, LOFT_BRICK_DARK);
    b.add(new THREE.SphereGeometry(0.03, 5, 4).translate(gx0 - 0.08, S + 1.1, gz0 + 0.35), glow(PAL.warm));
    cube(b, [gx1 - 0.1, gz0 - 0.08, gx1 + 0.06, gz0 + 0.02], S + H - 0.16, S + H - 0.06, PALE_CAM);
    if (!low) cube(b, [gx0 + 0.3, gz0 + 0.3, gx0 + 0.34, gz0 + 0.34], S + H + 0.1, S + H + 0.5, STEEL_BLACK);
  });
}

/* ---------- The yard as a showpiece (docs/compound-plan.md Phase 6c): the fountain, the palms, the lit lines ---------- */

const WATER = toon('#3a8fd0');
/** The fountain's falling water: a pale blue sheet lit a little at night */
const FALL = neon('#9fe0ff', 0.75, 0.95);
const PALM_TRUNK = toon(TREE.trunk);
const PALM_FRONDS = toon(TREE.crowns[2]);

/** The fountain, the palms in their planters with their uplights, and the two lit lines along the drive's edges */
function showpiece(b: Batch, low: boolean) {
  const { x, z, r, h } = FOUNTAIN;
  const n = low ? 10 : 16;
  const ring = (rr: number, y0: number, y1: number, m: THREE.Material, r1 = rr, open = false) => {
    const g = new THREE.CylinderGeometry(rr, r1, y1 - y0, n, 1, open);
    g.deleteAttribute('uv');
    b.add(g.translate(x, (y0 + y1) / 2, z), m);
  };
  // The basin: a stone rim, the water in it a hair under the rim's top
  ring(r, S, S + h, LOFT_STONE);
  ring(r - 0.08, S + h - 0.06, S + h - 0.04, WATER);
  // The pedestal and its two bowls, the water falling from each in a sheet, a gold finial on top
  ring(0.12, S + h - 0.04, S + 1.0, LOFT_STONE, 0.16);
  ring(0.5, S + 0.62, S + 0.7, LOFT_STONE, 0.3);
  ring(0.46, S + 0.7, S + 0.705, WATER);

  ring(0.28, S + 0.98, S + 1.04, LOFT_STONE, 0.16);
  ring(0.26, S + 1.04, S + 1.045, WATER);
  // (the water falling from each bowl's rim in thin streams round it)
  const streams = (rr: number, k: number, y0: number, y1: number) => {
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      const g = new THREE.BoxGeometry(0.035, y1 - y0, 0.012).rotateY(-a + Math.PI / 2);
      g.deleteAttribute('uv');
      b.add(g.translate(x + Math.cos(a) * rr, (y0 + y1) / 2, z + Math.sin(a) * rr), FALL);
    }
  };
  streams(0.5, low ? 6 : 12, S + h - 0.05, S + 0.62);
  streams(0.29, low ? 4 : 8, S + 0.7, S + 0.98);
  b.add(new THREE.SphereGeometry(0.07, 10, 8).translate(x, S + 1.12, z), GOLD);
  // Lights in the basin turned up at the water, his magenta and cyan in turn
  b.detail(() => {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      b.add(new THREE.SphereGeometry(0.03, 5, 4).translate(x + Math.cos(a) * (r - 0.2), S + h - 0.04, z + Math.sin(a) * (r - 0.2)), glow(k % 2 ? PAL.cyan : PAL.magenta));
    }
  });
  // The palms: a round stone planter each, the trunk leaning a little, the crown, an uplight at its foot
  const palmTrunk = trunk(0.11, 0.08, 0.25, low ? 5 : 7);
  const palmCrown = crown(low ? 9 : 13, 0.8, 0.28, 0.35, 0.65, 0.05);
  const ts: THREE.Matrix4[] = [];
  const cs: THREE.Matrix4[] = [];
  PALMS.forEach(([px, pz], k) => {
    const P = PALM_PLANTER;
    const pl = new THREE.CylinderGeometry(P.r, P.r * 0.9, P.h, low ? 8 : 12);
    pl.deleteAttribute('uv');
    b.add(pl.translate(px, S + P.h / 2, pz), LOFT_STONE);
    flat(b, [px - P.r * 0.7, pz - P.r * 0.7, px + P.r * 0.7, pz + P.r * 0.7], S + P.h + 0.004, LOFT_BRICK_DARK);
    const hh = 3.2 + (k % 2) * 0.4;
    const turn = k * 1.9;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
    ts.push(new THREE.Matrix4().compose(new THREE.Vector3(px, S + P.h - 0.02, pz), q, new THREE.Vector3(1, hh, 1)));
    cs.push(new THREE.Matrix4().compose(new THREE.Vector3(px + Math.cos(turn) * 0.25, S + P.h + hh, pz - Math.sin(turn) * 0.25), q, new THREE.Vector3(1, 1, 1)));
    b.detail(() => b.add(new THREE.SphereGeometry(0.035, 5, 4).translate(px + P.r * 0.55, S + P.h + 0.03, pz), glow(PAL.warm)));
  });
  b.instances(palmTrunk, PALM_TRUNK, ts);
  b.instances(palmCrown, PALM_FRONDS, cs, low ? 0 : SWAY);
  // Two lit lines set in the paving along the drive's edges, from the garage's side to the gates' (clear of the palms
  // and the gatehouse), a hair over the paving
  const [gx1, px1] = [HOME.garage[2], HOME.plot[2]];
  const AX = (HOME.gates.z0 + HOME.gates.z1) / 2;
  flat(b, [gx1 + 0.6, AX - 3.3 - 0.025, px1 - WALL_T - 0.7, AX - 3.3 + 0.025], OVER + 0.006, CAP);
  flat(b, [HOME.house[0] + 0.8, AX + 3.6 - 0.025, px1 - WALL_T - 3.2, AX + 3.6 + 0.025], OVER + 0.006, CAP);
}

/* ---------- The helipad on the garage's roof (docs/compound-plan.md Phase 6e) ---------- */

const PAD = toon('#3a3840');
const PAD_PAINT = toon('#f1eee8');
const PAD_MARK = toon('#f2c94c');
const SOCK = toon('#ff7a1a');

/** The helipad (home.ts `HELIPAD`): a round deck on the garage's roof, a white ring and his D in yellow painted on it (read from the Close), lights round its edge, a windsock at the roof's corner */
function helipad(b: Batch, low: boolean) {
  const { x, z, r } = HELIPAD;
  const y = S + HOME.garageTop + 0.012;
  const n = low ? 16 : 32;
  const deck = new THREE.CylinderGeometry(r, r, 0.06, n);
  deck.deleteAttribute('uv');
  b.add(deck.translate(x, y + 0.03, z), PAD);
  const ring = new THREE.RingGeometry(r - 0.35, r - 0.22, n).rotateX(-Math.PI / 2);
  ring.deleteAttribute('uv');
  b.add(ring.translate(x, y + 0.066, z), PAD_PAINT);
  mark(b, PAD_MARK, 1.9, V(x, y + 0.066, z), V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0), { t: 0.3 });
  // The edge lights, green, and a windsock on its pole at the roof's north-west corner (looks only)
  b.detail(() => {
    const k = low ? 8 : 12;
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      b.add(new THREE.SphereGeometry(0.065, 6, 4).translate(x + Math.cos(a) * (r - 0.1), y + 0.12, z + Math.sin(a) * (r - 0.1)), glow('#7dff9a'));
    }
    const [px, pz] = [HOME.garage[0] + 0.25, HOME.garage[1] + 0.25];
    rod(b, V(px, y, pz), V(px, y + 0.95, pz), 0.015, STEEL_BLACK);
    const sock = new THREE.ConeGeometry(0.09, 0.45, low ? 6 : 8, 1, true).rotateZ(Math.PI / 2);
    sock.deleteAttribute('uv');
    b.add(sock.translate(px + 0.24, y + 0.9, pz), SOCK);
  });
}

/** The double garage */
function garage(b: Batch, low: boolean) {
  const [gx0, gz0, gx1, gz1] = HOME.garage;
  const { garageH: H, garageTop: TOP, carDoor: C, bikeDoor: K } = HOME;
  const W = WALL;
  cube(b, [gx0, gz0, gx1, gz0 + W], S, S + H, LOFT_BRICK);
  cube(b, [gx0, gz1 - W, gx1, gz1], S, S + H, LOFT_BRICK);
  cube(b, [gx0, gz0 + W, gx0 + W, gz1 - W], S, S + H, LOFT_BRICK);
  // (the east wall: its two ends and the pier between the doors, a lintel over each)
  cube(b, [gx1 - W, gz0 + W, gx1, C.z0], S, S + H, LOFT_BRICK);
  cube(b, [gx1 - W, C.z1, gx1, K.z0], S, S + H, LOFT_BRICK);
  cube(b, [gx1 - W, K.z1, gx1, gz1 - W], S, S + H, LOFT_BRICK);
  for (const D of [C, K]) cube(b, [gx1 - W, D.z0, gx1, D.z1], S + D.h, S + H, LINTEL);
  // (inside it's lit as the room is: the floor, the ceiling and the three walls' inner faces in the shared neon paint)
  {
    const [ix0, iz0, ix1, iz1] = [gx0 + W, gz0 + W, gx1 - W, gz1 - W];
    const [mx, mz, iw, id] = [(ix0 + ix1) / 2, (iz0 + iz1) / 2, ix1 - ix0, iz1 - iz0];
    sheet(b, iw, id, -Math.PI / 2, 0, mx, ON, mz, paint(GARAGE_FLOOR));
    sheet(b, iw, id, Math.PI / 2, 0, mx, S + H - 0.004, mz, paint(GARAGE_CEILING, 0.9));
    sheet(b, iw, H, 0, 0, mx, S + H / 2, iz0 + 0.006, paint(GARAGE_BRICK, 0.9));
    sheet(b, iw, H, 0, Math.PI, mx, S + H / 2, iz1 - 0.006, paint(GARAGE_BRICK, 0.9));
    sheet(b, id, H, 0, Math.PI / 2, ix0 + 0.006, S + H / 2, mz, paint(GARAGE_BRICK, 0.78));
  }
  cube(b, [gx0 - 0.04, gz0 - 0.04, gx1 + 0.04, gz1 + 0.04], S + H, S + TOP, COPING);
  cube(b, [gx0 + 0.1, gz0 + 0.1, gx1 - 0.1, gz1 - 0.1], S + TOP, S + TOP + 0.012, FELT);
  // The up-and-over doors, up: each panel under the ceiling just inside, its edge showing in the opening
  for (const D of [C, K]) cube(b, [gx1 - 0.02 - D.h * 0.92, D.z0 + 0.03, gx1 - 0.02, D.z1 - 0.03], S + D.h + 0.03, S + D.h + 0.07, DOOR);
  // A black steel fascia across the front over the doors, his neon along its foot, facing down the Close
  cube(b, [gx1 + 0.006, gz0 - 0.02, gx1 + 0.05, gz1 + 0.02], S + 1.5, S + TOP - 0.02, STEEL_BLACK);
  cube(b, [gx1 + 0.05, gz0 + 0.04, gx1 + 0.086, gz1 - 0.04], S + 1.51, S + 1.546, HIS_NEON);
  b.detail(() => {
    // A caged lamp on the pier between the doors, a drain at each door's foot; inside, a strip light over each bay,
    // a workbench and shelves along the back wall, a stack of tyres in the corner
    const pz = (C.z1 + K.z0) / 2;
    // (a downlight under the fascia over each door, where the caged lamp was: the yard's pool stays)
    for (const D of [C, K]) b.add(new THREE.SphereGeometry(0.035, 6, 4).translate(gx1 + 0.06, S + 1.49, (D.z0 + D.z1) / 2), glow(PAL.warm));
    // The hoop on the pier between the doors (the owner's pick): a backboard, the rim and its net
    cube(b, [gx1 + 0.006, pz - 0.3, gx1 + 0.03, pz + 0.3], S + 0.92, S + 1.38, BACKBOARD);
    cube(b, [gx1 + 0.03, pz - 0.1, gx1 + 0.036, pz + 0.1], S + 1.0, S + 1.012, RIM);
    cube(b, [gx1 + 0.03, pz - 0.015, gx1 + 0.06, pz + 0.015], S + 0.995, S + 1.01, RIM);
    b.add(new THREE.TorusGeometry(0.085, 0.007, 4, 14).rotateX(Math.PI / 2).translate(gx1 + 0.14, S + 1.0, pz), RIM);
    if (!low) b.add(new THREE.CylinderGeometry(0.085, 0.055, 0.13, 10, 1, true).translate(gx1 + 0.14, S + 0.93, pz), BACKBOARD);
    // A pegboard of tools on the back wall between the bench and the shelves
    cube(b, [gx0 + W + 0.006, gz0 + 2.1, gx0 + W + 0.03, gz1 - 2.1], S + 0.62, S + 1.28, PEGBOARD);
    if (!low) for (let z = gz0 + 2.3; z < gz1 - 2.2; z += 0.42) cube(b, [gx0 + W + 0.03, z, gx0 + W + 0.06, z + 0.06], S + 0.78 + ((z * 7) % 3) * 0.08, S + 1.12, METAL);
    for (const D of [C, K]) {
      flat(b, [gx1 + 0.1, D.z0 + 0.1, gx1 + 0.34, D.z1 - 0.1], OVER, JOINT);
      cube(b, [(gx0 + gx1) / 2 - 0.9, (D.z0 + D.z1) / 2 - 0.03, (gx0 + gx1) / 2 + 0.9, (D.z0 + D.z1) / 2 + 0.03], S + H - 0.06, S + H - 0.03, glow(PAL.warm));
    }
    const bx = gx0 + W;
    cube(b, [bx + 0.02, gz0 + W + 0.1, bx + 0.5, gz0 + W + 1.5], S + 0.5, S + 0.56, BENCH);
    for (const z of [gz0 + W + 0.14, gz0 + W + 1.42]) cube(b, [bx + 0.4, z, bx + 0.46, z + 0.05], S, S + 0.5, METAL);
    if (!low) {
      cube(b, [bx + 0.06, gz0 + W + 0.25, bx + 0.3, gz0 + W + 0.55], S + 0.56, S + 0.72, TOOLBOX);
      for (const y of [0.95, 1.25]) cube(b, [bx + 0.02, gz1 - W - 1.5, bx + 0.26, gz1 - W - 0.15], S + y, S + y + 0.03, BENCH);
    }
    for (let k = 0; k < 3; k++) b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 12).translate(bx + 0.4, S + 0.09 + k * 0.17, gz1 - W - 0.4), TYRE);
    // (the course at the walls' foot: on the three walls without doors)
    cube(b, [gx0 - 0.012, gz0 - 0.012, gx1, gz0 + 0.018], S, S + 0.12, LOFT_BRICK_DARK);
    cube(b, [gx0 - 0.012, gz1 - 0.018, gx1, gz1 + 0.012], S, S + 0.12, LOFT_BRICK_DARK);
    cube(b, [gx0 - 0.012, gz0 + 0.018, gx0 + 0.018, gz1 - 0.018], S, S + 0.12, LOFT_BRICK_DARK);
  });
}

/* ---------- The house as a black brick loft (docs/compound-plan.md Phase 6, the owner's pick: a kingpin's base) ---------- */

/**
 * Black-painted brick, a charcoal light enough to keep its detail on the side in shade (a true black read as a hole
 * there), its mortar lines a step lighter; the plinth darker
 */
const LOFT_BRICK = toon('#423e4a');
const LOFT_BRICK_DARK = toon('#26232c');
/** The soldier courses, the lintels and sills, the coping: a pale stone against the black */
const LOFT_STONE = toon('#8a8592');
/** Factory glass by day (slate blue: his windows read as glass, not boards); at night lit from inside: `houseLights()` */
const LOFT_GLASS = toon('#4f6178');
const GOLD = toon('#c9a23a');
/** The cameras' bodies (looks only) */
const PALE_CAM = toon('#d9d6de');

/** The house's front bays: how wide the west and east ones are (the bedroom's over the west one) */
const BAY = 3.05;

/* ---------- The modern villa (docs/house-plan.md Phase 4, the owner's pick) ---------- */

/** Pale render over a dark stone base; the shadow gap at the upper floor's line */
const RENDER = toon('#d9d3c8');
const RENDER_SHADOW = toon('#77726c');
const VILLA_STONE = toon('#36333c');
const VILLA_JOINT = toon('#24222a');
/** The stone base's top (over the slab, to the ground floor's sills) and how far it stands proud of the render */
const BASE_TOP = 0.25;
const BASE_OUT = 0.03;
/** The roof's edge: how far its white band stands out from each wall (the front deepest; the Close's side clear of the fire escape's ladder) */
const EDGE_OUT = { n: 0.4, e: 0.2, w: 0.2, s: 0.06 };
/** Timber soffits under the roof's edge, the canopy and the balcony */
const SOFFIT = toon('#9a6a40');
const SOFFIT_JOINT = toon('#6f4a2c');
/** The windows' white surrounds: how wide their sides and how far out; their sills in a pale stone */
const REVEAL = { side: 0.06, out: 0.12 };
const SILL = toon('#b5afa6');
/** The canopy over the front door: half its width, how far out */
const CANOPY = { half: 0.85, out: 0.9 };
/** The bedroom's balcony over the bay window: along the front (x from, to), how far out; its glass, a pale sea green with a glint */
const BALCONY: [number, number] = [HOME.house[0] + 0.3, HOME.house[0] + BAY - 0.15];
const BALCONY_OUT = 0.8;
const BAL_GLASS = toon('#9fc0c8');
const GLINT = toon('#e8f4f6');
/**
 * The house's factory windows, each a pane of glass in its steel grid: along the front (`n`: x from a0 to a1, over the
 * slab from y0 to y1) and up the east side over the fire escape (`e`: z from a0 to a1); `houseLights()` lights them
 */
export function houseWindows(): { face: 'n' | 'e'; a0: number; a1: number; y0: number; y1: number }[] {
  const [x0, z0, x1] = HOME.house;
  const dx = HOME.door[0];
  return [
    // (ground floor: the big bay at the west end, and a light either side of the door)
    { face: 'n', a0: x0 + 0.45, a1: x0 + BAY - 0.3, y0: 0.3, y1: 1.12 },
    { face: 'n', a0: x0 + BAY + 0.3, a1: dx - 0.5, y0: 0.3, y1: 1.12 },
    // (east of the door up to the stair hall, and the stair's own window over its half landing: docs/house-plan.md Phase 2)
    { face: 'n', a0: dx + 0.5, a1: STAIR.well[0] - 0.25, y0: 0.3, y1: 1.12 },
    { face: 'n', a0: STAIR.window.x0, a1: STAIR.window.x1, y0: STAIR.window.y0, y1: STAIR.window.y1 },
    // (upstairs: three tall ones, a bay each)
    // (the bedroom's a glass door to its balcony, down to the floor: docs/house-plan.md Phase 4)
    { face: 'n', a0: x0 + 0.45, a1: x0 + BAY - 0.3, y0: UP_Y + 0.03, y1: 2.3 },
    { face: 'n', a0: x0 + BAY + 0.3, a1: x1 - BAY - 0.3, y0: 1.45, y1: 2.3 },
    { face: 'n', a0: x1 - BAY + 0.3, a1: x1 - 0.45, y0: 1.45, y1: 2.3 },
    // (the east side, over the fire escape's landing)
    { face: 'e', a0: z0 + 0.9, a1: z0 + 3.0, y0: 1.45, y1: 2.3 },
  ];
}

/**
 * The house's windows lit at night (Phase 6): a warm pane over each window's glass, behind its steel grid, its light
 * added to what's under it, so by day (none added) the slate glass shows and at night the windows glow warm, under the
 * bloom's threshold. Drawn on the main thread (south3d.ts adds it, as the yard's pools): one mesh in the FX layer
 */
export function houseLights(scene: THREE.Scene) {
  const [, z0, x1] = HOME.house;
  const parts = houseWindows().map((w) => {
    const g = new THREE.PlaneGeometry(w.a1 - w.a0, w.y1 - w.y0);
    g.deleteAttribute('uv');
    const [mid, my] = [(w.a0 + w.a1) / 2, S + (w.y0 + w.y1) / 2];
    return w.face === 'n' ? g.rotateY(Math.PI).translate(mid, my, z0 - 0.024) : g.rotateY(Math.PI / 2).translate(x1 + 0.024, my, mid);
  });
  // (and the gatehouse's window on the gates, Phase 6b)
  const [gx0, gz0, gx1] = GATEHOUSE;
  parts.push(new THREE.PlaneGeometry(gx1 - 0.25 - (gx0 + 0.2), 0.5).rotateY(Math.PI).translate((gx0 + 0.2 + gx1 - 0.25) / 2, S + 0.85, gz0 - 0.024));
  parts[parts.length - 1].deleteAttribute('uv');
  const mat = lit(new THREE.MeshBasicMaterial({ color: '#ffcf8a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), 0, 0.6);
  const mesh = new THREE.Mesh(mergeGeometries(parts, false)!, mat);
  mesh.name = 'home-window-light';
  mesh.castShadow = mesh.receiveShadow = false;
  scene.add(fx(mesh));
}

/** The house's outside: its shell, the roof and its terrace, the doors and windows */
function house(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = HOME.house;
  const { eaves: E, ridge: R } = HOME;
  const T = SHELL;
  const dx = HOME.door[0];
  const sz = HOME.sideDoor[1];
  // The shell in pale render (docs/house-plan.md Phase 4: the modern villa); the upper floor's slab and the roof's
  cube(b, [x0, z0, x1, z0 + T], S, S + E, RENDER);
  cube(b, [x0, z1 - T, x1, z1], S, S + E, RENDER);
  cube(b, [x0, z0 + T, x0 + T, z1 - T], S, S + E, RENDER);
  cube(b, [x1 - T, z0 + T, x1, z1 - T], S, S + E, RENDER);
  // (the upper floor's slab open over the stair's well: docs/house-plan.md Phase 2)
  for (const r of aroundWell(x0 + T, z0 + T, x1 - T, z1 - T)) cube(b, r, S + CEIL + 0.004, S + CEIL + 0.1, COPING);
  // (the roof's open over the hatch, the roof's steps up through it: docs/house-plan.md Phase 3)
  for (const r of aroundHatch(x0, z0, x1, z1)) cube(b, r, S + E, S + E + 0.06, FELT);
  // Dark stone at the base, to the ground floor's sills, a little proud of the render; open at the two doors
  for (const [a, c] of [[x0 - BASE_OUT, dx - 0.44], [dx + 0.44, x1 + BASE_OUT]]) cube(b, [a, z0 - BASE_OUT, c, z0], S, S + BASE_TOP, VILLA_STONE);
  for (const [a, c] of [[z0, sz - 0.34], [sz + 0.34, z1 + BASE_OUT]]) cube(b, [x1, a, x1 + BASE_OUT, c], S, S + BASE_TOP, VILLA_STONE);
  cube(b, [x0 - BASE_OUT, z0, x0, z1 + BASE_OUT], S, S + BASE_TOP, VILLA_STONE);
  cube(b, [x0, z1, x1, z1 + BASE_OUT], S, S + BASE_TOP, VILLA_STONE);
  // The parapet round the roof in render; the roof's edge a deep white band standing out from the walls all round
  // (deepest over the front: `EDGE_OUT`), timber soffits under it, a black steel coping over the band and the parapet
  for (const r of [
    [x0, z0, x1, z0 + T],
    [x0, z1 - T, x1, z1],
    [x0, z0 + T, x0 + T, z1 - T],
    [x1 - T, z0 + T, x1, z1 - T],
  ] as Rect[])
    cube(b, r, S + E + 0.06, S + R, RENDER);
  const [ox0, oz0, ox1, oz1] = [x0 - EDGE_OUT.w, z0 - EDGE_OUT.n, x1 + EDGE_OUT.e, z1 + EDGE_OUT.s];
  const [ey0, ey1] = [S + E - 0.12, S + R];
  for (const r of [
    [ox0, oz0, ox1, z0],
    [ox0, z1, ox1, oz1],
    [ox0, z0, x0, z1],
    [x1, z0, ox1, z1],
  ] as Rect[])
    cube(b, r, ey0, ey1, RENDER);
  for (const r of [
    [ox0 + 0.03, oz0 + 0.03, ox1 - 0.03, z0],
    [ox0 + 0.03, z1, ox1 - 0.03, oz1 - 0.01],
    [ox0 + 0.03, z0, x0, z1],
    [x1, z0, ox1 - 0.03, z1],
  ] as Rect[])
    cube(b, r, ey0 - 0.012, ey0, SOFFIT);
  // (the coping: one piece a side over the band and the parapet, a lip over each edge)
  const L = 0.015;
  for (const r of [
    [ox0 - L, oz0 - L, ox1 + L, z0 + T + L],
    [ox0 - L, z1 - T - L, ox1 + L, oz1 + L],
    [ox0 - L, z0 + T + L, x0 + T + L, z1 - T - L],
    [x1 - T - L, z0 + T + L, ox1 + L, z1 - T - L],
  ] as Rect[])
    cube(b, r, ey1, ey1 + 0.03, STEEL_BLACK);
  // His neon in a line under the soffits' outer edge, on the front and the Close's side
  const ny = ey0 - 0.05;
  cube(b, [ox0 + 0.1, oz0 + 0.05, ox1 - 0.1, oz0 + 0.086], ny, ny + 0.036, HIS_NEON);
  cube(b, [ox1 - 0.086, oz0 + 0.1, ox1 - 0.05, z1 - 0.1], ny, ny + 0.036, HIS_NEON);
  // A shadow gap in the render at the upper floor's line, on the front and the Close's side
  cube(b, [x0, z0 - 0.012, x1, z0 - 0.006], S + 1.25, S + 1.27, RENDER_SHADOW);
  cube(b, [x1 + 0.006, z0, x1 + 0.012, z1], S + 1.25, S + 1.27, RENDER_SHADOW);
  // The front door: a tall black pivot door with a gold bar in a dark stone portal, under a thin white canopy out from
  // the wall (timber under it, a downlight), his mark on a stone plaque on its lip lit in his neon, the neon either side
  const F = z0 - 0.02;
  cube(b, [dx - 0.36, F, dx + 0.36, z0 - 0.004], S, S + 1.16, STEEL_BLACK);
  cube(b, [dx + 0.2, F - 0.02, dx + 0.24, F], S + 0.3, S + 0.95, GOLD);
  for (const [a, c] of [[dx - 0.44, dx - 0.36], [dx + 0.36, dx + 0.44]]) cube(b, [a, z0 - 0.1, c, z0], S, S + 1.2, VILLA_STONE);
  cube(b, [dx - 0.36, z0 - 0.1, dx + 0.36, z0 - 0.004], S + 1.16, S + 1.2, VILLA_STONE);
  const CZ = z0 - CANOPY.out;
  cube(b, [dx - CANOPY.half, CZ, dx + CANOPY.half, z0], S + 1.22, S + 1.32, RENDER);
  cube(b, [dx - CANOPY.half + 0.03, CZ + 0.03, dx + CANOPY.half - 0.03, z0], S + 1.208, S + 1.22, SOFFIT);
  cube(b, [dx - 0.2, CZ - 0.02, dx + 0.2, CZ], S + 1.19, S + 1.35, VILLA_STONE);
  mark(b, HIS_NEON, 0.12, V(dx + 0.01, S + 1.27, CZ - 0.03), V(-1, 0, 0), V(0, 1, 0), V(0, 0, -1), { tube: 0.011 });
  for (const [a, c] of [[dx - CANOPY.half + 0.04, dx - 0.24], [dx + 0.24, dx + CANOPY.half - 0.04]]) cube(b, [a, CZ + 0.01, c, CZ + 0.034], S + 1.18, S + 1.204, HIS_NEON);
  b.add(new THREE.SphereGeometry(0.035, 6, 4).translate(dx, S + 1.195, z0 - CANOPY.out / 2), glow(PAL.warm));
  // The windows: slate glass in slim black steel frames, deep in a white surround standing out from the wall, a pale
  // stone sill under each (the bedroom's a door to its balcony, below: no sill)
  for (const w of houseWindows()) {
    const n = w.face === 'n';
    const box = (a: number, c: number, out0: number, out1: number, y0: number, y1: number, m: THREE.Material) =>
      n ? cube(b, [a, z0 - out1, c, z0 - out0], y0, y1, m) : cube(b, [x1 + out0, a, x1 + out1, c], y0, y1, m);
    const door = w.y0 < UP_Y + 0.1 && w.y0 > 1;
    box(w.a0, w.a1, 0.004, 0.02, S + w.y0, S + w.y1, LOFT_GLASS);
    box(w.a0 - REVEAL.side, w.a1 + REVEAL.side, 0.004, REVEAL.out, S + w.y1, S + w.y1 + 0.06, RENDER);
    for (const [a, c] of [[w.a0 - REVEAL.side, w.a0], [w.a1, w.a1 + REVEAL.side]]) box(a, c, 0.004, REVEAL.out, S + w.y0 - (door ? 0 : 0.05), S + w.y1, RENDER);
    if (!door) box(w.a0 - REVEAL.side - 0.03, w.a1 + REVEAL.side + 0.03, 0.004, REVEAL.out + 0.04, S + w.y0 - 0.05, S + w.y0, SILL);
    // (the frame and its mullions about 0.9 apart; phones: the frame and the middle one)
    const fr = (a: number, c: number, y0: number, y1: number) => box(a, c, 0.004, 0.034, y0, y1, STEEL_BLACK);
    fr(w.a0 - 0.03, w.a1 + 0.03, S + w.y0, S + w.y0 + 0.03);
    fr(w.a0 - 0.03, w.a1 + 0.03, S + w.y1 - 0.03, S + w.y1);
    fr(w.a0 - 0.03, w.a0, S + w.y0, S + w.y1);
    fr(w.a1, w.a1 + 0.03, S + w.y0, S + w.y1);
    const span = w.a1 - w.a0;
    const cols = Math.max(low ? 2 : 1, Math.round(span / 0.9));
    for (let k = 1; k < cols; k++) {
      const a = w.a0 + (span * k) / cols;
      fr(a - 0.014, a + 0.014, S + w.y0, S + w.y1);
    }
  }
  // The bedroom's glass balcony over the bay below: a white slab out from the wall, timber under it, frameless glass
  // round it in a black steel shoe under a slim steel cap (looks only: its doors are the bedroom's window)
  {
    const [ba0, ba1] = BALCONY;
    const bz = z0 - BALCONY_OUT;
    const fy = S + UP_Y;
    cube(b, [ba0, bz, ba1, z0], fy - 0.1, fy, RENDER);
    cube(b, [ba0 + 0.03, bz + 0.03, ba1 - 0.03, z0], fy - 0.112, fy - 0.1, SOFFIT);
    const [g0, g1] = [fy + 0.004, fy + 0.46];
    const glass: Rect[] = [
      [ba0 + 0.04, bz + 0.02, ba1 - 0.04, bz + 0.04],
      [ba0 + 0.04, bz + 0.04, ba0 + 0.06, z0 - 0.004],
      [ba1 - 0.06, bz + 0.04, ba1 - 0.04, z0 - 0.004],
    ];
    for (const [a, c, d, e] of glass) {
      cube(b, [a, c, d, e], g0, g1, BAL_GLASS);
      cube(b, [a - 0.008, c - 0.008, d + 0.008, e + 0.008], fy, fy + 0.05, STEEL_BLACK);
      cube(b, [a - 0.006, c - 0.006, d + 0.006, e + 0.006], g1, g1 + 0.022, STEEL_BLACK);
    }
  }
  // The side door onto the lawn
  cube(b, [x1 + 0.004, sz - 0.3, x1 + 0.02, sz + 0.3], S, S + 1.08, STEEL_BLACK);
  // The fire escape up the east side, facing the gates (home.ts `FIRE_ESCAPE`): a landing at the upper floor on
  // brackets, a flight down to the ground under it, a ladder on up to the parapet; black steel
  {
    const [fx0, fz0, fx1, fz1] = FIRE_ESCAPE;
    const fy = S + UP_Y;
    cube(b, [fx0 + 0.004, fz0, fx1, fz1], fy - 0.04, fy, STEEL_BLACK);
    for (const z of [fz0 + 0.1, fz1 - 0.14]) cube(b, [fx0 + 0.004, z, fx1, z + 0.04], fy - 0.3, fy - 0.04, STEEL_BLACK);
    // (its rail along the outside and the ends)
    cube(b, [fx1 - 0.03, fz0, fx1, fz1], fy + 0.42, fy + 0.45, STEEL_BLACK);
    for (let z = fz0; z <= fz1 - 0.02; z += (fz1 - fz0) / 6) cube(b, [fx1 - 0.03, z, fx1, z + 0.025], fy, fy + 0.42, STEEL_BLACK);
    for (const z of [fz0, fz1 - 0.03]) cube(b, [fx0 + 0.004, z, fx1, z + 0.03], fy + 0.42, fy + 0.45, STEEL_BLACK);
    // (the flight: from the landing's south end down to the ground at its north end, treads and two stringers)
    const n = low ? 6 : 10;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const z = fz1 - 0.15 - t * (fz1 - fz0 - 0.4);
      const yy = fy - t * (fy - S);
      cube(b, [fx0 + 0.04, z - 0.05, fx1 - 0.04, z + 0.05], yy - 0.02, yy, STEEL_BLACK);
    }
    for (const x of [fx0 + 0.03, fx1 - 0.03]) rod(b, V(x, fy - 0.02, fz1 - 0.15), V(x, S + 0.02, fz0 + 0.25), 0.015, STEEL_BLACK);
    // (the ladder up to the parapet)
    for (const z of [fz0 + 0.15, fz0 + 0.45]) cube(b, [fx1 - 0.06, z, fx1 - 0.03, z + 0.03], fy, S + R + 0.3, STEEL_BLACK);
    if (!low) for (let yy = fy + 0.12; yy < S + R + 0.25; yy += 0.12) cube(b, [fx1 - 0.06, fz0 + 0.15, fx1 - 0.03, fz0 + 0.48], yy, yy + 0.015, STEEL_BLACK);
  }
  b.detail(() => {
    // The stone base's joints, a hair proud (near only; phones: the long one only): along its middle, and staggered
    // upright ones a stone apart, on the front and the Close's side
    const jy = S + BASE_TOP / 2;
    const jo = BASE_OUT + 0.004;
    cube(b, [x0 - jo, z0 - jo, dx - 0.44, z0 - BASE_OUT], jy - 0.005, jy + 0.005, VILLA_JOINT);
    cube(b, [dx + 0.44, z0 - jo, x1 + jo, z0 - BASE_OUT], jy - 0.005, jy + 0.005, VILLA_JOINT);
    for (const [a, c] of [[z0, sz - 0.34], [sz + 0.34, z1]]) cube(b, [x1 + BASE_OUT, a, x1 + jo, c], jy - 0.005, jy + 0.005, VILLA_JOINT);
    if (!low) {
      for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.6)
        for (const [xx, y0, y1] of [[x, S, jy], [x + 0.3, jy, S + BASE_TOP]])
          if (Math.abs(xx - dx) > 0.48) cube(b, [xx - 0.005, z0 - jo, xx + 0.005, z0 - BASE_OUT], y0, y1, VILLA_JOINT);
      for (let z = z0 + 0.3; z < z1 - 0.1; z += 0.6)
        for (const [zz, y0, y1] of [[z, S, jy], [z + 0.3, jy, S + BASE_TOP]])
          if (Math.abs(zz - sz) > 0.38) cube(b, [x1 + BASE_OUT, zz - 0.005, x1 + jo, zz + 0.005], y0, y1, VILLA_JOINT);
    }
    // The soffits' boards (near only, not on phones): the timber's joints across the front's and the canopy's
    if (!low) {
      for (let x = x0 - EDGE_OUT.w + 0.25; x < x1 + EDGE_OUT.e - 0.1; x += 0.25) cube(b, [x - 0.006, z0 - EDGE_OUT.n + 0.03, x + 0.006, z0], S + E - 0.136, S + E - 0.132, SOFFIT_JOINT);
      for (let x = dx - CANOPY.half + 0.2; x < dx + CANOPY.half - 0.1; x += 0.2) cube(b, [x - 0.006, z0 - CANOPY.out + 0.03, x + 0.006, z0], S + 1.204, S + 1.208, SOFFIT_JOINT);
    }
    // A mat at the front door
    flat(b, [dx - 0.3, z0 - 0.52, dx + 0.3, z0 - 0.16], OVER + 0.004, MAT);
    // The balcony: its deck in timber, two downlights under it over the bay, a glint across its glass
    {
      const [ba0, ba1] = BALCONY;
      const bz = z0 - BALCONY_OUT;
      const fy = S + UP_Y;
      cube(b, [ba0 + 0.07, bz + 0.05, ba1 - 0.07, z0 - 0.004], fy, fy + 0.006, SOFFIT);
      for (const x of [ba0 + (ba1 - ba0) / 3, ba0 + (2 * (ba1 - ba0)) / 3]) b.add(new THREE.SphereGeometry(0.03, 6, 4).translate(x, fy - 0.12, z0 - BALCONY_OUT / 2), glow(PAL.warm));
      if (!low)
        for (const [a, w] of [[0.18, 0.012], [0.3, 0.006], [0.62, 0.01]]) {
          const x = ba0 + a * (ba1 - ba0);
          rod(b, V(x, fy + 0.06, bz + 0.016), V(x + 0.22, fy + 0.4, bz + 0.016), w / 2, GLINT);
        }
    }
    // Downpipes in black steel down the corners from under the roof's edge, a hopper at each head and a shoe at the foot
    // (the front's two, the Close's side's back corner, the back's west corner)
    for (const [px, pz, ox, oz] of [
      [x0 + 0.12, z0 - 0.07, 0, -1],
      [x1 - 0.12, z0 - 0.07, 0, -1],
      [x1 + 0.07, z1 - 0.12, 1, 0],
      [x0 - 0.07, z1 - 0.12, -1, 0],
    ] as [number, number, number, number][]) {
      const top = S + E - 0.13;
      rod(b, V(px, S + 0.08, pz), V(px, top - 0.1, pz), 0.025, STEEL_BLACK);
      cube(b, [px - 0.05, pz - 0.05, px + 0.05, pz + 0.05], top - 0.1, top, STEEL_BLACK);
      rod(b, V(px, S + 0.09, pz), V(px + ox * 0.1, S + 0.03, pz + oz * 0.1), 0.025, STEEL_BLACK);
    }
    // Vents in the render, small steel grilles with their slats: two low on the Close's side, two high on the west
    for (const [side, z, y] of [
      [1, z1 - 0.7, 0.95],
      [1, z1 - 2.6, 0.95],
      [-1, z0 + 2.2, 2.05],
      [-1, z0 + 4.6, 2.05],
    ] as [number, number, number][]) {
      const xw = side > 0 ? x1 : x0;
      const out = (a: number, c: number): Rect => (side > 0 ? [xw + a, z - 0.1, xw + c, z + 0.1] : [xw - c, z - 0.1, xw - a, z + 0.1]);
      cube(b, out(0.004, 0.02), S + y, S + y + 0.12, STEEL_BLACK);
      if (!low) for (let k = 1; k <= 3; k++) cube(b, out(0.02, 0.026), S + y + k * 0.03 - 0.004, S + y + k * 0.03 + 0.004, COPING);
    }
    // The terrace: a rail on the parapet's inside (posts and a top rail; phones: the top rail only), two chairs and a
    // low table, a string of lights across it from the front to the back
    const [tx0, tz0, tx1, tz1] = [x0 + T + 0.05, z0 + T + 0.05, x1 - T - 0.05, z1 - T - 0.05];
    const top = S + R + 0.42;
    for (const r of [
      [tx0, tz0, tx1, tz0 + 0.04],
      [tx0, tz1 - 0.04, tx1, tz1],
      [tx0, tz0, tx0 + 0.04, tz1],
      [tx1 - 0.04, tz0, tx1, tz1],
    ] as Rect[])
      cube(b, r, top - 0.04, top, GATE);
    if (!low) {
      for (let x = tx0; x <= tx1 + 1e-6; x += (tx1 - tx0) / 6) for (const z of [tz0, tz1 - 0.04]) cube(b, [x - 0.02, z, x + 0.02, z + 0.04], S + R - 0.05, top - 0.04, GATE);
      for (let z = tz0 + (tz1 - tz0) / 4; z < tz1 - 0.5; z += (tz1 - tz0) / 4) for (const x of [tx0, tx1 - 0.04]) cube(b, [x, z - 0.02, x + 0.04, z + 0.02], S + R - 0.05, top - 0.04, GATE);
      for (let k = 0; k <= 8; k++) b.add(new THREE.SphereGeometry(0.035, 5, 4).translate(tx0 + 1.2 + k * 0.02, S + R + 0.75 - Math.sin((k / 8) * Math.PI) * 0.2, tz0 + ((tz1 - tz0) * k) / 8), glow(PAL.warm));
    }
    // What stands on the terrace (home.ts `ROOF_THINGS`): the stairs' hatch with its lid up, the outdoor sofa and the
    // low table before it at the front rail, the telescope, the planters (his sign is drawn at every distance, below)
    const y = S + ROOF_Y;
    for (const t of ROOF_THINGS) {
      const [a0, c0, a1, c1] = t.rect;
      if (t.kind === 'sign') continue;
      if (t.kind === 'hatch') {
        // (a kerb round the opening but on its west by the steps' head, where a steel sill at the roof's floor
        // reaches the steps' platform (docs/house-plan.md Phase 3: walked up through it); a rail along the steps' open
        // side south of the way out; the lid stood open on its east side)
        const K = HATCH_KERB;
        const [w0, w1] = HATCH_WAY;
        cube(b, [a0, c0, a1, c0 + K], y, y + 0.18, COPING);
        cube(b, [a0, c1 - K, a1, c1], y, y + 0.18, COPING);
        cube(b, [a0, w1, a0 + K, c1 - K], y, y + 0.18, COPING);
        cube(b, [a1 - K, c0 + K, a1, c1 - K], y, y + 0.18, COPING);
        cube(b, [a0, w0, ROOF_STEPS.rect[0] + 0.01, w1], y - 0.04, y + 0.004, GATE);
        const rx = ROOF_STEPS.rect[0] - 0.02;
        cube(b, [rx - 0.015, w1, rx + 0.015, c1 - K], y + 0.62, y + 0.65, GATE);
        for (const z of [w1 + 0.02, c1 - K - 0.03]) cube(b, [rx - 0.02, z - 0.02, rx + 0.02, z + 0.02], y, y + 0.65, GATE);
        cube(b, [a1 - 0.05, c0, a1, c1], y + 0.18, y + t.h + 0.5, GATE);
      } else if (t.kind === 'sofa') {
        // An outdoor sofa facing the front rail: its seat, its back on the south, arms, two cushions in his magenta
        cube(b, [a0, c0, a1, c1 - 0.12], y, y + 0.2, CHAIR);
        cube(b, [a0, c1 - 0.12, a1, c1], y, y + t.h, CHAIR);
        for (const x of [a0, a1 - 0.1]) cube(b, [x, c0, x + 0.1, c1], y + 0.2, y + 0.28, CHAIR);
        if (!low) for (const x of [a0 + 0.3, a1 - 0.6]) cube(b, [x, c1 - 0.2, x + 0.3, c1 - 0.12], y + 0.2, y + 0.36, toon(PAL.magenta));
      } else if (t.kind === 'telescope') {
        // A telescope on its tripod, turned to the Emporium downtown (north-east, over the city; looks only)
        const [mx, mz] = [(a0 + a1) / 2, (c0 + c1) / 2];
        const head = V(mx, y + t.h - 0.08, mz);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2;
          rod(b, head, V(mx + Math.cos(a) * 0.16, y + 0.004, mz + Math.sin(a) * 0.16), 0.008, GATE);
        }
        const aim = V(30 - mx, 0, 38 - mz).normalize();
        aim.y = 0.25;
        aim.normalize();
        rod(b, head.clone().addScaledVector(aim, -0.12), head.clone().addScaledVector(aim, 0.26), 0.028, METAL);
        rod(b, head.clone().addScaledVector(aim, 0.24), head.clone().addScaledVector(aim, 0.28), 0.034, GATE);
      } else if (t.kind === 'table') cube(b, [a0, c0, a1, c1], y + t.h - 0.04, y + t.h, BENCH);
      else {
        cube(b, [a0, c0, a1, c1], y, y + t.h, BENCH);
        cube(b, [a0 + 0.05, c0 + 0.05, a1 - 0.05, c1 - 0.05], y + t.h, y + t.h + 0.16, CROWN);
      }
    }
  });
  // His sign on the roof at the east rail, facing down the Close (Phase 5; Phase 6 made it the loft's big sign): a
  // black panel on two steel legs over the rail, a neon border round it and his D in neon on it; at every distance
  const sign = ROOF_THINGS.find((t) => t.kind === 'sign')!;
  {
    const [, c0, a1, c1] = sign.rect;
    const y = S + ROOF_Y;
    const px = a1 - 0.08;
    const mz = (c0 + c1) / 2;
    const [bot, top] = [y + 0.5, y + 1.4];
    for (const z of [mz - 0.5, mz + 0.46]) cube(b, [px - 0.025, z, px + 0.025, z + 0.04], y, top, STEEL_BLACK);
    cube(b, [px - 0.015, mz - 0.55, px + 0.015, mz + 0.55], bot, top, STEEL_BLACK);
    const nx = px + 0.022;
    cube(b, [nx, mz - 0.52, nx + 0.018, mz + 0.52], top - 0.05, top - 0.032, HIS_NEON);
    cube(b, [nx, mz - 0.52, nx + 0.018, mz + 0.52], bot + 0.032, bot + 0.05, HIS_NEON);
    for (const z of [mz - 0.52, mz + 0.502]) cube(b, [nx, z, nx + 0.018, z + 0.018], bot + 0.032, top - 0.032, HIS_NEON);
    mark(b, HIS_NEON, 0.62, V(nx + 0.03, (bot + top) / 2, mz + 0.04), V(0, 0, -1), V(0, 1, 0), V(1, 0, 0), { tube: 0.02 });
  }
  // A steel frame over the terrace (Phase 6): a post in each corner inside the rail, beams round the top and across
  {
    const [tx0, tz0, tx1, tz1] = [x0 + T + 0.08, z0 + T + 0.08, x1 - T - 0.08, z1 - T - 0.08];
    const [y0, y1] = [S + R - 0.05, S + R + 1.05];
    for (const [px, pz] of [[tx0, tz0], [tx1 - 0.06, tz0], [tx0, tz1 - 0.06], [tx1 - 0.06, tz1 - 0.06]]) cube(b, [px, pz, px + 0.06, pz + 0.06], y0, y1, STEEL_BLACK);
    cube(b, [tx0, tz0, tx1, tz0 + 0.06], y1 - 0.06, y1, STEEL_BLACK);
    cube(b, [tx0, tz1 - 0.06, tx1, tz1], y1 - 0.06, y1, STEEL_BLACK);
    for (let x = tx0; x <= tx1 - 0.05; x += (tx1 - tx0 - 0.05) / (low ? 3 : 7)) cube(b, [x, tz0, x + 0.05, tz1], y1 - 0.05, y1 - 0.01, STEEL_BLACK);
  }
}

/* ---------- The workshop (docs/workshop-plan.md, the owner's call: larger, detailed, walked into) ---------- */

const SHOP_FLOOR = '#77747e';
const SHOP_WALL = '#8d8a94';
const SHOP_CEILING = '#b9b5bd';
const HAZARD = toon('#f2c230');
const CHROME_M = toon('#c9c6d2');
const SCREEN_ON = neon('#59e3ff', 0.9, 1.5);
const STRIP = neon('#fff1d6', 0.9, 1.6);
const DRUM_BLUE = toon('#2f5f8f');
const DRUM_GREEN = toon('#3d7a55');
const RUBBER = toon('#1f1e25');

/** A tyre lying on its side (or stood on its tread, turned to face along x), a pale hub in it */
function tyre(b: Batch, x: number, y: number, z: number, r: number, stood: boolean, low: boolean, rubber: THREE.Material = RUBBER, hubM: THREE.Material = CHROME_M) {
  const g = new THREE.CylinderGeometry(r, r, 0.17, low ? 8 : 12);
  const hub = new THREE.CylinderGeometry(r * 0.52, r * 0.52, 0.175, low ? 6 : 10);
  if (stood) (g.rotateZ(Math.PI / 2), hub.rotateZ(Math.PI / 2));
  b.add(g.translate(x, y, z), rubber);
  b.add(hub.translate(x, y, z), hubM);
}

/**
 * The workshop against the north wall: black brick with a wide roller door up on the yard under a steel canopy, a
 * spanner and a wheel in his neon over it (what it is, at a glance), a strip of factory glass, tyres and drums by the
 * door. Inside, walked into: the bay with its lift, the bench under a pegboard, a tool chest, a tyre rack, shelves of
 * parts, a compressor and the console the menu is opened at
 */
function workshop(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = HOME.workshop;
  const { workshopH: H, workshopDoor: D } = HOME;
  const W = WALL;
  cube(b, [x0, z0, x1, z0 + W], S, S + H, LOFT_BRICK);
  cube(b, [x0, z0 + W, x0 + W, z1], S, S + H, LOFT_BRICK);
  cube(b, [x1 - W, z0 + W, x1, z1], S, S + H, LOFT_BRICK);
  cube(b, [x0 + W, z1 - W, D.x0, z1], S, S + H, LOFT_BRICK);
  cube(b, [D.x1, z1 - W, x1 - W, z1], S, S + H, LOFT_BRICK);
  cube(b, [D.x0, z1 - W, D.x1, z1], S + D.h, S + H, LINTEL);
  cube(b, [x0 - 0.04, z0 - 0.04, x1 + 0.04, z1 + 0.04], S + H, S + H + 0.12, COPING);
  cube(b, [x0 + 0.1, z0 + 0.1, x1 - 0.1, z1 - 0.1], S + H + 0.12, S + H + 0.132, FELT);
  // Inside it's lit as the garage is: the floor, the ceiling and the walls' inner faces in the shared neon paint
  const [ix0, iz0, ix1, iz1] = [x0 + W, z0 + W, x1 - W, z1 - W];
  const [mx, mz, iw, id] = [(ix0 + ix1) / 2, (iz0 + iz1) / 2, ix1 - ix0, iz1 - iz0];
  sheet(b, iw, id, -Math.PI / 2, 0, mx, ON, mz, paint(SHOP_FLOOR));
  sheet(b, iw, id, Math.PI / 2, 0, mx, S + H - 0.004, mz, paint(SHOP_CEILING, 0.9));
  sheet(b, iw, H, 0, 0, mx, S + H / 2, iz0 + 0.006, paint(SHOP_WALL, 0.92));
  sheet(b, id, H, 0, Math.PI / 2, ix0 + 0.006, S + H / 2, mz, paint(SHOP_WALL, 0.8));
  sheet(b, id, H, 0, -Math.PI / 2, ix1 - 0.006, S + H / 2, mz, paint(SHOP_WALL, 0.8));
  // (the south wall's inner face, either side of the door and over it)
  sheet(b, D.x0 - ix0, H, 0, Math.PI, (ix0 + D.x0) / 2, S + H / 2, iz1 - 0.006, paint(SHOP_WALL, 0.86));
  sheet(b, ix1 - D.x1, H, 0, Math.PI, (D.x1 + ix1) / 2, S + H / 2, iz1 - 0.006, paint(SHOP_WALL, 0.86));
  sheet(b, D.x1 - D.x0, H - D.h, 0, Math.PI, (D.x0 + D.x1) / 2, S + (H + D.h) / 2, iz1 - 0.006, paint(SHOP_WALL, 0.86));
  // The door's frame in black steel, the roller shutter rolled up in its box over the opening, a steel canopy
  for (const x of [D.x0 - 0.07, D.x1]) cube(b, [x, z1 + 0.004, x + 0.07, z1 + 0.05], S, S + D.h + 0.07, STEEL_BLACK);
  cube(b, [D.x0 - 0.07, z1 + 0.004, D.x1 + 0.07, z1 + 0.05], S + D.h, S + D.h + 0.07, STEEL_BLACK);
  cube(b, [D.x0, z1 - W - 0.2, D.x1, z1 - W], S + D.h - 0.02, S + D.h + 0.2, SHUTTER);
  cube(b, [D.x0 - 0.2, z1 + 0.05, D.x1 + 0.2, z1 + 0.75], S + D.h + 0.14, S + D.h + 0.19, STEEL_BLACK);
  cube(b, [D.x0 - 0.2, z1 + 0.72, D.x1 + 0.2, z1 + 0.756], S + D.h + 0.09, S + D.h + 0.126, HIS_NEON);
  // (what's inside is lit as the room is, in the shared neon paint: in plain toon, under the roof, it all stood in the dark)
  const I = {
    HAZARD: paint('#f2c230'), LIFT_STEEL: paint('#d2452f'), LIFT_DARK: paint('#3a3842'), CHEST_RED: paint('#c2362f'), DRAWER: paint('#8d2620'),
    CHROME_M: paint('#c9c6d2'), DRUM_BLUE: paint('#3b6fa3'), DRUM_GREEN: paint('#3d8a5c'), BOX_TAN: paint('#b08a5a'), TANK: paint('#3a6ea8'),
    BENCH: paint('#8a6642'), METAL: paint('#9a98a4'), TOOLBOX: paint('#c2362f'), PEGBOARD: paint('#7d6a50'), STEEL_BLACK: paint('#2a2932'),
    RUBBER: paint('#2b2a33'), PAD: paint('#615e6a'),
  };
  // The lift in the bay: two runways on their scissor legs, a ramp at each end, a yellow box painted round it
  const B = WORKSHOP_BAY;
  // (its runways and their legs rise and fall with the menu: garage.ts draws them; here, its base on the floor)
  for (const side of [-1, 1]) {
    const zc = B.z + side * (B.half[1] - 0.17);
    cube(b, [B.x - B.half[0] + 0.2, zc - 0.13, B.x + B.half[0] - 0.2, zc + 0.13], S, S + 0.03, I.LIFT_DARK);
  }
  cube(b, [B.x - 0.5, B.z - B.half[1] + 0.34, B.x + 0.5, B.z + B.half[1] - 0.34], S, S + 0.07, I.LIFT_DARK);
  const E = 0.3;
  for (const r of [
    [B.x - B.half[0] - E, B.z - B.half[1] - E, B.x + B.half[0] + E, B.z - B.half[1] - E + 0.06],
    [B.x - B.half[0] - E, B.z + B.half[1] + E - 0.06, B.x + B.half[0] + E, B.z + B.half[1] + E],
    [B.x - B.half[0] - E, B.z - B.half[1] - E, B.x - B.half[0] - E + 0.06, B.z + B.half[1] + E],
    [B.x + B.half[0] + E - 0.06, B.z - B.half[1] - E, B.x + B.half[0] + E, B.z + B.half[1] + E],
  ] as Rect[])
    flat(b, r, OVER, I.HAZARD);
  // What stands round the walls (home.ts WORKSHOP_THINGS, each solid)
  for (const t of WORKSHOP_THINGS) {
    const [a0, c0, a1, c1] = t.rect;
    const [cx, cz] = [(a0 + a1) / 2, (c0 + c1) / 2];
    if (t.kind === 'bench') {
      cube(b, [a0, c0, a1, c1], S + t.h - 0.06, S + t.h, I.BENCH);
      for (const x of [a0 + 0.04, a1 - 0.1]) cube(b, [x, c0 + 0.04, x + 0.06, c1 - 0.04], S, S + t.h - 0.06, I.METAL);
      cube(b, [a0 + 0.1, c0 + 0.04, a1 - 0.1, c1 - 0.06], S + 0.12, S + 0.15, I.BENCH);
      // The pegboard over it, the tools hung on it; a vice, a toolbox and a parts tray on the bench
      cube(b, [a0, z0 + W + 0.006, a1, z0 + W + 0.03], S + 0.78, S + 1.62, I.PEGBOARD);
      b.detail(() => {
        for (let x = a0 + 0.18, k = 0; x < a1 - 0.12; x += 0.3, k++) cube(b, [x, z0 + W + 0.03, x + 0.05 + (k % 3) * 0.03, z0 + W + 0.055], S + 0.92 + (k % 4) * 0.09, S + 1.5 - (k % 2) * 0.14, k % 3 ? I.METAL : I.CHEST_RED);
        cube(b, [a0 + 0.2, c0 + 0.12, a0 + 0.42, c1 - 0.12], S + t.h, S + t.h + 0.14, I.LIFT_DARK);
        cube(b, [a0 + 0.24, c1 - 0.14, a0 + 0.38, c1 - 0.02], S + t.h + 0.06, S + t.h + 0.12, I.CHROME_M);
        cube(b, [cx - 0.3, c0 + 0.1, cx + 0.15, c0 + 0.38], S + t.h, S + t.h + 0.16, I.TOOLBOX);
        cube(b, [a1 - 0.75, c0 + 0.12, a1 - 0.25, c1 - 0.1], S + t.h, S + t.h + 0.04, I.CHROME_M);
        if (!low) for (const dx of [0.62, 0.5, 0.38]) b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 6).translate(a1 - dx, S + t.h + 0.075, cz), I.STEEL_BLACK);
      });
    } else if (t.kind === 'chest') {
      // A red roller chest of drawers on castors, a chrome handle on each, a top box
      cube(b, [a0, c0, a1, c1], S + 0.06, S + t.h, I.CHEST_RED);
      cube(b, [a0 + 0.06, c0 + 0.12, a1, c1 - 0.12], S + t.h, S + t.h + 0.3, I.CHEST_RED);
      b.detail(() => {
        for (let y = 0.14; y < t.h - 0.06; y += 0.13) {
          cube(b, [a0 - 0.006, c0 + 0.04, a0, c1 - 0.04], S + y, S + y + 0.1, I.DRAWER);
          cube(b, [a0 - 0.02, cz - 0.2, a0 - 0.006, cz + 0.2], S + y + 0.04, S + y + 0.06, I.CHROME_M);
        }
        cube(b, [a0 + 0.054, c0 + 0.16, a0 + 0.06, c1 - 0.16], S + t.h + 0.05, S + t.h + 0.25, I.DRAWER);
      });
    } else if (t.kind === 'tyres') {
      // A steel rack, three shelves of tyres stood on their treads, facing the room
      for (const z of [c0, c1 - 0.05]) for (const x of [a0, a1 - 0.05]) cube(b, [x, z, x + 0.05, z + 0.05], S, S + t.h, I.STEEL_BLACK);
      for (const y of [0.08, 0.56, 1.04]) {
        cube(b, [a0, c0, a1, c1], S + y - 0.03, S + y, I.STEEL_BLACK);
        for (let z = c0 + 0.24; z < c1 - 0.15; z += 0.38) tyre(b, cx, S + y + 0.21, z, 0.21, true, low, I.RUBBER, I.CHROME_M);
      }
    } else if (t.kind === 'shelves') {
      for (const z of [c0, c1 - 0.05]) cube(b, [a0, z, a1, z + 0.05], S, S + t.h, I.STEEL_BLACK);
      for (const y of [0.1, 0.55, 1.0, 1.45]) cube(b, [a0, c0, a1, c1], S + y - 0.03, S + y, I.BENCH);
      b.detail(() => {
        // Boxes of parts, oil cans, a spare rim and a battery on the shelves
        for (let z = c0 + 0.14, k = 0; z < c1 - 0.3; z += 0.34, k++) {
          cube(b, [a0 + 0.05, z, a1 - 0.05, z + 0.26], S + 0.1, S + 0.32, k % 2 ? I.BOX_TAN : I.CHEST_RED);
          cube(b, [a0 + 0.06, z + 0.02, a1 - 0.08, z + 0.2], S + 0.55, S + 0.74 + (k % 3) * 0.05, k % 3 ? I.BOX_TAN : I.DRUM_BLUE);
          if (k % 2 === 0) b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8).translate(cx, S + 1.1, z + 0.12), k % 4 ? I.DRUM_GREEN : I.HAZARD);
          else cube(b, [a0 + 0.06, z, a1 - 0.06, z + 0.24], S + 1.0, S + 1.16, I.LIFT_DARK);
        }
        b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 12).rotateZ(Math.PI / 2).translate(cx, S + 1.63, cz), I.CHROME_M);
      });
    } else if (t.kind === 'console') {
      // The console the menu's opened at: a desk against the wall, a lit screen on an arm, a keyboard
      cube(b, [a0, c0, a1, c1], S + t.h - 0.05, S + t.h, I.STEEL_BLACK);
      for (const x of [a0 + 0.03, a1 - 0.09]) cube(b, [x, c0 + 0.03, x + 0.06, c1 - 0.03], S, S + t.h - 0.05, I.STEEL_BLACK);
      cube(b, [cx - 0.3, c1 - 0.1, cx + 0.3, c1 - 0.06], S + t.h + 0.12, S + t.h + 0.52, I.STEEL_BLACK);
      cube(b, [cx - 0.27, c1 - 0.116, cx + 0.27, c1 - 0.1], S + t.h + 0.15, S + t.h + 0.49, SCREEN_ON);
      cube(b, [cx - 0.03, c1 - 0.08, cx + 0.03, c1 - 0.02], S + t.h, S + t.h + 0.3, I.STEEL_BLACK);
      b.detail(() => cube(b, [cx - 0.2, c0 + 0.08, cx + 0.2, c0 + 0.22], S + t.h, S + t.h + 0.02, I.LIFT_DARK));
    } else if (t.kind === 'compressor') {
      // An air compressor: its tank lying on feet, the motor on top, a hose reel on the wall over it
      b.add(new THREE.CylinderGeometry(0.2, 0.2, a1 - a0 - 0.06, low ? 8 : 12).rotateZ(Math.PI / 2).translate(cx, S + 0.3, cz), I.TANK);
      for (const x of [a0 + 0.1, a1 - 0.16]) cube(b, [x, cz - 0.16, x + 0.06, cz + 0.16], S, S + 0.14, I.STEEL_BLACK);
      cube(b, [cx - 0.16, cz - 0.12, cx + 0.16, cz + 0.12], S + 0.5, S + t.h, I.LIFT_DARK);
      b.detail(() => b.add(new THREE.TorusGeometry(0.15, 0.04, 5, 12).translate(cx, S + 1.35, z0 + W + 0.06), I.HAZARD));
    } else {
      // Oil drums in the corner
      const n = Math.max(1, Math.round((a1 - a0) / 0.3));
      for (let k = 0; k < n; k++) b.add(new THREE.CylinderGeometry(0.135, 0.135, t.h, low ? 8 : 10).translate(a0 + 0.15 + k * ((a1 - a0 - 0.3) / Math.max(1, n - 1)), S + t.h / 2, cz), [I.DRUM_BLUE, I.DRUM_GREEN, I.CHEST_RED][k % 3]);
    }
  }
  // Strip lights over the bay and the bench; the bike's stand: a painted pad
  for (const z of [B.z - 0.75, B.z + 0.75]) cube(b, [B.x - 1.3, z - 0.04, B.x + 1.3, z + 0.04], S + H - 0.07, S + H - 0.03, STRIP);
  cube(b, [x1 - 3.4, z0 + W + 0.5, x1 - 0.9, z0 + W + 0.58], S + H - 0.07, S + H - 0.03, STRIP);
  flat(b, [WORKSHOP_BIKE.x - 0.95, WORKSHOP_BIKE.z - 0.4, WORKSHOP_BIKE.x + 0.95, WORKSHOP_BIKE.z + 0.4], OVER, I.PAD);
  // Over the door outside: a spanner crossed on a wheel in his neon, on a black steel board (what the place is)
  {
    const cx = (D.x0 + D.x1) / 2;
    const y = S + D.h + 0.6 > S + H - 0.1 ? S + H - 0.22 : S + D.h + 0.32;
    cube(b, [cx - 1.25, z1 + 0.004, cx + 1.25, z1 + 0.035], y - 0.2, y + 0.2, STEEL_BLACK);
    b.add(new THREE.TorusGeometry(0.13, 0.018, 5, 16).translate(cx - 0.75, y, z1 + 0.055), HIS_NEON);
    b.add(new THREE.TorusGeometry(0.05, 0.014, 5, 10).translate(cx - 0.75, y, z1 + 0.055), HIS_NEON);
    // (the spanner: a shaft and a ring at each end, laid along the board)
    cube(b, [cx - 0.35, z1 + 0.04, cx + 0.75, z1 + 0.07], y - 0.018, y + 0.018, HIS_NEON);
    for (const dx of [-0.42, 0.82]) b.add(new THREE.TorusGeometry(0.075, 0.018, 5, 12, Math.PI * 1.5).rotateZ(dx < 0 ? Math.PI * 0.25 : Math.PI * 1.25).translate(cx + dx, y, z1 + 0.055), HIS_NEON);
  }
  // A strip of factory glass high in the south wall east of the door, and one in the east wall
  cube(b, [D.x1 + 0.5, z1 + 0.004, x1 - 0.5, z1 + 0.02], S + 1.5, S + 2.0, LOFT_GLASS);
  cube(b, [x1 + 0.004 - 0.016, z0 + 1.0, x1 + 0.02, z1 - 1.0], S + 1.5, S + 2.0, LOFT_GLASS);
  b.detail(() => {
    // (the course at the walls' foot: round the three whole walls and the south one either side of the door)
    cube(b, [x0 - 0.012, z0 - 0.012, x1 + 0.012, z0 + 0.018], S, S + 0.12, LOFT_BRICK_DARK);
    cube(b, [x0 - 0.012, z0 + 0.018, x0 + 0.018, z1 + 0.012], S, S + 0.12, LOFT_BRICK_DARK);
    cube(b, [x1 - 0.018, z0 + 0.018, x1 + 0.012, z1 + 0.012], S, S + 0.12, LOFT_BRICK_DARK);
    cube(b, [x0 + 0.018, z1 - 0.018, D.x0 - 0.07, z1 + 0.012], S, S + 0.12, LOFT_BRICK_DARK);
    cube(b, [D.x1 + 0.07, z1 - 0.018, x1 - 0.018, z1 + 0.012], S, S + 0.12, LOFT_BRICK_DARK);
    // The windows' steel bars; the shutter's slats; a drain across the door's foot; hazard chevrons at its jambs
    for (let x = D.x1 + 0.5; x <= x1 - 0.49; x += 0.4) cube(b, [x - 0.012, z1 + 0.02, x + 0.012, z1 + 0.03], S + 1.5, S + 2.0, STEEL_BLACK);
    for (let z = z0 + 1.0; z <= z1 - 0.99; z += 0.4) cube(b, [x1 + 0.02, z - 0.012, x1 + 0.03, z + 0.012], S + 1.5, S + 2.0, STEEL_BLACK);
    flat(b, [D.x0 + 0.1, z1 + 0.1, D.x1 - 0.1, z1 + 0.34], OVER, JOINT);
    for (const x of [D.x0 - 0.07, D.x1]) for (let k = 0; k < 4; k++) cube(b, [x - 0.004, z1 + 0.05, x + 0.074, z1 + 0.056], S + 0.08 + k * 0.2, S + 0.18 + k * 0.2, HAZARD);
    // Outside by the door: a stack of tyres and two drums against the wall east of it, a floor jack inside by the lift
    for (let k = 0; k < 3; k++) tyre(b, D.x1 + 0.95, S + 0.09 + k * 0.17, z1 + 0.34, 0.27, false, low);
    for (const [dx, m] of [[1.7, DRUM_BLUE], [2.05, DRUM_GREEN]] as const) b.add(new THREE.CylinderGeometry(0.15, 0.15, 0.5, low ? 8 : 10).translate(D.x1 + dx, S + 0.25, z1 + 0.22), m);
    cube(b, [B.x + B.half[0] + 0.55, B.z + 0.9, B.x + B.half[0] + 1.05, B.z + 1.1], S + 0.03, S + 0.1, I.CHEST_RED);
    cube(b, [B.x + B.half[0] + 1.0, B.z + 0.97, B.x + B.half[0] + 1.4, B.z + 1.03], S + 0.1, S + 0.13, I.STEEL_BLACK);
    if (!low) {
      // Cones by the bay, a creeper board, extraction ducting along the ceiling
      for (const dx of [-B.half[0] - 0.5, B.half[0] + 0.5]) b.add(new THREE.ConeGeometry(0.08, 0.24, 8).translate(B.x + dx, S + 0.12, B.z + B.half[1] + 0.55), SOCK);
      cube(b, [B.x - 0.4, B.z - B.half[1] - 0.75, B.x + 0.4, B.z - B.half[1] - 0.45], S + 0.03, S + 0.07, I.LIFT_DARK);
      b.add(new THREE.CylinderGeometry(0.09, 0.09, x1 - x0 - 1.2, 8).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, S + H - 0.2, z0 + W + 0.25), I.CHROME_M);
    }
  });
}

/** The lawns and what's on them, and the path from the front door */
function gardens(b: Batch, low: boolean) {
  const [nw] = HOME.lawns;
  for (const r of HOME.lawns) flat(b, [r[0] + 0.05, r[1] + 0.05, r[2] - 0.05, r[3] - 0.05], ON, LAWN);
  // A path of flags from the front door out into the yard
  flat(b, [HOME.door[0] - 0.6, HOME.door[1] - 2.2, HOME.door[0] + 0.6, HOME.door[1] - 0.02], ON, FLAGS);
  // His D set in the paving in front of the garage, inlaid in black steel (the yard's pale stone, docs/garden-plan.md Phase 1:
  // it was the coping's stone), read from the gates (at every distance: it's seen from the terrace and the Close)
  mark(b, STEEL_BLACK, 1.5, V(HOME.garage[2] + 1.9, OVER, (HOME.carDoor.z1 + HOME.bikeDoor.z0) / 2), V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0), { t: 0.26 });
  // The planters by the front door, black steel with a clipped shrub in each
  for (const r of PLANTERS) {
    cube(b, r, S, S + PLANTER_H, PLANTER);
    b.add(new THREE.SphereGeometry(0.2, low ? 6 : 8, low ? 4 : 6).scale(0.8, 1.1, 1.2).translate((r[0] + r[2]) / 2, S + PLANTER_H + 0.15, (r[1] + r[3]) / 2), SHRUB);
  }
  // The yard's bollards: black posts, their caps lit
  for (const [x, z] of BOLLARDS) {
    // (phones: six sides, not eight)
    const n = low ? 6 : 8;
    b.add(new THREE.CylinderGeometry(BOLLARD.r, BOLLARD.r, BOLLARD.h - 0.06, n).translate(x, S + (BOLLARD.h - 0.06) / 2, z), STEEL_BLACK);
    b.add(new THREE.CylinderGeometry(BOLLARD.r * 0.9, BOLLARD.r * 0.9, 0.06, n).translate(x, S + BOLLARD.h - 0.03, z), CAP);
  }
  // The yard's trees (docs/garden-plan.md Phase 1): a square black steel planter, its soil, a slim trunk and a clipped
  // round crown in the north-west tree's green (at every distance: they break up the yard seen from the terrace and high)
  for (const [x, z] of YARD_TREES) {
    const { half: r, h, top } = YARD_TREE;
    cube(b, [x - r, z - r, x + r, z + r], S, S + h, PLANTER);
    flat(b, [x - r + 0.04, z - r + 0.04, x + r - 0.04, z + r - 0.04], S + h - 0.03, LOFT_BRICK_DARK);
    b.add(new THREE.CylinderGeometry(0.05, 0.07, top - h - 0.5, low ? 5 : 6).translate(x, S + h - 0.03 + (top - h - 0.5) / 2, z), TRUNK_M);
    b.add(new THREE.SphereGeometry(0.5, low ? 7 : 10, low ? 5 : 7).scale(1, 1.1, 1).translate(x, S + top - 0.55, z), CROWN);
    // (an uplight at the planter's lip, warm, near only)
    b.detail(() => b.add(new THREE.SphereGeometry(0.03, 5, 4).translate(x + r - 0.06, S + h + 0.02, z - r + 0.06), glow(PAL.warm)));
  }
  // The garden's paths (docs/garden-plan.md Phase 2): stepping stones in the coping's pale stone, a hair proud of the
  // lawn, each turned to its path; low black posts beside them with the bollards' soft caps (at every distance: the
  // stones are what reads as a path from the terrace, the caps by night)
  for (const st of pathStones()) {
    const g = new THREE.BoxGeometry(st.w, 0.018, st.d).rotateY(st.turn);
    g.deleteAttribute('uv');
    b.add(g.translate(st.x, ON + 0.003 + 0.009, st.z), COPING);
  }
  for (const [x, z] of PATH_LIGHTS) {
    const n = low ? 6 : 8;
    const { r, h } = PATH_LIGHT;
    b.add(new THREE.CylinderGeometry(r, r, h - 0.04, n).translate(x, S + (h - 0.04) / 2, z), STEEL_BLACK);
    b.add(new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.04, n).translate(x, S + h - 0.02, z), CAP);
  }
  // The tree in the north-west corner (at every distance: it shows over the wall)
  const [tx, tz] = [nw[0] + 2.2, nw[1] + 2.4];
  b.add(new THREE.CylinderGeometry(0.14, 0.18, 1.3, 7).translate(tx, S + 0.65, tz), TRUNK_M);
  b.add(new THREE.SphereGeometry(1.25, low ? 7 : 10, low ? 5 : 7).scale(1, 0.85, 1).translate(tx, S + 2.1, tz), CROWN);
  b.detail(() => {
    // A bench under it, facing the yard (the east lawn's washing line made way for the pool, Phase 6d)
    cube(b, [tx + 1.6, tz - 0.7, tx + 2.0, tz + 0.7], S + 0.22, S + 0.27, BENCH);
    cube(b, [tx + 1.6, tz - 0.7, tx + 1.65, tz + 0.7], S + 0.27, S + 0.5, BENCH);
    for (const z of [tz - 0.6, tz + 0.55]) cube(b, [tx + 1.62, z, tx + 1.98, z + 0.05], S, S + 0.22, METAL);
  });
  kitchenAndFire(b, low);
}

/* ---------- The outdoor kitchen and the firepit (docs/garden-plan.md Phase 3) ---------- */

/** The outdoor kitchen under its pergola on the east lawn, and the firepit with its bench and chairs on the north-west lawn; in the compound's paints (looks only) */
function kitchenAndFire(b: Batch, low: boolean) {
  // The counter: pale stone (the coping's, so it reads in the wall's shade), a dark worktop a hair over it on every side, black steel doors' lines and handles on its lawn side
  const [kx0, kz0, kx1, kz1] = KITCHEN;
  const H = KITCHEN_H;
  cube(b, KITCHEN, S, S + H - 0.04, COPING);
  cube(b, [kx0 - 0.02, kz0 - 0.03, kx1 + 0.02, kz1], S + H - 0.04, S + H, DARK);
  // The grill: a black steel box set in the worktop, its hood closed, a steel handle along its front
  const gx = kx0 + 1.3;
  cube(b, [gx - 0.36, kz0 + 0.05, gx + 0.36, kz1 - 0.06], S + H, S + H + 0.05, STEEL_BLACK);
  const hood = new THREE.CylinderGeometry(0.17, 0.17, 0.7, low ? 6 : 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.6, 1);
  hood.deleteAttribute('uv');
  b.add(hood.translate(gx, S + H + 0.05, (kz0 + kz1) / 2 + 0.01), STEEL_BLACK);
  // The sink at the east end: a steel basin's rim a hair over the worktop, a tall steel tap
  const sx = kx1 - 0.55;
  cube(b, [sx - 0.22, kz0 + 0.08, sx + 0.22, kz1 - 0.12], S + H, S + H + 0.006, METAL);
  rod(b, V(sx, S + H, kz1 - 0.08), V(sx, S + H + 0.26, kz1 - 0.08), 0.012, METAL);
  rod(b, V(sx, S + H + 0.26, kz1 - 0.08), V(sx, S + H + 0.26, kz1 - 0.2), 0.012, METAL);
  b.detail(() => {
    for (let x = kx0 + 0.6; x < kx1 - 0.2; x += 0.6) {
      cube(b, [x - 0.006, kz0 - 0.006, x + 0.006, kz0], S + 0.04, S + H - 0.08, STEEL_BLACK);
      if (!low) cube(b, [x - 0.2, kz0 - 0.02, x - 0.1, kz0], S + H - 0.14, S + H - 0.12, METAL);
    }
    if (!low) rod(b, V(gx - 0.25, S + H + 0.1, kz0 + 0.02), V(gx + 0.25, S + H + 0.1, kz0 + 0.02), 0.01, METAL);
  });
  // The stools: a black steel post, his magenta seat (the loungers' cushions)
  for (const [x, z] of KITCHEN_STOOLS) {
    b.add(new THREE.CylinderGeometry(0.025, 0.06, STOOL.h - 0.05, low ? 5 : 7).translate(x, S + (STOOL.h - 0.05) / 2, z), STEEL_BLACK);
    b.add(new THREE.CylinderGeometry(STOOL.r, STOOL.r, 0.05, low ? 7 : 10).translate(x, S + STOOL.h - 0.025, z), toon(PAL.magenta));
  }
  // The pergola: four black steel posts, beams along its front and back, slats across between them; warm lights strung
  // along its front beam (near only, not on phones)
  const [px0, pz0, px1, pz1] = PERGOLA.rect;
  const P = PERGOLA.post;
  const top = S + PERGOLA.h;
  for (const [x, z] of PERGOLA_POSTS) cube(b, [x - P, z - P, x + P, z + P], S, top, STEEL_BLACK);
  for (const z of [pz0, pz1]) cube(b, [px0 - P, z - P, px1 + P, z + P], top - 0.08, top, STEEL_BLACK);
  for (let x = px0 + 0.3; x < px1 - 0.1; x += 0.38) cube(b, [x - 0.02, pz0 - 0.1, x + 0.02, pz1 + 0.1], top, top + 0.05, STEEL_BLACK);
  b.detail(() => {
    if (!low) for (let k = 0; k <= 10; k++) b.add(new THREE.SphereGeometry(0.028, 5, 4).translate(px0 + ((px1 - px0) * k) / 10, top - 0.14 - Math.sin((k / 10) * Math.PI) * 0.12, pz0 - 0.06), glow(PAL.warm));
  });

  // The firepit: a low round stone bowl, its rim a darker ring, a bed of embers in it, warm glints (the flames are
  // `firepitFlames()`, on the main thread: they move)
  const { x: fx0, z: fz0, r: fr, h: fh } = FIREPIT;
  const n = low ? 10 : 16;
  const bowl = new THREE.CylinderGeometry(fr, fr * 0.85, fh, n);
  bowl.deleteAttribute('uv');
  b.add(bowl.translate(fx0, S + fh / 2, fz0), LOFT_STONE);
  const rim = new THREE.CylinderGeometry(fr + 0.02, fr + 0.02, 0.03, n);
  rim.deleteAttribute('uv');
  b.add(rim.translate(fx0, S + fh + 0.012, fz0), LOFT_BRICK_DARK);
  const bed = new THREE.CircleGeometry(fr - 0.06, n).rotateX(-Math.PI / 2);
  bed.deleteAttribute('uv');
  b.add(bed.translate(fx0, S + fh + 0.03, fz0), DARK);
  b.detail(() => {
    for (let k = 0; k < (low ? 4 : 7); k++) {
      const a = k * 2.3;
      const rr = 0.08 + (k % 3) * 0.08;
      b.add(new THREE.SphereGeometry(0.035, 5, 4).translate(fx0 + Math.cos(a) * rr, S + fh + 0.04, fz0 + Math.sin(a) * rr), glow(PAL.warm));
    }
  });
  // The bench: stone pieces round the pit's south half, a dark timber seat on each
  for (const p of fireBench()) {
    const seat = new THREE.BoxGeometry(p.len, FIRE_BENCH.h - 0.04, FIRE_BENCH.w).rotateY(p.turn);
    seat.deleteAttribute('uv');
    b.add(seat.translate(p.x, S + (FIRE_BENCH.h - 0.04) / 2, p.z), LOFT_STONE);
    const top2 = new THREE.BoxGeometry(p.len + 0.02, 0.04, FIRE_BENCH.w + 0.02).rotateY(p.turn);
    top2.deleteAttribute('uv');
    b.add(top2.translate(p.x, S + FIRE_BENCH.h - 0.02, p.z), BENCH);
  }
  // The chairs: low, in the cabana sofa's teal, their backs away from the pit
  for (const [x, z] of FIRE_CHAIRS) {
    const C = FIRE_CHAIR.half;
    const away = Math.sign(x - fx0);
    cube(b, [x - C, z - C, x + C, z + C], S, S + 0.22, CHAIR);
    cube(b, away > 0 ? [x + C - 0.1, z - C, x + C, z + C] : [x - C, z - C, x - C + 0.1, z + C], S + 0.22, S + FIRE_CHAIR.h, CHAIR);
    b.detail(() => {
      for (const zz of [z - C, z + C - 0.08]) cube(b, [x - C + 0.02, zz, x + C - 0.02, zz + 0.08], S + 0.22, S + 0.3, CHAIR);
    });
  }
}

/** The firepit's flames (docs/garden-plan.md Phase 3): a few small warm cones in one mesh on the main thread, swaying in height; shown only while the camera is outside the house and near; still under reduced motion */
export function firepitFlames(scene: THREE.Scene, tick: ((f: Tick) => void) | undefined, low: boolean) {
  const { x, z, h } = FIREPIT;
  const parts: THREE.BufferGeometry[] = [];
  const k = low ? 3 : 5;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2;
    const rr = i ? 0.12 : 0;
    const tall = i ? 0.2 + (i % 2) * 0.06 : 0.32;
    const g = new THREE.ConeGeometry(i ? 0.06 : 0.09, tall, 5, 1, true).translate(Math.cos(a) * rr, tall / 2, Math.sin(a) * rr);
    g.deleteAttribute('uv');
    parts.push(g);
  }
  // (one instance, shown only while the camera's outside the house and within 40 of the pit: set as it's drawn, so it
  // holds under reduced motion, when the city's ticks run on its first frame only; elsewhere it counts no draw call)
  const mesh = new THREE.InstancedMesh(mergeGeometries(parts, false)!, glowMat('#ff9a3c', 0.85, null), 1);
  const pose = new THREE.Matrix4();
  const at = new THREE.Vector3(x, S + h + 0.02, z);
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3(1, 1, 1);
  mesh.setMatrixAt(0, pose.compose(at, turn, size));
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name = 'home-firepit-flames';
  const m = new THREE.Vector3();
  mesh.onBeforeRender = (_r, _s, cam) => {
    m.setFromMatrixPosition(cam.matrixWorld);
    mesh.count = Math.hypot(m.x - x, m.z - z) < 40 && !inHouse(m.x, m.z, m.y) ? 1 : 0;
  };
  scene.add(fx(mesh));
  // (the flames sway in height, still under reduced motion)
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const up = new THREE.Vector3(0, 1, 0);
  let t = 0;
  tick?.(({ dt }) => {
    if (still || mesh.count === 0) return;
    t += dt;
    size.set(1, 0.85 + Math.sin(t * 7.1) * 0.1 + Math.sin(t * 12.7) * 0.06, 1);
    turn.setFromAxisAngle(up, Math.sin(t * 1.3) * 0.4);
    mesh.setMatrixAt(0, pose.compose(at, turn, size));
    mesh.instanceMatrix.needsUpdate = true;
  });
}

/* ---------- The pool and the cabana on the east lawn (docs/compound-plan.md Phase 6d) ---------- */

/** The pool's water lit from under it: its own colour by day, glowing softly at night (under the bloom's threshold) */
const POOL_WATER = neon('#2bb8d8', 0.95, 0.75);
const POOL_DEEP = neon('#1f8fb8', 0.95, 0.7);
const LINEN = toon('#ecebe6');
const DRAPE = toon('#f3efe6');

/** The pool (its stone edge, the water, lights under it), the loungers and an umbrella, the cabana */
function poolside(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = POOL;
  const E = POOL_EDGE;
  // The edge: stone, a hair proud of the lawn; the water inside it a little lower, darker at its deep end
  for (const r of [[x0, z0, x1, z0 + E], [x0, z1 - E, x1, z1], [x0, z0 + E, x0 + E, z1 - E], [x1 - E, z0 + E, x1, z1 - E]] as Rect[]) cube(b, r, S, S + 0.06, LOFT_STONE);
  flat(b, [x0 + E, z0 + E, x1 - E, z1 - E], S + 0.03, POOL_WATER);
  flat(b, [x1 - E - 1.6, z0 + E, x1 - E, z1 - E], S + 0.034, POOL_DEEP);
  // (a lane line down it, and lights along its sides under the water, cyan)
  flat(b, [x0 + E + 0.3, (z0 + z1) / 2 - 0.02, x1 - E - 0.3, (z0 + z1) / 2 + 0.02], S + 0.038, POOL_DEEP);
  b.detail(() => {
    for (let x = x0 + 0.8; x < x1 - 0.5; x += 1.4)
      for (const z of [z0 + E + 0.02, z1 - E - 0.02]) b.add(new THREE.SphereGeometry(0.03, 5, 4).translate(x, S + 0.035, z), glow(PAL.cyan));
  });
  // The loungers: a white frame, a cushion, the back raised at the pool's side
  for (const [a0, c0, a1, c1] of LOUNGERS) {
    cube(b, [a0, c0, a1, c1], S + 0.12, S + 0.18, LINEN);
    cube(b, [a0 + 0.03, c0 + 0.03, a1 - 0.03, c1 - 0.25], S + 0.18, S + 0.22, toon(PAL.magenta));
    cube(b, [a0 + 0.03, c1 - 0.25, a1 - 0.03, c1 - 0.03], S + 0.18, S + 0.42, LINEN);
    if (!low) for (const [x, z] of [[a0 + 0.02, c0 + 0.02], [a1 - 0.06, c0 + 0.02], [a0 + 0.02, c1 - 0.06], [a1 - 0.06, c1 - 0.06]]) cube(b, [x, z, x + 0.04, z + 0.04], S, S + 0.12, STEEL_BLACK);
  }
  // An umbrella between the first two loungers, his magenta
  const [ux, uz] = [(LOUNGERS[0][2] + LOUNGERS[1][0]) / 2, (LOUNGERS[0][1] + LOUNGERS[0][3]) / 2];
  rod(b, V(ux, S, uz), V(ux, S + 1.25, uz), 0.02, STEEL_BLACK);
  const um = new THREE.ConeGeometry(0.75, 0.3, low ? 6 : 8);
  um.deleteAttribute('uv');
  b.add(um.translate(ux, S + 1.3, uz), toon(PAL.magenta));
  // The cabana: black steel posts and a flat roof with a fascia, its back in the loft's brick, his neon along the
  // roof's front edge, white drapes tied back at the front posts, a sofa under it, a string of lights
  const [cx0, cz0, cx1, cz1] = CABANA;
  const H = CABANA_H;
  for (const [px, pz] of CABANA_POSTS) cube(b, [px - 0.05, pz - 0.05, px + 0.05, pz + 0.05], S, S + H, STEEL_BLACK);
  cube(b, [cx0 - 0.1, cz0 - 0.1, cx1 + 0.1, cz1 + 0.1], S + H, S + H + 0.12, STEEL_BLACK);
  cube(b, [cx0 - 0.08, cz0 - 0.124, cx1 + 0.08, cz0 - 0.1], S + H + 0.03, S + H + 0.054, HIS_NEON);
  cube(b, [cx0 + 0.12, cz1 - 0.1, cx1 - 0.12, cz1 - 0.02], S, S + 1.0, LOFT_BRICK);
  const [sx0, sz0, sx1, sz1] = CABANA_SOFA;
  cube(b, [sx0, sz0, sx1, sz1 - 0.18], S, S + 0.22, CHAIR);
  cube(b, [sx0, sz1 - 0.18, sx1, sz1], S, S + 0.42, CHAIR);
  for (const x of [sx0, sx1 - 0.12]) cube(b, [x, sz0, x + 0.12, sz1], S + 0.22, S + 0.3, CHAIR);
  b.detail(() => {
    for (const x of [sx0 + 0.3, sx1 - 0.7]) cube(b, [x, sz1 - 0.28, x + 0.36, sz1 - 0.18], S + 0.22, S + 0.4, toon(PAL.magenta));
    for (const [px, pz] of CABANA_POSTS.slice(0, 2)) {
      const g = new THREE.CylinderGeometry(0.1, 0.16, H - 0.15, low ? 5 : 7);
      g.deleteAttribute('uv');
      b.add(g.translate(px, S + (H - 0.15) / 2 + 0.08, pz + 0.12), DRAPE);
    }
    if (!low) for (let k = 0; k <= 8; k++) b.add(new THREE.SphereGeometry(0.03, 5, 4).translate(cx0 + 0.2 + ((cx1 - cx0 - 0.4) * k) / 8, S + H - 0.12 - Math.sin((k / 8) * Math.PI) * 0.15, cz0 + 0.1), glow(PAL.warm));
  });
}

/** The curtains' cloth, lit from inside as the room is: the media wall's deep green (docs/interior-plan.md Phase 4: it was red) */
const CURTAIN_GREEN = '#2f5546';
/** How long they take to draw back (s) */
const DRAW_BACK = 1.4;

/**
 * The room's curtains (home.ts `CURTAIN`, `curtainPanels()`; docs/spawn-plan.md Phase 2): a pair a window in one instanced
 * mesh on the main thread, drawn while he wakes and the street outside loads, drawn back once it's ready
 * (spawn.ts `curtains`); under reduced motion they're simply open or shut
 */
export function addCurtains(scene: THREE.Scene, tick: (f: Tick) => void) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = new THREE.BoxGeometry(1, CURTAIN.y1 - CURTAIN.y0, 1);
  g.deleteAttribute('uv');
  const mesh = moving(new THREE.InstancedMesh(g, neon(new THREE.Color(CURTAIN_GREEN).multiplyScalar(SIDE_Z), DAY, NIGHT), ROOM_WINDOWS.length * 2));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.name = 'home-curtains';
  const m4 = new THREE.Matrix4();
  const y = S + (CURTAIN.y0 + CURTAIN.y1) / 2;
  let k = curtains.open ? 1 : 0;
  const place = () => {
    curtainPanels(k).forEach(([x0, z0, x1, z1], i) => mesh.setMatrixAt(i, m4.makeScale(x1 - x0, 1, z1 - z0).setPosition((x0 + x1) / 2, y, (z0 + z1) / 2)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  place();
  scene.add(mesh);
  const follow: Tick = ({ dt }) => {
    const want = curtains.open ? 1 : 0;
    if (k === want) return;
    k = reduced ? want : want > k ? Math.min(want, k + dt / DRAW_BACK) : Math.max(want, k - dt / DRAW_BACK);
    place();
  };
  // (a still city's too: they open once the street's ready, him standing where he woke; stillticks.ts)
  follow.always = true;
  tick(follow);
}

export function registerHome(low: boolean) {
  site('home', [HOME_LAND[0] - 1, HOME_LAND[1] - 1, HOME_LAND[2] + 1, HOME_LAND[3] + 1], (into) => {
    const b = new Batch();
    wall(b, low);
    garage(b, low);
    house(b, low);
    workshop(b, low);
    gardens(b, low);
    showpiece(b, low);
    poolside(b, low);
    helipad(b, low);
    b.build(into, { cast: true, receive: true });
    inside(into, low);
  });
}

/**
 * The house's palette (docs/interior-plan.md, the owner's pick: dark luxe): warm charcoal walls and a deep green on
 * the feature walls, walnut boards and joinery, black marble, brushed brass, emerald velvet and cognac leather; his
 * magenta only as an accent
 */
const WALLS_IN = '#5a5560';
const FEATURE = '#2f5546';
const SKIRT = '#2a2830';
const LAMINATE = '#76503a';
const BOARD_LINE = '#5a3a28';
const CEILING_IN = '#625d68';
const WINDOW = '#bfe3f2';
/** The hall's mirror: pale like the windows were, but lit by the room at night, not dark with the sky */
const MIRROR = '#bfe3f3';
const FRAME = '#1d1c22';
const SOFA = '#1f6b52';
const RUG_EDGE = '#7a7068';
const RUG_FIELD = '#a39a8f';
const WOOD = '#7a5236';
const WOOD_DARK = '#4a2f1d';
const MARBLE = '#24232a';
const VEIN = '#cfc9bf';
/** The bathroom's stone: a softer charcoal marble than the tables' black, so the small room doesn't read as a void */
const BATH_STONE = '#57545f';
const BATH_FLOOR = '#3a3842';
const BRASS = '#c9a24a';
const COGNAC = '#a0602f';
const CREAM = '#e9e1d2';
/** The fire's flame along the media wall: small and bright, a line, not a lit panel */
const FLAME = neon('#ffa24a', 1.1, 1.35);
const SCREEN = '#15141c';

/**
 * The room is lit from inside (Phase 5): its surfaces are in the shared neon paint, which takes no light from the
 * sky, at `DAY` of their colour by day and `NIGHT` at night (the lamps on), so it's never as dark as the street
 * outside. Unlit paint has no shading of its own, so each box's top, its sides across the room and its sides along
 * it take three shades of its colour (`TOP`, `SIDE_Z`, `SIDE_X`): the shapes still read. All under the bloom's
 * threshold: a lit room, not a glowing one.
 */
const DAY = 0.95;
/** (docs/den-plan.md Phase 3, lower light at night: the rooms a shade dimmer after dark, so the lamps' pools carry them) */
const NIGHT = 0.66;
/** The windows' glass at night: the dark outside, not the day's sky (docs/spawn-plan.md Phase 4) */
const NIGHT_PANE = 0.04;
const [TOP, SIDE_Z, SIDE_X] = [1, 0.86, 0.74];
const shades = new Map<string, THREE.Material>();
function paint(hex: string, k = 1) {
  const key = `${hex}:${k}`;
  let m = shades.get(key);
  if (!m) shades.set(key, (m = neon(new THREE.Color(hex).multiplyScalar(k), DAY, hex === WINDOW ? NIGHT_PANE : NIGHT)));
  return m;
}
/*
 * The lights by floor (docs/den-plan.md Phase 4): each floor's switch by the stairs (home.ts `homeLights`) turns its
 * lamps, ceiling lights and the coves' wash off or on. They're told apart by height (the den's under the room's
 * floor, the room's under the upstairs' floor), so one material does every floor's and one uniform says which are on,
 * read as each frame is drawn
 */
const FLOORS_ON = new THREE.Vector3(1, 1, 1);
const FLOORS_U = {
  get value() {
    return FLOORS_ON.set(+homeLights.base, +homeLights.room, +homeLights.up);
  },
};
/**
 * A material `m` darkened on the floors whose lights are off: its colour there becomes `off` (GLSL, of `c`, the colour
 * lit). `perVertex`: only where its geometry's `homeLamp` attribute is 1 (`lampFlag()`: the pools of light from lamps,
 * not the screens', the racks' or the fire's in the same mesh)
 */
function byFloor<M extends THREE.Material>(m: M, key: string, off: string, perVertex = false): M {
  const [cutBase, cutUp] = [(S - 0.06).toFixed(3), (S + UP_Y - 0.06).toFixed(3)];
  m.onBeforeCompile = (sh) => {
    sh.uniforms.homeFloors = FLOORS_U as unknown as THREE.IUniform;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying float vHomeY;\nvarying float vHomeLamp;${perVertex ? '\nattribute float homeLamp;' : ''}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>\n  vHomeLamp = ${perVertex ? 'homeLamp' : '1.0'};\n#ifdef USE_INSTANCING\n  vHomeY = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;\n#else\n  vHomeY = (modelMatrix * vec4(transformed, 1.0)).y;\n#endif`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 homeFloors;\nvarying float vHomeY;\nvarying float vHomeLamp;')
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>\n  float homeOn = mix(1.0, vHomeY < ${cutBase} ? homeFloors.x : vHomeY < ${cutUp} ? homeFloors.y : homeFloors.z, vHomeLamp);\n  vec3 c = gl_FragColor.rgb;\n  gl_FragColor.rgb = ${off};`,
      );
  };
  m.customProgramCacheKey = () => `home-floors:${key}`;
  return m;
}
/**
 * The house's lamps' warm glow (the ceiling lights, the pendants, the lamps' bulbs, the picture lights, the stair's
 * strips): as the lights' own neon (`glow()`), switched by floor; off, a dull bulb. Its own material, so a Batch draws
 * it apart from its other neon: a draw call more where the lamps are
 */
/** Flag a pool of light's geometry as a lamp's (1) or not (0), for `byFloor()`'s `perVertex` */
function lampFlag(g: THREE.BufferGeometry, lamp: boolean) {
  g.setAttribute('homeLamp', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(lamp ? 1 : 0), 1));
  return g;
}
const LAMP = siteMat('home-lamp', byFloor(lit(new THREE.MeshBasicMaterial({ color: PAL.warm }), 0.6, 2.4), 'lamp', 'mix(vec3(0.22, 0.2, 0.17), c, homeOn)'));

/** A plane w by h turned to face the way (`rx`, `ry`) turn it, its middle at x, y, z */
function sheet(b: Batch, w: number, h: number, rx: number, ry: number, x: number, y: number, z: number, m: THREE.Material) {
  const g = new THREE.PlaneGeometry(w, h).rotateX(rx).rotateY(ry);
  g.deleteAttribute('uv');
  b.add(g.translate(x, y, z), m);
}
/** A box in the room: its top and four sides, each in its shade (no bottom: it stands on something) */
function icube(b: Batch, [x0, z0, x1, z1]: Rect, y0: number, y1: number, hex: string) {
  const [cx, cz, cy, w, d, h] = [(x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2, x1 - x0, z1 - z0, y1 - y0];
  sheet(b, w, d, -Math.PI / 2, 0, cx, y1, cz, paint(hex, TOP));
  sheet(b, w, h, 0, 0, cx, cy, z1, paint(hex, SIDE_Z));
  sheet(b, w, h, 0, Math.PI, cx, cy, z0, paint(hex, SIDE_Z));
  sheet(b, d, h, 0, Math.PI / 2, x1, cy, cz, paint(hex, SIDE_X));
  sheet(b, d, h, 0, -Math.PI / 2, x0, cy, cz, paint(hex, SIDE_X));
}
const iflat = (b: Batch, [x0, z0, x1, z1]: Rect, y: number, hex: string) => sheet(b, x1 - x0, z1 - z0, -Math.PI / 2, 0, (x0 + x1) / 2, y, (z0 + z1) / 2, paint(hex));
/** A wall's inner face: w wide from y0 to y1, its middle at cx, cz, turned by `turn` to face into the room */
const face = (b: Batch, cx: number, cz: number, w: number, y0: number, y1: number, turn: number, hex: string, k = 1) => sheet(b, w, y1 - y0, 0, turn, cx, (y0 + y1) / 2, cz, paint(hex, k));

const STEEL = '#8a8d96';
/** The refit's colours (docs/compound-plan.md Phase 2): black steel and dark units, a pale worktop, his magenta */
const INK = '#1d1c22';
const PALE_TOP = '#e9e6e1';
const LEAF = TREE.crowns[0];
const SHELF_BACK = '#2a2733';
const PRINT_PAPER = '#f1eee8';
/** A glow inside, softer than the street's neon: the telly's backlight and the island's strip, his magenta */
const BACKLIGHT = neon(PAL.magenta, 1.2, 1.4);

/** A rod from a to c, `r` thick (the stairs' rail and stringer, the pendant's cord) */
function rod(b: Batch, a: THREE.Vector3, c: THREE.Vector3, r: number, m: THREE.Material) {
  const d = c.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 5);
  g.deleteAttribute('uv');
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  b.add(g.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2), m);
}
/** A small round thing in the room's paint: a cylinder `r0` at the top, `r1` at the foot, from y0 to y1 */
const drum = (b: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, hex: string, n = 8) => {
  const g = new THREE.CylinderGeometry(r0, r1, y1 - y0, n);
  g.deleteAttribute('uv');
  b.add(g.translate(x, (y0 + y1) / 2, z), paint(hex));
};

/** The room inside (home.ts `ROOM`, `FURNITURE`) */
function inside(into: THREE.Object3D, low: boolean) {
  const b = new Batch();
  // (a hair inside the shell's inner faces, which the house's own walls draw: nothing flush)
  const G = 0.006;
  const [x0, z0, x1, z1] = [ROOM[0] + G, ROOM[1] + G, ROOM[2] - G, ROOM[3] - G];
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  const top = S + CEIL;
  // The four walls' inner faces (north faces south into the room, and so on), the floor and the ceiling
  // (a shade darker than upstairs, so the lamps' pools read: docs/house-detail-plan.md Phase 2, `homeGlow()`)
  face(b, cx, z0, w, S, top, 0, WALLS_IN, 0.84);
  face(b, cx, z1, w, S, top, Math.PI, WALLS_IN, 0.8);
  face(b, x0, cz, d, S, top, Math.PI / 2, WALLS_IN, 0.73);
  face(b, x1, cz, d, S, top, -Math.PI / 2, WALLS_IN, 0.73);
  // (the floor open over the stair's well, the den's steps down under the stair in it: docs/house-plan.md Phase 3)
  for (const r of aroundWell(ROOM[0], ROOM[1], ROOM[2], ROOM[3])) iflat(b, r, ON, LAMINATE);
  // (the ceiling, but over the stair's well: open up to the landing's)
  for (const [a0, b0, a1, b1] of aroundWell(x0, z0, x1, z1)) sheet(b, a1 - a0, b1 - b0, Math.PI / 2, 0, (a0 + a1) / 2, top, (b0 + b1) / 2, paint(CEILING_IN, 0.8));
  // (the walnut's boards: fine darker lines along the room, a hair over the floor; stopped short of the stair's well,
  // where there's no floor for them to lie on: run across it, they hung in the air over the den's steps)
  b.detail(() => {
    const [wx0, , , wz1] = STAIR.well;
    if (!low) for (let z = z0 + 0.3; z < z1 - 0.1; z += 0.3) iflat(b, [x0, z - 0.006, z - 0.006 < wz1 ? wx0 : x1, z + 0.006], ON + 0.003, BOARD_LINE);
    if (!low) floorGrain(b, x0, z0, x1, z1, ON + 0.003);
  });
  // The front door (his own colour) in the north wall and the side door in the east one, a hair off the walls
  const dx = HOME.door[0];
  const sz = HOME.sideDoor[1];
  icube(b, [dx - 0.3, z0 + 0.006, dx + 0.3, z0 + 0.04], S, S + 1.08, INK);
  icube(b, [dx + 0.18, z0 + 0.04, dx + 0.21, z0 + 0.07], S + 0.3, S + 0.8, BRASS);
  icube(b, [x1 - 0.04, sz - 0.28, x1 - 0.006, sz + 0.28], S, S + 1.05, WOOD_DARK);
  // The room's windows (home.ts `ROOM_WINDOWS`): over the sofa and east of the front door in the front wall, over the
  // counter in the back; their sills over the sofa's back, for the curtains that hang in front of them
  for (const [z, s, wa, wb, y0, y1] of ROOM_WINDOWS.map((w) => [w.into > 0 ? z0 : z1, w.into, w.x0, w.x1, 0.6, 1.02]) as [number, number, number, number, number, number][]) {
    icube(b, [wa, Math.min(z + s * 0.006, z + s * 0.02), wb, Math.max(z + s * 0.006, z + s * 0.02)], S + y0, S + y1, WINDOW);
    b.detail(() => {
      icube(b, [wa - 0.04, Math.min(z + s * 0.006, z + s * 0.035), wb + 0.04, Math.max(z + s * 0.006, z + s * 0.035)], S + y0 - 0.04, S + y0, FRAME);
      icube(b, [wa - 0.04, Math.min(z + s * 0.006, z + s * 0.035), wb + 0.04, Math.max(z + s * 0.006, z + s * 0.035)], S + y1, S + y1 + 0.04, FRAME);
      icube(b, [(wa + wb) / 2 - 0.02, Math.min(z + s * 0.021, z + s * 0.035), (wa + wb) / 2 + 0.02, Math.max(z + s * 0.021, z + s * 0.035)], S + y0, S + y1, FRAME);
    });
  }
  for (const f of FURNITURE) furnish(b, f, low);
  b.detail(() => {
    // The lounge's and the hall's ceiling lights, flat discs (a round one hung in front of the trophy wall's top shelf
    // and read as a trophy; the kitchen's is the pendant over the island), the rug under the coffee table (the
    // skirting and the rest of the finish: `finish()`)
    for (const [lx, lz] of [[x0 + 1.9, z0 + 2.5], [dx + 1.2, cz]]) b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 12).translate(lx, top - 0.016, lz), LAMP);
    // (the rug under the coffee table, a border round its field, from the media wall's foot to the sofa's front)
    const t = FURNITURE.find((f) => f.kind === 'table')!.rect;
    const so = FURNITURE.find((f) => f.kind === 'sofa')!.rect;
    iflat(b, [t[0] - 0.55, t[1] - 0.75, so[0] - 0.02, t[3] + 0.55], OVER, RUG_EDGE);
    iflat(b, [t[0] - 0.47, t[1] - 0.67, so[0] - 0.1, t[3] + 0.47], OVER + 0.004, RUG_FIELD);
    // (its weave: a check of darker bands across the field, a line inside its border, a fringe at its west end)
    if (!low) {
      const [ra, rb, rc, rd] = [t[0] - 0.47, t[1] - 0.67, so[0] - 0.1, t[3] + 0.47];
      for (let x = ra + 0.06; x < rc - 0.04; x += 0.1) iflat(b, [x, rb + 0.02, x + 0.035, rd - 0.02], OVER + 0.009, RUG_WEAVE);
      for (let z = rb + 0.06; z < rd - 0.04; z += 0.1) iflat(b, [ra + 0.02, z, rc - 0.02, z + 0.035], OVER + 0.009, RUG_WEAVE);
      for (let z = t[1] - 0.72; z < t[3] + 0.52; z += 0.03) iflat(b, [t[0] - 0.6, z, t[0] - 0.55, z + 0.012], ON + 0.004, CREAM);
    }
    // Two prints of his own (made-up: blocks of his colours on paper, black frames): on the back wall in the hall, on
    // the east wall past the side door
    print(b, [dx + 1.4, z1 - 0.03, dx + 2.3, z1 - 0.006], 0.45, 0.95, 'z');
    // (round it a gallery wall by the dining table: two of his pieces under their lights and a clock with a plain face;
    // another on the west wall past the trophies)
    for (const g of GALLERY) art(b, g.x, g.z, g.nx, g.nz, g.w, S + g.y0, S + g.y1, g.look, low);
    clock(b, dx + 3.7, z1, S + 0.86, low);
    print(b, [x1 - 0.03, sz + 0.55, x1 - 0.006, sz + 1.2], 0.45, 0.9, 'x');
    // Brass wall lights either side of the front door (docs/interior-plan.md Phase 5)
    for (const x of [dx - 0.48, dx + 0.5]) sconce(b, x, z0, 0, 1, S + 0.84, low);
  });
  // Upstairs and below (Phases 3 and 4), in the same batch: the house's insides cost the room's draw calls only
  upstairs(b, low);
  basement(b, low);
  lightSwitches(b, low);
  // The turned stair up to the landing (docs/house-plan.md Phase 2)
  stair(b, low);
  // What a well-built house has, every floor (docs/house-plan.md Phase 5)
  finish(b, low);
  // (no shadows, and lit from inside: the shared neon paint takes no light from the sky)
  b.build(into, { cast: false, receive: false });
}

/**
 * The finish (docs/house-plan.md Phase 5): what a well-built house has, on every floor. Walnut architraves round the
 * doorways, a plastered head over upstairs' open ones with a black steel lining, skirting along every wall and
 * partition, a stepped cornice round the ceilings (not the den's: its LED strips are its edge), black steel column
 * radiators under the windows, brass switches by the doors and sockets low on the walls, a lever on the side door. All
 * in paints the room's batch has already (no new draw calls); near only, the phone tier without the small things
 */
function finish(b: Batch, low: boolean) {
  const G = 0.006;
  const [x0, z0, x1, z1] = [ROOM[0] + G, ROOM[1] + G, ROOM[2] - G, ROOM[3] - G];
  const [wx0, , , wz1] = STAIR.well;
  const dx = HOME.door[0];
  const sz = HOME.sideDoor[1];
  const [gf, uf, bf] = [S, S + UP_Y, S + BASE_Y];
  const [gTop, uTop] = [S + CEIL, S + UP_CEIL - G];
  /** A band on a wall's inner face, `out` proud of it, from a0 to a1 along it, y0 to y1 */
  const band = (wall: 'n' | 's' | 'e' | 'w', a0: number, a1: number, out: number, y0: number, y1: number, hex: string) => {
    if (a1 - a0 < 0.01) return;
    const r: Rect = wall === 'n' ? [a0, z0, a1, z0 + out] : wall === 's' ? [a0, z1 - out, a1, z1] : wall === 'w' ? [x0, a0, x0 + out, a1] : [x1 - out, a0, x1, a1];
    icube(b, r, y0, y1, hex);
  };
  /** The stretches from a to c but for the gaps */
  const spans = (a: number, c: number, gaps: [number, number][] = []) => {
    const out: [number, number][] = [];
    let at = a;
    for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
      if (g0 > at) out.push([at, Math.min(g0, c)]);
      at = Math.max(at, g1);
    }
    if (at < c) out.push([at, c]);
    return out;
  };
  /** A box's underside, for what hangs over a doorway (`icube()` draws none) */
  const under = ([a0, b0, a1, b1]: Rect, y: number, hex: string) => sheet(b, a1 - a0, b1 - b0, Math.PI / 2, 0, (a0 + a1) / 2, y - 0.001, (b0 + b1) / 2, paint(hex, SIDE_X));
  const SK = 0.07;
  const skirt = (wall: 'n' | 's' | 'e' | 'w', runs: [number, number][], fy: number) => {
    for (const [a, c] of runs) band(wall, a, c, 0.02, fy, fy + SK, SKIRT);
  };
  const cornice = (wall: 'n' | 's' | 'e' | 'w', runs: [number, number][], top: number) => {
    for (const [a, c] of runs) {
      band(wall, a, c, 0.026, top - 0.032, top, WALLS_IN);
      if (!low) band(wall, a, c, 0.013, top - 0.058, top - 0.032, WALLS_IN);
    }
  };
  // A doorway's walnut architrave round an opening in a wall `t` thick (both its faces at once, `p` proud of each): its
  // two jambs and its head; `along` is the way the wall runs
  const W = 0.045;
  const architrave = (along: 'x' | 'z', at: number, t: number, o0: number, o1: number, fy: number, hy: number, p = 0.018) => {
    const [n0, n1] = [at - t / 2 - p, at + t / 2 + p];
    const r = (a: number, c: number): Rect => (along === 'x' ? [a, n0, c, n1] : [n0, a, n1, c]);
    icube(b, r(o0 - W, o0), fy, hy + W, WOOD);
    icube(b, r(o1, o1 + W), fy, hy + W, WOOD);
    icube(b, r(o0, o1), hy, hy + W, WOOD);
    under(r(o0, o1), hy, WOOD);
  };
  /** One face of an architrave on an outer wall (the front and side doors): the jambs and head, `p` proud */
  const facing = (wall: 'n' | 'e', o0: number, o1: number, hy: number, p = 0.018) => {
    band(wall, o0 - W, o0, p, gf, hy + W, WOOD);
    band(wall, o1, o1 + W, p, gf, hy + W, WOOD);
    band(wall, o0, o1, p, hy, hy + W, WOOD);
  };
  /** A brass switch (or a socket, wider and low) on a wall at `a` along it, its middle at y */
  const plate = (wall: 'n' | 's' | 'e' | 'w', a: number, y: number, socket = false) => {
    const [hw, hh] = socket ? [0.04, 0.025] : [0.025, 0.035];
    band(wall, a - hw, a + hw, 0.008, y - hh, y + hh, BRASS);
    if (socket) for (const d of [-0.016, 0.016]) band(wall, a + d - 0.005, a + d + 0.005, 0.011, y - 0.008, y + 0.008, INK);
    else band(wall, a - 0.008, a + 0.008, 0.012, y - 0.014, y + 0.014, INK);
  };
  /** A black steel column radiator on a wall from a0 to a1, y0 to y1 (a plain panel on the phone tier) */
  const radiator = (wall: 'n' | 's' | 'e' | 'w', a0: number, a1: number, y0: number, y1: number) => {
    const D = 0.05;
    for (const [ya, yc] of [[y0, y0 + 0.025], [y1 - 0.025, y1]]) band(wall, a0, a1, D, ya, yc, INK);
    if (low) band(wall, a0 + 0.01, a1 - 0.01, D - 0.012, y0 + 0.025, y1 - 0.025, INK);
    else for (let a = a0 + 0.008; a < a1 - 0.03; a += 0.052) band(wall, a, a + 0.03, D - 0.006, y0 + 0.025, y1 - 0.025, INK);
    band(wall, a1 + 0.01, a1 + 0.035, D + 0.005, y0 + 0.02, y0 + 0.07, BRASS);
  };

  b.detail(() => {
    /* ---------- The ground floor ---------- */
    // (the front door's leaf is 0.6 wide, 1.08 high; the side door's 0.56, 1.05: inside() draws them)
    skirt('n', spans(x0, wx0, [[dx - 0.36, dx + 0.36]]), gf);
    skirt('w', [[z0, z1]], gf);
    skirt('s', [[x0, x1]], gf);
    skirt('e', spans(wz1, z1, [[sz - 0.34, sz + 0.34]]), gf);
    cornice('n', [[x0, wx0]], gTop);
    cornice('w', [[z0, z1]], gTop);
    cornice('s', [[x0, x1]], gTop);
    cornice('e', [[wz1, z1]], gTop);
    facing('n', dx - 0.3, dx + 0.3, gf + 1.08);
    facing('e', sz - 0.28, sz + 0.28, gf + 1.05);
    // (the side door's brass lever, on its leaf)
    band('e', sz - 0.22, sz - 0.2, 0.052, gf + 0.48, gf + 0.53, BRASS);
    band('e', sz - 0.22, sz - 0.11, 0.064, gf + 0.5, gf + 0.515, BRASS);
    // The radiators under the front windows: the bay's, clear of the armchair and its lamp, and east of the door
    const [bay, east] = [ROOM_WINDOWS[0], ROOM_WINDOWS[1]];
    const chair = FURNITURE.find((f) => f.kind === 'armchair')!.rect;
    radiator('n', Math.max(bay.x0 + 0.1, chair[2] + 0.15), bay.x1 - 0.15, gf + 0.09, gf + 0.46);
    radiator('n', east.x0 + 0.15, east.x1 - 0.2, gf + 0.09, gf + 0.46);
    if (!low) {
      plate('n', dx + 0.44, gf + 0.52);
      plate('e', sz - 0.44, gf + 0.52);
      plate('n', bay.x1 + 0.08, gf + 0.1, true);
      plate('s', dx + 0.95, gf + 0.1, true);
      plate('w', z1 - 1.4, gf + 0.1, true);
    }

    /* ---------- Upstairs ---------- */
    const balcony = houseWindows().find((w) => w.face === 'n' && w.y0 < UP_Y + 0.1)!;
    const mid = houseWindows().find((w) => w.face === 'n' && w.y0 > UP_Y + 0.1 && w.a1 < LAND_X)!;
    skirt('n', spans(x0, wx0, [[balcony.a0 - 0.05, balcony.a1 + 0.05]]), uf + G);
    skirt('w', [[z0, z1]], uf + G);
    skirt('s', [[x0, LAND_X - PART]], uf + G);
    skirt('e', [[wz1, BATH_Z]], uf + G);
    cornice('n', [[x0, x1]], uTop);
    cornice('w', [[z0, z1]], uTop);
    cornice('s', [[x0, LAND_X - PART]], uTop);
    cornice('e', [[z0, BATH_Z]], uTop);
    // (the partitions' skirting round both their faces and their ends)
    for (const u of UPSTAIRS.filter((t) => t.kind === 'wall')) {
      const [a0, b0, a1, b1] = u.rect;
      icube(b, [a0 - 0.018, b0 - 0.018, a1 + 0.018, b1 + 0.018], uf + G, uf + SK, SKIRT);
    }
    // The doorways: a steel lining, a plastered head over each (the partitions run to the ceiling), the walnut
    // architrave round it on both faces
    const HY = uf + 1.04;
    const UH = uTop - G;
    // (the bedroom's doorway has its lining's jambs already, the bathroom's its whole lining: upstairs())
    for (const [X, [a, c], jambs] of [[LAND_X, UP_DOORS[0], true], [LAND_X, UP_DOORS[1], true], [DRESS_X, BED_DOOR, false]] as [number, [number, number], boolean][]) {
      if (jambs) for (const z of [a, c]) icube(b, [X - 0.06, z - 0.02, X + 0.06, z + 0.02], uf, HY - 0.02, INK);
      icube(b, [X - 0.06, a - 0.02, X + 0.06, c + 0.02], HY - 0.04, HY, INK);
      under([X - 0.06, a, X + 0.06, c], HY - 0.04, INK);
      icube(b, [X - PART, a, X + PART, c], HY, UH, WALLS_IN);
      architrave('z', X, 2 * PART, a, c, uf, HY);
    }
    // (the bathroom's head: the landing's plaster on its face, the marble on the bathroom's)
    icube(b, [BATH_DOOR[0], BATH_Z, BATH_DOOR[1], BATH_Z + 0.1], HY, UH, WALLS_IN);
    face(b, (BATH_DOOR[0] + BATH_DOOR[1]) / 2, BATH_Z + 0.104, BATH_DOOR[1] - BATH_DOOR[0], HY, UH, 0, BATH_STONE, 0.95);
    architrave('x', BATH_Z + 0.05, 0.1, BATH_DOOR[0], BATH_DOOR[1], uf, HY);
    // A low radiator under the dressing room's window (its sill's low: a long slim one)
    radiator('n', mid.a0 + 0.1, mid.a1 - 0.15, uf + 0.02, uf + 0.1);
    if (!low) {
      // (switches on the landing's side of its doorways; sockets by the bed, the desk and on the landing)
      const onLanding = (z: number, y: number, socket = false) => icube(b, [LAND_X + PART, z - (socket ? 0.04 : 0.025), LAND_X + PART + 0.008, z + (socket ? 0.04 : 0.025)], y - (socket ? 0.025 : 0.035), y + (socket ? 0.025 : 0.035), BRASS);
      for (const [a] of UP_DOORS) onLanding(a - 0.12, uf + 0.52);
      icube(b, [DRESS_X + PART, BED_DOOR[1] + 0.095, DRESS_X + PART + 0.008, BED_DOOR[1] + 0.145], uf + 0.485, uf + 0.555, BRASS);
      icube(b, [BATH_DOOR[1] + 0.095, BATH_Z - 0.008, BATH_DOOR[1] + 0.145, BATH_Z], uf + 0.485, uf + 0.555, BRASS);
      for (const u of UPSTAIRS.filter((t) => t.kind === 'bedside')) plate('w', (u.rect[1] + u.rect[3]) / 2, uf + 0.33, true);
      const desk = UPSTAIRS.find((t) => t.kind === 'desk')!.rect;
      plate('s', desk[0] - 0.15, uf + 0.1, true);
      plate('e', (wz1 + BATH_Z) / 2 + 0.6, uf + 0.1, true);
    }

    /* ---------- The den ---------- */
    skirt('n', [[x0, wx0]], bf + G);
    skirt('w', [[z0, z1]], bf + G);
    skirt('s', [[x0, x1]], bf + G);
    skirt('e', [[wz1, z1]], bf + G);
    if (!low) {
      const desk = BASEMENT.find((t) => t.kind === 'desk')!.rect;
      plate('s', desk[0] - 0.15, bf + 0.1, true);
      plate('w', z0 + 1.2, bf + 0.1, true);
    }
  });
}

/**
 * A framed print on a wall, facing into the room (-x or -z: the back and east walls): its frame's box (thin across
 * the wall), from y0 to y1, and the axis it runs along; the paper and two blocks of his colours a few mm in front
 */
function print(b: Batch, r: Rect, y0: number, y1: number, along: 'x' | 'z') {
  icube(b, r, S + y0, S + y1, INK);
  const [x0, z0, x1, z1] = r;
  const [lo, hi, front] = along === 'x' ? [x0, x1, z0] : [z0, z1, x0];
  const box = (a: number, c: number, ya: number, yc: number, k: number, hex: string) => {
    const [f0, f1] = [front - 0.006 - k * 0.005, front - 0.002 - k * 0.005];
    const [p, q] = [lo + a * (hi - lo), lo + c * (hi - lo)];
    icube(b, along === 'x' ? [p, f0, q, f1] : [f0, p, f1, q], S + ya, S + yc, hex);
  };
  box(0.08, 0.92, y0 + 0.04, y1 - 0.04, 0, PRINT_PAPER);
  box(0.18, 0.62, y0 + 0.1, y1 - 0.18, 1, PAL.magenta);
  box(0.45, 0.82, y0 + 0.2, y1 - 0.1, 2, PAL.cyan);
}

/** The looks of his art (made up: shapes in his colours, no words, numbers or faces) */
type Look = 'dusk' | 'stack' | 'bars' | 'tiles';
/**
 * A framed piece of his own on a wall (docs/interior-plan.md Phase 5): its middle at x, z on the wall's inner face,
 * facing into the room along (nx, nz) (one of the four ways), w wide from y0 to y1 (heights in the world); a brass
 * frame, the mount, the shapes a few mm proud of each other, a brass picture light over it, its strip glowing under
 */
function art(b: Batch, x: number, z: number, nx: number, nz: number, w: number, y0: number, y1: number, look: Look, low: boolean) {
  const [ax, az] = [Math.abs(nz), Math.abs(nx)];
  /** The box along the wall from a0 to a1 (from the middle), d0 to d1 off it */
  const at = (a0: number, a1: number, d0: number, d1: number): Rect => {
    const [px, pz, qx, qz] = [x + ax * a0 + nx * d0, z + az * a0 + nz * d0, x + ax * a1 + nx * d1, z + az * a1 + nz * d1];
    return [Math.min(px, qx), Math.min(pz, qz), Math.max(px, qx), Math.max(pz, qz)];
  };
  const turn = Math.atan2(nx, nz);
  const disc = (u: number, v: number, r: number, d: number, hex: string) => {
    const g = new THREE.CircleGeometry(r, low ? 10 : 16).rotateY(turn);
    g.deleteAttribute('uv');
    b.add(g.translate(x + ax * u + nx * d, v, z + az * u + nz * d), paint(hex));
  };
  icube(b, at(-w / 2, w / 2, 0.004, 0.03), y0, y1, BRASS);
  const [mw, mb, mt] = [w / 2 - 0.035, y0 + 0.035, y1 - 0.035];
  const field = look === 'dusk' ? FEATURE : look === 'stack' ? CREAM : INK;
  icube(b, at(-mw, mw, 0.03, 0.034), mb, mt, field);
  /** A block of the shapes: u from-to across the mount (0 to 1), v up it, k layers proud */
  const block = (u0: number, u1: number, v0: number, v1: number, k: number, hex: string) =>
    icube(b, at(-mw + u0 * 2 * mw, -mw + u1 * 2 * mw, 0.034, 0.038 + k * 0.004), mb + v0 * (mt - mb), mb + v1 * (mt - mb), hex);
  const U = (u: number) => -mw + u * 2 * mw;
  const Y = (v: number) => mb + v * (mt - mb);
  if (look === 'dusk') {
    // (a brass sun going down behind his hills, a cognac line of the horizon)
    disc(U(0.62), Y(0.5), (mt - mb) * 0.26, 0.038, BRASS);
    block(0, 1, 0.34, 0.37, 1, COGNAC);
    block(0, 0.55, 0, 0.42, 2, INK);
    block(0.4, 1, 0, 0.3, 3, WOOD_DARK);
  } else if (look === 'stack') {
    // (blocks leaning on each other: cognac, black, a magenta square, a brass bar)
    block(0.12, 0.6, 0.1, 0.72, 1, COGNAC);
    block(0.45, 0.88, 0.3, 0.9, 2, INK);
    block(0.2, 0.38, 0.62, 0.84, 3, PAL.magenta);
    block(0.1, 0.9, 0.06, 0.09, 3, BRASS);
  } else if (look === 'bars') {
    // (three tall bars of his colours on black, a magenta moon)
    for (const [u, v, hex] of [[0.14, 0.55, FEATURE], [0.4, 0.85, COGNAC], [0.66, 0.4, BRASS]] as [number, number, string][]) block(u, u + 0.2, 0.08, v, 1, hex);
    disc(U(0.8), Y(0.78), (mt - mb) * 0.09, 0.038, PAL.magenta);
  } else {
    // (his tiles: a grid of his neon colours on black, one missing)
    const cols = [PAL.magenta, PAL.cyan, FEATURE, COGNAC, PAL.magenta, BRASS];
    for (let i = 0; i < 6; i++) {
      if (i === 4) continue;
      const [c, r] = [i % 3, Math.floor(i / 3)];
      block(0.08 + c * 0.3, 0.32 + c * 0.3, 0.1 + r * 0.45, 0.45 + r * 0.45, 1, cols[i]);
    }
  }
  // The picture light: its mount, a bar along the top, its strip glowing down the piece
  icube(b, at(-0.02, 0.02, 0.004, 0.06), y1 + 0.01, y1 + 0.04, BRASS);
  icube(b, at(-w * 0.32, w * 0.32, 0.05, 0.085), y1 + 0.03, y1 + 0.052, BRASS);
  cube(b, at(-w * 0.3, w * 0.3, 0.055, 0.08), y1 + 0.026, y1 + 0.03, LAMP);
}

/**
 * A brass wall light (docs/interior-plan.md Phase 5): a plate on the wall at x, z (facing along nx, nz), a short arm,
 * a brass drum washing light up and down the wall, y its middle
 */
function sconce(b: Batch, x: number, z: number, nx: number, nz: number, y: number, low: boolean) {
  const [ax, az] = [Math.abs(nz), Math.abs(nx)];
  const r: Rect = [x - ax * 0.025 + Math.min(0, nx) * 0.014, z - az * 0.025 + Math.min(0, nz) * 0.014, x + ax * 0.025 + Math.max(0, nx) * 0.014, z + az * 0.025 + Math.max(0, nz) * 0.014];
  icube(b, r, y - 0.06, y + 0.06, BRASS);
  const [cx, cz] = [x + nx * 0.065, z + nz * 0.065];
  rod(b, V(x + nx * 0.014, y, z + nz * 0.014), V(cx, y, cz), 0.006, paint(BRASS));
  const g = new THREE.CylinderGeometry(0.03, 0.03, 0.09, low ? 6 : 10, 1, true);
  g.deleteAttribute('uv');
  b.add(g.translate(cx, y, cz), paint(BRASS));
  for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.026, 0.026, 0.003, low ? 6 : 10).translate(cx, y + s * 0.046, cz), LAMP);
}

/** The lounge's and kitchen's finer colours (docs/house-detail-plan.md Phase 2) */
const SOFA_PIPING = '#164a39';
const LEATHER_SEAM = '#6e3f1e';
const THROW_KNIT = '#55525e';
const SINK_BOWL = '#5d6069';
const OVEN_GLASS = '#2c2b36';
const BANANA = '#e8c547';
const FLUTE = '#26252c';
const RUG_WEAVE = '#9d948a';
const GRAIN_DARK = '#6b4733';
const GRAIN_LIGHT = '#84593f';
const RECORDS = ['#1d1c22', '#b8322a', '#e9e1d2', '#2f5546', '#a0602f', '#33313b', '#c9a24a', '#5a2f3a'];
/** The gallery wall's pieces (`art()`): on the back wall by the dining table, and on the west wall past the trophies */
const GALLERY: { x: number; z: number; nx: number; nz: number; w: number; y0: number; y1: number; look: Look }[] = [
  { x: HOME.door[0] + 0.55, z: ROOM[3] - 0.006, nx: 0, nz: -1, w: 0.55, y0: 0.5, y1: 0.95, look: 'tiles' },
  { x: HOME.door[0] + 2.75, z: ROOM[3] - 0.006, nx: 0, nz: -1, w: 0.5, y0: 0.42, y1: 0.88, look: 'bars' },
  { x: ROOM[0] + 0.006, z: ROOM[1] + 6.1, nx: 1, nz: 0, w: 0.6, y0: 0.45, y1: 0.95, look: 'dusk' },
];
/** The ground floor's lights' pools (`homeGlow()`): warm and dim, added over the room (under the bloom's threshold) */
const POOL_LOUNGE = '#4a3012';
const POOL_FIRE = '#4a2208';
/** The coves' wash round the ceilings, softer than a lamp's (docs/den-plan.md Phase 3) */
const POOL_COVE = '#4a3014';
/** The bedroom and bathroom's (docs/house-detail-plan.md Phase 3) */
const DUVET = '#33313b';
const DUVET_CREASE = '#3f3d48';
const BASIN_IN = '#e2ded7';
const WICKER = '#a5824e';
const WICKER_DARK = '#7d5f35';
const TERRACOTTA = '#b5653d';
const BOTTLES = ['#2f4a35', '#4a1f2a', '#5a4a24'];
const GLASS = '#cfe3ec';
/** The island's hob across it, from its lounge side */
const HOB_Z = [0.22, 0.56] as const;
/** In the fruit bowl: x, z off its middle, the size, the colour (oranges, apples green and red) */
const FRUIT: [number, number, number, string][] = [
  [-0.04, -0.03, 0.032, '#e8892b'], [0.03, -0.04, 0.03, '#e8892b'], [0.0, 0.035, 0.03, '#7fae3a'], [-0.05, 0.04, 0.028, '#b8322a'], [0.05, 0.03, 0.029, '#e8892b'],
];

/** A keyboard lying along x on y, its middle at x, z, `w` wide and `d` deep: its case, its keys in rows, the space bar */
function keyboard(b: Batch, x: number, z: number, y: number, w: number, d: number, low: boolean) {
  icube(b, [x - w / 2, z - d / 2, x + w / 2, z + d / 2], y, y + 0.012, INK);
  if (low) return;
  const rows = 5;
  const pitch = (d - 0.014) / rows;
  const key = 0.022;
  for (let r = 0; r < rows; r++) {
    const kz = z - d / 2 + 0.007 + r * pitch;
    if (r === rows - 1) {
      icube(b, [x - w * 0.18, kz + 0.002, x + w * 0.18, kz + pitch - 0.003], y + 0.012, y + 0.019, '#33313b');
      continue;
    }
    for (let kx = x - w / 2 + 0.008 + (r % 2) * 0.006; kx < x + w / 2 - key; kx += key + 0.004) icube(b, [kx, kz + 0.002, kx + key, kz + pitch - 0.003], y + 0.012, y + 0.019, '#33313b');
  }
}

/** A mouse on y at x, z: a rounded shell, its wheel */
function mouse(b: Batch, x: number, z: number, y: number, low: boolean) {
  b.add(new THREE.SphereGeometry(0.028, low ? 6 : 10, low ? 4 : 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.75, 0.6, 1.15).translate(x, y, z), paint(INK));
  if (!low) b.add(new THREE.CylinderGeometry(0.005, 0.005, 0.004, 8).rotateZ(Math.PI / 2).translate(x, y + 0.017, z - 0.012), paint('#5a5860'));
}

/** A brass desk lamp on y at x, z: a weighted foot, two arms, a shade bent toward the room (-z), its bulb lit */
function deskLamp(b: Batch, x: number, z: number, y: number, low: boolean) {
  drum(b, x, z, 0.045, 0.05, y, y + 0.015, BRASS, low ? 6 : 10);
  const [e, h] = [V(x + 0.02, y + 0.26, z - 0.05), V(x + 0.06, y + 0.22, z - 0.24)];
  rod(b, V(x, y + 0.015, z), e, 0.006, paint(BRASS));
  rod(b, e, h, 0.006, paint(BRASS));
  const shade = new THREE.CylinderGeometry(0.02, 0.05, 0.07, low ? 6 : 10, 1, true);
  shade.deleteAttribute('uv');
  b.add(shade.clone().translate(h.x, h.y - 0.05, h.z), paint(BRASS));
  b.add(shade.scale(-1, 1, 1).translate(h.x, h.y - 0.05, h.z), paint(BRASS, 0.7));
  b.add(new THREE.SphereGeometry(0.016, 6, 4).translate(h.x, h.y - 0.075, h.z), LAMP);
}

/** His books' spines (made up: plain colours, no titles) */
const SPINES = ['#c9302b', '#2b4c86', '#e6c13c', '#3f7f88', PRINT_PAPER, '#5a2f3a', '#2f5546', '#a0602f', '#33313b', '#1d1c22', '#e9e1d2'];
/**
 * One shelf's row in a bookcase facing +x (its back at `bx`, its front at `fx`, from z `za` to `zc`, standing on y0
 * under y1): books standing in runs, the last of a run leaning on it, a stack lying flat, brass bookends, and one of his
 * figures (`n` picks which: a robot, a round vinyl one, a tall one; made up, no characters) in a gap; from a seed
 */
function shelfRow(b: Batch, bx: number, fx: number, za: number, zc: number, y0: number, y1: number, seed: number, n: number, low: boolean) {
  const rand = rng(seed);
  const room = y1 - y0;
  if (low) {
    for (let z = za; z < zc - 0.12; z += 0.16) icube(b, [bx + 0.03, z, fx - 0.02, z + 0.12], y0, y0 + room * 0.75, SPINES[Math.floor(rand() * SPINES.length)]);
    return;
  }
  let z = za + 0.005;
  const figAt = za + (zc - za) * (0.3 + (n % 3) * 0.2);
  while (z < zc - 0.03) {
    if (Math.abs(z - figAt) < 0.06) {
      figure(b, (bx + fx) / 2, z + 0.05, y0, n % 3);
      z += 0.11;
      continue;
    }
    if (rand() < 0.12) {
      // (a stack lying flat)
      let sy = y0;
      for (let k = 0; k < 3; k++) {
        const t = 0.02 + rand() * 0.012;
        icube(b, [bx + 0.02 + k * 0.008, z, fx - 0.02 - k * 0.006, z + 0.15 - k * 0.012], sy, sy + t, SPINES[Math.floor(rand() * SPINES.length)]);
        sy += t;
      }
      z += 0.17;
      continue;
    }
    // (a run of books standing, a brass bookend after it, or the last one leaning on it)
    const run = 3 + Math.floor(rand() * 6);
    for (let k = 0; k < run && z < zc - 0.03; k++) {
      const [t, ht, dp] = [0.018 + rand() * 0.018, room * (0.6 + rand() * 0.3), 0.15 + rand() * 0.07];
      icube(b, [fx - 0.015 - dp, z, fx - 0.015, z + t], y0, y0 + ht, SPINES[Math.floor(rand() * SPINES.length)]);
      z += t + 0.002;
    }
    if (z > zc - 0.05) break;
    if (rand() < 0.5) {
      icube(b, [fx - 0.13, z + 0.002, fx - 0.03, z + 0.008], y0, y0 + room * 0.5, BRASS);
      z += 0.02;
    } else {
      const g = new THREE.BoxGeometry(0.17, room * 0.75, 0.022).translate(0, room * 0.375, 0.011).rotateX(-0.35);
      g.deleteAttribute('uv');
      b.add(g.translate(fx - 0.1, y0, z + 0.01), paint(SPINES[Math.floor(rand() * SPINES.length)]));
      z += 0.1;
    }
    z += 0.02 + rand() * 0.04;
  }
}

/** One of his figures on a shelf (made up: no characters): a little robot, a round vinyl one, a tall one */
function figure(b: Batch, x: number, z: number, y: number, kind: number) {
  const add = (g: THREE.BufferGeometry, hex: string) => {
    g.deleteAttribute('uv');
    b.add(g.translate(x, y, z), paint(hex));
  };
  if (kind === 0) {
    add(new THREE.BoxGeometry(0.05, 0.06, 0.04).translate(0, 0.03, 0), '#8a8d96');
    add(new THREE.BoxGeometry(0.04, 0.035, 0.035).translate(0, 0.08, 0), '#8a8d96');
    add(new THREE.BoxGeometry(0.006, 0.008, 0.024).translate(0.018, 0.085, 0), PAL.cyan);
    add(new THREE.CylinderGeometry(0.002, 0.002, 0.03, 4).translate(0, 0.11, 0), INK);
    add(new THREE.SphereGeometry(0.006, 5, 3).translate(0, 0.125, 0), PAL.magenta);
  } else if (kind === 1) {
    add(new THREE.CylinderGeometry(0.022, 0.028, 0.05, 10).translate(0, 0.025, 0), PAL.magenta);
    add(new THREE.SphereGeometry(0.032, 10, 8).translate(0, 0.078, 0), PAL.magenta);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.006, 5, 3).translate(0.028, 0.082, s * 0.012), INK);
  } else {
    add(new THREE.CylinderGeometry(0.018, 0.022, 0.09, 8).translate(0, 0.045, 0), BRASS);
    add(new THREE.SphereGeometry(0.022, 8, 6).translate(0, 0.11, 0), BRASS);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 10).translate(0, 0.004, 0), INK);
  }
}

/**
 * A slab with its edges rounded (a worktop, a table's top): its middle a box, a rounded bolster along each edge and a
 * ball at each corner; `back` leaves one side square (against a wall: 'n' rounds only the front, the north edge)
 */
function roundSlab(b: Batch, [x0, z0, x1, z1]: Rect, y0: number, y1: number, hex: string, low: boolean, front?: 'n') {
  const r = (y1 - y0) / 2;
  const ym = y0 + r;
  if (front === 'n') {
    icube(b, [x0, z0 + r, x1, z1], y0, y1, hex);
    bolster(b, 'x', x0, x1, z0 + r, ym, r, hex, low);
    return;
  }
  icube(b, [x0 + r, z0 + r, x1 - r, z1 - r], y0, y1, hex);
  for (const z of [z0 + r, z1 - r]) bolster(b, 'x', x0 + r, x1 - r, z, ym, r, hex, low);
  for (const x of [x0 + r, x1 - r]) bolster(b, 'z', z0 + r, z1 - r, x, ym, r, hex, low);
  for (const x of [x0 + r, x1 - r]) for (const z of [z0 + r, z1 - r]) b.add(new THREE.SphereGeometry(r, low ? 6 : 10, low ? 4 : 6).translate(x, ym, z), paint(hex));
}

/** Veins through a marble top: `n` wandering lines across `r` at y, from a seed (the same each time) */
function veins(b: Batch, [x0, z0, x1, z1]: Rect, y: number, n: number, seed: number) {
  const rand = rng(seed);
  for (let k = 0; k < n; k++) {
    let [px, pz] = [x0 + rand() * (x1 - x0), z0];
    const steps = 5;
    for (let i = 0; i < steps; i++) {
      const [qx, qz] = [Math.min(x1, Math.max(x0, px + (rand() - 0.5) * (x1 - x0) * 0.35)), z0 + ((i + 1) / steps) * (z1 - z0)];
      const len = Math.hypot(qx - px, qz - pz);
      const g = new THREE.PlaneGeometry(0.005 + rand() * 0.004, len).rotateX(-Math.PI / 2).rotateY(Math.atan2(qx - px, qz - pz));
      g.deleteAttribute('uv');
      b.add(g.translate((px + qx) / 2, y, (pz + qz) / 2), paint(VEIN));
      [px, pz] = [qx, qz];
    }
  }
}

/** The grain down a run of walnut doors facing north ('n', -z) or south ('s', +z) at z: fine streaks, from a seed */
function doorGrain(b: Batch, x0: number, x1: number, z: number, way: 'n' | 's', y0: number, y1: number, seed: number) {
  const rand = rng(seed);
  for (let x = x0; x < x1; x += 0.025 + rand() * 0.03) {
    const len = (y1 - y0) * (0.35 + rand() * 0.6);
    const ya = y0 + rand() * (y1 - y0 - len);
    sheet(b, 0.004, len, 0, way === 'n' ? Math.PI : 0, x, ya + len / 2, z + (way === 'n' ? -0.001 : 0.001), paint(rand() > 0.5 ? GRAIN_DARK : WOOD_DARK));
  }
}

/** The floor's boards: their ends staggered row by row, streaks of grain along them (clear of the rug and the well) */
function floorGrain(b: Batch, x0: number, z0: number, x1: number, z1: number, y: number) {
  const rand = rng(7);
  const [wx0, , , wz1] = STAIR.well;
  const t = FURNITURE.find((f) => f.kind === 'table')!.rect;
  const so = FURNITURE.find((f) => f.kind === 'sofa')!.rect;
  const rug: Rect = [t[0] - 0.62, t[1] - 0.8, so[0] + 0.03, t[3] + 0.6];
  const clear = (a: number, c: number, za: number, zc: number) => !(c > rug[0] && a < rug[2] && zc > rug[1] && za < rug[3]) && !(c > wx0 && za < wz1);
  for (let r = 0, z = z0; z < z1 - 0.05; r++, z += 0.3) {
    const zb = Math.min(z1, z + 0.3);
    for (let x = x0 + ((r * 0.73) % 1.2); x < x1; x += 1.2) if (clear(x - 0.003, x + 0.003, z + 0.008, zb - 0.008)) iflat(b, [x - 0.003, z + 0.008, x + 0.003, zb - 0.008], y, BOARD_LINE);
    for (let k = 0; k < 14; k++) {
      const len = 0.2 + rand() * 0.5;
      const a = x0 + rand() * (x1 - x0 - len);
      const zz = z + 0.04 + rand() * 0.22;
      if (clear(a, a + len, zz, zz + 0.004)) iflat(b, [a, zz, a + len, zz + 0.004], y, rand() > 0.5 ? GRAIN_DARK : GRAIN_LIGHT);
    }
  }
}

/** A wall clock on the back wall at x, its face at y: a black rim, a plain cream face (marks, no numbers), brass hands */
function clock(b: Batch, x: number, wz: number, y: number, low: boolean) {
  b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.025, low ? 10 : 20).rotateX(Math.PI / 2).translate(x, y, wz - 0.0185), paint(INK));
  b.add(new THREE.CircleGeometry(0.095, low ? 10 : 20).rotateY(Math.PI).translate(x, y, wz - 0.032), paint(CREAM));
  if (low) return;
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    b.add(new THREE.PlaneGeometry(0.006, k % 3 === 0 ? 0.02 : 0.01).translate(0, 0.08, 0).rotateZ(a).rotateY(Math.PI).translate(x, y, wz - 0.034), paint(INK));
  }
  for (const [len, a] of [[0.06, 0.9], [0.08, -2.1]]) b.add(new THREE.PlaneGeometry(0.008, len).translate(0, len / 2, 0).rotateZ(a).rotateY(Math.PI).translate(x, y, wz - 0.036), paint(BRASS));
}

/**
 * A soft cushion: a box `w` deep (along x, or z if `along` is 'x' turned) and `l` long, from y0 to y1, its middle at x,
 * z, leaning by `lean` (its top back), its faces puffed out and its corners pulled in, as a stuffed one's are
 */
function softBox(b: Batch, x: number, z: number, w: number, l: number, y0: number, y1: number, lean: number, hex: string, along: 'z' | 'x' = 'z', leanX = 0) {
  const h = y1 - y0;
  const g = new THREE.BoxGeometry(w, h, l, 2, 2, 2);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = [p.getX(i) / (w / 2), p.getY(i) / (h / 2), p.getZ(i) / (l / 2)];
    // (the middle of each broad face out, the corners in: by a stuffed cushion's amount, whatever its size)
    const edge = Math.abs(px) + Math.abs(py) + Math.abs(pz);
    const puff = Math.min(0.015, w * 0.15);
    if (edge < 1.5) p.setX(i, p.getX(i) + Math.sign(px) * puff);
    else if (edge > 2.5) p.setXYZ(i, p.getX(i) - Math.sign(px) * puff, p.getY(i) - Math.sign(py) * Math.min(puff, h * 0.15), p.getZ(i) - Math.sign(pz) * puff * 0.6);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  g.rotateZ(lean);
  if (along === 'x') g.rotateY(Math.PI / 2).rotateX(leanX);
  b.add(g.translate(x, (y0 + y1) / 2, z), paint(hex));
}

/**
 * A throw over a sofa's arm or seat, from a0 to a1 along x: over its top from z `c0` to `c1` at y `top`, then down
 * over the side at c0 to `hem`, a few folds along it and its fringe at the hem
 */
function throwOver(b: Batch, a0: number, a1: number, c0: number, c1: number, top: number, hem: number, _side: 'z', hex: string, low: boolean) {
  icube(b, [a0, c0 - 0.008, a1, c1 - 0.02], top, top + 0.012, hex);
  icube(b, [a0, c0 - 0.016, a1, c0 - 0.006], hem, top + 0.012, hex);
  if (low) return;
  const fold = new THREE.Color(hex).multiplyScalar(0.8).getStyle();
  for (const u of [0.3, 0.62, 0.85]) icube(b, [a0 + (a1 - a0) * u - 0.006, c0 - 0.021, a0 + (a1 - a0) * u + 0.006, c0 - 0.012], hem + 0.01, top, fold);
  for (let x = a0 + 0.012; x < a1 - 0.006; x += 0.024) icube(b, [x - 0.003, c0 - 0.014, x + 0.003, c0 - 0.008], hem - 0.03, hem, hex);
  // (its knit: ribs down the hanging side, rows across it, ribs along its top)
  const rib = new THREE.Color(hex).multiplyScalar(1.12).getStyle();
  for (let x = a0 + 0.02; x < a1 - 0.01; x += 0.03) {
    icube(b, [x - 0.004, c0 - 0.02, x + 0.004, c0 - 0.017], hem + 0.004, top + 0.006, rib);
    iflat(b, [x - 0.004, c0, x + 0.004, c1 - 0.025], top + 0.016, rib);
  }
  for (let yy = hem + 0.025; yy < top - 0.01; yy += 0.03) icube(b, [a0 + 0.002, c0 - 0.019, a1 - 0.002, c0 - 0.0175], yy, yy + 0.004, fold);
}

/** A book lying flat on y in `r`, `t` thick: its covers, its pages' edges pale between them; returns its top */
function book(b: Batch, [x0, z0, x1, z1]: Rect, y: number, t: number, hex: string, low: boolean) {
  if (low) {
    icube(b, [x0, z0, x1, z1], y, y + t, hex);
    return y + t;
  }
  const c = 0.004;
  icube(b, [x0, z0, x1, z1], y, y + c, hex);
  icube(b, [x0 + 0.004, z0 + 0.004, x1 - 0.006, z1 - 0.004], y + c, y + t - c, PRINT_PAPER);
  icube(b, [x1 - 0.008, z0, x1, z1], y + c, y + t - c, hex);
  icube(b, [x0, z0, x1, z1], y + t - c, y + t, hex);
  return y + t;
}

/** A rounded bolster along x (from a to c, at z `m`) or along z (from a to c, at x `m`), its middle at y */
function bolster(b: Batch, along: 'x' | 'z', a: number, c: number, m: number, y: number, r: number, hex: string, low: boolean) {
  const g = new THREE.CylinderGeometry(r, r, c - a, low ? 6 : 12);
  g.deleteAttribute('uv');
  if (along === 'x') b.add(g.rotateZ(Math.PI / 2).translate((a + c) / 2, y, m), paint(hex));
  else b.add(g.rotateX(Math.PI / 2).translate(m, y, (a + c) / 2), paint(hex));
}

/** A curved shell (a stool's back): an arc of a tube r round x, z from `t0` round by `len`, y0 to y1, both its faces */
function shell(b: Batch, x: number, z: number, r: number, y0: number, y1: number, t0: number, len: number, hex: string, n: number) {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, n, 1, true, t0, len);
  g.deleteAttribute('uv');
  b.add(g.clone().translate(x, (y0 + y1) / 2, z), paint(hex));
  // (its inside: the same arc a little in, turned inside out)
  const inner = new THREE.CylinderGeometry(r - 0.012, r - 0.012, y1 - y0, n, 1, true, t0, len);
  inner.deleteAttribute('uv');
  const idx = inner.getIndex()!;
  for (let i = 0; i < idx.count; i += 3) {
    const t = idx.getX(i);
    idx.setX(i, idx.getX(i + 1));
    idx.setX(i + 1, t);
  }
  b.add(inner.translate(x, (y0 + y1) / 2, z), paint(hex, SIDE_X));
}

/** A magazine lying on y, turned by `ry`: its cover in `hex`, a block of colour on it (made up, no words) */
function magazine(b: Batch, x: number, z: number, y: number, ry: number, hex: string, block: string) {
  b.add(new THREE.BoxGeometry(0.12, 0.005, 0.16).rotateY(ry).translate(x, y + 0.0035, z), paint(hex));
  b.add(new THREE.BoxGeometry(0.08, 0.002, 0.07).translate(0, 0, -0.03).rotateY(ry).translate(x, y + 0.007, z), paint(block));
}

/** His game pad lying on y, turned by `ry`: its body, its grips, two sticks */
function pad(b: Batch, x: number, z: number, y: number, ry: number) {
  const add = (g: THREE.BufferGeometry, hex: string) => {
    g.deleteAttribute('uv');
    b.add(g.rotateY(ry).translate(x, y, z), paint(hex));
  };
  add(new THREE.BoxGeometry(0.1, 0.018, 0.045).translate(0, 0.012, 0), INK);
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.026, 8, 5).scale(1, 0.55, 1.1).translate(s * 0.05, 0.014, 0.012), INK);
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 6).translate(s * 0.022, 0.026, -0.005), '#33313b');
  }
}

/** A candle on y, `h` tall, its flame lit (a small warm glow) */
function candle(b: Batch, x: number, z: number, y: number, h: number, low: boolean) {
  drum(b, x, z, 0.022, 0.022, y, y + h, CREAM, low ? 6 : 10);
  b.add(new THREE.SphereGeometry(0.008, 5, 4).scale(1, 1.8, 1).translate(x, y + h + 0.014, z), glow(PAL.warm));
}

/** One thing in the room, by its kind */
function furnish(b: Batch, { kind, rect, h }: Furniture, low: boolean) {
  const [x0, z0, x1, z1] = rect;
  const y = S + 0.012;
  if (kind === 'sofa') {
    // The corner sofa's long run, in emerald velvet, facing west at the media wall: its back along the hall's side, an
    // arm at its north end (the chaise turns its south end), on a dark plinth; cushions in cognac and cream
    const B = 0.2;
    icube(b, [x0, z0, x1, z1], y, S + 0.06, INK);
    icube(b, [x0, z0, x1 - B, z1], S + 0.06, S + SOFA_CUSHION - 0.05, SOFA);
    icube(b, [x1 - B, z0, x1, z1], S + 0.06, S + h - B / 2, SOFA);
    bolster(b, 'z', z0, z1, x1 - B / 2, S + h - B / 2, B / 2, SOFA, low);
    // (its arm rounded over the top, a bolster along it; the seat in three stuffed cushions)
    icube(b, [x0, z0, x1 - B, z0 + 0.13], S + 0.06, S + SOFA_CUSHION + 0.035, SOFA);
    bolster(b, 'x', x0, x1 - B, z0 + 0.065, S + SOFA_CUSHION + 0.035, 0.065, SOFA, low);
    for (let k = 0; k < 3; k++) {
      const [ca, cc] = [z0 + 0.13 + ((z1 - z0 - 0.13) * k) / 3 + 0.005, z0 + 0.13 + ((z1 - z0 - 0.13) * (k + 1)) / 3 - 0.005];
      softBox(b, (x0 + x1 - B) / 2 + 0.005, (ca + cc) / 2, x1 - B - x0 - 0.03, cc - ca, S + SOFA_CUSHION - 0.06, S + SOFA_CUSHION, 0, SOFA);
    }
    b.detail(() => {
      // (magazines and his pad left on the seat, clear of where he sits)
      if (!low) {
        magazine(b, x0 + 0.24, z1 - 0.42, S + SOFA_CUSHION, 0.35, CREAM, PAL.magenta);
        magazine(b, x0 + 0.3, z1 - 0.36, S + SOFA_CUSHION + 0.007, -0.2, INK, COGNAC);
        pad(b, x0 + 0.26, z0 + 0.45, S + SOFA_CUSHION, 0.5);
      }
      // (the back's three cushions, leaning on it; the scatter cushions in front of them)
      const bz0 = z0 + 0.13;
      for (let k = 0; k < 3; k++) {
        const [ca, cc] = [bz0 + ((z1 - bz0) * k) / 3 + 0.006, bz0 + ((z1 - bz0) * (k + 1)) / 3 - 0.006];
        softBox(b, x1 - B - 0.045, (ca + cc) / 2, 0.08, cc - ca, S + SOFA_CUSHION + 0.004, S + h - 0.015, -0.14, SOFA);
        if (!low) rod(b, V(x1 - B - 0.03, S + h - 0.012, ca + 0.03), V(x1 - B - 0.03, S + h - 0.012, cc - 0.03), 0.006, paint(SOFA_PIPING));
      }
      for (const [z, hex] of [[z0 + 0.35, COGNAC], [z0 + 0.72, CREAM], [z1 - 0.55, COGNAC]] as [number, string][])
        softBox(b, x1 - B - 0.13, z, 0.07, 0.3, S + SOFA_CUSHION + 0.004, S + SOFA_CUSHION + 0.17, -0.25, hex);
      // (a grey knit throw over the arm, hanging down its outside, its fringe at the hem)
      throwOver(b, x0 + 0.16, x0 + 0.46, z0, z0 + 0.13, S + SOFA_CUSHION + 0.1, S + 0.1, 'z', THROW_KNIT, low);
    });
  } else if (kind === 'chaise') {
    // The chaise at the run's south end, reaching toward the media wall: its back along the south side, an arm at its
    // west end, a cream throw over it
    const B = 0.2;
    icube(b, [x0, z0, x1, z1], y, S + 0.06, INK);
    icube(b, [x0, z0, x1, z1 - B], S + 0.06, S + SOFA_CUSHION - 0.05, SOFA);
    icube(b, [x0, z1 - B, x1, z1], S + 0.06, S + h - B / 2, SOFA);
    bolster(b, 'x', x0, x1, z1 - B / 2, S + h - B / 2, B / 2, SOFA, low);
    icube(b, [x0, z0, x0 + 0.13, z1 - B], S + 0.06, S + SOFA_CUSHION + 0.035, SOFA);
    bolster(b, 'z', z0, z1 - B, x0 + 0.065, S + SOFA_CUSHION + 0.035, 0.065, SOFA, low);
    softBox(b, (x0 + 0.13 + x1) / 2, (z0 + z1 - B) / 2 + 0.005, z1 - B - z0 - 0.03, x1 - x0 - 0.135, S + SOFA_CUSHION - 0.06, S + SOFA_CUSHION, 0, SOFA, 'x');
    b.detail(() => {
      // (the cream throw over its seat, down over its front; his slippers by it)
      throwOver(b, x0 + 0.25, x0 + 0.55, z0 - 0.02, z1 - B, S + SOFA_CUSHION, S + 0.09, 'z', CREAM, low);
      if (!low) for (const dz of [0, 0.075]) shoe(b, 'slide', THROW_KNIT, CREAM, x0 + 0.72, OVER + 0.004, z0 - 0.16 - dz, low);
      softBox(b, x1 - 0.2, z1 - B - 0.045, 0.3, 0.08, S + SOFA_CUSHION + 0.004, S + SOFA_CUSHION + 0.17, 0, COGNAC, 'x', 0.2);
    });
  } else if (kind === 'armchair') {
    // A cognac leather armchair under the front window, turned to the room: its back to the window, arms, brass feet
    icube(b, [x0 + 0.08, z0 + 0.16, x1 - 0.08, z1], S + 0.07, S + 0.19, COGNAC);
    softBox(b, (x0 + x1) / 2, (z0 + 0.16 + z1) / 2, z1 - z0 - 0.17, x1 - x0 - 0.17, S + 0.18, S + 0.24, 0, COGNAC, 'x');
    icube(b, [x0, z0, x1, z0 + 0.16], S + 0.07, S + h - 0.06, COGNAC);
    bolster(b, 'x', x0, x1, z0 + 0.08, S + h - 0.06, 0.06, COGNAC, low);
    for (const xa of [x0, x1 - 0.08]) {
      icube(b, [xa, z0, xa + 0.08, z1], S + 0.07, S + 0.29, COGNAC);
      bolster(b, 'z', z0, z1, xa + 0.04, S + 0.29, 0.04, COGNAC, low);
    }
    for (const [fx, fz] of [[x0 + 0.04, z0 + 0.04], [x1 - 0.04, z0 + 0.04], [x0 + 0.04, z1 - 0.04], [x1 - 0.04, z1 - 0.04]]) drum(b, fx, fz, 0.018, 0.012, S + 0.006, S + 0.07, BRASS, 5);
    b.detail(() => {
      softBox(b, (x0 + x1) / 2, z0 + 0.21, 0.09, x1 - x0 - 0.4, S + 0.245, S + 0.4, 0, CREAM, 'x', -0.15);
      if (low) return;
      // (its back channelled, the seat's front piped, the arms' tops piped)
      for (let k = 1; k < 5; k++) icube(b, [x0 + ((x1 - x0) * k) / 5 - 0.003, z0 + 0.16, x0 + ((x1 - x0) * k) / 5 + 0.003, z0 + 0.166], S + 0.25, S + h - 0.02, LEATHER_SEAM);
    });
  } else if (kind === 'table') {
    // The coffee table: a black marble top, its edges rounded, pale veins across it, on a plinth set back
    roundSlab(b, rect, S + h - 0.04, S + h, MARBLE, low);
    // (on a thick plinth, fluted all round, a brass band at its foot)
    const T = 0.07;
    icube(b, [x0 + T - 0.005, z0 + T - 0.005, x1 - T + 0.005, z1 - T + 0.005], y, y + 0.02, BRASS);
    icube(b, [x0 + T, z0 + T, x1 - T, z1 - T], y + 0.02, S + h - 0.04, INK);
    b.detail(() => {
      if (!low) {
        const [fy0, fy1] = [y + 0.026, S + h - 0.046];
        for (let x = x0 + T + 0.02; x < x1 - T - 0.01; x += 0.035) for (const z of [z0 + T, z1 - T]) rod(b, V(x, fy0, z), V(x, fy1, z), 0.01, paint(FLUTE));
        for (let z = z0 + T + 0.02; z < z1 - T - 0.01; z += 0.035) for (const x of [x0 + T, x1 - T]) rod(b, V(x, fy0, z), V(x, fy1, z), 0.01, paint(FLUTE));
      }
      for (const [a, c] of [[0.1, 0.55], [0.35, 0.95], [0.6, 0.8]]) {
        const g = new THREE.PlaneGeometry(0.008, Math.hypot(x1 - x0, (z1 - z0) * (c - a)) * 0.9).rotateX(-Math.PI / 2).rotateY(Math.atan2(x1 - x0, (z1 - z0) * (c - a)));
        g.deleteAttribute('uv');
        b.add(g.translate((x0 + x1) / 2, S + h + 0.005, z0 + ((a + c) / 2) * (z1 - z0)), paint(VEIN));
      }
      icube(b, [x0 + 0.15, z0 + 0.2, x0 + 0.4, z0 + 0.5], S + h, S + h + 0.012, BRASS);
      // (a stack of his books, a brass sphere on them; on the tray two candles, lit, and the remote)
      let by = S + h;
      for (const [k, hex] of [[0, CREAM], [1, COGNAC], [2, INK]] as [number, string][]) {
        const i = k * 0.02;
        by = book(b, [x1 - 0.35 + i, z1 - 0.4 + i * 1.5, x1 - 0.12 - i, z1 - 0.12 - i * 0.5], by, 0.026 - k * 0.004, hex, low);
      }
      b.add(new THREE.SphereGeometry(0.03, low ? 6 : 10, low ? 4 : 6).translate(x1 - 0.24, by + 0.03, z1 - 0.26), paint(BRASS));
      icube(b, [x0 + 0.22, z0 + 0.24, x0 + 0.26, z0 + 0.36], S + h + 0.012, S + h + 0.022, INK);
      for (const [cx, cz, ch] of [[x0 + 0.33, z0 + 0.42, 0.06], [x0 + 0.24, z0 + 0.44, 0.035]]) candle(b, cx, cz, S + h + 0.012, ch, low);
    });
  } else if (kind === 'media') {
    media(b, rect, low);
  } else if (kind === 'trophies') {
    // The trophy wall's shelving (what stands on it is drawn from the save: `trophyWall()`): a dark back panel on the
    // west wall, three shelves, a warm strip under each
    icube(b, [x0 + 0.006, z0, x0 + 0.026, z1], S + 0.32, S + h, SHELF_BACK);
    for (const sy of TROPHY_SHELVES) {
      icube(b, [x0 + 0.026, z0 + 0.03, x1, z1 - 0.03], S + sy - 0.025, S + sy, WOOD_DARK);
      b.detail(() => icube(b, [x0 + 0.03, z0 + 0.06, x0 + 0.05, z1 - 0.06], S + sy - 0.035, S + sy - 0.025, '#ffd58a'));
    }
  } else if (kind === 'side') {
    // A round walnut side table at the sofa's arm on a brass stem and a marble foot, a table lamp on it (a brass base,
    // a cream shade, the bulb's glow under it) and a coaster
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    drum(b, mx, mz, 0.1, 0.11, y, S + 0.03, MARBLE, low ? 8 : 14);
    drum(b, mx, mz, 0.014, 0.014, S + 0.03, S + h - 0.025, BRASS, 6);
    drum(b, mx, mz, 0.145, 0.145, S + h - 0.025, S + h, WOOD, low ? 10 : 18);
    const lz = mz - 0.04;
    drum(b, mx, lz, 0.03, 0.04, S + h, S + h + 0.025, BRASS, low ? 6 : 10);
    drum(b, mx, lz, 0.006, 0.006, S + h + 0.025, S + h + 0.17, BRASS, 5);
    const shade = new THREE.CylinderGeometry(0.055, 0.075, 0.09, low ? 8 : 14, 1, true);
    shade.deleteAttribute('uv');
    b.add(shade.clone().translate(mx, S + h + 0.2, lz), paint(CREAM));
    b.add(shade.scale(-1, 1, 1).translate(mx, S + h + 0.2, lz), paint(CREAM, 0.8));
    b.detail(() => {
      b.add(new THREE.SphereGeometry(0.02, 6, 4).translate(mx, S + h + 0.175, lz), LAMP);
      if (!low) drum(b, mx + 0.06, mz + 0.07, 0.03, 0.03, S + h, S + h + 0.006, COGNAC, 10);
    });
  } else if (kind === 'basket') {
    // A woven basket by the chaise's arm, its weave in bands, two blankets rolled in it and one over its rim
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const r = Math.min(x1 - x0, z1 - z0) / 2 - 0.005;
    drum(b, mx, mz, r, r * 0.88, y, S + h - 0.03, WICKER, low ? 10 : 16);
    b.detail(() => {
      if (!low) for (let k = 1; k < 5; k++) b.add(new THREE.TorusGeometry(r * (0.88 + (0.12 * k) / 5) + 0.002, 0.005, 3, 16).rotateX(Math.PI / 2).translate(mx, y + ((S + h - 0.03 - y) * k) / 5, mz), paint(WICKER_DARK));
      b.add(new THREE.TorusGeometry(r + 0.002, 0.01, 4, low ? 10 : 16).rotateX(Math.PI / 2).translate(mx, S + h - 0.03, mz), paint(WICKER_DARK));
      for (const [dx, hex] of [[-0.045, CREAM], [0.045, THROW_KNIT]] as [number, string][]) b.add(new THREE.CylinderGeometry(0.05, 0.05, r * 1.7, low ? 8 : 12).rotateX(Math.PI / 2).translate(mx + dx, S + h - 0.02, mz), paint(hex));
      icube(b, [mx - 0.08, mz + r - 0.03, mx + 0.06, mz + r + 0.012], S + 0.08, S + h - 0.02, COGNAC);
    });
  } else if (kind === 'lamp') {
    // A brass arc lamp: a marble foot by the armchair, its pole up and arcing out over the coffee table's corner, a
    // brass dome hung at its end with the bulb's glow under it
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    drum(b, mx, mz, 0.11, 0.12, S + 0.006, S + 0.05, MARBLE);
    const end = V(mx + 0.62, S + 0.86, mz + 1.0);
    const pts = [V(mx, S + 0.05, mz), V(mx, S + 0.7, mz), V(mx + 0.12, S + 0.98, mz + 0.2), V(mx + 0.35, S + h, mz + 0.58), V(end.x, S + h - 0.04, end.z), end];
    for (let k = 0; k < pts.length - 1; k++) rod(b, pts[k], pts[k + 1], 0.012, paint(BRASS));
    drum(b, end.x, end.z, 0.03, 0.14, end.y - 0.12, end.y, BRASS, 12);
    b.detail(() => b.add(new THREE.SphereGeometry(0.04, 6, 4).translate(end.x, end.y - 0.12, end.z), LAMP));
  } else if (kind === 'plant') potted(b, rect, h >= 0.9 ? ON : y, h, low);
  else if (kind === 'console') {
    // The hall's console at the stair's foot (docs/house-plan.md Phase 5), slim against the east wall: a walnut top,
    // two black steel legs, a bowl for his keys and two books; a tall mirror over it in a brass frame
    icube(b, [x0, z0, x1, z1], S + h - 0.03, S + h, WOOD);
    for (const z of [z0 + 0.04, z1 - 0.08]) icube(b, [x0 + 0.04, z, x1 - 0.004, z + 0.04], y, S + h - 0.03, INK);
    const wx = ROOM[2] - 0.006;
    icube(b, [wx - 0.024, z0 + 0.1, wx, z1 - 0.1], S + h + 0.1, S + 1.02, BRASS);
    icube(b, [wx - 0.03, z0 + 0.125, wx - 0.024, z1 - 0.125], S + h + 0.125, S + 0.995, MIRROR);
    b.detail(() => {
      drum(b, (x0 + x1) / 2 - 0.01, z0 + 0.22, 0.07, 0.045, S + h, S + h + 0.035, PAL.magenta);
      icube(b, [x0 + 0.05, z1 - 0.32, x1 - 0.03, z1 - 0.14], S + h, S + h + 0.025, COGNAC);
      icube(b, [x0 + 0.06, z1 - 0.3, x1 - 0.04, z1 - 0.16], S + h + 0.025, S + h + 0.045, CREAM);
      if (!low) rod(b, V(wx - 0.032, S + h + 0.3, z1 - 0.2), V(wx - 0.032, S + h + 0.45, z1 - 0.32), 0.004, paint(PRINT_PAPER));
    });
  } else if (kind === 'counter') {
    // The run along the back wall (docs/interior-plan.md Phase 2): walnut doors, a black marble top, the sink under the
    // window with its brass tap, a board and a bowl, the doors' brass pulls
    icube(b, [x0, z0 + 0.04, x1, z1], y, S + h - 0.04, WOOD);
    roundSlab(b, rect, S + h - 0.04, S + h, MARBLE, low, 'n');
    icube(b, [x0, z0 + 0.06, x1, z1], y, S + 0.05, INK);
    b.detail(() => {
      // (its doors' grain, its front corners rounded, veins through the marble)
      if (low) return;
      doorGrain(b, x0 + 0.02, x1 - 0.02, z0 + 0.036, 'n', S + 0.07, S + h - 0.06, 11);
      for (const x of [x0 + 0.012, x1 - 0.012]) drum(b, x, z0 + 0.052, 0.014, 0.014, S + 0.05, S + h - 0.04, WOOD, 6);
      veins(b, [x0 + 0.02, z0 + 0.04, x1 - 0.02, z1 - 0.02], S + h + 0.004, 5, 23);
    });
    const sx = (ROOM_WINDOWS[2].x0 + ROOM_WINDOWS[2].x1) / 2;
    icube(b, [sx - 0.3, z0 + 0.12, sx + 0.3, z1 - 0.12], S + h, S + h + 0.004, STEEL);
    rod(b, V(sx, S + h, z1 - 0.08), V(sx, S + h + 0.22, z1 - 0.08), 0.009, paint(BRASS));
    rod(b, V(sx, S + h + 0.22, z1 - 0.08), V(sx, S + h + 0.17, z0 + 0.3), 0.008, paint(BRASS));
    b.detail(() => {
      if (!low) for (let x = x0 + 0.42; x < x1 - 0.2; x += 0.55) icube(b, [x - 0.06, z0 + 0.028, x + 0.06, z0 + 0.04], S + h - 0.1, S + h - 0.09, BRASS);
      for (let x = x0 + 0.55; x < x1 - 0.2; x += 0.55) icube(b, [x - 0.004, z0 + 0.034, x + 0.004, z0 + 0.04], S + 0.07, S + h - 0.05, WOOD_DARK);
      icube(b, [x1 - 0.7, z0 + 0.15, x1 - 0.35, z1 - 0.12], S + h, S + h + 0.015, WOOD);
      drum(b, x0 + 0.45, z0 + 0.32, 0.1, 0.07, S + h, S + h + 0.05, CREAM, low ? 8 : 12);
      // (the sink's two bowls sunk in the steel, the tap's foot and lever, its spout turned down)
      for (const [a, c] of [[sx - 0.27, sx - 0.03], [sx + 0.03, sx + 0.27]]) iflat(b, [a, z0 + 0.16, c, z1 - 0.16], S + h + 0.009, SINK_BOWL);
      drum(b, sx, z1 - 0.08, 0.018, 0.022, S + h, S + h + 0.03, BRASS, low ? 6 : 10);
      rod(b, V(sx, S + h + 0.17, z0 + 0.3), V(sx, S + h + 0.13, z0 + 0.3), 0.008, paint(BRASS));
      if (low) return;
      rod(b, V(sx + 0.02, S + h + 0.06, z1 - 0.08), V(sx + 0.075, S + h + 0.085, z1 - 0.08), 0.005, paint(BRASS));
      drum(b, sx + 0.38, z1 - 0.1, 0.018, 0.02, S + h, S + h + 0.07, CREAM, 8);
      rod(b, V(sx + 0.38, S + h + 0.07, z1 - 0.1), V(sx + 0.38, S + h + 0.09, z1 - 0.13), 0.004, paint(BRASS));
      // (the kettle by the board, black with a brass handle; the knife block at the run's end)
      const kx = x1 - 0.95;
      if (Math.abs(kx - sx) > 0.45) {
        drum(b, kx, z0 + 0.3, 0.05, 0.065, S + h, S + h + 0.1, INK, 12);
        drum(b, kx, z0 + 0.3, 0.025, 0.05, S + h + 0.1, S + h + 0.115, INK, 12);
        rod(b, V(kx - 0.045, S + h + 0.115, z0 + 0.3), V(kx + 0.045, S + h + 0.115, z0 + 0.3), 0.006, paint(BRASS));
        rod(b, V(kx + 0.05, S + h + 0.06, z0 + 0.3), V(kx + 0.09, S + h + 0.09, z0 + 0.3), 0.007, paint(INK));
      }
      const kb = x1 - 0.18;
      icube(b, [kb - 0.05, z0 + 0.3, kb + 0.05, z1 - 0.12], S + h, S + h + 0.09, WOOD_DARK);
      for (let k = 0; k < 4; k++) icube(b, [kb - 0.035 + k * 0.022, z0 + 0.33, kb - 0.027 + k * 0.022, z0 + 0.38], S + h + 0.09, S + h + 0.115, INK);
      // (herbs in three pots by the sink, back from the curtains)
      for (const [k, dx] of [-0.62, -0.5, -0.38].entries()) {
        drum(b, sx + dx, z1 - 0.17, 0.032, 0.026, S + h, S + h + 0.055, TERRACOTTA, 10);
        for (const [lx, ly, lz, r] of [[0, 0.085, 0, 0.034], [-0.018, 0.07, 0.012, 0.024], [0.02, 0.072, -0.01, 0.022]]) b.add(new THREE.SphereGeometry(r * (1 - k * 0.12), 6, 4).translate(sx + dx + lx, S + h + ly - k * 0.008, z1 - 0.17 + lz), paint(TREE.crowns[(k * 2) % TREE.crowns.length]));
      }
      // (his coffee machine past the sink: black, a steel drip tray, a cup under its spout, its water at the back)
      const cx = sx + 0.7;
      icube(b, [cx - 0.07, z1 - 0.34, cx + 0.07, z1 - 0.14], S + h, S + h + 0.03, INK);
      icube(b, [cx - 0.07, z1 - 0.24, cx + 0.07, z1 - 0.14], S + h + 0.03, S + h + 0.18, INK);
      icube(b, [cx - 0.07, z1 - 0.34, cx + 0.07, z1 - 0.24], S + h + 0.14, S + h + 0.18, INK);
      icube(b, [cx - 0.06, z1 - 0.335, cx + 0.06, z1 - 0.25], S + h + 0.03, S + h + 0.036, STEEL);
      drum(b, cx, z1 - 0.29, 0.012, 0.012, S + h + 0.12, S + h + 0.14, BRASS, 6);
      drum(b, cx, z1 - 0.29, 0.024, 0.02, S + h + 0.036, S + h + 0.075, CREAM, 10);
      icube(b, [cx - 0.05, z1 - 0.2, cx + 0.05, z1 - 0.16], S + h + 0.18, S + h + 0.186, BRASS);
      // (a cookbook open on its stand by the crock, leaning back)
      const open = (g: THREE.BufferGeometry, hex: string) => {
        g.deleteAttribute('uv');
        b.add(g.rotateX(0.32).translate(x0 + 0.78, S + h + 0.004, z1 - 0.22), paint(hex));
      };
      open(new THREE.BoxGeometry(0.24, 0.16, 0.008).translate(0, 0.085, 0.006), COGNAC);
      for (const s of [-1, 1]) open(new THREE.BoxGeometry(0.11, 0.15, 0.008).rotateY(s * 0.12).translate(s * 0.057, 0.085, -0.002), PRINT_PAPER);
      open(new THREE.BoxGeometry(0.2, 0.012, 0.03).translate(0, 0.006, -0.012), BRASS);
    });
    // The splashback (docs/house-plan.md Phase 5): the black marble up the back wall from the worktop, a strip under
    // the window and a panel past it to the run's end, pale veins across it
    const bz = ROOM[3] - 0.006;
    const wa = ROOM_WINDOWS[2].x0 - 0.04;
    const wb = ROOM_WINDOWS[2].x1 + 0.04;
    icube(b, [x0, bz - 0.014, x1, bz], S + h, S + 0.555, MARBLE);
    if (wa > x0 + 0.02) icube(b, [x0, bz - 0.014, wa, bz], S + h, S + 0.98, MARBLE);
    if (wb < x1 - 0.02) icube(b, [wb + 0.006, bz - 0.014, x1, bz], S + h, S + 0.98, MARBLE);
    b.detail(() => {
      if (!low && wb < x1 - 0.1) for (const [a, c, ya, yc] of [[0.1, 0.8, 0.6, 0.9], [0.3, 0.9, 0.75, 0.62]]) rod(b, V(wb + a * (x1 - wb), S + ya, bz - 0.016), V(wb + c * (x1 - wb), S + yc, bz - 0.016), 0.003, paint(VEIN));
      // (a brass rail across the panel, his utensils hung from it: a ladle, a slotted turner, a whisk)
      if (low || wb > x1 - 0.2) return;
      const ry = S + 0.8;
      rod(b, V(wb + 0.03, ry, bz - 0.04), V(x1 - 0.03, ry, bz - 0.04), 0.006, paint(BRASS));
      for (const ea of [wb + 0.03, x1 - 0.03]) rod(b, V(ea, ry, bz - 0.04), V(ea, ry, bz - 0.014), 0.005, paint(BRASS));
      const n = 3;
      for (let k = 0; k < n; k++) {
        const ux = wb + ((x1 - wb) * (k + 0.75)) / (n + 0.5);
        rod(b, V(ux, ry + 0.01, bz - 0.045), V(ux, ry - 0.18, bz - 0.045), 0.004, paint(k === 2 ? STEEL : INK));
        if (k === 0) b.add(new THREE.SphereGeometry(0.025, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(ux, ry - 0.18, bz - 0.045), paint(STEEL));
        else if (k === 1) icube(b, [ux - 0.022, bz - 0.05, ux + 0.022, bz - 0.042], ry - 0.25, ry - 0.18, INK);
        else b.add(new THREE.SphereGeometry(0.022, 6, 6).scale(1, 1.8, 0.6).translate(ux, ry - 0.21, bz - 0.045), paint(STEEL));
      }
    });
  } else if (kind === 'oven' || kind === 'fridge') {
    // The tall walnut units at the run's ends: the oven's (two ovens stacked, their black glass doors with brass
    // handles) and the fridge's (two doors, long brass pulls)
    icube(b, rect, y, S + h, WOOD);
    const f = z0 - 0.004;
    b.detail(() => {
      for (const x of [x0 + 0.014, x1 - 0.014]) drum(b, x, z0 + 0.012, 0.016, 0.016, y, S + h - 0.004, WOOD, 6);
      if (!low && kind === 'fridge') doorGrain(b, x0 + 0.04, x1 - 0.04, f - 0.002, 'n', S + 0.06, S + h - 0.05, 31);
    });
    if (kind === 'oven') {
      for (const [ya, yc] of [[0.42, 0.66], [0.7, 0.92]]) {
        icube(b, [x0 + 0.08, f, x1 - 0.08, z0 + 0.004], S + ya, S + yc, INK);
        icube(b, [x0 + 0.14, f - 0.02, x1 - 0.14, f - 0.004], S + yc - 0.035, S + yc - 0.02, BRASS);
        // (each door's glass, the shelf's rack seen through it; a striped tea towel over the lower one's handle)
        b.detail(() => {
          if (ya < 0.5 && !low) {
            icube(b, [x0 + 0.2, f - 0.03, x0 + 0.36, f - 0.022], S + 0.5, S + yc - 0.02, CREAM);
            icube(b, [x0 + 0.2, f - 0.03, x0 + 0.36, f - 0.002], S + yc - 0.018, S + yc - 0.01, CREAM);
            for (const sy of [0.53, 0.56]) icube(b, [x0 + 0.2, f - 0.0325, x0 + 0.36, f - 0.03], S + sy, S + sy + 0.01, '#b8322a');
          }
          icube(b, [x0 + 0.13, f - 0.005, x1 - 0.13, f], S + ya + 0.03, S + yc - 0.06, OVEN_GLASS);
          if (!low) icube(b, [x0 + 0.15, f - 0.0075, x1 - 0.15, f - 0.005], S + (ya + yc) / 2 - 0.03, S + (ya + yc) / 2 - 0.025, STEEL);
        });
      }
      b.detail(() => {
        // (the control strip over them: two brass knobs and the clock)
        icube(b, [x0 + 0.08, f, x1 - 0.08, z0 + 0.004], S + 0.935, S + 0.975, INK);
        for (const kx of [x0 + 0.18, x0 + 0.27]) b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.014, low ? 6 : 10).rotateX(Math.PI / 2).translate(kx, S + 0.955, f - 0.007), paint(BRASS));
        b.add(new THREE.SphereGeometry(0.008, 4, 3).translate(x1 - 0.12, S + 0.955, f - 0.004), glow(PAL.warm));
      });
    } else {
      b.detail(() => {
        icube(b, [(x0 + x1) / 2 - 0.004, f - 0.002, (x0 + x1) / 2 + 0.004, z0], S + 0.06, S + h - 0.04, WOOD_DARK);
        for (const x of [(x0 + x1) / 2 - 0.05, (x0 + x1) / 2 + 0.04]) icube(b, [x, f - 0.03, x + 0.012, f - 0.004], S + 0.45, S + 0.85, BRASS);
      });
    }
  } else if (kind === 'island') {
    // The island: a walnut base set back from the stools' side, a thick black marble top running down its ends, the
    // hob set in its kitchen side, the extractor hung over it from the ceiling (black, a brass band), two brass pendants
    icube(b, [x0 + 0.1, z0 + 0.16, x1 - 0.1, z1], y, S + h - 0.05, WOOD);
    roundSlab(b, rect, S + h - 0.05, S + h, MARBLE, low);
    b.detail(() => {
      if (low) return;
      veins(b, [x0 + 0.03, z0 + 0.03, x1 - 0.03, z1 - 0.03], S + h + 0.004, 4, 41);
      doorGrain(b, x0 + 0.12, x1 - 0.12, z1 + 0.004, 's', S + 0.07, S + h - 0.07, 7);
    });
    for (const xa of [x0, x1 - 0.05]) icube(b, [xa, z0, xa + 0.05, z1], y, S + h - 0.05, MARBLE);
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const hx = x0 + (x1 - x0) * 0.68;
    icube(b, [hx - 0.3, z0 + HOB_Z[0], hx + 0.3, z0 + HOB_Z[1]], S + h, S + h + 0.006, SCREEN);
    icube(b, [hx - 0.32, z0 + 0.25, hx + 0.32, z1 + 0.02], S + 0.9, S + 1.0, INK);
    icube(b, [hx - 0.33, z0 + 0.24, hx + 0.33, z1 + 0.03], S + 0.9, S + 0.92, BRASS);
    icube(b, [hx - 0.08, mz - 0.04, hx + 0.08, mz + 0.12], S + 1.0, S + CEIL - 0.006, INK);
    b.detail(() => {
      // (its drawers on the kitchen side, their brass pulls: docs/house-plan.md Phase 5)
      for (let x = x0 + 0.1 + 0.5; x < x1 - 0.2; x += 0.5) icube(b, [x - 0.004, z1, x + 0.004, z1 + 0.006], y + 0.06, S + h - 0.06, WOOD_DARK);
      if (!low) for (let x = x0 + 0.35; x < x1 - 0.2; x += 0.5) icube(b, [x - 0.06, z1, x + 0.06, z1 + 0.012], S + h - 0.12, S + h - 0.11, BRASS);
      // (its four rings in the glass, its touch controls along the kitchen side; a pan on one, a pot on another)
      const [ra, rc] = [z0 + HOB_Z[0] + 0.085, z0 + HOB_Z[1] - 0.075];
      for (const [dx, rz] of [[-0.15, ra], [0.15, ra], [-0.15, rc], [0.15, rc]]) b.add(new THREE.TorusGeometry(0.055, 0.006, 4, low ? 8 : 14).rotateX(Math.PI / 2).translate(hx + dx, S + h + 0.008, rz), paint('#3a3942'));
      if (!low) for (let k = 0; k < 5; k++) b.add(new THREE.CircleGeometry(0.007, 6).rotateX(-Math.PI / 2).translate(hx - 0.1 + k * 0.05, S + h + 0.008, z0 + HOB_Z[1] - 0.018), paint('#cfc9bf'));
      drum(b, hx - 0.15, ra, 0.06, 0.052, S + h + 0.007, S + h + 0.035, INK, low ? 8 : 14);
      rod(b, V(hx - 0.21, S + h + 0.03, ra), V(hx - 0.36, S + h + 0.04, ra), 0.007, paint(INK));
      drum(b, hx + 0.15, rc, 0.055, 0.055, S + h + 0.007, S + h + 0.075, STEEL, low ? 8 : 14);
      drum(b, hx + 0.15, rc, 0.05, 0.057, S + h + 0.075, S + h + 0.083, STEEL, low ? 8 : 14);
      if (!low) {
        b.add(new THREE.SphereGeometry(0.01, 6, 4).translate(hx + 0.15, S + h + 0.088, rc), paint(BRASS));
        for (const s of [-1, 1]) icube(b, [hx + 0.15 + s * 0.055 - (s > 0 ? 0 : 0.02), rc - 0.012, hx + 0.15 + s * 0.055 + (s > 0 ? 0.02 : 0), rc + 0.012], S + h + 0.06, S + h + 0.068, STEEL);
      }
      // (the extractor's filter and two warm lights under it)
      sheet(b, 0.58, z1 - z0 - 0.3, Math.PI / 2, 0, hx, S + 0.899, (z0 + 0.25 + z1 + 0.02) / 2, paint('#3a3942'));
      for (const dx of [-0.2, 0.2]) b.add(new THREE.CircleGeometry(0.02, 8).rotateX(Math.PI / 2).translate(hx + dx, S + 0.894, mz + 0.05), LAMP);
      b.add(new THREE.BoxGeometry(x1 - x0 - 0.3, 0.012, 0.012).translate(mx, S + h - 0.062, z0 + 0.175), BACKLIGHT);
      drum(b, x0 + 0.4, mz, 0.1, 0.06, S + h, S + h + 0.06, CREAM);
      // (at the island's far end, a brass tray of bottles and two glasses)
      if (!low) {
        icube(b, [x1 - 0.32, mz - 0.13, x1 - 0.12, mz + 0.13], S + h, S + h + 0.008, BRASS);
        for (const [k, [bx, bz]] of [[-0.25, -0.07], [-0.19, -0.01], [-0.25, 0.06]].entries()) {
          const [px, pz, c] = [x1 + bx, mz + bz, BOTTLES[k]];
          drum(b, px, pz, 0.022, 0.022, S + h + 0.008, S + h + 0.13, c, 10);
          drum(b, px, pz, 0.009, 0.022, S + h + 0.13, S + h + 0.16, c, 10);
          drum(b, px, pz, 0.008, 0.008, S + h + 0.16, S + h + 0.2, c, 6);
          drum(b, px, pz, 0.0095, 0.0095, S + h + 0.19, S + h + 0.205, k === 1 ? BRASS : INK, 6);
          drum(b, px, pz, 0.0225, 0.0225, S + h + 0.05, S + h + 0.09, CREAM, 10);
        }
        for (const [gx, gz] of [[-0.16, 0.08], [-0.15, -0.09]]) {
          drum(b, x1 + gx, mz + gz, 0.02, 0.02, S + h + 0.008, S + h + 0.012, GLASS, 8);
          drum(b, x1 + gx, mz + gz, 0.003, 0.003, S + h + 0.012, S + h + 0.05, GLASS, 4);
          drum(b, x1 + gx, mz + gz, 0.026, 0.012, S + h + 0.05, S + h + 0.09, GLASS, 10);
        }
      }
      // (fruit in the bowl: oranges, apples, a bunch of bananas over them)
      for (const [fx, fz, r, hex] of FRUIT) b.add(new THREE.SphereGeometry(r, low ? 5 : 8, low ? 4 : 6).translate(x0 + 0.4 + fx, S + h + 0.055 + r * 0.6, mz + fz), paint(hex));
      if (!low) for (let k = 0; k < 3; k++) {
        const pts = [V(-0.07, 0.045, -0.02 + k * 0.016), V(-0.02, 0.07, k * 0.016), V(0.04, 0.072, 0.005 + k * 0.016), V(0.075, 0.05, 0.01 + k * 0.016)];
        for (let i = 0; i < pts.length - 1; i++) rod(b, pts[i].clone().add(V(x0 + 0.4, S + h + 0.04, mz)), pts[i + 1].clone().add(V(x0 + 0.4, S + h + 0.04, mz)), 0.012, paint(BANANA));
      }
      for (const px of [x0 + 0.35, x0 + 0.85]) {
        rod(b, V(px, S + CEIL - 0.006, mz), V(px, S + 0.98, mz), 0.005, paint(INK));
        drum(b, px, mz, 0.03, 0.11, S + 0.88, S + 0.98, BRASS, 10);
        b.add(new THREE.SphereGeometry(0.035, 6, 4).translate(px, S + 0.88, mz), LAMP);
      }
    });
  } else if (kind === 'stools') {
    // Three stools along the island's lounge side: cognac leather seats with low backs on brass legs and a foot ring
    for (let k = 0; k < 3; k++) {
      const sx = x0 + ((x1 - x0) * (k + 0.5)) / 3;
      const sz = (z0 + z1) / 2;
      drum(b, sx, sz, 0.11, 0.1, S + h - 0.04, S + h, COGNAC, low ? 8 : 14);
      // (a curved back round the far half of the seat, its top edge rolled)
      shell(b, sx, sz, 0.105, S + h - 0.01, S + h + 0.11, Math.PI / 2, Math.PI, COGNAC, low ? 6 : 12);
      b.add(new THREE.TorusGeometry(0.105, 0.009, 4, low ? 6 : 12, Math.PI).rotateX(-Math.PI / 2).translate(sx, S + h + 0.11, sz), paint(COGNAC));
      drum(b, sx, sz, 0.015, 0.015, S + 0.02, S + h - 0.04, BRASS, 5);
      drum(b, sx, sz, 0.09, 0.09, S + 0.006, S + 0.02, BRASS, low ? 8 : 12);
      // (the footrest: a brass ring on three spokes)
      b.add(new THREE.TorusGeometry(0.08, 0.007, 4, low ? 8 : 16).rotateX(Math.PI / 2).translate(sx, S + 0.13, sz), paint(BRASS));
      b.detail(() => {
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3 + 0.4;
          rod(b, V(sx, S + 0.13, sz), V(sx + Math.cos(a) * 0.08, S + 0.13, sz + Math.sin(a) * 0.08), 0.005, paint(BRASS));
        }
        if (!low) b.add(new THREE.TorusGeometry(0.108, 0.006, 4, 16).rotateX(Math.PI / 2).translate(sx, S + h, sz), paint(LEATHER_SEAM));
      });
    }
  } else if (kind === 'dining') {
    // The dining table: a walnut top on two black steel legs, a runner, a bowl; its pendant over it
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    roundSlab(b, rect, S + h - 0.035, S + h, WOOD, low);
    for (const xa of [x0 + 0.15, x1 - 0.19]) icube(b, [xa, z0 + 0.08, xa + 0.04, z1 - 0.08], y, S + h - 0.035, INK);
    b.detail(() => {
      icube(b, [x0 + 0.2, mz - 0.1, x1 - 0.2, mz + 0.1], S + h, S + h + 0.004, CREAM);
      drum(b, mx, mz, 0.09, 0.05, S + h, S + h + 0.06, BRASS, low ? 8 : 12);
      rod(b, V(mx, S + CEIL - 0.006, mz), V(mx, S + 0.95, mz), 0.005, paint(INK));
      drum(b, mx, mz, 0.04, 0.2, S + 0.86, S + 0.95, INK, 12);
      icube(b, [mx - 0.2, mz - 0.006, mx + 0.2, mz + 0.006], S + 0.855, S + 0.86, BRASS);
      b.add(new THREE.SphereGeometry(0.04, 6, 4).translate(mx, S + 0.85, mz), LAMP);
    });
  } else if (kind === 'chair') {
    // A dining chair, its back to the table's edge away from it: cognac leather seat and back on black legs
    const back = z0 < (FURNITURE.find((f) => f.kind === 'dining')!.rect[1]) ? z0 : z1 - 0.05;
    icube(b, [x0 + 0.02, z0 + 0.02, x1 - 0.02, z1 - 0.02], S + 0.2, S + 0.225, INK);
    softBox(b, (x0 + x1) / 2, (z0 + z1) / 2, z1 - z0 - 0.04, x1 - x0 - 0.04, S + 0.22, S + 0.265, 0, COGNAC, 'x');
    icube(b, [x0 + 0.03, back, x1 - 0.03, back + 0.05], S + 0.26, S + h - 0.025, COGNAC);
    bolster(b, 'x', x0 + 0.03, x1 - 0.03, back + 0.025, S + h - 0.025, 0.025, COGNAC, low);
    for (const [fx, fz] of [[x0 + 0.05, z0 + 0.05], [x1 - 0.05, z0 + 0.05], [x0 + 0.05, z1 - 0.05], [x1 - 0.05, z1 - 0.05]]) drum(b, fx, fz, 0.012, 0.012, S + 0.006, S + 0.22, INK, 5);
  } else if (kind === 'boots') {
    // The boot room by the side door: the east wall behind it in the deep green, a walnut bench with a cognac cushion,
    // his trainers under it, a brass rail of hooks over it with his jackets and a cap
    face(b, ROOM[2] - 0.01, (z0 + z1) / 2, z1 - z0 + 0.2, S + 0.006, S + CEIL - 0.006, -Math.PI / 2, FEATURE, 0.95);
    icube(b, [x0, z0, x1 - 0.01, z1], S + h - 0.06, S + h - 0.03, WOOD);
    icube(b, [x0 + 0.03, z0 + 0.03, x1 - 0.02, z1 - 0.03], S + h - 0.03, S + h, COGNAC);
    for (const za of [z0 + 0.02, z1 - 0.06]) icube(b, [x0 + 0.02, za, x1 - 0.02, za + 0.04], y, S + h - 0.06, WOOD);
    const rail = S + 0.82;
    icube(b, [x1 - 0.03, z0 + 0.05, x1 - 0.012, z1 - 0.05], rail, rail + 0.03, BRASS);
    const coats = ['#33313b', COGNAC, CREAM, '#2f5546'];
    coats.forEach((c, k) => {
      const z = z0 + 0.18 + k * ((z1 - z0 - 0.36) / (coats.length - 1));
      icube(b, [x1 - 0.12, z - 0.09, x1 - 0.02, z + 0.09], rail - 0.42, rail + 0.01, c);
    });
    b.detail(() => {
      for (let k = 0; k < 3; k++) {
        const z = z0 + 0.15 + k * 0.32;
        const c = [PRINT_PAPER, INK, '#d42b2b'][k];
        for (const dz of [0, 0.08]) icube(b, [x0 + 0.08, z + dz, x0 + 0.26, z + dz + 0.06], y, y + 0.05, c);
      }
      const g = new THREE.SphereGeometry(0.08, low ? 6 : 8, low ? 3 : 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.8, 0.7, 1);
      g.deleteAttribute('uv');
      b.add(g.translate(x1 - 0.1, rail + 0.08, z1 - 0.12), paint(INK));
    });
  } else if (kind === 'laundry') {
    // The laundry's tall walnut unit in the corner: the washer and the dryer stacked in its open middle (white fronts,
    // round dark doors), a cupboard over them, a basket at its foot
    icube(b, [x0 + 0.03, z0, x1, z1], y, S + h, WOOD);
    const f = x0 + 0.02;
    icube(b, [f, z0 + 0.06, x0 + 0.04, z1 - 0.06], S + 0.08, S + 0.86, WOOD_DARK);
    for (const [ya, yc] of [[0.1, 0.46], [0.48, 0.84]]) {
      icube(b, [f - 0.012, z0 + 0.1, f, z1 - 0.1], S + ya, S + yc, PRINT_PAPER);
      const g = new THREE.CylinderGeometry(0.12, 0.12, 0.012, low ? 10 : 16).rotateZ(Math.PI / 2);
      g.deleteAttribute('uv');
      b.add(g.translate(f - 0.018, S + (ya + yc) / 2, (z0 + z1) / 2), paint('#3a3942'));
    }
    b.detail(() => {
      icube(b, [f - 0.012, z0 + 0.06, f, z1 - 0.06], S + 0.92, S + 0.93, WOOD_DARK);
      icube(b, [f - 0.02, z1 - 0.3, f - 0.012, z1 - 0.26], S + 0.96, S + 1.04, BRASS);
    });

  }
}

/**
 * The media wall on the lounge's west wall (docs/interior-plan.md Phase 1, the owner's pick): a deep green panel in
 * the middle with the telly mounted on it, a long low fire under it behind glass in a brass trim; a walnut niche at
 * each end, its shelves lit warm from under, books and brass on them; downlights washing it from the ceiling
 */
function media(b: Batch, [x0, z0, x1, z1]: Rect, low: boolean) {
  const N = 0.5;
  const [c0, c1] = [z0 + N, z1 - N];
  const mz = (c0 + c1) / 2;
  const top = S + CEIL - 0.006;
  const f = x1;
  // The green panel, full height, and the walnut niches either side (their backs set in, sides, shelves, a cap)
  icube(b, [x0 + 0.006, c0, f, c1], S + 0.012, top, FEATURE);
  for (const [a, c] of [[z0, c0], [c1, z1]]) {
    icube(b, [x0 + 0.006, a, x0 + 0.05, c], S + 0.012, top, WOOD_DARK);
    for (const e of [a, c - 0.03]) icube(b, [x0 + 0.05, e, f, e + 0.03], S + 0.012, top, WOOD);
    icube(b, [x0 + 0.05, a + 0.03, f, c - 0.03], S + 0.012, S + 0.1, WOOD);
    icube(b, [x0 + 0.05, a + 0.03, f, c - 0.03], top - 0.07, top, WOOD);
    for (const sy of [0.38, 0.66, 0.94]) {
      icube(b, [x0 + 0.05, a + 0.03, f, c - 0.03], S + sy - 0.02, S + sy, WOOD);
      b.detail(() => icube(b, [x0 + 0.06, a + 0.05, x0 + 0.08, c - 0.05], S + sy - 0.03, S + sy - 0.02, '#ffd58a'));
    }
    // (on the shelves: a brass vase, a stack of books, a small dark bowl; a tall vase on the bottom one)
    b.detail(() => {
      const m = (a + c) / 2;
      drum(b, x0 + 0.1, m - 0.08, 0.025, 0.035, S + 0.94, S + 1.05, BRASS, low ? 6 : 8);
      for (const [k, hex] of [[0, CREAM], [1, WOOD_DARK], [2, COGNAC]] as [number, string][]) icube(b, [x0 + 0.06, m - 0.1, x0 + 0.13, m + 0.08], S + 0.66 + k * 0.022, S + 0.68 + k * 0.022, hex);
      drum(b, x0 + 0.1, m + 0.06, 0.05, 0.03, S + 0.38, S + 0.42, MARBLE, low ? 6 : 10);
      drum(b, x0 + 0.1, m, 0.03, 0.045, S + 0.1, S + 0.3, CREAM, low ? 6 : 8);
      // (his records along the middle shelf, a small plant on the top one)
      if (!low) {
        for (let k = 0; k < 10; k++) {
          const z = m - 0.2 + k * 0.017;
          const tilt = k > 7 ? (k - 7) * 0.12 : 0;
          const g = new THREE.BoxGeometry(0.1, 0.12, 0.012).translate(0, 0.06, 0).rotateX(tilt);
          g.deleteAttribute('uv');
          b.add(g.translate(x0 + 0.105, S + 0.38, z), paint(RECORDS[k % RECORDS.length]));
        }
        drum(b, x0 + 0.1, m + 0.12, 0.03, 0.025, S + 0.94, S + 0.99, INK, 8);
        for (const [dx, dy, dz, r] of [[0, 0.04, 0, 0.035], [-0.02, 0.025, 0.02, 0.025], [0.015, 0.03, -0.02, 0.025]]) b.add(new THREE.SphereGeometry(r, 6, 4).translate(x0 + 0.1 + dx, S + 0.99 + dy, m + 0.12 + dz), paint(LEAF));
      }
      // (a bookshelf speaker by the books, its drivers facing the room; on the bottom shelf, his console and its pad)
      icube(b, [x0 + 0.06, m + 0.1, x0 + 0.14, m + 0.19], S + 0.66, S + 0.79, INK);
      for (const [dy, r] of [[0.09, 0.028], [0.135, 0.012]] as [number, number][]) b.add(new THREE.CircleGeometry(r, low ? 8 : 14).rotateY(Math.PI / 2).translate(x0 + 0.143, S + 0.66 + dy - 0.03, m + 0.145), paint('#3a3942'));
      icube(b, [x0 + 0.06, m + 0.06, x0 + 0.15, m + 0.2], S + 0.1, S + 0.13, INK);
      if (!low) {
        icube(b, [x0 + 0.149, m + 0.08, x0 + 0.153, m + 0.18], S + 0.113, S + 0.117, '#e9e1d2');
        icube(b, [x0 + 0.08, m + 0.09, x0 + 0.12, m + 0.17], S + 0.13, S + 0.142, '#33313b');
      }
    });
  }
  // The fire: a black firebox a hair proud of the panel, a brass trim round it, the flame in a line along its bed
  const [fa, fc] = [c0 + 0.12, c1 - 0.12];
  icube(b, [f, fa, f + 0.012, fc], S + 0.1, S + 0.27, INK);
  for (const [ya, yc] of [[0.085, 0.1], [0.27, 0.285]]) icube(b, [f, fa - 0.015, f + 0.018, fc + 0.015], S + ya, S + yc, BRASS);
  b.add(new THREE.BoxGeometry(0.008, 0.028, fc - fa - 0.1).translate(f + 0.016, S + 0.155, mz), FLAME);
  b.detail(() => icube(b, [f + 0.012, fa + 0.04, f + 0.016, fc - 0.04], S + 0.11, S + 0.13, '#5a2a1a'));
  // The telly, mounted: a thin black bezel standing a little off the panel, the screen dark glass in it
  const [tw, ty0, ty1] = [1.24, 0.38, 1.08];
  // (its soundbar under it, over the fire's trim, a dark grille along its face)
  b.detail(() => {
    icube(b, [f + 0.004, mz - 0.42, f + 0.05, mz + 0.42], S + 0.297, S + 0.333, INK);
    icube(b, [f + 0.05, mz - 0.4, f + 0.055, mz + 0.4], S + 0.302, S + 0.328, '#2c2b36');
  });
  icube(b, [f + 0.004, mz - tw / 2 - 0.012, f + 0.03, mz + tw / 2 + 0.012], S + ty0 - 0.012, S + ty1 + 0.012, '#0b0a10');
  sheet(b, tw, ty1 - ty0, 0, Math.PI / 2, f + 0.032, S + (ty0 + ty1) / 2, mz, paint(SCREEN));
  // (a sheen across the glass, and the standby light under it)
  b.detail(() => {
    const g = new THREE.PlaneGeometry(0.14, (ty1 - ty0) * 1.05).rotateZ(0.5).rotateY(Math.PI / 2);
    g.deleteAttribute('uv');
    b.add(g.translate(f + 0.035, S + (ty0 + ty1) / 2, mz - tw * 0.22), paint('#2c2b36'));
    b.add(new THREE.SphereGeometry(0.008, 4, 3).translate(f + 0.034, S + ty0 - 0.006, mz + tw / 2 - 0.05), glow(PAL.red));
  });
  // The downlights over it, washing the wall: one over each niche, two over the panel
  b.detail(() => {
    for (const z of [z0 + N / 2, mz - 0.55, mz + 0.55, z1 - N / 2]) b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 8).translate(f + 0.2, S + CEIL - 0.012, z), LAMP);
  });
}

/* ---------- The stair (docs/house-plan.md Phase 2: a turned stair, walked) ---------- */

/** A rect x0, z0, x1, z1 but for the stair's well in its front east corner, as two rects */
function aroundWell(x0: number, z0: number, x1: number, z1: number): Rect[] {
  const [wx0, , , wz1] = STAIR.well;
  return [
    [x0, z0, wx0, z1],
    [wx0, wz1, x1, z1],
  ];
}
/** A rect x0, z0, x1, z1 but for the hatch in the roof over the well (home.ts `HATCH`), as four rects */
function aroundHatch(x0: number, z0: number, x1: number, z1: number): Rect[] {
  const [a0, c0, a1, c1] = HATCH;
  return [
    [x0, z0, a0, z1],
    [a1, z0, x1, z1],
    [a0, z0, a1, c0],
    [a0, c1, a1, z1],
  ];
}
/** A flat four-cornered face through p0..p3 (x, y, z each), seen from both sides: the stair's sloped stringers and sides */
function quad(b: Batch, p: number[], hex: string, k = SIDE_X) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
  g.computeVertexNormals();
  b.add(g, paint(hex, k));
}
/** A band in the plane x = `x` from z0 to z1, its foot from yb0 to yb1 along it and its top from yt0 to yt1 */
const xBand = (b: Batch, x: number, z0: number, z1: number, yb0: number, yb1: number, yt0: number, yt1: number, hex: string, k = SIDE_X) =>
  quad(b, [x, yb0, z0, x, yb1, z1, x, yt1, z1, x, yt0, z0], hex, k);
/** The handrails' height over the treads, the stringers' depth under them and over them */
const RAIL_H = 0.45;
const [STRING_DN, STRING_UP] = [0.16, 0.05];
/** The stair's showpiece (docs/den-plan.md Phase 2): its treads' thickness, its glass (pale, see-through, both sides:
 * one material, near only), the glints across it */
const TREAD = 0.05;
const STAIR_GLASS = siteMat('home-stair-glass', lit(toon('#cfe3ee', { transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }), 0.05, 0.3));
const GLASS_GLINT = '#eef6fa';
/** A pane of glass through p0..p3 (x, y, z each) */
function pane(b: Batch, p: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  b.add(g, STAIR_GLASS);
}
/**
 * A glass balustrade in the plane x = `x` from z0 to z1, its foot on a line from yb0 to yb1 (the stair's slope, or
 * level), a brass rail along its top `RAIL_H` over the line: panes with a hair's gap between, a brass shoe along the
 * foot, a clamp at each pane's foot, a glint or two across them
 */
function glassRail(b: Batch, x: number, z0: number, z1: number, yb0: number, yb1: number, low: boolean, panes = 2) {
  const yAt = (z: number) => yb0 + ((yb1 - yb0) * (z - z0)) / (z1 - z0);
  rod(b, V(x, yb0 + RAIL_H, z0), V(x, yb1 + RAIL_H, z1), 0.016, paint(BRASS));
  b.detail(() => {
    const gap = 0.012;
    const w = (z1 - z0) / panes;
    for (let k = 0; k < panes; k++) {
      const [a, c] = [z0 + k * w + gap / 2, z0 + (k + 1) * w - gap / 2];
      pane(b, [x, yAt(a) + 0.03, a, x, yAt(c) + 0.03, c, x, yAt(c) + RAIL_H - 0.02, c, x, yAt(a) + RAIL_H - 0.02, a]);
      if (low) continue;
      // (a clamp at its foot each end, brass; a glint across it)
      for (const z of [a + 0.06, c - 0.06]) icube(b, [x - 0.012, z - 0.02, x + 0.012, z + 0.02], yAt(z) + 0.01, yAt(z) + 0.06, BRASS);
      const zg = a + (c - a) * 0.3;
      rod(b, V(x + 0.003, yAt(zg) + 0.08, zg), V(x + 0.003, yAt(zg) + RAIL_H - 0.08, zg + 0.16), 0.004, paint(GLASS_GLINT));
    }
    // (the brass shoe the panes stand in, along the foot)
    xBand(b, x - 0.008, z0, z1, yb0, yb1, yb0 + 0.045, yb1 + 0.045, BRASS, 0.9);
  });
}

/**
 * The turned stair in the stair hall (home.ts `STAIR`): walnut treads with a nosing over black risers, black steel
 * stringers, the first flight up the east wall (a black handrail on brackets along it) to the half landing in walnut
 * under the stair's window, the second back up beside it; between them a plastered spine under the second flight,
 * its handrail along the top; on the room's side the second flight closed under it in fluted walnut, a black steel
 * balustrade over it, and at its back the den's door under its high end. Over the well the room's ceiling is open:
 * the floor's edge round it, the walls on up to the landing's
 */
/**
 * The light switches (docs/den-plan.md Phase 4, home.ts `LIGHT_SWITCH`): one on each floor, on the east wall by the
 * stairs; a brass plate with a cream rocker in the house, a steel box with a black one in the den
 */
function lightSwitches(b: Batch, low: boolean) {
  const { x, z, y } = LIGHT_SWITCH;
  const f = x - 0.006;
  for (const [fy, plate, rocker] of [[S, BRASS, CREAM], [S + UP_Y, BRASS, CREAM], [S + BASE_Y, DEN_PIPE, INK]] as [number, string, string][]) {
    icube(b, [f - 0.012, z - 0.035, f, z + 0.035], fy + y - 0.045, fy + y + 0.045, plate);
    if (!low) icube(b, [f - 0.02, z - 0.012, f - 0.012, z + 0.012], fy + y - 0.022, fy + y + 0.022, rocker);
  }
}

function stair(b: Batch, low: boolean) {
  const { well, a, half, b: f, spine, steps: n, window: win } = STAIR;
  const [x0, z0, x1, z1] = well;
  const H = UP_Y / 2;
  const [r, t] = [H / n, (a[3] - a[1]) / (n - 1)];
  const E = 0.012;
  const run = a[3] - a[1];
  const lineA = (z: number) => S + H * Math.min(1, Math.max(0, (a[3] - z) / run));
  const lineB = (z: number) => S + H * (1 + Math.min(1, Math.max(0, (z - f[1]) / run)));
  // The treads (docs/den-plan.md Phase 2, the showpiece): thick walnut boards floating, each housed in the wall and
  // the spine with nothing under it, open between them (no risers); a soft warm light under each one's nosing, on
  // the tread below. The landings' edges are as thick
  for (let k = 1; k < n; k++) {
    const yb = S + k * r;
    const za = a[3] - (k - 1) * t;
    icube(b, [a[0] + 0.004, za - t, a[2] - E, za + 0.02], yb - TREAD, yb, WOOD);
    const zb = f[1] + (k - 1) * t;
    icube(b, [f[0] + 0.004, zb - 0.02, f[2] - 0.004, zb + t], H + yb - TREAD, H + yb, WOOD);
  }
  b.detail(() => {
    for (let k = 1; k < n; k++) {
      const yb = S + k * r - TREAD - 0.003;
      const za = a[3] - (k - 1) * t + 0.02 - 0.035;
      b.add(new THREE.BoxGeometry(a[2] - a[0] - 0.14, 0.006, 0.014).translate((a[0] + a[2]) / 2, yb, za), LAMP);
      const zb = f[1] + (k - 1) * t - 0.02 + 0.035;
      b.add(new THREE.BoxGeometry(f[2] - f[0] - 0.14, 0.006, 0.014).translate((f[0] + f[2]) / 2, H + yb, zb), LAMP);
    }
  });
  // (the half landing's deck, its edge over the first flight; the landing's nosing at the second's head)
  icube(b, [half[0] + 0.004, half[1] + 0.006, half[2] - E, half[3]], S + H - 0.035, S + H, WOOD);
  icube(b, [a[0] + 0.004, a[1], a[2] - E, a[1] + 0.02], S + H - TREAD, S + H, WOOD);
  icube(b, [f[0] + 0.004, z1 - 0.02, f[2] - 0.004, z1 + 0.03], S + UP_Y - TREAD, S + UP_Y + 0.012, WOOD);
  // The strings: along the first flight the walls' own plaster (the treads housed in the east wall and the spine),
  // along the second black steel carrying the glass on both sides (the room's on round the half landing's edge)
  // (the spine's a hair proud of its plaster, not 2 mm off it: they flickered)
  for (const x of [a[2] - E - 0.004, a[0] + 0.002]) xBand(b, x, a[3], a[1], S + 0.01, S + H - STRING_DN, S + STRING_UP, S + H + STRING_UP, WALLS_IN, 0.9);
  xBand(b, f[2] + 0.002, f[1], z1, S + H - STRING_DN, S + UP_Y - STRING_DN, S + H + STRING_UP, S + UP_Y + STRING_UP, INK);
  xBand(b, x0 - 0.034, f[1], z1, S + H - STRING_DN, S + UP_Y - STRING_DN, S + H + STRING_UP, S + UP_Y + STRING_UP, INK);
  xBand(b, x0 - 0.034, z0 + 0.006, f[1], S + H - STRING_DN, S + H - STRING_DN, S + H + STRING_UP, S + H + STRING_UP, INK);
  // The spine: plastered from the first flight's stringer up to under the second's, where they part
  // (where the second flight's underside comes down to the first's stringer, toward the half landing)
  const zc = f[1] + ((0.13 + STRING_UP) / (2 * H)) * run;
  xBand(b, spine[2] - 0.004, zc, z1, lineA(zc) + STRING_UP, S + STRING_UP, lineB(zc) - 0.13, S + UP_Y - 0.13, WALLS_IN, 0.9);
  quad(b, [spine[0], lineB(zc) - 0.13, zc, spine[2] - 0.004, lineB(zc) - 0.13, zc, spine[2] - 0.004, S + UP_Y - 0.13, z1, spine[0], S + UP_Y - 0.13, z1], WALLS_IN, TOP);
  icube(b, [spine[0], z1, spine[2] - 0.004, z1 + 0.012], S, S + CEIL, WALLS_IN);
  // On the room's side, under the second flight and the half landing: fluted walnut on a dark ground, up to the
  // stringer; at the second flight's back the same, round the den's door under its high end
  xBand(b, x0 - 0.006, z0 + 0.006, f[1], S, S, S + H - STRING_DN, S + H - STRING_DN, WOOD_DARK);
  xBand(b, x0 - 0.006, f[1], z1, S, S, S + H - STRING_DN, S + UP_Y - STRING_DN, WOOD_DARK);
  // (the second flight's back: over the den's doorway, the flight's whole width, and either side of it if it's narrower)
  const [d0, d1] = DEN_STEPS.door;
  if (d0 > f[0] + 0.04) icube(b, [f[0], z1 + 0.004, d0 - 0.04, z1 + 0.012], S, S + CEIL, WOOD_DARK);
  if (d1 < f[2] - 0.04) icube(b, [d1 + 0.04, z1 + 0.004, f[2], z1 + 0.012], S, S + CEIL, WOOD_DARK);
  icube(b, [d0, z1 + 0.004, d1, z1 + 0.012], S + 1.04, S + CEIL, WOOD_DARK);
  b.detail(() => {
    for (let z = z0 + 0.03; z < z1 - 0.05; z += 0.1) icube(b, [x0 - 0.03, z, x0 - 0.012, z + 0.072], S, lineB(z + 0.036) - STRING_DN - 0.004, WOOD);
    for (let x = f[0] + 0.03; x < f[2] - 0.05; x += 0.1) if (x + 0.072 < d0 || x > d1) icube(b, [x, z1 + 0.012, x + 0.072, z1 + 0.03], S, S + UP_Y - STRING_DN - 0.03, WOOD);
  });
  // (the den's door, open (docs/house-plan.md Phase 3): its black steel frame lining the doorway, the walnut leaf slid
  // back into the wall west of it, its edge and brass pull showing at the frame)
  for (const x of [d0, d1 - 0.04]) icube(b, [x, z1 + 0.012, x + 0.04, z1 + 0.036], S, S + 1.04, INK);
  icube(b, [d0, z1 + 0.012, d1, z1 + 0.036], S + 1.0, S + 1.04, INK);
  icube(b, [d0 + 0.04, z1 - 0.004, d0 + 0.07, z1 + 0.03], S, S + 1.0, WOOD);
  icube(b, [d0 + 0.07, z1 + 0.004, d0 + 0.08, z1 + 0.02], S + 0.4, S + 0.7, BRASS);
  // Under the stair, the soffits over the den's steps: plastered under the second flight, the half landing and the
  // first, along their stringers' feet
  const [yH, yU] = [S + H - STRING_DN, S + UP_Y - STRING_DN];
  quad(b, [x0, yH, f[1], spine[0], yH, f[1], spine[0], yU, z1, x0, yU, z1], WALLS_IN, 0.7);
  quad(b, [x0, yH, z0 + 0.006, x1 - E, yH, z0 + 0.006, x1 - E, yH, f[1], x0, yH, f[1]], WALLS_IN, 0.7);
  quad(b, [spine[2], yH, a[1], x1 - E, yH, a[1], x1 - E, S - STRING_DN, a[3], spine[2], S - STRING_DN, a[3]], WALLS_IN, 0.7);
  denSteps(b, low);
  // Over the well the room's ceiling is open: the floor's edge round it (its sides into the well), the front and east
  // walls on up between the two floors
  // (a hair proud of the shell's slab, whose edge it covers)
  // (their tops under the landing's floor: flush with it, the two flickered along the well's edge upstairs)
  icube(b, [x0 - 0.015, z0 + 0.006, x0 + 0.005, z1], S + CEIL - 0.004, S + UP_Y - 0.006, WALLS_IN);
  icube(b, [spine[0], z1 - 0.02, x1 - E, z1], S + CEIL - 0.004, S + UP_Y - 0.006, WALLS_IN);
  face(b, (x0 + x1) / 2, ROOM[1] + 0.006, x1 - x0, S + CEIL, S + UP_Y, 0, WALLS_IN, 0.94);
  face(b, ROOM[2] - 0.006, (z0 + z1) / 2, z1 - z0, S + CEIL, S + UP_Y, -Math.PI / 2, WALLS_IN, 0.82);
  // The stair's window over the half landing (home.ts `STAIR.window`, as it is outside): its glass, black frame and
  // mullion, a walnut board under it
  const zf = ROOM[1] + 0.006;
  icube(b, [win.x0, zf, win.x1, zf + 0.014], S + win.y0, S + win.y1, WINDOW);
  icube(b, [win.x0 - 0.05, zf, win.x1 + 0.05, zf + 0.07], S + win.y0 - 0.03, S + win.y0, WOOD);
  b.detail(() => {
    icube(b, [win.x0 - 0.04, zf, win.x1 + 0.04, zf + 0.03], S + win.y1, S + win.y1 + 0.04, FRAME);
    for (const x of [win.x0 - 0.04, (win.x0 + win.x1) / 2 - 0.02, win.x1]) icube(b, [x, zf + 0.014, x + 0.04, zf + 0.03], S + win.y0, S + win.y1, FRAME);
  });
  // The balustrades (docs/den-plan.md Phase 2): glass with a brass rail along the room's side of the half landing and
  // the second flight, and over the drop on the second flight's spine side; a brass handrail on brackets up the
  // east wall
  const rx = x0 + 0.025;
  glassRail(b, rx, z0 + 0.06, f[1], S + H, S + H, low, 1);
  glassRail(b, rx, f[1], z1, S + H + r / 2, S + UP_Y + r / 2, low);
  const sx = f[2] - 0.03;
  glassRail(b, sx, f[1] - 0.02, z1, S + H + r / 2, S + UP_Y + r / 2, low);
  // (a brass cap where the rails turn at the half landing's corner)
  b.add(new THREE.SphereGeometry(0.022, 8, 6).translate(rx, S + H + RAIL_H, f[1]), paint(BRASS));
  const ex = a[2] - E - 0.05;
  rod(b, V(ex, S + RAIL_H, a[3] - 0.05), V(ex, S + H + RAIL_H, a[1]), 0.012, paint(BRASS));
  b.detail(() => {
    // (the east wall's handrail brackets, brass)
    for (const u of [0.2, 0.8]) {
      const z = a[3] - u * run;
      rod(b, V(ex, lineA(z) + RAIL_H, z), V(a[2] - E, lineA(z) + RAIL_H, z), 0.006, paint(BRASS));
    }
  });
}

/** The den's steps' look (docs/den-plan.md Phase 2, the den's gritty look): dark steel treads, worn grey nosings, a
 * galvanised pipe for a handrail */
const DEN_TREAD = '#3b3a40';
const DEN_NOSING = '#8f8f94';
const DEN_PIPE = '#7d8088';
/**
 * The den's steps (home.ts `DEN_STEPS`, docs/house-plan.md Phase 3) under the stair: from the den's door down under the
 * second flight, the turn under the half landing, on down under the first to the basement's floor; done in the den's
 * look (docs/den-plan.md Phase 2): dark steel treads with worn nosings over black risers, black stringers, a
 * galvanised pipe handrail on brackets along the walls, a bare bulb over the turn; walled in the den's colour from
 * the basement's floor up: the well's west side, the second flight's back under the room's floor, the spine between
 * the flights
 */
function denSteps(b: Batch, low: boolean) {
  const { a, half, b: f, steps: n } = DEN_STEPS;
  const [x0, z0, x1, z1] = STAIR.well;
  const { spine } = STAIR;
  const D = BASE_Y / 2;
  const run = a[3] - a[1];
  const [r, t] = [-D / n, run / n];
  const E = 0.012;
  const fy = S + BASE_Y;
  // Down under the second flight, north: the doorway's sill at the room's floor, then a tread a riser down each,
  // each over the slope he walks at its middle; a black riser under each nosing
  for (let k = 0; k < n; k++) {
    const y = S - k * r;
    const [zs, zn] = [z1 - Math.max(0, k - 0.5) * t, z1 - (k + 0.5) * t];
    icube(b, [f[0] + 0.004, zn - 0.02, f[2] - 0.004, zs], y - 0.035, y, DEN_TREAD);
    icube(b, [f[0] + 0.004, zn - 0.034, f[2] - 0.004, zn - 0.02], y - r, y - 0.035, INK);
    if (!low) b.detail(() => icube(b, [f[0] + 0.02, zn - 0.026, f[2] - 0.02, zn + 0.02], y, y + 0.005, DEN_NOSING));
  }
  // The turn under the half landing, and on down under the first flight, south, to the basement's floor
  const zt = half[3] + 0.5 * t;
  icube(b, [half[0] + 0.004, half[1] + 0.006, spine[0], zt], S + D - 0.035, S + D, DEN_TREAD);
  icube(b, [spine[0], half[1] + 0.006, half[2] - E, zt], S + D - 0.035, S + D, DEN_TREAD);
  for (let k = 1; k <= n; k++) {
    const y = S + D - k * r;
    const zn = a[1] + (k - 0.5) * t;
    if (k < n) icube(b, [a[0] + 0.004, zn, a[2] - E, zn + t + 0.02], y - 0.035, y, DEN_TREAD);
    icube(b, [a[0] + 0.004, zn + 0.02, a[2] - E, zn + 0.034], y, y + r - 0.035, INK);
    if (k < n && !low) b.detail(() => icube(b, [a[0] + 0.02, zn - 0.006, a[2] - E - 0.02, zn + 0.04], y, y + 0.005, DEN_NOSING));
  }
  // (a bare bulb on a short flex under the half landing, over the turn, the den's own warm)
  {
    const [bx, bz, top] = [(spine[2] + half[2]) / 2, (half[1] + zt) / 2, S + UP_Y / 2 - STRING_DN - 0.01];
    rod(b, V(bx, top, bz), V(bx, top - 0.1, bz), 0.004, paint(INK));
    drum(b, bx, bz, 0.016, 0.016, top - 0.12, top - 0.09, BRASS, 6);
    b.add(new THREE.SphereGeometry(0.03, low ? 6 : 8, low ? 4 : 6).scale(1, 1.25, 1).translate(bx, top - 0.155, bz), glow(BULB));
  }
  // The stringers along each flight's sides
  const lineB = (z: number) => S + D * Math.min(1, Math.max(0, (z1 - z) / run));
  const lineA = (z: number) => S + D + D * Math.min(1, Math.max(0, (z - a[1]) / run));
  for (const x of [x0 + 0.006, spine[0] - 0.006]) xBand(b, x, z1, f[1], lineB(z1) - STRING_DN, lineB(f[1]) - STRING_DN, lineB(z1) + STRING_UP, lineB(f[1]) + STRING_UP, INK);
  for (const x of [spine[2] + 0.006, x1 - E - 0.006]) xBand(b, x, a[1], a[3], lineA(a[1]) - STRING_DN, fy, lineA(a[1]) + STRING_UP, fy + STRING_UP, INK);
  // The walls round them, from the basement's floor: the well's west side, the second flight's back, the spine
  xBand(b, x0 - 0.006, z0 + 0.006, z1, fy, fy, S, S, DEN_WALL, 0.82);
  quad(b, [x0, fy, z1 - 0.004, spine[0], fy, z1 - 0.004, spine[0], S, z1 - 0.004, x0, S, z1 - 0.004], DEN_WALL, 0.9);
  xBand(b, (spine[0] + spine[2]) / 2, a[3], a[1], fy, fy, S + 0.01, S + UP_Y / 2 - STRING_DN, DEN_WALL, 0.82);
  // (and the front and east walls on up past the basement's ceiling to the room's floor, round the well)
  icube(b, [x0, z0 + 0.004, x1 - 0.004, z0 + 0.008], S + BASE_CEIL - 0.02, S + 0.01, DEN_WALL);
  icube(b, [x1 - 0.008, z0 + 0.004, x1 - 0.004, z1], S + BASE_CEIL - 0.02, S + 0.01, DEN_WALL);
  // The handrails: along the west wall down the second flight, along the east wall down the first, on brackets
  const [wx, ex] = [x0 + 0.05, x1 - E - 0.05];
  rod(b, V(wx, lineB(z1) + RAIL_H, z1 - 0.05), V(wx, lineB(f[1]) + RAIL_H, f[1]), 0.014, paint(DEN_PIPE));
  rod(b, V(ex, lineA(a[1]) + RAIL_H, a[1]), V(ex, lineA(a[3]) + RAIL_H, a[3] - 0.05), 0.014, paint(DEN_PIPE));
  b.detail(() => {
    for (const u of [0.2, 0.8]) {
      const [zb, za] = [z1 - u * run, a[1] + u * run];
      rod(b, V(wx, lineB(zb) + RAIL_H, zb), V(x0 + 0.006, lineB(zb) + RAIL_H, zb), 0.008, paint(DEN_PIPE));
      rod(b, V(ex, lineA(za) + RAIL_H, za), V(x1 - E, lineA(za) + RAIL_H, za), 0.008, paint(DEN_PIPE));
      // (the brackets' wall plates)
      icube(b, [x0 + 0.006, zb - 0.025, x0 + 0.014, zb + 0.025], lineB(zb) + RAIL_H - 0.03, lineB(zb) + RAIL_H + 0.03, DEN_PIPE);
      icube(b, [x1 - E - 0.008, za - 0.025, x1 - E, za + 0.025], lineA(za) + RAIL_H - 0.03, lineA(za) + RAIL_H + 0.03, DEN_PIPE);
    }
  });
}

/**
 * Upstairs round the well (home.ts `STAIR`): its black steel balustrade along the gallery and its newels, and the
 * roof's steps (`ROOF_STEPS`): steep walnut treads on black stringers up over the first flight to the hatch in the
 * ceiling, a handrail on their open side
 */
function upStair(b: Batch, fy: number, low: boolean) {
  const [x0, z0, , z1] = STAIR.well;
  // (docs/den-plan.md Phase 2: glass with a brass rail along the gallery, as the stair's; brass caps at its ends)
  const rx = x0 + 0.015;
  glassRail(b, rx, z0 + 0.06, z1, fy, fy, low, 3);
  for (const nz of [z0 + 0.06, z1]) b.add(new THREE.SphereGeometry(0.022, 8, 6).translate(rx, fy + RAIL_H, nz), paint(BRASS));
  // The roof's steps (walked: docs/house-plan.md Phase 3): steep walnut treads, each over the slope he walks at its
  // middle, up to a little platform at the roof's floor in the hatch; black stringers; a handrail on their open side
  const [sx0, sz0, sx1, sz1] = ROOF_STEPS.rect;
  const n = ROOF_STEPS.steps;
  const zh = sz0 + ROOF_STEPS.top;
  const [rise, run] = [(ROOF_Y - UP_Y) / n, (sz1 - zh) / n];
  const roof = S + ROOF_Y;
  for (let k = 1; k < n; k++) {
    const y = fy + k * rise;
    icube(b, [sx0 + 0.03, sz1 - (k + 0.5) * run, sx1 - 0.03, sz1 - (k - 0.5) * run + 0.015], y - 0.03, y, WOOD);
  }
  icube(b, [sx0 + 0.03, sz0, sx1 - 0.03, zh + 0.5 * run + 0.015], roof - 0.04, roof, WOOD);
  const yAt = (z: number) => fy + Math.min(1, Math.max(0, (sz1 - z) / (sz1 - zh))) * (ROOF_Y - UP_Y);
  for (const x of [sx0 + 0.02, sx1 - 0.02]) xBand(b, x, sz1, zh, fy - 0.1, yAt(zh) - 0.14, fy + STRING_UP, roof + STRING_UP, INK);
  rod(b, V(sx0 + 0.02, fy + RAIL_H, sz1), V(sx0 + 0.02, roof + 0.2, HATCH_WAY[1] + 0.05), 0.01, paint(INK));
  // (the hatch's lining from the ceiling up to the roof's top, round the opening)
  const [ha0, hc0, ha1, hc1] = HATCH;
  icube(b, [ha0, hc0, ha1, hc0 + 0.01], S + UP_CEIL - 0.012, roof, WALLS_IN);
  icube(b, [ha0, hc1 - 0.01, ha1, hc1], S + UP_CEIL - 0.012, roof, WALLS_IN);
  icube(b, [ha0, hc0, ha0 + 0.01, hc1], S + UP_CEIL - 0.012, roof, WALLS_IN);
  icube(b, [ha1 - 0.01, hc0, ha1, hc1], S + UP_CEIL - 0.012, roof, WALLS_IN);
  if (!low) b.detail(() => b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 12).translate((STAIR.b[0] + STAIR.b[2]) / 2, S + UP_CEIL - 0.016, z0 + 0.5), LAMP));
}

/* ---------- Upstairs (docs/compound-plan.md Phase 3) ---------- */

const SCREEN_GLOW = neon(PAL.cyan, 0.9, 1.05);
/** The dressing room's rails: the room left at their west end for his top face out, the rail's height over the floor */
const RAIL_FACE_OUT = 0.62;
/** His top's peg in its bay at the rails' west end: out from the back panel, its hook this far back from the front */
const [FACE_OUT_Y, FACE_OUT_DZ] = [0.93, 0.1];
const RAIL_Y = 0.86;
/** The shoe wall's shelves: how many, the first's height, the step up */
const [SHOE_ROWS, SHOE_SHELF0, SHOE_SHELF_DY] = [5, 0.08, 0.2];

/** A plant in a pot: the pot from y0, the leaves to y0 + h */
function potted(b: Batch, [x0, z0, x1, z1]: Rect, y0: number, h: number, low: boolean) {
  if (h >= 0.9) {
    // (a tall one, docs/interior-plan.md Phase 5: a round black pot with a brass rim, a stem, three crowns up it)
    const [mx, mz, r] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2];
    const n = low ? 8 : 12;
    drum(b, mx, mz, r - 0.03, r - 0.07, y0, y0 + 0.3, INK, n);
    drum(b, mx, mz, r - 0.025, r - 0.025, y0 + 0.29, y0 + 0.31, BRASS, n);
    rod(b, V(mx, y0 + 0.3, mz), V(mx + 0.01, y0 + h * 0.75, mz - 0.01), 0.012, paint(WOOD_DARK));
    for (const [f, dx, dz, k] of [[0.52, 0, 0, 0.95], [0.72, 0.02, -0.03, 0.85], [0.9, -0.02, 0.03, 0.62]]) {
      const g = new THREE.SphereGeometry(r * k, low ? 6 : 8, low ? 4 : 6).scale(1, 0.85, 1);
      g.deleteAttribute('uv');
      b.add(g.translate(mx + dx, y0 + h * f, mz + dz), paint(LEAF));
    }
    return;
  }
  icube(b, [x0 + 0.02, z0 + 0.02, x1 - 0.02, z1 - 0.02], y0, y0 + 0.24, INK);
  const g = new THREE.SphereGeometry((x1 - x0) * 0.75, low ? 6 : 8, low ? 4 : 6).scale(1, (h - 0.2) / ((x1 - x0) * 1.5), 1);
  g.deleteAttribute('uv');
  b.add(g.translate((x0 + x1) / 2, y0 + 0.2 + (h - 0.2) / 2, (z0 + z1) / 2), paint(LEAF));
}

/** Upstairs (home.ts `UPSTAIRS`): its walls' inner faces, floor and ceiling, the front windows, and what stands on it */
function upstairs(b: Batch, low: boolean) {
  const G = 0.006;
  const [x0, z0, x1, z1] = [ROOM[0] + G, ROOM[1] + G, ROOM[2] - G, ROOM[3] - G];
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  const fy = S + UP_Y;
  const top = S + UP_CEIL - G;
  const SPLIT = SPLIT_Z - PART;
  const LAND = LAND_X;
  face(b, cx, z0, w, fy, top, 0, WALLS_IN, 0.94);
  face(b, cx, z1, w, fy, top, Math.PI, WALLS_IN, 0.9);
  face(b, x0, cz, d, fy, top, Math.PI / 2, WALLS_IN, 0.82);
  face(b, x1, cz, d, fy, top, -Math.PI / 2, WALLS_IN, 0.82);
  for (const r of aroundWell(ROOM[0], ROOM[1], ROOM[2], ROOM[3])) iflat(b, r, fy + G, LAMINATE);
  // (the ceiling open over the hatch, the roof's steps up through it: docs/house-plan.md Phase 3)
  for (const [a0, b0, a1, b1] of aroundHatch(x0, z0, x1, z1)) sheet(b, a1 - a0, b1 - b0, Math.PI / 2, 0, (a0 + a1) / 2, top, (b0 + b1) / 2, paint(CEILING_IN));
  // The stair's well: its balustrade, the roof's steps up over it to the hatch (docs/house-plan.md Phase 2)
  upStair(b, fy, low);
  // The three tall front windows, where they are outside (`houseWindows()`), a hair off the wall
  for (const { a0: wa, a1: wb, y0, y1 } of houseWindows().filter((w) => w.face === 'n' && w.y0 > 1)) {
    icube(b, [wa, z0 + G, wb, z0 + 0.02], S + y0, S + y1, WINDOW);
    b.detail(() => {
      for (const y of [y0 - 0.04, y1]) icube(b, [wa - 0.04, z0 + G, wb + 0.04, z0 + 0.035], S + y, S + y + 0.04, FRAME);
      icube(b, [(wa + wb) / 2 - 0.02, z0 + 0.021, (wa + wb) / 2 + 0.02, z0 + 0.035], S + y0, S + y1, FRAME);
    });
  }
  // The bedroom's west wall in the deep green, behind the bed (docs/interior-plan.md Phase 3)
  face(b, x0 + 0.004, (z0 + SPLIT) / 2, SPLIT - z0 - 0.06, fy, top, Math.PI / 2, FEATURE, 0.9);
  // The bathroom in black marble: its floor and walls (the back, the east, the landing's partition and its own wall)
  const [bx0, bz0] = [LAND + 0.05, BATH_Z + 0.1];
  iflat(b, [bx0, bz0, x1, z1], fy + G + 0.004, BATH_FLOOR);
  face(b, (bx0 + x1) / 2, z1 - 0.004, x1 - bx0, fy, top, Math.PI, BATH_STONE, 1);
  face(b, x1 - 0.004, (bz0 + z1) / 2, z1 - bz0, fy, top, -Math.PI / 2, BATH_STONE, 0.9);
  face(b, bx0 + 0.004, (bz0 + z1) / 2, z1 - bz0, fy, top, Math.PI / 2, BATH_STONE, 0.9);
  for (const [a, c] of [[bx0, BATH_DOOR[0]], [BATH_DOOR[1], x1]]) face(b, (a + c) / 2, bz0 + 0.004, c - a, fy, top, 0, BATH_STONE, 0.95);
  b.detail(() => {
    // (pale veins across the marble's back wall, and the doorways' black steel frames)
    if (!low)
      // (flat strips on the stone, not thin rods: the outline broke those into dashes that read as a glitch)
      for (const [a, c, ya, yc] of [[0.1, 0.45, 0.2, 0.9], [0.5, 0.9, 0.1, 0.7], [0.3, 0.7, 0.5, 1.1], [0.62, 0.98, 0.55, 1.0]]) {
        const [px, py, qx, qy] = [bx0 + a * (x1 - bx0), fy + ya, bx0 + c * (x1 - bx0), fy + yc];
        const g = new THREE.PlaneGeometry(0.006, Math.hypot(qx - px, qy - py)).rotateZ(-Math.atan2(qx - px, qy - py)).rotateY(Math.PI);
        g.deleteAttribute('uv');
        b.add(g.translate((px + qx) / 2, (py + qy) / 2, z1 - 0.009), paint(VEIN));
      }
    const jamb = (r: Rect) => icube(b, r, fy, fy + 1.02, INK);
    for (const z of BED_DOOR) jamb([DRESS_X - 0.06, z - 0.02, DRESS_X + 0.06, z + 0.02]);
    for (const x of BATH_DOOR) jamb([x - 0.02, BATH_Z - 0.01, x + 0.02, BATH_Z + 0.11]);
    icube(b, [BATH_DOOR[0], BATH_Z - 0.01, BATH_DOOR[1], BATH_Z + 0.11], fy + 1.0, fy + 1.04, INK);
  });
  for (const u of UPSTAIRS) upFurnish(b, u, fy, low);
  b.detail(() => {
    // Ceiling lights, flat discs: the bedroom's, the dressing room's, the office's, the landing's, the bathroom's
    const lights: [number, number][] = [[x0 + 1.6, z0 + 1.65], [DRESS_X + 2.1, z0 + 1.75], [x0 + 3.4, z1 - 1.7], [x1 - 1.3, z0 + 3.8], [x1 - 1.3, z1 - 0.7]];
    for (const [lx, lz] of lights) b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12).translate(lx, top - 0.01, lz), LAMP);
    // The rug under the bed, a border round its field
    const bed = UPSTAIRS.find((u) => u.kind === 'bed')!.rect;
    iflat(b, [bed[0] + 0.5, bed[1] - 0.45, bed[2] + 0.55, bed[3] + 0.45], fy + G + 0.006, RUG_EDGE);
    iflat(b, [bed[0] + 0.58, bed[1] - 0.37, bed[2] + 0.47, bed[3] + 0.37], fy + G + 0.01, RUG_FIELD);
    // His art (docs/interior-plan.md Phase 5), each under its picture light: over the bed on the green wall, in the
    // office on the landing's partition, on the landing's east wall
    art(b, x0 + 0.004, (bed[1] + bed[3]) / 2, 1, 0, 1.0, fy + 0.74, fy + 1.06, 'dusk', low);
    art(b, LAND - PART, (SPLIT_Z + PART + UP_DOORS[1][0]) / 2, -1, 0, 0.75, fy + 0.45, fy + 0.92, 'stack', low);
    art(b, x1, (STAIR.well[3] + BATH_Z) / 2, -1, 0, 0.8, fy + 0.42, fy + 0.9, 'bars', low);
  });
}

/** The dressing room's boxes on the shelf over the rails, in turn */
const k2 = (x: number) => [CREAM, INK, COGNAC][Math.abs(Math.floor(x * 7)) % 3];

/** One thing upstairs, by its kind, standing on the floor at `fy` */
function upFurnish(b: Batch, { kind, rect, h }: UpThing, fy: number, low: boolean) {
  const [x0, z0, x1, z1] = rect;
  const y = fy + 0.012;
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  if (kind === 'wall') icube(b, rect, fy, fy + h, WALLS_IN);
  else if (kind === 'bed') {
    // A big low bed, its head against the green wall: a walnut frame, a tall cognac headboard, the mattress, a charcoal
    // duvet turned back, cream pillows, an emerald throw across its foot
    // (docs/house-detail-plan.md Phase 3: the frame floating on a dark plinth set in, a walnut cap on the headboard, the
    // duvet down over the mattress's sides and foot)
    icube(b, [x0 + 0.08, z0, x1, z1], y + 0.03, fy + 0.14, WOOD);
    icube(b, [x0 + 0.14, z0 + 0.06, x1 - 0.06, z1 - 0.06], y, y + 0.03, INK);
    icube(b, [x0 + 0.004, z0 - 0.06, x0 + 0.08, z1 + 0.06], y, fy + 0.66, COGNAC);
    icube(b, [x0, z0 - 0.07, x0 + 0.095, z1 + 0.07], fy + 0.66, fy + 0.685, WOOD);
    icube(b, [x0 + 0.1, z0 + 0.03, x1 - 0.03, z1 - 0.03], fy + 0.14, fy + 0.22, CREAM);
    icube(b, [x0 + 0.5, z0 + 0.012, x1 - 0.012, z1 - 0.012], fy + 0.15, fy + h, DUVET);
    b.detail(() => {
      // (two pillows leaning on the headboard, two in front of them, a small cognac one in the middle)
      for (const z of [z0 + 0.33, z1 - 0.33]) softBox(b, x0 + 0.17, z, 0.12, 0.5, fy + 0.22, fy + 0.42, 0.45, CREAM);
      for (const [z, hex] of [[z0 + 0.36, '#3d3b46'], [z1 - 0.36, '#3d3b46']] as [number, string][]) softBox(b, x0 + 0.31, z, 0.1, 0.44, fy + 0.22, fy + 0.37, 0.3, hex);
      softBox(b, x0 + 0.41, mz, 0.08, 0.28, fy + 0.22, fy + 0.33, 0.2, COGNAC);
      // (the duvet turned back, its cream underside, the fold rolled)
      icube(b, [x0 + 0.5, z0 + 0.012, x0 + 0.6, z1 - 0.012], fy + h, fy + h + 0.008, CREAM);
      bolster(b, 'z', z0 + 0.012, z1 - 0.012, x0 + 0.6, fy + h, 0.02, DUVET, low);
      // (the emerald throw across its foot, down over both sides)
      icube(b, [x1 - 0.32, z0 + 0.004, x1 - 0.12, z1 - 0.004], fy + h, fy + h + 0.012, SOFA);
      for (const [za, zc] of [[z0 - 0.002, z0 + 0.006], [z1 - 0.006, z1 + 0.002]]) icube(b, [x1 - 0.32, za, x1 - 0.12, zc], fy + 0.17, fy + h + 0.012, SOFA);
      if (low) return;
      // (creases across the duvet and down its sides)
      for (const x of [x0 + 0.72, x0 + 0.95, x0 + 1.12]) rod(b, V(x, fy + h + 0.002, z0 + 0.06), V(x + 0.04, fy + h + 0.002, z1 - 0.08), 0.006, paint(DUVET_CREASE));
      for (const z of [z0 + 0.006, z1 - 0.006]) for (const x of [x0 + 0.68, x0 + 0.9, x0 + 1.05]) rod(b, V(x, fy + 0.16, z), V(x + 0.03, fy + h - 0.01, z), 0.005, paint(DUVET_CREASE));
      // (the headboard's buttons, deep in it)
      for (let z = z0 + 0.1; z < z1; z += 0.22) for (const yy of [0.4, 0.55]) b.add(new THREE.SphereGeometry(0.009, 6, 4).translate(x0 + 0.082, fy + yy, z), paint('#7a4622'));
    });
  } else if (kind === 'bedside') {
    // Walnut, a drawer; over it a brass reading light on a swing arm from the green wall (docs/interior-plan.md
    // Phase 5: off the table, as a hotel's), its cone glowing under
    icube(b, rect, y, fy + h, WOOD);
    const [ly, lx] = [fy + 0.62, x0 + 0.2];
    icube(b, [x0 + 0.01, mz - 0.03, x0 + 0.022, mz + 0.03], ly - 0.06, ly + 0.04, BRASS);
    rod(b, V(x0 + 0.022, ly, mz), V(lx, ly, mz), 0.007, paint(BRASS));
    const cone = new THREE.CylinderGeometry(0.022, 0.05, 0.07, low ? 6 : 10, 1, true);
    cone.deleteAttribute('uv');
    b.add(cone.translate(lx, ly - 0.035, mz), paint(BRASS));
    b.add(new THREE.CylinderGeometry(0.044, 0.044, 0.004, low ? 6 : 10).translate(lx, ly - 0.066, mz), LAMP);
    b.detail(() => {
      icube(b, [x1, z0 + 0.04, x1 + 0.006, z1 - 0.04], fy + 0.13, fy + 0.14, WOOD_DARK);
      icube(b, [x1 + 0.006, mz - 0.03, x1 + 0.016, mz + 0.03], fy + 0.17, fy + 0.18, BRASS);
      // (a book on it, cream and cognac)
      icube(b, [mx - 0.08, mz - 0.06, mx + 0.06, mz + 0.05], fy + h, fy + h + 0.025, COGNAC);
      icube(b, [mx - 0.075, mz - 0.055, mx + 0.055, mz + 0.045], fy + h + 0.025, fy + h + 0.04, CREAM);
      if (low) return;
      // (on the near one his phone face down and a glass of water; on the far one a brass dish with his chain, a clock
      // with a plain face)
      if (z0 < ROOM[1] + 1) {
        icube(b, [mx + 0.06, mz + 0.07, mx + 0.1, mz + 0.15], fy + h, fy + h + 0.006, INK);
        drum(b, mx + 0.08, mz - 0.11, 0.022, 0.02, fy + h, fy + h + 0.07, GLASS, 10);
        drum(b, mx + 0.08, mz - 0.11, 0.019, 0.018, fy + h + 0.005, fy + h + 0.05, '#9fc6d6', 10);
      } else {
        drum(b, mx + 0.08, mz + 0.1, 0.04, 0.035, fy + h, fy + h + 0.01, BRASS, 12);
        b.add(new THREE.TorusGeometry(0.022, 0.003, 3, 12).rotateX(Math.PI / 2).translate(mx + 0.08, fy + h + 0.012, mz + 0.1), paint(BRASS));
        icube(b, [mx + 0.04, mz - 0.14, mx + 0.1, mz - 0.07], fy + h, fy + h + 0.06, INK);
        b.add(new THREE.CircleGeometry(0.022, 12).rotateY(Math.PI / 2).translate(mx + 0.103, fy + h + 0.03, mz - 0.105), paint(CREAM));
      }
    });
  } else if (kind === 'bench') {
    // A cognac leather bench at the bed's foot on brass legs
    icube(b, [x0, z0, x1, z1], fy + h - 0.07, fy + h, COGNAC);
    for (const [fx, fz] of [[x0 + 0.04, z0 + 0.04], [x1 - 0.04, z0 + 0.04], [x0 + 0.04, z1 - 0.04], [x1 - 0.04, z1 - 0.04]]) drum(b, fx, fz, 0.012, 0.01, fy + 0.006, fy + h - 0.07, BRASS, 5);
    b.detail(() => {
      // (its top buttoned in two rows, a knit blanket folded on its north end)
      if (!low) for (let z = z0 + 0.12; z < z1 - 0.05; z += 0.16) for (const x of [x0 + 0.1, x1 - 0.1]) b.add(new THREE.SphereGeometry(0.007, 5, 3).translate(x, fy + h + 0.001, z), paint(LEATHER_SEAM));
      icube(b, [x0 + 0.01, z0 + 0.04, x1 - 0.01, z0 + 0.3], fy + h, fy + h + 0.035, THROW_KNIT);
      if (!low) icube(b, [x0 + 0.01, z0 + 0.3, x1 - 0.01, z0 + 0.306], fy + h + 0.008, fy + h + 0.03, '#45434e');
    });
  } else if (kind === 'tv') {
    // The bedroom's telly on the dressing room's wall facing the bed: a thin black bezel, dark glass, a sheen
    const [ty0, ty1] = [0.32, 0.88];
    icube(b, [x0, z0, x1 - 0.004, z1], fy + ty0 - 0.01, fy + ty1 + 0.01, '#0b0a10');
    sheet(b, z1 - z0 - 0.024, ty1 - ty0, 0, -Math.PI / 2, x0 - 0.002, fy + (ty0 + ty1) / 2, mz, paint(SCREEN));
    b.detail(() => {
      const g = new THREE.PlaneGeometry(0.1, (ty1 - ty0) * 1.05).rotateZ(0.5).rotateY(-Math.PI / 2);
      g.deleteAttribute('uv');
      b.add(g.translate(x0 - 0.005, fy + (ty0 + ty1) / 2, mz + (z1 - z0) * 0.2), paint('#2c2b36'));
    });
  } else if (kind === 'rails') {
    // The dressing room's rails along its back wall: a walnut back and cap, the uprights, a brass rail, a lit strip
    // under the cap, boxes on the shelf over it, a brass peg out from the back in the bay at the west end for his own top, face out. What hangs on
    // them is his wardrobe (`homeWardrobe()`, garments.ts: drawn from his look)
    icube(b, [x0, z1 - 0.04, x1, z1 - 0.004], y, fy + h + 0.1, WOOD_DARK);
    icube(b, [x0, z0, x1, z1 - 0.04], fy + h, fy + h + 0.04, WOOD);
    for (const xa of [x0, x1 - 0.04]) icube(b, [xa, z0, xa + 0.04, z1 - 0.04], y, fy + h, WOOD);
    icube(b, [x0, z0 + 0.1, x1, z1 - 0.04], y, fy + 0.08, WOOD);
    rod(b, V(x0 + RAIL_FACE_OUT, fy + RAIL_Y, mz), V(x1 - 0.04, fy + RAIL_Y, mz), 0.008, paint(BRASS));
    rod(b, V(x0 + RAIL_FACE_OUT / 2, fy + FACE_OUT_Y, z1 - 0.044), V(x0 + RAIL_FACE_OUT / 2, fy + FACE_OUT_Y, z0 + FACE_OUT_DZ - 0.03), 0.008, paint(BRASS));
    b.detail(() => {
      icube(b, [x0 + 0.05, z0 + 0.02, x1 - 0.05, z0 + 0.04], fy + h - 0.012, fy + h - 0.002, '#ffd58a');
      for (let x = x0 + 0.2; x < x1 - 0.3; x += 0.45) icube(b, [x, z0 + 0.06, x + 0.3, z1 - 0.06], fy + h + 0.04, fy + h + 0.12, k2(x));
    });
  } else if (kind === 'drawers') {
    // The island of drawers before the window: walnut, a black marble top, brass pulls, a tray with his watch on it
    icube(b, [x0 + 0.03, z0 + 0.03, x1 - 0.03, z1 - 0.03], y, fy + h - 0.03, WOOD);
    icube(b, [x0, z0, x1, z1], fy + h - 0.03, fy + h, MARBLE);
    b.detail(() => {
      // (the drawers' fronts: three rows a side, two across, dark gaps between them, a brass pull on each)
      for (const [side, out] of [[z0 + 0.03, -1], [z1 - 0.03, 1]] as [number, number][]) {
        const [za, zb] = [Math.min(side, side + out * 0.004), Math.max(side, side + out * 0.004)];
        for (const t of [0.135, 0.265]) icube(b, [x0 + 0.035, za, x1 - 0.035, zb], fy + t - 0.004, fy + t + 0.004, '#2a1d14');
        icube(b, [mx - 0.004, za, mx + 0.004, zb], y, fy + h - 0.03, '#2a1d14');
        for (const t of [0.07, 0.2, 0.33])
          for (const x of [x0 + (x1 - x0) * 0.25, x0 + (x1 - x0) * 0.75]) icube(b, [x - 0.06, Math.min(side, side + out * 0.014), x + 0.06, Math.max(side, side + out * 0.014)], fy + t, fy + t + 0.012, BRASS);
      }
      // (on its marble: a valet tray with his watch and keys, a watch box open on three more, two bottles of scent)
      icube(b, [mx - 0.15, mz - 0.08, mx + 0.15, mz + 0.08], fy + h, fy + h + 0.01, CREAM);
      drum(b, mx - 0.05, mz, 0.03, 0.03, fy + h + 0.01, fy + h + 0.022, METALS[1], 10);
      icube(b, [mx + 0.04, mz - 0.02, mx + 0.1, mz + 0.01], fy + h + 0.01, fy + h + 0.016, BRASS);
      const bx = x0 + 0.12;
      icube(b, [bx, mz - 0.09, bx + 0.22, mz + 0.09], fy + h, fy + h + 0.06, WOOD_DARK);
      icube(b, [bx + 0.01, mz - 0.08, bx + 0.21, mz + 0.08], fy + h + 0.06, fy + h + 0.062, '#3a2a40');
      for (let k = 0; k < 3; k++) drum(b, bx + 0.045 + k * 0.065, mz, 0.022, 0.022, fy + h + 0.062, fy + h + 0.074, [METALS[1], METALS[3], '#1d1c22'][k], 10);
      icube(b, [bx, mz + 0.09, bx + 0.22, mz + 0.098], fy + h + 0.06, fy + h + 0.2, WOOD_DARK);
      for (const [k, hex] of [[0, '#c9a46a'], [1, '#5a7a8a']] as [number, string][]) {
        const sx = x1 - 0.12 - k * 0.08;
        icube(b, [sx - 0.025, mz - 0.025, sx + 0.025, mz + 0.025], fy + h, fy + h + 0.09, hex);
        drum(b, sx, mz, 0.012, 0.012, fy + h + 0.09, fy + h + 0.115, '#1d1c22', 8);
      }
    });
  } else if (kind === 'shoes') {
    // His shoe wall: a walnut case open to the room (west), its back, sides and lit shelves; the pairs on them are his
    // wardrobe's (`homeWardrobe()`: every style, his first)
    icube(b, [x1 - 0.03, z0, x1 - 0.004, z1], y, fy + h, WOOD_DARK);
    for (const za of [z0, z1 - 0.03]) icube(b, [x0, za, x1 - 0.004, za + 0.03], y, fy + h, WOOD);
    icube(b, [x0, z0, x1 - 0.004, z1], fy + h - 0.03, fy + h, WOOD);
    for (let r = 0; r < SHOE_ROWS; r++) {
      const sy = fy + SHOE_SHELF0 + r * SHOE_SHELF_DY;
      icube(b, [x0, z0 + 0.03, x1 - 0.03, z1 - 0.03], sy - 0.015, sy, WOOD);
      if (r > 0) b.detail(() => icube(b, [x0 + 0.02, z0 + 0.05, x0 + 0.04, z1 - 0.05], sy - 0.025, sy - 0.015, '#ffd58a'));
    }
  } else if (kind === 'caps') {
    // The cap rail on the dressing room's west wall: brass, its pegs; the hats on it are his wardrobe's (`homeWardrobe()`)
    icube(b, [x0, z0, x0 + 0.02, z1], fy + 0.78, fy + 0.8, BRASS);
  } else if (kind === 'mirror') {
    // A tall mirror on the wall: a stepped brass frame round it, a warm light strip along its top, the glass with a
    // sheen across it
    icube(b, [x0, z0, x1 - 0.004, z1], fy + 0.06, fy + h, BRASS);
    icube(b, [x0 - 0.008, z0 + 0.012, x0 + 0.004, z1 - 0.012], fy + 0.072, fy + h - 0.012, '#8a6a2a');
    sheet(b, z1 - z0 - 0.05, h - 0.1, 0, -Math.PI / 2, x0 - 0.014, fy + 0.06 + (h - 0.06) / 2, mz, paint('#a9bccb'));
    b.detail(() => {
      for (const [w, dz] of [[0.06, -0.05], [0.025, 0.04]] as [number, number][]) {
        const g = new THREE.PlaneGeometry(w, h * 0.7).rotateZ(0.4).rotateY(-Math.PI / 2);
        g.deleteAttribute('uv');
        b.add(g.translate(x0 - 0.02, fy + 0.6, mz + dz), paint('#d6e2ea'));
      }
      icube(b, [x0 - 0.03, z0 + 0.02, x0, z1 - 0.02], fy + h + 0.01, fy + h + 0.04, BRASS);
      icube(b, [x0 - 0.036, z0 + 0.03, x0 - 0.03, z1 - 0.03], fy + h + 0.008, fy + h + 0.016, '#ffd58a');
    });
  } else if (kind === 'vanity') {
    // The double basin: a walnut unit hung on the back wall, a black marble top, two white basins with brass taps,
    // the mirror over it lit from behind
    icube(b, [x0, z0, x1, z1 - 0.004], fy + 0.12, fy + h - 0.03, WOOD);
    icube(b, [x0 - 0.01, z0 - 0.01, x1 + 0.01, z1 - 0.004], fy + h - 0.03, fy + h, MARBLE);
    for (const k of [0.27, 0.73]) {
      const bx = x0 + (x1 - x0) * k;
      drum(b, bx, mz - 0.02, 0.12, 0.09, fy + h, fy + h + 0.06, PRINT_PAPER, low ? 8 : 12);
      rod(b, V(bx, fy + h, z1 - 0.06), V(bx, fy + h + 0.15, z1 - 0.06), 0.008, paint(BRASS));
      rod(b, V(bx, fy + h + 0.15, z1 - 0.06), V(bx, fy + h + 0.13, mz - 0.03), 0.007, paint(BRASS));
      b.detail(() => {
        // (the basin's bowl and its drain, the tap's foot, its lever, the spout's tip)
        b.add(new THREE.CircleGeometry(0.1, low ? 8 : 16).rotateX(-Math.PI / 2).translate(bx, fy + h + 0.065, mz - 0.02), paint(BASIN_IN));
        drum(b, bx, z1 - 0.06, 0.018, 0.022, fy + h, fy + h + 0.025, BRASS, low ? 6 : 10);
        drum(b, bx, mz - 0.03, 0.009, 0.009, fy + h + 0.112, fy + h + 0.13, BRASS, 6);
        if (low) return;
        b.add(new THREE.CircleGeometry(0.014, 8).rotateX(-Math.PI / 2).translate(bx, fy + h + 0.07, mz - 0.02), paint(STEEL));
        rod(b, V(bx + 0.015, fy + h + 0.13, z1 - 0.06), V(bx + 0.06, fy + h + 0.15, z1 - 0.06), 0.005, paint(BRASS));
      });
    }
    b.detail(() => {
      if (low) return;
      // (between the basins a brass tray of his bottles, a cup of toothbrushes; a hand towel folded at the west end)
      icube(b, [mx - 0.1, z1 - 0.16, mx + 0.1, z1 - 0.06], fy + h, fy + h + 0.008, BRASS);
      for (const [k, [dx, ht, hex]] of ([[-0.06, 0.1, CREAM], [0, 0.13, '#b5793a'], [0.06, 0.08, INK]] as [number, number, string][]).entries()) {
        drum(b, mx + dx, z1 - 0.11, 0.022, 0.022, fy + h + 0.008, fy + h + 0.008 + ht, hex, 10);
        drum(b, mx + dx, z1 - 0.11, 0.006, 0.006, fy + h + 0.008 + ht, fy + h + 0.025 + ht, k === 1 ? INK : BRASS, 6);
      }
      drum(b, mx, mz + 0.06, 0.024, 0.02, fy + h, fy + h + 0.07, GLASS, 10);
      rod(b, V(mx - 0.006, fy + h + 0.02, mz + 0.06), V(mx - 0.02, fy + h + 0.13, mz + 0.05), 0.004, paint(CREAM));
      rod(b, V(mx + 0.006, fy + h + 0.02, mz + 0.06), V(mx + 0.018, fy + h + 0.12, mz + 0.07), 0.004, paint(COGNAC));
      icube(b, [x0 + 0.03, mz - 0.1, x0 + 0.19, mz + 0.08], fy + h, fy + h + 0.028, CREAM);
      icube(b, [x0 + 0.03, mz + 0.08, x0 + 0.19, mz + 0.086], fy + h + 0.006, fy + h + 0.022, '#d8d0c2');
    });
    icube(b, [x0 + 0.05, z1 - 0.03, x1 - 0.05, z1 - 0.008], fy + h + 0.2, fy + h + 0.62, BRASS);
    icube(b, [x0 + 0.07, z1 - 0.034, x1 - 0.07, z1 - 0.03], fy + h + 0.22, fy + h + 0.6, '#a9bccb');
    // (a little plant in a black pot at its east end: docs/interior-plan.md Phase 5)
    b.detail(() => {
      drum(b, x1 - 0.09, z1 - 0.1, 0.04, 0.032, fy + h, fy + h + 0.07, INK, 8);
      const g = new THREE.SphereGeometry(0.06, 6, 4).scale(1, 1.2, 1);
      g.deleteAttribute('uv');
      b.add(g.translate(x1 - 0.09, fy + h + 0.13, z1 - 0.1), paint(LEAF));
    });
    b.detail(() => {
      icube(b, [x0 + 0.05, z1 - 0.02, x1 - 0.05, z1 - 0.012], fy + h + 0.63, fy + h + 0.64, '#ffd58a');
      for (const t of [0.2, 0.3]) icube(b, [x0 + 0.04, z0 - 0.006, x1 - 0.04, z0], fy + t, fy + t + 0.008, WOOD_DARK);
    });
  } else if (kind === 'toilet') {
    // A white toilet hung on the back wall, its brass flush plate over it
    icube(b, [x0 + 0.04, z1 - 0.12, x1 - 0.04, z1 - 0.004], fy + 0.08, fy + h, PRINT_PAPER);
    const g = new THREE.CylinderGeometry(0.11, 0.09, h - 0.1, low ? 8 : 12).scale(1, 1, 1.25);
    g.deleteAttribute('uv');
    b.add(g.translate(mx, fy + 0.1 + (h - 0.1) / 2, z1 - 0.24), paint(PRINT_PAPER));
    icube(b, [mx - 0.05, z1 - 0.012, mx + 0.05, z1 - 0.004], fy + h + 0.2, fy + h + 0.27, BRASS);
    b.detail(() => {
      // (its lid down, a shade off the bowl; the paper on a brass holder on the partition beside it)
      const lid = new THREE.CylinderGeometry(0.108, 0.108, 0.014, low ? 8 : 14).scale(1, 1, 1.25);
      lid.deleteAttribute('uv');
      b.add(lid.translate(mx, fy + h + 0.007, z1 - 0.24), paint(PRINT_PAPER, 0.92));
      if (low) return;
      const wx = x0 - 0.04;
      icube(b, [wx, z1 - 0.38, wx + 0.012, z1 - 0.3], fy + 0.3, fy + 0.32, BRASS);
      b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 12).rotateX(Math.PI / 2).translate(wx + 0.055, fy + 0.27, z1 - 0.34), paint(PRINT_PAPER));
    });
  } else if (kind === 'shower') {
    // The walk-in shower behind a steel-framed screen (no glass to see: the frame's grid), its dark stone tray, a brass
    // rain head from the ceiling and a niche in the marble
    const [sx0, sx1] = [x1, ROOM[2] - 0.006];
    for (const z of [z0, (z0 + z1) / 2]) icube(b, [x0, z, x1, z + 0.02], fy, fy + h, INK);
    for (const yy of [0.01, 0.5, h - 0.02]) icube(b, [x0, z0, x1, z1 - 0.004], fy + yy, fy + yy + 0.02, INK);
    iflat(b, [sx0 + 0.02, z0 - 0.3, sx1, z1 - 0.004], fy + 0.016, '#2a2930');
    rod(b, V((sx0 + sx1) / 2, S + UP_CEIL - 0.01, z1 - 0.3), V((sx0 + sx1) / 2, fy + 1.0, z1 - 0.3), 0.008, paint(BRASS));
    drum(b, (sx0 + sx1) / 2, z1 - 0.3, 0.1, 0.1, fy + 0.98, fy + 1.0, BRASS, 12);
    b.detail(() => {
      icube(b, [sx0 + 0.15, z1 - 0.02, sx0 + 0.55, z1 - 0.006], fy + 0.5, fy + 0.62, '#2a2930');
      // (a brass shelf in the niche, his bottles on it; the mixer's dial and lever; the hand shower on its slide rail;
      // the long drain at the back of the tray; a mat outside it)
      icube(b, [sx0 + 0.17, z1 - 0.07, sx0 + 0.53, z1 - 0.006], fy + 0.495, fy + 0.505, BRASS);
      for (const [k, dx] of [0.22, 0.3, 0.38, 0.46].entries()) drum(b, sx0 + dx, z1 - 0.04, 0.018, 0.018, fy + 0.505, fy + 0.505 + [0.09, 0.07, 0.1, 0.06][k], [CREAM, INK, '#b5793a', CREAM][k], low ? 6 : 10);
      const vx = sx0 + 0.65;
      b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.01, low ? 8 : 14).rotateX(Math.PI / 2).translate(vx, fy + 0.45, z1 - 0.011), paint(BRASS));
      rod(b, V(vx, fy + 0.45, z1 - 0.016), V(vx + 0.05, fy + 0.47, z1 - 0.03), 0.006, paint(BRASS));
      iflat(b, [sx0 + 0.06, z1 - 0.1, sx1 - 0.06, z1 - 0.07], fy + 0.021, STEEL);
      iflat(b, [sx0 - 0.02, z0 - 0.75, sx1 - 0.1, z0 - 0.42], fy + 0.016, CREAM);
      if (low) return;
      const rx = sx0 + 0.78;
      rod(b, V(rx, fy + 0.35, z1 - 0.03), V(rx, fy + 0.92, z1 - 0.03), 0.007, paint(BRASS));
      for (const ry of [0.35, 0.92]) rod(b, V(rx, fy + ry, z1 - 0.006), V(rx, fy + ry, z1 - 0.03), 0.006, paint(BRASS));
      rod(b, V(rx, fy + 0.78, z1 - 0.04), V(rx, fy + 0.9, z1 - 0.07), 0.009, paint(BRASS));
      drum(b, rx, z1 - 0.075, 0.026, 0.018, fy + 0.9, fy + 0.92, BRASS, 10);
      for (const [a, c] of [[[rx, 0.78, -0.04], [rx - 0.03, 0.5, -0.05]], [[rx - 0.03, 0.5, -0.05], [vx + 0.03, 0.42, -0.02]]] as [number[], number[]][]) rod(b, V(a[0], fy + a[1], z1 + a[2]), V(c[0], fy + c[1], z1 + c[2]), 0.005, paint(INK));
      icube(b, [sx0 - 0.02, z0 - 0.75, sx1 - 0.1, z0 - 0.73], fy + 0.016, fy + 0.022, '#d8d0c2');
    });
  } else if (kind === 'towels') {
    // A brass towel rail on the wall, two towels on it (cream and charcoal)
    rod(b, V(x0, fy + h, z1 + 0.02), V(x1, fy + h, z1 + 0.02), 0.008, paint(BRASS));
    for (const x of [x0 + 0.004, x1 - 0.004]) rod(b, V(x, fy + h, z0), V(x, fy + h, z1 + 0.02), 0.006, paint(BRASS));
    // (each towel over the rail: its front hanging longer than its back, the fold rolled over the bar, a band at the hem)
    for (const [a, c, drop, hex] of [[x0 + 0.03, (x0 + x1) / 2 - 0.01, 0.36, CREAM], [(x0 + x1) / 2 + 0.01, x1 - 0.03, 0.3, '#33313b']] as [number, number, number, string][]) {
      icube(b, [a, z1 + 0.032, c, z1 + 0.04], fy + h - drop, fy + h, hex);
      icube(b, [a, z0 + 0.004, c, z1 + 0.008], fy + h - drop * 0.7, fy + h, hex);
      bolster(b, 'x', a, c, z1 + 0.02, fy + h + 0.004, 0.02, hex, low);
      b.detail(() => {
        if (low) return;
        const band = new THREE.Color(hex).multiplyScalar(hex === CREAM ? 0.85 : 1.35).getStyle();
        icube(b, [a, z1 + 0.04, c, z1 + 0.045], fy + h - drop + 0.03, fy + h - drop + 0.06, band);
      });
    }
  } else if (kind === 'desk') {
    // The office's desk against the back wall: two screens glowing (lines of light, nothing to read), the keyboard,
    // the tower under it with its lit side
    icube(b, [x0, z0, x1, z1], fy + h - 0.03, fy + h, WOOD);
    for (const x of [x0 + 0.04, x1 - 0.08]) icube(b, [x, z0 + 0.04, x + 0.04, z1 - 0.04], y, fy + h - 0.03, INK);
    for (const s of [-1, 1]) {
      const c = mx + s * 0.36;
      icube(b, [c - 0.32, z1 - 0.2, c + 0.32, z1 - 0.16], fy + h + 0.1, fy + h + 0.48, SCREEN);
      b.add(new THREE.PlaneGeometry(0.58, 0.32).rotateY(Math.PI).translate(c, fy + h + 0.29, z1 - 0.204), SCREEN_GLOW);
      icube(b, [c - 0.04, z1 - 0.18, c + 0.04, z1 - 0.1], fy + h, fy + h + 0.1, INK);
    }
    b.detail(() => {
      // (docs/house-detail-plan.md Phase 4: the keyboard's keys, a shaped mouse on its pad, a brass lamp over the desk's
      // west end, his headphones on their stand, a notebook and pen, a mug, the screens' cables down its back)
      keyboard(b, mx, z0 + 0.17, fy + h, 0.5, 0.1, low);
      icube(b, [mx + 0.32, z0 + 0.1, mx + 0.52, z0 + 0.26], fy + h, fy + h + 0.003, '#2a2930');
      mouse(b, mx + 0.42, z0 + 0.18, fy + h + 0.003, low);
      icube(b, [x1 - 0.42, z1 - 0.5, x1 - 0.16, z1 - 0.06], y, fy + 0.34, INK);
      b.add(new THREE.BoxGeometry(0.006, 0.2, 0.3).translate(x1 - 0.425, fy + 0.18, z1 - 0.28), BACKLIGHT);
      deskLamp(b, x0 + 0.14, z1 - 0.12, fy + h, low);
      if (low) return;
      // (headphones on a brass stand)
      drum(b, x1 - 0.16, z0 + 0.22, 0.04, 0.045, fy + h, fy + h + 0.012, BRASS, 10);
      rod(b, V(x1 - 0.16, fy + h + 0.012, z0 + 0.22), V(x1 - 0.16, fy + h + 0.2, z0 + 0.22), 0.006, paint(BRASS));
      b.add(new THREE.TorusGeometry(0.065, 0.01, 4, 14, Math.PI).translate(x1 - 0.16, fy + h + 0.14, z0 + 0.22), paint(INK));
      for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12).rotateZ(Math.PI / 2).translate(x1 - 0.16 + s * 0.065, fy + h + 0.135, z0 + 0.22), paint(INK));
      // (a notebook open, a pen across it; a mug)
      icube(b, [x0 + 0.3, z0 + 0.08, x0 + 0.56, z0 + 0.26], fy + h, fy + h + 0.006, COGNAC);
      icube(b, [x0 + 0.31, z0 + 0.09, x0 + 0.55, z0 + 0.25], fy + h + 0.006, fy + h + 0.01, PRINT_PAPER);
      rod(b, V(x0 + 0.35, fy + h + 0.014, z0 + 0.12), V(x0 + 0.5, fy + h + 0.014, z0 + 0.2), 0.004, paint(BRASS));
      drum(b, x1 - 0.32, z0 + 0.12, 0.028, 0.026, fy + h, fy + h + 0.07, CREAM, 10);
      b.add(new THREE.TorusGeometry(0.018, 0.005, 4, 8).translate(x1 - 0.29, fy + h + 0.035, z0 + 0.12), paint(CREAM));
      // (the screens' cables gathered down the desk's back to the tower)
      for (const [k, hex] of [[-0.36, INK], [0.36, INK], [0, '#33313b']] as [number, string][]) {
        rod(b, V(mx + k, fy + h + 0.1, z1 - 0.15), V(mx + k * 0.5, fy + h, z1 - 0.04), 0.005, paint(hex));
        rod(b, V(mx + k * 0.5, fy + h, z1 - 0.04), V(x1 - 0.3, fy + 0.34, z1 - 0.06), 0.005, paint(hex));
      }
    });
  } else if (kind === 'chair') {
    // His chair, turned to the desk (its back to the room; docs/house-detail-plan.md Phase 4, a real office chair): a
    // five-star base on casters, the gas lift, a stuffed seat with a cognac cushion, a curved back padded in cognac on
    // its spine, armrests, a headrest
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 + 0.3;
      const [ex, ez] = [mx + Math.cos(a) * 0.17, mz + Math.sin(a) * 0.17];
      rod(b, V(mx, fy + 0.05, mz), V(ex, fy + 0.035, ez), 0.012, paint(INK));
      b.add(new THREE.SphereGeometry(0.018, 6, 4).translate(ex, fy + 0.018, ez), paint(INK));
    }
    drum(b, mx, mz, 0.026, 0.03, fy + 0.04, fy + 0.13, INK, 8);
    drum(b, mx, mz, 0.016, 0.016, fy + 0.13, fy + 0.2, STEEL, 6);
    softBox(b, mx, mz + 0.01, 0.36, 0.34, fy + 0.2, fy + 0.25, 0, INK);
    softBox(b, mx, mz + 0.02, 0.3, 0.28, fy + 0.245, fy + 0.275, 0, COGNAC);
    // (its back a solid stuffed panel, the cognac pad on its desk side: a thin curved shell showed only from the front)
    softBox(b, mx, mz - 0.155, 0.04, 0.34, fy + 0.3, fy + h + 0.1, 0, INK, 'x', -0.08);
    softBox(b, mx, mz - 0.12, 0.04, 0.28, fy + 0.33, fy + h + 0.07, 0, COGNAC, 'x', -0.08);
    rod(b, V(mx, fy + 0.22, mz - 0.1), V(mx, fy + 0.34, mz - 0.16), 0.014, paint(INK));
    softBox(b, mx, mz - 0.17, 0.05, 0.2, fy + h + 0.12, fy + h + 0.22, 0, INK, 'x', -0.1);
    rod(b, V(mx, fy + h + 0.1, mz - 0.16), V(mx, fy + h + 0.13, mz - 0.16), 0.01, paint(INK));
    for (const s of [-1, 1]) {
      rod(b, V(mx + s * 0.19, fy + 0.23, mz - 0.02), V(mx + s * 0.19, fy + 0.36, mz - 0.02), 0.01, paint(INK));
      icube(b, [mx + s * 0.19 - 0.025, mz - 0.11, mx + s * 0.19 + 0.025, mz + 0.08], fy + 0.36, fy + 0.378, INK);
    }
  } else if (kind === 'shelf') {
    // A bookcase on the west wall, open to the room (docs/house-detail-plan.md Phase 4): its back, sides, top and
    // plinth, three shelves; on them his books, standing, leaning and stacked, brass bookends and his made-up figures
    icube(b, [x0 + 0.006, z0, x0 + 0.022, z1], y, fy + h, WOOD_DARK);
    for (const [a, c] of [[z0, z0 + 0.025], [z1 - 0.025, z1]]) icube(b, [x0, a, x1, c], y, fy + h, WOOD_DARK);
    icube(b, [x0, z0, x1, z1], fy + h - 0.025, fy + h, WOOD_DARK);
    icube(b, [x0 + 0.022, z0 + 0.025, x1, z1 - 0.025], y, fy + 0.05, WOOD_DARK);
    const tiers = [0.05, 0.27, 0.5, 0.75];
    for (const sy of tiers.slice(1)) icube(b, [x0 + 0.022, z0 + 0.025, x1, z1 - 0.025], fy + sy - 0.02, fy + sy, WOOD_DARK);
    b.detail(() => {
      tiers.forEach((sb, i) => {
        const top = (tiers[i + 1] ?? h - 0.025) - (i < 3 ? 0.02 : 0);
        shelfRow(b, x0 + 0.022, x1 - 0.01, z0 + 0.03, z1 - 0.03, fy + sb, fy + top, 101 + i * 17, i, low);
      });
    });
  } else potted(b, rect, fy + 0.012, h, low);
}

/* ---------- The basement, his trading den (docs/compound-plan.md Phase 4) ---------- */

/** The den in the palette (docs/interior-plan.md Phase 4): charcoal walls, dark walnut boards, a dark ceiling; its LEDs kept */
/** The den's dungeon (docs/den-plan.md Phase 1): dark painted walls, a charcoal carpet, a darker ceiling */
const DEN_WALL = '#2c2a31';
const DEN_FLOOR = '#34353b';
const DEN_CEIL = '#1d1c21';
const SKIRT_DARK = '#18171c';
const CARPET_WORN = '#3e3f45';
const STAIN = '#28282c';
const RUG_WORN = '#3a2a24';
const RUG_DEN = '#5a3a2e';
const JOIST = '#262320';
const DUCT = '#4c4f56';
const PIPE = '#5c5852';
const TRAY = '#3a3c42';
const CABLE_RED = '#b8302b';
const CABLE_BLUE = '#2f5fb8';
const CABLE_YELLOW = '#d8b23a';
/** Its lights: the bare bulbs' warm, the racks' green and amber, the magnifier's white */
const BULB = '#ffcf7a';
const RACK_GREEN = '#5dff8a';
const RACK_AMBER = '#ffb340';
const MAGNIFIER = '#fff1d6';
/** Their glow on the floor and walls (`denPosters()`): dim, added over what's under them */
const POOL_WARM = '#5a3a14';
const POOL_SCREEN = '#123a30';
const POOL_RACK = '#0e3a1a';
/** What's in it */
const CRATE = '#8a6a44';
const CRATE_DARK = '#5a4228';
const PLY = '#a88a60';
const PIZZA = '#c9a46a';
const CAN_A = '#2f8a5a';
const CAN_B = '#b8302b';
const MUG = '#e9e1d2';
const UNIT = '#26272d';
const UNIT_FACE = '#383a42';
const COUCH = '#3b3330';
const COUCH_CUSHION = '#4a403b';
const THROW = '#5a2f3a';
const HOODIE = '#2a3a4a';
const BEANBAG = '#2f3a3d';
const ARCADE_SIDE = '#5a2f5a';
const DESK_TOP = '#4a3a2e';
const CHAIR_MESH = '#2a2b31';
const CAGE_STEEL = '#4a4d55';
const CAGE_WIRE = '#3a3c44';
const RACK = '#141418';
const BENCH_TOP = '#5b4632';
const SOLDER_MAT = '#2a5a4a';
const BOARD_GREEN = '#1f6a3a';
const FRIDGE = '#b8b49a';
const FRIDGE_LINE = '#6a6858';
/** A screen's dim glow (the laptop's, the arcade's: not the trading desk's charts, `denCharts()`) */
const SCREEN_DIM = neon('#5fa898', 0.9, 1.0);

/** The trading desk's six screens (three across, two high, the outer ones turned to his chair): middle, size and turn */
export function denScreens() {
  const [x0, , x1, z1] = BASEMENT.find((u) => u.kind === 'desk')!.rect;
  const fy = S + BASE_Y;
  const mx = (x0 + x1) / 2;
  const out: { x: number; y: number; z: number; w: number; h: number; ry: number; col: number; row: number }[] = [];
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < 3; col++) {
      const ry = (col - 1) * 0.3;
      out.push({ x: mx + (col - 1) * 0.55, y: fy + 0.66 + row * 0.33, z: z1 - 0.3 - Math.abs(col - 1) * 0.06, w: 0.52, h: 0.3, ry, col, row });
    }
  return out;
}

/**
 * The basement (home.ts `BASEMENT`), his degen dungeon (docs/den-plan.md Phase 1, the owner's call, 2026-11-29): dark
 * painted walls (their posters and boards are `denPosters()`), a worn carpet, a low dark ceiling with its joists, a duct
 * and the cable tray from the CPU cage to the desk; no neon: bare bulbs on flex, the desk's lamp, the bench's magnifier,
 * the screens and the racks' small lights (their glow on the floor and walls is `denPosters()` too)
 */
function basement(b: Batch, low: boolean) {
  const G = 0.006;
  const [x0, z0, x1, z1] = [ROOM[0] + G, ROOM[1] + G, ROOM[2] - G, ROOM[3] - G];
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  const fy = S + BASE_Y;
  const top = S + BASE_CEIL;
  face(b, cx, z0, w, fy, top, 0, DEN_WALL, 0.94);
  face(b, cx, z1, w, fy, top, Math.PI, DEN_WALL, 0.9);
  face(b, x0, cz, d, fy, top, Math.PI / 2, DEN_WALL, 0.82);
  face(b, x1, cz, d, fy, top, -Math.PI / 2, DEN_WALL, 0.82);
  // The carpet, a dark skirting round it (but where the den's steps come down in the well)
  iflat(b, ROOM, fy + G, DEN_FLOOR);
  const [wx0, , , wz1] = STAIR.well;
  for (const r of [[x0, z0, wx0, z0 + 0.012], [x0, z1 - 0.012, x1, z1], [x0, z0, x0 + 0.012, z1], [x1 - 0.012, wz1, x1, z1]] as Rect[]) icube(b, r, fy, fy + 0.05, SKIRT_DARK);
  // (the ceiling open over the stair's well, the den's steps coming down under the stair: docs/house-plan.md Phase 3)
  for (const [a0, b0, a1, b1] of aroundWell(x0, z0, x1, z1)) sheet(b, a1 - a0, b1 - b0, Math.PI / 2, 0, (a0 + a1) / 2, top, (b0 + b1) / 2, paint(DEN_CEIL));
  for (const u of BASEMENT) denFurnish(b, u, fy, low);
  const bulbs = denBulbs();
  for (const bl of bulbs) {
    // A bare bulb on its flex, a small brass holder
    rod(b, V(bl.x, top, bl.z), V(bl.x, bl.y + 0.05, bl.z), 0.004, paint(INK));
    drum(b, bl.x, bl.z, 0.016, 0.016, bl.y + 0.02, bl.y + 0.055, BRASS, 6);
    b.add(new THREE.SphereGeometry(0.03, low ? 6 : 8, low ? 4 : 6).scale(1, 1.25, 1).translate(bl.x, bl.y, bl.z), LAMP);
  }
  b.detail(() => {
    // The joists across the ceiling (east to west, the well's open between them), a grey duct along the west side, a
    // water pipe along the back
    for (let z = z0 + 0.45; z < z1 - 0.2; z += 0.6) icube(b, [x0, z - 0.03, z < wz1 ? wx0 : x1, z + 0.03], top - 0.07, top - 0.004, JOIST);
    icube(b, [x0 + 0.02, z0 + 0.3, x0 + 0.3, z1 - 2.3], top - 0.16, top - 0.08, DUCT);
    rod(b, V(x0 + 0.4, top - 0.1, z1 - 0.06), V(x1 - 0.7, top - 0.1, z1 - 0.06), 0.02, paint(PIPE));
    // The cable tray: up from the cage's racks, along under the ceiling to over the desk, down behind its screens, a
    // fat loom of cables in it
    const [cxr, czr] = [ROOM[0] + 0.4, ROOM[3] - 1.4];
    const desk = BASEMENT.find((u) => u.kind === 'desk')!.rect;
    const dx = (desk[0] + desk[2]) / 2;
    icube(b, [cxr - 0.08, czr - 0.06, dx, czr + 0.06], top - 0.13, top - 0.12, TRAY);
    icube(b, [dx - 0.06, czr - 0.06, dx + 0.06, z1 - 0.05], top - 0.13, top - 0.12, TRAY);
    for (const [k, hex] of [[-0.03, INK], [0, CABLE_RED], [0.03, CABLE_BLUE]] as [number, string][]) {
      rod(b, V(cxr, top - 0.105, czr + k), V(dx + k, top - 0.105, czr + k), 0.008, paint(hex));
      rod(b, V(dx + k, top - 0.105, czr + k), V(dx + k, top - 0.105, z1 - 0.1), 0.008, paint(hex));
      rod(b, V(dx + k, top - 0.105, z1 - 0.1), V(dx + k, fy + 0.5, z1 - 0.1), 0.008, paint(hex));
      rod(b, V(cxr, top - 0.105, czr + k), V(cxr, fy + 1.0, czr + k), 0.008, paint(hex));
    }
    // The carpet worn: a paler path from the steps' foot to the desk, a dark stain by the sofa, the rug under the table
    const t = BASEMENT.find((u) => u.kind === 'table')!.rect;
    iflat(b, [t[0] - 0.6, t[1] - 0.25, t[2] + 0.6, t[3] + 1.3], fy + G + 0.006, RUG_WORN);
    iflat(b, [t[0] - 0.5, t[1] - 0.15, t[2] + 0.5, t[3] + 1.2], fy + G + 0.012, RUG_DEN);
    if (!low) {
      const worn = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2);
      worn.deleteAttribute('uv');
      for (const [sx, sz, rx, rz] of [[ROOM[2] - 1.6, ROOM[1] + 3.3, 0.55, 0.35], [ROOM[0] + 4.6, ROOM[3] - 1.6, 0.6, 0.4], [ROOM[0] + 4.0, ROOM[1] + 2.4, 0.18, 0.12]])
        b.add(worn.clone().scale(rx, 1, rz).translate(sx, fy + G + 0.006, sz), paint(sz > ROOM[1] + 3 ? CARPET_WORN : STAIN));
    }
  });
}

/** The den's bare bulbs: over the sofa, the middle of the room and the foot of its steps (`denPosters()` lights round them) */
function denBulbs() {
  const [rx0, rz0, rx1] = ROOM;
  const y = S + BASE_CEIL - 0.3;
  return [
    { x: rx0 + 2.4, z: rz0 + 1.55, y },
    { x: rx0 + 5.2, z: rz0 + 3.7, y },
    { x: rx1 - 0.95, z: STAIR.well[3] + 0.55, y },
  ];
}

/** One thing in the basement, by its kind, standing on its floor at `fy` */
function denFurnish(b: Batch, { kind, rect, h }: BaseThing, fy: number, low: boolean) {
  const [x0, z0, x1, z1] = rect;
  const y = fy + 0.012;
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  if (kind === 'vault') {
    // The stash's vault (docs/interior-plan.md Phase 1, the owner's pick): set in the north wall, a steel frame and a
    // round steel door in it, bolts round its rim, a spoked wheel on its hub, a keypad by it (a small green light, no
    // numbers)
    const fz = z1 - 0.06;
    icube(b, [x0, z0 + 0.006, x1, fz], y, fy + h, '#3a3a42');
    const [cy, r] = [fy + h / 2 + 0.02, Math.min(x1 - x0, h) / 2 - 0.06];
    const disc = (rr: number, t: number, z: number, hex: string, n = low ? 12 : 20) => {
      const g = new THREE.CylinderGeometry(rr, rr, t, n).rotateX(Math.PI / 2);
      g.deleteAttribute('uv');
      b.add(g.translate(mx, cy, z + t / 2), paint(hex));
    };
    disc(r + 0.03, 0.02, fz, '#55555f');
    disc(r, 0.04, fz + 0.02, STEEL);
    disc(0.06, 0.03, fz + 0.06, '#55555f');
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3 + 0.3;
      rod(b, V(mx, cy, fz + 0.08), V(mx + Math.cos(a) * 0.2, cy + Math.sin(a) * 0.2, fz + 0.08), 0.012, paint('#c9ccd6'));
    }
    b.detail(() => {
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI * 2) / 12;
        b.add(new THREE.SphereGeometry(0.014, 5, 3).translate(mx + Math.cos(a) * (r - 0.04), cy + Math.sin(a) * (r - 0.04), fz + 0.06), paint('#c9ccd6'));
      }
      icube(b, [x1 + 0.03, z0 + 0.006, x1 + 0.13, z0 + 0.03], fy + 0.5, fy + 0.66, INK);
      b.add(new THREE.SphereGeometry(0.01, 4, 3).translate(x1 + 0.08, fy + 0.63, z0 + 0.035), glow('#7dff9a'));
    });
  } else if (kind === 'tv') {
    // Wall-hung on the front wall (no glow behind it now), a standby light; a games console and a tangle of pads on a
    // low crate under it
    icube(b, [x0, z1 - 0.06, x1, z1], fy + 0.3, fy + h, SCREEN);
    b.detail(() => {
      b.add(new THREE.SphereGeometry(0.012, 5, 4).translate(x1 - 0.06, fy + 0.33, z1 + 0.004), glow('#ff4a3a'));
      icube(b, [mx - 0.35, z1 + 0.02, mx + 0.35, z1 + 0.3], y, fy + 0.18, CRATE);
      icube(b, [mx - 0.33, z1 + 0.04, mx + 0.33, z1 + 0.28], fy + 0.17, fy + 0.18, CRATE_DARK);
      icube(b, [mx - 0.2, z1 + 0.06, mx + 0.05, z1 + 0.22], fy + 0.18, fy + 0.23, INK);
      for (const dx of [0.14, 0.26]) icube(b, [mx + dx - 0.05, z1 + 0.1, mx + dx + 0.05, z1 + 0.16], fy + 0.18, fy + 0.2, UNIT);
    });
  } else if (kind === 'table') {
    // Two crates and a plywood top for a table: cans, a pizza box, an open laptop on it
    icube(b, [x0, z0, mx - 0.01, z1], y, fy + h - 0.02, CRATE);
    icube(b, [mx + 0.01, z0, x1, z1], y, fy + h - 0.02, CRATE);
    icube(b, [x0 - 0.03, z0 - 0.03, x1 + 0.03, z1 + 0.03], fy + h - 0.02, fy + h, PLY);
    b.detail(() => {
      for (const sx of [x0 + 0.02, mx + 0.03]) for (const k of [0.33, 0.66]) icube(b, [sx, z0 - 0.004, sx + (mx - x0) - 0.05, z0], fy + h * k - 0.008, fy + h * k + 0.008, CRATE_DARK);
      icube(b, [x0 + 0.05, z0 + 0.04, x0 + 0.4, z1 - 0.04], fy + h, fy + h + 0.03, PIZZA);
      for (const [cx, cz, hex] of [[x1 - 0.12, z0 + 0.1, CAN_A], [x1 - 0.2, z1 - 0.12, CAN_B], [mx + 0.02, z0 + 0.08, CAN_A]] as [number, number, string][]) drum(b, cx, cz, 0.022, 0.022, fy + h, fy + h + 0.08, hex, 6);
      icube(b, [mx - 0.05, z0 + 0.12, mx + 0.25, z1 - 0.08], fy + h, fy + h + 0.012, UNIT);
      const g = new THREE.PlaneGeometry(0.28, 0.18).rotateX(-0.35);
      g.deleteAttribute('uv');
      b.add(g.translate(mx + 0.1, fy + h + 0.1, z1 - 0.06), SCREEN_DIM);
    });
  } else if (kind === 'sofa') {
    // An old couch facing the telly (north), worn dark fabric, a throw over its back, cushions gone flat
    icube(b, [x0, z0, x1, z1 - 0.22], y, fy + 0.22, COUCH);
    icube(b, [x0, z1 - 0.22, x1, z1], y, fy + h, COUCH);
    for (const x of [x0, x1 - 0.14]) icube(b, [x, z0, x + 0.14, z1], y, fy + 0.32, COUCH);
    b.detail(() => {
      icube(b, [x0 + 0.5, z1 - 0.25, x0 + 1.25, z1 + 0.01], fy + h - 0.06, fy + h + 0.012, THROW);
      for (const x of [x0 + 0.2, x1 - 0.55]) icube(b, [x, z1 - 0.32, x + 0.3, z1 - 0.22], fy + 0.22, fy + 0.38, COUCH_CUSHION);
      // (a hoodie dropped over its arm)
      icube(b, [x1 - 0.15, z0 + 0.12, x1 + 0.01, z0 + 0.42], fy + 0.3, fy + 0.34, HOODIE);
    });
  } else if (kind === 'beanbag') {
    const g = new THREE.SphereGeometry((x1 - x0) / 2, low ? 6 : 10, low ? 4 : 6).scale(1, 0.55, 1);
    g.deleteAttribute('uv');
    b.add(g.translate(mx, y + (h * 0.5), mz), paint(BEANBAG));
  } else if (kind === 'arcade') {
    // An old arcade cabinet facing into the room (east): scuffed black, its sides painted (no neon), the screen lit, no words
    icube(b, rect, y, fy + h, INK);
    for (const z of [z0 - 0.004, z1]) icube(b, [x0 + 0.05, z, x1 - 0.05, z + 0.004], fy + 0.15, fy + h - 0.05, ARCADE_SIDE);
    b.add(new THREE.PlaneGeometry(z1 - z0 - 0.12, 0.26).rotateY(Math.PI / 2).translate(x1 + 0.004, fy + 0.68, mz), SCREEN_DIM);
    icube(b, [x1 - 0.004, z0 + 0.04, x1 + 0.004, z1 - 0.04], fy + h - 0.11, fy + h - 0.03, ARCADE_SIDE);
    icube(b, [x1, z0 + 0.04, x1 + 0.12, z1 - 0.04], fy + 0.45, fy + 0.5, UNIT);
    b.detail(() => {
      for (const [dz, c] of [[-0.1, PAL.red], [0.04, PAL.cyan], [0.12, PAL.gold]] as [number, string][]) drum(b, x1 + 0.07, mz + dz, 0.018, 0.018, fy + 0.5, fy + 0.515, c, 6);
    });
  } else if (kind === 'desk') {
    // The trading desk, scuffed: a long top on legs, the screens on their arms (what's on them is `denCharts()`, drawn
    // with the page's own texture); keyboards, a mouse, cans, a mug, a desk lamp, cables down its back
    icube(b, rect, fy + h - 0.03, fy + h, DESK_TOP);
    for (const x of [x0 + 0.04, mx - 0.02, x1 - 0.08]) icube(b, [x, z0 + 0.04, x + 0.04, z1 - 0.04], y, fy + h - 0.03, INK);
    rod(b, V(mx, fy + h, z1 - 0.12), V(mx, fy + 1.12, z1 - 0.12), 0.02, paint(INK));
    for (const sc of denScreens()) {
      const g = new THREE.BoxGeometry(sc.w + 0.03, sc.h + 0.03, 0.025).rotateY(sc.ry);
      g.deleteAttribute('uv');
      b.add(g.translate(sc.x + Math.sin(sc.ry) * 0.012, sc.y, sc.z + Math.cos(sc.ry) * 0.012), paint(SCREEN));
      rod(b, V(mx, sc.y, z1 - 0.12), V(sc.x, sc.y, sc.z + 0.03), 0.008, paint(INK));
    }
    // (the desk lamp at its west end, its head bent over the keyboard, a warm bulb in it)
    const [lx, lz] = [x0 + 0.2, z1 - 0.15];
    drum(b, lx, lz, 0.05, 0.05, fy + h, fy + h + 0.015, INK, 8);
    rod(b, V(lx, fy + h + 0.015, lz), V(lx + 0.04, fy + h + 0.3, lz - 0.08), 0.007, paint(INK));
    rod(b, V(lx + 0.04, fy + h + 0.3, lz - 0.08), V(lx + 0.18, fy + h + 0.25, lz - 0.3), 0.007, paint(INK));
    drum(b, lx + 0.18, lz - 0.3, 0.025, 0.055, fy + h + 0.17, fy + h + 0.25, INK, 8);
    b.add(new THREE.SphereGeometry(0.022, 6, 4).translate(lx + 0.18, fy + h + 0.18, lz - 0.3), LAMP);
    b.detail(() => {
      for (const dx of [-0.45, 0.25]) keyboard(b, mx + dx, z0 + 0.15, fy + h, 0.4, 0.1, low);
      icube(b, [mx + 0.5, z0 + 0.08, mx + 0.68, z0 + 0.24], fy + h, fy + h + 0.003, '#1d1c22');
      mouse(b, mx + 0.58, z0 + 0.16, fy + h + 0.003, low);
      for (const [cx, cz, hex] of [[x1 - 0.25, z0 + 0.15, CAN_B], [x1 - 0.33, z0 + 0.12, CAN_A], [x1 - 0.4, z0 + 0.2, CAN_B]] as [number, number, string][]) drum(b, cx, cz, 0.022, 0.022, fy + h, fy + h + 0.08, hex, 6);
      drum(b, x0 + 0.5, z0 + 0.15, 0.03, 0.03, fy + h, fy + h + 0.07, MUG, 8);
      for (const [k, hex] of [[-0.3, INK], [0.1, CABLE_RED], [0.5, INK]] as [number, string][]) rod(b, V(mx + k, fy + h, z1 - 0.04), V(mx + k + 0.1, fy + 0.02, z1 - 0.03), 0.006, paint(hex));
    });
  } else if (kind === 'chair') {
    // His chair, turned to the desk: a worn mesh office chair, black; its seat low enough that sat in it as he wakes
    // (home.ts `DEN_SEAT`), his feet reach the floor
    const st = DEN_CHAIR_SEAT;
    drum(b, mx, mz, 0.22, 0.22, fy + st - 0.07, fy + st - 0.02, INK, low ? 6 : 10);
    icube(b, [mx - 0.17, mz - 0.13, mx + 0.17, mz + 0.13], fy + st - 0.02, fy + st, CHAIR_MESH);
    icube(b, [mx - 0.19, z0, mx + 0.19, z0 + 0.05], fy + st, fy + h + 0.22, CHAIR_MESH);
    icube(b, [mx - 0.2, z0 - 0.01, mx + 0.2, z0 + 0.06], fy + h + 0.2, fy + h + 0.25, INK);
    drum(b, mx, mz, 0.02, 0.02, fy + 0.04, fy + st - 0.07, STEEL, 5);
    drum(b, mx, mz, 0.2, 0.2, fy + 0.01, fy + 0.04, INK, 5);
  } else if (kind === 'tower') {
    // The tower under the desk's end: its side panel off, a fan's grille, two small lights
    icube(b, rect, y, fy + h, UNIT);
    b.detail(() => {
      const g = new THREE.CircleGeometry(0.07, 10).rotateY(-Math.PI / 2);
      g.deleteAttribute('uv');
      b.add(g.translate(x0 - 0.004, fy + h * 0.55, mz), paint(INK));
      for (const [dy, c] of [[0.85, RACK_GREEN], [0.8, RACK_AMBER]] as [number, string][]) b.add(new THREE.BoxGeometry(0.004, 0.01, 0.01).translate(x0 - 0.004, fy + h * dy, z0 + 0.06), glow(c));
    });
  } else if (kind === 'cage') {
    // The CPU cage's mesh: a steel frame, posts at its ends and every metre, a rail top and bottom, the mesh's wires
    // between (fewer on phones)
    const along = x1 - x0 > z1 - z0;
    const [a0, a1] = along ? [x0, x1] : [z0, z1];
    /** A piece of it from c0 to c1 along it, `out` past its faces */
    const at = (c0: number, c1: number, out = 0): Rect => (along ? [c0, z0 - out, c1, z1 + out] : [x0 - out, c0, x1 + out, c1]);
    const posts = Math.max(1, Math.round(a1 - a0));
    for (let k = 0; k <= posts; k++) {
      const a = a0 + (k * (a1 - a0)) / posts;
      icube(b, at(Math.max(a0, a - 0.02), Math.min(a1, a + 0.02), 0.01), y, fy + h, CAGE_STEEL);
    }
    for (const [ya, yb] of [[fy + 0.02, fy + 0.06], [fy + h - 0.04, fy + h]]) icube(b, at(a0, a1), ya, yb, CAGE_STEEL);
    const step = low ? 0.25 : 0.08;
    for (let a = a0 + step; a < a1 - 0.02; a += step) icube(b, at(a - 0.003, a + 0.003, -0.012), fy + 0.06, fy + h - 0.04, CAGE_WIRE);
    for (let yy = fy + 0.06 + step; yy < fy + h - 0.06; yy += step) icube(b, at(a0, a1, -0.012), yy - 0.003, yy + 0.003, CAGE_WIRE);
  } else if (kind === 'rack') {
    // An open rack against the west wall, facing into the cage (east): black posts, the servers stacked in it, vented
    // fronts, small green and amber lights, patch cables looping off its front
    const fx = x1;
    for (const z of [z0, z1 - 0.04]) for (const x of [x0, x1 - 0.04]) icube(b, [x, z, x + 0.04, z + 0.04], y, fy + h, RACK);
    icube(b, [x0, z0, x1, z1], fy + h - 0.03, fy + h, RACK);
    icube(b, [x0, z0, x1, z1], y, fy + 0.04, RACK);
    const units = 9;
    const uh = (h - 0.12) / units;
    const lights: [number, number, string][] = [];
    for (let k = 0; k < units; k++) {
      const yb = fy + 0.06 + k * uh;
      if (k === 4) {
        // (the patch panel: a dark strip of ports, cables looping off it)
        icube(b, [x0 + 0.02, z0 + 0.04, fx - 0.01, z1 - 0.04], yb + 0.004, yb + uh - 0.004, INK);
        continue;
      }
      icube(b, [x0 + 0.04, z0 + 0.045, fx - 0.012, z1 - 0.045], yb + 0.004, yb + uh - 0.004, k % 3 === 1 ? UNIT_FACE : UNIT);
      for (let j = 0; j < 3; j++) lights.push([yb + uh / 2, z0 + 0.09 + j * 0.035, (k + j) % 4 === 0 ? RACK_AMBER : RACK_GREEN]);
    }
    // (their lights: small, steady (they'd blink, but the city holds still under reduced motion; these hold always))
    for (const [ly, lz, c] of lights) b.add(new THREE.BoxGeometry(0.004, 0.008, 0.012).translate(fx - 0.008, ly, lz), glow(c));
    b.detail(() => {
      // (the vents: dark lines across the servers' fronts)
      for (let k = 0; k < units; k++) if (k !== 4) icube(b, [fx - 0.012, mz - 0.05, fx - 0.008, z1 - 0.08], fy + 0.06 + (k + 0.5) * uh - 0.004, fy + 0.06 + (k + 0.5) * uh + 0.004, INK);
      // (docs/house-detail-plan.md Phase 4: each server's handles and drive bays, the power unit at the foot with its
      // display, a fan's grille on top, a bundle of cables down its side)
      if (!low)
        for (let k = 0; k < units; k++) {
          if (k === 4) continue;
          const yb = fy + 0.06 + k * uh;
          for (const zz of [z0 + 0.052, z1 - 0.058]) icube(b, [fx - 0.012, zz, fx - 0.004, zz + 0.006], yb + 0.01, yb + uh - 0.01, CAGE_STEEL);
          if (k === 0) {
            icube(b, [fx - 0.0115, mz - 0.03, fx - 0.0105, mz + 0.03], yb + uh * 0.4, yb + uh * 0.7, '#5fa898');
            continue;
          }
          for (let j = 0; j < 4; j++) icube(b, [fx - 0.0115, z0 + 0.2 + j * 0.05, fx - 0.0105, z0 + 0.24 + j * 0.05], yb + 0.012, yb + uh * 0.45, '#2e3036');
        }
      b.add(new THREE.CircleGeometry(0.07, low ? 8 : 14).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, fy + h + 0.004, mz), paint(INK));
      for (const [dz, hex] of [[0, INK], [0.014, CABLE_BLUE], [-0.014, INK]] as [number, string][]) rod(b, V(fx + 0.008, fy + 0.06 + 4.2 * uh, z1 - 0.06 + dz), V(fx + 0.008, fy + 0.03, z1 - 0.06 + dz), 0.006, paint(hex));
      // (the patch cables: short loops off the panel's ports, sagging, back into the servers a unit or two under it)
      const yp = fy + 0.06 + 4.5 * uh;
      for (const [j, hex] of [[0, CABLE_BLUE], [1, CABLE_RED], [2, CABLE_YELLOW], [3, CABLE_BLUE], [4, INK]] as [number, string][]) {
        const zc = z0 + 0.1 + j * ((z1 - z0 - 0.2) / 4);
        const [sag, back] = [0.05 + (j % 3) * 0.025, yp - (1 + (j % 2)) * uh];
        rod(b, V(fx, yp, zc), V(fx + 0.04, Math.min(yp, back) - sag, zc + 0.02), 0.005, paint(hex));
        rod(b, V(fx + 0.04, Math.min(yp, back) - sag, zc + 0.02), V(fx, back, zc + 0.04), 0.005, paint(hex));
      }
    });
  } else if (kind === 'bench') {
    // The hardware bench along the east wall, facing into the room (west): a scarred top on steel legs, a shelf under it
    // with boxes; on it the soldering station and its iron, the magnifier lamp on its arm, open drives, a tray of
    // hardware wallets, a coil of cable; the pegboard of tools over it is `denPosters()`'s
    icube(b, [x0, z0, x1, z1], fy + h - 0.03, fy + h, BENCH_TOP);
    for (const z of [z0 + 0.03, z1 - 0.07]) for (const x of [x0 + 0.03, x1 - 0.07]) icube(b, [x, z, x + 0.04, z + 0.04], y, fy + h - 0.03, CAGE_STEEL);
    icube(b, [x0 + 0.04, z0 + 0.05, x1 - 0.02, z1 - 0.05], fy + 0.12, fy + 0.14, CAGE_STEEL);
    const [mzA, mzB] = [z0 + 0.5, z1 - 0.55];
    // (the soldering station: a dark box, its iron in its stand, a small red light; the magnifier lamp: base, arm, ring)
    icube(b, [x1 - 0.32, mzA - 0.12, x1 - 0.1, mzA + 0.12], fy + h, fy + h + 0.08, UNIT);
    b.add(new THREE.BoxGeometry(0.004, 0.012, 0.012).translate(x1 - 0.324, fy + h + 0.06, mzA - 0.06), glow('#ff4a3a'));
    rod(b, V(x1 - 0.3, fy + h + 0.08, mzA + 0.18), V(x0 + 0.12, fy + h + 0.16, mzA + 0.26), 0.008, paint(INK));
    drum(b, x1 - 0.12, mzB, 0.05, 0.05, fy + h, fy + h + 0.02, INK, 8);
    rod(b, V(x1 - 0.12, fy + h + 0.02, mzB), V(x1 - 0.1, fy + h + 0.42, mzB - 0.05), 0.008, paint(CAGE_STEEL));
    rod(b, V(x1 - 0.1, fy + h + 0.42, mzB - 0.05), V(x0 + 0.08, fy + h + 0.3, mzB - 0.1), 0.008, paint(CAGE_STEEL));
    const ring = new THREE.TorusGeometry(0.075, 0.012, 5, low ? 10 : 16).rotateX(Math.PI / 2);
    ring.deleteAttribute('uv');
    b.add(ring.translate(x0 + 0.06, fy + h + 0.28, mzB - 0.1), paint(INK));
    b.add(new THREE.TorusGeometry(0.06, 0.006, 4, low ? 10 : 16).rotateX(Math.PI / 2).translate(x0 + 0.06, fy + h + 0.272, mzB - 0.1), glow(MAGNIFIER));
    b.detail(() => {
      // (open drives, a board on a mat, the wallets' tray, a coil of cable, a box of parts under it)
      icube(b, [x0 + 0.08, mz - 0.25, x0 + 0.42, mz + 0.15], fy + h, fy + h + 0.004, SOLDER_MAT);
      icube(b, [x0 + 0.14, mz - 0.18, x0 + 0.34, mz - 0.02], fy + h + 0.004, fy + h + 0.012, BOARD_GREEN);
      for (const k of [0, 1]) icube(b, [x0 + 0.16 + k * 0.1, mz + 0.02, x0 + 0.24 + k * 0.1, mz + 0.12], fy + h + 0.004, fy + h + 0.02, STEEL);
      icube(b, [x0 + 0.06, z1 - 0.38, x0 + 0.3, z1 - 0.12], fy + h, fy + h + 0.02, INK);
      for (let k = 0; k < 4; k++) icube(b, [x0 + 0.09 + (k % 2) * 0.1, z1 - 0.35 + Math.floor(k / 2) * 0.11, x0 + 0.16 + (k % 2) * 0.1, z1 - 0.27 + Math.floor(k / 2) * 0.11], fy + h + 0.02, fy + h + 0.03, k === 2 ? CABLE_RED : UNIT_FACE);
      const coil = new THREE.TorusGeometry(0.06, 0.01, 4, 10).rotateX(Math.PI / 2);
      coil.deleteAttribute('uv');
      b.add(coil.translate(x1 - 0.2, fy + h + 0.012, z1 - 0.2), paint(CABLE_YELLOW));
      for (const [zz, hex] of [[z0 + 0.3, CRATE], [z0 + 0.9, UNIT], [z1 - 0.6, CRATE]] as [number, string][]) icube(b, [x0 + 0.08, zz, x1 - 0.06, zz + 0.4], fy + 0.14, fy + 0.3, hex);
      if (low) return;
      // (docs/house-detail-plan.md Phase 4: a vice at its north end; a cabinet of small parts drawers against the wall;
      // screwdrivers and pliers on the top; a multimeter, a spool of solder, a pair of helping hands)
      const vz = z0 + 0.12;
      icube(b, [x0 + 0.04, vz - 0.06, x0 + 0.16, vz + 0.06], fy + h, fy + h + 0.03, CAGE_STEEL);
      for (const dz of [-0.035, 0.035]) icube(b, [x0 + 0.02, vz + dz - 0.012, x0 + 0.14, vz + dz + 0.012], fy + h + 0.03, fy + h + 0.08, CAGE_STEEL);
      rod(b, V(x0 + 0.08, fy + h + 0.055, vz - 0.11), V(x0 + 0.08, fy + h + 0.055, vz + 0.11), 0.006, paint(STEEL));
      const pz = z0 + 0.9;
      icube(b, [x1 - 0.14, pz, x1 - 0.01, pz + 0.32], fy + h, fy + h + 0.22, CABLE_RED);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) icube(b, [x1 - 0.145, pz + 0.02 + c * 0.1, x1 - 0.14, pz + 0.1 + c * 0.1], fy + h + 0.015 + r * 0.05, fy + h + 0.055 + r * 0.05, '#d8d0c2');
      for (const [k, hex] of [[0, CABLE_RED], [1, CABLE_YELLOW], [2, CABLE_BLUE]] as [number, string][]) {
        const tz = z0 + 0.35 + k * 0.05;
        rod(b, V(x0 + 0.1, fy + h + 0.008, tz), V(x0 + 0.2, fy + h + 0.008, tz + 0.01), 0.005, paint(STEEL));
        rod(b, V(x0 + 0.2, fy + h + 0.01, tz + 0.01), V(x0 + 0.27, fy + h + 0.01, tz + 0.015), 0.011, paint(hex));
      }
      for (const s of [-1, 1]) {
        rod(b, V(x0 + 0.3, fy + h + 0.008, z0 + 0.58), V(x0 + 0.4, fy + h + 0.008, z0 + 0.58 + s * 0.03), 0.006, paint(CABLE_RED));
        rod(b, V(x0 + 0.3, fy + h + 0.008, z0 + 0.58), V(x0 + 0.24, fy + h + 0.008, z0 + 0.58 - s * 0.006), 0.004, paint(STEEL));
      }
      icube(b, [x0 + 0.1, z1 - 0.62, x0 + 0.2, z1 - 0.47], fy + h, fy + h + 0.03, CABLE_YELLOW);
      icube(b, [x0 + 0.11, z1 - 0.6, x0 + 0.19, z1 - 0.54], fy + h + 0.03, fy + h + 0.033, '#1d2a24');
      drum(b, x1 - 0.22, z1 - 0.52, 0.035, 0.035, fy + h, fy + h + 0.03, STEEL, 10);
      drum(b, x1 - 0.22, z1 - 0.52, 0.012, 0.012, fy + h + 0.03, fy + h + 0.033, INK, 6);
      const hz = mz + 0.35;
      drum(b, x0 + 0.3, hz, 0.04, 0.045, fy + h, fy + h + 0.015, INK, 8);
      rod(b, V(x0 + 0.3, fy + h + 0.015, hz), V(x0 + 0.3, fy + h + 0.12, hz), 0.006, paint(STEEL));
      for (const s of [-1, 1]) {
        rod(b, V(x0 + 0.3, fy + h + 0.12, hz), V(x0 + 0.24, fy + h + 0.15, hz + s * 0.08), 0.004, paint(STEEL));
        icube(b, [x0 + 0.225, hz + s * 0.08 - 0.008, x0 + 0.245, hz + s * 0.08 + 0.008], fy + h + 0.14, fy + h + 0.16, CABLE_RED);
      }
    });
  } else if (kind === 'stool') {
    // A steel shop stool at the bench, a worn seat
    drum(b, mx, mz, 0.15, 0.15, fy + h - 0.035, fy + h, COUCH, 10);
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rod(b, V(mx + dx * 0.07, fy + h - 0.035, mz + dz * 0.07), V(mx + dx * 0.12, fy + 0.01, mz + dz * 0.12), 0.008, paint(CAGE_STEEL));
  } else if (kind === 'fridge') {
    // An old fridge in the corner, scuffed cream, a long chrome handle, a cardboard box on top
    icube(b, rect, y, fy + h, FRIDGE);
    icube(b, [x0 - 0.006, z0 + 0.05, x0, z1 - 0.05], fy + h * 0.68 - 0.004, fy + h * 0.68 + 0.004, FRIDGE_LINE);
    icube(b, [x0 - 0.025, z0 + 0.08, x0 - 0.006, z0 + 0.1], fy + h * 0.25, fy + h * 0.6, STEEL);
    b.detail(() => icube(b, [x0 + 0.06, z0 + 0.06, x1 - 0.08, z1 - 0.1], fy + h, fy + h + 0.16, CRATE));
  }
}

/**
 * What's on the trading desk's screens, drawn on the main thread (south3d.ts adds it): one mesh, the six screens' faces
 * sharing one baked texture of made-up candle charts in green and red with depth bars and a line, **no words, numbers,
 * tickers, coin names or logos** (the content guardrails), each screen showing its own part of it. The charts creep
 * along slowly (the texture's offset, not a redraw); under reduced motion they hold still. Shown only while the
 * camera is down in the basement, so it costs nothing anywhere else
 */
export function denCharts(scene: THREE.Scene, tick: ((f: Tick) => void) | undefined, low: boolean) {
  const tex = canvasTex(low ? 256 : 512, low ? 128 : 256, (c, w, h) => {
    const r = rng(144);
    c.fillStyle = '#0b0a12';
    c.fillRect(0, 0, w, h);
    // (a faint grid)
    c.strokeStyle = '#1d1b2a';
    c.lineWidth = 1;
    for (let x = 0; x < w; x += w / 16) c.strokeRect(x, 0, 0, h);
    for (let y = 0; y < h; y += h / 8) c.strokeRect(0, y, w, 0);
    // Each half of the texture (the screens' two rows) its own chart: candles on a random walk, depth bars under them,
    // a line over them
    for (const [y0, y1] of [[0, h / 2], [h / 2, h]]) {
      const n = 48;
      const cw = w / n;
      let p = 0.5;
      const pts: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        const o = p;
        p = Math.max(0.15, Math.min(0.85, p + (r() - 0.48) * 0.12));
        const hi = Math.max(o, p) + r() * 0.05;
        const lo = Math.min(o, p) - r() * 0.05;
        const Y = (v: number) => y0 + (y1 - y0) * (0.08 + (1 - v) * 0.62);
        const up = p >= o;
        c.fillStyle = c.strokeStyle = up ? '#2fd47a' : '#e2445a';
        c.lineWidth = Math.max(1, cw * 0.12);
        c.beginPath();
        c.moveTo(i * cw + cw / 2, Y(hi));
        c.lineTo(i * cw + cw / 2, Y(lo));
        c.stroke();
        c.fillRect(i * cw + cw * 0.2, Math.min(Y(o), Y(p)), cw * 0.6, Math.max(2, Math.abs(Y(o) - Y(p))));
        // (the depth bars along the bottom, dim)
        c.globalAlpha = 0.45;
        const bh = (y1 - y0) * (0.05 + r() * 0.16);
        c.fillRect(i * cw + cw * 0.2, y1 - bh - 2, cw * 0.6, bh);
        c.globalAlpha = 1;
        pts.push([i * cw + cw / 2, Y((o + p) / 2)]);
      }
      c.strokeStyle = PAL.magenta;
      c.lineWidth = Math.max(1.5, w / 256);
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  const parts = denScreens().map((sc) => {
    const g = new THREE.PlaneGeometry(sc.w, sc.h).rotateY(Math.PI + sc.ry);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (sc.col + uv.getX(i)) / 3, (sc.row + uv.getY(i)) / 2);
    // (a hair in front of its frame's face, toward his chair)
    return g.translate(sc.x - Math.sin(sc.ry) * 0.004, sc.y, sc.z - Math.cos(sc.ry) * 0.004);
  });
  // (one instance, shown only while the camera's down in the den: set as it's drawn, so it holds under reduced motion,
  // when the city's ticks run on its first frame only; out of the den it draws nothing and counts no draw call)
  const mesh = new THREE.InstancedMesh(mergeGeometries(parts, false)!, new THREE.MeshBasicMaterial({ map: tex, color: '#eeeeee' }), 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.name = 'home-den-charts';
  const [hx0, hz0, hx1, hz1] = HOME.house;
  const m = new THREE.Vector3();
  mesh.onBeforeRender = (_r, _s, cam) => {
    m.setFromMatrixPosition(cam.matrixWorld);
    mesh.count = m.y < S && m.x > hx0 && m.x < hx1 && m.z > hz0 && m.z < hz1 ? 1 : 0;
  };
  scene.add(mesh);
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  tick?.(({ dt }) => {
    const e = CROWD_VIEW.eye;
    if (!still && e.y < S && e.x > hx0 && e.x < hx1 && e.z > hz0 && e.z < hz1) tex.offset.x = (tex.offset.x + dt * 0.004) % 1;
  });
}

/* ---------- The tellies (docs/den-plan.md Phase 4) ---------- */

/** The cartoon's frames: a 2 by 8 sheet, each frame 32:9 (the den's wide telly takes all of it, the others its middle) */
const TV_COLS = 2;
const TV_ROWS = 8;
const TV_FPS = 6;
/** One frame of the cartoon, `t` 0 to 1 round its loop: a round little character hopping on the spot as hills slide by under a sunset, made up (no words, no logos, no numbers) */
function tvFrame(c: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const TAU = Math.PI * 2;
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2a1650');
  sky.addColorStop(0.55, '#b8456c');
  sky.addColorStop(1, '#ffb066');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  const lw = Math.max(1.5, h / 50);
  c.lineWidth = lw;
  c.strokeStyle = PAL.ink;
  // (the sun low behind the hills, a little right of the middle)
  c.fillStyle = PAL.warm;
  c.beginPath();
  c.arc(w * 0.6, h * 0.52, h * 0.2, 0, TAU);
  c.fill();
  c.stroke();
  // (clouds drifting, once across the frame a loop: drawn at x and a frame's width back, so the loop has no seam)
  c.fillStyle = '#f2d6e6';
  for (const [k, cy, r] of [[0.1, 0.2, 0.06], [0.45, 0.14, 0.05], [0.75, 0.26, 0.07]] as [number, number, number][]) {
    const cx = (((k + t) % 1) + 1) % 1;
    for (const dx of [0, -1]) {
      const x = (cx + dx) * w;
      c.beginPath();
      for (const [ox, oy, s] of [[0, 0, 1], [0.9, 0.25, 0.8], [-0.9, 0.25, 0.75]]) c.arc(x + ox * r * h * 1.6, cy * h + oy * r * h, r * h * s, 0, TAU);
      c.fill();
    }
  }
  // (two rows of hills sliding by, a whole number of humps a frame's width, the near row twice as fast)
  const hills = (base: number, amp: number, humps: number, speed: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(0, h);
    for (let i = 0; i <= 64; i++) {
      const u = i / 64;
      c.lineTo(u * w, h * (base - amp * (0.5 + 0.5 * Math.sin(TAU * (humps * u + speed * t)))));
    }
    c.lineTo(w, h);
    c.closePath();
    c.fill();
    c.stroke();
  };
  hills(0.66, 0.14, 3, 1, '#4a2f7a');
  hills(0.86, 0.1, 5, 2, '#1f7a5a');
  // (the character in the middle: four hops a loop, squashed as he lands, his shadow under him)
  const p = (t * 4) % 1;
  const lift = Math.sin(Math.PI * p);
  const land = Math.max(0, 1 - Math.min(p, 1 - p) * 8);
  const [cx, gy, r] = [w * 0.5, h * 0.84, h * 0.13];
  c.fillStyle = 'rgba(5,5,10,0.35)';
  c.beginPath();
  c.ellipse(cx, gy, r * (1.1 - lift * 0.4), r * 0.25, 0, 0, TAU);
  c.fill();
  const [sx, sy] = [1 + land * 0.22, 1 - land * 0.2];
  const cy = gy - r * sy - lift * h * 0.24;
  c.fillStyle = PAL.cyan;
  c.beginPath();
  c.ellipse(cx, cy, r * sx, r * sy, 0, 0, TAU);
  c.fill();
  c.stroke();
  for (const ex of [-0.38, 0.38]) {
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(cx + ex * r, cy - r * 0.15, r * 0.24, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.arc(cx + ex * r + r * 0.06, cy - r * 0.12 - lift * r * 0.08, r * 0.1, 0, TAU);
    c.fill();
  }
  c.beginPath();
  c.arc(cx, cy + r * 0.25, r * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
  c.stroke();
}
/** The tellies' screens: the lounge's on the media wall, the bedroom's facing the bed, the den's wide one on its front wall (x, y, z, w, h, the way each faces, `wide` taking the frame's whole width) */
function tvScreens() {
  const media = FURNITURE.find((f) => f.kind === 'media')!.rect;
  const bed = UPSTAIRS.find((u) => u.kind === 'tv')!.rect;
  const den = BASEMENT.find((u) => u.kind === 'tv')!.rect;
  const [uf, bf] = [S + UP_Y, S + BASE_Y];
  return [
    // (each a few millimetres in front of its dark glass)
    { x: media[2] + 0.037, y: S + 0.73, z: (media[1] + media[3]) / 2, w: 1.22, h: 0.69, ry: Math.PI / 2, wide: false },
    { x: bed[0] - 0.007, y: uf + 0.6, z: (bed[1] + bed[3]) / 2, w: 0.96, h: 0.54, ry: -Math.PI / 2, wide: false },
    { x: (den[0] + den[2]) / 2, y: bf + 0.615, z: den[3] + 0.005, w: 1.94, h: 0.52, ry: 0, wide: true },
  ];
}
/**
 * The tellies, always on (the owner's call, 2026-12-01): the cartoon on all three, from one baked sheet of its frames,
 * stepped through by the texture's offset (nothing painted as it plays); one mesh, shown only while the camera's inside
 * the house; under reduced motion, its first frame held
 */
export function homeTellies(scene: THREE.Scene, tick: ((f: Tick) => void) | undefined, low: boolean) {
  const [fw, fh] = low ? [192, 54] : [384, 108];
  const tex = canvasTex(fw * TV_COLS, fh * TV_ROWS, (c) => {
    for (let k = 0; k < TV_COLS * TV_ROWS; k++) {
      c.save();
      c.translate((k % TV_COLS) * fw, Math.floor(k / TV_COLS) * fh);
      c.beginPath();
      c.rect(0, 0, fw, fh);
      c.clip();
      tvFrame(c, fw, fh, k / (TV_COLS * TV_ROWS));
      c.restore();
    }
  });
  const parts = tvScreens().map((sc) => {
    const g = new THREE.PlaneGeometry(sc.w, sc.h).rotateY(sc.ry);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    // (the first frame's cell, the top left: the 16:9 screens its middle half)
    const [u0, u1] = sc.wide ? [0.01, 0.99] : [0.25, 0.75];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (u0 + uv.getX(i) * (u1 - u0)) / TV_COLS, 1 - (1 - uv.getY(i)) / TV_ROWS - (uv.getY(i) > 0.5 ? 0.002 : -0.002));
    return g.translate(sc.x, sc.y, sc.z);
  });
  const mesh = new THREE.InstancedMesh(mergeGeometries(parts, false)!, new THREE.MeshBasicMaterial({ map: tex, color: '#d6d6d6' }), 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.name = 'home-tellies';
  const [hx0, hz0, hx1, hz1] = HOME.house;
  const m = new THREE.Vector3();
  mesh.onBeforeRender = (_r, _s, cam) => {
    m.setFromMatrixPosition(cam.matrixWorld);
    mesh.count = m.y > S + BASE_Y && m.y < S + UP_CEIL && m.x > hx0 && m.x < hx1 && m.z > hz0 && m.z < hz1 ? 1 : 0;
  };
  scene.add(mesh);
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) return;
  let clock = 0;
  tick?.(({ dt }) => {
    const e = CROWD_VIEW.eye;
    if (!(e.x > hx0 && e.x < hx1 && e.z > hz0 && e.z < hz1)) return;
    clock += dt;
    const k = Math.floor(clock * TV_FPS) % (TV_COLS * TV_ROWS);
    tex.offset.set((k % TV_COLS) / TV_COLS, -Math.floor(k / TV_COLS) / TV_ROWS);
  });
}

/* ---------- The den's posters, boards and glow (docs/den-plan.md Phase 1) ---------- */

/**
 * The posters' atlas (`denPosters()`): eight posters in its top two rows (a quarter of its width by three eighths of
 * its height each), then two project boards and the pegboard along its bottom quarter. Each cell x0, y0, x1, y1 in the
 * atlas's own share (0 to 1, from its top left)
 */
const POSTER_CELLS: Record<string, [number, number, number, number]> = {
  ...Object.fromEntries(Array.from({ length: 8 }, (_, k) => [`p${k}`, [(k % 4) / 4, Math.floor(k / 4) * 0.375, (k % 4 + 1) / 4, (Math.floor(k / 4) + 1) * 0.375]])),
  board0: [0, 0.75, 0.3125, 1],
  board1: [0.3125, 0.75, 0.625, 1],
  peg: [0.625, 0.75, 1, 1],
};

/**
 * Where each poster and board hangs: the wall (`n` the front, `s` the back, `w`, `e`, `well` the den's steps' wall
 * facing west into the room), its middle along the wall from the room's corner (x for `n` and `s`, z for the rest), its
 * middle's height over the floor, its size, its cell, mirrored or not
 */
const DEN_WALL_ART: { wall: 'n' | 's' | 'w' | 'e' | 'well'; a: number; y: number; w: number; h: number; cell: string; flip?: boolean }[] = [
  // The front wall: either side of the telly and the vault
  { wall: 'n', a: 0.65, y: 0.66, w: 0.42, h: 0.63, cell: 'p0' },
  { wall: 'n', a: 4.45, y: 0.66, w: 1.15, h: 0.62, cell: 'board0' },
  { wall: 'n', a: 6.95, y: 0.68, w: 0.42, h: 0.63, cell: 'p4' },
  { wall: 'n', a: 7.6, y: 0.62, w: 0.38, h: 0.57, cell: 'p6', flip: true },
  // The west wall: past the sofa's end, a board, one by the arcade
  { wall: 'w', a: 0.55, y: 0.68, w: 0.42, h: 0.63, cell: 'p1' },
  { wall: 'w', a: 1.2, y: 0.62, w: 0.4, h: 0.6, cell: 'p5', flip: true },
  { wall: 'w', a: 2.55, y: 0.66, w: 1.15, h: 0.62, cell: 'board1' },
  { wall: 'w', a: 4.7, y: 0.66, w: 0.42, h: 0.63, cell: 'p2' },
  // The back wall: past the desk's east end, to the fridge
  { wall: 's', a: 5.95, y: 0.72, w: 0.42, h: 0.63, cell: 'p3' },
  { wall: 's', a: 6.6, y: 0.66, w: 0.42, h: 0.63, cell: 'p7' },
  { wall: 's', a: 7.3, y: 0.7, w: 0.42, h: 0.63, cell: 'p0', flip: true },
  { wall: 's', a: 8.0, y: 0.64, w: 0.4, h: 0.6, cell: 'p2', flip: true },
  { wall: 's', a: 8.75, y: 0.7, w: 0.42, h: 0.63, cell: 'p5' },
  // The east wall: between the den's steps and the bench; the pegboard over the bench
  { wall: 'e', a: 2.85, y: 0.66, w: 0.42, h: 0.63, cell: 'p7', flip: true },
  { wall: 'e', a: 3.45, y: 0.62, w: 0.38, h: 0.57, cell: 'p1', flip: true },
  { wall: 'e', a: 4.55, y: 0.8, w: 1.05, h: 0.6, cell: 'peg' },
  { wall: 'e', a: 5.65, y: 0.8, w: 1.05, h: 0.6, cell: 'peg', flip: true },
  // The den's steps' wall, facing into the room
  { wall: 'well', a: 0.75, y: 0.66, w: 0.42, h: 0.63, cell: 'p6' },
  { wall: 'well', a: 1.55, y: 0.7, w: 0.42, h: 0.63, cell: 'p3', flip: true },
];

/** Draw one poster's art into the atlas: `k` which, in the box x, y, w, h (the canvas's pixels) */
function posterArt(c: CanvasRenderingContext2D, k: number, x: number, y: number, w: number, h: number) {
  const r = rng(300 + k);
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  const grad = (top: string, bottom: string) => {
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
  };
  const cx = x + w / 2;
  const u = w / 100;
  /** An anime-style face: hair `hair`, eyes `eye`, its middle at fx, fy, `s` its scale */
  const face = (fx: number, fy: number, s: number, hair: string, eye: string, skin = '#f2d2bd') => {
    // (the hair behind, the face, the fringe in spikes, the big eyes with their highlights, a small mouth)
    c.fillStyle = hair;
    c.beginPath();
    c.ellipse(fx, fy - 4 * s, 34 * s, 38 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.fillRect(fx - 34 * s, fy - 4 * s, 68 * s, 52 * s);
    c.fillStyle = skin;
    c.beginPath();
    c.moveTo(fx - 24 * s, fy - 10 * s);
    c.lineTo(fx + 24 * s, fy - 10 * s);
    c.lineTo(fx + 22 * s, fy + 14 * s);
    c.lineTo(fx, fy + 32 * s);
    c.lineTo(fx - 22 * s, fy + 14 * s);
    c.closePath();
    c.fill();
    c.fillStyle = hair;
    c.beginPath();
    c.moveTo(fx - 30 * s, fy - 6 * s);
    for (let i = 0; i <= 6; i++) c.lineTo(fx - 30 * s + i * 10 * s, fy + (i % 2 ? 4 : -14) * s);
    c.lineTo(fx + 30 * s, fy - 30 * s);
    c.lineTo(fx - 30 * s, fy - 30 * s);
    c.closePath();
    c.fill();
    for (const side of [-1, 1]) {
      const ex = fx + side * 11 * s;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(ex, fy + 4 * s, 7 * s, 9 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = eye;
      c.beginPath();
      c.ellipse(ex, fy + 5.5 * s, 5 * s, 7 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#16141c';
      c.beginPath();
      c.ellipse(ex, fy + 6 * s, 2.4 * s, 3.6 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(ex - 2 * s, fy + 2.5 * s, 1.8 * s, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = '#8a3a3a';
    c.lineWidth = 1.5 * s;
    c.beginPath();
    c.moveTo(fx - 3 * s, fy + 21 * s);
    c.lineTo(fx + 3 * s, fy + 21 * s);
    c.stroke();
  };
  const stars = (n: number, col: string) => {
    c.fillStyle = col;
    for (let i = 0; i < n; i++) c.fillRect(x + r() * w, y + r() * h * 0.6, 1.5 * u, 1.5 * u);
  };
  if (k === 0) {
    // A girl with pink hair and green eyes on a sunset, the sun behind her
    grad('#3a1a4a', '#f07a4a');
    c.fillStyle = '#ffd36a';
    c.beginPath();
    c.arc(cx, y + h * 0.42, 34 * u, 0, Math.PI * 2);
    c.fill();
    face(cx, y + h * 0.45, u, '#ff6fb0', '#3fbf7f');
    c.fillStyle = '#2a2240';
    c.fillRect(x, y + h * 0.78, w, h * 0.22);
  } else if (k === 1) {
    // A giant robot's silhouette over a night city, a big moon
    grad('#0c1030', '#30206a');
    stars(30, '#cfd6ff');
    c.fillStyle = '#e8e4ff';
    c.beginPath();
    c.arc(x + w * 0.7, y + h * 0.22, 18 * u, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#090814';
    const bx = cx;
    const by = y + h * 0.3;
    c.fillRect(bx - 12 * u, by, 24 * u, 30 * u);
    c.fillRect(bx - 8 * u, by - 12 * u, 16 * u, 12 * u);
    c.fillRect(bx - 26 * u, by + 2 * u, 12 * u, 34 * u);
    c.fillRect(bx + 14 * u, by + 2 * u, 12 * u, 34 * u);
    c.fillRect(bx - 12 * u, by + 30 * u, 10 * u, 40 * u);
    c.fillRect(bx + 2 * u, by + 30 * u, 10 * u, 40 * u);
    c.fillStyle = '#ff3a5a';
    c.fillRect(bx - 5 * u, by - 8 * u, 10 * u, 2.5 * u);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = '#141228';
      const bw = (8 + r() * 10) * u;
      const bh = (16 + r() * 40) * u;
      c.fillRect(x + i * w / 8 - bw / 2, y + h - bh, bw, bh);
      c.fillStyle = '#ffd36a';
      for (let j = 0; j < 4; j++) if (r() > 0.4) c.fillRect(x + i * w / 8 - bw / 4 + r() * bw / 2, y + h - bh + r() * bh, 1.6 * u, 1.6 * u);
    }
  } else if (k === 2) {
    // A hooded hacker in headphones, a glowing visor, glyphs falling behind (bars, not letters)
    c.fillStyle = '#05080a';
    c.fillRect(x, y, w, h);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = r() > 0.5 ? '#1f7a3f' : '#2fdc6e';
      const gx = x + r() * w;
      for (let j = 0, gy = y + r() * h * 0.5; j < 8; j++, gy += 5 * u) c.fillRect(gx, gy, 2.4 * u, 3 * u);
    }
    c.fillStyle = '#1c1f26';
    c.beginPath();
    c.moveTo(cx - 40 * u, y + h);
    c.lineTo(cx - 30 * u, y + h * 0.45);
    c.quadraticCurveTo(cx, y + h * 0.16, cx + 30 * u, y + h * 0.45);
    c.lineTo(cx + 40 * u, y + h);
    c.closePath();
    c.fill();
    c.fillStyle = '#0b0c10';
    c.beginPath();
    c.ellipse(cx, y + h * 0.5, 20 * u, 24 * u, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5dff8a';
    c.fillRect(cx - 17 * u, y + h * 0.47, 34 * u, 5 * u);
    c.fillStyle = '#2a2d36';
    for (const s of [-1, 1]) c.fillRect(cx + s * 22 * u - 5 * u, y + h * 0.44, 10 * u, 16 * u);
  } else if (k === 3) {
    // A made-up coin: a hexagon of gold, three stacked chevrons on it (no letters), rays round it
    grad('#141020', '#2a1a10');
    c.save();
    c.translate(cx, y + h * 0.45);
    for (let i = 0; i < 16; i++) {
      c.rotate(Math.PI / 8);
      c.fillStyle = i % 2 ? '#3a2a14' : '#4a3414';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-8 * u, -70 * u);
      c.lineTo(8 * u, -70 * u);
      c.closePath();
      c.fill();
    }
    c.fillStyle = '#e6b43c';
    c.beginPath();
    for (let i = 0; i < 6; i++) c.lineTo(Math.cos((i * Math.PI) / 3) * 32 * u, Math.sin((i * Math.PI) / 3) * 32 * u);
    c.closePath();
    c.fill();
    c.strokeStyle = '#8a5a14';
    c.lineWidth = 4 * u;
    c.stroke();
    c.strokeStyle = '#7a4a10';
    c.lineWidth = 5 * u;
    for (let i = -1; i <= 1; i++) {
      c.beginPath();
      c.moveTo(-14 * u, i * 11 * u + 5 * u);
      c.lineTo(0, i * 11 * u - 5 * u);
      c.lineTo(14 * u, i * 11 * u + 5 * u);
      c.stroke();
    }
    c.restore();
  } else if (k === 4) {
    // A rocket off to the moon, stars, its trail
    grad('#060816', '#1a2050');
    stars(40, '#ffffff');
    c.fillStyle = '#f0ece0';
    c.beginPath();
    c.arc(x + w * 0.78, y + h * 0.14, 14 * u, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c8c2b0';
    c.beginPath();
    c.arc(x + w * 0.74, y + h * 0.12, 3 * u, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.translate(cx - 6 * u, y + h * 0.55);
    c.rotate(0.5);
    c.fillStyle = '#ffb340';
    c.beginPath();
    c.moveTo(-7 * u, 22 * u);
    c.lineTo(0, 58 * u);
    c.lineTo(7 * u, 22 * u);
    c.fill();
    c.fillStyle = '#e8e8ee';
    c.beginPath();
    c.moveTo(0, -30 * u);
    c.quadraticCurveTo(12 * u, -10 * u, 10 * u, 22 * u);
    c.lineTo(-10 * u, 22 * u);
    c.quadraticCurveTo(-12 * u, -10 * u, 0, -30 * u);
    c.fill();
    c.fillStyle = '#c9302b';
    c.fillRect(-16 * u, 10 * u, 6 * u, 14 * u);
    c.fillRect(10 * u, 10 * u, 6 * u, 14 * u);
    c.fillStyle = '#3b6fd1';
    c.beginPath();
    c.arc(0, -6 * u, 5 * u, 0, Math.PI * 2);
    c.fill();
    c.restore();
  } else if (k === 5) {
    // A bull charging up over green candles
    grad('#0a1a10', '#123a22');
    for (let i = 0; i < 9; i++) {
      const cy0 = y + h * (0.85 - i * 0.07);
      c.fillStyle = i % 4 === 2 ? '#c9302b' : '#2fdc6e';
      c.fillRect(x + w * 0.08 + i * w * 0.1, cy0 - 18 * u, 6 * u, 18 * u);
      c.fillRect(x + w * 0.08 + i * w * 0.1 + 2.5 * u, cy0 - 24 * u, 1 * u, 30 * u);
    }
    c.fillStyle = '#0a0a0c';
    const by = y + h * 0.42;
    c.beginPath();
    c.ellipse(cx, by, 30 * u, 16 * u, -0.2, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(cx + 28 * u, by - 10 * u, 11 * u, 9 * u, -0.4, 0, Math.PI * 2);
    c.fill();
    c.fillRect(cx - 22 * u, by + 8 * u, 6 * u, 20 * u);
    c.fillRect(cx + 14 * u, by + 6 * u, 6 * u, 20 * u);
    c.strokeStyle = '#f0ece0';
    c.lineWidth = 3 * u;
    c.beginPath();
    c.moveTo(cx + 26 * u, by - 18 * u);
    c.quadraticCurveTo(cx + 30 * u, by - 30 * u, cx + 40 * u, by - 28 * u);
    c.stroke();
  } else if (k === 6) {
    // Diamond hands: a hand holding up a gem, sparkles round it
    grad('#101828', '#283a5a');
    c.fillStyle = '#9fe8ff';
    c.beginPath();
    const gy = y + h * 0.34;
    c.moveTo(cx - 22 * u, gy);
    c.lineTo(cx - 12 * u, gy - 12 * u);
    c.lineTo(cx + 12 * u, gy - 12 * u);
    c.lineTo(cx + 22 * u, gy);
    c.lineTo(cx, gy + 28 * u);
    c.closePath();
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1.5 * u;
    c.beginPath();
    c.moveTo(cx - 22 * u, gy);
    c.lineTo(cx + 22 * u, gy);
    c.moveTo(cx, gy + 28 * u);
    c.lineTo(cx - 8 * u, gy);
    c.lineTo(cx, gy - 12 * u);
    c.lineTo(cx + 8 * u, gy);
    c.closePath();
    c.stroke();
    c.fillStyle = '#e8b89a';
    c.beginPath();
    c.moveTo(cx - 24 * u, y + h);
    c.lineTo(cx - 20 * u, gy + 40 * u);
    for (let i = 0; i < 4; i++) {
      c.lineTo(cx - 18 * u + i * 10 * u, gy + 22 * u);
      c.lineTo(cx - 12 * u + i * 10 * u, gy + 34 * u);
    }
    c.lineTo(cx + 26 * u, gy + 44 * u);
    c.lineTo(cx + 22 * u, y + h);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffffff';
    for (const [sx, sy] of [[-30, -20], [28, -14], [-20, 30], [32, 22]]) {
      c.fillRect(cx + sx * u - 0.6 * u, gy + sy * u - 4 * u, 1.2 * u, 8 * u);
      c.fillRect(cx + sx * u - 4 * u, gy + sy * u - 0.6 * u, 8 * u, 1.2 * u);
    }
  } else {
    // A ronin under a red sun, his scarf in the wind
    grad('#f2e2c4', '#d8b890');
    c.fillStyle = '#c9302b';
    c.beginPath();
    c.arc(cx, y + h * 0.36, 30 * u, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#16141c';
    const fy = y + h * 0.5;
    c.beginPath();
    c.moveTo(cx - 30 * u, fy - 22 * u);
    c.lineTo(cx + 30 * u, fy - 22 * u);
    c.lineTo(cx, fy - 34 * u);
    c.closePath();
    c.fill();
    c.fillRect(cx - 8 * u, fy - 22 * u, 16 * u, 14 * u);
    c.beginPath();
    c.moveTo(cx - 20 * u, y + h);
    c.lineTo(cx - 14 * u, fy - 8 * u);
    c.lineTo(cx + 14 * u, fy - 8 * u);
    c.lineTo(cx + 20 * u, y + h);
    c.closePath();
    c.fill();
    c.strokeStyle = '#16141c';
    c.lineWidth = 2.5 * u;
    c.beginPath();
    c.moveTo(cx + 12 * u, fy);
    c.lineTo(cx + 40 * u, fy - 40 * u);
    c.stroke();
    c.fillStyle = '#c9302b';
    c.beginPath();
    c.moveTo(cx - 6 * u, fy - 8 * u);
    c.quadraticCurveTo(cx - 30 * u, fy - 14 * u, cx - 46 * u, fy - 2 * u);
    c.lineTo(cx - 42 * u, fy + 4 * u);
    c.quadraticCurveTo(cx - 26 * u, fy - 6 * u, cx - 4 * u, fy - 2 * u);
    c.fill();
  }
  // (a white border, the paper's edge, tape at the corners)
  c.restore();
  c.strokeStyle = '#ece6da';
  c.lineWidth = 3 * u;
  c.strokeRect(x + 1.5 * u, y + 1.5 * u, w - 3 * u, h - 3 * u);
  c.fillStyle = 'rgba(230,224,200,0.85)';
  for (const [tx, ty] of [[x, y], [x + w - 12 * u, y], [x, y + h - 5 * u], [x + w - 12 * u, y + h - 5 * u]]) c.fillRect(tx, ty, 12 * u, 5 * u);
}

/** A project board: cork in a wood frame, notes and cards (scribbles, no words), photos, red string between pins */
function boardArt(c: CanvasRenderingContext2D, k: number, x: number, y: number, w: number, h: number) {
  const r = rng(500 + k);
  const u = h / 100;
  c.fillStyle = '#5a3a22';
  c.fillRect(x, y, w, h);
  c.fillStyle = '#b98a58';
  c.fillRect(x + 4 * u, y + 4 * u, w - 8 * u, h - 8 * u);
  c.fillStyle = 'rgba(120,80,40,0.35)';
  for (let i = 0; i < 300; i++) c.fillRect(x + 4 * u + r() * (w - 8 * u), y + 4 * u + r() * (h - 8 * u), 1.5, 1.5);
  const pins: [number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const px = x + 10 * u + r() * (w - 40 * u);
    const py = y + 10 * u + r() * (h - 40 * u);
    const kind = i % 3;
    const cw = (kind === 0 ? 24 : kind === 1 ? 20 : 18) * u;
    const ch = (kind === 0 ? 16 : kind === 1 ? 20 : 22) * u;
    c.save();
    c.translate(px + cw / 2, py + ch / 2);
    c.rotate((r() - 0.5) * 0.2);
    c.fillStyle = kind === 0 ? '#f4efe2' : kind === 1 ? ['#ffe066', '#ff9ec7', '#9fe8a0', '#8fd3ff'][i % 4] : '#22262e';
    c.fillRect(-cw / 2, -ch / 2, cw, ch);
    if (kind === 2) {
      // (a photo: a small scene in it)
      c.fillStyle = ['#3b6fd1', '#c07a3a', '#2fae6e'][i % 3];
      c.fillRect(-cw / 2 + 2 * u, -ch / 2 + 2 * u, cw - 4 * u, ch - 8 * u);
    } else {
      // (scribbles: wavy lines, no letters)
      c.strokeStyle = 'rgba(40,40,60,0.7)';
      c.lineWidth = 1;
      for (let l = 0; l < 4; l++) {
        const ly = -ch / 2 + (4 + l * 4) * u;
        c.beginPath();
        c.moveTo(-cw / 2 + 2 * u, ly);
        for (let sx = 0; sx < cw - 6 * u; sx += 3 * u) c.lineTo(-cw / 2 + 2 * u + sx, ly + (r() - 0.5) * 1.5 * u);
        c.stroke();
      }
    }
    c.restore();
    pins.push([px + cw / 2, py + 2 * u]);
  }
  // (a chart printed out and pinned up: a line going up, no numbers)
  const [gx, gy, gw, gh] = [x + w * 0.62, y + h * 0.5, w * 0.3, h * 0.36];
  c.fillStyle = '#f4efe2';
  c.fillRect(gx, gy, gw, gh);
  c.strokeStyle = '#2fae6e';
  c.lineWidth = 2;
  c.beginPath();
  for (let i = 0; i <= 10; i++) c.lineTo(gx + 4 + (i * (gw - 8)) / 10, gy + gh - 6 - ((i + r() * 3) * (gh - 12)) / 13);
  c.stroke();
  pins.push([gx + gw / 2, gy + 3]);
  c.strokeStyle = '#d0202a';
  c.lineWidth = 1.5;
  c.beginPath();
  for (let i = 0; i < pins.length - 1; i += 1) {
    const [a, b2] = [pins[i], pins[(i * 3 + 2) % pins.length]];
    c.moveTo(a[0], a[1]);
    c.lineTo(b2[0], b2[1]);
  }
  c.stroke();
  for (const [px, py] of pins) {
    c.fillStyle = '#d0202a';
    c.beginPath();
    c.arc(px, py, 2.2 * u, 0, Math.PI * 2);
    c.fill();
  }
}

/** The pegboard over the bench: brown board, its holes, the tools hung on it as shapes (pliers, a driver, cutters, spools, a meter) */
function pegArt(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const u = h / 100;
  c.fillStyle = '#7a5a3a';
  c.fillRect(x, y, w, h);
  c.fillStyle = '#4a3420';
  for (let px = x + 5 * u; px < x + w; px += 7 * u) for (let py = y + 5 * u; py < y + h; py += 7 * u) c.fillRect(px - 0.9 * u, py - 0.9 * u, 1.8 * u, 1.8 * u);
  const dark = '#1d1c22';
  // (pliers)
  c.fillStyle = '#c9302b';
  c.fillRect(x + 12 * u, y + 40 * u, 4 * u, 34 * u);
  c.fillRect(x + 19 * u, y + 40 * u, 4 * u, 34 * u);
  c.fillStyle = '#8a8d96';
  c.fillRect(x + 13 * u, y + 20 * u, 9 * u, 20 * u);
  // (a screwdriver, two)
  for (const [sx, col] of [[x + 36 * u, '#e6c13c'], [x + 46 * u, '#3b6fd1']] as [number, string][]) {
    c.fillStyle = col;
    c.fillRect(sx, y + 16 * u, 6 * u, 22 * u);
    c.fillStyle = '#8a8d96';
    c.fillRect(sx + 2 * u, y + 38 * u, 2 * u, 30 * u);
  }
  // (cutters)
  c.fillStyle = dark;
  c.beginPath();
  c.moveTo(x + 64 * u, y + 20 * u);
  c.lineTo(x + 74 * u, y + 20 * u);
  c.lineTo(x + 78 * u, y + 72 * u);
  c.lineTo(x + 72 * u, y + 72 * u);
  c.lineTo(x + 69 * u, y + 40 * u);
  c.lineTo(x + 66 * u, y + 72 * u);
  c.lineTo(x + 60 * u, y + 72 * u);
  c.closePath();
  c.fill();
  // (spools of wire on a peg rail)
  c.fillStyle = '#8a8d96';
  c.fillRect(x + 90 * u, y + 22 * u, 52 * u, 2 * u);
  for (const [i, col] of [[0, '#c9302b'], [1, '#2fae6e'], [2, '#e6c13c'], [3, '#3b6fd1']] as [number, string][]) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x + 97 * u + i * 13 * u, y + 30 * u, 6 * u, 0, Math.PI * 2);
    c.fill();
  }
  // (a meter: a yellow body, a blank grey window, two leads)
  c.fillStyle = '#e6c13c';
  c.fillRect(x + 100 * u, y + 46 * u, 22 * u, 34 * u);
  c.fillStyle = '#6a7066';
  c.fillRect(x + 103 * u, y + 50 * u, 16 * u, 10 * u);
  c.fillStyle = dark;
  c.beginPath();
  c.arc(x + 111 * u, y + 70 * u, 5 * u, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#c9302b';
  c.lineWidth = 1.5 * u;
  c.beginPath();
  c.moveTo(x + 106 * u, y + 80 * u);
  c.quadraticCurveTo(x + 104 * u, y + 94 * u, x + 128 * u, y + 90 * u);
  c.stroke();
  // (a hex key set, a tape)
  c.fillStyle = dark;
  for (let i = 0; i < 5; i++) c.fillRect(x + 132 * u + i * 3 * u, y + 46 * u, 1.6 * u, (14 + i * 3) * u);
  c.fillStyle = '#e6c13c';
  c.beginPath();
  c.arc(x + 140 * u, y + 82 * u, 7 * u, 0, Math.PI * 2);
  c.fill();
}

/**
 * The den's posters, project boards and the pegboard (docs/den-plan.md Phase 1): one baked atlas of made-up art
 * (**no words, numbers, tickers, coin names, logos, real characters or real coins**: the content guardrails) on one
 * mesh; and the glow of its lights on the floor and walls (the bulbs' warm pools, the screens' and the racks' cast) on
 * another, soft, added over what's under it, under the bloom's threshold. Both shown only while the camera's down in
 * the den (as `denCharts()`), so they count no draw calls anywhere else; both still, under reduced motion and not
 */
export function denPosters(scene: THREE.Scene, low: boolean) {
  const tex = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#1c1b21';
    c.fillRect(0, 0, w, h);
    for (let k = 0; k < 8; k++) {
      const [a0, b0, a1, b1] = POSTER_CELLS[`p${k}`];
      posterArt(c, k, a0 * w, b0 * h, (a1 - a0) * w, (b1 - b0) * h);
    }
    for (let k = 0; k < 2; k++) {
      const [a0, b0, a1, b1] = POSTER_CELLS[`board${k}`];
      boardArt(c, k, a0 * w, b0 * h, (a1 - a0) * w, (b1 - b0) * h);
    }
    const [a0, b0, a1, b1] = POSTER_CELLS.peg;
    pegArt(c, a0 * w, b0 * h, (a1 - a0) * w, (b1 - b0) * h);
  });
  const [rx0, rz0, rx1, rz1] = ROOM;
  const fy = S + BASE_Y;
  const OFF = 0.014;
  const parts = DEN_WALL_ART.map(({ wall, a, y, w, h, cell, flip }) => {
    const g = new THREE.PlaneGeometry(w, h);
    const [u0, v0, u1, v1] = POSTER_CELLS[cell];
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      const su = flip ? 1 - uv.getX(i) : uv.getX(i);
      uv.setXY(i, u0 + su * (u1 - u0), 1 - (v0 + (1 - uv.getY(i)) * (v1 - v0)));
    }
    if (wall === 'n') return g.translate(rx0 + a, fy + y, rz0 + OFF);
    if (wall === 's') return g.rotateY(Math.PI).translate(rx0 + a, fy + y, rz1 - OFF);
    if (wall === 'w') return g.rotateY(Math.PI / 2).translate(rx0 + OFF, fy + y, rz0 + a);
    if (wall === 'e') return g.rotateY(-Math.PI / 2).translate(rx1 - OFF, fy + y, rz0 + a);
    return g.rotateY(-Math.PI / 2).translate(STAIR.well[0] - 0.006 - OFF, fy + y, rz0 + a);
  });
  // (dimmed: they hang in the den's low light)
  const posters = new THREE.InstancedMesh(mergeGeometries(parts, false)!, new THREE.MeshBasicMaterial({ map: tex, color: '#a8a4a0' }), 1);
  posters.name = 'home-den-posters';
  // The glow: a soft round falloff, tinted per pool by its vertices' colour, added over what's under it
  const fall = canvasTex(64, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const pool = (w: number, d: number, at: THREE.Vector3, rot: (g: THREE.BufferGeometry) => THREE.BufferGeometry, col: string) => {
    const g = rot(new THREE.PlaneGeometry(w, d)).translate(at.x, at.y, at.z);
    const c3 = new THREE.Color(col);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.getAttribute('position').count }, () => [c3.r, c3.g, c3.b]).flat(), 3));
    // (the bulbs', the bench's and the desk lamp's on the den's switch, docs/den-plan.md Phase 4; the screens' and the racks' always)
    return lampFlag(g, col === POOL_WARM);
  };
  const floor = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
  const pools: THREE.BufferGeometry[] = [];
  for (const bl of denBulbs()) {
    pools.push(pool(2.0, 2.0, V(bl.x, fy + 0.02, bl.z), floor, POOL_WARM));
    pools.push(pool(1.0, 1.0, V(bl.x, S + BASE_CEIL - 0.008, bl.z), (g) => g.rotateX(Math.PI / 2), POOL_WARM));
  }
  const desk = BASEMENT.find((u) => u.kind === 'desk')!.rect;
  // (the screens' cast on the wall behind them and the floor in front of the desk, cool)
  pools.push(pool(3.6, 1.3, V((desk[0] + desk[2]) / 2, fy + 0.75, rz1 - 0.01), (g) => g.rotateY(Math.PI), POOL_SCREEN));
  pools.push(pool(3.2, 1.6, V((desk[0] + desk[2]) / 2, fy + 0.02, desk[1] - 0.5), floor, POOL_SCREEN));
  // (the racks' green in the cage, the magnifier's on the bench, the desk lamp's on the desk)
  const [cx0, cz0] = [rx0, BASEMENT.find((u) => u.kind === 'rack')!.rect[1]];
  pools.push(pool(1.6, 1.6, V(cx0 + 0.9, fy + 0.02, (cz0 + rz1) / 2), floor, POOL_RACK));
  const bench = BASEMENT.find((u) => u.kind === 'bench')!.rect;
  // (the magnifier's stays lit with its ring: the bench's own lamp, not the den's lights)
  pools.push(lampFlag(pool(1.2, 1.2, V(bench[0] - 0.1, fy + 0.02, bench[3] - 0.65), floor, POOL_WARM), false));
  pools.push(pool(0.9, 0.9, V(desk[0] + 0.38, fy + 0.385, desk[3] - 0.45), floor, POOL_WARM));
  const glowMesh = new THREE.InstancedMesh(
    mergeGeometries(pools, false)!,
    byFloor(new THREE.MeshBasicMaterial({ map: fall, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 'den-pool', 'c * homeOn', true),
    1,
  );
  glowMesh.name = 'home-den-glow';
  glowMesh.renderOrder = 2;
  const [hx0, hz0, hx1, hz1] = HOME.house;
  const m = new THREE.Vector3();
  for (const mesh of [posters, glowMesh]) {
    mesh.setMatrixAt(0, new THREE.Matrix4());
    mesh.frustumCulled = false;
    mesh.onBeforeRender = (_r, _s, cam) => {
      m.setFromMatrixPosition(cam.matrixWorld);
      mesh.count = m.y < S && m.x > hx0 && m.x < hx1 && m.z > hz0 && m.z < hz1 ? 1 : 0;
    };
    // (the glow in the FX layer: never inked, or the outline drew each pool's square edge)
    scene.add(mesh === glowMesh ? fx(mesh) : mesh);
  }
}

/**
 * The ground floor's light (docs/house-detail-plan.md Phase 2, the owner's pick: lighting and mood): the warm pools of
 * its lamps on what's under them (the pendants on the island and the dining table, the arc lamp's and the side table
 * lamp's on the floor, the ceiling lights', the wall lights' and the pictures' on the walls, the shelves' strips in
 * the niches and on the trophy wall, the fire's on the floor before it, the candles'), soft, added over the room, faint
 * by day and full at night, under the bloom's threshold; since docs/den-plan.md Phase 3 upstairs' lamps too, the
 * treads' lights on the stair and the coves' wash round both floors' ceilings. One mesh shown only while the camera's
 * inside on the ground floor or upstairs (as the den's glow), so it counts no draw call anywhere else
 */
export function homeGlow(scene: THREE.Scene, low: boolean) {
  const fall = canvasTex(64, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const pools: THREE.BufferGeometry[] = [];
  const pool = (w: number, d: number, at: THREE.Vector3, rot: (g: THREE.BufferGeometry) => THREE.BufferGeometry, col: string) => {
    const g = rot(new THREE.PlaneGeometry(w, d)).translate(at.x, at.y, at.z);
    const c3 = new THREE.Color(col);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.getAttribute('position').count }, () => [c3.r, c3.g, c3.b]).flat(), 3));
    // (all but the fire's a lamp's: the switches leave the fire burning, docs/den-plan.md Phase 4)
    pools.push(lampFlag(g, col !== POOL_FIRE));
  };
  const floor = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
  const ceil = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2);
  const toS = (g: THREE.BufferGeometry) => g.rotateY(Math.PI);
  const toE = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
  const at = (k: string) => FURNITURE.find((f) => f.kind === k)!;
  const [rx0, rz0, , rz1] = ROOM;
  const FL = OVER + 0.015;
  const top = S + CEIL - 0.008;
  // (the ceiling lights: their halo on the ceiling, their pool on the floor)
  for (const [lx, lz] of [[rx0 + 0.006 + 1.9, rz0 + 0.006 + 2.5], [HOME.door[0] + 1.2, (rz0 + rz1) / 2]]) {
    pool(0.9, 0.9, V(lx, top, lz), ceil, POOL_LOUNGE);
    pool(2.2, 2.2, V(lx, FL, lz), floor, POOL_LOUNGE);
  }
  // (the island's two pendants on its top, the extractor's lights on the hob)
  const isl = at('island');
  const [ix0, iz0, , iz1] = isl.rect;
  const imz = (iz0 + iz1) / 2;
  for (const px of [ix0 + 0.35, ix0 + 0.85]) pool(0.75, 0.75, V(px, S + isl.h + 0.008, imz), floor, POOL_LOUNGE);
  pool(0.8, 0.5, V(ix0 + (isl.rect[2] - ix0) * 0.68, S + isl.h + 0.014, imz + 0.05), floor, POOL_LOUNGE);
  // (the dining table's pendant on its top and the floor round it)
  const din = at('dining');
  const [dmx, dmz] = [(din.rect[0] + din.rect[2]) / 2, (din.rect[1] + din.rect[3]) / 2];
  pool(1.0, 1.0, V(dmx, S + din.h + 0.008, dmz), floor, POOL_LOUNGE);
  pool(2.0, 2.0, V(dmx, FL, dmz), floor, POOL_LOUNGE);
  // (the arc lamp's on the rug and the coffee table's corner, the side table lamp's on its top and the floor)
  const lamp = at('lamp').rect;
  const [lx, lz] = [(lamp[0] + lamp[2]) / 2 + 0.62, (lamp[1] + lamp[3]) / 2 + 1.0];
  pool(1.5, 1.5, V(lx, FL, lz), floor, POOL_LOUNGE);
  const tb = at('table');
  pool(0.7, 0.7, V(Math.min(lx, tb.rect[2] - 0.2), S + tb.h + 0.009, Math.max(lz, tb.rect[1] + 0.2)), floor, POOL_LOUNGE);
  const side = at('side');
  const [sx, sz] = [(side.rect[0] + side.rect[2]) / 2, (side.rect[1] + side.rect[3]) / 2];
  pool(0.45, 0.45, V(sx, S + side.h + 0.008, sz - 0.04), floor, POOL_LOUNGE);
  pool(1.3, 1.3, V(sx, FL, sz), floor, POOL_LOUNGE);
  // (the candles on the tray)
  pool(0.3, 0.3, V(tb.rect[0] + 0.3, S + tb.h + 0.026, tb.rect[1] + 0.42), floor, POOL_LOUNGE);
  // (the wall lights by the front door, up and down the wall)
  for (const x of [HOME.door[0] - 0.48, HOME.door[0] + 0.5]) pool(0.5, 1.0, V(x, S + 0.84, rz0 + 0.02), (g) => g, POOL_LOUNGE);
  // (the gallery's pictures, washed by their lights)
  for (const g of GALLERY) {
    const [nx, nz] = [g.nx, g.nz];
    pool(g.w * 1.2, (g.y1 - g.y0) * 1.15, V(g.x + nx * 0.03, S + (g.y0 + g.y1) / 2 + 0.03, g.z + nz * 0.03), nz < 0 ? toS : toE, POOL_LOUNGE);
  }
  // (the niches' shelf strips on their backs, the trophy wall's on its panel)
  const media = at('media').rect;
  const N = 0.5;
  for (const [a, c] of [[media[1], media[1] + N], [media[3] - N, media[3]]])
    for (const sy of [0.38, 0.66, 0.94]) pool(0.42, 0.26, V(media[0] + 0.06, S + sy - 0.12, (a + c) / 2), toE, POOL_LOUNGE);
  const tro = at('trophies').rect;
  for (const sy of TROPHY_SHELVES) pool(1.1, 0.24, V(tro[0] + 0.034, S + sy - 0.12, (tro[1] + tro[3]) / 2), toE, POOL_LOUNGE);
  // (the fire's on the floor before it)
  pool(0.9, 2.2, V(media[2] + 0.4, FL, (media[1] + media[3]) / 2), floor, POOL_FIRE);
  // (docs/den-plan.md Phase 2: each stair tread's light on the tread under it, the first flight's lowest on the floor
  // at its foot, the second's on the half landing)
  {
    const { a: fa, b: fb, steps: n } = STAIR;
    const [H, r, t] = [UP_Y / 2, UP_Y / 2 / n, (fa[3] - fa[1]) / (n - 1)];
    for (let k = 1; k < n; k++) {
      const za = fa[3] - (k - 1) * t;
      pool((fa[2] - fa[0]) * 0.85, 0.3, V((fa[0] + fa[2]) / 2, S + (k - 1) * r + (k === 1 ? FL - S : 0.006), za + 0.13), floor, POOL_LOUNGE);
      const zb = fb[1] + (k - 1) * t;
      pool((fb[2] - fb[0]) * 0.85, 0.3, V((fb[0] + fb[2]) / 2, S + H + (k - 1) * r + 0.006, zb - 0.13), floor, POOL_LOUNGE);
    }
  }
  // Upstairs (docs/den-plan.md Phase 3, light and mood through the house): the ceiling lights' halos and pools, the
  // bedroom's wall lights up the green wall and on the bedsides, the desk lamp's on the office's desk, the vanity's
  // mirror lit from behind, the pictures washed
  const uf = S + UP_Y;
  const uTop = S + UP_CEIL - 0.008;
  const [ux0, uz0, ux1, uz1] = [ROOM[0] + 0.006, ROOM[1] + 0.006, ROOM[2] - 0.006, ROOM[3] - 0.006];
  const up = (k: string) => UPSTAIRS.filter((u) => u.kind === k);
  for (const [lx, lz] of [[ux0 + 1.6, uz0 + 1.65], [DRESS_X + 2.1, uz0 + 1.75], [ux0 + 3.4, uz1 - 1.7], [ux1 - 1.3, uz0 + 3.8], [ux1 - 1.3, uz1 - 0.7]]) {
    pool(0.8, 0.8, V(lx, uTop, lz), ceil, POOL_LOUNGE);
    pool(1.9, 1.9, V(lx, uf + 0.021, lz), floor, POOL_LOUNGE);
  }
  for (const bs of up('bedside')) {
    const [bx0, bz0, bx1, bz1] = bs.rect;
    pool(0.5, 0.9, V(ux0 + 0.012, uf + 0.62, (bz0 + bz1) / 2), toE, POOL_LOUNGE);
    pool(0.42, 0.42, V((bx0 + bx1) / 2, uf + bs.h + 0.008, (bz0 + bz1) / 2), floor, POOL_LOUNGE);
  }
  const desk = up('desk')[0];
  pool(0.6, 0.45, V(desk.rect[2] - 0.35, uf + desk.h + 0.008, (desk.rect[1] + desk.rect[3]) / 2 - 0.05), floor, POOL_LOUNGE);
  const van = up('vanity')[0];
  pool(1.5, 0.75, V((van.rect[0] + van.rect[2]) / 2, uf + van.h + 0.41, uz1 - 0.04), toS, POOL_LOUNGE);
  const bed = up('bed')[0].rect;
  pool(1.2, 0.6, V(ux0 + 0.012, uf + 0.92, (bed[1] + bed[3]) / 2), toE, POOL_LOUNGE);
  // The coves round the ceilings (docs/den-plan.md Phase 3): a warm wash along the top of each outer wall, over the
  // cornice, the ground floor's and upstairs' (round the stair's well, along the rooms' runs as the cornice goes)
  // (on the wall's face just in front of the cornice, centred at the ceiling so the ceiling hides its top half: the
  // wash brightest at the cornice and fading down the wall, as a hidden strip over it would throw)
  const toW = (g: THREE.BufferGeometry) => g.rotateY(-Math.PI / 2);
  const cove = (wall: 'n' | 's' | 'e' | 'w', a0: number, a1: number, y: number) => {
    const n = Math.max(1, Math.round((a1 - a0) / 0.4));
    const off = 0.032;
    for (let k = 0; k < n; k++) {
      const a = a0 + ((k + 0.5) * (a1 - a0)) / n;
      const [cx, cz] = wall === 'n' ? [a, ROOM[1] + off] : wall === 's' ? [a, ROOM[3] - off] : wall === 'w' ? [ROOM[0] + off, a] : [ROOM[2] - off, a];
      pool(0.8, 0.7, V(cx, y, cz), wall === 'n' ? (g) => g : wall === 's' ? toS : wall === 'w' ? toE : toW, POOL_COVE);
    }
  };
  const [wx0, , , wz1] = STAIR.well;
  const gTop = top - 0.002;
  cove('n', rx0 + 0.1, wx0 - 0.1, gTop);
  cove('w', rz0 + 0.1, rz1 - 0.1, gTop);
  cove('s', rx0 + 0.1, ROOM[2] - 0.1, gTop);
  cove('e', wz1 + 0.1, rz1 - 0.1, gTop);
  cove('n', ux0 + 0.1, ux1 - 0.1, uTop - 0.002);
  cove('w', uz0 + 0.1, uz1 - 0.1, uTop - 0.002);
  cove('s', ux0 + 0.1, LAND_X - PART - 0.1, uTop - 0.002);
  cove('e', uz0 + 0.1, BATH_Z - 0.1, uTop - 0.002);
  // (on the phone tier the bigger ones only)
  const geo = mergeGeometries(low ? pools.filter((g) => (g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox!)).getSize(new THREE.Vector3()).length() > 1.2) : pools, false)!;
  const mesh = new THREE.InstancedMesh(geo, byFloor(lit(new THREE.MeshBasicMaterial({ map: fall, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 0.45, 1), 'pool', 'c * homeOn', true), 1);
  mesh.name = 'home-glow';
  mesh.renderOrder = 2;
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.frustumCulled = false;
  const [hx0, hz0, hx1, hz1] = HOME.house;
  const m = new THREE.Vector3();
  mesh.onBeforeRender = (_r, _s, cam) => {
    m.setFromMatrixPosition(cam.matrixWorld);
    mesh.count = m.y > S - 0.05 && m.y < S + UP_CEIL && m.x > hx0 && m.x < hx1 && m.z > hz0 && m.z < hz1 ? 1 : 0;
  };
  // (in the FX layer: never inked, or the outline drew each pool's square edge across the floor)
  scene.add(fx(mesh));
}

/* ---------- The trophy wall (docs/compound-plan.md Phase 2): what's on its shelves, from the save ---------- */

/** The shelves' tops over the slab, the top one first (hometrophies.ts `shelf` 0, 1, 2) */
/** The trophy wall's three shelves' heights over the floor, and its top's (where the plushies sit, Phase 6) */
const TROPHY_SHELVES = [0.99, 0.72, 0.45, 1.1];
const METALS: Record<1 | 2 | 3, string> = { 1: '#f2c94c', 2: '#c9ccd6', 3: '#c07a3a' };
const PLINTH = '#3a3640';
const GLOVE = '#c9302b';

/** One slot on the wall: what's won, or an empty stand where it will go */
function trophy(b: Batch, t: TrophySlot, low: boolean) {
  const [x0, z0, , z1] = FURNITURE.find((f) => f.kind === 'trophies')!.rect;
  const sy = S + TROPHY_SHELVES[t.shelf];
  // (from the south end: facing the wall from the room, west, that's the left, so the shelves read left to right)
  const z = z1 - 0.06 - t.along * (z1 - z0 - 0.12);
  const x = x0 + 0.12;
  if (!t.won) {
    icube(b, [x - 0.035, z - 0.035, x + 0.035, z + 0.035], sy, sy + 0.02, PLINTH);
    return;
  }
  const n = low ? 6 : 10;
  if (t.kind === 'cup') {
    const c = METALS[t.metal];
    icube(b, [x - 0.035, z - 0.035, x + 0.035, z + 0.035], sy, sy + 0.025, INK);
    drum(b, x, z, 0.012, 0.016, sy + 0.025, sy + 0.07, c, 6);
    drum(b, x, z, 0.05, 0.026, sy + 0.07, sy + 0.15, c, n);
    for (const s of [-1, 1]) icube(b, [x - 0.006, z + s * 0.05, x + 0.006, z + s * 0.066], sy + 0.09, sy + 0.135, c);
  } else if (t.kind === 'belt') {
    // (the strap stood up against the back panel, the gold plate on it)
    icube(b, [x0 + 0.03, z - 0.17, x0 + 0.045, z + 0.17], sy + 0.03, sy + 0.08, INK);
    icube(b, [x0 + 0.045, z - 0.065, x0 + 0.055, z + 0.065], sy + 0.015, sy + 0.095, METALS[1]);
    icube(b, [x0 + 0.055, z - 0.025, x0 + 0.06, z + 0.025], sy + 0.04, sy + 0.07, PAL.magenta);
  } else if (t.kind === 'glove') {
    const g = new THREE.SphereGeometry(0.05, n, low ? 4 : 6).scale(0.8, 1, 0.9);
    g.deleteAttribute('uv');
    b.add(g.translate(x, sy + 0.07, z), paint(GLOVE));
    drum(b, x, z, 0.03, 0.032, sy, sy + 0.035, PALE_TOP, n);
  } else if (t.kind === 'badge') {
    // Laser tag's badge (Phase 9) leaning on the back panel: a round plate in its metal, a neon target on it
    const c = METALS[t.metal];
    icube(b, [x0 + 0.03, z - 0.03, x0 + 0.07, z + 0.03], sy, sy + 0.018, INK);
    const disc = new THREE.CylinderGeometry(0.065, 0.065, 0.012, n).rotateZ(Math.PI / 2);
    disc.deleteAttribute('uv');
    b.add(disc.translate(x0 + 0.045, sy + 0.08, z), paint(c));
    const ring = new THREE.TorusGeometry(0.04, 0.008, 4, n).rotateY(Math.PI / 2);
    ring.deleteAttribute('uv');
    b.add(ring.translate(x0 + 0.056, sy + 0.08, z), paint(PAL.cyan));
    icube(b, [x0 + 0.0515, z - 0.012, x0 + 0.06, z + 0.012], sy + 0.068, sy + 0.092, PAL.magenta);
  } else if (t.kind === 'pin') {
    // Ten-Pin's trophy (Phase 10): a pin in its metal on a small ink block, the lanes' magenta band round its neck
    const c = METALS[t.metal];
    icube(b, [x0 + 0.06, z - 0.035, x0 + 0.13, z + 0.035], sy, sy + 0.02, INK);
    const prof = [[0, 0], [0.022, 0], [0.03, 0.03], [0.036, 0.055], [0.024, 0.095], [0.014, 0.115], [0.018, 0.14], [0.012, 0.158], [0, 0.162]].map(([r, y]) => new THREE.Vector2(r, y));
    const pin = new THREE.LatheGeometry(prof, n);
    pin.deleteAttribute('uv');
    b.add(pin.translate(x0 + 0.095, sy + 0.02, z), paint(c));
    const band = new THREE.TorusGeometry(0.0145, 0.004, 4, n).rotateX(Math.PI / 2);
    band.deleteAttribute('uv');
    b.add(band.translate(x0 + 0.095, sy + 0.02 + 0.112, z), paint(PAL.magenta));
  } else if (t.kind === 'plushie') {
    // A plushie from the Emporium's claw machine (arcade.ts `PLUSHIES`): a round body, its head, two ears, sat on the top
    const p = PLUSHIE_LOOKS[(t.metal - 1) % PLUSHIE_LOOKS.length];
    const blob = (r: number, sx: number, sy: number, y: number, dz: number, hex: string) => {
      const g = new THREE.SphereGeometry(r, n, low ? 4 : 6).scale(sx, sy, sx);
      g.deleteAttribute('uv');
      b.add(g.translate(x + 0.02, y, z + dz), paint(hex));
    };
    blob(0.045, 1, 0.85, sy + 0.04, 0, p.body);
    blob(0.032, 1, 1, sy + 0.1, 0, p.body);
    for (const s of [-1, 1]) blob(0.012, 0.9, 1.4, sy + 0.13, s * 0.022, p.trim);
  } else {
    // A framed milestone leaning on the back panel: a gold frame, his magenta in it
    icube(b, [x0 + 0.03, z - 0.06, x0 + 0.045, z + 0.06], sy, sy + 0.16, METALS[1]);
    icube(b, [x0 + 0.045, z - 0.045, x0 + 0.05, z + 0.045], sy + 0.015, sy + 0.145, PRINT_PAPER);
    icube(b, [x0 + 0.05, z - 0.025, x0 + 0.055, z + 0.025], sy + 0.05, sy + 0.11, PAL.magenta);
  }
}

/**
 * What's on the trophy wall, drawn on the main thread (south3d.ts adds it; the house's site may be built in the site
 * worker, which has no save): one small batch in the room's shared paint, built again whenever the save changes what
 * the wall shows (hometrophies.ts `SHELF`), so it costs a draw call or two and nothing between changes
 */
export function trophyWall(scene: THREE.Scene, low: boolean) {
  const group = new THREE.Group();
  group.name = 'home-trophies';
  scene.add(group);
  return SHELF.on((slots) => {
    for (const c of [...group.children]) {
      group.remove(c);
      (c as THREE.Mesh).geometry?.dispose();
    }
    const b = new Batch();
    for (const t of slots) trophy(b, t, low);
    b.build(group, { cast: false, receive: false });
  });
}

/* ---------- His wardrobe (docs/house-detail-plan.md Phase 1): what hangs, stands and sits in the dressing room ---------- */

/** A garment's shoulder width on its hanger */
const GARMENT_W = 0.34;

/**
 * One top on its hanger (garments.ts `CUTS`), in its own frame: its shoulders across x (`GARMENT_W`), its front to +z,
 * the hanger's bar at y = 0, hanging down; added to `b` turned by `ry` and set at x, y, z. Shaped: its shoulders
 * sloping, its body narrowing a touch to the hem, its sleeves (long, short or none), its hood, its neck (a crew ring, a
 * collar, a suit's lapels, a stand-up collar), the trim down an open front, its hem, a hi-vis's bands; and the hanger:
 * the hook, the bar, the shoulders' arms
 */
function garment(b: Batch, c: Cut, colour: string, trim: string, x: number, y: number, z: number, ry: number, low: boolean) {
  const W = GARMENT_W;
  const T = c.thick;
  const parts: [THREE.BufferGeometry, string][] = [];
  // (the body: its top corners down to the shoulders' slope, its sides in a little at the hem)
  // (and in its depth, cloth over a body: thin at the shoulders, fullest at the chest, easing to the hem)
  const body = new THREE.BoxGeometry(W, c.len, T, 2, low ? 2 : 5, 1).translate(0, -0.02 - c.len / 2, 0);
  const pos = body.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const [px, py] = [pos.getX(i), pos.getY(i)];
    if (py > -0.03) pos.setY(i, py - 0.045 * Math.abs(px / (W / 2)));
    if (py < -0.02 - c.len * 0.9) pos.setX(i, px * 0.92);
  }
  body.computeVertexNormals();
  parts.push([body, colour]);
  // (the sleeves, hanging at its sides, a little forward, their cuffs in the trim)
  if (c.sleeves !== 'none') {
    const sl = c.sleeves === 'long' ? c.len * 0.82 : 0.12;
    for (const sx of [-1, 1]) {
      parts.push([new THREE.BoxGeometry(0.075, sl, T * 0.8 + 0.02).rotateZ(sx * -0.07).translate(sx * (W / 2 + 0.03), -0.06 - sl / 2, 0.005), colour]);
      if (c.sleeves === 'long' && !low) parts.push([new THREE.BoxGeometry(0.078, 0.025, T * 0.8 + 0.025).translate(sx * (W / 2 + 0.03 + sl * 0.035), -0.06 - sl + 0.01, 0.005), trim]);
    }
  }
  // (the hood at its back)
  if (c.hood) parts.push([new THREE.SphereGeometry(0.1, low ? 6 : 10, low ? 4 : 6, 0, Math.PI * 2, 0, Math.PI * 0.6).scale(1, 0.8, 0.7).rotateX(Math.PI).translate(0, -0.04, -T / 2 - 0.02), colour]);
  // (its neck)
  if (c.neck === 'crew') parts.push([new THREE.TorusGeometry(0.055, 0.012, 4, low ? 8 : 14).rotateX(Math.PI / 2).translate(0, -0.035, 0), trim]);
  else if (c.neck === 'collar' || c.neck === 'stand') parts.push([new THREE.BoxGeometry(0.15, c.neck === 'stand' ? 0.05 : 0.035, T + 0.012).translate(0, -0.02, 0), trim]);
  else if (c.neck === 'lapel')
    for (const sx of [-1, 1]) parts.push([new THREE.BoxGeometry(0.05, c.len * 0.4, 0.008).rotateZ(sx * 0.32).translate(sx * 0.045, -0.04 - c.len * 0.2, T / 2 + 0.006), trim]);
  // (an open front's line, the hem, a hi-vis's bands)
  if (c.open) parts.push([new THREE.BoxGeometry(0.012, c.len - 0.04, 0.006).translate(0, -0.04 - (c.len - 0.04) / 2, T / 2 + 0.005), trim]);
  if (!low) parts.push([new THREE.BoxGeometry(W * 0.93, 0.02, T + 0.008).translate(0, -0.02 - c.len + 0.012, 0), trim]);
  if (c.bands) for (const k of [0.4, 0.7]) parts.push([new THREE.BoxGeometry(W + 0.006, 0.03, T + 0.008).translate(0, -0.02 - c.len * k, 0), '#d8dce2']);
  // (everything on it moved out or in with its body's surface, so the trims keep their gap over the cloth)
  for (const [g] of parts) {
    const q = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < q.count; i++) {
      const [py, pz] = [q.getY(i), q.getZ(i)];
      const t = Math.min(1, Math.max(0, (-0.02 - py) / c.len));
      const f = 0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.6 + 0.08)) * (1 - 0.35 * t);
      q.setZ(i, pz + Math.sign(pz) * (T / 2) * (f - 1));
    }
    g.computeVertexNormals();
  }
  // (the hanger: the hook over the bar, the bar, its arms out along the shoulders)
  parts.push([new THREE.TorusGeometry(0.025, 0.004, 4, 10, Math.PI * 1.3).translate(0, 0.035, 0), BRASS]);
  parts.push([new THREE.BoxGeometry(0.006, 0.03, 0.006).translate(0, 0.012, 0), BRASS]);
  for (const sx of [-1, 1]) parts.push([new THREE.BoxGeometry(W / 2, 0.012, 0.014).rotateZ(sx * -0.25).translate((sx * W) / 4, -0.012, 0), WOOD_DARK]);
  for (const [g, hex] of parts) {
    g.deleteAttribute('uv');
    b.add(g.rotateY(ry).translate(x, y, z), paint(hex));
  }
}

/** One shoe of a style (profile-data.ts `ShoeStyle`), its toe to -x (out of the shelf, to the room), its sole on y */
function shoe(b: Batch, style: ShoeStyle, colour: string, sole: string, x: number, y: number, z: number, low: boolean) {
  const L = style === 'boot' ? 0.18 : 0.17;
  const W = 0.062;
  const h = style === 'hightop' ? 0.085 : style === 'boot' ? 0.1 : style === 'slide' ? 0.02 : style === 'runner' ? 0.045 : 0.05;
  const heel = style === 'dress' || style === 'derby' || style === 'loafer' || style === 'boot' ? 0.018 : 0;
  // (the sole, a heel under its back for the smart ones)
  b.add(new THREE.BoxGeometry(L, 0.014, W).translate(x, y + 0.007, z), paint(sole));
  if (heel) b.add(new THREE.BoxGeometry(0.05, heel, W * 0.9).translate(x + L / 2 - 0.03, y + 0.014 + heel / 2 - 0.012, z), paint(sole));
  if (style === 'slide') {
    // (a slide: a wide strap over the front)
    b.add(new THREE.BoxGeometry(0.07, 0.025, W + 0.004).translate(x - 0.02, y + 0.026, z), paint(colour));
    return;
  }
  // (the upper: low at the toe, rising to the heel, a rounded toe; the ankle's opening dark)
  const up = new THREE.BoxGeometry(L * 0.9, h, W * 0.96, 2, 1, 1).translate(x + L * 0.04, y + 0.014 + h / 2, z);
  const p = up.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getX(i) < x - L * 0.1 && p.getY(i) > y + 0.014 + h * 0.4) p.setY(i, y + 0.014 + Math.min(h, 0.04) * 0.85);
  up.computeVertexNormals();
  b.add(up, paint(colour));
  b.add(new THREE.SphereGeometry(W * 0.48, low ? 5 : 8, low ? 3 : 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.75, 1).translate(x - L * 0.41, y + 0.014, z), paint(colour));
  b.add(new THREE.BoxGeometry(0.05, 0.006, W * 0.6).translate(x + L * 0.25, y + 0.014 + h + 0.001, z), paint('#1d1c22'));
  // (the trainers' side stripe and laces; a loafer's strap)
  if (!low && (style === 'sneaker' || style === 'hightop' || style === 'runner')) {
    b.add(new THREE.BoxGeometry(L * 0.5, 0.012, W + 0.004).translate(x, y + 0.03, z), paint(colour === '#f1eee8' ? '#1d1c22' : '#f1eee8'));
    for (let k = 0; k < 3; k++) b.add(new THREE.BoxGeometry(0.006, 0.004, W * 0.5).translate(x - 0.01 + k * 0.022, y + 0.014 + h * 0.85, z), paint('#f1eee8'));
  } else if (!low && style === 'loafer') b.add(new THREE.BoxGeometry(0.02, 0.006, W + 0.002).translate(x - 0.02, y + 0.014 + 0.036, z), paint(BRASS));
}

/** One hat of a type (profile-data.ts `Hat`) on its peg on the west wall, facing the room (+x) */
function hat(b: Batch, kind: Hat, colour: string, x: number, y: number, z: number, low: boolean) {
  const seg = low ? 8 : 14;
  const dome = (r: number, h: number) => new THREE.SphereGeometry(r, seg, low ? 4 : 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / r, 1);
  const add = (g: THREE.BufferGeometry, hex: string) => {
    g.deleteAttribute('uv');
    b.add(g.translate(x, y, z), paint(hex));
  };
  if (kind === 'beanie') {
    add(dome(0.085, 0.12), colour);
    add(new THREE.CylinderGeometry(0.088, 0.088, 0.035, seg, 1, true), colour);
  } else if (kind === 'skully') add(dome(0.085, 0.07), colour);
  else if (kind === 'bucket') {
    add(dome(0.08, 0.07), colour);
    add(new THREE.CylinderGeometry(0.085, 0.12, 0.03, seg, 1, true).translate(0, -0.012, 0), colour);
  } else if (kind === 'hardhat') {
    add(dome(0.09, 0.08), colour);
    add(new THREE.CylinderGeometry(0.115, 0.115, 0.008, seg).translate(0, 0.002, 0), colour);
    add(new THREE.BoxGeometry(0.02, 0.012, 0.16).rotateY(Math.PI / 2).translate(0, 0.075, 0), colour);
  } else {
    // A cap (worn forwards, backwards, or a fitted one with its flat brim): the crown, its button, the brim to the room
    add(dome(0.085, 0.075), colour);
    add(new THREE.SphereGeometry(0.01, 5, 3).translate(0, 0.075, 0), colour);
    const brim = new THREE.BoxGeometry(0.1, kind === 'fitted' ? 0.006 : 0.008, 0.13).translate(kind === 'backcap' ? -0.08 : 0.08, 0.004, 0);
    if (kind !== 'fitted') brim.rotateZ(kind === 'backcap' ? 0.12 : -0.12);
    add(brim, colour);
  }
}

/**
 * His wardrobe in the dressing room, from his look (garments.ts `LOOK_FEED`): his top face out in its bay at the rails' west end,
 * his bottoms folded over its hanger, every other top side on along the rail, every style of shoe in pairs on the shoe
 * wall (his first), every hat on the cap rail (his first). Drawn again only when what it shows of his look changes,
 * and drawn only while the camera is upstairs in the house (out of it, it counts nothing)
 */
export function homeWardrobe(scene: THREE.Scene, tick: ((f: Tick) => void) | undefined, low: boolean) {
  const group = new THREE.Group();
  group.name = 'home-wardrobe';
  group.visible = false;
  scene.add(group);
  const fy = S + UP_Y;
  const [rx0, rz0, rx1, rz1] = WARDROBE_RECT;
  const rmz = (rz0 + rz1) / 2;
  const shoesAt = UPSTAIRS.find((u) => u.kind === 'shoes')!.rect;
  const capsAt = UPSTAIRS.find((u) => u.kind === 'caps')!.rect;
  LOOK_FEED.on((look) => {
    for (const c of [...group.children]) {
      group.remove(c);
      (c as THREE.Mesh).geometry?.dispose();
    }
    const b = new Batch();
    // The rail: his top face out at the west end (hung from the peg on the cap's front), the rest side on along it
    const rail = railOf(look, low);
    const start = rx0 + RAIL_FACE_OUT + 0.08;
    const others = rail.filter((h) => !h.mine);
    const step = (rx1 - 0.1 - start) / Math.max(1, others.length);
    // (each swung a little on its hanger, as clothes hang)
    for (const [k, h] of others.entries()) garment(b, CUTS[h.kind], h.colour, h.trim, start + (k + 0.5) * step, fy + RAIL_Y, rmz, Math.PI / 2 + (((k * 5) % 7) - 3) * 0.035, low);
    const mine = rail.find((h) => h.mine);
    const [px, pz] = [rx0 + RAIL_FACE_OUT / 2, rz0 + FACE_OUT_DZ];
    if (mine) {
      garment(b, CUTS[mine.kind], mine.colour, mine.trim, px, fy + FACE_OUT_Y, pz, Math.PI, low);
      const folded = foldedOf(look);
      if (folded) {
        // (his bottoms over the hanger's bar, a fold hanging either side of it)
        for (const dz of [-1, 1]) b.add(new THREE.BoxGeometry(GARMENT_W * 0.78, 0.16, 0.018).translate(px, fy + FACE_OUT_Y - 0.1, pz + dz * 0.012), paint(folded.colour));
      }
    }
    // The shoe wall: pairs on each shelf, toes out
    const [sx0, sz0, , sz1] = shoesAt;
    const perRow = 4;
    const pairs = shoesOf(look, SHOE_ROWS * perRow);
    pairs.forEach((p, i) => {
      const r = Math.floor(i / perRow);
      const k = i % perRow;
      const sy = fy + SHOE_SHELF0 + r * SHOE_SHELF_DY;
      const z = sz0 + 0.1 + k * ((sz1 - sz0 - 0.2) / (perRow - 0.5));
      for (const dz of [0, 0.075]) shoe(b, p.style, p.colour, p.sole, sx0 + 0.15, sy, z + dz, low);
    });
    // The caps on their pegs
    const [cx0, cz0, , cz1] = capsAt;
    const hats = hatsOf(look);
    hats.forEach((h, i) => hat(b, h.hat, h.colour, cx0 + 0.1, fy + 0.66, cz0 + ((cz1 - cz0) * (i + 0.5)) / hats.length, low));
    b.build(group, { cast: false, receive: false });
  });
  const [hx0, hz0, hx1, hz1] = HOME.house;
  const show: Tick = () => {
    const e = CROWD_VIEW.eye;
    group.visible = e.y > S + UP_Y - 0.2 && e.y < S + UP_CEIL + 0.5 && e.x > hx0 && e.x < hx1 && e.z > hz0 && e.z < hz1;
  };
  // (a still city's too, or they'd stay hidden up the stairs: stillticks.ts)
  show.always = true;
  tick?.(show);
}

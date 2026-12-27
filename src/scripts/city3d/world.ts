/*
 * The ground the city stands on: grass, roads with markings, the river and
 * its bridges, block slabs, trees and street lamps.
 *
 * World units: 1 = one map tile (about 1.8 m); y is up.
 * The street plan is layout.ts and streetplan.ts (`PLAN`): downtown (0-60)
 * crossed by two cross streets each way and three diagonals, its blocks cut
 * into lots, triangles, pocket parks and the hangout square (downtown.ts);
 * ring avenues (two lanes each way and a median) round it, and the outer
 * districts (outer.ts) beyond to the north, west and east. The river runs
 * south of the north-bank avenue; across its four bridges the south bank
 * avenue carries the south row of districts. Every block has a sidewalk, and
 * both banks a lamp-lit promenade.
 */
import type { StillTick } from './stillticks';
import * as THREE from 'three';
import { WALK_RING } from './groundheight';
import { WALL, WALL_LAND, WALL_OUTER } from './wall';
/** How far past the wall's outer face the river runs on, into the murk (docs/wall-plan.md Phase 5) */
const RIVER_PAST = 30;
import { Batch, canvasTex, flickerTogether, fx, glowMat, glowTex, lit, neon, PAL, rand, rng, siteMat, toon } from './kit';
import { TOWER_ZEBRA, ZEBRA as COURT_ZEBRA } from './mall';
import { BLOCKS, BRIDGED_NS, BS, CAR_FREE, CENTER_XZ, CORE_ROADS, carFree, DISTRICTS, DOWNTOWN, EW_ROADS, EXT, LANE, MEDIAN, NS_ROADS, RING_HI, RIVER, SEATS, SHORT_NS, SOUTH_ROAD, STRIP_GAP, WALK_W, type Road } from './layout';
import { PLAN, insetPoly, offsetLine, riverBridges, type Pt } from './streetplan';
import { CAR_DIAGONALS, DIAGONAL_LAMPS } from './downtown';
import { BENDS, BEND_REACH, KERB_RUNS, KERB_TRIMS, OUTSIDE, PADS, PROMENADE, offBridges, offFootbridge } from './outer';
import { TILE, tileKey, tileOf, tilesIn } from './tiles';
import { outskirtsTrees, wallPines } from './outskirts';
import { TERRAIN_RECT, heightAt, hillLines, onCrest, onHills, slopeAt } from './terrain';
import { DRIVE_BLOCKS } from './coral';
import { keyRect } from './tileplan';
import { site } from './tilework';
import { kerbShare, lampTone } from './lampmix';
import { LAMP_KINDS, LAMP_POSTS, headOf, lampStyle, type LampKind } from './lampposts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HEDGE as RING_HEDGE, RING_MEDIAN } from './ringstreet';
import { BASIN, CAISSON, CHANNEL, DOCK_BRIDGE, DOCK_FLOOR, DRY_DOCK, type Rect } from './docks';
import { TUNNEL_HOLES } from './lot9';
import { GROUND_HOLES, SLAB_CUTS } from './underpasses';
import { STAIR } from './home';
import { GRAND_CUT, GRAND_HOLE, LAKE_HOLE, LAKE_PARTS } from './westlake';
import { boundsOf, fan, minusAll } from './holes';
import { AXIS_X, AXIS_ZEBRAS, LANE_HALF } from './uptown';
import { BRIDGE_PIERS, PIER_HALF } from './waterfront';
import { SWAY, lampGlow, newLamp, type Lamp } from './dusk';
import { WATER_Y, edgeSamples, edgesAt, pullAt, stretchAt, topsAt } from './river';
import { atGangway } from './riverbus';
import { HALF as HARBOUR_HALF, HARBOUR_STREET, HX, Z0 as HZ0, Z1 as HZ1 } from './harbour';
import { SWING_RECT, SWING_STREET } from './swingbridge';
import { BANK, COVER, KERB, LAMP, LAMP_POST, PLANT, ROAD, TREE, VERGE } from './palette';
import { EDGE, RAMP, VERGES, edgePieces, pieceLine } from './verges';
import { colourAt, groundStep } from './ground';
import { ROLL, rollGrad, rollSlope, rollsAt, rollsIn } from './rolls';
import { golfIn, golfLift, golfMesh, golfTrees } from './golflift';

export { BLOCKS, BS, CORE_ROADS, EW_ROADS, EXT, NS_ROADS, RIVER, SOUTH_ROAD, WALK_W, type Road };
/** District blocks around the core: one pad each (layout.ts DISTRICTS). */
export { DISTRICTS };
export const SLAB = 0.15;
/** How far the grass carries on past the world's edge: out to the wall's inner face (wall.ts) */
export const SKIRT = WALL.out;
export const CENTER = new THREE.Vector3(CENTER_XZ.x, 0, CENTER_XZ.z);

export type Env = { t: number; dt: number; night: number; rain: number; day: number; /** The hour of the city's day, 0-24 (sky.ts) */ hour: number };
export type Tick = StillTick<Env>;

/* ---------- Trees and lamps are instanced: collect first, build once ---------- */

const trees: { x: number; z: number; s: number; pine: boolean; y: number }[] = [];
export function addTree(x: number, z: number, s = 0.8 + rand() * 0.45, pine = rand() < 0.3, y = SLAB) {
  trees.push({ x, z, s, pine, y });
}

const lamps: { x: number; z: number; ry: number; y: number }[] = [];
/** How many trees and lamps are placed so far (landmarks.ts moves a landmark's own ones with it) */
export const placedMark = () => ({ trees: trees.length, lamps: lamps.length });
export function shiftPlaced(from: { trees: number; lamps: number }, dx: number, dz: number) {
  for (const t of trees.slice(from.trees)) (t.x += dx), (t.z += dz);
  for (const l of lamps.slice(from.lamps)) (l.x += dx), (l.z += dz);
}
export function addLamp(x: number, z: number, ry = 0, y = SLAB) {
  lamps.push({ x, z, ry, y });
}
/** A pool of lamplight on the ground with no street lamp over it (alley wall lamps): drawn with the street lamps' pools */
const pools: { x: number; z: number; y: number; size: number; sodium: boolean }[] = [];
export function addPool(x: number, z: number, size: number, y = SLAB, sodium = false) {
  pools.push({ x, z, y, size, sodium });
}

/** The next frame sets every lamp as its sky has it, none trickling on: the first, and a film's cut from day to night */
let lampSnap = true;
export const snapLamps = () => {
  lampSnap = true;
};

/** Every tree, lamp and pool placed (the site worker takes the main thread's: sitework.ts) */
export interface Placed {
  trees: typeof trees;
  lamps: typeof lamps;
  pools: typeof pools;
}
export const placed = (): Placed => ({ trees, lamps, pools });
/** The site worker: the main thread's trees, lamps and pools, in place of its own (sitework.ts) */
export function usePlaced(p: Placed) {
  trees.splice(0, trees.length, ...p.trees);
  lamps.splice(0, lamps.length, ...p.lamps);
  pools.splice(0, pools.length, ...p.pools);
}

/* ---------- Ground ---------- */

const paving = canvasTex(256, 256, (ctx) => {
  ctx.fillStyle = COVER.paving;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#4a4388';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
});
paving.wrapS = paving.wrapT = THREE.RepeatWrapping;
paving.repeat.set(4, 4);

/**
 * The Trenches' yards (the grit step): worn concrete, 8 tiles to a repeat (laid on in world units): slabs two tiles
 * square with their joints, a few slabs patched, oil stains, specks and cracks running across
 */
export const YARD_REPEAT = 8;
const yard = canvasTex(512, 512, (c) => {
  const r = rng(77);
  c.fillStyle = '#5d5a6d';
  c.fillRect(0, 0, 512, 512);
  // Specks of grit, light and dark
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(30,26,40,0.22)' : 'rgba(160,156,176,0.16)';
    c.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2);
  }
  // A few slabs replaced, a shade off
  for (let i = 0; i < 6; i++) {
    c.fillStyle = r() < 0.5 ? '#67647a' : '#545164';
    c.fillRect(Math.floor(r() * 4) * 128 + 2, Math.floor(r() * 4) * 128 + 2, 124, 124);
  }
  // Stains, wrapping round the edges so the repeat doesn't show
  for (let i = 0; i < 14; i++) {
    const [x, y, rad] = [r() * 512, r() * 512, 14 + r() * 44];
    for (const [ox, oy] of [
      [0, 0],
      [512, 0],
      [-512, 0],
      [0, 512],
      [0, -512],
    ]) {
      const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      g.addColorStop(0, 'rgba(24,20,34,0.38)');
      g.addColorStop(1, 'rgba(24,20,34,0)');
      c.fillStyle = g;
      c.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    }
  }
  // The joints
  c.fillStyle = '#423f53';
  for (let k = 0; k < 512; k += 128) {
    c.fillRect(k, 0, 3, 512);
    c.fillRect(0, k, 512, 3);
  }
  // Cracks: wandering lines, drawn again a repeat over where they run off an edge
  c.strokeStyle = '#363346';
  c.lineWidth = 1.6;
  c.lineJoin = 'round';
  for (let i = 0; i < 16; i++) {
    const pts: [number, number][] = [[r() * 512, r() * 512]];
    let a = r() * Math.PI * 2;
    for (let k = 0; k < 7; k++) {
      a += (r() - 0.5) * 1.3;
      const [x, y] = pts[pts.length - 1];
      pts.push([x + Math.cos(a) * (8 + r() * 16), y + Math.sin(a) * (8 + r() * 16)]);
    }
    for (const ox of [-512, 0, 512])
      for (const oy of [-512, 0, 512]) {
        c.beginPath();
        pts.forEach(([x, y], k) => (k ? c.lineTo(x + ox, y + oy) : c.moveTo(x + ox, y + oy)));
        c.stroke();
      }
  }
});
yard.wrapS = yard.wrapT = THREE.RepeatWrapping;

const LOTS: Record<string, THREE.Material> = {
  grass: toon(COVER.lawn),
  paving: new THREE.MeshToonMaterial({ map: paving, color: '#ffffff' }),
  concrete: toon(COVER.concrete),
  dirt: toon(COVER.dirt),
  yard: new THREE.MeshToonMaterial({ map: yard, color: '#ffffff' }),
  /** Sunridge's ground between and round its yards (docs/suburb-plan.md Phase 7): dry desert grass, so its lawns' turf reads as watered */
  dryGrass: toon(COVER.dryGrass),
};
export type LotKind = keyof typeof LOTS;
/** The lot surfaces (grass, paving, concrete, dirt), for squares and pads drawn elsewhere */
export const lotMat = (k: LotKind) => LOTS[k];

/** A flat outline at height y, facing up (UVs one texture repeat per lot, like a block's) */
export function flatPoly(poly: Pt[], y: number, repeat = BS - 0.8) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / repeat, uv.getY(i) / repeat);
  return g;
}
/** An outline raised from the ground to height h (a kerbed slab) */
export function slabPoly(poly: Pt[], h: number) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  return new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
}
/** An outline pulled in by d, corners mitred (DOM-free, in the street plan: streetplan.ts) */
export { insetPoly };
/** A convex outline clipped to a rectangle (empty if it's outside it) */
function clipRect(poly: Pt[], x0: number, z0: number, x1: number, z1: number): Pt[] {
  let out = poly;
  const edges: [(p: Pt) => number, (a: Pt, b: Pt) => Pt][] = [
    [(p) => p[0] - x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => x1 - p[0], (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] - z0, (a, b) => [a[0] + ((b[0] - a[0]) * (z0 - a[1])) / (b[1] - a[1]), z0]],
    [(p) => z1 - p[1], (a, b) => [a[0] + ((b[0] - a[0]) * (z1 - a[1])) / (b[1] - a[1]), z1]],
  ];
  for (const [inside, cut] of edges) {
    const src = out;
    out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i];
      const b = src[(i + 1) % src.length];
      const ia = inside(a) >= 0;
      const ib = inside(b) >= 0;
      if (ia) out.push(a);
      if (ia !== ib) out.push(cut(a, b));
    }
    if (out.length < 3) return [];
  }
  return out;
}
/** Bigger than a tile either way (a park's lawn): drawn in a piece per tile (`tiled()`) */
const bigPoly = (poly: Pt[]) => {
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  return Math.max(...xs) - Math.min(...xs) > TILE || Math.max(...zs) - Math.min(...zs) > TILE;
};
/**
 * A flat convex outline at y cut into a piece per tile. `tileBatch()` files each triangle under the tile its middle
 * is in, so one long triangle across a big lawn would go with that tile (out of view, all of it)
 */
function tiled(poly: Pt[], y: number, repeat?: number): THREE.BufferGeometry[] {
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  return tilesIn(Math.min(...xs), Math.min(...zs), Math.max(...xs) - 1e-6, Math.max(...zs) - 1e-6)
    .map(([i, j]) => clipRect(poly, i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE))
    .filter((piece) => piece.length >= 3)
    .map((piece) => (holesIn(piece).length ? holedPoly(piece, y, holesIn(piece), repeat) : flatPoly(piece, y, repeat)));
}
/** The holes cut out of the slabs (the Circus's plaza and its subways' cuttings, circus.ts; the underpasses' ramps,
 * underpasses.ts; Westlake Park's lake, down in its embankment, and its grand terrace's sunken plaza, westlake.ts;
 * Degen's stair's well, the den's steps going down in it under his room's floor, home.ts, docs/house-plan.md Phase 3)
 * a piece meets */
const [wx0, wz0, wx1, wz1] = STAIR.well;
const CUTS: Pt[][] = [...SLAB_CUTS, ...LAKE_PARTS, GRAND_CUT, [[wx0, wz0], [wx1, wz0], [wx1, wz1], [wx0, wz1]]];
const CUT_BOUNDS = CUTS.map(boundsOf);
const holesIn = (piece: Pt[]) => {
  const [x0, z0, x1, z1] = boundsOf(piece);
  return CUTS.filter((_, i) => CUT_BOUNDS[i][0] < x1 && CUT_BOUNDS[i][2] > x0 && CUT_BOUNDS[i][1] < z1 && CUT_BOUNDS[i][3] > z0);
};
/** A flat outline at y, facing up, with convex holes cut out of it (holes.ts; its UVs as `flatPoly()`'s) */
export function holedPoly(poly: Pt[], y: number, holes: Pt[][], repeat = BS - 0.8) {
  const contour = poly.map(([x, z]) => new THREE.Vector2(x, z));
  const pos: number[] = [];
  const uv: number[] = [];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, []))
    for (const t of fan(minusAll([poly[a], poly[b], poly[c]], holes))) {
      // (each triangle wound to face up)
      const up = (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) > 0;
      for (const v of up ? t : [t[0], t[2], t[1]]) {
        pos.push(v[0], y, v[1]);
        uv.push(v[0] / repeat, -v[1] / repeat);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
/**
 * The ring of a sidewalk `w` wide just inside an outline, at y: its edges cut every few tiles so no triangle is long
 * (tileBatch() files each under the tile its middle is in)
 */
function ring(poly: Pt[], w: number, y: number, innerOut?: Pt[]) {
  const dense: Pt[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 8));
    for (let k = 0; k < n; k++) dense.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
  });
  const inner = insetPoly(dense, w);
  // (its inner edge handed back: what lies inside it can start exactly there, sharing its corners)
  innerOut?.push(...inner);
  const pos: number[] = [];
  for (let i = 0; i < dense.length; i++) {
    const j = (i + 1) % dense.length;
    const [a, c, d, e] = [dense[i], dense[j], inner[j], inner[i]];
    // Each triangle wound to face up
    const tri = (p: Pt, q: Pt, t: Pt) => {
      const up = (q[1] - p[1]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[1] - p[1]) > 0;
      for (const v of up ? [p, q, t] : [p, t, q]) pos.push(v[0], y, v[1]);
    };
    tri(a, c, d);
    tri(a, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
/** A big outline raised to h, in pieces: its top a piece per tile, its sides a wall each edge */
function tiledSlab(poly: Pt[], h: number): THREE.BufferGeometry[] {
  const pos: number[] = [];
  // (which way round the outline runs: the plan's, counter-clockwise from above, has every wall facing out as wound;
  // read from its area, not each edge against the middle, so a block with a notch, the Docks' round their basin,
  // faces out all round)
  const area = poly.reduce((s, p, i) => s + p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1], 0);
  for (let i = 0; i < poly.length; i++) {
    const [p, q] = [poly[i], poly[(i + 1) % poly.length]];
    const quad = [
      [p[0], 0, p[1]],
      [q[0], 0, q[1]],
      [q[0], h, q[1]],
      [p[0], h, p[1]],
    ];
    // Wound 0-1-2 it faces (-ez, ex): turned round if the outline runs the other way
    const out = area < 0;
    for (const k of out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pos.push(...quad[k]);
  }
  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  walls.computeVertexNormals();
  return [walls, ...tiled(poly, h)];
}
const isRect = (poly: Pt[]) => poly.length === 4 && poly.every((p, i) => { const q = poly[(i + 1) % 4]; return p[0] === q[0] || p[1] === q[1]; });

/** Water: deep colour with drifting highlights and, at night, neon streaks. */
export const waterMat = new THREE.ShaderMaterial({
  // (in the city's haze as the land round it is: far off it read as dark streaks low on the horizon, the loop's hunt H1b)
  fog: true,
  uniforms: {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    time: { value: 0 },
    night: { value: 1 },
    rain: { value: 0 },
    deep: { value: new THREE.Color('#123a6b') },
    sky: { value: new THREE.Color('#5fb0ff') },
  },
  vertexShader: /* glsl */ `
    varying vec3 vPos;
    #include <fog_pars_vertex>
    void main() {
      vPos = (modelMatrix * vec4(position, 1.0)).xyz;
      vec4 mvPosition = viewMatrix * vec4(vPos, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float time; uniform float night; uniform float rain; uniform vec3 deep; uniform vec3 sky;
    varying vec3 vPos;
    #include <fog_pars_fragment>
    float h(float n) { return fract(sin(n) * 43758.5453); }
    void main() {
      float wave = sin(vPos.x * 0.9 + time * 1.3) * sin(vPos.z * 2.7 - time * 0.8);
      vec3 col = mix(deep, sky, 0.18 + 0.12 * wave);
      // Highlights drifting downstream
      float lane = floor(vPos.z * 3.0);
      float streak = smoothstep(0.92, 1.0, sin(vPos.x * 0.35 + time * (0.6 + h(lane) * 0.8) + h(lane) * 40.0));
      col += streak * mix(vec3(0.35), vec3(0.0), night) * 0.6;
      // Neon reflections at night
      vec3 neonCol = mix(vec3(1.0, 0.25, 0.85), vec3(0.0, 0.9, 1.0), h(lane + 3.0));
      float ref = smoothstep(0.75, 1.0, sin(vPos.x * 0.12 + h(lane) * 30.0)) * (0.5 + 0.5 * sin(time * 2.0 + vPos.x));
      col += neonCol * ref * night * 0.55;
      // Rain rings
      float ring = smoothstep(0.96, 1.0, sin(length(fract(vPos.xz * 0.8) - 0.5) * 40.0 - time * 8.0));
      col += ring * rain * 0.25;
      // (and far off into the horizon's colour, as the land round it pales: never dark streaks on the skyline)
      col = mix(col, sky, smoothstep(250.0, 800.0, distance(vPos, cameraPosition)));
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }
  `,
});

/** Wet-road sheen: neon streaks that show on the asphalt when it rains (driven by the rain level). */
export const puddleMat = new THREE.MeshBasicMaterial({
    map: canvasTex(64, 256, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, 'rgba(255,255,255,.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(20, 0, 24, 256);
    }),
    color: '#ffffff',
    transparent: true,
    blending: THREE.AdditiveBlending, fog: false,
    depthWrite: false,
});

/**
 * Where a street of The Trenches (trenches.ts), a ramp of the raised highway (viaduct.ts), Uptown (uptown.ts) or the Docks (docks.ts), meets road `i` (an east-west
 * road's x, a north-south road's z), each widened to the asphalt of the road that meets it: gaps in that road's median
 * and lines (and where Uptown's axis crosses it on foot, for its zebra)
 */
/** Where east-west road `i` doesn't run across the Strip (layout.ts STRIP_GAP): its lines stop short of the Parkway and the east road */
const stripGap = (i: number): [number, number][] => (i in STRIP_GAP ? [[STRIP_GAP[i][0] - 2, STRIP_GAP[i][1] + 2]] : []);
/**
 * Where road `i` is closed to cars for the Emporium's plaza (layout.ts CAR_FREE, docs/emporium-plan.md Phase 1): from the
 * kerb of the street crossing it at one end to the kerb of the one at the other (the plaza's slab lies over it)
 */
function plazaGap(axis: 'ew' | 'ns', i: number): [number, number][] {
  const span = CAR_FREE[axis][i];
  if (!span) return [];
  const cross = (axis === 'ew' ? NS_ROADS : EW_ROADS).find((r) => Math.abs(r.c - span[0]) < 1e-6)!.half;
  return [[span[0] + cross, span[1] - cross]];
}
/** Runs with the gaps taken out */
const cutOut = (runs: [number, number][], gaps: [number, number][]): [number, number][] =>
  gaps.reduce((rs, [g0, g1]) => rs.flatMap(([a0, a1]): [number, number][] => (g1 <= a0 || g0 >= a1 ? [[a0, a1]] : [...(g0 > a0 ? [[a0, g0] as [number, number]] : []), ...(g1 < a1 ? [[g1, a1] as [number, number]] : [])])), runs);
/**
 * Where a grid road's town piece runs (along it): past it, out to the world's edge, it's a country road of its own
 * (rural.ts, docs/highway-plan.md Phase 7; rural3d.ts draws it)
 */
function townRun(axis: 'ew' | 'ns', i: number): [number, number] {
  const ids = axis === 'ew' ? [`ew${i}`, `ew${i}p`, `ew${i}e`] : [`ns${i}`, `ns${i}p`, `ns${i}s`];
  const vs = PLAN.streets.filter((s) => ids.includes(s.id)).flatMap((s) => s.pts.map((p) => (axis === 'ew' ? p[0] : p[1])));
  return [Math.min(...vs), Math.max(...vs)];
}
/** ...as gaps (the stretches out to the edges), for the medians and lines */
const ruralGaps = (axis: 'ew' | 'ns', i: number): [number, number][] => {
  const [lo, hi] = townRun(axis, i);
  return [
    [EXT[0] - 1, lo],
    [hi, EXT[1] + 1],
  ];
};

function highwayGaps(axis: 'ew' | 'ns', i: number): [number, number][] {
  const road = `${axis}${i}`;
  // (an east-west road past the Strip is its east piece, `ew<i>e`: layout.ts STRIP_GAP)
  // (and a north-south road's south piece past the river, `ns<i>s`: its crossings broke nothing until docs/estate-plan.md Phase 2)
  const mine = (id: string) => id === road || id === `${road}e` || id === `${road}s` || id === `${road}p`;
  // (the new interchanges' frontage roads cross it too: docs/exits-plan.md Phase 7a1)
  const plan = PLAN;
  const gaps = plan.crossings
    .filter((c) => c.streets.some(mine) && c.streets.some((id) => id.includes('-front') || id.startsWith('trench-') || id.startsWith('uptown-') || id.startsWith('mall-') || id.startsWith('crest-') || id.startsWith('docks-') || id.startsWith('sy-') || id.startsWith('strip-') || id.startsWith('sun-') || id.startsWith('ramp-') || id.startsWith('lot9-') || id.startsWith('ends-')))
    .flatMap((c): [number, number][] => {
      const v = axis === 'ew' ? c.at[0] : c.at[1];
      const across = (axis === 'ew' ? EW_ROADS : NS_ROADS)[i].half;
      // Each street meeting it (a diagonal's asphalt slants across it: as far along it as it reaches)
      return c.streets
        .filter((id) => !mine(id))
        .map((id): [number, number] => {
          const s = plan.streets.find((q) => q.id === id)!;
          const k = s.pts.findIndex((p) => Math.hypot(p[0] - c.at[0], p[1] - c.at[1]) < 1e-6);
          const [a, b] = k < 0 ? [s.pts[0], s.pts[1]] : k < s.pts.length - 1 ? [s.pts[k], s.pts[k + 1]] : [s.pts[k - 1], s.pts[k]];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const [along, cross] = axis === 'ew' ? [Math.abs(b[0] - a[0]) / l, Math.abs(b[1] - a[1]) / l] : [Math.abs(b[1] - a[1]) / l, Math.abs(b[0] - a[0]) / l];
          const reach = s.half / Math.max(0.35, cross) + (across * along) / Math.max(0.35, cross);
          // (a street that only leaves on one side, as the diagonal does: its slant that way only)
          const dir = Math.sign((axis === 'ew' ? b[0] - a[0] : b[1] - a[1]) * (k === 0 ? 1 : -1)) || 0;
          if (along < 0.05) return [v - s.half - 0.2, v + s.half + 0.2];
          if (k === 0 || k === s.pts.length - 1) return dir > 0 ? [v - s.half - 0.2, v + reach + 0.2] : [v - reach - 0.2, v + s.half + 0.2];
          return [v - reach - 0.2, v + reach + 0.2];
        });
    });
  if (axis === 'ew' && AXIS_ZEBRAS.some((z) => z.z === EW_ROADS[i].c)) gaps.push([AXIS_X - LANE_HALF - 0.2, AXIS_X + LANE_HALF + 0.2]);
  // (the zebras over the north avenue and the east ring avenue to the mall's forecourt, mall.ts)
  if (axis === 'ns' && i === 0) gaps.push([TOWER_ZEBRA.z - TOWER_ZEBRA.half - 0.2, TOWER_ZEBRA.z + TOWER_ZEBRA.half + 0.2]);
  if (axis === 'ns' && i === NS_ROADS.length - 1) gaps.push([COURT_ZEBRA.z - COURT_ZEBRA.half - 0.2, COURT_ZEBRA.z + COURT_ZEBRA.half + 0.2]);
  return gaps;
}

/**
 * The river's water: shallower by its natural banks (the `shore` attribute: 0 at a bank's edge, 1 out in the stream
 * and all along the quays), the same shader and uniforms as the rest of the city's water (`waterMat`)
 */
const riverMat = new THREE.ShaderMaterial({
  uniforms: waterMat.uniforms,
  vertexShader: /* glsl */ `
    attribute float shore;
    varying vec3 vPos;
    varying float vShore;
    void main() { vShore = shore; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }
  `,
  fragmentShader: waterMat.fragmentShader
    .replace('varying vec3 vPos;', 'varying vec3 vPos;\n    varying float vShore;')
    .replace('gl_FragColor = vec4(col, 1.0);', 'col = mix(mix(vec3(0.33, 0.6, 0.58), vec3(0.06, 0.19, 0.26), night), col, smoothstep(0.0, 1.0, vShore));\n      gl_FragColor = vec4(col, 1.0);'),
});
/** How far out from a natural bank the shallows reach */
const SHALLOWS = 2.4;
function riverWater(e0: number, e1: number) {
  const pos: number[] = [];
  const shore: number[] = [];
  const idx: number[] = [];
  const pts = edgeSamples(e0, e1, 2);
  pts.forEach(({ x, n, s }, i) => {
    const [qn, qs] = [1 - Math.min(1, pullAt('north', x) / 1.2), 1 - Math.min(1, pullAt('south', x) / 1.2)];
    // Four rows across: the north edge, the shallows' end, the shallows' end, the south edge
    for (const [z, q] of [
      [n, qn],
      [n + SHALLOWS, 1],
      [s - SHALLOWS, 1],
      [s, qs],
    ]) {
      pos.push(x, WATER_Y, z);
      shore.push(q);
    }
    if (i > 0) {
      const a = (i - 1) * 4;
      const c = i * 4;
      for (let r = 0; r < 3; r++) idx.push(a + r, a + r + 1, c + r, c + r, a + r + 1, c + r + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('shore', new THREE.Float32BufferAttribute(shore, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return new THREE.Mesh(g, riverMat);
}

/** A quad through four corners (x, y, z), two triangles, turned to face `toward` (its normal's side) */
function quad3(p: [number, number, number][], toward: [number, number, number]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  const [a, b, c] = p.map((v) => new THREE.Vector3(...v));
  const n = b.clone().sub(a).cross(c.clone().sub(a));
  g.setIndex(n.dot(new THREE.Vector3(...toward)) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
  g.computeVertexNormals();
  return g;
}

/**
 * The river's banks (river.ts), a piece every 2 along each, from the quay line down to the water (`WATER_Y`, river
 * plan step 2): a stone quay wall where the water keeps to the quay line (its coping on top, its face down into the
 * water); where it pulls back, flat grass to the top of the bank's slope (`topsAt()`), the slope down in grass with a
 * ribbon of sand or pebbles at the water (the cove's beach sand all the way), and near only, reeds and rocks at the
 * water's edge (none on the beach). The trees on the grass are the outskirts' (outskirts.ts `treeSpot()`); the ends
 * of the channel at the world's edge are walled.
 */
function riverBanks(b: Batch, e0: number, e1: number) {
  const stone = toon(BANK.quay);
  const wall = toon(BANK.wall);
  const grass = toon(COVER.rough);
  const bankGrass = toon(COVER.bank);
  const sand = toon(BANK.sand);
  const pebbles = toon(BANK.pebbles);
  const reedMats = [toon('#6f9a45'), toon('#88a854'), toon('#5c8a3e')];
  const rock = toon(BANK.rock);
  const pts = edgeSamples(e0, e1, 2);
  const W = WATER_Y;
  const UNDER = W - 0.25;
  for (const bank of ['north', 'south'] as const) {
    const sign = bank === 'north' ? -1 : 1;
    /** Out towards the water from this bank */
    const out = -sign;
    const quayLine = bank === 'north' ? RIVER[0] : RIVER[1];
    const r = rng(bank === 'north' ? 7301 : 7319);
    const at = (x: number) => {
      const e = edgesAt(x)[bank === 'north' ? 0 : 1];
      const top = topsAt(x)[bank === 'north' ? 0 : 1];
      return { e, top };
    };
    for (let i = 1; i < pts.length; i++) {
      const [x0, x1] = [pts[i - 1].x, pts[i].x];
      const [p, q] = [at(x0), at(x1)];
      const slope = Math.max(Math.abs(p.e - p.top), Math.abs(q.e - q.top));
      const st = stretchAt(bank, (x0 + x1) / 2);
      // Flat land from the quay line to the slope's top (or to the wall)
      if (Math.abs(p.top - quayLine) > 0.01 || Math.abs(q.top - quayLine) > 0.01)
        b.add(quad3([[x0, 0, quayLine], [x1, 0, quayLine], [x1, 0, q.top], [x0, 0, p.top]], [0, 1, 0]), grass);
      if (slope < 0.35) {
        // The quay: its coping on the land side of the edge, its face straight down into the water (none across the
        // Docks' mouth, open to the basin under the avenue's bridge: docks.ts; its coping there is the bridge's kerb)
        b.box(x0, 0, Math.min(p.e, q.e) + (sign < 0 ? -0.25 : 0), x1 - x0, 0.12, 0.25 + Math.abs(q.e - p.e), stone);
        if (bank === 'south' && x0 > CHANNEL[0] - 0.01 && x1 < CHANNEL[2] + 0.01) continue;
        b.add(quad3([[x0, 0, p.e], [x1, 0, q.e], [x1, UNDER, q.e], [x0, UNDER, p.e]], [0, 0, out]), wall);
        continue;
      }
      // The slope: grass down to a ribbon of sand or pebbles at the water (the cove's beach sand all the way)
      const beach = !!st?.beach;
      const pebbly = !beach && Math.sin(x0 / 23 + (bank === 'north' ? 0 : 2)) > 0.35;
      const lerpZ = (v: { e: number; top: number }, t: number) => v.top + (v.e - v.top) * t;
      const k = beach ? 0 : 0.55;
      if (k > 0) b.add(quad3([[x0, 0, p.top], [x1, 0, q.top], [x1, W * k, lerpZ(q, k)], [x0, W * k, lerpZ(p, k)]], [0, 1, 0]), bankGrass);
      b.add(
        quad3(
          [
            [x0, W * k, lerpZ(p, k)],
            [x1, W * k, lerpZ(q, k)],
            [x1, UNDER, q.e + out * 0.5],
            [x0, UNDER, p.e + out * 0.5],
          ],
          [0, 1, 0]
        ),
        pebbly ? pebbles : sand
      );
      if (beach) continue;
      // Near only: reeds in clumps at the water's edge, and the odd rock
      b.detail(() => {
        for (let j = 0; j < 2; j++) {
          const t = 0.25 + 0.5 * j;
          const x = x0 + (x1 - x0) * t;
          const z = p.e + (q.e - p.e) * t;
          if (r() < 0.45) {
            // (chunky clumps, not single stems: thin ones are all ink outline)
            const n = 2 + Math.floor(r() * 2);
            for (let m = 0; m < n; m++) {
              const h = 0.5 + r() * 0.4;
              const g = new THREE.ConeGeometry(0.13 + r() * 0.06, h, 5, 1, true).rotateZ((r() - 0.5) * 0.25).rotateX((r() - 0.5) * 0.25);
              b.add(g.translate(x + (r() - 0.5) * 0.8, W + h / 2, z + sign * (0.05 + r() * 0.35)), reedMats[m % 3]);
            }
          } else if (r() < 0.15) {
            const sz = 0.18 + r() * 0.25;
            b.add(new THREE.DodecahedronGeometry(sz, 0).scale(1.3, 0.6, 1).rotateY(r() * 3).translate(x, W + sz * 0.25, z + sign * 0.1), rock);
          }
        }
      });
    }
  }
  // The channel's ends at the world's edge, walled
  for (const [x, face] of [
    [e0, 1],
    [e1, -1],
  ] as const) {
    const [n, s] = edgesAt(x);
    const [tn, ts] = topsAt(x);
    b.add(quad3([[x, 0, tn], [x, 0, ts], [x, UNDER, s], [x, UNDER, n]], [face, 0, 0]), wall);
  }
}

/**
 * A piece of grass over Crestmont's hills (terrain.ts): a grid a vertex every `HILL_STEP` with its heights, or
 * null where the piece is flat (most of the world: one plane, two triangles)
 */
function hillsPlane(x0: number, z0: number, x1: number, z1: number) {
  if (x1 <= TERRAIN_RECT[0] || x0 >= TERRAIN_RECT[2] || z1 <= TERRAIN_RECT[1] || z0 >= TERRAIN_RECT[3]) return null;
  // (its lines terrain.ts's: every HILL_STEP, closer through a pad's bank and one on each of its edges; split as
  // drawn.ts `drawnAt()` reads it)
  const xs = hillLines(x0, x1, z0, z1, 0);
  const zs = hillLines(z0, z1, x0, x1, 1);
  const pos: number[] = [];
  let any = false;
  for (const z of zs)
    for (const x of xs) {
      const h = heightAt(x, z);
      if (h > 0) any = true;
      pos.push(x, h, z);
    }
  if (!any) return null;
  const idx: number[] = [];
  const n = xs.length;
  for (let j = 0; j + 1 < zs.length; j++)
    for (let i = 0; i + 1 < n; i++) {
      const a = j * n + i;
      const [b, c, d] = [a + 1, a + n + 1, a + n];
      idx.push(a, c, b, a, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * The hills' grass by height and slope (Crestmont's: the valley floors the city's green, drying to sage up the
 * slopes and a pale gold over the ridge, the steep sides a shade darker), so their shape reads in the flat shading
 */
const HILL_MID = new THREE.Color('#4f7445');
const HILL_TOP = new THREE.Color('#8f8a52');
const HILL_TINT = new THREE.Color();
function tintHills(g: THREE.BufferGeometry) {
  const pos = g.getAttribute('position');
  const col = g.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const [x, z] = [pos.getX(i), pos.getZ(i)];
    const h = pos.getY(i);
    const up = Math.min(1, h / 16);
    // (the foot of the hills the ground's own cover, ground.ts, so they rise out of the land round them)
    const [r, g, bl] = colourAt(x, z, RGB);
    HILL_TINT.setRGB(r, g, bl, THREE.SRGBColorSpace).lerp(HILL_MID, up * up * (3 - 2 * up));
    if (h > 16) HILL_TINT.lerp(HILL_TOP, Math.min(1, (h - 16) / 14) * 0.8);
    HILL_TINT.multiplyScalar(1 - 0.35 * Math.min(1, slopeAt(x, z) / 0.6));
    col.setXYZ(i, HILL_TINT.r, HILL_TINT.g, HILL_TINT.b);
  }
}

/** A piece of the ground, flat, its grid as fine as what covers it needs (ground.ts `groundStep()`) */
const RGB: [number, number, number] = [0, 0, 0];
function groundPlane(x0: number, z0: number, x1: number, z1: number, low: boolean) {
  const step = groundStep(x0, z0, x1, z1, low);
  const nx = Math.max(1, Math.ceil((x1 - x0) / step));
  const nz = Math.max(1, Math.ceil((z1 - z0) / step));
  return new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
}
/**
 * A piece of the ground over the rolls (rolls.ts, docs/blend-plan.md Phase 4), or null where it's flat: its grid on
 * the rolls' lattice (as fine as `groundStep()` asks, in whole shares of a cell, never finer: phones' near grid is
 * coarser than a cell, so they draw a cell a quad), each quad split from its low corner (x, z) to its high one, as
 * `rollsAt()` reads it, so what's drawn is what's walked on
 */
function rolledPlane(x0: number, z0: number, x1: number, z1: number, low: boolean) {
  if (!rollsIn(x0, z0, x1, z1)) return null;
  const step = ROLL.cell / Math.max(1, Math.floor(ROLL.cell / Math.min(ROLL.cell, groundStep(x0, z0, x1, z1, low))));
  const at = (a: number, b: number) => {
    const out = [a];
    for (let v = (Math.floor(a / step) + 1) * step; v < b - 1e-6; v += step) out.push(v);
    out.push(b);
    return out;
  };
  const xs = at(x0, x1);
  const zs = at(z0, z1);
  const pos: number[] = [];
  for (const z of zs) for (const x of xs) pos.push(x, rollsAt(x, z), z);
  const idx: number[] = [];
  const n = xs.length;
  for (let j = 0; j + 1 < zs.length; j++)
    for (let i = 0; i + 1 < n; i++) {
      const a = j * n + i;
      const [b, c, d] = [a + 1, a + n + 1, a + n];
      // (x, z) to (x', z'): the triangle with the cell's (x', z) corner, and the one with its (x, z')
      idx.push(a, c, b, a, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const GROUND_TINT = new THREE.Color();
const ROLL_LOW = new THREE.Color(COVER.bank);
const ROLL_HIGH = new THREE.Color(COVER.dryGrass);
/** The rolls' shade: slopes facing a light from the north-west (x -, z -) a shade brighter, those facing away a shade darker, by `SHADE` a unit of slope (a map's hill shading: a metre or two of rise reads from above, by day or night) */
const SHADE_TO = [-0.6, -0.8] as const;
const SHADE = 3.2;
/** Each vertex of a piece of the ground in what covers it there (ground.ts); over the rolls the lows lusher, the crests drier, the slopes shaded */
/**
 * A piece of the ground over the golf course (golflift.ts, docs/golf-plan.md Phase 2), near or far: `golfMesh()`'s
 * triangles at the course's heights (near, exactly what's walked on; far, a coarser middle with its edges on the near
 * grid's points, so a tile drawn far meets one drawn near with no gap)
 */
function golfPlane(x0: number, z0: number, x1: number, z1: number, far: boolean) {
  const m = golfMesh([x0, z0, x1, z1], far);
  const pos: number[] = [];
  for (let k = 0; k < m.xz.length; k += 2) pos.push(m.xz[k], golfLift(m.xz[k], m.xz[k + 1]) + rollsAt(m.xz[k], m.xz[k + 1]), m.xz[k + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(m.tri);
  g.computeVertexNormals();
  return g;
}
/** The golf course's grass painted: the ground's cover (ground.ts: the course's rough and native grass), a little
 * lighter up its hills and darker down in its hollows */
function paintGolf(g: THREE.BufferGeometry) {
  const pos = g.getAttribute('position');
  const col = g.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const [x, h, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const [r, gr, bl] = colourAt(x, z, RGB);
    GROUND_TINT.setRGB(r, gr, bl, THREE.SRGBColorSpace);
    if (h > 0) GROUND_TINT.lerp(ROLL_HIGH, 0.35 * Math.min(1, h / 10));
    else if (h < 0) GROUND_TINT.lerp(ROLL_LOW, 0.5 * Math.min(1, -h / 2));
    col.setXYZ(i, GROUND_TINT.r, GROUND_TINT.g, GROUND_TINT.b);
  }
}

function paintGround(g: THREE.BufferGeometry) {
  const pos = g.getAttribute('position');
  const col = g.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const [x, h, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const [r, gr, bl] = colourAt(x, z, RGB);
    GROUND_TINT.setRGB(r, gr, bl, THREE.SRGBColorSpace);
    if (h > 0) GROUND_TINT.lerp(ROLL_HIGH, 0.6 * Math.min(1, h / ROLL.up));
    else if (h < 0) GROUND_TINT.lerp(ROLL_LOW, 0.6 * Math.min(1, -h / ROLL.down));
    if (h !== 0) {
      const [gx, gz] = rollGrad(x, z, ROLL.cell / 2);
      GROUND_TINT.multiplyScalar(Math.max(0.7, Math.min(1.3, 1 - SHADE * (gx * SHADE_TO[0] + gz * SHADE_TO[1]))));
    }
    col.setXYZ(i, GROUND_TINT.r, GROUND_TINT.g, GROUND_TINT.b);
  }
}

/**
 * Where a block meets open land (verges.ts, docs/blend-plan.md Phase 3): the slab eases down to the ground over
 * `RAMP` (a bank from its top edge to its foot, in pieces a tile or less long, the top in the block's own cover and
 * the foot in the ground's there, so it blends; its ends closed), and along the foot the district's hedge or low
 * wall, in pieces with gaps between (their coping and the hedge's top near only)
 */
function buildVerges(b: Batch, low: boolean) {
  const PIECE = 10;
  const FOOT = 0.012;
  const hedge = toon(VERGE.hedge);
  const hedgeTop = toon(VERGE.hedgeTop);
  const wall = toon(VERGE.wall);
  const coping = toon(VERGE.coping);
  const at = (p: Pt, n: Pt, d: number, y: number): [number, number, number] => [p[0] + n[0] * d, y, p[1] + n[1] * d];
  for (const v of VERGES) {
    const len = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]);
    const d: Pt = [(v.b[0] - v.a[0]) / len, (v.b[1] - v.a[1]) / len];
    const up: [number, number, number] = [v.n[0] * 0.1, 1, v.n[1] * 0.1];
    const bank = toon(COVER[v.cover]);
    const pieces = Math.max(1, Math.ceil(len / PIECE));
    for (let k = 0; k < pieces; k++) {
      const p: Pt = [v.a[0] + d[0] * ((len * k) / pieces), v.a[1] + d[1] * ((len * k) / pieces)];
      const q: Pt = [v.a[0] + d[0] * ((len * (k + 1)) / pieces), v.a[1] + d[1] * ((len * (k + 1)) / pieces)];
      const g = quad3([at(p, v.n, 0, SLAB), at(q, v.n, 0, SLAB), at(q, v.n, RAMP, FOOT), at(p, v.n, RAMP, FOOT)], up);
      b.add(g, bank);
      // (the foot in the ground's own colour there, ground.ts: painted once the Batch has given it the bank's)
      const col = g.getAttribute('color') as THREE.BufferAttribute;
      for (const i of [2, 3]) {
        const [r, gr, bl] = colourAt(g.getAttribute('position').getX(i), g.getAttribute('position').getZ(i), RGB);
        GROUND_TINT.setRGB(r, gr, bl, THREE.SRGBColorSpace);
        col.setXYZ(i, GROUND_TINT.r, GROUND_TINT.g, GROUND_TINT.b);
      }
    }
    // Its ends closed: a triangle from the slab's top edge down to the foot, facing along it
    for (const [p, s] of [
      [v.a, -1],
      [v.b, 1],
    ] as [Pt, number][])
      b.add(quad3([at(p, v.n, 0, SLAB), at(p, v.n, 0, 0), at(p, v.n, RAMP, 0), at(p, v.n, RAMP, FOOT)], [d[0] * s, 0, d[1] * s]), bank);
    // The hedge or the wall along its foot
    if (!v.edge) continue;
    const { w, h } = EDGE[v.edge];
    for (const piece of edgePieces(v)) {
      const { a, b: e } = pieceLine(v, piece);
      const l = Math.hypot(e[0] - a[0], e[1] - a[1]);
      const n = Math.max(1, Math.ceil(l / PIECE));
      const yaw = Math.atan2(-(e[1] - a[1]), e[0] - a[0]);
      for (let k = 0; k < n; k++) {
        const m: Pt = [a[0] + ((e[0] - a[0]) * (k + 0.5)) / n, a[1] + ((e[1] - a[1]) * (k + 0.5)) / n];
        const seg = l / n;
        if (v.edge === 'hedge') {
          // (phones leave out the lighter top: the hedge itself its full height)
          const hh = low ? h : h - 0.06;
          b.add(new THREE.BoxGeometry(seg, hh, w).rotateY(yaw).translate(m[0], hh / 2, m[1]), hedge);
          if (!low) b.detail(() => b.add(new THREE.BoxGeometry(seg - 0.04, 0.06, w - 0.06).rotateY(yaw).translate(m[0], h - 0.03, m[1]), hedgeTop));
        } else {
          b.add(new THREE.BoxGeometry(seg, h - 0.05, w).rotateY(yaw).translate(m[0], (h - 0.05) / 2, m[1]), wall);
          b.detail(() => b.add(new THREE.BoxGeometry(seg + 0.02, 0.05, w + 0.08).rotateY(yaw).translate(m[0], h - 0.025, m[1]), coping));
        }
      }
    }
  }
}

/** A rectangle less the parts of it inside `holes` (x0, z0, x1, z1 each): up to four pieces a hole */
function minusRects(r: Rect, holes: Rect[]): Rect[] {
  let out: Rect[] = [r];
  for (const [hx0, hz0, hx1, hz1] of holes)
    out = out.flatMap((q): Rect[] => {
      const [x0, z0, x1, z1] = q;
      if (hx0 >= x1 || hx1 <= x0 || hz0 >= z1 || hz1 <= z0) return [q];
      const [a, c] = [Math.max(z0, hz0), Math.min(z1, hz1)];
      const pieces: Rect[] = [
        [x0, z0, x1, a],
        [x0, c, x1, z1],
        [x0, a, Math.max(x0, hx0), c],
        [Math.min(x1, hx1), a, x1, c],
      ];
      return pieces.filter((p) => p[2] - p[0] > 1e-6 && p[3] - p[1] > 1e-6);
    });
  return out;
}

/** The Docks' water (docks.ts): the basin and its mouth from the river's quay line, at the river's height, all of it deep */
function basinWater() {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [x0, z0, x1, z1] of [CHANNEL, BASIN]) {
    const k = pos.length / 3;
    pos.push(x0, WATER_Y, z0, x1, WATER_Y, z0, x1, WATER_Y, z1, x0, WATER_Y, z1);
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('shore', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(1), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return new THREE.Mesh(g, riverMat);
}

/**
 * The Docks' quay walls (docks.ts): from the quays' edge down into the water all round the basin and its mouth,
 * facing the water, in pieces no longer than a tile's share; under the avenue over the mouth, the bridge's
 * concrete deck (its asphalt, the promenade and its sidewalk on top are the street's and the plan's); and the dry
 * dock off the basin's east wall (Phase 3): its walls down to its floor, the floor, and its caisson in the wall's line
 */
function basinWalls(b: Batch) {
  const wall = toon(BANK.wall);
  const deck = toon('#8a879c');
  const UNDER = WATER_Y - 0.25;
  const PIECE = 10;
  const run = (ax: number, az: number, bx: number, bz: number, face: [number, number, number]) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / PIECE));
    for (let i = 0; i < n; i++) {
      const [p, q] = [i / n, (i + 1) / n];
      const [x0, z0, x1, z1] = [ax + (bx - ax) * p, az + (bz - az) * p, ax + (bx - ax) * q, az + (bz - az) * q];
      b.add(quad3([[x0, 0, z0], [x1, 0, z1], [x1, UNDER, z1], [x0, UNDER, z0]], face), wall);
    }
  };
  const [cx0, cz0, cx1] = CHANNEL;
  const [bx0, bz0, bx1, bz1] = BASIN;
  run(cx0, cz0, cx0, bz0, [1, 0, 0]);
  run(cx1, cz0, cx1, bz0, [-1, 0, 0]);
  run(bx0, bz0, cx0, bz0, [0, 0, 1]);
  run(cx1, bz0, bx1, bz0, [0, 0, 1]);
  run(bx0, bz0, bx0, bz1, [1, 0, 0]);
  // (the east wall broken where the dry dock's caisson stands in its line)
  const [ddx0, ddz0, ddx1, ddz1] = DRY_DOCK;
  run(bx1, bz0, bx1, ddz0, [-1, 0, 0]);
  run(bx1, ddz1, bx1, bz1, [-1, 0, 0]);
  run(bx0, bz1, bx1, bz1, [0, 0, -1]);
  // The dry dock: its walls from the quay down to its floor, facing in; the floor; the caisson across its west end
  // (steel, its top level with the quay, its face to the basin down into the water)
  const pit = (ax: number, az: number, bx: number, bz: number, face: [number, number, number]) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / PIECE));
    for (let i = 0; i < n; i++) {
      const [p, q] = [i / n, (i + 1) / n];
      const [x0, z0, x1, z1] = [ax + (bx - ax) * p, az + (bz - az) * p, ax + (bx - ax) * q, az + (bz - az) * q];
      b.add(quad3([[x0, 0, z0], [x1, 0, z1], [x1, DOCK_FLOOR, z1], [x0, DOCK_FLOOR, z0]], face), wall);
    }
  };
  const cx = ddx0 + CAISSON;
  pit(cx, ddz0, ddx1, ddz0, [0, 0, 1]);
  pit(cx, ddz1, ddx1, ddz1, [0, 0, -1]);
  pit(ddx1, ddz0, ddx1, ddz1, [-1, 0, 0]);
  for (let x = cx; x < ddx1 - 1e-6; x += PIECE) {
    const x1 = Math.min(ddx1, x + PIECE);
    b.add(quad3([[x, DOCK_FLOOR, ddz0], [x, DOCK_FLOOR, ddz1], [x1, DOCK_FLOOR, ddz1], [x1, DOCK_FLOOR, ddz0]], [0, 1, 0]), deck);
  }
  b.box(ddx0, Math.min(UNDER, DOCK_FLOOR), ddz0 + 0.004, CAISSON, SLAB + 0.02 - Math.min(UNDER, DOCK_FLOOR), ddz1 - ddz0 - 0.008, toon('#3a4150'));
  // (the deck's sides a hair inside the walls it spans between)
  const [dx0, dz0, dx1, dz1] = DOCK_BRIDGE;
  b.box(dx0 + 0.01, -0.7, dz0 + 0.01, dx1 - dx0 - 0.02, 0.7 - 0.006, dz1 - dz0 - 0.02, deck);
}

/**
 * The ground. `lots` picks a surface for a block (by its plan id, like 'dt-c' or
 * 'district-N1') or for a landmark's own lot inside its block (by its old block, layout.ts SEATS).
 */
export function buildGround(scene: THREE.Scene, lots: Record<string, LotKind>, low = false) {
  const [e0, e1] = EXT;
  const b = new Batch();

  // Grass everywhere, a tile at a time (growth plan Phase 5), and on past the edge to the wall's foot
  // (so they stand on land, not on nothing); then the river cut in on top
  const grass = toon(COVER.rough);
  const [g0, g1] = [e0 - SKIRT, e1 + SKIRT];
  for (const [i, j] of tilesIn(g0, g0, g1 - 1e-6, g1 - 1e-6)) {
    const [x0, z0, x1, z1] = [Math.max(g0, i * TILE), Math.max(g0, j * TILE), Math.min(g1, (i + 1) * TILE), Math.min(g1, (j + 1) * TILE)];
    // (none over the river's band: its banks are riverBanks()'s, down to the water under the streets)
    for (const [a, c] of [
      [z0, Math.min(z1, RIVER[0])],
      [Math.max(z0, RIVER[1]), z1],
    ])
      if (c > a)
        // (nor over the Docks' basin and its mouth, their water down under the quays: docks.ts; nor over Lot 9's
        // tunnel's open cuttings, lot9.ts: its walls go down to its floor, lot9-3d.ts; nor under the Circus, its sunken
        // plaza and subways, circus.ts, nor the underpasses' ramps, underpasses.ts: the streets and the blocks' slabs,
        // holed over them, cover the rest; nor under Degen's stair's well, the den's steps going down in it under his
        // room's floor: home.ts, docs/house-plan.md Phase 3)
        for (const [px0, pz0, px1, pz1] of minusRects([x0, a, x1, c], [BASIN, CHANNEL, DRY_DOCK, ...TUNNEL_HOLES, ...GROUND_HOLES, LAKE_HOLE, GRAND_HOLE, STAIR.well])) {
          const hill = hillsPlane(px0, pz0, px1, pz1);
          // (the golf course: its grid near, a coarser one of its points far, golflift.ts, docs/golf-plan.md Phase 2)
          if (!hill && golfIn(px0, pz0, px1, pz1)) {
            const near = golfPlane(px0, pz0, px1, pz1, false);
            const far = golfPlane(px0, pz0, px1, pz1, true);
            b.detail(() => b.add(near, grass), 'near');
            b.detail(() => b.add(far, grass), 'far');
            paintGolf(near);
            paintGolf(far);
            continue;
          }
          // (the open land outside the town rolls, rolls.ts; flat everywhere anything stands)
          const flat = hill ? null : (rolledPlane(px0, pz0, px1, pz1, low) ?? groundPlane(px0, pz0, px1, pz1, low));
          b.add(hill ?? flat!, grass);
          // (painted over the grass's colour once the Batch has given it one: the shared paint's colour is per vertex;
          // what covers the ground, ground.ts, docs/blend-plan.md Phase 2)
          if (hill) tintHills(hill);
          else paintGround(flat!);
        }
  }
  // Past the wall (wall.ts, docs/wall-plan.md Phase 2): the last of the land, a tile at a time, under the murk
  // (wall3d.ts); the wall stands over the seam
  const [l0, l1] = [WALL_LAND[0], WALL_LAND[2]];
  const [r0, r1] = [WALL_OUTER[0] - RIVER_PAST, WALL_OUTER[2] + RIVER_PAST];
  for (const [i, j] of tilesIn(l0, l0, l1 - 1e-6, l1 - 1e-6)) {
    const r: Rect = [Math.max(l0, i * TILE), Math.max(l0, j * TILE), Math.min(l1, (i + 1) * TILE), Math.min(l1, (j + 1) * TILE)];
    // (and not over the river, which runs on under the wall through its culverts and a little past it: Phase 5)
    for (const [px0, pz0, px1, pz1] of minusRects(r, [[g0, g0, g1, g1], [r0, RIVER[0], r1, RIVER[1]]])) {
      const flat = groundPlane(px0, pz0, px1, pz1, low);
      b.add(flat, grass);
      paintGround(flat);
    }
  }
  // The river between its edges (river.ts: straight quays, banks it pulls back from), and its banks
  // (on past the edge with the grass, under the wall through its culverts and a little past it into the murk, walled
  // at its ends there: docs/wall-plan.md Phase 5)
  scene.add(riverWater(r0, r1));
  riverBanks(b, r0, r1);
  // The Docks' basin and its mouth (docks.ts): water at the river's height between stone quay walls, the avenue over
  // the mouth on a deck
  scene.add(basinWater());
  basinWalls(b);

  // A promenade on each bank: between the north-bank avenue and the water, and the water and the south bank avenue
  const northBank = EW_ROADS.filter((r) => r.c < RIVER[0]).at(-1)!;
  const southBank = EW_ROADS.find((r) => r.c === SOUTH_ROAD)!;
  const promenade = toon('#4a4388');
  // (broken under Harbour Bridge's deck and its anchorages, harbour.ts, and the swing bridge's, swingbridge.ts)
  for (const [z0, z1] of [
    [northBank.c + northBank.half, RIVER[0] - 0.25],
    [RIVER[1] + 0.25, southBank.c - southBank.half],
  ])
    for (const [x0, x1] of [
      [e0, SWING_RECT[0]],
      [SWING_RECT[2], HX - HARBOUR_HALF],
      [HX + HARBOUR_HALF, e1],
    ])
      b.box(x0, 0, z0, x1 - x0, 0.05, z1 - z0, promenade);
  // Lamps along the water, reaching out over the walk (clear of the bridges)
  const nearBridge = (x: number) => !offBridges(x, 0.9) || !offFootbridge(x, 0.6);
  // (the north bank's carried on west along Uptown, the boulevard's line: uptown.ts)
  for (let x = PROMENADE.x[0]; x <= PROMENADE.x[1]; x += 6)
    if (!nearBridge(x)) {
      // (none in a river bus gangway's way, riverbus.ts)
      if (!atGangway('north', x, 0.6)) addLamp(x, RIVER[0] - 0.4, Math.PI / 2, 0.05);
      if (!atGangway('south', x, 0.6)) addLamp(x, RIVER[1] + 0.4, -Math.PI / 2, 0.05);
    }

  // Roads: asphalt, and down each avenue a raised median (broken at crossings and over the river)
  const asphalt = toon(ROAD.asphalt);
  // (downtown's two small east-west roads not across the Strip: layout.ts STRIP_GAP, strip.ts; its streets are strip3d.ts's)
  EW_ROADS.forEach((r, i) => {
    const [lo, hi] = townRun('ew', i);
    for (const [a0, a1] of cutOut(i in STRIP_GAP ? [[lo, STRIP_GAP[i][0]], [STRIP_GAP[i][1], hi]] : [[lo, hi]], plazaGap('ew', i))) b.box(a0, 0, r.c - r.half, a1 - a0, 0.03, r.half * 2, asphalt);
  });
  // (the north-south roads with no bridge end at the bank avenues: river plan step 1)
  const bridged = (r: Road) => BRIDGED_NS.includes(NS_ROADS.indexOf(r));
  for (const r of NS_ROADS) {
    // (the town piece only: past it a country road, rural3d.ts)
    const [lo, hi] = townRun('ns', NS_ROADS.indexOf(r));
    if (bridged(r)) {
      // (but over Harbour Bridge, whose deck is its own: harbour3d.ts)
      b.box(r.c - r.half, 0.002, lo, r.half * 2, 0.03, HZ0 - lo, asphalt);
      b.box(r.c - r.half, 0.002, HZ1, r.half * 2, 0.03, hi - HZ1, asphalt);
    } else {
      // (the short ones from the Parkway: docs/mall-plan.md)
      const top = SHORT_NS[NS_ROADS.indexOf(r)] ?? lo;
      for (const [a0, a1] of cutOut([[top, RING_HI]], plazaGap('ns', NS_ROADS.indexOf(r)))) b.box(r.c - r.half, 0.002, a0, r.half * 2, 0.03, a1 - a0, asphalt);
      b.box(r.c - r.half, 0.002, SOUTH_ROAD, r.half * 2, 0.03, hi - SOUTH_ROAD, asphalt);
    }
  }
  const median = toon(COVER.median);
  const kerbTop = toon(KERB.town);
  /** Stretches of a road between the roads crossing it (and any other gaps, like the river) */
  const runsBetween = (cross: Road[], gaps: [number, number][] = []): [number, number][] => {
    const cuts = [...cross.map((r): [number, number] => [r.c - r.half - 0.2, r.c + r.half + 0.2]), ...gaps].sort((p, q) => p[0] - q[0]);
    const runs: [number, number][] = [];
    let at = e0;
    for (const [c0, c1] of cuts) {
      if (c0 > at) runs.push([at, c0]);
      at = Math.max(at, c1);
    }
    if (at < e1) runs.push([at, e1]);
    return runs;
  };
  // Over the river: no road at all where there's no bridge; the east avenue's is Harbour Bridge (harbour3d.ts draws
  // its median and lines, the el's posts stand on it)
  const river = (r: Road): [number, number][] => [...(bridged(r) ? [[HZ0, HZ1] as [number, number]] : [[RING_HI, SOUTH_ROAD] as [number, number]]), ...(NS_ROADS.indexOf(r) in SHORT_NS ? [[e0, SHORT_NS[NS_ROADS.indexOf(r)] + 2] as [number, number]] : [])];
  for (const r of EW_ROADS)
    if (r.lanes === 2)
      for (const [a0, a1] of runsBetween(NS_ROADS, [...highwayGaps('ew', EW_ROADS.indexOf(r)), ...ruralGaps('ew', EW_ROADS.indexOf(r))])) {
        b.box(a0, 0, r.c - MEDIAN / 2, a1 - a0, SLAB, MEDIAN, kerbTop);
        b.box(a0, SLAB, r.c - MEDIAN / 2 + 0.06, a1 - a0, 0.005, MEDIAN - 0.12, median);
      }
  for (const r of NS_ROADS)
    if (r.lanes === 2)
      for (const [a0, a1] of runsBetween(EW_ROADS, [...river(r), ...highwayGaps('ns', NS_ROADS.indexOf(r)), ...ruralGaps('ns', NS_ROADS.indexOf(r))])) {
        b.box(r.c - MEDIAN / 2, 0, a0, MEDIAN, SLAB, a1 - a0, kerbTop);
        b.box(r.c - MEDIAN / 2 + 0.06, SLAB, a0, MEDIAN - 0.12, 0.005, a1 - a0, median);
      }
  // Downtown's ring avenue, and the north one on west past Uptown and Westlake Park: Uptown's planting carried on along its
  // median (ringstreet.ts, docs/blend-plan.md Phases 6b and 6c):
  // a clipped hedge, and slim columnar trees along it (but under the el)
  {
    const hedge = toon(PLANT.hedge);
    const hedgeTop = toon(PLANT.hedgeTop);
    const column = toon(TREE.column);
    const trunk = toon(TREE.columnTrunk);
    const y = SLAB + 0.005;
    const stem = new THREE.CylinderGeometry(0.05, 0.06, 0.7, 6, 1, true);
    const crown = new THREE.SphereGeometry(0.26, 8, 6).scale(1, 4.2, 1);
    const stems: THREE.Matrix4[] = [];
    const crowns: THREE.Matrix4[] = [];
    for (const r of RING_MEDIAN) {
      const box = (from: number, to: number, y0: number, h: number, w: number, m: THREE.Material) =>
        r.alongX ? b.box(from, y0, r.c - w / 2, to - from, h, w, m) : b.box(r.c - w / 2, y0, from, w, h, to - from, m);
      box(r.a, r.b, y, RING_HEDGE.h, RING_HEDGE.w, hedge);
      box(r.a + 0.02, r.b - 0.02, y + RING_HEDGE.h, 0.006, RING_HEDGE.w - 0.04, hedgeTop);
      for (const v of r.trees) {
        const [x, z] = r.alongX ? [v, r.c] : [r.c, v];
        stems.push(new THREE.Matrix4().makeTranslation(x, y + RING_HEDGE.h + 0.25, z));
        crowns.push(new THREE.Matrix4().makeTranslation(x, y + RING_HEDGE.h + 1.5, z));
      }
    }
    b.instances(stem, trunk, stems).instances(crown, column, crowns);
  }

  // Bridges over the river: the road and its sidewalks, with rails, on a concrete deck over piers down into the water
  // (river plan step 2: the water lies WATER_Y under the streets). Harbour Bridge, the east avenue's, is a landmark of
  // its own (harbour3d.ts); the ring highway crosses on its viaduct (viaduct3d.ts). In stretches, none longer than a tile's share (tileBatch).
  const rail = toon('#c9c4e6');
  const deck = toon('#8a879c');
  const pier = toon('#77748a');
  const [bz0, bz1] = [RIVER[0] - 0.6, RIVER[1] + 0.6];
  const STRETCH = 10;
  for (const r of riverBridges()) {
    // (the ring highway's are its viaduct's river spans, viaduct3d.ts)
    if (r.street === HARBOUR_STREET || r.street === SWING_STREET || r.street === 'highway') continue;
    const w = r.half + WALK_W;
    for (let z0 = bz0; z0 < bz1 - 1e-6; z0 += STRETCH) {
      const z1 = Math.min(bz1, z0 + STRETCH);
      b.box(r.c - w, 0, z0, w * 2, 0.06, z1 - z0, toon('#34314f'));
      b.box(r.c - w, 0.06, z0, WALK_W, SLAB - 0.06, z1 - z0, kerbTop);
      b.box(r.c + r.half, 0.06, z0, WALK_W, SLAB - 0.06, z1 - z0, kerbTop);
      // (the deck's underside, its edge a hair outside the road's)
      b.box(r.c - w - 0.01, -0.7, z0, w * 2 + 0.02, 0.7 - 0.006, z1 - z0, deck);
      for (const side of [r.c - w - 0.05, r.c + w - 0.05]) {
        b.box(side, SLAB, z0, 0.1, 0.08, z1 - z0, rail);
        b.box(side, SLAB + 0.45, z0, 0.1, 0.06, z1 - z0, rail);
      }
    }
    for (const side of [r.c - w - 0.05, r.c + w - 0.05])
      for (let z = bz0; z <= bz1; z += 0.75) b.box(side, SLAB, z, 0.1, 0.45, 0.1, rail);
    // Piers under it between the boats' lanes (liberty.ts BOAT_LANES), clear of them
    for (const z of BRIDGE_PIERS) b.box(r.c - w + 0.4, WATER_Y - 0.3, z - PIER_HALF, w * 2 - 0.8, -0.7 - (WATER_Y - 0.3) - 0.01, PIER_HALF * 2, pier);
  }

  // Diagonals: asphalt wide enough to fill the corners where their sidewalks meet the cross streets' (the kerbs cover the rest)
  // (the cars' only: the south-west one is a promenade's slab now, docs/emporium-plan.md Phase 1)
  for (const d of CAR_DIAGONALS) {
    const [ax, az] = d.from;
    const [bx, bz] = d.to;
    const len = Math.hypot(bx - ax, bz - az);
    const g = new THREE.BoxGeometry(len, 0.03, (LANE + WALK_W + 0.6) * 2).rotateY(Math.atan2(-(bz - az), bx - ax)).translate((ax + bx) / 2, 0.019, (az + bz) / 2);
    b.add(g, asphalt);
  }

  // Block slabs: the sidewalk round every block (the kerb) and the lot inside: downtown's blocks, the districts and the extra lots
  const kerb = toon(KERB.town);
  // (The Trenches' sidewalks are plain grey concrete, their yards worn concrete: the grit step)
  const trenchKerb = toon(KERB.grit);
  // The kerb blended at The Trenches' edge (lampmix.ts `kerbShare()`, the polish plan's Phase 10): a slab with the
  // seam's band across it is painted vertex by vertex from the town's stone to the grit's grey, so the two colours
  // meet in the middle of the west ring avenue instead of switching on a line
  const [town, grit] = [new THREE.Color(KERB.town), new THREE.Color(KERB.grit)];
  const blended = (poly: Pt[]) => poly.some(([x, z]) => kerbShare(x, z) > 0.001) && poly.some(([x, z]) => kerbShare(x, z) < 0.999);
  const kerbAt = (x: number, _y: number, z: number, c: THREE.Color) => c.copy(town).lerp(grit, kerbShare(x, z));
  const slabKerb = (slab: Pt[], g: THREE.BufferGeometry, plain: THREE.Material) => (blended(slab) ? b.shade(g, kerbAt) : b.add(g, plain));
  PLAN.blocks.forEach((blk, i) => {
    // (The bends' outer sidewalks are drawn as one kerb each, below)
    if (blk.id.startsWith('kerb-')) return;
    const slab = PLAN.slabs[i];
    if (blk.id.startsWith('trench-')) {
      slabKerb(slab, slabPoly(slab, SLAB), trenchKerb);
      b.add(flatPoly(insetPoly(blk.poly, 0.4), SLAB + 0.005, YARD_REPEAT), LOTS.yard);
      return;
    }
    // (the Docks' as The Trenches': grey sidewalks, worn concrete, in pieces a tile each round the basin; their strips
    // along the basin's south quay and over its mouth all sidewalk; Endswood's the same, docs/estate-plan.md; and Ironside
    // Works', docs/industry-plan.md)
    if (blk.ref === 'docks' || blk.ref === 'southyards' || blk.ref === 'endswood' || blk.ref === 'ironside') {
      const [walls, ...top] = tiledSlab(slab, SLAB);
      b.add(walls, trenchKerb);
      if (!blk.walk) for (const g of top) b.add(g, trenchKerb);
      else {
        for (const g of tiled(slab, SLAB, YARD_REPEAT)) b.add(g, LOTS.yard);
        b.add(ring(slab, blk.walk + 0.4, WALK_RING), trenchKerb);
      }
      return;
    }
    // (the south's grassed blocks, on its rolling ground: the sidewalk a ring and the lot inside it side by side, sharing
    // their edge, neither over the other. One over the other a few millimetres apart, each is split into its own
    // faces as it's lifted onto the ground, up to a centimetre apart in places, and each showed through the other in
    // shards: docs/endswood-repair-plan.md Phase 4)
    if (blk.ref === 'south' && blk.walk && !isRect(slab)) {
      const inner: Pt[] = [];
      slabKerb(slab, tiledSlab(slab, SLAB)[0], kerb);
      slabKerb(slab, ring(slab, blk.walk + 0.4, SLAB, inner), kerb);
      const lot = LOTS[lots[blk.id] ?? 'grass'];
      if (bigPoly(slab)) for (const g of tiled(inner, SLAB)) b.add(g, lot);
      else b.add(flatPoly(inner, SLAB), lot);
      return;
    }
    const kind: LotKind =
      lots[blk.id] ??
      // (Uptown's lots paved round its towers; its open lots' earth is uptown3d.ts's, behind their hoardings)
      (blk.ref === 'sunridge' ? 'dryGrass' : blk.ref === 'garage' || blk.id === 'mall-park' ? 'concrete' : blk.ref === 'mall' || blk.ref === 'market' || blk.ref === 'units' || blk.ref === 'uptown' || (DRIVE_BLOCKS as readonly string[]).includes(blk.id) ? 'paving' : blk.use === 'park' ? 'grass' : blk.id.startsWith('dt-') ? 'paving' : 'grass');
    if (isRect(slab) && !bigPoly(slab)) {
      const [x0, z0] = [Math.min(...slab.map((p) => p[0])), Math.min(...slab.map((p) => p[1]))];
      const [x1, z1] = [Math.max(...slab.map((p) => p[0])), Math.max(...slab.map((p) => p[1]))];
      slabKerb(slab, new THREE.BoxGeometry(x1 - x0, SLAB, z1 - z0).translate((x0 + x1) / 2, SLAB / 2, (z0 + z1) / 2), kerb);
      b.box(x0 + WALK_W + 0.4, SLAB, z0 + WALK_W + 0.4, x1 - x0 - (WALK_W + 0.4) * 2, 0.005, z1 - z0 - (WALK_W + 0.4) * 2, LOTS[kind]);
    } else if (bigPoly(slab)) {
      // (a big one, a park's: in pieces a tile each. Its top is the lot itself, the sidewalk a ring laid on it: a lot
      // a few millimetres over a slab that size would flicker through it far off)
      const [walls, ...top] = tiledSlab(slab, SLAB);
      slabKerb(slab, walls, kerb);
      for (const g of top) b.add(g, LOTS[kind]);
      slabKerb(slab, ring(slab, blk.walk + 0.4, WALK_RING), kerb);
    } else {
      slabKerb(slab, slabPoly(slab, SLAB), kerb);
      // (A bend's outer sidewalk is all sidewalk: no lot)
      if (blk.walk) b.add(flatPoly(insetPoly(blk.poly, 0.4), SLAB + 0.003), LOTS[kind]);
    }
  });
  // The landmarks' own lots inside their blocks (grass round the Signal tower, concrete in the compound...)
  for (const [k, kind] of Object.entries(lots))
    if (SEATS[k]) {
      const [ox, oz] = SEATS[k];
      b.box(ox + 0.2, SLAB, oz + 0.2, BS - 0.4, 0.008, BS - 0.4, LOTS[kind]);
    }
  // The plots' and lots' pads on their blocks' lawns: a paved rim round each (the lots their own ground)
  const rim = toon(COVER.concrete);
  const padGround: Record<string, LotKind> = { garage: 'concrete', market: 'paving', units: 'paving' };
  for (const p of PADS) {
    const [x0, z0, x1, z1] = p.rect;
    b.box(x0, SLAB, z0, x1 - x0, 0.007, z1 - z0, rim);
    b.box(x0 + 0.3, SLAB, z0 + 0.3, x1 - x0 - 0.6, 0.01, z1 - z0 - 0.6, padGround[p.id] ? LOTS[padGround[p.id]] : toon(COVER.pad));
  }
  buildVerges(b, low);
  // The bending streets: asphalt wide enough to fill their corners at the avenues (the kerbs cover the rest)
  for (const bend of BENDS) {
    const hw = BEND_REACH + 0.4;
    const l = offsetLine(bend.pts, -hw);
    const r = offsetLine(bend.pts, hw);
    const pos: number[] = [];
    // Each triangle wound to face up (seen from above, whichever way the curve runs)
    const tri = (p: Pt, q: Pt, t: Pt) => {
      const up = (q[1] - p[1]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[1] - p[1]) > 0;
      for (const v of up ? [p, q, t] : [p, t, q]) pos.push(v[0], 0.033, v[1]);
    };
    for (let i = 1; i < bend.pts.length; i++) {
      tri(l[i - 1], r[i - 1], r[i]);
      tri(l[i - 1], r[i], l[i]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i));
    b.add(g, asphalt);
  }

  // The bends' outer sidewalks: one continuous raised kerb, broken where a road crosses
  BENDS.forEach((bend, bi) => {
    const out = OUTSIDE[bi];
    const near = offsetLine(bend.pts, out * LANE);
    const far = offsetLine(bend.pts, out * BEND_REACH);
    const top: number[] = [];
    const wall: number[] = [];
    // A quad from four corners, wound to face `up` (the top) or away from the road / out of town (the walls)
    const quad = (list: number[], a: number[], c: number[], d: number[], e: number[], face: [number, number, number]) => {
      const cr = [(c[1] - a[1]) * (d[2] - a[2]) - (c[2] - a[2]) * (d[1] - a[1]), (c[2] - a[2]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[2] - a[2]), (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0])];
      const ok = cr[0] * face[0] + cr[1] * face[1] + cr[2] * face[2] > 0;
      for (const v of ok ? [a, c, d, a, d, e] : [a, d, c, a, e, d]) list.push(...v);
    };
    const runs = KERB_RUNS[bi];
    for (let i = 1; i < bend.pts.length; i++) {
      // (a run's last segment trimmed to where it meets the road, H14: outer.ts KERB_TRIMS)
      const trim = KERB_TRIMS[bi][i - 1];
      if (!runs[i - 1] && !trim) continue;
      const lerp = (a: Pt, c: Pt, f: number): Pt => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f];
      let [n0, n1, f0, f1] = [near[i - 1], near[i], far[i - 1], far[i]];
      if (trim && trim.from === 0) [n1, f1] = [lerp(n0, n1, trim.t), lerp(f0, f1, trim.t)];
      if (trim && trim.from === 1) [n0, f0] = [lerp(n1, n0, trim.t), lerp(f1, f0, trim.t)];
      quad(top, [n0[0], SLAB, n0[1]], [n1[0], SLAB, n1[1]], [f1[0], SLAB, f1[1]], [f0[0], SLAB, f0[1]], [0, 1, 0]);
      const towards = (from: Pt, to: Pt): [number, number, number] => [to[0] - from[0], 0, to[1] - from[1]];
      quad(wall, [n0[0], 0, n0[1]], [n1[0], 0, n1[1]], [n1[0], SLAB, n1[1]], [n0[0], SLAB, n0[1]], towards(f0, n0));
      quad(wall, [f0[0], 0, f0[1]], [f1[0], 0, f1[1]], [f1[0], SLAB, f1[1]], [f0[0], SLAB, f0[1]], towards(n0, f0));
      // Ends of a run
      if (i === 1 || !runs[i - 2] || trim?.from === 1) quad(wall, [n0[0], 0, n0[1]], [f0[0], 0, f0[1]], [f0[0], SLAB, f0[1]], [n0[0], SLAB, n0[1]], towards(n1, n0));
      if (i === bend.pts.length - 1 || !runs[i] || trim?.from === 0) quad(wall, [n1[0], 0, n1[1]], [f1[0], 0, f1[1]], [f1[0], SLAB, f1[1]], [n1[0], SLAB, n1[1]], towards(n0, n1));
    }
    for (const list of [top, wall]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
      g.computeVertexNormals();
      b.add(g, kerb);
    }
  });

  // (The ring highway is raised on its viaduct since docs/highway-plan.md Phase 2: viaduct3d.ts draws it)
  // Lamps along the diagonals
  for (const l of DIAGONAL_LAMPS) addLamp(l.at[0], l.at[1], l.ry);
  b.build(scene, { cast: false, receive: true });

  // Lane markings and crosswalks, instanced: a dashed yellow centre line on streets,
  // white dashes between an avenue's lanes, zebra crossings on every arm of every crossing
  const dashes: THREE.Matrix4[] = [];
  const whites: THREE.Matrix4[] = [];
  const zebra: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const lines = (r: Road) => (r.lanes === 1 ? [{ off: 0, yellow: true }] : [-1, 1].map((sd) => ({ off: sd * (MEDIAN / 2 + LANE), yellow: false })));
  for (const r of EW_ROADS)
    for (const { off, yellow } of lines(r))
      for (const [a0, a1] of runsBetween(NS_ROADS, [...highwayGaps('ew', EW_ROADS.indexOf(r)), ...stripGap(EW_ROADS.indexOf(r)), ...ruralGaps('ew', EW_ROADS.indexOf(r)), ...plazaGap('ew', EW_ROADS.indexOf(r))]))
        for (let p = a0 + 0.4; p < a1 - 0.3; p += 1.1) (yellow ? dashes : whites).push(m.clone().compose(new THREE.Vector3(p, 0.036, r.c + off), q0, new THREE.Vector3(0.55, 0.01, 0.07)));
  for (const r of NS_ROADS)
    for (const { off, yellow } of lines(r))
      for (const [a0, a1] of runsBetween(EW_ROADS, [...river(r), ...highwayGaps('ns', NS_ROADS.indexOf(r)), ...ruralGaps('ns', NS_ROADS.indexOf(r)), ...plazaGap('ns', NS_ROADS.indexOf(r))]))
        for (let p = a0 + 0.4; p < a1 - 0.3; p += 1.1) (yellow ? dashes : whites).push(m.clone().compose(new THREE.Vector3(r.c + off, 0.038, p), q0, new THREE.Vector3(0.07, 0.01, 0.55)));
  for (const nr of NS_ROADS)
    for (const er of EW_ROADS) {
      // A diagonal coming in from one corner: no zebras on the two arms it crosses
      const diag = CAR_DIAGONALS.map((d) => (d.from[0] === nr.c && d.from[1] === er.c ? d.to : d.to[0] === nr.c && d.to[1] === er.c ? d.from : null)).find(Boolean);
      const sx = diag ? Math.sign(diag[0] - nr.c) : 0;
      const sz = diag ? Math.sign(diag[1] - er.c) : 0;
      // Across the east-west road, either side of the crossing
      // (none on an arm into the Emporium's plaza: layout.ts CAR_FREE)
      const [i, j] = [NS_ROADS.indexOf(nr), EW_ROADS.indexOf(er)];
      for (const side of [-1, 1])
        if (side !== sx && !carFree('ew', j, nr.c + side * 4))
          for (let k = er.c - er.half + 0.16; k < er.c + er.half - 0.1; k += 0.32) zebra.push(m.clone().compose(new THREE.Vector3(nr.c + side * (nr.half + 0.45), 0.04, k), q0, new THREE.Vector3(0.55, 0.01, 0.17)));
      // Across the north-south road (where it carries on: not over the river where there's no bridge)
      const ends = bridged(nr) ? 0 : er.c === RING_HI ? 1 : er.c === SOUTH_ROAD ? -1 : 0;
      for (const side of [-1, 1])
        if (side !== sz && side !== ends && !carFree('ns', i, er.c + side * 4))
          for (let k = nr.c - nr.half + 0.16; k < nr.c + nr.half - 0.1; k += 0.32) zebra.push(m.clone().compose(new THREE.Vector3(k, 0.042, er.c + side * (er.half + 0.45)), q0, new THREE.Vector3(0.17, 0.01, 0.55)));
    }
  // A dashed centre line round each bend, clear of the roads it crosses
  for (const bend of BENDS) {
    let carry = 0;
    for (let i = 1; i < bend.pts.length; i++) {
      const [a, c] = [bend.pts[i - 1], bend.pts[i]];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const [ux, uz] = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-uz, ux));
      for (let p = carry; p < len; p += 1.1) {
        const [x, z] = [a[0] + ux * p, a[1] + uz * p];
        if (NS_ROADS.some((r) => Math.abs(x - r.c) < r.half + 1.4) || EW_ROADS.some((r) => Math.abs(z - r.c) < r.half + 1.4)) continue;
        dashes.push(m.clone().compose(new THREE.Vector3(x, 0.037, z), q, new THREE.Vector3(0.55, 0.01, 0.07)));
      }
      carry = (carry - len) % 1.1;
      if (carry < 0) carry += 1.1;
    }
  }
  // A dashed centre line down each diagonal, clear of the crossings at its ends
  for (const d of CAR_DIAGONALS) {
    const [ax, az] = d.from;
    const [bx, bz] = d.to;
    const len = Math.hypot(bx - ax, bz - az);
    const [ux, uz] = [(bx - ax) / len, (bz - az) / len];
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-uz, ux));
    for (let p = 6; p < len - 3.6; p += 1.1) dashes.push(m.clone().compose(new THREE.Vector3(ax + ux * p, 0.037, az + uz * p), q, new THREE.Vector3(0.55, 0.01, 0.07)));
  }
  // Flat: two triangles a marking (thousands of them), lying on the asphalt; merged with the city's
  // fixed geometry, so they're split by tile and only the ones in view are drawn (tileBatch() in kit.ts)
  const unit = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const marks = new Batch();
  marks.instances(unit, neon(ROAD.yellow, 0.9, 1.1), dashes).instances(unit, toon(ROAD.line), whites).instances(unit, toon(ROAD.zebra), zebra);
  marks.build(scene, { cast: false, receive: true });

  // Neon streaks on wet asphalt (only visible in the rain, at dusk and night): one mesh,
  // shown only while it's raining (index.ts hides it when the sheen is off)
  const sb = new Batch();
  for (let i = 0; i < 70; i++) {
    const alongX = rand() < 0.5;
    const r = CORE_ROADS[Math.floor(rand() * CORE_ROADS.length)];
    const s = rand() * DOWNTOWN;
    const across = r - LANE + rand() * LANE * 2;
    const g = new THREE.PlaneGeometry(0.35, 2.4).rotateX(-Math.PI / 2);
    if (alongX) g.rotateY(Math.PI / 2).translate(s, 0.05, across);
    else g.translate(across, 0.05, s);
    sb.add(g, puddleMat);
  }
  const streaks = new THREE.Group();
  sb.build(streaks, { cast: false, receive: false });
  streaks.name = 'streaks';
  scene.add(fx(streaks));
  return { streaks };
}

/* ---------- Outskirts ---------- */

/**
 * Scatter trees outside town, off the roads and the river: `count` in the belt round the
 * city, a lighter sprinkle (`count` * `sparse`) across the open land out to the world's edge,
 * and woods in patches well away from the city, seeded tile by tile at a density per area
 * (outskirts.ts, growth plan Phases 5 and 6)
 */
export function scatterOutskirts(count: number, sparse = 0.6, keep = 1, clear: readonly [number, number, number, number][] = []) {
  // (`keep` < 1 leaves the rest out, the same ones whatever else changes: phones keep half, the trim; `clear`: land kept
  // clear besides, Riverside Raceway's)
  for (const t of outskirtsTrees(count, sparse, clear)) if (keep >= 1 || turnAt(t.z, t.x) / 6 < keep) addTree(t.x, t.z, t.s, t.pine, onHills(t.x, t.z) ? heightAt(t.x, t.z) - 0.08 * t.s * slopeAt(t.x, t.z) : rollsAt(t.x, t.z) - 0.08 * t.s * rollSlope(t.x, t.z));
  // The golf course's woods in their place there (golflift.ts, docs/golf-plan.md Phase 3)
  for (const t of golfTrees(keep)) addTree(t.x, t.z, t.s, t.pine, heightAt(t.x, t.z) - 0.08 * t.s * slopeAt(t.x, t.z));
  // and the pines past its north and east fences up to the wall (D2)
  for (const t of wallPines(keep)) addTree(t.x, t.z, t.s, t.pine, heightAt(t.x, t.z) - 0.08 * t.s * slopeAt(t.x, t.z));
}


/* ---------- Instanced trees and lamps ---------- */

/** Things placed over the map, grouped by the tile they stand in (each tile a site, built as you go: tilework.ts) */
function byTile<T extends { x: number; z: number }>(list: readonly T[]) {
  const out = new Map<string, T[]>();
  for (const t of list) {
    const k = tileKey(...tileOf(t.x, t.z));
    let l = out.get(k);
    if (!l) out.set(k, (l = []));
    l.push(t);
  }
  return out;
}
/** A turn from a position (the same every time a tile is built) */
const turnAt = (x: number, z: number) => {
  const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return (h - Math.floor(h)) * 6;
};

/**
 * A tree far away on a phone (the trim): two flat cards crossed, each faced both ways (no new material),
 * its outline in (across, up) at scale 1; the normals tip up and out so the toon light still reads it as round
 */
function crossedCards(outline: [number, number][]) {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const a of [0, Math.PI / 2]) {
    const [dx, dz] = [Math.cos(a), -Math.sin(a)];
    for (const side of [1, -1]) {
      const n = new THREE.Vector3(-dz * side * 0.7, 0.7, dx * side * 0.7).normalize();
      const at = (k: number) => [outline[k][0] * dx, outline[k][1], outline[k][0] * dz];
      for (let k = 1; k < outline.length - 1; k++) {
        const tri = side > 0 ? [0, k, k + 1] : [0, k + 1, k];
        for (const v of tri) {
          pos.push(...at(v));
          nor.push(n.x, n.y, n.z);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export function buildTrees(low = false) {
  // Open-ended: the canopy hides the top, the ground the bottom. Phones (the trim): a rounder
  // dodecahedron canopy at less than half the triangles, four-sided trunks, open five-sided cones
  const trunkGeo = new THREE.CylinderGeometry(0.07, 0.09, 1, low ? 4 : 6, 1, true);
  const canopyGeo = low ? new THREE.DodecahedronGeometry(0.42, 0) : new THREE.IcosahedronGeometry(0.42, 1);
  const coneGeo = low ? new THREE.ConeGeometry(0.42, 0.9, 5, 1, true) : new THREE.ConeGeometry(0.42, 0.9, 7);
  // ...and far away, flat cards: a hexagon for a round tree (down over its trunk), a triangle for a pine
  const roundCard = crossedCards([[0, 0.3], [0.42, 0.6], [0.42, 1.05], [0, 1.27], [-0.42, 1.05], [-0.42, 0.6]]);
  const pineCard = crossedCards([[-0.42, 0.28], [0.42, 0.28], [0, 1.56]]);
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const greens = TREE.crowns;
  // Every tile's trees a site, merged with the city's fixed geometry (split by tile, only those in view drawn: tileBatch())
  for (const [key, list] of byTile(trees))
    site(`trees ${key}`, keyRect(key), (into) => {
      const trunks = list.map((t) => {
        const h = t.pine ? 0.45 : 0.6;
        return new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y + (h * t.s) / 2, t.z), q, new THREE.Vector3(t.s, h * t.s, t.s));
      });
      // Round canopies in five greens, each turned its own way
      const canopies: THREE.Matrix4[][] = greens.map(() => []);
      list.forEach((t, i) => {
        if (t.pine) return;
        canopies[i % greens.length].push(
          new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y + 0.85 * t.s, t.z), new THREE.Quaternion().setFromAxisAngle(up, turnAt(t.x, t.z)), new THREE.Vector3(t.s, t.s * 0.95, t.s))
        );
      });
      const cones = list
        .filter((t) => t.pine)
        .flatMap((t) => [
          new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y + 0.75 * t.s, t.z), q, new THREE.Vector3(t.s, t.s, t.s)),
          new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y + 1.2 * t.s, t.z), q, new THREE.Vector3(t.s * 0.75, t.s * 0.8, t.s * 0.75)),
        ]);
      const b = new Batch();
      if (low) b.lod = 'near';
      b.instances(trunkGeo, toon(TREE.trunk), trunks);
      // The canopies sway in the wind (city life plan, Phase 4, dusk.ts): desktop only, the sway in their normals' lengths
      greens.forEach((g, i) => b.instances(canopyGeo, toon(g), canopies[i], low ? 0 : SWAY));
      b.instances(coneGeo, toon(TREE.pine), cones, low ? 0 : SWAY * 0.6);
      if (low) {
        b.lod = 'far';
        const cards: THREE.Matrix4[][] = greens.map(() => []);
        list.forEach((t, i) => {
          if (t.pine) return;
          cards[i % greens.length].push(new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion().setFromAxisAngle(up, turnAt(t.x, t.z)), new THREE.Vector3(t.s, t.s, t.s)));
        });
        greens.forEach((g, i) => b.instances(roundCard, toon(g), cards[i]));
        const pines = list.filter((t) => t.pine).map((t) => new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion().setFromAxisAngle(up, turnAt(t.x, t.z)), new THREE.Vector3(t.s, t.s, t.s)));
        b.instances(pineCard, toon(TREE.pine), pines);
      }
      b.build(into);
    });
}

/**
 * The street lamps: white in town; sodium orange in The Trenches, along the waterfront, in the Docks and the yards,
 * mixed for a block either side of where they meet (`lampTone()` in lampmix.ts); in The Trenches a few flickering (two
 * sets, each going out together: its bulbs, halos and pools) and the odd one dead (no light at all)
 */
type Tone = 'white' | 'sodium' | 'flickA' | 'flickB';
const TONES: Tone[] = ['white', 'sodium', 'flickA', 'flickB'];
const SODIUM = LAMP.sodium;
/**
 * `tick`: the lamps come on one by one at dusk (city life plan, Phase 4, dusk.ts): each halo and pool its own glow
 * that frame, a colour per point and per instance over its tone's material (the bulbs, in the Batches' shared
 * neon, come up with the night). Not under reduced motion (`reduced`: no tick runs after the first frame).
 */
export function buildLamps(scene: THREE.Scene, low = false, tick?: (f: Tick) => void, reduced = false) {
  const toneOf = lamps.map((l, i): Tone | 'dead' => {
    // (sodium in The Trenches, along the waterfront, in the Docks and the yards, white elsewhere, mixed for a block
    // either side of where they meet: lampmix.ts, docs/blend-plan.md Phase 6a)
    const k = lampTone(l.x, l.z);
    return k === 'flicker' ? (i % 2 ? 'flickA' : 'flickB') : k;
  });
  // A post per district (lampposts.ts, the polish plan's Phase 10): which post each lamp is, from where it stands
  const kinds = lamps.map((l) => lampStyle(l.x, l.z));
  // The lamps themselves are merged with the city's fixed geometry (split by tile: tileBatch() in kit.ts)
  const poles: THREE.Matrix4[] = [];
  const arms: THREE.Matrix4[] = [];
  const bulbs: THREE.Matrix4[] = [];
  // Halos are points, so they always face the camera; pools are flat glows on the ground
  const halos: Record<Tone, number[]> = { white: [], sodium: [], flickA: [], flickB: [] };
  const poolsOf: Record<Tone, THREE.Matrix4[]> = { white: [], sodium: [], flickA: [], flickB: [] };
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const at = (x: number, y: number, z: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, one);
  lamps.forEach((l, i) => {
    const P = LAMP_POSTS[kinds[i]];
    const { out, up: hy } = headOf(kinds[i]);
    q.setFromAxisAngle(up, l.ry);
    const dir = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    poles.push(at(l.x, l.y + P.h / 2, l.z));
    // (the arm from the pole out to the head, its middle half-way; a double arm centred on the pole; a cap on top of a lantern or globe)
    const reach = P.double ? 0 : P.arm / 2;
    arms.push(P.arm ? at(l.x + dir.x * reach, l.y + P.h - 0.02, l.z + dir.z * reach) : at(l.x, l.y + P.headY + P.head[1] / 2 + 0.04, l.z));
    bulbs.push(at(l.x + dir.x * out, l.y + hy, l.z + dir.z * out));
    const tone = toneOf[i];
    if (tone === 'dead') return;
    halos[tone].push(l.x + dir.x * out, l.y + hy - 0.03, l.z + dir.z * out);
    // (on Crestmont's hill roads the ground under the bulb: a pool flat on a slope sits a little up, terrain.ts)
    const [px, pz] = [l.x + dir.x * out, l.z + dir.z * out];
    // (the south's lamps stand on its rolling ground already, their own height lifted: endswood.ts `ENDS_LAMPS`)
    const py = onCrest(px, pz) ? heightAt(px, pz) + 0.02 + 1.3 * slopeAt(px, pz) : l.y + 0.02 + 1.3 * slopeAt(px, pz) * (onHills(px, pz) ? 1 : 0);
    poolsOf[tone].push(new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), flat, new THREE.Vector3(2.6, 2.6, 2.6)));
  });
  for (const p of pools) poolsOf[p.sodium ? 'sodium' : 'white'].push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y + 0.02, p.z), flat, new THREE.Vector3(p.size, p.size, p.size)));
  // Each tone's materials: the flickering ones going out together
  const flicker = (t: Tone) => (t === 'flickA' || t === 'flickB' ? 1.3 : 0);
  const mats = Object.fromEntries(
    TONES.map((t) => {
      const white = t === 'white';
      // (a flickering bulb keeps its own material, not the Batch's shared neon, so it goes out with its halo and pool)
      const bulb = white ? neon(LAMP.white.bulb, 0.6, 2.4) : flicker(t) ? siteMat(`lamp-bulb-${t}`, lit(new THREE.MeshBasicMaterial({ color: SODIUM.bulb, toneMapped: true }), 0.6, 2.4, flicker(t))) : neon(SODIUM.bulb, 0.6, 2.4);
      const halo = lit(new THREE.PointsMaterial({ color: white ? LAMP.white.halo : SODIUM.halo, map: glowTex, size: 1.1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, vertexColors: true }), 0, white ? 0.3 : 0.34, flicker(t));
      const pool = lit(glowMat(white ? LAMP.white.pool : SODIUM.pool, 1), 0, white ? 0.26 : 0.3, flicker(t));
      if (flicker(t)) flickerTogether([bulb, halo, pool], t === 'flickA' ? 11 : 47);
      return [t, { bulb, halo, pool }];
    })
  ) as unknown as Record<Tone, { bulb: THREE.Material; halo: THREE.PointsMaterial; pool: THREE.Material }>;
  const dead = toon(LAMP_POST.dead);
  const posts = { ink: toon(LAMP_POST.ink), steel: toon(LAMP_POST.steel), black: toon(LAMP_POST.black), green: toon(LAMP_POST.green) };
  const trim = neon(PAL.pink, 0.5, 2.2);
  // Near only (growth plan Phase 2): far off, a lamp is a hairline; its halo (below) still shows at night.
  // Each tile's lamps a site (built as you go: tilework.ts), each kind of post its own three shapes (lampposts.ts)
  // Phones (the trim): four-sided and open-ended (the ends are too small to see), half the triangles
  const bar = (r: number, len: number) => new THREE.CylinderGeometry(r, r, len, 4, 1, true).rotateY(Math.PI / 4).rotateZ(Math.PI / 2);
  const shapes = Object.fromEntries(
    LAMP_KINDS.map((k) => {
      const P = LAMP_POSTS[k];
      const [hw, hh, hd] = P.head;
      const pole = low ? new THREE.CylinderGeometry(P.r[0], P.r[1], P.h, 4, 1, true).rotateY(Math.PI / 4) : new THREE.CylinderGeometry(P.r[0], P.r[1], P.h, 6);
      const t = Math.min(0.05, P.r[0] * 1.4);
      // (an arm's length out from the pole; a double arm spans both sides; a cap over a lantern or globe)
      const arm = P.arm ? (low ? bar(t, P.arm * (P.double ? 2 : 1)) : new THREE.BoxGeometry(P.arm * (P.double ? 2 : 1), t, t)) : new THREE.ConeGeometry((hw + 0.05) * 0.72, 0.1, 4).rotateY(Math.PI / 4);
      const one = () => (P.cap ? (low ? new THREE.CylinderGeometry(hw / 2, hw / 2, hh, 4, 1, true).rotateY(Math.PI / 4) : new THREE.BoxGeometry(hw, hh, hd)) : low ? bar(Math.min(hh, hd) / 2 + 0.02, hw) : new THREE.BoxGeometry(hw, hh, hd));
      const head = P.double ? mergeGeometries([one().translate(-P.arm, 0, 0), one().translate(P.arm, 0, 0)], false) : one();
      // (the Neon Mile's: a line of neon down the pole's street side)
      const line = P.neon ? new THREE.BoxGeometry(0.03, P.h * 0.55, 0.03).translate(P.r[1] + 0.01, -P.h * 0.08, 0) : null;
      return [k, { pole, arm, head, line, post: posts[P.post] }];
    })
  ) as unknown as Record<LampKind, { pole: THREE.BufferGeometry; arm: THREE.BufferGeometry; head: THREE.BufferGeometry; line: THREE.BufferGeometry | null; post: THREE.Material }>;
  for (const [key, list] of byTile(lamps.map((l, i) => ({ x: l.x, z: l.z, i }))))
    site(`lamps ${key}`, keyRect(key), (into) => {
      const lampB = new Batch();
      lampB.lod = 'near';
      const bulbB = new Batch();
      bulbB.lod = 'near';
      for (const k of LAMP_KINDS) {
        const mine = list.filter((l) => kinds[l.i] === k);
        if (!mine.length) continue;
        const S = shapes[k];
        lampB.instances(S.pole, S.post, mine.map((l) => poles[l.i])).instances(S.arm, S.post, mine.map((l) => arms[l.i]));
        if (S.line) lampB.instances(S.line, trim, mine.map((l) => poles[l.i]));
        for (const t of [...TONES, 'dead' as const]) {
          const lit = mine.filter((l) => toneOf[l.i] === t).map((l) => bulbs[l.i]);
          if (lit.length) bulbB.instances(S.head, t === 'dead' ? dead : mats[t].bulb, lit);
        }
      }
      lampB.build(into, { cast: true, receive: true, details: true });
      // (the bulbs cast no shadow)
      bulbB.build(into, { cast: false, receive: true });
    });
  /** Each tone's halos and pools, and every lamp's switch: the pools' first `nHalo` are the lamps with halos, the rest the wall lamps' pools */
  const switching: { halo: THREE.BufferAttribute | null; nHalo: number; pool: THREE.InstancedMesh | null; lamps: Lamp[]; seeds: number[]; glow: Float32Array }[] = [];
  const seedAt = (x: number, z: number) => {
    const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const black = new THREE.Color(0, 0, 0);
  for (const t of TONES) {
    const nHalo = halos[t].length / 3;
    const seeds: number[] = [];
    for (let i = 0; i < nHalo; i++) seeds.push(seedAt(halos[t][i * 3], halos[t][i * 3 + 2]));
    let halo: THREE.BufferAttribute | null = null;
    let pool: THREE.InstancedMesh | null = null;
    if (nHalo) {
      const haloGeo = new THREE.BufferGeometry();
      haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(halos[t], 3));
      // (lit as the lamps come on; everything lit at once without the tick: reduced motion, the site worker)
      halo = new THREE.BufferAttribute(new Float32Array(nHalo * 3).fill(tick && !reduced ? 0 : 1), 3);
      halo.setUsage(THREE.DynamicDrawUsage);
      haloGeo.setAttribute('color', halo);
      scene.add(fx(new THREE.Points(haloGeo, mats[t].halo)));
    }
    if (poolsOf[t].length) {
      pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mats[t].pool, poolsOf[t].length);
      poolsOf[t].forEach((m, i) => {
        pool!.setMatrixAt(i, m);
        if (i >= nHalo) seeds.push(seedAt(m.elements[12], m.elements[14]));
      });
      if (tick && !reduced) {
        poolsOf[t].forEach((_, i) => pool!.setColorAt(i, black));
        pool.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      }
      scene.add(fx(pool));
    }
    if (tick && !reduced && (halo || pool)) switching.push({ halo, nHalo, pool, lamps: seeds.map(newLamp), seeds, glow: new Float32Array(seeds.length).fill(-1) });
  }
  if (!switching.length || !tick) return;
  const c = new THREE.Color();
  // The first frame sets every lamp as it stands (no trickle: a visit that starts at night finds them on), and a
  // film's cut to another sky (`snapLamps()`)
  tick(({ night, t }) => {
    for (const s of switching) {
      let changed = false;
      for (let i = 0; i < s.lamps.length; i++) {
        const g = lampGlow(s.lamps[i], night, s.seeds[i], t, !lampSnap);
        if (g === s.glow[i]) continue;
        s.glow[i] = g;
        changed = true;
        if (i < s.nHalo) s.halo!.setXYZ(i, g, g, g);
        s.pool?.setColorAt(i, c.setScalar(g));
      }
      if (!changed) continue;
      if (s.halo) s.halo.needsUpdate = true;
      if (s.pool) s.pool.instanceColor!.needsUpdate = true;
    }
    lampSnap = false;
  });
}

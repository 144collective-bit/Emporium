/*
 * Northgate Air Base drawn (docs/military-plan.md, made smaller by docs/airbase-shrink-plan.md; the numbers are airbase.ts): a district loaded as you
 * approach (districts.ts `LAZY_DISTRICTS` id `airbase-camp`), as sites:
 *
 * - the wall on the fence's line (Phase 6, the owner's call: the chain-link became a large concrete wall), a stretch of
 *   each run a site: the precast slab, its footing and its capping; near only the panels' posts, the coiled razor wire
 *   along the top (not on phones) and the lights on its top facing out (their washes down its outer face at night: one
 *   mesh, `wallWash()`);
 * - the gate (in the east side, drawn in its own frame and turned: airbase.ts `gatePt()`): the wall's piers either
 *   side, its steel sliding gate shut, the barrier down outside it (red and white), the guardhouse inside, the apron
 *   to the barrier and the drive on to the country road; the base's name on a low wall by it;
 * - the avenue's asphalt in from the gate to the apron, and the wall road north off it to the wall's gate (no
 *   traffic but the base's jeep: they aren't in the street plan);
 * - the visitors' car park and its drive, and the visitors' centre (a place, coming soon) with its roof's terrace, over
 *   the wall's top (Phase 6).
 *
 * The lamps along the fence, at the gates and round the car park are the city's own (airbase.ts `AIRBASE_LAMPS`).
 */
import * as THREE from 'three';
import { bare, Batch, FONT_DISPLAY, canvasTex, fx, lit, moving, neon, siteMat, toon } from './kit';
import { nearGate } from './nearby';
import { addPeople } from './life';
import { BASE_IDLE, BASE_MOVERS, BASE_TANKS, BASE_VEHICLES, loopPoint, vehicleAt } from './airbaselife';
import { atv, tank, tankGroup } from './airbasevehicles3d';
import { LOANS, onTaken, taken, type Loan, type LoanKind } from './airbaseloans';
import { CAR_SCALE, carGeometry, carMaterials, parkedCars, type CarId } from './cars';
import { camoPaint } from './camo';
import { paintHex } from './mycar';
import type { PaintId } from './vehicleids';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Tick } from './world';
import { site } from './tilework';
import { COVER, PLANT, ROAD, STONE } from './palette';
import { cyl, light, soft } from './airportkit';
import { AVENUE, AVENUE_HALF, BARRIER_Y, FENCE_H, FENCE_RUNS, FENCE_T, PIER, PIER_H, WALL_CAP, WALL_PANEL, gatePt, GATES, GUARDHOUSE_H, APRON_OUT, GATE_DRIVE, ROAD_HALF, WALL_ROAD, MAIN_GATE, SIGN_WALL, SIGN_WALL_H, VISITORS, VISITORS_DRIVE, VISITOR_CENTRE, VISITOR_CENTRE_H, VISITOR_LANDING, VISITOR_STAIR, stairY, type Gate, BARRACKS, BARRACKS_H, BERM, BERM_H, FLAGPOLES, FLAG_H, GATEHOUSE_H, HQ, HQ_H, MONUMENT, MOTOR_POOL, MOTOR_SHED, MOTOR_SHED_H, PARADE, RANGE, RANGE_HOUSE, SERVICES, SERVICE_ROAD, WALL_GATE, WATCHTOWERS, WATCHTOWER_H, WATER_TOWER, AIRBASE_RECT, inAirbase, CANOPY, PARKED_JEEPS, BREACH } from './airbase';
import { RANGE_LANES, BEAM_L, SWEEP, PIER_LIGHTS, WALL_LIGHTS, VISITOR_CAR_SOLIDS, VISITOR_FORECOURT, VISITOR_ISLANDS, searchRest, visitorCars } from './airbasedress';
import { softBeam } from './softbeam';
import { addSolids } from './solids';
import type { Pt } from './streetplan';
import type { Rect } from './tiles';

/** This module's address, for the site worker (districts.ts) */
export const SELF = import.meta.url;

/** A site's stretch of wall */
const PIECE = 30;
/** The wall's capping's depth, and its footing's height */
const CAP_H = 0.16;
const FOOT_H = 0.32;
/** The razor wire's coils: how far apart, how big round, and their middle's height over the capping */
const COIL_GAP = 0.42;
const COIL_R = 0.24;
/** How far inside the east wall the patrol's track runs (its middle; 1.2 wide) */
const TRACK_IN = 8.8;
/** Where the lights hang on the wall's outer face, and how far their wash reaches down it */
const LIGHT_Y = FENCE_H - 0.42;
const Y = { apron: 0.024, avenue: 0.026, line: 0.032, park: 0.025, bay: 0.031 };

const STEEL = toon('#8d93a6');
const STEEL_DARK = toon('#5f6478');
const WIRE = toon('#4d5163');
/** The wall's precast concrete (a cooler grey than the city's wall, a touch lighter); its footing, capping and posts are
 * `CONCRETE_DARK`: two materials a stretch, so two draws on a phone (Phase 6's polish) */
const PANEL = toon('#aeacbb');
const WALL_LAMP = soft('#fff1d0');
const ASPHALT = toon(ROAD.asphalt);
const LINE = toon(ROAD.line);
const KERB = toon(STONE.kerb);
const CONCRETE = toon('#c3bfd2');
const CONCRETE_DARK = toon('#9e99b2');
const ROOF = toon('#4a4b5e');
/** The lit glass's colour, a warm white: by day scaled near to black (dark glass), at night to a warm glow (one colour a vertex) */
const GLASS_LIT = '#ffe2b0';
/** (the loop's polish) The buildings' windows, lit warm inside at night: the camp's, the guardhouse's, the watchtowers'
 * cabins' (the jeeps' and the mess's tables keep the plain glass). Steady neon, dark by day: a Batch's steady neon is
 * one draw with its lamps' (kit.ts `neonAllMat()`), so the glass costs a site no draw of its own where it has a lamp */
export const WINDOWS = neon(GLASS_LIT, 0.06, 1.1);
const DOOR = toon('#2c3046');
const RED = toon('#c8302c');
const WHITE = toon('#ecebf2');
const BRICK = toon('#6d4a52');

/** The signs: the base's name and the visitors' centre's, a row each */
const SIGNS = ['NORTHGATE AIR BASE', "VISITORS' CENTRE"] as const;
const ROWS = SIGNS.length;
// (1024 by 128: a row of 64 a sign, no spare row; the build's texture budget is tight)
const ATLAS = canvasTex(1024, ROWS * 64, (c) => {
  c.fillStyle = '#10142a';
  c.fillRect(0, 0, 1024, ROWS * 64);
  SIGNS.forEach((text, i) => {
    const y = i * 64;
    c.fillStyle = '#1a2148';
    c.fillRect(0, y, 1024, 64);
    c.strokeStyle = '#d9dcef';
    c.lineWidth = 3;
    c.strokeRect(5, y + 5, 1014, 54);
    c.fillStyle = '#f1f2fa';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let size = 40;
    c.font = `800 ${size}px ${FONT_DISPLAY}`;
    const w = c.measureText(text).width;
    if (w > 940) {
      size = Math.floor((size * 940) / w);
      c.font = `800 ${size}px ${FONT_DISPLAY}`;
    }
    c.fillText(text, 512, y + 34);
  });
});
const SIGN = siteMat('airbase-sign', lit(new THREE.MeshBasicMaterial({ map: ATLAS }), 0.92, 1.1));
/** A sign's plane: row `row` of the atlas, w by h, its middle at x, y, z, facing ry (0: south, +z) */
function sign(b: Batch, row: number, w: number, h: number, x: number, y: number, z: number, ry = 0) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / ROWS);
  b.add(g.rotateY(ry).translate(x, y, z), SIGN);
}

/** A box between two corners of a rect, y0 to y1 */
const block = (b: Batch, r: Rect, y0: number, y1: number, m: THREE.Material) => b.add(new THREE.BoxGeometry(r[2] - r[0], y1 - y0, r[3] - r[1]).translate((r[0] + r[2]) / 2, (y0 + y1) / 2, (r[1] + r[3]) / 2), m);
/** A bar from a to c (on the ground's plane) at height y, w thick */
function bar(b: Batch, a: Pt, c: Pt, y: number, w: number, m: THREE.Material, h = w) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  if (len < 0.01) return;
  b.add(new THREE.BoxGeometry(len, h, w).rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0])).translate((a[0] + c[0]) / 2, y, (a[1] + c[1]) / 2), m);
}
/** A flat strip from a to c, `half` either side, at y */
function strip(b: Batch, a: Pt, c: Pt, half: number, y: number, m: THREE.Material) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  if (len < 0.01) return;
  b.add(new THREE.PlaneGeometry(len, half * 2).rotateX(-Math.PI / 2).rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0])).translate((a[0] + c[0]) / 2, y, (a[1] + c[1]) / 2), m);
}
const rectOf = (pts: Pt[], pad: number): Rect => [Math.min(...pts.map((p) => p[0])) - pad, Math.min(...pts.map((p) => p[1])) - pad, Math.max(...pts.map((p) => p[0])) + pad, Math.max(...pts.map((p) => p[1])) + pad];

/**
 * A stretch of wall from a to c: the slab, its footing and its capping (every tier; a post at each end closes the
 * corners where runs meet); near only the panels' posts every `WALL_PANEL`, the lights on its top facing out and (not
 * on phones) the coiled razor wire along the capping
 */
function wall(b: Batch, a: Pt, c: Pt, low: boolean, track = 0) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const [ux, uz] = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
  // (the patrol's worn track along the inside of the new east side, clear of the gate's guardhouse: near only, each
  // run's at its own height where they lap at a bend)
  if (track && !low)
    b.detail(() => {
      const s = inAirbase((a[0] + c[0]) / 2 - uz * TRACK_IN, (a[1] + c[1]) / 2 + ux * TRACK_IN) ? 1 : -1;
      const at = ([x, z]: Pt, d: number): Pt => [x - uz * s * d, z + ux * s * d];
      quad(b, [at(a, TRACK_IN - 0.6), at(c, TRACK_IN - 0.6), at(c, TRACK_IN + 0.6), at(a, TRACK_IN + 0.6)], track, TRACK);
    });
  bar(b, a, c, (FENCE_H - CAP_H) / 2, FENCE_T, PANEL, FENCE_H - CAP_H);
  bar(b, a, c, FENCE_H - CAP_H / 2, FENCE_T + 2 * WALL_CAP, CONCRETE_DARK, CAP_H);
  // (the footing: a darker band at the foot, standing a little proud of both faces)
  bar(b, a, c, FOOT_H / 2, FENCE_T + 0.1, CONCRETE_DARK, FOOT_H);
  const post = (x: number, z: number, w: number, d: number, h: number) => b.add(new THREE.BoxGeometry(w, h, d).rotateY(-Math.atan2(uz, ux)).translate(x, h / 2, z), CONCRETE_DARK);
  for (const [x, z] of [a, c]) post(x, z, 0.34, FENCE_T + 0.08, FENCE_H - CAP_H + 0.01);
  if (low) return;
  b.detail(() => {
    // The panels' posts between the ends
    const n = Math.max(1, Math.round(len / WALL_PANEL));
    for (let k = 1; k < n; k++) post(a[0] + (c[0] - a[0]) * (k / n), a[1] + (c[1] - a[1]) * (k / n), 0.26, FENCE_T + 0.06, FENCE_H - CAP_H + 0.01);
    // The lights on its top facing out, a bracket each (their washes are wallWash()'s)
    for (const l of WALL_LIGHTS) {
      if (toSeg([l.x, l.z], a, c) > 0.05) continue;
      const [ox, oz] = [l.x + l.nx * (FENCE_T / 2 + 0.22), l.z + l.nz * (FENCE_T / 2 + 0.22)];
      bar(b, [l.x, l.z], [ox, oz], LIGHT_Y + 0.12, 0.06, STEEL_DARK, 0.06);
      b.add(new THREE.BoxGeometry(0.34, 0.14, 0.2).rotateY(-Math.atan2(uz, ux)).translate(ox, LIGHT_Y, oz), STEEL_DARK);
      b.add(new THREE.BoxGeometry(0.28, 0.02, 0.14).rotateY(-Math.atan2(uz, ux)).translate(ox, LIGHT_Y - 0.08, oz), WALL_LAMP);
    }
    // The razor wire: coils along the capping, each upright across the line
    const coils = Math.max(1, Math.round(len / COIL_GAP));
    const ring = new THREE.TorusGeometry(COIL_R, 0.012, 3, 10).rotateY(Math.PI / 2 - Math.atan2(uz, ux) + 0.35);
    for (let k = 0; k < coils; k++) {
      const t = (k + 0.5) / coils;
      b.add(ring.clone().translate(a[0] + (c[0] - a[0]) * t, FENCE_H + COIL_R - 0.02, a[1] + (c[1] - a[1]) * t), WIRE);
    }
  });
}
/** How far a point is from the segment a to c */
function toSeg([x, z]: Pt, a: Pt, c: Pt) {
  const [dx, dz] = [c[0] - a[0], c[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

/**
 * A gate: the wall's piers, its steel sliding gate shut, the barrier outside it, the guardhouse inside, the apron to
 * it. Drawn in the gate's own frame (its opening along x, out of the base +z, its middle at 0, 0) and turned into
 * place as it's added (airbase.ts `gatePt()`'s turn)
 */
function gate(into: Batch, g: Gate, low: boolean) {
  const b = Object.create(into) as Batch;
  b.add = (geo, m) => into.add(geo.rotateY(g.ry).translate(g.x, 0, g.z), m);
  b.detail = (draw, lod) => {
    into.detail(draw, lod);
    return b;
  };
  const h = g.half;
  const [w, e]: [Pt, Pt] = [
    [-h, 0],
    [h, 0],
  ];
  // The apron: from the drive's end to the gate, and on in to the guardhouse
  block(b, [-h + 0.2, -10, h - 0.2, APRON_OUT], Y.apron - 0.01, Y.apron, ASPHALT);
  for (const s of [-1, 1]) strip(b, [s * (h - 0.5), -10], [s * (h - 0.5), APRON_OUT - 0.3], 0.06, Y.line, LINE);
  // (the stop line before the barrier)
  strip(b, [-h + 0.6, 2.6], [h - 0.6, 2.6], 0.15, Y.line, LINE);
  if (!low)
    b.detail(() => {
      // (the polish: the way's centre line in dashes, in and out; a row of bollards down each side of the apron
      // outside; the guardhouse's paved pad)
      for (const [z0, z1] of [[-9.5, -7.5], [-5.5, -3.5], [4, 6], [6.9, 8.1]]) strip(b, [0, z0], [0, z1], 0.06, Y.line, LINE);
      for (const s of [-1, 1])
        for (const z of [3.2, 5.4, 7.6]) {
          cyl(b, 0.09, 0.8, s * (h + 0.45), 0, z, WHITE, 8);
          cyl(b, 0.095, 0.14, s * (h + 0.45), 0.52, z, RED, 8);
        }
      block(b, [h + 0.4, -6.3, h + 6, -0.7], 0.004, 0.03, PAVE);
    });
  // The checkpoint's canopy over the way in (the second polish): a flat roof on four posts, a darker fascia round it;
  // near only the strip lights under it (lit: they're the gate's glow at night)
  {
    const [d0, d1] = CANOPY.out;
    const w = h + CANOPY.side;
    block(b, [-w, d0, w, d1], CANOPY.h, CANOPY.top, CONCRETE);
    block(b, [-w - 0.12, d0 - 0.12, w + 0.12, d1 + 0.12], CANOPY.top - 0.12, CANOPY.top + 0.1, ROOF);
    for (const s of [-1, 1])
      for (const d of [d0 + 0.6, d1 - 0.6]) block(b, [s * (h + CANOPY.postA) - CANOPY.post / 2, d - CANOPY.post / 2, s * (h + CANOPY.postA) + CANOPY.post / 2, d + CANOPY.post / 2], 0, CANOPY.h, STEEL_DARK);
    if (!low) b.detail(() => {
      for (const d of [d0 + 1.4, d1 - 1.4]) block(b, [-h + 0.8, d - 0.12, h - 0.8, d + 0.12], CANOPY.h - 0.06, CANOPY.h - 0.005, WALL_LAMP);
    });
  }
  // The wall's piers either side (Phase 6): square, a little taller than the wall, a cap on each
  for (const x of [-h - PIER / 2, h + PIER / 2]) {
    block(b, [x - PIER / 2, -PIER / 2, x + PIER / 2, PIER / 2], 0, PIER_H - 0.18, PANEL);
    block(b, [x - PIER / 2 - 0.08, -PIER / 2 - 0.08, x + PIER / 2 + 0.08, PIER / 2 + 0.08], PIER_H - 0.18, PIER_H, CONCRETE_DARK);
  }
  // Its steel sliding gate, shut: a solid leaf on its track, a rail along its top, its ribs on both faces
  const LEAF = FENCE_H - 0.35;
  bar(b, w, e, 0.03, 0.22, STEEL_DARK, 0.06);
  bar(b, w, e, 0.08 + LEAF / 2, 0.12, STEEL_DARK, LEAF);
  bar(b, w, e, 0.08 + LEAF + 0.05, 0.18, STEEL_DARK, 0.1);
  if (!low)
    b.detail(() => {
      // (a lamp on each pier's outer face, as the wall's: its wash is wallWash()'s, airbasedress.ts `PIER_LIGHTS`)
      for (const x of [-h - PIER / 2, h + PIER / 2]) {
        b.add(new THREE.BoxGeometry(0.34, 0.14, 0.2).translate(x, LIGHT_Y, PIER / 2 + 0.1), STEEL_DARK);
        b.add(new THREE.BoxGeometry(0.28, 0.02, 0.14).translate(x, LIGHT_Y - 0.08, PIER / 2 + 0.1), WALL_LAMP);
      }
    });
  // (the improvement loop's H36: on phones the leaf, ribs near only, read from the road as a dark blank wall filling the
  // way in) Its ribs on both faces at every distance, every 1.2 on phones, and a rail across its middle; the gate's own
  // steel, no new draws
  {
    const n = Math.round((2 * h) / (low ? 1.2 : 0.6));
    for (let k = 1; k < n; k++) b.add(new THREE.BoxGeometry(0.08, LEAF - 0.2, 0.18).translate(-h + (2 * h * k) / n, 0.18 + (LEAF - 0.2) / 2, 0), STEEL);
    b.add(new THREE.BoxGeometry(2 * h - 0.1, 0.1, 0.2).translate(0, 0.08 + LEAF / 2, 0), STEEL);
  }
  // The barrier, down: its post past one end of the opening, the arm across in red and white
  const [p, q]: [Pt, Pt] = [
    [-h - 0.6, 1.2],
    [h, 1.2],
  ];
  block(b, [p[0] - 0.2, p[1] - 0.2, p[0] + 0.2, p[1] + 0.2], 0, BARRIER_Y + 0.15, WHITE);
  const seg = 0.9;
  const n = Math.round((q[0] - p[0]) / seg);
  for (let k = 0; k < n; k++) bar(b, [p[0] + 0.2 + k * seg, p[1]], [p[0] + 0.2 + (k + 1) * seg, p[1]], BARRIER_Y, 0.09, k % 2 ? WHITE : RED, 0.12);
  // The guardhouse: walls, a band of windows all round, a door to the road, the roof over
  const r: Rect = [h + 1.2, -5.5, h + 5.2, -1.5];
  block(b, r, 0, GUARDHOUSE_H - 0.3, CONCRETE);
  block(b, [r[0] - 0.3, r[1] - 0.3, r[2] + 0.3, r[3] + 0.3], GUARDHOUSE_H - 0.3, GUARDHOUSE_H, ROOF);
  block(b, [r[0] - 0.02, r[1] - 0.02, r[2] + 0.02, r[3] + 0.02], 1.2, 2.2, WINDOWS);
  block(b, [r[0] - 0.03, r[1] + 0.8, r[0], r[1] + 1.8], 0, 2.1, DOOR);
  if (!low) b.detail(() => block(b, [r[0] - 0.4, r[1] - 0.4, r[2] + 0.4, r[3] + 0.4], GUARDHOUSE_H - 0.05, GUARDHOUSE_H + 0.08, STEEL_DARK));
}
/** The main gate's drive out to the country road: asphalt, its edges lined (the visitors' drive's way) */
function gateDrive(b: Batch, low: boolean) {
  const d = GATE_DRIVE;
  b.add(new THREE.PlaneGeometry(d[2] - d[0] + 0.6, d[3] - d[1]).rotateX(-Math.PI / 2).translate((d[0] + d[2]) / 2 + 0.3, Y.park, (d[1] + d[3]) / 2), ASPHALT);
  for (const z of [d[1] + 0.3, d[3] - 0.3]) strip(b, [d[0], z], [d[2], z], 0.06, Y.line, LINE);
  // (a kerb down each side, short of the road's verge)
  for (const z of [d[1] - 0.1, d[3] + 0.1]) bar(b, [d[0], z], [d[2] - 2.5, z], 0.05, 0.2, KERB, 0.1);
  if (low) return;
  b.detail(() => {
    // (its centre line in dashes, and the give-way line where it meets the road: two rows of short dashes)
    const mid = (d[1] + d[3]) / 2;
    for (let x = d[0] + 1; x + 2 < d[2] - 2; x += 5) strip(b, [x, mid], [x + 2, mid], 0.06, Y.line, LINE);
    for (const x of [d[2] - 0.5, d[2] - 1])
      for (let z = d[1] + 0.6; z + 0.5 < d[3] - 0.5; z += 0.9) strip(b, [x, z], [x, z + 0.5], 0.1, Y.line, LINE);
  });
}

/** A flat four-sided piece at y, its corners in order round it */
function quad(b: Batch, pts: [Pt, Pt, Pt, Pt], y: number, m: THREE.Material) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([x, z]) => [x, y, z]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  // (wound to face up whichever way round the corners came)
  const [p, q, r] = pts;
  const up = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) < 0;
  g.setIndex(up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
  b.add(g, m);
}
/** The point `d` to the left of a bent road's corner `i`, on its mitre (the corner's two runs' edges meet there) */
function mitre(road: readonly Pt[], i: number, d: number): Pt {
  const dir = (a: Pt, c: Pt): Pt => {
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    return [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
  };
  const u = i > 0 ? dir(road[i - 1], road[i]) : dir(road[0], road[1]);
  const v = i < road.length - 1 ? dir(road[i], road[i + 1]) : u;
  const [nx, nz] = [-(u[1] + v[1]), u[0] + v[0]];
  const l = Math.hypot(nx, nz) || 1;
  // (the bisector's normal, longer by the bend: 1 / cos of half the turn)
  const k = d / (((nx / l) * -u[1] + (nz / l) * u[0]) * l);
  return [road[i][0] + nx * k, road[i][1] + nz * k];
}
/** A piece of a bent road's run `i` (from its corner i − 1 to i), from t0 to t1 along it, `half` either side, its
 * ends mitred at the corners so the runs meet clean at a bend: the asphalt at y and (`lines`) its two edge lines */
function roadPiece(b: Batch, road: readonly Pt[], i: number, t0: number, t1: number, half: number, y: number, { lineFrom = 0, dashes = false } = {}) {
  const at = (d: number, t: number): Pt => {
    const [p, q] = [mitre(road, i - 1, d), mitre(road, i, d)];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  };
  quad(b, [at(-half, t0), at(-half, t1), at(half, t1), at(half, t0)], y, ASPHALT);
  // (its edge lines, from `lineFrom` along the run: a road that starts inside another's asphalt paints none across it)
  const l0 = Math.max(t0, lineFrom);
  if (l0 < t1) for (const s of [-1, 1]) quad(b, [at(s * (half - 0.37), l0), at(s * (half - 0.37), t1), at(s * (half - 0.23), t1), at(s * (half - 0.23), l0)], Y.line, LINE);
  // (near only: its centre line in dashes, 2 long every 6, counted from the run's start so the pieces' dashes agree)
  if (dashes)
    b.detail(() => {
      const [p, q] = [road[i - 1], road[i]];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const pt = (m: number): Pt => [p[0] + ((q[0] - p[0]) * m) / len, p[1] + ((q[1] - p[1]) * m) / len];
      for (let m = Math.ceil((Math.max(t0, lineFrom) * len - 2) / 6) * 6 + 2; m + 2 <= t1 * len - 2; m += 6) if (m >= t0 * len) strip(b, pt(m), pt(m + 2), 0.06, Y.line, LINE);
    });
}

/** The visitors' car park, its drive and its bays */
function carPark(b: Batch) {
  const r = VISITORS;
  b.add(new THREE.PlaneGeometry(r[2] - r[0], r[3] - r[1]).rotateX(-Math.PI / 2).translate((r[0] + r[2]) / 2, Y.park, (r[1] + r[3]) / 2), ASPHALT);
  const d = VISITORS_DRIVE;
  b.add(new THREE.PlaneGeometry(d[2] - d[0] + 0.6, d[3] - d[1]).rotateX(-Math.PI / 2).translate((d[0] + d[2]) / 2 - 0.3, Y.park, (d[1] + d[3]) / 2), ASPHALT);
  // (a kerb round it, and two rows of bays facing each other across the middle, clear of the centre's front)
  for (const [a, c] of [
    [[r[0], r[1]], [r[0], r[3]]],
    [[r[0], r[3]], [r[2], r[3]]],
    [[r[2], r[3]], [r[2], d[3]]],
    [[r[2], d[1]], [r[2], r[1]]],
  ] as [Pt, Pt][])
    bar(b, a, c, 0.06, 0.2, KERB, 0.12);
  for (const z of [r[3] - 5.2, r[1] + 22]) {
    for (let x = r[0] + 3; x <= r[2] - 3; x += 2.6) strip(b, [x, z - 2.4], [x, z + 2.4], 0.05, Y.bay, LINE);
  }
  // (the loop's polish) The forecourt's paving before the centre, kerbed along its front; the kerbed islands at the
  // rows' west ends, their beds dug for a tree (the city's: airbase.ts `VISITOR_TREES`)
  const f = VISITOR_FORECOURT;
  block(b, f, 0.004, 0.045, PAVE);
  bar(b, [f[0], f[3]], [f[2], f[3]], 0.07, 0.2, KERB, 0.12);
  for (const i of VISITOR_ISLANDS) {
    block(b, i, 0.004, 0.13, KERB);
    block(b, [i[0] + 0.2, i[1] + 0.2, i[2] - 0.2, i[3] - 0.2], 0.13, 0.17, EARTH);
  }
}

/**
 * The visitors' centre: concrete, glass to the car park on two floors, a door, its name, the terrace on its roof over
 * the wall's top (Phase 6), and the stair up its west face to a landing level with the roof (airbase.ts)
 */
function centre(b: Batch, low: boolean) {
  const r = VISITOR_CENTRE;
  const H = VISITOR_CENTRE_H;
  block(b, r, 0, H - 0.4, CONCRETE);
  block(b, [r[0] - 0.2, r[1] - 0.2, r[2] + 0.2, r[3] + 0.2], H - 0.4, H, CONCRETE_DARK);
  // (glass along its south face on both floors, the door in the middle, the name over the upper band)
  block(b, [r[0] + 1.5, r[3], r[2] - 1.5, r[3] + 0.02], 0.5, 2.9, CENTRE_GLASS);
  block(b, [r[0] + 1.5, r[3], r[2] - 1.5, r[3] + 0.02], 3.4, H - 1.5, CENTRE_GLASS);
  const cx = (r[0] + r[2]) / 2;
  block(b, [cx - 1.1, r[3] + 0.02, cx + 1.1, r[3] + 0.05], 0, 2.3, DOOR);
  block(b, [cx - 5.2, r[3] + 0.2, cx + 5.2, r[3] + 0.5], H - 1.3, H - 0.5, BRICK);
  sign(b, 1, 9.6, 1.2, cx, H - 0.9, r[3] + 0.506);
  // (the loop's polish) A flat canopy over the door between the two floors' glass, on two posts; a lamp under it
  block(b, [cx - 2.6, r[3] + 0.02, cx + 2.6, r[3] + 2.4], 2.95, 3.12, CONCRETE_DARK);
  for (const s of [-1, 1]) block(b, [cx + s * 2.4 - 0.08, r[3] + 2.15, cx + s * 2.4 + 0.08, r[3] + 2.31], 0.045, 2.95, STEEL);
  block(b, [cx - 0.3, r[3] + 1.0, cx + 0.3, r[3] + 1.3], 2.88, 2.95, light('#fff1d0'));
  // Its back, to the base, and its east end (the loop's H57: bare but for the roof's rail): a darker base course, the
  // cast panels' joints, a band of windows on the upper floor, a service door under a lamp, downpipes at the corners.
  // All in the paint and the glass it has, so no draw of its own
  block(b, [r[0], r[1] - 0.05, r[2], r[1]], 0, 0.5, CONCRETE_DARK);
  block(b, [r[2], r[1], r[2] + 0.05, r[3]], 0, 0.5, CONCRETE_DARK);
  block(b, [r[0], r[1] - 0.03, r[2], r[1]], 3.05, 3.2, CONCRETE_DARK);
  block(b, [r[2], r[1], r[2] + 0.03, r[3]], 3.05, 3.2, CONCRETE_DARK);
  for (let x = r[0] + 3; x < r[2] - 1; x += 3) if (Math.abs(x - cx) > 0.9) block(b, [x - 0.03, r[1] - 0.02, x + 0.03, r[1]], 0.5, H - 0.4, CONCRETE_DARK);
  for (let z = r[1] + 3; z < r[3] - 1; z += 3) block(b, [r[2], z - 0.03, r[2] + 0.02, z + 0.03], 0.5, H - 0.4, CONCRETE_DARK);
  for (let x = r[0] + 3; x < r[2] - 4; x += 6) block(b, [x + 0.5, r[1] - 0.04, x + 2.5, r[1]], 3.7, H - 1.2, CENTRE_GLASS);
  block(b, [r[2], r[1] + 3.5, r[2] + 0.04, r[1] + 5.5], 3.7, H - 1.2, CENTRE_GLASS);
  block(b, [cx - 0.75, r[1] - 0.08, cx + 0.75, r[1]], 0, 2.35, STEEL);
  block(b, [cx - 0.6, r[1] - 0.11, cx + 0.6, r[1]], 0.02, 2.2, DOOR);
  block(b, [cx - 0.2, r[1] - 0.25, cx + 0.2, r[1]], 2.5, 2.62, light('#fff1d0'));
  for (const x of [r[0] + 0.4, r[2] - 0.4]) block(b, [x - 0.06, r[1] - 0.12, x + 0.06, r[1]], 0, H - 0.4, STEEL_DARK);
  // ...and near only, the forecourt's benches and bins either side, the bollards along its kerb; up on the terrace, the
  // viewing binoculars along its north rail, looking over the wall at the base, and two benches facing them
  const F = VISITOR_FORECOURT;
  const near = () => {
    for (const x of [F[0] + 3.5, F[2] - 3.5]) {
      bench(b, x, F[1] + 1.6, true, 0.045);
      cyl(b, 0.26, 0.85, x + (x < cx ? 2 : -2), 0.045, F[1] + 1.2, DARK, 8);
    }
    for (let x = F[0] + 1; x <= F[2] - 1 + 1e-6; x += (F[2] - F[0] - 2) / 8) if (Math.abs(x - cx) > 3) cyl(b, 0.1, 0.85, x, 0.045, F[3] - 0.35, STEEL_DARK, 6);
    for (const x of [r[0] + 6, cx, r[2] - 6]) {
      cyl(b, 0.07, 0.9, x, H, r[1] + 1.1, STEEL_DARK, 6);
      block(b, [x - 0.14, r[1] + 0.95, x + 0.14, r[1] + 1.35], H + 0.9, H + 1.1, STEEL_DARK);
      for (const d of [-0.07, 0.07]) cyl(b, 0.05, 0.12, x + d, H + 0.94, r[1] + 0.88, DARK, 6);
    }
    for (const x of [cx - 5, cx + 5]) bench(b, x, r[1] + 4.2, true, H);
  };
  if (!low) b.detail(near);
  // The stair: a solid concrete flight, a step a box from the ground up; the landing on its column; their rails
  const [sx0, sz0, sx1, sz1] = VISITOR_STAIR.rect;
  const n = VISITOR_STAIR.steps;
  for (let k = 0; k < n; k++) {
    const za = sz1 - ((sz1 - sz0) * k) / n;
    const zb = sz1 - ((sz1 - sz0) * (k + 1)) / n;
    block(b, [sx0, zb, sx1, za], 0, stairY((za + zb) / 2) + (H - 0.035) / n / 2, CONCRETE);
  }
  const L = VISITOR_LANDING;
  block(b, [L[0], L[1], r[0] - 0.02, L[3]], H - 0.25, H, CONCRETE);
  block(b, [L[0] + 0.1, L[1] + 0.1, L[0] + 0.5, L[1] + 0.5], 0, H - 0.25, CONCRETE_DARK);
  // (the rails: the roof's round its edge with a gap where the landing meets it, the landing's, the flight's outer side)
  const roofRail: [Pt, Pt][] = [
    [[r[0] - 0.1, r[1] - 0.1], [r[2] + 0.1, r[1] - 0.1]],
    [[r[2] + 0.1, r[1] - 0.1], [r[2] + 0.1, r[3] + 0.1]],
    [[r[2] + 0.1, r[3] + 0.1], [r[0] - 0.1, r[3] + 0.1]],
    [[r[0] - 0.1, r[3] + 0.1], [r[0] - 0.1, L[3]]],
  ];
  const landingRail: [Pt, Pt][] = [
    [[r[0] - 0.1, L[1] - 0.1], [L[0] - 0.1, L[1] - 0.1]],
    [[L[0] - 0.1, L[1] - 0.1], [L[0] - 0.1, L[3]]],
  ];
  const rail = (a: Pt, c: Pt, y0: number, y1: number) => {
    // (posts every couple of metres, a top rail sloping with the flight)
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const k = Math.max(1, Math.round(len / 2));
    for (let i = 0; i <= k; i++) {
      const t = i / k;
      const y = y0 + (y1 - y0) * t;
      b.add(new THREE.BoxGeometry(0.05, 1.0, 0.05).translate(a[0] + (c[0] - a[0]) * t, y + 0.5, a[1] + (c[1] - a[1]) * t), STEEL);
    }
    const g = new THREE.BoxGeometry(Math.hypot(len, y1 - y0), 0.05, 0.05);
    g.rotateZ(Math.atan2(y1 - y0, len)).rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0])).translate((a[0] + c[0]) / 2, (y0 + y1) / 2 + 1.0, (a[1] + c[1]) / 2);
    b.add(g, STEEL);
  };
  // (the flight's rail: always, it's how you read the stair from afar; the rest near only, but on phones, which draw no
  // near detail, in with the rest: up there a phone's visitor would see no rail round the roof, Phase 6's polish)
  rail([sx0 - 0.05, sz1], [sx0 - 0.05, sz0], stairY(sz1), H);
  const rest = () => {
    for (const [a, c] of [...roofRail, ...landingRail]) rail(a, c, H, H);
  };
  if (low) rest();
  else b.detail(rest);
}

/** The base's name on its low wall by the main gate, on the face that looks out along the way in (east, since the
 * gate's in the east side) */
function nameWall(b: Batch) {
  const s = SIGN_WALL;
  block(b, s, 0, SIGN_WALL_H, BRICK);
  block(b, [s[0] - 0.05, s[1] - 0.05, s[2] + 0.05, s[3] + 0.05], SIGN_WALL_H, SIGN_WALL_H + 0.08, CONCRETE_DARK);
  if (MAIN_GATE.ry) sign(b, 0, s[3] - s[1] - 0.6, 0.85, s[2] + 0.006, SIGN_WALL_H / 2 + 0.1, (s[1] + s[3]) / 2, Math.PI / 2);
  else sign(b, 0, s[2] - s[0] - 0.6, 0.85, (s[0] + s[2]) / 2, SIGN_WALL_H / 2 + 0.1, s[3] + 0.006);
  // (a low brick planter along the foot of its face, a clipped hedge in it)
  const f: Rect = MAIN_GATE.ry ? [s[2] + 0.02, s[1] + 0.2, s[2] + 0.9, s[3] - 0.2] : [s[0] + 0.2, s[3] + 0.02, s[2] - 0.2, s[3] + 0.9];
  block(b, f, 0, 0.3, BRICK);
  block(b, [f[0] + 0.1, f[1] + 0.1, f[2] - 0.1, f[3] - 0.1], 0.3, 0.48, HEDGE);
  // (two flags on their poles behind it, flying along the wall: the city's colours, as the parade ground's)
  NAME_FLAGS.forEach(([a, d], i) => {
    const [x, z] = gatePt(MAIN_GATE, a, d);
    cyl(b, 0.07, NAME_FLAG_H, x, 0, z, STEEL, 8);
    const [p, q] = [gatePt(MAIN_GATE, a + 0.08, d), gatePt(MAIN_GATE, a + 2.4, d)];
    const r: Rect = [Math.min(p[0], q[0]) - 0.01, Math.min(p[1], q[1]) - 0.01, Math.max(p[0], q[0]) + 0.01, Math.max(p[1], q[1]) + 0.01];
    const [top, bottom] = i ? [FLAG_C, FLAG_M] : [FLAG_M, FLAG_C];
    block(b, r, NAME_FLAG_H - 0.75, NAME_FLAG_H - 0.15, top);
    block(b, [r[0] - 0.002, r[1] - 0.002, r[2] + 0.002, r[3] + 0.002], NAME_FLAG_H - 1.35, NAME_FLAG_H - 0.75, bottom);
  });
}

/* ---------- The base itself (Phase 3) ---------- */

const PAVE = toon(STONE.paving);
const EARTH = toon(COVER.dirt);
const HQ_WALL = toon('#b8b2c9');
const BLOCK_WALL = toon('#a59fb8');
const TRIM = toon('#6b6884');
const OLIVE = toon('#5d6b52');
/** The paint on the joyrides' own parts: white, tinted per vehicle by its instance's colour (`loans()`) */
const LOAN_PAINT = toon('#ffffff');
const YELLOW = toon(ROAD.yellow);
const FLAG_M = toon('#e219e5');
const FLAG_C = toon('#00c2ff');
const DARK = toon('#191a28');
const HEDGE = toon(PLANT.hedge);
/** (the loop's polish) The visitors' centre's glass, lit inside at night */
export const CENTRE_GLASS = neon(GLASS_LIT, 0.06, 1.2);
/** The name wall's flagpoles' height: shorter than the parade ground's, under the visitors' centre's rail (nothing at
 * the gate stands over it) */
const NAME_FLAG_H = 6.5;
/** The name wall's two flagpoles, in the main gate's frame (along its line, out from it): behind the wall */
const NAME_FLAGS: Pt[] = [
  [MAIN_GATE.half + 4, 3.5],
  [MAIN_GATE.half + 8.5, 3.5],
];
/** The patrol's track: worn grass, not bare earth (it read too red against the lawn) */
const TRACK = toon(COVER.worn);

/** A block's window bands on its two long faces (along x), a band a storey */
function bands(b: Batch, r: Rect, storeys: number, storeyH: number) {
  for (let k = 0; k < storeys; k++) {
    const [y0, y1] = [k * storeyH + storeyH * 0.38, k * storeyH + storeyH * 0.78];
    for (const z of [r[1] - 0.03, r[3]]) block(b, [r[0] + 0.8, z, r[2] - 0.8, z + 0.03], y0, y1, WINDOWS);
  }
}
/** A plain flat-roofed block: walls, its parapet, window bands, a door on its south face at x */
function building(b: Batch, r: Rect, h: number, storeys: number, wall: THREE.Material, doorX: number, low: boolean) {
  block(b, r, 0, h - 0.3, wall);
  block(b, [r[0] - 0.15, r[1] - 0.15, r[2] + 0.15, r[3] + 0.15], h - 0.3, h, TRIM);
  bands(b, r, storeys, (h - 0.3) / storeys);
  block(b, [doorX - 0.9, r[3], doorX + 0.9, r[3] + 0.05], 0, 2.3, DOOR);
  // Its roof read from the air (the loop's H20), at every distance on the full tier: the membrane a paler field
  // inside the darker cap at its edge, and its two units on it
  if (!low) {
    block(b, [r[0] + 0.45, r[1] + 0.45, r[2] - 0.45, r[3] - 0.45], h, h + 0.012, CONCRETE_DARK);
    for (const x of [r[0] + 4, r[2] - 6.2]) block(b, [x, (r[1] + r[3]) / 2 - 0.9, x + 2.2, (r[1] + r[3]) / 2 + 0.9], h, h + 0.7, STEEL);
  }
  if (!low)
    b.detail(() => {
      block(b, [doorX - 1.6, r[3], doorX + 1.6, r[3] + 1.2], 2.5, 2.7, TRIM);
      // (the second polish: a darker course round its foot, a step at the door, a window band a storey on its two
      // end walls, a drainpipe at each end of the front; its roof units are drawn at every distance, above)
      block(b, [r[0] - 0.03, r[1] - 0.03, r[2] + 0.03, r[3] + 0.03], 0, 0.35, TRIM);
      block(b, [doorX - 1.3, r[3] + 0.06, doorX + 1.3, r[3] + 0.9], 0, 0.1, CONCRETE);
      const sh = (h - 0.3) / storeys;
      for (let k = 0; k < storeys; k++) for (const x of [r[0] - 0.03, r[2]]) block(b, [x, r[1] + 1.5, x + 0.03, r[3] - 1.5], k * sh + sh * 0.38, k * sh + sh * 0.78, WINDOWS);
      for (const x of [r[0] + 0.4, r[2] - 0.52]) block(b, [x, r[3] + 0.035, x + 0.12, r[3] + 0.15], 0.35, h - 0.3, TRIM);
    });
}

/** The parade ground: paved, its edge kerbed; the three flags on their poles; the monument by the HQ */
function parade(b: Batch, low: boolean) {
  const r = PARADE;
  block(b, r, 0.004, 0.034, PAVE);
  for (const [a, c] of [
    [[r[0], r[1]], [r[2], r[1]]],
    [[r[0], r[3]], [r[2], r[3]]],
    [[r[0], r[1]], [r[0], r[3]]],
    [[r[2], r[1]], [r[2], r[3]]],
  ] as [Pt, Pt][])
    bar(b, a, c, 0.07, 0.2, KERB, 0.1);
  // (paved between the square and the HQ's portico, the monument standing on it)
  block(b, [MONUMENT[0] - 7, HQ[3] + 0.02, MONUMENT[0] + 7, r[1] - 0.1], 0.004, 0.02, PAVE);
  // The drill square's painted lines: a border 3 in from the kerb and the saluting line before the flags at every
  // distance on the full tier (the loop's H20: the square read from the air), the ranks' markers down the middle near
  const y = 0.04;
  const [x0, z0, x1, z1] = [r[0] + 3, r[1] + 3, r[2] - 3, r[3] - 3];
  if (!low) {
    for (const [a, c] of [[[x0, z0], [x1, z0]], [[x0, z1], [x1, z1]], [[x0, z0], [x0, z1]], [[x1, z0], [x1, z1]]] as [Pt, Pt][]) strip(b, a, c, 0.12, y, LINE);
    strip(b, [x0 + 6, z0 + 5], [x1 - 6, z0 + 5], 0.16, y, YELLOW);
  }
  if (!low)
    b.detail(() => {
      for (let z = z0 + 11; z < z1 - 4; z += 5) for (let x = x0 + 8; x <= x1 - 8; x += 5.5) strip(b, [x - 0.5, z], [x + 0.5, z], 0.05, y, LINE);
      // (two benches along its west side, between the trees, facing the square)
      for (const z of [r[1] + 12.5, r[3] - 12.5]) bench(b, r[0] - 1.4, z, false);
    });
  FLAGPOLES.forEach(([x, z], i) => {
    cyl(b, 0.07, FLAG_H, x, 0, z, STEEL, 8);
    // (the city's colours: magenta over cyan, the middle one the other way)
    const [top, bottom] = i === 1 ? [FLAG_C, FLAG_M] : [FLAG_M, FLAG_C];
    block(b, [x + 0.08, z - 0.01, x + 2.4, z + 0.01], FLAG_H - 0.75, FLAG_H - 0.15, top);
    block(b, [x + 0.08, z - 0.012, x + 2.4, z + 0.012], FLAG_H - 1.35, FLAG_H - 0.75, bottom);
  });
  const [mx, mz] = MONUMENT;
  block(b, [mx - 1.6, mz - 1.6, mx + 1.6, mz + 1.6], 0, 0.6, HQ_WALL);
  block(b, [mx - 0.9, mz - 0.9, mx + 0.9, mz + 0.9], 0.6, 1.4, TRIM);
  cyl(b, 0.18, 4.6, mx, 1.4, mz, HQ_WALL, low ? 4 : 8, 0.5);
}

/** The HQ: three storeys, a portico over its door onto the parade ground */
function hq(b: Batch, low: boolean) {
  const r = HQ;
  const cx = (r[0] + r[2]) / 2;
  building(b, r, HQ_H, 3, HQ_WALL, cx, low);
  block(b, [cx - 5, r[3], cx + 5, r[3] + 3], 3.2, 3.5, TRIM);
  for (const x of [cx - 4.6, cx + 4.6]) block(b, [x - 0.25, r[3] + 2.5, x + 0.25, r[3] + 3], 0, 3.2, HQ_WALL);
  // (a clipped hedge along its front either side of the portico; its back door and the path from it to the avenue)
  for (const [x0, x1] of [[r[0] + 1, cx - 6], [cx + 6, r[2] - 1]]) block(b, [x0, r[3] + 0.5, x1, r[3] + 1.3], 0, 0.7, HEDGE);
  block(b, [cx - 0.9, r[1] - 0.05, cx + 0.9, r[1]], 0, 2.3, DOOR);
  block(b, [cx - 1.2, AVENUE[0][1] + AVENUE_HALF - 0.1, cx + 1.2, r[1] - 0.2], 0.004, 0.02, PAVE);
  // (the second polish: the jeeps parked behind it on their pad, every tier (they're solid); near only the
  // portico's steps, the stair head and mast on the roof, a bin either side of the door and a blank noticeboard by
  // the back path)
  const [j0, j1] = [PARKED_JEEPS[0], PARKED_JEEPS[PARKED_JEEPS.length - 1]];
  block(b, [j0[0] - 1, j0[1] - 0.4, j1[2] + 1, j0[3] + 0.4], 0.004, 0.018, CONCRETE_DARK);
  // (the jeeps on it are the joyrides' own, drawn by `loans()`: docs/airbase-breakin-plan.md)
  if (!low)
    b.detail(() => {
      block(b, [cx - 5, r[3] + 3, cx + 5, r[3] + 3.6], 0, 0.12, CONCRETE);
      block(b, [cx - 3, r[1] + 3, cx + 3, r[1] + 8], HQ_H, HQ_H + 2, HQ_WALL);
      block(b, [cx - 3.15, r[1] + 2.85, cx + 3.15, r[1] + 8.15], HQ_H + 2, HQ_H + 2.2, TRIM);
      cyl(b, 0.05, 2.4, cx + 12, HQ_H, r[1] + 5, STEEL, 6);
      for (const x of [cx - 5.8, cx + 5.8]) cyl(b, 0.25, 0.8, x, 0, r[3] + 3.4, STEEL_DARK, 10);
      const [nx, nz] = [cx - 3, r[1] - 2.6];
      for (const x of [nx - 0.9, nx + 0.9]) block(b, [x - 0.05, nz - 0.05, x + 0.05, nz + 0.05], 0, 2, STEEL_DARK);
      block(b, [nx - 0.9, nz - 0.04, nx + 0.9, nz + 0.04], 0.9, 1.9, DARK);
      block(b, [nx - 0.75, nz - 0.05, nx + 0.75, nz - 0.04], 1.05, 1.75, WHITE);
    });
}
/** A plain bench: a seat and back on two legs, along z (`alongX`: along x), facing +x (or +z) */
function bench(b: Batch, x: number, z: number, alongX: boolean, y = 0) {
  const box = (dx0: number, dz0: number, dx1: number, dz1: number, y0: number, y1: number) =>
    alongX ? block(b, [x + dz0, z + dx0, x + dz1, z + dx1], y + y0, y + y1, TRIM) : block(b, [x + dx0, z + dz0, x + dx1, z + dz1], y + y0, y + y1, TRIM);
  box(-0.25, -0.9, 0.25, 0.9, 0.4, 0.47);
  box(-0.3, -0.9, -0.24, 0.9, 0.47, 0.9);
  for (const dz of [-0.7, 0.7]) box(-0.2, dz - 0.04, 0.2, dz + 0.04, 0, 0.4);
}

/** A barracks block: two storeys, window bands, a door at each end of its south face */
function barracks(b: Batch, r: Rect, low: boolean) {
  building(b, r, BARRACKS_H, 2, BLOCK_WALL, r[0] + 4, low);
  block(b, [r[2] - 4.9, r[3], r[2] - 3.1, r[3] + 0.05], 0, 2.3, DOOR);
  if (!low)
    b.detail(() => {
      // (the second polish: its other door's canopy and step, a bin by the first, a bench under the windows)
      block(b, [r[2] - 5.6, r[3], r[2] - 2.4, r[3] + 1.2], 2.5, 2.7, TRIM);
      block(b, [r[2] - 5.3, r[3] + 0.06, r[2] - 2.7, r[3] + 0.9], 0, 0.1, CONCRETE);
      cyl(b, 0.25, 0.8, r[0] + 6.2, 0.02, r[3] + 0.75, STEEL_DARK, 10);
      bench(b, (r[0] + r[2]) / 2, r[3] + 0.75, true);
    });
}

/** The mess hall */
function services(b: Batch, low: boolean) {
  for (const { rect, h } of SERVICES) {
    building(b, rect, h, 1, BLOCK_WALL, (rect[0] + rect[2]) / 2, low);
    // (its paved terrace along the front; near only two tables with their benches, clear of the door's queue)
    block(b, [rect[0] + 8, rect[3] + 0.06, rect[2] - 8, rect[3] + 6.2], 0.004, 0.022, PAVE);
    if (!low)
      b.detail(() => {
        // (the second polish: an awning over the door's half of the terrace on four posts, a bike rack at its east
        // end, a bin by the door)
        const mx = (rect[0] + rect[2]) / 2;
        block(b, [mx - 6, rect[3] + 0.05, mx + 6, rect[3] + 2.6], 2.9, 3.0, OLIVE);
        for (const x of [mx - 5.8, mx + 5.8]) block(b, [x - 0.06, rect[3] + 2.4, x + 0.06, rect[3] + 2.52], 0.022, 2.9, STEEL_DARK);
        for (let k = 0; k < 5; k++) block(b, [rect[2] - 9.4 + k * 0.5, rect[3] + 4.9, rect[2] - 9.34 + k * 0.5, rect[3] + 5.7], 0.022, 0.8, STEEL);
        cyl(b, 0.25, 0.8, mx - 2.2, 0.022, rect[3] + 0.6, STEEL_DARK, 10);
        for (const x of [rect[0] + 12, rect[2] - 12]) {
          const z = rect[3] + 3.2;
          block(b, [x - 0.9, z - 0.4, x + 0.9, z + 0.4], 0.68, 0.75, TRIM);
          block(b, [x - 0.08, z - 0.3, x + 0.08, z + 0.3], 0.022, 0.68, TRIM);
          for (const s of [-1, 1]) {
            block(b, [x - 0.9, z + s * 0.85 - 0.14, x + 0.9, z + s * 0.85 + 0.14], 0.38, 0.45, TRIM);
            for (const lx of [x - 0.7, x + 0.7]) block(b, [lx - 0.05, z + s * 0.85 - 0.1, lx + 0.05, z + s * 0.85 + 0.1], 0.022, 0.38, TRIM);
          }
        }
      });
  }
}

/** How far south of a barracks row its footpath's far edge is, and where the camp's spine path runs (between the
 * rows' second and third blocks) */
const PATH_OUT = 1.9;
const SPINE_X = (BARRACKS[1][2] + BARRACKS[2][0]) / 2;
/** The camp's footpaths: the spine north from the front row's path, between the blocks, to the service road's edge;
 * the front row's path on west to the mess hall's terrace (a little lower than the rows' paths they cross) */
function campPaths(b: Batch) {
  const south = BARRACKS[0][3] + PATH_OUT;
  // (the service road's south edge at the spine)
  const [p, q] = [SERVICE_ROAD[0], SERVICE_ROAD[1]];
  const north = p[1] + ((q[1] - p[1]) * (SPINE_X - p[0])) / (q[0] - p[0]) + ROAD_HALF + 0.2;
  block(b, [SPINE_X - 1, north, SPINE_X + 1, south - 0.02], 0.004, 0.016, PAVE);
  const m = SERVICES[0].rect;
  const mx = (m[0] + m[2]) / 2;
  // (down from the terrace, then east along the front row's line to its path's west end)
  block(b, [mx - 1, m[3] + 6, mx + 1, south - 0.02], 0.004, 0.016, PAVE);
  block(b, [mx + 1.02, south - 1.62, BARRACKS[0][0] - 0.02, south - 0.02], 0.004, 0.012, PAVE);
}

/** The motor pool: its concrete yard, the shed along its north side (open bays), its trucks in a row, its road in */
function motorPool(b: Batch, low: boolean) {
  const r = MOTOR_POOL;
  block(b, r, 0.004, 0.03, CONCRETE_DARK);
  const s = MOTOR_SHED;
  block(b, [s[0], s[1], s[2], s[1] + 1], 0, MOTOR_SHED_H, BLOCK_WALL);
  for (const x of [s[0], s[2] - 0.4]) block(b, [x, s[1], x + 0.4, s[3]], 0, MOTOR_SHED_H, BLOCK_WALL);
  block(b, [s[0] - 0.3, s[1] - 0.3, s[2] + 0.3, s[3] + 0.6], MOTOR_SHED_H, MOTOR_SHED_H + 0.35, ROOF);
  block(b, [s[0] + 0.4, s[1] + 1, s[2] - 0.4, s[1] + 1.05], 0.03, MOTOR_SHED_H - 0.1, DARK);
  // (the trucks in their bays are the joyrides' own, drawn by `loans()`: docs/airbase-breakin-plan.md)
  if (!low)
    b.detail(() => {
      // (the trucks' bays painted on the yard, and a few drums by the shed's east end)
      for (let k = 0; k <= 6; k++) strip(b, [r[0] + 4.5 + k * 11, r[1] + 25], [r[0] + 4.5 + k * 11, r[1] + 35], 0.07, 0.036, YELLOW);
      // (the second polish: the shed's posts between its open bays, and a strip light under its roof's front)
      for (let x = s[0] + 12.2; x < s[2] - 6; x += 12.2) block(b, [x - 0.2, s[3] - 0.4, x + 0.2, s[3]], 0.03, MOTOR_SHED_H, BLOCK_WALL);
      block(b, [s[0] + 1, s[3] + 0.2, s[2] - 1, s[3] + 0.4], MOTOR_SHED_H - 0.06, MOTOR_SHED_H - 0.005, WALL_LAMP);
      for (const [dx, dz, red] of [[0, 0, 0], [0.75, 0.1, 0], [0.35, 0.72, 1], [1.5, 0.05, 0]] as const) cyl(b, 0.3, 0.9, s[2] + 1.6 + dx, 0.03, s[3] + 1.5 + dz, red ? RED : OLIVE, 10);
    });
  for (let i = 1; i < SERVICE_ROAD.length; i++) roadPiece(b, SERVICE_ROAD, i, 0, 1, ROAD_HALF, i % 2 ? 0.015 : 0.01, { lineFrom: i === 1 ? (AVENUE_HALF + 2) / Math.hypot(SERVICE_ROAD[1][0] - SERVICE_ROAD[0][0], SERVICE_ROAD[1][1] - SERVICE_ROAD[0][1]) : 0 });
}

/** The water tower: four legs, the tank, its cap */
function waterTower(b: Batch, low: boolean) {
  const { x, z, half, tank, r, top } = WATER_TOWER;
  for (const [dx, dz] of [[-half, -half], [half, -half], [-half, half], [half, half]] as Pt[]) block(b, [x + dx - 0.15, z + dz - 0.15, x + dx + 0.15, z + dz + 0.15], 0, tank[0], STEEL);
  if (!low) b.detail(() => {
    for (const s of [-1, 1]) bar(b, [x - half, z + s * half], [x + half, z + s * half], tank[0] * 0.5, 0.08, STEEL);
  });
  cyl(b, r, tank[1] - tank[0], x, tank[0], z, CONCRETE, low ? 12 : 20);
  cyl(b, 0.3, top - tank[1], x, tank[1], z, ROOF, low ? 12 : 20, r);
}

/** The firing range: its lanes on the ground, the earth berm they face, the range house (scenery: no targets) */
function range(b: Batch) {
  const r = RANGE;
  block(b, [r[0] + 8, r[1] + 6, RANGE_HOUSE[0] - 1, r[3] - 6], 0.004, 0.024, toon(COVER.bare));
  const w = (r[3] - r[1] - 12) / RANGE_LANES;
  for (let k = 0; k <= RANGE_LANES; k++) {
    const z = r[1] + 6 + k * w;
    strip(b, [r[0] + 8, z], [RANGE_HOUSE[0] - 1, z], 0.08, Y.line, WHITE);
  }
  // (the berm: a long earth bank, its sides sloping)
  const [bx0, bz0, bx1, bz1] = BERM;
  const bank = new THREE.CylinderGeometry(1, (bx1 - bx0) / 2, BERM_H, 4, 1).rotateY(Math.PI / 4).scale(1, 1, (bz1 - bz0) / (bx1 - bx0));
  b.add(bank.translate((bx0 + bx1) / 2, BERM_H / 2, (bz0 + bz1) / 2), EARTH);
  building(b, RANGE_HOUSE, 4, 1, BLOCK_WALL, (RANGE_HOUSE[0] + RANGE_HOUSE[2]) / 2, true);
  // (the loop's polish) The firing line's shelter: a flat roof on posts across the lanes before the range house, a
  // post at each lane's line; the range's red flag on its pole north of the house (flying: the range is in use)
  const [fx0, fx1] = [RANGE_HOUSE[0] - 7, RANGE_HOUSE[0] - 1.5];
  const [fz0, fz1] = [r[1] + 5.5, r[3] - 5.5];
  block(b, [fx0, fz0, fx1, fz1], 2.9, 3.1, ROOF);
  for (let k = 0; k <= RANGE_LANES; k++) block(b, [fx0 + 0.3, r[1] + 6 + k * w - 0.09, fx0 + 0.48, r[1] + 6 + k * w + 0.09], 0, 2.9, STEEL);
  for (const z of [fz0 + 0.3, fz1 - 0.48]) block(b, [fx1 - 0.48, z, fx1 - 0.3, z + 0.18], 0, 2.9, STEEL);
  const [px, pz] = [(RANGE_HOUSE[0] + RANGE_HOUSE[2]) / 2, RANGE_HOUSE[1] - 2.5];
  cyl(b, 0.06, 7, px, 0, pz, STEEL, 6);
  block(b, [px + 0.06, pz - 0.015, px + 1.6, pz + 0.015], 6.1, 6.9, RED);
}

/** A watchtower: four legs, a platform, a cabin with windows all round, its roof and searchlight */
function watchtower(b: Batch, x: number, z: number, low: boolean) {
  const H = WATCHTOWER_H;
  for (const [dx, dz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]] as Pt[]) block(b, [x + dx - 0.1, z + dz - 0.1, x + dx + 0.1, z + dz + 0.1], 0, H - 2.4, STEEL);
  block(b, [x - 1.5, z - 1.5, x + 1.5, z + 1.5], H - 2.5, H - 2.3, TRIM);
  block(b, [x - 1.3, z - 1.3, x + 1.3, z + 1.3], H - 2.3, H - 0.6, BLOCK_WALL);
  block(b, [x - 1.32, z - 1.32, x + 1.32, z + 1.32], H - 1.7, H - 0.9, WINDOWS);
  block(b, [x - 1.6, z - 1.6, x + 1.6, z + 1.6], H - 0.6, H - 0.35, ROOF);
  block(b, [x - 0.2, z - 0.2, x + 0.2, z + 0.2], H - 0.35, H - 0.05, light('#fff1d0'));
  if (!low) b.detail(() => {
    for (const s of [-1, 1]) bar(b, [x - 1.2, z + s * 1.2], [x + 1.2, z + s * 1.2], (H - 2.4) / 2, 0.06, STEEL);
    // (the loop's polish: a ladder up between two legs to a hatch in the platform, the platform's rail round the cabin,
    // the cabin's door)
    for (const d of [-0.25, 0.25]) block(b, [x + d - 0.03, z + 1.28, x + d + 0.03, z + 1.34], 0, H - 2.5, STEEL_DARK);
    for (let y = 0.35; y < H - 2.6; y += 0.35) block(b, [x - 0.25, z + 1.29, x + 0.25, z + 1.33], y, y + 0.04, STEEL_DARK);
    for (const s of [-1, 1]) {
      block(b, [x - 1.48, z + s * 1.46 - 0.02, x + 1.48, z + s * 1.46 + 0.02], H - 1.45, H - 1.4, STEEL);
      block(b, [x + s * 1.46 - 0.02, z - 1.48, x + s * 1.46 + 0.02, z + 1.48], H - 1.45, H - 1.4, STEEL);
    }
    block(b, [x - 0.4, z + 1.3, x + 0.4, z + 1.33], H - 2.3, H - 0.95, DOOR);
  });
}

/** The wall gate's gatehouse against the wall: its blast doors shut on its south face, hazard bands across them */
function gatehouse(b: Batch, low: boolean) {
  const r = WALL_GATE;
  const H = GATEHOUSE_H;
  block(b, [r[0], r[1], r[2], r[3] - 0.6], 0, H, CONCRETE_DARK);
  block(b, [r[0] - 0.3, r[1], r[2] + 0.3, r[3] - 0.3], H - 0.6, H, TRIM);
  const cx = (r[0] + r[2]) / 2;
  for (const s of [-1, 1]) block(b, [cx + (s < 0 ? -9 : 0.06), r[3] - 0.6, cx + (s < 0 ? -0.06 : 9), r[3] - 0.2], 0, 7, STEEL_DARK);
  // (the loop's polish) A lamp over each side of the doors, and a lit window band either side of them high on its face
  for (const s of [-1, 1]) block(b, [cx + s * 9.6 - 0.3, r[3] - 0.25, cx + s * 9.6 + 0.3, r[3] + 0.05], 7.3, 7.5, light('#fff1d0'));
  for (const s of [-1, 1]) {
    const [a, c] = s < 0 ? [r[0] + 0.8, cx - 10.2] : [cx + 10.2, r[2] - 0.8];
    if (c - a > 1) block(b, [a, r[3] - 0.6, c, r[3] - 0.57], 5.6, 6.6, WINDOWS);
  }
  if (!low)
    b.detail(() => {
      for (let k = 0; k < 9; k++) block(b, [cx - 9 + k * 2, r[3] - 0.2, cx - 8 + k * 2, r[3] - 0.17], 0.4, 0.9, k % 2 ? DARK : YELLOW);
      // (a yellow and dark band down each side of the doors' opening, and the doors' seam)
      for (const s of [-1, 1]) for (let k = 0; k < 7; k++) block(b, [cx + s * 9.05 - 0.07, r[3] - 0.2, cx + s * 9.05 + 0.07, r[3] - 0.16], k, k + 0.5, YELLOW);
    });
}

/**
 * The watchtowers' searchlights at night (Phase 4): one instanced cone, each beam from its tower's top down to the
 * ground, sweeping slowly either side of the way into the base (`SWEEP`); held still under reduced motion (the Strip's
 * searchlights' way, stripmarks3d.ts)
 */
function searchlights(scene: THREE.Scene, tick: ((f: Tick) => void) | undefined) {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = softBeam({ h: BEAM_L, r0: 0.2, r1: 2.4, fade: 1.4, sides: 12 });
  const mat = new THREE.MeshBasicMaterial({ color: '#fff4dc', vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const beams = new THREE.InstancedMesh(g, mat, WATCHTOWERS.length);
  beams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  beams.frustumCulled = false;
  beams.userData.keep = true;
  beams.name = 'airbase-searchlights';
  scene.add(fx(moving(beams)));
  const [M, Q, V, D, UP, ONE] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 1, 1)];
  const set = (t: number, night: number) => {
    mat.opacity = 0.07 * night;
    beams.visible = night > 0.05;
    if (!beams.visible) return;
    WATCHTOWERS.forEach(([x, z], i) => {
      // (its yaw: at rest in towards the base, swinging either side; the beam down to the ground some 20 off)
      const a = searchRest([x, z]) + (reduced ? 0 : Math.sin(t * 0.22 + i * 1.7) * SWEEP);
      D.set(Math.cos(a), -0.42, -Math.sin(a)).normalize();
      M.compose(V.set(x, WATCHTOWER_H - 0.2, z), Q.setFromUnitVectors(UP, D), ONE);
      beams.setMatrixAt(i, M);
    });
    beams.instanceMatrix.needsUpdate = true;
  };
  set(0, 0);
  const near = nearGate(400);
  tick?.((env) => {
    if (!near(...AIRBASE_RECT)) return;
    set(Date.now() / 1000, env.night);
  });
}

/**
 * The wall's lights' washes (Phase 6): a quad down its outer face under each light (airbasedress.ts `WALL_LIGHTS`),
 * narrow at the light and fanning out as it falls, and on (Phase 6's polish) as a pool on the grass at its foot; the
 * piers' lamps the same, as narrow as a pier. One additive mesh in the FX layer, at night only and under the bloom's
 * threshold (the city's wall's floodlights' way, wall3d.ts). Not on phones
 */
function wallWash(scene: THREE.Scene, tick: ((f: Tick) => void) | undefined) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const quad = (a: number[], c: number[], d: number[], e: number[], v0: number, v1: number) => {
    const n = pos.length / 3;
    pos.push(...a, ...c, ...d, ...e);
    uv.push(0, v0, 1, v0, 1, v1, 0, v1);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const POOL = 1.8;
  for (const [lights, off, W] of [
    [WALL_LIGHTS, FENCE_T / 2 + 0.04, 2.6],
    [PIER_LIGHTS, 0.04, PIER - 0.12],
  ] as const) {
    for (const l of lights) {
      // (a hair off the outer face, out: up the face (v 0 to 1), then out over the grass (v 0 to -1))
      const [cx, cz] = [l.x + l.nx * off, l.z + l.nz * off];
      const [ax, az] = [cx - l.nz * (W / 2), cz + l.nx * (W / 2)];
      const [bx, bz] = [cx + l.nz * (W / 2), cz - l.nx * (W / 2)];
      quad([ax, 0.05, az], [bx, 0.05, bz], [bx, LIGHT_Y, bz], [ax, LIGHT_Y, az], 0, 1);
      const [px, pz] = [l.nx * POOL, l.nz * POOL];
      const g = 0.4;
      quad([ax, 0.04, az], [bx, 0.04, bz], [bx + px + l.nz * g, 0.04, bz + pz - l.nx * g], [ax + px - l.nz * g, 0.04, az + pz + l.nx * g], 0, -1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    name: 'airbase-wall-wash',
    uniforms: { uNight: { value: 0 }, uColor: { value: new THREE.Color('#ffe9c4') } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uNight; uniform vec3 uColor; varying vec2 vUv;
void main() {
  // (narrow at the light, at the top, fanning out as it falls; clamped: never a negative number to a power)
  float across = 1.0 - pow(clamp(abs(vUv.x * 2.0 - 1.0), 0.0, 1.0), 2.0);
  float widen = 0.2 + 0.8 * (1.0 - clamp(vUv.y, 0.0, 1.0));
  float fan = smoothstep(1.0 - widen, 1.0, across);
  float a = uNight * 0.36 * fan * (0.3 + 0.7 * pow(clamp(vUv.y, 0.0, 1.0), 0.8));
  // (the pool on the grass: as bright as the face's foot where it meets it, fading out)
  if (vUv.y < 0.0) { float d = clamp(1.0 + vUv.y, 0.0, 1.0); a = uNight * 0.11 * smoothstep(0.0, 1.0, across) * d * d; }
  gl_FragColor = vec4(uColor * a, 1.0);
  #include <colorspace_fragment>
}`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const m = fx(new THREE.Mesh(g, mat));
  m.name = 'airbase-wall-wash';
  m.visible = false;
  scene.add(m);
  const near = nearGate(400);
  tick?.((env) => {
    if (!near(...AIRBASE_RECT)) return;
    mat.uniforms.uNight.value = env.night;
    m.visible = env.night > 0.05;
  });
}

/**
 * The base's vehicles you can take for a joyride (docs/airbase-breakin-plan.md Phase 2, airbaseloans.ts): one
 * instanced mesh a kind and a material, on the main thread, near only; a taken one's instance shrunk to nothing so its
 * spot stands empty till it's back. The tanks and the ATVs as the base's own (airbasevehicles3d.ts), the jeeps and the
 * trucks the traffic's off-roader and truck in olive. No ink outlines, as every vehicle
 */
function loans(scene: THREE.Scene, tick: ((f: Tick) => void) | undefined, low: boolean) {
  const group = bare(new THREE.Group());
  group.name = 'airbase-loans';
  const parts: { im: THREE.InstancedMesh; mine: Loan[] }[] = [];
  /** The camouflaged one's paint, over the same shape */
  const camo = (accent: PaintId) => camoPaint(carMaterials().detail as THREE.MeshToonMaterial, paintHex(accent), CAR_SCALE);
  const white = new THREE.Color(1, 1, 1);
  /** Each kind's parts at the origin facing +x, as meshes: their geometry, material, and whether they carry the paint */
  const meshesOf = (kind: LoanKind): { geo: THREE.BufferGeometry; mat: THREE.Material; paint: boolean }[] => {
    if (kind === 'jeep' || kind === 'truck') {
      const g = carGeometry(kind === 'jeep' ? 'offroad' : 'truck');
      return [
        { geo: g.paint, mat: carMaterials().detail, paint: true },
        { geo: g.detail, mat: carMaterials().detail, paint: false },
      ];
    }
    const b = new Batch();
    if (kind === 'tank') tank(b, 0, 0, 0, !low);
    else atv(b, 0, 0, 0, LOAN_PAINT, !low);
    const g = new THREE.Group();
    b.build(g, { cast: true, receive: true });
    const out: { geo: THREE.BufferGeometry; mat: THREE.Material; paint: boolean }[] = [];
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) out.push({ geo: m.geometry, mat: m.material as THREE.Material, paint: m.material === LOAN_PAINT });
    });
    return out;
  };
  for (const kind of ['tank', 'atv', 'jeep', 'truck'] as const) {
    const mine = LOANS.filter((l) => l.kind === kind);
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, mine: Loan[], paint: boolean) => {
      if (!mine.length) return;
      const im = new THREE.InstancedMesh(geo, mat, mine.length);
      im.castShadow = im.receiveShadow = true;
      mine.forEach((l, i) => im.setColorAt(i, paint ? new THREE.Color(l.paint) : white));
      parts.push({ im, mine });
      group.add(im);
    };
    for (const { geo, mat, paint } of meshesOf(kind)) {
      put(geo, mat, paint ? mine.filter((l) => !l.camo) : mine, paint);
      if (paint) for (const l of mine) if (l.camo) put(geo, camo(l.camo), [l], true);
    }
  }
  bare(group);
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const P = new THREE.Vector3();
  const ONE = new THREE.Vector3(1, 1, 1);
  const NONE = new THREE.Vector3(0, 0, 0);
  const lay = () => {
    for (const { im, mine } of parts) {
      mine.forEach((l, i) => im.setMatrixAt(i, M.compose(P.set(l.x, 0, l.z), Q.setFromAxisAngle(UP, l.yaw), taken.has(l.id) ? NONE : ONE)));
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
    }
  };
  lay();
  onTaken(lay);
  scene.add(group);
  const near = nearGate(260);
  tick?.(() => {
    group.visible = near(...AIRBASE_RECT);
  });
}

/** The base's vehicles on their loops (airbaselife.ts), olive, as the Docks' truck: on the clock while the camera's
 * near, still under reduced motion */
function vehicles(scene: THREE.Scene, tick: ((f: Tick) => void) | undefined) {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // (one mesh each, the owner's trim: its paint given the olive in its vertex colours and merged with its detail, drawn
  // with the detail's own material)
  const olive = new THREE.Color(paintHex('olive'));
  const cars = BASE_VEHICLES.map((v) => {
    const geo = carGeometry(v.car, { crew: true });
    const one = () => {
      const paint = geo.paint.clone();
      const c = paint.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * olive.r, c.getY(i) * olive.g, c.getZ(i) * olive.b);
      return mergeGeometries([paint, geo.detail.clone()]) ?? geo.detail;
    };
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(one(), carMaterials().detail);
    g.add(mesh);
    // (its model's file comes in after: carstreet.ts puts the new shape into `geo`)
    let from = geo.paint.attributes.position;
    const fresh = () => {
      if (geo.paint.attributes.position === from) return;
      from = geo.paint.attributes.position;
      mesh.geometry.dispose();
      mesh.geometry = one();
    };
    for (const m of g.children) m.castShadow = m.receiveShadow = true;
    g.name = v.id;
    scene.add(bare(moving(g)));
    return { v, g, fresh };
  });
  // (the tank on its laps of the motor pool: docs/airbase-aircraft-plan.md Phase 4)
  const tanks = BASE_TANKS.map((v) => {
    const g = tankGroup();
    for (const c of g.children) c.matrixAutoUpdate = true;
    g.name = v.id;
    scene.add(bare(moving(g)));
    return { v, g };
  });
  const place = (t: number) => {
    for (const { v, g } of cars) {
      const p = vehicleAt(v, t);
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.yaw;
    }
    for (const { v, g } of tanks) {
      const p = loopPoint(v.loop, t * v.pace);
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.yaw;
    }
  };
  place(reduced ? 0 : Date.now() / 1000);
  const near = nearGate(300);
  tick?.(() => {
    if (!near(...AIRBASE_RECT)) return;
    for (const c of cars) c.fresh();
    if (!reduced) place(Date.now() / 1000);
  });
}

/**
 * The crack in the fence (docs/airbase-breakin-plan.md): the torn ends either side of it, a broken panel leaning off
 * each with its rebar sticking out, one panel fallen flat outside, rubble strewn through the gap (low: you drive over
 * it), and a dirt path worn through it from the fields to the base
 */
function breach(b: Batch, low: boolean) {
  const { x, z, half } = BREACH;
  // (along the run and out of the base, south)
  const [a, c] = FENCE_RUNS.find(([p, q]) => Math.abs(Math.hypot(q[0] - x, q[1] - z) - half) < 0.05 || Math.abs(Math.hypot(p[0] - x, p[1] - z) - half) < 0.05)!;
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const [ux, uz] = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
  const [nx, nz] = [-uz, ux];
  const at = (s: number, o: number): Pt => [x + ux * s + nx * o, z + uz * s + nz * o];
  const at3 = (s: number, o: number, y: number): [number, number, number] => [x + ux * s + nx * o, y, z + uz * s + nz * o];
  const ry = -Math.atan2(uz, ux);
  // The path: worn through the gap, fading out into the grass either side
  quad(b, [at(-1.3, -16), at(1.3, -16), at(1.6, 16), at(-1.6, 16)], 0.006, EARTH);
  quad(b, [at(-half + 0.2, -2.5), at(half - 0.2, -2.5), at(half - 0.2, 2.5), at(-half + 0.2, 2.5)], 0.004, EARTH);
  // Each torn end: a jagged stub of the panel standing off the run's end post, its rebar out of the break
  for (const side of [-1, 1]) {
    const s = side * (half + 0.45);
    const [sx, sz] = at(s, 0);
    b.add(new THREE.BoxGeometry(0.9, 2.6, FENCE_T).rotateZ(side * 0.12).rotateY(ry).translate(sx, 1.3, sz), PANEL);
    b.add(new THREE.BoxGeometry(0.5, 1.1, FENCE_T).rotateZ(-side * 0.5).rotateY(ry).translate(...at3(side * (half - 0.05), 0, 0.55)), PANEL);
    if (!low) for (let k = 0; k < 3; k++) b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 5).rotateZ(Math.PI / 2 - side * (0.3 + k * 0.2)).rotateY(ry).translate(...at3(side * (half - 0.25), (k - 1) * 0.08, 1.6 + k * 0.4)), STEEL_DARK);
  }
  // One panel fallen out onto the grass, flat but for its broken edge on a lump of rubble
  const [fx, fz] = at(-0.6, 2.6);
  b.add(new THREE.BoxGeometry(2.8, FENCE_T, 2.4).rotateX(0.07).rotateY(ry).translate(fx, 0.2, fz), PANEL);
  // The rubble: low lumps of concrete through the gap and either side of it (seeded, the same for everyone)
  let seed = 9;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < (low ? 8 : 22); k++) {
    const [rx, rz] = at((rnd() * 2 - 1) * (half + 1), (rnd() * 2 - 1) * 2.2);
    const w = 0.25 + rnd() * 0.45;
    const h = 0.1 + rnd() * 0.22;
    b.add(new THREE.BoxGeometry(w, h, w * (0.6 + rnd() * 0.6)).rotateY(rnd() * Math.PI).translate(rx, h / 2, rz), rnd() < 0.5 ? CONCRETE : CONCRETE_DARK);
  }
}

export function register({ low, scene, tick }: { low: boolean; scene?: THREE.Scene | null; tick?: (f: Tick) => void }) {
  // The wall, a stretch a site
  FENCE_RUNS.forEach(([a, c], i) => {
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.max(1, Math.ceil(len / PIECE));
    for (let k = 0; k < n; k++) {
      const p: Pt = [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n];
      const q: Pt = [a[0] + ((c[0] - a[0]) * (k + 1)) / n, a[1] + ((c[1] - a[1]) * (k + 1)) / n];
      // (the east side's runs: mostly north to south, east of the camp; their site takes in the patrol's track)
      const east = Math.min(a[0], c[0]) > PARADE[2] && Math.abs(c[1] - a[1]) > Math.abs(c[0] - a[0]);
      site(`airbase wall ${i} ${k}`, rectOf([p, q], east && !low ? TRACK_IN + 1.5 : 1), (into) => {
        const b = new Batch();
        wall(b, p, q, low, east ? (i % 2 ? 0.012 : 0.008) : 0);
        b.build(into, { cast: true, receive: true });
      });
    }
  });
  // The crack (near only its rebar)
  site('airbase breach', [BREACH.x - BREACH.half - 17, BREACH.z - 17, BREACH.x + BREACH.half + 17, BREACH.z + 17], (into) => {
    const b = new Batch();
    breach(b, low);
    b.build(into, { cast: true, receive: true });
  });
  // The gates
  for (const g of GATES)
    site(`airbase gate ${g.id}`, rectOf([gatePt(g, -g.half - 3, -11), gatePt(g, g.half + 6, APRON_OUT)], 0), (into) => {
      const b = new Batch();
      gate(b, g, low);
      b.build(into, { cast: true, receive: true });
    });
  site('airbase gate drive', GATE_DRIVE, (into) => {
    const b = new Batch();
    gateDrive(b, low);
    b.build(into, { cast: false, receive: true });
  });
  // The avenue and the wall road, in pieces (each run at its own height: the runs lap at a bend, the wall road meets
  // the avenue's edge and the avenue's last run laps the apron's slab, and nothing's flush)
  for (const [name, road, half, ys] of [
    ['avenue', AVENUE, AVENUE_HALF, [Y.avenue, 0.02, 0.0295]],
    ['wall road', WALL_ROAD, ROAD_HALF, [0.014, 0.009, 0.014]],
  ] as const) {
    let k0 = 0;
    for (let i = 1; i < road.length; i++) {
      const [a, c] = [road[i - 1], road[i]];
      const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 40));
      for (let k = 0; k < n; k++) {
        const p: Pt = [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n];
        const q: Pt = [a[0] + ((c[0] - a[0]) * (k + 1)) / n, a[1] + ((c[1] - a[1]) * (k + 1)) / n];
        site(`airbase ${name} ${k0++}`, rectOf([p, q], half + 2.5), (into) => {
          const b = new Batch();
          roadPiece(b, road, i, k / n, (k + 1) / n, half, ys[i - 1], { dashes: !low });
          // (the wall road's stop line where it meets the avenue)
          if (name === 'wall road' && i === 1 && k === 0) strip(b, [a[0] - half + 0.5, a[1] - 1.2], [a[0] + half - 0.5, a[1] - 1.2], 0.15, Y.line, LINE);
          b.build(into, { cast: false, receive: true });
        });
      }
    }
  }
  // The cars in the visitors' bays (the main thread's: the loop's polish)
  // (the visitors' cars, their solids joining the grids as the chunk comes in, as Crestmont's)
  if (scene) {
    parkedCars(scene, 0.03, visitorCars().map(([id, x, z, yaw, c]) => [id as CarId, x, z, yaw, c]));
    addSolids(VISITOR_CAR_SOLIDS);
  }
  // The visitors' area and the base's names
  site('airbase visitors', [VISITORS[0] - 1, VISITORS[1] - 1, VISITORS_DRIVE[2] + 1, VISITORS[3] + 1], (into) => {
    const b = new Batch();
    carPark(b);
    centre(b, low);
    b.build(into, { cast: true, receive: true });
  });
  site('airbase name', [SIGN_WALL[0] - 2.5, SIGN_WALL[1] - 2.5, SIGN_WALL[2] + 2.5, SIGN_WALL[3] + 2.5], (into) => {
    const b = new Batch();
    nameWall(b);
    b.build(into, { cast: true, receive: true });
  });
  // The base itself (Phase 3), a site each (the barracks a row a site, the watchtowers each their own)
  const one = (id: string, r: Rect, draw: (b: Batch) => void) =>
    site(id, [r[0] - 2, r[1] - 2, r[2] + 2, r[3] + 2], (into) => {
      const b = new Batch();
      draw(b);
      b.build(into, { cast: true, receive: true });
    });
  one('airbase parade', [PARADE[0], MONUMENT[1] - 2, PARADE[2], PARADE[3]], (b) => parade(b, low));
  one('airbase hq', [HQ[0], AVENUE[0][1] + AVENUE_HALF, HQ[2], HQ[3] + 3], (b) => hq(b, low));
  one('airbase services', [Math.min(...SERVICES.map((q) => q.rect[0])), Math.min(...SERVICES.map((q) => q.rect[1])), Math.max(...SERVICES.map((q) => q.rect[2])), Math.max(...SERVICES.map((q) => q.rect[3])) + 6.2], (b) => services(b, low));
  one('airbase motor pool', rectOf([[MOTOR_POOL[0], MOTOR_POOL[1]], [MOTOR_POOL[2], MOTOR_POOL[3]], ...SERVICE_ROAD], 2), (b) => motorPool(b, low));
  for (let i = 0; i < BARRACKS.length; i += 4) {
    const row = BARRACKS.slice(i, i + 4);
    one(`airbase barracks ${i / 4}`, [row[0][0], row[0][1], row[row.length - 1][2], row[0][3] + PATH_OUT], (b) => {
      row.forEach((r) => barracks(b, r, low));
      // (a paved footpath along the row's doors)
      block(b, [row[0][0], row[0][3] + 0.3, row[row.length - 1][2], row[0][3] + PATH_OUT], 0.004, 0.02, PAVE);
    });
  }
  one('airbase camp paths', [(SERVICES[0].rect[0] + SERVICES[0].rect[2]) / 2 - 1, BARRACKS[BARRACKS.length - 1][1] - 10, SPINE_X + 1, BARRACKS[0][3] + PATH_OUT], (b) => campPaths(b));
  one('airbase water tower', [WATER_TOWER.x - WATER_TOWER.r, WATER_TOWER.z - WATER_TOWER.r, WATER_TOWER.x + WATER_TOWER.r, WATER_TOWER.z + WATER_TOWER.r], (b) => waterTower(b, low));
  one('airbase range', RANGE, (b) => range(b));
  WATCHTOWERS.forEach(([x, z], i) => one(`airbase watchtower ${i}`, [x - 1.6, z - 1.6, x + 1.6, z + 1.6], (b) => watchtower(b, x, z, low)));
  one('airbase wall gate', WALL_GATE, (b) => gatehouse(b, low));
  // The watchtowers' searchlights and the base's people (main thread only: the city's crowd takes them; every other one
  // left out on phones)
  if (!scene) return;
  searchlights(scene, tick);
  if (!low) wallWash(scene, tick);
  addPeople(
    BASE_IDLE.filter((_, i) => !low || i % 2 === 0),
    BASE_MOVERS.filter((p) => !(low && p.trim))
  );
  vehicles(scene, tick);
  loans(scene, tick, low);
}

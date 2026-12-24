/*
 * Northgate Air Base's airfield drawn (docs/military-plan.md Phase 2; the numbers are airbase.ts), a district loaded as
 * you approach (districts.ts `airbase-field`), in strips 30 across, west to east (`STRIP`), each drawing what of the
 * field stands there, in the airport's colours and kit (airportkit.ts):
 *
 * - the runway: asphalt and shoulders, the edge lines, the centre line's dashes, the threshold bars and the touchdown
 *   zone's (no numbers: nothing in the city carries one), the edge lights white, the threshold's green, the ends' red;
 *   the approach lights on their poles out past each end;
 * - the parallel taxiway and its connectors, the north taxiway and its links, the shelters' stubs: yellow centre lines,
 *   blue edge lights (near only);
 * - the main apron (concrete, its joints) out to the hangars' doors, and its road from the parade avenue.
 *
 * The lights are `light()`s: small and bright, under the bloom's threshold but for their cores (visual-rules.md).
 */
import * as THREE from 'three';
import { Batch, lit, neon, siteMat, toon } from './kit';
import { createFleet } from './aircraft';
import { poseAt } from './airfield';
import { BASE_FLIGHTS } from './airbaseflights';
import { nearGate } from './nearby';
import type { Tick } from './world';
import { site } from './tilework';
import { MARK, G, TOP, box, cyl, light, mark } from './airportkit';
import { AIRFIELD_RECT as FIELD, APPROACH, APRON, BUND_H, CONNECTORS, APRON_MASTS, MAST_H, FIRE_H, FIRE_STATION, FUEL_FARM, FUEL_TANKS, HANGARS, HANGAR_H, NORTH_LINKS, NORTH_TAXI, OPEN_HANGAR, RUNWAY, SHELTER, SHELTERS, TAXIWAY, TOWER, TOWER_BASE, TOWER_SHAFT, TOWER_TOP } from './airbase';
import { FIELD_SOLIDS, FIRE_TOWER, FIRE_TOWER_H, PUMP_HOUSE, PUMP_H } from './airbasedress';
import { addSolids } from './solids';
import { FIGHTER_H, TRAINER_H } from './airframe';
import { APRON_VEHICLES, PARKED, WINDSOCK, type ParkedKind } from './airbasedress';
import { AIR_LOANS, onTaken, taken } from './airbaseloans';
import type { Rect } from './tiles';

/** This module's address, for the site worker (districts.ts) */
export const SELF = import.meta.url;

/** A site's strip across the field (x) */
const STRIP = 30;

const ASPHALT = toon('#2a2840');
const SHOULDER = toon('#34314d');
const TAXI_ASPHALT = toon('#302d48');
const CONCRETE = toon('#8a85aa');
const JOINT = toon('#7a7598');
const WHITE = toon('#e6e3f2');
const YELLOW = toon('#ffd23f');
const POLE = toon('#4b4766');

/** A flat box from x0 to x1 (clipped to the strip), z0 to z1, y0 to y1: in pieces no longer than 15 */
function slab(b: Batch, sx0: number, sx1: number, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, m: Parameters<Batch['add']>[1]) {
  const [a0, a1] = [Math.max(x0, sx0), Math.min(x1, sx1)];
  for (let a = a0; a < a1 - 1e-6; a += 15) box(b, a, y0, z0, Math.min(a + 15, a1), y1, z1, m);
}
/** A painted line along x from x0 to x1 (clipped), z0 to z1 */
function line(b: Batch, sx0: number, sx1: number, x0: number, x1: number, z0: number, z1: number, m: Parameters<Batch['add']>[1], y = MARK) {
  const [a0, a1] = [Math.max(x0, sx0), Math.min(x1, sx1)];
  for (let a = a0; a < a1 - 1e-6; a += 15) mark(b, a, z0, Math.min(a + 15, a1), z1, m, y);
}
const inS = (x: number, sx0: number, sx1: number) => x >= sx0 && x < sx1;

function runway(b: Batch, sx0: number, sx1: number, low: boolean) {
  const { x0, x1, z, half } = RUNWAY;
  slab(b, sx0, sx1, x0 - 2, x1 + 2, z - half - 1.6, z + half + 1.6, 0.002, 0.022, SHOULDER);
  slab(b, sx0, sx1, x0, x1, z - half, z + half, G, TOP, ASPHALT);
  for (const s of [-1, 1]) line(b, sx0, sx1, x0 + 0.5, x1 - 0.5, z + s * (half - 0.4) - 0.14, z + s * (half - 0.4) + 0.14, WHITE);
  for (let x = x0 + 30; x < x1 - 30; x += 8) if (inS(x, sx0, sx1)) mark(b, x, z - 0.18, x + 4.4, z + 0.18, WHITE);
  for (const [end, dir] of [
    [x0, 1],
    [x1, -1],
  ] as const) {
    // Threshold bars, and the touchdown zone's pairs: three, two, one
    if (inS(end + dir * 3, sx0, sx1))
      for (const s of [-1, 1])
        for (let k = 0; k < 7; k++) {
          const zz = z + s * (0.7 + k * 0.7);
          mark(b, Math.min(end + dir, end + dir * 8), zz, Math.max(end + dir, end + dir * 8), zz + s * 0.4, WHITE);
        }
    // (the loop's polish: the aiming point's two broad bars past the touchdown zone's pairs)
    for (const s of [-1, 1]) line(b, sx0, sx1, Math.min(end + dir * 88, end + dir * 108), Math.max(end + dir * 88, end + dir * 108), z + s * 1.5 - (s < 0 ? 1.8 : 0), z + s * 1.5 + (s > 0 ? 1.8 : 0), WHITE);
    for (const [d, n] of [
      [24, 3],
      [42, 2],
      [66, 1],
    ] as const) {
      if (!inS(end + dir * d, sx0, sx1)) continue;
      for (const s of [-1, 1])
        for (let k = 0; k < n; k++) {
          const zz = z + s * (1.4 + k * 0.7);
          mark(b, Math.min(end + dir * d, end + dir * (d + 5)), zz, Math.max(end + dir * d, end + dir * (d + 5)), zz + s * 0.36, WHITE);
        }
    }
  }
  // Edge lights: white along it, green at the threshold, red at the end (each end both, for each way it's flown)
  // (the improvement loop's H38: on phones, 0.2 a side every 60, they were under a pixel from the runway's own view and
  // it read unlit by night) On phones each 0.45 a side, so the line shows far off, still every 60 (every 30 would put
  // a light, so a draw, in the strips between: the base's phone draws are capped); the same lit material, a point's
  // worth of it, under the bloom's threshold but for its core
  const gap = low ? 60 : 30;
  const r = low ? 0.225 : 0.1;
  for (let x = x0; x <= x1 + 1e-6; x += gap) {
    if (!inS(x, sx0, sx1)) continue;
    const c = x === x0 || x === x1 ? '#3dff7a' : '#fff6e0';
    for (const s of [-1, 1]) box(b, x - r, 0.18, z + s * (half + 0.8) - r, x + r, low ? 0.4 : 0.3, z + s * (half + 0.8) + r, light(c));
  }
  for (const end of [x0, x1])
    if (inS(end, sx0, sx1)) for (let k = -half + 0.6; k <= half - 0.5; k += 1.6) box(b, end - 0.1, 0.12, z + k - 0.1, end + 0.1, 0.22, z + k + 0.1, light('#ff2b2b'));
  // (the loop's polish: the threshold's row of green lights across each end, just outside it, facing the approach)
  for (const [end, out] of [
    [x0, -0.8],
    [x1, 0.8],
  ] as const)
    if (inS(end, sx0, sx1)) for (let k = -half + 0.2; k <= half - 0.1; k += low ? 2.4 : 1.2) box(b, end + out - 0.1, 0.1, z + k - 0.1, end + out + 0.1, 0.2, z + k + 0.1, light('#3dff7a'));
}

/** The approach lights: a pole every 15 out past each end, its crossbar of lamps */
function approach(b: Batch, sx0: number, sx1: number, low: boolean) {
  const { z } = RUNWAY;
  for (const [a, c] of APPROACH) {
    const [from, dir] = Math.abs(a - RUNWAY.x0) < Math.abs(c - RUNWAY.x0) ? [c, -1] : [a, 1];
    const n = Math.floor(Math.abs(c - a) / 15);
    for (let k = 0; k <= n; k++) {
      const x = from + dir * k * 15;
      if (!inS(x, sx0, sx1)) continue;
      const tall = 1.2 + k * 0.08;
      box(b, x - 0.06, 0, z - 0.06, x + 0.06, tall, z + 0.06, POLE);
      const w = k % 3 === 2 && !low ? 5 : 2.4;
      box(b, x - 0.05, tall - 0.04, z - w / 2, x + 0.05, tall + 0.04, z + w / 2, POLE);
      for (let q = -w / 2 + 0.2; q <= w / 2 - 0.1; q += low ? 0.8 : 0.4) box(b, x - 0.08, tall + 0.05, z + q - 0.07, x + 0.08, tall + 0.16, z + q + 0.07, light('#fff6c8'));
    }
  }
}

/** A taxiway's piece along x (its asphalt, its yellow centre line, near only its blue edge lights) */
function taxiAlong(b: Batch, sx0: number, sx1: number, x0: number, x1: number, z: number, half: number, low: boolean) {
  slab(b, sx0, sx1, x0, x1, z - half, z + half, G, TOP - 0.002, TAXI_ASPHALT);
  line(b, sx0, sx1, x0 + 1, x1 - 1, z - 0.1, z + 0.1, YELLOW);
  if (low) return;
  b.detail(() => {
    for (let x = Math.ceil(x0 / 24) * 24; x <= x1; x += 24) if (inS(x, sx0, sx1)) for (const s of [-1, 1]) box(b, x - 0.08, 0.12, z + s * (half + 0.4) - 0.08, x + 0.08, 0.24, z + s * (half + 0.4) + 0.08, light('#3d8bff'));
  });
}
/** A taxiway's piece across z, x its middle, from z0 to z1 (where its x is in the strip) */
function taxiAcross(b: Batch, sx0: number, sx1: number, x: number, z0: number, z1: number, half: number) {
  if (x + half <= sx0 || x - half > sx1) return;
  if (!inS(x, sx0, sx1)) return;
  box(b, x - half, G, Math.min(z0, z1), x + half, TOP - 0.002, Math.max(z0, z1), TAXI_ASPHALT);
  mark(b, x - 0.1, Math.min(z0, z1) + 0.6, x + 0.1, Math.max(z0, z1) - 0.6, YELLOW);
}

/** A taxiway's edge line along x from x0 to x1 at z, broken where something joins it (gaps: [x0, x1] pairs) */
function edgeLine(b: Batch, sx0: number, sx1: number, x0: number, x1: number, z: number, gaps: [number, number][]) {
  const cuts = [...gaps].sort((p, q) => p[0] - q[0]);
  let a = x0;
  for (const [g0, g1] of [...cuts, [x1, x1] as [number, number]]) {
    if (g0 > a + 1) line(b, sx0, sx1, a, g0, z - 0.08, z + 0.08, YELLOW);
    a = Math.max(a, g1);
  }
}
/** A runway hold across a taxiway at x (its half), at z: two dashed lines on the runway's side, two solid on the
 * taxiway's (`toRunway` the way to the runway in z), and near only its sign beside it: a blank red board on two legs */
function hold(b: Batch, sx0: number, sx1: number, x: number, half: number, z: number, toRunway: number, low: boolean) {
  if (!inS(x, sx0, sx1)) return;
  for (const [k, dashed] of [
    [0.75, true],
    [0.45, true],
    [-0.45, false],
    [-0.75, false],
  ] as const) {
    const zz = z + toRunway * k;
    if (!dashed) mark(b, x - half + 0.3, zz - 0.08, x + half - 0.3, zz + 0.08, YELLOW, MARK + 0.005);
    else for (let a = x - half + 0.3; a < x + half - 0.5; a += 1.2) mark(b, a, zz - 0.08, Math.min(a + 0.7, x + half - 0.3), zz + 0.08, YELLOW, MARK + 0.005);
  }
  if (low) return;
  b.detail(() => {
    const sx = x + half + 1.6;
    for (const d of [-0.5, 0.5]) box(b, sx + d - 0.04, 0, z - 0.04, sx + d + 0.04, 0.45, z + 0.04, POLE);
    box(b, sx - 0.8, 0.45, z - 0.09, sx + 0.8, 1.15, z + 0.09, SIGN_RED);
    // (its face's white band, a hair proud either side)
    for (const f of [-1, 1]) box(b, sx - 0.6, 0.72, z + f * 0.09 - (f < 0 ? 0.006 : 0), sx + 0.6, 0.88, z + f * 0.09 + (f > 0 ? 0.006 : 0), WHITE);
  });
}

function taxiways(b: Batch, sx0: number, sx1: number, low: boolean) {
  const T = TAXIWAY;
  const N = NORTH_TAXI;
  taxiAlong(b, sx0, sx1, T.x0, T.x1, T.z, T.half, low);
  taxiAlong(b, sx0, sx1, N.x0 - N.half, N.x1 + N.half, N.z, N.half, low);
  // (the loop's polish) Their edge lines, broken where a connector, a link, a stub or the apron joins them
  edgeLine(b, sx0, sx1, T.x0 + 0.5, T.x1 - 0.5, T.z - T.half + 0.3, CONNECTORS.map((x): [number, number] => [x - 4.5, x + 4.5]));
  edgeLine(b, sx0, sx1, T.x0 + 0.5, T.x1 - 0.5, T.z + T.half - 0.3, [[APRON[0] - 0.5, APRON[2] + 0.5]]);
  edgeLine(b, sx0, sx1, N.x0 - N.half + 0.5, N.x1 + N.half - 0.5, N.z + N.half - 0.3, NORTH_LINKS.map((x): [number, number] => [x - 4, x + 4]));
  edgeLine(b, sx0, sx1, N.x0 - N.half + 0.5, N.x1 + N.half - 0.5, N.z - N.half + 0.3, SHELTERS.map(([x]): [number, number] => [x - SHELTER.w / 2 + 2.5, x + SHELTER.w / 2 - 2.5]));
  // ...and each way onto the runway held short of it: the connectors' south of it, the links' north
  for (const x of CONNECTORS) hold(b, sx0, sx1, x, 4, RUNWAY.z + RUNWAY.half + 4.5, -1, low);
  for (const x of NORTH_LINKS) hold(b, sx0, sx1, x, 3.5, RUNWAY.z - RUNWAY.half - 4.5, 1, low);
  // The connectors from the taxiway to the runway, the links from the runway to the north taxiway
  for (const x of CONNECTORS) taxiAcross(b, sx0, sx1, x, RUNWAY.z + RUNWAY.half, T.z - T.half, 4);
  for (const x of NORTH_LINKS) taxiAcross(b, sx0, sx1, x, N.z + N.half, RUNWAY.z - RUNWAY.half, 3.5);
  // Each shelter's stub off the north taxiway, up to its doors
  for (const [x, z] of SHELTERS) taxiAcross(b, sx0, sx1, x, z, N.z - N.half, SHELTER.w / 2 - 3);
}

/** The main apron, out to the hangars' doors, its joints (the avenue runs to its east side: airbase3d.ts) */
function apron(b: Batch, sx0: number, sx1: number) {
  const [x0, z0, x1] = APRON;
  // (from the taxiway's edge to the hangars' fronts: one slab, the hangars standing on its south edge)
  const zTop = TAXIWAY.z + TAXIWAY.half;
  const zEnd = Math.max(...HANGARS.map((h) => h[1])) + 1;
  slab(b, sx0, sx1, x0, x1, zTop, zEnd, G, TOP - 0.006, CONCRETE);
  for (let z = z0 + 10; z < zEnd - 1; z += 10) line(b, sx0, sx1, x0, x1, z - 0.06, z + 0.06, JOINT, TOP - 0.006 + 0.004);
  for (let x = Math.ceil(x0 / 15) * 15; x < x1; x += 15) if (inS(x, sx0, sx1)) mark(b, x - 0.06, zTop, x + 0.06, zEnd, JOINT, TOP - 0.006 + 0.004);
  // Its markings (H7), a hair over the joints: a yellow taxi lane along it, from it a yellow lead-in to each hangar's
  // doors, a white stop bar short of them
  const paint = TOP - 0.006 + 0.009;
  const lane = zTop + 8;
  line(b, sx0, sx1, x0 + 4, x1 - 4, lane - 0.1, lane + 0.1, YELLOW, paint);
  for (const [hx0, hz0, hx1] of HANGARS) {
    const x = (hx0 + hx1) / 2;
    if (!inS(x, sx0, sx1)) continue;
    mark(b, x - 0.1, lane + 0.1, x + 0.1, hz0 - 3, YELLOW, paint);
    mark(b, x - 2.5, hz0 - 3, x + 2.5, hz0 - 2.6, WHITE, paint);
  }
  // (the loop's polish) Each parked aircraft's stand: its yellow lead-in off the taxi lane to a white stop bar, the
  // helicopters' a yellow ring; and the yellow hatched box kept clear before the fire station's doors
  for (const { kind, at: [x, z] } of PARKED) {
    if (z > zEnd || !inS(x, sx0, sx1)) continue;
    // (the fighters on the shelters' stubs have none: their stub is their stand)
    if (kind === 'fighter') continue;
    if (kind === 'utility') {
      b.add(new THREE.RingGeometry(4.9, 5.2, 32).rotateX(-Math.PI / 2).translate(x, paint, z), YELLOW);
      continue;
    }
    // (J18: wide enough to read from the air)
    mark(b, x - 0.15, lane + 0.1, x + 0.15, z + 2, YELLOW, paint);
    mark(b, x - 1.8, z + 2, x + 1.8, z + 2.45, WHITE, paint);
  }
  const [fx0, fz0, fx1] = FIRE_STATION;
  const kz = fz0 - 7;
  for (const [a, c] of [
    [[fx0, kz], [fx1, kz + 0.15]],
    [[fx0, fz0 - 0.65], [fx1, fz0 - 0.5]],
    [[fx0, kz], [fx0 + 0.15, fz0 - 0.5]],
    [[fx1 - 0.15, kz], [fx1, fz0 - 0.5]],
  ] as [[number, number], [number, number]][])
    if (inS(a[0], sx0, sx1) || inS(c[0] - 0.01, sx0, sx1)) line(b, sx0, sx1, a[0], c[0], a[1], c[1], YELLOW, paint);
  // (the hatching: short slanted bars, each a thin plane turned in the ground)
  for (let x = fx0 + 1.2; x < fx1 - 1.1; x += 1.6)
    if (inS(x, sx0, sx1)) b.add(new THREE.PlaneGeometry(0.18, 5.6).rotateX(-Math.PI / 2).rotateY(0.35).translate(x, paint, kz + 3.2), YELLOW);
}

/* ---------- The buildings (Phase 2) ---------- */

const CLAD = toon('#5d6b86');
const CLAD_DARK = toon('#46516a');
const HANGAR_ROOF = toon('#7b7f95');
const DOORS = toon('#8f97ad');
const DARK = toon('#191a28');
const CONCRETE_WALL = toon('#a8a3bd');
const SHELTER_SKIN = toon('#7d7f74');
const SHELTER_DOOR = toon('#5c5f57');
const GLASS = toon('#2f4a6e');
const FIRE_RED = toon('#c2352e');
const TANK = toon('#d9d6e4');
/** A flat roof's membrane, a shade lighter than the walls' trim (J18) */
const ROOF_SKIN = toon('#6b7088');
/** (the loop's polish) Glass lit from inside at night: the tower's cab warm, the rest a dimmer warm */
/** The lit glass's colour, a warm white: by day scaled near to black (dark glass), at night to a warm glow (one colour a vertex) */
const GLASS_LIT = '#ffe2b0';
// (steady neon, dark by day, sharing a site's one neon draw with its lamps: airbase3d.ts `WINDOWS`)
export const CAB = neon(GLASS_LIT, 0.06, 1.3);
export const HALL_GLASS = neon(GLASS_LIT, 0.06, 1.05);
/** The open hangar's floor and back wall, lit inside at night */
const HALL_FLOOR = siteMat('airbase-hall-floor', lit(toon('#a8a3bd', { emissive: '#fff0d6' }), 0, 0.28));
const SIGN_RED = toon('#c2352e');
const HAZARD = toon('#ffd23f');
const RAIL = toon('#4b4766');
const PIPE = toon('#8a8aa0');

/** A hangar: clad walls, a low arched roof in three slabs, its doors on the apron side (north): shut, or slid open on a
 * dark hall */
function hangar(b: Batch, r: Rect, open: boolean, low: boolean) {
  const [x0, z0, x1, z1] = r;
  const wall = HANGAR_H - 2.2;
  // (shut: one block; open: a shell you see into, its back and sides, dark inside, a ceiling and a floor)
  if (!open) box(b, x0, 0, z0 + 0.4, x1, wall, z1, CLAD);
  else {
    box(b, x0, 0, z1 - 0.4, x1, wall, z1, CLAD);
    for (const x of [x0, x1 - 0.4]) box(b, x, 0, z0 + 0.4, x + 0.4, wall, z1 - 0.4, CLAD);
    box(b, x0 + 0.4, 0.006, z1 - 0.45, x1 - 0.4, wall - 0.05, z1 - 0.4, DARK);
    for (const x of [x0 + 0.4, x1 - 0.45]) box(b, x, 0.006, z0 + 0.45, x + 0.05, wall - 0.05, z1 - 0.45, DARK);
    box(b, x0 + 0.4, wall - 0.3, z0 + 0.4, x1 - 0.4, wall, z1 - 0.4, DARK);
    box(b, x0 + 0.4, 0, z0 + 0.4, x1 - 0.4, 0.03, z1 - 0.4, HALL_FLOOR);
  }
  // (the roof: a flat crown between two sloping halves, the gable ends filled)
  const w = z1 - z0;
  // (each half falling to its eave: the north one to the north, -x about x lowers +z)
  const slope = new THREE.BoxGeometry(x1 - x0 + 0.2, 0.3, w * 0.36);
  b.add(slope.clone().rotateX(-0.32).translate((x0 + x1) / 2, wall + 0.95, z0 + w * 0.17), HANGAR_ROOF);
  b.add(slope.rotateX(0.32).translate((x0 + x1) / 2, wall + 0.95, z1 - w * 0.17), HANGAR_ROOF);
  box(b, x0 - 0.3, HANGAR_H - 0.35, z0 + w * 0.33, x1 + 0.3, HANGAR_H, z1 - w * 0.33, HANGAR_ROOF);
  // (the gable ends: the roof's own line, from each eave up to the crown and down again; drawn in z, y and set
  // across x: a shape's x is -z once turned a quarter about y)
  const gable = new THREE.Shape([
    new THREE.Vector2(-z0, wall),
    new THREE.Vector2(-(z0 + w * 0.33), HANGAR_H - 0.35),
    new THREE.Vector2(-(z1 - w * 0.33), HANGAR_H - 0.35),
    new THREE.Vector2(-z1, wall),
  ]);
  const end = new THREE.ExtrudeGeometry(gable, { depth: 0.4, bevelEnabled: false }).rotateY(Math.PI / 2);
  for (const x of [x0, x1 - 0.4]) b.add(end.clone().translate(x, 0, 0), CLAD_DARK);
  // The doors' face: panels shut, or the hall open between the stacked panels at each side
  const dw = (x1 - x0 - 2) / 6;
  if (open) {
    // (the door panels slid aside, stacked at each end of the opening)
    for (const x of [x0 + 0.4, x1 - 0.4 - dw]) box(b, x, 0, z0 + 0.1, x + dw, wall - 0.5, z0 + 0.4, DOORS);
  } else for (let k = 0; k < 6; k++) box(b, x0 + 1 + k * dw + 0.05, 0, z0 + 0.1, x0 + 1 + (k + 1) * dw - 0.05, wall - 0.5, z0 + 0.4, DOORS);
  box(b, x0 + 0.8, wall - 0.5, z0 + 0.05, x1 - 0.8, wall, z0 + 0.4, CLAD_DARK);
  if (!low) b.detail(() => {
    // (a band of high windows along each side, the door tracks, a light over each door)
    box(b, x0 + 2, wall - 2.2, z1 + 0.02, x1 - 2, wall - 1.4, z1 + 0.06, HALL_GLASS);
    // (the loop's polish: the same band down each side, a door in each side wall near its front with a lamp over it,
    // and a yellow and dark band along the doors' foot)
    for (const [x, f] of [
      [x0, -1],
      [x1, 1],
    ] as const) {
      box(b, x + f * 0.02 - (f < 0 ? 0.04 : 0), wall - 2.2, z0 + 3, x + f * 0.02 + (f > 0 ? 0.04 : 0), wall - 1.4, z1 - 2, HALL_GLASS);
      box(b, x + f * 0.02 - (f < 0 ? 0.04 : 0), 0, z0 + 3, x + f * 0.02 + (f > 0 ? 0.04 : 0), 2.3, z0 + 4.2, DARK);
      box(b, x + f * 0.1 - 0.12, 2.5, z0 + 3.45, x + f * 0.1 + 0.12, 2.7, z0 + 3.75, light('#fff1d0'));
    }
    if (!open) for (let k = 0; k < 6; k++) box(b, x0 + 1 + k * dw + 0.05, 0.02, z0 + 0.05, x0 + 1 + (k + 1) * dw - 0.05, 0.42, z0 + 0.1, k % 2 ? DARK : HAZARD);
    box(b, x0 + 0.5, 0, z0 - 0.4, x1 - 0.5, 0.06, z0 + 0.1, DOORS);
    for (let k = 0; k < 3; k++) box(b, x0 + 4 + k * ((x1 - x0 - 8) / 2) - 0.25, wall + 0.05, z0 - 0.2, x0 + 4 + k * ((x1 - x0 - 8) / 2) + 0.25, wall + 0.25, z0 + 0.05, light('#fff1d0'));
  });
}

/** The control tower: its base building, the shaft, the glass cab, the roof, its mast and beacon (top `TOWER_TOP`) */
function tower(b: Batch, low: boolean) {
  const [bx0, bz0, bx1, bz1] = TOWER_BASE;
  box(b, bx0, 0, bz0, bx1, 3.4, bz1, CONCRETE_WALL);
  box(b, bx0 - 0.2, 3.4, bz0 - 0.2, bx1 + 0.2, 3.6, bz1 + 0.2, CLAD_DARK);
  const [sx0, sz0, sx1, sz1] = TOWER_SHAFT;
  box(b, sx0, 3.6, sz0, sx1, 8.4, sz1, CONCRETE_WALL);
  const [x, z] = TOWER;
  // (the cab: wider than the shaft, glass all round, its roof overhanging)
  box(b, x - 2.6, 8.4, z - 2.6, x + 2.6, 8.7, z + 2.6, CLAD_DARK);
  box(b, x - 2.5, 8.7, z - 2.5, x + 2.5, 10.4, z + 2.5, CAB);
  box(b, x - 2.9, 10.4, z - 2.9, x + 2.9, 10.75, z + 2.9, CLAD_DARK);
  cyl(b, 0.06, TOWER_TOP - 10.75 - 0.15, x + 1.6, 10.75, z + 1.6, CLAD_DARK, 6);
  box(b, x + 1.5, TOWER_TOP - 0.15, z + 1.5, x + 1.7, TOWER_TOP, z + 1.7, light('#ff2b2b'));
  // (J18) The base building's window bands, front and back, and its sides', at every distance; plant on its roof
  for (const [a, c] of [
    [bx0 + 0.6, x - 1.4],
    [x + 1.4, bx1 - 0.6],
  ])
    box(b, a, 1.6, bz0 - 0.05, c, 2.5, bz0, HALL_GLASS);
  box(b, bx0 + 0.6, 1.6, bz1, bx1 - 0.6, 2.5, bz1 + 0.05, HALL_GLASS);
  for (const xx of [bx0 - 0.05, bx1]) box(b, xx, 1.6, bz0 + 0.8, xx + 0.05, 2.5, bz1 - 0.8, HALL_GLASS);
  box(b, bx1 - 3.2, 3.6, bz1 - 2.4, bx1 - 1.2, 4.5, bz1 - 0.9, CLAD_DARK);
  if (!low) b.detail(() => {
    // (the cab's mullions, a door to the apron)
    for (const k of [-1.25, 0, 1.25]) for (const s of [-1, 1]) {
      box(b, x + k - 0.05, 8.7, z + s * 2.52 - 0.03, x + k + 0.05, 10.4, z + s * 2.52 + 0.03, CLAD_DARK);
      box(b, x + s * 2.52 - 0.03, 8.7, z + k - 0.05, x + s * 2.52 + 0.03, 10.4, z + k + 0.05, CLAD_DARK);
    }
    box(b, x - 0.8, 0, bz0 - 0.05, x + 0.8, 2.3, bz0, DARK);
    // (the loop's polish: the cab's walkway's rail on the ledge below it; a window band round the base building, lit
    // at night, broken by the door; a canopy over the door; aerials on the base's roof)
    box(b, x - 3.2, 8.45, z - 3.2, x + 3.2, 8.6, z + 3.2, CLAD_DARK);
    for (const s of [-1, 1]) {
      box(b, x - 3.15, 9.5, z + s * 3.15 - 0.03, x + 3.15, 9.56, z + s * 3.15 + 0.03, RAIL);
      box(b, x + s * 3.15 - 0.03, 9.5, z - 3.15, x + s * 3.15 + 0.03, 9.56, z + 3.15, RAIL);
      for (const k of [-3.1, -1, 1, 3.1]) {
        box(b, x + k - 0.03, 8.6, z + s * 3.15 - 0.03, x + k + 0.03, 9.5, z + s * 3.15 + 0.03, RAIL);
        box(b, x + s * 3.15 - 0.03, 8.6, z + k - 0.03, x + s * 3.15 + 0.03, 9.5, z + k + 0.03, RAIL);
      }
    }
    box(b, x - 1.3, 2.55, bz0 - 1.1, x + 1.3, 2.7, bz0, CLAD_DARK);
    for (const dx of [-4, 4.3]) cyl(b, 0.04, 2.2, x + dx, 3.6, (bz0 + bz1) / 2, RAIL, 5);
  });
}

/** The fire station: three red doors on the apron, its name-less lamp over them */
function fireStation(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = FIRE_STATION;
  box(b, x0, 0, z0, x1, FIRE_H, z1, CONCRETE_WALL);
  box(b, x0 - 0.2, FIRE_H, z0 - 0.2, x1 + 0.2, FIRE_H + 0.25, z1 + 0.2, CLAD_DARK);
  const dw = (x1 - x0 - 3) / 3;
  for (let k = 0; k < 3; k++) box(b, x0 + 1 + k * (dw + 0.5), 0, z0 - 0.05, x0 + 1 + k * (dw + 0.5) + dw, 4, z0, FIRE_RED);
  // (the loop's polish) The hose tower over its back corner, a lamp over each door, near only a window band on its sides
  const [tx0, tz0, tx1, tz1] = FIRE_TOWER;
  box(b, tx0, FIRE_H, tz0, tx1, FIRE_TOWER_H - 0.3, tz1, CONCRETE_WALL);
  box(b, tx0 - 0.2, FIRE_TOWER_H - 0.3, tz0 - 0.2, tx1 + 0.2, FIRE_TOWER_H, tz1 + 0.2, CLAD_DARK);
  for (let k = 0; k < 3; k++) {
    const mx = x0 + 1 + k * (dw + 0.5) + dw / 2;
    box(b, mx - 0.35, 4.35, z0 - 0.3, mx + 0.35, 4.55, z0, light('#fff1d0'));
  }
  // (the improvement loop's J18: from the air a bare box) A window band round its sides and back at every distance;
  // its roof a membrane a shade lighter, a rooflight strip, two plant units
  for (const x of [x0 - 0.05, x1]) box(b, x, 2.8, z0 + 2, x + 0.05, 3.7, z1 - 2, HALL_GLASS);
  box(b, x0 + 1.5, 2.8, z1, x1 - 1.5, 3.7, z1 + 0.05, HALL_GLASS);
  box(b, x0 + 0.1, FIRE_H + 0.25, z0 + 0.1, x1 - 0.1, FIRE_H + 0.27, z1 - 0.1, ROOF_SKIN);
  box(b, x0 + 2, FIRE_H + 0.25, (z0 + z1) / 2 - 0.6, tx0 - 1.5, FIRE_H + 0.5, (z0 + z1) / 2 + 0.6, GLASS);
  for (const dx of [3.5, 8]) box(b, x0 + dx, FIRE_H + 0.25, z1 - 4, x0 + dx + 1.8, FIRE_H + 1.25, z1 - 2.6, CLAD_DARK);
  if (!low) b.detail(() => {
    box(b, tx0 + 1.4, FIRE_H + 1.2, tz0 - 0.05, tx1 - 1.4, FIRE_TOWER_H - 1.2, tz0, DARK);
  });
}

/** The fuel farm: its tanks inside a low bund wall, the pipes between */
function fuelFarm(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = FUEL_FARM;
  for (const [a, c] of [
    [[x0, z0], [x1, z0 + 0.4]],
    [[x0, z1 - 0.4], [x1, z1]],
    [[x0, z0], [x0 + 0.4, z1]],
    [[x1 - 0.4, z0], [x1, z1]],
  ] as [[number, number], [number, number]][])
    box(b, a[0], 0, a[1], c[0], BUND_H, c[1], CONCRETE_WALL);
  for (const [x, z, r, h] of FUEL_TANKS) {
    // (cyl's y is its foot: the shell, then its low cone of a roof)
    cyl(b, r, h, x, 0, z, TANK, low ? 12 : 20);
    cyl(b, r * 0.6, 0.4, x, h, z, PIPE, low ? 12 : 20, r * 0.98);
  }
  // (the loop's polish) The pump house between the big tanks and the small one, its door north, a lamp over it
  const [px0, pz0, px1, pz1] = PUMP_HOUSE;
  box(b, px0, 0, pz0, px1, PUMP_H, pz1, CONCRETE_WALL);
  box(b, px0 - 0.15, PUMP_H, pz0 - 0.15, px1 + 0.15, PUMP_H + 0.18, pz1 + 0.15, CLAD_DARK);
  box(b, (px0 + px1) / 2 - 0.2, PUMP_H - 0.5, pz1, (px0 + px1) / 2 + 0.2, PUMP_H - 0.35, pz1 + 0.2, light('#fff1d0'));
  if (!low)
    b.detail(() => {
      box(b, FUEL_TANKS[0][0], 0.6, FUEL_TANKS[0][1] - 0.15, FUEL_TANKS[4][0], 0.9, FUEL_TANKS[0][1] + 0.15, PIPE);
      box(b, (px0 + px1) / 2 - 0.6, 0, pz1, (px0 + px1) / 2 + 0.6, 2, pz1 + 0.04, DARK);
      // (a ladder up each tank's east side to a rail round its roof's edge; a yellow and dark band along the bund's top)
      for (const [tx, tz, r, h] of FUEL_TANKS) {
        for (const d of [-0.25, 0.25]) box(b, tx + r, 0, tz + d - 0.03, tx + r + 0.08, h + 0.9, tz + d + 0.03, RAIL);
        for (let y = 0.4; y < h + 0.8; y += 0.4) box(b, tx + r, y, tz - 0.25, tx + r + 0.06, y + 0.04, tz + 0.25, RAIL);
        b.add(new THREE.TorusGeometry(r - 0.1, 0.03, 4, 24).rotateX(Math.PI / 2).translate(tx, h + 0.85, tz), RAIL);
      }
      for (let x = x0 + 0.4; x < x1 - 0.4; x += 1.2) box(b, x, BUND_H, z1 - 0.4, Math.min(x + 0.6, x1 - 0.4), BUND_H + 0.04, z1, HAZARD);
    });
}

/** A hardened shelter: a low concrete arch, its back wall, its doors (south, onto its stub) */
function shelter(b: Batch, x: number, z: number, low: boolean) {
  const { w, d, h } = SHELTER;
  // (a half cylinder along z, flattened to its height)
  // (its half round +z, tipped back about x so that half stands up and its length runs along z)
  const arch = new THREE.CylinderGeometry(w / 2, w / 2, d, low ? 10 : 16, 1, true, -Math.PI / 2, Math.PI);
  arch.rotateX(-Math.PI / 2);
  arch.scale(1, h / (w / 2), 1);
  b.add(arch.translate(x, 0, z - d / 2), SHELTER_SKIN);
  // The back wall and the door's face: flat half-discs
  const face = new THREE.CircleGeometry(w / 2, low ? 10 : 16, 0, Math.PI).scale(1, h / (w / 2), 1);
  b.add(face.clone().rotateY(Math.PI).translate(x, 0, z - d + 0.05), SHELTER_SKIN);
  b.add(face.translate(x, 0, z - 0.05), SHELTER_DOOR);
  // (H7) The door's frame: a thicker concrete rim round the arch's mouth, standing proud of the skin
  const rim = (len: number, grow: number) => {
    const g = new THREE.CylinderGeometry(w / 2 + grow, w / 2 + grow, len, low ? 10 : 16, 1, true, -Math.PI / 2, Math.PI);
    return g.rotateX(-Math.PI / 2).scale(1, (h + grow) / (w / 2 + grow), 1);
  };
  b.add(rim(0.9, 0.18).translate(x, 0, z - 0.45), SHELTER_DOOR);
  // (the loop's polish) A lamp over the doors, at the rim's crown, lighting the stub at night
  box(b, x - 0.35, h - 0.2, z + 0.02, x + 0.35, h + 0.02, z + 0.3, light('#fff1d0'));
  // (on phones too: a bare vault without them, the loop's H53; there at every distance, in the shelters' own draw)
  const near = low ? (draw: () => void) => draw() : (draw: () => void) => b.detail(draw);
  near(() => {
    for (const k of [-1, 1]) box(b, x + k * w * 0.02 - 0.06, 0, z - 0.03, x + k * w * 0.02 + 0.06, h * 0.92, z + 0.02, SHELTER_SKIN);
    // Its arch's ribs: the joints between its cast sections, every few metres down its length
    for (let t = 4; t < d - 1; t += 4) b.add(rim(0.2, 0.08).translate(x, 0, z - t), SHELTER_DOOR);
    // Its back wall: the engines' exhaust louvre in a concrete frame, a way out beside it (H53)
    const zb = z - d + 0.05;
    box(b, x - 2.7, 1, zb - 0.1, x + 2.7, 3.4, zb + 0.02, SHELTER_DOOR);
    box(b, x - 2.5, 1.2, zb - 0.13, x + 2.5, 3.2, zb, DARK);
    for (let y = 1.45; y < 3.1; y += 0.4) box(b, x - 2.5, y, zb - 0.17, x + 2.5, y + 0.12, zb - 0.1, SHELTER_DOOR);
    box(b, x + 3.6, 0, zb - 0.08, x + 4.8, 2.2, zb + 0.02, SHELTER_DOOR);
    box(b, x + 3.75, 0, zb - 0.1, x + 4.65, 2.05, zb, DARK);
  });
}

/* ---------- What's parked (Phase 2) ---------- */

const ORANGE = toon('#ff8a3d');
const TYRE = toon('#1d1c26');
/** An apron vehicle: a tug (low, a cab at one end) or a fuel bowser (a cab and its tank), its nose along +x turned by yaw */
function vehicle(b: Batch, kind: 'tug' | 'bowser', x: number, z: number, yaw: number) {
  const g = new Batch();
  const [len, w] = kind === 'tug' ? [4.2, 2.2] : [7.5, 2.4];
  box(g, -len / 2, 0.45, -w / 2, len / 2, 1.2, w / 2, YELLOW);
  if (kind === 'tug') box(g, len / 2 - 1.4, 1.2, -w / 2 + 0.2, len / 2 - 0.1, 2.3, w / 2 - 0.2, GLASS);
  else {
    box(g, len / 2 - 2, 1.2, -w / 2 + 0.1, len / 2 - 0.1, 2.6, w / 2 - 0.1, YELLOW);
    box(g, len / 2 - 1.9, 1.9, -w / 2 + 0.05, len / 2 - 0.05, 2.5, w / 2 - 0.05, GLASS);
    cyl(g, 1.05, len - 2.6, 0, 0, 0, TANK, 14);
  }
  for (const [wx, wz] of [
    [-len / 2 + 0.9, -w / 2],
    [len / 2 - 0.9, -w / 2],
    [-len / 2 + 0.9, w / 2],
    [len / 2 - 0.9, w / 2],
  ])
    cyl(g, 0.45, 0.3, wx, 0, wz, TYRE, 10);
  // (the tank lies along x: turned from upright once its own cylinder's in, the rest as drawn)
  const grp = new THREE.Group();
  g.build(grp);
  grp.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const geo = m.geometry.clone();
    geo.rotateY(yaw).translate(x, 0, z);
    b.add(geo, m.material as THREE.Material);
  });
}
/* ---------- The ground kit (docs/airbase-aircraft-plan.md Phase 3) ---------- */

/** Where each parked model's main wheels stand (its own frame: x to the nose, z across) and their radius: the chocks go
 * fore and aft of each (milcraft.ts `wheel()`, airframe.ts `LEGS`) */
const MAINS: Record<ParkedKind, { at: [number, number][]; r: number }> = {
  transport: { at: [-1.4, 0.6].flatMap((x) => [[x, 1.55], [x, -1.55]] as [number, number][]), r: 0.42 },
  trainer: { at: [[0.1, 1.05], [0.1, -1.05]], r: 0.19 },
  utility: { at: [[0.9, 1.38], [0.9, -1.38]], r: 0.3 },
  fighter: { at: [[-1.2, 1.0], [-1.2, -1.0]], r: 0.2 },
};
const COVER = toon('#c2352e');
/** A piece of the kit laid in a parked aircraft's frame, then turned and set where it stands */
function placed(b: Batch, x: number, z: number, yaw: number, draw: (g: Batch) => void) {
  const g = new Batch();
  draw(g);
  const grp = new THREE.Group();
  g.build(grp);
  grp.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) b.add(m.geometry.clone().rotateY(yaw).translate(x, 0, z), m.material as THREE.Material);
  });
}
/** A wedge chock (yellow) across a wheel's tread, fore or aft of it */
function chock(g: Batch, x: number, z: number, r: number, side: 1 | -1) {
  const h = Math.min(0.2, r * 0.5);
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(h * 1.4, 0), new THREE.Vector2(0, h)];
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15);
  if (side < 0) geo.scale(-1, 1, 1);
  // (just clear of the tyre where it meets the ground: a wedge's tip under its curve)
  g.add(geo.translate(x + side * (r * 0.62 + 0.03), 0.003, z), YELLOW);
}
/** A ground power cart: a yellow box on four small wheels, its handle, the cable snaking off to the aircraft */
function powerCart(g: Batch, x: number, z: number, toX: number, toZ: number) {
  box(g, x - 0.55, 0.22, z - 0.35, x + 0.55, 0.92, z + 0.35, YELLOW);
  box(g, x - 0.5, 0.92, z - 0.3, x + 0.5, 0.96, z + 0.3, DARK);
  for (const [dx, dz] of [[-0.4, -0.36], [0.4, -0.36], [-0.4, 0.36], [0.4, 0.36]]) g.add(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10).rotateX(Math.PI / 2).translate(x + dx, 0.14, z + dz), TYRE);
  g.add(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6).rotateZ(1.1).translate(x - 0.82, 0.52, z), DARK);
  const a = new THREE.Vector3(x + 0.55, 0.4, z);
  const c = new THREE.Vector3(toX, 0.05, toZ);
  const mid = a.clone().lerp(c, 0.5).setY(0.03);
  g.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, c), 10, 0.025, 5), DARK);
}
/** Boarding steps (yellow) up a cockpit's side: two rails, their treads */
function steps(g: Batch, x: number, z: number, top: number) {
  // (from the cockpit's sill at z out and down to the ground, a third of its height out)
  const out = Math.sign(z) * top * 0.35;
  const at = (y: number) => z + out * (1 - y / top);
  for (const dx of [-0.22, 0.22]) g.add(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(x + dx, 0, at(0)), new THREE.Vector3(x + dx, top, at(top))), 1, 0.028, 5), YELLOW);
  for (let y = 0.3; y < top - 0.1; y += 0.3) box(g, x - 0.22, y - 0.02, at(y) - 0.06, x + 0.22, y + 0.02, at(y) + 0.06, DARK);
}
/** Each parked aircraft's kit: chocks at its mains; by the trainers their steps, the fighters red covers on their
 * intakes and a power cart each, the transports a power cart */
function groundKit(b: Batch) {
  for (const { kind, at: [x, z, yaw] } of PARKED) {
    const m = MAINS[kind];
    placed(b, x, z, yaw, (g) => {
      for (const [wx, wz] of m.at) for (const side of [1, -1] as const) chock(g, wx, wz, m.r, side);
      if (kind === 'trainer') steps(g, 1.6, -0.56, TRAINER_H + 0.35);
      if (kind === 'fighter') {
        for (const s of [1, -1]) box(g, 2.04, FIGHTER_H - 0.43, s * 0.78 - 0.19, 2.08, FIGHTER_H + 0.13, s * 0.78 + 0.19, COVER);
        powerCart(g, 3.4, -2.2, 1.6, -0.6);
      }
      if (kind === 'transport') powerCart(g, 4.0, -3.6, 3.0, -1.2);
    });
  }
}

/** The windsock: a striped pole and its cone, blown out a little */
function windsock(b: Batch) {
  const [x, z] = WINDSOCK;
  cyl(b, 0.07, 4.2, x, 0, z, WHITE, 8);
  const cone = new THREE.CylinderGeometry(0.42, 0.18, 2.4, 10, 1, true).rotateZ(Math.PI / 2 - 0.25);
  b.add(cone.translate(x + 1.2, 3.85, z), ORANGE);
}

export function register({ low, scene, tick }: { low: boolean; scene?: THREE.Scene | null; tick?: (f: Tick) => void }) {
  // (the hose tower's and the pump house's solids, the chunk's, joining the grids as it comes in)
  if (scene) addSolids(FIELD_SOLIDS);
  for (let sx0 = FIELD[0]; sx0 < FIELD[2]; sx0 += STRIP) {
    const sx1 = sx0 + STRIP;
    site(`airbase field ${sx0}`, [sx0, FIELD[1], sx1, FIELD[3]], (into) => {
      const b = new Batch();
      runway(b, sx0, sx1, low);
      approach(b, sx0, sx1, low);
      taxiways(b, sx0, sx1, low);
      apron(b, sx0, sx1);
      b.build(into, { cast: false, receive: true });
    });
  }
  // The buildings, a site each (the shelters in their threes)
  HANGARS.forEach((r, i) =>
    site(`airbase hangar ${i}`, [r[0] - 1, r[1] - 1, r[2] + 1, r[3] + 1], (into) => {
      const b = new Batch();
      hangar(b, r, i === OPEN_HANGAR, low);
      b.build(into, { cast: true, receive: true });
    })
  );
  site('airbase tower', [TOWER_BASE[0] - 1, TOWER_BASE[1] - 1, TOWER_BASE[2] + 1, TOWER_BASE[3] + 1], (into) => {
    const b = new Batch();
    tower(b, low);
    b.build(into, { cast: true, receive: true });
  });
  site('airbase fire station', [FIRE_STATION[0] - 1, FIRE_STATION[1] - 1, FIRE_STATION[2] + 1, FIRE_STATION[3] + 1], (into) => {
    const b = new Batch();
    fireStation(b, low);
    b.build(into, { cast: true, receive: true });
  });
  site('airbase fuel farm', [FUEL_FARM[0] - 1, FUEL_FARM[1] - 1, FUEL_FARM[2] + 1, FUEL_FARM[3] + 1], (into) => {
    const b = new Batch();
    fuelFarm(b, low);
    b.build(into, { cast: true, receive: true });
  });
  site('airbase masts', [Math.min(...APRON_MASTS.map((p) => p[0])) - 3, Math.min(...APRON_MASTS.map((p) => p[1])) - 2, Math.max(...APRON_MASTS.map((p) => p[0])) + 3, Math.max(...APRON_MASTS.map((p) => p[1])) + 2], (into) => {
    const b = new Batch();
    // (a pole, a crossbar at its top, three lamps on it facing the apron, north)
    for (const [x, z] of APRON_MASTS) {
      cyl(b, 0.16, MAST_H - 0.6, x, 0, z, POLE, 8, 0.24);
      box(b, x - 2.2, MAST_H - 0.6, z - 0.15, x + 2.2, MAST_H - 0.35, z + 0.15, POLE);
      for (const dx of [-1.5, 0, 1.5]) box(b, x + dx - 0.45, MAST_H - 0.35, z - 0.35, x + dx + 0.45, MAST_H, z - 0.05, light('#fff1d0'));
    }
    b.build(into, { cast: true, receive: false });
  });
  site('airbase apron kit', [-480, -540, -200, -470], (into) => {
    const b = new Batch();
    for (const v of APRON_VEHICLES) vehicle(b, v.kind, ...v.at);
    windsock(b);
    b.build(into, { cast: true, receive: true });
  });
  // (near only: small things by the parked aircraft, not drawn on phones)
  if (!low)
    site('airbase ground kit', [Math.min(...PARKED.map((p) => p.at[0])) - 6, Math.min(...PARKED.map((p) => p.at[1])) - 6, Math.max(...PARKED.map((p) => p.at[0])) + 6, Math.max(...PARKED.map((p) => p.at[1])) + 6], (into) => {
      const b = new Batch();
      groundKit(b);
      b.build(into, { cast: false, receive: false });
    });
  for (let i = 0; i < SHELTERS.length; i += 3) {
    const three = SHELTERS.slice(i, i + 3);
    const xs = three.map((p) => p[0]);
    site(`airbase shelters ${i}`, [Math.min(...xs) - SHELTER.w / 2 - 1, Math.min(...three.map((p) => p[1])) - SHELTER.d - 1, Math.max(...xs) + SHELTER.w / 2 + 1, Math.max(...three.map((p) => p[1])) + 1], (into) => {
      const b = new Batch();
      for (const [x, z] of three) shelter(b, x, z, low);
      b.build(into, { cast: true, receive: true });
    });
  }
  // The parked aircraft, and the flying ones after them in the same fleets (Phase 4: no more draw calls): a fleet of
  // each of the base's own models (main thread only). On phones only the trainer flies
  if (!scene) return;
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moving: { fleet: ReturnType<typeof createFleet>; i: number; f: (typeof BASE_FLIGHTS)[number] }[] = [];
  const fleets: ReturnType<typeof createFleet>[] = [];
  // (the base's own models, milcraft.ts: built in the base's grey, no titles; the trainer's circuits fly as a trainer)
  const FLIES_AS: Record<string, ParkedKind> = { prop: 'trainer', heli: 'utility' };
  for (const kind of ['transport', 'trainer', 'utility', 'fighter'] as const) {
    const mine = PARKED.filter((p) => p.kind === kind);
    const flying = BASE_FLIGHTS.filter((f) => FLIES_AS[f.kind] === kind && !(low && f.kind === 'heli'));
    const f = createFleet(kind, [...mine.map((p) => p.livery), ...flying.map(() => '#7b8494')]);
    mine.forEach(({ at: [x, z, yaw] }, i) => f.set(i, { x, y: 0, z, yaw, pitch: 0, roll: 0, v: 0, ground: true, gear: true, power: 0 }));
    // (a fighter or a helicopter taken for a joyride leaves its stand empty till it's back: airbaseloans.ts)
    const own = mine.map((p) => AIR_LOANS.find((a) => a.index === PARKED.indexOf(p)));
    if (own.some(Boolean))
      onTaken(() => {
        own.forEach((a, i) => {
          if (!a) return;
          const [x, z, yaw] = PARKED[a.index].at;
          f.set(i, { x, y: 0, z, yaw, pitch: 0, roll: 0, v: 0, ground: true, gear: true, power: 0, hidden: taken.has(a.id) });
        });
        f.update(Date.now() / 1000, 0);
      });
    flying.forEach((fl, k) => {
      moving.push({ fleet: f, i: mine.length + k, f: fl });
      f.set(mine.length + k, fl.parked);
    });
    f.update(0, 0);
    f.group.name = `airbase-${kind}`;
    scene.add(f.group);
    fleets.push(f);
  }
  // The flights on the clock (the same for everyone), while the camera's near; still at their stands under reduced motion
  if (reduced || !moving.length) return;
  const near = nearGate(500);
  tick?.(({ dt }) => {
    if (!near(...FIELD)) return;
    const t = Date.now() / 1000;
    for (const m of moving) m.fleet.set(m.i, poseAt(m.f, t));
    for (const f of fleets) f.update(t, dt);
  });
}

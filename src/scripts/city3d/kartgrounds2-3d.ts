/*
 * Riverside Raceway's grounds and track drawn (docs/kart-harbour-plan.md, Phase 3): a district
 * loaded as you approach (districts.ts `LAZY_DISTRICTS` id `karts2`; the site worker loads it
 * too). The numbers are kartcircuit2.ts (the circuit, the pit lane), kartpark2.ts (the site's ground: the hill, the
 * cuttings, the west bank) and kartcourse2.ts (the courses as raced, the tunnel's and cuttings' walls).
 *
 * As sites (Batches only, built as you go):
 * - The ground: the lawn over the site, the hill and the west bank as a grid laid on `kart2Ground()` (left out where
 *   the run-off and the tunnel's roof are drawn), the run-off (grass laid on the park's ground out to CLEAR2, gravel on
 *   the outside of the flat bends).
 * - The track, swept along its centre line: asphalt with edge lines, red-and-white kerbs; the tunnel (its walls, its
 *   ceiling, its roof's top in the hill, the portals and their frames, neon strips inside); the cuttings' retaining
 *   walls; the start's chequered line, both ways' grid boxes and the gantry; the pit lane.
 * - Trackside: armco along the run-off's edge where it's clear of the rest of the lap and the pits, tyre walls round
 *   the outside of the tight bends, catch fencing along the riverside straight (where the grandstand goes, Phase 4).
 */
import * as THREE from 'three';
import { Batch, PAL, neon, place, toon } from './kit';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { site } from './tilework';
import { CIRCUIT2, CLEAR2, KERB2, PIT2_HALF, PIT2_LANE, SITE2, TRACK2_HALF, TUNNEL_CLEAR, type Pt } from './kartcircuit2';
import { CUTTING_HALF, hillAt, kart2Ground, kart2GroundAt } from './kartpark2';
import { F_CUT, RIVER_COURSES, WALL2_T, gridSlots2Of } from './kartcourse2';
import { F, frame, type Line } from './kartpark';
import { buildFx, chainMesh } from './grime';
import { CLUB } from './kartvenue2';
import { registerVenue } from './kartvenue2-3d';
import { BARRIER2_OUT, BOARDS2, BOOTH2, CATCH2, CATCH_BANNERS2, FLOOD2, FLOODS2, FLOOD_SHARE2, MARSHALS2, lightShow } from './kartside2';
import { CELL_CHEVRON, atlasTex, cellMarker, quad as signQuad } from './kartsigns';
import { KART_PARK_LIVE, KART_VIEW } from './kartpark3d';
import { FONT_DISPLAY, canvasTex, fx, lit, neonSign, occlude, plane } from './kit';
import { ARCH2, GATE_GAP2, GRAND2, KIOSK2, SCREENS2, W2, standFans2 } from './kartvenue2';
import { nearGate } from './nearby';
import type { Tick } from './world';
import { COVER, RACEWAY, ROAD as PAL_ROAD } from './palette';

export const SELF = import.meta.url;

/** Heights over their ground: the lawn, the hill's grid, the run-off, the gravel, the asphalt, its lines and kerbs, the pit lane, paint */
const LAWN = 0.006;
const HILL_LIFT = 0.004;
/** How far the hill's grid is sunk under the run-off, and under the tunnel's roof */
const HILL_SINK = 1.2;
const ROOF_SINK = 0.14;
/** The earth apron along the run-off's outer edge on the hill: how far out it reaches (past any sunk cell of the grid) */
const APRON = 1.5;
const ROOF_LIFT = 0.012;
const RUNOFF_Y = 0.016;
const GRAVEL_Y = 0.024;
const RIBBON = 0.035;
const LINE_Y = 0.045;
const KERB_Y = 0.05;
const PIT_Y = 0.04;
const PAINT_Y = 0.052;
const EDGE = TRACK2_HALF + KERB2;
/** How wide the tunnel's roof's top is laid in the hill, and the hill's grid left out round it */
const ROOF_SPAN = EDGE + 0.7;

const ASPHALT = toon(PAL_ROAD.asphalt);
// (no grass round the track, the owner's call, 2026-12-12: packed earth over the site, tarmac run-off beside the track)
const EARTH = toon(COVER.bare);
const EARTH_DARK = toon(COVER.dirt);
const RUNOFF_C = toon(RACEWAY.runoff);
const PATCH = toon(RACEWAY.patch);
const RUBBER = toon(RACEWAY.rubber);
const RUN_PAINT = toon(RACEWAY.paint);
const RUN_PAINT_LIGHT = toon(RACEWAY.paintLight);
const SEAM = toon(RACEWAY.seam);
// (the hill and the west bank bare too, the owner's call, 2026-12-12: earth, darker on the steep faces, rocks and scrub)
const HILL_C = toon(RACEWAY.hill);
const SCREE = toon(RACEWAY.scree);
const ROCK = toon(RACEWAY.rock);
const ROCK_DARK = toon(RACEWAY.rockDark);
const SCRUB = toon(RACEWAY.scrub);
const GRAVEL = toon('#c2a878');
const CONCRETE = toon(COVER.concrete);
const PIT_C = toon('#34314f');
const INK = toon('#1b1830');
const STEEL = toon('#2b2a40');
const ARMCO = toon('#b9bccb');
const WHITE = toon('#e8e6f0');
const LINE_C = toon(PAL_ROAD.line);
const PAINT = toon(PAL_ROAD.zebra);
const RED = toon('#e23b3b');
const TUNNEL_IN = toon('#2b2550');
const CEILING = toon('#141226');
const PORTAL = toon('#4a3f7a');
const CLUB_A = toon(CLUB.a);
const CLUB_B = toon(CLUB.b);
const soft = (c: string) => neon(c, 0.5, 1.3);

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const Z = new THREE.Vector3(0, 0, 1);

/** The forward course (the one surface; the reverse runs it the other way) */
const C: Line = RIVER_COURSES.riverside;
const N = C.x.length;
const flags = (i: number) => C.flags[((i % N) + N) % N];
const tunnel = (i: number) => !!(flags(i) & F.tunnel) && !(flags(i) & F_CUT);
const cut = (i: number) => !!(flags(i) & F_CUT);

/* ---------- Near the track: which samples are near a point (a bucket grid) ---------- */

const CELL = 4;
const [GX0, GZ0] = [SITE2.x0 - 10, SITE2.z0 - 10];
const GW = Math.ceil((SITE2.x1 - SITE2.x0 + 20) / CELL);
const GH = Math.ceil((SITE2.z1 - SITE2.z0 + 20) / CELL);
const CELLS: number[][] = Array.from({ length: GW * GH }, () => []);
for (let i = 0; i < N; i++) {
  const [a, b] = [Math.floor((C.x[i] - GX0) / CELL), Math.floor((C.z[i] - GZ0) / CELL)];
  if (a >= 0 && b >= 0 && a < GW && b < GH) CELLS[b * GW + a].push(i);
}
/** The samples within `r` of a point (any that `keep` says yes to), nearest first is not promised */
function near(x: number, z: number, r: number, keep: (i: number) => boolean = () => true): number[] {
  const out: number[] = [];
  const k = Math.ceil(r / CELL);
  const [a0, b0] = [Math.floor((x - GX0) / CELL), Math.floor((z - GZ0) / CELL)];
  for (let a = a0 - k; a <= a0 + k; a++)
    for (let b = b0 - k; b <= b0 + k; b++) {
      if (a < 0 || b < 0 || a >= GW || b >= GH) continue;
      for (const i of CELLS[b * GW + a]) if ((C.x[i] - x) ** 2 + (C.z[i] - z) ** 2 <= r * r && keep(i)) out.push(i);
    }
  return out;
}
/** Whether another stretch of the lap (more than `apart` along from sample `i`) is within `r` of a point */
const otherNear = (x: number, z: number, r: number, i: number, apart = 30) =>
  near(x, z, r).some((j) => {
    const d = Math.abs(j - i);
    return Math.min(d, N - d) * C.step > apart;
  });
/** How far a point is from the pit lane's middle */
function pitDistance(x: number, z: number) {
  let best = Infinity;
  for (let k = 0; k < PIT2_LANE.x.length; k++) best = Math.min(best, Math.hypot(PIT2_LANE.x[k] - x, PIT2_LANE.z[k] - z));
  return best;
}

/* ---------- Sweeps along the course ---------- */

/** A cross-section point: lateral (left positive) and its height, given the sample */
type XPt = [lat: number, h: (i: number, lat: number) => number];
/** The point at a lateral from a sample (the left normal is (tz, -tx)) */
const side = (i: number, lat: number): Pt => [C.x[i] + C.tz[i] * lat, C.z[i] - C.tx[i] * lat];
/** On the road's plane (no banking here), lifted */
const onRoad = (lift: number) => (i: number) => C.y[i] + lift;
/** On the park's ground at the point, lifted */
const onLand = (lift: number) => (i: number, lat: number) => kart2GroundAt(...side(i, lat)) + lift;
/** On the hill alone (no cutting), lifted: the tunnel's roof's top */
const onHill = (lift: number) => (i: number, lat: number) => {
  const [x, z] = side(i, lat);
  return hillAt(x - SITE2.x0, z - SITE2.z0) + lift;
};

/**
 * Quads swept along the course through the consecutive samples `run`, one strip per edge of the cross-section `poly`.
 * A section walked from a lower lateral to a higher one faces up; on the left side going up faces the road, on the
 * right going down does.
 */
function sweep(run: number[], poly: XPt[]) {
  const m = run.length;
  const E = poly.length - 1;
  const pos = new Float32Array(E * m * 2 * 3);
  const idx: number[] = [];
  let v = 0;
  for (let e = 0; e < E; e++) {
    const base = v;
    for (let k = 0; k < m; k++) {
      const i = ((run[k] % N) + N) % N;
      for (let j = 0; j < 2; j++) {
        const [l, h] = poly[e + j];
        const [x, z] = side(i, l);
        pos[v * 3] = Math.max(SITE2.x0 + 0.1, Math.min(SITE2.x1 - 0.1, x));
        pos[v * 3 + 1] = h(i, l);
        pos[v * 3 + 2] = Math.max(SITE2.z0 + 0.1, Math.min(SITE2.z1 - 0.1, z));
        v++;
      }
      if (k) {
        const a = base + (k - 1) * 2;
        const d = base + k * 2;
        idx.push(a, d, a + 1, a + 1, d, d + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Runs of consecutive samples that `keep` says yes to round the loop, each with the sample after its last */
function runs(keep: (i: number) => boolean) {
  const yes = Array.from({ length: N }, (_, i) => keep(i));
  if (yes.every(Boolean)) return [[...Array(N).keys(), 0]];
  const start = yes.findIndex((y, i) => y && !yes[(i - 1 + N) % N]);
  if (start < 0) return [];
  const out: number[][] = [];
  let cur: number[] = [];
  for (let k = 0; k < N; k++) {
    const i = (start + k) % N;
    if (yes[i]) cur.push(i);
    else if (cur.length) {
      out.push([...cur, i]);
      cur = [];
    }
  }
  if (cur.length) out.push([...cur, (cur[cur.length - 1] + 1) % N]);
  return out.filter((r) => r.length > 1);
}
/** Long runs cut into pieces of about `len` samples (sharing their ends) */
const pieces = (run: number[], len = 40) => {
  const out: number[][] = [];
  for (let k = 0; k < run.length - 1; k += len) out.push(run.slice(k, k + len + 1));
  return out;
};
/** A flat strip between two laterals at a height, facing up */
const strip = (l0: number, l1: number, h: XPt[1]): XPt[] => [
  [Math.min(l0, l1), h],
  [Math.max(l0, l1), h],
];
/** A strip across laterals l0 to l1 (l0 < l1) laid on a height in steps of about `step`, facing up */
function laid(l0: number, l1: number, h: XPt[1], step = 0.6): XPt[] {
  const n = Math.max(1, Math.ceil((l1 - l0) / step));
  return Array.from({ length: n + 1 }, (_, k): XPt => [l0 + ((l1 - l0) * k) / n, h]);
}
/** A square beam between two points */
function beam(b: Batch, a: THREE.Vector3, c: THREE.Vector3, t: number, mat: THREE.Material, tall = t) {
  const dir = c.clone().sub(a);
  const len = dir.length();
  const g = unitBox.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(Z, dir.normalize()), V(t, tall, len)));
  b.add(g, mat);
}
/** A quad through four corners, wound to face `facing` */
function quad(p: THREE.Vector3[], facing: THREE.Vector3) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.flatMap((q) => [q.x, q.y, q.z])), 3));
  const nrm = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));
  g.setIndex(nrm.dot(facing) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
  g.computeVertexNormals();
  return g;
}
/** A flat rectangle on the ground, cut into pieces no longer than `len` */
function flatRect(b: Batch, x0: number, z0: number, x1: number, z1: number, y: number, mat: THREE.Material, len = 14) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / len));
  const nz = Math.max(1, Math.ceil((z1 - z0) / len));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const [a0, a1] = [x0 + ((x1 - x0) * i) / nx, x0 + ((x1 - x0) * (i + 1)) / nx];
      const [c0, c1] = [z0 + ((z1 - z0) * j) / nz, z0 + ((z1 - z0) * (j + 1)) / nz];
      b.add(new THREE.PlaneGeometry(a1 - a0, c1 - c0).rotateX(-Math.PI / 2).translate((a0 + a1) / 2, y, (c0 + c1) / 2), mat);
    }
}
/** A run's world rect, grown by `m` */
function runRect(run: number[], m: number): [number, number, number, number] {
  const xs = run.map((i) => C.x[i]);
  const zs = run.map((i) => C.z[i]);
  return [Math.max(SITE2.x0, Math.min(...xs) - m), Math.max(SITE2.z0, Math.min(...zs) - m), Math.min(SITE2.x1, Math.max(...xs) + m), Math.min(SITE2.z1, Math.max(...zs) + m)];
}

/* ---------- The ground ---------- */

/** Where the hill's grid is left out: under the run-off's grass (drawn on the same ground) and the tunnel's roof */
function covered(x: number, z: number) {
  return near(x, z, CLEAR2 - 0.25, (i) => !tunnel(i)).length > 0 || near(x, z, ROOF_SPAN - 0.2, tunnel).length > 0;
}
/**
 * The hill's rocks and scrub in a square of the site (the owner's ask, 2026-12-12; drawing only, nothing solid): a few
 * boulders with smaller stones by them, and near only pebbles and tufts of dry scrub; each on the hill's slope, clear
 * of the run-off and the tunnel's mouths, the same every time (seeded by the square)
 */
function hillRocks(b: Batch, u0: number, v0: number, n: number, low: boolean) {
  let seed = (u0 * 7919 + v0 * 104729 + 13) >>> 0;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const spot = (): [number, number, number] | null => {
    const [u, v] = [u0 + rnd() * n, v0 + rnd() * n];
    const h = kart2Ground(u, v);
    const [x, z] = [SITE2.x0 + u, SITE2.z0 + v];
    return h > 0.25 && !near(x, z, CLEAR2 + 0.5).length ? [x, h + HILL_LIFT, z] : null;
  };
  const stone = (x: number, y: number, z: number, r: number) => {
    const g = new THREE.DodecahedronGeometry(r, 0).scale(1, 0.55 + rnd() * 0.3, 0.7 + rnd() * 0.5).rotateY(rnd() * Math.PI);
    b.add(g.translate(x, y + r * 0.2, z), rnd() < 0.35 ? ROCK_DARK : ROCK);
  };
  // (most of the hill is under the track's run-off: tried until enough are placed, or the square has no room)
  for (let k = 0, put = 0; k < 90 && put < (low ? 4 : 8); k++) {
    const at = spot();
    const r = 0.35 + rnd() * 0.55;
    const by = [rnd() * 6.28, rnd() * 6.28];
    if (!at) continue;
    put++;
    stone(at[0], at[1], at[2], r);
    for (const a of by) if (rnd() < 0.7) stone(at[0] + Math.cos(a) * r * 1.5, at[1], at[2] + Math.sin(a) * r * 1.5, r * 0.45);
  }
  if (low) return;
  b.detail(() => {
    for (let k = 0, put = 0; k < 220 && put < 24; k++) {
      const at = spot();
      const pick = rnd();
      if (!at) continue;
      put++;
      if (pick < 0.5) stone(at[0], at[1], at[2], 0.1 + rnd() * 0.12);
      else for (let t = 0; t < 3; t++) b.add(new THREE.ConeGeometry(0.07, 0.3 + rnd() * 0.2, 4).rotateZ((rnd() - 0.5) * 0.7).translate(at[0] + (rnd() - 0.5) * 0.3, at[1] + 0.14, at[2] + (rnd() - 0.5) * 0.3), SCRUB);
    }
  });
}
/** The hill and the west bank in a square of the site (u0, v0 its corner, `n` tiles a side): a grid a tile a cell */
function hillPiece(b: Batch, u0: number, v0: number, n: number, low: boolean) {
  const pos: number[] = [];
  const idx: number[] = [];
  const steep: number[] = [];
  const H: number[] = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const [u, v] = [u0 + i, v0 + j];
      const h = kart2Ground(u, v);
      H.push(h);
      // (a point under the run-off is sunk deep, one under the tunnel's roof a little: the hill's grid is a tile a cell,
      // coarser than they are laid, and showed through them in a jagged edge. The cells that dip to a sunk point lie
      // under the run-off or its earth apron, runoff(), so the edges seen are theirs)
      const [x, z] = [SITE2.x0 + u, SITE2.z0 + v];
      const sink = near(x, z, CLEAR2 - 0.25, (i) => !tunnel(i)).length ? HILL_SINK : near(x, z, ROOF_SPAN - 0.2, tunnel).length ? ROOF_SINK : 0;
      pos.push(x, h + HILL_LIFT - sink, z);
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      const q = [a, a + 1, a + n + 1, a + n + 2];
      if (Math.max(...q.map((k) => H[k])) < 0.02) continue;
      // (left out only where all its corners are under the run-off or the tunnel's roof: under their edges it carries
      // on, a little lower, so no cut edge shows)
      if ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, c]) => covered(SITE2.x0 + u0 + i + a, SITE2.z0 + v0 + j + c))) continue;
      // (a steep cell is the darker earth of a worn face)
      const hs = q.map((k) => H[k]);
      (Math.max(...hs) - Math.min(...hs) > 0.42 ? steep : idx).push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
    }
  if (!idx.length && !steep.length) return;
  hillRocks(b, u0, v0, n, low);
  if (steep.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(steep);
    g.computeVertexNormals();
    b.add(g, SCREE);
  }
  if (!idx.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  b.add(g, HILL_C);
}

/** Where the gravel trap starts and ends past the kerb, and the painted run-off's width before it */
const PAINT_W = 0.8;
const GRAVEL_IN = EDGE + PAINT_W;
const GRAVEL_OUT = CLEAR2 - 0.45;
/** A bend, and which side its outside is on (0 on a straight) */
const outsideOf = (i: number) => (Math.abs(C.k[i]) > 1 / 25 ? -Math.sign(C.k[i]) : 0);
/**
 * The run-off (no grass, the owner's call, 2026-12-12): tarmac laid on the park's ground from the kerb's edge to CLEAR2;
 * through the bends a painted strip behind the kerbs (blocks of blue and white on the outside, plain blue on the
 * inside) and past it, on the outside where the ground lies flat, a gravel trap
 */
function runoff(b: Batch, run: number[]) {
  for (const s of [1, -1]) b.add(sweep(run, s > 0 ? laid(EDGE, CLEAR2, onLand(RUNOFF_Y)) : laid(-CLEAR2, -EDGE, onLand(RUNOFF_Y))), RUNOFF_C);
  const flat = (i: number) => Math.abs(kart2GroundAt(...side(i, outsideOf(i) * GRAVEL_OUT)) - C.y[i]) < 0.08;
  // On the hill, an apron of earth past the run-off's edge, laid as finely as it is (the hill's own grid is sunk under
  // the run-off and dips towards it: hillPiece()); not where another stretch of the lap runs close by
  for (const sd of [1, -1]) {
    const mid = sd * (CLEAR2 + APRON / 2);
    const onHillside = (r: number) => {
      const i = ((r % N) + N) % N;
      const [x, z] = side(i, mid);
      return kart2Ground(x - SITE2.x0, z - SITE2.z0) > 0.03 && !otherNear(x, z, CLEAR2 + APRON / 2 + 0.3, i);
    };
    for (const r of runsIn(run, onHillside)) b.add(sweep(r, sd > 0 ? laid(CLEAR2, CLEAR2 + APRON, onLand(RUNOFF_Y - 0.005), 0.5) : laid(-(CLEAR2 + APRON), -CLEAR2, onLand(RUNOFF_Y - 0.005), 0.5)), HILL_C);
  }
  for (const sd of [1, -1]) {
    let part: number[] = [];
    const flush = () => {
      if (part.length > 1) b.add(sweep(part, sd > 0 ? laid(GRAVEL_IN, GRAVEL_OUT, onLand(GRAVEL_Y)) : laid(-GRAVEL_OUT, -GRAVEL_IN, onLand(GRAVEL_Y))), GRAVEL);
      part = [];
    };
    for (const i of run) {
      if (outsideOf(i) === sd && !cut(i) && flat(i)) part.push(i);
      else {
        if (part.length) part.push(i);
        flush();
      }
    }
    flush();
    // The painted run-off: on the outside in blocks two tiles long, on the inside one plain strip
    for (const r of runsIn(run, (i) => outsideOf(((i % N) + N) % N) !== 0 && !cut(((i % N) + N) % N))) {
      const out = outsideOf(((r[1] % N) + N) % N) === sd;
      const w = out ? PAINT_W : 0.45;
      const sec = sd > 0 ? laid(EDGE, EDGE + w, onLand(RUNOFF_Y + 0.006), 0.4) : laid(-(EDGE + w), -EDGE, onLand(RUNOFF_Y + 0.006), 0.4);
      if (!out) b.add(sweep(r, sec), RUN_PAINT);
      else for (let j = 0; j + 1 < r.length; j += 4) b.add(sweep(r.slice(j, j + 5), sec), Math.floor(r[j] / 4) % 2 ? RUN_PAINT_LIGHT : RUN_PAINT);
    }
  }
}

/** The curvature round a sample, smoothed over a few tiles each way */
const smoothK = (i: number) => {
  let k = 0;
  for (let d = -10; d <= 10; d++) k += C.k[(((i + d) % N) + N) % N];
  return k / 21;
};
/** Where the racing line runs across the road at a sample: towards the inside of a bend, the middle on a straight */
const lineAt = (i: number) => Math.max(-1.25, Math.min(1.25, smoothK(i) * 16));
/** A ribbon on the road through `run`, `half` wide each side of a lateral that changes along it */
function ribbon(run: number[], lat: (i: number) => number, half: number, lift: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  run.forEach((r, k) => {
    const i = ((r % N) + N) % N;
    for (const sd of [-1, 1]) {
      const [x, z] = side(i, lat(i) + sd * half);
      pos.push(x, C.y[i] + lift, z);
    }
    if (k) idx.push(k * 2 - 2, k * 2, k * 2 - 1, k * 2 - 1, k * 2, k * 2 + 1);
  });
  // (wound to face up, whichever way the run goes)
  if (idx.length) {
    const [ax, az, bx, bz, cx, cz] = [pos[idx[0] * 3], pos[idx[0] * 3 + 2], pos[idx[1] * 3], pos[idx[1] * 3 + 2], pos[idx[2] * 3], pos[idx[2] * 3 + 2]];
    if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/**
 * The road's wear (the owner's picks, 2026-12-12; fine detail, near only): rubber laid along the racing line, a pair of
 * skid marks into each hard corner, patches of newer tarmac and a joint across the road now and then
 */
function wear(b: Batch, run: number[]) {
  if (run.length < 2) return;
  b.add(ribbon(run, lineAt, 0.75, RIBBON + 0.004), RUBBER);
  for (let k = 1; k < run.length; k++) {
    const i = ((run[k] % N) + N) % N;
    const p = ((run[k - 1] % N) + N) % N;
    // (a hard corner begins here: the marks run up to it on the side the karts brake on)
    if (Math.abs(C.k[i]) > 0.07 && Math.abs(C.k[p]) <= 0.07) {
      const from = Array.from({ length: 14 }, (_, j) => i - 16 + j);
      const o = -Math.sign(C.k[i]) * 0.7;
      for (const w of [-0.42, 0.42]) b.add(ribbon(from, () => o + w, 0.07, RIBBON + 0.006), PATCH);
    }
    // (a patch every so often, off the line; a joint between them)
    if (i % 97 === 40 && k + 7 < run.length) b.add(ribbon(run.slice(k, k + 7), () => ((i >> 3) % 2 ? 1.25 : -1.2), 0.85, RIBBON + 0.002), PATCH);
    if (i % 61 === 12) {
      const [w, y] = [TRACK2_HALF - 0.25, C.y[i] + RIBBON + 0.003];
      const [l, r] = [side(i, w), side(i, -w)];
      const [dx, dz] = [C.tx[i] * 0.09, C.tz[i] * 0.09];
      b.add(quad([V(l[0], y, l[1]), V(r[0], y, r[1]), V(r[0] + dx, y, r[1] + dz), V(l[0] + dx, y, l[1] + dz)], V(0, 1, 0)), SEAM);
    }
  }
}

/* ---------- The track ---------- */

/** The asphalt, its edge lines and the kerbs: red and white blocks a tile each, both sides */
function asphalt(b: Batch, run: number[]) {
  b.add(sweep(run, strip(-TRACK2_HALF, TRACK2_HALF, onRoad(RIBBON))), ASPHALT);
  for (const s of [1, -1]) b.add(sweep(run, strip(s * (TRACK2_HALF - 0.18), s * (TRACK2_HALF - 0.06), onRoad(LINE_Y))), LINE_C);
  for (let j = 0; j + 1 < run.length; j += 2) {
    const chunk = run.slice(j, j + 3);
    for (const s of [1, -1]) b.add(sweep(chunk, strip(s * TRACK2_HALF, s * EDGE, onRoad(KERB_Y))), Math.floor(run[j] / 2) % 2 ? WHITE : RED);
  }
  // Night racing (Phase 5): a thin neon edge along the kerbs' outsides through the bends, cyan on the left and pink on
  // the right as the lap runs forward (fine detail: near only)
  b.detail(() => {
    for (const r of runsIn(run, (i) => Math.abs(C.k[((i % N) + N) % N]) > 0.045))
      for (const [s, mat] of [[1, KERB_NEON_L], [-1, KERB_NEON_R]] as const) b.add(sweep(r, strip(s * (EDGE - 0.09), s * EDGE, onRoad(KERB_Y + 0.006))), mat);
    wear(b, run);
  });
}
const KERB_NEON_L = neon(PAL.cyan, 0.35, 1.5);
const KERB_NEON_R = neon(PAL.pink, 0.35, 1.5);
/** The stretches of a run (in order) whose samples pass `keep`, two samples or more each */
function runsIn(run: number[], keep: (i: number) => boolean): number[][] {
  const out: number[][] = [];
  let cur: number[] = [];
  for (const i of run) {
    if (keep(i)) cur.push(i);
    else {
      if (cur.length > 1) out.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

/** The tunnel's roof's top: on the hill, but sunk where the run-off of a stretch crossing over the tunnel covers it (both
 * lie on the hill there, laid differently: they showed through each other in shards) */
const onRoof = (i: number, lat: number) => {
  const [x, z] = side(i, lat);
  return hillAt(x - SITE2.x0, z - SITE2.z0) + ROOF_LIFT - (near(x, z, CLEAR2 - 0.1, (j) => !tunnel(j)).length ? 0.5 : 0);
};
/** The tunnel: its walls and ceiling (facing in), its roof's top in the hill, its portals and their frames, neon inside */
function tunnelRun(b: Batch, run: number[], low: boolean) {
  const floor = onRoad(0);
  const ceil = onRoad(TUNNEL_CLEAR);
  b.add(sweep(run, [[EDGE, floor], [EDGE, ceil]]), TUNNEL_IN);
  b.add(sweep(run, [[-EDGE, ceil], [-EDGE, floor]]), TUNNEL_IN);
  b.add(sweep(run, [[EDGE, ceil], [-EDGE, ceil]]), CEILING);
  // (its roof's top, where the hill's grid is left out; under the run-off of the run over it, the run-off's own)
  const open = (i: number) => near(C.x[i], C.z[i], CLEAR2 - ROOF_SPAN, (j) => !tunnel(j)).length === 0;
  let part: number[] = [];
  const flush = () => {
    if (part.length > 1) b.add(sweep(part, laid(-ROOF_SPAN, ROOF_SPAN, onRoof)), HILL_C);
    part = [];
  };
  for (const i of run) {
    if (open(i)) part.push(i);
    else {
      if (part.length) part.push(i);
      flush();
    }
  }
  flush();
  // Neon strips along the walls inside
  for (const s of [1, -1]) {
    const l = s * (EDGE - 0.02);
    b.add(sweep(run, s > 0 ? [[l, onRoad(1.5)], [l, onRoad(1.65)]] : [[l, onRoad(1.65)], [l, onRoad(1.5)]]), soft(s > 0 ? PAL.cyan : PAL.pink));
  }
  // Ribs across the ceiling
  if (!low) for (let k = 3; k < run.length - 3; k += 6) b.add(sweep(run.slice(k, k + 2), [[EDGE - 0.01, onRoad(TUNNEL_CLEAR - 0.12)], [-EDGE + 0.01, onRoad(TUNNEL_CLEAR - 0.12)]]), INK);
  // The portals: the hill's face over the opening, facing out, and a frame round it
  for (const [i, out] of [
    [run[0], -1],
    [run[run.length - 1], 1],
  ] as const) {
    const f = frame(C, i * C.step);
    const facing = V(f.tx * out, 0, f.tz * out);
    const at = (lat: number, y: number) => V(f.x + f.nx * lat, y, f.z + f.nz * lat);
    const top = (lat: number) => hillAt(f.x + f.nx * lat - SITE2.x0, f.z + f.nz * lat - SITE2.z0) + ROOF_LIFT;
    const lats = [-ROOF_SPAN, -EDGE, 0, EDGE, ROOF_SPAN];
    for (let k = 0; k + 1 < lats.length; k++) {
      const [l0, l1] = [lats[k], lats[k + 1]];
      const y0 = Math.abs(l0) <= EDGE + 1e-6 && Math.abs(l1) <= EDGE + 1e-6 ? f.y + TUNNEL_CLEAR : f.y;
      b.add(quad([at(l0, y0), at(l1, y0), at(l1, Math.max(y0 + 0.05, top(l1))), at(l0, Math.max(y0 + 0.05, top(l0)))], facing), CONCRETE);
    }
    const lift = (p: THREE.Vector3) => p.add(V(f.tx * out * 0.05, 0, f.tz * out * 0.05));
    beam(b, lift(at(-EDGE - 0.25, f.y + TUNNEL_CLEAR + 0.15)), lift(at(EDGE + 0.25, f.y + TUNNEL_CLEAR + 0.15)), 0.3, PORTAL);
    for (const s of [1, -1]) beam(b, lift(at(s * (EDGE + 0.12), f.y)), lift(at(s * (EDGE + 0.12), f.y + TUNNEL_CLEAR + 0.3)), 0.25, PORTAL);
  }
}

/** A cutting's retaining walls: from the road up to the hill beside it, facing the road, with a coping on top */
function cuttingRun(b: Batch, run: number[]) {
  for (const s of [1, -1]) {
    const top = (i: number) => Math.max(C.y[i] + 0.3, kart2GroundAt(...side(i, s * (EDGE + WALL2_T))) + 0.06);
    b.add(sweep(run, s > 0 ? [[EDGE, onRoad(0)], [EDGE, top]] : [[-EDGE, top], [-EDGE, onRoad(0)]]), CONCRETE);
    b.add(sweep(run, s > 0 ? [[EDGE, top], [EDGE + 0.35, top]] : [[-EDGE - 0.35, top], [-EDGE, top]]), toon(COVER.paving));
  }
}

/** The start: the chequered line, both ways' grid boxes, the gantry over the line */
function start(b: Batch, low: boolean) {
  const c = RIVER_COURSES.riverside;
  const f = frame(c, c.start);
  const sq = 0.4;
  const n = Math.ceil((TRACK2_HALF * 2) / sq);
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < n; k++) {
      const lat = -TRACK2_HALF + (k + 0.5) * (TRACK2_HALF * 2) / n;
      const ahead = (r - 0.5) * sq;
      const cx = f.x + f.tx * ahead + f.nx * lat;
      const cz = f.z + f.tz * ahead + f.nz * lat;
      b.add(new THREE.PlaneGeometry(sq, (TRACK2_HALF * 2) / n).rotateX(-Math.PI / 2).rotateY(Math.atan2(-f.tz, f.tx)).translate(cx, f.y + PAINT_Y, cz), (r + k) % 2 ? INK : WHITE);
    }
  for (const course of [RIVER_COURSES.riverside, RIVER_COURSES['riverside-reverse']])
    for (const slot of gridSlots2Of(course)) {
      const sf = frame(course, slot.s - 0.7);
      const cx = sf.x + sf.nx * slot.lateral;
      const cz = sf.z + sf.nz * slot.lateral;
      const ry = Math.atan2(-sf.tz, sf.tx);
      b.add(new THREE.PlaneGeometry(0.12, 1.5).rotateX(-Math.PI / 2).rotateY(ry).translate(cx, sf.y + PAINT_Y, cz), PAINT);
      for (const s of [1, -1]) b.add(new THREE.PlaneGeometry(0.6, 0.1).rotateX(-Math.PI / 2).rotateY(ry).translate(cx + sf.tx * 0.3 + sf.nx * s * 0.72, sf.y + PAINT_Y, cz + sf.tz * 0.3 + sf.nz * s * 0.72), PAINT);
    }
  // The gantry: two posts past the kerbs, a beam over the line, the start lights along it
  const H = 4.2;
  const post = (s: number) => [f.x + f.nx * s * (EDGE + 0.6), f.z + f.nz * s * (EDGE + 0.6)] as const;
  for (const s of [1, -1]) {
    const [x, z] = post(s);
    b.box(x - 0.15, f.y, z - 0.15, 0.3, H, 0.3, STEEL);
  }
  const [ax, az] = post(1);
  const [bx, bz] = post(-1);
  beam(b, V(ax, f.y + H, az), V(bx, f.y + H, bz), 0.45, INK, 0.7);
  // (night racing: a thin neon line along the beam's top and bottom edges on both faces, and up the posts)
  const glowLine = neon(PAL.cyan, 0.4, 1.5);
  for (const face of [1, -1])
    for (const dy of [0.3, -0.3]) beam(b, V(ax + f.tx * face * 0.235, f.y + H + dy, az + f.tz * face * 0.235), V(bx + f.tx * face * 0.235, f.y + H + dy, bz + f.tz * face * 0.235), 0.03, glowLine, 0.05);
  for (const s of [1, -1]) {
    const [x, z] = post(s);
    for (const face of [1, -1]) b.add(place(unitBox, x + f.tx * face * 0.158, f.y + H / 2, z + f.tz * face * 0.158, 0.03, H - 0.8, 0.05, 0, Math.atan2(-f.tz, f.tx)), neon(PAL.pink, 0.4, 1.5));
  }
  if (!low)
    for (let k = 0; k < 5; k++) {
      const t = (k + 1) / 6;
      b.add(place(new THREE.SphereGeometry(0.14, 8, 6), ax + (bx - ax) * t - f.tx * 0.3, f.y + H - 0.55, az + (bz - az) * t - f.tz * 0.3), neon('#ff3b3b', 0.6, 1.6));
    }
}

/** The pit lane: paved on the park's ground between its edge lines */
function pitLane(b: Batch) {
  const { x, z } = PIT2_LANE;
  const n = x.length;
  const pos: number[] = [];
  const idx: number[] = [];
  const lines: number[][] = [[], []];
  for (let k = 0; k < n; k++) {
    const [a, c] = [Math.max(0, k - 1), Math.min(n - 1, k + 1)];
    const d = Math.hypot(x[c] - x[a], z[c] - z[a]) || 1;
    const [nx, nz] = [(z[c] - z[a]) / d, -(x[c] - x[a]) / d];
    for (const s of [1, -1]) {
      const [px, pz] = [x[k] + nx * s * PIT2_HALF, z[k] + nz * s * PIT2_HALF];
      pos.push(px, kart2GroundAt(px, pz) + PIT_Y, pz);
      lines[s > 0 ? 0 : 1].push(px - nx * s * 0.12, pz - nz * s * 0.12);
    }
    if (k) idx.push((k - 1) * 2, k * 2, (k - 1) * 2 + 1, (k - 1) * 2 + 1, k * 2, k * 2 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  // (wound to face up whichever way the lane runs: its first triangle as indexed, 0, 2, 1)
  const P = (k: number) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  const up = P(2).sub(P(0)).cross(P(1).sub(P(0))).y > 0;
  g.setIndex(up ? idx : idx.map((_, k) => idx[k - (k % 3) + [0, 2, 1][k % 3]]));
  g.computeVertexNormals();
  b.add(g, PIT_C);
  for (const l of lines)
    for (let k = 2; k < l.length; k += 2) {
      const [ax, az, cx, cz] = [l[k - 2], l[k - 1], l[k], l[k + 1]];
      const len = Math.hypot(cx - ax, cz - az);
      if (len < 0.01) continue;
      b.add(new THREE.PlaneGeometry(len + 0.02, 0.1).rotateX(-Math.PI / 2).rotateY(Math.atan2(-(cz - az), cx - ax)).translate((ax + cx) / 2, kart2GroundAt((ax + cx) / 2, (az + cz) / 2) + PIT_Y + 0.006, (az + cz) / 2), PAINT);
    }
}

/* ---------- Trackside ---------- */

/** The tyre walls' bends (tighter than this radius); the barriers stand at kartside2.ts `BARRIER2_OUT` */
const TYRE_BEND = 1 / 16;
/** Whether a barrier may stand at a sample's side: open track, in the site, clear of the rest of the lap and the pits */
function barrierOk(i: number, s: number) {
  if (flags(i) & F.tunnel) return false;
  const [x, z] = side(i, s * BARRIER2_OUT);
  if (x < SITE2.x0 + 0.8 || x > SITE2.x1 - 0.8 || z < SITE2.z0 + 0.8 || z > SITE2.z1 - 0.8) return false;
  if (otherNear(x, z, CLEAR2 + 0.4, i)) return false;
  return pitDistance(x, z) > PIT2_HALF + 1.2;
}
const tyreSide = (i: number) => (Math.abs(C.k[i]) > TYRE_BEND ? -Math.sign(C.k[i]) : 0);

/** Armco along the run-off's edge (both faces of its rail, posts every two tiles), tyre walls round the tight bends' outsides */
function barriers(b: Batch, low: boolean, run: number[]) {
  for (const s of [1, -1]) {
    let part: number[] = [];
    const flush = () => {
      if (part.length > 2) {
        const l = s * BARRIER2_OUT;
        const g = (lift: number) => (i: number) => kart2GroundAt(...side(i, l)) + lift;
        b.add(sweep(part, s > 0 ? [[l - 0.04, g(0.36)], [l - 0.04, g(0.62)]] : [[l + 0.04, g(0.62)], [l + 0.04, g(0.36)]]), ARMCO);
        b.add(sweep(part, s > 0 ? [[l + 0.04, g(0.62)], [l + 0.04, g(0.36)]] : [[l - 0.04, g(0.36)], [l - 0.04, g(0.62)]]), ARMCO);
        for (let k = 0; k < part.length; k += 4) {
          const [x, z] = side(part[k], l);
          b.box(x - 0.05, kart2GroundAt(x, z), z - 0.05, 0.1, 0.6, 0.1, STEEL);
        }
      }
      part = [];
    };
    for (const i of run) {
      if (barrierOk(i, s) && tyreSide(i) !== s) part.push(i);
      else flush();
    }
    flush();
  }
  // The tyre walls: stacks of two, a stack every 0.75 tiles, painted in the club's colours (kartvenue2.ts CLUB, Phase 4a)
  b.detail(() => {
    const ring = new THREE.CylinderGeometry(0.33, 0.33, 0.24, low ? 6 : 9);
    let last: Pt | null = null;
    let k = 0;
    for (const i of run) {
      const s = tyreSide(i);
      if (!s || !barrierOk(i, s)) continue;
      const [x, z] = side(i, s * BARRIER2_OUT);
      if (last && Math.hypot(x - last[0], z - last[1]) < 0.72) continue;
      last = [x, z];
      const y = kart2GroundAt(x, z);
      const paint = [CLUB_A, WHITE, CLUB_B, WHITE][k++ % 4];
      for (let h = 0; h < 2; h++) b.add(place(ring, x, y + 0.12 + h * 0.25, z), paint);
    }
  });
}

/** Catch fencing along the riverside straight's north side (kartside2.ts `CATCH2`): posts, a top rail, the mesh */
function catchFence(b: Batch, fxb: Batch) {
  const H = 2.6;
  for (const run of CATCH2)
    run.forEach((p, k) => {
      b.box(p[0] - 0.05, 0, p[1] - 0.05, 0.1, H, 0.1, STEEL);
      if (!k) return;
      const prev = run[k - 1];
      beam(b, V(prev[0], H, prev[1]), V(p[0], H, p[1]), 0.05, STEEL);
      chainMesh(fxb, prev, p, 0.05, H - 0.1);
    });
}

const YELLOW = toon('#ffd23f');
const GREEN = toon('#1fbf6b');
const BOOTH_ROOF = toon('#e8e6f0');
const BOOTH_FRONT = toon('#f28c28');
/** The marshal posts (kartside2.ts, every other on phones): a booth on four posts with a roof and a low front, a yellow and a green flag furled beside it */
function marshalPosts(b: Batch, low: boolean, inRect: (x: number, z: number) => boolean) {
  for (const { x, z, y, ry, side, trim, pad } of MARSHALS2) {
    if ((low && trim) || !inRect(x, z)) continue;
    const h = BOOTH2 / 2 - 0.15;
    // (on the hill: a level pad built out of its side)
    if (pad) b.add(place(unitBox, x, y - 0.9, z, BOOTH2 + 0.5, 1.8, BOOTH2 + 0.5, 0, ry), CONCRETE);
    for (const [a, d] of [
      [-h, -h],
      [h, -h],
      [-h, h],
      [h, h],
    ])
      b.add(place(unitBox, x + Math.cos(ry) * a + Math.sin(ry) * d, y + 1.05, z - Math.sin(ry) * a + Math.cos(ry) * d, 0.07, 2.1, 0.07), INK);
    b.add(place(unitBox, x, y + 2.15, z, BOOTH2, 0.1, BOOTH2, 0, ry), BOOTH_ROOF);
    b.add(place(unitBox, x - Math.sin(ry) * side * h, y + 0.45, z - Math.cos(ry) * side * h, BOOTH2 - 0.2, 0.9, 0.05, 0, ry), BOOTH_FRONT);
    b.detail(() => {
      for (const [k, mat] of [
        [-0.35, YELLOW],
        [0.35, GREEN],
      ] as const) {
        const px = x + Math.cos(ry) * k - Math.sin(ry) * side * (h + 0.12);
        const pz = z - Math.sin(ry) * k - Math.cos(ry) * side * (h + 0.12);
        b.box(px - 0.02, y + 0.9, pz - 0.02, 0.04, 1.4, 0.04, INK);
        b.add(place(unitBox, px + Math.cos(ry) * 0.22, y + 2.05, pz - Math.sin(ry) * 0.22, 0.42, 0.3, 0.02, 0, ry), mat);
      }
    });
  }
}

/**
 * The floodlight masts (kartside2.ts `FLOODS2`, every other on phones): a plinth sunk in the ground, a tapering mast, a
 * ladder up its back and a platform under the head, the head's frame tilted down at the track; its lamps are the main
 * thread's (they come on one by one in the light show)
 */
function floodlights(b: Batch, low: boolean, inRect: (x: number, z: number) => boolean) {
  for (const { x, z, y, ry, trim } of FLOODS2) {
    if ((low && trim) || !inRect(x, z)) continue;
    const H = FLOOD2.h;
    b.box(x - FLOOD2.half, y - 1.2, z - FLOOD2.half, FLOOD2.half * 2, 1.5, FLOOD2.half * 2, CONCRETE);
    b.add(new THREE.CylinderGeometry(0.11, 0.22, H, 8).translate(x, y + H / 2, z), STEEL);
    b.detail(() => {
      b.add(place(unitBox, x - Math.sin(ry) * 0.3, y + H / 2, z - Math.cos(ry) * 0.3, 0.34, H - 1, 0.03, 0, ry), INK);
      b.add(place(unitBox, x, y + H - 0.25, z, 2, 0.08, 0.9, 0, ry), STEEL);
    });
    b.add(new THREE.BoxGeometry(2.2, FLOOD2.head, 0.18).rotateX(0.45).rotateY(ry).translate(x, y + H + FLOOD2.head / 2, z), STEEL);
  }
}

/** The banners' made-up names (the venue's own, and two of the city's arcade games'), a row of the atlas each */
const BANNERS = ['RIVERSIDE RACEWAY', 'SECTOR 7 KARTING', 'NEON RUNNER', 'PULSE BREAKER'];
const BANNER_INK = ['#2aabee', '#ff4fa3', '#ffd23f', '#1fbf6b'];
const bannerTex = () =>
  canvasTex(512, 64 * BANNERS.length, (c, w) => {
    BANNERS.forEach((name, k) => {
      c.fillStyle = k % 2 ? '#16142a' : '#f3f2f7';
      c.fillRect(0, k * 64, w, 64);
      c.fillStyle = BANNER_INK[k];
      c.fillRect(0, k * 64, w, 6);
      c.fillRect(0, k * 64 + 58, w, 6);
      c.font = `900 34px ${FONT_DISPLAY}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = k % 2 ? '#f3f2f7' : '#16142a';
      c.fillText(name, w / 2, k * 64 + 33);
    });
  });

/**
 * The visitors' side's main-thread parts (kartvenue2.ts, Phase 4e): the arch's name both ways and the kiosk's sign, the
 * screens' faces (the boot's one live picture, kartpark3d.ts), the banners along the catch fencing, and the stand's
 * fans, whose bob it hands back
 */
function visitors(group: THREE.Group, low: boolean): (t: number) => void {
  // The arch's name over the gate, read from the road and from the plaza
  {
    const span = GATE_GAP2[1] - GATE_GAP2[0] + ARCH2.post + 1.6;
    const [cx, cz] = W2((GATE_GAP2[0] + GATE_GAP2[1]) / 2, ARCH2.post / 2);
    const tex = neonSign(ARCH2.sign, PAL.cyan, { board: null, w: 1024, h: 160, size: 92, tracking: 8 });
    const mat = lit(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }), 1, 1.8);
    for (const [dz, ry] of [
      [0.37, 0],
      [-0.37, Math.PI],
    ] as const) {
      const sign = plane(span - 0.4, (span - 0.4) * (160 / 1024), mat);
      sign.position.set(cx, ARCH2.h + 0.65, cz + dz);
      sign.rotation.y = ry;
      occlude(sign, tex);
      group.add(fx(sign));
    }
    const ktex = neonSign('TICKETS', PAL.warm, { board: null, w: 512, h: 128, size: 92, tracking: 10 });
    const ks = plane(1.8, 0.45, lit(new THREE.MeshBasicMaterial({ map: ktex, transparent: true, depthWrite: false }), 1, 1.6));
    const [kx, kz] = W2(KIOSK2.u0, (KIOSK2.v0 + KIOSK2.v1) / 2);
    ks.position.set(kx - 0.04, KIOSK2.h + 0.45, kz);
    ks.rotation.y = -Math.PI / 2;
    occlude(ks, ktex);
    group.add(fx(ks));
  }
  // The screens' faces: the one live picture (the race's order, or the park's name)
  if (KART_PARK_LIVE.screenMat)
    for (const sc of SCREENS2) {
      const face = plane(sc.w - 0.24, sc.h - 0.24, KART_PARK_LIVE.screenMat);
      const [x, z] = W2(sc.u, sc.v);
      if (sc.face === 'n') {
        face.position.set(x, sc.base + sc.h / 2, z - 0.31);
        face.rotation.y = Math.PI;
      } else {
        face.position.set(x - 0.31, sc.base + sc.h / 2, z);
        face.rotation.y = -Math.PI / 2;
      }
      group.add(fx(face));
    }
  // The banners along the catch fencing's foot, facing the track: one mesh, a row of the atlas each
  {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    CATCH_BANNERS2.forEach(([a, c], k) => {
      const row = k % BANNERS.length;
      const [v0, v1] = [1 - (row + 1) / BANNERS.length, 1 - row / BANNERS.length];
      const base = pos.length / 3;
      // (a hair on the track's side of the mesh: south)
      pos.push(a[0], 0.25, a[1] + 0.07, c[0], 0.25, c[1] + 0.07, c[0], 1.05, c[1] + 0.07, a[0], 1.05, a[1] + 0.07);
      // (read from the track, the south, looking north: east is on the right, so u runs with x)
      const flip = a[0] > c[0];
      uv.push(flip ? 1 : 0, v0, flip ? 0 : 1, v0, flip ? 0 : 1, v1, flip ? 1 : 0, v1);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    if (idx.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, lit(new THREE.MeshBasicMaterial({ map: bannerTex(), side: THREE.DoubleSide }), 0.9, 0.8));
      m.name = 'riverside banners';
      m.matrixAutoUpdate = false;
      group.add(m);
    }
  }
  // The stand's fans: bobbing figures in their seats, in the club's and the teams' colours
  const spots = standFans2(low);
  const fans = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.16, 0.28, 2, 8), toon('#ffffff', { name: 'riverside fans' }), spots.length);
  const cols = ['#2aabee', '#ff4fa3', '#ffd23f', '#f3f2f7', '#1fbf6b', '#ff8a3d'].map((c) => new THREE.Color(c));
  const m4 = new THREE.Matrix4();
  const paint = (t: number | null) => {
    spots.forEach((f, i) => fans.setMatrixAt(i, m4.makeTranslation(f.x, f.y + (t === null ? 0 : Math.max(0, Math.sin(t * 3 + i * 1.7)) * 0.07), f.z)));
    fans.instanceMatrix.needsUpdate = true;
  };
  spots.forEach((f, i) => fans.setColorAt(i, cols[f.c % cols.length]));
  fans.castShadow = true;
  fans.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  paint(null);
  fans.computeBoundingSphere();
  group.add(fans);
  return paint;
}

/** Black and white squares for the chequered flag */
const chequerTex = () =>
  canvasTex(64, 64, (c, w, h) => {
    for (let y = 0; y < h; y += 16)
      for (let x = 0; x < w; x += 16) {
        c.fillStyle = ((x + y) / 16) % 2 ? '#1a1830' : '#e8e6f0';
        c.fillRect(x, y, 16, 16);
      }
  });

/**
 * Night racing and the way round (Phase 5), on the main thread: the floodlights' lamps (one instanced mesh, six lamps
 * a head, dim by day and bright at night; in a night race's countdown they come on one after another round the lap and
 * flash together as the lights go out: kartside2.ts `lightShow()`, simply on under reduced motion), and each way
 * round's boards (chevron boards round the outside of the bends, braking markers into the hard ones), the raced way's
 * shown (`KART_VIEW.course2`)
 */
function night(group: THREE.Group, tick: ((f: Tick) => void) | null, low: boolean, reduced: boolean) {
  const masts = FLOODS2.map((m, i) => ({ m, share: FLOOD_SHARE2[i] })).filter(({ m }) => !(low && m.trim));
  const panels: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) panels.push(new THREE.BoxGeometry(0.56, 0.44, 0.05).translate(-0.7 + i * 0.7, -0.27 + j * 0.54, 0.115).rotateX(0.45));
  const lamps = new THREE.InstancedMesh(mergeGeometries(panels, false)!, lit(new THREE.MeshBasicMaterial({ color: '#fff4d6', fog: false }), 0.5, 1.3), masts.length);
  lamps.name = 'riverside floodlights';
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const white = new THREE.Color(1, 1, 1);
  const col = new THREE.Color();
  masts.forEach(({ m }, i) => {
    lamps.setMatrixAt(i, m4.compose(new THREE.Vector3(m.x, m.y + FLOOD2.h + FLOOD2.head / 2, m.z), q.setFromAxisAngle(up, m.ry), one));
    lamps.setColorAt(i, white);
  });
  lamps.matrixAutoUpdate = false;
  lamps.computeBoundingSphere();
  group.add(lamps);
  // The boards, a group a way round
  const atlas = lit(new THREE.MeshBasicMaterial({ map: atlasTex(), alphaTest: 0.5, side: THREE.DoubleSide }), 0.95, 1.25);
  const ways = new Map<string, THREE.Group>();
  for (const id of ['riverside', 'riverside-reverse'] as const) {
    const g = new THREE.Group();
    g.name = `karts2-${id}`;
    const posts = new Batch();
    const signs = new Batch();
    const post = (x: number, y: number, z: number, h: number) => posts.box(x - 0.05, y - 0.5, z - 0.05, 0.1, h + 0.5, 0.1, INK);
    for (const bd of BOARDS2[id]) {
      const { x, y, z, tx, tz, nx, nz } = bd;
      if (bd.kind === 'chevron') {
        post(x - tx * 0.5, y, z - tz * 0.5, 1.2);
        post(x + tx * 0.5, y, z + tz * 0.5, 1.2);
        // Facing the track, its arrows pointing this way round (on the right of the track its picture is mirrored)
        const geo = signQuad(x, y + 1.45, z, tx * bd.side, tz * bd.side, 1.3, 0.65, CELL_CHEVRON, false);
        if (bd.side < 0) {
          const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
          for (const [a, c] of [[0, 1], [3, 2]]) {
            const ua = uv.getX(a);
            uv.setX(a, uv.getX(c));
            uv.setX(c, ua);
          }
        }
        signs.add(geo, atlas);
      } else {
        post(x, y, z, 1.2);
        signs.add(signQuad(x, y + 1.5, z, -nx, -nz, 0.7, 0.7, cellMarker(bd.n), false), atlas);
      }
    }
    posts.build(g);
    signs.build(g, { cast: false, receive: false });
    g.visible = false;
    group.add(g);
    ways.set(id, g);
  }
  let shown = '';
  let showing = false;
  const apply = () => {
    if (KART_VIEW.course2 !== shown) {
      shown = KART_VIEW.course2;
      for (const [k, g] of ways) g.visible = k === shown;
    }
    const t = KART_VIEW.show2;
    if (t === null && !showing) return;
    showing = t !== null;
    masts.forEach(({ share }, i) => lamps.setColorAt(i, t === null ? white : col.setScalar(Math.max(0.04, lightShow(t, share, reduced)))));
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  };
  apply();
  tick?.(apply);
}

/**
 * On the main thread: the marshals' flags (kartcrowd.ts `marshalFlags()`, set by the race in KART_VIEW.flags), each
 * post's marshal waving the flag it shows from its track side; none between races, held still under reduced motion
 */
function mainThread(scene: THREE.Scene, tick: ((f: Tick) => void) | null, low: boolean) {
  const group = new THREE.Group();
  group.name = 'kartgrounds2';
  scene.add(group);
  const posts = MARSHALS2.map((m, i) => ({ m, i })).filter(({ m }) => !(low && m.trim));
  const n = posts.length;
  const cloth = new THREE.PlaneGeometry(0.75, 0.5).translate(0.4, 0, 0);
  const solid = new THREE.InstancedMesh(cloth, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, fog: false }), n);
  const chq = new THREE.InstancedMesh(cloth, new THREE.MeshBasicMaterial({ map: chequerTex(), side: THREE.DoubleSide, fog: false }), n);
  const poles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 1.1, 0.04).translate(0, -0.3, 0), toon('#1b1830', { name: 'riverside marshal poles' }), n);
  for (const m of [solid, chq, poles]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.count = 0;
    m.visible = false;
    group.add(m);
  }
  const COLOURS: Record<string, THREE.Color> = { green: new THREE.Color('#1fbf6b'), yellow: new THREE.Color('#ffd23f'), blue: new THREE.Color('#2a6bff') };
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nearPark = nearGate();
  const bobFans = visitors(group, low);
  night(group, tick, low, reduced);
  tick?.(({ t }) => {
    if (!reduced && nearPark(SITE2.x0 + GRAND2.u0, SITE2.z0 + GRAND2.v0, SITE2.x0 + GRAND2.u1, SITE2.z0 + GRAND2.v1)) bobFans(t);
  });
  tick?.(({ t }) => {
    const flags = KART_VIEW.flags2;
    const show = !!flags && nearPark(SITE2.x0, SITE2.z0, SITE2.x1, SITE2.z1);
    for (const m of [solid, chq, poles]) m.visible = show;
    if (!flags || !show) return;
    let [ns, nc, np] = [0, 0, 0];
    for (const { m: mp, i } of posts) {
      const f = flags[i];
      if (!f || f === 'none') continue;
      const h = BOOTH2 / 2 + 0.35;
      p.set(mp.x - Math.sin(mp.ry) * mp.side * h, mp.y + 2.55, mp.z - Math.cos(mp.ry) * mp.side * h);
      const swing = reduced ? 0.3 : Math.sin(t * 5.5 + i) * 0.7;
      e.set(0, mp.ry + Math.PI / 2 + swing, reduced ? 0 : Math.sin(t * 11 + i) * 0.12);
      m4.compose(p, q.setFromEuler(e), one);
      if (f === 'chequered') chq.setMatrixAt(nc++, m4);
      else {
        solid.setMatrixAt(ns, m4);
        solid.setColorAt(ns++, COLOURS[f]);
      }
      poles.setMatrixAt(np++, m4);
    }
    solid.count = ns;
    chq.count = nc;
    poles.count = np;
    for (const m of [solid, chq, poles]) m.instanceMatrix.needsUpdate = true;
    if (solid.instanceColor) solid.instanceColor.needsUpdate = true;
  });
}

/** Worn patches on the earth: uneven blobs, the same every time (a fixed scatter over the site) */
function earthPatches(b: Batch) {
  let seed = 7411;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let n = 0; n < 70; n++) {
    const [cx, cz, r] = [SITE2.x0 + 8 + rnd() * (SITE2.x1 - SITE2.x0 - 16), SITE2.z0 + 8 + rnd() * (SITE2.z1 - SITE2.z0 - 16), 2.5 + rnd() * 5];
    const shape = new THREE.Shape();
    for (let k = 0; k < 9; k++) {
      const [a, q] = [(k / 9) * Math.PI * 2, r * (0.6 + rnd() * 0.5)];
      if (k) shape.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.7);
      else shape.moveTo(Math.cos(a) * q, Math.sin(a) * q * 0.7);
    }
    b.add(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).rotateY(rnd() * Math.PI).translate(cx, LAWN + 0.004, cz), EARTH_DARK);
  }
}

export function register({ low, scene, tick }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  // The venue round it (Phase 4: kartvenue2-3d.ts)
  registerVenue({ low });
  // The ground over the site: packed earth, with darker worn patches (no lawn, the owner's call, 2026-12-12)
  site('riverside lawn', [SITE2.x0, SITE2.z0, SITE2.x1, SITE2.z1], (into) => {
    const b = new Batch();
    flatRect(b, SITE2.x0 + 0.2, SITE2.z0 + 0.2, SITE2.x1 - 0.2, SITE2.z1 - 0.2, LAWN, EARTH, 25);
    earthPatches(b);
    b.build(into, { cast: false, receive: true });
  });
  // The hill and the west bank, in squares of the site
  const SQ = 25;
  for (let u0 = 0; u0 < SITE2.x1 - SITE2.x0; u0 += SQ)
    for (let v0 = 0; v0 < SITE2.z1 - SITE2.z0; v0 += SQ) {
      site(`riverside hill ${u0} ${v0}`, [SITE2.x0 + u0, SITE2.z0 + v0, SITE2.x0 + u0 + SQ, SITE2.z0 + v0 + SQ], (into) => {
        const b = new Batch();
        hillPiece(b, u0, v0, SQ, low);
        b.build(into, { cast: false, receive: true });
      });
    }
  // The track in pieces round the lap (the run-off, the asphalt, the tunnel and cuttings, the barriers)
  const all = runs(() => true)[0];
  for (const part of pieces(all, 60)) {
    site(`riverside track ${part[0]}`, runRect(part, CLEAR2 + 1.5), (into) => {
      const b = new Batch();
      for (const r of runs((i) => part.includes(i) && i !== part[part.length - 1] && !tunnel(i))) for (const p of pieces(r)) runoff(b, p);
      asphalt(b, part);
      for (const r of runs((i) => part.includes(i) && i !== part[part.length - 1] && cut(i))) cuttingRun(b, r);
      barriers(b, low, part);
      b.build(into);
    });
  }
  site('riverside tunnel', runRect(runs(tunnel).flat(), ROOF_SPAN + 2), (into) => {
    const b = new Batch();
    for (const r of runs(tunnel)) tunnelRun(b, r, low);
    b.build(into);
  });
  const c = RIVER_COURSES.riverside;
  const sf = frame(c, c.start);
  site('riverside start', [sf.x - 26, sf.z - 8, sf.x + 8, sf.z + 8], (into) => {
    const b = new Batch();
    start(b, low);
    b.build(into);
  });
  site('riverside pit lane', [Math.min(...PIT2_LANE.x) - 2, Math.min(...PIT2_LANE.z) - 2, Math.max(...PIT2_LANE.x) + 2, Math.max(...PIT2_LANE.z) + 2], (into) => {
    const b = new Batch();
    pitLane(b);
    b.build(into, { cast: false, receive: true });
  });
  site('riverside catch fence', [SITE2.x0, SITE2.z0, SITE2.x1, SITE2.z0 + 40], (into) => {
    const b = new Batch();
    const fxb = new Batch();
    catchFence(b, fxb);
    b.build(into);
    buildFx(fxb, into);
  });
  // The marshal posts, in quarters of the site (kartside2.ts), and their flags
  const [mx, mz] = [(SITE2.x0 + SITE2.x1) / 2, (SITE2.z0 + SITE2.z1) / 2];
  for (const [i, r] of ([[SITE2.x0, SITE2.z0, mx, mz], [mx, SITE2.z0, SITE2.x1, mz], [SITE2.x0, mz, mx, SITE2.z1], [mx, mz, SITE2.x1, SITE2.z1]] as [number, number, number, number][]).entries())
    site(`riverside marshals ${i}`, r, (into) => {
      const b = new Batch();
      marshalPosts(b, low, (x, z) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3]);
      floodlights(b, low, (x, z) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3]);
      b.build(into);
    });
  if (scene) mainThread(scene, tick ?? null, low);
}

/** (for the tests: the drawn tunnel's samples, and the cutting's half width the drawing leaves at the road's level) */
export const DRAWN = { tunnel: runs(tunnel).flat().length, cuttingHalf: CUTTING_HALF, points: CIRCUIT2.x.length };

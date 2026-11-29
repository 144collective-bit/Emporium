/*
 * South of The Trenches drawn (docs/south-plan.md Phase 1b; the data is south.ts and endswood.ts), a district loaded as
 * you approach (districts.ts `LAZY_DISTRICTS` id `south`), as sites (tilework.ts): its streets (asphalt following
 * their curves, a dashed centre line down the main roads and links, the turning circles), the Circus's island, the
 * footpaths out of every close and their bollards, the brook between its banks and its bridge, the hedges round the
 * fields, the rec ground's grass, St Aldwyn's churchyard, Degen's compound on its paved plot (home3d.ts) and Lot 9's
 * tunnel under the ring road (tunnel3d.ts). Its blocks' slabs are world.ts's (the street plan's), its lamps are placed
 * at the boot (index.ts, endswood.ts `ENDS_LAMPS`).
 */
import * as THREE from 'three';
import type { Tick } from './world';
import { SLAB, holedPoly } from './world';
import { Batch, PAL, fx, glowMat, lit, toon } from './kit';
import { site } from './tilework';
import { dashes, pieces, ribbon, unit } from './roads3d';
import { COVER, KERB, PLANT, ROAD, STONE, VERGE } from './palette';
import { BRIDGES, BROOK, BROOK_HALF, BULB, CHURCHYARD, CIRCUS, FOOTPATHS, PATH_HALF, REC, SOUTH_CROSSINGS, SOUTH_STREETS, type Pt } from './south';
import { BOLLARD, PATH_BOLLARDS } from './endswood';
import { FIELD_GATES, GATE_W, HEDGE_RUNS } from './fieldhedges';
import { lengthOf, sliceLine } from './streetfaces';
import { PLOT } from './endsfar';
import { addCurtains, denCharts, firepitFlames, houseLights, registerHome, trophyWall } from './home3d';
import { HOME, HOME_POOLS, STAIR } from './home';
import { registerTunnel } from './tunnel3d';
import { registerCircus } from './circus3d';
import { registerUnderpasses } from './underpass3d';
import { registerLine } from './line3d';
import { PLAZA } from './circus';
import { SLAB_CUTS } from './underpasses';
import { boundsOf, disc } from './holes';

export const SELF = import.meta.url;

type Rect = [number, number, number, number];

/** The asphalt, level with the city's other district streets; the Circus's a hair over the spokes where they meet */
const Y = 0.031;
const RING_Y = 0.034;
const LINE_Y = 0.041;
/** On a block: over the slab's top, and what lies over that */
const ON = SLAB + 0.006;
const OVER = ON + 0.006;
/** On the open ground (the brook's banks, the rec ground) */
const GROUND = 0.02;
/** The brook's banks and water, a little higher still (the valley's mesh) */
const BROOK_Y = 0.12;

const ASPHALT = toon(ROAD.asphalt);
const LINE = toon(ROAD.line);
const PATH = toon(STONE.path);
const POST = toon(STONE.kerb);
const KERB_GRIT = toon(KERB.grit);
const ISLAND = toon(COVER.planted);
const WATER = toon('#2c4f6e');
const BANKS = toon(COVER.bank);
const HEDGE = toon(VERGE.hedge);
const HEDGE_TOP = toon(VERGE.hedgeTop);
const GATE = toon('#a08060');
const GATE_POST = toon('#6b4a32');
const SHRUB = toon(PLANT.shrub);
const REC_GRASS = toon(COVER.lawn);
const YARD_GRASS = toon(COVER.wornLawn);
/** Degen's yard (docs/garden-plan.md Phase 1, resort luxe): pale stone panels, the bands between them darker */
const PAVING = toon(STONE.path);
const PAVING_DARK = toon(STONE.edge);

const rectOf = (pts: Pt[], pad: number): Rect => [Math.min(...pts.map((p) => p[0])) - pad, Math.min(...pts.map((p) => p[1])) - pad, Math.max(...pts.map((p) => p[0])) + pad, Math.max(...pts.map((p) => p[1])) + pad];
/** A flat outline at y, facing up */
function flatPoly(b: Batch, poly: Pt[], y: number, m: THREE.Material) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** A box along a segment a to c, `w` across, from y0 to y1 */
function wallBox(b: Batch, a: Pt, c: Pt, w: number, y0: number, y1: number, m: THREE.Material) {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  if (l < 1e-3) return;
  b.add(
    new THREE.BoxGeometry(l, y1 - y0, w)
      .rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0]))
      .translate((a[0] + c[0]) / 2, (y0 + y1) / 2, (a[1] + c[1]) / 2),
    m
  );
}
/** A rect cut into pieces no longer than about `most` either way */
function cutRect([x0, z0, x1, z1]: Rect, most = 13): Rect[] {
  const [nx, nz] = [Math.max(1, Math.ceil((x1 - x0) / most)), Math.max(1, Math.ceil((z1 - z0) / most))];
  const out: Rect[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push([x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz, x0 + ((x1 - x0) * (i + 1)) / nx, z0 + ((z1 - z0) * (j + 1)) / nz]);
  return out;
}

/** The streets: asphalt along each, a dashed centre line down the main roads and links, the turning circles */
function registerStreets(low: boolean) {
  const crossings = SOUTH_CROSSINGS.map((c) => c.at);
  const nearCrossing = (x: number, z: number, r: number) => crossings.some((c) => Math.hypot(c[0] - x, c[1] - z) < r);
  for (const s of SOUTH_STREETS) {
    const lined = !s.loop && (s.kind === 'main' || s.kind === 'link');
    const y = s.loop ? RING_Y : Y;
    pieces(s.pts, s.half + 0.5).forEach((pc, k) =>
      site(`south street ${s.id} ${k}`, pc.rect, (into) => {
        const b = new Batch();
        b.add(ribbon(pc.pts, -s.half, s.half, () => y), ASPHALT);
        if (lined) {
          const ds: THREE.Matrix4[] = [];
          dashes(ds, pc.pts, 0, 1.6, 1.2, 0.09, () => LINE_Y, (x, z) => nearCrossing(x, z, s.half + 4));
          b.instances(unit, LINE, ds);
        }
        b.build(into, { cast: false, receive: true });
      })
    );
    if (s.bulb) {
      const e = s.pts[s.pts.length - 1];
      site(`south bulb ${s.id}`, [e[0] - BULB - 1, e[1] - BULB - 1, e[0] + BULB + 1, e[1] + BULB + 1], (into) => {
        const b = new Batch();
        b.add(new THREE.CircleGeometry(BULB, low ? 20 : 32).rotateX(-Math.PI / 2).translate(e[0], Y + 0.002, e[1]), ASPHALT);
        b.build(into, { cast: false, receive: true });
      });
    }
  }
  // Each junction's mouth filled: where two curved streets meet, the gap between their ribbons' edges is asphalt too (a
  // disc under them; the blocks' slabs stand over its rim)
  for (const [i, c] of SOUTH_CROSSINGS.entries()) {
    // (as far as the kerbs' corners reach at a sharpish junction, short of showing on open ground beyond)
    const r = c.streets.includes('south-circus') ? 6.2 : 4.4;
    site(`south junction ${i}`, [c.at[0] - r - 0.5, c.at[1] - r - 0.5, c.at[0] + r + 0.5, c.at[1] + r + 0.5], (into) => {
      const b = new Batch();
      // (by the Circus or an underpass, their cuttings cut out of it: circus.ts, underpasses.ts)
      const round = disc(c.at[0], c.at[1], r, low ? 16 : 24);
      const cuts = SLAB_CUTS.filter((h) => {
        const [x0, z0, x1, z1] = boundsOf(h);
        return x0 < c.at[0] + r && x1 > c.at[0] - r && z0 < c.at[1] + r && z1 > c.at[1] - r;
      });
      b.add(cuts.length ? holedPoly(round, Y - 0.003, cuts) : new THREE.CircleGeometry(r, low ? 16 : 24).rotateX(-Math.PI / 2).translate(c.at[0], Y - 0.003, c.at[1]), ASPHALT);
      b.build(into, { cast: false, receive: true });
    });
  }
  // The Circus's island: a kerb round a planted ring round the sunken plaza (circus.ts; the plaza, its rim and the
  // subways are circus3d.ts's)
  const r = CIRCUS.r - CIRCUS.half;
  const inner = PLAZA.r + PLAZA.wall + 0.08;
  site('south circus island', [CIRCUS.x - r - 1, CIRCUS.z - r - 1, CIRCUS.x + r + 1, CIRCUS.z + r + 1], (into) => {
    const b = new Batch();
    b.add(new THREE.CylinderGeometry(r, r, SLAB, low ? 24 : 40, 1, true).translate(CIRCUS.x, SLAB / 2, CIRCUS.z), KERB_GRIT);
    b.add(new THREE.RingGeometry(r - 0.3, r, low ? 24 : 40, 1).rotateX(-Math.PI / 2).translate(CIRCUS.x, SLAB + 0.002, CIRCUS.z), KERB_GRIT);
    b.add(new THREE.RingGeometry(inner, r - 0.3, low ? 24 : 40, 1).rotateX(-Math.PI / 2).translate(CIRCUS.x, SLAB + 0.005, CIRCUS.z), ISLAND);
    b.detail(() => {
      if (low) return;
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2 + 0.2;
        const rr = (inner + r - 0.3) / 2;
        b.add(new THREE.SphereGeometry(0.42 + (k % 3) * 0.08, 8, 6).scale(1, 0.7, 1).translate(CIRCUS.x + Math.cos(a) * rr, SLAB + 0.2, CIRCUS.z + Math.sin(a) * rr), SHRUB);
      }
    });
    b.build(into, { cast: true, receive: true });
  });
  registerCircus(low);
  registerUnderpasses();
  registerLine(low);
}

/** The footpaths out of the closes (paved, over the blocks they cross) and the bollards at their ends */
function registerFootpaths(low: boolean) {
  for (const f of FOOTPATHS) {
    // (straight, or bent round a house: docs/village-plan.md)
    const l = lengthOf(f.pts);
    const own = SOUTH_STREETS.find((s) => s.id === f.from);
    const tunnel = f.id.endsWith('tunnel-path');
    // (from its turning circle's kerb, or its street's, to the far street's kerb: what's between is the blocks')
    const from = tunnel ? 0 : own?.bulb && !own.id.endsWith('underhill') ? BULB : (own?.half ?? 1.7);
    const to = l - 1.7;
    if (to - from < 0.5) continue;
    const line = sliceLine(f.pts, from, to);
    site(`south path ${f.id}`, rectOf(line, PATH_HALF + 0.5), (into) => {
      const b = new Batch();
      b.add(ribbon(line, -PATH_HALF, PATH_HALF, () => (tunnel ? Y + 0.004 : OVER)), PATH);
      b.build(into, { cast: false, receive: true });
    });
  }
  const posts: THREE.Matrix4[] = PATH_BOLLARDS.map(([x, z]) => new THREE.Matrix4().compose(new THREE.Vector3(x, SLAB + BOLLARD.h / 2, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)));
  const post = new THREE.CylinderGeometry(BOLLARD.r, BOLLARD.r, BOLLARD.h, low ? 6 : 10);
  // (in a site a run of a few: near each other's ends)
  for (let i = 0; i < posts.length; i += 8) {
    const run = PATH_BOLLARDS.slice(i, i + 8);
    site(`south bollards ${i}`, rectOf(run, 1), (into) => {
      const b = new Batch();
      // (near only: a post a few hands high is lost at a distance)
      b.detail(() => b.instances(post, POST, posts.slice(i, i + 8)));
      b.build(into, { cast: true, receive: true });
    });
  }
}

/** The brook between its banks, and its bridge where Southfold Lane crosses */
function registerBrook() {
  pieces(BROOK, BROOK_HALF + 1.8).forEach((pc, k) =>
    site(`south brook ${k}`, pc.rect, (into) => {
      const b = new Batch();
      // (a little over the ground: in the valley the ground's mesh is a hair over the curve it follows, kit.ts LIFT_EDGE)
      b.add(ribbon(pc.pts, -BROOK_HALF - 1.4, BROOK_HALF + 1.4, () => BROOK_Y), BANKS);
      b.add(ribbon(pc.pts, -BROOK_HALF, BROOK_HALF, () => BROOK_Y + 0.006), WATER);
      b.build(into, { cast: false, receive: true });
    })
  );
  for (const [i, br] of BRIDGES.entries()) {
    const s = SOUTH_STREETS.find((q) => q.id === br.street)!;
    const k = s.pts.findIndex((p) => p[0] === br.at[0] && p[1] === br.at[1]);
    const [a, c] = [s.pts[Math.max(0, k - 3)], s.pts[Math.min(s.pts.length - 1, k + 3)]];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const [nx, nz] = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
    site(`south bridge ${i}`, rectOf([a, c], s.half + 2), (into) => {
      const b = new Batch();
      for (const side of [-1, 1]) {
        const off = s.half + 0.45;
        const [p, q]: [Pt, Pt] = [
          [a[0] + nx * off * side, a[1] + nz * off * side],
          [c[0] + nx * off * side, c[1] + nz * off * side],
        ];
        wallBox(b, p, q, 0.3, 0, 0.75, KERB_GRIT);
        wallBox(b, p, q, 0.38, 0.75, 0.82, POST);
      }
      b.build(into, { cast: true, receive: true });
    });
  }
}

/** The hedges along the old field lines and the ones closing their fields (fieldhedges.ts, the loop's J8b: a clipped
 * hedge, its top a shade lighter), gapped for the field gates */
function registerHedges(low: boolean) {
  for (const [h, hedge] of HEDGE_RUNS.entries())
    pieces(hedge, 1.5).forEach((pc, k) =>
      site(`south hedge ${h} ${k}`, pc.rect, (into) => {
        const b = new Batch();
        for (let i = 1; i < pc.pts.length; i++) {
          const [a, c] = [pc.pts[i - 1], pc.pts[i]];
          // (each length a little longer, so they meet round a bend; a gap now and then where the field gate is)
          const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
          const [ux, uz] = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
          const [p, q]: [Pt, Pt] = [
            [a[0] - ux * 0.2, a[1] - uz * 0.2],
            [c[0] + ux * 0.2, c[1] + uz * 0.2],
          ];
          const tall = 1.0 + 0.15 * Math.sin(a[0] * 0.7 + a[1] * 0.3);
          wallBox(b, p, q, 0.9, 0, tall, HEDGE);
          if (!low) wallBox(b, p, q, 0.7, tall, tall + 0.08, HEDGE_TOP);
        }
        b.build(into, { cast: true, receive: true });
      })
    );
  // The field gates: two posts and a five-bar gate shut across the gap, its brace near (not on phones)
  site('south field gates', [-440, 300, -250, 490], (into) => {
    const b = new Batch();
    for (const g of FIELD_GATES) {
      const h = GATE_W / 2;
      const [p, q]: [Pt, Pt] = [
        [g.at[0] - g.u[0] * h, g.at[1] - g.u[1] * h],
        [g.at[0] + g.u[0] * h, g.at[1] + g.u[1] * h],
      ];
      for (const e of [p, q]) wallBox(b, [e[0] - g.u[0] * 0.1, e[1] - g.u[1] * 0.1], [e[0] + g.u[0] * 0.1, e[1] + g.u[1] * 0.1], 0.2, 0, 1.35, GATE_POST);
      const [p1, q1]: [Pt, Pt] = [
        [p[0] + g.u[0] * 0.12, p[1] + g.u[1] * 0.12],
        [q[0] - g.u[0] * 0.12, q[1] - g.u[1] * 0.12],
      ];
      for (let k = 0; k < 5; k++) wallBox(b, p1, q1, 0.05, 0.25 + k * 0.22, 0.32 + k * 0.22, GATE);
      if (!low)
        b.detail(() => {
          // (its uprights at each end and its diagonal brace, on the field side of the bars)
          for (const e of [p1, q1]) wallBox(b, [e[0] - g.u[0] * 0.05, e[1] - g.u[1] * 0.05], [e[0] + g.u[0] * 0.05, e[1] + g.u[1] * 0.05], 0.07, 0.2, 1.21, GATE);
          const l = Math.hypot(q1[0] - p1[0], q1[1] - p1[1]);
          const n: Pt = [-g.u[1] * 0.05, g.u[0] * 0.05];
          b.add(
            new THREE.BoxGeometry(Math.hypot(l, 0.85), 0.06, 0.04)
              .rotateZ(Math.atan2(0.85, l))
              .rotateY(-Math.atan2(g.u[1], g.u[0]))
              .translate((p1[0] + q1[0]) / 2 + n[0], 0.71, (p1[1] + q1[1]) / 2 + n[1]),
            GATE
          );
        });
    }
    b.build(into, { cast: true, receive: true });
  });
}

/** The rec ground's mown grass by the brook, St Aldwyn's churchyard's on its hill (what stands on them is Phase 3's) */
function registerGreens() {
  site('south rec', rectOf(REC, 1), (into) => {
    const b = new Batch();
    flatPoly(b, REC, GROUND + 0.004, REC_GRASS);
    b.build(into, { cast: false, receive: true });
  });
  site('south churchyard', rectOf(CHURCHYARD, 1), (into) => {
    const b = new Batch();
    flatPoly(b, CHURCHYARD, OVER, YARD_GRASS);
    b.build(into, { cast: false, receive: true });
  });
}

/** A rect but for the stair's well in Degen's house, where the den's steps go down under the room's floor (docs/house-plan.md Phase 3) */
function besideWell(r: Rect): Rect[] {
  const [a0, c0, a1, c1] = STAIR.well;
  if (r[0] >= a1 || r[2] <= a0 || r[1] >= c1 || r[3] <= c0) return [r];
  return ([
    [r[0], r[1], r[2], c0],
    [r[0], c1, r[2], r[3]],
    [r[0], Math.max(r[1], c0), a0, Math.min(r[3], c1)],
    [a1, Math.max(r[1], c0), r[2], Math.min(r[3], c1)],
  ] as Rect[]).filter((q) => q[2] - q[0] > 1e-6 && q[3] - q[1] > 1e-6);
}

/** Where the yard's grid of bands falls (m apart) and how wide a band is (docs/garden-plan.md Phase 1) */
const GRID = 2.4;
const BAND = 0.2;
/** The dark border inside the wall, and the band under each of the drive's lit lines */
const BORDER = 0.35;
const FRAME = 0.34;

/**
 * The yard's pattern (docs/garden-plan.md Phase 1): the pale panels framed by darker bands, a grid GRID apart (a row of
 * panels centred on the drive's line, from the gates), a border inside the wall and a band under each of the drive's
 * lit lines (home3d.ts `showpiece()`), so the drive reads framed from the gates to the garage
 */
export function yardBands(): Rect[] {
  const [ix0, iz0, ix1, iz1] = HOME.inner;
  const ax = (HOME.gates.z0 + HOME.gates.z1) / 2;
  const out: Rect[] = [];
  for (let z = ax - GRID / 2 - Math.floor((ax - iz0) / GRID) * GRID; z < iz1 - BORDER; z += GRID) if (z > iz0 + BORDER) out.push([ix0, z - BAND / 2, ix1, z + BAND / 2]);
  for (let x = ix1 - GRID; x > ix0 + BORDER; x -= GRID) out.push([x - BAND / 2, iz0, x + BAND / 2, iz1]);
  out.push([ix0, iz0, ix1, iz0 + BORDER], [ix0, iz1 - BORDER, ix1, iz1], [ix0, iz0, ix0 + BORDER, iz1], [ix1 - BORDER, iz0, ix1, iz1]);
  out.push([HOME.garage[2], ax - 3.3 - FRAME / 2, ix1, ax - 3.3 + FRAME / 2], [HOME.house[0] + 0.6, ax + 3.6 - FRAME / 2, ix1 - 3, ax + 3.6 + FRAME / 2]);
  return out;
}

/** Degen's compound's plot: pale stone paving framed by darker bands (`yardBands()`), open over his stair's well; its wall, gates and buildings are home3d.ts's */
function registerPlot() {
  const quad = (b: Batch, [x0, z0, x1, z1]: Rect, y: number, m: THREE.Material) => flatPoly(b, [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], y, m);
  const bands = yardBands();
  cutRect(PLOT, 13).forEach((p, j) =>
    site(`south plot ${j}`, [p[0] - 0.5, p[1] - 0.5, p[2] + 0.5, p[3] + 0.5], (into) => {
      const b = new Batch();
      for (const r of besideWell(p)) quad(b, r, ON, PAVING);
      // (at every distance: the pattern is what reads from the terrace and from high; a few quads a site)
      for (const r of bands) {
        const c: Rect = [Math.max(r[0], p[0]), Math.max(r[1], p[1]), Math.min(r[2], p[2]), Math.min(r[3], p[3])];
        if (c[2] - c[0] > 1e-6 && c[3] - c[1] > 1e-6) for (const q of besideWell(c)) quad(b, q, OVER, PAVING_DARK);
      }
      b.build(into, { cast: false, receive: true });
    })
  );
}

export function register({ low, scene, tick }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  registerStreets(low);
  registerFootpaths(low);
  registerBrook();
  registerHedges(low);
  registerGreens();
  registerPlot();
  // Degen's compound on its plot (home.ts, home3d.ts: docs/ends-far-west-plan.md Phase 2)
  registerHome(low);
  // Lot 9's tunnel under the ring road, its mouth on Underhill Lane
  registerTunnel(low);
  // The compound's pools of light at night (home.ts `HOME_POOLS`): flat glows on the main thread, dark by day (as the
  // lamps' pools), one instanced mesh in the FX layer
  if (!scene) return;
  const flatQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), lit(glowMat(PAL.warm, 1), 0, 0.24), HOME_POOLS.length);
  const [m4, v, sv] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()];
  HOME_POOLS.forEach(([x, z, size], i) => pools.setMatrixAt(i, m4.compose(v.set(x, SLAB + 0.04, z), flatQ, sv.setScalar(size))));
  pools.frustumCulled = false;
  pools.name = 'home-pools';
  scene.add(fx(pools));
  // The room's curtains (docs/spawn-plan.md Phase 2): they move, so they're drawn here rather than in the house's site
  if (tick) addCurtains(scene, tick);
  // The trophy wall in his lounge (docs/compound-plan.md Phase 2): what's on its shelves, from the save, on the main
  // thread (home3d.ts `trophyWall()`, hometrophies.ts)
  trophyWall(scene, low);
  // The trading desk's screens in his basement (docs/compound-plan.md Phase 4): made-up charts, shown only down there
  denCharts(scene, tick, low);
  // The firepit's flames in his garden (docs/garden-plan.md Phase 3): they move, so they're drawn here too, shown only when near
  firepitFlames(scene, tick, low);
  // The house's windows lit at night (docs/compound-plan.md Phase 6: its factory windows, slate glass by day)
  houseLights(scene);
}

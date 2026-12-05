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
import { offsetLine } from './streetplan';
import { COVER, KERB, PLANT, ROAD, STONE, VERGE } from './palette';
import { BRIDGES, BROOK, BROOK_HALF, BULB, CIRCUS, FOOTPATHS, HEDGES, NODED, PATH_HALF, REC, SOUTH_BLOCKS, SOUTH_CROSSINGS, SOUTH_STREETS, lined, lineBreaks, type Pt } from './south';
import { YARD_EDGE } from './churchyard';
import { FIELD_HEDGES } from './fieldhedges';
import { BOLLARD, PATH_BOLLARDS } from './endswood';
import { inside, lengthOf, sliceLine } from './streetfaces';
import { PLOT } from './endsfar';
import { addCurtains, denCharts, denPosters, firepitFlames, homeGlow, homeTellies, homeWardrobe, houseLights, registerHome, trophyWall } from './home3d';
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

/** A disc at y in rings of short faces (a fan at its middle, `rings` rings round it): it follows rolling ground */
function fineDisc(x: number, z: number, r: number, y: number, segs: number, rings: number) {
  const pos: number[] = [];
  const at = (k: number, i: number) => [x + Math.cos((i / segs) * Math.PI * 2) * ((r * k) / rings), y, z - Math.sin((i / segs) * Math.PI * 2) * ((r * k) / rings)];
  for (let i = 0; i < segs; i++) {
    pos.push(x, y, z, ...at(1, i), ...at(1, i + 1));
    for (let k = 1; k < rings; k++) pos.push(...at(k, i), ...at(k + 1, i), ...at(k + 1, i + 1), ...at(k, i), ...at(k + 1, i + 1), ...at(k, i + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
/** A lane's verge: how wide, and its mown, sun-dried grass (the highway's verges' colour) */
const VERGE_W = 1.1;
/** (a few centimetres over the land: a hair over it, the rolling ground stood through the strip in patches) */
const VERGE_UP = 0.03;
const VERGE_GRASS = toon(COVER.dryGrass);
const BLOCK_BOXES = SOUTH_BLOCKS.map((b) => rectOf(b.poly, 0));
/** Is a point on open land: on no block, and clear of every other street's asphalt and its junction's mouth */
function openAt(own: string, p: Pt) {
  if (SOUTH_BLOCKS.some((b, i) => p[0] > BLOCK_BOXES[i][0] && p[0] < BLOCK_BOXES[i][2] && p[1] > BLOCK_BOXES[i][1] && p[1] < BLOCK_BOXES[i][3] && inside(b.poly, p))) return false;
  for (const o of SOUTH_STREETS) {
    if (o.id === own) continue;
    const reach = o.half + VERGE_W + FILLET + 1.2;
    for (let i = 1; i < o.pts.length; i++) {
      const [a, c] = [o.pts[i - 1], o.pts[i]];
      if (Math.min(a[0], c[0]) - reach > p[0] || Math.max(a[0], c[0]) + reach < p[0] || Math.min(a[1], c[1]) - reach > p[1] || Math.max(a[1], c[1]) + reach < p[1]) continue;
      const [vx, vz] = [c[0] - a[0], c[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / (vx * vx + vz * vz || 1)));
      if (Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vz * t) < reach) return false;
    }
  }
  return true;
}
/**
 * A street's verge on one side: how wide it is at each of its line's points (0 where there's a block or another
 * street beside it), tapering to nothing over a few points at each end of a stretch so no strip ends square
 */
const VERGE_WIDTHS = new Map<string, number[]>();
function vergeWidths(own: string, pts: Pt[], half: number, side: number): number[] {
  const key = `${own} ${side}`;
  let w = VERGE_WIDTHS.get(key);
  if (w) return w;
  // (ribbon()'s own sides: the line moved across as it moves it)
  const [near, far] = [offsetLine(pts, side * (half + 0.3)), offsetLine(pts, side * (half + VERGE_W + 0.5))];
  const open = pts.map((_, i) => openAt(own, near[i]) && openAt(own, far[i]));
  w = pts.map(() => 0);
  for (let i = 0; i < pts.length; ) {
    if (!open[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < pts.length && open[j + 1]) j++;
    // (a stretch of five points or more; a street's own end is no taper: the land goes on)
    if (j - i >= 4) for (let k = i; k <= j; k++) w[k] = VERGE_W * Math.min(1, i === 0 ? 1 : (k - i) / 3, j === pts.length - 1 ? 1 : (j - k) / 3);
    i = j + 1;
  }
  VERGE_WIDTHS.set(key, w);
  return w;
}
/** The verge beside one piece of a street (its points `from` on along the street's line), or nothing */
function vergeOf(own: string, pts: Pt[], half: number, side: number, from: number, n: number): THREE.BufferGeometry | null {
  const w = vergeWidths(own, pts, half, side);
  const [inner, one] = [offsetLine(pts, side * (half - 0.05)), offsetLine(pts, side)];
  const outer = (i: number): Pt => [pts[i][0] + (one[i][0] - pts[i][0]) * (half + w[i]), pts[i][1] + (one[i][1] - pts[i][1]) * (half + w[i])];
  const pos: number[] = [];
  const y = GROUND + VERGE_UP;
  for (let i = from; i + 1 < from + n && i + 1 < pts.length; i++) {
    if (w[i] <= 0 && w[i + 1] <= 0) continue;
    const [a, c, d, e] = [inner[i], inner[i + 1], outer(i + 1), outer(i)];
    // (wound to face up, whichever side it's on)
    const quad = side > 0 ? [a, c, d, a, d, e] : [a, d, c, a, e, d];
    const up = (quad[1][1] - quad[0][1]) * (quad[2][0] - quad[0][0]) - (quad[1][0] - quad[0][0]) * (quad[2][1] - quad[0][1]) > 0;
    for (const q of up ? quad : [quad[0], quad[2], quad[1], quad[3], quad[5], quad[4]]) pos.push(q[0], y, q[1]);
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
/** How round a junction's corners are (the fillet's radius), and how far along an arm its way is read */
const FILLET = 2.4;
const ARM = 3;
/**
 * A junction's mouth: a fan from the crossing out to each arm's two edges, the corner between each two arms next to
 * one another rounded by a fillet (an arc touching both their edges). Under the streets' own ribbons, a hair lower.
 */
function mouthOf(at: Pt, streets: string[]): THREE.BufferGeometry | null {
  // The arms: each street's line either way out of the crossing, its way read a few metres along it
  const arms: { a: number; half: number }[] = [];
  for (const id of streets) {
    const s = SOUTH_STREETS.find((q) => q.id === id);
    const pts = NODED[id];
    if (!s || !pts) continue;
    const k = pts.findIndex((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 1e-4);
    if (k < 0) continue;
    for (const dir of [-1, 1]) {
      let j = k + dir;
      if (j < 0 || j >= pts.length) continue;
      while (j + dir >= 0 && j + dir < pts.length && Math.hypot(pts[j][0] - at[0], pts[j][1] - at[1]) < ARM) j += dir;
      arms.push({ a: Math.atan2(pts[j][1] - at[1], pts[j][0] - at[0]), half: s.half });
    }
  }
  if (arms.length < 3) return null;
  arms.sort((p, q) => p.a - q.a);
  const y = Y - 0.003;
  const pos: number[] = [];
  const tri = (p: Pt, q: Pt, t: Pt) => {
    const up = (q[1] - p[1]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[1] - p[1]) > 0;
    for (const w of up ? [p, q, t] : [p, t, q]) pos.push(w[0], y, w[1]);
  };
  for (let i = 0; i < arms.length; i++) {
    const [p, q] = [arms[i], arms[(i + 1) % arms.length]];
    const turn = (q.a - p.a + Math.PI * 2) % (Math.PI * 2) || Math.PI * 2;
    // (two arms straight on from one another, or nearly: no corner between them)
    if (turn > Math.PI - 0.25) continue;
    const [up, uq]: Pt[] = [[Math.cos(p.a), Math.sin(p.a)], [Math.cos(q.a), Math.sin(q.a)]];
    // (p's edge on q's side: its arm's line moved across by its half width)
    const np: Pt = [-up[1], up[0]];
    // The corner where the two edges cross, then the fillet: its tangent points `t` along each edge from the corner
    const sin = Math.sin(turn);
    const dp = (q.half + p.half * Math.cos(turn)) / sin;
    const corner: Pt = [at[0] + np[0] * p.half + up[0] * dp, at[1] + np[1] * p.half + up[1] * dp];
    const t = Math.min(FILLET / Math.tan(turn / 2), 6);
    const rad = t * Math.tan(turn / 2);
    const [tp, tq]: Pt[] = [[corner[0] + up[0] * t, corner[1] + up[1] * t], [corner[0] + uq[0] * t, corner[1] + uq[1] * t]];
    // (the arc's middle: off the corner along the bisector)
    const bis: Pt = [up[0] + uq[0], up[1] + uq[1]];
    const bl = Math.hypot(bis[0], bis[1]) || 1;
    const mid: Pt = [corner[0] + (bis[0] / bl) * (rad / Math.sin(turn / 2)), corner[1] + (bis[1] / bl) * (rad / Math.sin(turn / 2))];
    const [a0, a1] = [Math.atan2(tp[1] - mid[1], tp[0] - mid[0]), Math.atan2(tq[1] - mid[1], tq[0] - mid[0])];
    let sweep = a1 - a0;
    while (sweep > Math.PI) sweep -= Math.PI * 2;
    while (sweep < -Math.PI) sweep += Math.PI * 2;
    const arc: Pt[] = Array.from({ length: 7 }, (_, k): Pt => [mid[0] + Math.cos(a0 + (sweep * k) / 6) * rad, mid[1] + Math.sin(a0 + (sweep * k) / 6) * rad]);
    // (the crossing out to the arc, and the arms' own edges back from its ends to the crossing's)
    for (let k = 1; k < arc.length; k++) tri(at, arc[k - 1], arc[k]);
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

/** The streets: asphalt along each, a dashed centre line down the main roads and links, the turning circles */
function registerStreets(low: boolean) {
  for (const s of SOUTH_STREETS) {
    const line = lined(s);
    // (the line runs through where a side street joins: it breaks only at another lined road and its own ends)
    const breaks = line ? lineBreaks(s.id) : [];
    const nearCrossing = (x: number, z: number, r: number) => breaks.some((c) => Math.hypot(c[0] - x, c[1] - z) < r);
    const y = s.loop ? RING_Y : Y;
    pieces(s.pts, s.half + 0.5).forEach((pc, k) =>
      site(`south street ${s.id} ${k}`, pc.rect, (into) => {
        const b = new Batch();
        // (a lined road's asphalt in two strips meeting down its middle, so its crown stands on the rolling ground where
        // the dashes do: one strip edge to edge ran straight across a dip and buried the centre line in it)
        if (line) for (const [l, r] of [[-s.half, 0], [0, s.half]]) b.add(ribbon(pc.pts, l, r, () => y), ASPHALT);
        else b.add(ribbon(pc.pts, -s.half, s.half, () => y), ASPHALT);
        // (a grass verge along each side with open land beside it, docs/endswood-repair-plan.md Phases 4 and 5: the
        // asphalt ran straight onto the fields with no edge at all)
        if (!s.loop) {
          const from = s.pts.indexOf(pc.pts[0]);
          if (from >= 0)
            for (const side of [-1, 1]) {
              const g = vergeOf(s.id, s.pts, s.half, side, from, pc.pts.length);
              if (g) b.add(g, VERGE_GRASS);
            }
        }
        if (line) {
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
        // (in rings of short faces: one fan of long ones stood under the rolling ground between its corners)
        b.add(fineDisc(e[0], e[1], BULB, Y + 0.002, low ? 20 : 32, 3), ASPHALT);
        b.build(into, { cast: false, receive: true });
      });
    }
  }
  // Each junction's mouth filled: where two streets meet, the gap between their ribbons' edges is asphalt too. By the
  // Circus or an underpass, a disc under them (the estate's paved slabs stand over its rim, their cuttings cut out of
  // it: circus.ts, underpasses.ts). Everywhere else the mouth's own shape (docs/endswood-repair-plan.md Phase 4: on open
  // land the disc showed as a round blob of tarmac at every junction): each corner between two arms rounded by a
  // fillet, so a junction in the fields reads as a junction.
  for (const [i, c] of SOUTH_CROSSINGS.entries()) {
    const onCircus = c.streets.includes('south-circus');
    const r = onCircus ? 6.2 : 4.4;
    const cuts = SLAB_CUTS.filter((h) => {
      const [x0, z0, x1, z1] = boundsOf(h);
      return x0 < c.at[0] + r && x1 > c.at[0] - r && z0 < c.at[1] + r && z1 > c.at[1] - r;
    });
    const mouth = onCircus || cuts.length ? null : mouthOf(c.at, c.streets);
    site(`south junction ${i}`, [c.at[0] - r - 0.5, c.at[1] - r - 0.5, c.at[0] + r + 0.5, c.at[1] + r + 0.5], (into) => {
      const b = new Batch();
      if (mouth) b.add(mouth, ASPHALT);
      else b.add(cuts.length ? holedPoly(disc(c.at[0], c.at[1], r, low ? 16 : 24), Y - 0.003, cuts) : new THREE.CircleGeometry(r, low ? 16 : 24).rotateX(-Math.PI / 2).translate(c.at[0], Y - 0.003, c.at[1]), ASPHALT);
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

/** A stretch of the brook's line cut where a bridge's road crosses it: the runs between the bridges' parapets */
function offBridges(pts: Pt[]): Pt[][] {
  const roads = BRIDGES.map((br) => SOUTH_STREETS.find((q) => q.id === br.street)!);
  const under = (p: Pt) =>
    roads.some((s, k) => Math.hypot(p[0] - BRIDGES[k].at[0], p[1] - BRIDGES[k].at[1]) < 12 && s.pts.some((q, i) => i > 0 && segDist(p, s.pts[i - 1], q) < s.half + 0.5));
  const out: Pt[][] = [];
  let run: Pt[] = [];
  for (const p of pts) {
    if (!under(p)) run.push(p);
    else {
      if (run.length > 1) out.push(run);
      run = [];
    }
  }
  if (run.length > 1) out.push(run);
  return out;
}
const segDist = (p: Pt, a: Pt, c: Pt) => {
  const [vx, vz] = [c[0] - a[0], c[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vz * t);
};
/** The brook between its banks, and its bridge where Southfold Lane crosses */
function registerBrook() {
  pieces(BROOK, BROOK_HALF + 1.8).forEach((pc, k) =>
    site(`south brook ${k}`, pc.rect, (into) => {
      const b = new Batch();
      // (a little over the ground: in the valley the ground's mesh is a hair over the curve it follows, kit.ts LIFT_EDGE.
      // The banks either side of the water, sharing its edges, not under it: one over the other they were lifted
      // onto the ground as different faces and the banks showed through the water in pieces. And not over a bridge:
      // the brook stops at each parapet, where it ran up over the road's bed and across the asphalt:
      // docs/endswood-repair-plan.md Phase 5)
      for (const run of offBridges(pc.pts)) {
        b.add(ribbon(run, -BROOK_HALF - 1.4, -BROOK_HALF, () => BROOK_Y), BANKS);
        b.add(ribbon(run, BROOK_HALF, BROOK_HALF + 1.4, () => BROOK_Y), BANKS);
        b.add(ribbon(run, -BROOK_HALF, BROOK_HALF, () => BROOK_Y), WATER);
      }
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
  // (the old field lines, and since the improvement loop's J8b the hedges joining them into fields: fieldhedges.ts)
  for (const [h, hedge] of [...HEDGES, ...FIELD_HEDGES].entries())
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
}

/** The rec ground's mown grass by the brook, St Aldwyn's churchyard's on its hill (what stands on them is Phase 3's) */
function registerGreens() {
  site('south rec', rectOf(REC, 1), (into) => {
    const b = new Batch();
    flatPoly(b, REC, GROUND + 0.004, REC_GRASS);
    b.build(into, { cast: false, receive: true });
  });
  site('south churchyard', rectOf(YARD_EDGE, 1), (into) => {
    const b = new Batch();
    flatPoly(b, YARD_EDGE, OVER, YARD_GRASS);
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
  // His wardrobe in the dressing room, from his look (docs/house-detail-plan.md Phase 1): shown only up there
  homeWardrobe(scene, tick, low);
  // The trading desk's screens in his basement (docs/compound-plan.md Phase 4): made-up charts, shown only down there
  denCharts(scene, tick, low);
  // The den's posters, project boards and pegboard, and its lights' glow (docs/den-plan.md Phase 1): shown only down there
  denPosters(scene, low);
  homeGlow(scene, low);
  // The tellies in his lounge, bedroom and den, always on (docs/den-plan.md Phase 4): one cartoon, made up
  homeTellies(scene, tick, low);
  // The firepit's flames in his garden (docs/garden-plan.md Phase 3): they move, so they're drawn here too, shown only when near
  firepitFlames(scene, tick, low);
  // The house's windows lit at night (docs/compound-plan.md Phase 6: its factory windows, slate glass by day)
  houseLights(scene);
}

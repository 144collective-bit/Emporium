/*
 * Ironside Works drawn (docs/industry-plan.md Phase 1; the data is industry.ts), a district loaded as you approach
 * (districts.ts `LAZY_DISTRICTS`), as sites (tilework.ts): the streets' asphalt (Ironside Road from the riverside
 * road's edge, its ring, the lanes with a turning head at each one's end), a worn yellow centre line down the road and
 * round the ring, and the footpaths over the yards with their bollards (near only). Worn, like the Docks. The blocks'
 * slabs are the boot's (world.ts), the lamps too (index.ts, `IRON_LAMPS`). And the knoll (ironknoll.ts, Phase 4c): a
 * rough grass mound on the east block's slab, bare earth at its foot, scrub and a few stones on it (near only).
 */
import * as THREE from 'three';
import { Batch, toon } from './kit';
import { site } from './tilework';
import { dashes, unit } from './roads3d';
import { SLAB } from './world';
import type { Tick } from './world';
import { COVER, OUTCROP, PLANT, ROAD, STONE } from './palette';
import { registerPower } from './ironpower3d';
import { registerWater } from './ironwater3d';
import { registerWorks } from './ironworks3d';
import { registerScrap } from './ironscrap3d';
import { registerLife } from './ironlife3d';
import { KNOLL_MOUND, KNOLL_RECT, KNOLL_SCRUB, KNOLL_STONES, domeY, knollPoint, type Mound } from './ironknoll';
import { TIP_BITS, TIP_GULLS, TIP_MOUND } from './ironscrap';
import { BOLLARD, HALF, IRON_BOLLARDS, IRON_CROSSINGS, IRON_LANES, IRON_PATHS, IRON_STREETS, PATH_W, offsetLine, type IronStreet, type Pt, type Rect } from './industry';

export const SELF = import.meta.url;

/** The streets' asphalt, level with the city's other district streets; the ring's a hair over the streets that meet it */
const Y = 0.031;
const RING_Y = 0.034;
const LINE_Y = 0.041;
/** A footpath's top: on the yards' slabs */
const PATH_Y = SLAB + 0.012;
/** Pieces of road no longer than about this (a site each: nothing much longer than a tile) */
const PIECE = 24;
/** A long side's faces no longer than this */
const STEP = 8;
/** The riverside road's half width (rural.ts `RURAL.half`): Ironside Road's asphalt starts at its edge */
const RIVER_ROAD_HALF = 1.7;

const rectOf = (pts: Pt[], pad: number): Rect => [Math.min(...pts.map((p) => p[0])) - pad, Math.min(...pts.map((p) => p[1])) - pad, Math.max(...pts.map((p) => p[0])) + pad, Math.max(...pts.map((p) => p[1])) + pad];

/** Flat faces between two lines' matching points from i0 to i1 (round again past the end if closed), facing up */
function strip(L: Pt[], R: Pt[], i0: number, i1: number, y: number) {
  const pos: number[] = [];
  const tri = (p: Pt, q: Pt, t: Pt) => {
    const up = (q[1] - p[1]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[1] - p[1]) > 0;
    for (const w of up ? [p, q, t] : [p, t, q]) pos.push(w[0], y, w[1]);
  };
  const n = L.length;
  for (let i = i0; i < i1; i++) {
    const [a, b, c, d] = [L[i % n], R[i % n], L[(i + 1) % n], R[(i + 1) % n]];
    const steps = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / STEP));
    const mix = (p: Pt, q: Pt, k: number): Pt => [p[0] + ((q[0] - p[0]) * k) / steps, p[1] + ((q[1] - p[1]) * k) / steps];
    for (let k = 0; k < steps; k++) {
      tri(mix(a, c, k), mix(b, d, k), mix(b, d, k + 1));
      tri(mix(a, c, k), mix(b, d, k + 1), mix(a, c, k + 1));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** A mound's skin (the knoll's, the tip's: ironknoll.ts `mound()`) in four tones, a geometry each: worn grass in the sun, the side in shade, dry grass
 * in one patch on the crown and bare earth at its foot. A face's tone is its place on the mound: the crown's edge
 * wanders, the shade is its north-east side, the earth shows in patches round the foot, so it reads as a rise, never
 * as rings. `lift` over the slab */
function moundSkin(m: Mound, rings: number, seg: number, lift: number) {
  const pos: Record<'dry' | 'lit' | 'shade' | 'bare', number[]> = { dry: [], lit: [], shade: [], bare: [] };
  const at = (r: number, i: number): [number, number, number] => {
    const f = r / rings;
    const [x, z] = m.point((i / seg) * Math.PI * 2, f);
    return [x, SLAB + lift + m.dome(f), z];
  };
  for (let r = 0; r < rings; r++)
    for (let i = 0; i < seg; i++) {
      const [a, f] = [((i + 0.5) / seg) * Math.PI * 2, (r + 0.5) / rings];
      const patch = Math.sin(i * 12.9898 + r * 78.233) * 43758.5453;
      const h = patch - Math.floor(patch);
      const tone = r === rings - 1 && h < 0.62 ? 'bare' : f < 0.4 + 0.12 * Math.sin(3 * a + 1) ? (r > 0 && Math.cos(a - 2.4) > 0.45 ? 'dry' : 'lit') : Math.cos(a + 0.9) > 0.15 + 0.3 * (h - 0.5) ? 'shade' : 'lit';
      // (facing up: going round by the bearing turns x towards z)
      const [p, q, t, u] = [at(r, i), at(r, i + 1), at(r + 1, i), at(r + 1, i + 1)];
      pos[tone].push(...p, ...q, ...t, ...q, ...u, ...t);
    }
  const geo = (v: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  };
  return { dry: geo(pos.dry), lit: geo(pos.lit), shade: geo(pos.shade), bare: geo(pos.bare) };
}
/** A mound's lip: from its skin's edge down to the slab */
function moundLip(m: Mound, seg: number, lift: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const [x, z] = m.point((i / seg) * Math.PI * 2, 1);
    pos.push(x, SLAB + lift, z, x, SLAB + 0.002, z);
    if (i < seg) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 2, i * 2 + 3, i * 2 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** The knoll: grass on its crown, worn grass and weeds down its sides, bare earth showing where it meets the yard */
function knoll(low: boolean) {
  const [dry, lit, shade, bare] = [toon(COVER.dryGrass), toon(COVER.worn), toon(COVER.meadow), toon(COVER.bare)];
  const [shrub, dark, stone, top] = [toon(PLANT.shrubDark), toon(PLANT.hedge), toon(OUTCROP.face), toon(OUTCROP.top)];
  /** Its skin stands this far over the slab all the way out (nothing flush), a lip down to the slab at its edge */
  const LIFT = 0.03;
  site('ironside knoll', KNOLL_RECT, (into) => {
    const b = new Batch();
    const seg = low ? 24 : 32;
    const skin = moundSkin(KNOLL_MOUND, low ? 5 : 8, seg, LIFT);
    b.add(skin.dry, dry);
    b.add(skin.lit, lit);
    b.add(skin.shade, shade);
    b.add(skin.bare, bare);
    b.add(moundLip(KNOLL_MOUND, seg, LIFT), bare);
    b.detail(() => {
      // Scrub in low clumps (a few blobs each) and stones showing through, sat into the slope
      KNOLL_SCRUB.forEach(([a, f, size], i) => {
        const [x, z] = knollPoint(a, f);
        const y = SLAB + LIFT + domeY(f);
        const blob = (dx: number, dz: number, s: number, m: THREE.Material) => b.add(new THREE.DodecahedronGeometry(s, 0).scale(1.15, 0.6, 1).rotateY(a * 3 + dx).translate(x + dx, y + s * 0.3, z + dz), m);
        blob(0, 0, size, i % 3 === 0 ? dark : shrub);
        blob(size * 0.8, size * 0.3, size * 0.62, shrub);
        if (!low) blob(-size * 0.5, size * 0.7, size * 0.5, dark);
      });
      for (const [a, f, size] of KNOLL_STONES) {
        const [x, z] = knollPoint(a, f);
        const y = SLAB + LIFT + domeY(f);
        b.add(new THREE.DodecahedronGeometry(size, 0).scale(1.3, 0.6, 1).rotateY(a * 2).translate(x, y + size * 0.12, z), stone);
        if (!low) b.add(new THREE.DodecahedronGeometry(size * 0.55, 0).scale(1.2, 0.5, 1).rotateY(a).translate(x + size * 0.2, y + size * 0.42, z), top);
      }
    });
    b.build(into, { cast: false, receive: true });
  });
}

/** The tip (ironscrap.ts, Phase 5c): turned earth and dust over a low mound, weeds taking its shaded side, rubbish showing
 * through and gulls stood about on it (near only; they fly in Phase 6) */
function tip(low: boolean) {
  const [earth, dust, weeds, clods] = [toon(COVER.bare), toon(COVER.gravel), toon(COVER.dryGrass), toon(COVER.dirt)];
  const [tyre, drum, rim, panel, feather, grey, bill] = ['#1e1d22', '#3f6f6a', '#8a4a32', '#7f8791', '#eceff2', '#9c98a6', '#e8b422'].map((c) => toon(c));
  const LIFT = 0.03;
  site('ironside tip', TIP_MOUND.rect, (into) => {
    const b = new Batch();
    const seg = low ? 22 : 30;
    const skin = moundSkin(TIP_MOUND, low ? 5 : 8, seg, LIFT);
    b.add(skin.dry, dust);
    b.add(skin.lit, earth);
    b.add(skin.shade, weeds);
    b.add(skin.bare, clods);
    b.add(moundLip(TIP_MOUND, seg, LIFT), clods);
    b.detail(() => {
      for (const [a, f, what] of TIP_BITS) {
        const [x, z] = TIP_MOUND.point(a, f);
        const y = SLAB + LIFT + TIP_MOUND.dome(f);
        const put = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g.rotateY(a * 3).translate(x, y, z), m);
        if (what === 'tyre') put(new THREE.TorusGeometry(0.2, 0.075, low ? 4 : 6, low ? 7 : 10).rotateX(1.2).translate(0, 0.07, 0), tyre);
        else if (what === 'drum') {
          put(new THREE.CylinderGeometry(0.18, 0.18, 0.52, low ? 7 : 10).rotateZ(1.25).translate(0, 0.12, 0), drum);
          if (!low) put(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 10).rotateZ(1.25).translate(0, 0.12, 0), rim);
        } else put(new THREE.BoxGeometry(0.9, 0.04, 0.55).rotateZ(0.32).translate(0, 0.1, 0), panel);
      }
      for (const [a, f, turn] of TIP_GULLS) {
        const [x, z] = TIP_MOUND.point(a, f);
        const y = SLAB + LIFT + TIP_MOUND.dome(f);
        const put = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g.rotateY(turn).translate(x, y, z), m);
        put(new THREE.IcosahedronGeometry(0.1, 0).scale(1.5, 0.85, 0.8).translate(0, 0.16, 0), feather);
        put(new THREE.IcosahedronGeometry(0.055, 0).translate(0.13, 0.25, 0), feather);
        put(new THREE.BoxGeometry(0.2, 0.05, 0.17).rotateZ(0.12).translate(-0.05, 0.21, 0), grey);
        put(new THREE.BoxGeometry(0.06, 0.02, 0.025).translate(0.2, 0.245, 0), bill);
        if (!low) for (const s of [-0.03, 0.03]) put(new THREE.BoxGeometry(0.014, 0.1, 0.014).translate(0.01, 0.05, s), bill);
      }
    });
    b.build(into, { cast: false, receive: true });
  });
}

export function register({ low, scene, tick }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  const asphalt = toon(ROAD.asphalt);
  const yellow = toon(ROAD.yellow);
  const cinder = toon(STONE.edge);
  const post = toon(STONE.kerb);
  const mouths = IRON_CROSSINGS.map((c) => c.at);
  const atMouth = (x: number, z: number) => mouths.some((m) => Math.hypot(m[0] - x, m[1] - z) < HALF + 3.2);

  // The power station inside the ring (ironpower3d.ts, Phase 2)
  registerPower(low);
  // The water works at Tank Lane's end (ironwater3d.ts, Phase 3)
  registerWater(low);
  // The factories and the depot (ironworks3d.ts, Phase 4)
  registerWorks(low);
  // The scrapyard (ironscrap3d.ts, Phase 5)
  registerScrap(low);
  // What moves, the workers and the floodlights (ironlife3d.ts, Phase 6)
  registerLife(low, scene, tick);
  // The knoll the ring bends round (ironknoll.ts, Phase 4c)
  knoll(low);
  // The tip's mound in the south-west corner (ironscrap.ts, Phase 5c)
  tip(low);

  /* ---------- The streets ---------- */
  const street = (s: IronStreet) => {
    const closed = !!s.loop;
    const lane = IRON_LANES.includes(s);
    let line = closed ? s.pts.slice(0, -1) : s.pts.slice();
    // (Ironside Road from the riverside road's edge: that road's own asphalt is the junction; a lane on past its end
    // to its kerb, a turning head)
    if (s.id === 'iron-road') line[0] = [line[0][0] + ((line[1][0] - line[0][0]) * (RIVER_ROAD_HALF - 0.15)) / Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]), line[0][1] + ((line[1][1] - line[0][1]) * (RIVER_ROAD_HALF - 0.15)) / Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1])];
    if (lane) {
      const [a, e] = line;
      const l = Math.hypot(e[0] - a[0], e[1] - a[1]);
      line = [a, [e[0] + ((e[0] - a[0]) * HALF) / l, e[1] + ((e[1] - a[1]) * HALF) / l]];
    }
    const [L, R] = [offsetLine(line, -s.half, closed), offsetLine(line, s.half, closed)];
    const n = line.length;
    const segs = closed ? n : n - 1;
    const y = closed ? RING_Y : Y;
    for (let from = 0; from < segs; ) {
      let to = from;
      for (let len = 0; to < segs && len < PIECE; to++) len += Math.hypot(line[(to + 1) % n][0] - line[to][0], line[(to + 1) % n][1] - line[to][1]);
      const [i0, i1] = [from, to];
      const run: Pt[] = [];
      for (let i = i0; i <= i1; i++) run.push(line[i % n]);
      site(`ironside street ${s.id} ${i0}`, rectOf(run, s.half + 0.6), (into) => {
        const b = new Batch();
        b.add(strip(L, R, i0, i1, y), asphalt);
        // A worn centre line down the road and round the ring: dashes, far apart, none at the junctions
        if (!lane) {
          const ds: THREE.Matrix4[] = [];
          dashes(ds, run, 0, 3.2, 1.2, 0.09, () => LINE_Y, atMouth);
          b.instances(unit, yellow, ds);
        }
        b.build(into, { cast: false, receive: true });
      });
      from = to;
    }
  };
  for (const s of IRON_STREETS) street(s);

  /* ---------- The footpaths and their bollards ---------- */
  for (const f of IRON_PATHS) {
    // (from the kerb, or the lane's turning head, where it leaves a street)
    const pts = f.pts.slice();
    const trim = (i: number, j: number) => {
      const l = Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]);
      pts[i] = [pts[i][0] + ((pts[j][0] - pts[i][0]) * (HALF + 0.02)) / l, pts[i][1] + ((pts[j][1] - pts[i][1]) * (HALF + 0.02)) / l];
    };
    if (mouths.concat(IRON_STREETS.flatMap((s) => s.pts)).some((m) => Math.hypot(m[0] - pts[0][0], m[1] - pts[0][1]) < 1e-6)) trim(0, 1);
    const e = pts.length - 1;
    if (IRON_STREETS.flatMap((s) => s.pts).some((m) => Math.hypot(m[0] - pts[e][0], m[1] - pts[e][1]) < 1e-6)) trim(e, e - 1);
    const [L, R] = [offsetLine(pts, -PATH_W / 2), offsetLine(pts, PATH_W / 2)];
    for (let i = 0; i < pts.length - 1; i++)
      site(`ironside path ${f.id} ${i}`, rectOf([pts[i], pts[i + 1]], PATH_W), (into) => {
        const b = new Batch();
        b.add(strip(L, R, i, i + 1, PATH_Y), cinder);
        b.build(into, { cast: false, receive: true });
      });
  }
  const pole = new THREE.CylinderGeometry(BOLLARD.r, BOLLARD.r, BOLLARD.h, low ? 6 : 10);
  for (let i = 0; i < IRON_BOLLARDS.length; i += 2) {
    const pair = IRON_BOLLARDS.slice(i, i + 2);
    site(`ironside bollards ${i}`, rectOf(pair, 1), (into) => {
      const b = new Batch();
      // (near only: a post a few hands high is lost at a distance)
      b.detail(() =>
        b.instances(
          pole,
          post,
          pair.map(([x, z]) => new THREE.Matrix4().makeTranslation(x, SLAB + BOLLARD.h / 2, z))
        )
      );
      b.build(into, { cast: true, receive: true });
    });
  }
}

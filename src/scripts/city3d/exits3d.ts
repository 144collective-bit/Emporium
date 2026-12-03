/*
 * The motorway's new interchanges drawn (docs/exits-plan.md Phase 4; their data: exits2.ts), behind `?exits=new`
 * (exitswitch.ts) as a district each (districts.ts `exits-<side>`). 4a: the north; 4b: the east (exits-east3d.ts), and
 * the exit-only arrows down every exit lane; 4c and 4d: the south and the west (exits-south3d.ts, exits-west3d.ts).
 * - The ramps: each piece between its points a concrete deck on a pier where it's up, a filled bank where it's low
 *   (as the old ramps' `rampSegs()` do), its asphalt and edge lines, a parapet each side.
 * - The frontage roads at grade: asphalt with its edge lines, a kerb and a sidewalk on the side away from the deck.
 * - The gores: a white wedge where a ramp parts from (or joins) the deck, a crash cushion at the nose.
 * - The signals before each street on the frontage road, and the U-turn lanes under the deck.
 * Nothing here is solid or driven on yet: Phase 6 routes the traffic through it.
 */
import * as THREE from 'three';
import { Batch, toon } from './kit';
import { site } from './tilework';
import { PLAN } from './streetplan';
import { EX2, dirOf, interchanges, sideOf, type Interchange2 } from './exits2';
import { ribbon } from './roads3d';
import { DECK_Y, ringPoint, sGap, wrapS } from './viaduct';
import { ROAD, STONE } from './palette';
import type { Tick } from './world';
import type { Ramp } from './exitstd';

export const SELF = import.meta.url;

type Pt = [number, number];
type Rect = [number, number, number, number];

/** The deck's thickness, the parapets' height and width, how low a ramp's piece is drawn as a filled bank */
const SLAB = 0.45;
const PARAPET = { h: 0.55, w: 0.18 };
const BANK_UNDER = 1.2;
/** Lines and paint a hair over what they're on (nothing flush) */
const UP = 0.012;

const mats = () => ({
  asphalt: toon(ROAD.asphalt),
  line: toon(ROAD.line),
  concrete: toon(STONE.cap),
  kerb: toon(STONE.kerb),
  walk: toon(STONE.path),
  cushion: toon(ROAD.yellow),
  steel: toon('#2b2840'),
  red: toon('#d0343a'),
});
type Mats = ReturnType<typeof mats>;

/** A box from a to b (on the ground plan) at heights ya to yb, `w` across and `h` deep under its top */
function beam(a: Pt, b: Pt, ya: number, yb: number, w: number, h: number): THREE.BufferGeometry {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const g = new THREE.BoxGeometry(len, h, w);
  // (pitched to its climb, then turned along its line)
  g.rotateZ(Math.atan2(yb - ya, len));
  g.rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0]));
  g.translate((a[0] + b[0]) / 2, (ya + yb) / 2 - h / 2, (a[1] + b[1]) / 2);
  return g;
}
/** A point `d` across from p, square to a→b (positive: right of it) */
const across = (a: Pt, b: Pt, p: Pt, d: number): Pt => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d];
};

/** A ramp: piece by piece, its deck (or bank), asphalt, edge lines and parapets, and a pier under each high piece */
function drawRamp(b: Batch, r: Ramp, m: Mats) {
  const half = r.width / 2;
  for (let i = 1; i < r.pts.length; i++) {
    const [a, c] = [r.pts[i - 1], r.pts[i]];
    const [ya, yc] = [r.y[i - 1], r.y[i]];
    const low = Math.max(ya, yc) < BANK_UNDER;
    // The structure: a deck slab, or a bank down to the ground
    b.add(beam(a, c, ya, yc, r.width, low ? Math.max(ya, yc) + 0.05 : SLAB), m.concrete);
    // The asphalt between the parapets, its edge lines
    b.add(beam(a, c, ya + UP, yc + UP, r.width - 2 * PARAPET.w, 0.02), m.asphalt);
    for (const k of [-1, 1]) {
      const off = k * (half - PARAPET.w - 0.15);
      b.add(beam(across(a, c, a, off), across(a, c, c, off), ya + 2 * UP, yc + 2 * UP, 0.1, 0.02), m.line);
      const po = k * (half - PARAPET.w / 2);
      b.add(beam(across(a, c, a, po), across(a, c, c, po), ya + PARAPET.h, yc + PARAPET.h, PARAPET.w, PARAPET.h), m.concrete);
    }
    // A pier under a high piece, at its middle
    if (!low) {
      const mid: Pt = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      const top = (ya + yc) / 2 - SLAB;
      b.add(new THREE.BoxGeometry(0.9, top, 0.9).translate(mid[0], top / 2, mid[1]), m.concrete);
    }
  }
}

/** The frontage roads at grade: asphalt and its edge lines, a kerb and the sidewalk on its far side from the deck */
function drawFrontage(b: Batch, x: Interchange2, m: Mats) {
  for (const f of x.frontage) {
    // (right of its way is away from the deck, whichever carriageway: the inside one runs clockwise, the outside back)
    b.add(ribbon(f.pts, -f.half, f.half, () => UP), m.asphalt);
    for (const off of [-f.half + 0.2, f.half - 0.2]) b.add(ribbon(f.pts, off - 0.05, off + 0.05, () => 2 * UP), m.line);
    // (the lane line between its two lanes, dashed: every other piece)
    for (let i = 1; i < f.pts.length; i += 2) b.add(ribbon([f.pts[i - 1], f.pts[i]], -0.05, 0.05, () => 2 * UP), m.line);
    b.add(ribbon(f.pts, f.half, f.half + 0.2, () => 0.15), m.kerb);
    b.add(ribbon(f.pts, f.half + 0.2, f.half + f.walk, () => 0.14), m.walk);
    // A signal a little before each street: a pole and its head, a red lamp facing the way it runs
    for (const s of f.signals) {
      const i = f.pts.reduce((k, p, j) => (Math.hypot(p[0] - s.at[0], p[1] - s.at[1]) < Math.hypot(f.pts[k][0] - s.at[0], f.pts[k][1] - s.at[1]) ? j : k), 0);
      const [p, q] = [f.pts[Math.max(0, i - 1)], f.pts[Math.min(f.pts.length - 1, i + 1)]];
      const foot = across(p, q, s.at, f.half + 0.6);
      b.add(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6).translate(foot[0], 1.6, foot[1]), m.steel);
      b.add(new THREE.BoxGeometry(0.3, 0.8, 0.3).translate(foot[0], 3.4, foot[1]), m.steel);
      b.add(new THREE.SphereGeometry(0.09, 6, 4).translate(foot[0], 3.65, foot[1]), m.red);
    }
  }
  // The U-turn lanes under the deck: asphalt across from one frontage road to the other
  for (const u of x.uturns) b.add(ribbon(u.pts, -1.7, 1.7, () => UP * 0.5), m.asphalt);
}

/** The gores: a white wedge where each ramp parts from (or joins) the deck, a crash cushion at its nose */
function drawGores(b: Batch, x: Interchange2, m: Mats) {
  for (const g of x.gores) {
    const [n, p, q] = g.wedge;
    const geo = new THREE.BufferGeometry();
    const y = DECK_Y + UP * 2;
    const up = (p[1] - n[1]) * (q[0] - n[0]) - (p[0] - n[0]) * (q[1] - n[1]) > 0;
    const tri = up ? [n, p, q] : [n, q, p];
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((v) => [v[0], y, v[1]]), 3));
    geo.computeVertexNormals();
    b.add(geo, m.line);
    b.add(new THREE.BoxGeometry(0.8, 0.7, 0.8).translate(g.cushion[0], DECK_Y + 0.35, g.cushion[1]), m.cushion);
  }
}

/**
 * The exit-only arrows: painted down the deck's third lane where it's exit-only, every 20 along it after its taper,
 * each a shaft with its head bent out towards the off-ramp (the lane leaves), white on the asphalt
 */
function drawArrows(b: Batch, x: Interchange2, m: Mats) {
  const y = DECK_Y + UP * 2;
  const tri = (p: Pt, q: Pt, t: Pt) => {
    const g = new THREE.BufferGeometry();
    const up = (q[1] - p[1]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[1] - p[1]) > 0;
    g.setAttribute('position', new THREE.Float32BufferAttribute((up ? [p, q, t] : [p, t, q]).flatMap((v) => [v[0], y, v[1]]), 3));
    g.computeVertexNormals();
    b.add(g, m.line);
  };
  for (const t of x.thirdLanes.filter((l) => l.use === 'exit')) {
    const [q, dir] = [sideOf(t.way), dirOf(t.way)];
    const o = q * EX2.thirdLane;
    const len = Math.abs(sGap(t.from, t.to));
    for (let d = t.taper + 6; d < len - 4; d += 20) {
      const s = wrapS(t.from + dir * d);
      // (the shaft along the lane, 3 long; the head at its front, leaning out towards the ramp's side)
      const [a, c] = [ringPoint(wrapS(s - dir * 1.5), o), ringPoint(wrapS(s + dir * 1.5), o)];
      b.add(beam(a, c, y, y, 0.18, 0.005), m.line);
      const tip = ringPoint(wrapS(s + dir * 2.4), o + q * 0.5);
      tri(ringPoint(wrapS(s + dir * 1.3), o - q * 0.45), ringPoint(wrapS(s + dir * 1.3), o + q * 0.75), tip);
    }
  }
}

/** The ground plan's box round some points, grown by `pad` */
const boxOf = (pts: Pt[], pad: number): Rect => [Math.min(...pts.map((p) => p[0])) - pad, Math.min(...pts.map((p) => p[1])) - pad, Math.max(...pts.map((p) => p[0])) + pad, Math.max(...pts.map((p) => p[1])) + pad];

/** Draw one side's interchange: its ramps a site each, its frontage roads, U-turns and signals, its gores */
export function registerInterchange(side: Interchange2['side']) {
  const x = interchanges(PLAN.streets).find((q) => q.side === side)!;
  for (const r of x.ramps)
    site(`exits ${x.id} ${r.id}`, boxOf(r.pts, r.width), (into) => {
      const b = new Batch();
      drawRamp(b, r, mats());
      b.build(into);
    });
  site(`exits ${x.id} frontage`, boxOf([...x.frontage.flatMap((f) => f.pts), ...x.uturns.flatMap((u) => u.pts)], 4), (into) => {
    const b = new Batch();
    drawFrontage(b, x, mats());
    b.build(into, { cast: false, receive: true });
  });
  site(`exits ${x.id} gores`, boxOf(x.gores.flatMap((g) => g.wedge), 2), (into) => {
    const b = new Batch();
    drawGores(b, x, mats());
    b.build(into, { cast: false, receive: true });
  });
  // (the arrows down the exit lanes, near only: thin paint, seen from the deck)
  const lanes = x.thirdLanes.filter((l) => l.use === 'exit').flatMap((l) => [ringPoint(l.from, sideOf(l.way) * EX2.thirdLane), ringPoint(l.to, sideOf(l.way) * EX2.thirdLane)]);
  site(`exits ${x.id} arrows`, boxOf(lanes, 3), (into) => {
    const b = new Batch();
    b.detail(() => drawArrows(b, x, mats()));
    b.build(into, { cast: false, receive: true });
  });
}

/** The district's hook (sitework.ts `DistrictModule`): the north interchange (4a) */
export function register(_opts: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  registerInterchange('north');
}

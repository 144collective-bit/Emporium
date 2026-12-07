/*
 * The allotments done up, drawn (docs/allotments-plan.md; the data in allotdress.ts): the beds' crops, the sheds (the
 * garden kit's, gardenkit3d.ts `shed()`) with their butts and chairs, the chip path, the east end's fence and gate,
 * the compost bays, trough, noticeboard and barrow. In the village's lazy chunk only, drawn into the allotments' site
 * (council3d.ts `drawAllotments()`); the fine pieces near only, the many small ones instanced into the site's batch.
 */
import * as THREE from 'three';
import { Batch, toon } from './kit';
import { addSolids } from './solids';
import { addPeople } from './life';
import { PLANT, SOIL } from './palette';
import { ribbon } from './roads3d';
import { shed } from './gardenkit3d';
import {
  ALLOT_DRESS_SOLIDS,
  ALLOT_IDLE,
  ALLOT_MOVERS,
  BARROW,
  BEDS,
  BED_TOP,
  BED_UP,
  BOARD_H,
  BUTT_H,
  BUTT_R,
  CARDS,
  CHAIR_SEAT,
  CHIP_HALF,
  CHIP_PATH,
  COMPOST,
  COMPOST_H,
  EAST_RUNS,
  GATE_LEAF,
  GATE_POSTS,
  INWARD,
  NOTICEBOARD,
  ON,
  SHEDS,
  TROUGH,
  TROUGH_H,
  at,
  rowsOf,
  type Bed,
  type Spot,
} from './allotdress';
import type { Pt } from './south';

const CROP = toon(PLANT.crop);
const CROP_DARK = toon(PLANT.cropDark);
const FEATHER = toon(PLANT.cropFeather);
const CHIPS = toon(SOIL.chips);
const CLODS = toon(SOIL.clods);
const COMPOST_HEAP = toon(SOIL.garden);
const CANE = toon('#b89b62');
const FLEECE = toon('#e6ece8');
const HOOP = toon('#d4dad6');
const BUTT = toon('#24352b');
const BUTT_LID = toon('#1c2a22');
const GUTTER = toon('#2b2e38');
const TIMBER = toon('#6b4a32');
const BOARDS = toon('#7a5a3c');
const SEAT = toon('#3f6aa8');
const STEEL = toon('#9aa1ad');
const WATER = toon('#3d6e8a');
const FENCE = toon('#6e6a8c');
const CORK = toon('#a97d52');
const FRAME = toon('#2f5d46');
const TRAY = toon('#3f8a5a');
const TYRE = toon('#1e2128');
const CARD_MATS = new Map<string, THREE.Material>();
const cardMat = (c: string) => CARD_MATS.get(c) ?? (CARD_MATS.set(c, toon(c)), CARD_MATS.get(c)!);

/* ---------- Helpers (on the ground: the site lifts them with it) ---------- */

/** A box centred at c, `l` along `dir` and `w` across it, y0 to y1 */
function ob(b: Batch, c: Pt, dir: Pt, l: number, w: number, y0: number, y1: number, m: THREE.Material) {
  if (l < 1e-3 || w < 1e-3) return;
  const g = new THREE.BoxGeometry(l, y1 - y0, w).rotateY(-Math.atan2(dir[1], dir[0])).translate(c[0], (y0 + y1) / 2, c[1]);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** A box from a to c, `w` across */
function along(b: Batch, a: Pt, c: Pt, w: number, y0: number, y1: number, m: THREE.Material) {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  if (l < 1e-3) return;
  ob(b, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], [(c[0] - a[0]) / l, (c[1] - a[1]) / l], l, w, y0, y1, m);
}
/** A bar between two points in space */
function bar(b: Batch, a: THREE.Vector3, c: THREE.Vector3, r: number, m: THREE.Material) {
  const d = c.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 4, 1, true).applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
  );
  g.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2);
  g.deleteAttribute('uv');
  b.add(g, m);
}
const V = (p: Pt, y: number) => new THREE.Vector3(p[0], y, p[1]);
const M4 = (p: Pt, y: number, ry: number, s: number, sy = s) =>
  new THREE.Matrix4().compose(new THREE.Vector3(p[0], y, p[1]), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, sy, s));
const jit = (k: number) => Math.sin(k * 12.9898) * 0.5;

/* ---------- Phase 1: the beds ---------- */

function drawBed(
  b: Batch,
  bed: Bed,
  k: number,
  low: boolean,
  near: {
    clump: THREE.Matrix4[];
    feather: THREE.Matrix4[];
    clod: THREE.Matrix4[];
  },
) {
  const f = bed.frame;
  const v0 = 0.35;
  const v1 = bed.grow;
  if (v1 - v0 < 0.6) return;
  const span = (u: number, w: number, y: number, m: THREE.Material) => along(b, at(f, u, v0), at(f, u, v1), w, BED_TOP - 0.01, BED_TOP + y, m);
  const ry = Math.atan2(f.t[0], f.t[1]);
  switch (bed.crop) {
    case 'greens': {
      // Rows of leafy clumps: a low green ridge at every distance, the clumps on it near
      for (const u of rowsOf(bed, 4)) {
        span(u, 0.26, 0.07, CROP_DARK);
        for (let v = v0 + 0.2, i = 0; v < v1 - 0.1; v += 0.42, i++)
          near.clump.push(M4(at(f, u + jit(k + i) * 0.06, v), BED_TOP + 0.1, ry + i, 0.17 + 0.03 * jit(i + k * 3), 0.13));
      }
      break;
    }
    case 'beans': {
      // Wigwams of canes, the beans climbing them in leafy clumps (not a smooth cone: that read as a little fir)
      for (const u of [0.85, 2.15])
        for (let v = v0 + 0.45, j = 0; v < v1 - 0.3; v += 1.15, j++) {
          const c = at(f, u, v);
          [
            [0.38, 0.27],
            [0.82, 0.23],
            [1.22, 0.17],
          ].forEach(([y, r], i) => {
            const a = (k + j) * 1.7 + i * 2.1;
            const g = new THREE.IcosahedronGeometry(r, 0)
              .scale(1, 0.85, 1)
              .rotateY(a)
              .translate(c[0] + Math.cos(a) * 0.07, BED_TOP + y, c[1] + Math.sin(a) * 0.07);
            g.deleteAttribute('uv');
            b.add(g, i === 1 ? CROP_DARK : CROP);
          });
          if (low) continue;
          b.detail(() => {
            for (let i = 0; i < 4; i++) {
              const a = (i / 4) * Math.PI * 2 + 0.4;
              bar(b, V([c[0] + Math.cos(a) * 0.32, c[1] + Math.sin(a) * 0.32], BED_TOP), V(c, BED_TOP + 1.75), 0.012, CANE);
            }
          });
        }
      break;
    }
    case 'roots': {
      // Earthed-up rows with feathery tops
      for (const u of rowsOf(bed, 5)) {
        span(u, 0.22, 0.05, CLODS);
        span(u, 0.1, 0.12, FEATHER);
        for (let v = v0 + 0.15, i = 0; v < v1 - 0.1; v += 0.3, i++) near.feather.push(M4(at(f, u, v), BED_TOP + 0.13, ry + i * 0.7, 1, 1 + 0.25 * jit(i + k)));
      }
      break;
    }
    case 'netted': {
      // A fleece tunnel on hoops over the brassicas
      const [a, c] = [at(f, f.len / 2, v0), at(f, f.len / 2, v1)];
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const g = new THREE.CylinderGeometry(1.05, 1.05, l, 10, 1, true, -Math.PI / 2, Math.PI)
        .scale(1, 1, 0.55)
        .rotateX(-Math.PI / 2)
        .rotateY(-Math.atan2(f.n[1], f.n[0]) + Math.PI / 2);
      g.translate((a[0] + c[0]) / 2, BED_TOP, (a[1] + c[1]) / 2);
      g.deleteAttribute('uv');
      b.add(g, FLEECE);
      if (low) break;
      b.detail(() => {
        for (let v = v0; v <= v1 + 1e-6; v += (v1 - v0) / 3) {
          const p0 = at(f, f.len / 2 - 1.05, v);
          const p1 = at(f, f.len / 2 + 1.05, v);
          const top = at(f, f.len / 2, v);
          bar(b, V(p0, BED_TOP), V(top, BED_TOP + 0.6), 0.015, HOOP);
          bar(b, V(top, BED_TOP + 0.6), V(p1, BED_TOP), 0.015, HOOP);
        }
      });
      break;
    }
    case 'dug': {
      // Turned soil in clods, a fork left standing in it
      for (const u of rowsOf(bed, 5)) span(u, 0.14, 0.03, CLODS);
      for (let i = 0; i < 14; i++)
        near.clod.push(M4(at(f, 0.3 + ((i * 0.37) % 1) * (f.len - 0.6), v0 + ((i * 0.61) % 1) * (v1 - v0)), BED_TOP + 0.03, i, 0.09 + 0.03 * jit(i + k)));
      if (low) break;
      b.detail(() => {
        const p = at(f, f.len * 0.6, v0 + (v1 - v0) * 0.4);
        bar(b, V(p, BED_TOP - 0.1), V(p, BED_TOP + 0.95), 0.018, TIMBER);
        ob(b, [p[0], p[1]], f.t, 0.18, 0.03, BED_TOP + 0.92, BED_TOP + 0.98, TIMBER);
        ob(b, [p[0], p[1]], f.t, 0.16, 0.02, BED_TOP - 0.12, BED_TOP + 0.04, STEEL);
      });
      break;
    }
  }
}

/* ---------- Phase 2: the sheds ---------- */

function drawSheds(b: Batch, low: boolean) {
  for (const s of SHEDS) {
    // (the garden kit's shed where the flat box stood: council.ts's spot and size, its door to the bed)
    shed(b, s.at, -s.rot, { w: 1.3, d: 1.1, h: 1.5 }, low);
    // Its water butt on a block, a downpipe from the roof's edge into it
    const g = new THREE.CylinderGeometry(BUTT_R, BUTT_R * 0.92, BUTT_H, 10).translate(s.butt[0], BED_UP + 0.15 + BUTT_H / 2, s.butt[1]);
    g.deleteAttribute('uv');
    b.add(g, BUTT);
    ob(b, s.butt, s.frame.t, 0.5, 0.5, ON - 0.01, BED_UP + 0.15, TIMBER);
    if (!low)
      b.detail(() => {
        const lid = new THREE.CylinderGeometry(BUTT_R + 0.02, BUTT_R + 0.02, 0.04, 10).translate(s.butt[0], BED_UP + 0.15 + BUTT_H + 0.02, s.butt[1]);
        lid.deleteAttribute('uv');
        b.add(lid, BUTT_LID);
        const top = at(s.frame, 1.5 + 0.72, s.frame.wid - 0.8 - 0.2);
        bar(b, V(top, 1.66), V(top, BED_UP + 0.15 + BUTT_H + 0.05), 0.025, GUTTER);
        bar(b, V(top, 1.66), V(at(s.frame, 1.5 + 0.72, s.frame.wid - 0.8 + 0.4), 1.66), 0.03, GUTTER);
      });
    // A folding chair before the door, on some
    if (!s.chair) continue;
    const c = s.chair;
    const fwd: Pt = [Math.sin(s.chairRy), Math.cos(s.chairRy)];
    const side: Pt = [fwd[1], -fwd[0]];
    ob(b, c, side, 0.44, 0.4, BED_TOP + CHAIR_SEAT - 0.04, BED_TOP + CHAIR_SEAT, SEAT);
    const back: Pt = [c[0] - fwd[0] * 0.2, c[1] - fwd[1] * 0.2];
    ob(b, back, side, 0.44, 0.04, BED_TOP + CHAIR_SEAT, BED_TOP + CHAIR_SEAT + 0.4, SEAT);
    if (!low)
      b.detail(() => {
        for (const i of [-1, 1]) {
          const fr: Pt = [c[0] + side[0] * 0.2 * i + fwd[0] * 0.18, c[1] + side[1] * 0.2 * i + fwd[1] * 0.18];
          const bk: Pt = [c[0] + side[0] * 0.2 * i - fwd[0] * 0.2, c[1] + side[1] * 0.2 * i - fwd[1] * 0.2];
          bar(b, V(fr, BED_TOP), V(bk, BED_TOP + CHAIR_SEAT), 0.012, STEEL);
          bar(b, V(bk, BED_TOP), V(fr, BED_TOP + CHAIR_SEAT), 0.012, STEEL);
        }
      });
  }
}

/* ---------- Phase 3: the ground and the gate ---------- */

/** A spot's long side's way, and across */
const across = (s: Spot): Pt => [-s.along[1], s.along[0]];
const off = (s: Spot, u: number, v: number): Pt => [s.at[0] + s.along[0] * u + across(s)[0] * v, s.at[1] + s.along[1] * u + across(s)[1] * v];
/** Which way across a spot is in (towards the strip's middle): +1 or -1 */
const inSign = (s: Spot) => (across(s)[0] * INWARD[0] + across(s)[1] * INWARD[1] > 0 ? 1 : -1);

function drawGround(b: Batch, low: boolean) {
  // The chip path, a hair over the lawn
  b.add(
    ribbon(CHIP_PATH, -CHIP_HALF, CHIP_HALF, () => ON + 0.006),
    CHIPS,
  );
  // The east end's fence either side of the gate (posts and a rail, as council3d.ts's), the gate's posts and its leaf
  for (const [a, c] of EAST_RUNS) {
    along(b, a, c, 0.06, 0.95, 1.02, FENCE);
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.max(1, Math.round(l / 2));
    if (!low)
      b.detail(() => {
        for (let i = 0; i <= n; i++) {
          const p: Pt = [a[0] + ((c[0] - a[0]) * i) / n, a[1] + ((c[1] - a[1]) * i) / n];
          along(b, p, [p[0] + 0.01, p[1] + 0.01], 0.08, 0.15, 1.05, FENCE);
        }
      });
  }
  for (const p of GATE_POSTS) ob(b, p, [1, 0], 0.12, 0.12, 0.15, 1.25, TIMBER);
  const [h, e] = GATE_LEAF;
  for (const y of [0.35, 0.95]) along(b, h, e, 0.05, y, y + 0.08, TIMBER);
  along(b, e, [e[0] + 0.01, e[1] + 0.01], 0.06, 0.3, 1.05, TIMBER);
  if (!low) b.detail(() => bar(b, V(h, 0.4), V(e, 0.98), 0.025, TIMBER));

  // The compost bays: a back of boards, four dividers, low fronts; a heap in each
  {
    const s = COMPOST;
    const [L, W] = s.half;
    const k = inSign(s);
    along(b, off(s, -L, -W * k), off(s, L, -W * k), 0.06, ON, ON + COMPOST_H, BOARDS);
    for (let i = 0; i <= 3; i++) {
      const u = -L + (i * 2 * L) / 3;
      along(b, off(s, u, -W * k), off(s, u, W * k), 0.06, ON, ON + COMPOST_H * 0.85, BOARDS);
    }
    for (let i = 0; i < 3; i++) {
      const u = -L + ((i + 0.5) * 2 * L) / 3;
      along(b, off(s, u - L / 3 + 0.05, W * k), off(s, u + L / 3 - 0.05, W * k), 0.05, ON, ON + 0.35, BOARDS);
      const c = off(s, u, 0);
      const g = new THREE.SphereGeometry(0.5, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6 + 0.25 * i, 0.9).translate(c[0], ON, c[1]);
      g.deleteAttribute('uv');
      b.add(g, COMPOST_HEAP);
    }
  }
  // The trough on its legs, its water, and the standpipe with its tap
  {
    const s = TROUGH;
    const [L, W] = s.half;
    ob(b, s.at, s.along, 2 * L, 2 * W, ON + 0.15, ON + TROUGH_H, STEEL);
    ob(b, s.at, s.along, 2 * L - 0.08, 2 * W - 0.08, ON + TROUGH_H, ON + TROUGH_H + 0.006, WATER);
    for (const u of [-L + 0.1, L - 0.1]) ob(b, off(s, u, 0), s.along, 0.08, 2 * W - 0.05, ON, ON + 0.16, STEEL);
    const pipe = off(s, L - 0.12, -W * inSign(s) - 0.1 * inSign(s));
    bar(b, V(pipe, ON), V(pipe, ON + TROUGH_H + 0.45), 0.03, STEEL);
    if (!low) b.detail(() => bar(b, V(pipe, ON + TROUGH_H + 0.42), V(off(s, L - 0.12, -W * inSign(s) + 0.12 * inSign(s)), ON + TROUGH_H + 0.36), 0.02, STEEL));
  }
  // The noticeboard: two posts, a little roof, a cork face with coloured cards (no words), facing in
  {
    const s = NOTICEBOARD;
    const [L] = s.half;
    const k = inSign(s);
    for (const u of [-L + 0.05, L - 0.05]) ob(b, off(s, u, 0), s.along, 0.08, 0.08, ON, ON + BOARD_H, FRAME);
    ob(b, off(s, 0, 0.02 * k), s.along, 2 * L, 0.05, ON + BOARD_H - 0.85, ON + BOARD_H - 0.15, FRAME);
    ob(b, off(s, 0, 0.05 * k), s.along, 2 * L - 0.14, 0.01, ON + BOARD_H - 0.79, ON + BOARD_H - 0.21, CORK);
    ob(b, s.at, s.along, 2 * L + 0.12, 0.3, ON + BOARD_H - 0.12, ON + BOARD_H - 0.06, FRAME);
    if (!low)
      b.detail(() => {
        for (const c of CARDS) {
          const p = off(s, c.u * (L - 0.15), 0.062 * k);
          const g = new THREE.PlaneGeometry(c.w, c.h)
            .rotateZ(c.tilt)
            .rotateY(Math.atan2(across(s)[0] * k, across(s)[1] * k))
            .translate(p[0], ON + BOARD_H - 0.79 + c.v * 0.58, p[1]);
          g.deleteAttribute('uv');
          b.add(g, cardMat(c.colour));
        }
      });
  }
  // A wheelbarrow by the bays
  {
    const s = BARROW;
    const tray = new THREE.CylinderGeometry(0.34, 0.22, 0.26, 4, 1, true)
      .rotateY(Math.PI / 4)
      .scale(1.2, 1, 0.8)
      .rotateY(-Math.atan2(s.along[1], s.along[0]))
      .translate(s.at[0], ON + 0.4, s.at[1]);
    tray.deleteAttribute('uv');
    b.add(tray, TRAY);
    const w = off(s, 0.45, 0);
    const g = new THREE.CylinderGeometry(0.17, 0.17, 0.08, 10)
      .rotateX(Math.PI / 2)
      .rotateY(-Math.atan2(s.along[1], s.along[0]) + Math.PI / 2)
      .translate(w[0], ON + 0.17, w[1]);
    g.deleteAttribute('uv');
    b.add(g, TYRE);
    if (!low)
      b.detail(() => {
        for (const v of [-0.2, 0.2]) {
          bar(b, V(off(s, 0.45, v * 0.6), ON + 0.2), V(off(s, -0.6, v), ON + 0.5), 0.02, STEEL);
          bar(b, V(off(s, -0.2, v), ON), V(off(s, -0.15, v), ON + 0.34), 0.02, STEEL);
        }
      });
  }
}

/** Everything the do-up draws, into the allotments' site (council3d.ts `drawAllotments()`): its sheds are these, not
 * the flat boxes */
export function drawAllotDress(b: Batch, low: boolean) {
  const near = {
    clump: [] as THREE.Matrix4[],
    feather: [] as THREE.Matrix4[],
    clod: [] as THREE.Matrix4[],
  };
  BEDS.forEach((bed, k) => drawBed(b, bed, k, low, near));
  if (!low)
    b.detail(() => {
      b.instances(new THREE.IcosahedronGeometry(1, 0), CROP, near.clump);
      b.instances(new THREE.ConeGeometry(0.06, 0.18, 4).translate(0, 0.09, 0), FEATHER, near.feather);
      b.instances(new THREE.DodecahedronGeometry(1, 0).scale(1, 0.55, 1), CLODS, near.clod);
    });
  drawSheds(b, low);
  drawGround(b, low);
}

/** On the main thread, when the village's chunk loads: its solids, and its people into the crowd's spare slots (phones
 * get half) */
export function registerAllotDress(low: boolean) {
  addSolids(ALLOT_DRESS_SOLIDS);
  addPeople(
    ALLOT_IDLE.filter((_, i) => !low || i % 2 === 0),
    ALLOT_MOVERS.filter((p) => !(low && p.trim)),
  );
}

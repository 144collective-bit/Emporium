/*
 * Larkhill University's old stone drawn (docs/campus-plan.md Phase 3; the numbers are larkquads.ts's), in Larkhill's
 * chunk (larkhill3d.ts `register()`), as sites: each quad from one kit (`drawQuad()`: honey stone ranges under slate
 * roofs, two rows of windows, a passage at each gateway, chimneys, paths across the lawn), the clock tower over the
 * Old Quad's north gateway, the library (portico, pediment, copper dome), the paved court between, the great hall
 * (tall windows between buttresses, a porch, a slim spire).
 *
 * One small sign atlas of fixed made-up copy and the clock's face. Walls, roofs, windows and the dome at every
 * distance; sills, buttress caps, chimney pots, lanterns and the sundial near only, and phones leave out the finest.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, canvasTex, lit, neon, siteMat, toon } from './kit';
import { site } from './tilework';
import { STONE as PAVE } from './palette';
import type { Rect } from './larkhill';
import { COLUMNS, COURT, HALL, LIBRARY, PASSAGE, QUADS, S, SUNDIAL, TOWER, TOWER_PIERS, lawn, pieces, ranges, type Quad, type Range } from './larkquads';

type Pt = [number, number];

/* ---------- Paint ---------- */

const STONE = toon('#d9cca8');
const STONE_DARK = toon('#bfb08a');
const STONE_PALE = toon('#e8dfc4');
const SLATE = toon('#565d78');
const SLATE_DARK = toon('#474d66');
const COPPER = toon('#4fa58e');
const WOOD = toon('#4a3324');
const POT = toon('#b0603c');
const GILT = toon('#d8b24a');
const PAVING = toon(PAVE.paving);
const PATH = toon(PAVE.path);
/** The windows: dark by day, warm at night */
const GLASS = siteMat('lark-quad-glass', lit(toon('#2a3550', { emissive: '#ffd9a0' }), 0, 0.85));
const LANTERN = neon('#fff1b8', 0.4, 1.3);

/* ---------- The sign atlas: boards of 512 x 64, and the clock's face ---------- */

const BOARDS = ['LARKHILL UNIVERSITY', 'LIBRARY', 'GREAT HALL', 'THE OLD QUAD', 'THE NEW QUAD'];
const [AW, AH] = [512, 512];
const CLOCK = { x: 0, y: 320, s: 192 };
const ATLAS_TEX = canvasTex(AW, AH, (c) => {
  c.fillStyle = '#d9cca8';
  c.fillRect(0, 0, AW, AH);
  BOARDS.forEach((text, i) => {
    const y = i * 64;
    c.fillStyle = '#e8dfc4';
    c.fillRect(0, y, 512, 64);
    c.strokeStyle = '#8a7a52';
    c.lineWidth = 3;
    c.strokeRect(5, y + 5, 502, 54);
    c.fillStyle = '#4a3a22';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let size = 40;
    c.font = `800 ${size}px ${FONT_DISPLAY}`;
    const w = c.measureText(text).width;
    if (w > 460) {
      size = Math.floor((size * 460) / w);
      c.font = `800 ${size}px ${FONT_DISPLAY}`;
    }
    c.fillText(text, 256, y + 34);
  });
  // The clock: a pale face, a gilt rim, ticks, its hands at ten past ten
  const { x, y, s } = CLOCK;
  const [cx, cy, r] = [x + s / 2, y + s / 2, s / 2 - 8];
  c.fillStyle = '#f3ecd6';
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#b8943a';
  c.lineWidth = 8;
  c.stroke();
  c.strokeStyle = '#2b2418';
  c.lineWidth = 5;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    c.beginPath();
    c.moveTo(cx + Math.sin(a) * (r - 22), cy - Math.cos(a) * (r - 22));
    c.lineTo(cx + Math.sin(a) * (r - 10), cy - Math.cos(a) * (r - 10));
    c.stroke();
  }
  c.lineWidth = 8;
  for (const [a, len] of [
    [(10 / 12) * Math.PI * 2 + (10 / 60) * (Math.PI / 6), r * 0.5],
    [(10 / 60) * Math.PI * 2, r * 0.75],
  ]) {
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len);
    c.stroke();
  }
});
const PAINTED = siteMat('lark-quad-paint', toon('#ffffff', { map: ATLAS_TEX }));

/* ---------- Helpers ---------- */

export const box = (b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: THREE.Material) =>
  b.box(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), m);
export const cyl = (b: Batch, r: number, h: number, x: number, y: number, z: number, m: THREE.Material, seg = 12, r0 = r) => b.add(new THREE.CylinderGeometry(r, r0, h, seg, 1).translate(x, y + h / 2, z), m);
/** A flat plane facing n (x, z), its middle at (x, y, z), w x h, laid `off` proud */
export function pane(b: Batch, x: number, y: number, z: number, n: Pt, w: number, h: number, m: THREE.Material, off = 0.008) {
  b.add(new THREE.PlaneGeometry(w, h).rotateY(Math.atan2(n[0], n[1])).translate(x + n[0] * off, y, z + n[1] * off), m);
}
/** A piece of the atlas (in pixels) on a plane facing n */
function decal(b: Batch, px: number, py: number, pw: number, ph: number, x: number, y: number, z: number, n: Pt, w: number, h: number, off = 0.02) {
  const g = new THREE.PlaneGeometry(w, h);
  const [u0, v0, u1, v1] = [px / AW, 1 - (py + ph) / AH, (px + pw) / AW, 1 - py / AH];
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v1, u1, v1, u0, v0, u1, v0], 2));
  b.add(g.rotateY(Math.atan2(n[0], n[1])).translate(x + n[0] * off, y, z + n[1] * off), PAINTED);
}
const board = (b: Batch, i: number, x: number, y: number, z: number, n: Pt, w: number) => decal(b, 0, i * 64, 512, 64, x, y, z, n, w, w / 8);
export const flat = (b: Batch, r: Rect, y: number, m: THREE.Material) => b.add(new THREE.PlaneGeometry(r[2] - r[0], r[3] - r[1]).rotateX(-Math.PI / 2).translate((r[0] + r[2]) / 2, y, (r[1] + r[3]) / 2), m);
/** A pitched roof over a rect from y: its ridge along `axis`, `rise` high, `over` past the walls each way across */
export function pitched(b: Batch, r: Rect, y: number, rise: number, axis: 'x' | 'z', m: THREE.Material, over = 0.18, past = 0) {
  const [x0, z0, x1, z1] = r;
  const [span, len] = axis === 'x' ? [z1 - z0, x1 - x0] : [x1 - x0, z1 - z0];
  const s = new THREE.Shape();
  s.moveTo(-span / 2 - over, 0);
  s.lineTo(span / 2 + over, 0);
  s.lineTo(0, rise);
  s.lineTo(-span / 2 - over, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: len + past * 2, bevelEnabled: false });
  if (axis === 'x') b.add(g.rotateY(Math.PI / 2).translate(x0 - past, y, (z0 + z1) / 2), m);
  else b.add(g.translate((x0 + x1) / 2, y, z0 - past), m);
}
/** A stone gable closing a pitched roof's end (`end` 0: its low end along the axis, 1: its high end), a hair proud */
export function gable(b: Batch, r: Rect, y: number, rise: number, axis: 'x' | 'z', end: 0 | 1, m: THREE.Material) {
  const [x0, z0, x1, z1] = r;
  const t = 0.3;
  if (axis === 'x') pitched(b, end ? [x1 - t, z0, x1 + 0.03, z1] : [x0 - 0.03, z0, x0 + t, z1], y, rise, 'x', m, 0);
  else pitched(b, end ? [x0, z1 - t, x1, z1 + 0.03] : [x0, z0 - 0.03, x1, z0 + t], y, rise, 'z', m, 0);
}
/** A pyramid roof over a rect from y */
const pyramid = (b: Batch, r: Rect, y: number, rise: number, m: THREE.Material, over = 0.15) =>
  b.add(new THREE.ConeGeometry((Math.hypot(r[2] - r[0], r[3] - r[1]) / 2) * 1 + over, rise, 4).rotateY(Math.PI / 4).translate((r[0] + r[2]) / 2, y + rise / 2, (r[1] + r[3]) / 2), m);
/** Windows along a face from a to b (a straight wall along x or z), facing n: one every `gap`, w x h, their middles at y */
export function windows(b: Batch, a: number, bb: number, at: number, n: Pt, y: number, w: number, h: number, gap: number, m: THREE.Material = GLASS) {
  const count = Math.max(0, Math.floor((bb - a - 0.6) / gap));
  if (!count) return;
  const start = (a + bb) / 2 - ((count - 1) * gap) / 2;
  for (let k = 0; k < count; k++) {
    const v = start + k * gap;
    if (n[0]) pane(b, at, y, v, n, w, h, m);
    else pane(b, v, y, at, n, w, h, m);
  }
}

/* ---------- A quad ---------- */

/** A range's outward and inward faces: where each is, the way it looks */
function faces(q: Quad, r: Range): { at: number; n: Pt }[] {
  const [x0, z0, x1, z1] = r.rect;
  return r.axis === 'x'
    ? [
        { at: z0, n: [0, -1] },
        { at: z1, n: [0, 1] },
      ]
    : [
        { at: x0, n: [-1, 0] },
        { at: x1, n: [1, 0] },
      ];
}
function drawQuad(b: Batch, q: Quad, low: boolean) {
  const top = S + q.h;
  const rs = ranges(q);
  for (const r of rs) {
    const [x0, z0, x1, z1] = r.rect;
    // The walls either side of each gateway, and the range over it; a plinth; the roof (a side range's runs in under
    // the long ones')
    for (const [px0, pz0, px1, pz1] of pieces(r)) {
      box(b, px0, S, pz0, px1, top, pz1, STONE);
      box(b, px0 - 0.04, S, pz0 - 0.04, px1 + 0.04, S + 0.4, pz1 + 0.04, STONE_DARK);
    }
    for (const [g0, g1] of r.gaps) {
      if (r.axis === 'x') box(b, g0, S + PASSAGE, z0, g1, top, z1, STONE);
      else box(b, x0, S + PASSAGE, g0, x1, top, g1, STONE);
    }
    box(b, x0 - 0.06, top - 0.22, z0 - 0.06, x1 + 0.06, top, z1 + 0.06, STONE_PALE);
    const joins = r.axis === 'z' ? q.d / 2 : 0;
    const open = r.axis === 'z' && !q.sides.includes('s');
    if (open) pitched(b, [x0, z0 - joins, x1, z1], top, q.rise, 'z', SLATE);
    else pitched(b, r.rect, top, q.rise, r.axis, SLATE, 0.18, joins);
    if (r.axis === 'x') for (const end of [0, 1] as const) gable(b, r.rect, top, q.rise, 'x', end, STONE);
    else if (open) gable(b, r.rect, top, q.rise, 'z', 1, STONE);
    // Two rows of windows on both long faces, between the gateways; a door's dark in each passage's reveal
    const [a0, a1] = r.axis === 'x' ? [x0, x1] : [z0, z1];
    const cuts = [a0, ...r.gaps.flatMap((g) => [g[0] - 0.5, g[1] + 0.5]), a1];
    for (const f of faces(q, r))
      for (let k = 0; k < cuts.length; k += 2) {
        // (a side range's faces stop at the long ranges' inner walls; the long ranges' inner faces run between the corners)
        windows(b, cuts[k], cuts[k + 1], f.at, f.n, S + 1.7, 0.9, 1.5, 2.3);
        windows(b, cuts[k], cuts[k + 1], f.at, f.n, S + 3.95, 0.9, 1.3, 2.3);
      }
    for (const [g0, g1] of r.gaps) {
      const mid = (g0 + g1) / 2;
      for (const f of faces(q, r)) {
        // (over each gateway: a pale label stone)
        if (r.axis === 'x') box(b, g0 - 0.25, S + PASSAGE, f.at + f.n[1] * 0.06, g1 + 0.25, S + PASSAGE + 0.3, f.at, STONE_PALE);
        else box(b, f.at + f.n[0] * 0.06, S + PASSAGE, g0 - 0.25, f.at, S + PASSAGE + 0.3, g1 + 0.25, STONE_PALE);
        if (r.axis === 'x') pane(b, mid, S + 3.95, f.at, f.n, 1.2, 1.3, GLASS);
        else pane(b, f.at, S + 3.95, mid, f.n, 1.2, 1.3, GLASS);
      }
    }
    // Chimneys on the ridge
    const n = Math.max(1, Math.floor((a1 - a0) / 11));
    for (let k = 0; k < n; k++) {
      const v = a0 + ((k + 0.5) * (a1 - a0)) / n + 1.6;
      const [cx, cz] = r.axis === 'x' ? [v, (z0 + z1) / 2] : [(x0 + x1) / 2, v];
      box(b, cx - 0.35, top + q.rise - 0.7, cz - 0.3, cx + 0.35, top + q.rise + 0.7, cz + 0.3, STONE_DARK);
    }
  }
  // The lawn's paths: round its edge and across to each gateway
  const [lx0, lz0, lx1, lz1] = lawn(q);
  const y = S + 0.03;
  const w = 0.9;
  flat(b, [lx0, lz0, lx1, lz0 + w], y, PATH);
  if (q.sides.includes('s')) flat(b, [lx0, lz1 - w, lx1, lz1], y, PATH);
  flat(b, [lx0, lz0 + w, lx0 + w, lz1 - (q.sides.includes('s') ? w : 0)], y, PATH);
  flat(b, [lx1 - w, lz0 + w, lx1, lz1 - (q.sides.includes('s') ? w : 0)], y, PATH);
  const [mx, mz] = [(lx0 + lx1) / 2, (lz0 + lz1) / 2];
  for (const g of q.gates) {
    // (the passage's floor, and the path on from it to the lawn's middle)
    const r = rs.find((k) => k.side === g.side)!;
    if (r.axis === 'x') {
      flat(b, [g.at - g.w / 2, r.rect[1] - 0.6, g.at + g.w / 2, r.rect[3]], y + 0.004, PAVING);
      flat(b, [g.at - w / 2, Math.min(mz, g.side === 'n' ? lz0 + w : lz1 - w), g.at + w / 2, Math.max(mz, g.side === 'n' ? lz0 + w : lz1 - w)], y + 0.002, PATH);
    } else {
      flat(b, [r.rect[0] - (g.side === 'w' ? 0.6 : 0), g.at - g.w / 2, r.rect[2] + (g.side === 'e' ? 0.6 : 0), g.at + g.w / 2], y + 0.004, PAVING);
      flat(b, [Math.min(mx, g.side === 'w' ? lx0 + w : lx1 - w), g.at - w / 2, Math.max(mx, g.side === 'w' ? lx0 + w : lx1 - w), g.at + w / 2], y + 0.002, PATH);
    }
  }
  b.detail(() => {
    for (const r of rs) {
      const [x0, z0, x1, z1] = r.rect;
      const [a0, a1] = r.axis === 'x' ? [x0, x1] : [z0, z1];
      // (chimney pots; a lantern by each gateway, outside)
      const n = Math.max(1, Math.floor((a1 - a0) / 11));
      if (!low)
        for (let k = 0; k < n; k++) {
          const v = a0 + ((k + 0.5) * (a1 - a0)) / n + 1.6;
          const [cx, cz] = r.axis === 'x' ? [v, (z0 + z1) / 2] : [(x0 + x1) / 2, v];
          for (const o of [-0.16, 0.16]) cyl(b, 0.09, 0.3, cx + o, top + q.rise + 0.7, cz, POT, 6);
        }
      const out = faces(q, r)[r.side === 'n' || r.side === 'w' ? 0 : 1];
      for (const [g0, g1] of r.gaps)
        for (const v of [g0 - 0.45, g1 + 0.45]) {
          if (r.axis === 'x') box(b, v - 0.09, S + 2.05, out.at + out.n[1] * 0.22, v + 0.09, S + 2.4, out.at + out.n[1] * 0.04, LANTERN);
          else box(b, out.at + out.n[0] * 0.22, S + 2.05, v - 0.09, out.at + out.n[0] * 0.04, S + 2.4, v + 0.09, LANTERN);
        }
    }
  });
}

/* ---------- The clock tower ---------- */

function drawTower(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = TOWER.rect;
  const top = S + TOWER.h;
  for (const [px0, pz0, px1, pz1] of TOWER_PIERS) box(b, px0, S, pz0, px1, S + PASSAGE + 0.5, pz1, STONE);
  box(b, x0, S + PASSAGE + 0.5, z0, x1, top, z1, STONE);
  // String courses, the cornice, the slate pyramid and its gilt finial
  for (const y of [S + 5.4, S + 7.3]) box(b, x0 - 0.07, y, z0 - 0.07, x1 + 0.07, y + 0.16, z1 + 0.07, STONE_PALE);
  box(b, x0 - 0.14, top - 0.3, z0 - 0.14, x1 + 0.14, top, z1 + 0.14, STONE_PALE);
  pyramid(b, TOWER.rect, top, TOWER.rise - 0.25, SLATE_DARK);
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  // The clock on all four faces, a window under each, the university's name over the gateway (north, onto the road)
  for (const [x, z, n] of [
    [cx, z0, [0, -1]],
    [cx, z1, [0, 1]],
    [x0, cz, [-1, 0]],
    [x1, cz, [1, 0]],
  ] as [number, number, Pt][]) {
    decal(b, CLOCK.x, CLOCK.y, CLOCK.s, CLOCK.s, x, S + 8.55, z, n, 2.1, 2.1);
    pane(b, x, S + 6.35, z, n, 0.8, 1.4, GLASS);
  }
  board(b, 0, cx, S + PASSAGE + 1.05, z0, [0, -1], 4.2);
  b.detail(() => {
    box(b, cx - 0.05, top + TOWER.rise - 0.4, cz - 0.05, cx + 0.05, top + TOWER.rise, cz + 0.05, GILT);
    if (!low) for (const s of [-1, 1]) box(b, cx + s * (TOWER.gate.w / 2 + 0.25) - 0.09, S + 2.1, z0 - 0.24, cx + s * (TOWER.gate.w / 2 + 0.25) + 0.09, S + 2.45, z0 - 0.04, LANTERN);
    // The sundial on the lawn: a stone pillar, a gilt plate
    cyl(b, 0.22, 1.0, SUNDIAL[0], S, SUNDIAL[1], STONE_PALE, 8, 0.3);
    cyl(b, 0.34, 0.06, SUNDIAL[0], S + 1.0, SUNDIAL[1], GILT, 12);
  });
}

/* ---------- The library and the court ---------- */

function drawLibrary(b: Batch, low: boolean) {
  const L = LIBRARY;
  const [x0, z0, x1, z1] = L.rect;
  const top = S + L.h;
  flat(b, COURT, S + 0.03, PAVING);
  box(b, x0, S, z0, x1, top, z1, STONE);
  box(b, x0 - 0.05, S, z0 - 0.05, x1 + 0.05, S + 0.5, z1 + 0.05, STONE_DARK);
  box(b, x0 - 0.1, top - 0.35, z0 - 0.1, x1 + 0.1, top, z1 + 0.1, STONE_PALE);
  flat(b, [x0 + 0.1, z0 + 0.1, x1 - 0.1, z1 - 0.1], top + 0.02, SLATE);
  // Tall windows round it, in two rows
  for (const [a, bb, at, n] of [
    [x0, x1, z1, [0, 1]],
    [z0, z1, x0, [-1, 0]],
    [z0, z1, x1, [1, 0]],
  ] as [number, number, number, Pt][]) {
    windows(b, a, bb, at, n, S + 1.9, 1.0, 2.0, 2.8);
    windows(b, a, bb, at, n, S + 4.5, 1.0, 1.2, 2.8);
  }
  const P = L.portico;
  windows(b, x0, P.x0, z0, [0, -1], S + 1.9, 1.0, 2.0, 2.8);
  windows(b, P.x1, x1, z0, [0, -1], S + 1.9, 1.0, 2.0, 2.8);
  windows(b, x0, P.x0, z0, [0, -1], S + 4.5, 1.0, 1.2, 2.8);
  windows(b, P.x1, x1, z0, [0, -1], S + 4.5, 1.0, 1.2, 2.8);
  // The portico: steps, its columns, the entablature with the name, the pediment; the doors behind
  const px = (P.x0 + P.x1) / 2;
  box(b, P.x0 - 0.3, S, P.z - 1.1, P.x1 + 0.3, S + 0.14, z0, STONE_PALE);
  box(b, P.x0, S + 0.14, P.z - 0.6, P.x1, S + 0.28, z0, STONE_PALE);
  for (const x of COLUMNS) cyl(b, 0.24, P.h - 0.28, x, S + 0.28, P.z, STONE_PALE, low ? 8 : 12, 0.28);
  box(b, P.x0, S + P.h, P.z - 0.4, P.x1, S + P.h + 0.7, z0, STONE_PALE);
  board(b, 1, px, S + P.h + 0.35, P.z - 0.4, [0, -1], 4.4);
  pitched(b, [P.x0, P.z - 0.4, P.x1, z0 + 0.6], S + P.h + 0.7, 1.3, 'z', STONE, 0.1);
  pane(b, px, S + 1.75, z0, [0, -1], 1.9, 2.9, WOOD, 0.012);
  // The drum, the copper dome, its lantern
  const D = L.dome;
  cyl(b, D.r, D.drum, D.x, top, D.z, STONE_PALE, low ? 16 : 24);
  b.add(new THREE.SphereGeometry(D.r - 0.15, low ? 16 : 24, low ? 6 : 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, D.squash, 1).translate(D.x, top + D.drum, D.z), COPPER);
  const crown = top + D.drum + (D.r - 0.15) * D.squash;
  cyl(b, 0.45, D.lantern - 0.25, D.x, crown - 0.08, D.z, STONE_PALE, 8);
  b.add(new THREE.ConeGeometry(0.55, 0.4, 8).translate(D.x, crown + D.lantern - 0.33 + 0.2, D.z), COPPER);
  b.detail(() => {
    // (the drum's little windows, the lantern's glow, a lamp each side of the doors)
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      pane(b, D.x + Math.sin(a) * D.r, top + D.drum / 2, D.z + Math.cos(a) * D.r, [Math.sin(a), Math.cos(a)], 0.6, 0.8, GLASS, 0.02);
    }
    for (const s of [-1, 1]) box(b, px + s * 1.4 - 0.09, S + 2.3, z0 - 0.24, px + s * 1.4 + 0.09, S + 2.65, z0 - 0.04, LANTERN);
  });
}

/* ---------- The great hall ---------- */

function drawHall(b: Batch, low: boolean) {
  const H = HALL;
  const [x0, z0, x1, z1] = H.rect;
  const top = S + H.h;
  box(b, x0, S, z0, x1, top, z1, STONE);
  box(b, x0 - 0.05, S, z0 - 0.05, x1 + 0.05, S + 0.5, z1 + 0.05, STONE_DARK);
  pitched(b, H.rect, top, H.rise, 'x', SLATE, 0.22);
  for (const end of [0, 1] as const) gable(b, H.rect, top, H.rise, 'x', end, STONE);
  // Tall windows between the buttresses on both long sides, a great window in each gable end
  const bay = (x1 - x0) / H.buttresses;
  for (let k = 0; k < H.buttresses; k++) {
    const x = x0 + (k + 0.5) * bay;
    for (const [z, n] of [
      [z0, [0, -1]],
      [z1, [0, 1]],
    ] as [number, Pt][]) {
      pane(b, x, S + 3.3, z, n, 1.5, 3.9, GLASS);
      b.add(new THREE.CircleGeometry(0.75, 10, 0, Math.PI).rotateY(Math.atan2(n[0], n[1])).translate(x + n[0] * 0.008, S + 5.25, z + n[1] * 0.008), GLASS);
    }
  }
  pane(b, x1, S + 4.6, (z0 + z1) / 2, [1, 0], 3.4, 5.0, GLASS, 0.04);
  pane(b, x0, S + 5.9, (z0 + z1) / 2, [-1, 0], 3.0, 2.6, GLASS, 0.04);
  // The buttresses, stepped; the porch with its own little roof and the door; the hall's name over it
  for (let k = 0; k <= H.buttresses; k++) {
    const x = x0 + k * bay;
    for (const [z, d] of [
      [z0, -1],
      [z1, 1],
    ]) {
      box(b, x - 0.3, S, z, x + 0.3, S + 3.4, z + d * 0.75, STONE_DARK);
      box(b, x - 0.25, S + 3.4, z, x + 0.25, top - 0.3, z + d * 0.4, STONE_DARK);
    }
  }
  const [px0, pz0, px1, pz1] = H.porch;
  box(b, px0 + 1.2, S, pz0, px1, S + H.porchH, pz1, STONE);
  box(b, px0, S, pz0, px0 + 1.2, S + H.porchH, pz0 + 0.35, STONE);
  box(b, px0, S, pz1 - 0.35, px0 + 1.2, S + H.porchH, pz1, STONE);
  box(b, px0, S + PASSAGE, pz0 + 0.35, px0 + 1.2, S + H.porchH, pz1 - 0.35, STONE);
  pitched(b, [px0, pz0, px1, pz1], S + H.porchH, 1.3, 'x', SLATE, 0.15);
  gable(b, [px0, pz0, px1, pz1], S + H.porchH, 1.3, 'x', 0, STONE);
  pane(b, px0 + 1.2, S + 1.3, (pz0 + pz1) / 2, [-1, 0], 1.8, 2.5, WOOD, 0.012);
  board(b, 2, px0, S + PASSAGE + 0.3, (pz0 + pz1) / 2, [-1, 0], 2.6);
  // The spire on the ridge: a lead base, a slim copper cone
  const ridge = top + H.rise;
  box(b, H.spire.x - 0.4, ridge - 0.5, (z0 + z1) / 2 - 0.4, H.spire.x + 0.4, ridge + 0.35, (z0 + z1) / 2 + 0.4, SLATE_DARK);
  b.add(new THREE.ConeGeometry(0.42, H.spire.h - 0.35, 6).translate(H.spire.x, ridge + 0.35 + (H.spire.h - 0.35) / 2, (z0 + z1) / 2), COPPER);
  b.detail(() => {
    if (!low)
      for (let k = 0; k < H.buttresses; k++) {
        const x = x0 + (k + 0.5) * bay;
        for (const [z, d] of [
          [z0, -1],
          [z1, 1],
        ]) {
          box(b, x - 0.04, S + 1.35, z, x + 0.04, S + 5.25, z + d * 0.05, STONE_PALE);
          box(b, x - 0.85, S + 1.2, z, x + 0.85, S + 1.35, z + d * 0.12, STONE_PALE);
        }
      }
    for (const s of [pz0 + 0.17, pz1 - 0.17]) box(b, px0 - 0.22, S + 2.1, s - 0.09, px0 - 0.04, S + 2.45, s + 0.09, LANTERN);
  });
}

/* ---------- Sites ---------- */

const pad = (r: Rect, m: number): Rect => [r[0] - m, r[1] - m, r[2] + m, r[3] + m];
const each = (id: string, rect: Rect, draw: (b: Batch) => void) =>
  site(id, rect, (into) => {
    const b = new Batch();
    draw(b);
    b.build(into, { cast: true, receive: true });
  });

export function registerQuads(low: boolean) {
  for (const q of QUADS)
    each(`larkhill quad ${q.id}`, pad(q.rect, 1), (b) => {
      drawQuad(b, q, low);
      if (q.id === 'old') drawTower(b, low);
    });
  each('larkhill library', [COURT[0] - 0.5, COURT[1] - 1.5, LIBRARY.rect[2] + 0.5, LIBRARY.rect[3] + 0.5], (b) => drawLibrary(b, low));
  each('larkhill great hall', pad([HALL.porch[0], HALL.rect[1], HALL.rect[2], HALL.rect[3]], 1), (b) => drawHall(b, low));
}

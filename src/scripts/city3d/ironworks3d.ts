/*
 * Ironside Works' factories and depot drawn (docs/industry-plan.md Phase 4; the data is ironworks.ts), from the
 * quarter's chunk (industry3d.ts `register()`), a site a works. One kit: `shed()` draws a works' shed from its data (its
 * walls in the works' colour, a plinth and an eaves band in its trim, a saw-tooth, pitched or flat roof, big doors on
 * one side, a strip of high windows, an open front on posts) and `board()` its name from one sign atlas of fixed
 * made-up copy (the owner's names). Then each works' own: the foundry's stack and the glow behind its doors at night,
 * the cement works' silos and the gallery over them, the cannery's tanks, the sawmill's planks, the depot's
 * weighbridge, hut and trailers.
 *
 * Walls, roofs, doors, boards, silos and trailers at every distance; window bars, door ribs, bands, the planks'
 * battens and the trailers' legs near only, and phones leave out the finest.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, canvasTex, lit, siteMat, toon } from './kit';
import { site } from './tilework';
import { SLAB } from './world';
import { CAN_TANK, CAN_TANKS, GALLERY, HUT, SILO, SILOS, STACK, TIMBER, TRAILERS, WEIGHBRIDGE, WORKS, worksOf, type Shed, type Side, type Works } from './ironworks';
import { GLASS } from './ironpower3d';
import type { Rect } from './industry';

const S = SLAB;
type Pt = [number, number];

const STEEL = toon('#2b2a33');
const GREY = toon('#6b6878');
const DOOR = toon('#3b3f4a');
const DARK = toon('#1b1a20');
const CONCRETE = toon('#9c98a6');
const WOOD = toon('#b08a56');
const WOOD_DARK = toon('#8a6a40');
const TYRE = toon('#1e1d22');
const YELLOW = toon('#e8b422');
const RUST = toon('#8a4a32');
/** The glow behind the foundry's doors: dim by day, a furnace's orange at night (small: two doorways) */
const FORGE = siteMat('ironside-forge', lit(toon('#3a1c12', { emissive: '#ff8a2a' }), 0.25, 0.9));

/* ---------- The sign atlas: the five works' names, a cell each of 512 x 64 ---------- */

const ATLAS_TEX = canvasTex(1024, 256, (c) => {
  c.fillStyle = '#000';
  c.fillRect(0, 0, 1024, 256);
  WORKS.forEach((w, i) => {
    const [x, y] = [(i % 2) * 512, Math.floor(i / 2) * 64];
    c.fillStyle = w.paint.board;
    c.fillRect(x, y, 512, 64);
    c.strokeStyle = w.paint.ink;
    c.lineWidth = 3;
    c.strokeRect(x + 5, y + 5, 502, 54);
    c.fillStyle = w.paint.ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let size = 44;
    c.font = `800 ${size}px ${FONT_DISPLAY}`;
    const tw = c.measureText(w.name).width;
    if (tw > 460) {
      size = Math.floor((size * 460) / tw);
      c.font = `800 ${size}px ${FONT_DISPLAY}`;
    }
    c.fillText(w.name, x + 256, y + 34);
  });
});
const PAINTED = siteMat('ironside-signs', toon('#ffffff', { map: ATLAS_TEX }));
const cellUV = (i: number): [number, number, number, number] => {
  const [x, y] = [(i % 2) * 512, Math.floor(i / 2) * 64];
  return [x / 1024, 1 - (y + 64) / 256, (x + 512) / 1024, 1 - y / 256];
};

/* ---------- Helpers ---------- */

const box = (b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: THREE.Material) =>
  b.box(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), m);
function pane(b: Batch, x: number, y: number, z: number, n: Pt, w: number, h: number, m: THREE.Material, off = 0.008) {
  b.add(new THREE.PlaneGeometry(w, h).rotateY(Math.atan2(n[0], n[1])).translate(x + n[0] * off, y, z + n[1] * off), m);
}
const NORMAL: Record<Side, Pt> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
/** A side of a rect: a point `u` along it (0 to its length, west to east or north to south), on the wall; its length */
function wall(r: Rect, side: Side) {
  const [x0, z0, x1, z1] = r;
  const alongX = side === 'n' || side === 's';
  const len = alongX ? x1 - x0 : z1 - z0;
  const at = (u: number): Pt => (side === 'n' ? [x0 + u, z0] : side === 's' ? [x0 + u, z1] : side === 'w' ? [x0, z0 + u] : [x1, z0 + u]);
  return { len, at, n: NORMAL[side], alongX };
}
/** A slab on a wall: from u0 to u1 along it, y0 to y1, `d` proud */
function onWall(b: Batch, r: Rect, side: Side, u0: number, u1: number, y0: number, y1: number, d: number, m: THREE.Material) {
  const w = wall(r, side);
  const [p, q] = [w.at(u0), w.at(u1)];
  box(b, p[0], y0, p[1], q[0] + w.n[0] * d, y1, q[1] + w.n[1] * d, m);
}

/* ---------- The kit ---------- */

/** A works' shed */
function shed(b: Batch, s: Shed, w: Works, low: boolean) {
  const [x0, z0, x1, z1] = s.rect;
  const { eaves, top } = s;
  const WALL = toon(w.paint.wall);
  const TRIM = toon(w.paint.trim);
  const ROOF = toon(w.paint.roof);
  box(b, x0, S, z0, x1, eaves, z1, WALL);
  box(b, x0 - 0.05, S, z0 - 0.05, x1 + 0.05, S + 0.5, z1 + 0.05, TRIM);
  box(b, x0 - 0.06, eaves - 0.3, z0 - 0.06, x1 + 0.06, eaves - 0.1, z1 + 0.06, TRIM);
  // The roof
  const longX = x1 - x0 >= z1 - z0;
  if (s.roof === 'flat') {
    box(b, x0 + 0.01, eaves - 0.04, z0 + 0.01, x1 - 0.01, eaves, z1 - 0.01, ROOF);
    for (const side of ['n', 's', 'e', 'w'] as const) onWall(b, s.rect, side, 0, wall(s.rect, side).len, eaves, top, -0.2, WALL);
  } else if (s.roof === 'gable') {
    // (its ridge along the longer side; the extrusion closes the gable ends)
    if (longX) {
      // (the section across z, mirrored so a quarter turn lays it along x: ironpower3d.ts's hall)
      const mid = (z0 + z1) / 2;
      const shape = new THREE.Shape([new THREE.Vector2(-(z0 - 0.3), eaves), new THREE.Vector2(-(z1 + 0.3), eaves), new THREE.Vector2(-mid, top)]);
      b.add(new THREE.ExtrudeGeometry(shape, { depth: x1 - x0 + 0.6, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0 - 0.3, 0.004, 0), ROOF);
    } else {
      const mid = (x0 + x1) / 2;
      const shape = new THREE.Shape([new THREE.Vector2(x0 - 0.3, eaves), new THREE.Vector2(x1 + 0.3, eaves), new THREE.Vector2(mid, top)]);
      b.add(new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 + 0.6, bevelEnabled: false }).translate(0, 0.004, z0 - 0.3), ROOF);
    }
  } else {
    // Saw-tooth: teeth across x, each a glazed face to the west and a slope down to the east
    const n = Math.max(2, Math.round((x1 - x0) / 7));
    const tw = (x1 - x0) / n;
    for (let k = 0; k < n; k++) {
      const u = x0 + k * tw;
      const shape = new THREE.Shape([new THREE.Vector2(u, eaves), new THREE.Vector2(u + tw, eaves), new THREE.Vector2(u + 0.25, top), new THREE.Vector2(u, top)]);
      b.add(new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0.004, z0), ROOF);
      pane(b, u, (eaves + top) / 2 + 0.05, (z0 + z1) / 2, [-1, 0], z1 - z0 - 1, top - eaves - 0.5, GLASS, 0.012);
    }
  }
  // An open front: the dark of the shed between posts under a beam
  const dw = wall(s.rect, s.open ?? s.doors.side);
  if (s.open) {
    const m = dw.at(dw.len / 2);
    pane(b, m[0], (S + eaves - 0.9) / 2 + 0.25, m[1], dw.n, dw.len - 0.8, eaves - 0.9 - S - 0.5, DARK, 0.02);
    for (let u = 0.25; u <= dw.len - 0.2; u += (dw.len - 0.5) / 4) onWall(b, s.rect, s.open, u - 0.15, u + 0.15, S, eaves - 0.9, 0.12, TRIM);
  }
  // The big doors, evenly along their side; the foundry's ajar on the glow inside
  const dh = Math.min(3.8, eaves - 2.5);
  for (let k = 0; k < s.doors.n; k++) {
    const u = (dw.len * (k + 0.5)) / s.doors.n;
    onWall(b, s.rect, s.doors.side, u - 1.7, u + 1.7, S, S + dh, 0.08, DOOR);
    onWall(b, s.rect, s.doors.side, u - 1.85, u + 1.85, S + dh, S + dh + 0.18, 0.14, TRIM);
    if (s.doors.glow) onWall(b, s.rect, s.doors.side, u - 0.9, u + 0.9, S + 0.02, S + dh - 0.5, 0.1, FORGE);
  }
  // A strip of high windows down the two long sides (but an open front, and where the board hangs)
  const sides: Side[] = longX ? ['n', 's'] : ['e', 'w'];
  for (const side of sides) {
    if (side === s.open || (w.sheds[w.sign.shed] === s && side === w.sign.side)) continue;
    const ww = wall(s.rect, side);
    for (let u = 2; u + 1.6 < ww.len - 0.4; u += 3.4) {
      const p = ww.at(u + 0.8);
      pane(b, p[0], eaves - 1.2, p[1], ww.n, 1.6, 0.9, GLASS);
    }
  }
  b.detail(() => {
    // The doors' ribs, the windows' bars
    for (let k = 0; k < s.doors.n; k++) {
      const u = (dw.len * (k + 0.5)) / s.doors.n;
      for (const o of s.doors.glow ? [-1.3, 1.3] : [-0.85, 0, 0.85]) onWall(b, s.rect, s.doors.side, u + o - 0.04, u + o + 0.04, S, S + dh, 0.11, STEEL);
    }
    if (low) return;
    for (const side of sides) {
      if (side === s.open || (w.sheds[w.sign.shed] === s && side === w.sign.side)) continue;
      const ww = wall(s.rect, side);
      for (let u = 2; u + 1.6 < ww.len - 0.4; u += 3.4) onWall(b, s.rect, side, u + 0.77, u + 0.83, eaves - 1.65, eaves - 0.75, 0.02, STEEL);
    }
  });
}
/** A works' board on its shed's side, under the eaves */
function board(b: Batch, w: Works) {
  const s = w.sheds[w.sign.shed];
  const ww = wall(s.rect, w.sign.side);
  const h = w.sign.w / 8;
  const y = s.eaves - 0.55 - h / 2;
  const u = ww.len / 2;
  onWall(b, s.rect, w.sign.side, u - w.sign.w / 2 - 0.12, u + w.sign.w / 2 + 0.12, y - h / 2 - 0.12, y + h / 2 + 0.12, 0.16, toon(w.paint.trim));
  const g = new THREE.PlaneGeometry(w.sign.w, h);
  const [u0, v0, u1, v1] = cellUV(WORKS.indexOf(w));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v1, u1, v1, u0, v0, u1, v0], 2));
  const m = ww.at(u);
  b.add(g.rotateY(Math.atan2(ww.n[0], ww.n[1])).translate(m[0] + ww.n[0] * 0.17, y, m[1] + ww.n[1] * 0.17), PAINTED);
}

/* ---------- Each works' own ---------- */

function foundryExtras(b: Batch, low: boolean) {
  const [x, z] = STACK.at;
  const BRICK = toon(worksOf('foundry').paint.wall);
  box(b, x - STACK.half, S, z - STACK.half, x + STACK.half, STACK.top - 0.5, z + STACK.half, BRICK);
  box(b, x - STACK.half - 0.1, STACK.top - 0.5, z - STACK.half - 0.1, x + STACK.half + 0.1, STACK.top, z + STACK.half + 0.1, STEEL);
  b.detail(() => {
    if (!low) for (let y = S + 2.5; y < STACK.top - 1; y += 2.4) box(b, x - STACK.half - 0.04, y, z - STACK.half - 0.04, x + STACK.half + 0.04, y + 0.12, z + STACK.half + 0.04, RUST);
  });
}
function cementExtras(b: Batch, low: boolean) {
  const w = worksOf('cement');
  const SIDE = toon('#a9a6a0');
  const seg = low ? 10 : 16;
  for (const [x, z] of SILOS) {
    b.add(new THREE.CylinderGeometry(SILO.r, SILO.r, SILO.h - 1.6, seg, 1).translate(x, S + 1.6 + (SILO.h - 1.6) / 2, z), SIDE);
    b.add(new THREE.ConeGeometry(SILO.r, SILO.cone, seg, 1).translate(x, S + SILO.h + SILO.cone / 2, z), toon(w.paint.roof));
    // (on four legs, a hopper under)
    b.add(new THREE.ConeGeometry(SILO.r * 0.9, 1.3, seg, 1, true).rotateX(Math.PI).translate(x, S + 0.95, z), toon(w.paint.trim));
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) box(b, x + sx * SILO.r * 0.68 - 0.14, S, z + sz * SILO.r * 0.68 - 0.14, x + sx * SILO.r * 0.68 + 0.14, S + 1.6, z + sz * SILO.r * 0.68 + 0.14, STEEL);
  }
  // The gallery: along the silos' tops, and across from the middle one to the mill's roof
  const mill = w.sheds[0].rect;
  const [gx, g0, g1] = [SILOS[0][0], SILOS[0][1], SILOS[SILOS.length - 1][1]];
  box(b, gx - GALLERY.w / 2, GALLERY.y, g0, gx + GALLERY.w / 2, GALLERY.y + GALLERY.h, g1, GREY);
  box(b, mill[2] - 0.4, GALLERY.y, SILOS[1][1] - GALLERY.w / 2, gx, GALLERY.y + GALLERY.h, SILOS[1][1] + GALLERY.w / 2, GREY);
  box(b, mill[2] - 2.4, w.sheds[0].eaves, SILOS[1][1] - 1.4, mill[2] - 0.2, GALLERY.y + GALLERY.h + 0.2, SILOS[1][1] + 1.4, toon(w.paint.wall));
  b.detail(() => {
    for (const [x, z] of SILOS) for (const y of [S + 4, S + 7]) b.add(new THREE.CylinderGeometry(SILO.r + 0.04, SILO.r + 0.04, 0.14, seg, 1, true).translate(x, y, z), toon(w.paint.trim));
  });
}
function canneryExtras(b: Batch, low: boolean) {
  const TANK = toon('#c9d2d2');
  for (const [x, z] of CAN_TANKS) {
    b.add(new THREE.CylinderGeometry(CAN_TANK.r, CAN_TANK.r, CAN_TANK.h - 0.5, low ? 8 : 14, 1).translate(x, S + 0.3 + (CAN_TANK.h - 0.5) / 2, z), TANK);
    b.add(new THREE.SphereGeometry(CAN_TANK.r, low ? 8 : 14, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1).translate(x, S + CAN_TANK.h - 0.2, z), TANK);
    box(b, x - CAN_TANK.r - 0.1, S, z - CAN_TANK.r - 0.1, x + CAN_TANK.r + 0.1, S + 0.3, z + CAN_TANK.r + 0.1, CONCRETE);
  }
}
function sawmillExtras(b: Batch, low: boolean) {
  for (const [x0, z0, x1, z1, h] of TIMBER) {
    box(b, x0, S + 0.15, z0, x1, S + h, z1, WOOD);
    box(b, x0 + 0.3, S, z0, x0 + 0.5, S + 0.15, z1, WOOD_DARK);
    box(b, x1 - 0.5, S, z0, x1 - 0.3, S + 0.15, z1, WOOD_DARK);
    b.detail(() => {
      if (low) return;
      for (let y = S + 0.55; y < S + h - 0.1; y += 0.4) box(b, x0 - 0.01, y, z0 - 0.01, x1 + 0.01, y + 0.04, z1 + 0.01, WOOD_DARK);
    });
  }
}
function depotExtras(b: Batch, low: boolean) {
  const w = worksOf('depot');
  // The weighbridge: a steel plate let into the yard, a yellow line down each side
  const [wx0, wz0, wx1, wz1] = WEIGHBRIDGE;
  box(b, wx0, S, wz0, wx1, S + 0.04, wz1, GREY);
  for (const x of [wx0, wx1 - 0.12]) box(b, x, S + 0.04, wz0, x + 0.12, S + 0.046, wz1, YELLOW);
  // The hut: a box, a flat roof over, a window to the weighbridge
  const [hx0, hz0, hx1, hz1] = HUT.rect;
  box(b, hx0, S, hz0, hx1, S + HUT.h - 0.15, hz1, toon(w.paint.wall));
  box(b, hx0 - 0.2, S + HUT.h - 0.15, hz0 - 0.2, hx1 + 0.2, S + HUT.h, hz1 + 0.2, toon(w.paint.roof));
  pane(b, hx1, S + 1.55, (hz0 + hz1) / 2, [1, 0], 1.1, 0.8, GLASS);
  // The trailers: a box on its wheels, each a colour of its own
  const cols = ['#c9c4b6', '#3f6f8a', '#8a3f34', '#d0b24a'];
  TRAILERS.forEach(([x0, z0, x1, z1, h], i) => {
    box(b, x0, S + 1.05, z0, x1, S + h, z1, toon(cols[i % cols.length]));
    box(b, x0 + 0.15, S + 0.85, z0 + 0.2, x1 - 0.15, S + 1.05, z1 - 0.2, STEEL);
    for (const z of [z1 - 1.0, z1 - 2.1]) for (const x of [x0 + 0.25, x1 - 0.25]) b.add(new THREE.CylinderGeometry(0.45, 0.45, 0.3, low ? 8 : 12).rotateZ(Math.PI / 2).translate(x, S + 0.45, z), TYRE);
    b.detail(() => {
      for (const x of [x0 + 0.4, x1 - 0.4]) box(b, x - 0.06, S, z0 + 1.2, x + 0.06, S + 0.85, z0 + 1.32, STEEL);
      box(b, x0 + 0.1, S + 1.2, z1, x1 - 0.1, S + h - 0.15, z1 + 0.03, GREY);
    });
  });
}
const EXTRAS: Record<Works['id'], (b: Batch, low: boolean) => void> = { foundry: foundryExtras, cement: cementExtras, cannery: canneryExtras, sawmill: sawmillExtras, depot: depotExtras };
/** The land a works' site covers: its sheds and its own things */
const LANDS: Record<Works['id'], Rect[]> = {
  foundry: [[STACK.at[0] - 1, STACK.at[1] - 1, STACK.at[0] + 1, STACK.at[1] + 1]],
  cement: SILOS.map(([x, z]): Rect => [x - SILO.r, z - SILO.r, x + SILO.r, z + SILO.r]),
  cannery: CAN_TANKS.map(([x, z]): Rect => [x - CAN_TANK.r, z - CAN_TANK.r, x + CAN_TANK.r, z + CAN_TANK.r]),
  sawmill: TIMBER.map((t): Rect => [t[0], t[1], t[2], t[3]]),
  depot: [WEIGHBRIDGE, HUT.rect, ...TRAILERS.map((t): Rect => [t[0], t[1], t[2], t[3]])],
};

export function registerWorks(low: boolean) {
  for (const w of WORKS) {
    const rs = [...w.sheds.map((s) => s.rect), ...LANDS[w.id]];
    const rect: Rect = [Math.min(...rs.map((r) => r[0])) - 1, Math.min(...rs.map((r) => r[1])) - 1, Math.max(...rs.map((r) => r[2])) + 1, Math.max(...rs.map((r) => r[3])) + 1];
    site(`ironside works ${w.id}`, rect, (into) => {
      const b = new Batch();
      for (const s of w.sheds) shed(b, s, w, low);
      board(b, w);
      EXTRAS[w.id](b, low);
      b.build(into, { cast: true, receive: true });
    });
  }
}

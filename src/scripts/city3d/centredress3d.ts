/*
 * The community centre done up, drawn (docs/centre-plan.md; the data in centredress.ts): its windows and doors glazed
 * and lit at night, the side windows, the sign, canopy and lamp, the paved forecourt, the bike rack (a bike at it),
 * the bench, planters and noticeboard, the mural on its side and the bins round the back. In the village's lazy chunk
 * only, drawn into the corner shops' site (council3d.ts `drawCornerShops()`, not lifted: the hall's floor is level
 * with the land); the fine pieces near only.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, canvasTex, lit, neon, roundRect, siteMat, toon } from './kit';
import { addSolids } from './solids';
import { addPeople } from './life';
import { PLANT, STONE } from './palette';
import {
  BENCH,
  BINS,
  BIN_SIZE,
  BOARD,
  CANOPY,
  CARDS,
  CENTRE_DRESS_SOLIDS,
  CENTRE_IDLE,
  CENTRE_MOVERS,
  DOOR,
  FORECOURT,
  FRONT_WINDOWS,
  HALF_W,
  HALL,
  HALL_NAME,
  HOOP,
  HOOPS,
  LAMP,
  MURAL_SHAPES,
  MURAL_SIDE,
  PLANTERS,
  PLANTER_R,
  SIDE_WINDOWS,
  SIGN,
  type Opening,
} from './centredress';

const GLASS = neon('#ffd99a', 0.12, 1.05);
const TRIM = toon('#e8e1cf');
const DOORFRAME = toon('#3a3f4a');
const PAVING = toon(STONE.paving);
const MATTING = toon('#3b3542');
const RACK = toon('#9aa3ad');
const SLATS = toon('#7a5638');
const IRON = toon('#1e2128');
const TUB = toon('#8d8a99');
const SHRUB = toon(PLANT.shrub);
const BLOOM = toon('#d9608a');
const CORK = toon('#a97d52');
const BOARD_FRAME = toon('#2f5d46');
const MURAL_BASE = toon('#3b2a6e');
const BIN = toon('#2f4a3a');
const BIN_LID = toon('#26392e');
const BIKE = toon('#2c9a92');
const TYRE = toon('#1b1b1f');
const BULB = neon('#fff1c9', 0.15, 1.9);
const PAINT = new Map<string, THREE.Material>();
const paint = (c: string) => PAINT.get(c) ?? (PAINT.set(c, toon(c)), PAINT.get(c)!);

/** The hall's sign: its made-up name on a dark board, lit by night */
const SIGN_MAT = (() => {
  const W = 512;
  const H = 64;
  const tex = canvasTex(W, H, (c) => {
    c.fillStyle = '#14121f';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = '#2aabee';
    c.lineWidth = 5;
    roundRect(c, 6, 6, W - 12, H - 12, 8);
    c.stroke();
    c.fillStyle = '#fff6e0';
    c.font = `800 32px ${FONT_DISPLAY}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(HALL_NAME, W / 2, H / 2 + 2);
  });
  return siteMat('centre-sign', lit(new THREE.MeshBasicMaterial({ map: tex, toneMapped: true }), 0.95, 1.15));
})();

/* ---------- Helpers (in the hall's frame: `frame()` takes them to the world) ---------- */

function frame() {
  const [nx, nz] = HALL.face;
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)).setPosition(HALL.at[0], HALL.base, HALL.at[1]);
}
const bare = (g: THREE.BufferGeometry) => (g.deleteAttribute('uv'), g);
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => bare(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
/** A rod `t` thick from a to b */
function rod(a: THREE.Vector3, b: THREE.Vector3, t: number) {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = bare(new THREE.BoxGeometry(t, t, d.length()));
  g.lookAt(d);
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
/** A pane facing out of the front (+z) */
const pane = (o: Opening, z: number) => bare(new THREE.PlaneGeometry(o.w, o.y1 - o.y0).translate(o.u, (o.y0 + o.y1) / 2, z));
/** A window's frame, mullion and sill, on the front */
function frameOf(o: Opening, sill: boolean, t = 0.06) {
  const [x0, x1] = [o.u - o.w / 2, o.u + o.w / 2];
  const cy = (o.y0 + o.y1) / 2;
  const h = o.y1 - o.y0;
  const gs = [box(t, h + t, 0.05, x0, cy, 0.03), box(t, h + t, 0.05, x1, cy, 0.03), box(o.w + t, t, 0.05, o.u, o.y1, 0.03), box(t * 0.7, h, 0.04, o.u, cy, 0.03)];
  gs.push(sill ? box(o.w + 0.16, 0.06, 0.14, o.u, o.y0 - 0.03, 0.07) : box(o.w + t, t, 0.05, o.u, o.y0, 0.03));
  return gs;
}
/** Into the side wall facing +x (`side` 1) or -x (-1): a front-facing piece at `u` along the front turned onto it */
function ontoSide(g: THREE.BufferGeometry, side: -1 | 1) {
  // (the front's x becomes the depth back from the front, -z; its +z out becomes out of the side)
  return g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -side), new THREE.Vector3(0, 1, 0), new THREE.Vector3(side, 0, 0))).translate(side * HALF_W, 0, 0);
}

/* ---------- The drawing ---------- */

export function drawCentreDress(b: Batch, low: boolean) {
  const M = frame();
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g.applyMatrix4(M), m);

  // Phase 1: glazed again where the plywood was, lit at night; frames and sills in the trim's cream
  for (const o of FRONT_WINDOWS) {
    add(pane(o, 0.012), GLASS);
    for (const g of frameOf(o, true)) add(g, TRIM);
  }
  add(pane(DOOR, 0.012), GLASS);
  for (const g of frameOf(DOOR, false, 0.08)) add(g, DOORFRAME);
  // (the doors' push bars)
  if (!low) b.detail(() => [-0.35, 0.35].forEach((x) => add(box(0.5, 0.04, 0.05, x, 1.05, 0.06), DOORFRAME)));
  const windowSide = (-MURAL_SIDE) as -1 | 1;
  for (const o of SIDE_WINDOWS) {
    add(ontoSide(pane(o, 0.012), windowSide), GLASS);
    for (const g of frameOf(o, true)) add(ontoSide(g, windowSide), TRIM);
  }
  // The sign over the door, the canopy under it, the lamp under that
  add(box(SIGN.w + 0.1, SIGN.y1 - SIGN.y0 + 0.1, 0.06, 0, (SIGN.y0 + SIGN.y1) / 2, 0.035), DOORFRAME);
  const s = new THREE.PlaneGeometry(SIGN.w, SIGN.y1 - SIGN.y0).translate(0, (SIGN.y0 + SIGN.y1) / 2, 0.072);
  add(s, SIGN_MAT);
  add(box(CANOPY.w, CANOPY.t, CANOPY.out, 0, CANOPY.y + CANOPY.t / 2, CANOPY.out / 2 + 0.005), TRIM);
  add(box(CANOPY.w + 0.04, 0.1, 0.05, 0, CANOPY.y + 0.05, CANOPY.out + 0.03), DOORFRAME);
  add(box(0.3, 0.07, 0.3, 0, LAMP.y + 0.085, LAMP.z), DOORFRAME);
  add(box(0.24, 0.02, 0.24, 0, LAMP.y + 0.045, LAMP.z), BULB);

  // Phase 2: the forecourt, level with the floor, its slab down into the land at the front; a mat at the door
  const top = FORECOURT.top;
  const under = HALL.low - HALL.base - 0.12;
  add(box(FORECOURT.x1 - FORECOURT.x0, top - under, FORECOURT.z1 - FORECOURT.z0 - 0.005, (FORECOURT.x0 + FORECOURT.x1) / 2, (top + under) / 2, (FORECOURT.z0 + FORECOURT.z1 + 0.005) / 2), PAVING);
  add(box(DOOR.w - 0.2, 0.012, 0.8, 0, top + 0.006, 0.45), MATTING);
  // The bike rack: three hoops out from the wall
  for (const [x, z] of HOOPS) {
    const [z0, z1] = [z - HOOP.len / 2, z + HOOP.len / 2];
    add(box(0.05, HOOP.h, 0.05, x, top + HOOP.h / 2, z0), RACK);
    add(box(0.05, HOOP.h, 0.05, x, top + HOOP.h / 2, z1), RACK);
    add(box(0.05, 0.05, HOOP.len + 0.05, x, top + HOOP.h, z), RACK);
  }
  // A bike locked to the middle hoop
  if (!low)
    b.detail(() => {
      const [hx, hz] = HOOPS[1];
      const x = hx + 0.12;
      const y = top + 0.34;
      const [rz, fz] = [hz - 0.52, hz + 0.52];
      for (const wz of [rz, fz]) add(bare(new THREE.TorusGeometry(0.31, 0.025, 6, 18).rotateY(Math.PI / 2).translate(x, y, wz)), TYRE);
      const V = (a: number, c: number) => new THREE.Vector3(x, a, c);
      const seat = V(y + 0.48, hz - 0.22);
      const head = V(y + 0.5, hz + 0.34);
      const crank = V(y + 0.02, hz - 0.04);
      for (const [a, c] of [
        [V(y, rz), crank],
        [V(y, rz), seat],
        [seat, crank],
        [seat, head],
        [head, crank],
        [head, V(y, fz)],
      ])
        add(rod(a, c, 0.035), BIKE);
      add(box(0.06, 0.04, 0.22, x, seat.y + 0.05, seat.z), IRON);
      add(box(0.46, 0.03, 0.03, x, head.y + 0.12, head.z - 0.04), IRON);
    });
  // The bench under the window, its back to the wall
  {
    const { x, z, w, d, seat } = BENCH;
    add(box(w, 0.05, d, x, top + seat, z), SLATS);
    add(box(w, 0.28, 0.04, x, top + seat + 0.2, z - d / 2 + 0.02), SLATS);
    for (const e of [-1, 1]) add(box(0.05, seat, d - 0.04, x + e * (w / 2 - 0.1), top + seat / 2, z), IRON);
  }
  // The planters, a shrub in flower in each
  for (const [x, z] of PLANTERS) {
    add(bare(new THREE.CylinderGeometry(PLANTER_R, PLANTER_R * 0.85, 0.5, 10).translate(x, top + 0.25, z)), TUB);
    add(bare(new THREE.IcosahedronGeometry(PLANTER_R * 0.95, 0).scale(1, 0.75, 1).translate(x, top + 0.68, z)), SHRUB);
    if (!low) b.detail(() => add(bare(new THREE.IcosahedronGeometry(0.11, 0).translate(x + 0.08, top + 0.86, z + 0.06)), BLOOM));
  }
  // The noticeboard by the door: a frame, the cork, the cards pinned to it (no words)
  {
    const cy = (BOARD.y0 + BOARD.y1) / 2;
    const h = BOARD.y1 - BOARD.y0;
    add(box(BOARD.w + 0.08, h + 0.08, 0.05, BOARD.u, cy, 0.03), BOARD_FRAME);
    add(bare(new THREE.PlaneGeometry(BOARD.w, h).translate(BOARD.u, cy, 0.058)), CORK);
    if (!low)
      b.detail(() => {
        for (const c of CARDS) {
          const g = bare(new THREE.PlaneGeometry(c.w, c.h).rotateZ(c.tilt));
          add(g.translate(BOARD.u + (c.u * BOARD.w) / 2.4, BOARD.y0 + 0.06 + c.v * (h - 0.12), 0.064), paint(c.colour));
        }
      });
  }

  // Phase 3: the mural on its side (no words), on a painted ground; the bins round the back
  const muralSide = MURAL_SIDE;
  const onWall = (g: THREE.BufferGeometry, u: number, v: number, out: number) => ontoSide(g.translate(u, v, out), muralSide);
  // (drawn as on the front, its x the depth back: mirrored on the -x side so it reads front to back)
  const flip = muralSide === -1 ? -1 : 1;
  add(onWall(bare(new THREE.PlaneGeometry(6.4, 2.5)), flip * 3.5, 1.5, 0.006), MURAL_BASE);
  for (const sh of MURAL_SHAPES) {
    let g: THREE.BufferGeometry;
    if (sh.kind === 'disc') g = new THREE.CircleGeometry(sh.r, low ? 12 : 24);
    else if (sh.kind === 'ring') g = new THREE.RingGeometry(sh.r * 0.58, sh.r, low ? 12 : 24);
    else if (sh.kind === 'star') {
      const p = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? sh.r * 0.45 : sh.r;
        if (i) p.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        else p.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g = new THREE.ShapeGeometry(p);
    } else {
      // (a wave along the wall's foot: a wavy top, a flat bottom on the mural's ground)
      const p = new THREE.Shape();
      const n = low ? 10 : 24;
      p.moveTo(-sh.r, -sh.v + 0.25);
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        p.lineTo(-sh.r + 2 * sh.r * k, 0.2 * Math.sin(k * Math.PI * 3));
      }
      p.lineTo(sh.r, -sh.v + 0.25);
      g = new THREE.ShapeGeometry(p);
    }
    add(onWall(bare(g), flip * sh.u, sh.v, sh.kind === 'wave' ? 0.012 : 0.018), paint(sh.colour));
  }
  for (const [x, z] of BINS) {
    add(box(BIN_SIZE.w, BIN_SIZE.h - 0.06, BIN_SIZE.d, x, (BIN_SIZE.h - 0.06) / 2 + (HALL.low - HALL.base), z), BIN);
    add(box(BIN_SIZE.w + 0.04, 0.06, BIN_SIZE.d + 0.04, x, BIN_SIZE.h - 0.03 + (HALL.low - HALL.base), z), BIN_LID);
  }
}

/** On the main thread: the rack, bench, planters and bins join the grids, and its people come and go */
export function registerCentreDress(low: boolean) {
  addSolids(CENTRE_DRESS_SOLIDS, false);
  addPeople(
    CENTRE_IDLE.filter((_, i) => !low || i % 2 === 0),
    CENTRE_MOVERS.filter((p) => !(low && p.trim)),
  );
}

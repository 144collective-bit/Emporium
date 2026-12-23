/*
 * The Brook & Lantern's room drawn (docs/pub-inside-plan.md, the owner's ask, 2026-12-05; the layout is pubroom.ts and pubfurniture.ts),
 * in the village's chunk (highroad3d.ts `registerHighRoad()` makes its site): a boarded floor (the snug carpeted), dark
 * panelling to the dado rail and warm ochre over it (the snug's deep red), a cream ceiling crossed by dark beams; the
 * bar in mahogany with its brass foot rail, pumps and pint glasses, the back bar's lit shelves of bottles and its
 * mirror; oxblood booths under the front windows, round tables and stools, the pool table under its lamp, the dartboard
 * in its open cabinet over the oche with the chalkboard beside it (scribbles, no numbers), the fire in its brick breast
 * with a brass fender, a picture over the mantel, the settle and two leather armchairs, the jukebox, the snug's
 * partition with its arch, its bench, table and stools; wall lamps, pendants over the bar, the side and back windows
 * seen from in, and framed pictures (made-up scenes: no words).
 *
 * Lit from inside as Degen's house is (home3d.ts): the shared neon paint, no light from the sky and no shadows, each
 * box's top and its two kinds of side in three shades so the shapes read; a lit room by day and at night, all under the
 * bloom's threshold but the fire's flame and the bulbs, which are small. The floor, walls, ceiling, bar and booths at
 * every distance (seen through the windows); the rest near only; phones leave out the finest (the bottles, the balls,
 * the scribbles, the pictures' scenes).
 */
import * as THREE from 'three';
import { Batch, lit, neon } from './kit';
import { boardFace } from './tablegame3d';
import { site } from './tilework';
import { PUB_DOORS, shopFoot } from './highroad';
import { PUB, PUB_FRONT, SIDE_WINDOWS, BACK_WINDOWS } from './pubdress';
import { ARMCHAIR, ARMCHAIRS, BAR, BAR_STOOLS, BAR_STOOL_V, BOOTH, BOOTHS, DARTS, FIRE, JUKEBOX, POOL, ROOM, ROUND, ROUND_TABLES, SETTLE, SNUG, STOOL } from './pubfurniture';

type Rect = [number, number, number, number];

/* ---------- The paint: lit from inside, three shades a box ---------- */

const DAY = 0.92;
const NIGHT = 0.78;
const [TOP, SIDE_V, SIDE_X] = [1, 0.84, 0.72];
const shades = new Map<string, THREE.Material>();
function paint(hex: string, k = 1) {
  const key = `${hex}:${k}`;
  let m = shades.get(key);
  if (!m) shades.set(key, (m = neon(new THREE.Color(hex).multiplyScalar(k), DAY, NIGHT)));
  return m;
}
/** The fire's flame, the bulbs and the jukebox's front: small and bright */
const FLAME = neon('#ffa24a', 1.1, 1.35);
const BULB = neon('#ffe2a8', 0.9, 1.4);
const JUKE = neon('#ffb86a', 0.8, 1.15);
const JUKE_PINK = neon('#ff4fd8', 0.55, 0.9);
/** The side and back windows from in: the day's pale sky, dark at night */
const WINDOW_IN = neon('#cfe3ef', 0.95, 0.22);
const MIRROR = neon('#b7c9d1', 0.7, 0.62);
/** The dartboard's face (tablegame3d.ts), lit as the room is; made once */
let face: THREE.Material | null = null;
const FACE = () => (face ??= lit(new THREE.MeshBasicMaterial({ map: boardFace() }), DAY, NIGHT));
/** The cue rack's middle along the Bell Street wall (between the side door's picture and the wall lamp) */
const CUE_RACK = -5.25;

const C = {
  boards: '#5b3a24',
  carpet: '#7a2430',
  panel: '#4a2c1c',
  rail: '#6b4226',
  wall: '#c49a63',
  snugWall: '#7a2c2c',
  ceiling: '#e2d3ae',
  beam: '#3b2616',
  mahogany: '#4a2418',
  barTop: '#6b3420',
  brass: '#c9a14a',
  shelf: '#3b2016',
  oxblood: '#6e1f2a',
  wood: '#5a3420',
  felt: '#1f6b3a',
  pocket: '#141414',
  brick: '#8a3a28',
  firebox: '#1b1412',
  stone: '#8c8478',
  leather: '#7a3e1e',
  chalk: '#1c2420',
  chalkMark: '#d8d8d0',
  board: '#e9dcc0',
  black: '#1a1a1a',
  red: '#b82a2a',
  green: '#2a7a3a',
  beer: '#d99a2b',
  stout: '#1e1410',
  cream: '#efe4c8',
  shade: '#2f4a3a',
};
const BOTTLES = ['#2f6a4a', '#7a1f2b', '#c9a85a', '#5a7fa8', '#d9d1c2'];
/** The pictures' scenes: sky, hills, fields (made up, no words) */
const SCENES = [
  ['#9fc3d9', '#5f8a4a', '#c9b45a'],
  ['#e8b27a', '#6a5a7a', '#3f6a4a'],
  ['#bcd0d8', '#4a6a7a', '#8a9a5a'],
];

/* ---------- In the pub's frame (x along its front, z = v out of it, y up from its floor) ---------- */

function frame() {
  const [nx, nz] = PUB.face;
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)).setPosition(PUB.at[0], PUB.base, PUB.at[1]);
}

/** The pub's room, a site of its own (no shadows, no lift: it stands level on the pub's base, as the pub does) */
export function registerPubInside(low: boolean) {
  const foot = shopFoot(PUB);
  const rect: Rect = [Math.min(...foot.map((p) => p[0])) - 1, Math.min(...foot.map((p) => p[1])) - 1, Math.max(...foot.map((p) => p[0])) + 1, Math.max(...foot.map((p) => p[1])) + 1];
  site('village pub inside', rect, (into) => {
    const b = new Batch();
    drawRoom(b, low);
    b.build(into, { cast: false, receive: false, lift: false });
  });
}

function drawRoom(b: Batch, low: boolean) {
  const M = frame();
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => {
    if (g.getAttribute('uv')) g.deleteAttribute('uv');
    b.add(g.applyMatrix4(M), m);
  };
  /** A plane w by h turned by rx, ry, its middle at x, y, z */
  const sheet = (w: number, h: number, rx: number, ry: number, x: number, y: number, z: number, m: THREE.Material) => add(new THREE.PlaneGeometry(w, h).rotateX(rx).rotateY(ry).translate(x, y, z), m);
  /** A box x0..x1, y0..y1, z0..z1: its top and four sides in their shades (`bottom`: its underside too) */
  const cube = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hex: string, bottom = false) => {
    const [cx, cy, cz, w, h, d] = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0];
    sheet(w, d, -Math.PI / 2, 0, cx, y1, cz, paint(hex, TOP));
    if (bottom) sheet(w, d, Math.PI / 2, 0, cx, y0, cz, paint(hex, SIDE_X));
    sheet(w, h, 0, 0, cx, cy, z1, paint(hex, SIDE_V));
    sheet(w, h, 0, Math.PI, cx, cy, z0, paint(hex, SIDE_V));
    sheet(d, h, 0, Math.PI / 2, x1, cy, cz, paint(hex, SIDE_X));
    sheet(d, h, 0, -Math.PI / 2, x0, cy, cz, paint(hex, SIDE_X));
  };
  /** A round thing: r0 at its top, r1 at its foot, y0 to y1 */
  const drum = (x: number, z: number, r0: number, r1: number, y0: number, y1: number, m: THREE.Material, n = 8) => add(new THREE.CylinderGeometry(r0, r1, y1 - y0, n).translate(x, (y0 + y1) / 2, z), m);
  /** A thin rod from p to q */
  const rod = (p: THREE.Vector3, q: THREE.Vector3, r: number, m: THREE.Material) => {
    const dir = q.clone().sub(p);
    const g = new THREE.CylinderGeometry(r, r, dir.length(), 4);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    add(g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), m);
  };
  const { x0, x1, v0, v1, ceil } = ROOM;
  /** The room's surfaces off the shell's: the linings 12 mm in from its walls (a window's glass between, 5 mm off
   * the brick), the floor and ceiling 5 mm */
  const E = 0.012;
  const E5 = 0.005;

  /* ----- The floor and ceiling ----- */
  sheet(x1 - x0, v1 - v0, -Math.PI / 2, 0, (x0 + x1) / 2, E5, (v0 + v1) / 2, paint(C.boards, 0.9));
  // (the snug carpeted, a hand over the boards)
  const sw = SNUG.wall;
  sheet(sw.x[1] - x0, sw.v - v0, -Math.PI / 2, 0, (x0 + sw.x[1]) / 2, 0.015, (sw.v + v0) / 2, paint(C.carpet, 0.9));
  sheet(x1 - x0, v1 - v0, Math.PI / 2, 0, (x0 + x1) / 2, ceil - E5, (v0 + v1) / 2, paint(C.ceiling, 0.95));
  // (beams across, every 1.4 along)
  for (let x = x0 + 0.9; x < x1 - 0.3; x += 1.4) cube(x - 0.07, x + 0.07, ceil - 0.11, ceil - 2 * E, v0, v1, C.beam, true);
  // (the boards' joints, near only)
  if (!low) b.detail(() => {
    for (let v = v0 + 0.22; v < v1; v += 0.22) sheet(x1 - x0, 0.006, -Math.PI / 2, 0, (x0 + x1) / 2, 0.0095, v, paint(C.boards, 0.7));
  });

  /* ----- The walls' inner faces: panelling to the dado rail, the paint over it, the openings left ----- */
  const DADO = 0.42;
  /** A run of wall facing into the room along x (z fixed, `turn` 0 faces +z, PI faces -z) between a and c, round
   * the openings (from, to, y0, y1) */
  const wallX = (z: number, a: number, c: number, turn: number, holes: [number, number, number, number][], upper: string) => {
    const bands: [number, number, string, number][] = [
      [0, DADO, C.panel, 1],
      [DADO, ceil - E, upper, 1],
    ];
    for (const [y0, y1, hex, k] of bands) {
      let x = a;
      const cut = holes.filter((h) => h[3] > y0 && h[2] < y1).sort((p, q) => p[0] - q[0]);
      for (const [h0, h1, hy0, hy1] of cut) {
        if (h0 > x) sheet(h0 - x, y1 - y0, 0, turn, (x + h0) / 2, (y0 + y1) / 2, z, paint(hex, k));
        if (hy0 > y0) sheet(h1 - h0, Math.min(hy0, y1) - y0, 0, turn, (h0 + h1) / 2, (y0 + Math.min(hy0, y1)) / 2, z, paint(hex, k));
        if (hy1 < y1) sheet(h1 - h0, y1 - Math.max(hy1, y0), 0, turn, (h0 + h1) / 2, (Math.max(hy1, y0) + y1) / 2, z, paint(hex, k));
        x = h1;
      }
      if (c > x) sheet(c - x, y1 - y0, 0, turn, (x + c) / 2, (y0 + y1) / 2, z, paint(hex, k));
    }
    // (the dado rail, round the openings that go below it)
    const [r0, r1] = turn === 0 ? [z, z + 0.025] : [z - 0.025, z];
    let x = a;
    for (const [h0, h1] of holes.filter((h) => h[2] < DADO + 0.02).sort((p, q) => p[0] - q[0])) {
      if (h0 > x) cube(x, h0, DADO - 0.015, DADO + 0.015, r0, r1, C.rail);
      x = h1;
    }
    if (c > x) cube(x, c, DADO - 0.015, DADO + 0.015, r0, r1, C.rail);
  };
  /** The same along v (x fixed, `turn` PI / 2 faces +x, -PI / 2 faces -x) */
  const wallV = (x: number, a: number, c: number, turn: number, holes: [number, number, number, number][], upper: string) => {
    for (const [y0, y1, hex] of [
      [0, DADO, C.panel],
      [DADO, ceil - E, upper],
    ] as [number, number, string][]) {
      let v = a;
      const cut = holes.filter((h) => h[3] > y0 && h[2] < y1).sort((p, q) => p[0] - q[0]);
      for (const [h0, h1, hy0, hy1] of cut) {
        if (h0 > v) sheet(h0 - v, y1 - y0, 0, turn, x, (y0 + y1) / 2, (v + h0) / 2, paint(hex));
        if (hy0 > y0) sheet(h1 - h0, Math.min(hy0, y1) - y0, 0, turn, x, (y0 + Math.min(hy0, y1)) / 2, (h0 + h1) / 2, paint(hex));
        if (hy1 < y1) sheet(h1 - h0, y1 - Math.max(hy1, y0), 0, turn, x, (Math.max(hy1, y0) + y1) / 2, (h0 + h1) / 2, paint(hex));
        v = h1;
      }
      if (c > v) sheet(c - v, y1 - y0, 0, turn, x, (y0 + y1) / 2, (v + c) / 2, paint(hex));
    }
    let v = a;
    const out = turn > 0 ? [x, x + 0.025] : [x - 0.025, x];
    for (const [h0, h1] of holes.filter((h) => h[2] < DADO + 0.02).sort((p, q) => p[0] - q[0])) {
      if (h0 > v) cube(out[0], out[1], DADO - 0.015, DADO + 0.015, v, h0, C.rail);
      v = h1;
    }
    if (c > v) cube(out[0], out[1], DADO - 0.015, DADO + 0.015, v, c, C.rail);
  };
  const F = PUB_FRONT;
  const fd = PUB_DOORS.front;
  // The front: its windows (their whole opening) and the door
  wallX(v1 - E, x0, x1, Math.PI, [...F.windows.map((m): [number, number, number, number] => [m - F.winW / 2, m + F.winW / 2, F.winY[0], F.winY[1]]), [fd.x - fd.half, fd.x + fd.half, 0, F.fanTop]], C.wall);
  // The back: the back door, the snug's two windows (the back bar's behind its shelves); its east half behind the bar
  const bd = PUB_DOORS.back;
  const snugWins = BACK_WINDOWS.filter((x) => x < SNUG.side.x);
  wallX(v0 + E, x0, SNUG.side.x, 0, snugWins.map((x): [number, number, number, number] => [x - 0.35, x + 0.35, 0.4, 1.0]), C.snugWall);
  wallX(v0 + E, SNUG.side.x, x1, 0, [[bd.x - bd.half, bd.x + bd.half, 0, 0.98]], C.wall);
  // The west wall (the fire's breast stands out from it; the snug's stretch red), the east (the side door, its windows)
  wallV(x0 + E, sw.v, v1, Math.PI / 2, [], C.wall);
  wallV(x0 + E, v0, sw.v, Math.PI / 2, [], C.snugWall);
  const sd = PUB_DOORS.side;
  wallV(x1 - E, v0, v1, -Math.PI / 2, [[sd.v - sd.half, sd.v + sd.half, 0, 0.98], ...SIDE_WINDOWS.ground.map((v): [number, number, number, number] => [v - 0.35, v + 0.35, 0.4, 1.0])], C.wall);
  // (the side and back windows from in, a little behind the wall's face, with a sill and glazing bars)
  const winIn = (x: number, z: number, turn: number, along: 'x' | 'v') => {
    sheet(0.7, 0.6, 0, turn, x, 0.7, z, WINDOW_IN);
    // (its glazing bars, on phones too: a blank pale pane without them, the loop's H49)
    for (const d of [-0.12, 0.12]) {
      if (along === 'x') cube(x + d - 0.006, x + d + 0.006, 0.4, 1.0, z, z + 0.012, C.panel);
      else cube(x - 0.012, x, 0.4, 1.0, z + d - 0.006, z + d + 0.006, C.panel);
    }
  };
  for (const x of snugWins) {
    winIn(x, v0 + E5, 0, 'x');
    cube(x - 0.4, x + 0.4, 0.36, 0.4, v0, v0 + 0.06, C.rail);
  }
  for (const v of SIDE_WINDOWS.ground) {
    winIn(x1 - E5, v, -Math.PI / 2, 'v');
    cube(x1 - 0.06, x1, 0.36, 0.4, v - 0.4, v + 0.4, C.rail);
  }
  // (the front windows' and the door's reveals through the front wall's depth)
  for (const m of F.windows) cube(m - F.winW / 2 - 0.04, m + F.winW / 2 + 0.04, F.winY[0] - 0.03, F.winY[0], v1 - 0.02, v1 + 0.05, C.rail);

  /* ----- The bar ----- */
  const ct = BAR.counter;
  const rt = BAR.ret;
  const bk = BAR.back;
  // (its body in mahogany, a top that overhangs on the room's side, panels down its front)
  cube(ct.x[0], ct.x[1] - E, 0, ct.h - 0.04, ct.v[0], ct.v[1], C.mahogany);
  cube(ct.x[0] - 0.03, ct.x[1] - E, ct.h - 0.04, ct.h, ct.v[0], ct.v[1] + 0.06, C.barTop);
  cube(rt.x[0], rt.x[1], 0, rt.h - 0.04, rt.v[0], rt.v[1], C.mahogany);
  cube(rt.x[0] - 0.06, rt.x[1], rt.h - 0.04, rt.h, rt.v[0], rt.v[1] + 0.06, C.barTop);
  // The back bar: its cupboard, shelves up the wall over it and the mirror between
  cube(bk.x[0], bk.x[1] - E, 0, 0.5, bk.v[0] + E, bk.v[1], C.mahogany);
  cube(bk.x[0], bk.x[1] - E, 0.5, 0.53, bk.v[0] + E, bk.v[1] + 0.03, C.barTop);
  sheet(bk.x[1] - bk.x[0] - 0.4, 0.42, 0, 0, (bk.x[0] + bk.x[1]) / 2, 0.8, bk.v[0] + 0.02, MIRROR);
  for (const y of [0.62, 0.86, 1.08]) cube(bk.x[0] + 0.05, bk.x[1] - 0.05, y - 0.015, y, bk.v[0] + E, bk.v[0] + 0.16, C.shelf);
  for (const x of [bk.x[0] + 0.05, (bk.x[0] + bk.x[1]) / 2, bk.x[1] - 0.08]) cube(x - 0.03, x + 0.03, 0.53, 1.1, bk.v[0] + E, bk.v[0] + 0.16, C.shelf);
  b.detail(() => {
    // (the brass foot rail along the counter's front, on its brackets)
    rod(new THREE.Vector3(ct.x[0] - 0.3, 0.08, ct.v[1] + 0.1), new THREE.Vector3(ct.x[1] - 0.02, 0.08, ct.v[1] + 0.1), 0.012, paint(C.brass));
    for (let x = ct.x[0]; x < ct.x[1]; x += 0.8) cube(x - 0.01, x + 0.01, 0.06, 0.1, ct.v[1], ct.v[1] + 0.1, C.brass);
    // (the counter front's panels)
    for (let x = ct.x[0] + 0.1; x < ct.x[1] - 0.3; x += 0.55) cube(x, x + 0.42, 0.1, ct.h - 0.12, ct.v[1], ct.v[1] + 0.012, C.barTop);
    // (the pumps: three pairs of handles on brass, the drip trays)
    for (const x of [1.75, 2.9, 4.05]) {
      cube(x - 0.2, x + 0.2, ct.h, ct.h + 0.012, ct.v[0] + 0.12, ct.v[0] + 0.3, C.shelf);
      for (const dx of [-0.1, 0.1]) {
        drum(x + dx, ct.v[0] + 0.21, 0.012, 0.015, ct.h, ct.h + 0.1, paint(C.brass), 6);
        drum(x + dx, ct.v[0] + 0.21, 0.014, 0.012, ct.h + 0.1, ct.h + 0.2, paint(dx < 0 ? C.cream : C.black), 6);
      }
    }
    // (pint glasses: on the counter by the regulars, and a few on the tables)
    for (const [x, z, k] of [[2.85, ct.v[1] - 0.06, 0], [4.35, ct.v[1] - 0.06, 1], [1.4, ct.v[1] - 0.1, 0]] as [number, number, number][]) drum(x, z, 0.024, 0.02, ct.h, ct.h + 0.08, paint(k ? C.stout : C.beer), 8);
    for (const [x, z, k] of [[-1.85, -0.75, 0], [-1.85, -1.1, 1], [ROUND_TABLES[1][0] + 0.08, ROUND_TABLES[1][1], 0], [SNUG.table.at[0], SNUG.table.at[1] - 0.1, 1]] as [number, number, number][])
      drum(x, z, 0.024, 0.02, BOOTH.table.h, BOOTH.table.h + 0.08, paint(k ? C.stout : C.beer), 8);
    if (low) return;
    // (the back bar's bottles on its shelves; the optics upside down under the top one)
    let n = 0;
    for (const y of [0.62, 0.86]) for (let x = bk.x[0] + 0.12; x < bk.x[1] - 0.12; x += 0.085, n++) if (n % 7 !== 3) drum(x, bk.v[0] + 0.09, 0.018, 0.022, y, y + 0.1 + (n % 3) * 0.015, paint(BOTTLES[n % BOTTLES.length]), 6);
    for (let x = 2.0; x < 4.0; x += 0.16) drum(x, bk.v[0] + 0.09, 0.022, 0.016, 0.94, 1.06, paint(BOTTLES[(n++ + 2) % BOTTLES.length]), 6);
  });

  /* ----- The booths ----- */
  const bt = BOOTH.table;
  const bn = BOOTH.bench;
  for (const m of BOOTHS) {
    cube(m - bt.half, m + bt.half, bt.h - 0.03, bt.h, bt.v[0], bt.v[1], C.wood);
    cube(m - 0.04, m + 0.04, 0, bt.h - 0.03, (bt.v[0] + bt.v[1]) / 2 - 0.04, (bt.v[0] + bt.v[1]) / 2 + 0.04, C.shelf);
    for (const k of [-1, 1]) {
      // (from its outer edge, away from the table, in toward it: its high back, the back's cushion, the seat's)
      const o = m + k * bn.to;
      const i = m + k * bn.from;
      const at = (d: number) => o - k * d;
      const span = (p: number, q: number): [number, number] => [Math.min(p, q), Math.max(p, q)];
      cube(...span(o, i), 0, bn.seat - 0.06, bn.v[0], bn.v[1], C.panel);
      cube(...span(at(0.08), i), bn.seat - 0.06, bn.seat, bn.v[0] + 0.04, bn.v[1] - 0.04, C.oxblood);
      cube(...span(o, at(0.08)), 0, bn.back, bn.v[0], bn.v[1], C.panel);
      cube(...span(at(0.08), at(0.12)), bn.seat, bn.back - 0.06, bn.v[0] + 0.04, bn.v[1] - 0.04, C.oxblood);
    }
  }

  /* ----- The stools, the round tables ----- */
  const stool = (x: number, z: number, h: number) => {
    drum(x, z, STOOL.r * 0.9, STOOL.r * 0.9, h - 0.04, h, paint(C.oxblood), 10);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(new THREE.Vector3(x + dx * 0.045, h - 0.04, z + dz * 0.045), new THREE.Vector3(x + dx * 0.075, 0, z + dz * 0.075), 0.01, paint(C.wood, SIDE_X));
    cube(x - 0.07, x + 0.07, h * 0.35, h * 0.35 + 0.012, z - 0.07, z + 0.07, C.brass);
  };
  for (const x of BAR_STOOLS) stool(x, BAR_STOOL_V, STOOL.h);
  for (const [x, z] of ROUND_TABLES) {
    drum(x, z, ROUND.r, ROUND.r, ROUND.h - 0.03, ROUND.h, paint(C.wood), 14);
    drum(x, z, 0.025, 0.03, 0.03, ROUND.h - 0.03, paint(C.black), 6);
    drum(x, z, 0.14, 0.16, 0, 0.03, paint(C.black), 10);
    for (const [px, pz] of [[x - ROUND.stool, z], [x + ROUND.stool, z], [x, z - ROUND.stool]]) stool(px, pz, STOOL.low);
  }

  /* ----- The pool table and its lamp ----- */
  const [px, pz] = POOL.at;
  const [ha, hc] = [POOL.along / 2, POOL.across / 2];
  cube(px - ha, px + ha, POOL.h - 0.1, POOL.h - 0.02, pz - hc, pz + hc, C.shelf);
  sheet(POOL.along - 0.12, POOL.across - 0.12, -Math.PI / 2, 0, px, POOL.h - 0.015, pz, paint(C.felt));
  for (const [a, c, z0, z1] of [[-ha, ha, -hc, -hc + 0.06], [-ha, ha, hc - 0.06, hc], [-ha, -ha + 0.06, -hc, hc], [ha - 0.06, ha, -hc, hc]]) cube(px + a, px + c, POOL.h - 0.02, POOL.h, pz + z0, pz + z1, C.wood);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cube(px + dx * (ha - 0.12) - 0.05, px + dx * (ha - 0.12) + 0.05, 0, POOL.h - 0.1, pz + dz * (hc - 0.1) - 0.05, pz + dz * (hc - 0.1) + 0.05, C.shelf);
  b.detail(() => {
    for (const dx of [-1, 0, 1]) for (const dz of [-1, 1]) drum(px + dx * (ha - 0.07), pz + dz * (hc - 0.07), 0.022, 0.022, POOL.h - 0.012, POOL.h - 0.006, paint(C.pocket), 8);
    // (the lamp: a long green shade on two chains, the bulbs' glow under it)
    cube(px - 0.36, px + 0.36, 0.98, 1.04, pz - 0.08, pz + 0.08, C.shade, true);
    for (const dx of [-0.22, 0, 0.22]) sheet(0.12, 0.06, Math.PI / 2, 0, px + dx, 0.975, pz, BULB);
    for (const dx of [-0.3, 0.3]) rod(new THREE.Vector3(px + dx, 1.04, pz), new THREE.Vector3(px + dx, ceil - 0.11, pz), 0.004, paint(C.black));
    // (the table rests empty between games: a game's balls and cue are pubgames3d.ts's. The cues in their rack on the
    // Bell Street wall: a rail at the top with their tips in it, a block at the foot)
    const rv = CUE_RACK;
    cube(x1 - E - 0.05, x1 - E, 0.8, 0.86, rv - 0.16, rv + 0.16, C.wood);
    cube(x1 - E - 0.06, x1 - E, 0.02, 0.07, rv - 0.16, rv + 0.16, C.wood);
    for (const dv of [-0.1, 0, 0.1]) rod(new THREE.Vector3(x1 - E - 0.045, 0.07, rv + dv), new THREE.Vector3(x1 - E - 0.03, 0.9, rv + dv), 0.007, paint(C.cream));
  });

  /* ----- The darts ----- */
  const dv = DARTS.v;
  const wx = x1 - E;
  // (the cabinet open either side of the board, the board in its rings, the oche's brass strip, the chalkboard)
  cube(wx - 0.04, wx, DARTS.y - 0.2, DARTS.y + 0.2, dv - 0.2, dv + 0.2, C.wood);
  for (const k of [-1, 1]) cube(wx - 0.2, wx - 0.17, DARTS.y - 0.2, DARTS.y + 0.2, dv + k * 0.2 - (k < 0 ? 0.03 : 0), dv + k * 0.2 + (k > 0 ? 0.03 : 0), C.wood);
  // (the board: a black drum off the cabinet's back, its face the Emporium's rings and segments, no numbers: the
  // games are played on it, pubgames.ts `PUB_BOARD`)
  add(new THREE.CylinderGeometry(DARTS.r, DARTS.r, 0.006, 24).rotateZ(Math.PI / 2).translate(wx - 0.045, DARTS.y, dv), paint(C.black));
  b.add(new THREE.CircleGeometry(DARTS.r, low ? 20 : 40).rotateY(-Math.PI / 2).translate(wx - 0.048, DARTS.y, dv).applyMatrix4(M), FACE());
  sheet(0.05, 0.6, -Math.PI / 2, 0, DARTS.oche, 0.016, dv, paint(C.brass));
  cube(wx - 0.02, wx, DARTS.y - 0.22, DARTS.y + 0.16, DARTS.chalk - 0.17, DARTS.chalk + 0.17, C.wood);
  sheet(0.3, 0.34, 0, -Math.PI / 2, wx - 0.024, DARTS.y - 0.03, DARTS.chalk, paint(C.chalk));
  if (!low)
    b.detail(() => {
      // (the scores: chalk scribbles in two columns, no numbers)
      for (let i = 0; i < 6; i++)
        for (const c of [-0.07, 0.07]) sheet(0.08 - (i % 3) * 0.015, 0.008, 0, -Math.PI / 2, wx - 0.03, DARTS.y + 0.1 - i * 0.045, DARTS.chalk + c, paint(C.chalkMark));
    });

  /* ----- The fire ----- */
  const br = FIRE.breast;
  const [mv0, mv1] = FIRE.mouth;
  cube(br.x[0] + E, br.x[1], 0, ceil - E, br.v[0], mv0, C.brick);
  cube(br.x[0] + E, br.x[1], 0, ceil - E, mv1, br.v[1], C.brick);
  cube(br.x[0] + E, br.x[1], 0.42, ceil - E, mv0, mv1, C.brick);
  cube(br.x[0] + E, br.x[1] - 0.12, 0, 0.42, mv0, mv1, C.firebox);
  sheet(FIRE.hearth.x[1] - FIRE.hearth.x[0], FIRE.hearth.v[1] - FIRE.hearth.v[0], -Math.PI / 2, 0, (FIRE.hearth.x[0] + FIRE.hearth.x[1]) / 2, 0.016, (FIRE.hearth.v[0] + FIRE.hearth.v[1]) / 2, paint(C.stone));
  cube(br.x[1], br.x[1] + 0.08, FIRE.mantel - 0.04, FIRE.mantel, br.v[0] - 0.05, br.v[1] + 0.05, C.wood);
  // (the coals and the flames, small: the bloom passes only them)
  // (in the firebox's mouth, before its black back: the grate's coals, the flames over them)
  cube(br.x[1] - 0.11, br.x[1] - 0.01, 0.02, 0.07, mv0 + 0.08, mv1 - 0.08, C.black);
  for (const [dz, h] of [[-0.1, 0.13], [0, 0.18], [0.1, 0.12]]) add(new THREE.ConeGeometry(0.04, h, 5).translate(br.x[1] - 0.06, 0.07 + h / 2, (mv0 + mv1) / 2 + dz), FLAME);
  b.detail(() => {
    // (the brass fender round the hearth, the fire irons, the picture over the mantel and two candlesticks)
    rod(new THREE.Vector3(FIRE.hearth.x[1], 0.04, FIRE.hearth.v[0]), new THREE.Vector3(FIRE.hearth.x[1], 0.04, FIRE.hearth.v[1]), 0.01, paint(C.brass));
    for (const v of FIRE.hearth.v) rod(new THREE.Vector3(br.x[1], 0.04, v), new THREE.Vector3(FIRE.hearth.x[1], 0.04, v), 0.01, paint(C.brass));
    rod(new THREE.Vector3(br.x[1] + 0.05, 0, mv1 + 0.12), new THREE.Vector3(br.x[1] + 0.02, 0.36, mv1 + 0.14), 0.008, paint(C.black));
    for (const v of [br.v[0] + 0.12, br.v[1] - 0.12]) drum(br.x[1] + 0.04, v, 0.012, 0.02, FIRE.mantel, FIRE.mantel + 0.1, paint(C.brass), 6);
    picture(br.x[1] + E, (br.v[0] + br.v[1]) / 2, 0.9, 0.6, 0.4, -Math.PI / 2 + Math.PI, 0);
  });

  /* ----- The settle, the armchairs ----- */
  const st = SETTLE;
  cube(st.x[0], st.x[1] - 0.06, 0, st.seat - 0.04, st.v[0], st.v[1], C.shelf);
  cube(st.x[0], st.x[1] - 0.06, st.seat - 0.04, st.seat, st.v[0] + 0.03, st.v[1] - 0.03, C.oxblood);
  cube(st.x[1] - 0.06, st.x[1], 0, st.back, st.v[0], st.v[1], C.shelf);
  for (const v of st.v) cube(st.x[0], st.x[1], 0, 0.45, v - (v === st.v[0] ? 0 : 0.04), v + (v === st.v[0] ? 0.04 : 0), C.shelf);
  const ah = ARMCHAIR.half;
  for (const c of ARMCHAIRS) {
    const [ax, az] = c.at;
    const k = c.a === 0 ? -1 : 1; // (its back toward +v for one facing the back)
    cube(ax - ah, ax + ah, 0.04, ARMCHAIR.seat, az - ah, az + ah, C.leather);
    cube(ax - ah, ax + ah, ARMCHAIR.seat, ARMCHAIR.back, k > 0 ? az + ah - 0.12 : az - ah, k > 0 ? az + ah : az - ah + 0.12, C.leather);
    for (const e of [-1, 1]) cube(e < 0 ? ax - ah : ax + ah - 0.09, e < 0 ? ax - ah + 0.09 : ax + ah, ARMCHAIR.seat, ARMCHAIR.arm, az - ah, az + ah, C.leather);
  }

  /* ----- The jukebox ----- */
  const jb = JUKEBOX;
  cube(jb.x[0] + E, jb.x[1], 0, jb.h - 0.12, jb.v[0], jb.v[1], C.mahogany);
  // (its rounded top: a drum across its depth, its lower half inside the body)
  add(new THREE.CylinderGeometry((jb.v[1] - jb.v[0]) / 2, (jb.v[1] - jb.v[0]) / 2, jb.x[1] - jb.x[0] - E, 12).rotateZ(Math.PI / 2).translate((jb.x[0] + jb.x[1] + E) / 2, jb.h - 0.12, (jb.v[0] + jb.v[1]) / 2), paint(C.mahogany, SIDE_V));
  sheet(jb.v[1] - jb.v[0] - 0.1, 0.32, 0, Math.PI / 2, jb.x[1] + E, 0.5, (jb.v[0] + jb.v[1]) / 2, JUKE);
  sheet(jb.v[1] - jb.v[0] - 0.06, 0.025, 0, Math.PI / 2, jb.x[1] + 2 * E, 0.68, (jb.v[0] + jb.v[1]) / 2, JUKE_PINK);

  /* ----- The snug: its partitions and arch, bench, table, stools ----- */
  const t = sw.t / 2;
  cube(sw.x[0] + E, sw.arch[0], 0, ceil - E, sw.v - t, sw.v + t, C.panel);
  cube(sw.arch[1], sw.x[1], 0, ceil - E, sw.v - t, sw.v + t, C.panel);
  cube(sw.arch[0], sw.arch[1], sw.archH, ceil - E, sw.v - t, sw.v + t, C.panel);
  cube(SNUG.side.x - t, SNUG.side.x + t, 0, ceil - E, SNUG.side.v[0] + E, SNUG.side.v[1] - t, C.panel);
  // (the arch's curve under its head, a rail along both partitions at the dado's height, a brass plate over the arch)
  add(new THREE.TorusGeometry((sw.arch[1] - sw.arch[0]) / 2, 0.04, 4, 10, Math.PI).translate((sw.arch[0] + sw.arch[1]) / 2, sw.archH - (sw.arch[1] - sw.arch[0]) / 2 + 0.03, sw.v), paint(C.rail));
  cube(sw.x[0] + E, sw.arch[0], DADO - 0.015, DADO + 0.015, sw.v + t, sw.v + t + 0.02, C.rail);
  cube(sw.arch[1], sw.x[1], DADO - 0.015, DADO + 0.015, sw.v + t, sw.v + t + 0.02, C.rail);
  cube(SNUG.side.x + t, SNUG.side.x + t + 0.02, DADO - 0.015, DADO + 0.015, SNUG.side.v[0] + E, SNUG.side.v[1] - t, C.rail);
  const sb = SNUG.bench;
  cube(sb.x[0] + E, sb.x[1], 0, sb.seat - 0.05, sb.v[0], sb.v[1], C.panel);
  cube(sb.x[0] + 0.08, sb.x[1], sb.seat - 0.05, sb.seat, sb.v[0] + 0.03, sb.v[1] - 0.03, C.oxblood);
  cube(sb.x[0] + E, sb.x[0] + 0.08, 0, sb.back, sb.v[0], sb.v[1], C.panel);
  const tb = SNUG.table;
  cube(tb.at[0] - tb.along / 2, tb.at[0] + tb.along / 2, tb.h - 0.03, tb.h, tb.at[1] - tb.across / 2, tb.at[1] + tb.across / 2, C.wood);
  cube(tb.at[0] - 0.04, tb.at[0] + 0.04, 0, tb.h - 0.03, tb.at[1] - 0.04, tb.at[1] + 0.04, C.shelf);
  for (const [x, z] of SNUG.stools) stool(x, z, STOOL.low);

  /* ----- Lamps, pendants, the pictures ----- */
  // (pendants over the bar, on their flex)
  for (const x of [1.75, 2.9, 4.05]) {
    rod(new THREE.Vector3(x, ceil - 0.11, -7.15), new THREE.Vector3(x, 1.0, -7.15), 0.004, paint(C.black));
    add(new THREE.ConeGeometry(0.08, 0.07, 8, 1, true).translate(x, 0.97, -7.15), paint(C.brass));
    sheet(0.06, 0.06, Math.PI / 2, 0, x, 0.94, -7.15, BULB);
  }
  // (wall lamps: a brass arm and a small shade, a bulb under it, round the room)
  const sconce = (x: number, z: number, out: [number, number]) => {
    cube(x - 0.015 + Math.min(0, out[0] * 0.08), x + 0.015 + Math.max(0, out[0] * 0.08), 0.98, 1.0, z - 0.015 + Math.min(0, out[1] * 0.08), z + 0.015 + Math.max(0, out[1] * 0.08), C.brass);
    const [lx, lz] = [x + out[0] * 0.09, z + out[1] * 0.09];
    add(new THREE.CylinderGeometry(0.035, 0.05, 0.06, 8, 1, true).translate(lx, 1.04, lz), paint(C.cream));
    sheet(0.04, 0.04, Math.PI / 2, 0, lx, 1.01, lz, BULB);
  };
  for (const v of [-3.3, -5.8]) sconce(x0 + E, v, [1, 0]);
  for (const v of [-1.3, -3.7, -5.6]) sconce(x1 - E, v, [-1, 0]);
  for (const x of [-4.6, -3.0, -0.9, 0.9, 3.0, 4.6]) sconce(x, v1 - E, [0, -1]);
  sconce(-3.0, v0 + E, [0, 1]);
  sconce(-2.0, sw.v - t, [0, -1]);
  // (framed pictures: made-up scenes of sky, hills and fields; a gilt or dark frame)
  function picture(x: number, z: number, y: number, w: number, h: number, turn: number, i: number) {
    const fr = i % 2 ? C.shelf : C.brass;
    sheet(w, h, 0, turn, x, y, z, paint(fr));
    const nx = Math.sin(turn) * 0.006;
    const nz = Math.cos(turn) * 0.006;
    const sc = SCENES[i % SCENES.length];
    if (low) return void sheet(w - 0.06, h - 0.06, 0, turn, x + nx, y, z + nz, paint(sc[1]));
    sheet(w - 0.06, (h - 0.06) * 0.5, 0, turn, x + nx, y + (h - 0.06) * 0.25, z + nz, paint(sc[0]));
    sheet(w - 0.06, (h - 0.06) * 0.25, 0, turn, x + nx, y - (h - 0.06) * 0.125, z + nz, paint(sc[1]));
    sheet(w - 0.06, (h - 0.06) * 0.25, 0, turn, x + nx, y - (h - 0.06) * 0.375, z + nz, paint(sc[2]));
  }
  b.detail(() => {
    let i = 1;
    for (const v of [-0.9, -2.7, -6.1]) picture(x0 + 2 * E, v, 0.82, 0.34, 0.26, Math.PI / 2, i++);
    for (const v of [-4.8, -6.0]) picture(x1 - 2 * E, v, 0.82, 0.3, 0.24, -Math.PI / 2, i++);
    for (const x of [-2.6, 2.6]) picture(x, v1 - 2 * E, 1.16, 0.3, 0.16, Math.PI, i++);
    for (const v of [-7.3, -8.3]) picture(x0 + 2 * E, v, 0.85, 0.3, 0.24, Math.PI / 2, i++);
    picture(-2.4, v0 + 2 * E, 0.85, 0.36, 0.26, 0, i++);
    picture(-2.0, sw.v - t - E, 0.82, 0.3, 0.22, Math.PI, i++);
  });
}

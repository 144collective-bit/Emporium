/*
 * Aldwyn's Green Rec done up, drawn (docs/rec-plan.md; the data is recdress.ts): into the `village rec` site
 * (village3d.ts `drawRec()`), on the rolling ground and lifted with it; its solids joined and its people added on the
 * main thread when the village's chunk loads (`registerRecDress()`). Fine things (the nets' mesh, the chains, the
 * scuffs, the sprayed shapes) are near only.
 */
import * as THREE from 'three';
import { Batch, neon, toon } from './kit';
import { addSolids } from './solids';
import { addPeople } from './life';
import { SOIL, STONE } from './palette';
import { GOALS, PAVILION, PAVILION_H, BOWL, QUARTER, SWINGS } from './rec';
import {
  BALL_NET, BAR_Y, BIN, BIN_R, BOARD, CORNER_FLAGS, DOOR_LAMP, DOWNPIPES, EAVES, FLAG_H, G, HATCH, KIT_BAG, LEDGE, LEDGE_H, NET, PANELS, PARENT_BENCH, PAV_DOOR, PAV_WINDOWS, PLAY_GATE, RAIL_H,
  REC_DRESS_SOLIDS, REC_IDLE, REC_MOVERS, RIDER, RIDGE_X, ROUNDABOUT, SCUFFS, SEAT_Y, SKATE_WALL, SKATE_WALL_H, SPOTS, SPRAYS, SPRAY_COLOURS, SWING_SEATS, VERANDA_BENCH, WEAR, netDir, railRuns, sprayOutline,
} from './recdress';
import type { Pt } from './south';

type Rect = [number, number, number, number];
const FRAME = toon('#efe9dc');
const SILL = toon(STONE.cap);
const GLASS = toon('#26304a');
const GUTTER = toon('#2b2e38');
const STEEL = toon('#c8ccd6');
const WOOD = toon('#7a5638');
const LINE = toon('#f2f0e8');
const NET_MAT = toon('#d8d4e6');
const EARTH = toon(SOIL.bed);
const CONC = toon('#b8b3ab');
const SCUFF = toon('#55525a');
const BIN_GREEN = toon('#2f5d46');
const BOARD_MAT = toon('#1f3a2c');
const KIT = toon('#2a4a8a');
const BALL = toon('#f4f1ea');
const RED = toon('#c43c2c');
const YELLOW = toon('#f2c230');
const BLUE = toon('#2aabee');
const GREEN_RAIL = toon('#2f6b4a');
const CAP = toon(STONE.cap);
const HATCH_GLOW = neon('#ffd99a', 0.18, 1.05);
const LAMP = neon('#ffe0a8', 0.3, 1.5);
const SPRAY = SPRAY_COLOURS.map((c) => toon(c));

/* ---------- Helpers (on the ground: the site lifts them with it) ---------- */

const box = (b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: THREE.Material) => {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  g.deleteAttribute('uv');
  b.add(g, m);
};
const rect = (b: Batch, r: Rect, y0: number, y1: number, m: THREE.Material) => box(b, r[0], y0, r[1], r[2], y1, r[3], m);
/** A box along a to c, `w` across, y0 to y1 */
function along(b: Batch, a: Pt, c: Pt, w: number, y0: number, y1: number, m: THREE.Material) {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
  if (l < 1e-3) return;
  const g = new THREE.BoxGeometry(l, y1 - y0, w).rotateY(-Math.atan2(c[1] - a[1], c[0] - a[0])).translate((a[0] + c[0]) / 2, (y0 + y1) / 2, (a[1] + c[1]) / 2);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** A bar between two points in space */
function bar(b: Batch, a: THREE.Vector3, c: THREE.Vector3, r: number, m: THREE.Material) {
  const d = c.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 4, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** A flat outline at y, facing up */
function flat(b: Batch, ring: Pt[], y: number, m: THREE.Material) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, y, 0);
  g.deleteAttribute('uv');
  b.add(g, m);
}
/** A flat outline on a wall, facing out: its points (u along the wall from `a` the way `t` runs, v its
 * height as a box's is, the ground's `G` in it: added here too before, so every pane sat 15 cm over its frame, the
 * loop's hunt, H51) out `off` along
 * `n` (a shape faces +z in its own frame, so where t, up and n are left-handed it's laid along -t at -u: the same place) */
function onWall(b: Batch, a: Pt, t: Pt, n: Pt, off: number, ring: Pt[], m: THREE.Material) {
  const right = -t[1] * n[0] + t[0] * n[1] > 0;
  const k = right ? 1 : -1;
  const g = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([u, v]) => new THREE.Vector2(k * u, v))));
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(k * t[0], 0, k * t[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, n[1]));
  M.setPosition(a[0] + n[0] * off, 0, a[1] + n[1] * off);
  g.applyMatrix4(M);
  g.deleteAttribute('uv');
  b.add(g, m);
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/* ---------- The pavilion ---------- */

const [PX0, PZ0, PX1, PZ1] = PAVILION;
/** The veranda's boards' top (village3d.ts draws them 0.12 deep) */
const VERANDA_FLOOR = 0.12;
/** A wall's frame: where along it starts (`a`), which way it runs (`t`, so u grows along it), which way it faces (`n`) */
function wallOf(face: 'w' | 'n' | 'e' | 's'): { a: Pt; t: Pt; n: Pt } {
  if (face === 'w') return { a: [PX0, PZ1], t: [0, -1], n: [-1, 0] };
  if (face === 'e') return { a: [PX1, PZ0], t: [0, 1], n: [1, 0] };
  if (face === 'n') return { a: [PX0, PZ0], t: [1, 0], n: [0, -1] };
  return { a: [PX1, PZ1], t: [-1, 0], n: [0, 1] };
}
/** u along a wall of a point given by x or z (the window's `u` is the world coordinate) */
const uOf = (face: 'w' | 'n' | 'e' | 's', world: number) => (face === 'w' ? PZ1 - world : face === 'e' ? world - PZ0 : face === 'n' ? world - PX0 : PX1 - world);
/** An opening's frame on a wall (sides, head, sill), and a pane in it unless it's one of village3d's lit panes */
function framed(b: Batch, face: 'w' | 'n' | 'e' | 's', u: number, w: number, y0: number, y1: number, pane: THREE.Material | null, sill = true) {
  const { a, t, n } = wallOf(face);
  const at = (uu: number): Pt => [a[0] + t[0] * uu, a[1] + t[1] * uu];
  const f = 0.06;
  const out = (p: Pt, o: number): Pt => [p[0] + n[0] * o, p[1] + n[1] * o];
  for (const s of [-1, 1]) {
    const [x, z] = out(at(u + (s * (w + f)) / 2), 0.02);
    box(b, x - f / 2, y0, z - f / 2, x + f / 2, y1, z + f / 2, FRAME);
  }
  const [l, r] = [at(u - w / 2 - f), at(u + w / 2 + f)];
  along(b, out(l, 0.02), out(r, 0.02), 0.06, y1, y1 + f, FRAME);
  if (sill) along(b, out(l, 0.05), out(r, 0.05), 0.12, y0 - 0.06, y0, SILL);
  if (pane) onWall(b, a, t, n, 0.012, [[u - w / 2, y0], [u + w / 2, y0], [u + w / 2, y1], [u - w / 2, y1]], pane);
}
function drawPavilion(b: Batch, low: boolean) {
  // The windows (the two to the pitch have village3d's lit panes: here their frames only) and the door's frame
  for (const w of PAV_WINDOWS) framed(b, w.face, uOf(w.face, w.u), w.w, G + w.y0, G + w.y1, w.face === 'w' ? null : GLASS);
  framed(b, 'w', uOf('w', PAV_DOOR.z), PAV_DOOR.w, G + PAV_DOOR.y0, G + PAV_DOOR.y1, null, false);
  // The tea hatch: lit inside, a counter under it, its shutter rolled up in a box over it; the blank board by it
  {
    const { a, t, n } = wallOf('s');
    const u = uOf('s', HATCH.x);
    onWall(b, a, t, n, 0.012, [[u - HATCH.w / 2, G + HATCH.y0], [u + HATCH.w / 2, G + HATCH.y0], [u + HATCH.w / 2, G + HATCH.y1], [u - HATCH.w / 2, G + HATCH.y1]], HATCH_GLOW);
    framed(b, 's', u, HATCH.w, G + HATCH.y0, G + HATCH.y1, null, false);
    box(b, HATCH.x - HATCH.w / 2 - 0.05, G + HATCH.y0 - 0.05, PZ1, HATCH.x + HATCH.w / 2 + 0.05, G + HATCH.y0, PZ1 + HATCH.counter, WOOD);
    box(b, HATCH.x - HATCH.w / 2 - 0.08, G + HATCH.y1 + 0.06, PZ1, HATCH.x + HATCH.w / 2 + 0.08, G + HATCH.y1 + 0.24, PZ1 + 0.14, GUTTER);
    const bu = uOf('s', BOARD.x);
    onWall(b, a, t, n, 0.015, [[bu - BOARD.w / 2, G + BOARD.y0], [bu + BOARD.w / 2, G + BOARD.y0], [bu + BOARD.w / 2, G + BOARD.y1], [bu - BOARD.w / 2, G + BOARD.y1]], BOARD_MAT);
    framed(b, 's', bu, BOARD.w, G + BOARD.y0, G + BOARD.y1, null, false);
  }
  // Gutters along the eaves, the downpipes down to the ground, a vent on the ridge
  for (const x of [EAVES.west, EAVES.east]) box(b, x - 0.06, G + EAVES.y - 0.1, EAVES.z0, x + 0.06, G + EAVES.y, EAVES.z1, GUTTER);
  for (const [x, z] of DOWNPIPES) box(b, x - 0.04, G, z - 0.04, x + 0.04, G + EAVES.y, z + 0.04, GUTTER);
  box(b, RIDGE_X - 0.3, G + PAVILION_H.eaves + PAVILION_H.ridge - 0.05, (PZ0 + PZ1) / 2 - 0.3, RIDGE_X + 0.3, G + PAVILION_H.eaves + PAVILION_H.ridge + 0.2, (PZ0 + PZ1) / 2 + 0.3, GUTTER);
  // On the veranda: the bench, the kit bag, the net of balls; the lamp over the door
  rect(b, VERANDA_BENCH, G + 0.38, G + 0.45, WOOD);
  for (const z of [VERANDA_BENCH[1] + 0.1, VERANDA_BENCH[3] - 0.1]) box(b, VERANDA_BENCH[0] + 0.05, G, z - 0.04, VERANDA_BENCH[2] - 0.05, G + 0.38, z + 0.04, GUTTER);
  rect(b, KIT_BAG, G + VERANDA_FLOOR, G + 0.28, KIT);
  b.add(new THREE.SphereGeometry(0.24, low ? 6 : 8, low ? 4 : 6).translate(BALL_NET[0], G + VERANDA_FLOOR + 0.24, BALL_NET[1]), BALL);
  b.detail(() => {
    for (const [dx, dz] of [[0.12, 0.08], [-0.1, 0.1], [0.02, -0.13]]) b.add(new THREE.SphereGeometry(0.11, 8, 6).translate(BALL_NET[0] + dx, G + VERANDA_FLOOR + 0.42, BALL_NET[1] + dz), BALL);
  });
  box(b, DOOR_LAMP.x - 0.1, G + DOOR_LAMP.y - 0.1, DOOR_LAMP.z - 0.09, DOOR_LAMP.x, G + DOOR_LAMP.y + 0.1, DOOR_LAMP.z + 0.09, LAMP);
}

/* ---------- The pitch ---------- */

function drawPitch(b: Batch, low: boolean) {
  for (const ring of WEAR) flat(b, ring, G + 0.005, EARTH);
  for (const [x, z] of SPOTS) b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.01, 10).translate(x, G + 0.017, z), LINE);
  CORNER_FLAGS.forEach(([x, z], k) => {
    box(b, x - 0.025, G, z - 0.025, x + 0.025, G + FLAG_H, z + 0.025, LINE);
    const sx = k === 0 || k === 3 ? 1 : -1;
    box(b, x + (sx > 0 ? 0.025 : -0.3), G + FLAG_H - 0.2, z - 0.006, x + (sx > 0 ? 0.3 : -0.025), G + FLAG_H - 0.02, z + 0.006, k % 2 ? YELLOW : RED);
  });
  // The goals' nets: a mesh of thin cords on the back, the roof and both sides, and the back's frame
  for (const g of GOALS) {
    const s = netDir(g);
    const [gx, gz] = g.at;
    const bx = gx + s * NET.depth;
    const hb = g.h * NET.back;
    const [za, zb] = [gz - g.w / 2, gz + g.w / 2];
    for (const z of [za, zb]) {
      bar(b, V(bx, G, z), V(bx, G + hb, z), 0.025, NET_MAT);
      bar(b, V(gx, G + g.h, z), V(bx, G + hb, z), 0.025, NET_MAT);
      bar(b, V(gx, G + 0.02, z), V(bx, G + 0.02, z), 0.025, NET_MAT);
    }
    bar(b, V(bx, G + hb, za), V(bx, G + hb, zb), 0.025, NET_MAT);
    if (low) continue;
    b.detail(() => {
      const m = NET.mesh;
      // (the back: cords across and up)
      for (let z = za + m; z < zb - 1e-3; z += m) bar(b, V(bx, G, z), V(bx, G + hb, z), 0.008, NET_MAT);
      for (let y = m; y < hb - 1e-3; y += m) bar(b, V(bx, G + y, za), V(bx, G + y, zb), 0.008, NET_MAT);
      // (the roof, from the crossbar back)
      for (let z = za + m; z < zb - 1e-3; z += m) bar(b, V(gx, G + g.h, z), V(bx, G + hb, z), 0.008, NET_MAT);
      for (let k = 1; k < 4; k++) {
        const f = k / 4;
        bar(b, V(gx + (bx - gx) * f, G + g.h + (hb - g.h) * f, za), V(gx + (bx - gx) * f, G + g.h + (hb - g.h) * f, zb), 0.008, NET_MAT);
      }
      // (the sides: cords up from the ground to the roof's edge, and along)
      for (const z of [za, zb]) {
        for (let k = 1; k < 4; k++) {
          const f = k / 4;
          bar(b, V(gx + (bx - gx) * f, G, z), V(gx + (bx - gx) * f, G + g.h + (hb - g.h) * f, z), 0.008, NET_MAT);
        }
        for (let y = m; y < hb - 1e-3; y += m) bar(b, V(gx, G + y, z), V(bx, G + y, z), 0.008, NET_MAT);
      }
    });
  }
}

/* ---------- The skate park ---------- */

function drawSkate(b: Batch) {
  // The steel coping on the bowl's rim and the quarter pipe's lip
  const [bx0, bz0, bx1, bz1] = BOWL;
  for (const [a, c] of [[[bx0, bz0], [bx1, bz0]], [[bx1, bz0], [bx1, bz1]], [[bx1, bz1], [bx0, bz1]], [[bx0, bz1], [bx0, bz0]]] as [Pt, Pt][]) along(b, a, c, 0.08, G + 0.35, G + 0.41, STEEL);
  along(b, [QUARTER[0], QUARTER[1] + 0.02], [QUARTER[2], QUARTER[1] + 0.02], 0.09, G + 1.1, G + 1.17, STEEL);
  // The ledge (a steel edge on its north side), the wall to sit on, the bin
  rect(b, LEDGE, G, G + LEDGE_H, CONC);
  box(b, LEDGE[0], G + LEDGE_H - 0.05, LEDGE[1] - 0.02, LEDGE[2], G + LEDGE_H + 0.01, LEDGE[1] + 0.06, STEEL);
  rect(b, SKATE_WALL, G, G + SKATE_WALL_H, CONC);
  box(b, SKATE_WALL[0] - 0.03, G + SKATE_WALL_H, SKATE_WALL[1] - 0.03, SKATE_WALL[2] + 0.03, G + SKATE_WALL_H + 0.05, SKATE_WALL[3] + 0.03, CAP);
  b.add(new THREE.CylinderGeometry(BIN_R, BIN_R * 0.9, 0.6, 10).translate(BIN[0], G + 0.3, BIN[1]), BIN_GREEN);
  // The sprayed shapes and the wheels' scuffs, near only
  b.detail(() => {
    // (their heights are up the panel: over the ground here)
    const up = (ring: Pt[]) => ring.map(([u, v]): Pt => [u, v + G]);
    for (const s of SPRAYS) {
      const p = PANELS.find((q) => q.id === s.panel)!;
      const L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
      const t: Pt = [(p.b[0] - p.a[0]) / L, (p.b[1] - p.a[1]) / L];
      // (the shape's ring; a ring's hole a second, darker shape over it)
      const out = sprayOutline(s);
      onWall(b, p.a, t, p.n, 0.008, up(out), SPRAY[s.colour]);
      if (s.kind === 'ring') onWall(b, p.a, t, p.n, 0.014, up(out.map(([u, v]) => [s.u + (u - s.u) * 0.55, s.v + (v - s.v) * 0.55] as Pt)), CONC);
    }
    for (const { at, len, turn } of SCUFFS) {
      const [c, sn] = [Math.cos(turn), Math.sin(turn)];
      along(b, [at[0] - (c * len) / 2, at[1] - (sn * len) / 2], [at[0] + (c * len) / 2, at[1] + (sn * len) / 2], 0.05, G + 0.006, G + 0.013, SCUFF);
    }
  });
}
/* ---------- The playground ---------- */

function drawPlayground(b: Batch, low: boolean) {
  // The swings' frame's ends: an A of two legs each, splayed out under the bar (village3d.ts's bar over them)
  const zm = (SWINGS[1] + SWINGS[3]) / 2;
  for (const x of [SWINGS[0] + 0.08, SWINGS[2] - 0.08]) for (const z of [SWINGS[1] + 0.06, SWINGS[3] - 0.06]) bar(b, V(x, G, z), V(x, G + 1.6, zm), 0.05, BLUE);
  // The swings' seats on their chains
  for (const [x, z] of SWING_SEATS) {
    box(b, x - 0.22, G + SEAT_Y - 0.04, z - 0.1, x + 0.22, G + SEAT_Y, z + 0.1, toon('#2b2e38'));
    for (const dx of [-0.2, 0.2]) bar(b, V(x + dx, G + SEAT_Y, z), V(x + dx, G + BAR_Y, z), low ? 0.015 : 0.01, STEEL);
  }
  // The roundabout: its deck, its middle post and the rail round it
  const [rx, rz] = ROUNDABOUT.at;
  b.add(new THREE.CylinderGeometry(ROUNDABOUT.r, ROUNDABOUT.r, 0.12, 16).translate(rx, G + 0.18, rz), RED);
  b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6).translate(rx, G + 0.45, rz), STEEL);
  b.add(new THREE.TorusGeometry(ROUNDABOUT.r * 0.75, 0.025, 4, 16).rotateX(Math.PI / 2).translate(rx, G + 0.55, rz), YELLOW);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    bar(b, V(rx, G + 0.55, rz), V(rx + Math.cos(a) * ROUNDABOUT.r * 0.75, G + 0.55, rz + Math.sin(a) * ROUNDABOUT.r * 0.75), 0.02, YELLOW);
    bar(b, V(rx + Math.cos(a) * ROUNDABOUT.r * 0.75, G + 0.24, rz + Math.sin(a) * ROUNDABOUT.r * 0.75), V(rx + Math.cos(a) * ROUNDABOUT.r * 0.75, G + 0.55, rz + Math.sin(a) * ROUNDABOUT.r * 0.75), 0.02, YELLOW);
  }
  // The spring rider: a spring and a bright body with a seat and handles
  const [sx, sz] = RIDER;
  b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 6).translate(sx, G + 0.125, sz), GUTTER);
  b.add(new THREE.CapsuleGeometry(0.13, 0.32, 3, 8).rotateZ(Math.PI / 2).translate(sx, G + 0.38, sz), BLUE);
  b.add(new THREE.SphereGeometry(0.12, 8, 6).translate(sx + 0.26, G + 0.5, sz), BLUE);
  box(b, sx + 0.1, G + 0.5, sz - 0.12, sx + 0.14, G + 0.53, sz + 0.12, YELLOW);
  // The railing: posts and a top rail, the gate's posts taller with caps
  for (const [a, c] of railRuns()) {
    along(b, a, c, 0.05, G + RAIL_H - 0.05, G + RAIL_H, GREEN_RAIL);
    along(b, a, c, 0.03, G + 0.12, G + 0.16, GREEN_RAIL);
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.max(1, Math.round(l / 1.2));
    for (let k = 0; k <= n; k++) {
      const p: Pt = [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n];
      box(b, p[0] - 0.03, G, p[1] - 0.03, p[0] + 0.03, G + RAIL_H, p[1] + 0.03, GREEN_RAIL);
    }
  }
  for (const z of [PLAY_GATE.z0, PLAY_GATE.z1]) {
    box(b, PLAY_GATE.x - 0.05, G, z - 0.05, PLAY_GATE.x + 0.05, G + RAIL_H + 0.2, z + 0.05, GREEN_RAIL);
    b.add(new THREE.SphereGeometry(0.07, 6, 4).translate(PLAY_GATE.x, G + RAIL_H + 0.24, z), YELLOW);
  }
  // The parent's bench
  rect(b, PARENT_BENCH, G + 0.38, G + 0.45, WOOD);
  for (const x of [PARENT_BENCH[0] + 0.12, PARENT_BENCH[2] - 0.12]) box(b, x - 0.04, G, PARENT_BENCH[1] + 0.05, x + 0.04, G + 0.38, PARENT_BENCH[3] - 0.05, GUTTER);
}

/** Everything the do-up draws, into the rec's site (village3d.ts `drawRec()`) */
export function drawRecDress(b: Batch, low: boolean) {
  drawPavilion(b, low);
  drawPitch(b, low);
  drawSkate(b);
  drawPlayground(b, low);
}

/** On the main thread, when the village's chunk loads: its solids, and its people into the crowd's spare slots (phones
 * get half) */
export function registerRecDress(low: boolean) {
  addSolids(REC_DRESS_SOLIDS);
  addPeople(
    REC_IDLE.filter((_, i) => !low || i % 2 === 0),
    REC_MOVERS.filter((p) => !(low && p.trim)),
  );
}

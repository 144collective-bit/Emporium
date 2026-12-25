/*
 * Ironside Works' water works drawn (docs/industry-plan.md Phase 3; the data is ironwater.ts), from the quarter's chunk
 * (industry3d.ts `register()`), as sites, a piece each:
 *
 * - the three settling tanks: a low concrete wall round still water, a column at the middle, a walkway out to it from
 *   the rim with its rails, and the scraper's arm across the water; the launder's lip and the rails' posts near only;
 * - the pump house: brick, a stone plinth and cornice, a pitched roof along it with a vent, tall windows (lit at
 *   night), a door facing Tank Lane, and the intake's pipe out of its north wall into the valve chamber;
 * - the headwall on the river's bank: a concrete block at the quay line, its screen facing the water, a rail round its
 *   top and a handwheel on its stand.
 */
import * as THREE from 'three';
import { Batch, toon } from './kit';
import { site } from './tilework';
import { SLAB } from './world';
import { CHAMBER, HEADWALL, INTAKE, PUMP_HOUSE, TANK, TANKS } from './ironwater';
import { GLASS } from './ironpower3d';
import type { Rect } from './industry';

const S = SLAB;
type Pt = [number, number];
type V3 = [number, number, number];

const CONCRETE = toon('#9c98a6');
const CONCRETE_DARK = toon('#7d7a86');
const WATER = toon('#3a5f6e');
const SCUM = toon('#4d7376');
const BRICK = toon('#55302f');
const STONE = toon('#b9b1a2');
const ROOF = toon('#3b3a45');
const STEEL = toon('#2b2a33');
const GREY = toon('#6b6878');
const DOOR = toon('#3b3f4a');
const PIPE = toon('#3f6f6a');
const YELLOW = toon('#e8b422');

const box = (b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: THREE.Material) =>
  b.box(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), m);
function pane(b: Batch, x: number, y: number, z: number, n: Pt, w: number, h: number, m: THREE.Material, off = 0.008) {
  b.add(new THREE.PlaneGeometry(w, h).rotateY(Math.atan2(n[0], n[1])).translate(x + n[0] * off, y, z + n[1] * off), m);
}
function beam(b: Batch, p: V3, q: V3, th: number, m: THREE.Material) {
  const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const g = new THREE.BoxGeometry(th, d.length(), th);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  b.add(g.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), m);
}

/** A settling tank (its bridge out to the east, the scraper's arm at an angle of its own) */
function drawTank(b: Batch, i: number, low: boolean) {
  const [x, z] = TANKS[i];
  const { r, wall, t, water, bridge, rail } = TANK;
  const seg = low ? 16 : 28;
  // The wall: its outer and inner faces and its top; the water inside
  b.add(new THREE.CylinderGeometry(r, r, wall, seg, 1, true).translate(x, S + wall / 2, z), CONCRETE);
  const inner = new THREE.CylinderGeometry(r - t, r - t, wall, seg, 1, true);
  inner.scale(-1, 1, 1);
  inner.index!.array.reverse();
  b.add(inner.translate(x, S + wall / 2, z), CONCRETE_DARK);
  b.add(new THREE.RingGeometry(r - t, r, seg, 1).rotateX(-Math.PI / 2).translate(x, S + wall, z), CONCRETE);
  b.add(new THREE.CircleGeometry(r - t, seg).rotateX(-Math.PI / 2).translate(x, S + water, z), WATER);
  b.add(new THREE.RingGeometry(r - t - 0.9, r - t - 0.35, seg, 1).rotateX(-Math.PI / 2).translate(x, S + water + 0.006, z), SCUM);
  // The middle's column and its drive, the walkway out to it from the east rim
  b.add(new THREE.CylinderGeometry(0.55, 0.7, wall + 0.5, low ? 8 : 12).translate(x, S + (wall + 0.5) / 2, z), CONCRETE);
  b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.5, low ? 8 : 12).translate(x, S + wall + 0.75, z), PIPE);
  const deck = S + wall + 0.12;
  box(b, x, deck - 0.12, z - bridge / 2, x + r + 0.3, deck, z + bridge / 2, GREY);
  for (const n of [-1, 1]) box(b, x + 0.4, S + rail - 0.06, z + (n * bridge) / 2 - 0.03, x + r + 0.3, S + rail, z + (n * bridge) / 2 + 0.03, YELLOW);
  // The scraper's arm: a truss across the water from the middle to the far rim, at its own angle
  const a = 2.2 + i * 1.9;
  const [ex, ez] = [x + Math.cos(a) * (r - t - 0.2), z + Math.sin(a) * (r - t - 0.2)];
  beam(b, [x, S + wall + 0.3, z], [ex, S + wall + 0.2, ez], 0.16, STEEL);
  beam(b, [x, S + water + 0.12, z], [ex, S + water + 0.12, ez], 0.1, STEEL);
  b.detail(() => {
    // The rails' posts and knee rail, the arm's hangers, the launder's lip inside the wall, a stair at the bridge's foot
    for (let u = 0.4; u <= r + 0.3; u += 1.5)
      for (const n of [-1, 1]) box(b, x + u - 0.03, deck, z + (n * bridge) / 2 - 0.03, x + u + 0.03, S + rail, z + (n * bridge) / 2 + 0.03, YELLOW);
    if (!low) for (const n of [-1, 1]) box(b, x + 0.4, S + (wall + rail) / 2 + 0.1, z + (n * bridge) / 2 - 0.02, x + r + 0.3, S + (wall + rail) / 2 + 0.14, z + (n * bridge) / 2 + 0.02, YELLOW);
    for (const k of [0.3, 0.6, 0.9]) beam(b, [x + (ex - x) * k, S + wall + 0.25, z + (ez - z) * k], [x + (ex - x) * k, S + water + 0.12, z + (ez - z) * k], 0.06, STEEL);
    b.add(new THREE.RingGeometry(r - t - 0.3, r - t, seg, 1).rotateX(-Math.PI / 2).translate(x, S + water + 0.1, z), CONCRETE_DARK);
    for (let k = 0; k < 4; k++) box(b, x + r + 0.3 + k * 0.3, S, z - bridge / 2, x + r + 0.6 + k * 0.3, deck - (k + 1) * ((deck - S) / 4) + 0.001, z + bridge / 2, GREY);
  });
}

/** The pump house, the pipe out of its north wall and the valve chamber */
function drawPumpHouse(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = PUMP_HOUSE.rect;
  const { eaves, ridge } = PUMP_HOUSE;
  const xc = (x0 + x1) / 2;
  box(b, x0, S, z0, x1, eaves, z1, BRICK);
  // The gables (north and south) and the pitched roof along z, a hair over the walls
  for (const [z, n] of [
    [z0, -1],
    [z1, 1],
  ] as const) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(n < 0 ? [x0, eaves, z, x1, eaves, z, xc, ridge - 0.1, z] : [x1, eaves, z, x0, eaves, z, xc, ridge - 0.1, z], 3));
    g.computeVertexNormals();
    b.add(g, BRICK);
  }
  const s = new THREE.Shape([new THREE.Vector2(x0 - 0.3, eaves), new THREE.Vector2(x1 + 0.3, eaves), new THREE.Vector2(xc, ridge)]);
  b.add(new THREE.ExtrudeGeometry(s, { depth: z1 - z0 + 0.6, bevelEnabled: false }).translate(0, 0.004, z0 - 0.3), ROOF);
  b.add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, low ? 8 : 12).translate(xc, ridge + 0.3, (z0 + z1) / 2), GREY);
  box(b, x0 - 0.06, S, z0 - 0.06, x1 + 0.06, S + 0.6, z1 + 0.06, STONE);
  box(b, x0 - 0.08, eaves - 0.4, z0 - 0.08, x1 + 0.08, eaves - 0.18, z1 + 0.08, STONE);
  // Tall windows down the east side and either side of the door on the west (the lane's side); the door proud of the plinth
  const zs = [z0 + 2.2, (z0 + z1) / 2, z1 - 2.2];
  for (const z of zs) {
    pane(b, x1, S + 2.9, z, [1, 0], 1.6, 3.0, GLASS);
    box(b, x1, S + 1.26, z - 0.9, x1 + 0.14, S + 1.4, z + 0.9, STONE);
  }
  for (const z of [zs[0], zs[2]]) {
    pane(b, x0, S + 2.9, z, [-1, 0], 1.6, 3.0, GLASS);
    box(b, x0 - 0.14, S + 1.26, z - 0.9, x0, S + 1.4, z + 0.9, STONE);
  }
  box(b, x0 - 0.1, S, zs[1] - 1.1, x0, S + 3.1, zs[1] + 1.1, DOOR);
  box(b, x0 - 0.16, S + 3.1, zs[1] - 1.3, x0, S + 3.3, zs[1] + 1.3, STONE);
  // The intake's pipe: out of the north wall, down into the chamber; the chamber's box and its hatch
  const [cx0, cz0, cx1, cz1] = CHAMBER.rect;
  b.add(new THREE.CylinderGeometry(INTAKE.w / 2, INTAKE.w / 2, z0 - cz1 + 0.3, low ? 8 : 12).rotateX(Math.PI / 2).translate(INTAKE.x, S + 0.75, (z0 + cz1) / 2 - 0.15), PIPE);
  box(b, cx0, S, cz0, cx1, S + CHAMBER.h, cz1, CONCRETE);
  box(b, cx0 + 0.3, S + CHAMBER.h, cz0 + 0.25, cx1 - 0.3, S + CHAMBER.h + 0.06, cz1 - 0.25, STEEL);
  b.detail(() => {
    // The windows' bars, the door's ribs, the pipe's flanges
    for (const z of zs) {
      pane(b, x1, S + 2.9, z, [1, 0], 0.06, 3.0, STEEL, 0.014);
      if (!low) for (const y of [S + 2.2, S + 3.2]) pane(b, x1, y, z, [1, 0], 1.6, 0.05, STEEL, 0.014);
    }
    for (const z of [zs[0], zs[2]]) pane(b, x0, S + 2.9, z, [-1, 0], 0.06, 3.0, STEEL, 0.014);
    for (const u of [-0.55, 0, 0.55]) pane(b, x0 - 0.1, S + 1.55, zs[1] + u, [-1, 0], 0.06, 3.1, STEEL, 0.006);
    for (const z of [z0 - 0.08, cz1 + 0.1]) b.add(new THREE.CylinderGeometry(INTAKE.w / 2 + 0.12, INTAKE.w / 2 + 0.12, 0.1, low ? 8 : 12).rotateX(Math.PI / 2).translate(INTAKE.x, S + 0.75, z), GREY);
  });
}

/** The headwall on the bank (off the yards: on the ground, at the quay line) */
function drawHeadwall(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = HEADWALL.rect;
  const y = 0.02;
  const top = y + HEADWALL.h;
  box(b, x0, y - 0.2, z0, x1, top, z1, CONCRETE);
  box(b, x0 - 0.1, top, z0 - 0.1, x1 + 0.1, top + 0.12, z1 + 0.1, CONCRETE_DARK);
  // The screen in its river face (dropping to the water), the rail round its top, the handwheel's stand
  pane(b, INTAKE.x, top - 0.9, z0, [0, -1], 2.6, 1.9, STEEL, 0.03);
  const rt = top + 0.12 + HEADWALL.rail;
  for (const [a, c] of [
    [[x0, z0], [x1, z0]],
    [[x0, z0], [x0, z1]],
    [[x1, z0], [x1, z1]],
  ] as const)
    beam(b, [a[0], rt, a[1]], [c[0], rt, c[1]], 0.07, YELLOW);
  for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, z0]] as const) box(b, px - 0.04, top, pz - 0.04, px + 0.04, rt, pz + 0.04, YELLOW);
  box(b, INTAKE.x - 0.12, top + 0.12, z0 + 0.5, INTAKE.x + 0.12, top + 1.0, z0 + 0.74, STEEL);
  b.detail(() => {
    b.add(new THREE.TorusGeometry(0.3, 0.04, 6, low ? 8 : 14).rotateX(Math.PI / 2).translate(INTAKE.x, top + 1.05, z0 + 0.62), PIPE);
    if (!low) for (let u = -1.2; u <= 1.21; u += 0.3) pane(b, INTAKE.x + u, top - 0.9, z0, [0, -1], 0.05, 1.9, GREY, 0.04);
    for (const [a, c] of [
      [[x0, z0], [x1, z0]],
      [[x0, z0], [x0, z1]],
      [[x1, z0], [x1, z1]],
    ] as const)
      beam(b, [a[0], top + 0.12 + HEADWALL.rail / 2, a[1]], [c[0], top + 0.12 + HEADWALL.rail / 2, c[1]], 0.05, YELLOW);
  });
}

const pad = (r: Rect, m: number): Rect => [r[0] - m, r[1] - m, r[2] + m, r[3] + m];
const each = (id: string, rect: Rect, draw: (b: Batch) => void) =>
  site(id, rect, (into) => {
    const b = new Batch();
    draw(b);
    b.build(into, { cast: true, receive: true });
  });

export function registerWater(low: boolean) {
  TANKS.forEach(([x, z], i) => each(`ironside tank ${i}`, [x - TANK.r - 1, z - TANK.r - 1, x + TANK.r + 2.5, z + TANK.r + 1], (b) => drawTank(b, i, low)));
  each('ironside pump house', pad([PUMP_HOUSE.rect[0], CHAMBER.rect[1], PUMP_HOUSE.rect[2], PUMP_HOUSE.rect[3]], 1), (b) => drawPumpHouse(b, low));
  each('ironside headwall', pad(HEADWALL.rect, 1), (b) => drawHeadwall(b, low));
}

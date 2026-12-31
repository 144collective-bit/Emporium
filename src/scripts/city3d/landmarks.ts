/*
 * The landmarks downtown. Each is a place in the city's game (a "spot": its
 * own group so it can lift and glow when hovered, a ring on the ground, a pin
 * above it, and a panel of its own). The Emporium is emporium.ts, the
 * Armoury armoury.ts, their shared helpers landmark-kit.ts; the rest are here.
 *
 * Everything here is drawn on the landmarks' original grid (core blocks at
 * 0-9, 11-20 and 22-31). buildLandmarks() moves each landmark whole onto its
 * lot downtown (layout.ts `SEATS` / `seat()`): its meshes, lamps, trees,
 * people and spot. Anything a tick places or compares by position goes
 * through `design()` too. Drop 001, the Workshop, the Vault and the post
 * office are in the Emporium complex's side podiums now (podiums.ts,
 * docs/emporium-plan.md Phase 2), drawn where they stand.
 */
import * as THREE from 'three';
import type { SpotId } from '../../lib/city';
import {
  Batch,
  FONT_DISPLAY,
  PAL,
  canvasTex,
  facadeMat,
  fx,
  glowMat,
  neon,
  neonSign,
  plane,
  roundRect,
  toon,
} from './kit';
import { SLAB as S, addLamp, addTree, placedMark, shiftPlaced, type Tick } from './world';
import { seat } from './layout';
import { V, beam, cylAt, sign, signMat, spot, walls } from './landmark-kit';
import { complexCentre } from './towers';
import { sidePodiums } from './podiums';

export interface Spot {
  id: SpotId;
  group: THREE.Group;
  /** Where the camera looks when it flies in */
  focus: THREE.Vector3;
  /** Rough size, for the fly-in distance */
  size: number;
  /** Where the pin floats */
  pin: THREE.Vector3;
  ring: THREE.Mesh;
  /** The way it faces, if not south (+z) like the landmarks: the fly-in comes from that side (the riverside's face north) */
  faces?: 'n';
}

/** A person standing about at a place (idle.ts: DOM-free, so the rules files and the game server can name it) */
import type { Idle } from './idle';
export type { Idle };

export interface LandmarkCtx {
  degen: HTMLImageElement | null;
  logo: THREE.Texture;
  tick: (f: Tick) => void;
  low: boolean;
}

function signal(scene: THREE.Scene, ctx: LandmarkCtx) {
  const sp = spot(scene, 'signal', V(16.0, 3.5, 4.6), 9, V(17.2, 14.6, 3.4));
  const g = sp.group;
  const b = new Batch();
  const fac = facadeMat({ cols: 5, rows: 3, wall: '#2b2d3a', lit: [PAL.cyan, PAL.warm], litRatio: 0.6, seed: 31 }, 0.15, 1.7);
  g.add(walls(11.8, S, 4.6, 3.8, 2.0, 3.4, fac, toon('#22242f')));
  b.box(11.7, S + 2.0, 4.5, 4.0, 0.14, 3.6, toon('#c23b3b'));
  g.add(sign(signMat(neonSign('SIGNAL', PAL.cyan)), 2.4, 0.6, 13.15, S + 1.6, 8.02));
  const xTex = canvasTex(256, 256, (c) => {
    c.fillStyle = '#0b0a18';
    roundRect(c, 8, 8, 240, 240, 36);
    c.fill();
    c.lineWidth = 10;
    c.strokeStyle = PAL.ink;
    c.stroke();
    c.translate(48, 48);
    c.scale(6.6, 6.6);
    c.fillStyle = '#ffffff';
    c.fill(new Path2D('M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z'));
  });
  g.add(sign(signMat(xTex, 1, 1.6), 0.62, 0.62, 14.95, S + 1.6, 8.02));
  // Dishes and units on the roof
  for (const [x, z, s] of [
    [12.6, 5.4, 0.5],
    [14.4, 6.4, 0.38],
  ]) {
    cylAt(b, x, S + 2.14, z, 0.05, 0.4, toon('#1b1830'), 6);
    const dish = new THREE.SphereGeometry(s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.6);
    dish.rotateX(-Math.PI / 2 - 0.6);
    dish.rotateY(0.6);
    dish.translate(x, S + 2.6, z);
    b.add(dish, toon('#e2def5', { side: THREE.DoubleSide }));
  }
  b.box(14.6, S + 2.14, 4.9, 0.7, 0.4, 0.6, toon('#4a4d5e'));

  // Lattice tower, red and white
  const base = 1.05;
  const topH = 11.6;
  const cx = 17.2;
  const cz = 3.4;
  const at = (sx: number, sz: number, y: number) => {
    const k = 1 - (y / topH) * 0.82;
    return V(cx + sx * base * k, S + y, cz + sz * base * k);
  };
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const red = toon('#e23b3b');
  const white = toon('#f3f2f7');
  const seg = 8;
  for (const [sx, sz] of corners) {
    for (let k = 0; k < seg; k++) beam(b, at(sx, sz, (topH * k) / seg), at(sx, sz, (topH * (k + 1)) / seg), 0.11, k % 2 ? white : red);
  }
  const brace = toon('#d9d4ef');
  for (let k = 0; k < seg; k++) {
    const y0 = (topH * k) / seg;
    const y1 = (topH * (k + 1)) / seg;
    for (let c = 0; c < 4; c++) {
      const [ax, az] = corners[c];
      const [bx, bz] = corners[(c + 1) % 4];
      beam(b, at(ax, az, y1), at(bx, bz, y1), 0.05, brace);
      beam(b, at(ax, az, y0), at(bx, bz, y1), 0.04, brace);
    }
  }
  cylAt(b, cx, S + topH, cz, 0.06, 2.2, toon('#1b1830'), 6, 0.03);
  for (const y of [5.5, 8.2]) cylAt(b, cx + 0.25, S + y, cz + 0.25, 0.18, 0.5, toon('#e2def5'), 10);
  b.build(g);

  const beaconMat = neon('#ff3b3b', 1.5, 4);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), beaconMat);
  beacon.position.set(cx, S + topH + 2.3, cz);
  g.add(fx(beacon));
  const rings: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018, 6, 48), glowMat(PAL.cyan, 0.8, null));
    r.rotation.x = Math.PI / 2;
    r.position.copy(beacon.position);
    g.add(fx(r));
    rings.push(r);
  }
  ctx.tick(({ t }) => {
    beacon.visible = Math.sin(t * 2.6) > 0;
    rings.forEach((r, k) => {
      const p = (t * 0.32 + k / 3) % 1;
      r.scale.setScalar(0.2 + p * 5);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.38;
    });
  });

  for (const [x, z] of [
    [12.2, 1.4],
    [13.6, 1.2],
    [15.0, 1.3],
    [19.4, 6.4],
    [19.3, 7.9],
    [16.6, 8.4],
  ])
    addTree(x, z);
  addLamp(15.8, 8.6, -Math.PI / 2);
  return sp;
}

function apartments(scene: THREE.Scene, ctx: LandmarkCtx) {
  const sp = spot(scene, 'apartments', V(24.4, 3.5, 2.6), 5.5, V(24.4, 8.6, 2.6));
  const g = sp.group;
  const b = new Batch();
  const tb = new Batch();
  const aMat = facadeMat({ cols: 5, rows: 12, wall: '#17414a', lit: [PAL.warm, PAL.warm, PAL.pink], litRatio: 0.6, seed: 51, bands: '#22606a' }, 0.15, 1.7);
  g.add(walls(22.8, S, 1.0, 3.2, 7.0, 3.2, aMat, toon('#123238')));
  // Balconies with railings on the street side
  for (let y = S + 1.2; y < S + 7; y += 1.17) {
    tb.box(23.0, y, 4.2, 2.8, 0.06, 0.45, toon('#2f6f78'));
    tb.box(23.0, y + 0.06, 4.6, 2.8, 0.32, 0.04, toon('#8b86b8'));
  }
  // The front door, under the balconies
  tb.box(23.95, S, 4.18, 0.9, 1.25, 0.06, toon('#14304a'));
  tb.box(23.85, S + 1.25, 4.16, 1.1, 0.08, 0.1, toon('#1b1830'));
  tb.box(23.3, S + 7.0, 1.4, 0.8, 0.6, 0.8, toon('#2f6f78'));
  cylAt(tb, 25.3, S + 7.0, 2.4, 0.38, 0.8, toon('#6b4a8f'), 14);
  tb.build(g);

  const bMat = facadeMat({ cols: 5, rows: 7, wall: '#3b2c66', lit: [PAL.warm, PAL.cyan], litRatio: 0.55, seed: 52 }, 0.15, 1.7);
  scene.add(walls(27.0, S, 1.6, 3.2, 4.2, 3.6, bMat, toon('#251c45')));
  // Billboard on the roof: Degen
  const top = S + 4.2;
  for (const x of [27.6, 29.6]) b.box(x, top, 3.9, 0.08, 0.9, 0.08, toon('#1b1830'));
  const bb = canvasTex(1024, 640, (c) => {
    const gr = c.createLinearGradient(0, 640, 1024, 0);
    gr.addColorStop(0, '#5a0f6e');
    gr.addColorStop(0.55, '#2a1a8a');
    gr.addColorStop(1, '#0b5fa8');
    c.fillStyle = gr;
    c.fillRect(0, 0, 1024, 640);
    if (ctx.degen) {
      const h = 610;
      const w = (ctx.degen.width / ctx.degen.height) * h;
      c.drawImage(ctx.degen, 30, 640 - h, w, h);
    }
    c.font = `900 230px ${FONT_DISPLAY}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 22;
    c.strokeStyle = PAL.ink;
    c.strokeText('GM', 760, 240);
    c.fillStyle = '#ffffff';
    c.fillText('GM', 760, 240);
    c.font = `900 150px ${FONT_DISPLAY}`;
    c.strokeText('DEGEN', 760, 440);
    c.fillStyle = PAL.cyan;
    c.fillText('DEGEN', 760, 440);
    c.lineWidth = 24;
    c.strokeRect(12, 12, 1000, 616);
  });
  const board = plane(3.0, 1.875, signMat(bb, 1, 1.25));
  board.position.set(28.65, top + 0.9 + 0.94, 3.96);
  scene.add(fx(board));
  b.box(27.1, top + 0.88, 3.85, 3.1, 1.95, 0.1, toon('#14102a'));
  b.build(scene);
  for (const [x, z] of [
    [23.0, 5.6],
    [23.4, 7.4],
    [25.2, 8.2],
    [27.0, 8.3],
    [30.4, 6.4],
    [30.4, 8.0],
  ])
    addTree(x, z);
  addLamp(25.6, 6.0, 0);
  return sp;
}

/* ---------- Everything ---------- */

export function buildLandmarks(scene: THREE.Scene, ctx: LandmarkCtx) {
  const crowd: Idle[] = [];
  /** Build a landmark drawn on the old grid in the block at (bx, bz), then move it onto today's block */
  const onBlock = <T,>(bx: number, bz: number, build: () => T): T => {
    const [dx, dz] = seat(bx, bz);
    const before = new Set(scene.children);
    const mark = placedMark();
    const people = crowd.length;
    const made = build();
    for (const o of scene.children) {
      if (before.has(o)) continue;
      o.position.x += dx;
      o.position.z += dz;
      o.updateMatrix();
    }
    shiftPlaced(mark, dx, dz);
    for (const c of crowd.slice(people)) (c.x += dx), (c.z += dz);
    const sp = made as Spot | undefined;
    if (sp?.focus && sp.pin) for (const v of [sp.focus, sp.pin]) (v.x += dx), (v.z += dz);
    return made;
  };
  // The Emporium first (the city's sound centres on it)
  const spots = [
    // (the Emporium is the complex's centre now, drawn where it stands: docs/emporium-plan.md Phase 3)
    complexCentre(scene, ctx, crowd),
    // (the Armoury's place only: its drawing, armoury.ts, comes in landmarks-draw.ts's chunk)
    onBlock(22, 22, () => spot(scene, 'plan', V(26.5, 1.8, 26.6), 9, V(26.6, 6.6, 25.8))),
    onBlock(11, 0, () => signal(scene, ctx)),
    onBlock(22, 0, () => apartments(scene, ctx)),
    // (Drop 001, the Workshop, the Vault and the post office in the complex's side podiums, drawn where they stand:
    // docs/emporium-plan.md Phase 2)
    ...sidePodiums(scene, ctx, crowd),
  ];
  return { spots, crowd };
}

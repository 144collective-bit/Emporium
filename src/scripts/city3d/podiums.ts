/*
 * The Emporium complex's side podiums (docs/emporium-plan.md Phase 2; where they stand and what's solid is complex.ts):
 * three storeys of clear blue glass on a dark plinth, their corners rounded, white slab edges and dark steel fins,
 * the floors' slabs, columns and cores seen through the glass, a thin hologram line round each; on their roofs a
 * glass balustrade, gardens, and the twin towers' bases ringed in hologram (the towers rise in Phase 3). The four
 * places moved into them open on their south faces (`SHOPFRONTS`): the post office and the Vault in the west, Drop 001
 * and the Workshop in the east, each its own spot (a pin, a ring, a panel), its portal in its colour, a glass canopy,
 * its sign, a lit window into it. Planters at their feet (`podiumPlanters()`), people at the doors.
 */
import * as THREE from 'three';
import type { SpotId } from '../../lib/city';
import { Batch, PAL, canvasTex, fx, lit, neon, neonSign, toon } from './kit';
import { SLAB as S } from './world';
import { V, sign, signMat, spot } from './landmark-kit';
import type { Idle, LandmarkCtx, Spot } from './landmarks';
import { GALLERIES, PLANTER_H, PODIUM, PODIUMS, PODIUM_H, SHOPFRONTS, WORKSHOP_BAY, podiumPlanters, type PodiumId } from './complex';
import { PLANT, SOIL, STONE } from './palette';

type Pt = [number, number];
type Rect = [number, number, number, number];

/** A rounded rectangle's outline, round its corners in turn, each corner's quarter in `n` steps */
export function outline([x0, z0, x1, z1]: Rect, r: number, n = 6): Pt[] {
  const out: Pt[] = [];
  // (each corner's quarter, from the face before it round to the face after: +z+x, +x-z, -z-x, -x+z)
  const corners: [number, number, number][] = [
    [x1 - r, z1 - r, Math.PI / 2],
    [x1 - r, z0 + r, 0],
    [x0 + r, z0 + r, -Math.PI / 2],
    [x0 + r, z1 - r, -Math.PI],
  ];
  for (const [cx, cz, a0] of corners) for (let k = 0; k <= n; k++) {
    const a = a0 - (k / n) * (Math.PI / 2);
    out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return out;
}

/** The outline pushed out `d` (in, if negative) from its middle, each point along its own corner's way out */
export function offset(pts: Pt[], [x0, z0, x1, z1]: Rect, r: number, d: number): Pt[] {
  return outline([x0 - d, z0 - d, x1 + d, z1 + d], Math.max(0.05, r + d), (pts.length / 4 - 1) | 0);
}

/** Each segment of a closed outline: its ends, its middle, its length and the way it faces out (`ry` turns +z to it) */
export function segments(pts: Pt[]) {
  const [ox, oz] = pts.reduce(([sx, sz], [x, z]) => [sx + x / pts.length, sz + z / pts.length], [0, 0]);
  return pts.map((a, i) => {
    const c = pts[(i + 1) % pts.length];
    const [dx, dz] = [c[0] - a[0], c[1] - a[1]];
    const len = Math.hypot(dx, dz);
    const [mx, mz] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    // (out: square to it, away from the outline's middle)
    let [nx, nz] = [dz / (len || 1), -dx / (len || 1)];
    if (nx * (mx - ox) + nz * (mz - oz) < 0) [nx, nz] = [-nx, -nz];
    return { a, c, mx, mz, len, nx, nz, ry: Math.atan2(nx, nz) };
  });
}

/**
 * A vertical strip round an outline from y0 to y1 (planes, facing out; the glass is seen from both sides), open where
 * `skip` says (in pieces of half a metre there: the complex's doorways and its galleries' ends, Phase 4)
 */
export function strip(b: Batch, pts: Pt[], y0: number, y1: number, mat: THREE.Material, skip?: (x: number, z: number) => boolean) {
  for (const s of segments(pts)) {
    if (s.len < 1e-4) continue;
    const n = skip ? Math.max(1, Math.ceil(s.len / 0.5)) : 1;
    for (let k = 0; k < n; k++) {
      const [mx, mz] = [s.a[0] + ((s.c[0] - s.a[0]) * (k + 0.5)) / n, s.a[1] + ((s.c[1] - s.a[1]) * (k + 0.5)) / n];
      if (skip?.(mx, mz)) continue;
      b.add(new THREE.PlaneGeometry(s.len / n, y1 - y0).rotateY(s.ry).translate(mx, (y0 + y1) / 2, mz), mat);
    }
  }
}
/** Where a gallery meets a podium's face on its second storey (the glass and the fins open there, Phase 4) */
export const galleryEnd = (x: number, z: number) => GALLERIES.some((g) => z > g.z0 - 0.05 && z < g.z1 + 0.05 && x > g.x0 - 0.6 && x < g.x1 + 0.6);

/** A band round an outline: a box a segment, `depth` deep out from it, from y0 to y1 */
export function band(b: Batch, pts: Pt[], y0: number, y1: number, depth: number, mat: THREE.Material) {
  for (const s of segments(pts)) {
    if (s.len < 1e-4) continue;
    b.add(new THREE.BoxGeometry(s.len + 0.01, y1 - y0, depth).rotateY(s.ry).translate(s.mx + (s.nx * depth) / 2, (y0 + y1) / 2, s.mz + (s.nz * depth) / 2), mat);
  }
}

/** A flat shape of an outline at height y, facing up (or down) */
export function plate(pts: Pt[], y: number, down = false) {
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  // (facing down: turned over where it lies, not rotated, which would mirror it)
  if (down) g.scale(1, -1, 1);
  g.deleteAttribute('uv');
  return g.translate(0, y, 0);
}

let glassMat: THREE.Material | undefined;
/** The complex's clear blue glass (the podiums', the towers', the dome's, the bridges'): a soft sheen down each pane, the floors behind it; one material for all */
export function complexGlass(): THREE.Material {
  if (glassMat) return glassMat;
  const glassTex = canvasTex(64, 256, (c) => {
    const gr = c.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0, 'rgba(255,255,255,.8)');
    gr.addColorStop(0.2, 'rgba(255,255,255,.28)');
    gr.addColorStop(0.5, 'rgba(255,255,255,.5)');
    gr.addColorStop(0.7, 'rgba(255,255,255,.2)');
    gr.addColorStop(1, 'rgba(255,255,255,.65)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 256);
  });
  return (glassMat = lit(new THREE.MeshBasicMaterial({ color: '#5fb8ff', map: glassTex, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }), 1, 0.5));
}

/** Every place's colour, its portal's and its sign's */
const PLACE_COL: Record<string, string> = { telegram: PAL.telegram, vault: PAL.gold, shop: PAL.pink, workshop: '#ff8a3a' };
/** Each sign's copy (as the old buildings had them) */
const PLACE_SIGN: Record<string, string> = { telegram: 'TELEGRAM', vault: 'THE VAULT', shop: 'DROP 001', workshop: 'THE WORKSHOP' };

/** The window into each place, through its door: a lit scene of what's inside, no words */
function windowArt(id: string) {
  return canvasTex(256, 160, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 160);
    const [top, bottom] = id === 'vault' ? ['#3a2a10', '#8a6a24'] : id === 'workshop' ? ['#3a1a0c', '#a8481a'] : id === 'shop' ? ['#2a1030', '#c04a9a'] : ['#0c2a40', '#2aabee'];
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 160);
    if (id === 'vault') {
      // (the round vault door at the back, its spokes)
      c.fillStyle = '#c9a24a';
      c.beginPath();
      c.arc(128, 84, 52, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#5a4416';
      c.lineWidth = 6;
      c.stroke();
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3;
        c.beginPath();
        c.moveTo(128, 84);
        c.lineTo(128 + Math.cos(a) * 36, 84 + Math.sin(a) * 36);
        c.stroke();
      }
    } else if (id === 'workshop') {
      // (a pegboard of tools, the forge's glow, a workbench)
      c.fillStyle = '#5a3a22';
      c.fillRect(30, 20, 196, 80);
      c.fillStyle = '#1d1c22';
      for (let k = 0; k < 7; k++) c.fillRect(44 + k * 26, 30 + (k % 2) * 8, 8, 44);
      c.fillStyle = '#ffb340';
      c.fillRect(0, 120, 256, 8);
      c.fillStyle = '#2a2a30';
      c.fillRect(20, 108, 216, 12);
    } else if (id === 'shop') {
      // (a rail of clothes, a mannequin's silhouette, spotlights)
      c.fillStyle = '#e9e1d2';
      c.fillRect(20, 30, 216, 4);
      const cols = ['#1d1c22', '#e23b3b', '#f3f2f7', '#2aabee', '#f2c94c', '#1f6b52', '#ff6ad5'];
      for (let k = 0; k < 9; k++) {
        c.fillStyle = cols[k % cols.length];
        c.fillRect(28 + k * 23, 34, 18, 60 + (k % 3) * 8);
      }
      c.fillStyle = '#0b0a12';
      c.beginPath();
      c.ellipse(200, 60, 10, 12, 0, 0, Math.PI * 2);
      c.fill();
      c.fillRect(188, 72, 24, 60);
    } else {
      // (the couriers' counter, parcels on shelves, a paper plane)
      c.fillStyle = '#c9a46a';
      for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) c.fillRect(30 + k * 34, 24 + r * 30, 26 + (k % 2) * 4, 22);
      c.fillStyle = '#1d1c22';
      c.fillRect(0, 118, 256, 42);
      c.fillStyle = '#f3f2f7';
      c.beginPath();
      c.moveTo(150, 108);
      c.lineTo(230, 92);
      c.lineTo(176, 120);
      c.closePath();
      c.fill();
    }
  });
}

/** The side podiums and the four places' spots in them (buildLandmarks()) */
export function sidePodiums(scene: THREE.Scene, ctx: LandmarkCtx, crowd: Idle[]): Spot[] {
  const b = new Batch();
  const glassB = new Batch();
  const low = ctx.low;
  const n = low ? 3 : 6;
  const r = PODIUM.r;
  const glass = complexGlass();
  const slabEdge = toon('#e4ebf4');
  const fin = toon('#2a2f40');
  const plinth = toon('#1f2230');
  const floorIn = toon('#7d8aa6');
  const core = toon('#3a3f58');
  const roofTop = toon('#2a2d3c');
  const capRail = toon('#c9d2e0');
  const holoCyan = neon(PAL.cyan, 0.9, 1.2);
  const holoMagenta = neon(PAL.magenta, 0.9, 1.2);
  // (the floors' lights inside, warm, through the glass: brighter at night)
  const ceilingLight = lit(new THREE.MeshBasicMaterial({ color: '#fff1d0' }), 0.75, 1.15);
  // (the lobby behind a side door, seen through it: soft, never a lit slab)
  const lobby = lit(new THREE.MeshBasicMaterial({ color: '#8a96b8' }), 0.8, 0.7);
  const planterMat = toon(STONE.edge);
  const soil = toon(SOIL.bed);
  const shrubs = [toon(PLANT.shrub), toon(PLANT.shrubDark), toon(PLANT.clipped)];

  for (const [id, rect] of Object.entries(PODIUMS) as [PodiumId, Rect][]) {
    const [x0, z0, x1, z1] = rect;
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const face = outline(rect, r, n);
    const plinthTop = S + PODIUM.plinth;
    // The plinth, a hair proud of the glass, dark
    band(b, offset(face, rect, r, 0.02), S, plinthTop, 0.06, plinth);
    // The glass, storey by storey between the slabs' edges
    for (let k = 0; k < PODIUM.floors; k++) {
      const y0 = plinthTop + k * PODIUM.floor;
      strip(glassB, face, y0 + 0.1, y0 + PODIUM.floor - 0.06, glass, k === 1 ? galleryEnd : undefined);
    }
    // The slabs' white edges at each floor and the roof, proud of the glass; a hologram line under the first floor's
    // and the roof's
    for (let k = 0; k <= PODIUM.floors; k++) {
      const y = plinthTop + k * PODIUM.floor;
      band(b, offset(face, rect, r, 0.006), y - 0.06, y + 0.1, 0.1, slabEdge);
    }
    const holoAt = offset(face, rect, r, 0.11);
    band(b, holoAt, plinthTop + PODIUM.floor - 0.1, plinthTop + PODIUM.floor - 0.08, 0.012, holoCyan);
    band(b, holoAt, PODIUM_H - 0.1, PODIUM_H - 0.08, 0.012, holoMagenta);
    // The fins: dark steel, one every metre or so along each face (the corners' glass between them), clear of the
    // shopfronts' portals
    const portals = SHOPFRONTS.filter((s) => s.podium === id);
    const finAt = (x: number, z: number, ry: number) => b.add(new THREE.BoxGeometry(0.06, PODIUM_H - PODIUM.plinth, 0.12).rotateY(ry).translate(x, plinthTop + (PODIUM_H - PODIUM.plinth) / 2, z), fin);
    for (let x = x0 + r + 0.6; x < x1 - r - 0.3; x += 1.2) {
      finAt(x, z0 - 0.06, 0);
      if (!portals.some((p) => Math.abs(x - p.x) < p.w / 2 + 0.2)) finAt(x, z1 + 0.06, 0);
    }
    for (let z = z0 + r + 0.6; z < z1 - r - 0.3; z += 1.2) for (const x of [x0 - 0.06, x1 + 0.06]) if (!galleryEnd(x, z)) finAt(x, z, Math.PI / 2);
    // Inside, seen through the glass: each floor's slab, the core in the middle (the twin tower's, Phase 3), slim
    // columns round it, the lights along the ceilings
    const inner = offset(face, rect, r, -0.08);
    for (let k = 0; k < PODIUM.floors; k++) {
      const y = plinthTop + k * PODIUM.floor;
      b.add(plate(inner, y + 0.012), floorIn);
      b.add(plate(inner, y + PODIUM.floor - 0.07, true), floorIn);
    }
    b.add(new THREE.CylinderGeometry(1.5, 1.5, PODIUM_H - PODIUM.plinth, low ? 10 : 18).translate(cx, plinthTop + (PODIUM_H - PODIUM.plinth) / 2, cz), core);
    if (!low)
      b.detail(() => {
        for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]])
          b.add(new THREE.CylinderGeometry(0.1, 0.1, PODIUM_H - PODIUM.plinth, 8).translate(cx + dx * (x1 - x0) * 0.3, plinthTop + (PODIUM_H - PODIUM.plinth) / 2, cz + dz * (z1 - z0) * 0.3), fin);
        for (let k = 0; k < PODIUM.floors; k++) {
          const y = plinthTop + (k + 1) * PODIUM.floor - 0.08;
          for (const s of segments(offset(face, rect, r, -0.6))) if (s.len > 0.5) b.add(new THREE.BoxGeometry(s.len * 0.8, 0.02, 0.06).rotateY(s.ry).translate(s.mx, y, s.mz), ceilingLight);
        }
      });
    // The roof: its deck, a glass balustrade with a steel cap round its edge, gardens in curved beds either side of
    // the tower's base, the base ringed in hologram
    b.add(plate(offset(face, rect, r, 0.1), PODIUM_H + 0.1), roofTop);
    const rail = offset(face, rect, r, -0.05);
    strip(glassB, rail, PODIUM_H + 0.1, PODIUM_H + 0.6, glass);
    band(b, rail, PODIUM_H + 0.6, PODIUM_H + 0.64, 0.05, capRail);
    b.add(new THREE.CylinderGeometry(1.7, 1.8, 0.12, low ? 12 : 24).translate(cx, PODIUM_H + 0.16, cz), plinth);
    for (const [rr, y] of [[2.1, 0.32], [2.6, 0.62]] as [number, number][]) {
      const ring = new THREE.TorusGeometry(rr, 0.012, 4, low ? 24 : 48).rotateX(Math.PI / 2).translate(cx, PODIUM_H + y, cz);
      b.add(ring, y < 0.5 ? holoCyan : holoMagenta);
    }
    for (const dz of [-1, 1]) {
      const bz = cz + dz * ((z1 - z0) / 2 - 2.2);
      b.add(new THREE.BoxGeometry(x1 - x0 - 2 * r - 0.8, 0.3, 1.1).translate(cx, PODIUM_H + 0.25, bz), planterMat);
      b.add(new THREE.BoxGeometry(x1 - x0 - 2 * r - 1.0, 0.04, 0.9).translate(cx, PODIUM_H + 0.41, bz), soil);
      for (let x = x0 + r + 0.6; x < x1 - r - 0.4; x += 0.55) {
        const g = new THREE.SphereGeometry(0.26, low ? 5 : 7, low ? 3 : 5).scale(1, 0.75, 1);
        b.add(g.translate(x, PODIUM_H + 0.55, bz + Math.sin(x * 3.1) * 0.15), shrubs[Math.floor(x * 7) % 3]);
      }
    }
    // The side doors (glass, framed, closed till the floors open: docs/emporium-plan.md Phase 4) at the middle of the
    // north face and of the faces on the ring and the plaza
    const sideDoor = (x: number, z: number, ry: number) => {
      const g = new THREE.BoxGeometry(1.5, 1.4, 0.1).rotateY(ry).translate(x, plinthTop + 0.7, z);
      b.add(g, fin);
      b.add(new THREE.PlaneGeometry(1.3, 1.25).rotateY(ry).translate(x + Math.sin(ry) * 0.06, plinthTop + 0.66, z + Math.cos(ry) * 0.06), lobby);
    };
    if (id === 'west') sideDoor(cx, z0 - 0.02, Math.PI);
    sideDoor(x0 - 0.02, cz, -Math.PI / 2);
    sideDoor(x1 + 0.02, cz, Math.PI / 2);
  }
  // The planters at their feet: stone beds, soil, shrubs along them
  for (const [a0, b0, a1, b1] of podiumPlanters()) {
    b.box(a0, S, b0, a1 - a0, PLANTER_H, b1 - b0, planterMat);
    b.box(a0 + 0.05, S + PLANTER_H - 0.02, b0 + 0.05, a1 - a0 - 0.1, 0.03, b1 - b0 - 0.1, soil);
    const along = a1 - a0 > b1 - b0;
    const len = along ? a1 - a0 : b1 - b0;
    for (let t = 0.3; t < len - 0.2; t += 0.45) {
      const [x, z] = along ? [a0 + t, (b0 + b1) / 2] : [(a0 + a1) / 2, b0 + t];
      const g = new THREE.SphereGeometry(0.24, low ? 5 : 7, low ? 3 : 5).scale(1, 0.8, 1);
      b.add(g.translate(x, S + PLANTER_H + 0.14, z), shrubs[Math.floor(t * 5) % 3]);
    }
  }
  // The Workshop's car bay on ew1: a roller door in the east podium's north face, a hazard band over it
  {
    const [, z0] = PODIUMS.east;
    const [a, c] = WORKSHOP_BAY;
    const roller = canvasTex(256, 128, (cx) => {
      cx.fillStyle = '#6a6e7a';
      cx.fillRect(0, 0, 256, 128);
      cx.fillStyle = '#4a4e5a';
      for (let y = 0; y < 128; y += 10) cx.fillRect(0, y, 256, 4);
    });
    const hazard = canvasTex(256, 32, (cx) => {
      for (let k = -2; k < 20; k++) {
        cx.fillStyle = k % 2 ? '#1d1c22' : '#f5c400';
        cx.beginPath();
        cx.moveTo(k * 16, 32);
        cx.lineTo(k * 16 + 16, 32);
        cx.lineTo(k * 16 + 32, 0);
        cx.lineTo(k * 16 + 16, 0);
        cx.fill();
      }
    });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(c - a, 1.35).rotateY(Math.PI), new THREE.MeshToonMaterial({ map: roller }));
    door.position.set((a + c) / 2, S + PODIUM.plinth + 0.68, z0 - 0.08);
    scene.add(fx(door));
    const band2 = new THREE.Mesh(new THREE.PlaneGeometry(c - a + 0.3, 0.16).rotateY(Math.PI), new THREE.MeshToonMaterial({ map: hazard }));
    band2.position.set((a + c) / 2, S + PODIUM.plinth + 1.45, z0 - 0.09);
    scene.add(fx(band2));
  }
  const body = new THREE.Group();
  body.name = 'complex-podiums';
  b.build(body);
  const glassGroup = new THREE.Group();
  glassGroup.name = 'complex-podiums-glass';
  glassB.build(glassGroup, { cast: false, receive: false });
  scene.add(body, fx(glassGroup));

  // The four places' shopfronts, each its own spot
  const spots: Spot[] = [];
  for (const sf of SHOPFRONTS) {
    const z1 = PODIUMS[sf.podium][3];
    const col = PLACE_COL[sf.id];
    const sp = spot(scene, sf.id as SpotId, V(sf.x, 1.4, z1 + 1.0), 6.5, V(sf.x, S + PODIUM_H + 1.6, z1 - 0.6));
    const pb = new Batch();
    const frame = toon(col);
    const top = S + PODIUM.plinth + PODIUM.floor - 0.06;
    // Its portal: posts and a head in its colour, a step proud of the glass; the doors' glass leaves, framed
    for (const dx of [-sf.w / 2, sf.w / 2 - 0.14]) pb.box(sf.x + dx, S, z1, 0.14, top - S + 0.1, 0.18, frame);
    pb.box(sf.x - sf.w / 2, top, z1, sf.w, 0.16, 0.18, frame);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(sf.w - 0.3, top - S - PODIUM.plinth - 0.02), signMat(windowArt(sf.id), 1, 1.5));
    win.position.set(sf.x, (S + PODIUM.plinth + top) / 2, z1 + 0.02);
    sp.group.add(fx(win));
    // (two glass leaves in slim dark frames, the window into the place through them)
    for (const dx of [-0.4, 0.4]) {
      const [lx, ly] = [sf.x + dx, S + PODIUM.plinth];
      for (const ex of [-0.36, 0.32]) pb.box(lx + ex, ly, z1 + 0.04, 0.04, 1.32, 0.03, fin);
      for (const ey of [0, 1.28]) pb.box(lx - 0.36, ly + ey, z1 + 0.04, 0.72, 0.04, 0.03, fin);
      pb.add(new THREE.PlaneGeometry(0.64, 1.24).translate(lx, ly + 0.66, z1 + 0.055), glass);
    }
    pb.box(sf.x - 0.03, S + PODIUM.plinth + 0.4, z1 + 0.06, 0.06, 0.5, 0.03, toon(PAL.gold));
    // The glass canopy over it on steel brackets, its edge lit in its colour
    pb.box(sf.x - sf.w / 2 - 0.2, top + 0.18, z1, sf.w + 0.4, 0.04, 1.0, fin);
    pb.add(new THREE.BoxGeometry(sf.w + 0.36, 0.02, 0.96).translate(sf.x, top + 0.23, z1 + 0.5), glass);
    pb.box(sf.x - sf.w / 2 - 0.2, top + 0.17, z1 + 0.98, sf.w + 0.4, 0.025, 0.025, neon(col, 0.9, 1.25));
    for (const dx of [-sf.w / 2, sf.w / 2]) pb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.9).rotateX(-0.95).translate(sf.x + dx, top + 0.55, z1 + 0.45), fin);
    // Its sign over the canopy, on the second storey's glass
    sp.group.add(sign(signMat(neonSign(PLACE_SIGN[sf.id], col, { board: '#0b0a18' }), 1, 2.4), sf.w - 0.2, (sf.w - 0.2) / 4, sf.x, top + 0.75, z1 + 0.04));
    pb.build(sp.group);
    spots.push(sp);
  }
  // People at the doors: a queue at Drop 001, someone at the Vault, a pair by the post office
  const at = (id: string) => SHOPFRONTS.find((s) => s.id === id)!;
  const zs = PODIUMS.east[3];
  for (let k = 0; k < 4; k++) crowd.push({ x: at('shop').x + 0.9 + (k % 2) * 0.05, z: zs + 0.55 + k * 0.38, ry: Math.PI, act: 'queue' });
  crowd.push({ x: at('vault').x + 1.4, z: PODIUMS.west[3] + 0.6, ry: Math.PI, act: 'phone' });
  crowd.push({ x: at('telegram').x - 1.3, z: PODIUMS.west[3] + 0.7, ry: 1.07, act: 'chat' }, { x: at('telegram').x - 0.8, z: PODIUMS.west[3] + 0.95, ry: -2.07, act: 'chat' });
  return spots;
}

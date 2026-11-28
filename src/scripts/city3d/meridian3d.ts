/*
 * Port Meridian's landmarks, drawn (docs/meridian-plan.md, Phase 4): the buildings that are designed, not grown.
 * Its own chunk, fetched by the stage (citystage.ts) when the city is Port Meridian. Their sizes and what a car runs
 * into are maplandmarks.ts (DOM-free); this only draws them.
 *
 * Meridian Spire: dark glass in the game's own look, its colour in its light (the owner's call: dark shafts, colour
 * in the light). Its windows are one small texture repeated, most of them dark, so the tower glows as many small
 * lights and never as a lit slab.
 */
import * as THREE from 'three';
import { Batch, liveTex, neon, rng, toon } from './kit';
import type { CityMap, Pt } from './citymap';
import { SPIRE, spireColumns } from './maplandmarks';

/** A window's size on a tower's face, in tiles (how the windows' texture is laid) */
const PANE = { w: 0.78, h: 0.6 } as const;
/** The windows' texture: this many across and up, repeating */
const GRID = { cols: 16, rows: 32 } as const;

/** A sheet of windows: a dark frame, most panes dark, `lit` of them alight in the tones given. Drawn once, repeated up a tower. */
function windowsTex(seed: number, lit: number, tones: string[]) {
  const r = rng(seed);
  const tex = liveTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    const cw = w / GRID.cols;
    const ch = h / GRID.rows;
    for (let j = 0; j < GRID.rows; j++)
      for (let i = 0; i < GRID.cols; i++) {
        if (r() > lit) continue;
        ctx.fillStyle = tones[Math.floor(r() * tones.length)];
        ctx.globalAlpha = 0.45 + r() * 0.55;
        ctx.fillRect(i * cw + 2, j * ch + 3, cw - 4, ch - 6);
      }
    ctx.globalAlpha = 1;
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** A wall: a four-cornered face (bottom left, bottom right, top right, top left, seen from outside), its windows laid from `u0` across and `v0` up */
function wall(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, u0 = 0, v0 = 0) {
  const g = new THREE.BufferGeometry();
  const w = a.distanceTo(b) / PANE.w / GRID.cols;
  const h = a.distanceTo(d) / PANE.h / GRID.rows;
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, d].flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u0 + w, v0, u0 + w, v0 + h, u0, v0 + h], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A square stage of a tower: four walls from y0 to y1, half its width at the foot and the top, and a dark cap */
function stage(b: Batch, at: Pt, y0: number, y1: number, half0: number, half1: number, glass: THREE.Material, dark: THREE.Material) {
  const [x, z] = at;
  // (round the four sides: each wall's bottom corners, then its top ones, seen from outside)
  const corner = (h: number, y: number) => [v(x - h, y, z + h), v(x + h, y, z + h), v(x + h, y, z - h), v(x - h, y, z - h)];
  const foot = corner(half0, y0);
  const top = corner(half1, y1);
  for (let i = 0; i < 4; i++) b.add(wall(foot[i], foot[(i + 1) % 4], top[(i + 1) % 4], top[i], i * 0.37, (y0 / PANE.h / GRID.rows) % 1), glass);
  b.add(new THREE.PlaneGeometry(half1 * 2, half1 * 2).rotateX(-Math.PI / 2).translate(x, y1, z), dark);
}

/** Meridian Spire, where its place stands on the map */
function buildSpire(scene: THREE.Scene, at: Pt, y: number) {
  const [x, z] = at;
  const b = new Batch();
  const lights = new Batch();
  const dark = toon('#0a0f18');
  const steel = toon('#1c2430');
  const paving = toon('#141a24');
  // Glass: dark, a few panes alight in cold tones; the seam's and the notch's glass far more of them
  const glass = toon('#0b1422', { emissive: new THREE.Color('#ffffff'), emissiveMap: windowsTex(7, 0.11, ['#7fe9ff', '#5fb8d8', '#bfefff', '#ffd9a0']), emissiveIntensity: 1 });
  const seam = toon('#0e1c2c', { emissive: new THREE.Color('#ffffff'), emissiveMap: windowsTex(19, 0.62, ['#8ff0ff', '#58d0ff', '#c8f6ff']), emissiveIntensity: 1 });

  // The forecourt: dark paving out past the drive
  b.add(new THREE.CircleGeometry(SPIRE.forecourt, 40).rotateX(-Math.PI / 2).translate(x, y + 0.14, z), paving);

  // The podium: eight-sided, its walls glass, its top a terrace
  const { r, h } = SPIRE.podium;
  const R = r / Math.cos(Math.PI / 8);
  const ring = (rad: number, yy: number) => Array.from({ length: 8 }, (_, i) => v(x + Math.cos((i + 0.5) * (Math.PI / 4)) * rad, yy, z - Math.sin((i + 0.5) * (Math.PI / 4)) * rad));
  const p0 = ring(R, y);
  const p1 = ring(R, y + h);
  for (let i = 0; i < 8; i++) b.add(wall(p0[i], p0[(i + 1) % 8], p1[(i + 1) % 8], p1[i], i * 0.21), glass);
  b.add(new THREE.CircleGeometry(R, 8, Math.PI / 8).rotateX(-Math.PI / 2).translate(x, y + h, z), dark);
  // A lit line round the podium's lip, and its door: a tall lit slot facing the south gate
  for (let i = 0; i < 8; i++) {
    const a = p1[i];
    const c = p1[(i + 1) % 8];
    const mid = a.clone().add(c).multiplyScalar(0.5);
    lights.add(new THREE.BoxGeometry(a.distanceTo(c), 0.12, 0.12).rotateY(Math.atan2(-(c.z - a.z), c.x - a.x)).translate(mid.x, mid.y + 0.08, mid.z), neon('#3fe0ff', 1, 1.1));
  }
  // (a door's worth of light, dim: a lit slab mustn't wash the forecourt out)
  lights.add(new THREE.BoxGeometry(3.2, 3.6, 0.1).translate(x, y + 2.1, z + r + 0.06), neon('#9fd8e8', 0.5, 0.55));
  b.add(new THREE.BoxGeometry(4.4, 4.6, 0.6).translate(x, y + 2.3, z + r - 0.1), steel);

  // The canopy over the drive: a ring on four columns, a thin lit edge
  const { canopy } = SPIRE;
  b.add(new THREE.RingGeometry(r - 0.5, canopy.r, 48).rotateX(-Math.PI / 2).translate(x, y + canopy.y + canopy.t, z), steel);
  b.add(new THREE.RingGeometry(r - 0.5, canopy.r, 48).rotateX(Math.PI / 2).translate(x, y + canopy.y, z), dark);
  b.add(new THREE.CylinderGeometry(canopy.r, canopy.r, canopy.t, 48, 1, true).translate(x, y + canopy.y + canopy.t / 2, z), steel);
  lights.add(new THREE.TorusGeometry(canopy.r + 0.05, 0.035, 4, 64).rotateX(Math.PI / 2).translate(x, y + canopy.y + 0.1, z), neon('#ff9a3c', 1, 1.05));
  for (const [cx, cz] of spireColumns(at)) b.box(cx - canopy.column / 2, y, cz - canopy.column / 2, canopy.column, canopy.y, canopy.column, steel);

  // The shaft: two stages that step in, a fin up each corner, the lit seam down the north and south faces
  for (const s of SPIRE.stages) {
    stage(b, at, y + s.y0, y + s.y1, s.half0, s.half1, glass, dark);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const fin = new THREE.BoxGeometry(0.7, s.y1 - s.y0, 0.7);
        b.add(fin.translate(x + sx * ((s.half0 + s.half1) / 2 + 0.05), y + (s.y0 + s.y1) / 2, z + sz * ((s.half0 + s.half1) / 2 + 0.05)), steel);
      }
    for (const sz of [-1, 1]) {
      const z0 = z + sz * (s.half0 + 0.22);
      const z1 = z + sz * (s.half1 + 0.22);
      const from = Math.max(s.y0, SPIRE.seam.y0);
      const hw = SPIRE.seam.w / 2;
      const quad = sz > 0 ? [v(x - hw, y + from, z0), v(x + hw, y + from, z0), v(x + hw, y + s.y1, z1), v(x - hw, y + s.y1, z1)] : [v(x + hw, y + from, z0), v(x - hw, y + from, z0), v(x - hw, y + s.y1, z1), v(x + hw, y + s.y1, z1)];
      b.add(wall(quad[0], quad[1], quad[2], quad[3], 0.13, (from / PANE.h / GRID.rows) % 1), seam);
    }
  }

  // The crown: a blade each side of the notch, rising to its outer edge, the notch's glass between them
  const top = SPIRE.stages[SPIRE.stages.length - 1];
  const half = top.half1;
  const { crown } = SPIRE;
  for (const sx of [-1, 1]) {
    // (the blade's outline seen from the south: its foot on the shaft, its inner edge low, its outer edge high)
    const out = x + sx * half;
    const inn = x + sx * crown.inner;
    const yt = y + top.y1;
    const lo = yt + crown.notch;
    const hi = y + crown.top;
    for (const sz of [-1, 1]) {
      const zz = z + sz * half;
      // The blade's north or south face: a four-cornered wall with a slanted top, wound to face out
      const face = sx * sz > 0 ? [v(inn, yt, zz), v(out, yt, zz), v(out, hi, zz), v(inn, lo, zz)] : [v(out, yt, zz), v(inn, yt, zz), v(inn, lo, zz), v(out, hi, zz)];
      b.add(wall(face[0], face[1], face[2], face[3], 0.4), glass);
    }
    // Its outer face, its inner face (onto the notch) and its slanted top
    const o = sx > 0 ? [v(out, yt, z + half), v(out, yt, z - half), v(out, hi, z - half), v(out, hi, z + half)] : [v(out, yt, z - half), v(out, yt, z + half), v(out, hi, z + half), v(out, hi, z - half)];
    b.add(wall(o[0], o[1], o[2], o[3], 0.7), glass);
    const n = sx > 0 ? [v(inn, yt, z - half), v(inn, yt, z + half), v(inn, lo, z + half), v(inn, lo, z - half)] : [v(inn, yt, z + half), v(inn, yt, z - half), v(inn, lo, z - half), v(inn, lo, z + half)];
    b.add(wall(n[0], n[1], n[2], n[3], 0.2), seam);
    const cap = new THREE.BufferGeometry();
    const c = sx > 0 ? [v(inn, lo, z + half), v(out, hi, z + half), v(out, hi, z - half), v(inn, lo, z - half)] : [v(out, hi, z + half), v(inn, lo, z + half), v(inn, lo, z - half), v(out, hi, z - half)];
    cap.setAttribute('position', new THREE.Float32BufferAttribute(c.flatMap((p) => [p.x, p.y, p.z]), 3));
    cap.setIndex([0, 1, 2, 0, 2, 3]);
    cap.computeVertexNormals();
    b.add(cap, dark);
    // A red light on the blade's tip, front and back
    for (const sz of [-1, 1]) lights.add(new THREE.BoxGeometry(0.5, 0.5, 0.5).translate(out - sx * 0.4, hi + 0.2, z + sz * (half - 0.4)), neon('#ff2a3d'));
  }
  // The notch's floor: glass, alight
  b.add(new THREE.PlaneGeometry(crown.inner * 2, half * 2).rotateX(-Math.PI / 2).translate(x, y + top.y1 + 0.05, z), dark);
  for (const sz of [-1, 1]) {
    const zz = z + sz * (half - 0.3);
    const q = sz > 0 ? [v(x - crown.inner, y + top.y1, zz), v(x + crown.inner, y + top.y1, zz), v(x + crown.inner, y + top.y1 + crown.notch, zz), v(x - crown.inner, y + top.y1 + crown.notch, zz)] : [v(x + crown.inner, y + top.y1, zz), v(x - crown.inner, y + top.y1, zz), v(x - crown.inner, y + top.y1 + crown.notch, zz), v(x + crown.inner, y + top.y1 + crown.notch, zz)];
    b.add(wall(q[0], q[1], q[2], q[3], 0.05), seam);
  }

  const group = new THREE.Group();
  b.build(group, { cast: false, lift: false });
  lights.build(group, { cast: false, lift: false });
  scene.add(group);
}

/** Draws Port Meridian's landmarks into the stage's scene. `ground(x, z)` is the ground's height. */
export function dressMeridian(scene: THREE.Scene, map: CityMap, ground: (x: number, z: number) => number) {
  const spire = map.places.find((p) => p.id === 'meridian-spire');
  if (spire) buildSpire(scene, spire.at, ground(spire.at[0], spire.at[1]));
}

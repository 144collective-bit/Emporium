/*
 * A tower's face (shared by the map cities' drawing: meridian3d.ts's landmarks, mapcity3d.ts's buildings): its
 * windows as one small texture repeated, most of them dark, so a tower glows as many small lights and never as a lit
 * slab; and a wall laid with them at a window's size, wherever it stands.
 */
import * as THREE from 'three';
import { liveTex, rng } from './kit';

/** A window's size on a tower's face, in tiles (how the windows' texture is laid) */
export const PANE = { w: 0.78, h: 0.6 } as const;
/** The windows' texture: this many across and up, repeating */
export const GRID = { cols: 16, rows: 32 } as const;

/** A sheet of windows: a dark frame, most panes dark, `lit` of them alight in the tones given. Drawn once, repeated up a tower. */
export function windowsTex(seed: number, lit: number, tones: string[]) {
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
export function wall(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, u0 = 0, v0 = 0) {
  const g = new THREE.BufferGeometry();
  const w = a.distanceTo(b) / PANE.w / GRID.cols;
  const h = a.distanceTo(d) / PANE.h / GRID.rows;
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, d].flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u0 + w, v0, u0 + w, v0 + h, u0, v0 + h], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

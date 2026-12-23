/*
 * The Emporium's floors and ceilings finished (docs/emporium-plan.md's "finished halls"; the loop's hunt, H48: each was
 * one plain sheet of colour): the floors' tiles and the ceilings' joints and light panels, as two small repeating
 * textures over the sheets that were there. No geometry and no draw of their own, so the stairs' and shafts' openings
 * cut them as they cut the sheets. Used by towers.ts.
 */
import * as THREE from 'three';
import { canvasTex } from './kit';

/** How far each pattern runs before it repeats (tiles of the city's grid): two by two floor tiles; two ceiling bays */
export const FLOOR_STEP = 1;
export const CEILING_STEP = 1.6;

/** A flat sheet's texture coordinates from where each point lies on it, `step` a repeat (before it's turned or moved, so the pattern turns with its floor) */
export function tileUv<G extends THREE.BufferGeometry>(g: G, step: number): G {
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) uv.set([p.getX(i) / step, p.getZ(i) / step], i * 2);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

const repeat = (t: THREE.Texture) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};

let floors: THREE.Texture | undefined;
/** The floors' tiles, in greys over each floor's own colour: four a repeat, a shade apart, dark joints between */
export const floorTiles = () =>
  (floors ??= repeat(
    canvasTex(256, 256, (c) => {
      c.fillStyle = '#8c8c8c';
      c.fillRect(0, 0, 256, 256);
      ['#ffffff', '#eeeeee', '#f3f3f3', '#fafafa'].forEach((shade, k) => {
        c.fillStyle = shade;
        c.fillRect((k % 2) * 128 + 2, Math.floor(k / 2) * 128 + 2, 124, 124);
      });
    })
  ));

let ceilings: THREE.Texture | undefined;
/** The ceilings' tiles, in greys over their colour: joints between, a light panel in a slim frame in every other row */
export const ceilingPanels = () =>
  (ceilings ??= repeat(
    canvasTex(256, 256, (c) => {
      c.fillStyle = '#b4b4b4';
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = '#d6d6d6';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61);
      c.fillStyle = '#9a9a9a';
      c.fillRect(32, 80, 192, 32);
      c.fillStyle = '#ffffff';
      c.fillRect(36, 84, 184, 24);
    })
  ));

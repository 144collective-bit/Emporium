/*
 * A beam of light in the night sky (the pyramid's column, the Neon Mile's and Club PULSE's searchlights, the air
 * base's watchtowers'): a module of its own, so none of those chunks pulls in another.
 */
import * as THREE from 'three';

/** A beam: how long, its radius at the lens and at its end, and how fast it fades along it */
export interface Beam {
  h: number;
  r0: number;
  r1: number;
  fade?: number;
  sides?: number;
}

/** The shells a beam is made of, each a share of its radius, and the steps along it its fade is drawn in */
export const SHELLS = [1, 0.72, 0.44] as const;
export const STEPS = 6;

/**
 * A beam up +y from the origin: shells one inside another, so its light thins out towards its sides, each fading to
 * nothing along it (vertex alpha; together as bright down the middle as one cone). One plain cone each before: flat
 * across, with hard edges (the loop's hunt, H43 and H46). Its material wants `vertexColors`, `transparent`, additive
 * blending and no fog (added light would add the haze's own colour too)
 */
export function softBeam({ h, r0, r1, fade = 1.6, sides = 16 }: Beam): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (const k of SHELLS) {
    const g = new THREE.CylinderGeometry(r1 * k, r0 * k, h, sides, STEPS, true).translate(0, h / 2, 0);
    const p = g.attributes.position as THREE.BufferAttribute;
    const at = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      col.push(1, 1, 1, Math.max(0, 1 - p.getY(i) / h) ** fade / SHELLS.length);
    }
    for (const i of g.index!.array) idx.push(at + i);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  out.setIndex(idx);
  return out;
}

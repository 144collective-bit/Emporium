/*
 * Camouflage (docs/car-models-plan.md Phase 5): big flat patches over a car's paint, in its accent and a darker tone
 * of it. The garage's livery of that name (carstyle.ts) and the base's parked Mud Buster (airbase3d.ts) share it.
 */
import * as THREE from 'three';

/** `camo(paint, accent, where)`: patches wandering over the whole car (its drawn numbers), their edges a pixel soft */
export const CAMO_GLSL = /* glsl */ `
float patches(vec3 p) {
  p += 0.16 * vec3(sin(p.y * 7.1 + p.z * 3.7), sin(p.z * 6.3 + p.x * 4.9 + 1.3), sin(p.x * 5.7 + p.y * 6.1 + 2.1));
  return sin(p.x * 6.1 + 0.7) * sin(p.y * 7.3 + p.x * 2.1 + 1.9) + sin(p.z * 6.7 + p.x * 3.3) * sin(p.y * 4.1 + 0.4);
}
float patchAt(float f, float over) {
  float w = fwidth(f) + 1e-5;
  return smoothstep(over - w, over + w, f);
}
vec3 camo(vec3 c, vec3 accent, vec3 p) {
  c = mix(c, accent, patchAt(patches(p), 0.28));
  return mix(c, accent * 0.42, patchAt(patches(p.zxy * 1.15 + 3.7), 0.72));
}
`;

/** A cars' paint material with the patches on it, for a model at its size in the world (`scale` of its drawing) */
export function camoPaint(base: THREE.MeshToonMaterial, accent: string, scale: number) {
  const m = new THREE.MeshToonMaterial({ color: base.color, gradientMap: base.gradientMap, vertexColors: true, name: 'car-camo' });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAccent = { value: new THREE.Color(accent) };
    sh.uniforms.uDrawn = { value: 1 / scale };
    sh.vertexShader = `uniform float uDrawn;\nvarying vec3 vLiv;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLiv = position * uDrawn;')}`;
    sh.fragmentShader = `uniform vec3 uAccent;\nvarying vec3 vLiv;\n${CAMO_GLSL}${sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = camo(diffuseColor.rgb, uAccent, vLiv);')}`;
  };
  m.customProgramCacheKey = () => 'car-camo';
  return m;
}

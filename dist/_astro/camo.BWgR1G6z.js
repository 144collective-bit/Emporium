import{at as e,h as t}from"./three.CkRsi1zH.js";var n=`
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
`;function r(r,i,a){let o=new e({color:r.color,gradientMap:r.gradientMap,vertexColors:!0,name:`car-camo`});return o.onBeforeCompile=e=>{e.uniforms.uAccent={value:new t(i)},e.uniforms.uDrawn={value:1/a},e.vertexShader=`uniform float uDrawn;\nvarying vec3 vLiv;\n${e.vertexShader.replace(`#include <begin_vertex>`,`#include <begin_vertex>
vLiv = position * uDrawn;`)}`,e.fragmentShader=`uniform vec3 uAccent;\nvarying vec3 vLiv;\n${n}${e.fragmentShader.replace(`#include <color_fragment>`,`#include <color_fragment>
diffuseColor.rgb = camo(diffuseColor.rgb, uAccent, vLiv);`)}`},o.customProgramCacheKey=()=>`car-camo`,o}export{r as n,n as t};
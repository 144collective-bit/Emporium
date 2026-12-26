import{c as e,et as t,h as n,s as r}from"./three.CkRsi1zH.js";import{J as i,j as a,rt as o}from"./kit.DXsiPAWI.js";import{w as s}from"./airframe.BgkxXyJ2.js";import{d as c,f as l,o as u,s as d}from"./aircraftkit.uIvqfctd.js";var f={neon:[.35,2.4],strobe:[.6,2.4]},p=new WeakMap;function m(i){let a=p.get(i);if(a)return a;let m=[],h=(t,r,i,a)=>{let o=a&&t.attributes.lit,s=l(t.clone(),!1,!r),c=s.attributes.position.count,u=new Float32Array(c*3),f=new Float32Array(c*3),p=new Float32Array(c*2);for(let e=0;e<c;e++){let t=r??new n().fromBufferAttribute(s.attributes.color,e);(a?d:t).toArray(u,e*3),a&&(t.toArray(f,e*3),p.set(o?[o.getX(e),o.getY(e)]:a,e*2))}s.setAttribute(`color`,new e(u,3)),s.setAttribute(`accent`,new e(new Float32Array(c).fill(i),1)),s.setAttribute(`glow`,new e(f,3)),s.setAttribute(`glowLit`,new e(p,2)),m.push(s)};for(let e of i.parts)e.role!==`gear`&&e.role!==`decal`&&h(e.geo,e.role===`accent`?c:null,+(e.role===`accent`),f[e.role]);let g=new t;for(let e of i.frames)h(new r(1,1,1).translate(.5,0,0).applyMatrix4(s(e,0,g)),e.paint===`accent`?c:e.paint===`grey`?u:c,+(e.paint===`accent`));for(let e of i.spinners)h(e.blades,null,0);let _=o(m,!1);return p.set(i,_),_}var h=null;function g(){if(h)return h;let e=i(`#ffffff`,{vertexColors:!0,name:`aircraft-far`});return e.onBeforeCompile=e=>{e.uniforms.uNight=a,e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
attribute float accent;
attribute vec3 glow;
attribute vec2 glowLit;
uniform float uNight;
varying vec3 vGlow;`).replace(`#include <color_vertex>`,`vColor = vec4(color, 1.0);
#ifdef USE_INSTANCING_COLOR
vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, accent);
#endif`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vGlow = glow * mix(glowLit.x, glowLit.y, uNight);`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
varying vec3 vGlow;`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
totalEmissiveRadiance += vGlow;`)},e.customProgramCacheKey=()=>`aircraft-far`,h=e}export{m as farGeometry,g as farMaterial};
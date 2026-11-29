/*
 * The old Emporium's show, kept for the complex's main tower (towers.ts, docs/emporium-plan.md Phase 3): the LED
 * wall's pixel shows (drawWall: fixed copy only) and the hologram's material. The old twisting glass arcade itself
 * went with the complex's centre.
 */
import * as THREE from 'three';

/* A 3 x 5 pixel font for the LED wall: each glyph is five rows of three bits. */
const PIXEL_FONT: Record<string, number[]> = {
  A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7],
  F: [7, 4, 6, 4, 4], G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2],
  K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7], M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5], O: [2, 5, 5, 5, 2],
  P: [6, 5, 6, 4, 4], Q: [2, 5, 5, 6, 3], R: [6, 5, 6, 5, 5], S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2],
  U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5], Y: [5, 5, 2, 2, 2],
  Z: [7, 1, 2, 4, 7], '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [6, 1, 2, 4, 7], '3': [6, 1, 2, 1, 6],
  '4': [5, 5, 7, 1, 1], '5': [7, 4, 6, 1, 6], '6': [3, 4, 7, 5, 7], '7': [7, 1, 2, 2, 2], '8': [7, 5, 7, 5, 7],
  '9': [7, 5, 7, 1, 6], ' ': [0, 0, 0, 0, 0], '!': [2, 2, 2, 0, 2], ':': [0, 2, 0, 2, 0], '-': [0, 0, 7, 0, 0],
};
function pixelText(c: CanvasRenderingContext2D, s: string, x: number, y: number, color: string, k = 1, centre = true) {
  const w = s.length * 4 * k - k;
  let px = centre ? Math.round(x - w / 2) : x;
  c.fillStyle = color;
  for (const ch of s) {
    const g = PIXEL_FONT[ch] ?? PIXEL_FONT[' '];
    g.forEach((row, r) => {
      for (let b = 0; b < 3; b++) if (row & (4 >> b)) c.fillRect(px + b * k, y + r * k, k, k);
    });
    px += 4 * k;
  }
}
/** A little alien of our own, two frames, 8 x 6. */
const ALIEN = [
  [0x24, 0x7e, 0xdb, 0xff, 0x5a, 0x81],
  [0x24, 0x7e, 0xdb, 0xff, 0xa5, 0x42],
];
function sprite(c: CanvasRenderingContext2D, rows: number[], x: number, y: number, color: string) {
  c.fillStyle = color;
  rows.forEach((row, r) => {
    for (let b = 0; b < 8; b++) if (row & (0x80 >> b)) c.fillRect(x + b, y + r, 1, 1);
  });
}

/**
 * The LED wall's shows, drawn at 64 px wide and played at 8 frames a second.
 * Fixed copy only: nothing here may name or hint at the token.
 */
export const WALL_W = 64;
export const SHOWS = ['coin', 'invaders', 'eq', 'scores', 'degen'] as const;
export function drawWall(c: CanvasRenderingContext2D, H: number, show: (typeof SHOWS)[number], f: number, degen: HTMLImageElement | null) {
  // Each floor of the tower shows one 12 px band of the wall; text sits inside a band so no slab cuts it
  const bands = Math.floor(H / 12);
  const row = (band: number, k = 1) => band * 12 + (k === 2 ? 1 : 3);
  const mid = Math.floor(bands / 2);
  c.fillStyle = '#05040c';
  c.fillRect(0, 0, WALL_W, H);
  if (show === 'coin') {
    if (f % 8 < 5) {
      pixelText(c, 'INSERT', 32, row(mid - 3, 2), '#ffd36b', 2);
      pixelText(c, 'COIN', 32, row(mid - 2, 2), '#ffd36b', 2);
    }
    const w = Math.max(1, Math.round(Math.abs(Math.cos(f * 0.5)) * 5));
    c.fillStyle = '#ffd36b';
    c.fillRect(32 - w, row(mid, 2), w * 2, 10);
    c.fillStyle = '#b8862e';
    c.fillRect(32 - Math.max(1, w - 2), row(mid, 2) + 2, Math.max(2, (w - 2) * 2), 6);
    pixelText(c, 'PLAYER 1', 32, row(mid + 2), '#00eaff');
    if (f % 4 < 3) pixelText(c, 'READY', 32, row(mid + 3), '#00eaff');
  } else if (show === 'invaders') {
    const step = Math.floor(f / 2);
    const dx = (step % 12) - 6;
    const down = Math.floor(step / 12) % 4;
    const cols = ['#ff6ad5', '#a64dff', '#00eaff'];
    pixelText(c, 'SCORE 0420', 32, row(0), '#ffffff');
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) sprite(c, ALIEN[step % 2], 10 + k * 12 + dx, row(2 + r + down), cols[r]);
    const sx = 28 + Math.round(Math.sin(f * 0.3) * 18);
    c.fillStyle = '#7cff9e';
    c.fillRect(sx, row(bands - 1) + 3, 7, 3);
    c.fillRect(sx + 3, row(bands - 1) + 1, 1, 2);
    c.fillStyle = '#ffffff';
    c.fillRect(sx + 3, row(bands - 1) - 6 - ((f * 6) % (H - 30)), 1, 3);
  } else if (show === 'eq') {
    pixelText(c, 'GAME ON', 32, row(0, 2), '#ffffff', 2);
    for (let k = 0; k < 8; k++) {
      const lv = 0.2 + 0.8 * Math.abs(Math.sin(f * 0.37 + k * 1.3) * Math.cos(f * 0.21 + k));
      const n = Math.round(lv * (bands - 2));
      for (let j = 0; j < n; j++) {
        const t = j / (bands - 2);
        c.fillStyle = t < 0.33 ? '#ff2fb9' : t < 0.66 ? '#a64dff' : '#00eaff';
        c.fillRect(2 + k * 7.75, (bands - 1 - j) * 12 + 2, 6, 8);
      }
    }
  } else if (show === 'scores') {
    pixelText(c, 'HI SCORE', 32, row(1, 2), '#ff6ad5', 2);
    const rows = ['1 DEGEN 999990', '2 APE   777770', '3 CHAD  555550', '4 ANON  333330', '5 YOU   000010'];
    const hot = Math.floor(f / 4) % rows.length;
    rows.forEach((txt, i) => pixelText(c, txt, 32, row(3 + i), i === hot ? '#ffffff' : ['#ffd36b', '#00eaff', '#a64dff', '#ff6ad5', '#7cff9e'][i]));
  } else {
    if (degen) {
      const h = (bands - 4) * 12;
      const w = Math.round((degen.width / degen.height) * h);
      c.imageSmoothingEnabled = true;
      c.drawImage(degen, Math.round(32 - w / 2), 24, w, h);
    }
    if (f % 6 < 4) pixelText(c, 'GM DEGENS', 32, row(bands - 1), '#ffffff');
  }
  // LED grid
  c.fillStyle = 'rgba(0,0,0,.35)';
  for (let y = 0; y < H; y += 2) c.fillRect(0, y, WALL_W, 1);
}

/** Hologram light: rim-lit, scanlined, flickering, from pink at the feet to cyan at the head. */
export function holoMaterial(base: number, height: number) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, power: { value: 1 }, base: { value: base }, height: { value: height } },
    // (Skinned: Degen's body bends on its bones; the chunks do nothing on a plain mesh)
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        vY = wp.y;
        vec4 mv = viewMatrix * wp;
        vN = normalize(normalMatrix * objectNormal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time; uniform float power; uniform float base; uniform float height;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        // (clamped: a dot product a hair past 1 would make the base negative, and a negative number to a power is not a
        // number on a real graphics card)
        float rim = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.0);
        float scan = 0.6 + 0.4 * step(0.45, fract(vY * 9.0 - time * 1.2));
        float t = clamp((vY - base) / height, 0.0, 1.0);
        vec3 col = mix(vec3(1.0, 0.25, 0.8), vec3(0.0, 0.92, 1.0), smoothstep(0.1, 0.8, t));
        gl_FragColor = vec4(col * (0.18 + rim * 0.9) * scan * power, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

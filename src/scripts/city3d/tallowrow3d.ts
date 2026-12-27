/*
 * Tallow Row, drawn (docs/lot9-story-plan.md Phase 2; tallowrow.ts has its layout): the cobbles and flagstones, the
 * brick vault with the city's pipes and roots through it, the fronts, the gas lamps, the stairs and the bricked-up arch.
 * A chunk of its own, fetched when the caravan first lets you in (or its cut scene's watched again).
 *
 * - **Its light's its own**: one shader on its few materials, worked out from the lamps (`LAMPS`), in the cartoon's flat
 *   steps, so the day and the weather above are nothing to it and each lamp can come up by itself (`light()`). No neon.
 * - **The city above isn't drawn** while the camera's down here (`DEEP.draw`, underground.ts): everything but the Row,
 *   the lights and whoever's down there is out of the frame, the people lit warm, and all of it put back after.
 * - **Everyone home** (Phase 3): the windows and the picture house's bulbs come on by how far along they are (`home()`),
 *   Wick's lantern's off its hook, and there are more people about (rowfolk3d.ts). `rest()` is how it is to walk.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FONT_DISPLAY, fx, glowMat, liveTex, paintVertices, rng } from './kit';
import { UNDER } from './groundheight';
import { DEEP } from './underground';
import { makeFolk, type Folk } from './rowfolk3d';
import { ALL_HOME, NONE_HOME } from './rowstage';
import { LANTERN_RING, makeLantern } from './wick3d';
import { alongRow, ALL_LIT, COBBLES, CROWN, doorAndWindow, FRONTS, headingAt, HOOK, inRow, LAMP_H, LAMP_U, LAMPS, LAST, LIT, ROW_LEN, ROW_PASSAGES, ROW_SIGNS, ROW_SOLIDS, ROW_Y, spot, SPRING, STAIRS, THINGS, WALL, type RowFront, type RowThing } from './tallowrow';

type Geo = THREE.BufferGeometry;
/** What each surface is painted with: plain, or the brick or cobble picture over its colour, or what lights up from inside */
type Skin = 'plain' | 'brick' | 'cobble' | 'signs' | 'window';

/* ---------- The gaslight ---------- */

/** Each lamp: where it is, and its light in w */
const lampU = { value: LAMPS.map((l) => new THREE.Vector4(...at3(l.s, l.side * LAMP_U, LAMP_H), 1)) };
function at3(s: number, u: number, y: number): [number, number, number] {
  const [x, z] = spot(s, u);
  return [x, ROW_Y + y, z];
}
const WARM = '#ffc983';
const DARK = '#3b2c42';
/** The windows lit: those further along than this (rowstage.ts `homeAt()`), and what they all add to the street's light */
const homeU = { value: NONE_HOME };
const moreU = { value: 0 };
const WINDOW = '#ffc672';
/** A material of the Row's: its own colours, lit by the lamps and nothing else (`window`: and from inside, once they're home) */
function gaslit(map: THREE.Texture | null, window = false) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, map, fog: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLamps = lampU;
    sh.uniforms.uWarm = { value: new THREE.Color(WARM) };
    sh.uniforms.uDark = { value: new THREE.Color(DARK) };
    sh.uniforms.uMore = moreU;
    if (window) {
      sh.uniforms.uHome = homeU;
      sh.uniforms.uLit = { value: new THREE.Color(WINDOW) };
    }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt;\nvarying vec3 vOut;${window ? '\nvarying float vS;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;\nvOut = mat3(modelMatrix) * normal;${window ? '\nvS = uv.x;' : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt;\nvarying vec3 vOut;\nuniform vec4 uLamps[${LAMPS.length}];\nuniform vec3 uWarm;\nuniform vec3 uDark;\nuniform float uMore;${window ? '\nvarying float vS;\nuniform float uHome;\nuniform vec3 uLit;' : ''}`)
      .replace(
        '#include <opaque_fragment>',
        `float sum = uMore;
        vec3 n = normalize(vOut);
        for (int i = 0; i < ${LAMPS.length}; i++) {
          vec3 d = uLamps[i].xyz - vAt;
          float r = length(d);
          float facing = max(0.0, dot(n, d / max(r, 0.001)));
          sum += uLamps[i].w * (0.3 + 0.7 * facing) / (1.0 + r * r * 0.13);
        }
        // (the cartoon's steps: each a hard edge, a hair soft so it doesn't crawl)
        float e = fwidth(sum) + 0.006;
        float k = 0.07 + 0.17 * smoothstep(0.07 - e, 0.07 + e, sum) + 0.22 * smoothstep(0.17 - e, 0.17 + e, sum) + 0.26 * smoothstep(0.34 - e, 0.34 + e, sum) + 0.28 * smoothstep(0.6 - e, 0.6 + e, sum);
        outgoingLight *= mix(uDark * 0.55, uWarm, k) * (0.35 + k);
        ${window ? 'outgoingLight = mix(outgoingLight, uLit, smoothstep(0.0, 0.5, vS - uHome));' : ''}
        #include <opaque_fragment>`
      );
  };
  m.customProgramCacheKey = () => `gaslit-${map ? 1 : 0}${window ? 'w' : ''}`;
  return m;
}

/* ---------- The pictures ---------- */

function brickPic() {
  const t = liveTex(256, 256, (c) => {
    c.fillStyle = '#b9ada6';
    c.fillRect(0, 0, 256, 256);
    const r = rng(19);
    for (let y = 0; y < 8; y++)
      for (let x = -1; x < 4; x++) {
        const v = Math.round(214 + r() * 41);
        c.fillStyle = `rgb(${v},${v - 4},${v - 8})`;
        c.beginPath();
        c.roundRect(x * 64 + (y % 2) * 32 + 2.5, y * 32 + 2.5, 59, 27, 3);
        c.fill();
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function cobblePic() {
  const t = liveTex(512, 512, (c) => {
    c.fillStyle = '#6f6670';
    c.fillRect(0, 0, 512, 512);
    const r = rng(41);
    const N = 10;
    const q = 512 / N;
    // (rows across the street, each a half on from the last; the ones over an edge drawn at both)
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const v = Math.round(178 + r() * 72);
        const [w, h] = [q * (0.84 + r() * 0.08), q * (0.82 + r() * 0.1)];
        const [px, py] = [i * q + (j % 2) * q * 0.5, j * q + r() * 3];
        for (const dx of [0, -512]) {
          c.fillStyle = `rgb(${v},${v - 3},${v})`;
          c.beginPath();
          c.roundRect(px + dx + (q - w) / 2, py + (q - h) / 2, w, h, q * 0.3);
          c.fill();
          c.fillStyle = 'rgba(255,255,255,0.22)';
          c.beginPath();
          c.ellipse(px + dx + q * 0.42, py + q * 0.36, q * 0.2, q * 0.12, -0.4, 0, Math.PI * 2);
          c.fill();
        }
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const SIGN_H = 96;
const SIGN_PAINT: [string, string][] = [['#23402f', '#f0dca4'], ['#7a2f2a', '#f6e3b8'], ['#2d3550', '#f0dca4'], ['#5a1f3a', '#ffe2a0'], ['#1f1c24', '#f0dca4'], ['#6a4a22', '#f8ebc8']];
const signPic = () =>
  liveTex(1024, SIGN_H * ROW_SIGNS.length, (c) => {
    ROW_SIGNS.forEach((text, i) => {
      const [bg, fg] = SIGN_PAINT[i];
      c.fillStyle = bg;
      c.fillRect(0, i * SIGN_H, 1024, SIGN_H);
      c.strokeStyle = fg;
      c.lineWidth = 4;
      c.strokeRect(10, i * SIGN_H + 10, 1004, SIGN_H - 20);
      c.fillStyle = fg;
      c.font = `800 60px ${FONT_DISPLAY}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.letterSpacing = '10px';
      c.fillText(text, 517, i * SIGN_H + SIGN_H / 2 + 4);
    });
  });

/* ---------- Building it ---------- */

/** Pieces, by skin and by stretch of the street (so what's behind you isn't drawn) */
const STRETCH = 12;
class Pieces {
  parts = new Map<string, Geo[]>();
  readonly mats: Record<Skin, THREE.Material>;
  constructor() {
    this.mats = { plain: gaslit(null), brick: gaslit(brickPic()), cobble: gaslit(cobblePic()), signs: gaslit(signPic()), window: gaslit(null, true) };
  }
  /** A shape in the world already, near `s` */
  raw(g: Geo, color: string, s: number, skin: Skin = 'plain') {
    const n = g.index ? g.toNonIndexed() : g;
    // (one that lights up carries how far along it is)
    if (skin === 'window') {
      const uv = n.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setX(i, s);
    }
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    paintVertices(n, new THREE.Color(color));
    const key = `${skin}:${Math.max(0, Math.min(Math.floor(ROW_LEN / STRETCH) - 1, Math.floor(s / STRETCH)))}`;
    const list = this.parts.get(key) ?? [];
    list.push(n);
    this.parts.set(key, list);
  }
  /** A shape about its own middle: x along the Row, y up from the cobbles, z across it, set down at `s`, `u` */
  add(g: Geo, color: string, s: number, u = 0, y = 0, skin: Skin = 'plain') {
    const [x, z] = spot(s, u);
    this.raw(g.rotateY(-headingAt(s)).translate(x, ROW_Y + y, z), color, s, skin);
  }
  /** A box from `s0` to `s1`, `u0` to `u1`, `y0` to `y1` */
  box(s0: number, s1: number, u0: number, u1: number, y0: number, y1: number, color: string, skin: Skin = 'plain') {
    const g = new THREE.BoxGeometry(s1 - s0, y1 - y0, Math.abs(u1 - u0));
    if (skin === 'brick') brickUv(g);
    this.add(g, color, (s0 + s1) / 2, (u0 + u1) / 2, (y0 + y1) / 2, skin);
  }
  build(into: THREE.Object3D) {
    for (const [key, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), this.mats[key.split(':')[0] as Skin]);
      mesh.matrixAutoUpdate = false;
      into.add(mesh);
      for (const g of list) g.dispose();
    }
    this.parts.clear();
  }
}
/** Bricks at their own size on a box, whichever way each face looks (8 courses to a picture, 4 bricks) */
const BRICK = 0.9;
function brickUv(g: Geo) {
  const [p, n, uv] = [g.attributes.position, g.attributes.normal, g.attributes.uv as THREE.BufferAttribute];
  for (let i = 0; i < p.count; i++) {
    const [ax, ay] = [Math.abs(n.getX(i)), Math.abs(n.getY(i))];
    if (ay > 0.5) uv.setXY(i, p.getX(i) / BRICK, p.getZ(i) / BRICK);
    else uv.setXY(i, (ax > 0.5 ? p.getZ(i) : p.getX(i)) / BRICK, p.getY(i) / BRICK);
  }
}
/** A strip along the Row: `line` its cut across (u, y), drawn between each two of them, its picture `scale` tiles across */
function strip(P: Pieces, line: [number, number][], s0: number, s1: number, color: string, skin: Skin, scale = 1) {
  const step = 1.5;
  for (let a = s0; a < s1 - 1e-6; a += step) {
    const b = Math.min(s1, a + step);
    const [pos, nor, uv]: number[][] = [[], [], []];
    let run = 0;
    for (let i = 1; i < line.length; i++) {
      const [[u0, y0], [u1, y1]] = [line[i - 1], line[i]];
      const len = Math.hypot(u1 - u0, y1 - y0);
      const quad = [at3(a, u0, y0), at3(a, u1, y1), at3(b, u1, y1), at3(a, u0, y0), at3(b, u1, y1), at3(b, u0, y0)];
      const uvs = [[a, run], [a, run + len], [b, run + len], [a, run], [b, run + len], [b, run]];
      const h = headingAt((a + b) / 2);
      // (its normal: to the left of the way `line` goes, seen looking down the Row)
      const [nu, ny] = [-(y1 - y0) / len, (u1 - u0) / len];
      const nn = [-Math.sin(h) * nu, ny, Math.cos(h) * nu];
      // (wound to face that way)
      const e1 = new THREE.Vector3(...quad[1]).sub(new THREE.Vector3(...quad[0]));
      const e2 = new THREE.Vector3(...quad[2]).sub(new THREE.Vector3(...quad[0]));
      const flip = e1.cross(e2).dot(new THREE.Vector3(...(nn as [number, number, number]))) < 0;
      const order = flip ? [0, 2, 1, 3, 5, 4] : [0, 1, 2, 3, 4, 5];
      for (const k of order) {
        pos.push(...quad[k]);
        nor.push(...nn);
        uv.push(uvs[k][0] / scale, uvs[k][1] / scale);
      }
      run += len;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    P.raw(g, color, a, skin);
  }
}

const BRICKS = '#b0674c';
const BRICKS_DARK = '#8a4c3c';
const STONE = '#b7a99a';
const IRON = '#2c2a33';
const GLASS = '#5b7484';
const WOODS = ['#6f4a2f', '#7d5a3a', '#59402e'];
/** The fronts' paints, soft and old; their doors' */
const PAINTS = ['#c9b48e', '#8fa38f', '#b58a72', '#8996a6', '#cbbfa8', '#a57f86', '#9c9a78'];
const DOORS = ['#3d5c4b', '#7a3030', '#2f4664', '#6a4a24', '#4c3a5c'];
const LEAVES = ['#5f8a4a', '#4e7a52'];
const PETALS = ['#e0605a', '#f0c050', '#e8e0f0', '#d880b0'];

function tunnel(P: Pieces) {
  // The cobbles, humped a little, a gutter each side, then the flagstones
  strip(P, [[COBBLES, 0.0], [0.7, 0.012], [0, 0.016], [-0.7, 0.012], [-COBBLES, 0.0]].reverse() as [number, number][], 0, ROW_LEN, '#a79aa0', 'cobble', 1.7);
  for (const k of [1, -1]) {
    const line: [number, number][] = [[COBBLES, 0], [COBBLES, 0.035], [WALL, 0.035]];
    strip(P, k > 0 ? line : line.map(([u, y]): [number, number] => [-u, y]).reverse(), 0, ROW_LEN, '#a8998c', 'plain');
    for (let s = 0.5; s < ROW_LEN; s += 0.9) P.box(s, s + 0.02, k * COBBLES, k * (WALL - 0.2), 0.03, 0.038, '#7c6f68');
  }
  // The walls behind the fronts, and the vault over them (the walls first, up, then round)
  for (const k of [1, -1]) {
    const wall: [number, number][] = [[k * WALL, 0], [k * WALL, SPRING]];
    strip(P, k > 0 ? wall : wall.reverse(), 0, ROW_LEN, BRICKS, 'brick', BRICK);
    // (a stone course where it springs from)
    strip(P, k > 0 ? [[k * WALL, SPRING - 0.1], [k * (WALL - 0.07), SPRING - 0.1], [k * (WALL - 0.07), SPRING], [k * WALL, SPRING]] : [[k * WALL, SPRING], [k * (WALL - 0.07), SPRING], [k * (WALL - 0.07), SPRING - 0.1], [k * WALL, SPRING - 0.1]], 0, ROW_LEN, STONE, 'plain');
  }
  const N = 14;
  const arc = (grow: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * Math.PI) * (WALL + grow), SPRING + Math.sin((i / n) * Math.PI) * (CROWN - SPRING + grow)]);
  strip(P, arc(0, N), 0, ROW_LEN, BRICKS_DARK, 'brick', BRICK);
  // Ribs across it, between the lamps
  for (let s = 6.75; s < ROW_LEN; s += 7.5) strip(P, arc(-0.09, N), s - 0.2, s + 0.2, STONE, 'plain');
  for (let s = 6.75; s < ROW_LEN; s += 7.5) {
    // (its two faces, seen as you walk up to it)
    const a = arc(-0.09, N);
    const b = arc(0.02, N);
    for (const [end, dir] of [[s - 0.2, -1], [s + 0.2, 1]] as const) {
      const h = headingAt(end);
      const nn = [Math.cos(h) * dir, 0, Math.sin(h) * dir];
      const [pos, nor, uv]: number[][] = [[], [], []];
      for (let i = 0; i < N; i++) {
        const q = [at3(end, ...a[i]), at3(end, ...b[i]), at3(end, ...b[i + 1]), at3(end, ...a[i]), at3(end, ...b[i + 1]), at3(end, ...a[i + 1])];
        for (const k of dir < 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4]) {
          pos.push(...q[k]);
          nor.push(...nn);
          uv.push(0, 0);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      P.raw(g, STONE, end);
    }
  }
}

/** The end walls: the stairs' arch with the steps up out of it, and at the far end the arch bricked up */
function ends(P: Pieces) {
  const across = (s: number, thick: number, y0: number, y1: number, u0: number, u1: number, color: string, skin: Skin = 'brick') => P.box(s, s + thick, u0, u1, y0, y1, color, skin);
  const { half, run, rise, n } = STAIRS;
  // By the stairs: brick either side of the way up and over it, a stone round the opening
  for (const k of [1, -1]) {
    across(-0.3, 0.3, 0, CROWN, k * half, k * WALL, BRICKS);
    across(-0.06, 0.12, 0, 2.1, k * half, k * (half + 0.16), STONE, 'plain');
  }
  across(-0.3, 0.3, 2.1, CROWN, -half, half, BRICKS);
  across(-0.06, 0.12, 2.1, 2.28, -half - 0.16, half + 0.16, STONE, 'plain');
  for (let i = 0; i < n; i++) {
    P.box(-(i + 1) * run - 0.02, -i * run, -half, half, 0, (i + 1) * rise, i % 2 ? '#a49588' : '#ab9d90');
    P.box(-i * run - 0.05, -i * run + 0.015, -half, half, (i + 1) * rise - 0.035, (i + 1) * rise + 0.004, '#c2b5a4');
  }
  const deep = n * run;
  const top = n * rise;
  for (const k of [1, -1]) P.box(-deep, -0.3, k * half, k * (half + 0.2), 0, top + 2.2, BRICKS, 'brick');
  // (the back of the caravan's boards, shut again at the top)
  P.box(-deep - 0.1, -deep, -half, half, top, top + 2.2, '#3d2b20');
  // (a rail up one side)
  P.add(new THREE.CylinderGeometry(0.022, 0.022, Math.hypot(deep, top), 6).rotateZ(Math.atan2(deep, top)), IRON, -deep / 2, half - 0.08, top / 2 + 0.62);
  // The far end: brick to the vault, the old arch in it in stone, and different, newer brick in the arch
  across(ROW_LEN, 0.3, 0, CROWN, -WALL, WALL, BRICKS);
  const R = 1.05;
  const spring = 1.35;
  for (const k of [1, -1]) P.box(ROW_LEN - 0.12, ROW_LEN + 0.05, k * R, k * (R + 0.26), 0, spring, STONE);
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) / 9) * Math.PI;
    P.add(new THREE.BoxGeometry(0.17, 0.3, 0.39).rotateX(Math.PI / 2 - a), i % 2 ? STONE : '#c6b8a8', ROW_LEN - 0.035, Math.cos(a) * (R + 0.13), spring + Math.sin(a) * (R + 0.13));
  }
  const fill = new THREE.CircleGeometry(R + 0.02, 24, 0, Math.PI);
  const uv = fill.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, fill.attributes.position.getX(i) / BRICK, fill.attributes.position.getY(i) / BRICK);
  P.add(fill.rotateY(-Math.PI / 2), '#a89a92', ROW_LEN - 0.02, 0, spring, 'brick');
  P.box(ROW_LEN - 0.02, ROW_LEN + 0.03, -R, R, 0.045, spring + 0.001, '#a89a92', 'brick');
}

/** One front on its side of the street: `f` works in from the wall towards the middle */
function front(P: Pieces, f: RowFront) {
  const r = rng(f.seed + 3);
  const face = WALL - 0.16;
  const k = f.side;
  const box = (s0: number, s1: number, out0: number, out1: number, y0: number, y1: number, c: string, skin?: Skin) => P.box(s0, s1, k * (face - out0), k * (face - out1), y0, y1, c, skin);
  const paint = PAINTS[f.paint];
  const trim = '#e6dcc6';
  const mid = (f.s0 + f.s1) / 2;
  const w = f.s1 - f.s0;
  // The front itself, its plinth and its cornice
  box(f.s0, f.s1, 0, -0.16, 0, f.h, paint);
  box(f.s0, f.s1, 0.03, 0, 0, 0.16, STONE);
  box(f.s0 - 0.03, f.s1 + 0.03, 0.08, 0, f.h - 0.07, f.h, trim);
  box(f.s0, f.s1, 0.04, 0, f.h - 0.14, f.h - 0.07, trim);
  const door = (s: number, color: string) => {
    box(s - 0.36, s + 0.36, 0.03, 0, 0, 1.22, trim);
    box(s - 0.29, s + 0.29, 0.045, 0.025, 0.05, 1.14, color);
    for (const [y0, y1] of [[0.12, 0.46], [0.54, 0.82]]) for (const d of [-1, 1]) box(s + d * 0.14 - 0.095, s + d * 0.14 + 0.095, 0.055, 0.04, y0, y1, shade(color, 0.82));
    box(s - 0.22, s + 0.22, 0.055, 0.04, 0.9, 1.06, GLASS, 'window');
    box(s - 0.4, s + 0.4, 0.24, 0, 0.03, 0.08, STONE);
    P.add(new THREE.SphereGeometry(0.026, 8, 6), '#d8b45a', s + 0.22, k * (face - 0.07), 0.6);
  };
  const window = (s: number, y0: number, y1: number, ww: number, bars = true) => {
    box(s - ww / 2 - 0.05, s + ww / 2 + 0.05, 0.03, 0, y0 - 0.05, y1 + 0.05, trim);
    box(s - ww / 2, s + ww / 2, 0.036, 0.02, y0, y1, GLASS, 'window');
    if (bars) {
      box(s - 0.014, s + 0.014, 0.05, 0.03, y0, y1, trim);
      box(s - ww / 2, s + ww / 2, 0.05, 0.03, (y0 + y1) / 2 - 0.014, (y0 + y1) / 2 + 0.014, trim);
    }
    // (curtains, half drawn)
    for (const d of [-1, 1]) box(s + d * ww * 0.4 - ww * 0.09, s + d * ww * 0.4 + ww * 0.09, 0.04, 0.03, y0 + 0.01, y1 - 0.01, ['#d8c8a8', '#b8a0a0', '#c8c0b0'][f.seed % 3]);
    box(s - ww / 2 - 0.08, s + ww / 2 + 0.08, 0.09, 0, y0 - 0.09, y0 - 0.05, STONE);
  };
  if (f.kind === 'house') {
    const { door: ds, window: ws, flip } = doorAndWindow(f);
    door(ds, DOORS[(f.seed >> 1) % DOORS.length]);
    window(ws, 0.52, 1.14, Math.min(0.86, w * 0.27));
    window(ws, 1.5, f.h - 0.3, Math.min(0.7, w * 0.22));
    window(ds, 1.5, f.h - 0.3, 0.44);
    if (f.box) {
      const half = Math.min(0.43, w * 0.14);
      box(ws - half, ws + half, 0.25, 0.09, 0.3, 0.44, WOODS[f.seed % 3]);
      for (let i = 0; i < 6; i++) {
        const s = ws - half + 0.08 + (i / 5) * (half * 2 - 0.16);
        P.add(new THREE.SphereGeometry(0.065 + r() * 0.02, 7, 5), LEAVES[i % 2], s, k * (face - 0.17), 0.47 + r() * 0.03);
        P.add(new THREE.SphereGeometry(0.032, 6, 5), PETALS[(i + f.seed) % 4], s + 0.02, k * (face - 0.22), 0.53 + r() * 0.04);
      }
    }
    // (a mat, and the boots by the door the last lamp's over)
    box(ds - 0.24, ds + 0.24, 0.42, 0.25, 0.034, 0.05, '#7a5a3c');
    if (f.boots)
      for (const d of [-0.07, 0.07]) {
        P.add(new THREE.CylinderGeometry(0.045, 0.05, 0.16, 8), '#4a3022', ds - flip * 0.44 + d, k * (face - 0.12), 0.13);
        P.add(new THREE.SphereGeometry(0.05, 8, 5).scale(0.95, 0.75, 1.7), '#4a3022', ds - flip * 0.44 + d, k * (face - 0.18), 0.07);
      }
    return;
  }
  const sign = (y0: number, y1: number, half: number, out: number) => {
    box(mid - half, mid + half, out, 0, y0, y1, WOODS[2]);
    const g = new THREE.PlaneGeometry(half * 2 - 0.06, y1 - y0 - 0.05);
    const row = ROW_SIGNS.indexOf(f.sign!);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const n = ROW_SIGNS.length;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / n);
    // (faces the middle of the street: a plane faces +z, across to the left bank's fronts)
    P.add(k > 0 ? g.rotateY(Math.PI) : g, '#ffffff', mid, k * (face - out - 0.006), (y0 + y1) / 2, 'signs');
  };
  if (f.kind === 'shop') {
    const dir = f.seed % 2 ? 1 : -1;
    const ds = mid + dir * (w / 2 - 0.62);
    const ws = mid - dir * 0.42;
    const half = w / 2 - 0.72;
    const wood = [DOORS[0], DOORS[1], DOORS[2], WOODS[0]][f.paint % 4];
    box(f.s0 + 0.08, f.s1 - 0.08, 0.05, 0, 0.12, 1.36, wood);
    door(ds, shade(wood, 0.8));
    // The shop window: a stall board, small panes, what's kept in it behind
    box(ws - half, ws + half, 0.1, 0.03, 0.16, 0.42, shade(wood, 0.8));
    box(ws - half, ws + half, 0.075, 0.04, 0.44, 1.24, GLASS, 'window');
    for (let i = 0; i < 5; i++) {
      const s = ws - half + 0.22 + (i / 4) * (half * 2 - 0.44);
      const [g, c] = stock(f.sign!, i);
      P.add(g, c, s, k * (face - 0.1), 0.45);
    }
    for (let i = 0; i <= 6; i++) box(ws - half + (i / 6) * half * 2 - 0.015, ws - half + (i / 6) * half * 2 + 0.015, 0.125, 0.07, 0.42, 1.26, wood);
    box(ws - half, ws + half, 0.12, 0.07, 0.95, 0.98, wood);
    box(ws - half, ws + half, 0.16, 0.03, 0.4, 0.44, trim);
    sign(1.4, 1.72, w / 2 - 0.12, 0.14);
    window(mid - w * 0.2, 1.85, Math.max(2.02, f.h - 0.24), 0.6, false);
    window(mid + w * 0.2, 1.85, Math.max(2.02, f.h - 0.24), 0.6, false);
    return;
  }
  // The picture house: two doors between pilasters, a canopy with its bulbs (out), the board over it, a frame each side
  for (const d of [-0.62, 0.62]) door(mid + d * 0.62, '#7a2f38');
  for (const d of [-1, 1]) {
    box(mid + d * 1.05 - 0.09, mid + d * 1.05 + 0.09, 0.1, 0, 0, f.h - 0.14, trim);
    box(mid + d * (w / 2 - 0.14) - 0.09, mid + d * (w / 2 - 0.14) + 0.09, 0.1, 0, 0, f.h - 0.14, trim);
    box(mid + d * 1.85 - 0.42, mid + d * 1.85 + 0.42, 0.05, 0, 0.42, 1.3, '#c8a24e');
    box(mid + d * 1.85 - 0.36, mid + d * 1.85 + 0.36, 0.06, 0.04, 0.48, 1.24, d > 0 ? '#3e5a70' : '#8a4a3a');
    // (a moon on one, a ship's sail on the other)
    if (d > 0) P.add(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 20).rotateX(Math.PI / 2), '#f2dfae', mid + d * 1.85, k * (face - 0.066), 0.95);
    else P.add(new THREE.ConeGeometry(0.2, 0.5, 3).scale(1, 1, 0.04), '#f0e4c8', mid + d * 1.85, k * (face - 0.07), 0.9);
  }
  box(mid - 1.25, mid + 1.25, 0.5, 0, 1.4, 1.5, '#8a2f3a');
  for (let i = 0; i < 9; i++) P.add(new THREE.SphereGeometry(0.03, 7, 5), '#d8c8a0', mid - 1.12 + i * 0.28, k * (face - 0.5), 1.39, 'window');
  sign(1.62, 2.04, 1.7, 0.12);
  for (let i = -2; i <= 2; i++) box(mid + i * 0.5 - 0.1, mid + i * 0.5 + 0.1, 0.06, 0, 2.14, f.h - 0.16 - Math.abs(i) * 0.07, '#c8a24e');
}
const shade = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
/** What's in a shop's window, one of five: its foot at 0 */
function stock(sign: string, i: number): [Geo, string] {
  if (sign === 'TALLOW & TWINE') return i % 2 ? [new THREE.CylinderGeometry(0.075, 0.075, 0.13, 10).translate(0, 0.065, 0), '#c8a870'] : [new THREE.CylinderGeometry(0.03, 0.034, 0.34 - i * 0.03, 8).translate(0, 0.16, 0), '#f3e6c4'];
  if (sign === 'MORNING LOAF') return i % 2 ? [new THREE.CapsuleGeometry(0.055, 0.2, 3, 8).rotateZ(Math.PI / 2).translate(0, 0.055, 0), '#d09a54'] : [new THREE.SphereGeometry(0.11, 10, 6).scale(1, 0.75, 0.6).translate(0, 0.08, 0), '#b87a3c'];
  if (sign === 'GOOD SOLES') return [new THREE.CylinderGeometry(0.045, 0.06, 0.2 + (i % 2) * 0.08, 8).translate(0, 0.12, 0), ['#5a3622', '#2c2630', '#7a4a2a'][i % 3]];
  if (sign === 'LAMP OFFICE') return [new THREE.CylinderGeometry(0.06, 0.08, 0.2, 6).translate(0, 0.1, 0), i % 2 ? '#d8b45a' : '#8d99a6'];
  return [new THREE.BoxGeometry(0.14, 0.1 + ((i * 7) % 4) * 0.05, 0.05).translate(0, 0.08 + ((i * 7) % 4) * 0.025, 0), ['#7a5a8a', '#4a7a7a', '#b8683a', '#c8b060', '#6a7a4a'][i]];
}

/** A lamp's post and lantern (its light's apart: `mantles`) */
function lamp(P: Pieces, s: number, u: number) {
  const put = (g: Geo, y: number, c = IRON) => P.add(g, c, s, u, y);
  put(new THREE.CylinderGeometry(0.085, 0.11, 0.1, 10), 0.08);
  put(new THREE.CylinderGeometry(0.055, 0.075, 0.16, 10), 0.2);
  put(new THREE.CylinderGeometry(0.03, 0.042, LAMP_H - 0.42, 8), 0.28 + (LAMP_H - 0.42) / 2);
  put(new THREE.TorusGeometry(0.045, 0.015, 6, 12).rotateX(Math.PI / 2), 0.62);
  put(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 6).rotateZ(Math.PI / 2), LAMP_H - 0.24);
  put(new THREE.CylinderGeometry(0.075, 0.03, 0.06, 6), LAMP_H - 0.14);
  // (the lantern: four bars, a roof, a knob)
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    P.add(new THREE.CylinderGeometry(0.009, 0.009, 0.26, 4).rotateZ(-Math.cos(a) * 0.16).rotateX(Math.sin(a) * 0.16).translate(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1), IRON, s, u, LAMP_H + 0.02);
  }
  put(new THREE.CylinderGeometry(0.03, 0.165, 0.1, 4).rotateY(Math.PI / 4), LAMP_H + 0.2);
  put(new THREE.SphereGeometry(0.028, 8, 6), LAMP_H + 0.27);
  // (a hook, for whoever's looking after them to hang a lantern on)
  const k = -Math.sign(u);
  P.add(new THREE.CylinderGeometry(0.009, 0.009, HOOK.out + 0.03, 5).rotateX(Math.PI / 2), IRON, s, u + (k * (HOOK.out + 0.03)) / 2, HOOK.y + 0.012);
  P.add(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 5), IRON, s, u + k * (HOOK.out + 0.03), HOOK.y + 0.03);
}

function thing(P: Pieces, t: RowThing) {
  const k = Math.sign(t.u);
  const put = (g: Geo, c: string, s = 0, u = 0, y = 0) => P.add(g, c, t.s + s, t.u + u, y);
  const crate = (s: number, u: number, y: number, q: number) => {
    put(new THREE.BoxGeometry(q, q * 0.8, q), WOODS[1], s, u, y + q * 0.4);
    for (const e of [0.12, 0.68]) put(new THREE.BoxGeometry(q + 0.02, 0.045, q + 0.02), WOODS[0], s, u, y + q * e);
  };
  if (t.kind === 'barrel') {
    put(new THREE.CylinderGeometry(0.17, 0.15, 0.24, 12), WOODS[0], 0, 0, 0.38);
    put(new THREE.CylinderGeometry(0.15, 0.17, 0.24, 12).rotateX(Math.PI), WOODS[0], 0, 0, 0.15);
    for (const y of [0.09, 0.27, 0.44]) put(new THREE.CylinderGeometry(y === 0.27 ? 0.178 : 0.166, y === 0.27 ? 0.178 : 0.166, 0.03, 12), IRON, 0, 0, y);
    // (rainwater from the pipe overhead, for the window boxes)
    put(new THREE.CylinderGeometry(0.14, 0.14, 0.01, 12), GLASS, 0, 0, 0.5);
  } else if (t.kind === 'crates') {
    crate(-0.16, 0, 0.035, 0.36);
    crate(0.21, 0.02 * k, 0.035, 0.28);
    crate(-0.12, 0, 0.33, 0.28);
  } else if (t.kind === 'bench') {
    for (const u of [-0.08, 0.02, 0.12]) put(new THREE.BoxGeometry(1.05, 0.03, 0.075), WOODS[1], 0, u * k, 0.32);
    for (const y of [0.45, 0.56]) put(new THREE.BoxGeometry(1.05, 0.07, 0.025), WOODS[1], 0, 0.17 * k, y);
    for (const s of [-0.42, 0.42]) {
      put(new THREE.BoxGeometry(0.035, 0.3, 0.28), IRON, s, 0.02 * k, 0.17);
      put(new THREE.BoxGeometry(0.035, 0.32, 0.03), IRON, s, 0.18 * k, 0.46);
    }
  } else if (t.kind === 'cart') {
    put(new THREE.BoxGeometry(0.95, 0.05, 0.52), WOODS[0], 0, 0, 0.36);
    for (const u of [-0.25, 0.25]) put(new THREE.BoxGeometry(0.95, 0.16, 0.03), WOODS[1], 0, u, 0.46);
    for (const s of [-0.46, 0.46]) put(new THREE.BoxGeometry(0.03, 0.16, 0.5), WOODS[1], s, 0, 0.46);
    for (const u of [-0.31, 0.31]) {
      put(new THREE.TorusGeometry(0.21, 0.022, 6, 20), IRON, 0.05, u, 0.25);
      for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.4, 0.022, 0.022).rotateZ((i * Math.PI) / 4), WOODS[2], 0.05, u, 0.25);
    }
    for (const u of [-0.2, 0.2]) put(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 6).rotateZ(Math.PI / 2 - 0.42), WOODS[2], -0.72, u, 0.24);
    // (cut flowers, for whoever wants them)
    const r = rng(8);
    for (let i = 0; i < 16; i++) {
      const [s, u] = [-0.36 + (i % 8) * 0.1, i < 8 ? -0.1 : 0.1];
      put(new THREE.SphereGeometry(0.06, 6, 5), LEAVES[i % 2], s, u, 0.52);
      put(new THREE.SphereGeometry(0.038, 7, 5), PETALS[i % 4], s + r() * 0.03, u, 0.59 + r() * 0.05);
    }
  } else {
    put(new THREE.CylinderGeometry(0.065, 0.075, 0.14, 10), '#6f8a8f', 0, 0, 0.105);
    put(new THREE.CylinderGeometry(0.012, 0.018, 0.2, 6).rotateZ(-0.9), '#6f8a8f', 0.13, 0, 0.13);
    put(new THREE.TorusGeometry(0.055, 0.009, 5, 12, Math.PI), '#6f8a8f', -0.01, 0, 0.17);
  }
}

/** What's come through the vault since: the city's pipes along it, a few roots, and flags somebody's strung up */
function overhead(P: Pieces) {
  const roofY = (u: number) => SPRING + Math.sqrt(Math.max(0, 1 - (u / WALL) ** 2)) * (CROWN - SPRING);
  const run = (u: number, r: number, c: string, s0: number, s1: number) => {
    const y = roofY(u) - r - 0.07;
    for (let s = s0; s < s1; s += 3) {
      const e = Math.min(s1, s + 3.02);
      P.add(new THREE.CylinderGeometry(r, r, e - s, 9, 1, true).rotateZ(Math.PI / 2), c, (s + e) / 2, u, y);
      P.add(new THREE.CylinderGeometry(r + 0.025, r + 0.025, 0.09, 10).rotateZ(Math.PI / 2), shade(c, 0.75), s + 0.05, u, y);
      P.add(new THREE.BoxGeometry(0.04, 0.16, 0.05), IRON, s + 1.2, u, y + r + 0.05);
    }
  };
  run(1.55, 0.1, '#7a5548', 0, ROW_LEN);
  run(1.85, 0.05, '#6d7f78', 0, 37);
  run(-1.7, 0.07, '#8a7a5c', 14, ROW_LEN);
  // (a pipe down to the barrel that catches its drip)
  const b = THINGS.find((t) => t.kind === 'barrel')!;
  P.add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 7), '#6d7f78', b.s, 1.85, roofY(1.85) - 0.38);
  const r = rng(77);
  for (const [s, u, n] of [[9.2, -0.5, 6], [21, 0.7, 5], [28.8, -0.9, 7], [38, 0.3, 5], [46.5, -0.3, 8], [57.4, 0.8, 6]] as const)
    for (let i = 0; i < n; i++) {
      const [ds, du] = [(r() - 0.5) * 1.1, (r() - 0.5) * 0.9];
      const y = roofY(u + du) + 0.04;
      const len = 0.35 + r() * 0.75;
      const pts = [0, 0.35, 0.7, 1].map((k) => new THREE.Vector3((r() - 0.5) * 0.22 * k * 2, -len * k, (r() - 0.5) * 0.2 * k * 2));
      P.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 7, 0.012 + r() * 0.02, 5), i % 2 ? '#6b5138' : '#7d6244', s + ds, u + du, y);
    }
  // Little flags across the street, from front to front
  for (const s of [14.2, 29.2, 44.2]) {
    const y = (u: number) => 2.52 - 0.3 * (1 - (u / 2.3) ** 2);
    let [pu, py] = [-2.3, y(-2.3)];
    for (let i = 1; i <= 14; i++) {
      const u = -2.3 + (i / 14) * 4.6;
      const [mu, my] = [(u + pu) / 2, (y(u) + py) / 2];
      const len = Math.hypot(u - pu, y(u) - py);
      P.add(new THREE.CylinderGeometry(0.007, 0.007, len, 4).rotateX(Math.atan2(u - pu, y(u) - py)), '#d8ccb0', s, mu, my);
      const flag = new THREE.BufferGeometry();
      flag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.1, 0, 0, 0.1, 0, -0.2, 0, 0, 0, 0.1, 0, 0, -0.1, 0, -0.2, 0], 3));
      flag.setAttribute('normal', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0], 3));
      flag.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2));
      P.add(flag, ['#c9574e', '#e2bb5c', '#6f93a8', '#e6dcc6', '#7f9c6a'][i % 5], s, mu, my - 0.005);
      [pu, py] = [u, y(u)];
    }
  }
}

/* ---------- Up and lit ---------- */

export interface Row {
  g: THREE.Group;
  /** Each lamp's light, 0-1 (`LIT`, as it is to walk) */
  light(levels: readonly number[]): void;
  /** The windows lit: those further along than this (rowstage.ts `homeAt()`) */
  home(from: number): void;
  /** Wick's lantern on its hook under the last lamp */
  hook(there: boolean): void;
  folk: Folk;
  /** As it is to walk: before the last lamp's lit, and after (left out: as it was last said to be) */
  rest(lit?: boolean): void;
  /** Who's down here (Degen, or a scene's actors): their light's worked out from there, and they've a shadow each */
  at(who: readonly { x: number; z: number; on?: boolean }[]): void;
}

/** The people's light down here (the city's own lights, borrowed while the Row's drawn) */
const SKY = new THREE.Color('#ffd9a8');
const GROUND = new THREE.Color('#6a4438');
const KEY = new THREE.Color('#ffc37a');
const BLACK = new THREE.Color('#0a0709');

let made: Row | null = null;
/** The Row, made once: dug for walking, built, and put in the scene */
export function tallowRow(scene: THREE.Scene): Row {
  if (made) return made;
  UNDER.dig(ROW_PASSAGES, ROW_SOLIDS);
  const g = new THREE.Group();
  g.name = 'tallow-row';
  const P = new Pieces();
  tunnel(P);
  ends(P);
  for (const f of FRONTS) front(P, f);
  for (const l of LAMPS) lamp(P, l.s, l.side * LAMP_U);
  for (const t of THINGS) thing(P, t);
  overhead(P);
  P.build(g);

  // The lamps' own light: the mantle in each lantern, a soft halo round it
  const mantles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.05, 0.19, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), LAMPS.length);
  const [m4, tint] = [new THREE.Matrix4(), new THREE.Color()];
  const halos = LAMPS.map((l, i) => {
    mantles.setMatrixAt(i, m4.makeTranslation(...at3(l.s, l.side * LAMP_U, LAMP_H + 0.03)));
    const glow = glowMat('#ffb65c', 0) as THREE.MeshBasicMaterial;
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow.map, color: '#ffb65c', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glow.dispose();
    h.position.set(...at3(l.s, l.side * LAMP_U, LAMP_H + 0.03));
    h.scale.setScalar(1.5);
    g.add(h);
    return h;
  });
  g.add(mantles);
  // The line of light under the arch, and on the cobbles in front of it: not gaslight, whatever it is
  const under = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.028, 2.06), new THREE.MeshBasicMaterial({ color: '#bff3ff', fog: false }));
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6).rotateX(-Math.PI / 2), glowMat('#8fe6ff', 0.34));
  (spill.material as THREE.MeshBasicMaterial).fog = false;
  for (const [m, s, y] of [[under, ROW_LEN - 0.03, 0.03], [spill, ROW_LEN - 0.35, 0.05]] as const) {
    m.position.set(...at3(s, 0, y));
    m.rotation.y = -headingAt(s);
    g.add(fx(m));
  }
  // A soft shadow under whoever's here (the sun's don't come down)
  const blobs = Array.from({ length: 3 }, () => {
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.21, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#120c14', transparent: true, opacity: 0.38, depthWrite: false, fog: false }));
    b.visible = false;
    g.add(fx(b));
    return b;
  });
  for (const h of halos) fx(h);
  // Wick's lantern, on the hook under the lamp that's out
  const last = LAMPS[LAST];
  const lantern = makeLantern();
  lantern.g.position.set(...at3(last.s, last.side * (LAMP_U - HOOK.out), HOOK.y - LANTERN_RING));
  g.add(lantern.g);
  const folk = makeFolk(g);
  scene.add(g);

  const people = new THREE.Vector3();
  let homed = false;
  const row: Row = {
    g,
    folk,
    home(from) {
      homeU.value = from;
      moreU.value = 0.06 * Math.min(1, Math.max(0, (NONE_HOME - from) / (NONE_HOME - ALL_HOME)));
    },
    hook: (there) => void (lantern.g.visible = there),
    rest(lit = homed) {
      homed = lit;
      row.light(lit ? ALL_LIT : LIT);
      row.home(lit ? ALL_HOME : NONE_HOME);
      row.hook(!lit);
      folk.show(true, lit);
    },
    light(levels) {
      levels.forEach((k, i) => {
        lampU.value[i].w = k;
        mantles.setColorAt(i, tint.set('#ffe9bd').multiplyScalar(0.16 + 1.02 * k));
        (halos[i].material as THREE.SpriteMaterial).opacity = 0.3 * k;
      });
      mantles.instanceColor!.needsUpdate = true;
    },
    at(who) {
      blobs.forEach((b, i) => {
        const p = who[i];
        b.visible = !!p && p.on !== false;
        if (p) b.position.set(p.x, ROW_Y + (Math.abs(alongRow(p.x, p.z).u) > COBBLES ? 0.045 : 0.026), p.z);
      });
      if (who[0]) people.set(who[0].x, ROW_Y + 0.6, who[0].z);
    },
  };
  row.rest(false);

  /** How brightly the lamps light someone at `people`, and which way it mostly comes from */
  const from = new THREE.Vector3();
  const lampAt = new THREE.Vector3();
  function lightOn() {
    from.set(0, 0.55, 0);
    let sum = 0;
    for (const l of lampU.value) {
      lampAt.set(l.x, l.y, l.z).sub(people);
      const r2 = lampAt.lengthSq();
      const k = l.w / (1 + r2 * 0.13);
      sum += k;
      from.addScaledVector(lampAt.normalize(), k);
    }
    return Math.min(1, sum);
  }
  const hidden: THREE.Object3D[] = [];
  // (the sky and its rain go along with the camera, wherever that is)
  const keep = (o: THREE.Object3D) => o === g || (o.name !== 'sky' && !(o as THREE.Points).isPoints && !(o as THREE.Line).isLine && ((o as THREE.Light).isLight || (o as THREE.Camera).isCamera || (o.position.y < ROW_Y + CROWN && inRow(o.position.x, o.position.y, o.position.z, 1))));
  DEEP.draw = (c, render) => {
    g.visible = DEEP.seen = inRow(c.x, c.y, c.z, 0.5);
    if (!g.visible) return render();
    for (const o of scene.children) {
      if (!o.visible || keep(o)) continue;
      o.visible = false;
      hidden.push(o);
    }
    // The city's sky and sun stand in as the gaslight on the people, and are handed back as they were
    const bg = scene.background as THREE.Color;
    const fog = scene.fog as THREE.FogExp2;
    const back = { bg: bg.clone(), fog: fog.color.clone(), density: fog.density };
    bg.copy(BLACK);
    fog.color.copy(BLACK);
    fog.density = 0.002;
    const lit = lightOn();
    const lights = scene.children.filter((o): o is THREE.HemisphereLight | THREE.DirectionalLight => !!(o as THREE.Light).isLight).map((l) => ({ l, k: l.intensity, c: l.color.clone(), g: (l as THREE.HemisphereLight).groundColor?.clone(), p: l.position.clone() }));
    let key = false;
    for (const { l } of lights) {
      if ((l as THREE.HemisphereLight).isHemisphereLight) {
        l.color.copy(SKY);
        (l as THREE.HemisphereLight).groundColor.copy(GROUND);
        l.intensity = 0.35 + 1.0 * lit;
      } else if (!key && (l as THREE.DirectionalLight).isDirectionalLight && l.color.getHex() !== 0) {
        key = true;
        l.color.copy(KEY);
        l.intensity = 0.25 + 1.9 * lit;
        l.position.copy((l as THREE.DirectionalLight).target.position).addScaledVector(from.normalize(), 20);
        l.updateMatrixWorld();
      }
    }
    try {
      render();
    } finally {
      for (const o of hidden) o.visible = true;
      hidden.length = 0;
      bg.copy(back.bg);
      fog.color.copy(back.fog);
      fog.density = back.density;
      for (const q of lights) {
        q.l.intensity = q.k;
        q.l.color.copy(q.c);
        if (q.g) (q.l as THREE.HemisphereLight).groundColor.copy(q.g);
        q.l.position.copy(q.p);
        q.l.updateMatrixWorld();
      }
    }
  };
  return (made = row);
}

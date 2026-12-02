/*
 * Neon Runner's drawing (the arcade's second cabinet, docs/emporium-plan.md Phase 5): the whole field at one pixel a
 * pixel, whole-pixel `fillRect`s only, from the rules' state (arcade-runner.ts) and the clock; arcade-ui.ts scales it up
 * crisp and draws the score over it. No words, numbers or marks in it.
 *
 * Back to front: the night sky (its bands, the stars, the moon), two skylines in parallax with their lit windows, the
 * roofs (dark fronts, lit windows, a neon edge along each top), the boxes on them, the coins spinning, the sparkle of
 * one picked up, and the runner (a hooded figure in a cap, its run cycle from the distance run, a frame for the jump
 * and the fall). Every shape has a pixel of ink round it.
 */
import { H, HALF, W, camera, type Block, type Roof, type State } from './arcade-runner';

const INK = '#05040a';
const SKY = '#0b0918';
const NEON = ['#00eaff', '#ff3ea5', '#ffd36a'];
const FRONT = ['#261d48', '#2c2252', '#221a40'];
const PARAPET = ['#3b3068', '#433672', '#362c60'];

/** A steady pseudo-random number in [0, 1) for a pair of whole numbers (the windows, the stars, the skylines) */
function hash(a: number, b: number): number {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}
/** A box with a pixel of ink round it */
function boxed(c: CanvasRenderingContext2D, fill: string, x: number, y: number, w: number, h: number): void {
  rect(c, INK, x - 1, y - 1, w + 2, h + 2);
  rect(c, fill, x, y, w, h);
}

/* ---------- The sky ---------- */

function sky(c: CanvasRenderingContext2D, cam: number, t: number): void {
  rect(c, SKY, 0, 0, W, H);
  rect(c, '#0e0b21', 0, 46, W, 30);
  rect(c, '#120d2a', 0, 76, W, 26);
  rect(c, '#170f33', 0, 102, W, H - 102);
  // Stars, barely moving, a few twinkling
  const off = Math.floor(cam * 0.03);
  for (let i = 0; i < 46; i++) {
    const x = (((Math.floor(hash(i, 1) * 480) - off) % W) + W) % W;
    const y = Math.floor(hash(i, 2) * 70);
    const tw = hash(i, 3);
    if (tw < 0.25 && Math.floor(t * 2 + tw * 8) % 4 === 0) continue;
    rect(c, tw > 0.85 ? '#ffd36a' : tw > 0.7 ? '#8fefff' : '#cfc8ef', x, y, 1, 1);
  }
  // The moon
  const mx = 198;
  const my = 20;
  const rows = [3, 5, 6, 7, 7, 7, 7, 7, 6, 5, 3];
  rows.forEach((half, i) => rect(c, INK, mx - half - 1, my - 5 + i, half * 2 + 2, 1));
  rect(c, INK, mx - 3, my - 7, 6, 2);
  rect(c, INK, mx - 3, my + 6, 6, 2);
  rows.forEach((half, i) => rect(c, '#f3e9c8', mx - half, my - 5 + i, half * 2, 1));
  rect(c, '#d8cba6', mx + 1, my - 3, 2, 2);
  rect(c, '#d8cba6', mx - 4, my + 1, 3, 2);
  rect(c, '#d8cba6', mx + 3, my + 2, 1, 1);
}

/** A skyline in parallax: buildings in cells of `cell`, their tops between `lo` and `hi`, windows lit by chance */
function skyline(c: CanvasRenderingContext2D, cam: number, t: number, layer: number, k: number, cell: number, lo: number, hi: number, body: string, edge: string, near: boolean): void {
  const off = Math.floor(cam * k);
  const first = Math.floor(off / cell) - 1;
  for (let i = first; i < first + Math.ceil(W / cell) + 3; i++) {
    const w = Math.round(cell * (0.72 + hash(i, layer) * 0.45));
    const x = i * cell - off;
    const top = Math.round(lo + hash(i, layer + 1) * (hi - lo));
    rect(c, edge, x - 1, top - 1, w + 2, H - top + 1);
    rect(c, body, x, top, w, H - top);
    // A spire on some, a light at its tip blinking
    if (hash(i, layer + 2) < 0.2) {
      const sx = x + (w >> 1);
      rect(c, edge, sx - 1, top - 9, 3, 9);
      rect(c, body, sx, top - 8, 1, 8);
      if (near && Math.floor(t * 1.5 + hash(i, layer + 3) * 3) % 2 === 0) rect(c, '#ff3ea5', sx, top - 10, 1, 1);
    }
    // Windows
    const step = near ? 4 : 3;
    for (let y = top + 3; y < H - 2; y += near ? 5 : 4) {
      for (let wx = x + 2; wx < x + w - 2; wx += step) {
        if (wx < -2 || wx > W) continue;
        const p = hash(i * 64 + (wx - x), y + layer * 131);
        if (near) {
          if (p < 0.2) rect(c, '#8a6630', wx, y, 2, 2);
          else if (p < 0.24) rect(c, '#226f7e', wx, y, 2, 2);
          else if (p < 0.26) rect(c, '#7e2a5c', wx, y, 2, 2);
        } else if (p < 0.12) rect(c, '#3c3170', wx, y, 1, 1);
      }
    }
  }
}

/* ---------- The roofs and what's on them ---------- */

function roof(c: CanvasRenderingContext2D, r: Roof, cam: number): void {
  const x = Math.round(r.x0) - cam;
  const w = Math.round(r.x1 - r.x0);
  if (x > W || x + w < 0) return;
  const top = r.top;
  rect(c, INK, x - 1, top - 1, w + 2, H - top + 1);
  rect(c, FRONT[r.tone], x, top, w, H - top);
  // The parapet and the neon along its top
  rect(c, PARAPET[r.tone], x, top + 1, w, 2);
  rect(c, INK, x, top + 3, w, 1);
  rect(c, NEON[r.neon], x, top, w, 1);
  // A neon stripe down each side, a little in
  rect(c, NEON[r.neon], x + 1, top + 4, 1, 3);
  rect(c, NEON[r.neon], x + w - 2, top + 4, 1, 3);
  // Windows, in the world's grid so they scroll with the roof
  const from = x + 4 + Math.max(0, Math.floor((-10 - x) / 9)) * 9;
  for (let wy = top + 8; wy < H - 3; wy += 9) {
    for (let wx = from; wx + 4 < x + w - 3; wx += 9) {
      if (wx < -4 || wx > W) continue;
      const p = hash(Math.round(r.x0) * 7 + (wx - x), wy);
      const lit = p < 0.3 ? '#ffd36a' : p < 0.36 ? '#00eaff' : p < 0.4 ? '#ff3ea5' : '';
      rect(c, INK, wx - 1, wy - 1, 6, 6);
      rect(c, lit || '#0f0c1e', wx, wy, 4, 4);
      if (lit) rect(c, lit === '#ffd36a' ? '#b8893a' : lit === '#00eaff' ? '#2a8fa0' : '#a33275', wx, wy + 3, 4, 1);
    }
  }
}

function block(c: CanvasRenderingContext2D, b: Block, cam: number, t: number): void {
  const x = Math.round(b.x) - cam;
  if (x > W + 2 || x + b.w < -2) return;
  const y = b.top - b.h;
  if (b.kind === 0) {
    // An air unit: a box, its fan turning
    boxed(c, '#4a4668', x, y, b.w, b.h);
    rect(c, '#625d85', x, y, b.w, 1);
    const fx = x + b.w - 7;
    const fy = y + 2;
    rect(c, '#24223a', fx, fy, 5, Math.min(5, b.h - 3));
    const blade = Math.floor(t * 12) % 2;
    rect(c, '#8c86b0', fx + 2, fy + (blade ? 0 : 2), 1, blade ? 3 : 1);
    rect(c, '#8c86b0', fx + (blade ? 2 : 0), fy + 2, blade ? 1 : 5, 1);
    rect(c, '#24223a', x + 2, y + b.h - 2, Math.max(1, b.w - 10), 1);
  } else if (b.kind === 1) {
    // A vent: slats under a cap
    boxed(c, '#3d3a58', x, y + 1, b.w, b.h - 1);
    rect(c, INK, x - 2, y - 1, b.w + 4, 3);
    rect(c, '#5a5680', x - 1, y, b.w + 2, 1);
    for (let sy = y + 3; sy < b.top - 1; sy += 2) rect(c, '#24223a', x + 1, sy, b.w - 2, 1);
  } else {
    // An aerial: a base, a mast, its crossbars, a light at its tip
    const mx = x + (b.w >> 1) - 1;
    boxed(c, '#3d3a58', x, b.top - 3, b.w, 3);
    rect(c, INK, mx - 1, y - 1, 4, b.h - 2);
    rect(c, '#6b6690', mx, y, 2, b.h - 3);
    for (const k of [3, 7]) {
      if (k >= b.h - 4) continue;
      rect(c, INK, mx - 3, y + k - 1, 8, 3);
      rect(c, '#6b6690', mx - 2, y + k, 6, 1);
    }
    rect(c, Math.floor(t * 2) % 2 ? '#ff3ea5' : '#7a1d50', mx, y - 1, 2, 1);
  }
}

/** A coin's frames as it spins: its half-widths row by row, widest face on to edge on */
const COIN = [
  [1, 2, 3, 3, 2, 1],
  [1, 2, 2, 2, 2, 1],
  [1, 1, 1, 1, 1, 1],
  [1, 2, 2, 2, 2, 1],
];
function coin(c: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  const f = COIN[(Math.floor(t * 8 + x * 0.13) % 4 + 4) % 4];
  const top = y - 3;
  rect(c, '#5a3608', x - f[0], top - 1, f[0] * 2, 1);
  rect(c, '#5a3608', x - f[5], top + 6, f[5] * 2, 1);
  f.forEach((half, i) => {
    rect(c, '#5a3608', x - half - 1, top + i, half * 2 + 2, 1);
    rect(c, '#ffd36a', x - half, top + i, half * 2, 1);
  });
  if (f[2] > 1) {
    rect(c, '#fff4c8', x - f[2] + 1, top + 1, 1, 2);
    rect(c, '#c98f2a', x + f[2] - 2, top + 3, 1, 2);
  }
}

/* ---------- The runner ---------- */

const COLOURS: Record<string, string> = {
  k: INK,
  c: '#00eaff',
  h: '#ff3ea5',
  d: '#a8206a',
  s: '#e8b48a',
  e: INK,
  p: '#2c2557',
  y: '#ffd36a',
};
const HEAD = ['...kkkk...', '..kcccck..', '..kcccccck', '.khkkkkkk.', '.khhssek..', '.khhsssk..', '..khhhk...'];
const ARM_FORE = ['.khhhhhk..', '.khdhhhhk.', '.khdddhsk.', '..khhhhk..'];
const ARM_BACK = ['.khhhhhk..', 'khdhhhhk..', 'ksdhhhhk..', '..khhhhk..'];
const HIPS = ['..kppppk..'];
const STRIDE = ['.kppkppk..', 'kppk.kpk..', 'kyk...kyk.', 'kk....kkk.'];
const PASS = ['..kppk....', '..kpkpk...', '..kykyk...', '..kkkkk...'];
const TUCK = ['.kppppk...', '.kpkkppk..', '.kyk.kyk..', '..k...k...'];
const DROP = ['..kppppk..', '..kpk.kpk.', '..kyk.kyk.', '..kk..kk..'];
/** The run cycle's four frames, the jump's and the fall's: 10 by 16, facing right */
export const RUNNER_FRAMES = {
  run: [
    [...HEAD, ...ARM_FORE, ...HIPS, ...STRIDE],
    [...HEAD, ...ARM_BACK, ...HIPS, ...PASS],
    [...HEAD, ...ARM_BACK, ...HIPS, ...STRIDE],
    [...HEAD, ...ARM_FORE, ...HIPS, ...PASS],
  ],
  jump: [...HEAD, ...ARM_FORE, ...HIPS, ...TUCK],
  fall: [...HEAD, ...ARM_BACK, ...HIPS, ...DROP],
};

function sprite(c: CanvasRenderingContext2D, rows: string[], x: number, y: number): void {
  rows.forEach((row, j) => {
    let i = 0;
    while (i < row.length) {
      const ch = row[i];
      let n = 1;
      while (row[i + n] === ch) n++;
      if (ch !== '.') rect(c, COLOURS[ch], x + i, y + j, n, 1);
      i += n;
    }
  });
}

function runner(c: CanvasRenderingContext2D, s: State, cam: number): void {
  const frame = s.ground ? RUNNER_FRAMES.run[Math.floor(s.run / 7) % 4] : s.vy < 0 ? RUNNER_FRAMES.jump : RUNNER_FRAMES.fall;
  const x = Math.round(s.x) - cam - HALF - 1;
  const y = Math.round(s.y) - frame.length;
  // A pass frame sits a pixel up: the bob of a run
  const bob = s.ground && Math.floor(s.run / 7) % 2 === 1 ? -1 : 0;
  sprite(c, frame, x, y + bob);
}

/** The whole field, at one pixel a pixel in [0, W] x [0, H], at the clock's `t` (seconds) */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  const cam = Math.round(camera(s));
  sky(c, cam, t);
  skyline(c, cam, t, 10, 0.12, 18, 44, 86, '#120e27', '#0d0a1f', false);
  skyline(c, cam, t, 20, 0.32, 26, 58, 104, '#171131', '#0a0818', true);
  // The drop between the roofs: the street far below, in the dark
  rect(c, '#0c0a1a', 0, 112, W, 8);
  rect(c, '#07060f', 0, 120, W, H - 120);
  for (const r of s.roofs) roof(c, r, cam);
  for (const b of s.blocks) block(c, b, cam, t);
  for (const k of s.coinList) {
    const x = Math.round(k.x) - cam;
    if (x > -4 && x < W + 4) coin(c, x, Math.round(k.y), t);
  }
  // A coin picked up: four sparks flying out
  for (const p of s.pops) {
    const x = Math.round(p.x) - cam;
    const y = Math.round(p.y);
    const d = 2 + Math.round(p.t * 24);
    const col = p.t < 0.15 ? '#fff4c8' : '#ffd36a';
    rect(c, col, x - d, y, 1, 1);
    rect(c, col, x + d, y, 1, 1);
    rect(c, col, x, y - d, 1, 1);
    rect(c, col, x, y + d, 1, 1);
  }
  if (s.y - 16 < H) runner(c, s, cam);
}

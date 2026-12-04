/*
 * Rotor Run's drawing (its rules arcade-rotor.ts; run by arcade-ui.ts): the whole field at one canvas pixel a game
 * pixel, in [0, W] by [0, H], whole-pixel `fillRect`s only, for the frame to scale up crisp. The 8-bit look: a small
 * fixed palette, chunky sprites with a pixel of ink round them, a dither in the rock. No words and no numbers: the
 * frame shows the score and the hud.
 *
 * Back to front: the cave's dark, its far wall in parallax (drips and spires in silhouette, a few glints), the roof
 * and the floor (a lit rim on the gap's side, a dithered band, dark rock with specks fixed to the world), the pillars,
 * the gems (bobbing, glinting) and the sparkle of one picked up, then the craft (its rotor spinning, its skids, a puff
 * under it while it climbs), or a burst where it hit. `t` is seconds, for the spin, the glint and the blink only.
 */
import { CRAFT_X, GEM_R, H, HALF_H, W, camera, caveAt, type Pillar, type State } from './arcade-rotor';

const BG = '#0a0614';
const FAR = '#160e26';
const FAR_EDGE = '#22163a';
const INK = '#000000';
const ROCK = '#4b2d5e';
const ROCK_DARK = '#2a1838';
const RIM = '#9a7cff';
const GEM = '#7cf4a0';
const GLINT = '#e8fff0';
const BODY = '#ff9a3c';
const SHADE = '#b8561c';
const CANOPY = '#c8f7ff';
const ROTOR = '#ffd36a';

/** A steady pseudo-random number in [0, 1) for a pair of whole numbers */
function hash(a: number, b: number): number {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}

/** A spike of the far rock: `w` wide at its base, `len` long, narrowing in steps of two pixels, from the top or the bottom */
function spike(c: CanvasRenderingContext2D, x: number, w: number, len: number, down: boolean): void {
  for (let d = 0; d < len; d += 2) {
    const ww = Math.max(1, Math.round(w * (1 - d / len)));
    const sx = x + ((w - ww) >> 1);
    const y = down ? d : H - d - 2;
    rect(c, FAR_EDGE, sx - 1, y, ww + 2, 2);
    rect(c, FAR, sx, y, ww, 2);
  }
}

/** The far wall: drips from above and spires from below, drifting slower than the rock, a glint now and then */
function farWall(c: CanvasRenderingContext2D, cam: number, t: number): void {
  rect(c, BG, 0, 0, W, H);
  const off = Math.floor(cam * 0.35);
  const cell = 12;
  const first = Math.floor(off / cell) - 1;
  for (let i = first; i < first + Math.ceil(W / cell) + 2; i++) {
    const x = i * cell - off;
    const w = 6 + Math.floor(hash(i, 1) * 8);
    const top = 20 + Math.floor(hash(i, 2) * 34);
    spike(c, x, w, top, true);
    spike(c, x + 5, w, 20 + Math.floor(hash(i, 3) * 34), false);
    if (hash(i, 4) < 0.3 && Math.floor(t * 1.5 + hash(i, 5) * 4) % 3 === 0) rect(c, RIM, x + (w >> 1), top - 8, 1, 1);
  }
}

/** The roof and the floor, a screen column at a time */
function rock(c: CanvasRenderingContext2D, s: State, cam: number): void {
  const camI = Math.floor(cam);
  for (let x = 0; x < W; x++) {
    const wx = camI + x;
    const [roof, floor] = caveAt(s, wx + 0.5);
    const ry = Math.round(roof);
    const fy = Math.round(floor);
    // The roof: dark above, a dithered band, a lit rim on the gap's side, a pixel of ink at the gap
    rect(c, ROCK_DARK, x, 0, 1, Math.max(0, ry - 5));
    rect(c, ROCK, x, ry - 5, 1, 4);
    for (let y = ry - 5 + (wx & 1); y < ry - 2; y += 2) rect(c, ROCK_DARK, x, y, 1, 1);
    rect(c, RIM, x, ry - 2, 1, 1);
    rect(c, INK, x, ry - 1, 1, 1);
    // The floor, the same turned over
    rect(c, INK, x, fy, 1, 1);
    rect(c, RIM, x, fy + 1, 1, 1);
    rect(c, ROCK, x, fy + 2, 1, 4);
    for (let y = fy + 3 + (wx & 1); y < fy + 6; y += 2) rect(c, ROCK_DARK, x, y, 1, 1);
    rect(c, ROCK_DARK, x, fy + 6, 1, Math.max(0, H - fy - 6));
    // Specks fixed to the world in the deep rock
    if (hash(wx, 7) < 0.2) rect(c, ROCK, x, Math.floor(hash(wx, 8) * Math.max(1, ry - 8)), 1, 1);
    if (hash(wx, 9) < 0.2) rect(c, ROCK, x, fy + 8 + Math.floor(hash(wx, 10) * Math.max(1, H - fy - 8)), 1, 1);
  }
}

function pillar(c: CanvasRenderingContext2D, s: State, p: Pillar, cam: number): void {
  const x = Math.round(p.x) - Math.floor(cam);
  if (x > W || x + p.w < 0) return;
  const tip = Math.round(p.tip);
  const [roof, floor] = caveAt(s, p.x + p.w / 2);
  const from = p.down ? Math.round(roof) - 3 : tip;
  const to = p.down ? tip : Math.round(floor) + 3;
  rect(c, INK, x - 1, from, p.w + 2, to - from);
  rect(c, ROCK, x, from, p.w, to - from);
  for (let y = from; y < to; y++) for (let k = (y + Math.round(p.x)) & 1; k < p.w; k += 2) if ((y >> 1) % 3 === 0) rect(c, ROCK_DARK, x + k, y, 1, 1);
  // The rim down its sides and across its tip
  rect(c, RIM, x, from, 1, to - from);
  if (p.down) {
    rect(c, RIM, x, tip - 2, p.w, 1);
    rect(c, INK, x - 1, tip - 1, p.w + 2, 1);
  } else {
    rect(c, INK, x - 1, tip, p.w + 2, 1);
    rect(c, RIM, x, tip + 1, p.w, 1);
  }
}

function gems(c: CanvasRenderingContext2D, s: State, cam: number, t: number): void {
  for (const g of s.gems) {
    const x = Math.round(g.x) - Math.floor(cam);
    if (x < -4 || x > W + 4) continue;
    const y = Math.round(g.y) + (Math.floor(t * 3 + g.x * 0.1) % 2 ? 0 : -1);
    const rows = [0, 1, 2, 1, 0];
    rows.forEach((h, i) => rect(c, INK, x - h - 1, y - GEM_R + i, h * 2 + 3, 1));
    rect(c, INK, x, y - GEM_R - 1, 1, 1);
    rect(c, INK, x, y + GEM_R + 1, 1, 1);
    rows.forEach((h, i) => rect(c, GEM, x - h, y - GEM_R + i, h * 2 + 1, 1));
    if (Math.floor(t * 4 + g.x) % 4 === 0) rect(c, GLINT, x - 1, y - 1, 1, 1);
  }
  for (const p of s.pops) {
    const x = Math.round(p.x) - Math.floor(cam);
    const y = Math.round(p.y);
    const r = 2 + Math.round(p.t * 18);
    const col = Math.floor(p.t * 20) % 2 ? GEM : GLINT;
    rect(c, col, x - r, y, 1, 1);
    rect(c, col, x + r, y, 1, 1);
    rect(c, col, x, y - r, 1, 1);
    rect(c, col, x, y + r, 1, 1);
  }
}

/** The craft, 9 by 8 about its middle (column 4, row 4; k ink, b body, s shade, c canopy, r the rotor's hub; row 0 the blade's) */
const CRAFT = [
  '.........',
  '....r....',
  '..kkkkk..',
  '.kbbbcck.',
  'kbbbbbcck',
  'kssssssk.',
  '..k..k...',
  '.kkkkkkk.',
];
const COLOURS: Record<string, string> = { k: INK, b: BODY, s: SHADE, c: CANOPY, r: ROTOR };

function craft(c: CanvasRenderingContext2D, s: State, t: number): void {
  const x0 = CRAFT_X - 4;
  const y0 = Math.round(s.y) - HALF_H - 1;
  // The rotor: a blade spinning (long, short, middling), a pixel of ink round it
  const [bx, bw] = [[0, 9], [2, 5], [1, 7]][Math.floor(t * 24) % 3];
  rect(c, INK, x0 + bx - 1, y0 - 1, bw + 2, 3);
  rect(c, ROTOR, x0 + bx, y0, bw, 1);
  CRAFT.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] !== '.') rect(c, COLOURS[row[i]], x0 + i, y0 + j, 1, 1);
  });
  // A puff of downwash under it while it climbs
  if (s.vy < -20 && Math.floor(t * 16) % 2) {
    rect(c, FAR_EDGE, x0 + 1, y0 + 9, 2, 1);
    rect(c, FAR_EDGE, x0 + 6, y0 + 9, 2, 1);
  }
}

/** Where it hit: a burst of sparks, blinking */
function burst(c: CanvasRenderingContext2D, s: State, t: number): void {
  const x = CRAFT_X;
  const y = Math.round(s.y);
  const on = Math.floor(t * 8) % 2 === 0;
  rect(c, INK, x - 3, y - 3, 7, 7);
  rect(c, on ? ROTOR : BODY, x - 2, y - 2, 5, 5);
  rect(c, on ? CANOPY : ROTOR, x - 1, y - 1, 3, 3);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const r = 6 + (on ? 2 : 0) + Math.floor(hash(i, 3) * 4);
    rect(c, i % 2 ? BODY : ROTOR, Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1);
  }
}

export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  const cam = camera(s);
  farWall(c, cam, t);
  rock(c, s, cam);
  for (const p of s.pillars) pillar(c, s, p, cam);
  gems(c, s, cam, t);
  if (s.over) burst(c, s, t);
  else craft(c, s, t);
}

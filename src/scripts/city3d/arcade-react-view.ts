/*
 * Flash Wall's drawing (its rules arcade-react.ts; run by arcade-ui.ts): the whole machine's face at one canvas pixel
 * a game pixel, in [0, W] by [0, H], whole pixels and `fillRect` only, for the frame to scale up crisp. Night dark
 * round the wall's panel, the round's clock a gold bar over it (pink in its last seconds), the buttons in their
 * bezels with a pixel of ink round each: dark, or lit gold with a halo while a hit's still fast, then pink, then dim
 * as the light fades. A hit bursts a ring (gold and white for a fast one, green for a slow one), a light missed
 * smoulders, a press on a dark button flashes its bezel pink. The cursor's a cyan ring round its button; the run's
 * five pips under the wall light green as it goes, gold on its bonus. No text and no numbers: the frame draws the
 * score and the clock itself. `t` is seconds, for the blinks only.
 */
import { BAR_Y, BUTTON_R, COLS, FAST, PIPS_Y, POP, ROUND, ROWS, RUN_BONUS, W, H, cellX, cellY, type State } from './arcade-react';

const BG = '#0b0918';
const GRID = '#120e24';
const PANEL = '#1a1438';
const PANEL_EDGE = '#3b2f7a';
const BEZEL = '#2b2152';
const BEZEL_HI = '#4a3d86';
const FACE = '#221a44';
const FACE_SHINE = '#3a2f6a';
const INK = '#05040c';
const CYAN = '#00eaff';
const CYAN_HI = '#b8faff';
const PINK = '#ff3ea5';
const PINK_DIM = '#6a1f4c';
const GOLD = '#ffd36a';
const GOLD_HI = '#fff0b8';
const GREEN = '#7cf4a0';

function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}

/** A disc's rows (radius r, about a pixel's corner): each row's offset and half-width */
const discs = new Map<number, { dy: number; hw: number }[]>();
function disc(r: number): { dy: number; hw: number }[] {
  let d = discs.get(r);
  if (!d) {
    d = [];
    for (let dy = -r; dy < r; dy++) d.push({ dy, hw: Math.round(Math.sqrt(r * r - (dy + 0.5) * (dy + 0.5))) });
    discs.set(r, d);
  }
  return d;
}
function round(c: CanvasRenderingContext2D, colour: string, cx: number, cy: number, r: number): void {
  c.fillStyle = colour;
  for (const row of disc(r)) if (row.hw > 0) c.fillRect(cx - row.hw, cy + row.dy, row.hw * 2, 1);
}
/** A ring a pixel wide at radius r (its pixels' offsets, about a pixel's corner) */
const rings = new Map<number, [number, number][]>();
function ring(c: CanvasRenderingContext2D, colour: string, cx: number, cy: number, r: number): void {
  let pts = rings.get(r);
  if (!pts) {
    pts = [];
    for (let dy = -r - 1; dy <= r; dy++) {
      for (let dx = -r - 1; dx <= r; dx++) {
        const d = Math.hypot(dx + 0.5, dy + 0.5);
        if (d > r - 1 && d <= r) pts.push([dx, dy]);
      }
    }
    rings.set(r, pts);
  }
  c.fillStyle = colour;
  for (const [dx, dy] of pts) c.fillRect(cx + dx, cy + dy, 1, 1);
}

/** The panel's fixed pieces: where it sits, and a few specks of light on the dark round it */
const PANEL_BOX = { x: 6, y: 12, w: W - 12, h: 146 };
const SPECKS = Array.from({ length: 18 }, (_, i) => ({ x: (i * 53 + 7) % W, y: (i * 37 + 3) % H, k: i }));

function backdrop(c: CanvasRenderingContext2D, t: number): void {
  rect(c, BG, 0, 0, W, H);
  for (let x = 4; x < W; x += 12) rect(c, GRID, x, 0, 1, H);
  const tick = Math.floor(t * 2);
  for (const p of SPECKS) {
    const inPanel = p.x >= PANEL_BOX.x - 1 && p.x <= PANEL_BOX.x + PANEL_BOX.w && p.y >= PANEL_BOX.y - 1 && p.y <= PANEL_BOX.y + PANEL_BOX.h;
    if (!inPanel) rect(c, (p.k + tick) % 7 === 0 ? '#6c63a8' : '#2c2552', p.x, p.y, 1, 1);
  }
  const b = PANEL_BOX;
  rect(c, INK, b.x - 1, b.y - 1, b.w + 2, b.h + 2);
  rect(c, PANEL, b.x, b.y, b.w, b.h);
  rect(c, PANEL_EDGE, b.x, b.y, b.w, 1);
  rect(c, '#110d26', b.x, b.y + b.h - 1, b.w, 1);
  // Bolts in the corners
  for (const [x, y] of [[b.x + 2, b.y + 2], [b.x + b.w - 4, b.y + 2], [b.x + 2, b.y + b.h - 4], [b.x + b.w - 4, b.y + b.h - 4]]) rect(c, BEZEL_HI, x, y, 2, 2);
}

/** The round's clock: a bar that runs down, pink and blinking in its last five seconds */
function clock(c: CanvasRenderingContext2D, s: State, t: number): void {
  const x = 8;
  const w = W - 16;
  rect(c, INK, x - 1, BAR_Y - 1, w + 2, 6);
  rect(c, '#1a1438', x, BAR_Y, w, 4);
  const left = Math.max(0, ROUND - s.t);
  const n = Math.round((w * left) / ROUND);
  const late = left < 5;
  const col = late ? (Math.floor(t * 6) % 2 === 0 ? PINK : PINK_DIM) : GOLD;
  if (n > 0) {
    rect(c, col, x, BAR_Y, n, 4);
    rect(c, late ? '#ffb3d8' : GOLD_HI, x, BAR_Y, n, 1);
    rect(c, late ? '#a3286c' : '#b8862e', x, BAR_Y + 3, n, 1);
  }
}

function button(c: CanvasRenderingContext2D, s: State, i: number, t: number): void {
  const cx = cellX(i % COLS);
  const cy = cellY(Math.floor(i / COLS));
  const pop = s.pop[i] > 0 ? s.popKind[i] : null;
  const k = s.pop[i] / POP;
  round(c, INK, cx, cy, BUTTON_R + 3);
  round(c, pop === 'blank' && Math.floor(t * 20) % 2 === 0 ? PINK : BEZEL, cx, cy, BUTTON_R + 2);
  rect(c, BEZEL_HI, cx - 6, cy - BUTTON_R - 2, 12, 1);
  round(c, INK, cx, cy, BUTTON_R + 1);
  const lit = s.lit[i];
  if (lit > 0) {
    const f = lit / s.life[i];
    if (f > 1 - FAST) {
      // Fresh: gold with a white heart, and a halo on the bezel while a hit's still fast
      ring(c, GOLD, cx, cy, BUTTON_R + 2);
      round(c, GOLD, cx, cy, BUTTON_R);
      round(c, GOLD_HI, cx, cy, BUTTON_R - 4);
      round(c, '#ffffff', cx, cy, 3);
    } else if (f > 1 / 3) {
      round(c, '#a3286c', cx, cy, BUTTON_R);
      round(c, PINK, cx, cy, BUTTON_R - 1);
      round(c, '#ffb3d8', cx, cy, 3);
    } else {
      // Nearly gone: dim, flickering
      const on = Math.floor(t * 14) % 2 === 0;
      round(c, on ? PINK_DIM : '#4a173a', cx, cy, BUTTON_R);
      round(c, on ? '#a3286c' : PINK_DIM, cx, cy, Math.max(2, Math.round((BUTTON_R - 3) * f * 3)));
    }
  } else {
    round(c, FACE, cx, cy, BUTTON_R);
    round(c, pop === 'fade' && Math.floor(t * 16) % 2 === 0 ? '#3a1530' : '#1a1438', cx, cy, BUTTON_R - 3);
  }
  // The face's shine
  rect(c, lit > 0 ? '#ffffff' : FACE_SHINE, cx - 6, cy - 7, 3, 1);
  rect(c, lit > 0 ? '#ffffff' : FACE_SHINE, cx - 7, cy - 6, 1, 2);
  // A hit's burst: a ring going out from the face
  if (pop === 'hit' || pop === 'fast') {
    const r = BUTTON_R + 1 + Math.round((1 - k) * 5);
    ring(c, INK, cx, cy, r + 1);
    ring(c, pop === 'fast' ? (k > 0.5 ? '#ffffff' : GOLD) : GREEN, cx, cy, r);
    if (k > 0.6) round(c, pop === 'fast' ? '#ffffff' : '#c8ffd9', cx, cy, BUTTON_R - 2);
  }
}

function cursor(c: CanvasRenderingContext2D, s: State, t: number): void {
  const cx = cellX(s.cx);
  const cy = cellY(s.cy);
  const r = BUTTON_R + 5;
  const hi = Math.floor(t * 4) % 2 === 0;
  ring(c, INK, cx, cy, r + 1);
  ring(c, hi ? CYAN_HI : CYAN, cx, cy, r);
  ring(c, CYAN, cx, cy, r - 1);
  ring(c, INK, cx, cy, r - 2);
}

/** The run's pips: lit green toward the bonus, all gold on it */
function pips(c: CanvasRenderingContext2D, s: State): void {
  const gap = 8;
  const x0 = Math.round(W / 2 - (RUN_BONUS * gap) / 2) + 1;
  const into = s.run % RUN_BONUS;
  const bonus = s.run > 0 && into === 0;
  for (let i = 0; i < RUN_BONUS; i++) {
    const x = x0 + i * gap;
    rect(c, INK, x - 1, PIPS_Y - 1, 6, 6);
    rect(c, bonus ? GOLD : i < into ? GREEN : '#1f1a3a', x, PIPS_Y, 4, 4);
    if (bonus || i < into) rect(c, bonus ? GOLD_HI : '#c8ffd9', x, PIPS_Y, 4, 1);
  }
}

/** The whole machine's face, at one pixel a pixel */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  backdrop(c, t);
  clock(c, s, t);
  for (let i = 0; i < COLS * ROWS; i++) button(c, s, i, t);
  if (!s.over) cursor(c, s, t);
  pips(c, s);
}

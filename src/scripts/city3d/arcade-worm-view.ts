/*
 * Neon Worm's drawing (its rules: arcade-worm.ts): the whole field at one pixel a pixel, `fillRect()` in whole pixels
 * only, for arcade-ui.ts to scale up crisp and put the score and its length over. An 8-bit look in a small fixed
 * palette: a dark arena with a dot a cell, its wall lit magenta, the worm a glowing green tube (its halo, its body
 * banded, its head with eyes the way it goes), the pellet pulsing pink, the bonus a gold spark that blinks as it
 * goes, the blocks violet. No words.
 */
import { BORDER, CELL, COLS, H, ROWS, W, type State } from './arcade-worm';

/** The palette: thirteen colours */
const BG = '#07060f';
const DOT = '#17142c';
const WALL = '#ff2bd6';
const WALL_DARK = '#7a1468';
const HALO = '#123a28';
const BODY = '#3ccf78';
const BAND = '#2a9a5a';
const HEAD = '#7cf4a0';
const PELLET = '#ff3ea5';
const GOLD = '#ffd36a';
const LIGHT = '#fff3b0';
const BLOCK = '#9a7cff';
const BLOCK_DARK = '#4a3a7a';

function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}
/** A cell's top-left in pixels */
const px = (cl: number) => BORDER + (cl % COLS) * CELL;
const py = (cl: number) => BORDER + Math.floor(cl / COLS) * CELL;

/** The whole field, at one pixel a pixel in [0, W] × [0, H]; `t` the time in seconds (the pulses and the blinks) */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  rect(c, BG, 0, 0, W, H);
  // The arena's wall, lit, with its darker inner edge
  rect(c, WALL, 0, 0, W, BORDER - 1);
  rect(c, WALL, 0, H - BORDER + 1, W, BORDER - 1);
  rect(c, WALL, 0, 0, BORDER - 1, H);
  rect(c, WALL, W - BORDER + 1, 0, BORDER - 1, H);
  rect(c, WALL_DARK, BORDER - 1, BORDER - 1, W - 2 * BORDER + 2, 1);
  rect(c, WALL_DARK, BORDER - 1, H - BORDER, W - 2 * BORDER + 2, 1);
  rect(c, WALL_DARK, BORDER - 1, BORDER - 1, 1, H - 2 * BORDER + 2);
  rect(c, WALL_DARK, W - BORDER, BORDER - 1, 1, H - 2 * BORDER + 2);
  // A dot a cell
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) rect(c, DOT, BORDER + x * CELL + 3, BORDER + y * CELL + 3, 1, 1);
  // The blocks
  for (const b of s.blocks) {
    rect(c, BLOCK_DARK, px(b), py(b), CELL, CELL);
    rect(c, BLOCK, px(b), py(b), CELL - 1, CELL - 1);
    rect(c, BLOCK_DARK, px(b) + 2, py(b) + 2, CELL - 5, CELL - 5);
  }
  // The pellet, pulsing
  if (s.pellet >= 0) {
    const big = Math.floor(t * 4) % 2 === 0;
    const x = px(s.pellet);
    const y = py(s.pellet);
    if (big) rect(c, PELLET, x + 1, y + 1, 5, 5);
    else rect(c, PELLET, x + 2, y + 2, 3, 3);
    rect(c, LIGHT, x + 3, y + 3, 1, 1);
  }
  // The bonus: a gold spark, blinking over its last two seconds
  if (s.bonus >= 0 && (s.bonusT > 2 || Math.floor(t * 8) % 2 === 0)) {
    const x = px(s.bonus);
    const y = py(s.bonus);
    rect(c, GOLD, x + 3, y, 1, CELL);
    rect(c, GOLD, x, y + 3, CELL, 1);
    rect(c, GOLD, x + 2, y + 2, 3, 3);
    rect(c, LIGHT, x + 3, y + 3, 1, 1);
  }
  // The worm: blinking once it's crashed
  if (s.dead && Math.floor(t * 10) % 2 === 0) return;
  const n = s.body.length;
  for (let k = n - 1; k >= 0; k--) rect(c, HALO, px(s.body[k]), py(s.body[k]), CELL, CELL);
  for (let k = n - 1; k >= 0; k--) {
    const cl = s.body[k];
    const x = px(cl);
    const y = py(cl);
    const colour = k === 0 ? HEAD : (k + Math.floor(s.moves / 2)) % 3 === 0 ? BAND : BODY;
    rect(c, colour, x + 1, y + 1, CELL - 2, CELL - 2);
    // Joined to the next one along: the gap between filled
    const o = s.body[k + 1];
    if (o === undefined) continue;
    const dx = (o % COLS) - (cl % COLS);
    const dy = Math.floor(o / COLS) - Math.floor(cl / COLS);
    if (dx === 1) rect(c, colour, x + CELL - 1, y + 1, 2, CELL - 2);
    if (dx === -1) rect(c, colour, x - 1, y + 1, 2, CELL - 2);
    if (dy === 1) rect(c, colour, x + 1, y + CELL - 1, CELL - 2, 2);
    if (dy === -1) rect(c, colour, x + 1, y - 1, CELL - 2, 2);
  }
  // The head's eyes, looking the way it goes
  const hx = px(s.body[0]);
  const hy = py(s.body[0]);
  const eyes: [number, number][][] = [
    [[2, 2], [4, 2]],
    [[4, 2], [4, 4]],
    [[2, 4], [4, 4]],
    [[2, 2], [2, 4]],
  ];
  for (const [ex, ey] of eyes[s.dir]) rect(c, BG, hx + ex, hy + ey, 1, 1);
}

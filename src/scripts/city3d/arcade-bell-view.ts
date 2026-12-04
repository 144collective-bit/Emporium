/*
 * Bell Ringer's drawing (its rules arcade-bell.ts; run by arcade-ui.ts): the whole machine at one canvas pixel a game
 * pixel, in [0, W] by [0, H], whole pixels and `fillRect` only, for the frame to scale up crisp. A night sky with a
 * few stars over the boards of the floor; the tower's backboard with its lamps either side of the rail (lit up to
 * where the puck's got, cyan at the foot through green and gold to pink at the top), the rail, the puck, the gold
 * bell on top (rays and a white blink as it rings), the pad and its base at the foot, the mallet resting against it or
 * swung (up, then down on the pad). Beside it the meter: its bands from dim to the pink sweet spot near the top, the
 * needle a white bar with a pointer. Under it all, five pips for the swings (gold a bell, green a good one, pink a
 * weak one, the one to come blinking cyan). No text and no numbers: the frame draws the score and the swing itself.
 * `t` is seconds, for the blinks only.
 */
import {
  BELL_Y,
  H,
  METER_BOTTOM,
  METER_TOP,
  METER_X,
  PAD_Y,
  RAIL_BOTTOM,
  RAIL_TOP,
  RAIL_X,
  STRIKE,
  SWEET,
  SWEET_HALF,
  SWINGS,
  W,
  type State,
} from './arcade-bell';

const BG = '#0b0918';
const FLOOR = '#120e24';
const FLOOR_LINE = '#2b2152';
const BOARD = '#1a1438';
const BOARD_EDGE = '#3b2f7a';
const INK = '#05040c';
const CYAN = '#00eaff';
const PINK = '#ff3ea5';
const PINK_DIM = '#6a1f4c';
const GOLD = '#ffd36a';
const GOLD_DARK = '#b8862e';
const GOLD_HI = '#fff0b8';
const GREEN = '#7cf4a0';
const WOOD = '#8a5a2e';
const WOOD_DARK = '#5a3a1e';

function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}
/** A rectangle with a pixel of ink round it */
function inked(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number): void {
  rect(c, INK, x - 1, y - 1, w + 2, h + 2);
  rect(c, colour, x, y, w, h);
}

const STARS = Array.from({ length: 22 }, (_, i) => ({ x: (i * 71 + 5) % W, y: (i * 43 + 11) % 150, k: i }));
/** The floor's top */
const FLOOR_Y = 180;
/** The backboard round the rail */
const BOARD_X0 = RAIL_X - 11;
const BOARD_X1 = RAIL_X + 11;
const BOARD_TOP = 34;
/** Its lamps either side of the rail, foot to top: how many, and each one's colour */
const LAMPS = 16;
const lampColour = (i: number) => (i >= LAMPS - 3 ? PINK : i >= LAMPS - 7 ? GOLD : i >= LAMPS - 11 ? GREEN : CYAN);
const lampY = (i: number) => Math.round(RAIL_BOTTOM - ((i + 0.5) / LAMPS) * (RAIL_BOTTOM - RAIL_TOP)) - 1;
/** The meter's y for a reading (0 to 1) */
const meterY = (v: number) => Math.round(METER_BOTTOM - v * (METER_BOTTOM - METER_TOP));

function backdrop(c: CanvasRenderingContext2D, t: number): void {
  rect(c, BG, 0, 0, W, H);
  const tick = Math.floor(t * 2);
  for (const p of STARS) rect(c, (p.k + tick) % 9 === 0 ? '#6c63a8' : '#2c2552', p.x, p.y, 1, 1);
  rect(c, FLOOR, 0, FLOOR_Y, W, H - FLOOR_Y);
  rect(c, FLOOR_LINE, 0, FLOOR_Y, W, 1);
  for (let x = 6; x < W; x += 16) rect(c, '#0d0a1c', x, FLOOR_Y + 1, 1, H - FLOOR_Y - 1);
}

function tower(c: CanvasRenderingContext2D, s: State, t: number): void {
  const ringing = s.flash > 0;
  const blink = ringing && Math.floor(t * 10) % 2 === 0;
  // The backboard, its edges neon
  inked(c, BOARD, BOARD_X0, BOARD_TOP, BOARD_X1 - BOARD_X0, PAD_Y - BOARD_TOP);
  rect(c, blink ? GOLD : BOARD_EDGE, BOARD_X0, BOARD_TOP, 1, PAD_Y - BOARD_TOP);
  rect(c, blink ? GOLD : BOARD_EDGE, BOARD_X1 - 1, BOARD_TOP, 1, PAD_Y - BOARD_TOP);
  // The lamps, lit up to the puck (all of them, blinking gold, as the bell rings)
  const upTo = Math.floor(s.puck * LAMPS + 1e-9);
  for (let i = 0; i < LAMPS; i++) {
    const y = lampY(i);
    const on = ringing ? blink : i < upTo && s.puck > 0;
    const col = ringing ? GOLD : lampColour(i);
    for (const x of [BOARD_X0 + 2, BOARD_X1 - 6]) {
      rect(c, INK, x, y, 4, 3);
      rect(c, on ? col : '#241c48', x + 1, y + 1, 2, 1);
      if (on) rect(c, '#ffffff', x + 1, y + 1, 1, 1);
    }
  }
  // The rail
  rect(c, INK, RAIL_X - 2, RAIL_TOP - 4, 4, RAIL_BOTTOM - RAIL_TOP + 8);
  rect(c, '#4a3d86', RAIL_X - 1, RAIL_TOP - 4, 2, RAIL_BOTTOM - RAIL_TOP + 8);
  rect(c, '#8a7fd0', RAIL_X - 1, RAIL_TOP - 4, 1, RAIL_BOTTOM - RAIL_TOP + 8);
}

/** The bell's rows, top to bottom: each row's half-width */
const BELL_ROWS = [3, 5, 6, 7, 7, 8, 8, 8, 9, 9, 10, 11, 12, 12];
function bell(c: CanvasRenderingContext2D, s: State, t: number): void {
  const ringing = s.flash > 0;
  const blink = ringing && Math.floor(t * 12) % 2 === 0;
  const y0 = BELL_Y - 10;
  // Its posts down to the tower, either side of the rail
  for (const x of [RAIL_X - 10, RAIL_X + 8]) inked(c, '#4a3d86', x, y0 + BELL_ROWS.length - 1, 2, BOARD_TOP - y0 - BELL_ROWS.length + 1);
  // Rays as it rings, out from its middle
  if (ringing) {
    const k = s.flash;
    const len = 4 + Math.round((1 - k) * 6);
    const cy = y0 + 7;
    for (let i = 0; i < len; i++) {
      const col = i % 2 ? GOLD : '#ffffff';
      rect(c, col, RAIL_X - 15 - i, cy, 1, 1);
      rect(c, col, RAIL_X + 14 + i, cy, 1, 1);
      rect(c, col, RAIL_X - 14 - i, cy - 4 - i, 1, 1);
      rect(c, col, RAIL_X + 13 + i, cy - 4 - i, 1, 1);
      if (i < 5) rect(c, col, RAIL_X - 1, y0 - 3 - i, 2, 1);
    }
  }
  // The dome: ink round it, gold, a darker side, a shine
  const wob = ringing ? (Math.floor(t * 24) % 2 === 0 ? -1 : 1) : 0;
  BELL_ROWS.forEach((hw, r) => rect(c, INK, RAIL_X - hw - 1 + wob, y0 + r - 1, hw * 2 + 2, 3));
  BELL_ROWS.forEach((hw, r) => {
    const x = RAIL_X - hw + wob;
    const y = y0 + r;
    rect(c, blink ? '#ffffff' : GOLD, x, y, hw * 2, 1);
    rect(c, blink ? GOLD_HI : GOLD_DARK, x + hw * 2 - Math.max(1, Math.round(hw * 0.5)), y, Math.max(1, Math.round(hw * 0.5)), 1);
    if (r > 1 && r < 10) rect(c, GOLD_HI, x + 2, y, 1, 1);
  });
  // Its lip, and the knob on top
  rect(c, blink ? '#ffffff' : GOLD_DARK, RAIL_X - 12 + wob, y0 + BELL_ROWS.length - 1, 24, 1);
  inked(c, GOLD_DARK, RAIL_X - 1, y0 - 2, 2, 2);
}

function puck(c: CanvasRenderingContext2D, s: State): void {
  const y = Math.round(RAIL_BOTTOM - s.puck * (RAIL_BOTTOM - RAIL_TOP));
  inked(c, PINK, RAIL_X - 5, y - 3, 10, 6);
  rect(c, '#ffb3d8', RAIL_X - 5, y - 3, 10, 1);
  rect(c, '#a3286c', RAIL_X - 5, y + 2, 10, 1);
  rect(c, '#ffffff', RAIL_X - 4, y - 2, 2, 1);
}

function base(c: CanvasRenderingContext2D): void {
  // The block the tower stands on, and the pad on it
  inked(c, '#241c48', RAIL_X - 18, PAD_Y + 4, 36, FLOOR_Y - PAD_Y - 4);
  rect(c, BOARD_EDGE, RAIL_X - 18, PAD_Y + 4, 36, 1);
  inked(c, '#3a2f6a', RAIL_X - 13, PAD_Y, 26, 4);
  rect(c, CYAN, RAIL_X - 13, PAD_Y, 26, 1);
  rect(c, '#0a6f86', RAIL_X - 13, PAD_Y + 3, 26, 1);
}

/** A line of whole pixels, `w` thick, from one point to another */
function line(c: CanvasRenderingContext2D, colour: string, x0: number, y0: number, x1: number, y1: number, w: number): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  c.fillStyle = colour;
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w);
}

/** The mallet: resting against the base, or swung (up over the pad, then down on it) */
function mallet(c: CanvasRenderingContext2D, s: State): void {
  const raised = s.strike > STRIKE * 0.5;
  const struck = s.strike > 0 && !raised;
  // Where its grip is, and where its head is
  const [gx, gy, hx, hy] = raised ? [84, 150, 70, 120] : struck ? [86, 166, 62, PAD_Y - 5] : [80, FLOOR_Y - 2, 76, 142];
  line(c, INK, gx - 1, gy - 1, hx - 1, hy - 1, 5);
  line(c, WOOD, gx, gy, hx, hy, 3);
  line(c, WOOD_DARK, gx + 2, gy, hx + 2, hy, 1);
  // Its head: a block across the handle's end, banded gold, its striking face lit as it lands
  const [w, h] = struck ? [16, 10] : [10, 16];
  const x = hx - (w >> 1);
  const y = hy - (h >> 1);
  inked(c, '#4a3d86', x, y, w, h);
  rect(c, '#8a7fd0', x, y, w, 1);
  if (struck) rect(c, GOLD, x + 6, y, 3, h);
  else rect(c, GOLD, x, y + 6, w, 3);
  rect(c, struck ? CYAN : '#2b2152', x, y + h - 1, w, 1);
}

function meter(c: CanvasRenderingContext2D, s: State, t: number): void {
  const x = METER_X - 5;
  inked(c, BOARD, x - 2, METER_TOP - 3, 14, METER_BOTTOM - METER_TOP + 6);
  // Its bands, foot to top: dim, cyan, green, gold, the pink sweet spot, gold over it
  const band = (v0: number, v1: number, col: string) => rect(c, col, x, meterY(v1), 10, meterY(v0) - meterY(v1));
  band(0, 0.4, '#16304a');
  band(0.4, 0.62, '#0a6f86');
  band(0.62, 0.8, '#2f8a5a');
  band(0.8, SWEET - SWEET_HALF, GOLD_DARK);
  band(SWEET + SWEET_HALF, 1, '#7a5a22');
  const hot = Math.floor(t * 6) % 2 === 0;
  band(SWEET - SWEET_HALF, SWEET + SWEET_HALF, hot ? PINK : '#ff7fc4');
  rect(c, '#ffffff', x, meterY(SWEET + SWEET_HALF), 10, 1);
  // Ticks down its side
  for (let i = 1; i < 10; i++) rect(c, INK, x, meterY(i / 10), 3, 1);
  // The needle: a white bar across with a pointer on its left
  const y = meterY(s.needle);
  const live = s.phase === 'aim';
  const col = live ? '#ffffff' : s.flash > 0 ? GOLD : '#b9b2dc';
  rect(c, INK, x - 4, y - 2, 18, 4);
  rect(c, col, x - 3, y - 1, 16, 2);
  rect(c, INK, x - 7, y - 3, 3, 6);
  rect(c, live ? CYAN : '#4a3d86', x - 6, y - 2, 2, 4);
}

/** The five swings: gold a bell, green a good one, pink a weak one; the one to come blinking cyan */
function pips(c: CanvasRenderingContext2D, s: State, t: number): void {
  const gap = 10;
  const x0 = Math.round(W / 2 - (SWINGS * gap) / 2) + 2;
  const y = FLOOR_Y + 5;
  for (let i = 0; i < SWINGS; i++) {
    const x = x0 + i * gap;
    const p = s.results[i];
    const next = p === undefined && i === s.results.length && s.phase === 'aim';
    const col = p === undefined ? (next && Math.floor(t * 4) % 2 === 0 ? CYAN : '#241c48') : p >= 100 ? GOLD : p >= 60 ? GREEN : PINK_DIM;
    rect(c, INK, x - 1, y - 1, 7, 7);
    rect(c, col, x, y, 5, 5);
    if (p !== undefined && p >= 60) rect(c, '#ffffff', x, y, 2, 1);
  }
}

/** The whole machine, at one pixel a pixel */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  backdrop(c, t);
  tower(c, s, t);
  bell(c, s, t);
  base(c);
  puck(c, s);
  mallet(c, s);
  meter(c, s, t);
  pips(c, s, t);
}

/*
 * Hoop Shot's drawing (its rules arcade-hoops.ts; run by arcade-ui.ts): the whole machine at one canvas pixel a game
 * pixel, in [0, W] by [0, H], whole pixels and `fillRect` only, for the frame to scale up crisp. Seen from the side,
 * a little turned: the cage's night-dark back wall with its faint grid, the rail the hoop hangs from, the backboard
 * (its edge in neon, its face turned a little toward you with the shooter's square on it), the rim (its back half
 * behind the balls, its front half over them) and the net, the ball-return ramp along the floor, the ball ready at
 * the shooter's spot with the aim's dotted arrow, the power meter up the left side and the clock as a bar along the
 * top. A basket lights the rim and swishes the net; the last seconds turn the rim gold. No text and no numbers: the
 * frame draws the score and the clock itself. `t` is seconds, for the blinks and the swish only.
 */
import {
  BALL_R,
  BOARD_BOT,
  BOARD_TOP,
  H,
  LATE,
  LAUNCH,
  RIM_HALF,
  RIM_Y,
  ROUND,
  W,
  boardX,
  canShoot,
  type Ball,
  type State,
} from './arcade-hoops';

const BG = '#0b0918';
const GRID = '#120e24';
const FRAME = '#1a1438';
const FRAME_EDGE = '#3b2f7a';
const INK = '#05040c';
const CYAN = '#00eaff';
const PINK = '#ff3ea5';
const GOLD = '#ffd36a';
const GREEN = '#7cf4a0';
const ORANGE = '#ff9a3c';
const ORANGE_DARK = '#a8521a';
const NET = '#b9c0f0';
const NET_DIM = '#5a6096';

/** The floor's top: the ball-return ramp, falling to the left */
const FLOOR_Y = 190;
const floorTop = (x: number) => FLOOR_Y + 4 - Math.round((x * 8) / W);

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

/** The back wall, the cage's sides and the floor */
function cage(c: CanvasRenderingContext2D): void {
  rect(c, BG, 0, 0, W, H);
  for (let x = 8; x < W; x += 16) rect(c, GRID, x, 0, 1, FLOOR_Y);
  for (let y = 8; y < FLOOR_Y; y += 16) rect(c, GRID, 0, y, W, 1);
  // The side netting behind the hoop: a faint diamond mesh
  for (let y = 12; y < FLOOR_Y - 4; y += 6) for (let x = 84 + ((y / 6) % 2) * 3; x < W - 4; x += 6) rect(c, '#151030', x, y, 1, 1);
  // The cage's posts
  rect(c, FRAME, 0, 0, 3, H);
  rect(c, FRAME, W - 3, 0, 3, H);
  rect(c, FRAME_EDGE, 3, 0, 1, H);
  rect(c, FRAME_EDGE, W - 4, 0, 1, H);
  // The ramp along the floor, its lip lit
  for (let x = 0; x < W; ) {
    const y = floorTop(x);
    let x1 = x + 1;
    while (x1 < W && floorTop(x1) === y) x1++;
    rect(c, INK, x, y - 1, x1 - x, 1);
    rect(c, PINK, x, y, x1 - x, 1);
    rect(c, FRAME, x, y + 1, x1 - x, H - y - 1);
    x = x1;
  }
  for (let x = 6; x < W - 6; x += 10) rect(c, '#241c4c', x, floorTop(x) + 4, 5, 1);
}

/** The clock as a bar along the top: cyan, gold in the late seconds, blinking at the very end */
function clockBar(c: CanvasRenderingContext2D, s: State, t: number): void {
  const left = Math.max(0, ROUND - s.t);
  const late = left <= LATE;
  rect(c, INK, 4, 2, W - 8, 4);
  rect(c, '#1d1840', 5, 3, W - 10, 2);
  const w = Math.round(((W - 10) * left) / ROUND);
  if (w > 0 && !(late && left < 3 && Math.floor(t * 6) % 2 === 0)) rect(c, late ? GOLD : CYAN, 5, 3, w, 2);
}

/** The rail the hoop rides on, the hangers, the backboard (its edge, and its face turned a little to you) */
function board(c: CanvasRenderingContext2D, s: State, t: number): void {
  const bx = Math.round(boardX(s.hoopX));
  rect(c, INK, 70, 13, W - 73, 5);
  rect(c, FRAME_EDGE, 70, 14, W - 73, 3);
  rect(c, CYAN, 70, 14, W - 73, 1);
  for (const hx of [bx + 2, bx + 10]) rect(c, '#4a4270', hx, 17, 1, BOARD_TOP - 17 - Math.floor((hx - bx) / 3));
  // The face: a parallelogram behind the edge, each column a pixel higher every three
  const flash = s.flash > 0 && Math.floor(t * 12) % 2 === 0;
  for (let i = 0; i < 12; i++) {
    const up = Math.floor(i / 3);
    const x = bx + 1 + i;
    rect(c, INK, x, BOARD_TOP - up - 1, 1, BOARD_BOT - BOARD_TOP + 2);
    if (i < 11) rect(c, flash ? '#2c3f6c' : '#16213e', x, BOARD_TOP - up, 1, BOARD_BOT - BOARD_TOP);
    // The shooter's square over the rim
    if (i >= 3 && i <= 8) {
      const top = RIM_Y - 14 - up;
      if (i === 3 || i === 8) rect(c, flash ? '#ffffff' : GOLD, x, top, 1, 11);
      else (rect(c, flash ? '#ffffff' : GOLD, x, top, 1, 1), rect(c, flash ? '#ffffff' : GOLD, x, top + 10, 1, 1));
    }
  }
  // The edge, in neon
  rect(c, INK, bx - 2, BOARD_TOP - 1, 4, BOARD_BOT - BOARD_TOP + 2);
  rect(c, flash ? '#ffffff' : CYAN, bx - 1, BOARD_TOP, 2, BOARD_BOT - BOARD_TOP);
}

/** The rim's colour: white as a basket flashes, gold in the late seconds, else the machine's orange */
function rimColour(s: State, t: number): string {
  if (s.flash > 0 && Math.floor(t * 12) % 2 === 0) return '#ffffff';
  return ROUND - s.t <= LATE && Math.floor(t * 3) % 3 !== 0 ? GOLD : ORANGE;
}

/** The rim's half-height, seen a little from above */
const RIM_DY = 3;
/** The rim as an ellipse's back (top) or front (bottom) half */
function rim(c: CanvasRenderingContext2D, s: State, t: number, front: boolean): void {
  const hx = Math.round(s.hoopX);
  const a = RIM_HALF + 1;
  const col = rimColour(s, t);
  for (let dx = -a; dx <= a; dx++) {
    const dy = Math.round(RIM_DY * Math.sqrt(Math.max(0, 1 - (dx * dx) / (a * a))));
    const y = RIM_Y + (front ? dy : -dy);
    rect(c, INK, hx + dx, y + (front ? 1 : -1), 1, 1);
    rect(c, col, hx + dx, y, 1, 1);
  }
  if (!front) {
    // The bracket back to the board
    const bx = Math.round(boardX(s.hoopX));
    rect(c, INK, hx + a, RIM_Y - 1, bx - hx - a - 1, 3);
    rect(c, '#8a8fb8', hx + a, RIM_Y, bx - hx - a - 1, 1);
  }
}

/** The net: a mesh narrowing under the rim, swishing as a ball goes through */
function net(c: CanvasRenderingContext2D, s: State, t: number): void {
  const hx = Math.round(s.hoopX);
  const deep = 15;
  const swish = s.flash > 0 ? Math.round(Math.sin(t * 40) * 2 * s.flash) : 0;
  for (let j = 1; j <= deep; j++) {
    const k = j / deep;
    const hw = Math.round(RIM_HALF + 1 - k * 5);
    const sx = Math.round(swish * k);
    const y = RIM_Y + 1 + j;
    for (let dx = -hw; dx <= hw; dx++) {
      const u = dx + j;
      const v = dx - j;
      if (dx === -hw || dx === hw) rect(c, NET, hx + dx + sx, y, 1, 1);
      else if (((u % 4) + 4) % 4 === 0 || ((v % 4) + 4) % 4 === 0) rect(c, j === deep ? NET : NET_DIM, hx + dx + sx, y, 1, 1);
    }
  }
}

/** A ball: ink, orange, its seams turning as it flies, a glint */
function ball(c: CanvasRenderingContext2D, x: number, y: number, turn: number, lit = false): void {
  const cx = Math.round(x);
  const cy = Math.round(y);
  round(c, INK, cx, cy, BALL_R + 1);
  round(c, lit ? '#ffd0a0' : ORANGE, cx, cy, BALL_R);
  const k = ((turn % 4) + 4) % 4;
  if (k === 0) (rect(c, ORANGE_DARK, cx - BALL_R + 1, cy, 2 * BALL_R - 2, 1), rect(c, ORANGE_DARK, cx, cy - BALL_R + 1, 1, 2 * BALL_R - 2));
  else if (k === 2) (rect(c, ORANGE_DARK, cx - BALL_R + 1, cy - 1, 2 * BALL_R - 2, 1), rect(c, ORANGE_DARK, cx - 1, cy - BALL_R + 1, 1, 2 * BALL_R - 2));
  else for (let i = -2; i <= 2; i++) (rect(c, ORANGE_DARK, cx + i, cy + i * (k === 1 ? 1 : -1), 1, 1), rect(c, ORANGE_DARK, cx + i, cy - i * (k === 1 ? 1 : -1), 1, 1));
  rect(c, '#ffe2c2', cx - 2, cy - 2, 1, 1);
}

function balls(c: CanvasRenderingContext2D, list: Ball[]): void {
  for (const b of list) ball(c, b.x, b.y, Math.floor(b.age * 14), b.hit > 0);
}

/** The power meter up the left side: its frame always, its fill while the button's held */
function meter(c: CanvasRenderingContext2D, s: State): void {
  const x = 6;
  const y0 = 100;
  const h = 56;
  rect(c, INK, x - 1, y0 - 1, 6, h + 2);
  rect(c, '#1d1840', x, y0, 4, h);
  for (let y = y0 + 7; y < y0 + h; y += 7) rect(c, '#2a2356', x, y, 4, 1);
  if (!s.charging) return;
  const f = Math.round(h * s.power);
  const col = s.power < 0.5 ? GREEN : s.power < 0.8 ? GOLD : PINK;
  rect(c, col, x, y0 + h - f, 4, f);
  if (f > 0) rect(c, '#ffffff', x, y0 + h - f, 4, 1);
}

/** The ball at the shooter's spot when one's ready, and the aim's dotted arrow from it */
function shooter(c: CanvasRenderingContext2D, s: State, t: number): void {
  // The spot on the floor
  rect(c, INK, LAUNCH.x - 6, LAUNCH.y + 7, 13, 3);
  rect(c, '#3b2f7a', LAUNCH.x - 5, LAUNCH.y + 8, 11, 1);
  if (s.over || s.t >= ROUND) return;
  const ready = canShoot(s) || s.charging;
  const dx = Math.cos(s.aim);
  const dy = -Math.sin(s.aim);
  const tip = s.charging ? (s.power < 0.5 ? GREEN : s.power < 0.8 ? GOLD : PINK) : CYAN;
  for (let i = 0; i < 7; i++) {
    const d = 9 + i * 5;
    const px = Math.round(LAUNCH.x + dx * d);
    const py = Math.round(LAUNCH.y + dy * d);
    rect(c, INK, px - 1, py - 1, 3, 3);
    rect(c, i === 6 ? tip : ready ? CYAN : '#2e5a6a', px, py, 1, 1);
  }
  if (ready) ball(c, LAUNCH.x, LAUNCH.y, 0, s.charging && Math.floor(t * 8) % 2 === 0 && s.power > 0.95);
  else round(c, '#2a2356', LAUNCH.x, LAUNCH.y, BALL_R - 1);
}

/** The whole machine, at one pixel a pixel */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  cage(c);
  clockBar(c, s, t);
  board(c, s, t);
  rim(c, s, t, false);
  net(c, s, t);
  balls(c, s.balls);
  rim(c, s, t, true);
  meter(c, s);
  shooter(c, s, t);
}

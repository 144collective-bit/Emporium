/*
 * Pulse Breaker's drawing (its rules arcade-breaker.ts; run by arcade-ui.ts): the whole field at one canvas pixel a
 * game pixel, in [0, W] by [0, H], whole pixels only, for the frame to scale up crisp. Night dark with a faint grid
 * and a few stars, the walls, the bricks in the neon tints with a pixel of darker ink round each, the falling
 * power-ups (a capsule and a shape, no letters), the paddle, the balls, the specks of a break. No text and no
 * numbers: the frame draws the score and the lives itself. `t` is seconds, for the twinkle and the blink only.
 */
import {
  BALL_R,
  BH,
  BW,
  DROP_H,
  DROP_W,
  GRID_X,
  GRID_Y,
  H,
  PADDLE_H,
  PADDLE_Y,
  POWER_COLOURS,
  W,
  WALL,
  brickColour,
  paddleWidth,
  type PowerKind,
  type State,
} from './arcade-breaker';

const BG = '#0b0918';
const GRID = '#120e24';
const WALL_FILL = '#1a1438';
const WALL_EDGE = '#3b2f7a';
const INK = '#05040c';

/** A colour mixed toward black (f < 0) or white (f > 0), cached */
const mixed = new Map<string, string>();
function mix(hex: string, f: number): string {
  const key = hex + f;
  let out = mixed.get(key);
  if (!out) {
    const n = parseInt(hex.slice(1), 16);
    const ch = (v: number) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f);
    out = `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
    mixed.set(key, out);
  }
  return out;
}

function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}

/** The power-ups' shapes, 5 by 3 (# lit) */
const ICONS: Record<PowerKind, string[]> = {
  wide: ['#...#', '#####', '#...#'],
  multi: ['..#..', '.....', '#...#'],
  slow: ['.###.', '..#..', '.###.'],
  sticky: ['#####', '.#.#.', '.#...'],
};

const STARS = Array.from({ length: 34 }, (_, i) => ({ x: (i * 97 + 13) % (W - 2 * WALL) + WALL, y: (i * 61 + 29) % (H - 24) + WALL, k: i }));

function background(c: CanvasRenderingContext2D, t: number): void {
  rect(c, BG, 0, 0, W, H);
  for (let x = 8; x < W; x += 16) rect(c, GRID, x, 0, 1, H);
  for (let y = 8; y < H; y += 16) rect(c, GRID, 0, y, W, 1);
  const tick = Math.floor(t * 3);
  for (const s of STARS) rect(c, (s.k * 7 + tick) % 11 === 0 ? '#6c63a8' : '#2c2552', s.x, s.y, 1, 1);
}

function walls(c: CanvasRenderingContext2D, s: State, t: number): void {
  const flash = s.cleared > 0 && Math.floor(t * 12) % 2 === 0;
  const fill = flash ? '#4a3a12' : WALL_FILL;
  const edge = flash ? '#ffd36a' : WALL_EDGE;
  rect(c, fill, 0, 0, WALL, H);
  rect(c, fill, W - WALL, 0, WALL, H);
  rect(c, fill, 0, 0, W, WALL);
  rect(c, edge, WALL - 1, WALL - 1, 1, H - WALL + 1);
  rect(c, edge, W - WALL, WALL - 1, 1, H - WALL + 1);
  rect(c, edge, WALL - 1, WALL - 1, W - 2 * WALL + 2, 1);
  // Studs of light down the walls, running
  const run = Math.floor(t * 4);
  for (let y = 10, i = 0; y < H - 6; y += 12, i++) {
    const on = (i + run) % 6 === 0;
    rect(c, on ? '#00eaff' : '#26406a', 1, y, 2, 2);
    rect(c, on ? '#ff3ea5' : '#4a2450', W - 3, y, 2, 2);
  }
  // A life lost: the floor flashes
  if (s.lost > 0 && Math.floor(t * 10) % 2 === 0) rect(c, '#ff3ea5', WALL, H - 1, W - 2 * WALL, 1);
}

function bricks(c: CanvasRenderingContext2D, s: State): void {
  for (const k of s.bricks) {
    const x = GRID_X + k.c * BW;
    const y = GRID_Y + k.r * BH;
    const w = BW - 1;
    const h = BH - 1;
    const col = brickColour(k);
    rect(c, mix(col, -0.7), x, y, w, h);
    if (k.flash > 0) {
      rect(c, '#ffffff', x + 1, y + 1, w - 2, h - 2);
      continue;
    }
    rect(c, col, x + 1, y + 1, w - 2, h - 2);
    rect(c, mix(col, 0.5), x + 1, y + 1, w - 2, 1);
    rect(c, mix(col, -0.3), x + 1, y + h - 2, w - 2, 1);
    if (k.kind === 'tough') {
      // Rivets; a crack once hit
      rect(c, mix(col, -0.55), x + 2, y + 2, 1, 1);
      rect(c, mix(col, -0.55), x + w - 3, y + 2, 1, 1);
      if (k.hp < 2) {
        const ink = mix(col, -0.75);
        rect(c, ink, x + 6, y + 1, 1, 1);
        rect(c, ink, x + 7, y + 2, 1, 1);
        rect(c, ink, x + 6, y + 3, 1, 1);
        rect(c, ink, x + 8, y + 3, 1, 1);
      }
    } else if (k.kind === 'steel') {
      rect(c, '#e6e4f5', x + 2, y + 2, 2, 1);
      rect(c, mix(col, -0.5), x + 2, y + 3, 1, 1);
      rect(c, mix(col, -0.5), x + w - 3, y + 3, 1, 1);
      rect(c, mix(col, -0.5), x + 2 + 4, y + 2, 1, 1);
    }
  }
}

function drops(c: CanvasRenderingContext2D, s: State, t: number): void {
  const blink = Math.floor(t * 6) % 2 === 0;
  for (const d of s.drops) {
    const x = Math.round(d.x - DROP_W / 2);
    const y = Math.round(d.y - DROP_H / 2);
    const col = POWER_COLOURS[d.kind];
    // A capsule: its ink round the rounded ends
    rect(c, INK, x, y - 1, DROP_W, DROP_H + 2);
    rect(c, INK, x - 1, y, DROP_W + 2, DROP_H);
    rect(c, mix(col, -0.35), x, y, DROP_W, DROP_H);
    rect(c, col, x + 1, y, DROP_W - 2, DROP_H - 1);
    const icon = ICONS[d.kind];
    const lit = blink ? '#ffffff' : mix(col, 0.7);
    for (let r = 0; r < 3; r++) for (let q = 0; q < 5; q++) if (icon[r][q] === '#') rect(c, lit, x + 2 + q, y + 1 + r, 1, 1);
  }
}

function paddle(c: CanvasRenderingContext2D, s: State, t: number): void {
  const w = paddleWidth(s);
  const x = Math.round(s.px - w / 2);
  const y = PADDLE_Y;
  rect(c, INK, x - 1, y - 1, w + 2, PADDLE_H + 2);
  rect(c, '#0a8fa8', x, y, w, PADDLE_H);
  rect(c, '#00eaff', x, y, w, PADDLE_H - 1);
  rect(c, s.pflash > 0 ? '#ffffff' : '#b8faff', x + 2, y, w - 4, 1);
  // The ends in pink
  rect(c, '#ff3ea5', x, y, 3, PADDLE_H);
  rect(c, '#ff3ea5', x + w - 3, y, 3, PADDLE_H);
  rect(c, '#ffb3d8', x, y, 3, 1);
  rect(c, '#ffb3d8', x + w - 3, y, 3, 1);
  // Sticky: green beads along its top, blinking as it runs out
  if (s.sticky > 0 && (s.sticky > 2 || Math.floor(t * 8) % 2 === 0)) for (let i = x + 5; i < x + w - 5; i += 4) rect(c, '#7cf4a0', i, y - 1, 2, 1);
}

function balls(c: CanvasRenderingContext2D, s: State): void {
  const slow = s.slow > 0;
  const core = slow ? '#d9ceff' : '#ffffff';
  const rim = slow ? '#9a7cff' : '#9ff6ff';
  for (const b of s.balls) {
    const x = Math.round(b.x - BALL_R);
    const y = Math.round(b.y - BALL_R);
    // A short trail behind it
    if (!b.stuck) {
      const v = Math.hypot(b.vx, b.vy) || 1;
      for (let i = 1; i <= 2; i++) rect(c, i === 1 ? mix(rim, -0.35) : mix(rim, -0.65), Math.round(b.x - (b.vx / v) * 3 * i), Math.round(b.y - (b.vy / v) * 3 * i), 1, 1);
    }
    rect(c, INK, x - 1, y, 5, 3);
    rect(c, INK, x, y - 1, 3, 5);
    rect(c, rim, x, y, 3, 3);
    rect(c, core, x + 1, y, 1, 3);
    rect(c, core, x, y + 1, 3, 1);
  }
}

function bits(c: CanvasRenderingContext2D, s: State): void {
  for (const p of s.bits) rect(c, p.life > 0.15 ? p.colour : mix(p.colour, -0.5), Math.round(p.x), Math.round(p.y), 1, 1);
}

/** The whole field, at one pixel a pixel */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  background(c, t);
  walls(c, s, t);
  bricks(c, s);
  drops(c, s, t);
  paddle(c, s, t);
  balls(c, s);
  bits(c, s);
}

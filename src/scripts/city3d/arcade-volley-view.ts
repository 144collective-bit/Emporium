/*
 * Volley's drawing (its rules arcade-volley.ts; run by arcade-ui.ts): the whole court at one canvas pixel a game pixel,
 * in [0, W] by [0, H], whole pixels and `fillRect` only, for the frame to scale up crisp. The 8-bit look: a small fixed
 * palette (`PAL`, eleven colours), chunky shapes. A table court seen from above (teal, in two tones, its white edge and
 * a faint line down its length) between dark end zones where the paddles play, the rails top and bottom with a neon
 * edge and a row of pips for each side's points (yours cyan on the left, the machine's pink on the right), the net
 * across the middle as a checked mesh with gold posts and its shadow, the paddles as rounded bats with a grip, the
 * ball round with a shadow and a short trail in the colour of whoever hit it last, bending as its spin curves it. A
 * point flashes the rails in the scorer's colour; the ball blinks at the net before a serve. No text and no numbers:
 * the frame draws the score itself. `t` is seconds, for the blinks only.
 */
import { BALL_R, BOTTOM, CPU_X, H, NET_X, PADDLE_H, PADDLE_W, TOP, W, WIN, YOU_X, type Side, type State } from './arcade-volley';

/** The palette: every colour the court uses */
const PAL = {
  floor: '#0b0918',
  rail: '#1a1438',
  violet: '#9a7cff',
  court: '#0d3a4a',
  courtDk: '#0a2d3a',
  line: '#c8f7ff',
  white: '#ffffff',
  cyan: '#00eaff',
  pink: '#ff3ea5',
  gold: '#ffd36a',
  ink: '#05040c',
} as const;
type Tint = keyof typeof PAL;

/** The table: its ends (the paddles play beyond them) */
const T0 = 20;
const T1 = W - 20;

function rect(c: CanvasRenderingContext2D, tint: Tint, x: number, y: number, w: number, h: number): void {
  c.fillStyle = PAL[tint];
  c.fillRect(x, y, w, h);
}

const sideTint = (who: Side | null): Tint => (who === 'you' ? 'cyan' : who === 'cpu' ? 'pink' : 'white');

function court(c: CanvasRenderingContext2D, s: State, t: number): void {
  rect(c, 'floor', 0, 0, W, H);
  // The table: two tones in broad bands, its white edge, a faint line down its length
  rect(c, 'court', T0, TOP, T1 - T0, BOTTOM - TOP);
  for (let x = T0 + 8; x < T1; x += 32) rect(c, 'courtDk', x, TOP, 16, BOTTOM - TOP);
  rect(c, 'line', T0, TOP, T1 - T0, 1);
  rect(c, 'line', T0, BOTTOM - 1, T1 - T0, 1);
  rect(c, 'line', T0, TOP, 1, BOTTOM - TOP);
  rect(c, 'line', T1 - 1, TOP, 1, BOTTOM - TOP);
  for (let x = T0 + 3; x < T1 - 2; x += 6) rect(c, 'line', x, H / 2, 1, 1);
  // The rails, their neon edge (the scorer's colour while a point flashes)
  const flashing = s.flash > 0 && Math.floor(t * 8) % 2 === 0;
  const edge: Tint = flashing ? sideTint(s.scorer) : 'violet';
  rect(c, 'rail', 0, 0, W, TOP);
  rect(c, 'rail', 0, BOTTOM, W, H - BOTTOM);
  rect(c, edge, 0, TOP - 1, W, 1);
  rect(c, edge, 0, BOTTOM, W, 1);
  // Each side's points as pips on the top rail: yours from the left, the machine's from the right
  for (let i = 0; i < WIN; i++) {
    const y = 3;
    rect(c, i < s.you ? 'cyan' : 'ink', 6 + i * 6, y, 4, 3);
    rect(c, i < s.cpu ? 'pink' : 'ink', W - 10 - i * 6, y, 4, 3);
  }
  // The net: its shadow, a checked mesh across the table and past it, a gold post at each end
  const nx = NET_X - 1;
  rect(c, 'courtDk', nx + 2, TOP + 1, 1, BOTTOM - TOP - 2);
  for (let y = TOP - 3; y < BOTTOM + 3; y++) rect(c, (y & 1) === 0 ? 'white' : 'line', nx + (y & 1), y, 1, 1);
  rect(c, 'white', nx, TOP - 3, 2, 1);
  rect(c, 'white', nx, BOTTOM + 2, 2, 1);
  rect(c, 'gold', nx, TOP - 6, 2, 3);
  rect(c, 'gold', nx, BOTTOM + 3, 2, 3);
}

/** A bat: rounded, a lighter face toward the court, a grip out behind it; white for a moment when it strikes */
function paddle(c: CanvasRenderingContext2D, x: number, y: number, tint: Tint, face: 'left' | 'right', lit: boolean): void {
  const top = Math.round(y - PADDLE_H / 2);
  const body: Tint = lit ? 'white' : tint;
  // The ink round it, the body with its corners off, the face
  rect(c, 'ink', x - 1, top, PADDLE_W + 2, PADDLE_H);
  rect(c, 'ink', x, top - 1, PADDLE_W, PADDLE_H + 2);
  rect(c, body, x, top + 1, PADDLE_W, PADDLE_H - 2);
  rect(c, body, x + 1, top, PADDLE_W - 2, PADDLE_H);
  rect(c, lit ? tint : 'white', face === 'right' ? x + PADDLE_W - 1 : x, top + 3, 1, PADDLE_H - 6);
  // The grip, out the back
  const gx = face === 'right' ? x - 4 : x + PADDLE_W + 1;
  rect(c, 'ink', gx, top + PADDLE_H / 2 - 3, 3, 6);
  rect(c, 'gold', gx + (face === 'right' ? 1 : 0), top + PADDLE_H / 2 - 2, 2, 4);
}

function ball(c: CanvasRenderingContext2D, s: State, t: number): void {
  const b = s.ball;
  if (s.wait > 0 && Math.floor(t * 8) % 2 === 1) return;
  // The trail, in the colour of the last hit, thinning
  const tint = sideTint(s.hitBy);
  for (let i = 2; i < s.trail.length; i += 2) {
    const q = s.trail[i];
    const sz = i < 4 ? 2 : 1;
    rect(c, i < 4 ? tint : 'violet', Math.round(q.x) - (sz >> 1), Math.round(q.y) - (sz >> 1), sz, sz);
  }
  const x = Math.round(b.x - BALL_R);
  const y = Math.round(b.y - BALL_R);
  const d = BALL_R * 2;
  // Its shadow on the court, then the ball: round, a shine on it
  rect(c, 'ink', x + 1, y + d + 1, d - 1, 1);
  rect(c, 'white', x + 1, y, d - 2, d);
  rect(c, 'white', x, y + 1, d, d - 2);
  rect(c, s.hit > 0 ? tint : 'line', x + d - 2, y + d - 2, 1, 1);
}

/** The whole court, at one pixel a pixel */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  court(c, s, t);
  paddle(c, YOU_X, s.me.y, 'cyan', 'right', s.hit > 0 && s.hitBy === 'you');
  paddle(c, CPU_X, s.bot.y, 'pink', 'left', s.hit > 0 && s.hitBy === 'cpu');
  ball(c, s, t);
}

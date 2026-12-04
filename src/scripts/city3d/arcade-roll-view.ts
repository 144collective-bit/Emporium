/*
 * Ring Roll's drawing (its rules arcade-roll.ts; run by arcade-ui.ts): the whole ramp from above at one canvas pixel a
 * game pixel, in [0, W] by [0, H], whole pixels and `fillRect` only, for the frame to scale up crisp. The cabinet's
 * dark sides with the rails' neon, the lane with its boards and aiming marks, the hump, the gutter, and the board up
 * top: the rings nested in their neon (10 cyan, 20 green, 30 gold, 40 magenta, 50 white), each its hole at the foot
 * of its band with a pip a ten over it, the two gold corner pockets. The ball at the foot of the lane with the aim's
 * dotted line, the power meter on the right side, the nine balls down the left (lit while still to roll, then each
 * in the colour of what it scored). A rolled ball grows as it hops and throws a shadow; its ring blinks as it drops.
 * No text and no numbers: the frame draws the score itself. `t` is seconds, for the blinks only.
 */
import { BACK, BALLS, BALL_R, GUTTER_Y, H, HUMP_Y, LEFT, POCKETS, POCKET_R, POCKET_VALUE, RIGHT, RINGS, START, W, holeOf, type State } from './arcade-roll';

const BG = '#0b0918';
const SIDE = '#1a1438';
const SIDE_DARK = '#110d26';
const INK = '#05040c';
const CYAN = '#00eaff';
const PINK = '#ff3ea5';
const GOLD = '#ffd36a';
const GREEN = '#7cf4a0';
const BALL = '#efeaff';
const BALL_SHADE = '#a59fcf';

/** Each value's neon and its band's dark fill */
const NEON: Record<number, string> = { 0: '#3b2f7a', 10: CYAN, 20: GREEN, 30: GOLD, 40: PINK, 50: '#ffffff', [POCKET_VALUE]: GOLD };
const FILL: Record<number, string> = { 0: '#0f0c22', 10: '#0a2430', 20: '#0f2a22', 30: '#2a2412', 40: '#2c1024', 50: '#2a2a3a', [POCKET_VALUE]: '#2a2412' };

/** The bottom of the board, the gutter's channel and the hump's band */
const BOARD_BOT = GUTTER_Y - 4;
const HUMP_TOP = HUMP_Y - 6;
const HUMP_BOT = HUMP_Y + 4;

interface R {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}
function fill(c: CanvasRenderingContext2D, colour: string, rs: R[]): void {
  c.fillStyle = colour;
  for (const r of rs) c.fillRect(r.x, r.y, r.w, r.h);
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

/** The value of the ring (or pocket) a pixel's in, by its middle: its smallest ring, a pocket, or 0 */
function regionAt(x: number, y: number): number {
  const px = x + 0.5;
  const py = y + 0.5;
  for (const p of POCKETS) if (Math.hypot(px - p.x, py - p.y) <= POCKET_R) return POCKET_VALUE;
  for (let i = RINGS.length - 1; i >= 0; i--) if (Math.hypot(px - RINGS[i].x, py - RINGS[i].y) <= RINGS[i].r) return RINGS[i].value;
  return 0;
}

/** Pixels in runs along each row, as rectangles */
function runs(cells: [number, number][]): R[] {
  const out: R[] = [];
  cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [x, y] of cells) {
    const last = out[out.length - 1];
    if (last && last.y === y && last.x + last.w === x) last.w++;
    else out.push({ x, y, w: 1, h: 1 });
  }
  return out;
}

/** The board's fixed pixels, worked out once: each value's band and its neon edge (where the pixel's ring changes) */
const BOARD = (() => {
  const bands = new Map<number, [number, number][]>();
  const edges = new Map<number, [number, number][]>();
  for (let y = BACK; y < BOARD_BOT; y++) {
    for (let x = LEFT; x < RIGHT; x++) {
      const v = regionAt(x, y);
      const n = [regionAt(x - 1, y), regionAt(x + 1, y), regionAt(x, y - 1), regionAt(x, y + 1)];
      // An edge pixel: a neighbour outside it (its ring's own rim, drawn in its neon)
      const into = n.some((u) => u !== v && (u < v || v === POCKET_VALUE));
      const m = into ? edges : bands;
      if (!m.has(v)) m.set(v, []);
      m.get(v)!.push([x, y]);
    }
  }
  return {
    bands: [...bands].map(([v, cells]) => ({ v, rs: runs(cells) })),
    edges: [...edges].map(([v, cells]) => ({ v, rs: runs(cells) })),
  };
})();

/** The cabinet's sides and back, the rails, the lane, the hump, the gutter */
function ramp(c: CanvasRenderingContext2D): void {
  rect(c, BG, 0, 0, W, H);
  rect(c, SIDE, 0, 0, LEFT, H);
  rect(c, SIDE, RIGHT, 0, W - RIGHT, H);
  rect(c, SIDE, 0, 0, W, BACK);
  rect(c, SIDE_DARK, 2, 2, LEFT - 4, H - 4);
  rect(c, SIDE_DARK, RIGHT + 2, 2, W - RIGHT - 4, H - 4);
  // The lane: its boards and the aiming marks
  rect(c, '#120e24', LEFT, HUMP_BOT, RIGHT - LEFT, H - HUMP_BOT);
  for (let x = LEFT + 8; x < RIGHT; x += 8) rect(c, '#171330', x, HUMP_BOT, 1, H - HUMP_BOT);
  for (const k of [-2, -1, 0, 1, 2]) {
    const x = START.x + k * 12;
    rect(c, '#2b4f66', x, 172, 1, 1);
    rect(c, '#2b4f66', x - 1, 173, 3, 1);
  }
  // The hump: lit along its crest
  rect(c, '#1d1840', LEFT, HUMP_TOP, RIGHT - LEFT, HUMP_BOT - HUMP_TOP);
  rect(c, '#2b2458', LEFT, HUMP_Y - 3, RIGHT - LEFT, 4);
  rect(c, '#4a3f8a', LEFT, HUMP_Y - 1, RIGHT - LEFT, 1);
  rect(c, INK, LEFT, HUMP_BOT, RIGHT - LEFT, 1);
  // The gutter
  rect(c, INK, LEFT, BOARD_BOT, RIGHT - LEFT, HUMP_TOP - BOARD_BOT);
  rect(c, '#07060f', LEFT, BOARD_BOT + 1, RIGHT - LEFT, HUMP_TOP - BOARD_BOT - 2);
  // The rails and the back wall, in neon
  rect(c, INK, LEFT - 2, BACK, 1, H - BACK);
  rect(c, INK, RIGHT + 1, BACK, 1, H - BACK);
  rect(c, CYAN, LEFT - 1, BACK, 1, H - BACK);
  rect(c, CYAN, RIGHT, BACK, 1, H - BACK);
  rect(c, INK, LEFT - 2, BACK - 2, RIGHT - LEFT + 4, 1);
  rect(c, PINK, LEFT - 1, BACK - 1, RIGHT - LEFT + 2, 1);
}

/** The board: the bands, the rings' neon (the scored one blinking white), the holes with their pips, the pockets */
function board(c: CanvasRenderingContext2D, s: State, t: number): void {
  const blink = s.flash > 0 && (s.phase === 'drop' || s.phase === 'aim') && Math.floor(t * 10) % 2 === 0;
  for (const b of BOARD.bands) fill(c, FILL[b.v], b.rs);
  for (const e of BOARD.edges) fill(c, blink && e.v === s.lit && s.lit > 0 ? '#ffffff' : NEON[e.v], e.rs);
  for (const r of RINGS) {
    const h = holeOf(r.value, r.x, r.y);
    round(c, INK, h.x, h.y, 3);
    rect(c, '#000000', h.x - 2, h.y - 1, 4, 2);
    // A pip a ten, over the hole
    const n = r.value / 10;
    const x0 = h.x - (n - 1);
    for (let i = 0; i < n; i++) rect(c, NEON[r.value], x0 + i * 2, h.y - 5, 1, 1);
  }
  for (const p of POCKETS) {
    round(c, INK, p.x, p.y, 4);
    rect(c, '#000000', p.x - 2, p.y - 2, 4, 4);
  }
  // A ball in the gutter flashes it
  if (s.flash > 0 && s.lit === 0 && s.scores.length && Math.floor(t * 10) % 2 === 0) rect(c, '#5a1a45', LEFT, BOARD_BOT + 1, RIGHT - LEFT, HUMP_TOP - BOARD_BOT - 2);
}

/** The ball: its shadow on the ramp, itself lifted by its hop (and a little bigger), sinking as it drops */
function ball(c: CanvasRenderingContext2D, s: State): void {
  if (s.phase === 'done') return;
  const x = Math.round(s.x);
  const y = Math.round(s.y);
  if (s.phase === 'drop') {
    if (s.lit === 0 && s.landed === null) return;
    const r = Math.round(BALL_R * (1 - Math.min(1, s.timer / 0.3)));
    if (r < 1) return;
    round(c, INK, x, y, r + 1);
    round(c, BALL_SHADE, x, y, r);
    return;
  }
  const z = Math.max(0, s.z);
  const r = BALL_R + Math.round(z / 6);
  if (z > 0.5) round(c, '#000000', x, y, BALL_R - 1);
  const by = Math.round(s.y - z);
  round(c, INK, x, by, r + 1);
  round(c, BALL_SHADE, x, by, r);
  round(c, BALL, x - 1, by - 1, r - 1);
  rect(c, '#ffffff', x - 2, by - 2, 1, 1);
}

/** The aim's dotted line from the foot of the lane, while a ball waits */
function aim(c: CanvasRenderingContext2D, s: State): void {
  if (s.phase !== 'aim') return;
  const dx = Math.sin(s.aim);
  const dy = -Math.cos(s.aim);
  const tip = s.charging ? (s.power < 0.5 ? GREEN : s.power < 0.8 ? GOLD : PINK) : CYAN;
  for (let i = 0; i < 8; i++) {
    const d = 10 + i * 5;
    const px = Math.round(START.x + dx * d);
    const py = Math.round(START.y + dy * d);
    rect(c, INK, px - 1, py - 1, 3, 3);
    rect(c, i === 7 ? tip : CYAN, px, py, 1, 1);
  }
}

/** The power meter on the right side: its frame always, its fill while the button's held */
function meter(c: CanvasRenderingContext2D, s: State): void {
  const x = RIGHT + 4;
  const y0 = 140;
  const h = 64;
  rect(c, INK, x - 1, y0 - 1, 6, h + 2);
  rect(c, '#1d1840', x, y0, 4, h);
  for (let y = y0 + 8; y < y0 + h; y += 8) rect(c, '#2a2356', x, y, 4, 1);
  if (!s.charging) return;
  const f = Math.round(h * s.power);
  rect(c, s.power < 0.5 ? GREEN : s.power < 0.8 ? GOLD : PINK, x, y0 + h - f, 4, f);
  if (f > 0) rect(c, '#ffffff', x, y0 + h - f, 4, 1);
}

/** The nine balls down the left side: lit still to roll, each rolled one in its score's colour */
function rack(c: CanvasRenderingContext2D, s: State): void {
  for (let i = 0; i < BALLS; i++) {
    const x = 6;
    const y = 204 - i * 7;
    round(c, INK, x, y, 3);
    const done = i < s.scores.length;
    const rolling = i === s.thrown - 1 && !done;
    rect(c, done ? (s.scores[i] ? NEON[s.scores[i]] : '#3b2f7a') : rolling ? '#2a2356' : BALL, x - 2, y - 2, 4, 4);
  }
}

/** The whole ramp, at one pixel a pixel */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  ramp(c);
  board(c, s, t);
  aim(c, s);
  ball(c, s);
  meter(c, s);
  rack(c, s);
}

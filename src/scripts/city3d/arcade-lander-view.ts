/*
 * Moon Hop's drawing (its rules arcade-lander.ts; run by arcade-ui.ts): the whole field at one canvas pixel a game
 * pixel, in [0, W] by [0, H], whole-pixel `fillRect`s only, for the frame to scale up crisp. The 8-bit look: a small
 * fixed palette, chunky sprites with a pixel of ink round them, a dither in the rock. No words and no numbers: the
 * frame shows the score and the hud; the field's own gauges are bars and lamps.
 *
 * Back to front: space, its stars (a few twinkling), a banded planet low in the sky, the wind's dust when there's
 * wind, the jagged ground (a lit rim, a dithered band, dark below), the pads (lights at their ends, their multiplier's
 * ticks under them), the hopper (its sprite turned with it, pixel by pixel, the flame under it while it thrusts), or
 * its pieces after a crash; and up in the corner the fuel bar and the lamp that's green while a touchdown would hold.
 * `t` is seconds, for the twinkle, the flicker and the blink only.
 */
import { H, MAX_V, PAUSE, SAFE_TILT, SAFE_VX, SAFE_VY, W, groundAt, type Pad, type State } from './arcade-lander';

const SPACE = '#05050d';
const INK = '#000000';
const STAR = '#c8f7ff';
const STAR_DIM = '#4a5878';
const ROCK = '#3d3a5c';
const ROCK_DARK = '#232036';
const RIM = '#9a94c8';
const PAD = '#ffd36a';
const TICK = '#7cf4a0';
const SHADE = '#5f9fc0';
const PINK = '#ff3ea5';
const FLAME = '#ff9a3c';
const PLANET = '#3e2f78';
const PLANET_BAND = '#2c2160';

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

/* ---------- The sky ---------- */

function sky(c: CanvasRenderingContext2D, t: number): void {
  rect(c, SPACE, 0, 0, W, H);
  for (let i = 0; i < 44; i++) {
    const x = Math.floor(hash(i, 1) * W);
    const y = Math.floor(hash(i, 2) * 96);
    const k = hash(i, 3);
    if (k < 0.2 && Math.floor(t * 2 + k * 10) % 3 === 0) continue;
    rect(c, k > 0.6 ? STAR : STAR_DIM, x, y, 1, 1);
  }
  // The planet: a disc in bands, its night side dithered
  const px = 128;
  const py = 50;
  const r = 11;
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    rect(c, INK, px - half - 1, py + dy, half * 2 + 3, 1);
  }
  for (let dy = -r + 1; dy <= r - 1; dy++) {
    const half = Math.floor(Math.sqrt((r - 1) * (r - 1) - dy * dy));
    const band = (dy + 20) % 6 < 2;
    rect(c, band ? PLANET_BAND : PLANET, px - half, py + dy, half * 2 + 1, 1);
    for (let dx = half - 3; dx <= half; dx++) if ((dx + dy) % 2 === 0) rect(c, ROCK_DARK, px + dx, py + dy, 1, 1);
  }
  // Its ring, a line across
  rect(c, INK, px - r - 5, py + 1, r * 2 + 11, 3);
  rect(c, STAR_DIM, px - r - 4, py + 2, r * 2 + 9, 1);
}

/** The wind's dust: specks drifting the way it blows */
function dust(c: CanvasRenderingContext2D, s: State, t: number): void {
  if (!s.wind) return;
  const n = Math.round(Math.abs(s.wind) * 3);
  for (let i = 0; i < n; i++) {
    const y = 20 + Math.floor(hash(i, 7) * 70);
    const x = (((Math.floor(hash(i, 8) * W + s.wind * t * 9) % W) + W) % W) | 0;
    rect(c, STAR_DIM, x, y, 2, 1);
  }
}

/* ---------- The ground and the pads ---------- */

function ground(c: CanvasRenderingContext2D, s: State): void {
  for (let x = 0; x < W; x++) {
    const gy = Math.round(groundAt(s, x + 0.5));
    rect(c, INK, x, gy - 1, 1, 1);
    rect(c, RIM, x, gy, 1, 1);
    rect(c, ROCK, x, gy + 1, 1, 5);
    for (let y = gy + 2 + (x % 2); y < gy + 6; y += 2) rect(c, ROCK_DARK, x, y, 1, 1);
    rect(c, ROCK_DARK, x, gy + 6, 1, H - gy - 6);
    // Specks in the deep rock, fixed to the ground
    const k = hash(x, 11);
    if (k < 0.18) rect(c, ROCK, x, gy + 9 + Math.floor(hash(x, 12) * (H - gy)), 1, 1);
  }
}

function pad(c: CanvasRenderingContext2D, s: State, p: Pad, t: number): void {
  const w = p.x1 - p.x0 + 1;
  rect(c, INK, p.x0 - 1, p.y - 1, w + 2, 4);
  rect(c, PAD, p.x0, p.y, w, 2);
  // The lights at its ends (fast when it's the pad just landed on)
  const fast = s.phase === 'landed' && s.lastMult === p.mult && padUnder(s) === p;
  const on = Math.floor(t * (fast ? 8 : 2) + p.x0) % 2 === 0;
  rect(c, INK, p.x0 - 1, p.y - 3, 3, 3);
  rect(c, INK, p.x1 - 1, p.y - 3, 3, 3);
  rect(c, on ? TICK : ROCK, p.x0, p.y - 2, 1, 1);
  rect(c, on ? TICK : ROCK, p.x1, p.y - 2, 1, 1);
  // Its multiplier's ticks underneath: one, two or five bars
  const tw = p.mult * 2 - 1;
  const tx = Math.round((p.x0 + p.x1 + 1) / 2 - tw / 2);
  rect(c, INK, tx - 1, p.y + 3, tw + 2, 5);
  for (let i = 0; i < p.mult; i++) rect(c, fast && !on ? PAD : TICK, tx + i * 2, p.y + 4, 1, 3);
}
const padUnder = (s: State) => s.pads.find((p) => s.x >= p.x0 && s.x <= p.x1) ?? null;

/* ---------- The hopper ---------- */

/**
 * The hopper, 9 by 10, its middle at column 4, row 5 (k ink, w hull, s shade, g glass, f its gold band): drawn turned with it by
 * sampling, so the pixels stay square
 */
const HOPPER = [
  '...kkk...',
  '..kwwwk..',
  '.kwgggwk.',
  '.kwggwsk.',
  'kwwwwwssk',
  'kfffffffk',
  'kwsswsssk',
  '.sk...ks.',
  '.s.....s.',
  'ww.....ww',
];
/** The flame under it, rows 10 on (two looks for the flicker; f hot, o orange) */
const FLAMES = [
  ['...kfk...', '..kfofk..', '..kofok..', '...kok...', '....k....'],
  ['...kfk...', '...kfk...', '..kofok..', '..koook..', '...kok...', '....k....'],
];
const COLOURS: Record<string, string> = { k: INK, w: STAR, s: SHADE, g: PINK, f: PAD, o: FLAME };

function hopper(c: CanvasRenderingContext2D, s: State, t: number): void {
  const flame = s.thrust ? FLAMES[Math.floor(t * 20) % 2] : null;
  const cs = Math.cos(s.angle);
  const sn = Math.sin(s.angle);
  const x0 = Math.floor(s.x) - 10;
  const y0 = Math.floor(s.y) - 10;
  for (let py = y0; py < y0 + 22; py++) {
    for (let px = x0; px < x0 + 21; px++) {
      const dx = px + 0.5 - s.x;
      const dy = py + 0.5 - s.y;
      const lx = dx * cs + dy * sn;
      const ly = -dx * sn + dy * cs;
      const col = Math.floor(lx + 4.5);
      const row = Math.floor(ly + 5.5);
      if (col < 0 || col > 8 || row < 0) continue;
      const ch = row < HOPPER.length ? HOPPER[row][col] : flame?.[row - HOPPER.length]?.[col];
      if (!ch || ch === '.') continue;
      rect(c, COLOURS[ch], px, py, 1, 1);
    }
  }
}

/** After a crash: the pieces flying from where it hit, and a flash at first */
function wreck(c: CanvasRenderingContext2D, s: State, t: number): void {
  const k = Math.min(s.since, PAUSE);
  const gy = groundAt(s, s.x);
  if (k < 0.25) {
    const r = Math.round(2 + k * 16);
    rect(c, FLAME, Math.round(s.x) - r, Math.round(s.y) - r, r * 2 + 1, r * 2 + 1);
    rect(c, PAD, Math.round(s.x) - 2, Math.round(s.y) - 2, 5, 5);
  }
  for (let i = 0; i < 10; i++) {
    const a = hash(i, 21) * Math.PI - Math.PI;
    const v = 18 + hash(i, 22) * 30;
    const x = Math.round(s.x + Math.cos(a) * v * k);
    const y = Math.round(Math.min(gy + 2, s.y + Math.sin(a) * v * k + 20 * k * k));
    if (k > PAUSE * 0.7 && Math.floor(t * 12 + i) % 2) continue;
    rect(c, INK, x - 1, y - 1, 3, 3);
    rect(c, i % 3 === 0 ? PINK : i % 3 === 1 ? STAR : SHADE, x, y, i % 2 ? 1 : 2, 1);
  }
}

/* ---------- The gauges: the fuel bar and the touchdown lamp ---------- */

function gauges(c: CanvasRenderingContext2D, s: State, t: number): void {
  const full = 30;
  const n = s.fuelStart > 0 ? Math.ceil((s.fuel / s.fuelStart) * full) : 0;
  const low = s.fuel < s.fuelStart * 0.25;
  rect(c, INK, 3, 3, full + 4, 6);
  rect(c, STAR_DIM, 4, 4, full + 2, 4);
  rect(c, INK, 5, 5, full, 2);
  if (!low || Math.floor(t * 4) % 2) rect(c, low ? PINK : TICK, 5, 5, n, 2);
  // Green while a touchdown now would hold, pink while it wouldn't
  if (s.phase !== 'fly') return;
  const soft = s.vy <= SAFE_VY && Math.abs(s.vx) <= SAFE_VX && Math.abs(s.angle) <= SAFE_TILT;
  rect(c, INK, full + 9, 3, 6, 6);
  rect(c, soft ? TICK : PINK, full + 10, 4, 4, 4);
  // A speed tick under it: how fast it's falling, against the safe line
  const fall = Math.max(0, Math.min(1, s.vy / (MAX_V / 2)));
  rect(c, INK, full + 16, 3, 3, 14);
  rect(c, soft ? TICK : PINK, full + 17, 4, 1, Math.max(1, Math.round(fall * 12)));
  rect(c, PAD, full + 16, 4 + Math.round((SAFE_VY / (MAX_V / 2)) * 12), 3, 1);
}

export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  sky(c, t);
  dust(c, s, t);
  ground(c, s);
  for (const p of s.pads) pad(c, s, p, t);
  if (s.phase === 'crashed') wreck(c, s, t);
  else hopper(c, s, t);
  gauges(c, s, t);
  // (a pixel of the field's floor, so the ground's dark always reaches it)
  rect(c, ROCK_DARK, 0, H - 1, W, 1);
}

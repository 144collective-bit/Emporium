/*
 * Trench Dash's drawing (its rules: arcade-dash.ts): the whole field at one pixel a pixel, `fillRect()` in whole
 * pixels only, for arcade-ui.ts to scale up crisp and put the score over. Pixel art in the PulseChain neon: the dark
 * street with its lane dashes going by, the kerbs lit cyan and magenta, the pavements with their shops' fronts as
 * blocks of colour (no words, nothing on a sign), the made-up traffic seen from above with an ink edge, the coins
 * turning, and the scooter in magenta and cyan, with a flash and a spin when it's touched.
 */
import { H, HUES, LANE_W, LANES, PLAYER_H, PLAYER_W, PLAYER_Y, ROAD_END, ROAD_X, W, laneX, type State, type Vehicle } from './arcade-dash';

const STREET = '#14121c';
const DASH = '#4a4166';
const KERB_L = ['#00eaff', '#0a8fa3'];
const KERB_R = ['#ff3ea5', '#a3246c'];
const PAVE = '#2a2538';
const JOINT = '#211d2d';
const GAP = '#0f0d16';
const INK = '#120c1c';
const GLASS = '#24304a';
const GLINT = '#7fd8ff';
const TAIL = '#ff4d6d';
/** The traffic's colours (`Vehicle.hue`) */
const BODY = ['#9a7cff', '#ffd36a', '#7cf4a0', '#ff8a3d', '#4fa8ff', '#e8e4f0', '#ff5a8a', '#3ddbd9'];
/** The shops: their fronts, their awnings' neon, their windows lit */
const FRONT = ['#2b1d3d', '#1d2b3d', '#3d1d2b', '#22303a', '#2e2440'];
const NEON = ['#ff3ea5', '#00eaff', '#ffd36a', '#9a7cff', '#7cf4a0'];
const LIT = ['#6e2a5c', '#1f5a6e', '#6e5a24', '#4a3a7a', '#2a6e4a'];

/** A colour darker by `k` (0 black, 1 the same) */
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
const INKS = BODY.map((b) => shade(b, 0.42));
const ROOFS = BODY.map((b) => shade(b, 0.78));

const hash = (j: number, side: number) => (Math.imul(j, 73856093) ^ Math.imul(side + 1, 19349663)) >>> 0;

function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}

/** The pavements and their shops, `od` the street gone by, whole pixels */
function pavements(c: CanvasRenderingContext2D, od: number) {
  const P = 40;
  for (const side of [0, 1]) {
    const x0 = side ? ROAD_END + 2 : 0;
    const pw = ROAD_X - 2;
    rect(c, PAVE, x0, 0, pw, H);
    // Paving joints going by
    for (let y = (od % 12) - 12; y < H; y += 12) rect(c, JOINT, x0, y, pw, 1);
    // The shop fronts: a block of colour, a lit window, the awning's neon along the street side
    const fx = side ? x0 + pw - 9 : x0;
    for (let j = Math.floor(od / P) - 1; j <= Math.ceil((H + od) / P); j++) {
      const top = H - (j + 1) * P + od;
      const k = hash(j, side);
      rect(c, GAP, fx, top, 9, P);
      if (k % 7 === 0) continue; // an alley between
      rect(c, FRONT[k % FRONT.length], fx, top + 1, 9, P - 2);
      const lit = LIT[(k >> 3) % LIT.length];
      const wx = fx + 2;
      rect(c, lit, wx, top + 5, 5, P - 12);
      rect(c, shade('#ffffff', 0.12 + ((k >> 6) % 3) * 0.04), wx + (side ? 3 : 1), top + 7, 1, P - 18);
      rect(c, GAP, wx + 1, top + 5 + ((k >> 9) % (P - 20)), 3, 4); // the door
      rect(c, NEON[(k >> 12) % NEON.length], side ? fx : fx + 8, top + 3, 1, P - 6);
    }
    // Lamps at the kerb
    const lx = side ? x0 + 1 : x0 + pw - 3;
    for (let y = (od % 72) - 72; y < H; y += 72) {
      rect(c, '#5a4a26', lx - 1, y - 1, 4, 4);
      rect(c, '#fff3b0', lx, y, 2, 2);
    }
  }
}

/** The street: its dark, the lane dashes going by, the kerbs lit */
function street(c: CanvasRenderingContext2D, od: number) {
  rect(c, STREET, ROAD_X, 0, ROAD_END - ROAD_X, H);
  for (let l = 1; l < LANES; l++) for (let y = (od % 24) - 24; y < H; y += 24) rect(c, DASH, ROAD_X + LANE_W * l - 1, y, 2, 10);
  for (let y = (od % 8) - 8; y < H; y += 8) {
    rect(c, KERB_L[0], ROAD_X - 2, y, 2, 6);
    rect(c, KERB_L[1], ROAD_X - 2, y + 6, 2, 2);
    rect(c, KERB_R[0], ROAD_END, y, 2, 6);
    rect(c, KERB_R[1], ROAD_END, y + 6, 2, 2);
  }
}

/** One of the traffic from above, its front up the street: an ink edge, its colour, glass, its roof, its tail lights */
function vehicle(c: CanvasRenderingContext2D, v: Vehicle) {
  const { w, h } = v;
  const x = Math.round(laneX(v.lane) - w / 2);
  const y = Math.round(v.y - h / 2);
  const hue = v.hue % HUES;
  rect(c, INKS[hue], x, y, w, h);
  rect(c, BODY[hue], x + 1, y + 1, w - 2, h - 2);
  // Wheels peeping out at the sides
  for (const wy of [3, h - 6]) {
    rect(c, INK, x - 1, y + wy, 1, 3);
    rect(c, INK, x + w, y + wy, 1, 3);
  }
  if (v.kind === 'bus') {
    rect(c, GLASS, x + 2, y + 2, w - 4, 3);
    rect(c, GLINT, x + 3, y + 2, 2, 1);
    rect(c, ROOFS[hue], x + 2, y + 6, w - 4, h - 9);
    // The windows down both sides
    for (let wy = y + 7; wy < y + h - 5; wy += 4) {
      rect(c, GLASS, x + 1, wy, 1, 3);
      rect(c, GLASS, x + w - 2, wy, 1, 3);
    }
    rect(c, '#c9c4d8', x + 4, y + 11, w - 8, 5);
    rect(c, '#c9c4d8', x + 4, y + h - 17, w - 8, 5);
    rect(c, INKS[hue], x + 5, y + 12, w - 10, 1);
    rect(c, INKS[hue], x + 5, y + h - 16, w - 10, 1);
  } else if (v.kind === 'van') {
    rect(c, GLASS, x + 2, y + 3, w - 4, 3);
    rect(c, GLINT, x + 3, y + 3, 2, 1);
    rect(c, ROOFS[hue], x + 2, y + 7, w - 4, h - 11);
    rect(c, BODY[hue], x + 2, y + 13, w - 4, 1);
    rect(c, INKS[hue], x + w / 2, y + h - 4, 1, 3);
  } else {
    rect(c, GLASS, x + 2, y + 4, w - 4, 3);
    rect(c, GLINT, x + 3, y + 4, 2, 1);
    rect(c, ROOFS[hue], x + 2, y + 7, w - 4, h - 13);
    rect(c, GLASS, x + 2, y + h - 6, w - 4, 2);
    if (v.kind === 'cab') rect(c, '#fff3b0', x + w / 2 - 2, y + 9, 4, 2);
  }
  rect(c, TAIL, x + 1, y + h - 2, 2, 1);
  rect(c, TAIL, x + w - 3, y + h - 2, 2, 1);
}

/** A coin turning: full face, edge-on and back (its frame from the time and where it is) */
function coin(c: CanvasRenderingContext2D, cx: number, cy: number, t: number) {
  const f = Math.floor(t * 8 + cy / 10) & 3;
  const w = [6, 4, 2, 4][f];
  const x = cx - w / 2;
  const y = Math.round(cy) - 3;
  rect(c, '#9a6a10', x, y + 1, w, 4);
  if (w === 6) rect(c, '#9a6a10', x + 1, y, 4, 6);
  else rect(c, '#9a6a10', x, y, w, 6);
  rect(c, '#ffd36a', x + 1, y + 1, Math.max(1, w - 2), 4);
  if (w > 2) rect(c, '#fff3b0', x + 1, y + 1, 1, 2);
}

/** The scooter from above, its front up: `k` ink, `w` tyres, `m`/`M` magenta, `c` cyan, `v` visor, `g` shine, lights */
const SCOOTER = [
  '...yy...',
  '..kwwk..',
  '..kwwk..',
  'cckmmkcc',
  '..kmmk..',
  '.kvvvvk.',
  '.kcccck.',
  '.kcggck.',
  '.kcccck.',
  'ckmmmmkc',
  'ckmMMmkc',
  '..kmmk..',
  '..kwwk..',
  '...rr...',
];
const PAINT: Record<string, string> = { k: INK, w: '#2b2733', m: '#ff3ea5', M: '#b0206e', c: '#00eaff', v: '#14121c', g: '#bff8ff', y: '#fff3b0', r: TAIL };

/** The scooter centred on (cx, cy): turned a quarter `q` times (its spin), leaning `lean` pixels at the front */
function scooter(c: CanvasRenderingContext2D, cx: number, cy: number, q: number, lean: number) {
  const sw = PLAYER_W;
  const sh = PLAYER_H;
  const turned = q & 1;
  const x0 = cx - (turned ? sh : sw) / 2;
  const y0 = cy - (turned ? sw : sh) / 2;
  for (let j = 0; j < sh; j++)
    for (let i = 0; i < sw; i++) {
      const p = PAINT[SCOOTER[j][i]];
      if (!p) continue;
      // Where (i, j) goes once turned: a quarter clockwise each time
      let [x, y] = [i, j];
      if ((q & 3) === 1) [x, y] = [sh - 1 - j, i];
      else if ((q & 3) === 2) [x, y] = [sw - 1 - i, sh - 1 - j];
      else if ((q & 3) === 3) [x, y] = [j, sw - 1 - i];
      else if (j < 5) x += lean;
      rect(c, p, x0 + x, y0 + y, 1, 1);
    }
}

/** The whole field, at one pixel a pixel in [0, W] × [0, H]; `t` the time in seconds (the coins' turn, the flash's blink) */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  const od = Math.floor(s.dist);
  rect(c, GAP, 0, 0, W, H);
  pavements(c, od);
  street(c, od);
  for (const k of s.coins) coin(c, laneX(k.lane), k.y, t);
  for (const v of s.vehicles) vehicle(c, v);
  // Coins just grabbed: a little burst
  for (const p of s.pops) {
    const r = 2 + Math.floor(p.age * 24);
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) rect(c, p.age < 0.2 ? '#fff3b0' : '#ffd36a', x + dx, y + dy, 1, 1);
  }
  // The scooter: its glow underneath, then it, leaning into a lane change; touched, it spins and blinks
  const cx = Math.round(s.x);
  const cy = PLAYER_Y + Math.round(s.drift);
  const to = laneX(s.lane);
  const lean = s.hit || Math.abs(to - s.x) < 1 ? 0 : Math.sign(to - s.x);
  const blink = s.hit && s.hitT < 0.5 && Math.floor(t * 16) % 2 === 0;
  if (!blink) {
    if (!s.hit) rect(c, '#123a4a', cx - 5, cy - 6, 10, 13);
    scooter(c, cx, cy, s.hit ? Math.floor(s.spin * 4) : 0, lean);
  }
  // The flash of a touch
  if (s.hit && s.hitT < 0.35) {
    c.globalAlpha = 0.55 * (1 - s.hitT / 0.35);
    rect(c, '#ffffff', 0, 0, W, H);
    c.globalAlpha = 1;
  }
}

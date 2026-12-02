/*
 * Sky Stack's drawing (the rules are arcade-stack.ts): the whole field at one canvas pixel a field pixel, in whole
 * pixels with `fillRect` only, for arcade-ui.ts to scale up crisp. No words or numbers (the frame draws the score).
 *
 * A night sky in bands with a glow low down that fades as the tower climbs, seeded stars twinkling and a blimp now
 * and then; low rooftops and the street under the plinth; the floors in PulseChain neon tones with 1px ink edges and
 * their windows lit by each floor's pattern; the slab sliding; the cut-offs falling; a white flash on a perfect.
 */
import { FLOOR_H, GROUND, H, W, floorY, screenY, top, type Floor, type State } from './arcade-stack';

/** The floors' neon tones, each with its ink (edges) and its dark (unlit windows) */
const TONE = ['#00eaff', '#ff3ea5', '#ffd36a', '#7cf4a0', '#9a7cff'];
const INK = ['#006a80', '#7a1150', '#8a6520', '#2a7a4a', '#45309a'];
const DARK = ['#00434f', '#4d0a33', '#5a4012', '#184d2e', '#2c1f63'];
const LIP = ['#9af6ff', '#ff9ccd', '#ffeab0', '#c4fad3', '#c9b8ff'];
const LIT = '#fff6c8';
const PLINTH = '#2c2550';
const PLINTH_INK = '#140f2a';
const STREET = '#120e24';
const KERB = '#2a2348';
const ROOF = '#161130';
const ROOF_LIT = '#3a2f6a';

/** The sky's bands, top to bottom: deep at the top, #0b0918 through the middle, a violet glow over the street */
const SKY_TOP = [5, 4, 12];
const SKY_MID = [11, 9, 24];
const SKY_LOW = [34, 18, 62];
const BANDS = 9;

const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;

function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number) {
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  const x1 = Math.round(x + w);
  const y1 = Math.round(y + h);
  if (x1 <= x0 || y1 <= y0) return;
  c.fillStyle = colour;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
}

function sky(c: CanvasRenderingContext2D, s: State, t: number) {
  // The glow over the street fades out as the view lifts
  const glow = Math.max(0, 1 - s.cam / 260);
  const band = Math.ceil(H / BANDS);
  for (let i = 0; i < BANDS; i++) {
    const k = i / (BANDS - 1);
    const base = k < 0.5 ? mix(SKY_TOP, SKY_MID, k * 2) : mix(SKY_MID, SKY_LOW, (k - 0.5) * 2 * glow);
    rect(c, base, 0, i * band, W, band);
  }
  // The stars, scrolling down slowly as the tower climbs (wrapping round)
  const drift = Math.floor(s.cam * 0.25);
  for (const st of s.stars) {
    const y = (((st.y + drift) % H) + H) % H;
    // Fainter low down, where the glow is
    if (y > H - GROUND - 40 * glow) continue;
    const on = Math.sin(t * 1.7 + st.tw) > -0.2;
    if (st.big) {
      rect(c, on ? '#ffffff' : '#9aa0d0', st.x, y, 1, 1);
      if (on) {
        rect(c, '#7a7fb8', st.x - 1, y, 1, 1);
        rect(c, '#7a7fb8', st.x + 1, y, 1, 1);
        rect(c, '#7a7fb8', st.x, y - 1, 1, 1);
        rect(c, '#7a7fb8', st.x, y + 1, 1, 1);
      }
    } else rect(c, on ? '#c8ccf0' : '#4a4c78', st.x, y, 1, 1);
  }
  if (!s.blimp.away) blimp(c, s.blimp.x, s.blimp.y, s.blimp.dir, t);
}

/** The blimp: a plain pixel envelope, fins at its tail, a gondola, a blinking light; nothing written on it */
function blimp(c: CanvasRenderingContext2D, bx: number, by: number, dir: 1 | -1, t: number) {
  const x = Math.round(bx);
  const y = Math.round(by);
  const rows = [10, 14, 18, 18, 18, 14, 10];
  rows.forEach((w, i) => {
    rect(c, '#1c1638', x - w / 2 - 1, y + i, w + 2, 1);
    rect(c, i < 2 ? '#5d5296' : i < 5 ? '#433a74' : '#30295a', x - w / 2, y + i, w, 1);
  });
  // A neon band round its middle
  rect(c, '#00eaff', x - 8, y + 3, 16, 1);
  // Fins at the tail
  const tail = x - dir * 10;
  rect(c, '#30295a', dir === 1 ? tail - 2 : tail, y - 1, 3, 3);
  rect(c, '#30295a', dir === 1 ? tail - 2 : tail, y + 5, 3, 3);
  // The gondola and its light
  rect(c, '#1c1638', x - 3, y + 7, 6, 2);
  rect(c, '#ffd36a', x - 2, y + 7, 1, 1);
  rect(c, '#ffd36a', x + 1, y + 7, 1, 1);
  if (Math.sin(t * 4) > 0.3) rect(c, '#ff3ea5', x + dir * 9, y + 2, 1, 1);
}

/** The low rooftops and the street, under and behind the plinth */
function street(c: CanvasRenderingContext2D, s: State) {
  const ground = screenY(s.cam, 0);
  if (ground - 30 > H) return;
  s.roofs.forEach((h, i) => {
    const x = i * 8;
    rect(c, ROOF, x, ground - h, 8, h);
    // A dim window or two, fixed by the column
    if (h > 10 && i % 3 !== 1) rect(c, ROOF_LIT, x + 2 + (i % 2) * 3, ground - h + 4, 2, 2);
    if (h > 16 && i % 2 === 0) rect(c, ROOF_LIT, x + 4, ground - h + 10, 2, 2);
  });
  rect(c, KERB, 0, ground, W, 2);
  rect(c, STREET, 0, ground + 2, W, GROUND + 4);
  // The street's lane marks, dashes
  for (let x = 4; x < W; x += 16) rect(c, '#3a3260', x, ground + 12, 8, 1);
}

/** A floor (or the slab, or a cut-off) at the tower's height `y` */
function floor(c: CanvasRenderingContext2D, f: Floor, sy: number, plinth = false) {
  const x = Math.round(f.x);
  const y = Math.round(sy);
  if (y > H || y + FLOOR_H < 0 || f.w <= 0) return;
  const body = plinth ? PLINTH : TONE[f.tone];
  const ink = plinth ? PLINTH_INK : INK[f.tone];
  rect(c, body, x, y, f.w, FLOOR_H);
  // A lighter lip along its top
  rect(c, plinth ? '#3d3468' : LIP[f.tone], x + 1, y + 1, f.w - 2, 1);
  // Ink edges
  rect(c, ink, x, y, f.w, 1);
  rect(c, ink, x, y + FLOOR_H - 1, f.w, 1);
  rect(c, ink, x, y, 1, FLOOR_H);
  rect(c, ink, x + f.w - 1, y, 1, FLOOR_H);
  // The windows: a 2x3 pane every 6 pixels on the field's own grid, lit by the floor's pattern
  const first = Math.ceil((x + 2) / 6);
  for (let k = first; k * 6 + 1 + 2 <= x + f.w - 2; k++) {
    const wx = k * 6 + 1;
    const lit = plinth ? k % 2 === 0 : ((f.win >>> (k % 32)) & 1) === 1;
    rect(c, lit ? LIT : plinth ? PLINTH_INK : DARK[f.tone], wx, y + 3, 2, 3);
  }
}

export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  c.imageSmoothingEnabled = false;
  sky(c, s, t);
  street(c, s);
  // The tower, bumping down a pixel as a floor lands
  const bump = s.bump > 0 ? 1 : 0;
  const cam = Math.round(s.cam) - bump;
  s.floors.forEach((f, i) => {
    const y = screenY(cam, floorY(i + 1));
    floor(c, f, y, i === 0);
  });
  // The slab sliding over the top, unless it's been lost
  if (!s.lost) floor(c, s.slab, screenY(cam, floorY(s.floors.length + 1)));
  // The cut-offs falling
  for (const cut of s.cuts) floor(c, cut, screenY(cam, cut.y + FLOOR_H));
  // A perfect's flash: the new top white, then outlined, with sparks flying off its corners
  if (s.flash > 0 && s.floors.length > 1) {
    const f = top(s);
    const y = Math.round(screenY(cam, floorY(s.floors.length)));
    if (s.flash > 0.3) rect(c, '#ffffff', f.x, y, f.w, FLOOR_H);
    else {
      rect(c, '#ffffff', f.x - 1, y - 1, f.w + 2, 1);
      rect(c, '#ffffff', f.x - 1, y + FLOOR_H, f.w + 2, 1);
      rect(c, '#ffffff', f.x - 1, y, 1, FLOOR_H);
      rect(c, '#ffffff', f.x + f.w, y, 1, FLOOR_H);
    }
    const d = Math.round((0.4 - s.flash) * 40);
    for (const [sx, sy, dx, dy] of [
      [f.x, y, -1, -1],
      [f.x + f.w, y, 1, -1],
      [f.x, y + FLOOR_H, -1, 1],
      [f.x + f.w, y + FLOOR_H, 1, 1],
    ])
      rect(c, '#fff6c8', sx + dx * d, sy + dy * Math.round(d / 2), 1, 1);
  }
}

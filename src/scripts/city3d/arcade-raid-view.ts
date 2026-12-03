/*
 * Star Lanes' drawing (its rules arcade-raid.ts; run by arcade-ui.ts): the whole field at one canvas pixel a game
 * pixel, in [0, W] by [0, H], whole pixels and `fillRect` only, for the frame to scale up crisp. The 8-bit look: a
 * small fixed palette (`PAL`, eleven colours), chunky sprites drawn from rows of letters (`SHIP`, `RAIDER`). A
 * starfield drifting down behind five lanes marked by dashed rails, the bottom row and its pads (the ship's lit), the
 * raiders as neon shapes (a pink diamond, a gold shell that cracks when hit and flashes white, a green bow that flaps),
 * your little cyan ship, its bolts, the bursts. A wave's coming shows as chevrons blinking at the top of the lanes; a
 * life lost flashes the bottom row. No text and no numbers: the frame draws the score and the lives itself. `t` is
 * seconds, for the blinks only (the drift follows the run's own clock).
 */
import { BURST_TIME, H, LANES, LANE_W, LANE_X0, REACH, SHIP_Y, W, laneX, type Kind, type Raider, type State } from './arcade-raid';

/** The palette: every colour the field uses */
const PAL = {
  bg: '#07061a',
  deep: '#120e2e',
  rail: '#2b2152',
  dim: '#4c5a86',
  white: '#ffffff',
  cyan: '#00eaff',
  cyanDk: '#0b4a63',
  pink: '#ff3ea5',
  gold: '#ffd36a',
  green: '#7cf4a0',
  violet: '#9a7cff',
} as const;
type Tint = keyof typeof PAL;

/** A sprite's letters to the palette ('.' clear) */
const KEY: Record<string, Tint> = { w: 'white', c: 'cyan', d: 'cyanDk', p: 'pink', g: 'gold', v: 'violet', e: 'green' };

const SHIP = [
  '.....w.....',
  '....cwc....',
  '....ccc....',
  '...ccvcc...',
  '..ccvvvcc..',
  '.cc.vvv.cc.',
  'cc..ccc..cc',
  'c...d.d...c',
];
const FLAME = ['....p.p....', '.....g.....'];
const RAIDER: Record<Kind, string[][]> = {
  plain: [
    ['....p....', '...ppp...', '..pp.pp..', '.pp.w.pp.', '.pp.w.pp.', '..pp.pp..', '...ppp...', '....p....'],
    ['....p....', '...ppp...', '..ppppp..', '.pp.w.pp.', '.pp.w.pp.', '..ppppp..', '...ppp...', '....p....'],
  ],
  armour: [
    ['.ggggggg.', 'gg.....gg', 'g.vvvvv.g', 'g.v.w.v.g', 'g.v.w.v.g', 'g.vvvvv.g', 'gg.....gg', '.ggggggg.'],
    // (cracked: its first hit taken)
    ['.gg..ggg.', 'g......gg', 'g.vvvv..g', '..v.w.v.g', 'g.v.w.v..', 'g..vvvv.g', 'gg......g', '.ggg..gg.'],
  ],
  hopper: [
    ['e.......e', 'ee.....ee', 'eee...eee', '.eewwwee.', '.eewwwee.', 'eee...eee', 'ee.....ee', 'e.......e'],
    ['.........', 'e.......e', 'eee...eee', 'eeewwweee', 'eeewwweee', 'eee...eee', 'e.......e', '.........'],
  ],
};
const COLOUR: Record<Kind, Tint> = { plain: 'pink', armour: 'gold', hopper: 'green' };

function rect(c: CanvasRenderingContext2D, tint: Tint, x: number, y: number, w: number, h: number): void {
  c.fillStyle = PAL[tint];
  c.fillRect(x, y, w, h);
}

/** A sprite's rows at its top-left, runs of a letter drawn as one; `only` draws every lit pixel in one tint */
function sprite(c: CanvasRenderingContext2D, rows: string[], x0: number, y0: number, only?: Tint): void {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch !== '.') rect(c, only ?? KEY[ch], x0 + x, y0 + y, end - x, 1);
      x = end;
    }
  }
}

/** The stars: fixed places (a little hash), three layers drifting down at their own pace */
const STARS = Array.from({ length: 42 }, (_, i) => {
  const h = Math.imul(i + 1, 2654435761) >>> 0;
  const g = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return { x: h % W, y: g % H, layer: i % 3 };
});
const DRIFT = [6, 12, 22];

function field(c: CanvasRenderingContext2D, s: State, t: number): void {
  rect(c, 'bg', 0, 0, W, H);
  // The margins either side of the lanes
  rect(c, 'deep', 0, 0, LANE_X0, H);
  rect(c, 'deep', LANE_X0 + LANES * LANE_W, 0, W - LANE_X0 - LANES * LANE_W, H);
  for (const st of STARS) {
    const y = Math.floor((st.y + s.t * DRIFT[st.layer]) % H);
    const twinkle = st.layer === 2 && Math.floor(t * 3 + st.x) % 5 === 0;
    rect(c, st.layer === 2 ? (twinkle ? 'cyan' : 'white') : st.layer === 1 ? 'dim' : 'rail', st.x, y, 1, 1);
  }
  // The lanes' rails: dashed, drifting down
  const off = Math.floor(s.t * 30) % 8;
  for (let i = 0; i <= LANES; i++) {
    const x = LANE_X0 + i * LANE_W;
    const outer = i === 0 || i === LANES;
    if (outer) rect(c, 'rail', x - 1, 0, 1, H);
    for (let y = -8 + off; y < REACH + 4; y += 8) {
      const y0 = Math.max(0, y);
      const y1 = Math.min(y + 4, REACH + 4);
      if (y1 > y0) rect(c, outer ? 'violet' : 'rail', x - (outer ? 0 : 1), y0, 1, y1 - y0);
    }
  }
  // The bottom row: a line across the lanes, flashing when a raider's got through; a pad under each lane
  const hurt = s.hurt > 0 && Math.floor(t * 12) % 2 === 0;
  const lineY = REACH + 4;
  rect(c, hurt ? 'pink' : 'violet', LANE_X0, lineY, LANES * LANE_W, 1);
  for (let i = 0; i < LANES; i++) {
    const x = LANE_X0 + i * LANE_W + 3;
    rect(c, i === s.lane ? 'cyanDk' : 'deep', x, lineY + 2, LANE_W - 6, H - lineY - 3);
    rect(c, i === s.lane ? 'cyan' : 'rail', x, H - 2, LANE_W - 6, 1);
  }
  // A wave on its way: chevrons blinking at the top of the lanes
  if (s.pause > 0 && Math.floor(t * 4) % 2 === 0) {
    for (let i = 0; i < LANES; i++) {
      const x = Math.round(laneX(i));
      for (let k = 0; k < 3; k++) {
        rect(c, 'pink', x - 3 + k, 3 + k, 1, 1);
        rect(c, 'pink', x + 2 - k, 3 + k, 1, 1);
      }
    }
  }
}

function raider(c: CanvasRenderingContext2D, r: Raider, t: number): void {
  const x0 = Math.round(r.x) - 4;
  const y0 = Math.round(r.y) - 4;
  const frames = RAIDER[r.kind];
  const frame = r.kind === 'armour' ? (r.hp < 2 ? frames[1] : frames[0]) : frames[Math.floor(t * 4 + r.lane) % 2];
  if (r.flash > 0) return sprite(c, frame, x0, y0, 'white');
  sprite(c, frame, x0, y0);
}

function burst(c: CanvasRenderingContext2D, b: State['bursts'][number]): void {
  const k = b.t / BURST_TIME;
  const r = Math.round(2 + k * (b.low ? 11 : 8));
  const tint: Tint = k < 0.25 ? 'white' : b.low ? 'pink' : COLOUR[b.kind];
  const cx = Math.round(b.x);
  const cy = Math.round(b.y);
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    const px = cx + Math.round(Math.cos(ang) * r);
    const py = cy + Math.round(Math.sin(ang) * r);
    const sz = k < 0.5 ? 2 : 1;
    rect(c, tint, px - (sz >> 1), py - (sz >> 1), sz, sz);
  }
  if (k < 0.3) rect(c, 'white', cx - 1, cy - 1, 2, 2);
}

function ship(c: CanvasRenderingContext2D, s: State, t: number): void {
  const x0 = Math.round(s.x) - 5;
  const y0 = SHIP_Y - 4;
  if (s.over) return sprite(c, SHIP, x0, y0, 'rail');
  sprite(c, SHIP, x0, y0);
  sprite(c, [FLAME[Math.floor(t * 12) % 2]], x0, y0 + 8);
}

/** The whole field, at one pixel a pixel */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  field(c, s, t);
  for (const b of s.bolts) {
    const x = Math.round(b.x);
    const y = Math.round(b.y);
    rect(c, 'cyan', x - 1, y - 3, 2, 6);
    rect(c, 'white', x - 1, y - 3, 2, 2);
  }
  for (const r of s.raiders) raider(c, r, t);
  for (const b of s.bursts) burst(c, b);
  ship(c, s, t);
}

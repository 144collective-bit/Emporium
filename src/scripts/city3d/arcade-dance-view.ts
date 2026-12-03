/*
 * The Dance Floor's drawing (the rules are arcade-dance.ts): a tall strip the frame lays over the 3D view, where Degen
 * dances behind it, so it clears to transparent and draws only the lanes, the arrows and their effects, at one canvas
 * pixel a field pixel, whole pixels with `fillRect` and `clearRect` only. No words or numbers (the frame draws the
 * score).
 *
 * Four lane tracks, faint, with a line across them every bar; the target row of hollow arrows near the top, pulsing on
 * the beat and lit while a lane's key is down; the arrows climbing to it as pixel arrows in the lanes' colours with 1px
 * ink edges (a missed one goes grey and slides on past); a burst at the line on each hit, bigger the better the judge,
 * a red flicker on a miss; the life bar up the right side, the multiplier's pips under it. When the run ends the
 * arrows stop where they are.
 */
import { ARROW, BURST, H, LANE_W, SPEED, TARGET_Y, W, arrowY, laneMid, laneX, multiplier, tempoAt, timeOfBeat, type Lane, type State } from './arcade-dance';

/** The lanes' colours (left, down, up, right), their lighter lips, and the ink every edge is drawn in */
const COLOUR = ['#ff3ea5', '#00eaff', '#7cf4a0', '#ffd36a'];
const LIP = ['#ff9ccd', '#9af6ff', '#c4fad3', '#ffeab0'];
const INK = '#0b0918';
const MISSED = '#4a4560';
const MISSED_LIP = '#6a6584';
const MISS_RED = '#ff4d6d';

/** The life bar: where it stands, and its colours by how full */
const BAR_X = 111;
const BAR_TOP = 12;
const BAR_BOTTOM = 188;

const rgba = (hex: string, a: number) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
const TRACK = COLOUR.map((c) => rgba(c, 0.07));
const TRACK_EDGE = COLOUR.map((c) => rgba(c, 0.2));
const TRACK_DARK = 'rgba(8,6,20,0.38)';
const BAR_LINE = 'rgba(255,255,255,0.12)';
const HELD = COLOUR.map((c) => rgba(c, 0.35));

/** A run of pixels along a row of an arrow's bitmap */
interface Run {
  x: number;
  y: number;
  w: number;
}
/** An arrow's pixels by part: its ink edge outside the shape, its body, its lip (the top row of each column), its ring (the shape's own border, the hollow target) */
interface Sprite {
  ink: Run[];
  body: Run[];
  lip: Run[];
  ring: Run[];
}

/** The up arrow's shape on its `ARROW` square (a 1px margin for the ink): a head of 45-degree sides, a shaft */
function upShape(x: number, y: number): boolean {
  const c = (ARROW - 1) / 2;
  const sx = x - 1;
  const sy = y - 1;
  if (sx < 0 || sy < 0 || sx > ARROW - 3 || sy > ARROW - 3) return false;
  const dx = Math.abs(x - c);
  return sy <= 7 ? dx <= sy : dx <= 2;
}
/** Each lane's shape: up turned to face its way */
const SHAPES: ((x: number, y: number) => boolean)[] = [
  (x, y) => upShape(y, x),
  (x, y) => upShape(x, ARROW - 1 - y),
  upShape,
  (x, y) => upShape(y, ARROW - 1 - x),
];

function runs(test: (x: number, y: number) => boolean): Run[] {
  const out: Run[] = [];
  for (let y = 0; y < ARROW; y++) {
    let start = -1;
    for (let x = 0; x <= ARROW; x++) {
      const on = x < ARROW && test(x, y);
      if (on && start < 0) start = x;
      if (!on && start >= 0) out.push({ x: start, y, w: x - start }), (start = -1);
    }
  }
  return out;
}
const SPRITES: Sprite[] = SHAPES.map((inside) => {
  const near = (x: number, y: number, diag: boolean) => {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || (!diag && dx && dy)) continue;
        if (inside(x + dx, y + dy)) return true;
      }
    return false;
  };
  const edge = (x: number, y: number) => !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
  return {
    ink: runs((x, y) => !inside(x, y) && near(x, y, true)),
    body: runs((x, y) => inside(x, y) && inside(x, y - 1)),
    lip: runs((x, y) => inside(x, y) && !inside(x, y - 1)),
    ring: runs((x, y) => inside(x, y) && edge(x, y)),
  };
});

function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number) {
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  const x1 = Math.round(x + w);
  const y1 = Math.round(y + h);
  if (x1 <= x0 || y1 <= y0) return;
  c.fillStyle = colour;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
}
function paint(c: CanvasRenderingContext2D, colour: string, rs: Run[], x: number, y: number) {
  c.fillStyle = colour;
  for (const r of rs) c.fillRect(x + r.x, y + r.y, r.w, 1);
}
/** An arrow's bitmap's top-left corner with its middle at the lane's middle and `y` */
const corner = (lane: number, y: number) => [Math.round(laneMid(lane) - ARROW / 2), Math.round(y - ARROW / 2)];

/** An arrow, whole: its ink edge, body and lip */
function arrow(c: CanvasRenderingContext2D, lane: Lane, y: number, body: string, lip: string) {
  const [x0, y0] = corner(lane, y);
  if (y0 > H || y0 + ARROW < 0) return;
  const sp = SPRITES[lane];
  paint(c, INK, sp.ink, x0, y0);
  paint(c, body, sp.body, x0, y0);
  paint(c, lip, sp.lip, x0, y0);
}

/** The tracks, faint, and a line across them on each bar's first beat as it climbs */
function tracks(c: CanvasRenderingContext2D, tv: number) {
  for (let l = 0; l < 4; l++) {
    const x = laneX(l);
    rect(c, TRACK_DARK, x + 1, 0, LANE_W - 2, H);
    rect(c, TRACK[l], x + 2, 0, LANE_W - 4, H);
    rect(c, TRACK_EDGE[l], x + 1, 0, 1, H);
    rect(c, TRACK_EDGE[l], x + LANE_W - 2, 0, 1, H);
  }
  // From the first bar line at or above the strip's top
  const top = tempoAt(Math.max(0, tv - (TARGET_Y + 1) / SPEED)).beat;
  const first = Math.ceil(top / 4) * 4;
  for (let b = first; ; b += 4) {
    const y = Math.round(arrowY(timeOfBeat(b), tv));
    if (y > H) break;
    if (y >= 0) rect(c, BAR_LINE, laneX(0) + 1, y, laneX(4) - laneX(0) - 2, 1);
  }
}
/** The target row: hollow arrows pulsing on the beat, lit while held, flashing on a hit, red on a miss */
function targets(c: CanvasRenderingContext2D, s: State, tv: number) {
  const phase = s.beat - Math.floor(s.beat);
  const pulse = s.beat >= 0 && phase < 0.14;
  for (let l = 0; l < 4; l++) {
    const lane = l as Lane;
    const [x0, y0] = corner(lane, TARGET_Y);
    const sp = SPRITES[lane];
    const recent = s.bursts.filter((b) => b.lane === lane);
    const missed = recent.some((b) => b.judge === 'miss');
    const hit = recent.find((b) => b.judge !== 'miss');
    paint(c, INK, sp.ink, x0, y0);
    if (s.t > 0 && !s.ended && s.held[l]) {
      paint(c, HELD[l], sp.body, x0, y0);
      paint(c, HELD[l], sp.lip, x0, y0);
    }
    if (hit && tv - hit.at < 0.08) {
      paint(c, '#ffffff', sp.body, x0, y0);
      paint(c, '#ffffff', sp.lip, x0, y0);
    }
    paint(c, missed ? MISS_RED : pulse ? LIP[l] : rgba(COLOUR[l], 0.55), sp.ring, x0, y0);
  }
}

/** The arrows on their way and the missed ones sliding on past */
function arrows(c: CanvasRenderingContext2D, s: State, tv: number) {
  // Due no later than the strip's bottom; from a few back of the first unjudged, for the missed ones still sliding past
  const span = (H - TARGET_Y + ARROW) / SPEED;
  for (let i = Math.max(0, s.next - 12); i < s.notes.length; i++) {
    const n = s.notes[i];
    if (n.t > tv + span) break;
    if (n.judge && n.judge !== 'miss') continue;
    const y = arrowY(n.t, tv);
    if (y < -ARROW || y > H + ARROW) continue;
    if (n.judge === 'miss' || s.ended === 'life') arrow(c, n.lane, y, MISSED, MISSED_LIP);
    else arrow(c, n.lane, y, COLOUR[n.lane], LIP[n.lane]);
  }
}

/** A square ring of pixels round a point, `r` out */
function ring(c: CanvasRenderingContext2D, colour: string, cx: number, cy: number, r: number) {
  const x = Math.round(cx - r);
  const y = Math.round(cy - r);
  const d = Math.round(r * 2);
  rect(c, colour, x, y, d, 1);
  rect(c, colour, x, y + d - 1, d, 1);
  rect(c, colour, x, y + 1, 1, d - 2);
  rect(c, colour, x + d - 1, y + 1, 1, d - 2);
}

/** The bursts at the line: a ring opening out and sparks, bigger and whiter the better the judge */
function bursts(c: CanvasRenderingContext2D, s: State, tv: number) {
  for (const b of s.bursts) {
    if (b.judge === 'miss') continue;
    const age = Math.max(0, tv - b.at);
    if (age >= BURST) continue;
    const k = age / BURST;
    const cx = laneMid(b.lane);
    const cy = TARGET_Y;
    const big = b.judge === 'perfect' ? 1 : b.judge === 'great' ? 0.75 : 0.5;
    const r = ARROW / 2 + 1 + k * 10 * big;
    ring(c, b.judge === 'perfect' && k < 0.5 ? '#ffffff' : COLOUR[b.lane], cx, cy, r);
    if (b.judge === 'good') continue;
    // Sparks out from the ring's corners, up and down (kept off the next lanes)
    const d = Math.round(r + 1 + k * 5 * big);
    const spark = b.judge === 'perfect' ? '#fff6c8' : LIP[b.lane];
    for (const [dx, dy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      rect(c, spark, cx + dx * Math.min(d, LANE_W / 2) - (dx < 0 ? 1 : 0), cy + dy * d - (dy < 0 ? 1 : 0), 2, 2);
    rect(c, spark, cx - 1, cy - d - 3, 2, 2);
    rect(c, spark, cx - 1, cy + d + 1, 2, 2);
  }
}

/** The life bar up the right side, in segments; the multiplier's pips under it */
function life(c: CanvasRenderingContext2D, s: State, t: number) {
  const h = BAR_BOTTOM - BAR_TOP;
  rect(c, INK, BAR_X, BAR_TOP - 1, 7, h + 2);
  rect(c, '#1a1530', BAR_X + 1, BAR_TOP, 5, h);
  const fill = Math.round(s.life * h);
  const low = s.life <= 0.25;
  const colour = s.life > 0.5 ? '#7cf4a0' : s.life > 0.25 ? '#ffd36a' : '#ff3ea5';
  if (fill > 0 && (!low || Math.sin(t * 12) > -0.3)) {
    rect(c, colour, BAR_X + 1, BAR_BOTTOM - fill, 5, fill);
    rect(c, '#ffffff', BAR_X + 1, BAR_BOTTOM - fill, 5, 1);
    for (let y = BAR_BOTTOM - 8; y > BAR_BOTTOM - fill; y -= 8) rect(c, '#1a1530', BAR_X + 1, y, 5, 1);
  }
  const lit = multiplier(s.combo) - 1;
  for (let i = 0; i < 3; i++) {
    const y = BAR_BOTTOM + 2 + i * 3;
    rect(c, INK, BAR_X, y, 7, 3);
    rect(c, i < lit ? COLOUR[(i + 1) % 4] : '#2a2348', BAR_X + 1, y + 1, 5, 1);
  }
}

export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, W, H);
  // When the run's ended the arrows stop where they were
  const tv = s.ended ? s.t - s.endT : s.t;
  tracks(c, tv);
  targets(c, s, tv);
  arrows(c, s, tv);
  bursts(c, s, tv);
  life(c, s, t);
}

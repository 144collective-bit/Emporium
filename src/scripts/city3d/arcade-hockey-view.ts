/*
 * Air Hockey's drawing (its rules arcade-hockey.ts; run by arcade-ui.ts): the whole table at one canvas pixel a game
 * pixel, in [0, W] by [0, H], whole pixels and `fillRect` only, for the frame to scale up crisp. The rink's floor night
 * dark with its air holes, the boards round it with a line of neon (the machine's half magenta, yours cyan) broken by
 * the goals, the centre line and circle and the goals' creases, your mallet in cyan and the machine's in gold, the
 * puck white with a short trail. A goal flashes the boards in the scorer's colour and lights the goal it went in; the
 * puck blinks as it's laid for a serve and goes pink as its time in a half runs out. No text and no numbers: the frame
 * draws the score itself. `t` is seconds, for the blinks only.
 */
import { BOTTOM, CIRCLE_R, GOAL_X0, GOAL_X1, H, HOLD, MALLET_R, MID, PUCK_R, TOP, W, inRink, type State } from './arcade-hockey';

const BG = '#0b0918';
const HOLE = '#16112e';
const BOARD = '#1a1438';
const BOARD_DARK = '#110d26';
const INK = '#05040c';
const CYAN = '#00eaff';
const CYAN_DIM = '#0b4a63';
const PINK = '#ff3ea5';
const PINK_DIM = '#5a1a45';
const GOLD = '#ffd36a';
const MARK = '#2b2152';

interface R {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Pixels as rectangles: runs along each row, then runs of the same down the rows */
function rects(px: Set<number>): R[] {
  const rows = new Map<number, R[]>();
  const keys = [...px].sort((a, b) => a - b);
  for (const k of keys) {
    const y = Math.floor(k / W);
    const x = k % W;
    const row = rows.get(y) ?? [];
    const last = row[row.length - 1];
    if (last && last.x + last.w === x) last.w++;
    else row.push({ x, y, w: 1, h: 1 });
    rows.set(y, row);
  }
  const out: R[] = [];
  const open = new Map<string, R>();
  for (let y = 0; y < H; y++) {
    const row = rows.get(y) ?? [];
    const next = new Map<string, R>();
    for (const r of row) {
      const key = `${r.x},${r.w}`;
      const up = open.get(key);
      if (up && up.y + up.h === y) (up.h++, next.set(key, up));
      else (out.push(r), next.set(key, r));
    }
    open.clear();
    for (const [k, v] of next) open.set(k, v);
  }
  return out;
}

const at = (x: number, y: number) => y * W + x;
const floor = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && inRink(x + 0.5, y + 0.5);
/** In a goal's mouth, past its line: where the boards' neon breaks */
const inMouth = (x: number, y: number) => x >= GOAL_X0 && x < GOAL_X1 && (y < TOP || y >= BOTTOM);

/** The table's fixed pixels, worked out once: the floor's rows, the neon edge out on the boards and the glow in on
 * the floor (each by half), the markings, the air holes */
const TABLE = (() => {
  const floorPx = new Set<number>();
  const edge = [new Set<number>(), new Set<number>()];
  const glow = [new Set<number>(), new Set<number>()];
  const near = [new Set<number>(), new Set<number>()];
  const holes = new Set<number>();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const f = floor(x, y);
      if (f) floorPx.add(at(x, y));
      const half = y < MID ? 0 : 1;
      const n4 = [floor(x - 1, y), floor(x + 1, y), floor(x, y - 1), floor(x, y + 1)];
      if (f) {
        if (n4.some((v) => !v)) glow[half].add(at(x, y));
        else if ((x - 4) % 8 === 0 && (y - 2) % 8 === 0 && Math.abs(y - MID) > 2) holes.add(at(x, y));
      } else if (!inMouth(x, y)) {
        if (n4.some(Boolean)) edge[half].add(at(x, y));
        else if ([floor(x - 2, y), floor(x + 2, y), floor(x, y - 2), floor(x, y + 2), floor(x - 1, y - 1), floor(x + 1, y + 1), floor(x - 1, y + 1), floor(x + 1, y - 1)].some(Boolean)) near[half].add(at(x, y));
      }
    }
  }
  // The markings: the centre line and circle, a spot, the goals' creases
  const marks = new Set<number>();
  for (let x = 0; x < W; x++) if (floor(x, MID)) marks.add(at(x, MID));
  const arc = (cx: number, cy: number, r: number, keep: (y: number) => boolean) => {
    for (let a = 0; a < 720; a++) {
      const x = Math.round(cx + Math.cos((a * Math.PI) / 360) * r - 0.5);
      const y = Math.round(cy + Math.sin((a * Math.PI) / 360) * r - 0.5);
      if (floor(x, y) && keep(y) && !glow[0].has(at(x, y)) && !glow[1].has(at(x, y))) marks.add(at(x, y));
    }
  };
  arc(W / 2, MID + 0.5, CIRCLE_R, () => true);
  arc(W / 2, TOP, 22, (y) => y >= TOP);
  arc(W / 2, BOTTOM, 22, (y) => y < BOTTOM);
  for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) marks.add(at(W / 2 + dx, MID + dy));
  return {
    floor: rects(floorPx),
    edge: edge.map(rects),
    glow: glow.map(rects),
    near: near.map(rects),
    marks: rects(marks),
    holes: rects(holes),
  };
})();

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

function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}
function fill(c: CanvasRenderingContext2D, colour: string, rs: R[]): void {
  c.fillStyle = colour;
  for (const r of rs) c.fillRect(r.x, r.y, r.w, r.h);
}
function round(c: CanvasRenderingContext2D, colour: string, cx: number, cy: number, r: number): void {
  c.fillStyle = colour;
  for (const row of disc(r)) if (row.hw > 0) c.fillRect(cx - row.hw, cy + row.dy, row.hw * 2, 1);
}

function table(c: CanvasRenderingContext2D, s: State, t: number): void {
  rect(c, BOARD, 0, 0, W, H);
  // The goals: slots in the boards, lit when a goal goes in
  const lit = s.flash > 0 && Math.floor(t * 10) % 2 === 0;
  for (const top of [true, false]) {
    const y = top ? 0 : BOTTOM;
    const scored = lit && (top ? s.scorer === 'you' : s.scorer === 'cpu');
    rect(c, INK, GOAL_X0, y, GOAL_X1 - GOAL_X0, TOP);
    rect(c, scored ? '#ffffff' : top ? '#a3286c' : '#0790ad', GOAL_X0 + 1, top ? 1 : BOTTOM + TOP - 2, GOAL_X1 - GOAL_X0 - 2, 1);
    if (scored) rect(c, s.scorer === 'you' ? CYAN : GOLD, GOAL_X0 + 1, top ? 2 : BOTTOM + 1, GOAL_X1 - GOAL_X0 - 2, TOP - 3);
  }
  fill(c, BG, TABLE.floor);
  fill(c, HOLE, TABLE.holes);
  fill(c, MARK, TABLE.marks);
  // The boards' neon: the scorer's colour while a goal flashes
  const flashing = s.flash > 0 && Math.floor(t * 8) % 2 === 0;
  const by = flashing ? (s.scorer === 'you' ? CYAN : GOLD) : null;
  for (const half of [0, 1]) {
    fill(c, by ?? (half ? CYAN : PINK), TABLE.edge[half]);
    fill(c, by === GOLD ? '#4a3a12' : half || by ? CYAN_DIM : PINK_DIM, TABLE.glow[half]);
    fill(c, BOARD_DARK, TABLE.near[half]);
  }
  // The posts
  for (const x of [GOAL_X0 - 1, GOAL_X1]) for (const y of [TOP - 1, BOTTOM]) rect(c, '#ffffff', x, y, 1, 1);
}

function mallet(c: CanvasRenderingContext2D, x: number, y: number, rim: string, body: string, knob: string, shine: string): void {
  const cx = Math.round(x);
  const cy = Math.round(y);
  round(c, INK, cx, cy, MALLET_R + 1);
  round(c, rim, cx, cy, MALLET_R);
  round(c, body, cx, cy, MALLET_R - 2);
  round(c, rim, cx, cy, 3);
  round(c, knob, cx, cy, 2);
  rect(c, shine, cx - 1, cy - 2, 1, 1);
  rect(c, shine, cx - 5, cy - 4, 2, 1);
}

function puck(c: CanvasRenderingContext2D, s: State, t: number): void {
  const p = s.puck;
  const blink = (s.wait > 0 || s.laid > 0) && Math.floor(t * 10) % 2 === 1;
  // A short trail behind it, fading
  const fast = Math.hypot(p.vx, p.vy) > 60;
  if (fast && !blink) {
    const tints = ['#8fa6c8', '#4c5a86', '#2a2c56'];
    for (let i = 1; i < s.trail.length; i++) {
      const q = s.trail[i];
      round(c, tints[i - 1], Math.round(q.x), Math.round(q.y), Math.max(1, PUCK_R - i));
    }
  }
  if (blink) return;
  const cx = Math.round(p.x);
  const cy = Math.round(p.y);
  // Pink as its time in a half runs out
  const late = s.hold > HOLD - 2 && Math.floor(t * 6) % 2 === 0;
  round(c, INK, cx, cy, PUCK_R + 1);
  round(c, s.hit > 0 ? '#ffffff' : late ? PINK : '#d9d4f0', cx, cy, PUCK_R);
  round(c, '#ffffff', cx, cy, PUCK_R - 1);
  rect(c, late ? PINK : '#b9b2dc', cx - 1, cy - 1, 2, 2);
}

/** The whole table, at one pixel a pixel */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  table(c, s, t);
  mallet(c, s.bot.x, s.bot.y, GOLD, '#8a6a22', '#fff0b8', '#fff7dc');
  mallet(c, s.me.x, s.me.y, CYAN, '#0a6f86', '#b8faff', '#e6feff');
  puck(c, s, t);
}

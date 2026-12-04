/*
 * Holo Links' strip (its rules arcade-mini.ts; run by arcade-ui.ts in its strip along the bottom of the 3D view, the
 * course and the ball drawn in the world by minigolf3d.ts): the scorecard as a row of eighteen cells (each hole's
 * colour by how it went: gold a hole in one, green under par, cyan par, pink over; the hole on now outlined) and
 * golf's meter under it: its sweet spot, full, past full, the mark running up and back as golf's does, the power
 * set; a touch pull-back fills it as you pull. Whole pixels and `fillRect` only; no text and no numbers.
 */
import { HOLES } from './minigolf';
import { METER, reading, type State } from './arcade-mini';

const W = 320;
const H = 56;
const BG = '#07131a';
const CELL = '#12303a';
const GOLD = '#ffd36a';
const GREEN = '#7cf4a0';
const CYAN = '#00eaff';
const PINK = '#ff3ea5';
const DIM = '#2a4752';
const WHITE = '#f4f8ff';

const M0 = 12;
const M1 = W - 12;
/** The meter's x for a reading */
const mx = (r: number) => Math.round(M0 + ((r - METER.end) / (METER.top - METER.end)) * (M1 - M0));

export function draw(ctx: CanvasRenderingContext2D, s: State, t: number) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  // The card: a cell a hole, in the course's order
  const cw = 16;
  const x0 = Math.round((W - cw * HOLES.length) / 2);
  HOLES.forEach((h, k) => {
    const c = s.card[k];
    const x = x0 + k * cw;
    ctx.fillStyle = k === s.hole && s.phase !== 'over' ? WHITE : DIM;
    ctx.fillRect(x + 1, 3, cw - 2, 14);
    ctx.fillStyle = c === null ? CELL : c === 1 ? GOLD : c < h.par ? GREEN : c === h.par ? CYAN : PINK;
    ctx.fillRect(x + 2, 4, cw - 4, 12);
    // (a floor's six apart from the next's)
    if (k % 6 === 5 && k < HOLES.length - 1) (ctx.fillStyle = BG), ctx.fillRect(x + cw - 1, 2, 2, 16);
  });
  // The meter: its track, past full, the sweet spot, zero and full
  const y = 26;
  const mh = 22;
  ctx.fillStyle = CELL;
  ctx.fillRect(M0, y, M1 - M0, mh);
  ctx.fillStyle = '#3a1630';
  ctx.fillRect(mx(1), y, mx(METER.top) - mx(1), mh);
  ctx.fillStyle = '#16463a';
  ctx.fillRect(mx(-METER.window * 0.35), y, mx(METER.window * 0.35) - mx(-METER.window * 0.35), mh);
  ctx.fillStyle = DIM;
  ctx.fillRect(mx(0), y - 2, 2, mh + 4);
  ctx.fillStyle = WHITE;
  ctx.fillRect(mx(1) - 1, y - 2, 2, mh + 4);
  // The power: filled as it's set (or as the pull-back pulls); the mark running
  const power = s.drag ? s.drag.power : s.phase === 'accuracy' ? s.power : s.phase === 'power' ? Math.max(0, reading(s.meter)) : 0;
  if (power > 0) {
    ctx.fillStyle = power > 1 ? PINK : GREEN;
    ctx.fillRect(mx(0) + 2, y + 6, Math.max(0, mx(power) - mx(0) - 2), mh - 12);
  }
  if (s.phase === 'power' || s.phase === 'accuracy') {
    const r = reading(s.meter);
    ctx.fillStyle = Math.floor(t * 8) % 2 ? WHITE : GOLD;
    ctx.fillRect(mx(r) - 2, y - 3, 4, mh + 6);
  }
  if (s.drag) {
    // (the pull's lean: a tick off the sweet spot, left for a pull and right for a push)
    ctx.fillStyle = GOLD;
    ctx.fillRect(mx(-s.drag.accuracy * METER.window) - 1, y - 3, 3, mh + 6);
  }
}

/*
 * Beat Lanes' picture (its rules arcade-beat.ts; run by arcade-ui.ts full screen as a cabinet is): three lanes down a
 * dark stage, each its colour (cyan, gold, pink), lit faintly on the beat; the notes falling as rounded bars with an
 * ink edge, a hold's tail a thinner bar above its head (bright while held, dim once let go); the line near the bottom
 * with a target a lane, flashing as it's pressed and bursting in the judge's colour on a hit (white perfect, the
 * lane's great, grey good, red a miss); the life bar up the left edge. No text: the frame's header has the score.
 */
import { H, HIT_Y, LANES, LANE_W, LANE_X, W, laneMid, noteY, type State } from './arcade-beat';

const LANE_C = ['#00eaff', '#ffd36a', '#ff3ea5'];
const LANE_DK = ['#0a3a48', '#4a3a14', '#4a1030'];
const JUDGE_C = { perfect: '#ffffff', great: '', good: '#8a8aa0', miss: '#ff2b3a' } as const;
const INK = '#05040c';

function bar(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) {
  c.fillStyle = INK;
  c.fillRect(Math.round(x - 1), Math.round(y - 1), Math.round(w + 2), Math.round(h + 2));
  c.fillStyle = fill;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  c.fillStyle = '#0b0918';
  c.fillRect(0, 0, W, H);
  const pulse = Math.max(0, 1 - (s.beat % 1) * 3);
  for (let l = 0; l < LANES; l++) {
    const x = LANE_X + l * LANE_W;
    c.fillStyle = l % 2 ? '#120f24' : '#0f0c1e';
    c.fillRect(x, 0, LANE_W, H);
    // (the lane's colour faint up its edges, brighter on the beat)
    c.globalAlpha = 0.25 + pulse * 0.35;
    c.fillStyle = LANE_C[l];
    c.fillRect(x, 0, 1, H);
    c.fillRect(x + LANE_W - 1, 0, 1, H);
    c.globalAlpha = 1;
  }
  // The line and its targets
  c.fillStyle = '#c8f7ff';
  c.fillRect(LANE_X, HIT_Y, LANES * LANE_W, 1);
  for (let l = 0; l < LANES; l++) {
    const f = s.flash[l];
    const age = s.t - f.at;
    bar(c, laneMid(l) - 15, HIT_Y - 5, 30, 10, s.prev[l] ? LANE_C[l] : LANE_DK[l]);
    if (age < 0.3) {
      const k = 1 - age / 0.3;
      c.globalAlpha = k;
      c.fillStyle = f.judge === 'great' ? LANE_C[l] : JUDGE_C[f.judge];
      const r = 10 + (1 - k) * 12;
      c.fillRect(laneMid(l) - r, HIT_Y - 2, r * 2, 4);
      c.fillRect(laneMid(l) - 2, HIT_Y - r * 0.6, 4, r * 1.2);
      c.globalAlpha = 1;
    }
  }
  // The notes in view, far ones first
  for (let k = s.next - 8 < 0 ? 0 : s.next - 8; k < s.notes.length; k++) {
    const n = s.notes[k];
    const y = noteY(n.t, s.t);
    if (y < -SPAN(n)) break;
    const tail = n.len > 0 ? noteY(n.t + n.len, s.t) : y;
    if (tail > H + 8) continue;
    const held = n.hold === 'on';
    if (n.judge && n.judge !== 'miss' && !(n.len > 0 && (held || n.hold === 'done'))) continue;
    if (n.len > 0 && n.hold !== 'done') {
      const top = Math.max(-4, tail);
      const bot = held ? HIT_Y : y;
      if (bot > top) bar(c, laneMid(n.lane) - 4, top, 8, bot - top, held ? LANE_C[n.lane] : n.hold === 'lost' || n.judge === 'miss' ? '#2a2638' : LANE_DK[n.lane]);
    }
    if (!n.judge) bar(c, laneMid(n.lane) - 14, y - 4, 28, 8, LANE_C[n.lane]);
    else if (n.judge === 'miss' && y < H) {
      c.globalAlpha = 0.4;
      bar(c, laneMid(n.lane) - 14, y - 4, 28, 8, '#3a3448');
      c.globalAlpha = 1;
    }
  }
  // Life, up the left edge
  c.fillStyle = INK;
  c.fillRect(3, 20, 6, H - 40);
  c.fillStyle = s.life > 0.3 ? '#7cf4a0' : '#ff2b3a';
  const lh = Math.round((H - 44) * s.life);
  c.fillRect(5, H - 22 - lh, 2, lh);
  // (the count-in: the beat's light over the lanes)
  if (s.notes.length && s.t < s.notes[0].t - 0.5 && Math.floor(t * 4) % 2 === 0) {
    c.fillStyle = '#ffd36a';
    for (let l = 0; l < LANES; l++) c.fillRect(laneMid(l) - 3, 12, 6, 6);
  }
}
/** How far above the top a note's tail can still reach (a hold's length in pixels) */
const SPAN = (n: { len: number }) => 8 + n.len * 120;

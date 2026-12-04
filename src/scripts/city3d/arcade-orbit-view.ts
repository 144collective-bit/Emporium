/*
 * Orbit's picture (its rules arcade-orbit.ts; run by arcade-ui.ts full screen as a cabinet is): the ring on a dark
 * field, ticked at each beat and pulsing with it; the marks coming up on it fading in from `AHEAD` beats out (a gold
 * dot a tap, a pink chevron a flip, pointing the way the needle will go after it); the needle from the middle, cyan,
 * its tip trailing the way it's going; a hit bursts at the mark in the judge's colour (white perfect, gold great, grey
 * good, red a miss). The life bar is an arc round the bottom. No text.
 */
import { AHEAD, H, LAP, RING, W, angleAt, needle, type State } from './arcade-orbit';

const INK = '#05040c';
const JUDGE_C = { perfect: '#ffffff', great: '#ffd36a', good: '#8a8aa0', miss: '#ff2b3a' } as const;
const at = (a: number, r: number): [number, number] => [RING.x + Math.sin(a) * r, RING.y - Math.cos(a) * r];

export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  c.fillStyle = '#0b0918';
  c.fillRect(0, 0, W, H);
  const pulse = Math.max(0, 1 - (s.beat % 1) * 3);
  // The ring, ticked on the beats
  c.lineWidth = 3 + pulse * 1.5;
  c.strokeStyle = INK;
  c.beginPath();
  c.arc(RING.x, RING.y, RING.r, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 1.5 + pulse;
  c.strokeStyle = '#3a2a6a';
  c.stroke();
  c.fillStyle = '#9a7cff';
  for (let k = 0; k < LAP * 2; k++) {
    const [x, y] = at((k * Math.PI) / LAP, RING.r);
    c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
  }
  // The marks coming up
  for (let k = s.next; k < s.marks.length; k++) {
    const m = s.marks[k];
    const ahead = m.beat - s.beat;
    if (ahead > AHEAD) break;
    if (m.judge) continue;
    c.globalAlpha = Math.max(0.15, Math.min(1, (AHEAD - ahead) / 1.2));
    const [x, y] = at(m.a, RING.r);
    if (m.kind === 'tap') {
      c.fillStyle = INK;
      c.beginPath();
      c.arc(x, y, 6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffd36a';
      c.beginPath();
      c.arc(x, y, 4.5, 0, Math.PI * 2);
      c.fill();
    } else {
      // (a chevron the way the needle goes after it)
      const after = angleAt(m.beat + 0.25, s.flips) - m.a;
      const d = Math.sign(after) || 1;
      const tx = Math.cos(m.a) * d;
      const ty = Math.sin(m.a) * d;
      c.strokeStyle = INK;
      c.lineWidth = 5;
      const path = () => {
        c.beginPath();
        c.moveTo(x - tx * 4 - Math.sin(m.a) * 5, y - ty * 4 + Math.cos(m.a) * 5);
        c.lineTo(x + tx * 4, y + ty * 4);
        c.lineTo(x - tx * 4 + Math.sin(m.a) * 5, y - ty * 4 - Math.cos(m.a) * 5);
      };
      path();
      c.stroke();
      c.strokeStyle = '#ff3ea5';
      c.lineWidth = 2.5;
      path();
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  // The flash at the last judged mark
  const age = s.t - s.flash.at;
  if (age < 0.35) {
    const k = 1 - age / 0.35;
    const [x, y] = at(s.flash.a, RING.r);
    c.globalAlpha = k;
    c.strokeStyle = JUDGE_C[s.flash.judge];
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y, 6 + (1 - k) * 10, 0, Math.PI * 2);
    c.stroke();
    c.globalAlpha = 1;
  }
  // The needle, its trail behind it
  const a = needle(s);
  const back = angleAt(Math.max(0, s.beat - 0.35), s.flips);
  c.strokeStyle = 'rgba(0,234,255,0.3)';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(RING.x, RING.y, RING.r - 8, Math.min(a, back) - Math.PI / 2, Math.max(a, back) - Math.PI / 2);
  c.stroke();
  const [nx, ny] = at(a, RING.r + 4);
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(RING.x, RING.y);
  c.lineTo(nx, ny);
  c.stroke();
  c.strokeStyle = '#00eaff';
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = '#c8f7ff';
  c.fillRect(RING.x - 3, RING.y - 3, 6, 6);
  // Life, an arc round the bottom
  c.lineWidth = 3;
  c.strokeStyle = '#1a1438';
  c.beginPath();
  c.arc(RING.x, RING.y, RING.r + 12, Math.PI * 0.75, Math.PI * 0.25, true);
  c.stroke();
  c.strokeStyle = s.life > 0.3 ? '#7cf4a0' : '#ff2b3a';
  c.beginPath();
  c.arc(RING.x, RING.y, RING.r + 12, Math.PI * 0.75, Math.PI * 0.75 - Math.PI * 0.5 * s.life, true);
  c.stroke();
  if (s.marks.length && s.t < s.marks[0].t - 0.5 && Math.floor(t * 4) % 2 === 0) {
    c.fillStyle = '#ffd36a';
    c.fillRect(RING.x - 3, 8, 6, 6);
  }
}

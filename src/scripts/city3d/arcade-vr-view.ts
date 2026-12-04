/*
 * Far Worlds' picture (its rules arcade-vr.ts; run by arcade-ui.ts full screen as a cabinet is): the headset's view
 * of the booth's world, a panorama all the way round turning with his head. Each world its own sky, far land and
 * creatures, in the city's ink-and-flat look:
 *
 * - **Coral Deep**: deep blue water, light falling from above, coral and weed along the bottom, bubbles; its creatures
 *   round fish, pink and gold.
 * - **Moon Garden**: a black-violet sky of stars, a ringed planet low over grey hills; its creatures glowing moths.
 * - **Cloud Harbour**: a sunset over a sea of cloud, floating islands; its creatures kites with ribbon tails.
 *
 * The sights in the middle, lit when a creature's in them; a found one sparkles and fades to a small ring; once he's
 * been looking a while (`HINT` seconds) the edges show a tick toward each still hidden. No text (the header has it).
 */
import { FOV, H, PITCH, SIGHT, VFOV, W, creatureAt, inSights, type State } from './arcade-vr';
import type { VrWorld } from './eastfloors';

const INK = '#05040c';
const PPR = W / FOV;
const HINT = 30;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** A fixed scatter of points round the sphere (its own for each world; not the run's seed) */
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const SCATTER = Array.from({ length: 90 }, (_, k) => ({ yaw: hash(k) * Math.PI * 2 - Math.PI, pitch: hash(k + 500) * 1.6 - 0.5, s: hash(k + 900) }));
const LOOK: Record<VrWorld, { sky: [string, string, string]; land: [string, string]; body: [string, string]; ridge: number[] }> = {
  coral: { sky: ['#06264a', '#0a4a7a', '#0f6a8e'], land: ['#ff6a8a', '#c43a7a'], body: ['#ff7ab8', '#ffd36a'], ridge: [0.07, 0.05, 0.03] },
  moon: { sky: ['#05030e', '#140a2e', '#2a1648'], land: ['#5a5670', '#3a3850'], body: ['#c8f7ff', '#9a7cff'], ridge: [0.09, 0.04, 0.02] },
  cloud: { sky: ['#3a2a6a', '#ff7a6a', '#ffd38a'], land: ['#f4eaff', '#c8b4e8'], body: ['#ff3ea5', '#00eaff'], ridge: [0.05, 0.03, 0.04] },
};

/** A world point (yaw, pitch) on the screen, and whether it's in view */
function toScreen(s: State, yaw: number, pitch: number): [number, number, boolean] {
  const x = W / 2 + wrap(yaw - s.yaw) * PPR;
  const y = H / 2 - (pitch - s.pitch) * PPR;
  return [x, y, x > -20 && x < W + 20 && y > -20 && y < H + 20];
}
/** The far land's height (radians up from the horizon) at a yaw: a few waves, whole turns so it meets itself */
function ridge(world: VrWorld, a: number, layer: number): number {
  const r = LOOK[world].ridge;
  return r[0] * Math.sin(a * (3 + layer) + layer * 1.7) + r[1] * Math.sin(a * (7 + layer * 2) + 0.4) + r[2] * Math.sin(a * 13 + layer) + r[0] * (1.1 - layer * 0.5);
}

function sky(c: CanvasRenderingContext2D, s: State): void {
  const L = LOOK[s.world];
  const hy = H / 2 + s.pitch * PPR;
  const g = c.createLinearGradient(0, hy - (PITCH + VFOV) * PPR, 0, hy);
  g.addColorStop(0, L.sky[0]);
  g.addColorStop(0.6, L.sky[1]);
  g.addColorStop(1, L.sky[2]);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}

function scenery(c: CanvasRenderingContext2D, s: State, t: number): void {
  const L = LOOK[s.world];
  const hy = H / 2 + s.pitch * PPR;
  if (s.world === 'moon') {
    // (stars, then the planet low in the sky the way he faces at the start's right)
    for (const p of SCATTER) {
      const [x, y, on] = toScreen(s, p.yaw, p.pitch * 0.9 + 0.08);
      if (!on) continue;
      c.fillStyle = p.s > 0.8 ? '#ffd36a' : '#e8e0ff';
      c.fillRect(Math.round(x), Math.round(y), p.s > 0.6 ? 2 : 1, p.s > 0.6 ? 2 : 1);
    }
    const [px, py, on] = toScreen(s, 1.1, 0.28);
    if (on) {
      c.fillStyle = INK;
      c.beginPath();
      c.arc(px, py, 20, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ff9a3c';
      c.beginPath();
      c.arc(px, py, 18, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#d86a2a';
      c.beginPath();
      c.arc(px + 6, py + 4, 13, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#ffd36a';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(px, py, 32, 7, -0.3, 0, Math.PI * 2);
      c.stroke();
    }
  } else if (s.world === 'coral') {
    // (light falling from the surface, swaying)
    c.globalAlpha = 0.12;
    c.fillStyle = '#c8f7ff';
    for (let k = 0; k < 7; k++) {
      const [x] = toScreen(s, -Math.PI + (k / 7) * Math.PI * 2 + Math.sin(t * 0.3 + k) * 0.05, 0);
      c.beginPath();
      c.moveTo(x - 6, hy - 140);
      c.lineTo(x + 6, hy - 140);
      c.lineTo(x + 22, hy + 10);
      c.lineTo(x + 6, hy + 10);
      c.fill();
    }
    c.globalAlpha = 1;
  } else {
    // (the low sun, and puffs of cloud drifting high)
    const [sx, sy, on] = toScreen(s, -0.9, 0.05);
    if (on) {
      c.fillStyle = '#fff2c8';
      c.beginPath();
      c.arc(sx, sy, 14, 0, Math.PI * 2);
      c.fill();
    }
    for (const p of SCATTER.slice(0, 14)) {
      const [x, y, in_] = toScreen(s, p.yaw + t * 0.01, 0.25 + p.s * 0.5);
      if (!in_) continue;
      c.fillStyle = '#ffffff';
      c.globalAlpha = 0.75;
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.arc(x + (k - 1) * 9, y - (k === 1 ? 4 : 0), 8, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    }
  }
  // The far land, two layers (the nearer darker, lower)
  for (let layer = 0; layer < 2; layer++) {
    c.fillStyle = L.land[layer];
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, H + 2);
    for (let x = 0; x <= W; x += 4) {
      const a = s.yaw + (x - W / 2) / PPR;
      const y = hy - ridge(s.world, a, layer) * PPR + layer * 10;
      c.lineTo(x, y);
    }
    c.lineTo(W, H + 2);
    c.closePath();
    c.fill();
    c.stroke();
  }
  // Floating islands in the cloud world; bubbles rising in the deep
  if (s.world === 'cloud') {
    for (const [a, p] of [
      [0.4, 0.12],
      [2.3, 0.2],
      [-2.4, 0.15],
    ]) {
      const [x, y, on] = toScreen(s, a, p + Math.sin(t * 0.4 + a) * 0.01);
      if (!on) continue;
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(x - 20, y);
      c.lineTo(x + 20, y);
      c.lineTo(x, y + 18);
      c.closePath();
      c.fill();
      c.fillStyle = '#7cf4a0';
      c.fillRect(x - 19, y - 4, 38, 5);
      c.fillStyle = '#8a6a5a';
      c.beginPath();
      c.moveTo(x - 17, y + 1);
      c.lineTo(x + 17, y + 1);
      c.lineTo(x, y + 15);
      c.closePath();
      c.fill();
    }
  } else if (s.world === 'coral') {
    c.strokeStyle = '#c8f7ff';
    c.lineWidth = 1;
    for (const p of SCATTER.slice(0, 30)) {
      const rise = ((p.pitch + 0.5 + t * (0.03 + p.s * 0.04)) % 1.4) - 0.3;
      const [x, y, on] = toScreen(s, p.yaw, rise);
      if (!on) continue;
      c.beginPath();
      c.arc(x, y, 1 + p.s * 2, 0, Math.PI * 2);
      c.stroke();
    }
  }
}

/** A creature at (x, y): a fish, a moth or a kite, `k` turning its colours, `t` its flap */
function creature(c: CanvasRenderingContext2D, world: VrWorld, x: number, y: number, k: number, t: number, dir: number): void {
  const [a, b] = LOOK[world].body;
  const col = k % 2 ? b : a;
  c.lineWidth = 2;
  c.strokeStyle = INK;
  if (world === 'coral') {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, 8, 5, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    const sw = Math.sin(t * 8 + k) * 2;
    c.beginPath();
    c.moveTo(x - dir * 7, y);
    c.lineTo(x - dir * 13, y - 5 + sw);
    c.lineTo(x - dir * 13, y + 5 + sw);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = INK;
    c.fillRect(x + dir * 4 - 1, y - 2, 2, 2);
  } else if (world === 'moon') {
    const f = 0.5 + Math.abs(Math.sin(t * 9 + k)) * 0.5;
    c.globalAlpha = 0.35;
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, 12, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = col;
    for (const sd of [-1, 1]) {
      c.beginPath();
      c.ellipse(x + sd * 5 * f, y - 1, 5 * f + 1, 6, sd * 0.4, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    c.fillStyle = INK;
    c.fillRect(x - 1, y - 4, 2, 8);
  } else {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x, y - 9);
    c.lineTo(x + 7, y);
    c.lineTo(x, y + 9);
    c.lineTo(x - 7, y);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = k % 2 ? a : b;
    c.beginPath();
    c.moveTo(x, y + 9);
    for (let n = 1; n <= 4; n++) c.lineTo(x + Math.sin(t * 5 + n + k) * 3, y + 9 + n * 4);
    c.stroke();
  }
}

export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  sky(c, s);
  scenery(c, s, s.t);
  // The creatures (the found ones a ring that fades after their sparkle)
  s.things.forEach((th, k) => {
    const p = creatureAt(th, th.found ? th.foundT : s.t);
    const [x, y, on] = toScreen(s, p.yaw, p.pitch);
    if (!on) return;
    if (th.found) {
      const since = s.t - th.foundT;
      if (since < 0.6) {
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2;
        for (let n = 0; n < 8; n++) {
          const a = (n / 8) * Math.PI * 2;
          const r0 = 6 + since * 30;
          c.beginPath();
          c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
          c.lineTo(x + Math.cos(a) * (r0 + 5), y + Math.sin(a) * (r0 + 5));
          c.stroke();
        }
      }
      c.globalAlpha = 0.6;
      c.strokeStyle = '#7cf4a0';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(x, y, 5, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
      return;
    }
    const dir = Math.sign(Math.sin(th.phase + s.t * th.speed)) || 1;
    creature(c, s.world, x, y, k, t, -dir);
  });
  // The hints round the edge, once he's been looking a while
  if (s.t > HINT && !s.done) {
    c.fillStyle = '#ffd36a';
    for (const th of s.things) {
      if (th.found) continue;
      const p = creatureAt(th, s.t);
      const [x, y, on] = toScreen(s, p.yaw, p.pitch);
      if (on && x > 0 && x < W && y > 0 && y < H) continue;
      const cx = Math.max(6, Math.min(W - 6, x));
      const cy = Math.max(6, Math.min(H - 6, y));
      c.beginPath();
      c.arc(cx, cy, 2.5 + Math.sin(t * 6) * 0.8, 0, Math.PI * 2);
      c.fill();
    }
  }
  // The sights
  const lit = inSights(s);
  const r = SIGHT * PPR;
  const miss = s.t - s.missT < 0.25;
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.beginPath();
  c.arc(W / 2, H / 2, r, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = miss ? '#ff2b3a' : lit ? '#7cf4a0' : '#ffffff';
  c.lineWidth = lit ? 2.5 : 1.5;
  c.stroke();
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    c.beginPath();
    c.moveTo(W / 2 + dx * (r - 4), H / 2 + dy * (r - 4));
    c.lineTo(W / 2 + dx * (r + 4), H / 2 + dy * (r + 4));
    c.stroke();
  }
  // The headset's edge: a soft dark vignette, and a flash at a tag
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
  v.addColorStop(0, 'rgba(5,4,12,0)');
  v.addColorStop(1, 'rgba(5,4,12,0.7)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
  const tag = s.t - s.tagT;
  if (tag < 0.2) {
    c.fillStyle = `rgba(124,244,160,${(0.2 - tag) * 1.2})`;
    c.fillRect(0, 0, W, H);
  }
}

/*
 * The racing simulators' picture (its rules arcade-sim.ts; run by arcade-ui.ts full screen as a cabinet is): the
 * rig's screens, a chase view from just behind and over the kart, drawn in perspective from the course's own line
 * (kartpark.ts `Line`: its samples, heights and banking) at night under the city's skyline. Far to near: the sky
 * and the skyline turning with the kart, the dark ground, then each stretch of the course in view as three ribbons
 * (the run-off, the kerbs striped red and white, the tarmac in two tones a stretch so the speed reads), the start's
 * chequers, the boost pads' chevrons; the kart from behind, leaning into its steering, sliding in a drift with its
 * sparks (cyan, orange, pink as the drift's boost builds) and its flame on a boost. Over it: the start's lights,
 * a little map of the course, the speed's bar, a dark fade while it's put back on. No text: the frame's header has
 * the lap and the time.
 */
import { H, W, type State } from './arcade-sim';
import { courseOf, trackOf } from './kart-track';
import { F } from './kartpark';
import type { RaceCourseId } from './kartcircuit';

const PAL = {
  skyTop: '#07051a',
  skyLow: '#2a1050',
  haze: '#5a2a7a',
  city: '#120c26',
  cityLit: '#ffd36a',
  cityCyan: '#00eaff',
  ground: '#0b1410',
  run: '#1b2a22',
  runTun: '#101418',
  kerbR: '#e8304a',
  kerbW: '#f2f2f2',
  tar: '#2c2d3a',
  tarLt: '#34364a',
  tarTun: '#1d1e28',
  line: '#c8f7ff',
  pad: '#00eaff',
  chq: '#ffffff',
  ink: '#05040c',
  body: '#ff3ea5',
  bodyDk: '#a01a66',
  trim: '#ffd36a',
  tyre: '#141218',
  helmet: '#00eaff',
  red: '#ff2b3a',
  redOff: '#3a1016',
  green: '#3cff8a',
  map: '#c8f7ff',
} as const;

/** The camera: behind the kart, up, the screen's focal length and horizon */
const CAM = { back: 3.1, up: 1.25, focal: 230, horizon: 78, near: 0.6, far: 95 } as const;
/** Samples a stretch (the line's step is half a tile) */
const STRIDE = 2;

interface Prep {
  n: number;
  x: Float64Array;
  z: Float64Array;
  y: Float64Array;
  /** The left normal at each sample */
  nx: Float64Array;
  nz: Float64Array;
  roll: Float64Array;
  flags: Uint8Array;
  /** Each sample's stretch: on a pad, at the start */
  pad: Uint8Array;
  start: number;
  half: number;
  kerb: number;
  run: number;
  /** The little map's points (0..1 in its box) */
  map: [number, number][];
  box: [number, number, number, number];
}
const PREP = new Map<RaceCourseId, Prep>();
function prep(id: RaceCourseId): Prep {
  const had = PREP.get(id);
  if (had) return had;
  const c = courseOf(id);
  const tr = trackOf(id);
  const n = c.x.length;
  const nx = new Float64Array(n);
  const nz = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const l = Math.hypot(c.tx[i], c.tz[i]) || 1;
    // (the left of the way along, x east and z south: facing east, left is north)
    nx[i] = c.tz[i] / l;
    nz[i] = -c.tx[i] / l;
  }
  const pad = new Uint8Array(n);
  for (const p of c.pads) for (let s = p.s; s < p.s + p.len; s += c.step) pad[Math.floor((((s % c.L) + c.L) % c.L) / c.step) % n] = 1;
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) (x0 = Math.min(x0, c.x[i])), (x1 = Math.max(x1, c.x[i])), (z0 = Math.min(z0, c.z[i])), (z1 = Math.max(z1, c.z[i]));
  const map: [number, number][] = [];
  for (let i = 0; i < n; i += 8) map.push([(c.x[i] - x0) / (x1 - x0), (c.z[i] - z0) / (z1 - z0)]);
  const p: Prep = {
    n,
    x: c.x,
    z: c.z,
    y: c.y,
    nx,
    nz,
    roll: c.roll,
    flags: c.flags,
    pad,
    start: Math.floor(c.start / c.step) % n,
    half: tr.half,
    kerb: tr.kerb,
    run: tr.resetAt + 0.5,
    map,
    box: [x0, z0, x1, z1],
  };
  PREP.set(id, p);
  return p;
}

/** The skyline round the horizon: towers by bearing (a fixed pseudo-random row, the whole way round) */
const SKY = (() => {
  const out: { a: number; w: number; h: number; lit: number }[] = [];
  let r = 7;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let a = 0; a < Math.PI * 2; a += 0.03 + rnd() * 0.05) out.push({ a, w: 0.02 + rnd() * 0.05, h: 8 + rnd() * rnd() * 46, lit: rnd() });
  return out;
})();

/** The camera's smoothed yaw, by race (it trails the kart's a little, so a drift shows the kart turned) */
const camYaw = new WeakMap<State, number>();

type Pt = { sx: number; sy: number; d: number };

export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  const p = prep(s.course);
  const k = s.sim.player;
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const was = camYaw.get(s);
  const yaw = was === undefined ? k.yaw : was + wrap(k.yaw - was) * 0.12;
  camYaw.set(s, yaw);
  const [fx, fz] = [Math.cos(yaw), -Math.sin(yaw)];
  const [rx, rz] = [Math.sin(yaw), Math.cos(yaw)];
  const cx = k.x - fx * CAM.back;
  const cz = k.z - fz * CAM.back;
  const cy = k.y + CAM.up;
  const proj = (x: number, y: number, z: number): Pt => {
    const dx = x - cx;
    const dz = z - cz;
    const d = dx * fx + dz * fz;
    const r = dx * rx + dz * rz;
    return { sx: W / 2 + (CAM.focal * r) / d, sy: CAM.horizon - (CAM.focal * (y - cy)) / d, d };
  };

  // The sky: a night gradient, the haze at the horizon, the skyline turning with the kart
  const g = c.createLinearGradient(0, 0, 0, CAM.horizon);
  g.addColorStop(0, PAL.skyTop);
  g.addColorStop(0.75, PAL.skyLow);
  g.addColorStop(1, PAL.haze);
  c.fillStyle = g;
  c.fillRect(0, 0, W, CAM.horizon + 1);
  const fov = (2 * Math.atan(W / 2 / CAM.focal)) / W;
  for (const b of SKY) {
    const a = wrap(b.a + yaw);
    if (Math.abs(a) > 1.2) continue;
    const x = W / 2 + a / fov;
    const w = b.w / fov;
    c.fillStyle = PAL.city;
    c.fillRect(Math.round(x - w / 2), Math.round(CAM.horizon - b.h), Math.ceil(w), Math.ceil(b.h));
    // (a few lit windows, steady)
    c.fillStyle = b.lit > 0.7 ? PAL.cityCyan : PAL.cityLit;
    for (let yy = CAM.horizon - b.h + 4; yy < CAM.horizon - 3; yy += 6) if (((yy * 13 + b.a * 1000) | 0) % 3 === 0) c.fillRect(Math.round(x - w / 4), Math.round(yy), 1, 1);
  }
  c.fillStyle = PAL.ground;
  c.fillRect(0, CAM.horizon, W, H - CAM.horizon);

  // The course: every stretch in view, far to near
  const segs: { i: number; j: number; d: number }[] = [];
  for (let i = 0; i < p.n; i += STRIDE) {
    const j = (i + STRIDE) % p.n;
    const dx = p.x[i] - cx;
    const dz = p.z[i] - cz;
    const d = dx * fx + dz * fz;
    if (d < -p.run - 2 || d > CAM.far || dx * dx + dz * dz > CAM.far * CAM.far) continue;
    segs.push({ i, j, d });
  }
  segs.sort((a, b) => b.d - a.d);
  const edge = (i: number, lat: number): Pt => {
    const bank = Math.sin(p.roll[i]) * -lat;
    return proj(p.x[i] + p.nx[i] * lat, p.y[i] + bank, p.z[i] + p.nz[i] * lat);
  };
  const quad = (a: Pt, b: Pt, cc: Pt, dd: Pt, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(a.sx, a.sy);
    c.lineTo(b.sx, b.sy);
    c.lineTo(cc.sx, cc.sy);
    c.lineTo(dd.sx, dd.sy);
    c.closePath();
    c.fill();
  };
  const ribbon = (i: number, j: number, l0: number, l1: number, fill: string) => {
    const a = edge(i, l0);
    const b = edge(i, l1);
    const cc = edge(j, l1);
    const dd = edge(j, l0);
    if (a.d < CAM.near || b.d < CAM.near || cc.d < CAM.near || dd.d < CAM.near) return;
    quad(a, b, cc, dd, fill);
  };
  const tk = p.half + p.kerb;
  for (const sg of segs) {
    const { i, j } = sg;
    const tunnel = (p.flags[i] & F.tunnel) !== 0;
    const odd = (i / STRIDE) & 1;
    ribbon(i, j, -p.run, p.run, tunnel ? PAL.runTun : PAL.run);
    ribbon(i, j, p.half, tk, odd ? PAL.kerbR : PAL.kerbW);
    ribbon(i, j, -tk, -p.half, odd ? PAL.kerbR : PAL.kerbW);
    ribbon(i, j, -p.half, p.half, tunnel ? PAL.tarTun : odd ? PAL.tar : PAL.tarLt);
    if (p.pad[i]) {
      // (a boost pad: a cyan chevron across the middle)
      ribbon(i, j, -p.half * 0.55, p.half * 0.55, odd ? PAL.pad : PAL.tarLt);
    }
    if (Math.abs(i - p.start) < STRIDE * 2) for (let q = 0; q < 8; q++) if ((q + ((i / STRIDE) | 0)) % 2) ribbon(i, j, -p.half + (q * 2 * p.half) / 8, -p.half + ((q + 1) * 2 * p.half) / 8, PAL.chq);
    // (the dashed middle line, every other stretch)
    if (!odd && !p.pad[i]) ribbon(i, j, -0.05, 0.05, PAL.line);
  }

  // The kart, from behind (it's at the camera's middle, CAM.back ahead)
  const kp = proj(k.x, k.y, k.z);
  const scale = (CAM.focal / CAM.back) * 0.03;
  c.save();
  c.translate(kp.sx, kp.sy);
  c.scale(scale, scale);
  c.rotate(-(k.drift ? k.drift * 0.32 : s.steer * 0.08) + (k.spinT > 0 ? Math.sin(t * 20) * 0.6 : 0));
  // (drift sparks from the rear wheels: the colour the boost's built to)
  const tier = s.sim.driftTier(k);
  if (tier > 0 && !k.air) {
    c.fillStyle = tier === 1 ? PAL.helmet : tier === 2 ? '#ff9a3c' : PAL.body;
    for (let q = 0; q < 6; q++) {
      const sx = (q % 2 ? 1 : -1) * (13 + ((t * 97 + q * 31) % 5));
      c.fillRect(sx, -1 - ((t * 60 + q * 7) % 8), 2, 2);
    }
  }
  // (a boost's flame)
  if (k.boostT > 0) {
    c.fillStyle = (t * 30) % 2 < 1 ? '#ffd36a' : '#ff9a3c';
    c.beginPath();
    c.moveTo(-4, -8);
    c.lineTo(0, 4 + ((t * 40) % 4));
    c.lineTo(4, -8);
    c.fill();
  }
  const ink = (f: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = PAL.ink;
    c.fillRect(x - 1, y - 1, w + 2, h + 2);
    c.fillStyle = f;
    c.fillRect(x, y, w, h);
  };
  const lift = k.air ? -4 : 0;
  ink(PAL.tyre, -16, -10 + lift, 7, 10);
  ink(PAL.tyre, 9, -10 + lift, 7, 10);
  ink(PAL.bodyDk, -10, -12 + lift, 20, 6);
  ink(PAL.body, -8, -20 + lift, 16, 9);
  ink(PAL.trim, -12, -24 + lift, 24, 3);
  // (the driver's helmet over the seat, turned a little into the steering)
  ink(PAL.helmet, -4 + s.steer * 1.5, -31 + lift, 8, 7);
  c.fillStyle = PAL.ink;
  c.fillRect(-3 + s.steer * 1.5, -28 + lift, 6, 2);
  c.restore();

  // The lights: three red as it counts down, green at the go
  const cd = s.sim.countdown;
  if (cd > 0 || (s.sim.time < 1 && s.sim.started)) {
    const lit = cd > 0 ? 3 - Math.ceil(cd) + 1 : 0;
    for (let q = 0; q < 3; q++) {
      const x = W / 2 - 30 + q * 22;
      c.fillStyle = PAL.ink;
      c.fillRect(x - 2, 14, 20, 20);
      c.fillStyle = cd > 0 ? (q < lit ? PAL.red : PAL.redOff) : PAL.green;
      c.beginPath();
      c.arc(x + 8, 24, 7, 0, Math.PI * 2);
      c.fill();
    }
  }

  // The little map, top right: the course's line and the kart on it
  const [bx0, bz0, bx1, bz1] = p.box;
  const mw = 64;
  const mh = Math.max(24, Math.min(56, (mw * (bz1 - bz0)) / (bx1 - bx0)));
  const mx = W - mw - 8;
  const my = 8;
  c.fillStyle = 'rgba(5,4,12,0.55)';
  c.fillRect(mx - 4, my - 4, mw + 8, mh + 8);
  c.strokeStyle = PAL.map;
  c.lineWidth = 1.5;
  c.beginPath();
  p.map.forEach(([u, v], q) => (q ? c.lineTo(mx + u * mw, my + v * mh) : c.moveTo(mx + u * mw, my + v * mh)));
  c.closePath();
  c.stroke();
  c.fillStyle = PAL.body;
  c.fillRect(Math.round(mx + ((k.x - bx0) / (bx1 - bx0)) * mw) - 2, Math.round(my + ((k.z - bz0) / (bz1 - bz0)) * mh) - 2, 4, 4);

  // The speed's bar, bottom left
  const v = Math.max(0, Math.min(1, Math.abs(k.speed) / (k.tune.top * 1.25)));
  c.fillStyle = 'rgba(5,4,12,0.6)';
  c.fillRect(8, H - 16, 84, 8);
  c.fillStyle = k.boostT > 0 ? PAL.trim : PAL.helmet;
  c.fillRect(10, H - 14, Math.round(80 * v), 4);

  // Put back on the track: a dark fade
  if (k.resetT > 0) {
    c.fillStyle = `rgba(5,4,12,${Math.min(0.85, k.resetT * 1.2).toFixed(2)})`;
    c.fillRect(0, 0, W, H);
  }
  // Finished or out of time: a flash of the chequers along the top
  if (s.done) {
    for (let q = 0; q < W / 8; q++) {
      c.fillStyle = (q + Math.floor(t * 4)) % 2 ? PAL.chq : PAL.ink;
      c.fillRect(q * 8, 0, 8, 6);
    }
  }
}

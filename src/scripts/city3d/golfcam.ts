/*
 * The golf game's camera, its rules (the upgrade's Phase 2, the camera: docs/golf-game-plan.md "The upgrade"). DOM-free
 * (on `DOM_FREE`), the golf game's chunk's; golfgame.ts draws them. Tested in tests/golfcam.test.ts.
 *
 * - **The TV shot** (`tvPlan()`): a full shot's camera follows the ball up from low behind him (`strikeCam()`), then
 *   cuts to the camera where it comes down (by the green, or beside the landing) a moment before it lands
 *   (`TV.cutBefore`); a ball that finishes near the pin or drops is slowed as it rolls up to the cup (`TV.slow`), a
 *   putt's with a cut to low by the cup (`cupCam()`). None of it under reduced motion (golfgame.ts).
 * - **The green's read** (`readCam()`, `readStart()`, `gridOf()`, `flowDot()`): on the green the hole's preview is the
 *   read instead, the camera low over the green round the putt's middle, turned and drawn in or out; a grid laid
 *   over the green's ground, its lines warmer where it's steeper, and dots running downhill over it.
 * - **The fly-over** (`tourCam()`, `tourTime()`, `hazardsOf()`, `callOn()`): from high behind the tee along the hole
 *   to over the green, the hole's hazards called out as they come into view (each fairway bunker, the water by it,
 *   the green's bunkers), then back to the ball.
 */
import { LAKES, along, bunkersOf, greenOf, lengthOf, nearestOn, onGreen, type Hole, type Pt } from './golf';

/** A point of a shot's path */
export interface PathPt {
  x: number;
  y: number;
  z: number;
}
/** The ground under a point */
export type Ground = (x: number, z: number) => number;

/** A tile on the HUD (metres) */
const TILE_M = 1.8;
const metres = (tiles: number) => `${Math.round(tiles * TILE_M)} m`;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ---------- The TV shot ---------- */

/** The TV shot: how long before it lands the cut to where it comes down (seconds), the least carry cut for; a ball
 * finishing this near the pin (tiles; a putt nearer) is slowed to `slow` of its pace from `slowFrom` out (a putt's
 * `slowFromPutt`), eased in over `ease` of its path's points */
export const TV = { cutBefore: 1.1, minCarry: 25, near: 3, nearPutt: 1.2, slow: 0.35, slowFrom: 7, slowFromPutt: 2.2, ease: 6 };

export interface TvPlan {
  /** The path's point the camera cuts at to where it comes down (-1: no cut) */
  cutAt: number;
  /** The point it starts slowing at (-1: never) */
  slowFrom: number;
  /** A putt's cut to low by the cup as it slows */
  cupCam: boolean;
}
/** How a shot's filmed: its path (a point every `per` seconds), where it lands (`landAt`, -1 none) and tops out, the
 * pin, holed or not, a putt or not, its carry, a penalty */
export function tvPlan(o: { path: PathPt[]; per: number; landAt: number; apexAt: number; pin: Pt; holed: boolean; putting: boolean; carry: number; penalty: boolean }): TvPlan {
  const n = o.path.length;
  let cutAt = -1;
  if (!o.putting && !o.penalty && o.carry >= TV.minCarry && o.landAt > 0) {
    cutAt = Math.max(o.apexAt + 1, o.landAt - Math.round(TV.cutBefore / o.per));
    if (cutAt >= o.landAt) cutAt = -1;
  }
  const end = o.path[n - 1];
  const d = (p: PathPt) => Math.hypot(p.x - o.pin[0], p.z - o.pin[1]);
  let slowFrom = -1;
  if (!o.penalty && n > 2 && (o.holed || d(end) < (o.putting ? TV.nearPutt : TV.near))) {
    const R = o.putting ? TV.slowFromPutt : TV.slowFrom;
    // (once it's down, for a full shot: the roll up to the cup, never the flight)
    const from = o.putting ? 1 : Math.max(1, o.landAt);
    for (let i = from; i < n - 1; i++)
      if (d(o.path[i]) < R) {
        slowFrom = i;
        break;
      }
    // (a putt that starts inside it, a tap: not worth slowing)
    if (slowFrom >= 0 && d(o.path[0]) < R) slowFrom = -1;
  }
  return { cutAt, slowFrom, cupCam: o.putting && slowFrom >= 0 };
}
/** How fast the ball's played at path point `f` (1 its own pace): eased down to `TV.slow` from the plan's `slowFrom` */
export function tvRate(plan: TvPlan, f: number): number {
  if (plan.slowFrom < 0 || f < plan.slowFrom) return 1;
  const u = clamp((f - plan.slowFrom) / TV.ease, 0, 1);
  return 1 + (TV.slow - 1) * u * u * (3 - 2 * u);
}
/** The strike's camera: low behind him down the aim, looking up the way it goes (`dir` the aim's unit) */
export const STRIKE = { back: 5.5, up: 1.1, ahead: 30, rise: 4 };
export function strikeCam(ball: PathPt, dir: readonly [number, number], ground: Ground): { pos: PathPt; look: PathPt } {
  const [bx, bz] = [ball.x - dir[0] * STRIKE.back, ball.z - dir[1] * STRIKE.back];
  return {
    pos: { x: bx, y: Math.max(ball.y, ground(bx, bz)) + STRIKE.up, z: bz },
    look: { x: ball.x + dir[0] * STRIKE.ahead, y: ball.y + STRIKE.rise, z: ball.z + dir[1] * STRIKE.ahead },
  };
}
/** A putt's camera by the cup: low past it and a little off the line, looking back down the line at the ball */
export const CUP = { past: 1.7, off: 0.7, up: 0.42 };
export function cupCam(pin: readonly [number, number], from: PathPt, ground: Ground): { pos: PathPt; look: PathPt } {
  const L = Math.hypot(pin[0] - from.x, pin[1] - from.z) || 1;
  const [fx, fz] = [(pin[0] - from.x) / L, (pin[1] - from.z) / L];
  const [x, z] = [pin[0] + fx * CUP.past - fz * CUP.off, pin[1] + fz * CUP.past + fx * CUP.off];
  const g = ground(pin[0], pin[1]);
  return { pos: { x, y: Math.max(g, ground(x, z)) + CUP.up, z }, look: { x: pin[0] - fx * 1.2, y: g + 0.05, z: pin[1] - fz * 1.2 } };
}

/* ---------- The green's read ---------- */

/** The read: its camera's height and distance out (and more of each for a longer putt), how fast it turns (radians a
 * second), how near and far it's drawn (`zoom`), the grid's step (tiles) and lift, the dots (phones fewer), their pace
 * (tiles a second at the steepest), their life (seconds) */
export const READ = { up: 2.6, upPer: 0.14, out: 4.5, outPer: 0.6, turn: 1.3, zoom: [0.55, 1.8] as const, step: 1, lift: 0.075, dots: 150, dotsLow: 70, pace: 1.6, life: [1.6, 3.2] as const };
/** Where the read's camera starts round the putt's middle (radians, as `readCam()`'s `angle`): side-on to the line,
 * on its low side, looking up the slope, so the break's seen bending toward the camera (`slope` the ground's rise:
 * golfgame-sim.ts `slopeAt()`) */
export function readStart(ball: Pt, pin: Pt, slope: [number, number]): number {
  const [dx, dz] = [pin[0] - ball[0], pin[1] - ball[1]];
  // (the two sides: right and left of the line)
  const [rx, rz] = [-dz, dx];
  const low = rx * -slope[0] + rz * -slope[1] >= 0 ? 1 : -1;
  return Math.atan2(rz * low, rx * low);
}
/** The read's camera: round the putt's middle at `angle`, `zoom` out, low over the green, looking at the middle */
export function readCam(ball: Pt, pin: Pt, angle: number, zoom: number, ground: Ground): { pos: PathPt; look: PathPt } {
  const [mx, mz] = [(ball[0] + pin[0]) / 2, (ball[1] + pin[1]) / 2];
  const span = Math.hypot(pin[0] - ball[0], pin[1] - ball[1]);
  const z = clamp(zoom, READ.zoom[0], READ.zoom[1]);
  const r = (READ.out + span * READ.outPer) * z;
  const g = ground(mx, mz);
  const [x, zz] = [mx + Math.cos(angle) * r, mz + Math.sin(angle) * r];
  return { pos: { x, y: Math.max(g, ground(x, zz)) + (READ.up + span * READ.upPer) * z, z: zz }, look: { x: mx, y: g, z: mz } };
}
/** The grid over a green: its lines each `READ.step` both ways, a segment wherever both its ends are on the green (its
 * fringe in), as pairs of points (`pos`, x y z each) with how steep it is at each (`steep`, 0 flat to 1 the steepest
 * shown) */
export function gridOf(h: Hole, slope: (x: number, z: number) => [number, number], ground: Ground): { pos: number[]; steep: number[] } {
  const g = greenOf(h).at;
  const R = Math.max(...h.green) + 2;
  const s = READ.step;
  const pos: number[] = [];
  const steep: number[] = [];
  const on = (x: number, z: number) => onGreen(h, x, z) < 1.04;
  const pt = (x: number, z: number) => {
    const [gx, gz] = slope(x, z);
    pos.push(x, ground(x, z) + READ.lift, z);
    steep.push(clamp(Math.hypot(gx, gz) * 25, 0, 1));
  };
  // (snapped to the step's grid, so a green's lines don't swim as the ball moves)
  const [x0, z0] = [Math.floor((g[0] - R) / s) * s, Math.floor((g[1] - R) / s) * s];
  for (let x = x0; x <= g[0] + R; x += s)
    for (let z = z0; z <= g[1] + R; z += s) {
      if (!on(x, z)) continue;
      if (on(x + s, z)) {
        pt(x, z);
        pt(x + s, z);
      }
      if (on(x, z + s)) {
        pt(x, z);
        pt(x, z + s);
      }
    }
  return { pos, steep };
}
/** A dot running downhill over the read's grid */
export interface Dot {
  x: number;
  z: number;
  age: number;
  life: number;
}
/** A dot moved on `dt` seconds down the slope (faster where it's steeper; flat ground barely moves it); true while it
 * lives and is still on the green */
export function flowDot(dot: Dot, h: Hole, slope: (x: number, z: number) => [number, number], dt: number): boolean {
  const [gx, gz] = slope(dot.x, dot.z);
  const st = Math.hypot(gx, gz);
  if (st > 1e-6) {
    const v = READ.pace * clamp(st * 25, 0.08, 1);
    dot.x -= (gx / st) * v * dt;
    dot.z -= (gz / st) * v * dt;
  }
  dot.age += dt;
  return dot.age < dot.life && onGreen(h, dot.x, dot.z) < 1.04;
}
/** A new dot somewhere on the green (`r` a seeded draw in [0, 1)) */
export function seedDot(h: Hole, r: () => number, dot: Dot = { x: 0, z: 0, age: 0, life: 0 }): Dot {
  const g = greenOf(h).at;
  const R = Math.max(...h.green);
  for (let n = 0; n < 24; n++) {
    const [x, z] = [g[0] + (r() * 2 - 1) * R, g[1] + (r() * 2 - 1) * R];
    if (onGreen(h, x, z) < 1) return Object.assign(dot, { x, z, age: 0, life: READ.life[0] + r() * (READ.life[1] - READ.life[0]) });
  }
  return Object.assign(dot, { x: g[0], z: g[1], age: 0, life: READ.life[0] });
}

/* ---------- The fly-over ---------- */

/** The fly-over: a moment at the start, its pace along the hole (tiles a second) and its least and most time, its
 * camera's height over the hole and behind the tee at the start, over the green at the end, how far on ahead it
 * looks, then a hold over the green and the glide back to the ball (seconds) */
export const TOUR = { start: 0.5, pace: 60, min: 2.8, max: 5.2, up: 24, back: 28, green: 16, ahead: 45, hold: 1.1, glide: 2.2 };
/** How long its run along the hole takes */
export const tourTime = (h: Hole) => clamp(lengthOf(h) / TOUR.pace, TOUR.min, TOUR.max);
/** Where along the hole its camera is at `u` (0 behind the tee, 1 over the green; tiles from the tee, negative behind) */
export const tourS = (h: Hole, u: number) => -TOUR.back + (lengthOf(h) + TOUR.back - 8) * clamp(u, 0, 1);
/** The fly-over's camera at `u` of its run (eased by the caller): high behind the tee, along the hole, down over the
 * green looking at the pin */
export function tourCam(h: Hole, u: number, pin: Pt, ground: Ground): { pos: PathPt; look: PathPt } {
  const L = lengthOf(h);
  const s = tourS(h, u);
  const t = along(h, 0);
  const at: Pt = s < 0 ? [t.at[0] + t.dir[0] * s, t.at[1] + t.dir[1] * s] : along(h, s).at;
  // (it looks on along the hole, and in to the pin as it comes over the green)
  const ahead = along(h, clamp(s + TOUR.ahead, 0, L)).at;
  const k = clamp((u - 0.55) / 0.45, 0, 1);
  const lk: Pt = [ahead[0] + (pin[0] - ahead[0]) * k, ahead[1] + (pin[1] - ahead[1]) * k];
  const up = TOUR.up + (TOUR.green - TOUR.up) * k;
  return { pos: { x: at[0], y: ground(at[0], at[1]) + up, z: at[1] }, look: { x: lk[0], y: ground(lk[0], lk[1]), z: lk[1] } };
}
/** A hazard called out on the fly-over */
export interface Hazard {
  kind: 'bunker' | 'water' | 'green';
  /** What's said: its name and, along the hole, how far from the tee */
  text: string;
  at: Pt;
  /** How far along the hole it is (tiles from the tee) */
  s: number;
}
/** The most called out on a hole, the water near enough the hole's line to call (past the lake's own reach, tiles) */
export const CALLS = { max: 4, water: 22 };
/** A hole's hazards along it, in order: each fairway bunker, each lake by its line, the green's bunkers as one */
export function hazardsOf(h: Hole): Hazard[] {
  const L = lengthOf(h);
  const out: Hazard[] = [];
  const bs = bunkersOf(h);
  const green: Pt[] = [];
  bs.forEach((b, i) => {
    if (h.bunkers[i][4] === 'g') return void green.push(b.at);
    const s = nearestOn(h, b.at[0], b.at[1]).s;
    out.push({ kind: 'bunker', text: `Bunker · ${metres(s)}`, at: b.at, s });
  });
  for (const l of LAKES) {
    const n = nearestOn(h, l.at[0], l.at[1]);
    if (n.d > Math.max(...l.r) + CALLS.water || n.s < -5 || n.s > L + 15) continue;
    out.push({ kind: 'water', text: `${l.name} · ${metres(Math.max(0, n.s))}`, at: l.at, s: n.s });
  }
  out.sort((a, b) => a.s - b.s);
  const calls = out.slice(0, CALLS.max - (green.length ? 1 : 0));
  if (green.length) {
    const at: Pt = [green.reduce((a, p) => a + p[0], 0) / green.length, green.reduce((a, p) => a + p[1], 0) / green.length];
    calls.push({ kind: 'green', text: green.length > 1 ? `${green.length} green bunkers` : 'Green bunker', at, s: L });
  }
  return calls;
}
/** Whether a hazard's called while the fly-over's camera is `camS` along the hole: from when it's in view ahead till
 * just after it's passed under */
export const callOn = (hz: Hazard, camS: number) => camS >= hz.s - TOUR.ahead - 25 && camS <= hz.s + 6;

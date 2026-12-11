/*
 * Over a high wall (docs/climb-plan.md Phase 1, DOM-free, tested in
 * tests/wallclimb.test.ts): the climb vault.ts hands a wall taller than he
 * is to. Staged, as a person goes over a wall he can't see over:
 *
 *   run in · jump, a foot kicked off its face, both hands catching the top ·
 *   pulled up, his feet walking up the face · a leg swung over, astride it
 *   low, turned along it · the other leg over, turned to face it from the
 *   far side · lowered to hang from his hands, his feet walking down · let
 *   go, dropped · landed in a crouch, turned on round the way he was going.
 *
 * - `wallPlan()`: when each stage ends (seconds) and where his feet's
 *   origin is at each, for a wall this high and thick and the ground either
 *   side of it.
 * - `wallAt()`: where he is at `t` seconds (world), and the way he faces.
 * - `wallPose()`: the pose there. His hands are put on the top by the arm
 *   reach, on spots that don't move while a hand's planted; his feet on its
 *   faces by the leg reach, stepping up and down it; the legs over the top
 *   are keyed (the rig's hips don't pitch, so he sits it like a saddle).
 *
 * Everything's worked out in the wall's own frame: `s` along his way from
 * where he set off, `L` to the left of it, `y` up (world heights).
 */
import * as THREE from 'three';
import { ANKLE_H, FIGURE_SCALE, HIP_Y, LEG_X, THIGH, type Limb, type Pose, reachArm, reachLeg, torsoFrame } from './skeleton';

const K = FIGURE_SCALE;
const { smoothstep, lerp, clamp } = THREE.MathUtils;

/**
 * The climb's numbers (tiles, seconds; his figure at the city's scale):
 * how far from the wall's face his feet's origin is at the take-off
 * (`stand`), hanging with his feet on it (`back`) and pushed up on it or
 * hung against it (`in`); how far below its top that origin is hanging
 * (`hang`), pushed up on straight arms (`support`) and sat astride
 * (`seat`); his hands' spots: in from the edge (`edge`), either side of
 * him (`wide`), ahead of him astride (`ahead`), over the top (`palm`); how
 * far from its face an ankle is with the ball of the foot on it (`toe`),
 * how high a step up it is (`step`), where the steps sit under him
 * (`foot`) and how far either side of his middle (`apart`); each stage's time, and the fall (`g`, as walk mode's).
 */
export const WALL = {
  stand: 0.21,
  back: 0.21,
  in: 0.115,
  hang: 0.87,
  support: 0.37,
  seat: 0.345,
  edge: 0.04,
  wide: 0.15,
  ahead: 0.3,
  palm: 0.012,
  toe: 0.1,
  step: 0.18,
  foot: 0.36,
  apart: 0.07,
  run: 2.6,
  jump: [0.22, 0.42],
  catch: 0.1,
  pull: [0.45, 0.8],
  mount: 0.6,
  shift: 0.12,
  dismount: 0.6,
  lower: [0.25, 0.5],
  land: 0.45,
  g: 8.92,
} as const;

/** What the climb needs of the way over (vault.ts's `Over` is one): the way he goes, from where, the wall's faces along it, its top, the ground either side */
export interface WallWay {
  dir: number;
  x0: number;
  z0: number;
  near: number;
  far: number;
  top: number;
  g0: number;
  g1: number;
  /** How far along the way he lands */
  len: number;
  /** Which way he turns going over (1 to his left, his right leg over first; -1 mirrored) */
  sgn?: 1 | -1;
  /** The way he was going when he came at it: he turns square to it as he runs in */
  from?: number;
}

/** The stages, in order */
export const STAGES = ['run', 'jump', 'catch', 'pull', 'mount', 'shift', 'dismount', 'lower', 'drop', 'land'] as const;
export type Stage = (typeof STAGES)[number];
export interface WallPlan {
  /** When each stage ends (seconds from the start); the last is the whole climb's time */
  ends: number[];
  /** His feet's origin at the take-off, hanging, pushed up, astride (as he gets on, as he gets off), pushed up on the far side, hanging there: `s` and `y` */
  stand: [number, number];
  hang: [number, number];
  support: [number, number];
  seat0: [number, number];
  seat1: [number, number];
  support1: [number, number];
  hang1: [number, number];
  dur: number;
}

/** The plan for a wall: each stage's end and the spots between them */
export function wallPlan(o: WallWay): WallPlan {
  const { near, far, top, g0, g1 } = o;
  const d = far - near;
  // (astride: his hips over its middle, or on a thick one no further in than a thigh's reach from the face he's getting on or off by)
  const half = Math.min(d / 2, 0.19);
  const stand: [number, number] = [near - WALL.stand, g0];
  const hang: [number, number] = [near - WALL.back, Math.max(g0, top - WALL.hang)];
  const support: [number, number] = [near - WALL.in, top - WALL.support];
  const seat0: [number, number] = [near + half, top - WALL.seat];
  const seat1: [number, number] = [far - half, top - WALL.seat];
  const support1: [number, number] = [far + WALL.in, top - WALL.support];
  const hang1: [number, number] = [far + WALL.back, Math.max(g1, top - WALL.hang)];
  const rise = hang[1] - g0;
  const fall = hang1[1] - g1;
  const times = [
    clamp(Math.abs(stand[0]) / WALL.run, 0.22, 0.32),
    clamp(Math.sqrt((2 * rise) / WALL.g) * 1.05, WALL.jump[0], WALL.jump[1]),
    WALL.catch,
    lerp(WALL.pull[0], WALL.pull[1], clamp((support[1] - hang[1]) / 0.45, 0, 1)),
    WALL.mount,
    WALL.shift + (seat1[0] - seat0[0]) * 1.2,
    WALL.dismount,
    lerp(WALL.lower[0], WALL.lower[1], clamp((support1[1] - hang1[1]) / 0.45, 0, 1)),
    Math.max(0.12, Math.sqrt((2 * fall) / WALL.g)),
    WALL.land,
  ];
  const ends: number[] = [];
  let t = 0;
  for (const x of times) ends.push((t += x));
  return { ends, stand, hang, support, seat0, seat1, support1, hang1, dur: t };
}

/** Which stage `t` seconds is in, and how far through it (0..1) */
export function stageAt(pl: WallPlan, t: number): { k: number; v: number } {
  const e = pl.ends;
  let k = 0;
  while (k < e.length - 1 && t >= e[k]) k++;
  const from = k ? e[k - 1] : 0;
  return { k, v: clamp((t - from) / Math.max(1e-6, e[k] - from), 0, 1) };
}

const ease = (v: number) => v * v * (3 - 2 * v);
/** How far round from facing the wall to facing away he's turned (0..1) by `t`: through the drop and most of the landing, at one pace however short the drop */
function turned(pl: WallPlan, t: number) {
  const from = pl.ends[7];
  return ease(clamp((t - from) / (pl.ends[8] - from + (pl.ends[9] - pl.ends[8]) * 0.8), 0, 1));
}
/** In the wall's frame at `t`: along, up, and how far he's turned (radians, to his left) */
function frameAt(o: WallWay, pl: WallPlan, t: number): { s: number; y: number; phi: number; k: number; v: number } {
  const { k, v } = stageAt(pl, t);
  const e = ease(v);
  let s = 0;
  let y = o.g0;
  let phi = 0;
  switch (STAGES[k]) {
    case 'run':
      s = pl.stand[0] * (v * 0.6 + e * 0.4);
      y = lerp(o.g0, pl.stand[1], e);
      break;
    case 'jump':
      // (up, slowing to the top of it: thrown at the wall)
      s = lerp(pl.stand[0], pl.hang[0], e);
      y = lerp(pl.stand[1], pl.hang[1], 1 - (1 - v) * (1 - v));
      break;
    case 'catch':
      [s, y] = pl.hang;
      y -= 0.02 * Math.sin(Math.PI * v);
      break;
    case 'pull':
      // (up first, then in over it)
      s = lerp(pl.hang[0], pl.support[0], smoothstep(v, 0.4, 1));
      y = lerp(pl.hang[1], pl.support[1], e);
      break;
    case 'mount':
      s = lerp(pl.support[0], pl.seat0[0], smoothstep(v, 0.15, 0.9));
      y = lerp(pl.support[1], pl.seat0[1], e) + 0.05 * Math.sin(Math.PI * v);
      phi = (Math.PI / 2) * smoothstep(v, 0.1, 0.95);
      break;
    case 'shift':
      s = lerp(pl.seat0[0], pl.seat1[0], e);
      y = pl.seat0[1];
      phi = Math.PI / 2;
      break;
    case 'dismount':
      s = lerp(pl.seat1[0], pl.support1[0], smoothstep(v, 0.1, 0.85));
      y = lerp(pl.seat1[1], pl.support1[1], e) + 0.05 * Math.sin(Math.PI * v);
      phi = Math.PI / 2 + (Math.PI / 2) * smoothstep(v, 0.05, 0.9);
      break;
    case 'lower':
      s = lerp(pl.support1[0], pl.hang1[0], smoothstep(v, 0, 0.6));
      y = lerp(pl.support1[1], pl.hang1[1], e);
      phi = Math.PI;
      break;
    case 'drop': {
      // (let go: the fall, pushed off out to where he lands, turning away from it)
      const fall = pl.hang1[1] - o.g1;
      s = lerp(pl.hang1[0], o.len, v);
      y = o.g1 + fall * (1 - v * v);
      phi = Math.PI + Math.PI * turned(pl, t);
      break;
    }
    default:
      s = o.len;
      y = o.g1;
      phi = Math.PI + Math.PI * turned(pl, t);
  }
  return { s, y, phi, k, v };
}

/** Where he is `t` seconds into the climb (world), the way he faces, and the stage */
export function wallAt(o: WallWay, t: number) {
  const pl = wallPlan(o);
  const f = frameAt(o, pl, t);
  const dx = Math.sin(o.dir);
  const dz = Math.cos(o.dir);
  // (square to it by the take-off, from whatever way he came at it)
  const skew = o.from === undefined || f.k > 0 ? 0 : (((o.from - o.dir + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return { x: o.x0 + dx * f.s, z: o.z0 + dz * f.s, y: f.y, face: o.dir + (o.sgn ?? 1) * f.phi + skew * (1 - ease(f.v)), stage: STAGES[f.k], s: f.s };
}

/* ---------- The pose ---------- */

const limb = (fwd: number, out: number, bend: number, foot?: number): Limb => ({ fwd, out, bend, foot });
/** `a` towards `b` by `w`, in place (a foot the limb doesn't place counts as hanging loose) */
function mix(a: Limb, b: Limb, w: number) {
  if (w <= 0) return a;
  a.fwd += (b.fwd - a.fwd) * w;
  a.out += (b.out - a.out) * w;
  a.bend += (b.bend - a.bend) * w;
  a.twist = (a.twist ?? 0) + ((b.twist ?? 0) - (a.twist ?? 0)) * w;
  a.reach = (a.reach ?? 0) + ((b.reach ?? 0) - (a.reach ?? 0)) * w;
  if (b.foot !== undefined || a.foot !== undefined) {
    const loose = (l: Limb) => l.foot ?? clamp((l.fwd - l.bend) * 0.55, -0.5, 0.5);
    a.foot = loose(a) + (loose(b) - loose(a)) * w;
    a.toe = (a.toe ?? 0) + ((b.toe ?? 0) - (a.toe ?? 0)) * w;
    a.footYaw = (a.footYaw ?? 0) * (1 - w);
    a.footRoll = (a.footRoll ?? 0) * (1 - w);
  }
  return a;
}
const set = (a: Limb, b: Limb) => mix(a, b, 1);

/** A leg hanging under him against a face (the knee a little bent, the toes down); tucked a little for the fall */
const HANG = limb(0.08, 0.05, 0.55, 0.43);
const FALL = limb(0.3, 0.08, 0.55, 0.1);
/** His arms swung back as he gathers; out for balance */
const BACK = limb(-0.6, 0.18, 0.45);
/** ...on the way up, his elbows folded (his hands up his chest, not through the wall) */
const FOLDED = limb(0.35, 0.4, 2.5);
/** ...and let go of the top: up, a little apart, before they come out for balance */
const LET_GO = limb(2.9, 0.6, 0.5);
const BALANCE = limb(0.55, 0.75, 0.55);

/**
 * A leg astride the wall, his hips `clear` (tiles) from the face on its
 * side: the thigh out across the top, splayed enough for the knee to clear
 * the edge and the shin to hang down the face; on a wall too thick for
 * that, laid along the top
 */
function astride(clear: number): Limb {
  const need = (clear + 0.06) / K - LEG_X;
  const th = Math.asin(clamp(need / THIGH, 0.4, 0.985));
  const knee = (LEG_X + THIGH * Math.sin(th)) * K;
  const hang = smoothstep(knee - clear, 0.025, 0.055);
  return limb(1.5, th, lerp(0.4, 1.5, hang), lerp(0.1, 0.45, hang));
}

const mRoot = new THREE.Matrix4();
const mTorso = new THREE.Matrix4();
const v3 = new THREE.Vector3();
const qYaw = new THREE.Quaternion();
const eu = new THREE.Euler();
const Y = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const want = limb(0, 0, 0);

interface Spot {
  s: number;
  L: number;
  y: number;
}
const spot = (s: number, L: number, y: number): Spot => ({ s, L, y });
const between = (a: Spot, b: Spot, w: number, lift = 0): Spot => ({ s: lerp(a.s, b.s, w), L: lerp(a.L, b.L, w), y: lerp(a.y, b.y, w) + lift * Math.sin(Math.PI * w) });
const cr = (a: number, b: number, c: number, d: number, u: number) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
/** Along a smooth line through `pts` (0..1 from the first to the last) */
function along(pts: Spot[], u: number): Spot {
  const n = pts.length - 1;
  const q = clamp(u, 0, 1) * n;
  const k = Math.min(n - 1, Math.floor(q));
  const f = q - k;
  const [a, b, c, d] = [pts[Math.max(0, k - 1)], pts[k], pts[k + 1], pts[Math.min(n, k + 2)]];
  return { s: cr(a.s, b.s, c.s, d.s, f), L: cr(a.L, b.L, c.L, d.L, f), y: cr(a.y, b.y, c.y, d.y, f) };
}

/**
 * A foot's spot on a face while he's hanging off the top, his feet's origin
 * at height `y`: steps up (or down) it `WALL.step` apart, the two feet half
 * a step out of turn, each planted where it is till the next step's last
 * part, then moved (off the face a little) to the next
 */
function wallStep(face: number, away: number, y: number, i: number, floor: number, L: number): Spot & { planted: boolean } {
  const q = (y - floor) / WALL.step + (i ? 0.5 : 0);
  const k = Math.floor(q);
  const f = q - k;
  const move = smoothstep(f, 0.62, 1);
  const at = floor + WALL.foot - WALL.step * 0.5 + (k - (i ? 0.5 : 0) + move) * WALL.step;
  return { s: face - away * (WALL.toe + 0.045 * Math.sin(Math.PI * move)), L, y: Math.max(floor + 0.07, at), planted: move <= 0 || move >= 1 };
}

/** What the pose has of his hands and feet at `t`: each one's spot in the wall's frame and how much it's held there (tests read it) */
export interface WallHold {
  hands: [{ at: Spot; w: number; planted: boolean }, { at: Spot; w: number; planted: boolean }];
  feet: [{ at: Spot; w: number; planted: boolean }, { at: Spot; w: number; planted: boolean }];
}

/** A spot in the wall's frame, in the world */
export function wallWorld(o: WallWay, at: Spot, out: THREE.Vector3) {
  const dx = Math.sin(o.dir);
  const dz = Math.cos(o.dir);
  const sg = o.sgn ?? 1;
  return out.set(o.x0 + dx * at.s + dz * at.L * sg, at.y, o.z0 + dz * at.s - dx * at.L * sg);
}

/**
 * The climb's pose `t` seconds in, `a` (0..1) of it over whatever `p`
 * holds; his figure stands at (`x`, `y`, `z`) facing `face` at `scale`
 * (as `wallAt()` gave them). Returns where his hands and feet are held.
 */
export function wallPose(p: Pose, o: WallWay, t: number, a: number, x: number, y: number, z: number, face: number, scale: number): WallHold | null {
  if (a <= 0) return null;
  const pl = wallPlan(o);
  const f = frameAt(o, pl, t);
  const st = STAGES[f.k];
  const v = f.v;
  const sg = o.sgn ?? 1;
  const top = o.top + WALL.palm;
  const mid = (o.near + o.far) / 2;
  const d = o.far - o.near;
  const edge = Math.min(WALL.edge, d / 2);
  // (rig index 0 is his right arm and leg; mirrored, the roles swap: `R` is the limb that goes over first)
  const R: 0 | 1 = sg > 0 ? 0 : 1;
  const Lf: 0 | 1 = sg > 0 ? 1 : 0;
  // His hands' spots: on the near edge either side of him; ahead of him astride, along the top; on the far edge
  const N = [spot(o.near + edge, -WALL.wide, top), spot(o.near + edge, WALL.wide, top)];
  const A = [spot(mid + Math.min(0.05, d / 4), WALL.ahead + 0.02, top), spot(mid - Math.min(0.05, d / 4), WALL.ahead - 0.03, top)];
  const F = [spot(o.far - edge, WALL.wide, top), spot(o.far - edge, -WALL.wide, top)];

  // The whole body's part of it: taken up as he gathers for the jump, given back as he stands from the landing
  const w = a * (st === 'run' ? smoothstep(v, 0.1, 0.6) : st === 'land' ? 1 - smoothstep(v, 0.55, 1) : 1);
  let lean = 0;
  let bob = 0;
  let twist = 0;
  let head = 0;
  let grip = 0.25;
  // (keyed limbs first: `hands` and `feet` say what's held where over them)
  const arms: [Limb, Limb] = [limb(0, 0.1, 0.2), limb(0, 0.1, 0.2)];
  const legs: [Limb, Limb] = [limb(0, 0.03, 0.05), limb(0, 0.03, 0.05)];
  const hands: WallHold['hands'] = [
    { at: N[0], w: 0, planted: false },
    { at: N[1], w: 0, planted: false },
  ];
  const feet: WallHold['feet'] = [
    { at: spot(0, 0, 0), w: 0, planted: false },
    { at: spot(0, 0, 0), w: 0, planted: false },
  ];
  /** His feet on the ground under him (a crouch: the legs reached down to them) */
  const onGround = (s: number, g: number, wide = 0.075) => {
    for (const i of [0, 1] as const) feet[i] = { at: spot(s, (i === R ? -1 : 1) * wide, g + ANKLE_H * scale), w: 1, planted: true };
  };
  const hold = (i: 0 | 1, at: Spot, wt = 1, planted = true) => (hands[i] = { at, w: wt, planted });
  switch (st) {
    case 'run':
      // Gathered for it: sunk onto bent legs, his arms swung back
      lean = 0.32;
      bob = -0.11;
      head = 0.25;
      set(arms[0], BACK);
      set(arms[1], BACK);
      onGround(f.s, o.g0);
      break;
    case 'jump': {
      // Up: his arms thrown up for the top, a foot kicked off its face, then the other; his hands on it by the top of the jump
      lean = lerp(0.32, 0.4, v);
      head = 0.55;
      for (const i of [0, 1] as const) set(arms[i], mix({ ...BACK }, FOLDED, smoothstep(v, 0, 0.25)));
      // (reached for from below: his hands up from his chest along its face, over the edge and down onto it)
      const c = smoothstep(v, 0.62, 0.97);
      const upTo = smoothstep(v, 0.15, 0.62);
      for (const i of [0, 1] as const) hold(i ? Lf : R, { s: lerp(o.near - 0.085, N[i].s, c), L: N[i].L, y: lerp(Math.min(top, f.y + 0.5), top + 0.07 * (1 - c), upTo) }, smoothstep(v, 0.1, 0.3), c >= 1);
      grip = lerp(0.25, 0.7, c);
      // (his legs straighten off the ground, then find the wall)
      for (const i of [0, 1] as const) {
        set(legs[i], limb(0.1, 0.04, 0.12, 0.5));
        const on = smoothstep(v, i === R ? 0.25 : 0.5, i === R ? 0.6 : 0.9);
        const stp = wallStep(o.near, 1, f.y, i === R ? 0 : 1, o.g0, i === R ? -WALL.apart : WALL.apart);
        feet[i] = { at: stp, w: on, planted: false };
      }
      break;
    }
    case 'catch':
    case 'pull': {
      // Hanging off it, then pulled up: his feet walking up its face till his hips come in to it
      const pv = st === 'pull' ? v : 0;
      lean = lerp(0.4, 0.72, smoothstep(pv, 0.2, 1));
      head = lerp(0.55, 0.1, pv);
      grip = 0.7;
      hold(R, N[0]);
      hold(Lf, N[1]);
      const off = smoothstep(pv, 0.5, 0.85);
      for (const i of [0, 1] as const) {
        set(legs[i], HANG);
        const stp = wallStep(o.near, 1, f.y, i === R ? 0 : 1, o.g0, i === R ? -WALL.apart : WALL.apart);
        feet[i] = { at: stp, w: 1 - off, planted: stp.planted && off <= 0 };
      }
      break;
    }
    case 'mount': {
      // A leg up and over as he turns along it; his other hand let go and planted ahead of him
      lean = lerp(0.72, 0.95, v);
      twist = -0.25 * Math.sin(Math.PI * v) * sg;
      head = 0.1;
      grip = 0.45;
      const far = astride(o.far - pl.seat0[0]);
      const nearL = astride(pl.seat0[0] - o.near);
      // (over first: its foot out to his side and up, over the top as he turns, down the far face)
      set(legs[R], mix({ ...HANG }, far, smoothstep(v, 0.75, 1)));
      const T = o.top;
      const way = [spot(o.near - 0.15, -0.06, T - 0.31), spot(o.near - 0.17, -0.22, T - 0.04), spot(o.near, -0.28, T + 0.14), spot(o.far + 0.06, -0.17, T + 0.1), spot(o.far + 0.11, 0.02, T - 0.1), spot(o.far + 0.08, 0.1, T - 0.11)];
      feet[R] = { at: along(way, smoothstep(v, 0.02, 0.9)), w: smoothstep(v, 0, 0.12) * (1 - smoothstep(v, 0.8, 1)), planted: false };
      set(legs[Lf], mix({ ...HANG }, nearL, smoothstep(v, 0.35, 1)));
      const m = smoothstep(v, 0.12, 0.97);
      hold(R, between(N[0], A[0], m, 0.09), 1, m <= 0 || m >= 1);
      const m2 = smoothstep(v, 0.65, 1);
      hold(Lf, between(N[1], A[1], m2, 0.03), 1, m2 <= 0 || m2 >= 1);
      break;
    }
    case 'shift': {
      lean = 0.95;
      head = 0.05;
      grip = 0.45;
      const c = lerp(pl.seat0[0], pl.seat1[0], ease(v));
      set(legs[R], astride(o.far - c));
      set(legs[Lf], astride(c - o.near));
      hold(R, A[0]);
      hold(Lf, A[1]);
      break;
    }
    case 'dismount': {
      // The other leg over as he turns on round to face it; his hands to its far edge
      lean = lerp(0.95, 0.72, v);
      twist = -0.25 * Math.sin(Math.PI * v) * sg;
      head = 0.1;
      grip = 0.45;
      const far = astride(o.far - pl.seat1[0]);
      const nearL = astride(pl.seat1[0] - o.near);
      // (its foot up off the near face, round behind him over the top as he turns, down the far face under him)
      set(legs[Lf], mix({ ...nearL }, HANG, smoothstep(v, 0.75, 1)));
      const T = o.top;
      const way = [spot(o.near - 0.07, 0.1, T - 0.11), spot(o.near - 0.03, -0.02, T + 0.15), spot(mid, -0.2, T + 0.21), spot(o.far + 0.08, -0.2, T + 0.1), spot(o.far + 0.15, -0.09, T - 0.18), spot(o.far + 0.16, -0.055, T - 0.31)];
      feet[Lf] = { at: along(way, smoothstep(v, 0.05, 0.92)), w: smoothstep(v, 0, 0.12) * (1 - smoothstep(v, 0.82, 1)), planted: false };
      set(legs[R], mix({ ...far }, HANG, smoothstep(v, 0, 0.65)));
      const m = smoothstep(v, 0.12, 0.6);
      hold(Lf, between(A[1], F[1], m, 0.06), 1, m <= 0 || m >= 1);
      const m2 = smoothstep(v, 0.28, 0.85);
      hold(R, between(A[0], F[0], m2, 0.03), 1, m2 <= 0 || m2 >= 1);
      break;
    }
    case 'lower': {
      // Let down on his arms to hang off it, his feet finding its face and walking down
      lean = lerp(0.72, 0.4, v);
      head = -0.2;
      grip = 0.7;
      hold(R, F[0]);
      hold(Lf, F[1]);
      const on = smoothstep(v, 0.2, 0.5);
      for (const i of [0, 1] as const) {
        set(legs[i], HANG);
        const stp = wallStep(o.far, -1, f.y, i === R ? 0 : 1, o.g1, i === R ? WALL.apart : -WALL.apart);
        feet[i] = { at: stp, w: on, planted: stp.planted && on >= 1 };
      }
      break;
    }
    case 'drop': {
      // Let go: off its face, his arms up and out, his legs gathered for the ground
      lean = lerp(0.4, 0.2, v);
      head = -0.15;
      const go = smoothstep(v, 0, 0.18);
      hold(R, F[0], 1 - go, false);
      hold(Lf, F[1], 1 - go, false);
      for (const i of [0, 1] as const) {
        set(arms[i], mix({ ...LET_GO }, BALANCE, smoothstep(v, 0.25, 0.8)));
        set(legs[i], mix({ ...HANG }, FALL, smoothstep(v, 0, 0.5)));
        const stp = wallStep(o.far, -1, pl.hang1[1], i === R ? 0 : 1, o.g1, i === R ? WALL.apart : -WALL.apart);
        feet[i] = { at: stp, w: 1 - go, planted: false };
      }
      break;
    }
    default: {
      // Down: sunk into it, his arms out, then up out of it turning away
      const sink = Math.sin(Math.PI * Math.min(1, v / 0.75)) * (v < 0.375 ? 1 : 1);
      lean = lerp(0.2, 0.5, sink);
      bob = -0.17 * sink - 0.02;
      for (const i of [0, 1] as const) set(arms[i], BALANCE);
      onGround(o.len, o.g1);
    }
  }

  // Onto the pose: the trunk, then the limbs as keyed
  p.lean += (lean - p.lean) * w;
  p.bob += (bob - p.bob) * w;
  p.twist += (twist - p.twist) * w;
  p.side *= 1 - w;
  p.sway = (p.sway ?? 0) * (1 - w);
  p.turn = (p.turn ?? 0) * (1 - w);
  p.headPitch += (head - p.headPitch) * w;
  p.headYaw *= 1 - w;
  for (const i of [0, 1] as const) {
    mix(p.arms[i], arms[i], w);
    mix(p.legs[i], legs[i], w);
  }
  if (hands[0].w > 0.5 || hands[1].w > 0.5) p.grip = [lerp(0.25, grip, hands[0].w * w), lerp(0.25, grip, hands[1].w * w)];

  // His hands onto their spots (the arm reach, from the chest as it now is), his feet onto theirs (the leg reach, from the hips)
  mRoot.compose(v3.set(x, y, z), qYaw.setFromAxisAngle(Y, face), ONE.clone().multiplyScalar(scale)).invert();
  torsoFrame(p, mTorso);
  mTorso.invert();
  for (const i of [0, 1] as const) {
    const h = hands[i];
    if (h.w * w > 0.01) {
      wallWorld(o, h.at, v3).applyMatrix4(mRoot).applyMatrix4(mTorso);
      const before = { ...p.arms[i] };
      reachArm(p, i, v3);
      const after = { ...p.arms[i] };
      p.arms[i] = mix(before, after, h.w * w);
    }
    const ft = feet[i];
    if (ft.w * w > 0.01) {
      wallWorld(o, ft.at, v3).applyMatrix4(mRoot);
      v3.set(v3.x - (p.sway ?? 0), v3.y - (HIP_Y + p.bob), v3.z);
      v3.applyEuler(eu.set(0, -(p.turn ?? 0), 0, 'XYZ'));
      v3.applyEuler(eu.set(0, 0, -p.side, 'XYZ'));
      const s = i === 0 ? -1 : 1;
      v3.x -= s * LEG_X;
      reachLeg(want, s, v3, p.side);
      // (on the ground flat; on a face the ball of the foot on it, the heel dropped)
      const flat = want.fwd - want.bend;
      want.foot = st === 'run' || st === 'land' ? flat : st === 'mount' || st === 'dismount' ? flat + 0.3 : flat - 0.9;
      want.toe = 0;
      mix(p.legs[i], want, ft.w * w);
    }
  }
  return { hands, feet };
}

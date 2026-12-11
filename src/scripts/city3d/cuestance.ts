/*
 * Pool down the cue (docs/table-fp-plan.md Phase 1, the owner's calls, 2026-12-08: "the player is holding the
 * cue", down the cue, an open bridge): where his eye, his hands and the cue are while he's down on a shot. DOM-free,
 * tested in tests/cuestance.test.ts; the camera is walk.ts's (through the arcade's view), the hands cuehands.ts's, the
 * cue tablegame3d.ts's.
 *
 * - **His metres.** Everything here is life-size metres on him (`CUE_FP`), made the world's by his figure's scale
 *   (`FIGURE_SCALE`): he's the same size at every table, whatever its size.
 * - **The shot's frame:** the cue ball's middle, the shot's way along the cloth (`dir`), its right (`right`), up.
 * - **The eye** is down over the cue: back from the cue ball along the shot and up over the cloth (`CUE_FP.eye`), on
 *   the cue's line, looking along it to a point ahead of the cue ball on the cloth (`CUE_FP.look`).
 * - **The bridge** is his left hand, open, flat on the cloth back from the cue ball: the cue rests in the V between
 *   its raised thumb and the base of its first finger (`BRIDGE.v`, in the hand's own frame: the wrist at the origin,
 *   +y out along the fingers, +z up off the back of the hand, +x the thumb's side; the cloth at `BRIDGE.floor`). The
 *   hand turns a little in towards the line (`CUE_FP.turn`), as a hand on a forearm from the left does.
 * - **The cue** runs from its tip (where the drawing has it, drawn back by the power, in first person only as far as
 *   `CUE_FP.gap` short of the V: `cuePull()`) up through the V to his right hand on the butt (`CUE_FP.grip` back from
 *   the tip, so the grip goes back with the cue as it's drawn).
 * - **His shoulders** (`CUE_FP.shoulderL`, `shoulderR`), from the eye along the shot, to its left and up: the left
 *   forward to reach the bridge, the right back over the grip.
 *
 * In third person (Phase 2) his body takes the same stance: `cueSpot()` where he stands for it (behind the grip, to
 * the left of the cue's line, `CUE_TP`; pushed back clear of the table along the cue where that's in it),
 * `cueRoute()` the way there round the table, never through it, and `cueView()` the camera back over his right
 * shoulder. The table is a `TableRect`: its middle, its length's way and its half sizes to the rail's outside.
 */
import { FIGURE_SCALE } from './figure';

export type V3 = { x: number; y: number; z: number };

/** The open bridge in its own frame (his metres): where the cue's middle rests in the V, and where the cloth is */
export const BRIDGE = { v: [0.034, 0.088, 0.052] as const, floor: -0.032 };

export const CUE_FP = {
  /** The eye: back from the cue ball's middle along the shot, and up over the cloth (his metres) */
  eye: { back: 0.6, up: 0.3 },
  /** Where it looks: ahead of the cue ball along the shot, up over the cloth */
  look: { ahead: 0.75, up: 0 },
  /** The bridge's V: back from the cue ball's middle */
  bridge: 0.22,
  /** Drawn right back, the tip stops this short of the V (a real stroke's back swing, never out of the bridge) */
  gap: 0.07,
  /** The bridge hand turned in towards the line (radians, its fingers towards the shot's right) */
  turn: 0.32,
  /** His right hand on the butt: back along the cue from its tip */
  grip: 1.1,
  /** His shoulders from the eye: along the shot (+ ahead), to its left (+), up (+) */
  shoulderL: [-0.1, 0.19, -0.15] as const,
  shoulderR: [-0.3, -0.17, -0.02] as const,
};

export interface CueStance {
  eye: V3;
  at: V3;
  /** The V of the bridge, the cue's middle where it rests */
  bridge: V3;
  /** The bridge hand: its wrist, its fingers' way (+y) and its right (+x), in the world; the world's units a metre of his */
  hand: { wrist: V3; fwd: V3; right: V3 };
  /** The cue: its tip and its line, from the butt towards the tip (unit) */
  tip: V3;
  cue: V3;
  /** Where his right hand holds the butt */
  grip: V3;
  shoulderL: V3;
  shoulderR: V3;
  /** The world's length of one of his metres */
  scale: number;
}

/**
 * How far the cue's tip draws back at full power in first person, in the drawing's terms (tablegame3d.ts `cueAt()`'s
 * `pull`, times the pieces' size `s`): from its rest to `CUE_FP.gap` short of the V
 */
export const cuePull = (s: number, scale = FIGURE_SCALE) => Math.max(0, ((CUE_FP.bridge - CUE_FP.gap) * scale) / s - 0.02);

const add = (a: V3, b: V3, k = 1): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const len = (a: V3) => Math.hypot(a.x, a.y, a.z);
const unit = (a: V3): V3 => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

/**
 * His stance down a shot: `ball` the cue ball's middle and `cloth` the cloth's height (the world), `aim` the shot's
 * way on the floor (x, z: any length), `tip` the cue's tip at rest by the ball; `scale` his figure's; `drawn` how far
 * (the world) the cue's drawn back along its line
 */
export function cueStance(ball: V3, cloth: number, aim: { x: number; z: number }, tip: V3, scale = FIGURE_SCALE, drawn = 0): CueStance {
  const s = scale;
  const a = Math.hypot(aim.x, aim.z) || 1;
  const dir: V3 = { x: aim.x / a, y: 0, z: aim.z / a };
  const right: V3 = { x: -dir.z, y: 0, z: dir.x };
  const left: V3 = { x: dir.z, y: 0, z: -dir.x };
  const up: V3 = { x: 0, y: 1, z: 0 };
  const onCloth = (back: number, h: number): V3 => ({ x: ball.x - dir.x * back * s, y: cloth + h * s, z: ball.z - dir.z * back * s });
  const eye = onCloth(CUE_FP.eye.back, CUE_FP.eye.up);
  const at = onCloth(-CUE_FP.look.ahead, CUE_FP.look.up);
  // (the V: on the shot's line, as high over the cloth as the hand flat on it holds it)
  const bridge = onCloth(CUE_FP.bridge, BRIDGE.v[2] - BRIDGE.floor);
  // (the hand turned in: its fingers' way and its right, and its wrist back from the V by the V's place in it)
  const c = Math.cos(CUE_FP.turn);
  const t = Math.sin(CUE_FP.turn);
  const fwd = unit(add({ x: dir.x * c, y: 0, z: dir.z * c }, right, t));
  const hr: V3 = { x: -fwd.z, y: 0, z: fwd.x };
  let wrist = add(bridge, hr, -BRIDGE.v[0] * s);
  wrist = add(wrist, fwd, -BRIDGE.v[1] * s);
  wrist = add(wrist, up, -BRIDGE.v[2] * s);
  // (the cue from its tip at rest up through the V, and on back to his grip; drawn back, it slides back along its line)
  const cue = unit({ x: tip.x - bridge.x, y: tip.y - bridge.y, z: tip.z - bridge.z });
  const at0 = tip;
  tip = add(at0, cue, -drawn);
  const grip = add(tip, cue, -CUE_FP.grip * s);
  const from = (o: readonly [number, number, number]) => add(add(add(eye, dir, o[0] * s), left, o[1] * s), up, o[2] * s);
  return { eye, at, bridge, hand: { wrist, fwd, right: hr }, tip, cue, grip, shoulderL: from(CUE_FP.shoulderL), shoulderR: from(CUE_FP.shoulderR), scale: s };
}

/* ---------- His body over the cue (third person, Phase 2) ---------- */

export const CUE_TP = {
  /** Where he stands (his feet's middle): back from the grip along the cue, and to the cue's left (his metres) */
  behind: 0.3,
  left: 0.14,
  /** His feet this far clear of the rail's outside: where he stands and the way round */
  clear: 0.18,
  /** The aim can turn his spot this far (his metres) before he steps round to the new one; nearer, he shuffles */
  drift: 0.3,
  /** Pushed back from the table further than this (his metres: the cue ball out in the middle), the shot's beyond his
   * reach over the rail: he stands and the cue plays on its own, as the house's does */
  reach: 0.3,
  /** The camera: back from the bridge along the shot, out to its right, up over the cloth; looking ahead of it */
  cam: { back: 2.4, side: 0.45, up: 1.55, ahead: 0.7 },
};

/** A table on the floor: its middle, its length's way (unit), the rail's outside half its length and half across */
export interface TableRect {
  x: number;
  z: number;
  ax: number;
  az: number;
  hx: number;
  hz: number;
}
export type Spot = { x: number; z: number };

const local = (r: TableRect, p: Spot) => {
  const dx = p.x - r.x;
  const dz = p.z - r.z;
  return { u: dx * r.ax + dz * r.az, v: -dx * r.az + dz * r.ax };
};
const world = (r: TableRect, u: number, v: number): Spot => ({ x: r.x + u * r.ax - v * r.az, z: r.z + u * r.az + v * r.ax });
/** In the table, grown by `m` all round */
export const inTable = (r: TableRect, p: Spot, m = 0) => {
  const l = local(r, p);
  return Math.abs(l.u) < r.hx + m && Math.abs(l.v) < r.hz + m;
};

/** The cue's way along the floor (unit, butt to tip) */
const flat = (st: CueStance): Spot => {
  const l = Math.hypot(st.cue.x, st.cue.z) || 1;
  return { x: st.cue.x / l, z: st.cue.z / l };
};

/**
 * Where he stands for the shot (his feet's middle, the world) and the way he faces (`face`: his forward is
 * (sin, cos), walk.ts's): behind the grip, left of the line, and back along the cue till he's clear of the table;
 * `pushed` how far back that took him (the world), and whether the shot's in his `reach` from there
 */
export function cueSpot(st: CueStance, r: TableRect): Spot & { face: number; pushed: number; reach: boolean } {
  const s = st.scale;
  const d = flat(st);
  let p: Spot = { x: st.grip.x - d.x * CUE_TP.behind * s + d.z * CUE_TP.left * s, z: st.grip.z - d.z * CUE_TP.behind * s - d.x * CUE_TP.left * s };
  const m = CUE_TP.clear * s;
  let pushed = 0;
  if (inTable(r, p, m)) {
    // (out of the grown table backwards along the cue: where that ray leaves it)
    const l = local(r, p);
    const du = -(d.x * r.ax + d.z * r.az);
    const dv = -(-d.x * r.az + d.z * r.ax);
    const exit = (q: number, dq: number, h: number) => (dq > 1e-9 ? (h - q) / dq : dq < -1e-9 ? (-h - q) / dq : Infinity);
    pushed = Math.min(exit(l.u, du, r.hx + m), exit(l.v, dv, r.hz + m)) + 1e-3;
    p = { x: p.x - d.x * pushed, z: p.z - d.z * pushed };
  }
  return { ...p, face: Math.atan2(d.x, d.z), pushed, reach: pushed <= CUE_TP.reach * s };
}

/** Does the walk from `a` to `b` cross the table (grown by `m`)? */
function crosses(r: TableRect, a: Spot, b: Spot, m: number): boolean {
  const p = local(r, a);
  const q = local(r, b);
  let t0 = 0;
  let t1 = 1;
  for (const [o, e, h] of [
    [p.u, q.u - p.u, r.hx + m],
    [p.v, q.v - p.v, r.hz + m],
  ]) {
    if (Math.abs(e) < 1e-9) {
      if (Math.abs(o) >= h) return false;
      continue;
    }
    let a0 = (-h - o) / e;
    let a1 = (h - o) / e;
    if (a0 > a1) [a0, a1] = [a1, a0];
    t0 = Math.max(t0, a0);
    t1 = Math.min(t1, a1);
    if (t0 >= t1) return false;
  }
  return true;
}

/**
 * The way round the table from `from` to `to`: the corners to walk by (none if the straight way's clear), the
 * shortest of going by one corner or two
 */
export function cueRoute(r: TableRect, from: Spot, to: Spot, scale = FIGURE_SCALE): Spot[] {
  const m = CUE_TP.clear * scale;
  // (the walk's own test a little inside the corners it goes by, so walking from corner to corner along a side is clear)
  const t = m * 0.6;
  if (!crosses(r, from, to, t)) return [];
  const corners = [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([a, b]) => world(r, a * (r.hx + m), b * (r.hz + m)));
  const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
  let best: Spot[] = [];
  let bestLen = Infinity;
  for (let i = 0; i < 4; i++) {
    const c = corners[i];
    if (!crosses(r, from, c, t) && !crosses(r, c, to, t)) {
      const l = dist(from, c) + dist(c, to);
      if (l < bestLen) (bestLen = l), (best = [c]);
    }
    for (const j of [(i + 1) % 4, (i + 3) % 4]) {
      const c2 = corners[j];
      if (!crosses(r, from, c, t) && !crosses(r, c2, to, t)) {
        const l = dist(from, c) + dist(c, c2) + dist(c2, to);
        if (l < bestLen) (bestLen = l), (best = [c, c2]);
      }
    }
  }
  return best;
}

/** The camera on him down the shot in third person: back over his right shoulder, looking down the line */
export function cueView(st: CueStance): { eye: V3; at: V3 } {
  const s = st.scale;
  const d = flat(st);
  const c = CUE_TP.cam;
  const cloth = st.bridge.y - (BRIDGE.v[2] - BRIDGE.floor) * s;
  return {
    eye: { x: st.bridge.x - d.x * c.back * s - d.z * c.side * s, y: cloth + c.up * s, z: st.bridge.z - d.z * c.back * s + d.x * c.side * s },
    at: { x: st.bridge.x + d.x * c.ahead * s, y: cloth, z: st.bridge.z + d.z * c.ahead * s },
  };
}

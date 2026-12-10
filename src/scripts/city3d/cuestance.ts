/*
 * Pool in first person (docs/table-fp-plan.md Phase 1, the owner's calls, 2026-12-08: "the player is holding the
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

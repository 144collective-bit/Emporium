/*
 * Bowling in first person (docs/table-fp-plan.md Phase 4, the owner's call, 2026-12-08): from his eyes on the
 * approach, the ball in his right hand, the steps, the swing back and the release at the foul line, the ball rolling on
 * down the lane in view. DOM-free, tested in tests/bowlstance.test.ts; the camera is walk.ts's (through the arcade's
 * view), the arm bowlhands.ts's, the ball on the lane gamefloors3d.ts's. The rules (arcade-bowl.ts) are unchanged: the
 * ball's rolled from the foul line the moment the button's let go, and this only dresses that up.
 *
 * - **The lane's frame.** `point(x, z, h)` is a point of your lane (gamefloors.ts `lanePoint()`): the rules' metres
 *   across (+ right) and down it (z, 0 the foul line), `h` the world's height over the floor. His feet stand on its
 *   middle; `ahead` is down the lane, `right` across it, `up` the world's.
 * - **His metres.** His body's sizes are life-size metres on him (`BOWL_FP`), made the world's by his figure's scale,
 *   as dartstance.ts's are; where he stands along the lane is in the rules' metres.
 * - **Lining up** (`aim`): his feet back on the approach (`start`), the ball held before his chest in his right hand
 *   (`hold`), his eye on the arrows (`look`).
 * - **Holding the button** (`power`): he walks up the approach (`walk` seconds, `steps` steps, the eye bobbing), the
 *   ball pushed away and swung back on his straight arm as far as the power's up (`swing`: forward at none, back past
 *   his hip at full), and forward again as it falls.
 * - **Let go** (`roll`, the rules' `t` since): the slide to the line (`slide`, crouched and leant in), the arm swung
 *   through from wherever it was (`through` seconds; held back a moment on a quick let-go till he's slid up to the
 *   line: `armTime()`) and on up ahead (`follow`); the ball leaves his fingers just past
 *   the bottom (`free`) and is drawn from there onto the rules' ball (`catch` seconds); the view lifts from the arrows to
 *   the pins as it goes; the arm drops out of view (`down`) and he stands up to watch.
 * - **Once the arm's dropped** after a ball, and when it's over: his hand's empty (`hand` null), the ball as the rules
 *   have it; the next ball's back in his hand at the start as you line up.
 */
import { FIGURE_SCALE } from './figure';
import { ARM } from './fparm';
import { BALL_R, HEAD, START_X } from './arcade-bowl';
import { LANE_K } from './gamefloors';

export type V3 = { x: number; y: number; z: number };
/** A point of your lane: the rules' x across, z down it, the world's `h` up (gamefloors.ts `lanePoint()`) */
export type LanePointFn = (x: number, z: number, h: number) => V3;
/** What of the game the stance needs (arcade-bowl.ts `State`) */
export interface BowlNow {
  phase: 'aim' | 'power' | 'roll' | 'over';
  power: number;
  pt: number;
  you: { t: number; ball3: { x: number; z: number; live: boolean; gutter: boolean } };
}

export const BOWL_FP = {
  /** His eye over his feet (his metres; walk.ts's first person, the world's 0.05 on top) */
  eye: 1.2,
  /** His feet along the lane lining up, and at the slide (the rules' metres, the foul line 0); across it (his feet's x) */
  start: -1.6,
  slide: -0.38,
  x: 0,
  /** The walk up while the button's held: its seconds, its steps, the eye's bob on each */
  walk: 1.1,
  steps: 4,
  bob: 0.025,
  /** The ball held before his chest: its hand from the eye (ahead, right, down) */
  hold: { ahead: 0.45, right: 0.19, down: 0.33 },
  /** His right shoulder from the eye (ahead, right, down); the straight arm's share of his arm's full reach */
  shoulder: { ahead: -0.04, right: 0.19, down: 0.24 },
  straight: 0.95,
  /** The swing on the straight arm, radians from hanging down (+ forward): pushed away at no power, back at full; how
   * long the push away from the chest takes */
  swing: { push: 0.45, back: -1.7, pushTime: 0.3 },
  /** Let go: the slide's seconds, the crouch and the lean in at it (his metres), when he stands again and how long */
  slideTime: 0.3,
  crouch: 0.15,
  lean: 0.12,
  stand: { at: 1.3, time: 0.6 },
  /** The arm swung through to `follow` over `through` seconds, let go at `free` past the bottom; then dropped to `rest`
   * by `down` seconds, gone after */
  through: 0.45,
  follow: 1.85,
  free: 0.15,
  rest: 0.3,
  down: 1.0,
  /** How long the ball takes from his fingers onto its line down the lane */
  catch: 0.3,
  /** Where the eye looks: the arrows (the rules' metres down the lane) lining up, the pins as the ball goes on */
  look: { arrows: 4.5, pins: HEAD - 2, from: 2, to: 12 },
  /** The lane bed's height over the floor (gamefloors3d.ts's `BED`) */
  bed: 0.05,
};

export interface BowlStance {
  eye: V3;
  at: V3;
  /** His right shoulder, and his hand (the wrist) with the back of the hand's way; null while it's not his to bowl */
  shoulder: V3;
  hand: { wrist: V3; back: V3 } | null;
  /** Your ball where it's drawn (in his hand, or on its way from his fingers to the rules' ball); null: as the rules
   * have it */
  ball: V3 | null;
  /** Down the lane, across it (the world's, flat) */
  ahead: V3;
  right: V3;
  /** The world's length of one of his metres; the ball's radius in the world */
  scale: number;
  ballR: number;
}

const add = (a: V3, b: V3, k = 1): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (a: V3) => Math.hypot(a.x, a.y, a.z);
const unit = (a: V3): V3 => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};
const mix = (a: V3, b: V3, k: number): V3 => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
const UP: V3 = { x: 0, y: 1, z: 0 };
export const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
/** The time share at which `smooth` reaches `u` */
function unsmooth(u: number): number {
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (smooth(m) < u) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** The swing's angle for a power (0 to 1) */
export const swingAt = (power: number) => BOWL_FP.swing.push + (BOWL_FP.swing.back - BOWL_FP.swing.push) * clamp01(power);
/** How far up the approach he's walked, 0 at the start to 1 at the slide: while held (`pt` seconds), and on through the
 * slide once let go (`t` seconds after, from where he'd got to) */
export function walked(pt: number, t: number | null): number {
  const w = smooth(clamp01(pt / BOWL_FP.walk));
  return t === null ? w : w + (1 - w) * smooth(clamp01(t / BOWL_FP.slideTime));
}
/** The arm's angle `t` seconds after letting go from `from`: through, on up to `follow`, and dropping to `rest` */
export function throughAt(from: number, t: number): number {
  const f = BOWL_FP;
  if (t <= f.through) return from + (f.follow - from) * smooth(t / f.through);
  return f.follow + (f.rest - f.follow) * smooth((t - f.through) / (f.down - f.through));
}
/** When the ball leaves his fingers (seconds after letting go): the arm's first past `free` */
export function freeAt(from: number): number {
  const f = BOWL_FP;
  if (from >= f.free) return 0;
  return f.through * unsmooth((f.free - from) / (f.follow - from));
}
/** The arm's clock `t` seconds after letting go: held back on a quick let-go (`pt` seconds held, at `power`) till he's
 * slid near enough to the line that the ball leaves his fingers at it */
export function armTime(pt: number, power: number, t: number): number {
  const wait = Math.max(0, BOWL_FP.slideTime * (1 - walked(pt, null)) - freeAt(swingAt(power)));
  return Math.max(0, t - wait);
}
/** How crouched he is at the slide, 0 to 1, `t` seconds after letting go */
export const crouchAt = (t: number) => smooth(t / BOWL_FP.slideTime) * (1 - smooth((t - BOWL_FP.stand.at) / BOWL_FP.stand.time));

/** His stance on the approach in first person: `point` your lane's points, `now` the game; `scale` his figure's */
export function bowlStance(point: LanePointFn, now: BowlNow, scale = FIGURE_SCALE): BowlStance {
  const f = BOWL_FP;
  const s = scale;
  const ballR = BALL_R * LANE_K;
  const o = point(0, 0, 0);
  const ahead = unit(sub(point(0, 1, 0), o));
  const right = unit(sub(point(1, 0, 0), o));
  const rolled = now.phase === 'roll' ? now.you.t : null;
  // (the button's clock: the rules keep the last hold's while lining up the next ball, so lining up's always fresh)
  const pt = now.phase === 'power' || now.phase === 'roll' ? now.pt : 0;
  // Where his feet are, how far he's crouched and leant in, the eye's bob on his steps
  const w = walked(pt, rolled);
  const crouch = rolled === null ? 0 : crouchAt(rolled);
  const bob = now.phase === 'power' ? f.bob * Math.abs(Math.sin(Math.PI * f.steps * w)) : 0;
  const feet = point(f.x, f.start + (f.slide - f.start) * w, 0);
  const eye = add(add(feet, UP, (f.eye - f.crouch * crouch - bob) * s + 0.05), ahead, f.lean * crouch * s);
  // (the eye on the arrows lining up; lifted to the pins as the ball goes on down the lane)
  const b = now.you.ball3;
  const gone = rolled !== null ? (b.live ? smooth((b.z - f.look.from) / (f.look.to - f.look.from)) : rolled > 0.5 ? 1 : 0) : 0;
  const at = point(START_X * 0.5, f.look.arrows + (f.look.pins - f.look.arrows) * gone, 0);
  const off = (q: { ahead: number; right: number; down: number }): V3 => add(add(add(eye, ahead, q.ahead * s), right, q.right * s), UP, -q.down * s);
  const shoulder = off(f.shoulder);
  const L = (ARM.upper + ARM.fore) * f.straight * s;
  const swung = (a: number): V3 => add(add(shoulder, ahead, Math.sin(a) * L), UP, -Math.cos(a) * L);
  const chest = off(f.hold);
  const base = { eye, at, shoulder, ahead, right, scale: s, ballR };
  if (now.phase === 'over') return { ...base, hand: null, ball: null };
  // The ball on his hand: on the palm at his chest, hung from his fingers on the swing
  const floor = o.y + f.bed + ballR;
  const carried = (wrist: V3, k: number): { wrist: V3; ball: V3 } => {
    const onPalm = add(add(wrist, UP, ballR + 0.02 * s), ahead, 0.03 * s);
    const hung = add(wrist, unit(sub(wrist, shoulder)), ballR * 0.75);
    let ball = mix(onPalm, hung, k);
    // (never through the lane: hand and ball lifted together)
    const lift = Math.max(0, floor - ball.y);
    if (lift > 0) (ball = add(ball, UP, lift)), (wrist = add(wrist, UP, lift));
    return { wrist, ball };
  };
  // (lining up the back of his hand's under the ball, down; swinging it's behind the ball, back up the lane)
  const backOf = (k: number) => unit(add({ x: -UP.x, y: -UP.y, z: -UP.z }, ahead, -2 * k));
  const push = smooth(clamp01(pt / f.swing.pushTime));
  const from = swingAt(now.power);
  // (held: from his chest out onto the swing; let go: on through from wherever it was)
  const before = mix(chest, swung(from), push);
  if (rolled === null) {
    const c = carried(before, push);
    return { ...base, hand: { wrist: c.wrist, back: backOf(push) }, ball: c.ball };
  }
  const ta = armTime(pt, now.power, rolled);
  if (ta > f.down) return { ...base, hand: null, ball: null };
  // (on through from where it was let go: the hold's leftover eased out as the arm comes through)
  const handAt = (t: number) => {
    const caught = smooth(t / f.through);
    return carried(add(swung(throughAt(from, t)), sub(before, swung(from)), 1 - caught), 1 - (1 - push) * (1 - caught));
  };
  const c = handAt(ta);
  const hand = { wrist: c.wrist, back: backOf(1) };
  // The ball: in his fingers till it's let go; then from there onto the rules' ball, drawn on the lane
  const tFree = freeAt(from);
  if (ta < tFree) return { ...base, hand, ball: c.ball };
  const k = smooth((ta - tFree) / f.catch);
  if (k >= 1) return { ...base, hand, ball: null };
  const onLane = point(b.x, Math.max(b.z, -0.4), (b.gutter ? 0.025 : f.bed) + ballR);
  return { ...base, hand, ball: mix(handAt(tFree).ball, onLane, k) };
}

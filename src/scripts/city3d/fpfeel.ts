/*
 * First person's feel on foot (docs/fp-arms-plan.md Phase 1, the owner's call, 2026-12: "premium... the walking
 * animations are robotic"): his steps' clock and what the view does with each step. DOM-free, tested in
 * tests/fpfeel.test.ts; fpstep.ts runs both for walk.ts, fistsview.ts swings the arms on the clock (fparm.ts `swingArm()`).
 *
 * - **The stride clock** (`newStride()`, `strideStep()`): his feet as the motion capture plants them (animator.ts
 *   `feet[i].locked`, 0 the left, 1 the right) are the beat. Between footfalls the clock runs at the rate his last
 *   steps went, and each footfall pulls it onto that foot over a moment (never a jump), so the arms and the view keep
 *   time with his legs whatever the take. Its phase is in steps: 0 the left foot down, 1 the right, round to 2. With
 *   the procedural walk standing in, `strideFollow()` reads its cycle instead.
 * - **The view's step** (`STEP_FEEL`, `stepCam()`): the head carried side to side over each pair of steps, over the
 *   foot he stands on, the view rolling a little with it; with the hips' rise and fall (fpstep.ts `BOB`) the eye
 *   traces a figure of eight. Each footfall drops the eye a touch and nods the view on a spring, harder the faster he
 *   goes; going into a sprint the view widens with a quick punch and settles back to the sprint's own width. A walk
 *   is the smallest, a sprint the biggest, a jog between.
 *
 * Lengths are tiles before his scale (fpstep.ts multiplies by `FIGURE_SCALE`), angles radians, the punch degrees. Walk.ts
 * runs none of it under reduced motion, and no jolts (the footfall's dip and nod) with Settings > Camera shake off.
 * Every number here can be tuned live on `?fp` (fptune.ts).
 */

/**
 * Running with his hands down (docs/fp-arms-plan.md Phase 1, the owner's call, 2026-12: "premium... his arms when
 * running look too basic", the feel of a tight FPS sprint with a bounce of cartoon; it took over the earlier pump that
 * only went up and down): each arm swings on his steps' clock (fpfeel.ts `strideStep()`), the right forward as his left
 * foot lands. Its fist drives up and in across the body to `fwd`, at his chest, the elbow about square, under the
 * view (the owner's call, 2026-12-07: "the arms are too far out in front of him. They don't have to be in shot at all
 * times as long as they act naturally"; sprinting up to his chin, the fists peeking in at the top), quickly and with a touch of pop
 * past it (`drive`: the share of the swing the drive takes; `snap`: the overshoot), then falls back slower to `back`,
 * beside his hip (behind it sprinting), out of shot below; the way forward runs a touch in and under the way back (`loop`: out, up, ahead at the middle of
 * the way back, the other way on the drive), so the fist draws a loop, not a line. The forearm rolls the back of the
 * fist up as it comes forward (`roll`) and the shoulder comes forward with its arm (`shoulder`: in, up, ahead at the
 * front). Walking it's gentler (Phase 2): an even pendulum, the drive half the swing (`walkDrive`), hardly any pop
 * (`walkSnap`), the loop and the roll `walkLoop` of a run's and the footfall's bounce `walkBounce` of it, the hands
 * low and out of the view. A sprint's start throws the arms into it: for a moment the swing reaches further,
 * the front up and ahead and across (`boost`, metres at its height: fpfeel.ts `MOMENTS.sprint`). Sprinting the fists go higher and further across (`sprintFwd`, `sprintBack`), walking lower and smaller
 * (`walkFwd`, `walkBack`). The two arms are never twins: the left a touch smaller (`asym`) and a touch late (`lag`,
 * steps). The elbow always bent (`pole`: down, back and out), the fist loose; each footfall the arms drop a touch and
 * spring back (`bounce`, metres a second, fistsview.ts). For the arm on the right, the eye's frame; the left mirrors
 * it. Every number can be tuned live on `?fp` (fptune.ts). The swing itself is fparm.ts `swingArm()`; its numbers are
 * here, with no three.js, so the tuning panel's chunk stays light.
 */
export const SWING = {
  shoulderAt: [0.2, -0.21, 0.06],
  back: [0.22, -0.55, 0.04],
  fwd: [0.12, -0.42, -0.22],
  sprintBack: [0.23, -0.56, 0.09],
  sprintFwd: [0.09, -0.27, -0.28],
  walkBack: [0.21, -0.53, -0.01],
  walkFwd: [0.17, -0.5, -0.14],
  loop: [0.028, 0.018, 0.004],
  drive: 0.42,
  snap: 0.9,
  roll: 0.55,
  walkDrive: 0.5,
  walkSnap: 0.12,
  walkLoop: 0.5,
  walkBounce: 0.35,
  boost: [-0.015, 0.035, -0.035],
  tight: [0.5, 0, 0],
  shoulder: [0.012, 0.006, 0.03],
  asym: 0.08,
  lag: 0.04,
  bounce: 0.22,
  pole: [0.4, -0.7, 0.6],
};
/** The stride clock: how fast steps may go (steps a second), how quickly a footfall pulls it onto its foot, and how many steps' time without one before it stops running */
export const STRIDE = { rate: [1.4, 6] as [number, number], pull: 9, lost: 1.6 };

/** His steps' clock */
export interface Stride {
  /** Where in the stride he is, in steps: 0 his left foot down, 1 his right, round to 2 */
  phase: number;
  /** Steps a second, from his last few */
  rate: number;
  /** Seconds since the last footfall */
  since: number;
  /** What's left of pulling the clock onto the last foot down (steps) */
  fix: number;
  /** Each foot planted last frame (0 the left, 1 the right) */
  was: [boolean, boolean];
}

export const newStride = (): Stride => ({ phase: 0, rate: 2.5, since: 0, fix: 0, was: [false, false] });

/** `x` into [0, m) */
const wrapTo = (x: number, m: number) => ((x % m) + m) % m;
/** The shortest way round from one phase to another, in steps (-1, 1] */
export const stepGap = (to: number, from: number) => {
  const d = wrapTo(to - from, 2);
  return d > 1 ? d - 2 : d;
};

/**
 * One frame of the clock, `down` each foot planted this frame (the left, the right): returns which foot came down
 * this frame (0 the left, 1 the right) or -1
 */
export function strideStep(s: Stride, dt: number, down: readonly [boolean, boolean]): number {
  s.since += dt;
  let hit = -1;
  for (const i of [0, 1] as const) {
    // (both down at once, the foot the clock expects next wins)
    if (down[i] && !s.was[i] && (hit < 0 || Math.abs(stepGap(i, s.phase)) < Math.abs(stepGap(hit, s.phase)))) hit = i;
    s.was[i] = down[i];
  }
  if (hit >= 0) {
    // (its rate from the time since the last, a step's worth of either way off ignored: a stop, a stumble)
    const r = 1 / Math.max(s.since, 1e-3);
    if (r >= STRIDE.rate[0] && r <= STRIDE.rate[1]) s.rate += (r - s.rate) * 0.5;
    s.since = 0;
    s.fix = stepGap(hit, s.phase);
  }
  // (no footfall for a while: he's stopped or in the air, and the clock waits)
  const runs = s.since * s.rate < STRIDE.lost;
  const pull = s.fix * (1 - Math.exp(-STRIDE.pull * Math.min(dt, 0.1)));
  s.fix -= pull;
  s.phase = wrapTo(s.phase + (runs ? s.rate * dt : 0) + pull, 2);
  return hit;
}

/** The clock read off the procedural walk's cycle (locomotion.ts: 0..1 a pair of steps): returns the foot down this frame, or -1 */
export function strideFollow(s: Stride, cycle: number): number {
  const was = Math.floor(s.phase);
  s.phase = wrapTo(cycle * 2, 2);
  s.fix = 0;
  const now = Math.floor(s.phase);
  return now !== was ? now : -1;
}

/**
 * The view's step, each a walk, a jog and a sprint (`pick()` blends them): the head's side to side (tiles, at the
 * middle of each step), the view's roll with it (radians, + the view tilting towards the foot he's on), a
 * footfall's kick down to the eye (tiles a second: a spring, `spring` and `damp`, takes it back with a touch of
 * overshoot) and to the view's nod (radians a second, the same spring), and the sprint's punch (`punch`: degrees
 * wider for a moment as a sprint starts, `punchIn` and `punchOut` seconds up and back)
 */
export const STEP_FEEL = {
  sway: [0.007, 0.012, 0.016],
  roll: [0.004, 0.008, 0.012],
  dip: [0.12, 0.26, 0.4],
  nod: [0.05, 0.1, 0.16],
  spring: 170,
  damp: 17,
  punch: 3.5,
  punchIn: 0.1,
  punchOut: 0.45,
};

/** A walk / jog / sprint triple blended: `walk` (0 a jog .. 1 a walk) and `sprint` (0 a jog .. 1 a sprint) */
export const pick = (v: readonly number[], walk: number, sprint: number) => {
  const jog = v[1] + (v[2] - v[1]) * sprint;
  return jog + (v[0] - jog) * walk;
};

/** The view's step as it is: the footfall's springs and the sprint's punch */
export interface StepCam {
  dip: number;
  dipV: number;
  nod: number;
  nodV: number;
  /** Seconds since the sprint began (-1: not punching) */
  punchT: number;
  sprinting: boolean;
}
export const newStepCam = (): StepCam => ({ dip: 0, dipV: 0, nod: 0, nodV: 0, punchT: -1, sprinting: false });

/** What walk.ts lays on the view this frame */
export interface StepOut {
  /** To his right (tiles before his scale) */
  x: number;
  /** Up (tiles before his scale) */
  y: number;
  /** The view's roll (radians, about the way it looks) and its nod (radians, + down) */
  roll: number;
  pitch: number;
  /** Degrees wider */
  fov: number;
}

export interface StepIn {
  /** The stride clock's phase (steps) */
  phase: number;
  /** A foot came down this frame (`strideStep()`): -1 none */
  hit: number;
  /** How far he's moving (0 still .. 1 a run): the share of all of it */
  move: number;
  walk: number;
  sprint: number;
  /** In the air (0..1): no steps */
  air: number;
  /** The jolts (the footfall's dip and nod) are on: Settings > Camera shake */
  jolts: boolean;
}

/** One frame of the view's step, into `out` */
export function stepCam(c: StepCam, dt: number, s: StepIn, out: StepOut): StepOut {
  const F = STEP_FEEL;
  const on = Math.max(0, Math.min(1, s.move)) * (1 - Math.max(0, Math.min(1, s.air)));
  // (over the foot he's on: the left through the first step, the right through the second)
  const side = -Math.sin(Math.PI * s.phase);
  out.x = pick(F.sway, s.walk, s.sprint) * side * on;
  out.roll = pick(F.roll, s.walk, s.sprint) * -side * on;
  if (s.hit >= 0 && s.jolts) {
    c.dipV -= pick(F.dip, s.walk, s.sprint) * on;
    c.nodV += pick(F.nod, s.walk, s.sprint) * on;
  }
  // (the springs, in steps of at most 1/120 s: the same at any frame rate)
  const h = Math.min(dt, 0.1);
  const n = Math.max(1, Math.ceil(h * 120));
  for (let i = 0; i < n; i++) {
    const k = h / n;
    c.dipV += (-F.spring * c.dip - F.damp * c.dipV) * k;
    c.dip += c.dipV * k;
    c.nodV += (-F.spring * c.nod - F.damp * c.nodV) * k;
    c.nod += c.nodV * k;
  }
  if (!s.jolts) c.dip = c.dipV = c.nod = c.nodV = 0;
  out.y = c.dip;
  out.pitch = c.nod;
  // (the sprint's punch: once as it starts, quickly up and slowly back)
  const sprinting = c.sprinting ? s.sprint > 0.35 : s.sprint > 0.6;
  if (sprinting && !c.sprinting && s.air < 0.5) c.punchT = 0;
  c.sprinting = sprinting;
  out.fov = 0;
  if (c.punchT >= 0) {
    c.punchT += h;
    const t = c.punchT;
    const smooth = (x: number) => x * x * (3 - 2 * x);
    if (t < F.punchIn) out.fov = F.punch * smooth(t / F.punchIn);
    else if (t < F.punchIn + F.punchOut) out.fov = F.punch * (1 - smooth((t - F.punchIn) / F.punchOut));
    else c.punchT = -1;
  }
  return out;
}

/** Everything still (reduced motion, out of first person) */
export function stepCamReset(c: StepCam) {
  c.dip = c.dipV = c.nod = c.nodV = 0;
  c.punchT = -1;
  c.sprinting = false;
}

/**
 * First person's moments on foot (docs/fp-arms-plan.md Phase 2, the owner's call, 2026-12-06): what the arms and the
 * view do as he jumps, lands, stops and breaks into a sprint, each a share that fistsview.ts and fpstep.ts lay on.
 *
 * - **In the air** (`air`): the arms rise into the jump, the fists up and out into the lower corners (`up`) as he
 *   goes up, a touch higher and wider as he falls (`fall`: the cartoon's flail), eased in at `in` and out at `out` a
 *   second. `vy` is his speed up (tiles a second) that counts as all the way up or down. On a narrow screen, a phone
 *   upright, the corners are off the sides of the view: `tight` brings the fists that share closer together, metres
 *   higher (a touch lower, as it is) and further off, so they come up into shot: apart, in the lower half of the
 *   view, over the touch buttons' tops (the owner's call, 2026-12-12). Further off and not just closer together:
 *   drawn in alone, the forearms lean in from elbows still out wide and the fists meet in the middle at eye height.
 *   And there the reach is taken sooner (`quick`, `airShare()`): a standing hop is over in a third of a second, with
 *   the fists still only part of the way from his sides, and part of the way is off an upright phone's.
 * - **The landing** (`land`): the view's dip on the footfall's spring (`dip`, tiles a second at full strength, with
 *   Settings > Camera shake) as the arms catch it (fistsview.ts, their own dip). Harder than `hard` (0..1, walk.ts'
 *   landing strength: about a fall from a ledge) he stumbles: for `time` seconds the fists thrown out and forward to
 *   brace (`brace`, metres: out, up, ahead), the view lurching down and to one side (`pitch`, `roll`, radians) and
 *   back; a quick rise and a slow recovery, the side each time the other.
 * - **Stopping** (`stop`): pulling up from a run (his pace from above `from` to under `to`, a share of a run, within
 *   `within` seconds) the arms swing on forward into view and settle (`time` seconds: `swings` swings forward, the first all the
 *   way to the front and the next smaller, `reach` the first's height), both fists towards `ahead` from where they hang (`hang`: out of shot below).
 * - **The sprint** (`sprint`): breaking into one, the arms thrown into it (the swing's `boost` for `time` seconds) and
 *   the view leaning in a touch (`lean`, radians down); easing out of one, the view straightening up past level a
 *   touch (`back`) and settling. Its own threshold as the punch's (fpfeel.ts `stepCam()`).
 */
export const MOMENTS = {
  air: { up: [0.24, -0.24, -0.24], fall: [0.28, -0.19, -0.21], tight: [0.5, -0.02, 0.22], quick: 0.6, in: 9, out: 7, vy: 3 },
  land: { dip: 0.5, hard: 0.5, time: 0.6, brace: [0.06, 0.06, -0.08], pitch: 0.06, roll: 0.035 },
  stop: { from: 0.55, to: 0.12, within: 0.6, time: 1.1, swings: 2, reach: 1.2, ahead: [0.14, -0.38, -0.25], hang: [0.21, -0.48, -0.12] },
  sprint: { time: 0.45, lean: 0.03, back: 0.012 },
};

/**
 * Where the right fist goes in the air (metres, the eye's frame; mirrored for the left): `rise` 1 going up .. -1
 * falling, on a screen `tight` (0 a wide one .. 1 a phone upright) narrow, into `out`
 */
export function airAim(rise: number, tight: number, out: number[]) {
  const { up, fall, tight: T } = MOMENTS.air;
  const t = (1 - rise) / 2;
  for (let i = 0; i < 3; i++) out[i] = up[i] + (fall[i] - up[i]) * t;
  out[0] *= 1 - T[0] * tight;
  out[1] += T[1] * tight;
  out[2] -= T[2] * tight;
  return out;
}

/**
 * How much of the reach into the air the arms take (0..1) at the moment's share `air`, on a screen `tight` (0 a wide
 * one .. 1 a phone upright) narrow: as it is on a wide one, all of it sooner the narrower (`MOMENTS.air.quick`)
 */
export const airShare = (air: number, tight: number) => Math.min(1, air * (1 + MOMENTS.air.quick * tight));

/** The moments as they are */
export interface Moments {
  air: number;
  rise: number;
  /** Seconds since each began (-1: not on) */
  stumbleT: number;
  stopT: number;
  sprintT: number;
  easeT: number;
  /** The stumble's side (+1 the right) */
  side: number;
  /** Seconds since his pace was last a run's (`MOMENTS.stop.from`): pulling up within a moment of it is a stop */
  ran: number;
  sprinting: boolean;
}
export const newMoments = (): Moments => ({ air: 0, rise: 0, stumbleT: -1, stopT: -1, sprintT: -1, easeT: -1, side: 1, ran: 99, sprinting: false });

/** What they come to this frame: each a share, for the arms (fistsview.ts) and the view (fpstep.ts) */
export interface MomentsOut {
  /** In the air (0..1) and going up (1) or down (-1) */
  air: number;
  rise: number;
  /** The stumble's share (0..1) and its side */
  stumble: number;
  side: number;
  /** Stopping: the share (0..1) and where in the swing the arms are (1 at the front, -1 hanging) */
  stop: number;
  swing: number;
  /** The sprint's start: the arms' throw (0..1) */
  boost: number;
  /** The view's lean (radians, + down) and the landing's kick down to the eye this frame (tiles a second) */
  lean: number;
  kick: number;
}
export const newMomentsOut = (): MomentsOut => ({ air: 0, rise: 0, stumble: 0, side: 1, stop: 0, swing: -1, boost: 0, lean: 0, kick: 0 });

export interface MomentsIn {
  /** In the air (0..1, walk.ts' eased `air`) and his speed up (tiles a second) */
  air: number;
  vy: number;
  /** A landing this frame (0..1, how hard; 0 none) */
  land: number;
  /** His pace (a share of a run) and how far into a sprint (0..1) */
  pace: number;
  sprint: number;
}

const ease = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
/** An envelope `t` seconds into one lasting `time`: up over `rise` of it, back down over the rest */
const envelope = (t: number, time: number, rise: number) => (t < 0 || t >= time ? 0 : t < time * rise ? ease(t / (time * rise)) : 1 - ease((t - time * rise) / (time * (1 - rise))));

/** One frame of the moments, into `out` */
export function momentsStep(m: Moments, dt: number, s: MomentsIn, out: MomentsOut): MomentsOut {
  const M = MOMENTS;
  const h = Math.min(dt, 0.1);
  // In the air: eased in quickly, out a touch slower (the landing's catch shows as they come down)
  const inAir = s.air > 0.5 ? 1 : 0;
  m.air += (inAir - m.air) * (1 - Math.exp(-(inAir ? M.air.in : M.air.out) * h));
  m.rise += (Math.max(-1, Math.min(1, s.vy / M.air.vy)) - m.rise) * (1 - Math.exp(-10 * h));
  // The landing: a kick to the eye, and a stumble out of a hard one (each its own side from the last)
  out.kick = s.land > 0 ? -M.land.dip * s.land : 0;
  if (s.land >= M.land.hard) {
    m.stumbleT = 0;
    m.side = -m.side;
  }
  // Stopping: his pace dropping from a run to nearly nothing on the ground, within a moment of running
  m.ran = s.pace > M.stop.from ? 0 : m.ran + h;
  if (m.ran < M.stop.within && s.pace < M.stop.to && s.air < 0.5 && m.stopT < 0) {
    m.stopT = 0;
    m.ran = 99;
  }
  if (s.pace > M.stop.from) m.stopT = -1;
  // The sprint: breaking into one, and easing out of one
  const sprinting = m.sprinting ? s.sprint > 0.35 : s.sprint > 0.6;
  if (sprinting && !m.sprinting && s.air < 0.5) m.sprintT = 0;
  if (!sprinting && m.sprinting) m.easeT = 0;
  m.sprinting = sprinting;
  const tick = (t: number, time: number) => (t < 0 ? -1 : t + h >= time ? -1 : t + h);
  out.air = m.air;
  out.rise = m.rise;
  out.stumble = envelope(m.stumbleT, M.land.time, 0.2);
  out.side = m.side;
  out.boost = envelope(m.sprintT, M.sprint.time, 0.25);
  out.lean = M.sprint.lean * out.boost - M.sprint.back * envelope(m.easeT, M.sprint.time, 0.3);
  if (m.stopT >= 0) {
    const u = m.stopT / M.stop.time;
    // (from hanging, a swing forward, back, a smaller one forward, settling hanging: its share easing off over the last of it)
    out.swing = Math.min(1, -1 + M.stop.reach * (1 - Math.cos(Math.PI * 2 * M.stop.swings * u)) * Math.sqrt(1 - u));
    out.stop = Math.min(1, u * 8) * (1 - ease((u - 0.6) / 0.4));
  } else {
    out.stop = 0;
    out.swing = -1;
  }
  m.stumbleT = tick(m.stumbleT, M.land.time);
  m.stopT = tick(m.stopT, M.stop.time);
  m.sprintT = tick(m.sprintT, M.sprint.time);
  m.easeT = tick(m.easeT, M.sprint.time);
  return out;
}

/** Everything still (reduced motion, out of first person) */
export function momentsReset(m: Moments, out: MomentsOut) {
  Object.assign(m, newMoments(), { side: m.side });
  Object.assign(out, newMomentsOut());
}

/**
 * The gun's hands on foot (docs/fp-arms-plan.md Phase 3, the owner's call, 2026-12-06: "the gun's hands on the same
 * clock", and the moments too, smaller): viewmodel.ts's bob reads his steps' clock (`strideStep()`), and the moments
 * (`MOMENTS`) move the gun as they do the fists, a little, calmed by `aimed` of the way down the sight. Each footfall
 * drops it a touch on a spring (`bounce`, metres a second at a jog; `spring`, `damp`) and a landing's kick does
 * (`land`: of the eye's); in the air it rises a touch going up (`up`) and more falling (`fall`), its muzzle tipping
 * up (`tip`); a stumble drops it and rolls it aside (`drop`, metres; `roll`, radians, the way he lurches) and tips it
 * down (`stumbleTip`); pulling up it swings on forward and tips down (`ahead`, metres; `stopTip`); thrown into a
 * sprint it tips further into the sprint's carry (`sprintTip`, radians). These metres are the gun's (viewmodel.ts:
 * life size before its scale).
 */
export const GUN_FEEL = { bounce: 0.09, spring: 150, damp: 15, land: 0.05, up: 0.006, fall: 0.012, tip: 0.05, drop: 0.022, roll: 0.1, stumbleTip: 0.08, ahead: 0.012, stopTip: 0.05, sprintTip: 0.1, aimed: 0.85 };

/**
 * Standing still with empty hands (Phase 3, the owner's call: "idle life"): the view rides a slow breath (`breath`:
 * its period in seconds, how far up, tiles before his scale, and how much the view nods with it, radians), and now
 * and then he glances at his hands (`glance`): after standing still `first` seconds, then every `every` (a range:
 * seeded, never the same twice in a row), both fists come up into the bottom of the view (`at`, the right's, metres in
 * the eye's frame: mirrored for the left; on a narrow screen, a phone upright, `tight`: that share closer
 * together, metres higher and further off, clear of the touch controls), turn over to look at the knuckles and back
 * (`turn`), and go down again, over `time` seconds. Moving, jumping or looking about calls it off at once and starts the wait again (`look`: how
 * fast a turn of the look, radians a second, counts). How quickly the stillness comes on and goes (`in`, `out`, a
 * second).
 */
export const IDLE = {
  breath: { period: 4.6, rise: 0.0025, nod: 0.0025 },
  glance: { first: 12, every: [16, 30] as [number, number], time: 2.8, at: [0.12, -0.215, -0.31], tight: [0.2, 0.05, 0.04], turn: 0.9, look: 0.6 },
  in: 1.5,
  out: 8,
};

/** Standing still: how long, how still, the breath's clock, and the next glance */
export interface Idle {
  /** Seconds standing still (looking about resets it) */
  still: number;
  /** How still he is (0..1, eased) */
  calm: number;
  breathT: number;
  /** When (in `still` seconds) the next glance starts, and how far into one (-1: none) */
  next: number;
  glanceT: number;
  /** A glance called off: its share as it was, fading away */
  fade: number;
  /** The glances' seeded generator */
  seed: number;
}
export const newIdle = (seed = 7): Idle => ({ still: 0, calm: 0, breathT: 0, next: IDLE.glance.first, glanceT: -1, fade: 0, seed });

/** What standing still comes to this frame */
export interface IdleOut {
  /** The breath (-1..1), already scaled by how still he is */
  breath: number;
  /** The glance's share (0..1: the fists up in view) and how far turned over (0..1) */
  glance: number;
  turn: number;
}
export const newIdleOut = (): IdleOut => ({ breath: 0, glance: 0, turn: 0 });

/** A seeded number in [0, 1) (a small LCG), the seed moved on */
function rand(i: Idle) {
  i.seed = (Math.imul(i.seed, 1664525) + 1013904223) >>> 0;
  return i.seed / 4294967296;
}

/** One frame standing (or not): `still` he's on the ground and not moving, `look` how fast his look is turning (radians a second) */
export function idleStep(i: Idle, dt: number, still: boolean, look: number, out: IdleOut): IdleOut {
  const G = IDLE.glance;
  const h = Math.min(dt, 0.1);
  const quiet = still && Math.abs(look) < G.look;
  i.calm += ((still ? 1 : 0) - i.calm) * (1 - Math.exp(-(still ? IDLE.in : IDLE.out) * h));
  i.breathT = (i.breathT + h) % IDLE.breath.period;
  out.breath = Math.sin((Math.PI * 2 * i.breathT) / IDLE.breath.period) * i.calm;
  i.fade *= Math.exp(-IDLE.out * h);
  if (!quiet) {
    // (moving or looking about: the wait starts again, and a glance under way is called off, fading from where it was)
    i.still = 0;
    i.next = G.first;
    if (i.glanceT >= 0) i.fade = Math.max(i.fade, out.glance);
    i.glanceT = -1;
  } else i.still += h;
  if (i.glanceT < 0 && quiet && i.still >= i.next) {
    i.glanceT = 0;
    i.next = i.still + G.time + G.every[0] + (G.every[1] - G.every[0]) * rand(i);
  }
  if (i.glanceT >= 0) {
    const u = i.glanceT / G.time;
    // (up over the first quarter, held, down over the last third; turned over and back in the middle)
    const up = Math.min(1, u / 0.25);
    const down = u > 2 / 3 ? (u - 2 / 3) * 3 : 0;
    const e = (x: number) => x * x * (3 - 2 * x);
    out.glance = Math.max(i.fade, e(up) * (1 - e(Math.min(1, down))));
    out.turn = G.turn * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.2) / 0.55))));
    i.glanceT += h;
    if (i.glanceT >= G.time) i.glanceT = -1;
  } else {
    out.glance = i.fade;
    out.turn *= Math.exp(-IDLE.out * h);
  }
  return out;
}

/** Everything still (reduced motion, out of first person) */
export function idleReset(i: Idle, out: IdleOut) {
  Object.assign(i, newIdle(i.seed));
  Object.assign(out, newIdleOut());
}

/**
 * The neck (the owner's call, 2026-12-07: "when the camera moves dont link the arms movement with it. the camera
 * mimicks the head movement not the whole body"): the view is his head; his arms, with empty hands down, hang from
 * his chest. Turning, the head goes first: a small look turns only the head (`turn` radians either way standing,
 * `moving` at a run, his body keeping his heading), the arms left where they were, sliding off to the side; past
 * it the body sets off after the head (`catch`, a share a second) until it's within `settle`, never further behind
 * than `most`. Looking up the arms stay at chest height, dropping out of the view; looking down they stay too, till
 * the head's `down` radians down, then follow it (his shoulders never in sight). The gun, the guard and the punches
 * stay with the head (fistsview.ts). Angles are radians, yaw about the up axis.
 */
export const NECK = { turn: 0.45, moving: 0.12, catch: 7, settle: 0.05, most: 1.1, down: 0.45 };

/** The neck's state: where his body faces, whether it's turning after the head, and `fresh` (take the head's way) */
export interface Neck {
  yaw: number;
  turning: boolean;
  fresh: boolean;
}
export const newNeck = (): Neck => ({ yaw: 0, turning: false, fresh: true });

/** `a` brought into -π..π */
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * One step of the neck: the head facing `headYaw`, `moving` (0 standing .. 1 running) how much his heading holds his
 * body to it; returns (and keeps in `n`) the way his body, and so his arms, face
 */
export function neckStep(n: Neck, dt: number, headYaw: number, moving: number): number {
  const N = NECK;
  if (n.fresh || !Number.isFinite(n.yaw)) {
    n.yaw = headYaw;
    n.turning = false;
    n.fresh = false;
    return n.yaw;
  }
  const m = Math.min(1, Math.max(0, moving));
  const free = N.turn + (N.moving - N.turn) * m;
  let off = wrapAngle(headYaw - n.yaw);
  if (Math.abs(off) > free) n.turning = true;
  if (n.turning) {
    n.yaw += off * (1 - Math.exp(-N.catch * Math.max(0, dt)));
    off = wrapAngle(headYaw - n.yaw);
    if (Math.abs(off) < N.settle) n.turning = false;
  }
  if (Math.abs(off) > N.most) n.yaw = headYaw - Math.sign(off) * N.most;
  n.yaw = wrapAngle(n.yaw);
  return n.yaw;
}

/** How far his chest, and so his arms, tilt with the head `headPitch` (radians, up positive): level, but past `down` looking down */
export function chestPitch(headPitch: number): number {
  return headPitch < -NECK.down ? headPitch + NECK.down : 0;
}

/**
 * How he carries the gun when he isn't using it (the owner's picks, 2026-12-08: the gun view done up): moving, it
 * comes down to the low ready, the muzzle tipped down, lower and closer (`jog`), and sprinting it's carried across
 * his chest, muzzle down and mostly under the view (`sprint`); standing still a while it relaxes a little and
 * breathes deeper (`idle`: after `after` seconds with no move, look, aim or shot); walking up to a wall the muzzle
 * lifts and the gun pulls in (`wall`: from `reach` metres ahead of the eye, all the way by `reach - span`). Aiming, a
 * reload or a shot in the last `hold` seconds brings it straight back up (`up`, a share a second), and it eases down
 * again slower (`down`; the idle `relax`). Only the view: the shots and their rules are the same either way. Offsets
 * are the gun's metres (viewmodel.ts, before its scale; x right, y up, z back) and radians (pitch up, yaw left, roll).
 */
export const GUN_CARRY = {
  jog: { x: -0.004, y: -0.022, z: 0.03, pitch: -0.32, yaw: 0.14, roll: -0.08 },
  sprint: { x: -0.05, y: -0.075, z: 0.05, pitch: -0.62, yaw: 0.85, roll: -0.38 },
  idle: { after: 4, relax: 1.2, y: -0.018, z: 0.012, pitch: -0.16, roll: -0.06, breath: 2.2 },
  wall: { reach: 0.95, span: 0.5, y: -0.012, z: 0.1, pitch: 0.55, rate: 10 },
  up: 14,
  down: 4,
  hold: 0.9,
  /** Moving from this share of a jog the gun starts down, fully by `moving[1]` */
  moving: [0.12, 0.5] as [number, number],
};

/** The carry's state: each share 0..1 (`low` the low ready, `sprint` its sprint carry, `idle`, `wall`), seconds still and since a shot */
export interface Carry {
  low: number;
  sprint: number;
  idle: number;
  wall: number;
  still: number;
  sinceShot: number;
}
export const newCarry = (): Carry => ({ low: 0, sprint: 0, idle: 0, wall: 0, still: 0, sinceShot: 99 });

/** What the carry reads each frame */
export interface CarryIn {
  /** 0..1 of a jog (his stride), 0..1 sprinting, off the ground */
  move: number;
  sprint: number;
  air: number;
  /** Aiming, reloading, a shot this frame, looking about (the view turning) */
  aim: boolean;
  reload: boolean;
  shot: boolean;
  looking: boolean;
  /** Metres to the wall straight ahead of the eye, level (Infinity: none near) */
  wall: number;
}

const toward = (v: number, want: number, upRate: number, downRate: number, dt: number) =>
  v + (want - v) * (1 - Math.exp(-(want < v ? upRate : downRate) * dt));

/** One step of the carry */
export function carryStep(c: Carry, dt: number, i: CarryIn): Carry {
  const C = GUN_CARRY;
  const h = Math.max(0, Math.min(dt, 0.1));
  c.sinceShot = i.shot ? 0 : c.sinceShot + h;
  const ready = i.aim || i.reload || c.sinceShot < C.hold;
  const m = Math.min(1, Math.max(0, (i.move - C.moving[0]) / (C.moving[1] - C.moving[0])));
  const sprint = Math.min(1, Math.max(0, i.sprint));
  // (the low ready and the sprint's carry: up quickly, down slower; the sprint's carry inside the low ready)
  c.low = toward(c.low, ready ? 0 : Math.max(m, sprint), C.up, C.down, h);
  c.sprint = toward(c.sprint, ready ? 0 : sprint, C.up, C.down, h);
  // (standing still a while: relaxed; anything at all and it's up again)
  const quiet = !ready && !i.looking && i.move < 0.03 && i.air < 0.05;
  c.still = quiet ? c.still + h : 0;
  c.idle = toward(c.idle, c.still > C.idle.after ? 1 : 0, C.up, C.idle.relax, h);
  // (a wall ahead: the muzzle up and the gun in, both ways at the wall's own pace; aiming or shooting, on the sight)
  const firing = i.aim || c.sinceShot < C.hold;
  const near = !firing && Number.isFinite(i.wall) ? Math.min(1, Math.max(0, (C.wall.reach - i.wall) / C.wall.span)) : 0;
  c.wall = toward(c.wall, near, C.wall.rate, C.wall.rate, h);
  return c;
}

/** The carry's offsets from the hip, into `out` ([x, y, z, pitch, yaw, roll]: the gun's metres, radians); `breath` the idle's breath's size */
export function carryPose(c: Carry, out: number[]): number[] {
  const C = GUN_CARRY;
  const jog = Math.max(0, c.low - c.sprint);
  const s = c.sprint;
  const w = c.wall;
  const d = c.idle * (1 - c.low) * (1 - w);
  out[0] = C.jog.x * jog + C.sprint.x * s;
  out[1] = C.jog.y * jog + C.sprint.y * s + C.idle.y * d + C.wall.y * w;
  out[2] = C.jog.z * jog + C.sprint.z * s + C.idle.z * d + C.wall.z * w;
  // (at a wall the muzzle up, over whatever else tips it down)
  out[3] = (C.jog.pitch * jog + C.sprint.pitch * s + C.idle.pitch * d) * (1 - w) + C.wall.pitch * w;
  out[4] = (C.jog.yaw * jog + C.sprint.yaw * s) * (1 - w);
  out[5] = (C.jog.roll * jog + C.sprint.roll * s + C.idle.roll * d) * (1 - w);
  out[6] = 1 + (C.idle.breath - 1) * d;
  return out;
}

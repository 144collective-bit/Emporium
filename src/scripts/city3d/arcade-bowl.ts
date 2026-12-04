/*
 * Ten-Pin, the Emporium's lanes (docs/emporium-plan.md Phase 10, the owner's calls, 2026-12-03: behind the ball as
 * pool is, ten frames against the house's bowler on the next lane). DOM-free (on `DOM_FREE`), seeded, tested in
 * tests/arcade-bowl.test.ts; drawn in 3D by lanes3d.ts on the lanes laid out in lanes.ts, run by arcade-ui.ts.
 *
 * The lane in its own units, metres, seen from above: x across (the boards ±`LANE_HALF`, the gutters past them to
 * ±`GUTTER`), z down the lane from the foul line (0) to the head pin (`HEAD`), the pin deck and the pit behind it.
 * The ball skids, then hooks by its spin once past the oil (`OIL`), then rolls; the pins are circles knocked about by
 * the ball and by each other, off the kickbacks at the sides; a pin moved off its spot is down. Standard scoring:
 * ten frames, a strike's next two balls and a spare's next one added, the tenth's extra balls.
 *
 * You line up (←/→ the angle), hold the button for the power (rising and falling; ←/→ now the spin, ↑/↓ too) and
 * let go to roll; the house bowls its ball on its own lane as you bowl yours (its line planned, off by a seeded error). The
 * score is your pinfall, 0 to 300; the header shows the frame and the two totals.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';

/** The lane's half width (the boards), the gutters' outer edge, the kickbacks (the deck's side walls) */
export const LANE_HALF = 0.53;
export const GUTTER = 0.77;
/** Foul line to the head pin; where the oil ends (the hook starts), and where it's at full */
export const HEAD = 18.29;
export const OIL = 11;
export const HOOK_FULL = 15;
/** The pit: past it the ball and pins are gone */
export const PIT = HEAD + 1.05;
export const BALL_R = 0.109;
export const PIN_R = 0.06;
const BALL_M = 7;
const PIN_M = 1.5;
/** The pins' spots, 1 to 10 (head pin first), a foot apart in the triangle */
export const SPOTS: [number, number][] = (() => {
  const dx = 0.3048 / 2;
  const dz = 0.2635;
  const rows = [[0], [-1, 1], [-2, 0, 2], [-3, -1, 1, 3]];
  return rows.flatMap((r, k) => r.map((c) => [c * dx, HEAD + k * dz] as [number, number]));
})();
/** How far a pin must be moved off its spot (or how fast it was hit) to count as down */
const DOWN_MOVE = 0.045;
const DOWN_SPEED = 0.35;
/** The aim (radians off straight, + to the right), the spin (−1 to 1, + hooks left), the power's sweep */
export const AIM_MAX = 0.06;
export const AIM_RATE = 0.03;
export const SPIN_RATE = 1.2;
export const POWER_PERIOD = 1.6;
/** The ball's speed from the power (m/s), its slowing, the hook's pull at full spin (m/s²) */
export const SPEED = [5.5, 9.5] as const;
const ROLL_DRAG = 0.12;
export const HOOK = 1.4;
/** Where the ball's released: on the foul line, a little right of the middle (as a right-hander's) */
export const START_X = 0.18;
const SUB = 6;

export interface Pin {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Knocked: off its spot or hit hard (it falls as it slides), counted when the ball's done */
  down: boolean;
  /** Off the deck: in the pit or a gutter, no longer hit */
  out: boolean;
  /** Standing at this ball's start (the ones knocked earlier in the frame are swept) */
  up: boolean;
}
export interface Ball {
  x: number;
  z: number;
  vx: number;
  vz: number;
  spin: number;
  /** In a gutter: no more pins for it */
  gutter: boolean;
  live: boolean;
}
/** One lane and its bowler: the rolls so far, where it is in the game, its ball and pins */
export interface Side {
  rolls: number[];
  frame: number;
  /** The ball in the frame (0, 1, or 2 in the tenth) */
  ball: number;
  pins: Pin[];
  ball3: Ball;
  /** Seconds since this ball was rolled (and since it was done, settling) */
  t: number;
  settle: number;
  rolling: boolean;
  done: boolean;
  /** The pins knocked by the last ball, for the view's word and the sound */
  last: number;
}
export interface State {
  rng: () => number;
  phase: 'aim' | 'power' | 'roll' | 'over';
  aim: number;
  spin: number;
  power: number;
  /** The power's clock while held */
  pt: number;
  you: Side;
  house: Side;
  t: number;
  ev: ChipEv[];
  hud: string;
  you2: number;
  cpu: number;
}

const freshPins = (): Pin[] => SPOTS.map(([x, z]) => ({ x, z, vx: 0, vz: 0, down: false, out: false, up: true }));
const idleBall = (): Ball => ({ x: START_X, z: -0.4, vx: 0, vz: 0, spin: 0, gutter: false, live: false });
const freshSide = (): Side => ({ rolls: [], frame: 0, ball: 0, pins: freshPins(), ball3: idleBall(), t: 0, settle: 0, rolling: false, done: false, last: 0 });

/** The frames' scores so far (each frame's running total; a frame waiting on its bonus balls not yet counted) */
export function frameScores(rolls: number[]): number[] {
  const out: number[] = [];
  let i = 0;
  let total = 0;
  for (let f = 0; f < 10 && i < rolls.length; f++) {
    const a = rolls[i];
    if (a === 10) {
      if (rolls.length < i + 3) break;
      total += 10 + rolls[i + 1] + rolls[i + 2];
      i += 1;
    } else {
      if (rolls.length < i + 2) break;
      const b = rolls[i + 1];
      if (a + b === 10) {
        if (rolls.length < i + 3) break;
        total += 10 + rolls[i + 2];
      } else total += a + b;
      i += 2;
    }
    out.push(total);
  }
  return out;
}
/** The pins down so far, counting a waiting frame's own balls (the running total the header shows) */
export function runningTotal(rolls: number[]): number {
  const done = frameScores(rolls);
  const settled = done.length ? done[done.length - 1] : 0;
  // (the balls after the last scored frame, at face value)
  let i = 0;
  for (let f = 0; f < done.length; f++) i += rolls[i] === 10 ? 1 : 2;
  return settled + rolls.slice(i).reduce((p, q) => p + q, 0);
}

/** Where a side is after a ball knocking `n`: the next ball, the next frame, or done */
function advance(s: Side, n: number) {
  s.rolls.push(n);
  s.last = n;
  const standing = s.pins.filter((p) => p.up && !p.down).length;
  if (s.frame < 9) {
    if (s.ball === 0 && n < 10) s.ball = 1;
    else (s.frame += 1), (s.ball = 0);
  } else {
    // The tenth: a strike or a spare earns the third ball
    const tenth = s.rolls.slice(rollIndexOfFrame(s.rolls, 9));
    if (s.ball === 0) s.ball = 1;
    else if (s.ball === 1) {
      if (tenth[0] === 10 || tenth[0] + tenth[1] === 10) s.ball = 2;
      else s.done = true;
    } else s.done = true;
  }
  if (s.done) return;
  // Racked: a new frame, a strike or a spare in the tenth fresh pins; else the standing ones stand again
  const fresh = s.ball === 0 || (s.frame === 9 && standing === 0);
  if (fresh) s.pins = freshPins();
  else for (const p of s.pins) {
    p.up = p.up && !p.down;
    if (p.up) {
      const k = s.pins.indexOf(p);
      [p.x, p.z] = SPOTS[k];
    }
    (p.vx = 0), (p.vz = 0), (p.down = false), (p.out = !p.up);
  }
  s.ball3 = idleBall();
}
function rollIndexOfFrame(rolls: number[], frame: number): number {
  let i = 0;
  for (let f = 0; f < frame && i < rolls.length; f++) i += rolls[i] === 10 ? 1 : 2;
  return i;
}

/** Roll a side's ball: from the foul line at `aim`, `power` (0 to 1) and `spin` */
export function release(s: Side, aim: number, power: number, spin: number) {
  const v = SPEED[0] + (SPEED[1] - SPEED[0]) * Math.max(0, Math.min(1, power));
  s.ball3 = { x: START_X, z: 0, vx: Math.sin(aim) * v, vz: Math.cos(aim) * v, spin: Math.max(-1, Math.min(1, spin)), gutter: false, live: true };
  s.rolling = true;
  s.t = 0;
  s.settle = 0;
}

/** Circles a and b (positions, velocities, masses), pushed apart and bounced */
function collide(a: { x: number; z: number; vx: number; vz: number }, ma: number, ra: number, b: { x: number; z: number; vx: number; vz: number }, mb: number, rb: number, e: number): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dz);
  const min = ra + rb;
  if (d >= min || d < 1e-9) return 0;
  const [nx, nz] = [dx / d, dz / d];
  const over = min - d;
  const [wa, wb] = [mb / (ma + mb), ma / (ma + mb)];
  (a.x -= nx * over * wa), (a.z -= nz * over * wa);
  (b.x += nx * over * wb), (b.z += nz * over * wb);
  const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  if (rel >= 0) return 0;
  const j = (-(1 + e) * rel) / (1 / ma + 1 / mb);
  (a.vx -= (j / ma) * nx), (a.vz -= (j / ma) * nz);
  (b.vx += (j / mb) * nx), (b.vz += (j / mb) * nz);
  return -rel;
}

/** One side's lane a step on: the ball, the pins, the settling; true when the ball's done and the pins still */
function laneStep(s: Side, dt: number, ev: ChipEv[] | null): boolean {
  if (!s.rolling) return false;
  s.t += dt;
  const h = dt / SUB;
  const b = s.ball3;
  for (let k = 0; k < SUB; k++) {
    if (b.live) {
      // The hook: past the oil, the spin pulls it across, more as it goes; the slowing
      const f = Math.max(0, Math.min(1, (b.z - OIL) / (HOOK_FULL - OIL)));
      if (!b.gutter) b.vx -= b.spin * HOOK * f * h;
      const sp = Math.hypot(b.vx, b.vz);
      if (sp > 0.01) {
        const k2 = Math.max(0, sp - ROLL_DRAG * h) / sp;
        (b.vx *= k2), (b.vz *= k2);
      }
      b.x += b.vx * h;
      b.z += b.vz * h;
      // Into a gutter before the deck: it runs down it to the pit
      if (!b.gutter && Math.abs(b.x) > LANE_HALF && b.z < HEAD - 0.4) {
        b.gutter = true;
        b.x = Math.sign(b.x) * (LANE_HALF + BALL_R);
        b.vx = 0;
        ev?.push('lose');
      }
      if (b.z > PIT || sp < 0.05) b.live = false;
    }
    // The pins: hit by the ball, by each other, off the kickbacks; sliding to a stop
    for (const p of s.pins) {
      if (!p.up || p.out) continue;
      if (b.live && !b.gutter) {
        const hit = collide(b, BALL_M, BALL_R, p, PIN_M, PIN_R, 0.55);
        if (hit > 0.2 && ev) ev.push('hit');
      }
    }
    for (let i = 0; i < 10; i++) {
      const p = s.pins[i];
      if (!p.up || p.out) continue;
      for (let j = i + 1; j < 10; j++) {
        const q = s.pins[j];
        if (!q.up || q.out) continue;
        collide(p, PIN_M, PIN_R, q, PIN_M, PIN_R, 0.45);
      }
    }
    for (const [i, p] of s.pins.entries()) {
      if (!p.up || p.out) continue;
      const sp = Math.hypot(p.vx, p.vz);
      if (sp > DOWN_SPEED) p.down = true;
      if (sp > 0) {
        const k2 = Math.max(0, sp - 2.2 * h) / sp;
        (p.vx *= k2), (p.vz *= k2);
      }
      p.x += p.vx * h;
      p.z += p.vz * h;
      // (the kickbacks bounce it back onto the deck; past the deck's back it's in the pit)
      if (Math.abs(p.x) > GUTTER - PIN_R) {
        p.x = Math.sign(p.x) * (GUTTER - PIN_R);
        p.vx *= -0.5;
      }
      if (p.z > PIT || p.z < HEAD - 0.6) (p.out = true), (p.down = true);
      if (Math.abs(p.x) > LANE_HALF + 0.02 && p.z < HEAD + 0.85) (p.down = true);
      if (Math.hypot(p.x - SPOTS[i][0], p.z - SPOTS[i][1]) > DOWN_MOVE) p.down = true;
    }
  }
  // Done: the ball gone and the pins still (or long enough)
  const still = s.pins.every((p) => !p.up || p.out || Math.hypot(p.vx, p.vz) < 0.03);
  if (!b.live && (still || s.t > 9)) {
    s.settle += dt;
    if (s.settle > 0.8) {
      s.rolling = false;
      return true;
    }
  }
  return false;
}
/** The pins this ball knocked: the ones up at its start now down */
const knocked = (s: Side) => s.pins.filter((p) => p.up && p.down).length;

/** The house's line: at the pocket with the spin its plan needs, off by a seeded error; its power about the middle */
export function houseShot(s: State): { aim: number; power: number; spin: number } {
  const r = s.rng;
  const standing = s.house.pins.filter((p) => p.up && !p.down);
  // (at the standing pins' middle, or the pocket on a full rack)
  const full = standing.length === 10;
  const tx = full ? 0.07 : standing.reduce((p, q) => p + q.x, 0) / Math.max(1, standing.length);
  const spin = full ? 0.55 : 0.15;
  const plan = planAim(tx, 0.6, spin);
  return { aim: plan + (r() - 0.5) * 0.016, power: 0.6 + (r() - 0.5) * 0.25, spin: spin + (r() - 0.5) * 0.3 };
}
/** The aim that brings a ball of `power` and `spin` to `tx` across at the head pin (a few tries of the roll alone) */
export function planAim(tx: number, power: number, spin: number): number {
  let lo = -AIM_MAX;
  let hi = AIM_MAX;
  for (let k = 0; k < 18; k++) {
    const mid = (lo + hi) / 2;
    if (crossAt(mid, power, spin) < tx) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
/** Where a ball rolled so crosses the head pin's line (no pins, no gutters) */
export const crossAt = (aim: number, power: number, spin: number): number => pathOf(aim, power, spin, HEAD).x;
/** A ball's line rolled so (no pins, no gutters) to `to` down the lane, `every` metres a point on it (the aim's guide) */
export function pathOf(aim: number, power: number, spin: number, to: number, every = 0): { x: number; z: number; pts: [number, number][] } {
  const s = freshSide();
  s.pins = [];
  release(s, aim, power, spin);
  const b = s.ball3;
  const pts: [number, number][] = [];
  let next = every;
  for (let k = 0; k < 4000 && b.z < to; k++) {
    const f = Math.max(0, Math.min(1, (b.z - OIL) / (HOOK_FULL - OIL)));
    const h = 1 / 240;
    b.vx -= b.spin * HOOK * f * h;
    b.x += b.vx * h;
    b.z += b.vz * h;
    if (every > 0 && b.z >= next) pts.push([b.x, b.z]), (next += every);
  }
  return { x: b.x, z: b.z, pts };
}

function hud(s: State) {
  const f = Math.min(10, s.you.frame + 1);
  s.you2 = runningTotal(s.you.rolls);
  s.cpu = runningTotal(s.house.rolls);
  s.hud = s.phase === 'over' ? `You ${s.you2} · House ${s.cpu}` : `Frame ${f} · You ${s.you2} · House ${s.cpu}`;
}

export const rules: ArcadeRules<State> = {
  w: 0,
  h: 0,
  create(seed) {
    const s: State = { rng: arcadeRng(seed), phase: 'aim', aim: 0, spin: 0.4, power: 0, pt: 0, you: freshSide(), house: freshSide(), t: 0, ev: [], hud: '', you2: 0, cpu: 0 };
    hud(s);
    return s;
  },
  step(s, input: ArcadeInput, dt) {
    s.ev.length = 0;
    s.t += dt;
    if (s.phase === 'over') return;
    // (lining up, ←/→ aim; holding the button, they set the spin you let go with: ← hooks left; ↑/↓ the spin either way)
    if (s.phase === 'aim') {
      if (input.left) s.aim = Math.max(-AIM_MAX, s.aim - AIM_RATE * dt);
      if (input.right) s.aim = Math.min(AIM_MAX, s.aim + AIM_RATE * dt);
    } else if (s.phase === 'power') {
      if (input.left) s.spin = Math.min(1, s.spin + SPIN_RATE * dt);
      if (input.right) s.spin = Math.max(-1, s.spin - SPIN_RATE * dt);
    }
    if (s.phase === 'aim' || s.phase === 'power') {
      if (input.up) s.spin = Math.min(1, s.spin + SPIN_RATE * dt);
      if (input.down) s.spin = Math.max(-1, s.spin - SPIN_RATE * dt);
    }
    // (the button pressed and held: ↑ alone presses too in the arcade, so it's the button's own)
    if (s.phase === 'aim' && input.pressed && input.action) {
      s.phase = 'power';
      s.pt = 0;
    } else if (s.phase === 'power') {
      s.pt += dt;
      // (rising and falling: a triangle over the period)
      const u = (s.pt / POWER_PERIOD) % 1;
      s.power = u < 0.5 ? u * 2 : 2 - u * 2;
      if (!input.action) {
        release(s.you, s.aim, s.power, s.spin);
        s.ev.push('blip');
        // The house rolls its ball as you roll yours (while it's on your frame or behind)
        if (!s.house.done && !s.house.rolling && s.house.frame <= s.you.frame) {
          const h = houseShot(s);
          release(s.house, h.aim, h.power, h.spin);
        }
        s.phase = 'roll';
      }
    }
    if (s.phase === 'roll') {
      if (laneStep(s.you, dt, s.ev)) {
        const n = knocked(s.you);
        const wasFirst = s.you.ball === 0 || (s.you.frame === 9 && s.you.pins.every((p) => p.up));
        if (n === 10 && wasFirst) s.ev.push('power');
        else if (n > 0 && s.you.pins.every((p) => !p.up || p.down)) s.ev.push('score');
        advance(s.you, n);
      }
      if (laneStep(s.house, dt, null)) advance(s.house, knocked(s.house));
      if (!s.you.rolling && !s.house.rolling) {
        // (you done before the house: it bowls its last balls on its own)
        if (s.you.done && !s.house.done) {
          const h = houseShot(s);
          release(s.house, h.aim, h.power, h.spin);
        } else if (s.you.done && s.house.done) s.phase = 'over';
        else s.phase = 'aim';
      }
    }
    hud(s);
  },
  score: (s) => runningTotal(s.you.rolls),
  over: (s) => s.phase === 'over',
};

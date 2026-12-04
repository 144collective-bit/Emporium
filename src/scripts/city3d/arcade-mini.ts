/*
 * Hologram mini golf's rules (docs/emporium-plan.md Phase 11, the owner's calls, 2026-12-03: eighteen holes over
 * the main tower's T11-13, played with Knob Hill golf's swing and camera). DOM-free (on `DOM_FREE`), seeded, tested
 * in tests/arcade-mini.test.ts; the holes are minigolf.ts's, drawn by minigolf3d.ts, the round run by arcade-ui.ts.
 *
 * - **A stroke** as golf's putt: ←/→ aim; the button three times, as golf's meter (`METER`, golfgame-sim.ts's:
 *   tests/arcade-mini.test.ts holds them the same): it starts, sets the power on the way up (past full is a harder
 *   hit), and the accuracy on the way down (on the line straight; early pulled left, late pushed right); or on a
 *   touch screen golf's pull-back (`pullStroke()`, as golfgame-sim.ts `pullShot()`).
 * - **The ball** rolls on the hole's frame in world units (minigolf.ts `Patch`), slowed by the felt, pulled down the
 *   ramps, off the rails, the posts and bumpers and the spinners' bars; into the water: a stroke's penalty and back
 *   where it was struck from; through the loop only with the speed, else it rolls back out of it; into the cup when
 *   it's slow enough over it (too fast: it lips out).
 * - **The round**: all eighteen, from the floor's first hole on round the course (from T13: its six, then T11's and
 *   T12's), so every round's card is the whole course's; a hole's strokes `MAX_STROKES` at most (then it's picked
 *   up). Each hole scores points by its strokes against par (`holePoints()`), a hole in one the most;
 *   the score is the points, the card the strokes.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';
import { HOLES, PATCHES, holePatch, type Hole, type Patch } from './minigolf';

type Pt = [number, number];
/** The swing's meter, as golf's (golfgame-sim.ts `METER`): up from 0 past full to `top`, back down to `end` */
export const METER = { rate: 1.05, top: 1.1, window: 0.12, end: -0.22 };
/** The pull-back, as golf's (golfgame-sim.ts `PULL`) */
export const PULL = { share: 0.3, min: 110, max: 240, least: 14, lean: 0.35 };
export function pullShot(dx: number, dy: number, full: number) {
  const power = Math.max(0, Math.min(METER.top, dy / full));
  const lean = Math.atan2(dx, Math.max(1, dy));
  const accuracy = Math.abs(lean) < 0.03 ? 0 : Math.max(-1, Math.min(1, -lean / PULL.lean));
  return { power, accuracy };
}
/** The meter's reading `t` seconds after it starts */
export const reading = (t: number) => {
  const up = METER.top / METER.rate;
  return t <= up ? t * METER.rate : METER.top - (t - up) * METER.rate;
};

/** The ball's radius, the cup's; the putt's speed at full (world units a second); the felt's slowing; the ramps' pull */
export const BALL_R = 0.03;
export const CUP_R = 0.06;
export const SPEED = 2.6;
export const ROLL = 0.55;
export const PULL_G = 4.5;
/** Over the cup slower than this it drops; the rails' bounce, a post's, a bumper's */
export const DROP = 1.15;
const RAIL_E = 0.7;
const POST_E = 0.75;
const KICK_E = 1.15;
/** How far off the aim a full pull or push sends it (radians) */
export const MISS = 0.1;
export const AIM_RATE = 0.9;
export const MAX_STROKES = 7;
const SUB = 8;

/** A hole's points by its strokes: a hole in one 500, then par's 300, 100 a stroke under more, 100 over less */
export const holePoints = (strokes: number, par: number) => (strokes === 1 ? 500 : Math.max(0, 300 + (par - strokes) * 100));

export interface MiniBall {
  x: number;
  z: number;
  vx: number;
  vz: number;
}
export interface State {
  rng: () => number;
  /** The hole played (0 to 17), where the round started, how many are holed out */
  hole: number;
  first: number;
  played: number;
  phase: 'aim' | 'power' | 'accuracy' | 'roll' | 'holed' | 'over';
  /** The ball on the hole's frame in world units: x along it, z across (+ right) */
  ball: MiniBall;
  /** Where the stroke was struck from (the water puts it back) */
  from: Pt;
  aim: number;
  meter: number;
  power: number;
  accuracy: number;
  strokes: number;
  card: (number | null)[];
  points: number;
  /** The round's clock (the spinners turn on it), and the pause after a hole */
  t: number;
  wait: number;
  /** Through the loop this stroke (the view shows it going round) */
  looped: number;
  /** What the last stroke did: the header's word */
  word: string;
  /** A touch pull-back under way: the stroke it makes so far (the strip's meter shows it) */
  drag: { power: number; accuracy: number } | null;
  ev: ChipEv[];
  hud: string;
}

/* ---------- The hole's frame in world units ---------- */

/** A hole's piece's rect in world units (x along, z across) */
const wr = (p: Patch, b: [number, number, number, number]) => [b[0] * p.L, b[1] * p.W, b[2] * p.L, b[3] * p.W] as const;
const inR = (r: readonly number[], x: number, z: number) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
/** The ground's height at a point on a hole (its ramps and plateaus) */
export function heightAt(h: Hole, p: Patch, x: number, z: number): number {
  for (const r of h.ramps ?? []) {
    const b = wr(p, r.b);
    if (!inR(b, x, z)) continue;
    const f = r.axis === 'u' ? (x - b[0]) / (b[2] - b[0] || 1) : (z - b[1]) / (b[3] - b[1] || 1);
    return r.h[0] + (r.h[1] - r.h[0]) * f;
  }
  return 0;
}
/** Its slope's pull (world units a second², down the slope) */
function pullAt(h: Hole, p: Patch, x: number, z: number): Pt {
  for (const r of h.ramps ?? []) {
    const b = wr(p, r.b);
    if (!inR(b, x, z)) continue;
    const len = r.axis === 'u' ? b[2] - b[0] : b[3] - b[1];
    const g = (-(r.h[1] - r.h[0]) / (len || 1)) * PULL_G;
    return r.axis === 'u' ? [g, 0] : [0, g];
  }
  return [0, 0];
}
const inWater = (h: Hole, p: Patch, x: number, z: number) => (h.water ?? []).some((w) => inR(wr(p, w), x, z)) && !(h.bridges ?? []).some((b) => inR(wr(p, b), x, z));
/** The hole's rails: its patch's edge and its walls (each a box's four sides), as segments */
export function railsOf(h: Hole, p: Patch): [number, number, number, number][] {
  const [L, W] = [p.L, p.W / 2];
  const out: [number, number, number, number][] = [
    [0, -W, L, -W],
    [L, -W, L, W],
    [L, W, 0, W],
    [0, W, 0, -W],
  ];
  for (const w of h.walls ?? []) {
    const [x0, z0, x1, z1] = wr(p, w);
    out.push([x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]);
  }
  return out;
}
/** A spinner's bar's ends at time `t` */
export function spinnerAt(sp: { at: Pt; arm: number; w: number }, p: Patch, t: number): [number, number, number, number] {
  const [cx, cz] = [sp.at[0] * p.L, sp.at[1] * p.W];
  const a = sp.w * t;
  const [dx, dz] = [(Math.cos(a) * sp.arm) / 2, (Math.sin(a) * sp.arm) / 2];
  return [cx - dx, cz - dz, cx + dx, cz + dz];
}

/** The ball off a segment (the bar's point's own speed `sv` added, for a spinner), bounced at `e` */
function offSegment(b: MiniBall, s: readonly number[], e: number, sv: Pt = [0, 0]): boolean {
  const [x0, z0, x1, z1] = s;
  const [dx, dz] = [x1 - x0, z1 - z0];
  const l2 = dx * dx + dz * dz || 1e-9;
  const k = Math.max(0, Math.min(1, ((b.x - x0) * dx + (b.z - z0) * dz) / l2));
  const [px, pz] = [x0 + dx * k, z0 + dz * k];
  const [ox, oz] = [b.x - px, b.z - pz];
  const d = Math.hypot(ox, oz);
  if (d >= BALL_R || d < 1e-9) return false;
  const [nx, nz] = [ox / d, oz / d];
  b.x = px + nx * BALL_R;
  b.z = pz + nz * BALL_R;
  const [rx, rz] = [b.vx - sv[0], b.vz - sv[1]];
  const vn = rx * nx + rz * nz;
  if (vn < 0) {
    b.vx -= (1 + e) * vn * nx;
    b.vz -= (1 + e) * vn * nz;
  }
  return true;
}
function offPost(b: MiniBall, x: number, z: number, r: number, e: number): boolean {
  const [ox, oz] = [b.x - x, b.z - z];
  const d = Math.hypot(ox, oz);
  if (d >= r + BALL_R || d < 1e-9) return false;
  const [nx, nz] = [ox / d, oz / d];
  b.x = x + nx * (r + BALL_R);
  b.z = z + nz * (r + BALL_R);
  const vn = b.vx * nx + b.vz * nz;
  if (vn < 0) {
    b.vx -= (1 + e) * vn * nx;
    b.vz -= (1 + e) * vn * nz;
  }
  return true;
}

/** How a roll ends a step: still rolling, holed, in the water, stopped */
export type RollEnd = 'roll' | 'holed' | 'water' | 'stop';
/** The ball a step on on hole `k` at the round's time `t`; its events into `ev` */
export function rollStep(k: number, b: MiniBall, t: number, dt: number, ev: ChipEv[] | null, rng: () => number, s?: { looped: number }): RollEnd {
  const h = HOLES[k];
  const p = holePatch(k);
  const rails = railsOf(h, p);
  const [cx, cz] = [h.cup[0] * p.L, h.cup[1] * p.W];
  const sd = dt / SUB;
  for (let n = 0; n < SUB; n++) {
    const [gx, gz] = pullAt(h, p, b.x, b.z);
    b.vx += gx * sd;
    b.vz += gz * sd;
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 0) {
      const k2 = Math.max(0, sp - ROLL * sd) / sp;
      b.vx *= k2;
      b.vz *= k2;
    }
    b.x += b.vx * sd;
    b.z += b.vz * sd;
    let hit = false;
    for (const r of rails) hit = offSegment(b, r, RAIL_E) || hit;
    for (const [u, v, r, kick] of h.posts ?? []) {
      if (offPost(b, u * p.L, v * p.W, r, kick ? KICK_E : POST_E)) {
        hit = true;
        if (kick) ev?.push('power');
      }
    }
    const tt = t + (n + 1) * sd;
    for (const spn of h.spinners ?? []) {
      const seg = spinnerAt(spn, p, tt);
      // (the bar's speed where the ball meets it: ω × r from its middle)
      const [mx, mz] = [spn.at[0] * p.L, spn.at[1] * p.W];
      const [rx, rz] = [b.x - mx, b.z - mz];
      if (offSegment(b, seg, 0.6, [-spn.w * rz, spn.w * rx])) hit = true;
    }
    if (hit && Math.hypot(b.vx, b.vz) > 0.25) ev?.push('hit');
    // The loop: through it with the speed along it, else rolled back out the way it came
    if (h.loop) {
      const lb = wr(p, h.loop.b);
      if (inR(lb, b.x, b.z) && b.vx > 0 && (!s || s.looped === 0)) {
        if (b.vx < h.loop.speed) {
          b.vx = -Math.abs(b.vx) * 0.6;
          b.x = lb[0] - BALL_R;
        } else {
          b.vx *= 0.85;
          b.x = lb[2] + BALL_R;
          if (s) s.looped = 1;
          ev?.push('power');
        }
      }
    }
    // The cup: slow enough over it, in; too quick, a lip-out
    const dc = Math.hypot(b.x - cx, b.z - cz);
    if (dc < CUP_R) {
      const v = Math.hypot(b.vx, b.vz);
      if (v < DROP) {
        b.x = cx;
        b.z = cz;
        b.vx = b.vz = 0;
        return 'holed';
      }
      if (dc < CUP_R * 0.6) {
        const a = (rng() - 0.5) * 0.9;
        const [c, si] = [Math.cos(a), Math.sin(a)];
        [b.vx, b.vz] = [(b.vx * c - b.vz * si) * 0.7, (b.vx * si + b.vz * c) * 0.7];
        b.x = cx + (b.vx / v) * CUP_R;
        b.z = cz + (b.vz / v) * CUP_R;
        ev?.push('hit');
      }
    }
    if (inWater(h, p, b.x, b.z)) return 'water';
  }
  const v = Math.hypot(b.vx, b.vz);
  const [gx, gz] = pullAt(h, p, b.x, b.z);
  // (stopped: slow and on the level, or slow where the slope can't move it from rest)
  if (v < 0.03 && Math.hypot(gx, gz) < ROLL) return 'stop';
  return 'roll';
}

/* ---------- The round ---------- */

const teeOf = (k: number): MiniBall => {
  const h = HOLES[k];
  const p = holePatch(k);
  return { x: h.tee[0] * p.L, z: h.tee[1] * p.W, vx: 0, vz: 0 };
};
/** The aim along the line to the cup (radians off the hole's way, + to the right) */
export function aimAtCup(k: number, b: { x: number; z: number }): number {
  const h = HOLES[k];
  const p = holePatch(k);
  return Math.atan2(h.cup[1] * p.W - b.z, h.cup[0] * p.L - b.x);
}
function startHole(s: State, k: number) {
  s.hole = k;
  s.ball = teeOf(k);
  s.from = [s.ball.x, s.ball.z];
  s.strokes = 0;
  s.aim = aimAtCup(k, s.ball);
  s.phase = 'aim';
  s.looped = 0;
}
/** Strike: the ball off at the aim, pushed or pulled by the accuracy, at the power's speed */
export function strike(s: State, power: number, accuracy: number) {
  if (s.phase === 'over' || s.phase === 'roll' || s.phase === 'holed') return;
  const a = s.aim + accuracy * MISS;
  const v = Math.max(0.05, power) * SPEED;
  s.from = [s.ball.x, s.ball.z];
  s.ball.vx = Math.cos(a) * v;
  s.ball.vz = Math.sin(a) * v;
  s.power = power;
  s.accuracy = accuracy;
  s.strokes++;
  s.looped = 0;
  s.phase = 'roll';
  s.word = Math.abs(accuracy) < 0.2 ? '' : accuracy < 0 ? 'Pulled' : 'Pushed';
  s.ev.push('blip');
}
/** A touch screen's pull-back: how far down and across so far, its full length; `done` lets go (the stroke) */
export function pullStroke(s: State, dx: number, dy: number, full: number, done = true) {
  if (s.phase !== 'aim' && s.phase !== 'power' && s.phase !== 'accuracy') return (s.drag = null);
  const short = Math.hypot(dx, dy) < PULL.least || dy <= 0;
  s.drag = short ? null : pullShot(dx, dy, full);
  if (!done || !s.drag) return;
  const { power, accuracy } = s.drag;
  s.drag = null;
  s.phase = 'aim';
  strike(s, power, accuracy);
}
function holeOut(s: State) {
  s.card[s.hole] = s.strokes;
  const pts = holePoints(s.strokes, HOLES[s.hole].par);
  s.points += pts;
  s.played++;
  s.word = s.strokes === 1 ? 'Hole in one' : s.strokes <= HOLES[s.hole].par - 2 ? 'Eagle' : s.strokes === HOLES[s.hole].par - 1 ? 'Birdie' : s.strokes === HOLES[s.hole].par ? 'Par' : s.strokes > MAX_STROKES ? 'Picked up' : s.strokes === HOLES[s.hole].par + 1 ? 'Bogey' : 'Over par';
  s.ev.push(s.strokes <= HOLES[s.hole].par ? 'score' : 'lose');
  s.phase = 'holed';
  s.wait = 0;
}
function hud(s: State) {
  const h = HOLES[s.hole];
  const played = s.card.reduce<[number, number]>((a, c, k) => (c === null ? a : [a[0] + c, a[1] + HOLES[k].par]), [0, 0]);
  const to = played[0] - played[1];
  const said = s.phase === 'holed' || (s.word && s.phase === 'aim' && s.strokes > 0) ? ` · ${s.word}` : '';
  s.hud = s.phase === 'over' ? `Card ${played[0]} · ${to === 0 ? 'Level' : to > 0 ? `+${to}` : to}` : `Hole ${s.hole + 1} · Par ${h.par} · Stroke ${Math.min(MAX_STROKES, s.strokes + (s.phase === 'roll' || s.phase === 'holed' ? 0 : 1))} · ${to === 0 ? 'Level' : to > 0 ? `+${to}` : to}${said}`;
}

/** A round from hole `first` (the floor's first: 0, 6 or 12) */
export function createMini(seed: number, first = 0): State {
  const s: State = {
    rng: arcadeRng(seed),
    hole: first,
    first,
    played: 0,
    phase: 'aim',
    ball: teeOf(first),
    from: [0, 0],
    aim: 0,
    meter: 0,
    power: 0,
    accuracy: 0,
    strokes: 0,
    card: HOLES.map(() => null),
    points: 0,
    t: 0,
    wait: 0,
    looped: 0,
    word: '',
    drag: null,
    ev: [],
    hud: '',
  };
  startHole(s, first);
  hud(s);
  return s;
}

export function stepMini(s: State, input: ArcadeInput, dt: number) {
  s.ev.length = 0;
  s.t += dt;
  if (s.phase === 'over') return;
  if (s.phase === 'aim' || s.phase === 'power') {
    if (input.left) s.aim -= AIM_RATE * dt;
    if (input.right) s.aim += AIM_RATE * dt;
  }
  // The meter: the first press starts it, the second sets the power on the way up, the third the accuracy coming down
  const press = input.pressed && input.action;
  if (s.phase === 'aim' && press) {
    s.phase = 'power';
    s.meter = 0;
    s.power = 0;
  } else if (s.phase === 'power' || s.phase === 'accuracy') {
    s.meter += dt;
    const v = reading(s.meter);
    if (s.phase === 'power') {
      if (press) {
        s.power = Math.max(0.05, Math.min(METER.top, v));
        s.phase = 'accuracy';
      } else if (s.meter > METER.top / METER.rate && v <= 0) s.phase = 'aim';
    } else if (press || v <= METER.end) {
      const acc = press ? Math.max(-1, Math.min(1, -v / METER.window)) : 1;
      s.phase = 'aim';
      strike(s, s.power, acc);
    }
  }
  if (s.phase === 'roll') {
    const end = rollStep(s.hole, s.ball, s.t - dt, dt, s.ev, s.rng, s);
    if (end === 'holed') holeOut(s);
    else if (end === 'water') {
      // (a stroke's penalty, the ball back where it was struck from)
      s.strokes++;
      s.ball = { x: s.from[0], z: s.from[1], vx: 0, vz: 0 };
      s.word = 'Splash';
      s.ev.push('lose');
      if (s.strokes >= MAX_STROKES) (s.strokes = MAX_STROKES + 1), holeOut(s);
      else (s.phase = 'aim'), (s.aim = aimAtCup(s.hole, s.ball));
    } else if (end === 'stop') {
      if (s.strokes >= MAX_STROKES) (s.strokes = MAX_STROKES + 1), holeOut(s);
      else (s.phase = 'aim'), (s.aim = aimAtCup(s.hole, s.ball));
    }
  } else if (s.phase === 'holed') {
    s.wait += dt;
    if (s.wait > 1.6) {
      if (s.played >= HOLES.length) s.phase = 'over';
      else startHole(s, (s.hole + 1) % HOLES.length);
    }
  }
  hud(s);
}

export const rules: ArcadeRules<State> = {
  w: 320,
  h: 56,
  create: (seed) => createMini(seed, 0),
  step: stepMini,
  score: (s) => s.points,
  over: (s) => s.phase === 'over',
};
/** The rules for a round from floor `f`'s first hole (0, 1, 2: T11, T12, T13), round all eighteen */
export const rulesFrom = (f: number): ArcadeRules<State> => ({ ...rules, create: (seed) => createMini(seed, f * 6) });
export { PATCHES };

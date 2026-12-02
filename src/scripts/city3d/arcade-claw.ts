/*
 * The claw machine on the Emporium's mezzanine (docs/emporium-plan.md Phase 6, the owner's calls, 2026-12-02: played in
 * 3D at the machine; the plushies won sit on a shelf in his lounge). DOM-free (on `DOM_FREE`), its own chunk's with
 * the arcade's, tested in tests/arcade-claw.test.ts; drawn in 3D by claw3d.ts in the machine's glass case
 * (arcadehall.ts `CLAW`), run by arcade-ui.ts.
 *
 * One go a play: the claw over the case's floor of plushies (`State.toys`, a seeded pile of the arcade's `PLUSHIES`),
 * moved left, right, in and out (`MOVE`) till the button or the clock (`TIME`) drops it; down it goes, closes, and
 * holds what's under it by how near its middle it was (`GRIP`), rolled once on the grab and a little as it rises and
 * carries to the chute (`SLIP`); over the chute it lets go: a win, its plushie's kind (`State.won`). The case is in
 * its own units, x and z −1 to 1 across its floor, y 0 at the claw's top and 1 at the plushies.
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules } from './arcade';
import { PLUSHIE_KINDS } from './tycoon';

/** How long you have to place the claw, its speed across the case, how fast it drops and rises */
export const TIME = 15;
export const MOVE = 0.9;
export const DROP = 1.1;
export const RISE = 0.8;
/** The chute in the case's front left: where the claw carries to and lets go */
export const CHUTE = { x: -0.78, z: 0.78 };
/** How near a plushie's middle the claw must close to hold it at all, and how much its hold is worth then */
export const GRIP = { reach: 0.24, best: 0.9, worst: 0.25 };
/** A held plushie's chance of slipping each second it's carried, by how weak the hold is */
export const SLIP = 0.45;
/** How many plushies lie in the case */
export const TOYS = 14;

export type Phase = 'aim' | 'drop' | 'close' | 'lift' | 'carry' | 'open' | 'done';
export interface Toy {
  x: number;
  z: number;
  kind: number;
  /** Turned on the pile (radians), for the drawing */
  turn: number;
}
export interface State {
  rng: () => number;
  t: number;
  phase: Phase;
  /** Time left to aim */
  left: number;
  /** The claw: across the case, and how far down (0 top, 1 the plushies) */
  x: number;
  z: number;
  y: number;
  /** How far its prongs have closed (0 open, 1 shut) */
  shut: number;
  toys: Toy[];
  /** The plushie it holds (its index in `toys`), and how well (0 to 1); −1 none */
  held: number;
  grip: number;
  /** A plushie that slipped, falling back (its index, and where it is in its fall: 0 at the claw, 1 on the floor) */
  falling: { i: number; f: number } | null;
  /** Won: the plushie's kind; −1 none (yet) */
  won: number;
  /** When it ended (the run's over a moment after) */
  endT: number;
}

function create(seed: number): State {
  const rng = arcadeRng(seed);
  const toys: Toy[] = [];
  for (let k = 0; k < TOYS; k++) {
    // (a pile: spread over the floor, none in the chute's corner)
    let x = 0;
    let z = 0;
    do {
      x = rng() * 1.7 - 0.85;
      z = rng() * 1.7 - 0.85;
    } while (Math.hypot(x - CHUTE.x, z - CHUTE.z) < 0.45 || toys.some((q) => Math.hypot(q.x - x, q.z - z) < 0.2));
    toys.push({ x, z, kind: Math.floor(rng() * PLUSHIE_KINDS), turn: rng() * Math.PI * 2 });
  }
  return { rng, t: 0, phase: 'aim', left: TIME, x: 0, z: -0.2, y: 0, shut: 0, toys, held: -1, grip: 0, falling: null, won: -1, endT: 0 };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** The plushie nearest under the claw, and how far (∞ none) */
export function nearest(s: State): { i: number; d: number } {
  let best = { i: -1, d: Infinity };
  s.toys.forEach((q, i) => {
    const d = Math.hypot(q.x - s.x, q.z - s.z);
    if (d < best.d) best = { i, d };
  });
  return best;
}
/** How well the claw holds a plushie `d` from its middle (0 none) */
export const holdFor = (d: number) => (d > GRIP.reach ? 0 : GRIP.worst + (GRIP.best - GRIP.worst) * (1 - d / GRIP.reach));

function step(s: State, input: ArcadeInput, dt: number) {
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.05);
  // (the clock runs on once it's done, so the run ends a moment after)
  s.t += dt;
  if (s.phase === 'done') return;
  if (s.falling) {
    s.falling.f = Math.min(1, s.falling.f + dt * 2.2);
    if (s.falling.f >= 1) s.falling = null;
  }
  switch (s.phase) {
    case 'aim': {
      s.x = clamp(s.x + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * MOVE * dt, -0.9, 0.9);
      s.z = clamp(s.z + ((input.down ? 1 : 0) - (input.up ? 1 : 0)) * MOVE * dt, -0.9, 0.9);
      s.left = Math.max(0, s.left - dt);
      if (input.pressed || s.left === 0) s.phase = 'drop';
      break;
    }
    case 'drop':
      s.y = Math.min(1, s.y + DROP * dt);
      if (s.y >= 1) s.phase = 'close';
      break;
    case 'close': {
      s.shut = Math.min(1, s.shut + dt * 2.5);
      if (s.shut >= 1) {
        // (what's under it, held by how near its middle; rolled once)
        const n = nearest(s);
        const g = n.i >= 0 ? holdFor(n.d) : 0;
        if (g > 0 && s.rng() < g) {
          s.held = n.i;
          s.grip = g;
        }
        s.phase = 'lift';
      }
      break;
    }
    case 'lift':
    case 'carry': {
      if (s.phase === 'lift') {
        s.y = Math.max(0, s.y - RISE * dt);
        if (s.y <= 0) s.phase = 'carry';
      } else {
        const [dx, dz] = [CHUTE.x - s.x, CHUTE.z - s.z];
        const d = Math.hypot(dx, dz);
        const m = Math.min(d, MOVE * 1.2 * dt);
        if (d > 1e-6) (s.x += (dx / d) * m), (s.z += (dz / d) * m);
        if (d <= MOVE * 1.2 * dt) s.phase = 'open';
      }
      // (a weak hold may slip on the way)
      if (s.held >= 0 && s.rng() < SLIP * (1 - s.grip) * dt) {
        const q = s.toys[s.held];
        Object.assign(q, { x: clamp(s.x, -0.85, 0.85), z: clamp(s.z, -0.85, 0.85) });
        s.falling = { i: s.held, f: 0 };
        s.held = -1;
      }
      break;
    }
    case 'open':
      s.shut = Math.max(0, s.shut - dt * 2.5);
      if (s.shut <= 0) {
        if (s.held >= 0) {
          s.won = s.toys[s.held].kind;
          s.toys.splice(s.held, 1);
          s.held = -1;
        }
        s.phase = 'done';
        s.endT = s.t;
      }
      break;
  }
}

export const rules: ArcadeRules<State> = {
  w: 1,
  h: 1,
  create,
  step,
  score: (s) => (s.won >= 0 ? 1 : 0),
  // (over a moment after the claw opens, so the win's seen)
  over: (s) => s.phase === 'done' && s.t - s.endT > 0.8,
};

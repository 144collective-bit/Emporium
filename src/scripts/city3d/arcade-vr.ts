/*
 * Far Worlds, the VR rooms' game (docs/emporium-plan.md Phase 13, the owner's calls, 2026-12-03: three short made-up
 * worlds to look round, on the east tower's T13-15, a world a floor). DOM-free (on `DOM_FREE`), seeded, tested in
 * tests/arcade-vr.test.ts; drawn by arcade-vr-view.ts full screen as a cabinet is (the headset's view).
 *
 * - **Looking round**: ←/→ turn the head (all the way round), ↑/↓ look up and down (`PITCH` at most); the view is
 *   `FOV` wide.
 * - **The world's creatures** (`CREATURES` of its kind, from the seed): each drifts round its own spot as the clock goes
 *   (`creatureAt()`). With one in the sights (within `SIGHT` of the middle of the view), the button tags it: found.
 *   The button with nothing there does nothing.
 * - **The score**: `FIND` a creature found; all found, `QUICK` more for each second left of `LIMIT`. Out of time or all
 *   found, it's over (a moment later, for the last tag's flash).
 */
import { arcadeRng, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';
import type { VrWorld } from './eastfloors';

export const W = 256;
export const H = 160;
export const FOV = Math.PI / 2;
export const VFOV = (FOV * H) / W;
export const PITCH = 0.55;
export const TURN = 1.7;
export const TILT = 1.0;
export const SIGHT = 0.13;
export const CREATURES = 6;
export const FIND = 1000;
export const QUICK = 50;
export const LIMIT = 90;
const END_DELAY = 1;

export interface Creature {
  /** Its home (yaw round from the start's view, pitch up), how far and how fast it drifts round it */
  yaw: number;
  pitch: number;
  r: number;
  speed: number;
  phase: number;
  found: boolean;
  foundT: number;
}
export interface State {
  world: VrWorld;
  yaw: number;
  pitch: number;
  t: number;
  things: Creature[];
  found: number;
  done: boolean;
  doneT: number;
  over: boolean;
  /** The last tag (its time; a miss of the button is shown too) */
  tagT: number;
  missT: number;
  prev: boolean;
  hud: string;
  ev: ChipEv[];
  seed: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** A creature's place at `t`: drifting round its home */
export function creatureAt(c: Creature, t: number): { yaw: number; pitch: number } {
  const a = c.phase + t * c.speed;
  return { yaw: wrap(c.yaw + Math.cos(a) * c.r), pitch: Math.max(-PITCH, Math.min(PITCH, c.pitch + Math.sin(a * 1.3) * c.r * 0.5)) };
}

export function create(world: VrWorld, seed: number): State {
  const r = arcadeRng(seed);
  // (spread round the whole way, never two close; up in the sky for the moths and the kites, lower for the fish)
  const things: Creature[] = [];
  for (let k = 0; k < CREATURES; k++) {
    const base = (k / CREATURES) * Math.PI * 2 + (r() - 0.5) * 0.6 + 0.6;
    const pitch = world === 'coral' ? -0.25 + r() * 0.5 : world === 'moon' ? -0.15 + r() * 0.5 : -0.05 + r() * 0.45;
    things.push({ yaw: wrap(base), pitch, r: 0.08 + r() * 0.1, speed: 0.4 + r() * 0.5, phase: r() * 6.28, found: false, foundT: 0 });
  }
  return { world, yaw: 0, pitch: 0, t: 0, things, found: 0, done: false, doneT: 0, over: false, tagT: -9, missT: -9, prev: true, hud: `Found 0 of ${CREATURES}`, ev: [], seed };
}

/** The creature in the sights now, if any (the nearest the middle) */
export function inSights(s: State): Creature | null {
  let best: Creature | null = null;
  let bd = SIGHT;
  for (const c of s.things) {
    if (c.found) continue;
    const p = creatureAt(c, s.t);
    const d = Math.hypot(wrap(p.yaw - s.yaw), p.pitch - s.pitch);
    if (d < bd) (bd = d), (best = c);
  }
  return best;
}

export function step(s: State, inp: ArcadeInput, dt: number): void {
  s.ev.length = 0;
  if (s.over) return;
  s.t += dt;
  if (s.done) {
    if (s.t - s.doneT >= END_DELAY) s.over = true;
    return;
  }
  s.yaw = wrap(s.yaw + ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * TURN * dt);
  s.pitch = Math.max(-PITCH, Math.min(PITCH, s.pitch + ((inp.up ? 1 : 0) - (inp.down ? 1 : 0)) * TILT * dt));
  const press = inp.action && !s.prev;
  s.prev = inp.action;
  if (press) {
    const c = inSights(s);
    if (c) {
      c.found = true;
      c.foundT = s.t;
      s.found++;
      s.tagT = s.t;
      s.ev.push(s.found === CREATURES ? 'score' : 'power');
    } else {
      s.missT = s.t;
      s.ev.push('blip');
    }
  }
  const left = Math.max(0, LIMIT - s.t);
  if (s.found === CREATURES || left <= 0) {
    s.done = true;
    s.doneT = s.t;
    if (left <= 0 && s.found < CREATURES) s.ev.push('lose');
  }
  s.hud = s.done && s.found === CREATURES ? `All ${CREATURES} found` : `Found ${s.found} of ${CREATURES} · ${Math.ceil(left)}s`;
}

export function points(s: State): number {
  return s.found * FIND + (s.found === CREATURES ? Math.round(Math.max(0, LIMIT - s.doneT)) * QUICK : 0);
}

export function rulesFor(world: VrWorld): ArcadeRules<State> {
  return { w: W, h: H, create: (seed) => create(world, seed), step, score: points, over: (s) => s.over };
}
export const rules = rulesFor('coral');

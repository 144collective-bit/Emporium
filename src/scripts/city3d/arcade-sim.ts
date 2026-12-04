/*
 * The racing simulators' race (docs/emporium-plan.md Phase 13: the owner's calls, 2026-12-03). DOM-free (on
 * `DOM_FREE`), seeded, tested in tests/arcade-sim.test.ts; its rig and course simrig.ts, its picture
 * arcade-sim-view.ts, run by arcade-ui.ts full screen as a cabinet is.
 *
 * **The kart's own physics:** it's the kart park's race (kart-sim.ts `createKartSim()`) as a time trial, alone on the
 * rig's course, in the rocket kart at the sport class: the same grip, drift, boost pads, jump, run-off and put-back
 * as at the park. ↑ gas, ↓ brake, ←/→ steer, the button the hop and drift (held round a bend, let go for the boost).
 * Two laps of the circuit (either way), one of Riverside Raceway (either way: it's twice the length).
 *
 * **The score** is by the time against the course's par (`PAR`, the park's own driver's time, held by the tests):
 * ten thousand at par, more faster, less slower (`simScore()`); out of time (`limit`, twice par), a share of two
 * thousand by how far round.
 */
import { STEP, type ArcadeInput, type ArcadeRules, type ChipEv } from './arcade';
import { createKartSim, tune, type KartEvent, type KartSim } from './kart-sim';
import type { RaceCourseId } from './kartcircuit';
import { KART_SPECS } from './mykart';

export const W = 384;
export const H = 216;
/** Laps a race, by course */
export const SIM_LAPS: Record<RaceCourseId, number> = { circuit: 2, 'circuit-reverse': 2, riverside: 1, 'riverside-reverse': 1 };
/** Par (seconds from the lights, the countdown in it): the park's own driver's time over the laps, rounded up */
export const PAR: Record<RaceCourseId, number> = { circuit: 59, 'circuit-reverse': 57, riverside: 66, 'riverside-reverse': 66 };
/** The kart and class raced */
export const SIM_KART = 'rocket' as const;
export const SIM_CLASS = 'sport' as const;

export interface State {
  course: RaceCourseId;
  sim: KartSim;
  laps: number;
  par: number;
  limit: number;
  /** Finished (its time), or out of time; over once the finish has been seen a moment */
  done: boolean;
  timeUp: boolean;
  overT: number;
  over: boolean;
  /** The best lap so far, the last lap's start (seconds) */
  best: number;
  lapStart: number;
  /** The header's line */
  hud: string;
  ev: ChipEv[];
  /** The kart's events this step, for the picture (sparks, the boost's flash) */
  kev: KartEvent[];
  /** The input the race last stepped with, for the wheel on the picture */
  steer: number;
}

/** Points for a finish in `time` against `par`: ten thousand at par, by the ratio, to tens */
export const simScore = (time: number, par: number) => Math.max(0, Math.round((10000 * par) / Math.max(time, par * 0.5) / 10) * 10);
const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

export function createSim(course: RaceCourseId, seed: number, auto = false): State {
  const laps = SIM_LAPS[course];
  const sim = createKartSim({ course, cup: 'time', cls: SIM_CLASS, player: { kart: SIM_KART, tune: tune(KART_SPECS[SIM_KART], SIM_CLASS) }, rivals: [], seed, laps, auto });
  const par = PAR[course];
  return { course, sim, laps, par, limit: par * 2, done: false, timeUp: false, overT: 0, over: false, best: 0, lapStart: 0, hud: `Lap 1 of ${laps}`, ev: [], kev: [], steer: 0 };
}

export function stepSim(s: State, inp: ArcadeInput, dt: number): void {
  s.ev.length = 0;
  if (s.over) return;
  if (s.done) {
    s.overT += dt;
    if (s.overT >= 1.6) s.over = true;
    s.kev = s.sim.step(dt, { throttle: 0, steer: 0, drift: false });
    return;
  }
  const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  s.steer += (steer - s.steer) * Math.min(1, dt * 10);
  s.kev = s.sim.step(dt, { throttle: inp.up ? 1 : inp.down ? -1 : 0, steer, drift: inp.action });
  const p = s.sim.player;
  for (const e of s.kev) {
    if (e.kind === 'count' || e.kind === 'go') s.ev.push('blip');
    else if (e.kind === 'lap' && e.kart === 0) {
      const lt = s.sim.time - s.lapStart;
      s.best = s.best ? Math.min(s.best, lt) : lt;
      s.lapStart = s.sim.time;
      s.ev.push('score');
    } else if (e.kind === 'finish' && e.kart === 0) {
      const lt = e.time - s.lapStart;
      s.best = s.best ? Math.min(s.best, lt) : lt;
      s.done = true;
      s.ev.push('score');
    } else if ((e.kind === 'boost' || e.kind === 'pad' || e.kind === 'startBoost') && e.kart === 0) s.ev.push('power');
    else if ((e.kind === 'reset' || e.kind === 'bump') && e.kart === 0) s.ev.push('hit');
  }
  if (!s.done && s.sim.time >= s.limit) {
    s.done = s.timeUp = true;
    s.ev.push('lose');
  }
  const lap = Math.min(s.laps, p.lap + 1);
  s.hud = s.done ? (s.timeUp ? 'Out of time' : `Time ${fmt(p.finishT)}`) : `Lap ${lap} of ${s.laps} · ${fmt(Math.max(0, s.sim.time))}${s.best ? ` · Best lap ${fmt(s.best)}` : ''}`;
}

/** How far round the race is (0..1): its laps and the way round this one */
export function simProgress(s: State): number {
  const p = s.sim.player;
  if (p.finished) return 1;
  return Math.max(0, Math.min(1, p.progress / (s.sim.course.L * s.laps)));
}
export function simPoints(s: State): number {
  const p = s.sim.player;
  if (p.finished && !s.timeUp) return simScore(p.finishT, s.par);
  if (s.timeUp) return Math.round((2000 * simProgress(s)) / 10) * 10;
  return 0;
}

/** The rules for a rig's course (arcade-ui.ts's `at()`) */
export function rulesFor(course: RaceCourseId): ArcadeRules<State> {
  return {
    w: W,
    h: H,
    create: (seed) => createSim(course, seed),
    step: stepSim,
    score: simPoints,
    over: (s) => s.over,
  };
}
export const rules = rulesFor('circuit');
export { STEP };

/*
 * A film's kart race (docs/film-plan.md Phase 7, the owner's pick of 2026-12-21: a race with the jump; Riverside
 * Raceway has no jump, so its big moment is the crest over the tunnel's hill): Degen and seven of the grid's regulars
 * (kartlineup.ts) at Riverside Raceway, raced by the karts' own rules (kart-sim.ts `createKartSim()`, Degen driven by
 * its own brain, `auto`), seeded, so it's the same race every take. DOM-free (on `DOM_FREE`), tested in
 * tests/filmrace.test.ts; drawn by filmrace3d.ts, its own chunk.
 *
 * A lap takes over a minute, so a film doesn't sit through it: a shot can put the race on to a moment of its own at
 * its cut (`Shot.race`, the race's seconds), as a shot can set the wall clock. The film slows by itself over the crest
 * and at the flag, the whole city with it, as the fight's does.
 */
import { createKartSim, NO_INPUT, TICK, tune, type KartSim } from './kart-sim';
import { RIVER_COURSES } from './kartcourse2';
import type { Course2Id } from './kartcircuit2';
import { KART_SPECS } from './mykart';
import { PLAYER_KARTS, type KartId } from './vehicleids';
import { LINEUP } from './kartlineup';
import { CAR_PAINTS, type PaintId } from './vehicleids';
import { simSeconds, slowTable, unslowed, type Zone } from './filmslow';
import { along, frame, at as atLine } from './kartpark';
import type { V3 } from './film';

/** A film's race */
export interface FilmRace {
  /** When the karts are on the grid, the countdown starting (film seconds); nobody's racing before */
  at: number;
  /** Which way round */
  course: Course2Id;
  /** Degen's kart and its paint */
  kart: KartId;
  paint: PaintId;
  /** The same seed, the same race */
  seed: number;
  /** No slow motion over the crest and at the flag */
  slow?: false;
  /** SlimeWhale and Smilex at the wheel of the two karts he races most (`raceCrew()`: Phase 4f) */
  costars?: true;
}

export const RACE_COURSES: readonly Course2Id[] = ['riverside', 'riverside-reverse'];
/** The engine class the film's race runs at, and its cup (the rivals' pace) */
const CLS = 'sport';
const CUP = 'rookie';
/** The countdown (seconds) before the GO, as the game's */
export const RACE_COUNT = 3;
/** The most seconds kept (a lap and a little; he's over the line well before) */
export const RACE_MOST = 110;
/** Seconds kept after he's over the line */
const AFTER = 4;
/** Each kart at each tick: x, y (with the hop), z, heading (three's: nose +x at 0, a spin added), steer, speed,
 * drift (-1, 0, 1), banking, boost (0/1) */
export const RACER_STRIDE = 9;
/** How slow over the crest and at the flag, and how long either side (race seconds) */
export const SLOW_RACE = { crest: { before: 0.25, after: 0.6, rate: 0.3 }, flag: { before: 0.3, after: 0.8, rate: 0.3 } };
/** A rival he's racing: within this far along (m), kept while it stays within `keep` */
export const RIVAL = { near: 9, keep: 14 };

export interface RaceRun {
  ticks: number;
  /** How many karts, Degen the last */
  karts: number;
  me: number;
  states: Float32Array;
  /** Degen's place and lap at each tick */
  place: Uint8Array;
  /** The kart he's racing at each tick (-1: none near) */
  rival: Int8Array;
  /** The GO, each time he gains a place, the crest, his finish (race seconds) */
  go: number;
  passes: { at: number; place: number }[];
  crest: number;
  finish: number;
  /** Where the crest is along the line (m) */
  crestS: number;
  zones: Zone[];
  table: Float32Array;
}

const runs = new Map<string, RaceRun>();
const runKey = (g: Pick<FilmRace, 'course' | 'kart' | 'seed'>) => `${g.course}/${g.kart}/${g.seed}`;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Seven of the regulars, as the rookie cup lines them up */
export const raceRivals = () => LINEUP.slice(0, 7);

/** The highest point of a course's line: the crest over the tunnel (s along) */
export function crestOf(course: Course2Id) {
  const c = RIVER_COURSES[course];
  let top = -Infinity;
  let s = 0;
  for (let i = 0; i < c.y.length; i++)
    if (c.y[i] > top) {
      top = c.y[i];
      s = i * c.step;
    }
  return s;
}

/** The race a course, kart and seed make (worked out once: a few kept) */
export function raceRun(g: Pick<FilmRace, 'course' | 'kart' | 'seed'>): RaceRun {
  const key = runKey(g);
  const had = runs.get(key);
  if (had) return had;
  const course = RACE_COURSES.includes(g.course) ? g.course : 'riverside';
  const kart = PLAYER_KARTS.includes(g.kart) ? g.kart : 'rocket';
  const sim: KartSim = createKartSim({
    course,
    cup: CUP,
    cls: CLS,
    laps: 1,
    player: { kart, tune: tune(KART_SPECS[kart], CLS) },
    rivals: raceRivals().map((r) => ({ kart: r.kart, tune: tune(KART_SPECS[r.kart], CLS) })),
    seed: g.seed,
    auto: true,
  });
  const c = sim.course;
  const n = sim.racers.length;
  const me = sim.player.i;
  const most = Math.round(RACE_MOST / TICK);
  const states = new Float32Array((most + 1) * n * RACER_STRIDE);
  const place = new Uint8Array(most + 1);
  const rival = new Int8Array(most + 1);
  const crestS = crestOf(course);
  const passes: { at: number; place: number }[] = [];
  let go = RACE_COUNT;
  let crest = -1;
  let finish = -1;
  let cur = -1;
  let tick = 0;
  const keep = () => {
    sim.racers.forEach((k, i) => {
      const hop = k.hopT > 0 ? Math.sin(Math.PI * (1 - k.hopT / 0.22)) * 0.16 : 0;
      const spin = k.spinT > 0 ? (1 - k.spinT / k.spinLen) * Math.PI * 4 : 0;
      states.set([k.x, k.y + Math.max(0, hop), k.z, k.yaw + spin, k.steer, k.speed, k.drift, k.roll, k.boostT > 0 ? 1 : 0], (tick * n + i) * RACER_STRIDE);
    });
    place[tick] = sim.player.place;
    // (who he's racing: the nearest along the track, kept while it stays close)
    const p = sim.player;
    if (cur >= 0 && Math.abs(along(c, p.s, sim.racers[cur].s)) > RIVAL.keep) cur = -1;
    if (cur < 0) {
      let best = RIVAL.near;
      sim.racers.forEach((k, i) => {
        if (i === me) return;
        const d = Math.abs(along(c, p.s, k.s));
        if (d < best) {
          best = d;
          cur = i;
        }
      });
    }
    rival[tick] = cur;
  };
  keep();
  let lastS = sim.player.s;
  while (tick < most) {
    const was = sim.player.place;
    const evs = sim.step(TICK, NO_INPUT);
    tick++;
    const t = tick * TICK;
    for (const e of evs) {
      if (e.kind === 'go') go = t;
      else if (e.kind === 'finish' && e.kart === me) finish = t;
    }
    // (each place he gains, once racing; the grid's shuffle at the start isn't a pass)
    if (sim.started && finish < 0 && sim.player.place < was) passes.push({ at: t, place: sim.player.place });
    const s = sim.player.s;
    // (over the crest: the first time across it after the GO)
    if (crest < 0 && sim.started && along(c, lastS, crestS) > 0 && along(c, s, crestS) <= 0) crest = t;
    lastS = s;
    keep();
    if (finish >= 0 && t > finish + AFTER) break;
  }
  const zones: Zone[] = [];
  if (crest >= 0) zones.push({ at: crest, ...SLOW_RACE.crest });
  if (finish >= 0) zones.push({ at: finish, ...SLOW_RACE.flag });
  const run: RaceRun = { ticks: tick + 1, karts: n, me, states, place, rival, go, passes, crest, finish, crestS, zones, table: slowTable(zones, tick * TICK) };
  runs.set(key, run);
  if (runs.size > 4) runs.delete(runs.keys().next().value!);
  return run;
}

/** The race's own seconds for `b` of the film's unslowed seconds since `from` (its unslowed seconds) began, and back */
export const raceSeconds = (g: FilmRace, b: number) => (b <= 0 || g.slow === false ? b : simSeconds(raceRun(g).table, b));
export const raceUnslowed = (g: FilmRace, s: number) => (s <= 0 || g.slow === false ? s : unslowed(raceRun(g).table, s));

/** A kart between ticks (`u` ticks in) */
export function kartAt(run: RaceRun, i: number, u: number) {
  const n = run.ticks - 1;
  const uu = Math.max(0, Math.min(n, u));
  const t0 = Math.floor(uu);
  const t1 = Math.min(n, t0 + 1);
  const k = uu - t0;
  const o0 = (t0 * run.karts + i) * RACER_STRIDE;
  const o1 = (t1 * run.karts + i) * RACER_STRIDE;
  const d = run.states;
  const lerp = (j: number) => d[o0 + j] + (d[o1 + j] - d[o0 + j]) * k;
  return { x: lerp(0), y: lerp(1), z: lerp(2), yaw: d[o0 + 3] + wrap(d[o1 + 3] - d[o0 + 3]) * k, steer: lerp(4), speed: lerp(5), drift: d[o0 + 6], roll: lerp(7), boost: d[o0 + 8] > 0 };
}

/* ---------- Where they are, for the cameras ---------- */

/** Who a race camera's on: Degen's kart, the one he's racing (else his), or the point between them */
export type RaceWho = 'degen' | 'rival' | 'both';
export const RACE_WHO: readonly RaceWho[] = ['degen', 'rival', 'both'];

/** The kart he's racing `u` ticks in, else the last he raced, else his own */
export function rivalOf(run: RaceRun, u: number) {
  const n = Math.min(run.ticks - 1, Math.max(0, Math.floor(u)));
  for (let i = n; i >= 0; i--) if (run.rival[i] >= 0) return run.rival[i];
  return run.me;
}

/** The two karts Degen races most (the most ticks as the one he's racing), SlimeWhale's first: the co-stars drive them (Phase 4f) */
export function raceCrew(run: RaceRun): [number, number] {
  const n = new Array<number>(run.karts).fill(0);
  for (let i = 0; i < Math.min(run.ticks, run.rival.length); i++) if (run.rival[i] >= 0 && run.rival[i] !== run.me) n[run.rival[i]]++;
  const order = [...n.keys()].filter((i) => i !== run.me).sort((a, b) => n[b] - n[a] || a - b);
  return [order[0], order[1]];
}

/** Where Degen's kart, the one he's racing or the point between is `s` race seconds in, as a followed thing's pose
 * (three's heading, facing +x at 0) */
export function racePose(run: RaceRun, who: RaceWho, s: number) {
  const u = s / TICK;
  const me = kartAt(run, run.me, u);
  // (the heading smoothed a little: a drift's wag doesn't shake a camera riding along)
  let cx = 0;
  let sn = 0;
  for (let k = -4; k <= 4; k++) {
    const a = kartAt(run, run.me, u + (k * 0.2) / 4 / TICK).yaw;
    cx += Math.cos(a);
    sn += Math.sin(a);
  }
  const mine = { x: me.x, y: me.y, z: me.z, yaw: Math.atan2(sn, cx) };
  if (who === 'degen') return mine;
  const o = kartAt(run, rivalOf(run, u), u);
  if (who === 'rival') return { x: o.x, y: o.y, z: o.z, yaw: o.yaw };
  return { x: (me.x + o.x) / 2, y: (me.y + o.y) / 2, z: (me.z + o.z) / 2, yaw: mine.yaw };
}

export interface RaceFraming {
  who: RaceWho;
  how: 'ride' | 'aim';
  pos: V3;
  target: V3;
  to?: { pos: V3; target: V3 };
}
/** The race's cameras, in the followed kart's frame ([ahead, up, to its right]); Trackside is put down beside the
 * next bend (`trackside()`) */
export const RACE_FRAMES: readonly [string, RaceFraming][] = [
  ['Chase', { who: 'degen', how: 'ride', pos: [-3, 1.15, 0], target: [3, 0.35, 0] }],
  ['Low chase', { who: 'degen', how: 'ride', pos: [-2.4, 0.34, 0.6], target: [4, 0.35, 0] }],
  ['Front', { who: 'degen', how: 'ride', pos: [2.1, 0.5, 0.25], target: [0, 0.5, 0] }],
  ['Wheel', { who: 'degen', how: 'ride', pos: [0.95, 0.2, 0.75], target: [-0.6, 0.38, 0] }],
  ['Above', { who: 'degen', how: 'ride', pos: [-3.2, 4.2, 0], target: [1.8, 0, 0] }],
  ['Side by side', { who: 'both', how: 'ride', pos: [0, 0.9, 3.6], target: [0, 0.3, 0] }],
  ['Rival', { who: 'rival', how: 'ride', pos: [1.8, 0.6, -0.6], target: [-3, 0.4, 0] }],
  ['Trackside', { who: 'degen', how: 'aim', pos: [0, 0, 0], target: [0, 0.45, 0] }],
];
export const raceFraming = (name: string) => (RACE_FRAMES.find(([n]) => n === name) ?? RACE_FRAMES[0])[1];

/** A trackside spot for the next bend he comes to after `s` race seconds: low on the outside of it, just past the
 * kerb and the run-off's edge (the world's x, y, z) */
export function trackside(g: Pick<FilmRace, 'course' | 'kart' | 'seed'>, s: number): V3 {
  const run = raceRun(g);
  const c = RIVER_COURSES[RACE_COURSES.includes(g.course) ? g.course : 'riverside'];
  const me = kartAt(run, run.me, s / TICK);
  // (his s now: the nearest point of the line)
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < c.x.length; i++) {
    const d = (c.x[i] - me.x) ** 2 + (c.z[i] - me.z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i * c.step;
    }
  }
  const turn = c.turns.map((t) => t.s).find((t) => along(c, best, t) > 12) ?? c.turns[0].s;
  const f = frame(c, turn);
  // (on the outside: a left bend's outside is its right)
  const side = f.k > 0 ? -1 : 1;
  const p = atLine(c, turn, side * 4.2);
  return [p.x, p.y + 0.3, p.z];
}

/** What happens, for the editor: the GO, each place he gains, the crest, the flag */
export function raceMoments(run: RaceRun): { at: number; what: string }[] {
  const out = [{ at: 0, what: 'On the grid' }, { at: run.go, what: 'Go' }];
  for (const p of run.passes) out.push({ at: p.at, what: `Up to P${p.place}` });
  if (run.crest >= 0) out.push({ at: run.crest, what: 'Over the crest' });
  if (run.finish >= 0) out.push({ at: run.finish, what: `The flag: P${run.place[Math.round(run.finish / TICK)]}` });
  return out.sort((a, b) => a.at - b.at);
}

/** A paint's colour */
export const paintOf = (id: PaintId) => (CAR_PAINTS.find((p) => p.id === id) ?? CAR_PAINTS[0]).hex;

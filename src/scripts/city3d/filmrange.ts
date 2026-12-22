/*
 * A film's range scene (docs/film-plan.md Phase 6, the owner's pick of 2026-12-21: drones only): Degen on a mark in
 * the street with a gun from the Armoury, taking the patrol drones out of the sky. DOM-free (on `DOM_FREE`), tested
 * in tests/filmrange.test.ts; drawn by filmrange3d.ts, its own chunk.
 *
 * The shooting is target practice's own rules (combat-sim.ts `createSim()`: the gun's rate, spread, ammo and reload,
 * the drones' patrol loops, their health, takedowns and respawns), seeded, so it's the same every take. Degen's hands
 * are a bot's here (`rangeRun()`): he turns onto the nearest drone in reach, comes up on the sight, fires when he's on
 * it and holds a moment to watch it fall before the next. Targets are the drones only (never anyone). The film slows
 * round each takedown (filmslow.ts), the whole city with it, as the fight's does.
 */
import * as THREE from 'three';
import { createSim, DRONES, TICK, WEAPONS, WEAPON_IDS, type WeaponId } from './combat-sim';
import { groundUnder } from './freecam';
import { simSeconds, slowTable, unslowed, type Zone } from './filmslow';
import type { V3 } from './film';

/** A film's range scene */
export interface FilmRange {
  /** When he's on his mark, gun out (film seconds); nobody's there before */
  at: number;
  /** His mark (world metres) */
  x: number;
  z: number;
  /** The gun (combat-sim.ts `WEAPONS`) */
  gun: WeaponId;
  /** The drones' patrol clock (combat-sim.ts `dronePose()`, seconds) at `at`: where they are when he starts */
  clock: number;
  /** The same seed, the same spread */
  seed: number;
  /** No slow motion on the takedowns (it slows by itself unless this says) */
  slow?: false;
  /** No muzzle flash, tracers, shells or sparks */
  fx?: false;
  /** SlimeWhale and Smilex a few steps behind him, cheering each drone down (Phase 4f: filmcrew.ts) */
  costars?: true;
}

/** The guns a range scene can have: all the Armoury's */
export const RANGE_GUNS: readonly WeaponId[] = WEAPON_IDS;
/** The seconds recorded from his start */
export const RANGE_MOST = 16;
/** Where his shots come from: up from the ground (his eye down the sight: figure.ts's size, about 0.86 tall), metres */
export const EYE = 0.78;
/** Degen's hands: how fast he turns onto a drone (rad a second at most, and the share a tick he closes on it), how
 * near he must be to fire (rad), how long he watches one fall before the next (s), how far he reaches (a share of
 * the gun's range, and at most `far` m: further, a drone's a speck on screen), and what a radian he'd turn counts as
 * in metres when he picks the next (the nearest, but not one behind him) */
export const HANDS = { turn: 2.6, close: 0.16, on: 0.018, watch: 0.45, reach: 0.8, far: 24, swing: 8 };
/** How slow round a takedown, and how long either side (sim seconds): the fall in slow motion */
export const SLOW_DOWN = { before: 0.1, after: 0.7, rate: 0.3 };
/** The fall: gravity (m/s²), its spin (rad/s) */
export const FALL = { g: 9, spin: 5 };

/** Degen at a tick: facing (figure convention: forward (sin, cos)), the aim's pitch, down the sight (0-1), reloading
 * (0-1 through it, 0 not), the drone he's after (-1: none) */
export interface RangeSnap {
  yaw: number;
  pitch: number;
  ads: number;
  reload: number;
  target: number;
}
export interface RangeShot {
  tick: number;
  from: V3;
  to: V3;
  /** The drone it hit (its index in `DRONES`), or -1 */
  drone: number;
}
export interface RangeDown {
  tick: number;
  drone: number;
  /** Where it was when it went down */
  at: V3;
  heading: number;
}
export interface RangeRun {
  ticks: number;
  /** The ground at his mark */
  ground: number;
  degen: RangeSnap[];
  /** Each drone at each tick: x, y, z, heading, down (1) or up (0); `DRONE_STRIDE` numbers a drone a tick */
  drones: Float32Array;
  shots: RangeShot[];
  /** Every hit (a drone, where) */
  hits: { tick: number; drone: number; at: V3 }[];
  downs: RangeDown[];
  zones: Zone[];
  table: Float32Array;
}
export const DRONE_STRIDE = 5;
const D = DRONES.length;

const runs = new Map<string, RangeRun>();
const runKey = (g: Pick<FilmRange, 'x' | 'z' | 'gun' | 'clock' | 'seed'>) => `${g.x}/${g.z}/${g.gun}/${g.clock}/${g.seed}`;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The scene a range's mark, gun, clock and seed make (worked out once: a handful kept) */
export function rangeRun(g: Pick<FilmRange, 'x' | 'z' | 'gun' | 'clock' | 'seed'>): RangeRun {
  const key = runKey(g);
  const had = runs.get(key);
  if (had) return had;
  const ground = groundUnder(g.x, g.z);
  const sim = createSim({
    ground,
    // (the shots that miss go on into the sky, or down to the ground)
    rayWorld: (from, dir, max) => (dir.y < -1e-6 ? Math.min(max, (from.y - ground) / -dir.y) : max),
    seed: g.seed,
  });
  const ME = 'degen';
  sim.addPlayer(ME);
  const gun = g.gun in WEAPONS ? g.gun : 'rifle';
  sim.equip(ME, gun);
  sim.setPoseTime(g.clock);
  sim.drain();
  const W = WEAPONS[gun];
  const firstDrone = sim.targets.findIndex((t) => t.kind === 'drone');
  const origin = new THREE.Vector3(g.x, ground + EYE, g.z);
  const dir = new THREE.Vector3();
  const n = Math.round(RANGE_MOST / TICK);
  const degen: RangeSnap[] = [];
  const drones = new Float32Array((n + 1) * D * DRONE_STRIDE);
  const shots: RangeShot[] = [];
  const hits: RangeRun['hits'] = [];
  const downs: RangeDown[] = [];
  const toward = (i: number) => {
    const t = sim.targets[firstDrone + i];
    const dx = t.x - origin.x;
    const dy = t.y - origin.y;
    const dz = t.z - origin.z;
    return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), dist: Math.hypot(dx, dy, dz) };
  };
  const inReach = (i: number) => {
    const t = sim.targets[firstDrone + i];
    if (t.down > 0) return false;
    const w = toward(i);
    return w.dist < Math.min(W.range * HANDS.reach, HANDS.far) && w.pitch > -0.2 && w.pitch < 1.25;
  };
  // He starts facing the nearest drone, a little off it (so he swings onto it)
  let near = -1;
  for (let i = 0; i < D; i++) if (near < 0 || toward(i).dist < toward(near).dist) near = i;
  let yaw = toward(near).yaw - 0.35;
  let pitch = 0.1;
  let target = -1;
  let watch = 0;
  let pulled = false;
  const keep = (tick: number) => {
    const p = sim.players.get(ME)!;
    degen.push({ yaw, pitch, ads: p.ads, reload: p.reload > 0 && p.reloadTotal > 0 ? 1 - p.reload / p.reloadTotal : 0, target });
    for (let i = 0; i < D; i++) {
      const t = sim.targets[firstDrone + i];
      drones.set([t.x, t.y, t.z, t.heading, t.down > 0 ? 1 : 0], (tick * D + i) * DRONE_STRIDE);
    }
  };
  keep(0);
  for (let tick = 1; tick <= n; tick++) {
    // Who he's after: the one he's on while it's up and in reach, else (once he's watched the last fall) the nearest
    // in reach, one he'd turn far for counting as further
    if (target >= 0 && !inReach(target)) target = -1;
    if (target < 0 && watch <= 0) {
      let best = Infinity;
      for (let i = 0; i < D; i++) {
        if (!inReach(i)) continue;
        const w = toward(i);
        // (the nearest, though one he'd have to turn far for counts as further off)
        const off = w.dist + (Math.abs(wrap(w.yaw - yaw)) + Math.abs(w.pitch - pitch)) * HANDS.swing;
        if (off < best) {
          best = off;
          target = i;
        }
      }
    }
    watch = Math.max(0, watch - TICK);
    let fire = false;
    if (target >= 0) {
      const w = toward(target);
      const ey = wrap(w.yaw - yaw);
      const ep = w.pitch - pitch;
      const most = HANDS.turn * TICK;
      yaw = wrap(yaw + THREE.MathUtils.clamp(ey * HANDS.close, -most, most));
      pitch += THREE.MathUtils.clamp(ep * HANDS.close, -most, most);
      const on = Math.abs(wrap(w.yaw - yaw)) < HANDS.on && Math.abs(w.pitch - pitch) < HANDS.on;
      const p = sim.players.get(ME)!;
      // (a gun that fires once a pull is let go between shots)
      fire = on && p.ads > 0.7 && (W.auto !== false || !pulled);
    }
    pulled = fire;
    dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    sim.setInput(ME, { fire, aim: target >= 0 || watch > 0, assist: false, origin, dir });
    sim.advance(TICK);
    for (const e of sim.drain()) {
      if (e.type === 'shot') shots.push({ tick, from: [e.from.x, e.from.y, e.from.z], to: [e.to.x, e.to.y, e.to.z], drone: e.target === null || e.target < firstDrone ? -1 : e.target - firstDrone });
      else if (e.type === 'hit' && e.target >= firstDrone) hits.push({ tick, drone: e.target - firstDrone, at: [e.at.x, e.at.y, e.at.z] });
      else if (e.type === 'takedown' && e.target >= firstDrone) {
        const t = sim.targets[e.target];
        downs.push({ tick, drone: e.target - firstDrone, at: [t.x, t.y, t.z], heading: t.heading });
        if (target === e.target - firstDrone) target = -1;
        watch = HANDS.watch;
      }
    }
    keep(tick);
  }
  const zones: Zone[] = downs.map((d) => ({ at: d.tick * TICK, ...SLOW_DOWN }));
  const run: RangeRun = { ticks: n + 1, ground, degen, drones, shots, hits, downs, zones, table: slowTable(zones, n * TICK) };
  runs.set(key, run);
  if (runs.size > 6) runs.delete(runs.keys().next().value!);
  return run;
}

/** The scene's own seconds for `b` of the film's unslowed seconds since it began, and back */
export const rangeSeconds = (g: FilmRange, b: number) => (b <= 0 || g.slow === false ? b : simSeconds(rangeRun(g).table, b));
export const rangeFilmSeconds = (g: FilmRange, s: number) => (s <= 0 || g.slow === false ? s : unslowed(rangeRun(g).table, s));

/** Degen between ticks (`u` ticks in) */
export function degenAt(run: RangeRun, u: number): RangeSnap {
  const n = run.degen.length - 1;
  if (u <= 0) return run.degen[0];
  if (u >= n) return run.degen[n];
  const i = Math.floor(u);
  const k = u - i;
  const a = run.degen[i];
  const b = run.degen[i + 1];
  return { yaw: a.yaw + wrap(b.yaw - a.yaw) * k, pitch: a.pitch + (b.pitch - a.pitch) * k, ads: a.ads + (b.ads - a.ads) * k, reload: b.reload >= a.reload ? a.reload + (b.reload - a.reload) * k : a.reload, target: a.target };
}

/** A drone between ticks: where, which way, and down or up; a drone down falls from where it went down, spinning,
 * till it hits the ground (`crash`: seconds since, -1 not yet) */
export function droneAt(run: RangeRun, i: number, u: number): { x: number; y: number; z: number; heading: number; up: boolean; falling: boolean; tilt: number; crash: number } {
  const n = run.ticks - 1;
  const uu = Math.max(0, Math.min(n, u));
  const t0 = Math.floor(uu);
  const t1 = Math.min(n, t0 + 1);
  const k = uu - t0;
  const o0 = (t0 * D + i) * DRONE_STRIDE;
  const o1 = (t1 * D + i) * DRONE_STRIDE;
  const d = run.drones;
  const up = d[o0 + 4] === 0;
  if (up) {
    const same = d[o1 + 4] === 0;
    const lerp = (j: number) => (same ? d[o0 + j] + (d[o1 + j] - d[o0 + j]) * k : d[o0 + j]);
    return { x: lerp(0), y: lerp(1), z: lerp(2), heading: d[o0 + 3] + (same ? wrap(d[o1 + 3] - d[o0 + 3]) * k : 0), up: true, falling: false, tilt: 0, crash: -1 };
  }
  // (down: the last takedown of it before now)
  let down: RangeDown | null = null;
  for (const dn of run.downs) if (dn.drone === i && dn.tick <= uu + 1e-9) down = dn;
  if (!down) return { x: d[o0], y: d[o0 + 1], z: d[o0 + 2], heading: d[o0 + 3], up: false, falling: false, tilt: 0, crash: 1e9 };
  const s = (uu - down.tick) * TICK;
  const drop = (FALL.g / 2) * s * s;
  const fallFor = Math.sqrt((2 * Math.max(0, down.at[1] - run.ground - 0.1)) / FALL.g);
  const falling = s < fallFor;
  return {
    x: down.at[0],
    y: falling ? down.at[1] - drop : run.ground + 0.1,
    z: down.at[2],
    heading: down.heading + FALL.spin * Math.min(s, fallFor),
    up: false,
    falling,
    tilt: Math.sin(s * 9) * 0.4,
    crash: falling ? -1 : s - fallFor,
  };
}

/** How long the muzzle flash, a tracer, a hit's sparks, a shell and a drone's burst last (sim seconds), the shell's
 * throw (m/s: to his right, up, ahead) */
export const RANGE_FX = { flash: 0.05, tracer: 0.06, spark: 0.14, shell: 0.7, throw: [1.0, 1.2, -0.25] as V3, boom: 0.9 };
/** The shots fired in the last `life` sim seconds to `s`, each with how long since */
export function recentShots(run: RangeRun, s: number, life: number): { shot: RangeShot; age: number }[] {
  const out: { shot: RangeShot; age: number }[] = [];
  for (const shot of run.shots) {
    const age = s - shot.tick * TICK;
    if (age < 0) break;
    if (age < life) out.push({ shot, age });
  }
  return out;
}
/** The gun's kick: each shot's shove back, dying away (0 to about 1) */
export function recoilAt(run: RangeRun, s: number): number {
  let r = 0;
  for (const { age } of recentShots(run, s, 0.3)) r += Math.exp(-age * 18);
  return Math.min(1.2, r);
}
/** The hits' sparks showing at `s`: where, how far through (0-1) */
export function hitSparks(run: RangeRun, s: number, g?: Pick<FilmRange, 'fx'>): { at: V3; age: number }[] {
  if (g?.fx === false) return [];
  const out: { at: V3; age: number }[] = [];
  for (const h of run.hits) {
    const age = (s - h.tick * TICK) / RANGE_FX.spark;
    if (age >= 0 && age < 1) out.push({ at: h.at, age });
  }
  return out;
}

/* ---------- Where they are, for the cameras ---------- */

/** Who a range camera's on: Degen, the drone he's after (or the last), or the point between them */
export type RangeWho = 'degen' | 'drone' | 'both';
export const RANGE_WHO: readonly RangeWho[] = ['degen', 'drone', 'both'];

/** The drone a camera on 'drone' watches `u` ticks in: the one he's after, else the last he was after, else the nearest */
export function watchedDrone(run: RangeRun, u: number): number {
  const n = Math.min(run.degen.length - 1, Math.max(0, Math.floor(u)));
  for (let i = n; i >= 0; i--) if (run.degen[i].target >= 0) return run.degen[i].target;
  for (let i = n; i < run.degen.length; i++) if (run.degen[i].target >= 0) return run.degen[i].target;
  return 0;
}

/**
 * Where Degen, the drone he's watching, or the point between them is `s` sim seconds in, as a followed thing's pose
 * (film.ts `SubjectPose`: three's heading, facing +x at 0): Degen faces where he aims; the drone and the point between
 * face from the drone to him and from him to it. Degen's facing smoothed over `CAM_SMOOTH`, so his aim's twitches
 * don't shake a camera on him.
 */
export function rangePose(run: RangeRun, g: Pick<FilmRange, 'x' | 'z'>, who: RangeWho, s: number) {
  const u = s / TICK;
  let c = 0;
  let sn = 0;
  for (let k = -6; k <= 6; k++) {
    const a = degenAt(run, u + (k * 0.3) / 6 / TICK).yaw;
    c += Math.sin(a);
    sn += Math.cos(a);
  }
  // (figure convention forward (sin, cos) to three's heading: forward (cos h, -sin h))
  const heading = (fx: number, fz: number) => Math.atan2(-fz, fx);
  const me = { x: g.x, y: run.ground, z: g.z, yaw: heading(c, sn) };
  if (who === 'degen') return me;
  const d = droneAt(run, watchedDrone(run, u), u);
  if (who === 'drone') return { x: d.x, y: d.y, z: d.z, yaw: heading(g.x - d.x, g.z - d.z) };
  return { x: (g.x + d.x) / 2, y: (run.ground + d.y) / 2, z: (g.z + d.z) / 2, yaw: heading(d.x - g.x, d.z - g.z) };
}

export interface RangeFraming {
  who: RangeWho;
  how: 'ride' | 'aim';
  pos: V3;
  target: V3;
  to?: { pos: V3; target: V3 };
}
/** The range's cameras, in the followed one's frame ([ahead, up, to its right]), at Degen's size (figure.ts: about
 * 0.86 tall, his eye `EYE` up); the drones fly at about 5.8 */
export const RANGE_FRAMES: readonly [string, RangeFraming][] = [
  ['Shoulder', { who: 'degen', how: 'ride', pos: [-0.78, 0.9, 0.3], target: [5, 1.45, -0.05] }],
  ['Low front', { who: 'degen', how: 'ride', pos: [1.25, 0.22, -0.45], target: [0, 0.72, 0] }],
  ['Side', { who: 'degen', how: 'ride', pos: [0.3, 0.62, 1.7], target: [0.35, 0.62, 0] }],
  ['Low back', { who: 'degen', how: 'ride', pos: [-1.5, 0.3, -0.6], target: [5, 2.6, 0.4] }],
  ['Drone', { who: 'drone', how: 'ride', pos: [-1.3, 0.55, 0.75], target: [4, -1.4, 0] }],
  ['Under', { who: 'drone', how: 'ride', pos: [2.8, -3.6, 2.1], target: [0, 0, 0] }],
  ['Wide', { who: 'degen', how: 'ride', pos: [-3.5, 1.8, 1.8], target: [6, 1.6, -0.6] }],
];
/** The least a range camera rides over the ground (metres) */
export const RANGE_OVER = 0.15;
export const rangeFraming = (name: string) => (RANGE_FRAMES.find(([n]) => n === name) ?? RANGE_FRAMES[0])[1];

/** Where the co-stars stand (Phase 4f): behind his mark as he starts, one either side, and what they watch (down his
 * first line of fire); combat-sim's heading, its forward (sin, cos) */
export const RANGE_CREW = { back: 1.5, side: 0.8, ahead: 4 };
export function rangeCrew(run: RangeRun, g: Pick<FilmRange, 'x' | 'z'>): { spots: { x: number; z: number }[]; look: { x: number; z: number } } {
  const yaw = run.degen[0].yaw;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const C = RANGE_CREW;
  const at = (side: number) => ({ x: g.x - fx * C.back + fz * side, z: g.z - fz * C.back - fx * side });
  return { spots: [at(-C.side), at(C.side)], look: { x: g.x + fx * C.ahead, z: g.z + fz * C.ahead } };
}
/** When they cheer (sim seconds): each drone down */
export const rangeCheers = (run: RangeRun) => run.downs.map((d) => ({ s: d.tick * TICK, act: 'cheer' as const }));

/** What happens, for the editor: each takedown */
export function rangeMoments(run: RangeRun): { at: number; what: string }[] {
  const out = [{ at: 0, what: 'On his mark' }];
  run.downs.forEach((d, i) => out.push({ at: d.tick * TICK, what: `Drone down${run.downs.length > 1 ? ` (${i + 1})` : ''}` }));
  return out;
}

/** A mark a range scene can start at: by the Emporium's block, the drones round it */
export const RANGE_MARK = { x: 13.5, z: 13.5 };

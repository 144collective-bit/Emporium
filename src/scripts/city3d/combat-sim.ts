/*
 * Target practice rules, kept apart from anything on screen so the same code
 * can run on a game server when multiplayer arrives.
 *
 * - No DOM, no scene, no Math.random: only three.js maths, a seeded random
 *   generator and the world's ray test passed in. Same inputs, same results.
 * - Runs on a fixed 60 Hz tick. Each player sends inputs (trigger, aim, where
 *   the camera looks); the sim fires, resolves hits and keeps ammo, health,
 *   score and streaks.
 * - Everything that happens comes out as events (shots, hits, takedowns,
 *   reloads, respawns) for the view to draw and play, or for a server to send.
 * - Guns fire full auto, one shot a pull, or a burst a pull (the Tri-Tap: three
 *   rounds at its rate, then a short pause before the next pull can fire).
 * - Each player's guns can carry the Armoury's mods (catalog.ts): `setMods()`
 *   stores them and every rule reads the modded gun through `weaponOf()`. The
 *   server never sets any, so there everything runs on the stock numbers.
 * - Targets are the dummies and the drones only (the owner's call: nothing in
 *   the city attacks you; the rival crew that patrolled the south bank was
 *   retired). Fighting is the Fight Club's (fight-sim.ts).
 * - Fists on the street (docs/inventory-plan.md Phase 2): `melee()` lands a
 *   punch or a kick of the fight's moves (fight-moves.ts) on the first dummy
 *   or drone in front of a player, inside the move's reach and arc and at its
 *   height; its hits and takedowns are marked `melee` (the counters keep the
 *   ones by hand apart).
 * - Other players (online only, docs/multiplayer-plan.md "PvP"): the sim only
 *   asks who a shot meets (`SimOptions.foe`) and says so (`wound`); their
 *   health and deaths are pvp-sim.ts's.
 * - How each gun feels is gunfeel.ts's (docs/weapons-plan.md Phase 1): the
 *   sight comes up over the gun's `ADS` time (`ads`, the cone easing from the
 *   hip's to the aim's), moving and jumping open the cone (`moveSpread()`,
 *   from the speed and the air the input says), each shot's place in its
 *   string goes out with it (`n`, for the view's recoil pattern), and the
 *   shotgun loads a shell at a time (`SHELLS`), a pull with a shell in
 *   stopping the reload and firing after the pump.
 */
import * as THREE from 'three';
import { CORE_ROADS, NS_ROADS } from './layout';
import { applyGunMods, type GunMods } from './catalog';
import { MOVES, strikeHeight, type MoveId } from './fight-moves';
import { SIZE_K } from './figure';
import type { BodyHit, V, Zone } from './pvp-sim';
import { ADS, SHELLS, STRING_GAP, moveSpread, shellsTime } from './gunfeel';

import { DUMMIES, WEAPONS, type Weapon, type WeaponId } from './weapons';

// (the guns and the dummies are weapons.ts's, which the boot reads without the rules here: re-exported for the rest)
export { DUMMIES, WEAPONS, WEAPON_IDS, weaponUnlocked, type Weapon, type WeaponId } from './weapons';

export const TICK = 1 / 60;

/** Seconds after a swap before the new gun can fire (it's being drawn) */
export const SWAP_TIME = 0.35;
/** Seconds after a burst's last round before the next pull can fire */
export const BURST_PAUSE = 0.28;
/** Phones: snap to a target this close to the crosshair (radians), within this range */
const ASSIST = { cone: 0.12, range: 38 };

export const POINTS = { hit: 10, dummy: 100, drone: 150 };
/** Seconds to chain another takedown into a streak */
export const STREAK_WINDOW = 6;

const DUMMY = { hp: 100, down: 4, lo: new THREE.Vector3(-0.31, 0.34, -0.06), hi: new THREE.Vector3(0.31, 1.27, 0.06), aimY: 0.8 };

/**
 * Patrol loops (x0, z0, x1, z1, height) and the drones flying them: round the Emporium's block over the core streets
 * (over the complex's galleries across them, docs/emporium-plan.md Phase 3: their roof is the podiums', 4.9), and
 * round the ring avenues
 */
export const DRONE_LOOPS: [number, number, number, number, number][] = [
  [CORE_ROADS[0], CORE_ROADS[0], CORE_ROADS[1], CORE_ROADS[1], 5.8],
  [NS_ROADS[0].c, NS_ROADS[0].c, NS_ROADS[3].c, NS_ROADS[3].c, 5.6],
];
export const DRONES: { loop: number; phase: number }[] = [
  { loop: 0, phase: 0 },
  { loop: 0, phase: 22 },
  { loop: 1, phase: 0 },
  { loop: 1, phase: 66 },
];
/** Drones stay down longer: the view shows them falling first */
const DRONE = { hp: 75, down: 7.5, radius: 0.42, speed: 1.8 };
/**
 * Fists on the street (`melee()`): a strike's height is the fight's (fight-moves.ts `strikeHeight()`, for a
 * figure at everyone's size) times `scale` (the walker's against it); the fist's own size added to every reach (`body`, in
 * proportion with his size as the reaches are: figure.ts);
 * a target this close is hit whatever the angle; the height may miss a board by this much
 */
export const MELEE = { scale: 1, body: 0.12 * SIZE_K, close: 0.5 * SIZE_K, slack: 0.15 };

/** Where a drone is at `time` (pure, so every client agrees) */
export function dronePose(i: number, time: number, out: { x: number; y: number; z: number; heading: number }) {
  const spec = DRONES[i];
  const [x0, z0, x1, z1, h] = DRONE_LOOPS[spec.loop];
  const w = x1 - x0;
  const d = z1 - z0;
  const per = 2 * (w + d);
  let u = (((time * DRONE.speed + spec.phase) % per) + per) % per;
  if (u < w) Object.assign(out, { x: x0 + u, z: z0, heading: Math.PI / 2 });
  else if ((u -= w) < d) Object.assign(out, { x: x1, z: z0 + u, heading: 0 });
  else if ((u -= d) < w) Object.assign(out, { x: x1 - u, z: z1, heading: -Math.PI / 2 });
  else Object.assign(out, { x: x0, z: z1 - (u - w), heading: Math.PI });
  out.y = h + Math.sin(time * 1.3 + spec.phase) * 0.25;
  return out;
}

export type TargetKind = 'dummy' | 'drone';
export interface SimTarget {
  id: number;
  kind: TargetKind;
  hp: number;
  max: number;
  /** Seconds until it's back (0 while up) */
  down: number;
  x: number;
  y: number;
  z: number;
  heading: number;
}

export interface SimInput {
  fire: boolean;
  aim: boolean;
  /** Touch screens get a little aim assist */
  assist: boolean;
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  /** The drone clock the shooter saw (their screen lags the server a little); drones are hit-tested there */
  view?: number;
  /** How fast they're moving (tiles a second) and whether they're in the air: both open the cone (gunfeel.ts) */
  move?: number;
  air?: boolean;
}

export interface SimPlayer {
  id: string;
  weapon: WeaponId;
  geared: boolean;
  armed: boolean;
  /** Somewhere guns stay away (the homes' office, a home): nothing's drawn till he's out of it */
  stowed?: boolean;
  mag: number;
  reserve: number;
  /** Ammo left in the other guns carried (swapped out); a gun not in here is full */
  stash: Partial<Record<WeaponId, [mag: number, reserve: number]>>;
  cooldown: number;
  /** Seconds of reload left (0 when not reloading), and how long the whole reload takes */
  reload: number;
  reloadTotal: number;
  /** A shell-at-a-time reload (gunfeel.ts SHELLS): the shells it's loading, and how many are in so far (0, 0 otherwise) */
  shells: number;
  loaded: number;
  /** A pull that stopped a shell reload: it fires once the pump's done */
  pending: boolean;
  /** 0 at the hip, 1 down the sight (eased over the gun's ADS time) */
  ads: number;
  /** Shots in the string under way (the next shot's place in it), and when the last was fired */
  string: number;
  lastShot: number;
  spread: number;
  score: number;
  streak: number;
  streakT: number;
  /** The trigger was down last tick (semi-auto guns fire once per pull) */
  held: boolean;
  /** Rounds still to fire in the burst under way (0 between bursts) */
  burst: number;
  /** The Armoury's mods on each of this player's guns (none set: the stock gun) */
  mods: Partial<Record<WeaponId, GunMods>>;
  /** The weapon slots (docs/inventory-plan.md): the guns they carry, the only ones a swap goes to (null: any, an old client) */
  kit: WeaponId[] | null;
  input: SimInput;
}

export type SimEvent =
  /** One per pellet; `pellet` 0 is the one that makes the noise; `n` the shot's place in its string (gunfeel.ts recoilAt()) */
  | { type: 'shot'; player: string; weapon: WeaponId; pellet: number; from: THREE.Vector3; to: THREE.Vector3; target: number | null; foe?: string; dist: number; n: number }
  /** A shot (every pellet of it that landed) on another player: `zone` where most of it went (pvp-sim.ts `ZONE`) */
  | { type: 'wound'; player: string; foe: string; weapon: WeaponId; damage: number; zone: Zone; at: THREE.Vector3; dir: THREE.Vector3 }
  | { type: 'hit'; player: string; target: number; damage: number; at: THREE.Vector3; hp: number; melee?: boolean }
  | { type: 'takedown'; player: string; target: number; at: THREE.Vector3; points: number; streak: number; melee?: boolean }
  | { type: 'empty'; player: string }
  /** `shell`: a shell in (a shell-at-a-time reload); `stop`: one stopped by a pull of the trigger */
  | { type: 'reload'; player: string; phase: 'start' | 'shell' | 'stop' | 'done' }
  | { type: 'armed'; player: string; on: boolean }
  | { type: 'gear'; player: string; weapon: WeaponId }
  /** Swapped to another gun in the field (no refill) */
  | { type: 'swap'; player: string; weapon: WeaponId }
  | { type: 'respawn'; target: number }
  | { type: 'streak-end'; player: string }


export interface SimOptions {
  /** Height of the ground the dummies stand on */
  ground: number;
  /** Distance along a ray to the first building or the ground */
  rayWorld(from: THREE.Vector3, dir: THREE.Vector3, max: number): number;
  seed?: number;
  /** Online: how far a shot of theirs gets before a parked car stops it, at most `max` (cover.ts) */
  cover?(shooter: string, from: THREE.Vector3, dir: THREE.Vector3, max: number): number;
  /** Online: the first other player a ray meets within `max` */
  foe?(shooter: string, from: THREE.Vector3, dir: THREE.Vector3, max: number): (BodyHit & { id: string }) | null;
  /** Online: where aim assist may pull a touch screen's shot (the other players' chests) */
  foeAims?(shooter: string): Iterable<V>;
  /**
   * False in a multiplayer browser: shots are only predicted (for the tracer and
   * ammo) and the server's events decide hits, health and score.
   */
  authority?: boolean;
}

/** Small seeded random generator (mulberry32) */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How far back a shooter's view of the drones is trusted (seconds) */
const MAX_REWIND = 0.35;

export function createSim(o: SimOptions) {
  const authority = o.authority ?? true;
  const random = rng(o.seed ?? 1444);
  const events: SimEvent[] = [];
  const players = new Map<string, SimPlayer>();
  let time = 0;
  /** Drone clock: stands still when motion is off */
  let poseTime = 0;
  let acc = 0;
  let moving = true;

  const targets: SimTarget[] = [];
  const dummyInv: THREE.Matrix4[] = [];
  for (const [x, z, ry] of DUMMIES) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, o.ground, z);
    dummyInv.push(m.clone().invert());
    targets.push({ id: targets.length, kind: 'dummy', hp: DUMMY.hp, max: DUMMY.hp, down: 0, x, y: o.ground, z, heading: ry });
  }
  const firstDrone = targets.length;
  const pose = { x: 0, y: 0, z: 0, heading: 0 };
  DRONES.forEach((_, i) => {
    dronePose(i, 0, pose);
    targets.push({ id: targets.length, kind: 'drone', hp: DRONE.hp, max: DRONE.hp, down: 0, ...pose });
  });

  const box = new THREE.Box3(DUMMY.lo, DUMMY.hi);
  const sphere = new THREE.Sphere(new THREE.Vector3(), DRONE.radius);
  const localRay = new THREE.Ray();
  const hitP = new THREE.Vector3();
  const ray = new THREE.Ray();
  const dir = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  /** Distance along the ray to a target, or null. Drones are placed where the shooter saw them. */
  function hitTarget(t: SimTarget, r: THREE.Ray, view?: number) {
    if (t.down > 0) return null;
    if (t.kind === 'dummy') {
      localRay.copy(r).applyMatrix4(dummyInv[t.id]);
      return localRay.intersectBox(box, hitP) ? hitP.distanceTo(localRay.origin) : null;
    }
    if (view !== undefined && view < poseTime) {
      dronePose(t.id - firstDrone, Math.max(view, poseTime - MAX_REWIND), pose);
      sphere.center.set(pose.x, pose.y, pose.z);
    } else sphere.center.set(t.x, t.y, t.z);
    return r.intersectSphere(sphere, hitP) ? hitP.distanceTo(r.origin) : null;
  }

  /** Modded guns, worked out once per player and gun and kept until the mods change */
  const modded = new Map<string, Partial<Record<WeaponId, Weapon>>>();
  /** The rules of the gun a player carries, with their mods on */
  function weaponOf(p: SimPlayer): Weapon {
    const m = p.mods[p.weapon];
    if (!m || (!m.barrel && !m.mag && !m.grip)) return WEAPONS[p.weapon];
    let c = modded.get(p.id);
    if (!c) modded.set(p.id, (c = {}));
    return c[p.weapon] ?? (c[p.weapon] = applyGunMods(WEAPONS[p.weapon], m));
  }
  /** The modded rules of any gun a player owns (equipping and swapping fill its magazine) */
  function weaponFor(p: SimPlayer, weapon: WeaponId): Weapon {
    const m = p.mods[weapon];
    return m ? applyGunMods(WEAPONS[weapon], m) : WEAPONS[weapon];
  }

  /** The grip mod's quicker reload, as a share of the stock gun's time (for the shell-at-a-time timings) */
  const reloadPace = (W: Weapon) => W.reload / WEAPONS[W.id].reload;
  function startReload(p: SimPlayer) {
    const W = weaponOf(p);
    if (!p.armed || p.reload > 0 || p.mag === W.mag || p.reserve === 0) return;
    if (SHELLS[W.id]) {
      p.shells = Math.min(W.mag - p.mag, p.reserve);
      p.loaded = 0;
      p.reload = shellsTime(W.id, p.shells) * reloadPace(W);
    } else {
      p.shells = 0;
      p.reload = W.reload;
    }
    p.reloadTotal = p.reload;
    p.burst = 0;
    p.pending = false;
    events.push({ type: 'reload', player: p.id, phase: 'start' });
  }
  /** Drop whatever reload is under way (a swap, putting the gun away) */
  function dropReload(p: SimPlayer) {
    p.reload = 0;
    p.shells = 0;
    p.loaded = 0;
    p.pending = false;
  }
  /** The cone a player's next shot flies in: the bloom, the hip's or the aim's (by how far down the sight), and moving */
  function coneOf(p: SimPlayer, W = weaponOf(p)) {
    return p.spread + W.spreadHip + (W.spreadAim - W.spreadHip) * p.ads + moveSpread(W.id, p.input.move ?? 0, !!p.input.air, p.ads);
  }

  const hitsOn = new Map<SimTarget, { damage: number; at: THREE.Vector3 }>();
  const foesHit = new Map<string, { damage: number; by: number[]; at: THREE.Vector3; dir: THREE.Vector3 }>();
  /** One shot (every pellet of it); false when the magazine was empty */
  function fire(p: SimPlayer) {
    const inp = p.input;
    const W = weaponOf(p);
    if (p.mag === 0) {
      events.push({ type: 'empty', player: p.id });
      p.cooldown = 0.25;
      p.burst = 0;
      if (p.reserve > 0) startReload(p);
      return false;
    }
    p.mag--;
    p.cooldown += 1 / W.rate;
    p.pending = false;
    // A new string after a pause longer than the gun's own time between shots
    if (time - p.lastShot > 1 / W.rate + STRING_GAP) p.string = 0;
    const n = p.string++;
    p.lastShot = time;
    aim.copy(inp.dir).normalize();
    if (inp.assist) {
      let best = ASSIST.cone;
      const pull = (x: number, y: number, z: number) => {
        tmp.set(x, y, z).sub(inp.origin);
        if (tmp.length() > Math.min(ASSIST.range, W.range)) return;
        const ang = tmp.normalize().angleTo(inp.dir);
        if (ang < best) {
          best = ang;
          aim.copy(tmp);
        }
      };
      for (const t of targets) if (t.down <= 0) pull(t.x, t.y + (t.kind === 'dummy' ? DUMMY.aimY : 0), t.z);
      for (const f of o.foeAims?.(p.id) ?? []) pull(f.x, f.y, f.z);
    }
    const s = coneOf(p, W);
    hitsOn.clear();
    foesHit.clear();
    // Each pellet flies on its own; damage on a target adds up into one hit
    for (let k = 0; k < W.pellets; k++) {
      dir.copy(aim);
      dir.x += (random() - 0.5) * s * 2;
      dir.y += (random() - 0.5) * s * 2;
      dir.z += (random() - 0.5) * s * 2;
      dir.normalize();
      ray.set(inp.origin, dir);
      let dist = o.rayWorld(inp.origin, dir, W.range);
      if (o.cover) dist = o.cover(p.id, inp.origin, dir, dist);
      let hit: SimTarget | null = null;
      for (const t of targets) {
        const d = hitTarget(t, ray, inp.view);
        if (d !== null && d < dist && d > 0.5) {
          dist = d;
          hit = t;
        }
      }
      const foe = o.foe?.(p.id, inp.origin, dir, dist) ?? null;
      if (foe) {
        dist = foe.dist;
        hit = null;
      }
      const at = ray.at(dist, new THREE.Vector3());
      events.push({ type: 'shot', player: p.id, weapon: W.id, pellet: k, from: inp.origin.clone(), to: at, target: hit ? hit.id : null, ...(foe ? { foe: foe.id } : {}), dist, n });
      if (foe) {
        const dmg = W.damage * foe.mult;
        let h = foesHit.get(foe.id);
        if (!h) foesHit.set(foe.id, (h = { damage: 0, by: [0, 0, 0, 0, 0, 0], at, dir: dir.clone() }));
        h.damage += dmg;
        h.by[foe.zone] += dmg;
      } else if (hit) {
        const h = hitsOn.get(hit);
        if (h) h.damage += W.damage;
        else hitsOn.set(hit, { damage: W.damage, at });
      }
    }
    p.spread = Math.min(W.bloomMax, p.spread + W.bloom);
    if (authority) {
      for (const [t, h] of hitsOn) damage(p, t, h.damage, h.at);
      for (const [id, h] of foesHit) events.push({ type: 'wound', player: p.id, foe: id, weapon: W.id, damage: h.damage, zone: h.by.indexOf(Math.max(...h.by)) as Zone, at: h.at, dir: h.dir });
    }
    return true;
  }

  function damage(p: SimPlayer, t: SimTarget, amount: number, at: THREE.Vector3, melee = false) {
    if (t.down > 0) return;
    t.hp = Math.max(0, t.hp - amount);
    p.score += POINTS.hit;
    events.push({ type: 'hit', player: p.id, target: t.id, damage: amount, at: at.clone(), hp: t.hp, ...(melee ? { melee } : {}) });
    if (t.hp > 0) return;
    const points = t.kind === 'drone' ? POINTS.drone : POINTS.dummy;
    p.score += points;
    p.streak = p.streakT > 0 ? p.streak + 1 : 1;
    p.streakT = STREAK_WINDOW;
    t.down = t.kind === 'drone' ? DRONE.down : DUMMY.down;
    events.push({ type: 'takedown', player: p.id, target: t.id, at: at.clone(), points, streak: p.streak, ...(melee ? { melee } : {}) });
  }

  /**
   * A punch or a kick (a move of fight-moves.ts) by a player standing at (x, y, z) facing `yaw`: the nearest
   * dummy or drone it lands on, or null. A dummy is in reach when its middle is within the move's reach (and
   * its own half-width) inside the move's arc, and the strike's height is on its board; a drone when it's
   * that close to the strike point. Only the authority damages (a multiplayer browser asks the server).
   */
  function melee(p: SimPlayer, x: number, y: number, z: number, yaw: number, move: MoveId): SimTarget | null {
    const m = MOVES[move];
    if (!m || m.kind === 'dodge') return null;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const hy = y + strikeHeight(m) * MELEE.scale;
    const sx = x + fx * m.reach * 0.85;
    const sz = z + fz * m.reach * 0.85;
    let best: SimTarget | null = null;
    let bd = Infinity;
    for (const t of targets) {
      if (t.down > 0) continue;
      let d: number;
      if (t.kind === 'dummy') {
        const dx = t.x - x;
        const dz = t.z - z;
        d = Math.hypot(dx, dz);
        if (d > m.reach + DUMMY.hi.x + MELEE.body) continue;
        if (d > MELEE.close && Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - yaw), Math.cos(Math.atan2(dx, dz) - yaw))) > m.arc) continue;
        if (hy < t.y + DUMMY.lo.y - MELEE.slack || hy > t.y + DUMMY.hi.y + MELEE.slack) continue;
      } else {
        d = Math.hypot(t.x - sx, t.y - hy, t.z - sz);
        if (d > DRONE.radius + MELEE.body) continue;
      }
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    if (best && authority) damage(p, best, m.damage, tmp.set(best.kind === 'dummy' ? best.x : sx, best.kind === 'dummy' ? hy : best.y, best.kind === 'dummy' ? best.z : sz), true);
    return best;
  }

  /** A blast (grenade.ts): `hurts` says what each dummy and drone still up takes of it */
  function blast(p: SimPlayer, hurts: (t: SimTarget) => number) {
    for (const t of targets) {
      const n = t.down > 0 ? 0 : hurts(t);
      if (n >= 1) damage(p, t, n, tmp.set(t.x, t.y + (t.kind === 'dummy' ? DUMMY.aimY : 0), t.z));
    }
  }

  /** A target is back */
  function revive(t: SimTarget) {
    t.down = 0;
    t.hp = t.max;
  }

  function step(motion: boolean) {
    time += TICK;
    if (motion) poseTime += TICK;
    for (const t of targets) {
      // A browser in multiplayer waits for the server to bring targets back
      if (t.down > 0 && authority) {
        t.down -= TICK;
        if (t.down <= 0) {
          revive(t);
          events.push({ type: 'respawn', target: t.id });
        }
      }
      if (t.kind === 'drone' && t.down === 0) dronePose(t.id - firstDrone, poseTime, t);
    }
    for (const p of players.values()) {
      const W = weaponOf(p);
      p.cooldown = Math.max(p.cooldown - TICK, -1 / W.rate);
      p.spread = Math.max(0, p.spread - W.bloomDecay * TICK);
      // The sight comes up over the gun's ADS time (not while reloading), and goes down a touch quicker
      const sight = p.armed && p.input.aim && p.reload <= 0 ? 1 : 0;
      const adsStep = TICK / ADS[W.id];
      p.ads = sight ? Math.min(1, p.ads + adsStep) : Math.max(0, p.ads - adsStep * 1.5);
      const S = p.shells ? SHELLS[W.id] : undefined;
      // A pull with a shell in stops a shell-at-a-time reload: the pump, then the shot
      if (S && p.reload > 0 && p.input.fire && !p.held && p.mag > 0) {
        dropReload(p);
        p.cooldown = Math.max(p.cooldown, S.stop * reloadPace(W));
        p.pending = true;
        events.push({ type: 'reload', player: p.id, phase: 'stop' });
      }
      if (p.reload > 0) {
        p.reload -= TICK;
        if (S) {
          // A shell in every `shell` seconds after opening up
          const k = reloadPace(W);
          const due = Math.min(p.shells, Math.floor((p.reloadTotal - p.reload - S.open * k) / (S.shell * k) + 1e-9));
          while (p.loaded < due && p.mag < W.mag && p.reserve > 0) {
            p.mag++;
            p.reserve--;
            p.loaded++;
            events.push({ type: 'reload', player: p.id, phase: 'shell' });
          }
        }
        if (p.reload <= 0) {
          if (!S) {
            const take = Math.min(W.mag - p.mag, p.reserve);
            p.mag += take;
            p.reserve -= take;
          }
          dropReload(p);
          events.push({ type: 'reload', player: p.id, phase: 'done' });
        }
      }
      if (p.streakT > 0) {
        p.streakT -= TICK;
        if (p.streakT <= 0) {
          p.streak = 0;
          events.push({ type: 'streak-end', player: p.id });
        }
      }
      // (a burst under way carries on at the gun's rate, trigger or not)
      if (!p.input.fire && p.burst === 0) p.cooldown = Math.max(p.cooldown, 0);
      // Semi-auto guns need the trigger let go between shots (and between bursts)
      const pull = (p.input.fire && (W.auto || !p.held)) || p.pending;
      if (p.armed && p.cooldown <= 0 && p.reload <= 0) {
        if (p.burst > 0) {
          // The rest of the burst; it ends early on an empty magazine, then the pause
          p.burst = fire(p) && p.mag > 0 ? p.burst - 1 : 0;
          if (p.burst === 0) p.cooldown = Math.max(p.cooldown, BURST_PAUSE);
        } else if (pull && fire(p) && (W.burst ?? 1) > 1 && p.mag > 0) p.burst = W.burst! - 1;
      }
      p.held = p.input.fire;
    }
  }

  const player = (id: string) => players.get(id)!;
  function setArmed(id: string, on: boolean) {
    const p = player(id);
    const next = on && p.geared && !p.stowed;
    if (next === p.armed) return;
    p.armed = next;
    if (!next) {
      p.input.fire = false;
      dropReload(p);
      p.burst = 0;
      p.ads = 0;
    }
    events.push({ type: 'armed', player: id, on: next });
  }

  return {
    targets,
    players,
    get time() {
      return time;
    },
    /** The drone clock, including the part-tick since the last step (for smooth drawing) */
    get poseNow() {
      return poseTime + (moving ? acc : 0);
    },
    addPlayer(id: string) {
      const p: SimPlayer = {
        id,
        weapon: 'rifle',
        geared: false,
        armed: false,
        mag: WEAPONS.rifle.mag,
        reserve: WEAPONS.rifle.reserve,
        stash: {},
        cooldown: 0,
        reload: 0,
        reloadTotal: 0,
        shells: 0,
        loaded: 0,
        pending: false,
        ads: 0,
        string: 0,
        lastShot: -1e9,
        spread: 0,
        score: 0,
        streak: 0,
        streakT: 0,
        held: false,
        burst: 0,
        mods: {},
        kit: null,
        input: { fire: false, aim: false, assist: false, origin: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1) },
      };
      players.set(id, p);
      return p;
    },
    removePlayer(id: string) {
      players.delete(id);
      modded.delete(id);
    },
    /**
     * The Armoury's mods on one of a player's guns (catalog.ts). They change the gun's
     * rules from the next tick; a magazine already carried keeps its rounds and fills to
     * the new size on the next reload or at the counter.
     */
    setMods(id: string, weapon: WeaponId, mods: GunMods) {
      const p = player(id);
      if (!(weapon in WEAPONS)) return;
      p.mods[weapon] = { ...mods };
      delete modded.get(id)?.[weapon];
    },
    /** The cone a player's next shot would fly in (radians; the crosshair shows it) */
    spreadOf(id: string) {
      return coneOf(player(id));
    },
    /** The rules of the gun a player carries, with their mods on (what the HUD shows) */
    weaponOf(id: string) {
      return weaponOf(player(id));
    },
    /**
     * Take a gun from the Armoury's store counter, full of ammo; every other gun is
     * refilled too (the same gun again just refills). Whether the player may have it
     * is checked by the caller.
     */
    equip(id: string, weapon: WeaponId) {
      const p = player(id);
      if (!(weapon in WEAPONS)) return;
      const W = weaponFor(p, weapon);
      p.weapon = weapon;
      p.geared = true;
      p.mag = W.mag;
      p.reserve = W.reserve;
      p.stash = {};
      dropReload(p);
      p.cooldown = 0;
      p.spread = 0;
      p.burst = 0;
      events.push({ type: 'gear', player: id, weapon });
      setArmed(id, true);
    },
    /**
     * Swap to another gun anywhere once geared up. Each gun keeps its own ammo (a
     * gun not carried yet comes full), a reload in progress is dropped, and the new
     * gun fires after SWAP_TIME. Whether the player may have it is checked by the caller.
     */
    swap(id: string, weapon: WeaponId) {
      const p = player(id);
      if (!p.geared || !(weapon in WEAPONS) || weapon === p.weapon || (p.kit && !p.kit.includes(weapon))) return false;
      p.stash[p.weapon] = [p.mag, p.reserve];
      const W = weaponFor(p, weapon);
      [p.mag, p.reserve] = p.stash[weapon] ?? [W.mag, W.reserve];
      delete p.stash[weapon];
      p.weapon = weapon;
      dropReload(p);
      p.cooldown = SWAP_TIME;
      p.spread = 0;
      p.burst = 0;
      p.held = p.input.fire;
      events.push({ type: 'swap', player: id, weapon });
      setArmed(id, true);
      return true;
    },
    /**
     * The guns a player carries in their weapon slots: a swap goes only to these. Ammo
     * kept for a gun put back in the bag is dropped (it comes back full), a gun in hand
     * that's no longer carried is swapped for the first one carried, or put away when
     * none is (empty hands).
     */
    setKit(id: string, guns: WeaponId[]) {
      const p = player(id);
      const kit = [...new Set(guns.filter((w) => w in WEAPONS))];
      p.kit = kit;
      for (const w of Object.keys(p.stash) as WeaponId[]) if (!kit.includes(w)) delete p.stash[w];
      if (p.geared && !kit.length) setArmed(id, false);
      else if (p.geared && !kit.includes(p.weapon)) {
        const armed = p.armed;
        // (as a swap, without the gun in hand going into the stash)
        const W = weaponFor(p, kit[0]);
        [p.mag, p.reserve] = p.stash[kit[0]] ?? [W.mag, W.reserve];
        delete p.stash[kit[0]];
        p.weapon = kit[0];
        dropReload(p);
        p.cooldown = SWAP_TIME;
        p.spread = 0;
        p.burst = 0;
        events.push({ type: 'swap', player: id, weapon: kit[0] });
        setArmed(id, armed);
      }
    },
    setArmed,
    /** In somewhere guns stay away, or out of it: the one in hand is put away, and out again it's his to draw */
    stow(id: string, on: boolean) {
      const p = players.get(id);
      if (!p || !!p.stowed === on) return;
      p.stowed = on;
      if (on) setArmed(id, false);
    },
    reload(id: string) {
      startReload(player(id));
    },
    /** A punch or a kick on the street (fists, docs/inventory-plan.md Phase 2): the target it lands on, or null */
    melee(id: string, x: number, y: number, z: number, yaw: number, move: MoveId) {
      const p = players.get(id);
      return p && !p.armed ? melee(p, x, y, z, yaw, move) : null;
    },
    /** A blast among the dummies and drones (grenade.ts), by a player */
    blast,
    /** The latest input from a player; it holds until the next one */
    setInput(id: string, input: Partial<SimInput>) {
      const p = player(id);
      const { origin, dir, ...rest } = input;
      Object.assign(p.input, rest);
      if (origin) p.input.origin.copy(origin);
      if (dir) p.input.dir.copy(dir);
    },
    /** Run as many fixed ticks as `dt` covers (capped, so a stalled tab doesn't spiral) */
    advance(dt: number, motion = true) {
      moving = motion;
      acc += Math.min(dt, 0.25);
      let n = 0;
      while (acc >= TICK && n < 15) {
        step(motion);
        acc -= TICK;
        n++;
      }
      if (n === 15) acc = 0;
      return n;
    },
    /** Multiplayer browsers: follow the server's drone clock */
    setPoseTime(t: number) {
      poseTime = t;
      acc = 0;
    },
    /** Multiplayer browsers: the server's word on each target (health, knocked down or not) */
    applyTargets(rows: [number, number, number][]) {
      for (const [id, hp, down] of rows) {
        const t = targets[id];
        if (!t) continue;
        t.hp = hp;
        if (down && t.down === 0) t.down = 1;
        else if (!down && t.down > 0) {
          revive(t);
          t.hp = hp;
          events.push({ type: 'respawn', target: id });
        }
      }
    },
    /** Multiplayer browsers: the server's word on a player's ammo and score */
    syncPlayer(id: string, s: { mag: number; reserve: number; reloading: boolean; score: number; streak: number; armed: boolean; weapon: WeaponId }) {
      const p = player(id);
      if (s.weapon !== p.weapon && s.weapon in WEAPONS) {
        delete p.stash[s.weapon];
        p.weapon = s.weapon;
        dropReload(p);
        p.burst = 0;
      }
      p.score = s.score;
      p.streak = s.streak;
      p.streakT = s.streak ? STREAK_WINDOW : 0;
      // (just in where guns stay away, the server hasn't heard yet: it stays put away)
      const armed = s.armed && !p.stowed;
      if (p.armed !== armed) {
        p.armed = armed;
        events.push({ type: 'armed', player: id, on: armed });
      }
      // Ammo: trust our own prediction mid-burst or mid-reload, otherwise take the server's count
      if (!p.input.fire && p.reload === 0 && !s.reloading) {
        p.mag = s.mag;
        p.reserve = s.reserve;
      }
      if (s.armed) p.geared = true;
    },
    /** Hand over (and clear) everything that happened since the last call */
    drain() {
      return events.splice(0, events.length);
    },
  };
}

export type Sim = ReturnType<typeof createSim>;

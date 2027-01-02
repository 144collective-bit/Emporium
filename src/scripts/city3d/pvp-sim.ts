/*
 * Player against player, the rules (docs/multiplayer-plan.md "PvP"): online
 * only, everywhere in the city, decided by the game server (server/src/room.ts).
 *
 * - No DOM, no scene, no Math.random: the server bundles it, the browser reads
 *   the same shapes to stop its own tracers on a body (pvp-view.ts).
 * - A body is six boxes in the figure's own space (`hitBody()`): the head, the
 *   trunk and each limb, so a shot knows what it hit; in a vehicle it's the
 *   vehicle's box, which takes part of the damage.
 * - What the shooter saw is what counts: the server keeps each player's last
 *   second of snapshots (`Track`) and reads it at the moment the shooter's
 *   screen was drawing (`at()`), between the same two snapshots by the same
 *   rule remote.ts draws them.
 * - Health, regeneration, deaths, kill streaks, spawn protection and the wait to
 *   respawn are `createPvp()`'s; where to come back, `pickSpawn()`'s.
 * - What comes off a body is decided here too (`gore()`), so every screen
 *   shows the same death. Drawing it is gore.ts's.
 */
import { FIGURE_SCALE } from './figure';
import { WEAPONS, type WeaponId } from './weapons';

export const PVP = {
  hp: 100,
  /** Seconds without a scratch before health comes back, and how much a second */
  regenAfter: 6,
  regen: 14,
  /** Seconds dead */
  respawn: 5,
  /** Seconds nobody can hurt you after coming back (or joining); your first shot ends it */
  safe: 3,
  /** A game or a ride only shelters somebody who hasn't fought for this long */
  shelterAfter: 6,
  /** The homes' office and the homes are safe inside, so nobody runs in out of a fight: their doors are shut to them this long after they last fired or were hurt */
  hideAfter: 10,
  /** Grenades each life (grenade.ts) */
  nades: 2,
  /** Score for a kill (lifetime score, so rank) */
  kill: 200,
  /** The furthest back a shot is taken (seconds): the draw delay, the trip there and back */
  rewind: 0.5,
} as const;

/**
 * The safe seconds on his own screen: what they say now, `told` by the server. Down with it at once (a shot ended them, or a
 * message came late), up only when they've started again: never a moment more than he has, nor back for a blink at the end.
 */
export const safeLeft = (now: number, told: number) => (told < now || told > now + 0.5 ? told : now);

/**
 * The same just after joining, when a slow machine reads the server's first messages seconds late. The room counts the safe
 * seconds from the first place it hears he's at (room.ts), so his own clock has them from sending it: shown from that moment,
 * and never more than it says, whatever a late message does. What the server says counts once it has agreed with the clock
 * (before that it's from before it knew where he was), so a shot ends them as ever
 */
export function createArrival(now: number) {
  let agreed = false;
  const left = (t: number) => PVP.safe - (t - now) / 1000;
  return {
    left: (t: number) => Math.max(0, left(t)),
    told(t: number, told: number) {
      agreed ||= told >= left(t) - 0.3;
      return agreed ? Math.min(this.left(t), told) : this.left(t);
    },
    /** The server's word alone from here: the seconds are up and it says so too, or ought to by now */
    over: (t: number, told: number) => left(t) <= 0 && (told <= 0.5 || left(t) < -2),
  };
}

/* ---------- What a shot hit ---------- */

export type Zone = 0 | 1 | 2 | 3 | 4 | 5;
/** By number on the wire: L is the figure's left (-x) */
export const ZONE = { head: 0, body: 1, armL: 2, armR: 3, legL: 4, legR: 5 } as const;
/** A shot's damage by where it lands (the head: a shotgun's pellets only, `landed()`) */
export const ZONE_MULT: readonly number[] = [2, 1, 0.75, 0.75, 0.75, 0.75];

/** Boxes at scale 1, the figure facing +z: x0, y0, z0, x1, y1, z1 (skeleton.ts's proportions, a touch generous) */
const BODY: readonly (readonly [Zone, number, number, number, number, number, number])[] = [
  [ZONE.head, -0.125, 1.03, -0.13, 0.125, 1.31, 0.14],
  [ZONE.body, -0.155, 0.58, -0.115, 0.155, 1.03, 0.13],
  [ZONE.armL, -0.27, 0.5, -0.12, -0.155, 1.02, 0.24],
  [ZONE.armR, 0.155, 0.5, -0.12, 0.27, 1.02, 0.24],
  [ZONE.legL, -0.155, 0, -0.12, 0, 0.58, 0.17],
  [ZONE.legR, 0, 0, -0.12, 0.155, 0.58, 0.17],
];
/** Where the head sits on the trunk */
const NECK = 1.03;
/** A vehicle as one box: half its width, its height, half its length (tiles), and how much of a shot gets through */
export const VEH_BODY = {
  car: { w: 0.52, h: 0.75, l: 1.25, pass: 0.5 },
  bike: { w: 0.26, h: 0.95, l: 0.6, pass: 1 },
  kart: { w: 0.42, h: 0.8, l: 0.65, pass: 1 },
  boat: { w: 0.7, h: 1.1, l: 1.6, pass: 0.8 },
  plane: { w: 1.1, h: 1.1, l: 1.6, pass: 0.5 },
} as const;
export type VehBody = keyof typeof VEH_BODY;

export interface V {
  x: number;
  y: number;
  z: number;
}
/** Where a body is and which way it faces (forward is (sin face, cos face)) */
export interface Stood extends V {
  face: number;
  /** Crouched, and which way (protocol.ts `lowOf()`): `LOW` */
  low?: Low;
}
/** Up; crouched; crouched on the move with empty hands, hunched forward */
export type Low = 0 | 1 | 2;
/** How far each brings the head down and forward (scale 1: animator.ts's crouch as drawn, which tests/crouch.test.ts holds them to) */
export const LOW: readonly { drop: number; fwd: number }[] = [
  { drop: 0, fwd: 0 },
  { drop: 0.3, fwd: 0 },
  { drop: 0.38, fwd: 0.29 },
];
export interface BodyHit {
  dist: number;
  zone: Zone;
  /** The share of the damage that lands */
  mult: number;
}

/** Distance along a ray (in the box's space) to a box, or null */
export function rayBox(o: readonly number[], d: readonly number[], b: readonly number[], max: number) {
  let t0 = 0;
  let t1 = max;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-9) {
      if (o[k] < b[k] || o[k] > b[k + 3]) return null;
      continue;
    }
    let a = (b[k] - o[k]) / d[k];
    let c = (b[k + 3] - o[k]) / d[k];
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, c);
    if (t0 > t1) return null;
  }
  return t0;
}

/** The first part of a body a ray meets within `max` (`dir` a unit vector), or null */
export function hitBody(from: V, dir: V, max: number, b: Stood, veh: VehBody | null = null): BodyHit | null {
  const c = Math.cos(b.face);
  const s = Math.sin(b.face);
  const x = from.x - b.x;
  const z = from.z - b.z;
  const o = [x * c - z * s, from.y - b.y, x * s + z * c];
  const d = [dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c];
  if (veh) {
    const v = VEH_BODY[veh];
    const t = rayBox(o, d, [-v.w, 0, -v.l, v.w, v.h, v.l], max);
    return t === null ? null : { dist: t, zone: ZONE.body, mult: v.pass };
  }
  let best: BodyHit | null = null;
  const k = FIGURE_SCALE;
  // (crouched: the head comes down whole, everything under it folds up; the trunk and arms lean half as far as the head)
  const { drop, fwd } = LOW[b.low ?? 0];
  for (const [zone, x0, y0, z0, x1, y1, z1] of BODY) {
    const down = (y: number) => (zone === ZONE.head ? y - drop : y * (1 - drop / NECK));
    const on = zone === ZONE.head ? fwd : zone >= ZONE.legL ? 0 : fwd / 2;
    const q = [x0, down(y0), z0 + on, x1, down(y1), z1 + on];
    const t = rayBox(o, d, q.map((n) => n * k), best ? best.dist : max);
    if (t !== null && (!best || t < best.dist)) best = { dist: t, zone, mult: ZONE_MULT[zone] };
  }
  return best;
}

/* ---------- What a gun does to a player ---------- */

/**
 * Each gun against players (the owner's picks, 2026-12-27: fast kills, any headshot kills, the shotgun in one blast
 * up close, weaker with distance), on top of its own damage (weapons.ts), which the practice targets go by.
 * `k`: how much harder it hits a player; full up to `near` tiles from the shooter, down to `min` of it at `far`.
 */
export const GUNS: Readonly<Record<WeaponId, { k: number; near: number; far: number; min: number }>> = {
  rifle: { k: 1, near: 25, far: 60, min: 0.64 },
  smg: { k: 1, near: 10, far: 30, min: 0.5 },
  shotgun: { k: 2.3, near: 5, far: 16, min: 0.5 },
  dmr: { k: 1, near: 120, far: 121, min: 1 },
  revolver: { k: 1, near: 20, far: 55, min: 0.55 },
  burst: { k: 1, near: 45, far: 85, min: 0.7 },
  lmg: { k: 1, near: 20, far: 55, min: 0.6 },
};
/**
 * The share of a gun's damage that lands from `dist` tiles away: a bullet to the head kills from anywhere. A
 * shotgun's pellets only hit it twice as hard (two of them kill up close), or one stray pellet in eight would kill
 * across a street.
 */
export function landed(weapon: WeaponId, zone: Zone, mult: number, dist: number): number {
  if (zone === ZONE.head && weapon !== 'shotgun') return Math.max(mult, PVP.hp / WEAPONS[weapon].damage);
  const g = GUNS[weapon];
  const t = Math.min(1, Math.max(0, (dist - g.near) / (g.far - g.near)));
  return mult * g.k * (1 - t * (1 - g.min));
}
/** The middle of the chest over the feet, for aim assist and the line of sight */
export const CHEST = 0.84 * FIGURE_SCALE;
export const EYE = 1.17 * FIGURE_SCALE;
/** A height over the feet (`CHEST`, `EYE`), crouched or not */
export const heightOf = (h: number, low: Low = 0) => h - LOW[low].drop * FIGURE_SCALE;

/**
 * May this shot really have been taken? The ray starts at the shooter's camera, which their browser sends and
 * which looks over walls: something has to see the hit from where they stand, their eye or a lean to either side.
 */
export function clearShot(shooter: V & { low?: Low }, at: V, ray: (from: V, dir: V, max: number) => number) {
  const dx = at.x - shooter.x;
  const dz = at.z - shooter.z;
  const flat = Math.hypot(dx, dz) || 1;
  for (const side of [0, 0.45, -0.45]) {
    const from = { x: shooter.x + (dz / flat) * side, y: shooter.y + heightOf(EYE, shooter.low), z: shooter.z - (dx / flat) * side };
    const v = { x: at.x - from.x, y: at.y - from.y, z: at.z - from.z };
    const n = Math.hypot(v.x, v.y, v.z);
    // (a little short of it: the body may be leaning on what's behind it)
    if (n < 0.6 || ray(from, { x: v.x / n, y: v.y / n, z: v.z / n }, n) >= n - 0.3) return true;
  }
  return false;
}

/* ---------- Where they were ---------- */

export interface Track extends Stood {
  t: number;
  flags: number;
  low: Low;
}
/** Two snapshots as drawn at `t`: `jumped` says whether the move between them is a jump, not a step (protocol.ts) */
export function at(track: readonly Track[], t: number, jumped: (a: Track, b: Track) => boolean): Track | null {
  if (!track.length) return null;
  if (t <= track[0].t) return track[0];
  for (let i = track.length - 1; i > 0; i--) {
    const a = track[i - 1];
    const b = track[i];
    if (t < a.t) continue;
    if (t >= b.t) return b;
    if (jumped(a, b)) return a;
    const k = (t - a.t) / (b.t - a.t);
    const turn = Math.atan2(Math.sin(b.face - a.face), Math.cos(b.face - a.face));
    return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, face: a.face + turn * k, flags: k < 0.5 ? a.flags : b.flags, low: k < 0.5 ? a.low : b.low };
  }
  return track[track.length - 1];
}

/* ---------- What comes off ---------- */

/** Bits of a death: parts gone, and the whole body torn open */
export const GORE = { head: 1, armL: 2, armR: 4, legL: 8, legR: 16, burst: 32 } as const;
const HEAVY: readonly (WeaponId | null)[] = ['dmr', 'revolver', 'shotgun'];

/**
 * What a killing shot takes off. A heavy gun to the head takes the head, any gun to a limb takes the limb;
 * a shotgun's full load up close tears the body open and takes limbs with it (`roll` 0..1 picks which).
 */
export function gore(weapon: WeaponId | null, zone: Zone, damage: number, roll: number): number {
  if (!weapon) return 0;
  let off = 0;
  if (zone === ZONE.head && (HEAVY.includes(weapon) || damage >= 50)) off |= GORE.head;
  if (zone >= ZONE.armL) off |= 1 << (zone - 1);
  if (weapon === 'shotgun' && damage >= PVP.hp) {
    off |= GORE.burst;
    const limbs = [GORE.armL, GORE.legR, GORE.armR, GORE.legL];
    const i = Math.min(3, Math.floor(roll * 4));
    off |= limbs[i] | limbs[(i + 1) % 4];
  }
  return off;
}

/* ---------- Alive, dead and back ---------- */

export interface Fighter {
  id: string;
  hp: number;
  /** Seconds until they're back (0 while alive) */
  dead: number;
  /** Seconds of protection left */
  safe: number;
  /** Seconds since they were last hurt, and since they last fired or were hurt */
  hurt: number;
  fought: number;
  kills: number;
  deaths: number;
  /** Kills since they last died */
  streak: number;
  /** Grenades left this life */
  nades: number;
}

export function createPvp() {
  const all = new Map<string, Fighter>();
  return {
    all,
    add(id: string): Fighter {
      const f: Fighter = { id, hp: PVP.hp, dead: 0, safe: PVP.safe, hurt: 1e9, fought: 1e9, kills: 0, deaths: 0, streak: 0, nades: PVP.nades };
      all.set(id, f);
      return f;
    },
    remove(id: string) {
      all.delete(id);
    },
    /** They pulled a trigger or threw a punch: no more protection */
    fired(id: string) {
      const f = all.get(id);
      if (!f) return;
      f.safe = 0;
      f.fought = 0;
    },
    /** Can they be hurt? `sheltered`: riding, or in a game of their own, where they can't fight back */
    open(id: string, sheltered = false) {
      const f = all.get(id);
      return !!f && f.dead === 0 && f.safe === 0 && !(sheltered && f.fought > PVP.shelterAfter);
    },
    /** May they go in where nobody can be hurt (the homes' office, a home: deeddoors.ts)? Not out of a fight */
    mayHide(id: string) {
      const f = all.get(id);
      return !!f && f.dead === 0 && f.fought >= PVP.hideAfter;
    },
    /** Back out of there: as safe as somebody just back, so nobody waits at the door for them */
    cameOut(id: string) {
      const f = all.get(id);
      if (f && f.dead === 0) f.safe = Math.max(f.safe, PVP.safe);
    },
    /** A grenade out of their pocket, if they've one left and are up; it ends their protection as a shot does */
    throws(id: string): boolean {
      const f = all.get(id);
      if (!f || f.dead > 0 || f.nades <= 0) return false;
      f.nades--;
      this.fired(id);
      return true;
    },
    /** One player hurts another; null if nothing came of it. `self`: they may hurt themselves (their own grenade), a death but no kill */
    hurt(from: string, to: string, damage: number, self = false): { hp: number; killed: boolean; streak: number } | null {
      const a = all.get(from);
      const b = all.get(to);
      if (!a || !b || (a === b && !self) || b.dead > 0 || b.safe > 0 || !(damage > 0)) return null;
      b.hp = Math.max(0, b.hp - damage);
      b.hurt = b.fought = 0;
      if (b.hp > 0) return { hp: b.hp, killed: false, streak: a.streak };
      b.dead = PVP.respawn;
      b.deaths++;
      b.streak = 0;
      if (a !== b) {
        a.kills++;
        a.streak++;
      }
      return { hp: 0, killed: true, streak: a.streak };
    },
    /** Time passes; whose wait to come back is over (call `back()` with each once it's placed) */
    step(dt: number): string[] {
      const due: string[] = [];
      for (const f of all.values()) {
        f.hurt += dt;
        f.fought += dt;
        if (f.dead > 0) {
          f.dead = Math.max(0, f.dead - dt);
          if (f.dead === 0) {
            // (still down until they're placed)
            f.dead = 1e-6;
            due.push(f.id);
          }
          continue;
        }
        f.safe = Math.max(0, f.safe - dt);
        if (f.hp < PVP.hp && f.hurt > PVP.regenAfter) f.hp = Math.min(PVP.hp, f.hp + PVP.regen * dt);
      }
      return due;
    },
    back(id: string) {
      const f = all.get(id);
      if (!f) return;
      f.hp = PVP.hp;
      f.dead = 0;
      f.safe = PVP.safe;
      f.nades = PVP.nades;
      f.hurt = f.fought = 1e9;
    },
  };
}
export type Pvp = ReturnType<typeof createPvp>;

/**
 * Where to come back: near where they fell, but out of the fight. Spots 20 to 90 tiles off score best the
 * further the nearest other player is (it stops mattering past 50) and the less far the walk back; `roll`
 * 0..1 picks among the best three.
 */
export function pickSpawn<S extends { x: number; z: number }>(spots: readonly S[], fell: { x: number; z: number }, others: readonly { x: number; z: number }[], roll: number): S {
  const near = (s: { x: number; z: number }) => others.reduce((m, o) => Math.min(m, Math.hypot(o.x - s.x, o.z - s.z)), 50);
  const score = (s: S) => {
    const d = Math.hypot(s.x - fell.x, s.z - fell.z);
    return near(s) * 2 - (d < 20 ? 60 : d > 90 ? 40 + (d - 90) * 0.5 : d * 0.3);
  };
  const best = spots.map((s) => ({ s, k: score(s) })).sort((a, b) => b.k - a.k).slice(0, 3);
  return best[Math.min(best.length - 1, Math.floor(roll * best.length))].s;
}

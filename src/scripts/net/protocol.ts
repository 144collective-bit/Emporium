/*
 * The multiplayer wire protocol: JSON messages over one WebSocket, shared by
 * the site and the game server. Positions travel as small arrays rounded to
 * centimetres to keep snapshots light. No DOM, no scene code.
 */
import { MOD_LEVELS, type GunMods } from '../city3d/catalog';
import { WEAPON_IDS, type WeaponId } from '../city3d/weapons';
import { WORLD_BOUNDS } from '../city3d/layout';
import { CAR_PAINTS, PLAYER_AIRCRAFT, PLAYER_BIKES, PLAYER_CARS, PLAYER_KARTS, type PaintId } from '../city3d/vehicleids';
import type { Low } from '../city3d/pvp-sim';
import { CEILING } from '../city3d/flight-sim';
import type { Look, PublicProfile, SkinId } from './profile-data';
import type { EmoteId } from './chat';
import type { Board, BoardId } from './boards';

export const PROTOCOL = 12;
/** What the server tells a page with another `PROTOCOL` */
export const OLD_PAGE = 'Reload the page to get the latest version.';
export const ROOM_SIZE = 16;
/** How often a browser sends its controls, and how often the room sends positions */
export const INPUT_HZ = 20;
export const SNAP_HZ = 15;
/** Remote players are drawn this far in the past, so there's always a snapshot either side */
export const INTERP_DELAY = 0.11;
/** The playable world: x0, z0, x1, z1 (layout.ts, how far you can walk or drive) */
export const WORLD = WORLD_BOUNDS;
/** Where shots may start: within this distance of the shooter (the shoulder camera's longest reach) */
export const SHOT_REACH = 18;

/**
 * Per-player state bits in inputs and snapshots (`assist`: firing from a touch screen; `warp`: this
 * move is a jump, fast travel or the end of a ride or a race, not a step; `gear`: an aircraft's wheels
 * are down; `dead` and `safe` (just back, nobody can hurt them) are the server's, in snapshots only). The way they're getting about (`MODES`) rides in the three bits from `MODE_SHIFT` up.
 */
export const FLAG = { armed: 1, aim: 2, fire: 4, run: 8, air: 16, reload: 32, assist: 64, warp: 128, gear: 2048, dead: 4096, safe: 8192, low: 16384 } as const;

/** How a player is getting about: on foot, in their car, in a kart, flying, in a taxi or on the metro, in the ring */
export const MODES = ['walk', 'drive', 'kart', 'fly', 'ride', 'fight'] as const;
export type Mode = (typeof MODES)[number];
export const MODE_SHIFT = 8;
export const modeBits = (m: Mode) => MODES.indexOf(m) << MODE_SHIFT;
export const modeOf = (fl: number): Mode => MODES[(fl >> MODE_SHIFT) & 7] ?? 'walk';
/** How low they are, to hit and to draw (pvp-sim.ts `LOW`): crouched or sliding only counts on foot, on the ground; empty hands on the move hunch him over */
export const lowOf = (fl: number, speed: number): Low => (!(fl & FLAG.low) || fl & FLAG.air || modeOf(fl) !== 'walk' ? 0 : !(fl & FLAG.armed) && speed > 0.1 ? 2 : 1);
/**
 * Fastest anyone can really move each way (tiles a second), with headroom for lag: a sprint
 * and a jump; the quickest car fully tuned (drive-sim.ts `tune()`, 16 and its mods); a Neon
 * kart on a boost (kart-sim.ts); a ride (the taxi's 12, the metro's straight ride between
 * stations); the Neon Dart diving (flight-sim.ts, 34 and a dive's 15%).
 */
export const SPEEDS: Record<Mode, number> = { walk: 9, drive: 30, kart: 30, ride: 40, fly: 50, fight: 9 };
/** A jump (FLAG.warp) is taken at most this often (ms) */
export const WARP_GAP = 1000;

/**
 * Could a player have gone from `a` to `b` in `dt` seconds the way `fl` says they're moving (a jump
 * aside)? With a message's worth of slack on top (two can arrive together), at least 0.75.
 */
export const moveOk = (a: { x: number; z: number }, b: { x: number; z: number }, dt: number, fl: number) => {
  const v = SPEEDS[modeOf(fl)];
  return Math.hypot(b.x - a.x, b.z - a.z) <= v * dt + Math.max(0.75, v / INPUT_HZ);
};
/** The deepest anyone goes: under Tallow Row's floor (tallowrow.ts `ROW_Y`, which the server can't carry: the test holds it) */
const DEEPEST = -8;
/** Inside the playable world (and not under it, nor over an aircraft's ceiling, flight-sim.ts `CEILING`) */
export const inWorld = (x: number, y: number, z: number) => x >= WORLD[0] && x <= WORLD[2] && z >= WORLD[1] && z <= WORLD[3] && y > DEEPEST && y < CEILING + 8;

/**
 * What a player is in (the vehicle plan's last step, docs/multiplayer-plan.md "What others see"): their car,
 * motorbike, kart, aircraft or the hire boat, its model and its paint (mycar.ts `CAR_PAINTS`, every vehicle's).
 * A snapshot row's position is the vehicle's (an aircraft's height too) and its facing the vehicle's heading, as
 * a walker's (`vehFace()`).
 */
export const VEH_KINDS = ['car', 'bike', 'kart', 'plane', 'boat'] as const;
export type VehKind = (typeof VEH_KINDS)[number];
export interface Vehicle {
  k: VehKind;
  id: string;
  p: PaintId;
  /** A car in camouflage, its patches in this paint (camo.ts); left out for one that isn't */
  c?: PaintId;
}
const VEH_IDS: Record<VehKind, readonly string[]> = { car: PLAYER_CARS, bike: PLAYER_BIKES, kart: PLAYER_KARTS, plane: PLAYER_AIRCRAFT, boat: ['hire'] };
/** A vehicle a browser says it's in, made safe: null when anything about it is wrong */
export function cleanVehicle(raw: unknown): Vehicle | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const k = VEH_KINDS.find((v) => v === o.k);
  if (!k || typeof o.id !== 'string' || !VEH_IDS[k].includes(o.id)) return null;
  const paint = (id: unknown) => CAR_PAINTS.find((c) => c.id === id)?.id;
  const p = paint(o.p);
  const c = k === 'car' ? paint(o.c) : undefined;
  return p ? { k, id: o.id, p, ...(c ? { c } : {}) } : null;
}
/** A car, bike or kart they've left parked, for everyone else to see: where it stands, x, y, z and its heading (its sim's `yaw`) */
export interface Parked extends Vehicle {
  at: [number, number, number, number];
}
/** What a browser says it has left parked, made safe: at most one of each, in the world, each where a number says */
export function cleanParked(raw: unknown): Parked[] {
  const out: Parked[] = [];
  if (!Array.isArray(raw)) return out;
  for (const o of raw.slice(0, 3)) {
    const v = cleanVehicle(o);
    const at = (o as Parked | null)?.at;
    if (!v || v.k === 'plane' || v.k === 'boat' || out.some((q) => q.k === v.k)) continue;
    if (!Array.isArray(at) || at.length !== 4 || !at.every((n) => Number.isFinite(n)) || !inWorld(at[0], at[1], at[2]) || Math.abs(at[3]) > 1e3) continue;
    out.push({ ...v, at: at.map(cm) as Parked['at'] });
  }
  return out;
}
/** To the centimetre, as everything's sent */
export const cm = (n: number) => Math.round(n * 100) / 100;
export const sameVehicle = (a: Vehicle | null | undefined, b: Vehicle | null | undefined) => (a?.k ?? '') === (b?.k ?? '') && (a?.id ?? '') === (b?.id ?? '') && (a?.p ?? '') === (b?.p ?? '') && (a?.c ?? '') === (b?.c ?? '');
/**
 * A vehicle's heading (its sim's `yaw`: forward (cos, -sin)) as the facing a snapshot carries (a walker's: forward
 * (sin, cos)), and back
 */
export const vehFace = (yaw: number) => yaw + Math.PI / 2;
export const faceYaw = (face: number) => face - Math.PI / 2;
/**
 * A snapshot pair further apart than the way they're moving allows in the time between them (and more than a step):
 * a jump (fast travel, the end of a ride or a race), drawn as one, not a slide
 */
export const jumped = (a: { x: number; z: number }, b: { x: number; z: number }, dt: number, fl: number) =>
  Math.hypot(b.x - a.x, b.z - a.z) > SPEEDS[modeOf(fl)] * Math.max(0, dt) + 1.5;

/** The Armoury's mods a browser says its guns carry (the save is the browser's), tidied: whole levels, 0 to MOD_LEVELS */
export function cleanMods(raw: unknown): Partial<Record<WeaponId, GunMods>> {
  const out: Partial<Record<WeaponId, GunMods>> = {};
  if (!raw || typeof raw !== 'object') return out;
  const lv = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) ? Math.min(MOD_LEVELS, Math.max(0, n)) : 0);
  for (const id of WEAPON_IDS) {
    const m = (raw as Record<string, unknown>)[id];
    if (m && typeof m === 'object') {
      const g = m as Record<string, unknown>;
      out[id] = { barrel: lv(g.barrel), mag: lv(g.mag), grip: lv(g.grip) };
    }
  }
  return out;
}
/** The weapon slots a browser sends (docs/inventory-plan.md): up to two guns, known ones, never one twice (none: empty hands); null if it isn't a list */
export function cleanKit(raw: unknown): WeaponId[] | null {
  if (!Array.isArray(raw)) return null;
  const out: WeaponId[] = [];
  for (const w of raw.slice(0, 2)) if (typeof w === 'string' && (WEAPON_IDS as string[]).includes(w) && !out.includes(w as WeaponId)) out.push(w as WeaponId);
  return out;
}
/** Height of the ground the city stands on (SLAB in world.ts) */
export const GROUND = 0.15;
/** How close you must be to a gun store counter (the Armoury's, Trench Arms' hatch) to gear up */
export const RACK_REACH = 2.5;

export type V3 = [number, number, number];
export const r2 = (n: number) => Math.round(n * 100) / 100;
export const v3 = (v: { x: number; y: number; z: number }): V3 => [r2(v.x), r2(v.y), r2(v.z)];

/* ---------- Browser to server ---------- */

export type ClientMsg =
  /**
   * First message: the wallet log-in's session token (account.ts). Without a good one there's no getting in. `s`: the
   * start his page has ready (trenchstart.ts), from somebody just coming in
   */
  | { t: 'hello'; v: number; auth?: string; s?: number }
  /**
   * Controls, ~20 a second: position, facing, camera pitch, speed, flags (with the mode), the shot ray, the drones'
   * clock (`pt`) and the server time the other players were drawn at (`rt`): the server takes shots at them there
   */
  | { t: 'in'; p: V3; f: number; k: number; s: number; fl: number; o: V3; d: V3; pt: number; rt?: number }
  /**
   * Take a gun at a store counter, the Armoury's or Trench Arms' (refills every gun); `m`: the mods on each of
   * your guns; `l`: the loadout picked there (the two guns carried, the only ones a swap goes to)
   */
  | { t: 'equip'; w: WeaponId; m?: Partial<Record<WeaponId, GunMods>>; l?: WeaponId[] }
  /**
   * Your weapon slots, changed anywhere (the inventory's grid), and `w` a gun drawn from them (the hotbar). Not
   * geared up yet (just joined), drawing gears you up with it, full; a gun in hand no longer carried is put away.
   */
  | { t: 'kit'; l: WeaponId[]; w?: WeaponId; m?: Partial<Record<WeaponId, GunMods>> }
  /** Swap to another gun in your loadout in the field (once geared up) */
  | { t: 'swap'; w: WeaponId; m?: Partial<Record<WeaponId, GunMods>> }
  | { t: 'arm'; on: boolean }
  | { t: 'reload' }
  /**
   * A punch or a kick with empty hands on the street (docs/inventory-plan.md Phase 2): the move, on its first active
   * frame; the server lands it from where it has you (`melee()` in combat-sim.ts), on foot and unarmed only
   */
  | { t: 'melee'; m: string }
  /** Throw a grenade along the look (grenade.ts), on foot; the server throws it from where it has you */
  | { t: 'nade'; d: V3 }
  /** Snap the neck of the player you're right behind (finish.ts), on foot; the server looks where your screen had them */
  | { t: 'finish'; id: number }
  | { t: 'emote'; e: EmoteId }
  /** A fixed phrase, by its index in PHRASES */
  | { t: 'say'; i: number }
  | { t: 'look'; look: Look }
  /** What you're in now (null: on foot): your car, bike, kart, aircraft or the hire boat */
  | { t: 'veh'; v: Vehicle | null }
  /** What you've left parked in the city: your car, bike and kart */
  | { t: 'parked'; v: Parked[] }
  | { t: 'skin'; skin: SkinId }
  /** Pick a new made-up name */
  | { t: 'rename' }
  /** Show me a leaderboard (boards.ts) */
  | { t: 'board'; b: BoardId }
  /** Another player's typed name, for the owner to look at (docs/deeds-plan.md "Screen names") */
  | { t: 'report'; id: number }
  | { t: 'ping'; c: number };

/* ---------- Server to browser ---------- */

export interface PlayerInfo {
  id: number;
  name: string;
  /** They typed it: it can be reported */
  typed?: true;
  look: Look;
  skin: SkinId;
  rank: string;
  /** The gun they carry (or last took from the store) */
  weapon: WeaponId;
  /** What they're in (their car, bike, kart, aircraft or the hire boat), if anything */
  veh?: Vehicle | null;
  /** What they've left parked, if anything */
  parked?: Parked[];
  /** Kills and deaths in this city since they joined */
  kd?: [number, number];
}
/** `wallet`: logged in with this wallet (wallet profiles only); `since`: when the profile was made (ms) */
export type OwnProfile = PublicProfile & { rank: string; wallet?: string; since?: number };

/** id, x, y, z, facing, camera pitch, speed, flags */
export type SnapRow = [number, number, number, number, number, number, number, number];
/** Your own state in each snapshot: mag, reserve, reloading (0/1), score, streak, armed (0/1), weapon, health, seconds until you're back (0 alive), grenades left, seconds nobody can hurt you */
export type MeRow = [number, number, number, number, number, number, number, number, number, number, number];
/** target id, health, 1 while knocked down */
export type TargetRow = [number, number, number];

/**
 * Combat events, compact:
 * shot     ['s', player, from xyz, to xyz, target, -1 or -2 (a player), weapon (WEAPON_IDS index), pellet]
 * hit      ['h', player, target, damage, at xyz, health left]
 * takedown ['k', player, target, at xyz, points, streak]
 * respawn  ['r', target]
 * empty    ['e', player]
 * reload   ['l', player, 0 started / 1 done or stopped by a shot]
 * armed    ['a', player, 0 / 1]
 * wound    ['w', player, who they hit, damage, zone (pvp-sim.ts ZONE), at xyz, the shot's way xyz, health left, weapon, -1 (by hand), -2 (a grenade) or -3 (a neck snapped)]
 * death    ['d', player, who they killed, zone, at xyz, the shot's way xyz, what came off (pvp-sim.ts GORE), weapon, -1, -2 (a grenade; their own: killer and killed the same) or -3, the killer's streak]
 * back     ['b', player]
 * grenade  ['g', its number, player, from xyz, speed xyz]: everyone flies it from there (grenade.ts)
 * blast    ['x', its number, player, at xyz]
 * finish   ['n', player, who they've got hold of, where that one stands xyz, facing]: a finishing move starts (finish.ts), ended by the death or by
 * loose    ['u', player, who they had]: broken off, both of them free
 */
export type NetEvent =
  | ['s', number, number, number, number, number, number, number, number, number, number]
  | ['h', number, number, number, number, number, number, number]
  | ['k', number, number, number, number, number, number, number]
  | ['r', number]
  | ['e', number]
  | ['l', number, number]
  | ['a', number, number]
  | ['w', number, number, number, number, number, number, number, number, number, number, number, number]
  | ['d', number, number, number, number, number, number, number, number, number, number, number, number]
  | ['b', number]
  | ['g', number, number, number, number, number, number, number, number]
  | ['x', number, number, number, number, number]
  | ['n', number, number, number, number, number, number]
  | ['u', number, number];

export type ServerMsg =
  /** `s`: the start to stand on, his own unless somebody's there or about to be (only for a hello with one) */
  | { t: 'welcome'; you: number; room: string; profile: OwnProfile; players: PlayerInfo[]; pt: number; s?: number }
  | { t: 'join'; p: PlayerInfo }
  | { t: 'leave'; id: number }
  /** A player's name, look, finish or rank changed */
  | { t: 'info'; p: PlayerInfo }
  /** Your own profile changed (score, rank, unlocks) */
  | { t: 'you'; profile: OwnProfile }
  /** Positions ~15 a second; `me` is your own state: mag, reserve, reloading (0/1), score, streak, armed, weapon (WEAPON_IDS index), health, seconds dead, grenades, seconds safe */
  | { t: 'snap'; pt: number; p: SnapRow[]; tg: TargetRow[]; me: MeRow }
  | { t: 'ev'; e: NetEvent[] }
  | { t: 'emote'; id: number; e: EmoteId }
  | { t: 'say'; id: number; i: number }
  /** You're back from the dead: stand here, looking this way (a place's arrival spot, walk.ts `placeAt()`) */
  | { t: 'spawn'; x: number; z: number; yaw: number }
  /** The server moved you back (you went somewhere impossible) */
  | { t: 'fix'; p: V3 }
  | ({ t: 'board' } & Board)
  | { t: 'full' }
  /** You can't play online until then (ms; null: with this wallet at all), and why (client.ts `bannedLine()`) */
  | { t: 'banned'; until: number | null; why: string }
  | { t: 'error'; m: string }
  | { t: 'pong'; c: number };

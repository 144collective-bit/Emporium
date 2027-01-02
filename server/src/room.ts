/*
 * A city: up to 16 players in one Durable Object.
 *
 * - Runs the shared combat rules (combat-sim.ts) at 60 Hz: it decides every
 *   hit on the dummies and drones, ammo, reloads, scores and streaks.
 * - Checks movement (speed for the way they're getting about, world bounds;
 *   a jump such as fast travel at most once a second) and snaps impossible
 *   moves back; checks shots start near the shooter and gear-ups happen at a
 *   gun store's counter (the Armoury's, Trench Arms' hatch).
 * - PvP, everywhere (pvp-sim.ts): shots and fists land on other players where the
 *   shooter's screen had them (their last second of snapshots is kept), if the
 *   shooter could see the hit from where they stand; health, deaths, what comes
 *   off, and coming back a few seconds later at a place nearby.
 * - Grenades (grenade.ts): flown here, their blast weighed by distance and by
 *   what stands in between, on other players, the targets and whoever threw it.
 * - The finishing move (finish.ts): the two of them held where they are while it plays, then the neck goes, unless
 *   somebody stops it first.
 * - Sends everyone's positions 15 times a second, combat events as they
 *   happen, emotes and fixed phrases (rate-limited; nothing typed).
 * - Saves points to each player's Profile, and kills to the leaderboards
 *   (boards.ts), every few seconds.
 * - Lets in only players logged in with a wallet, and not those the Desk
 *   (desk.ts) says are banned; tells it who is here, and puts out whoever it
 *   says to. Nobody is ever sent anybody else's wallet.
 *
 * Players who stop sending controls (not walking, tab hidden) drop out of the
 * snapshots after 3 s and come back wherever they reappear; after 90 s silent
 * they're disconnected.
 */
import * as THREE from 'three';
import { POINTS, WEAPON_IDS, createSim, weaponUnlocked, type SimEvent, type WeaponId } from '../../src/scripts/city3d/combat-sim';
import { RACK } from '../../src/scripts/city3d/layout';
import { rayBoxes } from '../../src/scripts/city3d/solids';
import { clearOf, coverFrom, rayParked } from '../../src/scripts/city3d/cover';
import { deedDoor, goingOut, homeInside, OUT } from '../../src/scripts/city3d/deeddoors';
import { MOVES, type MoveId } from '../../src/scripts/city3d/fight-moves';
import { ARMS } from '../../src/scripts/city3d/avenue';
import { EMOTES, PHRASES } from '../../src/scripts/net/chat';
import { isBoard, type Board } from '../../src/scripts/net/boards';
import {
  FLAG,
  GROUND,
  OLD_PAGE,
  PROTOCOL,
  RACK_REACH,
  ROOM_SIZE,
  SHOT_REACH,
  SNAP_HZ,
  SPEEDS,
  WARP_GAP,
  cleanKit,
  cleanMods,
  cleanParked,
  cleanVehicle,
  sameVehicle,
  inWorld,
  lowOf,
  jumped,
  modeOf,
  moveOk,
  r2,
  v3,
  type ClientMsg,
  type NetEvent,
  type OwnProfile,
  type PlayerInfo,
  type ServerMsg,
  type SnapRow,
  type TargetRow,
  type Parked,
  type Vehicle,
} from '../../src/scripts/net/protocol';
import { CHEST, PVP, ZONE, at as trackAt, clearShot, createPvp, gore, heightOf, hitBody, landed, pickSpawn, VEH_BODY, type Stood, type Track, type VehBody, type Zone } from '../../src/scripts/city3d/pvp-sim';
import { BLAST, NADE, blastDamage, blastDir, blastGore, exposed, flyGrenade, grenadeWorld, newGrenade, toss, type Grenade } from '../../src/scripts/city3d/grenade';
import { FINISH, behind, graspAt, roomFor } from '../../src/scripts/city3d/finish';
import { TRENCH_STARTS, startIndex } from '../../src/scripts/city3d/trenchstart';
import { PLACES } from '../../src/scripts/city3d/places';
import type { BoardEvent } from './boarddb';
import type { Env } from './index';
import type { Profile } from './profile';
import { linksOf, type Links } from '../../src/scripts/net/deeds';
import { createHomePass } from './homepass';
import { deskLink, lookWords, type Orders, type Seat } from './desk-rules';
import type { MayJoin } from './desk';
import { walletKey } from './keys';
import { within } from './within';

const LOOP_HZ = 30;
/** Silent this long: left out of snapshots, and free to reappear anywhere */
const AWAY = 3000;
/** No controls for this long (hidden tab, rejected move): the trigger is let go */
const INPUT_STALE = 250;
const IDLE_KICK = 90_000;
/** The Desk takes a room silent for 60 s as empty */
const TELL_EVERY = 20_000;
/** The Lobby takes a city silent for two minutes as empty */
const REPORT_EVERY = 45_000;
/** How long telling the Desk may take, before the next telling goes without it */
const TELL_LIMIT = 10_000;
/** How long a join waits for the Desk, which itself waits 2 seconds at most for the records */
const ASK_LIMIT = 3000;
/** Where a player may gear up: the gun stores' counters */
const COUNTERS = [RACK, ARMS.counter];
/** Fists: a punch or a kick of the fight's moves (not the dodge), and the shortest gap between two (ms: a jab's start-up and active frames) */
const isStrike = (m: unknown): m is MoveId => typeof m === 'string' && m in MOVES && MOVES[m as MoveId].kind !== 'dodge';
/** Where the dead come back: every place's arrival spot at street level (not up on a floor, nor down in the tube), and The Trenches' starts */
const SPAWNS = [...PLACES.filter((p) => p.at.y === undefined && p.kind !== 'tube').map((p) => p.at), ...TRENCH_STARTS];
/** Ways of getting about where nobody can fight back: a ride, a race, a game of their own */
/** Their feet, and whether they're crouched */
const stand = (p: Player) => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z, low: lowOf(p.flags, p.speed) });
const sheltered = (fl: number) => ['ride', 'kart', 'fight'].includes(modeOf(fl));
/** In a home a deed opens or the homes' office (deeddoors.ts): its room's under the street, where no wall or ground here is in a shot's way. Nobody in one hurts anyone, or is hurt */
const indoors = (p: { x: number; y: number; z: number }) => homeInside(p.x, p.z, p.y) !== null;
const MELEE_GAP = ((MOVES.jab.startup + MOVES.jab.active) * 1000) / 60;

interface Player {
  id: number;
  ws: WebSocket;
  /** Hash of the wallet: where their profile lives */
  key: string;
  /** The wallet they're logged in with, never sent to anyone else */
  wallet: string;
  profile: DurableObjectStub<Profile>;
  me: OwnProfile;
  pos: THREE.Vector3;
  face: number;
  pitch: number;
  speed: number;
  flags: number;
  posAt: number;
  joinedAt: number;
  /** The start kept for them till they've moved (trenchstart.ts), or null */
  start: number | null;
  /** Points earned but not saved yet, and those on their way to the profile */
  owed: number;
  saving: number;
  next: Record<string, number>;
  /** The latest request that came in too soon, applied when its window ends */
  later: Record<string, () => void>;
  msgs: number;
  msgWindow: number;
  fixAt: number;
  /** When their last jump (FLAG.warp) was taken */
  warpAt: number;
  /** May they be inside a home that's linked to an NFT (homepass.ts) */
  pass: ReturnType<typeof createHomePass>;
  /** The home they jumped to, while that's being asked */
  into: string | null;
  /** What they're in (their car, bike, kart, aircraft or the hire boat), for everyone else to draw */
  veh: Vehicle | null;
  /** What they've left parked, for everyone else to see: gone when they are */
  parked: Parked[];
  /** When they last changed (ms) */
  parkedAt: number;
  /** Their last second of snapshots, as everyone else was sent them */
  track: Track[];
  /** The server time their screen had the others at, with their last controls */
  view: number;
}

const send = (ws: WebSocket, msg: ServerMsg) => {
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    /* the socket closed; leave() tidies up */
  }
};


const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const finite = (...n: unknown[]) => n.every((x) => typeof x === 'number' && Number.isFinite(x));
/** How long a car has stood before it's cover (ms) */
const COVER_AFTER = 1000;
const triple = (v: unknown): v is [number, number, number] => Array.isArray(v) && v.length === 3 && finite(...v);

/** One city's game, opened by its Durable Object (door.ts) */
export class City {
  /** The homes linked to an NFT: nobody's in one but on the server's own word */
  private links: Links;
  constructor(private env: Env) {
    this.links = linksOf(env.DEEDS_HOMES, env.DEEDS_TEST);
  }
  private name = 'City 1';
  private players = new Map<number, Player>();
  /** The last number given out. They only go up, so that a number means one player for as long as the city is open */
  private lastId = 0;
  /** The bans this city has heard of, for when the Desk doesn't answer */
  private banned = new Map<string, { until: number | null; reason: string }>();
  private sim = createSim({
    ground: GROUND,
    rayWorld: (from, dir, max) => rayBoxes(from, dir, max),
    cover: (id, from, dir, max) => {
      const me = this.players.get(Number(id));
      return me ? coverFrom(me.pos, from, dir, max, this.cover()) : max;
    },
    foe: (id, from, dir, max) => this.foe(id, from, dir, max),
    foeAims: (id) => this.others(Number(id)).map(({ stood }) => ({ x: stood.x, y: stood.y + heightOf(CHEST, stood.low), z: stood.z })),
  });
  private pvp = createPvp();
  private world = grenadeWorld();
  /** In the air or on the ground, their fuses burning */
  private nades: { id: number; by: number; g: Grenade }[] = [];
  private nadeId = 0;
  /** Finishing moves going on: who has whom, and how long yet (s) */
  private holds: { by: number; to: number; left: number }[] = [];
  private loop: ReturnType<typeof setInterval> | null = null;
  private last = 0;
  private frame = 0;
  private flushAt = 0;
  /** When the Lobby was last told how many are here */
  private reportedAt = 0;
  /** When the Desk was last told who is here, and the telling itself (in order) */
  private toldAt = 0;
  private telling: Promise<unknown> = Promise.resolve();
  /** Numbers the tellings, as one that was given up may still land after a newer one */
  private run = crypto.randomUUID();
  private tellings = 0;
  /** What the leaderboards haven't been told yet */
  private news: BoardEvent[] = [];
  /** Events from between two steps (fists), sent with the next */
  private pending: NetEvent[] = [];
  private origin = new THREE.Vector3();
  private dir = new THREE.Vector3();

  async fetch(req: Request) {
    this.name = req.headers.get('X-Room') ?? this.name;
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    let player: Player | null = null;
    let joining = false;
    const hello = setTimeout(() => !player && ws.close(1008, 'No hello'), 10_000);
    ws.addEventListener('message', async (ev) => {
      let msg: ClientMsg;
      try {
        msg = JSON.parse(typeof ev.data === 'string' ? ev.data : '');
      } catch {
        return;
      }
      if (player) return this.onMessage(player, msg);
      if (msg?.t !== 'hello' || joining) return;
      joining = true;
      clearTimeout(hello);
      player = await this.join(ws, msg);
    });
    const bye = () => {
      clearTimeout(hello);
      if (player) this.leave(player);
    };
    ws.addEventListener('close', bye);
    ws.addEventListener('error', bye);
    return new Response(null, { status: 101, webSocket: client });
  }

  /* ---------- Joining and leaving ---------- */

  private info(p: Player): PlayerInfo {
    const weapon = this.sim.players.get(String(p.id))?.weapon ?? p.me.weapon;
    return { id: p.id, name: p.me.name, ...(p.me.typed ? { typed: true as const } : {}), look: p.me.look, skin: p.me.skin, rank: p.me.rank, weapon, veh: p.veh, ...(p.parked.length ? { parked: p.parked } : {}), kd: this.kd(p) };
  }

  /** Lets somebody in, or closes their connection and gives back the place the Lobby kept for them */
  private async join(ws: WebSocket, msg: Extract<ClientMsg, { t: 'hello' }>): Promise<Player | null> {
    const p = await this.enter(ws, msg).catch(() => {
      console.warn('room: a join failed');
      ws.close(1011, 'Try again');
      return null;
    });
    if (!p) this.report();
    return p;
  }

  private async enter(ws: WebSocket, msg: Extract<ClientMsg, { t: 'hello' }>): Promise<Player | null> {
    if (msg.v !== PROTOCOL) {
      send(ws, { t: 'error', m: OLD_PAGE });
      ws.close(4000, 'Old version');
      return null;
    }
    const accounts = this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('main'));
    const wallet = (await accounts.check(msg.auth)) as string | null;
    if (!wallet) return this.loginOver(ws);
    const may = await this.mayJoin(wallet);
    if (!may.ok) return this.ban(ws, may.until, may.reason);
    const key = await walletKey(wallet);
    if (ws.readyState !== 1 || !this.makeRoom(ws, key)) return null;
    const profile = this.env.PROFILES.get(this.env.PROFILES.idFromName(key));
    let me = (await profile.open(wallet)) as OwnProfile;
    // Made-up names can come out the same: not twice in one city
    for (let i = 0; i < 5 && !me.typed && [...this.players.values()].some((o) => o.key !== key && o.me.name === me.name); i++) me = (await profile.rename()) as OwnProfile;
    await profile.sit(this.name);
    // The log-in may have ended while the profile loaded. Asked last of all, and their time here counted from before it:
    // a record wiped since then is wiped again (the Desk's `seats()`)
    const now = Date.now();
    if (!(await accounts.still(msg.auth, wallet))) return this.loginOver(ws);
    if (ws.readyState !== 1) return null;
    // A ban may have reached the city meanwhile (sent for their other tab)
    const ban = this.heardBan(wallet);
    if (ban) return this.ban(ws, ban.until, ban.reason);
    // Checked again: someone (or this same person in another tab) may have joined meanwhile
    if (!this.makeRoom(ws, key)) return null;
    const id = ++this.lastId;
    const p: Player = {
      id,
      ws,
      key,
      wallet,
      profile,
      me,
      pos: new THREE.Vector3(),
      face: 0,
      pitch: 0,
      speed: 0,
      flags: 0,
      posAt: 0,
      joinedAt: now,
      start: this.startFor(msg.s),
      owed: 0,
      saving: 0,
      next: {},
      later: {},
      msgs: 0,
      msgWindow: now,
      fixAt: 0,
      warpAt: 0,
      pass: createHomePass((home, w) => this.theirs(home, w)),
      into: null,
      veh: null,
      parked: [],
      parkedAt: 0,
      track: [],
      view: 0,
    };
    this.players.set(id, p);
    // They carry the gun they picked last time once they gear up again
    this.sim.addPlayer(String(id)).weapon = me.weapon;
    this.pvp.add(String(id));
    send(ws, { t: 'welcome', you: id, room: this.name, profile: me, players: [...this.players.values()].filter((o) => o !== p).map((o) => this.info(o)), pt: this.sim.poseNow, ...(p.start === null ? {} : { s: p.start }) });
    this.broadcast({ t: 'join', p: this.info(p) }, id);
    this.report();
    this.tellDesk();
    this.start();
    return p;
  }

  /** Where somebody coming in stands: the start their page has ready, or the next with nobody there or about to be. Null if they didn't say */
  private startFor(s: unknown): number | null {
    if (!Number.isInteger(s) || (s as number) < 0 || (s as number) >= TRENCH_STARTS.length) return null;
    return startIndex(s as number, [...this.players.values()].flatMap((o): { x: number; z: number }[] => (o.posAt ? [o.pos] : o.start === null ? [] : [TRENCH_STARTS[o.start]])));
  }

  /** No log-in, or one that has ended: they log in (again) first */
  private loginOver(ws: WebSocket) {
    ws.close(4006, 'Log in');
    return null;
  }
  /** A banned player is told until when and why, and goes. Their browser doesn't come straight back (net/client.ts) */
  private ban(ws: WebSocket, until: number | null, why: string) {
    send(ws, { t: 'banned', until, why });
    ws.close(4007, 'Banned');
    return null;
  }

  /**
   * Whether a wallet may play. If the Desk doesn't answer in time, or at all, the bans this city has heard of hold
   * and everyone else plays on: one it hadn't heard of is put out as soon as the Desk answers a telling (`tellDesk()`).
   */
  private async mayJoin(wallet: string): Promise<MayJoin> {
    if (!deskLink(this.env)) return { ok: true };
    try {
      const may = await within(ASK_LIMIT, this.env.DESK.get(this.env.DESK.idFromName('main')).mayJoin(wallet) as Promise<MayJoin>);
      if (may.ok) this.banned.delete(wallet);
      else this.banned.set(wallet, { until: may.until, reason: may.reason });
      return may;
    } catch {
      const ban = this.heardBan(wallet);
      return ban ? { ok: false, ...ban } : { ok: true };
    }
  }
  /** The ban this city has heard of on a wallet, if it still holds */
  private heardBan(wallet: string) {
    const ban = this.banned.get(wallet);
    return ban && (ban.until ?? Infinity) > Date.now() ? ban : null;
  }

  /** The same person joining again (a second tab, a reconnect): the old connection goes. False if the room is full. */
  private makeRoom(ws: WebSocket, key: string) {
    for (const p of this.players.values()) {
      if (p.key !== key) continue;
      p.ws.close(4001, 'Joined again');
      this.leave(p);
    }
    if (this.players.size < ROOM_SIZE) return true;
    send(ws, { t: 'full' });
    ws.close(4005, 'Full');
    return false;
  }

  /** From accounts.ts: this player's name changed, or their login ended somewhere else */
  async poke(key: string, what: 'name' | 'out') {
    for (const p of this.players.values()) {
      if (p.key !== key) continue;
      if (what === 'name') await this.changed(p, p.profile.now() as Promise<OwnProfile>);
      else {
        this.loginOver(p.ws);
        this.leave(p);
      }
    }
  }

  private leave(p: Player) {
    if (this.players.get(p.id) !== p) return;
    // Once more with them, for the score they leave with
    this.tellDesk();
    // (gone while somebody had them by the neck: that's a kill all the same. Gone while they had somebody: let go)
    const held = this.holds.find((h) => h.to === p.id || h.by === p.id);
    if (held) this.broadcastRaw(JSON.stringify({ t: 'ev', e: held.to === p.id ? this.snap(held) : this.loose(p.id) }));
    this.players.delete(p.id);
    this.tellDesk();
    this.sim.removePlayer(String(p.id));
    this.pvp.remove(String(p.id));
    // (gone with them: nobody's left to answer for it)
    this.nades = this.nades.filter((n) => n.by !== p.id);
    this.broadcast({ t: 'leave', id: p.id });
    this.save(p);
    this.news.push({ t: 'end', key: p.key });
    this.tell();
    this.report();
    if (!this.players.size && this.loop) {
      clearInterval(this.loop);
      this.loop = null;
    }
  }

  get heads() {
    return this.players.size;
  }
  private report() {
    this.reportedAt = Date.now();
    this.env.LOBBY.get(this.env.LOBBY.idFromName('main'))
      .report(this.name, this.players.size)
      .catch(() => {});
  }

  /** Tells the Desk who is here, and puts out those it says are banned. Nobody waits for it, and a telling that hangs holds up the next for 10 seconds at most */
  private tellDesk() {
    if (!deskLink(this.env)) return;
    const seats = [...this.players.values()].map((p): Seat => ({
      wallet: p.wallet,
      name: p.me.name,
      look: lookWords(p.me.look),
      rank: p.me.rank,
      score: Math.floor(p.me.total + p.owed + p.saving),
      city: this.name,
      since: new Date(p.joinedAt).toISOString(),
    }));
    this.toldAt = Date.now();
    const telling = { run: this.run, n: ++this.tellings };
    this.telling = this.telling
      .then(() => within(TELL_LIMIT, this.env.DESK.get(this.env.DESK.idFromName('main')).seats(this.name, seats, telling) as Promise<Orders['out']>))
      .then((out) => this.orders({ out }))
      .catch(() => {});
  }

  /** From the Desk, after each exchange and each telling: these players' time in the city is over. With a reason it's a ban; with none their record was deleted, and their log-in with it */
  async orders({ out }: Orders) {
    for (const o of out) if (o.reason !== undefined) this.banned.set(o.wallet, { until: o.until ?? null, reason: o.reason });
    for (const p of [...this.players.values()]) {
      const o = out.find((x) => x.wallet === p.wallet);
      if (!o) continue;
      if (o.reason === undefined) this.loginOver(p.ws);
      else {
        // (it may have ended on its way here)
        const ban = this.heardBan(p.wallet);
        if (!ban) continue;
        this.ban(p.ws, ban.until, ban.reason);
      }
      this.leave(p);
    }
  }

  /* ---------- Player against player ---------- */

  private kd(p: Player): [number, number] {
    const f = this.pvp.all.get(String(p.id));
    return [f?.kills ?? 0, f?.deaths ?? 0];
  }
  private dead(p: Player) {
    return (this.pvp.all.get(String(p.id))?.dead ?? 0) > 0;
  }
  /** Everyone player `id` could hurt, where their screen has them */
  private others(id: number): { p: Player; stood: Stood; veh: VehBody | null }[] {
    const me = this.players.get(id);
    if (!me || indoors(me.pos)) return [];
    const now = this.sim.poseNow;
    const t = clamp(me.view, now - PVP.rewind, now);
    const out: { p: Player; stood: Stood; veh: VehBody | null }[] = [];
    for (const p of this.players.values()) {
      if (p === me || !p.track.length || now - p.track[p.track.length - 1].t > 1) continue;
      const s = trackAt(p.track, t, (a, b) => jumped(a, b, b.t - a.t, b.flags));
      if (!s || indoors(s) || indoors(p.pos) || !this.pvp.open(String(p.id), sheltered(s.flags))) continue;
      const mode = modeOf(s.flags);
      const veh = (mode === 'drive' || mode === 'fly' || mode === 'kart') && p.veh ? p.veh.k : null;
      out.push({ p, stood: s, veh });
    }
    return out;
  }
  /** The cars, bikes and karts left parked, for shots to stop on (cover.ts): not one put down this second, so nobody drops a wall in front of a shot */
  private cover(): Parked[] {
    const since = Date.now() - COVER_AFTER;
    return [...this.players.values()].flatMap((p) => (p.parkedAt < since ? p.parked : []));
  }
  /** The first player a shot meets: past the shooter themselves (the camera's behind them), and one they could see */
  private foe(id: string, from: THREE.Vector3, dir: THREE.Vector3, max: number) {
    const me = this.players.get(Number(id));
    if (!me || modeOf(me.flags) !== 'walk') return null;
    const past = Math.max(0, (me.pos.x - from.x) * dir.x + (me.pos.y + CHEST - from.y) * dir.y + (me.pos.z - from.z) * dir.z);
    let best: (ReturnType<typeof hitBody> & { id: string }) | null = null;
    for (const o of this.others(me.id)) {
      const h = hitBody(from, dir, best ? best.dist : max, o.stood, o.veh);
      if (h && h.dist >= past - 0.2) best = { ...h, id: String(o.p.id) };
    }
    if (!best) return null;
    const at = { x: from.x + dir.x * best.dist, y: from.y + dir.y * best.dist, z: from.z + dir.z * best.dist };
    const cover = this.cover();
    if (!clearShot(stand(me), at, (f, d, m) => rayParked(f, d, rayBoxes(f, d, m), cover))) return null;
    const gun = this.sim.players.get(id)?.weapon;
    // (from where they stand, not from the camera behind them)
    return gun ? { ...best, mult: landed(gun, best.zone, best.mult, best.dist - past) } : best;
  }
  /** A punch or a kick: the nearest player in front, inside the move's reach and arc */
  private swing(p: Player, id: MoveId) {
    const m = MOVES[id];
    this.pvp.fired(String(p.id));
    let best: { p: Player; stood: Stood } | null = null;
    let bd = m.reach + 0.25;
    for (const o of this.others(p.id)) {
      const dx = o.stood.x - p.pos.x;
      const dz = o.stood.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      const off = Math.atan2(dx, dz) - p.face;
      if (o.veh || d > bd || Math.abs(o.stood.y - p.pos.y) > 0.5) continue;
      if (d > 0.35 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > m.arc) continue;
      bd = d;
      best = o;
    }
    if (!best) return null;
    const s = best.stood;
    return this.wound(p.id, best.p.id, m.damage, ZONE.body, { x: s.x, y: s.y + CHEST, z: s.z }, { x: Math.sin(p.face), y: 0, z: Math.cos(p.face) }, null);
  }
  /** In a finishing move, either end of it */
  private held(id: number) {
    return this.holds.some((h) => h.by === id || h.to === id);
  }
  /** Behind somebody's back, and a hand over their mouth: neither moves nor fights until the neck goes or it's stopped */
  private finish(p: Player, to: number) {
    const me = String(p.id);
    if (modeOf(p.flags) !== 'walk' || p.flags & FLAG.air || !p.posAt || this.held(to) || !this.allow(p, 'finish', FINISH.every)) return;
    const o = this.others(p.id).find((q) => q.p.id === to);
    if (!o || o.veh || modeOf(o.p.flags) !== 'walk' || o.p.flags & FLAG.air) return;
    // (where his screen had them, and not gone far since; held where they are now)
    const now: Stood = { x: o.p.pos.x, y: o.p.pos.y, z: o.p.pos.z, face: o.p.face };
    const mine: Stood = { x: p.pos.x, y: p.pos.y, z: p.pos.z, face: p.face };
    if (!behind(mine, o.stood) || Math.hypot(now.x - o.stood.x, now.z - o.stood.z) > FINISH.lag || Math.abs(now.y - mine.y) > FINISH.step || !roomFor(mine, now)) return;
    this.pvp.fired(me);
    const [x, y, z] = v3(now);
    const face = r2(now.face);
    const g = graspAt({ x, y, z, face });
    o.p.pos.set(x, y, z);
    p.pos.set(g.x, g.y, g.z);
    o.p.face = p.face = face;
    for (const q of [p, o.p]) {
      q.speed = 0;
      const s = this.sim.players.get(String(q.id));
      if (s) s.input.fire = false;
    }
    this.holds.push({ by: p.id, to, left: FINISH.snap });
    this.pending.push(['n', p.id, to, x, y, z, face]);
  }
  /** The neck goes */
  private snap(h: { by: number; to: number }): NetEvent[] {
    this.holds = this.holds.filter((o) => o !== h);
    const v = this.players.get(h.to);
    if (!v) return [];
    return this.wound(h.by, h.to, PVP.hp, ZONE.head, { x: v.pos.x, y: v.pos.y + CHEST, z: v.pos.z }, { x: Math.sin(v.face), y: 0, z: Math.cos(v.face) }, 'neck');
  }
  /** Broken off, with `id` at one end of it: whoever's left is free */
  private loose(id: number): NetEvent[] {
    const gone = this.holds.filter((h) => h.by === id || h.to === id);
    this.holds = this.holds.filter((h) => !gone.includes(h));
    return gone.map((h) => ['u', h.by, h.to]);
  }
  /** Someone's hurt: what everyone's told of it */
  private wound(from: number, to: number, damage: number, zone: Zone, at: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, weapon: WeaponId | 'grenade' | 'neck' | null): NetEvent[] {
    const blast = weapon === 'grenade';
    const r = this.pvp.hurt(String(from), String(to), damage, blast);
    if (!r) return [];
    const neck = weapon === 'neck';
    const w = blast ? -2 : neck ? -3 : weapon ? WEAPON_IDS.indexOf(weapon as WeaponId) : -1;
    const out: NetEvent[] = [['w', from, to, Math.round(damage), zone, ...v3(at), ...v3(dir), Math.ceil(r.hp), w]];
    if (!r.killed) return out;
    out.push(...this.loose(to));
    out.push(['d', from, to, zone, ...v3(at), ...v3(dir), blast ? blastGore(damage, Math.random()) : gore(neck ? null : (weapon as WeaponId | null), zone, damage, Math.random()), w, r.streak]);
    const s = this.sim.players.get(String(to));
    if (s) {
      s.input.fire = false;
      this.sim.setArmed(String(to), false);
    }
    const killer = this.players.get(from);
    if (killer && from !== to) killer.owed += PVP.kill;
    const dead = this.players.get(to);
    if (killer && dead) this.news.push({ t: 'kill', at: Date.now(), by: { key: killer.key, name: killer.me.name }, to: { key: dead.key, name: dead.me.name } });
    const k = this.sim.players.get(String(from));
    if (k && from !== to) k.score += PVP.kill;
    return out;
  }
  /** A grenade thrown, from where the server has them, along their look */
  private throwNade(p: Player, d: [number, number, number]) {
    if (modeOf(p.flags) !== 'walk' || !p.posAt || indoors(p.pos) || !this.allow(p, 'nade', NADE.gap) || !this.pvp.throws(String(p.id))) return;
    const { p: at, v } = toss(p.pos, { x: d[0], y: d[1], z: d[2] });
    // (flown from the rounded numbers everyone's sent, so every browser's flies the same way)
    const a = v3(at);
    const b = v3(v);
    this.nadeId = (this.nadeId % 9999) + 1;
    this.nades.push({ id: this.nadeId, by: p.id, g: newGrenade({ x: a[0], y: a[1], z: a[2] }, { x: b[0], y: b[1], z: b[2] }) });
    this.pending.push(['g', this.nadeId, p.id, ...a, ...b]);
  }
  /** One goes off: everyone near it, the targets, and whoever threw it */
  private blast(by: number, id: number, at: { x: number; y: number; z: number }): NetEvent[] {
    const out: NetEvent[] = [['x', id, by, ...v3(at)]];
    // (behind a parked car, bike or kart is behind a wall)
    const cars = clearOf({ x: at.x, y: at.y + 0.12, z: at.z }, this.cover());
    const ray = (f: Stood | { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, m: number) => rayParked(f, d, rayBoxes(f, d, m), cars);
    const now = Date.now();
    for (const p of [...this.players.values()]) {
      if (!p.posAt || now - p.posAt > AWAY || indoors(p.pos) || !this.pvp.open(String(p.id), sheltered(p.flags))) continue;
      const dist = Math.hypot(p.pos.x - at.x, p.pos.y + heightOf(CHEST, lowOf(p.flags, p.speed)) - at.y, p.pos.z - at.z);
      if (dist >= BLAST.far) continue;
      const mode = modeOf(p.flags);
      const veh = (mode === 'drive' || mode === 'fly' || mode === 'kart') && p.veh ? VEH_BODY[p.veh.k].pass : 1;
      const dmg = blastDamage(dist) * exposed(at, stand(p), ray) * veh;
      if (dmg >= 1) out.push(...this.wound(by, p.id, dmg, ZONE.body, { x: p.pos.x, y: p.pos.y + CHEST, z: p.pos.z }, blastDir(at, p.pos), 'grenade'));
    }
    const s = this.sim.players.get(String(by));
    if (s) this.sim.blast(s, (t) => blastDamage(Math.hypot(t.x - at.x, t.y + (t.kind === 'dummy' ? CHEST : 0) - at.y, t.z - at.z)) * exposed(at, { x: t.x, y: t.kind === 'dummy' ? t.y : t.y - CHEST, z: t.z }, ray));
    return out;
  }
  /** Their wait's over: on their feet at a place nearby, their guns full */
  private revive(p: Player) {
    const id = String(p.id);
    const s = pickSpawn(SPAWNS, p.pos, [...this.players.values()].filter((o) => o !== p && o.posAt && !this.dead(o)).map((o) => o.pos), Math.random());
    p.pos.set(s.x, GROUND, s.z);
    p.track = [];
    p.veh = null;
    // (their last few messages from where they fell are still on the way: no snap-back for those)
    p.fixAt = Date.now() + 500;
    p.flags = 0;
    p.speed = 0;
    this.pvp.back(id);
    const sp = this.sim.players.get(id);
    if (sp?.geared) this.sim.equip(id, sp.weapon);
    send(p.ws, { t: 'spawn', x: r2(s.x), z: r2(s.z), yaw: r2(s.yaw) });
  }

  /* ---------- Messages ---------- */

  /** True at most once per `ms` for each kind of request */
  private allow(p: Player, kind: string, ms: number) {
    const now = Date.now();
    if ((p.next[kind] ?? 0) > now) return false;
    p.next[kind] = now + ms;
    return true;
  }
  /** Like allow(), but a request that comes too soon isn't lost: the latest one runs when the window ends */
  private soon(p: Player, kind: string, ms: number, run: () => void) {
    if (this.allow(p, kind, ms)) {
      delete p.later[kind];
      run();
    } else p.later[kind] = () => this.soon(p, kind, ms, run);
  }

  private onMessage(p: Player, m: ClientMsg) {
    // A late message from a connection that has already left (idle, joined again)
    if (this.players.get(p.id) !== p) return;
    const now = Date.now();
    if (now - p.msgWindow > 1000) {
      p.msgWindow = now;
      p.msgs = 0;
    }
    if (++p.msgs > 80) {
      p.ws.close(4002, 'Too many messages');
      return;
    }
    const id = String(p.id);
    // The dead can talk, and nothing else but wait (nor can the two in a finishing move)
    if ((this.dead(p) || this.held(p.id)) && ['equip', 'kit', 'swap', 'arm', 'reload', 'melee', 'nade', 'finish'].includes(m?.t)) return;
    switch (m?.t) {
      case 'in':
        this.input(p, m, now);
        break;
      case 'equip': {
        // Only at a store counter, and only guns this player's lifetime score has unlocked
        if (!COUNTERS.some((c) => Math.hypot(p.pos.x - c.x, p.pos.z - c.z) <= RACK_REACH) || !weaponUnlocked(m.w, p.me.total)) break;
        const changed = this.sim.players.get(id)?.weapon !== m.w;
        this.mods(id, m.m);
        // The loadout is picked at the counter too (the gun taken is in it)
        const kit = cleanKit(m.l);
        if (kit && kit.includes(m.w) && kit.every((w) => weaponUnlocked(w, p.me.total))) this.sim.setKit(id, kit);
        this.sim.equip(id, m.w as WeaponId);
        if (changed)
          this.soon(p, 'weapon', 300, () => {
            const w = this.sim.players.get(id)?.weapon;
            if (!w) return;
            this.broadcast({ t: 'info', p: this.info(p) }, p.id);
            p.profile.setWeapon(w).catch(() => {});
          });
        break;
      }
      case 'kit': {
        // The weapon slots, changed anywhere (the inventory's grid), and maybe a gun drawn from them; the first draw
        // (not geared up yet) gears up with it, full. Only guns this player's lifetime score has unlocked.
        const kit = cleanKit(m.l);
        const sp = this.sim.players.get(id);
        if (!sp || !kit || !kit.every((w) => weaponUnlocked(w, p.me.total)) || (m.w && !kit.includes(m.w)) || !this.allow(p, 'swap', 150)) break;
        this.mods(id, m.m);
        this.sim.setKit(id, kit);
        const changed = !!m.w && sp.weapon !== m.w;
        if (m.w) {
          if (!sp.geared) this.sim.equip(id, m.w);
          else if (changed) this.sim.swap(id, m.w);
          this.sim.setArmed(id, true);
        }
        if (changed)
          this.soon(p, 'weapon', 300, () => {
            const w = this.sim.players.get(id)?.weapon;
            if (!w) return;
            this.broadcast({ t: 'info', p: this.info(p) }, p.id);
            p.profile.setWeapon(w).catch(() => {});
          });
        break;
      }
      case 'swap':
        // Anywhere, but only between guns this player's lifetime score has unlocked (and in their loadout: the sim checks)
        if (!weaponUnlocked(m.w, p.me.total) || !this.allow(p, 'swap', 150)) break;
        this.mods(id, m.m);
        if (this.sim.swap(id, m.w as WeaponId))
          this.soon(p, 'weapon', 300, () => {
            const w = this.sim.players.get(id)?.weapon;
            if (!w) return;
            this.broadcast({ t: 'info', p: this.info(p) }, p.id);
            p.profile.setWeapon(w).catch(() => {});
          });
        break;
      case 'arm':
        this.sim.setArmed(id, m.on === true);
        break;
      case 'reload':
        this.sim.reload(id);
        break;
      case 'melee':
        // Fists on the street: a punch or a kick of the fight's moves, on foot, from where the server has them,
        // no faster than the quickest move comes round (a jab's start-up and active frames)
        if (!isStrike(m.m) || modeOf(p.flags) !== 'walk' || !this.allow(p, 'melee', MELEE_GAP)) break;
        if (this.sim.players.get(id)?.armed) break;
        {
          const hit = this.swing(p, m.m);
          if (hit) this.pending.push(...hit);
          else this.sim.melee(id, p.pos.x, p.pos.y, p.pos.z, p.face, m.m);
        }
        break;
      case 'nade':
        if (triple(m.d)) this.throwNade(p, m.d);
        break;
      case 'finish':
        if (Number.isInteger(m.id)) this.finish(p, m.id);
        break;
      case 'emote':
        if (EMOTES.some((e) => e.id === m.e) && this.allow(p, 'chat', 1200)) this.broadcast({ t: 'emote', id: p.id, e: m.e }, p.id);
        break;
      case 'say':
        if (Number.isInteger(m.i) && m.i >= 0 && m.i < PHRASES.length && this.allow(p, 'chat', 1200)) this.broadcast({ t: 'say', id: p.id, i: m.i }, p.id);
        break;
      case 'look':
        this.soon(p, 'look', 400, () => this.changed(p, p.profile.setLook(m.look) as Promise<OwnProfile>));
        break;
      case 'veh': {
        // Getting in or out: everyone else draws them in it (the latest of a burst, a few a second at most)
        const v = cleanVehicle(m.v);
        this.soon(p, 'veh', 250, () => {
          if (sameVehicle(v, p.veh)) return;
          p.veh = v;
          this.broadcast({ t: 'info', p: this.info(p) }, p.id);
        });
        break;
      }
      case 'parked': {
        // Their car, bike or kart left somewhere, moved or taken home: everyone else sees it there
        const v = cleanParked(m.v);
        this.soon(p, 'parked', 250, () => {
          if (JSON.stringify(v) === JSON.stringify(p.parked)) return;
          p.parked = v;
          p.parkedAt = Date.now();
          this.broadcast({ t: 'info', p: this.info(p) }, p.id);
        });
        break;
      }
      case 'skin':
        this.soon(p, 'skin', 400, () => this.changed(p, p.profile.setSkin(m.skin) as Promise<OwnProfile>));
        break;
      case 'rename':
        if (this.allow(p, 'rename', 2500)) this.changed(p, p.profile.rename() as Promise<OwnProfile>);
        break;
      case 'board':
        // (this city's latest kills first: the board you open has the one you just made)
        if (!isBoard(m.b) || !this.allow(p, `board-${m.b}`, 1000)) break;
        this.tell();
        (this.boards().read(m.b, p.key) as unknown as Promise<Board>).then((b) => send(p.ws, { t: 'board', ...b })).catch(() => {});
        break;
      case 'report': {
        // A name its player typed (a made-up one can't be bad): the owner hears of it, once from each of us
        const o = this.players.get(m.id);
        if (!o || o === p || !o.me.typed || !o.me.wallet || !this.allow(p, 'report', 1000)) break;
        this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('main'))
          .report(o.me.wallet, o.me.name, p.key)
          .catch(() => {});
        break;
      }
      case 'ping':
        send(p.ws, { t: 'pong', c: Number(m.c) || 0 });
        break;
    }
  }

  /** The Armoury's mods the browser says its guns carry (Dorras and the workbench live in its own save) */
  private mods(id: string, raw: unknown) {
    for (const [w, mods] of Object.entries(cleanMods(raw))) this.sim.setMods(id, w as WeaponId, mods);
  }

  private async changed(p: Player, next: Promise<OwnProfile>) {
    const was = p.me.name;
    try {
      p.me = await next;
    } catch {
      return;
    }
    const named = p.me.name !== was;
    if (named) this.news.push({ t: 'name', who: { key: p.key, name: p.me.name } });
    // (gone meanwhile: the others would have them back in the city)
    if (this.players.get(p.id) !== p) return;
    if (named) this.tellDesk();
    send(p.ws, { t: 'you', profile: p.me });
    this.broadcast({ t: 'info', p: this.info(p) }, p.id);
  }

  private input(p: Player, m: Extract<ClientMsg, { t: 'in' }>, now: number) {
    if (!triple(m.p) || !triple(m.o) || !triple(m.d) || !finite(m.f, m.k, m.s, m.fl, m.pt)) return;
    const [x, y, z] = m.p;
    if (!inWorld(x, y, z)) return;
    // Dead: they lie where they fell until they're placed (still here, though: not away, not idle). In a finishing move: held there
    if (this.dead(p) || this.held(p.id)) {
      p.posAt = now;
      return;
    }
    let fl = m.fl | 0;
    // In a home that's linked to an NFT: only its holder, whatever their page says. They stay where they were till it's
    // known, and the jump that brought them is kept for then
    const home = homeInside(x, z, y);
    if (home && (!p.posAt || home !== homeInside(p.pos.x, p.pos.z, p.pos.y)) && this.linked(home)) {
      if (fl & FLAG.warp) p.into = home;
      const pass = this.links === 'unreadable' ? 'out' : p.pass(home, p.me.wallet ?? null);
      if (pass === 'wait') return;
      if (pass === 'out') {
        p.into = null;
        if (now - p.fixAt > 500) {
          p.fixAt = now;
          // (nowhere yet, as when he joins: out on its path)
          const out = goingOut(deedDoor(OUT + home)!);
          send(p.ws, { t: 'fix', p: p.posAt ? v3(p.pos) : [out.x, out.y, out.z] });
        }
        return;
      }
      if (p.into === home) fl |= FLAG.warp;
    }
    p.into = null;
    p.view = finite(m.rt) ? m.rt! : this.sim.poseNow;
    // Faster than anyone can go the way they say they're moving: put them back where they were.
    // A jump (fast travel, the end of a ride or a race) is let through, once a second at most.
    if (p.posAt && now - p.posAt < AWAY && !moveOk(p.pos, { x, z }, (now - p.posAt) / 1000, fl)) {
      if (fl & FLAG.warp && now - p.warpAt > WARP_GAP) p.warpAt = now;
      else {
        if (now - p.fixAt > 500) {
          p.fixAt = now;
          send(p.ws, { t: 'fix', p: v3(p.pos) });
        }
        return;
      }
    }
    // (their protection counts from here, not from the loading screen they joined behind)
    if (!p.posAt) this.pvp.back(String(p.id));
    // The homes' office and everybody's home: nobody in out of a fight
    const [was, is] = [!!p.posAt && indoors(p.pos), indoors({ x, y, z })];
    if (is && !was && !this.pvp.mayHide(String(p.id))) {
      if (now - p.fixAt > 500) {
        p.fixAt = now;
        send(p.ws, { t: 'fix', p: v3(p.pos) });
      }
      return;
    }
    // Out of there or a home, a moment's protection: nobody waits at the door for them, their gun still away
    p.pos.set(x, y, z);
    if (was && !is) this.pvp.cameOut(String(p.id));
    this.sim.stow(String(p.id), is);
    p.posAt = now;
    p.face = m.f;
    p.pitch = clamp(m.k, -1.5, 1.5);
    p.speed = clamp(m.s, 0, SPEEDS[modeOf(fl)]);
    p.flags = fl & ~FLAG.warp;
    // The shot ray starts at the player's camera, which can't be far from them
    this.origin.set(...m.o);
    this.dir.set(...m.d);
    const fair = this.origin.distanceTo(p.pos) <= SHOT_REACH && this.dir.lengthSq() > 0.25;
    this.sim.setInput(String(p.id), {
      fire: fair && (p.flags & FLAG.fire) !== 0,
      aim: (p.flags & FLAG.aim) !== 0,
      assist: (p.flags & FLAG.assist) !== 0,
      origin: this.origin,
      dir: this.dir.normalize(),
      view: m.pt,
      // Moving and jumping open the cone (gunfeel.ts): the speed they say, within their mode's top speed
      move: p.speed,
      air: (p.flags & FLAG.air) !== 0,
    });
  }

  private linked(home: string) {
    return this.links === 'unreadable' ? !!deedDoor(OUT + home) : this.links.has(home);
  }
  private async theirs(home: string, wallet: string) {
    const deed = this.links === 'unreadable' ? undefined : this.links.get(home);
    return !!deed && !!this.env.DEEDS && (await this.env.DEEDS.get(this.env.DEEDS.idFromName('main')).holds(deed, wallet));
  }

  /* ---------- The game loop ---------- */

  private start() {
    if (this.loop) return;
    this.last = Date.now();
    this.loop = setInterval(() => this.step(), 1000 / LOOP_HZ);
  }

  private step() {
    const now = Date.now();
    for (const p of this.players.values()) {
      if (now - p.posAt > INPUT_STALE) {
        const s = this.sim.players.get(String(p.id));
        if (s) s.input.fire = false;
      }
      for (const kind in p.later) if ((p.next[kind] ?? 0) <= now) p.later[kind]();
    }
    const dt = Math.min(0.25, (now - this.last) / 1000);
    this.sim.advance(dt);
    this.last = now;
    const out: NetEvent[] = this.pending.splice(0);
    for (const id of this.pvp.step(dt)) {
      const p = this.players.get(Number(id));
      if (!p) continue;
      this.revive(p);
      out.push(['b', p.id]);
    }
    for (const h of [...this.holds]) if ((h.left -= dt) <= 0 && this.holds.includes(h)) out.push(...this.snap(h));
    if (this.nades.length) this.world.cars = this.cover();
    for (const n of this.nades.filter((o) => flyGrenade(o.g, dt, this.world))) {
      this.nades.splice(this.nades.indexOf(n), 1);
      out.push(...this.blast(n.by, n.id, n.g.p));
    }
    for (const e of this.sim.drain()) {
      if (e.type === 'wound') {
        out.push(...this.wound(Number(e.player), Number(e.foe), e.damage, e.zone, e.at, e.dir, e.weapon));
        continue;
      }
      if (e.type === 'shot' && e.pellet === 0) this.pvp.fired(e.player);
      const n = this.toNet(e);
      if (n) out.push(n);
    }
    if (out.length) this.broadcastRaw(JSON.stringify({ t: 'ev', e: out }));
    if (++this.frame % (LOOP_HZ / SNAP_HZ) === 0) this.snapshot(now);
    if (now - this.reportedAt >= REPORT_EVERY) this.report();
    if (now - this.toldAt >= TELL_EVERY) this.tellDesk();
    if (now - this.flushAt > 5000) {
      this.flushAt = now;
      for (const p of this.players.values()) this.save(p);
      this.tell();
    }
    for (const p of this.players.values()) {
      if (now - Math.max(p.posAt, p.joinedAt) > IDLE_KICK) {
        p.ws.close(4003, 'Idle');
        this.leave(p);
      }
    }
  }

  private toNet(e: SimEvent): NetEvent | null {
    const pid = 'player' in e ? Number(e.player) : 0;
    const p = this.players.get(pid);
    switch (e.type) {
      case 'shot':
        return ['s', pid, ...v3(e.from), ...v3(e.to), e.foe ? -2 : (e.target ?? -1), WEAPON_IDS.indexOf(e.weapon), e.pellet];
      case 'hit':
        if (p) p.owed += POINTS.hit;
        return ['h', pid, e.target, e.damage, ...v3(e.at), e.hp];
      case 'takedown':
        if (p) p.owed += e.points;
        return ['k', pid, e.target, ...v3(e.at), e.points, e.streak];
      case 'respawn':
        return ['r', e.target];
      case 'empty':
        return ['e', pid];
      case 'reload':
        // (a shell in goes without saying: the snapshots carry the magazine)
        return e.phase === 'shell' ? null : ['l', pid, e.phase === 'done' || e.phase === 'stop' ? 1 : 0];
      case 'armed':
        return ['a', pid, e.on ? 1 : 0];
      default:
        return null;
    }
  }

  private snapshot(now: number) {
    const rows: SnapRow[] = [];
    const pt = Math.round(this.sim.poseNow * 1000) / 1000;
    for (const p of this.players.values()) {
      if (!p.posAt || now - p.posAt > AWAY) continue;
      const s = this.sim.players.get(String(p.id));
      const f = this.pvp.all.get(String(p.id));
      const flags =
        (p.flags & ~(FLAG.armed | FLAG.reload | FLAG.dead | FLAG.safe)) | (s?.armed ? FLAG.armed : 0) | (s && s.reload > 0 ? FLAG.reload : 0) | (f && f.dead > 0 ? FLAG.dead : 0) | (f && f.safe > 0 ? FLAG.safe : 0);
      const row: SnapRow = [p.id, r2(p.pos.x), r2(p.pos.y), r2(p.pos.z), r2(p.face), r2(p.pitch), r2(p.speed), flags];
      rows.push(row);
      // (kept as sent: a shot at them is taken where the shooter's screen drew them between these)
      p.track.push({ t: pt, x: row[1], y: row[2], z: row[3], face: row[4], flags, low: lowOf(flags, row[6]) });
      if (p.track.length > SNAP_HZ) p.track.shift();
    }
    const tg: TargetRow[] = this.sim.targets.map((t) => [t.id, t.hp, t.down > 0 ? 1 : 0]);
    // The shared part once; each player gets their own ammo and score on the end
    const head = `{"t":"snap","pt":${pt},"p":${JSON.stringify(rows)},"tg":${JSON.stringify(tg)},"me":`;
    for (const p of this.players.values()) {
      const s = this.sim.players.get(String(p.id));
      if (!s) continue;
      const f = this.pvp.all.get(String(p.id));
      try {
        p.ws.send(`${head}${JSON.stringify([s.mag, s.reserve, s.reload > 0 ? 1 : 0, s.score, s.streak, s.armed ? 1 : 0, WEAPON_IDS.indexOf(s.weapon), Math.ceil(f?.hp ?? PVP.hp), r2(f?.dead ?? 0), f?.nades ?? 0, r2(f?.safe ?? 0)])}}`);
      } catch {
        /* closing */
      }
    }
  }

  private boards() {
    return this.env.BOARDS.get(this.env.BOARDS.idFromName('main'));
  }
  /** The leaderboards hear what's happened here; what they didn't get goes again with the next */
  private tell() {
    if (!this.news.length) return;
    const n = this.news;
    this.news = [];
    this.boards()
      .record(n)
      .catch(() => (this.news = [...n, ...this.news].slice(-2000)));
  }

  /** Bank a player's points in their profile; tell them (and everyone, if their rank went up) */
  private save(p: Player) {
    if (p.owed <= 0) return;
    const n = p.owed;
    p.owed = 0;
    p.saving += n;
    (p.profile.addScore(n) as Promise<OwnProfile>)
      .then((me) => {
        const ranked = me.rank !== p.me.rank;
        p.saving -= n;
        p.me = me;
        send(p.ws, { t: 'you', profile: me });
        // (nobody hears of somebody who has gone: their browsers would put them back in the city)
        if (ranked && this.players.get(p.id) === p) this.broadcast({ t: 'info', p: this.info(p) }, p.id);
      })
      .catch(() => {
        p.saving -= n;
        p.owed += n;
      });
  }

  private broadcast(msg: ServerMsg, except = 0) {
    this.broadcastRaw(JSON.stringify(msg), except);
  }
  private broadcastRaw(s: string, except = 0) {
    for (const p of this.players.values()) {
      if (p.id === except) continue;
      try {
        p.ws.send(s);
      } catch {
        /* closing */
      }
    }
  }
}

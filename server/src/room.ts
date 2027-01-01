/*
 * A city: up to 16 players in one Durable Object.
 *
 * - Runs the shared combat rules (combat-sim.ts) at 60 Hz: it decides every
 *   hit on the dummies and drones, ammo, reloads, scores and streaks.
 * - Checks movement (speed for the way they're getting about, world bounds;
 *   a jump such as fast travel at most once a second) and snaps impossible
 *   moves back; checks shots start near the shooter and gear-ups happen at a
 *   gun store's counter (the Armoury's, Trench Arms' hatch).
 * - Sends everyone's positions 15 times a second, combat events as they
 *   happen, emotes and fixed phrases (rate-limited; nothing typed).
 * - Saves points to each player's Profile every few seconds.
 * - Lets in only players logged in with a wallet, and not those the Desk
 *   (desk.ts) says are banned; tells it who is here, and puts out whoever it
 *   says to. Nobody is ever sent anybody else's wallet.
 *
 * Players who stop sending controls (not walking, tab hidden) drop out of the
 * snapshots after 3 s and come back wherever they reappear; after 90 s silent
 * they're disconnected.
 */
import { DurableObject } from 'cloudflare:workers';
import * as THREE from 'three';
import { POINTS, WEAPON_IDS, createSim, weaponUnlocked, type SimEvent, type WeaponId } from '../../src/scripts/city3d/combat-sim';
import { MOVES, type MoveId } from '../../src/scripts/city3d/fight-moves';
import { EMOTES, PHRASES } from '../../src/scripts/net/chat';
import {
  FLAG,
  GROUND,
  PROTOCOL,
  RACK_REACH,
  ROOM_SIZE,
  SHOT_REACH,
  SNAP_HZ,
  SPEEDS,
  WARP_GAP,
  cleanKit,
  cleanMods,
  cleanVehicle,
  sameVehicle,
  inWorld,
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
  type Vehicle,
} from '../../src/scripts/net/protocol';
import { deskLink, lookWords, type Orders, type Seat } from './desk-rules';
import type { Env } from './index';
import type { Profile } from './profile';
import type { MayJoin } from './desk';
import { walletKey } from './keys';
import { walls, type Walls } from './walls';
import { within } from './within';

const LOOP_HZ = 30;
/** Silent this long: left out of snapshots, and free to reappear anywhere */
const AWAY = 3000;
/** No controls for this long (hidden tab, rejected move): the trigger is let go */
const INPUT_STALE = 250;
const IDLE_KICK = 90_000;
/** The Desk takes a room silent for 60 s as empty */
const TELL_EVERY = 20_000;
/** How long telling the Desk may take, before the next telling goes without it */
const TELL_LIMIT = 10_000;
/** How long a join waits for the Desk, which itself waits 2 seconds at most for the records */
const ASK_LIMIT = 3000;
/** Fists: a punch or a kick of the fight's moves (not the dodge), and the shortest gap between two (ms: a jab's start-up and active frames) */
const isStrike = (m: unknown): m is MoveId => typeof m === 'string' && m in MOVES && MOVES[m as MoveId].kind !== 'dodge';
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
  /** What they're in (their car, bike, kart, aircraft or the hire boat), for everyone else to draw */
  veh: Vehicle | null;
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
const triple = (v: unknown): v is [number, number, number] => Array.isArray(v) && v.length === 3 && finite(...v);

export class Room extends DurableObject<Env> {
  private name = 'City 1';
  private players = new Map<number, Player>();
  /** The last number given out. They only go up, so that a number means one player for as long as the city is open */
  private lastId = 0;
  /** The bans this city has heard of, for when the Desk doesn't answer */
  private banned = new Map<string, { until: number | null; reason: string }>();
  /** The city's walls and the gun stores' counters, loaded before anyone connects (walls.ts) */
  private walls!: Walls;
  private sim = createSim({ ground: GROUND, rayWorld: (from, dir, max) => this.walls.ray(from, dir, max) });
  private loop: ReturnType<typeof setInterval> | null = null;
  private last = 0;
  private frame = 0;
  private flushAt = 0;
  /** When the Desk was last told who is here, and the telling itself (in order) */
  private toldAt = 0;
  private telling: Promise<unknown> = Promise.resolve();
  /** Numbers the tellings, as one that was given up may still land after a newer one */
  private run = crypto.randomUUID();
  private tellings = 0;
  private origin = new THREE.Vector3();
  private dir = new THREE.Vector3();

  async fetch(req: Request) {
    this.name = req.headers.get('X-Room') ?? this.name;
    this.walls = await walls();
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
    return { id: p.id, name: p.me.name, look: p.me.look, skin: p.me.skin, rank: p.me.rank, weapon, veh: p.veh };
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
      send(ws, { t: 'error', m: 'Reload the page to get the latest version.' });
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
    const me = (await profile.open(wallet)) as OwnProfile;
    // The log-in may have ended while the profile loaded
    if (!(await accounts.still(msg.auth, wallet))) return this.loginOver(ws);
    if (ws.readyState !== 1) return null;
    // A ban may have reached the city meanwhile (sent for their other tab)
    const ban = this.heardBan(wallet);
    if (ban) return this.ban(ws, ban.until, ban.reason);
    // Checked again: someone (or this same person in another tab) may have joined meanwhile
    if (!this.makeRoom(ws, key)) return null;
    const id = ++this.lastId;
    const now = Date.now();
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
      owed: 0,
      saving: 0,
      next: {},
      later: {},
      msgs: 0,
      msgWindow: now,
      fixAt: 0,
      warpAt: 0,
      veh: null,
    };
    this.players.set(id, p);
    // They carry the gun they picked last time once they gear up again
    this.sim.addPlayer(String(id)).weapon = me.weapon;
    send(ws, { t: 'welcome', you: id, room: this.name, profile: me, players: [...this.players.values()].filter((o) => o !== p).map((o) => this.info(o)), pt: this.sim.poseNow });
    this.broadcast({ t: 'join', p: this.info(p) }, id);
    this.report();
    this.tellDesk();
    this.start();
    return p;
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

  private leave(p: Player) {
    if (this.players.get(p.id) !== p) return;
    // Once more with them, for the score they leave with
    this.tellDesk();
    this.players.delete(p.id);
    this.tellDesk();
    this.sim.removePlayer(String(p.id));
    this.broadcast({ t: 'leave', id: p.id });
    this.save(p);
    this.report();
    if (!this.players.size && this.loop) {
      clearInterval(this.loop);
      this.loop = null;
    }
  }

  private report() {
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
    switch (m?.t) {
      case 'in':
        this.input(p, m, now);
        break;
      case 'equip': {
        // Only at a store counter, and only guns this player's lifetime score has unlocked
        if (!this.walls.counters.some((c) => Math.hypot(p.pos.x - c.x, p.pos.z - c.z) <= RACK_REACH) || !weaponUnlocked(m.w, p.me.total)) break;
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
        this.sim.melee(id, p.pos.x, p.pos.y, p.pos.z, p.face, m.m);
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
      case 'skin':
        this.soon(p, 'skin', 400, () => this.changed(p, p.profile.setSkin(m.skin) as Promise<OwnProfile>));
        break;
      case 'rename':
        if (this.allow(p, 'rename', 2500)) this.changed(p, p.profile.rename() as Promise<OwnProfile>);
        break;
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
    try {
      p.me = await next;
    } catch {
      return;
    }
    send(p.ws, { t: 'you', profile: p.me });
    this.broadcast({ t: 'info', p: this.info(p) }, p.id);
  }

  private input(p: Player, m: Extract<ClientMsg, { t: 'in' }>, now: number) {
    if (!triple(m.p) || !triple(m.o) || !triple(m.d) || !finite(m.f, m.k, m.s, m.fl, m.pt)) return;
    const [x, y, z] = m.p;
    if (!inWorld(x, y, z)) return;
    const fl = m.fl | 0;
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
    p.pos.set(x, y, z);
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
    this.sim.advance((now - this.last) / 1000);
    this.last = now;
    const out: NetEvent[] = [];
    for (const e of this.sim.drain()) {
      const n = this.toNet(e);
      if (n) out.push(n);
    }
    if (out.length) this.broadcastRaw(JSON.stringify({ t: 'ev', e: out }));
    if (++this.frame % (LOOP_HZ / SNAP_HZ) === 0) this.snapshot(now);
    if (now - this.toldAt >= TELL_EVERY) this.tellDesk();
    if (now - this.flushAt > 5000) {
      this.flushAt = now;
      for (const p of this.players.values()) this.save(p);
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
        return ['s', pid, ...v3(e.from), ...v3(e.to), e.target ?? -1, WEAPON_IDS.indexOf(e.weapon), e.pellet];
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
    for (const p of this.players.values()) {
      if (!p.posAt || now - p.posAt > AWAY) continue;
      const s = this.sim.players.get(String(p.id));
      const flags = (p.flags & ~(FLAG.armed | FLAG.reload)) | (s?.armed ? FLAG.armed : 0) | (s && s.reload > 0 ? FLAG.reload : 0);
      rows.push([p.id, r2(p.pos.x), r2(p.pos.y), r2(p.pos.z), r2(p.face), r2(p.pitch), r2(p.speed), flags]);
    }
    const tg: TargetRow[] = this.sim.targets.map((t) => [t.id, t.hp, t.down > 0 ? 1 : 0]);
    // The shared part once; each player gets their own ammo and score on the end
    const head = `{"t":"snap","pt":${Math.round(this.sim.poseNow * 1000) / 1000},"p":${JSON.stringify(rows)},"tg":${JSON.stringify(tg)},"me":`;
    for (const p of this.players.values()) {
      const s = this.sim.players.get(String(p.id));
      if (!s) continue;
      try {
        p.ws.send(`${head}${JSON.stringify([s.mag, s.reserve, s.reload > 0 ? 1 : 0, s.score, s.streak, s.armed ? 1 : 0, WEAPON_IDS.indexOf(s.weapon)])}}`);
      } catch {
        /* closing */
      }
    }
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
        if (ranked) this.broadcast({ t: 'info', p: this.info(p) }, p.id);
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

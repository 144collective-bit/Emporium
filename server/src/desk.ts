/*
 * The Desk: one for the whole game, and the only part of it that talks to the
 * game's records (a database). While anyone logged in is online it makes one
 * exchange about every 30 seconds: it says who is online, who has left and
 * which wipes are done, and hears who is banned and which players' records to
 * wipe here. With nobody online and nothing queued it does nothing at all.
 *
 * The records may be down or slow without stopping play: the last bans hold,
 * and what is queued is kept in this object's storage until it gets through.
 * Without all its settings (RECORDS_URL, RECORDS_PUBLIC_KEY, RECORDS_KEY)
 * there is no exchange and no bans. The rules are in desk-rules.ts.
 *
 * What goes wrong is logged by its kind alone: never a wallet, a name, the key
 * or an answer.
 */
import { DurableObject } from 'cloudflare:workers';
import { addLeft, banFor, cleanSeat, deskLink, isOld, nextExchange, readAnswer, rosterOf, saidOf, scramble, type Answer, type Ban, type Erasure, type Orders, type RoomSeats, type Roster, type Said, type Seat, type Telling } from './desk-rules';
import type { Env } from './index';
import { within } from './within';

/** The copy of the bans is refreshed before somebody joins if it's older than this */
const FRESH = 30_000;
/** How long a join waits for that, at most */
const JOIN_WAIT = 2000;
/** After a try that failed, joins go by the old copy this long before they try again */
const RETRY_GAP = 5000;
/** How long the records, or another object here, may take */
const LIMIT = 10_000;
/** Wipes done after one exchange; the rest follow */
const WIPES = 25;

export type MayJoin = { ok: true } | { ok: false; until: number | null; reason: string };

/** Whether it worked, in time */
const worked = (p: Promise<unknown>) =>
  within(LIMIT, p).then(
    () => true,
    () => false
  );

export class Desk extends DurableObject<Env> {
  private link = deskLink(this.env);
  // Everything from here to `stuck` is in storage too, and outlives this object
  private rooms = new Map<string, RoomSeats>();
  private left: Seat[] = [];
  private erase: Erasure[] = [];
  private salt = '';
  private bans: Ban[] = [];
  /** When the last exchange that worked was made */
  private heard = 0;
  private tried = 0;
  private fails = 0;
  private stuck = 0;
  /** When the timer goes off, or null if it isn't set */
  private due: number | null = null;
  /** The last telling taken from each room, emptied since or not */
  private told = new Map<string, Telling>();
  /** The exchange under way, if any: there's only ever one */
  private asking: Promise<void> | null = null;
  /** What the last answers asked for, being done */
  private acting: Promise<void> = Promise.resolve();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const s = ctx.storage;
      const [rooms, queue, known, pace, due] = await Promise.all([
        s.list<RoomSeats>({ prefix: 'room:' }),
        s.get<{ left: Seat[]; erase: Erasure[] }>('queue'),
        s.get<{ salt: string; bans: Ban[] }>('known'),
        s.get<{ heard: number; tried: number; fails: number; stuck: number }>('pace'),
        s.getAlarm(),
      ]);
      for (const [k, r] of rooms) this.rooms.set(k.slice('room:'.length), r);
      Object.assign(this, queue, known, pace);
      this.due = due;
    });
  }

  /**
   * Who is in a room now (from the room: as it changes, and every 20 seconds). Hands back who of them is banned, by
   * the bans held here: the room puts them out (`Room.orders()`), whether the records can be reached or not. A telling
   * that lands after a newer one is passed over.
   */
  async seats(room: string, list: Seat[], telling?: Telling): Promise<Orders['out']> {
    if (!this.link) return [];
    if (telling) {
      const last = this.told.get(room);
      if (last?.run === telling.run && last.n >= telling.n) return [];
      this.told.set(room, telling);
    }
    const seats = list.map(cleanSeat).filter((s) => s !== null);
    const here = new Set(seats.map((s) => s.wallet));
    const gone = (this.rooms.get(room)?.seats ?? []).filter((s) => !here.has(s.wallet) && !isOld(this.erase, s));
    // Somebody was joining as their record was wiped, and may have a profile again: it's done once more
    const again = this.erase.filter((e) => seats.some((s) => s.wallet === e.wallet && isOld([e], s)));
    for (const e of again) e.at = null;
    const writes: Promise<unknown>[] = [];
    if (seats.length) {
      this.rooms.set(room, { at: Date.now(), seats });
      writes.push(this.ctx.storage.put(`room:${room}`, this.rooms.get(room)));
    } else if (this.rooms.delete(room)) writes.push(this.ctx.storage.delete(`room:${room}`));
    if (gone.length) this.left = addLeft(this.left, gone);
    if (gone.length || again.length) writes.push(this.keepQueue());
    // (not written down, it's told again in 20 seconds; whoever is banned is named all the same)
    const kept = Promise.all([...writes, this.plan()]).catch(() => console.warn('desk: who is in a city was not written down'));
    const out = await this.bannedOf(seats);
    await kept;
    return out;
  }

  /** Whether a wallet may play online, by a copy of the bans at most 30 seconds old if the records can be reached */
  async mayJoin(wallet: string): Promise<MayJoin> {
    if (!this.link) return { ok: true };
    const now = Date.now();
    if (now - this.heard > FRESH && (this.asking || now - this.tried >= RETRY_GAP)) await within(JOIN_WAIT, this.ask()).catch(() => {});
    const ban = this.bans.length ? banFor(this.bans, await scramble(this.salt, wallet), Date.now()) : null;
    return ban ? { ok: false, until: ban.until, reason: ban.reason } : { ok: true };
  }

  async alarm() {
    this.due = null;
    const now = Date.now();
    const next = this.next(now);
    if (next !== null && next <= now) {
      await this.ask();
      await this.acting;
    }
    await this.plan();
  }

  /* ---------- The timer ---------- */

  private next(now: number) {
    return this.link ? nextExchange(this.roster(), now) : null;
  }
  private roster(): Roster {
    return { rooms: this.rooms, left: this.left, erase: this.erase, tried: this.tried, fails: this.fails, stuck: this.stuck };
  }

  /** Sets the timer for the next exchange, or clears it. One set too early stays: it finds nothing due, and is set again */
  private async plan() {
    const next = this.next(Date.now());
    if (next === null ? this.due === null : this.due !== null && this.due <= next) return;
    this.due = next;
    await (next === null ? this.ctx.storage.deleteAlarm() : this.ctx.storage.setAlarm(next));
  }

  private keepQueue() {
    return this.ctx.storage.put('queue', { left: this.left, erase: this.erase });
  }
  private keepPace() {
    return this.ctx.storage.put('pace', { heard: this.heard, tried: this.tried, fails: this.fails, stuck: this.stuck });
  }

  /* ---------- The exchange ---------- */

  /** Makes an exchange, or waits for the one under way */
  private ask() {
    return (this.asking ??= this.exchange().finally(() => (this.asking = null)));
  }

  private async exchange() {
    const now = Date.now();
    await this.emptySilent(now);
    const said = saidOf(this.roster(), now);
    const sent = new Set(said.left);
    const carried = new Set(said.erased);
    this.tried = now;
    const answer = await this.send(said);
    if (typeof answer === 'string') {
      this.fails++;
      console.warn(`records: ${answer}`);
      await Promise.all([this.keepPace(), this.plan()]);
      return;
    }
    this.fails = 0;
    this.heard = now;
    const writes: Promise<unknown>[] = [];
    // (one that has to be done again since isn't finished with)
    const erase = this.erase.filter((e) => !(carried.has(e.id) && e.at !== null));
    const known = new Set(erase.map((e) => e.id));
    for (const e of answer.erase) if (!known.has(e.id)) erase.push({ ...e, at: null });
    if (sent.size || carried.size || erase.length !== this.erase.length) {
      this.left = this.left.filter((s) => !sent.has(s));
      this.erase = erase;
      writes.push(this.keepQueue());
    }
    if (answer.salt !== this.salt || JSON.stringify(answer.bans) !== JSON.stringify(this.bans)) {
      this.salt = answer.salt;
      this.bans = answer.bans;
      writes.push(this.ctx.storage.put('known', { salt: this.salt, bans: this.bans }));
    }
    await Promise.all([...writes, this.keepPace(), this.plan()]);
    // Not waited for here: whoever is joining needs only the bans
    this.acting = this.acting.then(() => this.act()).catch(() => console.warn('records: orders not finished'));
  }

  /** The records' answer, or what went wrong */
  private async send(said: Said): Promise<Answer | string> {
    const { url, publicKey, key } = this.link!;
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), LIMIT);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { apikey: publicKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_key: key, p_said: said }),
        // (the key goes nowhere else)
        redirect: 'manual',
        signal: stop.signal,
      });
      if (!res.ok) {
        await res.body?.cancel();
        return `refused (${res.status})`;
      }
      return readAnswer(await res.json().catch(() => null)) ?? (stop.signal.aborted ? 'timed out' : 'not the expected answer');
    } catch {
      return stop.signal.aborted ? 'timed out' : 'no answer';
    } finally {
      clearTimeout(timer);
    }
  }

  /** Rooms that have gone silent are empty, and their players have left */
  private async emptySilent(now: number) {
    const open = new Set(this.openRooms(now));
    const silent = [...this.rooms.keys()].filter((r) => !open.has(r));
    if (!silent.length) return;
    this.left = addLeft(this.left, rosterOf(this.rooms, now).left.filter((s) => !isOld(this.erase, s)));
    for (const r of silent) this.rooms.delete(r);
    await Promise.all([this.keepQueue(), ...silent.map((r) => this.ctx.storage.delete(`room:${r}`))]);
  }
  private openRooms(now: number) {
    return [...this.rooms].filter(([, r]) => rosterOf(new Map([['', r]]), now).online.length).map(([name]) => name);
  }

  /* ---------- What the records asked for ---------- */

  /**
   * Puts banned players out of their cities, and wipes records: the wallet's
   * log-ins end, it's put out wherever it is, and only then does all that's
   * kept of it go (accounts.ts `erase()`, as for a player who deletes their
   * own), so that a city can't write to it again. A wipe is done once all
   * three have worked, and is tried again from the start until then.
   */
  private async act() {
    const todo = this.erase.filter((e) => e.at === null).slice(0, WIPES);
    const accounts = this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('main'));
    const ended = await Promise.all(todo.map((e) => worked(accounts.forget(e.wallet))));
    const out = todo.filter((_, i) => ended[i]).map((e) => ({ wallet: e.wallet }));
    const told = await Promise.all(this.openRooms(Date.now()).map(async (room) => worked(this.env.ROOMS.get(this.env.ROOMS.idFromName(room)).orders({ out: [...out, ...(await this.bannedOf(this.rooms.get(room)?.seats ?? []))] }))));
    const wiped = await Promise.all(todo.map(async (e, i) => ended[i] && told.every(Boolean) && worked(accounts.erase(e.wallet))));
    if (!todo.length) return;
    const now = Date.now();
    todo.forEach((e, i) => wiped[i] && (e.at = now));
    const stuck = wiped.every(Boolean) ? 0 : this.stuck + 1;
    if (stuck) console.warn('records: a wipe failed');
    this.stuck = stuck;
    // What is queued from before goes too, or the record would come back
    this.left = this.left.filter((s) => !isOld(this.erase, s));
    await Promise.all([this.keepQueue(), this.keepPace(), this.plan()]);
  }

  private async bannedOf(seats: Seat[]): Promise<Orders['out']> {
    if (!this.bans.length) return [];
    const now = Date.now();
    const bans = await Promise.all(seats.map(async (s) => ({ s, ban: banFor(this.bans, await scramble(this.salt, s.wallet), now) })));
    return bans.flatMap(({ s, ban }) => (ban ? [{ wallet: s.wallet, until: ban.until, reason: ban.reason }] : []));
  }
}

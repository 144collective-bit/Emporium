/*
 * The Desk's rules (desk.ts): what the game server says to its records and
 * when, and how it reads what comes back. Every time is passed in, and nothing
 * here is Cloudflare's, so tests/desk.test.ts runs it all in Node.
 */
import { isAddress } from '../../src/scripts/net/auth';
import type { Look } from '../../src/scripts/net/profile-data';
import { sha256 } from './keys';

/** A logged-in player in a city, as the records keep them (`since`: ISO text) */
export interface Seat {
  wallet: string;
  name: string;
  look: string[];
  rank: string;
  score: number;
  city: string;
  since: string;
}
/** What a room last said, and when */
export interface RoomSeats {
  at: number;
  seats: Seat[];
}
/** Which telling of a room's this is: `n` rises by one each time, and starts again with a new `run` when the room does */
export interface Telling {
  run: string;
  n: number;
}
/** A ban in force on a scrambled wallet; `until` null: for good */
export interface Ban {
  h: string;
  until: number | null;
  reason: string;
}
/** A player's record to wipe here; `at`: when it was done, or null while it isn't */
export interface Erasure {
  id: string;
  wallet: string;
  at: number | null;
}
/** What a room is told: who to put out, with their ban if that's why */
export interface Orders {
  out: { wallet: string; until?: number | null; reason?: string }[];
}
export interface Said {
  online: Seat[];
  left: Seat[];
  erased: string[];
}
export interface Answer {
  salt: string;
  bans: Ban[];
  erase: { id: string; wallet: string }[];
}
/** All the next exchange depends on */
export interface Roster {
  rooms: Map<string, RoomSeats>;
  /** Players who left, until an exchange has said so */
  left: Seat[];
  erase: Erasure[];
  /** When an exchange was last tried, and how many have failed in a row */
  tried: number;
  fails: number;
  /** How many times in a row a wipe has failed */
  stuck: number;
}

/** A room silent this long is empty (it speaks every 20 seconds while anyone logged in is there) */
const SILENT = 60_000;
/** The most lines and wipes one exchange may hold: over 2,000 of either is refused whole */
export const LINES_MAX = 2000;
export const ERASED_MAX = 2000;
/** The most of those lines for players online, so that the ones who left always have some */
const ONLINE_MAX = 1500;
/** The most players kept waiting in `left` through a long outage; the oldest go first */
export const LEFT_MAX = 3000;
const LABEL_MAX = 40;

/* ---------- Settings ---------- */

/** Where the records are and how to ask, or null unless every setting is there */
export function deskLink(env: { RECORDS_URL?: string; RECORDS_PUBLIC_KEY?: string; RECORDS_KEY?: string }) {
  const [url, publicKey, key] = [env.RECORDS_URL, env.RECORDS_PUBLIC_KEY, env.RECORDS_KEY].map((s) => s?.trim());
  return url && publicKey && key ? { url: `${url.replace(/\/+$/, '')}/rest/v1/rpc/game_sync`, publicKey, key } : null;
}

/* ---------- Players ---------- */

/** Text the records take: no null characters or half-characters (one anywhere fails a whole exchange), 40 characters at most */
export const plainText = (s: unknown) => (typeof s === 'string' ? [...s].filter((c) => c !== '\u0000' && !/^[\ud800-\udfff]$/.test(c)).slice(0, LABEL_MAX).join('') : '');

/** A line the records will take, or null if it has no wallet or time */
export function cleanSeat(raw: unknown): Seat | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const since = typeof s.since === 'string' ? Date.parse(s.since) : NaN;
  if (!isAddress(s.wallet) || Number.isNaN(since)) return null;
  const score = typeof s.score === 'number' && Number.isFinite(s.score) ? s.score : 0;
  return {
    wallet: s.wallet.toLowerCase(),
    name: plainText(s.name),
    look: Array.isArray(s.look) ? s.look.slice(0, LABEL_MAX).map(plainText) : [],
    rank: plainText(s.rank),
    score: Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(score))),
    city: plainText(s.city),
    since: new Date(since).toISOString(),
  };
}

/** A look as the records keep it: the pieces worn, by their ids, without the colours */
export const lookWords = (l: Look): string[] => [l.character, l.kind, l.bottoms, l.shoeStyle, l.hat, l.faceGear, l.bag].filter((w) => w !== null);

/** Who is online, and who was in a room that has gone silent */
export function rosterOf(rooms: Map<string, RoomSeats>, now: number): { online: Seat[]; left: Seat[] } {
  const online: Seat[] = [];
  const left: Seat[] = [];
  for (const r of rooms.values()) (now - r.at < SILENT ? online : left).push(...r.seats);
  return { online, left };
}

/** `left` with more who have gone: one line a wallet, from their latest visit */
export function addLeft(left: Seat[], gone: Seat[]): Seat[] {
  const all = new Map(left.map((s) => [s.wallet, s]));
  for (const s of gone) {
    const had = all.get(s.wallet);
    if (had && had.since > s.since) continue;
    all.delete(s.wallet);
    all.set(s.wallet, s);
  }
  return [...all.values()].slice(-LEFT_MAX);
}

/* ---------- Bans ---------- */

/** A wallet as bans keep it. The records work out the same thing, so a change here would end every ban */
export const scramble = (salt: string, wallet: string) => sha256(salt + wallet.toLowerCase());

/** The ban that holds on a scrambled wallet now (the longest, of several), or null */
export function banFor(bans: Ban[], h: string, now: number): Ban | null {
  const end = (b: Ban) => b.until ?? Infinity;
  let longest: Ban | null = null;
  for (const b of bans) if (b.h === h && end(b) > now && (!longest || end(b) > end(longest))) longest = b;
  return longest;
}

/* ---------- Wipes ---------- */

/** Whether a line is from before its wallet's wipe was done */
export const isOld = (erase: Erasure[], s: Seat) => erase.some((e) => e.wallet === s.wallet && e.at !== null && Date.parse(s.since) <= e.at);

/* ---------- The exchange ---------- */

/** How long after the last try: 30 seconds, and after failures 30, 60, 120, then 300 */
const waitAfter = (fails: number) => [30, 30, 60, 120, 300][Math.min(fails, 4)] * 1000;

/** When the next exchange is due, or null with nobody online and nothing queued */
export function nextExchange(s: Roster, now: number): number | null {
  const { online, left } = rosterOf(s.rooms, now);
  if (!online.length && !left.length && !s.left.length && !s.erase.length) return null;
  const wait = Math.max(waitAfter(s.fails), online.length ? 0 : waitAfter(s.stuck));
  return Math.max(now, s.tried + wait);
}

/**
 * What to say. Nothing of a wallet whose wipe is under way or not yet
 * acknowledged: the records pass its lines over, so those of a new log-in wait.
 */
export function saidOf(s: Roster, now: number): Said {
  const hush = new Set(s.erase.map((e) => e.wallet));
  const sayable = (x: Seat) => !hush.has(x.wallet);
  // The longest online first, so that a full list doesn't change from one exchange to the next
  const online = rosterOf(s.rooms, now).online.filter(sayable).sort((a, b) => Date.parse(a.since) - Date.parse(b.since)).slice(0, ONLINE_MAX);
  return {
    online,
    left: s.left.filter(sayable).slice(0, LINES_MAX - online.length),
    erased: s.erase.filter((e) => e.at !== null).map((e) => e.id).slice(0, ERASED_MAX),
  };
}

/**
 * The records' answer, or null if it isn't one. Fields nobody knows are
 * ignored and no `erase` means none, but without its bans and salt it's no
 * answer at all: that must never read as "nobody is banned".
 */
export function readAnswer(raw: unknown): Answer | null {
  if (!raw || typeof raw !== 'object') return null;
  const { salt, bans, erase = [] } = raw as Record<string, unknown>;
  if (typeof salt !== 'string' || !salt || !Array.isArray(bans) || !Array.isArray(erase)) return null;
  const out: Answer = { salt, bans: [], erase: [] };
  for (const b of bans) {
    const until = b?.until === null ? null : typeof b?.until === 'string' ? Date.parse(b.until) : NaN;
    if (typeof b?.h !== 'string' || !/^[0-9a-f]{64}$/.test(b.h) || Number.isNaN(until)) return null;
    out.bans.push({ h: b.h, until, reason: plainText(b.reason) });
  }
  for (const e of erase) {
    if (typeof e?.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(e.id) || !isAddress(e.wallet)) return null;
    out.erase.push({ id: e.id, wallet: e.wallet.toLowerCase() });
  }
  return out;
}

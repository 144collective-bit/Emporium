/*
 * Accounts: logging in with a wallet. One Durable Object for the whole game.
 *
 * The visitor's wallet signs a short message (personal_sign: no transaction,
 * no gas) holding a one-time nonce; the signature proves they hold the
 * address, and they get a session token (30 days). That one login covers
 * everything a wallet does in the city:
 * - their player profile (name, rank, score, look), kept per wallet so it
 *   follows them to any browser (a wallet's first login starts a fresh one),
 * - their screen name, typed once and nobody else's (namebook.ts): only where the
 *   owner's wallet is set, who can take a bad one back.
 *
 * Only a hash of each session token is stored.
 */
import { DurableObject } from 'cloudflare:workers';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { checksummed, isAddress, signInMessage, type AccountMe } from '../../src/scripts/net/auth';
import { NAME_MAX, NAME_MIN, nameShape } from '../../src/scripts/net/names';
import type { OwnProfile } from '../../src/scripts/net/protocol';
import type { Env } from './index';
import { sha256, walletKey } from './keys';
import { createNameBook } from './namebook';
import { privateList } from './namerules';

const NONCE_TTL = 10 * 60_000;
const SESSION_TTL = 30 * 24 * 3600_000;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const fail = (status: number, message: string) => json({ error: message }, status);
const randomHex = (n: number) => bytesToHex(crypto.getRandomValues(new Uint8Array(n)));
/** The session token a request carries, or null */
export const bearer = (auth: string | null) => /^Bearer ([0-9a-f]{64})$/.exec(auth ?? '')?.[1] ?? null;

/** The wallet that signed `message` with personal_sign (EIP-191), or null */
export function recoverSigner(message: string, signature: string): string | null {
  try {
    if (!/^0x[0-9a-fA-F]{130}$/.test(signature)) return null;
    const msg = new TextEncoder().encode(message);
    const prefix = new TextEncoder().encode(`\x19Ethereum Signed Message:\n${msg.length}`);
    const both = new Uint8Array(prefix.length + msg.length);
    both.set(prefix);
    both.set(msg, prefix.length);
    const hash = keccak_256(both);
    const sig = hexToBytes(signature.slice(2));
    let v = sig[64];
    if (v >= 27) v -= 27;
    if (v > 1) return null;
    // noble's "recovered" layout is the recovery bit first, then r and s
    const rec = new Uint8Array(65);
    rec[0] = v;
    rec.set(sig.subarray(0, 64), 1);
    const pub = secp256k1.Point.fromBytes(secp256k1.recoverPublicKey(rec, hash, { prehash: false })).toBytes(false);
    return `0x${bytesToHex(keccak_256(pub.subarray(1)).subarray(12))}`;
  } catch {
    return null;
  }
}

interface Session {
  address: string;
  exp: number;
}

export class Accounts extends DurableObject<Env> {
  private hits = new Map<string, { n: number; t: number }>();
  private book = createNameBook(this.ctx.storage, privateList(this.env.NAMES_BLOCKED));
  /** How often each wallet's player has been deleted since this object started, for a name being claimed meanwhile (`setName()`) */
  private erased = new Map<string, number>();
  /** The owner's wallet, or null: then no names are typed here */
  private owner = isAddress(this.env.OWNER_WALLET?.trim()) ? this.env.OWNER_WALLET!.trim().toLowerCase() : null;

  /** At most `n` requests a minute of one kind from one address */
  private limited(req: Request, kind: string, n: number) {
    return this.often(`${kind}:${req.headers.get('CF-Connecting-IP') ?? 'local'}`, n);
  }
  private often(k: string, n: number) {
    const now = Date.now();
    const h = this.hits.get(k);
    if (!h || now - h.t > 60_000) {
      this.hits.set(k, { n: 1, t: now });
      if (this.hits.size > 5000) this.hits.clear();
      return false;
    }
    return ++h.n > n;
  }

  /** The wallet a session token belongs to, or null (also used by the rooms) */
  async check(token: unknown): Promise<string | null> {
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return null;
    const key = `session:${await sha256(token)}`;
    const s = await this.ctx.storage.get<Session>(key);
    if (!s) return null;
    if (s.exp < Date.now()) {
      await this.ctx.storage.delete(key);
      return null;
    }
    return s.address;
  }

  async fetch(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname.replace(/\/$/, '');
    try {
      if (req.method === 'GET' && path === '/auth/me') return this.limited(req, 'me', 60) ? fail(429, 'Slow down') : this.me(bearer(req.headers.get('Authorization')));
      if (req.method !== 'POST') return fail(404, 'Not found');
      const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body) return fail(400, 'Expected JSON');
      if (path === '/auth/nonce') return this.limited(req, 'nonce', 20) ? fail(429, 'Slow down') : this.nonce(body, req.headers.get('Origin') ?? '');
      if (path === '/auth/session') return this.limited(req, 'session', 20) ? fail(429, 'Slow down') : this.session(body);
      if (path === '/auth/rename') return this.limited(req, 'rename', 20) ? fail(429, 'Slow down') : this.rename(bearer(req.headers.get('Authorization')));
      if (path === '/auth/name') return this.limited(req, 'name', 10) ? fail(429, 'Slow down') : this.setName(bearer(req.headers.get('Authorization')), body);
      if (path === '/auth/everywhere') return this.limited(req, 'all', 6) ? fail(429, 'Slow down') : this.everywhere(bearer(req.headers.get('Authorization')));
      if (path === '/auth/delete') return this.limited(req, 'all', 6) ? fail(429, 'Slow down') : this.remove(bearer(req.headers.get('Authorization')), body);
      if (path === '/auth/names/reset' || path === '/auth/names/keep') return this.judge(bearer(req.headers.get('Authorization')), body, path.endsWith('reset'));
      if (path === '/auth/logout') return this.logout(bearer(req.headers.get('Authorization')));
      return fail(404, 'Not found');
    } catch (e) {
      console.error('accounts', e);
      return fail(500, 'Something went wrong');
    }
  }

  /** Step 1 of logging in: the exact message for the wallet to sign */
  private async nonce(body: Record<string, unknown>, origin: string) {
    if (!isAddress(body.address)) return fail(400, 'Not a wallet address');
    const chain = Number(this.env.AUTH_CHAIN_ID) || 943;
    const nonce = randomHex(12);
    const now = Date.now();
    const exp = now + NONCE_TTL;
    const message = signInMessage({ origin, address: checksummed(body.address, keccak_256), chain, nonce, issued: new Date(now), expires: new Date(exp) });
    await this.ctx.storage.put(`nonce:${nonce}`, { address: body.address.toLowerCase(), message, exp });
    // Now and then, clear out nonces nobody signed
    if (Math.random() < 0.05) {
      const stale = [...(await this.ctx.storage.list<{ exp: number }>({ prefix: 'nonce:', limit: 500 }))].filter(([, v]) => v.exp < now).map(([k]) => k);
      if (stale.length) await this.ctx.storage.delete(stale);
    }
    return json({ nonce, message });
  }

  /** Step 2: the signed message, for a session token */
  private async session(body: Record<string, unknown>) {
    const nonce = String(body.nonce ?? '');
    if (!/^[0-9a-f]{24}$/.test(nonce)) return fail(400, 'Bad sign-in');
    const n = await this.ctx.storage.get<{ address: string; message: string; exp: number }>(`nonce:${nonce}`);
    await this.ctx.storage.delete(`nonce:${nonce}`);
    if (!n || n.exp < Date.now()) return fail(401, 'Sign-in expired, try again');
    const signer = recoverSigner(n.message, String(body.signature ?? ''));
    if (signer !== n.address) return fail(401, "That signature isn't from this wallet");
    const token = randomHex(32);
    await this.ctx.storage.put(`session:${await sha256(token)}`, { address: n.address, exp: Date.now() + SESSION_TTL } satisfies Session);
    return json({ token, address: n.address });
  }

  private profile(address: string) {
    return walletKey(address).then((k) => this.env.PROFILES.get(this.env.PROFILES.idFromName(k)));
  }

  /** The logged-in wallet's basic profile: its player profile */
  private async me(token: string | null) {
    const address = await this.check(token);
    if (!address) return fail(401, 'Log in with your wallet');
    const p = await this.profile(address);
    let profile = (await p.open(address)) as OwnProfile | null;
    if (!(await this.still(token, address))) return fail(401, 'Log in with your wallet');
    // The book decides: a profile that missed a change (its object was out of reach) catches up here
    const name = await this.book.of(address);
    if (name ? profile!.name !== name : profile!.typed) profile = (await p.setName(name)) as OwnProfile | null;
    return profile ? json(await this.mine(address, profile)) : fail(401, 'Log in with your wallet');
  }
  private async mine(address: string, profile: OwnProfile): Promise<AccountMe> {
    const until = this.owner ? await this.book.waits(await walletKey(address)) : 0;
    return {
      address,
      chain: Number(this.env.AUTH_CHAIN_ID) || 943,
      profile,
      ...(this.owner ? { names: true as const } : {}),
      ...(until ? { nameFrom: until } : {}),
      ...(address === this.owner ? { reported: await this.book.reported() } : {}),
    };
  }

  /* ---------- Screen names (docs/deeds-plan.md) ---------- */

  /** A typed name, nobody else's: once every 30 days */
  private async setName(token: string | null, body: Record<string, unknown>) {
    const address = await this.check(token);
    if (!address) return fail(401, 'Log in with your wallet');
    if (!this.owner) return fail(404, 'Not found');
    if (!nameShape(body.name)) return fail(400, `${NAME_MIN} to ${NAME_MAX} letters and numbers`);
    // (a wallet's tries, from however many places)
    if (this.often(`name:${address}`, 10)) return fail(429, 'Slow down');
    const erased = this.erased.get(address);
    const got = await this.book.claim(address, await walletKey(address), body.name);
    // One answer to every no: which list a name is on, or whose it is, isn't told
    if (!got.ok) return got.why === 'wait' ? fail(409, 'One change every 30 days') : fail(409, "That name isn't available");
    if (Math.random() < 0.05) this.ctx.waitUntil(this.book.tidy());
    await (await this.profile(address)).open(address);
    // (logged out meanwhile, the name's still theirs: `me()` has it on their profile next time)
    const profile = (await this.still(token, address)) ? await this.renamed(address, got.name) : null;
    // Their player deleted as the name was written down: that goes too
    if (this.erased.get(address) !== erased) await this.book.drop(address, await walletKey(address));
    return profile ? json(await this.mine(address, profile)) : fail(401, 'Log in with your wallet');
  }
  /** Tell a wallet's profile its name (null: a made-up one), and the city they're in. Null if there's no profile any more */
  private async renamed(address: string, name: string | null) {
    const profile = (await (await this.profile(address)).setName(name)) as OwnProfile | null;
    await this.tellRoom(address, 'name');
    return profile;
  }
  /** The city this wallet was last in, if they're there still: a new name to show, or logged out */
  private async tellRoom(address: string, what: 'name' | 'out') {
    const room = await (await this.profile(address)).room();
    if (room) await this.env.ROOMS.get(this.env.ROOMS.idFromName(room)).poke(await walletKey(address), what).catch(() => {});
  }
  /** Somebody in a city reported a name (the room says who has it) */
  async report(address: string, name: string, by: string) {
    if (this.owner) await this.book.report(address, name, by);
  }
  /** The owner's own: take a name away for good, or let it be */
  private async judge(token: string | null, body: Record<string, unknown>, reset: boolean) {
    const address = await this.check(token);
    // (the same answer to everyone else as to an address that isn't there)
    if (!address || address !== this.owner) return fail(404, 'Not found');
    if (!nameShape(body.name)) return fail(400, `${NAME_MIN} to ${NAME_MAX} letters and numbers`);
    let taken = false;
    if (reset) {
      const from = await this.book.reset(body.name, walletKey);
      if (from) await this.renamed(from, null);
      taken = !!from;
    } else await this.book.keep(body.name);
    return json({ taken, reported: await this.book.reported() });
  }

  /* ---------- Leaving ---------- */

  /**
   * Whether a login still holds, asked once the profile it was for is open (also by the rooms). The player may have been
   * deleted since the login was checked, and opening made the profile again: that one goes, unless the wallet has logged
   * in afresh, as the new login's it is.
   */
  async still(token: unknown, address: string): Promise<boolean> {
    if ((await this.check(token)) === address) return true;
    const now = Date.now();
    for await (const page of this.pages('session:')) if (page.some(([, s]) => s.address === address && s.exp > now)) return false;
    await (await this.profile(address)).unmake();
    return false;
  }
  /** End every login of a wallet and any it has begun, and clear out the ones that ran out. Seldom asked, so it reads them all. The Desk asks it first of a player whose record is deleted, then puts them out, then `erase()` */
  async forget(address: string) {
    const [who, now] = [address.toLowerCase(), Date.now()];
    for (const prefix of ['session:', 'nonce:'])
      for await (const page of this.pages(prefix)) {
        const gone = page.filter(([, s]) => s.address === who || s.exp < now).map(([k]) => k);
        if (gone.length) await this.ctx.storage.delete(gone);
      }
  }
  /** Everybody's logins, or those begun: a page at a time (128: the most keys a delete takes) */
  private async *pages(prefix: string) {
    let after: { startAfter?: string } = {};
    for (;;) {
      const page = [...(await this.ctx.storage.list<Session>({ prefix, limit: 128, ...after }))];
      yield page;
      if (page.length < 128) return;
      after = { startAfter: page[page.length - 1][0] };
    }
  }
  /**
   * All that's kept of a wallet's player goes, once its logins have ended and it's out of its city: its name (held for 30
   * days, nobody's on it), its place on the boards, the homes' answers that name it, its look and score. For the player
   * who asks (`remove()`) and the Desk alike. Only when it was last changed a name is left, on a hash (namebook.ts)
   */
  async erase(address: string) {
    const who = address.toLowerCase();
    const key = await walletKey(who);
    this.erased.set(who, (this.erased.get(who) ?? 0) + 1);
    await this.book.drop(who, key);
    // (one of them out of reach doesn't keep the others: what's left goes when it's asked again)
    const done = await Promise.allSettled([
      this.env.BOARDS.get(this.env.BOARDS.idFromName('main')).drop(key),
      this.env.DEEDS?.get(this.env.DEEDS.idFromName('main')).forget(who),
      (await this.profile(who)).wipe(),
    ]);
    if (done.some((d) => d.status === 'rejected')) throw new Error('not all of a player went');
  }
  /** Log out everywhere: for a lost phone */
  private async everywhere(token: string | null) {
    const address = await this.check(token);
    if (!address) return fail(401, 'Log in with your wallet');
    await this.forget(address);
    await this.tellRoom(address, 'out');
    return json({ ok: true });
  }
  /** Delete everything the server keeps of a wallet's player (`erase()`) */
  private async remove(token: string | null, body: Record<string, unknown>) {
    const address = await this.check(token);
    if (!address) return fail(401, 'Log in with your wallet');
    if (body.sure !== true) return fail(400, 'Not confirmed');
    await this.forget(address);
    await this.tellRoom(address, 'out');
    await this.erase(address);
    return json({ ok: true });
  }

  private async rename(token: string | null) {
    const address = await this.check(token);
    if (!address) return fail(401, 'Log in with your wallet');
    const p = await this.profile(address);
    await p.open(address);
    if (!(await this.still(token, address))) return fail(401, 'Log in with your wallet');
    const profile = (await p.rename()) as OwnProfile;
    return json({ profile });
  }

  private async logout(token: string | null) {
    if (token) await this.ctx.storage.delete(`session:${await sha256(token)}`);
    return json({ ok: true });
  }
}

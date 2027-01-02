/*
 * The deeds' own store (docs/deeds-check-plan.md; the deeds experiment's Worker only): one Durable Object for the whole
 * game. It proves who's asking by their login, asks who holds the home's NFT (linked.ts), and says one word. Three ask it:
 * the door, the homes menu, and the game rooms, before they let anybody be inside (homepass.ts).
 * Phase 4's deeds and their log go in here too. It never says, or writes in a log, whose wallet a home is.
 */
import { DurableObject } from 'cloudflare:workers';
import type { Deed } from '../../src/scripts/net/deeds';
import type { DoorState, Stands } from '../../src/scripts/net/door';
import { createReader, type Holder } from './chain';
import type { Env } from './index';
import { createLinked } from './linked';

/** A setting's addresses, in order */
const list = (s: string | undefined) => (s ?? '').split(',').map((a) => a.trim()).filter(Boolean);

/** Knocks a minute from one internet address */
const KNOCKS = 40;

export class Deeds extends DurableObject<Env> {
  private hits = new Map<string, { n: number; t: number }>();
  private standing = this.linked();
  private linked() {
    return createLinked({
      store: this.ctx.storage,
      read: createReader({ nodes: list(this.env.DEEDS_NODES), chain: Number(this.env.DEEDS_CHAIN_ID), fetch: (url, init) => fetch(url, init) }),
      gateways: list(this.env.DEEDS_PAGES),
      fetch: (url, init) => fetch(url, init),
    });
  }

  /** What a deed's door says to the wallet logged in with `token`; 'slow': knocking too often; null: can't say */
  async door(deed: Deed, token: string | null, from: string): Promise<DoorState | 'slow' | null> {
    if (this.often(from)) return 'slow';
    const who = token ? await this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('main')).check(token) : null;
    if (!who) return 'login';
    return (await this.standing([deed], who))[0];
  }

  /** For a game room, whose player's login is already proved: does this wallet hold it? Anything but a yes is a no */
  async holds(deed: Deed, wallet: string): Promise<boolean> {
    return (await this.standing([deed], wallet))[0] === 'yours';
  }

  /** How they stand, for the menu: said to anybody, `yours` only to the login that holds it. One that can't be said is left out. `out`: that login isn't one any more */
  async stands(deeds: Deed[], token: string | null, from: string): Promise<{ homes: Record<string, Stands>; out: boolean } | 'slow'> {
    if (this.often(from)) return 'slow';
    const who = token ? await this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('main')).check(token) : null;
    const got = await this.standing(deeds, who ?? '');
    return { homes: Object.fromEntries(deeds.flatMap((q, i) => (got[i] ? [[q.home, got[i]]] : []))), out: !!token && !who };
  }

  /** From accounts.ts: a player's deleted, and the answers kept here that name their wallet go. (Who holds an NFT is on the blockchain for anyone to read: it's asked there again when somebody next looks at that home) */
  async forget(wallet: string) {
    const kept = await this.ctx.storage.list<Holder>({ prefix: 'holder:' });
    const theirs = [...kept].filter(([, h]) => h.holder === wallet.toLowerCase()).map(([k]) => k);
    for (let i = 0; i < theirs.length; i += 128) await this.ctx.storage.delete(theirs.slice(i, i + 128));
    this.standing = this.linked();
  }

  private often(from: string) {
    const now = Date.now();
    const h = this.hits.get(from);
    if (h && now - h.t < 60_000) return ++h.n > KNOCKS;
    if (this.hits.size > 5000) this.hits.clear();
    this.hits.set(from, { n: 1, t: now });
    return false;
  }
}

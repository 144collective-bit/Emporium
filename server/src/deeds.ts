/*
 * The deeds' own store (docs/deeds-check-plan.md; the deeds experiment's Worker only): one Durable Object for the whole
 * game. It proves who's asking by their login, asks who holds the home's NFT (chain.ts, holders.ts), and says one word.
 * Phase 4's deeds and their log go in here too. It never says, or writes in a log, whose wallet a home is.
 */
import { DurableObject } from 'cloudflare:workers';
import { doorState, type Deed } from '../../src/scripts/net/deeds';
import type { DoorState, Stands } from '../../src/scripts/net/door';
import { createReader } from './chain';
import { createHolders } from './holders';
import type { Env } from './index';

/** Knocks a minute from one internet address */
const KNOCKS = 40;

export class Deeds extends DurableObject<Env> {
  private hits = new Map<string, { n: number; t: number }>();
  private holderOf = createHolders(
    this.ctx.storage,
    createReader({ nodes: (this.env.DEEDS_NODES ?? '').split(',').map((s) => s.trim()).filter(Boolean), chain: Number(this.env.DEEDS_CHAIN_ID), fetch: (url, init) => fetch(url, init) })
  );

  /** What a deed's door says to the wallet logged in with `token`; 'slow': knocking too often; null: can't say */
  async door(deed: Deed, token: string | null, from: string): Promise<DoorState | 'slow' | null> {
    if (this.often(from)) return 'slow';
    const who = token ? await this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('main')).check(token) : null;
    if (!who) return 'login';
    const got = await this.holderOf(deed, who);
    return got && doorState(got, who);
  }

  /** How it stands, for the menu: said to anybody, `yours` only to the login that holds it. `out`: that login isn't one any more */
  async stands(deed: Deed, token: string | null, from: string): Promise<{ state: Stands | null; out: boolean } | 'slow'> {
    if (this.often(from)) return 'slow';
    const who = token ? await this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('main')).check(token) : null;
    const got = await this.holderOf(deed, who ?? '');
    return { state: got && doorState(got, who ?? ''), out: !!token && !who };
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

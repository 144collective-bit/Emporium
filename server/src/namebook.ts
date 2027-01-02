/*
 * Who has which screen name (docs/deeds-plan.md "Screen names"): one book for the whole game, kept by the one Accounts
 * object. Its changes run one at a time, so two players asking for a name at the same moment can't both get it.
 * No Cloudflare code here (the storage is handed in), so tests/names.test.ts can run it.
 *
 *   name:<folded>    the name's holder; or held for a while after they left it; or blocked for good
 *   named:<address>  the name a wallet has
 *   wait:<key>       when a wallet may change again (its key is a hash, so it can outlive a deleted profile)
 *   report:<folded>  who reported a name (hashes; 'gone': since deleted), and whether the owner has let it be
 */
import { NAME_WAIT, type Reported } from '../../src/scripts/net/names';
import { foldName, nameAllowed } from './namerules';

export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  delete(keys: string[]): Promise<unknown>;
  list<T>(o: { prefix: string; limit?: number }): Promise<Map<string, T>>;
}

interface Entry {
  /** Who has it, or had it and may take it back */
  address?: string;
  /** Held till then after they left it, and free after */
  until?: number;
  blocked?: true;
}
interface Report {
  name: string;
  by: string[];
  /** The owner let it be */
  kept?: true;
}

/** Reports kept on one name: enough to rank them by */
const MOST_REPORTS = 100;

export type Claim = { ok: true; name: string } | { ok: false; why: 'wait' | 'no'; until?: number };

export function createNameBook(store: Store, secret: readonly string[], now: () => number = Date.now) {
  let last: Promise<unknown> = Promise.resolve();
  /** One change at a time, in the order they were asked */
  function turn<T>(fn: () => Promise<T>): Promise<T> {
    const mine = last.then(fn, fn);
    last = mine.catch(() => {});
    return mine;
  }
  const of = async (address: string) => (await store.get<string>(`named:${address}`)) ?? null;
  /** When this wallet may pick again (0: now) */
  async function waits(key: string) {
    const until = (await store.get<number>(`wait:${key}`)) ?? 0;
    return until > now() ? until : 0;
  }
  const wait = (key: string) => store.put(`wait:${key}`, now() + NAME_WAIT);

  return {
    of,
    waits,
    /** `address` asks for a name; `key`: its wallet's hash */
    claim: (address: string, key: string, name: string) =>
      turn(async (): Promise<Claim> => {
        const had = await of(address);
        if (had === name) return { ok: true, name };
        // (first, so that waiting says nothing about the name)
        const until = await waits(key);
        if (until) return { ok: false, why: 'wait', until };
        if (!nameAllowed(name, secret)) return { ok: false, why: 'no' };
        const fold = foldName(name);
        const e = await store.get<Entry>(`name:${fold}`);
        if (e && (e.blocked || (e.address !== address && (e.until === undefined || e.until > now())))) return { ok: false, why: 'no' };
        if (had && foldName(had) !== fold) {
          await store.put(`name:${foldName(had)}`, { address, until: now() + NAME_WAIT } satisfies Entry);
          await store.delete([`report:${foldName(had)}`]);
        }
        await store.put(`name:${fold}`, { address } satisfies Entry);
        await store.put(`named:${address}`, name);
        await wait(key);
        return { ok: true, name };
      }),
    /** The owner takes a name away, and nobody can have it again. Whoever had it, if anyone */
    reset: (name: string, keyOf: (address: string) => Promise<string>) =>
      turn(async () => {
        const fold = foldName(name);
        const e = await store.get<Entry>(`name:${fold}`);
        const address = e?.address;
        const had = address ? await of(address) : null;
        await store.put(`name:${fold}`, { blocked: true } satisfies Entry);
        await store.delete([`report:${fold}`]);
        if (!address || !had || foldName(had) !== fold) return null;
        await store.delete([`named:${address}`]);
        await wait(await keyOf(address));
        return address;
      }),
    /** A wallet's profile is being deleted (`key`: its hash): its name is held for a while with nobody's address on it, and what it reported still counts, from nobody */
    drop: (address: string, key: string) =>
      turn(async () => {
        const had = await of(address);
        const mine = [...(await store.list<Entry>({ prefix: 'name:' }))].filter(([, e]) => e.address === address);
        // (an older name still held for them too)
        for (const [k, e] of mine) await store.put(k, { until: e.until ?? now() + NAME_WAIT } satisfies Entry);
        await store.delete([`named:${address}`, ...(had ? [`report:${foldName(had)}`] : [])]);
        const said = [...(await store.list<Report>({ prefix: 'report:' }))].filter(([, r]) => r.by.includes(key));
        for (const [k, r] of said) await store.put(k, { ...r, by: r.by.map((b) => (b === key ? 'gone' : b)) } satisfies Report);
      }),
    /** Somebody (`by`: their hash) reports the name `address` has */
    report: (address: string, name: string, by: string) =>
      turn(async () => {
        if ((await of(address)) !== name) return;
        const k = `report:${foldName(name)}`;
        const r = (await store.get<Report>(k)) ?? { name, by: [] };
        if (r.by.includes(by) || r.by.length >= MOST_REPORTS) return;
        await store.put(k, { ...r, name, by: [...r.by, by] } satisfies Report);
      }),
    /** The names waiting for the owner, the most reported first */
    async reported(): Promise<Reported[]> {
      const all = [...(await store.list<Report>({ prefix: 'report:', limit: 1000 })).values()];
      return all
        .filter((r) => !r.kept)
        .map((r) => ({ name: r.name, n: r.by.length }))
        .sort((a, b) => b.n - a.n)
        .slice(0, 50);
    },
    /** The owner has looked, and the name's fine: it isn't shown again */
    keep: (name: string) =>
      turn(async () => {
        const k = `report:${foldName(name)}`;
        const r = await store.get<Report>(k);
        if (r) await store.put(k, { ...r, kept: true } satisfies Report);
      }),
    /** Clear out what has run out */
    tidy: () =>
      turn(async () => {
        const t = now();
        const names = [...(await store.list<Entry>({ prefix: 'name:' }))].filter(([, e]) => e.until !== undefined && e.until < t);
        const waited = [...(await store.list<number>({ prefix: 'wait:' }))].filter(([, u]) => u < t);
        const old = [...names, ...waited].map(([k]) => k);
        // (Cloudflare deletes at most 128 keys at once)
        for (let i = 0; i < old.length; i += 128) await store.delete(old.slice(i, i + 128));
      }),
  };
}
export type NameBook = ReturnType<typeof createNameBook>;

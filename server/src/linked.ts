/*
 * How the homes linked to an NFT stand (docs/homes-link-plan.md; the deeds experiment's Worker only): who holds it
 * (holders.ts), and, for a home linked by the collection's address alone (`DEEDS_HOMES`), that its NFT says it's that
 * home. Its details' "Home ID" has to be the home's own: a collection made in another order, or the wrong address, leaves
 * those homes shut and the rest as they are. It guards against a slip, not a thief: the numbers are settled in the code.
 *
 * The details are where the collection says (IPFS: what's at an address there can never change), read once for each home
 * and kept for good. No Cloudflare code (the storage and the fetching are handed in), so tests/deedlink.test.ts can run it.
 *
 *   named:<contract>:<token>   the home its details say it is, once they've said the right one
 */
import { doorState, type Deed } from '../../src/scripts/net/deeds';
import type { Stands } from '../../src/scripts/net/door';
import type { Nft, Reader } from './chain';
import { createHolders, type HolderStore } from './holders';

/** Details that couldn't be read are asked for again after this, and ones that name another home (or none) after that */
export const UNREAD_FOR = 60_000;
export const WRONG_FOR = 5 * 60_000;
/** How long an answer waits for the details: they go on being read after it, for the next one who asks */
const PATIENCE = 2000;
/** The most one reading may take, how big the details may be, and how many are read at a time */
const READ_WAIT = 8000;
const BIG = 20_000;
const AT_ONCE = 5;
/** The most homes' details read for one asking: with the nodes', under the 50 fetches Cloudflare's free plan allows it. The next asking reads the rest */
const A_TIME = 8;

/** Where the details are, as a path every gateway has: `ipfs://<folder>/<its own number>.json`, as Mintra has them. Else null: nothing else is ever fetched */
export function detailsPath(uri: string, token: string): string | null {
  const m = /^ipfs:\/\/(?:ipfs\/)?([A-Za-z0-9]{46,100})\/([0-9]{1,78})(\.json)?$/.exec(uri);
  return m && m[2] === token ? `/ipfs/${m[1]}/${m[2]}${m[3] ?? ''}` : null;
}
/** The home the details say it is, or null */
export function homeIn(details: unknown): string | null {
  const list = (details as { attributes?: unknown } | null)?.attributes;
  const ids = Array.isArray(list) ? list.filter((a) => a && typeof a === 'object' && a.trait_type === 'Home ID') : [];
  return ids.length === 1 && typeof ids[0].value === 'string' ? ids[0].value : null;
}

export interface LinkedDeps {
  store: HolderStore;
  read: Reader;
  /** IPFS gateways, in order: `https://…`, no path */
  gateways: readonly string[];
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  now?: () => number;
  patience?: number;
}

export function createLinked(d: LinkedDeps) {
  const now = d.now ?? Date.now;
  const holdersOf = createHolders(d.store, d.read.holders, now);
  const right = new Map<string, string>();
  /** Not before then */
  const again = new Map<string, number>();
  const reading = new Map<string, Promise<void>>();

  async function readDetails(path: string): Promise<unknown> {
    for (const g of d.gateways) {
      try {
        const res = await d.fetch(g + path, { signal: AbortSignal.timeout(READ_WAIT), headers: { Accept: 'application/json' } });
        if (!res.ok || Number(res.headers.get('Content-Length') ?? 0) > BIG) throw new Error(String(res.status));
        const text = await res.text();
        if (text.length > BIG) throw new Error('too big');
        return JSON.parse(text);
      } catch {
        // (the next one may have it)
      }
    }
    return undefined;
  }

  /** Read what these say they are, and keep the right ones */
  async function look(deeds: readonly Deed[], keys: readonly string[]) {
    const uris = await d.read.details(deeds);
    const todo = deeds.map((deed, i) => ({ deed, key: keys[i], uri: uris[i] }));
    const one = async ({ deed, key, uri }: (typeof todo)[number]) => {
      const path = uri === null ? null : detailsPath(uri, deed.token);
      const got = path ? await readDetails(path) : undefined;
      if (got !== undefined && homeIn(got) === deed.home) {
        right.set(key, deed.home);
        again.delete(key);
        return d.store.put(key, deed.home);
      }
      const unread = uri === null || (path !== null && got === undefined);
      again.set(key, now() + (unread ? UNREAD_FOR : WRONG_FOR));
      // (for the owner, in the Worker's log: the home and its number, never whose)
      console.warn(`deeds: number ${deed.token} ${unread ? "couldn't be read" : "doesn't say it's"} ${deed.home}`);
    };
    await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let t = todo.shift(); t; t = todo.shift()) await one(t); }));
  }

  /** Whether each of these is known to be the home it's linked to */
  async function named(deeds: readonly Deed[]): Promise<boolean[]> {
    const keyOf = (n: Nft) => `named:${n.contract}:${n.token}`;
    const known = (deed: Deed) => right.get(keyOf(deed)) === deed.home;
    await Promise.all(
      deeds.filter((q) => !known(q)).map(async (q) => {
        const was = await d.store.get<string>(keyOf(q));
        if (was) right.set(keyOf(q), was);
      })
    );
    const ask = deeds.filter((q) => !known(q) && !reading.has(keyOf(q)) && now() >= (again.get(keyOf(q)) ?? 0)).slice(0, A_TIME);
    if (ask.length) {
      const keys = ask.map(keyOf);
      const mine = look(ask, keys)
        .catch((e) => console.warn('deeds: details', e instanceof Error ? e.message : 'failed'))
        .finally(() => keys.forEach((k) => reading.delete(k)));
      keys.forEach((k) => reading.set(k, mine));
    }
    const wait = deeds.filter((q) => !known(q)).flatMap((q) => reading.get(keyOf(q)) ?? []);
    if (wait.length) {
      let late: ReturnType<typeof setTimeout>;
      await Promise.race([Promise.all(wait), new Promise((r) => (late = setTimeout(r, d.patience ?? PATIENCE)))]).finally(() => clearTimeout(late));
    }
    return deeds.map(known);
  }

  /** How each stands to the wallet `who` (small letters; '' for nobody); null: can't say, and no door opens on that */
  return async function stands(deeds: readonly Deed[], who: string): Promise<(Stands | null)[]> {
    const got = await holdersOf(deeds, who);
    // (one nobody holds is nobody's whatever it says: most often it isn't made yet)
    const ask = deeds.filter((q, i) => q.named && got[i]?.holder);
    const is = await named(ask);
    return deeds.map((q, i) => {
      const h = got[i];
      if (!h) return null;
      const k = ask.indexOf(q);
      return k >= 0 && !is[k] ? null : doorState(h, who);
    });
  };
}

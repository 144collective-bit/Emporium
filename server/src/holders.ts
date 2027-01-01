/*
 * The last answers about who holds each home's NFT, and how long each is good for (docs/deeds-check-plan.md "How long an
 * answer is kept"). Kept by NFT and shared by everybody, so a crowd at one door asks the blockchain once, and so does the
 * menu for all its homes.
 * No Cloudflare code (the storage is handed in), so tests/deedcheck.test.ts can run it.
 *
 *   holder:<contract>:<token>   the last good answer, and when
 */
import type { Holder, Nft, Reader } from './chain';

/** To the one it names: a seller's out in this long at most */
export const YOURS_FOR = 5 * 60_000;
/** To anyone else: a new holder's in within this */
export const LOCKED_FOR = 30_000;
/** With no node answering: as long as the last good answer stands */
export const STANDS_FOR = 60 * 60_000;
/** After no node answered, how long before they're asked again */
export const REST = 10_000;
/** The same answer again is written down this often at most: sixteen homes looked at all day would be 46,000 writes */
export const WRITE_EVERY = 5 * 60_000;

export interface HolderStore {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
}
interface Kept extends Holder {
  at: number;
}

export function createHolders(store: HolderStore, read: Reader['holders'], now: () => number = Date.now) {
  const asking = new Map<string, Promise<Kept | null>>();
  const failed = new Map<string, number>();
  const known = new Map<string, Kept>();
  const written = new Map<string, Kept>();

  async function lastOf(key: string) {
    if (!known.has(key)) {
      const was = await store.get<Kept>(key);
      // (another asking may have come back meanwhile, with a newer one)
      if (was && !known.has(key)) {
        known.set(key, was);
        written.set(key, was);
      }
    }
    return known.get(key);
  }

  async function keep(key: string, got: Holder | null, at: number): Promise<Kept | null> {
    // (a node a little behind the last one: it could bring back whoever sold it)
    const last = await lastOf(key);
    if (!got || (last && at - last.at < STANDS_FOR && got.block < last.block)) {
      failed.set(key, now());
      return null;
    }
    failed.delete(key);
    // (as old as the asking, not the answering)
    const kept: Kept = { ...got, at };
    known.set(key, kept);
    const w = written.get(key);
    if (!w || w.holder !== kept.holder || w.contract !== kept.contract || at - w.at >= WRITE_EVERY) {
      written.set(key, kept);
      await store.put(key, kept);
    }
    return kept;
  }

  /** Who holds each, as far as `who` may be told by it; null: can't say, and no door opens on that */
  return async function holdersOf(nfts: readonly Nft[], who: string): Promise<(Holder | null)[]> {
    const all = await Promise.all(
      nfts.map(async (nft) => {
        const key = `holder:${nft.contract}:${nft.token}`;
        const last = await lastOf(key);
        const age = last ? now() - last.at : Infinity;
        return { nft, key, last, age, good: !!last && age >= 0 && age < (last.holder === who ? YOURS_FOR : LOCKED_FOR) };
      })
    );
    const ask = all.filter((h) => !h.good && !asking.has(h.key) && now() - (failed.get(h.key) ?? -Infinity) >= REST);
    if (ask.length) {
      const at = now();
      const got = read(ask.map((h) => h.nft));
      ask.forEach((h, i) => asking.set(h.key, got.then((g) => keep(h.key, g[i], at)).finally(() => asking.delete(h.key))));
    }
    return Promise.all(
      all.map(async ({ key, last, age, good }) => {
        if (good) return last!;
        return (await asking.get(key)) ?? (last && age >= 0 && age < STANDS_FOR ? last : null);
      })
    );
  };
}

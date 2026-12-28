/*
 * The last answers about who holds each home's NFT, and how long each is good for (docs/deeds-check-plan.md "How long an
 * answer is kept"). Kept by NFT and shared by everybody, so a crowd at one door asks the blockchain once.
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

export interface HolderStore {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
}
interface Kept extends Holder {
  at: number;
}

export function createHolders(store: HolderStore, read: Reader, now: () => number = Date.now) {
  const asking = new Map<string, Promise<Kept | null>>();
  const failed = new Map<string, number>();

  async function ask(key: string, nft: Nft): Promise<Kept | null> {
    const at = now();
    const got = await read(nft);
    // (a node a little behind the last one: it could bring back whoever sold it)
    const last = await store.get<Kept>(key);
    if (!got || (last && at - last.at < STANDS_FOR && got.block < last.block)) {
      failed.set(key, now());
      return null;
    }
    failed.delete(key);
    // (as old as the asking, not the answering)
    const kept: Kept = { ...got, at };
    await store.put(key, kept);
    return kept;
  }

  /** Who holds it, as far as `who` may be told by it; null: can't say, and no door opens on that */
  return async function holderOf(nft: Nft, who: string): Promise<Holder | null> {
    const key = `holder:${nft.contract}:${nft.token}`;
    const last = await store.get<Kept>(key);
    const age = last ? now() - last.at : Infinity;
    if (last && age >= 0 && age < (last.holder === who ? YOURS_FOR : LOCKED_FOR)) return last;
    if (now() - (failed.get(key) ?? -Infinity) >= REST) {
      let mine = asking.get(key);
      if (!mine) asking.set(key, (mine = ask(key, nft).finally(() => asking.delete(key))));
      const got = await mine;
      if (got) return got;
    }
    return last && age >= 0 && age < STANDS_FOR ? last : null;
  };
}

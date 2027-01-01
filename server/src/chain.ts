/*
 * Who holds an NFT, read from PulseChain (docs/deeds-check-plan.md; the deeds experiment's Worker only). Reading only: it
 * asks a public node a few free questions and never signs, sends or pays for anything. It says which NFTs it's about and
 * nothing about who's asking. Many homes are asked about at once (the menu's), so sixteen cost no more trips than one. No Cloudflare code (what fetches is handed in), so tests/deedcheck.test.ts can run it.
 *
 * An answer counts only if the node says it's on the right network, isn't behind, and answers in exactly the right shape.
 * Anything else is no answer, and the next node is asked. No answer never opens a door (holders.ts).
 */
export interface Nft {
  /** The collection's address, small letters */
  contract: string;
  /** Its number, in digits */
  token: string;
}
export interface Holder {
  /** Whose it is, small letters; null: nobody's (burned, or never made) */
  holder: string | null;
  /** A contract holds it, not a person's wallet: at auction, say */
  contract?: true;
  /** As of this block */
  block: number;
}
export interface ReaderDeps {
  /** The nodes to ask, in order */
  nodes: readonly string[];
  chain: number;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  now?: () => number;
  /** How long one node gets for all its questions (ms): two of them in less than a door waits (deed-ui.ts `WAIT`) */
  wait?: number;
}

/** A node whose newest block is older than this is behind: it could bring back an old holder (blocks come every 10 s) */
const BEHIND = 120_000;
/** Questions sent together: PulseChain's own node answers four at once, and keeps eight waiting 2 s and sixteen over 9 (tried 2027-01-01) */
const TOGETHER = 4;
/** ownerOf(uint256), the one question ERC-721 has for it */
const OWNER_OF = '0x6352211e';
/** tokenURI(uint256): where its name, picture and details are */
const TOKEN_URI = '0xc87b56dd';
const NOBODY = `0x${'0'.repeat(40)}`;

/** What's asked of the collection: the holder of this number, and where its details are */
const call = (what: string, n: Nft) => ({ to: n.contract, data: what + BigInt(n.token).toString(16).padStart(64, '0') });
export const ownerCall = (n: Nft) => call(OWNER_OF, n);
export const detailsCall = (n: Nft) => call(TOKEN_URI, n);

/** The contract turned the question down: it has no such NFT (some nodes give the code, some only the words) */
const REVERTED = Symbol('reverted');
type Word = string | typeof REVERTED | undefined;
type Ask = [method: string, params: unknown[]];
type Reply = { id?: unknown; result?: unknown; error?: { code?: unknown; message?: unknown } } | null;

const HEX = /^0x[0-9a-f]+$/i;
/** A short line of text as a contract answers it: its place, its length, and its letters, filled out with noughts; else undefined */
export function readText(word: unknown): string | undefined {
  const m = typeof word === 'string' ? /^0x0{62}20([0-9a-f]{64})((?:[0-9a-f]{64})*)$/i.exec(word) : null;
  const n = m ? BigInt(`0x${m[1]}`) : 0n;
  if (!m || n < 1n || n > 300n || m[2].length !== Math.ceil(Number(n) / 32) * 64) return undefined;
  const codes = m[2].slice(0, Number(n) * 2).match(/../g)!.map((h) => parseInt(h, 16));
  return codes.every((c) => c > 32 && c < 127) ? String.fromCharCode(...codes) : undefined;
}

export function createReader(d: ReaderDeps) {
  const now = d.now ?? Date.now;

  /** A node that's on the right network and isn't behind, to ask as of its newest block */
  async function open(node: string) {
    const signal = AbortSignal.timeout(d.wait ?? 2500);
    let id = 0;
    /** The answers in order: undefined for one that isn't an answer. (One question goes as itself: every node takes that) */
    async function some(asks: Ask[]): Promise<Word[]> {
      const qs = asks.map(([method, params]) => ({ jsonrpc: '2.0', id: ++id, method, params }));
      const res = await d.fetch(node, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(qs.length === 1 ? qs[0] : qs), redirect: 'manual', signal });
      const said = (await res.json()) as Reply | Reply[];
      if (qs.length > 1 && !Array.isArray(said)) throw new Error(`${asks[0][0]}: not together (${res.status})`);
      const all = Array.isArray(said) ? said : [said];
      return qs.map((q) => {
        const mine = all.filter((r) => r && r.id === q.id);
        const r = mine.length === 1 ? mine[0]! : null;
        if (r?.error && (r.error.code === 3 || /revert/i.test(String(r.error.message)))) return REVERTED;
        return !res.ok || !r || r.error || r.result === undefined ? undefined : (r.result as string);
      });
    }
    /** As many as are wanted, a few at a time: a few that come to nothing don't spoil the others */
    async function rpc(asks: Ask[]): Promise<Word[]> {
      const few = Array.from({ length: Math.ceil(asks.length / TOGETHER) }, (_, i) => asks.slice(i * TOGETHER, (i + 1) * TOGETHER));
      return (await Promise.all(few.map((f) => some(f).catch(() => f.map(() => undefined))))).flat();
    }
    const [[chain], [block]] = await Promise.all([some([['eth_chainId', []]]), some([['eth_getBlockByNumber', ['latest', false]]])]);
    if (typeof chain !== 'string' || !HEX.test(chain)) throw new Error('no network');
    if (Number(chain) !== d.chain) throw new Error('another network');
    const { number, timestamp } = (block ?? {}) as { number?: unknown; timestamp?: unknown };
    if (typeof number !== 'string' || !HEX.test(number) || typeof timestamp !== 'string' || !HEX.test(timestamp)) throw new Error('no block');
    if (now() - Number(timestamp) * 1000 > BEHIND) throw new Error('behind');
    // (as of that very block: one address can be many machines, and another of them may be behind)
    return { at: Number(number), number, rpc };
  }
  type Node = Awaited<ReturnType<typeof open>>;

  /** An answer for each, from the first node that has a good one; null where none did */
  async function each<T>(nfts: readonly Nft[], ask: (n: Node, nfts: readonly Nft[]) => Promise<(T | undefined)[]>): Promise<(T | null)[]> {
    const out: (T | null)[] = nfts.map(() => null);
    let left = nfts.map((_, i) => i);
    for (const [k, node] of d.nodes.entries()) {
      if (!left.length) break;
      try {
        const got = await ask(await open(node), left.map((i) => nfts[i]));
        left = left.filter((i, j) => {
          if (got[j] !== undefined) out[i] = got[j] as T;
          return got[j] === undefined;
        });
        if (left.length) console.warn(`chain: node ${k + 1} of ${d.nodes.length}`, `no good answer about ${left.length}`);
      } catch (e) {
        // (which node and why: nothing about a player)
        console.warn(`chain: node ${k + 1} of ${d.nodes.length}`, e instanceof Error ? e.message : 'failed');
      }
    }
    return out;
  }

  return {
    /** Who holds each now, or null where no node gave a good answer */
    holders: (nfts: readonly Nft[]) =>
      each<Holder>(nfts, async (n, some) => {
        const words = await n.rpc(some.map((nft) => ['eth_call', [ownerCall(nft), n.number]]));
        const got = words.map((w) => {
          if (w === REVERTED) return null;
          if (typeof w !== 'string' || !/^0x0{24}[0-9a-f]{40}$/i.test(w)) return undefined;
          const holder = `0x${w.slice(26).toLowerCase()}`;
          return holder === NOBODY ? null : holder;
        });
        // Only for what a locked door says, so no answer here changes nothing. (0xef0100…: a person's wallet with a
        // helper's code lent to it, EIP-7702)
        const who = [...new Set(got.filter((h) => typeof h === 'string'))];
        const codes = who.length ? await n.rpc(who.map((h) => ['eth_getCode', [h, n.number]])) : [];
        const contracts = new Set(who.filter((_, i) => typeof codes[i] === 'string' && HEX.test(codes[i] as string) && !/^0xef0100/i.test(codes[i] as string)));
        return got.map((holder) => (holder === undefined ? undefined : holder && contracts.has(holder) ? { holder, contract: true as const, block: n.at } : { holder, block: n.at }));
      }),
    /** Where each one's details are; '' where it has none to read; null where no node gave a good answer */
    details: (nfts: readonly Nft[]) =>
      each<string>(nfts, async (n, some) => (await n.rpc(some.map((nft) => ['eth_call', [detailsCall(nft), n.number]]))).map((w) => (w === undefined ? undefined : w === REVERTED ? '' : (readText(w) ?? '')))),
  };
}
export type Reader = ReturnType<typeof createReader>;

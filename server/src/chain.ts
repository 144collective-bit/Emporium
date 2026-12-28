/*
 * Who holds an NFT, read from PulseChain (docs/deeds-check-plan.md; the deeds experiment's Worker only). Reading only: it
 * asks a public node three free questions and never signs, sends or pays for anything. It says which NFT it's about and
 * nothing about who's asking. No Cloudflare code (what fetches is handed in), so tests/deedcheck.test.ts can run it.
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
/** ownerOf(uint256), the one question ERC-721 has for it */
const OWNER_OF = '0x6352211e';
const NOBODY = `0x${'0'.repeat(40)}`;

/** What's asked of the collection: the holder of this number */
export const ownerCall = (n: Nft) => ({ to: n.contract, data: OWNER_OF + BigInt(n.token).toString(16).padStart(64, '0') });

/** The contract turned the question down: it has no such NFT (some nodes give the code, some only the words) */
class Reverted extends Error {}

export function createReader(d: ReaderDeps) {
  const now = d.now ?? Date.now;

  async function askNode(node: string, nft: Nft): Promise<Holder> {
    const signal = AbortSignal.timeout(d.wait ?? 2500);
    let id = 0;
    async function rpc(method: string, params: unknown[]): Promise<unknown> {
      const mine = ++id;
      const res = await d.fetch(node, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: mine, method, params }), redirect: 'manual', signal });
      const r = (await res.json()) as { id?: unknown; result?: unknown; error?: { code?: unknown; message?: unknown } } | null;
      if (r && r.id === mine && r.error && (r.error.code === 3 || /revert/i.test(String(r.error.message)))) throw new Reverted();
      if (!res.ok || !r || r.id !== mine || r.error || r.result === undefined) throw new Error(`${method}: no answer (${res.status})`);
      return r.result;
    }
    const [chain, block] = await Promise.all([rpc('eth_chainId', []), rpc('eth_getBlockByNumber', ['latest', false])]);
    if (typeof chain !== 'string' || !/^0x[0-9a-f]+$/i.test(chain) || Number(chain) !== d.chain) throw new Error('another network');
    const { number, timestamp } = (block ?? {}) as { number?: unknown; timestamp?: unknown };
    if (typeof number !== 'string' || !/^0x[0-9a-f]+$/i.test(number) || typeof timestamp !== 'string' || !/^0x[0-9a-f]+$/i.test(timestamp)) throw new Error('no block');
    if (now() - Number(timestamp) * 1000 > BEHIND) throw new Error('behind');
    const at = Number(number);
    // (as of that very block: one address can be many machines, and another of them may be behind)
    let word: unknown;
    try {
      word = await rpc('eth_call', [ownerCall(nft), number]);
    } catch (e) {
      if (e instanceof Reverted) return { holder: null, block: at };
      throw e;
    }
    if (typeof word !== 'string' || !/^0x0{24}[0-9a-f]{40}$/i.test(word)) throw new Error('not an address');
    const holder = `0x${word.slice(26).toLowerCase()}`;
    if (holder === NOBODY) return { holder: null, block: at };
    // Only for what a locked door says, so no answer here changes nothing. (0xef0100…: a person's wallet with a helper's
    // code lent to it, EIP-7702)
    const code = await rpc('eth_getCode', [holder, number]).catch(() => null);
    return typeof code === 'string' && /^0x[0-9a-f]+$/i.test(code) && !/^0xef0100/i.test(code) ? { holder, contract: true, block: at } : { holder, block: at };
  }

  /** Who holds it now, or null when no node gave a good answer */
  return async function read(nft: Nft): Promise<Holder | null> {
    for (const [i, node] of d.nodes.entries()) {
      try {
        return await askNode(node, nft);
      } catch (e) {
        // (which node and why: nothing about a player)
        console.warn(`chain: node ${i + 1} of ${d.nodes.length}`, e instanceof Error ? e.message : 'failed');
      }
    }
    return null;
  };
}
export type Reader = ReturnType<typeof createReader>;

/*
 * Who a home's door opens for: the game server's rule (docs/deeds-plan.md; this branch's experiment only). Its words are
 * door.ts's, shared with the page; this has the list of homes, so only the server and the tests load it. DOM-free.
 *
 * Two kinds of home:
 * - **one with a deed** (Phase 3, docs/deeds-check-plan.md): the Worker's `DEEDS_TEST` secret links it to an NFT
 *   (`bungalow-14=0x…:1`). Who's asking is their wallet's login, and who holds it is what PulseChain says
 *   (server/src/deeds.ts). Nothing made up ever counts there;
 * - **the rest**, made up for trying: `DEEDS_PRETEND` (`bungalow-0=tester`) says who holds one, and the page's address
 *   (`?deeds=tester`) who's asking. Neither proves anything, and nothing's worth taking.
 */
import { DEED_HOMES, deedHome } from '../city3d/deedhomes';
import { pretendName, type DoorAnswer, type Stands } from './door';

/** The link between a home and its NFT */
export interface Deed {
  home: string;
  /** The collection's address, small letters */
  contract: string;
  /** The NFT's number, in digits */
  token: string;
}

/**
 * The one test deed, `home=contract:number`; null when none is set. One only: more waits for the deeds desk, with its
 * checks and its log (Phase 4). 'unreadable': something's set that isn't one, and then no door may open at all, or a slip
 * in the typing would leave the home to the made-up holders.
 */
export function testDeed(setting: string | undefined): Deed | 'unreadable' | null {
  if (!setting?.trim()) return null;
  const m = /^([a-z0-9-]+)\s*=\s*(0x[0-9a-fA-F]{40})\s*:\s*(0|[1-9][0-9]{0,77})$/.exec(setting.trim());
  if (!m || !deedHome(m[1]) || BigInt(m[3]) >= 1n << 256n) return 'unreadable';
  return { home: m[1], contract: m[2].toLowerCase(), token: m[3] };
}

/** What a deed's door says to the wallet `who` (logged in, small letters), by who holds its NFT */
export function doorState(got: { holder: string | null; contract?: true }, who: string): Stands {
  if (!got.holder) return 'free';
  return got.holder === who ? 'yours' : got.contract ? 'contract' : 'held';
}

/** The made-up holders: `home=name`, comma between; anything that isn't a home in the list and a name is left out */
export function pretendHolders(setting: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const pair of setting.split(',')) {
    const [home, who, more] = pair.split('=').map((s) => s.trim());
    if (more === undefined && deedHome(home) && pretendName(who)) out.set(home, who);
  }
  return out;
}

/** What the door of `home` says to `who`; null when there's no such home */
export function doorAnswer(home: unknown, who: unknown, setting: string): DoorAnswer | null {
  const h = deedHome(home);
  if (!h) return null;
  const holder = pretendHolders(setting).get(h.id);
  return { home: h.id, state: !holder ? 'free' : pretendName(who) === holder ? 'yours' : 'held' };
}

/** How every home with a door stands to `who`, by the made-up holders; not `but`, the one with a deed, which only the blockchain says */
export function pretendStands(who: unknown, setting: string, but?: string): Record<string, Stands> {
  const holders = pretendHolders(setting);
  const me = pretendName(who);
  const out: Record<string, Stands> = {};
  for (const h of DEED_HOMES) {
    if (h.kind !== 'bungalow' || h.id === but) continue;
    const holder = holders.get(h.id);
    out[h.id] = !holder ? 'free' : holder === me ? 'yours' : 'held';
  }
  return out;
}

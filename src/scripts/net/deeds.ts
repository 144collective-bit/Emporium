/*
 * Who a home's door opens for: the game server's rule (docs/deeds-plan.md; this branch's experiment only). Its words are
 * door.ts's, shared with the page; this has the list of homes, so only the server and the tests load it. DOM-free.
 *
 * Phase 2 has no blockchain and no wallet in it: who holds a home is made up, in the Worker's `DEEDS_PRETEND` setting
 * (`bungalow-14=tester`), and who's asking is a made-up name the page is opened with (`?deeds=tester`). Neither proves
 * anything, and nothing's worth taking yet. Phase 3 puts the wallet's log-in and the NFT's holder in their places.
 */
import { deedHome } from '../city3d/deedhomes';
import { pretendName, type DoorAnswer } from './door';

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

/*
 * The homes for sale (docs/estate-agent-plan.md; this branch's experiment only): what a home can say (which NFT is which: homenfts.ts),
 * and what its button does. DOM-free; the menu that draws it is homes-ui.ts.
 *
 * How each stands is the game server's answer, in its front door's own words (net/door.ts), so the menu and the door never
 * disagree. Nothing's for sale yet: prices, and the way to Mintra, are docs/estate-agent-plan.md's step 4.
 */
import type { HomesAnswer, Stands } from '../net/door';
import { DEED_DOORS, type DeedDoor } from './deeddoors';
import { HOME_NFTS } from './homenfts';

/** What a home says of itself. `asking`: the answer's on its way; `unknown`: it couldn't be checked, and the menu never guesses */
export const SAYS = {
  yours: 'Yours',
  held: 'Owned',
  free: 'No owner yet',
  contract: 'In a contract',
  asking: 'Checking',
  unknown: "Can't check now",
} as const satisfies Record<Stands | 'asking' | 'unknown', string>;
export type HomeSays = keyof typeof SAYS;

/** What `home` says, by the server's answer: null when none came, undefined while it's awaited */
export const saysOf = (home: string, a: HomesAnswer | null | undefined): HomeSays => (a === undefined ? 'asking' : a && Object.hasOwn(a.homes, home) ? a.homes[home] : 'unknown');

/** How long an answer's good for before the menu, opened again, asks once more (ms); the server's own is kept half a minute */
export const FRESH = 15_000;

export interface Home {
  /** Its NFT's number */
  n: number;
  door: DeedDoor;
}
/** Every home, in its NFT's order */
export const homesNow = (): Home[] => HOME_NFTS.map((id, i) => ({ n: i + 1, door: DEED_DOORS.find((d) => d.home === id)! }));

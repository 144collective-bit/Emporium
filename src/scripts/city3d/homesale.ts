/*
 * The homes for sale (docs/estate-agent-plan.md; this branch's experiment only): which NFT is which home, what a home can
 * say, and what its button does. DOM-free; the menu that draws it is homes-ui.ts.
 *
 * Step 1: who holds what, and what's for sale, is made up here (`PREVIEW`), its prices noughts so none can be taken for
 * real, and no button leaves the game. Step 4's server says instead.
 */
import { DEED_DOORS, type DeedDoor } from './deeddoors';

/**
 * The homes by their NFTs' numbers, 1 up (docs/home-cards/metadata). Settled for good: a number is never given to another
 * home, and a new one is added at the end. tests/homesale.test.ts holds it to the cards.
 */
export const HOME_NFTS: readonly string[] = [14, 0, 15, 3, 11, 4, 9, 10, 12, 2, 13, 1, 7, 8, 6, 5].map((n) => `bungalow-${n}`);

/** What a home can say. `ask`: listed, but its price couldn't be read */
export const SAYS = {
  soon: 'Coming soon',
  sale: 'For sale',
  auction: 'In an auction',
  owned: 'Owned',
  yours: 'Yours',
  ask: 'Price on Mintra',
} as const;
export type SaleState = keyof typeof SAYS;
/** The button to a home's own page on Mintra, by what it says; the rest have none */
export const MINTRA: Partial<Record<SaleState, string>> = { sale: 'Buy on Mintra', auction: 'See it on Mintra', ask: 'See it on Mintra', yours: 'Sell on Mintra' };

/** What a home for sale says before it has a price */
export const TO_COME = 'Price to come';

export interface Listing {
  state: SaleState;
  /** As it's listed, in its own coin; only when it's for sale (none yet: `TO_COME`) */
  price?: string;
}
export const PREVIEW: Readonly<Record<string, Listing>> = {
  'bungalow-14': { state: 'sale' },
  'bungalow-3': { state: 'yours' },
  'bungalow-10': { state: 'owned' },
  'bungalow-0': { state: 'owned' },
  'bungalow-15': { state: 'sale' },
  'bungalow-11': { state: 'auction' },
  'bungalow-9': { state: 'sale' },
  'bungalow-12': { state: 'ask' },
  'bungalow-7': { state: 'sale' },
};

export interface HomeForSale extends Listing {
  /** Its NFT's number */
  n: number;
  door: DeedDoor;
}
/** Every home in its NFT's order, with what `listings` says of it: one it says nothing of is coming soon */
export const homesNow = (listings: Readonly<Record<string, Listing>>): HomeForSale[] =>
  HOME_NFTS.map((id, i) => ({ n: i + 1, door: DEED_DOORS.find((d) => d.home === id)!, ...(Object.hasOwn(listings, id) ? listings[id] : { state: 'soon' as const }) }));

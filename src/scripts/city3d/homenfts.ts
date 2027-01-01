/*
 * The homes by their NFTs' numbers, 1 up (docs/home-cards/metadata; this branch's experiment only). Settled for good: a
 * number is never given to another home, and a new one is added at the end. tests/homesale.test.ts holds it to the cards.
 *
 * On its own, with nothing of the city: the game server's rule (net/deeds.ts) needs it before any city's open. DOM-free.
 */
export const HOME_NFTS: readonly string[] = [14, 0, 15, 3, 11, 4, 9, 10, 12, 2, 13, 1, 7, 8, 6, 5].map((n) => `bungalow-${n}`);

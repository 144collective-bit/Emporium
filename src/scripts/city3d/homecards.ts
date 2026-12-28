/*
 * What's written with each home's NFT (docs/home-cards-plan.md; the deeds experiment's branch only): which number is
 * which home, its name, description and details. Drafts for the owner. DOM-free; nothing in the game loads it:
 * scripts/homecards.mjs writes the files with it, and tests/homecards.test.ts holds them to it.
 *
 * It says only what's there today: a front door that opens for whoever holds the NFT, and an inside. Never a price, a
 * return or a promise.
 */
import { homeAddress, KIND_NAMES, type DeedHome } from './deedhomes';
import { lookOf } from './deedlooks';

export interface CardText {
  name: string;
  description: string;
  image: string;
  attributes: { trait_type: string; value: string }[];
}
/** The street the first home is on: its homes come first, then the other streets in order of their names */
const FIRST = 'Gate Lane';

/** The homes in their NFTs' order, 1 up. `was`: the IDs already numbered, which keep their numbers whatever's added */
export function cardOrder(homes: readonly DeedHome[], was: readonly string[] = []): DeedHome[] {
  const byId = new Map(homes.map((h) => [h.id, h]));
  const kept = was.map((id) => {
    const h = byId.get(id);
    if (!h) throw new Error(`${id} has a number and is no longer a home with a door`);
    return h;
  });
  const rest = homes.filter((h) => !was.includes(h.id));
  return [...kept, ...rest.sort((a, b) => Number(b.street === FIRST) - Number(a.street === FIRST) || (a.street < b.street ? -1 : a.street > b.street ? 1 : a.no - b.no))];
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
/** A home's NFT, number `n` */
export function cardText(h: DeedHome, n: number): CardText {
  const kind = KIND_NAMES[h.kind];
  return {
    name: homeAddress(h),
    description:
      `A ${kind.toLowerCase()} on ${h.street}, ${h.area}, in Sector 7, the city of The Trenches. In the game's experimental online version, ` +
      "its front door opens for the wallet that holds this NFT. It's one place in a game: not an investment, and no share in anything. " +
      'The game is an experiment that may change or end, and if it ends the door goes with it.',
    // (the folder the pictures are in, once they're uploaded: Mintra's docs)
    image: `ipfs://IMAGES-FOLDER-CID/${n}.png`,
    attributes: [
      { trait_type: 'Street', value: h.street },
      { trait_type: 'Area', value: h.area },
      { trait_type: 'Type', value: kind },
      { trait_type: 'Inside', value: capital(lookOf(h.id)) },
      { trait_type: 'Home ID', value: h.id },
    ],
  };
}

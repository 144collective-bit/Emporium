# Addresses and NFT cards for the homes

> The deeds experiment's branch only ([deeds-plan](deeds-plan.md)). Asked for by the owner, 2026-12-28: "before i make NFTs i need
> an image of each building so the buyer knows the house it is that they are buying. also give each buyable house an address".

## What was agreed (the owner's answers, 2026-12-28)

1. The picture is a card with the address on it.
2. Taken from the front corner, a little raised.
3. The sixteen bungalows first: the homes whose front doors open.
4. Homes only. Businesses are kept for another day.
5. In the game: a small number by the door, and the address when you walk up to it. This is an exception to "never a number on a
   sign", for this experiment only.
6. With each NFT: a ready-made name, short description and details.

## Addresses

- A home's address is its number, street and area: "1 Gate Lane, Endswood" (`deedhomes.ts` `homeAddress()`). All 416 homes in
  `src/data/deed-homes.json` have one, and no two are alike. A number never changes once it's in the list.
- What ties an NFT to a home is still the **home ID** (`bungalow-14`); the address is for people. Both are in the NFT's details.
- `DEED_DOORS` carries each opening door's number (`deeddoors.ts` `addressOf()`); the prompt and the fade in and out say the address.
- The plates (`doorplates.ts`) are one mesh for all sixteen, one draw call, loaded the first time he's within 32 of one and drawn
  only that near. They paint 1 to 12: a home with a higher number needs more painted.

## The cards

- `npm run homecards` (after a build with a game server) writes `docs/home-cards/`: `images/1.png` up, `metadata/1.json` up and a
  README to read and copy from. They're in `docs/`, so the site never serves them.
- The words are `homecards.ts`'s, and `tests/homecards.test.ts` holds every file to the list. They say what's there today and that
  it's an experiment that may end; never a price, a return or a promise.
- **An NFT's number is settled the first time and never changes.** A home already numbered keeps its number, and new ones follow.
- The number isn't on the card: beside a house number it would read as the wrong one.
- The picture is the city's own drawing by day, with nothing in it that moves, the sky clear over the far wall, and shadows off
  (they take the headless renderer minutes). The corner is the garage's, unless a street lamp would stand before the house.
- Mintra (its launchpad docs, read 2026-12-28) wants files named `1.png` and metadata at `<base URI>/1.json`, numbered from 1, at
  up to 25 MB each. The `image` line holds `IMAGES-FOLDER-CID` until the pictures are uploaded and their folder has its address; a
  collection's base URI can only be set once, so that line is filled in before the metadata goes up.

## Left

- The owner approved all sixteen cards and their words, 2026-12-28: their numbers, 1 to 16, are settled. Nothing has been uploaded,
  minted or sold, and nothing is sold before the deeds plan's Phase 6. The words say a door opens for the NFT's holder, which isn't
  so of any home until its NFT is linked to it.
- The door numbers are out on `emporium-estate`, 2026-12-28. Left: the owner's look at them on a phone.
- Later: businesses; the other 400 homes, whose doors don't open yet.

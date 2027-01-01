# The estate agent: seeing, buying and selling homes

> The deeds experiment's branch only ([deeds-plan](deeds-plan.md)): Phases 4 and 5 of it, in more detail. Asked for by the owner,
> 2026-12-28: a menu "where players can view the homes available and their prices", a Buy button that opens the home's own page on
> Mintra, and an estate agent's in the city. **Steps 1 and 2, the menu and the office, are built (the owner's "Build the menu" and
> "Use Page Turners", 2026-12-31), a preview, and on `emporium-estate`. So are the office's inside and the show home
> (steps 2c and 2d). The rest waits
> for the owner.**

## In four lines

1. A menu shows the sixteen homes: picture, address, whether it's for sale, and its price.
2. **Buy on Mintra** opens that home's own page there, in a new tab. The paying happens on Mintra, never in the game.
3. The game reads PulseChain, sees who holds the NFT now, and the door opens for them.
4. Selling is the same page: the holder lists it on Mintra, and the menu shows it.

## What Mintra does (its docs, read 2026-12-28: its word, not checked in its contracts)

- An NFT's page is `https://app.mintra.ai/nft/<collection's address>/<number>`. So a home's link needs only the collection's address
  and the number already settled for it (1 to 16, [home-cards-plan](home-cards-plan.md)).
- A fixed-price listing is made on that page (**List for Sale**), in PLS or a token on Mintra's list. **The NFT stays in the
  seller's wallet**; a buyer's one transaction pays the seller and moves the NFT. If anything fails, only the network fee is spent.
- An auction moves the NFT into Mintra's contract, so its seller is locked out of the home meanwhile.
- Mintra's fee is 0% on a sale in PLS. A sale in its own token carries 1.5%. A creator's royalty can be set, up to 10% through
  Mintra, and can only go down after.
- The listings are in a public contract (Marketplace V2), so the game's server should be able to read a price from PulseChain itself.
  **Not tried:** nobody has read one yet (PulseChain itself answers from the workspace since 2026-12-31). No price service of Mintra's own is in its docs.
- Mintra's terms: 18 or over, and not under sanctions.

## Buying

| | The player | The game |
|---|---|---|
| 1 | Opens the menu, at the office or from the hub | Shows all sixteen homes |
| 2 | Picks a home | Picture, address, inside colours, price; **Take me there** sets a waypoint |
| 3 | Taps **Buy on Mintra** | Says "You're leaving the game: check the address is app.mintra.ai", then opens the page |
| 4 | Pays on Mintra with their own wallet | Isn't told, and asks for nothing |
| 5 | Comes back, taps **I've bought it** (logged in) | Asks PulseChain again, once |
| 6 | Walks in | Their door |

## Selling

| | The holder | The game |
|---|---|---|
| 1 | Opens **Your homes** in the menu | Lists what their wallet holds |
| 2 | Taps **Sell on Mintra** | Opens the same page, where Mintra's **List for Sale** is |
| 3 | Sets the price there | Shows "For sale" and the price within a few minutes |
| 4 | Still uses the home till it sells | The door follows the NFT |
| 5 | It sells | Their door shuts within about 5 minutes, and opens for the buyer |

The first sale is the same: the owner mints all sixteen to their own wallet, links them, tries the doors, and only then lists them.

## What a home can say

| | When | Button |
|---|---|---|
| **Coming soon** | Not linked, or the owner hasn't opened sales | None |
| **For sale** | A listing that can go through | Buy on Mintra |
| **In an auction** | Mintra's contract holds it | See it on Mintra |
| **Owned** | Held, not listed. Never whose wallet | None |
| **Yours** | Your wallet holds it | Sell on Mintra |
| **Price on Mintra** | Listed, but the price couldn't be read | See it on Mintra |

## Keeping it safe

- **The link is made by the server from the collection's address and the home's number**, nothing else. No player, page address or
  Mintra text can change where Buy goes.
- **No buying before it's ready:** one switch opens sales, off until Phase 6's review. Off, every home says Coming soon.
- The game never asks a wallet for a payment, and never touches the money.
- A price is shown as it's listed ("PLS"), with when it was read. Never turned into pounds or dollars, never a price history, a
  "floor", a rise or fall, or any talk of value.
- Dorras stay apart: the Vault's estate agent sells shops for Dorras, so this one needs another name, and neither mentions the other.
- If Mintra or PulseChain can't be reached, the menu still opens, with pictures and addresses and no Buy.
- By the button: "18 or over. Sold on Mintra, not in the game. It's one place in an experimental game that may change or end."

## The office

Taking over a building that's there moves nothing and uses no land. A new one is the owner's to ask for:

| | Where | |
|---|---|---|
| **A. Page Turners** (picked) | The High Road, a short walk from Degen's gate, by the bungalows | A shopfront with a wide window for the homes' cards. The bookshop goes |
| B. The Duke of Endswood | The boarded-up pub at the estate's far edge | Bigger, and an empty building brought back. A long walk from the homes |
| C. A new building | Open land near the homes, the spot to be found and shown first | Its own look. More work, more to draw, and land used for good |
| D. A counter in the Vault | Downtown | Beside the Dorras estate agent: easily muddled. Not advised |

The cards in the window show the houses and addresses, **never a price** (no prices on signs). The menu opens at the door; an inside
with a desk can come later.

## The rules this changes, on this branch only

| CLAUDE.md | Here |
|---|---|
| Only link to destinations the owner has confirmed | The owner has confirmed **Mintra** (`app.mintra.ai`), for these homes' own pages |
| A building opens its own panel, never an outside link | The office opens its panel; the link is a button inside it |
| No prices | A home's own listed price, read from PulseChain, in this menu only |
| Dorras never buy, price or discount an NFT; no value, yield or resale talk | **Kept** |

## The steps, each stopping for the owner

- [x] **1. The menu** (built 2026-12-31), with made-up owners, no prices ("Price to come"; noughts at first) and no links: the list, a home's page, Yours, How it
  works, phones first. **Endswood Homes** on the hub's Map tab, a page of the hub (`homes-ui.ts`, its own chunk; the rules
  `homesale.ts`; the pictures `src/assets/homes`, `npm run homethumbs`). The Mintra buttons only say what they'll do. *Take me there*
  is real.
- [x] **2. The office** (built 2026-12-31) at Page Turners on the High Road, which it replaces: the shop where it stood, its id kept.
  Its sign is **Endswood Homes**; its window has a card for each of the sixteen homes, the picture and the address and never a price,
  lit after dark; its door opens the menu; its own place on the world map, so a taxi, a waypoint and fast travel find it. No
  inside yet. `homeoffice.ts` (its door, windows and place, DOM-free), `homewindow.ts` (the cards, a chunk of their own drawn
  within 30 of it), both reached from `netparts.ts`: a build with no game server has the sign and a bare board, no door.
- [x] **2b. Polish, round 1** (the owner's "Build round 1, then put it all live together", 2026-12-31): stood at the window, the card
  he looks at is the prompt, by its address, and opens that home's page (`cardLookedAt()`); "Price to come" for the noughts; the A-board
  moved off the window to the pillar, the office's name on it; live on `emporium-estate` the same day; and online the hub's top line says "Online: you can still be hit"
  (or "safe in here", in a home), not "Paused". Rounds 2 and 3 are steps 2c and 2d. Safe at the office's door was offered: not taken, so PvP is everywhere still.
- [x] **2c. The inside, round 2** (built 2026-12-31, the owner's "Build round 2 with your picks once round 1 is live"; live on `emporium-estate` the same day). The door
  fades him into a room of its own under the shop, as the homes' do: the sixteen homes big on the side walls (look at one, Use, its
  page), a model of Endswood with every home on it (look at one, Use, the way marked), the four colour schemes on a board, a sofa, and
  **Marnie Lark** behind the desk, which opens the menu. Open to everybody, no wallet needed; no prices on the walls. The owner's
  picks, all A: the door goes in (the window's cards and the hub's Map tab still open the menu); Marnie, made up; **the door's shut
  for 10 s to anybody who's fired, hit out or been hurt**, so nobody runs in out of a fight; and 3 s of protection on the way out,
  ended by a shot. Those two are the server's (`pvp-sim.ts` `mayHide()`, `cameOut()`; `room.ts` `input()`), tried with two scripted
  players on the server run here. Players in there see each other. The room's 10 draws, Marnie among them (136 in all on a phone).
- [x] **2d. A show home, round 3** (built 2026-12-31, the owner's "Build round 3 with your picks straight after round 2"; live on `emporium-estate` the same day). A pink
  door in the office's back wall fades him into the homes' own inside, open to everybody; none of the sixteen is used for it. A **paint
  chart** by its front door has the four schemes, each over the homes that have it: look at one, Use, and the whole home's repainted; look
  at the one it's in, Use, and the menu opens at those four. The owner's picks, all A: behind a door in the office; the chart; the
  colours are each player's own (nobody else sees them change); it says "Every home has this layout. Colours differ", and no prices. A
  home's page in the menu has **See inside**: from the office or the show home it's painted in that home's colours; anywhere else it says
  where the show home is. As safe as the office, and the same place to the server: the only way out is back through it.
  Measured on a phone's screen: 144 to 146 draws a frame in it, 138 in the office, 149 on the street outside. Looked at 320, 390, 768
  and 1440 wide and on a phone on its side. Not tried: a real phone, a gamepad.
- [x] **2e. The real answers** (built 2026-12-31, the owner's "Build the menu and the cars together"; [homes-next-plan](homes-next-plan.md)): the menu shows how
  each home stands as its door would, *Yours* is what the login holds, and *I've just bought a home* asks again. The made-up listings, prices
  and Mintra buttons are gone till step 4.
- [ ] **3. Linking all sixteen** (built and off, 2027-01-01: [homes-link-plan](homes-link-plan.md); the rest waits for the collection) (instead of the deeds desk's one at a time): one setting, the collection's address. The numbers are
  settled, so that ties every home at once. The server checks each NFT is there and named as its home before it counts.
- [ ] **4. Real prices and links:** the server reads the listings, keeps the answers a minute or two, and makes the links. Tried on
  one cheap NFT the owner holds before any home.
- [ ] **5. The review** (the deeds plan's Phase 6): security, speed, the wording, and proper advice on selling. Then the owner's switch.

The page and the boot are almost at their size limits (the boot 773.5 of 775 KB), so each step has to save a little elsewhere
first: step 2 put nothing in the boot, and moved `?fps`'s console tools out of it (`perf.ts` `consoleTools()`). The limits aren't raised.

## Questions for the owner

2026-12-31: "Build the menu", on 2 A and 3 A (its name can still change); then "Use Page Turners": 1 A. The owner wants to change
some of the others: open.

| | Question | Picked | Or |
|---|---|---|---|
| 1 | Which building? | **A.** Page Turners, near the homes | **B.** The Duke of Endswood. **C.** A new building of its own |
| 2 | Its name? | **A.** Endswood Homes | **B.** The Key Shop. **C.** The owner's own |
| 3 | Where else does the menu open? | **A.** The hub's Map tab too | **B.** Only at the office |
| 4 | Prices? | **A.** Read from PulseChain by itself; "Price on Mintra" if it can't be | **B.** No prices, just the button. **C.** Typed in by the owner (goes out of date) |
| 5 | How are homes first sold? | **A.** A fixed price, in PLS | **B.** Auctions |
| 6 | May holders sell from the menu? | **A.** Yes, a button to their NFT's page | **B.** Not at first |
| 7 | When does Buy switch on? | **A.** After the review | **B.** As soon as step 4 works. Not advised |

## Still to ask Mintra

Whether the number of NFTs can be raised or locked after launch; whether the owner can mint before the public mint opens (nobody else
may be first); and that the page address above is for keeps.

# The deeds' plan: homes opened by an NFT (experiment)

> **An experiment, on its own branch and its own Worker.** Never merged into `main`, never on degenemporium.com.
> Written 2026-12-26. **Phases 0 to 2 are built, and deployed on 2026-12-27 to `emporium-estate` (the owner's yes), and Phase 2 is signed off ("Feels good"). The platform is Mintra. Phase 2b, screen names, is deployed, off until the owner sets their wallet on the Worker. Phase 3 is built and deployed ([deeds-check-plan](deeds-check-plan.md)), waiting for the owner's test NFT; no home can be owned yet.** No phase starts without the owner's sign-off.
>
> Not to be confused with [estate-plan](estate-plan.md): that's Endswood Estate's old plan, kept as history. This one
> was called "the estate plan" in chat; the name was taken.

## The idea in four lines

1. The owner launches NFTs on an outside platform.
2. The owner links each NFT to one home in Sector 7, slowly, by pasting two values.
3. A player logs in with their wallet. That only proves the address is theirs: no transaction, no gas.
4. The game server asks the blockchain who holds the home's NFT. If it's that wallet, the door opens.

The city never sells, mints, moves or prices an NFT, and never asks a wallet to approve a payment.

## Words used here

| Word | What it means |
|---|---|
| **Home** | A house in the city, with an ID that never changes (`bungalow-3`) |
| **Deed** | The link between one home and one NFT |
| **Collection** | The NFTs' contract on the blockchain: one address for the whole set |
| **Token ID** | Which NFT in the collection: a number |
| **RPC** | A public address for asking the blockchain questions. Free, no key |
| **Worker** | The game server at Cloudflare (workers.dev) |

## What the owner has said

- It uses the workers.dev server only. degenemporium.com isn't touched (2026-11-21).
- The wallet is read-only. The NFTs launch on a platform service and are tied to buildings slowly (2026-11-21).
- It's risky, so go slowly and explain (2026-11-21).
- There may be no platform API key, so links are pasted by hand (2026-11-21).
- Write the plan, no code (2026-12-25).
- All seven proposed answers accepted (2026-12-26: **The owner's answers**, below).

## What's already there (read from the code, 2026-12-26)

- **Wallet log-in works on the server** (`server/src/accounts.ts`): the wallet signs a one-time message, the server
  works out the address from the signature and gives a 30-day session. The deeds need nothing more from the wallet.
- **A home you can own already exists:** Degen's flat in Kite Point, bought with Dorras (`tycoon.ts` `buyFlat()`,
  `flat-ui.ts`). Its rooms can only be walked once it's his (`southsky.ts` `setFlatOpen()`). A deed's door can work the
  same way.
- **Front doors that fade to the inside** exist at Degen's house (`home.ts` `HOME_PORTALS`).
- **An estate agent** exists in the Vault, for Dorras (`tycoon-ui.ts` `estateRows()`).
- **The game server and Cloudflare are paused**, by the owner's call. The server's login is set to PulseChain Testnet v4
  (943).
- **Plot sales for PLS were built once and retired** with Build mode (`docs/guide/retired.md`). This plan brings none of
  it back: no payment ever goes through the city.

**Homes in the city's data today**, not counting Degen's own house and flat. None of these has an inside:

| Homes | How many | File |
|---|---|---|
| Endswood's bungalows | 16 | `council.ts` `BUNGALOWS` |
| Endswood's council semis | 12 (6 pairs) | `council.ts` `SEMIS` |
| Aldwyn's Green's terraces | 232 | `southterraces.ts` `HOUSES` |
| Sunridge's houses | 110 | `sunhouses.ts` `HOUSES` |
| Crestmont's mansions, on the hills | 12 | `mansions.ts` `MANSIONS` |
| Crestmont's estate houses, on the Flats | 34 | `estates.ts` `ESTATES` |
| **Total** | **416** | |

(The first count, 382, missed the estate houses.) Left out: Endswood's blocks of flats and Lot 9's 58 trailers.
Every one is listed by street in [deeds-homes](deeds-homes.md).

## How it works

```
Browser                       The experiment's Worker                 The blockchain
-------                       -----------------------                 --------------
log in with wallet   ------>  proves the address (as today)
at a home's door     ------>  is there a deed for this home?
                              who holds its NFT?             ------>  reads the holder (free, no key)
door opens, or "Locked" <---  yes or no                      <------  an address
```

- **The blockchain is the record of who owns what.** The server never stores an owner as fact, only the last answer and
  when it was asked.
- **Checked by deed, not by player.** One answer a deed is kept for five minutes and shared by everyone, so a busy city
  asks no more questions than a quiet one.
- **After a sale**, the new holder gets in and the old one stops within about five minutes.
- **If the blockchain can't be reached**, the last good answer stands for an hour. After that the door says it can't
  check right now. It never opens on a guess.

### What the server's check can and can't do

The city runs in the player's own browser, and its files are public. Someone who edits their own copy can walk through
any door **on their own screen**. No website game can prevent that. What the server can guarantee:

- it never says a home is yours unless your wallet holds its NFT;
- it refuses to place anyone else inside, so **other players never see a cheat in your home**;
- anything saved for a home (its look, later) can be changed only by its holder.

So the deed's promise is "the city knows this home is yours", never "nobody can ever see inside it".

## Linking an NFT to a home

A page on the experiment's Worker for the owner's wallet alone (the **deeds desk**). For each home:

1. Pick the home.
2. Paste the **contract address** and the **token ID** from the NFT's page on the platform.
3. The server checks that the NFT exists, that it's from the agreed collection, and that neither it nor the home is
   linked already. It shows the NFT's name, picture and present holder.
4. Confirm. The deed is saved, with the date, in a log that's only ever added to.

**Never paste a holder's address:** it changes when the NFT is sold, and the server reads it.

**A deed is fixed once anyone but the owner's wallet has held its NFT.** Until then it can be corrected, and the log
keeps both versions.

Order matters: **mint to the owner's own wallet, link, test the door, and only then put it up for sale.** A buyer should
never hold an NFT that opens nothing.

## Where the data lives

**The Worker's own storage** (the owner's pick; a new Durable Object, `Deeds`). It holds the deeds, the log and the last
answers. It is set apart from the live site and needs no new account or key.

| Option | For | Against |
|---|---|---|
| **The Worker's storage** (picked) | Already used for profiles and logins; nothing new to secure | No ready-made dashboard: the deeds desk is it |
| A new Supabase project | A dashboard and easy backups | A secret key to guard; the free plan may not fit a third active project |
| The "Degen Emporium" Supabase project | Already there | **No:** the live site reads its settings from it |

The list of deeds is backed up as a file the owner can download from the desk. No secret goes in the repo, the browser
or chat.

## Questions for the platform, before launching anything

These decide whether the plan works at all.

1. **Which blockchain are the NFTs on?** The server can read any one with a public RPC, but it has to be told which.
2. **Is each NFT one of a kind (ERC-721), or can there be copies (ERC-1155)?** One of a kind is simplest. If it's 1155,
   each must be limited to one copy, or two people could own the same home.
3. **Is the collection the owner's own contract, or one shared with other sellers?** The owner's own is much safer.
4. **Are NFTs minted at launch, or only when bought?** Until it's minted there's nothing to link.
5. **When one is listed for sale, does it stay in the seller's wallet?** Some platforms hold it until it sells, and the
   seller would be locked out of the home meanwhile.
6. **Who can mint more, change the picture and name, or freeze the collection?**
7. **Is there a test network?** If not, one cheap NFT kept in the owner's wallet does for testing.

### The owner's platform: Mintra (2026-12-27)

The owner named mintra.ai, on PulseChain, with one-of-a-kind ERC-721 NFTs. The rest is from Mintra's own docs
(app.mintra.ai/docs), read that day: its word, not checked in the contracts' code.

| | Answer | |
|---|---|---|
| 1 | PulseChain (chain 369) | Good |
| 2 | ERC-721, the owner's pick | Good |
| 3 | A contract of the collection's own, owned by the wallet that launches it | Good |
| 4 | The owner can mint to their own wallet without paying (`devMint`), up to the max supply | Good |
| 5 | A fixed-price listing stays in the seller's wallet. **An auction moves the NFT into Mintra's contract** until it's ended | Part |
| 6 | Pictures and details: set once (the base URI). Whether the max supply can be raised later, or minting closed for good: not said | Ask |
| 7 | Its docs give the test network's details but no Mintra contract on it. One cheap NFT on the main network does instead | Workaround |

What follows from it:

- **While a home's NFT is at auction its seller is locked out**, and Mintra's contract is its holder, never a person. The
  door says so plainly, and an auction counts as leaving the owner's wallet, so the deed is fixed from then.
- **Nobody else may be able to mint first.** A drop is open to anyone once live, so the owner mints every home's NFT to
  their own wallet before any public mint. Whether `devMint` works before the mint window opens isn't said: ask.
- **Not burnable:** a burned NFT is a home nobody can ever open.
- **Tokens are numbered from 1**, and the picture folder can't be changed after, so the order of homes is settled first.
- **Everything uploaded is public at once** (IPFS), and the owner has to keep it pinned.
- **The deeds don't need Mintra to be up.** It was offline for a time in 2026; the server reads the blockchain itself.

## The risks, in order

| Risk | What we do |
|---|---|
| Selling something that isn't finished | Nothing goes on sale until Phase 6's review. Until then the NFTs stay in the owner's wallet |
| Real money meets the law (consumer, tax, financial promotion) | The owner takes proper advice before any sale. This plan isn't legal advice |
| It reads as an investment | No value, yield, returns or resale talk, in the game or on the platform |
| A promise the game can't keep | The NFT's description says only what exists: this home, in this experimental city. It says what happens if the experiment ends |
| A home moves or is renumbered | The list of homes is frozen with each one's place, held by a test. Homes with a deed never move |
| The nightly build loop changes a home | `main` is brought in at the start of each session, and that test runs then |
| A wrong paste | The preview, the duplicate check, and the correction window above |
| The owner's wallet is stolen | The desk uses a wallet kept for this alone, holding nothing else. Fixed deeds can't be changed even by it |
| Players' privacy | Only you see your own address. Others see "Owned", never whose wallet |
| The token | The collection is not the token, and nothing here names or hints at it (CLAUDE.md, Content guardrails) |

## The rules this branch changes

`main`'s rules stay exactly as they are. On this branch only (its note at the top of CLAUDE.md):

| Rule in CLAUDE.md | Here |
|---|---|
| Nothing in the city costs real money | Still true inside the city. An NFT bought elsewhere may open a home |
| Dorras never have a real-money value | **Kept.** Dorras never buy, price or discount an NFT |
| Only link to confirmed destinations | **Kept.** No link to the platform until the owner confirms it by name |
| No multiplayer or wallet on degenemporium.com | **Kept** |
| Nothing players type ever shows | A screen name may be typed, checked as below. Still nothing else: no typed chat |
| Cloudflare is paused | The experiment's own Worker only, deployed by hand. Automatic deploys stay off |

## Screen names (the owner's "Accept all six", 2026-12-27)

Connect wallet already works (one free signed message, 30 days, browser wallets and WalletConnect). Names don't: the game
makes them up, and nothing stops two players having the same one.

| | Question | Answer |
|---|---|---|
| 1 | How is a name picked? | Typed, with checks: 3 to 16 letters and numbers |
| 2 | Who can pick one? | Players logged in with a wallet. Guests keep made-up names |
| 3 | What counts as the same name? | Look-alikes too: `Degen`, `DEGEN` and `Deg3n` are one name |
| 4 | How often can it change? | Once every 30 days. The old name is held for 30 days |
| 5 | What if a name is offensive? | A blocked list, a report button, and the owner can reset any name |
| 6 | Does selling the home's NFT affect the name? | No. The name stays with the wallet |

How it's to be built:

- **One place decides.** The `Accounts` store is one for the whole game, so it holds the names: two players asking for the
  same one at the same moment can't both get it. Each is kept under its folded form (small letters, look-alike digits as
  letters), which is what's compared.
- **Until a player picks, they have a made-up name**, and picking can be skipped. A typed name that folds to a made-up
  one's shape is refused, so nobody passes for a guest.
- **Two blocked lists:** ordinary words in the code, and a private one that only the owner fills in, as a secret on the
  Worker, for what must not be known before launch. It's never in the repo, a log, an answer or chat.
- **Every refusal reads the same** ("That name isn't available"), so trying names can't find out what's on the private
  list. Tries are limited.
- **A reset** gives the player a made-up name and blocks the old one. It's for the owner's own wallet alone, on the page
  the deeds desk will be on (Phase 4); till then it's a page of the profile card. A reset also starts the player's 30 days.
  Typed names are off on a Worker with no owner's wallet set (`OWNER_WALLET`), so none can exist that can't be taken back.
- **Deleting a profile** leaves nothing with the wallet's address: the name is held 30 days with nobody's on it, and only a
  hash says when that wallet may pick again.
- **No filter catches everything.** Somebody has to read the reports.

Built with them (the owner's "Build names and extras"): log out everywhere, and delete my profile. Waiting for Phase 3: a
home owner's badge, off unless turned on. For later: an NFT kept in a safe wallet and played from another; a .pls name as the screen name.

## Keeping it fast

The ownership check costs no frames: it happens on the server, never in the render loop. The insides are where speed
could be lost.

- **One layout a house type, not one a house.** A single inside, drawn only for the home you're in and loaded the first
  time you go in (`lazy()`).
- **What to beat:** Degen's own rooms, measured by `docs/house-detail-plan.md`, draw 289 to 378 calls a frame on desktop
  and 190 to 248 on a phone. A deed's home draws no more than his.
- **Clicking a home** uses the houses' own outlines, worked out only when you click. The houses are merged into big
  shapes for speed, so they can't be clicked directly.
- **One marker, on the home you've picked.** No sign over every owned house.
- **The budgets don't go up** (`scripts/budget.mjs`): any lazy piece at most 60 KB, the wallet's 120 KB, the boot
  775 KB. `?fps` and `?bench` before and after each drawn phase, on the phone tier too.

## The phases

Each one stops for the owner's sign-off. The riskiest unknowns come first and the most work comes last.

- [x] **Phase 0: the ground rules** (built 2026-12-26, deployed 2026-12-27). The owner's answers below. This branch's note in CLAUDE.md. A second server config
  (`server/wrangler.estate.jsonc`) for a Worker called `emporium-estate`, with storage, address and allowed pages of its
  own. The existing `emporium` Worker's config isn't touched, and this branch's deploy Action can only reach the new
  one (`tests/estateworker.test.ts`). *Done when: the city opens at the new address, with
  nothing new in it.*
- [ ] **Phase 1: the list of homes** (built 2026-12-26, for the owner to read: [deeds-homes](deeds-homes.md)). Each home's
  ID, street, kind, place and front door, frozen in `src/data/deed-homes.json` and read through `deedhomes.ts`, which
  nothing in the game or the server loads yet. `tests/deedhomes.test.ts` works every home out again from the city
  (`deedhomesfrom.ts`) and fails if one has moved, changed size or been renumbered; `npm run deedhomes` adds new houses
  and never changes one already listed. *Done when: the tests pass and the owner has read the list.*
- [x] **Phase 2: one home, no blockchain** (built 2026-12-26; the owner, on a phone, 2026-12-27: "Feels good"). One bungalow with a door
  that locks and an inside to walk. Who owns it is made up, on the server. *Done when: it feels good on a phone, and the
  speed targets are met.*
  - **The homes**: Bungalow 1, Gate Lane (`bungalow-14`), up the road from Degen's gate, first; all sixteen bungalows
    since (the owner's call, the log's last entry). `F` at a door asks the server `GET /deeds/door?home=…&as=…` and gets one word: `yours`, `held` or `free` (`net/door.ts` the words,
    `net/deeds.ts` the server's rule). No answer, or one it can't read, and the door stays shut. The way out asks nothing.
  - **Who holds it is made up**: `DEEDS_PRETEND` in `wrangler.estate.jsonc` says `bungalow-14=tester` (and so on), and `?deeds=tester`
    in the page's address says that's you. Anyone can type that: it's a stand-in, not a lock. Phase 3 replaces both.
  - **The inside** is one layout for every bungalow, in four colour schemes (`deedroom.ts`, `deedlooks.ts`, drawn by `deedroom3d.ts`): a lounge, a kitchen, a
    bedroom and a bathroom, set under the ground beneath the house and reached by the fade (`sealed.ts`,
    `deeddoors.ts`, `deed-ui.ts`). People inside and people in the street don't see each other, nor their name tags.
  - **Measured** in a headless browser: 135 to 164 draws a frame inside on desktop (Degen's rooms: 289 to 378), 123 to
    155 on a phone (his: 190 to 248).
- [ ] **Phase 2b: screen names** (built and deployed 2026-12-27; off until the owner's wallet is set on the Worker). As "Screen names" above: picking one on the
  profile card, no two alike, the change's 30 days, the two blocked lists, reports and the owner's reset. *Done when: two
  wallets can't get the same name or a look-alike, even asking at once; a guest can't pick one; the owner has reset one.*
- [ ] **Phase 3: asking the blockchain** (built and deployed 2026-12-28, waiting for the owner's test NFT: [deeds-check-plan](deeds-check-plan.md)). The server reads one real test NFT. Tried with the right wallet, the wrong
  wallet, no wallet, after a transfer, and with the blockchain unreachable. *Done when: all five do the right thing.*
- [ ] **Phase 4: the deeds desk.** Paste, preview, confirm, the log, the backup file. The owner's wallet only.
  *Done when: the owner has linked three NFTs without help.*
- [ ] **Phase 5: finding a home.** Click a house to see its street and whether it's owned. The list of homes at the
  estate agent. Other players kept out of your home on the server's say. *Done when: two players in one city see the
  same thing.*
- [ ] **Phase 6: the review.** Security, speed, the wording, and the owner's advice from a professional. Then the
  owner's decision: go on, change it, or stop. **Nothing is sold before this.**

Later, if it goes on: more bungalows, then semis and terraces, Sunridge, Crestmont's mansions; a home's look chosen by
its holder; visitors by invitation.

## The owner's answers (2026-12-26: "Accept all seven")

| | Question | Answer |
|---|---|---|
| 1 | Where are the deeds kept? | The Worker's own storage |
| 2 | Which homes first? | Endswood's 16 bungalows: finished, near Degen's house, and few enough to do well |
| 3 | What does the NFT do? | Opens a home nobody else can use. The Dorras flat and shops stay as they are |
| 4 | Can a deed be changed after a sale? | Never |
| 5 | Who can link? | The owner's wallet only, one kept just for this |
| 6 | May the experiment's own Worker be deployed by hand, while the rest of Cloudflare stays paused? | Yes |
| 7 | Which platform? | Mintra, on PulseChain, ERC-721 (2026-12-27; it was open until then) |

## Log

- 2026-12-26: the plan written, from the talk of 2026-11-21 and 2026-12-25 and a read of the code. Nothing built.
- 2026-12-26: the owner accepted all seven proposed answers. Phase 0 built: the branch's note in CLAUDE.md, the new
  Worker's config, and this branch's deploy Action pointed at it alone (as it stood, run from here it would have
  replaced the `emporium` Worker). Not deployed: that needs the owner's word.
- 2026-12-26, found on the way: Cloudflare's Workers Builds is still connected to the repository. It tries to build
  `emporium` on every push, this branch's too, and fails each time. It should be disconnected in the dashboard, as
  `server/README.md` says, before this branch goes further. The deploy Action's Cloudflare keys are in place; its last
  runs (November) failed on the server's type check, which passes now.
- 2026-12-26: the owner's "Not yet" to the first deploy, and yes to Phase 1. Built: 416 homes on 38 streets (this plan
  had said 382: Crestmont's 34 estate houses were missed). Nothing in the game changes.
- 2026-12-26: the owner's "Start Phase 2". Built and tried here against the Worker run locally, not deployed. Found on
  the way:
  - **The game server didn't start at all**, this one or `emporium`: the golf course's ground was missing from it since
    the course was built. Fixed on this branch (`server/src/index.ts` loads `golfbake.ts` first).
  - **It still can't be deployed: it takes too long to start.** Cloudflare refuses a Worker that needs more than 1 second
    to start. This one took about 13 seconds of processor time here, or 2.5 with the site's baked data handed to it:
    it works out every solid in the city as it loads. That has to be done when it's built instead, before the first
    deploy. Not started: the owner's call.
  - On an upright phone, picking Multiplayer in the start menu took a visitor who was online offline (`online.ts`: the
    hidden switch flipped). Fixed on this branch; `main` has it too.
- 2026-12-26: the owner's "Add a loading screen as the server starts with a loading bar". Built: picking Multiplayer turns
  the title screen into a loading screen until the server has him in a city (`docs/guide/menus.md`, "The start menu").
  It doesn't change the 1-second start limit above: Cloudflare checks that when the Worker is deployed, before any
  visitor could see a loading screen.
- 2026-12-26: the owner's "Fix server start". The city's walls and its ground's heights are worked out when the server is
  built (`npm run server:walls`, into `server/walls.txt`, not kept in git) and only read by the server, when its first
  room opens (`net/walls.ts`). Its start went from about 13,000 ms of processor time here to 26 (Cloudflare's limit is
  1,000; `wrangler check startup` agrees, 28 ms). The city and the server run the same rules for what a shot meets
  (`shotray.ts`), and `tests/serverwalls.test.ts` holds their answers together and the city's code out of the server.
  `wrangler.jsonc` wasn't given the step, so `emporium` can't be built from this branch: only `emporium-estate` can.
- 2026-12-26: the owner's "Improve the bungalow", the camera first. In its tight corners he vanished or his head filled
  the view. Now, stood still there, the camera comes round to the side with room (as in the Emporium's tight spots; a
  moment after you last looked by hand, and never while he walks); its seats pick a view from beside or in front of him
  when the wall's close behind (`walk.ts` `ROOM_SQUEEZE`, `pickBenchYaw()`); and the inside doorways are taller, as their
  tops filled the view (`deedroom.ts` `OPENING_H`). He comes in looking across the
  lounge.
- 2026-12-26: the owner's "Four colour schemes". One room and one set of furniture, painted four ways: harbour (the first
  home's, as built), orchard, sunset, midnight (`deedlooks.ts`: walls, floors, sofa, rug, curtains, kitchen, bed, door).
  Four bungalows each, no two alike within 28 tiles; `lookOf()` says which, and a home's never changes once it's sold.
  Going into a home of another scheme paints the room again, at no more draw calls.
- 2026-12-26: the owner's "A" to making the other fifteen bungalows' doors work. All sixteen are in `DEED_DOORS`, each with
  its room under its own house, clear of the others. On the experiment's Worker the made-up `tester` holds fourteen;
  `bungalow-10` (Field Lane) is a made-up neighbour's and `bungalow-12` (Poppy Gardens) nobody's, so both locked answers
  can be tried. Still nothing real: no wallet, no NFT.
- 2026-12-27: the owner's "Deploy emporium-estate". Out at https://emporium-estate.144collective.workers.dev by the "Deploy
  game server" Action, run by hand on this branch. Its first run stopped before uploading: `ubuntu-latest` had become
  Ubuntu 26.04, which the textures' browser doesn't run on, so the Action is on 24.04 as "Build site" is. Cloudflare
  measured the start at 10 ms (it allows a second). Tried on the live address in a headless browser: five homes'
  doors gave the right answer, and another site's page is refused. `emporium` wasn't deployed. Left: the owner's
  phone.
- 2026-12-27: the owner tried the door on a phone: "Feels good". Phase 2 done (its draws were under Degen's own rooms'
  already). The old `emporium` address, which has no game server answering, is left alone (the owner's call). Phase 1's
  list is still to be read by the owner. Phase 3 waits for the platform's answers and the owner's go-ahead.
- 2026-12-27: the owner's platform is Mintra (above). Five of the seven questions are answered well enough; two things are
  left to ask it (the max supply, and `devMint` before the window opens). Nothing launched, bought or signed.
- 2026-12-27: the owner asked for screen names nobody else can have, before Phase 3, and accepted all six suggested
  answers. Written down as Phase 2b; nothing built.
- 2026-12-27: the owner's "Build names and extras". Built, not deployed. Tried against the Worker run here with throwaway
  wallets: two asking at once for `Trench` and `TR3NCH`, one got it; every refusal read the same; in one city a name
  picked by one player showed to the other, was reported, and was reset by the owner's wallet, all without a reload.
  `NAMES_BLOCKED` and `OWNER_WALLET` are the owner's to type in, in Cloudflare.
- 2026-12-27: the owner's "Deploy emporium-estate" for Phase 2b. Out, its start 20 ms. On the live address: names off (no
  owner's wallet set yet), log out everywhere and delete work, homes' doors as before. One delete in the first minute
  came back a server error while the new version took over; every one since has worked. Left: the owner's two secrets,
  then a name picked with a real wallet app.
- 2026-12-27: `main` brought in, 29 changes (Ironside Works, Larkhill, Lot 9's story, the video editor, Degen's model),
  names left off for now (the owner's call). Nothing went the other way. Two things came of it. The page and the boot
  were over their budgets in a build with a game server: the online parts are one chunk now (`netparts.ts`,
  `walletstart.ts`), a home's walls load with its door (`sealedroom.ts`), the fitting room's swatches and names and the features'
  "stops" lines are out of the boot and the page (`net/swatches.ts`, `live.ts`), and no budget was raised. And the
  server refused anyone as deep as Tallow Row, so the others saw him stood still by the caravan: it takes that depth now
  (`protocol.ts` `DEEPEST`).
- 2026-12-28: the owner's go-ahead to deploy the city with `main` in it. Out, its start 8 ms. On the live address: homes'
  doors and log-ins as before, names off, and of two players in one city, the one who went down to Tallow Row and walked
  along it was where the other's browser was told. `main` has one newer change (its faster start's last polish), not in.
- 2026-12-28: the owner's "Plan Phase 3". Written as [deeds-check-plan](deeds-check-plan.md), with six questions. Nothing built.
- 2026-12-28: joined with the `multiplayer` branch (the owner's "Homes into multiplayer"): PvP, grenades and the kill
  leaderboards in one build with the homes. The server starts `multiplayer`'s way (`server/src/door.ts`: a city loads as
  its room opens), as PvP needs the city's own ground and places; the packed walls went. A home is safe: nobody inside
  one hurts anyone, or is hurt. On `emporium-test` the same day.
- 2026-12-28: the owner's "Accept all six and build". Phase 3 built and tried here against a pretend PulseChain; not deployed.
- 2026-12-28: the owner's "Deploy emporium-estate". Phase 3 out, its start 18 ms. On the live address: the login names
  PulseChain, `bungalow-14` says nobody holds it (no `DEEDS_TEST` yet), the made-up homes as before. For the first minute
  the old version still answered now and then. PulseChain itself hasn't been asked yet: that starts with the owner's setting.
- 2026-12-28: Phase 3 brought into `multiplayer`. `emporium-test` keeps made-up holders for all its homes; only
  `emporium-estate` asks PulseChain.
- 2026-12-28: before making any NFTs the owner asked for a picture of each home and an address for it. Homes only for now, the
  sixteen bungalows first ([home-cards-plan](home-cards-plan.md)): number plates, addresses, sixteen cards and their words made
  for the owner to approve. Nothing uploaded, minted or deployed.
- 2026-12-28: the owner's "Approve all 16 cards". Their numbers, 1 to 16, are settled. The door numbers still aren't deployed.
- 2026-12-28: the owner's "Deploy emporium-estate". The door numbers and addresses out, with `main`'s faster start in it. On the live
  address all sixteen doors say their address, inside 320 px; the homes' answers as before. PulseChain still not asked: no `DEEDS_TEST`.
- 2026-12-28: the owner looked round the sixteen homes on the live site: "All looks right". Next, one NFT the owner already holds
  linked to `bungalow-14` (`DEEDS_TEST`, the owner's to type in).
- 2026-12-28: the addresses, number plates and cards brought into `multiplayer`. It has its own fix for the server's slow start
  (`server/src/door.ts`, `scripts/bake-server.mjs`), so `serverwalls.mjs`, `net/walls.ts` and their test stay out of it.
- 2026-12-28: before linking a real NFT the owner asked for an estate agent's: a menu of homes and prices, Buy on Mintra, and an
  office in the city. Written as [estate-agent-plan](estate-agent-plan.md), with seven questions. It takes in Phases 4 and 5. Nothing built.
- 2026-12-31: the owner: "Build the menu". Endswood Homes built as [estate-agent-plan](estate-agent-plan.md)'s step 1, a preview with made-up owners and
  prices. `main` brought in the same day. Not deployed.
- 2026-12-31: the owner's "Deploy emporium-estate" from the homes' own branch was refused by Cloudflare (its config was older than
  the live site's storage, `v3`): `emporium-estate` has run `multiplayer`'s build since 2026-12-28. Nothing changed on the live
  site. On the owner's "Join and test" `multiplayer` was brought into the homes' branch, with the menu on top. **Before any
  deploy, look at what's live first:** deploy `emporium-estate` only from a branch that has the latest `multiplayer` in it.
- 2026-12-31: found on the way: on a phone, online, any tap in the hub closed it (the emotes kept in it were folded by a tap
  outside them). Fixed in CityMap.astro.
- 2026-12-31: the joined game's checks: 3,658 tests pass in both worlds; the play-through's scenes foot, home, car, guns, wake and
  metro pass. Waiting to be brought into `multiplayer` and deployed from there.
- 2026-12-31: the owner's "Deploy from here": `multiplayer` brought up to the homes' branch and `emporium-estate` deployed from it. Checked
  live on a phone's screen: Play, the menu, a home, the way there, still online; a tap in the hub leaves it open.
- 2026-12-31: the owner: "Bring the homes menu into multiplayer". Brought in, not deployed. The start sat 0.02 KB under its limit,
  so the pool cue's rules load with the first game of pool. The server's shot boxes (`server/walls.txt`, made by its build) had
  been kept in git by mistake: taken out. Checked online on a computer and a phone: the menu, a home's page, Take me there.
- 2026-12-31: the owner: "Use Page Turners". The office built there ([estate-agent-plan](estate-agent-plan.md) step 2). Not deployed.
- 2026-12-31: the owner: "Build round 1, then put it all live together". The office's first polish built ([estate-agent-plan](estate-agent-plan.md)
  step 2b), for `multiplayer` and `emporium-estate` with the office. Deployed the same day; checked live on a phone's screen: the office's
  door, two window cards and their pages, the labels ("safe in here" inside 10 Gate Lane), still online.
- 2026-12-31: the owner: "Build round 2 with your picks once round 1 is live", then "Build round 3 with your picks straight after round 2".
  The office's inside, then the show home behind it, built ([estate-agent-plan](estate-agent-plan.md) steps 2c and 2d).
- 2026-12-31: the owner: "Deploy emporium-estate when the tests pass". Both deployed, with `multiplayer`'s lower crouch and shots stopping
  on parked bikes. Checked live on a phone's screen: in by the door, the desk's menu, the show home repainted, back out, still online.

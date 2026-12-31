# The test NFT: one real door, proved

> The deeds experiment's branch only ([deeds-plan](deeds-plan.md)). Round 4 of the homes: the owner's "Plan the test NFT", 2026-12-31. **A plan:
> nothing here is made, linked or bought yet.** The steps are the owner's to do, in their own wallet; the city never asks a wallet for a transaction.

**The point:** one throwaway NFT, made on Mintra, opens 1 Gate Lane (`bungalow-14`) for the wallet that holds it, and for nobody else. Nothing to
build: the server has been able to since 2026-12-28 ([deeds-check-plan](deeds-check-plan.md)).

## Found while planning (2026-12-31)

Read in Mintra's published contract code (its Launchpad V2 factory, verified on PulseChain's explorer) and tried from here:

- **Our reader works on a real Mintra NFT.** The server's own `chain.ts`, asked about somebody's one-of-one on PulseChain: "yours" to its holder,
  "held" to anyone else, "nobody's" for a number not minted, in about a second. Not tried from Cloudflare, nor the second node.
- **An allowlist by itself keeps nobody out.** The contract writes the list down but only uses it to let people past a token gate; with no gate,
  anybody can mint. Don't count on it, for the test or for the sixteen.
- **A mint window does.** `mint()` refuses before the start; the maker's own free mint (`devMint`) ignores the window. So: a start far off, and
  mint them all yourself at once. When the supply's all minted, nobody can ever mint another.
- **The supply can't change** after it's made, and **nor can the address of the pictures and details** (no function sets either). Good for buyers; a
  mistake in them is for good.
- **Making one costs only the network fee**: 770 to 2,200 PLS in the last six (Nov 2025 to Nov 2026), and about 90 PLS to mint.
- Not seen: the form's own labels (it shows once a wallet's connected).

This answers the owner's three questions for Mintra (lock the supply at 16, mint before anybody else, pages that don't move) but for the last:
a page's address is the collection's and the number, neither of which can change, but keeping its site's addresses is Mintra's to say.

## The steps

| | Who | What |
|---|---|---|
| 1 | Owner | A wallet for it, on PulseChain, with about 5,000 PLS |
| 2 | Owner | Mintra's Launchpad: ERC-721, supply 1, per wallet 1, free, burnable, mint window opening a year off. A plain picture and name |
| 3 | Owner | On its page, mint the one to yourself |
| 4 | Owner | Gives the collection's address (public; never a key, a recovery phrase, or the token's address) |
| 5 | Claude | Reads it on PulseChain, before anything's linked: an ERC-721, supply 1, number 1 held by a wallet and not a contract |
| 6 | Owner | Cloudflare, `emporium-estate`, Settings, Variables and Secrets: a **Secret**, `DEEDS_TEST` = `bungalow-14=<that address>:1` |
| 7 | Both | The tries below |

## The tries

| | Who's at 1 Gate Lane | The door |
|---|---|---|
| 1 | Not logged in | Log in with your wallet |
| 2 | Logged in with another wallet | Locked, somebody else's |
| 3 | Logged in with the wallet that holds it | Opens |
| 4 | The NFT sent to the second wallet | Shut to the first within 5 minutes, open to the second within 30 seconds |
| 5 | The setting deleted | Nobody holds this home yet |

Then burn it, and delete the setting. The sixteen real ones are the next round, with their own yes.

## Stop if

- Mintra or the wallet asks for a recovery phrase, or to approve an address not on Mintra's Contracts & network page.
- The fee's far over the ones above, or the network isn't PulseChain (369).
- The door opens for anybody else: delete `DEEDS_TEST`, which shuts it at once.

## The owner's to settle

1. **Which wallet:** a new one with only the fee in it (pick: a wallet that makes a collection is public for good), or their usual one.
2. **What it looks like:** a plain "Door test" picture, with no name of the city's on it (pick), or 1 Gate Lane's own card.
3. **The hand-over try (4):** do it, with a second wallet (pick), or leave it.
4. **After:** burn it once everything's passed (pick), or keep it for later tests.

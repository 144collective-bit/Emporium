# Linking all sixteen homes, and an early safety check

> The deeds experiment's branch only ([deeds-plan](deeds-plan.md)). Round 5 of [homes-next-plan](homes-next-plan.md), made ready before the NFTs are:
> the owner's "Build linking and safety", 2027-01-01. **Live on `emporium-estate` since 2027-01-01, and switched off: nothing is linked until the owner pastes an address, and the test
> NFT ([test-nft-plan](test-nft-plan.md)) still comes first.**

## The one setting

| Cloudflare, `emporium-estate`, *Settings*, *Variables and Secrets* | |
|---|---|
| Name | `DEEDS_HOMES`, type **Secret** |
| Value | The collection's address, and nothing else |

- Which NFT is which home was settled with the cards: numbers 1 to 16 (`homenfts.ts`). So the address is all there is to type.
- **It's the off switch too:** delete it, and the homes are as they were.
- Mistyped, every door says it can't check, and opens to nobody.
- With it set, `DEEDS_TEST` counts for nothing, and no home is made up any more.

## Before it's pasted

`npm run deedcheck -- <the address>` reads the collection with the server's own code and says, home by home, whether it's right: one of a kind, sixteen
at most, all made, each naming its own home, each in a wallet and not a contract. It only reads, and never prints who holds one.

## Each NFT has to say which home it is

Its details carry a **Home ID** (`docs/home-cards/metadata`), and it has to be the home it's linked to. **If one's wrong, that home stays shut and the
other fifteen work.** They're read once, from IPFS, where what's at an address can't change; then kept for good. Nothing but `ipfs://<folder>/<its own
number>.json` is ever fetched, so a collection can't send the server anywhere else. It guards against a slip, not a thief.

## The safety check

| | Looked for | Found | |
|---|---|---|---|
| 1 | Getting into a home that isn't yours | **Yes.** The door asked the server, but the game room believed any page that said its player was inside. A page that had been tampered with could appear in anybody's home | **Fixed:** the room asks for itself, by the login's own wallet, before anybody's inside a linked home (`homepass.ts`) |
| 2 | Finding out whose wallet holds one, from the game | No. The menu, the doors, the players' list, the leaderboards and the logs never have a wallet in them | Nothing to do |
| 3 | ...and from outside it | Anybody can look up an NFT's holder on PulseChain. Seeing a player use that home's door ties their screen name to that wallet | Can't be stopped: it's how NFTs are. Buyers should be told (round 7) |
| 4 | A false website getting somebody's login | Possible. The login message named our address, but not in the form wallets check by themselves, so a wallet wouldn't warn. It can't move an NFT or money; it could open the door and play as them | **Fixed** (the owner's "Change login message", 2027-01-01): the standard form, below |
| 5 | The menu asking too much of PulseChain | Yes, as it would have been: its node keeps sixteen questions sent together waiting over 9 s | **Fixed:** in fours, under half a second |
| 6 | Cloudflare's free limits | One look at sixteen homes could have gone over the 50 fetches it allows | **Fixed:** never over 50, tested |
| 7 | A wallet that is a contract (a Safe) | Can't log in, so its home wouldn't open | Say so to buyers (round 7) |

It isn't the review: that's round 7, with somebody from outside to look too.

## The login message

To the letter of the standard for logging in with a wallet (ERC-4361; `net/auth.ts` `signInMessage()`): our address on the first line, the wallet's
with its capitals, when it was made and when it runs out (ten minutes, as before). A wallet that follows the standard checks that the site asking is
the one named and warns, or refuses, if it isn't; one that doesn't shows it as it did. **The first line has to say "Ethereum account"**, whatever the
network: those are the words wallets look for. So the card says that's normal, and only to sign if it names our address. Nobody's logged out by it.

## Left

- [ ] The test NFT, then the sixteen: [test-nft-plan](test-nft-plan.md).
- [ ] The address checked, then pasted by the owner.
- [ ] A real wallet logged in with the new message, by the owner, before any home's sold.
- Not tried: the second node and the IPFS gateways, which this workspace can't reach; a real collection of sixteen, as there isn't one.

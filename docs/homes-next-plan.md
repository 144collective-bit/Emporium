# The homes: what comes next

> The deeds experiment's branch only. The owner's "Plan what comes next while we wait", 2026-12-31. **Rounds 2 and 3 are
> built (the owner's "Build the menu and the cars together", the same day), live on `emporium-estate` since 2027-01-01.**

| | Round | Who | Waits for |
|---|---|---|---|
| 1 | Try it on a real phone | Owner | The deploy |
| 2 | **The menu tells the truth** (below) | Claude | A yes |
| 3 | `main`'s car updates brought in (14 commits on 2026-12-31) | Claude | A yes; can go out with 2 |
| 4 | The test NFT ([test-nft-plan](test-nft-plan.md)) | Owner makes it, Claude checks it | The owner |
| 5 | All sixteen linked by one setting, with an early safety check ([homes-link-plan](homes-link-plan.md)): live 2027-01-01, off until the address is pasted | Both | 4 passed |
| 6 | Real prices, read from PulseChain; Buy still off (step 4) | Claude | 4 passed |
| 7 | The review: security, speed, wording ([buyers-notes](buyers-notes.md), drafted), proper advice on selling (step 5) | Both | 5 and 6 |
| 8 | The owner's switch: Buy on | Owner | 7 |

## Where it stands (2027-01-02, this chat closed: start here)

Linking, the login message, the phone fixes and `main`'s new cars are live on `emporium-estate` and on `multiplayer`. **No home is linked, no price is
real and Buy is off.** Nothing below is started; each waits for the owner's yes.

- [ ] **The owner logs in with a real wallet, on a phone.** The message should start with `emporium-estate.144collective.workers.dev`. It matters more
  now that playing online takes a wallet ([multiplayer-plan](multiplayer-plan.md)).
- [ ] **The test NFT:** the owner makes it on Mintra and pastes the collection's address; then it's linked and the door tried ([test-nft-plan](test-nft-plan.md)).
- [ ] **Tanks and army trucks seen by other players** (suggested, not agreed): nobody sees you in one taken from the air base ([car-models-plan](car-models-plan.md)).
- [ ] **The buyers' notes:** approved as a draft; the owner's questions at the end of it are open ([buyers-notes](buyers-notes.md)).

## Round 2: the menu tells the truth

**Why:** a locked door gives the server's real answer; the menu's owners are made up (`homesale.ts` `PREVIEW`). At one home the two can disagree.

1. One new answer from the server: how all sixteen stand, as a door would say it. Never whose wallet, in the answer or a log. Read once and kept a few
   minutes for everybody; the same limits on asking as a door; `yours` only to a login that holds it.
2. The menu shows it: Nobody's yet, Owned, In a contract, Yours. "Yours" lists what the wallet really holds. No answer: "Can't check right now", never a guess.
3. "I've just bought a home" really asks again, a few times a minute at most.
4. The Preview line changes to say only that sales aren't open. No For sale, no price and no link until round 6.
5. On `emporium-estate` the holders are still the pretend ones (`DEEDS_PRETEND`) until 5: so it's the same answer as the doors, not yet the blockchain's.
6. Checked: logged out, logged in, holding none, one and several; the server slow or away; two players; both world sizes and the play-through.

## Settled

The menu and the cars together (the owner's). Logged out, the menu shows which homes are taken: my pick, the owner didn't say otherwise.

## Looked at, once built

The start's "600 Dorras to start" covered the last lamp's reward in a play-through (`npm run smoke`): it now waits for a line already up
(`tycoon-boot.ts`).

390 and 1024 wide, as a made-up owner and as a stranger: the list, a home's page, Yours, *I've just bought a home*, locked doors, and the server
away. Another site's page is refused (403), and nothing but reading (405). One home linked to a dummy collection that can't be reached said
"Can't check now", the rest as they were. Not tried: a real login holding a real NFT, which is round 4. Main's bridges now draw after the start:
766.9 KB of 775, from 773.6.

# Before you buy a home: the notes for buyers

> The deeds experiment's branch only ([deeds-plan](deeds-plan.md)). **A draft, approved as one by the owner ("Approve buyers' notes", 2027-01-01): not on the site,
> not in the game, not legal advice.** It's for the review (round 7 of [homes-next-plan](homes-next-plan.md)), and goes in only on the owner's word.
> No price, no value and no resale in it, on purpose.

## The draft

**What you get**
- An NFT that opens the front door of one home in Sector 7. Its address is on its card.
- It's a place to go in a game. It isn't property, and nobody's promising it will be worth anything.

**How it opens**
- Log in with the wallet that holds it. That's one free signature: no transaction, no gas.
- Only sign if the message names our address. We never ask for your recovery phrase or your private key.
- Move the NFT and the door goes with it: shut to you within about 5 minutes, open to its new holder soon after.
- If PulseChain can't be reached, the last answer stands for up to an hour. After that the door says it can't check, and stays shut until it can.

**What other people can see**
- Anybody can look up which wallet holds an NFT on PulseChain. That's how NFTs work, and we can't hide it.
- The game never shows your wallet. But if someone sees you go in at your door, they can look up that home's NFT and match your screen name to that wallet.
- If that matters to you, hold it in a wallet you use for nothing else.

**Which wallets work**
- An ordinary wallet, whose own key signs.
- A shared or contract wallet (a Safe, for one) can't log in, so its home wouldn't open.

**Where you buy**
- On the home's own page on the marketplace, from your own wallet. The game never takes a payment and never asks your wallet for one.
- Check the collection's address against the one the game shows before you pay.

## Where each line comes from

| Line | Checked against |
|---|---|
| Free signature, our address | `net/auth.ts` `signInMessage()`, `tests/login.test.ts` |
| 5 minutes; open to the next soon after | `server/src/holders.ts` `YOURS_FOR` (5 minutes), `LOCKED_FOR` (30 seconds) |
| An hour, then shut | `server/src/holders.ts` `STANDS_FOR`, [deeds-check-plan](deeds-check-plan.md) |
| Wallets never shown; holders are public | The safety check, [homes-link-plan](homes-link-plan.md), lines 2 and 3 |
| Contract wallets | The same, line 7 |

Two lines aren't true yet: the collection's address isn't shown anywhere in the game, and the door after a real sale hasn't been tried (the test NFT,
[test-nft-plan](test-nft-plan.md)).

## For the owner to answer before it's used

- [ ] If the game closes or the homes change: what are buyers told?
- [ ] What may a holder do with the picture on the NFT?
- [ ] Is there an age to buy, and who answers a buyer with a problem?
- [ ] Is it shown in the home's page, above Buy, or as a step to agree to? (Suggested: a short version above Buy, the whole of it a tap away.)
- [ ] Somebody qualified reads it. These are questions about selling to the public, and not ones to settle here.

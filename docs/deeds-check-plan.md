# Phase 3's plan: asking the blockchain who holds a home

> **The deeds experiment only** ([deeds-plan](deeds-plan.md)): its own branch and Worker, never `main`, never
> degenemporium.com. Written 2026-12-28. **Steps 1 to 4 are built (the owner's "Accept all six and build", 2026-12-28): all of A.** Deployed 2026-12-28 on the owner's yes. Waiting for the owner's `DEEDS_TEST` and their own try.

## What changes for a player

Today the bungalows' holders are made up, and `?deeds=tester` in the address opens them. After Phase 3, **one** home asks
for the real thing: a wallet, logged in, that holds that home's NFT.

1. You log in with your wallet, as now: one free signed message. No transaction, no gas.
2. You press `F` at the door.
3. The game server asks PulseChain who holds the home's NFT.
4. If it's your wallet, the door opens. If not, it says why.

The wallet isn't asked for anything at the door.

## What the door says

| What the server finds | The door |
|---|---|
| Your wallet holds the NFT | Opens |
| Somebody else's does | Locked · this home is somebody else's |
| No NFT is linked, or it was burned | Locked · nobody holds this home yet |
| You're not logged in with a wallet | Log in with your wallet to use this door |
| A contract holds it, as in a Mintra auction | Locked · this home's NFT is in a contract, as in an auction |
| PulseChain can't be reached, and there's no recent answer | Can't check this door right now · try again |

**Only the first one ever opens a door.** An error, a strange answer or silence never does.

## How it works

```
Browser                     emporium-estate                          PulseChain
-------                     ---------------                          ----------
F at the door,   ------->   1. whose login is this? (the Accounts store)
with the login              2. which NFT is this home's? (a setting)
                            3. a recent answer kept? use it
                            4. if not: who holds NFT no. 1?  ----->  reads it (free, no key)
opens / Locked   <-------   5. one word back               <-------  an address
```

- **The page says who you are with its login**, never with an address typed or sent. `?deeds=` counts for nothing at a
  real home.
- **Only one word goes back.** Never the holder's address.
- **PulseChain's side learns nothing about the player:** it's asked about an NFT, by Cloudflare. No player's address, name
  or internet address is in the question.
- **It costs no frames.** All of it is on the server, once, when a door is knocked on.

### How long an answer is kept

| | Kept |
|---|---|
| "It's yours" | 5 minutes. So a seller can still get in for up to 5 minutes after selling |
| Any "Locked" | 30 seconds. So a new holder isn't kept waiting |
| The last good answer, when PulseChain can't be reached | 1 hour, then the door says it can't check |

Answers are kept by home and shared by everybody, so a crowd at one door asks PulseChain once. Somebody already inside when
the NFT is sold stays until they walk out. Keeping other players out of your home is Phase 5.

### Asking two places

PulseChain's own public address is `rpc.pulsechain.com`. It's free and needs no key, but I found no published limits or
promise that it stays up. So there's a second one to ask when the first doesn't answer. From either, an answer counts only if:

- it says it's PulseChain (chain 369), not the test network;
- it isn't running behind: its newest block is under 2 minutes old, so it can't bring back an old holder;
- it has exactly the shape of an address.

## Linking the one test home

The deeds desk is Phase 4. Until then the link is one setting that the owner types in Cloudflare, beside the two for
names: `emporium-estate` → *Settings* → *Variables and Secrets* → *Add*, type *Secret*.

| Name | Value |
|---|---|
| `DEEDS_TEST` | `bungalow-14=<the collection's address>:<the NFT's number>` |

- It's a *Secret* because a deploy would wipe a plain variable, and so it isn't in the repo. The address itself is public.
- **It's the off switch too:** delete it and the home goes back to "nobody holds this home yet".
- A home in `DEEDS_TEST` never falls back to a made-up holder.
- It takes one home only. More than one waits for Phase 4's checks and log.
- Mistyped, every home's door says it can't check, so a slip shows at once and opens nothing.

## Found while planning

- **`wallet.ts` can still ask a wallet for a payment** (`pay()`, left from the retired plot sales). Nothing calls it. This
  branch promises never to, so Phase 3 takes it out, with a test that keeps every kind of transaction request out.
- **The login message names the test network** (chain 943) though the NFTs are on PulseChain (369). It proves the same
  address either way, but it would puzzle a player. Question 6.
- **WalletConnect asked phone wallets for leave to send transactions** (found while building): its library's usual list, though
  the site never used it. It asks only for the signed login now. A phone linked before keeps its old list until it's
  linked again.
- **Safe and other contract wallets can't log in:** the server only reads an ordinary wallet's signature. An NFT kept in one
  can't open a door yet.
- **This workspace can't reach PulseChain** (its network settings). I can build and try everything here against a pretend
  PulseChain, but the first real answer comes from the deployed Worker.

## The steps

- [x] **1. The reader** (`server/src/chain.ts`, its rules DOM-free in `net/`): asks who holds one NFT, two places, the
  checks above. Tests with a pretend PulseChain that lies, lags, times out and talks nonsense.
- [x] **2. The answers kept** (a new store on the Worker, `Deeds`): the times above, one question at a time a home, and
  a limit on how often one visitor can knock. Phase 4's deeds and log go in it later.
- [x] **3. The door**: `/deeds/door` reads the login; the page sends it and has the two new lines. `?deeds=tester` keeps
  working at the other fifteen bungalows. `pay()` comes out.
- [x] **4. Tried here from end to end**: two made-up wallets and the pretend PulseChain, through all the cases below. The full tests,
  the budgets (none raised), the guide's pages.
- [ ] **5. Deployed**, on the owner's yes. Then the owner's own try.

My part is about 1 to 2 hours, most of it tests and the deploy. No new account, key or cost that I know of.

**One thing about step 2:** a Worker that has gained a new store may not be able to go back to an older version with
Cloudflare's rollback button. The way back would be a new deploy, or the off switch above. I'll check Cloudflare's rule
before that deploy.

## Done when

The plan's five, and three more:

| | The try | What should happen | Where |
|---|---|---|---|
| 1 | The wallet that holds it | Opens | Here, then the owner's phone |
| 2 | Another wallet | Somebody else's | Here, then the owner's phone |
| 3 | No wallet | Asked to log in | Here, then the owner's phone |
| 4 | After the NFT moves to another wallet | The new one gets in within 30 seconds; the old one is out within 5 minutes | Here, then the owner's phone |
| 5 | PulseChain out of reach | The last answer for an hour, then "can't check" | Here only |
| 6 | An NFT that's burned, or a wrong number in the setting | Locked | Here only |
| 7 | A forged, old or logged-out login | Never opens | Here, and by me on the live address |
| 8 | A transaction request, anywhere in the site | There is none | A test |

## What the owner does

1. Answers the questions below.
2. Has one NFT on PulseChain in a wallet of their own. It isn't sold, and nothing needs to be listed.
3. Types `DEEDS_TEST` in Cloudflare.
4. Tries the door on a phone. For the fourth try, sends the NFT to a second wallet of their own (a normal transfer, in the wallet's
   own app, with a small network fee).

**Never needed:** a private key, a recovery phrase, or any approval beyond the free login message. If something calling
itself Sector 7 asks for one, it isn't us.

## Still to ask Mintra (it doesn't hold Phase 3 up)

Its docs, read again on 2026-12-28, don't say:

1. Can the max supply be raised after launch, or locked for good?
2. Does `devMint` work before the public mint opens?
3. What's the address of the contract that holds an NFT at auction?

Its docs do list **Burnable** as a choice when making a collection. Leave it off: a burned NFT is a home nobody can ever open.

## Questions for the owner (answered 2026-12-28: A to all six)

| | Question | Suggested | Or |
|---|---|---|---|
| 1 | Which NFT do we test with? | **A.** Any one-of-a-kind (ERC-721) NFT on PulseChain that you already hold | **B.** Mint one cheap one on Mintra. **C.** Wait for the homes' collection |
| 2 | Which home? | **A.** Bungalow 1, Gate Lane, up the road from Degen's gate | **B.** Another bungalow |
| 3 | How soon must a seller be out? | **A.** 5 minutes | **B.** 1 minute, asking PulseChain more often |
| 4 | Who's asked second, if PulseChain's own address doesn't answer? | **A.** PublicNode's public address for PulseChain | **B.** Nobody: the door waits. **C.** A paid service, with a key kept as a secret |
| 5 | What do the other fifteen bungalows do meanwhile? | **A.** Stay made up, for trying | **B.** All locked |
| 6 | Which network does the login message name? | **A.** PulseChain, where the NFTs are | **B.** The test network, as now |

## As built (2026-12-28)

- An older block never replaces a newer answer, so a node that's behind can't bring back whoever sold the home.
- The door waits 7 seconds for the server (it was 6): two nodes get 2.5 seconds each.
- 40 knocks a minute from one internet address.
- **Tried here**, the server running against a pretend PulseChain: the right wallet, the wrong one, none, forged and
  logged-out logins, a sale (the new holder in after 30 seconds, the old one out), out of reach, the second node, an auction,
  burned. Then at the door itself in a browser, on a desktop and a 320 px phone. The 5 minutes and the hour are held by
  the tests' own clock. No wallet's address was in the server's log.
- **Not tried:** the real PulseChain, a real wallet app, a real phone.

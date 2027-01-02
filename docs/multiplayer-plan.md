# Sector 7 multiplayer: the plan

Agreed with the owner. Multiplayer ships in phases, each as a public beta,
clearly labelled. This file is the reference; update it as decisions change.

**Status: testing on workers.dev** (owner's call). Multiplayer runs only on
https://emporium.144collective.workers.dev (the Worker in `server/`, which
serves its own copy of the site). degenemporium.com on Hostinger is built
without the game server and stays single-player.

**Where it's going** (the owner's call, 2026-12-28): get multiplayer working and
polished on the `multiplayer` branch, which has the homes (`docs/deeds-plan.md`)
in it since that day. Later, degenemporium.com runs multiplayer only, and the solo
city goes offline, back into production, while its story is made. Nothing of that is
live yet: it waits for the owner's word on that step, and on whether the homes go too.

**The launch** (the owner's picks, 2027-01-01): first the load test and the playtest
([playtest](playtest.md)). **Playing online takes a wallet, at launch too** ("It's safer that way"): no guests, and
bans go by wallet. The NFT homes don't launch with it: they stay switched off. None of this is the word to go live.

## The load test

`npm run loadtest` (`scripts/loadtest.mjs`): scripted players fill a city on a local copy of the server and play
it. First run, 2027-01-01, 16 players, 15 s out on the streets, then 50 s in one fight (973 shots, 131 kills):

| | Streets | One fight |
| --- | --- | --- |
| Snapshots a second, each (15 asked for) | 14.6 | 14.4 |
| Gap between them, ms (half, 99%, worst) | 68, 73, 79 | 69, 77, 83 |
| Game clock against real time | 1 | 1 |
| Processor, % of one core of the test machine | 11 | 15 |
| Down to each player, KB a second | 10.9 | 13.9 |

No snap-backs, nobody cut off, and a 17th player gets City 2. The city sends about 350 messages a second to the
server.

- **Not covered:** the internet between (no lag or loss here), Cloudflare's own machines, browsers drawing 16
  players (phones above all), vehicles, more than one busy city, hours of play. The playtest is for those.
- **The hosting**, worked out from Cloudflare's prices that day (20 messages count as one request): a full city
  takes about 63,000 requests an hour. The free plan's 100,000 a day is about an hour and a half of one full city.
  On the paid plan, past what's included, that's about 1.5 US cents an hour for each full city ($0.15 a million requests,
  $12.50 a million GB-s). Left out: the site's own visits, the profiles' and boards' writes.

## Testing on workers.dev

The server was parked while the city grew. Getting it fit for today's city:

1. **The server fits today's city** *(built)*:
   - The world is the walkable world (`WORLD_BOUNDS`), not the old
     downtown box: players in The Trenches, Westlake Park, the airport or
     the kart park were dropped without a word.
   - How you're getting about rides in the controls' flags (`MODES`: walk,
     drive, kart, fly, ride, fight), each with its own top speed (`SPEEDS`),
     so driving, karting, flying and rides aren't snapped back. A jump the
     browser makes itself (fast travel, the end of a ride or a race) is
     flagged (`FLAG.warp`) and let through once a second at most; a jump
     isn't checked against where it lands (a hangout: nothing to gain).
     A snap-back only moves Degen on foot.
   - Gearing up works at Trench Arms' hatch as well as the Armoury, and
     the Armoury's mods on your guns go with `equip` / `swap` (the save
     and its Dorras are the browser's, so the server takes the levels it's
     told, cleaned to whole levels 0-3).
   - The server's type check passes again (`CarId` lives in `mycar.ts`).
   - `PROTOCOL` 3: tabs on the old version are told to reload.
2. **What others see** *(built)*:
   - **What you're in** goes to the room: a `veh` message (`Vehicle` in
     protocol.ts: your car, motorbike, kart, aircraft or the hire boat, its
     model and paint), sent by multiplayer.ts whenever it changes
     (`walk.netVehicle()`). The server takes only what `cleanVehicle()`
     passes (a player's own models, `vehicleids.ts`, and the garage's
     paints), keeps it on the player and tells everyone (`PlayerInfo.veh`,
     in `welcome`, `join` and `info`). `PROTOCOL` 5.
   - **Where it is:** in a vehicle the controls carry the vehicle's place
     and heading, not Degen's (`walk.netState()`: the heading as a facing,
     `vehFace()`; an aircraft's height, and `FLAG.gear` while its wheels are
     down). The world's height check reaches an aircraft's ceiling
     (`inWorld()`: aircraft over 40 were dropped before).
   - **How it's drawn** (`remoteveh.ts`, from remote.ts):
     - the car (`createCar()`): its wheels roll and steer from how it
       turns, and its brake lights come on as it slows;
     - the motorbike (bikes.ts): it leans into its turns, the rider's foot
       comes down as it stops;
     - the kart (karts.ts): its driver tips into a drift;
     - the aircraft (a fleet of one, `createFleet()`): it pitches with its
       climb and banks with its turn, its surfaces and gear airframe.ts's;
     - the hire boat: its driver at the wheel (boat.ts `seatAtHelm()` /
       `helmPose()`), the bow up with speed.
     Their Degen sits on the bike, in the kart and at the boat's wheel. In a
     taxi, on the metro or the river bus they're out of sight. The bike,
     the kart and the boat are their own chunks, fetched the first time
     anyone is seen in one.
   - **Jumps:** a move between two snapshots further than the way they're
     moving allows (`jumped()`: fast travel, the end of a ride or a race)
     is drawn as a jump, not a slide across the city.
   - **Checked** on a local Worker (`wrangler dev` against a build with
     `PUBLIC_GAME_SERVER` set to it) with one browser watching a scripted
     player drive round in each vehicle. Held back: the getting in and out
     itself on their figure, and your car's garage look (wheels, kit,
     livery, glow) on theirs (they're seen in its model and paint).
   - **In the road** *(2026-12-30)*: each player's traffic is their own, and
     it drove straight through other players' cars. Their cars, motorbikes
     and karts out on the road are now in `bodies.others` (life.ts, filled by
     remote.ts each frame through `inRoad()`): the traffic stops short of
     them, your own car bumps them softly, and "Bring my car" picks a spot
     clear of them. The traffic stops for players **on foot** too
     (`bodies.afoot`), and brakes for anything round a corner it's coming to
     (`aheadOnRoute()`, roadahead.ts; looking only straight ahead it saw it too
     late).
   - **Left parked** *(2026-12-31)*: a car, bike or kart you get out of stays
     in the city for everyone (`parked` message, `cleanParked()`,
     `PlayerInfo.parked`; `PROTOCOL` 10), where you left it, until you take
     it, send it home or leave. Others walk round it, their traffic queues
     behind it. Drawn within 140 tiles (`parkedVehicle()`).
   - **Cover** *(2026-12-31, the owner's pick)*: shots stop on parked cars,
     anybody's (cover.ts: a body and a cabin box for each model, shared by
     the server and the browser). You can shoot over the bonnet, not through
     the windows; standing behind a low one your head shows
     over its roof. Parked bikes and karts too (the owner's ask, the same
     day: `BIKE_BOXES`, `KART_BOXES`, as drawn): a bike hides you to about
     the chest, a kart your shins. Not the traffic. **Grenades too** (the
     owner's asks, the same day): behind any of them a blast reaches only what
     shows over it, like a wall. A grenade bounces off any of them or lands on
     it (`grenadeWorld()`'s `cars`, the same list on both ends).
   - **Crouching** *(2026-12-31, the owner's ask)*: it was only on your own screen; the others saw you standing and the
     server had your head at full height. `FLAG.low` says it (a slide too; only on foot, on the ground: `lowOf()`),
     and the hit boxes, the eye a shot has to see from, the middle a blast and aim assist go by, and the name tag
     all come down by `LOW` (pvp-sim.ts), as far as the drawn body does: `tests/crouch.test.ts` measures it. Nearly twice as
     deep since the same day (the owner's "Make crouching lower"): the head comes down 0.3 of its 1.3, not 0.16
     (`CROUCH.drop`, and `CROUCH.walk` on top of the crouched takes, animator.ts; the camera with it, walk.ts), so
     close behind any parked car, the coupe and the super too, you're hidden from across a road. Somebody right at
     the car still looks down over it, and over a bonnet or a boot you show.
   - The server's type check passes again (the vehicles' saves are read
     through `readSaved()`, typed without the DOM).
3. **Online takes a wallet** *(built, 2027-01, the owner's call)*: the room lets in only a good log-in, and not a
   banned one (`docs/guide/multiplayer.md`). Numbers in a room are never reused. `PROTOCOL` 12.
4. **The owner's test** on workers.dev: two browsers, each logged in with a
   wallet of its own, walk mode, Online on; see each other in
   a car, on a bike, in the kart, in an aircraft and the hire boat; see each other
   downtown and in The Trenches, emotes and phrases, the same dummies, and
   driving and fast travel with no snap-backs.

## Decisions

| Topic | Decision |
| --- | --- |
| Mode | Shared city, open PvP: anyone online can shoot anyone, everywhere (the owner's call, 2026-12-27; it was a hangout with PvP only across the river). |
| PvP places | The whole city. The neon arena and the junkyard / skate park on the south bank may still come (designed with the owner first). |
| Border | None (the owner's call, 2026-12-27; it was the bridges). You come back at a place near where you fell, away from the other players. |
| Coming in | Multiplayer starts you on a street in The Trenches, in first person (you can switch), with no City view (the owner's picks, 2026-12-28); Lot 9 was the first idea, in the online plan of 2026-12-27 |
| PvP rules | 100 health, back after 6 s without damage; any headshot kills (a shotgun's pellets count double there), guns weaken with distance; killed for good, with **full gore** (the owner's call, 2026-12-27: "no filters on violence"; it was a cartoon knock-out); back after 5 s with everything you had and 3 s of protection, which your first shot ends; a kill feed. 200 points a kill. **Two grenades a life** (the owner's call, 2026-12-28), your own can kill you; cars don't burn or blow up. **A neck snapped from behind** (the owner's call, 2026-12-28), whatever their health, from 1.3 tiles off, 1.5 s to do, and anyone can stop it. Players hear each other run up, not walk or crouch (the owner's picks, the same day). |
| Room size | Up to 16 players per city; more cities ("City 1", "City 2"…) open automatically. |
| Identity | Generated player names (vetted word lists, rerollable). Playing online takes logging in with a wallet (one signed message, no gas), which gives a profile per wallet that follows the player to any browser (the owner's call, 2027-01: guests had a profile per browser before). A wallet's first login starts fresh. |
| Chat | Emote wheel and fixed phrases only. Nothing typed ever appears in public. Players can mute others. |
| What others see | Outfit and colours, the gun they carry and its finish, name tag, rank badge. |
| Saved | Server-side player profiles (name, outfit, finish, lifetime score, rank); daily, weekly and all-time kill leaderboards, reset at midnight UTC (no prizes). |
| Builder | Real plot sales (20,000,000 PLS a plot, PulseChain Testnet first) through the visitor's wallet and the game server's `Land`; the demo with play money stays for offline visits and local builds. *Since retired with Build mode (the owner's call, docs/guide/retired.md).* |
| Online / Offline | One switch in the mode header for the whole city: Online joins the shared city while walking and sells real plots; Offline is solo with the demo builder. Remembered per browser, online by default; without a wallet log-in the city is offline whatever was chosen. |
| Fairness | The server decides hits (it runs `combat-sim.ts`), checks movement and fire rate, and rewinds drones to what the shooter saw. |
| Server | Cloudflare Workers + Durable Objects (one per room, one per profile). The same Worker serves the static site at emporium.144collective.workers.dev. |
| Account | The owner creates the Cloudflare account (guided); deploys run from GitHub Actions with a repo secret. |

## How it fits together

```
Visitor's browser                         Cloudflare (server/)
  emporium…workers.dev (static assets)      Worker: /play  ──> Lobby DO (which city has room)
  Walk ─ Multiplayer (beta) ── WebSocket ──>  Room DO "City N" (≤16 players, 60 Hz rules,
                                              15 Hz snapshots, movement checks, emotes)
                                                └─> Profile DO per player (name, outfit,
                                                    finish, lifetime score)
```

- The browser sends its controls about 20 times a second; the room sends
  everyone's positions about 15 times a second and the browser smooths
  between them (about 100 ms behind).
- Your own movement is instant (client-side) and checked by the server
  (speed, world bounds); impossible moves are snapped back.
- The rules module (`src/scripts/city3d/combat-sim.ts`) runs in the room;
  the browser runs a copy only to predict its own shots (tracer, ammo).
- Shared code lives in DOM-free modules the server bundles too:
  `src/scripts/net/` (protocol, names, ranks, wardrobe, emotes, phrases) and
  `src/scripts/city3d/solids.ts` (collision boxes).
- One connection per player: going online in a second tab takes over and
  the first tab stops (it doesn't retry, or the two would keep knocking each
  other off).
- Controls carry every trigger pull since the last message, so a quick tap
  between two messages still fires; the server lets go of the trigger when
  controls stop arriving (hidden tab). After gearing up or swapping guns the
  browser keeps its own gun state until a snapshot agrees.
- Identity is the wallet: the browser keeps a log-in's session token
  (`degen-city-account-v1`), and the server only stores its hash.
- The site build reads the server address from `PUBLIC_GAME_SERVER` (a
  GitHub repo variable). Without it, the Multiplayer button stays hidden.

## Phases

1. **Hangout and player profiles** *(built; goes live once the Cloudflare account is set up, see server/README.md)*
   - Cloudflare account, server deploy from GitHub Actions.
   - See other players walk, run and jump; rooms of 16 with auto-sharding.
   - Player profiles on the server: player name (reroll), outfit wardrobe
     (picked in Drop 001's fitting room),
     rifle finish, lifetime score and rank badge, following you across
     visits.
   - Name tags, emote wheel, fixed phrases, mute.
   - Shared target practice: everyone shoots the same dummies and drones,
     scores counted by the server.
   - The Armoury gun store: four guns unlocked by lifetime score; the server
     checks the player is at the counter and has unlocked the gun, and the
     profile remembers the last one taken. Once geared up, players swap
     between unlocked guns anywhere (`swap` message, `sim.swap()`); each gun
     keeps its own ammo and the counter refills them all.
   - Plot sales (since retired with Build mode: docs/guide/retired.md; the `Land` Durable Object): each district is one large plot
     for 20,000,000 PLS. A buyer's wallet pays the owner's wallet directly;
     the server checks the payment on PulseChain (testnet first, mainnet when
     the owner switches) and records the owner and their building for
     everyone. Owners log in with their wallet (no gas) to build.
   - Log in with a wallet (the `Accounts` Durable Object): a basic profile
     per wallet (name, rank, score, wallet, plots owned), used by the game
     rooms and plot building alike.
   - Inviting friends into your city by a link *(built 2027-01-01; on `emporium-test` since 2027-01-02)*.
2. **Leaderboards** *(kills built 2026-12-27 on the `multiplayer` branch; on
   `emporium-test` for the owner's test, not on the official server)*: today's, this week's and all time's, by kills, in the hub's
   Online tab (`docs/guide/multiplayer.md`). Not built: target practice's boards, a
   board standing in the city.
3. **PvP** *(first version built 2026-12-27 on the `multiplayer` branch; on `emporium-test` for the owner's test, not on the official server)*:
   players shoot (and punch) each other everywhere: health, hits by body part
   taken where the shooter's screen had them, deaths, gore, respawns, the kill
   feed, kills and deaths in the Online panel's list. How it works:
   `docs/guide/multiplayer.md`. **Checked** on a local Worker: scripted players
   and a headless browser shooting and being shot. Held back:
   - what only the browser knows is solid (the walls lazy districts add) doesn't
     stop shots on the server;
   - passengers, riders, racers and golfers can't be hurt unless they've just
     fought; nobody shoots from a vehicle;
   - an arena or modes with scores and rounds;
   - grenades *(built 2026-12-28 on the `multiplayer` branch, not on any server yet)*: only the walls the server knows stop them;
   - the guns' balance (tuned to the owner's picks, 2026-12-27) with real players: the owner's test.

## Content rules that carry over

- Nothing confidential: no token name, ticker or launch details in names,
  phrases, server code, logs or commit messages.
- Made-up names come only from vetted word lists; phrases are a fixed list.
- Scores, ranks and finishes are cosmetic: no prizes or token tie-ins.

## Open questions (later)

- Arena and junkyard look and layout.

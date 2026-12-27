# The online plan: The Trenches on workers.dev

The owner's call (2026-12-27): "plan out the workers.dev multiplayer features": character selection, a starting place,
no City view, and what else should change. This plan carries on from `docs/multiplayer-plan.md`
(what's built: rooms of 16, profiles, vehicles, shared target practice) and takes its Phases 2 and 3 over.

**Status:** written 2026-12-27 and changed the same day on the owner's second round of picks; for the owner's sign-off. Nothing in it is built. One phase at a time, each with the
owner's sign-off.

**Where:** the online build only (made with `PUBLIC_GAME_SERVER`, served on workers.dev). degenemporium.com stays as it
is: single player, waking at home, every view, the City view, nobody attacks you.

## The owner's picks (2026-12-27)

| Topic | Pick |
|---|---|
| Characters | The three we have: Degen, SlimeWhale, Smilex |
| Start | **Lot 9**, everyone. (First "a different tower each" in The Trenches; changed by the next answer, "players spawn in lot 9, the only safe zone") |
| Safe ground | **Lot 9 only.** Players can fight each other everywhere else |
| Weapons | Guns and fists. Everyone starts with fists; **guns are found in the city** |
| Health | Tougher players: fights last long enough to react |
| Views | **Third person stays.** Everything starts in first person, with the switch; aiming a gun moves you to first person. The ring keeps its third person camera. (First "first person everywhere, no third person"; changed by the owner) |
| City view | Gone |
| Leaderboard | On The Block and by Lot 9's fire, ranked by kills, K/D breaking ties, both shown |
| Out of Lot 9 | Taxi or on foot; fast travel stays as it is (places you've been) |
| Lot 9's story | All off online: Wick, the clues and Tallow Row |
| Also in | Time and weather shared by everyone in a city; a simpler way in |
| Later | Game modes (rounds, teams): planned after this, the owner's call |
| Not picked | Joining friends (a city list, invite links): left out |

## What it changes in the rules

These lines in `CLAUDE.md` and the guides hold for the public site and need an online exception, written in with the
phase that makes it so (not before the owner signs this plan off):

- "Nothing threatening, and nothing in the city attacks you"; "no player health outside the Fight Club's ring". Online:
  **other players** can, outside Lot 9. The crowd, the soldiers and the drones still never attack, and the crowd is
  never a target.
- "PvP will only ever happen across the river" (`multiplayer.md`) and the bridges as the border
  (`multiplayer-plan.md`): replaced by Lot 9 as the only safe ground.
- `views-plan.md`'s "every vehicle starts in third person (near)": online it starts in first. The views themselves stay.
- "Guns from the gun stores' counters" (`combat.md`): online they're found in the city.
- What stays: cartoon knock-outs, no gore; rewards never real, no prizes; nothing typed by players shows; made-up names
  only; `prefers-reduced-motion`.

## Where it stands today (looked at 2026-12-27)

- **https://emporium.144collective.workers.dev has no game server behind it.** It serves the site, but `/health` and
  `/play` both answer 404, where our Worker answers `ok` and 426. https://emporium-estate.144collective.workers.dev does
  answer both; nothing in this repo mentions it. Neither page has Larkhill, so both are older than `main`. What was
  deployed to each has to be looked up in Cloudflare's dashboard.
- **The look already travels.** `Look.character` is in the profile, cleaned by the server and drawn on other players.
  The three are picked in the fitting room's Characters tab today, not on the way in.
- **The server can't yet judge a fair fight:**
  - it hits only dummies and drones: `SimPlayer` has no health, and no player is a target;
  - it doesn't know the lazy districts' walls. `addSolids()` puts them in as a district's chunk loads, in the browser
    only, so on the server a bullet goes through Lot 9's homes and every other late-loading building;
  - it checks speed and the world's edge, not walls, so a changed browser could walk through a building;
  - it takes the gun mods the browser says it has (`cleanMods()`);
  - it rewinds the drones to what the shooter saw, not players.
- **Views:** walking already starts in first person or over the shoulder with V between them; vehicles start near (Settings
  has a Vehicle view), rides and kart races start near, the ring has near and far only (`fight.ts`), golf has cameras of
  its own.
- **The City view does more than look:** leaving walk mode, Esc's last step, clicking a building to open its panel, the
  fallback when waking fails, and `?bench`, `?shots`, `?film` and `?director` all use it.
- **Time and weather** are each browser's own (`sky.ts`).

## How it plays

1. **Title** → **Play** (no log-in form, no Single player / Multiplayer choice, no Offline switch). Connect wallet stays
   in the header and the hub.
2. **Choose your character:** the three on the podium, one at a time, turning, ‹ › to change, their name, **Play** and
   **Change clothes** (the fitting room). A returning player finds their last one ready, so Play twice is all it takes.
3. **Lot 9:** you come in on your feet round the fire pit and the lanes, first person, facing the gate, nobody on top of
   anybody, with empty hands. A line says "Safe in Lot 9".
4. **Out of the fence:** "Leaving the safe zone", and the health bar comes up. From here anyone can fight you. Into the
   city by taxi, in your own car or on foot, and find a gun.
5. **Knocked out:** stars, the view tips over, who did it, then back in Lot 9 after 3 s, full health, fists
   only.
6. **The boards** on The Block and by Lot 9's fire show the day's and the week's best. So does the hub.

## The rules of the fight (my picks, the owner's to change)

| Rule | Pick |
|---|---|
| Health | 200. The Assault Rifle takes 8 hits (about 0.75 s, against 0.3 s at 100), the Long Shot 3. Back up after 6 s without a hit |
| Damage | The guns' and moves' own numbers (`weapons.ts`, `fight-moves.ts`) to start, tuned in the owner's tests |
| Safe zone | Inside Lot 9's fence (`inLot9Fence()`). No hit lands on anyone inside, nor from anyone inside on anyone out. Guns go away inside |
| Running home | Hit in the last 8 s, the fence doesn't cover you yet, and fast travel, taxis and rides won't start |
| The gate | 5 s of cover as you leave, over at once if you shoot or punch. The two gates and the hole in the fence are three ways out, so one player can't hold them all |
| Finding guns | About 40 fixed spots round the city, most in The Trenches and downtown, none in Lot 9 or right by its gates. The better the gun, the further out and the rarer. Back 60 s after it's taken. The server decides who picked it up |
| Carrying | Two at most, as the slots are now. A gun comes with one spare magazine; ammo is found too |
| Knocked out with a gun | It drops where you fell, for anyone, for 30 s. You come back with fists |
| Gun stores | The counters at the Armoury and Trench Arms refill the guns you carry, free, but hand none out online |
| Aiming | Aiming or firing a gun in third person moves you to first, and back after 2 s. Fists work in either view |
| Mods and Dorras | Mods don't count against players: everyone's gun is its plain self. A knock-out never costs or pays Dorras |
| Vehicles | Fists and bullets hit the driver at a lower share, the vehicle itself takes no damage, and driving into someone doesn't hurt them (first version) |
| Busy players | In a shop, a table game, golf, a race or the ring you can't be hit; you can't start one within 8 s of a hit |
| Farming | The same player knocked out over and over counts 3 times in 10 minutes, then no more until it's up. Leaving within 8 s of a hit counts as a knock-out for whoever hit you |
| Muted players | Mute hides their emotes and phrases, not them |

## The phases

0. **The server back up** (the owner's go needed: Cloudflare is paused).
   - Look up what the two Workers are, keep one, and deploy the branch being tested to it by hand. Workers Builds and
     the push trigger stay off.
   - Run `multiplayer-plan.md`'s step 3 (the owner's two-browser test) on it as it is, so later faults are known to be
     new.
   - Done when `/health` says `ok` and two browsers see each other.
1. **The way in: characters and Lot 9.**
   - One DOM-free switch for the online build, `onlinerules.ts` (what's on: views, City view, start, fighting), read
     everywhere below. No scattered checks of `PUBLIC_GAME_SERVER`.
   - The character screen: its own lazy chunk, on `stage.ts`'s podium, the rules from `lookrows.ts` (`CHOICES`,
     `pickCharacter()`). A first pick puts on the character's whole outfit; a returning player keeps their clothes.
   - The simpler title; the log-in form and the Offline switch left out. If the server can't be reached, it says so
     with **Try again**.
   - 16 starts in Lot 9 (DOM-free, tested: inside the fence, clear of the solids, 2 apart, looking at open ground). The
     server hands each player theirs in `welcome`. `LOT9_SPAWN` isn't used: it's outside the gate.
   - `city.wake()` gets an online start that loads Lot 9's chunk first and holds the gates until the street is up, as
     home's doors do (`spawn.ts`).
   - Getting started's first step (Head out, at home) becomes "Leave Lot 9" online. Home stays his to visit.
   - Lot 9's story off online, the caravan's way down with it.
   - `PROTOCOL` goes up.
2. **First person to start, and no City view.**
   - On foot, vehicles, races and rides all start in first person, every time; V, R3 and the View button switch as they do
     now. The Vehicle view setting starts on First online.
   - With a gun, aiming or firing in third person moves the view to first (`walk.ts`), on every input, touch too.
   - The ring keeps its near and far cameras, golf its own; emotes can be watched by switching view.
   - The City / Walk button, Back to City view and the pins go. Esc ends at the hub. A building's panel opens at its door
     (as now) and from the hub's Map tab. If the 3D start fails it says so; it doesn't fall back to the City view.
   - `?bench`, `?shots`, `?film` and `?director` keep the City view: they're tools, not the game.
3. **The same sky for everyone.**
   - The room keeps the time and weather and sends them in `welcome` and when they change. A day lasts 48 minutes, rain
     now and then, the same in every city. The Time and Sky settings are hidden online.
   - The crowd and traffic stay each browser's own: sharing them is a project of its own, and they're never targets.
4. **Fighting: the rules** (server and tests first, nothing drawn).
   - `pvp.ts` (DOM-free): health, the safe zone, cover, who can be hit, knock-outs, returns, what counts.
   - `combat-sim.ts` takes players as targets, rewound to what the shooter saw (at most 250 ms).
   - Every lazy district's solids handed to the server, and a move through a wall refused. **Measured first:** the
     solids' memory (128 MB for a Durable Object) and the time of a tick with 16 players firing.
   - `pickups.ts` (DOM-free): the guns' spots, clear of every solid, what's at each and when it's back; picking up, dropping
     and ammo on the server.
   - Attacks tried on purpose: a gun never picked up, teleporting out of a fight, shooting out of the safe zone, a second tab, too fast a trigger.
5. **Fighting: what you see.**
   - Health bar, hit marks, where a hit came from, the fall, the stars, the feed ("tagged"), the safe zone's line and its
     two messages. All in the arcade kit, all in `chrome`, at every width and on touch.
   - The guns lying in the city, instanced, near only, with a prompt to take one.
   - Others flinch and fall (`fight-anim.ts`'s clips). Sounds off until the visitor turns sound on.
6. **The scores and the board.**
   - Kills and deaths on the server's profiles; a `Board` Durable Object with the day's and the week's best 20.
   - Kills first, then K/D, then who got there first. The day ends at 00:00 UTC, the week on Monday.
   - Two boards, on The Block and by Lot 9's fire, sharing one `liveTex()` (a draw call each), and the scores in the hub's
     Online tab with your own place. Player names come from the word lists. No prizes.
7. **The test and the polish.** The owner and friends for an evening; damage, cover and distances tuned from it; the phone
   tier's `?bench` with 16 players in one street; the guides and `CLAUDE.md` brought up to date.

Phases 0 to 3 stand on their own as a hangout. Fighting (4 to 6) can wait or change without undoing them.

## Risks

- **Lot 9 is far south.** Its fence starts at z 468, below Endswood; The Trenches are north of the ring highway. With taxis
  and walking only, every knock-out costs a trip back. Taxis and Bring my car are free. Timed in Phase 1: if it's over
  about a minute to The Block, back to the owner.
- **Sixteen players in a whole city may never meet.** The board on The Block helps, as it brings people there. If the
  test feels empty, the next step is a marked hot spot that moves every 10 minutes.
- **First person driving is harder,** most of all on a phone; the switch is there for it.
- **Third person still sees round corners** before a shot. Aiming in first takes the easy shot away, not the look.
- **The boot's budget is nearly spent.** Everything here is a lazy chunk or behind the online build's switch.
- **The server never idles while anyone's in** (its loop runs 30 times a second, the rules at 60 Hz). What that costs on Cloudflare's plan is checked in Phase 0.

## Questions for the owner

1. **Which Worker** to keep, `emporium` (suggested: the code points at it) or `emporium-estate`, and the go to deploy to
   it by hand.

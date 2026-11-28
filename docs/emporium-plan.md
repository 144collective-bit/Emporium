# The Emporium rebuilt: the city's tallest tower, an entertainment centre on every floor (a plan)

The owner's call (2026-11-28): "a large upgrade… a working arcade / entertainment center", the Emporium "much wider,
the same rotating glass design with the scoreboard, the size increased significantly", taking in its neighbours and
restructuring the roads a little. CLAUDE.md has long said the Emporium is to be upgraded later; this is that upgrade.
Nothing is built until the owner signs off a phase; keep this plan up to date. Draft until the owner signs it off.

## The owner's answers (2026-11-28)

| Question | Answer |
| --- | --- |
| How big | Every floor walkable; much wider and taller; the same twisting glass and LED scoreboard |
| The layout | **B**: the whole centre block (`dt-c`), and `ew2` between `ns1` and `ns2` closed to cars as a plaza joining it to the hangout square |
| How tall | The tallest in the city: a roof about 39, the crown and hologram to about 50 (over Uptown's spire, 45) |
| What's in it | Arcade cabinets; floor games (a claw machine, air hockey, a dance floor); laser tag against drones; a sky deck and photo booth; pool; darts |
| Chance games | Skill games only: no slots, roulette or cards (the owner's call, after the question of betting) |
| Rewards | Dorras and XP (small, capped each day) and trophies for his wall at home: the rules as they are |
| The market hall | Removed for now (the owner: "we will re-use it later elsewhere") |
| The centre block's shops | All of them go (the hotels, offices, lofts, Crypto Coffee, Slice Pizza and its GM water tower, the 24/7 Mart, the Starlite Diner) |
| The way in | A grand glass front facing south over the plaza and the square, with steps and a canopy; side doors on the other streets |
| The order | The building first (the block, the plaza, the tower walkable and empty), then the attractions a floor at a time |

## What stands today (the survey, 2026-11-28)

- **The Emporium** (`emporium.ts` `emporium()`, drawn on the old drawing grid and put on its lot by layout.ts
  `design()`: world = drawing + (14.5, 20.5)): a 9 by 9 lot (x 25.5-34.5, z 31.5-40.5) in the 21 by 21 centre block
  `dt-c` (x 19.5-40.5, z 19.5-40.5). A podium 2.3 tall with its south-east corner cut for the door; a tower of 12
  floors (`FH` 0.82: 0.72 clear, under Degen's 0.86), a 4 by 4 plate turned a little each floor (`TWIST` π/3 over the
  height), roof 12.47, the hologram to about 16.4; the LED wall (`drawWall`, `SHOWS`), the equaliser, claw machines
  and the prize booth outside. Its door (32.0, 38.0) and `WALK_SPAWN` (31.8, 39.35) are pinned by the snapshot; its
  place opens the market hall (tycoon-ui.ts `marketView()`).
- **The rest of `dt-c`**: a north row of hotels and offices (to 9.6), a back row of lofts and shops, Crypto Coffee and
  Slice Pizza (the GM water tower on its roof) on the west, the 24/7 Mart and the Starlite Diner on the east
  (downtown.ts `INFILL`, `NAMED_SHOPS`, `WATER_TOWER`).
- **The streets round it**: `ns1` (x 17), `ns2` (x 43), `ew1` (z 17), `ew2` (z 43), each 3.4 wide, one lane each way,
  lit crossings at the four corners (`x1-1`, `x2-1`, `x1-2`, `x2-2`), the diagonals meeting three of them.
- **Its neighbours**: the Signal tower and the flats (north), the post office and the Vault (west), Drop 001 and the
  Workshop (east), the hangout square (south), the Armoury (south-east). None of them moves.
- **What's written against its height**: projects.ts `EMPORIUM_ROOF` 12.5 (about 20 tests), other caps at 12 to 12.5,
  City Hall's test (over the Emporium by 8), the wall's (2.5 times it), the flights' clearances over it (airfield.ts,
  life.ts's blimp, the helicopter's orbit at 25).

Shots of today: `docs/emporium-shots/today-*.webp`. The options the owner chose from: `docs/emporium-shots/options.webp`.

## What holds

- **Nothing else moves.** The neighbours' lots, doors and places; every other street; every priced lot (prices don't
  change). The snapshot is rewritten only for what the owner moves here: the centre block, `ew2`'s middle, the
  Emporium's door, `WALK_SPAWN` and the infill that goes. **The infill elsewhere stays exactly as it is**: downtown.ts's
  `fill()` shares its counters across every block, the centre's first, so the centre's rows are taken out without
  changing what every later block draws (tested against the snapshot).
- **The tallest, and the most detailed**: over everything in the city, Uptown's spire and the Neon Mile's Orbit
  included. Every cap written against `EMPORIUM_ROOF` keeps its old number (those districts don't grow); the tests that
  ask for something over the Emporium (City Hall, the wall, the flights) are rewritten with the owner's go-ahead.
- **Made-up only**: every game, cabinet, sign and name made up; no brand, no token, no numbers or prices on signs;
  nobody types text that shows (hi-score tables are you against made-up rivals).
- **Nothing threatening**: laser tag is against drones only; nothing attacks you.
- **Rewards**: Dorras and XP only, small and capped each day; trophies on his wall show what you've done and give
  nothing. No chance games, nothing bought, no prizes.
- **Draw calls are the budget**: the tower's outside in its site's batch, its far form for distance; the inside its own
  lazy chunk, drawn only when you're in it; each game a lazy feature (`lazy()`); phones keep their trims. Measured
  before and after each phase (`?fps`, `?bench`, the phone tier).
- **Rules and view split**: every game's rules in a DOM-free file with tests and a seeded generator; the view only
  draws. Menus in the arcade kit (`.mk`), every card closable, touch controls for every game.
- **Motion is optional**: under reduced motion the scoreboard, the equaliser and the hologram hold still frames.

## The design

### The block and the plaza

- **The block**: the Emporium takes the whole of `dt-c`. Everything else on it goes.
- **The plaza**: `ew2` between `ns1` and `ns2` is closed to cars and paved as one with the hangout square (its
  fountain the Emporium's forecourt).
  - The crossings `x1-2` and `x2-2` become T-junctions.
  - Traffic, the crowd's walks and the taxis' kerbs are worked out again from the street plan.
  - Bollards stand at each end: bikes and walkers through, no cars.
  - Its lamps become the plaza's.
- **The podium**: x 20.5-39.5, z 20.5-39.5 (19 by 19), two storeys (3.4).
  - The grand front is glass from end to end on the south, facing the plaza, with wide steps and a long canopy.
  - Side doors are on `ns1`, `ns2` and `ew1`.
  - Its corners are softened, so no straight edge meets the plaza.

### The tower

- **The same tower, much bigger**: the twisting glass of today, a square plate of 11 by 11 turned a little more each
  floor (the full turn as today's, π/3), standing on the podium.
- **The floors**: 22, each 1.6 apart (1.45 clear: Degen and a jump fit). The roof is about 39. Over the roof rise the
  crown (a lit open frame) and Degen's hologram (as today, much bigger), to about 50: the skyline's tallest.
- **The scoreboard**: the LED wall up its south face over most of its height, showing what the arcade has (hi-scores
  with made-up names, Insert coin, Game on), drawn as today and redrawn only near.
- **The core**: a round core at its middle, the same on every floor while the plate turns round it.
  - Two glass lifts with a floor picker (the Endswood towers' `SKY_LIFTS` and skylift-ui.ts pattern: a fade and
    `rideTo()`).
  - A stair inside each zone's floors (the house's `STAIR` pattern), so a zone's floors are walked between.
- **Inside**: built on the house's and the mall's way of doing it:
  - the floor you're on, read from your height (`GROUND_LAYERS`);
  - that floor's walls and things in place of the city's solids;
  - a camera ceiling for each floor.
  - The glass reads out from the inside: the city all round, the plate turned a little more on each floor.

### What's on each floor (`docs/emporium-shots/section.webp`)

| Floors | What | The fun |
| --- | --- | --- |
| G | **The grand hall** | Rows of cabinets, a snack bar, the hi-score wall, the lifts; the claw machines and booth of today's front, inside |
| M (mezzanine) | **Floor games** | A claw machine that really grabs (a plushie of a made-up city character for his house), air hockey against the machine, a dance floor where Degen dances the steps you hit |
| T1-2 | **The Cabinets** | Original games drawn in his style: **Neon Runner** (run and jump across Sector 7's roofs), **Pulse Breaker** (bricks and power-ups), **Trench Dash** (dodge the traffic, grab the coins), **Sky Stack** (stack the tower floor by floor) |
| T3-4 | **Pool hall and darts** | Pool against the house's player (aim, power, spin); darts (501 and round the clock) |
| T5-7 | **Laser tag** | A triple-height arena of ramps and cover; you against drones, rounds against the clock |
| T8-9 | **Skill alley** | Hoops, rolling lanes, a reaction wall: quick games for a score |
| T10-11 | **Hall of fame** | Every game's hi-score board (you against made-up rivals), trophy cases, a museum of retro cabinets |
| T12-14 | **The drone hangar** | Fly a drone out of its doors through rings round the tower, against the clock |
| T15-16 | **Photo studio and dance club** | Strike an emote under the lights for a comic-style picture to save; a club floor |
| T17-22 | **Sky lounges** | Quiet floors with the view on every side, seats and a juice bar |
| Roof | **The sky deck** | The view, the photo booth, the hologram's stage, the drone race's start |

- **Your arcade card** (a new part of the save, with its migration and its key in `BACKUP_KEYS`): your plays and best
  scores, today's challenge (one game a day, a target score), the day's Dorras so far.
- **Rewards**: a few Dorras and some XP for a score over the game's mark, more for a best and the daily challenge,
  capped each day. Trophies for his wall at home: a cabinet for each game's top place, a cue, a dart, a laser tag
  badge.
- **Free play**: `FREE_FOR_NOW` holds; nothing costs real money, ever.

### What goes

- **The market hall**: the Emporium's panel no longer opens it (`marketView()` kept in the code for its later home).
  The Getting started step and the mission links that send you there (`guide.ts`, missions-ui.ts `GO_LABEL`) are
  changed to the arcade.
- **The centre block's infill**, and the snapshot's record of it.

## The phases (each with the owner's sign-off)

0. **The design** (this plan): the owner's answers, the survey, the options and the section. *To sign off.*
1. **The block and the plaza**: clear `dt-c` but for the old Emporium (still standing, on open paving for now), close
   `ew2`'s middle into the plaza joined to the square, the crossings made T-junctions, traffic, the crowd, the taxis,
   lamps and the solids worked out again; the infill elsewhere unchanged; the snapshot rewritten for these only.
   Shots, draw calls, `?bench`.
2. **The new Emporium outside**: the podium and its grand front, the twisting tower, the scoreboard, the crown, the
   hologram, its far form; the old one gone; its door, `WALK_SPAWN` and place moved; the market removed; the height
   tests and the flights rewritten. Not yet open inside (its doors say coming soon). Shots by day and night,
   phones, `?bench`.
3. **The inside, walkable and empty**: every floor's floor, glass, core and lifts with the floor picker, the zones'
   stairs, collisions and camera ceilings, lit and furnished only as halls; the smoke test walks it.
4. **The grand hall and the arcade card**: the hall's furnishings; the cabinet frame (walk up, F, play, scores, the
   card, rewards) and the first two cabinets.
5. **The floor games**: the claw machine, air hockey, the dance floor.
6. **The Cabinets**: the other two cabinet games, the daily challenge.
7. **Pool and darts.**
8. **Laser tag.**
9. **Skill alley and the hall of fame.**
10. **The drone hangar and the race.**
11. **The photo studio, the dance club, the sky lounges and the sky deck.**
12. **The review**: the full shot set, phones, `?fps` and `?bench` on the phone tier, the guide brought up to date.

Each with the owner's sign-off; the order of 5 to 11 is the owner's to change.

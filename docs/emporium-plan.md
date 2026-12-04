# The Emporium complex: a monument of glass and holograms (a plan)

The owner's call (2026-11-28): "a large upgrade… a working arcade / entertainment center". Then, wider and taller:
"make an entire futuristic complex. This will be the most important, detailed build in the city… a monument of glass
and holograms." CLAUDE.md has long said the Emporium is to be upgraded later; this is that upgrade. Nothing is built
until the owner signs off a phase; keep this plan up to date. The design signed off by the owner, 2026-11-28.

## The owner's answers (2026-11-28)

| Question | Answer |
| --- | --- |
| How big | A whole futuristic complex, wider and taller, every floor walkable; the most detailed build in the city |
| Where | Downtown's middle row of blocks (`dt-w`, `dt-c`, `dt-e`), the streets between them, and the hangout square, about 60 by 40 |
| The streets | `ns1` and `ns2` between `ew1` and `ew2`, and `ew2` between them, closed to cars: the complex is car-free and traffic goes round it |
| The towers | The main tower (the same twisting glass and LED scoreboard): roof about 60, the crown and hologram to about 75, the city's tallest. Twin towers either side, joined to it by glass sky bridges |
| Round them | A great glass dome over the grand hall; hologram arches and floating rings over the plaza; hologram billboards orbiting the main tower; a night-time light and hologram show |
| The glass | Clear blue glass you see the floors through, neon at the crowns |
| What's in it | Arcade cabinets; floor games (a claw machine, air hockey, a dance floor); laser tag against drones; a sky deck and photo booth; pool; darts. More ideas in the design below, for the owner to keep or change |
| Chance games | Skill games only: no slots, roulette or cards |
| Rewards | Dorras and XP (small, capped each day) and trophies for his wall at home: the rules as they are |
| The market hall | Removed for now (the owner: "we will re-use it later elsewhere") |
| The four places on the side blocks | Into the complex: Drop 001 and the Workshop in the east tower's podium, the Vault and the post office in the west's. Same panels, prices unchanged |
| The centre block's shops | All of them go (the hotels, offices, lofts, Crypto Coffee, Slice Pizza and its GM water tower, the 24/7 Mart, the Starlite Diner), and the side blocks' infill rows with them |
| The way in | A grand glass front facing south over the plaza, with steps and a canopy; doors on every side |
| The south-west diagonal | A promenade, closed to cars too: with the plaza its end had only hairpin turns left (asked in Phase 1) |
| The order | The ground and the buildings first (walkable and empty), then the attractions a floor at a time |

## What stands today (the survey, 2026-11-28)

- **The Emporium** (`emporium.ts` `emporium()`, drawn on the old drawing grid and put on its lot by layout.ts
  `design()`: world = drawing + (14.5, 20.5)):
  - **Lot:** 9 by 9 (x 25.5-34.5, z 31.5-40.5) in the 21 by 21 centre block `dt-c` (x 19.5-40.5, z 19.5-40.5).
  - **Podium:** 2.3 tall, its south-east corner cut for the door.
  - **Tower:** 12 floors (`FH` 0.82: 0.72 clear, under Degen's 0.86); a 4 by 4 plate turned a little each floor
    (`TWIST` π/3 over the height); roof 12.47, the hologram to about 16.4.
  - **Show:** the LED wall (`drawWall`, `SHOWS`), the equaliser, claw machines and the prize booth outside.
  - **Pinned by the snapshot:** its door (32.0, 38.0) and `WALK_SPAWN` (31.8, 39.35).
  - **Its place** opens the market hall (tycoon-ui.ts `marketView()`).
- **The side blocks:**
  - `dt-w` (x 0-14.5, z 19.5-40.5): the post office ('telegram') and the Vault, a back row of five.
  - `dt-e` (x 45.5-60): Drop 001 ('shop') and the Workshop, a back row.
- **The streets:** `ns1` (x 17), `ns2` (x 43), `ew1` (z 17), `ew2` (z 43), each 3.4 wide with one lane each way. Lit
  crossings at the four corners; the diagonals meet three of them. The ring avenues (`ns0`, `ns3`, `ew0`, `ew3`) go
  round downtown.
- **The neighbours that stay:** the Signal tower and the flats (north), the Armoury (south-east), the corner parks and
  their infill, the metro's Downtown station (on `ns3`), the river bus.
- **What's written against its height:**
  - projects.ts `EMPORIUM_ROOF` 12.5 (about 20 tests) and other caps at 12 to 12.5.
  - City Hall's test (over the Emporium by 8) and the wall's (2.5 times it).
  - The flights' clearances over it (airfield.ts; life.ts's blimp at about 17; the helicopter's orbit at 25).

Shots of today: `docs/emporium-shots/today-*.webp`. The first options: `options.webp`. The complex: `site.webp` (the
site plan) and `section.webp` (the three towers in section).

## What holds

- **Nothing else moves.** These stay as they are:
  - every neighbour's lot, door and place;
  - every street outside the complex;
  - every priced lot (prices don't change).

  The snapshot is rewritten only for what the owner moves here: the three blocks and their infill, the closed
  streets, the four places' doors and the Emporium's, and `WALK_SPAWN`.

  **The infill elsewhere stays exactly as it is.** downtown.ts's `fill()` shares its counters across every block, so
  the three blocks' rows are taken out without changing what any other block draws. The snapshot tests this.
- **The tallest, and the most detailed:** over everything in the city, Uptown's spire (45) and the Neon Mile's Orbit
  (44) included.
  - Every cap written against `EMPORIUM_ROOF` keeps its old number: those districts don't grow.
  - The tests that ask for something over the Emporium (City Hall, the wall, the flights) are rewritten with the
    owner's go-ahead. The flights are raised over the complex.
- **Made-up only:** every game, cabinet, sign and name is made up. No brand, no token, no numbers or prices on signs.
  Nobody types text that shows: hi-score tables are you against made-up rivals.
- **Nothing threatening:** laser tag is against drones only; nothing attacks you.
- **Rewards:** Dorras and XP only, small and capped each day. Trophies on his wall show what you've done and give
  nothing. No chance games, nothing bought, no prizes.
- **Extremely detailed, and still light:** detail is where the eye is, and the budget is kept.
  - The outside is in its sites' batches. Many copies are instanced: the mullions, the floor edges, the hologram
    rings. Fine detail draws near only, and a far form for distance.
  - The inside is its own lazy chunk, and only the floor you're on (and what shows through the glass) is drawn.
  - Each game is a lazy feature (`lazy()`).
  - Phones keep their trims.
  - Measured before and after each phase (`?fps`, `?bench`, the phone tier). Any raise of a budget is the owner's
    decision, made on purpose.
- **Minimal bloom:** the holograms are thin lines and soft fills, never a lit slab. The glass is clear, not glowing.
- **Rules and view split:** every game's rules are in a DOM-free file, with tests and a seeded generator; the view
  only draws. Menus use the arcade kit (`.mk`), every card can be closed, and every game has touch controls.
- **Motion is optional:** under reduced motion the scoreboard, the equaliser, the orbiting billboards, the plaza's
  rings and the hologram hold still frames.

## The design (`site.webp`, `section.webp`)

### The ground: car-free, one plaza

- **The streets:** `ns1` and `ns2` from `ew1` to `ew2`, and `ew2` between them, are closed and paved as one plaza with
  the hangout square.
  - **Crossings:** `x1-1` and `x2-1` (on `ew1`) become T-junctions; `x1-2` keeps `ew2`'s west arm, `ns1`'s south arm
    and its diagonal; `x2-2` keeps `ew2`'s east arm and `ns2`'s south arm.
  - **Bollards** at every end: walkers and bikes through, no cars.
  - **Worked out again** from the street plan: traffic, the crowd's walks, the taxis' kerbs, the drones' loop over
    `ns1`, `ns2`, `ew1` and `ew2`, and the lamps.
- **The podiums:** three glass podiums, one on each block, three storeys (4.8). Glass galleries cross the closed
  streets, so the three are one building on the ground.
  - **Grand front:** the main podium's, south over the plaza: glass end to end, wide steps, a long canopy.
  - **Doors on every side**, the places' shopfronts among them.
  - **Edges:** the podiums' corners rounded or chamfered, planting at their feet, so no straight edge meets the plaza
    (CLAUDE.md, no ruler-straight edges).
- **The hologram plaza** (the square, joined to the closed streets):
  - **Arches:** hologram arches over the walk from the grand front.
  - **Rings:** floating hologram rings turning slowly.
  - **The fountain** rebuilt in glass and light.
  - **Kept:** the benches, the trees and the kiosks, re-laid round it.
  - **The fight demo** keeps a spot in it.

### The main tower

- **The same tower, far bigger:** the twisting glass of today, a square plate of 13 by 13 turned a little more each
  floor (the full turn as today's, π/3), rising through the dome.
- **34 floors**, each 1.6 apart (1.45 clear: Degen and a jump fit). The roof is about 60.
- **The crown:** a lit open frame in neon. Degen's hologram stands on it, far bigger than today's, to about 75: the
  skyline's tallest by far.
- **Clear blue glass:** every floor's slab, columns and life seen through it, its edges inked. At night the floors glow
  warm through the blue.
- **The scoreboard:** the LED wall up its south face over most of its height. It shows the arcade (hi-scores with
  made-up names, Insert coin, Game on), drawn as today and redrawn only near.
- **The orbiting hologram show:** hologram billboards circling the tower at three heights (the games' made-up titles,
  his D, his colours). At night, a light and hologram show at set times: the billboards swing in, the rings over the
  plaza rise, Degen's hologram dances.
- **The dome:** a great glass dome over the main podium, the tower rising through its middle. Under it are the grand
  hall, the mezzanine and the dome gallery.

### The twin towers

- **The same twisting glass**, a 9 by 9 plate, turning the other way from the main tower's, 22 floors. The roof is
  about 40; each has its own crown.
- **Sky bridges:** glass bridges join each to the main tower at T8 and T16, over the closed streets. Two walkways at
  each level. Their floors light as you cross.

### Getting about inside

- **The core:** each tower has a round core at its middle, the same on every floor while the plate turns round it.
- **Lifts:** glass lifts with a floor picker (the Endswood towers' `SKY_LIFTS` and skylift-ui.ts pattern: a fade and
  `rideTo()`). The main tower has four, the twins two each.
- **Stairs:** inside each zone's floors (the house's `STAIR` pattern), so a zone is walked through.
- **The sky bridges** are walked across.
- **The inside** follows the house's and the mall's pattern:
  - the floor you're on is read from your height (`GROUND_LAYERS`);
  - that floor's walls and things replace the city's solids;
  - each floor has its own camera ceiling.

### What's on each floor (upper floors provisional; the owner's to change at each phase)

**The main tower**

| Floors | What | The fun |
| --- | --- | --- |
| P1 | **The grand hall** (under the dome) | Rows of cabinets, a snack bar, a giant hi-score wall, the lifts |
| P2 | **The mezzanine** | A claw machine that really grabs (a plushie of a made-up character for his house), air hockey against the machine, a dance floor where Degen dances the steps you hit |
| P3 | **The dome gallery** | A ring under the glass dome, looking up the tower; seats for the hologram show |
| T1-4 | **The Cabinets** | Four themed floors of original games in his style: **Neon Runner** (run and jump across Sector 7's roofs), **Pulse Breaker** (bricks and power-ups), **Trench Dash** (dodge the traffic, grab the coins), **Sky Stack** (stack the tower floor by floor), more in time |
| T5-7 | **Laser tag** | A triple-height arena of ramps and cover; you against drones, rounds against the clock |
| T8 | **The bridge lounge** | The first sky bridges, to both twins |
| T9-10 | **The lanes** | Ten-pin bowling: aim, spin, power |
| T11-13 | **Hologram mini golf** | Eighteen glowing holes through hologram scenery |
| T14-15 | **The hall of fame** | Every game's hi-score board (you against made-up rivals), trophy cases |
| T16 | **The hologram gallery** | The second sky bridges; holograms of the city's landmarks turning slowly |
| T17-19 | **The drone hangar** | Fly a drone out of its doors through rings round the towers, against the clock |
| T20-22 | **The free-run course** | Ledges, gaps and walls against the clock, with walk mode's jump and crouch |
| T23-25 | **Photo studio and dance club** | Strike an emote under the lights for a comic-style picture to save; a club floor |
| T26-31 | **Sky lounges** | The view on every side, seats, a juice bar, a quiet floor each |
| T32-34 | **The sky deck** | A glass floor over the drop, the view of the whole city, the photo booth |
| Roof | **The crown** | The hologram's stage |

**The west tower** (the Vault and the post office in its podium)

| Floors | What | The fun |
| --- | --- | --- |
| T1-4 | **The pool hall** | Pool against the house's player (aim, power, spin) |
| T5-6 | **The darts lounge** | 501 and round the clock |
| T7, T13-15 | **Skill alley** | Hoops, rolling lanes, a reaction wall, a strength tester |
| T8, T16 | **Sky bridges** | |
| T9-12 | **The retro cabinet museum** | Cabinets from the arcade's past, all playable |
| T17-22 | **Sky lounges**, its crown | |

**The east tower** (Drop 001 and the Workshop in its podium; the Workshop's car bay opens on `ew1`)

| Floors | What | The fun |
| --- | --- | --- |
| T1-4 | **Racing simulators** | Sit in a rig; race the kart park's circuits against the clock |
| T5-7 | **The hologram theatre** | A show of holograms in the round |
| T8, T16 | **Sky bridges** | |
| T9-12 | **Rhythm and dance hall** | More rhythm games, the dance floor's big brother |
| T13-15 | **VR rooms** | Short made-up worlds to look round |
| T17-22 | **Sky lounges**, its crown | |

### Running through it all

- **Your arcade card:** a new part of the save, with its migration and its key in `BACKUP_KEYS`. It holds your plays
  and best scores, today's challenge (one game a day, a target score) and the day's Dorras so far.
- **Rewards:** a few Dorras and some XP for a score over the game's mark, more for a best and the daily challenge,
  capped each day.
- **Trophies for his wall at home:** a cabinet for each game's top place, a cue, a dart, a laser tag badge, a pin.
- **Free play:** `FREE_FOR_NOW` holds; nothing costs real money, ever.

### What goes

- **The market hall:** the Emporium's panel no longer opens it. `marketView()` stays in the code for its later home.
  The Getting started step and the mission links that send you there (guide.ts, missions-ui.ts `GO_LABEL`) are
  changed to the arcade.
- **The three blocks' infill**, and the snapshot's record of it.
- **The four places' buildings:** the post office, the Vault, Drop 001 and the Workshop, as they move into the
  podiums.

## The phases (each with the owner's sign-off)

0. **The design** (this plan): the owner's answers, the survey, the site plan and the section. *Signed off by the owner (2026-11-28).*
1. **The ground:**
   - **The plaza:** the closed streets and the square paved as one plaza. The crossings are made T-junctions, and
     traffic, the crowd, the taxis, the drones' loop, the lamps and the solids are worked out again.
   - **The centre block:** its infill cleared. The old Emporium and the side blocks' places still stand, on open
     paving for now.
   - **Unchanged:** the infill elsewhere.
   - **The snapshot:** rewritten for these only.
   - Shots, draw calls and `?bench`.

   *Built (2026-11-28), for the owner's sign-off:*
   - **The car-free stretches:** layout.ts `CAR_FREE` (`ns1` and `ns2` from `ew1` to `ew2`, `ew2` from `ns1` to `ns2`)
     with `carFree()`. The pieces past it are streets of their own, `ns1p`, `ns2p` and `ew2p` (`nsStreet()`,
     `ewStreet()`), and the crossings are made T-junctions from them (streetplan.ts `gridStreets()`,
     `gridCrossings()`).
   - **The ground:** downtown.ts's west, centre and east blocks and the square are one block, `mid` (`MID_POLY`, a T
     with a corner wherever the old blocks had one, so the crowd's crossings start where they did). The square is still
     the hangout plaza (`HANGOUT_POLY`). world.ts cuts the closed stretches out of the asphalt, the centre lines and the
     zebras (`plazaGap()`, `cutOut()`).
   - **The bollards:** `PLAZA_BOLLARDS`, five across each of the eight ways in, solid, drawn as the alleys' are.
   - **The promenade** (the owner's call when asked): the south-west diagonal (`walk` in `DIAGONALS`, `CAR_DIAGONALS`
     the others) is a block of its own, `prom` (`PROMENADE_POLY`), from the ring's corner to the plaza's. Its lamps
     still line it from its triangles' sidewalks.
   - **The centre block's rows:** cleared (`CLEARED_ZONES`), taken out after they're laid, so every other block's
     buildings, types and signs are as they were. That's checked against the snapshot: all 25 left are unchanged and
     the 14 gone were all the centre block's. Crypto Coffee and the GM water tower (`WATER_TOWER`, null now) went with
     them. Its two alleys went; the rest keep their names (`ALLEYS_CLEARED`).
   - **Worked out again from the plan:** traffic (routes.ts), the lights, the crowd's walks and crossings, the taxis'
     kerbs, the ground's height (the plaza is slab).
   - **The snapshot** was rewritten for exactly these: `ns1`, `ns2` and `ew2` split, `ns1p`, `ns2p` and `ew2p` added,
     `diag-sw` and the centre block's alleys, infill and water tower gone.
   - **Still standing:** the old Emporium, the post office, the Vault, Drop 001 and the Workshop (Phase 2 and 3 take
     them on).
   - **The drones' first loop** still flies over the four cross streets at 4.4 (combat-sim.ts `DRONE_LOOPS`): to be
     moved off the complex before the galleries cross the closed streets (Phase 3).
   - **Tests:**
     - `tests/downtown.test.ts`: the plaza's streets closed to cars and on the slab, the promenade, the bollards'
       gaps. The rest is restated for the cleared block.
     - `tests/layout.test.ts`: roads off slabs, walked along where they run.
     - `tests/streetplan.test.ts`, `tests/strip.test.ts`, `tests/routes.test.ts` and `tests/groundheight.test.ts`:
       the split streets, the cars' diagonals, the open street now north of the complex.
   *Signed off by the owner (2026-11-29), live with Phase 2.*
2. **The side podiums** (the owner's call, 2026-11-29: the main podium and the dome stand where the old Emporium does,
   so they rise with the towers in Phase 3, and the city never shows a half-built centre):
   - **Building:** the west and east glass podiums, their corners rounded, planting at their feet.
   - **The four places:** moved into them (their doors and places; prices unchanged), and their old buildings taken
     down: the post office and the Vault in the west podium, Drop 001 and the Workshop in the east. The side blocks'
     infill rows are cleared.
   - **The hologram plaza:** the arches, the rings and the fountain.
   - **Still closed:** the inside's floors say coming soon, but the places' shopfronts open.

   *Built, signed off by the owner (2026-11-29), live with Phase 1.*
   - **Where they stand, DOM-free:** complex.ts (on `DOM_FREE`): `PODIUMS` (the west and east, set in from their
     sidewalks, more on the south for the shopfronts' aprons), `PODIUM` (three storeys of 1.6 on a 0.2 plinth, its
     corners rounded 1.6), `SHOPFRONTS` and `COMPLEX_DOORS` (the four places' doors in the middle of their shopfronts on
     the south faces, so every door still faces south: places.ts `atDoor()`), `WORKSHOP_BAY` (the Workshop's roller
     door on `ew1`, the plan's), `podiumSolids()` (each body as three boxes round its rounded corners, and the
     planters at its feet, `podiumPlanters()`), in `DOWNTOWN_SOLIDS`.
   - **Drawn:** podiums.ts `sidePodiums()`, from buildLandmarks() (landmarks.ts): the dark plinth, the clear blue glass
     storey by storey, the slabs' white edges, dark steel fins, a hologram line in cyan under the first floor and in
     magenta under the roof; inside, through the glass, each floor's slab and ceiling, the core (the twin tower's, Phase
     3), columns and the ceilings' lights (near only); on the roof a glass balustrade with a steel cap, two garden beds,
     the tower's base ringed in hologram; side doors at the middle of the north face and of the faces on the ring and
     the plaza (closed till the floors open); planters with shrubs at their feet. **The four places**, each its own spot
     (`'shop'` still a spot, so the fitting room's ways in hold): a portal in its colour, glass doors, a lit window into
     it (made up, no words), a glass canopy edged in its colour, its sign as it was (`DROP 001`, `THE WORKSHOP`,
     `THE VAULT`, `TELEGRAM`). People at the doors: a queue at Drop 001, someone at the Vault, a pair by the post office.
   - **Gone:** the four old buildings (landmarks.ts `shop()`, `workshop()`, `vault()`, `postOffice()`, their solids in
     solids.ts `DRAWN`, their lots' ground in index.ts `buildGround()`), the west and east blocks' rows (zones 22 and 23
     in `CLEARED_ZONES`), the east block's alley and both blocks' courtyard lanes. Every alley and lane left keeps its
     name (downtown.ts `ALLEY_IDS`: each counted over every one ever laid), so nothing else in the snapshot moves.
   - **The hologram plaza** (infill.ts `square()`): the fountain rebuilt in glass and light (a clear glass basin, a
     glass column with a lit core, a glass bowl, the jet), a lit line round its paving; three hologram arches over the
     walk from the complex to it (walked under: nothing solid); three rings floating over the plaza, tilted, turning
     slowly as one (still under reduced motion). The kiosks, the trees, the benches, the string lights and the crowd
     kept.
   - **Tests:** `tests/downtown.test.ts`'s and `tests/streetplan.test.ts`'s counts restated for the cleared side
     blocks; the snapshot rewritten for exactly these moves (the four doors, the side blocks' rows, alley and lanes).
   - Shots: `docs/emporium-shots/phase-2.webp`.
3. **The centre:** the main podium, the grand front and the dome; the galleries across the closed streets; the main
   tower and the twins, their crowns and the sky bridges.
   - **The show:** the scoreboard, the orbiting billboards, Degen's hologram and the night show, with their far forms.
   - **Going:** the old Emporium, and the market.
   - **Moved:** the Emporium's door, `WALK_SPAWN` and its place.
   - **Rewritten:** the height tests and the flights.
   - Shots by day and night, phones, `?bench`.
   - **The market** (the owner's call, 2026-11-29): the Emporium's panel keeps the market hall until the arcade opens
     (Phase 5), so the economy and Getting started keep working; it goes then.

   *Built, signed off by the owner (2026-11-29), live.*
   - **Where everything stands, DOM-free** (complex.ts): `MAIN_PODIUM` (as the side ones, its grand front on the
     plaza), `TOWERS` (the main one centred on it, a 13 by 13 plate, 34 floors 1.6 apart, its roof about 59; the twins
     9 by 9, 22 floors, their roofs about 40, turning the other way), `towerFloorY()` and `towerTurn()`, `CROWN_H`,
     `HOLO_TOP` (about 75), `DOME`, `BRIDGES` (T8 and T16, two walkways each), `GALLERIES` (across `ns1` and `ns2`
     on the upper two storeys, the street walked under), `EMPORIUM_DOOR` (the grand front's middle);
     `centreSolids()` (the main podium, each tower's square from the ground to its roof) in `DOWNTOWN_SOLIDS`, and
     `complexCamera()` (the galleries and bridges, overhead boxes) in `CAMERA_GRID`. solids.ts: the old Emporium's
     boxes and planters gone, `CAMERA_ONLY` empty, the Emporium's door at `EMPORIUM_DOOR`, `WALK_SPAWN` in front of it
     facing north (the tower fills the view).
   - **Drawn** (towers.ts `complexCentre()`, the Emporium's spot, from buildLandmarks()): the main podium as the side
     ones with its grand front (wide steps, a long glass canopy edged in light, three glowing doors, `THE EMPORIUM` in
     neon, his logo over it), its upper floors a ring round the grand hall; the glass dome (a shallow cap round the
     tower's foot, its ribs, two rings of light); the galleries (glass, their slabs' edges, a line of light); the
     three towers (`drawTower()`: each floor's slab, glass, corner columns, core, its floor tinted by what it'll hold
     (the plan's table), its ceiling's light; the crowns: four legs leaning in to a ring of light, the twins' a spire of
     light); the sky bridges (glass walkways, their floors lit). **The show**: the LED scoreboard up the main tower's
     south face (the old wall's pixel shows, `drawWall()`), the equaliser up its corners and edges, the orbiting
     billboards (the games' made-up titles on soft panels at three heights, turning slowly), Degen's hologram dancing
     on its crown to about 75 (the old one's, far bigger). The show runs only while the camera is near; under reduced
     motion it holds still.
   - **Gone:** the old Emporium (emporium.ts keeps only its wall's shows and the hologram's material).
   - **Nothing flies through it:** the drones' first loop rides at 5.8, over the galleries' roof (combat-sim.ts
     `DRONE_LOOPS`); the helicopter circles at 50, over the twins' crowns (airfield.ts `heli()`); the ambient drones'
     figure-eights over the hologram plaza and the second flock's lane south of the towers (life.ts); the bench's
     square view on the grand front.
   - **Tests:** `tests/complex.test.ts` (the podiums, doors, towers, bridges, galleries, the drones' height); the snapshot
     rewritten for the Emporium's door and the walk's start only.
   - Shots: `docs/emporium-shots/phase-3-day.webp`, `phase-3-night.webp`.
4. **The insides, walkable and empty:**
   - Every floor of all three towers: its floor, glass and core.
   - The lifts with the floor picker, the zones' stairs, the sky bridges.
   - Collisions and camera ceilings.
   - Lit and furnished only as halls. The smoke test walks it.
   - The owner's answers (2026-12-01): built **all in one go** (every floor, lift and bridge, shown together); the lifts'
     picker lists **every floor by name**, the ones whose games aren't built yet ridden to and walked, their game's
     spot saying coming soon; the empty floors **finished halls** (a polished floor, the glass, the core, ceiling
     lights and a soft neon edge in the zone's colour: ready, just empty); **walked in, mall-style** (the main
     podium hollow: in through the grand front's glass doors to the grand hall, stairs up to the mezzanine and the dome
     gallery, the glass galleries over the closed streets into the side podiums' upper floors; the lifts in each
     tower's core; the Emporium's and the shops' prompts where they are); the lifts reach **every floor and each
     tower's roof** round its crown, railed.
   - *Built, signed off by the owner (2026-12-02), live:* **the rules** complexplan.ts (DOM-free, in the boot: the stairs
     `CX_FLIGHTS` the drawing cuts the floors over, the levels, the reach, and the hooks walk.ts and groundheight.ts ask),
     complexinside.ts (loaded near the complex, the owner's call to keep the boot's budget: what you stand on and what
     stops you, `CX_FLOORS`, `cxFloorAt()` the ground's `complex` layer, `cxWall()`) and complexlifts.ts (loaded with it:
     the zones' and floors' names, `CX_LIFTS`, `cxPlaces()` the prompts, `cxArrival()`, the walk camera's boxes); index.ts
     loads them `LOAD_PAD` out from the complex; **the drawing**: towers.ts and podiums.ts (the doorways and the galleries'
     ends open in the glass, the floors cut over the stairs, the glass open where the bridges meet it, the main core
     down through the hall) and complexinside3d.ts (its own chunk, loaded the first time the camera comes near, shown
     within 48: the stairs, the rails, the core's bridges, the lift doors, the doorways' frames, the roofs' rails and
     lift houses, each floor's neon edge and its game's spot). The grand hall's walls are solids to its first floor
     (complex.ts `centreSolids()`, open at `CX_DOORWAYS`); the side podiums solid to theirs, their cores up through.
     **The sky bridges moved down a floor** to T8 and T16 (`BRIDGE_FLOORS` 7 and 15, 0-based: they stood a floor over
     the lounges tinted for them). The Emporium closed in the live settings shuts the doorways (`setComplexOpen()`) and
     the lifts. Tests: `tests/complexinside.test.ts`; the smoke test's `emporium` scene walks in, rides up and to the
     roof. Shots: `docs/emporium-shots/phase-4.webp`.
5. **The grand hall and the arcade card:** the hall's and the mezzanine's furnishings. The cabinet frame (walk up,
   press F, play, scores, the card, rewards) and the first two cabinets.
   - The owner's answers (2026-12-02): **all four cabinets** in this phase (Pulse Breaker, Neon Runner, Sky Stack,
     Trench Dash: Phase 7 keeps the daily challenge and the hall of fame); playing one, **the camera eases onto its
     screen, then the game fills the screen** in the cabinet's pixel style, with a close button and touch controls;
     **a full arcade** in the grand hall (rows of cabinets, the four playable lit and the rest saying coming soon, a
     snack bar, a giant hi-score wall of made-up names, neon floor strips, benches; the mezzanine's lounges and seats
     looking down); **XP only for now** (scores and XP; Dorras come with the daily challenge, Phase 7).
   - *Built, signed off by the owner (2026-12-02), live:* arcade.ts (DOM-free: `CABINETS`, `ArcadeRules`, a run on the arcade card
     `finishArcadeRun()`: a play, over the cabinet's mark and a new best pay XP, `ARCADE_XP`, the day's no more than
     `ARCADE_XP_DAY`; the card is tycoon.ts `TycoonSave.arcade`, `cleanArcade()`, no save version), the four games'
     rules and drawings (arcade-breaker, -runner, -stack, -dash, each `.ts` and `-view.ts`: seeded, a fixed step, a
     bot passing its mark in its tests), arcade-ui.ts (its own chunk: walk.ts `frameAt()` eases the camera onto the
     cabinet's screen, then the game fills the screen in the kit, arcade.css; run on the city's frame, the city drawn
     seldom behind it; Esc or × closes), the hall (arcadehall.ts: the four playable cabinets east of the core, the dark
     rows north and east, the snack bar, benches, floor strips, the hi-score wall of made-up names high on the core,
     the mezzanine's lounges; `hallBlocks()` stop you; drawn in complexinside3d.ts `arcadeHall()`); the cabinets'
     prompts in complexlifts.ts, opened in index.ts (gated as the Emporium is). Tests `tests/arcade.test.ts` and each
     game's; the smoke test's `arcade` scene plays Pulse Breaker. Shots: `docs/emporium-shots/phase-5.webp`.
6. **The floor games:** the claw machine, air hockey, the dance floor.
   - The owner's answers (2026-12-02): **the claw machine in 3D** at the machine (the camera down into its glass case;
     move the claw, drop it, it grabs or slips; the plushies made-up characters); **the plushies on a shelf in his
     lounge** (each one won sits there, counted on the arcade card; no Dorras value, nothing real); **air hockey full
     screen** top-down against the machine as the cabinets are, **the dance floor's arrows full screen over the 3D view**
     with Degen dancing the steps you hit (his emotes) under the lights behind.
   - *Built, signed off by the owner (2026-12-02), live:* the floor games on the mezzanine (arcadehall.ts `CLAW`, `HOCKEY`,
     `DANCE`, their prompts `FLOOR_STANDS`; arcade.ts `FLOOR_GAMES`); **air hockey** (arcade-hockey.ts and -view.ts:
     first to seven against the machine, full screen as a cabinet), **the dance floor** (arcade-dance.ts and -view.ts:
     a seeded chart of steps on the beat, judged perfect, great, good or miss, a combo, a life bar; its strip over the 3D
     view, `.is-overlay`, Degen placed on the floor dancing his `dance` emote, cheering at each 25 in a row), **the claw
     machine** (arcade-claw.ts: one go, the claw moved and dropped, its hold by how near the middle, a weak hold slipping
     on the way to the chute; in 3D, claw3d.ts: the plushies and the claw in its glass case, `.is-3d` only the header and
     the touch row); a plushie won counts on the arcade card (tycoon.ts `ArcadeSave.plushies`) and sits on the trophy
     wall's top in his lounge (hometrophies.ts, `PLUSHIE_LOOKS`; home3d.ts `trophy()`); the arcade screen's ▼ button.
     The dance and the claw keep the city drawn every frame; the rest cover it. Tests `tests/arcade-hockey.test.ts`,
     `-dance`, `-claw`, `tests/arcade.test.ts`, `tests/hometrophies.test.ts`; the smoke test's `floorgames` scene. Shots: `docs/emporium-shots/phase-6.webp`.
7. **The Cabinets:** the daily challenge, the hall of fame (the four cabinets came in Phase 5, the owner's call).
   - The owner's answers (2026-12-02): the daily challenge pays **XP only** (no Dorras); it shows on **a lit board at
     the grand hall's entrance** (today's game lit, its target as a bar, no numbers) **and on the day's game's ready
     card** (the target and your best today); the hall of fame on the main tower's floors 14 and 15 has **a board a game
     and glass trophy cases** (you against the made-up rivals by rank and bars, no numbers on the boards; a bronze,
     silver or gold star a game as your best passes each tier).
   - *Built, signed off by the owner (2026-12-03), live:* the daily challenge (arcade.ts `dailyFor()`: a game picked
     from the day, its target a little over its mark, a win at air hockey, a plushie at the claw; beaten once a day it
     pays `DAILY_XP`, on the arcade card's `daily`, tycoon.ts `cleanArcade()`); the day's game's ready card says its
     target and your best today, the game-over card when it's beaten (arcade-ui.ts); **the daily board** inside the
     grand front, east of its east door, turned to whoever walks in: today's game lit, a bar your best today fills, a
     tick when beaten; **the hall of fame** on the main tower's floors 14 and 15 (their coming-soon spots gone): on 14 a
     board a game round the glass (you against the made-up rivals, ranked, a bar each, the best rival over gold), on 15
     a glass case a game round the core, a bronze, silver or gold star by `tierOf()` (the claw's by the kinds of plushie
     won). halloffame.ts (DOM-free) and hallfame3d.ts (in the inside's chunk: one painted sheet, painted again when what
     it shows changes; the stars one instanced mesh). Tests `tests/halloffame.test.ts`, `tests/arcade.test.ts`; the
     smoke test's `arcade` scene reads the ready card's daily line. Shots: `docs/emporium-shots/phase-7.webp`.
8. **Pool and darts.**
   - The owner's answers (2026-12-03): **pool in 3D at the table** in the west tower's pool hall (T1-4: the camera
     over the real table, aim along a guide line, pull back for power, spin; Degen leaning over with the cue), **darts
     in 3D at the oche** in its darts lounge (T5-6: the camera behind Degen facing the real board, a sight that drifts,
     thrown when it's on; he throws in 3D); the games **8-ball and 9-ball against the house's player, 501 against the
     house (finished on a double) and round the clock** (1 to 20, then the bull, against the clock); **the full
     tie-in**: XP as the arcade's, in the daily challenge's turn of games, a board and a trophy case each in the hall
     of fame.
   - *Built, signed off by the owner (2026-12-03), live:* **the pool hall** on the west tower's floors 1 to 4 (their
     coming-soon spots gone): two tables a floor, 8-ball north of the core and 9-ball south, a long lamp over each; walk
     up to the west end, press F. The camera comes down behind the cue ball along the aim;
     ←/→ turn it along the guide line, ↑/↓ set top or back spin, hold the button to pull the cue back (the power rises
     and falls), let go to shoot; Degen stands at the table's end while
     the cue's drawn at the ball (his lean over it not yet: a pose of his own to come). **The house's player** takes its turns on the
     same table (a moment's think, its cue turning to its pick, the ghost-ball shot, off by a seeded error so it misses
     now and then). 8-ball: open table, groups on the first legal pot, fouls pass the table with the cue ball back on
     its spot, the black last wins; 9-ball: lowest ball first, the 9 on a legal shot wins (a combination or the break
     too). **The darts lounge** on floors 5 and 6: two boards a floor on a dark backboard along the north glass, the oche
     a line in front of each; 501 at the west board (three darts a turn against the house, finished on a double, a bust
     back to the turn's start), round the clock at the east (1 to 20, then the bull, against the clock). The camera
     behind Degen on the board, a sight drifting over it; press when it's on and the dart flies and sticks where it
     lands. The boards carry no numbers (the rings and segments only). **The full tie-in:** all four in the arcade
     card's XP and plays (`ARCADE_IDS`), in the daily challenge's turn of games (now eleven; the day's challenge keyed to
     its game, `daily.id`), a board and a trophy case each in the hall of fame (the sheet 4 by 3, the boards and cases
     eleven). Rules arcade-pool.ts and arcade-darts.ts (DOM-free, seeded), the layout poolhall.ts (DOM-free: the
     tables, the lanes, their feet, where you stand, the views), the drawing poolhall3d.ts (in the inside's chunk: the
     balls and the darts instanced). Tests `tests/arcade-pool.test.ts`, `tests/arcade-darts.test.ts`,
     `tests/poolhall.test.ts`, `tests/arcade.test.ts`, `tests/halloffame.test.ts`; the smoke test's `pooldarts` scene.
     Shots: `docs/emporium-shots/phase-8.webp`.
9. **Laser tag.**
   - The owner's answers (2026-12-03): **three linked levels** on the main tower's T5-7 (each floor a level of cover
     and neon walls, ramps and openings between them, so you shoot up and down; the floors kept); played **on foot in
     walk mode** with a laser blaster that aims and fires as target practice's guns do; the drones **dodge and hide**
     (they glow, dodge when aimed at, duck behind cover; each tag scores, the faster more; a round against the clock;
     nothing attacks you); **the full tie-in**: XP as the arcade's, in the daily challenge's turn of games, a board and
     a trophy case in the hall of fame, the laser tag badge on his wall at home.
   - Built, signed off and live (2026-12-03): **the arena** on T5, T6 and T7 of the main tower, each
     level's cover on its own floor's plate (turned with it): low walls with a thin neon line along the top to shoot over, tall
     dark panels with a neon stripe to hide behind (cyan on T5, magenta on T6, gold on T7), the middle kept clear for
     the core, the lift doors and the stairs. **The openings:** two railed shafts cut through T6's floor and two
     through T7's at opposite corners (`CX_VOIDS`), glass round each with a neon line at its foot, so you see and shoot
     up and down between the levels; you climb by the stairs (no ramps). **The round:** the prompt by T5's lift,
     its card (start, the day's challenge if it's laser tag's), then you're on the pad on foot, the blaster out in his
     hand: aim with the camera, the button fires a beam along the sight (one shot each 0.22 s; cover, the slabs and the
     core stop it). Six drones at once over the three levels, flying a web of points and up and down the shafts: a
     drifter, a darter and an ace (from 20 s in), quicker ones worth more; aimed at they may dodge aside, seen too long
     they hide where you can't see them, then come out again; a tagged one bursts and is back a moment later out of
     sight. Tags close together build a combo. Sixty seconds, a strip at the top with the score, the time and the
     tags, its × to stop; leaving the floors ends the round. Nothing shoots back, no health. **The full tie-in:** in
     the arcade card's XP and plays (`ARCADE_IDS`), the daily challenge's turn of games (now twelve), a board and a
     trophy case in the hall of fame (twelve each; the sheet 4 by 4), and **the badge** on his trophy wall at home, at
     the bottom shelf's end, in bronze, silver or gold by the best round (`BADGE_TIERS`: 2500, 4000, 5500, arcade.ts
     `TIERS.tag`). The keys card has a "Laser tag" mode. Rules and layout lasertag.ts (DOM-free, seeded: the cover,
     the shafts, the shots and sight lines, the drones' web, dodging and hiding, the round), the arena drawn by
     lasertag3d.ts in the inside's chunk, the round lasertag-ui.ts (its own lazy chunk: the cards, the strip, the
     drones instanced, the beams, the blaster), walk mode's `play()` hook (the fire button, the crosshair, the arms
     up). Tests `tests/lasertag.test.ts` (a bot moving round the arena averages over 4000 against under 400 firing
     wild), `tests/hometrophies.test.ts`, `tests/halloffame.test.ts`, `tests/walkkeys.test.ts`; the smoke test's
     `lasertag` scene. Shots: `docs/emporium-shots/phase-9-arena.webp` (the levels, a shaft, the card, the badge) and `phase-9-round.webp` (a round: the beams, the drones).
10. **The lanes, skill alley and the retro museum.**
   - The owner's answers (2026-12-03): **the lanes** (main T9-10) played **behind the ball** as pool is (step up,
     F, the camera behind the ball; ←/→ line up, hold for power, spin on release), ten frames against the house's
     bowler on the next lane; **skill alley** (west T7, T13-15) **all four**: hoops (baskets against the clock, the
     hoop sliding later), rolling lanes (balls up a ramp into scoring rings), the reaction wall (lights to hit before
     they fade) and the strength tester (a timed swing on a moving meter, the puck up to the bell); **the retro
     museum** (west T9-12) **six new retro games** in a chunky 8-bit look and sound on period cabinets, each with a
     plaque of made-up history (all original, never a copy of a real classic); **all of it, then one sign-off**, with
     the full tie-in (XP, the daily turn, the hall of fame, a trophy), started once Phase 9 is live.
   - **Built** (2026-12-03, live under the owner's call to put Phases 10-15 live as each passes every check). **The
     lanes** on the main tower's T9-10: two pairs a floor along the plate, north and south of the core, yours the
     inner lane and the house's bowler's the outer; maple beds raised on the floor, gutters, the approach behind a
     neon foul line, the arrows, the kickbacks, the pit and a hood lit along its front, the ball return and a bench.
     Step up to the approach, F: the camera behind the ball; ←/→ line up, the button held fills the power (rising
     and falling) while ←/→ set the spin you let go with (↑/↓ too); a dotted line down the lane shows the hook the
     ball will take. The ball skids on the oil, hooks past it, and knocks the pins as circles (off each other and the
     kickbacks); ten frames scored as bowling is, the tenth's extra balls, the house bowling on its lane as you do
     (its line planned for the pocket, off by a seeded error: it averages about 125). The camera follows the ball
     and stays on the pins as they fall. **Skill alley** on the west tower: Hoop Shot on T7 (a netted ramp to the
     hoop; baskets against the clock, three-pointers in the last seconds, the hoop sliding from 20 s), Ring Roll on
     T13 (an alley up to the rings; nine balls, rings and corner pockets), Flash Wall on T14 (a wall of lights; hit
     each before it fades), Bell Ringer on T15 (the tower and its bell; five timed swings on a moving meter), two
     machines a floor, each full screen as a cabinet is. **The retro museum** on the west tower's T9-12: six new
     games in a chunky 8-bit look with square-wave chip sounds, on squarer, older cabinets with their colours down
     their sides and a still of the game on the screen, two a floor on T9-11 and all six on T12; each has a brass
     plaque on a post and its made-up history on the game's card: **Moon Hop** (set a hopper down on the pads, the
     fuel shrinking, the wind from the third), **Vault Run** (coins in a maze, patrol bots), **Star Lanes** (hold the
     lanes against waves of raiders), **Volley** (first to seven against the machine), **Neon Worm** (eat and grow)
     and **Rotor Run** (one button: climb through the cave). **The full tie-in:** all eleven in `ARCADE_IDS` (the
     card's XP and plays), the daily challenge's turn (now twenty-three), a board and a trophy case each in the hall
     of fame (its boards and cases now spread round the floor's glass on every side, `aroundTheGlass()`), and **the
     pin** on his trophy wall at home, after the badge, by the best game (`PIN_TIERS`: 120, 170, 220). Layout
     gamefloors.ts (DOM-free: `LANE_PAIRS`, `laneX()` the lane drawn shortened down its middle, `MACHINES`,
     `RETRO_CABS`, their feet, and `GAME_SPOTS`, every table, board, lane, machine and cabinet in one list, the pool
     hall's first), drawn by gamefloors3d.ts in the inside's chunk (the pins, balls and the aim's dots instanced);
     the rules arcade-bowl.ts and arcade-hoops, -roll, -react, -bell, -lander, -vault, -raid, -volley, -worm, -rotor
     (each with its view). Tests `tests/arcade-bowl.test.ts` (the scoring, the hook, a pocket ball, seeded games, the
     house), `tests/gamefloors.test.ts`, each new game's (a bot past its mark, a still player not), and
     `tests/hometrophies.test.ts`; the smoke test's `lanes` scene (a ball bowled, Moon Hop at its cabinet, a shot at
     Hoop Shot). Shots: `docs/emporium-shots/phase-10-lanes.webp` (the lanes, a ball rolling in, the pins down, the
     pin on the trophy wall) and `phase-10-alley-museum.webp` (the museum's T12, a cabinet's card and plaque, Hoop
     Shot, Flash Wall, Bell Ringer, Hoop Shot played).
**The owner's call (2026-12-03): Phases 10 to 15 in one run**, each phase live as it passes every check (no stop
for a sign-off between them), on the answers below; Phase 14 as the design above.

11. **Hologram mini golf.**
   - The owner's answers (2026-12-03): **eighteen holes** over main T11-13, played with Knob Hill golf's pull-back
     swing and camera; par a hole, a scorecard, hologram scenery (ramps, a loop, a spinner, a river).
   *Built (2026-12-04), live as it passed (the owner's call): **Holo Links**, eighteen holes on main T11-13, six a
     floor on patches round the core (two along the north side, one down the east, two along the south, one up the
     west, played round the floor in that order), each named and a par of two to four (par 53 all told). The
     scenery: ramps and plateaus, a loop of light you need the speed to get through (or the ball rolls back), the
     spinners' bars turning, the river (a stroke's penalty and back where you played from) with bridges over it,
     bumpers that kick, walls and posts; the felt with a hologram grid, the rails lit along their tops in the floor's
     colour, a flag and cup a hole (no numbers). **Golf's swing and camera:** ←/→ aim, the button three times as
     Knob Hill's meter (start, the power on the way up, past full harder; the accuracy on the way down, early a pull,
     late a push), or golf's pull-back on a touch screen (down for the power, across for the lean); the camera
     behind the ball down the aim, further back as it rolls. **The round** is always all eighteen, from the floor's
     tee you start at round the course (from T13: its six, then T11's and T12's), up the floors as it goes; the
     scorecard a row of eighteen cells along the strip with golf's meter under it (gold a hole in one, green under
     par, cyan par, pink over), the header the hole, its par, the stroke and the card against par. A hole scores
     points by its strokes (a hole in one 500, par 300, a hundred a stroke either way); seven strokes and it's
     picked up. In the arcade card and the daily turn (`TIERS.mini`: 4200, 5400, 6300). Layout minigolf.ts
     (DOM-free: `PATCHES`, `HOLES`, `miniFeet()`, `miniStand()`, `miniView()`), the rules arcade-mini.ts (DOM-free:
     `rollStep()`, golf's `METER` and `pullShot()` held the same by the tests), the strip arcade-mini-view.ts, drawn
     by minigolf3d.ts in the inside's chunk (the ball, the aim's dots and the spinners' bars moved in a round), run
     by arcade-ui.ts in its new `strip` mode (the game's `at()`, `stand()` and `pull()` hooks). Tests
     `tests/minigolf.test.ts` (the patches, each hole's pieces, the camera inside the glass, every hole holed at par
     by a bot that plays round the walls) and `tests/arcade-mini.test.ts` (golf's meter and pull-back, the cup, the
     river, the loop, the spinners, a round of eighteen from two floors); the smoke test's `lanes` scene plays a
     putt. Shots: `docs/emporium-shots/phase-11-links.webp`.*
12. **The drone hangar and the race; the free-run course.**
   - The owner's answers (2026-12-03): the drone flies out of the hangar's doors (main T17-19) on **flying's own
     controls**, through rings round the three towers against the clock; **the free-run** (T20-22) a timed course of
     ledges and gaps with walk mode's jump, vault and crouch.
   - *The drone race built (2026-12-04), live as it passed (the owner's call), the free-run to follow it: **Ring Run**.
     **The hangar** on main T17-19: racks along the side walls of all three floors with drones parked on them, and on
     T17 the launch pad (a deck, its landing mark, a ring of light) in front of **the hangar's doors**, an opening in
     the glass of the plate's north face (complex.ts `HANGAR_DOOR`; towers.ts cuts the glass there and puts a transom
     over it), the hazard-lit sill and a low rail across it (you never walk out). You stand at the pad's rail to fly.
     **The controls are flying's helicopter's:** ←/→ turn, ↑/↓ ahead and back, Shift or Space climb, C or Q sink (a
     sink button of its own on a touch screen); let go and it holds where it is, easing into its speed. **The race:**
     out of the doors and through sixteen rings in order (the next one magenta, the few after it cyan), round the
     west tower, past the main tower's scoreboard, round the east tower, over the top and back in through the doors,
     against the clock (two and a half minutes). The drone slides off the towers (each floor's square, turned with
     it, up to the crowns), the sky bridges and the hangar's walls; never below the city's roofs away from the doors;
     no damage, no crash. A finish scores by its time (twelve thousand less a hundred a second, at least two
     thousand); out of time, a hundred a ring. In the arcade card and the daily turn (`TIERS.drone`: 5500, 7000,
     8500). The rules drone.ts (DOM-free: `HANGAR_FLOORS`, `RINGS`, `collide()`, `stepDrone()`, `droneStand()`,
     `droneView()`), drawn by drone3d.ts (the hangar into the inside's batch, the parked drones on the bare layer; the
     race's drone and rings hung in the city's group while a race is on), run by arcade-ui.ts in its `3d` mode (the
     game's `sink`: the held lever and its touch button). Tests `tests/drone.test.ts` (the floors and the spot, the
     stand and the pad, every ring clear of every solid, a bot round the course in good time, out through the doors,
     the hangar's walls, the towers and bridges, a ring only the way it faces, out of time, the chase camera); the
     smoke test's `lanes` scene flies out through the first ring. Shots: `docs/emporium-shots/phase-12-drone.webp`.*
   - *The free-run built (2026-12-04), live as it passed: **Sky Dash**. The course is the band of floor between the
     glass and a glass partition round each floor's middle (the lifts and the stairs stay in the middle, untouched),
     one way round each of T20, T21 and T22 and up the stairs between them: the partition open where the course goes
     into and out of the middle, a pane across the band at each end. Along it: **ledges** (dark blocks with lit edges)
     to jump onto, the tallest climbed from the one before it; **gaps** over **the drop** (a near-black floor with a lit
     edge: feet down on it put you back at the last checkpoint); **bars** to vault (Jump going at one goes over it,
     as outside); **beams** too low to stand or jump under, ducked by crouching or sliding (sprint, then Crouch).
     **The ceiling** is real on the band: a jump stops his head under the floor above's slab (it used to carry him
     up through it from a tall ledge, the browser check found), so the ledges are low (at most 0.7) and every gap
     is sized for a jump with the head room there is. The walk camera stays on the band (the panes are its walls
     too). A beam never comes just after a bar (off a vault he's too slow to slide). Every band was run in a browser:
     the jumps, the vaults, crouching and sliding under the beams.
     **Checkpoints** are gates over the band (the start gold, the finish pink, the rest cyan), counted only in order.
     The start's prompt is in T20's middle by its way in; Start puts you at the start gate and the clock runs (five
     minutes at most); leaving the course (a lift, the stairs down) ends the run. A finish scores by its time (twelve
     thousand less a hundred a second, at least fifteen hundred); out of time or ended, two hundred a checkpoint.
     In the arcade card and the daily turn (`TIERS.run`: 5000, 6500, 8000). The rules freerun.ts (DOM-free: `PIECES`,
     `CHECKS`, `stepRun()`, `inPit()`), drawn by freerun3d.ts into the inside's batch; complexinside.ts gives walk.ts
     the ledges to stand on (`cxFloorAt()`), the ledges and bars as walls (`cxWall()`, a bar passed on the way over
     it), the beams (`cxDuck()`) and the bars to vault (`cxLows()`, walk.ts `overCx()`); the cards and strip
     freerun-ui.ts (laser tag's). Tests `tests/freerun.test.ts` (the band on the plate and out of the middle, the
     ways in and out over the stairs, every gap on the line jumpable under the ceiling and every climb reachable, the bars vaultable and
     the beams too low, walk.ts's hooks, the checkpoints in order and their put-backs, the run's rules); the smoke
     test's `lanes` scene starts a run, falls into the drop and is put back at the start. Shots:
     `docs/emporium-shots/phase-12-freerun.webp`.*
13. **The east tower's floors:** the simulators, the theatre, the rhythm hall, the VR rooms.
   - The owner's answers (2026-12-03): **all four, as planned**: the sims (T1-4) a rig to sit in, racing the kart
     park's circuits on the kart's own physics against the clock; the hologram theatre (T5-7) a show to sit and
     watch; the rhythm hall (T9-12) two new rhythm games; the VR rooms (T13-15) three short made-up worlds to look
     round.
   - *The sims built (2026-12-04), live the same day as they passed (the owner's call): **Sim Rig**. Four rigs on each of the east tower's T1-4, two along each long side of the plate facing
     out at the glass: a bucket seat on its frame, the pedal box, the wheel on its column and three screens round the
     front (dark, the road drawn on them in a few thin lines). A course a floor: the kart park's circuit on T1, the
     circuit the other way on T2, Riverside Raceway on T3, Riverside the other way on T4. You walk up beside a rig,
     the camera goes in over the seat onto its screens and the race fills the screen; he's sat in the rig as it
     starts and stays sat when you close it (moving stands him up, as at his desk at home). **The kart's own
     physics:** kart-sim.ts's time trial, the rocket kart at the sport class, alone on the course (↑ gas, ↓ brake,
     ←/→ steer, the button the hop and drift; the pads, the jump, the run-off and the put-back all the park's): two
     laps of the circuit, one of Riverside (twice the length). The picture is a chase view in perspective drawn from
     the course's own line at night (the run-off, red and white kerbs, the tarmac in two tones a stretch, the pads'
     chevrons, the start's chequers, the banking), the skyline turning with the kart, the kart from behind sliding in
     a drift with its sparks and its flame on a boost, the start's three lights, a little map and the speed's bar;
     the header the lap, the time and the best lap. **The score** is the time against par (the park's own driver's
     time over the laps): ten thousand at par, more faster, less slower; out of time (twice par), a share of two
     thousand by how far round. In the arcade card and the daily turn (`TIERS.sim`: 7000, 8500, 9800). Layout
     simrig.ts (DOM-free: `SIM_FLOORS`, `SIM_COURSES`, `RIGS`, `rigStand()`), the race arcade-sim.ts (DOM-free:
     `PAR`, `SIM_LAPS`, `simScore()`, `rulesFor()`), its picture arcade-sim-view.ts, the rigs simrig3d.ts in the
     inside's chunk; walk.ts `placeAt()` takes a `seat`. A wide game keeps its shape on an upright phone now
     (`object-fit: contain` on the arcade's screen). Tests `tests/simrig.test.ts`, `tests/arcade-sim.test.ts`; the
     smoke test's `lanes` scene races away from the lights and is sat in the rig after. Shots:
     `docs/emporium-shots/phase-13-sims.webp`.*
   - *The theatre, the rhythm hall and the VR rooms built (2026-12-04), live with the sims. **The hologram theatre**
     (T5-7): a round stage on each floor near the glass (the south side on T5 and T7, the north on T6), two curved
     rows of seats round its inner side, fourteen, each facing the stage's middle, an aisle down the middle to the
     lifts. Walk up to a seat and Sit, as on a bench in a park; the show plays over the stage as hologram pieces:
     four acts in a loop (a dancer; the Emporium's tower built floor by floor; the Sky Wheel turning; a comet's tail
     spiralling up), sixteen seconds each, fading in and out, each floor a quarter of the loop on from the one below
     so the three never show the same act; under reduced motion each holds a still of its act. **The rhythm hall**
     (T9-12): four cabinets a floor, two along each long side with their backs to the glass, a lit step pad in front
     of each. Two new games on the dance floor's song, windows, points and life bar: **Beat Lanes** (three lanes, ←,
     the button and →, notes falling to the line, some holds to keep held to their end) and **Orbit** (a needle sweeps
     the ring once a bar; the button as it crosses a gold tap, ← or → at a pink flip, which turns it back the other
     way: flips score double). **The VR rooms** (T13-15): four booths a floor, a round pad with a rail along its glass
     side and the headset on a post; a made-up world a floor: Coral Deep (fish in deep water, coral and light falling
     from above), Moon Garden (glowing moths under a ringed planet over grey hills), Cloud Harbour (kites over a sea
     of cloud and floating islands at sunset). **Far Worlds**: look all the way round and up and down with the
     arrows, find the world's six creatures as they drift and tag each in the sights with the button, ninety seconds;
     a thousand a find and, all six found, fifty a second left; after thirty seconds the edges show where the hidden
     ones are. In the arcade card and the daily turn (`TIERS.beat` 20000, 32000, 44000; `TIERS.orbit` 20000, 33000,
     44000; `TIERS.vr` 4000, 7500, 9500). Layout theatre.ts and eastfloors.ts (DOM-free), the games arcade-beat.ts,
     arcade-orbit.ts and arcade-vr.ts (DOM-free) with their pictures, the drawing theatre3d.ts and eastfloors3d.ts;
     complexplan.ts's new `seat` hook for the seats. Tests `tests/theatre.test.ts`, `tests/eastfloors.test.ts`,
     `tests/arcade-beat.test.ts`, `tests/arcade-orbit.test.ts`, `tests/arcade-vr.test.ts`. Shots:
     `docs/emporium-shots/phase-13-east.webp`.*
14. **The photo studio, the dance club, the sky lounges and the sky deck.**
   - *Built (2026-12-04) as designed, live the same day as it passed (the owner's call). **The photo studio** (main T23): a
     backdrop along the south glass with its paper run out over the floor, a mark on it, two soft lights on stands and
     the camera on its tripod. On the mark, "Photo studio" puts him there and the camera on him from the tripod; a card
     along the bottom picks a pose (Wave, Cheer, Salute, Dance: walk mode's emotes) and Snap: he strikes it and at its
     moment the frame is taken, given the comic look (the colours stepped, a touch more saturated, halftone dots in the
     darks), and set on a portrait page with an ink-edged panel, a burst word in a star and a caption ("Live at the
     Emporium"); Save downloads it as a picture, Again takes another; nothing costs. **The dance club** (T24): a dance
     floor of lit tiles stepping their colours while you're on the floor (still under reduced motion), the DJ's booth
     between two speaker stacks on the south glass, a bar with stools along the north glass; "Dance" on the floor dances.
     **The sky lounges** (main T25-31, the twins' T17-22): armchairs in pairs along the north and south glass and a row
     along the east, all facing out at the view, a side table between each pair, a juice bar along the west glass (and
     one in the club), a plant in each corner and a rug; each floor its own colours (blue, plum, sea) and its own
     made-up juice, "on the house". Walk up to a chair and Sit, as in the theatre. **The sky deck** (T32-34): the photo
     booth, an arch at the north glass on T32, the same card with the city behind you ("Sector 7, from the sky deck");
     on T34 a glass floor over the drop, walked on, the floors under it on T33 and T32 open and railed (each opening
     leaning the twist's way, so the glass is over it), looking down three floors to the lounge on T31; armchairs round
     them facing out. Layout skyfloors.ts (DOM-free), the photo's rules photo.ts (DOM-free), the card studio-ui.ts,
     drawn by skyfloors3d.ts in the inside's chunk (the club's tiles instanced); complexplan.ts's `CX_GLASS` (a hole in
     the drawn slab, still a floor). Sit now puts him on the floor he's on (walk.ts, from his own height), never the one
     below, and keeps his feet on it while he's sat (found at go-live: he sank a floor in the theatre and stood up
     there). Tests `tests/skyfloors.test.ts`, `tests/photo.test.ts`; the smoke test's `lanes` scene snaps a photo in
     the studio, dances in the club, sits in a lounge and stands up there and in the theatre on their own floors. Shots: `docs/emporium-shots/phase-14-top.webp`.*
15. **The review:** the full shot set, phones, `?fps` and `?bench` on the phone tier, the guide brought up to date
    (a guide file of its own, `docs/guide/emporium.md`, listed in CLAUDE.md's index).
   - *Done (2026-12-04), live as it passed (the owner's call). The guide's own file `docs/guide/emporium.md` (the
     Emporium's text moved there word for word from `landmarks.md`, a section a phase, the rules for the whole
     complex and a floor-by-floor table checked against the code), in CLAUDE.md's index. The shots: a sheet a phase,
     and `docs/emporium-shots/phase-15-phone.webp`, every floor of the run on an emulated phone at the low tier. On
     the phone tier the floors draw 227-371 calls and 0.72-1.16M triangles (the VR rooms and the theatre the
     heaviest), inside the city's own range on the same phone (`?bench`: the street 369 / 1.00M, the route's peak
     379 / 1.18M). Two bugs found at the go-live and fixed: he sank a floor sat in the theatre or a lounge, and Sit
     did nothing during an emote. After it, the owner's pick: a view pinned against the glass at a lounge
     armchair now eases round to the side with room. The figures and notes: `docs/guide/emporium.md`'s "The review".*

Each phase is built only with the owner's sign-off. The order of phases 6 to 14 is the owner's to change.

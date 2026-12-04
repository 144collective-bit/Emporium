# Tests

Part of the project guide (`CLAUDE.md` is its index). Moved here word for word from `CLAUDE.md`;
keep it up to date when what it describes changes.

## Tests

- `npm run typecheck` (`astro sync`, then `tsc` with `--noUnusedLocals`)
  checks the types and that nothing declared is left unused; the "Build
  site" Action runs it first, so a type error stops the build too.
- `npm run lint` (eslint with typescript-eslint, `eslint.config.js`; the
  polish plan's Phase 10) holds what tsc doesn't: `prefer-const`, `eqeqeq`,
  the recommended catches for plain mistakes, and no `document`, `window`
  or `localStorage` in the DOM-free rules files listed in `DOM_FREE` there
  (a new rules file goes on that list). The Action runs it after the
  typecheck. Keep it fast and minimal: unused declarations are tsc's.
- `npm test` runs `tests/*.test.ts` with Node's own test runner
  (`scripts/test.mjs` bundles each with esbuild first; `npm test -- drive`
  runs only matching files; a line per file with its time and the slowest
  five at the end, `scripts/test-reporter.mjs`; motionmatch.test's
  wall-clock check is skipped under `CI`). `npm run test:wide` runs them all in Phase
  10's bigger world (`WORLD_EXT`): run both when anything reads the edge. The "Build site" Action runs them before the
  build: a failing test means no zip.
- The baked data (the routes, verges, rolls...) is worked out once a run
  and handed to every test file (`scripts/test-baked.mjs`, baked.ts
  `__cityTestBaked`), so each doesn't make it again; the tests of what's
  baked (`MAKE` there: baked, routes, crowdclips, commons, verges, rolls,
  metro, viaduct)
  make it themselves. A new module that bakes adds its test to `MAKE`.
  `TEST_BAKED=0 npm test` runs without it.
- They cover the code that's free of the DOM and scene code: the street plan
  (`layout.ts`, `streetplan.ts`), the cars' measurements, interiors and where your car is hollow (`carspec.ts`, `carinside.ts`), the cars' shape (`tests/carshape.test.ts`: the bend of cars.ts `warpOf()` leaves what's between the arches alone and never folds, the rounded outlines stay inside the specs' corners, every model builds whole), your car's springs (`suspension.ts`), the garage's customisation (`carlook.ts`, the look in `mycar.ts`), your motorbikes (`mybike.ts`, `bike-sim.ts`, their place in the save and `bikeMark()`, in `tests/bike.test.ts`), the traffic's trucks, patrol cars and bikes (`fleet.ts`), downtown (`downtown.ts`), its modelled fronts (`facade.ts`: which side walls face a street) and the rooms behind their bare windows (`rooms.ts`), the ring highway
  (`highway.ts`), the traffic's routes and lights (`routes.ts`), collision data, doors, the gun counter, the garage
  and the spawn (`solids.ts`), your car
  (`mycar.ts`), the driving rules (`drive-sim.ts`), target practice
  (`combat-sim.ts`, `weapons.ts`), how the guns feel (`gunfeel.ts`) and their shapes (`gunshapes.ts`), the multiplayer protocol's checks (`protocol.ts`), the emotes and phrases sent online (`chat.ts`: each emote one walk mode plays), the economy (`tycoon.ts`, the market square in
  `solids.ts`), the city's game (`catalog.ts`, `missions.ts` and the
  clock format in `ui.ts`, in `tests/game.test.ts`), Getting started and
  the save backup (`guide.ts`, `backup.ts`), the layout snapshot (nothing that exists moves, `tests/snapshot.test.ts`), the tile grid and the collision grid (`tiles.ts`, `boxgrid.ts`), building as you go (`tileplan.ts`, `tilebatch.ts`, `tilework.ts`), the outskirts' trees and the camera's bounds (`outskirts.ts`, `bounds.ts`), the building kits and recipes (`kits.ts`, `recipes.ts`), Liberty Bridge (`liberty.ts`), Harbour Bridge (`harbour.ts`),
  getting about (`places.ts`, `metro.ts`, taxis' drives in `routes.ts`, `ambience.ts`), the river's shape (`river.ts`), City view's free camera (`freecam.ts`: its keys, flying, mouse look, the wall and the ceiling; `freecollide.ts`: its bumps and `gap()`), the river's life, the river bus and boating (`riverlife.ts`, `riverbus.ts`, `riverroute.ts`, `boat-sim.ts`), how the traffic behaves (`traffic.ts`), the people on the sidewalks (`pedestrians.ts`), the live settings (`live.ts`), the buses' stops, the boats and the dusk (`transit.ts`, `boats.ts`, `dusk.ts`), the night's haze from high (`skyhaze.ts`), a still city's ticks catching up with the sky (`stillticks.ts`), The Trenches (`trenches.ts`, `projects.ts`, `commons.ts`, `grit.ts`, `streetwall.ts`, `avenue.ts`, `riverside.ts`, `waterfront.ts`, `nightmarket.ts`), Westlake Park (`westlake.ts`, `stadiumroad.ts`, `parklife.ts`, `gardens.ts`), Uptown (`uptown.ts`, `highrise.ts`, `plaza.ts`, `plazadress.ts`, `boulevard.ts`, `boulevarddress.ts`, `kerbside.ts`, `skydeck.ts`, `skyline.ts`, `uptownlife.ts`, `streetlevel.ts`, `uptownsites.ts`, `streetlife.ts`, `wheel.ts`, Uptown North in `uptownnorth.ts`, the town car in `cars.ts`), the kart park's facility (`kartfacility.ts`), its clipping (`kartside.ts`, `camRoom()`, `tests/kartclip.test.ts`) and its crowd, marshals and podium (`kartcrowd.ts`), the walk camera's lens up close (`lens.ts`: the near plane in by the walls and by the fighters' bodies, City view's in low down and beside a building, people on the lens left undrawn), the blocks' lots pulled in never NaN (`insetPoly()`, `tidyPoly()` in `streetplan.ts`), how each tier smooths its edges and what a render target holds (`targets.ts`), the seam map, the clearing rule, the ground, the blocks' edges, the rolls, Southfield, the slivers by the highway, the lamps' mix, the ring avenue and the park's east walk (`seams.ts`, `landuse.ts`, `palette.ts`, `ground.ts`, `verges.ts`, `rolls.ts`, `southfield.ts`, `fringes.ts`, `lampmix.ts`, `ringstreet.ts`, `parkedge.ts`), the karts' frames and their driver (`kartframe.ts`), the aircraft's control surfaces and gear (`airframe.ts`), the Emporium complex walked inside (`complexinside.ts`, `complexlifts.ts`: every lift stop clear, every stair walked up and down, the doorways, the galleries and the bridges crossed, the glass, cores and openings stopping you, the roofs railed, the prompts and the camera's boxes: `tests/complexinside.test.ts`; its podiums, towers and solids: `tests/complex.test.ts`), the Emporium's arcade (`arcade.ts`, `arcadehall.ts`: the arcade card, a run's XP and its daily cap, the hall's furnishings and the cabinets' prompts, `tests/arcade.test.ts`; each game's rules, seeded, played by a bot past its mark: `tests/arcade-breaker.test.ts`, `-runner`, `-stack`, `-dash`), the daily challenge board and the hall of fame (`halloffame.ts`: the boards and cases on floors 14 and 15 clear of the core, the lift doors and the stairs, walked up to and stopping you, the daily board clear of the grand front's ways in, the tables' bars, the stars, the daily bar: `tests/halloffame.test.ts`), the pool hall and the darts lounge (`poolhall.ts`: two tables and two boards a floor, clear of the core, the lift doors and the stairs, stopping you, where you stand and its prompt, the views inside the glass: `tests/poolhall.test.ts`; pool's rules, `arcade-pool.ts`: the physics, the pockets, the fouls, 8-ball's groups and black, 9-ball's lowest first, the house's player, a game always ending: `tests/arcade-pool.test.ts`; darts' rules, `arcade-darts.ts`: the board's scoring, 501's double out and bust, round the clock, the house: `tests/arcade-darts.test.ts`), laser tag (`lasertag.ts`: the cover clear of the core, the lift doors, the stairs and itself, stopping you, the shafts open and railed, the prompt, the shots stopped by cover, slabs and the core, the drones' web joined and clear, tags, the fire rate, the respawn out of sight, the combo, dodging and hiding, a moving bot's rounds well over a wild one's: `tests/lasertag.test.ts`; its badge on the trophy wall: `tests/hometrophies.test.ts`), the lanes, skill alley and the retro museum (`gamefloors.ts`: the lanes, machines and cabinets clear of the core, the lift doors and the stairs, stopping you, every game spot on its floor with its prompt and its view, the pool hall's kept first: `tests/gamefloors.test.ts`; Ten-Pin's rules, `arcade-bowl.ts`: the scoring, the rack, the hook and the plan, gutter and pocket balls, seeded games to the end, the house's average, the controls: `tests/arcade-bowl.test.ts`; the ten screen games, each seeded, a bot past its mark and a still player not: `tests/arcade-hoops.test.ts`, `-roll`, `-react`, `-bell`, `-lander`, `-vault`, `-raid`, `-volley`, `-worm`, `-rotor`; the lanes' pin on the trophy wall: `tests/hometrophies.test.ts`), hologram mini golf (`minigolf.ts`: eighteen holes six a floor, the patches apart on the plate, each hole's pieces inside it, the tee and cup dry and clear, the stand and the camera inside the glass and off the core, every hole holed at par by a bot that plays round the walls: `tests/minigolf.test.ts`; its rules, `arcade-mini.ts`: golf's meter and pull-back the same, a hole's points, the cup's drop and lip-out, the river's penalty, the loop, the spinners, a round of all eighteen from two floors' tees: `tests/arcade-mini.test.ts`), the drone hangar and Ring Run (`drone.ts`: the hangar's floors and spot, the stand and the pad inside, every ring clear of every solid, a bot round the course in good time, straight out of the doors through the first ring, the hangar's walls, floor, ceiling and racks, never inside a tower, a bridge or out of the box, a ring counted only the way it faces, out of time, the chase camera: `tests/drone.test.ts`; the racks in the main tower's solids: `tests/gamefloors.test.ts`), the free-run, Sky Dash (`freerun.ts`: the band on the plate and out of the middle, the lift doors and the stairs in the middle, the ways in and out over the flights, every gap on the line jumpable under the ceiling and every climb reachable, room to stand on every ledge and the floor above out of reach, the bars vaultable and the beams too low to jump, walk.ts's hooks `cxWall()`, `cxFloorAt()`, `cxDuck()`, `cxLows()`, the checkpoints in order with their put-backs, the run's rules and points: `tests/freerun.test.ts`), the sims, Sim Rig (`simrig.ts`: four rigs on each of the east tower's T1-4, a course a floor, the rigs apart and stopping you, the spot beside each clear with its prompt, the seat in the rig, the camera from behind it: `tests/simrig.test.ts`; its race, `arcade-sim.ts`: par the park's own driver's time on all four courses, a still kart out of time, the gas, brake, steer and the lights, each rig's rules: `tests/arcade-sim.test.ts`), the hologram theatre (`theatre.ts`: a stage on each of T5-7, fourteen seats round each clear of the core, the lift doors, the stairs, the stage and each other and facing it, where he stands to sit clear and on the floor, the `seat` hook finding that seat, the backs and the stage stopping you, the show's loop and its still: `tests/theatre.test.ts`), the rhythm hall and the VR rooms (`eastfloors.ts`: the cabinets, pads, booths and posts on the plate, clear of the core, the lift doors, the stairs and each other, stopping you, each pad clear and facing its screen or the glass, every prompt: `tests/eastfloors.test.ts`; Beat Lanes, `arcade-beat.ts`: a fair chart with holds, a good player past the gold holding them, a hold let go, a still player out: `tests/arcade-beat.test.ts`; Orbit, `arcade-orbit.ts`: each mark where the needle is on its beat, the flips apart, a good player past the gold: `tests/arcade-orbit.test.ts`; Far Worlds, `arcade-vr.ts`: six creatures spread round each world, the button only for what's in the sights, a bot finding all six past the gold, a slower one past the mark, a still one none: `tests/arcade-vr.test.ts`), the top floors (`skyfloors.ts`: the studio, club, lounge and deck floors with no coming-soon spot, every piece on the plate clear of the core, the lift doors, the stairs, the deck's drop and each other, every prompt clear on its floor and offered, the studio's and booth's cameras inside the glass, every armchair sat on from in front facing out with its back stopping you, the glass floor walked on over the railed openings under it: `tests/skyfloors.test.ts`; the photo, `photo.ts`: the poses walk mode's emotes, the crop, the comic look's levels and dots, the page: `tests/photo.test.ts`), the Emporium complex walked inside (`complexinside.ts`, `complexlifts.ts`: every lift stop clear, every stair walked up and down, the doorways, the galleries and the bridges crossed, the glass, cores and openings stopping you, the roofs railed, the prompts and the camera's boxes: `tests/complexinside.test.ts`; its podiums, towers and solids: `tests/complex.test.ts`), Palm Court and the mall (`mall.ts`, `mallinside.ts`, the Skywalk in `malllink.ts`, Palm Court indoors in `courtinside.ts`, the roofs in `mallroofs.ts`, its fittings held to Degen's size by `FIT`), Crestmont (`terrain.ts`, `crestmont.ts`, `landscape.ts`, `coral.ts`, `estates.ts`, `mansions.ts`, `crestsites.ts`, `crestlife.ts`, its gardens, land, pads' banks and the open slopes' cover in `crestgardens.ts`, `crestland.ts`, `crestbanks.ts`, `crestcover.ts`, what's laid on the hills over the grass in `crestdrape.ts`, the premium upgrade's gateway and night glow in `crestgate.ts` and `crestnight.ts`, its balconies, roof terraces and gates in `crestgrand.ts`, its new hill mansions in `tests/crestlots.test.ts`, its new places (THE ASTERLY, VELLANO MOTOR SALON, SOLENNE) in `tests/crestplaces.test.ts`, Highcrest's cable car in `tests/cablecar.test.ts`, the Ridgeline Walk, the Belvedere and the glasshouse in `tests/crestwalk.test.ts`, its residents at leisure, the walk's walkers, Ridge Road's cyclists and the crowd's spare slots for every chunk's people in `tests/crestleisure.test.ts`), the Docks (`docks.ts`, `docksport.ts`), the Neon Mile (`strip.ts`, `resorts.ts`, `stripmarks.ts`, `monorail.ts`, `striplife.ts`), Lot 9 and its tunnel (`lot9.ts`, `lot9homes.ts`), Degen's compound and the trophy wall in his lounge (`home.ts`, `hometrophies.ts`), waking at home (`spawn.ts`: when the street round his house is ready), Endswood Estate, what's below ground and its decks, its blend and its life (`endswood.ts`, `underground.ts`, `endsblocks.ts`, `endsstreet.ts`, `endsdecks.ts`, `endsblend.ts`, `endslife.ts`), the raised highway's shape (`viaduct.ts`, `viapiers.ts`), its signs and what's under it (`viadress.ts`, `viasigns.ts`), the swing bridge (`swingbridge.ts`), the turn lanes and their arrows (`turnlanes.ts`), the country roads (`rural.ts`, `ruraldress.ts`, `ruralfence.ts`), Northgate Air Base's lines, gates, fence and keep (`airbase.ts`, `tests/airbase.test.ts`) and its drawing's sites (`airbase3d.ts`, `tests/airbase3d.test.ts`: each builds inside its rect, the fence's mesh see-through, its wire near only), its people and vehicles (`airbaselife.ts`, `tests/airbaselife.test.ts`) and its flying (`airbaseflights.ts`, `tests/airbaseflights.test.ts`), the south's small parts near only (`tests/southnear.test.ts`), the terraces dressed, their yards closed but for a gate and every alley and gate still reached on foot (`terracedress.ts`, `tests/terracedress.test.ts`), the village's gardens round the compound laid to the land, the alleys kept, the fences' kinds, the fences solid with the ways open, no footpath through a house, no two buildings overlapping, every fence's end joined (`villageplots.ts`, `tests/villageplots.test.ts`) and the south's lifted corners shared (`tests/southground.test.ts`), the golf course's layout and ground, as data (`golf.ts`, `golfground.ts`: eighteen holes, par 72, the holes apart, the club's land clear of everything, its edge wandering, what's underfoot; no step, real hills, level tees, tilted greens, playable fairways, the bunkers dug, the lakes held: `tests/golf.test.ts`, `tests/golfground.test.ts`) and in the city (`golflift.ts`, `golf3d.ts`: the baked grid the course's own, packed and unpacked, walked on as drawn, the rolls and trees off the play, the paint, the turf over every tee, green and bunker, the cart paths, Clubhouse Drive and its bed, the woods, the fence and reeds: `tests/golf.test.ts`, `tests/golfground.test.ts`, `tests/golflift.test.ts`; every test file's entry loads `golfbake.ts` first, `scripts/test.mjs`), its life (`golflife.ts`: what stands on the course, the golfers' rounds, the carts, the mower, the ducks, the golfers' look, swing, putt and sound: `tests/golflife.test.ts`) and its game's rules (`golfgame-sim.ts`: the clubs, a shot, the wind, the slice and hook, putting and the cup, the penalties, the trees, the round, every hole playable by the bot and a mishitting golfer about par, the touch pull-back's power and accuracy: `tests/golfgame.test.ts`; the pad's buttons the golf game's while it's on: `tests/walkpad.test.ts`; its score and rewards and the save's v15, `golfscore.ts`: `tests/golfscore.test.ts`; the crowd's golfers off the hole being played: `tests/golflife.test.ts`), the town streets' wear (`streetwear.ts`),
  the airport and its timetable
  (`airfield.ts`), flying your own aircraft (`flight-sim.ts`, `flight-step.ts`,
  `myplane.ts`), the merch looks and marks (`profile-data.ts`, `marks.ts`,
  in `tests/merch.test.ts`), any colour and the retired pieces in a look
  (`safeColour()`, `cleanLook()`, `tests/profile.test.ts`), random looks
  built at both detail levels inside the triangle budget
  (`tests/wardrobe.test.ts`, docs/wardrobe-plan.md), the crowd's baked clips (`crowdclips.ts`) and Degen's skeleton, weights, head and hands
  (`skeleton.ts`, `body.ts`), his walking (`locomotion.ts`), the motion capture and its animation (`bvh.ts`, `mocap-build.ts`, `mocap.ts`, `movesim.ts`, `inertia.ts`, `motionmatch.ts`, `animator.ts`), the rubric of human movement over every clip and program (`human.ts`, `tests/human.test.ts`), what his body does about what he touches (`contact.ts`), the game's moments (`moments.ts`), the guns in his hands (`gunfit.ts`, `stance.ts`), what he carries and what the consumables do (`inventory.ts`, `inventory-save.ts`, `boosts.ts`), fists on the street (the guard held, `brawl-sim.ts`), his arms in first person with empty hands (`fparm.ts`: the elbow's reach, the fist, the sleeves), the sparring partners and the styles (`brawlsite.ts`, `fightsave.ts`), the fight clips' planted feet, footwork and rubric (`fightfeet.ts`, `fightrubric.ts`), a blow on the block picking `blockHit` (`tests/fight-figure.test.ts`), flow and a press on a frame no tick runs (`tests/fight.test.ts`, `tests/brawl.test.ts`), the head's follow-through (`follow.ts`) and his clothes not clipping (`wardrobe.ts`, the trunk's weights in `skeleton.ts`, `tests/clothing-layers-1` and `-2`: every top over every bottoms, half the outfits each so they run side by side; `tests/clothing.test.ts`: every bottoms over every shoe, the hood, the headphones; shared in `tests/clothing.ts`) and his accessories where they're worn (`tests/accessories.test.ts`: every hat seated, the snapback both ways round; no hat in the diamond's patch or printing it, `docs/hats-plan.md`), the unmasked faces (the ink on the face, the hair clear of the head and inside every hat, under the snapback's crown too, the crowd's share: `tests/faces.test.ts`), the characters' heads (SlimeWhale's: nothing of Degen's head or over a head while it's on, the eyes and lips seated, the ink and the buzz off the head, his jaw clear of the collars and no deeper in the hood rolled down than Degen's chin, the budget: `heads.ts`, `tests/heads.test.ts`), the suit's tailoring on the desktop only (`tests/tailoring.test.ts`). Modules that touch the DOM or `kit.ts` (canvas
  textures) can't load in Node; keep data a test needs in the DOM-free
  files.
- When you change a rule or move something in the city, run the tests and
  extend them: a new landmark's boxes and door, a new model's handling, a
  new road. Fix the code, not the test, unless the test was wrong.
- `npm run budget` (after `npm run build`) holds the start's download to
  its budgets (`scripts/budget.mjs`); the "Build site" Action runs it after
  the build.
- `npm run smoke` (after `npm run build`; `scripts/walk-smoke.mjs`) walks
  plays through walk mode in a headless Chromium, a scene a fresh page:
  waking (no spot: in his room, out of the front door once it stops
  waiting, docs/spawn-plan.md), home (in through Degen's front door, down the hall, out again), his
  garage's menu, his workshop's door (the same menu on its Kit tab), the stairs up to his
  roof terrace and down, the
  stash's card at his trunk, the fitting room at his wardrobe, the car
  (in at his garage, out through its door, a drive, out), on foot (walk,
  sprint, jump, crouch, the hub), the gun store's counter, the metro (the
  card, a ride, skipped), the south's underground (the Circus, an underpass,
  down each station's stairs, the High Road's to its platform (lined up
  with its escalator in the ticket hall first: the hall is wider, and at
  the headless renderer's frame a second he could stop against the
  escalator's side wall), and the tube:
  Aldwyn's Green's platform card, a ride to the High Road, skipped; the
  change: from Downtown's metro door to the tube's High Road, skipped to the
  end), the world map and a taxi (the tube's Trenches station found, Taxi
  here, cancelled), a kart race (a single race started and quit), a
  round of golf (Play golf at Knob Hill's door, the menu, the front nine,
  the 1st tee, a swing's three presses, the next shot, Esc out, the menu
  again offering Continue, then the 1st hole played through to its card;
  `golf-touch`: a phone on its side, the touch controls and a real touch's
  pull-back swing), the Emporium's pool and darts (`pooldarts`), laser tag (`lasertag`: the prompt on T5, its
  card, a round started, the blaster fired, stopped from the strip, back to walking) and the lanes (`lanes`: a ball
  bowled on T9, Moon Hop at its museum cabinet with its plaque, a shot at Hoop Shot's machine, a putt at Holo Links
  on T11 with golf's three presses, Ring Run out of the hangar's doors on T17 through the first ring),
  flying (into your aircraft, rolling out), the gamepad (a made-up pad:
  the stick, A, Start, B) and the touch controls (made-up fingers: the
  stick, Aim, Gas); it fails on any page error, any NaN warning in
  the console (NaN geometry can black a real GPU's screen out,
  docs/stability-plan.md; the software renderer draws on regardless) or a
  step that didn't happen. `npm run smoke -- car,foot` runs only those scenes. The headless renderer draws about a
  frame a second and each frame moves the city on at most 0.1 s, so Degen covers about 5 tiles in 30 s: a long walk
  to a prompt gives `toward()` its own timeout (the Emporium's grand hall, about 8 tiles deep since the complex's
  rebuild, has 120 s; 2026-12-02). `walk.ts` is the view and has no unit tests, so run it before and
  after changing walk mode; `SMOKE_SHOTS=dir` keeps a picture a step (`SMOKE_CLEAN=1`: without the `?fps`
  readout over it). It
  takes a few minutes in the software renderer, so it isn't in the Action.
- `npm run memcheck` (after a build and the texture bake;
  `scripts/memcheck.mjs`): the whole city built on a headless phone, held
  to `MEMORY_CEILINGS` (`targets.ts`) and its benchmark's slowest CPU frame
  a view to `HITCH_CEILINGS`, red on a page error or NaN; `--
  soak` adds the leak check. About 15 minutes (more with the soak), so it's
  run by hand or by the "Memory" Action, which only runs when started.
  `tests/targets.test.ts` holds the desktop's render targets (by formula)
  to their ceilings on every `npm test`. `tests/gputier.test.ts` holds the
  tier each device starts on: graphics built into the processor told from
  cards by their names as browsers give them, the step down after a
  lost GPU, and a tier set in Settings (still a step under one that
  stopped lately).
  `tests/settings.test.ts` holds the settings record (`docs/settings-plan.md`):
  its defaults as the city was, the first load's migration from the Labels
  and walk keys, bad values made good, every row on a tab with a short
  label, the pickers' steps (no float drift), the dots, the resets (Reset
  all keeps the hints shown), what the game reads (field of view, fly
  speed, frame cap, pixels, volume) and its key in the backup.
  `tests/maptab.test.ts` holds the hub's Map tab (`docs/header-plan.md`):
  every place it had in exactly one district and none added, the picker's
  choices, "here" as the nearest place's district, what Go does from the
  City view, on foot and at a wheel, and a place's "coming soon".
  `tests/drawrows.test.ts` holds the ?fps draw breakdown (`__draws()`,
  `?made`; `docs/phone-far-plan.md`): each draw put down to its name, pass
  and distance, the frame still drawn, a maker read from a stack, only
  what three draws counted, an instanced mesh as far as its nearest copy.
  `tests/aircraftfar.test.ts` holds the aircraft's far piece on phones and
  `tests/phonefar.test.ts` the phones' far city (one-piece far forms,
  small signs hidden far off, clear glows not drawn).
- Endswood's repair (docs/endswood-repair-plan.md): `tests/rampartcourt.test.ts` holds the Rampart's court (its
  beds on the estate's paving, off the pavements and the buildings, trees in them, benches facing them, solids
  clear); `tests/south.test.ts` the closes kept by name and the ones gone, and where a lined road's centre line breaks; `tests/dashes.test.ts` a dash every gap however finely a line is stepped (roads3d.ts `dashes()`); `tests/baked.test.ts` the grown web
  against `LAID_STREETS`; `tests/council.test.ts` the allotments' track; `tests/southterraces.test.ts` the alleys
  off their blocks' pavements.
- Browser checks (the widths above, walk and drive flows) are still done by
  hand with Playwright against `npm run preview`.

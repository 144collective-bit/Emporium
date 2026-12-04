# Landmarks: the Emporium, the Armoury, Liberty, Kestrel and Harbour bridges

Part of the project guide (`CLAUDE.md` is its index). Moved here word for word from `CLAUDE.md`;
keep it up to date when what it describes changes.

- The Emporium arcade tower (`emporium()` in `emporium.ts`) is the centrepiece: keep it the tallest, most
  detailed building. Its LED wall shows (`drawWall`), pixel font, ticker and
  signs use fixed copy only (Insert coin, Player 1, Game on, Hi score with
  made-up names, GM degens, Arcade, Prizes); never put token details on
  them. The rooftop hologram is `createDegen()` in hologram light: it
  dances the emotes' dance 16 s of every 28 and stands on the crowd pack's
  captured idle between (`captureplay.ts`, the polish plan's Phase 8; the
  formula idle until the pack is in). Its
  podium, claw machines and prize booth are mirrored in `walk.ts`
  (`SOLIDS`, `CAMERA_ONLY`). Its rebuild as a complex of three twisting glass towers (the city's tallest, an entertainment centre on every floor,
  downtown's middle row of blocks and a car-free plaza) is planned in `docs/emporium-plan.md` (the owner's call, 2026-11-28).
  Its side podiums (Phase 2) are complex.ts (where they stand, their doors and solids, DOM-free) and podiums.ts
  (`sidePodiums()`, from buildLandmarks()): Drop 001, the Workshop, the Vault and the post office moved into them, each
  still its own spot. The hologram plaza (the glass-and-light fountain, the arches, the rings) is infill.ts `square()`.
  Its insides are walked (Phase 4): complexplan.ts (in the boot: the stairs, the levels, the reach, the hooks),
  complexinside.ts (the floors, the ground's `complex` layer, `cxWall()`) and complexlifts.ts (the lifts, the floors'
  names, the prompts, the walk camera's boxes), both loaded near it, and complexinside3d.ts (the inside's detail, its
  own chunk); the grand hall's doorways `CX_DOORWAYS` in complex.ts. The grand hall is the arcade (Phase 5): arcade.ts
  (DOM-free: the cabinets `CABINETS`, what a game is to the frame `ArcadeRules`, a run on the arcade card
  `finishArcadeRun()`, its XP `ARCADE_XP` capped a day; the card's on the save, tycoon.ts `TycoonSave.arcade`,
  `cleanArcade()`), arcadehall.ts (where the cabinets, the snack bar, the benches, the hi-score wall and the
  mezzanine's lounges stand, `hallBlocks()` for the walls), each game's rules arcade-<id>.ts and drawing
  arcade-<id>-view.ts, and arcade-ui.ts (its own chunk: the camera onto the screen through walk.ts `frameAt()`, the
  game full screen in the kit, run on the city's frame; arcade.css); the hall's furnishings are drawn in
  complexinside3d.ts `arcadeHall()`. The daily challenge and the hall of fame (Phase 7): arcade.ts `dailyFor()` (a
  game a day and its target, `DAILY_XP` once a day, XP only; the card's `ArcadeSave.daily`), `TIERS` and `tierOf()`
  (bronze, silver, gold); halloffame.ts (DOM-free: the daily board inside the grand front, `DAILY_BOARD`; the main
  tower's floors 14 and 15, `FAME_FLOORS`, a board a game round 14's glass, `FAME_BOARDS`, `fameTable()` you against
  the made-up rivals as bars, a trophy case a game round 15's core, `FAME_CASES`, `starOf()`; their feet, `fameFeet()`,
  stop you in complexinside.ts), drawn by hallfame3d.ts in the inside's chunk (one painted sheet for the boards,
  painted again from the save when `fameKey()` changes, read through complexplan.ts `cxSave()`, set by index.ts; the
  stars one instanced mesh). No numbers on the boards. The day's game's ready card says its target and your best today.
  Pool and darts (Phase 8): the west tower's pool hall (floors 1 to 4, two tables a floor: 8-ball north, 9-ball
  south) and darts lounge (floors 5 and 6, two boards a floor: 501 west, round the clock east). poolhall.ts (DOM-free:
  `POOL_TABLES`, `DART_LANES`, `TABLE_SPOTS` the prompts' index, `arcade:<game>@<k>` in complexlifts.ts; `hallFeet()`
  their feet, stopping you in complexinside.ts; `standAt()`, `poolView()`, `dartsView()`, `tablePoint()`,
  `boardPoint()`); the rules arcade-pool.ts (`rules8`, `rules9`: the table in its own units, the house's player
  `plan()`) and arcade-darts.ts (`rules501`, `rulesClock`: `scoreAt()`, the drifting sight); drawn by poolhall3d.ts in
  the inside's chunk (`poolHall()` the tables, lamps, boards and oches; `showPool()` / `showDarts()` the balls, the
  cue, the guide, the darts and the sight from the state; `poolCam()` / `dartsCam()` the camera, through the arcade
  game's `view()` and walk.ts `frameAt(view, hero)` so Degen stays drawn). Its `BALL` is arcade-pool.ts `BALL_R`. No
  numbers on the boards. All four are arcade games: `ARCADE_IDS`, `TABLE_GAMES` in arcade.ts, `GAMES` in arcade-ui.ts.
  Laser tag (Phase 9): the main tower's T5-7 (floor indices 4 to 6). lasertag.ts (DOM-free: `TAG_FLOORS`, `COVER`
  on each floor's plate, `tagFeet()` stopping you in complexinside.ts, the shafts `TAG_VOIDS` (complexplan.ts
  `CX_VOIDS`, cut in towers.ts `openings()` and holed in complexinside.ts), `TAG_START` / `tagStart()` the pad and
  its prompt (`lasertag` in complexlifts.ts), `rayArena()` / `sees()` the shots and sight lines, the drones' web
  `NODES` / `EDGES`, `KINDS`, `create()` / `step()` the round, seeded); drawn by lasertag3d.ts (`laserArena()`, in the
  inside's `Batch`); the round lasertag-ui.ts (`loadTag` in index.ts, its own lazy chunk: the ready and over cards,
  the strip, the drones and halos instanced, the beams, bursts and the blaster on `hero.torso`). It plays in walk
  mode through walk.ts `play(p)` (a `FootPlay`: `trigger()`, `frame()`, `held`; the `is-tagging` class shows the
  crosshair and the fire button, controls.ts reads it as armed, the keys card's mode `tag`). An arcade game in the
  card and the daily turn (`WALK_GAMES` in arcade.ts, `TIERS.tag` is hometrophies.ts `BADGE_TIERS`, whose tier sets
  the badge's metal on his trophy wall at home).
  The lanes, skill alley and the retro museum (Phase 10): gamefloors.ts (DOM-free) lays them out: the lanes on the
  main tower's floors 8 and 9 (`LANE_PAIRS`, two a floor, ±z of the core; `laneX()` maps the rules' metres down the
  lane to the plate's x, `LANE_K` across and on the deck, `LONG_K` shortened down its middle; `lanePoint()`,
  `laneStand()`, `laneView()`; `laneFeet()`), skill alley's `MACHINES` (west floors 6, 12, 13, 14: `ALLEY_FLOORS`)
  and the museum's `RETRO_CABS` (west floors 8 to 11, plaques at `plaqueAt()`), their feet in `westFeet()`, and
  `GAME_SPOTS`: every game spot off the grand hall in one list (poolhall.ts `TABLE_SPOTS` first, their indices
  kept), each with its `stand` and `view`, which complexlifts.ts prompts as `arcade:<game>@<k>` and arcade-ui.ts
  frames and stands him at. `GAME_FLOORS` have no coming-soon spot. Drawn by gamefloors3d.ts (`gameFloors()` into
  the inside's batch; `showBowl()` / `bowlCam()` the pins, balls, the aim's dots along arcade-bowl.ts `pathOf()` and
  the power's bar). Ten-Pin's rules arcade-bowl.ts (`rules`: `frameScores()`, `release()`, `houseShot()`,
  `planAim()`); the ten screen games arcade-<id>.ts with arcade-<id>-view.ts, their state's `ev` (arcade.ts `ChipEv`)
  played as sound.ts's `chip*` (the lanes' as their own). The museum's cards carry a `plaque` (made-up history,
  shown on the ready card). Cards in arcade.ts `LANE_GAMES`, `ALLEY_GAMES`, `RETRO_GAMES`; the pin trophy
  hometrophies.ts `PIN_TIERS` (arcade.ts `TIERS.bowl`), drawn in home3d.ts `trophy()`.
  Hologram mini golf, Holo Links (Phase 11): minigolf.ts (DOM-free) lays out the eighteen holes on main floors 10
  to 12 (`MINI_FLOORS`), six a floor on `PATCHES` round the core; a patch is a hole's frame (`u` along from its
  start, `v` across, + to the right; `toPlate()`), and a hole (`HOLES`) its tee, cup, par and pieces in that frame:
  `walls`, `posts` (a bumper kicks), `ramps` (a height along u or v), `water` with `bridges`, a `loop` (a gate that
  needs `speed`) and `spinners`. `miniFeet()` (each patch, in the main tower's solids), `miniStand()` (by the
  floor's first tee), `holePoint()` and `miniView()` (golf's camera behind the ball, kept inside the glass and off
  the core). The rules arcade-mini.ts (`rollStep()` the ball a step in the hole's frame in world units;
  `strike()`, `pullStroke()`; `METER`, `PULL` and `pullShot()` mirror golfgame-sim.ts's, held equal by the test;
  `rulesFrom(f)` a round of all eighteen from floor f's first hole, wrapping round), the strip arcade-mini-view.ts
  (the card and golf's meter), drawn by minigolf3d.ts (`miniCourse()` into the inside's batch; `showMini()` /
  `miniCam()`). arcade-ui.ts runs it in its `strip` mode (`.is-strip` in arcade.css: the canvas a strip along the
  bottom over the 3D view; the `pad` over the view takes the pull-back), the game's `at(spot)` its rules for the
  spot, `stand(s)` moving him up a floor as the round climbs. Card `MINI_GAMES`, `TIERS.mini`.
  The drone hangar and Ring Run (Phase 12): drone.ts (DOM-free) holds the hangar (`HANGAR_FLOORS` main 16 to 18,
  `LAUNCH` the doors' floor, complex.ts `HANGAR_DOOR` the opening towers.ts cuts in the glass of the plate's local −z
  face; `PAD`, `RACK`, `PAD_RAIL`, `rackFeet()` and `hangarFeet()` in the main tower's solids; `droneStand()`), the
  course (`RINGS` on a path round the three towers, each with the way it's flown through; `through()`), the drone's
  solids (`collide()`: the race's `BOX`, `FLOOR_Y` away from the doors, the hangar's room out only through the
  doors, each tower floor by floor turned with it up to the crowns, the sky bridges) and the race (`stepDrone()` on
  flying's helicopter's controls, the input's `sink` the down lever; `raceScore()`; `droneView()` the chase camera
  kept in the hangar's room). drone3d.ts draws the hangar into the inside's batch (`droneHangar()`, the parked
  drones on kit.ts's `BARE` layer, as every aircraft) and, while a race is on, the drone and the instanced rings in
  the city's group (`showRace()`, `raceCam()`). arcade-ui.ts runs it in `3d` mode; a game's `sink` shows the touch
  sink button (`.has-sink`) and the keys add Shift (the button) and C / Q (sink). Card `DRONE_GAMES`, `TIERS.drone`.
  The free-run, Sky Dash (Phase 12): freerun.ts (DOM-free) holds the course on main 19 to 21 (`FREE_FLOORS`): `BAND`
  (the floor between the glass and the partition round the middle, `IN`..`PART` the partition, out to `OUT`),
  `PIECES` on each plate (`pane`s, the partition by `partition()` open where the course goes in and out and a pane
  across each end of the band; `ledge`s with their tops, `bar`s, `beam`s with their undersides, `pit`s, the drop),
  `CHECKS` (the start, the gates in order, the finish: where each counts, where a fall puts you back, the way on),
  `freeStart()` the prompt's spot (`freerun` in complexlifts.ts), and the run (`createRun()`, `stepRun()`: a gate
  only in order, feet on the drop `inPit()` a fall back to the last gate, `LIMIT`; `runScore()`, `inCourse()`).
  complexinside.ts turns the pieces into walk.ts's world: the panes in the main tower's solids, the ledges' tops in
  `cxFloorAt()`, the ledges walled to the feet until `LEDGE_UP` under their tops and the bars until `BAR_UP` under
  theirs (`cxWall()`'s `overBars` lets a vault over), the beams (`cxDuck()`: a wall unless crouched or sliding) and
  the bars as vault.ts's boxes on the plate (`cxLows()`, walk.ts `overCx()` turning them to and from the world)
  and the ceiling on the band (`cxCeil()`: the highest his feet go, his `HEAD` under the floor above's slab, `CEIL`
  under its top; walk.ts stops a jump there). complexlifts.ts gives the walk camera the panes as boxes floor to
  ceiling (`paneBoxes()`), so it stays on the band behind him.
  freerun3d.ts draws it into the inside's batch (`freeCourse()`: glass panes with a lit top, the ledges' lit edges,
  the drop's near-black floor and lit edge, the padded bars, the striped beams, the gates); freerun-ui.ts the ready
  and result cards and the strip (laser tag's `.ltag`), index.ts running its `frame()` in the loop. Card
  `RUN_GAMES`, `TIERS.run`.
  The sims, Sim Rig (Phase 13): simrig.ts (DOM-free) holds the east tower's T1-4 (`SIM_FLOORS`), a course a floor
  (`SIM_COURSES`, `simCourse()`: the circuit, the circuit reversed, Riverside Raceway, Riverside reversed), four rigs a
  floor (`RIGS`, two along the plate's north edge and two along its south, facing out at the glass; `RIG` its size,
  seat and screens), `rigStand()` beside the rig with the `seat` he's sat on when a race starts (walk.ts `placeAt()`'s
  `seat`, his desk chair's `chairMark()`: he stands up beside it), `rigView()` and `simFeet()` (the east tower's
  solids in complexinside.ts). The race is arcade-sim.ts (DOM-free): kart-sim.ts's own time trial on the rig's course
  in the rocket kart at the sport class (`SIM_KART`, `SIM_CLASS`), `SIM_LAPS` (two of the circuit, one of Riverside),
  `PAR` (the park's own driver's time, the tests hold it), `simScore()` ten thousand at par by the ratio, `limit`
  twice par; `rulesFor()` each rig's rules through arcade-ui.ts's `at()`. arcade-sim-view.ts draws it full screen:
  a chase view in perspective from the course's samples (the run-off, the kerbs, the tarmac, the pads, the start's
  chequers, the banking), the skyline turning with the kart, the kart from behind in a drift with its sparks, the
  start's lights, a map and the speed's bar. simrig3d.ts draws the rigs into the inside's batch. Card `SIM_GAMES`,
  `TIERS.sim`; `.arcade-screen`'s `object-fit: contain` keeps a wide game's shape on an upright phone.
  The hologram theatre (Phase 13): theatre.ts (DOM-free) holds the east tower's T5-7 (`THEATRE_FLOORS`), a round
  stage a floor near the glass (`STAGES`, `STAGE`; south, north, south), two curved rows of seats round its inner side
  (`SEATS`, `ROWS`, `SEAT`: fourteen a floor, every one facing the stage's middle, an aisle down the middle to the
  lifts), `seatFoot()` (the back half of a seat solid, the front where he sits and stands) and `theatreFeet()` (the
  stages and the seats' backs, in the east tower's solids). A seat's sat on as a bench in a park: complexplan.ts's
  `seat` hook (`cxSeat()`, set to `theatreSeat()` by complexinside.ts) finds the seat whose standing spot he's near
  and walk.ts offers Sit and sits him on it with `seatMark()`. The show is `showAt()`: four acts in a loop (`ACTS`: a
  dancer, the Emporium's tower built floor by floor, the Sky Wheel turning, a comet's tail spiralling up), `ACT_LEN`
  each, fading over `FADE`, each floor a quarter of the loop on from the one below; under reduced motion each holds
  `STILL`. theatre3d.ts draws the stages and seats into the inside's batch and the show over each stage (on the
  camera's floor only) as transparent hologram pieces, played from complexinside3d.ts's per-frame step.
  The rhythm hall and the VR rooms (Phase 13): eastfloors.ts (DOM-free). The rhythm hall is T9-12 (`RHYTHM_FLOORS`):
  four cabinets a floor, two along each long side with their backs to the glass, Beat Lanes and Orbit on each side
  (`RHYTHM_CABS`, `RHYTHM_CAB`), a lit step pad in front of each where you stand (`rhythmPad()`, `rhythmStand()`,
  `rhythmView()`). Beat Lanes is arcade-beat.ts (DOM-free: three lanes, `beatChart()` from the seed, holds held to
  their end for `HOLD_TICK` a beat) and Orbit arcade-orbit.ts (DOM-free: a needle sweeping the ring once a bar, taps
  and flips that turn it back, `orbitChart()`, `angleAt()`); both on the dance floor's song, windows, points, combo
  and life (arcade-dance.ts). The VR rooms are T13-15 (`VR_FLOORS`), a world a floor (`VR_WORLDS`, `vrWorld()`:
  Coral Deep, Moon Garden, Cloud Harbour), four booths a floor (`BOOTHS`, `BOOTH`: a round pad, a rail along its
  glass side, the headset on a post), `boothStand()` in the pad's middle facing the glass. Far Worlds is
  arcade-vr.ts (DOM-free: look round all the way and up and down, six creatures of the world's kind drifting round
  their spots, the button tags the one in the sights; `FIND` each, `QUICK` a second left if all six; `LIMIT`), its
  world through arcade-ui.ts's `at()`. `eastFeet()` puts the cabinets, rails and posts in the east tower's solids.
  The top floors (Phase 14): skyfloors.ts (DOM-free). **The photo studio** is the main tower's T23 (`STUDIO_FLOOR`,
  `STUDIO`: a backdrop along the south glass, its paper run out over the floor, a mark, two soft lights, the camera on
  its tripod), `studioStand()` on the mark and `studioView()` the tripod's. **The dance club** is T24 (`CLUB_FLOOR`,
  `CLUB`: a lit dance floor of tiles that step their colours twice a second while you're on the floor, still under
  reduced motion; the DJ's booth between two speaker stacks along the glass behind it; a bar along the north glass
  with stools), `danceStand()` its middle. **The sky lounges** are main T25-31 and the twins' T17-22
  (`LOUNGE_FLOORS`): armchairs (`CHAIR`) in pairs along the north and south glass and a row along the east, all facing
  out, a side table (`TABLE`) between each pair, a juice bar along the west glass (`juiceBar()`; the club's floor has
  one too, `JUICE_FLOORS`), a plant (`PLANT`) in each corner, a rug; each floor its own colours (`LOUNGE_LOOKS`,
  `loungeLook()`) and juice (`JUICES`, made up, `juiceFor()`: "on the house", a toast, nothing costs). **The sky
  deck** is T32-34 (`DECK_FLOORS`): the photo booth, an arch at the north glass on T32 (`BOOTH_FLOOR`,
  `PHOTO_BOOTH`, `boothStand()`, `boothView()` with the city behind), and on T34 a glass floor (`DECK_GLASS`, from
  complexplan.ts's `CX_GLASS`: a hole in the drawn slab only, still walked on) over openings in T33 and T32
  (`DECK_VOIDS`, from `CX_VOIDS`: railed, each round the glass as it falls on that floor, the plates turning). The
  armchairs are sat on as the theatre's seats are (`skySeat()` on the `seat` hook after `theatreSeat()`, `chairFoot()`
  the back half solid); `skyFeet()` puts every piece in its tower's solids; `SKY_SPOTS` are the prompts (`photo:studio`,
  `dance`, `photo:booth`, `juice:<tower>:<floor>`), and `SKY_FLOORS` the floors with no coming-soon spot. The photo:
  studio-ui.ts (its card along the bottom: a pose, Snap, then the page with Save and Again; keys held from walk mode
  while it's open, Esc closes), its rules photo.ts (DOM-free: `POSES` and the moment in each to shoot, `BURSTS`,
  `CAPTIONS`, `PHOTO` the page, `photoLayout()`, `cropFor()`, `comicPixels()` stepped colours and halftone in the
  darks, `starPoints()`); index.ts takes the frame straight after it's drawn (`snapWant`). Drawn by skyfloors3d.ts into
  the inside's batch, the club's tiles instanced.
  Their pictures are arcade-beat-view.ts, arcade-orbit-view.ts and arcade-vr-view.ts (a panorama turning with his
  head); eastfloors3d.ts draws the cabinets, pads and booths into the inside's batch. Cards `RHYTHM_GAMES`,
  `VR_GAMES`; `TIERS.beat`, `TIERS.orbit`, `TIERS.vr`.
- The Armoury (`armoury()` in `armoury.ts`) is a modern
  military compound and the players' gun store, not a castle: blast walls
  with razor wire, steel watchtowers, a checkpoint (booth, boom barrier, sign
  gantry) and a flat-roofed concrete gun store with a shopfront, canopy sign
  and a counter where players gear up. It links to the plan window. Keep it
  stealth dark at night (low red and green lights, no floodlights). Its
  soldiers are instanced (built, with the counter's rifle, as the guns'
  chunk comes in: character.ts `loadGuns()`); the checkpoint guards salute and the barrier lifts
  when the walker (`walker` in `life.ts`) comes near. Its walls, towers,
  checkpoint, store, counter and vehicles are mirrored in `solids.ts`
  `SOLIDS` (shared with the game server).

## Liberty Bridge (the owner's call)

- A one-of-a-kind landmark: a **footbridge** in the style of the old
  gate-tower bridges with lifting leaves (river plan step 3, the owner's
  calls: its high walkways walked on, its lower deck's halves lifting),
  sandstone towers and pale blue steelwork, with the Liberty flame (the
  owner's permission; the flame mark only, `src/assets/liberty-flame.png`)
  as a 3D spiral on top of both towers and as a crest on their outer faces.
  Name it "Liberty Bridge"; never link it anywhere, and keep the flame the
  only outside mark on it. It's for people only: no road, no cars.
- **The numbers** are `liberty.ts` (DOM-free, tested in
  `tests/liberty.test.ts`) on `FOOTBRIDGE_X` (`layout.ts`, x -23.5):
  - two gate towers standing in the river either side of its middle
    (`TOWERS`, `FACES` their inner faces, `TOWER`: the pointed arch through
    each for the lower deck, cornice, turrets, the flame's drum and height,
    all under the Emporium; the pier under each with cutwaters, `pier`;
    `pointedArch()`);
  - the lower deck (`LOW_Y` over the middle; its approaches' paving and the high walkways' laid in slabs, the
    loop's R1): an approach from each bank's
    promenade (`APPROACH`, rising to the towers' outer faces, `OUTER`;
    `lowY()`), hung from chains between the tower and an abutment just off
    the quay (`CHAIN`, `chainY()`, `ABUTMENTS`), through the towers, and
    across the middle on two leaves (`LEAF`) hinged at the towers' faces;
  - the leaves lift for the **tall ship** on a timetable, a function of the
    clock the same for everyone (`leavesAt()`: the gates shut, the leaves
    rise to `LEAF.max`, hold while it passes, come down, `LIFT_TIMES`,
    `SHUT_WINDOWS`); the ship (`SHIP`, `shipAt()`, `SHIP_TIMES`) lies at
    anchor west of the bridge and east of it in turn (`ANCHOR_X`: west of
    Kestrel Bridge, which swings open for it, below, and east of the river
    bus's west crossing; west of Harbour Bridge, which it can't pass) on
    its own line through the middle span, off the boats' lanes; the tests
    hold the leaves fully up whenever any of it is over the bridge's line,
    and clear of its sails and of the high level;
  - the high level (`HIGH_Y`, `HIGH`): two walkways between the towers'
    upper storeys and a gallery along each tower's inner face joining them
    (`onHigh()`), reached by a lift in each tower (`LIFTS`: a door in the
    arch on the lower deck and one on the gallery, where each lets you
    out); `DECK_STROLLS` (life.ts walks people round it at `HIGH_Y`);
  - `BOAT_LANES` (as before: under the north approach, through the middle,
    under the south approach; boats.ts sounds a horn for it, `BOAT_HALF`),
    `LIBERTY_RECTS` (what it covers: the promenades' dressing keeps off),
    `LIBERTY_SOLIDS` (in `SOLIDS`: the towers either side of the arch, the
    abutments), `LIBERTY_CAMERA` (what the walk camera can't pass that you
    walk under: the towers over their arches, the walkways' roofs; boxes
    with a bottom) and `LIBERTY_SPAWN` (the foot of the north approach).
- **Walking on it:** `footbridgeY(x, z, y, m, open)` is the lower deck and
  the high level as ground (by Degen's height), the leaves only while
  they're down (`open`: walk.ts's `leavesOpen()`, always under reduced
  motion), and `footbridgeWall()` its edges (you can't step or fall off,
  but off the approaches' low first stretch onto the promenade). When the
  gates shut with Degen out on the leaves, walk.ts walks him back to the
  nearer tower with a toast. The lifts' doors are walk prompts
  (`libertyDoors()` in index.ts, by his height: "Lift · High walkway",
  "Lift · Deck"), a fade like Sector 7 Tower's (`rideTo()`), closed with
  the place by the owner's live settings.
- **Drawn by** `libertybridge.ts`: the towers (an outline with the arch
  cut up into it, extruded; the pier with its cutwaters and a dark band at
  the water; the ring of stones round the arch, lancet windows lit at
  night, the crest and the LIBERTY BRIDGE plaque on the outer faces, the
  lift's door on the inner, a string course, corbelled cornice,
  crenellations, four turrets with octagonal slate domes and finials, the
  drum), the approaches in pieces a tile long following their rise (paving
  between pale blue lattice parapets with white handrails, iron lanterns
  with pools of light), the chains and their hangers, the abutments with
  their little slate roofs and lanterns, the high level (floors on a truss,
  lattice sides, roofs, lamps under them, the galleries' railings), the
  leaves and the boom gates (groups of their own, moved by the tick,
  `userData.keep`), the tall ship (its own group on the water, not part of
  the bridge's hover: hull, gold stripe, stern castle with lit windows,
  three masts with square sails, a jib, a flag) and `flameGeometry()`: the
  flame mark as a sculpture, coloured per vertex, turning slowly (still
  under reduced motion). Under reduced motion the leaves stay down and the
  ship at its west anchor. The whole bridge is the spot's group.
- **The place:** spot `liberty` (after the Emporium in `spots`), its pin
  over the north tower's flame, directory entry and an info-only panel
  (`data-panel-tpl="liberty"`) with **Walk in**. No outside links.

## Kestrel Bridge, the swing bridge (docs/highway-plan.md Phase 5, the owner's call)

- A road bridge from Uptown to The Trenches at x -112 (`SX`), in line with
  Uptown's southbound street and The Trenches' cross street, that swings open
  for the tall ship on Liberty Bridge's timetable; its name is made up
  (`SWING_NAME`). Not a place yet (no pin or panel).
- **The numbers** are `swingbridge.ts` (DOM-free, tested in
  `tests/swingbridge.test.ts`): street `swing` in the plan (`swingPts()`,
  points every 1.5 so the routes carry its heights; both ends lit
  crossroads; `riverBridges()` lists it), the deck low over the water up a
  ramp from each kerb (`deckY()`, `H`, `RAMP`; the boats pass under), the
  swing span on its round pivot pier between the north and middle boat lanes
  (`SPAN`, `PIVOT`, `REST`, `SOUTH_PIER`, `SWING_PIERS`), the timetable
  (`swingAt()`, `SWING_TIMES`, `SWING_WINDOWS`; open while the ship's within
  `SWING_REACH`, liberty.ts `shipNear()`), the barriers (`BARRIERS`,
  `barrierHold()` for the traffic and taxis, `BARRIER_WALLS` for walking and
  driving, `betweenBarriers()`: whoever's between them as they come down is
  put back behind the nearer one, your car too), the surface (`swingY()`,
  `onSwingDeck()` in walk.ts; `swingRoadY()` in routes.ts `heightsOf()`), the
  parapets (`SWING_SOLIDS` in `SOLIDS`, over the water only: the esplanade
  and the boardwalk cross it at grade by the kerbs), `SWING_LAMPS` (at the
  boot) and `SWING_RECT` (the promenades' railings, lamps, benches and trees
  keep off: outer.ts `offBridges()`, boulevard.ts `clearOfMouths()`,
  waterfront.ts `clearAt()` and `RAIL_GAPS`).
- To let the ship by, it anchors west at x -129 and weighs anchor 50 s into
  each half; the river bus crosses at x -136 (riverroute.ts `CROSS`), the
  rowing eight keeps west of it, and the cruise boat's west turn is east of
  the bridge, once round each half of the ship's round, timed to miss it.
- **Drawn by** `swingbridge3d.ts` (`LAZY_DISTRICTS` id `swing`): the fixed
  approaches and the piers as sites; on the main thread the span (steel
  camelback trusses, bracing, the operator's cabin with the name on its
  ends, red and green lights), turning with the clock, and the barriers'
  booms and flashing lights. Under reduced motion it stays shut.

## Harbour Bridge (river plan step 2, the owner's design)

- The east ring avenue's bridge over the river, where the metro crosses, in
  the style of the old suspension bridges; the owner's name. A landmark and
  a place (spot `harbour`, its pin over the north tower, directory entry,
  panel `data-panel-tpl="harbour"` with **Walk in** to `HARBOUR_SPAWN`, a
  `PLACES` and `LIVE_PLACES` entry). Its name is made up; no outside marks.
- **The numbers** are `harbour.ts` (DOM-free, tested in
  `tests/harbour.test.ts`; across the bridge an offset `u` from `HX`, the
  avenue's centre line): the deck from the north bank avenue's kerb (`Z0`)
  to the south one's (`Z1`), humped `RISE` (2.4) over the middle in one
  smooth rise and fall (`deckY()`, `deckSlope()`) so the boats pass under
  (the water lies `WATER_Y` under the streets); the avenue's own two lanes
  each way and its median (`ROADWAY`: the traffic runs on as before), a
  lattice girder each side of the roadway and along each outer edge
  (`GIRDER`), a timber footway between them (`FOOTWAY`, `FOOT_H` up);
  two stone towers in the river either side of the middle (`TOWERS`,
  `TOWER`: the great pointed arch over the roadway and the metro, a smaller
  pointed arch through each leg for the footway (`foot`), the cornice, top
  and the saddles' housings, all under the Emporium; the pier under each
  with cutwaters up and down the river, `base`; `pointedArch()`, `CROWN`);
  four main cables over the inner piers and the outer legs (`CABLE_U`,
  `CABLE`, `cableY()`: from the anchorages on the promenades, `ANCHORS`,
  over the saddles, down to the middle), suspenders every `SUSPENDER`, the
  stays fanning from each tower's top (`STAYS`). The metro rides its raised
  centre at the el's height (metro.ts `DECK_Y`), on posts on the median.
  `onHarbour()` / `harbourY()` are its ground (walk.ts `groundAt()`, and
  so your car's), `HARBOUR_SOLIDS` (in `SOLIDS`: the towers' piers and
  legs, the girders, the anchorages; the roadway and the footways through
  the towers are clear), `HARBOUR_RECT` (the promenades' railings, lamps
  and benches keep off), `HARBOUR_STREET` (its street in the plan:
  `riverBridges()` gives its full width, so the river walls' gap is the
  deck's).
- **Drawn by** `harbour3d.ts` (`buildHarbourBridge()`, at the boot): the
  towers (an outline with the arches cut up into it, extruded; rings of
  stones round the arches, a blind lancet up each leg, a string course,
  cornice, parapet, the saddles' housings, HARBOUR BRIDGE on a plaque over
  the great arch on both faces), the deck in pieces a tile long following
  the hump (`onDeck()`: the steel body, asphalt, lines, the median's kerb,
  the footways' boards, the girders' chords and posts, near only their
  diagonals), iron lanterns on the outer girders with halos and pools of
  light, the cables, suspenders, stays and anchorages, and a necklace of
  bulbs along the outer cables. world.ts leaves the avenue's asphalt,
  median, lines and the promenades out from under it. The traffic and the
  taxi ride its hump (`deckY()`, nose along `deckSlope()`).

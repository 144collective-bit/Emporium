# The Emporium

Part of the project guide (`CLAUDE.md` is its index). Moved here word for word from `landmarks.md` (the review,
`docs/emporium-plan.md` Phase 15); keep it up to date when what it describes changes. The plan is
`docs/emporium-plan.md`; the review's shots are `docs/emporium-shots/`.

## Rules that hold for the whole complex

- **The centrepiece** (CLAUDE.md): the main tower (about 60, its hologram to about 75) the skyline's tallest by far.
- **Made-up names, no numbers on boards or signs, nothing costs**: the games' names, the rivals on the boards, the
  juices, the captions; rewards are XP and the arcade card's Dorras under its daily cap, never a prize.
- **Everything off the grand hall is a floor of a tower**: laid out in a DOM-free file with its feet in the tower's
  solids (complexinside.ts), its prompts in complexlifts.ts, drawn into the inside's batch (complexinside3d.ts, its own
  chunk), held clear of the core, the lift doors and the stairs by its test. A floor with a game on it is in
  `GAME_FLOORS` or `SKY_FLOORS`, so it has no coming-soon spot.
- **Every game is an arcade game** (`ArcadeRules`, arcade.ts): in `ARCADE_IDS`, the card's `GAMES` (arcade-ui.ts), the
  daily turn and `TIERS`; a new one goes in all three and the hall of fame's boards and cases.
- **The Emporium closed** in the live settings shuts its doorways (`setComplexOpen()`) and every prompt inside it
  (`live.place('emporium')`).

## Floor by floor

Floors are the lifts' numbers (T1 is a tower's first floor over its podium; the code's indices are one less).

| Tower | Floors | What | Guide section |
| --- | --- | --- | --- |
| Main | P1 | The grand hall: the arcade | The grand hall |
| Main | P2 | The mezzanine: the claw, air hockey, the dance floor | The grand hall |
| Main | P3 | The dome gallery | The insides |
| Main | T1-4 | The Cabinets (coming soon: their spot says so) | The insides |
| Main | T5-7 | Laser tag | Laser tag |
| Main | T8, T16 | The sky bridges (the bridge lounge; T16 the holo gallery) | The insides |
| Main | T9-10 | The lanes | The lanes |
| Main | T11-13 | Hologram mini golf | Mini golf |
| Main | T14-15 | The hall of fame (boards on T14, cases on T15) | The daily challenge |
| Main | T17-19 | The drone hangar | The drone hangar |
| Main | T20-22 | The free-run | The free-run |
| Main | T23-24 | The photo studio, the dance club | The top floors |
| Main | T25-31 | The sky lounges | The top floors |
| Main | T32-34 | The sky deck: the photo booth, the glass floor | The top floors |
| West | T1-4 | The pool hall | Pool and darts |
| West | T5-6 | The darts lounge | Pool and darts |
| West | T7, T13-15 | Skill alley | The lanes |
| West | T9-12 | The retro museum | The lanes |
| West, East | T8, T16 | The sky bridges | The insides |
| West | T17-22 | The sky lounges | The top floors |
| East | T1-4 | The sims | The sims |
| East | T5-7 | The hologram theatre | The hologram theatre |
| East | T9-12 | The rhythm hall | The rhythm hall |
| East | T13-15 | The VR rooms | The rhythm hall |
| East | T17-22 | The sky lounges | The top floors |

## The old arcade tower

The Emporium arcade tower (`emporium()` in `emporium.ts`) is the centrepiece: keep it the tallest, most detailed
building. Its LED wall shows (`drawWall`), pixel font, ticker and signs use fixed copy only (Insert coin, Player 1,
Game on, Hi score with made-up names, GM degens, Arcade, Prizes); never put token details on them. The rooftop
hologram is `createDegen()` in hologram light: it dances the emotes' dance 16 s of every 28 and stands on the crowd
pack's captured idle between (`captureplay.ts`, the polish plan's Phase 8; the formula idle until the pack is in). Its
podium, claw machines and prize booth are mirrored in `walk.ts` (`SOLIDS`, `CAMERA_ONLY`).

## The complex

Its rebuild as a complex of three twisting glass towers (the city's tallest, an entertainment centre on every floor,
downtown's middle row of blocks and a car-free plaza) is planned in `docs/emporium-plan.md` (the owner's call,
2026-11-28).

## The side podiums and the plaza (Phase 2)

Its side podiums (Phase 2) are complex.ts (where they stand, their doors and solids, DOM-free) and podiums.ts
(`sidePodiums()`, from buildLandmarks()): Drop 001, the Workshop, the Vault and the post office moved into them, each
still its own spot. The hologram plaza (the glass-and-light fountain, the arches, the rings) is infill.ts `square()`.

## The insides, walked (Phase 4)

In the complex the city's solids that are under his feet don't stop him (complexplan.ts `solidStops()`, walk.ts
`blocked()`): the side podiums are solid boxes to their first floor (complex.ts `podiumSolids()`), and up on their
floors and the twins' above he stood "in" one, which walk.ts takes for stuck, letting every step through: nothing
held him there (the third glitch walk: he walked out through the twins' glass and fell). The tests walk every floor
clear of them.

Stuck, he still never steps off his floor in the complex: walk.ts lets a stuck step through only onto floor at his
own level (complexplan.ts `cxStuckStep()`: a flight's step down, never an edge, an opening or the glass). And under a
free-run beam he's put down (walk.ts `beamDown`, `underBeam()`), however he came to stand there (crouch let go or
toggled, a sprint, a lift or a fast travel), and stands again once out from under it if the beam put him down: stood
under one he was "in" it, taken for stuck, and walked off main:t22's floor into the open column (the fourth glitch
walk). The tests check both.

Its insides are walked (Phase 4): complexplan.ts (in the boot: the stairs, the levels, the reach, the hooks),
complexinside.ts (the floors, the ground's `complex` layer, `cxWall()`) and complexlifts.ts (the lifts, the floors'
names, the prompts, the walk camera's boxes), both loaded near it, and complexinside3d.ts (the inside's detail, its
own chunk); the grand hall's doorways `CX_DOORWAYS` in complex.ts.

A ride lets you out stepped out from the lift, facing out (`cxArrival()`): up to `ARRIVE_OUT` (1.5) from the core
along the clearest door's line, less only where a floor's flights hem the core in (the twins' 18th, about 0.85). The
core is among the walk camera's boxes up a tower and on the roofs (`coreBox()`, to the lift house's top there,
`LIFT_HOUSE`), so the camera behind you stays out of the shaft. Anywhere in the complex (`inComplex()`), a view
squeezed so tight it hides him while he stands still eases round to the side with room (walk.ts `SEAT_SQUEEZE`,
`SEAT_TURNS`): by a seat or a lift, at a game, on a flight. A lift's prompt shows only stood on its floor
(`LIFT_LEVEL`), never halfway up a tower's flight going past its doors.

The floors' tiles and the ceilings' joints and light panels are cxfinish.ts (the loop's H48): two small repeating
textures (`floorTiles()`, `ceilingPanels()`) over each floor's own sheets in towers.ts, laid in its turned frame
(`tileUv()`), so the stairs' openings cut them and they cost no draw; the grand hall and its rings take the tiles too.

The sky bridges (complex.ts `BRIDGES`) are walked as `over` shapes from tower middle to tower middle, but drawn only
between the towers' faces (towers.ts): `bridgeSpan()` gives each walkway's edges and where a line along it leaves one
tower's turned plate and meets the other's (a corner turned far can fall in a walkway's width, on T16: the glass of
both faces is cut there and its corner column left out). The walk camera's held under a bridge's low roof out on it
and `BRIDGE_REACH` (1.8) into a tower by its door (complexlifts.ts `cameraTop()`); the towers' glass, as the camera's
boxes, is cut round the doors (`edgeBoxes()`, in sixths of a piece).

## The grand hall: the arcade (Phase 5)

The grand hall is the arcade (Phase 5): arcade.ts (DOM-free: the cabinets `CABINETS`, what a game is to the frame
`ArcadeRules`, a run on the arcade card `finishArcadeRun()`, its XP `ARCADE_XP` capped a day; the card's on the save,
tycoon.ts `TycoonSave.arcade`, `cleanArcade()`), arcadehall.ts (where the cabinets, the snack bar, the benches, the
hi-score wall and the mezzanine's lounges stand, `hallBlocks()` for the walls), each game's rules arcade-<id>.ts and
drawing arcade-<id>-view.ts, and arcade-ui.ts (its own chunk: the camera onto the screen through walk.ts `frameAt()`,
the game full screen in the kit, run on the city's frame; arcade.css: on a phone on its side the head across the
whole width, the 3D games' too, and the touch keys two by two with the button under them, so the card and the
button stay on screen); the hall's furnishings are drawn in
complexinside3d.ts `arcadeHall()`.

## The daily challenge and the hall of fame (Phase 7)

The daily challenge and the hall of fame (Phase 7): arcade.ts `dailyFor()` (a game a day and its target, `DAILY_XP`
once a day, XP only; the card's `ArcadeSave.daily`), `TIERS` and `tierOf()` (bronze, silver, gold); halloffame.ts
(DOM-free: the daily board inside the grand front, `DAILY_BOARD`; the main tower's floors 14 and 15, `FAME_FLOORS`, a
board a game round 14's glass, `FAME_BOARDS`, `fameTable()` you against the made-up rivals as bars, a trophy case a
game round 15's core, `FAME_CASES`, `starOf()`; their feet, `fameFeet()`, stop you in complexinside.ts), drawn by
hallfame3d.ts in the inside's chunk (one painted sheet for the boards, painted again from the save when `fameKey()`
changes, read through complexplan.ts `cxSave()`, set by index.ts; the stars one instanced mesh). No numbers on the
boards. The day's game's ready card says its target and your best today.

## Pool and darts (Phase 8)

Pool and darts (Phase 8): the west tower's pool hall (floors 1 to 4, two tables a floor: 8-ball north, 9-ball south)
and darts lounge (floors 5 and 6, two boards a floor: 501 west, round the clock east). poolhall.ts (DOM-free:
`POOL_TABLES`, `DART_LANES`, `TABLE_SPOTS` the prompts' index, `arcade:<game>@<k>` in complexlifts.ts; `hallFeet()`
their feet, stopping you in complexinside.ts; `standAt()`, `poolView()`, `dartsView()`, `tablePoint()`,
`boardPoint()`); the rules arcade-pool.ts (`rules8`, `rules9`: the table in its own units, the house's player
`plan()`) and arcade-darts.ts (`rules501`, `rulesClock`: `scoreAt()`, the drifting sight); drawn by poolhall3d.ts in
the inside's chunk (`poolHall()` the tables, lamps, boards and oches; `showPool()` / `showDarts()` the balls, the cue,
the guide, the darts and the sight from the state; `poolCam()` / `dartsCam()` the camera, through the arcade game's
`view()` and walk.ts `frameAt(view, hero)` so Degen stays drawn; while any arcade game's on, the gun's put away as laser
tag's is, the trigger and the sight let go, and first person's gun and fists aren't drawn over its view: walk.ts's
frame, the owner's report 2026-12-08). In first person your shot's played down the cue (`docs/table-fp-plan.md`
Phase 1): his eye low over the cue (cuestance.ts `cueStance()`, tablegame3d.ts `cueStanceAt()`, the view's `cue`), his
open bridge on the cloth and right hand on the butt drawn by cuehands.ts (fparm.ts `bridgeGeometry()`), the charge
sliding the cue back through the bridge; the pub's table the same. In third person (Phase 2) he walks round the table to the
shot and bends over the cue, the camera close behind him over his right shoulder (`CUE_TP.cam`; cuestance.ts `cueSpot()`, `cueRoute()`, `cueView()`,
moments.ts's `cue`, tablegame3d.ts `cueCam()`; walk.ts fetches cuestance.ts with the first game, `loadCue()`). Darts in first person (Phase 3) are from his eyes at the oche, the dart
in his right hand pointing at the sight, drawn back and thrown from his fingers (dartstance.ts `dartStance()`,
tablegame3d.ts `dartStanceAt()`, darthands.ts; the pub's oche the same). Bowling in first person (Phase 4) is from his
eyes on the approach, the ball in his right hand, walked up and swung back as the power's held, slid and let go at the
foul line (bowlstance.ts `bowlStance()`, gamefloors3d.ts `bowlCam()` and `showBowl()`, bowlhands.ts). Its `BALL` is arcade-pool.ts `BALL_R`. No numbers on
the boards. All four are arcade games: `ARCADE_IDS`, `TABLE_GAMES` in arcade.ts, `GAMES` in arcade-ui.ts. The moving
pieces (the balls, the cue and its guide, the darts and the sight: `tablePieces()`) and the board's face
(`boardFace()`) are tablegame3d.ts's, shared with the Brook & Lantern's table and oche (docs/pub-games-plan.md,
`docs/guide/endswood.md`), where the same four games are played at a spot of its own (arcade-ui.ts `ArcadeSpot`: its
stand, view, pieces and camera, and its lines said with the regular for the house).

## Laser tag (Phase 9)

Laser tag (Phase 9): the main tower's T5-7 (floor indices 4 to 6). lasertag.ts (DOM-free: `TAG_FLOORS`, `COVER` on
each floor's plate, `tagFeet()` stopping you in complexinside.ts, the shafts `TAG_VOIDS` (complexplan.ts `CX_VOIDS`,
cut in towers.ts `openings()` and holed in complexinside.ts), `TAG_START` / `tagStart()` the pad and its prompt
(`lasertag` in complexlifts.ts), `rayArena()` / `sees()` the shots and sight lines, the drones' web `NODES` / `EDGES`,
`KINDS`, `create()` / `step()` the round, seeded); drawn by lasertag3d.ts (`laserArena()`, in the inside's `Batch`);
the round lasertag-ui.ts (`loadTag` in index.ts, its own lazy chunk: the ready and over cards (Esc shuts one,
caught on `window` before the page's keys and stopped, as freerun-ui.ts's: let through, the same press opened the
pause hub behind it), the strip, the drones
and halos instanced, the beams, bursts and the blaster on `hero.torso`). It plays in walk mode through walk.ts
`play(p)` (a `FootPlay`: `trigger()`, `frame()`, `held`; the `is-tagging` class shows the crosshair and the fire
button, controls.ts reads it as armed, the keys card's mode `tag`). An arcade game in the card and the daily turn
(`WALK_GAMES` in arcade.ts, `TIERS.tag` is hometrophies.ts `BADGE_TIERS`, whose tier sets the badge's metal on his
trophy wall at home).

## The lanes, skill alley and the retro museum (Phase 10)

The lanes, skill alley and the retro museum (Phase 10): gamefloors.ts (DOM-free) lays them out: the lanes on the main
tower's floors 8 and 9 (`LANE_PAIRS`, two a floor, ±z of the core; `laneX()` maps the rules' metres down the lane to
the plate's x, `LANE_K` across and on the deck, `LONG_K` shortened down its middle; `lanePoint()`, `laneStand()`,
`laneView()`; `laneFeet()`), skill alley's `MACHINES` (west floors 6, 12, 13, 14: `ALLEY_FLOORS`) and the museum's
`RETRO_CABS` (west floors 8 to 11, plaques at `plaqueAt()`), their feet in `westFeet()`, and `GAME_SPOTS`: every game
spot off the grand hall in one list (poolhall.ts `TABLE_SPOTS` first, their indices kept), each with its `stand` and
`view`, which complexlifts.ts prompts as `arcade:<game>@<k>` and arcade-ui.ts frames and stands him at. `GAME_FLOORS`
have no coming-soon spot. Drawn by gamefloors3d.ts (`gameFloors()` into the inside's batch; `showBowl()` / `bowlCam()`
the pins, balls, the aim's dots along arcade-bowl.ts `pathOf()` and the power's bar). Ten-Pin's rules arcade-bowl.ts
(`rules`: `frameScores()`, `release()`, `houseShot()`, `planAim()`); the ten screen games arcade-<id>.ts with
arcade-<id>-view.ts, their state's `ev` (arcade.ts `ChipEv`) played as sound.ts's `chip*` (the lanes' as their own).
The museum's cards carry a `plaque` (made-up history, shown on the ready card). Cards in arcade.ts `LANE_GAMES`,
`ALLEY_GAMES`, `RETRO_GAMES`; the pin trophy hometrophies.ts `PIN_TIERS` (arcade.ts `TIERS.bowl`), drawn in home3d.ts
`trophy()`.

## Hologram mini golf (Phase 11)

Hologram mini golf, Holo Links (Phase 11): minigolf.ts (DOM-free) lays out the eighteen holes on main floors 10 to 12
(`MINI_FLOORS`), six a floor on `PATCHES` round the core; a patch is a hole's frame (`u` along from its start, `v`
across, + to the right; `toPlate()`), and a hole (`HOLES`) its tee, cup, par and pieces in that frame: `walls`,
`posts` (a bumper kicks), `ramps` (a height along u or v), `water` with `bridges`, a `loop` (a gate that needs
`speed`) and `spinners`. `miniFeet()` (each patch, in the main tower's solids), `miniStand()` (by the floor's first
tee), `holePoint()` and `miniView()` (golf's camera behind the ball, kept inside the glass and off the core). The
rules arcade-mini.ts (`rollStep()` the ball a step in the hole's frame in world units; `strike()`, `pullStroke()`;
`METER`, `PULL` and `pullShot()` mirror golfgame-sim.ts's, held equal by the test; `rulesFrom(f)` a round of all
eighteen from floor f's first hole, wrapping round), the strip arcade-mini-view.ts (the card and golf's meter), drawn
by minigolf3d.ts (`miniCourse()` into the inside's batch; `showMini()` / `miniCam()`). arcade-ui.ts runs it in its
`strip` mode (`.is-strip` in arcade.css: the canvas a strip along the bottom over the 3D view; the `pad` over the view
takes the pull-back), the game's `at(spot)` its rules for the spot, `stand(s)` moving him up a floor as the round
climbs. Card `MINI_GAMES`, `TIERS.mini`.

## The drone hangar and Ring Run (Phase 12)

The drone hangar and Ring Run (Phase 12): drone.ts (DOM-free) holds the hangar (`HANGAR_FLOORS` main 16 to 18,
`LAUNCH` the doors' floor, complex.ts `HANGAR_DOOR` the opening towers.ts cuts in the glass of the plate's local −z
face; `PAD`, `RACK`, `PAD_RAIL`, `rackFeet()` and `hangarFeet()` in the main tower's solids; `droneStand()`), the
course (`RINGS` on a path round the three towers, each with the way it's flown through; `through()`), the drone's
solids (`collide()`: the race's `BOX`, `FLOOR_Y` away from the doors, the hangar's room out only through the doors,
each tower floor by floor turned with it up to the crowns, the sky bridges) and the race (`stepDrone()` on flying's
helicopter's controls, the input's `sink` the down lever; `raceScore()`; `droneView()` the chase camera kept in the
hangar's room). drone3d.ts draws the hangar into the inside's batch (`droneHangar()`, the parked drones on kit.ts's
`BARE` layer, as every aircraft) and, while a race is on, the drone and the instanced rings in the city's group
(`showRace()`, `raceCam()`). arcade-ui.ts runs it in `3d` mode; a game's `sink` shows the touch sink button
(`.has-sink`) and the keys add Shift (the button) and C / Q (sink). Card `DRONE_GAMES`, `TIERS.drone`.

## The free-run, Sky Dash (Phase 12)

The free-run, Sky Dash (Phase 12): freerun.ts (DOM-free) holds the course on main 19 to 21 (`FREE_FLOORS`): `BAND`
(the floor between the glass and the partition round the middle, `IN`..`PART` the partition, out to `OUT`), `PIECES`
on each plate (`pane`s, the partition by `partition()` open where the course goes in and out and a pane across each
end of the band; `ledge`s with their tops, `bar`s, `beam`s with their undersides, `pit`s, the drop), `CHECKS` (the
start, the gates in order, the finish: where each counts, where a fall puts you back, the way on), `freeStart()` the
prompt's spot (`freerun` in complexlifts.ts), and the run (`createRun()`, `stepRun()`: a gate only in order, feet on
the drop `inPit()` a fall back to the last gate, `LIMIT`; `runScore()`, `inCourse()`). complexinside.ts turns the
pieces into walk.ts's world: the panes in the main tower's solids, the ledges' tops in `cxFloorAt()`, the ledges
walled to the feet until `LEDGE_UP` under their tops and the bars until `BAR_UP` under theirs (`cxWall()`'s `overBars`
lets a vault over), the beams (`cxDuck()`: a wall unless crouched or sliding) and the bars as vault.ts's boxes on the
plate (`cxLows()`, walk.ts `overCx()` turning them to and from the world) and the ceiling on the band (`cxCeil()`: the
highest his feet go, his `HEAD` under the floor above's slab, `CEIL` under its top; walk.ts stops a jump there).
complexlifts.ts gives the walk camera the panes as boxes floor to ceiling (`paneBoxes()`), so it stays on the band
behind him. freerun3d.ts draws it into the inside's batch (`freeCourse()`: glass panes with a lit top, the ledges' lit
edges, the drop's near-black floor and lit edge, the padded bars, the striped beams, the gates); freerun-ui.ts the
ready and result cards and the strip (laser tag's `.ltag`), index.ts running its `frame()` in the loop. Card
`RUN_GAMES`, `TIERS.run`.

## The sims (Phase 13)

The sims, Sim Rig (Phase 13): simrig.ts (DOM-free) holds the east tower's T1-4 (`SIM_FLOORS`), a course a floor
(`SIM_COURSES`, `simCourse()`: the circuit, the circuit reversed, Riverside Raceway, Riverside reversed), four rigs a
floor (`RIGS`, two along the plate's north edge and two along its south, facing out at the glass; `RIG` its size, seat
and screens), `rigStand()` beside the rig with the `seat` he's sat on when a race starts (walk.ts `placeAt()`'s
`seat`, his desk chair's `chairMark()`: he stands up beside it; the view on him there picked as on any seat,
`pickBenchYaw()`, a three-quarter view from the side with room, so the card shut he isn't seen through the seat's
back), `rigView()` and `simFeet()` (the east tower's solids
in complexinside.ts). The race is arcade-sim.ts (DOM-free): kart-sim.ts's own time trial on the rig's course in the
rocket kart at the sport class (`SIM_KART`, `SIM_CLASS`), `SIM_LAPS` (two of the circuit, one of Riverside), `PAR`
(the park's own driver's time, the tests hold it), `simScore()` ten thousand at par by the ratio, `limit` twice par;
`rulesFor()` each rig's rules through arcade-ui.ts's `at()`. arcade-sim-view.ts draws it full screen: a chase view in
perspective from the course's samples (the run-off, the kerbs, the tarmac, the pads, the start's chequers, the
banking), the skyline turning with the kart, the kart from behind in a drift with its sparks, the start's lights, a
map and the speed's bar. simrig3d.ts draws the rigs into the inside's batch. Card `SIM_GAMES`, `TIERS.sim`;
`.arcade-screen`'s `object-fit: contain` keeps a wide game's shape on an upright phone.

## The hologram theatre (Phase 13)

The hologram theatre (Phase 13): theatre.ts (DOM-free) holds the east tower's T5-7 (`THEATRE_FLOORS`), a round stage a
floor near the glass (`STAGES`, `STAGE`; south, north, south), two curved rows of seats round its inner side (`SEATS`,
`ROWS`, `SEAT`: fourteen a floor, every one facing the stage's middle, an aisle down the middle to the lifts),
`seatFoot()` (the back half of a seat solid, the front where he sits and stands) and `theatreFeet()` (the stages and
the seats' backs, in the east tower's solids). A seat's sat on as a bench in a park: complexplan.ts's `seat` hook
(`cxSeat()`, set to `theatreSeat()` by complexinside.ts) finds the seat whose standing spot he's near and walk.ts
offers Sit and sits him on it with `seatMark()`. The show is `showAt()`: four acts in a loop (`ACTS`: a dancer, the
Emporium's tower built floor by floor, the Sky Wheel turning, a comet's tail spiralling up), `ACT_LEN` each, fading
over `FADE`, each floor a quarter of the loop on from the one below; under reduced motion each holds `STILL`.
theatre3d.ts draws the stages and seats into the inside's batch and the show over each stage (on the camera's floor
only) as transparent hologram pieces, played from complexinside3d.ts's per-frame step.

## The rhythm hall and the VR rooms (Phase 13)

The rhythm hall and the VR rooms (Phase 13): eastfloors.ts (DOM-free). The rhythm hall is T9-12 (`RHYTHM_FLOORS`):
four cabinets a floor, two along each long side with their backs to the glass, Beat Lanes and Orbit on each side
(`RHYTHM_CABS`, `RHYTHM_CAB`), a lit step pad in front of each where you stand (`rhythmPad()`, `rhythmStand()`,
`rhythmView()`). Beat Lanes is arcade-beat.ts (DOM-free: three lanes, `beatChart()` from the seed, holds held to their
end for `HOLD_TICK` a beat) and Orbit arcade-orbit.ts (DOM-free: a needle sweeping the ring once a bar, taps and flips
that turn it back, `orbitChart()`, `angleAt()`); both on the dance floor's song, windows, points, combo and life
(arcade-dance.ts). The VR rooms are T13-15 (`VR_FLOORS`), a world a floor (`VR_WORLDS`, `vrWorld()`: Coral Deep, Moon
Garden, Cloud Harbour), four booths a floor (`BOOTHS`, `BOOTH`: a round pad, a rail along its glass side, the headset
on a post), `boothStand()` in the pad's middle facing the glass. Far Worlds is arcade-vr.ts (DOM-free: look round all
the way and up and down, six creatures of the world's kind drifting round their spots, the button tags the one in the
sights; `FIND` each, `QUICK` a second left if all six; `LIMIT`), its world through arcade-ui.ts's `at()`. `eastFeet()`
puts the cabinets, rails and posts in the east tower's solids. Their pictures are arcade-beat-view.ts,
arcade-orbit-view.ts and arcade-vr-view.ts (a panorama turning with his head); eastfloors3d.ts draws the cabinets,
pads and booths into the inside's batch. Cards `RHYTHM_GAMES`, `VR_GAMES`; `TIERS.beat`, `TIERS.orbit`, `TIERS.vr`.

## The top floors (Phase 14)

The top floors (Phase 14): skyfloors.ts (DOM-free). **The photo studio** is the main tower's T23 (`STUDIO_FLOOR`,
`STUDIO`: a backdrop along the south glass, its paper run out over the floor, a mark, two soft lights, the camera on
its tripod), `studioStand()` on the mark and `studioView()` the tripod's. **The dance club** is T24 (`CLUB_FLOOR`,
`CLUB`: a lit dance floor of tiles that step their colours twice a second while you're on the floor, still under
reduced motion; the DJ's booth between two speaker stacks along the glass behind it; a bar along the north glass with
stools), `danceStand()` its middle (Dance puts him there once the floors' chunk is in, but only if he's still where he
asked: gone by then, a lift taken, he's left where he is; `walk.emoting` reads the dance begun). **The sky lounges** are main T25-31 and the twins' T17-22 (`LOUNGE_FLOORS`):
armchairs (`CHAIR`) in pairs along the north and south glass and a row along the east, all facing out, a side table
(`TABLE`) between each pair, a juice bar along the west glass (`juiceBar()`; the club's floor has one too,
`JUICE_FLOORS`), a plant (`PLANT`) in each corner, a rug (open where the flight from the floor below comes up through it); each floor its own colours (`LOUNGE_LOOKS`, `loungeLook()`)
and juice (`JUICES`, made up, `juiceFor()`: "on the house", a toast, nothing costs). **The sky deck** is T32-34
(`DECK_FLOORS`): the photo booth, an arch at the north glass on T32 (`BOOTH_FLOOR`, `PHOTO_BOOTH`, `boothStand()`,
`boothView()` with the city behind), and on T34 a glass floor (`DECK_GLASS`, from complexplan.ts's `CX_GLASS`: a hole
in the drawn slab only, still walked on) over openings in T33 and T32 (`DECK_VOIDS`, from `CX_VOIDS`: railed, each
round the glass as it falls on that floor, the plates turning). The armchairs are sat on as the theatre's seats are
(`skySeat()` on the `seat` hook after `theatreSeat()`, `chairFoot()` the back half solid); `skyFeet()` puts every
piece in its tower's solids; `SKY_SPOTS` are the prompts (`photo:studio`, `dance`, `photo:booth`,
`juice:<tower>:<floor>`), and `SKY_FLOORS` the floors with no coming-soon spot. The photo: studio-ui.ts (its card
along the bottom: a pose, Snap, then the page with Save and Again; keys held from walk mode while it's open, Esc
closes), its rules photo.ts (DOM-free: `POSES` and the moment in each to shoot, `BURSTS`, `CAPTIONS`, `PHOTO` the
page, `photoLayout()`, `cropFor()`, `comicPixels()` stepped colours and halftone in the darks, `starPoints()`);
index.ts takes the frame straight after it's drawn (`snapWant`). Drawn by skyfloors3d.ts into the inside's batch, the
club's tiles instanced.

## The review (Phase 15)

Done 2026-12-04, at the end of the run of Phases 10-15. **The shots**: a sheet a phase in `docs/emporium-shots/`
(`phase-1.webp` to `phase-14-top.webp`), and the review's own `phase-15-phone.webp`: every floor built in the run on
an emulated phone (390 x 664, the low tier), each at its prompt. **On the phone tier** (`?fps` on each floor, the
low tier, no shadows): 227-371 draw calls and 0.72-1.16M triangles, the VR rooms (east T13, 371 / 1.16M) and the
theatre (east T5, 363 / 1.08M) the heaviest, the top floors the lightest (the booth 227 / 0.72M); inside what the
city draws elsewhere on the same phone (`?bench`: downtown's street 369 / 1.00M, the camera route's peak
379 / 1.18M). Headless frame rates are software-drawn and say nothing; a real phone's `?bench` (its Copy results)
is the measure. **Found and fixed at the go-live**: sat over a seat that's a solid (the theatre, the lounges) he sank
a floor and stood up on it (`walk-mode.md`: his feet kept on the floor he sat on); F while an emote played did
nothing, so Sit after the club's dance didn't sit him (F cuts it short now). **After the review** (the owner's
pick): stood at a lounge armchair's sitting spot facing it, the view was pinned against the glass, so close it hid
him; it now eases round to the side with room (`walk-mode.md`, "Squeezed by a seat").

# The kart park

Part of the project guide (`CLAUDE.md` is its index). Moved here word for word from `CLAUDE.md`;
keep it up to date when what it describes changes.

## The kart park (3D walk mode)

- **The kart park is Riverside Raceway** (the owner's ask, 2026-11-23, `docs/kart-harbour-plan.md`; switched on for
  everyone in its Phase 8, 2026-12-11): on the south bank west of the Docks, inside the gate off the riverside road,
  on a winding circuit about 2.2 times the old lap with a tunnel under a hill. It's a place like the landmarks (spot
  `karts`, pin, directory entry under The Docks in the Map tab, a City-view panel with your records and **Walk in**,
  which starts walk mode inside the gate, `KART2_PLACE.spawn`). The river bus stops at its gate
  (`riverbus-raceway`, `getting-about.md`); the highway's ew4 exit is signed "Southbank Docks · Riverside Raceway".
- **The old park is gone** (the same phase): its land west of exit 8 is open country again, kept clear for a district
  later; Kart Road, its loop and car park, the fence, the facility and the old circuit's drawing are removed
  (`kartfacility.ts`, `kartside.ts`, `kartpark-draw.ts`, `kartgrounds3d.ts` and their tests deleted; the districts
  `karts` and `kartpark` with them). Exit 8 is signed "Uptown"; the metro's station there is named Exit 8 (its id
  `kart` kept). `tests/snapshot.test.ts` was rewritten for the move on purpose. The old circuit's data
  (`kartcircuit.ts`, and `kartpark.ts` for its line maths, types and kart sizes) is kept for the Emporium's Sim Rigs
  (`simrig.ts` `SIM_COURSES`: both circuits, both ways) and nothing else in the city draws or races it. The earlier
  plans (`docs/kart-plan.md`, `docs/kart-west-plan.md`) are history; what they built in the rules (classes, looks,
  items, the crowd, driving) carries on at the raceway and is described below.
- **The switch's own file** is `kartswitch.ts` (DOM-free, tested in `tests/kartswitch.test.ts`): `KART2_LAND` (the
  whole of the raceway's land, its rolls flattened, `flattenRolls()`), `KART2_KEEP` (the rects land use, trees and
  the country fence keep off: the site, the gate's path, the service road; the same as kartpark2.ts `KART2_RECTS`),
  `KARTS2` (the surface and wall hooks the course's chunk fills in: `surfaceAt`, `wall`) and `KART2_PLACE` (the
  place at the boot: the site, the clubhouse's box and height, its door, the trophy cabinet, the show kart's spot,
  the walk-in spawn). There is no `?karts=new` any more.
- **The circuit** is `kartcircuit2.ts` (DOM-free, `tests/kartcircuit2.test.ts`; fitted with `npm run kart-fit`): the
  site `SITE2` (world x -585 to -410, z 145 to 300; local u east, v south from its corner), `CIRCUIT2` (the centre
  line every half tile, heights, the tunnel and the hill, `HILL_TOP`, `TUNNEL_CLEAR`, `STACKED`), `TRACK2_W` 5.2,
  `KERB2`, `RUNOFF2`, `CLEAR2`, `MIN_RADIUS2`, `MAX_SLOPE2`, `COURSES2` / `COURSE2_IDS` (`riverside`,
  `riverside-reverse`), `gridSlots2()`, the pit lane (`PIT2_STRAIGHT`, `PIT2_LANE`), `nearestTrack2()`. Its ground
  is `kartpark2.ts` (`tests/kartpark2.test.ts`): the hill and its cutting (`hillAt()`, `TUNNEL2`), the west bank,
  `kart2Ground()` / `kart2GroundAt()`, the gate (`GATE2`, `GATE2_PATH`), the service road (`SERVICE2`),
  `KART2_RECTS` / `KART2_AREA`. What the sim races is `kartcourse2.ts` (`tests/kartcourse2.test.ts`):
  `RIVER_COURSES` / `RIVER_COURSE_IDS`, `riversideSurfaceAt()`, `riversideWall()` (the tunnel's walls), `camRoom2()`
  (the race camera's room: in the tunnel, under the hill, over the ground); `kart-track.ts` is the track's types
  the sim and the views share.
- **No grass round the track** (the owner's call, 2026-12-12: "more realistic"; kartgrounds2-3d.ts, colours in
  palette.ts `RACEWAY` and `COVER`): inside the fence the site is packed earth with darker worn patches
  (`earthPatches()`), not lawn; the run-off is tarmac from the kerb to `CLEAR2`, with a painted strip behind the kerbs
  through the bends (blue and white blocks on the outside, plain blue inside) and a gravel trap past it on the
  outside where the ground lies flat; on the road, near only (`wear()`), rubber along the racing line (`lineAt()`),
  skid marks into the hard corners, patches of newer tarmac and joints. The hill over the tunnel and the west bank are bare too (the owner's second ask, the same day): earth,
  darker on the steep faces, with boulders and, near only, pebbles and dry scrub (`hillRocks()`, seeded by the
  square, clear of the run-off, nothing solid; fewer on phones). Only the land outside the fence stays green.
  Where the hill meets the run-off the join is the run-off's own (the owner's third ask): the hill's grid, a tile a
  cell, is sunk under the run-off (`HILL_SINK`) and an earth apron laid as finely as the run-off covers the cells
  that dip to it (`APRON`); the tunnel's roof strip is sunk where a stretch crossing over it lays its run-off
  (`onRoof`). Anything new laid on the hill beside the track follows the same rule, or it shows through in shards. Drawing only: the sim's run-off is unchanged. Don't put the lawn back.
- **The venue** is `kartvenue2.ts` (DOM-free, `tests/kartvenue2.test.ts`), drawn by `kartvenue2-3d.ts`: the
  workshops, the tyre store and the hire-kart garage; the paddock (`PADDOCK2`, `TRANSPORTERS2`, `VANS2`, `WASH2`,
  `SCRUT2`, `WEIGH2`); race control (`RC_YARD2`, `TOWER2`, `MEDICAL2`, `TRACTOR2`); the visitors' side
  (`FENCE_RUNS2`, solid as `FENCE2_BOXES` and climbed: marked a fence in index.ts as the venue's solids join, docs/climb-plan.md; the gate's `ARCH2`, `PLAZA2`, `KIOSK2`, `TOILETS2`, `CAFE_DECK2`, `PODIUM2` / `STAGE2`, the
  clubhouse `CLUB2`, the grandstand `GRAND2` / `tierAt2()` / `standFans2()`, the `SCREENS2`, `KART2_PEOPLE`).
  Everything built is in `FIXTURES2`, which the trackside furniture keeps off. The plan's car park was never built:
  visitors come by the river bus, a taxi or on foot from the riverside road.
- **Trackside and night racing** are `kartside2.ts` (DOM-free, `tests/kartside2.test.ts`): `MARSHALS2` (the posts,
  `marshalS2`), `CATCH2` (catch fencing), `clear2()` (is a spot clear of the track, the fixtures and the rest);
  `FLOODS2` / `FLOOD2` (the floodlight masts, under the Emporium's roof cap) and `SIDE2_SOLIDS`; `BOARDS2` /
  `corners2()` (each way's chevron boards and 3-2-1 braking markers, shown one way at a time through
  `KART_VIEW.course2`); `lightShow()` / `FLOOD_SHARE2` (the masts' show over a night race's countdown, set by
  kart.ts in `KART_VIEW.show2`; still under reduced motion); `LAMPS2` (the venue's lamps, added in index.ts).
  Nothing on or beside the track is solid but the tunnel's walls. Anything new trackside goes through `clear2()`
  and the test.
- **The live crowd and the podium** are `kartcrowd.ts` (DOM-free, tested in `tests/kartcrowd.test.ts`): fans
  cheer (crowdclips.ts `cheer` / `sitcheer`, acts.ts `cheerOver()`) while a
  kart goes by (`excited()`, `FAN_REACH`), when you overtake (`WAVE`) and
  through the ceremony, asked through life.ts's `CHEER.fn` (set by the race,
  null otherwise); the marshals' flags (`marshalFlags()`, given the posts' places along the lap, `postsS`: green
  after the start, yellow up the track from a spin, blue for a kart being lapped, the
  chequered at the line on the last lap; `KART_VIEW.flags2`, waved by
  kartgrounds2-3d.ts); and the ceremony after a race on the plaza's stage (`CEREMONY`, given the `stage`, `STAGE2`:
  `podiumSpot()`, `ceremonyAt()`, `ceremonyCam()`, `confettiAt()`: the top
  three on the podium, the trophy, the confetti, the camera move, then the
  results; still under reduced motion).
- **Your own kart** can be taken out and driven anywhere on the map (the owner's call: "Get in" at the show kart by
  the clubhouse, `KART2_PLACE.show`; `drive.ts` drives it like the car, with Degen seated, on a feel of its own,
  `KART_FEEL` in mykart.ts, its rear light swapped for the brakes and reverse); it rides the raceway's ground through
  `KARTS2.surfaceAt`, and goes back when a race starts. Walking follows the same ground inside the site.
- **The rules** are `kart-sim.ts` (DOM-free, seeded, a fixed 60 Hz tick,
  tested), racing on a course it's handed (the raceway's, `kartcourse2.ts`; the Sim Rigs hand it the old circuit's too): `createKartSim(setup)` → `step(dt, input)` returning events.
  Arcade karts (`tune()` from the 0..1 stats, times the engine class's
  pace; `turnRate()`), a hop into a drift (`T.drift` stages,
  `T.driftBoost`), boost pads (`pads` on the course), bumps weighted by
  `weight` (a heavy kart ramming a light one spins it), air off the jump
  (`flight()`), banking (more grip), pure racing (no items but in a single race's items mode, Phase 7 of
  `docs/kart-west-plan.md`, the owner's call). **No invisible walls:** kerbs are track; the run-off holds a
  kart to `RUNOFF_CAP` with `RUNOFF_GRIP`; past `RESET_AT` (or over the
  deck's edge) it fades back onto the centre line where it had got to
  (`'reset'`, `RESET_T`, no progress lost). The start (`START`, the
  player's only: gas down just before the GO is a boost, held from early it
  bogs down), the slipstream (`SLIP`: a tow right behind another kart, in
  its line, at speed; everyone's) and your splits (`split` events at each
  lap's thirds, `SECTORS`; the HUD's delta to your fastest lap's,
  `karts.splits` / `keepSplits()` in tycoon.ts; live gaps ahead and behind;
  the personal-best flash) are `docs/kart-west-plan.md` Phase 5, tested in
  `tests/kartdrive.test.ts`. The tunnel's walls are real:
  a kart scrapes along them, slower, never put back. Conditions (`cond`): day,
  night (looks only), rain (`RAIN_GRIP` everywhere). Clean laps (no
  wheel in the run-off) and overtakes are counted per racer. Seven
  rivals (`think()`: pure pursuit on the way they're moving, a lane
  offset, passing a slower kart ahead or holding back, drifting only
  where a bend needs more than full lock, braking planned from
  `cornerSpeed()` back along the track and past the jump's flight,
  coasting instead of boosting towards the deck or the tunnel until
  lined up with the track) with a
  rubber band (`rubber()`); three cups (`CUPS`: `cls`, four `races` of
  { course, laps, cond }, `ai` pace, `skill`, prizes by place), time
  trials (`cup: 'time'`, alone) and `auto` (the sim drives the player:
  the par ghost, the tests, and every kart's cool-down lap after the
  line). Places by progress (`standings()`), the player's finish
  (`done`) and everyone's (`over`). New gameplay goes here first; looks
  and sounds in the view.
- **The old circuit** (kept for the Sim Rigs only, above; the rebuild of `docs/kart-plan.md`): one narrower
  circuit (kerbs, grass and gravel run-off), raced both ways,
  with a pit lane and nothing solid near it, replaces the network in four
  phases. Phase 1 is built: the circuit as data in `kartcircuit.ts`
  (DOM-free, tested in `tests/kartcircuit.test.ts`; twelve corners, lefts
  and rights, the owner's call: no long runs of straight road besides the
  start straight): `CIRCUIT` (the physical track) and `COURSES` (forward
  and reverse; `start`, `jump`, numbered `turns`),
  `TRACK_HALF`, `KERB`, `RUNOFF`, `CLEAR`, `FLY_H`, `BANK`, `MIN_RADIUS`,
  `MAX_SLOPE`, `gridSlots()`, `PIT_LANE`, `BAYS`, `SITE` (garages, hut,
  stand, screen, gate path), `CIRCUIT_SOLIDS`, `GANTRY`, `SUPPORTS`,
  `onCircuit()`, `circuitSurfaceAt()`; the races are `COURSES` /
  `COURSE_IDS` (`circuit`, `circuit-reverse`: name, laps, `pads`) and
  `Cond` / `CONDS`; `groundAt()` (the ground across it: the asphalt's
  plane, the run-off easing down to the lawn at `CLEAR`, the sim's and the
  drawing's both), `enclosed()` (the deck and the tunnel: no run-off, off
  their kerbs a kart is put back). Footprints for walking and driving are
  `CIRCUIT_SOLIDS` (in `SOLIDS`: the fence with the gate's gap, the hut,
  the garages, the stand; **nothing on or beside the track is solid**,
  the owner's call). Phases 2 (the rules race on it, the save is v8), 3
  (the park drawn round it) and 4 (the HUD's minimap, single races in the
  hut, the item slot and button gone) are built. Then the whole circuit
  was scaled down to 60% (the owner's call: faster paced, more lifelike):
  a lap of about 350 tiles (some 630 m), `TRACK_W` 4.4 (four or five
  karts abreast), `RUNOFF` 3, `MIN_RADIUS` 4, the hill `HILL_H` 2 with
  the tunnel on its lower slope and the jump clear of it either way,
  four boost pads (none under a grid or into a deck), the karts about 20%
  slower (`tune()`), par laps about 34 / 29.5 / 27 s (Street / Sport /
  Neon), the park's fence pulled in round it, the save v9.
- **Classes** (`catalog.ts` `KART_CLASSES`, `ClassId`, `CLASS_IDS`): Street
  (Lv 1, 0.82), Sport (Lv 3, 1) and Neon (Lv 8, 1.18) set everyone's pace
  in a race; a cup fixes its class, a time trial picks one. Records and
  boards are per course per class (`recordKey()`).
- **Your kart's look** (`docs/kart-west-plan.md` Phase 6, all free, the
  clubhouse's Karts tab): `KartLook` in mykart.ts (`DEFAULT_LOOK`,
  `cleanKartLook()`, `LOOK_COLOURS`, `KART_DECALS`: the number 1-99,
  decals on the side pods, rims, tyre stripes, helmet and race suit, the
  spark trail, the underglow at night), the save's `karts.look`
  (`setKartLook()` in tycoon.ts; older saves cleaned to the stock look),
  drawn by karts.ts `dress()` / `glow()`; in races you wear the helmet
  (wardrobe.ts `racehelmet`, the Outfit's `helmet`) and the suit. Tested in
  `tests/kartlook.test.ts`.
- **The items mode** (`docs/kart-west-plan.md` Phase 7, the owner's
  picks; a single race's switch, pure racing the default, never in cups,
  time trials or records) is `kartitems.ts` (DOM-free, tested in
  `tests/kartitems.test.ts`): `BOXES` in three rows (`BOX_ROWS`), the
  items `boost`, `shield` and `oil` (`ITEM`, `drawItem()` by place), the
  rivals' sense (`AI_USE`, `clearAhead()`); the sim's `items` setup
  (`Racer.item` / `shieldT` only then, `boxLive()`, `slicks`, events
  `item`, `useItem`, `blocked`); drawn by kart.ts (boxes, slicks, shield
  bubbles), the HUD's slot (`data-kart-slot`), used with E, X or the touch
  Item button (`data-kart-item`, slot `b2`, `.has-items`).
- **The grid's regulars** (`LINEUP`: their made-up names, karts, paints
  and what they wear) are in `kartlineup.ts` (DOM-free), so the race view
  (kart.ts `lineup()`) and a film's race (filmrace.ts) both read them.
- **The karts** are `mykart.ts` (`PLAYER_KARTS`, `KART_SPECS`: Pocket
  Rocket, Big Wheel, Zip, Tank Kart; `cleanKart()`), priced in `catalog.ts`
  (`KART_CATALOG`, the Rocket free; `KART_MODS`: motor, soft tyres, nitro
  kit, three levels; `kartStats()`), drawn by `karts.ts` (`createKart()`:
  Degen's style, origin on the ground under the middle, +x forward, wheels
  that steer and roll, a seated Degen driver via `seat()`), at a real
  kart's size (the owner's call, 2026-12-01, `docs/vehicles-more-plan.md`
  Phase 2: kartframe.ts `KART_SHAPES`, kartpark.ts `KART_L` / `KART_W`,
  and bumping at that size, `KART_BODY`; mykart.ts `KART_SIZE` on the
  street). Only for the
  kart park: never real money, never tied to the store or the token.
- **The save** (`tycoon.ts`, v16): `karts` { model, paint, owned, mods,
  `records` (fastest lap and best run per course and class, `KartTime`),
  `boards` (the local leaderboards, `LEADERBOARD_SIZE` runs per key: your
  own runs for now, built so a server can hold everyone's later),
  `series` (the cup in progress: race, points), `trophies` (cup wins),
  `challenge` (today's daily challenge, done once a day), `parBeaten`,
  `old` (the old tracks' lap records: the network's, kept aside when a
  v7 save moved to the rebuilt circuit (its boards, par ghosts and a
  series on the go were dropped), and the full-size circuit's as
  `full-circuit` / `full-circuit-reverse`, kept aside when a v8 save met
  the scaled-down one (its boards and par ghosts beaten dropped, a series
  kept)) }
  with `buyKart()` / `modKart()` / `kartStatsOf()` / `pickKart()`,
  `finishKartRace()` → `KartResult` (prizes by place, under the daily
  prize cap (`capped`, the economy's Balance bullet above: a cup's and
  single races count, the day's first 6 pay in full, then 35%; a series'
  prize and the challenge don't), lap records in any
  race, run records and boards in time trials, par beaten (`PAR_LAPS`,
  `parLap()`), the daily challenge (`dailyChallenge()`, `dayKey()`,
  `CHALLENGE_PRIZE`), counters `kartRaces` / `podiums` / `kartWins` /
  `cleanLaps` / `overtakes`, XP `kartFinish` / `kartPodium` / `kartWin` / `kartRecord` /
  `parBeaten` / `challenge`) and the series (`startSeries()`,
  `seriesNext()`, `seriesRace()` → `SeriesResult`: `SERIES_POINTS`
  15-12-10-8-6-4-2-1, standings between races, the trophy and
  `SERIES_PRIZES` at the end, XP `seriesWin` / `seriesPodium`;
  `abandonSeries()`); ledger entries `karting` (in) and `karts` (out); six
  missions and five badges in `missions.ts`. Global boards wait for the
  game server (keep the boards' shape server-ready).
- **On screen:** `kart-types.ts` holds the interfaces the three parts agree
  on. `kartpark3d.ts` (`buildKartPark()`, at the boot) is the place: the
  spot's group, its pin over the clubhouse and the ring at its door (`KART2_PLACE`), the screens' one live picture
  (`board()`, `KART_PARK_LIVE.screenMat`, shared with the venue's chunk), the trophy cabinet's cups (`trophies()`),
  the show kart's spot (`showSpot`) and `KART_VIEW` (`course2`, the way round being raced, set by `setCourse()`;
  `flags2`, the marshals' flags; `show2`, the floodlights' show). `kartgrounds2-3d.ts` (a district loaded as you
  approach, `LAZY_DISTRICTS` id `karts2`) draws the rest as sites: the lawn, the hill, the cutting and the tunnel;
  the circuit's asphalt, edge lines and red-and-white kerbs with their neon edges at night; the run-off; the
  chequered line, the grids and the gantry; the pit lane; the catch fencing, the marshal posts and the floodlight
  masts; and through `kartvenue2-3d.ts` the venue's buildings, the paddock, the plaza, the grandstand and the
  banners. On the main thread (`night()`): the masts' lamps as one instanced mesh, and each way's boards.
  A race's conditions
  go on the sky through `conditions()` (night: night, rain: rain, day:
  day and dry), and the visitor's own time and weather come back after
  (`raceConditions` in `index.ts`). `kart.ts`
  (`createKartRace()`) runs a race: builds the sim from the save at the
  class's pace, seats Degen, places the karts from the sim every frame
  (tilted with the banking), the chase camera, sparks, flames, dust off
  the run-off and spray in the rain, the sounds (`kart*` kinds in
  `sound.ts`), pays through `finishKartRace()` (and `seriesRace()` in a
  series) + `commit()` and shows the results. **Ghosts** in time trials:
  your best lap on the course and class is recorded as it's set and
  replayed (`degen-city-ghosts-v3` in localStorage, per key; the v1 and v2
  ghosts were the kart park's circuits' and are cleared: the records reset of
  docs/kart-harbour-plan.md Phase 7, save v16, which also clears the records, boards, splits,
  trophies, challenge and series once and keeps the old circuit's records aside as `park-circuit`), and a par
  ghost is driven by the sim's `auto` at the class's pace; `setGhosts()`
  shows or hides each, the HUD shows the gap. `kart-ui.ts`
  (`createKartUI()`, markup `data-karts`, `data-kart-hud`,
  `data-kart-count`, `data-kart-pops`, `data-kart-result`, the Drift
  touch button `data-kart-drift` in `CityMap.astro`, styles in
  `src/styles/karts.css`) is the clubhouse's menu (Race: the cups as series
  (start, continue, drop: four races each on `riverside` / `riverside-reverse`, kart-cups.ts); a single race (a cup's rivals at its class and
  level, forward or reverse, day, night or rain, three laps, paid like a
  cup's race, outside any series: `RaceStart.single`, kart.ts skips
  `startSeries()` / `seriesRace()`); time trials with their class and
  ghosts; the daily challenge. Karts: buy, pick, mods, paints. Boards: the
  leaderboards per course and class, your records, par, trophies,
  counters and your laps from the old track (`karts.old`)), the HUD
  (place, lap, clock, last and best lap, the ghost gap, the surface and
  Night / Rain tags, drift meter, the series race, and the minimap
  `data-kart-map`: the circuit's outline drawn once from the course's
  samples in world numbers, the start line, a dot per kart from `KartHud.dots` with yours lit and on
  top), the countdown, pops and the results card (laps, par, the series
  table with Next race / Drop). `walk.ts` wires them: the clubhouse door's
  prompt opens the menu, a race hides Degen and feeds the kart
  (`kartFrame()`: W/S gas and brake, A/D steer, Space hop and drift;
  touch: the stick, the pedals and Drift over Brake; gamepad: stick, RT /
  LT, A drift, V / R3 the camera, Start quits), `nextRace()` / `quitSeries()` carry a series on, Esc or Quit
  abandons (no prize), closing the results stands Degen up by the clubhouse.
  While racing `.city.is-karting` is on the root and `data-kart` makes the
  header read "Karting · <course>". Under reduced motion the race still
  runs (it's the game) with no camera shake or sparks.

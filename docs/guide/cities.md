# Other cities, the stage and the map creator

Part of the project guide (`CLAUDE.md` is its index). The plan and its phases
are `docs/cities-plan.md` (the owner's call, 2026-11-27); keep this file up to
date when what it describes changes.

- **Sector 7 is the home city, written in code. Every other city is a map
  file**, drawn by its own small runtime, the stage. Nothing here changes
  Sector 7, and the stage reads nothing of Sector 7's (not `layout.ts`,
  `world.ts`, `walk.ts` or the baked data).
- **The map file** is `citymap.ts` (DOM-free, `tests/citymap.test.ts`):
  `CityMap` is a level's `size` in tiles (centred on 0, 0; 64 to 1,400 a
  side), its `theme`, `spawn`, `hills` (round, `groundAt()` is the ground's
  height: the highest hill over a point), `water`, `streets` (centre lines
  with a kind; `STREET_WIDTH` gives the width), `zones` (outlines with a
  use) and `places`. **Everything read from a file, the editor or storage
  goes through `cleanMap()`**: what's sound is kept, the rest dropped or
  clamped (`LIMITS`, `HILL`), ids made unique, points kept to the centimetre
  and on the level; null when it has no id. A change to a shape raises
  `MAP_VERSION` with its migration there. `blankMap()` is a blank level (the
  arrivals pad towards the south edge, the spawn north of it facing north);
  `mapText()` is the file's text, the same for the same map.
- **Names come from the map file only** (`cleanName()`: plain text, 40 long):
  made-up names, as everywhere; nothing a visitor types shows.
- **The cities** are `CITIES` in `cities.ts` (DOM-free): Sector 7 (`home`)
  and each map city with its `map()`. `test: true` is a test level: reached
  by the address only, never a flight's destination (`destinations()`).
  Today the only map city is the Open Level (`open-level`, `test`), a blank
  600 x 600.
- **The way in** is the address: `?city=<id>` (`cityAsked()`; Sector 7's own
  id, an unknown one or none start Sector 7 as ever). `goStage()` in
  `CityMap.astro` fetches `cities.ts` only when the address has `city=` (the
  page's own script holds one test of the address, nothing else), waits for
  the live settings, and goes through `live.closed('cities')` (the live
  feature "Other cities": closed, Sector 7 starts). Nothing links to it yet.
- **The stage** is `citystage.ts` (`bootStage(root, map, test)`; its own
  chunk): the ground with its tile grid (`GRID`: 10-tile squares, a bold
  line every 5; a mesh following the hills where there are any, and
  `setGroundLift()` so the batches follow them too), the land past the wall
  into the haze, the edge wall, zones as tinted land (`ZONE_COVER`, from the
  ground palette), water, streets as ribbons, places and the spawn as
  markers, each layer at its own height (`LIFT`: nothing flush). Fixed
  geometry goes through two `Batch`es (the land, the lit markers); the look
  is `kit.ts`'s materials and `post.ts`'s ink and bloom. It has **no render
  loop**: a frame is drawn when the camera moves or the window changes
  (`ask()`), so it stands still under reduced motion as it is. The camera is
  three's `MapControls` (drag, turn, zoom, the arrow keys), its target kept
  on the level; `home()` is the opening view over the spawn's shoulder.
  Phones (a touch screen under 820 px) draw fewer pixels, thin ink, FXAA and
  3 bloom levels. A lost graphics context shows the page's no-3D card.
- **On the page** the stage sets `data-view="stage"` and takes `has-start`
  off: `stage.css` puts away every Sector 7 screen (the title screen, the
  header, the hub, the walk HUD, the panels) and styles the stage's own bar
  (`.stage-bar`: the city's name, its size, Reset view, Sector 7) and its
  closable hint, both in the arcade kit (`.mk-skin`). Esc does nothing there.
- **A street's line is the curve through its drawn points**: the file keeps
  the points clicked (`pts`), and `curveOf()` (a Catmull-Rom curve through
  every one, in pieces of `CURVE_STEP` at most) is the centre line the
  stage, the plan and the rules all read; water's shore is the same, closed
  (`shoreOf()`). Never draw or measure `pts` straight. A street's `level` is
  0 on the ground or 1 raised: the stage draws a raised one on a deck
  `DECK_Y` up with piers under it (`addStreet()` in citystage.ts).
- **The map creator** (the owner's tool; `&edit` on a city's address, or
  Edit map on the stage's bar) is `mapeditor.ts`, its own chunk, the screen
  only; **its rules are `mapedit.ts`** (DOM-free, `tests/mapedit.test.ts`):
  - The tools are `TOOLS` (Move, Street, Water, Hill, Arrive, Erase), each a
    function from a map to a new map through `cleanMap()` (`addStreet()`,
    `addWater()`, `addHill()`, `moveSpawn()`, `remove()`), null when it
    can't be done. `commit()`, `undo()`, `redo()` keep the history
    (`UNDO_MAX`), in memory only.
  - `snap()` pulls a street's next point onto a drawn point of another
    street first, then onto the nearest point along one. `hit()` is what the
    eraser picks up: a street, then water, then a hill.
  - The plan is a 2D canvas, north up, drawn only when something changes.
    Its view is `View` (`fitView()`, `toMap()`, `toScreen()`, `zoomAt()`,
    `panBy()`). **A drag always moves the view and a click always uses the
    tool**, mouse or finger alike; two fingers pinch; Enter or a double
    click finishes a street, Esc drops it, Backspace takes a point back,
    1 to 6 pick a tool, Ctrl+Z and Ctrl+Shift+Z undo and redo.
  - 3D makes a stage on the map as it stands (`bootStage(..., { bar: false
    })`) and Plan takes it down (`dispose()`, which gives the graphics
    context back: a browser keeps only so many).
  - The draft is kept in the browser on every change (`MAPS_KEY`,
    `degen-city-maps-v1`, by city id; `readStore()` keeps sound maps only).
    **It is not in `BACKUP_KEYS` on purpose**: putting a game backup back
    removes every key the backup doesn't hold. Export (`mapText()`,
    `fileName()`: `open-level.city.json`) is a draft's backup and the file to
    commit; Import (`readFile()`) brings a file in under the city being
    edited, as one undoable change.
  - Its screen is `.ed` in `stage.css`: the bar (3D / Plan, Undo, Redo, File:
    Export, Import, Clear map, Leave), the tool strip and the tool's options
    in the arcade kit; on phones each row is one line that scrolls sideways.
- **The first real city is a cyberpunk port** (the owner's brief,
  `docs/cities-plan.md`): two street levels, giant signs, dense alleys,
  towers far taller than Sector 7's. Mood only from the genre: nothing of a
  particular work is copied.
- **Version 2 of the map file** (Port Meridian's Phase 1): a street's
  `level` is -1 (sunk `SUNK_Y` below the ground), 0 or 1; the kinds gained
  `motorway` and `channel` (a drained flood channel, always sunk: the only
  sunk street open to the sky; any other sunk street is a tunnel).
  **`groundAt()` is the land as it lies; `groundOf(map)` is the ground as
  cut** (`ground()`, `cut()`: the channels' cuts with sloping banks, `BANK`,
  worked out once for a map). Streets on the ground and decks follow the
  land, so they bridge a channel; what stands on the ground follows the cut.
  `districts` are named outlines with a character (`DistrictKind`;
  `districtAt()`), `sky` is `cycle` or `night`, places gained `safe` and
  `jump`. Version 1 files read as they were.
- **A city's map written in code** lives in `src/scripts/city3d/maps/`
  (DOM-free, on the lint's list), its raw data put through `cleanMap()`,
  with a test that holds it sound as written: today `port-meridian.ts`
  (`tests/meridian.test.ts`; its plan, rules and layout:
  `docs/meridian-plan.md`).
- **A ramp** is a street with `to`, the level it ends on: it runs at
  `level` and eases to `to` over its last `RAMP_RUN` tiles.
- **The roads' rules are `maproads.ts`** (DOM-free,
  `tests/maproads.test.ts`): `roadLine()` is a street's curve with the
  distance and the height over the land (`rise`) at each point
  (`riseAt()`, `levelY()`); `PROFILE` and `spanOf()` are each kind's
  cross-section (pavement widths, markings); `junctionsOf()` finds where
  streets meet **at the same height** (`MEET_Y`: a sky road over a street
  is no junction); `markRuns()` and `dashesOf()` are where lane markings
  run; **`roadsOf(map)`** works all of it out once and gives
  `at(x, z)`, every road under a point with its height, the highest first
  (a grid index, `CELL`). Driving and walking are to stand on that, never
  on the drawing.
- **Driving in a map city** (Port Meridian's Phase 3) is `mapdrive.ts`
  (DOM-free, `tests/mapdrive.test.ts`): `MapCar` is Sector 7's `CarState`
  with a height (`y`, `vy`, `air`), the road it's on and the last road it
  stood on. `stepMapCar()` runs **Sector 7's own car rules**
  (`carstep.ts` `stepCarIn()`, split out of drive-sim.ts with nothing of
  any one city in it) and adds the levels: `supportAt()` (the highest road
  or ground not more than `STEP_UP` over the wheels; null inside a tunnel's
  wall), falling off an edge (`STEP_DOWN`, `GRAVITY`), landing, leaving the
  ground over a crest (`LAUNCH`, `LIP`; a kerb is a step, not a slope, and
  never throws the car: `SLOPE_MAX`), solids only at their own heights
  (`Solid`), and the water putting the car back on its last road. The car
  is `SHRIKE` (a made-up name; `shrikeTune()`).
- **Its view is `stagedrive.ts`**, its own chunk, fetched on the first
  Drive (the stage's bar; only where the map has streets): the Shrike's
  model (`buildShrike()`), the keys and the touch pad (`.stage-pad`), the
  chase camera (lower and nearer under a roof) and **the frame loop, which
  runs only while driving** (the stage still draws on demand otherwise;
  `pause()` holds it when the page is hidden).
- **`roadsOf(map)` also gives** `under` and `air` (each line's pieces under
  the ground, or in the air), `piers`, `wet()`, `ground()` and `cut()`: the
  drawing and the driving read the same ones. A road's line has a point at
  least every `LINE_STEP` tiles, straights too, to carry a ramp's ease.
  **`groundOf()` also cuts a trench** for a ramp that goes below the ground
  (`TRENCH`), as deep as the ramp is there.
- **The ground's colours are painted into its points** (the open land's,
  or a district's, `DISTRICT_COVER`), under a white grid texture: nothing
  lies on the ground to flicker against a bank.
- **Port Meridian's plan is the owner's example map, traced**
  (`docs/meridian-plan.md` R1; `maps/port-meridian.ts`): `at(u, v)` puts a
  point of the owner's picture (576 x 625) on the land, and each main road
  (`MAIN`) is read off it. **Never rings round a centre** (the first try,
  rejected), and not a plan of my own in its manner (the second). Start or
  end a road at a roundabout's centre and `cutByCircles()` ends it on the
  circle; end one on another with `snapTo()`, on the motorway's ground half
  with `onGround()`, never by a guessed coordinate.
- **Its small streets are grown by rules** (`grow()`; a set of rules an
  area: `RULES`, the city's `GROW`, Lantern Row's `ROW`, the port's `DOCK`,
  grown in that order, each within its `region` and ending on what was laid
  before; a street's id starts with its area's, `st-`, `row-`, `dock-`):
  each leaves
  its parent road square, follows the lie of the main roads (`lieAt()`),
  bends a little a step at most, and ends where it meets another road near
  square; it never crosses one, and a line that would meet at a slant, run
  alongside a road, or land near a junction isn't laid at all (`trace()`
  returns null). A street may start opposite a T already there, making a
  crossroads (`tees`). `offLimits()` is where none goes. **Never bend a
  lattice into streets** (the first way: it folded over itself, "messy
  road design"). Where streets have nothing to end on (by water, by the
  motorway), lay an embankment or frontage road by hand; don't loosen the
  rules. They're grown once (`grown`) and take about a second.
- **Driving finds what the eye misses**: `tests/mapdrives.test.ts` drives
  every road of Port Meridian both ways. What a car stands on is
  `roadsOf().at()`, which must agree with what's drawn (a pavement is cut
  at a junction in both); a ramp is level over its last `RAMP_FLAT` tiles;
  a jump needs a real crest (`LIP`). Run it after any change to the map,
  the roads' rules or the driving.
- **The stage's ground** (`buildGround()`) is laid in small squares where
  it's cut and big ones elsewhere, the big ones beside them fanned so no
  point lies part-way along an edge.
- **The cars of a map city** are `mapcars.ts` (DOM-free,
  `tests/mapcars.test.ts`): `MAP_CARS` (the Shrike and Sector 7's
  `PLAYER_CARS`), `mapTune()` (each model's own `DRIVE` and `FEEL` at the
  map cities' `PACE`), `mapCar()` for the picker's card. stagedrive.ts
  draws Sector 7's models with `createCar()` and gives them Sector 7's
  lights, gears, cameras and lean; a new thing a car does at the wheel goes
  in the shared rules (carstep.ts, drive-sim.ts) first, then both views.
  The car is drawn `LIFT.street` over the land on a road.
- **A monorail** (`mapmono.ts`): every railway long enough is a line of two
  beams with trains on a shared timetable, pylons and stations' lift cores
  on clear ground; the stage draws none of it itself.
- **Buildings** (`mapbuildings.ts`): laid by the rules wherever a map has
  districts, in each district's `STYLE`, with bridges over the streets and
  bores for the monorail. `cityOf(map, roads)` keeps the monorail and the
  buildings per roads object, so the drawing (`mapcity3d.ts`, its own
  chunk) and the driving (stagedrive.ts, through `buildingBlocks()` and
  `monoBlocks()`) share one. Anything new that stands in a map city goes
  through the grid (`groundGrid()`) and the exact check, and gets a block.
- **What moves on its own** (the trains) is a ticker in citystage.ts: the
  stage draws every frame while one runs, and never under reduced motion.
- **Crash barriers** (`guardsOf()`, `guardSolids()`, `GUARD` in
  maproads.ts): down both sides of every raised motorway, ramp and slip
  road, solid to a car, open only where roads join; the stage draws them
  and stagedrive.ts adds their solids. Nothing drives off a raised freeway
  (the owner's call): a new raised road of those kinds gets them by itself.
- **A slip road's mouth flares** (`FLARE`, `halfAt(line, d, side)` in
  maproads.ts, from the line's `mouth`: where it clears the road it joins,
  and each side's share of the flare, so a slip that peels off at a slant
  fills the inside of the bend and never pokes out behind): what a road's
  width is at a point is `Surface.half`, never `STREET_WIDTH` alone, and
  `nearestAlong()` says which side of the line a point is on.
- **Looking at every junction**: the audit's contact sheets come from
  `?shots` and `__stage.look()` (a list of every junction from
  `roadsOf().junctions`, a top-down close-up of each, twelve to a sheet).
  Do it again after a change to how junctions are cut or drawn.
- **Flat pieces on a road follow the road** (`onRoad()` in `drawRoads()`):
  corner fans, their short pavement pieces, bends, stop lines and
  crossings take the road line's height at each of their points. Never lay
  one at a single height: half the west side is on a hill.
- **A slip road** is a street of kind `slip` (one wide lane, no pavement): a
  ramp off a deck down to a ground road, or off a ground road into a
  channel. Port Meridian's are `SLIPS` in its map, laid after the grown
  streets; move or add one only where it passes over nothing while it's
  low (tests/meridian.test.ts holds that).
- **A railway** is a street of kind `rail` (never driven: `roadsOf().at()`
  leaves it out; it rides `RAIL_OVER` above its level, over the sky roads)
  with `station` places on it. **Parks and plazas** are `zones`.
- **A city's landmarks** (Port Meridian's Phase 4) are designed, not
  grown: their sizes and what a car runs into are `maplandmarks.ts`
  (DOM-free, `tests/maplandmarks.test.ts`: `LANDMARKS` by place id,
  `placeSolids()`; today `SPIRE`, Meridian Spire, and the two roundabouts'
  monuments, `NEEDLE` and `LANTERN`; one with `forecourt` fills its
  roundabout itself, the others stand on the island the stage paves), their drawing the city's
  own chunk (`meridian3d.ts`, fetched by the stage when a place has a
  landmark; one without is the plain stand-in shaft). A tower's windows are
  one small emissive texture repeated (`windowsTex()`: most panes dark), so
  it glows as many small lights, within the bloom's rule: never a lit slab,
  and long lit lines are thin and dim (`neon(colour, 1, about 1.1)`).
- **A night city's look** (the stage, `SKIES.night`): a teal `FogExp2`
  haze, a sky dome from the haze's colour to near black, lit things at
  their night strength (`updateLights(1, 0)`), and the street lamps
  (`lampsOf()` in maproads.ts: at the kerbs of motorways, avenues and
  streets; `drawLamps()`: a post, an arm, a small lit head, and one mesh of
  additive pools stretched along the road for the wet look, in the FX
  layer). A city with districts is drawn without the tile grid.
- **Glow** on the stage's bar sets the bloom's strength (`GLOWS`), kept in
  `STAGE_KEY` (`degen-city-stage-v1`, in `BACKUP_KEYS`).
- **`?shots`** on a map city's address gives the review shots a camera
  (`__stage.look(x, y, z, tx, ty, tz)`).
- **Lanes and junctions** (R2) are rules too, in `maproads.ts`:
  `laneLines(kind)` (what's painted along a road; drive on the right) and
  `junctionKit(roads)` (each junction's rounded kerb `Corner`s, `Stop`
  lines: who gives way, and `Signal`s: traffic lights where two avenues
  meet on the ground). Lamps stand `LAMP_CLEAR` from a junction. `roadsOf().at(x, z, pad)` takes a pad, for what's
  within that of a road's edge. The stage's `drawRoads()` cuts a pavement
  back where another road's carriageway passes at its height (`refine()`
  draws the line in short pieces near junctions), fills the corners, paints
  the stop lines, crossings and lanes, and builds a roundabout's island.
  Change who gives way or how a corner's rounded in the rules, never in the
  drawing.
- **The stage draws the roads from those rules** (`drawRoads()`, the
  `roads` batch, built with `lift: false`, each at its own heights): the
  carriageway (`band()`), pavements `KERB_H` up, markings between the
  junctions, and where a road is in the air (over `AIR`, or over a
  channel's cut or water) its slab's edge, barriers (`wall()`) and piers
  down to the cut ground. A channel is its concrete floor in its cut. What
  runs under the ground is a tube: its floor, walls, a roof `TUNNEL_H` up
  and a lit strip along it.
  Districts are tinted land (`DISTRICT_COVER`), a landmark a tall stand-in
  shaft, a jump a lit bar. A night city's light is `SKIES.night`. The land
  past the wall is four strips round the level, never a sheet under it.
- **Not yet** (the plan's later phases): zones and places in the creator, real
  roads and blocks, zones filled from the building kits, walking and
  driving, traffic and crowds, the sky, flights from the airport and the
  save keeping which city Degen is in.
- **Vercel** (the owner's call, 2026-11-27): this work is tested on a Vercel
  preview of its branch only. `vercel.json`'s `git.deploymentEnabled` is off
  for every branch (`**`) and on for that one branch by name, so `main`
  never deploys there. When the work moves to another branch, change the
  name there; when the testing's done, take it out.

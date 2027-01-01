# Northgate Air Base

Part of the project guide (`CLAUDE.md` is its index); keep it up to date when what it describes changes. The plans,
with the owner's answers and every phase, are `docs/military-plan.md` (the base as first built, across the whole
north; its map `docs/military-map.png`) and `docs/airbase-shrink-plan.md` (the base made smaller, 2026-12-03; its
map `docs/airbase-shrink-map.png`, redrawn by `npm run airbasemap`).

- **Northgate Air Base** (the owner's call, 2026-11: a large military base and airfield; made up; nothing threatening:
  no weapons on show, nothing attacks you, a guarded gate). It ran the whole north, from the west wall to Crestmont's
  hills, till **the owner's call of 2026-12-03: the north-west only**. Its line was pulled back to just past its
  runway's east end (about x -45), it has one gate (in its east side), the wall's gate moved west along the wall, the
  HQ, the parade ground, the mess hall and the motor pool were re-laid beside the barracks, and the gym, the medical
  centre, the heliport, the radar, the service gate and the old parade avenue went. The land it gave back (east of the
  line to x 285) is bare: nothing planted or built there; don't build on it but on the owner's word. The first plan's
  Phases 0-6 are built (Phase 6 made the fence a large concrete wall, with a stair up the visitors' centre to see over
  it).
- **`airbase.ts`** (DOM-free, on `DOM_FREE`, the boot's; tested in `tests/airbase.test.ts`): the plan's lines in fixed
  world numbers, but where the base meets the wall (worked out from `WALL_INNER`, `FLOODS` and `CAMERAS`, so it holds
  under `npm run test:wide`).
  - `FENCE`: the fence's closed line, clockwise from the south-west corner (-730, -330), wandering (no run square to
    the axes but the wall gate's yard's three), 44 or more north of where the stadium stood (removed 2026-11-22), its
    south-east corner at (-52, -306) by the visitors' centre, its east side wandering north about x -38 to -50 (past
    the east approach lights, which reach x -60; some 40 west of `ns0-n`), with grass to the wall's foot all round but
    at the yard; `inAirbase()` (even-odd), `AIRBASE_RECT`, `AIRBASE_LAND` (the line with the visitors' centre and both drives: what `KEEPS` and the `airbase-camp` chunk's land read), `southFenceZ()`, `eastFenceX()`, `fromFence()`. `FENCE_RUNS` is its straight runs, without the yard's face along the wall (the wall closes it),
    broken at the gates' piers. Since Phase 6 a concrete wall stands on the line (it keeps the fence's names):
    `FENCE_H` 4.5 (over a truck), `FENCE_T` 0.3 (its precast panels), `WALL_PANEL` (3, a post between each),
    `WALL_CAP`; `runBoxes()` makes a run boxes as thick as the wall (Lot 9's way).
  - `GATES`: one, the main gate, in the fence's east side at z -404 (x where the line crosses it, about -42.6),
    facing east (`ry` a quarter turn), shut (a box across its opening at the wall's height, its steel sliding gate), a
    pier either side (`piersOf()`, `PIER`, `PIER_H`: the wall meets them). A gate is written in its own frame
    (`gatePt(g, a, d)`: `a` along its opening, `d` out of the base; `inGate()` back), so the guardhouse inside
    (`guardhouseOf()`), the barrier down outside (`barrierOf()`, `BARRIER_Y`), the name's wall and the lamp turn with
    it. `APRON_OUT` is how far out its apron runs; `GATE_DRIVE` is its drive on east to `ns0-n`'s edge (the base's own,
    as the visitors' is; ruralfence.ts `DRIVES` opens the road's fence for it). `GATE_ROAD_ENDS` is empty: no country
    road ends at a gate any more (rural.ts keeps its `gated` way of ending one).
  - `VISITORS` (the car park, x -90 to -20, z -298 to -262), `VISITORS_DRIVE` (its drive across to `ns0-n`), `VISITOR_CENTRE` (on the car park's north edge, `VISITOR_CENTRE_H` 6.2 since Phase 6: its roof's
    terrace over the wall's top), `VISITOR_SPAWN` (Walk in: in the car park, facing the door). **Its stair** (Phase 6,
    the owner's call: one you climb): `VISITOR_STAIR` (a straight flight up its west face, its floor `stairY()`, under
    40 degrees), `VISITOR_LANDING` (level with the roof at its north-west corner) and `VISITOR_TERRACE` (the roof inside
    its rail): `visitorsFloorAt()` is groundheight.ts's `visitors` layer, `visitorsUp()` / `visitorsWall()` walk.ts's
    rails up there (Endswood's sky network's way: off the shapes is a rail); the flight past its first steps and the
    landing solid from the ground (nobody walks under them). None of the visitors' area moved when the base was made
    smaller: it stands just outside the new south-east corner, 100 south of the gate. `SIGN_WALL`: the base's name on a
    low wall outside the main gate, north of the way in, facing east.
  - `AVENUE` (half `AVENUE_HALF`, 5): in from the main gate's apron, west along z -404 (north of the HQ and the
    barracks) to x -150, then bending north-west to the apron's east side (-200, -470). `WALL_ROAD` (half `ROAD_HALF`,
    3.5): north off the avenue at x -79.5, across the approach lights' line between two of them (they stand at x -87
    and -72), to z -700, bending to the wall gate's own line at z -718 and up its yard to it. `WALL_GATE`: in the gap between two of the wall's floodlights with no
    camera in it, nearest x -106 (on the site's own world x -121 to -91, between the floodlights at -124 and -88), 12
    deep; the yard 21 either side. The wall stays solid.
  - `KEPT`: the lots kept clear (the airfield, the fuel farm, the parade ground, the HQ, the barracks, the mess hall,
    the motor pool, the range), all inside the fence.
  - `airbaseKeep()`: the land kept clear of trees (`KEEPS`, landuse.ts, `since`): the fence's line (`FENCE_CLEAR`), the
    gate and its drive, the avenue, the wall road, the service road, the visitors' area and the kept lots. The rest keeps its woods (they cleared none of the woods'
    trees: the woods test's count holds).
  - `AIRBASE_SOLIDS` (in `SOLIDS`, excused from the slab and grid checks in `tests/solids.test.ts`: airbase.test.ts holds
    them off every road there is): the wall, the shut gates and their piers, the guardhouses, the barriers' posts, the
    visitors' centre and its stair, and the sign wall.
  - `AIRBASE_LAMPS` (the city's own lamps, `addLamp()` in index.ts, in `tests/lampfacing.test.ts`): along the inside of
    the south fence every `FENCE_LAMP_GAP` (90) reaching to it, one outside the gate, three round the car park. The
    town's post (`lampStyle()` unchanged).
- **The country roads** (rural.ts): `ns0-n` and `ns3-n` run north to their own turning loops again (z -660 on the
  site's world), as before the base: nothing's in `GATE_ROAD_ENDS`. ruralfence.ts breaks a road's fence where a drive
  crosses it (`DRIVES`: the visitors' and the gate's, both on `ns0-n`). (rural.ts and ruralfence.ts keep their way of
  ending a road at a gate, `gated`: nothing uses it now.)
- **Its ground** (ground.ts `INFLUENCES`): mown lawn inside the fence and 6 past it (`airbase`), worn round the car park.
- **The drawing, `airbase3d.ts`** (its chunk `airbase-camp` in `LAZY_DISTRICTS`, over the fence's box to the car park;
  tested in `tests/airbase3d.test.ts`), as sites:
  - the wall (Phase 6; the sites `airbase wall <run> <piece>`), 30 a site: the precast slab, its darker footing and its
    capping, a post at each end; near only (not on phones) the panels' posts every `WALL_PANEL`, the coiled razor wire
    along the capping and the lights on its top facing out (airbasedress.ts `WALL_LIGHTS`, every `WALL_LIGHT_GAP`,
    each in the middle of its panel, clear of the joints); their washes down its outer face and a pool on the grass at
    its foot at night are one additive mesh in the FX layer (`wallWash()`, on the main thread, not on phones; the
    city's wall's floodlights' way), the gates' piers' lamps' (`PIER_LIGHTS`) in it too;
  - the gate (`gate()` draws it in its own frame, its opening along x and out +z, through a batch that turns each
    piece into place by the gate's `ry`): its piers (near only a lamp on each facing out), its shut steel sliding gate
    on its track (its ribs on both faces at every distance, every 1.2 on phones, and a rail across its middle: the loop's H36), the barrier in red and white, the guardhouse (a band of windows, a door, its
    roof), the apron out to `APRON_OUT` and on in; its drive to the road a site of its own (`airbase gate drive`);
  - the avenue's and the wall road's asphalt, their edges lined, 40 a site (`airbase avenue <n>`, `airbase wall road
    <n>`; each run at its own height, a few millimetres off the next, its ends mitred at the bends, `roadPiece()`,
    so the runs and their edge lines meet clean, as the service road's do; the avenue's last run laps the apron's slab; not in the street plan: no traffic but the base's jeep);
  - the visitors' car park, its kerb, bays and drive, and the centre (concrete, glass to the car park on two floors,
    its name over the upper band, the terrace's rail near only, but on phones, which draw no near detail, always), its stair (a step a box from the ground, the flight's
    rail always) and its landing on a column;
  - the base's name on its wall (on its east face). The signs are one atlas (`canvasTex()`, baked): the base's name
    and the visitors' centre's.
- **The place**: `northgate` (src/lib/city.ts `SpotId`, places.ts `PLACES`, live.ts `LIVE_PLACES`, livelines.ts), its
  pin over the visitors' centre (index.ts `pickSpot`), its panel in CityMap.astro (kicker 51, coming soon, Walk in). A
  taxi there gets the far places' 18 s (tests/travel.test.ts).
- **The world map** (worldmap.ts) draws its wall (a heavier line than a fence's), the avenue, the wall road, the
  service road, the gate's drive, the car park, the centre and the guardhouse.
- **The views**: `BENCH_VIEWS` has `north-road` (`north-stadium` till the stadium went, 2026-11-22), `airbase-overview`, `airbase-gate` (from the gate's drive, looking west at the gate, since the base was made smaller) and `airbase-runway` since
  Phase 0; each phase is measured against them (the plan's baseline and allowances).
- **The airfield (Phase 2)**, in `airbase.ts`: `RUNWAY` (x -620 to -120 at z -540, half 6), `APPROACH`, `TAXIWAY`
  and its `CONNECTORS`, `NORTH_TAXI` and its `NORTH_LINKS`, `SHELTER` / `SHELTERS` (nine, in threes, their doors south
  on stubs), `APRON`, `HANGARS` (`HANGAR_H` 11, `OPEN_HANGAR` the middle one), `TOWER` (`TOWER_TOP` 11.6,
  `TOWER_BASE`, `TOWER_SHAFT`), `FIRE_STATION` (`FIRE_H`), `FUEL_FARM` (`FUEL_TANKS`, `BUND_H`), `PARKED` (the aircraft: kind, livery, x, z,
  yaw), `APRON_VEHICLES`, `WINDSOCK`, `AIRFIELD_RECT` (the chunk's land, east to x -40: past the approach lights) and
  `AIRFIELD_SOLIDS` (the buildings, in `SOLIDS`). `airbaseKeep()` keeps trees off the approach lights past the runway's
  east end too. None of it moved when the base was made smaller (the apron's own road from the old avenue went: the
  new avenue reaches the apron's east side itself). Tested in `tests/airbase.test.ts`.
- **The airfield drawn, `airbasefield3d.ts`** (its chunk `airbase-field`; tested in `tests/airbase3d.test.ts`): strips
  30 across (`airbase field <x>`): the runway (shoulders, edge lines, dashes, threshold and touchdown bars: no numbers;
  edge lights white, the ends' green and red, `light()`, 0.45 a side on phones (still every 60 there, 30 elsewhere) so the line shows
  from afar by night: the loop's H38), the approach lights, the taxiways (yellow centre lines, blue
  edge lights near only), the apron (concrete, joints; its markings since H7: a yellow taxi lane along it, a yellow
  lead-in to each hangar's doors and a white stop bar short of them) and its road, in the airport's colours and kit (`airportkit.ts`).
  A site each for the hangars (a shut one a block; the open one a shell, dark inside, the doors stacked at its ends), the
  tower (its base's window bands all round and plant on its roof at every distance: the loop's J18), the fire station
  (a window band round its sides and back, its roof a membrane with a rooflight strip and two plant units, J18), the
  fuel farm, the shelters in their threes (a flattened half-cylinder, doors south, a dark concrete rim round the doors' arch; near,
  on phones too since the loop's H53, its ribs, and an exhaust louvre and a way out in its back wall;
  near, the ribs between its cast sections every 4 down its length: H7) and the
  apron's kit (the tug, the bowser, the windsock). On the main thread only (`register()` with a scene), the parked
  aircraft: `createFleet()` per kind (aircraft.ts), the titles' meshes hidden, set once (parked, nothing turns).
- **The base itself (Phase 3; re-laid 2026-12-03)**, in `airbase.ts`: `PARADE` (x -102 to -58, z -362 to -324, east
  of the barracks, inside the gate), `FLAGPOLES` (`FLAG_H`), `MONUMENT`, `HQ` (x -102 to -58, z -394 to -370, facing
  the parade ground, its back to the avenue; `HQ_H`), `BARRACKS` (twelve, where they always stood; `BARRACKS_H`),
  `SERVICES` (the mess hall only, west of the barracks: id, rect, height), `MOTOR_POOL` (x -420 to -335), `MOTOR_SHED`,
  `SERVICE_ROAD` (from the avenue's bend round the north of the barracks to the yard's east side), `WATER_TOWER` (its
  top 12.1), `RANGE`, `BERM`, `RANGE_HOUSE`, `RANGE_LANES` (scenery: no targets),
  `GATEHOUSE_H` (the wall gate's), `WATCHTOWERS` (every `TOWER_GAP` round the fence, 6 inside it, clear of the gate and
  the yard), `AVENUE_LAMPS` (both sides of the avenue's straight every `AVENUE_LAMP_GAP`, added to the city's lamps in
  index.ts) and `BASE_SOLIDS` (in `SOLIDS`). `airbaseKeep()` keeps trees off the water tower and the watchtowers too.
- **Drawn** in `airbase3d.ts` (the camp chunk), a site each (the barracks a row a site): the parade ground's paving,
  kerb, flags (magenta and cyan, the city's) and monument; flat-roofed blocks (`building()`: walls, parapet, a window
  band a storey, a door south, a canopy near only; on the full tier its roof's membrane, a paler field inside the darker cap at its edge, and its two units at every distance, so the roofs read from the air, the improvement loop's H20; the parade ground's border and saluting lines likewise, its ranks' markers near) for the HQ (its portico), the barracks, the mess hall and the
  range house; the motor pool's yard, shed, trucks and service road; the water tower; the range's lanes and berm; the watchtowers (legs, cabin, roof,
  searchlight); the gatehouse with its blast doors and hazard band (near only).
- **Its life, night and sound (Phase 4)**:
  - **At night** (airbase.ts): `APRON_MASTS` (three floodlight masts between the hangars, `MAST_H` 10.5, drawn in the
    airfield's chunk) and `BASE_POOLS` (their pools, added at the boot in index.ts, as the airport's); the watchtowers'
    searchlights (airbase3d.ts `searchlights()`: one instanced additive beam each, down to the ground, sweeping `SWEEP`
    either side of `searchRest()`, in towards the base, at night only; still under reduced motion: the Strip's way).
  - **Its people** (`airbaselife.ts`, DOM-free, on `DOM_FREE`, tested in `tests/airbaselife.test.ts`; the camp's chunk
    hands them to the crowd, life.ts `addPeople()`, every other one on phones): `BASE_IDLE` (pairs chatting, a queue at the
    mess, people at the motor pool; never acting `guard`: that's the crowd's bouncers; no sentries at
    the gates since Phase 4's trim), `BASE_MOVERS` (the drill squad's column round `DRILL_LOOP`, walkers round `ROW_LOOPS`, the
    patrols on `BEATS` along the south fence (x -560 to -300 and -260 to -75, between its watchtowers), `beatAt()`: back and forth, never stopping or chasing). Their look is
    crowdlook.ts `STYLES.airbase` (`districtAt()` inside the fence).
  - **Its vehicles** (`airbaselife.ts` `BASE_VEHICLES`, `vehicleAt()`, `loopPoint()`): a jeep in from the gate along
    the avenue on its right, round its bend to the apron and back (the motor pool's moving truck trimmed in Phase 4); the city's own off-road
    model (cars.ts `carGeometry`), its paint olive in its vertex colours merged with its detail into one mesh, drawn and
    moved by airbase3d.ts `vehicles()` as the Docks' truck (still under reduced motion).
  - **Its flying** (`airbaseflights.ts`, DOM-free, the airfield's chunk's only, tested in `tests/airbaseflights.test.ts`):
    `TRAINER` (circuits: off east from the runway's west end, a turn north over the bare land east of the base, landing
    west from the east over the base's east wall, back to `TRAINER_HOLD`), built with airfield.ts's own `flight()` /
    `fly()` / `w()`; `BASE_FLIGHTS` (the trainer only: the helicopter's round went with the heliport; not in `FLIGHTS`:
    the airport's tests are the airport's). It flies as one more instance of the base's parked props
    (airbasefield3d.ts: no more draw calls), on the clock near the field, at its stand under reduced motion. Tested
    over the base and the bare land east of it (west of the hills, low only inside the fence), clear of the airport's
    flights, the parked aircraft and over everything built.
  - **Its sound** (ambience.ts `airbase`, sound.ts): far engines across the field (two low saws through a low-pass,
    swelling slowly), off till the visitor turns sound on.
- **The review views** (Phase 5): `airbase-gate`, `airbase-runway`, `airbase-overview` in `BLEND_VIEWS` (blendviews.ts),
  as in `BENCH_VIEWS` since Phase 0; their shots in `docs/blend-shots/airbase-phase5/`.

## The dressing (docs/airbase-shrink-plan.md Phase 4, 2026-12-04)

Drawing only, in the sites that were there (but for `airbase camp paths`); nothing solid, the fine detail near only
(`b.detail`) and left off phones.

- **The gate** (`gate()`): the apron's centre dashes, three bollards a side outside, the guardhouse's paved pad.
  **The drive** (`gateDrive()`): a kerb each side (every tier), centre dashes and the give-way line at the road.
  **The name wall** (`nameWall()`): a brick planter and its hedge (`PLANT.hedge`).
- **The parade ground** (`parade()`): its fourth kerb, the paving through to the HQ's portico, the painted drill
  lines. **The HQ** (`hq()`): hedges either side of the portico, a back door, its path to the avenue (its site
  reaches to the avenue's edge for it).
- **The camp's paths**: each barracks row's footpath in the row's own site (`PATH_OUT`); `campPaths()` (the site
  `airbase camp paths`) is the spine at `SPINE_X` north to the service road and the path west to the mess hall,
  both a few millimetres under the rows' paths they cross. The mess hall's terrace and tables are `services()`'s;
  the motor pool's bays and drums `motorPool()`'s.
- **The roads**: `roadPiece()` takes `{ dashes, lineFrom }`: centre dashes (near only, counted from the run's start
  so the pieces agree) and where its edge lines begin (the service road's start past the avenue's asphalt). The
  wall road's stop line is in its first piece. `ROAD_LAMPS` (airbase.ts, the boot's; added in index.ts with the
  avenue's): down the wall road's east side every `ROAD_LAMP_GAP`, none within `RUNWAY_CLEAR` of the runway's line,
  and one by the drive.
- **The east wall's edge**: `wall()`'s `track` (the patrol's worn track `TRACK_IN` inside the east side's runs,
  each run's at its own height; the runs' sites reach in to take it). Outside, ground.ts `INFLUENCES`
  `airbase-east`: a band of meadow that wanders 13 to 19 out, measured by `eastOfFence()` between `EAST_SPAN`'s
  ends, fading to nothing at the wall and at the side's ends (the ground test's "no step").

## The second polish (docs/airbase-shrink-plan.md Phase 5, 2026-12-04)

- **Trees**: `BASE_TREES` (airbase.ts, the boot's; index.ts adds them with `addTree()`, broadleaf, on the open
  ground): the test keeps them inside the wall, 2 clear of every solid, off the roads, the paved lots and the lamps.
- **The gate's canopy**: `CANOPY`, `canopyPostsOf()` (its four posts, in `AIRBASE_SOLIDS`), drawn in `gate()` on
  every tier, its strip lights near only; its pool of light is in `DOOR_POOLS` (below). The gate's
  lamp stands out past it. The name wall's two flags are `NAME_FLAGS` at `NAME_FLAG_H` (6.5: the drawing's test
  holds everything at the gate under the visitors' centre's rail).
- **The buildings**: `building()`'s near detail (the foot course, the door's step, the end walls' windows, the
  drainpipes, the roof units); `hq()`'s stair head, mast, steps, bins and noticeboard; `barracks()`'s second canopy,
  bin and `bench()`; `services()`'s awning, bike rack and bin; `motorPool()`'s shed posts and strip light.
- **The parked jeeps**: `PARKED_JEEPS` behind the HQ (in `BASE_SOLIDS`, `JEEP_H`), drawn by `hq()` on every tier.
- **People**: seven more in `BASE_IDLE` (airbaselife.ts), every other left off phones as the rest.

## The camp lit (docs/airbase-shrink-plan.md Phase 6, 2026-12-04)

- `CAMP_LAMPS` (airbase.ts, the boot's; index.ts adds them with the base's other lamps): the city's lamp standards
  up the spine path at each barracks row, at the front row's gaps, the back rows' ends, the mess hall's terrace, the
  motor pool's south edge and the parade ground's east side. Pools of light at the HQ's portico, the mess hall's door
  and the motor shed's front (in `DOOR_POOLS`, below). A lamp keeps clear of the solids, the paved
  lots, the avenue, the trees and the other lamps (airbase.test.ts).

## The polish loop (docs/airbase-shrink-plan.md Phase 7, 2026-12-05)

- **The airfield** (airbasefield3d.ts): `runway()` adds the aiming-point bars (clipped to the strip with `line()`) and
  the threshold's green row; `edgeLine()` the taxiways' broken edge lines; `hold()` a runway hold on each connector and
  link (its sign near only, within 2.5 high like the rest of a strip); `apron()` the stands of `PARKED` and the fire
  station's keep-clear box. Lit materials: `CAB` (the tower's cab), `HALL_GLASS` (the hangars', the tower base's and the
  fire station's windows), `HALL_FLOOR` (the open hangar's floor). `FIRE_TOWER`, `FIRE_TOWER_H`, `PUMP_HOUSE`, `PUMP_H`
  are airbasedress.ts's (the chunk's): their solids, `FIELD_SOLIDS`, join the grids through `addSolids()` as
  airbasefield3d.ts comes in, as Crestmont's do.
- **The visitors' centre**: airbasedress.ts `VISITOR_FORECOURT`, `VISITOR_BAY_ROWS`, `VISITOR_ISLANDS`,
  `VISITOR_CARS` and their solids `VISITOR_CAR_SOLIDS` (drawn on the main thread by `parkedCars()` in airbase3d.ts
  `register()`, the solids joining with `addSolids()` there); airbase.ts `VISITOR_TREES`, written out (index.ts adds
  them with the base's trees; the test holds one on each island). `carPark()` draws the forecourt and islands, `centre()`
  the canopy, lit glass (`CENTRE_GLASS`) and, near only, the forecourt's and the terrace's furniture (under the visitors'
  site's height cap, `VISITOR_CENTRE_H` + 1.2). `bench()` takes a height.
- **The range, watchtowers and wall gate** (airbase3d.ts `range()`, `watchtower()`, `gatehouse()`), and `WINDOWS`, the
  camp's lit window glass (`bands()`, `building()`'s end walls, the guardhouse, the watchtowers' cabins). The range
  house's and the wall gate's pools are in `DOOR_POOLS`.
- **The lit glass is steady neon** (the speed round, 2026-12-06): `WINDOWS`, `CENTRE_GLASS` (airbase3d.ts), `CAB` and
  `HALL_GLASS` (airbasefield3d.ts) are `neon(GLASS_LIT, 0.06, night)`: a warm white scaled near black by day (dark
  glass) and to a glow at night. A Batch's steady neon is one draw with its lamps' (kit.ts `neonAllMat()`), so the
  glass costs a site no draw of its own where it has a lamp: the base's phone draws 205 to 196 (desktop 467 to 455).
  `HALL_FLOOR` stays a lit toon. airbase3d.test.ts holds the phone draws per site and the glass warm and lit at night.
- **`DOOR_POOLS`** (airbase.ts, the boot's; index.ts adds them with `addPool()`): every pool of light at a door or
  under a canopy, other than the apron masts' `BASE_POOLS`: the gate's canopy, the camp's doors, the airfield's, the
  visitors' centre's door and each shelter's stub. Written out as plain numbers to keep the boot's code under its
  budget; airbase.test.ts holds each where it was worked out from what it lights, so a building that moves fails it.
- **What's out of the boot** (the loop kept the boot's code at its 775 KB budget, unraised): the car park's cars and
  the field's two new buildings are the chunks' data, their solids joined as the chunks come in (above).
- **The review shots' night** (index.ts's frame loop): a frame's time step never runs backwards. Headless Chromium's
  clock can step back many seconds, which ran the sky's easing (`hourSmooth`) towards day and lit a night shot as
  day; a real browser's clock never does, but the clamp is free.
- Tested in airbase.test.ts (the hose tower and pump house, the cars in their bays clear of everything, the pools
  pinned to what they light) and by airbase3d.test.ts's site bounds and heights.

## The aircraft upgraded (docs/airbase-aircraft-plan.md, 2026-12-11)

- **The base's own models** (`milcraft.ts`, built with `aircraftkit.ts`, the kit `aircraft.ts` shares): the
  `transport`, `trainer`, `utility` (helicopter) and `fighter`, made-up and unarmed, in the base's greys (`baseGrey()`,
  airframe.ts); `aircraftModel()` builds them on first use. Their wings, tails and gear are airframe.ts's tables
  (`PANELS`, `SURFACES`, `FAIRINGS`, `LEGS`). `PARKED` (airbasedress.ts) stands them: the transports on the apron, the
  trainers and helicopters in rows, a fighter in the open hangar, three on the shelters' stubs. One fleet a kind
  (airbasefield3d.ts), the base's flights flying as more instances (`FLIES_AS`).
- **Lit at night**: every light carries its own `lit` attribute (aircraftkit.ts `Parts.add()`), the cockpits' glass
  `COCKPIT_LIT` (dark by day, glowing at night).
- **The ground kit**: `groundKit()` in airbasefield3d.ts, the `airbase ground kit` site (not on phones): chocks
  (`MAINS`), steps, intake covers, power carts.
- **Tanks and ATVs**: `TANK`, `ATV`, `PARKED_TANKS`, `PARKED_ATVS` (airbase.ts) by the motor pool, drawn since the
  break-in (below) by airbase3d.ts `loans()`; one tank
  drives the motor pool's loop (`BASE_TANKS`, airbaselife.ts). The tanks' barrels are the owner's exception to the
  military plan's rules: never firing, never aimed.
- **The base's hangar flown from**: the open hangar is walked into (`BASE_HANGAR_SHELL` its solids, the doors a gap;
  `BASE_HANGAR_ROOF` a ceiling for flying); its door `BASE_HANGAR_DOOR` opens the hangar menu with the base's two
  (`AIRCRAFT_AT('northgate')`: the Arcwing and the Rotorhound), standing at `BASE_HANGAR_SPOT`. The Northgate panel's
  **Hangar** button walks you in at `BASE_HANGAR_SPAWN`. The detail of flying is `airport.md`.

## The break-in (docs/airbase-breakin-plan.md, 2026-12-17)

- **The crack**: `BREACH` (airbase.ts) in the south fence at x -690, `half` 3.2 either side: `FENCE_RUNS` leaves the
  gap, so the fence's solids stop either side and it's open on foot and wide enough for a tank. Drawn by airbase3d.ts
  `breach()` in the `airbase breach` site: torn stubs (their rebar near only), a fallen panel outside, rubble, an
  earth path through.
- **Joyrides only**: nothing's saved. Take one, ride it anywhere; get out and it's back where it stood
  (airbaseloans.ts `taken`, `setTaken()`, `onTaken()`), its spot empty meanwhile.
- **Ground**: `LOANS` (airbaseloans.ts): the tanks and ATVs by the motor pool, the jeeps (the Mud Buster: army green, in camouflage, midnight black) in the HQ's three bays, six army
  trucks in the motor pool's yard. Parked they're soft (`loanCircles()`), not solid. Drawn by airbase3d.ts `loans()`:
  an instanced mesh a kind and material, a taken one at scale 0; the jeeps and trucks are traffic's `offroad` and
  `truck` models. drive.ts takes one (`nearestLoan()`, `takeLoan()`, `giveBack()`), with `LOAN_DRIVE`'s handling (the
  ATV the Dune Mule's); the prompt is `drive.nearLabel()` (Take the tank / ATV / Mud Buster / truck). A Mud Buster taken is the whole car, as your own is (its doors, its
  inside, him at its wheel, `createCar()` with `own`); parked, the camouflaged one is an instanced mesh of its own
  (`camoPaint()`), and the jeep driving round takes the new shape once its file's in (`fresh()`).
- **Air**: `AIR_LOANS` (airbaseloans.ts): the three fighters on the shelters' stubs and the two utility helicopters on
  the apron (not the open hangar's fighter), flown as the Arcwing and the Rotorhound (fly.ts `takeOut()`,
  `giveBack()`, the prompt `fly.label`: Take the jet / Take the helicopter). Your own aircraft stays where it stood.
  The base's fleets hide a taken one (aircraft.ts `FleetPose.hidden`, airbasefield3d.ts), and its spheres drop out of
  `PARKED_HULLS`.

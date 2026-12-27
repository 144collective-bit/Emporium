# Larkhill

Part of the project guide (`CLAUDE.md` is its index). Keep it up to date
when what it describes changes.

- **Larkhill** (the owner's name, `LARKHILL_NAME`; the hospital and
  university quarter on the north bank east of Crestmont, between the four
  country roads; scenery first), planned in `docs/campus-plan.md` in seven
  phases, each with the owner's sign-off; keep it up to date. Phase 1 (the
  land and the streets) is built: `larkhill.ts` (DOM-free, tested in
  `tests/larkhill.test.ts`; fixed world numbers north of the river, well
  short of the country roads' turning loops, so nothing reads the edge).
- **The four roads** (`LARK_ROADS`: `ew0-e`, `ew1e-e`, `ew2e-e`, `ew3-e`)
  stay country roads in the street plan: their lines, joins, loops and
  traffic are untouched (nothing that exists moves). Along the quarter
  (`DRESSED`, x 484 to 684) they're dressed as town streets: on a side with
  one of Larkhill's blocks (`LARK_DRESS`) there's no verge, ditch or mud
  strip (rural3d.ts draws those over `undressed()` only), no fence and no
  field gate (`LARK_GAPS` in ruralfence.ts's `DRIVES`); a sidewalk and
  lanterns instead (the country roads' own verge lamps, `RURAL_LAMPS`,
  skip a dressed side). A clipped hedge (verges.ts, the `estates` edge)
  closes the blocks' ends, and the fences start past it. The top road's north side is dressed only along the
  hospital's block; the bottom road's south side is the river's bank and
  stays as it was.
- **The blocks** (`LARK_BLOCKS`, ref `larkhill`, pushed onto the plan after
  `ruralSplit()` as the golf course's streets are, so the country roads'
  joins don't move): three rows between the four roads, each in three by
  the two lanes (`lark-aw` to `lark-ce`), and the hospital's block
  (`lark-hospital`, `HOSPITAL`) north of the top road, east of the golf
  club's drive. Lawn inside a sidewalk until they're built on; each carries
  the `name` of what the plan puts there.
- **The lanes** (`LARK_LANES`: College Lane, Scholars' Lane): north to
  south between the rows, bending at each road. Walked and cycled, not
  driven: paved ground between the blocks (`LANE_PIECES`), bollards at each
  mouth (`BOLLARDS`), **not streets in the plan**, so no traffic turns off
  the country roads and the baked routes are as they were. Drawn as you
  approach by `larkhill3d.ts` (`LAZY_DISTRICTS` id `larkhill`).
- **The land**: `LARKHILL_RECT` is the built land's box; `inLarkhill()` is
  the rows and the hospital's block only. Larkhill Wood, the pines north of
  the top road either side of the hospital, is not in it and keeps its
  trees. Trees are kept off the built land (landuse.ts `KEEPS`), the ground
  is lawn (ground.ts `INFLUENCES`), its area is `larkhill` (areas.ts, the
  `estates` character; seams.ts `LAND`).
- **Lamps** (`LARK_LAMPS`): lanterns as Crestmont's (`lampStyle()`), every
  18 along the sidewalks, a side in turn, clear of the lanes' mouths, their
  arms out over the road (`tests/lampfacing.test.ts`).
- **Larkhill General** (Phase 2; `larkgeneral.ts`, DOM-free, tested in
  `tests/larkgeneral.test.ts`; drawn by `larkgeneral3d.ts`, registered
  from `larkhill3d.ts`, four sites): on the hospital's block. The podium
  (`PODIUM`, two storeys, glass at the ground) with the ward block on it
  (`WARD`, five floors of ribbon windows) and its teal lift core (`CORE`:
  the top, `GENERAL_TOP`, about 20, **the owner's one exception in
  Larkhill to the old roof's cap**; everything else here is under 12.5);
  the helipad (`HELIPAD`) and plant on the roof; the main entrance under
  its canopy in the middle of the south front (`ENTRANCE`), the emergency
  entrance under a deep red-edged canopy with three painted bays at the
  west end (`EMERGENCY`), the pharmacy's front at the east end
  (`PHARMACY`); the paved forecourt (`FORECOURT`) and the flower stall
  (`STALL`); the car park, three open decks and a stair tower, at the east
  end (`CAR_PARK`, solid all round: its inside isn't drawn); the patients'
  garden at the west end inside a clipped hedge with two gaps (`GARDEN`,
  `HEDGES`: paths, a round bed, benches, five trees). What's solid is
  `GENERAL_SOLIDS` (solids.ts); `GENERAL_DOORS` are where a visitor stands
  at the two ways in, for Phase 7's place. One sign atlas of fixed made-up
  copy (the name and EMERGENCY lit a little at night); the mark on the pad
  and the signs are words and an H, never a red cross. Fins, frames,
  columns, benches, flowers and the pad's lights are near only; phones
  leave out the finest.
- **The university's old stone** (Phase 3; `larkquads.ts`, DOM-free,
  tested in `tests/larkquads.test.ts`; drawn by `larkquads3d.ts`,
  registered from `larkhill3d.ts`, four sites). **A quad is a kit**:
  a `Quad` in `QUADS` (its outside, a range's depth, eaves and roof's
  rise, the sides it has, its gateways) gives its ranges (`ranges()`), the
  walls either side of each gateway (`pieces()`: what's solid) and its
  lawn (`lawn()`); `drawQuad()` draws any of them (honey stone, slate
  roofs, two rows of windows, chimneys, paths to each gateway). A gateway
  is a passage at the ground (`PASSAGE` high) with the range carrying on
  over it: every quad is walked through, never a dead end. The Old Quad
  (block `lark-bm`, four ranges, a gateway on every side) with the clock
  tower over its north gateway (`TOWER`: the tallest, `QUADS_TOP`, under
  the old roof's cap as everything here is) and a sundial on its lawn;
  the library east of it across a paved court (`LIBRARY`, `COURT`: a
  portico of six columns on the north front, `COLUMNS`, a copper dome on
  a drum); the great hall on `lark-be` (`HALL`: one tall roof, buttresses,
  a porch on its west end onto Scholars' Lane, a slim spire); the New Quad
  on `lark-ce` (three ranges, open to the river). `QUAD_SOLIDS` in
  solids.ts; `QUAD_DOORS` for Phase 7's places. Its own small sign atlas
  (carved boards of made-up names, the clock's face).
- **The rest of the campus** (Phase 4; `larkcampus.ts`, DOM-free, tested
  in `tests/larkcampus.test.ts`; drawn by `larkcampus3d.ts`, registered
  from `larkhill3d.ts`, eight sites; its helpers are `larkquads3d.ts`'s,
  exported). **Lark Row** on `lark-aw` (`ROW`; larkrow.ts `SHOPS`: ten painted
  shopfronts facing south onto the second road, each its own colour, name
  and height so the roof line steps; `kind` puts a café's tables or a
  bookshop's box of books out front; the names are fixed and made up,
  letters only). **The science block** on `lark-am` (`SCIENCE`: three
  floors of glass in a white frame, the observatory dome on its roof,
  `SCIENCE_TOP`), its glass link (`LINK`) and the round lecture theatre
  (`THEATRE`, solid as a square a little inside its wall). **The students'
  union** on `lark-ae` (`UNION`: brick and glass, its name lit) with its
  café terrace on the south side (`TERRACE`, `TERRACE_WALLS`: a low wall
  with a gap, tables under parasols). **The halls of residence** on
  `lark-cw` and `lark-cm` (`HALLS`, `HALL_KIT`, `porchRect()`: five brick
  houses of three storeys under slate roofs, named after birds, a porch
  and a name on the south side, ways through between them).
  `CAMPUS_SOLIDS` in solids.ts (the tables and chairs aren't solid);
  `CAMPUS_DOORS` for Phase 7's places. All under the old roof
  (`CAMPUS_TOP`).
- **The green and the river** (Phase 5; `larkgreen.ts`, DOM-free, tested
  in `tests/larkgreen.test.ts`; drawn by `larkgreen3d.ts`, registered
  from `larkhill3d.ts`; its helpers are `larkquads3d.ts`'s and
  `larkgeneral3d.ts`'s `tree()`). **The sports ground** on `lark-bw`
  (`TRACK`: two straights and two half circles, `onTrack()`; `PITCH`
  inside it; `PAVILION` at the east end, its veranda and
  `VERANDA_POSTS` to the west). **The botanic garden** north of the top
  road in a clearing of Larkhill Wood (`BOTANIC`: inside a clipped hedge,
  `BOTANIC_HEDGES`, a pond, beds, gravel `paths`, benches and trees;
  `GLASSHOUSE` and its taller bay), on the open ground (y 0), not a slab.
  Its south gate is `BOTANIC_GATE` in `larkhill.ts`, an entry of
  `LARK_DRESS`, so the top road's verge, ditch and fence open there
  (`GATE_PATH` from the kerb); its west gate leads to `WOOD_PATH`, a
  footpath through the wood that enters the hospital's block through the
  gap its verge hedge has at z -13.85 to -12.55 (`HEDGE_GAP`: if that
  hedge's gaps ever move, the test fails and the path moves with them).
  **The river walk** is the promenade the bank had (world.ts, z 68.2 to
  70.75), dressed: `WALK_BENCHES` at its back, `WALK_LANTERNS` (low
  lanterns drawn in the chunk, near only, not street lamps) at its front,
  `WALK_TREES` on the flat of the bank. **The boathouse** (`BOATHOUSE`)
  on the flat of the bank below the New Quad, its `SLIPWAY` down the bank,
  its `PONTOON` on the water more than 4 short of the nearest boats' lane,
  `RACKS` of shells east of it. **The street trees** (`STREET_TREES`):
  every 11 along each block's edge by a road, 1.1 inside the sidewalk,
  dropped wherever a wall, gateway, porch, forecourt, terrace, lane mouth
  or the track is near. `GREEN_SOLIDS` in solids.ts (the buildings, the
  hedge, the pond, the beds, the racks, every tree's trunk); `GREEN_KEEPS`
  in landuse.ts (the wood's trees keep off the garden, its paths and the
  boathouse) and a lawn influence in ground.ts; `GREEN_DOORS` for Phase
  7's places. All under the old roof (`GREEN_TOP`).
- **Its life** (Phase 6; `larklife.ts`, DOM-free, tested in
  `tests/larklife.test.ts`; `larklife3d.ts`, registered from
  `larkhill3d.ts`, which now takes `scene` and `tick`). The people are the
  city's crowd's (life.ts `addPeople()`: `LARK_IDLE` standing and sitting,
  `LARK_MOVERS` on loops and beats: `QUAD_LOOPS`, `LANE_BEATS`,
  `WALK_BEAT`, `GARDEN_BEAT`, `FORECOURT_BEAT`, `JOG_LOOP`; phones get one idle
  in three and the untrimmed movers; the crowd's reserve went to 590, 300 on
  phones, for them: `tests/spareslots.test.ts`). They dress by where they stand: crowdlook.ts `districtAt()`
  gives `hospital` on the hospital's block and `campus` over the rest of
  the quarter, the garden and the river walk (`STYLES.campus`,
  `STYLES.hospital`). **The riders** (`LARK_RIDERS`, `riderAt()`,
  `RIDE_LOOP`): two along the river walk, east down its middle and back
  along its water side inside the lanterns; their ids hold `cyclist` so
  they dress as riders; the bikes are one instanced mesh in the chunk,
  moved on the tick while the camera's near. The river walk is narrow, so
  its lines are fixed: benches at its back (z0 + 0.3), strollers at
  z0 + 0.9, riders at z0 + 1.4 and z0 + 1.85, lanterns at z1 - 0.3; the
  test holds them apart. **The rowers** are the river's: riverlife.ts
  `LARK_CREW` (in `riverMovers()`, so riverlife.test.ts checks it against
  the lanes, the banks and the tall ship), drawn by riverlife3d.ts with
  the town's eight's shell in maroon and navy. **The ambulances**
  (`AMBULANCES`, `AMBULANCE_SOLIDS`): two box vans from the city's parked
  cars in the outer emergency bays, the middle bay clear for the doors; a
  teal band and a steady light bar drawn on each; solid when the chunk
  loads (`addSolids()`). None drives: the roads carry the city's traffic,
  which a scripted vehicle can't see. **The lanterns** (`LANTERNS`): low
  ones in the quads, the court, by the library's steps and in the garden,
  drawn near only (larkgreen3d.ts `lantern()`), not street lamps. **The
  sound**: ambience.ts `campus` (the quarter's share: `HUMS.campus`, the
  park's birds at `CAMPUS_BIRDS`), the union's terrace in `cafe`, and
  `clock` (the tower's chime on the hour: sound.ts tolls it at a higher
  pitch and quicker than the two bells).
- **Its places** (Phase 7; `larkplaces.ts`, DOM-free, the boot's, tested in
  `tests/larkplaces.test.ts`): `LARK_PLACE_IDS` (`larkgeneral` Larkhill
  General, `larkuni` Larkhill University, `larkbotanic` The Botanic Garden,
  `larkboat` The Boathouse), each with its pick boxes, land and pin
  (`LARK_SPOTS`: index.ts hands them to `pickSpot()`), a door's prompt
  (`LARK_PLACE_DOORS`, in walk.ts `ALL_DOORS`: the main entrance, the clock
  tower's gateway from the road, the glasshouse's door, the boathouse's
  apron) and where you arrive (`LARK_SPAWNS`: the panels' Walk in,
  `data-lark-walkin`, and places.ts: each within the prompt's reach, 1.7,
  of its door; the boathouse's is on the river walk, since its apron is
  inside the river's band, and its prompt at the apron's corner by it). Their panels are
  CityMap.astro's templates (all "coming soon"), their live lines
  livelines.ts's, their district in the Map tab `larkhill` (maptab.ts).

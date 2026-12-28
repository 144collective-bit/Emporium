# Endswood Estate and the south of The Trenches

Part of the project guide (`CLAUDE.md` is its index); keep it up to date when what it describes changes.

- **The south re-laid** (the owner's calls, 2026-11-14, `docs/south-plan.md`): Endswood, "the Ends", and the land
  round it are being rebuilt as one place that grew: an old village (Aldwyn's Green) on winding lanes with the estate
  dropped into part of it, tall along the ring road, low to the hedged fields, the Circus the heart, Lot 9 shrunk to
  the south-east. Built a phase at a time with the owner's sign-off, **all six phases built and signed off
  (2026-11-20)**: the streets and the rolling ground (1), the estate's blocks and their sky network (2), Aldwyn's
  Green's terraces, St Aldwyn's, the High Road's places and the council rows (3), below ground: the Circus's plaza
  and subways, the underpasses and the tube with its five stations (4), exit 6A and its road in (5), and the life,
  night and sound (6). What's left over (the plan's last section): the city-wide far view on phones (its own plan),
  a grassed block's straight edge in the estate band, the platform benches' collisions, the ride bar naming a
  two-line trip's last stop.
- **The estate made brutalist** (the owner's ask, 2026-11-21, `docs/brutalist-plan.md`, for the owner's sign-off):
  the blocks re-dressed in raw grey concrete, separate service towers, the twins joined at the top under a hexagonal
  lookout, pipes and kit on the walls, grit at street level; then lobbies, a flat of Degen's own, a launderette and a
  corner shop under the deck, and the lookout as a rooftop hangout. Until it's built, the blocks below are as they are.
- **The street web** is `south.ts` (DOM-free, the boot's, tested in `tests/south.test.ts`), built on `streetfaces.ts`
  (DOM-free: `smooth()` lines through control points, `node()` putting a shared point wherever lines meet or cross,
  `faces()` tracing the blocks between them, Sunridge's way made general). In it:
  - **The Circus** (`CIRCUS`, at (-82, 418), one way round, `CIRCUS_STREET`) and its five spokes: the High Road
    (`HIGH_ROAD`) west to Degen's gates, Underhill Lane (`UNDERHILL`) north to the tunnel's mouth, Church Road
    (`CHURCH_ROAD`) over the village's hill and on west to the fields, Southfold Lane (`SOUTHFOLD`) south past Lot 9 to
    the country, and Endswood Road (`ENDSWOOD_ROAD`): ns1s bent in off its line. ns2s bends into Marsh Lane
    (`MARSH_LANE`) down to Southfold Lane; the street plan ends both avenues where they bend (`NS_BENDS`). The south
    avenue (ns0s, its buses and Lot 9's road) and ns3 (the airport's edge) stay straight.
  - Gate Lane (`GATE_LANE`) past Degen's compound (`COMPOUND`, endsfar.ts `PLOT`: it never moved), Field Lane out west,
    the links (`FENNEL_WAY`, `RUNWAY_VIEW`, `LOT_LANE` in through Lot 9's west gate onto its lane, `BRAMBLE_LANE`,
    `BROOKSIDE`), the village's streets (Bell Street, Yew Walk, Chapel Row round the churchyard, Orchard, Lark, Hill,
    Mill, Thorn).
  - **The closes and crescents**, grown off them (seeded, the same every time: crescents first, then closes; worked
    out when the site is built, `GROWN`, baked.ts key `south-grown`, `docs/spawn-plan.md` Phase 3a), every
    one in a council, village or bungalow zone, clear of the other streets by `CLEAR`, with **a footpath through**
    (`FOOTPATHS`, the owner's rule: nowhere is a dead end on foot), on ahead past the close's end or out from the
    crescent's back, never back to the street it grew off. A new street joins `MAIN` (and `GROWS` decides where
    closes may grow).
  - `SOUTH_CROSSINGS` (where two or more meet; the avenues by their plan ids), `SOUTH_BLOCKS` (the faces, each with
    its `zone`: tall, estate, council, village, bungalow; too thin to stand on, a sliver is left as grass,
    `SOUTH_GREENS`), `zoneAt()`.
  - The brook (`BROOK`, `BROOK_HALF`) from the fields along the village's south edge, under Southfold Lane (its bridge,
    `BRIDGES`) and on past Lot 9's west side; the rec ground's land on its south bank (`REC`), St Aldwyn's
    churchyard on the hill (`CHURCHYARD`), the hedges round the fields (`HEDGES`; joined into closed fields by
    `fieldhedges.ts` `FIELD_HEDGES`, drawing-only, tested: along Field Lane and Church Road, the fields' east edge, gated,
    the old lines' ends carried on to them, the loop's J8b), Lot 9's fence's agreed bounds
    (`LOT9_BOUNDS`, `LOT9_EDGE`: lot9.ts owns the fence).
- **`endswood.ts`** (DOM-free, the boot's, tested in `tests/endswood.test.ts`) is what the city asks of the estate:
  its land as a grid of cells over the blocks and the streets with their sidewalks (`inEndswood()`, `ENDSWOOD_RECT`:
  the fields round it are the country's, not the estate's), sodium lamps along every street's sidewalk and round the
  Circus (`ENDS_LAMPS`, lampmix.ts, lampposts.ts), and the bollards at each end of every footpath (`PATH_BOLLARDS`,
  `ENDS_SOLIDS` in `SOLIDS`).
- **The street plan** (`streetplan.ts`) takes `SOUTH_STREETS`, `SOUTH_CROSSINGS` and `SOUTH_BLOCKS` (the estate's and
  the tall band's ref `endswood`, paved as the Docks'; the village's, the rows' and the bungalows' ref `south`,
  grassed; areas.ts reads both as Endswood's), and Lot Lane joins Lot 9's `lot9-w` crossing.
- **Drawn** by `south3d.ts` (`LAZY_DISTRICTS` id `south`, `SOUTH_DRAWN`), all sites: the asphalt along each street
  (roads3d.ts's `ribbon()`, the Circus a hair over its spokes), a dashed centre line down the main roads and links
  (broken only where one meets another lined road, the Circus or an avenue, and at its own ends: south.ts
  `lineBreaks()`; it runs through a side street's join),
  the turning circles, the Circus's planted island, the footpaths (paved, over the blocks) and their bollards, the
  brook between its banks and the bridge's parapets, the hedges, the rec ground's and the churchyard's grass, the
  compound's paved plot and the compound itself (`registerHome()`, home3d.ts), and Lot 9's tunnel under the ring road
  (`tunnel3d.ts`, the estate's subway dressing it always had).
- **The blocks** (`southblocks.ts`, DOM-free, tested in `tests/southblocks.test.ts`, docs/south-plan.md Phase 2; the cores
  standing off their blocks as service towers, `SERVICE_GAP`, `CORE_GAPS`, `Core.link`: docs/brutalist-plan.md Phase 2): drawn
  by `southblocks3d.ts` (2b; `LAZY_DISTRICTS` id `south-blocks`, `BLOCKS_RECT`), walked on in 2c. `BLOCKS` (the Rampart, Harrier and Kite Points, The Core, Linnet, Marten
  and Wren Courts, Sorrel, Fennel and Teasel Houses: each its footprint, spine, depth, galleried side, steps of storeys,
  base, accent; the Rampart's `arch`, Teasel's `refit`), `CORES` (the stair cores), `GALLERIES` (every third floor,
  `SKY_FLOORS`), `BRIDGES` and `DECKS` (the sky network), `COURTS`, `GRASS`, `DESIRE_LINES`, `PLAY`, `BUNKER` (Bunker
  Sound's door), `BLOCK_SOLIDS` (strips over each footprint, `cover()`; not in solids.ts until they're drawn). Heights
  by `floorY()` / `roofY()` / `topOf()`: a storey 1, the ground floor `GROUND_H` 1.4. The slabs round the Circus follow
  their streets (`alongStreet()`: the street moved off to its side); a block's base is its slab over the highest ground
  under it. `stepShape()` gives each step's outline with its edges tagged (its sides, rounded corners, ends, the cuts
  where steps meet; `outward()` their normals), which is what's drawn.
- **The blocks drawn** (`southblocks3d.ts`, sites a step, a tower, a core, a bridge span, the deck), brutalist since
  `docs/brutalist-plan.md` Phase 1 (2026-11-21): the wall atlas's `brutal` band (infill.ts `recessRow()`: board-marked
  grey concrete, the slab's edge at each floor, a fin between each two-bay balcony recess, the window and door at the
  back, a solid front over the recess's foot with its life on it, `recessLife()` in facade.ts: a plant, a dish, an
  air-con unit, a bike, washing now and then, the odd front painted, mostly plain; rain streaks) over a glazed ground
  floor (`lobby` band and a dark concrete fascia) on the galleried side and the ends, concrete on the other; the taller
  step's wall where steps meet; roofs and parapets; each block's colour (`ACCENTS`) a stripe down its ends (a tower's
  down its face away from The Core), the rest all concrete (`CONCRETE`, a cool grey); the corners chamfered
  (southblocks.ts `CUT`, `CORNER_R`); the Rampart's arch (soffit, piers' faces); galleries at every third floor (deck,
  concrete upstand, warm strip light under it; the improvement loop's R1, J1 part 1: the floor `DECK_FLOOR` a step
  lighter than the walls, the upstand's dark coping and closed ends (`capEnds()`), and near only the slab joints about
  every 1.2 m, a skirting 5 mm off the wall and a drip under the front; J1 part 2: the cores' landings, the bridges'
  floors (a lighter strip between the parapets, a joint under each mullion pair) and the podium deck (`drawDeck()`:
  `DECK_FLOOR`, a jointed 1.2 grid near only, its balustrade's coping, a drip under its edge) the same; J1 part 3:
  a core's landing posts are southblocks.ts `landingPosts()`, none in its link's doorway (`inDoorway()`, tested)); balconies with concrete fronts on the slabs' other sides (floors `DECK_FLOOR`), Teasel's
  boarded windows and hoarding, sky garden planters on the roofs, each its own length, gap, height and planting, and the slabs' roofs finished (H15: the membrane's lapped seams across them, a lift motor room on the middle line, vents and stacks at uneven spacing; near only, not on phones, `drawStep()`); the towers' ledge rings, a
  concrete plant room box and beacon; The Perch round The Core's top two floors (`PERCH`, `TOP_FLOOR`, `drawPerch()`: a
  hexagonal drum, its glass band, its name, a glass lift inside; brutalist plan Phase 3) and the top floor's bridges to
  the twins through doorways in its glass; the cores' stair slots, each core a service tower standing off its block (its
  link from the gallery at each landing drawn as a bridge, a boiler house and flue on its top: brutalist plan Phase 2;
  its caged stair outside, `CAGES`, `drawCage()`, and its door's sodium lamp; since docs/flats-plan.md Phase 2 the
  flights solid: a concrete stringer under each open edge (`beam()`), the steps blocks with dark nosings (near only), a
  steel handrail on posts and a wall rail (near only), a caged lamp at each landing (`CAGE_LAMP`, the odd one dead) and
  each floor's colour (`FLOOR_BANDS`, no numbers) painted on the core's wall by the way in, a tag or litter now and then); the bridges (concrete, a glass band each
  side, inside a ceiling strip, mullions, puddles and tags near only; `drawPortal()` at each link's gallery end; piers
  under the long spans, `PIERS`, `drawPier()`; block names at their ends, `SIGN_TEX`); the grit (brutalist plan
  Phase 2's polish: the `brutalDeck` gallery band, `deckRow()`; boarded and burnt flats in `RECESS_LIFE`; bin bags,
  dumped mattresses, sofas and trolleys at the bin stores; bikes in the sheds; netting under the links; dishes on the
  roofs; tired and dead link lights); pipes and kit (brutalist plan Phase 4: ducts up one end and the rubbish chute
  down the other, `drawEndKit()`; air-con units, washing on the galleries, water tanks and aerials, `drawFlatKit()`,
  near only); street-level grit (Phase 5: the shops under the podium deck, `DECK_SHOPS` in southblocks.ts, The Wash House
  and Deck Stores lit with their neon and eight shuttered units, `drawShops()`; cables between the blocks, `CABLES`;
  court puddles that catch the sodium light; noticeboards by the lift doors); the lobbies (Phase 6: a hall in each
  block but The Core, `LOBBIES` in southblocks.ts, its door under a concrete canopy with the block's name on its front
  edge, a warm light under it and a door-entry panel beside the door: `drawEntrance()`, docs/flats-plan.md Phase 4;
  cut out of its solids, `coverWithHall()`, walked on groundheight.ts's
  `lobby` layer, its lift doors calling the block's lift, `lobbyLiftDoor()`; drawn rough by `drawLobby()`); Degen's flat (Phase 7a: `FLAT` in Kite Point's 15th floor, its rooms walked once it's
  his, southsky.ts `setFlatOpen()`, its card flat-ui.ts, drawn by `drawFlat()`; Kite's solids hollowed round it for the
  camera, `hollowAt()`); the two open shops run as places (Phase 7b: tycoon.ts places `e0` The Wash House and `e1`
  Deck Stores, `ESTATE_PLACES`; their door spots `DECK_SHOP_DOORS`; once yours, their insides seen through the glass,
  drawn from the save: southblocks.ts `DECK_LOOK` / `setDeckLook()`, set by index.ts from tycoon.ts `deckLook()`, drawn
  by southblocks3d.ts `registerDeckShops()`, near only: the washers and dryers as many as its level has, the drums
  turning, Deck Stores' shelves stocked in its goods' colours as full as they are); the glass
  and the slots dark glass by day, lit warm at night (`lit()` toons); the podium deck on its columns; Bunker Sound's door
  with its neon. Built with `lift: false` (kit.ts `Batch.build()`): they stand level on their plinths, not on the
  rolling ground. Their solids are `BLOCK_SOLIDS`, added unlifted in solids.ts. Bench views `south-blocks` and
  `south-rampart`.
- **The sky network walked** (`southsky.ts`, DOM-free, tested in `tests/southsky.test.ts`, docs/south-plan.md 2c):
  `SKY_SHAPES` (the galleries, the bridges, the podium deck, the cores' open landings, the towers' links
  (`linkShapes()`) and caged stairs (`cageShapes()`: level, flight, turn, flight, landing up each storey pair), The
  Perch's floor (`PERCH_IN`; The Core's lift names it, `liftFloorName()`), the ways through the Rampart's
  gallery fronts, The Core's stair and landing), `skyFloorAt()` (groundheight.ts's `sky` layer, before `south`),
  `skyUp()` / `skyWall()` (walk.ts's `blocked()`: up there only the railings stop you, the solids don't); the lifts
  (`SKY_LIFTS`, `skyLiftDoors()`, `liftArrival()`, `floorName()`) and their floor picker (`skylift-ui.ts`: the metro's
  card, `[data-metro]`, its words put back after; index.ts `rideTo()`). A bridge to a tower ends at its door: the towers
  aren't entered, but Kite Point's roof is walked (docs/flats-plan.md Phase 6, `KITE_ROOF`: off The Core's top bridge
  through its open side, a flight up the tower's west face, a landing over the parapet, the band round the plant room;
  drawn by southblocks3d.ts `drawKiteAccess()`, its rail on the parapet). The smoke test's `sky` and `stair` scenes.
  The galleries' fronts (docs/flats-plan.md Phase 1, the owner's call 2026-11-26): a low concrete wall `GALLERY_WALL`
  (0.40) with its coping and an open steel rail on posts every 1.2 m, its top `GALLERY_RAIL` (0.68): crouched you see
  and shoot between them, standing over the rail. `SKY_COVER` (southsky.ts) is the walls as boxes with a bottom, which
  stop bullets only (solids.ts `SHOT_COVER`, in the shot grid; `rayBoxes()` reads a box's sixth number as its bottom);
  walking still keeps to `skyWall()`. The bridges' glass is a light see-through tint (`CLEAR_GLASS`).
  Phase 3: `SKY_COVER` also holds each bridge's and service-tower link's concrete under its glass (`BRIDGE_WALL`, 0.6)
  and the podium deck's edge, which is drawn as the galleries' low wall and rail too (`DECK_WALL_OFF`); the boxes are
  pieces 0.25 long (`wallBoxes()`), so a wall at a slant isn't fattened by its boxes' corners.
- **The ground round the blocks** (`southyard.ts`, DOM-free, tested in `tests/southyard.test.ts`, 2d): `BAYS` and
  `YARD_CARS` (drawn by cars.ts `parkedCars()` on the main thread), `BIN_STORES`, `BIKE_SHEDS`, the play area's `FRAME`,
  `SANDPIT`, `BALL_COURT` and `courtFence()`, `YARD_TREES` (index.ts adds them at the boot, on the rolling ground),
  `DECK_PROPS` (`onDeckProp()`: southsky.ts keeps you out of them), `DECK_COLUMNS`, `YARD_SOLIDS` (solids.ts, lifted onto
  the ground). Drawn by southblocks3d.ts's `registerYard()` (sites a court, the grass, the play area, the deck's props).
- **The play area** (`PLAY`, drawn by `drawPlay()`): jointed concrete paving (the joints near only) round the ball
  court, which has its own painted surface, a halfway line and a centre circle (the loop's J4).
- **The sitting-out squares** (`southsquares.ts`, DOM-free, the chunk's, tested in `tests/southsquares.test.ts`;
  docs/flats-plan.md Phase 5): `SQUARES`, four compact squares on the paving beside Linnet, Marten and Wren Courts
  (beside a slab along its length, on its side of every street; their whole `SQUARE.reach` clear of the blocks, cages,
  piers, bridges, streets, courts, grass, play area and the yard's things: `clearOf()`), each a planter with grass and a
  tree, two benches facing it, a bin and a sodium lamp; `SQUARE_SOLIDS` joined when the chunk loads; drawn in
  `registerYard()` (site `south-blocks squares`).
  The twin towers' lawn (the loop's J3): the `DESIRE_LINES` worn `DESIRE_W` wide, a `MOWN_EDGE` strip round the grass,
  `SHRUBS` in groups (solid) and `BOLLARDS` along the paths (solid, a warm lamp in each head, `BOLLARD_LAMP`).
- **Aldwyn's Green's terraces** (`southterraces.ts`, DOM-free, tested in `tests/southterraces.test.ts`, 3a): `HOUSES`
  (each its front's middle `at`, its `face`, frontage `w`, street, block, front, paint, door, dormer, chimney, `lit`,
  `endL` / `endR`, `base` / `low`), `houseFoot()`, `plotOf()`, `ALLEYS`, `GINNELS`, `frontWalls()`, the solids,
  `TERRACES_RECT`. Drawn by `village3d.ts` (lazy chunk `village`): `PIECES` (one house's shapes in its own frame,
  `frameOf()` stretches each to its frontage, right-handed) copied by `Batch.instances()`, built with `lift: false`; the
  yards, walls, alleys and ginnels in a lifted Batch. Bench view `village-terraces`.
- **The terraces' back gardens** (`southgardens.ts`, DOM-free, drawing-only, out of the boot, tested in
  `tests/southgardens.test.ts`; the loop's J6): `GARDENS`, one a house: its `yard`, the `fences` it draws (a shared one
  once, by the house it's the left side of, as long as the deeper yard), the `back` wall at the yard's end, a `patio`
  at the house's back wall, a `shed` in a back corner of about one in three (none where rows back onto each other at a
  bend). Drawn in `village3d.ts` `drawGround()`: the patio at every distance, the rest near only, not on phones. Not
  solid, as the alleys' back walls weren't.
- **The village round the compound done up** (the owner's ask, 2026-11-29, `docs/village-plan.md`, all phases built):
  the bungalows' and the semis' gardens laid to the land (`villageplots.ts`, DOM-free, drawing-only, lazy: `plots()`,
  tested in `tests/villageplots.test.ts`): each home the land nearest its back wall on its side of every footpath, the
  footpaths kept as alleys fenced `PLOT.alley` either side, a semi's garden `PLOT.semiRear` deep; `fences` (`wall`,
  `fence`, `party`), `pillars`, `gates`, `posts` (one where fences meet), `patios`, `sheds`, `lines`, `trees`; `HOMES`,
  `OBSTACLES`, `gapsOf()`, `ownerAt()`. Drawn with the garden kit (`gardenkit3d.ts`: `boardFence()`, `brickWall()`,
  `pillar()`, `sideGate()`, `fencePost()`, `shed()`, `rotaryLine()`, `fruitTree()`) by council3d.ts `drawGardens()`, and
  the terraces' fences (above) built with it too. The houses' detail (Phase 3): the bungalows' chimney, fascia,
  downpipes, frames and sills, porch, step, garage ribs and bins; every house's back windows and back door; the
  terraces' gutters. The fences, walls and pillars solid (`plotSolids()`, joined by council3d.ts on the main thread),
  the drives, front paths, side gates and alleys open; the terraces' garden fences still not solid.
  Baked (baked.ts key `village-plots`, scripts/bake.mjs; the posts, `postsOf()`, worked out on load). Left out after
  their lays, each laid crossing another: (council.ts's `GONE` is retired: the bungalows are laid whole plot by whole plot now, the repair below) and
  southterraces.ts `GONE_HOUSES` (`house-232`; `LAID_HOUSES` as laid, which council.ts lays round).
- **Footpaths bent round houses** (south.ts `BENT`, docs/village-plan.md): six grown straight through a house now go
  round it; `FOOTPATHS` are the walked and drawn ones (a path is a line, not always two points: `pointAlong()`,
  `sliceLine()`), `LAID_FOOTPATHS` the ones as grown, which the terraces, the council rows and the lamps are laid
  round, so bending a path moves nothing.
- **The terraces in detail** (the owner's ask, 2026-12-02, `docs/townhouse-plan.md`): the build (village3d.ts `PIECES`:
  `plinthCourse`, `stone` (the string course, lintels, the door's pilasters, head and step), `quoinL` / `quoinR` at a
  row's ends, `ridge`, the chimney's cap, the door's panels and `brass`, the downpipes' hoppers); each house's dress
  (`terracedress.ts`, DOM-free, drawing-only, tested in `tests/terracedress.test.ts`: `DRESS` / `DRESS_OF`, its front
  wall plain, railed or hedged, its yard's floor, its windows' curtains (`CURTAINS`), nets or blinds, a window box,
  pots, a basket, a bike, a dish, its party line brick or timber, its yard's gate onto the alley (`backRuns()`), bins,
  a washing line, a feeder); the yards solid (`YARD_SOLIDS`, joined by village3d.ts `register()` on the main thread;
  never across an alley or a ginnel, `onWay()`), the front gates, yard gates, alleys and ginnels open.
- **The council semis in detail** (the owner's ask, 2026-12-04, `docs/semis-plan.md`): the build (council3d.ts
  `SEMI_PIECES`, made by `semiDetail()`: `plinthCourse`, `lintels`, `steps` front and back, `tiles` (the ridge and the
  four hips, `rod()`), the chimney's `cap` and four `pots`, `hoppers`, the doors' `panelsL` / `panelsR`, `lightL` /
  `lightR` (lit with the hall) and `brass`); each half's dress (`semidress.ts`, DOM-free, drawing-only, tested in
  `tests/semidress.test.ts`: `SEMI_DRESS` / `SEMI_DRESS_OF` by home id (`semi-3-a`), seeded by it; its front
  boundary a hedge, a coped wall with brick piers and an iron gate, or a picket fence with posts and a timber gate
  (`FRONT`, `frontRuns()`), its garden lawn, paved, gravel or bordered, its windows' curtains (the terraces'
  `CURTAINS`), nets or blinds, a window box, pots, a basket (never under a porch), a mat, bins, a bike, a dish on the
  end wall, a back-door canopy, a bench on the patio and a feeder; drawn by `drawSemis()` (the dressing pieces
  `dressL` / `dressR`) and `semiHalf()`, near only and not on phones but the boundary, the floor and Phase 1's
  courses, lintels, steps, tiles and cap); the boundaries solid (`FRONT_SOLIDS`, a hedge three chains across, joined
  by `registerCouncil()` on the main thread), the gates, the sidewalk and the side passages between the pairs open.
- **St Aldwyn's** (`aldwyns.ts`, DOM-free, tested in `tests/aldwyns.test.ts`, 3b): `NAVE`, `CHANCEL`, `TOWER`, `PORCH`
  (rects, the nave along x), `HEIGHTS`, `SPIRE_TIP` (22.5 over `CHURCH_BASE`), `PORCH_DOOR` / `DOOR_SPOT` (its door,
  `ENDS_DOORS`), `LYCHGATE`, `CHURCH_PATH` (southterraces.ts leaves a gap for it), `GRAVES`, `YEWS` (drawn rounded: a bell and a crown,
  the loop's J7), `YARD_WALL` (drawn on a darker plinth with a coping, its courses near only: J7),
  `CHURCH_SOLIDS` (unlifted) / `CHURCHYARD_SOLIDS` (lifted). Drawn by village3d.ts (`drawChurch()`, `drawChurchyard()`).
  **The churchyard as walled** (`YARD_EDGE`, the owner's call, 2026-12-05) is fitted to the terraces round it: its wall
  runs 0.3 past the back alleys of the rows that back onto it (Church Road's house-147 to -152 on the north, the
  lychgate in the gap between them, moved onto that line; Chapel Row's house-139 to -145 on the south-east) and along the
  side fences of the end houses at its two eastern corners, so yards, alley and wall stand side by side. Its outline, yews,
  graves, wall and their solids are in `churchyard.ts` (DOM-free; the solids join as the village's chunk comes in,
  village3d.ts `register()`, so none of it is in the start); its grass, wall, graves and yews go by `YARD_EDGE`; south.ts `CHURCHYARD` (the outline as first laid) stays for what was laid round it
  (the terraces, the streets kept off it, the hill's ground). The ground it took in to the south-east is dressed (the
  owner's call, 2026-12-05): two more rows of graves laid in a pass of their own (`seeded(1881)`, only where the first
  pass couldn't reach, clear of every grave) so the first rows stand where they stood, and a yew in the corner (the
  first clear spot along z 476, kept 1.9 off the first graves). By that yew (the owner's call, 2026-12-06): `YARD_BENCH`
  (oak on iron ends, its back to the wall, facing the church; a solid) and `FLOWER_BED` (dark earth in a low stone ring,
  clumps in four colours) on its other side; and `GRAVE_DRESS`, in step with `GRAVES` from a draw of its own: flowers at
  the foot of about one in four (near only, not on phones) and a few old headstones and crosses leaning a little (never
  a chest tomb). `YARD_PATH` (gravel, `YARD_PATH_W` 0.9, 5 mm over the grass) runs from the church path by the porch,
  along the church's north side, round the chancel's end and down between the rows to the front of the bench: found once as
  the shortest way clear of every grave, the church and the yews, then written out (re-find it if a grave or yew moves).
  The bed was thinned to seven clumps in two staggered rows (the owner's call, 2026-12-06). Tested in
  `tests/aldwyns.test.ts`.
  Bench view `village-church` (re-aimed by the loop's H37, 2026-12-20: from 14 over Church Road, -176, 438, as the
  roadside terraces now hide the church from the old 6).
- **The High Road's places** (`highroad.ts`, DOM-free, tested in `tests/highroad.test.ts`, 3c): `SHOPS` (each its
  kind, name, front `at`, `face`, `w`, `d`, storeys, colour, base), `KINDS`, `HEIGHT`, `shopFoot()`, `topOf()`, `doorOf()`,
  `SHOP_SOLIDS`, `HIGHROAD_RECT` (the village's chunk covers it); laid before the terraces (southterraces.ts keeps out of
  them). The big four (`brook`, `rosas`, `kestrel`, `busgarage`) are places in endsplaces.ts. Drawn by `highroad3d.ts` (the petrol station's, car wash's and bus garage's forecourts a dropped kerb over
  their frontage, one strip along the kerb as found there and at the sidewalk's own height, `kerbRuns()`, the loop's R2 and H40)
  (`registerHighRoad()`, from village3d.ts): every kind in a building's own frame, the signs one atlas (`siteMat`).
  The rows', parade's and the boarded Duke's backs (the loop's H34: from the Field they read as long blank walls):
  `backOf()`, a back door and a kitchen window at the ground and two sashes a storey over (the parade's a long band,
  the Duke's boarded), at every distance in the front's own glass, paint and stone (no new draws); their sills near.
  **At street level** (`docs/highroad-plan.md`, the owner's ask, 2026-12-04; `highroaddress.ts`, DOM-free, tested in
  `tests/highroaddress.test.ts`): each parade and row shop's trade from its sign (`TRADE_OF`), its door and a row's
  flat's door (`SHOP_DRESS`: Rosa's door in its middle), the late ones (`LATE`: the takeaways, the chippy, the corner
  shops) and the awnings (`AWNING`); drawn by highroad3d.ts `shopfront()` (set back between its piers, a stall riser,
  the frames, the door, the shutter's box, `goods()` in the window near only, `awning()`), `upstairs()` (sills, and
  near the frames), `roofline()` (a row's chimney stack, down pipe, a dish on some), `pubSign()` (the Brook &
  Lantern's hanging sign, baskets and door lamps). Out on the sidewalk `STREET` (bins, the post box, cycle stands,
  A-boards, the greengrocer's crates, the hardware's buckets, the pub's tables), each kept clear of the lamps
  (`ENDS_LAMPS`), the doors' prompts, the crossings and the footpaths' ends (`clearOf()`), drawn by `drawThing()`; the
  gap site a pocket green (`GREEN`, `greenRails()`, `greenBack()`, drawn by `drawGreen()`: railings with the gate open
  on the footpath from the close behind, south-c5-path, which the hoarding had shut, its way through to the back
  wall's opening, `GREEN_PATH` / `pathX()`; a paved strip to two benches, two trees, planters, a bin), its hoarding
  gone from `SHOP_SOLIDS`. Their solids `STREET_SOLIDS`
  (small boxes on a grid: the fronts aren't square to the world), joined by `registerHighRoad(low, scene)` on the main
  thread, with the site `village high road street` (lifted). After dark the shops not late roll their shutters down:
  `shutters()`, one mesh on the FX layer (never inked), its shader drawing each down from its box with the night
  (`nightU`, its top per vertex in `aTop`), its slats and frame painted in it; a stand-in on the OCC layer rolled down
  by the same sum hides the displays' outlines behind them.

  **The Brook & Lantern** (`docs/pub-plan.md`, the owner's ask, 2026-12-05; `pubdress.ts`, DOM-free, tested in
  `tests/pubdress.test.ts`): its ground floor set back behind its painted front (`PUB_FRONT`: four windows, each an
  etched lower half and leaded panes over, its door in the middle with its glass, fanlight and step), its name in gold
  on the fascia, a bench under a window (a `STREET` thing); through the upper panes its room (below); chimney stacks on its side walls, barge
  boards and finials on both gables, a side door on the passage (`SIDE_DOOR`), the back door on the terrace
  (`BACK_DOOR`), windows down its Bell Street side and along its back (`pubFront()`, `pubSide()` in highroad3d.ts). The
  beer garden on the open ground beside it and behind it (`YARD`, `yardWalls()`, `GATES`, `YARD_RINGS`, `inYard()`),
  in two parts either side of the Bell Street terrace's end house (house-0), its yard and its back alley, which stand
  behind the pub's Bell Street half: the side yard between the pub and Bell Street (a hedge inside its wall, house-0's
  gable its end), its passage paved from a gate on the High Road down the pub's side and out through a gate on Bell
  Street (`YARD.passage`, `YARD.bellGate`); the walled garden behind the pub's other half, between the next terrace's
  plot and the alley, with its own gate on Yew Walk (`YARD.backGate`) and one on the alley's head
  (`YARD.alleyGate`: the alley, which ends at the pub's back, carries on through the garden, not a dead end): a paved terrace and grass, `TABLES` (two under parasols), the cellar's `HATCH`
  and `BARRELS`, `PLANTERS` by the back door, a `BIN`; `FESTOONS` from hooks on its walls to `POSTS` (`along()`,
  `bulbs()`: over head height, lit at night), drawn by `drawYard()` in the street's site. Their solids `PUB_SOLIDS`,
  joined with `STREET_SOLIDS`.
  **Walked in** (`docs/pub-inside-plan.md`, the owner's ask, 2026-12-05): the ground floor hollow under the floor over
  it (`PUB_SHELL`: its walls, its ceiling at 1.32), its solids its walls in fine strips (highroad.ts `pubWalls()`) with
  its three doors open (`PUB_DOORS`; the leaves swung in, `openLeaf()`), the walk camera under its ceiling
  (`PUB_CAMERA`, read by walk.ts only near it, levelled as in Degen's house), its door's "Enter" not asked inside. Its
  layout is in two files, both DOM-free and tested in `tests/pubroom.test.ts`. `pubroom.ts` is the boot's part, kept
  small: its frame (`pubWorld()`, `pubLocal()`, `pubYaw()`, `inPub()`), the `ROOM`, and where the seats stand
  (`BAR_STOOLS`, `BOOTHS` under the front windows, `ROUND_TABLES`, `ARMCHAIRS`, `SNUG_STOOLS`, `SEAT_H`, `BAR_SPOT`)
  and who's in.
  `pubfurniture.ts` is the rest, in the village's chunk: the bar (`BAR`: its counter, the return where you order, the
  back bar), the `POOL` table, the `DARTS` on the Bell Street wall (the oche, a wordless chalkboard), the `FIRE` on the
  west wall with the `SETTLE` and the `ARMCHAIR`'s shape, the `JUKEBOX`, the `SNUG` through its arch. Its
  furniture's solids are `PUB_ROOM_SOLIDS` (pubdress.ts, joined with the village's chunk).
  Drawn by `pubinside3d.ts` (`registerPubInside()`, a site of its own: no shadows, lit from inside in the shared neon
  paint as Degen's house is, three shades a box; the big pieces at every distance, the small near only, phones
  without the finest). `PUB_SEATS` (each stood up off to a spot clear of it) found by `pubSeatNear()` in walk.ts's
  seats, as his house's; `PUB_PEOPLE` (the barman, regulars at the bar, in a booth, by the fire, at the oche and the
  pool table; `TAKEN` their seats) pushed into the crowd by index.ts (`pubPeople()`; phones every other one: in the
  boot's crowd, not the chunks' spare slots, which the other districts' people already fill); the bar's prompt `pub:order`
  ("Bar · Order a drink", `PUB_PLACES`, at `BAR_SPOT`) buys a round (`pubround.ts`, `ROUND`: a game price, booked as
  Drinks; gated as the pub is; a toast and a cheer).
  **Its pool and darts played** (`docs/pub-games-plan.md`, the owner's calls, 2026-12-05): the Emporium's 8-ball,
  9-ball, 501 and round the clock (their rules, the arcade screen and the arcade card: `docs/guide/emporium.md`)
  against the regulars, XP only. The prompts are pubgames.ts `PUB_GAMES` ("Pool · 8-ball" at the table's west end,
  "Pool · 9-ball" at its east, "Darts · 501" at the oche, "Darts · Round the clock" by the chalkboard), put in
  pubroom.ts `PUB_PLACES` with the bar's (`pubPlaces()`) when the village's chunk comes in (village3d.ts `register()`:
  he can't be in the pub before, and the boot stays light). index.ts opens them through the Emporium's arcade handler
  as `arcade:<game>@pub`, gated as the pub is (`live.place('brook')`). `pubgames.ts` (DOM-free, tested in
  `tests/pubgames.test.ts`) puts the rules' table on the pub's felt (`PUB_TABLE_K`, `pubTablePoint()`) and its board on
  the pub's (`PUB_BOARD`, `pubBoardPoint()`), and holds where he stands (`PUB_STANDS`, `pubStand()`), the cameras under
  the low ceiling (`pubPoolView()`, `pubDartsView()`) and who he plays (`PUB_RIVAL`: Benny at the table, Dot at the
  oche, named for the house by `rivalLine()`). `pubgames3d.ts` (in the village's chunk with pubgames.ts) makes the
  arcade screen's spot for a game (`pubSpot()`, arcade-ui.ts `ArcadeSpot`): the shared pieces (tablegame3d.ts) at the
  pub's size, put in the scene while he plays and taken out after. village3d.ts sets pubroom.ts `PUB_PLAY.spot` to it,
  and arcade-ui.ts `open()` reads it for `@pub`. While a darts game is on, `PUB_PLAY.darts` says so and the
  oche's regular's `when` swaps him for his copy stood back beside the oche. The table rests empty between games, the
  cues in a rack on the Bell Street wall; the board has the Emporium's face (tablegame3d.ts `boardFace()`).
- **The council rows, bungalows, allotments** (`council.ts`, DOM-free, tested in `tests/council.test.ts`, 3d): `lay()`
  (lots along a block's runs where they fit, in zones), `lotRing()`, `SEMIS`, `BUNGALOWS`, `CORNER_SHOPS`,
  `COMMUNITY_CENTRE`, `ALLOTMENTS`, `PLOTS`, `COUNCIL_SOLIDS` (unlifted), `ALLOTMENT_SOLIDS` (lifted), `COUNCIL_RECT`
  (what's laid; inside `COUNCIL_LAND`, fixed in south.ts, which the estate's chunk covers: tested). **Not in the
  boot**: only the estate's own chunk imports it (`council3d.ts`, district `council`, split from the village's on 2026-12-07: docs/village-split-plan.md; laying it out took seconds as the page loaded), so its solids join
  there, `registerCouncil()` calling `addSolids()` on the main thread (the houses' with `lift` false, their tops
  already over their plinths), as Sunridge's houses do; tests that check against `SOLIDS` across the south add them
  (`[...SOLIDS, ...COUNCIL_SOLIDS, ...ALLOTMENT_SOLIDS]`). Drawn by `council3d.ts` (`registerCouncil()`, from village3d.ts; at each bungalow's drive a dropped kerb in pale
  stone, the sidewalk unbroken, the kerb found where the block's slab ends: `kerbAhead()`, the loop's R2; each bungalow's plot, `drawGardens()`: front and back lawns, a front hedge with gaps for the drive and the door's path, timber fences round the sides and back, the loop's J8).
- **Aldwyn's Green Rec** (`rec.ts`, DOM-free, tested in `tests/rec.test.ts`, 3e): `PITCH`, `GOALS`, `PAVILION`, `VERANDA`,
  `SKATE` and its features, `PLAYGROUND`, `BENCHES`, `GATE`, `FOOTPATH`, `BRIDGE` / `recBridgeY()` (groundheight.ts's
  `recbridge` layer), `REC_PATH`, `REC_SPAWN`, `REC_SOLIDS`, `REC_RECT`; a place (`rec`, endsplaces.ts). Drawn by
  village3d.ts (`drawRec()`, `drawRecBridge()`).
  Done up (`docs/rec-plan.md`): its dressing's data in `recdress.ts` (DOM-free, tested in `tests/recdress.test.ts`):
  the pavilion's `PAV_WINDOWS`, `PAV_DOOR`, tea `HATCH`, `BOARD`, `DOWNPIPES`, `VERANDA_BENCH`, `KIT_BAG`, `BALL_NET`,
  `DOOR_LAMP`; the pitch's `SPOTS`, `CORNER_FLAGS`, `WEAR`, the goals' `NET`; the skate park's `BOWL_RIM`, `LEDGE`,
  `SKATE_WALL`, `BIN`, sprayed shapes (`PANELS`, `SPRAYS`, `sprayOutline()`) and `SCUFFS`; the playground's
  `SWING_SEATS`, `ROUNDABOUT`, `RIDER`, railing (`RAIL_RECT`, `railRuns()`) with its open `PLAY_GATE`, `PARENT_BENCH`;
  `REC_DRESS_SOLIDS`; its people `REC_IDLE` (by day) and `REC_MOVERS` (a kickabout, the swings, the slide; phones
  half). Drawn by `recdress3d.ts` (`drawRecDress()` at the end of `drawRec()`; `registerRecDress()` adds its solids and
  people when the village's chunk loads).
- **The allotments done up** (`docs/allotments-plan.md`): the data in `allotdress.ts` (DOM-free, tested in
  `tests/allotdress.test.ts`): each bed's frame (`frameOf()`, `at()`) and crop (`BEDS`: greens, beans, roots, netted,
  dug; neighbours different, short of a shed), the sheds' butts and chairs (`SHEDS`), the chip path between the rows
  (`CHIP_PATH`, `alongPath()`), the east end fenced with a gate (`EAST_RUNS`, `GATE_POSTS`, `GATE_LEAF`; it was one
  open run), the bays, trough, board and barrow placed clear by the gate (`COMPOST`, `TROUGH`, `NOTICEBOARD`, `BARROW`,
  `CARDS`), `ALLOT_DRESS_SOLIDS`, and its people `ALLOT_IDLE` (by day) and `ALLOT_MOVERS` (a walker up the path and
  back; phones half). Drawn by `allotdress3d.ts` (`drawAllotDress()` at the end of council3d.ts's `drawAllotments()`:
  the sheds are now the garden kit's, `gardenkit3d.ts` `shed()`; `registerAllotDress()` adds its solids and people when
  the estate's chunk loads). The crops' and chips' colours are the palette's (`PLANT.crop*`, `SOIL.chips`, `clods`).
- **The community centre done up** (`docs/centre-plan.md`; it stood boarded): the data in `centredress.ts` (DOM-free,
  tested in `tests/centredress.test.ts`), all in the hall's own frame (`world()`, `heading()`: x across the front, z out
  of it, y up from its floor): the front's windows and door glazed where the plywood was (`FRONT_WINDOWS`, `DOOR`), two
  windows down one side (`SIDE_WINDOWS`), the sign with its made-up name, the canopy and lamp (`SIGN`, `HALL_NAME`,
  `CANOPY`, `LAMP`); the forecourt paved level with the floor across the front garden (`FORECOURT`), the door's lane kept
  clear (`WAY_IN`), the rack's three hoops (`HOOPS`), the bench under a window (`BENCH`), the planters and the
  noticeboard by the door (`PLANTERS`, `BOARD`, `CARDS`: no words); the mural of shapes on the blind side
  (`MURAL_SIDE`, `MURAL_SHAPES`: no words), the bins round the back (`BINS`); `CENTRE_DRESS_SOLIDS` (the rack, bench,
  planters and bins), and its people `CENTRE_IDLE` (nine till nine: two chatting, one at the rack, one on the bench, one
  at the board) and `CENTRE_MOVERS` (a walker between the door and the rack; phones half, no walker). Drawn by
  `centredress3d.ts` (`drawCentreDress()` at the end of council3d.ts's `drawCornerShops()`, in the corner shops' site,
  not lifted: the hall's floor is level with the land; its glass the village's lit window gold, a bike at the rack and
  the cards near only; `registerCentreDress()` adds its solids and people when the estate's chunk loads).
- **The corner shops done up** (`docs/shops-plan.md`; Daily Needs on Fennel Way, Corner Dairy on its apron by the
  community centre): the data in `shopdress.ts` (DOM-free, tested in `tests/shopdress.test.ts`), worked out per shop so
  any the street plan lays is dressed (`SHOP_DRESS`: each in its own frame, `world()`, `local()`, `heading()`): the
  side with room down it for a bike (how far back and how wide it's clear of the buildings, fences, walls and the
  neighbours' lots), the door at that end, whether it stands on an apron (`SHOP_PATHS`) or at a pavement (the clear
  depth to the kerb, a way past kept); the front's heights (`FRONT`: riser, glass, door, the fascia raised to 1.97-2.37;
  `AWNING`); the bin, fruit stand and papers' rack under the window (`BIN`, `STAND`, `RACK`, `FRUIT`), the ice-cream
  board (`BOARD`: on the apron by the door, or at the side's mouth turned along the pavement), the bike (`BIKE`);
  `SHOP_DRESS_SOLIDS`, and its people `SHOP_IDLE` (seven till nine: someone at each shop's fruit, two chatting on an
  apron) and `SHOP_MOVERS` (a walker at each who comes up the pavement or the path, goes in, out of the world, a while
  and comes back out; phones half, no walkers). Drawn by `shopdress3d.ts` (`drawShopDress()` at the end of council3d.ts's
  `drawCornerShops()`, which keeps the shops' boxes, caps, fascias and signs, raised; the riser, the lit window and door
  in the shop's colour, the striped awning, the lamp, the stand, rack, board, bin and the bike near only;
  `parkedBike()` is the community centre's bike too; `registerShopDress()` adds its solids and people when the
  estate's chunk loads).
- **The rolling ground** (`southground.ts`, docs/south-plan.md Phase 1c, tested in `tests/southground.test.ts`): the
  village's hill (`HILL_H` 2.4, St Aldwyn's on top), swells in the fields, the brook's valley, today's ground wherever
  the south meets what's fixed (`freedom()`); each street on a bed (`ROAD_BEDS`, one in ten at most, level across, the
  same height where streets meet, a bridge over the brook); `southHeightAt()` exactly, `southLift()` off a cached grid. Lot 9's fence
  is measured fast (`inLot9()`, its edges filed by row; `lot9Dist()` from `nearLine()`): the same answers as
  `inside()` / `distTo()`.
  **Everything in the south stands on it**: kit.ts `Batch.build()` lifts what's drawn there (`setGroundLift()`, set in
  index.ts for the main thread and the site worker; faces split to `LIFT_EDGE`, but only the faces over the south's
  rect: the rest of a batch keeps its faces whole and its corners shared, so the city's ground and every batch that
  only reaches into the south aren't split and unshared whole, which had tripled the boot's work and doubled the
  geometry; the split faces share their corners too, each corner once where it's the same in every attribute, as the
  plane they came from did: the military plan's Phase 0 trim, `docs/military-plan.md`), terrain.ts reads it (cars, taxis, trees,
  cameras), groundheight.ts's `south` layer walks on it, solids.ts's `onGround()` lifts the boxes, the lamps carry their
  lifted height. Anything new drawn in the south is lifted for free; anything placed outside a Batch (a lamp, a tree, a
  pin, a pool of light, a person) adds `southLift(x, z)` itself.
- **The ground** (ground.ts): worn grass and bare patches round the estate (`ESTATE_LAND`), a worn lawn through the
  village and the rows (`VILLAGE_LAND`), the brook's banks lush. **Trees keep off** (landuse.ts `KEEPS`) the estate's
  land, the brook and the rec ground; the fields keep theirs.
- **Its places** (`endsplaces.ts`, tested in `tests/endsplaces.test.ts`): the estate (pin over the Circus), St
  Aldwyn's (over its churchyard) and Bunker Sound (its door under Teasel House's hoarded half, `southblocks.ts`
  `BUNKER`, off Endswood Road: its pin over it and a door prompt, `ENDS_DOORS`), still "coming soon"; St Aldwyn's (its
  door), the High Road's (`HIGH_ROAD_PLACES`: The Brook & Lantern, Rosa's Café, Kestrel Fuel, the bus garage) and the
  rec (its pavilion), each with its door prompt and panel; `ENDS_SPAWNS` on a sidewalk by each. The tube's five stations are places too (southline.ts `TUBE_SPOTS`).
- **Its sound** (ambience.ts `ends`): on its land and 25 past it; Bunker Sound's beat (`studio`) and St Aldwyn's bell
  (`bell`), the village's birds, the High Road's shoppers, and below ground a hush and the tube's rumble (the south
  plan's 6e: getting-about.md's sound by district).
- **Its life** (the south plan's 6c, city-life.md): people about (`southpeople.ts`), walkers round `SOUTH_WALKS`' blocks,
  its own bus route (routes.ts `busLoop()`, `SOUTH_BUS_ROUTE`) and stops (transit.ts); its crowd dressed by zone
  (crowdlook.ts `districtAt()`). **By night** (6d) its windows are lit patchily, its blocks' entrance halls warm
  (infill.ts `lobbyWarm`).
- **Below ground**: Lot 9's tunnel (groundheight.ts `UNDER`, underground.ts); the Circus's sunken plaza and its four
  subways as data (`circus.ts`, `tests/circus.test.ts`, the south plan's 4a: `PLAZA`, `SUBWAYS` north-west,
  north-east, south-east and south, `MOUTH_PATHS`, `CIRCUS_HOLE`, `CIRCUS_CUTS`, `CIRCUS_SOLIDS`), drawn by
  `circus3d.ts` (a site for the plaza, each subway and the paths, in the south's chunk; the mouths' paths one ribbon each,
  sampled every half metre and lifted onto the rolling ground, a kerb along each edge, the loop's J5; each ramp's walls stepped down
  over their last stretch where they meet the street and a steel handrail down each side, the loop's J4; each wall ending
  there in a pier with its own coping, not a cut face, the loop's H14; the plaza's floor given a middle, the loop's H16: a stone star inlaid round a terracotta disc, terracotta bands inside the planters and out by the lamps, uplights in the floor between the star's points (near only), shrubs in the planters, all flat so the middle stays clear to walk across, `drawPlaza()`) and walked (groundheight.ts
  `UNDER`, the planters and lamps its `boxes`). Its holes are cut out of the blocks' slabs (world.ts `tiled()`,
  `holedPoly()`, holes.ts) and the junctions' asphalt round the Circus (south3d.ts); the grass goes from under it
  (`CIRCUS_HOLE`); the island is a planted ring round the plaza. Its trees and lamps at the boot (index.ts). The kit
  takes a passage at any angle (`radial()`) and a well's stepped seats (`tiers`, `wellFloor()`). The underpasses under
  the avenue crossings (`underpasses.ts`, the south plan's 4c: under the wide south avenue and Endswood Road's and
  Marsh Lane's bends, `straight()` passages, plain: `underpass3d.ts`) share the Circus's cuts (`SLAB_CUTS`,
  `GROUND_HOLES`) and walking (`UNDER`). The underground's south line as data (`southline.ts`, the south plan's 4d: `LINE`,
  `SOUTH_STATIONS` with their platform, hall, escalator and way in, `LINE_PASSAGES`), drawn and walked from 4e; the kit
  has levels for it (`y0` / `y1`, `LEVEL`). The stations built (`BUILT_STATIONS`: the High Road's in 4e, all five since 4f) are walked
  (`BUILT_PASSAGES` in `UNDER`), drawn (`line3d.ts`, the south's chunk, a site each) and their stairs cut
  (`STAIR_CUTS`); the High Road's station building is highroad.ts's `station` kind (`stationWalls()`). The line's
  running tunnels between the stations are line3d.ts's `registerTunnels()` (`TUNNEL_HALF` wide enough for the cars on
  the bends). Its trains (the south plan's 4g): the rules in `southtrains.ts` (`TUBE`, the timetable `LEGS` / `ROUND`,
  `trainAt()`, `trackOf()`, `carPose()`, a ride's `rideAt()`), drawn by `tube3d.ts` (a lazy chunk, loaded and drawn
  only while you're down in a station or riding, index.ts), ridden from a **Tube** door on each platform
  (`PLAT_DOOR` along from its middle) through `tube-ui.ts` (the raised metro's card and ride bar). Since 4h that card is
  both lines' at every station (`data-trip`): a trip to the other line (`trips.ts`: `tripOf()`, `tripTime()`,
  `CHANGE_AT`) rides to The Trenches, changes under a fade and rides on; the stations are places (`TUBE_SPOTS`) and on
  the world map.
- **`?bench` views**: `south-circus`, `south-high`, `south-village`, `ends-home` (the compound from the High Road's
  end), and inside it `ends-room` (his lounge) and `ends-den` (his basement).
- **Degen's home** is the compound (`docs/home-plan.md`, `docs/ends-far-west-plan.md`): `home.ts` on `endsfar.ts`'s
  `PLOT` and `GATES` (all that file is now), its gates on Gate Lane at `HEAD`; the wall and gates, the double garage
  (`CAR_HOME`, `BIKE_HOME`, `HOME_GARAGE_DOOR`), the workshop (`docs/workshop-plan.md`: 9.2 by 4.8, walked into through its roller door; `WORKSHOP_BAY` the lift your car comes to while its menu is open, `WORKSHOP_BIKE`, `WORKSHOP_THINGS` its fittings, `HOME_WORKSHOP_DOOR` the prompt at its console inside, `WORKSHOP_VIEWS` the menu's camera by part), the house with its room
  (`ROOM`, `FURNITURE`, `HOME_PORTALS`, `HOME_USES`: the wardrobe and the stash; `DEN_SEAT`, his chair at the den's
  trading desk, where every visit starts sat (the owner's call, 2026-11-30), the first visit's after the waking scene (`docs/guide/film.md`), up out of it onto `DEN_WAKE` when you
  first move (`DEN_CHAIR_RECT`, moments.ts `chairMark()`); `HOME_WAKE` and `SOFA_SEAT`, the room's spot by the sofa
  where he woke before (Getting started's walk there still lands there), `HOME_WAITS`, the ways out that wait while the street loads, and
  the room's curtains, `ROOM_WINDOWS`, `CURTAIN`, `curtainPanels()`, drawn by home3d.ts `addCurtains()`, following
  spawn.ts `curtains`: `docs/spawn-plan.md`; at night their glass goes dark, `NIGHT_PANE`, and he's lit by the lamps,
  sky.ts `LAMPLIT`) and its roof terrace (`ROOF_Y`,
  `TERRACE`, `ROOF_THINGS`, `onRoof()`, `roofWall()`, groundheight.ts's `homeroof` layer), drawn by `home3d.ts`
  (registered by `south3d.ts`), its windows lit at night (`LIT_GLASS`, the middle one upstairs off), pools of light
  at night by the gates' lamps, the garage and the front door (`HOME_POOLS`, drawn by `south3d.ts`). A new thing in the
  room goes in `FURNITURE` (homerooms.ts), on the terrace in `ROOF_THINGS`. **The upgrade** (the owner's call, 2026-11-18) is planned in
  `docs/compound-plan.md`: the outside done up with his neon, the ground floor refitted, an upstairs (a bedroom, an
  office with a desk), a trophy wall, a basement trading den; nothing built until its phase is signed off.
  Phase 1 (the outside) is built: black steel and his neon (home3d.ts `STEEL_BLACK`, `HIS_NEON`, his D by `mark()` on
  the gate pier's plaque and in the paving), a hoop on the garage's pier, and the yard's lit bollards and the planters
  by the front door (home.ts `BOLLARDS`, `PLANTERS`, in `HOME_SOLIDS`).
  Phase 2 (the ground floor refit) is built: the lounge, kitchen island and hall in `FURNITURE`, the open stairs, and
  the trophy wall (`hometrophies.ts`: `trophies()` from the save, the `SHELF` feed set by tycoon-boot.ts; drawn on the
  main thread by home3d.ts `trophyWall()`, added by south3d.ts). The bottom shelf ends with the Emporium's laser tag
  badge (`BADGE_TIERS`: bronze, silver, gold by the best round, its empty stand till the first tier).
  Phase 3 (the upstairs) is built: the house's floors by height (home.ts `homeLevel()`, `UP_Y`, `UP_CEIL`;
  `homeWall(x, z, r, y)`, `homeFloorY()` for groundheight.ts's `home` layer, `homeCamera(y)` for walk.ts), `UPSTAIRS`
  (the landing, bedroom and office), the stairs re-routed room ↔ landing ↔ terrace (`HOME_PORTALS`, each with its
  `level`), and the office's desk (`home:desk`, the business card). A new thing upstairs goes in `UPSTAIRS`.
  Phase 4 (the basement, his trading den) is built: the `base` floor (`BASE_Y`, `BASE_CEIL`), `BASEMENT`, the steps
  down from under the stairs (`home:cellar`, `home:cellarup`), drawn in the room's batch (home3d.ts `basement()`), the
  trading desk's screens on the main thread (`denCharts()`, made-up charts, nothing legible). A new thing down there
  goes in `BASEMENT`.
  Phase 5 (the terrace and polish) is built: the outdoor sofa, the telescope, his sign at the east rail, a third
  planter (`ROOF_THINGS`); `?bench` views `ends-room` and `ends-den`.
  Phase 6 (the kingpin compound, the owner's call after seeing Phase 1) is built: the loft shell in charcoal brick and
  steel (home3d.ts `house()`, `houseLights()`, home.ts `FIRE_ESCAPE`, `WALL_H` 1.8), the gatehouse and the crest gate
  (`GATEHOUSE`, `GATE_LEAF`, `wall()`, `gatehouse()`), the fountain and palms on the drive (`FOUNTAIN`, `PALMS`,
  `showpiece()`), the pool and cabana on the east lawn (`POOL`, `LOUNGERS`, `CABANA`, `poolside()`) and the helipad on
  the garage's roof (`HELIPAD`, `helipad()`, looks only). Their solids are in `HOME_SOLIDS`. The plan is complete.
  **The interior** (the owner's call, 2026-11-19) is planned in `docs/interior-plan.md`: the house fitted out to a high
  standard in a dark luxe palette (home3d.ts's colours under "The house's palette"), a phase at a time. Phase 1 (the
  lounge and the vault) is built: the media wall on the west wall (`FURNITURE` `media`, home3d.ts `media()`: the telly
  mounted over a long fire, lit niches), the corner sofa facing it with its chaise, an armchair and an arc lamp, the
  trophy wall past the media wall (he woke facing west at it, `HOME_WAKE`, `SOFA_SEAT`, until he woke in the den's
  chair). The stash is a vault door in
  the den's north wall (`BASEMENT` `vault`, `home:stash` on the `base` floor).
  The rooms' lists (`FURNITURE`, `UPSTAIRS`, `BASEMENT`) are in `homerooms.ts`, out of the boot (the owner's call): laid
  out by `houseRooms(HOUSE_GEO)` (it imports nothing, so the boot's modules aren't split), fetched as the city starts
  (index.ts), handed to `homeWall()` by `setRooms()`; waking waits for them. A new thing in a room goes there. Phase 3
  (upstairs) is built: the dressing room off the landing (the wardrobe's prompt, `WARDROBE_RECT`), the bedroom past
  it, the bathroom behind the landing (`DRESS_X`, `BED_DOOR`, `BATH_DOOR`, `BATH_Z`). His wardrobe in the dressing room
  (`docs/house-detail-plan.md` Phase 1): garments.ts (DOM-free) says what hangs and how each top is cut (`CUTS`,
  `railOf`, `foldedOf`, `shoesOf`, `hatsOf`); home3d.ts `homeWardrobe()` (from south3d.ts) draws them from his look,
  heard through `LOOK_FEED` (index.ts sets it from the profile): his top face out in the rails' west bay on a peg
  off the back panel, his bottoms folded over its hanger, the rest side on along the rail, every style of shoe in
  pairs on the shoe wall, every hat on the cap rail, his first; drawn again only when that look changes, shown only
  while the camera is upstairs in the house. Phase 2 (the kitchen and dining)
  and Phase 4 (the boot room, the laundry, the den in the palette) are built. Phase 5 (polish): his art, made-up shapes
  in his colours under brass picture lights (home3d.ts `art()`, its looks `Look`: over the bed, in the office, on the
  landing, in the den), brass wall lights by the front door (`sconce()`), reading lights on swing arms over the
  bedsides, tall plants (`potted()` draws a plant 0.9 or taller as a tall one: the lounge's front corner, the bedroom,
  the landing). They reuse the palette's colours: the house's draw calls didn't change.
  **The house rebuilt** (the owner's call, 2026-11-23) is planned in `docs/house-plan.md`. Phase 1 is live: `HOUSE`
  is 10.4 by 7.5 (it was 9 by 6.5), its back and west wall where they were, grown east and north; the front door in the
  middle of its front, the side door on its east wall. The east lawn starts `LAWN_SET` back from the house's front so
  the bollards (four by the house, three along the north strip and two either side of the workshop's door) stand clear of the drive. The rooms are re-laid in
  `homerooms.ts` with room to breathe. Phase 2 (the turned stair, walked) is live: `STAIR` in `home.ts` (the stair
  hall in the front east corner, its two flights, the half landing, the spine, the stair's window), its floor
  `stairY()` (asked through `homeFloorY()`), its rails `stairRails()` (in `homeWall()`), the camera open over its well
  (`homeCamera()`), its foot waiting while the street loads (`STAIR_GATE`, set by index.ts with the curtains); drawn by
  home3d.ts `stair()` and `upStair()` (with the roof's steps, `ROOF_STEPS`). Nothing in the rooms' lists stands in
  its well (tests). Since docs/den-plan.md Phase 2 (the showpiece) the treads float (`TREAD` thick, housed in the
  east wall and the spine, no risers), a warm strip under each nosing and its pool on the tread below
  (`homeGlow()`), and the rails are glass with a brass rail
  (`glassRail()`, the panes in `STAIR_GLASS`, one material near only) on the stair and round the landing's gallery;
  the den's steps are in the den's look (`DEN_TREAD`, `DEN_NOSING`, a galvanised pipe rail `DEN_PIPE`, a bulb over
  the turn). The house's light (docs/den-plan.md's light and mood phase) is all in `homeGlow()`'s one additive mesh,
  shown from the basement's top to the upstairs ceiling: the lamps' pools on both floors, the coves (`cove()`,
  `POOL_COVE`, a wash on each outer wall's face in front of the cornice) and, at night, the painted surfaces lower
  (`NIGHT` 0.66) so the lamps carry the rooms; the phone tier keeps only the bigger pools. Sitting and using things (that plan's Phase 4): the
  seats he sits on, `homeSeats()` (walk.ts `nearestHomeSeat()`); the tellies always on, `homeTellies()`; a light switch
  per floor, `LIGHT_SWITCH` and `homeLights` (the prompt `home:lights`), the lamps one material `LAMP` dimmed by floor
  (`byFloor()`, the pools flagged by `lampFlag()`). In the den the walk camera keeps under its joists and duct (home.ts
  `DEN_CAM_TOP`, walk.ts; the owner's call, 2026-12-01: `docs/interior-shots/den-camera.png`). On the den's steps, the
  stair and just out of the den's door (`onDenWay()`, `DEN_CAM`; the owner's report, 2026-12-27: it squashed into him and
  he disappeared) it sinks into the well behind him as he climbs and tips up to him, may come closer to a wall, and he's
  always drawn; its boxes there are one set from top to bottom (`homeCamera(y, true)`), and the joists' ceiling holds
  it only in the den itself (`denCamTop()`). Phase 3 (the den's and the roof's steps, walked) is built: `DEN_STEPS` and `denY()` (down through
  the den's door under the second flight, turning under the stair to the basement's floor), `ROOF_STEPS` and
  `roofStepY()` (up from the landing to a platform in the hatch, out over `HATCH_WAY`); `homeFloorY()` takes the highest
  floor he's on where they stand over one another; drawn by home3d.ts `denSteps()` and `upStair()`. The house's only
  fades are its doors out. Phase 4 (the modern villa outside) is live: home3d.ts `house()` under "The modern villa"
  (`RENDER`, `VILLA_STONE` to `BASE_TOP`, the roof's edge `EDGE_OUT` with its timber `SOFFIT` and steel coping, the
  windows' surrounds `REVEAL` and stone sills, the front door's stone portal and `CANOPY` with his mark lit on it, the
  bedroom's glass `BALCONY` (looks only: its window a door down to the floor in `houseWindows()`), downpipes, vents).
  The garage, workshop, gatehouse and wall keep the loft's brick (`LOFT_*`).
  Phase 5 (the detail inside) is live: home3d.ts `finish()`, every floor, in paints the room's batch already has (no
  new draw calls; near only, the phone tier without the small things): walnut architraves round the doorways (the front
  and side doors' on the walls' faces, upstairs' round both faces of the partitions), a black steel lining and a
  plastered head over upstairs' open doorways, skirting along every wall and round the partitions, a stepped cornice
  round the ground floor's and upstairs' ceilings (the den's LED strips are its edge), black steel column radiators
  under the front windows (a low slim one under the dressing room's), brass switches by the doors and sockets low on
  the walls, a lever on the side door. The hall's console stands at the stair's foot on the east wall now
  (`FURNITURE`), a tall brass-framed mirror over it; the counter has its black marble splashback, the island its
  drawers' brass pulls; the stair's warm lights are in the east wall by the first flight's treads (`stair()`).
  **The garden furnished** (the owner's call, 2026-11-25) is planned in `docs/garden-plan.md`: resort luxe, the yard's
  paving patterned with trees in planters, lit stepping-stone paths on both lawns, an outdoor kitchen on the east lawn
  and a firepit on the north-west lawn, a phase at a time. Phase 1 (the yard) is live: the paving's pattern is
  south3d.ts `yardBands()` (pale `STONE.path` panels, `STONE.edge` bands on a 2.4 grid, a border, the drive framed),
  his D before the garage inlaid in black steel, six trees in planters (home.ts `YARD_TREES`, `YARD_TREE`, in
  `HOME_SOLIDS`; home3d.ts `gardens()`). Phase 2 (the paths, lit) is live: home.ts `GARDEN_PATHS`, `pathStones()`,
  `STONE_SIZE`, `PATH_LIGHTS`, `PATH_LIGHT` (solid, their pools in `HOME_POOLS`), drawn in `gardens()`.
  Phase 3 (the outdoor kitchen and the firepit) is live: home.ts `KITCHEN`, `KITCHEN_STOOLS`, `PERGOLA`,
  `PERGOLA_POSTS`, `FIREPIT`, `fireBench()`, `FIRE_CHAIRS` (solid), drawn in home3d.ts `kitchenAndFire()`; the flames
  are `firepitFlames()` on the main thread (south3d.ts), shown only near and outside the house, still under reduced motion.
  It and the den's screens (`denCharts()`) are one-instance meshes whose count is set in `onBeforeRender` from the
  camera, not by a tick (a still city's ticks run once): out of place they draw nothing and count no draw call.
  Phase 4 (the review) is signed off, and the plan complete: shots by day and true night on desktop and a phone, and the garden measured alone on
  the phone tier (no measurable cost); the plan has the numbers.
- **What was here before** (the estate's brutalist blocks with their decks, lifts and stair towers, the church, the
  parade, the subways and well, the common, the west rows, the far west's bungalows and allotments) was taken up for
  the re-laying, the owner's call: its plans (`docs/estate-plan.md`, `docs/ends-west-plan.md`,
  `docs/ends-far-west-plan.md`) are the history of how it was, not what stands now.

## Endswood repaired (docs/endswood-repair-plan.md, the owner's calls, 2026-12-03)

- **The closes that served nothing are gone** (`south.ts` `GONE_CLOSES`: fifteen closes and Dove Crescent, none with
  a house on it), their footpaths and bollards with them. The web is kept twice: `LAID_STREETS` is the web as grown
  (what the terraces, semis and shops were laid round: `laidBlocks()`, so no house moved), `SOUTH_STREETS` the web
  as it is. `blockNow()` gives a laid lot its block in the web as it is. The roads' beds (`southground.ts`) are still
  built from every street as grown (`BED_STREETS`), so the land's heights didn't change under anything standing.
  The closes kept: Fern, Ivy, Linden, Nettle and Sedge Closes; the crescents kept theirs.
- **Poppy Gardens and Larch Gardens are one street** (`POPPY_GARDENS`, id `south-poppy`; `JOINED`): two closes whose
  heads were a garden apart joined into a through street, which gave the bungalows the frontage for even rows.
  Larch's old footpath is a cut-through from it to Alder Crescent (`OF_JOINED`); Alder Crescent, both ends on
  Bramble Lane, has no path of its own (`NO_PATH`).
- **The bungalow quarter is laid in rows** (`council.ts` `layBungalows()`, `BUNGALOW_ROW`): along each kerb of a
  bungalow block, spaced evenly over each clear stretch, square to the street, whole plots asked (never one on
  another, on a footpath, a turning head or a corner's wedge). Their gardens are capped (`villageplots.ts`
  `PLOT.bungalowRear`, `bungalowSide`), so each is a rectangle with a fence of its own; a garden's tree stands inside it.
- **The bungalow quarter done up** (the owner's ask, 2026-12-08, `docs/bungalows-plan.md`, all phases built;
  `bungalowdress.ts`, DOM-free, tested in `tests/bungalowdress.test.ts`; drawn by council3d.ts `bungDetail()`,
  `bungFront()`, in the estate's chunk):
  - **The front laid right:** the drive in front of the garage and the path in by the porch, along to the step, where
    the front wall is gapped for them (villageplots.ts `gapsOf()`). Both, and the dropped kerb, had been drawn mirrored,
    off the gaps. `SPOT` holds where everything is on the drawn bungalow; `at()`, `uOf()`, `xvOf()` turn its frame.
    The drive, path and beds are laid a centimetre over the lawn (`LAID`): the lawn's long faces and their short ones
    are split differently when lifted onto the rolling ground, and closer than that they flickered from above.
  - **The build** (`bungDetail()`): a plinth course, a soldier course over each front window, ridge and hip tiles,
    the chimney's cap, hoppers, the door's panels, glazed light and brass, the porch's lead edge, a coach lamp, the
    garage door's handle and weather strip.
  - **Each one's own** (`BUNG_DRESS`, seeded by its id): the drive concrete, tarmac, block paving or two strips; the
    front garden a border along the wall, a rockery, gravel or paved; a small tree, a conifer or a bird bath; curtains,
    nets or blinds; pots, a hanging basket, milk on the step, a gnome, a dish; at the back a bench against the wall or
    a table and chairs, a barbecue, a greenhouse where there's room in its own garden, a feeder, washing on the line.
  - **Solid** (`BUNG_SOLIDS`): the baths, trees, conifers, rockeries, greenhouses and barbecues; every door reached
    from the pavement and every garage up its drive.
  - **Its people by day** (`BUNG_IDLE`, `BUNG_MOVERS`): someone over the border, someone on the back bench,
    neighbours over the wall, and people walking home along the pavement, up the path and in (`WALKS`).
  - **On phones:** the build's course, soldiers, tiles and cap and the gardens' floors; not the fine detail.
- **The flats' court** (`council.ts` `GONE_SEMIS`: the seven semis on the estate's paving, `LAID_SEMIS` as laid;
  `rampartcourt.ts`, DOM-free, `tests/rampartcourt.test.ts`): two planted beds along Fennel Way's north side
  (`COURT_BEDS`: two under the slab, a narrower one west of the community centre), a pavement's width off the kerb,
  edges wandering, trees in them, a path worn across from the stair cage, benches on the paving (not on phones);
  `RAMPART_COURT_SOLIDS`. Drawn by southblocks3d.ts in a site of its own. The corner shop on the road's south side
  faced the close that went: it has a paved apron and a path to Fennel Way's pavement (`council.ts` `SHOP_PATHS`,
  any corner shop whose front is off the road gets one).
- **Junction mouths** (`south3d.ts` `mouthOf()`): each crossing's mouth is a fan out to its arms' edges, the corner
  between two arms rounded by a fillet (`FILLET`), in place of the round disc (kept only by the Circus and where a
  slab's cut meets it). **Turning circles** are rings of short faces (`fineDisc()`) on a level bed
  (`southground.ts`: a bed piece per circle), so the ground can't stand through them.
- **Pavements** (`world.ts`, the `south` ref's branch): the sidewalk ring and the lot inside it are laid side by
  side, sharing an edge (`ring()` hands back its inner edge), not one over the other, so the rolling ground can't
  tear one through the other.
- **Verges** (`south3d.ts` `vergeWidths()`, `vergeOf()`, `VERGE_W`): where a street has open land beside it (no
  block), a strip of dry grass along its edge, tapering to nothing at each end of a stretch, a few centimetres over
  the land (`VERGE_UP`: a hair over it, the rolling ground stood through), so a lane through the fields has a soft edge. Hedges are fieldhedges.ts's, as before.
- **The brook** (`south3d.ts` `offBridges()`): its banks are two strips beside the water, not under it, and both stop
  at a bridge's deck, so nothing of the brook lies over a road.
- **The brook done up** (`docs/brook-plan.md`, the owner's pick, 2026-12-10; `brookdress.ts`, DOM-free, tested in
  `tests/brookdress.test.ts`; drawn by `brook3d.ts`, its own lazy district, `LAZY_DISTRICTS` id `brook`, `BROOK_LAND`,
  a site a tile and one for the bridge): pale shallows along the water's edges (`SHALLOWS`), stones breaking the
  surface with a riffle behind each (`STONES`), lily pads below the village (`LILIES`), reeds and rushes in clumps at
  the edge (`CLUMPS`, fewer on phones), pebble beaches on the inside of the bends (`BEACHES`), willows and alders at
  their spots (south.ts `WATERSIDE`), stepping stones in the fields to the west (`STEPS`) with a worn path to them from
  Church Road's field gate (`FIELD_GATE`) and on along the south bank to the rec's west corner (south.ts `BROOK_WALK`,
  `PATH_N`, `PATH_S`; the countryside's trees keep off it and the waterside trees, landuse.ts `brook-walk`,
  `brook-tree`), Southfold Lane's bridge faced each side with a dark arch over the water (`BRIDGE_FACES`, drawn at the
  land's own heights, `lift: false`) and a pier at each parapet's end (`BRIDGE_PIERS`), ducks and a heron, an angler
  on the south bank by day (`ANGLER`, the crowd's `fish` act), two at the stepping stones by day and a walker on the
  bank path (`BROOK_IDLE`, `BROOK_MOVERS`). What lies on the water is over a centimetre clear of it (`ON_WATER`), as is
  the path over the ground (`ON_GROUND`). The trees' trunks are solid (`BROOK_DRESS_SOLIDS`).
- **Footpaths wander** (`south.ts` `wander()`): a path grown straight is a shallow S between the same two ends (its
  swing its own, `SWING`, about a metre at most: tuned to stay clear of the houses and yard walls beside it). `LAID_FOOTPATHS` is still the straight ones the houses were laid round.
- **The allotments** (`council.ts` `ALLOTMENTS`): the edge away from the brook wanders; the beds are raised and
  boarded (`council3d.ts` `BED_UP`), not soil a hair over the lawn; a worn track (`ALLOTMENT_TRACK`) runs from the
  gate to the nearest street's edge.
- **Hedges along Southfold Lane** (`fieldhedges.ts` `BOUNDS`, `SOUTH_AREA`): the lane's open stretch south of the
  village has the fields' hedges both sides, gated, clear of the brook, the rec ground and Lot 9.
- **Back alleys keep off the pavement** (`southterraces.ts` `ALLEYS`): an alley is kept only where it's inside its
  block's sidewalk too (it was read as a slab dropped on the pavement at tight corners); about three houses in four
  have one now.
- **The back alleys done up** (the owner's ask, 2026-12-08, `docs/backalleys-plan.md`): the data `alleydress.ts`
  (DOM-free, drawing-only, tested in `tests/alleydress.test.ts`, seeded by each house's id): `STRIPS` (each house's
  alley strip and the way `out` across it), `JOINS` (a bend's gap between neighbours' strips filled), `FILLS` (where two
  rows back onto each other: the house `across`, the ground between `paved` where there's any, once a pair),
  `PATCHES` (the grass left shut in by alleys and yards where alleys meet at an angle or rows splay apart, paved: found
  on an `ALLEY.cell` grid outward from the alleys' edges, none reaching a pavement, none over `ALLEY.patchMost` by much),
  `CHANNELS` (down each strip's middle, or a back street's, drawn by one of its two rows: `drawsBack()`; carried on to
  the next house's where they don't meet, where it stays on the alley), `DRAINS`, `WEEDS`, `ALLEY_DRESS` (each house's `binsOut` and `cat`), `BINS_OUT`, `CATS`,
  `LINES_ACROSS` (wall to wall over a back street, `ALLEY.lineH` up, the hems over `ALLEY.hem`), `ALLEY_LAMPS` (on a
  wall's end, the head out over the alley, lit at night), `ALLEY_BOLLARDS` (at each open end), `onAlley()`,
  `ALLEY_SOLIDS` (the bins out and the bollards, joined by village3d.ts `register()`). Drawn by `alley3d.ts`
  `drawAlley()` from village3d.ts `drawGround()`, each house's piece in its own site: the setts (`STONE.setts`), joins,
  back streets, patches and channel everywhere; the lamps and bollards everywhere; the weeds, drains, bins out, cats and
  washing near only, not on phones. A house with its bins out has none in its yard; the yards' gates are painted to
  match each house's front door (gardenkit3d.ts `sideGate()` takes a paint).
- **Outside Degen's gates** (`docs/gates-plan.md`, the owner's picks, 2026-12-28: street art and graffiti, no
  showpiece): a lazy district of its own, `gates` (`GATES_LAND` in south.ts). `gatesquare.ts` (DOM-free, tested in
  `tests/gatesquare.test.ts`) is what stands there, its solids (`GATE_SOLIDS`, joined with the chunk) and people
  (`GATE_IDLE`, `GATE_MOVERS`: eight, the crowd's last spare slots); `gatesart.ts` the walls' pictures on one canvas
  (`ART`, `ART_MAT`, `artUv()`), `gatespaint.ts` the paints, `gatesquare3d.ts` the drawing:
  - the junction (`ROAD_D`, `CROSSINGS`), the kerbs' blocks (`KERBS`), the paint trails (`TRAILS`);
  - the compound's lane walls (`WALL_RUNS`: "Trenches" north, "Sector 7" south), climbers, cats, tubes of light; his
    portrait on `house-50`'s end wall, "GM" on the shops' end wall;
  - Sparkle Hand Wash (`WASH`, `washAt()` its frame; the shop itself stays `highroad.ts`'s): bays, dividers, vacuums, the
    cars (`WASH_CARS`), the duck on the canopy (`DUCK`), the bubbles (moved by the tick only when seen);
  - the painted yard on the green north of it (`yardRing()`): the free wall, seats, the quarter pipe (`RAMP`), the coffee
    cart (`CART`), trees and flowers in drums; the strings of lights (`POLES`, `STRINGS`) over it and the junction.
  - The paint on the ground is neon at 0.9 by day and 0.62 at night, so it shows after dark; `ROAD_Y`, `WALK_Y`, `YARD_Y`
    are its levels, each layer a few millimetres over the last.

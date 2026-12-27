# Ironside Works

Part of the project guide (`CLAUDE.md` is its index); keep it up to date when what it describes changes. The plan,
with the owner's answers, the survey, the signed-off map (`docs/industry-map.png`, redrawn by `npm run industrymap`)
and every phase and step, is `docs/industry-plan.md`. It is being built by the nightly build loop
(`docs/build-loop-plan.md`).

- **Ironside Works** (the owner's name; the owner's call: the industrial quarter in the west, on the south bank past
  Riverside Raceway, between the riverside road and the wall; made up; worn and smoky, sodium-lit; no trains; the
  power station's chimneys to about 25, everything else under the old roof's cap). **Phase 1 built (the land and the
  streets); Phase 2 on to come.** Today it is its streets, sidewalks, worn concrete yards, footpaths and lamps, with
  the traffic round its ring: nothing stands on it yet.
- **Its data is `industry.ts`** (DOM-free, `tests/industry.test.ts`), in fixed world numbers, today's (as the Docks':
  no `SOUTH_SHIFT` or `WIDEN` to add; nothing in it reads the edge, so it's the same at both sizes of world):
  - **The land:** `IRON_EDGE`, a wandering outline (x about -750 to -594, z 143 to 344), a street's width off the
    raceway and clear of the wall; `IRONSIDE_RECT`; `inIronside(x, z, m)`.
  - **The streets** (`IRON_STREETS`, one lane each way): **Ironside Road** (`iron-road`) leaves the riverside road
    (`ew4-w`) at a junction of its own (`JUNCTION`, x -636) and runs round the east of that road's turning loop to
    its ring (`iron-ring`, a closed loop round the power station's land, its corners eased by `rounded()`
    but where a street meets it); three lanes off
    the ring into the yards (`IRON_LANES`: Tank Lane `iron-works`, Breakers Lane `iron-scrap`, Depot Lane
    `iron-depot`). `IRON_CROSSINGS` (five, no lights). The turning loop and its stub keep their own ground
    (`LOOP_CLEAR`): the loop is there only at today's size of world, which is why the road doesn't leave from it.
  - **The blocks** (`IRON_BLOCKS`, outlines inside their sidewalks, turned as the street plan's): `iron-core` (the
    ring's inside: the power station), `iron-north` (the water works), `iron-west` (the cannery, the sawmill, the
    scrapyard), `iron-south` (the tip, the depot, the cottages), `iron-east` (the foundry, the knoll, the cement
    works). The lanes run into their blocks, which are cut round them. Their outlines come from the streets' own
    lines (`offsetLine()`), so a street that moves takes its kerbs with it; where two meet on the ring's outside their
    sidewalks just touch (`seam()`).
  - **The footpaths** (`IRON_PATHS`, `PATH_W`): one on from every lane's end, and round the back of the knoll and the
    cottages: nowhere a dead end on foot. `IRON_BOLLARDS`: a pair where each leaves a street or a lane's end, on the
    sidewalk, solid (`IRON_SOLIDS`, in `SOLIDS`).
  - **The lamps** (`IRON_LAMPS`: x, z, the arm's way, the foot's height): along Ironside Road's sidewalks, a side in
    turn, clear of the crossings and the paths' mouths; sodium once `lampStyle()` knows the quarter (step 1c).
- **In the city** (step 1b): `cityPlan()` pushes its streets, crossings and blocks (ref `ironside`) after the country
  roads are split, as it does the golf club's drive, so the riverside road stays one country road; `ruralfence.ts`
  opens that road's fence at the junction (`IRON_GAP`). The traffic's routes (routes.ts) take the road, the ring and
  the lanes by themselves. Its area is `ironside` in `areas.ts` (an `industry`, as the Docks: no hedge or wall along
  its yards' edges, a gravel bank); world.ts draws its slabs as the Docks' (grey kerbs, worn concrete yards). Its land
  is in `KEEPS` (landuse.ts: the outskirts' trees keep off it; the pines between it and the raceway stay as its
  belt), its ground in `INFLUENCES` (ground.ts: worn round it, gravel at its edge, by `ironDist()`), its lamps placed
  at the boot (index.ts), sodium (`SODIUM_AREAS`, lampmix.ts) cobra heads (`lampStyle()`). The bench has two views of
  it (`ironside`, `ironside-road`).
- **Past the old edge:** more than half of it stands west of x -680 (`EXT`), on the strip out to the wall: the
  owner's call and signed-off map. `tests/wall.test.ts` and `tests/layout.test.ts` take it as an exception by name;
  everything else still stands inside the old edge. The seam map (`landMap()`) stops at x -680.
- **Drawn by `industry3d.ts`**, its own chunk (`LAZY_DISTRICTS`, loaded as you approach), as sites: the asphalt
  (Ironside Road from the riverside road's edge; the ring a hair over the streets that meet it; each lane on past its
  end to its kerb, a turning head), a worn yellow centre line down the road and round the ring (none at the junctions,
  none on the lanes), the footpaths over the yards, the bollards (near only). Each street's two edges are worked out
  along its whole line, so its bends are mitred from end to end.
- **The power station** (Phase 2, built): its data is `ironpower.ts` (DOM-free, `tests/ironpower.test.ts`), on the
  ring's inside (`iron-core`): `HALL` and `BOILERS` (the turbine hall and the boiler house against its south wall),
  `CHIMNEYS` (two, to 25: the only things in the quarter over the old cap, the owner's call; `CHIMNEY`, `FLUES`,
  `FLUE_LEGS`), `FUEL_YARD` (its wall `FUEL_WALL`), `HEAPS` and `CONVEYOR`, `SWITCHYARD` (its fence `SWITCH_FENCE`)
  with its `TRANSFORMERS` and `GANTRIES`, and `PYLONS` (out of the switchyard and east across the open land south of
  the raceway to its service road; `WIRE`, three wires a span). All of it is solid (`HALL_SOLIDS`, `YARD_SOLIDS`,
  together `POWER_SOLIDS`, in `SOLIDS`). The land under each pylon is in `KEEPS` (`PYLON_KEEPS`: no tree or hedge, and the
  open land's rolls level round it).
  **Drawn by `ironpower3d.ts`** (`registerPower()`, called from industry3d.ts), a site each for the hall, the boiler
  house, each chimney with its flue, the fuel yard with the conveyor, the switchyard, each pylon, and each half span of
  wires. Plain brick (the wall atlas's bricks come with a tenement's windows), windows lit at night
  (`ironside-glass`), a small red lamp at each chimney's top; bars, ribs, rungs, pipes, the fence's mesh and the
  pylons' lattice near only, phones leaving out the finest. A pylon past the yards stands on the ground, not the slab
  (`footY()`). The chunk loads from 160 out of the quarter and of the pylons' line (`IRON_REACH`, `POWER_REACH_X`,
  districts.ts), so the chimneys stand from the raceway and across the river. No sign names it: the plan gives no copy.
- **The water works** (Phase 3, built): its data is `ironwater.ts` (DOM-free, `tests/ironwater.test.ts`), on the
  north block at Tank Lane's end: `TANKS` (three round settling tanks, `TANK`), `PUMP_HOUSE`, the `INTAKE`'s line to
  a `HEADWALL` on the river's bank with a valve `CHAMBER` by the pump house, and `BANK_WALL`. All solid
  (`WATER_SOLIDS`, in `SOLIDS`: a box round each tank, so its water isn't walked on); the headwall's land in `KEEPS`
  (`HEADWALL_KEEP`). **The river's south bank is a wall along `BANK_WALL`** (22 long, at the headwall): river.ts
  `BANKS` has the south bank's stretch out of town in two pieces either side of it, on one phase, so the bank wanders
  as it did but for easing down to the wall there. At today's size of world the riverside road ends at its loop east
  of the intake; in the wide one it runs over the buried pipe, the headwall and the chamber clear of its line.
  **Drawn by `ironwater3d.ts`** (`registerWater()`, called from industry3d.ts): a site each tank, one for the pump
  house with its pipe and chamber, one for the headwall (on the ground, not a slab). It shares the power station's
  lit glass (`GLASS`, ironpower3d.ts). The scrapers' arms stand still (their turning is Phase 6's).
- **The factories and the depot** (Phase 4: built): its data is `ironworks.ts` (DOM-free,
  `tests/ironworks.test.ts`): `WORKS`, five works (`foundry`, `cement`, `cannery`, `sawmill`, `depot`), each its name
  (the owner's pick, 2026-12-25: IRONSIDE FOUNDRY, GREYSTONE CEMENT, SILVERFIN CANNERY, LARCH & LOWE TIMBER, IRONSIDE
  HAULAGE), its block, its paint, its sheds (`Shed`: a rect, eaves and top, a roof `saw` / `gable` / `flat`, its doors'
  side, an open side) and its board's place; and each one's own: `STACK`, `SILOS` and `GALLERY`, `CAN_TANKS`,
  `TIMBER`, `WEIGHBRIDGE`, `HUT`, `TRAILERS`. All solid (`WORKS_SOLIDS`, in `SOLIDS`; the weighbridge is driven
  over). **Drawn by `ironworks3d.ts`** (`registerWorks()`, called from industry3d.ts), a site a works: `shed()` is the
  kit (a works' colours, its roof's kind, doors, high windows, an open front) and `board()` hangs its name from one
  sign atlas (`ironside-signs`, a cell a works, in `WORKS`' order); then each works' own things. The foundry's doors
  stand ajar on a glow (`ironside-forge`: dim by day, a furnace's orange at night). It shares the power station's lit
  glass. A new works is a new entry in `WORKS` (and a cell in the atlas follows by itself, to eight).
- **The scrapyard and the tip** (Phase 5): `ironscrap.ts`
  (DOM-free, `tests/ironscrap.test.ts`). `YARD` on the west block, its `GATE` at Breakers Lane's end, `FENCES` round it
  but for `GAPS`; `STACKS` of crushed `SHELL`s, `CRANE` (its grab at `GRAB_AT`), `BALER`, `BALES`, `TYRE_HEAPS`;
  `SCRAP_SOLIDS` what's solid (in `SOLIDS`). **Drawn by `ironscrap3d.ts`** (`registerScrap()`, called from
  industry3d.ts), two sites: the fence, its scrub and the stacks; the crane, the baler and the heaps. `TIP` the tip's mound on the south block (`TIP_MOUND`, by ironknoll.ts's `mound()`),
  `TIP_GULLS` and `TIP_BITS` on it; drawn by industry3d.ts (`tip()`, with the knoll's `moundSkin()` and `moundLip()`)
  and walked over through groundheight.ts's `tip` layer. No name and no sign: the plan gives none. The test walks from the gate to each gap.
- **Its life** (Phase 6): `ironlife.ts` (DOM-free, `tests/ironlife.test.ts`), all from
  the clock, `STILL` the moment shown under reduced motion. `SMOKES` / `puffAt()`; the scrapyard crane's `grabAt()`
  (`CRANE_CYCLE`; one shell goes round, its ends `ENDS`); `scraperAt()`; `FORKLIFTS` / `forkliftAt()`; `gullAt()`;
  `WORKERS` standing and `SHIFTS` / `shiftAt()` / `SHIFT_PEOPLE` walking in and out every `SHIFT_EVERY`. In
  `ironlamps.ts`, the few numbers the boot needs (never import ironlife.ts from the boot: it's the chunk's): `FLOODS` the
  masts (`FLOOD_SOLIDS`, in `SOLIDS`; their pools index.ts's). **Drawn by `ironlife3d.ts`** (`registerLife()`): all the
  machines one instanced mesh of boxes (`machines()`: a part is a list of boxes and a matrix placed each frame; a new
  machine is a new part, no new draw), the smoke another; the masts are sites. The crowd's style there is `works`
  (crowdlook.ts: everyone standing about is at work, in hi-vis). The test keeps every one of them off what's solid, the streets and the footpaths.
- **Its place** (Phase 7a, the owner's pick of one): `ironside`, at the power station: ironpower.ts's `IRON_SPAWN` (where
  you arrive) and `HALL_DOOR` (its prompt, walk.ts `ALL_DOORS`), its spot in index.ts (the hall, the boiler house and the
  chimneys to click), its panel in CityMap.astro, its line in livelines.ts, its district `ironside` in maptab.ts. The
  works, the scrapyard and the water works have no pins.
- **Its sound** (Phase 6d): ambience.ts's `industry` (`WORKS_SOUND` how far it carries, `HUMS.works` the town's hum there)
  and sound.ts's hum, `clank()` and `shiftWhistle()`, the whistle on ironlife.ts's `SHIFT_EVERY`.
- **The haulage truck** (Phase 6c): routes.ts `IRON_TRUCK_WAY` (its two stops: clear of a junction, or the way there is
  a dead end) and `IRON_TRUCK_ROUTE`, always the last but the south's bus's; life.ts `ironHome()` gives it one truck in
  the depot's red (`tests/irontrucks.test.ts`).
- **The knoll** (Phase 4c: `ironknoll.ts`, DOM-free, `tests/ironknoll.test.ts`): the rise the ring bends round on its
  east side, between the foundry and the cement works. The open land's rolls go flat under and round every block and
  street (rolls.ts), so it's a mound of its own on the east block's slab: `KNOLL` (its middle, radii, height and the
  `lobes` its edge wanders by), `knollY(x, z)` its height over the slab (0 off it; `knollD()` how far out, `domeY()`
  the dome, `knollPoint()` a point by bearing and share, `KNOLL_RECT` its land), `KNOLL_SCRUB` and `KNOLL_STONES`
  (drawn only). **Walked on** through groundheight.ts's `knoll` layer (takes, on a slab). **Drawn by industry3d.ts**
  (`knoll()`, one site): its skin in four tones by where a face is on the mound (`knollSkin()`: worn grass in the sun, the shaded side, a dry patch on the crown, bare earth in patches at its foot) a hair over the slab with a lip down
  to it, scrub and stones near only. Nothing solid stands on it; move or reshape it in `KNOLL` and the test says
  what it comes too near.

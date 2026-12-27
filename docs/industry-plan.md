# The industrial quarter (the west's works)

The owner's call (2026-12-11): "I want to finish building the city", and of
the districts put forward, the industrial quarter first. This is the west
ward's missing piece from the land plan's first round
(`docs/buildout-plan.md`: "West (work): an industrial zone, the rail freight
yard, the power station, the water works, the scrapyard and landfill").

**Phase 0 (the survey and the drawing) done, 2026-12-11: the map is
`docs/industry-map.png`, signed off by the owner the same day ("Map looks
right"). Riverside Raceway is finished (2026-12-11), so Phase 1 on is open (Phase 1 done 2026-12-24, in two steps, 1a and 1b; Phase 2, the power station, done 2026-12-25 in three steps; Phase 3, the water works, done 2026-12-25 in two steps; Phase 4, the factories and the depot, done 2026-12-25 in three steps; Phase 5, the scrapyard and the tip, done 2026-12-26 in three steps; Phase 6, life, night and sound, done 2026-12-26 in four steps; Phase 7, places, the map and the review, done 2026-12-26 in two steps; Phase 8, Dorras, is the owner's call): the build loop's plan in hand
(`docs/build-loop-plan.md`, the owner's pick and standing sign-off, 2026-12-24).** Built a phase at a
time, in steps, by that loop's rules. Keep this plan and its row in
`docs/plans.md` up to date.

## What the owner asked

- **Finish the city:** new districts on the open land inside the wall.
- **This one first:** the industry, in the west, by the Docks.

Nothing else is settled yet: the name, the size, what stands in it and how
much of it is a place to walk into are the questions below.

## The land (read from the code; measured in Phase 0, below)

- **The first idea doesn't fit.** The land straight west of the Docks (x -585
  to -410, z 145 to 300) is **Riverside Raceway**'s (`SITE2`,
  `docs/kart-harbour-plan.md`, signed off 2026-11-23, Phases 0-4 built behind
  `?karts=new`). The works go round it, not on it.
- **What's left on the south bank:** from the raceway's west side to the wall
  (about x -745 to -595) and from the riverside road `ew4-w` (z 137) south to
  the Southfield road (z about 340): about **150 by 200**, a little smaller
  than the Docks. The kart plan's survey (2026-11-23) found no solids, no
  district and no streets in it, only `ew4-w` along its north edge and its
  stubs at x -654.
- **Room to grow:** south of the Southfield road, west of Endswood's ground
  (`SOUTH_GROUND_RECT`, x -440), the land runs on open to the south wall.
  Not in this plan unless the owner wants it (question 5).
- **Past the old edge:** the ground's edge is x -680 (`EXT`) and the wall's
  inner face about x -760; the golf course and the air base already stand in
  that strip. The quarter is written in fixed numbers, as the Docks and the
  raceway are, so both `npm test` and `npm run test:wide` pass.
- **The way in:** `ew4-w`, the two-lane country road along the bank, past the
  Docks and the raceway's gate. No other road reaches it today.
- **The river:** its south bank wanders freely this far west (`BANKS`,
  river.ts). The boats' lanes run past.
- **Rules already made that touch it:**
  - no mainline tracks west of the ring highway (Sector 7 Central retired;
    the Docks have rails in the cobbles but no trains): the "rail freight
    yard" needs the owner's word (question 2);
  - everything stays under the old roof's cap (`EMPORIUM_ROOF`, 12.5) but
    for the owner's exceptions: chimneys and cooling towers would need one
    (question 3);
  - the phones are near their limit (`docs/buildout-plan.md`): the quarter
    is its own lazy chunk and measured on the phone tier every phase.

## What it could be (to agree)

A working quarter in Degen's style: big sheds, pipes and steam, sodium light,
wear and rust, made-up names only, nothing threatening. Seen from the river
and from the raceway's grandstand as a skyline of its own.

- **The power station:** a long turbine hall, a pair of chimneys or cooling
  towers (the quarter's landmark), a coal or fuel yard with a conveyor, a
  switchyard, and a line of pylons carrying the wires east towards town.
- **The water works:** on the bank, round settling tanks and clarifiers with
  their slow arms, a brick pump house, an intake on the river.
- **The factories:** three or four works, each its own look (a foundry with a
  small glow at its doors, a cannery, a timber yard and sawmill, a cement
  works with silos), loading docks, saw-tooth roofs, vents and tanks.
- **The freight depot:** a truck depot with trailers, a weighbridge and a
  gatehouse; a rail yard only if the owner lifts the rule.
- **The scrapyard and the tip:** stacked car shells, a crane with a grab, a
  baler, tyre heaps, a low landfill mound with gulls.
- **The small things:** a workers' café at the gate, a bus shelter, a
  clocking-in hut, a row of worn cottages, a patch of allotments by the
  fence.
- **Its edges:** scrub, slag banks, a drainage cut and a belt of rough trees,
  so no fence runs ruler-straight and the land doesn't meet the raceway in a
  line. Footpaths through every yard's back gate: no dead ends on foot.
- **Its streets:** a works road looping off `ew4-w` (as `docks-ring` does),
  bending round the tanks and the mound rather than square.

## The owner's answers (2026-12-11: "Use your picks")

The first choice of each question below, all eight:

1. **The name:** Ironside Works.
2. **Trains:** the rule kept. A truck depot, rails in the cobbles, no trains.
3. **How tall:** one exception, the power station's chimneys to about 25.
   Everything else under 12.5.
4. **Scenery or places:** scenery first, two or three pinned places that say
   "coming soon".
5. **How big:** the 150 by 200 west of the raceway only.
6. **The look:** worn and smoky.
7. **The order:** Riverside Raceway's Phases 5-9 are finished first. Phase 0
   here (the survey and the drawing) changes nothing in the city, so it can
   go ahead of them; Phase 1 on waits for the raceway.
8. **Dorras:** contract drop-offs and one works to run, as the last phase.

## The questions as asked

The pick taken is first in each.

1. **The name.** Ironside Works / Coldharbour Works / The Foundry Quarter /
   one of your own.
2. **Trains.** Keep the rule (a truck depot, rails in the cobbles, no trains)
   / lift it for a small freight yard with wagons standing still / a working
   freight line.
3. **How tall.** One exception for the power station's chimneys, to about 25
   (well under the Emporium's 60 and the Docks' cranes) / everything under
   12.5, squat cooling towers only.
4. **Scenery or places.** Scenery first with two or three pinned places that
   say "coming soon" (as the Docks were) / places to walk into from the
   start.
5. **How big.** The 150 by 200 west of the raceway only / that and the land
   south of the Southfield road, built later as a second half.
6. **The look.** Worn and smoky, the dystopia's west ward / cleaner and
   modern.
7. **The order with Riverside Raceway.** Finish the raceway's Phases 5-9
   first, since both share `ew4-w` and the river bus / build the two side by
   side / the works first.
8. **Dorras, later.** Contract drop-offs at the works' gates and a factory or
   yard to run, as a last phase / scenery only.

## Phases

Each is small, tested, measured before and after on the phone tier (`?fps`,
`?bench`), and waits for the owner's sign-off.

### Phase 0: the survey and the drawing (done and signed off, 2026-12-11)

`npm run industrymap` (`scripts/industrymap.mjs`) reads the city's own data,
prints the survey and draws `docs/industry-map.png`: what stands there today
and the quarter's draft over it (`DRAFT` in that script: nothing in the
city's code yet). Nothing in the city changed.

**The survey:**

- **The land is clear.** From the raceway's west side (x -585) to the wall's
  inner face (x -760) there are no solids, no district and no blocks. The
  only streets are the riverside road `ew4-w` (z 137), its stub and its
  turning loop (`ew4-w-turn`, centred x -654, z 155).
- **Nothing bounds it to the south.** The Southfield road stops at x -424:
  it doesn't reach this far west. The south's ground starts at x -440, z
  335. The draft stops at about z 344 by choice, in line with it.
- **The draft's outline:** x -750 to -594, z 143 to 344: **156 by 201**,
  about 29,200 square tiles, a street's width off the raceway and 10 off the
  wall and its floodlights (one every 36 along it).
- **Past the old edge:** everything west of x -680 (`EXT`) is in the strip
  out to the wall, 70 of the draft's 156 across. The seam map (`landMap()`)
  stops at x -680, so Phase 1's tests can't lean on it there.
- **Pine woods** stand on 11% of it: a strip along the south-east (about x
  -670 to -610, z 260 to 350) and a corner by the raceway's north-west. The
  south-east strip is kept in part as the belt between the cement works, the
  cottages and the raceway; the rest is kept off (`WOODS_OFF`).
- **The ground rolls** -0.31 to 0.53: one rise, the knoll, at about x -630 to
  -590, z 210 to 260. The draft leaves it rough and bends the road round it.
- **The river** is north of the road: nothing south of `ew4-w` touches the
  bank. The water works stand on the road's south side with an intake
  under it.

**The draft** (the map's; every place is rough, for the owner to move):

- **Ironside Road** leaves the country road's turning loop on its south
  side and makes a wandering loop of its own, round the knoll on the east
  and the tanks on the north, three short lanes off it.
- **North, by the road:** the water works (three round tanks, the intake),
  the gate and café by the loop.
- **Inside the loop:** the power station: the turbine hall, the two
  chimneys, the fuel yard, the switchyard, its pylons going east south of
  the raceway to the Southfield road.
- **West, along the wall:** the cannery, the sawmill and timber yard, the
  scrapyard, the tip's mound in the south-west corner.
- **East, towards the raceway:** the foundry, the knoll left rough, the
  cement works and its silos.
- **South:** the truck depot, the cottages and allotments.
- **Four footpaths** through the back of every yard, so nothing is a dead
  end on foot.

**To settle in Phase 1** (found by the survey):

- **The join.** A street off a one-way turning loop is new: no country
  road's loop has one. If the street plan won't take it, Ironside Road
  meets `ew4-w` at a junction of its own just east of the loop, which
  stays where it is.
- **The pylons** cross the land south of the raceway (z 300 to 340), open
  today, and no part of the raceway's site.
- **The chimneys** stand 70 from the raceway's nearest corner: seen from its
  grandstand, which is the point.

**The baseline** (this build, 2026-12-11, before anything is added):

| | Now | Budget |
|---|---|---|
| The boot's code | 755.8 KB gz | 775 |
| The biggest lazy chunk (`south3d`) | 58.4 KB gz | 60 |
| The page | 23.3 KB gz | 110 |
| The styles | 47.2 KB gz | 60 |
| The baked data | 206.5 KB gz | (none) |

**The land today**, shot with the review tool (`npm run shots`, desktop, by
day; `docs/industry-shots/`): `before-east.webp` (from over the raceway's
land), `before-loop.webp` (from the turning loop), `before-over.webp` (from
above). Bare grass, the loop, the two patches of pines and the wall behind,
34 high: the chimneys at 25 stay under it.

**Left for Phase 1's own "before":** the phone tier's and night's shots and
the draw calls there (`SHOTS_BENCH=1`), taken the day the building starts,
so they're measured against the city as it stands then.

### Phase 1: the land and the streets (done, 2026-12-24)

- A DOM-free `industry.ts` with tests: the quarter's rect, the works road
  and its lanes in the street plan, the blocks, the sidewalks, the lamps
  (sodium: `lampStyle()`, `SODIUM_AREAS`).
- Its land in `KEEPS`, its ground in `INFLUENCES` (worn concrete and
  cinders from `palette.ts`), its edge in `BY_CHARACTER`, the woods kept off.
- Its chunk in `LAZY_DISTRICTS`, its builders in `serveSites()`; only what
  the boot must know at the boot.
- The snapshot extended with the new streets; nothing that exists moves.

**The join, settled (2026-12-24):** Ironside Road meets `ew4-w` at a junction
of its own at x -636, east of the turning loop, which stays where it is (the
second choice above). The loop the draft left from stands at x -654 only at
today's size of world; in the wide test the road runs on to x -914 and the
loop is there, so a street joined to it would exist at one size only. The
road runs round the loop's east side to the ring's north-east corner.

**Built in steps** (the build loop's; each its own pull request):

- [x] **1a. The data** (2026-12-24): `industry.ts`, DOM-free, with
  `tests/industry.test.ts`. The land (`IRON_EDGE`, `inIronside()`), Ironside
  Road, its ring and three lanes (Tank Lane, Breakers Lane, Depot Lane), five
  crossings, five blocks (the ring's inside, north, west, south, east), five
  footpaths (one on from every lane's end) and the lamps. Nothing in the city
  reads it yet.
- [x] **1b. In the city** (2026-12-24; everything after the data, taken
  together: blocks in the street plan with no district behind them are
  drawn as the town's, hedges and all, and a district's streets have no
  asphalt till its own chunk draws them, so neither could go live alone).
  - **The street plan:** the streets, crossings and blocks pushed in
    `cityPlan()` after the country roads are split (as the golf club's drive
    is, so `ew4-w` stays one country road; its fence opens at the junction,
    `IRON_GAP`); the traffic's routes take the road, the ring and the lanes
    by themselves; the snapshot extended with the new streets.
  - **The ring's bends eased** (`rounded()`): each corner of the draft's ring
    a short curve, but where Ironside Road and the lanes meet it. Tank Lane
    moved off a bend onto the ring's north straight, so the traffic turning
    there keeps to its lane. The blocks' sidewalks just touch where two meet
    on the ring's outside (`seam()`).
  - **The land:** its area (`ironside`, an industry as the Docks are: no
    hedge along its yards), its slabs worn concrete as the Docks', its land
    in `KEEPS` (the pines between it and the raceway stay as its belt), its
    ground in `INFLUENCES` (worn, gravel at its edge), its lamps at the boot,
    sodium cobra heads (`lampStyle()`, `SODIUM_AREAS`).
  - **The chunk** (`industry3d.ts`, in `LAZY_DISTRICTS`): the asphalt, a worn
    centre line, a turning head at each lane's end, the footpaths over the
    yards and a pair of bollards where each leaves a street (solid).
  - **Two tests written against the old edge** take the quarter as the
    owner's exception, as they do the Docks and Crestmont
    (`tests/wall.test.ts`: everything else still stands inside the old edge,
    Ironside inside the wall and clear of its foot; `tests/layout.test.ts`:
    the open land round what's built).
  - **The phone tier, before and after** (the bench's two new views,
    `ironside` and `ironside-road`, on the phone set with every district
    loaded, read from the city's own `?fps` counter): 178 draws before, 185
    after, at each; triangles the same to two places. The full `?bench`
    couldn't finish where the loop runs (a software renderer: it timed out
    twice at its hour), so its table is still owed from a machine with a
    GPU. Review shots by day and night on the phone set: the junction, over
    the ring, street level, the south side, Breakers Lane, from the turning
    loop, and far (from over the raceway).
  - **The knoll is flat for now:** the land's gentle rolls go flat under and
    round every block and street (rolls.ts), so the rise the road bends
    round is level ground till Phase 4 builds it as a mound (step 4c,
    done).

### Phase 2: the power station (done, 2026-12-25)

- The turbine hall, the chimneys or towers, the yard and conveyor, the
  switchyard, the pylons east along the road. Solids and doors with it.
- Its height checked against every flight path (the test, as the cranes').

**Built in steps** (the build loop's; each its own pull request):

- [x] **2a. The data** (2026-12-25): `ironpower.ts`, DOM-free, with
  `tests/ironpower.test.ts`. On the land inside the ring: the turbine hall
  along its north side with the boiler house against its south wall, the
  two chimneys (to 25, the only things over the old cap; checked under
  every flight, the town's and the air base's) with a flue to each, the
  fuel yard and its heaps, the conveyor up between the chimneys, the
  switchyard (its fence, transformers and gantries) and seven pylons out
  of it, east across the open land south of the raceway. What's solid is
  listed (`POWER_SOLIDS`) but not yet the city's. Nothing reads it yet.
  The draft's places are kept but for the switchyard, a little smaller, to
  stand back from the ring's eased south-west bend.
- [x] **2b. The hall and the chimneys drawn** (2026-12-25):
  `ironpower3d.ts`, registered from the quarter's chunk. The turbine hall
  (dark brick, a stone plinth and cornice, piers between tall windows lit
  at night, a pitched roof with a glazed monitor along its ridge, a steel
  door in its east gable), the boiler house against it, the two chimneys
  (a brick plinth, a tapering banded shaft, a small red lamp at the top)
  and a flue to each on a leg. Their solids are the city's (`HALL_SOLIDS`).
  The chunk loads from further out (`IRON_REACH`, 160), so the chimneys
  are there from the raceway and across the river. No name on it yet: the
  plan gives none for a sign.
- [x] **2c. The yards and the wires drawn** (2026-12-25): the fuel yard (a
  low wall, a coal-dark floor, three heaps, the conveyor climbing on its
  legs between the chimneys to the boiler house's roof), the switchyard
  (gravel, a fence with a gate, three transformers, two gantries and the
  wires between), and the seven pylons with three wires sagging from one
  to the next, east across the open land south of the raceway to its
  service road. Their solids are the city's (`YARD_SOLIDS`); the land under
  each pylon past the quarter is kept clear (`PYLON_KEEPS`: no tree, level
  ground); the chunk loads round the pylons' line too. **Phase 2 is done.**

### Phase 3: the water works (done, 2026-12-25)

- The tanks, the pump house, the intake; the bank's stretch there made a
  low wall (`BANKS`), the rest left wandering.

**Built in steps** (the build loop's; each its own pull request):

- [x] **3a. The data** (2026-12-25): `ironwater.ts`, DOM-free, with
  `tests/ironwater.test.ts`. On the north block, at Tank Lane's end: three
  round settling tanks in a row west of the lane, the brick pump house east
  of it, the intake's line from the pump house to a headwall on the river's
  bank with a valve chamber by the pump house, and the stretch of bank to
  be made a wall (22 long, round the headwall). Nothing reads it yet.
  **Found:** at today's size of world the riverside road ends at its
  turning loop east of the intake (the draft drew the intake under the
  road); the pipe is buried either way, and the headwall and chamber stand
  clear of the road's line, which it follows in the wide world. The pump
  house and the intake stand east of the draft's, by the lane's end, the
  tanks where the draft has them.
- [x] **3b. Drawn** (2026-12-25): `ironwater3d.ts`, registered from the
  quarter's chunk. The three tanks (a low wall round still water, a column,
  a walkway out to it with yellow rails, the scraper's arm), the pump house
  (brick, a pitched roof, tall windows lit at night, a door to Tank Lane,
  the intake's pipe into its valve chamber) and the headwall on the bank
  (its screen to the water, a rail, a handwheel). Their solids are the
  city's (`WATER_SOLIDS`). **The river's south bank is a wall for 22 at the
  headwall** (`BANK_WALL` in river.ts `BANKS`: the one stretch out of town
  split in two round it, the same wander either side, easing down to the
  wall over 22 each way): the water's edge moves there, by this plan, and
  nowhere else. The tanks' arms stand still: turning them is Phase 6's.
  **Phase 3 is done.**

### Phase 4: the factories and the depot (done, 2026-12-25)

- The works from a kit (`recipes.ts`), each with its own sign in fixed
  made-up copy, one sign atlas; the truck depot, the weighbridge, the gate.

**The names** (the owner's pick, 2026-12-25, "My set"): Ironside Foundry,
Greystone Cement, Silverfin Cannery, Larch & Lowe Timber, Ironside Haulage.

**Built in steps** (the build loop's; each its own pull request):

- [x] **4a. The data** (2026-12-25): `ironworks.ts`, DOM-free, with
  `tests/ironworks.test.ts`. Five works as data from one kit of the
  quarter's own (a shed is a box with a saw-tooth, pitched or flat roof, a
  wall colour, a door side; `recipes.ts`'s factory is one small lot, near
  only, too small for these): the foundry (a saw-tooth casting shed, an
  annexe, a stack), the cement works (a mill, three silos, a gallery), the
  cannery (a shed, two tanks), the sawmill (an open-fronted shed, a yard of
  planks), the depot (a garage, a weighbridge, a hut, four trailers); each
  with its board's place. Nothing reads it yet. **Moved off the draft:**
  the cannery and the sawmill stand east of the footpath along the wall,
  and the cement works west of the knoll's path, both laid in Phase 1; the
  depot's garage is east of Depot Lane's end and its trailers west.
- [x] **4b. Drawn** (2026-12-25): `ironworks3d.ts`, registered from the
  quarter's chunk, a site a works. One kit (`shed()`: walls in the works'
  colour, a plinth and eaves band in its trim, a saw-tooth, pitched or flat
  roof, big doors, a strip of high windows, an open front on posts) and
  `board()`, the works' name from one sign atlas (five cells). Then each
  one's own: the foundry's stack and the glow behind its doors at night, the
  silos on their legs with the gallery over to the mill, the cannery's
  tanks, the planks on their bearers, the weighbridge's plate, the hut and
  four trailers. Their solids are the city's (`WORKS_SOLIDS`; the
  weighbridge is driven over).
- [x] **4c. The knoll** (2026-12-25): the rise the ring bends round, built
  as a mound (owed since Phase 1). `ironknoll.ts` (DOM-free,
  `tests/ironknoll.test.ts`): a low dome on the east block's slab between
  the ring and the footpath round its back, about 4 m at its top, its
  edge wandering, level where it meets the yard and gentle all over. The
  land's own rolls stay flat there (rolls.ts: under every block), so it is
  a mound of its own: drawn from the quarter's chunk (grass on its crown,
  worn grass down its sides, bare earth at its foot; scrub and a few
  stones, near only) and walked and driven over through a `knoll` layer in
  `groundheight.ts`. Nothing solid on it. The tip's mound is Phase 5's.
- **Phone numbers after Phase 4** (the low tier, the quarter loaded, from
  the city's own `?fps` counter as in Phase 1): 187 draws over the ring and
  191 at street level on Ironside Road with the works drawn (step 4b),
  against 185 after Phase 1. The full `?bench` table is still owed from a
  machine with a GPU.

### Phase 5: the scrapyard and the tip (done, 2026-12-26)

- The stacks, the crane, the baler, the mound; its fence broken by scrub.

**Built in steps** (the build loop's; each its own pull request):

- [x] **5a. The data** (2026-12-26): `ironscrap.ts`, DOM-free, with
  `tests/ironscrap.test.ts`. The scrapyard on the west block south of
  Breakers Lane, its gate at the lane's end: a tin fence with three gaps
  where scrub has come through (ways through on foot), crushed car shells in
  stacks along three sides, the crane and its grab, the baler and its bales,
  tyre heaps. The tip's mound in the south block's west corner, between the
  footpaths, with gulls and rubbish on it; the knoll's shape is a shared
  `mound()` now (`ironknoll.ts`). No name and no sign. Nothing reads it yet.
- [x] **5b. The scrapyard drawn** (2026-12-26): `ironscrap3d.ts`, registered
  from the quarter's chunk, two sites: the patched tin fence with scrub in
  its gaps and the stacks along it (each shell a faded colour of its own, a
  touch out of line), and the crane with its grab, the baler and its bales,
  the tyre heaps in tiers over trodden ground. All plain paint. Its solids
  are the city's (`SCRAP_SOLIDS`). It stands still, and it's dark at night:
  the crane's swing and the floodlights are Phase 6's.
- [x] **5c. The tip drawn** (2026-12-26): from the quarter's chunk
  (industry3d.ts `tip()`, one site): turned earth and dust, weeds on its
  shaded side, rubbish and gulls near only; walked and driven over through a
  `tip` layer in `groundheight.ts`, as the knoll is. The gulls stand still
  (they fly in Phase 6).
- **Phone numbers after Phase 5** (the low tier, the city's own `?fps`
  counter): 189 draws over the ring and 193 at street level on
  Ironside Road, against 189 and 193 after Phase 4. The full `?bench` table
  is still owed from a machine with a GPU.

### Phase 6: life, night and sound (done, 2026-12-26)

- Workers in hi-vis (the crowd's style in `STYLES` / `districtAt()`), a shift
  change at the gates, trucks on a route to the Docks' gate and back
  (`routes.ts`), a forklift or two.
- Steam and smoke from the clock (a still frame under reduced motion), the
  foundry's glow kept small for the bloom, floodlit yards at night.
- An `industry` layer in `ambience.ts`: a hum, a far clank, a shift whistle.

**Built in steps** (the build loop's; each its own pull request; the owner's
word to go through the phase, 2026-12-26):

- [x] **6a. The data** (2026-12-26): `ironlife.ts`, DOM-free, with
  `tests/ironlife.test.ts`. Everything that moves as a function of the clock:
  puffs of smoke and steam, the scrapyard's crane carrying one shell there
  and back, the water works' scrapers, two forklifts (round the timber yard
  and round the cement works' silos: the depot has no room between its
  trailers), gulls over the tip, eight workers and four works' shifts that
  change over every four minutes, and the yards' floodlight masts. Nothing
  reads it yet.
- [x] **6b. Drawn** (2026-12-26): `ironlife3d.ts`, registered from the
  quarter's chunk. Every machine is made of boxes, so the crane above its
  footing, the scrapers' arms, the forklifts and the gulls are one instanced
  mesh, a colour a box, and the smoke one more: two draws on every tier,
  placed from the clock while you're near, still under reduced motion. The
  floodlight masts are sites, solid, their pools of light the boot's. The
  workers and the shifts go into the crowd's spare slots, in hi-vis (a
  district of their own in `crowdlook.ts`, `works`); phones get half.
  **Phone numbers** (the low tier, the city's own `?fps` counter): 193 draws
  over the ring and about 197 at street level on Ironside Road, against 189
  and 193 after Phase 5.
- [x] **6c. The truck** (2026-12-26): Ironside Haulage's, a box truck in the
  garage's red, on a route of its own (`IRON_TRUCK_WAY`, `IRON_TRUCK_ROUTE`
  in `routes.ts`, the last but the south's bus's): from the ring by the depot
  along the riverside road to the Docks' gate and back. It's the traffic's
  own (it queues, gives way and stops as the rest do) and put back only on
  its route (life.ts `ironHome()`). Every other route is as it was. One
  truck, not several: each is one more car for a phone to run.
- [x] **6d. The sound** (2026-12-26): the `industry` layer in `ambience.ts`
  (full on the quarter's land, gone 60 past it; the town's hum lower there,
  `HUMS.works`), played by `sound.ts`: the power station's low hum, a clank
  far off now and then, and a whistle as the shifts change (`SHIFT_EVERY`).
  Off, as all sound is, till the visitor turns it on.

### Phase 7: places, the map and the review (done, 2026-12-26)

- Its places in `PLACES` and `LIVE_PLACES` with their marquee and live
  lines, through `live.closed()`, in a district of their own in `maptab.ts`
  `AREAS`; pins on the world map; the river bus's stop if the raceway's
  extension passes it.
- `docs/guide/industry.md` and its line in `CLAUDE.md`'s index.
- The review shots (day, night, the phone tier), the widths, `npm run
  budget`, `npm run smoke`.

**The owner's picks** (2026-12-26): **one place**, Ironside Works, pinned at
the power station, in the dry, short voice of the Harbour Master's: its
marquee "Lights on, all night", its panel "Two chimneys and a turbine hall.
Coming soon.", its line "Smoke's up".

**Built in steps** (the build loop's; each its own pull request):

- [x] **7a. The place** (2026-12-26): `ironside` in `PLACES`, `LIVE_PLACES`
  (so the owner can close it), the live lines, a district of its own on the
  Map tab (`AREAS`) and its panel (CityMap.astro). You arrive on the power
  station's yard facing the turbine hall's big door (`IRON_SPAWN`,
  `HALL_DOOR` in `ironpower.ts`), and the door opens the panel on foot. The
  world map draws the quarter's buildings. No river bus stop: its route ends
  at the raceway and doesn't pass the quarter.
- [x] **7b. The review** (2026-12-26): the quarter shot by day and by night on
  the phone set from six sides (the road in, the hall's door, the east, the
  west, the depot and the tip, across the river); the panel and the Map tab
  opened in a browser at 320, 375, 768, 1024 and 1440 wide and a phone on
  its side. Nothing of the quarter's needed changing. One thing found
  outside it and put right: on phones the hub's "PulseChain native" text ran
  over the X link. **Phone numbers, the whole quarter in** (the low tier, the
  city's own `?fps` counter): 194 draws over the ring and 198 at street level
  on Ironside Road; over the ring it was 178 before Phase 1. The full
  `?bench` table is still owed from a machine with a GPU.

### Phase 8 (the owner's call): Dorras

- Contract drop-offs at the works' doors (`destAt()`), and one works or yard
  to run, its rules in `tycoon.ts` first with a migration in `cleanSave()`.
  Dorras and XP only.

## What has to keep working

- Nothing that exists moves; the raceway's land, the Docks and `ew4-w` stay
  as they are.
- The budgets are raised only on purpose; the low tier's trims stay.
- Made-up names only on every sign; no brand, no token, no numbers.
- Nothing threatening: no hazards that hurt, nothing in it attacks.

## The risks

- **Phones.** A quarter of big sheds is cheap in draw calls if it's kits and
  instances, dear if every works is modelled by hand. Kits first.
- **The far view.** Chimneys are seen from across the city: they need a far
  stand-in that costs almost nothing, as the cranes have.
- **Two building sites in one corner.** The raceway isn't finished: the
  order (question 7) decides who owns the road's edge and the river stop.

# Ironside Works

Part of the project guide (`CLAUDE.md` is its index); keep it up to date when what it describes changes. The plan,
with the owner's answers, the survey, the signed-off map (`docs/industry-map.png`, redrawn by `npm run industrymap`)
and every phase and step, is `docs/industry-plan.md`. It is being built by the nightly build loop
(`docs/build-loop-plan.md`).

- **Ironside Works** (the owner's name; the owner's call: the industrial quarter in the west, on the south bank past
  Riverside Raceway, between the riverside road and the wall; made up; worn and smoky, sodium-lit; no trains; the
  power station's chimneys to about 25, everything else under the old roof's cap). **Being built: Phase 1, step 1a
  only.** Today it is data alone: nothing is drawn, and nothing else in the city reads it.
- **Its data is `industry.ts`** (DOM-free, `tests/industry.test.ts`), in fixed world numbers, today's (as the Docks':
  no `SOUTH_SHIFT` or `WIDEN` to add; nothing in it reads the edge, so it's the same at both sizes of world):
  - **The land:** `IRON_EDGE`, a wandering outline (x about -750 to -594, z 143 to 344), a street's width off the
    raceway and clear of the wall; `IRONSIDE_RECT`; `inIronside(x, z, m)`.
  - **The streets** (`IRON_STREETS`, one lane each way): **Ironside Road** (`iron-road`) leaves the riverside road
    (`ew4-w`) at a junction of its own (`JUNCTION`, x -636) and runs round the east of that road's turning loop to
    its ring (`iron-ring`, a closed loop round the power station's land, bending round the knoll); three lanes off
    the ring's corners into the yards (`IRON_LANES`: Tank Lane `iron-works`, Breakers Lane `iron-scrap`, Depot Lane
    `iron-depot`). `IRON_CROSSINGS` (five, no lights). The turning loop and its stub keep their own ground
    (`LOOP_CLEAR`): the loop is there only at today's size of world, which is why the road doesn't leave from it.
  - **The blocks** (`IRON_BLOCKS`, outlines inside their sidewalks, turned as the street plan's): `iron-core` (the
    ring's inside: the power station), `iron-north` (the water works), `iron-west` (the cannery, the sawmill, the
    scrapyard), `iron-south` (the tip, the depot, the cottages), `iron-east` (the foundry, the knoll, the cement
    works). The lanes run into their blocks, which are cut round them. Their outlines come from the streets' own
    lines (`offsetLine()`), so a street that moves takes its kerbs with it.
  - **The footpaths** (`IRON_PATHS`, `PATH_W`): one on from every lane's end, and round the back of the knoll and the
    cottages: nowhere a dead end on foot.
  - **The lamps** (`IRON_LAMPS`: x, z, the arm's way, the foot's height): along Ironside Road's sidewalks, a side in
    turn, clear of the crossings and the paths' mouths; sodium once `lampStyle()` knows the quarter (step 1c).
- **Still to come in Phase 1** (the plan's steps): 1b the streets, crossings and blocks in the street plan and the
  snapshot; 1c the land (`KEEPS`, `INFLUENCES`, the seams, `BY_CHARACTER`, the woods, the lamps); 1d its lazy chunk.

# Lot 9

Part of the project guide (`CLAUDE.md` is its index). Moved here word for word from `CLAUDE.md`;
keep it up to date when what it describes changes.

- **Lot 9** (the owner's call: a trailer park, "a little run down, rough
  community", the grittier edge: a burnt-out shell, boarded and condemned
  units, chained dogs, KEEP OUT signs, moody but nothing threatening; tied to
  the storyline, coming soon) on the open land south of the ring highway's
  south-west corner, planned in `docs/trailer-plan.md` (the owner's
  answers; built in one go); keep it up to date. Made-up names only, under
  the Emporium. It moved south (`MOVED`, 130: Endswood Estate's Phase 1,
  `docs/estate-plan.md`), so Endswood stands between it and the highway;
  its tunnel stayed. Since the owner's call of 2026-11-14 (`docs/south-plan.md`,
  Phase 1b) it has shrunk: the trailer park stays where it was, its camp (the
  Field) moved as a block to the open land just south of the park, and one
  wandering fence goes round both; the camp's old land west of the park is the
  new village's and the brook's, and nothing of Lot 9's is left there.
  - `lot9.ts` (DOM-free, the boot's, tested in `tests/lot9.test.ts`): the
    park's box (`PARK`, x -128 to -22, z 472 to 542: where it always stood),
    **the fence** (`LOT9_FENCE`: one closed polygon, clockwise on the map with
    north up, its last point joining its first; it wanders 1 to 4 outside the
    park, the camp and the strip between the camp's east side and the park's
    east line, no edge over 20, and keeps inside the land the new streets run
    round: x -131 to -17 for z up to 546, x -121 to -17 south of that, z 467 to
    623), its box (`FENCE`), `inLot9Fence()` / `fromLot9Fence()` (inside it,
    how far outside), `LOT9_RECT` (the fence's box, 2 round, out to the
    avenue) and `inLot9()` (inside the fence or within 2 of it, or between it
    and the avenue: lampmix.ts, crowdlook.ts, ambience.ts and `KEEPS` read it),
    its openings (`OPENINGS`: the gate on the east side, `GATE`; the west gate,
    `GATE_W`, at z 507, where Lot Lane comes in from the west to `lot9-road`'s
    west end, the road itself the south's; the hole on the north side,
    `HOLE`), its runs (`OUTER_RUNS` cut at the openings, `PARK_SOUTH_RUNS`:
    the park's old south side, standing between the park and the camp's land,
    open at `PARK_GAPS` where the track goes through and where a path comes
    through from a vacant pad; `INNER_RUNS`: the camp's east side, half down;
    all in `FENCE_RUNS`, solid as thin boxes, `fenceBoxes()`, a slanting run in
    short pieces), the lane in off the south avenue (ns0s, `ROAD_Z`, `ROAD_HALF`)
    and two one-way loops off it (`LOT9_STREETS` / `LOT9_CROSSINGS` in the
    street plan: traffic drives in down the south avenue under the raised
    highway), the lots' grid (`COL0`, `LOT_W`,
    `COLS`), the fire pit (`FIRE_LOT`, `FIRE`, `FIRE_SEATS`, `FIRE_POLES`,
    the zapper and the radio), the office and the coin laundry by the gate
    (`OFFICE`, `LAUNDRY`), the junk corner along the west fence (`JUNK`:
    the boat, the mechanic's `BAY`, `TYRES`, `SCRAP`, dead cars),
    `LOT9_SOLIDS` (in `SOLIDS`), sodium lamps (`LOT9_LAMPS`, lampmix.ts's
    `SODIUM_AREAS`; the odd one dead and a few flickering, `inLot9Lamps()`),
    people (`LOT9_IDLE`: the fire pit's crowd, the mechanic, the manager;
    `LOT9_PEOPLE`: kids on BMXs and running round the loops, life.ts),
    `LOT9_SPAWN`, `LOT9_PIN`, a bus stop each way on the avenue by the lane
    (`STOP_ZONE`, transit.ts), its sound (ambience.ts `hood`, the radio as a
    `boombox`), the trees and rolls kept off (`KEEPS`, following the fence),
    worn grass round the fence's line and bare ground over the park and the
    strip (ground.ts), the fence's line on the world map (worldmap.ts).
  - **The tunnel** (`TUNNEL`, the owner's pick): a pedestrian underpass
    straight under the highway in line with The Trenches' x -112 street,
    between row C's blocks: a ramp down from Bottom Street's side, the
    passage under the roof (the highway over it), a ramp up on Lot 9's side.
    The land between its south mouth and the park is being re-laid as streets
    (`docs/south-plan.md`), so the footpath (`FOOTPATH`, `PATH_RECT`) is a
    short path now, from the new street's sidewalk at `PATH_Z0` (z 461) to the
    hole cut in the fence (`HOLE`, in line with the tunnel at x -112) and on
    in to the north lane; the lamp at the top of the ramp is still Lot 9's
    (`inLot9Lamps()` takes it in). It's
    the city's first ground below street level for walking, a passage of
    the underground kit since Endswood's Phase 2 (`LOT9_PASSAGE`, below under
    Endswood): `tunnelY()`
    (walk.ts `groundAt()`: the ramps and open cuttings always, the floor
    under the roof only when Degen is down there, `DOWN`), `tunnelWall()`
    (walk.ts `blocked()`: down there only its walls stop him; at street
    level the open cuttings' edges), `tunnelRoom()` (the walk camera's room
    down there, `cameraRoom()`), `TUNNEL_HOLES` (world.ts cuts the ground
    over the open cuttings), `TUNNEL_SOLIDS` (parapets, headwalls and the
    bollards at each ramp's top: cars stop, a walker gets through). Down
    there the walk camera keeps low (its pitch held under the roof) and
    skips the hills' and rolls' checks, which read anything under street
    level as under the ground.
    Anything new below ground goes through the same three.
  - `lot9homes.ts` (DOM-free, the chunk's, tested): the lots in six rows
    and a home on each, seeded (`Home`: kind single, double, caravan, rv or
    bus; condition kept, worn, rough, condemned or burnt; deck, car,
    carport, shed, lean-to, dog run, junk, KEEP OUT, dish, AC, tarp, boarded
    windows, flowers, skirting, porch bulb, TV glow), `HOME_SOLIDS` (joined
    through `addSolids()` when the chunk loads), `HOME_CARS`,
    `PORCH_SITTERS` (the crowd's spare slots, `addPeople()`),
    `CHAINED_DOGS`. The boot never carries it. Since the polish round (the
    owner's call: "a lived in feel... almost a rough camp on a large
    scale") each home sits a little in or back, a single-wide a little
    shorter or longer, and has its yard (`yard`, `YardThing`, `yardOf()`:
    bins, propane, washing lines, above-ground pools, a trampoline, kiddie
    pools, grills, picnic tables, garden beds, firewood, flamingos, gnomes,
    toys, flags, each where it fits on its lot; the bigger ones solid,
    `YARD_SOLID`), its hookup pedestal (`hookup`) and, some, Christmas
    lights left up (`xmas`); power poles along the lanes on the side the
    lamps aren't (`POLE_LINES`, `POLES`, `POLE_SOLIDS`) with a drop to every
    home but the burnt one (`DROPS`).
  - **The Field** (the polish round; moved, the owner's call, 2026-11-14): a
    camp that stood west of the park, moved as a block, translated and not
    turned, by `CAMP_SHIFT` (dx 88, dz 76.5) to the land just south of the
    park (`FIELD`, x -116.5 to -40.5, z 549 to 618; `inField()`). Every fixed
    number of the Field's adds it (`x + dx`, `z + MOVED + dz`), here and in
    lot9camp.ts, so its pitches came out exactly as they were, moved. Its
    east side is the park's old west line moved with it (`CAMP_X1`, x -40:
    half down, open at `INNER_GAPS`, THE FIELD over the track's gap). Its dirt
    track comes in off the south lane at the park's south-east loop corner
    (`LOOP_E`, `LANE_S`), south through the gap in the park's old south side,
    down the strip east of the camp (a lamp over it there) and west through the
    camp's east side's gap, round a wobbled loop (`TRACK_SPUR`, `TRACK_LOOP`,
    `TRACK_HALF`, `fromTrack()`, `inLoop()`); its shade trees (`FIELD_TREES`,
    in `LOT9_TREES` with a few along the strip) and three lamps (in
    `LOT9_LAMPS`): that much is the boot's, in lot9.ts. The rest
    is `lot9camp.ts` (DOM-free, the chunk's, tested in
    `tests/lot9camp.test.ts`): the commons (the shower and toilet block,
    porta-potties, the standpipe and trough, the big fire circle and its
    logs, the camp kitchen, the firewood pile, a washing line, the dumpster
    corral, the notice board, THE FIELD over the gap, the vegetable patch
    and the chicken coop) and by the park's gate the dumpsters, the ice
    chest, the drinks machine and the propane cage (`GATE_SOLIDS`); the
    pitches (`PITCHES`, a seeded planner: along both sides of the track and
    in the back corners, each facing the track, nothing on one crossing
    the track, a tree, a lamp, the commons or another pitch, `crosses()`
    for turned footprints): domes, ridge and cabin tents, travel trailers,
    teardrops, vans with awnings, pallet-and-tarp shacks and bus
    conversions, each with its fire ring and chairs, a canopy over a
    table, its car, and what a long stay gathers; `CAMP_SOLIDS` (solid
    only inside each thing, `inner()`), `CAMP_CARS`, `CAMP_PEOPLE` (the
    crowd's spare slots: the reserve is 590, 300 on phones),
    `CAMP_DOGS`. Drawn by `lot9camp3d.ts` (`registerCamp()`,
    `registerPower()`, `yardThing()`, `hookupOf()`, `xmasLights()`,
    `campGlow()`: the fires' glow one mesh; one sign atlas of fixed made-up
    copy). Fixed numbers there add `MOVED` too, and the camp's `CAMP_SHIFT`;
    the things by the park's gate (`GATE_SOLIDS`) stay with the park.
  - Drawn by `lot9-3d.ts` (`LAZY_DISTRICTS` id `lot9`): the gravel lanes
    (kerbed either side, dropped at the drives, a worn verge behind, the
    corners where they meet rounded: `registerKerbs()`, the loop's J9),
    the empty pitches (a gravel pad round the cracked old slab, a hook-up post),
    a site a home, the fence (its mesh in the FX layer; the camp's east side
    half down), the gate and its LOT 9 board, the west gate (its leaves swung
    in, PRIVATE PROPERTY by it), the office, the laundry, the fire pit, the junk corner,
    the footpath (the tunnel itself is Endswood's chunk's since its Phase
    6, dressed as its subway), one sign atlas of fixed made-up copy (`LOT9_SIGNS`);
    on the main thread the parked cars, the kids' BMXs, the dogs (loose
    after the kids, chained in their runs) and the fire's glow.
  - **Its cut scene** the first time in at the gate (`docs/film-plan.md` Phase
    10; `film.md`): the fire's people, a kid, every light out, then one in the
    condemned caravan on lot `lot9-5-9` (`DARK_LOT`, lot9stage.ts). That
    caravan stays boarded and empty: tests/scenes.test.ts holds it.
  - **Its story, Phase 1** (`docs/lot9-story-plan.md`): six clues to notice and
    Wick, the old lamplighter in the fire's sixth seat (`FIRE_SEATS[4]`, left
    free in `LOT9_IDLE`: keep it so). The rules are `lot9story.ts` (DOM-free,
    `tests/lot9story.test.ts`): `CLUES`, `PRINTS`, `spotOf()` (where each is
    looked at: the footprints anywhere along them), `wickLine()` by how many
    you've noticed (and once you've been down), `CLUE_PAYS`, the save `degen-city-story-v1` (`cleanStory()`,
    in `BACKUP_KEYS`; read and kept by `storysave.ts`). The view is
    `lot9story3d.ts`, its own chunk, fetched as you walk in (index.ts): a group
    a clue, drawn near only; Wick a figure of her own, looking round at you when
    you're close; the radio's steps and bell with the sound on; the card
    (`.story-card`, worldmap.css), which takes neither the mouse nor the walk (F
    again, its x, Esc or walking off closes it). All of it's gone while a cut
    scene plays or the live switch `story` is off. No markers, and never a
    count of what's left. `npm run smoke -- lot9story` plays it through.
  - **Its story, Phase 2: the way down to Tallow Row.** With all six noticed
    (`wayDown()`) F by the condemned caravan's door says Go down. The first
    time, two cut scenes (`caravan`, `row`: `film.md`) with the picture held
    black between them (`.is-black`), and he's put at the stairs' foot; after
    that a fade each way (`been` in the save). The caravan stays boarded from
    outside. Go up is always there, whatever the live switch says.
    - The place is `tallowrow.ts` (DOM-free, `tests/tallowrow.test.ts`): a
      cobbled street about 60 long, 6.6 under the ground, bending west from
      the caravan. Everything on it is placed by `spot(s, u)`: how far along,
      how far across (+ is the right hand going in, north). Its passages and
      solids (`ROW_PASSAGES`, `ROW_SOLIDS`) are dug into `UNDER` when its chunk
      comes in (`dig()`), and `DECK` with the story's: the caravan's step.
    - `tallowrow3d.ts` (lazy, fetched on the first Go down) draws it, lit by
      its own eight gas lamps in its shader (`light()` a level each; the last
      is out till it's lit), no neon. While the camera's down there it draws the
      frame itself through `DEEP.draw` (`underground.ts`): the city's hidden,
      its sun and sky lent as lamplight on whoever's there, all handed back
      after. About 65 draws. Anything new in the scene that goes along with the
      camera (as the sky dome does) must be left out by its `keep()`.
    - `DEEP.on`: he's down there, so only the story's prompts show and nothing's
      vaulted. `DEEP.seen`: the camera is, so no city shadows or rain.
    - His steps echo, water drips, a slow bell (`lot9story3d.ts` `below()`).
      `npm run smoke -- lot9row` goes down, along, up and down again.
  - **Its story, Phase 3: the last lamp.** "Light it" under the lamp at the
    Row's far end (`LAMP_AT`, place `story:lamp`): the scene `lamp`
    (`film.md`), then `lit` in the save, `LAMP_PAYS`, the counter `lamps` and
    the badge `lamplighter`, which is `hush`: `knownBadges()` leaves it out
    of the Missions tab until it's earned. Lit, there's nothing left to press.
    - Wick and her lantern are `wick3d.ts` (the scene uses the same two).
      Where the lantern is: `lanternAt()`: by her chair, on the hook (`HOOK`)
      once she's sent you down, back with her and lit after.
    - The Row's own lights: `row.light()` a level a lamp, `row.home(from)` the
      windows (all lit further along than `from`; `NONE_HOME`, `ALL_HOME`),
      `row.rest(lit)` as it should be with no scene on.
    - Its people: who, where and what they're doing is `FOLK` (tallowrow.ts;
      `home: true` only once the lamp's lit), drawn by `rowfolk3d.ts`. Each
      looks up within `NOTICE.near` and nods once. Those always there and on
      their feet are solid.
    - Its music: `rowmusic.ts` plays `lamplight` quietly, then rests.
    - `npm run smoke -- lot9lamp` lights it and comes back to it lit.
  - A place: spot `lot9` (pin over the fire pit, directory entry, panel
    `data-panel-tpl="lot9"` with Walk in, `data-lot9-walkin`, marquee "Lot 9
    keeps its secrets"), `PLACES` and `LIVE_PLACES` entries.

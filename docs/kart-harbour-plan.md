# Kart park plan: moved to the south bank, a new longer circuit, a real kart venue

**Signed off by the owner (2026-11-23). Done, 2026-12-11: every phase built, the raceway on for everyone.** It was built a phase at a time (by a session or the
improvement loop, `docs/improvement-loop-plan.md`), each phase merged on its own with its tests, before-and-after
shots and the guide (`docs/guide/kart-park.md`) kept up to date. The new park was built behind a switch (`?karts=new`,
read in one place) and turned on for everyone in Phase 8. Keep this plan up to date.

## What the owner asked (2026-11-23)

From a screenshot of the world map, an arrow from today's kart park across the river: move the kart park to the south
bank, west of the Docks. Asked and answered the same day:

- **Where:** the riverside, facing the river. The gate and grandstand on the riverside road (`ew4-w`), looking across
  the water at the city, next to the Docks but not inside them.
- **The circuit:** **a new, longer circuit**, the kart park redesigned. A **figure of eight with a crossover bridge**,
  **about 1.5 times** today's lap.
- **Records:** **reset everything**: lap records, ghosts **and the trophies and cups won** start fresh on the new
  circuit.
- **The name:** **Riverside Raceway** (made-up), on its signs, place, pins and map.
- **The surroundings, built up so it looks like a real kart park** ("stacked tyres and workshops etc."): all four:
  workshops and a tyre store, a hire-kart garage, a full paddock, race control and safety. And **night racing**.
- **Getting there:** a **river bus stop** at the park's riverside gate. **The old site goes back to open land**, kept
  clear for later.

## What's there today

- **The park** (`kartpark.ts`, `kartcircuit.ts`, `kartfacility.ts`, drawn by `kartpark3d.ts` and `kartgrounds3d.ts`;
  `docs/guide/kart-park.md`): on the open land outside the ring highway's west side, north of the river, west of exit
  8's ramps (`KART_PARK`: x -374 to -262, z -146 to -26, 112 by 120). It's reached by Kart Road off ew0, the metro's
  Kart Park station on ew3, and exit 8 ("Uptown · Kart Park", `viaduct.ts`). The twelve-corner circuit is raced both
  ways. The facility has armco, tyre walls, catch fencing, a grandstand and banks, the clubhouse, café, podium,
  timing tower, a paddock with tents and transporters, LED screens, floodlights and a car park. Classes, items mode,
  cups, the live crowd, your own kart's look, and the records and ghosts (`kart-records.ts`) all hang off the circuit.
- **The new land** (surveyed 2026-11-23): the south bank west of the Docks is open from the Docks' west edge
  (`DOCKS_RECT`, x -402) to the wall (x -760). It runs from the riverside road `ew4-w` (z 137, a rural road along the
  bank) south to the Southfield road (z about 340). There are no solids, no district and no streets inside it, only
  the riverside road along its north edge and its stubs at x -654. That's about 240 by 200 units free near the river.
- **The river bus** (`riverbus.ts` `STOPS`) runs only between Uptown (x -90) and Pier 7 (x -74): a stop at the park
  means its route extended about 400 units west, past the Docks' channel (x -316 to -302).
- **The snapshot** (`tests/snapshot.test.ts`) holds the kart park, its gate, road, loop, site, bays, hut door and
  every 40th sample of the circuit. The move rewrites it on purpose (the owner's move), in the phase that switches.

## The design

### The site

A park about **170 by 150** on the riverside land, its north side on `ew4-w`, its east side a street's width clear of
the Docks (their yards and `docks-ring`), its south side well short of the Southfield road. The land is held level
for the circuit and shaped round it: the spectator banks rise from the river side, and the approach falls gently to
the river bus pier. The public side faces north to the river (gate, plaza, grandstand, café deck); the working side
faces south (paddock, workshops, hire garage, car park, transporters).

### The circuit: winding, a tunnel, about 2.2 times today's lap (the owner's picks after Phase 0)

The owner saw three concepts in Phase 0 and asked for more: "a more diverse and exciting course. Winding roads, tunnel,
it needs to be more complex", then "make the track slightly wider". The approved layout (concept 4, now
`kartcircuit2.ts`, drawn by `npm run kart-fit` as `docs/kart-shots/riverside.webp`):

- **Its parts, raced forward:** the pit straight east along the south, in front of race control; the **Docks
  wiggles** north up the east side and a **hairpin** at the top; the **riverside straight** west along the north, the
  grandstand and the river beside it; the **winding descent** onto the hill and the **hill-top switchbacks**, raised
  over the tunnel; west to the **keyhole hairpin** in the north-west corner and the **esses** down the west side; the
  **carousel** round the south-west, then north-east through the **tunnel** under the hill (under the switchbacks
  twice); the **chicane** and back onto the pit straight.
- **The tunnel replaces the crossover bridge:** the lap crosses itself twice, both under the hill, the hill-top run
  `HILL_TOP` (3.4) over the tunnel's floor, a clear height `TUNNEL_CLEAR` (2.6) inside and the rest its roof.
- **Its numbers** (`tests/kartcircuit2.test.ts`): the lap 791.5 (today's 351.3: about 2.25 times, longer than the 1.5
  first picked, the owner's call for more complexity); the track **5.2 wide** (`TRACK2_W`, today's 4.4), kerbs 0.5 and
  run-off 3 (`CLEAR2` 6.1 from its middle); no corner under `MIN_RADIUS2` 5 (tightest 6.1; today's 4.4); no ramp over
  `MAX_SLOPE2` 0.15 (steepest 0.134; today's limit 0.3); every two runs at least 12.2 apart (closest 13.8) unless one
  passes over the other; inside the site with its run-off, clear of the Docks, the streets and every solid.
- **The site** grew to fit: 175 by 155 (`SITE2`: x -585 to -410, z 145 to 300).
- **Raced both ways** as today; the AI's lines, the items mode's boxes, the crowd and marshals follow (Phase 3).

### The venue: built up like a real kart park

All in the park's local numbers, DOM-free data with tests, drawn in sites (`site()`), near-only detail, phones trimmed:

- **Workshops and the tyre store:** a tuning shed (benches, karts up on stands and trolleys, engine racks, tool walls,
  a parts counter), a tyre store with racks and a tyre-fitting machine, and **tyres stacked everywhere**: tyre walls
  painted in the club's colours at every corner, loose stacks by the workshops and the pit wall.
- **The hire-kart garage:** rows of hire karts under a canopy, a helmet rack, the sign-on desk and a briefing room
  with a screen (the race's rules in made-up copy).
- **The full paddock:** team transporters with awnings, vans and trailers on hardstanding, a kart wash, the
  weighbridge and the scrutineering bay by the pit entry.
- **Race control and safety:** the timing tower with its screens, the start gantry with its lights over the grid,
  marshal posts round the lap with flag boards, a recovery tractor, and a medical cabin.
- **The visitors' side:** a riverside grandstand, raised viewing banks, a café-bar deck over the water, the ticket
  kiosk and gate arch, a toilet block, banners for made-up sponsors (no real brands, never the token, no numbers or
  prices on signs).
- **What moves over from today:** the clubhouse with its trophy cabinet, the podium and its ceremony, the LED screens,
  the live crowd, the coaches and car park, all re-laid for the new site.

### Night racing

Floodlight masts round the whole lap (under the Emporium's height), neon edges on the kerbs, LED boards and the start
gantry glowing, and a short light show before a night race. Per the city's rules: **minimal bloom** (only small,
very bright things pass the threshold, never a whole slab), and the light show still under `prefers-reduced-motion`.
Phones: fewer masts lit, the neon edges near only.

### Getting there

- **A Kart Park river bus stop** at the park's riverside gate: the route extended west from Pier 7 past the Docks, its
  landing off the bank (`riverbus.ts` `STOPS`, the boats' route and timetable, the map and the pins).
- **The road:** `ew4-w` along the park's north side (its gate off it), a short service road to the paddock and car
  park off its south side.
- **The rest that names the park:** places (`PLACES`, `LIVE_PLACES`, `maptab.ts` `AREAS`), the world map, pins and
  waypoints, taxis' drop-off, fast travel and the "Kart Park" spawn (`KART_SPAWN`). The highway signs: exit 8 drops
  "Kart Park" (back to "Uptown"), and the exit nearest the new site gains it. The metro's Kart Park station on ew3 is
  renamed **Exit 8** (the owner's pick).

### The old site

Back to open land, kept clear for a district later: the park, its facility, Kart Road and its car park removed, the
land's ground cover and trees returned as the outskirts' (`treeSpot()`), exit 8's sign and the metro station's name
changed.

## Phases

Each phase merges on its own and leaves the city working; the new park was behind `?karts=new` until Phase 8.

0. **The survey and the drawing** (done, 2026-11-23): the land measured, four concepts drawn to scale for the owner,
   the fourth approved (above); `npm run kart-fit` draws it from the circuit's data.
1. **The new circuit as data** (the centre line, its width and heights, done 2026-11-23): `kartcircuit2.ts`
   (DOM-free, on `DOM_FREE`), `CIRCUIT2` sampled every `STEP2`, the hill-top run raised over the tunnel; tested (the
   lap's length, width, radius, slope, the tunnel's two passes and clearance, spacing, the site, streets and solids).
   **Phase 1b** (done, 2026-11-23): `COURSES2` both ways (Riverside Raceway and its reverse, the same surface), the
   start line on the pit straight in front of race control (`START2_U`), the corners found from the curvature and
   numbered in race order (24 each way, lefts and rights mirrored), the grid (`gridSlots2()`, eight two abreast behind
   the line), the pit lane (`PIT2_LANE`, off the pit straight before the line and back on before the Docks wiggles,
   its straight along the garages `PIT2_STRAIGHT` clear of the run-off) and a racing line each way (in to the apexes,
   out wide either side, on the track with room for a kart, about 4% shorter than the middle); tested, and drawn by
   `npm run kart-fit`.
2. **The site and its ground** (`kartpark2.ts`, done as data 2026-11-23, `tests/kartpark2.test.ts`): the site's ground
   held level (its open land's rolls levelled under it: Phase 3); the hill, cones of embankment from the raised run falling at `HILL_SIDE`
   (0.45) to the level, with the tunnel's cover (its clear height and 0.5) all along it and a cutting at each mouth
   (`TUNNEL2`, 35.5 long, both passes under the switchbacks inside it); the open track on its own road height
   everywhere; a low west bank for watching the esses; the gate path north to the riverside road (`GATE2_PATH`), the
   service road off the Southfield road's west end to the paddock (`SERVICE2`), and the park's land (`KART2_RECTS`).
   **Not yet read by the city**: the city's ground, trees' keep-off, land and solids (`groundheight.ts`, `ground.ts`,
   `landuse.ts`, `outskirts.ts`) are built when they load and can't read `?karts=new`, so they take the park's land in
   Phase 3, when it's first drawn (behind the switch, as the drawing is), and for everyone at the switch (Phase 8).
3. **The track drawn and raced, behind the switch** (done, 2026-11-23): the switch itself, `kartswitch.ts`, on for a page
   with `?karts=new` (`KARTS2.on`, read at the top of the boot). With it on:
   - **The park's land.** Its rolls are levelled (`flattenRolls()` in rolls.ts, at the boot and in the site worker: the
     land rolled up to 0.8 where the bake hadn't kept it, so the site wasn't level after all). The outskirts' trees keep
     off `KART2_RECTS`, and the city's ground takes the park's (groundheight.ts's `riverside` layer: the hill, the road
     over it, the tunnel's floor from inside).
   - **On foot.** The tunnel's and cuttings' walls stop you below their tops (`riversideWall()`, walk.ts `blocked()`).
   - **The drawing.** It's a district, `karts2` (kartgrounds2-3d.ts, `when`: not loaded or counted with the switch
     off): the lawn, the hill as a grid, the run-off and gravel, asphalt, lines and red-and-white kerbs, the tunnel
     (walls, ceiling, roof, portals, neon), the cuttings' retaining walls, the chequered line, both grids and the
     gantry, the pit lane, armco, tyre walls round the tight bends, and catch fencing along the riverside straight.
   - **The sim.** It races the new circuit (`kartcourse2.ts`: the two courses in the sim's shape, the track's own
     numbers through `kart-track.ts`'s `Track`; today's circuit races exactly as before).
   - **The race.** The par driver runs both ways clean at every class (par laps about 78.5, 64.5 and 56.5), and a full
     field races three laps. The tunnel and its cuttings are walled; the items mode has its own boxes. The race camera
     keeps inside the tunnel and over the hill. The clubhouse's single races and time trials run there, with their own
     minimap. Its records and boards are kept (the save takes `riverside` keys). `npm run smoke -- karts2` races it.
   - **What waits for later phases:** the ceremony on its podium (results after a breath until Phase 4), its marshals
     and their flags (Phase 4's race control), the course's boards, braking markers and arrows (Phase 5). The cups
     keep today's circuit until the switch.
4. **The venue, behind the switch**, a step a night: 4a workshops and the tyre store (done, 2026-11-23: `kartvenue2.ts`,
   drawn by `kartvenue2-3d.ts` with the track's district: on a concrete apron along the south side, the tuning shed with
   three bays behind roller doors half up, benches and vices under tool walls, karts on stands and a trolley, an
   engine rack and a parts counter; the tyre store with its racks and fitting machine; loose stacks by the sheds and
   along the pit lane; the corners' tyre walls in the club's colours, cyan, white and pink; solids for all of it); 4b the hire-kart garage (done, 2026-11-23: east of the tyre store, eight hire karts in
   the club's yellow under a canopy, the helmet rack, the sign-on cabin with its desk and the briefing benches facing a
   screen showing a circuit and flags, no words);
   4c the paddock (done, 2026-12-11: on hardstanding east of the hire garage, the service road's end at its south edge;
   three team transporters along the south, each with its awning out and two karts on stands, a tool chest and tyres
   under it; three vans with their kart trailers; the kart wash in the north-west corner; the scrutineering bay and the
   weighbridge by the pit entry; solids for all of it; `docs/kart-shots/phase-4c.webp`); 4d race control and safety
   (done, 2026-12-11: on a yard east of the paddock, the timing tower by the line, three storeys with the glazed control
   room and its walkway on top and a timing board of lit bars on its track side, no words or numbers; the medical cabin
   and its car; the recovery tractor and its flatbed; a fire point; and the marshal posts round the lap, `kartside2.ts`
   `MARSHALS2`, about every 45 tiles behind the barriers, on a pad built out of the hill where there's no level ground,
   their flags live in a race through `marshalFlags()` and `KART_VIEW.flags2`; the catch fencing's runs moved there as
   data, `CATCH2`); 4e the visitors' side (done, 2026-12-11: a fence round the site with the gate's arch on the
   riverside road's side and the paddock's gap at the service road; the plaza inside the gate with the ticket kiosk,
   the toilet block, the café-bar's deck along the river side with tables under umbrellas, the podium and the
   clubhouse, two storeys with its door and trophy cabinet on the plaza; the covered grandstand behind the catch
   fencing on the riverside straight with its bobbing fans; two LED screens showing the race; banners along the
   fencing; flags; the people, `KART2_PEOPLE`; the podium ceremony runs there, `STAGE2`, kartcrowd.ts's `Stage`. The
   café's deck stands inside the fence looking over the river rather than out over the water, which is the far side of
   the riverside road; the west bank is the viewing bank. The clubhouse's menu, the show kart and the trophies move to
   it at the switch, Phase 8).
5. **Night racing, behind the switch** (done, 2026-12-11): floodlight masts round the whole lap (`kartside2.ts`
   `FLOODS2`, about every 50 tiles on the outside past the marshal posts, every other on phones, their tops under the
   old roof's cap; solids, `SIDE2_SOLIDS`), their lamps one instanced mesh on the main thread, dim by day and bright at
   night; a thin neon edge along the kerbs' outsides through the bends (near only); neon lines along the start gantry;
   the venue's lamps (`LAMPS2`, world.ts `addLamp()`); each way round's boards (`BOARDS2`: chevron boards on the
   outside of the bends, 3-2-1 braking markers into the hard ones, no corner numbers), the raced way's shown
   (`KART_VIEW.course2`); and the light show before a night race (`lightShow()`: over the countdown the masts come on
   one after another round the lap from the line, then flash together as the lights go out; simply on under
   `prefers-reduced-motion`). Only the lamps' small panels, the kerbs' thin edges and the gantry's lines glow.
6. **The river bus stop** (done, 2026-12-11): the route extended west past the Docks to a fifth stop, Riverside
   Raceway (`riverbus.ts` `raceway`, `RACEWAY_X`, `RACEWAY_PAD`, `RACEWAY_PATH`): a paved pad on the bank's top in
   line with the gate, a jetty out over the slope to the pontoon, a path back to the riverside road opposite the
   gate's own; its timetable, the map and pins with the other stops'. Open before the switch (the gate itself opens
   in Phase 8).
7. **The records reset** (the owner's call; done, 2026-12-11): save v16. `cleanSave()` clears an older save's kart
   records, boards, splits, par ghosts beaten, trophies, daily challenge and a series on the go, once (the times set
   on the raceway behind its switch too); the old circuit's records are kept aside as `park-circuit` /
   `park-circuit-reverse` (`karts.old`, shown with the other old tracks'); the karts you own, their mods and look
   stay. The ghosts move to `degen-city-ghosts-v3` (in `BACKUP_KEYS`; the v1 and v2 ghosts are removed). The save
   keeps its key and its backup. Tested (tests/kart.test.ts).
8. **The switch** (done, 2026-12-11): the raceway on for everyone, no `?karts=new` (`kartswitch.ts`: `KARTS2.on`,
   `KART2_KEEP`, `KART2_PLACE`); the old site removed (open land again; Kart Road, its loop and car park, the fence,
   the facility and the old circuit's drawing gone: `kartfacility.ts`, `kartside.ts`, `kartpark-draw.ts`,
   `kartgrounds3d.ts` and their tests deleted, the districts `karts` and `kartpark` with them; exit 8 signed
   "Uptown", the metro's station there named Exit 8, the ew4 exit signed "Southbank Docks · Riverside Raceway");
   the place, the map, the Map tab (under The Docks), the pin, the walk-in spawn, the guide's step, the taxi and the
   daily challenge moved; the cups race the raceway both ways; the country fence opened at the gate;
   `tests/snapshot.test.ts` rewritten for the park on purpose (this plan, owner-signed). The old circuit's data
   stays for the Emporium's Sim Rigs only. Not built: the design's car park (visitors come by river bus, taxi or
   on foot); it can be a later ask.
9. **Polish and performance** (done, 2026-12-11): `?bench`'s kart view looks over the raceway from the river (bench.ts
   `karts`; `?bench=night` for night). Headless on the phone tier by day the view draws 81 calls and 0.20M triangles,
   against the old park's 135 and 0.59M from the commit before the switch; the route through every view 227 against
   229. Review shots of the gate, the clubhouse, the whole site, the pit straight, the river bus stop and the old
   site by day and night (`docs/kart-shots/phase-8-day.webp`, `phase-8-night.webp`). The clubhouse's menu checked
   at 320, 375, 768, 1024 and 1440 wide and a phone on its side, its three tabs: no sideways scroll, nothing past
   the screen; a cup's one-lap race reads "1 lap". The guide rewritten for the raceway (`docs/guide/kart-park.md`).
   Not measured: the night bench and the desktop tier's (the day shots and night shots were looked at instead).

## After the plan (2026-12-12)

The owner's ask once it was built: no grass round the track, more realistic. Inside the fence the lawn became packed
earth, the run-off tarmac with painted strips and gravel traps, and the road got rubber, skid marks, patches and
joints (`docs/guide/kart-park.md`; `docs/kart-shots/no-grass.webp`). The hill over the tunnel is bare earth too, with rocks and dry scrub. Checked by night and on
the phone tier, day and night; headless on the phone tier by day the kart view draws 93 calls and 0.22M triangles
after it (81 before, the old park's 135).

## Risks

- **The bridge in the sim:** today's circuit is flat apart from its hill and jump; a crossover needs the sim, the
  camera and the AI to know which level a kart is on where the two sections cross. That's tested in Phase 1's data and
  Phase 3's sim before anything is drawn.
- **Draw calls:** a much busier venue. Everything fixed goes in the park's sites and batches; the stacked tyres, karts
  on stands and paddock vehicles are instanced; the small mess is near only and off on phones. Measured with `?bench`.
- **The river bus route** passing the Docks: its channel and any bridge over it need room for the boat (checked in
  Phase 6, `riverbus.ts`'s tests).
- **Saves:** the records reset is a migration, not a wipe of the save; everything else in a visitor's save stays.

## The owner's decisions (2026-11-23)

- The riverside west of the Docks, facing the river; a new circuit, a figure of eight with a crossover bridge, about
  1.5 times today's lap; all four kinds of buildings (workshops and tyre store, hire-kart garage, full paddock, race
  control and safety) and night racing; a river bus stop at the gate; the old site back to open land.
- Records, ghosts, trophies and cups all reset.
- Named **Riverside Raceway**; the old metro station renamed **Exit 8**.
- The highway sign goes on the exit nearest the new site; hire karts free, as everything is for now (`FREE_FOR_NOW`),
  and your own kart races there as today.
- Signed off; Phase 0's drawing goes to the owner before Phase 1.

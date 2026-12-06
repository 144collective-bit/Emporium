# Northgate Air Base made smaller (the owner's call, 2026-12-03)

"I want to reduce the size of the north military base. Only have it in the
north west." The base today runs the whole north, from the west wall to
Crestmont's hills (`docs/military-plan.md`, `docs/guide/airbase.md`). This
plan pulls it back to the north-west, round its airfield, and gives the
middle north back as bare land. Built one phase at a time, each with the
owner's sign-off. Keep this plan and its row in `docs/plans.md` up to date.

**Where it stands: all three phases built (2026-12-03), in one go on the
owner's word ("commit when done and move through the remaining stages in
one go, then polish"), Phase 4, a fuller dressing the owner picked at
the review, and Phase 5, a second polish picked at the next (both
2026-12-04). Waiting for the owner's review.**

The map is `docs/airbase-shrink-map.png` (`npm run airbasemap` redraws it
from the city's own data: the base as built, with the old line and what
went, `OLD` in `scripts/airbasemap.mjs`, dashed and crossed out).

## The owner's answers (2026-12-03)

| Question | Answer |
| --- | --- |
| Where the smaller base ends on the east | **Just past the runway.** The airfield stays where it is, untouched. |
| The gates, the visitors' centre, the wall's gate | **Move them west**, into or beside the smaller base. |
| The new main gate | **On the base's new east side, off the north avenue's country road** (`ns0-n`), the visitors' centre close by. |
| What's kept | **The airfield and a tight camp.** |
| The firing range and the twelve barracks (already inside the new line) | **Keep both.** Only the gym, the medical centre, the heliport and the radar go. |
| The wall's shut exit gate | **Move it into the base**, along the north wall. |
| The freed land | **Leave it bare for now**: nothing new planted or built. |
| How to start | **The plan and its map first**, then the owner's sign-off before any code changes. |
| The east edge (second round) | **About x −45, as on the map**: the whole airfield kept, its east approach lights too. |
| How many gates | **One: the new main gate.** The service gate goes. |
| The visitors' centre | **Stays where it is.** |
| The phases | **All in one go, then polish** (the owner's word while Phase 1 was being built). |

## The new lines (signed off 2026-12-03, as built)

World numbers, x across and z north to south (north is −z). They go into
`airbase.ts` in Phase 1, where the tests hold them.

- **The line** (`FENCE`, the concrete wall that stands on it). The south and
  west sides are today's, point for point, from (−730, −330) east to
  (−110, −312). From there:
  - **the new south-east corner** is at (−52, −306), 8 north of the visitors'
    centre, as the wall stands to it today;
  - **the new east side** wanders north by (−42, −380), (−45, −470),
    (−38, −560) and (−50, −650) to (−44, −728). It's about 40 west of the
    north avenue's country road (x −4.5);
  - **the north side** runs west by the wall gate's yard (x −142 to −70,
    below) and (−300, −738) to today's (−450, −732), and on as today.
  - The base goes from about 1,000 across to about 690: it gives back
    about a third of its land, everything east of x −45.
- **One thing differs from "about x −100" as first asked:** the runway's
  east approach lights run out to x −60. An edge at −100 would leave them
  outside the wall, or mean cutting them. The edge at about −45 keeps the
  whole airfield as it stands (the owner's pick, the second round).
- **The main gate** moved to the east side at (−42.8, −404), facing east.
  A short drive runs straight east from its apron to `ns0-n`'s edge (7
  wide, 28 long, as the visitors' drive does further south): the base's own
  drive, not a street in the street plan. Its guardhouse, barrier, piers,
  lamp and the base's name on its low wall moved with it.
- **The service gate went.** The base has one gate (the owner's pick).
- **The two country roads** (`ns0-n`, `ns3-n`) go back to their old turning
  loops at z −660, as they were before the base. The snapshot is rewritten
  for those two only.
- **The visitors' centre, its stair, its terrace, its car park and its
  drive don't move.** They already stand just outside the new south-east
  corner, 100 south of the new gate. The Northgate place, its pin, its
  panel and the taxi ride stay as they are.
- **The wall's gate** moves west along the north wall to the gap between
  the floodlights at x −124 and −88 (no camera in it): x −121 to −91, its
  yard 21 either side. Nothing on the wall moves; the wall stays solid
  behind its doors. The old gatehouse at x −34 goes.
- **The base's roads** (its own, not in the street plan, as the avenue is
  today):
  - **the avenue** from the main gate west along z −404, north of the HQ
    and the barracks, to x −150, bending north-west to the apron's east
    side at (−200, −470) (it takes the place of the old apron road), a
    lamp either side every 40 along its straight;
  - **the wall road** north off the avenue at x −79.5, past the runway's
    east end (across the approach lights' line between the two at x −87
    and −72) to z −700, then bending to the wall gate;
  - **the service road** off the avenue's bend, round the north of the
    barracks, to the motor pool's east side.
- **The camp, re-laid:**

  | Part | Today | New |
  | --- | --- | --- |
  | The parade ground | x −80 to −12, z −360 to −322 | x −102 to −58, z −362 to −324 (44 across, from 68) |
  | The HQ | x −72 to −18, z −392 to −368 | x −102 to −58, z −394 to −370, facing the parade ground (44 across, from 54) |
  | The mess hall | x 10 to 50, z −340 to −320 | x −310 to −270, z −352 to −332, west of the barracks |
  | The motor pool, its shed and trucks | x 80 to 165, z −400 to −328 | x −420 to −335, z −400 to −328 |
  | The twelve barracks, the water tower, the firing range | | don't move |
  | The whole airfield (runway, taxiways, shelters, apron, hangars, tower, fire station, fuel farm, masts) | | doesn't move |

- **What goes:** the gym, the medical centre, the heliport (its four pads,
  its hut and the helicopter's round), the radar and its mound, the parade
  avenue and its twenty lamps, the service gate and its road, the watchtowers
  and wall lamps along the line that goes.
- **The freed land** (east of the new line to where the old one stood) is
  bare: the country's own grass, no mown lawn, nothing planted, nothing
  built. The pine woods there stand as they are. (About a hundred pines
  inside the new line went, where the new east side, the wall road and the
  wall gate's yard now stand: 699 woods trees to 599.) It's open land for
  whatever the owner asks for next.

## The rules it keeps

- **Nothing that exists moves, but for the owner's call here:** the base's
  line on the east and north, its gates, the wall's gate, the HQ, the parade
  ground, the mess hall and the motor pool, and the two country roads'
  ends. The snapshot is rewritten for those only.
- **Nothing threatening, made-up names only**, as the base's own plan has
  it. No number on a sign.
- **No ruler-straight edges:** the new east side wanders like the others.
- **Under the Emporium's old roof** (12.5): nothing new is taller than what
  it replaces.
- **The world's size is final:** the wall gate is still worked out from the
  wall's floodlights and cameras, so it holds under `npm run test:wide`.
- **The base's trainer keeps its circuit** (off east, round the north,
  landing from the east): it turns over the bare land east of the new line,
  and comes in a little higher, over the new east wall. Its test's "inside
  the fence" became "over the base and the land east of it, west of the
  hills, low only inside the fence". Flying your own aircraft over the base
  stays allowed.

## Performance

The base gets lighter: about a third less wall, fewer wall lights, towers
and searchlights, four buildings and twenty lamps fewer, one flight fewer.
The `airbase-camp` chunk's land shrinks with the line. Measured before and
after each phase on the phone tier and the desktop with `?bench` (the
`airbase-gate`, `airbase-overview`, `airbase-runway` and `north-road`
views) and `?fps`. The `airbase-gate` view moves to the new gate.

## The phases

Each ends with `npm run typecheck`, `npm run lint`, `npm test`,
`npm run test:wide`, a build and `npm run budget`, before-and-after shots,
and the owner's sign-off.

- **Phase 0: the plan and the map.** Done, waiting for sign-off.
- **Phase 1: the line pulled back.**
  - `airbase.ts`: the new `FENCE`; the main gate on the east side (a gate
    learns to face east); the service gate out; the wall gate at its new
    gap; the roads' ends handed back (`GATE_ROAD_ENDS` empty, rural.ts and
    ruralfence.ts with them); everything east of the line out of the data
    (the old avenue, the parade ground, the HQ, the services, the motor
    pool, the heliport, the radar), with their solids, lamps, pools, people,
    the jeep's loop and the helicopter's round.
  - The drawing (`airbase3d.ts`, `airbasefield3d.ts`, `airbasedress.ts`),
    the ground (`INFLUENCES`), the kept land (`KEEPS`), the chunks' land
    (`LAZY_DISTRICTS`), the crowd's district, the world map, the sound's
    reach and the review views follow the new line.
  - The snapshot rewritten for the two roads, the gate and the wall gate;
    the base's tests moved to the new numbers.
  - After this phase the base is whole and shut on its new line, with its
    airfield, barracks, range and water tower; the camp's moved buildings
    aren't back yet.
- **Phase 2: the camp re-laid.** The avenue, the wall road and the service
  road; the HQ and the parade ground (its flags and monument); the mess
  hall; the motor pool; the wall gate's gatehouse; their solids, lamps and
  night pools; the people (the drill squad, the mess's queue, the motor
  pool's) and the jeep's loop on the new avenue.
- **Phase 3: polish and measuring.** The freed land walked and driven end
  to end (no leftover kerb, lamp, lawn or cleared strip); the seams along
  the new east side; the bench and the phone tier measured against today;
  the review shots; `docs/guide/airbase.md` rewritten to what stands;
  `docs/military-plan.md` marked as changed by this plan.

## Phase 3, as built (2026-12-03)

- **The kept land follows the line.** `AIRBASE_LAND` (the base's line, the
  visitors' centre and both drives out to `ns0-n`) is what `KEEPS` and the
  `airbase-camp` chunk's land read now, so nothing of the base is kept or
  loaded over the freed land.
- **The road's fence opens for the gate's drive.** `ns0-n` runs past the
  base again, so its post-and-rail fence would have crossed the gate's
  drive: `GATE_DRIVE` joined `DRIVES` in `ruralfence.ts`, and a field gate
  never stands in a drive's mouth. The test samples the fence across both
  drives.
- **The base's roads meet clean at their bends.** The avenue's, the wall
  road's and the service road's runs are mitred at each bend (they lapped
  in ragged points, their edge lines crossing).
- **The freed land** carries no kerb, lamp, lawn or cleared strip of the
  base's: everything east of the line left the data in Phase 1, and the
  tests hold every solid, lamp and person inside the line.
- **The review shots** are `docs/blend-shots/airbase-shrink-after/` (the
  gate, the airfield, the runway, the north road, and the camp, the freed
  land, the wall gate, the HQ, the motor pool and the south-east corner
  from above).
- **Not measured against "before":** no bench was taken of the old base
  before the work began, so there's no before-and-after number. The base
  draws less than it did (about a third less wall and its lights, four
  buildings, twenty lamps, the heliport, the radar and one flight fewer);
  the budgets pass unchanged.

## Phase 4: a fuller dressing (the owner's pick, 2026-12-04)

Asked for after the review: "more polish on the base", all four parts
(the gate and drive, the camp, the roads, the new east wall's edge), a
fuller dressing, in one go. Nothing moved; nothing new is solid; the fine
detail is near only and left off phones.

- **The gate and drive.** The apron's centre line in dashes in and out, a
  row of red-banded bollards down each side outside, the guardhouse on a
  paved pad. The drive kerbed, its centre dashed, a give-way line where it
  meets `ns0-n`, a lamp half way along. A low brick planter with a clipped
  hedge at the foot of the base's name.
- **The camp.** The parade ground kerbed on its fourth side, its drill
  lines painted (a border, the saluting line, the ranks' markers), paved
  through to the HQ's portico round the monument. The HQ's front hedged,
  a back door and a path to the avenue. A footpath along each barracks
  row's doors, a spine path north between the blocks to the service road,
  and one west to the mess hall's new terrace (two tables with benches).
  The motor pool's bays painted, a few drums by its shed.
- **The roads.** Centre dashes on the avenue and the wall road, edge lines
  on the service road, a stop line where the wall road meets the avenue,
  lamps down the wall road's east side every 50 (`ROAD_LAMPS`; none within
  45 of the runway's line).
- **The east wall's edge.** Inside, the patrol's worn track 8.8 in from
  the wall. Outside, past the mown strip, a band of meadow whose middle
  wanders 13 to 19 out (`INFLUENCES` `airbase-east`): ground colour only,
  nothing planted, so the freed land stays bare as asked.
- The shots are `docs/blend-shots/airbase-polish/`.

## Phase 5: the second polish (the owner's pick, 2026-12-04)

Asked for at the next review: the buildings look plain, the camp feels
empty, the gate needs presence, the grounds are bare; day and night.

- **The grounds.** Sixteen planted trees (`BASE_TREES`, the city's own
  instanced trees): along the avenue clear of its lamps, down the west
  side of the parade ground and the HQ, between the barracks rows, either
  end of the mess hall's terrace. All inside the wall: the freed land
  stays bare.
- **The gate.** A flat-roofed checkpoint canopy on four posts over the way
  in (`CANOPY`: over the piers, well under the visitors' centre; its posts
  solid), strip lights under it and a pool of light at night, the gate's
  lamp moved out past it, two flags behind the name wall (shorter than the
  parade ground's: nothing at the gate stands over the visitors' centre).
- **The buildings.** Each block gets a darker foot course, a step at its
  door, a window band on its end walls, drainpipes and two roof units. The
  HQ: a stair head and a mast on the roof (under 12.5), steps to the
  portico. The barracks: the second door's canopy and step. The mess hall:
  an awning over the door's half of the terrace. The motor pool's shed:
  posts between its bays, a strip light under its roof.
- **The camp's life.** Two jeeps parked behind the HQ on their pad
  (solid), benches along the parade ground and under the barracks'
  windows, bins by the doors, a bike rack at the mess hall, a blank
  noticeboard by the HQ's back path, and seven more people standing about
  (at a mess table, at the noticeboard, by the benches, by the drums).
- All fine detail is near only and left off phones; the canopy, the flags
  and the jeeps are on every tier (they're solid or seen from far).
- The shots, day and night, are `docs/blend-shots/airbase-polish2/`.

## Phase 6: the camp lit (2026-12-04, the owner's pick)

The second polish's night shots showed the camp near black: only the wall's
lamps and the gate's canopy lit. The owner picked "Light the camp".

- **Lamps** (`CAMP_LAMPS`, the city's own lamp standards, so no new
  drawing): up the spine path at each barracks row, at the front row's
  other two gaps, at the back rows' ends, by the mess hall's terrace, along
  the south edge of the motor pool's yard and down the east side of the
  parade ground.
- **Door lights** (pools of light as the apron's; since Phase 7 in `DOOR_POOLS`): the HQ's
  portico, the mess hall's door, the motor shed's open front.
- Small pools only, nothing washed out; the same on every tier (the lamps
  are instanced with the city's).
- The night shots are `docs/blend-shots/airbase-lit/`.

## Phase 7: the polish loop (2026-12-05, the owner's picks)

The owner asked for a polish and improvement loop over the whole base: the
airfield, the visitors' centre, the range and the walls, then the night
flip in the review shots; detail and finish, night, and phones; all rounds
in one go, each merged once green.

- **The airfield** (airbasefield3d.ts): the runway's aiming-point bars and
  a row of green threshold lights across each end; the taxiways' yellow
  edge lines, broken where anything joins them; a runway hold (two dashed
  and two solid yellow lines) on every connector and link, with a blank
  red board beside it (near only); each parked aircraft's stand (a yellow
  lead-in and a white stop bar; the helicopters' a yellow ring); a yellow
  hatched box kept clear before the fire station. The tower's cab glass
  lit warm at night, a walkway and rail round the cab, a window band, a
  door canopy and aerials on its base; the hangars' high windows lit at
  night down their sides too, a door and lamp in each side wall, a hazard
  band along the shut doors' foot, the open hangar's floor lit inside;
  the fire station's hose tower (`FIRE_TOWER`, solid), a lamp over each
  door; the fuel farm's pump house (`PUMP_HOUSE`, solid), ladders and
  roof rails on the tanks, a hazard band on the bund. Pools
  of light at the fire station, the tower's door, the open hangar, the
  pump house and each shelter's stub, under a lamp over its doors.
- **The visitors' centre** (airbase3d.ts): a paved, kerbed forecourt before
  the door (`VISITOR_FORECOURT`, where you stand), a flat canopy and lamp
  over the door, the glass lit at night, benches, bins and bollards (near
  only); kerbed islands with a tree at the bay rows' west ends
  (`VISITOR_ISLANDS`, `VISITOR_TREES`); cars parked in about two bays in
  five (`VISITOR_CARS`, the city's `parkedCars()`, solid); on the roof
  terrace three viewing binoculars along the north rail and two benches.
- **The range and the walls**: the firing line's shelter (a flat roof on
  posts across the lanes before the range house) and the range's red flag;
  the watchtowers' ladders, platform rails and cabin doors (near only),
  their cabins' windows lit at night; the wall gate's lamps either side of
  its doors, a lit window band each side, hazard bands down the opening.
- **Night across the camp**: the buildings' window bands (the HQ, the
  barracks, the mess hall, the range house) and the guardhouse's lit warm
  at night (`WINDOWS`, one lit material); pools at the range house's door
  and the wall gate.
- Fine detail is near only; on phones only the markings, the solid
  buildings, the cars (always the far model) and the lit glass.
- **Phones and speed**: the boot's code held at its budget (775 KB, not
  raised): the car park's cars and the field's hose tower and pump house
  are their chunks' data, their solids joined as the chunks come in; every
  pool at a door in one written-out list (`DOOR_POOLS`), tested against
  what it lights.
  Measured after (2026-12-06), every site of the base built in Node, before
  the loop (b77e157) and after (70d4f41), draws counted as meshes' materials:
  desktop 426 to 467 draws over the whole base (+10%; 237 to 254 of them near
  only), triangles 345K to 353K (+2%); phones 181 to 205 draws (+13%),
  triangles 16.2K to 17.5K. A view draws only the sites it sees, so a view
  of part of the base adds less. Headless `?bench` was too slow on the
  software renderer to finish (about 20 minutes a view), so no frame times.
  Then (the owner's pick, 2026-12-06) the lit glass made steady neon, so
  it shares a site's one neon draw with its lamps: phones 205 to 196 draws
  (desktop 467 to 455), the same glow at night, the glass by day a dark
  warm grey rather than navy. The rest of the extra draws are the camp's
  buildings' glass, where a site has no lamp to share with.
- **The night flip**: the review shots' night came out lit as day because
  headless Chromium's clock steps back; a frame's time step is never
  negative now (index.ts), and the night shots are night.
- The shots, before and after, day and night: `docs/blend-shots/airbase-loop-before/`
  and `airbase-loop/` (phones: `airbase-loop-phone/`).

## For the owner's sign-off

1. The edge at about x −45, keeping the east approach lights (or about
   −100, with those lights shortened).
2. One gate only: the service gate goes (or a plain second gate on the
   south side).
3. The visitors' centre staying exactly where it stands.
4. The lines on the map.

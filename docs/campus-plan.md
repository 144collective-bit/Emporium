# The hospital and university quarter (the east)

The owner's call (2026-12-11): after Ironside Works (`docs/industry-plan.md`),
the next district to plan while that one waits for Riverside Raceway. This is
the east ward's missing piece from the land plan's first round
(`docs/buildout-plan.md`: "East (money and pleasure): the hospital, the
university").

**Phase 0 (the survey and the drawing) done, 2026-12-11: the map is
`docs/campus-map.png`, signed off by the owner the same day ("Map looks
right"). Phase 1 (the land and the streets) was built 2026-12-11 and signed off
2026-12-12. Phase 2 (the hospital) was built and signed off 2026-12-12. Phase 3
(the university's quads) was built and signed off the same day. Phase 4
(the rest of the campus) was built and signed off the same day. Phase 5
(the green and the river) was built and signed off the same day. Phase 6
(life, night and sound) was built and signed off the same day. Phase 7
(places, the map and the review) was built 2026-12-12 and signed off
2026-12-27: the plan's last phase. All of it is on `main` since that day.** Built a phase at a
time, each with the owner's sign-off. Keep this plan and its row in
`docs/plans.md` up to date.

## Landing it on `main` (the owner's call, 2026-12-24; begun 2026-12-26)

Everything below was built on the branch `claude/laughing-dijkstra-v7i808`
(pull request #454) on 2026-12-11 and 12 and never merged, and `main` went on
132 commits without it. The build loop (`docs/build-loop-plan.md`) brings it
over **a phase at a time, onto `main` as it stands**, never by merging that
branch: "built" and "signed off" below are the branch's; what's on `main` is
ticked here. #454 is closed, with a note, once the last is in.

- [x] **0. The plan and its survey** (2026-12-26): `npm run campusmap` run
  again on the city of that day. **The land is still clear:** no solids, none
  of it on the golf course, flat, the same streets, the lowest flight at
  44.7; the map redrawn is identical to the one signed off. Nothing has to
  move.
- [x] **1. The land and the streets** (2026-12-26; Phase 1 below), as it was
  built, set beside what `main` has gained since (Ironside Works' and the
  raceway's lines in the same lists). The start-up code 770.1 of 775 KB gz
  (1.5 up). **Phone numbers** (the low tier, the city's own `?fps` counter):
  before it, 182 draws over the campus and 180 at street level on the second
  road; with it, 182 and 182.
- [x] **2. The hospital** (2026-12-26; Phase 2 below), as it was built. The
  start-up code 771.1 of 775 KB gz (1.0 up). Phone draws 185 over the campus
  and 182 at street level. Pictures by day and by night on the phone set,
  which the branch had left for later.
- [x] **3. The university's quads** (2026-12-26; Phase 3 below), as they were
  built. The start-up code 772.1 of 775 KB gz (1.0 up). Phone draws 189 over
  the campus and 186 at street level. Pictures by day and by night on the
  phone set.
- [x] **4. The rest of the campus** (2026-12-26; Phase 4 below), as it was
  built. The start-up code 773.2 of 775 KB gz (1.1 up). Phone draws 195 over
  the campus and 195 at street level. Pictures by day and by night on the
  phone set.
- [x] **5. The green and the river** (2026-12-26; Phase 5 below), as it was
  built. It would have taken the start-up code to 774.9 of 775 KB gz, so five
  pieces of data only later chunks read were moved out of it first (2.3 KB:
  `docs/guide/performance.md`): 772.6 with both. Phone draws 195 over the
  campus and 195 at street level. Pictures by day
  and by night on the phone set.
- [x] **6. Life, night and sound** (2026-12-26; Phase 6 below), as it was
  built, but for two things: `main` already dresses a late arrival so that
  nobody lacks legs (crowdlook.ts `coverUp()`), so the branch's own way of it
  in `life.ts` was left out; and the hospital's visitors wear joggers, not
  track pants, which had put the desktop crowd's meshes over their limit. The
  start-up code 772.5 of 775 KB gz. The crowd's spare slots 520 to 590 (phones
  280 to 300), as signed off. Phone draws 199 over the campus and 203 at
  street level. Pictures by day and by night on the phone set.
- [x] **7. Places, the map and the review** (2026-12-27; Phase 7 below), as
  they were built: the one phase the owner hadn't signed off on the branch,
  signed off 2026-12-27 ("Land the four pins"). Its panels are numbered 58 to
  61, since Ironside Works took 57. The start-up code 773.1 of 775 KB gz.
  In a browser: each of the four doors gives its prompt and opens its panel,
  and the panels and the Map tab's Larkhill fit at 320, 375, 768, 1024 and
  1440 wide and on a phone's side, nothing cut off.

**All of it is on `main`.** #454 is closed.

**What to watch:** the start-up code. The branch added 6.8 KB to it (755.8 to
762.6 of 775 KB gz) and `main` has grown since: 770.7 on 2026-12-26, 768.6
with Ironside Works' moving parts put back in their own chunk. So the quarter
has 6.4 to fit in, and the limit isn't raised without the owner: only what the
boot needs of each phase (its solids, its land, its doors) goes in it.

## The land (read from the city's data, 2026-12-11; drawn in Phase 0)

- **The first idea doesn't fit.** "East of the Neon Mile, below the golf
  course" is Crestmont's: its flats run from x 294 to 454 and down to the
  river (`CREST_RECT`). The quarter goes east of Crestmont.
- **What's open on the north bank:** from Crestmont's east side (x 454) to
  the wall's inner face (x 800), between the golf course to the north (its
  edge at about z -40) and the river (z 71): about **330 by 100**.
- **It already has streets.** Four country roads cross it from x 479 to
  their turning loops at x 694: `ew0-e` (z -5), `ew1e-e` (z 17), `ew2e-e`
  (z 43) and `ew3-e` (z 65, the bank). `golf-drive` leaves `ew0-e` at about
  x 499 and climbs north to the clubhouse. Between the roads the land lies
  in three strips, 22 to 26 deep and 215 long, with a fourth north of
  `ew0-e` up to the golf course.
- **Pine woods** stand on the strips between about x 520 and 660.
- **Level ground:** Crestmont's hills end north of it; no rise shows on it.
- **The other candidate:** the south bank east of the airport (about x 455
  to 790, z 140 to 420), far bigger and with one road only (`ew4-e`). Kept
  for the east bank's own district unless the owner picks it here
  (question 2).
- **Rules already made that touch it:**
  - nothing that exists moves: the four roads' lines and loops stay, and
    `golf-drive` with them;
  - everything stays under the old roof's cap (`EMPORIUM_ROOF`, 12.5) but
    for the owner's exceptions (question 5);
  - nothing threatening: the hospital is a place, never a health system;
    there's no player health outside the Fight Club's ring;
  - the phones are near their limit: the quarter is its own lazy chunk,
    measured on the phone tier every phase.

## What it could be (to agree)

A calm, leafy quarter beside Crestmont: the city's learning and its care,
the money ward's respectable side.

- **The hospital** at the west end, nearest town: a ward block over a wide
  podium, the emergency entrance with its canopy and ambulance bays, a
  helipad on the roof, a multi-storey car park, a small garden for the
  patients, a pharmacy and a flower stall at the gate.
- **The university** east of it: two or three quads of old stone round
  lawns, a clock tower, a domed library, a great hall, lecture theatres, a
  science block in glass, the students' union with a café terrace.
- **Between and round them:** halls of residence, a row of bookshops and
  cafés, a sports ground with a pavilion and a running track, a botanic
  garden with a glasshouse, a boathouse on the river with rowing eights
  out on the water.
- **Its streets:** the four roads dressed as town streets along the
  quarter (sidewalks, lamps, trees), short cross lanes between them that
  wander rather than run square, and quads and paths open on foot from
  every side: no dead ends.
- **Its edges:** playing fields and the botanic garden towards the wall, a
  hedge and trees against the golf course, the river walk along the bank.
- **Its people:** students with bags and bikes, staff in scrubs at the
  hospital's doors, rowers, a porter at the gate.

## The owner's answers (2026-12-11: "Use your picks")

The first choice of each question below, all nine:

1. **The name:** Larkhill (Larkhill General, Larkhill University).
2. **Where:** the north bank east of Crestmont, between the four roads.
3. **One quarter:** the hospital at the west end, the campus east of it.
4. **The four roads:** their lines stay, dressed as town streets along the
   quarter (sidewalks, lamps, trees).
5. **How tall:** one exception, the hospital's ward block to about 20.
   Everything else, the clock tower too, under 12.5.
6. **Scenery first,** with three pinned places that say "coming soon": the
   hospital, the library, the students' union.
7. **The look:** old stone quads and a clean modern hospital.
8. **Something to do there:** decided once it stands.
9. **The order:** built before Ironside Works, which waits for the raceway.

## The questions as asked

The pick taken is first in each.

1. **The name.** Larkhill (Larkhill General, Larkhill University) /
   Kingsmere / Ashby Fields / one of your own.
2. **Where.** The north bank east of Crestmont, between the four roads /
   the south bank east of the airport.
3. **One quarter or two.** One, the hospital at the west end and the
   campus east of it / the hospital only for now / the university only for
   now.
4. **The four roads.** Their lines stay, dressed as town streets along the
   quarter (sidewalks, lamps, trees) / left as country roads, the quarter
   set back behind hedges.
5. **How tall.** One exception, the hospital's ward block to about 20 (as
   the south's new blocks), the clock tower under 12.5 / everything under
   12.5.
6. **Scenery or places.** Scenery first with three pinned places that say
   "coming soon" (the hospital, the library, the students' union) / places
   to walk into from the start.
7. **The look.** Old stone quads and a clean modern hospital / all
   concrete, the dystopia's own / all modern glass.
8. **Something to do there, later.** Decide once it stands / rowing on the
   river as a mini-game / the running track as one.
9. **The order.** Build it before Ironside Works, since Ironside waits for
   the raceway / after Ironside.

## Phases

Each is small, tested, measured before and after on the phone tier (`?fps`,
`?bench`), and waits for the owner's sign-off.

### Phase 0: the survey and the drawing (done and signed off, 2026-12-11)

`npm run campusmap` (`scripts/campusmap.mjs`) reads the city's own data,
prints the survey and draws `docs/campus-map.png`: what stands there today
and the quarter's draft over it (`DRAFT` in that script: nothing in the
city's code yet). Nothing in the city changed.

**The survey:**

- **The land is clear.** East of Crestmont (x 454) to the wall's inner face
  (x 800), between the golf course and the river, there are no solids and no
  blocks.
- **The draft's outline:** x 457 to 791, z -67 to 74: **334 by 141** at its
  widest (the hospital's corner runs north, west of the golf club's drive),
  about 36,700 square tiles of land. It keeps off the golf course (its edge
  at z -35 to -41) and 10 off the wall and its floodlights.
- **The four roads:** `ew0`, `ew1e`, `ew2e` and `ew3` run as town streets
  from Crestmont to x 479, then on as country roads (`ew0-e` at z -4.5,
  `ew1e-e` at 17, `ew2e-e` at 43, `ew3-e` at 64.5) to turning loops at x
  694. `ew3-e`'s loop is set back north on a stub and overlaps `ew2e-e`'s.
  `golf-drive` leaves `ew0-e` at x 502.
- **The strips between them** are 18 to 23 deep. North of `ew0-e`, under
  the golf course, is the deepest, about 27.
- **East of the loops** (x 706 to 790) is a block of about 84 by 105 with
  no road on it at all.
- **Pine woods** stand on 31% of the draft, between about x 516 and 660 on
  every strip. The draft keeps the north strip's as Larkhill Wood and
  builds on the rest.
- **The ground is flat:** no hill and no roll anywhere on it.
- **Past the old edge:** everything east of x 720 (`EXT`) is in the strip
  out to the wall: the sports ground and the botanic garden. The seam map
  stops at x 720.
- **What flies:** the lowest of the airport's eight flights anywhere near
  it passes at 44.7 (`jet-c`): a ward block at 20 is well under.

**The draft** (the map's; every place is rough, for the owner to move):

- **The hospital, north-west:** Larkhill General in the deep north strip
  east of the golf club's drive, its ward block (to about 20) over a
  podium, the helipad on its roof, the emergency entrance on `ew0-e`. West
  of the drive: the car park and the patients' garden. This answers the
  thin strips: the hospital stands where the land is deepest, with no
  bridge over a road.
- **The west end, by Crestmont:** a row of shops and cafés, staff houses,
  halls of residence.
- **The middle:** the science block and the lecture theatres on the first
  strip; the Old Quad, the clock tower and the library on the second; halls
  of residence on the third.
- **The east end:** the students' union, the great hall, a new quad.
- **Larkhill Wood:** the pines kept, north of the top road, a path through
  from the drive to the pavilion.
- **East of the loops:** the sports ground and its pavilion, the botanic
  garden with its glasshouse and pond.
- **On the bank:** the river walk end to end, the boathouse.
- **Two cross lanes** wander north to south between the four roads, and a
  service lane runs from a loop to the sports ground. Footpaths cross every
  quad.

**To settle in Phase 1** (found by the survey):

- **Dressing the four roads.** They're `rural` streets with ditches, fences
  and field gates (`ruralfence.ts`). As town streets along the quarter they
  lose those and gain sidewalks and lamps: their lines and loops stay, but
  their kind changes from x 479 to 694. The snapshot holds them, so this is
  a change made on purpose, on the owner's answer 4.
- **Cross lanes off country roads.** A junction on a `rural` street is new,
  as at Ironside.
- **The bank is thin.** From `ew3-e` to the water is 8 to 15: room for the
  river walk and a small boathouse, nothing more.

**The baseline** is Ironside's, taken the same day from the same build
(`docs/industry-plan.md`): the boot 755.8 of 775 KB gz, the biggest lazy
chunk 58.4 of 60.

**The land today**, shot with the review tool (`npm run shots`, desktop, by
day; `docs/campus-shots/`): `before-south.webp` (from over the river) and
`before-road.webp` (along `ew1e-e`). Four straight roads over grass, pines
scattered between, the golf course behind. A third view from the east wall
wasn't taken: the headless renderer ran too slow there.

**Left for Phase 1's own "before":** that third view, the phone tier's and
night's shots and the draw calls there (`SHOTS_BENCH=1`), taken the day the
building starts.

### Phase 1: the land and the streets (built 2026-12-11, signed off 2026-12-12)

Built as `larkhill.ts` (DOM-free, `tests/larkhill.test.ts`) and
`larkhill3d.ts` (its chunk, `LAZY_DISTRICTS` id `larkhill`); the detail is
`docs/guide/larkhill.md`.

- **The four roads keep their lines and stay country roads in the plan**,
  dressed as town streets from x 484 to 684: no verge, ditch, fence or
  field gate on a side with a block, a sidewalk and lanterns instead. The
  top road's north side is dressed only along the hospital; the bottom
  road's river side is as it was. Their joins, loops and traffic are
  untouched.
- **Ten blocks** (ref `larkhill`): three rows of three between the roads
  and the hospital's block (x 507 to 569, z -30 to the top road) east of
  the golf club's drive. Lawn inside a sidewalk for now.
- **Two cross lanes, car-free** (College Lane, Scholars' Lane), bending at
  each road, paved, with bollards at each mouth. **A call made while
  building, for the owner to confirm:** the survey's open question was a
  junction on a country road; rather than add streets that change the
  baked traffic routes, the lanes are for walking and cycling only, and
  cars keep to the four roads. If the owner wants them driven, they become
  plan streets in a later phase.
- **The land**: trees kept off the built land only (Larkhill Wood either
  side of the hospital keeps its pines), the ground lawn, the area
  `larkhill`, lantern lamps (29 along the sidewalks).
- **Checked**: typecheck, lint, the tests (3,045 pass), the budgets (the
  boot 757.4 of 775 KB gz, 1.6 up; the biggest lazy chunk unchanged). The
  picture is `docs/campus-shots/phase1-south.webp` (desktop, by day).
- **Left for later phases**: the service lane to the sports ground and the
  car park's block (4), the river walk (5), the crowd's style (6), the
  map's pins and the hub's Map tab (7), the phone tier's and night's
  shots.

### Phase 2: the hospital (built and signed off 2026-12-12)

Phase 1 was signed off by the owner on 2026-12-12 ("A": start Phase 2).
Built as `larkgeneral.ts` (DOM-free, `tests/larkgeneral.test.ts`) and
`larkgeneral3d.ts` (in Larkhill's chunk); the detail is
`docs/guide/larkhill.md`.

- **Larkhill General** on the north block: a two-storey podium with the
  ward block on it (five floors of ribbon windows, white with a teal
  line), its teal lift core the top at about 20 (the owner's answer 5),
  the helipad and plant on the roof.
- **The south front, along the road:** the emergency entrance under a
  deep red-edged canopy with three painted bays at the west end, the main
  entrance under its canopy in the middle with the name over it, the
  pharmacy's front at the east end; a paved forecourt and a flower stall.
- **The car park** at the east end: three open decks and a stair tower.
  Solid all round: cars don't drive in and its inside isn't drawn.
- **The patients' garden** at the west end: a clipped hedge with two
  gaps, paths to a round bed, benches, five trees.
- **Solids and doors** with it (`GENERAL_SOLIDS`, `GENERAL_DOORS`).
- **Checked**: typecheck, lint, the tests (3,051 pass), the budgets (the
  boot 758.4 of 775 KB gz, 1.0 up; the biggest lazy chunk unchanged). The
  wide world's tests weren't run again: nothing here reads the edge. The
  pictures are `docs/campus-shots/phase2-front.webp` and
  `phase2-east.webp` (desktop, by day; the east one from before the last
  touch-ups to the name board, the lobby's glass and a lamp).
- **Left for later phases**: ambulances and parked cars, staff and
  visitors (6); the pinned place that says "coming soon" (7); the night's
  and the phone tier's pictures.

### Phase 3: the university's quads (built and signed off 2026-12-12)

Phase 2 was signed off by the owner on 2026-12-12 ("Start Phase 3").
Built as `larkquads.ts` (DOM-free, `tests/larkquads.test.ts`) and
`larkquads3d.ts` (in Larkhill's chunk); the detail is
`docs/guide/larkhill.md`.

- **The quad kit:** a quad is data (its outside, its ranges' depth and
  height, its sides, its gateways) and one drawing: honey stone ranges
  under slate roofs, two rows of windows, chimneys, a passage at each
  gateway with the range carrying on over it, paths across the lawn.
- **The Old Quad** on the middle block: four ranges, a gateway on every
  side. **The clock tower** over its north gateway onto the road, the
  university's name carved over the arch, a clock on four faces: the
  tallest thing here at about 11.8, under the old roof (answer 5).
- **The library** east of it across a paved court: a portico of six
  columns and a pediment on the road, a copper dome on a drum.
- **The great hall** on the block east of Scholars' Lane: one tall slate
  roof, buttresses with tall windows between, a porch on the lane, a slim
  copper spire.
- **The New Quad** on the south-east block: three ranges, open to the
  river.
- **Solids and doors** with it (`QUAD_SOLIDS`, `QUAD_DOORS`).
- **Checked**: typecheck, lint, the tests (3,056 pass), the budgets (the
  boot 759.4 of 775 KB gz, 1.0 up; the biggest lazy chunk unchanged). The
  wide world's tests weren't run again: nothing here reads the edge. The
  pictures are `docs/campus-shots/phase3-over.webp`, `phase3-hall.webp`
  and `phase3-north.webp` (desktop, by day).
- **Left for later phases**: the rest of the campus (4), the trees and
  the river walk (5), students and porters (6), the library's pinned
  place (7).

### Phase 4: the rest of the campus (built and signed off 2026-12-12)

Phase 3 was signed off by the owner on 2026-12-12 ("Start Phase 4").
Built as `larkcampus.ts` (DOM-free, `tests/larkcampus.test.ts`) and
`larkcampus3d.ts` (in Larkhill's chunk); the detail is
`docs/guide/larkhill.md`.

- **Lark Row** on the north-west block: ten painted shopfronts facing
  south onto the second road (bookshops, cafés with tables out, a
  stationer's, an outfitter's, a cycle shop), each its own colour and
  made-up name, the roof line stepping.
- **The science block** on the north middle block: three floors of glass
  in a white frame, an observatory dome on the roof, a glass link to the
  round zinc lecture theatre.
- **The students' union** on the north-east block: brick and glass, its
  name lit, a café terrace under parasols on the south side.
- **The halls of residence** on the two south blocks west of the New
  Quad: five brick houses of three storeys under slate roofs (Wren, Finch,
  Heron, Martin, Swift), a porch each, ways through between.
- Everything under the old roof's cap (the science dome the tallest, about
  11.8). Solids and doors with it (`CAMPUS_SOLIDS`, `CAMPUS_DOORS`).
- **Checked**: typecheck, lint, the tests (3,063 pass), the budgets (the
  boot 760.4 of 775 KB gz, 1.0 up; the biggest lazy chunk unchanged). The
  wide world's tests weren't run again: nothing here reads the edge. The
  pictures are `docs/campus-shots/phase4-row.webp`, `phase4-science.webp`
  and `phase4-halls.webp` (desktop, by day).
- **For the owner:** the middle-west block (`lark-bw`) is still lawn. The
  first draft named it for staff houses, but no phase lists them: they
  could go there, or the sports ground and its pavilion, in Phase 5.
- **Left for later phases**: trees, the botanic garden, the sports ground
  and the river walk (5), students and bikes (6), the union's pinned
  place (7).

### Phase 5: the green and the river (built and signed off 2026-12-12)

Phase 4 was signed off by the owner on 2026-12-12 ("Start Phase 5").
Built as `larkgreen.ts` (DOM-free, `tests/larkgreen.test.ts`) and
`larkgreen3d.ts` (in Larkhill's chunk); the detail is
`docs/guide/larkhill.md`.

- **The sports ground** on the middle-west block (`lark-bw`, lawn until
  now): a clay running track round a pitch mown in stripes, goals, and a
  white timber pavilion under a green roof at the east end, its veranda
  facing the pitch.
- **The botanic garden** in a clearing of Larkhill Wood north of the top
  road, east of the hospital: a clipped hedge round a lawn, the
  glasshouse (glass walls and barrel roofs in a white frame, a taller bay
  across the middle), a round pond with lily pads, planted beds, gravel
  paths, benches. Two ways in: a gate on the top road (its fence opens
  there) and a footpath through the wood to the hospital's block.
- **The boathouse** on the bank below the New Quad, where the flat is
  widest: blue boards under a red roof, three boat doors to the water, a
  slipway down the bank, a pontoon short of the boats' lanes, racks of
  rowing shells beside it.
- **The river walk**: the promenade the bank already had, dressed along
  the quarter with benches, low lanterns and trees on the flat of the
  bank.
- **Street trees** along the four roads, just inside the sidewalks, clear
  of every wall, gateway, porch, forecourt and lane.
- Everything under the old roof's cap (the glasshouse's bay the tallest,
  about 5.8). Solids and doors with it (`GREEN_SOLIDS`, `GREEN_DOORS`);
  the wood's trees keep off the garden and its paths (`GREEN_KEEPS`).
- **Where it differs from the survey's draft, for the owner:** the draft
  put the sports ground and the botanic garden east of the turning loops.
  That strip's width changes with the world's size in the wide tests, so
  both were built on fixed land inside the quarter instead: the sports
  ground on the block that was still lawn, the garden in the wood by the
  hospital. Say if either should move.
- **Checked**: typecheck, lint, the tests (3,070 pass), the budgets
  (the boot 762.1 of 775 KB gz, 1.7 up; the biggest lazy chunk
  unchanged). The wide world's tests weren't run again: everything here
  is on fixed numbers away from the edge. The pictures are
  `docs/campus-shots/phase5-*.webp`
  (desktop, by day).
- **Left for later phases**: rowers on the water, students, bikes, night
  and sound (6), the pinned places (7).

### Phase 6: life, night and sound (built 2026-12-12, signed off)

Phase 5 was signed off by the owner on 2026-12-12 ("Start Phase 6").
Built as `larklife.ts` (DOM-free, `tests/larklife.test.ts`) and
`larklife3d.ts` (in Larkhill's chunk), with the crowd's styles in
`crowdlook.ts`, the rowers in `riverlife.ts` and the sound in
`ambience.ts` and `sound.ts`; the detail is `docs/guide/larkhill.md`.

- **The crowd's styles**: `campus` (students in hoodies, track tops and
  puffers in maroon, navy and bottle green, a backpack on most, headphones
  on many, a few tutors in tweedy suits) and `hospital` (scrubs in teal,
  blue and green, white coats, nothing on their heads), by where a person
  stands (`districtAt()`).
- **People**: pairs talking in the quads and the court, readers on the
  benches, window shoppers on Lark Row, a queue on the union's terrace,
  people waiting at the hospital's doors; walkers round the quads' lawns,
  along the lanes, the river walk, the garden's long walk and the
  hospital's forecourt; joggers round the track. Half of them on phones.
- **Bikes**: two riders along the river walk and back, on their bikes.
- **Rowers**: the university's eight in maroon and navy, out and back off
  the boathouse between the first two boats' lanes (the bank side of the
  first lane is too narrow for a turn).
- **Ambulances**: two parked in the outer emergency bays, white with a
  teal band and a steady blue light bar; made up, no cross, no siren.
- **Night**: the windows were already lit; low lanterns now stand at the
  corners of the quads' lawns, down the court, by the library's steps and
  in the botanic garden.
- **Sound**: a quiet hum over the quarter, the park's birdsong by day and
  its owl at night, the café's murmur on the union's terrace, and the
  clock's chime on the hour from its tower (lighter and quicker than St
  Aldwyn's and City Hall's bells).
- **Where it differs from the plan, for the owner:** the plan had an
  ambulance driving to town and back. The public roads carry the city's
  own traffic, and a scripted vehicle can't see it (it would drive
  through cars), so the ambulances are parked. One could drive if it were
  made one of the traffic's own vehicles: a bigger job in `life.ts`, to be
  asked for by name.
- **Two things in the city's own crowd, changed with it** (`life.ts`,
  `index.ts`): a spare slot filled by a chunk is now dressed in the kind
  it was made as (an outfit of another kind left its trousers out, so
  people from any chunk could stand with no legs at a distance: seen in
  this phase's first pictures); and the crowd's spare slots went from 520
  to 590 (phones 280 to 300), since every chunk's people at once had 516
  of them before Larkhill's 66 (phones get 28 of them).
  `tests/spareslots.test.ts` counts Larkhill's now.
- **Checked**: typecheck, lint, the tests (3078 pass), the budgets
  (the boot 762.0 of 775 KB gz; the biggest lazy chunk unchanged). The
  pictures are `docs/campus-shots/phase6-*.webp` (desktop, day and
  night).
- **Left for Phase 7**: the pinned places, the map, the review.

### Phase 7: places, the map and the review (built 2026-12-12, to sign off)

Phase 6 was signed off by the owner on 2026-12-12 ("Start Phase 7"); the
owner chose four pins of the two, four or six offered.

- **The four places** (`larkplaces.ts`, DOM-free, the boot's;
  `tests/larkplaces.test.ts`): **Larkhill General** (`larkgeneral`, at the
  main entrance), **Larkhill University** (`larkuni`, at the clock tower's
  gateway), **The Botanic Garden** (`larkbotanic`, at the glasshouse's
  door) and **The Boathouse** (`larkboat`, on its apron; you arrive on the
  river walk). Each has a pin, a "coming soon" panel with Walk in, a
  marquee line and a live line by the hour, a door's prompt on foot, a
  line in `PLACES` and `LIVE_PLACES` (so the owner's live settings can shut
  it), and fast travel and taxis to it.
- **The Map tab** has a district of its own for them, **Larkhill**
  (`maptab.ts` `AREAS`), before Out of town.
- **The guide** is `docs/guide/larkhill.md`, in `CLAUDE.md`'s index since
  Phase 1.

- **Checked**: typecheck, lint, the tests (3082 pass) and the wide world's
  (3082 pass), the budgets (the boot 762.6 of 775 KB gz), `npm run smoke`
  (all 45 scenes, over two runs: the first was cut off by the session's
  time limit). In a browser: walking up to each of the four doors gives
  its prompt and its panel; the Map tab lists Larkhill's four at 375 wide
  with no sideways scroll (`docs/campus-shots/phase7-*.webp`).
- **Not checked**: the other widths (320, 768, 1024, 1440) and phones on
  their side for the new panels (they're the same template as every
  "coming soon" place), the phone tier's pictures of the quarter, and a
  frame-rate measure on a real GPU (the headless renderer here draws a
  frame or two a second, so `?fps` and `?bench` mean nothing in it).

What was planned:

- Its places in `PLACES` and `LIVE_PLACES` with their marquee and live
  lines, through `live.closed()`, in a district of their own in `maptab.ts`
  `AREAS`; pins on the world map.
- Its guide file in `docs/guide/` and its line in `CLAUDE.md`'s index.
- The review shots (day, night, the phone tier), the widths, `npm run
  budget`, `npm run smoke`.

## What has to keep working

- Nothing that exists moves: the four roads, their loops, `golf-drive`,
  Crestmont and the golf course stay as they are.
- The budgets are raised only on purpose; the low tier's trims stay.
- Made-up names only on every sign; no real hospital, university or crest.
- Nothing threatening: no illness or injury shown, nothing in it attacks.

## The risks

- **Thin strips.** 22 to 26 deep between the roads is shallow for a
  hospital: its block may need to span a road's two sides with a bridge
  over it, or stand in the deeper strip north of `ew0-e`.
- **Phones.** Stone quads with arcades are heavy if every arch is modelled:
  kits and instances, the fine detail near only.
- **Next to Crestmont and the golf course.** Two finished districts on two
  sides: the edges need the most care.

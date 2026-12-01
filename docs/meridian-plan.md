# Port Meridian: a city for driving and combat

The owner's call (2026-11-28): a change of plan. The first other city isn't
drawn by hand in the map creator: the owner describes it and the map is
written from that, on the blank level. It is the cyberpunk port of
`docs/cities-plan.md`, rebuilt round driving and combat. One phase at a
time, each with the owner's sign-off. The groundwork (the map file, the
stage, the map creator) is `docs/cities-plan.md` and `docs/guide/cities.md`.

## The owner's answers (2026-11-28)

| Asked | Answer |
|---|---|
| Which city | The cyberpunk port, rebuilt for driving and combat |
| Its name | **Port Meridian** (made up) |
| Size | 900 x 900 tiles |
| Combat | Players against players, and against computer fighters |
| Who can be fought | Anyone in this city |
| Where | The whole city, with a few safe places |
| Multiplayer | Computer fighters first; player against player later, when the game server is turned back on |
| Losing a fight | Nothing but the fight: wake at the nearest safe place with everything |
| Trouble in the street | A heat level and city security that comes after you |
| How it looks | Harder than a cartoon knock-out, still stylised: no gore |
| Driving | Free roam on roads built to be driven; stunts and chases. No races against other cars |
| Districts | The port and container yards, the tower core, the old town and markets, industry and wasteland; multi-levelled, sky roads through the city |
| Road features | A ring motorway, a raised spine through the towers, a drained channel, bridges, a tunnel and big jumps |
| Levels | Three: below (the channel, the tunnel), the ground, one deck of sky roads |
| Coast | The sea to the east |
| First | The map, then driving; combat after |

## Port Meridian's own rules

Sector 7's rules are Sector 7's. These hold in Port Meridian only, the
owner's calls above; nothing here changes Sector 7.

- **There is fighting, and things attack you.** Sector 7's "nothing
  threatening, nothing attacks you, the crowd is never a target, no health
  outside the ring" does not hold here. The player has health in this city.
- **Anyone can be fought, anywhere**, but for the safe places: the arrivals
  airport, shops' insides, the player's garage. No weapon fires there and
  nothing follows you in.
- **Losing costs nothing but the fight.** Nothing is dropped, nothing is
  taken, and no player ever takes anything from another.
- **Stylised, no gore.** Hit flashes and impacts; a downed fighter stays
  down a while, then is gone. No blood, no bodies left lying.
- **Heat.** Trouble raises a heat level; city security answers in steps
  (drones, patrols, armoured units) and gives up when it loses you.
- **No races against other cars** (street races stay retired everywhere).
  Stunts, speed traps, drift zones and chases only.
- Unchanged from everywhere else: Dorras are earned by playing, never
  bought, cashed out or given a real value; rewards are Dorras and XP only;
  free play; made-up names only (factions, security, shops, signs), never a
  real brand or person, never the token; nothing of a particular film, book
  or game copied; motion optional; phones kept light; sound off until
  turned on.

## The layout (a first draft, to be signed off on the plan view)

900 x 900 tiles, x from -450 (west) to 450 (east), z from -450 (north) to
450 (south). The sea fills the east; the land rises gently to the west.

| District | Where | What it is | Built for |
|---|---|---|---|
| The port | The east shore, x 200 to 380 | Quays, cranes, container stacks as a maze, wide lorry roads, a breakwater | Cover fights, drifting |
| The old town and markets | Between port and towers, x 40 to 200 | Tight lanes, three canals in from the harbour, night markets under the sky roads | Close fights, technical driving |
| The tower core | The middle, x -160 to 40 | Huge towers on wide avenues, plazas, giant signs; the sky roads run between the towers | Fast avenues, fights on two levels |
| Industry | The north-west | Refineries, a power yard, pipe runs over the roads | Long sightlines |
| The wasteland | The west and south-west | A scrapyard, dirt, the channel's upper end, the marked jumps | Stunts |
| Arrivals | The south-west corner | The airport Degen lands at: a safe place | The way in |

Roads, drawn first, the districts hung on them:

- **The ring motorway**: a fast loop round the whole city about 60 tiles in
  from the edge, on the deck along the shore and through the towers' north
  side, on the ground in the west. An exit into every district.
- **The spine**: one long sky road from the port's gate west through the
  tower core to the ring, with ramps down every few blocks.
- **The drained channel**: a wide concrete flood channel below street
  level, from the wasteland diagonally through the old town to the harbour:
  a hidden fast route, with ramps in and out and bridges over it.
- **Bridges, a tunnel, jumps**: two bridges over the harbour mouth and the
  canals, one tunnel under the tower core joining the channel to the ring's
  west side, and marked jumps (the channel's banks, the scrapyard, a broken
  stretch of sky road).
- Under those: avenues on a loose grid in the towers, streets that bend
  round the canals in the old town, lorry roads in the port, tracks in the
  wasteland. Nowhere a dead end on foot.

## What the map file needs first

- A third level: `level` on a street becomes -1 (sunk: the channel, the
  tunnel), 0 or 1 (`MAP_VERSION` 2, its migration in `cleanMap()`).
- Districts: a name and a character on a zone, so the stage and the life
  know where they are.
- Ramps: where two levels join, worked out from streets that meet at an end
  on different levels.
- Safe places, jumps and the ring's exits as places.

## Phases

1. **The map** (built, 2026-11-28; the layout waits for the owner's
   sign-off). The file's third level and districts; Port Meridian in
   `CITIES` (a test city until it opens); its whole land, water and road
   network on all three levels written from this plan (`maps/` beside the
   code, cleaned and tested: every street on the level, every district
   reached by road, every dead end with a footpath on). Seen on the plan and
   in 3D on the Vercel preview. **The owner signs off the layout here.**
2. **Roads you can drive** (built, 2026-11-28, but for the tunnel's
   inside). Real carriageways from the centre lines: kerbs,
   lanes, junctions, the deck and its barriers, the channel's walls, ramps
   between levels, bridges, the tunnel. The rules of what's road and how
   high it is at a point, DOM-free and tested.
3. **Driving** (built, 2026-11-28). The car on the stage, on the driving rules Sector 7 has
   (`drive-sim.ts`), with collisions from the map, a chase camera and the
   touch controls. The jumps work.
4. **The city built.** Zones filled from the building kits by district; the
   giant towers, the container maze, the signs. Batched and instanced,
   measured on the phone tier.
5. **Life.** Traffic on every level, a crowd by district, the sky.
6. **On foot and armed.** Walking on the stage; health in this city; the
   guns; people who fight back, run or fall; the safe places.
7. **Heat.** The heat level, city security's steps, losing them, chases.
8. **Stunts and jobs.** Jumps scored, speed traps, drift zones, chase jobs;
   Dorras and XP.
9. **Flights.** The airport's board in Sector 7 lists Port Meridian; the
   save keeps which city Degen is in; a save for this city apart from
   Sector 7's.
10. **Player against player.** When the owner turns the game server back
    on: fights between players, under the rules above.

Phases 3 and 6 are the big ones: driving and walking are written against
Sector 7 today, so each is a split of what's about moving from what's about
the place, with Sector 7's own tests and `npm run smoke` holding it still.

## The owner's answers before Phase 1 (2026-11-28)

- **Factions**: three gangs, one each for the port, the old town and the
  wasteland; the towers are held by a corporation. Names, colours and looks
  still to ask (made up).
- **The sky**: always night, rain coming and going (`sky: 'night'` in the
  map file; the rain comes with Phase 5).
- **The centrepiece**: one giant corporate spire, the tallest thing in the
  game: Meridian Spire, in The Spires.
- **What Degen brings**: everything (cars, guns, clothes, Dorras).
- **How the map's written**: all of it from this plan, then the owner says
  what to change.

## As built (Phase 1)

`src/scripts/city3d/maps/port-meridian.ts`, held by
`tests/meridian.test.ts`. See it at `?city=port-meridian` (3D) and
`?city=port-meridian&edit` (the plan).

- **Districts** (made-up names): Breakwater (the port, north and south of
  the harbour), Lantern Row (the old town, three canals), The Spires (the
  tower core), Ironside (industry), The Burn (the wasteland), Arrivals.
- **52 streets on three levels**: the ring motorway (its east half on the
  deck, crossing the harbour's mouth; its west half on the ground), the
  spine (a sky road from the port's gate through The Spires, down to the
  ground in the west), the drained channel from The Burn to the harbour, the
  tunnel from the channel under The Spires to the ring's west side, and the
  districts' own avenues, streets, lanes and paths.
- **Three jumps** marked: Bank Jump and Scrap Jump in The Burn, The Gap on
  the spine over Lantern Row.
- The test holds it as one road network with no dead end, every district
  on a ground street and near the ring, nothing drawn through the sea.
- **Not there yet, on purpose**: ramps between the levels (the levels meet
  only where a street ends on another), the land between the districts in
  the north and the south-east (open, for the owner to say what goes
  there), buildings, the breakwater, real quays (the shore is a smooth
  line).

## The owner's answers on the first layout (2026-11-28)

- **The two empty areas** (the north between Ironside and Breakwater, the
  south-east inland of the port): left as open wasteland for off-road
  driving.
- **Denser, now**: "more like a real city, like Tokyo, cyberpunk style".
  Done as an inner loop of sky road tight round The Spires and Lantern Row,
  and a fine web of small streets grown in every built district.
- **Two ways off the ring for every district.**
- **Next: Phase 2**, real roads.

## As built (the denser map, and Phase 2)

- **252 streets.** Added to the first layout: the inner loop (`loop-deck`,
  a motorway on the deck, crossing the spine twice), the spine carried west
  past the loop and down a ramp of its own (`spine-foot`), and each built
  district's web (`WEBS`, `webOf()` in the map's file): a lattice of
  crossings, each moved a little, linked along rows and columns with some
  links left out, dead ends taken away, each unbroken run one street. A run
  ends where another passes or on a hand-drawn street, so nothing is a dead
  end. Seeded: the same map every time. The Spires' blocks are 23 tiles,
  Lantern Row's 15 and the most crooked, Breakwater's 20 and nearly
  straight, Ironside's 30.
- **Ramps** (`to` on a street: the level it ends on): eight exits off the
  ring's deck (two each for the north, Breakwater's two halves and the
  south; the ring's west half is on the ground and meets its streets at
  junctions), four off the loop, two off the spine, two down into the
  channel, and the tunnel coming up to the ring.
- **Phase 2, the roads** (`maproads.ts`, DOM-free, `tests/maproads.test.ts`;
  drawn by `drawRoads()` in citystage.ts): every street a carriageway at its
  own height, pavements a kerb up on avenues, streets and lanes, dashed
  centre lines that stop at the junctions (731 of them, found only where
  streets meet at the same height), a lit line down the motorways. A road in
  the air (a deck, a ramp, a street over the channel or a canal) has its
  slab, a barrier each side and piers down to the ground. The channel is its
  concrete floor in its cut. `roadsOf(map).at(x, z)` is every road under a
  point with its height, the highest first: what driving will stand on.
- **Not there yet**: a tunnel is not drawn under the ground (only its
  mouths are marked), so it can be seen on the plan but not driven through
  in 3D until Phase 3 gives it an inside; a junction is two carriageways
  laid over each other, with no rounded corners, stop lines or lights;
  ramps join a road at an angle with no slip lane; no street lamps.

## The owner's answers before Phase 3 (2026-11-28)

- **The car**: a new one made for this city (not the saved car from Sector
  7's garage, for now).
- **Handling**: the same as Sector 7's.
- **Off a sky road**: you fall to the level below and keep going. No barrier
  holds you: a deck's edge is a low rail (`BARRIER_H`) you go over.
- **Density**: good as it stands.

## As built (Phase 3, driving)

Press **Drive** on Port Meridian's bar (`?city=port-meridian`).

- **The Shrike** (a made-up name): a low wedge with a lit bar across its
  nose and tail (`SHRIKE` in mapdrive.ts, drawn by `buildShrike()` in
  stagedrive.ts). A sports car's size and numbers, on Sector 7's own
  handling: `shrikeTune()` is `tune()` with a `Feel`, as every Sector 7 car
  has.
- **Sector 7's car rules, shared**: the handling, drifting and soft
  collisions moved word for word from drive-sim.ts into `carstep.ts`
  (`stepCarIn()`), which has nothing of any one city in it. drive-sim.ts
  keeps `stepCar()` as Sector 7's own walls round it and re-exports the
  rest, so nothing else in Sector 7 changed; a test holds the two to the
  same result.
- **The levels** (`mapdrive.ts`, DOM-free, `tests/mapdrive.test.ts`):
  `supportAt()` is what a car at its height stands on (the highest road or
  ground not more than a kerb above its wheels: a sky road overhead isn't
  it, nor the land over a tunnel); `stepMapCar()` drives it, lets it fall
  off an edge and land, throws it off a crest when the ground falls away
  faster than gravity (the channel's banks are the first jumps), stops it
  at a tunnel's wall and at a pier at its own height, and puts it back on
  the last road it stood on when it goes into the water.
- **Tunnels and trenches**: a ramp below the ground (into the channel, the
  tunnel's way up to the ring) has a trench cut for it (`groundOf()`), so
  it's open to the sky where it climbs; the rest of a tunnel is a tube
  under the land (floor, walls, roof, a lit strip), and the camera drops in
  behind the car.
- **Controls**: W A S D or the arrows, Space the handbrake, R back on the
  last road, Esc out. On a touch screen, steering under the left thumb and
  the pedals under the right. The bar reads the car, its speed and the
  district it's in.
- **Not there yet**: no sound; no gamepad; nothing to hit but piers, the
  spire and tunnel walls (no buildings, traffic or people yet); the car
  doesn't lean, and has no inside; no way to get out and walk (Phase 6);
  your Sector 7 cars don't come with you yet (the owner's "bring
  everything" waits for the save's link, Phase 9); a landing is only a loss
  of speed, not a score (Phase 8).

## The look (the owner's reference pictures, 2026-11-28)

Five pictures of a cyberpunk city, for mood: nothing in them is copied, and
the writing on their signs isn't used (Port Meridian's signs get a made-up
glyph set of their own).

- **The main feel is the teal canyon**: cold teal haze, towers so tall and
  close the sky is a strip, crossings stacked over the street, red signs,
  bright headlamps on a wet road.
- **To build**: thick fog and wet, reflecting roads; footbridges and pipe
  runs between the towers at several heights; flying traffic in the gaps
  (life, not driven); one giant hull in dock hanging over Breakwater.
- **Glow**: Sector 7's rule holds (small, very bright things only), with a
  setting to turn it up or down by hand.
- **The owner's brief for the buildings** (more pictures to come): the city
  all connected, a road system that works and is well designed, some large
  complex buildings, everything built with driving in mind, a high level of
  detail.
- It will be the game's own look (flat shading, ink outlines), not a
  render: the palette, the haze, the density, the outlines and the light
  are what's matched.

## The buildings (the owner's pictures and answers, 2026-11-28)

Four more pictures, for The Spires, to drive through or onto. Two are
from an existing game: the ideas common to the genre are used (a sheer
glass shaft, a slab a line passes through, a round tower of rings,
colour-blocked panels, a tower of screens over a crossing); no building of
theirs is recreated, and screens show made-up glyphs and patterns, never a
person or real writing.

- **Four signature buildings in The Spires**: Meridian Spire (a sheer dark
  glass shaft, a lit seam, a notched crown, a road round its foot); a tower
  the spine's sky road drives through; a round car park tower you drive up
  ring by ring to a roof that joins the inner loop; a megablock with a road
  arcade through its base, facing a plaza crossing with a screen tower over
  it.
- **Dark shafts, colour in the light.**
- **Roads through and onto them**; no insides beyond that for now.
- **One building first**: Meridian Spire with the haze, the wet roads and
  the night light, for the owner to judge the style before the rest.

## As built (Phase 4, the first slice: Meridian Spire and the look)

- **Meridian Spire** (`SPIRE` in maplandmarks.ts, DOM-free,
  `tests/maplandmarks.test.ts`; drawn by meridian3d.ts, the city's own
  chunk): 238 tiles tall, the tallest thing in the game. An eight-sided
  glass podium, a ring canopy over the drive on four columns, a shaft in
  two stages that step in, a lit seam down its north and south faces, two
  blades and a notch for its crown, a red light on each tip. Its windows are
  one small texture repeated, most panes dark: it glows as many small
  lights, never as a lit slab.
- **Its drive**: `spire-loop`, a street round its foot under the canopy,
  with a gate north and south onto The Spires' streets; the district's web
  ends on the loop. A test drives a full lap of it without touching the
  podium or a column.
- **The haze**: a cold teal fog that thickens with distance, the sky a
  dome from the haze's colour at the horizon to near black overhead.
- **Street lamps** (`lampsOf()` in maproads.ts): sodium lamps at the kerb of
  every motorway, avenue and street, on alternate sides, clear of the
  junctions, none in a tunnel. Each has a small lit head and a soft pool of
  its light stretched along the road, as a wet road gives it back.
- **Glow** on the bar: Low, Normal, High (the bloom's strength), kept in
  `degen-city-stage-v1`. Normal is Sector 7's rule.
- **Not there yet**: the wet look is the lamps' streaks only (no true
  reflections, no rain); the other three signature buildings; every
  ordinary tower (The Spires is still open ground between its streets);
  footbridges, pipes, flying traffic and the docked hull.

## The road plan redone (the owner's call, 2026-11-28)

The owner on the roads as built: "some of the road design doesn't make
sense" (a ramp landing at a slant in the middle of a street and across a
junction, pavements lying across carriageways, side streets joining
anywhere). The owner's example of what's wanted: a flowing street map,
main roads in long curves, roundabouts as hubs with roads radiating from
them, streets in rings crossed by spokes, clean T-junctions, every block
filled, a river and a railway shaping it.

The owner's answers:

| Asked | Answer |
|---|---|
| How much to keep | **Redo everything**: the whole road plan again, big roads included; districts and the Spire may move |
| Roundabouts | A few big ones as hubs |
| The centre | **Meridian Spire in the middle of a grand roundabout**; avenues radiate from it, streets ring it; the city is laid out from it |
| Sky roads | Follow the rings and spokes: one sky ring round the centre, two or three sky spokes out to the outer motorway |
| Ramps | Motorway-style slip roads on the outer motorway (peeling off parallel, merging with their own lane, clear of junctions); spiral ramps at the inner hubs |
| Lanes | Drive on the right. Motorways three lanes each way with a divider, avenues two each way, streets one each way, lanes single |
| Blocks | Streets first, signed off; buildings after |
| Natural lines | A winding river (the hills to the harbour, bridged; the drained channel its concrete lower stretch), a raised railway with stations, parks and plazas placed on purpose |

What the rework must get right (the faults in the first plan):

- **Junctions are built, not overlapped**: pavements cut back, corners
  rounded, the crossing paved as one piece, stop lines.
- **A ramp lands along the road it joins**, with a merge lane, never on a
  junction.
- **Junctions are spaced**: a least distance between them by road kind,
  side streets meeting main roads near square.
- **Lanes are marked**: lane counts by kind, a divider, edge lines.

Its phases, each signed off: **R1** the new plan on the plan view (the
land, the river, the rings, spokes, hubs, sky roads, railway, parks), with
tests that hold the spacing and the joins; **R2** real junctions and
roundabouts drawn, lanes marked; **R3** slip roads and spirals (built 2026-11-29, without the spirals); **R4**
driven and tuned. The first plan and Phase 2's roads stand until R1 is
signed off.

## R1, first try: rings and spokes (rejected, 2026-11-28)

The first plan was Meridian Spire in a roundabout at the centre, six spokes
out from it and four rings round it. The owner: "no, that's just concentric
circles. Match the map I gave you. We are making it fun to drive." It was a
diagram, not a city. Don't lay a city out from one centre again;
`tests/meridian.test.ts` now fails if any street circles a roundabout.

## R1, second try: a plan in the map's manner (not literal enough, 2026-11-28)

Main roads of my own laid as long bends, three roundabouts off-centre, a
wandering web between. The owner: closer to my map, trace its main roads
more literally; the small streets smoother and more curved; three
roundabouts is right; one sky road is enough for now.

## As built (R1, the owner's map traced; waits for the owner's sign-off)

`maps/port-meridian.ts`, the same every time. The owner's
picture is 576 by 625; `at(u, v)` puts a point of it on the land inside the
motorway, and each main road is read off it point by point.
`tests/meridian.test.ts` holds each to its place on the picture.

- **The Circus** is the map's upper roundabout (north-west), Meridian Spire
  in its middle. Five roads meet it: in from the west edge, in from the
  north over the river, out west-south-west, east in the Great Curve under
  the river to the harbour's front, and the Spine south to the Cross Road.
- **South Circus** is the map's lower roundabout: the Centre Arc north up
  through the middle to the Great Curve, the East Road to the quay, the
  Arrivals Way west, and two roads south to the motorway.
- **The Cross Road**: the map's long road across the middle, beside its
  railway, from the west edge to **Lantern Circus**, the one roundabout the
  map doesn't have, by the harbour.
- **The side roads**: West Side and West Mid down the west beside the long
  park, East Side beside the big one, the North Cross and North East above
  the river.
- **The river** as the map has it: in at the west, up round the north-west,
  east across the north, then down its concrete channel to the harbour.
  **Two railways** on viaducts where the map's are, five stations. **Four
  parks**, the map's green blocks, and two plazas.
- **Ours, not the map's**: the sea, the port and its quays, the motorway
  round the city (its ramps down now short, so roads from the north and
  south meet it on the ground), the Skyway, The Burn (open ground, now in
  the south-east).
- **Small streets**: see below (grown again after the owner's next note).
- A new test holds that **every road's end is a real join at its own
  height**: a road that stops under a deck looks joined on the plan and is
  a dead end in the city (the first two tries had some).

### The small streets, grown again (the owner, 2026-11-28)

The owner on the small streets as first grown: "this picture shows messy
road design. Polish further. This is the foundation of the city so it has
to be right." The picture showed streets crossing each other and the main
roads at shallow angles, doubling back in hairpins, and running side by
side. They were a bent lattice that folded over itself and knew nothing of
the roads it crossed. It's replaced (`grow()`, its rules `GROW`):

- **A side street leaves its parent road at a right angle**, from a point a
  block clear of every junction.
- **It follows the lie of the roads**: at each step it heads along or
  square to the direction the nearest main roads run, bending 7 degrees a
  step at most, so it's one smooth line and the grain of the streets turns
  with the main roads.
- **It ends where it meets another road, near square** (62 degrees or
  more), and never crosses one: every junction a small street makes is a T,
  or, where a street starts exactly opposite a T already there, a square
  crossroads.
- **A line that breaks a rule isn't laid at all**: one that would meet at a
  slant, run alongside another road (within 13 tiles), land within 17 tiles
  of a junction, or run into the water, a park or a roundabout.
- Side streets grow back streets the same way a block behind the road, and
  those grow more (five generations).
- **Embankment and frontage roads** (laid by hand) give the streets by the
  water and the motorway something to end on: a road on each bank of the
  river, and one inside the motorway across the south.

`tests/meridian.test.ts` holds the finished map to each rule: square
meetings, no kink or doubling back, no crossing, no two side by side,
junctions a block apart.

### The thin areas filled (the owner's pick, 2026-11-28)

The owner: fill the port, Lantern Row, the west and the south-east; Lantern
Row as tight crooked lanes, much denser than the rest; The Spires' blocks
and the mix of crossroads and T-junctions are good as they are. 209 streets
now.

- **Each area is grown by rules of its own** (`RULES`): the city's (`GROW`,
  ids `st-`), Lantern Row's (`ROW`, `row-`: lanes and footways, blocks
  under half the city's, the lie of the roads itself wandering so the lanes
  do) and the port's (`DOCK`, `dock-`: straight yard roads, close
  together). The city is grown first, then the lanes, then the yards, each
  ending on what was laid before; the city's streets stop at the edge of
  the other two.
- **More roads laid by hand for streets to end on**: a wharf road round
  each half of the port by the water (the yard roads run from quay to
  wharf, under the motorway's deck), a road inside the motorway in the
  north-west, and one along The Burn's north edge.
- The tests check each grown street against the rules of its own area, and
  hold at least 100 city streets, 25 lanes and 16 yard roads.

**Not there yet, on purpose (R2 and R3)**: junctions are still two roads
laid over each other and a roundabout a plain loop (R2: pavements cut back,
corners rounded, lanes marked); the Skyway is reached only from the
motorway, no slip roads, no way down into the channel (R3); the west
strip beside the long park and the far north-west beyond the river are
still open; Lantern Row's middle, round its plaza and roundabout, could
take more lanes; the map's smaller side roads are grown, not traced; the
railways and stations are stand-ins.

## As built (R2, real junctions and roundabouts, 2026-11-28)

The owner signed the layout off for R2 (the west strip left as park and
open ground, Lantern Row's density about right).

- **The rules** (`maproads.ts`, tested): `laneLines(kind)` is what's painted
  along a road (drive on the right: a motorway three lanes each way, a lit
  divider and edge lines; an avenue two each way, a yellow line between the
  ways; a street one each way, dashes); `junctionKit(roads)` is what each
  junction is made of: a **rounded kerb corner** each side of a road that
  ends on another and in each quarter of a crossing (`CORNER_R`), and a
  **stop line** where a road gives way (a T's stem; at a crossing the
  narrower road, both when alike; never a roundabout's own ring). Two roads
  end to end are one road carrying on; a sky road over a street is no
  junction.
- **Drawn** (`drawRoads()` in citystage.ts): pavements are **cut back**
  where another road's carriageway passes (the road's line is drawn in
  short pieces near its junctions, `refine()`, so the cut is close), the
  corners filled with a round of pavement, a stop line across the
  right-hand half of the road with a **crossing** past it on streets and
  avenues, the lanes painted between junctions, and a **roundabout's
  island**: a kerbed, planted disc with a thin lit ring (the Circus has the
  Spire's forecourt). A roundabout's ring has no pavement on its island
  side and is dashed as one way.

**Not there yet**: no arrows painted in the lanes; the traffic lights
stand still (nothing drives by them yet).

## As built (the junctions polished, 2026-11-29)

The owner's picks: polish the junctions first, traffic lights where
avenues meet, a roundabout's island a paved plaza with a landmark in its
middle, then R3.

- **Pavement cuts follow the road they meet**: a pavement is laid in two
  strips (the kerb's and the back's), each cut on its own, in pieces of
  `FINE.step` 0.7 near a junction, so a cut steps round a roundabout's
  curve or a slanted join rather than ending square.
- **Lamps keep off the crossings**: none within `LAMP_CLEAR` (12) of a
  junction's middle.
- **Traffic lights** (`junctionKit().signals`, tested): where two avenues
  meet on the ground (neither a roundabout's ring), every arm has a stop
  line and a light on the pavement to the right of the traffic it faces;
  at a slanted junction the post is moved back off the other road. One
  road shows green, the other red; they stand still for now.
- **The islands** are paved (the pavement's own colour, a dark band), each
  with a monument (`maplandmarks.ts`, drawn in `meridian3d.ts`, places in
  the map): **The Needle** on South Circus (a three-sided dark pylon that
  tapers, lit bands, a red tip) and **The Great Lantern** on Lantern Circus
  (four legs, a cage with a small lit core, a roof with lit eaves). Both
  are far under the Spire; a car runs into their plinths.

## As built (R3, every level reached, 2026-11-29)

- **A new street kind, `slip`** (citymap.ts: 3.6 wide, one lane, no
  pavement, no centre line; the map creator has it as "Slip road").
- **Nine slip roads** (`SLIPS` in the map; each a ramp from a deck's level
  to the ground): five off the sky road (`sky-off-north`, a pair either
  side where it crosses the Great Curve, a pair onto the East Road in the
  south) and four off the motorway's deck (`ring-off-north-port`,
  `ring-off-channel`, `ring-off-harbour`, `ring-off-south-port`). Each
  leaves its deck at a T, stays up until it's clear, comes down over its
  last `RAMP_RUN` and meets a street or an avenue square, a block from the
  next junction.
- **Two ways into the channel** (`channel-in-west`, `channel-in-east`):
  off the Great Curve, down a trench cut in the bank, onto the channel's
  floor, one near its head and one near its mouth.
- **How they were placed**: the finished street plan was searched for ways
  down that pass over nothing while they're low, keep out of parks and
  water and land clear of junctions, so **no existing street moved**; the
  chosen lines are written in the map by hand and tests hold them to those
  rules. Slips are laid after the grown streets and nothing grows from one.
- **Rules and drawing**: a slip gives way where it lands, not where it
  leaves a deck; the road it lands on rounds its kerb to it; a deck's
  barrier is left out across a slip's mouth; a pier never stands in a road
  that passes below (the deck spans it).
- **Tests**: every road is joined to the rest by junctions at its own
  height (Arrivals to the sky road, the motorway's deck and the channel's
  floor); each slip's ends, squareness, clearance and spacing; the channel
  ramps' trench; the drive test runs every new ramp's whole length.

**Not built** (the owner's calls, 2026-11-29: no spirals, two ways into
the channel are enough): spiral ramps at the hubs; a way into the channel
from the north bank; signs on the slips.

## The roads driven and cleaned up (the owner, 2026-11-29)

"Clean up any imperfect build errors too. We want to test the roads for
driving before we build any buildings."

- **Every road is driven** (`tests/mapdrives.test.ts`): a car goes down
  every road both ways by the real driving rules, steering for its lane,
  and the big roads again at top speed. It must never leave the ground, hit
  anything, end in the water or run off the carriageway.
- **What that found, fixed in the rules**:
  - A crossing road's pavement lay unseen across every junction, so a car
    met a kerb and hopped: `roadsOf().at()` now cuts a pavement where
    another road's carriageway passes at its height, as the drawing does.
  - A ramp's end lay a few hundredths over the road it joined: a ramp is
    now level over its last `RAMP_FLAT` (6.5) tiles (citymap.ts
    `riseAt()`).
  - Some slip roads kinked where they straightened to land: a slip's line
    now comes in square from 12 tiles out with its points evenly spaced
    (`squareTo()`, `leadIn()`), and `sky-off-curve-west` swings round to
    the south before it lands.
  - A car going up a curved ramp left the ground on a hair's change of
    climb: a jump now needs a real crest (`LIP` 1 in mapdrive.ts; the bank
    jump still flies).
- **What was cleaned in the drawing**:
  - A pavement ends exactly where its corner's round begins, with a short
    piece of pavement over the join: no tab out into the road, no notch.
  - The ground is laid in small squares where it's cut (a channel's bank, a
    ramp's trench), joined to the big ones without a seam, so a bank is a
    slope and not a saw's edge.
  - A way into the channel no longer flickers against the channel's floor
    or stands rail stubs on the bank; a roundabout's lit ring stands clear
    of its kerb; slip roads have an edge line each side.

**Still rough**: where a road joins a roundabout the pavement's back edge
steps a little; the ground by a trench shows a few ink flecks.

## The cars, and wider ramps (the owner, 2026-11-29)

"The car is sunken in to the floor. Make the on and off ramps wider and
with a much wider exit/entrance that curves outwards and widens as it
approaches the junction. The car needs to be faster and with the same
functionality as the Sector 7 cars. Allow car selection too."

- **The car stands on the road**: a road's top is drawn `LIFT.street` over
  the land, and the car was drawn at the land's height, so its wheels were
  in the road. stagedrive.ts lifts it by that on a road.
- **Slip roads are wider, with flared mouths** (maproads.ts): a slip is 5.2
  wide (it was 3.6), and over its last `FLARE.run` (26) tiles at each end
  its carriageway widens by up to `FLARE.out` (8) a side, slowly then
  faster, so its edges curve out into the road it joins (`halfAt()`). The
  driving rules and the drawing both read it: the mouth is road to drive
  on, the joined road's pavement or barrier is cut right across it, and it
  stops at the joined road's middle.
- **The mouths cleaned up** (the owner's screenshot, 2026-11-29: spikes
  out of both sides of the sky road where a slip peeled off at a slant, and
  the slip's edge lines across the deck's lanes): the flare was measured
  from the middle of the joined road and was the same on both sides. A
  slip's `mouth` (worked out in `roadsOf()`) is now where its middle clears
  the joined road's carriageway at each end, with a share of the flare for
  each side: all of it where the slip meets that road square or leans
  towards that side (the inside of the bend), next to none on the side
  behind. Inside the joined road it draws back to its own width, so nothing
  sticks out of the far side. Edge lines are never painted across another
  road (`drawRoads()`), and a slip's stop at its mouths.
- **The cars** (`mapcars.ts`, tested): the Shrike and all eleven of Sector
  7's models (`MAP_CARS`), each with its own handling and feel exactly as
  Sector 7 has it, at a faster pace (`PACE`: top speed 1.8, pick-up 1.55,
  brakes 1.4 times), all free to pick. Every one holds the motorway and the
  sky road flat out in the tests.
- **At the wheel** (stagedrive.ts): Sector 7's own car models
  (`createCar()`), brake and reversing lights and indicators
  (`carLights()`), the gear on the readout (`gearOf()`, the electric one
  `motorOf()`), three cameras on V (near, far, over the bonnet), a lean in
  the turns, the handbrake and drifting, a gamepad (as Sector 7's), a Drift
  button on the touch pad. **Car** on the bar (or C) opens the picker; the
  pick is kept in `degen-city-stage-v1`.
- **Not there yet** (Sector 7's cars have them): the engine's sound and the
  horn (the stage has no sound switch yet), skid marks, the inside of the
  car with Degen at the wheel, springs, your own garage's paint, kit and
  tuning.

## Every junction looked at (the owner's pick, 2026-11-29)

"I go round every junction and ramp in the city myself and fix what I
find." Contact sheets were made of every slip road's two mouths, every
motorway, roundabout and avenue junction, and a sample of the rest
(top-down close-ups through `?shots`), and what they showed was fixed:

- **A stub of the deck's barrier in a slip's mouth**: a road only looked
  for openings near its junction, and a slanted mouth runs far along it. A
  road a slip joins is now drawn finely and cut as far as the mouth runs.
- **Stepped pavement beside a mouth**: the joined road's pavement ends
  square at the mouth's widest, not in steps down its curved edge.
- **A way into the channel** has no mouth at its foot (it ran out forked
  onto the floor).
- **Crossings overlapping** where avenues meet at a slant: a stop line
  stands back by how slanted the junction is (`backOf()` in
  `junctionKit()`), so its whole width is clear of the other road.
- **A lamp in the road** where a road meets a roundabout at a slant:
  `lampsOf()` leaves out a lamp whose foot is in another road.
- **Stepped pavement where roads join a roundabout**: a corner's round is
  fitted to the through road's kerb where it will meet it, not at the
  junction's middle (a ring has turned by there).
- **Wedge gaps where two avenues meet end to end at a bend** (the harbour
  front and the quays): `junctionKit().bends`, a fan of road and pavement
  round the outside of the bend.
- **Corner pavement and paint sunk into streets on the hill**: corner
  pieces, stop lines and crossings were laid flat at one height; they now
  take the road's own height point by point (`onRoad()` in `drawRoads()`),
  the higher of the two roads at a corner.
- A slip road's stop line runs right across its mouth; the roundabouts' lit
  ring sits in on the paving.

**The rest, and the rough spots (the owner's picks, 2026-11-29)**: all 410
of the remaining junctions were looked at (thirty to a sheet), and:

- A corner's round is as deep as the two pavements and no deeper (it was a
  fan about the round's own middle, which stood out behind them as a
  block).
- A slip's own rail begins clear of its mouths; the roundabouts' lit ring
  is a flat band on the paving.
- Stop lines and crossings on the hill were half under the road they give
  way to: they're painted on whichever road is highest there.
- Where three roads end at one point (the quays' ends) the bend's fill made
  an arch across the third: none is laid there.
- A footpath runs a hair under the roads it crosses (it flickered), and has
  no stop line.

**Still rough**: where a road bends sharply its painted centre line shows
the bend as a corner (the curve is laid in few pieces: changing that would
move the streets); about fourteen junctions lie under the motorway's deck
and can't be seen from above; one slip's mouth runs over the end of a
neighbouring crossing (`ring-off-south-port`).

## Kerbs (the owner, 2026-11-29)

"Stop the car jumping when I hit curbs." At the map cities' faster pace a
kerb's rise over one step's run is as gentle as a ramp's, so it was counted
as a climb and the next step threw the car into the air. Going onto or off
a pavement is now always a jolt (`MapCar.kerb` in mapdrive.ts: the step
that changes it gives no upward speed), at any speed and any angle; ramps,
banks and the jumps are as they were. `tests/mapdrive.test.ts` drives over
kerbs at three speeds and four angles.

## No jumping, more speed, better-built roads (the owner, 2026-11-30)

"Stop the car jumping. Make the cars faster so the driving feels more high
energy and do another pass to fix esthetic errors and cheap build on the
roads, curbs, junctions and roads."

- **A car on a road stays on it** (mapdrive.ts): the crest rule that lifts a
  car into the air applies only on open ground (a bank, a jump). Over the
  top of a ramp, across a junction on a hill, up a kerb, at any speed, it
  stays down; it still falls off an edge. The view rides small steps on
  its springs (stagedrive.ts: the body's height and tilt are eased), so a
  junction on a slope is a soft rise.
- **Faster** (`PACE` in mapcars.ts: top speed 3, pick-up 2.8, brakes 2.1
  times Sector 7's; the owner's "faster still", 2026-11-30; eased to 2.7
  the same day, below), and it feels
  it: the view opens up to 26 degrees wider with speed, the chase camera
  drops and closes in, and the picture trembles a little near the top
  (`RUSH`, the owner's "stronger"; not under reduced motion). The stage
  steps the car 120 times a second. In the tests every car holds the
  motorway and the sky road flat out on the straights, easing off for hard
  bends: taken flat, a loose-tailed car slides off the sky road's tightest
  bend.
- **The roads' build** (`drawRoads()`): a course of lighter **kerb stone**
  along every pavement with its face down to the road, round every corner,
  on the bends and the roundabouts' islands; a thin **gutter line** along
  each kerb of an avenue and a street (`laneLines()`, `GUTTER`); an
  **arrow in each lane** as an avenue comes up to a stop line.

## Crash barriers, and the pace eased (the owner, 2026-11-30)

- **`PACE`** is top speed 2.7, pick-up 2.6, brakes 2 times Sector 7's (the
  owner's "back off a little" from 3); the speed effect is as it was.
- **Crash barriers on the decks' tight bends** (the owner's pick, for the
  loose-tailed cars that slid off the sky road): `guardsOf()` in
  maproads.ts finds every bend of a raised motorway tighter than
  `GUARD.radius` and stands a barrier along its outside, a little before
  and after; `guardSolids()` is what a car runs into (a row of small
  blocks, none in a slip road's mouth); the stage draws it tall with a thin
  amber line along its top. Everywhere else a deck's edge is still the low
  rail you can drive off. `tests/mapcars.test.ts` drives the loosest cars
  flat out, never lifting, down the sky road and the motorway's deck: none
  goes off.

## Nothing over the side of the raised freeway (the owner, 2026-11-30)

"Ensure cars can't drive over the side of the raised freeway." This takes
back the earlier call (2026-11-28) that a deck's rail is a kerb you go over
and you fall to the level below. `guardsOf()` now stands a crash barrier
along **both sides** of every raised motorway, the sky road, and their
ramps and slip roads wherever they're more than `GUARD.up` over the land,
open only where another road joins (a slip road's mouth, the sky road's
ends). `tests/mapcars.test.ts` aims a car hard at the edge every few tiles
along the sky road and the motorway's deck, both sides: it never leaves the
deck. The bends' radius rule is gone. A car can still fall where there's no
raised motorway: off a ground street's bridge, into the channel, off a
bank.

## The monorail and the buildings (the owner, 2026-12-01)

"Now we have roads in place. Let's build a monorail system for the city.
Its cyberpunk futuristic. Full detail." Then: "Let's start working in
buildings too. We need to make it dense and complex with buildings that
overpass roads and have metro monorail through them." The owner's picks:
the two railways become monorail lines on the same routes (1A), a
straddle beam (2A) at the railways' height just over the sky roads (3A),
two trains a line of three cars each (4A). Riding wasn't picked: it's a
phase to come.

### Phases

1. **M1, the line** (built): rules, pylons, stations, the timetable.
2. **M2, the drawing in full detail** (built, a first pass).
3. **B1, the buildings** (built, a first pass): dense plots, bridges over
   the streets, the monorail through buildings, all solid to a car.
4. **M3, riding**: up to a platform, board, ride with a camera, get off.
5. **B2, the buildings' second pass**: the three signature buildings,
   landmarks per district, interiors at street level, more variety.
6. **M4, life**: the trains' hum and doors, platforms that light as a
   train comes in, people on the platforms.

### As built (M1, M2, B1)

- **The monorail's rules** (`mapmono.ts`, DOM-free, `tests/mapmono.test.ts`):
  any street of kind `rail` long enough (`monoable()`) is a line of two
  beams `MONO.gauge` (6) apart, a train shuttling on each (`trainSide()`),
  so the two never meet. Pylons stand on the line's middle about every 20
  tiles, slid along until they're clear of every road at every level.
  Each station is a place of kind `station` on a line: an island platform
  between the beams (`PLATFORM_HALF`), a lift core down to the street on
  clear ground. The timetable (`trainAt()`, from the shared clock, the
  same for everyone): out to the far end and back, standing at every
  station (`MONO.dwell`), a smooth start and stop (`runAt()`). A train is
  three cars (`carsAlong()`). `monoBlocks()`: the pylons and cores, solid.
- **The buildings' rules** (`mapbuildings.ts`, DOM-free,
  `tests/mapbuildings.test.ts`): laid on a grid of tile squares, then each
  checked exactly against the roads and its neighbours. Plots along every
  street, avenue, lane and footpath in rows back from the road (alleys
  between), then the blocks' insides filled, each turned as its road or
  neighbour is. A district's character is `STYLE` (The Spires' towers
  rising towards the Spire, up to `BUILDING_MAX` 190, well under it;
  Lantern Row's narrow blocks; Ironside's sheds; the port's warehouses;
  The Burn's ruins; Arrivals' mid-rise). **Bridges** (`Span`): where two
  buildings face each other across a street, some are joined over it at
  `CLEAR` or more, never under a deck or by the monorail; in The Spires
  some are whole floors over the avenue. **Bores**: where the monorail
  runs straight over clear ground, a building stands over it with a
  tunnel through its middle floors for both tracks. `buildingBlocks()`:
  every building and bridge, solid to a car (oriented, mapdrive.ts
  `Block`, `blockGrid()`). About 1,950 buildings, 22 bridges and 5 bores in
  Port Meridian, laid in under a second.
- **The drawing** (`mapcity3d.ts`, its own chunk, loaded by the stage
  where a map has districts or a railway): towers in tiers of dark glass,
  windows one repeated texture (`towerface.ts`, shared with the Spire),
  a lit fin up a corner, a lit crown line, masts with red lights, blade
  signs and fascia boards in made-up glyphs (never a word or a number),
  a row of lit shop windows at street level, rooftop units and tanks,
  sheds with vents and stacks; the bridges with a lit line under each
  edge; the tunnels lit along their ceilings with a lit frame at each
  mouth. The monorail: tapered beams with a lit strip under each and power
  rails, square tapering pylons with lit seams and a crossbeam with red
  lights, stations with an island platform, yellow edges, low dark
  screens with a lit rail, a canopy over both tracks lit underneath, glyph
  signs, a windowed lift core with lit doors. The trains: instanced
  (fourteen draws for all of them), a sloped nose on each end car, lit
  windows, a stripe in the line's colour (the North Line cyan, the South
  Line magenta), a headlight bar, a roof pod.
- **The stage** now draws every frame while something moves (`tickers`,
  `liveLoop()` in citystage.ts); under reduced motion the trains stand
  where the clock had them. A railway that's a monorail line is no longer
  drawn as a flat viaduct, and its stations no longer as stand-in posts.

**Still to come or rough**: riding (M3); stations inside buildings; a
building's tiers are plain boxes (no curved or angled towers yet); laying
the city takes most of a second on a desktop, more on a phone.

## Still to ask

- The factions: how many, their made-up names and colours, whose turf is
  which district.
- City security's name and look.
- What the tower core's centrepiece is.
- Whether the city is locked to night and rain or keeps the sky's day.
- Which of Sector 7's cars, guns and clothes come with Degen.

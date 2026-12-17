# The raised highway and the roads

Part of the project guide (`CLAUDE.md` is its index). Moved here word for word from `CLAUDE.md`;
keep it up to date when what it describes changes.

- **The exits as they're signed** (docs/exits-plan.md Phase 7b1): four interchanges, one a side, each with two exits
  lettered by its number, its A off the clockwise (inside) carriageway and its B off the anticlockwise (outside) one,
  each signed with the districts it serves (made-up names; no numbers on a sign but the exits' own):

  | Exit | Signed | Leaves for |
  | --- | --- | --- |
  | 1A | Stadium · Westlake Park | ns0 |
  | 1B | Starlight Mall · Sunridge | ns3 |
  | 2A | Crestmont · Sunridge | ew0 |
  | 2B | Airport · Harbour | ew4 |
  | 3A | Southfield · General Aviation | ns3 |
  | 3B | Endswood · The Trenches | ns0s |
  | 4A | Southbank Docks · Aldwyn's Green | ew4 |
  | 4B | Uptown · Kart Park | ew0 |

  The data is `exitsigns.ts` (DOM-free and light, the boot's: `EXIT_NAMES`, `EXIT_SIGNS` with each exit's way, side,
  off-ramp and gore, `EXIT_XS`, and `exitBadge()`, where the world map letters it in a green badge, worldmap.ts).
  `viasigns.ts` (the highway drawing's chunk only) places two green gantries before every off-ramp (`GANTRIES`): an
  advance one `GANTRY_BACK.advance` (95) ahead of its gore, before its deceleration lane, posts on the median and the
  parapet, its panel the exit's letters on a yellow tab and its districts; and one at its gore (`GANTRY_BACK.exit`),
  EXIT and its letters with an arrow, a cantilever off the median (`cantilever`) where the parapet's open beside the
  ramp. Both are kept off the metro overhead (`METRO_S`) and the deck's lamps; their panels hang over the exit-only
  lane, inside the parapet (`gantryPanel()`). A RING HIGHWAY sign stands by every on-ramp's foot (`RAMP_SIGNS`). One
  sign atlas (`viaduct-signs`), drawn by viaduct3d.ts. Tested in `tests/exitsigns.test.ts`. The old exits' numbers
  (`EXITS`, 1 to 8 and 6A) are no longer signed anywhere; `EXITS` stays only as the arterials' old junctions some
  older code is laid from.
- **The high-tech kit** (docs/exits-plan.md Phase 7b2, `viakit.ts`, DOM-free, the highway drawing's chunk only;
  tested in `tests/viakit.test.ts`): a smart gantry over each carriageway ahead of every exit's advance sign
  (`SMART_GANTRIES`, `SMART`), a lane signal over each of its three lanes (`LANE_SIGNALS`, `Aspect`: a green arrow
  down; the atlas also holds a red X and an amber diagonal arrow; never a number); LED road studs along the lane
  lines and the deck's edges every `STUD.gap` (`STUD_LINES`, `studsAlong()`) and down every gore's edges
  (`GORE_STUDS`), tiny and glowing at night, near only and not on phones; CCTV masts on the median at each
  interchange and each corner (`CCTV_MASTS`, `MAST`); curve chevrons round the ring's four corners (`CHEVRONS`,
  `CHEVRON`, viaduct.ts `RING_CORNERS`) on each carriageway's outside of the bend, facing its traffic, pointing into
  the turn. All drawn inside the deck's own stretch sites by viaduct3d.ts (`smartGantry()`, `cctvMast()`,
  `chevron()`; the atlas `viaduct-kit-glow` and `viaduct-kit-board`), so they add no sites.
- **The exits were rebuilt** (the owner's ask, 2026-11-21, `docs/exits-plan.md`, signed off; Phase 1 done: the
  standard is `exitstd.ts`, DOM-free, `EXIT_STD`, `checkRamp()`, `checkInterchanges()`, tested in
  `tests/exitstd.test.ts`; Phase 2a done: the new interchanges are data in `exits2.ts`, DOM-free, `interchanges()`,
  `layInterchange()` from where the streets cross the ring (`crossingS()`), each carriageway's third lane
  (`thirdLanes`), two-lane ramps, gores, frontage roads with their signals, U-turn lanes and `links` for the
  movements, tested in `tests/exits2.test.ts`; 2b: all four, each from its streets' crossings on its own side,
  `SIDE_MID`; Phase 3a: the three-lane deck's cross-section, `DECK3`; nothing in the city reads it yet). Phase 3b
  done: the deck is three lanes each way (highway.ts `HIGHWAY_LANES`, `HIGHWAY_HALF`; viaduct.ts `DECK_HALF` 6.2),
  drawn with dashes between all three (viaduct3d.ts `DASHES_AT`), the old ramps out with its edge; the districts laid
  round the ring keep the edges the two-lane ring gave them (`BUILT_HALF`); traffic keeps two lanes until 3c. Four
  interchanges, one a side, with two-lane slip ramps to one-way frontage roads, the deck widened to three lanes each
  way, exit 6A retired. Until its Phase 7 switch, what's below describes the city as it stands. The old fit's
  pictures stay in `docs/exits-shots/` (their script went with the old ramps,
  Phase 7a2b).

- **The raised highway and the roads** (the owner's call): the ring highway
  rebuilt on a modern concrete box-girder viaduct all the way round, eight
  numbered exits laid as partial cloverleafs (district edges moved to make
  room, the owner's call), the metro rising over it, then the road upgrades
  (a swing bridge from Uptown to The Trenches, turn lanes and signals, rural
  roads past the highway, the concrete-era look), planned in
  `docs/highway-plan.md` in phases, each with the owner's sign-off; keep it
  up to date. Phase 1 (the shape as data) is built: `viaduct.ts` (DOM-free,
  tested in `tests/viaduct.test.ts`: the ring exactly, `ringAt()` /
  `ringPoint()` / `ringS()`; `DECK_Y`, `CLEARANCE`; `EXITS` (kept for their
  signs until docs/exits-plan.md Phase 7b1: the old exits' own ramps, `RAMPS`,
  `QUAD`, `REACH`, were removed in Phase 7a2b; each quadrant's `Form` was full,
  slip or none, the owner's call: open
  land only moves) and `viapiers.ts` (`PIERS`); Phase 1b (making room) is
  built: the ramps' land is exitland.ts `rampLand()`, the new interchanges'
  ramps since docs/exits-plan.md Phase 7a2b (the outskirts' trees keep off
  the ramps, and the seam map keeps The Trenches' ground off their land);
  Westlake Park's south-west corner, cut back for the old exit 8 until then,
  is square again (`EXIT_NOTCH`),
  Stadium Road comes in further north for exit 1 (stadiumroad.ts `IN`,
  `ROAD_LINE`), and the test holds every ramp clear; the fit is
  `docs/highway-exits-fit.png`. Phase 2 (the viaduct drawn and the ring
  raised) is built: no junction or slip lane with it at street level
  (`OUTER_SLIPS` went; `RING_MEETS` in streetplan.ts, where each arterial
  passes under), its traffic on the deck (routes.ts `RING_ROUTES`, six since
  docs/exits-plan.md Phase 3c: a loop in each of the three lanes each way, `THIRD` the third; `deck`; the new
  interchanges drawn since Phase 4 (all four), on for everyone since 7a1, and the city's own street plan, routes and
  ground since 7a2 (the switch and `?exits=old` gone; the old ramps, 6A's slips, their gantries, signs, piers' solids
  and lamps neither drawn nor solid, their code left until 7a2b): exitswitch.ts now only `EXITS_NEW.bank` (banking.ts,
  loaded at boot) and `EXIT_LANDS`, exits3d.ts
  `registerInterchange()`, a lazy district each (exits3d.ts the north's, exits-east3d.ts, -south3d.ts, -west3d.ts);
  the street plan with them in it, exitsplan.ts `exitsPlan()`, the city's `PLAN` since 7a2 (docs/exits-plan.md
  6a1: the old ramps out, the new ramps, frontage roads and U-turn lanes in; its routes baked with the city's since 7a2, exitsbake.ts and exitsroutes.ts gone: 6a2; their lights and ramp meters, 6a3; their ramps the ground and walls up there in place of the old ones, viaground.ts `useGround()`, `deckOpen()`: 6c1; the ring's corners banked 6% and the ramps' bends 4%, banking.ts `bankAt()` on `EXITS_NEW.bank`, drive-sim.ts `bankRoll()`, `BANK_HOLD`: 6c2; driven by the smoke run at each, `exits-<side>`: 6c3; taxis on the new plan and the crowd off the frontage roads' junctions, tests/exits6b.test.ts: 6b);
  life.ts draws them at `DECK_Y` and keeps them from following, stopping
  for or bumping anything at street level, `bodies.cars`' `y`), world.ts's
  street-level asphalt, lines, lamps, slips and river bridges gone;
  `viaduct3d.ts` draws it (`LAZY_DISTRICTS` id `viaduct`, a site every 12:
  the box girder, asphalt and lines, parapets with a steel rail, the median
  barrier, joints every `JOINT_EVERY` piers, hammerhead piers), its lamps
  in the median barrier (viapiers.ts `DECK_LAMPS`, at the boot), the piers
  solid (`PIER_SOLIDS`), the deck the walk camera's (`DECK_CAMERA`, in
  `CAMERA_GRID` only, with a bottom); the metro rises over it and its ramps
  (metro.ts `trackY()`, `PLATEAUS`, `HIGH_Y` 7.4 over `RISE`; Starlight Mall (Kart Park's until the park moved west), the station at exit 8 (Kart Park's until the park moved to Riverside Raceway),
  Southbank Docks and the Airport raised with it, its pillars clear of the
  ramps; metro-draw.ts draws every piece at its height, the train pitched on
  the climbs); the stadium's footbridge retired (above). Phase 3 (the
  exits) is built: every ramp a one-way street of kind `ramp` in the plan
  (`ys` its heights; a `-deck` merge crossing with the highway, unlit, and a
  lit `-foot` on its arterial; `raised()` in streetplan.ts is what's off the
  ground, left out of what's measured at street level); routes.ts's `merge`
  turn (straight on in the outer lane, `turnOf()`), every route point's
  height (`heightsOf()`, `Route.ys` baked, `heightOn()` / `climbOn()`: life.ts
  and taxi.ts draw cars there, and cars only meet what's at their height),
  taxis the quickest way (`HIGHWAY_PACE`), never stopping up there;
  `viaground.ts` (DOM-free): the deck and ramps as ground by height
  (`viaductY()` in walk.ts's `groundAt()`), their walls (`viaWallsNear()`:
  the ramps' sides always, the parapets only for a car up there, open at each
  ramp's taper, `deckOpen()`), walking stopped at a ramp's foot (`walkOff()`);
  since docs/exits-plan.md 7a2 all of it the new interchanges' ramps
  (`useGround()`), the old ramps' `rampAt()`, gaps, walls, piers and `rampSegs()`
  removed in 7a2b1; drive-sim.ts's `up` skips the
  river's walls under the deck; no getting out up there; exits3d.ts draws
  the ramps. Phase 4 (signs and the look) is built:
  `viadress.ts` and `viasigns.ts` (DOM-free; the signs' file the chunk's
  only): the green gantries and on-ramp signs (the new interchanges' since
  7b1: "The exits as they're signed" above), sound walls on the parapet past homes
  (`SOUND_WALLS`, `soundWall()`), under the deck between its piers
  (`UNDER`: car parks in town with their cars, `UNDER_CARS`; lock-ups by
  the yards and the Docks; half courts by The Trenches and Endswood, and
  between them by Endswood a skate spot and lock-ups in turn (`skate`,
  `skateParts()`, Endswood's Phase 6), murals on
  the piers there, `MURALS`, made-up words; `UNDER_SOLIDS` in `SOLIDS`), the
  soffit's lights over every street under it (`UNDER_LIGHTS`, pools at the
  boot; the old ramps' lamps and the world map's exit badges retired in 7a2b1;
  the new ramps' lamps since 7a3's first slice, `RAMP_LAMPS` again, laid along
  the plan's ramp streets; the world map's badges 1A to 4B since 7b1); drawn by viaduct3d.ts. Phase 5
  (the swing bridge, Uptown to The Trenches) is built: see Kestrel Bridge
  below. Phase 6 (turn lanes and signals) is built: at the busiest avenue
  junctions (routes.ts `arrowsAt()`, `Junction.arrows`: lit four-way
  crossroads on an avenue) the inner lane is for left turns and the outer
  for ahead and right, painted with arrows and a stop bar (`turnlanes.ts`,
  drawn by `turnlanes3d.ts`, `LAZY_DISTRICTS` id `turnlanes`; Uptown paints
  its own, the arrows' shape `arrowShape()` in roads3d.ts), and the lights
  give the avenue's left turns a green arrow first (`lightState(j, phase, t,
  left)`, a route stop's `left`, `ARROW`, `arrowCycle()`; a fourth head, an
  arrow, in life.ts; people wait while it's lit, pedestrians.ts `redLeft()`).
  Behind `?exits=new` (docs/exits-plan.md 6a3) the new interchanges' lights
  run their own way: where a frontage road crosses a street
  (`Crossing.signal`, `Junction.signal`) its traffic has one phase and the
  street's the other, whichever way either runs (routes.ts `phaseAt()`, no
  arrows there), the street's two crossings either side of the deck in step
  (`signal.sync`); and each on-ramp's foot has a ramp meter (`Crossing.meter`,
  `Junction.meter`, `METER`: green for one car, red for a few seconds, a pole
  of its own in life.ts), which the traffic and the taxis wait at.
  Phase 7 (country roads) is built: past the highway and whatever stands
  along them, the grid's roads run on to the edge as two-lane country roads
  (`rural.ts`: `ruralSplit()` in `cityPlan()`, streets of kind `rural`
  `<id>-w/e/n/s` from an unlit join, routes.ts's `join`, to a one-way turning
  loop near the edge, a bank avenue's up a stub inland; a road can end at a
  gate instead, `gated`, at airbase.ts `GATE_ROAD_ENDS`: none does since
  Northgate Air Base was made smaller, 2026-12-03, and `ns0-n` and `ns3-n` run
  to their own loops again: `docs/guide/airbase.md`; `RURAL`,
  `RURAL_RUNS`, `onRural()`), with verges, ditches, post-and-rail fences and
  field gates (`ruralfence.ts`: `FENCES`, `GATES`; `ruraldress.ts`: `riverSide()`;
  `RURAL_KEEPS` in landuse.ts), the odd lamp (`RURAL_LAMPS`, at the boot) and
  a little traffic (routes.ts `RURAL_SPOTS`); and the countryside's field
  hedges over the open land between them (`countryhedges.ts`, the
  improvement loop's H24, laid side by side: the north-west, then the
  west down to short of the river, then the north over the highway's top to
  Crestmont, then the east beyond the airport, Crestmont and the golf course,
  then the south from the river's banks to the wall, clear of its own field
  hedges (south.ts `HEDGES`); never on the golf course or through the stadium land's copses:
  `HEDGE_SIDES`, `HEDGE_RUNS`, `hedgeOpen()`: wandering lines cut wherever
  they'd meet a road, keep, the air base or the highway's reach, a field gate
  in each long run, a tree in them now and then; tested in
  `tests/countryhedges.test.ts`; not solid); drawn by `rural3d.ts`
  (`LAZY_DISTRICTS` id `rural`); the town pieces' asphalt, medians and lines
  stop at the join (world.ts `townRun()`). A grid road's id (`ew0`, `ns3`...)
  is its town piece now; a new thing out past where it ends is on its
  country road. Phase 8 (the concrete-era look) is built: `streetwear.ts`
  (DOM-free, the chunk's only): on the grid's town streets and the
  diagonals inside the highway (not Uptown, kept clean, nor The Trenches,
  worn their own way, nor the bridges), concrete gutters along the kerbs
  with drains, patches inside the lanes, cracks, manholes, stop lines into
  the lit junctions and give-way dashes into the rest; drawn by
  `streetwear3d.ts` (`LAZY_DISTRICTS` id `streetwear`). Phase 9 (polish and
  performance) is built and the plan is done: `?bench` views `hw-straight`,
  `hw-exit`, `hw-river`, `swing` and `rural`, and since docs/exits-plan.md Phase 8 one
  over each interchange, `hw-x1` to `hw-x4` (north, east, south, west); what only the drawing reads is
  out of the boot (the gantries, ramp signs, sound walls and murals are
  `viasigns.ts`, the rural fences and gates `ruralfence.ts`, each its chunk's
  only); keep new drawing-only data in files of that kind.
- **Exit 6A, retired** (docs/exits-plan.md: it sat inside the west interchange's deceleration lane; its slips went
  at the switch, Phase 7, and its letters are signed nowhere; Corner Road and Gate Hill stay, passing under the ring;
  Aldwyn's Green is signed from 4A). As it was (docs/south-plan.md Phase 5, the owner's calls): a ninth exit at the ring's south-west corner, between 6
  and 7, where the plan's two (south side and west side) didn't fit. `EXITS`' ninth entry (`n` 9 in ids, `label` '6A'
  on signs: draw and show `label`, never `n`), slips inside and out lying round the curve towards the south side. Its
  road in is `cornerroad.ts`: Corner Road (`corner-road`) from The Trenches' south-west corner square on under the
  curve to the Docks' ring road's corner, and Gate Hill (`corner-link`) down to the south's streets; `RING_MEETS`
  `corner-6a`. They're drawn by `corner3d.ts` (registered by viaduct3d.ts), their lamps `CORNER_LAMPS` (the boot's).

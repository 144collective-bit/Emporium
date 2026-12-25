# Exits plan: the motorway's interchanges, realistic and roomy

**Signed off by the owner (2026-11-21). Closed (2026-12-19): every phase done.** Phase 0, the survey, is done: this file and its drawings (`docs/exits-shots/`,
redrawn by `npm run exits-fit`). The improvement loop builds it a phase a night, after Track A's open jobs
(`docs/improvement-loop-plan.md`), each phase small enough to merge on its own, or split into sub-steps when it isn't.
Keep this plan up to date.

## What the owner asked (2026-11-21)

From three screenshots of the exits: "the motorway exits are too narrow and some of the design doesn't work properly.
It needs to flow and have plenty of space." The motorway is a key component and the city can be built round it;
buildings may be deleted so the exits fit. "Look at real exits from real motorways and plan thoroughly to make a high
tech, well designed motorway exit and on-ramp system. Remove what you feel is necessary and add what you need."

The owner's picks: a **mix** (diamonds by default, big loops only where there's open land), **two-lane ramps**, **extra
deck lanes** to get on and off, buildings **deleted as needed** with owned lots refunded automatically, and the plan
signed off once, then built by the loop.

## What's there today

Nine exits (`viaduct.ts` `EXITS`, 6A's road `cornerroad.ts`) on a raised ring 1,840 units round (about 3.3 km). The
arterials cross the ring in four clusters, one on each side, 69 to 141 units across, and the exits sit in pairs inside
them: 69 units apart on the north and south sides (about 125 m), 141 on the east and west, with 6A 131 from exit 7.
Because a ramp couldn't climb between two crossings, every exit lays all its ramps on one side of its street, a
partial cloverleaf squeezed into a corner. In numbers (1 unit = 1.8 m, `TILE_M`; a lane is 1.7, a car about 2.4 long
and 1.0 wide):

| | Now | What makes it tight |
| --- | --- | --- |
| A ramp's width (`RAMP_HALF` 1.3) | 2.6 units (about 5 m): one narrow lane, walls both sides | about half a real one-lane ramp |
| A loop's radius (`QUAD`) | 9 units (16 m) | a real loop is at least 46 m: 3x tighter |
| Getting on (`QUAD.taper`, `SLIP.in`) | a 12-16 unit taper, then you're in the lane | a few car lengths to merge at speed |
| The climb (`RAMP_GRADE`) | 7% | short, steep ramps that need S-bends to fit |
| Where a ramp meets its street | an S-bend into a T, the lamps at the foot | no flare, no room to stop |

The screenshots show exactly this: the S-bends where a slip ramp leaves the deck and swings back to its street within
a few car lengths, the hairpin loops, a slip squeezed between a loop and the deck with nowhere to merge.

![Now and proposed: the north side](exits-shots/exit-1-north.png)

## What real motorways do

The standards used here are the US AASHTO "Green Book" (A Policy on Geometric Design of Highways and Streets, Chapter 10
Interchanges) as the state design manuals apply it, and the UK's DMRB CD 122 (geometric design of grade-separated
junctions) for the same ideas in British terms (auxiliary lanes, the nose, the merge and diverge). Lengths marked
"about" are rounded from the Green Book's tables (Exhibits 10-70 and 10-73); check the tables before quoting them
anywhere outside this plan.

**The scale.** The cross-section (lanes, shoulders, a ramp's width), the radii and the grades are what make an exit feel
roomy, so they stay close to real. The lengths along the road can't: the ring is 1,840 units round, its straight sides
350, and a real acceleration lane would fill a side. And the game's cars pick up and stop several times quicker than
real ones (`drive-sim.ts` `tune()`: 3-8 units/s² to pick up, 13 to brake), so they need far less length. The game
standard keeps lengths along the road at about half real.

| | Real | Real in game units | The game's standard |
| --- | --- | --- | --- |
| A lane | 3.6 m (12 ft) [1, 2] | 2.0 | **1.7**, the city's lane (the deck's and the streets', made for its cars) |
| A ramp's shoulders | 2.4 m outside, 1.2 m inside (8 ft and 4 ft) [1, 2] | 1.3 and 0.7 | **0.5 and 0.3** |
| A two-lane ramp | two lanes and both shoulders, about 11 m [2] | 6.1 | **4.4** across its parapets (today 2.6) |
| A loop's radius | at least 46 m (150 ft) for a 25 mph loop, the least on a motorway over 50 mph [3] | 25.5 | **25 or more** for any loop (today 9; this plan has none, below) |
| A ramp's curves | design speed about half to two-thirds of the motorway's [4] | | **60 units or more** where a ramp leaves or meets the deck (gentle reverse curves) |
| A deceleration lane | parallel, about 120 m plus a 75-90 m taper at 60 mph [4] | about 110 | **55**, its taper 15 |
| An acceleration lane | about 300 m plus its taper, 60 mph from a 25-30 mph ramp [4, 5] | about 165 | **80**, its taper 25 |
| A ramp's grade | 3-5% desirable, steeper only on slow ramps [4] | | **5% at most** (today 7%): a ramp is about 80 long to reach the deck |
| Clearance under the deck | 4.9 m (16 ft) [4] | 2.7 | **2.8** (`CLEARANCE`, as now) |
| Interchange spacing (urban) | 1 mile (1.6 km) at least; closer only with collector-distributor roads or braided ramps [6, 7, 8] | 894 | **one interchange a side** (about 460 apart), each with collector roads, and a continuous auxiliary lane between |
| Banking (superelevation) | up to 6-8% on ramps, 4-6% in towns [4] | | **4%** on ramp curves, **6%** on the ring's tight corners (radius 70: 126 m) |
| The gore | a painted chevron area before the physical nose, a crash cushion at the nose [4, 9] | | both, on every ramp |
| Two-lane exits | an exit-only lane plus an option lane [4] | | the deck's third lane exit-only, the second the option lane |
| Single-point interchange (SPUI) | one signal under the bridge, a small footprint, best for one cross street with room both sides [10, 11] | | not used: each side has two to five cross streets close together |

**Why not big loops (the owner's "mix").** A loop the standard allows (25 units, 46 m) takes a square about 70 x 70 units
beside the deck. The survey checked every quadrant (`npm run exits-fit`, and the counts below): every one has a
district in it within that reach (the mall and Uptown North, Crestmont's estates, the Neon Mile and Sunridge, The
Trenches, Endswood, the stadium's grounds, Uptown, the Docks' yards). And with frontage roads (below), every movement
is served without loops. So **no loops** in this plan; if the owner wants one as a showpiece later, the stadium's side
(north, outside) is the least built-up, a phase of its own.

## The design: one interchange a side, slip ramps and frontage roads

What real cities do where streets cross a motorway close together: the ramps don't meet each street. They come down to
a **one-way frontage road** (a collector road at grade) that runs beside the motorway past every cross street, with
signals at each, and climb back up from it after the last. A split diamond with collector roads, the usual answer
where interchanges are closer than the standard's mile [6, 7, 8]. Here it fits the ring's four clusters exactly.

- **The deck gets a third lane each way, all round** (`DECK_HALF` 4.5 to 6.2). On each carriageway the third lane is
  exit-only at an off-ramp, and an entry lane from an on-ramp. The gaps between one interchange's on-ramp and the
  next one's off-ramp are only 34 to 53 units at the corners, so the third lane runs on between them: an auxiliary
  lane, never a weave in two lanes.
- **Two-lane off-ramps**: the third lane exit-only, the second an option lane (stay on or leave). Deceleration lane
  55, a painted gore, a crash cushion at the nose. The ramp leaves the deck on a gentle curve, then descends at 5%
  beside it (about 80 units) to the frontage road.
- **The frontage road**: two lanes, one way with the carriageway above it, beside the deck (`o` 6.5 to 10.9 out from
  the centre line) with a sidewalk beyond. It crosses each street in its cluster at signals with turn lanes (the
  highway plan's Phase 6 turn lanes and arrows), so a driver can leave for any of them.
- **Two-lane on-ramps**: from the frontage road after the last street, climbing beside the deck, then an acceleration
  lane of 80 that becomes the third lane. **Ramp meters** at the foot of each on-ramp: a signal per lane that lets a
  car on every few seconds.
- **U-turn lanes under the deck** at each cluster's first and last street (Texas U-turns): from one frontage road to
  the other without a signal.
- **The high-tech kit**: smart gantries over the deck with a lane signal over each lane (a green arrow, a red X, a
  diagonal arrow to move over; never a number), advance signs and exit-only arrows painted in the lane, LED road
  studs along the lane lines and the gores that glow at night (small, so minimal bloom), CCTV masts, curve chevrons
  on the ring's corners. The sound walls, lamps and murals stay.
- **What it takes**: the strip beside the deck that the old ramps already use, about 2 units more. The new layout
  needs `o` up to about 13.6 (10.9, the sidewalk and 1.5 of clearance) within each interchange.

![The whole ring: four interchanges](exits-shots/exits-overview.png)

## The exits, before and after

Along the ring (`s`, clockwise from the middle of the north side); the spans are the clockwise carriageway's, from
the start of its deceleration lane to the end of its acceleration lane (the anticlockwise one mirrors it).

| New | Replaces | Streets it serves (at `s`) | Span | Signed |
| --- | --- | --- | --- | --- |
| **1, north** | 1 (ns0) and 2 (ns3) | ns0 (1805), ns3 (35) | 1662 to 203 | **1A** Stadium · Westlake Park, **1B** Starlight Mall · Sunridge |
| **2, east** | 3 (ew0) and 4 (ew4) | ew0 (380), ew1e (402), ew2e (428), ew3 (449), ew4 (522) | 237 to 690 | **2A** Crestmont · Sunridge, **2B** Airport · Harbour |
| **3, south** | 5 (ns3) and 6 (ns0s) | ns3 (885), ns2s (907), ns1s (933), ns0s (954) | 742 to 1122 | **3A** Southfield · General Aviation, **3B** Endswood · The Trenches |
| **4, west** | 7 (ew4), 8 (ew0) and 6A (Corner Road) | ew4 (1318), ew3 (1390), ew2 (1412), ew1 (1438), ew0 (1459) | 1175 to 1627 | **4A** Southbank Docks · Aldwyn's Green, **4B** Uptown · Kart Park |

**Exit 6A is retired.** It sat 131 units from exit 7, inside the west interchange's deceleration lane: a real
motorway would never put a ramp there. Corner Road keeps passing under the ring. Aldwyn's Green is reached from 3B
(Endswood) or from 4A by the Docks' ring road and Corner Road (Gate Hill). Keeping it would take a braided ramp (the
on-ramp passing over the next off-ramp), a phase of its own; not recommended.

Every district the old exits served is still served, and every street in a cluster now is (ew1e, ew2e, ew3, ns2s,
ns1s, ew1, ew2 and ew3 had no exit before).

![The east side](exits-shots/exit-2-east.png)
![The south side](exits-shots/exit-3-south.png)
![The west side](exits-shots/exit-4-west.png)

## What has to move

The owner allowed buildings to be deleted. **None needs to be**: no place, lot, unit, pad or building of a district
stands in the new layout's way. The survey (`npm run exits-fit`, red outlines in the drawings) found:

- **The metro.** The Crestmont line runs beside the ring's outside on pillars at `o` 9.5 from `s` 39 to 345 (about 30
  pillars, the north and east interchanges' outside ramps run there): rebuilt as portal frames (a leg each side of
  the ramp and the frontage road, the track carried on the beam), or the line moved out past `o` 14. Where the main
  line and the branch cross the ring (`s` 35, 657-670, 1280, 1390), the pillars beside the deck (`o` 4.8 to 10.5) are
  re-spaced to clear the wider deck, the ramps and the frontage roads (a longer span over them).
- **General Aviation's fence** along the ring (south, outside, `o` 10.9, about 160 long): moved out to `o` 14. The
  hangar behind it (`o` 14) stays.
- **Westlake Gardens' boundary hedge** (north and west, inside, `o` 10.5, `s` 1527-1766): moved in about 3.
- **The Trenches' grit** by the ring (south, inside, `s` 968-1090: about 60 small props) and **Lot 9's fence posts**
  at `s` 1061: cleared or moved back.
- **A wall by the airport** (east, outside, `s` 535, `o` 11.3): moved.
- **Two fringe pieces** (fringes.ts `FRINGE_SOLIDS`, low pieces about 3.6 by 0.6 to 1.0, 0.8 high, inside the ring at
  `s` 82 and 354, `o` about -11): in the north's inside on-ramp's way and the east's inside off-ramp's, found by
  Phase 2's data; moved or cleared in Phase 5.
- **Exit 6A's four slip ramps**, their piers, lamps and signs, and every old ramp: retired at the switch (Phase 7).
- Close but clear (the frontage road's sidewalk narrows a little there, nothing moves): Starlight Mall's south wall
  (`o` 16.0), Uptown North's podium (`o` 16.4), Uptown's west towers' podiums (`o` 16.3), The Trenches' tenements on
  the west side (`o` 14.5), Endswood's blocks on the south (`o` 17).
- Under the deck: the car parks, lock-ups, courts and murals stay (the wider deck is above them); the piers stay in
  the median with wider heads.

The owner's rule for anything owned stands: if a later change in a phase does take a lot or unit, the save refunds
it in full (a migration in `cleanSave()` with its test), with no prompt.

## What stays fixed

- The ring's line, its height (`DECK_Y`), the clearance under it and its corners; every street under it; every place,
  door, lot and unit (`tests/snapshot.test.ts` is rewritten on purpose at the switch for the ramps' streets and 6A's
  crossing only, the owner's call in this plan).
- Made-up names on every sign (the exits' destinations are the districts' own names); no numbers but the exits'
  labels; no speed limits.
- Phones stay light: the new ramps are 16 straight runs where the old were 20 mixed loops and slips; drawn through
  sites and Batches, the studs and the meters instanced and near only. Measured with `?bench hw-exit` (and new views,
  one per interchange) before and after; the budgets (`scripts/budget.mjs`) not raised.
- Rules apart from the drawing: the new layout is DOM-free data with tests; the drawing only draws it.

## Phases

Each phase merges on its own and leaves the city working; the new interchanges are built behind a switch (`?exits=new`
in the address, read in one place) and turned on for everyone in Phase 7. A phase too big for one night is split into
lettered steps, each merged.

0. **The survey** (done, 2026-11-21; signed off the same day): this plan, the drawings, `scripts/exits-fit.mjs`.
1. **The standard as rules and tests** (done, 2026-11-23, the improvement loop). `exitstd.ts` (DOM-free, on
   `DOM_FREE`): the standard's numbers (`EXIT_STD`, the table above; `rampWidth()`) and `checkRamp()` /
   `checkInterchanges()`, which report every breach (width, grade, the speed lane and its taper, radius: the deck's
   standard over the first `nearDeck` of a ramp, a loop's after; clearance to solids, other streets and pillars, a
   ramp's own street allowed, its foot meeting it at `footAngle` or squarer; clearance under the deck; the gaps between interchanges round the ring). Tested on
   hand-made ramps in `tests/exitstd.test.ts`. Nothing in the city changes.
2. **The new interchanges as data, behind the switch.** `exits2.ts` (DOM-free): the four interchanges (the deck's
   lanes, the two-lane ramps and their heights, the frontage roads as one-way streets with their signals, the gores,
   the U-turn lanes). Tests: every ramp meets the standard; every movement works (from each street in a cluster onto
   each carriageway and off it again, through the route graph); what still clashes is listed in the test until
   Phase 5 moves it. 2a the north interchange and the shape of the data; 2b the other three. **2a done**
   (2026-12-02): `exits2.ts` (on `DOM_FREE`), `interchanges()` lays each from where its streets cross the ring
   (`crossingS()`: ns0 at `s` 1805.3, ns3 at 34.5); its four ramps meet every rule of the standard and clear every
   street; every movement works through its `links`; what still stands in its way is listed by name in
   `tests/exits2.test.ts` (the old ramps' piers, the Crestmont line's solids and pillars, Westlake Gardens' hedge,
   and one more found: a fringe piece by the inside on-ramp, below). Joining the city's route graph is Phase 6's.
   **2b done** (2026-12-02): the east, south and west too, each from where its streets cross the ring on its own
   side (`crossingS(street, near)`: ns3 crosses twice). All sixteen ramps meet the standard and clear every street,
   the four interchanges keep the standard's spacing, every movement works in each; in their way, by name in the
   test: the old ramps' piers (Phase 7), the Crestmont line on the north, east and west, Westlake Gardens' hedge,
   the airport's wall (east) and General Aviation's fence (south), and a second fringe piece (Phase 5, below).
3. **The deck widened to three lanes each way** (live: the old ramps follow it out, since they're placed from
   `DECK_HALF`). The deck's drawing, the piers' heads, parapets, median, lamps, gantries and sound walls, its walls
   and camera (`viaground.ts`, `DECK_CAMERA`), the traffic on three lanes (`RING_ROUTES`). 3a the data and its tests,
   3b the drawing, 3c the traffic. Measured on `?bench hw-straight` and `hw-exit`. **3a done** (2026-12-02):
   `DECK3` in `exits2.ts` (three lanes each way, its half 6.2, the lanes' middles), nothing drawn or driven on it yet;
   its test lists what a deck that wide reaches above its underside: only the metro, six pillars where its lines
   cross the ring (the main line at `s` 34 and 1390, the branch at 660 and 664, each about `o` 4.8-5.5). This plan
   re-spaces those in Phase 5, after the deck goes live in 3b. **The owner's call (2026-12-02): (a), those six
   pillars move first**, re-spaced at the crossings to clear the wider deck (the rest of Phase 5 stays where it is),
   then 3b. Tried first on its own: the east and west moved cleanly, but at the north crossing the old exit-2 slips
   fill the slot past the wider deck until they move out with it in 3b (alone, a 21 span, over the metro test's 18).
   **The owner's call (2026-12-02): (a), the pillars move in the same change as 3b** (the start kept on branch
   `loop/2026-12-02-metro-crossings`: `WIDE_DECK_HALF` in viaduct.ts, metro.ts `clearFor()` and `needAt()` reading it).
   **3b done** (2026-12-02, the owner's call (b): widen everything, the snapshot rewritten for the motorway, the old
   ramps and what they hit). highway.ts `HIGHWAY_LANES` 3, `HIGHWAY_HALF` and viaduct.ts `DECK_HALF` (6.2) with it,
   the deck's lines drawn for three lanes (viaduct3d.ts `DASHES_AT`); the old ramps moved out with the deck's edge.
   What stands keeps its edges: Westlake and The Trenches are laid from `BUILT_HALF` (the two-lane half). What the
   moved ramps hit, each moved or answered: Westlake's big block's west corner (exit 8's old loop) and its south-west
   gate; its ring walk bends out clear of the civic lots; the park-side lamp by that gate flanks its other side; the
   verges behind the mall and Westlake's west verge are under `GAP_MIN` (no longer named gaps); The Trenches'
   `trench-w0` has its corner by exit 7's slip cut back; Sunridge's wash ends at a culvert under exit 3's slip;
   ramp lamps keep off ground streets (Stadium Road). The metro: its pillars stand past the wider deck where its
   lines cross (metro.ts `clearFor()`); the Crestmont spur runs over exit 2's old slip on a portal frame
   (`SPUR_PORTALS`, baked); its line rises over the slips and Crestmont station with it (5.2 to 7.4, the owner's
   call); the main line's span over exit 7 is 19 until the switch (the owner's one exception to the metro's 18).
   Corner Road's start moves out with the deck. Traffic still drives two lanes each way until 3c.
   **3c done** (2026-12-02): the traffic in all three lanes (routes.ts `RING_ROUTES` 6, `THIRD`): the third lane a
   through lane until the new interchanges make it exit-only and an entry lane (Phase 6); the old ramps still leave
   and join at the second (the highway routed as two-lane streets are, `lanes: 2`). Phase 3 done.
4. **The new interchanges drawn, behind the switch**, one a night: 4a north, 4b east, 4c south, 4d west. The ramps
   (box girders on piers where high, a filled bank where low, as `rampSegs()` does now), the frontage roads at grade
   with their kerbs, sidewalks and lamps, the gores' chevrons and crash cushions, lane markings (exit-only arrows,
   the option lane), the signals, the U-turn lanes under the deck.
   **4a done** (2026-12-02): the switch, exitswitch.ts (`EXITS_NEW`, `exitsNewAsked()`, `EXIT_LANDS` written out,
   tested equal), on in index.ts for `?exits=new`; the north interchange drawn as a lazy district (districts.ts
   `exits-north`, exits3d.ts): each ramp a site, a deck on a pier piece by piece or a bank where low, its asphalt,
   edge lines and parapets; the frontage roads with their lane lines, kerb, sidewalk and signals; the U-turn lanes;
   the gores' wedges and crash cushions. Not solid or driven on yet (Phase 6); the exit-only arrows come with 4b.
   **4b done** (2026-12-03): the east (districts.ts `exits-east`, exits-east3d.ts), and the exit-only arrows down every
   interchange's exit lanes (`drawArrows()`, near only: a shaft, its head leaning out towards the off-ramp).
   **4c and 4d done** (2026-12-03): the south and the west (`exits-south`, `exits-west`: exits-south3d.ts,
   exits-west3d.ts), the south's lifted onto the rolling ground by `Batch.build()` as everything there is. Phase 4 done.
5. **Clearing the way** (live): the Crestmont line's pillars as portal frames (or the line moved out), the crossings'
   pillars re-spaced, the General Aviation fence and Westlake Gardens' hedge moved, the grit and Lot 9's posts
   cleared. The metro's own tests hold; nothing in the snapshot moves.
   **Done** (2026-12-04, the owner's calls the same day): Westlake Gardens' "hedge" was the park's stone wall: it
   steps in to `o` -12.6 where the north interchange passes (gardens.ts `WALL_RING_O`); the wash ends short of the
   interchanges' land, so both headwalls are clear (fringes.ts `clearOfRamps()` reads `EXIT_LANDS`); General
   Aviation's fence steps in to `o` 12.6 west of x 200 (airfield.ts `GA_FENCE`: at 14 it would meet the GA building
   behind it) and the airport's gateway wall is trimmed at its west end. The Crestmont line ran right over the north
   and east interchanges' outside ramps, too low over them for portal frames: it moved out from `o` 9.5 to 13
   (metro.ts `CREST`, its junction bend radius 9 to keep room to turn round), the plan's other way; its east run now
   stands at the hills' very foot, its pillars a few cm up it (the owner's call (b): allowed in tests/terrain.test.ts,
   held to 8 cm), and Crestmont station is back at its own height now the line clears the old slips (the owner's
   call (a)). Left for Phase 7, the owner's call: the two main-line pillars in the west interchange's ramps where the
   line crosses the ring (`s` 1280; clearing them now would need a span of about 24, the metro's limit 18), with the
   old ramps' piers. The grit and Lot 9's posts are in no new ramp's way (the exits test). The test lists emptied:
   the gardens', the fringes', the airport's; the metro's down to `x4-cw-off` and `x4-acw-on`.
6. **Traffic, taxis, walking and driving, behind the switch.** The street plan takes the new ramps and frontage roads;
   the routes get the diverge and the third lane (`merge` and a new `diverge` turn), the signals' phases, the ramp
   meters (cars wait their turn); taxis take the quickest way through them; walking keeps off the ramps (`walkOff()`)
   and walks the frontage roads' sidewalks; the ramps are ground by height and walled (`viaground.ts`). 6a the routes
   and lights, 6b taxis and walking, 6c driving: banking on the ramps' curves (4%) and the ring's corners (6%) in
   `drive-sim.ts`, the smoke run driving through each interchange.
   **The owner's calls (2026-12-04): 6a in three steps**, each merged: 6a1 the new street plan as data, 6a2 the
   routes baked from it and wired to the switch, 6a3 the signals' phases and the ramp meters; **the new routes in a
   baked file of their own**, fetched only behind `?exits=new` (nothing more for anyone else to download until Phase 7).
   **6a1 done** (2026-12-04): exitsplan.ts (on `DOM_FREE`, read by nothing in the city yet), `exitsPlan()`: the city's
   plan as it stands but for the old ramps (every `ramp-` street, exit 6A's slips among them, and the crossings they
   made), and each interchange's ramps as one-way `ramp-` streets (meeting the deck on its third lane, a merge, and
   their frontage road at the foot, straight on: a `-join`), its frontage roads (one way, two lanes, lit where each of
   its streets crosses them) and its U-turn lanes (giving way at each end). Tested in tests/exitsplan.test.ts: nothing
   else in the plan changes, every new crossing is on its streets, the frontage roads and U-turn lanes cross no street
   at grade but their own, and every movement works on the plan's own graph (turned as routes.ts turns: merges and
   joins straight on, no U-turns): off the deck each way onto every street (one way along the deck only), and from
   every street back on both ways.
   **6a2, the first half done** (2026-12-04): routes.ts works its graph out from any plan (`netOf()`: the junctions,
   ways, what's near each junction, the ramps' heights from the plan's own ramp streets) and `routesFor(plan)` works
   routes out on another plan, from the same seed, its ramps leaving and joining the deck's third lane (the city's
   own routes come out exactly as before: the same baked data, tested). exitsplan.ts's ramps now leave the deck's
   third lane across the gore (`GORE`, 18 along the ring) and join it the same way. On the new plan: 159 routes, every
   new ramp, frontage road and U-turn lane driven, the ramps' climbs within the standard's grade and the deck's third
   lane beside them at the deck's height (tests/exitsroutes.test.ts).
   **6a2 done** (2026-12-04, the second half): the routes on the new plan are baked when the site is built
   (exitsbake.ts, which only the bake and the tests load, so the route generator stays out of the boot) into a file of
   their own, `/_astro/exits-routes.<hash>.json` (bake.mjs `APART`, baked.ts `bakedApart()`; about 249 KB, about
   60 KB gzipped), fetched only with `?exits=new`: index.ts then loads exitsroutes.ts (its own chunk, about 2 KB) and
   it puts the new plan's graph, routes and spots in place of the city's before the traffic is built (routes.ts
   `useTraffic()`). Without the switch nothing changes: the same baked file, byte for byte, and the boot about 0.2 KB
   bigger. The traffic lights at the new junctions run on today's rules until 6a3; the taxis already drive the new
   plan's graph behind the switch, which 6b checks; the turn arrows painted on the streets stay the city's until
   Phase 7.
   **6a3 done** (2026-12-04): the lights. Where a frontage road crosses a street (`Crossing.signal`, exitsplan.ts) the
   frontage road's traffic has a phase of its own and the street's the other, whichever way either runs in the world
   (routes.ts `phaseAt()`: the routes' stops at those crossings take it; no turn arrows there), and the street's two
   crossings, one each side of the deck, run in step (`signal.sync`), so the street's traffic goes under the deck on
   one green. Each on-ramp's foot has a ramp meter (`Crossing.meter`, `METER`: green for 1.2 seconds in every 4.5, green
   and red only, each meter on its own beat), which the traffic and the taxis wait at, its signal on a pole by the
   frontage road (life.ts). The city's own junctions and routes unchanged (tested); the new routes' baked file
   rebaked. 6a done: next 6b, taxis and walking.
   **The owner's calls (2026-12-05): 6c before 6b, and 6c in three steps**, each merged: 6c1 the new ramps as ground
   and walls, 6c2 the banking, 6c3 the smoke run driving through each interchange.
   **6c1 done** (2026-12-05): behind the switch the new ramps are the ground up there in place of the old ones
   (viaground.ts `useGround()`, from exitsroutes.ts `groundRamps()`: every `ramp` street of the new plan, its line,
   heights and half width): their road at its height all the way down for your car, your bike and walking's
   `walkOff()`, their sides walled where they're off the ground (not at grade, nor on the side by the deck; in pieces of
   half a unit, as a box round a slanting piece would stand on the road), and the deck's parapet open across each gore
   (`deckOpen()`, which the deck's drawing follows: behind the switch it opens there and closes across the old ramps'
   tapers; the old ones still stand, drawn, until Phase 7). Without the switch nothing changes (`rampAt()`,
   `DECK_GAPS`, `deckGap()` and every wall as before). Tested in tests/exitsroutes.test.ts.
   **6c2 done** (2026-12-05, the owner: "A", both behind the switch): the banking (banking.ts, on `DOM_FREE`, loaded with
   the switch by exitsroutes.ts, which puts `bankAt()` on exitswitch.ts `EXITS_NEW.bank`; nothing in the boot but the
   hook). The ring's four corners (its arcs, `RING_CORNERS`) tilt 6%, the outside up, eased in over 25 before each arc
   and out after (`ringBank()`, `BANK`); the new ramps tilt 4% where they bend, the outside up, eased over the points
   round it (`rampBanks()`): they're straight slips beside the deck but for the bend where each leaves or joins the
   third lane, so that's where they tilt. A road's slope across is a world-space vector; drive-sim.ts `bankRoll()`
   turns it into a tilt across your car whichever way it faces, drive.ts leans the body by it (as the kart track's
   banking does), and turning into a bank the slide follows the nose quicker (`BANK_HOLD`; flat, or turning against
   it, nothing changes). The road's height stays as it was: the tilt is the body's and the grip's. Tested in
   tests/banking.test.ts.
   **6c3 done** (2026-12-05, the owner: "A", a drive at each): the smoke run drives each interchange behind the switch
   (scripts/walk-smoke.mjs `exits-north`, `-east`, `-south`, `-west`): your car brought to the drive's start (walk.ts
   `drive`, a hook for the headless checks: drive.ts `bring()` takes a height, and moves the car you're in),
   up an on-ramp from its frontage road (climbing, its lane held), then down an off-ramp from beside the deck to the
   ground; at the north, round the ring's banked corner on the deck, the car leaning with it (its `vehicle.lean`, 0.06).
   The ramps run straight along the ring's sides, so no drive steers. 6c done: next 6b, taxis and walking.
   **6b done** (2026-12-06, the owner: "A", one step; tests/exits6b.test.ts). Taxis already drove the switch's graph
   (routes.ts `pathBetween()` reads it); now tested: from any place to any other on the new plan's roads (never an old
   ramp) to the kerb nearest it, and a long ride up a new on-ramp to the deck, waiting at its meter. Walking off the
   new ramps' low ends was 6c1's (`walkOff()` reads the live ground). The crowd crossed at 20 new places behind the
   switch, at the east and west frontage roads' lit junctions, where no sidewalk is drawn yet: pedestrians.ts
   `crossingLinks()` now takes only a junction all of whose streets it's given (the city's), so it crosses where it
   does today until Phase 7 draws the frontage roads' sidewalks. Phase 6 done: next 7, the switch on for everyone.
7. **The switch, signs and the high-tech kit.** The new interchanges on for everyone; the old ramps, 6A, their piers,
   lamps and signs retired; the exits renumbered on the signs and the world map (`EXIT_SIGNS`, `GANTRIES`,
   `exitBadge()`); the smart gantries, the LED studs, CCTV masts and curve chevrons; the snapshot rewritten on purpose
   (`UPDATE_SNAPSHOT=1 npm test -- snapshot`); `docs/guide/highway.md` rewritten. 7a the switch and the retirements,
   7b the signs and the kit.
   **The split, signed off (2026-12-06, the owner: "A")**, each step merged on its own, every check each time:
   - **7a1, the switch flipped.** The new interchanges on by default (`EXITS_NEW.on` true unless `?exits=old`, kept a
     while to compare); with it on, the old ramps, exit 6A's slips, their piers, lamps and signs are neither drawn nor
     solid. The city's street plan and its baked routes stay in the code for now, so the snapshot doesn't change yet.
     Every visitor fetches the new routes' file (about 60 KB gzipped) as the switch does today. Smoke run in full.
   - **7a2, the old retired.** The new plan becomes the city's own (exitsplan.ts folded into the street plan, its routes
     baked into the city's file, the separate file and `?exits=old` gone); the old ramps' data and code removed
     (`RAMPS`, `DECK_GAPS`, `rampAt()`, 6A), which should free start-up space; the snapshot rewritten on purpose for
     the ramps' streets and 6A's crossing only (stop if anything else shows in its diff).
   - **7a3, the loose ends.** The frontage roads' sidewalks drawn and walked (the crowd's crossings there come back:
     pedestrians.ts), and the west interchange's two main-line metro pillars cleared from its ramps (left for Phase 7,
     the owner's call). **First slice done (2026-12-10): the ramps lit** (viadress.ts `RAMP_LAMPS` from the plan's ramp
     streets: on each one's side away from the ring, just outside its wall, every 22 up its raised stretch, at its
     road's height; none over the deck, at grade or by a street on the ground; at boot, index.ts), so they're no longer
     dark at night where the old ones were lit. **The metro's half done (2026-12-11, the owner's call (a)):** the line
     stands its pillars by the city's plan (metro.ts reads `PLAN`, its climbs and clearances the plan's ramp streets;
     `PLAN_BEFORE_EXITS` gone), which leaves three spans over 18 where it crosses an interchange (no ground for a
     pillar between the frontage roads and the deck): 23 at the north (ns3), 23.5 at exit 7, 23.3 on the west run,
     `LONG_SPANS`, allowed to `SPAN.long` 24 (tests/metro.test.ts: each over an interchange's land), each carried on a
     through truss along both edges over the parapets (metro-draw.ts: its depth above the deck, so the clearance over
     the highway's traffic is unchanged). Nothing stands in the new ramps' way now (tests/exits2.test.ts). **The
     sidewalks' half done (2026-12-11, the owner's "A"):** the frontage roads' sidewalks (drawn by exits3d.ts on each
     road's side away from the deck since Phase 4) are walked at their height (groundheight.ts `onFrontWalk()`:
     0.14, the road and the deck side the street), and the crowd crosses at their lit junctions again (life.ts gives
     `crossingLinks()` every street): 20 crossings back at the west and south interchanges, each over the arterial
     only, never under a ramp nor over a frontage road (tests/exits6b.test.ts). **7a3 done.** Left of Phase 7a: the
     old ramps' data (`RAMPS`, `EXITS`' ramps, 6A's) removed. **7a2b3 done (2026-12-11):** streetplan.ts
     `cityPlan()` no longer lays the old ramps (`PLAN` the same byte for byte: hashed before and after). Still read,
     found on the way: the old ramps' land shapes two live things, viaduct.ts `rampLand()` (where The Trenches' land
     may go, trenches.ts `inTrenches()`, and the map's seams, seams.ts) and `quadrantEdge()` (Westlake's outline by
     exit 8, westlake.ts). Taking them off the old ramps moves land and Westlake's blocks (the snapshot), so the
     next slice swaps them for the interchanges' land with shots, and asks if anything would move. **7a2b4 done
     (2026-12-12, the owner's "A"):** the exits' land is the interchanges' (exitland.ts `rampLand()`: the plan's ramp
     streets, a kerb and `RAMP_CLEAR` out; tests/exitland.test.ts). The seams keep The Trenches' ground off it
     (`inTrenches()` itself is plain geometry now: trenches.ts is part of the street plan, which the land is read
     from); it barely moved there (1624 cells of it inside The Trenches against the old 1647: the west and south
     ramps run where the old ones did). Westlake's south-west corner is square again (`EXIT_NOTCH` the one corner):
     the old exit 8's cloverleaf took it, and the west interchange's ramp and frontage road run straight north
     outside its west edge, so about 26 by 66 of land is the park's again; its south-west gate stays where it stood.
     The snapshot moved for that alone (Westlake's block), the owner's call. `quadrantEdge()` and the old land
     removed. **7a2b5 done (2026-12-12, the owner's "Remove old RAMPS"):** the old ramps' data itself
     is gone (viaduct.ts `RAMPS`, `QUAD`, `REACH`, `RAMP_GRADE`, `steepest()` and the cloverleaf's paths; the four
     tests of their shape in tests/viaduct.test.ts; scripts/exits-fit.mjs and `npm run exits-fit`). The routes
     test's "an old gap closed" keeps the place written down (exit 1's inner slip, s 1718.32); the corner road's
     lamps keep off every street in the plan, the new ramps with them. Kept: `EXITS` (their signs till 7b1),
     `RAMP_HALF`, `BESIDE`, `SLIP` (cornerroad.ts). Nothing drawn or solid changes. **7a2b done.** Before that, with them, the metro's pillars stood by the city's plan (metro.ts reads `PLAN_BEFORE_EXITS`
     until then, the owner's call (a), 2026-12-08), its three spans over the new interchanges brought within 18 (24 at
     the north interchange on ns3, 23 at exit 7, 23.3 on the west run at z 64.5 if stood by the new plan as it is).
   - **7b1, the signs.** The exits relettered 1A to 4B on the gantries, signs and the world map (`EXIT_SIGNS`,
     `GANTRIES`, `exitBadge()`); `docs/guide/highway.md` rewritten. **Done (2026-12-12, the owner's "signs first"
     then "then 7b1"):** exitsigns.ts (the boot's, light: `EXIT_NAMES` as the table above, `EXIT_SIGNS`,
     `exitBadge()`, the world map's green badges back); viasigns.ts places two gantries before every off-ramp, an
     advance one 95 ahead of its gore past its deceleration lane and one at the gore, a cantilever off the median
     where the parapet's open beside the ramp, both off the metro and the deck's lamps, the panel over the exit-only
     lane inside the parapet; a RING HIGHWAY sign by every on-ramp's foot. Tested in tests/exitsigns.test.ts.
   - **7b2, the kit.** The smart gantries, LED studs, CCTV masts and curve chevrons. **Done (2026-12-12, the owner's
     "then start 7b2, the kit"):** viakit.ts (DOM-free, the highway drawing's chunk; tests/viakit.test.ts):
     `SMART_GANTRIES`, one over each carriageway ahead of every exit's advance sign (`SMART.ahead` 70, at least
     `SMART.clear` 25 from any sign gantry), a lane signal over each of its three lanes (`LANE_SIGNALS`: a green arrow
     down; the atlas has the red X and the amber diagonal too, never a number); `STUDS` along the line by the median,
     between the lanes and by the edge every 6 on both carriageways (`studsAlong()`) and down each gore's edges
     (`GORE_STUDS`), tiny, glowing at night, near only and not on phones; `CCTV_MASTS` on the median at each
     interchange and each corner, off the lamps, every gantry and the metro; `CHEVRONS` round the ring's four corners
     (viaduct.ts `RING_CORNERS`), each carriageway's on the bend's outside (the inner one's by the median, the outer
     one's on the parapet), facing its traffic, pointing into the turn. Drawn in the deck's own stretch sites
     (viaduct3d.ts), one small atlas (`viaduct-kit-glow`, `viaduct-kit-board`): no new sites.

   **7a1 done** (2026-12-06): the new interchanges are on for everyone. exitswitch.ts reads the page's address as the
   code loads (`?exits=old` the old ramps, kept to compare until 7a2; with no page, the tests and the bake, off), and
   the site worker is told before the city's chunk loads (sitework.ts `exitsOld`, `__cityExitsOld`), where it puts the
   new ramps in as the ground too (exitsroutes.ts `useExitsGround()`), so the deck's parapet opens at the new gores
   there as well. With them on: the old ramps, 6A's slips, their gantries and on-ramp signs aren't drawn (viaduct3d.ts),
   their piers aren't solid (viaground.ts `RAMP_PIER_SOLIDS`), their lamps aren't lit (index.ts `RAMP_LAMPS`); the
   arterials' medians and lane lines, the street wear's stop lines and the world map follow the new plan
   (`EXITS_NEW.plan`: the frontage roads' crossings, not the old ramps' feet); the sound walls break at the new gores;
   the world map's old exit badges are gone until 7b1 letters the new ones. Two fixes found on the way: life.ts worked
   its spots and the districts' cars out from the city's routes before the switch put the new ones in (now when the
   traffic's built), and districts asked of the site worker before it was ready were lost (now they wait). Left for
   7a3: the new ramps have no lamps of their own yet (dark at night where the old ones were lit). The old code is still
   in, unused, until 7a2.

   **7a2a done** (2026-12-08; 7a2 taken in two, its code removal 7a2b): the new interchanges are the city's own.
   streetplan.ts `PLAN` is `exitsPlan(cityPlan())`, so the city's baked routes, `CITY_NET`, the ground (viaground.ts
   `G` from `groundRamps(PLAN)`) and everything that reads the plan take the new ramps and frontage roads; the switch
   is gone (exitswitch.ts keeps only `EXITS_NEW.bank`, banking.ts loaded at boot, and `EXIT_LANDS`), with `?exits=old`,
   exitsroutes.ts, exitsbake.ts and the separate routes file. The snapshot was rewritten on purpose: the 22 old ramp
   streets (6A's slips among them) out, the new ones in, and Westlake's big block (below); nothing else moved. With
   the new streets in the plan the land tests checked them for the first time, and what stood in their way was
   nudged just clear (the owner's call (a), 2026-12-08), each shot before and after: the Sunridge and west
   billboards moved off the ramps (fringes.ts); trees kept off the ramps (landuse.ts keeps each ramp at its half and
   `RAMP_CLEAR`); the airport's airside land stops short of the south ramp (airfield.ts `AIRPORT_AREAS`); the hills
   levelled under the east ramp (terrain.ts `LEVELS`, from `EXIT_LANDS.east`); Westlake's big block stepped in
   1.7 where `x1-cw-off` passes over it (westlake.ts `RAMP_STEP`); The Trenches' Bottom Street row a sidewalk's width
   shallower beside the south on-ramp (trenches.ts `BY_RAMP`), its car parks eased to stay 3 deep (grit.ts
   `carPark()`, drawn by projects3d.ts from the same), and row W a sidewalk's width either side further in from the
   west ramps, its south corner's chamfer kept. The metro stood its pillars off the new roads too, which opened
   three spans over its 18 (24 at the north interchange, 23 at exit 7, 23.3 on the west run): the owner's call (a),
   2026-12-08, metro.ts reads `PLAN_BEFORE_EXITS` (the plan without them) until 7a3 brings them within 18.

   **7a2b in slices** (the loop, 2026-12-08): the old ramps' data still shapes four live things, the deck's piers
   (viapiers.ts spaces them round the old ramps), the fringes (fringes.ts keeps them off the old ramps), the metro
   (its climbs over them and its pillars by `PLAN_BEFORE_EXITS`, the owner's (a) until 7a3) and the plan without the
   exits; taking those out moves what's drawn, so each needs its shots. **7a2b1 done**: what nothing live read any
   more removed: viaground.ts `rampAt()`, `DECK_GAPS` / `deckGap()`, the old ramps' wall boxes, piers and
   `rampSegs()`, `RAMP_PARAPET`, `VIA_WALLS`; viadress.ts `RAMP_LAMPS` and `exitBadge()`; viasigns.ts `GANTRIES` and
   `RAMP_SIGNS` (the gantry kit and `EXIT_SIGNS` kept for 7b1). Nothing drawn or solid changes. **7a2b2 done**: the
   deck's piers keep clear of the city's ramps (viapiers.ts `RAMP_PTS`, the plan's ramp streets) and the fringes' wash
   of the interchanges' land alone (fringes.ts `clearOfRamps()`, `EXIT_LANDS` holding every new ramp); diffed before
   and after, the same 121 piers at the same places and every fringes list the same, so nothing moves (no shots
   needed). Left: the metro's climbs and pillars and `PLAN_BEFORE_EXITS` with 7a3; then `RAMPS`, `EXITS`' ramp data
   and 6A's last, with streetplan.ts `cityPlan()` no longer laying the old ramps.
8. **Polish and performance.** `?bench` views for each interchange; the phone tier's draws the same as or lower than
   today's `hw-exit`; the review shots by day and at night; the widths and phones turned sideways for any card;
   `npm run smoke`; this plan closed with what it measured. Taken in two (the loop, night 21): **8a done
   (2026-12-13):** a `?bench` view over each interchange, `hw-x1` to `hw-x4` (bench.ts, framed from high outside the
   ring as `hw-exit` was; tests/exitsbench.test.ts). Not measured yet: the headless bench (`SHOTS_BENCH=1`) built the
   city and then never reported in over an hour on the loop's machine, twice, so its phone-tier draws against
   `hw-exit` are 8b's, on a real phone (`?bench`) or once the headless run's stall is found. **8b**: that measure,
   the review shots by day and at night per interchange, the smoke, and this plan closed. **The stall found
   (2026-12-13, the owner's "loop chases the stall"):** not a stall: `?bench` waits for every site in the city to
   be built, and on a software renderer each frame drew for about 5 s and gave the build 12 ms, so the wait ran
   past an hour. It now draws only every 10 s while it waits and gives each frame 40 ms of building (index.ts
   `benchWaits`): every site built in 86 s, the whole headless run about nine minutes. **Measured, the phone tier
   (headless: draws and triangles mean something, frame times don't):** `hw-exit` today 232 draws; the
   interchanges `hw-x1` 265, `hw-x2` 240, `hw-x3` 231, `hw-x4` 252. "Today's `hw-exit`" when this plan was written
   (main on 2026-11-21, built and benched the same way): **199**. So the target isn't met: the interchanges are 32
   to 66 over it. The whole city has grown since (the median view +11.5 of 52 compared, the views along the highway
   +22 to +33: `hw-river` +22, `hw-straight` +29, `hw-exit` +33), so the interchanges' own share is perhaps 10 to 35
   draws a view. **8c (next; the owner's call, 2026-12-17: hold them to today's `hw-exit`, 232, not the written 199):**
   bring the interchange views down to 232 or under on the phone tier, `hw-x1` (265) and `hw-x4` (252) the two over (the frontage
   roads', ramps' and kit's materials shared or merged, the studs and the kit's boards on the phone tier
   reviewed), then 8b's shots and the plan closed. 8c's first step (the owner's call, 2026-12-17, "far signs near
   only"): small signs, murals, posters and painted marks near only (`kit.ts` `NEAR_ONLY`). `?bench` on the phone
   tier: `hw-x1` 265 unchanged, `hw-x4` 252 to 248; elsewhere `lot9` -27, `uptown` -11, `hw-river` -12, `edge` -13,
   `karts` -32 (with the raceway's merge). The draw breakdown that pointed at distant signs was read wrong (a tile
   batch's distance is its whole bounds', not its nearest piece's), so next is a breakdown of `hw-x1` from the full
   bench, then the materials it shows shared or merged. Step 2 (the owner's call, 2026-12-18: "probe the airliners"):
   the fleets updated only on their owners' ticks, which reduced motion stops and a far-off air base gates, so each
   ran once, before its far piece came, and kept every near part drawn from anywhere. Their switch now follows the
   camera (`lod.ts` `EYE_WATCHERS`). `?bench` on the phone tier: `hw-x4` 248 to 240, `hw-x2` -7, `hw-exit` -6, `hw-x1`
   265 unchanged; elsewhere `edge` -51, `airbase-runway` -36, `airbase-gate` -32, `home` -25, `outskirts` -24 (242
   fewer across the 60 views). Left: `hw-x1` 33 over and `hw-x4` 8 over 232.
   Step 3 (the owner's call, 2026-12-19: "probe hw-x1"): a bench run naming every tile batch showed `hw-x1`'s extra
   draws are Starlight Mall's materials 235 to 300 off (about 15, each with its outline) and that on the phone tier,
   which has no shadows, the tile batches split a material in two by whether its pieces cast. They no longer do when
   the tier has no shadows (tilebatch.ts `TILE_SHADOWS`): 335 fewer draws over the 60 views, every one down; `hw-x1`
   265 to 252, `hw-x4` 240 to 236, `hw-exit` 222. Left: `hw-x1` 20 over and `hw-x4` 4 over 232 (the mall from afar).
   Step 4 (the owner's call, 2026-12-19: "build a mall far form"): Starlight Mall's buildings draw their detail near
   only and a far form in the shared paint past the tier's far (`mall3d.ts`). 51 fewer draws over the 60 views
   (`uptown-north` -14), but `hw-x1` only 252 to 248 and `hw-x4` 236 unchanged: from the north interchange the mall's
   back is about 60 off, inside the far line (the 235 to 300 read earlier was the draw capture's whole-batch distance).
   Left: `hw-x1` 16 over and `hw-x4` 4 over 232.
   **8c closed (the owner's call, 2026-12-19: "accept and close 8c")** at what it measured, the phone tier (draws):
   `hw-exit` 222, `hw-x1` 248, `hw-x2` 229, `hw-x3` 227, `hw-x4` 236; `hw-x1` and `hw-x4` accepted over 232, the
   mall in reach of the north interchange the most of `hw-x1`'s rest. Over the four steps the bench's 60 views drew
   about 960 fewer. **8b done (2026-12-19):** the review shots of each interchange by day and at night (`x1` to `x4`,
   the phone set: the desktop set on the software renderer took ten minutes a view and was left at `x1`), and the
   full smoke (every scene, the four exits' drives included, passed: about two and a half hours on the loop's machine). **Phase 8 done; this plan is closed.**

## Risks

- **The traffic's routes** are baked (`routes.ts`, `scripts/bake.mjs`) and the routes test is the slowest in the
  suite: the new ramps and frontage roads change every route that used the ring. The route graph test in Phase 2 and
  the `?bench` traffic view guard it; the switch keeps the old routes live until Phase 7.
- **Taxis** (`taxi.ts`) take the quickest way (`HIGHWAY_PACE`) and must never stop on a ramp or the deck: the new
  frontage roads have signals, the ramps don't.
- **The metro** rises over the ring and its ramps (`metro.ts` `trackY()`, `PLATEAUS`); its pillars move in Phase 5 and
  the train's height over the new ramps is checked (`CLEARANCE` over the highest ramp).
- **The snapshot** is rewritten once, on purpose, in Phase 7, for the ramps' streets and 6A's crossing; nothing else in
  it may change. If anything else shows up in its diff, stop and fix the code.
- **Saves**: nothing owned moves (checked); the refund migration is written only if a phase finds otherwise.
- **Performance**: a wider deck is more area but not more draws; the frontage roads are street-level asphalt, kerbs
  and lamps through the same kits as every street. Measured each phase; the budgets aren't raised.
- **The ring's corners** stay tight (radius 70, about 126 m: a real motorway at this speed wants several times that).
  Banking and curve chevrons help; reshaping the ring is out of this plan.

## The owner's decisions (2026-11-21)

- Exits that flow and have plenty of space; the motorway is a key part of the city and can be built round.
- Ramps: **two lanes**. Getting on and off: **extra lanes on the deck**. Layout: **a mix** (diamonds by default, loops
  only on open land; the survey found none open, so none).
- Buildings: **deleted as needed**, owned ones refunded automatically (none needed, the survey found).
- The number of exits: **what's realistic** (four interchanges with lettered exits; 6A retired).
- Built by the loop after one sign-off of this plan.

- **Signed off as written** (2026-11-21, confirmed by the owner): four interchanges with lettered exits (1A to 4B) in
  place of nine numbered ones, 6A retired; the U-turn lanes under the deck and ramp meters on every on-ramp; the
  Crestmont line beside the ring on **portal frames** over the new ramps. tests/snapshot.test.ts is rewritten on purpose
  in Phase 7 for the ramps and exits only (every place, door and lot stays where it stands). The loop starts Phase 1
  once Track A's open jobs (J1, J2) are merged.

## Sources

1. Wyoming DOT, Road Design Manual 7-05 (ramps: 12 ft lanes; 4 or 8 ft outside shoulders; Green Book Tables 10-5 and
   10-6 for speed-change lanes): https://www.dot.state.wy.us/files/live/sites/wydot/files/shared/Project%20Development/Road%20Design%20Manual_1/7-05%20(May23).pdf
2. Texas DOT, Roadway Design Manual 9.4.3 and 15.7.5, ramp and direct connector lane and shoulder widths:
   https://www.txdot.gov/manuals/des/rdw/chapter-9--mobility-corridor-facilities--5r-/9-4-ramps-and-direct-connectors/9-4-3-lane-and-shoulder-widths.html
3. North Carolina DOT, Roadway Design Manual ch. 8 Interchanges (a loop no less than 25 mph, 150 ft radius, on
   highways over 50 mph): https://connect.ncdot.gov/projects/Roadway/Roadway%20Design%20Manual/08.%20Interchanges.pdf
4. AASHTO, A Policy on Geometric Design of Highways and Streets (the Green Book), 7th ed. 2018, ch. 10 Interchanges
   (Exhibits 10-70, acceleration lengths, and 10-73, deceleration lengths); FHWA's interchange design prompt list:
   https://highways.fhwa.dot.gov/sites/fhwa.dot.gov/files/interchange_design_promptlist.pdf
5. NCHRP, the Green Book's acceleration lengths reviewed: https://nap.nationalacademies.org/read/26415/chapter/3
6. Caltrans, Highway Design Manual ch. 500 (one mile between interchanges in towns):
   https://dot.ca.gov/-/media/dot-media/programs/design/documents/chp0500-032020.pdf
7. WSDOT, Design Manual 1360 (1 mile in towns; closer with C-D roads or braided ramps):
   https://wsdot.wa.gov/publications/manuals/fulltext/M22-01/1360.pdf
8. Texas DOT, Roadway Design Manual 15.6 (1 mile desirable; braided ramps or C-D roads where closer):
   https://www.txdot.gov/manuals/des/rdw/chapter-15-grade-separations-and-interchanges-/15-6-general-design-considerations.html
9. National Highways, DMRB CD 122 Geometric design of grade separated junctions (auxiliary lanes, the nose):
   https://www.standardsforhighways.co.uk/tses/attachments/a09ef1dc-15dd-4c42-9c0a-88131ee9b103
10. MoDOT, Engineering Policy Guide 234.4, Single Point Urban Interchanges: https://epg.modot.org/index.php/234.4_Single_Point_Urban_Interchanges_(SPUIs)
11. Kentucky Transportation Cabinet, SPUI: https://transportation.ky.gov/saferoadsolutions/Pages/SPUI.aspx

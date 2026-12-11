# The industrial quarter (the west's works)

The owner's call (2026-12-11): "I want to finish building the city", and of
the districts put forward, the industrial quarter first. This is the west
ward's missing piece from the land plan's first round
(`docs/buildout-plan.md`: "West (work): an industrial zone, the rail freight
yard, the power station, the water works, the scrapyard and landfill").

**Not started. The owner's answers are in (2026-12-11); Phase 0's survey
and drawing are next, on the owner's go.** Built a phase at a
time, each with the owner's sign-off. Keep this plan and its row in
`docs/plans.md` up to date.

## What the owner asked

- **Finish the city:** new districts on the open land inside the wall.
- **This one first:** the industry, in the west, by the Docks.

Nothing else is settled yet: the name, the size, what stands in it and how
much of it is a place to walk into are the questions below.

## The land (read from the code, to be measured in Phase 0)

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

### Phase 0: the survey and the drawing

- Measure the land on the seam map (`seams.ts` `landMap()`): what's open,
  the woods on it, the raceway's edge, the road and its stubs.
- A drawn map for the owner (`docs/industry-map.png`, as `npm run
  airbasemap` draws the air base's): the outline, the works road, where each
  works stands.
- The owner's answers to the questions above, written here.
- The baseline: the boot's size, the draw calls and the frame rate west of
  the Docks today.

### Phase 1: the land and the streets

- A DOM-free `industry.ts` with tests: the quarter's rect, the works road
  and its lanes in the street plan, the blocks, the sidewalks, the lamps
  (sodium: `lampStyle()`, `SODIUM_AREAS`).
- Its land in `KEEPS`, its ground in `INFLUENCES` (worn concrete and
  cinders from `palette.ts`), its edge in `BY_CHARACTER`, the woods kept off.
- Its chunk in `LAZY_DISTRICTS`, its builders in `serveSites()`; only what
  the boot must know at the boot.
- The snapshot extended with the new streets; nothing that exists moves.

### Phase 2: the power station

- The turbine hall, the chimneys or towers, the yard and conveyor, the
  switchyard, the pylons east along the road. Solids and doors with it.
- Its height checked against every flight path (the test, as the cranes').

### Phase 3: the water works

- The tanks, the pump house, the intake; the bank's stretch there made a
  low wall (`BANKS`), the rest left wandering.

### Phase 4: the factories and the depot

- The works from a kit (`recipes.ts`), each with its own sign in fixed
  made-up copy, one sign atlas; the truck depot, the weighbridge, the gate.

### Phase 5: the scrapyard and the tip

- The stacks, the crane, the baler, the mound; its fence broken by scrub.

### Phase 6: life, night and sound

- Workers in hi-vis (the crowd's style in `STYLES` / `districtAt()`), a shift
  change at the gates, trucks on a route to the Docks' gate and back
  (`routes.ts`), a forklift or two.
- Steam and smoke from the clock (a still frame under reduced motion), the
  foundry's glow kept small for the bloom, floodlit yards at night.
- An `industry` layer in `ambience.ts`: a hum, a far clank, a shift whistle.

### Phase 7: places, the map and the review

- Its places in `PLACES` and `LIVE_PLACES` with their marquee and live
  lines, through `live.closed()`, in a district of their own in `maptab.ts`
  `AREAS`; pins on the world map; the river bus's stop if the raceway's
  extension passes it.
- `docs/guide/industry.md` and its line in `CLAUDE.md`'s index.
- The review shots (day, night, the phone tier), the widths, `npm run
  budget`, `npm run smoke`.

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

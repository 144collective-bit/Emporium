# The village round Degen's compound, done up (a plan)

> **Signed off (2026-11-29):** the owner's call to merge it, every phase and the later calls built. Left over below.

The owner's ask (2026-11-29): "run a set of improvements over the village around Degen's compound. The buildings need
more detail and the garden fences need building. Ensure to use the space properly and maintain access alleyways."

## The owner's answers (2026-11-29)

| Question | Answer |
| --- | --- |
| Which buildings | The whole village in view of the compound: the bungalows, the council semis and Aldwyn's Green's terraces |
| The open land between the bungalows | Long gardens only: no new houses; each home's garden grows to fill its share of its block |
| The fences | Mixed: close-boarded timber with posts down the sides and across the back; a low brick wall with a gate across the bungalows' fronts; a side gate by the garage |
| How | Ready, all phases in one go |

## What it was

- The 18 bungalows round the compound stood on plots about 10 deep (J8's: a hedge in front, fences round a small back
  lawn), the rest of their three blocks one open lawn, the footpaths crossing it with nothing either side.
- The semis had a hedge in front and no fence behind; the terraces' back gardens (J6) had plain slab fences.
- The bungalows were boxes with hipped roofs: no chimney, frames, sills, fascia or porch, the garage door hung 0.3 in
  front of the garage; every house in the village had a blank back wall.

## Phase 1: the plots (built)

`villageplots.ts` (DOM-free, drawing-only, lazy: worked out the first time a garden is drawn, about a third of a second
on a laptop), tested in `tests/villageplots.test.ts`.

- Every home in a block takes the land nearest the middle of its back wall that it can reach without crossing a
  footpath: the footpaths stay alleys between the gardens (fenced `PLOT.alley` from their middle on both sides, never
  inside a garden). A semi's pair is split down its party wall; a semi's garden runs `PLOT.semiRear` behind it and no
  wider than its pair's plot. Land beyond a footpath that no home on its side reaches is left open.
- The fences are found where the owner changes (`fencesOf()`): two homes' bisectors, the block's edge, the alleys'
  edges, the other buildings' margins (`OBSTACLES`), a semi's depth. The compound's own wall closes the gardens beside
  it (no fence of theirs along it).
- Kinds: `wall` (a bungalow's front garden, gapped for its drive and path, `gapsOf()`), `fence` (timber, everywhere
  behind a house's front, and along a back garden's edge even where a neighbour's front garden is the other side),
  `party` (down a semi's pair). Pillars at the front wall's gaps, a side gate from the garage's corner to the side fence
  where there's room, a patio at every back wall, a shed in each bungalow's garden (and half the semis'), a rotary line,
  and fruit trees in the long gardens. One post where fences meet (`posts`).

## Phase 2: the fences built (built)

`gardenkit3d.ts`: `boardFence()` (panels at every distance; near and not on phones, a gravel board, a capping rail and
posts), `brickWall()` (its coping near), `pillar()`, `sideGate()` (its ledges and brace near), `shed()`, `rotaryLine()`,
`fruitTree()`. Drawn by council3d.ts `drawGardens()` for the bungalows and semis (each site's rect grown to its
gardens' reach), and by village3d.ts for the terraces' back gardens (their fences built the same way, the back wall
coped). The semis keep their front hedges. Not solid, as the terraces' garden fences weren't.

## Phase 3: the buildings' detail (built)

- **Bungalows** (council3d.ts `BUNG_PIECES`): a chimney with pots, the fascia round the eaves, downpipes, frames and
  sills on every window, a back door and two back windows, a porch canopy on posts over the front door, a step, the
  garage door on the garage (it hung in front of it) with its ribs, two wheelie bins by the house's corner.
- **Semis** (`SEMI_PIECES`): back doors and back windows down and up each half, frames and sills, the fascia,
  downpipes at each end.
- **Terraces** (village3d.ts `PIECES`): a kitchen window, a back door and two bedroom windows at the back, their sills,
  the gutters front and back and a downpipe down each party wall.
- The fine detail near only and not on phones, as the rest of the village's; the windows and doors at the back merged
  into the front's pieces (no more instances); every colour a plain `toon()` (one draw with the paint).

## Phase 4: the review (shots taken)

Before and after from the air, low over the bungalows, in a close, down an alley, behind the semis and the terraces,
by day on the desktop tier: `docs/village-shots/` (the full-size ones in `shots/before`, `shots/after`, not kept in git).
Lint, typecheck, `npm test` and `npm run test:wide` (2440 of 2440, then 2446 of 2446 with the review's changes), the budget within its limits (bootJs 755.9 KB: the village's code is its lazy
chunk's). For the owner's look: the phone tier and night.

## After the review (the owner's calls, 2026-11-29)

- **The footpaths bent round the houses** (the owner: bend the path). Six paths grown straight through houses
  (council.ts checked only a house's corners): Cobble Crescent's through a semi on Fennel Way, and five through the
  bungalows round the compound. `south.ts` `BENT` re-routes each: the shortest way round, clear of every house by more
  than the lay's margin and of the other paths, its ends exactly on its streets; Alder Crescent's leaves from a little
  further round the crescent's back, there being no way round from where it began. The houses are laid round the
  paths as they were grown (`LAID_FOOTPATHS`), and the lamps spaced round them, so nothing moved (every house, shop,
  plot, pier and lamp checked identical); the paving (`south3d.ts`) and bollards (`endswood.ts` `PATH_BOLLARDS`) follow
  the bent line (`pointAlong()`, `sliceLine()` in streetfaces.ts). Tested: no footpath within a house's walls.
- **The fences solid, the alleys open** (the owner's pick): `plotSolids()` (villageplots.ts) chains small boxes along
  every fence and wall and round every pillar, joined on the main thread with the council rows (council3d.ts); the
  drives, front paths, side gates (now at least 0.7 wide), alleys, doors and spawns stay clear (tested). Each
  bungalow now owns its own drive and front path, so no neighbour's fence crosses them. The terraces' garden fences
  stay see-through, as they were.
- **J8b, the fields** (the owner: join them): built here first, then found already merged to `main` by the
  improvement loop (#308, `fieldhedges.ts`: hedges along Field Lane and Church Road and the fields' east edge, gated,
  the old lines' ends carried on). This branch keeps `main`'s; its own version (every field closed, a west edge and
  the north strip's ends, a five-bar gate into each field) was dropped in the merge, and can come back on the
  owner's say.

## The overlaps cleared and the gardens joined up (the owner's call, 2026-11-29: "remove what you need to and rebuild where needed; ensure the gardens connect properly")

- **Two buildings left out**, each laid crossing another (the lays check only corners): `bungalow-12` (on Bramble
  Lane, almost wholly inside `bungalow-11` on Alder Crescent; council.ts `GONE`) and `house-232` (a lone house on
  Brookside crossing `house-231` on Cobble Close; southterraces.ts `GONE_HOUSES`). The rest keep their ids and places:
  the lays run as before (`LAID_BUNGALOWS`, `LAID_HOUSES`; the council rows are laid round every house as laid), and
  `house-231` gets back the gable ends it lost when it took the other for a neighbour. Their land goes to their
  neighbours' gardens. Tested: no two buildings in the village overlap (but a few centimetres at a curved row's party
  walls).
- **Every garden closed and joined** (villageplots.ts): a return from each house's front corners to its side fence
  (a side gate where there's room, at least 0.7 wide, a panel where there isn't; from the garage's corner on that
  side), the alleys' edges rounded at a bent path's corners, the edge of what a footpath cuts a home off from fenced,
  every loose end within a metre carried on to what it stops short of (never into a house or an alley), and any stretch
  that grazes a house's corner cut out. Tested: every fence's end meets another fence, a house, a building, a gate, a
  pillar or the street.
- **Baked**: the gardens are worked out when the site is built (baked.ts key `village-plots`, about 10 KB gzipped;
  the fences' posts worked out from the fences as the village loads), as the council rows are: laying them had grown to
  most of a second.

## The phone tier and night (shot, 2026-12-03)

From the air, low over the bungalows and behind the terraces, on the phone tier by day and night and on the desktop
at night: `docs/village-shots/phone-*.webp` and `night-*.webp` (full size in `shots/village-phone-night`, not kept in
git). On the phone the fences and walls stand as their panels (the posts, rails and coping near and not on phones),
the gardens, alleys and front walls read as on the desktop; at night the windows and the lamps light the village and
nothing washes out. Nothing left over.

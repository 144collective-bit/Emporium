# The village round Degen's compound, done up (a plan)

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
Lint, typecheck, `npm test` and `npm run test:wide` 2440 of 2440, the budget within its limits (bootJs 755.9 KB: the village's code is its lazy
chunk's). For the owner's look: the phone tier and night.

## Left over

- A footpath (`south-c2-path`) runs through a semi (`semi-6`, near (-116, 376)): laid before this plan (council.ts checks only a
  house's corners against the footpaths). Moving the house or the path is the owner's call (nothing that exists moves).
- J8b (the stray field hedges past the bungalows) still waits on the owner's pick.

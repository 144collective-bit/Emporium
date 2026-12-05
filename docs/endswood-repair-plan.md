# Endswood repaired: the streets, the closes and the land between

The owner's ask (2026-12-03, with photos): the south's streets "don't make sense in the real world": too many
cul-de-sacs serving nothing, a row of houses on the flats' paving, the bungalow quarter round Degen's compound a
tangle, roads through open grass with blobs of tarmac at every junction, grass showing through turning circles, torn
pavements, footpaths laid like rulers, the allotments over a road, a bridge that doesn't meet its road.

Surveyed the same day: every street, close, footpath, lamp, lot and block of `south.ts` and what's laid on them
counted and checked against each other, and the district photographed from above in a grid of tiles
(`npm run shots -- survey`, one-off cameras). **To be built in one go, on the owner's word, in the order below.**
Draft until the owner signs it off.

## The owner's calls (2026-12-03)

1. **The 15 cul-de-sacs with no house on them go**, with their footpaths and bollards. The six with houses stay.
2. **The bungalow quarter round the compound is re-laid**: its empty closes dropped, the bungalows laid again in even
   rows along Gate Lane, Bramble Lane and Field Lane, a drive each to the road, regular gardens. The compound never
   moves.
3. **The roads through open land become country lanes**: the routes kept, grass verges and hedges, proper junction
   mouths, a deck on the brook's bridge.
4. **All 7 semis on the flats' paving go**, and Teal Close with them; the ground becomes the flats' court (paving, a
   few trees and benches). The derelict community centre stays.

These are moves on purpose: `tests/snapshot.test.ts`'s fixture is rewritten for the south's streets, crossings,
blocks, lots and lamps, and for nothing else. Lot prices don't change. No street, place or door outside Endswood moves.

## What the survey found

| # | Found | Where | Cause (read in the code) |
|---|---|---|---|
| 1 | 15 of 21 closes with no house fronting them | Gorse, Heron, Juniper, Moss, Willow Gardens; Oriel, Quince, Rowan, Teal, Yarrow, Aspen, Bracken, Clover, Daisy Closes | `growStreets()` grows a close wherever one fits; the lays put houses on few of them |
| 2 | Dove Crescent, no house on it, a bare green inside | by the High Road, (-185, 385) | the same |
| 3 | Fenced plots with no house in them | by Moss and Willow Gardens, by Gorse Gardens | `villageplots.ts` fences every scrap a close cuts off |
| 4 | Semis on the estate's paving, under The Rampart | `semi-0`..`4`, `semi-10`, `semi-11` on Fennel Way (blocks `south-b0`, `south-b2`) | the council zone's line runs through the estate's paved blocks |
| 5 | Bungalows facing every way, no drive reaching a road, odd plots | the bungalow quarter | laid along closes' kerbs, then the land shared by nearest home |
| 6 | Grass through the turning circles | every close | the circle is one flat fan of triangles on rolling ground; the ground's mesh stands over it |
| 7 | Round blobs of tarmac at junctions on open land | every crossing with no block's slab round it (18 of them) | `south3d.ts` fills each junction's mouth with a disc of 4.4, meant to be hidden under the blocks' corners |
| 8 | Pavements torn, ragged, with shards on the grass | round every close's head, along bends | the pavement's faces are longer than the ground bends in; the lifted grass shows through |
| 9 | Green wedges at pavement corners | most junctions | the blocks' corners are cut square where two kerbs meet |
| 10 | Roads with no kerb, verge or edge | wherever a street has open land beside it | only a block draws a pavement; open land draws nothing |
| 11 | Footpaths ruler-straight, some over a garden, some from a road to nowhere | all 26 | grown as one straight line; three cross a plot |
| 12 | The allotments over a road and a path | Bracken Close (0.9 from its fence), Yarrow Close, `south-c23-path` | the allotments are a strip offset from the brook, laid without asking the streets |
| 13 | The allotments a ruler-straight strip; soil beds ragged | the brook's north bank | a straight offset; the beds z-fight the lifted ground |
| 14 | The bridge doesn't meet its road; the brook in broken pieces | Southfold Lane at (-154, 533) | the brook's banks are drawn over the road's asphalt; no deck; the water's ribbon dips under the ground's mesh |
| 15 | Hedges stopping short, gaps with nothing | Field Lane, Church Road's west end | hedges are cut wherever a close or path came near |
| 16 | Yard slabs over the pavement; houses jammed at corners | the village's tight corners (Hill Street, Elder Crescent) | a yard is a rectangle behind its house, not clipped to its block |
| 17 | Centre lines that start and stop | every main road | dashes are dropped within 6 of any crossing, closes' included |
| 18 | A close and the community centre alone on bare paving | Teal Close, (-194, 347) | as 4 |

The tiles east of -140 (the High Road, the estate, Southfold Lane's south end) were still rendering when this was
written: Phase 0 looks through them and adds what they show to this table before anything is built.

## The phases (one go, in this order; each ends with the checks)

### Phase 0: the record before
- Finish the survey's tiles; add anything new to the table above.
- Keep the tiles as the "before" (`docs/endswood-repair-shots/before/`, a contact sheet).
- `?bench` on `south-village`, `south-blocks`, `ends-home`, both tiers: the draws and triangles before.

### Phase 1: the closes that serve nothing (call 1)
- `south.ts`: `GONE_CLOSES` (the 15 ids, and `south-c3`, Dove Crescent, if the owner agrees: see the questions).
  `GROWN` stays as it was grown; `LAID_STREETS` is the web as grown (what the village's houses were laid round, as
  `LAID_FOOTPATHS` is); `SOUTH_STREETS` is the web without the gone closes. Their footpaths go with them.
- The village's terraces keep their places: `southterraces.ts` lays against the web as grown. A close doesn't split
  a block (a dead end only dents it), so each block keeps its id and its dent fills in; a test holds that every
  laid block has its block of the same id in the web as it is now.
- Crossings keep their ids (numbered over the web as grown, the gone ones left out), so nothing that names a
  crossing changes.
- The land a close leaves goes to the gardens round it (`villageplots.ts` shares a block by nearest home, so it does
  this by itself); the fenced plots with no house (finding 3) go to their neighbours or to open green.
- Lamps, bollards, road beds and hedges follow from the streets; the hedges close up where a close had cut them (15).
- `tests/south.test.ts`: "at least 15 closes" becomes the six kept, by name; every kept close has houses on it.

### Phase 2: the flats' court (call 4)
- `council.ts`: `GONE_SEMIS` (the 7), as `GONE` does for a bungalow; `LAID_SEMIS` as laid.
- Teal Close is one of Phase 1's.
- The freed paving along Fennel Way: the estate's court (`southblocks.ts` `COURTS` / `GRASS`): a planted strip
  against the road so its edge wanders, a few trees, benches, a desire line worn across. No new place, no sign.
- Solids for the benches and trees; near only for the small things; on the phone tier trees only.

### Phase 3: the bungalow quarter re-laid (call 2)
- A lay of its own for the `bungalow` zone (`council.ts`, seeded, baked): rows along Gate Lane, Bramble Lane, Field
  Lane, Thorn Street and the two kept closes (Larch and Poppy Gardens), every bungalow square to its street, set back
  the same, its garage's drive running to the kerb, spaced evenly, none on a corner's wedge.
- Plots by row: side fences square to the street, a back fence down the middle of the block, so gardens are
  rectangles; the back line wanders a little (no ruler edges), with the odd tree.
- Clear of the compound's plot and gates, as now. Alder Crescent stays (4 bungalows) but is laid again with the rest.
- `villageplots.ts` `HOMES` follows; `GONE` (`bungalow-12`) is retired, the new lay checking whole footprints, not
  corners.
- The crowd's and the cars' spots that named a bungalow or its drive move with them.

### Phase 4: junctions, pavements and turning circles (findings 6 to 10, 17)
- **Junction mouths**: the disc goes. Each mouth is filled by its own shape: the streets' edges joined by a fillet
  (a radius of about 2.5), so a junction on open land reads as a junction.
- **Turning circles**: drawn as rings of short faces (no edge longer than the ground bends in), so the ground can't
  stand over them; a kerb round each.
- **Pavements**: the blocks' pavement strips cut to the same short faces round bends and heads; corners rounded to
  the fillet (no green wedge).
- **Open edges**: where a street has no block beside it, a grass verge with a soft edge (the country lanes'
  treatment, Phase 5) or, inside the village, a pavement of its own.
- **Centre lines**: dropped only at real crossings of lined roads, so they run through.
- Draw calls: all of it in the streets' own sites and batches; no new site per junction. Measured against Phase 0.

### Phase 5: the country lanes (call 3)
- Field Lane, Brookside west of the last house, Church Road's west end, Southfold Lane south of the village, Lot
  Lane: `kind: 'lane'`: a narrower look (the asphalt's width kept for the cars; the edge soft), a grass verge each
  side, hedges along both sides with field gates (`fieldhedges.ts`), no lamps but at junctions, no centre line on
  the narrowest.
- **The bridge**: a deck carrying the asphalt over the brook, the banks cut back under it, parapets meeting the
  road's edge, the road's bed level across (`southground.ts`).
- **The brook**: its ribbon cut to short faces and a hair higher over the valley's mesh, its banks' edge wandering.

### Phase 6: the footpaths (finding 11)
- The paths left (the kept closes' and crescents', the tunnel's) bent to wander: two or three control points through
  `smooth()`, between plots, never over one; narrower (about 1.1 half-width becomes 0.8), a soft worn edge.
- A path meets a street at its kerb, never crosses its asphalt; bollards square to the path at each end.
- Fences give way to a path with a gap each side (a ginnel), not a path painted over a garden.

### Phase 7: the allotments (findings 12, 13)
- Their ground a wandering shape between the brook and Brookside, clear of every street and path by a verge; the
  fence follows it; a gate onto Brookside and a short track to it.
- Beds laid in rows square to the track, of a few sizes, their soil on short faces a hair over the ground.
- Sheds, water butts and a compost bay near only.

### Phase 8: the village's tight corners (finding 16)
- Yards clipped to their block and to the pavement's back edge; where two houses' yards cross at a corner, the
  corner house's yard gives way.
- The houses the survey shows jammed at a corner are listed, and each is either kept or left out (`GONE_HOUSES`),
  the owner shown the list first if it's more than a handful.

### Phase 9: checked, measured, written down
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:wide`, `npm run build`, `npm run budget`,
  `npm run smoke`.
- The snapshot's fixture rewritten for the south only; the diff read line by line to see nothing else moved.
- `?bench` on the three views, both tiers, against Phase 0: no heavier on the phone tier.
- The survey's tiles shot again as "after", side by side with "before", at desktop and phone; by night too.
- Walked by hand at 320, 375, 768, 1024 and 1440: from Degen's gates round the bungalow quarter, down every kept
  footpath, over the bridge, along Fennel Way's court.
- `docs/guide/endswood.md` brought up to date; this plan's status and its row in `docs/plans.md`.

## What stays as it is
- The Circus, the High Road and its shops, the estate's blocks, the tube, the underpasses, the compound, St
  Aldwyn's, Lot 9, exit 6A: none of them moves.
- The village's terraces keep their places (but Phase 8's few).
- The six kept closes: Fern, Ivy, Linden, Nettle and Sedge Closes, Larch and Poppy Gardens.
- No new places, signs, names or prices.

## The owner's answers (2026-12-03)
- Dove Crescent: "Remove it too". Sedge Close and Poppy Gardens: "Keep both". "Yes, build it all."

## Status
- 2026-12-03: surveyed, the four calls made, the plan written.
- 2026-12-03, **built, Phases 0 to 9** (the before: `docs/endswood-repair-shots/before/`, the after: `after/`):
  - **1**: 15 closes and Dove Crescent gone (`GONE_CLOSES`); the terraces, semis and shops laid round the web as
    grown (`LAID_STREETS`, `laidBlocks()`), so none moved; the roads' beds from the web as grown, so no height moved.
  - **2**: the 7 semis gone (`GONE_SEMIS`); the Rampart's court along Fennel Way (`rampartcourt.ts`: two beds, five
    trees, three benches, a worn path; a third bed west of the community centre); the corner shop left in the
    grass by Teal Close's going has an apron and a path to the road (`SHOP_PATHS`).
  - **3**: the bungalows laid in rows (`layBungalows()`), 16 of them, each with a fenced rectangle of garden.
    **Different from the plan**: Poppy Gardens and Larch Gardens, kept as two closes by the owner's answer, are
    joined into one through street (their heads were a garden apart, and the rows needed the frontage); Alder
    Crescent has no footpath (the close it led to is gone; a crescent is no dead end); Larch's old path is a
    cut-through from the joined street to Alder Crescent. The block south of Fennel Way reads as council land now
    (grass, not paving).
  - **4**: junction mouths filleted (`mouthOf()`), turning circles in short faces on level beds, pavements laid
    beside their lots (not over them), grass verges where a street has open land beside it. The centre lines (finding 17,
    2026-12-04): they break only where a lined road meets another lined road, the Circus or an avenue, and at its
    own ends (south.ts `lineBreaks()`); a side street or a close joining breaks nothing. The lines
    came and went for another reason too, the larger one: roads3d.ts `dashes()` didn't count a step shorter than
    what was left to the next dash, so a smoothed street got a dash only where a longer step came along (fixed for
    every district that calls it: Crestmont, Sunridge and the country roads too). And a lined road's asphalt is two
    strips meeting down its middle, so a dip doesn't bury the line.
  - **5**: verges on every open stretch; hedges along Southfold Lane's open stretch as Field Lane's and Church
    Road's; the brook's banks beside its water and cut at the bridge's deck. The lanes keep their width, lamps and
    centre lines (no `kind: 'lane'`: it would have moved the traffic's lanes).
  - **6**: seven of the eight straight footpaths left wander (`wander()`, `SWING`); c5's stays straight (`STRAIGHT`:
    the High Road's pocket green, `docs/highroad-plan.md`, lays its gate and way along it); their width is as it was (the gardens'
    fences were laid to it).
  - **7**: the allotments' edge wanders, raised boarded beds, a worn track from the gate to Brookside's end. The
    closes that ran into them went in Phase 1.
  - **8**: the terraces' back alleys kept off the pavements. No house taken out: the jammed corners read well
    enough with the closes gone; `GONE_HOUSES` is as it was.
  - **9**: typecheck, lint, tests (both worlds), build, budget; the snapshot's fixture rewritten for the south's
    streets only. `npm run smoke` run through alone: all 253 steps, "walk mode is fine". The
    phone tier and night shot too (`docs/endswood-repair-shots/after/low-day.webp`, `full-night.webp`). `?bench`
    of the whole city can't finish under software drawing, so the draw calls of a frame were counted instead on
    four Endswood views, this build against the one before the repair (`1c4cecf`): the same on both tiers
    (desktop 213, 213, 214, 279 before and after; phone 188, 189, 190, 250 before and after).

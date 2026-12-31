# The High Road at street level (a plan)

The owner's ask (2026-12-04): "a street-level pass on the village green and the shops beside it". The village
has no green as such: the High Road is its shopping street (Endswood Parade, the Victorian rows with flats over,
the Brook & Lantern), with a gap site behind a hoarding between Corner Cellar and Aldwyn Greens. The shops were
plain: a flat pane of lit glass, a fascia with its sign, sash windows over with no frames, no doors drawn.

## The owner's answers (2026-12-04)

| Question | Answer |
|---|---|
| What the pass covers | Shopfronts, window displays, upstairs and roofs, street furniture (all four) |
| The gap site | A pocket green (grass, a tree, two benches, planters, low railings) |
| At night | Some shutters down: most shops shut, the takeaways, the chippy and the corner shops lit |
| How | Ready, all phases: plan, build every phase in one go, test, before and after shots, a PR to merge |

## Phase 1: the shopfronts (`highroad3d.ts`, data in `highroaddress.ts`, new, DOM-free)

Every shop on the parade and in the rows: its front set back between two piers (`FRONT.recess`), a stall riser
under its windows with a stone sill, the windows' frames (a transom, mullions) in its paint, its door set back,
glazed over its middle rail, with a handle and kick plate; a row's flat over has its own door at one end (Rosa's,
a place, keeps its door in its middle where its prompt is); the shutter's box under the fascia. An awning
(striped, its paint and cream, short of the lamps) over the café, the greengrocer, the hardware shop and the
bookshop; the parade keeps its canopy. The pub's hanging sign (a bracket, the board in its paint framed in gold,
a lantern on each face, lit), its hanging baskets and lamps by the door.

## Phase 2: the window displays

Each shop's trade from its sign (`TRADE_OF`): the barbers' chairs and mirror (a pole by the door), the corner
shops' and the chemist's shelves of goods (a green cross out over the chemist's fascia), the takeaways' counter
and lit menu board, the chippy's fryers, the café's tables, the launderette's washers, the phones on stands, the
cellar's bottles, the greengrocer's crates, the hardware's tools and buckets, the bookshop's shelves and books
face out (on the deeds experiment's branch the homes' office, its window a board of cards), the card shop's racks. Near only, not on phones.

## Phase 3: upstairs and the roofs

The upstairs windows' sills (every distance) and their frames, a sash's meeting rail and glazing bar (near);
on each row a chimney stack at its party wall with its coping and pots, a down pipe from the gutter, a satellite
dish on some.

## Phase 4: the street furniture and the pocket green

On the sidewalk (about a metre wide; the lamps half a metre out): litter bins and the post box at the kerb, cycle
stands, A-boards by the doors, the greengrocer's crates and the hardware's buckets against their fronts, the
pub's tables either side of its door. Each kept clear of the lamps, the doors' prompts, the crossings and the
footpaths' ends, a way past each (`STREET`, `clearOf()`). (The cycle racks at shop-3 and shop-16 moved along their fronts when
Endswood's repair, `docs/endswood-repair-plan.md`, moved the lamps they'd stood clear of.) Solid (`STREET_SOLIDS`, joined as the village's chunk
loads).

The pocket green on the gap site (the hoarding gone). A footpath from the close behind (south-c5-path) runs
across the site to the High Road, and the hoarding had shut it: the green carries it through. Grass inside low
railings, its gate open on the footpath with brick piers at it, the paved way through to an opening in the low
wall at the back (`GREEN_PATH`, `pathX()`), a paved strip off it with two benches facing the street, two trees,
brick planters with a shrub and flowers at the front corners, a bin. Its railings, benches, trees, planters, bin
and back wall solid, the gate and the way through open (tested: the footpath walked end to end).

## Phase 5: at night

The shops that shut roll their shutters down at dusk (one mesh for the High Road, out of the ink, its shader
drawing each shutter down from its box as the night comes on: `shutters()`); the late ones (the takeaways, the
chippy, the corner shops) stay lit inside, their doors' glass lit; the pubs as they were.

## Phase 6: the review

Before and after shots (`scripts/shots.mjs`: the High Road from above, the parade, the green, a shopfront up
close; desktop and phone, day and night), typecheck, lint, the tests (both worlds), the build and its budget;
the guide (`docs/guide/endswood.md`) and `docs/plans.md` brought up to date; a PR for the owner to merge.

## Built (2026-12-05, all six phases in one go)

- **Data** in `highroaddress.ts` (DOM-free, on `DOM_FREE`, tested in `tests/highroaddress.test.ts`): each dressed
  shop's trade, late or not, awning or not, its door and its flat's door (`SHOP_DRESS`); the things on the sidewalk
  (`STREET`, each kept clear by `clearOf()`); the pocket green's layout (`GREEN`, `greenRails()`, `greenBack()`,
  the footpath through it `GREEN_PATH`, `pathX()`); their solids (`STREET_SOLIDS`, small boxes along each, so the
  bend's turned shops aren't caught in one big one).
- **Drawing** in `highroad3d.ts`: `shopfront()` (piers, the recessed glass, the riser and sill, the transom and
  mullions, the doors, the shutter box, the awnings), `goods()` and the barber's `pole()` (near only), `upstairs()`,
  `roofline()`, `pubSign()`, `drawThing()`, `drawGreen()` and `shutters()`. The street's things and the green are
  their own site (`village high road street`); the solids and the shutters join as the village's chunk loads
  (`registerHighRoad(low, scene)`).
- **The shutters** are one mesh on the `FX` layer with a stand-in on `OCC` rolled down by the same sum, so the
  displays' outlines don't show through them at night.
- **The gap site's hoarding** is gone from `SHOP_SOLIDS`; the footpath `south-c5-path` is walked end to end in the
  test.
- **Review**: the before and after shots are in `docs/blend-shots/highroad-before/` and `highroad-after/`. The
  parade's camera sat inside the building opposite in the before shots; it was moved for the after ones, so the
  parade has no matching before.

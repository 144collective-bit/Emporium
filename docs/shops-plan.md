# The village's corner shops done up (a plan)

The owner's ask (2026-12-07), after the community centre (`docs/centre-plan.md`): the village's corner shops next.
There are two (`council.ts` `CORNER_SHOPS`, docs/south-plan.md 3d; not The Trenches' corner shops, `cornershops.ts`):
**Daily Needs** (`corner-0`) on Fennel Way's south side, its front on a pavement about a metre wide with the road
beyond and a yard a metre and a half wide down its east side; and **Corner Dairy** (`corner-1`) by the community
centre, off the road on its own paved apron with a path to Fennel Way (`SHOP_PATHS`). Each is a brick box 2.6 high
under a rendered cap; its front is a low strip of lit glass 0.8 tall at knee height under a fascia and its sign at
waist height, two small upstairs windows above, and no door. Nothing outside, nobody there.

## The owner's answers (2026-12-07)

| Question | Answer |
|---|---|
| Which spot | Corner shops: shop windows lit, a stand of papers and fruit, an ice-cream sign, a bike leant on the wall, people popping in and out |
| How | Ready, all phases: plan, before shots, build every phase in one go, test, after shots, a PR to merge |

Data in `shopdress.ts` (new, DOM-free, on `DOM_FREE`, tested in `tests/shopdress.test.ts`), in each shop's own frame
(across its front and out from it) with a helper to the world's; drawing in `shopdress3d.ts` (new, the village's lazy
chunk only, drawn into the `village corner shops` site where the shops are drawn). Its people go into the crowd's spare
slots when the chunk loads, and `tests/spareslots.test.ts` counts them. Nothing that stands there moves: each shop keeps
its place, size and sign, and the pavement and the path keep their line.

## Phase 1: the shopfronts at a person's height

The front redrawn inside the same box: a brick stall riser, the shop window lit (as now: dim by day, bright at night)
from the riser to a person's head height and more, its frame and mullions in the shop's colour, a glazed door at one
end with a step-free threshold, and the fascia and sign raised over them, a small lamp over the door. The upstairs
windows go: at 2.6 high there's no upstairs a person fits, so each reads as a one-storey shop under a parapet. A
striped awning in the shop's colour over the window, its edge over head height.

## Phase 2: the outside

Under the window a stand of fruit and veg in crates and a rack of papers (no words); an ice-cream sign on an A-board
(a cone and scoops, no words); a bin by the door; a bike leant on a side wall. On Daily Needs' narrow pavement
everything stays tight to the front or in the yard's mouth, a clear way past kept along the pavement. The stands,
A-board, bin and bike are solid; each door's way in is kept clear.

## Phase 3: its people

Open seven till nine: someone browsing the fruit at each, two chatting on Corner Dairy's apron, and at each shop
someone who walks up, goes in (out of the world a while), comes out and walks off: along the pavement at Daily Needs,
up the path at Corner Dairy. Phones get half (the trim) and no walkers.

## Phase 4: the review

Typecheck, lint, the tests in both worlds, the build and its budget, the smoke run, and the shops looked at by day
and night, desktop and phone (`docs/blend-shots/shops-before/`, `shops-after/`). Bring `docs/guide/endswood.md` and
`docs/guide/tests.md` up to date, then open a PR for the owner to merge.

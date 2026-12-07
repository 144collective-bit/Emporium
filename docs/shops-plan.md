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

## Done (2026-12-07)

All four phases, in one go on the owner's pick. The data is `shopdress.ts` (DOM-free, on `DOM_FREE`, tested in
`tests/shopdress.test.ts`), drawn by `shopdress3d.ts` from council3d.ts's `drawCornerShops()` (the corner shops'
site, now reaching 2.4 out in front of each shop for the apron's pieces), its solids and people added by
`registerShopDress()`. The community centre's bike is the same parked bike (`parkedBike()`), so the two match.

- **The fronts:** each shop is now one storey under its parapet: the upstairs windows gone, a brick riser, the window
  lit in the village's warm glass from 0.42 to 1.86 with posts and a head rail in the shop's colour, a glazed door
  (kick panel, push bar near only) to 1.9 at one end, the fascia raised to 1.97–2.37 with the sign on it, a small lamp
  over it. A striped awning in the shop's colour and cream over the window, its valance's foot over 1.7.
- **Outside:** under the window from the far end a bin, a trestle of fruit and veg in crates (the lower row near only)
  and a rack of papers (no words, the papers near only); the ice-cream A-board (a cone and two scoops each side, no
  words) out on Corner Dairy's apron and tight to Daily Needs' corner on its pavement; a bike leant on a side wall,
  near only, 0.35 back from the front so it clears the back-yard walls: Daily Needs' on its east side (the yard's
  mouth, the wider and the only one it fits), Corner Dairy's on its south side (it faces west). A way past of 0.6 or more kept along Daily
  Needs' pavement and each door's way in kept clear; the stand, rack, board, bin and bike are solid.
- **Its people:** seven till nine someone browsing the fruit at each, and two chatting on Corner Dairy's apron; at
  each shop a walker who comes up, goes in (out of the world a while), comes out and walks off, along the pavement at
  Daily Needs, up the path at Corner Dairy (rounding the shop's corner). The walkers come and go at all hours, as the
  centre's and the allotments' (the crowd's movers carry no hours). Phones get half the idles and no walkers.
  `tests/spareslots.test.ts` counts them.
- **Checks:** typecheck, lint, `npm test` and `npm run test:wide` (2978 each) and the smoke run pass; the budget
  passes, but the village's chunk is 57.7 KB gz of its 60, so the next thing added to the village wants a chunk of its
  own or a trim. Shots in `docs/blend-shots/shops-before/` and `shops-after/`.

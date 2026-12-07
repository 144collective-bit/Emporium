# The community centre done up (a plan)

The owner's ask (2026-12-07), after the allotments (`docs/allotments-plan.md`): the village's community centre next.
The centre (`council.ts` `COMMUNITY_CENTRE`, docs/south-plan.md 3d) stands on Fennel Way, a one-storey brick hall 12
wide under a flat rendered roof, laid out as derelict: its four front windows and its door under plywood, nothing
round it, nobody there.

## The owner's answers (2026-12-07)

| Question | Answer |
|---|---|
| Which spot | The community centre: noticeboard, bike rack, ramp, windows lit at night, people coming and going |
| How | Ready, all phases: plan, before shots, build every phase in one go, test, after shots, a PR to merge |

So it's open again: no longer derelict. Data in `centredress.ts` (new, DOM-free, on `DOM_FREE`, tested in
`tests/centredress.test.ts`), in the lot's own frame (across its front and out from it) with a helper to the world's;
drawing in `centredress3d.ts` (new, the village's lazy chunk only, drawn into the `village corner shops` site where
the hall is drawn). Its people go into the crowd's spare slots when the chunk loads (life.ts `addPeople()`), and
`tests/spareslots.test.ts` counts them. Nothing that stands there moves: the hall keeps its place and size, and its
windows and door keep their openings.

## Phase 1: the hall reopened

The plywood off: the four front windows glazed in the houses' warm glass (dim by day, lit at night), white frames and
sills; glazed double doors; two windows down one side. A sign board over the door with the hall's made-up name, a
flat canopy over the door on two brackets and a small lamp under it.

## Phase 2: the front

The front garden paved as a forecourt, level with the hall's floor (so no step at the door). A bike rack of three
hoops, a bench under a window, two planters with flowers, a noticeboard on the wall by the door with coloured cards
(no words). The rack, bench and planters are solid; the way to the door is kept clear.

## Phase 3: the sides and back

A mural of bright made-up shapes on the side wall seen best from the street (no words), wheelie bins round the back.

## Phase 4: its people

By day into the evening: two chatting by the door, one at the bike rack, one sat on the bench, one reading the
noticeboard, and one walking between the door and the rack. Phones get half (the trim).

## Phase 5: the review

Typecheck, lint, the tests in both worlds, the build and its budget, the smoke run, and the centre looked at by day and
night, desktop and phone (`docs/blend-shots/centre-before/`, `centre-after/`). Bring `docs/guide/endswood.md` and
`docs/guide/tests.md` up to date, then open a PR for the owner to merge.

## Done (2026-12-07)

All five phases, in one go on the owner's pick. The data is `centredress.ts` (DOM-free, on `DOM_FREE`, tested in
`tests/centredress.test.ts`), drawn by `centredress3d.ts` at the end of council3d.ts's `drawCornerShops()` (the corner
shops' site, now wide enough for the forecourt and the back), its solids and people added by `registerCentreDress()`.

- **The hall:** the four front windows and the doors glazed in the village's warm glass where the plywood was, cream
  frames, mullions and sills; the doors in dark frames with push bars; two windows down the east side (it faces the
  flats); FENNEL WAY CENTRE (the street's name: made up) on a lit board over the door; a flat canopy over the door,
  standing out from the wall with no brackets (they'd have crossed the sign); a small lamp under it.
- **The front:** the front garden paved as a forecourt, its top 2 cm over the floor and its slab down into the land at
  the front; a mat at the door; three hoops with a bike locked to the middle one (near only); a bench under the west
  window; two planters in flower; the noticeboard between the door and the next window, its cards near only. The
  ramp the owner asked for wasn't needed: the hall's floor is level with the land, so the forecourt meets the door
  with no step at all.
- **The sides and back:** the mural on the west wall (it faces open ground; no windows on it): a wave along the foot,
  discs, rings and stars on a deep purple ground, no words; two bins round the back by the west corner.
- **Its people:** two chatting by the door facing each other, one at the rack, one on the bench, one reading the
  board, nine till nine; a walker between the door and the rack at all hours, as the allotments' walker (the crowd's
  movers carry no hours). Phones get three of the five and no walker. `tests/spareslots.test.ts` counts them.
- **Checks:** typecheck, lint, `npm test` and `npm run test:wide` (2970 each) and the smoke run pass; the budget passes (the
  village's chunk 54.4 KB gz of 60). Shots in `docs/blend-shots/centre-before/` and `centre-after/`.

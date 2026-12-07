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

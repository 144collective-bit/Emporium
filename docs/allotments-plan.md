# The allotments done up (a plan)

The owner's ask (2026-12-07), after the rec (`docs/rec-plan.md`): the village's allotments next. The allotments
(`council.ts` `ALLOTMENTS`, docs/south-plan.md 3d) stand on the brook's north bank west of the village: 24 raised
beds of bare soil boarded round, eight flat-roofed green boxes for sheds, a post-and-rail fence with its gate left
open, and a worn track from the gate to the nearest street. Nobody works them.

## The owner's answers (2026-12-07)

| Question | Answer |
|---|---|
| Which spot | The allotments: sheds, water butts, bean poles, compost, a few people working the plots |
| How | Ready, all phases: plan, before shots, build every phase in one go, test, after shots, a PR to merge |

Data in `allotdress.ts` (new, DOM-free, on `DOM_FREE`, tested in `tests/allotdress.test.ts`); drawing in
`allotdress3d.ts` (new, the village's lazy chunk only, drawn into the allotments' site with the rest of
`council3d.ts`'s `drawAllotments()`). Its people go into the crowd's spare slots when the chunk loads (life.ts
`addPeople()`), as the rec's do, and `tests/spareslots.test.ts` counts them. Nothing that stands there moves: the
beds, sheds, fence, gate and track keep their places.

## Phase 1: the beds

Each bed grows something of its own, picked by a seeded draw: rows of greens, bean canes in wigwams with leaves up
them, root rows with feathery tops, a netted frame over brassicas, or dug soil with a fork left in it. The crops keep
off the end of a bed that has a shed on it. Fine pieces near only, instanced into the site's batch (no new draws).

## Phase 2: the sheds

The flat boxes become the garden kit's sheds (`gardenkit3d.ts` `shed()`: a pitched roof, a door and a little window),
in the same spots. A water butt beside each on a block, with a downpipe from the gutter; a folding chair outside
some.

## Phase 3: the ground and the gate

A wood-chip path down the strip between the two rows of beds, from the gate. By the gate: three compost bays of
boards, a water trough with a standpipe and tap, a wheelbarrow, and a noticeboard with coloured cards (no words). The
gate gets its leaf, stood open. The bays, trough and board are solid.

## Phase 4: its people

By day: one at the trough and one chatting beside them, one looking over their bed, one sat on a chair outside
their shed, and one walking the path between the gate and the far end and back. Phones get half (the trim). Their
feet on the ground as it rolls (`southLift()`).

## Phase 5: the review

Typecheck, lint, the tests in both worlds, the build and its budget, the smoke run, and the allotments looked at by
day and night, desktop and phone (`docs/blend-shots/allot-before/`, `allot-after/`). Bring
`docs/guide/endswood.md` and `docs/guide/tests.md` up to date, then open a PR for the owner to merge.

Done (2026-12-07): typecheck, lint, the tests in both worlds, the budget and the smoke run (waking, home, on foot)
passed. The village's chunk grew from 47.1 to 51.5 KB gz (its cap is 60), and the boot is 749.1 of 775. The people
take five more of the crowd's spare slots (491 of 520, 259 of 280 on phones: `tests/spareslots.test.ts`).

Found on the way: the strip's east end was one open run 13 m wide (council3d.ts left out any run whose middle was
near the gate, and that end is a single run). It's fenced now either side of a 1.4 m gate. Two of the new colours
were already plain paint elsewhere (`tests/palette.test.ts`), so they have their own values. In the first after
shots the bean wigwams' smooth leafy cones read as little firs; the beans now climb their canes in leafy clumps.


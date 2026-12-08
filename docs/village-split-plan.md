# The village's chunk split (a plan)

The owner's ask (2026-12-07), after the corner shops (`docs/shops-plan.md`): split the village's lazy chunk. Its
drawing (`village3d.ts`, the `village` district in `districts.ts` `LAZY_DISTRICTS`) had grown to 57.7 KB gz of the
60 KB each lazy chunk may take (`scripts/budget.mjs` `lazyJs`), the do-ups of the terraces, the High Road, the pub,
the Rec, the allotments, the community centre and the corner shops all in it, so the next thing added to the village
would not have fitted.

## The owner's answers (2026-12-07)

| Question | Answer |
|---|---|
| Which next | Split the village chunk: no new look, room for later |
| How | Ready, all phases |

## Phase 1: the council estate its own district

The council estate (`council3d.ts` and what only it draws with: `council.ts`'s layout, the semis', bungalows' and
gardens' dressing, the allotments', the community centre's and the corner shops' do-ups) is a district of its own,
`council`, on the estate's land (`south.ts` `COUNCIL_LAND`), loaded as the village is when it comes into reach.
`village3d.ts` keeps the terraces, the High Road and its pub, the Rec, St Aldwyn's and the ginnels. Nothing looks or
stands any different: the same sites with the same names, the same solids and people, joining when the estate's chunk
loads rather than the village's. A test holds the estate's sites on its land, each building from its chunk alone, and
the village's chunk no longer holding the estate.

## Phase 2: the review

Typecheck, lint, the tests in both worlds, the build and its budget (both chunks well under 60), the smoke run, and
the village looked at by day and night, desktop and phone, to see nothing has changed (`docs/blend-shots/`
`village-split-before/`, `village-split-after/`). Bring `docs/guide/performance.md`, `docs/guide/endswood.md` and
`docs/guide/tests.md` up to date, then open a PR for the owner to merge.

## Done (2026-12-07)

Both phases built in one go. The estate is the district `council` (`council3d.ts`'s `register()`, on `COUNCIL_LAND`
and 4 m round, as The Trenches' is, a garden's or a lot's reach going a little past the land); `village3d.ts` no
longer imports it, and the village's land still takes in the estate's, so the two load together. The build: the
village's chunk 57.7 to 33.7 KB gz, the estate's 21.0, the boot unchanged (749.3 of 775), the biggest lazy chunk still
the south's (59.0). `tests/councilsites.test.ts` holds the estate's sites on its land, each building, none of them the
village's, and nothing the village draws with importing the estate's. Typecheck, lint and the tests in both worlds
pass; the shots before and after (`docs/blend-shots/village-split-before/`, `village-split-after/`) show the same
village.

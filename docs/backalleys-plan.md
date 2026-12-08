# The terraces' back alleys done up (a plan)

The owner's ask (2026-12-08), after the village's chunk was split (`docs/village-split-plan.md`): the back alleys
behind Aldwyn's Green's terraces next: bins, gates, washing lines and cats.

What's there now (`southterraces.ts` `ALLEYS`, drawn by `village3d.ts` `drawGround()`): behind about three houses in
four, a strip the alley's width (1.6) behind its yard's back wall, one strip a house, flat and pale (`STONE.path`).
On a straight row the strips meet; on a bend they don't, so the alley is broken by wedges of grass at every bend (of
127 neighbouring strips 81 leave a gap of more than 0.3, 42 of more than a metre). Where two rows back onto each other
(Brookside's and Southfold Lane's, Church Road's at its ends) each has its own strip with a band of grass between them.
In each yard there's a coped back wall with an open timber gate onto the alley, and bins and a washing line inside;
out in the alley there's nothing: no bins, lines, lamps or bollards at its ends, and nobody about.

## The owner's answers (2026-12-08)

| Question | Answer |
|---|---|
| Which next | Terraces' back alleys: bins, gates, washing lines and cats |
| How | Ready, all phases: plan, before shots, build every phase in one go, test, after shots, a PR to merge |

The data is in `alleydress.ts` (new, DOM-free, drawing-only, on `DOM_FREE`, tested in `tests/alleydress.test.ts`),
seeded by each house's id (terracedress.ts `rollsOf()`) so it's the same every time. The drawing goes in
`village3d.ts` `drawGround()`, into the houses' sites where the alleys are drawn now, with its solids joined on the
main thread with the yards'. Nothing that exists moves: the houses, yards, walls, gates and the alleys' strips stay
where they are, the ways through them stay open.

## Phase 1: the alley's ground

- **Joined up:** at a bend the gap between two neighbouring strips is filled (from one's end to the next's start),
  and where two rows back onto each other the grass between their strips is paved, so it reads as one back street.
  No fill crosses a house, a yard or another's plot.
- **Setts:** the alley's surface in a darker, greyer stone than the pavements', a channel down its middle (a strip
  of darker stone, just proud) with a drain grate every few houses.
- **Weeds:** a thin line of green at the foot of the back walls, near only.

## Phase 2: what's out there

- **Bins out:** about one house in four has its bins out in the alley, against its back wall by the gate (the
  yards' bin colours), solid, with a clear way past of 0.9 or more.
- **Gates:** each yard's gate painted to match its house's front door (the shared gate piece takes a colour).
- **Washing across:** where two rows back onto each other, a line strung across the back street from an iron post on
  one back wall to one on the other, its washing hanging clear over head height (a few things, the yards' colours).
- **Cats:** about one house in seven has a cat on its back wall (sitting, curled up or stretched out along the
  coping; black, ginger, grey or black and white), near only. They don't move: they're cats.
- **Lamps:** an iron lamp on a post rising from the back wall where two yards meet, every few houses, its head
  over the alley, lit at night (small, warm, nothing that washes out).
- **Bollards:** at each alley's open end (onto a pavement, a street or a ginnel), a bollard in the middle (bikes
  and walkers past either side), as the guide asks of every cut-through.

## Phase 3: the review

Typecheck, lint, the tests in both worlds, the build and its budget, the smoke run, and the alleys looked at by day
and night, desktop and phone (`docs/blend-shots/backalleys-before/`, `backalleys-after/`). Bring
`docs/guide/endswood.md` and `docs/guide/tests.md` up to date, then open a PR for the owner to merge.

## Done (2026-12-08)

All three phases built (`alleydress.ts`, `alley3d.ts`, `tests/alleydress.test.ts`). Beyond the plan: the grass
left shut in where alleys meet (a wedge or a sliver between two strips and a yard) is paved too (`PATCHES`, about
36), and each back street carries one channel, drawn by one of its two rows, joined across the rows' steps. The
checks passed: typecheck, lint, the tests in both worlds, the build and its budget, the smoke run (`wake`, `home`,
`foot`). The shots are `docs/blend-shots/backalleys-before/` and `backalleys-after/`. The phone tier keeps its
existing trims.

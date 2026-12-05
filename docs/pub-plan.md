# The Brook & Lantern at street level (a plan)

The owner's ask (2026-12-05), after the High Road's pass (`docs/highroad-plan.md`): the pub next. The Brook &
Lantern (`highroad.ts`, the place `brook`) stood as a painted ground floor with flat lit panes, a big gable to the
street, and the hanging sign, baskets and lamps the High Road's pass gave it. The open ground beside it (between it
and Bell Street) and behind it (up to Yew Walk) had nothing on it.

## The owner's answers (2026-12-05)

| Question | Answer |
|---|---|
| What the pass covers | The pub's front, a beer garden, its side and roof, the glow inside (all four) |
| The way into the garden | A gated passage down its side from the High Road, and a gate on to Yew Walk at the back |
| At night | Festoon lights over the garden and the windows glowing |
| How | Ready, all phases: plan, before shots, build every phase in one go, test, after shots, a PR to merge |

Data in `pubdress.ts` (new, DOM-free, on `DOM_FREE`, tested in `tests/pubdress.test.ts`); drawing in
`highroad3d.ts`. Positions in the pub's frame (x along its front, v out of it), as `highroaddress.ts`.

## Phase 1: the front

Its ground floor set back behind its painted front: four windows, each with an etched lower half and small leaded
panes over, its door in the middle (panelled, glazed over its rail, a brass handle, a stone step, a lit fanlight
over). Its name in gold on the fascia. A bench against its front under a window (a `STREET` thing, kept clear as the
others are).

## Phase 2: the beer garden and the side passage

The open ground walled: a low wall along the High Road with a gate and piers at the passage, along Bell Street
(a hedge inside it, so the line isn't bare), and along Yew Walk with a gate; the passage paved straight through from
gate to gate (nowhere a dead end on foot). Behind the pub a paved terrace and grass beyond: picnic tables, two under
parasols, two in the side yard; a bin; planters by the back door. Solid (`PUB_SOLIDS`, joined with the street's),
the way through and the way to every table clear (tested).

## Phase 3: the side and the roof

Chimney stacks on the side walls with their pots; barge boards and a finial on both gables; a side door on the
passage with a lamp over it, windows on that side; the cellar's hatch in the passage and barrels against the wall;
the back door on to the terrace with a lantern either side.

## Phase 4: the glow inside

Through each front window's upper panes: the room lit warm, the bar's back shelf of bottles, the counter and its
taps, a few drinkers' heads and shoulders. Near only, not on phones.

## Phase 5: at night

Festoon lights strung over the garden and the side yard from the pub's back wall to posts at the far wall (small
warm bulbs, the wires sagging, above head height: tested), the windows and the fanlight lit, the lanterns by the
doors lit. Nothing bright enough to wash out.

## Phase 6: the review

Before and after shots (`scripts/shots.mjs`: the pub from across the road, the garden from Yew Walk, the side
passage, the door up close; desktop and phone, day and night), typecheck, lint, the tests (both worlds), the build
and its budget; the guide (`docs/guide/endswood.md`) and `docs/plans.md` brought up to date; a PR for the owner to
merge.

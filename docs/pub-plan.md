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
(a hedge inside it, so the line isn't bare), and along Yew Walk with a gate; the passage paved from its gate down the
pub's side (nowhere a dead end on foot). Behind the pub a paved terrace and grass beyond: picnic tables, two under
parasols, two in the side yard; a bin; planters by the back door. Solid (`PUB_SOLIDS`, joined with the street's),
the way through and the way to every table clear (tested).

*As built:* the ground behind the pub is narrower than it looked. The end house of the terrace on Bell Street
(house-0), its back yard and its back alley stand behind the pub's Bell Street half, from the pub's back to Yew Walk.
So the yard is in two parts either side of them. The side yard runs between the pub and Bell Street, closed at its
end by house-0's gable. Its passage comes down the pub's side from the High Road's gate and turns out through a
second gate on Bell Street. The walled garden is behind the pub's other half, between the next terrace's plot and
the alley, with its own gate on Yew Walk and a gate on the alley's head. The alley ran up to the pub's back with open
ground beside it; the garden's wall would have made it a dead end, so its gate carries the alley on through the
garden to Yew Walk. The passage can't run straight through to Yew Walk without going through house-0.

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

## Built (2026-12-05)

All six phases, in one go, as the owner asked:

- **The front** (`PUB_FRONT`, `pubFront()`):
  - four windows set back 0.3 behind the painted front, each with an etched lower half, leaded panes over it and a
    stone sill
  - the door in the middle with its glass, fanlight, panels, handle, kick plate and step
  - the name in gold on the fascia
  - a bench under its Bell Street window
- **The garden** (`YARD`, `yardWalls()`, `GATES`, `YARD_RINGS`):
  - the side yard has its paved passage and the cellar's hatch, two tables, the hedge, and its gates on the High
    Road and Bell Street
  - the garden behind has its terrace, grass and four tables (two under parasols), the planters, the bin, and its
    gates on Yew Walk and on the terrace's back alley
  - brick walls with coping, the piers, and the gates' iron leaves swung open
- **The side and roof** (`pubSide()`):
  - chimney stacks with pots on both side walls; barge boards and finials on both gables
  - the side door on the passage, with its lantern; the back door with a lantern either side
  - windows down the side and along the back; a down pipe; the barrels by the side wall
- **Inside** (`pubInside()`, near only): through the upper panes, the lit room with the bar's shelves, bottles,
  counter and taps (and a barman), or drinkers. *Replaced by the real room* (`docs/pub-inside-plan.md`, 2026-12-05): the
  pub walked in, its upper panes open on to it, `pubInside()` gone.
- **At night** (`FESTOONS`, `along()`, `bulbs()`): festoon bulbs from hooks on the pub's back and side walls to posts
  at the garden's far wall and on Bell Street's, the wires sagging but over head height (tested; the wires near only,
  the bulbs half as many on phones). The windows, fanlight and lanterns are lit. The shutters' stand-ins for the
  outlines are fixed too (`docs/guide/endswood.md`).
- **The review:** before and after shots (`docs/blend-shots/pub-before/`, `pub-after/`), typecheck, lint, both test
  worlds, the build and its budget. The pub's dressing loads with the village's lazy chunk; the boot didn't grow.

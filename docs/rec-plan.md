# Aldwyn's Green Rec done up (a plan)

The owner's ask (2026-12-06), after the boot's room (`docs/boot-room-plan.md`): another Endswood spot, the rec ground.
Aldwyn's Green Rec (`rec.ts`, the place `rec`, docs/south-plan.md 3e) stood as a pitch's lines and two goal frames, a
brick pavilion with a plain veranda and two flat lit panes, the skate park's concrete shapes, a swings frame with no
seats and a slide on bark, four plank benches, and four people watching from its north edge.

## The owner's answers (2026-12-06)

| Question | Answer |
|---|---|
| Which spot | Aldwyn's Green Rec: the pavilion and its veranda, the pitch, the skate park's wear, the playground, people playing |
| How | Ready, all phases: plan, before shots, build every phase in one go, test, after shots, a PR to merge |

Data in `recdress.ts` (new, DOM-free, on `DOM_FREE`, tested in `tests/recdress.test.ts`); drawing in `recdress3d.ts`
(new, the village's lazy chunk only, drawn into the `village rec` site). Its people go into the crowd's spare slots
when the chunk loads (life.ts `addPeople()`), as Sunridge's do. Nothing that stands there moves; the four people
already there stay.

## Phase 1: the pavilion

Frames and sills to its two windows facing the pitch, a panelled door between them, windows down its sides and back,
a tea hatch in its south gable, lit inside, with a counter under it and its shutter rolled up in a box over it, a blank
board by it (no words, no prices), gutters and downpipes, a vent on the ridge. On the veranda: a bench against the wall, a kit bag,
a net of balls, a small lamp over the door lit at night.

## Phase 2: the pitch

The spots (centre and both penalty spots), corner flags, nets on the goals (a frame always; the back, the roof and
both sides a mesh of cords, near only), the goalmouths and the centre worn to bare earth. The pitch stays open to walk
on: the nets' backs and sides are solid (the mouths open), the corner flags thin enough to go by.

## Phase 3: the skate park

Steel coping on the bowl's rim and the quarter pipe's lip, a ledge with a steel edge, bright made-up shapes sprayed
on the quarter pipe's back and the funbox's sides (stars, bolts, rings and blobs: no words), wheels' scuffs, a bin, a
low wall along its south side to sit on.

## Phase 4: the playground

Seats on chains under the swings' bar, a roundabout and a spring rider, a low railing round it with a gate on the
path side (open: the railing solid, the gate's gap kept), a bench for parents inside.

## Phase 5: its people

A kickabout on the pitch (kids running round each half, a keeper in each goal), kids on the swings and one at the
slide; by day, a parent on the playground's bench, two at the tea hatch, two on the skate park's wall and one watching
the bowl. Phones get half (the trim).

Found on the way: with every district's chunk loaded (the shots, a long walk), 486 people wanted the crowd's 360 spare
slots (256 for 180 on phones), so the last chunks in, the village's among them, got nobody. The slots are now 520, 280
on phones (index.ts's tiers; unfilled slots stand idle off the world and aren't drawn), and `tests/spareslots.test.ts`
counts every chunk's people against them. The swings' frame stood on two solid panels; its ends are A-frames now.

## Phase 6: the review

Typecheck, lint, the tests in both worlds, the build and its budget, the smoke run, and the rec looked at by day and
night, desktop and phone (`docs/blend-shots/rec-before/`, `rec-after/`). Bring `docs/guide/endswood.md` and
`docs/guide/tests.md` up to date, then open a PR for the owner to merge.

Done (2026-12-06): typecheck, lint, the tests in both worlds, the budget and the smoke run (waking, home, on foot) passed. The village's chunk grew from 41.5 to 47.1 KB gz (its cap is 60), and the
boot is 747.7 of 775. The headless `?bench` didn't finish in an hour on main's build (the software renderer), so its
draws weren't compared. The crowd draws instanced, so the extra 160 slots (unfilled ones off the world) add no
draws. The first desktop-day after shot was taken before the village's chunk was in (its far form, nobody about); a
second pass shows it as built.

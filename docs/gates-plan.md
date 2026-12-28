# The gates plan: outside Degen's compound

The owner's ask (2026-12-28): "polish the area around degens compound. it looks plain when he walks out of his gates.
ensure you add substantial detail and new features to make this area look great". The owner's picks:

| Question | Answer |
| --- | --- |
| What to build | All four: the gate square, Sparkle Hand Wash redone, the walls as a show, street life |
| A showpiece | None: the square, the walls and the car wash carry it |
| The style | Street and graffiti: big murals, stickers, painted shutters, coloured tarmac |
| How | Start, in one go: built, checked and merged without a stop between |

## What it was

He looked out at a big empty blue canopy on bare grass (Sparkle Hand Wash), long blank walls, plain sidewalks, a blank
junction with no light on it, and an empty green up the lane.

## What was built (2026-12-28)

Nothing that stood there moved: `tests/snapshot.test.ts` is untouched. The detail is in `docs/guide/endswood.md`.

1. **The gate square.** His D in a ring on the road in front of the gates, paint splashed round it, two rainbow
   crossings, the kerbs painted in blocks, trails of paint down the sidewalks, lights strung from the gates' piers across
   the junction and up the lane. The empty green is a painted yard: a free wall being painted, a quarter pipe, bright
   blocks to sit on, trees and flowers in painted drums.
2. **Sparkle Hand Wash.** Three painted bays, soft strips hung in their mouths, low walls and striped vacuums between,
   a car in foam, one rinsed, one done, buckets, bottles, hose reels, tubes of light round the canopy, bubbles, and a big
   duck in shades on the roof.
3. **The walls.** Murals on both runs of the compound's lane wall, climbers over the coping, tubes of light, two cats;
   his portrait up the terrace's end wall; another on the shops' end wall.
4. **Street life.** A coffee cart with its barista, two chatting at its table, someone sat listening to a boombox, the
   painter at the free wall, two at the wash, a child running laps of the yard. Eight people: the crowd's last spare
   slots (`tests/spareslots.test.ts`), so any more anywhere means raising `reserve`.

Phones: fewer bulbs, leaves and suds, no cats or wires' detail, three people.
Measured on the phone tier (headless, a fresh page stood at the gates and on the corner, before and after): 201 draws on
the corner both times, geometry 102 to 107 MB, textures 59 to 60 MB.

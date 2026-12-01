# The bikes, more realistic

The owner's ask (2026-12-01): "Let's make the bikes more realistic and
upgrade their details."

## What the owner picked

| | |
|---|---|
| Realism | Shapes, mechanics, fine detail and proportions (all four) |
| Outlines | None, as the cars (kit.ts `BARE`) |
| Go-ahead | Build all three, check them in the city, a pull request first |

## Phase 1: built (2026-12-01; the owner's review to come)

- **Proportions** (mybike.ts `BIKES`): each bike was about half as long
  again as a real one, its wheels a size too big. The wheelbases came down
  to a real bike's (about 1.5 m: 0.82 to 0.84 tiles), the lengths with
  them (1.14 to 1.27), the wheels to a 17" wheel's (r 0.185; the
  scooter's 12", 0.13). The seat, the grips and the pegs stayed where they
  were, so the rider fits as before (acts.ts `ridePose()`,
  `tests/bike.test.ts`). The turning circle stayed the same: each lock came
  down in step with its shorter wheelbase (bike-sim.ts `BIKE_FEEL`).
- **Wheels** (bikes.ts `bikeWheel()`): a round motorcycle tyre (its section
  rounded over the crown), a cast rim with a lip each side, split spokes
  (five on the Alley Cat, three on the Neon Blade; five plain on the
  scooter), the hub, drilled brake discs on dark carriers (twin at the
  front of the two motorbikes, one on the scooter's left; one at the back
  on the right), the rear sprocket on the left. The front tyre is
  narrower than the rear (`FRONT_TW`).
- **What turns with the bars** (`forkAndBars()`): telescopic forks (chrome
  stanchions into dark sliders) or the Neon Blade's upside-down ones with
  gold inner tubes; the yokes; the front mudguard; the calipers on the
  discs (gold, red, dark); the bars on risers, clip-ons or in the
  scooter's cowl; levers, switch gear, the brake's reservoir, cables
  down to the head, mirrors on stalks.
- **The Alley Cat**: a steel cradle frame round an air-cooled parallel
  twin (the crankcase, the clutch's and the alternator's covers, the
  finned cylinders leaning forward, the head, the carbs); two headers
  under the engine to a chrome silencer on the right with its heat
  shield; a teardrop tank drawn in at its top and tail; a stepped bench;
  side panels; twin shocks with red springs; the swingarm, the chain and
  its guard; the round headlamp in its chrome shell on ears, the speedo
  and rev counter on the top yoke; indicators on stalks; the hugger, the
  number plate on its hanger; the side stand folded.
- **The Neon Blade**: an alloy twin-spar frame; the fairing (the nose
  with twin slim lamps and an intake, swept side panels with vents, the
  belly pan); a tinted screen; a colour dash; a slim tank and seat; the
  tail swept up to a point with its slim lamp; the mirrors on the fairing
  with the indicators in them (they don't steer); the headers under the
  belly pan to a stubby silencer low on the right; a braced alloy
  swingarm; rear-set pegs.
- **The Hop Scoot**: a leg shield and a horn cover, a floorboard with
  rubber strips, the body swelling round the engine and tapering to the
  tail, a two-level seat, the bars in a cowl with the lamp and the speedo,
  the engine and its belt case on the left carrying the rear wheel, a shock
  with its spring on the right, the exhaust curling under to its silencer,
  a grab rail and the top box.
- **Lights**: amber housings where the indicators are; the lit lenses
  laid over them a touch bigger (`Shaped.frontLens`, `rearLens`,
  `frontSteers`).
- **No outlines**: your bike's meshes are on the `BARE` layer (the rider
  sat on it keeps his ink); the traffic's bikes already were. Their paint
  carries white per vertex now (`bikeGeometry()`), as the cars' does: the
  shared paint material reads it.
- **Cost**: your bike is about 3,700 (scooter) to 6,800 (Alley Cat)
  triangles, about 2,000 before; the same again for each bike in the
  traffic (six on desktops, three on phones). No draw calls more.
- **Smoke**: a `bike` scene (on at home, ridden out of the garage, off).

## Left for the owner

- The look, bike by bike.
- Phones: the bikes have no lighter form yet; if the phone tier measures
  heavier, the spokes' split and the coil springs are the first to go.

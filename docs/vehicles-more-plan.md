# The karts, the hire boat and the aircraft, more realistic

The owner's ask (2026-12-01), after the cars and the bikes: the same pass for
the karts, the hire boat and the aircraft.

## What the owner picked

| | |
|---|---|
| Order | All three in one pull request |
| Style | As the bikes: more realistic parts, no black ink outlines |
| Merging | Merged by Claude once every check passes |

## Phase 1: built (2026-12-01; the owner's review to come)

- **No outlines** (kit.ts `BARE`) on every kart (yours, the racers and the
  hire karts, with their decals and rim caps), the hire boat (yours and the
  moored one) and every aircraft fleet (the airport's, the air base's,
  yours; the phones' far forms too). The drivers and the pilots keep theirs;
  lit lenses stay FX.
- **The karts** (karts.ts): the front uprights each wheel steers on, their
  arms, the tie rods in to the steering column's foot; the fuel tank
  between his legs; the seat's stays; a brake disc on the rear axle with
  its red caliper and a sprocket, the chain up to the engine. The rest
  (the bent tube frame, the pods, the treaded tyres, the finned engine)
  was already there (vehicle plan Phase 9).
- **The hire boat** (riverlife3d.ts `hireBoat()`): the outboard rebuilt from
  boxes into a sculpted cowl with a cyan band and a vent, its bracket on the
  transom, a leg narrowing to the gearcase, the cavitation plate, the skeg,
  a three-bladed prop on its hub with a cone; fenders hung on their lines
  each side; the all-round white light on its staff at the stern.
- **The aircraft**: their shapes (lofted bodies, windows, doors, winglets,
  engines, moving surfaces and gear: vehicle plan Phase 9) are as they
  were; only the outlines came off.

## Left for the owner

- Whether the aircraft want more (fan blades in the intakes, landing
  lights, smoother shading on the lofted bodies).
- The karts' proportions are a cartoon kart's (half as long again as a
  real one); they're the race's, so changing them is the kart park's call.

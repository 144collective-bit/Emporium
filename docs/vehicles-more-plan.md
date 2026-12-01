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

## Phase 2: real-size karts (built 2026-12-01; merged by Claude once every check passed)

The owner's picks: all four models real-size, each keeping its own
character; they bump at the new size too; merged once green.

- **The size** (kartframe.ts `KART_SHAPES`, a tile is 1.8 m): about 1.8 m
  long and 1.45 wide over the back wheels (kartpark.ts `KART_L` 1,
  `KART_W` 0.82, was 1.25 by 0.95), a 1.05 m wheelbase, back wheels about
  28 cm across on wide tyres and the front smaller and narrower (`fr`,
  `ftw`, `ftrack`), the seat a hand off the ground just ahead of the back
  axle (`SEAT_X`), the pedals in the footwell behind the front axle. The
  Big Wheel sits higher on bigger tyres with the biggest motor and its
  filter, the Zip is a cadet kart (24 cm wheels, the lowest seat), the Tank
  keeps its plates and bull bar.
- **The layout** as a real kart's (karts.ts `createKart()`): the engine
  beside the seat on the right on its mount, its cylinder leaning forward,
  the chain back to the sprocket on the axle under its guard, the exhaust
  round to a silencer canister over the back axle (two on the Big Wheel);
  the plastic rear bumper right across behind the back wheels, with the
  rear light on it; the low nose fairing between the front wheels and the
  front panel standing up over his feet; the brake disc and caliper on the
  axle's left; the wing, hoop or fin behind the seat; the decals, caps and
  stripes scaled to the smaller pods and wheels; the hut cards' side view
  (`kartSilhouette()`) redrawn at the new size.
- **Bumping** (the owner's call: at the new size): `KART_BODY` two circles
  of 0.41 that cover the smaller kart, `KART_R` 0.41 (the racers' lanes).
  The barriers, tyre walls and resets keep their distance from the
  kart's side, so nothing trackside moved. Your kart on the street is the
  same size (mykart.ts `KART_SIZE`).
- Tests: `tests/kartframe.test.ts` (the real sizes, inside the footprint,
  the bump circles cover it), `tests/kartcircuit.test.ts` (five or so
  karts abreast on the 8 m track), the clip and driver tests as before.

## Phase 3: the race camera in close (built 2026-12-01; merged by Claude once every check passed)

The owner's picks: about a fifth closer, near and far both, merged once
green. views.ts `RACE_NEAR`: 2 back (was 2.5), 0.36 more at top speed (was
0.45) and 0.32 on a boost (was 0.4), 0.48 over the kart (was 0.6), aimed
0.36 over the track ahead (was 0.45); the far is still the near times
`RACE_FAR.scale`, so it comes in by the same share; the countdown's side
view comes in with them (kart.ts). Tested in `tests/views.test.ts`.

## Phase 4: the kart's seat view at his eyes (built 2026-12-01; merged by Claude once every check passed)

The owner's picks: the seat camera at Degen's eyes, merged once green. It
had sat over his head (a race's about 20 cm, your kart's on the street
about 50 cm). kartframe.ts `eyeOf()` puts it at his eyes, leant forward
with him and a little ahead of his face (from carinside.ts `SITTER.eye`),
looking `EYE_DIP` down (about 14 degrees) so the wheel, his hands, the nose
and the front wheels show; karts.ts hands it on (`eye`, `eyeDip`) to the
race (kart.ts) and the street (drive.ts, whose near plane comes in for it
as in your fitted car). Tested in `tests/kartframe.test.ts`.

## Phase 5: the parks' stands and hire karts at the new size (built 2026-12-01; merged by Claude once every check passed)

The owner's picks: resize the stands too (nothing moves, only their
size), merged once green. Three places drew simple stand-in karts at the
old size: the paddock tents' karts on stands (kartgrounds3d.ts
`kartOnStand()`), Riverside Raceway's workshop stands and trolley and its
hire karts (kartvenue2-3d.ts `kartUp()`, `hireKart()`). They share one
real-size stand-in now (kartmock.ts `mockKart()`, the Pocket Rocket's
measurements, and `mockHireKart()`, a hire kart's bigger, plainer body
with its bumper right round), on a real stand about 50 cm high
(`KART_STAND`, was about 80 to 100) or a lower trolley (`KART_TROLLEY`).
The stands' and hire karts' solids shrank with them (kartvenue2.ts
`VENUE2_SOLIDS`); every spot stays where it was. The show kart in the
pits, the race karts and your kart were already drawn by karts.ts.
Tested in `tests/kartframe.test.ts`.

## Left for the owner

- Whether the aircraft want more (fan blades in the intakes, landing
  lights, smoother shading on the lofted bodies).

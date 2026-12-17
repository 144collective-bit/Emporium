# Northgate's aircraft upgraded (the owner's request, 2026-12-11)

"Upgrade the quality of the aircraft on the base." The base flew and parked
the airport's own models in grey (an airliner in cargo trim, the airport's
prop plane and helicopter), and the transport in the open hangar showed
white with its titles. The owner's picks:

- **New base models**: made-up, unarmed military-style airframes of the
  base's own; the airport's models stay as they are.
- **Which**: the transports, the trainers, the helicopters, and the hangar
  one fixed.
- **Extras**: the ground kit (near only: chocks, steps, a ground power cart,
  covers), lit at night (cockpit glow, nav lights, beacons), and in the
  owner's words: "Flyable military jets and choppers. also add some tanks
  and atvs".
- **Tanks with a barrel** (the owner's exception to the base plan's "no
  tanks" rule, 2026-12-11): parked, and driving the base's roads as
  scenery; never firing, never turning on anyone, never aimed at the
  visitor. The rest of the rule holds: nothing on the base attacks you.
- **ATVs drivable**: ridden like the motorbikes.
- **Flying from the base's hangar**: the open hangar becomes the base's
  hangar: walk up, pick the jet or the chopper, take off from the base's
  runway, land there too.
- **All in one go**: every phase built, merged once at the end.

## The rules it keeps

- Made-up names and shapes only: no real aircraft type, maker, air force,
  roundel, insignia or tank. No weapons on the aircraft: no missiles,
  pods, guns or bombs. The tanks' barrels are the owner's one exception.
- Under the Emporium's old roof (12.5): every model, parked or flying.
- No ink outlines on vehicles (the owner's call, 2026-12-01).
- Draw calls are the budget: each model's parts go in its fleet's
  instanced meshes (a fleet costs the same whatever its size); the ground
  kit is a near-only site in one batch.

## Phases

1. **The base's own models** (`milcraft.ts`, built with the aircraft's
   shared kit, `aircraftkit.ts`): the *transport* (a high wing, four
   turboprops, a T-tail, a rear ramp, gear sponsons), the *trainer* (low
   wing, tandem seats under a bubble canopy, one turboprop), the *utility
   helicopter* (a big cabin with sliding doors, two engines over it, a
   four-blade rotor), the *fighter* (one seat, a bubble canopy, two
   intakes, one fin, one nozzle; nothing under its wings). Their wings,
   tails and gear in airframe.ts's tables. The base's fleets swapped to
   them; the transport out of the open hangar to an apron stand (the
   hangar one fixed); fighters parked at the shelters.
2. **Lit at night**: every fleet's nav lights and beacons lit through the
   shared neon's own brightness per vertex (they had none), and each
   model's cockpit glowing at night.
3. **The ground kit**: chocks, steps, a ground power cart and covers by
   each parked aircraft, drawn near only in one batch.
4. **Tanks and ATVs**: tanks (a made-up, boxy design with a barrel) parked
   by the motor pool and driving the base's roads with its trucks; ATVs
   parked by the motor pool.
5. **Flying from the base's hangar**: the open hangar is walked into (its
   doors a gap in its solids, its roof a ceiling for flying), its office
   door opens the hangar menu with the base's two: the *Arcwing* (the
   fighter) and the *Rotorhound* (the utility helicopter). Your aircraft
   stands in the hangar it's picked at. The way in: the Northgate panel's
   *Hangar* button walks you in at the hangar's door.
6. **The ATV ridden**: a fourth bike in the garage, the *Dune Mule*,
   ridden as the bikes are.

## Where it stands

All six phases built 2026-12-11 in one go on the owner's word; waiting for
the owner's review. As built:

- Phase 3's kit: chocks fore and aft of every parked aircraft's main
  wheels, boarding steps by each trainer, red covers on the fighters'
  intakes, a power cart (its cable to the aircraft) by each fighter and
  transport; the site `airbase ground kit` (airbasefield3d.ts
  `groundKit()`), not drawn on phones, no solids (small things in the
  open, as the apron's tug).
- Phase 6's ATV: `atv` in `PLAYER_BIKES` (12,000 Dorras, level 4), its
  four wheels `QUAD` / `wheelZs()` in mybike.ts, drawn by bikes.ts
  `shapeQuad()`; it stands level (no lean into a turn, no foot down:
  bike-sim.ts `restLean()`, `footDown()`), its front wheels steer on their
  own knuckles. It doesn't join the traffic's bikes (`BIKE_MIX`).
- Tuned 2026-12-17 (the owner's picks: the Arcwing "faster + sharper", the
  Rotorhound "quicker, punchier"): the jet top 52 (was 42), quicker to
  speed up, turning 1.3, answering the stick 1.7 times as quickly; the
  helicopter top 24 (was 17), climbing 9, turning 1.5, answering 1.5 times
  as quickly. flight.test.ts holds the order (the jet fastest of all, the
  big helicopter quicker than the small one) and the jet's lift-off within
  the first half of the base's runway.

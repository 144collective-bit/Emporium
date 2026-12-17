# The break-in: a crack in Northgate's fence and joyrides (the owner's request, 2026-12-17)

The owner asked for "a crack in the wall at the west side so we can make a way in and take the vehicles". The
base's west side is the city's outer wall, with nothing beyond it, so the owner picked the crack's place and the rest:

- **The crack**: a fallen stretch of the fence at the west end of its south side (x about −690), with a dirt path
  worn through it from the fields (the owner's pick, "Fence, south-west").
- **What you can take**: the ATVs, the jeeps, the tanks, the trucks, and the jets and choppers.
- **Joyride only**: you ride it anywhere while you're on it; when you get off it's gone back to the base. Nothing is
  saved, and the one you took is back at its spot.

## The rules it keeps

- **Nothing threatening, nothing attacks you**: no guard stops or chases you; the tanks' barrels never fire or aim
  (the owner's exception, docs/airbase-aircraft-plan.md); taking a vehicle is a joyride, never a crime the game
  counts, and nothing in it costs or earns Dorras.
- **Nothing that exists moves**: the fence keeps its line; only the crack's stretch is gone. The snapshot is
  untouched.
- Made-up names only; no ink outlines on vehicles; draw calls are the budget (the base's parked vehicles you can
  take are instanced per kind, so a taken one can leave its spot).

## Phases

1. **The crack** (`BREACH` in airbase.ts: the south side's west run broken either side of it, as a gate breaks a
   run; airbase3d.ts `breach()`: the torn ends, a fallen panel, rubble, the dirt path).
2. **The ground vehicles taken**: the parked tanks, ATVs, jeeps and trucks drawn as one instanced mesh a kind, so
   one can be hidden while it's out; drive.ts takes one as a *loan* (its own handling: the tank slow and heavy, the
   truck big, the jeep a quick off-roader, the ATV the Dune Mule), and getting out sends it back.
3. **The aircraft taken**: the fighters on the shelters' stubs and the utility helicopters on the apron, flown from
   where they stand (fly.ts, the Arcwing's and the Rotorhound's handling) without changing your saved aircraft;
   getting out sends it back.

## Where it stands

All three phases built 2026-12-17 (the owner's "go": all in one go, merged once). The detail: `docs/guide/airbase.md`, "The break-in".

# The brook done up (a plan)

The owner's pick (2026-12-10): "Endswood brook: do up the brook through Endswood: banks, reeds, footbridges and
stepping stones, the path along it."

## The owner's answers (2026-12-10)

| Question | Answer |
| --- | --- |
| What next | Endswood brook (the recommended pick, after the bungalow quarter merged as #434) |
| How | Ready, all phases in one go: plan, build, checks, shots, docs and a PR, then ask about merging |

Nothing that exists moves: the brook's line (`south.ts` `BROOK`), its water and banks (`south3d.ts`
`registerBrook()`), Southfold Lane's bridge and its parapets, the rec's footbridge (`rec.ts` `BRIDGE`), the
allotments, the rec ground, the hedges and Lot 9's fence all stay where they are. No words or numbers anywhere. The
fine detail is near only, with less on phones, in plain `toon()` colours from `palette.ts` (`TREE.reed`,
`TREE.lily`, `TREE.willow`, `BANK.pebbles`, `BANK.rock`). Nothing flush: what lies on the water stands at least a
centimetre over it, since the water's long ribbon and a small piece are lifted onto the rolling ground split
differently (`docs/bungalows-plan.md`, `LAID`). St Aldwyn's churchyard is on the hill well north of the brook and
isn't touched.

## What's there now (the survey)

- **The line:** 372 long, from the fields at the west edge (x -430), along the village's south edge, under Southfold
  Lane (x -154) and on south down Lot 9's west side to z 610. It runs in a shallow valley (`southground.ts`
  `VALLEY`, 0.7 deep, 12 to each side).
- **The water and banks:** a flat blue ribbon 2.4 wide with a plain bank strip 1.4 wide each side (`BANKS`), the
  bank's lusher ground beyond (ground.ts `south-brook`). Trees keep off it (landuse.ts `KEEPS`).
- **Its crossings:** one road bridge (Southfold Lane), plain stone parapets on it, and the brook simply stops at them;
  the rec's timber footbridge at x -240. Nowhere else to cross for 190 to the west.
- **Beside it:** the fields to the west (both banks), the allotments on the north bank (x -352 to -306), the
  village's back gardens north of it and the rec ground south of it (x -284 to -198), Southfold Lane, then Lot 9's
  fence east of it on the run south.
- **No life:** nothing on or by the water.

## Phase 1: the water

- **Shallows:** a paler strip along each edge of the water where it runs over gravel, wandering in width.
- **Stones in the stream:** rounded stones breaking the surface here and there, a white riffle on the water just
  downstream of each, more on the bends.
- **Lily pads** in the slow, wide stretch below the rec, a few in flower.

## Phase 2: the banks

- **Reeds and rushes** in clumps at the water's edge (not a continuous line), taller reeds and lower rushes, kept
  clear of the bridges, the rec's footbridge and the allotments' gate.
- **Gravel beaches** on the inside of the bends, where the water pulls back, with pebbles.
- **Willows and alders:** a few willows leaning out over the water in the fields' stretch and along Lot 9, an alder
  or two, never on the allotments' plots, the rec ground, a hedge, the fence or a road. Their trunks are solid.

## Phase 3: the crossings and the path

- **Southfold Lane's bridge:** a stone face with a dark arch under each parapet where the brook goes in and out of the
  road's bank, coping on the parapets and a pier at each of their ends.
- **Stepping stones** across the brook in the fields to the west, flat-topped stones a stride apart, a worn track to
  them from each bank.
- **The bank path:** a worn footpath along the north bank through the fields from the stepping stones to the
  allotments' west end, so the stepping stones join on to somewhere (nowhere is a dead end on foot).

## Phase 4: life

- **Ducks** on the water in a few small groups, still (motion is optional), and a heron standing in the shallows.
- **An angler** on the south bank in the fields by day (the crowd's `fish` act, a rod and a bucket), and two people
  at the stepping stones by day. Into the crowd's spare slots (phones get half).

## How it's built

- `brookdress.ts` (DOM-free, on `DOM_FREE`, tested in `tests/brookdress.test.ts`): every piece's place, seeded, the
  same every time, worked out from `BROOK`, kept off what's beside it. The solids and the people.
- `brook3d.ts`: draws it, its own lazy district (`LAZY_DISTRICTS` id `brook`), sites along the brook, so the boot's
  size and the south's chunk (`south3d.ts`, near its budget) don't change.

## Phase 5: checks

Typecheck, lint, the tests (and `test:wide`), the build and its budget, the smoke run, before and after shots
(`docs/blend-shots/brook-before/`, `brook-after/`), the guide (`docs/guide/endswood.md`), `docs/plans.md`, then a PR
for the owner to merge.

## Built (2026-12-10)

All five phases in one go, waiting on the owner's sign-off. What changed from the plan while building:

- The bank path runs along the **south** bank too, from the stepping stones east to the rec's west end, and the
  field trees keep off both paths (`BROOK_WALK` and `WATERSIDE` in `south.ts`, kept in `landuse.ts` with `since`, so
  the trees elsewhere don't move).
- The bridge's faces sit where the water stops short of the road's bank, not under the parapets, filled back to the
  bank so they read as one with the bridge.
- The checks: typecheck, lint, `npm test` and `npm run test:wide` (3014 pass each), the build and its budget (the
  boot and the south's chunk unchanged or smaller; `brook3d` about 15 KB), smoke, and the shots on the full and phone
  tiers (`docs/blend-shots/brook-before/`, `brook-after/`).

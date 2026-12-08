# The bungalow quarter done up (a plan)

The owner's ask (2026-12-08): "Bungalow quarter: do up the bungalows' streets: drives, porches, gardens, a bit of
life."

## The owner's answers (2026-12-08)

| Question | Answer |
| --- | --- |
| Which houses | The 16 bungalows west of Degen's compound in Endswood (`council.ts` `BUNGALOWS`, laid in rows by `layBungalows()`, drawn by `council3d.ts`; on Gate Lane, Poppy Gardens, Thorn, Bramble Lane, the close off it and the field road) |
| What | The drives, the porches, the front and back gardens, and a bit of life |
| How | Ready, all phases in one go |

Nothing that exists moves: every bungalow, garage, door, drive, path, wall, fence, gate, patio, shed, line and tree
stays where it was laid (`council.ts`, `villageplots.ts`). Made-up and wordless: no numbers on the doors, no names.
The fine detail is near only, with less of it on phones, in plain `toon()` colours (one draw with the paint). Nothing
flush (keep faces 5 mm apart). Ground colours come from `palette.ts`. The drawing stays in the council estate's lazy
chunk (`council3d.ts`), so the boot's size doesn't change.

## What's there now (the survey)

- **The house** (council3d.ts `BUNG_PIECES`): a hipped roof, a chimney and two pots, the fascia, downpipes, framed
  windows with sills, a porch canopy on two posts, a step, the garage's ribbed door, and two bins by the house's
  corner. The front door is plain in its paint. The windows are flat glass, lit or dark, with no curtains.
- **The front:** a lawn 2.4 deep, a plain drive 2.4 wide to the garage, and a path to the door. A low brick wall runs
  along the front (villageplots.ts), with pillars at the drive's and path's gaps. A dropped kerb sits at the
  pavement. No caravans are left on the drives (`caravan` is false on all 16).
- **The back:** a fenced garden 7.5 deep, with a patio, a shed, a rotary line, a fruit tree, and a side gate from the
  garage's corner.
- **No life:** nobody is about in the quarter.
- **No cars:** a car won't fit on a drive. It is 2.4 long from the garage to the pavement, and a car is about 4.2,
  so a parked car would stand on the pavement.

## Phase 1: the build (council3d.ts `BUNG_PIECES`)

- **The walls:** a dark brick plinth course round the house's and the garage's foot, broken at the doors, and a
  soldier course (a band of upright brick) over each front window.
- **The roof:** ridge and hip tiles, an oversailing cap to the chimney, and a hopper at the head of each downpipe.
- **The front door:** two raised panels in its own paint and a glazed light beside it, lit with the hall at night.
  A brass letterbox and handle.
- **The porch:** its canopy gets a lead edge. A coach lamp on the wall beside the door, lit at night (small and warm,
  nothing that washes out).
- **The garage door:** a handle, and a dark weather strip at its foot.

## Phase 2: the front gardens and drives (`bungalowdress.ts`, new, DOM-free)

Each bungalow's dress is seeded by its id (`bungalow-3`), so every home is its own:

- **The drive:** concrete (as now), tarmac, block paving, or two concrete strips with grass between. It is the same
  width and in the same place as now.
- **The front garden:** one of four.
  - A lawn with a planted border under the front window.
  - A rockery: stones and small shrubs on the lawn.
  - Gravel with a few shrubs.
  - Paved, with pots.
- **A feature in some gardens:** a small tree or a clipped conifer in a corner, or a bird bath on the lawn.

Each feature keeps off the drive, the path, the wall and its gaps, and stays a step from the door.

Solid (`BUNG_SOLIDS`, joined as the estate's chunk loads): the bird baths, the trees' trunks and the conifers. The
drive, the path, the door and the pavement stay clear (tested: every front door reached from the pavement, and every
side gate from the drive).

## Phase 3: the lived-in look

- **The windows:** curtains half drawn (the terraces' and semis' six colours), nets, or blinds.
- **By the door:** a mat, and pots either side on some. A hanging basket from the porch's canopy on about half.
  Milk bottles on the step now and then.
- **Out front:** a garden gnome in the border or the rockery here and there, and a satellite dish on the garage's
  roof or the chimney on a few.
- **The bins:** they stay where they are.

## Phase 4: the back

On the patio and in the garden as `villageplots.ts` laid them; the patio, shed, line and tree are kept.

- **On the patio:** a bench facing the garden or a small table and two chairs, and a barbecue on some.
- **In the garden:** a greenhouse where there's room clear of the shed, the line and the tree, a bird feeder on a
  pole, and washing on the rotary line some days (the yards' colours).

## Phase 5: a bit of life

Through the crowd's spare slots, as the shops' do-up did (`addPeople()`), by day only, fewer on phones:

- **Idle:** someone in the front garden looking over the border, someone on the back bench, and two neighbours
  chatting over the front wall.
- **A walker:** someone walking home up a drive to the front door, going in a while, and back out along the pavement.

They stand on the land and out of every solid.

## Phase 6: the review

Before and after shots (`scripts/shots.mjs`): a street of bungalows, a front close up, a drive, a back garden and the
quarter from above, on desktop and phone, by day and night. Then:

- typecheck, lint, the tests in both worlds;
- the build and its budget;
- the smoke run;
- the guide (`docs/guide/endswood.md`, `docs/guide/tests.md`) and `docs/plans.md` brought up to date;
- a PR for the owner to merge.

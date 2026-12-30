# The car models plan: high-detail cars, made in Meshy

The owner's call (2026-12-30): "improve the cars to make them super high
detail. same cartoon style textures". Build one phase at a time with the
owner's sign-off; keep this file and its row in `docs/plans.md` up to date.

## The owner's answers (2026-12-30)

- **New Meshy 3D models** for the bodies, as Degen's was made
  (`docs/model-plan.md`), over re-sculpting them in code or only rounding
  off what's there.
- **One car first**, taken all the way; the owner judges the look before any
  other car is touched. It was to be the Street GT; the owner then uploaded
  a supercar mesh of their own (Meshy, from a picture), so it's the
  **Hyper Comet** (`super`).
- **Clean flat cartoon**: flat paint in any colour, flat dark trim, silver
  rims, crisp lamps; not the mesh's own carbon texture.

## What's wrong with them now

Seen close up (about 5,500 triangles a car): tyres and rims of 12 to 14
sides, stick spokes, angular arches, slab bumpers, flat box lamps, a plain
barred grille, gaps where the screen meets the wings.

## What stays

- Flat cartoon shading on the city's toon material, no ink outlines and no
  black panel lines (the owner's calls, `docs/guide/vehicles.md`).
- `carspec.ts`'s numbers: length, width, axles, wheel size, seat, doors.
  The model is fitted to them, so driving, collisions, parking, the seats
  and the springs don't change.
- The doors that open, the inside, the see-through glass, the lamps that
  light, any paint colour, and the garage's wheels, kit, livery and glow.
- Made-up design only: no real make's shape, badge or lettering.
- The code-built car is what shows until the model is in, and if it fails
  to load.

## Phase 1: the Hyper Comet (built 2026-12-30, put live on the owner's word the same day)

1. **The converter**, `scripts/car-model.mjs`: the upload (3.9 million
   triangles, one piece, its cabin moulded in) to
   `src/assets/models/hyper-comet.glb` (about 180 KB). It takes the right
   half (the game mirrors it), cuts the wheel off, lays glass over the
   openings, drops the mesh's own cabin and all that can't be seen from
   outside, cuts the door and the wing on their lines, tells paint from
   trim by the texture's red, draws the tail lamps and a round tyre, and
   brings it down. The upload isn't in the repo; run it again with
   `node --max-old-space-size=9000 scripts/car-model.mjs <mesh.fbx> <colour.png>`.
2. **The game's side**, `carmesh.ts` (in the cars' fine-detail chunk; the
   file is fetched when the first Hyper Comet of yours is fitted out): puts
   the shapes on the meshes carcabin.ts already made, so the paint,
   liveries, lamps, doors, springs and seat work as they did.
3. **About 52,000 triangles** with its wheels, against the 40,000 planned:
   the wheels' spokes and the trim take it. Only your own car has it.
4. **Its numbers**: the seat is further forward, lower and nearer the
   middle, the door's seams on the mesh's shut lines (`carinside.ts`,
   `carspec.ts`), stock rims silver, not yellow; the kit's splitter, skirts
   and door number moved to its real nose, sills and door (carlook.ts
   `MADE`). Its size, handling and price are as they were.
5. The mesh's badge isn't carried over (the colours are flat).
6. **Found on the way**: your own car's indicators never lit, on any model
   (carcabin.ts took their lenses for wheels). Fixed for all of them.

**Checked:** in the studio and in the city: doors, seat, driver's view,
lamps and indicators, every spoiler and livery, the splitters, skirts and
diffuser, day and night, a phone's size (about 0.8 to 0.9 million triangles
in view, this car's 50,000 of them). `?bench` hasn't been run: this
container has no graphics card to time it on.

**Still the code-built car:** the traffic's and the parked ones (Phase 2),
and yours until the file's in. **Off on this car:** the wipers (its
windscreen's curved; theirs are straight).

## Phase 2: the rest (only after the owner's OK on Phase 1)

The Hyper Comets in the traffic (about 8,000 triangles), then the other
seventeen cars, a few at a time: the ones you can own first, then the
traffic's. The traffic keeps its two draw calls a model.

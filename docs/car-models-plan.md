# The car models plan: high-detail cars, made in Meshy

The owner's call (2026-12-30): "improve the cars to make them super high
detail. same cartoon style textures". Build one phase at a time with the
owner's sign-off; keep this file and its row in `docs/plans.md` up to date.

## The owner's answers (2026-12-30)

- **New Meshy 3D models** for the bodies, as Degen's was made
  (`docs/model-plan.md`), over re-sculpting them in code or only rounding
  off what's there.
- **One car first**: the Street GT (`coupe`), taken all the way; the owner
  judges the look before any other car is touched.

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

## Phase 1: the Street GT

1. **References**: a clean picture of the car on white from the current
   model, redrawn with the detail wanted (round moulded arches and bumpers,
   real lamp units, a mesh grille, sculpted sills, vents, a diffuser), flat
   cartoon colours, no lettering.
2. **The model**: the body from the pictures; one wheel made apart, so all
   four turn and steer. Brought down to about 40,000 triangles with the
   wheels for your own car, and about 8,000 for the traffic's.
3. **Cut into its parts**: body, two doors, glass, lamps, wheels, each on
   its joint from `carspec.ts` and `carinside.ts`.
4. **Any colour**: one map (red the shade, green what isn't paint), as
   Degen's cap and suit have, so the paint and liveries still work.
5. **In the game**: its own file, fetched after the city is up, read by
   `glb.ts`; your own car and the garage's first.
6. **Checked**: doors, seat, wheel, springs, every kit part and livery,
   day and night, the phone tier, `?bench` before and after, the budgets,
   the tests. Then the owner's look.

**Open risk:** the garage's kit (spoilers, splitters, flares) is built on
the code body's outline. Each piece is refitted to the new body, and any
that can't be is reported to the owner, not dropped.

## Phase 2: the rest (only after the owner's OK on Phase 1)

The other seventeen, a few at a time: the ones you can own first, then the
traffic's. The traffic keeps its two draw calls a model.

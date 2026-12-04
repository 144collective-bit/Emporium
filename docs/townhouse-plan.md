# Aldwyn's Green's terraces in detail (a plan)

> **Signed off (2026-12-02):** the owner's call to merge it, every phase built.

The owner's ask (2026-12-02): "Run a set of improvements across the town houses. Much higher detail in the build,
garden walls, fences, lived in look."

## The owner's answers (2026-12-02)

| Question | Answer |
| --- | --- |
| Which houses | Aldwyn's Green's terraces (`southterraces.ts`, drawn by `village3d.ts`: about 230 red-brick terraced houses round St Aldwyn's) |
| What | All four: the build, the walls and fences, the lived-in look, the front gardens |
| Solid | The yards' walls and fences solid, the gates open (as the bungalows' gardens, `docs/village-plan.md`) |
| How | Ready, all phases in one go |

Nothing that exists moves (every house, yard, alley and ginnel where it was laid); made-up and wordless (no numbers on
the doors, no names); the fine detail near only and less of it on phones, in plain `toon()` colours (one draw with the
paint); nothing flush (5 mm apart).

## Phase 1: the build (village3d.ts `PIECES`)

- Brick detail: a dark plinth course at the foot, a string course at the first floor, stone lintels over the windows
  and the door, quoins up the row's end walls.
- The door recessed in a stone surround with a step, its panels, a letterbox and a knocker; the fanlight kept.
- The roof: ridge tiles, the chimney's oversailing cap and its flashing, a hopper at the head of each downpipe.

## Phase 2: the walls and fences (`terracedress.ts`, southgardens.ts, village3d.ts)

- The front: each house's low wall in one of three ways (plain coped brick, brick with iron railings, brick with a
  hedge behind), gate piers at its gate and the gate swung open against the wall.
- The yards: the party lines a mix of old brick walls and timber panels; the back wall onto the alley a little
  higher, with a timber yard gate onto the alley.
- Solid (`YARD_SOLIDS`, joined as the village's chunk loads): the yards' walls and fences; the front gates, the yard
  gates, the alleys and the ginnels open.

## Phase 3: the lived-in look

- Windows: curtains half drawn in a few colours, nets in the bay on some, blinds on others; a window box here and
  there.
- Out front: pots by the door, a hanging basket, a doormat, a bike against the wall now and then, a satellite dish on
  a few (the bins went to the yards: the front yards are too shallow, the bay fills most of one).
- The yards: a washing line across some, a bird feeder, bins by the yard gate.

## Phase 4: the front gardens

Each front yard its own: paved (as now), gravel, a scrap of lawn, or a planted border.

## Built (2026-12-02, all phases in one go)

- **Phase 1** (village3d.ts `PIECES`): `plinthCourse`, `stone` (the string course front and back, the lintels, the
  door's pilasters, head and step), `quoinL` / `quoinR` (a row's end walls), `ridge`, the chimney's oversailing cap,
  the door's four panels, `brass` (letterbox, knocker), the downpipes' hoppers. The courses, stone, quoins and ridge at
  every distance; the brass, the pots and the dressing near only and not on phones. A flashing round the chimney was
  tried and left out (flat, it floated off the pitched roof).
- **Phases 2 to 4** (`terracedress.ts`, DOM-free, tested in `tests/terracedress.test.ts`; drawn by village3d.ts
  `drawHouses()` and `drawGround()`): each house's `Dress`, seeded by its id; the front wall plain, railed or hedged
  with brick gate piers and the iron gate open; the yard's party line brick or timber; a timber yard gate onto the
  alley, open, away from the shed (`backRuns()`); bins by it, a washing line with things pegged out, a bird feeder;
  curtains in six colours, nets or blinds, a window box, a hanging basket, a dish, pots, a mat, a bike; the front yard
  paved, gravel, lawn or a planted border with a paved path to the door.
- **Solid** (`YARD_SOLIDS`, joined by village3d.ts `register()`): the party lines and back walls; never across an
  alley or a ginnel (`onWay()`: where two rows meet at a bend, one's yard reaches over the other's alley); tested that
  every alley and every yard gate is still reached on foot from the street.
- Nothing laid moved; the boot unchanged (bootJs 770.1 KB, as main's); everything in plain colours (no new draws).

## Phase 5: the review (shots taken)

Before and after by day at a front door, the yards from the alley and along a street; the terraces from the air; a
door at night; the street on the phone tier: `docs/townhouse-shots/` (full size in `shots/after-t`, not kept in git).

## The phone tier and night in full (shot, 2026-12-03)

The same views (a street, a front door, the yards from above, from the air) on the phone tier by day and night and on
the desktop at night: `docs/townhouse-shots/phone-*.webp` and `night-*.webp` (full size in
`shots/terraces-phone-night`, not kept in git). On the phone the courses, quoins, lintels and walls stand and the small
dressing is left off, as planned; at night the windows light the rows, the lamps the streets and St Aldwyn's windows
its churchyard, and nothing washes out. Nothing to fix.

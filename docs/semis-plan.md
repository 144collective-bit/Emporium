# The council semis in detail (a plan)

The owner's ask (2026-12-04): "Council semis in detail: give the semis round the compound the treatment the terraces
just had (brickwork, doors, a lived-in look, front gardens)."

## The owner's answers (2026-12-04)

| Question | Answer |
| --- | --- |
| Which houses | The council semis round Degen's compound in Endswood (`council.ts` `SEMIS`, drawn by `council3d.ts`: 13 pairs, 26 homes on Fennel Close and its corner) |
| What | All four: the build, the front gardens, the lived-in look, the side and back |
| Solid | The front boundaries solid, the gates open (as the terraces' yards, `docs/townhouse-plan.md`) |
| How | Ready, all phases in one go |

Nothing that exists moves (every pair, door, garden, fence and side gate where it was laid: `villageplots.ts`);
made-up and wordless (no numbers on the doors, no names); the fine detail near only and less of it on phones, in plain
`toon()` colours (one draw with the paint); nothing flush (5 mm apart). Its drawing stays in the village's lazy chunk
(the boot's size unchanged).

## Phase 1: the build (council3d.ts `SEMI_PIECES`)

- A dark plinth course round the foot (front, back and end walls, broken at the doors), concrete lintels over every
  window and door front and back.
- The doors: a concrete step, two raised panels in the door's paint and a glazed top light (lit with the hall at
  night), a letterbox and a handle in brass.
- The roof: ridge and hip tiles, the shared chimney's oversailing cap and its four pots, a hopper at the head of each
  downpipe.

## Phase 2: the front gardens (`semidress.ts`, new, DOM-free)

Each half its own, seeded by its home's id (`semi-3-a`): its boundary a clipped privet hedge (as now), a low coped
brick wall or a low timber picket fence, the wall and the fence with piers or posts at the gate and the gate open into
the garden (the hedge just gapped at its path); its garden lawn,
paved, gravel or a planted border, the path to the door in each. The gap between two pairs stays open (the side
passages to the side gates).

Solid (`FRONT_SOLIDS`, joined as the village's chunk loads): the boundaries, a chain of small boxes; the gates open,
the sidewalk and the side passages clear (tested: every front door reached from the sidewalk).

## Phase 3: the lived-in look

- Windows: curtains half drawn (the terraces' six colours), nets or blinds; a window box under some bedroom windows.
- Out front: pots by the door, a hanging basket where there's no porch, a mat, a bike against the boundary now and
  then, a satellite dish high on the end wall on a few, the wheelie bins in the front garden under the window.
  (Built: the bike leans on the house under the front window, clear of the path.)

## Phase 4: the side and back

- A concrete step at each back door, a small canopy over it on some.
- In the back garden (as `villageplots.ts` laid it: the patio, shed, line and trees kept): a bench on some patios, a
  bird feeder on a pole.

## Phase 5: the review

Before and after shots (`scripts/shots.mjs`: the semis' backs, the fronts from the street, a door up close; desktop
and phone, day and night), typecheck, lint, the tests (both worlds), the build and its budget; the guide
(`docs/guide/endswood.md`) and `docs/plans.md` brought up to date; a PR for the owner to merge.

## Built (2026-12-04)

All five phases in one go, as the owner picked:

- **The build** (`council3d.ts` `semiDetail()`): a dark brick plinth course broken at the doors, lintels over every
  window, a concrete step at each door front and back, ridge and hip tiles, the chimney's cap and four pots, the
  gutters' hoppers, the doors' two raised panels in their own paint, a glazed light over each (lit with the hall), a
  brass letterbox and handle.
- **The front gardens** (`semidress.ts`, new, DOM-free): across the 26 halves, 13 hedges, 6 walls and 7 pickets; 11
  lawns, 8 borders, 4 paved and 3 gravel. Solid as `FRONT_SOLIDS` (796 small boxes), joined as the village's chunk
  loads; the gates open, the doors, sidewalk, side passages and footpaths clear (`tests/semidress.test.ts`).
- **The lived-in look**: curtains (12), nets (6) and blinds (8), window boxes, pots, hanging baskets only where
  there's no porch, mats, the bins, bikes and satellite dishes.
- **The side and back**: canopies over some back doors, benches on some patios facing the house, bird feeders, each
  clear of its own shed, line and trees.
- **On phones** (`low`): the build's tiles, plinth, lintels, steps and cap and every boundary kept (a picket a plain
  board), the fine detail (pots, panels, brass, curtains, bins and the rest) left off.
- **The review**: before and after shots in `docs/blend-shots/semis-before/` and `semis-after/`; typecheck, lint,
  the tests in both worlds, the build and its budget all pass; the semis' code only in the village's lazy chunk.

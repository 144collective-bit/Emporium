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
brick wall or a low timber picket fence, with piers at its gate and the gate open into the garden; its garden lawn,
paved, gravel or a planted border, the path to the door in each. The gap between two pairs stays open (the side
passages to the side gates).

Solid (`FRONT_SOLIDS`, joined as the village's chunk loads): the boundaries, a chain of small boxes; the gates open,
the sidewalk and the side passages clear (tested: every front door reached from the sidewalk).

## Phase 3: the lived-in look

- Windows: curtains half drawn (the terraces' six colours), nets or blinds; a window box under some bedroom windows.
- Out front: pots by the door, a hanging basket where there's no porch, a mat, a bike against the boundary now and
  then, a satellite dish high on the end wall on a few, the wheelie bins in the front garden under the window.

## Phase 4: the side and back

- A concrete step at each back door, a small canopy over it on some.
- In the back garden (as `villageplots.ts` laid it: the patio, shed, line and trees kept): a bench on some patios, a
  bird feeder on a pole.

## Phase 5: the review

Before and after shots (`scripts/shots.mjs`: the semis' backs, the fronts from the street, a door up close; desktop
and phone, day and night), typecheck, lint, the tests (both worlds), the build and its budget; the guide
(`docs/guide/endswood.md`) and `docs/plans.md` brought up to date; a PR for the owner to merge.

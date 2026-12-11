# Aldwyn's Green's green (a plan)

The village is named for a green it never had: the owner asked for one (2026-12-11, "Village green"), on the open
corner lawn among the bungalows they picked from the survey's three (the corner by the bungalows, the back land behind
the terraces, the field by the brook).

## The owner's answers

| Question | Answer |
|---|---|
| Next after the brook | The village green, all phases in one go, then a PR |
| Where | The corner lawn by the bungalows, where Thorn Street, Church Road and Gate Lane meet |

## The survey

- The patch is the unowned tip of block `south-b11`: no garden's, no building's, nothing drawn on it but the
  block's grass. About 150 m², a triangle with its corners cut: bungalow 0's side fence along its north-east,
  bungalow 7's (and its front wall's end) along its north-west, Thorn Street along its south-west, Church Road along
  its south-east and Gate Lane at its east corner. Its widest circle is about 8 across, centred near
  (-245.2, 440.2).
- No pond fits (the survey's idea): there's room for a cross, benches round it and paths in, not water too. The brook
  is a short walk south for that.
- Bunting stays up day and night, as a green's does between fêtes (it isn't lit).

## Phase 1: the ground

- **The lawn mown in stripes**, a little lighter than the block's grass, inside the green's edge.
- **Gravel paths** in from the south tip (Thorn Street and Church Road's corner) and from Gate Lane's side, to a
  gravel ring round the cross.
- **White posts** along the three roads' edges, a stride apart, gaps where the paths come in (a green's posts: for
  cars, not walkers).

## Phase 2: the cross and the seats

- **A stone cross** in the middle, with no words or numbers: three square steps, a tapering shaft and a small cross
  head, about 3.4 tall (well under `EMPORIUM_ROOF`). A ring of flowers in a bed round its lowest step.
- **Three benches** round it facing in, on the gravel's outside, their backs to the roads and the fences; a bin by
  one. Degen can sit on them (`BENCHES` in `pedestrians.ts`).
- **A tree** in the north corner, its trunk solid; the cross's steps solid.

## Phase 3: bunting and life

- **Bunting** from the tree and two white poles (at the south tip and Gate Lane's corner) to the cross's head, little
  triangle flags in the city's colours.
- **By day**, two people sat on the benches (the crowd's `sit` act, phones one), and a walker along the paths.

## How it's built

- `greendress.ts` (DOM-free, on `DOM_FREE`, tested in `tests/greendress.test.ts`): the green's outline
  (`GREEN_RING`, written out and checked against the plots), every piece's place, the solids, the benches and the
  people.
- `green3d.ts`: draws it, its own lazy district (`LAZY_DISTRICTS` id `green`, `GREEN_LAND`): one site, on the rolling
  ground and lifted with it; the flowers near only.

## Phase 4: checks

Typecheck, lint, the tests (and `test:wide`), the build and its budget, the smoke run, before and after shots
(`docs/blend-shots/green-before/`, `green-after/`), the guide (`docs/guide/endswood.md`), `docs/plans.md`, then a PR
for the owner to merge.

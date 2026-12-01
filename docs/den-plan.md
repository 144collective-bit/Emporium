# The degen dungeon, and the house upgraded (the owner's call, 2026-11-29)

After the interior's polish round (`docs/interior-plan.md`) the owner picked the bigger upgrade: "make the den more
of a traditional basement with anime and crypto posters on the wall, a cpu bay that looks realistic and cypherpunk
in design. lose the neon and add mood lighting to make it a degen dungeon reminiscent of the cypherpunk degen culture.
gritty and functional", and the stair showpiece, light and mood, sitting and using things, the den re-laid.

The owner's answers:

| Question | Answer |
|---|---|
| Walls and floor | Dark painted walls covered in posters and project work boards; carpet |
| The CPU bay | A caged corner: two open racks behind steel mesh in the south-west corner, cable runs to the desk, small lights |
| The bar | Removed; a hardware bench in its place (a scarred workbench, a soldering station, a magnifier lamp, open drives, hardware wallets in a tray, a pegboard of tools and cables) |
| The order | The den, the stairs, the light, then using things; each phase signed off before the next |

Everything stays made-up (the content guardrails): the posters are original art in the anime and crypto styles,
**no words, numbers, tickers, coin names, logos, real characters or real coins**; the boards' cards are scribble
lines and coloured notes, no writing. Nothing threatening.

## Phases

1. **The den as a degen dungeon.** *Built, signed off by the owner (2026-11-29), live.* homerooms.ts `BASEMENT` re-laid: the bar, its
   shelf, its stools and the plant gone; **the CPU cage** in the south-west corner (`cage`: steel mesh along its north
   and east sides, the way in at its north-east corner; two open racks against the west wall inside, `rack`), **the
   hardware bench** along the east wall south of the den's steps' foot (`bench`) with its stool (`stool`), the old
   fridge kept in the south-east corner. The rest where it was (the telly, the vault, the sofa, the table, the
   beanbag, the arcade, the trading desk, the chair, the tower), done over grittier. home3d.ts `basement()` and
   `denFurnish()`: dark painted walls, a carpet (worn, a stain or two), a low dark ceiling with joists, a duct and a
   cable tray from the cage to the desk; **no neon** (the LED strips round the ceiling, his neon mark, the telly's
   glow, the tower's, the fridge's, the chair's strip, the den's steps' cyan strip all gone); **mood light**: bare
   bulbs on flex, a desk lamp, the bench's magnifier lamp, the screens' glow, the racks' small lights. **The posters
   and boards** (`denPosters()`): one baked atlas of made-up art on one mesh, shown only while the camera is down in
   the den (as `denCharts()`), so the house's draw calls elsewhere don't change. Shots: `docs/interior-shots/den-1.webp`.
2. **The stair showpiece.** Floating walnut treads, a glass balustrade with a brass rail, soft light under each tread;
   the den's steps in the den's new look.
   *Built, signed off by the owner (2026-12-01), live.* home3d.ts `stair()`: the treads thick walnut (`TREAD`),
   housed in the east wall and the spine with no risers, a soft warm strip under each nosing (near only) and its
   pool on the tread below (`homeGlow()`'s mesh, no new draw call); the
   landings' edges as thick. `glassRail()`: panes of glass (`STAIR_GLASS`, see-through, one material, near only)
   standing in a brass shoe with brass clamps and a glint, a brass rail along their top: along the room's side of
   the half landing and the second flight, over the drop on its spine side, and round the gallery upstairs
   (`upStair()`); the black newels and balusters gone; the east wall's handrail brass on brass brackets. The den's
   steps (`denSteps()`) in the den's look: dark steel treads (`DEN_TREAD`) with worn grey nosings, a galvanised pipe
   handrail on wall plates (`DEN_PIPE`), a bare bulb on a short flex over the turn. Nothing moved: the treads' tops,
   the rails and the walk are where they were. Shots: `docs/interior-shots/den-2-stair.png`.
3. **Light and mood through the house.** Warm lamp pools, coves round the ceilings, lower light at night.
   *Built, waiting for the owner's sign-off (2026-12-01):* all in `homeGlow()`'s one additive mesh (no new draw call),
   seen from the basement's top up to the upstairs ceiling. Upstairs: the five ceiling lights' halos and floor pools,
   the bedroom's wall lights up the green wall and on the bedsides, the desk lamp's pool, the vanity mirror lit from
   behind, the picture over the bed washed. The coves: a warm wash on every outer wall's face just in front of the
   cornice, brightest at the ceiling and fading down (`cove()`, `POOL_COVE`), both floors, 0.4 m apart; the phone tier
   drops them with the other small pools. At night the house's painted surfaces sit lower (`NIGHT` 0.8 → 0.66) so the
   lamps and coves carry the rooms. Shots: `docs/interior-shots/den-3-light.png` (the lounge by day, then the lounge,
   kitchen, bedroom, office and landing at night).
4. **Sitting and using things.** Sit on the chairs, stools, the bed and the armchair; the tellies on; lamps switched.

Each with the owner's sign-off.

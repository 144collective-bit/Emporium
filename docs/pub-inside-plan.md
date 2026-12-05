# The Brook & Lantern walked in (a plan)

The owner's ask (2026-12-05), after the pub's pass at street level (`docs/pub-plan.md`): the pub's inside next, a
place you walk into. Before it, the pub was one solid block; through its front windows you saw a lit backdrop with
the bar's and drinkers' silhouettes (`pubInside()`), and its three doors were shut.

## The owner's answers (2026-12-05)

| Question | Answer |
|---|---|
| What the inside has | The bar and back bar, booths and tables, darts and pool, the fireplace and a snug (all four) |
| Darts and pool | For looks only: the room first; playing them can be its own plan later |
| Life | The barman and regulars, sitting down, ordering a drink (all three) |
| How | Ready, all phases: plan, before shots, build every phase in one go, test, after shots, a PR to merge |

Its layout is in two new DOM-free files on `DOM_FREE`, tested in `tests/pubroom.test.ts`. `pubroom.ts` is in the
boot, so it's kept to the room, its seats, who's in and the bar's prompt. `pubfurniture.ts` holds the rest of the
furniture, in the village's chunk. The room is drawn by `pubinside3d.ts` (new, in the village's chunk). The furniture's solids are
`PUB_ROOM_SOLIDS` in `pubdress.ts`, and the walls are `pubWalls()` in `highroad.ts`. Positions are in the pub's frame,
as in `pubdress.ts`.

## Phase 1: the shell opened

The pub's ground floor is hollow. Its walls stand round the room, and its front, side and back doors are open (the
leaves swing inside). The floor over it starts at the ceiling, 1.32 over its base. Its solids are its walls in fine
strips (`pubWalls()`, `PUB_SHELL`, `PUB_DOORS`) rather than one block. The walk camera stays under the ceiling
(`PUB_CAMERA`, only near the pub) and levels out as it does in Degen's house. Inside, the door's "Enter" prompt
isn't shown. The fake glow behind the windows goes: the front windows' upper panes open on to the real room, and the
etched half is seen from both sides.

## Phase 2: the room

- **Surfaces:**
  - a boarded floor, with the snug carpeted
  - dark panelling to the dado rail and warm ochre above it (the snug in deep red)
  - a cream ceiling crossed by dark beams
- **The bar:**
  - a mahogany counter along the room's back half, with its return to the back bar at its west end
  - a brass foot rail, three pairs of pumps and pint glasses
  - the back bar's shelves of bottles, the optics and the mirror
- **Seating:**
  - four oxblood booths under the front windows
  - two round tables with stools
- **Games (for looks):**
  - the pool table under its long green lamp, with a cue and balls
  - the dartboard in its open cabinet on the Bell Street wall, over the oche's brass strip, with a chalkboard of
    wordless scribbles beside it
- **The fire:**
  - the fire in its brick breast on the west wall: coals and small flames, a brass fender, the fire irons
  - the mantel, with a picture and two candlesticks
  - the settle facing it, and two leather armchairs either side of the hearth
- **Round the room:**
  - the jukebox
  - the snug through an arch at the back: its partition, bench, table and stools
  - wall lamps, pendants over the bar
  - framed pictures of made-up scenes (sky, hills, fields; no words)
  - the side and back windows seen from inside
- **Lighting:** lit from inside as Degen's house is: the shared neon paint, three shades a box, no shadows. Only the
  flames and the small bulbs are bright. The big pieces are drawn at every distance, the small ones near only, and
  phones leave out the finest.

## Phase 3: who's in, sitting, a round

- **Who's in** (`PUB_PEOPLE`, pushed into the boot's crowd as the south's people are, since the chunks' spare slots
  are already full; on phones, every other one):
  - the barman behind the bar by where you order
  - two regulars on bar stools and two in a booth
  - one on the settle by the fire
  - one at the oche, facing the board
  - one watching the pool table
- **Sitting** (`PUB_SEATS`, `pubSeatNear()`, read by walk.ts as his house's seats are):
  - the seats: the bar's free stools, the booths' benches, the settle, the armchairs, the round tables' stools, and
    the snug's bench and stools
  - each is stood up off to a spot clear of it
  - a seat a regular is on isn't his
- **A round** (`pubround.ts`, loaded when he first orders):
  - the bar's prompt is "Bar · Order a drink", at the counter's end (`BAR_SPOT`), clear of the stools' "Sit"
  - a round costs 300 Dorras (a game price), booked in the Vault's ledger as Drinks
  - it's gated as the pub is (`live.place('brook')`), with a toast and a cheer
  - nothing is carried away; in free play it's on the house

## Phase 4: the review

Before and after shots:

- outside (from across the road, the door)
- inside (the room from the door, the bar, the fire and the snug, darts and pool)
- desktop and phone, day and night

Then typecheck, lint, the tests in both worlds, the build and its budget, and the smoke run. Bring the guide
(`docs/guide/endswood.md`, `docs/guide/tests.md`) and `docs/plans.md` up to date, then open a PR for the owner to
merge.

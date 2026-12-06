# The Brook & Lantern's darts and pool played (a plan)

The owner's ask (2026-12-05), after the pub was walked in (`docs/pub-inside-plan.md`): its pool table and dartboard
were for looks only; now they're played.

## The owner's answers (2026-12-05)

| Question | Answer |
|---|---|
| Games | All four: 8-ball, 9-ball, 501, round the clock |
| Opponent | The regulars: the one at the oche and the one watching pool play him |
| Rewards | XP only, as the Emporium's arcade |
| How | Ready, all phases: plan, before shots, build every phase in one go, test, after shots, a PR to merge |

The games are the Emporium's (`docs/guide/emporium.md`, Phase 8): the rules arcade-pool.ts (`rules8`, `rules9`) and
arcade-darts.ts (`rules501`, `rulesClock`), played through the arcade screen (arcade-ui.ts) on the arcade card, so a
best, the XP and the day's challenge are the same wherever he plays them. Only where they're played and who he plays
are the pub's.

## Phase 1: the pub's spots

- **Layout:** `pubgames.ts` (new, DOM-free, on `DOM_FREE`, tested), in the village's chunk (it's loaded before he
  can reach the pub, and keeps the boot light). It holds:
  - the table's and the board's frames in the pub's: the rules' table on the pub's felt (`PUB_TABLE_K` to the unit),
    and the rules' board on the pub's (`PUB_BOARD_R`, the same share of the board as the Emporium's)
  - where he stands to play each game, and the camera's views (lower and closer than the Emporium's: the pub's room is
    smaller and its ceiling low)
  - where the opponent stands while a game's on
- **Prompts:** four, `PUB_GAMES` in pubgames.ts, put in the boot's `PUB_PLACES` (pubroom.ts) with the bar's when the
  village's chunk comes in (village3d.ts):
  - "Pool · 8-ball" at the table's west end, "Pool · 9-ball" at its east end
  - "Darts · 501" at the oche, "Darts · Round the clock" by the chalkboard
  - index.ts opens them through the Emporium's arcade handler as `arcade:<game>@pub`, gated as the pub is
    (`live.place('brook')`)
- **The arcade screen** opens a game at a spot of its own (arcade-ui.ts `ArcadeSpot`: its stand, its view, its
  drawing), as well as at the Emporium's numbered spots: for `@pub`, the one pubroom.ts `PUB_PLAY.spot` makes (set by
  village3d.ts to pubgames3d.ts `pubSpot()`).

## Phase 2: drawn

- **Shared pieces:** the moving pieces (the balls, the cue and its guide, the darts, the sight) and the board's face
  move out of poolhall3d.ts into `tablegame3d.ts`, shared by the Emporium and the pub.
- **The pub's pieces:** `pubgames3d.ts` (new, the village's chunk) adds the pub's own pieces to the scene while a game
  is on, at the pub's scale, and takes them away after.
- **The room** (pubinside3d.ts):
  - the dartboard gets the Emporium's face (rings and segments, no numbers)
  - the darts in the board, the balls on the felt and the cue across it go, since a game's pieces show there; the
    table rests empty between games
  - two cues stand in a rack on the Bell Street wall instead

## Phase 3: the regulars play him

- **At the oche:** the regular at the oche steps back beside it while a darts game is on. He's the opponent, and is
  named in the game's line in place of "House" (the rules are the Emporium's).
- **At the table:** the regular watching pool is the opponent there. He stays by its long side, already watching it.
- **How:** pubroom.ts `PUB_PLAY.darts` says a darts game is on. The regulars' `when` (life.ts) swaps the oche's regular for
  the copy stood back. Phones keep every other person, as before.

## Phase 4: the review

Before shots are the inside's after shots (`docs/blend-shots/pubin-after/`). After shots:

- the room with the board and the empty table, desktop and phone, day and night
- a game of each kind in play

Then typecheck, lint, the tests in both worlds, the build and its budget, and the smoke run. Bring the guides
(`docs/guide/endswood.md`, `docs/guide/emporium.md`, `docs/guide/tests.md`) and `docs/plans.md` up to date, then open
a PR for the owner to merge.

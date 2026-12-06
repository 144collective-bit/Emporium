# Room in the boot (a plan)

The owner's ask (2026-12-05), after the pub's games filled the boot's budget to the byte (bootJs 775.0 of 775 KB
gz): free about 15 KB of room in the boot, without raising any budget and without changing what's on screen.

## The owner's answers (2026-12-05)

| Question | Answer |
|---|---|
| Ready | Ready, all phases: survey, plan, build, test, a PR to merge |
| Target | About 15 KB |

## The survey

The boot's modules, measured from a build with source maps: past three.js, the biggest are the wardrobe (about 100 KB
before compression: it dresses Degen and the crowd, so it stays), walk.ts, index.ts, infill.ts, tycoon.ts and world.ts.
The Trenches' sites' builders are the biggest drawing left in the boot that only sites use: projects3d.ts,
commons3d.ts, grit3d.ts and streetwall3d.ts (about 17 KB gz by themselves), and riverside3d.ts and waterfront3d.ts
(about 10 KB more, but the Night Market's drawing, at the boot, shares their pieces).

## Phase 1: The Trenches' sites a district of their own

- **The district:** `trenchsites3d.ts` (new), `trenches` in `LAZY_DISTRICTS` over `TRENCH_RECT`: its `register()` calls
  the four builders, which now only register sites (the towers, lawns, rows, alleys and car parks; the amenities, rec
  block, bays and edges; the yards, barriers, shutters and the el's pillars' bills; the tenements, vacant lots and low
  commercial). The site worker loads it as it loads any district, so `serveSites()` no longer builds them at its start.
- **What stays at the boot:** `trenchplaced.ts` (new), called where the builders were and in their order: the towers'
  door lamps and the trees behind Bottom Street, the bays' and aprons' parked cars, the rec block's lamps, the yards'
  trees, the strip's trees along the highway, and the people (the lawns', the boombox corners', the strip's at work).
  The trees, lamps, cars and people are where and in the order they were.
- **Nothing on screen changes:** the Trenches' towers have no far form, so its sites are only ever drawn within the
  tier's `far`; the district loads at `far` plus `LEAD`, as every district does.

## Phase 2: the riverside and the waterfront (built, 2026-12-06)

Phase 1 freed 20.7 KB (the boot 775.0 to 754.3 KB gz; the game-server build's 755.3). The owner asked for more room
(2026-12-06), so the riverside's and the waterfront's sites went the same way:

- **The shared pieces first:** drawing in world numbers, the walls and flat roofs, the arches and the riverside's sign
  atlas moved out of `riverside3d.ts` to `riversidekit.ts`, at the boot for the Pier House and the pier
  (`waterfront3d.ts`) and the docks' port (`docksport3d.ts`), and shared with the Night Market's own chunk
  (`nightmarket3d.ts`, a district since 2026-12-06).
- **The district:** `riversidesites3d.ts` (`riverside` in districts.ts `LAZY_DISTRICTS`, over all its sites' land and
  4 m round) registers the Wharf, the Refinery, Harbor Stores and the service yards (`riverside3d.ts`), and the
  boardwalk and the old docks (`boardwalk3d.ts`, moved out of `waterfront3d.ts`, which keeps Pier 7 and the Pier House
  and the deck, railings and benches they share).
- **What stays at the boot:** the yards' pools of light and vans, the boardwalk's lamps and its planters' trees
  (`riversideplaced.ts`, `placeRiverside()`), where and in the order they were (checked to the byte, both tiers).

It freed 4.8 KB, less than the 10 KB guessed (the moved drawing is a 5.6 KB chunk, but the data it reads stays at the
boot): on main as it stood (with the Night Market's own district, 2026-12-06) the boot 752.4 to 747.6 KB gz, the
game-server build's 748.2.

## Phase 3: the review

Typecheck, lint, the tests in both worlds, the build and its budget, the game-server build's boot measured, the
smoke run, and The Trenches looked at by day and night, desktop and phone (`docs/blend-shots/bootroom-after/`). Bring
`docs/guide/performance.md` and `docs/guide/trenches.md` up to date, then open a PR for the owner to merge. Phase 2 the
same (`docs/blend-shots/bootroom2-after/`).

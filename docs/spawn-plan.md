# The spawn plan: Degen wakes up at home

The owner's call (2026-11-18): "can we have degen spawning in to his house upon loading. This will then allow time
to load the rest of the needed assets." The owner's answers:

- **Where:** in the living room (home.ts `ROOM`), by the sofa, straight into Walk mode. Single player no longer
  flies in over the City view first; the City / Walk switch still goes out to the City view. The title screen has no
  way straight into the City view: it's to be for the admin only, behind a password, later (the owner's call,
  2026-11-18: not in this plan).
- **What covers the loading:**
  - **The doors wait.** The ways out of the room (the front door, the side door, the stairs up to the terrace, which
    looks out over the Close) read "Getting ready…" until the street outside is built, then as they were. Nothing
    outside is ever seen half-built.
  - **The curtains.** The room's two windows (front, over the sofa; back, over the counter) have curtains drawn
    while the city loads, and they open when it's ready. (The windows are painted panels today, not glass you see
    through, so the curtains are the "ready" sign, not what hides the city.)
  - **The wake-up.** He gets up off the sofa as you arrive: a second or two of cover, and a start that feels like
    his morning.
- **Who:** every player, new ones too. A new player's first walk no longer starts downtown by the Emporium
  (`startsAtHome()` goes).
- **Getting started** gets a new first step at home (the owner's call, 2026-11-18): **Head out**, out of the front
  door; the stall downtown is the second.

**Status:** Phases 1 and 2 built and signed off (2026-11-18), and with 3a merged to `main` (PR #189); 3b, in steps, and 4
are built (2026-12-27, the build loop): the plan is done but for a real phone's timing.

## Today, measured

How start-up runs now (`CityMap.astro` `enter()`, index.ts `bootCity()`): the title screen covers the page while
the whole city boots behind it (`await booted`: the ground, the landmarks, downtown, the outer districts, traffic and
the crowd, the trees and lamps, the sky, every shader compiled, the built textures), and only then can Single player
go in, with the fly-in over the City view. Walk starts at home for a returning player (in the yard,
`HOME_SPAWN`), and Degen's compound is drawn by the south's chunk (`LAZY_DISTRICTS` `south`, `home3d.ts`), which loads
only once he's near it.

Measured on 2026-11-18, headless Chromium on software graphics (slow, so read the numbers against each other, not
as a real phone's), the built textures not baked (painted in the browser), a fresh save:

| Desktop window, 1440 wide (the medium tier: few cores, software graphics) | |
|---|---|
| Page opened to the title screen's "The city is ready" | 15.9 s |
| of which the boot itself (`bootCity()` to its first frame) | 6.3 s (building 4.4, shaders 0.1) |
| so before the boot starts (the page's code fetched and run, the baked data, the fonts) | about 9.6 s |
| Walk pressed (at home) to the south's chunk loaded, the compound drawn | 5.8 s |
| Walk pressed to every site in the city built | not reached in 15 min (1,768 still waiting) |

What it says:

- **Most of the wait is before the boot.** About 9.6 s go on fetching and running the city's code (the DOM-free
  data worked out as modules load, such as the south's street web) before `bootCity()` starts. The house can't hide
  that unless what the room needs is split off from it too: Phase 3 measures it piece by piece.
- **The house is the last thing there today.** A returning player's walk starts at home 5.8 s before the compound
  is drawn. Phase 1 asks for it first.
- **"The street is ready" has to mean near the house**, not the whole city: the whole city's sites take far longer
  than anyone waits in a room (on this machine they never finished). The doors' rule counts only the sites within
  reach of the gates.
- The phone tier isn't measured here: on software graphics an emulated phone runs on the same CPU, so it says
  nothing more. Phase 1 measures it with `?bench` on a real phone, before and after.

## The phases

1. **Spawn in the room** (*built*, signed off 2026-11-18). Single player (and Multiplayer, where it's on)
   goes from the title screen straight into Walk mode in the living room (CityMap.astro `enter()`, index.ts
   `city.wake()`): `HOME_WAKE` in home.ts (in `ROOM`, between the sofa and the low table, facing the telly, out of
   reach of every prompt), for every player; `startsAtHome()` and its first-walk rule are gone, and the Walk button
   from the City view starts in the yard (`HOME_SPAWN`) as the panel and fast travel do. `?spawn=` still wins. While
   the title screen still covers the page, the south's chunk (with his house) is loaded (`districts.load()`, given
   10 s at most) and what's within 25 of the room is built (`works.want()`), so the room is whole when it lifts.
   Where the owner has closed walking (live settings) Single player does the fly-in as before; where they've closed
   his house, he wakes in the yard. **The doors wait**: `spawn.ts` (DOM-free, tested in `tests/spawn.test.ts`, on
   `DOM_FREE`) says the street is ready once every lazy district within `READY_REACH` (60) of the gates has loaded
   (`dueDistricts()`) and no site within that reach is waiting (tilework.ts `waitingNear()`), or `GIVE_UP_MS` (25 s)
   has passed; index.ts asks it a few times a second (`streetUp()`) and keeps the answer once it's yes. Until then the
   ways out (home.ts `HOME_WAITS`: the front door, the side door, the stairs up) read `WAITING` ("Getting ready…",
   `homePlaces(y, ready)`) and F toasts "Nearly ready · the street is loading". The City button's first trip out
   flies to the home view (where the fly-in ran behind the title screen). **Getting started's first step**
   (guide.ts `GUIDE`): **Head out** ("Walk out of your front door", 100 Dorras, 20 XP), its beam over the yard, done
   when the save's new lifetime counter `leftHome` (out of the front or the side door) is 1; `GUIDE_STEPS` is 8. The
   save's `guide` carries `steps` (how many there were when it was saved): a guide saved before (no `steps`) counts
   one on past its first step, and one that hadn't started starts with Head out (tycoon.ts `guideStepOf()`, in
   `cleanSave()`, tested in `tests/guide.test.ts`); the save's version is unchanged. The smoke test's Single player
   goes straight into walking (no Walk toggle) and its `wake` scene starts with no spot: in the room, then out of the
   front door once it stops waiting.
2. **The wake-up and the curtains** (*built*, signed off 2026-11-18; the owner left the choices to us:
   deep red curtains, sat on the sofa, the curtains open with the doors). He's on the sofa as the room appears
   (home.ts `SOFA_SEAT`: moments.ts `seatMark()`, a bench's mark at the sofa's front, facing the telly, his hips `h`
   0.24 over the floor, 0.07 over the cushion (`SOFA_CUSHION`, 0.17), his knees just over its front edge, his feet on
   the floor; walk.ts `enter(spawn, seat)` puts him on it with `moments.sit()`, already seated. The owner's calls,
   2026-11-28: his hips had been level with the cushion's top (0.22) and he sat sunk into it, so he was raised onto it
   (`docs/spawn-shots/sofa-seat.webp`); then, his feet off the floor, the sofa's seat and the chaise's came down to
   0.17 (`docs/spawn-shots/sofa-lowered.webp`)) and
   stands up onto `HOME_WAKE` (now just in front of the sofa) about 0.7 s after the menu has gone (walk.ts
   `standUp()`, the bench's own stand-up; any push of the keys stands him up sooner, as on a bench). The view starts
   in front of him, looking back at him on the sofa (behind him is the wall); once he's up the
   view swings round behind him (walk.ts `wakeYaw`), so ahead is into the room. It lets go the moment the view is
   turned by hand (`look()`) and after 2.5 s whatever happens (`WAKE_SWING`): the owner found it held the view
   against him after the couch (2026-11-18); the smoke test's `wakelook` scene turns the view as he gets up. Under
   `prefers-reduced-motion` he's standing at `HOME_WAKE` already. **The curtains**: two on each of the room's
   windows (home.ts `ROOM_WINDOWS`, which home3d.ts now draws the windows from, unmoved; `CURTAIN`, `curtainPanels(k)`
   from drawn, 0, to bunched at the ends, 1), deep red (`CURTAIN_RED`), lit from inside as the room is; four panels
   in one instanced mesh on the main thread (home3d.ts `addCurtains()`, from south3d.ts's register: one draw call,
   no shadows). Drawn as he wakes (spawn.ts `curtains.open`, set by index.ts before his house is drawn), drawn back
   over 1.4 s once the street is ready (`streetUp()`, now asked every frame while he waits too, not only by the
   doors' prompts); under reduced motion they're simply open or shut. Every other way into the house finds them
   open. Tested in `tests/home.test.ts` (the seat, the panels: covering, bunched, in the room, off the glass, over
   the furniture) and `tests/moments.test.ts` (`sit()`). Shots: `docs/spawn-shots/`.
3. **The boot split (the real saving).** The title screen waits only for what the room needs: the renderer, the
   sky, Degen and walk mode, the compound (its own small chunk, out of `south3d.ts`), their shaders. Then you're in,
   and the rest of the city's boot (the landmarks, downtown, the outer districts, traffic and the crowd, the trees
   and lamps, the far forms) builds behind the walls in slices between frames, as the sites do, with the doors
   waiting on it. Measured with `?bench` and `?fps` before and after, on the phone tier too; the budgets
   (`scripts/budget.mjs`) not raised. `?bench` and the texture bake keep the whole boot first (they need
   everything there). The riskiest phase: much of the boot expects the city to exist (places, pins, solids,
   the crowd), so it's done in small steps, each with the smoke test.

   **Measured first** (2026-11-18, the same headless desktop on software graphics: a CPU profile of the page and the
   boot's own steps as its loader bar moves; the earlier "15.9 s to ready" was the measuring script's own polling
   held up by the software renderer: the city is really ready at 8.2 s here):

   | From the page opening | | What |
   |---|---|---|
   | 0 to 0.45 s | 0.45 s | the page itself (HTML, styles) |
   | 0.45 to 0.7 s | 0.2 s | waiting on the live settings before the city's code is asked for (`await liveFirst` in `go3d()`: up to `LIVE_TIMEOUT`, 1.5 s, on the live site when the backend is slow; it failed fast here) |
   | 0.7 to 2.9 s | 2.2 s | the city's code downloaded (about 50 ms here) and run as it loads: the south's street web laid out (`south.ts`, about 1.2 s of it), three.js, kit.ts, the highway's dressing (`viadress.ts`), the south's ground (`southground.ts`), world.ts, the street plan, the solids |
   | 2.9 to 3.2 s | 0.25 s | the boot: fonts and art |
   | 3.2 to 4.6 s | 1.5 s | the boot: the whole city's ground (`buildGround()`) |
   | 4.6 to 6.5 s | 1.8 s | the boot: the landmarks, downtown, the outer districts, the garage, the wall |
   | 6.5 to 6.7 s | 0.25 s | the boot: trees, lamps, bus stops |
   | 6.7 to 7.1 s | 0.4 s | the boot: traffic, the crowd, the sky |
   | 7.1 to 8.2 s | 1.1 s | the boot: the tiles and sites round the home view, the shaders, the built textures; walk mode and the rest set up; ready |

   What the room needs of that: the page, the code (not all of it run), the art, the ground round the house, Degen,
   walk mode and the sky. What it doesn't: the rest of the city's ground, the landmarks, downtown and the districts,
   traffic and the crowd (about 3.5 s of the boot here, all of it able to come in behind the walls). So Phase 3 in
   two steps:

   - **3a, the quick wins (low risk):** ask for the city's code at once, beside the live settings, not after them
     (up to 1.5 s on the live site); and lay out the south's street web when the site is built, not in the browser
     (`baked()`, as the traffic's routes are: about 1.2 s here, more on a phone).
   - **3b, the split:** the boot builds the room's needs first and the rest behind the walls in slices.

   **3a built** (merged to `main` with Phases 1 and 2, PR #189): `go3d()` asks for the code before awaiting the live
   settings, and the closes and crescents are baked (`GROWN`, `south-grown`). Measured again, the same way, two runs
   each:

   | | the boot starts | ready |
   |---|---|---|
   | before | 2.86 s, 2.91 s | 8.19 s, 8.21 s |
   | after 3a | 2.70 s, 2.24 s | 8.09 s, 7.42 s |

   `south.ts` as it loads went from about 1.2 s to 0.5-0.65 s (what's left is noding the street web and tracing its
   blocks). The live settings' saving doesn't show here (they fail at once in this sandbox); on the live site it's up
   to 1.5 s when the backend is slow. The runs differ by more than the saving, so 3a is a small step; the boot's own
   5.3 s is 3b's.
   **3b, measured again and split into steps** (2026-12-27, the build loop, on the owner's pick; the same headless
   desktop, with the drawing itself stubbed out: the software renderer takes 3.5 s a frame here, which no visitor's
   graphics chip does, so with it the numbers say nothing about the city's own work). A new save, Single player pressed
   as soon as it can be:

   | | |
   |---|---|
   | page opened to "The city is ready" | 6.8 to 7.6 s: the ground 1.4, the raceway's rules 1.3, the landmarks 1.1, the crowd and traffic 0.45, the tiles, shaders and the rest |
   | the press to standing in the room | 8.7 to 11.4 s: his house only began to load at the press, then the waking scene its parts and his street |

   So the longest wait was after the press, not before it, and much of the rest is layouts worked out afresh on every
   visit that the build could work out once. In order, the safest first:

   - [x] **3b1, his house behind the title screen.** What the press waits for is made ready while the title's still up
     (index.ts `makeReady()`): his house's chunk (or his flat's block), the waking scene's parts, and the building in
     slices pointed at his street, not at the City view nobody sees yet. One rule says where he wakes, there and at the
     press (spawn.ts `wakesAt()`). A district asked for twice waits for the one on its way (districts.ts `load()`: it
     came back at once, as if it were in).
     The press to the room, three runs each: pressed at once, 8.7-11.4 s before and 8.1-8.5 after; pressed after a few
     seconds on the title, 6.7 before and **3.8** after.
   - [x] **3b2, no layout worked out twice, or the slow way.** The estate's squares are worked out by the build
     (`baked()`, `south-squares`: 1 s of the start here); the interchanges once, not once for each district that asks
     (exits2.ts); the raceway's line measures again only where it moved; and the terraces' fences, the corner shops and
     the country hedges ask what's near before the slow question. Every number the same (92 sets compared, before and
     after). Nine more pieces of drawing-only data out of the start-up code (`airfieldbeds.ts`, `streetscreens.ts`,
     `docksberths.ts`): 774.8 to 773.8 KB gz. Timed turn about with 3b1, three runs of each, on the machine as slow as
     it was that hour: the page opened to the room 22.1 to 18.9 s pressed at once, 21.1 to 18.3 after a few seconds on
     the title; "ready" itself about as it was (8.9 and 8.7).
   - [x] **3b3, the clothes, and his house first.** The wardrobe's straps and bags look for a shoulder's top down
     heights worked out once a top, and its hats and hair find the head's section once a height (wardrobe.ts
     `topAt()`, `insideHeadAt()`): every garment's points the same, 3,681 pieces compared at the four levels of detail.
     While his house is being made ready the City view hidden behind the title is drawn every 5 s, not every second
     (index.ts `COVERED_AHEAD`), and what nobody needs in the room (the cars' fine detail, the free camera's buildings,
     the bikes) waits until his house is in (`late()`). Timed turn about with 3b2, three runs of each: the press to the
     room 6.9 to 5.9 s pressed at once, 3.9 to 2.5 after a few seconds on the title; the page opened to the room 15.9
     to 14.0 and 15.0 to 12.6. With the software renderer's drawing left in, about half a second. **The ground was left
     alone**: its slowest part (the hills' shade, a slope measured at every corner) is already tuned, and going faster
     would mean changing its colours a little.
   - [x] **3b4, clothes cut when they're worn.** Planned as "what's left behind the walls": whatever the boot still
     builds before "ready" that the room doesn't need. Measured first: a second of it was the whole wardrobe, all 352
     items made for the dozen the first figure has on. So hats, hair and what goes over a top (bags, straps, necklaces,
     headphones) are cut the first time somebody wears them (wardrobe.ts `Cut`, `once()`), and nothing in the city is
     put off or missing. Listing the wardrobe 896 to 290 ms at the desktop's detail, 481 to 126 at the phone's, 781 to
     219 for the crowd's two; the 3,681 pieces the same, point by point, cut in order or in reverse. Timed turn about
     with 3b3 (drawing stubbed out): "ready" 7.2 to 6.4 s, the page opened to the room 14.8 to 13.7 pressed at once
     (five runs of each) and 14.3 to 12.7 after a few seconds on the title (three); on the phone tier 6.3 to 5.9 and
     12.0 to 11.6 (two). **Building the city itself after he's in the room was left**: what remains is mostly the
     ground, the crowd and the landmarks, which much of the game takes as there, for perhaps a second or two more.
     Phase 3b is done; a real phone's timing is still to come.
4. **Polish.** (*built*, 2026-12-27, the build loop, on the owner's pick; the copy draft) A small loading line in the
   room while the street gets ready (in `chrome`), the copy, the room's light by day and at night with the curtains,
   every width, the guide files, and the home plan's note that walking starts in the room.
   - **The line**: "The street is loading" and a bar that fills, in the middle under the header, below a toast; "The
     street is ready" for a moment as the ways out open, then gone. Not in the first 0.7 s, so a street that's up as he
     wakes says nothing. Its rules are streetwait.ts (DOM-free, tested in `tests/spawn.test.ts`), its drawing
     streetline.ts, fetched as he wakes; waking in the flat has none (its door doesn't wait).
   - **The room at night**: the windows' glass is dark after dark (it was the day's blue all night: home3d.ts
     `NIGHT_PANE`), and Degen is lit by the lamps, warm, not by the moon outside (he was a blue shape in a lit room:
     sky.ts `LAMPLIT`, while `setIndoors()` is on). By day nothing changed; the curtains right by day and at night.
   - **Checked** at 320, 375, 768, 1024 and 1440 wide and phones on their side (667 and 812): the line clear of the
     header, the buttons, the prompt, the hint and the toasts, no sideways scroll. The start's code 774.8 KB of 775.

## Checked after the merge (2026-11-18)

On `main` as merged (PR #189): the "Build site" Action (run 302) passed every step; every smoke scene passed (wake,
home, homegarage, hometerrace, homeworkshop, homestash, homewardrobe, car, foot, guns, metro, karts, fly, sky, stair,
pad, touch); at 320, 375, 768, 1024 and 1440 wide and a phone upright and on its side, no sideways scroll, the doors'
prompt and the guide's Head out card on screen and apart, no page errors. Not yet: a real phone's `?bench`.

## The owner's answers (2026-11-18)

- **Getting started's first step:** a new one at home, **Head out** (built in Phase 1).
- **The City view from the title screen:** no; it's to be for the admin only, behind a password, later (not in
  this plan).

## Waking in the flat (2026-11-23, docs/brutalist-plan.md Phase 7a)

Once Degen owns his flat in Kite Point (the save's `flat`) he can choose on its card to wake there instead (`flat.wake`,
tycoon.ts `wakeAt()`). Then `wake()` in index.ts loads the estate's blocks (`south-blocks`) instead of the south, wants
what's round the flat built, opens its door (southsky.ts `setFlatOpen()`) and starts him standing by its front windows
(`FLAT.wake`, at its floor); `?spawn=` still wins, and home stays the default.

## Waking in the den's chair (the owner's call, 2026-11-30: signed off and live)

"Make degens spawn in the basement chair." The owner's answers: **his chair at the den's trading desk**, and **sat,
standing on the first move** (he stays in it, the screens before him, until you press a move key or push the stick,
then swivels out and stands up beside it; nothing stands him up by himself).

- home.ts `DEN_CHAIR_RECT` (the chair, `BASEMENT`'s, now from `HOUSE_GEO`), `DEN_SEAT` (sat in it facing south at the
  desk, his hips a hair over its seat, `DEN_CHAIR_SEAT`, lowered so his feet reach the floor), `DEN_WAKE` (beside it,
  east, clear of the desk, facing the desk). moments.ts `chairMark()`: a bench's mark whose standing spot is beside
  the seat, not before it (before it is the desk). walk.ts `enter()`'s seat takes `stand`, and then the view starts
  over his shoulder at the screens, not in front of him.
- index.ts `wake()` starts him there and no longer stands him up after the menu's gone; under reduced motion he's
  standing at `DEN_WAKE` already. The doors and curtains wait for the street as before: from the den it's up its
  steps (the stair gate shuts the terrace's stairs only, not the den's) into the room.
- `HOME_WAKE` and `SOFA_SEAT` stay (the room's spot by the sofa: Getting started's first step's walk there lands there).
- The smoke test's `wake` and `wakelook` scenes start sat at the desk, check he stays sat, and walk him up the den's
  steps to the front door; tests/home.test.ts and spawn.test.ts check the seat, the standing spot and no prompt
  showing as he wakes.


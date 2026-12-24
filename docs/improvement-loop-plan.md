# The improvement loop: nightly passes over the whole city

A scheduled task sends a pass to one dedicated runner session (with the repo
attached and push access) every hour at **22:07, 23:07, 00:07, 01:07, 02:07
and 03:07 GMT**. Each pass starts from fresh `main`, picks the next item from this plan, makes the change, checks
it and merges it to `main`. Merging to `main` puts it live. When every item in
a level is done, the run that finished it writes the next level and the loop
carries on.

## The owner's standing sign-off (2026-11-21)

The owner signed off on these in advance. Each run applies them without
asking, as long as everything in **The rules** below holds:

- **Phases and levels sign themselves off.** When a level's items are done
  and checked, the next level starts. No one waits for a reply.
- **Merge to main.** A run that passes every check merges its own pull
  request. That puts it live on degenemporium.com.
- **Scope, the only kinds of work allowed:**
  1. **Speed and phones**: draw calls, the phone tier, start-up, memory.
     Measured with `?fps` / `?bench` before and after.
  2. **Bugs and tests**: real bugs, flaky or slow tests, test coverage, save
     migrations.
  3. **Visual polish**: z-fighting, cut-out signs that need `occlude()`,
     bloom that washes out, menus at the five widths, ragged seams the blend
     plan already names.
- **Not in scope** (these still need the owner, as CLAUDE.md says): new
  places, pages, districts, art or copy the visitor reads as new content;
  anything that moves (`tests/snapshot.test.ts` is never rewritten by the
  loop); lot prices; balance and reward numbers; anything retired; anything
  about the token, hosting, multiplayer, Cloudflare or Vercel; raising a
  budget in `scripts/budget.mjs`; the `nft-minter` branch.

## The rules each run follows

1. **Start from fresh `main`.** Fetch `origin/main` and work on top of it.
   If the latest "Build site" run on `main` failed, fixing it is this run's
   item, before anything else.
2. **The board sets the order** (the owner's call, 2026-11-22). After rule 1, the
   item is the top card of the **Ready** column on the owner's Works Board
   (https://claude.ai/artifact/GsX2xpXCSNhkr4KFVuQmJH, `cards`, lowest `rank`
   first). Move it to **In progress** when starting, **Checking** once merged,
   **Live** when its "Build site" run passes, or **Needs you** with the question
   in its notes. If Ready is empty, fall back to this plan's order (Track A's
   jobs, then their sweeps, then the hunt, then the levels). A Ready card that
   moves something, adds copy the visitor reads, or is otherwise out of scope
   above gets a short plan or a question, not a build. Each card taken is
   written into this plan (its job entry, ticked when done) and the log, so
   the record stays here. If the board can't be read or written, carry on
   from this plan and catch the board up next pass.
3. **One item per run** (two if both are small). Small, low-risk changes
   that can be reverted. If an item turns out bigger than one run, split it
   in this plan and do the first part.
4. **Read before changing.** Read the area's guide file in `docs/guide/` and
   any plan it names. Check that the item is still open, since some backlog
   items may already be fixed. If one is, mark it done here with a note.
5. **Every check passes, or nothing merges:** `npm run typecheck`,
   `npm run lint`, `npm test`, `npm run test:wide`, `npm run build`,
   `npm run budget`, and `npm run smoke` whenever walk mode, input or
   anything drawn changed. Fix the code, not the test.
6. **Speed work needs numbers.** Measure before and after (`?bench`, or
   `?fps` on the phone tier). Add the numbers to the log. If it isn't faster,
   don't merge it. Write down what was learned instead.
7. **Visual work needs a look.** Use Playwright against `npm run preview` at
   320, 375, 768, 1024 and 1440 px, plus a phone on its side. Shots go in the
   scratchpad, not the repo.
8. **Update the guide file** for whatever changed, and add a line to the
   log below.
9. **Merge.** Open a pull request to `main` titled `Loop: <item>`, then
   merge it (squash). After merging, check that the "Build site" Action
   starts. A failed build doesn't publish, so the live site stays as it was,
   and the next run fixes it first (rule 1).
10. **Stop rather than guess.** If a change needs an owner's decision, or
   the checks can't be made to pass within the run, push the branch with a
   draft pull request titled `Loop (needs owner): <item>`, add the question
   to **Waiting on the owner**, and move on to the next item next time.
11. **Never** force-push `main`, commit to `deploy`, skip or weaken a test,
    raise a budget, or change `FREE_FOR_NOW`, `PUBLIC_GAME_SERVER` or the
    live settings.
12. **Pause switch.** If the line under **Status** says `PAUSED`, the run
    does nothing and ends.

## The board

The owner's kanban board tracks every item: https://claude.ai/artifact/GsX2xpXCSNhkr4KFVuQmJH
(collection `cards`; columns backlog, needs-you, ready, in-progress, checking,
live). A pass that can reach it moves its item's card; this plan stays the
source of truth.

## Status

PAUSED

Closed by the owner, 2026-12-24 ("Stop this current setup"): the scheduled task is switched off, and a different loop
takes over (building new things from the signed-off plans, one long run a night). Kept as the record. Its jobs are all
done; the Works Board keeps the cards.

## Track A: the pro standard (model repairs)

The owner's focus (2026-11-21): bring every part of the map already built up
to a professional standard. For now that means only repairing what's there:
nothing moves, nothing new is added, and nothing is redesigned (changes come
later). The owner sends one screenshot at a time. Each becomes:

- **a job**: the fix at that spot (where, what's wrong, the fix, before and
  after shots from the same angle);
- **a model repair**: the kind of fault and how to fix it anywhere. Every run
  that does a model repair fixes it the same way, then **sweeps** the rest of
  the map for the same fault, a district at a time, and ticks each one off
  below.

Order: a model repair's own job first, then its sweep. Then the next model
repair.

### The hunt (the owner's ask, 2026-11-21)

The loop doesn't only wait for screenshots: it **searches for aesthetic
imperfections and logs them** as jobs for the work schedule. The aim: **find
every cheap build and make it premium.** A hunt run:

1. Takes review shots (`npm run shots`, `npm run seams`, or Playwright on
   `npm run preview` with `?spawn=x,z`) of one district at a time, on foot
   and from the air, by day and at night.
2. Looks for what reads as cheap: bare colours where a material belongs
   (R1), joins that don't meet (R2), slabs cut off open, shapes that don't
   explain themselves, repeated copies side by side, empty or untextured
   patches, flicker, things floating or sunk, edges with no trim, signs or
   props at the wrong scale.
3. Logs each find as a job: the spot, a shot in the log, the fault, and its
   model repair (an existing one, or a new one written in the same form).
4. Fixes nothing in that run: the jobs join the schedule in order.

A hunt runs whenever no job is ready, and once a week otherwise.

**The first night (2026-11-21, the owner's call):** pass 1 takes J1, pass 2
J2, pass 3 the hunt of Endswood, Aldwyn's Green and Lot 9. Passes 4 to 6 take
the owner's next jobs (J3 on), added below after J2 in the owner's order, or
R1's sweep if none have arrived. From 2026-11-22 the Works Board's Ready column
sets the order (rule 2).

### Model repairs

#### R1. Bare slab

- **The fault:** a surface the player walks on or stands close to (a deck,
  gallery, landing, upstand, parapet, soffit) drawn as a bare `toon()` colour.
  It's one flat value with no grain, while the walls beside it carry the
  atlas's board-marked concrete or brick. Up close it reads as a placeholder:
  a grey void, the floor indistinguishable from the walls rising off it, the
  ends of slabs cut off sharp with no cap, so the eye can't tell what it's
  looking at.
- **How to spot it:** in the code, a `flat()`, `quad()`, `upstand()` or
  `parapet()` with a plain material (`CONC`, `PAVING`, `STONE`...) on a
  surface reachable on foot. In a shot, a large single-value patch near the
  camera.
- **The fix, the standard:**
  1. **A surface, not a colour.** Floors take a paving or concrete grain from
     the existing atlases, with joints at a believable module (slabs about
     0.6-1.2 m); walls and upstands take the same board-marked concrete as
     the block's walls. No new texture if an atlas cell already fits; no new
     draws (the atlas, not new materials).
  2. **Floor and wall told apart.** A floor is a step darker or lighter than
     the walls rising from it, and a thin skirting or shadow strip runs where
     they meet (about 5 mm off both faces: nothing flush).
  3. **Every edge finished.** Coping on top of upstands and parapets (a
     slightly wider cap, a different tone), a drip edge under deck fronts,
     ends of walls and slabs capped, never sliced open.
  4. **Every form reads as what it is.** Wherever two slabs meet at a point or
     a shape doesn't explain itself (a core, a bridge or a stair meeting the
     gallery), it's rebuilt so it reads: a stair shows steps, an opening has
     a lintel and jambs, a junction has a landing.
  5. **Ink.** The outline pass catches every structural edge (thin dark line
     on each fold), as the rest of the city.
  6. **Phones:** the same at every tier (grain is the atlas, free); fine trims
     (skirting, drips) near only.
  7. **Checked:** the same angle before and after, by day and night; `?fps`
     draws in the view the same or lower.
- **The sweep:** every walkable deck in the city. Start with Endswood's blocks
  (galleries, balconies, bridges, the podium deck, the cores' landings), then
  The Trenches' projects (decks and walkways), Uptown's plaza decks, the
  stadium's concourse, the mall's upper floors, the Docks' quays and
  walkways, the airport's terminal decks, the Neon Mile's resort terraces,
  Crestmont's terraces and pool decks, Lot 9.
  - [x] Endswood's blocks (J1, parts 1 to 3)
  - [x] The Trenches (2026-11-29: the yards' paths and the alleys; no walked decks there)
  - [x] Uptown and Uptown North (2026-11-29: the sky deck; the plaza and Uptown North's square and walks are
        granite already, the roof terraces not walked)
  - [x] Westlake and the civic quarter (2026-11-29: City Hall's and the courthouse's portico floors; the square is
        granite; the park's stone is its own plan's)
  - [x] Starlight Mall and Palm Court (2026-11-29: the multi-storey's top deck, the hunt's H4 with it; the floors
        inside and the paving outside are textured already)
  - [x] The Docks (2026-11-29: the quays' paving is textured already; the ships' decks are the hunt's H18)
  - [x] The airport (2026-11-29: the departures drop-off's paving laid in slabs)
  - [x] The Neon Mile (2026-11-29: the resorts' forecourts; the monorail's platforms aren't walked; the roofs are H11)
  - [x] Crestmont's hill drives (J2, parts 1 and 2; the estates' and the Flats' gateways still to check)
  - [x] Sunridge (2026-11-29: the club's pool deck; the rest is its own signed-off plan's)
  - [x] Lot 9 (J9, 2026-11-28: the lanes kerbed, the empty pitches' pads; the homes' decks are timber)
  - [x] Northgate Air Base (2026-11-29: the apron has its concrete joints already)
  - [x] Downtown and the landmarks (2026-11-29: Liberty Bridge's approach paving and high walkways; the Emporium is its
        own plan's)

#### R2. Driveway meets the street

- **The fault:** a private drive (or any entrance off a street: a forecourt,
  car park, yard or gate) drawn as its own slab and simply laid over
  whatever is under it. It floats above the grass with a thick raw edge
  showing, cuts the sidewalk off square on both sides, and runs past the
  kerb into the carriageway, ending as a thin lip over the road's lane. It
  may also meet the street at an angle that doesn't line up with the kerb.
- **How to spot it:** from the air along any street with lots off it: a
  break in the sidewalk, a pale slab over the road's edge, a visible step
  where the drive leaves the ground. In the code, a drive's ring drawn from
  the house to the street's centre or kerb without the sidewalk's and the
  kerb's lines (`streetplan.ts`'s widths) cut into it.
- **The fix, the standard:**
  1. **The sidewalk is continuous.** It runs straight through the drive at
     its own level and material; the drive stops at the sidewalk's back edge
     and starts again past its front edge. (Where a district's style crosses
     the sidewalk with the drive's paving, the sidewalk's line still shows,
     as scored joints.)
  2. **A dropped kerb.** Where the drive crosses the kerb: the kerb lowered
     over the drive's width, with short ramps (flares) each side, and the
     drive's apron meeting the road's edge exactly, never past it into the
     lane.
  3. **On the ground.** The drive follows the ground's height (`ground under
     a point`) with no raw edge showing; where the land falls away, a
     finished retaining edge or kerb, not a slab's side.
  4. **Lined up.** The drive meets the street square to the kerb (or at the
     street's own bend), centred on its gate, with its edges parallel to
     the gate's piers.
  5. **Finished at both ends.** A gate line (piers, threshold) at the lot
     and an apron at the street; the paving's edges have a trim.
  6. **Collisions and walking** unchanged (walk over the sidewalk and the
     drive with no step); the snapshot test holds every lot, door and
     street where it stands.
- **The sweep:** every drive and entrance off a street. Crestmont (the
  estates, the Drive's houses, the hills' villas), Sunridge (`sunhouses`,
  `sunyards`, `sunridgelots`), Aldwyn's Green and Endswood (Degen's home
  and compound, the rows), Westlake's and the civic quarter's forecourts,
  car parks and service yards everywhere (the mall, the stadium, the
  airport, the Docks, Lot 9, the air base's gates), petrol stations.
  - [x] Crestmont (2026-11-29: the estates' crossings in paint; the hill drives J2 parts 1-2)
  - [x] Sunridge (settled by #309, the owner's call: the driveways stop at the sidewalk, a rolled kerb driven over)
  - [x] Endswood and Aldwyn's Green (2026-11-29: the bungalows' dropped kerbs; Degen's home has its own)
  - [x] Westlake and the civic quarter (2026-11-29: no drives off a street; the police yard's gate opens on the ring walk)
  - [x] Car parks and yards (2026-11-29: a dropped kerb at the Docks gate; the mall, Lot 9, the air base and the
        airport already meet their streets as roads; the stadium's gone)
  - [x] Everything else (2026-11-29: a search of the code for every vehicle entrance off a street: the High Road's
        petrol station, car wash and bus garage, dropped kerbs; the rest are the districts' above)

#### R3. Empty open patch (the hunt, 2026-11-24)

- **The fault:** a stretch of open ground in a built-up place (a lawn between blocks, a green behind terraces, the
  land round bungalows) laid as one flat colour cut square into the paving or the road's verge, with nothing on it:
  no paths where people would walk, no planting, no edging, sometimes a lone straight hedge or a stray slab standing
  in it. From the air it reads as unfinished; on foot, as a void. It breaks "no ruler-straight edges".
- **How to spot it:** from the air, a large single-value green or lilac patch with straight edges, or garden pieces
  (fences, patios, sheds) scattered loose rather than closing a plot. In the code, a land rect drawn with a plain
  cover and no `INFLUENCES` / dressing over it.
- **The repair:** give the patch its use and its edges, in the area's own palette (`palette.ts`): worn desire paths
  between the doors and stops round it (R2's rule for where they meet), planting along its edges (shrubs, hedges
  closing plots, trees in groups, not lines), a kerb or mown edge where it meets paving, and its outline wandering.
  Garden pieces close their plots (fences meet at the corners, patios against the back wall). Nothing that exists
  moves; walking stays clear (bollards, not walls, across paths).
- **Its sweep:** every estate green and open patch in the south first (the hunt's finds), then the rest by district.

### Jobs

- [x] **J1 (R1), part 1: the galleries and balconies** (2026-11-22, pass 1; see the log). Part 2 below.
- [x] **J1 (R1), part 2: the bridges' decks, the cores' landings and the podium deck** (2026-11-22, pass 2;
      see the log). The junction where a gallery meets a link's portal is left for a look on foot (J1 part 3).
- [x] **J1 (R1), part 3:** the gallery-to-portal junction checked on foot (2026-11-23, pass 3): the portal
      reads; the fault was a landing post standing in every link's doorway at its tower (15 of 15), drawn
      only, walked through. Cleared (`landingPosts()`, tested). **J1 done**; R1's sweep goes on at The Trenches.
- [x] **J1 (R1): a gallery walkway on Endswood's flats** (done in parts 1 to 3 above; the owner's
      screenshot, 2026-11-21: looking down a gallery towards the highway).
      The deck, its upstands and the slabs either side are plain `CONC`
      (`southblocks3d.ts`, `drawStep()`'s galleries: `flat(b, deck, y,
      CONC)` and `upstand(..., acc)`; `parapet()`); in the middle, where the
      gallery meets something (a core, bridge or stair: check
      `openRuns()` / `CORE_GAP`), slabs meet at a point and read as a broken
      shape. The fix: R1 in full on every gallery, balcony, bridge deck and
      the podium deck of the estate; the junction rebuilt to read. Find the
      exact spot first (the shot's angle: the highway's lanes below to the
      right, the deck running towards them) and take the before shot there.
      Note: the brutalist plan's Phase 1 (the concrete skin, #227) reached
      main the same day and re-dressed the estate's walls; the screenshot
      may predate it. Check what's left of the fault on main first, and
      keep to Phase 1's concrete (`docs/brutalist-plan.md`).
- [x] **J2 (R2), part 1: the hill drives' paving stops at the road's edge** (2026-11-23, pass 4): drawn from
      where both its edges clear the asphalt (mansions.ts `driveStart()`, tested), no longer over the edge line.
- [x] **J2 (R2), part 2: the hill roads' walls at a drive's mouth** (2026-11-23, pass 5: clipped to `DRIVE_CLEAR`,
      returned up the drive to its gate pier as `DRIVE_CHEEKS`, tested; walls are drawn only, no solids): today a whole 1.5 piece of wall is left out
      each side (landscape.ts `WALLS`, `onMansion()`), so the wall stops square well short of the drive. Run each
      wall up to the drive's kerb and finish its end (a cheek returning along the drive, its coping round the
      corner). Walls are solids: check the walk through the mouth stays clear (R2's rule 6) and the snapshot holds.
- [x] **J2 (R2): the cypress drives in Crestmont** (2026-11-29: the estates' gateways, in paint, the owner's pick (a)) (the owner's screenshot,
      2026-11-21: a drive lined with cypresses, two stone piers at its
      gate, meeting a curving two-lane road with lamps on its far side). The
      drive is a pale slab floating over the grass, the sidewalk is cut off
      square on both sides of it, and its end runs past the kerb onto the
      road. The fix: R2 in full on this drive and every drive like it in
      Crestmont (the estates' gateways, `estates.ts` / `estates3d.ts`,
      `crestgardens`, `crestbanks`, `coral`); then the owner's second ask:
      **every other driveway in the city checked to line up and not cover
      the sidewalk** (R2's sweep).
- [x] **J3 (R3): the twin towers' lawn in Endswood** (the hunt, 2026-11-24; camera `h-ends-air` below): the big
      green round the twin towers is one flat patch cut square into the estate's paving, nothing on it but dashed
      lines that need a look on foot (paths? cables' shadows?). R3 in full: desire paths from the towers' doors to the
      stops and the Circus, planting in groups, a mown edge, its outline wandering.
- [x] **J4 (R1): the estate's bare concrete bits round the Circus** (`h-ends-air`, `h-circus-foot`): a long plain
      concrete upstand standing on the paving with a cut-off end, the Circus's subway ramps as pale flat wedges, and
      the games court's surround a bare lilac slab. R1: the concrete skin and caps (`docs/brutalist-plan.md` Phase 1's
      material), the ramps' walls and handrails, the court's surface marked. Built 2026-11-27 (night 6 pass 3) in a
      draft: the upstand was a subway ramp's wall standing full height to its square end: its last stretch stepped down
      with its coping; handrails down each ramp; the play area paved and jointed, the court its own surface, a halfway
      line and centre circle. Merged 2026-11-27, night 6 pass 4.
- [x] **J5 (R2/R3): paths whose edges break up over the lawn** (`h-circus-foot`): a lilac path's edges go ragged in
      blobs where it meets the grass, and the lawn meets the paving with no kerb or edge. The paths' own edge (a clean
      line or a kerb) and a mown edge or kerb at every lawn's meeting with paving.
      Built 2026-11-27 (night 6 pass 5): the ragged path was a Circus subway's mouth path, its strips and turn discs
      drawn flat at the slab (`lift: false`) with the grass rising through their edges: now one ribbon a path, mitred
      at its turns, sampled every half metre and lifted onto the ground, a kerb along each edge. The lawns' own edges:
      the towers' lawn has J3's mown edge. Merged the same pass.
- [x] **J6 (R3): Aldwyn's Green's back gardens** (`h-green-air`): behind the terraces the gardens are loose pale slabs
      (patios, sheds) and short red fence pieces at odd angles that don't close any plot. R3's garden rule: fences meet
      at the plot's corners, patios against the back wall, a shed in a corner.
      Built 2026-11-26 (night 5 pass 2) in a draft PR: the slabs were the alleys and the red pieces each house's own
      stub of back wall; now `southgardens.ts` closes every yard (side fences from the back corners to the back wall,
      a shared one drawn once), a patio at the back wall, 1 in 3 with a shed. Merged 2026-11-26, night 5 pass 3.
- [x] **J7 (R1): St Aldwyn's churchyard wall and its yews** (`h-church-foot`): the wall is one plain grey slab with no
      coping or coursing; the yews are bare cones. R1 for stone: a coping, courses, a darker plinth; the yews rounded.
      Done 2026-11-27 (night 6 pass 6): a darker plinth proud of the wall, a dressed coping, courses near only; the
      yews a rounded bell with a smaller crown and a short trunk. Drawing only: the wall's height and solids unchanged.
- [x] **J8 (R3): the bungalows' estate south of the Green** (`h-council-air`): the bungalows stand on one open lawn
      with paths stopping short, no plots, and straight hedge pieces standing alone in the open land beyond. R3: plots
      with low hedges or fences and front paths, the stray hedges joined into field boundaries or gone. Done
      2026-11-28: the plots (below, the log); the stray hedges are J8b.
- [x] **J8b (R3): the stray hedges past the bungalows** (`h-council-air`): the straight hedge pieces alone in the open
      land east and south of the bungalows, joined into field boundaries or removed (the owner's pick).
- [x] **J9 (R1/R3): Lot 9's empty pitches and lanes** (the hunt, part 2, `h-lot9-air`): the empty pitches are bare
      grey slabs and the lanes plain grey strips meeting square, no verge or kerb. R1 for the pads (gravel, a hook-up
      post, worn edges), R3 for the lanes' verges and corners.
- [x] **J3's night side: the twin towers' lawn and podium unlit** (part 2, `h-ends-air` at night): lit only along the
      streets, the lawn and podium go to a void. With J3's paths, low bollard lights along them (small and dim: the
      bloom rule), and the podium's edge lit. The bollard lamps done with J3 (2026-11-26); the podium's edge still to
      light, its own small job.
- [x] **J10 (R3): Crestmont's Flats' two bare blocks** (2026-12-09, night 17 pass 3: not lots for sale, the Drive's blocks' bare backs behind the boutiques; garden courts, coral.ts `COURTS`; the lawns' outlines are still square inside their hedges, for the R3 sweep) (the hunt, 2026-11-25, `c-flats-air` [330,80,110] to
      [375,0,10]): two whole blocks of plain lilac paving with a couple of trees. Check first whether they're the game's
      lots for sale (lots don't move or change price): if so, dress them as plots waiting to build (hoarding round,
      worn gravel, a site board with no words); if not, R3.
- [x] **J11 (R1): a flat grid patch on Crestmont's hillside** (2026-12-09, night 17 pass 6: a vineyard, crestland.ts `VINEYARDS`; its rows now along the contour, their ends wandering) (`c-hills-air` [300,110,-120] to [380,0,-260]): a
      flat green grid (a vineyard?) lies square on the slope west of the hill road, its edges cut straight. Rows that
      follow the ground's contours, posts and a wandering edge, or gone.
- [x] **J12 (R3): Sunridge's greens between the cul-de-sacs** (`s-air` [180,85,30] to [180,0,-80]): the greens the
      cul-de-sacs back onto are open lawn with nothing on them; footpaths through (the "nowhere a dead end" rule:
      each cul-de-sac's path to the next street), trees in groups, a bench. Done 2026-11-26 (`sungreens.ts`): the
      greens open onto Mesa Drive after all; footpaths from Saguaro and Palo Verde Courts' circles to it, bollards,
      a bench each, 11 trees in groups; no lot taken (the owner's call). Ocotillo Court's circle is boxed in by lots.
- [x] **J13 (R1, small): Sunridge's back-yard patios** (`s-street` [150,4,-60] to [200,1,-75]): pale bare slabs; a
      paving joint pattern or a darker border.
- [x] **J14 (R1): the big dark hall by The Trenches' river** (2026-12-10, night 18 passes 2 to 3: Club PULSE; its walls were H3's, its roof now dressed: the fly tower's rooflights and membrane, the sky deck's boards, dance floor and benches, plant) (the hunt, 2026-11-25, `t-air` [-70,75,250] to
      [-40,0,160]): a huge dark box with a flat plain roof and no detail, between the riverside road and the terraces.
      Find what it is first (its file and plan); R1: roof plant, skylights, a parapet with coping, its walls broken up.
- [x] **J15 (R1/R3): The Trenches' riverside parks and the plaza by the tower** (2026-12-10, night 19 pass 1: the slab was a commons skate spot whose coping and paint were near-only, now drawn at every distance with a kerb and scuffs; the "parks' inner lawns" are outer.ts `PADS`, the game's district plots and lots, which don't move: handed to J16, one look for every empty lot) (`t-air`): the two parks' inner lawns
      are flat raised squares with nothing on them, and the plaza east of the tower has a bare pale slab structure (a
      skate spot?). R3 for the lawns (paths, groups of trees, a mown edge); R1 for the slab (ramps, rails, coping).
- [x] **J16 (R3, check first): empty lots city-wide, with J10** (done 2026-12-12, night 21 pass 1: they're the districts' plots, outer.ts `PADS` of kind `plot`, empty for good since Build mode retired; each drawn as a site waiting to build, the lots with the game's buildings left as they are) (`d-air` [90,90,140] to [40,0,40]): downtown's empty
      lots read as plain green squares with a lighter inner square, as Crestmont's Flats' bare blocks do. If they're the
      game's lots for sale (they don't move or change price), one look for every empty lot: a low fence or hoarding, worn
      ground, a site board with no words. One job with J10.
- [x] **J17 (R1, small): the elevated railway's underside in The Trenches** (2026-12-11, night 19 passes 4 to 5: the el's spans given stringers, cross-beam ribs and bearings; the view's pale slabs were Trench Avenue station's platform, given a fascia beam, ribs and a conduit; its canopy's underside left for R1's sweep) (`t-high` [-101,5,181] to [-70,1,170]):
      the deck's underside and beams are plain slabs seen from first-floor height; ribs or a bearing line under each pier.
- [x] **J18 (R1): the air base's apron and its buildings** (2026-12-11, night 20 pass 2: the apron already had its joints and stands from H7 and the polish, but thin; the buildings' windows were near-only: the tower base's and fire station's windows all round and their roofs dressed at every distance, the stands' lines wider) (the hunt, 2026-11-25, `e-airbase` [-200,140,-280] to
      [-230,0,-500]): the apron is one plain lilac slab, the buildings beside it bare boxes with flat roofs, the
      hangars beyond faded shapes. R1: the apron's joints, stand markings and tie-downs; the buildings' doors, roof
      plant and trim (`docs/military-plan.md`'s look).
- [x] **J19 (R1/R3): the mall's car park** (done 2026-12-12, night 20: pass 4 the islands planted from the air; pass 5 the slab south of the multi-storey made its forecourt) (`e-mall` [110,90,-20] to [30,0,-100]): the planting islands are bare
      brown soil, and a big empty dark slab lies south of the multi-storey. Planting in the islands (low shrubs, a tree
      each), the slab given its use or its edges.
- [x] **J20 (R1, small): the Docks' warehouse roofs** (2026-12-11, night 19 pass 6: a stone coping, two rows of rooflights, vents, the plant at every distance) (`e-docks` [-250,95,320] to [-320,0,210]): five plain flat dark
      roofs; roof lights, vents, a parapet line.
- [x] **H6 (R1): the south yards' featureless boxes**, part 1 (2026-12-04, night 14 pass 1): the two lock-up rows by
      the railside walk and the truck depot's office (southfield3d.ts `dress()`): a darker plinth, a gutter along the
      back with downpipes, near, the cladding's joints and the roof sheets' ribs; the office windows on every face, a
      canopy over its door and a unit on its roof. Cameras: `south-band`; close, `lockups` [160,8,240] to [170,1,256],
      `office` [136,6,208] to [146.5,1.5,217.5].
- [x] **H6b (R1): the big plain shed in the `southfield` view** (2026-12-05, night 14 pass 4): measured, the works
      is a small body at its lot's east end; the big shed beyond the warehouses is the bus depot's (`DEPOT_SHED`),
      seen from behind: a 40 m blank cladding wall. Its plinth carried round the sides, high windows in each bay and
      on the sides, a gutter with downpipes, two back doors under canopies, and near, the cladding's joints
      (southfield3d.ts, the depot's site).
- [x] **H5 (R1): The Block's courtyard, raw colours** (2026-12-05, night 14 pass 6): its paving, plaza, grass and
      court drawn in their own hex colours, against the palette rule. Now from palette.ts (the paving `STONE.edge`, the
      plaza `STONE.kerb`, the grass `COVER.planted`, the court a new `COURT`, the same blues), and near, the paving's
      joints, a 1.2 m slab grid kept out from under the plaza, grass, court and playground (theblock.ts). Camera:
      `block` [-112,9,176] to [-96,0,196].
- [x] **The hunt of Endswood, Aldwyn's Green and Lot 9, part 2** (2026-11-24, night 3 pass 2: Lot 9 by day, Endswood
      and Aldwyn's Green from the air at night; J9 and J3's night side logged; the Green reads well at night). The
      on-foot shots stood inside things (`h-highroad-foot`, `h-lot9-foot`): retaken with the next hunt here, on the
      streets' own points. Its cameras, as part 1 left them: Lot 9 from the air and on foot, the night shots, and
      the on-foot shots retaken (`h-highroad-foot` stood inside a building). The cameras, for `SHOTS_EXTRA`:
      `h-ends-air` [-40,95,300] to [-55,0,395]; `h-circus-foot` [-92,1.7,402] to [-66,5,392]; `h-green-air`
      [-200,75,355] to [-200,0,455]; `h-church-foot` [-228,1.7,474] to [-205,5,462]; `h-council-air` [-300,60,320] to
      [-255,0,430]; `h-lot9-air` [-70,75,445] to [-70,0,545]; `h-lot9-foot` [-82,1.7,520] to [-58,1.5,540].

## Track C: the motorway exits (signed off by the owner, 2026-11-21)

`docs/exits-plan.md`, signed off as written: nine exits become four
interchanges with two-lane slip ramps, frontage roads, a three-lane deck and
the high-tech kit. Order: from the first pass after the first night's list (J1, J2, the south
hunt), one phase or lettered step a pass, in the plan's order (1, 2a, 2b, 3a...). The new
interchanges stay behind `?exits=new` until Phase 7. Each pass follows the
exits plan's own rules on top of this plan's; Phase 7's snapshot rewrite is
the owner's, on purpose, for the ramps and exits only. Track A's sweeps and
the hunt carry on between exit phases (alternate passes).

- [ ] Phase 1: the standard as rules and tests
- [ ] Phase 2: the interchanges as data (2a, 2b)
- [ ] Phase 3: the deck widened to three lanes (3a, 3b, 3c)
- [ ] Phase 4: the interchanges drawn (4a north, 4b east, 4c south, 4d west)
- [ ] Phase 5: clearing the way (metro portal frames, fence, hedge, props)
- [ ] Phase 6: traffic, taxis, walking, driving (6a, 6b, 6c)
- [ ] Phase 7: the switch (signs, high-tech kit, snapshot, old ramps and 6A
      retired)
- [x] Phase 8: polish and phones (closed 2026-12-19, the owner's call: `hw-x1` 248 and `hw-x4` 236 accepted)

## Level 1: the safety net (bugs and tests)

Most of these are from the polish plan's §8 and §11 (2026-11-05). Check each
one is still open before fixing it.

- [ ] Corner shops redraw on their own: `save.corners` in tycoon-ui's
      `shown` string (polish §8).
- [ ] "Dorras taken" counts fight purses, delivery bonuses and mission
      rewards (polish §8).
- [ ] The Vault's worth counts the bikes' mods and the fight styles
      (polish §8).
- [ ] The varsity's first-person sleeves are cream, as the wardrobe has
      them (polish §8).
- [ ] The billboard's "EIGHT STATIONS" loses its number (polish §8: boards
      carry no numbers).
- [ ] WebGL context loss: stop the loop and the sound, and show the no-3D
      card's text with Reload (polish §11).
- [ ] Lazy chunks that fail to fetch: one helper that shows a toast and
      retries, used by every dynamic import in walk.ts (polish §11).
- [ ] Tests: timings for each file in the reporter; `cityPlan()` and the
      routes cached across routes.test; motionmatch.test's wall-clock
      assertion made a ratio (polish §11).
- [ ] The 14 small DOM-free modules without a test get one (polish §11).
- [ ] Smoke's `station` scene stalls now and then in a full run on the software renderer ("along the hall
      and down the escalator", 2026-11-22); passes run alone. Find why (a wait too short under load) and
      fix the scene's timing, not by loosening what it checks.

- [x] **The car's push-out off Westlake's long edge wall differs with the nearby solids from with all of them**
      (found 2026-11-25 by J3's checks): `tests/boxgrid.test.ts` "driving: a car only given the boxes near it..."
      fails at run 29, step 0, near (-122.35, -8.4) beside the thin wall [-123.36, -9.6, -98.09, -9.3] (25 long, 0.3
      thick), which the grid does return: with all boxes the car's pushed to z -8.13, with the near ones it stays at
      -8.58. Passes on main only because the test's seeded start spots fall elsewhere; J3's new solids (shrubs,
      bollards) shift the seeded draws so this spot comes up. A latent bug in `stepCar()`'s push-out or `reachOf()`,
      not in J3: find it and fix the code (never the test); J3 merges after. Done 2026-11-26: the start was in the lake
      (the owner's call (a): the check's starts kept out of the water), and the lake's walls fixed (#279).

## Level 2: speed and phones

- [ ] Ticks that never check distance get gated on a shared `near()`: the
      Armoury's flags, landmark particles, the Emporium's LED wall and
      hologram, the airport, resorts, strip marks, Liberty Bridge, the metro
      (polish §11). Measure on `?bench`.
- [ ] Pins: no style writes while hidden; traffic lights: `setColorAt`
      only when one changes (polish §11).
- [ ] The boot's headroom: the routes fetched as a JSON asset instead of a
      string in the JS (polish §11; no behaviour change).
- [ ] Bench views for the mall, Sunridge, Southfield, Lot 9's tunnel, the
      river, the swing bridge and the two bridges (polish §11), so later
      speed work can be measured.
- [ ] Phone far-view: the open views toward the 350-draw aim
      (`docs/phone-far-plan.md`, "Where it ended"). Hidden-object culling is
      the owner's call, so it goes to **Waiting on the owner**. Smaller wins
      inside the plan's rules are fine.

## Level 3: visual polish

- [ ] A z-fighting sweep: the review shots (`npm run shots`, `npm run
      seams`) at every district, fixing faces less than 5 mm apart.
- [ ] Cut-out signs seen through buildings: `occlude()` where it's missing.
- [ ] Every menu and card at 320 / 375 / 768 / 1024 / 1440 and phones on
      their side: no sideways scroll, no overlap, no text clipped.
- [ ] Bloom: nothing large passes the threshold (night shots of each
      district).

## Level 4 and on

The run that finishes Level 3 writes Level 4 here. It comes from what the
earlier levels measured and found: the worst `?bench` views, the slowest
tests, the shots with the most seams. The same three kinds of work only.
Each later level does the same.

## Waiting on the owner

(Questions the loop couldn't answer itself. The owner answers here, or in a
session.)

- **Exits 8c: which phone-tier draw target for the interchanges? (2026-12-13, night 22 pass 1.)** The exits plan
  holds the interchange views to "today's `hw-exit`" on the phone tier. Measured (#469): `hw-exit` was 199 draws on
  2026-11-21 and is 232 now; the interchanges are `hw-x1` 265, `hw-x2` 240, `hw-x3` 231, `hw-x4` 252. The whole city
  has grown since (the median view +11.5, the highway's views away from any interchange +22, `hw-river`). Sites in a
  tile share one batched draw per material, so merging sites won't find 32 to 66 draws. Which do you want?
  (a) hold them to today's `hw-exit` (232): 8c trims `hw-x1` and `hw-x4` (shared materials, the sign atlas and kit
  boards folded together), then the review shots and Phase 8 closed; (b) hold them to the 199 written in the plan:
  phones lose some of the kit and signs at the interchanges (the gantries' panels, the chevrons, the smart gantries'
  heads) until they fit; (c) accept the numbers as they are and close Phase 8 with the shots. Recommended: (a).
  **Owner's answer (2026-12-17): (a), target 232.** 8c holds the interchange views to today's `hw-exit`, 232 draws
  on the phone tier: trim `hw-x1` (265) and `hw-x4` (252) by sharing materials and folding the sign atlas and kit
  boards together, then the review shots and Phase 8 closed. (`hw-x2` 240 and `hw-x3` 231 measured 2026-12-17.)

- **Main's build is over the full-tier texture budget (2026-11-21, pass 2).** Brutalist plan
  Phase 2 (#238) added about 70 KB of textures (the bridges' painted block names and the gallery
  sides' wall row), putting `texFull` 23 KB over 4955 KB on GitHub. Which do you want?
  (a) the brutalist plan's session trims its own new textures (a smaller name sheet, the gallery
  row sharing an existing one); (b) revert #238 until it fits; (c) raise `texFull` to about
  5040 KB on purpose (your call only, in `scripts/budget.mjs`). Until one is done, every loop
  pass stops at rule 1.
  **Owner's answer (2026-11-22): (a).** The brutalist plan's session trims its own new
  textures back under 4955 KB; the loop waits for that build to pass.
- **Main's build fails again: the golf course's arrival (2026-11-23, pass 1 of the night).** The golf
  branch reached `main` at 21:14 (pushed straight to main). Two things then fail on GitHub:
  1. The texture bake stops before painting anything: its rich save now reaches the golf course's
     ground, which needs `golfbake.ts` loaded first. A one-line fix (as the tests and the seams
     report already do) is in draft PR "Loop (needs owner): the build: golf's texture bake and the
     texture budget", checked here: the bake paints 204 textures.
  2. With the bake fixed, `texFull` is 5044.1 KB of 4955 (89 KB over; `texLow` 3372.4 of 3450 is fine).
     The one new texture is the golf turf (976 x 1428, about 126 KB); without it the set is 4918 KB.
  Which do you want? (a) the golf session trims its turf (about 1 pixel a tile on the full tier,
  as phones have now: about 32 KB, fits); (b) another district trims its textures by 90 KB or
  more; (c) raise `texFull` to about 5060 KB on purpose (your call only, in `scripts/budget.mjs`).
  Until the build passes, every loop pass stops at rule 1; the bake fix merges with your answer.
  **Owner's answer (2026-11-24): (a).** The brutalist plan's session applied it with the bake fix: the turf is
  a pixel a tile on both tiers (488 x 714), merged with the estate's Phase 7a.
  (Also from this pass: Riverside Raceway's Phase 4a broke the build's typecheck with an unused
  constant: I ran plain `tsc`, not `npm run typecheck`, which adds `--noUnusedLocals`. Another
  session fixed it at 21:14; the kart passes run `npm run typecheck` from now on.)

- **The box grid's driving check, and J3 (2026-11-25, night 4 pass 2).** The check
  (`tests/boxgrid.test.ts`, "driving: a car only given the boxes near it...") starts each car "outside every
  building, as in the city", but checks only the city's solids: not the lake, the river or the Docks' basin, which
  the step adds itself. J3's new solids shift its seeded starts so one lands in Westlake's lake, open water at
  (-120.4, -67.9), where no car can be; pushed out of the water there, the car crosses the lake's strips to the shore
  60 tiles away in one step, beyond the nearby boxes' reach, so the two runs differ. The test's own premise is that
  starts are where a car can be. Which do you want? (a) the test also keeps its starts out of the water (`inLake`,
  `inWater`, `inBasin`; the same checks, the same rules for the step), then J3 merges; (b) the step's push-out made
  to cope with a car started in water (a bigger change to drive-sim.ts for a case the city never makes); (c) J3 without
  solids for its shrubs and bollards (walkable through). The loop doesn't change a test's rules without you.
  **Owner's answer (2026-11-26): (a).** The check's starts keep 1.4 clear of the lake, the river and the basin;
  J3 merges with it.
  Found on the way, its own fix (draft PR "Loop: the lake's car walls..."): since the redesign gave the lake coves,
  each row's single strip walled the land between its arms too (249 land samples walled, 12 after, at the shore).
- **J12, Sunridge's greens: a way in means taking a lot (2026-11-26, night 5 pass 4).** The two greens
  between Saguaro, Ocotillo and Palo Verde Courts are the insides of blocks, ringed all round by the back walls
  of the courts', Mesa Drive's and the Parkway's lots (`s-air`): no street, path or gap reaches them. A footpath
  through to the next street means giving a lot's width to it, which moves what exists. Which do you want?
  (a, suggested) one lot at the end of each green becomes a footpath (a 3 m path with low walls, bollards at each
  end; the lot's house goes; the snapshot's lots updated on your say), then the trees in groups and a bench;
  (b) leave the greens as private common land, only trees in groups (no path, no bench); (c) drop J12.
  **Owner's answer (2026-11-26): (a); then, told the greens do open onto Mesa Drive (this note was wrong): paths with
  no lot taken.** Built that way (`sungreens.ts`). **Taken out (2026-11-29, the owner's call):** Sunridge's
  Phase 8 (`docs/suburb-plan.md`, PR #224 revived) walls the courts' block's land in as gardens; the owner chose
  the gardens over the greens, so no footpath through there (an exception to the rule, noted in CLAUDE.md). Don't
  rebuild J12.
- **J8b, the field hedges west of the bungalows (2026-11-29, night 8 pass 3).** They are Endswood's old field lines
  (`south.ts` `HEDGES`): five lines that stop short of each other in open grass, so they close no fields (not solid:
  you walk and shoot through them). Which? (a) join them into closed fields, gapped for streets and footpaths, a field
  gate here and there, nothing removed (the loop's suggestion); (b) remove the lines that close nothing, keep those
  along lanes; (c) join them and give each field its own ground (ploughed, pasture, hay meadow). J8b waits on this; the
  loop goes on down the board.
  **Owner's answer (2026-11-29): (a)**, join them into closed fields, nothing removed.
- **J2 (R2), the dropped kerbs at Crestmont's estates' gates (2026-11-29, night 8 pass 5).** The sidewalk is part of
  each block's raised slab (`PLAN.slabs`, built in the boot by streetplan.ts; groundheight.ts walks on it), and the
  gates are only known in Crestmont's chunk (estates.ts), so a real drop means notching the boot's slabs (the walk
  there changes: down the ramp, not over a 0.15 edge) and moving the gates' positions into the boot. Which? (a) a
  crossing in paint only now: the drive's stone carried across the sidewalk to the kerb, the sidewalk's line scored
  through it, a pale apron edge on the kerb; no drop, the walk unchanged (rule 1's district style; rule 2 waits); (b)
  the full drop: the gates' positions into the boot, the slabs notched, the walk and its tests updated (a bigger job,
  over passes); (c) leave Crestmont's estates and go on with the sweep elsewhere (Sunridge first).
  **Owner's answer (2026-11-29): (a)**, a crossing in paint only, the walk unchanged.
- **The phone graphics memory card (210 MB to 150 MB), 2026-11-30, night 9 pass 3.** The way back under 150 MB is
  the performance plan's items 5 and 6 (far districts let go on phones, far districts as simple blocks), now inside
  `docs/buildout-plan.md`, which is "Not started: Phase 0's questions are for the owner". Which? (a) answer the
  buildout plan's Phase 0 first, then the loop builds items 5 and 6 phase by phase (the loop's suggestion); (b) the
  loop builds item 5 alone now (phones drop a district's drawing when you're far from it, reload it as you come back),
  measured with memcheck, without the rest of the buildout plan; (c) leave it; the loop goes on to the next speed card
  (animations running out of sight).
- **The motion-capture trim (`run-long-2` out of the core pack), 2026-11-30, night 9 pass 6.** Moved to a lazy
  `runs` pack (draft PR on `loop/2026-11-30-n9-mocap`): the core 464 to 456 KB (the take is 2.2 s, 8 KB not the card's
  20). But tests/mocap.test.ts holds a rule: a lazy pack holds only clips searched by their own tag (crouch, standing
  jumps, stairs), so the main search never depends on a pack that may not be in; a run breaks it. Which? (a) drop
  `run-long-2` (the revamp found it the odd take: its shoulders don't turn against the pelvis), 8 KB off the core, the
  rule kept (the loop's suggestion); (b) keep it in the core and close the card; (c) allow a lazy pack of ordinary runs
  and change the test's rule (your call: it was set on purpose).

- **Exits 5, clearing the way: two calls on the Crestmont line (2026-12-03, night 13 pass 1).** On branch
  `loop/2026-12-03-exits-5` (draft PR "Loop (needs owner): Exits 5"): Westlake Gardens' wall stepped in where the north
  interchange passes, the wash short of the interchanges' land, General Aviation's fence and the airport's gateway clear,
  and the Crestmont line moved out from `o` 9.5 to 13 (it ran right over the north and east interchanges' new ramps,
  so portal frames couldn't give them headroom: the plan's other way). Two things follow from the move:
  1. Its east run now stands 3 inside the hills' foot (x 285): two pillars on ground 1 to 2 cm above flat, so the
     terrain test fails. (a) flatten a thin strip under the line at the foot, a few cm (suggested); (b) let the terrain
     test allow metro pillars on the hills; (c) keep the east run where it was and move only the north side (the east
     ramp stays blocked until Phase 7).
  2. Crestmont station, raised to 7.4 for the old slips (your call in 3b), drops back to 5.2 by itself now the line
     clears them. (a) let it drop back (suggested); (b) keep it at 7.4.
  **Owner's answer (2026-12-04): 1 (b), 2 (a).** And the two main-line pillars left in the west interchange's ramps
  (`s` 1280; a span of about 24 to clear them, the metro's limit 18): merged now, moved at the switch (Phase 7).

- **Exits 7a2: the new interchanges' streets clip a few things nothing checked them against (2026-12-06, by day,
  then the night's first pass).** 7a2a (draft PR "Loop (needs owner): Exits 7a2a", branch
  `loop/2026-12-06-exits-7a2`) makes the new interchanges the city's own street plan, routes and ground, retires the
  switch and the old ramps' drawing, and rewrites the snapshot for the ramps' streets only (22 old ramp streets out,
  6A's slips among them; the 32 new ramps, frontage roads and U-turn lanes in; nothing else moved). With them in the
  plan, the land tests now check them, which Phase 5 (solids and streets only) never did, and 18 tests fail. Most
  are tests written for the old ramps (to retire with them in 7a2b) or for the switch; the rest are real clashes:
  a Sunridge billboard on a ramp; trees standing on two ramps (about 30 fewer once kept off); a Trenches sidewalk
  corner and a Westlake verge bank at a ramp's edge; the north ramp `x1-cw-off` passing 1.5 to 3.8 up over
  Westlake's big block; the airport's land rectangle reaching under the south ramp; the hills rising 0.2 mm under
  an east ramp; a gap in the main line's metro pillars (22 to 46 apart). Fixing them moves existing things a
  little, which is the owner's call. Which do you want? (a) nudge each existing thing just clear (the billboard a
  few metres, trees kept off the new ramps, the sidewalk, verge and airport edges trimmed, the hills levelled under
  the ramp, the pillars re-spaced), with before and after shots of each before 7a2 merges; (b) shift the new ramps
  or frontage roads instead, keeping everything that exists exactly where it is (harder: the ramps are tied to the
  deck's third lane and the standard); (c) a full clearance survey first (a Phase 5b) listing every overlap with
  its size and a shot, each decided before any fix. Until then the exits wait at 7a2; the live site has 7a1.
  **Owner's answer (2026-12-08): (a).** Each existing thing nudged just clear of the new streets, with before and
  after shots of each, before 7a2 merges.
  **The metro, asked again (2026-12-08).** With the new plan the city's, metro.ts stood its pillars off the new
  frontage roads and ramps too, which left three spans over its 18: 24 where the main line crosses the north
  interchange on ns3, 23 at the exit 7 crossing (the owner's exception there was 19) and 23.3 along the west run at
  z 64.5. Choices: (a) keep the metro as it stands today for 7a2 (its pillars read the plan without the new
  interchanges until 7a3, which already has the west pillars); (b) allow up to 24 at the three crossings; (c) portal
  frames or extra legs between the new roads now; (d) hold 7a2 and do the metro first. **Owner's answer: (a).**
- **Exits 7a3, the metro's three long spans (2026-12-11, the loop).** Measured along the main line at the north
  interchange (ns3, x 64.5): from s 23 to s 45 there's no ground at all for a pillar or a portal frame's leg: the
  frontage road `x1-acw-front` (s 23 to 27) runs straight into the deck (s 28 to 40) and that into `x1-cw-front`
  (s 41 to 45). The nearest pillars that may stand are in ns3's median at s 22 and s 46: a span of 24, over the
  metro's 18, whatever is built. The exit 7 crossing (23) and the west run (23.3) are the same kind. Choices:
  (a) allow these three crossings up to 24 as named exceptions (as exit 7's 19 was), drawn with a deeper girder or a
  through truss over each so the long span reads as built for it, the metro then stood by the city's plan and the
  old ramps' data removed (suggested); (b) keep the metro's pillars by the plan without the new exits for good
  (`PLAN_BEFORE_EXITS` stays, and with it the old ramps' data the metro reads); (c) move the line at these
  crossings (a different street or a skew crossing: many knock-ons, stations and portals with it); (d) hold 7a3's
  metro half and go on with the frontage roads' sidewalks first. Until then the metro stays as it stands (the owner's
  (a), 2026-12-08). **Owner's answer (2026-12-11): (a).** Built the same day: see the exits plan's 7a3.

## The log

(One line for each run: the date, the item, the pull request, the numbers.)

- 2026-11-21, pass 1 (22:07): main's "Build site" #361 failed at typecheck after #238
  (`farLods` imported but unused in `index.ts` since the readout moved to `readout.ts`).
  Fixed by dropping the import (rule 1, #240); typecheck, lint, test, test:wide and build
  pass. **Correction (pass 2):** the local texture bake had not run (it needs
  `CHROMIUM_PATH=/opt/pw-browsers/chromium` in this container and exits 0 without it), so the
  budget's texture rows were never checked here. J1 moves on.
- 2026-11-21, pass 2 (23:07): "Build site" #362 (after #240) failed at the budget: `texFull`
  4977.5 KB of 4955 on GitHub (5023.8 KB here; `texLow` 3349.7 of 3450 is fine). The growth is
  #238's (brutalist plan Phase 2): a new painted sheet of the blocks' names for the bridges
  (`SIGN_TEX` in southblocks3d.ts, 512x640, 36 KB baked) and a new row in the shared wall atlas
  for the gallery sides (`brutalDeck` in infill.ts's `WALL_KINDS`). Trimming them is a change to
  owner-signed new art, and raising a budget is the owner's only, so the question is under
  **Waiting on the owner**. Nothing is live since #235 until main's build passes; rule 1 holds
  every later pass on this until it's answered.
- 2026-11-22, passes 3 to 6 (00:07 to 03:07): main unchanged and #363 still failing at
  `texFull`; each pass checked and stopped at rule 1. Nothing merged.
- 2026-11-22 (the owner, in session): the texture budget goes to the brutalist plan's session to
  trim (answer (a)); the Works Board's Ready column now sets the loop's order (rule 2).
- 2026-11-22, pass 1 (22:07): main green again (#243 trimmed the textures; builds #365 to #368 pass).
  J1 part 1 (R1 on the galleries and balconies, southblocks3d.ts `drawStep()`): the floor `DECK_FLOOR`
  a step lighter than the walls; the front upstand's dark coping and closed ends; near only, slab joints
  about every 1.2 m, a skirting 5 mm off the wall and a drip under the front. All plain colours (they share
  one paint), no new material or texture. Shots at Marten Court before and after (scratchpad).
  Draws not measured this pass (the near trims join each step's near part). Checks: typecheck, lint, test,
  test:wide, build, texture bake, budget (texFull 4918.2 of 4955, texLow 3310.2 of 3450, boot 762.1 of 775)
  pass; smoke 148 steps ok, the station's escalator step stalled once in the full run and passed run alone,
  the same on main and the branch (logged under Level 1 as flaky).
- 2026-11-22, pass 2 (23:07, started 23:28 after pass 1 ran long): J1 part 2 (R1 on the cores' landings, the
  bridges' floors and the podium deck, southblocks3d.ts `drawCore()`, `drawBridge()`, `drawDeck()`). Podium
  shot from above before and after: one flat grey slab, now a jointed 1.2 grid with a capped balustrade.
  Checks: typecheck, lint, test, test:wide, build, texture bake, budget (texFull 4918.2 of 4955, texLow
  3310.2 of 3450) and smoke (150 steps, none failed) pass. Draws not measured (plain colours, near trims).
- 2026-11-23, pass 3 (00:07, started 00:20): J1 part 3. On foot along Marten's floor-6 gallery to its link: the
  portal reads; the fault left was a landing post in the link's doorway at the tower, at all 15 links (drawn
  only, no solid, walked through). `landingPosts()` / `inDoorway()` (southblocks.ts, tested) leave those out.
  J1 done; R1's Endswood sweep ticked. Checks: typecheck, lint, test (with the new test), test:wide, build,
  texture bake, budget (texFull 4918.2 of 4955), smoke 150 steps, none failed.
- 2026-11-23, pass 4 (01:08): J2 part 1. Two hill drives shot where they meet their road: the paving ran over the
  road's edge line into the lane, and the road's wall stops square well short of each side. Part 1 draws the drive
  and its kerbs from where both edges clear the asphalt (mansions.ts `driveStart()`, tested); the walls are part 2.
  Checks: typecheck, lint, test (with the new test), test:wide, build, texture bake, budget (texFull 4918.2 of
  4955), smoke 150 steps, none failed.
- 2026-11-23, pass 5 (02:07): J2 part 2. The hill roads' walls left a whole piece out each side of a drive, stopping
  square short of it; now clipped to `DRIVE_CLEAR` (just past the drive's kerbs) and returned up the drive to its
  gate pier (`DRIVE_CHEEKS`; mansions.ts `onPad()`, `nearestDrive()`; tested: no wall over a drive or through a
  pier). Walls are drawn only. After shots at the same two drives: the walls turn in to the piers. Checks:
  typecheck, lint, test (with the new test), test:wide, build, texture bake, budget (texFull 4918.2 of 4955);
  smoke 148 steps ok, the station flake once more (L1), passed run alone.
- 2026-11-23, pass 6 (03:07): the board's next Ready card, Exits 1 (the exits plan's Phase 1, owner-signed): the
  standard as rules and tests, `exitstd.ts` (DOM-free) and `tests/exitstd.test.ts`. Nothing in the city reads it
  yet. Checks: typecheck, lint, test, test:wide, build and budget (no texture or drawing change; smoke not needed).
- 2026-11-23, night 2 pass 1 (22:07): rule 1, main's build failing since 19:27. The texture bake failed on the golf
  course's ground (fixed in a draft PR: the bake loads golfbake.ts first); with that, texFull is 5044.1 of 4955 KB
  (the golf turf, 976 x 1428). Both to Waiting on the owner; only this plan edit merged. Checks on the fix:
  typecheck, lint, build, texture bake (204 kept), budget (texLow 3372.4 of 3450 ok, texFull over).
- 2026-11-24, night 3 pass 1 (22:07): main green again (the owner's (a), applied with the bake fix by #269; builds
  #396 to #399 pass; the board's build card to Live, draft #267 superseded). The board's in-progress card, the hunt of
  Endswood, Aldwyn's Green and Lot 9 (never run: the first night's third pass took J1). Day shots from the air and on
  foot (seven cameras, six taken in the time): six finds logged as J3 to J8, a new model repair R3 (empty open patch);
  Lot 9, night and the on-foot retakes are its part 2. Nothing fixed (the hunt's rule). Plan only: typecheck, lint.
- 2026-11-24, night 3 pass 2 (23:07): the hunt of the south, part 2 (the board's top Ready card). Lot 9 from the air
  by day, Endswood and Aldwyn's Green from the air at night: J9 (Lot 9's bare pitches and square lanes) and J3's night
  side (the towers' lawn and podium unlit) logged; the Green reads well at night. Two on-foot cameras stood inside
  things, to retake on the streets' own points. Nothing fixed. Plan only: typecheck, lint.
- 2026-11-25, night 3 pass 3 (00:07): the hunt of Crestmont and Sunridge (the board's top Ready card). Day shots from
  the air over the Flats, the hills and Sunridge, and over Sunridge's back yards: both well built; four finds logged
  as J10 to J13 (the Flats' two bare blocks, a flat grid patch on the hillside, Sunridge's empty greens, its bare
  patios). Night shots not taken (both districts' lamps were checked by their own plans). Nothing fixed. Plan only:
  typecheck, lint.
- 2026-11-25, night 3 pass 4 (01:08): the hunt of The Trenches and downtown (the board's top Ready card). Day shots from
  the air over both and from first-floor height in each: downtown's plaza and streets read well; four finds logged as
  J14 to J17 (the big dark hall by the river, the riverside parks' bare lawns and a bare slab on the plaza, empty lots
  city-wide with J10, the elevated railway's underside). Nothing fixed. Plan only: typecheck, lint.
- 2026-11-25, night 3 pass 5 (02:07): the hunt of Uptown, Westlake and the civic quarter (the board's top Ready card).
  Day shots: Uptown from the air ([-60,110,110] to [-120,0,30]), Westlake Park from the air ([-60,90,-20] to
  [-120,0,-90]), City Hall's portico close up ([-140,5,-20] to [-140,4,-45]). All three read finished (the towers and
  plaza, the formal gardens, bandstand, lake and boathouse, the portico's columns, banners and lettering): no jobs
  logged. Uptown's street-level camera ([-50,6,30]) stood inside a raised walkway; retaken with the next hunt here.
  Nothing fixed. Plan only: typecheck, lint.
- 2026-11-25, night 3 pass 6 (03:08): the hunt of the Docks, the airport, the Neon Mile, the air base and the mall (the
  board's last Ready card). Day shots from the air of each: the Neon Mile and the airport read finished; three finds
  logged as J18 to J20 (the air base's bare apron and buildings, the mall car park's bare islands and empty slab, the
  Docks' plain warehouse roofs). Every district has now had its first hunt. Nothing fixed. Plan only: typecheck, lint.
- 2026-11-25, night 4 pass 1 (22:07): J3 (R3), the twin towers' lawn (the board's top Ready card): paths worn to
  1.1, a mown concrete edge, 31 low shrubs in 9 groups along the edge and at the towers' feet, 15 bollard lights along
  the paths, all solid (southyard.ts `SHRUBS`, `BOLLARDS`; tested; southblocks3d.ts draws them). After shots on foot
  and from the air read well; the bollards' heads too dim at night (to brighten). Checks: typecheck, lint, test:wide
  (2415 pass), build, bake; budget: texFull 4985.1 of 4955 locally (corrected: first logged as passing before its
  result was read; J3 adds no textures, to compare with main measured the same way); test fails one, the box grid's
  driving check (see Waiting on the owner). J3 in a draft PR; this plan edit only merged.
- 2026-11-25, night 4 pass 2 (23:07): the box grid's driving check (the board's top Ready card). Found: the failing
  start is in Westlake's lake (the test checks only the city's solids, not the water walls the step adds), and on the
  way the lake's car walls walling the land between its coves (fixed in a draft PR). Changing the test's starts needs
  the owner: to Waiting on the owner. Only this plan edit merged.
- 2026-11-26, night 5 pass 1 (00:07): the lake's car walls (the board's top Ready card): one wall per stretch of water
  a row, split at every stretch of land over 1.5 wide, so the land between the coves is open to the car again (land
  walled in: 249 samples to 12). Typecheck, lint, `npm test` and `test:wide` (2414 of 2414 each), the build and the
  bake pass; the budget's texFull reads 4985.1 of 4955 here, the same on a branch with no texture change, while CI's
  budget on main passes: a difference in this machine's bake, not either branch (J3's reading was the same). Merged.
  The driving check's starts in the water still wait on the owner.
- 2026-11-26, night 5 pass 2 (01:08): J6, Aldwyn's Green's back gardens (the board's top Ready card; J3 still waits on
  the owner, its driving check failing the same with the lake fix in). Built in a draft PR: `southgardens.ts` and its
  test (the test caught a shed in a neighbour's house at a bend: kept out in the code). Typecheck, lint, the gardens'
  and near tests pass; shots read as closed plots. The full checks (40 minutes) didn't fit: next pass.
- 2026-11-26, night 5 pass 3 (02:07): J6's full checks: `npm test` and `test:wide` 2416 of 2416 each, smoke fine, bootJs
  unchanged (771.9 KB: the gardens out of the boot); texFull the same local 4985.1 as main (CI's budget passes). Merged.
- 2026-11-26, night 5 pass 4 (03:07): J12, Sunridge's greens (the board's top Ready card). From `s-air`: both greens
  are block insides walled in by lots all round, so the path the job asks for would take a lot: to Waiting on the
  owner. Only this plan edit merged. (J6 live: Build site 415 green.)
- 2026-11-26, owner's session (04:10): J3 with the owner's answer (a): the box grid's driving check keeps its starts 1.4
  clear of the lake, the river and the basin; the lawn's bollard lamps their own brighter neon in a taller head (a
  night look: warm points along the paths, nothing washed out). Lint, `npm test` and `test:wide` 2417 of 2417 each,
  smoke fine, bootJs 772.4 KB (J3's solids); texFull the same local 4985.1 as main. Merged. J12, rechecked: the greens
  do open onto Mesa Drive (the night 5 pass 4 note was wrong); the owner's call: footpaths with no house taken.
- 2026-11-26, owner's session: J12, Sunridge's greens. Footpaths found across the courts' block from Saguaro and Palo
  Verde Courts' circles to Mesa Drive (1 m, a ginnel's width between the yards' walls), bollards at each end, a bench
  beside each, 11 trees in groups; all solid, in the chunk. The test caught the first path cutting a lot's corner by
  Saguaro's circle: the search now starts only from spots reached straight out from the circle.
- 2026-11-27, night 6 pass 3 (00:07): Ready empty (the flats card waits on the owner), so the plan's order: J1's
  umbrella entry ticked (done in its parts 1 to 3); J4, the bare concrete round the Circus, built in a draft (the ramps'
  walls stepped down at the street with handrails down them, the play area jointed paving, the games court surfaced and
  marked). Shots before and after. Full checks next pass.
- 2026-11-27, night 6 pass 4 (01:07): J4's full checks: lint, typecheck, `npm test` and `test:wide` 2430 of 2430, smoke
  fine, bootJs 772.5 KB, texFull 4036.7 of 4955 (main's textures trimmed since: in budget here now too). Merged.
- 2026-11-27, night 6 pass 5 (02:07): J4 live (Build site 428 green). J5, the ragged path by the Circus, built: the
  subways' mouth paths one lifted ribbon each with kerbs (they stood flat at the slab and the grass came through their
  edges). Shots before and after (`h-circus-foot`). Lint, typecheck, `npm test` and `test:wide` 2430 of 2430, smoke
  fine, bootJs 772.5 KB; this machine's bake varies between runs (241 files and 4036.7 KB last pass, 257 and 4985.1
  now) while CI's budget passes on main. Merged.
- 2026-11-27, night 6 pass 6 (03:07): J5 live (Build site 429 green). J7, St Aldwyn's churchyard wall and yews: the wall
  a plinth, courses and a coping; the yews rounded. Lint, `npm test` and `test:wide` 2430 of 2430, smoke fine, bootJs
  772.5 KB. Shots after (`h-church-foot`, the wall close). Merged (the pass ran to about 03:50).
- 2026-11-27, the owner (after night 6): J13 to Ready; the flats' Phases 4 (entrances, the existing block names) and 6
  (Kite Point's roof) to Ready; with Ready empty, carry on in the plan's order (J8, then J9).
- 2026-11-27, night 7 pass 1 (22:07): J13 (the board's top Ready card), Sunridge's back-yard patios: pavers in a darker
  border, their joints near only (sunyards3d.ts). Lint, `npm test` and `test:wide` 2430 of 2430, smoke fine, bootJs 772.5
  KB. Shot of an open patio close. Merged.
- 2026-11-28, night 7 pass 6 (03:07): J8, the bungalows' plots (council3d.ts `drawGardens`, drawing only): a back
  lawn, a low front hedge with gaps for the drive and a new path to the door, stained timber fences down both sides
  and across the back. Lint, typecheck, `npm test` 2432 of 2432, bootJs 768.6 KB, texFull 4331.4. Shots
  (`h-council-air` and a low one) after a fresh build (the first set ran on the old build and showed nothing new).
  The stray hedges beyond are split off as J8b. Merged (the pass ran to about 03:45).
- 2026-11-28, the owner (after night 7): J9 (Lot 9's pitches and lanes) first next loop night, in the plan's order;
  J8b (the stray hedges) after. J9 to Ready.
- 2026-11-28, the owner: every looks job (the hunt's H1-H19 and the sweeps) to Ready; the board's ranks kept as the
  order (J9, J8b, the sweeps, speed, exits, then the hunt's cards). Exits 2 ranked ahead of Exits 3. H9's gantry boards
  carry only district and place names already in the city, with arrows: no new copy, no numbers.
- 2026-11-28, night 8 pass 1 (22:07): J9 (the board's top Ready card, the owner's pick A), Lot 9 (lot9-3d.ts, drawing
  only): a low grit kerb either side of every lane (dropped where each drive meets it) with a worn verge behind it; the
  corners where the lanes meet rounded off in gravel (radius 2), the kerb and verge carried round; the five empty pitches
  a gravel pad worn into the grass round the old slab, the slab cracked, a hook-up post at its front corner. Checked
  clear of the homes, yards, poles and mailboxes. Lint, typecheck, `npm test` 2434 of 2434, `test:wide`, bootJs 755.7 KB,
  texFull 3383.2. Shots: `h-lot9-air`, a corner, an empty pitch. Merged.
- 2026-11-29, night 8 pass 3 (00:07): J8b needs the owner (join or remove the field hedges): to Waiting on the owner,
  its card to Needs you. J9 live (Build site 446 green). On to the board's next Ready card, R2.
- 2026-11-29, night 8 pass 3 (00:07): J2 (R2), Crestmont's estates' gateways, first look. The drive already stops at
  the sidewalk's back edge and the sidewalk runs on unbroken (rule 1 holds); what's missing is the crossing (rule 2):
  no scored joints, no dropped kerb, no apron. A first try drew a ramp and flares in estates3d.ts over the sidewalk:
  it lies under the sidewalk's own slab (top 0.15) and only a sliver showed, and the sidewalk there is wider than
  `WALK_W`. Not merged (branch `loop/2026-11-29-r2`, for reference). Next: find where the Flats' sidewalks are built
  (the blocks' outlines, `crestmont.ts` / the street plan's squares) and notch the kerb at each estate's gate
  (`rectToWorld(e, e.hc - GATE.half, ...)`) so the ramp replaces the slab's edge there, the walk over it unchanged.
- 2026-11-29, night 8 pass 4 (01:07): J2 (R2), traced, nothing drawn. A block in the street plan is a slab raised to
  `SLAB` (world.ts `tiledSlab()`) with a sidewalk ring `walk` wide just inside its outline (`ring()`) and the lot inset
  inside that; Crestmont's blocks (`CREST_BLOCKS`, `crestPoly()`) stand `WALK_W` back from the asphalt's edge, and the
  estates' lots start at the block's edge, so the drive's paving already covers the block's own ring. The lilac band
  between the paving and the road is a second band outside the block (the bays' code puts the kerb at the block's edge
  less `WALK_W`), drawn by the street's own drawing (not found yet; not crestwalk.ts, which is the Ridgeline footpath).
  Next pass: find that band's builder, notch it at each estate's gate, and draw the ramp and flares into the notch.
- 2026-11-29, night 8 pass 5 (02:07): J2 (R2) found: the band between the estates' paving and the road is the block's
  own raised slab (world.ts draws `PLAN.slabs[i]`, the block grown by its walk, as one box at `SLAB`; the lot laid on
  it 0.4 inside the block). A drop needs that slab notched in the boot: to Waiting on the owner. R2's card to Needs you.
- 2026-11-29, night 8 pass 6 (03:07): R1's sweep, The Trenches (the board's next Ready card, R2 waiting on the
  owner). No raised decks there (the towers aren't walked into); the bare walked surfaces were the yards' paths from
  the towers' doors (one flat colour) and the row houses' alleys: projects3d.ts lays each path in slabs (a joint about
  every metre, a line down each edge) and gives each alley a gully down its middle and darker edges, near only, in
  colours those sites already draw with (no new draws). Lint, typecheck, `npm test` 2434 of 2434, `test:wide`, bootJs
  755.9 KB, texFull 4331.6. Shot: Trench Houses 1's path. Merged.
- 2026-11-29, the owner (a loop run by day, "then keep going"): R1's sweep in Uptown first, then J8b (join the field
  hedges into fields) and R2 (the estates' crossings in paint only), then on down the board.
- 2026-11-29, a run by day (the owner's "keep going"), pass 1: R1's sweep, Uptown. The only bare walked surface was
  the sky deck on the spire (one flat decking colour; the plaza and Uptown North's square and walks are granite already,
  the restaurant terraces aren't walked): highrise3d.ts `skyDeck()` lays it in planks (a joint every 0.3, near only) and
  runs a dark skirting round the lift house's foot. Lint, typecheck, `npm test`, `test:wide`, bootJs 755.9 KB, texFull
  4331.6. Shots: on the deck and from above. Merged.
- 2026-11-29, a run by day, pass 2: J8b (the owner's pick (a), join into fields). The old field lines (south.ts
  `HEDGES`, untouched: the lanes were laid along them) joined by new hedges in fieldhedges.ts (DOM-free,
  drawing-only, on `DOM_FREE`): along both sides of Field Lane and Church Road and down the fields' east edge where the
  bungalows' land begins (wandering a little), each kept clear of every street, footpath, block and the brook, a field
  gate every 40 or so; the old lines' six loose ends carried on to them. Drawn with the old lines (south3d.ts).
  Tested (tests/fieldhedges.test.ts). Lint, typecheck, `npm test` and `test:wide` 2437 of 2437, bootJs 756.3 KB, texFull
  4331.6. Shots: the fields from the air and low. Merged.
- 2026-11-29, a run by day, pass 3: J2 / R2's sweep, Crestmont (the owner's pick (a): paint only). At each estate's gate
  (estates3d.ts) the drive's stone is carried across the sidewalk to the kerb (the block's slab, its kerb `WALK_W` out
  from the lot), the sidewalk's back and front lines scored through it, and the kerb's face dressed in the same stone
  over the drive's width, 5 mm proud of the slab's; the walk unchanged. Lint, typecheck, `npm test` and `test:wide` 2437
  of 2437, bootJs 756.3 KB, texFull 4331.6. Shots: the gate from above and low. Merged. Sunridge next.
- 2026-11-29, a run by day, pass 4: R2's sweep, Sunridge. A paint crossing as Crestmont's was built and checked (#311),
  then closed unmerged: #309 (Sunridge Phases 7 and 8, another session) had landed with the owner's call that
  Sunridge's driveways stop at the sidewalk (no aprons across it), the kerb a rolled one. Sunridge ticked as settled by
  that. Endswood and Aldwyn's Green next.
- 2026-11-29, a run by day, pass 5: R2's sweep, Endswood and Aldwyn's Green (the owner's pick: as Sunridge's, the
  drives stop at the sidewalk, the sidewalk unbroken). council3d.ts: at each bungalow's drive a dropped kerb in pale
  stone (palette `STONE.cap`) along the kerb over the drive's width and a flare each side, its face dressed, run between
  the kerb as found at each end (`kerbAhead()`, `onSlab()`); 12 of 18 (the rest have no sidewalk on one side). The
  semis have door paths, no drives; Degen's home has its dropped kerb already. Lint, typecheck, `npm test` and
  `test:wide` 2445 of 2445, bootJs 756.9 KB, texFull 4423.3. Shot: a drive from the road. Merged. Westlake next.
- 2026-11-29, a run by day, pass 6: R2's sweep, Westlake and the car parks and yards. Westlake and the civic quarter
  have no drives off a street (the police yard's gate opens on the ring walk). Shots of each car park's and yard's way
  in: the mall's car park meets its loop road, Lot 9's lane runs through its gate, the air base's and the airport's are
  roads; the Docks gate had the trucks over a full kerb: docksport3d.ts `drawGate()` now lays a dropped kerb in pale
  stone over the gate's width and a flare each side, its face dressed, the sidewalk unbroken. Lint, typecheck,
  `npm test` and `test:wide` 2450 of 2450, bootJs 756.9 KB, texFull 3474.9. Merged. Left in R2: "everything else".
- 2026-11-29, a run by day, pass 7: R1's sweep, Westlake and the civic quarter. The square is granite already and the
  park's ornate stone is its own plan's (docs/westlake-plan.md); the bare walked floors were City Hall's portico (its
  podium's top, one flat dark stone) and the courthouse's: cityhall3d.ts `flagstones()` lays each in flags about 0.9 m
  square, the joints near only, used by flank3d.ts for the courthouse. Lint, typecheck, `npm test` and `test:wide` 2451
  of 2451, bootJs 756.8 KB, texFull 4284.3. Shots: both porticos. Merged. The mall next.
- 2026-11-29, a run by day, pass 8: R1's sweep, Starlight Mall and Palm Court, and the hunt's H4 with it. The floors
  inside (mallkit.ts `FLOOR`) and the paving outside are textured already; the bare one was the multi-storey's top deck,
  one beige slab: mall3d.ts `multiStorey()` lays an asphalt wearing course in its barrier, the bays' lines as the
  ground's, a steel cap on the barrier and two lamp posts down its middle (lines and posts near only). Lint, typecheck,
  `npm test` and `test:wide` 2451 of 2451, bootJs 756.8 KB, texFull 4284.3. Shot: the deck from above. Merged.
- 2026-11-29, a run by day, pass 9: R1's sweep, the Docks and the airport. The Docks' quays are textured already (the
  ships' decks are H18's). The airport's departures drop-off was one flat lilac: airportgrounds3d.ts lays it in slabs, a
  joint about every metre each way, near only. Lint, typecheck, `npm test` and `test:wide` 2451 of 2451, bootJs 756.8 KB,
  texFull 4284.3. Shot: the drop-off on foot. Merged. Also: three of the R1 and R2 checklist lines had landed in each
  other's lists (the same district names in both); put back.
- 2026-11-29, a run by day, pass 10: R1's sweep, the Neon Mile. The walked bare surface was each resort's forecourt (one
  flat sand): resorts3d.ts `front()` lays it in slabs 1.5 square, the joints near only and under the drop-off's asphalt.
  The monorail's platforms aren't walked (no ground layer); the resorts' roofs are the hunt's H11. Lint, typecheck,
  `npm test` and `test:wide` 2455 of 2455, bootJs 757.4 KB, texFull 4347.8. Shot: Dragonspire's forecourt. Merged.
- 2026-11-29, a run by day, pass 11: R1's sweep, Sunridge (its own plan signed off through Phase 8, so only the shared
  amenities looked at). The club's pool deck was one flat colour: sunamenities3d.ts lays it in pavers 0.8 square, the
  joints near only and under the pools and their coping. Lint, typecheck, `npm test` and `test:wide` 2466 of 2466,
  bootJs 758.2 KB, texFull 4347.8. Shot: the pool yard. Merged.
- 2026-11-29, night 9 pass 1 (22:07): R1's sweep's last districts. Lot 9 was J9's; the air base's apron has its
  concrete joints already (airbasefield3d.ts, since the hunt's H7 was logged). Downtown: Liberty Bridge's approach
  paving and its high walkways' paving each one flat colour: libertybridge.ts lays them in slabs, a joint every 1.2 and
  1.0 across them following the deck's rise, near only (the first try put the walkways' joints on the truss under the
  paving: the shot caught it). The Emporium is its own plan's (docs/emporium-plan.md). Lint, typecheck, `npm test` and
  `test:wide` 2466 of 2466, bootJs 758.3 KB, texFull 4347.8. Shots: the approach and a high walkway. Merged. **R1's
  sweep done** in every district listed.
- 2026-11-29, night 9 pass 2 (23:07): R2's sweep, everything else. A search of the drawing for vehicle entrances off a
  street outside the districts already done found the High Road's petrol station (Kestrel Fuel), car wash and bus
  garage, each a forecourt behind a full kerb: highroad3d.ts lays a dropped kerb in pale stone over each frontage, in
  pieces about a metre long each at the kerb found there (the street curves), the sidewalk unbroken. Lint, typecheck,
  `npm test` and `test:wide` 2466 of 2466, bootJs 758.3 KB, texFull 4347.8. Shots: the car wash and the garage from the
  street. Merged. **R2's sweep done.**
- 2026-11-30, night 9 pass 3 (00:07): the board's top Ready card, phone graphics memory, needs the owner (its way is the
  buildout plan's, whose Phase 0 waits on them): to Waiting on the owner, the card to Needs you. Main green (Build
  site 472, #324).
- 2026-11-30, night 9 pass 4 (01:07): the speed card "animations running out of sight". Every file that registers a
  tick read: the polish plan's gates (`nearGate()`) hold for the landmarks it named; of the rest, most move a
  texture's offset or turn one thing a frame, and the monorail, the cable car and the Sky Wheel are seen across the
  city (gating them would freeze them in view). The one real cost found: the kart park's fans, every fan's matrix
  rewritten and uploaded each frame wherever you stood; kartpark3d.ts now gates it on the park (`nearGate()`).
  `?bench` isn't run here (no real device): its numbers want the owner's. Lint, typecheck, `npm test` and `test:wide`
  2466 of 2466, smoke fine, bootJs 758.3 KB, texFull 4347.8. Merged (night 9 pass 5).

- 2026-11-30, night 9 pass 6 (03:07): the speed card "motion capture: trim the core pack". `run-long-2` into a lazy
  `runs` pack built and checked (build, budget, the smoke's foot, stair and home-stairs scenes fine), but the mocap
  test's rule (lazy packs hold only tag-searched clips) fails: to Waiting on the owner, the code a draft PR, only this
  plan edit merged. Night 9 merged #324, #325, #326, #327.
- 2026-11-30, night 10 pass 1 (22:07): the speed card "start-up time" (the board's top Ready card; the phone memory and
  motion-capture cards wait on the owner). A baseline, the built site as a phone (390 x 844, touch, the software
  renderer) under `?fps`, two runs: boot 8.2 and 8.4 s to the first frame, of it build 6.3-6.5 s (work 5.4-6.0, tiles
  0.4), shaders 0.1, the sites at boot under 0.1 s. A CPU profile of the start: the street plan's code about 1.6 s of
  self time (four functions), the terrain's about 0.6, the golf course's lift (golflift) about 0.55, the character
  0.55, Uptown 0.35, three.js's geometry copies and matrices about 1.4, the garbage collector 0.6. Next pass: the
  same profile against a build with source maps to name them, then the biggest that can be computed once (baked) or
  later; measured again after.
- 2026-11-30, night 10 pass 2 (23:07): the start-up card. The profile against a build with source maps (built locally
  only, never committed) named the biggest: Sunridge's yards (sunyards.ts) about 1.1 s of the start, its `walls()`
  testing every point of every new wall against every wall laid so far (0.66 s), and `streetV()` stepping a lot's front
  a centimetre at a time (0.44 s). `walls()` now files the walls by tile (grown by the 0.3 it tests) and tests only a
  point's own tile's: the same 570 walls, hashed identical before and after. `streetV()` left (a faster one can't
  promise the same centimetre). Measured: the yards' module 13.2-13.9 s in Node before, 12.6-12.8 after; the whole
  start as a phone 8.7-9.1 s against last pass's 8.2-8.4, but main grew between (the boot 758 to 767 KB, other
  sessions' merges), so the like-for-like is the module's. Lint, typecheck, `npm test` and `test:wide` 2485 of 2485,
  bootJs 767.2 KB. Merged. Next: the street plan's faces (streetfaces.ts, streetplan.ts) and the terrain, about 1.2 s.
- 2026-12-01, night 10 pass 3 (00:07): the start-up card, the terrain. `heightAt()` weighed every level (the hills'
  mansions' pads, Crestmont's landmarks' ground) at every point; terrain.ts now files `LEVELS` by cell (each cell's in
  `LEVELS`' order, a level's rectangle grown by its ease) and the default call weighs only its cell's. The same heights
  (152,592 points hashed identical), the lookup 490 to 409 ms over them (less than the profile's 0.42 s for `hold()`
  promised: the rest of a height's work stays). Lint, typecheck, `npm test` and `test:wide` 2485 of 2485, bootJs
  767.3 KB. Merged. Next: the street plan's faces (streetfaces.ts, streetplan.ts), about 0.8 s.
- 2026-12-01, night 10 pass 4 (01:07): the start-up card, the street plan's helpers. Profiling who calls them put
  most of it (about 0.45 s) in Sunridge's yards: `streetV()` steps out a centimetre at a time to a lot's sidewalk
  edge, and the ground, turf and driveway ask for the same points again and again. Each lot now keeps the answers
  it has had (`seen` in `lay()`): the yards, walls and solids hashed identical, the yards' build 2.4 to 1.8 s in
  Node. Lint, typecheck, `npm test` and `test:wide` 2485 of 2485, bootJs 767.3 KB. Merged. Next: the rest of the street plan's callers (Sunridge's lots, about 0.1 s) and westlake.ts.
- 2026-12-01, night 10 pass 5 (02:07): the start-up card, Westlake's lake. `lakeDist()` and `inLake()` walked all
  480 points of the shore for every point asked (the park's trees, lamps, paths and ground: about 0.24 s of the
  profile in `inPoly()` and `distToLine()`). westlake.ts now files the shore by 4 m cell (`SHORE`): the inside test
  tries only the edges in the point's row, the distance searches cells ring by ring out from the point and stops
  once nothing further can be nearer. The same answers (214,280 points round the lake, a coarse grid 600 m out
  and points on and a hair either side of every shore point and edge's middle all hashed identical), 8.5 to 2.6 s
  over them. Lint, typecheck, `npm test` and `test:wide` 2485 of 2485, bootJs 767.8 KB. Merged. Next: the street plan's own `distToStreet()` / `pointAt()` and the wardrobe.
- 2026-12-01, night 10 pass 6 (03:07): the start-up card, Sunridge's verge. The next of the street helpers' callers
  in the profile (about 0.09 s): the gravel off the verge outside Sunridge's wall steps out 5 cm at a time while the
  land is open, measuring every Sunridge street and the fringe's path at each step. sunridge3d.ts now tries each
  one's box first (padded past how near counts: a point outside it is further, so not measured). The same answers
  (173,826 points out from every wall run, 0 differ), the test 2.3 to 1.3 s over them. Lint, typecheck, `npm test`
  and `test:wide` 2485 of 2485, bootJs 767.8 KB. Merged. Next: the street
  plan's own `distToStreet()` / `pointAt()` callers and the wardrobe.
- 2026-12-01, night 11 pass 1 (22:07): the start-up card, the wardrobe. A fresh profile of main (boot 8.1 s, build
  6.3) put the wardrobe's section lookup at about 0.5 s: `secAt()` copied and sorted a shape's sections at every
  ask, and the straps' torso test (`inside()` in `makeTorso()`, 22 halvings a point) made a new array each time.
  Each list of sections now keeps its sorted copy (`SORTED`, sorted again if the list grows) and the torso test
  works its section out in place. Every outfit's geometry at every detail level (3,725 geometries) hashed
  identical; the wardrobe's build 4.3 to 3.7 s in Node. Lint, typecheck, `npm test` and `test:wide` 2490 of 2490,
  bootJs 769.7 KB. Merged. Next: Sunridge's inside test (0.3 s) and the street
  plan's faces (about 0.6 s).
- 2026-12-01, night 11 pass 2 (23:07): the start-up card, Sunridge's inside test. A caller profile put most of
  its 0.29 s in `streetV()` still: each new ask steps out 1 cm at a time, testing the whole block outline at every
  step. sunyards.ts `alongLine()` now finds where the line crosses the outline's edges and tests the outline only
  within 3 cm of a crossing or where one lies between steps (between crossings the answer can't change); the steps
  themselves are unchanged. `streetV()` for every house at 107,030 points along their fronts hashed identical to the
  old code, and the yards, walls and solids too; the yards' build 1.8 to 0.6 s in Node. Lint, typecheck, `npm test`
  and `test:wide` 2490 of 2490, bootJs 769.7 KB. Merged. Next: the street
  plan's faces (`inside` and `distTo` in streetfaces.ts, `distToStreet()`, about 0.6 s).
- 2026-12-02, night 11 pass 3 (00:07): the start-up card, the crowd's crossings. A caller profile of the street
  plan's helpers put about 0.36 s in pedestrians.ts `crossingLinks()` at boot: every corner pair measured every
  road, and `nearestOn()` asked `pointAt()` every half tile along a street, each walking it from its start.
  Each road's box (padded past how near counts) is tried before it's measured, and each street keeps its
  half-tile points (`SAMPLES`). The crossings hashed identical for the walkers' blocks (17, 32 crossings) and a
  wider set of 111 blocks; that set 4.2 s to 0.25 s in Node. Lint, typecheck, `npm test` and `test:wide` 2491
  of 2491, bootJs 769.9 KB. Merged. Next: the south's ground (southground.ts,
  about 0.17 s).
- 2026-12-02, night 11 pass 4 (01:07): the start-up card, the south's ground. About 0.17 s of the street helpers'
  time was southground.ts testing Lot 9's fence (about 65 points) at every point of the ground near it, inside and
  distance, often twice a point. The fence's edges are now filed by 2-tile row for the inside test (`inLot9()`) and
  its distance comes from `nearLine()` (exact within 16, at least 16 beyond, where every use has eased to its full
  value). `southHeightAt()` and `landAt()` hashed identical over 1,437,354 points round Lot 9 and across the south's
  ground; 10.1 to 1.9 s over them in Node. Lint, typecheck, `npm test` and `test:wide` 2491 of 2491, bootJs
  770.1 KB. Merged. Next: the terrain (terrain.ts, hills.ts, ground.ts) and the
  rest of the profile's top.
- 2026-12-02, night 11 pass 5 (02:07): the start-up card, the ground's cover. Of the terrain's three in the profile,
  terrain.ts `bedAt()` is already filed by cell and hills.ts `swell()` is plain sums with nothing to keep; ground.ts's
  street verges (about 0.13 s) measured every stretch of a street for each point in its box. Each verge now files its
  stretches by 8-tile cell when first asked (`fileVerge()`, padded past the verge's wobbled reach: a stretch further
  off can't give any cover, `influenceAt()` gives none either way). `coverAt()` hashed identical over 982,016 points
  across the city; 1.34 to 1.13 s over them in Node. Lint, typecheck, `npm test` and `test:wide` 2491 of 2491,
  bootJs 770.2 KB. Merged. Next: the start-up card's remaining top is three.js's
  own work and kit.ts / tilebatch.ts (geometry merging): a look at whether it's worth going on, or closing the card.
- 2026-12-02, night 11 pass 6 (03:07): the start-up card, the south's lift. kit.ts `liftOnto()` (about 0.13 s in
  the profile) found each split face's corner among those already made by an "x,y,z" string, turning three floats
  into text at every corner. It now files them by position in number-keyed maps (x, then y, then z: the same
  grouping, 0 and -0 alike as their strings were). 902,487 vertices of planes, boxes and discs lifted across the
  south's ground hashed identical; the lift 1.43 to 0.87 s over them in Node. Lint, typecheck, `npm test` and
  `test:wide` 2491 of 2491, bootJs 770.2 KB. Merged. Next: what's left at the top is
  three.js's own work; the card is near its end (the owner's call: go on with tilebatch.ts, or close it).
- 2026-12-02, the owner's call on the start-up card: (a), close it and go on to Exits 2. Closed: #331-#335 and
  #346-#351, every one with the same output, the boot about 9.0 to 8.1 s on the headless phone run.
- 2026-12-02 (by day, the owner's call): Exits 2a, the north interchange as data. `exits2.ts` (DOM-free) lays it
  from where ns0 and ns3 cross the ring today: per carriageway a deceleration lane (55 and its 15 taper), a two-lane
  off-ramp 4.4 across down 80 at 4.75%, a one-way frontage road past both streets with a signal before each, an
  on-ramp back up and an acceleration lane (80 and 25); the gores, U-turn lanes under the deck, and the movements as
  links. Its four ramps meet every rule of the standard and clear every street; every movement works; what's in the
  way is listed by name in its test (the old ramps' piers for Phase 7; the metro, the gardens' hedge and one new
  find, a fringe piece, for Phase 5). Lint, typecheck, `npm test` and `test:wide` 2500 of 2500, bootJs 770.0 KB
  (exits2.ts isn't in the boot). Merged. Next: 2b, the east, south and west interchanges.
- 2026-12-02 (by day, the owner's call): Exits 2b, the other three interchanges as data. Each is laid from where its
  streets cross the ring on its own side (`crossingS(street, near)`, `SIDE_MID`: ns3 crosses on the north and the
  south). All sixteen ramps meet every rule of the standard and clear every street; the four keep the standard's
  spacing round the ring; every movement works in each. In their way, by name in the test: the old ramps' piers
  (Phase 7), the Crestmont line (north, east, west), Westlake Gardens' hedge, the airport's wall (east) and General
  Aviation's fence (south), and a second fringe piece (s 354, east), added to the plan's list for Phase 5. Lint,
  typecheck, `npm test` and `test:wide` 2501 of 2501, bootJs 770.0 KB. Merged.
  Phase 2 done. Next: Exits 3, the deck widened to three lanes (live: 3a the data, 3b the drawing, 3c the traffic).
- 2026-12-02 (by day, the owner's call): Exits 3a, the three-lane deck as data. `DECK3` (exits2.ts): three lanes each
  way, half 6.2, the lanes' middles (the third where the interchanges put it). Nothing drawn or driven on it yet:
  `HIGHWAY_HALF` is read by 25 files, so the width changes with the drawing (3b). Its test lists what a deck that
  wide reaches above its underside: only six of the metro's pillars, where the main line and the branch cross the
  ring (s 34, 1390, 660, 664); the old ramps' piers follow the deck out. The plan moves those pillars in Phase 5,
  after 3b would put the deck through them: the owner's call on the order. Lint, typecheck, `npm test` and
  `test:wide` 2506 of 2506, bootJs 770.1 KB. Merged.
- 2026-12-02, the owner's call on Exits 3's order: (a), the metro's six pillars by the crossings move first, then 3b.
  Tried alone: the north crossing's pair can't be placed until the old slips move out with the deck (a 21 span
  otherwise, over the metro test's 18). The owner's call: (a), the pillars move in the same change as 3b.
- 2026-12-02 (by day, the owner's calls): Exits 3b, the deck at three lanes each way, live. The owner chose (b), widen
  everything: the snapshot rewritten for the motorway, the old ramps and what they hit (no place, door, lot or unit
  moved). Westlake and The Trenches keep their edges (`BUILT_HALF`); what the moved old ramps hit was moved or
  answered one by one (Westlake's west corner, gate, ring walk and a lamp; two verges no longer gaps; a Trenches block
  corner; Sunridge's wash; a ramp lamp); the metro's crossing pillars past the wider deck, a portal frame for the
  Crestmont spur over exit 2's old slip (baked), Crestmont station raised and a span of 19 over exit 7 until the
  switch (the owner's calls). Lint, typecheck, `npm test` and `test:wide` 2572 of 2572 (with main merged in); smoke
  (car, metro, taxi, The Trenches, karts) fine; shots before and after shown to the owner. bootJs 773.8 KB of 775
  (this adds about 0.5, the spur's portals baked). Merged. Next: 3c, the traffic on three lanes.
- 2026-12-02, night 12 pass 1 (22:07): Exits 3c, the traffic on three lanes. routes.ts: a loop round the deck in the
  third lane each way (`THIRD`, `RING_ROUTES` 4 to 6), through traffic until Phase 6's interchanges make it exit-only
  and an entry lane; the old ramps still leave and join at the second lane. The routes test checks three lanes each
  way. Lint, typecheck, `npm test` and `test:wide` 2605 of 2605, smoke (car, taxi) fine, bootJs 774.1 KB. Merged.
  Phase 3 done. Next: Exits 4a, the north interchange drawn behind `?exits=new`.
- 2026-12-02, night 12 pass 2 (23:07): Exits 4a, the north interchange drawn behind `?exits=new`. exitswitch.ts (the
  switch, `EXIT_LANDS` written out and tested equal), index.ts turns it on, districts.ts `exits-north` loads
  exits3d.ts (a lazy chunk: nothing in the boot but the switch): the ramps (decks on piers, banks where low, asphalt,
  lines, parapets), the frontage roads (lines, kerb, sidewalk, signals), the U-turns, the gores and crash cushions.
  Lint, typecheck, `npm test` and `test:wide` 2606 of 2606, bootJs 774.3 KB (the switch: the drawing is lazy), shots
  behind the switch. Merged. Next: 4b, the east (and the exit-only arrows).
- 2026-12-03, night 12 pass 3 (00:07): Exits 4b, the east interchange drawn behind `?exits=new` (districts.ts
  `exits-east`, exits-east3d.ts calling exits3d.ts `registerInterchange()`), and the exit-only arrows down every
  interchange's exit lanes (near only). Lint, typecheck, `npm test` and `test:wide` 2606 of 2606, bootJs 774.4 KB.
  Merged. Next: 4c, the south.
- 2026-12-03, night 12 pass 4 (01:07): Exits 4c and 4d (both small), the south and west interchanges drawn behind
  `?exits=new` (districts.ts `exits-south`, `exits-west`). Lint, typecheck, `npm test` and `test:wide` 2606 of 2606,
  bootJs 774.5 KB. Merged. Phase 4 done. Next: Exits 5, clearing the way (live:
  the Crestmont line's pillars as portal frames, the hedge, fences, grit and fringe pieces in the new ramps' way).
- 2026-12-03, night 12 pass 5 (02:07): Exits 5 held (live; the owner to look at the four interchanges first). Took H19
  (Crestmont's houses on raised pads with raw sides): the mansions' pads have had terraced, planted banks since
  2026-11-18 (crestbanks.ts), before the hunt logged H19, so the villas it saw are likely others (the estates', estates3d.ts).
  A first look framed badly and ran out the pass. Logged only; H19 stays Ready. Next: H19 again, from the hunt's
  own camera, or the owner's call on Exits 5.
- 2026-12-03, night 12 pass 6 (03:07): H19 found. The mansions' pads read well (mown yards, planted borders, the
  banks' terraces: a look from 445, 26, -160 at mansion-1). What H19 saw is west of it: the domed house and the
  red-roofed villa on beige slabs whose sides stand plain above the grass (the same look's upper left, about
  x 300-350, z -180). Which module draws them, and their sides given walls or banks down to the ground, is the next
  pass's (too long for this one). Logged only; H19 stays Ready.
- 2026-12-03, day run (the owner: "A and b in one run"): H19 done. What read as raw slab sides was the mansions'
  bank walls: a plain beige face from the grass up, nothing at its foot. mansions3d.ts `drawBank()` gives each wall a
  darker plinth at its foot (sunk a little, so ground dipping under it meets stone) and, near, a thin proud course
  every half a metre up a tall face; the coping as before (not on phones). Same camera before and after (338, 16, -82
  to 386, 4, -114). One material more per bank site. Checks green; merged.
- 2026-12-03, night 13 pass 1 (22:08): Exits 5 needs the owner (two calls on the Crestmont line: Waiting on the owner);
  its work in a draft PR. Only this plan edit merged.
- 2026-12-04, night 13 passes 4 to 6 (01:07 to 03:07; the 23:08 and 00:08 passes missed while the worker was down): H7,
  the air base (the board's top Ready card past the exits' phases, which wait on Exits 5). Re-shot from the hunt's views
  and close: since the hunt the military plan gave the hangars doors, high windows and gabled roofs, the tower its glass
  cab, the apron its joints. What was left: the shelters (plain arches) get a dark olive frame round the doors' arch
  and, near, ribs every 4 down their length; the apron gets its markings (a yellow taxi lane, a lead-in to each
  hangar's doors, a white stop bar short of them), a hair over the joints (airbasefield3d.ts). No new materials.
  Typecheck, lint, test, test:wide, build, bake, budget (texFull 4459.5 of 4955), smoke pass. Merged.
- 2026-12-04, by day (the owner: "1b2a", then "merge now, pillars later"): Exits 5 done. The gardens' wall, the wash,
  GA's fence and the airport's gateway clear of the new ramps; the Crestmont line moved out to `o` 13; its pillars at
  the hills' foot allowed (held to 8 cm), Crestmont station back at 5.2; the west crossing's two pillars left for
  Phase 7. Checks green; merged.
- 2026-12-04, by day (the owner: "A", then "own file, switch only" and "three steps"): Exits 6a1 done. The street
  plan with the new interchanges in it as data (exitsplan.ts `exitsPlan()`): the old ramps out, the new ramps,
  frontage roads and U-turn lanes in, every movement driven on the plan's own graph in tests/exitsplan.test.ts.
  Nothing in the city reads it yet. Checks green; merged.
- 2026-12-04, by day (the owner: "A"): Exits 6a2, the first half. routes.ts works its graph out from any street
  plan (`routesFor()`), the city's routes exactly as before; 159 routes on the new plan, every new ramp, frontage road
  and U-turn lane driven (tests/exitsroutes.test.ts). Nothing in the city reads them yet. Checks green; merged.
- 2026-12-04, by day (the owner: "A"): Exits 6a2, the second half. The new plan's routes baked into a file of their
  own (`exits-routes`, bake.mjs `APART`, baked.ts `bakedApart()`), fetched only with `?exits=new`, when exitsroutes.ts
  (its own chunk) puts them in place of the city's (routes.ts `useTraffic()`); the main baked file unchanged, the boot
  0.2 KB bigger (the generator first slipped into the boot through the new chunk's import: its maker moved to
  exitsbake.ts, which only the bake loads).
- 2026-12-04, by day (the owner: "A"): Exits 6a3, the lights. The frontage roads' crossings give their traffic and
  the street's a phase each (`phaseAt()`, no arrows), the street's two crossings in step across the deck; a ramp meter
  at each on-ramp's foot (`METER`), which traffic and taxis wait at, on a pole of its own. Behind `?exits=new` only;
  the city's routes unchanged.
- 2026-12-04, night 14 passes 1 to 3 (22:11 to 00:50; the smoke run ran past its hour once and was run again): H6
  part 1 (the board's top Ready card past the exits, which alternate with Track A). The hunt's two long dark slabs are
  the lock-up rows seen from their backs, its grey cube the truck depot's office: each gets a darker plinth, a gutter
  along the back with downpipes, and near, the cladding's joints and the roof sheets' ribs; the office windows on
  every face, a canopy over its door and a unit on its roof (southfield3d.ts `dress()`; no new materials). The big
  plain shed is the works, the shared factory kit: split off as H6b. Typecheck, lint, `npm test` and `test:wide`
  2854 of 2854, build, bake, budget (bootJs 771.3 of 775), smoke pass. Merged.
- 2026-12-05, night 14 passes 4 and 5 (01:07 to 02:20): H6b (split from H6; a Track A card, as Exits 6b waits on the
  owner's word by day). Measured first: the works is a small body at its lot's east end, so the hunt's big plain shed
  is the bus depot's, seen from behind. Its brick plinth carried round the sides, high windows in each bay and on the
  sides, a gutter with a downpipe between bays, two back doors under canopies, and near, the cladding's joints
  (southfield3d.ts, the depot's site; no new materials). H6 (#380) live. Typecheck, lint, `npm test` and `test:wide`
  2854 of 2854, build, bake, budget (bootJs 771.3 of 775), smoke pass. Merged.
- 2026-12-05, night 14 pass 6 (03:07, run on past the hour for the smoke run): H5, The Block's courtyard (the board's
  next Ready card). Its paving, plaza, grass and court took hex colours of their own: now palette.ts's (the nearest
  stone and cover shades; the court's two blues kept as a new `COURT`), and near, the paving's joints on a 1.2 m grid,
  5 mm over it and kept out from under the plaza, grass, court and playground, which lie 6 mm up (theblock.ts). Looked
  at close: the paving reads as slabs, the joints stop clean at each. H6b (#381) live. Typecheck, lint, `npm test`
  and `test:wide` 2854 of 2854, build, bake, budget (bootJs 771.5 of 775), smoke pass. Merged.
- 2026-12-05, by day (the owner: "B", 6c before 6b; then "a", 6c in three steps): Exits 6c1, the new interchanges'
  ramps as ground and walls behind the switch. viaground.ts builds its ground from any set of ramps (the old ones by
  default, every export as before); `useGround()`, called by exitsroutes.ts with the new plan's ramp streets
  (`groundRamps()`), puts them in place of the old: their road at its height all the way down, their sides walled
  where they're off the ground (in pieces of half a unit: a box round a slanting piece would stand on the road), the
  deck's parapet open across each gore (`deckOpen()`, which the deck's drawing follows). Looked at behind the switch:
  the parapet stops at the gore's crash cushion. Typecheck, lint, `npm test` and `test:wide` 2870 of 2870, build,
  bake, budget (bootJs 772.9 of 775, 0.8 of it this), smoke pass (run on the branch, and again after main's Endswood
  and High Road work came in; main's pub after that, drawing only, re-checked without smoke). Merged.
- 2026-12-05, by day (the owner: "A", both behind the switch): Exits 6c2, the banking. banking.ts (DOM-free, loaded
  with the switch; only the hook, `EXITS_NEW.bank`, in the boot): the ring's four corners tilt 6%, eased in and out
  over 25; the new ramps tilt 4% at their one bend each, where they leave or join the deck's third lane (straight slips
  beside the deck otherwise), the outside up. The slope is a world-space vector: drive-sim.ts `bankRoll()` turns it
  into a tilt across the car whichever way it faces, drive.ts leans the body by it, and turning into the bank the grip
  holds (`BANK_HOLD`). Typecheck, lint, `npm test` and `test:wide` 2879 of 2879, build, bake, budget (bootJs 773.1 of
  775, 0.2 of it this), smoke pass (on the branch; main's Emporium change after it re-checked without smoke). Merged.
- 2026-12-05, by day (the owner: "A", a drive at each): Exits 6c3, the smoke drives. scripts/walk-smoke.mjs
  `exits-north`, `-east`, `-south`, `-west` behind `?exits=new`: the car brought to each drive's start (drive.ts
  `bring()` takes a height and moves the car you're in; walk.ts's `drive`, the headless checks' hook), up an on-ramp
  holding its lane, down an off-ramp to the ground, and at the north round the ring's banked corner, leaning 0.060.
  The first hook (a `driveFrom()` and two getters) put the boot 42 bytes over once main's pub came in; cut to one
  getter (no budget raised; the boot 774.5 of 775 with main's first person in). Typecheck, lint, `npm test` and
  `test:wide` 2892 of 2892, build, bake, budget, smoke pass (a full run's Emporium lift wait once timed out before
  main's merges: the rerun passed). 6c done.
- 2026-12-06, the night's last pass (the owner: "A", one step): Exits 6b, taxis and walking on the new plan.
  tests/exits6b.test.ts: with the switch a taxi drives from any place to any other on the new plan's roads, never an
  old ramp, to the kerb nearest it, and a long ride goes up a new on-ramp, waiting at its meter (taxis already read the
  switch's graph). The crowd crossed at 20 new places, the east and west frontage roads' lit junctions with no sidewalk
  drawn yet: pedestrians.ts `crossingLinks()` takes only a junction of the streets it's given, so it crosses where it
  does today until Phase 7. Typecheck, lint, `npm test` and `test:wide` 2910 of 2910, build, bake, budget (bootJs
  774.8 of 775, 0.1 of it this), smoke (the four drives and on foot) pass. Phase 6 done: next 7.
- 2026-12-06, by day (the owner: "A", Phase 7's split signed off, #399): Exits 7a1, the new interchanges on for
  everyone (`?exits=old` to compare until 7a2). The switch is read as the code loads, the site worker told before the
  city's chunk loads; with it on the old ramps, 6A's slips, their gantries, signs, piers' solids and lamps are left
  out, and the medians, stop lines, sound walls and world map follow the new plan. Fixed on the way: life.ts's spots
  and districts' cars worked out before the new routes were in; districts asked of the site worker before it was ready
  lost (a race the worker's new wait widened: the page hung). Review shots at the north interchange new and old.
  Typecheck, lint, `npm test` and `test:wide` 2912 of 2912, build, bake, budget (bootJs 754.7 of 775: two lazy kits
  no longer pulled into the boot by the chunking, 20 KB less), the full smoke run pass; after main's golf merge the
  four drives, on foot and golf again.
- 2026-12-06, night 15 pass 2 (the exits wait on the owner): H3, Club PULSE's back. Its back and far side, a blank
  navy block from the riverside park, dressed (avenue3d.ts `drawClub()`): the plinth, cladding and storey line
  carried round, panel joints (near only), two service doors under canopies with small warm lamps, three louvred
  vents, and a steel fire stair at the back's west end (two landings, a flight, a ladder to the roof, the drop ladder
  held up out of reach: nothing solid added). Shot from the park. Typecheck, lint, `npm test` and `test:wide` 2949 of
  2949, build, bake, budget (bootJs 748.5 of 775: the club's chunk is lazy), smoke (on foot, car, The Trenches,
  items, guns) pass.
- 2026-12-07, night 15 pass 3: H2, the wall's bare faces. Its city face dressed in the slab's one draw (wall3d.ts:
  vertex colours on its material, `TONE`): a darker plinth at the foot, the parapet's coping a shade lighter, and but
  on phones the panels' joints every 6 and the pours' lines every 4.5 up, a hair proud (about 12k triangles, no draw
  more). Shot at `wall-corner` on both tiers. Typecheck, lint, `npm test` and `test:wide` 2949 of 2949, build, bake,
  budget (bootJs 748.8 of 775), smoke (on foot, car, flying) pass.
- 2026-12-07, night 15 passes 4 and 5: H1, the horizon's hard-edged band. It was the far wall: hazed into the
  horizon's pale (the fog's colour), it stood against a sky already bluer a degree or two up (the dome's gradient), a
  pale strip with a hard top. Now far off the wall's top and its razor wire melt into the dome's own colour the way
  the camera looks (wall3d.ts `MELT`, `skyThere()`; sky.ts `SKY_NOW`, the dome's uniforms shared), so the band softens
  up into the sky by day and night; near, the wall is as it was. Left, a new job (H1b): the dark streaks low on the
  horizon in the countryside view are something else (lit cyan at night). Shots: countryside, harbour, wall-corner by
  day and night. Typecheck, lint, `npm test` and `test:wide` 2949 of 2949, build, bake, budget (bootJs 749.1 of 775),
  smoke (on foot, flying) pass.
- 2026-12-07, night 16 passes 1 and 2: H1b, the dark streaks low on the horizon (left by H1). Found by hiding the
  scene's meshes half at a time and reading the pixels back: the river's water. Its shader took no fog, so far off it
  stayed deep blue against the land paled by the haze, a dashed dark line on the skyline (its neon reflections cyan at
  night). world.ts `waterMat` now takes the city's fog and fades into the horizon's colour from 250 to 800 away (every
  water that uses it: the river, the lakes, the pools); near, as it was. Shots: countryside and harbour by day and
  night. Typecheck, lint, `npm test` and `test:wide` 2981 of 2981, build, bake, budget (bootJs 749.6 of 775), smoke
  (on foot, metro, flying) pass.
- 2026-12-08, night 16 passes 3 to 5: H10, the bare lots, its first half. The strip between the Docks and the highway
  (a broad flat green with three trees) is a fringe of its own, the first outside the ring (fringes.ts `REGIONS.docks`,
  `OUTSIDE`: kept off the Docks' land and the west interchange's, ending before the highway bends away so it stays
  within the fringes' reach; registered by docks3d.ts): the verges' brambles, gorse and grass tufts in clumps. Shot at
  `docks-highway` on both tiers. Left for the second half: the olive triangle under the monorail west of the Trenches'
  riverside park. Typecheck, lint, `npm test` and `test:wide` 2981 of 2981, build, bake, budget (bootJs 749.6 of 775),
  smoke (on foot, metro, car) pass.
- 2026-12-08, owner's session: Exits 7a2a, the new interchanges the city's own (#411). `PLAN` is `exitsPlan(cityPlan())`:
  the city's routes, net and ground take the new ramps and frontage roads; the switch, `?exits=old`, exitsroutes.ts,
  exitsbake.ts and the separate routes file gone; the snapshot rewritten for the ramps' streets and Westlake's block
  only. With the owner's (a) on the overlaps: the Sunridge and west billboards, trees, the airport's airside land,
  the east hills, Westlake's big block (`RAMP_STEP`), Bottom Street's row (`BY_RAMP`, its car parks kept 3 deep by
  grit.ts `carPark()`) and row W nudged just clear, each shot before and after (eight spots). With the owner's (a)
  on the metro: its pillars by `PLAN_BEFORE_EXITS` until 7a3 (three spans of 23 to 24 if stood by the new plan).
  Typecheck, lint, `npm test` and `test:wide` 2994 of 2994, build, bake, budget, full smoke (all four interchanges
  driven) pass. Next 7a2b, the old ramps' code and data removed.
- 2026-12-08, night 17 pass 1 (22:07): Exits 7a2b1, the old ramps' dead pieces removed (#432). 7a2b taken in slices: the
  old ramps' data still places the deck's piers, the fringes and the metro (the owner's (a) until 7a3), so this slice
  removes only what nothing live read: viaground.ts `rampAt()`, `DECK_GAPS` / `deckGap()`, the old walls, piers and
  `rampSegs()`; viadress.ts `RAMP_LAMPS`, `exitBadge()`; viasigns.ts `GANTRIES`, `RAMP_SIGNS`; their tests retired.
  Nothing drawn or solid changes. Typecheck, lint, `npm test` and `test:wide` 2993 of 2993, build, bake, budget
  (bootJs 751.4 of 775) pass. Next 7a2b2: the deck's piers and the fringes off the new ramps, shot before and after.
- 2026-12-08, night 17 pass 2 (23:07): main's "Build site" failed at typecheck after #432 (Exits 7a2b1): the imports
  the removed code had used were left behind (viadress.ts, viaground.ts, viasigns.ts; `noUnusedLocals`). Fixed by
  dropping them (#433). **Correction (pass 1):** its "typecheck" was a bare `tsc --noEmit`, which doesn't report unused
  locals; `npm run typecheck` does. Use the script, never a bare `tsc`. Typecheck, lint, `npm test`, `test:wide`,
  build, bake, budget pass.
- 2026-12-09, night 17 pass 3 (00:07): J10 (R3), Crestmont's Flats' two bare blocks (#435). Not the game's lots for sale:
  the Drive's blocks' backs behind the boutiques, bare slab (crest-0-1, crest-1-1, crest-1-2; crest-0-2's back is Via
  Coral's piazza). Each now a garden court (coral.ts `COURTS`, drawn by coral3d.ts): a paved walk along the shops'
  backs, a gravel path through to the far street with bollards at its mouth, a lawn closed by clipped hedges (broken
  for the path), trees in two groups, shrubs at its corners; hedges, trunks and bollards in `CORAL_SOLIDS`. Shot
  before and after at `c-flats-air` and a street view. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget,
  smoke (foot, walk, car) pass. Left for R3's sweep: the lawns' outlines still square inside their hedges.
- 2026-12-09, night 17 pass 5 (02:07): Exits 7a2b2 (#436). The deck's piers keep clear of the city's ramps (viapiers.ts
  `RAMP_PTS` from the plan's ramp streets) and the fringes' wash of the interchanges' land alone (`EXIT_LANDS` holds
  every new ramp); diffed before and after: the same 121 piers and every fringes list unchanged, nothing moves, no
  shots needed. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget pass. The old ramps' data now shapes
  only the metro (with `PLAN_BEFORE_EXITS`, the owner's (a) until 7a3).
- 2026-12-09, night 17 pass 6 (03:07): J11 (R1), the flat grid on Crestmont's hillside (#437): one of the hills'
  vineyards (crestland.ts `VINEYARDS`), its rows laid due east-west across a square rect whatever the slope, ending
  in one straight line. Now each row runs along the hill's contour at the vineyard's middle, clipped to a rounded
  outline inside its rect with its ends trimmed at random, drawn as rotated pieces with posts along it
  (crestgardens3d.ts); the rects don't move. Tested (rows square to the fall, inside, ends not in line). Shot before
  and after at `c-hills-air`. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot) pass.
- 2026-12-09, night 18 pass 1 (22:07): main's "Build site" for #437 (J11) failed at its last step, publishing to the
  `deploy` branch: GitHub refused the push (403); every check before it had passed. Re-run once (the failed job
  only): it passed, so it was GitHub's, not the code's, and #437 is published. No code changed. (Were it to 403
  again, the repository's Actions permissions would be the owner's to look at: hosting, not the loop's.)
- 2026-12-10, night 18 passes 2 to 3 (23:07, 00:07): J14 (R1), the big dark hall by The Trenches' river (#439): Club
  PULSE (avenue3d.ts `drawClub()`), its walls dressed by H3 (2026-12-06); what read as a plain flat roof from the air
  was its fly tower's top and the sky deck's near-black floor. Now: the fly tower's roof a membrane a shade off the
  walls with seams, two rows of rooflights in steel frames and a hatch; the deck's boards (a warm stained timber)
  with their joints, a tiled dance floor before the DJ booth (unlit, under the bloom), lounge benches along the side
  rails; plant units and a duct on the hall's bare strips beside the fly tower. Nothing solid added. Shot before and
  after at `t-air`, day and night, both tiers. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke
  (The Trenches, foot) pass.
- 2026-12-10, night 18 pass 4 (02:10): Exits 7a3, first slice: the new interchanges' ramps lit (#440). Dark at night
  since 7a1 (the old ramps' lamps went with them). viadress.ts `RAMP_LAMPS` again, laid along the plan's ramp streets:
  the side away from the ring, just outside the wall, every 22 up the raised stretch, at the road's height, the arm
  over the ramp; none over the deck, at grade or by a ground street; lit at boot (index.ts). Tested (every lamp by a
  ramp at its height, off the deck and streets, all four interchanges; lampfacing). Shot by day and night at the north
  interchange and the Sunridge view. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke
  (exits-north, exits-west, car) pass.
- 2026-12-10, night 19 pass 1 (22:10): J15 (R1), the bare pale slab by The Trenches' tower (#443): a commons skate spot
  (commons3d.ts `skate()`), its quarter pipes' coping, painted sides and tags all near-only, so from the air a plain
  slab. Now the coping and paint are drawn at every distance, with a dark kerb round the pad and scuffs where boards
  land. The hunt's "riverside parks' inner lawns" are outer.ts `PADS` (the game's district plots and lots: they
  don't move or change price), so they're J16's (one look for every empty lot), not R3 lawns. Shot at `t-air` and
  close by. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (The Trenches, foot) pass.
- 2026-12-11, night 19 pass 3 (00:10): Exits 7a3, the metro's spans, needs the owner (#444). Measured at the north
  interchange: no ground for a pillar or portal leg from s 23 to 45 (frontage road, deck, frontage road end to end),
  so the span is 24 whatever is built; the question under "Waiting on the owner". No code changed; the metro stays
  as it stands.
- 2026-12-11, night 19 passes 4 to 5 (01:10, 02:10): J17 (R1), the el's underside in The Trenches (#445). The el's
  spans (metro-draw.ts) had plate girders and bracing; under the deck now two stringers, cross-beam ribs between the
  girders (near only) and a bearing block under each girder at every pillar. The hunt's view (`t-high`) turned out
  to look up at Trench Avenue station's platform, a plain 0.3 slab on brackets: given a steel fascia beam along its
  outer edge (it shows), ribs between the brackets and a conduit run (near only: they don't show at that distance).
  Its canopy's pale underside is left for R1's sweep. Shot before and after at `t-high`, day and night. Typecheck,
  lint, `npm test`, `test:wide`, build, bake, budget, smoke (metro, The Trenches) pass.
- 2026-12-11, night 19 pass 6 (03:10): J20 (R1, small), the Docks' warehouse roofs (#446) (taken before J16 and
  J18 for the night's last pass: J16 is city-wide and to be split, J18 bigger than a pass). The five warehouses
  (docksport3d.ts `drawWarehouse()`) had a dark parapet and plant drawn near only on the full tier: now a stone coping
  along the parapet, two rows of glazed rooflights (unlit), a pair of vents and the plant at every distance. Shot
  before and after at `e-docks`. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot) pass.
- 2026-12-11, owner's session: Exits 7a3, the metro's half, with the owner's (a) (#449). The metro stands its pillars
  by the city's plan (metro.ts reads `PLAN`; its climbs and clearances the plan's ramp streets; `PLAN_BEFORE_EXITS`
  gone). Three spans over 18 where it crosses an interchange: 23 (north, ns3), 23.5 (exit 7), 23.3 (west run),
  `LONG_SPANS` to `SPAN.long` 24, each on a through truss along both edges (metro-draw.ts: the depth above the deck,
  the clearance over the highway unchanged). Nothing stands in the new ramps' way now (exits2). The metro tests
  hold every long span over an interchange's land; viaduct.test.ts's clearance and pillar checks read the city's
  ramps, not the retired ones. Shot before and after at the three crossings. Typecheck, lint, `npm test` and
  `test:wide` 3012 of 3012, build, bake, budget (bootJs 755.0 of 775), smoke (metro, exits-north, exits-west, tube,
  car) pass. Left in 7a3: the frontage roads' sidewalks; then the old ramps' data removed.
- 2026-12-11, owner's session: Exits 7a3, the frontage roads' sidewalks, the owner's "A" (#451). Their sidewalks were
  drawn (exits3d.ts) but walked at street level (sunk 11 cm) and the crowd never crossed at their junctions. Now
  groundheight.ts `onFrontWalk()` stands them at 0.14 on each road's side away from the deck, and life.ts gives
  `crossingLinks()` every street: 20 crossings back at the west and south interchanges, over the arterial only,
  never under a ramp or over a frontage road (tests/exits6b.test.ts, with the walked height). 7a3 done. Typecheck,
  lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot, walk, exits-west, exits-south, car) pass.
- 2026-12-11, night 20 pass 1 (22:10): Exits 7a2b3, the city plan no longer lays the old ramps (#456). `cityPlan()`
  laid them only for `exitsPlan()` to take out again; `PLAN` is the same byte for byte (hashed before and after).
  tests/exitsplan.test.ts now holds the base plan to no ramps at all. Found on the way: the old ramps' land still
  shapes The Trenches' land, the seams (`rampLand()`) and Westlake's outline by exit 8 (`quadrantEdge()`), so
  `RAMPS` stays until those move to the interchanges' land (a slice of its own, with shots). Typecheck, lint,
  `npm test`, `test:wide`, build, bake, budget pass. Nothing drawn or walked changed.
- 2026-12-11, night 20 pass 2 (23:10): J18 (R1), the air base's apron and buildings (#458). The apron already had its
  joints, taxi lane and stands (H7, the polish), and the tower and fire station their windows, but near-only or thin,
  so from the hunt's camera (`e-airbase`) bare boxes on a plain slab. Now at every distance: the tower base's window
  bands all round and plant on its roof; the fire station's window band round its sides and back, its roof a
  membrane with a rooflight strip and two plant units; the stands' lead-ins and stop bars wider (still faint from
  that high). Shot before and after. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot) pass.
- 2026-12-12, night 20 pass 4 (02:10; the 01:10 pass missed, the session's worker restarted): J19 part 1 (R1/R3), the
  mall car park's islands (#459). They were dressed (H4, the polish) but their hedges and shrubs near only, so from
  the hunt's camera (`e-mall`) bare brown soil. Now the beds are a low ground cover, mulch left in a ring round each
  tree, and the hedges along the bays drawn at every distance. Part 2, the empty slab south of the multi-storey,
  still to do. Shot before and after. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot).
- 2026-12-12, night 20 pass 5 (03:10): J19 part 2 (R1/R3), the slab south of the multi-storey. It lay bare between
  the multi-storey's south face and the loop. Now it's the multi-storey's forecourt (mall.ts `MSCP_YARD`): asphalt, a
  way in and a way out from the loop with a kerbed island between them (a pay booth, the barriers and ticket posts), a
  cycle shelter and motorbike bays west of the lanes, and a kerbed verge along the loop, planted, with four trees
  (`MALL_TREES`). Drawing only, no new solids. The surfaces, verge, island and shelter at every distance; the paint,
  arrows, barriers and stands near only. J19 done. Shot before and after. Typecheck, lint, `npm test`, `test:wide`,
  build, bake, budget, smoke (foot).
- 2026-12-12, by day (the owner's "A" to "move those land shapes next?"): exits 7a2b4, the exits' land the
  interchanges' (exitland.ts `rampLand()`). The seams keep The Trenches' ground off it (`inTrenches()` itself plain
  geometry: reading the street plan from trenches.ts made a cycle that hung the bake). Westlake's south-west corner
  square again, the old exit 8's quadrant the park's; its gate kept where it stood; the snapshot moved for Westlake's
  block alone (the owner's call). `quadrantEdge()` and the old land removed; the old `RAMPS` data next.
- 2026-12-12, by day (the owner's "Remove old RAMPS"): exits 7a2b5, the old ramps' data removed (viaduct.ts
  `RAMPS`, `QUAD`, `REACH`, `RAMP_GRADE`, `steepest()`, the cloverleaf's paths), the four tests of its shape with it,
  and the old fit script. The routes test's old-gap check keeps the place written down. 7a2b done; 7b1 next.
- 2026-12-12, by day (the owner's "Keep both, finish the RAMPS PR, then 7b1"; the setup session had relayed
  "signs first" to the same question, after the owner had answered it here): exits 7b1, the exits signed 1A to 4B
  (exitsigns.ts; viasigns.ts `GANTRIES`, `RAMP_SIGNS`; the world map's badges). The gantry's panel over the third lane
  first overhung the parapet by 0.15 (the test caught it): pulled in.
- 2026-12-12, by day (the owner's "then start 7b2, the kit"): exits 7b2, the kit (viakit.ts): smart gantries with
  lane signals, LED studs along the lane lines and gores, CCTV masts, curve chevrons round the ring's corners; drawn
  in the deck's own stretch sites, so no new sites.
- 2026-12-12, night 21 pass 1 (22:10): J16 (R3), the empty lots city-wide. Checked first: the plain green squares
  with a lighter inner square are the districts' plots (outer.ts `PADS` of kind `plot`), which Build mode's
  retirement left empty for good; the lots (garage, market, units, big lots) carry the game's buildings and are left
  alone. Each plot is now a site waiting to build (outerdress3d.ts `plotSite()`): worn gravel, bare patches, ruts in
  from a gate where its walk leaves (outerdress.ts `plotGate()`), a low timber site fence, a site board with no words,
  near only a spoil heap and weeds. Drawing only. Shot before and after. Typecheck, lint, `npm test`, `test:wide`,
  build, bake, budget.
- 2026-12-13, night 21 pass 2 (23:10, run on past the hour): Track C, exits 8a: a `?bench` view over each interchange
  (`hw-x1` to `hw-x4`). The headless bench (`SHOTS_BENCH=1`) built the city and then never reported, once in the full
  run (an hour's timeout) and once after; the phone tier's draws against `hw-exit` are left for 8b (a real phone's
  `?bench`, or once the stall is found). Typecheck, lint, `npm test`, `test:wide`, build, budget.
- 2026-12-13, night 21 pass 3: not started (pass 2 ran on to 00:58).
- 2026-12-13, night 21 pass 4 (01:10): H11 (R1 for roofs), the Neon Mile's bare resort roofs (the board's top Ready
  card). Every flat roof coped (resorts3d.ts `coping()`, set in from the edge so the roofline neon stays in front);
  each resort's top roof given a plant room, air-conditioning units and vents, each lower tower set-back (the gold
  tower's steps) a pair of vents (`roofKit()`), never under a higher part; podium roofs (pool decks) left as they are.
  Shot before and after (`east-strips`). Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot).
- 2026-12-13, night 21 pass 5 (02:10; started on the owner's "loop chases the stall" before the pass fired): Track C,
  exits 8b's measure. The headless bench's "stall" was the wait for every site at about 5 s a frame and 12 ms of
  building: index.ts `benchWaits` draws only every 10 s while it waits and gives each frame 40 ms (all built in 86 s,
  the whole run nine minutes). Phone tier: `hw-exit` 232 draws (199 on 2026-11-21's main, benched the same way),
  the interchanges 231 to 265, so 8b's target isn't met; 8c takes the draws down. Typecheck, lint, `npm test`,
  `test:wide`, build, budget.
- 2026-12-13, night 21 pass 6 (03:10): H12, the twin towers' skybridge in Uptown (the board's next Ready card): a plain
  dark box that read as floating between the shafts (`uptown-town`). Now floor and roof slabs wider than its glass, a
  lip on the roof and steel collars where it meets each shaft (every distance), mullions and a transom (near)
  (highrise3d.ts). Shot before and after. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot).
- 2026-12-13, night 22 pass 1 (22:10): Track C, exits 8c. Stopped for the owner: tiles merge sites into one draw a
  material, so the 32 to 66 draws over the written 199 can't be found by merging; the target to hold the interchanges
  to is the owner's ("Waiting on the owner"). No code changed.
- 2026-12-13, night 22 pass 2 (23:10): H14 (R2), part 1 of its three spots: the bends' outer sidewalks stopped a whole
  segment short of the roads they meet (by The Trenches' riverside park, `trenches-row`); now that segment is trimmed
  to the road's sidewalk (outer.ts `KERB_TRIMS`, 18 pieces city-wide, each a walkable block), drawn by world.ts. Of the
  other two: Westlake's west verge no longer ends open since its corner was squared (#461); Lot 9's raised slabs by the
  road west of Endswood's towers, still ending sliced, are left for part 2. Shot before and after. Typecheck, lint,
  `npm test`, `test:wide`, build, bake, budget, smoke (foot).
- 2026-12-14, night 22 pass 3: not started (pass 2 ran on to 01:04 after the layout test caught a trimmed sidewalk
  reaching into a Strip block).
- 2026-12-14, night 22 pass 4 (01:10): H14 part 2 (R2), done. The "slabs" by the road west of Endswood's towers are the
  Circus's subway ramps' parapets: J4 (2026-11-27, the day before the hunt) stepped their street ends down, but each
  still stopped at a cut face. Each now ends in a pier a hand wider and taller than the wall, with its own coping, its
  inner face kept inside the wall clear of the handrail (circus3d.ts). Shot before and after (close, by the Circus).
  Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot). H14 done.
- 2026-12-14, night 22 pass 5 (02:10): H13, the Docks quay's shapes that didn't read (`docks-highway`). The green
  block with a white cube was SEA MULE in the dry dock, its bridge glazed only on the far side: now glazed all round
  under a dark roof, a funnel aft and two hatch covers forward (docksport3d.ts). The tall dark box was the Docks
  metro station's stair tower, dressed only on its door's face: now a lit window slot up each other face and floor
  bands round it, every station's (metro-draw.ts). Shot before and after. Typecheck, lint, `npm test`, `test:wide`,
  build, bake, budget, smoke (foot).
- 2026-12-14, night 22 pass 6 (03:10): H15 (R1), Endswood's slab roofs. The row of identical green boxes was the sky
  gardens' planters, one every third point of the roof; they now run one or two lengths, with uneven gaps, heights and
  planting. The bare flat roof gains its membrane's lapped seams across it, a lift motor room on the middle line (with
  its door and vent), and vents and stacks at uneven spacing between the tanks and the dishes; near only, not on
  phones, no new material (southblocks3d.ts `drawStep()`). Shot before and after (over Linnet, Marten and Wren Courts).
  Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot).
- 2026-12-14, night 23 pass 1 (22:10): H16, the Circus's empty middle. The sunken plaza's floor was one plain paved
  disc with three bare planters, so from the street it read as a grey ring behind railings. Its middle is now a place:
  a stone star inlaid round a terracotta disc, a terracotta band inside the planters and another out by the lamps,
  uplights in the floor between the star's points (near only), and shrubs round each planter's tree. All flat: the
  test that keeps the plaza's middle clear to walk across stands (circus3d.ts `drawPlaza()`). Shot before and after
  (on foot by the Circus, and from above). Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke
  (foot).
- 2026-12-14, night 23 pass 2 (23:10): H18 (R1), the Docks ships' bare decks. ORCA STAR at the berth (the basin's
  only moored ship) had a deck that was just its hull's top and a bridge glazed only across its front. Now its deck
  is plated red oxide inside a white rim, with seams across it and two mooring winches on the forecastle (near), rails
  down both sides (near, full tier), a lip round the bridge at each deck, and the bridge and wheelhouse glazed round
  their sides and back (docksport3d.ts `drawShip()`). No new material. H17 (the "stadium" roof ring) skipped for now:
  the stadium was removed on 2026-11-22 and no view points at what the hunt saw, so its card asks for the spot first.
  Shot before and after. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot).
- 2026-12-15, night 23 passes 3 and 4 (00:10, 01:10): H10's second half, done. Pass 3 found the olive "triangle": a
  big flat vacant lot at street level in The Trenches' own land (`KEEPS` `trenches`, which is why the fringes'
  scrub never showed), east of the riverside's last block, between Trench Avenue and Southside Loop's curve, under
  the monorail. Pass 4 made it a fringe of its own (fringes.ts `REGIONS.trenches`, its scrub allowed inside that one
  keep, `INSIDE_KEEP`; registered from the riverside's chunk, its land grown to take it, districts.ts): brambles,
  gorse and grass in clumps, and a worn path from the corner of Trench Avenue and Trench Street 4 to the curve's
  sidewalk through a gap in its verge hedge (`LOT_PATH`, tested: on the lot, off every street and solid, both ends at
  a sidewalk). Shot before and after (`trenches-row`, and close). Typecheck, lint, `npm test`, `test:wide`, build,
  bake, budget, smoke (foot). H10 done.
- 2026-12-15, night 23 pass 5 (02:10): the hunt (Ready empty but H17), the north side and Westlake, by day: Stadium
  Road from over it and from high, Westlake's west verge, Uptown North, the civic square, the mall. Westlake's verge,
  Uptown North, City Hall's square and the mall read finished. Two finds, logged as jobs on the board: **H20 (R1)**,
  Northgate Air Base from the air: the barracks are plain grey boxes with bare flat roofs, and the parade ground a
  big blank pale slab (roof kit and edges, the square's markings and kerb); **H21 (R3)**, the stadium's old land
  along Stadium Road: a vast flat green with a few lone trees (paths, planting in groups, a use). H17 ("the stadium's
  bare white roof ring") closed: the stadium was removed on 2026-11-22 and no roof ring stands anywhere now; its land
  is H21. Fixes nothing (the hunt's rule).
- 2026-12-15, night 23 pass 6 (03:10): H20 (R1), Northgate Air Base from the air. Its blocks' roof units and the
  parade ground's painted lines were all near only, so from the air the roofs were bare slabs and the square blank.
  Now, on the full tier at every distance: each block's roof membrane (a paler field inside the darker cap at its edge) and its
  two units, and the drill square's border and saluting lines, widened to read from above; the ranks' markers stay
  near, phones as they were (airbase3d.ts `building()`, `parade()`; no new material). Shot before (the hunt's
  `north-air`, #479) and after. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot).
- 2026-12-15, night 24 pass 1 (22:10): H21 (R3), the stadium's old land. It was a vast flat field with a few lone
  trees, and the walk from Westlake Park's north gate crossed Stadium Road at its zebra only to set you down on it
  going nowhere. Now the field path (stadiumroad.ts `FIELD_PATH`) carries on from the zebra in gravel on the rolling
  ground, bending across the old land to the air base visitors' car park, with shrubs in groups of two or three along
  it either side by turns (near), the outskirts' trees keeping off it (landuse.ts), drawn in the park's chunk
  (stadiumgrounds3d.ts; the chunk's land grown to take it, districts.ts). Tested: from the zebra to the car park, off
  every street and solid and outside the base's fence. Shot before (the hunt's `stadium-road`, #479) and after.
  Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot).
- 2026-12-15, night 24 pass 2 (23:10): H21 (R3) step 2, done. The field round the new path was still a flat green;
  now six copses shape it (stadiumroad.ts `COPSES`: groups of shrubs, their bulk at every distance and smaller ones
  round the edge near, with one to three round trees each in the city's own greens), set away from the path, the
  road and the base (tested), drawn in the park's chunk (stadiumgrounds3d.ts). Shot before (step 1's) and after.
  Typecheck, lint, `npm test`, `test:wide`, build, bake, budget, smoke (foot). H21 done.
- 2026-12-16, night 24 pass 3 (00:10): the hunt (Ready empty), the south and east by day: the east strips, Crestmont's
  edge, Sunridge from over its loop, Southfield, Lot 9 and Harbour Bridge. The Neon Mile's strips, Sunridge, Southfield's
  park and yards, Lot 9's lawn by the towers and the bridge read finished. One find, logged as a job on the board:
  **H22 (R3)**, Crestmont's edge (`crestmont-edge`): a broad flat lawn between the monorail and the gated villas with
  only two palms and a lone tree on it (paths where people would walk, planting in groups, an edge where it meets the
  sidewalk). Fixes nothing (the hunt's rule).
- 2026-12-16, night 24 pass 4 (01:10): H22 (R3), Crestmont's edge. The broad empty lawn by the monorail is Crestmont
  station's own block (crest-0-0, kept for it), bare round the station's pillars and stair tower. Now a station garden
  (crestsites.ts `STATION_GARDEN`): a paved apron round the tower's foot, kerbed paths from it to the block's west,
  north and south edges (the sidewalks), and eight planted beds in groups either side (a stone kerb, soil, shrubs;
  flowers near on the full tier), tested on the block and clear of the paths and the station (crestsites3d.ts).
  Shot before (the hunt's `crestmont-edge`, #483) and after. Typecheck, lint, `npm test`, `test:wide`, build, bake,
  budget, smoke (foot).
- 2026-12-16, night 24 pass 5 (02:10): the hunt (Ready empty), by night: The Trenches meeting the south row, Uptown
  meeting the town, the Docks across the highway, the civic square, the mall and the east strips. City Hall, Uptown,
  the Neon Mile, the mall and the Docks read well after dark, and nothing large passes the bloom. One find, logged as
  a job on the board: **H23**, Club PULSE's riverside block (`trenches-row`, at night): a solid black mass, with no lit
  windows, wall lamps or glow, beside the lit park and the lot (a club's night face: lit openings, wall washes or a
  neon line along its roof edge, under the bloom). Fixes nothing (the hunt's rule).
- 2026-12-16, night 24 pass 6 (03:10): H23, Club PULSE's back by night. Its back and far side, the faces the riverside
  park and the lot see, had only two small door lamps, so after dark the hall was a black mass beside the lit park.
  Now the front's night dressing carries round: the magenta line along the parapet's back and far side, cyan under
  the back's coping, violet light behind the louvred vents' slats and a warm lit pane in each fire-stair door, all
  thin strips like the front's, under the bloom (avenue3d.ts `drawClub()`; no new material). Shot before (the night
  hunt's `trenches-row`, #485) and after, at night. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget,
  smoke (foot).
- 2026-12-16, night 25 pass 1 (22:10): the hunt (Ready empty), the outskirts by day: the countryside looking in, the
  highway's north-east bend, the south band, the strips south of the south row, Sunridge's wall and the wall's corner.
  The bend, Southfield's yards, the allotments, Sunridge and the wall read finished. One find, logged as a job on the
  board: **H24 (R3)**, the open land outside the highway (`countryside`): a vast flat green with only clumps of trees,
  no field pattern, so it reads as unfinished rather than as country (fields with hedgerows and gates, as the south's
  countryside has, kept off the country roads and the trees; a bigger job than most, perhaps in steps by side). Fixes
  nothing (the hunt's rule).
- 2026-12-16, night 25 pass 2 (23:10): H24 (R3) step 1, the countryside's north-west. The open land outside the ring
  was a vast flat green; now field hedges lay a pattern over the north-west, from the wall's corner in to the highway
  (countryhedges.ts `HEDGE_RUNS`: a loose grid of wandering lines, about 52 and 64 apart, cut wherever they'd meet a
  road, a keep, the air base's ground or the highway's reach, short leftovers dropped, a field gate in each long run;
  43 runs, about 3.7 km), drawn by the country roads' chunk (rural3d.ts: hedge boxes on the rolling ground, their
  lighter tops near, a round tree in them now and then, two greens so a tile's draws stay few). Not solid, as the
  fringes' scrub isn't. Tested: outside the ring and its reach, inside the wall, off every street, solid and the air
  base. Shot before (the hunt's `countryside`) and after. Typecheck, lint, `npm test`, `test:wide`, build, bake,
  budget (bootJs 759.2 of 775 KB, 0.6 more: the bundler shared part of the new rules file with the boot), smoke
  (foot). Next steps: the other sides of the ring.
- 2026-12-17, night 25 pass 3 (00:10): H24 (R3) step 2, the countryside's west. The hedges carry on from the
  north-west down the west side outside the highway to short of the river's banks (countryhedges.ts
  `HEDGE_SIDES.west`), the same rule and drawing; the golf course, which no keep holds, ruled out by name ahead of the
  north-east: 29 more runs, about 2.7 km (5.9 km in all), from x -753 in to -249. The test now checks every side laid
  has its hedges. Shot before and after (`west-air`, which turned out to look mostly at the kart park: the west's
  hedges lie beyond it, counted rather than seen). Typecheck, lint,
  `npm test`, `test:wide`, build, bake, budget, smoke (foot). Next: the north-east (round the golf course and
  Crestmont's hills) and the south (round its own field hedges, fieldhedges.ts), each with care.
- 2026-12-17, night 25 pass 4 (01:10): H24 (R3) step 3, the countryside's north. The hedges carry over the highway's
  top from the north-west to Crestmont and the golf course (countryhedges.ts `HEDGE_SIDES.north`): 76 more runs, about
  5.7 km (11.6 km in all), the air base's ground, the golf course and the stadium land's copses kept clear (tested).
  One crown green now in the hedges' trees, not two. Measured on the phone tier, `?bench` before and after (draws):
  `hw-x1` 265 and 265, `rural` 203 and 203, `north-road` 207 and 207, `outskirts` 397 and 397, `edge` 536 and 536;
  only `street` and `square` moved (+7 each, downtown, nowhere near a hedge: the run's loading), `sunridge` +1,
  `airbase-runway` -1. Shot before and after (`north-land`). Typecheck, lint, `npm test`, `test:wide`, build, bake,
  budget (bootJs 759.2 of 775 KB), smoke (foot). Left: the south, round its own field hedges (fieldhedges.ts), and
  Crestmont's and the airport's sides.
- 2026-12-17, night 25 pass 5 (02:10): H24 (R3) step 4, the countryside's east. The hedges lie over the open land
  beyond the airport, Crestmont and the golf course, from the golf course's south edge down to the wall
  (countryhedges.ts `HEDGE_SIDES.east`): 58 more runs, about 8.1 km (19.7 km in all). `?bench` on the phone tier
  against step 3's (draws): `hw-x2` 240, `hw-x3` 231, `hw-x4` 252, `airport` 222 and `golf` 201 all unchanged;
  `overview` +8 (the hedges seen from high), `drive` -6, and `street` and `square` back down by 7 each (step 3's +7
  was the run's loading, as thought). Shot after (`east-land`: a field pattern out to the wall). Typecheck, lint,
  `npm test`, `test:wide`, build, bake, budget (bootJs 759.2 of 775 KB), smoke (foot). Left: the south, round its
  own field hedges (fieldhedges.ts, Endswood's land).
- 2026-12-17, night 25 pass 6 (03:10): H24 (R3) step 5, the countryside's south, done. The hedges lie over the open
  land from the river's south banks down to the wall, west of the east's (countryhedges.ts `HEDGE_SIDES.south`), kept
  8 off the south's own field hedges (south.ts `HEDGES`, tested) as well as every keep: 119 more runs, about 17.5 km
  (35 km in all, every side of the ring laid). `?bench` on the phone tier against step 4's (draws): the interchanges
  `hw-x1` to `hw-x4` unchanged; `docks` +1, `drive` +2, `airbase-runway` +1, and `street` and `square` +7 each again
  (the run's loading, as both earlier steps showed). Shot before and after (`south-west`: fields where the green was
  bare; `south-band` unchanged). Typecheck, lint, `npm test`, `test:wide`, build, bake, budget (bootJs 759.2 of 775
  KB), smoke (foot). H24 done.
- 2026-12-17 (outside loop hours, during exits 8c): "Build site" fix. The raceway's merge (#457) left seven names
  declared and never read (kart-types.ts `CourseId`, kart-ui.ts `COURSE_IDS`, kartgrounds2-3d.ts `onHill`, and four
  imports or bindings in tests/groundheight, kart and kartvenue2), so the typecheck failed on `main` and no build went
  out. Removed them; nothing drawn or tested changes. Typecheck, lint, `npm test` (3069 pass), `test:wide`, build,
  bake, budget (bootJs 753.8 of 775 KB).
- 2026-12-17 (outside loop hours, the owner's "Start now" and "Far signs near-only"): exits 8c step 1. Small signs,
  murals, posters and painted marks are near only wherever they're added (kit.ts `NEAR_ONLY`, by site key; the
  landmarks' signs kept at every distance). `?bench` on the phone tier (draws): `hw-x1` 265 unchanged and `hw-x4`
  252 to 248, so neither at 232 yet; `lot9` -27, `uptown` -11, `hw-river` -12, `edge` -13, `docks` -5, the rest within
  the run's noise. Typecheck, lint, `npm test`, `test:wide`, build, bake, budget (bootJs 754.0 of 775 KB), smoke
  (foot). Next: a breakdown of `hw-x1` from the full bench (the earlier one misread a batch's distance).
- 2026-12-17, night 26 pass 1 (22:10): the hunt (Ready empty; exits 8c waiting on the owner), the Neon Mile and
  Sunridge by day: the Mile from the air, its boulevard on foot, the resorts from behind, Sunridge from the air, its
  Parkway on foot and the back yards against the mall. The boulevard, the monorail and the Parkway read finished.
  Three finds, logged as jobs on the board: **H25 (R1)**, the round gold resort's podium roof (`strip-air`): a wide
  bare grey slab between the tower and the monorail, no paving, planting or roof plant. **H26 (R2)**, the resorts'
  backs (`strip-back`): the towers stand straight on the paving with no base, lobby or service door, so they read as
  cut off. **H27 (R1)**, the strip between Sunridge's back walls and the mall (`sun-back`): bare purple ground with
  tan patches, no path, verge or planting. Fixes nothing (the hunt's rule).
- 2026-12-17, night 26 pass 2 (23:10): H25 (R1), Lava Lagoon's podium roof. The bare grey slab between the crescent
  and the monorail is a roof garden (resorts3d.ts `podiumGarden()`): a paved deck in metre rows clear of the tower and
  the pool deck, five raised planters of clipped hedging (the verges' greens) along its back and palms in tubs between
  them, all in the shared paint, so no new draws. Tested (tests/resorts.test.ts: over four fifths of the open roof
  paved, the planters there). Shot before (the hunt's `strip-air`) and after (`strip-air`, `strip-podium`). Typecheck,
  lint, `npm test`, `test:wide`, build, bake, budget (bootJs 754.4 of 775 KB), smoke (foot).
- 2026-12-18, night 26 pass 3 (00:10): H26 (R2), the Neon Mile resorts' backs. Every tower standing on the ground over
  15 high meets it on a base course (resorts3d.ts `baseCourse()`): granite, 3.2 high and proud of the wall, capped in
  stone, round its sides and back (not the front, where the doorway is), and on a box tower's back two service doors
  under canopies where nothing of the resort stands against it; all in the shared paint, no new draws. Tested
  (tests/resorts.test.ts: from behind, a ray at waist height meets the base course before the wall). Shot before (the
  hunt's `strip-back`) and after (`strip-back`, `strip-back-close`). Left for a follow-up: the stepped dark tower's
  lowest tier (under 15 high, so not taken) and the pyramid's foot. Typecheck, lint, `npm test` (3076 pass),
  `test:wide`, build, bake, budget (bootJs 754.4 of 775 KB), smoke (foot).
- 2026-12-18, night 26 pass 4 (01:10): H27 (R1), the strip between Sunridge's back wall and Palm Court. The gap of
  open land there (about 2.75 wide, x 102.75 to 105.5) had only the verge's wandering gravel spill, so it read as
  bare ground with tan patches. Where the open land outside the wall closes within 4 with a slab beyond, the verge's
  gravel now fills it from edge to edge (sunridge3d.ts `GAP`), with boulders and low shrubs along it. Tested
  (tests/sunverge.test.ts: over nine tenths of the open ground by Palm Court gravelled; fails without the change).
  The purple the hunt took for bare ground is mostly the fringe's footpath along the gap, which stays. The shrubs
  come out denser than meant, as a planted row (the bulges' clump rule fires too), left as is. Shot before (the hunt's
  `sun-back`) and after. Typecheck, lint, `npm test` (3077 pass), `test:wide`, build, bake, budget (bootJs 754.4 of
  775 KB), smoke (foot).
- 2026-12-18, night 26 pass 5 (02:10): the hunt (Ready empty; exits 8c waiting on the owner), Southbank Docks and
  Westlake Park by day: the port from the air, the quay, the warehouses from inland, the park over the lake and the
  grand terrace. The cranes, the stacks, the ship's decks and the park's planting read finished. Finds, logged as jobs
  on the board: **H28 (R1)**, the container ship's hull side (`docks-quay`): one flat navy face, no plating, draft
  marks or hawse. **H29 (R2)**, the Docks warehouses' loading doors (`docks-back`): flat black rectangles with no
  frame, shutter lines or dock leveller. **H30 (R1)**, Westlake's grand terrace floor (`park-terrace2`): a large plain
  tan face, no paving pattern. And the night's leftovers as their own jobs: **H26b**, the Neon Mile's stepped dark
  tower's lowest tier and the pyramid's foot (H26 took towers over 15 high only); **H27b**, the planted row in the gap
  by Palm Court thinned to clumps at no even spacing (the bulges' rule fires on the filled gravel's edge). Fixes
  nothing (the hunt's rule).
- 2026-12-18, night 26 pass 6 (03:10): H28 (R1), ORCA STAR's hull sides. Each was one flat navy face; now
  (docksport3d.ts `drawShip()`) plating seams every 3 m and a sheer strake a shade lighter (`PLATE`), white draft marks
  by the bow and the stern, and at the bow the hawse pipe with its anchor stowed (the anchor not drawn on the phone
  tier), all a hair proud of the side and clear of the name's panel; the shared paint, no new draws. Tested
  (tests/dockslife.test.ts: seams proud of both sides, draft marks by the stern). Shot before (the hunt's
  `docks-quay`) and after (`docks-quay`, `docks-hull`). Typecheck, lint, `npm test` (3078 pass), `test:wide`, build,
  bake, budget (bootJs 754.4 of 775 KB), smoke (foot).
- 2026-12-18, night 27 pass 1 (22:10): exits 8c step 2 (the owner's call, "probe the airliners"). A temporary bench
  log (never pushed) showed every fleet (the airport's four, the air base's four, your own aircraft) had run its
  update once, before its far piece came, and never again: their owners' ticks stop under reduced motion (as the
  bench runs) and the air base's past 500 m, so every aircraft kept all its near parts drawn from anywhere, 7 to 11
  draws a fleet. The switch now follows the camera: each fleet is on `EYE_WATCHERS` (lod.ts), asked by `updateLods()`
  every frame, and updates itself again where it stands when an aircraft should swap or its far piece has come.
  Tested (tests/aircraftfar.test.ts: a fleet updated once swaps to its far piece, and back, with the camera alone).
  `?bench` on the phone tier: 242 fewer draws over the 60 views; `hw-x4` 248 to 240, `hw-exit` 232 to 226, `hw-x2`
  -7, `hw-x1` 265 unchanged; `edge` -51, `airbase-runway` -36, `airbase-gate` -32, `home` -25, `outskirts` -24.
  Typecheck, lint, `npm test` (3079 pass), `test:wide`, build, bake, budget (bootJs 754.4 of 775 KB), smoke (foot).
  The earlier attempt (branch `fleet-far-switch`, in the ticks) is superseded.
- 2026-12-18, night 27 pass 2 (23:10): H29 (R2), the Docks warehouses' loading doors. Each was a flat dark panel;
  now (docksport3d.ts `drawWarehouse()`) a steel frame round each door, the roll-up shutter's slats near, a leveller
  plate let into the platform's edge before it, a yellow safety edge along the platform and a canopy over the run;
  the shared paint, no new draws. Tested (tests/dockslife.test.ts: a framed jamb and a leveller at every door of every
  warehouse). Shot before (the hunt's `docks-back`) and after (`docks-back`, `docks-doors`). Typecheck, lint, `npm
  test` (3080 pass), `test:wide`, build, bake, budget (bootJs 754.4 of 775 KB), smoke (foot). The container
  restarted mid-checks; the shots, tests and smoke were run again after it.
- 2026-12-19, night 27 pass 3 (00:10): H30 (R1), Westlake's grand terrace floor. The plaza was one plain tan face;
  its field is now laid in a chequer of dressed flags 0.9 a side on the stone, clear of the border and the fountain's
  inlaid ring (grandterrace3d.ts `terrace()`); the shared paint, no new draws. A first try at 1.2 flags with a wide
  clearance and a radial course round the ring left only five flags showing (and the course faced away after the
  frame's mirroring), so it was tightened before merging. Tested (tests/westlake.test.ts: the field alternates
  between flags and plain stone). Shot before (the hunt's `park-terrace2`) and after. Typecheck, lint, `npm test`
  (3081 pass), `test:wide`, build, bake, budget (bootJs 754.4 of 775 KB), smoke (foot).
- 2026-12-19, night 27 pass 4 (01:10): H26b (R2), H26's leftover. The base course (resorts3d.ts `baseCourse()`) now
  takes every resort tower standing on the ground over 10 high, not 15: the Golden Scarab's flanking pair (12) and Big
  City's brick tower (14.6), with service doors on their backs; and the pyramid's foot, round its sides and back. The
  shared paint, no new draws. Tested (tests/resorts.test.ts: the lower towers and the pyramid met before their walls
  from behind). Shot after (`strip-back`, `strip-back-close`). Close to, the pyramid's plinth reads as a long plain
  dark wall: a candidate for a later dressing. Typecheck, lint, `npm test` (3081 pass), `test:wide`, build, bake,
  budget (bootJs 754.4 of 775 KB), smoke (foot).
- 2026-12-19, night 27 pass 5 (02:10): H27b (R1), H27's leftover. The gravelled gap by Palm Court grew a dense row
  of shrubs, as the bulges' clump rule fired at every ripple of the filled gravel's edge; a filled stretch now takes
  its own rule alone, a clump every 3 to 5 metres at no even spacing (sunridge3d.ts). Tested (tests/sunverge.test.ts:
  between 4 and one per 2.5 metres of clumps along the gap; fails on the old row, which read as one long clump).
  Shot before (H27's after) and after (`sun-back`). Typecheck, lint, `npm test` (3082 pass), `test:wide`, build,
  bake, budget (bootJs 754.4 of 775 KB), smoke (foot).
- 2026-12-19, night 27 pass 6 (03:10): the hunt (Ready empty; exits 8c waiting on the owner), the airport and the
  golf course by day: the terminal from the air, the apron on foot, the course from over the clubhouse and the
  Knob's green. The apron, the jets, the course's greens, bunkers and paths read finished. Finds, logged as jobs on
  the board: **H31 (R1)**, the terminal's two great roofs (`airport-air`): plain white slabs with almost nothing on
  them (no plant, rooflights, seams or edge trim). **H32 (R1)**, the Golden Scarab's plinth (H26b's after,
  `strip-back-close`): close to, a long plain dark wall; a band, pilasters or a lit sign would break it. Fixes
  nothing (the hunt's rule).
- 2026-12-19 (outside loop hours, the owner's "probe hw-x1"): exits 8c step 3. A bench run naming every tile batch
  (never pushed) showed `hw-x1`'s extra draws are Starlight Mall's materials 235 to 300 off, about 15 each with its
  outline, and that the phone tier, which draws no shadows, had its tile batches split materials in two by casting.
  They no longer split when the tier has no shadows (tilebatch.ts `TILE_SHADOWS`). Tested (tests/tilebatch.test.ts).
  `?bench` on the phone tier: 335 fewer draws over the 60 views, every one down; `hw-x1` 265 to 252, `hw-x4` 240 to
  236, `hw-exit` 226 to 222, `drive` -22, `mall` -17, `square` -15, `edge` -12. Typecheck, lint, `npm test` (3083
  pass), `test:wide`, build, bake, budget (bootJs 754.4 of 775 KB), smoke (foot). Left: `hw-x1` 20 and `hw-x4` 4 over
  232, mostly the mall from afar (a far form for its sites would take it).
- 2026-12-19 (outside loop hours, the owner's "build a mall far form"): exits 8c step 4. Starlight Mall's buildings
  (the anchors, the hall, the porch and totem, the forecourt, the roofs' dressing) draw their detail near only and a
  far form in the shared paint past the tier's far (mall3d.ts `farAnchor()`, `farHall()`, `farPorch()`,
  `farForecourt()`). Tested (tests/mall.test.ts). `?bench` on the phone tier: 51 fewer draws over the 60 views;
  `uptown-north` -14, `hw-x1` 252 to 248, `hw-x4` 236 unchanged: from the north interchange most of the mall is
  inside the far line (its back about 60 off). Shots after: the mall near and from the interchange, phone set by day
  and night and the full set by day (the full set's night shots stalled and were stopped). Typecheck, lint, `npm
  test` (3084 pass), `test:wide`, build, bake, budget (bootJs 754.4 of 775 KB), smoke (foot).
- 2026-12-19 (outside loop hours, the owner's "accept and close 8c"): the exits plan closed. 8c accepted at what it
  measured (the phone tier: `hw-exit` 222, `hw-x1` 248, `hw-x2` 229, `hw-x3` 227, `hw-x4` 236; about 960 fewer draws
  over the bench's 60 views across 8c's four steps); 8b's review shots of each interchange by day and at night (the
  phone set) and the full smoke (327 steps, every scene passed, the station's escalator too, in about two and a half hours).
  Phase 8 ticked, the plan's row in docs/plans.md closed.
- 2026-12-19 (by day on the owner's "continue the loop"): H31 (R1), the airport terminal's roofs. The departures
  hall's wave roof was one plain white sweep and the concourses' barrel roofs plain too; now the wave roof has
  standing seams every 3 over its arch, a band of rooflights along its crest and a trim along its eaves (airport.ts
  `hall()`), and each barrel roof ribs every 3 and a rooflight strip along its crest (airportgrounds3d.ts
  `concourses()`), all in the shared paint (airportkit.ts `ROOF_SEAM`, `ROOF_LIGHT`), no new draws. Tested
  (tests/airfield.test.ts: a rooflight on each crest, ribs standing over the barrel). Shot before (the hunt's
  `airport-air`) and after. Typecheck, lint, `npm test` (3085 pass), `test:wide`, build, bake, budget (bootJs 754.7 of
  775 KB), smoke (foot).
- 2026-12-19 (by day on the owner's "continue the loop"): H32 (R1), the Golden Scarab's plinth (H26b's base course
  round the pyramid's foot read as a long plain dark wall close to). Its run is broken by stone pilasters every 3 or
  so and a gold band between them at its top (resorts3d.ts `baseCourse()`, the pyramid's alone); the shared paint, no
  new draws. Tested (tests/resorts.test.ts: from behind, some rays meet a pilaster well proud of the plinth). Shot
  before (H26b's `strip-back-close`) and after. Typecheck, lint, `npm test` (3085 pass), `test:wide`, build, bake,
  budget (bootJs 754.7 of 775 KB), smoke (foot).
- 2026-12-19 (by day, the owner's "hunt now"): the hunt (Ready empty), Uptown North and Lot 9 with the Field by day,
  on the phone set (the desktop set took over twenty minutes a view on the software renderer and was stopped after
  one): Uptown North from the park and on foot, Lot 9 from the south avenue, and the terraces seen from the Field.
  The towers, the cafés, Lot 9's tower and lawns and the terraces read finished. Finds, logged as jobs on the board:
  **H33 (R1)**, the beam over Uptown North's street (`north-street`, about -30, -60 looking north): a plain tan box,
  no joints, soffit or light. **H34 (R1)**, the long two-tone building beyond the terraces from the Field
  (`lot9-field`, from -150, 470 looking north-west): red and yellow walls with no windows or doors. Fixes nothing (the
  hunt's rule).
- 2026-12-19, night 29 pass 1 (22:10): H33 withdrawn, no repair. A probe of the scene at `north-street` (from -30, 2.2,
  -60) showed the hunt's camera stood inside tower `un-d1`'s base (highrise.ts: x -41.4 to -28.1, z -73.5 to -50), so
  the "beam" was that tower seen from inside its own walls, not anything a visitor meets (walk mode keeps them out of
  it). Plan edit only, no code changed. Next: H34. Main green (Build site for #515 passed).
- 2026-12-19/20, night 29 pass 2 (23:10, merged 00:08): H34 (R1), the long blank building beyond the terraces from the
  Field: close-up shots showed it was the High Road's Victorian rows seen from behind (Aldwyn's Green, by Sparkle Hand
  Wash), their backs plain brick. highroad3d.ts `backOf()`: each row's back a door and a kitchen window at the ground,
  two sashes a storey over, the parade's a long band, the boarded Duke's boarded; at every distance in the fronts' own
  glass, paint and stone (no new draws), their sills near only. Tested (tests/highroad.test.ts: from behind, at a sash's
  height, a ray meets glass proud of each row's back on both tiers; fails without the fix). Shot before and after.
  Typecheck, lint, `npm test`, `test:wide`, build, bake, budget (bootJs 754.7 of 775 KB), smoke (foot).
- 2026-12-20, night 29 pass 3 (00:10): the hunt (Ready empty), places not looked at for a while, by day on the phone
  set: the civic square and City Hall, Harbour Bridge from the south bank, Southfield's yards and park, the wall from
  its foot and the air base's main gate (the review views `civic`, `harbour`, `southfield`, `wall-foot`,
  `airbase-gate`). City Hall, the bridge and Southfield read finished. Finds, logged as jobs on the board (each checked
  first, after H33: a view can stand inside something): **H35 (tools)**, the `wall-foot` view shows nothing but flat
  grey, so its camera now stands inside or against something; re-aim it so the review shots see the wall. **H36 (R1, to
  check first)**, the air base's main gate from the road (`airbase-gate`): behind the barrier a dark blank wall fills
  the view under a plain grey beam; find what it is (the gate's leaf, the gatehouse or the perimeter wall) before any
  repair. Fixes nothing (the hunt's rule).
- 2026-12-20, night 29 pass 4 (01:10): H35 withdrawn and H36 (R1). H35: the `wall-foot` view's flat grey is the wall's
  own city face filling the phones' upright frame from 34 m, as drawn: on phones its panels' joints are left off (H2's
  call), so nothing to re-aim. H36: the air base's main gate (`airbase-gate`): the dark blank wall behind the barrier
  was the gate's shut steel leaf, its ribs near only, so plain on phones. airbase3d.ts `gate()`: the ribs on both faces
  at every distance (every 1.2 on phones, 0.6 elsewhere) and a rail across the leaf's middle, in the gate's own steel
  (no new draws). Tested (tests/airbase3d.test.ts: along the leaf from outside, some rays meet a rib proud of it, both
  tiers; fails without the fix). Shot before and after. Typecheck, lint, `npm test` (3087 pass), `test:wide`, build,
  bake, budget (bootJs 754.7 of 775 KB), smoke (foot). Main green (Build site for #518 passed).
- 2026-12-20, night 29 pass 5 (02:10): the hunt (Ready empty), by night on the phone set: Crestmont's Flats meeting
  the open land, the strips south of the south row, the east strips, Harbour Bridge from the south bank and Sunridge
  over the loop (`crestmont-edge`, `south-strips`, `east-strips`, `harbour`, `sunridge-loop`). All read finished at
  night: the Flats' lamps and lit windows, the resorts' towers, the bridge's lamps and the river's light, Sunridge's
  pool and windows. The south strips' plots are dark beds and sheds with lamps only at their far road, as plots are at
  night: no job. No jobs logged; fixes nothing (the hunt's rule).
- 2026-12-20, night 29 pass 6 (03:10): the hunt (Ready empty), the far south-west by day on the phone set, from the
  bench's own views (bench.ts `karts`, `south-circus`, `village-church`, `ends-home`, `south-village`): Riverside
  Raceway, the Ends' Circus, Degen's compound and the village round St Aldwyn's hill read finished. One find, logged as
  a job on the board: **H37 (tools)**, the bench's `village-church` view (from -196, 6, 440 on Church Road) now looks
  straight into the terraces' roofs close by (a yellow roof and dark slates fill the frame), so it no longer shows St
  Aldwyn's; re-aim it (bench views feed `?bench`'s numbers, so keep its draw count noted before and after). Fixes
  nothing (the hunt's rule). The night's merges: #516 (H33 withdrawn), #517 (H34), #518 (hunt), #519 (H36, H35
  withdrawn), #520 (hunt), and this.
- 2026-12-20 (by day, the owner's "hunt instead"): the next pass (night 30's first, 22:10) hunts before taking H37,
  the owner's call over the plan's order (jobs first); H37 stays on Ready and is taken once that hunt's done, behind
  any R1 job the hunt logs. Main green (Build site for #521 passed). Plan edit only.
- 2026-12-20 (by day, the owner's "Trenches and downtown"): the 22:10 pass's hunt is The Trenches and downtown at
  street level by day (not hunted on foot since #274, 2026-11-25). Each camera checked first to stand in an open street
  or square, outside every building and solid (H33's and H35's lesson), and finds read against what the phone tier
  leaves off on purpose. Plan edit only.
- 2026-12-20, night 30 pass 1 (22:10's, run at 23:12: its notice reached the session an hour late): the hunt, The
  Trenches and downtown at street level by day on the phone set (the owner's call), each camera in a street's middle
  from the street plan: up `trench-ns2`, along `trench-ew0`, down `trench-ns4`, Trench Avenue from just over its
  sidewalk, and the bench's `street` and `square`. The Trenches' streets (the shops' blade signs, awnings, stoops, the
  el and its pillars, the self-storage at `trench-ew0`'s end with its ribbed cladding and roller door), downtown's
  crossing and the Emporium's face read finished. No jobs logged; fixes nothing (the hunt's rule). Next: H37.
- 2026-12-20/21, night 30 pass 2 (23:10's, merged 00:02): H37 (tools), the bench's `village-church` view: from 6 over
  Church Road (-196, 440) the roadside terraces' roofs filled its frame. Re-aimed (bench.ts) to 14 over the road
  further east (-176, 438), looking at -206, 5, 462: St Aldwyn's side, its windows, the churchyard's graves and path and
  the tower now fill it (shot on the phone set). Its `?bench` draws aren't comparable across the move (a new
  viewpoint), so no before and after; nothing drawn changed (no smoke). Typecheck, lint, `npm test` (3087 pass),
  `test:wide`, build, bake, budget (bootJs 754.7 of 775 KB). Ready empty again.
- 2026-12-21, night 30 pass 3 (00:10): the hunt (Ready empty), the Neon Mile and Southbank Docks by night on the phone
  set: the port from over it (bench `docks`), the Docks across the highway from The Trenches (`docks-highway`), the
  Mile from over the boulevard (`strip`) and on it (`strip-street`). The cranes and their lights, the stacks, the
  water, the resorts' lit windows and crowns, the monorail's lit beam, the palms and the searchlights read finished at
  night. No jobs logged; fixes nothing (the hunt's rule).
- 2026-12-21, night 30 pass 4 (01:10): the hunt (Ready empty; the owner's "run the full night"), by day on the phone
  set from the bench's own views: Westlake Park over the lake (`park`) and its grand terrace (`park-terrace`), the golf
  course from over the clubhouse (`golf`) and at the Knob's green (`golf-green`), and Sunridge Parkway at street level
  (`sun-street`). The park's gardens, balustrades, fountain, boats and jetty, the course's greens, bunkers, paths and
  flags, and the Parkway's houses read finished; the grey band over the Knob's green is the wall's face far off in the
  haze (plain on phones by H2's call). No jobs logged; fixes nothing (the hunt's rule). H37 live (#526's build passed).
- 2026-12-21, night 30 pass 5 (02:10): the hunt (Ready empty; the owner's "run the full night"), by night on the phone
  set from the bench's own views: the airport (`airport`), Crestmont's Coral Drive (`crest-drive`) and hills
  (`crest-hills`), and the air base's runway (`airbase-runway`). The terminal's lit band, the Drive's lamps and shop
  fronts, and the hills' lit houses read finished. One find, logged as a job on the board: **H38 (R1)**, the air base's
  runway by night from its bench view: it reads unlit, one light in view. airbasefield3d.ts draws its edge lights as
  boxes 0.2 a side every 60 on phones (30 elsewhere), too small to show past a few tens of metres; give the far runway
  a visible line of lights on phones (bigger lit points far off, or the approach's poles) at no new draws, keeping
  them under the bloom's threshold (visual-rules.md). Fixes nothing (the hunt's rule).
- 2026-12-21, night 30 pass 6 (03:10, merged 04:30): H38 (R1), the air base's runway by night on phones (bench
  `airbase-runway`): it read unlit, its edge lights 0.2 a side every 60, under a pixel from the view. airbasefield3d.ts
  `runway()`: on phones each 0.45 a side (taller, 0.4), still every 60; 30 and 0.2 elsewhere as before. A first try
  at every 30 on phones put a light, so a draw, in the strips between and took the base's phone draws in the wide world
  to 126 (the cap 120, airbase3d.test.ts): kept at 60, the cap untouched, no new draws. Tested (airbase3d.test.ts: rays
  from above meet each edge light on both tiers; fails without the fix). Shot before and after: a line of lights down
  the runway. Typecheck, lint, `npm test` and `test:wide` (3088 pass each), build, bake, budget (bootJs 754.7 of 775
  KB), smoke (foot). The night's merges: #524 (hunt), #525 (H37), #526, #527 and #528 (hunts; H38 logged), and this.
- 2026-12-21 (by day, the owner's "A"): night 31's first pass (22:10) hunts the places looked at longest ago, the mall
  (Starlight Mall and Palm Court, outside and in) and Lot 9's tunnel, each camera checked first to stand in the open
  (H33's and H35's lesson) and finds read against what the phone tier leaves off on purpose; finds go straight to
  Ready, and the night runs in full after it (the owner's standing calls of 2026-12-20). Plan edit only.
- 2026-12-21, night 31 pass 1 (22:10): the hunt (the owner's call), the mall and Lot 9 by day on the phone set: the
  mall and Palm Court from over them (bench `mall`), the mall's hall inside at eye height down its length (from
  mall.ts `HALL`), Palm Court from the avenue, Lot 9 from the south avenue (bench `lot9`) and its tunnel (from lot9.ts
  `TUNNEL`). The mall's decks, glass and solar roofs, the hall (its escalators, the food court's sign and the units'
  fascias) and Lot 9's tower and lawns read finished. Two shots weren't fair tests, so nothing logged from them: the
  Palm Court camera (62, 6, -60) stood against something's roof edge close by, and the tunnel's (-0.3 high) came out
  above ground at its mouth (the tunnel's heights are off its own floor, not the world's); a later hunt can place them
  from the walk's own ground. No jobs logged; fixes nothing (the hunt's rule).
- 2026-12-21, night 31 pass 2 (23:10): the hunt's retakes. The tunnel's shot of the pass before was a fair test after
  all, read again: inside, its ceiling and floor framing the far mouth onto the field (short and plain, as a passage
  under a road is): no job. Palm Court again, from over the east ring avenue at 14 (60, -50): its solar roof, roof
  plant, skylights and the arched glass gallery over its shopfronts read finished. From its sidewalk at eye height
  (68.6, -75) the camera stood against its own wall (its front stands at the sidewalk's edge): not a test. No jobs
  logged; fixes nothing (the hunt's rule).
- 2026-12-22, night 31 pass 3 (00:10): the hunt (Ready empty; the owner's standing "run the full night"), by night on
  the phone set from the bench's own views: the civic square and City Hall (`civic`, `civic-high`), Uptown's towers
  from the river (`uptown`), Uptown North from the park (`uptown-north`) and the north from over Stadium Road
  (`north-road`). City Hall's lit colonnade, star and crown, the towers' lit windows and crowns, the cafés' lamps and
  the north's lit block read finished at night. No jobs logged; fixes nothing (the hunt's rule).
- 2026-12-22, night 31 pass 4 (01:10): the hunt (Ready empty; the owner's standing "run the full night"), by night on
  the phone set: The Trenches round The Block (from over it), the Ends' blocks over the Circus (bench `south-blocks`),
  the Emporium complex from over the square, and Sunridge's Palo Verde Court (bench `sun-court`). The Block's lit
  windows and floodlit courts, the blocks' galleries and lit flats, the tower's arcade screen and lit glass, and the
  court's houses, lamps and pool read finished at night. No jobs logged; fixes nothing (the hunt's rule). Five hunts
  in a row now clean.
- 2026-12-22, night 31 pass 5 (02:10): the hunt (Ready empty; the owner's standing "run the full night"), the outskirts
  by day on the phone set from the review views (`south-band`, `westlake-verge`, `highway-ne`, `countryside`,
  `wall-corner`). The south band's yards and vans, the highway's verges, bends, signs and barriers, the open land's
  hedges and trees looking in at the skyline, and the wall's corner (plain on phones by H2's call) read finished. No
  jobs logged; fixes nothing (the hunt's rule). Six hunts in a row now clean.
- 2026-12-22, night 31 pass 6 (03:10): the hunt (Ready empty; the owner's standing "run the full night"), by night on
  the phone set: Southfield (`southfield`), Lot 9 (`lot9`), the wall's culvert (`wall-culvert`), the air base from high
  (`airbase-overview`) and Riverside Raceway (`karts`). The yards' lit units and the park's lamps, Lot 9's lit tower,
  the culvert's grille over the river, the base's apron, aircraft and searchlights, and the raceway's lit kerbs and
  signs read finished at night. No jobs logged; fixes nothing (the hunt's rule). The night's merges: #531 and #532
  (the mall and Lot 9, retakes), #533, #534, #535 and this: seven hunts in a row clean, Ready empty.
- 2026-12-22 (by day, the owner's "a start now"): the hunt, each district's corners not yet shot this month, by day on
  the phone set: 14 bench and review views not used since the hunts began again (the High Road at street level, the
  Rampart, Kestrel Bridge, the highway's deck, Sunridge's yards, Degen's rooms and others) and 13 street-level spots
  looking at the backs and edges of places, each checked clear of the city's solids first. The seven clean hunts before
  it mostly reused views framed to look good; these didn't, and found four, logged as jobs on the board: **H39 (R1)**,
  the gravel outside Sunridge's wall by the mall (`b-sunpools`) breaks up into ragged purple and sand patches: two
  faces fighting; **H40 (R2)**, the High Road's dropped kerbs (`b-high`) are square pieces laid along a curved kerb, so
  their edges step like a saw; **H41 (R1)**, the golf clubhouse's front is a blank wall under its porch, but for its one
  door; **H42 (R1)**, the Docks' truck park's trailers: the wheels stand clear under the chassis, joined to nothing. Not
  a fault: the grey column that seems to hang by the Rampart's bridge is the block's rubbish chute, which ends at its bin
  hatch on purpose. Fixes nothing (the hunt's rule).
- 2026-12-22, by day (the owner's go), after the hunt: H39 (R1) and H40 (R2). Sunridge's boundary verge flickered because
  its gravel lay in exactly the same plane as the sidewalk's ring: both heights are named now (`WALK_RING`, `ON_WALK` in
  `groundheight.ts`), and the gravel, kerb stones and footpath's paving sit clear of it. The High Road's three forecourts'
  dropped kerbs are one strip each along the kerb as it runs, not a row of squares; the close look found Kestrel Fuel's
  standing 15 cm off its sidewalk like a low wall (drawn at the shop's height, on a slope), so each is laid at the
  sidewalk's own height. Tests for all three. Ran: every check, shots by day (`b-sunpools`, `b-high`, `sunridge-wall`),
  smoke (foot).
- 2026-12-22, by day, the hunt's last two: H41 (R1) and H42 (R1). The golf clubhouse's front has windows either side of
  its door under the porch, in line with the storey over (`clubWindows()`); the thin black slits seen under the porch
  from far off are its cornice's ink line, not a fault. The Docks' truck park's trailers stand on axles hung from two
  rails (`trailerGear()`). Tests for both. Ran: every check, shots by day (the clubhouse and the trailers, near and
  from the street), smoke (foot).
- 2026-12-22 (night 32), the hunt by night: the day hunt's 27 corners after dark on the phone set, with the golf
  clubhouse's front and the Docks' trailers. Five finds, all by night: **H43 (R1)**, the Golden Scarab's beam (`sunridge-wall`)
  is one flat, hard-edged tube, though its own note says soft; **H44 (R1)**, the Flats' uplit palms are lit evenly to
  their tips, though the light is at their feet, and show lit through above their skirts; **H45 (R1)**, the golf club's
  name is a bare sheet stood up in front of the storey over's windows; **H46 (R1)**, the searchlights' beams have hard
  sides, the Strip's lifting off their lenses as they lean; **H47 (R1)**, the Sphere's glass pavilion has no frames,
  so it's one blank glowing box. Not faults: the pale glows along the horizon (the wall's floodlights). For the next
  hunt: the Strip's moving parts come in after the city, so a view shot first can miss them; put its views last.
- 2026-12-23, H43 (R1): the pyramid's beam is three shells one inside another (`beamGeometry()`), so it thins out towards
  its sides, each fading to nothing up its height, with no fog on it (added light added the haze's own colour). A test
  for it. Ran: every check, shots by night (from the boulevard and over the strip), smoke (foot).
- 2026-12-23, H44 (R1) and H46 (R1). The Flats' palms' uplight is a ramp up the trunk (`uplightRamp()`, an emissive map on
  the lit trunks): whole at the foot, next to none under the crown. Every beam of light in the city is one shape now,
  softbeam.ts `softBeam()` (H43's shells): the pyramid's, the Strip's searchlights, Club PULSE's and the air base's
  watchtowers'; the Strip's start a little under their lenses, so they never lift off them. A correction to H43: the old
  beam was also upside down (2.8 across at the pyramid's tip, narrowing into the sky), which is why it filled the edge of
  `sunridge-wall`; it starts narrow at the tip now, just out of that view. Tests for both. Ran: every check, shots by night
  (Foothill Road, the Sphere's plaza, Club PULSE, a watchtower), smoke (foot).
- 2026-12-23, H45 (R1) and H47 (R1), the night hunt's last two. The golf club's name is a board on its porch's beam
  (`clubName()`), so the storey over it shows every window; the Sphere's pavilion's glass stands in frames
  (`pavilionPosts()`, a rail at its foot and one at the doors' height). Tests for both. Ran: every check, shots by day and
  night (the clubhouse's front, the pavilion from its side and its corner), smoke (foot).
- 2026-12-23, the night's last pass, the hunt inside places: 32 views at eye height on the phone set, by day. Starlight Mall
  and Palm Court (their galleries, food courts, entrances), the Brook & Lantern, the Emporium's grand hall, mezzanine and
  18 of its towers' floors. The malls and the pub read finished. Two finds: **H48 (R1)**, the Emporium's tower floors and
  their ceilings are each one plain sheet of colour (towers.ts `drawTower()`: the tint and the `ceiling` plane), as is the
  grand hall's floor, where docs/emporium-plan.md's finished halls asked for a polished floor and ceiling lights: joints
  and light panels in the inside's batch (near only, clear of the stairs' and shafts' openings); **H49 (R1)**, the pub's
  side and back windows lose their glazing bars on phones (pubinside3d.ts `winIn()`), leaving a blank pale pane. Not
  judged: Starlight Mall's shop fronts close to (the camera stood too near the glass). Fixes nothing (the hunt's rule).
- 2026-12-23 (night 33), H48 (R1) and H49 (R1), the inside hunt's two. Every floor of the Emporium's towers is tiled and
  its ceiling has joints and light panels, and the grand hall and its rings take the tiles: two repeating textures over
  the sheets that were there (cxfinish.ts), laid in each floor's turned frame, so the stairs' openings cut them and there's
  no geometry or draw added. The pub's side and back windows keep their glazing bars on phones. Tests for both. Ran: every
  check, shots by day and night (the hall, five tower floors, the pub, the front from the plaza), smoke (foot). The look
  from the plaza found one more, there before this: **H50 (R1)**, a dark strip hangs in front of the Emporium's logo over
  its front, across the O (not in the art): find what it is and clear it.
- 2026-12-24 (night 33), the hunt by day on corners picked by the city's own data: 26 spots at eye height in thirteen
  districts, 5 to 10 off a building's side or back, off the streets and clear of the solids. **H50 withdrawn**: the strip
  before the Emporium's logo is one of the city's drones round the plaza (life.ts `buildDrones()`), stood still before the
  camera because the shots are taken under reduced motion. Four finds: **H51 (R1)**, the Rec pavilion's panes sit 15 cm
  over their frames; **H52 (R1)**, the golf clubhouse's windows and doors are bare panes, no joinery; **H53 (R1)**, the air
  base's hangars' side walls are bare, one flat band over another; **H54 (R1)**, a big shed by Southfield Yards' east side
  (seen from 231, 160) has a wall with nothing on it. Not faults: a black view in the air base's visitors' car park (the
  camera stood in a parked car, whose solids come in with the base's chunk). For the next hunt: stand 10 to 18 off, not 5
  to 10; most of these filled the frame with wall.
- 2026-12-24, H51 (R1) and H52 (R1). recdress3d.ts `onWall()` added the ground's height its callers had already added: it
  takes plain heights now, so the pavilion's panes, its hatch's glow and its board sit in their frames (the skate park's
  sprayed shapes add it themselves). The clubhouse's windows have frames, a bar down and one across and a sill, its front
  door two leaves and a fanlight, the terrace doors their leaves (near only). Tests for both. Ran: every check, shots by
  day (the pavilion, the clubhouse's front and back), smoke (foot).
- 2026-12-24, H53 (R1) and H54 (R1), both bare on phones. H53's walls are the aircraft shelters', not the hangars': their
  ribs were left out there. They're on phones too now, in the shelters' own draw (near only would cost a draw a site: the
  base's phone draws stand at 110, 118 in the wide world, of 120), and each back wall has an exhaust louvre and a way out.
  H54's shed is the builder's merchant's store, missed by H6: it takes `dress()` (southfield3d.ts), and its back a roller
  shutter, a staff door and a window; the yards' sheds keep their joints on phones, half as many, in their own draws.
  Tests for both (`tests/barewalls.test.ts`). Ran: every check, shots by day, smoke (foot).
- 2026-12-24 (night 33), the hunt by day again, 24 spots picked the same way but 11 to 19 off: whole buildings in the frame,
  the better distance. Four finds, all backs and sides: **H55 (R1)**, the Runway Hotel's ground floor is a solid black band
  but on its front; **H56 (R1)**, the bus depot's back is blank on phones, its ends everywhere; **H57 (R1)**, the back of
  the air base's visitors' centre has nothing on it but the roof's handrail; **H58 (R1)**, the small building in Westlake
  Park at -96, -82 has one bare black window in its west gable.
- 2026-12-24, H55 (R1) and H56 (R1). The hotel's lobby is glazed on all four sides, on a pale plinth, with posts, a rail and
  a service door at the back (no draw added: the glass and paint it had). The depot's cladding has its joints on both ends
  too, and on phones, half as many, in its own draw. Tests for both. Ran: every check, shots by day, smoke (foot).
- 2026-12-24, H57 (R1) and H58 (R1), the hunt's last two. The visitors' centre's back and east end have a base course, the
  cast panels' joints, upper windows, a service door under a lamp and downpipes, all in the paint and glass the site had
  (no draw added). H58's building is the boathouse: its windows have frames, bars and sills. Tests for both. Ran: every
  check, shots by day, smoke (foot).
  Seen on the way: **H59 (R1)**, a thin slit of sky shows between the boathouse's back wall's top and its roof
  (parklife3d.ts `boathouse()`: the roof has risen past the wall's top by the time it crosses it).
- 2026-12-24, by day, the loop's last: H59 (R1). The boathouse's long walls are carried up to the roof's underside
  (`eavesGap()`), so no sky shows under the eaves. A test. Ran: every check, a shot by day, smoke (foot). **The loop is
  closed** (Status, above): nights 1 to 33, H1 to H59.


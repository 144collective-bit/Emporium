# The build loop: one long run a night, building from the signed-off plans

The owner's call, 2026-12-24 ("We need to start running a different type of loop"; the picks: build new things, merge
on green, one long run a night). It takes over from the improvement loop (`docs/improvement-loop-plan.md`, closed the
same day, kept as the record). A scheduled task sends one run to the runner session every night at **22:07 GMT**. The
run starts from fresh `main`, builds the next step of the plan in hand, checks it and merges it. Merging to `main` puts
it live.

## Status

RUNNING

(`PAUSED` here stops every run at its first step. The owner can also switch the scheduled task off.)

## The plan in hand

1. **Ironside Works**, the industrial quarter in the west: `docs/industry-plan.md` (the owner's pick, 2026-12-24; its
   map signed off 2026-12-11). Phases 1 to 7 **done 2026-12-26**. Phase 8 (Dorras) is the owner's call and is not built
   without it.

2. **Larkhill**, the hospital and university quarter in the east (the owner's pick, 2026-12-24: "Land Larkhill after
   Ironside Works"). It's planned and built, Phases 0 to 7, on the branch `claude/laughing-dijkstra-v7i808` (pull
   request #454), never merged, about a hundred commits behind `main` and in conflict with it. Landing it is not a
   merge of that branch: its plan (`docs/campus-plan.md`, its map signed off 2026-12-11) comes to `main` first, then
   each phase is brought over in order as its own step, onto `main` as it stands then, through every check, the shots
   and the phone bench as any other step. Its first step re-runs its survey (`npm run campusmap`) against the city of
   that day: if the land is no longer clear, or something that exists would have to move, that's a stop-and-ask.
   #454 is closed, with a note, once its last phase is on `main`.
   Phases 1 to 7 **done 2026-12-27**.

3. **A faster start** (the owner's pick, 2026-12-27: "Build the faster start"): `docs/spawn-plan.md` Phase 3b, in its
   steps 3b1 to 3b4. **Done 2026-12-27.** Its Phase 4 (polish), the owner's pick after it
   (2026-12-27: "Faster start's polish"): **done 2026-12-27**. The plan is finished.

When a plan's last phase is merged, the run that finished it stops and asks the owner which plan is next, under
**Waiting on the owner**. It never picks the next plan itself.

## The owner's standing sign-off (2026-12-24)

Within a plan whose map and scope the owner has signed off, the loop builds and merges **phase after phase without
waiting for a reply**, as long as every rule below holds. This stands in for the "each phase with the owner's
sign-off" line in that plan and in CLAUDE.md, for that plan only.

The loop **stops and asks** (a draft PR, and the question under Waiting on the owner) when:

- something that exists would have to move, or `tests/snapshot.test.ts` would have to change for anything but the
  plan's own new streets, doors and places;
- the plan doesn't say what to build, or the land turns out not to fit it;
- a name, a sign's copy or a place's panel copy is needed that the plan doesn't give (made-up names only; the plan's
  own names are signed off with it);
- a budget in `scripts/budget.mjs` or a phone draw cap would have to rise;
- the phone tier gets measurably heavier than the plan allows (`?bench`, before and after);
- it touches Dorras, rewards, prices, the save, the token, hosting, multiplayer, Cloudflare, Vercel, live settings,
  `FREE_FOR_NOW` or `PUBLIC_GAME_SERVER`.

## The rules each run follows

1. **Start from fresh `main`.** If the latest "Build site" run on `main` failed, fixing it is the run's first job.
2. **Read before building.** The plan's phase, the guide files for the land it touches (`docs/guide/`), and
   "A new district or place" in CLAUDE.md. Check the phase is still open.
3. **A step at a time.** A phase too big for one pull request is split in the plan first (1a, 1b, ...), each step small
   enough to check and revert on its own: data and tests first (DOM-free, nothing drawn), then the drawing behind its
   lazy chunk, then life, then places. Each step is its own pull request, merged before the next is begun.
4. **Every check passes, or nothing merges:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:wide`,
   `npm run build`, `npm run bake:textures`, `npm run budget`, and `npm run smoke` whenever anything drawn or walk mode
   changed. Fix the code, never the test. A change made after the checks ran means the checks run again.
5. **Look at it.** Review shots of what was built on the phone set, by day and by night, from the street and from
   above, taken with the district's moving parts loaded; the far view from across the city for anything tall. Nothing
   merges on a picture that looks wrong.
6. **Measure phones.** `SHOTS_BENCH=1` before the plan's first drawn step and after each drawn step: draws, triangles,
   memory. The numbers go in the log.
7. **Write it down.** Tick the step in its plan, update the plan's row in `docs/plans.md`, the district's guide file
   (a new one for a new district, listed in CLAUDE.md's index) and `docs/guide/tests.md`, and add a line to the log
   below: date, step, PR, the numbers.
8. **Merge and confirm.** A pull request titled "Build: <plan>, <step>", squash-merged; "Build site" seen to start, and
   the last merge's build seen to pass before the run ends.
9. **The board.** A card a phase on the Works Board (https://claude.ai/artifact/GsX2xpXCSNhkr4KFVuQmJH, `cards`),
   moved as it goes: in-progress, checking, live, or needs-you with the question.
10. **Know when to stop.** The run goes on step after step until the phase in hand is merged, a stop-and-ask is
    reached, or six hours have passed; it never starts a step it can't check before then. It ends with a short summary:
    what merged, what's next, the builds' status.
11. **Never:** force-push `main`, commit to `deploy`, skip or weaken a test, raise a budget or a cap, rewrite the
    snapshot beyond rule 3 of the sign-off, bring back anything retired, or merge the `nft-minter` branch.

## Waiting on the owner

- **Which plan is next** (2026-12-27: the spawn plan is finished, and with it the plan in hand). Among those open: the
  brutalist plan's last two phases (the rooftop hangout, then measured and checked), Ironside Works' Phase 8 (Dorras),
  or another from `docs/plans.md`. The loop builds nothing new until it's picked.

## The log

- 2026-12-24: the loop set up. The industry plan's first four commits brought to `main` from #454's branch (the plan,
  the owner's answers, Phase 0's survey and signed-off map, `npm run industrymap`); the survey run again against
  today's city: the land is still clear (no solids, no blocks; only `ew4-w`, its stub and its loop).
- 2026-12-24: the owner's call on Larkhill: landed after Ironside Works (The plan in hand, 2).
- 2026-12-24, the first run: Ironside Works' Phase 1 split into four steps in its plan (1a the data, 1b the street
  plan, 1c the land, 1d the chunk). The join settled: a junction of its own on `ew4-w` at x -636, because the turning
  loop is at x -654 only at today's size of world (at x -914 in the wide test). 1a merged: `industry.ts` and its
  tests, nothing in the city reading it yet.
- 2026-12-24, the same run: 1b merged, with the rest of Phase 1 in it (blocks in the street plan with no district
  behind them were drawn as the town's, a hedge round every yard, and a district's streets have no asphalt till its
  own chunk draws them, so the pieces couldn't go live one at a time): the streets, crossings and blocks in the street
  plan, the traffic on them, the ring's bends eased, the area, the ground, the trees kept off, the lamps, and the
  chunk (asphalt, centre line, footpaths, bollards). Ironside Works' Phase 1 is done; Phase 2 (the power station) is
  next.
- 2026-12-25, the same run: Phase 2 (the power station) split into three steps in the plan; 2a merged, its data
  (`ironpower.ts`) and tests, nothing in the city reading it yet. 2b (the hall and the chimneys drawn) is next.
- 2026-12-25, carried on at the owner's word ("Continue"): 2b merged, the turbine hall, the boiler house, the two
  chimneys and their flues drawn and solid, the chunk loaded from further out for the far view. 2c (the fuel yard,
  the conveyor, the switchyard and the pylons) is next.
- 2026-12-25, the same run: 2c merged, the fuel yard, the conveyor, the switchyard and the pylons with their wires.
  Ironside Works' Phase 2 (the power station) is done; Phase 3 (the water works) is next.
- 2026-12-25, carried on at the owner's word ("Go"): Phase 3 (the water works) split into two steps; 3a merged, its
  data (`ironwater.ts`) and tests. 3b (drawn, with the bank's stretch made a wall) is next.
- 2026-12-25, the same run: 3b merged, the tanks, the pump house and the intake's headwall drawn and solid, 22 of the
  river's south bank a wall at the headwall. Ironside Works' Phase 3 (the water works) is done; Phase 4 (the
  factories and the depot) is next.
- 2026-12-25, carried on at the owner's word: the owner picked the five works' names for Phase 4 ("My set") and said
  to start. Phase 4 split into three steps; 4a merged, the works' data (`ironworks.ts`) and tests. 4b (drawn, with
  their boards) is next.
- 2026-12-25, the same run: 4b merged, the five works drawn from one kit with their boards, and solid. 4c (the knoll
  as a mound) is next.
- 2026-12-25, the same run: 4c merged, the knoll built as a mound of its own on the east block (the land's rolls stay
  flat under blocks), walked on through a new `knoll` ground layer. Phase 4 done. Phase 5 (the scrapyard and the tip)
  is next.
- 2026-12-26: Phase 5 split into three steps; 5a merged, the scrapyard's and the tip's data (`ironscrap.ts`) and
  tests. The loop's own `bake:textures` check had been skipping where it runs (no browser found, exit 0): it's given
  the browser now and a skip counts as a failure. The Build site Action's was real throughout. 5b (the scrapyard
  drawn) is next.
- 2026-12-26, the same run: 5b merged, the scrapyard drawn and solid. 5c (the tip) is next.
- 2026-12-26, the same run: 5c merged, the tip's mound drawn and walked over. Phase 5 done; phone draws 189 over the
  ring, 193 at street level. Phase 6 (life, night and sound) is next.
- 2026-12-26, carried on at the owner's word ("Keep going through Phase 6, merge on green"): Phase 6 split into four
  steps; 6a merged, its data (`ironlife.ts`) and tests. 6b (drawn) is next.
- 2026-12-26, the same run: 6b merged, the quarter's life drawn in two draws; phone draws 193 over the ring, about
  197 at street level. 6c (the trucks) is next.
- 2026-12-26, the same run: 6c merged, the haulage truck on a route of its own; the other 168 routes as they were.
  6d (the sound) is next.
- 2026-12-26, the same run: 6d merged, the quarter's sound. Phase 6 done. Phase 7 (places, the map and the review)
  is next.
- 2026-12-26, carried on at the owner's word ("Start Phase 7 when 6d merges"): the owner picked one place, at the
  power station, and its copy; Phase 7 split into two steps; 7a merged, the place. 7b (the review) is next.
- 2026-12-26, the same run: 7b merged, the review. **Ironside Works is done but for Phase 8 (Dorras), the owner's
  call.** Phone draws with all of it in: 194 over the ring (178 before Phase 1), 198 at street level. Larkhill, the
  second plan in hand, is next.
- 2026-12-26, carried on at the owner's word: Larkhill begun. Its plan and its survey brought to `main`; the survey run
  again on the day's city: the land still clear, the map identical to the one signed off. Ironside Works' moving parts
  taken out of the start-up code (770.7 to 768.6 of 775 KB gz) to make room for it. Larkhill's Phase 1 is next.
- 2026-12-26, the same run: Larkhill's Phase 1 landed, the land and the streets; phone draws 182 over the campus and
  182 at street level (182 and 180 before it). Its Phase 2 (the hospital) is next.
- 2026-12-26, the same run: Larkhill's Phase 2 landed, the hospital; phone draws 185 over the campus, 182 at street
  level. Its Phase 3 (the university's quads) is next.
- 2026-12-26, the same run: Larkhill's Phase 3 landed, the university's quads, clock tower, library and great hall; phone
  draws 189 over the campus, 186 at street level. Its Phase 4 (the rest of the campus) is next.
- 2026-12-26, the same run: Larkhill's Phase 4 landed, Lark Row, the science block, the students' union and the halls;
  phone draws 195 over the campus and at street level. Its Phase 5 (the green and the river) is next.
- 2026-12-26, the night's run: Larkhill's Phase 5 landed, the sports ground, the botanic garden, the boathouse, the river
  walk and the street trees, with 2.3 KB of drawing-only data moved out of the start-up code; phone draws 195 over the campus and at
  street level. Its
  Phase 6 (life, night and sound) is next.
- 2026-12-26, the night's run: Larkhill's Phase 6 landed, its people, riders, rowers, parked ambulances, lanterns and
  sound; phone draws 199 over the campus, 203 at street level. Its Phase 7 (four pins) waits for the owner.
- 2026-12-27: Larkhill's Phase 7 landed on the owner's word ("Land the four pins"): Larkhill General, Larkhill University,
  The Botanic Garden and The Boathouse on the map, in the Map tab and in the live settings' list. **Larkhill is done**, and
  with it the plan in hand: which plan is next waits for the owner.
- 2026-12-27: the owner's next pick, a faster start (spawn-plan 3b). Measured again and split into four steps.
  3b1 landed the same day: his house, his street and the waking scene made ready while the title screen's up; the press
  to the room 6.7 to 3.8 s after a few seconds on the title (headless desktop, drawing stubbed out).
  3b2 after it: layouts no longer worked out twice or the slow way, every number the same; the page opened to the room
  about 3 s less, turn about with 3b1; the start-up code 774.8 to 773.8 KB gz.
  3b3 after that: the wardrobe measured once a height, every garment the same, and his house before the extras; the
  press to the room 3.9 to 2.5 s after a few seconds on the title. The ground left alone (already tuned).
  3b4 last: hats, hair and bags cut when they're first worn, every garment the same; "ready" 7.2 to 6.4 s. **The faster
  start is done**; building the city after he's in the room was left, its risk more than what remains is worth.
- 2026-12-27: the spawn plan's Phase 4, polish: a loading line while the street gets ready (its own chunk, the start's
  code 774.8 KB of 775, as before), the room's windows dark at night and Degen lit by its lamps, checked at seven
  sizes. Nothing new drawn in the city.
- 2026-12-29, the owner's ask ("Fix the crowd"), not a plan's step: under reduced motion the whole city's people were
  drawn in every frame, in view or not (the crowd was placed once and never picked again): 29.4 million triangles by
  the Emporium, 1.65 now (1.50 with motion on); the pictures the same.

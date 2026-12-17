# Over high walls and fences: a plan

The owner's call (2026-12-11): "make him vault walls and climb fences. we
will need realistic climbing animations as he climbs over high walls and
fences." Then: "go ahead with the plan", "start plan when it's ready", and
after its last phase "a full polish across all first-person animations".
Built one phase at a time. Keep this file and its row in `docs/plans.md` up
to date.

## Where it starts

- **Low things only** (animation Phase 5, `docs/guide/animation.md`, the
  owner's calls then: over and down, never standing on top). vault.ts
  (DOM-free, `tests/vault.test.ts`): Jump while moving at something low goes
  over it: a **vault** up to 0.58 over his ground (a hand planted, the legs
  swung past), a **climb** up to 0.97 (both hands on the top, pulled up,
  over and down). `LOW_THINGS` lists what counts (barriers, dumpsters, the
  Trenches' yard kerbs, Westlake's walls and hedges, alley props, the
  verges' hedges and walls); a solid's box carries no kind, so `isLow()`
  matches them by their numbers. walk.ts `tryOver()` checks the landing and
  the way, then `overAt()` moves him and `overPose()` poses him, the hands
  put on the top by `reachArm()`.
- **The scale:** a tile is about 1.8 m; he's 0.86 tiles tall. So today's
  limit, 0.97, is a wall just over his head. His jump's apex is about 0.5.
- **Every solid blocks at any height** outside the Emporium complex; a box's
  top only matters to the vault, the camera and bullets. Nothing tags a
  place as out of bounds: what keeps him out of anywhere is a wall.
- **The capture has no climb.** The clips on hand are runs, walks, jumps and
  stairs. The CMU database's climbing takes are on playground bars and a
  ladder, not a wall or a fence, so they don't fit. The climb is keyed, as
  the vault is, with his hands and feet planted by the IK the rig already
  has (`reachArm()`, `reachLeg()`); realism comes from the stages a person
  goes through, weight on the planted hand or foot, nothing sliding, and
  time that grows with the height.

## What stands in the city (surveyed 2026-12-11)

Heights in tiles over the ground; ×H is against his height.

| What | Where it's laid out | Height | Beyond it |
|---|---|---|---|
| Sunridge's back-yard walls | sunyards.ts `YARD_SOLIDS` | 1.0 (1.2×H) | private yards, closed all round |
| Sunridge's perimeter wall | sunridge.ts `SUN_SOLIDS` | 1.05 | the fringe |
| The council estate's timber fences | villageplots.ts `plotSolids()` | 1.03 | back gardens |
| The terraces' yard fences and back walls | terracedress.ts `YARD_SOLIDS` | 1.0 | yards, alleys |
| The kart park's fence | kartcircuit.ts `CIRCUIT_SOLIDS` | 1.2 | the park (open); gone with the old park (docs/kart-harbour-plan.md Phase 8), Riverside Raceway's fence (kartvenue2.ts `FENCE2_BOXES`, 1.2) marked in its place, 2026-12-17 |
| Lot 9's chain-link | lot9.ts `FENCE_SOLIDS` | 1.35 | the trailer park |
| Endswood's ball court | southyard.ts `YARD_SOLIDS` | 1.4 | the court |
| Crestmont's mansion walls | mansions.ts `wallsOf()` | 1.5 | private grounds |
| Sunridge Club's court fence | sunamenities.ts | 1.6 (pool yard 1.0) | the courts |
| The Armoury's blast walls | solids.ts `DRAWN` | 1.6 | its yard (open) |
| Degen's compound wall | home.ts `HOME_SOLIDS` | 1.8 (2.1×H) | his own yard |
| The police yard wall | civic.ts `FLANK_SOLIDS` | 1.8 | the yard |
| The airport's fence | airfield.ts `FENCE` | 2.2 | airside (open by its gates) |
| The Commons' half-court, The Block's court | commons.ts, projects.ts | 2.2, 2.4 | the courts |
| The Commons' soccer cage | commons.ts | 2.6 (3×H) | the pitch |
| The Block's handball wall | projects.ts | 3.2 | the court |
| The substation's palisade | fringes.ts | 2.4 | a live compound, shut |
| The reservoir's fence | crestsites.ts | 1.6 | water |
| The air base's wall | airbase.ts `FENCE_H` | 4.5 | the base, shut |
| The city wall | wall.ts | 33.9 | the world's edge |

Low walls within today's limit that `LOW_THINGS` misses: the churchyard's
wall, the terraces' and semis' front walls, the pub's and the High Road's
walls and railings, Crestmont's gateway wings, the Docks' fuel bund.

## The picks

The owner asked for the plan to be started without more questions, so these
are the plan's own defaults. **Any of them is the owner's to change.**

- **Two new ways over**, beside the vault and the low climb:
  - a **wall climb** for solid walls from 0.97 to 1.9 (his reach with a
    jump and a kick off the wall): run at it, a step up its face, both
    hands catch the top, the feet walk up, pulled up onto straight arms, a
    leg swung over, lowered from his hands and dropped;
  - a **fence climb** for mesh, railings and boards up to 2.7: hand over
    hand up it with his toes in it, over the top a leg at a time, down a
    few holds and dropped.
- **Over and down still, never standing on top** (the owner's earlier call):
  no wall's top becomes a floor.
- **Jump while moving at it**, as the vault: no new key. The keys' card says
  "Jump · climb".
- **Never climbed:** the city wall; the air base's wall and gate (the base
  is seen from outside: `docs/military-plan.md`); the substation's palisade
  and the reservoir's fence (nothing threatening: a live compound, water);
  the handball wall (too high and smooth); buildings, cars, kiosks and
  stalls; anything whose far side is water, a drop or blocked.
- **Private yards can be climbed into** (Sunridge's walled gardens, the
  mansions', the back gardens): he can always climb out again. The owner's
  exception for Sunridge (no footpaths through the courts' block) stays:
  nothing is built there.
- **Guns:** a gun in his hands goes on his back for the climb and comes
  back to them after. Carrying a crate, he doesn't climb.
- **Hedges over his head** (the estates', 1.05) aren't climbed: a hedge
  that tall doesn't hold him.

## Phase 1: the wall climb

- **What can be climbed is tagged, not matched by numbers.** A small
  registry beside the solids (DOM-free): a box's plan (its four numbers,
  not its top, which the rolling ground lifts) to its kind: `wall` or
  `fence`. The data that lays a wall out tags it; a lazy district tags its
  own as it adds its solids. `LOW_THINGS` stays as it is.
- **vault.ts:** `overAhead()` gives the new kind `wall` for a tagged wall
  from 0.97 to `OVER.wall` (1.9); a chain of small boxes (a slanted run)
  reads as one wall. `overAt()` gets the climb's own path: to the wall, up
  its face, over the top low, down the far face from his hands, the drop.
  `overPose()` gets its stages, hands on the top's near edge then its far
  edge, each foot planted on the face in turn. Its time grows with the
  height.
- **walk.ts:** `tryOver()` as now (the landing clear and near his ground,
  the way clear but for the wall itself), a bigger `drop` for walls (yards
  sit a little higher or lower); a gun put on his back for it.
- **The first walls:** Degen's compound, the police yard, the Armoury's
  blast walls, the mansions' walls, Sunridge's perimeter and back yards.
- **The lab** (`?anim`, the walls floor): a head-high wall and a 1.8 wall
  after the low ones; the Vault & climb program goes over all four.
- **Checked:** tests (what's tagged is among the solids and nothing
  forbidden is; the kinds by height; along the climb his root never passes
  through the wall, his hands stay on the top while they hold it, a planted
  foot doesn't slide, the path has no jump; the landing); frames in the lab
  and at the compound's wall; the smoke.

**Built (2026-12-11).** As planned, with these differences and details:

- **The registry is `climbable.ts`** (`tagClimb()`, `climbKind()`): the
  city's own walls are marked as vault.ts loads (`HIGH_WALLS`, from
  `COMPOUND_WALLS`, `POLICE_YARD_WALLS`, `ARMOURY_WALLS`, `MANSION_WALLS`,
  `SUN_WALLS`, each exported by the data that lays it out); Sunridge's
  yards mark theirs as their chunk joins its solids (`YARD_WALL_SOLIDS`).
- **The climb is its own file, `wallclimb.ts`**, which vault.ts hands a
  `wall` to: ten stages (run, jump, catch, pull, mount, shift, dismount,
  lower, drop, land), about 3.6 seconds for a wall over his head and 4.3
  for one twice his height. His hands are on fixed spots on the top by the
  arm reach, his feet step up and down the faces by the leg reach, and he
  goes over astride it, turning along it, then on round to face it from
  the far side (the rig's hips don't pitch, so he sits it like a saddle
  rather than lying over it). He turns once round on the way, so
  `overAt()` now gives the way he faces and walk.ts follows it.
- **Square on.** However he runs at a wall, he turns square to it by the
  take-off and goes straight through it (a vault or a low climb still goes
  the way he's running).
- **`OVER.wall` is 2.0**, not 1.9: the compound's wall is 1.8 over its
  yard and 1.95 over the road outside.
- **Only walls along x or z, for now.** A slanted run's solids are boxes
  fatter than the wall drawn in them (he can't reach its face, and his
  hands would be on air), so they aren't marked: most of Sunridge's back
  yard walls are slanted and wait for Phase 2, which needs the same thing
  for fences (a run known by its line, not its boxes). So "a chain of small
  boxes reads as one wall" moves to Phase 2 too. A wall carried on by
  another marked box as high does count as one top (`OVER.wallWide`).
- **The landing** may be up to `OVER.wallDrop` (0.45) lower than where he
  set off, and the wall must still be a wall from that side
  (`OVER.wallFar`); where something stands against the far face (the
  Armoury's store and trucks, the compound's garage) he doesn't climb.
- **The gun** is put away as he starts and drawn again as he lands; not
  with a crate in his arms.
- **The lab:** its walls floor has the two walls to climb after the low
  ones (1.15 and 1.8), and shows him facing the wall's way.
- **Left for Phase 5, seen in the frames:** once he's down the far side
  the wall is between him and the camera till you turn it.
- Tests: `tests/wallclimb.test.ts` (6).

## Phase 2: the fence climb

- The kind `fence` (to `OVER.fence`, 2.7): its path (up the mesh, over the
  top rail, down a few holds, the drop) and its pose (hand over hand, a toe
  in the mesh under each hand, a leg over at a time).
- **The fences:** Lot 9's chain-link, the ball courts' (Endswood's, The
  Commons', The Block's, Sunridge Club's), the kart park's, the airport's,
  the council estate's timber fences and the terraces' yard fences.
- The lab: a 1.4 fence and a 2.6 one. Checked as Phase 1.

**Built (2026-12-11).** As planned, with these differences and details:

- **The same climb, two more stages.** A fence is the wall's climb
  (wallclimb.ts) with `mesh` set: where its top is out of a jump's reach
  (over about 1.2), he jumps onto its face (`FENCE.rise`), goes up it hand
  over hand (`scale`: holds 0.3 apart counted down from the top, each hand
  held till the next one's reached for, his feet stepping in it, his
  weight rocking over the hand that holds), and on the far side comes down
  it the same way (`descend`) to a short drop. Twelve stages in all; a
  wall's or a low fence's has the two at no time. About 4 seconds for a
  garden fence, 5 for a court's, 7 for the cage (three times his height).
- **Runs.** A wall or fence is marked with the line it stands on and its
  real thickness (`tagRun()`, `tagSegs()`), and it's the line he goes
  over: square to it whatever way its boxes lie. That covers the slanted
  runs (Lot 9's chain-link, Endswood's ball court, Sunridge's slanted yard
  walls: Phase 1's leftover), the chains of small boxes the gardens'
  fences are solid as (the way can't slip between two of them, and where
  the chain stops, at a gate or an end, there's no hold), and the kart
  park's fence, solid in a box wider than it is.
- **Marked:** Lot 9's chain-link, Endswood's ball court, the Commons'
  soccer cages and half-courts, The Block's court, the kart park's fence (until the old park went, docs/kart-harbour-plan.md Phase 8;
  Riverside Raceway's in its place since 2026-12-17, the owner's ask),
  the airport's perimeter, Sunridge Club's pool yard and courts, the
  council estate's timber fences, the terraces' yard fences and back
  walls. The estate's front walls are marked as low walls with them (a
  vault by their height: a start on Phase 3).
- **Where there's nowhere to land he doesn't climb**, as ever: two garden
  fences meeting in a narrow corner, a shed behind one.
- **The lab:** a 1.4 fence and a 2.6 one after the walls, drawn as mesh.
- **Still for Phase 5:** straight after landing the camera is tight
  against the wall or fence behind him.
- Tests: `tests/wallclimb.test.ts` (9 now).

## Phase 3: the low walls that were missed

- The churchyard's wall, the terraces' and semis' front walls, the pub's
  and the High Road's walls and railings, Crestmont's gateway wings and the
  fuel bund, tagged low (a vault or today's climb by their height).
- `isLow()` for the south's lifted boxes: found among the solids by their
  plan, as the new tags are (today up to one in twenty is missed).

**Built (2026-12-11).** As planned, with these differences and details:

- **Marked as walls, gone over by their height**: a marked wall no higher
  than `OVER.climb` is a vault or today's climb, as a low thing is; higher
  (a gateway wing from the road below it) it's the staged climb. Nothing
  new in the animation.
- **Each is a run** (its line and its drawn thickness), so slanted ones and
  chains of small boxes go over as Phase 2's fences do: the churchyard's
  wall side by side of its edge (`YARD_WALL_RUNS`, the lychgate open), the
  semis' front boundaries (`FRONT_RUNS` in `semidress.ts`: a hedge's three
  chains one run as thick as the hedge), the pub's yard walls
  (`PUB_WALL_RUNS`), the High Road green's railings and back wall
  (`GREEN_WALL_RUNS`). Crestmont's wings (`WING_SOLIDS`) and the fuel
  bund (`BUND_WALLS`, `LOW_WALLS` in vault.ts) are plain boxes.
- **A run's `rise`** (new): the terraces' front walls' solids stand only
  0.17 over the sidewalk, too low to count, though the walls are drawn to
  0.36 (coped), 0.70 (railings) or 0.57 (the hedge behind). Their runs
  (`FRONT_RUNS` in `terracedress.ts`, `FRONT_TOP`) say how much higher the
  real top is, and `overAhead()` goes by that: his hand lands on the coping,
  the rail or the hedge. A hedged one's run is the wall and hedge together.
  The solid boxes keep their numbers.
- **`isLow()` is by plan** (four numbers, not the top), so a low thing on
  the south's lifted ground is found.
- **Left unmarked**: the pub's hedge and gate piers (a hedge against the
  building, piers at a gate that's open anyway).
- **Known limit**: right at a corner where two runs meet, the nearer
  piece's run may say the crossing is past its end, and he doesn't go over;
  a step along the wall and he does.
- Tests: `tests/wallclimb.test.ts` (10 now).

## Phase 4: first person

- From his eyes: his hands come up onto the top (his own arms, as the
  fists are drawn), the view rises with the pull, tips over the top and
  looks down the far side, drops and lands with the landing's own dip
  (fpfeel.ts); up a fence, each hand in turn into view.
- Nothing through the view: the wall's top never clips the camera.
- Checked: tests on the view (the hands in shot, the eye never inside the
  wall), frames on a desktop and a phone upright.

**Built (2026-12-11).** The rules are `climbview.ts` (DOM-free, in the
`onfoot` chunk; `tests/climbview.test.ts`), the view is walk.ts and
fistsview.ts:

- **The eye is in his head**: over the run and the jump the camera goes
  from the standing eye to the eye in his head (his head bone and fparm's
  `EYE` offsets), stays there to the drop, and comes back over the landing
  (`climbAmt()`). It rises, leans and turns as he does. With reduced motion
  the eye still moves (he has to end up over the wall), but the look is
  left where the player has it.
- **The view turns with his body**: he turns once round on the way over
  (to face the wall from the far side, then round to the way he was
  going), and the view's heading takes his body's turn since the take-off.
  At the end the turn is added to the player's own heading, so the view
  carries on the way he was going.
- **The look tips by the stage, or goes to his hands** (`CLIMB_VIEW.tip`,
  `.hands`, `climbLook()`, `aimTip()`): up to the top as he jumps and
  hangs, over it as he pulls, down the far side astride it, on his grip
  as he lets himself down, level by the landing. It follows where it's
  wanted with a cap on its speed (`tipStep()`): his hands swing past his
  face as he throws them up.
- **His arms are his body's own**, placed in the world: with `climb` on,
  fistsview.ts reads his arms from the camera and turns them to his
  body's facing, so a hand planted on the top is drawn on the top. The
  fists' swing, sway and lag are scaled out while he climbs.
- **Both hands fit in the view**: the eye stands back from his head a
  little (`climbBack()`: 0.1 at a wall, 0.2 at a fence, 0.22 on a phone
  upright), less the further down he looks, so his shoulders never come
  up into the bottom of the view (his arms would start in mid-air). On a
  phone upright his arms are also drawn nearer his middle
  (`climbSqueeze()`: 0.55 of the way out at a wall, 0.34 at a fence, where
  his hands in the mesh are level with his eye and near it).
- **Nothing through the view**: the camera is kept 0.1 from the wall's
  faces and top, round its edges without a jump (`clearOf()`), past the
  lens's nearest near plane's corners.
- **The landing dips** as a fall's does (`landDip`, 0.4).
- **The take-off's pop is eased** (wallclimb.ts, the jump stage): his head
  moved 0.08 in a frame there, which the eye in it showed.
- Tests: `tests/climbview.test.ts` (5): the eye's share and the look
  through every climb at 60 frames a second, `clearOf()`, the camera never
  in the wall and never jumping, his hands in shot and his shoulders out
  of it on a desktop and a phone upright.

## Phase 5: the finish

- The third-person camera at a wall (it mustn't cut through the wall or
  snap as he lands), the sounds (hands on the top, feet on the face, the
  landing), touch and the gamepad, the phone tier, the keys' card, and a
  smoke scene that climbs the compound's wall both ways.
- The guides: `docs/guide/animation.md`, `walk-mode.md`, `tests.md`.

**Built (2026-12-11).**

- **The third-person camera comes round to the side.** Once he's off the
  top the wall is between him and a camera behind him; it used to snap in
  and squeeze into his head, where it stayed till he walked off. Now, from
  the dismount, it eases round to the side with room and looks along the
  wall at him (climbview.ts `climbCamAz()`, `CLIMB_CAM`: 1.42 radians
  round from the way over, the side nearer where the camera was unless the
  other has clearly more room; left alone where it already has room, or
  zoomed right in). Only the camera turns: the stick's forward stays the
  way he was going. He runs on at the landing, it goes back behind him;
  stood still it stays beside him, and from there it's his: the first
  move, aim or look takes the view as it is (`yaw` takes the turn). Not in
  first person, not under reduced motion (the camera does as it did).
- **Sounds** (off till the visitor turns sound on): a palm on the top
  (`climbGrab`), the mesh's rattle under each hand (`climbMesh`), a sole
  on the wall's face (`climbScuff`), both feet down (`climbLand`).
  wallclimb.ts `climbCues()` reads them off the pose's holds: a hand or a
  foot newly planted between the catch and letting go. A fence rattles
  under his hands only (every foot too was nine a second).
- **Touch and the gamepad**: nothing to add. Jump is one job (keymap.ts
  `jump`: Space, the pad's A, the touch Jump button), and the climb starts
  from it.
- **The phone tier**: nothing new is drawn (his arms are the fists' own),
  so nothing to trim; the first-person frames were checked on a phone
  upright (Phase 4).
- **The keys' card** already reads "Jump · climb".
- **The smoke scene** `climb`: Jump running at the compound's wall takes
  him in, back out, and in again in first person.
- Tests: `tests/wallclimb.test.ts` (11: the sounds through a wall and a
  fence), `tests/climbview.test.ts` (6: the camera's side).

## After the plan

The owner's next call: a full polish pass over every first-person
animation, looking for bugs and bad builds. Done 2026-12-12
(`docs/fp-arms-plan.md`, "the polish pass"). For the climb it added his
arms over a **low vault** in first person: with his hands free, the hand
he plants on the top is drawn where it is (walk.ts `overArms`,
fistsview.ts `vault`), each arm only while its hand could be in the view
(fparm.ts `armAhead()`), and the eye in his head as he goes over
(climbview.ts `vaultEye()`). The staged climbs are as Phase 4 left them.

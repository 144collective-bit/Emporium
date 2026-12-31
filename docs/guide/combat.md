# Target practice, the guns and the Fight Club

Part of the project guide (`CLAUDE.md` is its index). Moved here word for word from `CLAUDE.md`;
keep it up to date when what it describes changes.

## Target practice (3D walk mode)

- Solo shooting practice. Only the player's Degen carries a gun: his
  loadout (the inventory, above), picked at the gun store counter in the Armoury (`RACK` in `solids.ts`, the
  counter itself in `drawArmoury()`) or at Trench Arms' hatch in The Trenches
  (`ARMS.counter` in `avenue.ts`, the same store). Targets are the cardboard dummies (`DUMMIES`) and the patrol
  drones, and online the other players (`docs/guide/multiplayer.md` "PvP"); never make pedestrians, soldiers or other characters targets.
- **Rules and view are split, ready for multiplayer.** `combat-sim.ts` owns
  the rules (ammo, fire rate, spread, hits, health, respawns, score, streaks)
  on a fixed 60 Hz tick, takes per-player inputs and emits events. It must
  stay free of DOM, scene objects and `Math.random` (seeded generator only)
  so a server can run it. `combat.ts` is the local view: it feeds the local
  player's input in and draws / plays the events; walk.ts holds it through
  `combat-lazy.ts` (the same shape, the real one a chunk fetched after the
  first frame, the gun's pivot handed to it through `CombatDeps.pivot`). New gameplay goes in the
  sim first; looks and sounds in the view. The guns (`WEAPONS`, `WEAPON_IDS`, `weaponUnlocked()`) and the dummies'
  places (`DUMMIES`) are `weapons.ts`'s (DOM-free), which combat-sim.ts re-exports: the boot (combat-lazy.ts, the
  dummies' solids, the wire's protocol) reads them from there, so the rules come with target practice's chunk, not
  the boot (2026-11-22, room made in the boot for the golf plan's Phase 5).
- **The gun store** (`gunshop.ts`, markup `data-shop` in `CityMap.astro`)
  opens at the Armoury counter. Four guns, each defined once in
  `weapons.ts` `WEAPONS` (stats, `need` = lifetime score that unlocks it)
  and modelled in `gunshapes.ts` `SHAPES` (parts round gunfit.ts's muzzle, sight and hand spots): the
  Assault Rifle (holo red-dot, also carried by the soldiers via
  `rifleGeometry()`), Buzz SMG, Street Sweeper shotgun (pellets, iron sights)
  and Long Shot marksman rifle (scope, full-screen scope view; aiming, the mouse
  wheel does nothing, so a scroll down the scope neither swaps the gun away nor
  leaves first person: walk.ts, the owner's report 2026-12-08) unlock with
  score and are free; the Hand Cannon revolver, Tri-Tap burst carbine and
  Belt Feeder are bought with Dorras (`GUN_CATALOG`), and every gun's mods
  (`GUN_MODS`: barrel, extended mag, grip and stock; `applyGunMods()`, per
  player in the sim) are bought at the Armoury's workbench. Never real
  money, never tied to the token. Keep them cartoon: no real-world gun
  names, brands or markings. A new gun needs a `WEAPONS` entry (with a `short` name for the Swap
  button), a `FIT` entry in `gunfit.ts` (its hand spots, muzzle and sight, a long gun's `butt`,
  third-person `hold` spot for the front hand, `carry`, `reload` kind and
  `kick`), a `SHAPES` entry in `gunshapes.ts` (its parts, at each level), store art (`ART` in
  `gunshop.ts`) and a shot sound (`SHOT_SOUND` in `combat.ts`); the tests
  check the hands land on it.
- In third person (the player and other players), `stance.ts` `holdGun()`
  (DOM-free, tested in `tests/gunfit.test.ts`) poses the gun's pivot (a
  child of Degen's torso frame) and puts both hands on it with
  `reachArm()` (`skeleton.ts`): the shooting hand on the pistol grip
  (every gun's origin, `GRIP`), the other on its `hold` spot, or wherever
  the reload clip sends it, both closed round it (`grip`). On top of the
  walk or run: `aim` (the spine bends a share of the way, the head takes it
  back out; a long gun's `SPINE_AIM` share is bigger),
  **shouldered** (animation Phase 8: at the ready and aiming a long gun's
  `butt` in `FIT` sits in his right shoulder's `POCKET` and the gun pivots
  there; aiming, his head comes down onto the stock, `CHEEK`, pitched and
  tilted (`Pose.headRoll`) so his eye is on the sight's line, the gun
  meeting it part of the way; `Stance.cheek` says how far, and walk.ts and
  remote.ts add the look only the rest of the way; a new long gun needs its
  `butt`), `ready` (1 after a shot, an aim or a reload for
  `READY_HOLD`; 0 is the relaxed carry: a long gun low across the body, the
  revolver hanging in one hand; sprinting relaxes it), `draw` (0 put away:
  slung on his back or the revolver on his hip (`STOWED`); the hand goes to
  it, then it swings round to his hands), recoil (the chest and the
  shooting shoulder shoved back; `Limb.reach` turns the collarbone).
  Longer guns turn Degen side-on just enough for the front hand to reach
  (the collarbone brings the shoulder forward first). Call it after the
  walk and jump poses so they don't pull the hands off; walk mode calls
  `combat.poseGun()` every frame while geared up (it returns whether the
  hands are on the gun), and `combat.ts` runs the draw, holster and swap
  (`DRAW_TIME`, the old gun away and the new one out in `SWAP_TIME`).
- Reloads are keyed clips in `gunfit.ts` (`reloadAt()`: `mag`, `shells`,
  `cylinder`, `box`), played by the third-person hold and the first-person
  hands (`viewmodel.ts`) alike; the magazine rides in the hand while it's
  `carried`, and the sounds follow `RELOAD_CUES`. Every clip starts and
  ends at rest.
- **The weapons plan** (the owner's call: gun feel and design quality) is
  `docs/weapons-plan.md`; keep it up to date, one phase at a time with the
  owner's sign-off. Phase 1 (gun feel) is built: `gunfeel.ts` (DOM-free,
  tested in `tests/gunfeel.test.ts`, read by the sim, the server and the
  view): recoil patterns by each shot's place in its string (`RECOIL`,
  `recoilAt()`, the sim's `string` and the shot's `n`; walk.ts kicks the
  view up and across and gives back `recover` of it after, less what you
  pulled back yourself), aiming over each gun's `ADS` time (the sim's
  `ads` eases the cone; the first-person hands at the same pace), moving
  and jumping opening the cone (`moveSpread()`, the input's `move` and
  `air`; the crosshair is `sim.spreadOf()`), and the shotgun loading a
  shell at a time (`SHELLS`; a pull with a shell in stops it and fires
  after the pump; `reloadAt(..., shells)` one trip a shell). New feel
  goes in gunfeel.ts and the sim first. Phase 2 (design quality, the
  owner's call: "less blocky") is built: the guns' shapes are
  `gunshapes.ts` (DOM-free, tested in `tests/gunshapes.test.ts`): side
  outlines with rounded corners extruded with a bevel (`side()`,
  `fillet()`, `inset()`, `sound()`), rounded sections (`section()`), turned
  barrels, muzzles, scope and cylinder (`turned()`), tube trigger guards,
  rounded boxes (`rbox()`), at three levels (`GunDetail`: 2 first person,
  1 in a figure's hands, 0 the soldiers' rifle, `rifleGeometry()`); guns.ts
  gives them materials and finishes (`buildGun(..., { detail })`). Draw a
  new gun's shape there, round its `FIT` spots.
- Finishes (`SKINS`) are cosmetic and work on every gun. Lifetime score,
  finish and last gun are saved in the browser under `degen-city-combat-v1`
  (or the player profile online).
- Over the shoulder is the default when walking starts (V or the
  hub's Settings swap to first person). The first-person hands
  (`viewmodel.ts`, Degen's own from `bakedHand()` in `body.ts`: the right
  closed round the pistol grip, the left under the front) wear the sleeves of Degen's outfit (`setOutfit()`, called
  from `walk.setLook()` through `combat.setOutfit()`: a suit sleeve with a
  shirt cuff, or a looser hoodie / track sleeve with a ribbed cuff and the
  track top's stripes). Their bob keeps time with his real footsteps (his
  steps' clock from fpstep.ts, `ViewState.feel`), and they ride the moments
  on foot as the empty hands do, smaller and calmed down the sight (a
  footfall's and a landing's dip on a spring, up into a jump, a stumble's
  drop and roll, swinging on as he pulls up, tipped into a sprint:
  fpfeel.ts `GUN_FEEL`, `docs/fp-arms-plan.md` Phase 3). It's carried as
  he moves (fpfeel.ts `GUN_CARRY`, `carryStep()`, `carryPose()`): a low
  ready jogging, across his chest sprinting, lowered and breathing after a
  few seconds standing still, the muzzle lifted and pulled in at a wall
  (walk.ts's `cameraRoom()` ahead, `ViewState.wall`); aiming, reloading or
  a shot brings it straight back up. With empty hands the view shows his own arms
  instead (rebuilt on the owner's call, 2026-11: "premium", not
  deformed): `fparm.ts` (DOM-free, tested in `tests/fparm.test.ts`) makes
  them, each arm jointed at the elbow (the upper arm from a shoulder out
  of shot, the forearm with its cuff and a fist modelled to be seen up
  close: knuckles, the fingers folded in two, the thumb across), the
  elbow solved each frame for where the fist goes (`solveArm()`, swung
  towards a pole), the sleeves turned and dressed by the outfit (the
  suit's slim sleeve and shirt cuff, ribbed cuffs, the track top's
  two stripes lying on the sleeve down to the cuff, turned onto the top
  of the forearm where the eye sees them (`STRIPE`, `sleeveRadius()`),
  the puffer's quilting), each piece's
  colour its own `tint` attribute so an arm is two draws (not three's
  vertex colours: those keep it out of the ink's pre-pass, so no
  outline). The arms are his body's (the owner's call, 2026-11: "too
  straight... use his real body's clips"): `fistsview.ts` (the fists'
  chunk, brawl.ts) reads the skeleton third person draws (`Degen.rig`,
  posed by the motion capture and, with the guard up, the fight's clips
  through brawl.ts `lay()`) each frame from an eye in his head
  (`eyeFrame()`, `EYE`: the walk camera's own height is above his head)
  and lays each arm on his shoulder, elbow and wrist, the fist turned as
  his hand is (`bodyArm()`), so the guard, the jab, cross, hook and
  uppercut, the kicks' hands and the run are the clips' own and both views
  agree. From his eyes the clips' guard is under his chin, out of shot, so
  with the guard up a first-person correction (`FP_FIX`) raises the fists,
  draws them in, carries them forward the more the arm is bent and never
  nearer the eye than `near`, the elbow solved again round towards his own
  (`solveArm()`), never moving his body. Running with his hands down the
  swing takes over (`docs/fp-arms-plan.md` Phase 1, the owner's call,
  2026-12: "premium... his arms when running look too basic"; it replaced
  the earlier pump, `pumpArm()`, that only bobbed up and down): on his
  steps' clock (fpfeel.ts `strideStep()`, run by fpstep.ts for walk.ts from
  his feet as the capture plants them, the procedural walk's cycle
  otherwise; until the fists' chunk is in, the procedural cycle), each arm
  follows a designed loop (fparm.ts `swingArm()`, `swingCurve()`, `SWING`):
  his right forward as his left foot lands, the fist driven up and in
  across the body to his chest, the elbow about square, with a touch of
  pop (`drive`, `snap`), falling back slower to beside his hip (the owner's
  call, 2026-12-07: "the arms are too far out in front of him. They don't
  have to be in shot at all times as long as they act naturally": jogging
  and walking under the view, a sprint's fist, up to his chin, peeking in
  at the bottom, all of them seen looking down), the way forward a touch
  in and under the way back (`loop`), the forearm rolling the back of the
  fist up (`roll`), the shoulder coming forward with it (`shoulder`), the
  left arm a touch smaller and later (`asym`, `lag`); higher and further
  across sprinting, lower walking (fistsview.ts `FistsState.feel.phase`,
  walk.ts `FP_PUMP` from a walk, `FP_WALK`), and each footfall the arms
  drop a touch and spring back (`bounce`, `FistsState.feel.step`). On a
  narrow screen, a phone upright, the front of the swing comes in towards
  the gap between the touch controls (`tight`, by fistsview.ts's narrow
  share), hanging as anywhere else, out of shot or peeking at the bottom;
  only the guard and the glance at his hands are held further off there,
  to stay in shot (`docs/fp-arms-plan.md`, after Phase 3). The
  moments (`docs/fp-arms-plan.md` Phase 2, fpfeel.ts `MOMENTS`,
  `FistsState.feel.moments`, the arms laid by fparm.ts `reachArm()`, only
  with the hands down): walking an even, gentle pendulum (`walkDrive`,
  `walkSnap`, `walkLoop`, `walkBounce`); breaking into a sprint the arms
  thrown into it (`boost`); in the air the fists up into the lower corners,
  higher and wider falling; a hard landing's stumble throwing them out to
  brace; pulling up from a run both swinging on forward and settling.
  Standing still a while he now and then glances at his hands (Phase 3,
  fpfeel.ts `IDLE`, `FistsState.feel.idle`): both fists up into the bottom
  of the view, turned over to show the knuckles, and down; moving or
  looking about calls it off. The fist is loose
  (`fistGeometry(thumb, loose)`, a second forearm swapped in, so still two
  draws an arm). **The fist is one smooth shape** (the owner's call,
  2026-11: "smoothing... more natural", a chunky cartoon fist, first person
  only): `fistField()` is how far a point is outside the hand (the back
  of the hand and palm, the wrist ("smooth wrist": from inside the cuff
  a flattened round tapering into the heel of the hand over a long blend,
  `WRIST`, a few millimetres clear inside the suit's shirt cuff so nothing
  sits flush), four fingers curled in two, their
  knuckles one smooth ridge ("too lumpy around the knuckles"), the thumb
  and its ball), each part run into the next with a
  smooth minimum (`smin()`), so it reads as one hand with creases;
  `meshField()` turns that into a mesh once as the fists load (a surface
  net, about 3 mm cells, 4.6 mm on the phone tier for about half the
  triangles, `FIST_CELL`, `createFistsView(scene, low)`, sampled finely only near the surface, shaded by
  the field's slope; the other hand mirrored, `mirrorX()`; made once,
  `FISTS`), and the creases where fingers and thumb meet are drawn in,
  comic style, by darkening the skin there (`CREASE`, `paintFist()`), taken over quickly (`PUMP_IN`) and eased back to the
  clip's arm as he slows
  (`blendArm()`); while one arm is
  out punching the other hand's draw in is eased off (`PUNCH_ASIDE`), so
  the punch has the middle. With the left lead (the Fight Club, below) the
  jab and hook are his left. A punch's feel in first person (the owner's
  call: subtle; `PUNCH_FEEL`, walk.ts): the view turns a touch with the
  shoulder behind each punch (a left hand turns him right, a right hand
  left) and leans with it over the punch's frames (`punchEnvelope()`), and
  one that lands holds the fight about three frames (`hitStop`: the street
  fists step with no time) and kicks the view forward a touch; the arms dip
  on a landing and spring back (fistsview.ts `LAND_DIP`). None of it under
  reduced motion. **Natural motion** (the owner's call, 2026-11: "his arm
  movements... look robotic", subtle, first person only): the guard held
  is alive (fparm.ts `LIFE`, `guardLife()`: a slow breath lifting both
  fists, each hand's own drift on waves that never line up, so the hands
  are never in step or mirrored, and a slow weight shift), eased off while
  either hand is out punching and as the run takes over; the hands' paths
  up into the guard and into the run are arcs (`ARC`, `arcBulge()`: out and
  forward part way, nothing at either end), each a nudge of the fist with
  the elbow solved again (`nudgeArm()`); the view is his head and the arms
  hang from his chest (the owner's call, 2026-12-07: "the camera mimicks
  the head movement not the whole body"; fpfeel.ts `NECK`, `neckStep()`,
  `chestPitch()`, fistsview.ts): with the hands down the arms face his
  chest's way, a small look turning the head alone (the arms sliding off to
  the side), past it the body following, closer at a run; level looking up
  (out of the view) and a little down, following the head past `down`; the
  guard and its punches, and reduced motion, the head's; the gun is
  viewmodel.ts's, the head's as ever; their turn's lag has weight (`SWAY`,
  `springStep()`: a damped spring a touch under critical, so the arms
  swing a little past before settling); follow-through and overlap
  (`FOLLOW`, `followStep()`, run last on each arm): each fist follows its
  place through a quick spring a touch under critical (in steps of at most
  1/120 s, so the same at any frame rate), so a punch arrives a hair late,
  swings a little past full reach and settles, the same coming back,
  never more than `most` off and a cut taken at once; and the fist's turn
  lags its forearm's, so the wrist snaps over at the end; and running
  into a turn, the pump leans into it (`TURN_LEAN`, `turnLean()`: rolled
  towards the turn's inside by the look's turn rate at full run, capped,
  eased in and out). The life, the sway, the follow and the lean are off
  under reduced motion.
  The arms are tied to the camera (in shot looking up or down) and lag
  the look; narrow screens hold them further off; a kick bobs the view
  (`KICK`). Nothing sways under reduced motion. In first person the view
  narrows `GUARD_ZOOM` (5°) with the guard up
  (walk.ts). They're built `K` times bigger and further out (the camera's
  near plane is 0.5 m) and drawn in the front of the depth buffer, with
  their own flat shading (city lamps would otherwise light them wrongly).
  Keep the red dot on the line of sight: scale the whole holder, never only
  its position.
- Hits are hitscan from the camera centre. Bullets stop on everything in
  `SOLIDS` except the dummies' own footprints (`SHOT_SOLIDS`), on what's
  built on your units and lots, and on the ground. When dummies move, their footprints follow
  `DUMMIES` automatically.
- Keys: click fires, right-click aims, R reloads, G holsters (with empty hands right-click held lifts the guard and G kicks with it up: the fists, above), X
  and 1-7 work the hotbar (the inventory, above), Q / E held peek round a corner (animation Phase 4), C crouches and
  slides when sprinting (Phase 5); F does what the
  prompt says (the owner's call: every door, counter and getting in or
  out, and F closes those menus); Shift sprints, Caps Lock (not R) toggles
  walking, the touch Sprint button locks the sprint. Where the mouse can't be captured
  (`noLock` in `walk.ts`), click fires and dragging looks. Only a real mouse
  fires from the canvas (taps send mouse events too).
- Swapping (`swap()` / `draw()` in `combat.ts`, `sim.swap()`, the `swap` message): once
  geared up, either gun in the loadout, anywhere; each gun keeps its own ammo
  (`stash`), a new one comes full, the counter refills all, and the new gun
  fires after `SWAP_TIME`. On touch the Swap button (`data-walk-swap`, gun's
  `short` name in `data-swap-name`; it steps the hotbar) sits above Fire; the desktop HUD shows the
  gun's name (`data-gun`).
- Touch: dragging the Fire button also looks (one thumb shoots and steers);
  keep its `touch-action: none` so the browser never cancels a held Fire. The
  right-hand buttons and the door prompt must not overlap at any phone size,
  upright or on its side (narrow phones get a smaller stick). With "Aim when firing" on, firing also aims (`aimNow` in
  `walk.ts`, held `AUTO_ADS_HOLD` after the trigger is let go); use `aimNow`,
  not the aim input, for anything that depends on aiming (spread, sight,
  zoom, the aim sent to the server). The combat HUD (`data-cross`, `data-hitmark`, `data-dmg`,
  `data-pops`, `data-mag`, `data-reserve`, `data-reload-hint`, `data-score`,
  `data-streak`), the finish picker (`data-skins`, `data-lifetime`) and the
  Fire / Aim / Reload / Swap buttons live in `CityMap.astro`; `combat.ts` and
  `walk.ts` expect them.
- Gun sounds go through `sfx()` in `sound.ts`, so they stay silent until the
  visitor turns sound on. They're recordings (`docs/sound-plan.md` Phase 2: `SHOTS`, `HANDLING`, `soundbank.ts`), the synth's
  until those arrive (as are hits, falls and cries: `RECORDED` there); a new gun needs its clips (`<id>-1`, `<id>-2`, `<id>-far`) and a line in `SHOTS`, or it plays the synth's
  (`tests/gunsound.test.ts` wants the clips). Under reduced motion the drones hover in place.
- Score, streaks and finishes are for fun only: no prizes, real rewards or
  token tie-ins. Takedowns do count for the city's game (`takedown()` in
  `tycoon.ts`: XP, missions, badges), through the `onTakedown` dep.
- **Fighting** (punches and kicks, the Fight Club on the south bank, styles
  bought with Dorras, player-versus-player when the server is live) is
  planned in `docs/fight-plan.md`; build it one phase at a time with the
  owner's sign-off. Phase 1 is built: the rules are `fight-sim.ts`
  (DOM-free, seeded, 60 Hz, tested in `tests/fight.test.ts`: `MOVES` with
  start-up / active / recovery frames, reach and arc, the jab-cross-hook-
  uppercut chain and the kicks, block and the parry window, dodge, stamina,
  stagger and knockdowns, `STYLES` (the moves and styles are data in
  `fight-moves.ts`, re-exported: the screens and the save read them there,
  so the fight's rules load with the fight, not at the boot), bots via
  `think()`, spars and bouts;
  a fighter faces along (sin yaw, cos yaw); a press is kept `T.buffer`
  frames so it fires when it can (and a press on a frame no tick runs, a
  screen faster than 60 Hz or a hit-stop, waits for the next tick: `held`
  in the sim's `step()`, `carry` in brawl-sim.ts); **flow** (the owner's
  call, 2026-11): a player's chain pressed in time (one press inside the
  recovery, nothing pressed through the move's start-up or strike:
  `early`) starts `T.flow` (half) into the recovery (`flow`), so a jab,
  cross and hook in rhythm run into each other; held or mashed, it chains
  at the plain pace, and bots keep it; a strike from just out of reach steps in
  (`T.stepIn`), the facing turns at `T.turn` and a move's lock-on snaps at
  most `T.lockSnap`; bots are `BotTraits` (`botTraits()`: block, dodge,
  parry, telegraph (extra wind-up on heavy moves, a tell), kicks, finisher,
  backOff, pace), the gym's three in `FIGHT_BOTS.traits`); the animations are
  `fight-anim.ts` (DOM-free, tested in `tests/fight-anim.test.ts`: every
  clip is keyframed on the `Pose` rig, a move's clip is exactly its sim
  frames long with the strike on the first active frame; `sampleClip()`,
  `blendPose()`, `moveClip()`, `hurtClip()`; the hips' `turn` and `sway`
  go into every punch and kick, the reactions are keyed for a blow from the
  right and mirrored for one from the left (`hurtMirror()`, from the sim's
  `hurtBy`); a blow taken on the block plays `blockHit` (fight-figure.ts
  `blocked()`, `jolt`), and on your guard the ring's view rides back on a
  spring with a short hit-stop (fight.ts `BLOCK_FEEL`, off under reduced
  motion; the owner's call, 2026-11: subtle). **A left lead** (the owner's call, 2026-11): the clips are
  keyed on the rig's sides by name (the jab and the hook `armL`), but the
  rig's L is its -x side, his right on a figure facing +z, so every fight
  drew as a southpaw; drawn, every clip is mirrored once more
  (`LEFT_LEAD`, `drawnMirror()`, used by brawl.ts, fight-figure.ts,
  fightrubric.ts and stage.ts): the jab and hook his left, the cross and
  uppercut his right, the left foot forward (fightfeet.ts `STANCE` is the
  keyed stance mirrored; `drawnPlantWeight()` swaps which leg stays
  planted, so a kick comes off the other rig leg), the reactions flipped
  with it; the rules (fight-sim.ts, fight-moves.ts) are unchanged. The
  clips' head turn is over square hips (the figure takes
  the hips' turn back out); `root` { y, pitch, pivot } for
  the lying poses (the fall and the get-up pivot at the hips, `rootShift()`
  in `fight-figure.ts` moves the group so); `fists: true` on an `Outfit`
  closes the hands); `?fight` in the address
  runs the sparring demo (`fight-demo.ts`: two bots on the hangout square,
  an overlay with health, stamina, the clip each plays and a clip picker).
  Phase 2 is built, **the Fight Club**: the site is `fightsite.ts`
  (DOM-free: the lot on the south bank east of the garage, `RING` and
  `RING_HALF`, `POSTS`, `ROPES`, `SHED`, `COUNTER` and `TRAINER` (the
  "Trainer" prompt), `CORNERS`, `OUT`, `FIGHT_SPAWN`; the lawns' trees keep
  off it in `outer.ts`), drawn by `fightclub.ts` (`buildFightClub()`: the
  paved yard, the ring with the diamond canvas, posts and neon ropes (not
  solid: you step through), the open-sided shed with its rig, the counter
  kiosk, bags, lockers, bleachers and the FIGHT CLUB cut-out; since the
  boot's slimming of 2026-11-25 its own chunk, a district loaded as you come
  near (`LAZY_DISTRICTS` id `fightclub`, `register()`), while its pin, pick
  boxes, hover ring, lamps and pool of light stay at the boot in index.ts
  (crestspots.ts `spot()`); `setLive()` brightens the lights for a fight,
  through `FIGHT_VIEW` in fightsite.ts, which holds the state till the
  drawing comes and hangs its `apply`; its footprints are `FIGHTCLUB_SITE` in
  `solids.ts`, and it's a place: spot `fightclub`, pin, directory entry
  and a City-view panel with your record and **Walk in**). `fight-types.ts`
  holds the parts' interfaces. `fight-ui.ts` (markup `data-fight`,
  `data-fight-hud`, `data-fight-count`, `data-fight-pops`,
  `data-fight-result`, the Punch / Kick / Block / Dodge touch buttons
  `data-fight-punch` / `-kick` / `-block` / `-dodge` and Quit
  `data-fight-quit` in `CityMap.astro`, styles in `fight.css`) is the
  trainer's menu (Spar, Bout, Record, Styles: the Kickboxer and Street
  styles sold there, `STYLE_CATALOG` in catalog.ts, `buyStyle()` /
  `pickStyle()` in `fightsave.ts`; the Kickboxer's kicks hit harder,
  `damageOf()` in fight-moves.ts), the HUD (health,
  stamina, round and clock, score pips, chain, the knockdown count), the
  bell text, pops and the bout card. `fight.ts` (`createFight()`) runs a
  fight: your Degen with fists against one of `FIGHT_BOTS` (`catalog.ts`:
  Rookie Ray, Knuckles, The Mayor; skill, style, purse, level) in the
  ring, a soft lock-on (forward is towards the opponent), hit-stop and a
  camera punch on heavy hits, the hit figure's white flash, impact lines
  and sparks at the contact, floating damage numbers (`.fight-dmg`), stars
  on a knockdown, health bars that chip with a pale ghost draining behind
  (`.fight-ghost`), the sounds
  (`whoosh`, `punch`, `kick`, `fightBlock`, `parry`, `thud`, `fightKo`,
  `bell`, `count` in `sound.ts`), the over-the-shoulder camera kept inside
  the ropes, and it pays through `finishFight()` (`fightsave.ts`, DOM-free: the
  fight's rules on the save, out of tycoon.ts so they load with the fight)
  + `commit()` (a spar: XP
  with a capped bonus per hit; a bout of three 90 s rounds, first to two:
  the purse on a win, XP either way, a quit is a loss; knock-outs and
  chains of three add XP). `walk.ts` wires it: the counter's prompt opens
  the menu, a fight hides Degen and feeds `fightFrame()` (W/A/S/D move
  relative to the opponent, click punch, right-click held block, G kick,
  Space dodge, the street's keys (the views plan's Phase 3); touch: the
  stick and the four buttons; gamepad: stick, X / Y, LB held, A, R3 the
  camera, Start quits), Esc or Quit ends it with the
  card, closing the card stands Degen up outside the ropes (`OUT`);
  `.city.is-fighting` hides the walk HUD and `data-fight` makes the header
  read "Fighting · <opponent>". The save (`tycoon.ts`, v13) keeps `fight`
  (style, owned styles, wins, losses, knock-outs, best chain, bouts, spars,
  each opponent's record, each sparring partner's), a win's purse under the
  daily prize cap (`FightResult.capped`, the economy's Balance bullet: the
  day's first 4 purses in full, then 35%; the bout card says so), the ledger entries
  `fighting` (in) and `fightclub` (styles, out) and the counters
  `bouts` / `fightWins` / `kos` / `chains`. New gameplay goes in the sim
  first; looks in the clips and the view.
- **Nothing in the city attacks you** (the owner's call): the rival crew
  that patrolled the south bank was retired; only its look (`crewOutfit()`
  in `crew.ts`) remains, worn by the Fight Club's opponents. Targets are
  the dummies and the drones only, and there is no player health outside
  the Fight Club's ring. Don't bring the crew back without the owner.

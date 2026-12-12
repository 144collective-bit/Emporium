# The first-person feel plan

The owner's call (2026-12-05): "How can we get the first person view to a
premium level. His arms when running look too basic. The weapon in hand
view is fine but the walking animations are robotic." Built one phase at a
time, each with the owner's sign-off. Keep this file and its row in
`docs/plans.md` up to date.

## Where it started

- **The running arms** (fparm.ts `PUMP`, `pumpArm()`, built on the owner's
  earlier calls, 2026-11: "a classic FPS pump", then "his hands should just
  move up and down"): each fist slid between two fixed points, low and
  high, nearly in a straight line, the same path every step, the left arm
  the right one half a step later. That's what read as robotic. Their timing
  came from how far each of his wrists was ahead of the other in the motion
  capture (`pumpSwing()`). The capture's own arms aren't used from his eyes:
  the CMU takes' shoulders sit at the neck, and from the eye their swing is
  out of shot or under the chin.
- **The view on foot**: the eye rode the capture's hips up and down
  (walk.ts `FP_BOB`), and the view widened with speed and a sprint. No side
  to side, no roll, nothing at a footfall.
- **What can be brought in** (looked at 2026-12-05): no free library ships
  first-person running arms for three.js; FPS games key their arms by hand.
  Mixamo's and Quaternius's animations are third-person bodies (the same
  problem from the eye as the CMU takes), and from the session only GitHub
  was reachable. So the feel is designed by hand, on his real steps.

## The owner's picks (2026-12-05)

- **The approach:** a hand-designed swing and step feel, timed to his
  footsteps (not more motion capture).
- **The first phase:** the arms and the camera's feel together.
- **The feel:** a tight FPS sprint (hands in the lower corners) with a
  bounce of cartoon, to match Degen's ink.
- **A tuning page:** yes, `?fp`, sliders for every number.

## Phase 1: the arms and the view's step (built 2026-12-05, signed off 2026-12-06)

- **His steps' clock** (fpfeel.ts, DOM-free, `tests/fpfeel.test.ts`:
  `newStride()`, `strideStep()`): the beat is his feet as the motion capture
  plants them (animator.ts `feet[0]` the left, `feet[1]` the right,
  `locked`). Between footfalls it runs at his last steps' rate, and each
  footfall pulls it onto that foot over a moment, never a jump. It waits
  when no foot comes down (stopped, in the air). With the procedural walk
  standing in it reads that walk's cycle (`strideFollow()`).
- **The running arms** (fparm.ts `swingCurve()`, `swingArm()`, their numbers fpfeel.ts `SWING`, in
  place of the pump; `tests/fparm.test.ts`): on the clock, his right arm
  forward as his left foot lands. The fist drives up and in across the
  body to its lower corner, quickly and with a touch of pop past it
  (`drive`, `snap`), then falls back slower, out of shot below. The way
  forward runs a touch in and under the way back, so the fist draws a loop
  (`loop`). The forearm rolls the back of the fist up as it comes forward
  (`roll`), and the shoulder comes forward with its arm (`shoulder`).
  Sprinting goes higher and further across, walking lower and smaller.
  The two arms are never twins: the left a touch smaller (`asym`) and a
  touch late (`lag`). Each footfall the arms drop a touch and spring back
  (`bounce`, fistsview.ts, the landing's spring). The follow-through, the
  sway, the turn's lean and the loose fist carry on as before.
- **The view's step** (fpfeel.ts `STEP_FEEL`, `stepCam()`, laid on in
  walk.ts): the head carried side to side over the foot he's on, the view
  rolling a little with it. With the hips' rise and fall the eye traces a
  figure of eight. A footfall dips the eye and nods the view on a spring,
  harder the faster he goes. Going into a sprint the view punches a few
  degrees wider and settles back to the sprint's own width. Each is a
  walk / jog / sprint triple. Aiming calms it, as it does the hips' bob.
  Nothing under reduced motion; the footfall's dip and nod are off with
  Settings > Camera shake off. It applies with a gun in his hands too.
- **Out of the boot** (2026-12-05, the owner's pick: the boot's headroom):
  the clock, the view's step and the eye's ride on the hips' bob are run by
  fpstep.ts (`createFpStep()`), which rides in the fists' chunk (brawl.ts,
  fetched as walk mode starts), so none of it is in the boot; until it's
  in, the view stands still. With `?fp` it opens the tuning panel. Merged
  with the latest `main` the boot measured 793,562 bytes gz of its 793,600
  (775 KB): not raised.
- **The tuning page** (`?fp` in the address, fptune.ts, its own chunk,
  animlab.css `.fp-tune`): every number above on a slider, live. Copy puts
  them on the clipboard as text (shown to copy by hand where the clipboard
  isn't allowed); Reset puts the city's numbers back; nothing is kept.
  Press Esc to free the mouse in first person before using it.
- **Checks:** typecheck, lint, `npm test`, `npm run budget`, `npm run
  smoke` before and after.

## Phase 2: walking and moments (built 2026-12-06, signed off 2026-12-06)

The owner's picks (2026-12-06): Phase 1 signed off as it was (no `?fp`
numbers sent back); all three parts in one go; merged once the checks are
green. The moments' rules are fpfeel.ts `MOMENTS`, `momentsStep()`
(DOM-free, `tests/fpfeel.test.ts`), run by fpstep.ts each frame (walk.ts
hands it his speed up, `vy`, and the landing, `landDip`); the arms lay
them on in fistsview.ts (fparm.ts `reachArm()`), only with the hands down,
never under reduced motion.

- **Walking:** the swing an even, gentle pendulum (`SWING.walkDrive`,
  `walkSnap`: hardly any pop), the loop and the wrist's roll half a run's
  (`walkLoop`), the footfall's bounce a third of it (`walkBounce`), the
  hands just peeking in at the front.
- **Jumps and landings:** the arms rise into the jump, the fists up and out
  into the lower corners going up (`MOMENTS.air.up`), a touch higher and
  wider falling (`fall`), the late arm a touch lower; the landing kicks the
  eye down on the footfall's spring (`land.dip`, with Settings > Camera
  shake) as the arms catch it with their own dip. Harder than `land.hard`
  (about a fall from a ledge) he stumbles: the fists thrown out to brace
  (`brace`, the side he lurches to the more), the view lurching down and to
  one side and back (`pitch`, `roll`: a quick rise, a slow recovery, the
  side the other each time; with Camera shake).
- **Stopping:** pulling up from a run (from a run's pace to nearly still
  within `stop.within` seconds; a run eased to a walk first doesn't count)
  both arms swing on forward into view (`stop.ahead`), back to hanging, a
  smaller swing forward, and settle (`time`, `swings`, `reach`).
- **The sprint's start and stop:** breaking into one the arms are thrown
  into it, the swing's front further up, ahead and across for a moment
  (`SWING.boost`, `MOMENTS.sprint.time`), the view leaning in a touch
  (`lean`) and back; easing out of one, the view straightens up past level
  a touch (`back`) and settles.
- **Tuning:** every new number is on `?fp` (Arms: the walk's and the
  throw's; a Moments group), copied with the rest.
- **Checked:** the unit tests (the moments' timing, smoothness, triggers and
  reset; every moment's arm in shot, whole, its elbow bent), and recorded
  frames in a browser of a standing jump, a stop from a run and a sprint's
  start. Typecheck, lint, `npm test`, `npm run budget`, `npm run smoke`.

## Phase 3: the rest of first person (built 2026-12-06, signed off 2026-12-07)

The owner's picks (2026-12-06): Phase 2 signed off as it was; all four
parts; merged once the checks are green.

- **The gun on his steps' clock:** the gun's hands (viewmodel.ts, fine as
  they were, the owner says) bob on fpstep.ts's clock instead of the
  procedural walk's (`ViewState.feel`: a footfall at the bob's lowest), so
  their bob and the empty hands' swing keep the same time as his legs.
  fpstep.ts tells no footfalls out of first person or under reduced motion.
- **The gun's moments:** the gun rides the moments as the fists do, smaller,
  calmed `aimed` of the way down the sight (fpfeel.ts `GUN_FEEL`): each
  footfall and a landing drop it on a spring, it rises a touch into a jump
  (more falling) with its muzzle tipping up, a stumble drops it and rolls
  it the way he lurches, pulling up it swings on forward and tips down, and
  thrown into a sprint it tips further into the sprint's carry.
- **Idle life with empty hands** (fpfeel.ts `IDLE`, `idleStep()`, run by
  fpstep.ts, drawn in fistsview.ts): standing still the view rides a slow
  breath (a few millimetres and a touch of nod); after `first` seconds
  still, then at seeded, never-even gaps, both fists come up into the
  bottom of the view, turn over to show the knuckles and go down again.
  Moving, jumping or looking about calls a glance off (fading from where it
  was) and starts the wait again; the guard up, a gun out or reduced motion
  shows none of it.
- **Tuning:** `?fp` gains a Gun group and an Idle group, copied with the
  rest.
- **The phone tier:** checked in a browser as a phone upright (375 by 667)
  and on its side (667 by 375): the fists running, jumping and glancing,
  the gun out and running, and the `?fp` panel (scrolls, closes). Found
  upright: the glance's fists sat under the joystick and buttons, so on a
  narrow screen they come up closer together, higher and further off
  (`IDLE.glance.tight`). Seen, left as it was for the owner: upright, the
  running fists at the front of their swing sit partly behind the touch
  buttons (Phase 1's placement). Nothing new draws (no new meshes or
  draws, a few sums a frame), and none of it is in the boot.
- **Checked:** the unit tests (the breath, the glances' timing, seeding,
  smoothness and calling off, the reset; the glance's arms in shot,
  apart, their elbows bent, turned over), recorded frames of the glance,
  the run and the gun. Typecheck, lint, `npm test`, `npm run budget`,
  `npm run smoke`.
- **Signed off** (2026-12-07): the owner signed it off as it was, live on
  degenemporium.com (#408). That's the plan's last phase: first person's
  feel is done.

## After the plan: the running fists on a phone upright (2026-12-07)

The owner's pick (2026-12-07), the one thing Phase 3's phone check left
open: upright on a phone, the running fists at the front of their swing
sat behind the touch buttons (the right one in the right-hand cluster most
of every step). Measured from the eye onto the screen (fparm.ts's swing,
the camera's lens, touchlayout.ts's buttons at 375 by 667): the fist was
over a button about two thirds of every swing. Lifting the whole swing
only brought its back, which had dropped out of shot, up into the buttons,
so only its front moves: on a narrow screen (fistsview.ts's `tight`, the
glance's own share) `swingArm()` takes the front of the swing in and up,
a touch further off (fpfeel.ts `SWING.tight`: half way in, 12 cm up, 2 cm
off), just over the buttons; its back still drops out of shot under them.
Now a fist only crosses a button on its way, about a third of the swing
(two fifths on the smallest phone, 320 by 568). Wide screens are as they
were. First built 18 cm up (#418: the front half way down the screen, a
fifth of the swing over a button); the owner's pick, trying it live, was
lower, so 12 cm: the front 57% of the way down jogging, still clear of
every button. `?fp` gains Phone in and Phone lift. Checked:
`tests/fparm.test.ts` (the front clear of every button at three phone
sizes, jogging and sprinting, the time over them halved at least, wide
screens unchanged, the time over them down by a third at least) and
recorded frames before and after.

## After the plan: the head and the chest (2026-12-07)

The owner's call (2026-12-07): "when the camera moves dont link the arms
movement with it. the camera mimicks the head movement not the whole
body." Until now the empty hands' arms were held to the view, its every
turn and tilt, with only a springy lag (fistsview.ts `SWAY`). The owner's
picks: the arms stay with the chest looking up and down; turning, the
neck first; the gun and the guard (with its punches) stay with the head.

- **The neck** (fpfeel.ts `NECK`, `neckStep()`, drawn by fistsview.ts): his
  chest has its own way. A small look turns the head alone (`turn`, 0.45
  rad either way standing; `moving`, 0.12, at a run, his heading holding
  his body), the arms left where they were, sliding off to the side; past
  it the body sets off after the head (`catch`, smoothly, no step) until
  within `settle`, and is never more than `most` (1.1 rad) behind, so a
  flick leaves the arms out of the view and they swing back in.
- **The chest's tilt** (`chestPitch()`): level looking up (the arms drop
  out of the view) and looking down to `down` (0.45 rad: you see more of
  them, from above); past it the arms follow the head, so his shoulders,
  where the arms end, are never in sight.
- **The head's:** the guard and its punches (the arms eased onto the
  head's frame as the guard comes up, so a punch goes where he looks), the
  gun (viewmodel.ts, not changed) and reduced motion. The sway and the
  run's lean now come from the arms' own turn, not the view's.
- **Tuning:** `?fp` gains a Neck group (Head alone, Head running, Body
  catches, Most behind, Chest down), copied with the rest.
- **Checked:** `tests/fpfeel.test.ts` (a small look the head's alone, past
  it the body following smoothly and settling, a look back the head's
  again, a flick at most `most` behind, closer at a run, the short way
  round through ±π; the chest level up and a little down, following past
  `down` with no step), recorded frames running (level, up, down, far
  down, a small look, a flick, the guard up looking up).

## After the plan: arms that hang naturally (2026-12-07)

The owner's call (2026-12-07), trying the head and chest live: "It's good
but the arms are too far out in front of him. They don't have to be in
shot at all times as long as they act naturally." The swing had been laid
to stay in shot: at its front the fist was about 40 cm ahead of his
shoulder at shoulder height (the arm nearly straight out), at its back
still 25 cm in front of him, never back past his hip; and on a phone the
arms were held 17 cm further off and lifted over the buttons.

- **The swing** (fpfeel.ts `SWING`): the front at his chest, a forearm or
  less ahead of his shoulder, the elbow about square (`fwd`); sprinting up
  to his chin (`sprintFwd`); walking lower (`walkFwd`); the back beside his
  hip, behind it sprinting (`back`, `sprintBack`, `walkBack`). From his
  eyes, jogging and walking the fists are under the view (seen looking a
  little down), a sprint's peeks in at the bottom at the top of each swing.
- **The moments** come in to match: in the air the arms up for balance,
  closer (`MOMENTS.air`), pulling up the swing on forward lower and closer
  (`MOMENTS.stop.ahead`).
- **The phone:** the arms hang as on any screen. The lift over the buttons
  (above: first 18 cm, then 12) goes (`SWING.tight`: half way in towards
  the gap between the touch controls, nothing up or off), and the 17 cm
  further off is now only for the guard and the glance at his hands, which
  must be in shot (fistsview.ts). Jogging, nothing over a button; a
  sprint's fist peeks in at the bottom edge, over a button less than a
  quarter of the swing.
- **`?fp`:** the swing's sliders' ranges widened to the new places.
- **Checked:** `tests/fparm.test.ts` (the front close, no higher than the
  shoulder, jogging and walking under the view, the sprint's peeking, the
  back by his hip, the forearm up wherever the fist could be seen, smooth
  by the swing's own length; the sprint's start still close; the moments
  close; on three phone sizes, out of shot or peeking at the bottom),
  recorded frames on a desktop and a phone upright (jogging, sprinting,
  looking down, a jump).


## After the plan: the gun carried (2026-12-08)

The owner's picks (2026-12-08) for the gun in first person: a low ready
when moving, relaxed when idle, pulling back at walls. Not leaning into
turns, and no smaller gun on a phone. Before this, running only tipped the
gun a little (a sprint turned it a third of the way across) and it stood
at the hip, on aim, whatever he did.

- **Low ready** (fpfeel.ts `GUN_CARRY.jog`): jogging, the muzzle tips down
  and the gun sits a little lower and closer. Walking, a share of it.
- **Sprinting** (`GUN_CARRY.sprint`): carried across his chest, the muzzle
  down and to the left, mostly below the view.
- **Back up at once:** aiming, reloading or a shot brings it straight back
  to the hip or the sight (`up`, fast), and it stays up a moment after the
  last shot (`hold`) before easing low again (`down`, slow). The shooting
  rules don't change: the bullets go where they always did.
- **Relaxed when idle** (`GUN_CARRY.idle`): standing still and quiet for a
  few seconds (`after`), the gun lowers a little, tips and breathes deeper.
  Any move, look, aim or shot brings it straight back.
- **At a wall** (`GUN_CARRY.wall`): walk.ts measures the room straight
  ahead of his eyes (`cameraRoom()`, level, out to a metre) and hands it
  to the view (`ViewState.wall`); inside `reach` the muzzle lifts and the
  gun pulls in towards him, the closer the more, eased so it doesn't snap.
  Aiming or shooting at a wall puts it back on the sight.
- The rules are fpfeel.ts's (`carryStep()`, `carryPose()`), the drawing
  viewmodel.ts's. `?fp` has a Carry group for its numbers.
- **Checked:** `tests/fpfeel.test.ts` (the low ready and the sprint's
  carry, straight up on aim, a shot (held a moment) and a reload; relaxed
  after a few seconds, back on a look, a move, aim or a shot; the wall's
  lift and pull-in, back on the sight aiming or shooting; smooth at 30, 60 and 144 frames a second), recorded
  frames on a desktop and a phone upright (standing, relaxed, jogging,
  sprinting, aiming and firing on the run, walking into a wall).

## After the plan: the polish pass (2026-12-12)

The owner's call (2026-12-11): after the climb plan, "run a full polish
across all firstperson animations and look for bugs and bad build
instances". Every first-person animation on foot was played frame by
frame on a stepped clock (30 frames a second of the game's time, whatever
the machine's speed) and read: standing and the glance, jogging,
sprinting, pulling up, jumps, the crouch and slide, walking, the guard,
punches, kicks and the dodge, the low vaults and the climbs, the gun
(draw, the low ready, the sprint's carry, aim, fire, reload, jump, peek,
holster, put away for a climb), on a desktop and a phone upright, and the
car's and the bike's views.

- **Found and fixed: the fists crossed over.** Coming up into the glance
  at his hands, into a jump's arms and pulling up from a run, and going
  down again, the two fists passed through each other in the middle of
  the view. Each arm's reach was laid on the skeleton's side sign, which
  from his eyes is the other way round (he faces his own +z: his +x arm
  is on the eye's left), so each arm reached to the other's side and came
  back. fparm.ts `eyeSide()` now gives the arm's side of the view, and
  fistsview.ts lays the reaches, the arcs, the stumble's brace and the
  guard's life on it. The arms stay on their own sides; the thumbs are
  on the inside, as the guard's always were. The arcs' bulge and the
  brace now go outward, as their notes say.
- **Found and fixed: nothing of his arms over a low vault.** In first
  person a low wall or kerb was only the camera gliding over. His body's
  arms are drawn there now (the climb's way, `docs/climb-plan.md`), so
  the hand he plants on the top shows; an arm is hidden once its hand is
  under or behind him (fparm.ts `armAhead()`). The eye goes into his head
  for the vault (climbview.ts `vaultEye()`): his body dives forward over
  the thing, and at standing height the camera sat behind his own
  shoulders, which showed as dark stubs at the bottom of the view.
- **Read and left:** his body's own idle gesture (an arm lifted out, the
  same from behind); the gun lit pale for the frame of a shot.
- **Read, then fixed on the owner's call (2026-12-12, after the pass
  merged):** three things that were there before the pass.
  - *On a phone upright the guard's right fist sat half off the screen's
    edge.* The clips' guard holds one fist wider than the other. The
    guard's fists are now kept inside the view's sides on a narrow screen
    (fparm.ts `GUARD_SHOT`), both wholly in shot and apart.
  - *On a phone upright a jump's hands came up off the screen's sides.*
    They come up into shot now, apart and over the touch buttons' tops
    (fpfeel.ts `MOMENTS.air.tight`, `airAim()`), and soon enough to show
    in a standing jump, which is over in a third of a second
    (`airShare()`). This changes the 2026-12-07 call for the air only:
    running and walking the arms still hang as they would.
  - *The "Get out" prompt sat over the dials in the car's driver's seat.*
    With a mouse it goes to the bottom left there (drive.ts `.in-seat`,
    walk.css).
- **Checked:** `tests/fparm.test.ts` (his arms on their own sides of the
  eye through every reach, the old side crossing; a vaulting arm shown
  only while its hand could be in the view), `tests/climbview.test.ts`
  (the vault's eye: in, held over the top, out, never snapping), recorded
  frames before and after. Typecheck, lint, `npm test`, `npm run budget`, `npm run smoke`.
  The three fixes after it: `tests/fparm.test.ts` (the guard's fists
  inside a phone's view, eased, a wide screen untouched; a jump's fists
  in shot, low, apart, the reach's share), frames on a phone upright
  (the guard, a standing and a running jump) and on a desktop (the car's
  four views).


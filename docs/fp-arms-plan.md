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

## Phase 1: the arms and the view's step (built 2026-12-05, for the owner's sign-off)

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

## Phase 2: walking and moments (next, waits on Phase 1's sign-off)

- A gentle walking swing, the hands just peeking into view at the front.
- The arms rising into a jump and catching the landing; swinging forward
  and settling as he stops; a stumble out of a hard landing.
- The sprint's start and stop: the arms thrown into it, the view leaning
  in a touch, and back.
- The numbers the owner settles on with `?fp` made the city's own.

## Phase 3: the rest of first person (to be agreed)

- The gun's hands (fine as they are, the owner says) on the same clock, so
  their bob and the arms' swing match.
- Idle life with empty hands (a breath, a glance at the hands).
- The phone tier checked for every piece.

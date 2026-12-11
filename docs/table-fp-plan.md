# The table games in first person: a plan

The owner's call (2026-12-08), debugging the first-person gun: "playing pool
keeps the gun up instead of putting it away" (fixed first: any arcade game
puts the gun away, `docs/guide/emporium.md`), then "upgrade first person in
the pool game so the player is holding the cue". Built one phase at a time,
each with the owner's sign-off. Keep this file and its row in
`docs/plans.md` up to date.

## Where it starts

- **Pool** (`docs/guide/emporium.md`, Phase 8 of `docs/emporium-plan.md`):
  played at the real table, the camera over it (poolhall.ts `poolView()`:
  behind the cue ball along the aim while a shot's lined up, else from over
  his end). The cue floats on its own by the cue ball (tablegame3d.ts
  `tablePieces()`), drawn back by the charge; Degen stands at the table's end,
  not holding it, first person or not.
- **Darts** at the oche: the camera over his shoulder on the board
  (`dartsView()`); the dart flies from nowhere in particular.
- **Bowling** on the lanes (gamefloors.ts `laneView()`): the camera behind
  him; the ball rolls from the foul line.
- The Brook & Lantern's table and oche (`docs/pub-games-plan.md`) share
  tablegame3d.ts's pieces, so they get the same.

## The owner's picks (2026-12-08)

- **Pool's view in first person:** down the cue, from his eyes, bent low over
  the table: his bridge hand on the cloth with the cue through it, his right
  hand on the butt, pulling back as the power's charged.
- **The bridge:** an open bridge, a new hand: the palm flat on the cloth,
  the fingers spread, the cue resting in the V of the thumb.
- **Also:** third person too (Degen bent over the cue, holding it), darts in
  first person, bowling in first person.

## Phase 1: pool in first person

- **The view:** with first person on and your shot lined up (aim, charge),
  the camera is his eye bent over the cue: low over the cloth, behind the cue
  ball along the aim, looking down the shot (a new view beside `poolView()`,
  DOM-free in poolhall.ts, tested). Between shots and the house's turn, he
  stands at his end as now.
- **His hands:** the right hand (fparm.ts's fist, closed round the butt) and
  the forearm under the view; the left an open bridge on the cloth about a
  forearm behind the cue ball, the cue's shaft lying in the V of its thumb.
  Each arm solved to its shoulder (`solveArm()`), dressed by his outfit as the
  fists are (fistsview.ts's sleeves).
- **The cue in his hands:** the floating cue drawn through the bridge and
  into his grip; the charge slides it back through the bridge and his right
  arm back with it, the shot strokes it through; the guide as now.
- **Third person** stays as it is for now (Phase 2).
- **Checked:** the view and the hands' places in tests (the bridge on the
  cloth, the cue through it to the grip, in shot, nothing through the table);
  frames on a desktop and a phone (aim, charge, the stroke, the house's turn);
  the draw calls and the phone tier; the smoke's pool scene.

**Built (2026-12-08, waiting on the owner's sign-off):**

- cuestance.ts (DOM-free, `tests/cuestance.test.ts`): `cueStance()` his stance
  down a shot from the cue ball, the cloth and the aim (`CUE_FP`, his
  metres: the eye back and up, the bridge's place, the grip, the
  shoulders; `BRIDGE` where the cue rests in the hand's V), `cuePull()` how
  far the charge draws the cue (to just short of the bridge). The tip slides
  back along the cue's own line, as a stroke does. tablegame3d.ts
  `cueStanceAt()` reads it from a table and a state (null for the house's
  turn, a rolling table or a potted cue ball), and `pool()` draws the cue
  through it.
- The camera: poolhall3d.ts `poolCam()` and pubgames3d.ts `cam()` take first
  person (arcade-ui.ts asks walk.ts `firstPerson`) and give his eye and
  the stance as the view's `cue`; between shots `poolView()` as before.
- The hands: cuehands.ts (lazy, `the cue` in walk.ts) draws them in the world
  with the outfit's sleeves (fistsview.ts `armPieces()`, `fist` off for the
  bridge's arm): the open bridge (fparm.ts `bridgeGeometry()`: the palm
  tented, four fingers spread on the cloth, the thumb raised, its V), the
  right fist round the butt, each arm solved to its shoulder. Degen's body
  isn't drawn while they are.
- Checked: the tests; frames at the hall's table on a desktop and a phone
  upright (aim, charge, rolling, back out); the smoke.

## Phase 2: pool in third person

- Degen walks to the cue ball's side for each shot and bends over the cue:
  the bridge hand on the cloth, the cue in his right hand, drawn back by the
  charge; straightens between shots. The camera as today.

**Built (2026-12-10) and live:**

- cuestance.ts (DOM-free, tested): `cueSpot()` where he stands (back from
  the grip along the cue and to its left, `CUE_TP`; pushed back clear of
  the rail where that's in the table, and `reach` false when that took him
  too far for a lean over the rail), `cueRoute()` the way there round the
  table by one corner or two (a `TableRect`, tablegame3d.ts `tableRect()`
  from the table's new `rail`), `cueView()` the camera.
- moments.ts: a `cue` moment (walked there, `via` the corners; down,
  held, up: `MOMENT.cue`); momentposes.ts `CUE_POSE` bends him over it,
  the arms reaching the grip and the bridge. walk.ts `cueBody()` starts it
  from the arcade's view (`cue`, `table`), keeps its spot and hands on the
  live aim, shuffles him round as the aim turns and stands him up to walk
  round past `CUE_TP.drift`, and lets him up for the house's turn.
- **The camera changed after all:** today's view behind the cue ball sat
  on his back once he was there, so your shot's view is now back over his
  right shoulder (`CUE_TP.cam`); between shots and the house's as before.
- **A shot beyond his reach** (the cue ball out in the middle, the shot
  away from him) leaves him standing and the cue on its own, as before; a
  bridge stick could come later.
- His left hand is his own fist on the cloth, not the open bridge (that's
  first person's); the slung rifle stays on his back.
- **Closer (2026-12-11, the owner's pick: "Pool camera closer"):**
  `CUE_TP.cam` from 2.4 back and 1.55 up to 1.9 back and 1.05 up, a little
  further out to his right (0.4) and looking nearer (0.35 ahead of the
  bridge), so he and the shot fill the view; checked in the lounge, the
  pub and a phone upright.

## Phase 3: darts in first person

- From his eyes at the oche: the dart in his right hand before the board,
  drawn back and thrown as the throw's charged and let go; the sight as now.

**Built (2026-12-11) and live:**

- dartstance.ts (DOM-free, `tests/dartstance.test.ts`): `dartStance()` his
  eye at the oche (first person's height, leant in, `DART_FP`), his right
  hand low and to the right of it so the board shows, the dart held at his
  fingertips over the fist pointing at the sight, and the throw over the
  dart's flight (`throwOffset()`: drawn back and up, snapped forward, let
  go at `release` from `from`, followed through and dropping). Only your
  throws are in his hand (tablegame3d.ts `dartStanceAt()`); the house's
  turn and between visits his hand's down, the view still his eye.
- The camera: poolhall3d.ts `dartsCam()` and the pub's `cam()` give his
  eye and the stance (`dart`) in first person; third person as before.
- The arm: darthands.ts (lazy, `the dart` in walk.ts), the right arm in
  his sleeve and the dart (its flights a small cross, as seen from
  behind); tablegame3d.ts's `board()` flies your dart from his fingers.
- Checked: the tests; frames at the lounge's oche and the pub's, a phone
  upright; the smoke. The throw is a quarter of a second, too quick for
  the frames: its move is the tests'.

## Phase 4: bowling in first person

- From his eyes on the approach: the ball in his right hand, the steps, the
  swing back and the release at the foul line, the ball rolling on down the
  lane in view.

**Built (2026-12-11, waiting on the owner's sign-off):**

- bowlstance.ts (DOM-free, `tests/bowlstance.test.ts`): `bowlStance()` his
  eye over his feet back on the approach (`BOWL_FP.start`), on the arrows,
  the ball held low and right before his chest in his right hand. Holding
  the button he walks up the approach (`walk`, `steps`, the eye bobbing),
  the ball pushed away and swung back on his straight arm as far as the
  power's up and forward again as it falls (`swingAt()`). Let go: the slide
  to the line, crouched and leant in (`crouchAt()`), the arm swung through
  and up ahead (`throughAt()`), the ball leaving his fingers just past the
  bottom by the foul line (`freeAt()`) and drawn from there onto the rules'
  ball (`catch`); a quick let-go holds the arm a moment till he's slid up
  (`armTime()`). The view lifts from the arrows to the pins as it rolls;
  the arm drops out of view and he stands to watch. The rules
  (arcade-bowl.ts) are unchanged.
- The camera: gamefloors3d.ts `bowlCam()` gives his eye and the stance
  (`bowl`) in first person, kept to as he walks up and slides (walk.ts),
  not eased after; between balls it cuts back to the start. Third person
  as before.
- The arm: bowlhands.ts (lazy, `the ball` in walk.ts), his right arm in
  his sleeve, the hand cupped under the ball; the ball is the lane's own,
  drawn where the stance says (`showBowl()`). The power's bar stands in
  the lane's left gutter at the arrows in first person, where a phone
  upright sees it too.
- Checked: the tests (every lane, five holds from a quick let-go to two
  seconds, played through the rules); frames on desktop, a phone upright
  and in third person; the smoke. The swing and the release are too quick
  for the frames: their move is the tests'.

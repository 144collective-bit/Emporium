# The golf game: playing Knob Hill (a plan)

The owner's call (2026-11-21, `docs/golf-plan.md`): "once this is built we will make a golf game dynamic so we can play
actual golf on the course ... later we make it a game in the game". The course is built (`docs/golf-plan.md` Phases
1 to 5); this is its game, the golf plan's Phase 6, its own plan (the owner's pick, 2026-11-22: "1").

Nothing is built until the owner signs off a phase; keep this plan up to date. The guide for what's built is
`docs/guide/golf.md`.

## The owner's answers

| Question | Answer |
| --- | --- |
| Plan the golf game next | Yes (2026-11-22) |
| The swing | The three-tap meter on a keyboard (start, power, accuracy); on touch a pull-back drag, with the same power and accuracy behind it |
| Degen holding a club | Yes: golf is the one exception to "his hands hold only weapons" (docs/wardrobe-plan.md Phase 1), a club in his hands only while a round is on |
| How long a round | The player's pick each time: a hole, the front nine, the back nine or all eighteen; a round left is carried on later |
| Between shots | The camera flies to the ball |
| Phase 1 | Go (2026-11-22); built, signed off (2026-11-23: "1") |
| Phase 2 | Go (2026-11-23); built, signed off (2026-11-23: "3", hold before Phase 3) |
| Phase 3 | Go (2026-11-23: "1"); built, signed off (2026-11-23: "1") |
| Phase 4 | Go (2026-11-23: "1"); built, signed off (2026-11-24) |
| Phase 5 | Golf paused after Phase 4 (the owner's call, 2026-11-24); go 2026-12-02 ("Pass 5: the game modes"): the challenges and the caddie built and merged; the records board (the owner's pick, 2026-12-02) built on the branch |
| The polish | "polish the golf course and the golf game play" (2026-12-01): game feel straight away, gameplay first, "make the hud and controls to the highest possible standard. do 3 passes of improvement"; each pass kept on the branch, main only on the owner's word |
| Pass 4 | "run another pass and make improvements and upgrades to the game. Menus, camera angles, controls, course map upgrade with hole selection" (2026-12-01); the course map drawn in the menu, smart follow for the camera, shown to the owner before main |
| The view cleared | "The golf game on the phone looks crowded by the hud. Redesign it so the view of the game is not obscured. Also remove the black outline around the greens and fair etc" (2026-12-05): the slim top strip, the city's header hidden in a round, all the course's ink gone (greens, tees, bunkers, cart paths) |
| The upgrade | The owner's answers, 2026-12-05 (below, "The upgrade"): looks first |

## What it is

Degen plays Knob Hill's eighteen holes as they're laid: the ground, the lie and the wind decide every shot. An arcade
game, easy to pick up on a phone, with enough in it to get better at: aim, pick a club, swing with a meter, read the
green. Rewards are Dorras and XP only, like the kart park's. Nothing in it costs real money.

## How it plays (the design, for the owner's sign-off)

- **In:** at the clubhouse's door, "Play golf" (walk.ts's prompt, `live.closed()` first); the City view's panel's
  Walk in stays. The menu (the arcade kit, `.mk`): **Play** (a hole, the front nine, the back nine or all eighteen),
  **Practice** (the putting green and the nets by the clubhouse), **Card** (your best rounds and each hole's best),
  later the daily challenge.
- **A shot:** you stand at your ball, the camera behind it looking down the line, an aim line out to where the
  club carries (bending with the wind), the club picked for the distance (change it up or down). Aim left or right;
  swing with the meter (the classic three taps: start, power, accuracy; or a pull-back on touch: the owner's pick
  below). Off the top of the meter is more distance and less control; a miss at the end hooks or slices.
- **The ball:** it flies (gravity, the air's drag, the wind, a little height from the club's loft), lands, bounces
  and rolls by what it lands on (the course's own `surfaceAt()`: firm on the fairway, soft in the rough, dead in a
  bunker, quick on the green), and rolls with the ground's slope (`golfLift()`'s grid). The camera follows it.
- **The lie** decides the next shot (golf.ts's surfaces): the fairway clean, the first cut a touch less, the rough
  shorter and wilder, the native grass and the woods' land a chip out, a bunker only a wedge (sand wedge out of a
  greenside one), the water a penalty stroke and a drop by where it went in, off the club's land a stroke and play
  again (out of bounds). A tree in the way stops a ball (the woods' trees, golflift.ts `golfTrees()`).
- **Putting:** on the green the camera comes down behind the ball, a grid over the green shows its slope (arrows
  or a moving sheen), the meter's power is the roll's length; the ball breaks with the slope and drops when it's
  slow enough over the cup.
- **Between shots:** the camera flies to the ball (no walking between shots: it's quick on a phone); Degen is shown
  at the ball for each shot. Between holes, on to the next tee the same way. A round can be left at any hole and
  carried on later (the save keeps it).
- **The other golfers:** the groups out on the course (Phase 5) keep off the hole you're playing (their round skips
  it while you're on it), so nobody's in your way.
- **The card:** strokes a hole, par, the round against par, the best round and each hole's best kept; birdies,
  eagles, holes-in-one counted.
- **Rewards** (Dorras and XP only, game numbers): XP for every hole finished and more for par, birdie, eagle and an
  ace; Dorras for a round by its score against par, under the daily prize cap as the kart park's races are
  (`PRIZE_CAP`: a new count for rounds); missions and badges (a first birdie, a round under par, all eighteen).
  Free play (`FREE_FOR_NOW`) changes nothing here: nothing in golf is bought.

## The rules and the view (the code)

- **`golfgame-sim.ts`** (DOM-free, on `DOM_FREE`, seeded, tested in `tests/golfgame.test.ts`): the clubs (`CLUBS`:
  carry in tiles at the course's half scale, a driver about 90, a sand wedge about 22, loft, how each lie takes it),
  a shot (`strike()`: aim, power, accuracy, the lie, the wind → the ball's launch), the flight (`fly()`: a fixed
  step, gravity, drag, the wind), the landing (`bounce()` by surface), the roll (`roll()` on the slope, by surface),
  the cup (`holed()`), the penalties (water, out of bounds, the drop), the trees (`treeHit()`), the hole and the
  round (`newRound()`, `nextShot()`, the card). A test "golfer" (the sim's own bot, aiming at the pin with the right
  club) plays every hole: each must be playable within par plus two, no ball ever stuck, every drop on dry land.
- **The save:** in tycoon.ts's save as the kart park's is (`golf`: the round in progress, the card's bests, the
  counters), its migration in `cleanSave()` and a new save version; no new localStorage key (none for
  `BACKUP_KEYS`). Paid through `finishGolfRound()` / `finishGolfHole()` → a result, booked in the ledger (`golf`).
- **The view:** its own chunk, loaded when the menu first opens (`lazy()`, as the kart game's `kartgame.ts`):
  `golfgame.ts` runs a round (the camera, the aim line, the ball and its trail, the flight's follow, the putting
  grid, the sounds: a club's strike, the ball in the cup, a splash), `golfgame-ui.ts` the menu, the HUD (hole, par,
  strokes, the club, the wind, the lie, distance to the pin) and the card. Degen's swing and putt are the crowd's
  rows (Phase 5's `golf` and `putt`) played on his figure.
- **The boot** stays as it is: everything but the door's prompt and the panel's line comes with the game's chunk
  (`npm run budget`).

## The phases (each with the owner's sign-off)

### Phase 1: the rules

`golfgame-sim.ts` and its tests: the clubs, a shot, the flight, the landing, the roll on the slope, the lies, the
penalties, the trees, the cup, a hole and a round, the bot's rounds. Nothing on screen yet. A map from the data
(`npm run golfmap`): every hole with the bot's shots drawn on it, for the sign-off.

**Built** (2026-11-22; `docs/guide/golf.md`):

- `golfgame-sim.ts` (DOM-free, on `DOM_FREE`, seeded): `CLUBS` (Driver 92, 3 Wood 80, 5 Iron 66, 7 Iron 54, 9 Iron
  42, Wedge 32, Sand Wedge 20 tiles of carry; the Putter, `PUTT_MAX` 26), `lieTake()` and `SPRAY` (the lie's share
  and wobble), `launchOf()` (each club's launch speed found from its carry), `strike()` (the flight with `GRAVITY`,
  `DRAG`, the wind and a hook or slice's `CURVE`; `OVER` off the top of the meter; the trees, `inTree()`, `TREE`; the
  landing's `BOUNCE` and the roll's `ROLL` by surface, the slope's `SLOPE_PULL`; the `CUP`; the water and out of bounds
  with `dropBy()`, `outOfBounds()`; the result's `path`, `carry`, `lie`, `holed`, `penalty`), `newRound()` /
  `playShot()` / `windOn()` / `toPar()` / `roundOver()` (`MAX_STROKES` 10 picks a hole up, `WIND_MAX` 5), `botShot()`
  (the test golfer: the club that gets there, a search of aims and powers on the sim, two passes on the green).
- The tests (`tests/golfgame.test.ts`): the carries off the 1st tee, the wind, the slice and the hook, the meter's top,
  the lies, putting's length and the cup, the water's drop on dry land at every lake, out of bounds (two strokes, the
  ball back), the trees, the card and the pick-up, the same with the same seed; the bot round all eighteen within par
  plus two a hole and under par (it never mishits: -15 to -18), a golfer who mishits a little about par (+1 to +9 on
  the seeds tried), no hole picked up.
- The map: `GOLF_ROUND=3 npm run golfmap -- game-phase-1-round` (`docs/golf-shots/game-phase-1-round.png`): the
  mishitting golfer's round on seed 3 drawn shot by shot, 9 over par. `GOLF_ROUND_BOT=1` draws the bot's.

### Phase 2: a shot on the course

The game's chunk and its first look: the clubhouse's "Play golf", the 1st tee, aiming, the meter, the ball's flight
and roll followed by the camera, Degen's swing, the next shot from where it stopped, holing out. One hole playable,
on a desktop.

**Built** (2026-11-23; `docs/guide/golf.md`): Play golf at the clubhouse's door (the live settings' `golf` gates
it) opens a round of the 1st hole: Degen at his ball with a club in his hands, the camera behind the ball, the aim's
ring and line, A / D to aim, W / S the club (the one for the distance picked first), Space three times (the meter:
start, power on the way up, accuracy on the way down), his swing or putt, the ball's flight and roll followed by the
camera (its trail behind it), a pop for the water, out of bounds or a tree, the camera flying on to the next shot,
the hole's card (its strokes and their name, Again or Done), Esc or Quit out. The HUD: the hole, its par and name,
the stroke; the club, the distance to the pin, the lie; the wind's arrow and speed; the meter. In the boot 1.4 KB
(770.5 KB): walk mode's hooks; the game's own chunk the rest. The smoke plays a shot (`golf`). Shown to the owner
with the smoke's pictures. The crowd's groups now start part-way round their nine (golflife.ts `offset`), not on the
1st tee; keeping them off your hole is Phase 3's.

### Phase 3: the round

All eighteen (a hole, a nine or the round), the putting camera and the green's slope shown, the penalties' drops, the
card, the save (the round kept and carried on), the other groups keeping off your hole, the rewards (XP, Dorras under
the daily cap), the ledger, missions and badges.

**Built** (2026-11-23; `docs/guide/golf.md`): Play golf opens the clubhouse's menu: Continue a round left
part-way, a hole on its own (picked with its arrows: its name, par and your best), the front nine, the back nine or
all eighteen, the bests. The round's kept on the save after every shot (save v15's `golf`), so Quit or Esc keeps it
for Continue. Each hole done shows its card (its score's name, its XP, Next hole: the camera flies to the next
tee); the round done, its card (the strokes against par, its Dorras by each hole's score: an ace 2,000, an eagle
900, a birdie 400, a par 150, a bogey 60, under the day's cap (the first 4 rounds in full, then 35%), its XP, your
best, Again or Done). The HUD says which hole of how many and the score so far. On the green the slope's shown, a
chevron a tile pointing downhill. The crowd's golfers on the hole you're playing step off the course till you're
done with it. Missions (Tee off, Birdie, Nine holes) and badges (Golfer, Birdie hunter, Hole in one, Under par). In
the boot: the save's golf, counters, ledger and cap, the missions (770.6 KB). Fixed on the way: Degen stands back
where he was at the door after a round, facing it; the driver's picked first only off a tee.

### Phase 4: phones, pads and polish

Touch (the meter or the drag, the aim, the club), the gamepad, the phone tier's camera and HUD at 320 to 1440 wide,
upright and on their side; reduced motion (the ball still flies: it's the game, without the camera's shake); the
sounds; `?fps` and `?bench` on the course; the smoke play-through plays a hole.

**Built** (2026-11-23; `docs/guide/golf.md`): on a touch screen ◀ ▶ aim, Club ▲ ▼ and View in a row over the meter,
and the swing's a pull-back anywhere over the course (down is the power, full at 30% of the screen's height, its lean
off straight down the hook or slice as a slingshot's; its line drawn as you pull); the pad (the stick or the d-pad
aims, LB / RB or the d-pad's up and down the club, A the meter, R3 or Y the camera, B or Start quits; the menu and the
cards by the d-pad and A); the HUD's hints follow what you last used; sounds (the club's strike, a putt, the landing,
a tree, a splash, the cup, the round's fanfare); under reduced motion the camera cuts between shots and only turns
with the ball. Checked at 320, 375, 768, 1024 and 1440 wide and phones on their side (upright under 480 the club's
block drops under the hole's; under 420 tall the hole's name and the lie are left out); walk mode's fist buttons hide
in a round. `?fps` on the 1st tee: 142 draws (the course in view; the game's own are 5: the ball, its trail, the
aim's ring and line, the green's chevrons), 120 on the phone tier; `?bench`'s `golf` and `golf-green` views cover the
course. The boot unchanged (770.7 KB): all of it in the game's chunk and sound.ts's. The smoke's `golf` plays the 1st
hole through to its card, `golf-touch` a phone's pull-back swing.

### Phase 5 (later, the owner's to choose; golf paused after Phase 4, 2026-11-24)

The daily challenge (closest to the pin on a par 3), the practice range's and putting green's games, records and
boards ready for the game server, a caddie's tip.

## The polish (the owner's call, 2026-12-01: three passes, the HUD and controls to the highest standard)

Game feel first. Each pass is checked in pictures (desktop 1280 wide, a phone upright at 375, a phone on its side at
844 by 390: the tee, the meter, the flight, a putt, an approach) against the one before, and kept on the branch.

### Pass 1: reading the shot, the meter, the HUD (built 2026-12-01)

- **The shot read before it's played** (golfgame-sim.ts, tested): where a shot first comes down (`ShotResult.land`;
  `strike()`'s `toLand` stops there), a club's reach at each of the meter's powers from where the ball lies along the
  aim in the wind (`reachTable()`, `REACH_POWERS`, `reachAt()`), the power for a distance (`powerFor()`, `short` past
  its reach), the swing's word (`swingWord()`, `SWING_WORDS`: Perfect or Smashed, Draw or Fade, Hook or Slice; a putt
  Pulled or Pushed), a tap-in's distance (`GIMME`).
- **On the course:** a dotted arc of the flight to where it lands and a ring there, struck straight at the power that
  reaches the pin (full when it's out of reach; green when the pin's in reach, cyan when not), drawn over everything
  and a few pixels across at any distance; a putt's first stretch of roll (`PUTT_SHOWN`) with its break; a flag over
  the pin with its distance wherever it is on screen (under the HUD's blocks); the ball kept a few pixels across, its
  shadow in the air, a ring where it'll come down; the green's slope chevrons quieter.
- **The meter:** its sweet spot (Perfect) and the draw or fade either side placed from `METER` and `SWING_WORDS`, the
  power filling up from the line, past full in hot stripes, the pin's power ticked, the distance live (what the power
  so far sends it), or before the swing the pin's share of full or "Pin out of reach"; a press is read between frames
  (the frame's clock plus the time since it), so the swing counts where it really was without the meter jumping on a
  slow frame.
- **The HUD**, in the arcade kit (golf.css): the hole's number on a coin badge with its par, length and name, the
  stroke and the round so far; the pin's distance big with up or down to it, the lie's colour, name and share of a
  full shot (hot under three quarters); the wind on a compass (up the screen down the aim, turned the screen's way) and
  in words (behind, into, from the left or right), Quit as the kit's ×; along the bottom the club's picker (the clubs
  either side to step to, its true carry from here), the meter, the tip and the distance, and the controls' legend
  for the input in use (keys, the pad's buttons, touch's drag and pull). Numbers in the plain face (the pixel face's
  5 and 8 read alike). The controls card sits low on the right in a round, clear of the HUD.
- **After a swing:** its word as it's struck (green, coin or hot), "Carry" where it lands, where it stopped (its lie,
  how far in all, how far to go).
- **Controls:** the aim starts at a fine nudge and speeds up held (`AIM_SLOW`); on touch a drag across the course
  aims (`DRAG_AIM`), a pull down swings; a putt inside `GIMME` that drops is tapped in for him (still a stroke).
- **The camera:** behind and to his side, the ball in the lower third over the HUD, looking down the way toward
  where the preview lands.

### Pass 2: views, the fly-over, the scorecard (built 2026-12-01)

- **V cycles three views:** behind the ball, the landing (high behind where it comes down; a putt: from beyond the
  cup back down the line), over the hole; the view's named in the note.
- **Each hole opens with a fly-over** from over its green back to the tee (`TOUR`), its number popped and its par,
  length and name noted; any key, press or tap skips it; none under reduced motion (a cut).
- **The clubhouse's menu** looks out over the 1st hole from behind its tee.
- **The scorecard** for a round of more than one hole (`scorecard()`): a nine to a row, each hole's number, par and
  strokes (birdies and better ringed in green, an eagle twice; bogeys boxed in coin, worse boxed twice in hot; the
  hole being played lit), each nine's total; on each hole's card and the round's, and over the course on C (the pad's
  View, a tap on the hole's block). keymap.ts `scorecard`.
- **A touch screen buzzes** at the strike and in the cup (never under reduced motion).
- The smoke's `golf` and `golf-touch` skip the fly-over (a key, a tap) before the swing.

### Pass 3: clear touch buttons, the hole's preview, more throughout (the owner's asks mid-pass, 2026-12-01: "add clear control buttons in the touch screen mode. also allow a preview mode of the hole that shifts the camera. make more improvements throughout the golf game.")

- **Touch's bar of clear buttons** (shown on a coarse pointer), an icon over a word each, a finger's width: ◀ ▶ Aim
  (held to turn), a big coin-yellow **Swing** that's the meter's three taps and says which is next (Swing, Power,
  Accuracy; Skip in the fly-over, Back from the preview), View, Hole (the preview) and Card (a round of holes). The
  pull-back and the drag across still work over the course; the meter takes a tap too. At 340 wide and under, icons
  only.
- **The hole's preview** (`look`: P, the pad's X, the Hole button): the camera flies up over the hole at a spot along
  it (from just past the ball) and glides as it's moved, along it and across (W / S and A / D, the d-pad and stick, a
  drag over the course, the mouse's wheel), its bar saying how far it is from there to the pin and how to move; back
  to the ball on P, Esc, B, Back or Hole (`LOOK`, `enterLook()`, `exitLook()`, `lookCamera()`, `lookMove()`). The
  shot's preview and its landing's tag stay drawn, so the landing reads in the hole's shape.
- **The landing's tag** over its ring: what the preview comes down on (the fairway, the green; the rough or long grass
  in coin; a bunker, the water, out of bounds or the trees in hot).
- **The desktop's legend** is buttons (a click does what its key does: Swing, View, Hole, Card, Quit).
- **Phones frame the ball above their controls** (upright and on their side the shot camera looks further down);
  the cup's view higher and further back; the fly-over and the preview hide the bottom's controls; walk mode's own
  View button hides in a round.
- keymap.ts: `preview` (P, X, Hole), the touch Swing's words.
- Fixed from its pictures: the fly-over's and the preview's switch set every frame (the bottom's and touch's controls
  came back only on a reload before), the landing's tag under its ring (clear of the pin's flag), the hole's block
  giving way at 320 (its name cut short, never under the wind's), Swing dimmed while it can't act, a big screen's
  readings a size up (1400 wide and more), the last shot's trail cleared when a shot's readied (a ball out of bounds
  played again from the tee looked still out there).
- The pictures: `docs/golf-shots/polish/before.jpg` (the HUD before the polish) and `after-wide.jpg`,
  `after-phones.jpg` (desktop at 1024, 1280 and 1440, phones at 320 and 375 upright, 768, and on their side).

### Pass 4: the course map, the menus, the flight's camera, more controls (the owner's ask, 2026-12-01)

- **The course's map** (golfmap.ts, DOM-free, on `DOM_FREE`, tested in `tests/golfmap.test.ts`): Knob Hill drawn
  top-down as SVG from its own data: its land (`COURSE`), the lakes on their shores (`lakeShore()`, where `lakeAt()` is
  1), each hole's fairway (`fairwayShape()`: its line, its half width either side), tee, green, bunkers, its line
  faint (a par 3's carry), its pin's flag and its number on a badge by its tee; each hole a group of its own
  (`data-hole`) with a wide clear stroke along its line to tap (`courseSvg()`). One hole cropped to itself with the
  shots played on it as a line of dots (`holeSvg()`). `MAP_COLOURS`.
- **The clubhouse's menu**: the map beside the hole picked (its number, name in coin, par, length, best) with Play
  hole n under it and the rounds (the front nine, the back nine, all eighteen) and the bests; any hole picked on the
  map or by its arrows, the one picked lit and the rest dimmed, the one a round was left on marked hot, a hole played
  at par or better ringed green. On a narrow screen the map on top; on a phone on its side side by side.
- **A hole's card** draws the hole with every shot played on it from the tee to where the last one ended
  (`holeShots`), and its Next names the next hole and its par.
- **The flight's camera** (smart follow, the owner's pick): it follows the ball up from behind, and once it's past its
  top turns to where it'll come down: an approach that ends near the pin (or in) to a camera off the green's side, a
  long one to beside where it lands, ahead of it (`followCam()`, `followTo`, `apexAt`); under reduced motion it only
  turns, as before.
- **More controls**: 1 to 8 pick a club (the driver to the putter); R (the pad's L3, the legend's Reset) aims back at
  the pin with the club for its distance (`recentre()`); Shift held aims finer. keymap.ts `recentre`, the aim's and
  the club's words.
- Fixed from its pictures: the hole's card a set width and its own rows on a phone (centred from the middle it
  shrank to half the screen; the shop panel's bottom sheet had rows of its own and the buttons fell outside its
  frame), the hole's map shorter on a phone's card, the HUD's bottom, touch's bar and the controls card out of the
  way of the card and the menu. The pictures: `docs/golf-shots/polish/pass4.jpg`.

### Pass 5 (Phase 5): the challenges and the caddie (the owner's pick, 2026-12-02)

- **The rules** (golfmodes.ts, DOM-free, on `DOM_FREE`, tested in `tests/golfmodes.test.ts`): three challenges
  (`CHALLENGES`): **Closest to pin** (the day's par 3, `dayHole()`, from its tee, three balls, the nearest counts),
  **Long drive** (`DRIVE_HOLE`: the hole whose opening stretch runs longest, three drives, the longest that ends in play
  counts, `IN_PLAY`, measured down the hole's line), **Putting** (five putts on the day's green from about 2, 4, 6, 8
  and 11 m round the pin, `PUTT_DISTS`, `puttSpot()`; the holed count). The day's hole, spots and wind the same for
  everyone that day (`daySeed()` of `dayKey()`). `scoreShot()`, `challengeResult()`, `better()`, `startBall()`.
- **The caddie** (`caddieTip()`): a line before every shot, the most useful thing first: the sand wedge in a bunker,
  a club more from the long grass, where the preview lands if it's trouble (the water, out of bounds, the trees, the
  sand), laying up when the pin's out of reach, the wind into, behind or across; on the green the putt's break.
- **The pay** (golfscore.ts `finishChallenge()`, tested): each one's best kept (Closest's for the day and ever: the
  save's `golf.modes`, `emptyModes()`, `cleanGolf()` giving an older save none, no new version), XP every time
  (`CHALLENGE_XP`), and Closest's Dorras for the day's first finish by how near (`CLOSEST_PRIZES`, `closestPrize()`:
  game numbers), under the day's prize cap as a round's and the owner's live `prizes` switch.
- **The view** (golfgame.ts): the menu's Challenges (today's hole and whether it pays, each one's best); a challenge
  played as a round of its one hole with the day's seed, never kept as a round (`challenge`, `startChallenge()`), each
  ball struck from where it starts and scored as it stops ("Ball 2: 3 m from the pin"), the HUD's line its name and
  ball, the next ball where it starts with the camera flown there, its card at the end (`showChallengeCard()`: its
  result, its bests, its XP and Dorras, Again or Done); the caddie's line in the note once each shot's ready.
- Still open in Phase 5: records and boards for the game server (multiplayer's off on degenemporium.com).
  The pictures: `docs/golf-shots/polish/pass5.jpg`.

### Pass 6: feel and sound (the owner's pick, 2026-12-02)

- **Spin** (golfgame-sim.ts `SPIN`, `spinHold()`, tested): a lofted club's first landing on the green or its fringe
  keeps less of its run (none lost at the 9 iron's loft and under, the sand wedge keeping `SPIN.hold`), so a wedge
  checks up and a long iron runs on; the bot still plays every hole within par plus two.
- **A great shot** (golfmodes.ts `greatShot()`, `GREAT`, tested): a hole in one, a holed shot from off the green (a
  chip-in near, "Holed out!" from further), a putt of `GREAT.putt` or more holed, an approach from `GREAT.approach` or
  more that stops within `GREAT.stiff` of the pin. It's played again slowly from the side of its path, letterboxed,
  its words on a tag (`REPLAY`, `startReplay()`, `endReplay()`; any key, press, tap or Swing skips it; none under
  reduced motion), and the gallery applauds (`golfClap`, a holed shot too).
- **Sounds** (sound.ts, combat.ts `Sfx`): a full drive (the driver or the 3 wood at nine tenths or more) its own
  crack (`golfDrive`) and a touch of camera shake (none under reduced motion); the downswing's swish (`whoosh`).

### Phase 5's last piece: the records board (the owner's pick, 2026-12-02)

- **The log** (tycoon.ts `GolfSave.log`, `GolfLogEntry`, `GOLF_LOG`: the latest 60; no save version, an older save's
  is empty and a broken entry's dropped in `cleanGolf()`): each finished round (a hole on its own by its hole, a nine
  or the eighteen by its kind, any other round), and each challenge that counted (its hole, its result), its day and
  its score, written by golfscore.ts `logGolf()` from `finishGolfRound()` and `finishChallenge()`. Plain data shaped
  for the game server's boards later (multiplayer is off on degenemporium.com).
- **The board** (golfrecords.ts, DOM-free, on `DOM_FREE`, tested in `tests/golfrecords.test.ts`: `golfBoard()`,
  `logRow()`, `PARS`, `RECENT`): Rounds (the best front nine, back nine and eighteen against their par, the latest
  rounds and holes, newest first), Holes (each hole's par, its fewest strokes, against par), Challenges (Closest's
  best today and ever, Long drive's and Putting's bests, the latest results).
- **In the menu**: Records under the bests opens the board over the menu's side (its three tabs, Back).
  The pictures: `docs/golf-shots/polish/records.jpg`.

### The view cleared (the owner's call, 2026-12-05)

- **The city's header** hidden while a round's HUD shows (the owner's pick: ✕ and Esc still quit; the scorecard and
  the hole's card still close).
- **On touch, a slim strip** along the top (the owner's pick of four layouts): the hole's badge, par and stroke; the
  distance, up or down, and the lie; the wind and ✕; three thin see-through bars on one line. The controls low in the
  corners: aim bottom left, View, Hole and Card by Swing bottom right, the club a chip over them, the meter slim
  between (upright, full width over them). The course between is clear and is still the pull-back's.
- **No ink on the course** (the owner's pick: all of it): the lines round the greens, tees and bunkers and along the
  cart paths are gone.
- Upright at 420 wide and under, the distance and the lie a second slim line under the strip; at 360 and under the
  par left to the hole's badge, card and fly-over. The pictures: `docs/golf-shots/polish/view-cleared.jpg` (a phone on
  its side, and upright at 375).

### The upgrade (the owner's answers, 2026-12-05; nothing built till a phase is signed off)

| Question | The owner's answer |
| --- | --- |
| The course's look | All four: sharper turf near the ball (crisp stripes and fringe, so the edges read without ink; phones keep half), 3D grass tufts near the camera, better water and sand (a shine and ripples; raked sand, a soft edge), trees and scenery (fuller trees by the holes, tee signs, yardage markers, a gallery by the greens) |
| The camera | TV-style shots (low behind the golfer, tracking the ball, a cut to the green as it lands, slow motion on a near thing), a green reader (low over the green, a moving grid of the slope), a richer fly-over (the hole's name, par, its hazards called out) |
| The swing | Keep the meter and the pull-back; add shot shapes (draw, fade, punch, flop) and a spin dial (top and back) |
| The ball | Lies and slopes (the ball above or below the feet, up and down hill, plugged in a bunker) that change the shot and show on the HUD; a better trail (a glow, a puff or splash where it lands, a scuff on the green); real-feel putting (each green's own speed, grain, lip-outs) |
| New ways to play | A match against rivals (made-up club golfers with their own skill and lines, hole by hole), a weekly tournament (four rounds, a board of made-up golfers, Dorras and XP only), skills and lessons (drills for each shot, XP), twists (target greens, a night round with glowing balls, a long-drive contest) |
| Getting better | Club sets bought and upgraded with Dorras (made-up makers: distance, forgiveness, spin), golf clothes from a pro shop at the clubhouse (the wardrobe's), ball colours and trails unlocked by playing, a golfer's skill tree on XP (a steadier putt, a better read of the wind) |
| Sound and character | A commentator's lines on screen (sound optional), Degen's reactions after a shot (the motion capture's), the course's sound (the gallery's murmurs and gasps, birds by the hole, the cup's rattle), a made-up caddie by the tee giving the tips |
| What first | The looks (the turf, the water and sand, the grass, the scenery), then to be set with the owner |

The phases, in that order, each for the owner's sign-off (rewards Dorras and XP only, every name made up, phones
checked on their tier, the draw-call budget kept):

1. **The looks**: the sharper turf, the water and the sand, the grass tufts, the scenery. Go (2026-12-05: "A");
   built on the branch, for the owner's sign-off: the hole being played painted sharp (8 pixels a tile, phones 4: a
   live texture, the baked textures' budget untouched) with the sand's soft lip and rake lines and the grass mottled;
   ankle-high tufts in the long grass round the ball; the lakes' own still water (a sheen, ripples, glints, the shallows
   and a lapping edge); the distance stakes (colour only) and a gallery round each green by day. Not yet: fuller
   trees by the holes (the course's woods are the boot's baked data: more of them is the boot's budget, so it waits
   for the owner's word). The pictures: `docs/golf-shots/polish/phase1-looks.jpg`. Signed off and merged
   (2026-12-05: "Merge it").
2. **The camera**: TV-style shots, the green reader, the fly-over. Go (2026-12-05: "Camera", "Ready, go"); built on
   the branch, for the owner's sign-off (the rules golfcam.ts, DOM-free and tested; drawn in golfgame.ts): a full
   shot's camera eases down low behind him as he swings, follows the ball up, and cuts to where it comes down (by the
   green on an approach) a moment before it lands; a ball finishing by the pin (or holed) slows as it rolls up to the
   cup, a putt's with a cut to low by the cup; on the green the Hole button (P, the pad's X) is Read, the camera low
   over the green round the putt (turned and drawn in by the preview's controls), a grid over the green warmer where
   it's steeper and dots running downhill; each hole's fly-over runs from high behind the tee along the hole to over
   the green, its fairway bunkers, the water by it and the green's bunkers called out as they come up (each a tag with
   its distance from the tee), then back to the ball. Under reduced motion none of it: the cuts and the slow motion
   off, the fly-over skipped as before, the read's dots still. The pin's, the landing's and the call-outs' tags carry
   the arcade kit's colours (`mk-skin`: their boxes had shown as bare text). The pictures:
   `docs/golf-shots/polish/phase2-camera.jpg`. Signed off and merged (2026-12-06: "Merge it").
3. **The play**: shot shapes and spin, lies and slopes, the trail, real-feel putting. Go (2026-12-06: "Play",
   "Ready, go"); built on the branch, for the owner's sign-off (the rules golfplay.ts, DOM-free and tested; played by
   golfgame-sim.ts `strike()`; drawn in golfgame.ts): five shapes (straight, a draw and a fade that start off the line
   and curl back to land on it, the draw running on and the fade stopping sooner; a low punch with the irons, under
   the wind; a high flop with the wedges, stopping dead) on Q, the pad's LT or the shape's button by the club, and a
   spin dial (back checks it up, a wedge's spins back on the green; top runs it on) on E, the pad's RT or the dial; both
   back to straight and none each shot. The stance on a slope (uphill, downhill, the ball above or below his feet)
   changes the shot and is said beside the lie; a steep fall into a bunker (a full flop) plugs, the next shot out
   shorter and wilder, the lie saying so (kept on the save). Each green its own speed and grain, said while putting;
   a putt too quick over the cup lips out. Where the ball comes down, a puff of sand, a splash or a little turf, and a
   pitch mark on the green; the trail fades behind the ball with a soft glow. Phones half the bits; under reduced
   motion none. The pictures: `docs/golf-shots/polish/phase3-play.jpg`. Signed off and merged (2026-12-06: "Merge
   it"; the shape and spin back to straight and none each shot, the owner's call). Next, the owner's pick: the pin's
   tag kept on its flag on a short screen, then Phase 4. The pin's tag fixed on the branch, for the owner's sign-off:
   it had been placed only while aiming, so through the flight it stayed where it was on screen as the camera moved
   (on a phone on its side most of all); now it follows its flag through the flight and after (the shot's own hole,
   the round moved on once it's holed), its distance the ball's as it flies, hidden once holed and in a replay, and
   kept over the bottom's controls as measured (`pinBottom`), not a fixed 150 pixels. Signed off and merged (2026-12-06:
   "Merge it"). Golf paused after it (the owner's call, 2026-12-06: "Pause golf"): Phases 4 to 6 wait for the
   owner's word.
4. **The ways to play**: the rivals' matches, the weekly tournament, the lessons, the twists.
5. **Getting better**: the club sets, the pro shop, the balls and trails, the skill tree.
6. **The character**: the commentator, Degen's reactions, the course's sound, the caddie.


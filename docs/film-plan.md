# Films: the director and the trailer (plan)

The owner's call (2026-12-19): "action cut scenes in the game... like an
animated short movie for a trailer". The owner's picks:

- **What it is:** a director, one engine for scripted scenes (camera paths,
  actors, title cards), with **the trailer as its first film**; the same
  engine later plays story cut scenes in the game.
- **The action:** driving and flying, a Fight Club bout, the range and its
  drones, a kart race and stunts. All inside the city's rules: nothing in
  the city attacks anyone, the crowd is never a target, the only fighting
  is in the Fight Club's ring, the only shooting at the dummies and the
  drones; no street races (retired).
- **Where it's watched:** an **MP4 for posting** (X, Telegram), recorded
  from the real city (`npm run film`). It also plays live in a browser
  from a hidden address (`?film=trailer`) for checking; no new page, no
  button on the title screen unless the owner asks for one.
- **How:** a phase at a time, each with the owner's sign-off.

All copy on the cards is draft until the owner says otherwise: made-up
names only, never the token, a price or a real brand.

## Phases

### Phase 1: the director, the recorder, the trailer's opening (built 2026-12-19)

- **The rules** (`film.ts`, DOM-free, `tests/film.test.ts`): a film is a
  run of shots; each shot a camera path through keys (where it stands, what
  it looks at, the lens), smooth through every key (a Hermite spline with
  Catmull-Rom slopes, so its speed carries through a key with no jolt), an
  ease over the whole shot, a hand-held shake, the city's clock at its own
  speed (slow motion), title cards (the logo, a title, a line) that fade in
  and out, fades up from and down to black. All from the film's own time,
  so the same second is the same picture every time.
- **The films** (`films.ts`, DOM-free): the trailer, a part a phase. Its
  opening, Sector 7 by night (25 s): high over the river drifting in on
  the Emporium with the title; low along the water under Harbour Bridge,
  "Sector 7"; up the Emporium's main tower from its foot to the hologram;
  down the Neon Mile's strip; pulled back over the lit city from the
  hologram, the title again, to black.
- **The director** (`director.ts`, its own chunk): `?film=<id>` goes
  straight into the City view as the review shots do, hides the city's own
  buttons, cards and pins, loads every district and builds every site,
  then plays: the camera on the path, the near plane brought in low down,
  letterbox bars (2.39:1 on a landscape screen, none on a phone held
  upright), the cards (the title screen's own logo for the logo cards), the
  black. While it plays the city runs on the film's clock (`index.ts` asks
  `clock()` for the frame's time), so traffic, water and the crowd move at
  the film's pace whatever the frame rate. Played live, ✕ or Esc stops it
  and it stops itself at the end; with `&rec` it waits to be told the moment
  (`window.__film.seek(t)`).
- **The recorder** (`scripts/film.mjs`, `npm run film -- trailer` after a
  build): the built site in headless Chromium, one frame at a time, piped
  to ffmpeg: `film/trailer.mp4` (H.264, 30 fps, 1280x720 unless
  `FILM_SIZE=1920x1080`; not kept in git). `FILM_STILLS=` takes stills to
  check the framing; `FILM_FROM` / `FILM_TO` one stretch. Each moment is
  drawn once (the director holds the city still between seeks) and a new
  shot's view is built before it's drawn; about ten minutes for the
  opening.

### Phase 2: tracking shots (built 2026-12-19)

The camera follows what already moves, read-only from the systems that move
them (`Shot.follow`, film.ts): `ride` puts its keys in the followed thing's
frame ([ahead, up, to its right]) and moves with it; `aim` stands the
camera in the world and turns it to the thing.

- **What runs on the wall clock** (an aircraft of the timetable, the
  monorail, a Sky Wheel capsule) is found from the clock (`scheduledPose()`),
  the same every time. Those systems run on `Date.now()` so they're the same
  for everyone, so a film with a clock of its own (`Film.clock`, a shot's
  `clock` at its cut) **stands in for `Date.now()` while it plays** and gives
  it back after (director.ts); the frame's own time (`cityPace()`) runs on
  small and smooth through the cuts.
- **A car of the traffic or a boat** is picked by the director as its shot
  starts, the nearest to the shot's spot (a car on the raised highway's deck
  by the ring's line, not only its height), and kept to the end of the
  shot unless the traffic puts it back elsewhere.
- **The trailer's tracking run** (between the Neon Mile and the finale, the
  trailer now 47.5 s): low behind a car down the raised highway's south
  side, "Hit the road"; jet A's take-off roll past the fence, "Take off";
  riding with it as it climbs; alongside the monorail out of Downtown Link;
  low on the water behind a boat under the bridges. The Sky Wheel can be
  followed (`wheel`) but isn't in this cut (a turn takes six minutes).

### Phase 3: Degen on screen (the actor)

Degen as an actor: put on a mark, walked, run, turned and acted (the motion
capture, the emotes, the moments: a door, getting in and out of the car)
along a path the film gives, the camera on him. Then at the wheel: his car
fast down the highway and the exits, his motorbike, his jet over the
skyline. Driven by a script in place of the keys (the same walk mode, the
same physics), so it looks as the game plays.

### Phase 4: the Fight Club bout

Degen and a sparring partner in the ring (the Fight Club's own moves and
records), the crowd round it; slow motion on the big punches (the shot's
`speed`), close cameras round the ropes. The only fighting there is.

### Phase 5: the range and the drones

Target practice at the range: the dummies, the drones taken out of the sky,
the shells, the muzzle's flash, slow motion. Never at anyone.

### Phase 6: the kart race and the stunts

Riverside Raceway: a race of karts, the camera low at the bends, on the
kerb, chasing; the jumps; the free-run and the climb over a wall.

### Phase 7: the cut

The whole trailer put together (about 60 to 90 s): the order, the pace,
the cards' words with the owner. A sound track only if the owner supplies
one (put on with ffmpeg; the city's own sound stays off until a visitor
turns it on). A 9:16 cut for phones (its own framing, no bars) and
1080p.

### Phase 8: cut scenes in the game

The same director playing short scenes in play (waking at home the first
time, the Emporium's doors, what Lot 9 is hiding when its story comes):
skippable with ✕, Esc or a tap, through `live.closed()`, never under
reduced motion (a still card in its place), its chunk loaded when wanted.

## Checked (Phases 1 and 2)

`tests/film.test.ts` (Phase 2: a followed thing's frame, the wall clock set
at a cut and only going forward, the frame's time running on, the
monorail, an aircraft and a capsule followed from the clock, riding and
aiming, a car standing in at its spot until found; Phase 1: the path through its keys and smooth through them,
the clock at each shot's speed, the cards and the black, a bad film
caught, every film's camera inside the wall and over the ground all the
way), typecheck, lint, every suite, the budgets; stills of every shot and
the MP4 recorded from the built site.

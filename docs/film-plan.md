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

### Phase 3: director's mode (built 2026-12-19)

The owner's ask: tools to make the scenes, not numbers written by hand. A
hidden editor in the city itself, `?director` (no button leads there), its
own chunk (`directorui.ts`, its rules DOM-free in `filmedit.ts`):

- **Framing:** the free camera (drag, WASD, the lens slider) frames a shot
  with the city held at the playhead's moment: the traffic still, the
  aircraft and the monorail where the film has them (the director in its
  edit mode, `?film`'s own engine). **Key here** (K) puts down where the
  camera stands at the playhead, in what the shot follows' own frame where
  it follows something; each key can be gone to, set again or taken out.
- **The timeline:** the shots end to end with their keys and cards on it; a
  press or a drag scrubs, the arrows and `,` `.` step a frame, `[` `]` go
  cut to cut. **Play** (P) plays from the playhead; **Shot cam** (F) shows
  the film's own camera there.
- **Shots:** new (a still camera where it stands), copied, moved, deleted;
  its length (keys and cards stretched to fit), pace, fades, shake, speed
  (slow motion), what it follows (a car, a car on the highway, a boat, the
  monorail, an aircraft, a Sky Wheel capsule; ridden with or aimed at, the
  keys kept where they were), its clock at the cut.
- **Cards:** the logo, a title or a line, their words, where and when. The
  words typed show only in that browser until copied into `films.ts`, and
  are draft until the owner says (the rule that visitors can't type text
  that shows holds: no visitor ever sees them).
- **Kept:** every edit at once in the browser (`degen-city-films-v1`, in the
  save's backup, read back by `cleanFilms()`), and Undo (Ctrl+Z). A made
  film can be opened as a copy to cut. **Copy code** gives it as code for
  `films.ts`; **Save file** as a file the recorder takes
  (`npm run film -- <file>.json`); `?film=<id>` plays a kept one in that
  browser.

### Phase 3b: framing and editing (built 2026-12-19)

The owner's call (2026-12-19): get the tools working well before making cut
scenes, framing and editing first (frame guides, no picture-in-picture: it
would draw the city twice). Later groups, to come with the owner's go:
**3c, repeatable action** (the film's own car, bike or boat driven along a
drawn path, the same every take, the path tool Degen on screen then uses;
move presets: orbit, crane, dolly, fly-over, pass-by) and **3d, getting
films out** (a still, MP4 from the browser, 9:16 and 1:1, a music track's
beat grid if the owner supplies one).

- **The camera's tab:** the lens (slider, `-` `=`, Alt and the wheel), a
  tilt (a dutch angle, `CamKey.roll`), flying at ¼, ½, 1 or 2 times (keys 1
  to 4), the aim locked on what it looks at (L) or on a point picked on the
  picture (along its ray to the ground or a building's box), a jump to any
  place (behind where you'd arrive, looking at it), frame guides (thirds,
  16:9, 9:16, 1:1, inside the film's bars; G cycles them).
- **The path in the city:** the camera's whole route drawn as lines (the
  shot the playhead's in lit), a dot for each key, the selected key's view as
  a little frustum. On the FX layer (no ink outlines), over everything, only
  while the free camera frames (never in Shot cam, playing or a recording).
- **The timeline:** keys drag to retime them (between their neighbours; the
  first and last stay put), a shot's end drags its length (keys and cards
  stretched), a click on a key goes to it. Where the path goes under the
  ground, past the wall or inside a building's box is marked red, the shot
  too, and listed on the Film tab with a Go to each.
- **Keys:** each one's numbers to type (its time, where it stands and aims,
  the lens, the tilt), **Stops here** (the camera comes to rest on it and
  sets off from rest: `CamKey.stop`), **Hold** (a copy a while later, both
  stopping: the camera rests there). Undo and redo (Ctrl+Z, Ctrl+Shift+Z).
- **The sky per shot:** day, sunset or night and rain or dry, else the
  film's (its night and its rain), cut to at the shot's start (the sky's
  `snap()`, no glide).

### Phase 3c: repeatable action (built 2026-12-19)

The owner's pick (2026-12-19) of the next tools: the action the same every
take. Cars and drones now; a bike, a kart or a boat needs someone at the
controls, so they come with Phase 4.

- **Props, the film's own things** (`Film.props`, film.ts): a car (any of
  the traffic's or your models but the patrol car, in any of the garage's
  paints) or a drone (the drone race's model), each on a path of keys in the
  film's own time (not a shot's: a chase runs on through the cuts), each key
  where it is and how high over the ground (the highway's deck, a bridge; a
  drone's flight), and whether it stops there. Between them it runs the
  smooth path through them, on the city's clock, so a slow-motion shot slows
  it with the traffic and it's still on every key at its moment; it faces
  its way, a car pitched to the ground under it, steering into its bends,
  its wheels turning with the ground it covers and its brake lights on as it
  slows and stands; a drone tipped into its moves, banked into a turn, its
  rotors spinning. The traffic stops short of a car as it does behind yours.
- **Following one:** a shot rides with a prop or aims at it as it follows
  anything else; **Follow it** starts the shot behind and over it (a chase),
  to key from or make a move from.
- **The Props tab:** Add car or drone where the picture's middle is; its
  name, model and paint; **Lay route** (the first click on the picture where
  it is at the playhead, the keys after it taken off; each click after on
  from the last at the speed picked: walking pace, town, fast, flat out),
  **Retime** (the whole route at that speed, its holds kept), **Hold** on a
  key (it waits there a while, the rest of its route put back), Key at click,
  a drone's Key at camera (fly the camera where it goes), a standing car's
  Face my way, each key's numbers. Its route drawn in the city (cyan), its
  keys along the timeline's top, and where it runs into a building, the river
  or past the wall listed with a Go to each.
- **Keeping step:** a shot made longer or shorter stretches the props' keys in
  it and moves those after it; a shot put in or taken out moves them on or
  back. A prop taken out: the shots that rode with it keep their camera where
  it was at their start.
- **Camera moves** (the Keys tab's Move): orbit left or right, crane up or
  down, push in, pull out, fly over, pass left or right, small, as is or big,
  made as the shot's keys from where the camera stands (the shot's whole
  length; in a shot that rides with something, round the thing itself).

### Phase 3d: getting films out (built 2026-12-20)

The owner's picks (2026-12-20): made in the browser, from director's mode,
no command line; 16:9; 720p and 1080p. (Stills, 9:16, 1:1, a stretch and
a beat grid not now.)

- **Export MP4** (the Film tab, with its Size: 720p or 1080p): the film
  drawn a frame at a time at the export's own size on the film's clock (30
  a second), whatever the page's size, so a slow machine makes the same
  film, only slower; encoded to H.264 by the browser (WebCodecs'
  `VideoEncoder`: High, else Main, else Baseline, level 4) and saved as an
  MP4 with its index first (as X and Telegram want), named after the film
  (`sector-7-by-night-1080p.mp4`). No sound (the city's stays off).
- **What's over the picture** (the bars, the fade to black, the cards: the
  page's overlay, not the canvas) drawn onto each frame as the page lays
  them out, at a 1280-wide picture's sizes scaled, so 720p and 1080p frame
  alike and match the recorder's.
- **While it's made**: a panel over the city (its frame just made, how far,
  the time left; Cancel, ✕ or Esc), the editor's keys held, the picture
  drawn at the full quality the visitor's settings allow (no stepping down
  for speed). Where the browser can't encode H.264 it says so ("try Chrome,
  Edge or Safari").
- The recorder (`npm run film`) stays for the sharpest, longest cuts.
- **Checked:** the MP4's boxes and the overlay's layout
  (`tests/filmexport.test.ts`); a film exported in a headless browser and
  read by ffprobe (H.264 High, 1280x720, 30 a second, every frame, its
  length to the frame), its frames taken out and looked at (the bars, the
  fade, a title card, Degen and a co-star walking); cancelled part way,
  the page's picture back; the panel at 375 wide.

**As built (2026-12-20):**

- filmframe.ts (DOM-free): `EXPORT_SIZES`, `frameOverlay()` (the bars, the
  black, each card's middle, width, gap, logo and words at their sizes),
  `wrapLines()`, `EXPORT_FPS`, `exportFrames()`, `frameTime()`,
  `KEY_EVERY` (a key frame every 2 s), `exportBitrate()` (6 and 12 Mbit/s),
  `EXPORT_CODECS`, `exportName()`.
- mp4mux.ts (DOM-free): `mp4()` (ftyp, moov, mdat: one avc1 track with the
  encoder's avcC, stts, stss, stsc, stsz, stco; ctts and an edit only for
  an encoder that reorders), `boxesIn()`.
- filmexport.ts (its own chunk): `exportFilm()` (the codec picked, the
  fonts and logo in, each frame put with the director recording, taken
  from the canvas straight after it's drawn, the overlay drawn over, encoded
  with its time, the encoder kept a few frames behind at most),
  `ExportUnsupported`, `canExport()`.
- director.ts: `recording` (director's mode recording: a cut waits for its
  view, each moment drawn once), `frameDrawn()`, `look()` (the overlay's
  element and the logo, for the cards). index.ts: `frameSize()` (the
  picture at its own size, one pixel a pixel, bloom as the settings have
  it, quality held, drawn under reduced motion too).
- directorui.ts: the Film tab's Export (Size, Export MP4), the panel
  (`.dir-x`), Esc to cancel. The browser's encoder marks its colour full
  range (yuvj420p): every site and phone plays it as it should.

### Phase 4: Degen on screen (the actor)

Degen as an actor: put on a mark, walked, run, turned and acted (the motion
capture, the emotes, the moments: a door, getting in and out of the car)
along a path the film gives, the camera on him. Then at the wheel: his car
fast down the highway and the exits, his motorbike, his jet over the
skyline. Driven by a script in place of the keys (the same walk mode, the
same physics), so it looks as the game plays.

The owner's picks (2026-12-19): on foot and riding first (4a), then the
car's moments and his jet (4b); **the look picked per film**.

#### Phase 4a: on foot and riding (built 2026-12-19)

- **Degen is a prop of his own kinds** (film.ts `ACTOR_KINDS`): `degen` on
  foot, `bike` (his bike, any of the garage's models and paints), `kart`
  (his kart) and `boat` (the hire boat, at its wheel). He gets every prop's
  tools (Lay route, Retime, Hold, Key at click, Face my way, Follow it, the
  warnings) and sets off from rest and comes to rest at the ends of his path.
- **On screen through the shots his keys are in** (`actorSpan()`: from the
  start of the shot his first key is in to the end of the shot his last is
  in), so he's on his mark as a shot opens, and a film cuts from Degen
  walking to Degen riding with no two of him: two at once are caught
  (`actorsTwice()`, the Film tab's warnings). Added, he stands on his mark
  through the shot the playhead's in.
- **On foot on the motion capture** (actor.ts, its own chunk): his own
  animator on walk mode's clips, as other players move (remote.ts), fed
  from his path's speed and heading on the city's clock (slow motion slows
  his legs too); a route laid at his own paces (walk, run, sprint: walk
  mode's `GAITS`). Stepped a frame at a time as a recording seeks, and on a
  jump (a scrub, a cut) started afresh and played through the second
  before, so he's in his stride wherever the film's put.
- **Acts** on a key (`PropKey.act`, on foot only): a wave, a cheer, a
  salute over his walk, a dance taking all of him (walk mode's emotes),
  from the key's moment; he stops there for it (Hold to give a dance its
  time).
- **Riding:** his bike leant into its bends with his foot down as it
  stops, his kart tipped into them, the boat's bow up with speed and the
  wheel turned, each with its wheels rolled by the ground covered; the boat
  on the water (warned on land), Degen on foot or riding warned into the
  river. The traffic stops short of him.
- **His look, per film** (`Film.look`, the Props tab's "Degen wears"): as
  he is in the art, the look kept in this browser (My look), SlimeWhale or
  Smilex; kept in the film (and its file), so a recording dresses him the
  same on any machine.

#### Phase 4b: the car's moments and his jet (built 2026-12-19)

The owner's picks (2026-12-19): getting in and out **in one take** (he
walks to the car, the door swings open, he climbs in, it shuts, the car
drives off; out the same backwards); **all five aircraft**; at the wheel
**seen through the glass** of his own car fitted out.

- **A ride on Degen's key** (film.ts `PropKey.ride`, `rideAt()`): `in`
  (by the car's nearer door: walk mode's getting-in moment, moments.ts
  `carMark()`, played on the film's time, `BOARD_IN` of the city's seconds
  till the car has him), `wheel` (at its wheel from that moment, no climb)
  or `out` (out of the car he's in, `BOARD_OUT`, standing on his key till
  he's out, then on along his path). Seated, he's where the car is
  (`propAt()`), so a shot following him follows the car, and if he never
  gets out he's in it to the end of the film (`actorSpan()`).
- **Only your own cars** (`RIDE_CARS`, the garage's models with a door,
  `canRide()`): a car of the film's he gets into is made as yours is
  (cars.ts `createCar(…, mine)`) and fitted out by the cars' detail chunk
  (carcabin.ts: hollow, tinted glass, the dash and seats); the film waits
  for it (`FIT_WAIT`). He sits at its wheel (`car.seat()`; in by the
  passenger's door, he slides across to it as walk mode has him), his hands on it
  turning with the steering, the body on its springs, the needles
  (carride.ts `ride()`, fed from the car's path).
- **The door on the film's time** (`doorAt()`, carride.ts `doorAt()`): open
  as his hand comes to the handle, shut a beat after he's sat; open at once
  getting out, shut once he's clear. The same picture every frame of a
  recording, unlike walk mode's swing on the wall clock.
- **The editor** (the Props tab's Car row, for Degen): the car (one of the
  film's you can get into), Get in, At wheel, Get out at the playhead
  (filmedit.ts `rideKey()`): his key put by the door on his side (out: the
  driver's), the car held still while he gets in or out if it'd be moving,
  his keys he'd never walk (sat in it) taken off. Warned (`ride`) where the
  car moves off as he gets in or out, or he isn't at its door; caught
  (`filmProblems()`) where a ride names no car, a car he can't get in, out
  of no car, or a ride and an act on one key.
- **Flying** (kind `plane`, "Flying"): the five aircraft (the Sky Hopper,
  Neon Dart, Whirlybird, Arcwing, Rotorhound: aircraft.ts `createFleet()`,
  in the livery picked), along a route laid at an aircraft's speeds
  (`PLANE_SPEEDS`) and height ("Route at": on the ground, low, up, high),
  its nose up into a climb (`propAt()`'s pitch), banked into its turns, its
  gear down near the ground, its props or rotors turning; Degen inside.

#### Phase 4c: polish (built 2026-12-20)

The owner's picks (2026-12-20): polish what's there, then moments on foot
(4d) and co-stars (4e), one at a time.

- **The crowd makes way** (makeway.ts `clearings`, `makeWay()`; life.ts's
  `place()`): Degen on foot on screen keeps a spot clear round him
  (`CLEAR_R`: on his bike or kart a little wider), and a film's car standing
  still (`CLEAR_STILL`) one round its doors (`CAR_CLEAR`), so nobody on the
  sidewalk walks through him or stands in the car's door: they stand off at
  the spot's edge and walk on past it. Only while the film's playing:
  outside a film the list is empty and nothing changes in the city.
- **Helicopters fly as helicopters** (film.ts `HOVERS`: the Whirlybird and
  the Rotorhound): their nose dips as they speed up and go, and sits back
  as they slow (`propAt()`'s pitch from the speed and the speeding up, not
  the climb), and they bank half as far into a turn (actor.ts
  `HOVER_BANK`). The three planes pitch into their climbs as before.
- **Framings to follow from** (filmedit.ts `FRAMES`, `framing()`; the Props
  tab's "From" beside Follow it): Chase (as Follow it always did) and, by
  kind, Side, Front, Close, Low, Window, Cockpit or Over, each the
  camera's place and aim in the thing's own frame, to key or make a move
  from.

**Tweaked on the owner's picks (2026-12-20):**

- **No walking past and back:** a key at the same spot as the one before or
  after it (`SAME_SPOT`) is a stop of itself, so Degen, a car or anything
  keyed twice at one spot waits there without Hold, facing the way it came
  in (a heading looks back only once it's stopped, so it turns as it sets
  off again, not seconds before).
- **The Cockpit shows the nose:** each aircraft's own (filmedit.ts
  `COCKPITS`, `cockpitFraming()`), the eye just over its canopy's roof behind
  its nose, measured off its model, looking a little down so the nose and
  the canopy's front are along the bottom of the picture. It leans with
  the aircraft (`Follow.lean`, film.ts `leanBy()`: the camera pitches and
  banks with it, its roll put on the camera), so a turn tilts the horizon
  and not the nose out of the picture; any ride follow can lean (the Shot
  tab's Camera: "Ride, leaning"). An aircraft's bank is now worked out in
  `propAt()` (`PropPose.roll`), the actor and the camera reading the one
  number.
- **A wider berth, walked round:** the spots are wider (Degen `CLEAR_R` 1.3,
  on his bike or kart 1.7, a car's `CAR_CLEAR` 0.9) with a soft edge out to
  twice that (makeway.ts `SOFT`): people are bent round smoothly, more the
  nearer they'd come, and a walker turns with the curve (`wayFace()`).
- **More framings, every kind:** High (high and wide), Rear (low behind it)
  and Pass (from ahead of it to behind it over the shot: a framing's `to`,
  put as a second key at the shot's end).

#### Phase 4d: moments on foot (built 2026-12-20)

The owner's picks (2026-12-20): the moments on foot, all of them, straight
after 4c's tweaks. Walk mode's own moments (moments.ts, momentposes.ts, the
capture's jumps, vault.ts) played on the film's time, as getting in and out
of a car already is (4b).

- **A moment on Degen's key** (film.ts `PropKey.moment`, `FILM_MOMENTS`), and
  the thing it's at (`PropKey.on`, a point in the city: clicked in the
  picture). One of an act, a ride or a moment per key.
  - **Door:** he pushes the door at the point, stood short of it facing it
    (walk mode's push, `doorMark()`), and stands a beat.
  - **Look:** he turns his head and shoulders to the point (or **To camera:**
    into the lens wherever it is), held while he stands there.
  - **Sit:** on the bench nearest the point (pedestrians.ts `BENCHES`), or
    on the point itself at a bench's height facing back the way he came;
    down, sat while he stands there, up before he walks on.
  - **Lean:** on a counter, its top the height clicked (`counterMark()`): in,
    held, out.
  - **Pick up / Put down:** a crate (the film draws it: walk mode's) at the
    point, carried in both hands from a pick to the next put, left where
    it's put (`crateMark()`, `carryPose()`).
  - **Jump:** off the ground where he is, standing or running on (the
    capture's jumps, on the game's take-off and gravity).
  - **Vault:** over the low thing straight ahead of him (vault.ts
    `overAhead()` over the city's low things), landing on the far side.
- **His time there** (`momentAt()`): a door push, a pick and a put stop him
  on his key for their length; a sit, a lean and a look last as long as he
  stands there (the editor gives each a hold to start with); a jump and a
  vault don't stop him (a vault's landing a key of its own).
- **The editor** (the Props tab, a Degen key): Moment (none, Door, Look,
  To camera, Sit, Lean, Pick up, Put down, Jump, Vault) and At click (the
  thing, clicked in the picture). Warned where there's nothing low ahead to
  vault, a put with no crate in his hands or a pick with one already, or a
  sit with no bench and the point off the ground.
- **Checked:** the rules (`tests/filmmoments.test.ts`), each moment in a
  headless browser at the widths.

**As built (2026-12-20):**

- film.ts: `PropKey.moment`, `.on` (the thing, world x, y, z) and `.over` (a
  vault's `FilmOver`: vault or climb, its near and far faces along the way,
  its top); `FILM_MOMENTS`, `AT_THINGS`, `STOPPING`, `LASTING`; `MOMENT_IN`
  and `MOMENT_OUT` (into it and out, a sit, a lean and a crate with a turn
  to the thing first, `MOMENT_TURN`); the path stops on a stopping moment's
  key and holds him at least its in and out; `momentSpan()` and
  `momentAt()` (a door, a pick and a put as long as they take; a look, a
  sit and a lean while he stands there, to the end if he never moves on; a
  jump its time in the air, `JUMP_T` on walk.ts's take-off and gravity,
  `FILM_JUMP`, `jumpArc()`, `airAt()`; a vault to its landing key);
  `crates()` and `carryingAt()`; `benchNear()` (`BENCH_NEAR`) and
  `SIT_OFF`; `momentProblems()` (at nothing, a crate put with none or picked
  with one, no bench to sit on, nothing low ahead to vault), in
  `filmProblems()` too.
- filmedit.ts: `momentKey()` (the key moved where walk mode's mark stands
  him, from the key before it; a look, a sit or a lean given a hold,
  `MOMENT_HOLD`, his path after it put back; a vault from vault.ts
  `overAhead()` over the solids round him, a vault or a climb, never a
  staged wall, its landing a key of its own, as long on as the vault
  takes; `null` takes it off); one of an act, a ride or a moment on a key;
  read back cleaned; the `moment` warning with its words (`what`).
- actor.ts: the marks made on the film's time (`markOf()`: doorMark,
  counterMark, crateMark, benchMark), the keyed poses (momentposes.ts) with
  the capture stepping aside, a sit's root onto the seat; a look's head
  and the rest of the turn in his body, into the lens from where the camera
  is (director.ts passes it); a jump on the animator's own take-off and
  landing (its standing-jumps pack fetched as walk mode fetches it); a
  vault on vault.ts `overAt()` and `overPose()`; the crates drawn (walk
  mode's), on the ground, in his hands (`carryPose()`, the capture's legs
  under it) or on their way.
- directorui.ts: Moment on each of Degen's keys on foot, At click for one at
  a thing, the reason under Warnings; "Nothing low ahead to vault" said on
  the picture when there isn't.

#### Phase 4e: co-stars (built 2026-12-20; into the action: Phase 4f, after Phase 8)

The owner's picks (2026-12-20): SlimeWhale and Smilex (the plan's two),
doing all Degen does, and reacting to each other: a look at a co-star and
a walk with one.

- **Who** (film.ts `Prop.who`, `CO_STARS`, `WHO_NAMES`, `whoOf()`): any
  actor (on foot, on a bike, in a kart, at the helm, flying, in a car) is
  Degen or a co-star. A co-star wears their own look (`lookOf()`:
  profile-data.ts `CHARACTER_LOOKS`), Degen the film's ("Degen wears");
  everything Degen does (routes, acts, rides, moments) a co-star does.
- **On screen twice** (`actorsTwice()`): caught only for the same one
  twice, by name ("Smilex twice at once"); Degen and both co-stars at once
  are fine.
- **A look at a co-star** (`PropKey.lookAt`, `lookTarget()`): a Look key
  at another actor in place of a thing, his eyes on theirs (`EYE_UP`, a
  rider's lower) wherever they go while he looks, held as a look at a thing
  is.
- **A walk with** (`PropKey.with`: an actor and a side, `WITH_SIDES`:
  Left, Right, a step Behind; `withSpot()`, `WITH_GAP`, `WITH_LAG`): from
  the key to the walker's next key of their own (else the leader's end),
  kept at the leader's side or where the leader was a moment before. Laid
  as keys of its own (`PropKey.along`) along the leader's path,
  filmedit.ts `relayWith()`, again on every change in the editor and as a
  film is read, so it follows the leader wherever the leader's moved; a
  walker walking with one who walks with another after them; never in a
  ring (`withRing()`), never with an act, a ride or a moment on its key.
- **The editor** (the Props tab): Who on an actor (a name the editor gave
  follows, numbered after the others: "Degen 2" to "Smilex 1"); on a Look
  key, At (a thing, or one of the film's actors); on a key on foot, Walk
  with (no one, or an actor) and its side. The keys a walk with lays are
  hidden from the list and the timeline: its key reads "with Degen 1".
- **Checked:** the rules (`tests/filmcostars.test.ts`), a co-star walking
  at Degen's side and another watching him go in a headless browser, the
  editor at the widths.

**As built (2026-12-20):**

- film.ts: `Prop.who`, `lookOf()` (a co-star's look made once), the
  problems (no such co-star, a look at no co-star or with no look, a walk
  with no co-star, with one walking with it, or with an act, a ride or a
  moment); `lookTarget()`, `withSpot()`, `withRing()`.
- filmedit.ts: `setWho()`, `lookAtKey()` (through `momentKey()`'s hold),
  `walkWith()`, `relayWith()` (the leader's own keys, its gaps halved past
  `WITH_SPLIT` while there's room under `MAX_PROP_KEYS`, at rest where the
  leader is); `cleanFilm()` reads them back and lays the walks.
- actor.ts dresses each actor in `lookOf()` and looks at `lookTarget()`;
  director.ts makes each in their own look.
- directorui.ts: Who, At, Walk with and its side; every change and drag goes
  through `relayWith()`; "on screen twice" under Warnings.

### Phase 5: the Fight Club bout (built 2026-12-20)

Degen and a sparring partner in the ring (the Fight Club's own moves and
records), the crowd round it; slow motion on the big punches (the shot's
`speed`), close cameras round the ropes. The only fighting there is.

The owner's picks (2026-12-20): a seeded bout (both corners on the Fight
Club's own bots, the same fight every take, Reroll for another), the gym's
three as the opponent (Rookie Ray, Knuckles, The Mayor), slow motion by
itself on the big hits, ring cameras, a crowd at ringside. (Choreographed
moves, co-stars in the ring and the hit sparks not now.)

- **The bout** (the Fight tab in director's mode: Add fight): Degen and his
  opponent in their corners from the playhead, the bell two seconds on,
  then one round by the Fight Club's rules (fight-sim.ts, unchanged) with
  both on its bots, over at a knock-out (most go 10 to 20 seconds) or on
  the clock. Its seed makes it: the same seed, the same fight, scrubbed,
  cut or exported. **Reroll** takes the next seed; **Degen wins** the next
  one he wins (a new fight starts on one). Degen fights as a Brawler,
  Kickboxer or Street fighter; the opponent in the crew's look, as at the
  gym; Degen in the film's look. The tab lists the bout's bell,
  knockdowns, knock-out and winner at their film times, each with Go, and
  marks them on the timeline.
- **Slow motion by itself** round each big hit, knockdown and the
  knock-out (a third, a quarter, a fifth of real time, eased in and out),
  the whole city slowed with it (the film's clock: the traffic, the crowd,
  the film's own props); a knock-out adds a few seconds to the film. Off
  with Slow motion unticked. A shot's own speed still works on top.
- **Ring cameras** (Use for shot): Shoulder (over Degen's shoulder at the
  opponent), Reverse (over his), Close (Degen's face), Ropes (low between
  the ropes, both in profile), Wide, Above, Dolly (round the ring over the
  shot) and Corner (high in the shed's corner, aimed at them). They ride
  with a fighter or the point between them, smoothed over 0.6 s so the
  fighters' twitches don't shake it, and kept under the shed's roof and
  inside its closed east and south walls. A shot's Follow list has the
  fight too (Degen, the opponent, both).
- **The crowd** (Crowd ticked): people round the ropes under the shed and
  sat on the bleachers, watching, on their feet for the bell, the big hits
  and the knockdowns, and for good once it's won.
- Nobody's in the ring before the shot the fight starts in; from there to
  the film's end Degen's in it, so a Degen prop on screen then is caught
  ("he's in the ring then"); a co-star can be anywhere.
- **Checked:** `tests/filmfight.test.ts`; in a headless browser, the fight
  from every ring camera through the bell, the exchanges and the
  knock-out, the crowd at ringside, the ring's lights up.

**As built (2026-12-20):**

- filmfight.ts (DOM-free): `FilmFight` (`foe`, `seed`, `at`, `style`,
  `slow`, `crowd`), `fightRun()` (the bout from its seed, both corners'
  state at every tick as `Snap`, the events by tick, kept a handful a
  seed), `DEGEN_FIGHTS` (Degen's bot), `slowZones()`, `SLOW`, `rateAt()`,
  `fightSeconds()` and `filmSeconds()` (the slow motion's table, both
  ways), `stateAt()` (a fighter between ticks: place, facing and the
  frames of what it's doing carried on), `fightPose()`, `RING_FRAMES`,
  `UNDER_SHED` and `underShed()`, `RINGSIDE` and `fanCheers()`,
  `fightMoments()`, `nextSeed()`.
- film.ts: `Film.fight`; `basePace()` (the old pace) and `cityPace()`
  slowed through the fight's table, `cityClock()` with it, `paceAt()`,
  `fightTime()`, `fightAtFilm()`, `fightSpan()`, `fightClash()`;
  `Subject` `{ kind: 'fight', who }`; `filmProblems()` for the fight.
- filmedit.ts: `addFight()`, `setFight()`, `reseedFight()`, `dropFight()`,
  `ringShot()`; the fight cleaned as it's read; `PropWarning` `ring`.
- filmring.ts (its own chunk): `makeRing()` (the two fighters, fight-figure.ts's,
  stepped on a tick at a time from the last frame, run on afresh from
  shortly before a moment sought; the block's jolt; the ringside crowd, an
  instanced crowd of its own made once; the ring's lights; the city's crowd
  kept off the ring), `ringKey()`. fight-figure.ts: `FighterLook`,
  `resetFigure()`. director.ts: `syncRing()`.
- directorui.ts: the Fight tab.

**The fight in the trailer (2026-12-21).** The owner's picks: the demo
fight cut into the trailer itself (not a film of its own), Degen beating
The Mayor, about 30 s, recorded to an MP4 here. Built:

- After the boat and before the finale (the trailer now 75 s): outside
  the Fight Club from the street, in under its sign to the lit ring
  ("Step in the ring"), the bell on Wide, then the bout cut between the
  ring cameras: Reverse (the Mayor lands first and staggers Degen),
  Shoulder (the Mayor parries him twice), Close (Degen hits back), Wide
  (the Mayor down in slow motion), Above (on the canvas, Degen waiting),
  Dolly (up again, they go again), Shoulder (the knock-out in slow
  motion), Close (Degen's face) and Corner (the Mayor on the canvas, the
  crowd on its feet). Degen fights as a Kickboxer, seed 640534, the crowd
  on; 27.5 s from the street to the finale.
- Found doing it: the film stood the fighters on the yard's level, the
  ring's canvas 0.27 above it, so a fighter down was under the canvas (on
  their feet only their soles were); they stand on it now (`CANVAS`), as the
  Fight Club's own fights stand them, and the ring cameras are measured
  from it.
- films.ts: `FIGHT_AT`, `ring()` (a shot on a ring camera from
  `RING_FRAMES`); no shot after the fight sets the clock (its slow motion
  lags it). filmfight.ts: `CANVAS`, `fightPose()`'s `y`. The trailer's
  camera test lets a ring camera go to 0.25 m over the ground (Ropes).
- **Checked:** `tests/filmfight.test.ts` (the trailer's fight: Degen wins,
  the bell, the knockdown and the knock-out each in its shot, nothing after
  it on the clock, about half a minute); stills through it, then the whole
  trailer recorded to an MP4 (`npm run film -- trailer`).

**Hit effects (2026-12-21).** The owner's pick: in films only (the Fight
Club's own bouts stay as they are). The Fight Club's own look (fight.ts),
worked out from the bout's clock rather than played on, so slow motion
draws them out and a scrub or an export shows the same: a glowing burst of
sparks and the cartoon starburst where each blow lands (yellow, bigger for
a heavy one; cyan on a guard), the one hit flashing white for a tick,
stars circling a head that's down. Hidden within 0.9 m of the lens (a
blow by the Close camera filled the frame). Hit effects on the Fight tab
(on unless unticked).

- filmfight.ts: `HIT_FX`, `Spark`, `sparksAt()`, `flashing()`,
  `downStars()`; `FilmFight.fx` (`false`: none). filmring.ts: the sprites
  (`impactTex`, the kit's `glowTex`), the flash's materials swapped and put
  back. filmedit.ts: `setFight({ fx })`, kept as it's read.
- **Checked:** `tests/filmfight.test.ts`; stills of the trailer's hits.

### Phase 6: the range and the drones (built 2026-12-21)

The owner's pick (2026-12-21): **drones only**. Degen on a mark in the
street with a gun from the Armoury, taking target practice's patrol drones
out of the sky: the muzzle's flash, the tracers, the brass, the sparks
where the rounds land, a drone falling in smoke and bursting where it
comes down, the film slowing as each falls. Never at anyone: the drones
are the only targets.

- **The rules (filmrange.ts, DOM-free, on `DOM_FREE`).** `FilmRange`
  {at, x, z, gun, clock, seed, slow?, fx?}: his mark, the gun, the drones'
  patrol clock when he starts (where they are), a seed. `rangeRun()` plays
  it by target practice's own sim (combat-sim.ts `createSim()`: the gun's
  rate, spread, magazine and reload, the drones' loops, health,
  takedowns), seeded, so every take is the same, `RANGE_MOST` (16) seconds
  of it kept tick by tick. His hands are a bot's (`HANDS`): the nearest
  drone in reach (at most 24 m: further it's a speck), one he'd turn far
  for counting as further; he turns onto it, comes up on the sight, fires
  when he's on it (a semi-auto once a pull) and watches each fall for a
  moment before the next. His eye at `EYE` (0.78: figure.ts's size, about
  0.86 tall). `degenAt()`, `droneAt()` (a drone down falls from where it
  was hit, spinning, and lies where it lands), `recentShots()`,
  `recoilAt()`, `hitSparks()`, `rangeMoments()` (on his mark, each
  takedown).
- **Slow motion, shared (filmslow.ts, DOM-free).** The fight's eased slow
  zones and their table (`rateAt()`, `slowTable()`, `simSeconds()`,
  `unslowed()`) moved out of filmfight.ts for both. The range slows round
  each takedown (`SLOW_DOWN`: 0.1 s before to 0.7 after, at 0.3).
- **The film's action scenes (film.ts).** A film can have a fight and a
  range scene (`ACTION_KINDS`): each slows the pace from its own start on,
  the later through the earlier (`cityPace()`), each with its own clock
  (`actionTime()`, `actionAtFilm()`; `fightTime()` and `fightAtFilm()` its
  wrappers). A scene is on screen from the shot it starts in to the last
  shot following it (`actionSpan()`; the fight's ran to the film's end
  before). `actionClash()`: Degen at a scene and somewhere else at once,
  or two scenes at once, a problem and a warning (`PropWarning` `scene`).
  `Subject` `{kind: 'range', who}`: Degen, the drone he's after (or the
  last), or the point between them; a range camera riding is kept
  `RANGE_OVER` over the ground (a fallen drone's too).
- **The cameras (`RANGE_FRAMES`).** Shoulder, Low front, Side, Low back
  and Wide (back and up, him low in the frame and the drones over him) on
  Degen; Drone (behind it, looking down at him) and Under (from the street
  up at it) on the drone. Cameras far off him ran into the buildings round
  his mark, so none goes more than a few metres off.
- **The editor.** The Fight tab is now Action: the fight, then the range.
  Add range (the rifle, on the mark by the Emporium's block: `RANGE_MARK`,
  at the playhead), the gun, On mark at, Drones at (the patrol clock),
  Mark here (where the picture's middle is), Reroll, Slow motion, Gun
  effects, Delete; Range cameras and Use for shot; the takedowns, each a
  Go and a mark on the timeline. filmedit.ts: `addRange()`, `setRange()`,
  `dropRange()`, `rangeShot()`, cleaned as it's read (`cleanRange()`).
- **The drawing (filmrange3d.ts, its own chunk).** Degen by locomotion.ts
  and stance.ts with the gun in his hands, as another player's figure
  (remote.ts), his springs run on afresh from a moment before after a
  seek (as the fight's); the drones as target practice draws them; the
  effects worked out each frame from the scene's clock (a scrub or an
  export the same); the crowd and the traffic kept off his mark while he's
  on screen. The director fetches it when a film has a range scene
  (`syncRange()`).
- **Checked:** `tests/filmrange.test.ts`; stills of every camera at two
  marks (the first framings were at a 1.6 m man's size, not Degen's 0.86:
  rescaled).

### Phase 7: the kart race (built 2026-12-21)

The owner's pick (2026-12-21): **a race with the jump**. Riverside Raceway
has no jump (kartcourse2.ts's `toCourse()` sets `jump: -1`) and nothing
that exists moves, so the big slow-motion moment is **the crest over the
tunnel's hill** instead (its highest point, `crestOf()`): the owner was
told. The free-run and the climb over a wall are left for later.

- **The rules (filmrace.ts, DOM-free, on `DOM_FREE`).** `FilmRace` {at,
  course, kart, paint, seed, slow?}: Riverside either way round, Degen's
  kart and paint. `raceRun()` plays one lap by the karts' own sim
  (kart-sim.ts `createKartSim()`, the rookie cup, the sport class, Degen
  on the back of the grid driven by its own brain, `auto`), seeded, so
  every take is the same; seven of the grid's regulars (`raceRivals()`,
  kartlineup.ts's `LINEUP`, moved out of kart.ts so the film's race reads
  them without the race view). Every kart kept tick by tick (x, y with the
  hop, z, heading with a spin, steer, speed, drift, banking, boost) until
  four seconds after his flag; the kart he's racing (the nearest along the
  track, kept while it stays close); his moments (`raceMoments()`: the
  grid, the GO, each place he gains, over the crest, the flag). It slows
  over the crest and at the flag (`SLOW_RACE`). `kartAt()`, `racePose()`
  (Degen, his rival, or the point between), `trackside()` (low on the
  outside of the next bend he comes to).
- **Cutting about the lap (film.ts).** A lap takes over a minute, so a
  shot can put the race on to a moment at its cut (`Shot.race`, the
  race's seconds, as `Shot.clock` sets the wall clock): the start, a pass,
  the crest and the flag in a few seconds of film. Its slow motion slows
  the city as the fight's and the range's do, but a cut putting it on
  never moves the city (`raceSegs()`; `raceClock()`, `raceAtFilm()`: null
  for a moment the film skips). `race` is the third of `ACTION_KINDS`;
  `Subject` `{kind: 'race', who}`; two scenes at once are a problem
  whichever two. A scene's slow motion now stops once it's off screen
  (after the last shot following it), so a takedown or a crest the film
  has cut away from never slows the next scene (`paceWith()`).
- **The cameras (`RACE_FRAMES`).** Chase, Low chase, Front (on his face),
  Wheel (low by the front wheel, looking back at him), Above, Side by side (both), Rival (in front
  of the one he's racing, looking back) and Trackside (standing at the
  next bend, aimed at him).
- **The editor.** The Action tab's third section: Add race, Way round,
  Kart, Paint, On grid at, Reroll, Slow motion, Race at cut (this shot's
  `race`), Runs on, Delete; Race cameras and Use for shot; the race's
  moments, each a Go when the film shows it and a Cut to (this shot puts
  the race on to a second before it). filmedit.ts: `addRace()`,
  `setRace()`, `dropRace()`, `raceAt()`, `raceShot()`, cleaned as it's
  read (`cleanRace()`).
- **The drawing (filmrace3d.ts, its own chunk).** The eight karts by
  karts.ts with their drivers (Degen in the stock helmet and race suit
  over the film's look), placed from the race's clock each frame, the
  wheels turning, the drivers leaning and looking into the bends, the
  roll into a drift and the pitch under the throttle worked out from the
  ticks round the frame (a scrub or a jump the same), the boost's flames.
  The director fetches it when a film has a race (`syncRace()`).
- **Checked:** `tests/filmrace.test.ts`; stills of every camera.

### Phase 8: the cut (built 2026-12-21)

The owner's pick (2026-12-21): **about 90 s, 16:9 and 9:16**. A sound
track only if the owner supplies one (put on with ffmpeg; the city's own
sound stays off until a visitor turns it on). The cards' words are drafts
for the owner to change.

- **The order (films.ts, about 85 s).** The city by night (30.8 s: each of
  its shots trimmed, the boat left out): over the river with the title,
  under Harbour Bridge, up the Emporium, the Neon Mile, the raised
  highway, jet A's take-off and climb, the monorail. The range (8.6 s,
  "Clear the skies"): Degen on a street of shops south-west of the
  Emporium with the rifle, three drones down in slow motion (Low front,
  Drone, Side, Low back; Under showed only sky and Shoulder the back of
  his head, so they're left out). The race (12.8 s, "Own the track"): the
  grid and the GO on his face (left out since: below), through the field, into the lead side by
  side, over the crest in slow motion by his front wheel, the flag on
  his face. The
  fight as Phase 5 cut it (27.5 s), the finale (5.5 s). Since 2026-12-24
  the three together come before the finale (6.3 s, Phase 4g below), so
  the film's about 91 s.
- **The light (the owner's pick, 2026-12-22).** The range, the race and
  the co-stars' shot at ringside are at sunset (`ACTION_SKY`, each shot's
  own `time`): by night the faces and the karts were too dark to read. The
  city's shots, the ring and the finale stay by night: the owner saw the
  whole fight at sunset, only ringside, and all of it by night side by
  side, and chose only ringside, the light jumping for that one shot.
- **Straight into the movement (the owner's rule, 2026-12-22).** No shot
  opens on anyone waiting to begin (`tests/film.test.ts` holds every cut
  to it, on both cuts). The scenes start a moment into themselves: the
  range as the gun comes up, the race already away (the grid and the GO
  left out: "Through the field", then "The pack behind him"), the ring
  just after the bell. Each cut lands as a move starts, and where the
  action rests the camera moves. With it:
  - the knock-out's slow motion is over once he's down (`SLOW.ko`), the
    winner's arms go up (`victoryFrame()`) and the one knocked out stays
    down;
  - a cut from sunset to night has the lamps on at once (`snapLamps()`),
    not coming on one by one as at dusk;
  - the range's side camera is a step ahead and in (SlimeWhale stood
    against the lens);
  - the phone cut has its own camera for taking the lead (`PHONE_LEAD`),
    ahead of Degen looking back as SlimeWhale and Smilex drop past him,
    and (2026-12-23) for the drone and the shot from above the ring
    (`PHONE_KEYS`), which the tall picture cropped.
- **The phone cut (`trailer-phone`).** The same shots, no bars, every
  lens opened up (`PHONE_OPEN`: the tall picture's height through the
  wide one's, so its width is the wide picture's middle) so what's
  framed stays framed; recorded at 1080x1920.
- **A scene's slow motion stops when it's off screen** (Phase 7's change):
  the range's later takedowns never slow the race.
- **Checked:** `tests/film.test.ts` (the length, the scenes in order, the
  takedowns on screen, each race beat in its shot, the phone cut); stills
  of both; both recorded at 1080p.

### Phase 4f: the co-stars in the action (built 2026-12-22)

The owner's pick (2026-12-22, following 4e): **into the action**.
SlimeWhale and Smilex in the race, at the fight and at the range.

- **A Co-stars switch on each scene** (`costars` on `FilmFight`,
  `FilmRange`, `FilmRace`; the Action tab), off unless put on.
- **The race:** they drive the two karts Degen races most (`raceCrew()`:
  the most ticks as the one he's racing), so they're in the Rival and
  Side by side cameras. Their race suits are their own tops' colour,
  their heads bare (a character wears no helmet). The race itself is the
  same: only who's drawn at the wheel. One of them elsewhere in the film
  at once is caught.
- **The fight:** side by side at ringside by Degen's corner
  (`RINGSIDE_CREW`), the crowd's few in their way left out. They cheer
  when he lands one or the other goes down, and dance when he's won.
- **The range:** a step and a half behind his mark, one either side
  (`rangeCrew()`), cheering each drone down.
- **Laid from the scene (filmcrew.ts `layCrew()`)**: at the fight and the
  range they're the film's own actors (`Prop.crew`), laid again on every
  change and as a film is read, so they go where the scene goes and out
  with it; cheers at least `CREW_GAP` apart, Smilex `CREW_LAG` after
  SlimeWhale. In the Props tab they can be followed, not moved.
- **The trailer:** all three on, and a shot of their own ("His corner",
  1.6 s, the two dancing as he wins, from the closing wide shot's time:
  the length is the same).
- **Checked:** `tests/filmcrew.test.ts`; stills of all three scenes; the
  switches and the Props tab in a headless browser at 320, 375, 768,
  1024 and 1440 wide and a phone on its side.

### Phase 4g: moments together (built 2026-12-24)

The owner's picks (2026-12-24): a **fist bump**, a **high five** and the
three **walking in a line**, first as director's tools only, then (their
next call, the same day) **in the trailer too**: below.

- **Fist bump and High five** are in a key's Moment list. The nearest
  actor on foot is brought to him for it, `PAIR_GAP` off on the side
  they're on; **With** picks someone else. Set on one of the two only: the
  other's key is laid by the editor (hidden from their list) and laid
  again whenever the first one's is moved. Both stand there till it's
  done, then go on as they were; one walking with him falls in again.
- **Their hands really meet** (`filmpair.ts`): both reach by the arm's own
  bones for one point halfway between them, whatever the ground and
  whichever way they stand. Fists come level, knuckle to knuckle at the
  chest; palms go up, flat together by the head. Nothing touches on the
  way up or down.
- **Frame it** puts the shot's camera across from the two, on the side
  it's on, closing in slowly.
- **Walk in line** (one button on an actor on foot): from the playhead
  Degen, SlimeWhale and Smilex walk abreast; whoever isn't in the film yet
  is put in, whoever is falls in.
- **Not in lockstep:** one walking beside another steps about a sixth of a
  second off them (late at the left, early at the right), eased in and out
  with the walk so their feet don't slide.
- **Warned:** no one there to do it with, or one of them off too soon.
- **On screen** (an actor on foot): Where his keys are, This shot only, or
  This and next. In chosen shots only, his path runs on before the cut in
  and after the cut out, so he's in his stride as the shot opens and still
  going as it ends.
- **In the trailer** (the owner's picks, 2026-12-24: before the final
  logo, the high five then the fist bump, at sunset): outside the Fight
  Club after the win, the river and downtown behind them, Degen's high
  five with SlimeWhale (1.6 s) and his fist bump with Smilex (1.5 s); then
  the three walking at the camera across the Emporium's square, its sign
  behind them (3.2 s), stopping short of the square's glass drum (from
  inside it the whole picture washes out pale blue). The phone cut has its
  own cameras on the first two.
- **Checked:** `tests/filmpair.test.ts` (the hands measured on the
  skeleton); stills and a clip of all three from the built site; the
  buttons used in a headless browser at 320, 375, 768, 1024 and 1440 wide
  and a phone on its side, nothing sideways, no errors.

**Shut on the public site** (the owner's call, 2026-12-25): director's mode
opens on previews and local builds, not on degenemporium.com
(`directorgate.ts`).

### Phase 9: cut scenes in the game (built and approved by the owner 2026-12-25)

The same director playing short scenes in play. The owner's picks
(2026-12-24): three scenes, each once and then to watch again from
Settings, SlimeWhale and Smilex met at the Emporium. What Lot 9 is hiding
waits for its story.

- **Waking up** (about 8 s, the first time you wake in Degen's den): the
  city at dawn past the Emporium's towers, his house from the yard, then
  him at his desk, the camera coming round to where the game's own is, so
  you take over with no cut. Your own sky comes back after it. If his
  house's outside isn't in within a few seconds the scene goes without it.
- **The Emporium** (about 6.5 s, the first time you walk in at its front
  doors): up the main tower to the hologram, a fist bump with SlimeWhale at
  the doors with Smilex beside him, the three of them up the steps and in.
  (Dressed as one of the two, the other's there alone.)
- **First bout** (about 5 s, the first bout in the ring, not a spar): down
  from the ring's lights to the two of you, your opponent and their name,
  Degen squaring up; then the bell, the fight having loaded behind it.
- **It never gets in the way:** Skip ✕, a tap, Esc, Enter, Space or the
  pad's A, B or Start; you end where you stood; one that can't come in
  within five seconds is left out for that visit and tried again on the
  next. None online, none while a film, the bench or the review shots run,
  and the owner can switch them all off (`feature.scenes`).
- **Under reduced motion** each is one held still with its card, about 3 s.
- **Settings > Game > Scenes** plays the ones you've seen again (Not seen
  till then), on foot or from the city's view.
- **Checked:** `tests/scenes.test.ts`; the smoke test's `wakescene`
  and `cutscenes`; played in a headless browser wide and on a phone upright
  (the hand-over to the game's camera exact, a skip, the doors, a bout, a
  replay on foot and from the City view, reduced motion), the Settings rows at 320, 375, 768, 1024 and
  1440 wide and a phone on its side.

### Phase 10: Lot 9's scene (built 2026-12-26, for the owner to try)

A fourth scene in play, the first time you walk in at Lot 9's gate off the
avenue (about 10 s). The owner's picks (2026-12-26): a tease that explains
nothing, the locals, dusk, the Night Drive track. What Lot 9 is hiding
still waits for its story.

- **The shots:** in under the LOT 9 board; a kid on a BMX out across the
  lane ahead of him and off up it; by the fire, whoever's stood round it
  turning to watch him go; him coming on, every lamp and window behind him
  out at once, only the fire left, and him pulling up; then on the far lane a condemned caravan, boarded up,
  nobody in it, and a light coming on behind its boards, something going
  past in front of it. Down to black, and back where he stood.
- **Nothing left behind:** the lights, the traffic, the kids and the
  caravan are as they were once it's over or skipped.
- **Dusk** is a film's own time of day (as dawn is): the sun just down, the
  lamps on. It's in director's mode's Sky list too.

### Lot 9 in the trailer, and its music (built 2026-12-27)

The owner's picks (2026-12-27), once Lot 9's story was live: its secret
street in the trailer, **the lamps only** (its ending stays a secret),
**between the race and the fight**; the city's **own music** on the files;
both recorded again with Degen's new model.

- **The shots (5.4 s, the film now about 96 s):** the caravan's boards
  swinging out as it cuts in, the camera going in past Degen's shoulder to
  the light at the bottom of the stairs, *Find the way down* (2 s); him
  walking down Tallow Row in the dark, its lamps coming up away ahead of him
  and round the bend (3.4 s). The phone cut has its own camera at the
  caravan.
- **The music:** the track Sector 7 building under the city, the range and
  the race, its last chord on the cut to the caravan, ringing off; the Row's
  own tune, quiet, with the lamps; Sector 7 back outside the Fight Club,
  going from the bell, its last chord on the title. The recorder lays it
  (`filmscore.ts`).

## Checked (Phases 1 to 4e, and 3d)

`tests/filmpolish.test.ts` (Phase 4c: nobody left inside a spot kept clear, bent round it straight out from its middle, smoothly, more the nearer, in order and not at all past its soft edge, nobody moved with it off or with none, a walker turned away coming up to it and back after; a key at the same spot as the next waited on with no walking past, facing the way it came in while it stands, the way it goes next if it's never moved; a helicopter's nose down as it speeds up and goes while climbing and back up as it slows, within its limits, a plane still pitched into its climb; every kind's framings, Chase first, each named once, none looking at itself or under the ground, High, Pass and Rear for each, Pass from ahead to as far behind looking at it, one by name or the chase; each aircraft's Cockpit over its canopy behind its nose, looking a little down and leaning with it; a frame leaning with a pose there and back the same, a bank lifting the right wing; an aircraft banking into its turn in the air, a helicopter less, nothing on the ground or that isn't one; a leaning ride's camera rolled by the bank, level without it, a key put down there in its leaning frame, the lean kept read back and dropped for an aim), 
`tests/filmride.test.ts` (Phase 4b: in by the door on his side and seated once the clip's through, where the car goes and in it to the film's end, the car held still for him and one moving off or him off its door warned, out by the driver's door standing on his key till he's out then walking on, the door's swing in and out and slowed with slow motion, at the wheel from a key, only your own cars and only Degen on foot, a ride never an act too, an aircraft pitched into its climb on a route at an aircraft's speeds, read back sound), `tests/filmactor.test.ts` (Phase 4a: on screen through the shots his keys are in and never twice at once, off from rest and to rest, on his mark through the shot when added, riding with his model and paint, an act on foot only stopping there and slowed with slow motion, every act an emote, a route at his paces, the boat on the water and warned on land, him into the river warned, the look kept and made safe), `tests/filmprops.test.ts` (Phase 3c: a prop on each key at its moment and on its way between, facing its way and turning left where it bends left, at rest on a key that stops, slowed by slow motion and still on its keys, how far it's gone, a shot riding with it, what a bad one has caught; props added, keyed and taken out, a route laid at a speed up to the film's end, retimed with its holds kept, a hold putting the rest back, its keys stretched and moved with the shots, taken out with the camera kept, read back sound and as code; a car's route into the river or a building found, a drone's over the river not; each move the move it says, an orbit round a ridden car the same distance from it all the way), `tests/filmedit.test.ts` (Phase 3b: a key dragged between its neighbours, its numbers kept in range, the tilt from the camera, a held key resting still and at the shot's end too, the path's warnings each a stretch in its shot, what's new read back sound; Phase 3: a key from the camera puts the camera back there, riding and aiming, and through a change of what's followed; shots added, copied, moved, taken out; a length changed with its keys and cards stretched; keys put down and taken out leaving the shot sound; what's kept read back sound whatever was stored; a film copied out as code reading back the same; the key in the backup), `tests/film.test.ts` (Phase 3b: a stopping key passed at rest and two the same holding still with no jolt, a tilt through its keys, the sky the shot's or the film's; Phase 2: a followed thing's frame, the wall clock set
at a cut and only going forward, the frame's time running on, the
monorail, an aircraft and a capsule followed from the clock, riding and
aiming, a car standing in at its spot until found; Phase 1: the path through its keys and smooth through them,
the clock at each shot's speed, the cards and the black, a bad film
caught, every film's camera inside the wall and over the ground all the
way), typecheck, lint, every suite, the budgets; stills of every shot and
the MP4 recorded from the built site; Phase 3 played through in a headless browser (a key, a follow, the code, Shot cam, playing, closing back to the city and the real clock) at 320, 375, 768, 1024 and 1440 wide and a phone on its side, nothing sideways; Phase 3c's the same (a car added, a route laid by three clicks, a hold, a drone keyed at the camera, Follow it's chase, an orbit made round it, played) at 375, 1024, 1440 and a phone on its side. Phase 4a's the same (Degen walking a frame at a time and waving, on his sport bike ridden with, dancing; the look changed to Smilex in the editor and him made again; an act set, Degen, a kart and the boat added from the buttons, two of him at once warned) at 320, 375, 1024, 1440 and a phone on its side, nothing sideways. Phase 4b's the same (Get in and Get out from the editor's buttons, his keys by the doors and no warnings; him walking to the coupe, its passenger door swinging open as he steps in, sat at the wheel seen through its glass from the driving shot, out by the driver's door; all five aircraft flown and switched in the editor, banked into the route's turn and level after it) at 320, 375, 1024, 1440 and a phone on its side, nothing sideways. Phase 4c's the same (Degen walking a sidewalk with nobody crossing in front of him; a helicopter's nose down as it sped up and banked gently into the route's turn; Follow it from Close, Front and Low on Degen, and from Cockpit in the helicopter, the camera riding with it along its route; the framings' list by kind, Chase for a kind without the one picked) at 320, 375, 1024, 1440 and a phone on its side, nothing sideways. Phase 4d's the same (Degen pushing a door, down to a crate and up with it, carrying it, setting it down, turning and sitting on a bench, a jump running on, a look up at a thing and into the lens, a vault over a jersey barrier; a moment picked on a key from the editor) at 320, 375, 844, 1024 and 1440 wide, nothing sideways, no errors. Phase 4e's the same (Smilex walking at Degen's left all the way, SlimeWhale's eyes following him as he goes; Who, At and Walk with in the editor, a walk switched to another leader and side and laid again, a second Smilex warned) at 320, 375, 844, 1024 and 1440 wide, nothing sideways, no errors. Phase 5's the same (a fight added, Rookie Ray knocked out by Degen from seed 7919 with the crowd on; every ring camera shot through the bell, the exchanges, the knock-out and after, none of them dark or through a wall; the Fight tab at 320, 375, 768, 1024, 1440 wide and a phone on its side, its seven tabs whole, nothing sideways), no errors.

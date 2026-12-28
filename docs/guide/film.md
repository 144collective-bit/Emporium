# Films: the director, the trailer, recording

The plan, its phases and where they stand: `docs/film-plan.md`.

- `film.ts` (DOM-free, on `DOM_FREE`, tested in `tests/film.test.ts`): the
  rules. `Film` (its shots, the night or the day, letterbox `bars`, the
  lens), `Shot` (`dur`, `keys` of `CamKey` (`at`, `pos`, `target`, `fov`),
  `ease`, `shake`, `speed` for the city's clock, `cards`, `fadeIn`,
  `fadeOut`; Phase 3b: its own sky, `time` (`SkyTime`: day, sunset,
  night) and `rain`, else the film's `night` and `rain`: `skyAt()`), `CamKey`'s
  `roll` (a tilt, degrees) and `stop` (at rest on it: the spline's slope 0
  there), `Card` (`logo`, `title` or `line`, `from` / `to` in the shot,
  `centre` or `low`). `cameraAt()` (the path: a Hermite spline with
  Catmull-Rom slopes, smooth through every key), `cityClock()`,
  `cardsAt()`, `blackAt()`, `shotAt()`, `frameCount()`, `filmProblems()`.
  Everything is worked out from the film's time, never the wall clock.
  Following (Phase 2): `Shot.follow` (`Subject`: `flight`, `mono`, `wheel`,
  `car`, `boat`; `how`: `ride` or `aim`), `scheduledPose()` (what runs on
  the wall clock, from it), `standIn()` (a car or boat's spot until the
  director finds one), `fromFrame()` ([ahead, up, right] into the world).
  Two clocks: `cityPace()` (the frame's time, from 0 at the film's pace)
  and `cityClock()` (the wall clock: `Film.clock`, set again at a shot's
  `clock`, only ever forward). Phase 3c, the film's own things:
  `Film.props` (`Prop`: `kind` car or drone, a car's `model` from
  `PROP_CARS`, never the patrol car, and `paint` from `CAR_PAINTS`, `face`
  for one that stands, `keys` of `PropKey`: `at` in the film's seconds, not
  a shot's, `x`, `z`, `lift` over `groundUnder()`, `stop`); `propAt()` (a
  `PropPose`: where it is, its heading along its way, its pitch over the
  ground, `speed`, `turn`, `accel`, its keys' times on `cityPace()` so slow
  motion slows it; a key at the same spot as its neighbour, within
  `SAME_SPOT`, a stop of itself; stopped, it faces the way it came in,
  looking back only), `propDistance()` (for its wheels), `subjectPose()` (a
  prop's or `scheduledPose()`); a shot follows one as `{ kind: 'prop', id }`. Phase 4a, Degen: a
  prop of `ACTOR_KINDS` (`degen` on foot, `bike` and `kart` with a model
  from `PROP_MODELS` and a paint, `PAINTED`; `boat`, the hire boat, on
  `WATER_Y` over the river), `isActor()`; on screen through the shots his
  keys are in (`actorSpan()`, `onScreen()`), never two at once
  (`actorsTwice()`, in `filmProblems()`); at rest at the ends of his path
  (the spline's slope 0 there); `PropKey.act` (`ACTS`, walk mode's emotes,
  on foot only) and `actAt()` (the act playing and how long since its key,
  on `cityPace()`); `propPace()` (his pose on the city's clock, for the
  animator's steps); `Film.look` (a `Look`, profile-data.ts). Phase 4b:
  `PropKey.ride` (`RIDES`: `in`, `wheel`, `out`) and `PropKey.car`;
  `RIDE_CARS`, `canRide()` (your own cars with a door); `BOARD_IN`,
  `BOARD_OUT` (walk mode's moment's lengths); `rideAt()` (getting in,
  seated, getting out: seated `propAt()` is the car's, and at a car's wheel
  at the end of his path `actorSpan()` runs to the film's end); a ride key
  stops, and out he stands on it `BOARD_OUT` (`track()`); `doorSpot()`
  (moments.ts `carMark()` on the car's pose); `doorAt()` (how far open his
  door is: `DOOR_T`); the kind `plane` (`PLAYER_AIRCRAFT`, painted, pitched
  into its climb in `propAt()`).
- `films.ts` (DOM-free): `FILMS`, `filmById()`. The trailer (`trailer`),
  built a part a phase; its keys are world numbers, as the review views'
  are, but for its fight's (Phase 5, the owner's pick of 2026-12-21:
  Degen beating The Mayor before the finale, `FIGHT_AT`), whose shots are
  on the ring cameras through `ring()`. No shot after the fight may set
  the clock (its slow motion lags it). Phase 8's cut (2026-12-21, about
  85 s): the city's shots trimmed (the boat left out), the range
  (`range()`, `RANGE_SHOTS` on the range's cameras), the race (`race()`,
  `RACE_SHOTS`, each putting the race on to its beat at its cut:
  `RACE_BEATS`, held to `raceRun()` by the tests), the fight, the finale.
  Before the finale (Phase 4g, the owner's picks of 2026-12-24; the film
  about 91 s with them) `five`, `bump` and `line`: `mates()` lays the six
  actors' keys from those shots' start times and `withMates()` puts them in,
  their partners' keys and the walks through `relayWith()`.
  Between the race and the fight `way` and `row` (the owner's picks of
  2026-12-27; about 96 s with them): Lot 9's caravan and Tallow Row's lamps,
  a tease (`wayDown()`, the film's `row`). Its people, its last lamp and the
  windows coming on stay the story's: never in the trailer (a test holds it).
  Both of rowstage3d.ts's halves in one film: the caravan's drawn, and Lot 9
  lit for it, only in `row.way` (from, to).
  The range, the race and ringside (`corner`) are at sunset
  (`ACTION_SKY`), the rest by night (the owner's call, 2026-12-22).
  **Every shot cuts straight into the movement** (the owner's rule,
  2026-12-22; a test holds it): never open on anyone waiting to begin, so
  start a scene a moment into itself, cut as a move starts, and move the
  camera where the action rests. The phone cut's own cameras are
  `PHONE_LEAD` (taking the lead) and `PHONE_KEYS` (the drone, the ring
  from above, the high five, the fist bump): a shot the tall picture crops gets one there.
  `trailer-phone` is the same film for phones (9:16, no bars, every lens
  opened up by `PHONE_OPEN`): record it with `FILM_SIZE=1080x1920`. A new
  film or shot must pass the tests: inside the wall and over the ground
  all the way (a range camera over the street, a race camera over the
  track), cards short.
- `filmscore.ts` (DOM-free, never fetched by the site): the trailer's music,
  worked out from its cuts by their ids (`way`, `row`, `club`, `bell`):
  `filmScore()` (the track Sector 7 with its last chord on the cut to the
  caravan, Leave a Light On for the Row, Sector 7 back outside the club and
  going from the bell, home on the end's title), `filmMusic()` (made and laid
  together). Only `scripts/film.mjs` uses it: `?film=trailer` plays silent.
- `director.ts` (its own chunk, loaded only for `?film`): `createDirector()`.
  Hides the city's own buttons, cards and pins (`.is-film`), clear night or
  day (`benchSky`), the overlay inside `[data-city3d]` (the bars, the cards,
  the black, ✕), `clock()` (the frame's time while it plays), `place()` (the
  camera, its near plane, the overlay), `drawn()`. It stands in for
  `Date.now()` while a film with a clock plays (the aircraft, the monorail,
  the Sky Wheel, the swing bridge and the rest run on it, the same for
  everyone) and gives it back on `stop()`. It draws the film's props
  (`syncProps()`, `poseProps()`: a car by `createCar()`, its wheels rolled
  by `propDistance()`, steered by its `turn`, its brake lights as it slows or
  stands, a stopper in life.ts `stoppers` so the traffic stops short of it; a
  drone by drone3d.ts `droneModel()` at `DRONE_SIZE`, tipped and banked, its
  rotors spun; on `deps.scene`), taken away on `stop()`. Degen (Phase
  4a) through actor.ts, fetched the first time a film has him (`cast`,
  `syncActors()`, `poseActors()`; `making` holds `ready` back until each is
  made, so a recording never starts without him), a stopper for each
  (`ACTOR_R`) on while he's on screen; Phase 4b: a car Degen gets into
  (`ridden()`) made as your own (`createCar(…, mine)`, fitted out by the
  cars' detail chunk; `fitting` holds `ready` back up to `FIT_WAIT`),
  handed to his actor (`carOf()`). Phase 4c: the crowd makes way
  (makeway.ts `clearings`, a `Clearing` per actor, `CLEAR_R`, on while
  he's on screen and not seated, and per car, `CAR_CLEAR` round it, on
  while it stands, under `CLEAR_STILL`; each with a soft edge out to
  makeway.ts `SOFT` times it, people bent round and walkers turned with
  the curve, `wayFace()`; `keepClear()`, `unclear()`, taken
  out with the prop). It finds the car or boat a
  following shot wants as the shot starts (the nearest to its spot; on the
  deck by `ringS()`), locked to the shot (`locked`), picked again only if
  the traffic puts it back elsewhere (`JUMPED`). `window.__film`: `ready`,
  `length`, `seek(t)`, `frames`; `waiting` (before it plays, and a recording's
  frame for up to `SETTLE_MS` after a cut or a jump) gives the frame's time to building,
  as the benchmark's wait does, rather than drawing the same picture again.
  `held` (recording, the moment drawn once): nothing more is drawn until the
  next seek, so the capture isn't kept waiting behind a frame of the same
  moment (index.ts skips the draw).
  Its edit mode (`opts.edit`, director's mode): given the film itself and
  `setFilm()` with each edit, held at the playhead (`seek()`, no settling),
  `play(t)` from it and held again at the end (`onEnd`), `free` (the free
  camera has the view: `place()` only paints the overlay, no black), and
  `camAt(t)` / `poseAt(t)` (the film's camera, and where a following shot's
  thing is, at a moment); the free camera's `roll`, `aim` and `flySpeed`, put
  on it by `after()` (index.ts calls it after the City view's own camera)
  and the fly (`flyStep()`). Every frame it cuts the sky to the shot's
  (`skyAt()`, through `deps.sky()`: the sky's `setTime()`, `setWeather()` and
  `snap()`, sky.ts, and the lamps on at once, `snapLamps()`), and turns the camera by a key's tilt. `?film=` also finds the owner's films kept in
  that browser (`keptFilms()`).
- `filmedit.ts` (DOM-free, on `DOM_FREE`, `tests/filmedit.test.ts`):
  director's mode's edits, each a new film: `newFilm()`, `addShot()`,
  `dupShot()`, `moveShot()`, `removeShot()`, `setShot()`, `setDur()` (keys
  and cards stretched), `putKey()` / `removeKey()` (the first key at 0, the
  last at the end), `keyFrom()` (a key from the camera, through `toFrame()`
  into a followed thing's frame), `refollow()` (a new thing followed, the
  keys kept where they were at a moment), `addCard()` / `setCard()` /
  `removeCard()` (`cleanText()`: one short line), `subjectFor()` /
  `subjectName()`; Phase 3b: `moveKey()` (the timeline's drag), `setKey()`
  (its numbers), `holdKey()` (`HOLD`), `pathWarnings()` (under the ground by
  `groundUnder()`, or the river's `WATER_Y` over `inWater()`, past `WALL_INNER`, inside a building by the caller's
  `solid`; every `WARN_STEP`). Kept: `FILMS_KEY` (`degen-city-films-v1`, in
  `BACKUP_KEYS`), `cleanFilm()` / `cleanFilms()`, `packFilms()`,
  `keepFilm()`. Out: `filmSource()` (code for `films.ts`, its problems as
  comments over it). Phase 3c: `addProp()`, `setProp()`, `removeProp()` (a
  shot that rode with it `refollow()`ed to nothing at its start),
  `putPropKey()`, `setPropKey()`, `removePropKey()`, `routeTo()` (a route
  laid a click at a time at one of `PROP_SPEEDS`), `retimeProp()`,
  `holdPropKey()`, `propWarnings()` (into a building, a car or Degen into the river,
  past the wall, the boat on land, Degen twice at once); the props' keys kept in step as shots change length or are
  put in or taken out (`retimeProps()`); `MAX_PROPS`, `MAX_PROP_KEYS`,
  `MAX_LIFT`; camera moves: `MOVES`, `MOVE_NAMES`, `moveKeys()` (orbit,
  crane, push in, pull out, fly over, pass), `applyMove()` (a shot's keys
  made one from the camera, in a followed thing's frame). Phase 4a:
  `ACTOR_SPEEDS` (walk mode's `GAITS`), `KIND_NAMES`, `setLook()`; `addProp()`
  puts Degen on his mark through the shot the playhead's in (a second key
  at its end); an act set on a key stops him there. Phase 4b: `rideKey()`
  (Get in, At wheel, Get out at the playhead: his key by the door, the car
  held still for him, his keys he'd never walk taken off), the `ride`
  warning (the car moves off as he gets in or out, or he's off its door),
  `PLANE_SPEEDS`. Phase 4c: `FRAMES` (Chase, Side, Front, Close, Low,
  Window, Cockpit, Over, High, Rear and Pass by kind, in the thing's own
  frame; `Framing.to` for one that moves), `framing()`, `cockpitFraming()`
  (`COCKPITS` by model: the eye over the canopy behind the nose and how far
  it looks down, over `COCKPIT_LOOK`; `lean: true`). Leaning:
  `Follow.lean` (a ride that pitches and banks with its subject, its roll
  on the camera), `leanBy()` and `fromFrame(p, o, lean)` in film.ts,
  `toFrame(p, w, lean)` back; an aircraft's bank is `PropPose.roll` from
  `propAt()` (`PLANE_AIR`, `PLANE_BANK`, `HOVER_BANK`), read by the actor
  and the camera alike. Phase 4d, moments on foot: `PropKey.moment`, `.on`,
  `.over`, `FILM_MOMENTS`, `momentSpan()`, `momentAt()`, `crates()`,
  `carryingAt()`, `jumpArc()`, `airAt()`, `benchNear()`,
  `momentProblems()`; filmedit.ts `momentKey()` (where he stands for it, the
  hold, a vault's landing from vault.ts `overAhead()`), `MOMENT_NAMES`;
  actor.ts plays them (`markOf()`, momentposes.ts, the jumps, vault.ts
  `overAt()`/`overPose()`, the crates). Phase 4e, co-stars: `Prop.who`
  (`CO_STARS`, `WHO`, `WHO_NAMES`, `whoOf()`), `lookOf()` (a co-star's
  own look, Degen the film's), `actorsTwice()` only for the same one,
  `PropKey.lookAt` and `lookTarget()` (`EYE_UP`), `PropKey.with` and
  `.along` (`WITH_SIDES`, `WITH_GAP`, `WITH_LAG`, `withSpot()`,
  `withRing()`); filmedit.ts `setWho()`, `lookAtKey()`, `walkWith()`,
  `relayWith()` (every walk with laid again along its leader: the editor's
  every change, and `cleanFilm()`).
- `filmpair.ts` (DOM-free, Phase 4g): two together. `PAIRED` moments
  (`'bump'`, `'five'`; film.ts `PAIR_GAP`, `PAIR_HIT`, `pairOf()`) are on one
  actor's key, `lookAt` the other's id; the other's own key is laid
  (`along`, `lookAt` back) by filmedit.ts `layPairs()` in `relayWith()`,
  after the walks with (which it takes the laid keys off first, so laying
  twice changes nothing). `pairKey()`, `pairWith()` (who could, nearest
  first), `pairShot()` (Frame it), `lineUp()` (Walk in line). `pairPose()`
  lays each one's part from the same moment and point (`meetAt()`), his hand
  along `WAYS`, the arm by `reachArm()`, the wrist by `aimHand()`; actor.ts
  turns him to the other and steps the capture aside. `stepsBehind()` and
  `outOfStep()`: one walking beside another off their footfall, not in
  lockstep.
- `Prop.only` (Phase 4g): an actor on screen in these shots only (their
  ids, a run of them), whatever his keys say: `actorSpan()` is those shots,
  `onScreen()` cuts with the camera to the frame, and actor.ts starts his
  walk from his first key before the cut, so he's in his stride at it.
  filmedit.ts `seenIn()` sets it, `seenSound()` drops shots that are gone
  (`removeShot()`, `cleanFilm()`), `lineUp()` gives the leader's to the
  others.
- The city's own patrol drones (combat.ts, in once target practice's chunk
  is) are away while a range scene is on (makeway.ts `setPatrolAway()`,
  from filmrange3d.ts): the scene flies its own on the same loops, and one
  of the city's hung in front of the camera.
- `filmcrew.ts` (DOM-free, Phase 4f): a scene's co-stars. `costars` on a
  fight or a range puts SlimeWhale and Smilex there as two of the film's
  own actors (`Prop.crew`): `crewPlan()` (their spots, what they face, their
  cheers: filmfight.ts `RINGSIDE_CREW`, `fightCheers()`; filmrange.ts
  `rangeCrew()`, `rangeCheers()`), `layCrew()` (laid again from the scene:
  first thing in `relayWith()`, so with every change and as a film is read;
  films.ts calls it for the trailer). Never move or edit a `crew` prop:
  change the scene's rules. filmring.ts leaves out the crowd within
  `CREW_ROOM` of them. In a race they drive: filmrace.ts `raceCrew()`, drawn
  by filmrace3d.ts, no props.
- `actor.ts` (its own chunk, loaded by the director only for a film with
  Degen or a co-star): `makeActor()` (the actor's look, `lookOf()`, `lookOutfit()`, its head's chunk
  first if it's a character's), `actorKey()` (made again when the look,
  kind, model or paint changes), `loadMotion()` (the animator, the core
  clips and onfoot.ts, once). On foot: his own animator fed from
  `propPace()` (`stepMove()`, `update()` with the sprint from `GAITS`),
  locomotion.ts under it until the capture's in, stepped at `STEP` on the
  city's clock; a jump (back, or more than `JUMP`) starts it afresh and
  plays the `PREROLL` before; an act through `emotePose()`, an upper one
  over the capture's legs (`applyTo()`'s upper mask), the dance all of him,
  eased in and out over `ACT_EASE`. Riding: bikes.ts `createBike()`,
  karts.ts `createKart()` or the hire boat (`hireBoat()`, `seatAtHelm()`,
  `helmPose()`), seated as remoteveh.ts seats other players, leant and
  steered from `PropPose.turn`, the wheels by `propDistance()`. Phase 4b:
  with a car (`rideAt()`, `doorAt()`), getting in and out is walk mode's
  moment on the film's time (`momentAt()`, `rootAt()`: momentposes.ts
  `momentPose()` over a mark from `doorSpot()`, `alightMark()` out), the
  capture eased out and back (`TURN_IN`); seated, `car.seat()` and
  `car.ride()` each frame from the car's path (his hands on the wheel with
  its steering, the springs, `TOP` for the needles); the door through
  carride.ts `doorAt()`. Flying: aircraft.ts `createFleet()` (`PLANE_MODEL`,
  remoteveh.ts's), `fleet.set()` from the path (its pitch, a bank from the
  turn, the gear down under `PLANE_GEAR`, flying above `PLANE_AIR`); Phase
  4c: a helicopter (film.ts `HOVERS`) banked half as far, to `HOVER_BANK`,
  its pitch from film.ts `propAt()` (nose down with speed and speeding up,
  `HOVER_PITCH`, `HOVER_PUSH`, to `HOVER_TIP` down and `HOVER_FLARE` up).
- `directorui.ts` (its own chunk, loaded only for `?director`): the editor
  panel (the arcade kit, `.mk.dir`: beside the picture on a wide screen, a
  bottom sheet below 900px, folded to start with on a phone), the
  transport, the timeline (`.dir-tl`: `.dir-key` handles, `.dir-edge`,
  `.dir-warn`, the chosen prop's keys `.dir-pkey`), the Camera, Shot, Keys
  (with its Move), Props, Cards and Film tabs (the Props tab: Add car or
  drone at the picture's middle, Lay route, `picking` `'route'`, Key at
  click, `'put'`, a drone's Key at camera, Face my way, Follow it: a ride
  from the framing picked in "From" beside it, `frameSel`, filmedit.ts
  `FRAMES` by kind, Chase first, `framing()` (Phase 4c; a Pass's `to` put
  as a second key at the shot's end; an aircraft's Cockpit by its model), Retime, Hold, the keys' numbers, its warnings; Phase 4a:
  Add Degen, On bike, In kart, At helm, a Degen's route at `ACTOR_SPEEDS`,
  each key's Act, "Degen wears", `LOOKS`: as in the art, My look from
  `degen-city-look-v1`, SlimeWhale, Smilex, through `setLook()`; Phase 4b:
  Flying, a plane's "Route at" (`FLY_AT`, `flyAt`), Degen's Car row: the
  car, `rideSel`, Get in, At wheel, Get out, `RIDE_NAME` on his keys;
  Phase 4e: an actor's Who, a Look key's At (a thing or an actor), a key
  on foot's Walk with and its side, the keys a walk lays hidden from the
  list and the timeline, every change through `relayWith()`; Phase 4g: With
  and Frame it on a fist bump's or a high five's key, Walk in line, an
  actor's On screen, `Prop.only`); the
  path in the city (`overlay`: `pathCur`, `pathRest`, `keyDots`, `frustum`,
  the props' routes `propCur`, `propRest`, `propDots`, on the FX layer), the frame guides (`.dir-guides`), picking an aim (`pickAt()`: along
  the picture's ray to `deps.ground` or `deps.solid`). Its keys are caught
  first (K, P, F, L, G, 1-4, `-` `=`, `,` `.` `[` `]`, Esc, Ctrl+Z, Ctrl+Shift+Z
  or Ctrl+Y) and the
  city's other letter keys held back (its menus would open hidden behind
  the editor); flying's keys go through. ✕ closes it back to the city.
- `sky.ts`: `snap()` (straight to the set time and weather, no glide).
- `index.ts`: `?film=<id>` loads it; the frame's `t` comes from
  `film.clock()` while it's active; the camera is the film's before the
  review shots' and the benchmark's; every district is loaded while it
  plays. `?director` loads `directorui.ts` (`filmDeps()` shared with
  `?film`, with the sky's cut; `use()` hands the frame its director; the
  scene, the canvas, `groundUnder` and `camSolids.gap()` for its path, its
  warnings and its picking). `CityMap.astro` goes
  straight into the City view for both, as for `?shots` and `?bench`.
- Watching one live: `/?film=trailer` (✕ or Esc stops it).
- **Shut on the public site** (the owner's call, 2026-12-25): on
  degenemporium.com `?director` is the game as ever (`directorOpen()` in
  directorgate.ts, asked by index.ts and CityMap.astro; the video editor's
  `?editor` too). It opens on a pull
  request's preview and a local build. `?film=trailer` still plays anywhere.
- Making one: `/?director` (the last film worked on, else a copy of the
  trailer; Copy code to put it in `films.ts`, Save file to record it).
- **Send to editor** (the Film tab, beside Export MP4): the same export put in
  the video editor's files (`docs/guide/editor.md`, store.ts `sendFilm()`)
  instead of saved; Open editor opens it in a tab of its own.
- Exporting one in the browser (Phase 3d): director's mode, the Film tab,
  Size (720p or 1080p), Export MP4 → `<film-name>-1080p.mp4` downloaded
  (filmexport.ts, its own chunk: the director `recording` and
  `frameDrawn()`, index.ts `frameSize()`, the overlay from filmframe.ts
  `frameOverlay()`, WebCodecs' H.264, mp4mux.ts `mp4()`). Chrome, Edge and
  Safari; a 25 s film is 750 frames.
- A fight (Phase 5): director's mode, the Fight tab, Add fight → Degen
  and one of the gym's three in the Fight Club's ring from the playhead
  (`Film.fight`, filmfight.ts: the bout from its seed by fight-sim.ts with
  both corners on its bots, the slow motion, the ring cameras, the crowd;
  filmring.ts, its own chunk, draws it with fight-figure.ts). Reroll for
  another fight, Degen wins for one he wins; Use for shot puts the shot on
  a ring camera. The film's time slows by itself round the big hits
  (`cityPace()` through `fightSeconds()`), the whole city with it. The
  fighters stand on the ring's canvas (filmfight.ts `CANVAS`, the slab and
  `RING_H` up), and the ring cameras are measured from it.
  Hit effects (films only): the Fight Club's sparks, starburst, white flash
  and stars round a downed head, from the bout's clock (`sparksAt()`,
  `flashing()`, `downStars()` in filmfight.ts, drawn by filmring.ts);
  `FilmFight.fx` `false` turns them off (the Fight tab's Hit effects).
- A range scene (Phase 6): the Action tab (the Fight tab was renamed),
  Add range → Degen on a mark from the playhead taking the patrol drones
  down (`Film.range`, filmrange.ts: target practice's sim from a seed,
  his hands a bot's; filmrange3d.ts, its own chunk, draws him, the
  drones, the flash, tracers, brass, sparks, smoke and bursts). Mark here
  puts his mark where the picture's middle is; Drones at moves the
  patrols on. It slows round each takedown; with a fight too, each slows
  the pace from its own start (film.ts `cityPace()`, `actionTime()`,
  `actionAtFilm()`, `actionSpan()`, `actionClash()`; the slow-motion maths
  shared in filmslow.ts). A scene's on screen from the shot it starts in
  to the last shot following it. Degen is 0.86 tall (figure.ts): a range
  camera's numbers are at his size.
- A race (Phase 7): the Action tab's third section, Add race → Degen
  and seven of the grid's regulars on the grid at Riverside Raceway from
  the playhead (`Film.race`, filmrace.ts: the karts' own sim from a seed,
  one lap, the regulars from kartlineup.ts; filmrace3d.ts, its own chunk,
  draws the karts). A shot can put the race on to a moment at its cut
  (`Shot.race`; Race at cut, Cut to by each moment), so a film cuts from
  the start to a pass to the flag; the city isn't moved by the cut, only
  slowed with the race over the crest and at the flag (film.ts
  `raceClock()`, `raceAtFilm()`). The raceway has no jump: the crest over
  the tunnel's hill is its slow-motion moment. Any scene's slow motion stops once
  it's off screen (after the last shot following it).
- **The cut scenes in play** (Phase 9): `scenes.ts` (DOM-free, in the boot:
  the scenes' ids and names, what's been seen read back clean, going in at
  the Emporium's front doors and at Lot 9's gate), `scenefilms.ts` (DOM-free, lazy: each
  scene's `Film`, made for your look, the screen's shape, the opponent;
  what's round it that must be built first, `SCENE_SPOTS`; the still for
  reduced motion) and `cutscenes.ts` (the glue in the boot: `due()`,
  `play()`, `step()`; seen ones in `degen-city-scenes-v1`, in the backup).
  - The director plays one through `DirectorOpts.scene`: the game's picture
    fades down, the scene comes up once its spots and actors are in
    (`readyIn` at most, else it's left out: `onEnd(false)`), the game hears
    nothing while it's on (`HEARD`), and it goes back to the game's camera
    under the black, or by gliding to it (`handOver`, waking up).
  - Film actors play Degen, never the walker: walk.ts `stage(on)` lets go
    of everything held and hides him and his hands. `walk.update()` doesn't
    run during a scene, so he's where he was after it.
  - Started by index.ts `wake()` (behind the title, which lifts over the
    scene), `cuts.step()` after the walk's frame, and walk.ts
    `startFight()` through `WalkDeps.cutScene`.
  - Heard, only with the sound on (`docs/editor-plan.md` Phase 5):
    `scenescore.ts` (DOM-free: `SCENE_TRACKS`, which of the city's tracks
    and the shot a bar lands on; `sceneScore()`, its length, where in it to
    start, the sounds of what's seen) and `scenesound.ts` (lazy: the track
    made in `music/worker.ts`, off the page's thread, joining where it
    should be if it's late; faded when skipped, else left to ring out).
    `sound.music()` plays it and drops the city's own sounds under it; the
    ambience follows the scene's camera (index.ts).
  - The Sound button beside Skip (`[data-film-sound]`, director.ts; M too,
    since walking the mouse is the game's): the city's own sound switch,
    kept in step with Settings (`actions.sound`). The track's made from the
    press and joins where the picture's got to; the last of quick presses
    counts; it never skips the scene.
  - The beacons (the guide's beam, the waypoint) are out of any film's or
    scene's picture: beacons.ts `veil()`.
  - Lot 9's way down (`docs/lot9-story-plan.md` Phase 2): `Film.row`, its
    doings in `rowstage.ts` (DOM-free: the boards' swing, the light, each
    lamp's catching), done by `rowstage3d.ts` (lazy). The caravan has no hole
    in it: the stairs are drawn in its doorway by their shader, each point only
    where it's seen through the door. Both scenes are `hush` in `SCENES`: not
    in Settings' list till they've been seen.
  - Its last lamp (Phase 3): scene `lamp`, `hush` too, on `Film.row` again:
    `last` (when the lamp catches), `home` (the windows coming on, back down the
    Row) and `up` (Lot 9's lights back, then Wick's lantern). It starts down in
    the Row and ends up by the fire: `rowstage3d.ts` stages both.
  - Lot 9's (Phase 10): `Film.lot9`, its doings by the film's clock in
    `lot9stage.ts` (DOM-free: `powerAt()`, `litAt()`, `kidAhead()`), done by
    `lot9stage3d.ts` (lazy, from the director's `syncLot9()`), all put back
    by its `dispose()`: the city's lights through `power.k` (kit.ts
    `updateLights()`) with more of the sky's light through `power.fill`
    (sky.ts), the kids' loop moved on (`RIDE.ahead`, lot9.ts), the fire's
    people turned to him (`gaze`) and the lanes' traffic not drawn
    (`quiet`, both makeway.ts, read by life.ts), the light behind the
    condemned caravan's boards. Any of these four is there for another
    scene. He walks at `GAITS.walk`: quicker and he breaks into a jog.
  - Checking one: `npm run film -- scene-home` (`scene-emporium`,
    `scene-fight`, `scene-lot9`, `scene-caravan`, `scene-row`, `scene-lamp`; a tall `FILM_SIZE` takes the phone's cameras). `?spawn=`
    has no scenes unless `&scenes` is there too.
  - A new scene: its id and name in `SCENES`, its film and spots in
    `scenefilms.ts`, its track in `SCENE_TRACKS`, what starts it, and its
    test. Every shot is moving from
    its first frame, and none is much over 8 s.
- Recording one: `npm run build`, then `npm run film -- trailer` →
  `film/trailer.mp4` (git-ignored), its music laid under it (`FILM_MUSIC=0`:
  silent; `FILM_MUSIC=only`: the music alone, a WAV, in seconds); a film saved from director's mode:
  `npm run film -- my-cut.json` (put in the headless browser's store, by
  its own id). `FILM_SIZE=1920x1080`, `FILM_FPS=24`,
  `FILM_FROM=6 FILM_TO=10.5` (a stretch), `FILM_STILLS=2,7.5,13` (stills
  in `film/trailer-stills/`, to check the framing quickly). Headless and on
  the CPU (the software renderer), the city builds in about a minute and a
  frame takes under a second at 1280x720 (the 25 s opening records in about
  ten minutes): the city runs on the film's clock, so slow is never wrong.
  Frames go through Chrome's own capture (`Page.captureScreenshot`, made
  for speed), not `page.screenshot()`, which is three times slower here.

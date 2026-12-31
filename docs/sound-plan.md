# The sound plan: a city that sounds real

The owner's call (2026-11-23): "Can we improve the sounds of the game to be
more realistic. Everything from street noise, gun sounds, engine sounds etc.
Also the sound of steps need to be improved." The owner's answers:

- **Recorded and synthesised together (hybrid):** a set of short recordings for
  what synthesis can't fake (gun bodies, footsteps, engine loops, street beds);
  today's synth (`sound.ts`) stays as the fallback and for everything that
  already works (the beats, bells, birds, the game's chimes).
- **Footsteps first.**
- **Up to about 2 MB of audio**, fetched only when the visitor turns sound on.
- **Plan first**, then one phase at a time, each with the owner's sign-off.

## Where it stands (2026-12-29, `multiplayer`)

- **Phase 2's recordings are in** (the owner's call, 2026-12-29: "guns first"),
  waiting on the owner's ear: below, "As built".
- **Everything else that's recorded is in** (the owner's call, 2026-12-29: "add
  all the realistic sounds"): "The recordings, 2026-12-29" below.
- **Phase 1's footsteps are in** (brought over from `ccr-b0d1ae97-65uknq`,
  2026-12-29), and other players' steps land on the same ground: below.
- In multiplayer sound comes on with Play (`docs/guide/multiplayer.md`).

## Where it stood (2026-11-23)

- Every sound is synthesised: oscillators and filtered noise, no audio files
  (`sound.ts`, loaded on the first Sound tap by `soundlazy.ts`).
- **Degen makes no footsteps.** The only steps in the city are the civic
  square's crowd bed (`civicMurmur`).
- **Guns** (`sfx('shot…')`) are a sine punch, a noise crack, a click and a
  casing tink, with one fixed street echo (`echoIn`, a single delay) wherever
  you are. Far shots are only quieter (`gain`): not muffled, late or panned.
- **Engines** (`engine(revs, voice)`) are three oscillators through a low-pass
  with a slow lump, one graph for every voice: no gears, no throttle against
  coasting, no tyre roll or wind at speed. The traffic has no engines of its
  own; it's a filtered-noise rush by district (`roadGain`).
- **The street** is beds whose levels follow the district (`ambienceAt()`):
  nothing sits at a point, so nothing passes from one ear to the other, and
  the only space is that one delay.

## The recordings, 2026-12-29

The owner's answers: footsteps, hits and gore, city and weather, doors, cars and
objects, all of them; voices for being hurt and dying; up to 4 MB. About 2.4 MB
in all, cut by `scripts/make-citysounds.mjs` (by hand), each one's source in
`CREDITS.md`. `sound.ts` says what plays when; whatever hasn't arrived is made
there as before.

- **Footsteps** (`TREAD`): stone (the road, paving, concrete and tile, each at
  its own speed), gravel, dirt, grass, wood and metal, 4 to 6 takes each, a wet
  one over them in the rain. The thump under every step is still made here, and
  the levels are the ones tuned with the owner: all grounds within about 3 dB,
  his own about 6 dB under a runner 3 tiles off.
- **Fights** (`RECORDED`): a round going in, a body coming apart, a neck, punches,
  kicks, falls. **Voices:** `grunt` when somebody's hit and lives (no closer than
  `GRUNT_GAP`), `death` when they die; nobody shot in the head or with their
  neck broken cries out. Others' are heard from where they are (finish.ts
  `heardAt()`, `CARRIES` how far). Only in online PvP.
- **Things:** car doors (`door`), house doors (`houseDoor`), a train's, a bus's
  and a boat's (`doors`, still made here), the horn, bumps, splashes, climbing,
  his own brass on the ground.
- **The background** (`bed()`, `BEDS`): the town's traffic (new: the hum's turned
  down under it), the main roads', rain, the water, fountains, crickets, the
  Yards' generator, the tyres' skid. Loops (`loop-*`), each fetched the first
  time it's needed, going round without a join (`soundbank.ts` `loop()`). Birds,
  an owl, thunder and Ironside's clanks are takes.
- **Three pools** (`VOICES`), so steps and hits never cut a gunshot off.
- **Still made by `sound.ts`:** the engines, aircraft, sirens, wind, gulls, dogs,
  crowds' murmur, boat horns, bells, music. No recording free to use was found
  that was real and better.

## What holds throughout

- **Sound is off until the visitor turns it on** (as now); no audio is fetched
  before that tap. Under `prefers-reduced-motion` nothing changes for sound.
- **Rules and view split:** what decides a sound (a foot planting, the surface,
  the gear, the space round you) goes in DOM-free files with tests and a seeded
  generator; `sound.ts` only plays it. Each new rules file goes on `DOM_FREE`.
- **The synth is the fallback.** If the audio pack doesn't arrive, or a sound
  isn't in it, today's synthesised sound plays; nothing goes silent.
- **The audio pack has its own budget**, `audio: 4096` KB in
  `scripts/budget.mjs` (the owner's call: "up to about 2 MB", then "up to 4 MB",
  2026-12-29), raised only on
  purpose like every other budget.
- **Licences:** only CC0 (public domain) recordings, or the owner's own. Every
  file is listed with its source and licence in `src/assets/audio/CREDITS.md`.
  File names say what the sound is (`step-gravel-3`), nothing else.
- **Phones:** a cap on voices playing at once (16, 8 on the low tier), the
  cheaper echo on the low tier, and the positional sources trimmed (below).
- **Nothing threatening** (outside online PvP, the owner's call since, cries and all): the guns stay the dummies' and the drones' (target
  practice, the gun store, the Fight Club). No shots from the crowd, no
  screams, nothing that sounds aimed at you.

## How the recordings are made to sound alive

The same tricks for every recording:

- **Several takes of each sound** (4-6 footsteps a surface, 3-4 shots a gun),
  picked at random but never the same take twice in a row.
- **Small random changes** on every play: pitch ±4%, level ±2 dB, a few
  milliseconds' offset.
- **Layers:** a recorded body plus a synthesised top or tail (as the guns'
  crack and echo are now), so the same take sounds different in a different
  place.
- **Format:** MP3 (mono, 64-96 kbps), which every browser decodes, the open
  ones without AAC too. Loops are trimmed of the encoder's padding when
  they're decoded, so they don't click.

## The phases

### Phase 1: footsteps (built, waiting on the owner's sign-off)

**On `multiplayer` (2026-12-29)**, where it differs from what's written below:

- footsteps.ts comes with the sound (sound.ts `feet()`, called by walk.ts each
  frame on foot), so nothing of it loads till sound is on.
- **Other players' steps** (`stepOf()`, remote.ts, sound.ts's `step`): the
  ground's own sound over the thump and scuff every step has, so no ground
  hides a runner (all within about 3 dB). A run's heard from about 9 tiles, a
  sprint from 13 (finish.ts `stepLoud()`; 6 and 9 till the owner's call,
  2026-12-29); walking and crouching stay silent.
- **His own are quieter** (`STEP_LEVEL`): at a run about 6 dB under somebody
  running 3 tiles off, so he doesn't drown them out.
- **Heavier** (the owner's call, 2026-12-29): a low thump under every step
  (`thud()`).
- No limiter on the master: the guns have their own (`shotBus`).
- The surfaces added since: the golf course, a deed's home, Endswood's
  lobbies, the Emporium complex (its roofs count as indoors: dry), the park's
  bridges and café deck, Ironside's mounds, Riverside Raceway.

The owner's call for this phase (2026-11-23): **synthesised steps only**, so
the audio pack's loader (`soundbank.ts`), its `audio` budget line and
`CREDITS.md` move to the first phase that has recordings; the steps' events
already name a take per surface, ready for recorded takes to slot in.

- **When:** `footsteps.ts` (DOM-free, tested in `tests/footsteps.test.ts`,
  loaded the first time he's on foot, its own chunk). A step is a foot coming
  down: the motion capture's foot locking onto the ground (animator.ts
  `feet[i].locked` going on), or the procedural walk's going into its stance
  (locomotion.ts `feet[i].stance`) until the capture's in, so every step lands
  when a foot does, at any speed and in any clip. No two steps of a foot closer
  than `STEPS.gap`, nor of both than `STEPS.pair`; the idle's weight shifting
  (under `STEPS.idle`) is silent, and so is anything else posing his legs (a
  vault, a moment, the dance, a fist's whole-body move).
- **How:** the gait by his speed against movesim.ts `GAITS` (creep crouched,
  walk, jog, sprint), its `weight` softer crouched; a **landing** from a fall
  over `STEPS.land`, heavier the harder (to `LAND_ROLL`), the feet locking with
  it quiet; a **scuff** pulling up from a run or turning on the spot; a
  **slide**'s scrape as it starts.
- **On what:** `surfaceAt(x, z, y)` asks groundheight.ts's layers in their
  order, as `groundAt()` does, and the one that answers says what it is
  (`LAYER_SURFACE`: the jetty's, the rec bridge's and the waterfront deck's
  boards, the swing and Liberty bridges' metal, the turntable's, the mall's, the
  Skywalk's and Palm Court's tile, the tunnels' and the decks' concrete, the
  civic steps' and terraces' paving, the circuit's asphalt, his house's
  floorboards, home.ts `inHouse()`); on open ground, a street's paved width is
  asphalt (`onStreet()`, PLAN's streets at street level in cells), else the
  cover that has most of it (ground.ts `coverAt()`, `COVER_SURFACE`: grass, dirt,
  gravel, paving, concrete); a block's slab is paving.
- **Wet** in the rain (over `STEPS.dryUnder`) out of doors, never under a
  roof (the house, the tunnels, the mall); a splash now and then on hard ground.
- **Takes:** each event names one of `STEPS.takes` takes (never the last one
  played on that surface) and a detune, from a seeded generator.
- **The sound** (sound.ts `step()`, through its own bus, at most 4 at once):
  the heel and then the ball of the foot, closer together and the ball harder
  the faster he goes, a rustle of clothes at a run; on asphalt and paving a
  rubber sole's dull thud with a little grit, tile's click, the boards' hollow
  knock, metal's ring, gravel's scatter of crunching grains, dirt's dull thud,
  grass's swish; wet, a slap and a hiss (a squelch on grass); a landing's two
  feet and thump; a scuff's drag; a slide's scrape. Each take pitched its own
  way. A limiter on the master now holds every loud moment under clipping.
- Only Degen's steps (the owner's call: the crowd's later), one set of trainer
  steps (shoes from the wardrobe later). Not in the Fight Club's ring (a fight
  has its own sounds).
- **Levels** (rendered offline, the background muted): a walking step peaks
  about 8 dB over the town's hum, a sprint's a few dB more, a creep's well
  under; a gunshot stays about 10 dB over a step; a hard landing is the
  loudest of them.

Checks: the footsteps tests; `npm run smoke` after (walk.ts changed); by ear
on every surface, at every gait, on a phone and a desktop (the owner's).

### Phase 2: guns

**As built (2026-12-29), 485 KB:**

- 38 clips in `src/assets/audio`, CC0, credited in its `CREDITS.md`, the guns' cut by
  `scripts/make-gunsounds.mjs` (by hand; the clips are kept in the repo). It
  brings up what follows the bang: recorded in an open field, a shot is a snap
  and little else.
- `soundbank.ts` fetches them once sound is on and plays a take at random,
  never the same twice running, at most 16 at once. `sound.ts` `SHOTS` says
  what goes with each gun's (the synth's punch, the echo, the pump or bolt
  after it), `HANDLING` how loud each part of a reload is. The synth plays
  whatever hasn't arrived.
- **Far off** (`gunsound.ts`, DOM-free, tested): other players' shots carry
  `SHOT_CARRIES` tiles (they were cut off at 45), quieter, duller, up to 0.2 s
  late, from their side of him, and past about 12 tiles they give way to a
  recording made from a long way off.
- The recorded shots go through a limiter of their own, so a street full of
  automatics doesn't clip.
- **Not built:** the tail by the space round him, casings by surface, the
  background dipping under a shot.
- **Grenades** (the owner's call, 2026-12-29): `blast-1..3` and `blast-far`, real
  fireworks slowed to size over a real gun's far-off roll (`scripts/make-blasts.mjs`),
  heard `BLAST_CARRIES` tiles off from where they go off; the bits coming down are
  synthesised.

What was planned:


About 500 KB.

- **The shot's body is recorded**, one set a gun class (pistol, SMG, shotgun,
  rifle, revolver, burst carbine, belt-fed), with the synth's punch and crack
  kept on top for weight. The mechanics (slide, bolt, pump, mag out and in,
  the dry click) are recorded too.
- **The tail follows the space** (`soundspace.ts`, DOM-free, tested): a short,
  sharp slap between tall buildings, a long roll over open ground and water, a
  tight room at the gun store's range and the Fight Club, a boom underground.
  It's chosen from what's already known (`ambienceAt()`: the built-up hums,
  open land, indoors, below ground) and the walls round you (`solids`).
- **Distance:** other players' shots and far drones are muffled (a low-pass by
  distance), arrive late (the speed of sound, capped so a shot never feels
  laggy), and sit left or right of you.
- Casings land on the surface they fall on (Phase 1's surfaces).
- Each shot dips the background for a moment (ducking), so it hits harder
  without being louder.

### Phase 3: engines and traffic

**Built (the owner's call, 2026-12-29: "use what you have"), on the `multiplayer`
branch until the owner has heard it:** real cars, his own, other players' and the
street's; other players' engines from the side they're on; a realistic mix.

- `enginesound.ts` (DOM-free, tested): the four nearest vehicles (a player's
  before the traffic's) and the two nearest cyclists, how loud and bright each
  is, its pitch as it passes, and which recordings play at its revs.
- `engines.ts` (sound.ts's chunk) plays them. A car is two loops, idling and
  going hard, giving way to each other as the revs climb; each sort of car
  (saloon, hatch, V8, supercar) has its own range of notes and its own tone. Off
  the throttle it's quieter and duller; a gear change lets go for a moment. It
  starts and stops with the recording of a car doing so.
- **One car for all of them**: a car recorded on a phone, and one going by
  (`CREDITS.md`; `scripts/make-engines.mjs` holds each at one note and loops it).
  Bikes, the scooter, the quad, karts, boats and the electric car keep the
  synth's voices, never a car's: no free recording was found that could be used.
- Other players' vehicles are called in by `remote.ts` and the cyclists by their
  districts' chunks (`heardHere()`); the traffic comes from `life.ts` `bodies.cars`.
- **Aircraft** (the owner's call, 2026-12-29): his own and other players',
  recorded. `airsound.ts` (DOM-free, tested) says which recording each of the
  five plays, how its engine goes and how far it carries: the prop 110 tiles,
  the helicopters 150, the jets 200. Only players': the city's own aircraft
  aren't heard this way, so one coming close is somebody. A little of the made
  engine stays under the prop's and the jets', and it plays alone till the
  recordings are in. The two jets share one recording, the fighter's lower and
  louder; no free one of a real fighter was found.
- If better recordings come, `CAR_BANDS` takes more steps. BigSoundBank's are CC0,
  but the site asks assistants not to fetch its audio (its `ai.txt`), so the owner
  would download them: `https://bigsoundbank.com/s<id>.html`, 0675, 0534, 0600,
  0291, 0966, 1146 (cars, a van), 0281, 0603, 0884, 0712 (motorbikes, a quad),
  1282, 0140 (bicycle).
- Left out: "racing car engine sound loops" on OpenGameArt (its page questions
  where they came from) and "Car acceleration" (done with a mouth).

What was planned:


About 700 KB.

- `gearbox.ts` (DOM-free, tested): gives each vehicle a gear and rpm from its
  speed and throttle (the drive's sim already has both). Revs climb, drop on
  each change up, and blip on a change down. Automatics shift smoothly; the
  bikes and the race car shift harder.
- **Recorded engine loops**, a few rpm steps each (idle, low, mid, high) for
  each family of voices (saloon, small hatch, V8, race, bike, scooter, kart,
  boat outboard), cross-faded and pitched by rpm. On throttle and off
  throttle are separate loops, so coasting sounds like coasting. Pops and
  crackle on lift-off for the V8 and race car. The Glow Pod's electric whine
  stays synthesised.
- **Under the engine:** tyre roll by surface and speed (asphalt, cobbles,
  gravel, grass), wind rising with speed, a clunk over kerbs and bumps, the
  tyres' squeal recorded (the synth's `tyres()` as fallback).
- **The traffic:** the 4 nearest cars (2 on phones) each get an engine of
  their own, placed where they are, with the pitch shift as they pass (the
  Doppler effect). The rest stays the district's rush.

### Phase 4: the street and the spaces

About 400 KB.

- **Recorded beds** for the town's hum, the traffic's rush, rain (on the
  ground, and on a roof or an umbrella when you're under one), wind and the
  river, replacing their synthesised versions where they're in the pack.
- **Sounds from a point** for what's already there: horns, bus doors, sirens,
  the el, shop doors, the crowd's chatter round groups of people, the boombox,
  the club, so they're heard from the way they are and move as you turn.
- **The space** (Phase 2's `soundspace.ts`) on everything: street canyons,
  parks, tunnels, the metro, the mall. Outdoors is muffled when you go in.

### Phase 5: the mix and Settings

- Settings > Sound gets **Effects, Vehicles and Ambience** sliders under
  Volume (one row each, the arcade kit, labels of 1-3 words), kept in the
  settings record with its migration.
- A last pass on levels across the whole city, by ear, on a phone and a
  desktop, with `?fps` and `?bench` before and after to check nothing got
  heavier.

## The owner's answers (2026-11-23)

1. **Where the recordings come from:** CC0 packs found on GitHub and npm (this
   session's network can't reach Freesound, OpenGameArt or Kenney's site),
   each listed in `CREDITS.md`.
2. **Shoes:** one set of trainer steps for now; shoes from the wardrobe later.
3. **The crowd's footsteps:** not in Phase 1, only Degen's.

## Status

- Plan written, 2026-11-23, with the owner's answers above.
- Phase 1 (footsteps, synthesised) built, 2026-11-23, waiting on the owner's
  sign-off.

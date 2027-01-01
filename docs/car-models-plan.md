# The car models plan: high-detail cars, made in Meshy

The owner's call (2026-12-30): "improve the cars to make them super high
detail. same cartoon style textures". Build one phase at a time with the
owner's sign-off; keep this file and its row in `docs/plans.md` up to date.

## The owner's answers (2026-12-30)

- **New Meshy 3D models** for the bodies, as Degen's was made
  (`docs/model-plan.md`), over re-sculpting them in code or only rounding
  off what's there.
- **One car first**, taken all the way; the owner judges the look before any
  other car is touched. It was to be the Street GT; the owner then uploaded
  a supercar mesh of their own (Meshy, from a picture), so it's the
  **Hyper Comet** (`super`).
- **Clean flat cartoon**: flat paint in any colour, flat dark trim, silver
  rims, crisp lamps; not the mesh's own carbon texture.

## What's wrong with them now

Seen close up (about 5,500 triangles a car): tyres and rims of 12 to 14
sides, stick spokes, angular arches, slab bumpers, flat box lamps, a plain
barred grille, gaps where the screen meets the wings.

## What stays

- Flat cartoon shading on the city's toon material, no ink outlines and no
  black panel lines (the owner's calls, `docs/guide/vehicles.md`).
- `carspec.ts`'s numbers: length, width, axles, wheel size, seat, doors.
  The model is fitted to them, so driving, collisions, parking, the seats
  and the springs don't change.
- The doors that open, the inside, the see-through glass, the lamps that
  light, any paint colour, and the garage's wheels, kit, livery and glow.
- Made-up design only: no real make's shape, badge or lettering.
- The code-built car is what shows until the model is in, and if it fails
  to load.

## Phase 1: the Hyper Comet (built 2026-12-30, put live on the owner's word the same day)

1. **The converter**, `scripts/car-model.mjs`: the upload (3.9 million
   triangles, one piece, its cabin moulded in) to
   `src/assets/models/hyper-comet.glb` (about 180 KB). It takes the right
   half (the game mirrors it), cuts the wheel off, lays glass over the
   openings, drops the mesh's own cabin and all that can't be seen from
   outside, cuts the door and the wing on their lines, tells paint from
   trim by the texture's red, draws the tail lamps and a round tyre, and
   brings it down. The upload isn't in the repo; run it again with
   `node --max-old-space-size=9000 scripts/car-model.mjs <mesh.fbx> <colour.png>`.
2. **The game's side**, `carmesh.ts` (in the cars' fine-detail chunk; the
   file is fetched when the first Hyper Comet of yours is fitted out): puts
   the shapes on the meshes carcabin.ts already made, so the paint,
   liveries, lamps, doors, springs and seat work as they did.
3. **About 52,000 triangles** with its wheels, against the 40,000 planned:
   the wheels' spokes and the trim take it. Only your own car has it.
4. **Its numbers**: the seat is further forward, lower and nearer the
   middle, the door's seams on the mesh's shut lines (`carinside.ts`,
   `carspec.ts`), stock rims silver, not yellow; the kit's splitter, skirts
   and door number moved to its real nose, sills and door (carlook.ts
   `MADE`). Its size, handling and price are as they were.
5. The mesh's badge isn't carried over (the colours are flat).
6. **Found on the way**: your own car's indicators never lit, on any model
   (carcabin.ts took their lenses for wheels). Fixed for all of them.

**Checked:** in the studio and in the city: doors, seat, driver's view,
lamps and indicators, every spoiler and livery, the splitters, skirts and
diffuser, day and night, a phone's size (about 0.8 to 0.9 million triangles
in view, this car's 50,000 of them). `?bench` hasn't been run: this
container has no graphics card to time it on.

**Off on this car:** the wipers (its windscreen's curved; theirs are
straight).

## Phase 2: the traffic's and the parked Hyper Comets (built 2026-12-30, put live on the owner's word the same day)

The owner's pick: "Lighter traffic version".

1. **A second file from the same run** of `scripts/car-model.mjs`:
   `src/assets/models/hyper-comet-street.glb` (44 KB), the car in one piece,
   its glass solid, with nothing kept of what's behind it. Your own file
   comes out byte for byte as it was.
2. **About 9,200 triangles** with its wheels (the code-built one had 5,800;
   8,000 were planned: under that its bonnet creased and its vents opened up).
3. **The driver is cut into the glass** (marks on its points, coloured by the
   game), so nothing's laid over anything: him in the traffic, nobody in a
   parked one.
4. **The game's side**, `carstreet.ts`: puts the shapes into the geometries
   the fleets and the lots already draw, so there are no more draw calls and
   the boot isn't touched. The lamps' spots moved onto its own nose and tail.
   The code-built car shows until the file's in. Its headlamps' glow is
   drawn from dusk only (`LAMPS_ON`, the owner's ask 2026-12-31): by day it
   was a dull strip across the slash. At night it's a slim line laid along
   the slash (`alongSlash()`, a `Spot`'s own `lens`), not the box the other
   cars' is.

## Phase 2b: its far form (built 2026-12-31, put live on the owner's word the same day)

The owner's pick: "better distant shape". From far away, and for the parked
ones on phones however near, the Hyper Comet was a plain box.

1. **A third shape in the street's file** (now 54 KB): a skin shrunk onto
   the mesh and brought down, with the wing, the lamps and round wheels.
   About 1,750 triangles.
2. **Still one draw call for every far car**: `refar()` in `carstreet.ts`
   puts it into the far cars' one mesh once the file's in; nothing in the
   boot. A car's paint colours the whole of its instance there, so each has
   a twin beside it for what isn't painted: its glass is blue and its rims
   silver whatever its paint (the other models' far glass still takes it).

## Phase 2c: its dashboard (built 2026-12-31, put live on the owner's word the same day)

The owner's pick: "Sculpted dashboard". With the door open, and from the
driver's seat, the Hyper Comet had the code-built cars' two boxes.

1. **`carcockpit.ts`** (the cars' fine-detail chunk; your own car only): one
   shape swept across the car and wrapping round at the doors, a blade and a
   line of light along it, vents, a screen with a made-up map turned to the
   driver, a console with a start button, toggles and the lever. The file's
   mesh had no dash to keep, so it's made in code, about 3,000 triangles.
2. **The gauges** stand in a hood of their own further back, over the
   wheel's rim (they were in front of it); their needles turn as they did.
3. The doors' linings are Phase 2d's, the seats and the steering wheel
   Phase 2e's.

## Phase 2d: its doors' lines (built 2026-12-31, put live on the owner's word the same day)

The owner's ask: "clean up the lines around the door. they're jagged". The
lines came from the mesh's own texture and torn edges; the converter draws
them now ("Your own car's doorway, cleaned up" in `scripts/car-model.mjs`):

1. **The shut line** is one even line in a darker shade of the paint. The
   body and the door are cut on one rounded outline (`DOORWAY`) and brought
   down as one, so their edges meet; a lip of the body's paint under the
   door's edge keeps a crack from showing.
2. **The window** has a black seal round it (`seal()`), its foot on the door,
   over a clean cut (`WINDOW`); the small window behind it is cut on
   `QUARTER`.
3. **Inside**, the door has one smooth card with its edges joined to the skin
   (`card()`, `edges()`) in place of the mesh's shreds, and the doorway a
   clean edge.

The street's file is the same to the byte; your own car's is about 182 KB
and under its 55,000 triangles.

## Phase 2e: the whole car finished (built 2026-12-31, put live on the owner's word the same day; its tail and his hats after it, on their word too)

The owner's ask: "clean up the entire car to fix any irregular lines and
messy design. sculpt the seats and wheel and finish the car to an extreme
premium finish that fits the game." Their picks: a cream cabin, a glass
engine cover, and up to 80,000 triangles on your own car (it was 55,000; its
file may be 270 KB, it was 220).

1. **The paint's lines** are drawn again, not followed off the texture ("The
   body's colours drawn again" in `scripts/car-model.mjs`): the edges
   smoothed, specks and pinholes filled, and the bonnet's slits, the ducts,
   the vents, the headlamps' slashes and the tail's dark band each cut on an
   outline of its own.
2. **The windscreen and the engine's cover** are cut clean, with a black seal
   like the side windows' (`topSeal()`).
3. **The engine** is under one smooth pane in a bay of its own (`bay()`):
   made in code (`carseats.ts` `engine()`).
4. **The rims' stock style** is five forked spokes over a drilled disc
   (`spokes()`), in place of the mesh's lumpy ones; it still takes any colour.
5. **The cabin**: quilted cream seats with piped bolsters and a cream and
   dark steering wheel, flat at its foot (`carseats.ts`).

6. **The tail** (the owner's "Polish the tail first", 2026-12-31): each lamp
   is one blade of light, smooth along the car's back, in a dark housing of
   its own proud of the mesh's lumpy recess (`LAMP`, `HOUSING`, `slate()`),
   and no paint is left in the dark band between them.
7. **His hats** stay under the roof (the owner's "Fix the hat, send both"):
   five came through it, the cap back to front by about 3 cm. In a car made
   from a model he's let into the cushion and sat 7% smaller (`carcabin.ts`
   `car.seat()`); the seat, the wheel and the driver's view are as they were.

The street's file is the same to the byte.

## Phase 2f: the driver's seat on a phone (built 2026-12-31, put live on the owner's word)

The owner's "fix all three and ensure his hands grip the wheel correctly and
add animations to make steering look smooth turning", after a check on three
phone sizes:

1. **The dash's corners** (`carcockpit.ts` `CORNER`): panels up behind the
   windscreen's trim and a strip up each pillar, where the body's paint and
   the road showed through.
2. **The controls card** goes soon after you pull away on touch
   (`cardFrame()` in walk.ts); asked for, it still stays.
3. **News** ("Fast travel open") goes under the speed and Get out on an
   upright phone at the wheel, the card out of its way (walk.css).
4. **His hands** (`wheelgrip.ts`, every car of yours): they were fists inside
   the rim. Now each palm is on its outside, the fingers round it and the
   thumb along it, the forearm turning with the hand. They go round with the
   rim as far as an arm likes to, then ease to a stop, the fingers loosening
   as it runs on through them; his chest and head go a little with the turn.
5. **The steering wheel** eases after the driving's steering
   (`turnWheel()`), the same at any frame rate. The driving itself is as it
   was, and under reduced motion the wheel follows at once.

## Phase 2g: the driving's feel (built 2026-12-31, put live on the owner's word)

The owner's "polish the driving feel". At top speed a tenth of a second's tap
of a key swung the Hyper Comet 8.8 degrees, more than the same tap did when
slow, and the pedals were on or off.

1. **The wheel** (`drivefeel.ts`, every car of yours): it goes on more gently
   the faster you go (that tap was put at about 3.6 degrees and a full turn
   at 0.25 s, from 0.15; the owner's "make the steering snappier" the same
   day took them to 5.9 and 0.20: `WHEEL`), comes back quicker, and over the other way
   quickest of all. Slow, it's as it was. A stick a little over turns less at
   speed.
2. **The pedals** squeeze on and off in about a tenth of a second.
3. **The seat's view**: his head sways a little with the turns, gas and
   brakes and glances into the bend (`SWAY` in carride.ts; not under reduced
   motion).

Top speeds, pick-up, grip and the tightest turns are as they were, and so are
the karts, the bikes and the traffic.

## Phase 3: the Street GT, your own (built 2026-12-31, put live on the owner's word)

The owner uploaded a mesh for the Street GT and chose: made our own, its big
engine kept but lower, white with red stripes.

1. **The converter**: `scripts/street-gt.mjs`, with its drawn parts in
   `street-gt-parts.mjs` and the tools it shares with the Hyper Comet's in
   `car-tools.mjs`. The mesh is close to a real make, so it isn't in the
   repository and only its stance is used: the body, flares, roof and bonnet,
   its scoops, dents and badges ironed out (`SMOOTHED`, `LUMPS`). Its picture
   isn't used at all.
2. **Ours**: the full-width grille with slanted twin lamps and a
   plain red bar for a badge, the tail's four blades of light, the wing, the slats over the back
   window, the gills, the wheels with a red line on their tyres, and the V8.
3. **The engine** stands out of the bonnet with its scoop's top about level
   with his eyes: the road's seen over it (tests/carmesh.test.ts holds it).
4. **Its stripes** are parts of their own: red on a pale or black car, white
   on a bright one (`stripeOn()` in carmesh.ts); a livery paints over them.
   The garage shows it in white till you pick a paint (`STANDARD`).
5. **Its cabin** is the Hyper Comet's, moved to where its driver sits
   (`FITTED` in carcockpit.ts), in red and black (`sport()`).
6. **Unchanged**: how it drives, its size and price, and the traffic's, the
   parked and the far ones, which are the code-built Street GT still.

The traffic's version followed as Phase 3b.

## Phase 3b: the traffic's, the parked and the far Street GTs (built 2027-01-01, put live on the owner's word)

The owner's pick: "Build the traffic version", pictures before it goes live.

1. **A second file from the same run** of `scripts/street-gt.mjs`:
   `src/assets/models/street-gt-street.glb` (54 KB), by
   `street-gt-street.mjs`: the same skin brought down far further, the
   lamps, grille, engine and wing drawn again in a few faces each, solid
   glass with the driver cut in (`behind()` in `car-tools.mjs`, shared with
   the Hyper Comet's converter, whose files come out byte for byte the same).
2. **About 8,700 triangles** with its wheels (the code-built one had 5,900);
   its far form just under 2,000. No more draw calls: `carstreet.ts` puts
   both models in the same way.
3. **Its stripes are white on every paint**: a fleet's paint is its cars'
   own, but what isn't painted is one colour for all of them. A white one
   parked looks all but plain.
4. **Its lamps**: the headlamps' glow is laid along the twin lamps, the
   brake lamps along the upper blade (`LAMPS`' `blade`), the indicators on
   the fog lamps and the lower blade.
5. **Found on the way**: your own had a slit in the deck behind the back
   window, where the mesh's old wing was cut off; closed in both.

**Checked:** the tests, the studio, and the city by day, by night and at a
phone's size. Not on a real phone.

## On the homes' branch: other players' (built 2027-01-01; live on the owner's word)

Your own Street GT went live on `emporium-estate` on 2027-01-01, but other
players still saw the code-built one, and the code-built Hyper Comet before it
(the owner's "Build both fixes"):

1. **Another player's car**, driven or left parked, wears the street's light
   cut (`wearStreet()` in `carstreet.ts`, from `remoteveh.ts`), on the meshes
   it was made of: no more files and no more draw calls, its wheels still
   rolling and steering.
2. **Its stripes** are the colour its owner sees (`stripeOn()`). Its kit, its
   livery and its rims still aren't sent, for any car.
3. **Its lights**: the brakes on its own lamps, the headlamps' glow from dusk,
   all of them off once it's parked.

**Measured** (a full room: fifteen others' cars in view, no graphics card):
about 778 draws, 801 with the code-built ones; 8,770 triangles a Street GT,
4,900 before; a frame about 5% longer.

## Phase 4: the Mud Buster, and the Midnight Exec to buy (built 2027-01-01, put live on the owner's word)

The owner uploaded an armoured truck's mesh and chose: "mud buster. spawns at the
military base and can be taken", all three versions (army green, camouflage,
midnight black), and its light bar, spotlight and aerials kept, the tangle of
hooks on its tail left off.

1. **Redrawn, not converted**: it's flat plates, so `scripts/mud-buster.mjs`
   draws it from the mesh's measurements, its edges straight. The mesh
   isn't in the repository, nor is its badge or its picture.
2. **Your own**: 1 model with doors that open, a two-seat olive cabin and his
   hands on its wheel. How it drives, its price and its level are as they were.
3. **The parked and the far ones** from the same run: about 9,100 triangles
   and under 2,000, the file 59 KB.
4. **At the air base**: three parked behind the HQ (a third bay beside the
   two), each yours to take and drive as the whole car; it goes back when you
   get out. The jeep on its rounds is one too.
5. **For every car**: the Camo livery, and two paints, Army green and Forest
   green.
6. **The Midnight Exec** can be bought: 48,000 Dorras at level 9. It still
   looks as it did; its own mesh hasn't come yet.

## Phase 4b: the three cars polished (built 2027-01-01, put live on the owner's word)

The owner's ask: fix the flaws on all three, the same designs, cleaner.

- **The Hyper Comet.** Its tail and its nose's trim are drawn now
  (`scripts/comet-parts.mjs`) in place of the scan's torn edges: the deck and
  its lip, the slats, the bar, the diffuser and its fins, the side loops; the
  splitter, the mouth's slats, the ducts. The bonnet's slits, the lamps'
  surrounds and the strip over each front wheel are laid over with a smooth
  skin and cut clean. The glass over the engine was missing its middle: it
  runs right across now (a test holds it).
- **The Street GT.** The way its skin faces the light is evened out (`even()`
  in `scripts/street-gt.mjs`), so its sides and bumpers shade in one line, not
  blotches. The dashes across its bonnet were the bulkhead behind the engine, which stood
  edge on to the sky (it leans now);
  the pale flecks on its tyres a gap in their tread; both closed. The black
  round its windows stands clear of the paint.
- **The Mud Buster.** The dots over its tail lamps were a shut line cut too
  thinly to hold (`groove()` cuts its middle first); the seam down its middle
  was each half's edge taken off (`Kit.plate()` leaves the edge on a car's
  middle alone now); the notches in its bonnet and its tail's corners were
  corners never filled.
- Their sizes: 268, 235 and 233 KB, all inside the limits; the street files as
  light as before (the Hyper Comet's the same file).

## On the homes' branch: the Mud Buster as other players see it (built 2027-01-01, put live on the owner's word)

`main`'s Phases 4 and 4b brought in, on the owner's "Build cars and notes":

1. **Another player's Mud Buster** wears the street's light cut as the other
   two do, with its one-sided spotlight (`rest()` in `carstreet.ts`).
2. **One taken from the air base** is seen in its own paint: the room was told
   your garage car's (`owned()` in `multiplayer.ts`).
3. **Camouflage is seen by everybody**, the base's and the garage's Camo
   livery, on any car: the accent goes with its paint (`protocol.ts`
   `Vehicle.c`, one of the paints or left out). The other liveries, kits and
   rims still aren't sent.
4. Found, not done: a tank or an army truck on a joyride isn't a vehicle the
   room knows, so other players don't see one.

## Phase 5: the other cars (only on the owner's word)

The other fifteen cars, a few at a time, each from a mesh of the owner's:
the ones you can own first, then the traffic's. The
traffic keeps its two draw calls a model.

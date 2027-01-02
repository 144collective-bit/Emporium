# Performance and engineering: motion, phones, start-up, draw calls, shadows, near and far, sites, kits, measuring

Part of the project guide (`CLAUDE.md` is its index). Moved here word for word from `CLAUDE.md`;
keep it up to date when what it describes changes.

- Keep the city's motion optional: under `prefers-reduced-motion` the 3D
  city stands still (no fly-in, no traffic) and CSS animations stop. It's drawn only when something changes
  (`dirty` in index.ts): what's built as you go asks for a frame at most
  once a second (`builtShows()`). Sound is always off until the visitor
  turns it on. Its ticks run on the first frame, with the time held at 0,
  and again once the sky has settled somewhere a step on (`stillticks.ts`, DOM-free,
  `tests/stillticks.test.ts`; the owner's call, 2026-11-20; its people picked again for the view each frame, character.ts
  `look()`, `tests/stillcrowd.test.ts`: drawn once and kept, all 850 of them were 29 million triangles a frame): nothing moves,
  but what follows the sky catches up when the time or weather changes
  later (the menu's, the live hour's, the review shots' night): the murk
  past the wall darkening, the districts' night lights. Before, they kept
  the first frame's, the murk a pale day grey under a night sky. Once a
  change, not on every step of the sky's glide to it: that ran them, and
  drew the city, dozens of times on the way, and held the review shots'
  software renderer from ever finishing the build. Since 2026-12-27 a tick
  added after the first frame (a lazy district's, as its chunk comes in)
  runs once there and then, only the new ones: the river's boats, placed
  only in their tick, never had been. And they all run again once the
  camera's `EYE_STEP` (40) from where they last ran: many hide what's far
  from it, and what they'd hidden stayed hidden when you got there. So a
  tick may run any number of times in a still city: one that reads
  `Date.now()` holds a fixed time under reduced motion. One that only
  shows what's so now and moves nothing (the clothes in Degen's wardrobe,
  shown while the camera's upstairs; his curtains) is marked `always` and
  runs every frame there too (`runTicks()`): a flight of stairs is no
  40-unit step.
- Keep phones light: `src/scripts/city3d/index.ts` picks a quality tier
  (fewer cars and people, no shadows, smaller bloom on phones) by the rules
  in `gputier.ts` (DOM-free, `tests/gputier.test.ts`; the stability plan's
  "The tier by the graphics"): a phone's screen takes low; a touch screen,
  4 GB or less, 4 cores or fewer, or graphics built into the processor
  (Intel's, AMD's Radeon Graphics / Vega, a plain Apple M chip, by WebGL's
  name for them) take medium; and for 14 days after the 3D graphics stopped
  (`webglcontextlost`, kept in `degen-city-gpu-v1`, not in the backup) a
  start is a tier below the one that stopped. `?fps` says which and why.
  The hub's Settings > Graphics (`docs/settings-plan.md`) can set the tier
  by hand (`pickTier(device, want)`: still a step under one that stopped
  lately; it takes a reload), hold shadows or bloom off (off by hand, the
  step-down never brings them back), scale the pixels (Resolution, 50-100%
  of the tier's) and cap the frames (60 or 30). It runs phones
  at 30fps while nobody is touching the city, and steps quality down
  (pixels, then shadows, then bloom; never the ink outlines) if frames are
  slow. When frames stay fast again, bloom, shadows and then pixels come
  back (once each; `quality.ts`, DOM-free, `tests/quality.test.ts`).
  Shadows go by their intensity (`sky.setShadows()`, eased, as in the City
  view), never `renderer.shadowMap.enabled` or a light's `castShadow`:
  those change every material's shader, and turning them off recompiled
  the whole city in one frame (the stability plan's Phase 6.1).
  The trim (the owner's call, phones only; `docs/performance-plan.md`):
  trees are lighter near (a dodecahedron canopy, four-sided trunks, open
  five-sided cones) and two crossed flat cards far (`crossedCards()` in
  `world.ts`, the tile's far piece), and half the outskirts' trees (the
  belt and the woods, `scatterOutskirts()`'s `keep`) are left out; lamps
  are four-sided and open-ended; parked cars are always their far form
  (`initFarCars()`'s `parkedAlwaysFar`); every other idle person in The
  Trenches and downtown (the square, the market, the landmarks) is left
  out (`buildPeople()` in `life.ts`) and there are 15 walkers (`TIERS`).
  Phones also draw the big canvas textures (512 x 512 pixels or more: the
  atlases, the long signs) at half size, a quarter of the memory
  (`canvasTex()` in `kit.ts`; a draw function works in the numbers it
  asked for and never knows; a texture redrawn live in pixels afterwards
  must stay under that size, and goes through `liveTex()`). Phones draw the bloom at 3 of its 5 blur levels (`bloomMips` in
  `post.ts`: a softer glow, 4 fewer passes a frame); desktop draws all 5. Phones draw the ink outlines thinner (`thinInk` in
  `post.ts`: each line on one side of its edge only, one texel out, about half
  the width, its edges soft) and smooth the picture with FXAA last (`fxaa`,
  three's shader in its own chunk after the boot; phones draw no MSAA or
  SMAA); desktop's are as they are, but for a retina screen's (the
  stability plan's Phase 2, `docs/stability-plan.md`): the high tier at
  1.75x pixels and over draws no MSAA and smooths with SMAA
  (`antialias()` in `targets.ts`, DOM-free, `tests/targets.test.ts`). MSAA
  is the scene's own pass only: the composer's second buffer, which the
  ink, bloom and output passes draw full-screen quads through, has no MSAA
  and no depth (`post.ts`). What the render targets and shadow maps hold is
  counted in `?fps`, `?bench` and `__mem()` (`targetMemory()` in `perf.ts`).
- **Start-up stays light** (performance phase 2,
  `docs/performance-plan.md`):
  - Data that's the same for everyone is worked out when the site is
    built, not in the browser: `baked(key, make, pack?, unpack?)` in
    `baked.ts` returns what the build made (`scripts/bake.mjs`, run from
    `astro.config.mjs`, loads the modules in Node and records what each
    `make()` made; since the polish plan's Phase 4 the build writes it all
    to one hashed JSON file under `/_astro/`, `baked.<hash>.json`, and the
    page carries only its address, `__CITY_BAKED_URL__`: baked.ts awaits
    the fetch at its top level, so `ROUTES` and the rest read it as they
    load, the page starts the fetch beside the city's code (`__cityBakedP`,
    CityMap.astro), the site worker is handed the data with the chunk's
    address, and a stale file after a deploy reloads the page once, as a
    stale chunk does), or works it out with `make()` where there's none
    (the tests, the game server). Today:
    the traffic's routes (`routes.ts`, packed with `packRoutes()`: each route's points as millimetre steps in one string), the
    crowd's walk, jog and march cycles (`crowdclips.ts`, rounded to a ten-thousandth as they're recorded, `rounded()`) and The Trenches'
    amenities (`commons.ts`), the blocks' verges and the rolls, and since the
    start-up profile (`docs/performance-plan.md`) the metro's pillars and
    raised stretches (`metro.ts` `PILLARS`, `PLATEAUS`) and what's under the
    highway's deck (`viadress.ts` `UNDER`), and since the south's Phase 3e
    Aldwyn's Green's layouts: its terraces and ginnels (`southterraces.ts`, key
    `terraces`), the High Road's buildings (`highroad.ts`, `highroad`) and the
    council rows, corner shops and community centre (`council.ts`, `council`), and since the spawn plan's Phase 3a
    the south's closes, crescents and their footpaths (`south.ts` `GROWN`, key `south-grown`: about a second of a
    phone's start-up), and since Crestmont's second grounds pass which of the hills' 30-tile pieces are drawn on the
    fine grid (`terrain.ts` `FINE_PIECES`, key `hill-fine`: each piece's grass looked at every half tile) and its
    footpaths (`crestcover.ts`, key `crest-paths`: the slopes' and the gardens' paths, a search over every pair of mouths
    and gates) and its vineyards', groves' and meadows' places (`crestland.ts`, key `crest-land`), and Sunridge's lots
    (`sunridgelots.ts`, key `sun-lots`: about half a second as its chunk loaded), and since the south's 4e the
    underground's south line and its stations (`southline.ts`, `southline`: its bends and stations' laying out of the boot), and since the start's Phase 3b2 the estate's squares (`southsquares.ts`, `south-squares`), and since Crestmont's premium upgrade's Phase 4b the cable car's rope (`cablecar.ts`, `cable-supports`: its pylons' heights, raised till every span clears the ground and the hill houses' roofs, about 20 ms of the boot), and since Westlake Park's redesign (`docs/westlake-plan.md` Phase 1) the lake's outline (`westlake.ts` `LAKE_POLY`, key `lake`: its field of distances traced on a fine grid), and to make room in the boot, the park's open water, rocks, lamps and benches (`lake-core`, `park-rocks`, `park-lamps`, `park-benches`), its bridges and the loop over them (`park-route`), the lake's convex pieces and the grand terrace (`lake-parts`, `grand`), and its planting (`parktrees.ts`: `park-trees`, `park-shrubs`, `park-reeds`, `park-lilies`, rounded to the centimetre; the park's trees no longer planted at the boot but with its chunk) and the garden's benches, urns, people, the Mall's beds and the planters (`gardens.ts`: `garden-benches`, `garden-urns`, `garden-people`, `mall-beds`, `park-planters`) and the picnics (`parklife.ts`, `park-picnics`: the room for the band's two crowd acts, Phase 7); the park's trees, kerbs, edges, walls and parterres stay unbaked, since baked they'd weigh more than the code they'd save. Data only a switch needs is baked apart (`bakedApart(key, make)`, its key in bake.mjs `APART`): a hashed file of its own, `/_astro/<key>.<hash>.json` (astro.config.mjs, `__CITY_BAKED_APART__`), fetched only when asked for; the first, the new interchanges' traffic behind `?exits=new` (`exits-routes`: exitsbake.ts makes it in the bake, exitsroutes.ts fetches it), its maker in a module the city never imports so the generator stays out of the boot. A new module that bakes goes in `MODULES` in
    `bake.mjs` and in `tests/baked.test.ts`, which holds every key to
    exactly what `make()` makes. Baked data must be plain (numbers,
    strings, arrays, objects): anything with references packs and unpacks.
    Pass `BUILT ? undefined : make` (`BUILT` is the site's own build,
    `__CITY_BUILT__` in astro.config.mjs) and what only `make()` uses folds
    out of the browser's code (the route generator, the amenities' layout,
    the crowd's recorded cycles); the tests, the server and the bake run it.
  - Features load when they're used, each its own chunk (`import()`):
    the fight (`fight.ts` and the figures' clips, when the trainer's menu
    first opens: `loadFight()` in `walk.ts`; the menu itself, `fight-ui.ts`,
    the first time the trainer opens it, `lazyMenu()`; the City-view panel's
    record is `fight-records.ts`, at the boot), the animator with the motion
    capture and the on-foot extras (`onfoot.ts`: the emotes, the gaze, the
    vault and the moments' keyed poses, `momentposes.ts`, one chunk
    fetched when walking starts; until it's in an emote is skipped, the
    gaze still, nothing vaulted and a moment plays no pose; the hologram
    fetches the emotes on its own after the boot), the stage of the fitting room
    and the character screen (`stage.ts`), SMAA and the phones' FXAA (`post.ts`), the sound's synth
    (`sound.ts`, on the first tap of Sound: the boot holds `soundlazy.ts`, silent until it's in, which makes
    the audio context in the tap for `createSound(given)`), the fight
    demo, the benchmark (`?bench`, `bench.ts`), Drop 001's fitting room
    (`fitting.ts`, when its panel first opens: `loadFitting()` in index.ts)
    the world map (`worldmap.ts`, when it first opens: `loadMap()` in
    travel-ui.ts; `placeName()` is places.ts's), the taxis (`taxi.ts`, the
    first time one's called: `loadTaxis()` in index.ts), the metro's rides
    (`metro-ui.ts`, `loadMetroUI()`) and the card for both lines with the
    tube's rides (`tube-ui.ts`, `loadTubeUI()`; the tube's trains,
    `tube3d.ts`, `loadTube()`: the south plan's 4h moved the first two out
    of the boot to make room for it), the character screen (`charscreen.ts`,
    `loadChar()`, the first time it opens), the sound by district
    (`ambience.ts`, fetched after the boot: nothing's heard till Sound is on)
    and the gamepad's handling (`walkpad.ts`, the first time a connected pad's
    seen, walk.ts `pollPad`; the south plan's 6a), the gun store, the
    garage's and the hangar's menus (`gunshop.ts`, `garage-ui.ts`,
    `hangar-ui.ts`: each loads the first time its door or counter opens
    it, `lazyMenu()` in walk.ts; the saved car and aircraft are read by
    `loadCar()` in mycar.ts and `loadPlane()` in myplane.ts, in the boot)
    and the kart park's game
    (the clubhouse's menu and the race, `kartgame.ts`: `loadKarts()` in walk.ts,
    when Degen comes near the park or asks at the hut; idle stand-ins until
    then; the City-view panel's records are `kart-records.ts`, at the boot,
    and the cups the boot reads are `kart-cups.ts`, so the race's rules,
    `kart-sim.ts`, come with the race), flying's step (`flight-step.ts`, when you're near your aircraft or climb
    in, fly.ts `loadStep()`) and target practice's rules (`combat-sim.ts`, with combat.ts; the guns and the
    dummies the boot reads are `weapons.ts`: both moved out of the boot on 2026-11-22 to make room for the golf
    plan's Phase 5), the golf game (`golfgame.ts` with its rules, golfgame-sim.ts: walk.ts `loadGolf()`, the first
    Play golf at Knob Hill's door; the boot holds its hooks only), the economy's screens
    (`tycoon-ui.ts`: the business card's views, the market hall and the
    building panels' parts, the first time one opens; `tycoon-boot.ts`
    keeps the save, its tick, the Dorras readout, the missions and the
    card's shell in the boot, and `TycoonCore` is what they share) and
    target practice (`combat.ts` with `viewmodel.ts` and `stance.ts`, behind
    `combat-lazy.ts`, which walk.ts holds as `combat`: the same shape,
    fetched once the first frame is drawn since the targets stand in the
    city from the start; until then it answers from the save and replays
    what was set), and your car and your aircraft (`drive.ts`, `fly.ts`
    and what only they use, the boot's trim, 2026-11-22: 7.6 KB, the boot
    from 774.9 to 767.3; and the Fight Club's drawing, its own district
    since 2026-11-25, `fightclub.ts`, its pin and lamps left at the boot:
    2.9 KB, the boot from 774.8 to 771.9; and the garage's building, its
    own district since 2026-11-26, `garage3d.ts`, the stands, lamps and
    menu's views left at the boot in `garage.ts`, its far form asked for
    through lod.ts `FAR_LATER`: 0.9 KB, the boot from 772.4 to 771.5; and the
    kart park's buildings and stands, their own district since 2026-11-27,
    `kartpark-draw.ts`, drawn into the spot's group, the spot, screens'
    picture, cabinet, people, trees and lamps left at the boot in
    `kartpark3d.ts`: 4.7 KB, the boot from 772.5 to 767.8 (that district went with the old park, 2026-12-11:
    Riverside Raceway's buildings are in its grounds' chunk, `karts2`, `kart-park.md`); and the
    aircraft's models, `aircraft.ts`, asked for by airport.ts on the first
    frame, the flights' poses still worked out from the boot: 8.4 KB, the
    boot from 767.8 to 759.4; and the metro's drawing, `metro-draw.ts`, the
    viaduct, stations, train and sparks, fetched while the boot goes on and
    merged into the tiles with `tiled.add()` once they're made (its pieces
    the boot's own kind, never let go), its pools, `PLATFORM_Y` and the
    ride's handle left at the boot in `metro3d.ts`: 4.5 KB, the boot from
    760.2 to 755.7; and the guns' shapes, `guns.ts` with `gunshapes.ts`,
    behind character.ts `loadGuns()`, the Armoury's counter rifle and its
    soldiers built as they come in, 2026-12-02: 7.3 KB, the boot from 773.4
    to 766.1, and the game-server build's, which had gone over at 775.5,
    to 767.7; and the Night Market's drawing, its own district since
    2026-12-05, `nightmarket3d.ts`, its pools, crowd, pick boxes and spot
    left at the boot in index.ts, its stall's look handed over through
    nightmarket.ts `NIGHT_VIEW`: 2.6 KB, the boot from 774.98 to 772.39;
    and data only the chunks read, since 2026-12-26, split from the files the
    boot reads: the fountain show's jets (`stripjets.ts`), the kart grounds'
    sign atlas (`kartatlas.ts`), The Trenches' trash bags (`grittrash.ts`),
    Lark Row's shops (`larkrow.ts`) and Crestmont's planting (`crestbeds.ts`):
    2.3 KB, the boot from 773.2 to 770.9; and since 2026-12-27 the airport's
    landside beds and road signs (`airfieldbeds.ts`), Uptown's screens and
    neon blades (`streetscreens.ts`) and the port's ship stacks, coaster and
    tugs (`docksberths.ts`): 1.0 KB with the squares' maker folded away; and
    since 2026-12-31 Liberty Bridge's and Harbour Bridge's drawing
    (`landmarks-draw.ts`: `libertybridge.ts`, `harbour3d.ts`), fetched while the
    boot goes on like the metro's and drawn into their spots' groups once the
    tiles are made, their spots and pools left at the boot in `bridges.ts`,
    their far forms asked for through lod.ts `FAR_LATER` (so not in the
    boot's own queue: a far form made twice nests one in the other): 6.8 KB,
    the boot from 774.9 to 768.1; and the Armoury's (`armoury.ts`) in the
    same chunk, its spot left in `landmarks.ts`: it's by the opening view,
    so the chunk's asked for with the art and the reveal waits for it with
    the built textures (8 s at the most, as theirs is): 4.9 KB, the boot from
    768.2 to 763.3) behind `lazyFront()` (`lazyfront.ts`): the same
    shape, fetched once the first frame is drawn, answering from `idle`
    until then ("not driving, nothing near": every getter walk.ts reads has
    its stand-in there, since anything else comes back as a do-nothing
    function), everything the real one's once it's in; the hangar's
    preview, keep and cancel wait for it (`loaded()`). A dynamic import goes through `lazy(load, what)` in
    `lazy.ts` (walk.ts's `lazyMenu()` too): a failed fetch toasts
    "Couldn't load <what> · reload" once and the next call tries again. New
    features that aren't needed until they're used come the same way. three.js is a chunk of its own (`manualChunks` in
    `astro.config.mjs`), so a deploy that doesn't change it leaves it
    cached.
  - **What the multiplayer adds to the boot** (the game-server build, the Worker's): a module the multiplayer's chunk
    imports that the boot imports too is split by the bundler into a file of its own, with everything either side
    uses of it, so the game-server build's boot runs a little over the site's. Kept small (2026-12-03: 1.1 KB, its
    boot 769.3 to 768.2, the site's 767.6 as it was): the emotes and phrases are `net/chat.ts`, the multiplayer's
    only; remoteveh.ts writes the bike's gravity out (bike-sim.ts `G`) and walk.ts the vehicle's facing (protocol.ts
    `vehFace()`) rather than import them. What's left (about 0.9 KB) is the online switch's own code in index.ts and
    the weapons' file. Before the multiplayer's chunk imports a module the boot holds, measure both builds.
  - **What waking up waits for is begun behind the title screen** (docs/spawn-plan.md 3b1): once the city's up and while
    the title still covers it, index.ts `makeReady()` loads his house's chunk (his flat's block if he wakes there) and
    the waking scene's parts, and points the sites' building and the districts' loading at his street (`aheadAt`), not
    at the City view behind the title. spawn.ts `wakesAt()` is the one rule for where he wakes, there and at the press.
    Meanwhile the hidden City view is drawn every `COVERED_AHEAD` (5 s), and what the room doesn't need goes through
    `late()`: it starts once his house is in. A new thing fetched once the city's up goes there too.
    The loading line while he waits (streetline.ts, its rules streetwait.ts) is fetched as he wakes, out of the boot.
    A district asked for while it's coming in gives the same promise (districts.ts `load()`), so `wake()` waits for it.
  - A service worker (`public/sw.js`, registered in `Base.astro` in the
    built site only) keeps the files in `/_astro/` (named by their contents)
    on the device for return visits; pages always come from the network.
    `.htaccess` keeps `sw.js` itself uncached.
  - Shaders are compiled for where the city draws, the post chain's
    linear target (`compileFor()` in `index.ts`: at the boot, with
    `compileAsync`, each site as it's built and each place's far form as
    it's made). `renderer.compile()` with the screen as the target makes
    sRGB programs no frame uses, and the real ones then compile the first
    time they're drawn (a hitch): never call it bare.
  - **Textures made at build time** (performance phase 4): every canvas
    texture the boot paints (`canvasTex()` in `kit.ts`) is painted once by
    `scripts/bake-textures.mjs` (`npm run bake:textures` after a build;
    the "Build site" Action runs it, on `ubuntu-24.04`: pinned, since
    Playwright 1.56 has no Chromium for `ubuntu-latest`'s 26.04, and
    without one the bake is skipped and the budget fails; locally,
    `CHROMIUM_PATH` points it at a browser) in a headless Chromium with
    `?bake-textures`, for phones (`low`) and everyone else (`full`), twice
    each (a fresh save at noon, a well-used one at midnight): only what
    both runs painted the same is kept, so a key (`texKey()`: what draws
    it, its size, how many like it came before) stands for one picture.
    What the boot painted counts (index.ts calls `bootTexturesPainted()`
    (kit.ts) as the loader goes: `__texBakeBoot`), and since the stability
    plan's Phase 4.3 what every district paints as it loads: in bake mode
    the districts don't load during the boot, then load one after another
    (`inTurn()` in `districts.ts`), in the list's order on the noon run and
    the reverse on the midnight one (`?bake-textures=reverse`), so a key that
    depends on the order the districts arrive in comes out different and
    isn't kept; a run where a district wouldn't load is tried once more.
    What a district's sites paint as they're built later is left out (how
    many are built by then varies run to run: 2026-11, two extra kept on one
    run tipped `texLow` over its budget); the bake logs any it left out. A
    texture a site's builder paints is counted within the site
    (`texscope.ts`, `inTexScope()` from `site()` in `tilework.ts`), so its
    key doesn't depend on which sites were built first.
    Each is GPU-compressed (KTX2: Basis ETC1S, UASTC where ETC1S loses
    too much), written to `_astro/tex/` and listed in the page
    (`#city-tex`); `loadBuiltTextures()` loads them with three's
    transcoder (`_astro/basis-<three's version>/`) and the boot waits for
    them (up to 8 s, then they come in as they arrive). The bake waits for
    the web fonts; if it can't run it warns and the site paints them as
    before. A texture drawn from the save or changed while the city runs
    (units, lots, corner shops, the garage's car, karts, guns, the
    first-person hands, the stage, the LED wall, a sign with `live: true`
    in `neonSign()` / `facade()`) uses `liveTex()`: always painted, never
    baked. A drawing that changes means a new bake (every build makes
    one). `?textures=0` paints them all in the browser, to compare.
    The `?fps` panel and the benchmark's card say where they came from
    (`texsource.ts`: how many from the build, by GPU format, and how many
    painted, ⚠ when the page has no list); a page with no list on graphics
    built into the processor paints its big ones half size (kit.ts
    `paintsHalf()`). The live site gets the list from the Action's
    `deploy` branch (docs/stability-plan.md, "The live site's textures").
  - **Sites built off the main thread** (performance phase 4,
    `sitework.ts`): a worker imports the city's own chunk, registers the
    same sites the boot does (The Trenches' builders, every tile's trees
    and lamps from the main thread's `placed()`) and builds them as
    they're asked for (`IN_FLIGHT` at a time, nearest first, from
    `works.step()` in `tilework.ts`), sending each mesh's arrays and its
    material's name; the main thread joins them with its own material of
    that name (`siteMat()` / `siteMatOf()` in `kit.ts`: every material a
    site draws with needs one, the Batches' shared ones have theirs). A
    site whose material has no name, and anything wanted at once (the
    boot, `want()`, `wantView()`, near pieces built again) is built on
    the main thread. The worker closes once every site is built.
    `?worker=0` turns it off. A new district's builders go in
    `serveSites()` too.
  - **Budgets** (`scripts/budget.mjs`, `npm run budget` after a build; the
    "Build site" Action runs it): the homepage's HTML, the page's own
    script, the 3D city's boot code (its chunk and what it imports
    straight away), the biggest lazy chunk and the CSS, gzipped, each
    under a fixed size. Raise one only on purpose, never to get a build
    through. The wallet's log-in library (`@walletconnect`, only in the
    Worker's build with a game server, loaded when someone connects a
    wallet) has its own row, `walletJs` (120 KB, the owner's call, 2026-11:
    its core alone is 112 KB, which held the Worker's build red at
    `lazyJs`): astro.config.mjs names its chunks `wallet-*` (a chunk made
    of nothing but packages other than three.js's, Astro's and Vite's;
    every other chunk keeps Astro's own name), and `lazyJs` counts the
    rest. The baked data's file is an information row (`baked`); on CI
    (`process.env.CI`) a build without the texture sets made at build time
    is red (`texLow`, `texFull`: the bake didn't run or failed).
- One render loop only: always (re)start it with `loop()` in `index.ts`,
  which cancels any frame already queued. A hidden tab holds its queued frame
  back, so a bare `requestAnimationFrame(frame)` on return stacks a second
  loop (each tab switch another) and the frame rate sinks. 120/144 Hz screens
  draw every other refresh (steady 60-72fps), and nothing is drawn while the
  city is scrolled out of view.
- **Draw calls are the budget.** Build static geometry through a `Batch`
  (`kit.ts`): plain `toon()` colours (no options) and `neon()` fold into
  shared materials with the colour per vertex (`sharedFor()`), so a Batch's
  plain colours are one draw and its steady neon another (each vertex
  carries its day and night brightness in a `lit` attribute the shared
  neon's shader mixes by the time of day; only flickering neon is a draw
  per brightness). Never change a
  plain `toon()` or `neon()` material's colour at runtime (give anything that
  changes colour its own material, or instance it with `setColorAt`). Many
  copies of one thing are instanced (trees, lamps, traffic lights, birds,
  crowds, cars). A moving thing merges its fixed parts (`mergeMeshes()`).
  A box with side and top materials is `sidesBox()` (two draws, not six).
  Signs that come in sets share one canvas atlas, a row each, and merge
  into one mesh (the market's canopies and boards, `atlas()` /
  `rowPlane()` in `market.ts`; the Emporium's LED wall is one mesh with one
  occluder).
  Flat things are flat: the lane markings are two-triangle planes, tree
  trunks open-ended (triangles count too). `tileBatch()` files each
  triangle under the tile its middle is in, so nothing fixed may have a
  triangle much longer than a tile (it would go with that tile when it's
  out of view): world.ts draws a block bigger than a tile a piece per tile
  (`tiled()`, `tiledSlab()`: the lot as its top, the sidewalk a `ring()`
  laid on it), and long things go in stretches.
  `consolidate()` merges each landmark's Batch meshes per material after the
  city is built (not for the units and lots, which rebuild theirs).
  Everything else fixed (the Batches built straight onto the scene, and the
  airport's and kart park's) is merged **per tile** by `tileBatch()`
  (`tilebatch.ts`, growth plan Phase 1): each material's triangles split by
  the tile (`tiles.ts`, `TILE` 30) their middle is in, each tile's share one
  piece of a `BatchedMesh`, so it's still one draw per material but only
  the pieces in view are drawn (and in the shadow map only those in the
  sun's shadow box). Fixed things spread over the map go through a Batch
  too, not an InstancedMesh: `Batch.instances()` (the trees, lamps and road
  markings), so they're split by tile with the rest. Moving instanced
  things (crowds, traffic) draw only what's in view and put what's in the
  sun's shadow box first, so the shadow map draws only those
  (`CROWD_VIEW.shadow`, `onBeforeShadow` / `onBeforeRender` set each
  mesh's count per pass). The shadow map is drawn once a frame (`post.ts`),
  however many passes render the scene, and the ink outlines' normal and
  depth pre-pass only reaches as far as the outlines do (its own camera's
  far plane at the ink's `fadeFar`), so the far city is drawn once, not
  twice. A place's hover ring isn't drawn while it's faded out. Measure
  with `?fps` and `?bench` before and after. A tick that moves a
  landmark's parts every frame asks `nearGate()` (`nearby.ts`) first: it
  draws only while the camera is within about 200 of it (a margin's
  hysteresis), the clock-driven state behind it running on so it's right
  the moment it comes back; the metro's cars are placed twice a second
  when the train is far; the kart park's fans bob only near the park (the loop's speed card,
  2026-11-30). The ticks left ungated are a texture's offset or one turn a frame, or things seen across the city
  (the monorail, the cable car, the Sky Wheel).
- **Shadows are near only** (the owner's call; `shadows.ts`, DOM-free,
  tested in `tests/shadows.test.ts`): drawn only while walking or driving
  (`sky.setShadows()`: not in the City view, not up in an aircraft), easing
  in and out, the shadow box (`SHADOW.reach`) ahead of the camera
  (`shadowCentre()`) and the shadows fading out well inside it
  (`fade0` to `fade1`, round the same centre in every lit material's shader:
  `SHADOW_GLSL`, patched into three's chunks by `patchShadowChunks()` before
  anything compiles), so the box's edge never shows; nothing is sampled
  past the fade. Two maps (`sky.ts`): the sun's holds the city's fixed
  shadows and is drawn again only when it's due (`staticDue()`: the centre
  moved `move`, the sun turned `turn`, `refresh` seconds, or something new
  was built: `invalidateShadows()`), with everything that moves hidden from
  it; a second light (black, lighting nothing, light 1) holds what moves,
  drawn every frame from only those (`drawShadows()`, called by post.ts's
  shadow hook). What moves is `isMoving()` in kit.ts: skinned figures,
  instanced meshes whose instances move (`DynamicDrawUsage`), anything
  with `userData.keep`, and what's tagged `moving()` (your car, karts, the
  far cars, boats, the blimp, the drones, the dummies' cards, the
  Armoury's barrier); a new thing that moves and casts gets tagged. A
  Batch's near-only details cast no shadows (`build()`'s `details`: the
  street lamps keep theirs). The medium tier's maps are 768 with a softer
  filter (`shadowRadius`); phones draw none. Both maps are made (cleared)
  before anything samples them, even in the City view.
- **Near and far** (growth plan Phase 2): past the tier's `far` (`TIERS`:
  120 high, 110 medium, 90 low) from the camera, things are drawn in a far
  form; `isNear()` in `tiles.ts` decides, with a margin so nothing flickers
  on the line. On phones the open views (the village, the Docks, Crestmont
  looking back at the city) draw about 400 to 530 (2026-11-21, the true
  count), about half of it far: what `docs/phone-far-plan.md` (closed
  2026-11-21; `__draws()` and `?made` under ?fps, drawrows.ts) brought down
  and what's left (mostly landmarks' kept parts and things hidden behind
  the nearest buildings).
  - On a tier with no shadows (the phones'), the tile batches don't split a
    material by whether its pieces cast (`TILE_SHADOWS` in `tilebatch.ts`,
    set from the tier in `index.ts`): they did, drawing many materials twice,
    335 draws over the bench's views (exits 8c, tested in
    `tests/tilebatch.test.ts`).
  - A site can draw a far form of its own in the shared paint, its detail
    near only (`b.detail(draw, 'near')`, then `b.detail(far, 'far')`): the
    tile batch shows one or the other by tile. Starlight Mall's buildings do
    (`mall3d.ts`, exits 8c; `docs/guide/mall.md`), as the golf course's and
    the world's grass do.
  - A Batch's details are near only (`Batch.lod`, `Batch.detail()`; Lod
    'all' / 'near' / 'far'): `tileBatch()` keeps each tile's near and far
    pieces apart and swaps them together (`tiled.update()`). The infill's
    walls, roof slabs, signs, the diner's neon and the offices' crowns are
    drawn at every distance (`k.all()` in `infill.ts`), everything else on
    a building is near only, and so are the alleys', lanes' and parks'
    dressing, benches, bollards, the promenade's posts and the lamps (their
    halos stay). New fine detail on a building goes in near only.
  - Small signs, murals, posters and painted marks are near only wherever
    they're added (`NEAR_ONLY` in `kit.ts`, by the material's site key:
    `Batch.file()` files them at 'near' even in an 'all' batch; exits 8c),
    so the infill's `sign-atlas` is no longer drawn at every distance. Kept
    at every distance as landmarks: City Hall's frieze and banner, the
    civic courts' and police's signs, the plaza's falls, ribbon and gold,
    Uptown's ticker, screens, tower and wheel signs, the airport's signs and
    glass, and the Docks' lit sign. A new small sign's key goes on the list.
  - Each place (every spot's group, the garage, the market) has a far form
    (`farForm()` in `lod.ts`): everything in it flattened into one mesh
    coloured per vertex with a glow per vertex for lit windows and neon
    (`farFormMaterial()`, by day and at night), triangles under `TINY` left
    out; big textured surfaces (facades) keep their textures, merged per
    material. What must stay as it is (the hologram, the LED wall, the
    equalizer, beams and glows, glass, Liberty's flames, the garage's
    turntable with your car, anything moving: `keeps()`, or
    `userData.keep` on a part) is drawn at every distance. The near parts
    move into a `<name>-near` group, so code that shows or hides a part
    still can. `addLod()` / `addLodSwitch()` swap them (`updateLods()`
    from `index.ts`). They're made after the first frame, a place at a
    time in spare moments (`farQueue` in `index.ts`); until then a place
    stays near. A far form's colours take each texture's average: a
    texture made at build time carries it (`userData.average`); one the
    city painted is averaged on the GPU first and read back without the
    page waiting (`primeAverages()` in `lod.ts`: a 32 x 32 grid of samples,
    weighted by cover, a texel each, `readRenderTargetPixelsAsync()`), as
    reading the canvas back (`average()`, still there for anything missed)
    stalled the page till the GPU had done all it was given: measured
    headless with no textures baked (2026-11-16), 22 textures' averages
    took 23.7 s of the page's time read from their canvases and 3.1 s
    averaged on the GPU (most of it each texture's first upload). Once a place's far form has shown `FREE_AFTER` (15 s), its
    near form's geometries are freed on the GPU (`release()` on its switch,
    `geometry.dispose()`: the arrays stay, three uploads them again as
    they're next drawn; the stability plan's Phase 3, item 6); `?fps` says
    how many and how much (`freedNear()`). Code that changes a near part's
    geometry while it's far needs nothing special: it's uploaded when drawn.
  - On phones each aircraft past `far` is drawn in one piece
    (`farGeometry()` in `aircraft.ts`: body, livery, nav lights and beacon,
    the control surfaces at rest and the blades; no gear or titles), a
    fleet's far ones one instanced mesh with their livery colours
    (`aircraft-far`: the livery's colour only where `accent` is, the
    lights' glow following the night), each aircraft swapped by its own
    distance from the camera (`aircraftNear()`, by `LOD_EYE`, which
    `updateLods()` keeps), and a fleet's near parts drawn only while one's
    near (`docs/phone-far-plan.md` Phase 2). Desktops draw them as before.
    The switch follows the camera, not the fleet's owner: each fleet is on
    `EYE_WATCHERS` (`lod.ts`), which `updateLods()` asks every frame, and it
    updates itself again where it stands when an aircraft should swap or
    its far piece has come. Until exits 8c a fleet updated only on its
    owner's tick, which reduced motion stops and a far-off air base gates,
    so every fleet kept all its near parts drawn from anywhere: 7 to 11
    draws a fleet, nine fleets (tested in `tests/aircraftfar.test.ts`).
  - Phones' far city (`FAR_PHONE` in `lod.ts`, set in `index.ts` on the low
    tier; `docs/phone-far-plan.md`): the aircraft above; each place's far
    form in one piece, its facades flattened to their texture's average
    colour too (desktops keep them textured); cut-out signs (`occlude()`
    lists them, `OCCLUDED`) smaller than `SIGN_FAR` (1.5 tiles², as small
    as the far forms leave out) and whatever's given to `hideFar()` not
    drawn past `far`, taken off every layer (`layers.mask` 0, the old mask
    kept in `userData.farMask`) so code showing or hiding them still can,
    their places worked out every couple of seconds (the target range's
    dummies and drones, combat.ts, and the river boats' lamps and wakes,
    life.ts, are given to it); the places' kept
    see-through glows not drawn while they're clear (`material.visible`
    follows `opacity`: a floodlight's glow by day); and the swing bridge,
    a district of its own, makes its far form as it's built (its span
    kept). A district loaded later that wants a far form on phones calls
    `farForm()` itself: the boot's queue (`farQueue`) only takes what's
    there at the boot.
  - Cars far away (parked and traffic) are their model's far form
    (`farCarGeometry()` in `cars.ts`: the body and cabin outlines
    extruded, block wheels, about a hundred triangles), all in one
    `BatchedMesh` (`initFarCars()`, `theFarCars()`, growing when a
    district's parked cars fill it), one draw for every far car; a parked lot swaps whole, a car in traffic by its own
    distance. On phones parked cars are always far (the trim).
- **Building as you go** (growth plan Phase 3): the fixed city outside
  the places is made of sites (`site(id, rect, build)` in `tilework.ts`):
  a function that draws a piece of the city from data into Batches only
  (no ticks, crowds, solids or pools of light; those stay with the boot),
  the same every time it runs. Today they're each tile's trees and lamps
  (`world.ts`), the airport's grounds (`airportgrounds3d.ts`, loaded as you approach) and the
  kart park's grounds and circuit (`kartgrounds2-3d.ts`); new districts and
  building kits come as sites.
  - The boot builds only the sites in the home view's and the intro's
    tiles (`bootSites()` in `tileplan.ts`) and merges them with the rest
    (`tileBatch()`); the others wait and `works.step()` builds them a
    share of the time since the last frame (15%, 2-3 ms at 60fps, up to
    10 ms on a slow phone: its CPU is free while the GPU draws), and the
    frames that draw nothing build too (`spare()` in `index.ts`: a phone
    resting at 30fps, a fast screen's in-between frames). The start menu
    covers the city completely, so behind it the city is drawn only once
    a second and each frame builds for 24 ms. Nearest first: in the City
    view nearest what it looks at (`look`, `CROWD_VIEW.focus`), walking
    round Degen, and ahead of the camera when it moves fast (`focusOf()`,
    `LOOK_AHEAD`). What's built later joins the same batched meshes
    (`TileBatches.add()`; a mesh grows when it's full: `ROOM`, a quarter over what it holds, but at most `ROOM_MAX`, 4 MiB, over, so a big one grows a step at a time rather than a quarter of itself at once; `roomFor()`, docs/military-plan.md).
  - Places ask first: `flyTo()` (every panel's fly-in), walking in
    (`startWalking()`) and the intro (`works.wantView()`) build what's
    waiting where they're going, so nothing pops in on screen.
  - A tile far away (past `far` + `KEEP_LEAD`) lets its sites' near pieces
    in the shared materials go when what's held passes the tier's
    `nearBudget` (`TIERS`: 64, 48, 32 MB, high's and medium's lowered from
    96 and 64 in the stability plan's Phase 3a; `?budget=MB` in the address
    overrides it, for testing), furthest first (`toRelease()`); it's drawn
    far until the site runs again and puts them back, before it's near
    (`toRebuild()`, `REBUILD_LEAD`), a tile at a time, nearest first: the
    first now, up to `REBUILD_AT_ONCE` (4) in the frame's time, the rest
    the frames after (tilework.ts `step()`; four at once took 270-350 ms
    of one frame on memcheck's phone, coming to `south-rampart` and
    `crest-drive`: 204 and 119 ms since, 2026-11-23). The room they took is reused
    (`BatchedMesh.optimize()`) before a mesh grows. The places, the
    landmarks and downtown's monolithic builders are built at the boot and
    never let go.
  - The rules are DOM-free in `tileplan.ts` (tested in
    `tests/tileplan.test.ts`); the tile pieces and the scheduler are
    tested too (`tests/tilebatch.test.ts`, `tests/tilework.test.ts`).
- **Building kits** (growth plan Phase 4): what a new district is built
  from, as data, so a district is a few lines, not hand-placed buildings.
  - `kits.ts` (DOM-free): the kits (`KitId`): the downtown six
    (brownstone, shop, diner, loft, office, hotel), the terrace and the
    warehouse (rows), the house (in its yard), and one to a block: the
    factory, the school, the mall, the stadium stand and the crane;
    `KIT_SPEC` (widths, floors, front strip), `heightOf()`, `bigParts()`,
    `lotFrame()`, `lotSolids()`; nothing taller than `KIT_TALLEST` (11.2,
    under the Emporium).
  - `recipes.ts` (DOM-free, seeded): `RECIPES` (midtown, mainstreet,
    terraces, suburb, warehouses, rowhouses (The Trenches' brownstones
    and corner shops), and factory / school / mall / stadium /
    works, one big kit each) and `layBlock()`: a row along every straight
    side of a block's outline (the land inside its sidewalk), downtown's
    way (widths in the kit's range, a few set back, alleys with bollards,
    corners to the longer side, slanted sides left as they are), houses
    with yards between, or the big kit filling the inside. Each building
    comes with its footprints, so the collisions come from the same
    recipe. `layDistrict()` lays a district block by block.
  - `kits3d.ts` draws them: the downtown six through infill.ts
    (`infillBuilding()`, its helpers exported), the rest here, all from
    the wall atlas, the sign atlas and the shared materials; walls, roofs,
    signs and lit trims at every distance, details near only, phones
    leaving out the finest. Signs are fixed copy from `SIGNS` (the kits
    added `school`, `mall`, `stadium`; their blades are left out).
    Nothing drawn in a site goes into the city's own lists (a rooftop
    garden's trees are drawn in the site's own Batch, `IN_SITE`).
  - The test district that proved the kits (`?district=test`) was retired
    in Phase 9 (the owner's call: The Trenches took its land); the recipes'
    test lays its 20-block grid as a fixture instead. A district laid by
    recipes joins every grid through `addSolids()` (`solids.ts`,
    `BoxGrid.add()`), its blocks go in the street plan (so walking's slabs
    have them), and the outskirts' trees keep off it (its land in `KEEPS`,
    `landuse.ts`).
  - Tested in `tests/recipes.test.ts`.
- **Vertices are packed** as they join a batched mesh (`compact()` in
  `tilebatch.ts`; `docs/performance-plan.md`, phones' geometry memory):
  normals as signed bytes and the shared paint's colours (all 0 to 1,
  `userData.paint`) as 16-bit shares, both `normalized`, 29 bytes a vertex
  where there were 44. A new shared material whose colours stay 0 to 1 can
  be marked `paint` too; one whose colours pass 1 must not be.
  `window.__mem()` under `?fps` says where the geometry memory is;
  `textureRows` in it, where the texture memory is (`textureRows()` in
  `texrows.ts`, its own chunk, loaded only under `?fps` and `?bench`, so it's
  null for a moment at first: under them a painted texture is named after the
  start of what drew it, `named()` in `kit.ts`), and `gl`, what three holds
  on the GPU (a count above the scene's that keeps growing is a leak).
  The uv is left out where nothing reads it (`dropsUv()` in
  `tilebatch.ts`, the stability plan's Phase 3b): the shared materials
  have no texture, and only the paint's trees' sway reads the uv
  (`injectWind()`), so the shared materials' pieces carry none, but the
  paint's while its trees sway (`UV.sway`: every tier but phones'). 21
  bytes a vertex there. A shared material that comes to read its uv must
  be kept out of `dropsUv()`.
- **Past the haze, far tiles go altogether** (the owner's pick: only on the
  ground, only what the haze already hides; `docs/performance-plan.md`,
  phones' geometry memory step 2; every tier since the stability plan's
  Phase 3a, `docs/stability-plan.md`, where it was phones only). On every
  tier, while walking, driving or riding (not the City view, which keeps
  everything, the owner's call; not up in an aircraft), `hazeHorizon()` (`tileplan.ts`) turns the scene's fog into the
  distance past which under a hundredth of anything is left. A tile
  `HORIZON_OUT` past it lets go of everything its sites drew in the shared
  materials, at every level (`toVanish()`, `TileBatches.vanish()`), sites
  still waiting out there wait on, and the meshes are made smaller once
  enough has gone (`trim()`). A tile coming within `HORIZON_BACK` of it gets
  its always-drawn and far pieces back (`toReturn()`, `regain()` in
  `tilework.ts`: its sites run again), its near pieces when it's close, as
  before; back in the City view every one returns, nearest first. `want()`
  and `wantView()` bring back what they need at once. The haze keeps its full
  thickness on the ground (`sky.update()`'s `ground`: only the City view
  thins it), so the horizon is the same wherever you walk. `?horizon=N` forces a
  distance on any tier while walking, `?horizon=0` turns it off. Tested in
  `tests/tileplan.test.ts` and `tests/tilebatch.test.ts`.
- `?fps` in the address (`.city-stats`, built in
  `index.ts`, its text by `readout.ts`, a chunk of its own loaded only with
  `?fps` and `?bench`): fps, slowest frame, draw calls and triangles per frame, the
  shadow map's share (`post.shadowStat`), geometry and texture memory
  (`sceneMemory()` in `perf.ts`, its own chunk since 2026-11-21, loaded only
  with the readout, `?bench` and `__mem()`, which reads null until it's in), how many tile pieces were drawn and
  tiles are near, how many far forms are showing, how long the boot took (art, build and its own work less the waits, tiles, shaders), the sites built (at the boot, after, the slowest, waiting) and the near forms held against the budget, quality tier, pixel ratio and any
  quality stepped down. Use it on
  real devices before and after changes; it's invisible without the
  parameter.
- **Memory ceilings** (`docs/stability-plan.md`, Phase 5; the owner's
  picks): `MEMORY_CEILINGS` in `targets.ts` (MiB). `npm run memcheck`
  (after a build and `npm run bake:textures`; `scripts/memcheck.mjs`, about
  15 minutes, up to 75 allowed) builds the whole city on a headless
  phone under `?bench` and holds its geometry, textures and render targets
  to the phone's, and the benchmark's slowest CPU frames to
  `HITCH_CEILINGS` (the stability plan's 6.3); `npm run
  memcheck -- soak` adds the leak check (`SOAK_MIN`, 20: half the City
  view, half walking). The "Memory" Action runs it by hand only. The
  desktop's render targets are held by a formula (`pictureTargets()`,
  `pictureBytes()` in `targets.ts`, `tests/targets.test.ts`), which
  memcheck holds to what the phone measures: **a change to the targets
  post.ts or sky.ts make goes in `pictureTargets()` too.** Lower a ceiling
  when a change cuts it; raise one only on purpose.
- `?bench` runs the benchmark (`bench.ts`, growth plan Phase 0): straight
  into the 3D city's City view (the fly-in, never the wake-up at home: on
  foot, sites past the haze wait unbuilt and it never begins; `?shots` the
  same, `enter(false, true)` in `CityMap.astro`), clear day (`?bench=night` for night), quality held, the
  same views (`BENCH_VIEWS`: home, a downtown street, the square, the Build
  overview, the airport, the kart park, a junction on the ring highway,
  The Trenches round The Block, Degen's home in the Ends, the Neon Mile from over its boulevard and down it,
  where the edge was before Phase 6, the far edge (from `EXT`), and since the
  polish plan's Phase 10 Uptown North, the mall, Harbour Bridge, Sunridge,
  Southfield and Lot 9 (`BLEND_VIEWS` has the same six for the shots), and since the suburb plan's Phase 6 Sunridge's
  street, a cul-de-sac and the back yards' pools (`sun-street`, `sun-court`, `sun-pools`)) measured for a few
  seconds each, once every site is built (it builds faster while it
  waits: since 2026-12-13 it draws the city only every `BENCH_WAIT_DRAW`
  seconds then and gives each frame 40 ms of building, as the start menu's
  cover does; on a software renderer the wait had run past an hour, and
  now the whole headless run takes about nine minutes), then a 48 s camera route through them (all but the view from high over every district). Results (fps,
  average / 95th-percentile / slowest frame, CPU ms, the slowest frame's CPU
  and where it went (`worstCpu`, `worstParts`: index.ts's `part()` marks
  the sky, building, tiles, far forms, ticks and rendering; the stability
  plan's 6.3, which `npm run memcheck` holds to `HITCH_CEILINGS` in
  `targets.ts`: 250 ms a view on its headless phone), draws and triangles,
  the shadow map's, memory, boot) go in a card on the page, the console and
  `window.__bench`; the card's **Copy results** button copies them with the
  device (its user agent and screen), so a real phone's numbers can be
  pasted back. Run it before and after anything that could make the
  city heavier, on a phone and a laptop.
- **Measured, the south's lift** (2026-11-15, headless, the medium tier at 1280 x 800, the City view): Phase 1c's
  lift (kit.ts `liftOnto()`) split and unshared every batch that so much as reached into the south's rect, the city's
  ground among them: the boot went from 6.6 s to 19.0 s (its own work 3.3 to 14.3 s) and geometry from 262 to 546 MB.
  Now only the faces over the rect are split (the rest kept whole and shared), and southground.ts and south.ts skip
  the outline tests (Lot 9's fence, the brook, the churchyard, the rec ground) for points well clear of their boxes,
  which gives the same numbers. Measured after the lift's fix the same way: the boot 8.8 s (its work 4.7 s),
  geometry 265 MB, triangles back to 0.39M in the City view (from 0.49M).
  Since 2026-12-02 the split faces' shared corners are filed by position as number keys (x, then y, then z) rather
  than an "x,y,z" string: the same corners shared, the lift's work about 40% less.
- **The south's layout as the city loads** (2026-11-16): `?bench` across every view, against the build before
  Phase 1c, found draws, triangles and memory back in line (the south's new blocks add up to 9% triangles in the views
  that see them), and the boot's work about 1.9 s longer, half of it the south's street web laid out at load. Its
  hot tests now skip the far: `zoneAt()` tests Lot 9's fence only within its box, each footpath laid has its box
  for the closes' and crescents' clearance tests, and the brook's distance is `brookDist` (south.ts), a
  `nearLine()` (streetfaces.ts) with the brook's stretches bucketed by cell: exactly `distTo` within 14, which is all
  that's asked of it (`keptOff()`, the bridges, the valley in southground.ts). The same streets, blocks and heights
  to the bit; about 1 s less of the main thread's time at load, the boot about 0.5 s shorter measured headless.
- **The council rows out of the boot** (2026-11-18): the boot's code had reached 741.3 KB of 750 after Phase 3d;
  council.ts (the council rows, bungalows and allotments) was in it only for its solids and its rect. Now only the
  estate's chunk imports it (the village's until 2026-12-07) (its solids join there through `addSolids()`, its rect fixed as `COUNCIL_LAND` in
  south.ts): the boot's code 738.6 KB. Laying it out had run as the page's modules loaded, **before the boot's own
  clock starts**, so the `?fps` boot line never showed it: from opening the page to the boot line, headless, the
  phone tier 12.6 to 10.3 s and desktop 13.6 to 11.4 s. A module's top-level work is the page's load time too:
  measure from the page's start (`performance.now()` at the boot line), not only the boot line.
- **What runs as the page loads** (2026-11-18): a CPU profile from the page's start, adding up the time under each
  chunk's top-level code, found about 1.8 s of it on desktop, before the boot's clock: the south's street web (south.ts,
  its `Near` now keyed by number), Endswood's land grid (endswood.ts `CELLS`: each block's rows now crossed once,
  streetfaces.ts `rowCrossings()` / `insideRow()`, exactly `inside()`, tested) and Aldwyn's Green's back alleys
  (southterraces.ts `ALLEYS`: every house against every other, now only those whose box it reaches). The same output to
  the bit; about 0.35 s less, from opening the page to the boot line 9.45 to 9.14 s (phone tier) and 10.67 to 10.25 s
  (desktop), headless. What was left at the top then: the street web's layout itself (about 0.4 s; since baked,
  `south-grown`, above), the viaduct's dressing and the solids.
- `tests/snapshot.test.ts` holds every place, door, pad, lot, spawn,
  landmark, downtown building and street where it stands
  (`tests/fixtures/layout.json`; a street's end at the world's edge is
  `'edge'`). Nothing that exists moves; only when the owner moves something
  on purpose, rewrite it with `UPDATE_SNAPSHOT=1 npm test -- snapshot`.

- **Districts loaded as you approach** (performance phase 4, item 10):
  a district's drawing is a module of its own (`LAZY_DISTRICTS` in
  `districts.ts`: an id, its land and `load()`, a dynamic import), a chunk
  the boot never downloads. `createDistricts()` loads it when what the
  camera looks at (or Degen, walking) comes within the tier's `far` and
  `LEAD` of its land; its `register({ low, scene, tick })` registers its
  sites (and, given the scene and the city's tick, anything the main thread
  draws itself, moving things too), the site
  worker loads the same module from its `SELF` (`import.meta.url`) and
  registers them there (`SiteWorker.load()`), and then `works.adopt()`
  queues them. Everything else about a district (its blocks and streets
  in the street plan, its solids, where its trees and lamps stand, its
  places) is DOM-free data in the boot, so nothing waits on the chunk.
  `?bench` loads every district before it starts. A new district comes
  the same way. Since 2026-12-05 (`docs/boot-room-plan.md`) The Trenches' sites are one too (`trenches`,
  `trenchsites3d.ts`: the towers, rows, commons, grit and street walls), what their builders placed besides (trees,
  lamps, parked cars, people) left at the boot in `trenchplaced.ts`: 20.7 KB, the boot from 775.0 to 754.3 (the
  game-server build's 755.3). Since 2026-12-06 (its Phase 2) the riverside's and the waterfront's too (`riverside`,
  `riversidesites3d.ts`: the Wharf, the Refinery, Harbor Stores, the service yards, the boardwalk and the old docks),
  the pieces the boot still draws with moved first to `riversidekit.ts`, the yards' pools and vans and the boardwalk's
  lamps and trees left at the boot in `riversideplaced.ts`: 4.8 KB more, the boot 752.4 to 747.6 (the game-server
  build's 748.2).
  Since 2026-12-07 (`docs/village-split-plan.md`) the council estate is one of its own (`council`, `council3d.ts`: the
  semis, the bungalows, their gardens, the corner shops, the community centre and the allotments, on `COUNCIL_LAND`
  and 4 m round), split from the village's chunk, which had reached 57.7 KB gz of the 60 each may take: the village's
  33.7, the estate's 21.0, the boot unchanged. The village's land still takes in the estate's, so both load together,
  no later than before.
- **A district's chunk does little as it loads** (2026-11-19): a chunk's top-level code runs on the main thread when the
  district comes into reach, all at once, a freeze on screen. Work only its sites draw is laid the first time a site
  asks for it (in the site worker): Crestmont's banks (`crestbanks.ts` `banks()`, `siteBanks()`, `driveLights()`) and
  the slopes' drifts (`crestcover.ts` `cover()`, its sites a tile each over the hills, `registerCover()`); searches
  whose answer never changes are baked (`crest-paths`). What the main thread needs (the solids, the gardens' gates)
  stays eager. Crestmont's chunk's setup on the main thread, headless desktop: about 600 ms to 34 ms.
  - **The audit** (the same day, the owner's ask: "a lot of jittering as the game loads"): every district's chunk's
    setup timed headless (the boot's modules loaded first, the site's baked data given, each district in a process of
    its own, profiled from its import: `node --cpu-prof`), desktop: Sunridge 386 ms (its lots' layout, now baked:
    52 ms), Crestmont 169 ms (the hills' oaks and scrub, laid now when their sites are built, landscape.ts
    `hillPlanting()`, landscape3d.ts a site every tile over the hills; the land's places baked: 94 ms, what's left
    spread thin), the viaduct 119 ms (`ringS()` searching every piece of the ring for everything placed along it; now
    nearest first, none whose box is further than the best: 38 ms), the streets' wear 95 ms (`onSlab()` testing every
    slab's outline; now its box first: 23 ms), Lot 9 69 ms (its camp, left), the rest 20 ms or under. The same answers
    to the bit (the tests, `baked.test.ts`). A phone takes about three to four times as long.


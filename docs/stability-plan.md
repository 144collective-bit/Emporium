# Stability plan: no black screens, less memory, room to grow

The owner's call (2026-11-13): "I have the black screen issue and want to fix
it. I want to also cut the memory budget as much as possible to stabilise the
gameplay... the game is large now and will grow more, so how can we keep it
running smooth and without glitches." The owner's answers: the black screen
is on a **laptop / desktop**, it **opens, flickers a few times, then stays
black with no message**; the memory cut is **max, on all devices**.

Build one phase at a time, each with the owner's sign-off. This plan picks up
where `docs/performance-plan.md` left off (its phases are all done).

## What was found

Measured in the built site (`npm run build`, textures baked), headless
Chromium at 1440 x 900, for 150 s from the start menu (`?fps`). The headless
machine picked the **medium** tier; a laptop with 8 cores picks **high**.

### The black screen: one city block's lot has broken corners

The only error in the console, every boot, on every tier:
`THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values`.
Traced to its source (three.js patched in the test browser to report the
first NaN position and its stack):

- **Crestmont's block `crest-0-2`** (Coral Drive's west side, about x 303-327,
  z 20-41). Its parking bay `park-w2` (`CORAL_BAYS`, `crestmont.ts`) runs to
  z 39.7; with the sidewalk round its end (`WALK_W` 0.8) that is 40.5, the
  block's own corner. `crestPoly()` then writes the corner twice and turns
  straight back along the block's north edge: a zero-length edge, then a
  180-degree fold.
- `insetPoly()` (`world.ts`) divides by each edge's length and by
  `1 + cos(turn)`: both are 0 there, so two corners of the inset outline
  are NaN, and the lot drawn inside the block (`world.ts`, the
  `flatPoly(insetPoly(blk.poly, 0.4), SLAB + 0.003)` line) carries 15 NaN
  numbers into the shared paving mesh. The mesh's bounding box is NaN from
  then on.
- **Why that blacks out a desktop:** on a real GPU a triangle with NaN
  corners can write NaN pixels. The colour target is half-float, and the
  bloom blurs every pixel into its neighbours over five levels, so one NaN
  pixel spreads across most of the screen, and NaN shows as black. It
  flickers while the camera brings the block in and out of view, then stays
  black once it's in view. The software renderer the tests use drops those
  triangles, so it never showed in a test or a review shot. **This is the
  strong suspect; it is confirmed only once the fixed build runs black-free
  on the owner's laptop.**
- The GPU-lost card (`webglcontextlost`) never fires for this: the GPU is
  fine, the picture is not. That's why there's no message.

### Memory: where it goes, and what `?fps` doesn't count

| | At the start | After 150 s |
|---|---|---|
| Geometry | 89 MB | 124 MB (only 495 of about 4,400 sites built; still climbing) |
| Textures | 38 MB | 92 MB (still climbing, with nothing opened) |
| Lazy districts loaded | none | all 13, within 6 s of the start menu |
| Draws / triangles, the home view | 485 / 1.33M | 477 / 1.16M |

- **The render targets aren't in `?fps` at all, and on the high tier they
  are the biggest thing.** The high tier draws at up to 2x pixels with 4x
  MSAA into a half-float target, and the effect composer clones that target
  for its second buffer, MSAA and all. On a 1440 x 900 retina laptop
  (2880 x 1800 pixels) that's about **290 MB a target, about 580 MB for the
  two**, before the normal and depth pre-pass (about 40 MB) and the bloom.
  On a laptop whose GPU shares system memory, that alone is enough to
  destabilise it.
- **Desktop never lets anything go.** Far tiles past the haze are let go on
  phones only (`hazeHorizon()`, `vanish()`); the near budget is 96 MB on high
  and 64 on medium; once a district is loaded it stays loaded; places keep
  their near and far forms both.
- **The City view loads the whole world at once.** From the home view every
  district comes within reach, so all 13 chunks load at the start, competing
  with the start-up for memory and time.
- **Textures climb with nothing opened** (38 to 92 MB in 150 s). Some of that
  is districts arriving; whether any of it is a leak (a live texture painted
  again and the old one never disposed) needs measuring.
- **Every buffer is held twice**: three keeps each geometry's arrays in
  JavaScript after it's uploaded to the GPU.

## Phase 1: the black screen (done, on main: #141; signed off by the owner, 2026-12-01: the black screen is gone)

The same cause was found and fixed in parallel (`Merge pull request #141`),
and that's what's live:

1. **The lot drawn right, the block left as it is.** `insetPoly()` moved to
   `streetplan.ts` (DOM-free) and tidies the outline first (`tidyPoly()`:
   repeated corners and spikes out, its area the same), so `crest-0-2`'s lot
   is an L round the bay with every corner a number. The outline, its slab
   (the sidewalk across the bay's end), its kerb and walking on it are as
   they were.
2. **A guard where geometry joins the city**: `tileBatch()` leaves out a
   piece whose bounds aren't numbers, and warns.
3. **A safety net in the picture**: the ink pass (`post.ts`) turns a NaN or
   infinite pixel into a dark one before the bloom (written as a comparison
   NaN fails, which drivers keep, rather than `isnan()`, which some optimise
   away).
4. **Tests**: `tests/streetplan.test.ts` (every block pulled in to its lot
   stays a number; tidied, an outline keeps its area). Added with this plan:
   `npm run smoke` fails on any NaN warning in the console (three's
   bounding-box one or the guard's), since the software renderer it runs in
   draws on regardless.
5. **On the owner's laptop**: the live build, the City view and a walk
   along Crestmont's Coral Drive, to confirm the black screen has gone.

## Phase 2: the render targets (done, 2026-11-13; signed off by the owner, 2026-12-01)

1. **MSAA on the scene's pass only.** The composer's second buffer (what the
   ink, bloom and output ping-pong through, full-screen quads only) has no
   MSAA and no depth (`post.ts`).
2. **No MSAA at 1.75x pixels and over** (the owner's pick). At retina
   density the pixels are already small: SMAA (already in its own chunk)
   smooths the edges instead. Below that, as before: 1x and 1.25x desktops
   draw MSAA and SMAA, 1.5x MSAA only; medium never draws MSAA; phones FXAA.
   The rule is `antialias()` in `targets.ts` (DOM-free, `tests/targets.test.ts`).
3. **Counted.** `?fps` (the memory line: `targets`, and which smoothing),
   `?bench` (its Memory line and `__bench.targets`) and `window.__mem()`
   (`targets`) count the picture's render targets and every shadow map
   (`targetMemory()` in `perf.ts`, `targetBytes()` in `targets.ts`).

### Phase 2's bug, found live and fixed (2026-11-13)

Merged, the phones drew the scene with no depth: only the ink's outlines
and the sky and haze, far things painted over near ones (the owner's
screenshot, walk mode). three's composer draws the scene into its *read*
buffer, which starts as `renderTarget2`, the buffer item 1 stripped of
depth, and moves with every swap: phones swap twice a frame (the ink, the
output), so the scene was always drawn without depth; desktops with SMAA
swap three times, so every other frame was (the review shot had caught a
good frame). **Fixed:** `post.ts` hands the composer `renderTarget1` (the
scene's, with its MSAA and depth) as its read buffer at the start of every
frame (`sceneFirst()`), so the scene is always drawn there. Checked in walk
mode on the phone tier (390 x 844 touch) and a desktop with SMAA, six
frames in a row each: every frame drawn right. **The lesson for review
shots: take several frames in a row, on the phone tier too, after anything
that changes how a frame is drawn.**

### What Phase 2 measured

The high tier in headless Chromium at 1440 x 900 (`?fps`), the render targets
and shadow maps after; before worked out with the same `targetBytes()` for
the targets as they were (the tests hold the arithmetic). MiB.

| | Before | After |
|---|---|---|
| A retina screen, 2x (2880 x 1800) | about 706 | **291** (SMAA): 59% less |
| A 1x screen (1440 x 900) | about 234 | **175** (4x MSAA): 25% less |

- The picture at 2x with SMAA: outlines, glow and edges as they were (a
  review shot of downtown).
- `npm test`, typecheck, lint and the budget pass; the boot's code 1.6 KB
  bigger (713.8 of 740 KB).
- **What's left in the targets** (for later, not in this phase): the high
  tier's two shadow maps, 2048 each, are about 64 MiB of the 175-291
  (drawn only on the ground, never in the City view); the ink's normal and
  depth pre-pass at full size, about 40 MiB at 2x.

## Phase 3: hold less geometry, on every tier (M, medium risk)

**Phase 3a (built, 2026-11-13): items 1 and 3.** The owner's picks: these two
first; **the City view keeps everything** (item 2 is not built).

- **Built.** On the ground (walking, driving, riding; not the City view, not
  flying) every tier's horizon is `hazeHorizon()` of the scene's fog
  (index.ts; it was phones only). `TIERS` near budgets: high 96 to **64**
  MB, medium 64 to **48** (low stays 32).
- **Measured** (the high tier, headless, 1440 x 900): eight minutes near
  downtown, and ten in the City view then walking at Degen's home on the
  far side of town: the same to the MiB before and after (115 to 136, and
  to 148 MiB), nothing let go. The software renderer builds about a site a
  second, so in that time nothing is built past the haze (about 580 by day,
  let go 60 past it) or near the lower budget (16 of 64 MB held). With the
  haze forced to 150 (`?horizon=150`), the high tier let 131 tiles go (17
  MB) within seconds of walking, the picture near Degen as it was: the
  machinery works on every tier. **The saving comes on a real device**,
  which builds the whole city in a minute or two in the City view: on
  phones the same rule took geometry from about 185 to 113-127 MiB on the
  ground (the memory steps' figures), and a desktop should drop by about
  the same share. Not measured on a real desktop.

1. **Past the haze, every tier lets far tiles go on the ground** (built in
   3a; the same horizon, the same rules, `toVanish()` / `regain()`).
2. **The City view's far city as far forms only**: past the tier's `far`,
   tiles keep their always-drawn and far pieces and let near pieces go
   sooner. *The owner's call: how far the City view keeps the full city.*
3. **Lower near budgets** (built in 3a): high 96 to 64 MB, medium 64 to 48
   (`TIERS`). Pop-in to check on the owner's laptop.
4. **Districts load nearest first, a few at a time**, not all 13 at once,
   and a district far away for a while lets its near pieces and its
   main-thread drawing go (unloading is new: today a district only loads).
5. **The uv attribute left out where nothing reads it** (built in 3b,
   below).

**Phase 3b (built, 2026-11-14): item 5.** The shared materials (the paint,
the steady and flickering neon) have no texture; the only thing any of them
reads from a vertex's uv is the paint's trees' sway (`injectWind()`), and
phones' trees don't sway.

- **Built.** `dropsUv()` in tilebatch.ts: a shared material's tile pieces
  carry no uv, but the paint's while its trees sway (`UV.sway`, set by
  index.ts: every tier but the phones'); `compact()` leaves it out, 21 bytes
  a vertex where there were 29. Textured materials keep theirs; desktops'
  trees sway as before (repacking the paint's uv for them was left out: a
  sway mark small enough to pack is a number textured shapes' own
  coordinates could land on, read by the outline pass). Tested in
  `tests/tilebatch.test.ts`.
- **Measured** (`npm run memcheck`, the phone tier, the whole city built):
  geometry **187.7 to 169.8 MiB** (-17.9, about -10%); textures and render
  targets as they were. The phone's geometry ceiling lowered from 207 to
  **187** to keep it. Walk mode on the phone tier and a desktop, six
  frames in a row each: every frame drawn right. Budget: boot 715.8 of 740
  KB.
6. **Places' near forms let go when far** (built, 2026-11-14, below).

**Item 6 (built, 2026-11-14).** The owner's pick after item 4 (districts
loaded nearest first, far ones unloaded) was measured first and left out:
what districts draw on the main thread is about 1 MiB on phones and 15 on a
desktop, the rest is sites, which the near budget and the haze already let
go. Item 7 (the JavaScript copies) is held up by picking: a click raycasts
every mesh of a place, so the places' arrays must stay.

- **Built.** lod.ts: a place's far form (`farForm()`) frees its near form's
  geometries on the GPU (`geometry.dispose()`: the arrays stay in
  JavaScript, and three uploads them again as they're next drawn) once it
  has shown far for `FREE_AFTER` (15 s), once; coming near holds them again,
  and going far starts the wait over, so a camera on the line never churns.
  Textures and materials are left alone (shared). `freedNear()`: `?fps`
  (after the far forms' count) and `__mem().freedNear`. Tested in
  `tests/lod.test.ts`.
- **Measured** (headless, the City view, then walking at Degen's home, then
  the City view again): walking far, **22 places' near forms freed: 13 MB on
  the phone tier, 15 MB on a desktop**; even in the City view 9 (4.2 MB) far
  from where it looks. Back in the City view the 13 that came near again
  were drawn as before (the frames before and after: the same picture, but
  the LED wall's animation), no errors. `memcheck` counts the arrays, so
  its numbers don't move: this saving is on the GPU.
7. **The JavaScript copies dropped** for geometry that's uploaded and never
   read again (three's `onUpload`), halving what fixed geometry costs the
   page's own memory. What a batched mesh needs to grow or pack (`optimize()`,
   `trim()`) keeps its arrays.

## Phase 4: textures (S-M, low risk)

1. **Find the climb**: `__mem()` by texture over a long idle session; any
   live texture painted again without disposing the old one is fixed
   (`liveTex()` reuses its canvas and texture).
2. **Textures of panels and screens freed when they close** (the fitting
   room's stage, the character screen, the garage's turntable, the gun
   store), loaded again when they open.
3. **Smaller where it doesn't show**: canvas textures that are only ever seen
   far away drawn at half size on every tier (phones already do), and no
   mipmaps on textures only seen face-on near.

### What Phase 4 found (2026-11-14)

- **The climb isn't a leak.** The desktop's high tier, the City view, idle
  for 5 minutes (headless, baked textures): textures 37.6 → 97.9 MB as the
  scene's textures went 128 → 182; what three holds on the GPU stayed 11-23
  above the scene's the whole time (`__mem().gl`), so nothing painted again
  is left behind. The repainted ones (the stadium's fixture board, the
  crowd's wardrobe) dispose the old.
- **It's the districts' painted textures.** After 150 s: 84.5 MB, of which
  **55 MB painted in the browser** (uncompressed, mipmapped) and 29 MB
  baked. The bake keeps only what the boot paints (`__texBakeBoot`), so
  every district's atlases arrive as full-size canvases: the Neon Mile's
  resorts (`resorts3d.ts`, two 1024 x 1024, 5.3 MB each), the Strip's signs
  (`stripmarks3d.ts`), Uptown's high-rises (`highrise3d.ts`, 3 MB), street
  life, the riverside, the boulevard, the corner shops.
- **The stages held a GPU context each.** The fitting room's preview and
  the character screen kept their renderer (a second and third context,
  with MSAA picture buffers at the panel's size) after closing, forever.
  **Built**: 15 s after its panel closes (`RELEASE_AFTER` in `stage.ts`)
  the stage frees its figure, podium and backdrops, disposes the renderer,
  loses its context on purpose and puts a blank canvas in place of its
  own; the next open makes it again (checked: the same picture, no errors;
  reopened sooner, it's kept). The garage and the gun store draw in the
  city's own renderer: nothing to free there.
- **Measuring**: `__mem()` has `gl` and `textureRows` (performance.md).

### Phase 4.3: the districts' textures baked (built, 2026-11-14; the owner's pick over the plan's half sizes)

- The bake loads every district after the boot, one after another, forwards
  on one run and in reverse on the other, and keeps what each paints as it
  loads (performance.md, "Textures made at build time"); a site's builder
  counts its textures within the site (`texscope.ts`). 189 textures a set
  (was 118), the same on two whole bakes in a row; one drawing (a 1024 x 512
  sign atlas drawn differently at noon and midnight) is left to paint.
- **The desktop's high tier, 150 s idle in the City view: textures 84.5 →
  51.8 MB, painted 55.2 → 11.6 MB** (the Neon Mile's resorts, the Strip's
  signs, Uptown's facades and the rest now arrive GPU-compressed). The
  Neon Mile and Uptown photographed baked and painted (`?textures=0`): the
  same signs and facades.
- The download grows: phones' set 2432 → 3282 KB, everyone else's 3480 →
  4729 KB; `texLow` and `texFull` raised on purpose to 3450 and 4950 (the
  owner's call). A bake takes about 8 minutes here (all four runs load every
  district).

### The live site's textures (built, 2026-11-19; the owner's pick: the Action deploys)

- **What the owner's laptop showed** (`?bench`, medium tier, 1920 x 1080):
  textures 267 MB for 222 textures. A whole-city census here
  (`__mem().textureRows`, the same 222) counts 81.8 MiB: 61.7 from the
  build, 20.1 painted. 61.7 x 4 + 20.1 = 266.9: everything the build
  makes was being painted in the browser (four bytes a pixel, against
  BC7's one). The bake writes its list into `dist/index.html` after the
  build (`scripts/bake-textures.mjs`), and only the "Build site" Action
  runs it; Hostinger built `main` itself with a plain `npm run build`
  (the polish plan's open Hosting check), so the live site had no list.
  At the boot here: 37.6 MiB baked, 125.5 painted.
- **The fix, the owner's pick:** the Action publishes the finished site
  (checked, baked, under budget, `#city-tex` in the page) to the `deploy`
  branch, one commit replaced each time, and Hostinger deploys that branch
  with no build of its own (the owner's switch in Hostinger's Git
  settings). A build whose bake failed isn't published: the live site
  keeps the last good one.
- **What Hostinger would take** (2026-12-28): the switch had never been
  made, and Hostinger went on building `main`. It runs the site as a
  Node.js app, which refuses a plain static branch ("package.json file not
  found"). So the `deploy` branch holds the finished site in `dist/`
  beside a `package.json` with nothing to install, whose `build` only
  checks the site and its texture list are there
  (`scripts/pack-deploy.sh`): Hostinger's settings (npm, `build`, `dist`)
  stay as they were for `main`, and only the branch it watches changes.
- **Seen at once:** the `?fps` panel and the benchmark's card show where
  the textures came from (`texsource.ts`): "textures: 197 from the build
  (BC7) · 25 painted", with a ⚠ when the page has no list, a file
  wouldn't load, or the GPU takes none of the compressed formats
  ("uncompressed"); `__mem().textureSources` and `__bench.textures` carry
  the counts.
- **The safety net:** a page with no list, on graphics built into the
  processor (`sharedGpu()`, gputier.ts), paints its big textures half size
  as phones do (kit.ts `paintsHalf()`, the graphics' name read from a
  throwaway context since the modules paint before the city's renderer
  exists): at the boot, 125.5 → 59.2 MiB. Not with `?textures=0`.

## Phase 5: budgets that hold as the city grows (built, 2026-11-13)

The owner's picks: **on demand only** (a full city takes too long in CI to
run on every push); the ceilings **today's numbers and 10%**; the desktop's
render targets **held by a formula**; the leak check with it.

1. **The ceilings** (`MEMORY_CEILINGS` in `targets.ts`, MiB): the phone
   tier with the whole city built, in the City view (which keeps every
   tile): geometry **207** (187 since Phase 3b), textures **70**, render
   targets **10**. The high
   tier's render targets at 1440 x 900: **320** at a retina 2x, **193** at
   1x. Lower one when a phase cuts it, to keep the saving; raise one only on
   purpose, as `scripts/budget.mjs`'s are.
2. **`npm run memcheck`** (after a build and the texture bake;
   `scripts/memcheck.mjs`): a headless phone (390 x 844, touch) under
   `?bench` loads every district and builds the whole city, then holds what
   it holds (`__mem()`) to the ceilings. Red on any page error or NaN
   warning too. About 13 minutes to build the city here.
3. **The desktop by formula**: `pictureTargets()` / `pictureBytes()` in
   `targets.ts` list the render targets post.ts and sky.ts make, as
   `targetMemory()` counts them; `tests/targets.test.ts` holds them to Phase
   2's measured 291 and 175 MiB (within 3%) and under the desktop ceilings,
   on every `npm test`. memcheck holds the same formula to what the phone
   really holds (within 10%), so a change to post.ts or sky.ts it misses
   shows. A desktop building the whole city in the headless browser takes
   over an hour (about a site a second), too slow even on demand.
4. **The leak check**: `npm run memcheck -- soak` then spends `SOAK_MIN`
   minutes (20) half in the City view and half walking (W held, turning now
   and then), sampling memory, and is red if geometry or textures climb (the
   last third of a half over its first by 10% and 4 MiB) or pass a ceiling.
5. **The "Memory" Action** (`.github/workflows/memory.yml`): the same, on a
   CI machine, run by hand only (Actions, Memory, Run workflow; the leak
   check's minutes an input, 0 for none).
6. **Not built** (for later): a district's own budget (each
   `LAZY_DISTRICTS` entry stating what it may hold, a test building its
   sites in Node). The site worker builds sites without the DOM, but from
   the main thread's placed trees and lamps, so building them in a test is
   a piece of work of its own.

### What Phase 5 measured

The phone tier, the whole city built (4,562 sites), the City view, baked
textures: geometry **187.7**, textures **64.3**, render targets **9.0**
MiB (the quality step had lowered its pixels to 1x; the formula gave 9.0
for the same). On foot, past the haze, a phone holds less (about 113-127
MiB of geometry, the memory steps' figures).

### Memcheck, 2026-11-18 (main at #167)

The whole city built in about 13 minutes (774 s). Geometry **191.2** MiB,
over the 187 ceiling: the south's Phases 2-3 (blocks, terraces, the High
Road, St Aldwyn's, council semis), about 21 MiB of new city over Phase 3b's
169.8, not a leak. *The owner's call: raised on purpose to 210* (191 and
10%). Textures **32.9** (half of Phase 5's 64.3: the districts' textures
baked, Phase 4.3; *the owner's call: the ceiling stays 70*, room for new
districts). Render targets 9.0 (the formula's 9.0). The hitches: every view
21-46 ms, the route 46, all under 250.

## Phase 6: smoother frames (S-M, low risk)

1. **The quality step-down without the hitch** (built, 2026-11-14): turning
   shadows off on a slow desktop recompiled every material in one frame (a
   freeze of a second or more on a laptop). Now shadows go by their
   intensity (`sky.setShadows()`, as in the City view): they ease out, the
   shadow maps stop being drawn, and nothing recompiles, so they can come
   back too when frames are fast again (`quality.ts`: bloom, shadows, then
   pixels, each once). The shaders still read the maps (as in the City
   view); what's saved is the shadow pass's draws.
2. **A lost GPU comes back** (built, 2026-11-14): on `webglcontextrestored`
   the city reloads itself (the save is kept, the tier a step lower: "The
   tier by the graphics"), instead of waiting on Reload. Once a minute at
   most (`reloadOnRestore()` in `gputier.ts`, `RELOAD_GAP`, noted in the
   tab's sessionStorage): a GPU that keeps dropping out stays on the card,
   and so does a tab that can't note it.
3. **Hitches measured and capped**: `?bench`'s slowest frame per view goes in
   the budget, so a step that freezes (a big `trim()`, a district arriving)
   is red. **Built (2026-11-14).** The
   benchmark keeps each view's and the route's slowest frame by CPU
   (`worstCpu`, the frame's own script and draw submission, which a freeze
   from the city's own work shows in whatever the renderer's pace) and where
   it went (`worstParts`), and `npm run memcheck` holds them to
   `HITCH_CEILINGS` (`targets.ts`): **250 ms** a view and the route on its
   headless phone. The first run read Sunridge 547, the south circus 300,
   Lot 9 180 and the route 493 (*the owner's call: find those spikes
   first*); a second, on a quiet machine, read every view 20-104 ms (the
   wall's corner the slowest) and the route 71, mostly the render: the first
   run had the test suite beside it. memcheck waits up to 75 minutes for the
   city to build (the Action's job allows 120): for a while it took about
   55, and its geometry read 330-400 MiB, both from the south's Phase 1c lift
   splitting every batch that reached its ground, which #177 narrowed to the
   faces over the south (found 2026-11-18; see "Memcheck, 2026-11-18" below).

## The tier by the graphics (built, 2026-11-14; waiting on the owner's laptop)

The owner's laptop (a Ryzen 5 4000: AMD's Radeon Graphics, built into the
processor) showed "The city's 3D graphics stopped". It reports plenty of
memory and cores, so it took the high tier: 2x pixels, a 2048 shadow map,
MSAA, the 96 MB near budget, all from the memory the computer shares with
everything else.

1. **Graphics built into the processor start on medium** (`gputier.ts`,
   DOM-free, `tests/gputier.test.ts`): the name WebGL gives the graphics
   (Firefox plainly, Chrome through `WEBGL_debug_renderer_info`) is read once
   the renderer exists. Intel's, AMD's Radeon Graphics / Vega and the 3-digit
   M ones, Linux's chip names (Renoir...) and a plain Apple M chip take
   medium; NVIDIA, Radeon RX / Pro, Intel Arc A / B and Apple Pro / Max /
   Ultra keep high. A hidden name (Safari's "Apple GPU") changes nothing.
2. **A step down after a lost GPU**: `webglcontextlost` keeps the tier that
   stopped (`degen-city-gpu-v1`, the device's own, not in the backup); for
   `LOST_DAYS` (14) the next start is a tier below it, and a second loss
   steps down again, to low at the least.
3. `?fps`'s tier line says why (`medium (shared graphics)`) and the
   graphics' name. `data-tier` on the page still overrides it.

*The owner's calls* (2026-11-14): plain Apple M chips stay on medium; a
loss keeps the device lower for 14 days.

## Suggested order

Phase 1 now (it's the reported bug, and small) → Phase 2 (the biggest
saving, with little risk) → Phase 5's ceilings set from what 1 and 2
measured → Phases 3 and 4 → Phase 6. Real-device numbers (`?bench`'s
**Copy results** on the owner's laptop and phone) before and after each.

## The owner's decisions

- **Phase 1 first, on its own** (2026-11-13), tested on the owner's laptop
  before anything else. **Phase 2 next** once it's confirmed.
- **Retina: SMAA above 1.75x pixels, MSAA below** (Phase 2.2).
- **Phase 5** (2026-11-13): on demand only; the ceilings today's numbers
  and 10%; the desktop's render targets by formula; the leak check too.
- **Phase 3** (2026-11-13): 3a first (the haze on every tier, the lower near
  budgets); the City view keeps everything (item 2 left out).
- **The tier by the graphics** (2026-11-14): built-in graphics start on
  medium, plain Apple M chips included; a lost GPU keeps the device a tier
  lower for 14 days. **Phase 6.2 next** (the reload on a restored GPU).
- **The phone's ceilings** (2026-11-18): geometry raised on purpose from 187
  to 210 MiB (the south's Phases 2-3, 191.2 measured, and 10%); textures
  kept at 70 MiB though 32.9 measured, room for new districts.
- **The live site's textures** (2026-11-19): the "Build site" Action
  deploys (the `deploy` branch, Hostinger with no build of its own); the
  source line in `?fps` and the bench; big textures half size on shared
  graphics when the page has no list.

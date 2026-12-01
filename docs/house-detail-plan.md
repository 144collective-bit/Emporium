# Degen's house in detail (the owner's call, 2026-11-29)

"Add a new level of detail across the interior of degen's house. His wardrobe should show real clothes hung up, his
furniture and fixings need to be of a much higher detail."

The owner's answers:

| Question | Answer |
|---|---|
| The wardrobe | His real clothes: the wardrobe's own pieces (`wardrobe.ts` `items()`: the tops, jackets, hoodies, tees, the bottoms, the shoes, the caps), each modelled as a garment on a hanger; his look's pieces at the front in his colours (the save's look, so it changes as he changes) |
| Which rooms | All: the dressing room, the lounge and kitchen, the bedroom and bathroom, the office and the den |
| Phones | The fine detail near only, less of it on phones, as the house does now; the house's draw calls kept the same |
| When | After the Emporium's Phase 3 is signed off |

Everything made-up (no brands, no logos, no words or numbers), in the house's palette; the rules and view split (the
garments' shapes from DOM-free data with tests); nothing flush (5 mm apart); checked on the phone tier with `?fps`
and `?bench` before and after.

## Phases (each with the owner's sign-off)

1. **The dressing room:** the garments (a hanger, a shaped body with sleeves, a hem; hoodies with their hoods, jackets
   open or zipped, tees folded on shelves, trousers folded over the bar), his look's at the front in his colours
   (`liveTex()`-free: colours per vertex, drawn again only when the look changes), the shoe wall with modelled
   trainers and dress shoes, the cap shelf, a full-length mirror, an island of drawers with handles.
   **Built, signed off and live (2026-11-30):** garments.ts (`CUTS`, `railOf`, `LOOK_FEED`), home3d.ts
   `homeWardrobe()`; his top face out in its own bay at the rails' west end, the rest side on, each body shaped like
   cloth (thin at the shoulders, fullest at the chest) and swung a little on its hanger; the shoe wall, the cap rail,
   the drawers' gaps, pulls, valet tray, watch box and scent, the mirror's stepped frame and light. Shots:
   `docs/interior-shots/house-1-dressing.png`.
2. **The lounge and kitchen:** the sofa with stitched seams, piping and loose throws; the coffee table's books, tray
   and candle; the media wall's speakers and console; the kitchen's taps, hob, oven door, extractor, cookware, a fruit
   bowl, stools with footrests.
   **Built, signed off and live (2026-11-30), with the owner's extras (lounge clutter, kitchen life, bigger fixes; then light and mood, textures, fuller shelves and walls, rounder softer shapes: `homeGlow()`, `roundSlab()`, `veins()`, `floorGrain()`, `doorGrain()`, `GALLERY`, `clock()`; the new `side` table and `basket` in `FURNITURE`):** home3d.ts `softBox()`, `throwOver()`, `book()`,
   `candle()`; the sofa's back cushions, piping and knit throw, the chaise's throw, the armchair channelled and piped;
   the coffee table's books, candles and remote; the media wall's soundbar, speaker and console; the sink's bowls,
   the tap's lever, the kettle, knife block and utensil rail; the ovens' glass and controls; the hob's rings inside
   its glass (`HOB_Z`), a pan and a pot, the extractor's filter and lights; fruit in the bowl; the stools' piping.
   Shots: `docs/interior-shots/house-2-lounge-kitchen.png`.
3. **The bedroom and bathroom:** bed linen in folds, pillows, the headboard's buttons; the bedside's clutter; the
   wardrobe doors' handles; the bathroom's taps, shower head, towels on the rail, toiletries.
   **Built, signed off and live (2026-11-30):** the bed's floating frame, pillows, creased duvet, throw and buttoned
   headboard; the bedsides' clutter; the bench buttoned with its blanket; the basins, taps, toiletries, toilet lid and
   paper, the shower's shelf, mixer, hand shower, drain and mat, the towels draped; the bathroom's veins flat strips.
   (No wardrobe doors in the bedroom: his clothes are the dressing room's open rails, Phase 1.) Shots:
   `docs/interior-shots/house-3-bed-bath.png`.
4. **The office and the den:** the desk's kit (keyboard keys, a mouse, a lamp, cables), chairs with real shapes, shelves
   of books and made-up figures; the den's racks and bench in more detail.
   **Built, signed off and live (2026-11-30):** home3d.ts `keyboard()`, `mouse()`, `deskLamp()`,
   `shelfRow()`, `figure()`, `SPINES`; the office desk's keys, mouse and pad, lamp, headphones, notebook, mug and
   cables; a real office chair; the bookcase rebuilt open (books standing, leaning and stacked, bookends, made-up
   figures); the den desk's keyboards and mouse; the racks' handles, drive bays, power unit, fan and cables; the
   bench's vice, parts drawers, tools, multimeter, solder and helping hands. Shots:
   `docs/interior-shots/house-4-office-den.png`.
5. **The review:** every room, desktop and phone, the draw calls and `?bench`.
   **Done (2026-12-01), awaiting the owner's sign-off:** each room measured from walk mode's own camera
   (headless, software rendering; the desktop at 1280 x 720, the phone as a Pixel 7), the live build (Phases 1-4)
   against the build before the plan (8c4b5ed). Draw calls a frame, before → after:

   | Room | Desktop | Phone |
   |---|---|---|
   | Lounge | 401 → 378 | 253 → 248 |
   | Kitchen | 302 → 291 | 200 → 195 |
   | Dressing room | 307 → 295 | 206 → 200 |
   | Bedroom | 302 → 290 | 196 → 190 |
   | Bathroom | 303 → 291 | 201 → 195 |
   | Office | 307 → 295 | 204 → 198 |
   | Den | 307 → 289 | 204 → 197 |

   Every room draws fewer calls than before: the new detail rides the shared `paint()` materials (a colour per
   vertex, no new material) and the near-only `detail()` batches, and the old one-off materials went with the
   rebuilds. The shadow pass is down too (80-84 → 74-80 draws on desktop; none on the phone, as before). The
   triangles the readout gives are the whole frame's and read the same before and after to within 0.1%. Every room
   looked over on both: nothing clipped or overlapping, the phone tier drops the fine detail as planned. No fixes
   were needed. The full `?bench` (every view across the city, its two inside the house among them) didn't finish
   in two hours under software rendering, before or after, so it's left for a laptop or phone with a GPU: run
   `?bench` there before and after if the owner wants its numbers. Shots: `docs/interior-shots/house-5-review.png`
   (the seven rooms on desktop, then on the phone).

# The hats, remodelled

The owner's call (29 November 2026): "I want the hats in the game
remodeled. They need to look a lot more realistic and correctly designed."
This is the plan and its phases; build one phase at a time with the
owner's sign-off, and keep this file and its row in `docs/plans.md` up to
date. It follows `docs/clothing-plan.md` Phase 5 (every hat seated on the
head) and `docs/wardrobe-plan.md` Phases 5 and 6 (the fitted cap, the
skully, the hard hat), which stay the record of how the hats were built.

## What the owner asked for

- **All seven hats:** the curved cap, the same cap worn backwards, the
  fitted cap, the beanie, the skully, the bucket hat and the hard hat.
- **All of it:** shape and proportions first, then how each is made
  (seams, stitching, closures), then how its material reads. Still in the
  city's style: ink outlines and flat cartoon shading.
- **From the owner's examples:** each hat is rebuilt from a picture the
  owner sends. A real logo in a picture is reference only: only the shape
  and the make of the hat are taken from it.
- **Degen only:** the new hats are for single figures (your Degen, other
  players, the fitting room, the character screen: detail 2 and 3). The
  crowd keeps the light hats it wears today, so phones stay light.
- **No diamond on any hat** (the owner's call, same day): "Remove the
  diamond logo and ensure it's not used any longer." Off every hat, the
  crowd's too. The rest of the city keeps the diamond (the necklace, the
  car marks, the planes' fins, the Fight Club's canvas, the statue, the
  comic page) until the owner's logo session decides what replaces it.
- **New logos come later:** the owner will hold a session to make new
  logos. Until then a hat's front is left ready for a mark and carries
  none of its own, but for the cap's word (below).

## Phase 1: the cap (built and signed off, 29 November 2026)

From the owner's art of Degen (a red cap with a word in an outlined box):
"The cap needs to look exactly like this. Right now the cap looks cheap."
The owner's answers: the curved cap and the backwards cap become this
model (the fitted cap waits for its own example); worn high and tipped
back, as pictured; a snapback at the back; the word as pictured on the
front; the crowd's caps lose the diamond and keep their shape.

- **The snapback** (`snapback()` in `wardrobe.ts`, single figures only):
  - A tall structured crown: the band seated on the head (4.5 mm off it,
    brow and all), higher at the front than at the nape (worn tipped
    back); the front panel standing nearly upright off the brow, squarer
    in profile and flatter across than the soft back panels, turning over
    a rounded shoulder into the top. No point of it is ever inside the
    head (each is held off it, as the band is).
  - A long brim from the front of the band, bent across its width (its
    sides lower), a shade darker underneath, its edge rolled. No rows of
    stitching are drawn on it: the city's ink outlined every row in
    black, and the art's brim is clean.
  - Panel seams, an eyelet a panel, a small covered button.
  - At the back an arched opening, its edge bound, with a snap strap
    across it (studs on the desktop). The head or the hair shows through
    it.
  - On the front an outlined box with the cap's word in it (`CAP_WORD` in
    `marks.ts`: ASCEND, the owner's, from the art); with a hat's mark
    picked in the Merch tab, the box alone with that mark in it. Both are
    printed from two strips added to the logo atlas (`WORD_ROW`,
    `BOX_ROW`; pieces `logo: 'word'` and `logo: 'box'`), in white.
  - Worn backwards (`snapback(true)`) it's fitted to the head that way
    round: the opening on the brow, the brim down over the nape.
- **The hair under it** (`hair-capfill`, single figures): the cap sits
  higher than the old one and is open at the back, so the hair goes on up
  under the crown; it shows through the opening and at the temples.
- **The crowd's caps** keep their shape (the six-panel cap above
  `snapback()`), plain: no patch, no mark.
- **The diamond off every hat:** `Look.hatMark` is a mark or none
  (`HAT_MARK_IDS`: every mark but the diamond); the default is none, and
  `cleanLook()` turns a look saved with the diamond on its hat to none.
  With no mark the cap carries its word and the beanie, skully and fitted
  cap are plain; with one, the beanie and skully carry it on a cream
  patch and the fitted cap embroidered, as before. The Merch tab's hat
  offers "No mark" and every mark but the diamond. The fitting room's
  "Diamond Cap" is the "Snapback Cap". The crowd's hats print nothing.
- **Phones:** the snapback at detail 2 is 1.4k triangles (the old cap 1.3k);
  on the desktop 4.5k (2.7k). The single figure's budget
  (`tests/wardrobe.test.ts` `BUDGET`) is unchanged.
- **Tests:** `tests/accessories.test.ts` (the snapback seated on the head
  both ways round at every level, no hat in the diamond's patch material,
  the crowd's hats printing nothing, the cap's word and box),
  `tests/faces.test.ts` (the hair under the cap inside its crown, the
  head inside the hair), `tests/merch.test.ts` (no hat's mark by default,
  a saved diamond cleaned to none, the atlas's two strips).

## Phase 2: the bucket hat (built and signed off, 29 November 2026; both fits kept, the owner's call)

From the owner's second picture (a dark bucket hat pulled low over a
mask). The owner's answers: low, as pictured; a seam only where the black
band was; no mark for now (the logo session).

- **The soft bucket hat** (`softBucket()` in `wardrobe.ts`, single
  figures only):
  - A deep crown, its sides leaning in a little to a rounded shoulder and
    a nearly flat top, not quite round (soft cloth); a seam round the top
    panel.
  - A short brim all round sloping steeply down, hanging a little
    unevenly, a shade darker underneath, its edge rolled; one row of
    stitching round it on the desktop (the ink draws it as a line, as the
    picture's linework does).
  - A stitched seam where the brim meets the crown; the black band is
    gone. The crown's lowest row is a skirt down inside the brim's root,
    so the head never shows under its edge. Two eyelets a side.
  - No mark: the front is left clear for one.
- **Two fits, by what's on the eyes** (`bareEyes()`): the picture has no
  glasses, and every pair of shades, both goggles and the gas mask stand
  wider than the head, so a brim that low would cut through them. Over
  bare eyes (a face with the shades off, with or without the respirator)
  it's worn **low, as pictured**: the brim down over the brow, the eyes in
  its shadow. With anything on the eyes it sits 15 mm higher with its brim
  a little flatter, clear of all of it (3 mm or more on the desktop).
  Degen in his balaclava always wears shades, so his is the higher fit.
- **The crowd's bucket hat** is unchanged (its straight crown and band).
- **Phones:** the soft bucket hat at detail 2 is well inside the single
  figure's budget (`tests/wardrobe.test.ts`), which is unchanged.
- **Tests:** `tests/accessories.test.ts` (seated on the head at every
  level; lower over bare eyes than over the shades, the brim over the
  brow; nothing worn on the eyes or face up through the brim, for every
  pair of shades and all the face gear).

## Phases 3 to 5: the fitted cap, the knits, the hard hat (built and signed off, 29 November 2026)

The owner's call: "all four in one go", without examples, from how each
hat is really made. Single figures only, as the others; the crowd's four
are unchanged.

- **Phase 3, the fitted cap** (`snapback(false, true)`): the snapback's
  tall structured crown closed all round (no opening, no strap), a little
  less tipped, with a flat brim: wider, square at its corners, barely
  bent, darker underneath. Seams, eyelets and the button as the snapback.
  No word; the hat's mark, when one's picked, embroidered on the front.
  The hair goes on up under it as under the snapback.
- **Phase 4, the beanie** (`knitBeanie()`): a cuffed rib knit. The crown
  close over the head with a little room at the top, lower at the nape;
  the cuff the knit folded back up over the crown's own surface, standing
  proud of it with rolled edges, a shade darker; ribbed on the desktop;
  the decreases as four short seams at the top. **No pompom** (it read as
  a bobble hat, not streetwear; the owner's call, kept off), and the
  ribbing left as faint as it is (the owner's call). A mark, when
  picked, on a cream patch on the cuff.
- **Phase 4, the skully** (`knitSkully()`): a fine knit skull cap, close
  all over and low on the crown, lower at the nape, its hem a thin roll,
  the same four seams at the top. A mark, when picked, on a small label.
- **Phase 5, the hard hat** (`hardShell()`): a moulded shell standing
  11 mm off the head on its harness, a flat-topped ridge from above the
  peak over the top to the back (a moulding of its own, a shade darker), a
  rolled rim all round reaching into a short peak at the front, darker
  underneath.
- The three share `dome()` (a crown on its own grid from a band on the
  head, no point inside the head).
- **Tests:** each seated on the head at every level and the nape's hair
  inside it (`tests/accessories.test.ts`, `tests/faces.test.ts`, as
  before); the hair under the fitted cap's crown; the single figure's
  budget unchanged.

## After the hats

- **The logo session** (the owner's): new marks, what replaces the
  diamond in the rest of the city, and what the hats' fronts carry.

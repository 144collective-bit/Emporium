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

## Phase 1: the cap (built 29 November 2026; waits on the owner's sign-off)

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

## Phase 2: the bucket hat (to do; the owner's example is in)

From the owner's second picture (a dark bucket hat pulled low). The
owner's answers:

- **Shape:** a deep crown leaning in to a soft, nearly flat top, a
  rounded shoulder where the top meets the sides; a short brim sloping
  steeply down (about 45 degrees), its edge slightly soft.
- **Fit:** low, as pictured: the brim over the brow, the eyes in its
  shadow. Every pair of shades and the goggles re-checked under it.
- **Band:** the black band goes; a stitched seam where the crown meets
  the brim, and rows of stitching round the brim.
- **Mark:** none for now; the front of the crown left ready for one (the
  logo session).

## Phases 3 to 5: the fitted cap, the knits, the hard hat (waiting on the owner's examples)

- **The fitted cap:** its own example to come. Until then it keeps the
  old crown with its flat brim.
- **The beanie and the skully.**
- **The hard hat.**

## After the hats

- **The logo session** (the owner's): new marks, what replaces the
  diamond in the rest of the city, and what the hats' fronts carry.

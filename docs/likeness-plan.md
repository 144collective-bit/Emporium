# The likeness plan: Degen as his art

The owner's call (2026-12-25), with the art of Degen (the red ASCEND cap,
the balaclava, green shades on a gold chain, a charcoal suit, a white
shirt, a patterned green tie): "How can we get a much better character
model. I want degen to look almost identical to his image."

This is the plan and its phases. Build one phase at a time with the
owner's sign-off; keep this file and its row in `docs/plans.md` up to
date. It follows `docs/character-plan.md` (the body), `docs/clothing-plan.md`
and `docs/tailoring-plan.md` (the suit), `docs/hats-plan.md` (the cap) and
`docs/wardrobe-plan.md` (the shades), which stay the record of how each
was built.

## The owner's answers

(2026-12-26: the owner has since chosen a Meshy model after all, a base
body with the clothes made after: `docs/model-plan.md`.)

- **How:** re-sculpted in code, on the body, skeleton, wardrobe and
  animations he has. (An AI-made model was the owner's first pick; the
  owner then chose this instead. No outside model, no new files to load.)
- **The head's size:** in between. Clearly bigger than it was (a real
  head's size on a real body), not as big as the art's.
- **Left out, as before:** the mark on the balaclava's brow (the diamond
  is off every hat, `docs/hats-plan.md`; no mark goes on the head either)
  and the gummy bag (retired; his hands hold only weapons).
- The art itself is reference only and stays out of the repo's pages.

## What was different (measured against the art, 2026-12-25)

| | The art | The game before |
|---|---|---|
| Head against the shoulders | about half their width | about a third |
| Balaclava | charcoal, shaded, the nose and jaw showing | drawn almost pure black: no shape showed |
| Eye opening | wide, to the temples and the brow, arching up over the nose | a low band |
| Shades | tall lenses, flat-topped, in a heavy black frame; smoked at the top, green at the bottom, two streaks of glare | low lenses in a thin frame, one flat glowing green |
| Cap | bigger, the brim long and wide, the word's box large | smaller on the head |
| Chain | thin, from the hinges down to the collar and round the neck | thick, in a loop down the chest |
| Suit | charcoal, wide lapels | drawn almost pure black |
| Shirt and tie | a wide white collar; the tie dark with a green lattice | a plain green tie |

## Phase 1: the head, the balaclava and the shades (done, 2026-12-25; signed off)

- **The head's size:** `HEAD_SIZE` 1.2 in `wardrobe.ts`, the same stretch
  about the head bone as a head shape's (`shapeHead()`, by each vertex's
  weight on the head bone), on top of it: `headStretch(o)` is an outfit's
  whole stretch, what a single figure's mesh is given once
  (`stretchHead()` in character.ts) and the crowd's shader reads from its
  wardrobe row. So hats, hair, shades, face gear, the hood and helmets all
  grow with the head, and everything written in the head's own numbers
  (the hats seated on it, the shades' arms along it) is as it was. Every
  figure with Degen's head has it, the crowd too (one body for everyone);
  a character's own head (`heads.ts`: SlimeWhale, Smilex) keeps the size
  it was sculpted and signed off at.
- **The head's shape** (`HEAD_ROWS` in `body.ts`): fuller through the jaw
  and the cheeks; a stronger nose under the knit (`features()`). The neck
  tube's rows are as they were (every collar is fitted to them).
- **The balaclava's colour:** `MASK` in `wardrobe.ts`, the `head` colour
  masked (it was `BLACK`, which stays the ink's and the folds'). The
  city's picture deepens dark colours a good deal: `MASK` is the colour
  that draws at about the art's charcoal (#282828), light enough that the
  shading shows the head's shape.
- **The eye opening** (`eyeHole()` in `wardrobe.ts`, the skin and the knit
  rim both): wider and taller, to the temples and the brow, its lower edge
  under the lenses and arching up over the bridge of the nose. Its points
  are evenly spaced round it (the owner, 2026-12-25: "Improve the lines on
  his nose or remove them. Let's make it as clean as possible": the
  outline's own points crowded into its corners and left the arch to a
  few, which drew it as teeth), so the edge over the nose is one smooth
  curve; finer on the desktop, held to the phone figure's and the crowd's
  budgets (`tests/wardrobe.test.ts`, `tests/crowdlook.test.ts`).
- **The skin in the opening, flat** (the owner's pick, 2026-12-25: the
  forehead cleaned too): on single figures the skin's normals all face
  forward, turned only a little round the head, so the light's edge never
  falls across it (by the brow and the sockets it was a ragged darker
  patch on the forehead); and it's held a little further off the mask,
  which came through it at the temples.
- **The shades** (the `classic` style, the one Degen and the crowd wear):
  the art's pair. `wayfarer()` is its lens (flat across the top, squared
  at the upper corners, the outer a touch higher, rounding in underneath),
  in a heavier frame thicker across the brow (`brow`) with a solid bridge
  (`bridge`). The other four styles are as they were.
- **The lenses** (`lensMap()` in character.ts, a small baked picture on the
  lens material, both what the light shows and the glow): smoked dark
  across the top, clearing to the lens's own colour at the bottom, two
  streaks of glare slanting across. Each lens carries its own uv
  (`lensUv()`); the goggles' lens has none and reads the picture's plain
  corner, so it draws as before. No new draw call, one 64 px texture.
- **Tests:** `tests/faces.test.ts` (the head's size: Degen's and the
  crowd's 1.2, on top of a shape's; a character's head its own size),
  `tests/accessories.test.ts` (the classic's lenses carry a uv inside the
  picture; the goggles' none).

## Phase 2: the cap and the chain (done, 2026-12-25; signed off)

- **The cap** (the snapback single figures wear, `snapback()` in
  wardrobe.ts): its crown taller (`TOP`, 0.046 to 0.062 over the head), the
  brim longer (`BRIM_L` 0.094 to 0.108) and wider, the word's box larger on
  the front panel (0.084 by 0.0265 to 0.104 by 0.0328, a little higher),
  the hat's mark in it larger with it. The fitted cap and the cap worn
  back to front take the taller crown; the fitted one keeps its own brim
  and box. The crowd's lighter cap is as it was.
- **The chain** (`chainNeck`): thin (`CHAIN_R`, 0.0035 to 0.0024), hung
  from each arm just behind its hinge, down the side of the face clear of
  the jaw to the side of the neck and round the back of it above the
  collar; no longer looped down the chest, so it lies on no top and every
  top wears the same one (still an item per top, `chain-<kind>`). With the
  hood up it's the hood's own chain as before, as thin.

## Phase 3: the suit, the shirt and the tie (done, 2026-12-25; signed off)

- **The suit** in the art's charcoal, the balaclava's `#454449` (the
  default look and `PLAYER`), so its folds, lapels and seams show. The
  near-black stays a swatch beside it. A look saved in Degen's old suit,
  untouched (`OLD_SUIT` in `profile-data.ts`), comes back in the new one;
  any other suit is left as it was.
- **The lapels** wider (`lapelPts`), the breast pocket and its square moved
  out past them. The blazer shares them.
- **The shirt** whiter (`#e4e3ea`, still under the palette's white), its
  collar wide with long spread points (`collarPts`), the points' edges
  drawn as a solid ink line on single figures (`collarInk`: the picture's
  own ink broke into dashes there).
- **The tie** woven in a slanting lattice in its own colour on a much
  darker ground (`tied()` in wardrobe.ts, the `tie` material and
  `tieMap()` in character.ts), whatever colour is picked, on every top
  with a tie; single figures only, the crowd's plain. One more draw call
  for a figure wearing a tie.

## Phase 4: everywhere he's drawn (done, 2026-12-26; signed off)

- **The chain** never inked (the `bare` material, kit.ts `BARE`, as the
  cars): from walking distance the ink's lines either side of it met and
  it came out black, not gold. Single figures only.
- **The stage** (`stage.ts`: the fitting room's preview and the character
  screen): the whiter shirt glowed under its studio light, so the bloom's
  threshold there is over any white cloth, with the podium's ring set over
  that; and the camera looks from a little above him, so the cap's word
  shows over the longer brim. Checked in studio, day and night light, all
  of him and close, on a desktop and a phone.
- **The picture of Degen** (`src/assets/degen.png`, on the comic page and
  in the city, and the share card `public/og-default.jpg`) had a real
  brand's name on the cap (the made-up names rule): the owner's ASCEND
  label laid in its place, in the source (`brand/degen-source.webp`), then
  re-cut and the card re-rendered. Nothing else in the picture changed.
- **What it costs**, against the build before Phase 1: a figure in the suit
  is 5 draw calls (3 before: the tie's weave and the chain are their own),
  38,188 triangles on the desktop (35,984) and 15,388 on phones (14,936);
  the crowd's are 8,484 near (8,364) and 3,196 far (3,140). Walking by the
  river, `?fps` read 570 draws and 1.97M triangles (563 and 1.96M). `?bench`
  wasn't run: its views are the city's, none of which changed.

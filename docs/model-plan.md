# The model plan: Degen as a Meshy model

The owner's call (2026-12-26), with the owner's own Meshy model of Degen
(the suit, the cap, the shades, the chain): "could you make this the
playable character. scale him to the existing one and then we make his
clothes?", then "use meshy to generate one that will work in game and is
high detail".

This reverses one answer in `docs/likeness-plan.md` ("re-sculpted in code
... no outside model"): Degen, the player's own figure, becomes a model
made in Meshy. Build one phase at a time with the owner's sign-off; keep
this file and its row in `docs/plans.md` up to date.

## The owner's answers (2026-12-26)

- **A base body, the clothes made after.** Meshy makes Degen in a plain
  charcoal base layer, the balaclava and black socks; the suit, shirt, tie,
  cap, shades and chain are made afterwards as separate pieces fitted to
  him, so the wardrobe and the fitting room keep working.
- **About 40k triangles**: detailed and still light enough for phones.
- **Left out of the owner's first model**, by the project's rules: the
  cap's real brand's box logo (made-up names only), the gummy bag in his
  hand (retired), the mark on the balaclava's brow (`docs/hats-plan.md`).

## What was made (done, 2026-12-26)

All in the owner's Meshy account (API), 49 credits:

| Step | Meshy task | Credits |
|---|---|---|
| The owner's model rendered from the front, cleaned up (A-pose, empty hands, base layer, no logos): image-to-image, `nano-banana-pro` | `01a2b2d9-46e9-7608-910a-2ae2a30587d8` | 9 |
| The 3D model from it: image-to-3d, standard, PBR, 4K, A-pose | `01a2b2dc-8817-77e8-874a-6bbb3866da77` | 30 |
| Remeshed to 40,000 triangles | `01a2b2dd-9093-7517-a224-8f55a12e8689` | 5 |
| Rigged (1.75 m), with Meshy's walk and run clips | `01a2b2dd-ee1c-72c7-b764-1f5a2e1b7011` | 5 |

- **`src/assets/models/degen-base.glb`** (708 KB): the rigged model, its
  textures brought down to 2048 and WebP (colour, normal,
  metal/roughness), its geometry meshopt-compressed. 40,000 triangles,
  23,993 vertices, one mesh, one material. Not loaded anywhere yet.
- **Its skeleton** is Meshy's, 24 bones: `Hips`, `Spine02`, `Spine01`,
  `Spine`, `neck`, `Head` (+ `head_end`, `headfront`), per side
  `Shoulder`, `Arm`, `ForeArm`, `Hand`, `UpLeg`, `Leg`, `Foot`, `ToeBase`.
  No finger bones (the game's has index, fingers and thumb per hand).
- The full-size download (4K textures, 28 MB) and the walk and run clips
  can be fetched again from the rigging task in the Meshy account.
- Shots: `docs/characters-shots/meshy-base-reference.png` (the cleaned-up
  reference), `meshy-base-rig.png` (front, side, and on Meshy's walk).

## Phase 1: him in the lab (to do)

- Load the model through `lazy()` (its own chunk) with three's GLTFLoader
  and the meshopt decoder; a `?lab` view of him beside the code figure.
- **Scale him to the existing figure**: his feet, hips (`HIP_Y`) and the
  top of his head matched to the code body at scale 1, then
  `FIGURE_SCALE` as for everyone else.
- **Retarget**: Meshy's bones mapped onto the game's (`BONES` in
  skeleton.ts) by their rest poses, so `poseSkeleton()`, the motion
  capture, the animator and the fight clips drive him unchanged. The
  fingers stay closed in a fist pose for now (no finger bones), or the
  hands are re-weighted onto finger bones of our own.
- **His look**: the colour texture on the city's flat toon shading with
  the ink outline, as every figure; the normal map kept for the shading's
  detail on the desktop, left off on phones.

## Phase 2: the player on foot (to do)

- Degen on foot, at the wheel, on the bikes, in the kart and boats is the
  model; other players, the crowd and the Fight Club's fighters stay the
  code body (one instanced body for hundreds).
- The phone tier, the budgets (`npm run budget`: a new row for the model)
  and `?bench` before and after; the smoke run.

## Phase 3: his clothes (to do)

- The suit, shirt and tie, the cap, the shades and the chain made for the
  model (fitted to his base layer, weighted as his skin), in the art's
  look; then the rest of the wardrobe moved over a piece at a time, with
  the clipping tests run on the new body.

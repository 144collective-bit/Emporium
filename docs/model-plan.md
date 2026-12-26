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

## Phase 1: him in the lab (built 2026-12-26, for the owner's look)

- **`?anim&model=meshy`**: the lab with him as the new figure, the code
  figure beside him as the old (`compare=0` alone; `nmap=0` leaves his
  normal map off). Every program drives him: the motion capture's idle,
  walk and run, the fight's clips, the guns' aim on `reachArm()`.
- **`meshy-degen.ts`** (the view): the model in its own chunk
  (`loadMeshyDegen()`, through `lazy()`), three's GLTFLoader with the
  meshopt decoder; `createMeshyDegen(src, { light })` hands back a `Degen`
  (character.ts): the game's skeleton (`makeSkeleton()`), his mesh bound to
  it at rest, `update()` posing it with `poseSkeleton()`. One draw call;
  the city's toon material (`toon()`) on his colour texture, his normal map
  on the desktop only (`light` leaves it off); the ink outline is the post
  pass's, as every figure's.
- **`meshy-rig.ts`** (the rules, DOM-free, on `DOM_FREE`): `retarget()`
  turns Meshy's bones into the game's rest pose (the A-pose's arms brought
  down to hang, the feet ahead), skins the mesh into it on the CPU, scales
  him so his head's joint is at the game head's height over his soles (his
  crown then about where the code figure's is), moves each bone's share of
  the mesh so its joint lands on the game's joint, sets his soles on the
  ground, and gives each Meshy bone's weight to its game bone, by side
  (`gameBone()`: the game's `R` bones are on +x, Meshy's `Left`). The
  fingers take no weight: his hands stay open whatever the grip.
- **Tests** (`tests/meshy-rig.test.ts`): the bones' map, a little A-posed
  rig's joints landing on the game's with the arm hanging, and the real
  model: every bone mapped, on the ground, his crown the code figure's,
  no A-pose left, every vertex's weights whole.
- **Left for later:** finger bones (the grip shows on the code figure's
  hands, not his); the body's shading is blotchy in places (Meshy's own
  shading in the texture and toon bands on the body's lumps, with or
  without the normal map), mostly under his clothes once Phase 3 dresses
  him.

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

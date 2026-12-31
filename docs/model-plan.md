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
  (`loadMeshyDegen()`), read by `glb.ts` (since Phase 2) with the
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
  fingers take no weight: his hands stay open whatever the grip (they
  close since Phase 4's second polish).
- **Tests** (`tests/meshy-rig.test.ts`): the bones' map, a little A-posed
  rig's joints landing on the game's with the arm hanging, and the real
  model: every bone mapped, on the ground, his crown the code figure's,
  no A-pose left, every vertex's weights whole.
- **Left for later:** finger bones (the grip shows on the code figure's
  hands, not his); the body's shading is blotchy in places (Meshy's own
  shading in the texture and toon bands on the body's lumps, with or
  without the normal map), mostly under his clothes once Phase 3 dresses
  him.

## Phase 3: his clothes (built 2026-12-26, for the owner's look; done before Phase 2, the owner's pick)

- **He wears the wardrobe** that's there, every outfit, rather than new
  clothes made for him: `createMeshyDegen(src, { outfit })` builds the
  outfit's pieces on the same skeleton through `createDegen()`'s new
  `Fit` (character.ts; without one, every other figure is built as
  before). Left off: the code figure's own body (`head`, `mask`,
  `features`, `fingers`, `hands`, `fists`, the hair, a character's head and
  gloves); his Meshy head and hands are his own.
- **The hats, shades and face gear fitted to his head** (`fitHead()` in
  meshy-rig.ts): each point scaled about the head bone so the code head's
  crown (its points above the head bone) fills his, middles and tops met,
  by its weight on the head (the shades' chain only partly).
- **His body hidden under the clothes** (`coveredBy()`, `uncovered()`):
  the garments that cover the body (not the head's pieces, the hands',
  the lenses, the chain or the marks) laid into a 1 cm grid at rest; a
  body vertex is under them with cloth within `COVER_OUT` (5 cm) outside
  it or `COVER_IN` (7 cm) inside it (where his body comes through), never
  his head or hands; a triangle goes once two of its corners do. (Seen closer in
  Phase 4: a scrap of his body shows at the left shoulder, and the collars
  stand off his thinner neck. Both go with the new suit.)
- In the lab, `?anim&model=meshy` dresses him in the outfit (`outfit=`,
  `wear=` as for the code figure); `bare=1` takes his clothes off.
- **Tests:** the cover (cloth just outside, coming through, too far, to
  the side, skipped), the triangles, the head fit.
- **Left for later:** a white ring of the shirt's collar shows round his
  neck from behind (his neck is thinner than the code neck the collars
  fit); his hands still don't close (no finger bones). (Bare forearms, the
  tee, were the code skin tone and his hands Meshy's paler two, with a scrap
  of the sleeve painted on his picture at each wrist. Since 2026-12-30 his
  hands and wrists are in one skin, the arms', whatever he wears:
  `bareShare()`, `evenHands()`. Under a sleeve his wrist is hidden from just
  above its end, `sleeveEnd()`: it came through the shirt's and the
  blazer's.)

## Phase 4: the clothes remade from the owner's model (built 2026-12-26, for the owner's OK)

The owner (2026-12-26): "polish and remake his clothes. The hat doesn't
look the same as the drawing. Pull in the shapes of his clothes from the
mesh model and integrate it in fully." The owner's answers:

- **Cut from the owner's own model** (the uploaded Meshy mesh, 461k
  triangles, clothes and body one skin), not made again; the arm bent
  round the bag takes its sleeve from the other one, mirrored.
- **Recolourable:** the model's shapes and lines, any colour, starting in
  the drawing's.
- **The clothes first, then the city** (Phase 2 after this).
- **The cap first, then stop** for the owner's OK before the rest.

**The cap** (`src/assets/models/degen-clothes.glb`, 108 KB, meshes `cap`
and `cap-word`):

- **Cut out** by its colour in the model's texture (one piece, one clean
  edge), the edge smoothed, brought down from 37k to about 6,400 triangles
  with its lip, the rim turned in to his head so no gap shows from below.
- **Seated** on his head: turned back 0.39 rad (the model looks to one
  side), 0.69 of the model's size, level, its rim about 3 mm off his head
  all round.
- **Any colour:** one map, not a picture. Its red is the cloth's shade
  (the model's seams, worked out on the surface, near black), its green
  the word's white; `cloth()` in meshy-degen.ts draws an outfit's colour
  through it. One draw call.
- **The word** as the drawing has it: big white letters taken from the
  drawing itself, filling a box with a thin dark outline (the code cap's
  box is outlined in white). The model's own lettering, a misspelt real
  brand, is taken off the map and covered; never bring it back.
- **A merch mark** picked for the hat is printed in the empty box in the
  word's place (`hatPrint()` in character.ts).
- The cap worn back to front and the fitted cap are still the wardrobe's;
  the code figure and the crowd keep theirs.
- **Tests:** the cap's place on his head, the word's on its front, the
  file's size and triangles (`tests/meshy-rig.test.ts`).

The owner OK'd the cap (2026-12-26): "Cap is good, do the rest", all in
one go.

**The rest of the outfit** (the same file, about 500 KB with the cap;
built 2026-12-26, for the owner's OK). Meshes `suit`, `cuff`, `buttons`,
`trousers`, `shoes`, `gaiter`, `shades`, `lenses`, `chain`, about 29,000
triangles:

- **Cut out** where one garment ends and the next begins. The model's
  clean half (the arm without the bag) is turned to face front and
  mirrored, so both sides are the same; what the bag hid of the front is
  filled in from the cloth round it, the lapel and the V drawn on.
- **Onto the game's bones:** the model's pose is taken out (its lean, its
  toes turned out), each part laid along the game's own joints. At runtime
  each point takes the wardrobe's own weights (`weigh()`); the second uv
  says how far a point is sleeve rather than body, so the skirt and the
  pocket flaps never ride with an arm (`jacket()` in meshy-degen.ts).
- **The drawing's ink lines** (the sleeves' seams, the lapels, the collar,
  the flaps, the trousers' stripe, the shoes' welts) are found where the
  model's surface folds and drawn dark in the map.
- **Any colour:** one map (red the shade, green the shirt, blue the tie),
  each part's colour on its points: `suiting()`, one draw call for the
  suit, trousers, shoes, gaiter and the shades' frame together.
- **The tie** has the drawing's broken diagonal maze, on a dark shade of
  the tie's own colour.
- **The gaiter:** the balaclava's neck, folded, down inside the collar.
  It closes the gap at his collar, the balaclava's ragged edge and the
  scrap of body at the shoulder (Phase 3's faults).
- **The shades:** built to the outline and the curve measured off the
  model, the arms along his head; **the chain** from the hinge down his
  cheek and into the collar, as drawn.
- **Polished** (the owner's picks, 2026-12-26: the tie and shades, the
  neck and collar, the suit's fit and shoulders; the colours left as they
  are): the tie's maze and the lenses' brown-black smoke with two pale
  streaks (`lens()`) after the drawing; the shirt collar's points inked,
  the lapel's edge and the back of the collar cleaned; the gaiter fuller,
  its folds darker (the second uv's other half is a point's shade); the
  sleeve handed over to the arm across the whole shoulder, so it slopes.
- **Polished again** (the owner's picks, 2026-12-27: colours like the
  drawing, the balaclava and face, hands that grip, the jacket's details):
  his starting colours swapped for the drawing's under the city's bluish
  light (`DRAWN`: a grey charcoal, a softer red; any colour picked is worn
  as picked); his head's texture painted again (charcoal cloth, the eye
  opening inked and fuller at its ends, the nose drawn, warmer skin on his
  face and hands), Meshy's metal and roughness picture dropped from
  `degen-base.glb` (toon shading never read it); his fingers and thumbs on
  the game's finger bones (`withFingers()`, `fingerShare()`), those bones
  moved to his joints (`placeFingers()`), so a grip closes his hands; a
  pocket square (`square`, `welt`), no white inside the back collar,
  lighter lines under the arms. Seen in the lab with a rifle; at a
  steering wheel in Phase 2.
- **The shades lowered** (the owner's call, 2026-12-27: "to match the
  image"): 1.15 cm down, their arms and chain with them, so skin shows over
  the frame and its bottom sits on the eye opening's lower edge, as drawn;
  his brows trimmed to stay behind the frame.
- **When they're worn:** the suit and its trousers for the wardrobe's suit
  (a printed suit is still the wardrobe's), the shoes for dress shoes, the
  shades for the classic style and its chain. The rest of the wardrobe is
  as in Phase 3.
- **Never brought over:** the model's brand lettering, the brow mark, the
  gummy bag.
- **Checked in the lab** (`docs/characters-shots/meshy-suit.png`): standing, running, crouching, with the rifle,
  recoloured, and in the hoodie.
- **Tests:** the parts' places, both sides the same, the weights of the
  sleeves and the skirt, the triangles.

## Phase 2: the player in the city (built 2026-12-27, for the owner's look)

- **He's the model wherever he's you:** on foot, at the wheel, on the
  bikes, in the kart, in the boats, in the fitting room and on the
  character screen, and as Degen in his films. Other players, the crowd,
  the soldiers, the other racers and the Fight Club's fighters stay the
  code body, and so is he as a character with a head of its own.
- **`playerfig.ts`** is the hook: index.ts fetches him once the
  city's up (`playerMaker()`, handed to `setPlayer()`) and walk.ts `remake()` dresses him again as the
  model; `playerDegen(outfit)` makes him. Until he's in, and if he fails to
  load, he's the code figure.
- **`glb.ts`** reads the two model files in place of three's GLTFLoader,
  which pulled about 3 KB of three.js into the boot (over its budget).
- **His hands:** closed on a wheel, and turned palm down over a bike's
  bars (skeleton.ts `holdOn()`), for every driver and rider with either body.
- **His pictures' sizes** (`SIZES`): 21 MB of graphics memory on a desktop
  (66 as the files hold them), 9 on a phone, with no difference seen up
  close. The two files are 1.06 MB to fetch, after the city's up.
- **Measured** at the garage's forecourt, before and after, on a phone's
  tier: about the same draw calls (436 both times) and 5% more triangles;
  dressing him takes about 40 ms in the test browser. The boot stays inside
  its 775 KB.
- **Tests:** `tests/playerfig.test.ts` (the files' reader, which outfits he
  wears as the model, his hands on a wheel and on bars).

## Phase 5: his arms (built 2026-12-30, for the owner's look)

The owner: "they seem too long and hang a little like an ape". Two causes:

- **Too long.** `retarget()` put his joints on the game's, whose arm is 31%
  longer than the model's own, shoulder to wrist (the forearm 41%), so his
  hands hung by his knees. Now what's drawn has his own length
  (`degenarms.ts`, DOM-free): his body and every garment are shortened at
  rest (`shorten()`), and each frame the drawn arm is worked out from the
  game's bones (`fitArm()`, `ownArms()`). The bones stay
  the game's, so guns, wheels, climbs and the first person's arms are as
  they were. A hand holding on to something (placed by `reachArm()`, on a
  wall or a rail by `HOLDS`, or with something put in it) is exactly where
  the game's is: the elbow straightens first, and only what's still out of
  reach stretches the arm.
- **Elbows wide.** The idles' actor stands with his elbows out and his hands
  turned back. `STANCE` (animator.ts) now brings the arms most of the way to
  hanging by his sides: everyone on the motion capture, other players too.

Everyone else's after his (2026-12-30, "Fix everyone's arms"): other players,
the crowd, the fighters and Degen with his fists up.

- **The code body** keeps its shapes; the bones it's drawn by shorten them.
  `degenarms.ts` loads after the boot (with the crowd pack) and hands itself
  to who draws figures through `ARMS` (skeleton.ts), so a figure made before
  it's in takes the shorter arms at its next pose.
- **Fists.** A closed hand that isn't hanging is exactly where the fight has
  it, so a punch lands on what it hits and a guard is where it was. It's
  Degen's own model's rule too.
- **The crowd** has it baked into its rows (`crowdArms()`): walking, standing
  and talking the arms are free; on a phone, bars, oars or a club the hands
  are where they were.
- **Letting go.** A hand put on something close by was left marked as holding
  after it let go, its arm long for good; `set()` (poses.ts) clears it now.

# Fab animations: the Fight Club from capture

Written 2026-12-20 on the owner's call: bring free animations from the
owner's Fab account into Sector 7, the Fight Club's moves first, on the
Unreal mannequin skeleton. One phase at a time with the owner's sign-off.
Keep this plan and its row in `docs/plans.md` up to date.

## What the owner asked for

- Free animations from Fab (fab.com) used in the city, starting with the
  Fight Club: the punches, kicks, blocks, hits, knockdowns and get-ups.
- The clips are on the Unreal mannequin (UE4 / UE5 Manny and Quinn).
- "Degen's ready": build once the first files are in.

## Where it stands (read from the code, 2026-12-20)

- Every captured move in the city is CMU's motion capture: BVH files in
  `assets/mocap/cmu/`, listed in `assets/mocap/takes.json`, retargeted by
  `npm run mocap` (`scripts/mocap.mjs` → `mocap-build.ts`, CMU's joint
  names) onto Degen's 22 body bones and baked into packs
  (`src/data/mocap/clips*.bin`, `loadMocap(pack)`). See
  `docs/guide/animation.md`.
- The Fight Club's fighters (`fight-figure.ts`): the legs round the ring are
  the animator's on that capture; everything else (the guard, the seven
  moves, block, the hits, stagger, knockdown, down, get-up, taunt, victory:
  `ClipId` in `fight-anim.ts`) is keyed by hand on the rig's `Pose`. A
  move's clip is exactly the move's frames in `fight-sim.ts` (`MOVES`:
  start-up + active + recovery at 60 Hz), the strike at full reach on the
  first active frame; the feet are planted by `fightfeet.ts`.
- Nothing reads FBX, and nothing knows the mannequin's bone names.

## Licences (read each listing)

- A free price is not a free licence. Most free Fab items are under Fab's
  **Standard licence**: fine in a game, but the files may not be handed out
  on their own. The repository is **public**, so those source files never
  go in git: they sit in `assets/mocap/fab/`, git-ignored, and only the
  baked pack is committed (the baked clips are Degen's bones at 30 fps, not
  the source files).
- **CC0 / CC-BY** items may be committed (`assets/mocap/fab-cc/`); CC-BY
  is credited by name in the hub's Settings > Game > Credits, as CMU is.
- **Personal** (non-commercial) and **Unreal-Engine-only** items are not
  used.
- Every Fab file used is listed in `assets/mocap/CREDITS.md`: the listing's
  name, its creator, its licence.

## The clips to find (the owner, on Fab)

One pack for all of them if one exists (one actor, one style), on the UE
mannequin, FBX, in place (no root motion, or root motion we strip):

| Fight clip (`ClipId`) | Look for |
|---|---|
| `guard` | boxing / fighting idle, looped |
| `jab`, `cross`, `hook`, `uppercut` | lead jab, rear cross, lead hook, rear uppercut |
| `frontKick`, `roundhouse` | front (push) kick, roundhouse kick, right leg |
| `dodge` | slip / duck / weave |
| `block`, `blockHit` | guard up (raise and hold), a hit taken on the guard |
| `hitHead`, `hitBody`, `stagger` | hit reactions: head, body, a big stagger |
| `knockdown`, `down`, `getup` | knocked down, lying, getting up |
| `taunt`, `victory` | a taunt, a win |

Steps forward, back and to the side are welcome but not needed (the legs
round the ring stay on CMU's capture).

## How it's built

- **The importer.** A Node step reads the mannequin's FBX (three's
  `FBXLoader` run headless in `scripts/`, or Blender's `bpy` if that
  proves more faithful: chosen on the first real file) and writes the same
  `Bvh` shape `bvh.ts` gives, so `mocap-build.ts` retargets it as it does
  CMU's. A second bone map, `UE_MAP` (pelvis, spine_01-05, neck_01, head,
  clavicle, upperarm, lowerarm, hand, thigh, calf, foot, ball), and the
  mannequin's bind pose as its rest (it's an A-pose, not CMU's T-pose;
  centimetres, Z up). A take in `takes.json` says `rig: "ue"`.
- **Its own pack.** The fight's takes go in `pack: "fight"` →
  `clips-fight.bin`, fetched when a fight or the sparring demo starts
  (`loadMocap('fight')`), so walking and the boot carry nothing more.
- **Timed to the rules.** Each move's take is cut and warped to its move's
  frames: a `strike` mark in `takes.json` on the frame of full reach goes
  to the first active frame, the start and end on the guard; nothing in
  `fight-sim.ts` changes, and the tests hold the timing.
- **Played whole.** `fight-figure.ts` plays a fighter's clip from capture
  on every bone, the feet still planted by `fightfeet.ts`, crossfades as
  now; the keyed clips stay as the fallback until the pack has loaded.
- **Measured.** `fightrubric.ts` and `human.ts` hold the captured clips to
  the same bands as the keyed ones (the hips lead, no sliding feet).
- **Rules and view split** as everywhere: the importer and the warp are
  DOM-free and tested; `tests/mocap.test.ts` checks the fight pack against
  the pipeline where the sources are present (they aren't in CI when
  they're Standard-licensed: then the test reads the committed pack's
  shape and its marks only).

## Build order

### Phase 0: the files (the owner)

- Pick the clips above on Fab, check each licence, download the FBX
  (UE mannequin) and get them to this session: attach your computer's
  folder through Remote Control, or (CC-licensed only) upload them to the
  branch on GitHub.

### Phase 1: the importer and the pack

- FBX → `Bvh`, `UE_MAP`, `rig: "ue"`, the `fight` pack, the git-ignored
  folder, credits. The lab's clip picker plays the new takes on Degen.
  Done when every take stands, walks its hands and feet where the source
  does (within 2 cm at Degen's scale) and the pack's size is in the
  `mocap` budget row.

### Phase 2: timed to the fight

- The cut, the warp and the `strike` marks; the mirror for the left-led
  stance; the rubric's rows.

### Phase 3: the fighters on capture

- `fight-figure.ts` plays the captured clips, keyed as the fallback; the
  sparring demo and a bout checked by eye and by `npm run smoke`.

### Phase 4: the finish

- The phone tier (the pack fetched only in a fight), `?bench` in the
  ring, the credits, `docs/guide/combat.md` and `animation.md` brought up
  to date, this plan's row.

## Open for the owner

- The pack(s) on Fab: send the listing names before downloading if you'd
  like the licences read together first.
- After the fight: the same importer can bring Fab dances to the emotes,
  sitting to the rides and benches, and acts to the crowd.

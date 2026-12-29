# Where the recordings come from

Every recording here is CC0 1.0 (public domain): free to use for anything, no
credit needed. Credited anyway. Nothing that isn't CC0, or the owner's own,
goes in this folder (`docs/sound-plan.md`).

**The Free Firearm Sound Library** (2014), recorded and created by Ben
Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney. Licence: CC0 1.0. Taken from
<https://github.com/buddingmonkey/FreeFirearmsSFXLibrary>, a mirror with its
CC0 licence; also listed as CC0 at
<https://opengameart.org/content/the-free-firearm-sound-library>.

The guns are cut from it by `scripts/make-gunsounds.mjs`, whose
`CUTS` table says which take (the library's own file name) each one is:

| Files | Takes |
|---|---|
| `rifle-1..3`, `rifle-far` | C_28P, C_17 |
| `smg-1..3`, `smg-far` | G_31P, G_13 |
| `shotgun-1..2`, `shotgun-far` | H_21P, H_15 |
| `dmr-1..2`, `dmr-far` | W_29P, W_23 |
| `revolver-1..2`, `revolver-far` | V_27P, V_21 |
| `burst-1..2`, `burst-far` | D_32P, D_25 |
| `lmg-1..3`, `lmg-far` | M_21P, M_23 |
| `magout`, `magin`, `bolt`, `empty` | D_5, D_4, D_14, D_16 |
| `shell`, `pump` | H_3, H_6 |
| `cylout`, `cylempty`, `cylin`, `cylshut` | V_11, V_3, V_18, V_12 |

**25 CC0 bang / firework SFX** (2019) by rubberduck: recorded fireworks.
Licence: CC0 1.0. <https://opengameart.org/content/25-cc0-bang-firework-sfx>,
taken from the mirror <https://github.com/zuujis-cc0/opengameart-sound-effect-9>.
`scripts/make-blasts.mjs` slows them to a grenade's size and lays them over the
roll of the first library's H_15, slowed too:

| Files | Fireworks |
|---|---|
| `blast-1`, `blast-far` | cannon_02 |
| `blast-2` | bang_09 |
| `blast-3` | bang_01 |

Looked at and left out: "Muffled Distant Explosion" (a drum, not an explosion)
and the "Tiny Naval Battle Sounds Set" (where one of its explosions came from
was once in question).

**Footsteps, hits, voices, doors, cars, water and the city's background.**
Cut by `scripts/make-citysounds.mjs`, whose `CLIPS` and `LOOPS` tables name every
file each one is made of. The packs are all CC0 1.0 on OpenGameArt
(<https://opengameart.org/content/...>), taken from the mirrors
<https://github.com/zuujis-cc0/opengameart-sound-effect> and its numbered
siblings; Kenney's and Freesound's from the npm package `game-sound-effects`
(<https://github.com/ChrisWu132/game-sfx>), which gives each file's page and
licence. "Layered" is two or more recordings laid over each other.

| Files | From |
|---|---|
| `step-stone`, `step-dirt` | Fantozzi, "Fantozzi's Footsteps (Grass/Sand & Stone)" (`fantozzis-footsteps-grasssand-stone`): six steps on each |
| `step-gravel` | Corsica_S, cut by qubodup, "42 Snow and Gravel Footsteps" (`42-snow-and-gravel-footsteps`): gravel with a little snow on it |
| `step-grass` | Kenney, "Impact Sounds" (kenney.nl), layered with leaves from TinyWorlds, "Different steps on wood, stone, leaves, gravel and mud" (`different-steps-on-wood-stone-leaves-gravel-and-mud`) |
| `step-wood` | rubberduck, "100 CC0 SFX #2" (`100-cc0-sfx-2`), and TinyWorlds' wood |
| `step-metal` | Layered: Fantozzi's stone, and light metal from Kenney's "Impact Sounds" |
| `step-wet`, `air`, `thunder`, `loop-fountain` | rubberduck, "100 CC0 SFX #2" (its page doesn't say how they were made); `thunder-2` is the first one slowed |
| `flesh`, `neck`, `gib` | qubodup, "Impact" (`impact`); Independent.nu, "8 wet squish, slurp impacts" (`8-wet-squish-slurp-impacts`); Zane Little Music, "Deep Bone Crack/Break SFX" (`deep-bone-crackbreak-sfx`), layered |
| `punch`, `kick`, `fall` | "37 hits/punches", sent in by qubodup (`37-hitspunches`); qubodup, "Punch" (`punch`); Kenney's "Impact Sounds" |
| `grunt` | qubodup, "15 vocal male strain/hurt/pain/jump sounds" (`15-vocal-male-strainhurtpainjump-sounds`) |
| `death` | HaelDB, "Male Grunt/Yelling sounds" (`male-gruntyelling-sounds`; CC0 or OGA-BY 3.0: CC0 taken) |
| `grab`, `fence` | Kenney's "Impact Sounds" and Jordan Irwin, "Thwack Sounds" (`thwack-sounds`); chains from rubberduck, "80 CC0 RPG SFX" (`80-cc0-rpg-sfx`) |
| `clang`, `clank` | rubberduck, "100 CC0 metal and wood SFX" (`100-cc0-metal-and-wood-sfx`), "75 CC0 breaking / falling / hit sfx" (`75-cc0-breaking-falling-hit-sfx`) |
| `car-door`, `horn`, `bump` | GGBotNet, "Car Sound Effects Pack (Low Quality)" (`car-sound-effects-pack-low-quality`), recorded on a phone; `bump` layered with Kenney's |
| `house-door` | qubodup, "Door Open, Door Close Set" (`door-open-door-close-set`) |
| `splash` | "6 short water splashes" (`6-short-water-splashes`, from pdsounds.org) and rubberduck, "100 CC0 SFX" (`100-cc0-sfx`) |
| `bird` | pauliuw, "Forest bird sounds" (`forest-bird-sounds`), and "Bird chirping sounds" (`bird-chirping-sounds`) |
| `loop-crickets` | syncopika, "cricket sounds" (`cricket-sounds`) |
| `loop-rain` | Ylmir, "Rain (loopable)" (`rain-loopable`): rain at a window |
| `loop-water` | jasinski, sent in by qubodup, "Beach Ocean Waves" (`beach-ocean-waves`) |
| `casing` | Freesound: Anthousai (337234, 337235), Yin_Yang_Jake007 (406091) |
| `owl` | Freesound: howebzar (415153), nigelcoop (72718) |
| `loop-traffic` | Freesound: jjjeahh (319184), 13GPanska_Kubinova_Karolina (378258) |
| `loop-road` | Freesound: Jeffreys2 (325246), cliftonmcarlson (251960) |
| `loop-generator` | Freesound: DiscoveryME (367175) |
| `loop-skid` | Freesound: martian (178889) |

The engines', cut by `scripts/make-engines.mjs` (CC0 1.0, OpenGameArt, the same
mirrors), each held at one note and looped:

| Files | From |
|---|---|
| `loop-idle`, `car-start`, `car-stop` | GGBotNet, "Car Sound Effects Pack (Low Quality)" (`car-sound-effects-pack-low-quality`), a car recorded on a phone |
| `loop-revs` | Yaroslav_Novikov, "Moving car sound" (`car-1-1`), a car going by, layered with `loop-idle` at twice its speed |
| `loop-cycle` | AntumDeluge, "Bicycle Sounds" (`bicycle-sounds`), the spokes of a bicycle's wheel |

The aircraft's are from Freesound, by way of the five-second clips in ESC-50
(<https://github.com/karolpiczak/ESC-50>, its `audio/`). The collection as a
whole is CC BY-NC, and its `LICENSE` file gives each clip's own licence; only
single clips under CC0 were taken:

| Files | From |
|---|---|
| `loop-prop` | Freesound: cliftonmcarlson, "Propeller Plane" (251971): CC BY in that file, CC0 on its own page now |
| `loop-jet` | Freesound: mffm, "Airliner Flyby.wav" (235956), CC0 |
| `loop-heli` | Freesound: senorstudy, "Small Helicopter Takes Off" (172649), CC0 |
| `loop-chopper` | Freesound: altfuture, "Helicopter Fly By" (175000), CC0 |

Left out: UncleSigmund's "plane.wav" (36929), CC0 in that file but CC BY on its
own page.

Looked at and left out: a seagull pack (taken from somebody's video), dog barks
(done with a mouth, or not CC0), "wind1" (synthesised), and the packs whose own
page couldn't be found to check. So the gulls, the dogs and the wind are still
made by `sound.ts`.

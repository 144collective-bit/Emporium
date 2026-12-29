# Where the recordings come from

Every recording here is CC0 1.0 (public domain): free to use for anything, no
credit needed. Credited anyway. Nothing that isn't CC0, or the owner's own,
goes in this folder (`docs/sound-plan.md`).

**The Free Firearm Sound Library** (2014), recorded and created by Ben
Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney. Licence: CC0 1.0. Taken from
<https://github.com/buddingmonkey/FreeFirearmsSFXLibrary>, a mirror with its
CC0 licence; also listed as CC0 at
<https://opengameart.org/content/the-free-firearm-sound-library>.

Everything but the blasts is cut from it by `scripts/make-gunsounds.mjs`, whose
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

# The video editor (`?editor`)

Part of the project guide (`CLAUDE.md` is its index). Its plan, with the
owner's picks and its phases, is `docs/editor-plan.md`.

- **Where:** `/?editor` on a pull request's preview or a local build; on
  degenemporium.com it's the game as ever (`directorOpen()`,
  directorgate.ts, asked in CityMap.astro). It opens over the page with no
  city behind it (`createEditor()` instead of `go3d()`), the page made
  inert.
- **Nothing is uploaded.** Files are read on the device, the export's made
  there. Music has to be the owner's to use; the panel says so.

## The files (`src/scripts/editor/`)

- `cut.ts` (DOM-free): the cut. Whole frames at 30 a second; video
  channels listed front first, then sound's; `put()` is the one way a clip
  lands (clear: where it is; on another: in beside it, the rest pushed only
  as far as they must be). Every change returns a new cut; undo keeps the old
  ones. `picturesAt()` and `soundsIn()` are what's seen and heard.
  `cleanCut()` reads one back. At most 10 minutes, 6 channels of a kind, 400
  clips.
- `mix.ts` (DOM-free): which part of a decoded piece is heard and when
  (`pieceOf()`), the limiter's curve, the waveform's peaks.
- `project.ts` (DOM-free): a project as one `.s7cut` file, its media in it.
- `media.ts`: a file opened (mediabunny on WebCodecs): its frames and sound
  by time, its thumbnails and peaks. A file this browser can't play says why
  (`CantOpen`).
- `draw.ts`: a frame drawn and a piece of sound played, used by the player
  **and** the export, so they match. A new effect goes here once.
- `player.ts`: a still, or playing: the sound's clock is the time, the
  pictures keep up. `Reel` reads a clip's frames ahead, `Feed` its sound.
- `export.ts` (its own chunk): every frame drawn and encoded to H.264, the
  sound mixed whole (OfflineAudioContext) and encoded to AAC, faststart.
- `store.ts`: IndexedDB `degen-editor`: the cut, its files, and the inbox
  director's mode's "Send to editor" puts films in. No part of the game's
  save or its backup. Files no clip or list needs go when the editor opens.
- `ui.ts`: the screen, its CSS and its input. A drag always works from the
  cut as it was picked up (`drag.was`), so what it pushed comes back.

## The library

mediabunny and `@mediabunny/aac-encoder` (MPL-2.0, pinned) are chunks named
`media-*` (astro.config.mjs), on a budget of their own (`mediaJs`). The AAC
encoder is fetched only by an export in a browser that has none (Chrome on
Linux, Firefox).

## Keys

Space plays; the arrows step a frame (Shift: a second); Home and End; S
splits; Delete removes; Ctrl+Z, Ctrl+Shift+Z; Ctrl+D copies; + and - zoom
(or Ctrl and the wheel). On a phone a tap picks a clip, then it drags; an
unpicked one scrolls the timeline.

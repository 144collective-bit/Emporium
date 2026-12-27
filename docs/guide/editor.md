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
  A title is a clip with no file (`Clip.title`, `media: ''`). `joinOf()` is
  a clip's join to the one before as it plays (null when they don't touch,
  or for a flash or dip within `DIP_GAP` of another: the flash rule), `spanOf()` the
  frames it's on for with its crossfades, `soundsIn()` each sound's level as
  points: fades, joins and the drop under other sound in one line.
  `JOINS` is each join's name, first length, whether both clips are on right
  through it (`both`) and whether it flashes: a new one goes there, in
  `moveIn()` or `washIn()`, and in ui.ts's `JOIN_INK`.
- `title.ts` (DOM-free): what a title says, its looks, and where its words go
  in a frame of any size (`layTitle()`).
- `effects.ts` (DOM-free): the effects as numbers: a clip's `Look` (its ten
  parts, `PRESETS`), how a picture moves through an action join (`moveIn()`),
  a flash's light (`washIn()`), a shake. All worked from the frame's number,
  never the clock or chance.
- `fx.ts`: those numbers drawn: one WebGL shader over a clip's picture laid
  out in the frame. A clip with no look and no action join never goes near
  it. With no WebGL, looks are left off and joins only slide and scale.
- `beats.ts` (DOM-free): the beat in a piece: how hard it hits (`Hits`, as
  it's decoded, with the peaks), its tempo, the run of beats (`findBeats()`).
  Not kept in the cut: only that a clip's are marked (`Clip.beats`).
- `letters.ts`: a title drawn as a see-through picture the size of the frame,
  kept until it changes; the fonts and the logo fetched first (`lettersIn()`).
- `mix.ts` (DOM-free): which part of a decoded piece is heard and when
  (`pieceOf()`), a level picked up part way (`levelsFrom()`), the limiter's curve, the waveform's peaks.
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
  cut as it was picked up (`drag.was`), so what it pushed comes back. The
  panel isn't painted while it's pressed (`pressing`), so a click lands.

## The music (`src/scripts/music/`)

Apart from the editor, as the game's cut scenes are to play it too.

- `synth.ts` (DOM-free): plays a list of notes. The sounds are `PATCHES`
  (waves through a low pass), `STRUCK` (keys, bells) and `DRUMS`; then the
  dip under each kick, the echo, the room, the lift that keeps it clear on
  a small speaker (`LIFT`), one loudness for every track (`LOUD`, about -15
  LUFS) and rounded peaks (`PEAK`). `play()` is a generator, so the page
  can breathe; `wavOf()` makes the file.
- `tracks.ts` (DOM-free): `TRACKS`, each its tempo, scale, chords and
  `bar()`, the notes of a bar at how full it is (`shapeOf()`: 1 the way in
  and the lull, 2 going, 3 all of it). `scoreOf()` writes one out at a
  length and lands its last chord with 2 seconds or so to ring; `easy` keeps
  one gentle at its end or all through. A new one
  is a line in `TRACKS`: the tests hold it to its scale and its bars.
- `worker.ts`: one made for a cut scene, off the page's own thread
  (`docs/guide/film.md`).
- `make.ts`: one made a little at a time; a second or two for half a minute.
- In the editor: the Music tab in `ui.ts` (`made()`, `hear()`, `addTune()`),
  `addMusic()` in `cut.ts`, and `Media.beat`, how long its beat is, which
  `beatsIn()` marks from instead of `findBeats()`. A track added is a WAV
  among the files like any other, so it's kept in a project.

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

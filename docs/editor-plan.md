# The video editor (plan)

The owner's call (2026-12-25): "can we create an editor where I can add
music, snippets video in channels and add transitions and effects". The
owner's picks:

- **Where it lives:** beside director's mode, its own screen at `?editor`,
  on pull requests' previews and local builds; shut on degenemporium.com as
  `?director` is (`directorgate.ts`). Files stay on the owner's device:
  nothing's uploaded. A preview is deleted with its pull request, so a
  project is saved as a file.
- **Music:** both. Any track the owner has the rights to, added in the
  editor; and original music made in code, for the editor and for the cut
  scenes in the game.
- **Transitions and effects, all four:** clean cuts and fades; action
  transitions; colour and look; neon and glitch.
- **First:** the editor, then the cut scenes' sound. A phase at a time, each
  tried by the owner before the next.

## Phases

### Phase 1: channels, music, trimming, an MP4 with sound (built, merged on the owner's word 2026-12-26)

- **Channels:** video channels (the top one in front) and sound channels, up
  to six of each: hide or mute one, its volume, add and remove.
- **Files:** video (MP4, MOV, WebM), pictures and sound (MP3, WAV, M4A, OGG,
  FLAC) from the device, picked or dropped in; a film from director's mode
  sent straight over ("Send to editor").
- **Clips:** dragged along and between channels, trimmed by either end,
  split, copied, removed; they snap to each other, the start and the
  playhead, and push along rather than overlap. Each has its volume, and a
  picture its fit (whole, or filling the frame). A video's own sound can be
  split off to its own clip. Undo and redo.
- **Watching:** the cut plays with its sound; a playhead to drag; a frame at
  a time.
- **Shapes:** 16:9, 9:16, 1:1.
- **Out:** an MP4 (H.264 and AAC, 720p or 1080p, 30 a second), made on the
  device.
- **Kept:** in the browser as you go, and as one project file with its media
  in it.

### Phase 2: titles, clean cuts and fades (built 2026-12-26, merged on the owner's word 2026-12-26)

- **Titles:** a clip like any other on a video channel, put in front of
  what's there. Words and a small line; four looks (the trailer's cards,
  the menus' pixels, plain, the game's logo), five of the game's colours,
  three places, a size. Kept inside the frame in every shape.
- **Fades:** any clip in from nothing and out to it, its sound too.
- **Joins:** between two clips that touch, a crossfade or a dip to black or
  white, one at a time or on a whole channel. A join moves nothing: a
  crossfade uses what the files have beyond the cut, or holds the last
  frame. Two dips closer than a third of a second are cut straight, so
  there are never more than three flashes in a second.
- **Music under other sound:** a channel set to drop goes to a quarter while
  any other's heard, and comes back after.
- Fixed from Phase 1: "New" cleared the project without asking twice in the
  editor's first seconds; a button pressed straight from a box being typed
  in did nothing.

### Phase 3: action, colour and glitch (built 2026-12-26, merged on the owner's word 2026-12-26)

- **Action joins:** slide, whip pan, zoom punch, flash and glitch beside
  Phase 2's, on one cut or a whole channel.
- **Effects** on any clip or title: five ready-made (punchy, sunset, black
  and white, neon, glitch), then ten sliders to fine tune (brightness,
  contrast, colour, sunset, vignette, grain, glow, colour split, scan lines,
  shake), and one button to put them on the whole channel.
- **Beats:** "Mark the beats" on music finds its beat and marks it; clips
  and the playhead snap to the marks. Music with no steady beat says so.
- **Flashes** (dips too) are held to three in a second across all the
  channels; one too soon after another is a straight cut, and says so. A
  glitch's strips change six times a second at most.

### Phase 4: original music (built 2026-12-26, merged on the owner's word 2026-12-26)

- **Six tracks** written for the city, each worked out in code on the
  device (no recordings, nobody else's music): Night Drive, First Bell,
  Slow Morning, Neon Rise, Full Throttle and Sector 7.
- **Any length**, 6 seconds to 3 minutes: as long as the video by default,
  or 15, 30 or 60 seconds. Each has a way in, a build and an ending of its
  own at that length, its tempo bent a little (7% at most) to land it.
- **The Music tab:** hear one, add one. It goes under the video from the
  start on a clear sound channel, its beats already marked (known from the
  notes, not listened for).
- The game's cut scenes play them in Phase 5.

### Phase 5: the cut scenes' sound (built 2026-12-26, merged on the owner's word 2026-12-26)

- **Music:** Slow Morning as he wakes, Neon Rise at the Emporium, First Bell
  before the first bout (its own bell left out: the bout rings the game's).
  Each is laid so a bar lands on the scene's main cut and its last chord on
  the scene's end, ringing on into the game; a skipped one fades away.
- **Only where the visitor has turned the sound on**, at their volume.
  Sound is never kept from visit to visit, so each scene has its own Sound
  button beside Skip (M on a keyboard; the owner's call, 2026-12-26): nothing
  plays till it's pressed, and it never skips the scene.
- **The city under it:** its own sounds drop, and follow the scene's camera
  shot by shot. The fist bump is heard as it lands.

## How it's made

- `src/scripts/editor/`: the rules (`cut.ts`, `mix.ts`, `project.ts`)
  DOM-free and tested; the media, the player, the export and the screen read
  them. The preview and the export draw from the same rules, so what's
  watched is what's made.
- Reading and writing media is **mediabunny** (MPL-2.0, on the browser's own
  WebCodecs), with its AAC encoder for browsers that have none. They're
  chunks of their own, loaded only by the editor, on a budget of their own
  (`mediaJs`, scripts/budget.mjs): no visitor to the game downloads them.

# Last Standing: a 1 v 1 fighting game (a plan)

The owner's ask (2026-12-06): "a 1 v 1 fighting game. Platform style with characters facing each other." A side-on
versus fighter in the spirit of the classic arcade fighters (two health bars, rounds, a timer, special moves, a
finishing move), but **original throughout**: its own name, fighters, moves, look and words. Nothing is taken from
an existing game (no names, characters, catchphrases, art or sounds), and the finisher is a cartoon knockout, never
gore. The city's "nothing threatening" rule holds: it's a game on a screen, and fighters only ever hit each other.

## The owner's answers (2026-12-06)

| Question | Answer |
|---|---|
| Where | **A test address first**: `?versus` opens the game on its own over the city, as `?fight` opens the sparring demo. A place in the city (the Emporium's Cabinets, main tower T1-4, say "coming soon" now) is a later call |
| Look | **2D comic ink**: side-on, on a canvas, in Degen's style (black ink outlines, flat shading, PulseChain neon), as the Emporium's screen cabinets |
| Modes | **The CPU ladder** (made-up rivals, harder as you climb, a boss at the top) and **two players on one device** (one keyboard split, or two gamepads) |
| Fighters | **A select screen of six**, Degen one of them, each with its own speed, reach and moves |
| How | **Plan first**, for the owner's sign-off, then a phase at a time |
| Name | **Last Standing** (2026-12-06) |
| Roster | **Some to change** (2026-12-06): which to come; not to start building yet |

## Draft names (all copy is draft till the owner says)

- **The game:** *Last Standing* (the owner's pick, 2026-12-06).
- **The six** (the owner wants some changed, 2026-12-06: which, to come): Degen (all-round), **Volt** (fast, short reach, a dash punch), **Brick** (slow, heavy, a throw that
  carries), **Kite** (long legs, kicks, an air kick), **Static** (a trickster, a short teleport), **Ozone** (keeps
  you out: a slow neon orb). **The boss:** *The Landlord* (only on the ladder's last rung; big, slow, hits hard).
- Every name is made up; no fighter is a real person, crew or brand. No numbers on signs; the ladder's rungs are
  portraits, not prices.

## How it plays

- **The stage:** one screen wide and a little more (the camera follows the two, never further apart than the
  screen), a floor line, no platforms to fall from. They always face each other: crossing over swaps who faces where.
- **Buttons (four):** Punch, Kick, Block, Special, and the stick or keys for walk, crouch and jump.
  - Up is jump (straight, or forward and back with the direction); down is crouch (low punches and kicks, a
    sweep); towards with Punch close up is a throw.
  - Block is a button, held: it stops all damage from the front, standing blocks high and mid, crouching blocks
    lows. A block costs nothing but time.
  - Specials: each fighter has **three**, on short motions with the keys or a gamepad (down-towards + Special,
    back-towards + Special, down-down + Special) and on touch as **direction + Special** (no motions on a
    phone).
- **A fight:** best of three rounds, 60 seconds a round (the clock runs in game seconds); a round ends at a
  knockout or the clock (more health left wins, a tie is a draw round). The match's winner gets the finisher.
- **The meter:** fills by hitting and being hit; full, Special with Block is a **super** (one per fighter, big and
  showy, blockable).
- **The finisher:** after the last round the loser wobbles; the winner gets a short window to press the
  finisher's input. It's a **cartoon knockout**: a comic panel slams in ("POW!", "BONK!"), stars spin, the loser
  is sent flying off the screen and lands in a heap, dazed and fine. Miss it and the loser simply drops.
- **Feel:** a fixed 60 steps a second; every move has its start-up, hit and recovery in steps; hit-pause on a hit,
  pushback, juggles limited (one air hit then a fall); small screen shake (none under `prefers-reduced-motion`).

## How it's built (the repo's rules)

- **Rules and view split.** The rules are DOM-free, seeded and tested, and go on `DOM_FREE` in `eslint.config.js`:
  - `versus.ts`: the fight (fighters' states, moves' frame data, hit and hurt boxes, damage, rounds, the clock, the
    meter, the finisher's window); `step(state, inputP1, inputP2)` at the fixed step
  - `versus-roster.ts`: the six and the boss, their sizes, speeds and move lists, as data
  - `versus-cpu.ts`: the CPU's player, seeded, a level per rung
  - `versus-input.ts`: the motion reader (buffered directions to specials)
- **The view only draws:** `versus-view.ts` (the canvas, the fighters drawn as ink-outlined shapes from their pose
  each step, the stage, the HUD: two health bars, the meters, the clock, round pips, "ROUND 1", "FIGHT", "K.O.",
  the comic panels), `versus-ui.ts` (the screens: title, mode, select, ladder, fight, result; keys, gamepads and
  touch; in the arcade kit, `.mk`; every screen closes with Esc or ×), styles in `versus.css`.
- **Loaded only when used:** `index.ts` reads `?versus` and `lazy()`-loads the chunk, as `?fight` loads
  fight-demo.ts. Nothing is added to the boot. No save while it's a test address (no Dorras, no XP); when it gets a
  place in the city it plays on the arcade card as every cabinet does (XP capped a day, a best on the card).
- **Touch:** a stick on the left, the four buttons on the right, `.tc` buttons as the city's; phones upright and on
  their side; 320 to 1440 wide with no sideways scroll.
- **Sound:** off until the visitor turns it on (the city's switch); short made-up hits, whooshes and a bell.

## Phase 1: the fight's rules, and a bare fight on `?versus`

- `versus.ts`, `versus-input.ts`, a first `versus-roster.ts` with **Degen and Volt**; standing, walking, crouching,
  jumping, punches, kicks, block, throw, hits and knock-downs, rounds and the clock.
- `versus-view.ts` and a first `versus-ui.ts`: straight into Degen v Volt, player 2 standing still (a practice
  dummy), the HUD, the round's calls.
- **Tests:** frame data (a move hits only in its active steps), blocking (high, mid, low), facing swaps on cross-up,
  the clock's end, a round's and a match's winner, the same seed and inputs play the same fight twice.

## Phase 2: specials, the meter and the finisher

- Each of the two gets its three specials and its super; the meter; the cartoon finisher and its comic panels.
- **Tests:** each motion reads (and a near-miss doesn't), the meter's gain and spend, the finisher's window.

## Phase 3: the six and the select screen

- Kite, Brick, Static and Ozone, their moves as data; the select screen (portraits, a line each, a colour swap when
  both pick the same fighter).
- **Tests:** every fighter's every move has frame data and a hit box; every fighter can win a round in the sim.

## Phase 4: the CPU ladder and the boss

- `versus-cpu.ts`: blocks, punishes, jumps in, uses specials; harder each rung (reaction steps, how often it
  blocks); the ladder of six then The Landlord; a win or loss screen, continue or quit.
- **Tests:** the CPU at each level against itself finishes fights; a higher rung beats a lower one more often over
  seeded fights; the CPU never reads the player's input before it's pressed (it sees the state only).

## Phase 5: two players on one device

- Mode select: Ladder or Versus. Player 1 on WASD + F G H J (Punch, Kick, Block, Special), player 2 on the arrows +
  1 2 3 0 on the number pad (or , . / and right Shift on a laptop); each gamepad a player; touch is player 1 only
  (a phone is one player against the CPU).
- The keys card for the game lists both players' keys.

## Phase 6: the review

- Every screen at 320, 375, 768, 1024 and 1440 wide, phones upright and on their side; `?fps` before and after (the
  city's frame with the game open: the 3D view under it is paused while it's open); `npm run typecheck`,
  `npm run lint`, `npm test`, `npm run build`, `npm run budget`, `npm run smoke`; shots for the owner.
- Then the owner's call on its home in the city (the Cabinets, T1-4, is the suggestion), a plan of its own.

## Status

- Plan written 2026-12-06. Named *Last Standing*; the roster's changes to come; not started (the owner's "not yet").

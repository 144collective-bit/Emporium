# Walk mode

Part of the project guide (`CLAUDE.md` is its index). Moved here word for word from `CLAUDE.md`;
keep it up to date when what it describes changes.

## Walk mode (3D)

- `src/scripts/city3d/walk.ts`: the playable Degen, over-the-shoulder and
  first-person camera, mouse (pointer lock), keyboard, touch and gamepad
  controls, collisions and door prompts. The walk controls' settings (the
  hub's Settings tab)
  (Look: speed, invert, first person; Hold or toggle for sprint, aim,
  crouch and block, `settings.holds`, comfort.ts; Shooting: "Aim when
  firing" `settings.autoAds` = off / touch / always) are saved under
  `degen-city-walk-v1` in localStorage. The HUD markup (the controls, Run
  and Jump buttons, joystick) is in `CityMap.astro`; `walk.ts` expects every
  `data-walk-*` element to exist.
- **The Emporium's free-run** (Sky Dash, `emporium.md`): on main T20-22 `blocked()` asks complexplan.ts's
  `cxWall()` with `overBars` while a vault is under way and `cxDuck()` (a beam: a wall unless he's crouched or
  sliding); `tryOver()` falls back on `overCx()`, which looks for the course's bars (`cxLows()`) on the tower's
  turned plate with vault.ts's `overAhead()` and turns the way over back into the world. Its ledges are floors to
  `cxFloorAt()`. On its band a jump stops at `cxCeil()` (his head under the slab above), the only ceiling a jump
  meets in the complex. The keys are walk mode's own; nothing in `keymap.ts` changed.
- **Sat in a sim rig** (Sim Rig, `emporium.md`): `placeAt()` takes a `seat` (its middle and his hips' height) and
  sits him on it at once (moments.ts `sit()` with his desk chair's `chairMark()`); he stands up beside it, where he
  was put, as from his desk at home. No key changed.
- **The theatre's seats** (`emporium.md`): complexplan.ts's `seat` hook (`cxSeat()`) is asked next to the park's
  benches for the Sit prompt and the bench moment's mark (`seatMark()`); in the theatre it finds the seat whose
  standing spot he's by, then (`skySeat()`) the sky lounges' and the deck's armchairs. Sit is the bench's own key;
  nothing in `keymap.ts` changed. Sitting puts him on the floor he's on (`groundAt()` from his own height), never the
  one below, and while a seat holds him his feet stay on that floor (`seatFloor`, the mark's `y`): the ground under a
  seat that's a solid reads as the floor below, and he used to sink a floor sitting and stand up on it. F cuts an
  emote under way short for what it does (`act()`), so Sit straight after the club's dance sits him.
- Nothing lifts or glows on hover (the owner's call, with the pins off by
  default); the cursor shows a building is clickable in City view, and
  while walking nothing is hovered (Degen stands on the same ground).
- The over-the-shoulder camera starts 1.7 tiles behind him, 1.6 on an upright screen (the owner's call,
  2026-11: a tight over the shoulder, `WALK_ZOOM` in views.ts, `homeZoom()` in walk.ts; the mouse wheel sets
  it after), its shoulder offset eased on an upright screen so he stays in
  the middle (all of it armed, so the crosshair stays off his head).
- **Squeezed by a seat** (the Emporium's theatre and lounges, `cxSeat()`): stood still where Sit is offered and the
  view so close it hides him (`SEAT_SQUEEZE`, 0.6: a lounge armchair faces out with the glass a fifth of a tile behind
  its sitting spot), the view eases round to the side with room (`SEAT_TURNS`, nearest first); a turn by hand
  (`look()`: the mouse, a drag, the pad's right stick) leaves it alone for 0.8 s (`lookedAt`).
  On the deeds experiment's branch a bungalow's rooms do it too, sooner (`ROOM_SQUEEZE`, 0.85) and all the way round to
  where the room is (`roomYaw`; a jump or a look by hand ends it), and its seats' view may be beside or in front of him.
- **Past the top of a wall or a fence** (`docs/climb-plan.md` Phase 5, climbview.ts `climbCamAz()`): from the
  dismount of a staged climb the wall is between him and a camera behind him, so the camera eases round to the side
  with room (`camSwing`, added to the camera's and the view's heading only: the stick's forward stays `yaw`). He runs
  on at the landing, it eases back behind him; stood still it stays, and the first move, aim or look by hand makes it
  his (`yaw += camSwing`). Not in first person or under reduced motion. The climb from his eyes and its sounds:
  `animation.md`.
- **The lens up close** (`lens.ts`, DOM-free, `tests/lens.test.ts`): the city's
  near plane is 0.5, and on foot the camera stops a third of a tile off a
  wall, so walls were cut away and you saw through them. Each frame on foot,
  walk.ts asks `cameraRoom()` how far the walls are from the lens, straight
  ahead and at the view's two edges, and `nearFor()` brings the near plane in
  to a share of that (never under 0.05); first person it's in all the time
  (0.06, as the car's seat has it). With nothing close it stays at 0.5 (in for
  the whole walk, faces close together far off would flicker). Every other
  mode gets the city's back (the car and kart set their own), the city's
  being `LENS.base` (0.5), never whatever the camera has when the walk is
  made (City view's moves with its height: `menus.md`). The crowd
  isn't in the camera's way, so anyone the lens is inside or near enough to
  cut open isn't drawn that frame (`onLens()`, in character.ts's `set()`,
  with `CROWD_VIEW.near`), and the sparring partners waiting in the street
  the same (`createPartners()`, brawl.ts). In a fight (the Fight Club or a
  street spar) the fight's camera brings the near plane in by how far the
  nearer fighter's body is (`bodyGap()`, fight.ts `placeCamera()`), so the
  ropes or the ring pushing it up against one don't cut them open; only a
  fighter the lens is right inside isn't drawn.
- Esc frees the mouse first and only then opens the hub (its Back to City
  view stops walking). Door panels free the mouse so their links can be
  clicked.
- While walking (`body.is-walking`, set in `index.ts`) the header is the
  City view's (the title, Dorras, the level, City / Walk, ☰) and carries
  the emotes (online), ammo and score too (on phones the ammo is the hotbar's, the score the
  hub's and the emotes the hub's Online tab's: the controls plan's Phase 3). The touch buttons stay at the bottom (hidden while
  the hub is open, `.is-hub`).
- The gun store is the menus' kit's sample (`.mk-store`, gunshop.ts): the
  guns as cards in a grid of four with the picked
  gun's details under them; on upright phones a bottom sheet with the guns
  in one row that scrolls across. Check it at phone widths upright and on
  its side.
- Collision footprints (`SOLIDS`) and door spots (`DOORS`), both in
  `solids.ts` with the walk-mode start (`WALK_SPAWN`), mirror
  `landmarks.ts`. When a landmark moves or changes size, update both.
  What's built on your units and big lots blocks via `placedSolids()`;
  parks stay walkable.
- **The ground under a point** is `groundheight.ts` (the polish plan's
  Phase 10; DOM-free, tested in `tests/groundheight.test.ts`):
  `createGroundHeight({ leavesOpen })` gives walk.ts its `groundAt(x, z,
  yNow)`, asking `GROUND_LAYERS` in order, each a `GroundLayer` that
  `take`s (its height is the answer: the tunnel, a verge, the hills, the
  rolls, the mall's floors, the river's banks, the turntable), goes `over`
  (its height or the base, and stop: the bridges, the raised highway, the
  departures deck, Liberty Bridge) or `lift`s the base and goes on (the
  jetty, the terraces, the sky deck, the circuit, the banks; Endswood's sky
  network, `sky`, takes: southsky.ts, with `skyWall()` its railings; and the
  air base's visitors' centre's stair and terrace, `visitors`, takes:
  airbase.ts, with `visitorsWall()` their rails; and Ironside Works' knoll
  and tip, `knoll` and `tip`, take on their slab: ironknoll.ts, ironscrap.ts;
  and first of all, on the deeds experiment's branch, the inside of a home,
  `sealed`, takes: sealed.ts, with `sealedWall()` its walls and
  `sealedCamera()` its camera's); the order
  resolves the overlaps (the tunnel first, the decks before the river's
  banks, the mall by `yNow`, the kart park's flyover last). The test holds
  the old `groundAt()` word for word against it at over 20,000 points and
  heights. A new thing stood on goes in as a layer, in its place in the
  order.
- Checks go through the collision grid (`boxgrid.ts`, `BoxGrid`: boxes in
  cells of `CELL`, a query gives every box touching an area in the list's
  order): `SOLID_GRID` for walking, `CAMERA_GRID` for the walk camera,
  bullets through `rayBoxes()` (its rules in `shotray.ts`, the server's too), and driving and flying
  ask for the boxes within `reachOf()` / `flyReach()` of the vehicle
  (`solids(x, z, reach)`). `tests/boxgrid.test.ts` holds them to exactly
  the answers of checking every box; keep new checks going through it.
- Cars yield to the walker through `walker` in `life.ts`.
- **`walk.ts` is being split, a feature a phase** (`docs/walk-plan.md`, the
  owner's call): `createWalk()` was one closure of about 3,400 lines
  holding 120 `let`s. Each phase moves one feature out word for word behind
  a host interface walk.ts builds once, DOM-free where it can be, with unit
  tests, checked with `npm run smoke`. Phase 1, the gamepad, is
  `walkpad.ts` (`pollPad()`: one poll a frame, by what's on screen;
  `PadHost` what it reads and calls of walk mode, `PadState` what it fills;
  tested in `tests/walkpad.test.ts`). Phase 2, the keyboard, is
  `walkkeys.ts` (`onKey()`: a key by what's on screen; `KeyHost` what it
  reads and calls of walk mode; tested in `tests/walkkeys.test.ts`, which
  also holds it to `keymap.ts`'s table). Phase 3, touch, is
  `walktouch.ts` (`wireTouch()`, called once: the stick, the pedals'
  fingers, `holdButton()` and every touch button's wiring; the page comes
  in as `TouchEls`, so `tests/walktouch.test.ts` stands in for it). When a button's or a key's job
  changes there, change its line in `keymap.ts`.

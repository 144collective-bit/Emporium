# Degen's workshop

The owner's ask (2026-11-30): "Fix the way the workshop works and redesign
it to show what it is. Make a detailed workshop that's larger and has a
place to place the vehicle being upgraded to show the changes up close."

## What the owner picked

| | |
|---|---|
| Which workshop | Degen's home workshop in his compound in the Ends (not the city garage, not the business Workshop downtown) |
| How it works | The car comes inside; you walk into the building; the camera follows the part being changed |
| How it grows | Where it stands, along the north wall, shifting only the small things in the way |
| Go-ahead | Build it, then show pictures |

## Where it stood

A brick lean-to, 5 by 4, shut: a roller door half up with a bench across
the opening. Its prompt in the yard opened the garage's menu on its Kit
tab, and the camera looked into the double garage from the drive, so a
change of wheels or a spoiler was seen from across the yard.

## Phase 1: built (2026-11-30; the owner's review to come)

- **Larger, where it stood** (`home.ts` `HOME.workshop`): 9.2 by 4.8 and
  2.4 high (it was 5 by 4, 1.6 high), grown east along the wall and 0.8
  into the yard. What moved for it, on the owner's word: two of the north
  strip's five bollards stand either side of its door now, one of the
  strip's three clipped trees is gone (it stood where the workshop is),
  and the palm by its west end keeps its spot. The house, the garage, the
  drive, the fountain and the lawns are untouched.
- **Walked into** (`HOME.workshopDoor`): the roller door is up, 4.9 wide
  and 1.95 high; the south wall is solid either side of it only. The walk
  camera stays under its roof (`WORKSHOP_CAMERA`, walk.ts
  `cameraRoom()`).
- **Inside** (`WORKSHOP_BAY`, `WORKSHOP_BIKE`, `WORKSHOP_THINGS`, each
  solid; drawn by home3d.ts `workshop()`): the bay with its lift (two
  runways on scissor legs, a yellow box painted round it) side on to the
  door; the bike's stand east of it; a bench under a pegboard of tools, a
  compressor, a red tool chest, a rack of tyres, shelves of parts, oil
  drums, and the console the menu is opened at. Lit as the garage is.
- **Shows what it is:** a spanner and a wheel in his neon on a black
  steel board over the door, under a steel canopy; tyres and drums by the
  door; factory glass high in the walls. No lettering (nothing to bake).
- **How it works** (garage.ts `at('workshop')`, `focus()`): the prompt is
  at the console inside (`HOME_WORKSHOP_DOOR`). Opening it brings your
  car onto the lift and your bike onto its stand, the same ones that live
  in the garage, and sends them home again when the menu closes. The
  camera goes close on what you're changing (`ShopFocus`,
  `WORKSHOP_VIEWS`; garage-ui.ts says which through `GarageDeps.focus`):
  the whole car for the model and the paint, a wheel for rims and tyres,
  the nose for the splitter, the engine and the turbo, the tail for the
  spoiler and the diffuser, the side for the skirts and the livery, the
  roof for the rack, low along it for the underglow, the bike when you
  switch to bikes. It eases from one to the next (walk.ts
  `frameShowroom()`).
- **Tests:** `tests/home.test.ts` (the workshop's size, its door the only
  gap, the way in to the console, the bay taking the longest car, the
  fittings against the walls and off the bay, every camera view inside
  the room or looking in through the door); `npm run smoke --
  homeworkshop` opens the menu at the console and steps to the wheels.

## Phase 2: built (2026-12-01; the owner's review to come)

The owner's pick ("Workshop extras"), on a pull request first.

- **The lift rises** (`WORKSHOP_BAY.up`, garage.ts): its runways and legs
  are garage.ts's own two meshes now (lit as the room is), down at rest
  (`lift`, what's solid) and eased up to `up` with your car on it while
  the workshop's menu is open, down again when it closes; at once under
  reduced motion. The camera's views rise with it, never through the
  ceiling.
- **The city garage's showroom has the views by part too** (garage.ts
  `cityView()`): the workshop's views, taken from the car's avenue side
  and turned with it as it stands on the turntable. The turntable turns
  while the whole car is looked at and comes back to rest for a part.
- **Smoke:** `citygarage` (the menu at the office door, the wheels tab),
  and `homeworkshopdoor` starts back on the drive, so its first picture
  is the workshop's front.

## Left for the owner

- The look, and whether the lift should rise and fall.
- Whether upgrades should be the workshop's only (the garage's door
  keeping models and buying): not picked this time.
- The city garage could take the same close views on its turntable.

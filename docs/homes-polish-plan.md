# The homes' office and show home: a polish round

> The deeds experiment's branch only ([estate-agent-plan](estate-agent-plan.md)). The owner's "Plan the small polish round. But make it extensive",
> 2026-12-31; built the same day, on the owner's "Build all six parts with your picks". No new places, no prices, no links; none of it touches the NFTs' linking.

## Looked at first (the live site, 2026-12-31, on a phone's screen and a wide one)

| | Found | |
|---|---|---|
| 1 | A new player's "Empty hands" controls come up over Marnie, the pictures and the shop's own sign for 9 seconds | Fault |
| 2 | The prompt sits on what he's looking at: Marnie's face, a home's address on the wall, "Show home" on the door, a scheme's paints on the chart | Fault |
| 3 | Health, the gun slots and Guard stay up where nobody can be hurt | Fault |
| 4 | Messages cover the View button and the missions' tick; the show home's runs to two lines | Fault |
| 5 | The shop's and the show home's doors make the lift doors' sound; the paint chart makes none; and the street outside is as loud inside, in the sixteen homes too (read in the code: `ambience.ts` knows Degen's house alone) | Fault |
| 6 | Nothing on the wall or the chart shows which one he's looking at (the model has its marker) | Missing |
| 7 | Marnie never turns to him, and speaks once, as he comes in | Missing |
| 8 | Painting the show home is a snap: easy to miss with his back to the room | Missing |
| 9 | "See inside" anywhere else only says where the show home is; it doesn't take him | Missing |
| 10 | From a home's page, the show home doesn't say whose colours these are | Missing |
| 11 | The schemes can be picked out on the chart only, not in the menu | Missing |

The windows go dark at night already, and footsteps are the floor's. Not looked at yet: the rooms at night, with less motion, with a gamepad.

## The parts

**1. A clear view** (1 to 4)
- The controls wait till he's back on the street; asked for, they come as ever.
- In both rooms the prompt sits lower, clear of the middle, at every size; nothing of the touch buttons under it.
- Health, the gun slots, Guard and grenades go away inside and come back at the door. Only the screen's: the server's rules stay as they are.
- Messages in one line where they fit, clear of the buttons.

**2. Marnie** (7)
- She turns to whoever's near the desk, and nods as he comes in.
- A line for what he's just done, once each a visit: in for the first time, back from the show home, looking at a home, the way marked.
- Fixed lines only, made up here: no names, prices, or advice.

**3. The rooms** (6, 8)
- A gold frame round the picture he's looking at; the same round the chart's scheme.
- Painting fades through in about half a second; at once with reduced motion.
- The office's bare ceiling and back wall: a cornice and a shelf of folders. In the meshes there already, so no more draws.

**4. Sound** (5)
- The shop's and the show home's doors: the house door's recording, which the game has. A short brush as the paint goes on: a CC0 recording
  or one made from what's there, credited. Quieter street inside, as in Degen's house, in the sixteen homes too. Heard only with sound on.

**5. The menu and the show home joined up** (9 to 11)
- "See inside" from anywhere else marks the way to the office, and he comes into that home's colours when he gets there.
- From a home's page the show home says "3 Thorn Street's colours".
- Four colour chips over the list: tap one for its four homes.

**6. Checks**
- 320, 390, 768 and 1440 wide, and a phone on its side; by night; reduced motion; keys, touch and a pretend gamepad. A real phone is the owner's.
- Two scripted players: the safe rule as it was. Draws no higher than today's (office 138, show home 146, limit 155). Start 773.5 KB of 775: so
  everything goes in the parts loaded online, and the start's limit isn't raised.
- Every test in both world sizes, and the play-through.

## In what order

Parts 1 and 4 mend, 2, 3 and 5 add. Built in that order in one go, tested once at the end, pictures to the owner, then live on their yes.

## The owner's to settle

1. **How much:** all six parts (pick), or the faults only (1, 4 and 6).
2. **The fighting display inside:** hidden (pick), or left up.
3. **Marnie:** turns, nods and says short lines (pick), or stays as she is.
4. **"See inside" from elsewhere:** marks the way and remembers the home (pick), or takes him straight there. Straight there would be a free ride
   out of a fight, so it would need the 10-second rule too.

## Measured, once built (a headless browser, a phone's screen)

- Draws a frame: the office 136, the show home 130 to 136 (150 with a second player's page open), of the 155 allowed.
- 320, 390, 768, 844 x 390, 1024 and 1440 wide, by night, with less motion, keys and a pretend gamepad: nothing overlapping in the rooms, no
  sideways scroll, no errors. The two scripted players' checks of the safe rule pass, as before. Not heard, and not on a real phone.

## Round two (the owner's "Fix those 2 then polish and upgrade", 2026-12-31)

- **Two at one door:** a spot each (`arrivals.ts`), and nobody's drawn from inside.
- **The street's phone screen:** health, the marker, the controls' card and the door's prompt no longer touch, at 320, 390, 667 and 844 wide.
- **The menu:** a home's page steps to the one before or after it, in the list he came from ("2 / 4"), and shows its paints. The marker has the
  whole address ("2 Thorn Street", not "2 THORN STREET, ENDSWO...").
- **A home's locked front door opens its page in the menu** (the owner's pick, the same day), with why it's locked at the top. Not in a fight,
  and not when the server can't be asked: then it only says so, as before.

/*
 * What the site does to Sector 7's walls and ground for every visitor as it boots, in its order (index.ts: the
 * raceway's land levelled, its venue's walls, its masts), then for everyone on foot (walk.ts: the sparring partners),
 * done here for the game server too: left out, shots and blasts went through them online (room.ts).
 *
 * tests/bootwalls.ts reads the site's own steps, and tests/serverstart.test.ts fails when one is missing here. What
 * the districts add as they're drawn isn't known here (docs/multiplayer-plan.md, "Held back").
 *
 * It loads the city's walls, so only door.ts asks for it, as a city opens.
 */
import { PARTNER_SOLIDS } from '../../src/scripts/city3d/brawlsite';
import { SIDE2_SOLIDS } from '../../src/scripts/city3d/kartside2';
import { KART2_LAND } from '../../src/scripts/city3d/kartswitch';
import { VENUE2_SOLIDS } from '../../src/scripts/city3d/kartvenue2';
import { flattenRolls } from '../../src/scripts/city3d/rolls';
import { addSolids } from '../../src/scripts/city3d/solids';

let laid = false;
/** Once for every city this copy of the Worker runs: they share the walls */
export function layWalls() {
  if (laid) return;
  flattenRolls([KART2_LAND]);
  addSolids(VENUE2_SOLIDS);
  addSolids(SIDE2_SOLIDS);
  addSolids(PARTNER_SOLIDS);
  laid = true;
}

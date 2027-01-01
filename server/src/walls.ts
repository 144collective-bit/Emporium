/*
 * What a city (room.ts) needs of Sector 7 itself: the walls and the ground that stop a shot, and the gun stores'
 * counters. They're the site's own (solids.ts), with the data the site's build worked out (baked.ts), its keys the
 * server asks for taken out of the built site by scripts/server-data.mjs: nothing here works the city out again, and
 * with `__CITY_BUILT__` (wrangler.jsonc) a key that's missing is an error, never seconds of work.
 *
 * Loaded when a city opens, not when the Worker starts: laying the city out still takes about two seconds, and
 * Cloudflare allows a Worker one second to start. So nothing the Worker loads as it starts may import solids.ts or
 * anything that reads baked.ts (tests/serverstart.test.ts holds the start to its budget).
 */
import city from '../.baked/city.json';
import { ARMS } from '../../src/scripts/city3d/avenue';

async function load() {
  // (before baked.ts loads, which looks for it there)
  (globalThis as { __cityBakedGiven?: Record<string, unknown> }).__cityBakedGiven = city;
  const [{ RACK, addSolids, rayBoxes }, { flattenRolls }, { KART2_LAND }, { VENUE2_SOLIDS }, { SIDE2_SOLIDS }, { PARTNER_SOLIDS }] = await Promise.all([
    import('../../src/scripts/city3d/solids'),
    import('../../src/scripts/city3d/rolls'),
    import('../../src/scripts/city3d/kartswitch'),
    import('../../src/scripts/city3d/kartvenue2'),
    import('../../src/scripts/city3d/kartside2'),
    import('../../src/scripts/city3d/brawlsite'),
  ]);
  // What the site does to them for every visitor as it boots, in its order (index.ts: the raceway's land levelled, its
  // venue's walls, its masts), then for everyone on foot (walk.ts: the sparring partners). tests/bootwalls.ts reads the
  // site's own steps, and fails when one is missing here
  flattenRolls([KART2_LAND]);
  addSolids(VENUE2_SOLIDS);
  addSolids(SIDE2_SOLIDS);
  addSolids(PARTNER_SOLIDS);
  return { ray: rayBoxes, counters: [RACK, ARMS.counter] };
}

export type Walls = Awaited<ReturnType<typeof load>>;
let loading: Promise<Walls> | null = null;
/** The walls, loaded once for every city this copy of the Worker runs; a load that fails is tried again at the next join */
export const walls = () =>
  (loading ??= load().catch((e) => {
    loading = null;
    throw e;
  }));

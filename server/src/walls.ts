/*
 * What a city (room.ts) needs of Sector 7 itself: the walls and the ground that stop a shot, and the gun stores'
 * counters. They're the site's own (solids.ts), with the data the site's build worked out (baked.ts), its keys the
 * server asks for taken out of the built site by scripts/server-data.mjs: nothing here works the city out again, and
 * with `__CITY_BUILT__` (wrangler.jsonc) a key that's missing is an error, never seconds of work.
 *
 * Loaded when a city opens, not when the Worker starts: laying the city out still takes about a second, and
 * Cloudflare allows a Worker one second to start. So nothing the Worker loads as it starts may import solids.ts or
 * anything that reads baked.ts (tests/serverstart.test.ts holds the start to its budget).
 */
import city from '../.baked/city.json';
import { ARMS } from '../../src/scripts/city3d/avenue';

async function load() {
  // (before baked.ts loads, which looks for it there)
  (globalThis as { __cityBakedGiven?: Record<string, unknown> }).__cityBakedGiven = city;
  const [{ RACK, rayBoxes }, { flattenRolls }, { KART2_LAND }] = await Promise.all([
    import('../../src/scripts/city3d/solids'),
    import('../../src/scripts/city3d/rolls'),
    import('../../src/scripts/city3d/kartswitch'),
  ]);
  // (the raceway's land levelled, as the site does as it boots: index.ts)
  flattenRolls([KART2_LAND]);
  return { ray: rayBoxes, counters: [RACK, ARMS.counter] };
}

export type Walls = Awaited<ReturnType<typeof load>>;
let loading: Promise<Walls> | null = null;
/** The walls, loaded once for every city this copy of the Worker runs */
export const walls = () => (loading ??= load());

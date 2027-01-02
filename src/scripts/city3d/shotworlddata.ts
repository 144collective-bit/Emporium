/*
 * The game server's copy of what shots stop on (net/shotworld.ts), read off the city's own solids and ground. Run only by
 * scripts/shotworld.mjs and the tests, never by the site or the server. DOM-free.
 */
import { packGround, type ShotWorldData } from '../net/shotworld';
import { ARMS } from './avenue';
import { WORLD_BOUNDS } from './layout';
import { rollsAt } from './rolls';
import { CAMERA_ONLY, RACK, SHOT_COVER, SHOT_SOLIDS } from './solids';
import { heightAt } from './terrain';

/** Tiles between the ground's heights: within about 6 cm of the real ground nearly everywhere (tests/shotworld.test.ts) */
const STEP = 2;
const mm = (v: number) => Math.round(v * 1000) / 1000;

export function shotWorldData(): ShotWorldData {
  const from = Math.floor(Math.min(WORLD_BOUNDS[0], WORLD_BOUNDS[1]) / STEP) * STEP;
  const n = Math.ceil((Math.max(WORLD_BOUNDS[2], WORLD_BOUNDS[3]) - from) / STEP) + 2;
  return {
    // (the lowest never stop a shot: boxgrid.ts `stopOnBoxes()`)
    boxes: [...SHOT_SOLIDS, ...CAMERA_ONLY, ...SHOT_COVER].filter((b) => b[4] >= 0.3).map((b) => (b as number[]).map(mm)),
    ground: packGround(from, STEP, n, (x, z) => Math.max(heightAt(x, z), rollsAt(x, z))),
    counters: [RACK, ARMS.counter].map((c) => ({ x: mm(c.x), z: mm(c.z) })),
  };
}

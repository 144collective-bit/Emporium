/*
 * What the port's ships and quays are dressed with (docksport.ts has its solids): the boxes on ORCA STAR's deck, the
 * coaster in the dry dock and the tugs. DOM-free, and apart because only the docks' chunk reads them: the start-up code
 * doesn't carry them.
 */
import { BASIN, DRY_DOCK, type Rect } from './docks';
import { BOX, type Stack, tiersOf, SHIP } from './docksport';

/** The ship's boxes on deck: fore and aft (bays, along z) and across (rows), tiers seeded */
export const SHIP_STACKS: Stack[] = (() => {
  const out: Stack[] = [];
  const [x0, , x1] = SHIP.rect;
  const rows = 5;
  const w = rows * (BOX.W + BOX.gap) - BOX.gap;
  const rx = (x0 + x1) / 2 - w / 2;
  for (let bay = 0; bay < 4; bay++)
    for (let r = 0; r < rows; r++) {
      const z = 157.4 + bay * (BOX.L + 0.2);
      const x = rx + r * (BOX.W + BOX.gap);
      out.push({ rect: [x, z, x + BOX.W, z + BOX.L], tiers: tiersOf(1000 + bay * 10 + r, 3 + (r % 4 === 1 ? 1 : 0)) });
    }
  return out;
})();

/** The coaster on its blocks in the dry dock (made up): along the dock (x), bow west to the caisson */
export const COASTER = {
  rect: [DRY_DOCK[0] + 2.6, DRY_DOCK[1] + 2.1, DRY_DOCK[2] - 2.8, DRY_DOCK[3] - 2.1] as Rect,
  keel: -2.9,
  deck: 1.9,
  bridge: { x0: -264.2, x1: -261.2, top: 5.2 },
  name: 'SEA MULE',
};

/** The tug berth along the basin's east wall: two tugs and the pilot boat (their middles; bows north) */
export const TUGS: { x: number; z: number; L: number; B: number; kind: 'tug' | 'pilot'; name: string }[] = [
  { x: BASIN[2] - 2.2, z: 152, L: 5.6, B: 2.4, kind: 'tug', name: 'BRUISER' },
  { x: BASIN[2] - 2.2, z: 159.4, L: 5.6, B: 2.4, kind: 'tug', name: 'NUDGE' },
  { x: BASIN[2] - 1.7, z: 166.6, L: 4.6, B: 1.8, kind: 'pilot', name: 'PILOT' },
];

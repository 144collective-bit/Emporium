/**
 * The motorway's exits as they're signed (docs/exits-plan.md Phase 7b1): the four interchanges' eight exits lettered
 * 1A to 4B, an interchange's A the clockwise carriageway's and its B the anticlockwise one's, each with the districts
 * it serves (made-up names only, no numbers but the exits' own), and where the world map letters each. DOM-free and
 * light (the world map reads it in the boot; the gantries and the on-ramps' signs are viasigns.ts's, in the highway's
 * drawing chunk). Tested in tests/exitsigns.test.ts.
 */
import { PLAN } from './streetplan';
import { ringPoint, ringS, type Pt } from './viaduct';
import { BESIDE_O, EX2, dirOf, interchanges, sideOf, type Way } from './exits2';

/** The districts each exit serves, as its signs read (docs/exits-plan.md "The exits, before and after"): made-up names */
export const EXIT_NAMES: Record<string, string> = {
  '1A': 'Stadium · Westlake Park',
  '1B': 'Starlight Mall · Sunridge',
  '2A': 'Crestmont · Sunridge',
  '2B': 'Airport · Harbour',
  '3A': 'Southfield · General Aviation',
  '3B': 'Endswood · The Trenches',
  '4A': "Southbank Docks · Aldwyn's Green",
  '4B': 'Uptown · Kart Park',
};
/** The interchanges as the city lays them (from the street plan's streets) */
export const EXIT_XS = interchanges(PLAN.streets);
export interface ExitSign {
  label: string;
  name: string;
  /** The carriageway it leaves: its way, its side (inside -1, outside +1) and its run along the ring (+1 clockwise) */
  way: Way;
  q: 1 | -1;
  dir: 1 | -1;
  /** Its off-ramp (the interchange's ramp id) and where it leaves the deck along the ring (its gore) */
  ramp: string;
  gore: number;
  /** The street it leaves for */
  street: string;
}
/** The eight exits, in order round the ring (1A, 1B, 2A ... 4B) */
export const EXIT_SIGNS: ExitSign[] = EXIT_XS.flatMap((x) =>
  x.exits.map((e): ExitSign => {
    const r = x.ramps.find((rp) => rp.id === `${x.id}-${e.way}-off`)!;
    return { label: e.label, name: EXIT_NAMES[e.label], way: e.way, q: sideOf(e.way), dir: dirOf(e.way), ramp: r.id, gore: ringS(r.pts[0][0], r.pts[0][1]).s, street: e.street };
  })
);

/** Where the world map letters an exit: beside its off-ramp's middle, out from the ring past the frontage road */
export function exitBadge(e: ExitSign): Pt {
  const x = EXIT_XS.find((i) => i.ramps.some((r) => r.id === e.ramp))!;
  const r = x.ramps.find((rp) => rp.id === e.ramp)!;
  const s = ringS(r.pts[Math.floor(r.pts.length / 2)][0], r.pts[Math.floor(r.pts.length / 2)][1]).s;
  return ringPoint(s, e.q * (BESIDE_O + EX2.frontHalf * 2 + 8));
}

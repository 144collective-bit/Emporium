/*
 * The homes a deed can open (docs/deeds-plan.md Phase 1; this branch's experiment only): every house in the city, its
 * ID, what and where it is, written down once in src/data/deed-homes.json and never changed after. Lean on purpose: the
 * list and nothing of the city's own data, so the game server can read it too. DOM-free.
 *
 * - **An ID is for good.** It's the name its house has in the city's own data (`house-12`, `mansion-3`), and a deed
 *   holds it. No ID is given again to another house, even if its house is ever gone.
 * - **The list doesn't follow the city; the city is held to the list:** tests/deedhomes.test.ts works every home out
 *   again from the city's data (deedhomesfrom.ts) and fails if one has moved, turned, changed size or been renumbered.
 *   New houses are added at the end with `npm run deedhomes`, which refuses to change any already there.
 * - `no` is its number on its street (in order along it): its address (`homeAddress()`), on the plate by its door where it
 *   has one that opens (doorplates.ts).
 *
 * Not in it: Degen's own house and his flat, Endswood's blocks of flats, Lot 9's trailers.
 */
import list from '../../data/deed-homes.json';

export const HOME_KINDS = ['bungalow', 'semi', 'terrace', 'suburb', 'estate', 'mansion'] as const;
export type HomeKind = (typeof HOME_KINDS)[number];
/** What each kind is called in a list */
export const KIND_NAMES: Record<HomeKind, string> = { bungalow: 'Bungalow', semi: 'Semi', terrace: 'Terrace', suburb: 'Suburban house', estate: 'Estate house', mansion: 'Mansion' };

export interface DeedHome {
  id: string;
  kind: HomeKind;
  area: string;
  street: string;
  /** Its place along its street, among the homes there: 1, 2, 3... */
  no: number;
  /** The middle of its front door on its wall's line (x, z), and the way out of it (a unit) */
  door: [number, number];
  out: [number, number];
  /** The land its house stands on, in a box: x0, z0, x1, z1 */
  box: [number, number, number, number];
}

export const DEED_HOMES = list as unknown as readonly DeedHome[];
const BY_ID = new Map(DEED_HOMES.map((h) => [h.id, h]));
/** A home by its ID; undefined for anything else (whatever a browser sends) */
export const deedHome = (id: unknown): DeedHome | undefined => (typeof id === 'string' ? BY_ID.get(id) : undefined);
/** A home's address, no two alike: "3 Poppy Gardens, Endswood" */
export const homeAddress = (h: DeedHome) => `${h.no} ${h.street}, ${h.area}`;

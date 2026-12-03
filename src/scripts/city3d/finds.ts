/*
 * Finds in the world (docs/inventory-plan.md Phase 7): small things lying about
 * the city's pavements, picked up on foot into the bag's collection. DOM-free,
 * tested in tests/finds.test.ts; drawn by finds3d.ts (a chunk of its own,
 * fetched when walking starts), picked up through walk mode's prompt, listed in
 * the hub's Bag tab (inventory-ui.ts `bagHtml()`).
 *
 * - Six sets, one to a district, five finds in each (`FIND_SETS`, `FINDS`):
 *   each set a kind of thing of its own, made up. Their spots are fixed: on
 *   the pavement, well inside their district, clear of anything solid and of
 *   every prompt (the test holds them so).
 * - The save keeps the ids found (`finds`, cleaned by `cleanFinds()`: known
 *   ids, each once); a save from before them has none.
 * - Picking one up (`pickUp()`) gives `FIND_XP`; a set full earns its badge
 *   (missions.ts, `{ set }`), which gives its own XP. Rewards are XP only:
 *   nothing real, nothing bought, nothing sold.
 */
import { levelFor } from './catalog';
import type { TycoonSave } from './tycoon';

export type FindSetId = 'stubs' | 'caps' | 'cufflinks' | 'tags' | 'cones' | 'marbles';
export interface FindSet {
  id: FindSetId;
  /** The set, as the collection lists it */
  name: string;
  /** One of them, as the prompt and the toast say it */
  one: string;
  /** Where to look */
  area: string;
  /** Its colour on the street and in the collection (a sparkle's) */
  colour: string;
  /** Its badge's name and XP when it's full */
  badge: string;
  xp: number;
}
export const FIND_SETS: FindSet[] = [
  { id: 'stubs', name: 'Ticket stubs', one: 'Ticket stub', area: 'Downtown', colour: '#ffd23f', badge: 'Stub collector', xp: 300 },
  { id: 'caps', name: 'Bottle caps', one: 'Bottle cap', area: 'The Trenches', colour: '#ff5a5f', badge: 'Cap hunter', xp: 300 },
  { id: 'cufflinks', name: 'Cufflinks', one: 'Cufflink', area: 'Uptown', colour: '#00eaff', badge: 'Well turned out', xp: 300 },
  { id: 'tags', name: 'Brass tags', one: 'Brass tag', area: 'Southbank Docks', colour: '#ffa53f', badge: 'Dock combers', xp: 300 },
  { id: 'cones', name: 'Pine cones', one: 'Pine cone', area: 'Crestmont', colour: '#7cff6b', badge: 'Hill walker', xp: 300 },
  { id: 'marbles', name: 'Marbles', one: 'Marble', area: 'Endswood', colour: '#c77dff', badge: 'Lost marbles', xp: 300 },
];
export const findSet = (id: FindSetId) => FIND_SETS.find((x) => x.id === id)!;

export interface Find {
  id: string;
  set: FindSetId;
  x: number;
  z: number;
}
/** Each set's five, in the order the collection numbers them */
const SPOTS: Record<FindSetId, [number, number][]> = {
  stubs: [
    [36.5, 14.2],
    [111, 59.7],
    [-34, 59.7],
    [96.18, -31.07],
    [-29.74, -12.93],
  ],
  caps: [
    [-109.2, 209],
    [-16.5, 292.2],
    [-16.09, 162.06],
    [-190.8, 149],
    [-190.8, 249],
  ],
  cufflinks: [
    [-114.8, 37.5],
    [-192.5, 0.3],
    [-50, 0.3],
    [-173.2, 59.4],
    [-56.5, 59.7],
  ],
  tags: [
    [-324, 205.3],
    [-251, 283.2],
    [-393.2, 283.5],
    [-250.8, 141.5],
    [-393.2, 143.5],
  ],
  cones: [
    [366, 7.5],
    [446, 59.7],
    [304.5, -59.2],
    [428.8, -57.5],
    [302.8, 60],
  ],
  marbles: [
    [-158.48, 417.11],
    [45.76, 360.05],
    [-309.62, 480.57],
    [-260.69, 341.22],
    [-41.99, 446.6],
  ],
};
export const FINDS: Find[] = FIND_SETS.flatMap((s) => SPOTS[s.id].map(([x, z], i) => ({ id: `${s.id}-${i + 1}`, set: s.id, x, z })));
export const FIND_IDS = new Set(FINDS.map((f) => f.id));
export const find = (id: string) => FINDS.find((f) => f.id === id) ?? null;
/** How close he must be for the "Pick up" prompt (tiles) */
export const FIND_R = 1;
/** XP for each one picked up */
export const FIND_XP = 25;

/** A saved list of finds: known ids, each once */
export function cleanFinds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((v): v is string => typeof v === 'string' && FIND_IDS.has(v)))];
}
export const found = (s: Pick<TycoonSave, 'finds'>, id: string) => s.finds.includes(id);
/** How many of a set he has, of how many */
export function setProgress(s: Pick<TycoonSave, 'finds'>, set: FindSetId) {
  const all = FINDS.filter((f) => f.set === set);
  const n = all.filter((f) => found(s, f.id)).length;
  return { n, of: all.length, full: n === all.length };
}
/** The nearest find not yet picked up within `r` of (x, z) */
export function findNear(s: Pick<TycoonSave, 'finds'>, x: number, z: number, r = FIND_R): Find | null {
  let best: Find | null = null;
  let bd = r;
  for (const f of FINDS) {
    const d = Math.hypot(f.x - x, f.z - z);
    if (d < bd && !found(s, f.id)) {
      bd = d;
      best = f;
    }
  }
  return best;
}
export type PickResult = { ok: true; set: FindSetId; n: number; of: number; full: boolean; levels: number } | { ok: false; why: 'place' | 'owned' };
/** Pick one up: into the collection, FIND_XP; the set's badge comes with the next badge check (missions.ts) */
export function pickUp(s: Pick<TycoonSave, 'finds' | 'xp'>, id: string): PickResult {
  const f = find(id);
  if (!f) return { ok: false, why: 'place' };
  if (found(s, id)) return { ok: false, why: 'owned' };
  s.finds.push(id);
  // (tycoon.ts `addXp()`, written out: the save's module loads this one)
  const before = levelFor(s.xp);
  s.xp += FIND_XP;
  const levels = levelFor(s.xp) - before;
  return { ok: true, set: f.set, ...setProgress(s, f.set), levels };
}

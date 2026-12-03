/*
 * The save's side of the inventory (docs/inventory-plan.md; the rules are
 * inventory.ts): what the boot needs, kept apart so the hotbar's and the
 * loadout's rules load with the screens that use them.
 *
 * - `Inventory`, the save's `inventory` (v11), and `cleanInventory()`, which
 *   tycoon.ts's `cleanSave()` runs (a save from before it carries the rifle
 *   and the first gun it bought): the two weapon slots (either may be empty:
 *   then his hands are his fists), the consumables and where things sit in
 *   the 4 x 4 grid (`grid`, a key a space). The thing in his hand (a coffee,
 *   a phone) was retired with them (docs/wardrobe-plan.md Phase 1): a save
 *   that had one, and its space in the grid, loses it.
 * - `bar`: what's on hotbar slots 3-7 (Phase 6: the player's own choice, a consumable a slot or none; a save from
 *   before it has them in the catalog's order, as the hotbar was).
 * - `Stash` and `cleanStash()`: the save's `stash`, what's put away in the trunk at home.
 *
 * DOM-free; nothing here is real money.
 */
import { ITEM_IDS, ITEM_MAX, STARTER_GUNS, GUN_IDS, type ItemId } from './catalog';
import type { WeaponId } from './combat-sim';
import type { TycoonSave } from './tycoon';

export interface Inventory {
  /** The two weapon slots (keys 1 and 2); either may be empty */
  guns: [WeaponId | null, WeaponId | null];
  /** Consumables and how many of each */
  items: Partial<Record<ItemId, number>>;
  /**
   * Where things sit in the grid: GRID_SIZE spaces, each the key of what's there (`gun:rifle`,
   * `item:snack`) or '' (inventory.ts's `layout()` puts anything new in a free space)
   */
  grid: string[];
  /** Hotbar slots 3-7 (Phase 6), a consumable each or null: they stay where he put them, shown while he has any */
  bar: (ItemId | null)[];
}
/** The inventory's grid: 4 x 4 spaces */
export const GRID_COLS = 4;
export const GRID_SIZE = 16;
/** Hotbar slots after the two weapons' (keys 3-7) */
export const BAR_SIZE = 5;
/** The hotbar as it was before he could choose: the consumables in the catalog's order */
export const defaultBar = (): (ItemId | null)[] => Array.from({ length: BAR_SIZE }, (_, i) => ITEM_IDS[i] ?? null);
export const emptyInventory = (): Inventory => ({ guns: ['rifle', null], items: {}, grid: [], bar: defaultBar() });
const KEY = /^(gun|item):[a-z]{1,16}$/;

/** A gun he owns: a starter, or one he bought (tycoon.ts's `ownsGun()`, without the save module) */
const owned = (s: Pick<TycoonSave, 'armoury'>, id: WeaponId) => STARTER_GUNS.includes(id) || s.armoury.owned.includes(id);

/**
 * The save's inventory made safe: guns he owns, never one twice (slot 1 the rifle
 * if it held anything unknown), whole counts up to ITEM_MAX,
 * the grid's spaces known keys or empty.
 * A save from before it (v10 and older) carries the rifle and the first gun it bought.
 */
export function cleanInventory(raw: unknown, s: Pick<TycoonSave, 'armoury'>): Inventory {
  const own = (id: unknown): id is WeaponId => typeof id === 'string' && (GUN_IDS as string[]).includes(id) && owned(s, id as WeaponId);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    const bought = GUN_IDS.find((id) => s.armoury.owned.includes(id) && id !== 'rifle') ?? null;
    return { guns: ['rifle', bought], items: {}, grid: [], bar: defaultBar() };
  }
  const o = raw as Record<string, unknown>;
  const g = Array.isArray(o.guns) ? o.guns : [];
  // (a slot left empty on purpose stays empty; anything else unknown is the rifle in slot 1)
  const first = own(g[0]) ? g[0] : g[0] === null ? null : 'rifle';
  const second = own(g[1]) && g[1] !== first ? g[1] : null;
  const items: Partial<Record<ItemId, number>> = {};
  const it = o.items && typeof o.items === 'object' ? (o.items as Record<string, unknown>) : {};
  for (const id of ITEM_IDS) {
    const n = it[id];
    const k = typeof n === 'number' && Number.isFinite(n) ? Math.min(ITEM_MAX, Math.max(0, Math.floor(n))) : 0;
    if (k > 0) items[id] = k;
  }
  const grid = (Array.isArray(o.grid) ? o.grid : []).slice(0, GRID_SIZE).map((k) => (typeof k === 'string' && KEY.test(k) ? k : ''));
  // (Phase 6: known consumables, each once, BAR_SIZE slots; a save from before it gets the catalog's order)
  const seen = new Set<string>();
  const bar = Array.isArray(o.bar)
    ? Array.from({ length: BAR_SIZE }, (_, i): ItemId | null => {
        const id = o.bar && (o.bar as unknown[])[i];
        if (typeof id !== 'string' || !(ITEM_IDS as string[]).includes(id) || seen.has(id)) return null;
        seen.add(id);
        return id as ItemId;
      })
    : defaultBar();
  return { guns: [first, second], items, grid, bar };
}

/** The stash, the trunk in Degen's house (home.ts, docs/home-plan.md Phase 4): consumables put away, how many of each */
export type Stash = Partial<Record<ItemId, number>>;
/** How many of each the trunk holds */
export const STASH_MAX = 20;
/** The save's stash made safe: whole counts up to STASH_MAX of things there are; a save from before it has none */
export function cleanStash(raw: unknown): Stash {
  const out: Stash = {};
  const it = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  for (const id of ITEM_IDS) {
    const n = it[id];
    const k = typeof n === 'number' && Number.isFinite(n) ? Math.min(STASH_MAX, Math.max(0, Math.floor(n))) : 0;
    if (k > 0) out[id] = k;
  }
  return out;
}

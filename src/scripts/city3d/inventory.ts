/*
 * The inventory (docs/inventory-plan.md, Phase 1): what Degen carries, kept
 * free of the DOM and of scene code like the rest of the city's game.
 *
 * - The save's `inventory` (save v11): his two weapon slots (either may be
 *   empty), his consumables (the snack first) and the grid's order.
 * - The grid (Tab, the owner's call): 4 x 4 spaces holding everything he
 *   carries that isn't in a weapon slot (`carried()`, `layout()`): his other
 *   guns and his consumables stacked. Things are
 *   moved round it (`moveCell()`), guns into a weapon slot (`equipCell()`)
 *   and back (`unequip()`), anywhere.
 * - The hotbar's slots, in his order: weapon slots 1 and 2 (an empty slot
 *   while there's none), then the consumables he has. 1-7 pick them (the gun out again puts it away: empty hands are his
 *   fists); X, the wheel, the touch Swap button and the d-pad step through
 *   the weapons and empty hands.
 * - Ammo stays free (every gun comes full, the counter refills all) and no
 *   counter is needed to draw or change the weapons.
 * - Snacks are sold at the diners downtown and the Night Market's stalls
 *   (`SNACK_BARS`) for Dorras, `ITEM_MAX` at most; they restore health in a
 *   spar (Phase 3), so using one anywhere else does nothing yet.
 * - Phase 5 (things worth carrying): the energy drink (on foot), the nitro
 *   can (in your car) and the flyers (at your stall), each used only where it
 *   works (`useItem()` with `Here`; what they do is boosts.ts) and sold at
 *   its own places (`SELLERS`: the snack bars, Uptown's coffee carts and
 *   newsstands, Kestrel Fuel's kiosk).
 *
 * The save's side (its shape and cleaning) is inventory-save.ts, which the boot needs; this file loads with the
 * hotbar and the gun store. Nothing here is real money or tied to the token
 * or the store.
 */
import { GUN_IDS, ITEM_CATALOG, ITEM_IDS, ITEM_MAX, type ItemId } from './catalog';
import type { WeaponId } from './combat-sim';
import { ownsGun, pay, type BuyResult, type TycoonSave } from './tycoon';
import { INFILL, SIGNS, bodyOf } from './downtown';
import { STALLS } from './nightmarket';
import { BAR } from './avenue';
import { CART, CARTS } from './streetlife';
import { SHOPS } from './highroad';
import { FLYERS, type BoostId } from './boosts';

// The save's side (the boot's): its shape and cleaning
import { BAR_SIZE, GRID_COLS, GRID_SIZE, STASH_MAX } from './inventory-save';
export { BAR_SIZE, GRID_COLS, GRID_SIZE, STASH_MAX, cleanInventory, cleanStash, defaultBar, emptyInventory, type Inventory, type Stash } from './inventory-save';

/* ---------- The hotbar ---------- */

/** A hotbar slot and its key (1-7: the weapons 1 and 2, then the bar's 3-7) */
export type Slot =
  | { kind: 'gun'; i: 0 | 1; weapon: WeaponId | null; key: number }
  | { kind: 'item'; item: ItemId; n: number; key: number };
/** The most slots a hotbar holds (1-7) */
export const SLOTS_MAX = 7;
/** The key of the bar's first slot (after the weapons' 1 and 2) */
export const BAR_KEY = 3;
/**
 * The hotbar: weapon slots 1 and 2 (empty or not), then what he put on slots 3-7 (Phase 6, the save's `bar`), each
 * shown while he has any and keeping its key. A touch screen's is shorter (`max`, touchlayout.ts `HOT_SLOTS`): the
 * first of his slots 3-7 he has something on; the rest wait in the bag.
 */
export function slots(s: Pick<TycoonSave, 'inventory'>, max = SLOTS_MAX): Slot[] {
  const inv = s.inventory;
  const out: Slot[] = [{ kind: 'gun', i: 0, weapon: inv.guns[0], key: 1 }, { kind: 'gun', i: 1, weapon: inv.guns[1], key: 2 }];
  inv.bar.forEach((id, b) => {
    const n = id ? (inv.items[id] ?? 0) : 0;
    if (id && n > 0) out.push({ kind: 'item', item: id, n, key: BAR_KEY + b });
  });
  return out.slice(0, Math.min(max, SLOTS_MAX));
}
/** Hotbar slot `b` (0 is key 3) given `id`, or emptied (null); a thing already on another slot trades places with what was here */
export function assignBar(s: Pick<TycoonSave, 'inventory'>, b: number, id: ItemId | null): InvResult {
  const bar = s.inventory.bar;
  if (!Number.isInteger(b) || b < 0 || b >= BAR_SIZE || (id !== null && !ITEM_IDS.includes(id))) return { ok: false, why: 'place' };
  const was = id ? bar.indexOf(id) : -1;
  if (was >= 0) bar[was] = bar[b];
  bar[b] = id;
  return { ok: true };
}
/** Onto the first free slot of 3-7 ('owned': it's on one already; 'room': all five are taken) */
export function toBar(s: Pick<TycoonSave, 'inventory'>, id: ItemId): InvResult {
  const bar = s.inventory.bar;
  if (bar.includes(id)) return { ok: false, why: 'owned' };
  const free = bar.indexOf(null);
  return free < 0 ? { ok: false, why: 'room' } : assignBar(s, free, id);
}
/** Off slots 3-7 (it stays in the bag) */
export function offBar(s: Pick<TycoonSave, 'inventory'>, id: ItemId): InvResult {
  const b = s.inventory.bar.indexOf(id);
  return b < 0 ? { ok: false, why: 'stock' } : assignBar(s, b, null);
}
/** A slot's id, the same while it's the same thing (the view compares them); 'hands' is nothing out (his fists) */
export const slotKey = (x: Slot) => (x.kind === 'gun' ? `gun${x.i}` : `item:${x.item}`);

/** What picking a slot does */
export type SlotAction =
  /** Draw this gun (anywhere: no counter needed), or put it away if it's the one out */
  | { do: 'draw'; weapon: WeaponId }
  /** An empty weapon slot: say how to fill it */
  | { do: 'empty' }
  /** Use a consumable */
  | { do: 'use'; item: ItemId };
export function pickSlot(x: Slot | undefined): SlotAction | null {
  if (!x) return null;
  if (x.kind === 'gun') return x.weapon ? { do: 'draw', weapon: x.weapon } : { do: 'empty' };
  return { do: 'use', item: x.item };
}

/**
 * X, the wheel, the touch Swap button and the d-pad: the next (or previous) of the
 * weapons he carries and his empty hands (his fists) from `at`, round and round.
 */
export function stepKey(s: Pick<TycoonSave, 'inventory'>, at: string, dir: 1 | -1) {
  const g = s.inventory.guns;
  const ring = [...(g[0] ? ['gun0'] : []), ...(g[1] ? ['gun1'] : []), 'hands'];
  const i = ring.indexOf(at);
  // (from a consumable: forward is the first weapon, back the last)
  if (i < 0) return dir > 0 ? ring[0] : ring[Math.max(0, ring.length - 2)];
  return ring[(i + dir + ring.length) % ring.length];
}

/* ---------- The grid (Tab): everything he carries ---------- */

export type GridKey = string;
export const gunKey = (w: WeaponId) => `gun:${w}`;
export const itemKey = (id: ItemId) => `item:${id}`;
/** What a grid key stands for */
export function parseKey(k: GridKey): { kind: 'gun'; weapon: WeaponId } | { kind: 'item'; item: ItemId } | null {
  const [kind, id] = k.split(':');
  if (kind === 'gun' && (GUN_IDS as string[]).includes(id)) return { kind, weapon: id as WeaponId };
  if (kind === 'item' && (ITEM_IDS as string[]).includes(id)) return { kind, item: id as ItemId };
  return null;
}
/**
 * Everything he carries that goes in the grid: the guns he owns and may carry (`may`: the
 * starters unlock with score) that aren't in a weapon slot, and the consumables he has (a kind to a space, stacked). Never more than GRID_SIZE today.
 */
export function carried(s: TycoonSave, may: (id: WeaponId) => boolean = (id) => ownsGun(s, id)): GridKey[] {
  const g = s.inventory.guns;
  return [
    ...GUN_IDS.filter((w) => ownsGun(s, w) && may(w) && !g.includes(w)).map(gunKey),
    ...ITEM_IDS.filter((id) => (s.inventory.items[id] ?? 0) > 0).map(itemKey),
  ];
}
/** The grid's GRID_SIZE spaces: what he carries where he put it, anything new in the first free spaces */
export function layout(s: TycoonSave, may?: (id: WeaponId) => boolean): GridKey[] {
  const have = carried(s, may);
  const cells: GridKey[] = Array.from({ length: GRID_SIZE }, (_, i) => {
    const k = s.inventory.grid[i] ?? '';
    return have.includes(k) ? k : '';
  });
  // (a key saved twice keeps its first space)
  cells.forEach((k, i) => {
    if (k && cells.indexOf(k) !== i) cells[i] = '';
  });
  for (const k of have) {
    if (cells.includes(k)) continue;
    const free = cells.indexOf('');
    if (free < 0) break;
    cells[free] = k;
  }
  return cells;
}
/** Sort the bag (Phase 6): the guns in the catalog's order, then the consumables, from the first space, no gaps */
export function sortGrid(s: TycoonSave, may?: (id: WeaponId) => boolean) {
  s.inventory.grid = carried(s, may);
}
/** Write the layout back to the save (before moving things round in it) */
function settle(s: TycoonSave, may?: (id: WeaponId) => boolean) {
  s.inventory.grid = layout(s, may);
  return s.inventory.grid;
}
const inGrid = (i: number) => Number.isInteger(i) && i >= 0 && i < GRID_SIZE;
/** Drag one space onto another: what's in them trades places */
export function moveCell(s: TycoonSave, from: number, to: number, may?: (id: WeaponId) => boolean): InvResult {
  if (!inGrid(from) || !inGrid(to)) return { ok: false, why: 'place' };
  const cells = settle(s, may);
  if (!cells[from]) return { ok: false, why: 'stock' };
  [cells[from], cells[to]] = [cells[to], cells[from]];
  return { ok: true };
}
/** A gun from the grid into a weapon slot: whatever was in the slot takes its space */
export function equipCell(s: TycoonSave, cell: number, slot: 0 | 1, may?: (id: WeaponId) => boolean): InvResult {
  if (!inGrid(cell) || (slot !== 0 && slot !== 1)) return { ok: false, why: 'place' };
  const cells = settle(s, may);
  const it = parseKey(cells[cell]);
  if (it?.kind !== 'gun') return { ok: false, why: 'place' };
  const old = s.inventory.guns[slot];
  s.inventory.guns[slot] = it.weapon;
  cells[cell] = old ? gunKey(old) : '';
  return { ok: true };
}
/**
 * A gun out of a weapon slot back into the grid: into `cell` if it's free (a gun there
 * trades places with it), or the first free space; 'room' when the grid is full.
 */
export function unequip(s: TycoonSave, slot: 0 | 1, cell?: number, may?: (id: WeaponId) => boolean): InvResult {
  const w = s.inventory.guns[slot];
  if (!w) return { ok: false, why: 'stock' };
  const cells = settle(s, may);
  if (cell !== undefined && inGrid(cell) && cells[cell]) {
    const there = parseKey(cells[cell]);
    if (there?.kind !== 'gun') return { ok: false, why: 'room' };
    s.inventory.guns[slot] = there.weapon;
    cells[cell] = gunKey(w);
    return { ok: true };
  }
  const to = cell !== undefined && inGrid(cell) ? cell : cells.indexOf('');
  if (to < 0) return { ok: false, why: 'room' };
  s.inventory.guns[slot] = null;
  cells[to] = gunKey(w);
  return { ok: true };
}
/** Drag one weapon slot onto the other: they trade guns */
export function swapSlots(s: TycoonSave) {
  const g = s.inventory.guns;
  s.inventory.guns = [g[1], g[0]];
}

/* ---------- Changing it ---------- */

export type InvResult = { ok: true } | { ok: false; why: 'owned' | 'place' | 'max' | 'money' | 'level' | 'stock' | 'room' | 'active' | 'empty' };

/**
 * The two weapon slots at once: guns he may carry (`may`: owned, and for the starters
 * unlocked by score, which the browser's combat profile knows), never the same one twice;
 * either may be empty.
 */
export function setLoadout(s: TycoonSave, guns: [WeaponId | null, WeaponId | null], may: (id: WeaponId) => boolean = (id) => ownsGun(s, id)): InvResult {
  if (guns.some((w) => w !== null && (!GUN_IDS.includes(w) || !may(w)))) return { ok: false, why: 'place' };
  if (guns[0] && guns[0] === guns[1]) return { ok: false, why: 'owned' };
  s.inventory.guns = [guns[0], guns[1]];
  return { ok: true };
}
/** Put a gun in one weapon slot (null empties it); one already in the other slot trades places with what was here */
export function carryGun(s: TycoonSave, i: 0 | 1, weapon: WeaponId | null, may?: (id: WeaponId) => boolean): InvResult {
  const g: [WeaponId | null, WeaponId | null] = [...s.inventory.guns];
  const o = i === 0 ? 1 : 0;
  if (weapon && g[o] === weapon) g[o] = g[i];
  g[i] = weapon;
  return setLoadout(s, g, may);
}
/** Buy one consumable (a snack at a diner or the Night Market) */
export function buyItem(s: TycoonSave, id: ItemId): BuyResult | { ok: false; why: 'max' } {
  const c = ITEM_CATALOG[id];
  if (!c) return { ok: false, why: 'place' };
  const have = s.inventory.items[id] ?? 0;
  if (have >= ITEM_MAX) return { ok: false, why: 'max' };
  const r = pay(s, c.price, c.level, 'items');
  if (!r.ok) return r;
  // (not counted as a thing bought: three snacks aren't the Fleet mission's three buys)
  s.inventory.items[id] = have + 1;
  return r;
}
/** Where Degen is when he uses something, and what's on already (walk mode, the ring) */
export interface Here {
  /** In a spar or a street spar (the snack) */
  spar?: boolean;
  /** On foot in walk mode, not in the ring (the energy drink) */
  onFoot?: boolean;
  /** At the wheel of your own car or motorbike, not in a kart race (the nitro can) */
  car?: boolean;
  /** Standing at your stall (the flyers) */
  atStall?: boolean;
  /** The clock (ms) for the flyers' time in the save */
  now?: number;
  /** Is this boost on already (boosts.ts) */
  on?(id: BoostId): boolean;
}
/**
 * Use one up, where it works (Phase 5): the snack in a spar, the energy drink on foot, the nitro can in your car,
 * the flyers at your stall while it has something on its shelves. 'place': not here; 'active': one's on already;
 * 'empty': the stall has nothing to sell. The flyers' time goes in the save (`flyers`); the rest are the caller's to start.
 */
export function useItem(s: TycoonSave, id: ItemId, here: Here): InvResult {
  const have = s.inventory.items[id] ?? 0;
  if (have <= 0) return { ok: false, why: 'stock' };
  const now = here.now ?? Date.now();
  if (id === 'snack' && !here.spar) return { ok: false, why: 'place' };
  if (id === 'energy' && !here.onFoot) return { ok: false, why: 'place' };
  if (id === 'nitro' && !here.car) return { ok: false, why: 'place' };
  if ((id === 'energy' || id === 'nitro') && here.on?.(id)) return { ok: false, why: 'active' };
  if (id === 'flyers') {
    if (!here.atStall) return { ok: false, why: 'place' };
    if (s.flyers > now) return { ok: false, why: 'active' };
    if (!s.stall.slots.some((sl) => sl.qty > 0)) return { ok: false, why: 'empty' };
    s.flyers = now + FLYERS.minutes * 60000;
  }
  if (have > 1) s.inventory.items[id] = have - 1;
  else delete s.inventory.items[id];
  return { ok: true };
}

/* ---------- The stash (the trunk at home, docs/home-plan.md Phase 4) ---------- */

/** Put one he carries away in the trunk ('stock': he has none; 'max': the trunk's full of them) */
export function stashItem(s: TycoonSave, id: ItemId): InvResult {
  const have = s.inventory.items[id] ?? 0;
  const put = s.stash[id] ?? 0;
  if (!ITEM_CATALOG[id] || have <= 0) return { ok: false, why: 'stock' };
  if (put >= STASH_MAX) return { ok: false, why: 'max' };
  if (have > 1) s.inventory.items[id] = have - 1;
  else delete s.inventory.items[id];
  s.stash[id] = put + 1;
  return { ok: true };
}
/** Take one out of the trunk to carry ('stock': none put away; 'max': he carries all he can) */
export function takeItem(s: TycoonSave, id: ItemId): InvResult {
  const have = s.inventory.items[id] ?? 0;
  const put = s.stash[id] ?? 0;
  if (!ITEM_CATALOG[id] || put <= 0) return { ok: false, why: 'stock' };
  if (have >= ITEM_MAX) return { ok: false, why: 'max' };
  if (put > 1) s.stash[id] = put - 1;
  else delete s.stash[id];
  s.inventory.items[id] = have + 1;
  return { ok: true };
}
/** The guns he owns and doesn't carry: they wait in the trunk's rack (carried from there with `carryGun()`) */
export function racked(s: TycoonSave, may: (id: WeaponId) => boolean = (id) => ownsGun(s, id)): WeaponId[] {
  return GUN_IDS.filter((id) => ownsGun(s, id) && may(id) && !s.inventory.guns.includes(id));
}

/* ---------- Where snacks are sold ---------- */

export interface SnackBar {
  id: string;
  /** Where to stand for the prompt: at the door or the counter */
  x: number;
  z: number;
  /** As the prompt says it */
  name: string;
}
const title = (s: string) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
/** Ahead of a diner's door, out in its front strip (the tables are at its ends) */
const DOOR_OUT = 0.45;
/** Ahead of a stall's counter, in the queue's lane */
const COUNTER_OUT = 0.5;
/**
 * Downtown's diners (at their doors), the Night Market's stalls (at their counters) and The Rusty Nail (at its door,
 * the polish plan's Phase 7: the bar sells the snack; its panel is the pin's)
 */
export const SNACK_BARS: SnackBar[] = [
  { id: 'bar', x: BAR.spot.x, z: BAR.spot.z, name: 'Rusty Nail' },
  ...INFILL.filter((f) => f.type === 'diner').map((f, i): SnackBar => {
    const [x0, z0, x1, z1] = bodyOf(f);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const at =
      f.face === 'n' ? { x: cx, z: z0 - DOOR_OUT } : f.face === 's' ? { x: cx, z: z1 + DOOR_OUT } : f.face === 'w' ? { x: x0 - DOOR_OUT, z: cz } : { x: x1 + DOOR_OUT, z: cz };
    return { id: `diner${i}`, ...at, name: title(SIGNS[f.sign ?? 'diner'].name) };
  }),
  ...STALLS.map((st, i): SnackBar => ({ id: `market${i}`, x: (st.rect[0] + st.rect[2]) / 2, z: st.front + COUNTER_OUT, name: title(st.name) })),
];

/* ---------- Where everything is sold (Phase 5) ---------- */

export interface Seller extends SnackBar {
  sells: ItemId;
}
/** In front of an Uptown cart, on the street side of it (its vendor is behind it, its customers at its ends) */
const CART_OUT = CART.depth + 0.45;
/** In front of a petrol station's kiosk, on its forecourt */
const KIOSK_OUT = 0.6;
/** The cart kinds that sell something: the coffee carts the energy drink, the newsstands the flyers */
const CART_SELLS: Partial<Record<(typeof CARTS)[number]['kind'], { sells: ItemId; name: string }>> = {
  coffee: { sells: 'energy', name: 'Coffee cart' },
  news: { sells: 'flyers', name: 'Newsstand' },
};
/** Every place a consumable is sold, a prompt each ("Coffee cart · Energy drink"), one thing a place */
export const SELLERS: Seller[] = [
  ...SNACK_BARS.map((b): Seller => ({ ...b, sells: 'snack' })),
  ...CARTS.flatMap((c, i): Seller[] => {
    const k = CART_SELLS[c.kind];
    return k ? [{ id: `cart${i}`, x: c.x + c.n[0] * CART_OUT, z: c.z + c.n[1] * CART_OUT, name: k.name, sells: k.sells }] : [];
  }),
  // (the kiosk at the back of the forecourt, highroad.ts SHOP_SOLIDS: its front is the plot's depth less 4 in)
  ...SHOPS.filter((sh) => sh.kind === 'petrol').map((sh, i): Seller => {
    const back = sh.d - 4 - KIOSK_OUT;
    return { id: `fuel${i}`, x: sh.at[0] - sh.face[0] * back, z: sh.at[1] - sh.face[1] * back, name: sh.name, sells: 'nitro' };
  }),
];
/** The nearest place selling `id` to (x, z): the item card's "Set waypoint" (Phase 6) */
export function nearestSeller(id: ItemId, x: number, z: number): Seller | null {
  let best: Seller | null = null;
  let d = Infinity;
  for (const b of SELLERS) {
    if (b.sells !== id) continue;
    const e = Math.hypot(b.x - x, b.z - z);
    if (e < d) {
      d = e;
      best = b;
    }
  }
  return best;
}

/* ---------- Moving round the bag with the arrows or the d-pad (Phase 6: the hotbar's row between) ---------- */

/** The bag's rows, top down: the weapon slots (-1, -2), hotbar slots 3-7 (-3 to -7), then the grid's rows (0-15) */
export function bagRows(): number[][] {
  const rows = [[-1, -2], Array.from({ length: BAR_SIZE }, (_, b) => -3 - b)];
  for (let r = 0; r < GRID_SIZE / GRID_COLS; r++) rows.push(Array.from({ length: GRID_COLS }, (_, c) => r * GRID_COLS + c));
  return rows;
}
/** Where an arrow goes from `sel`: round its row left and right; up and down to the row above or below, at about the same place across */
export function moveSel(sel: number | null, dx: number, dy: number): number {
  const rows = bagRows();
  let r = rows.findIndex((row) => row.includes(sel ?? -1));
  if (r < 0) r = 0;
  let c = Math.max(0, rows[r].indexOf(sel ?? -1));
  if (dx) c = (c + Math.sign(dx) + rows[r].length) % rows[r].length;
  if (dy) {
    const across = (c + 0.5) / rows[r].length;
    r = Math.min(rows.length - 1, Math.max(0, r + Math.sign(dy)));
    c = Math.min(rows[r].length - 1, Math.floor(across * rows[r].length));
  }
  return rows[r][c];
}

// An easier bag (docs/inventory-plan.md Phase 6): hotbar slots 3-7 his own (inventory-save.ts `bar`, inventory.ts
// `assignBar()`, `toBar()`, `offBar()`), each keeping its key while what's on it shows only while he has some; the
// bag sorted (`sortGrid()`); the nearest place an item is sold (`nearestSeller()`, the card's "Find more"); the
// arrows round the weapons, the hotbar's row and the grid (`bagRows()`, `moveSel()`); a save from before it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEM_IDS } from '../src/scripts/city3d/catalog';
import {
  BAR_KEY,
  BAR_SIZE,
  GRID_COLS,
  GRID_SIZE,
  SELLERS,
  assignBar,
  bagRows,
  cleanInventory,
  defaultBar,
  layout,
  moveCell,
  moveSel,
  nearestSeller,
  offBar,
  pickSlot,
  slotKey,
  slots,
  sortGrid,
  toBar,
} from '../src/scripts/city3d/inventory';
import { HOT_SLOTS } from '../src/scripts/city3d/touchlayout';
import { addXp, buyGun, cleanSave, newSave } from '../src/scripts/city3d/tycoon';

const NOW = Date.UTC(2026, 11, 3, 12);
const stocked = () => {
  const s = newSave(NOW);
  s.dorras = 1e6;
  addXp(s, 1e6);
  for (const id of ITEM_IDS) s.inventory.items[id] = 2;
  return s;
};

test('slots 3-7 start as the hotbar was (the catalog order), five long, and a save from before them gets the same', () => {
  assert.equal(BAR_SIZE, 5);
  assert.equal(BAR_KEY, 3);
  assert.deepEqual(defaultBar(), [...ITEM_IDS, null].slice(0, BAR_SIZE));
  assert.deepEqual(newSave(NOW).inventory.bar, defaultBar());
  const old = cleanSave({ v: 15, inventory: { guns: ['rifle', null], items: { snack: 1 }, grid: [] } }, NOW);
  assert.deepEqual(old.inventory.bar, defaultBar());
  // A saved bar is cleaned: known items, each once, five long
  const s = cleanSave({ v: 15, inventory: { guns: ['rifle', null], items: {}, grid: [], bar: ['nitro', 'laser', 'nitro', 7, 'snack', 'flyers', 'energy'] } }, NOW);
  assert.deepEqual(s.inventory.bar, ['nitro', null, null, null, 'snack']);
  assert.deepEqual(cleanInventory({ guns: ['rifle', null], bar: 'junk' }, { armoury: { owned: [], mods: {} } }).bar, defaultBar());
  // Emptied on purpose stays empty
  assert.deepEqual(cleanSave({ v: 15, inventory: { guns: ['rifle', null], bar: [null, null, null, null, null] } }, NOW).inventory.bar, [null, null, null, null, null]);
});

test('the hotbar: what is on 3-7 shows while he has some, keeping its key; picking is by key', () => {
  const s = stocked();
  assert.deepEqual(slots(s).map(slotKey), ['gun0', 'gun1', 'item:snack', 'item:energy', 'item:nitro', 'item:flyers']);
  assert.deepEqual(slots(s).map((x) => x.key), [1, 2, 3, 4, 5, 6]);
  // None of the energy drink: slot 4 is empty on the bar, the nitro stays on 5
  s.inventory.items.energy = 0;
  assert.deepEqual(slots(s).map((x) => x.key), [1, 2, 3, 5, 6]);
  assert.deepEqual(pickSlot(slots(s).find((x) => x.key === 5)), { do: 'use', item: 'nitro' });
  assert.equal(slots(s).find((x) => x.key === 4), undefined);
  // He moves the flyers to 7: key 7 uses them
  assert.equal(assignBar(s, 4, 'flyers').ok, true);
  assert.deepEqual(s.inventory.bar, ['snack', 'energy', 'nitro', null, 'flyers']);
  assert.deepEqual(pickSlot(slots(s).find((x) => x.key === 7)), { do: 'use', item: 'flyers' });
  // A touch screen: the weapons and the first two he has something on
  assert.deepEqual(slots(s, HOT_SLOTS).map(slotKey), ['gun0', 'gun1', 'item:snack', 'item:nitro']);
});

test('putting things on 3-7: each once, onto another slot trades places, off leaves it in the bag', () => {
  const s = stocked();
  // Dragging the snack onto 5 (where the nitro is): they trade places
  assert.equal(assignBar(s, 2, 'snack').ok, true);
  assert.deepEqual(s.inventory.bar, ['nitro', 'energy', 'snack', 'flyers', null]);
  // Off, and back on in the first free slot
  assert.equal(offBar(s, 'energy').ok, true);
  assert.deepEqual(s.inventory.bar, ['nitro', null, 'snack', 'flyers', null]);
  assert.deepEqual(offBar(s, 'energy'), { ok: false, why: 'stock' });
  assert.equal(toBar(s, 'energy').ok, true);
  assert.deepEqual(s.inventory.bar, ['nitro', 'energy', 'snack', 'flyers', null]);
  assert.deepEqual(toBar(s, 'energy'), { ok: false, why: 'owned' });
  // Cleared slot, then nothing out of range
  assert.equal(assignBar(s, 0, null).ok, true);
  assert.equal(s.inventory.bar[0], null);
  assert.deepEqual(assignBar(s, 5, 'snack'), { ok: false, why: 'place' });
  assert.deepEqual(assignBar(s, -1, 'snack'), { ok: false, why: 'place' });
  assert.deepEqual(assignBar(s, 1, 'laser' as never), { ok: false, why: 'place' });
  // All five full: no room
  const f = stocked();
  f.inventory.bar = ['snack', 'energy', 'nitro', 'flyers', null];
  assert.equal(offBar(f, 'flyers').ok, true);
  assert.equal(assignBar(f, 4, 'flyers').ok, true);
  assert.equal(assignBar(f, 3, 'snack').ok, true);
  assert.deepEqual(f.inventory.bar, [null, 'energy', 'nitro', 'snack', 'flyers']);
  // Still never one twice
  for (const b of [s.inventory.bar, f.inventory.bar]) {
    const ids = b.filter(Boolean);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('sorting the bag: the guns then the things to use, in the catalog order, no gaps', () => {
  const s = stocked();
  buyGun(s, 'burst');
  buyGun(s, 'revolver');
  // Scattered round the grid
  let g = layout(s);
  const at = (k: string) => g.indexOf(k);
  moveCell(s, at('item:snack'), GRID_SIZE - 1);
  g = layout(s);
  moveCell(s, at('gun:burst'), 9);
  assert.notDeepEqual(layout(s).filter(Boolean), layout(s).slice(0, layout(s).filter(Boolean).length));
  sortGrid(s);
  const sorted = layout(s);
  const n = sorted.filter(Boolean).length;
  assert.ok(sorted.slice(0, n).every(Boolean) && sorted.slice(n).every((k) => !k), 'no gaps');
  const guns = sorted.slice(0, n).filter((k) => k.startsWith('gun:'));
  assert.deepEqual(sorted.slice(0, guns.length), guns, 'guns first');
  assert.deepEqual(
    sorted.filter((k) => k.startsWith('item:')),
    ITEM_IDS.map((id) => `item:${id}`)
  );
});

test("the card's Find more: the nearest place that sells it, none for nothing", () => {
  for (const id of ITEM_IDS) {
    const all = SELLERS.filter((b) => b.sells === id);
    for (const p of [{ x: 0, z: 0 }, { x: 40, z: -30 }, all[all.length - 1]]) {
      const b = nearestSeller(id, p.x, p.z)!;
      assert.equal(b.sells, id);
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      assert.ok(all.every((o) => Math.hypot(o.x - p.x, o.z - p.z) >= d - 1e-9), id);
    }
  }
  assert.equal(nearestSeller('laser' as never, 0, 0), null);
});

test('the arrows: the weapons, then the hotbar row, then the grid, round each row, about the same place across', () => {
  const rows = bagRows();
  assert.deepEqual(rows[0], [-1, -2]);
  assert.deepEqual(rows[1], [-3, -4, -5, -6, -7]);
  assert.equal(rows.length, 2 + GRID_SIZE / GRID_COLS);
  assert.deepEqual(rows.slice(2).flat(), Array.from({ length: GRID_SIZE }, (_, i) => i));
  // Round a row
  assert.equal(moveSel(-1, 1, 0), -2);
  assert.equal(moveSel(-2, 1, 0), -1);
  assert.equal(moveSel(-3, -1, 0), -7);
  assert.equal(moveSel(3, 1, 0), 0);
  // Down: to what's under each slot's middle (slot 1's is over key 4, slot 2's over key 6); the hotbar's middle to the
  // grid's middle; the grid stops at its foot
  assert.equal(moveSel(-1, 0, 1), -4);
  assert.equal(moveSel(-2, 0, 1), -6);
  assert.equal(moveSel(-5, 0, 1), 2);
  assert.equal(moveSel(-3, 0, 1), 0);
  assert.equal(moveSel(-7, 0, 1), 3);
  assert.equal(moveSel(12, 0, 1), 12);
  // Up: the grid's top to the hotbar, the hotbar to the weapons, the weapons stay
  assert.equal(moveSel(0, 0, -1), -3);
  assert.equal(moveSel(3, 0, -1), -7);
  assert.equal(moveSel(-4, 0, -1), -1);
  assert.equal(moveSel(-6, 0, -1), -2);
  assert.equal(moveSel(-1, 0, -1), -1);
  // Nothing selected: the weapons' first
  assert.equal(moveSel(null, 0, 0), -1);
});

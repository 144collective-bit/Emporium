/*
 * The inventory on screen (docs/inventory-plan.md; the rules are inventory.ts):
 *
 * - The hotbar (`[data-hotbar]` in the walk HUD): weapon slots 1 and 2, the
 *   thing in his hand and the consumables he has, the number on each, the
 *   one out lit, ammo on the guns and a count on the snack. 1-7 pick a slot
 *   (the gun out again puts it away: empty hands are his fists), X (the
 *   wheel with the mouse captured, the touch Swap button, RB and the d-pad)
 *   steps through the weapons and empty hands, a tap or a click picks.
 * - The inventory (Tab, the Bag button in the walk header, View on a
 *   gamepad; `[data-inv]`): the two weapon slots over a 4 x 4 grid of
 *   everything else he carries. The mouse is freed and Degen stands still.
 *   Drag anything (mouse or finger): round the grid, a gun onto a weapon
 *   slot (what was there takes its space), a weapon back into the grid,
 *   one slot onto the other. A tap selects and the bar under the grid says
 *   what it is with its actions (To / Swap slot 1 or 2, Draw, Back in bag, Hold,
 *   Use) and a gun's stat bars; a double tap, a double click or Enter does
 *   the first. With a mouse, hovering shows the same in a tip and a
 *   right-click does the quick move (a gun to a weapon slot, a weapon back
 *   in the bag, the rest their first action). What's dropped settles with a
 *   small bounce and the panel rises in (neither under reduced motion).
 *   Arrow keys (the d-pad) move round it; Tab, Esc or × close it.
 * - `bagHtml()`: the weapons and the grid for the business card's Bag tab
 *   (tycoon-ui.ts), read-only, with the Armoury and the Night Market as
 *   ways in from the City view.
 * - `buyAt()`: a consumable bought where it's sold (walk mode's prompts,
 *   `SELLERS`: the snack bars, Uptown's coffee carts and newsstands, Kestrel
 *   Fuel's kiosk), and Use where it works (Phase 5: `useItem()`'s `Here`,
 *   from walk mode); the boosts on now as chips with their time left
 *   (`[data-boosts]`, `paintBoosts()`).
 *
 * What's out (a gun or his empty hands, his fists) is this view's: the save
 * keeps what he carries, not what's out.
 */
import { GUN_MODS, GUN_MOD_IDS, ITEM_CATALOG, ITEM_MAX, applyGunMods, type ItemId } from './catalog';
import { WEAPONS, type Weapon, type WeaponId } from './combat-sim';
import { ART, STATS } from './gunart';
import {
  buyItem,
  equipCell,
  layout,
  moveCell,
  parseKey,
  pickSlot,
  slotKey,
  slots,
  stepKey,
  swapSlots,
  unequip,
  useItem,
  SELLERS,
  BAR_KEY,
  BAR_SIZE,
  assignBar,
  moveSel,
  nearestSeller,
  offBar,
  sortGrid,
  toBar,
  type Here,
  type InvResult,
  type Slot,
} from './inventory';
import { FLYERS, type BoostId, type Boosts } from './boosts';
import { FINDS, FIND_SETS, setProgress } from './finds';
import { HOT_SLOTS } from './touchlayout';
import { gunMods, type TycoonSave } from './tycoon';
import { esc, fmt, onTap, repaint, whyNot, type GameDeps } from './ui';
/** A bun with a filling, a can with a bolt on it, a canister with its nozzle and a flame, a stack of flyers */
const ITEM_ICONS: Record<ItemId, string> = {
  snack: 'M4 11a8 5.5 0 0 1 16 0z M3 14h18 M4 17h16a2 2 0 0 1-2 3H6a2 2 0 0 1-2-3z M9 7.5h.01 M13 6.5h.01',
  energy: 'M7 5h10v16H7z M8 2h8v3H8z M13 8l-3 5h4l-3 5',
  nitro: 'M8 8h8v13H8z M10 8V5h4v3 M12 5V3h4 M12 12c-1.5 1.5-1.5 3 0 4.5 1.5-1.5 1.5-3 0-4.5z',
  flyers: 'M6 4h11l2 2v14H6z M9 9h7 M9 12h7 M9 15h4 M4 7v15h12',
};

const icon = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const gunArt = (id: WeaponId) => `<svg class="hb-gun" viewBox="0 0 120 40" aria-hidden="true"><path d="${ART[id]}"/></svg>`;
/** A gun's mods in a few words ("Barrel 2 · Mag 1"), or "Stock" */
function modLine(save: TycoonSave, id: WeaponId) {
  const m = gunMods(save, id);
  const on = GUN_MOD_IDS.filter((k) => m[k] > 0).map((k) => `${GUN_MODS[k].name} ${m[k]}`);
  return on.length ? on.join(' · ') : 'Stock';
}
/** A gun's first three stat bars with its mods on (damage, fire rate, range) */
function statBars(w: Weapon) {
  return `<dl class="inv-stats">${STATS.slice(0, 3)
    .map((st) => `<div><dt>${st.label}</dt><dd><i style="--v:${Math.max(0.06, st.of(w)).toFixed(3)}"></i></dd></div>`)
    .join('')}</dl>`;
}
/** The name a hotbar slot goes by */
function slotName(x: Slot) {
  if (x.kind === 'gun') return x.weapon ? WEAPONS[x.weapon].short : 'Empty';
  return ITEM_CATALOG[x.item].name;
}
/** A grid key's art, name and count */
function thing(save: TycoonSave, key: string, ammo?: (id: WeaponId) => [number, number]) {
  const it = parseKey(key);
  if (!it) return null;
  if (it.kind === 'gun') {
    const w = applyGunMods(WEAPONS[it.weapon], gunMods(save, it.weapon));
    const [mag, res] = ammo?.(it.weapon) ?? [w.mag, w.reserve];
    return { art: gunArt(it.weapon), name: WEAPONS[it.weapon].name, short: WEAPONS[it.weapon].short, count: String(mag), about: `${modLine(save, it.weapon)} · ${mag} / ${res}`, stats: statBars(w), it };
  }
  const n = save.inventory.items[it.item] ?? 0;
  const c = ITEM_CATALOG[it.item];
  return { art: icon(ITEM_ICONS[it.item]), name: c.name, short: c.name, count: `×${n}`, about: `${c.blurb}. ${n} of ${ITEM_MAX} · ${c.price ? fmt.format(c.price) : 'free'} at ${c.where}`, it };
}

/* ---------- The weapons and the grid (the inventory, the business card's Bag) ---------- */

export interface GridOpts {
  /** A gun's ammo as he carries it (walk mode); without it, its magazine and spare rounds */
  ammo?(id: WeaponId): [number, number];
  /** May he carry this gun (the starters unlock with score) */
  may(id: WeaponId): boolean;
  /** Buttons to drag and tap (the inventory) or a picture of it (the business card) */
  live: boolean;
  /** What's selected: a grid space (0-15), a weapon slot (-1, -2) or a hotbar slot (-3 to -7: keys 3-7) */
  sel?: number | null;
  /** The weapon slot whose gun is out */
  out?: { slot: 0 | 1 | null };
  /** Where something was just dropped (it settles with a bounce) */
  land?: number | null;
}
/** The two weapon slots, hotbar slots 3-7 (Phase 6) and the 4 x 4 grid, as strings of markup */
export function gridParts(save: TycoonSave, o: GridOpts) {
  const tag = o.live ? 'button type="button"' : 'div';
  const end = o.live ? 'button' : 'div';
  const weapons = ([0, 1] as const)
    .map((i) => {
      const w = save.inventory.guns[i];
      const t = w ? thing(save, `gun:${w}`, o.ammo) : null;
      const on = o.sel === -1 - i;
      const out = o.out?.slot === i;
      return (
        `<${tag} class="inv-slot${t ? '' : ' is-empty'}${on ? ' is-sel' : ''}${out ? ' is-out' : ''}${o.land === -1 - i ? ' is-landed' : ''}" data-slot="${i}"${o.live ? ` aria-pressed="${on}"` : ''} aria-label="Weapon slot ${i + 1}: ${t ? esc(t.name) : 'empty'}">` +
        `<span class="inv-key">${i + 1}</span>${t ? `<span class="inv-art">${t.art}</span><span class="inv-name">${esc(t.short)}</span><span class="inv-count">${t.count}</span>` : '<span class="inv-name">Empty</span>'}` +
        `${out ? '<span class="inv-badge">Out</span>' : ''}</${end}>`
      );
    })
    .join('');
  // Hotbar slots 3-7: what he put on each (dim while he has none of it), or empty
  const bar = save.inventory.bar
    .map((id, b) => {
      const t = id ? thing(save, `item:${id}`) : null;
      const i = -3 - b;
      const on = o.sel === i;
      const none = !!id && !(save.inventory.items[id] ?? 0);
      return (
        `<${tag} class="inv-slot inv-barslot${t ? '' : ' is-empty'}${none ? ' is-none' : ''}${on ? ' is-sel' : ''}${o.land === i ? ' is-landed' : ''}" data-bar="${b}"${o.live ? ` aria-pressed="${on}"` : ''} aria-label="Hotbar slot ${BAR_KEY + b}: ${t ? esc(t.name) : 'empty'}">` +
        `<span class="inv-key">${BAR_KEY + b}</span>${t ? `<span class="inv-art">${t.art}</span><span class="inv-name">${esc(t.short)}</span><span class="inv-count">${t.count}</span>` : '<span class="inv-name">Empty</span>'}` +
        `</${end}>`
      );
    })
    .join('');
  const cells = layout(save, o.may)
    .map((k, i) => {
      const t = k ? thing(save, k, o.ammo) : null;
      const on = o.sel === i;
      return (
        `<${tag} class="inv-cell${t ? '' : ' is-empty'}${on ? ' is-sel' : ''}${o.land === i ? ' is-landed' : ''}" data-cell="${i}"${o.live ? ` aria-pressed="${on}"` : ''} aria-label="${t ? esc(t.name) : `Space ${i + 1}: empty`}">` +
        (t ? `<span class="inv-art">${t.art}</span><span class="inv-name">${esc(t.short)}</span>${t.count ? `<span class="inv-count">${t.count}</span>` : ''}` : '') +
        `</${end}>`
      );
    })
    .join('');
  return { weapons, bar, cells };
}
/**
 * The hub's Bag tab (docs/header-plan.md): the two weapon slots, then only what's in the bag (a row each: its art,
 * name and count, and Use on a snack or a boost, where the hotbar's would work; greyed in the City view), how full
 * it is, and the ways to get more (the Armoury, the Night Market)
 */
export function bagHtml(save: TycoonSave, o: { may(id: WeaponId): boolean; walking: boolean }) {
  const { weapons } = gridParts(save, { may: o.may, live: false });
  const keys = layout(save, o.may);
  const things = keys.map((k) => (k ? thing(save, k) : null)).filter((t): t is NonNullable<typeof t> => !!t);
  const rows = things
    .map((t) => {
      const use =
        t.it.kind === 'item'
          ? `<button type="button" class="mk-btn is-small bag-use" data-bag-use="${t.it.item}" ${o.walking ? '' : 'disabled'} aria-label="Use: ${esc(t.name)}">Use</button>`
          : '';
      const count = t.it.kind === 'gun' ? `${t.count} rounds` : t.count;
      return `<li class="set-row bag-row"><span class="bag-art" aria-hidden="true">${t.art}</span><span class="set-name"><span class="set-label">${esc(t.name)}</span><small class="set-hint">${esc(count)}</small></span>${use}</li>`;
    })
    .join('');
  return (
    `<p class="bag-head">Weapons</p><div class="inv-weapons is-card">${weapons}</div>` +
    `<p class="bag-head bag-head-row"><span>Your bag</span><span class="bag-count">${things.length} / ${keys.length}</span></p>` +
    (rows ? `<ul class="bag-list">${rows}</ul>` : '<p class="hub-text">Nothing in it yet</p>') +
    (o.walking ? '' : '<p class="walk-pad">Use things on foot</p>') +
    `<div class="city-panel-actions bag-ways"><button type="button" class="chip-link" data-bag-go="plan">The Armoury</button><button type="button" class="chip-link" data-bag-go="nightmarket">The Night Market</button></div>` +
    findsHtml(save)
  );
}

/** Closer than this to the nearest seller (tiles), Find more says it's right here (travel-ui.ts's ARRIVE is 6) */
const HERE_R = 8;
/** A gem, as the finds are drawn on the street (finds3d.ts) */
const GEM = 'M12 2l6 10-6 10-6-10z M6 12h12';
/**
 * The collection (the inventory plan's Phase 7, finds.ts): how many he's found of all of them, then a row a set with
 * its colour, where to look, how many of its five, and its badge once it's full
 */
export function findsHtml(save: TycoonSave) {
  const rows = FIND_SETS.map((f) => {
    const p = setProgress(save, f.id);
    return (
      `<li class="set-row bag-row find-row${p.full ? ' is-full' : ''}"><span class="bag-art find-art" style="--find:${f.colour}" aria-hidden="true">${icon(GEM)}</span>` +
      `<span class="set-name"><span class="set-label">${esc(f.name)}</span><small class="set-hint">${esc(f.area)} · ${p.n} of ${p.of}</small></span>` +
      `${p.full ? `<span class="find-badge">${esc(f.badge)}</span>` : `<span class="find-left">${p.of - p.n} left</span>`}</li>`
    );
  }).join('');
  return (
    `<p class="bag-head bag-head-row"><span>Finds</span><span class="bag-count">${save.finds.length} / ${FINDS.length}</span></p>` +
    `<ul class="bag-list" aria-label="Finds">${rows}</ul>` +
    `<p class="walk-pad">Look on the pavements, on foot</p>`
  );
}

/**
 * The hub's Bag tab worked (docs/header-plan.md): painted from the save, its Use through the hotbar's own use (walk.ts
 * `useItem()`), its ways to get more opening a building's panel; `paint()` when the tab shows
 */
export function hubBag(grid: HTMLElement, d: { save(): TycoonSave; may(id: WeaponId): boolean; walking(): boolean; use(id: ItemId): void; open(spot: string): void }) {
  const paint = () => repaint(grid, bagHtml(d.save(), { may: d.may, walking: d.walking() }));
  grid.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const use = t.closest<HTMLButtonElement>('[data-bag-use]');
    if (use && !use.disabled) {
      d.use(use.dataset.bagUse as ItemId);
      setTimeout(paint, 60);
      return;
    }
    const go = t.closest<HTMLButtonElement>('[data-bag-go]');
    if (go) d.open(go.dataset.bagGo!);
  });
  return { paint };
}

/** What using one says when it can't be used (Phase 5: each where it works) */
function notNow(id: ItemId, why: InvResult & { ok: false }) {
  const c = ITEM_CATALOG[id];
  if (why.why === 'stock') return `No ${c.name.toLowerCase()} left`;
  if (why.why === 'active') return id === 'flyers' ? 'Your flyers are still out' : `${c.name} still going`;
  if (why.why === 'empty') return 'Stock your stall first';
  return c.use;
}
/** What using one says when it's used */
const USED: Record<ItemId, string> = {
  snack: 'Snack eaten',
  energy: 'Energy drink · run faster, never out of breath',
  nitro: 'Nitro',
  flyers: `Flyers out · twice the customers for ${FLYERS.minutes} min`,
};
/** Use a consumable from the inventory, the hotbar or a key (N in the car): where it works, it's used up and its boost starts */
function useOne(d: Pick<HotbarDeps, 'game' | 'here' | 'boosts' | 'now'>, id: ItemId) {
  const game = d.game;
  const r = useItem(game.save(), id, { ...d.here(), now: Date.now(), on: (b) => d.boosts.on(b, d.now()) });
  if (!r.ok) {
    game.toast(notNow(id, r), 3600);
    game.sfx('denied');
    return false;
  }
  if (id === 'energy' || id === 'nitro') d.boosts.start(id, d.now());
  game.commit();
  game.sfx(id === 'nitro' ? 'kartBoost' : 'buy');
  if (id !== 'nitro') game.toast(USED[id], 3200);
  return true;
}

/** One consumable bought where it's sold (a snack at a diner, an energy drink at a coffee cart...): into the bag, if there's room and the Dorras */
export function buyAt(game: GameDeps, id: ItemId, where: string) {
  const s = game.save();
  const c = ITEM_CATALOG[id];
  const r = buyItem(s, id);
  if (!r.ok) {
    game.toast(r.why === 'max' ? `Bag full · ${ITEM_MAX} max` : whyNot(r.why, c.level));
    game.sfx('denied');
    return false;
  }
  game.commit();
  game.sfx('buy');
  game.toast(`${where} · ${c.name.toLowerCase()} bought · ${s.inventory.items[id]} / ${ITEM_MAX} in bag`, 3600);
  return true;
}

/* ---------- The hotbar and the inventory ---------- */

export interface HotbarCombat {
  readonly armed: boolean;
  readonly geared: boolean;
  readonly weapon: WeaponId;
  draw(id: WeaponId): boolean;
  holster(): void;
  ammo(id: WeaponId): [number, number];
  canTake(id: WeaponId): boolean;
  /** The weapon slots changed in the save: the rules read them again */
  setLoadout(): void;
}
export interface HotbarDeps {
  game: GameDeps;
  combat: HotbarCombat;
  touched(): void;
  /** The inventory opened (free the mouse, stand him still) and closed */
  opened(): void;
  closed(): void;
  /** Where Degen is, for what can be used there (Phase 5) */
  here(): Omit<Here, 'now' | 'on'>;
  /** The boosts on him (walk mode's), on its clock in seconds */
  boosts: Boosts;
  now(): number;
  /** Where he stands, and the world map's waypoint (the item card's "Set waypoint" to the nearest seller: Phase 6) */
  pos(): { x: number; z: number };
  waypoint?(at: { x: number; z: number }, name: string): void;
}

/** Two taps on the same thing this close together (ms) are a double tap */
const DOUBLE = 380;
/** A press that moves this far (px) is a drag */
const DRAG = 6;
/** The mouse wheel steps the hotbar at most this often (ms) */
const WHEEL_GAP = 120;
/** How long what's dropped keeps its settling bounce (ms; the animation's own length is in inventory.css) */
const LAND_MS = 400;

export function createHotbar(root: HTMLElement, d: HotbarDeps) {
  const bar = root.querySelector<HTMLElement>('[data-hotbar]')!;
  const boostsEl = root.querySelector<HTMLElement>('[data-boosts]')!;
  let boostsShown = '';
  const panel = root.querySelector<HTMLElement>('[data-inv]')!;
  const weaponsEl = panel.querySelector<HTMLElement>('[data-inv-weapons]')!;
  const gridEl = panel.querySelector<HTMLElement>('[data-inv-grid]')!;
  const barRowEl = panel.querySelector<HTMLElement>('[data-inv-bar]')!;
  const infoEl = panel.querySelector<HTMLElement>('[data-inv-info]')!;
  let shown = '';
  let open = false;
  /** Selected in the inventory: a grid space (0-15), a weapon slot (-1 slot 1, -2 slot 2) or a hotbar slot (-3 to -7) */
  let sel: number | null = null;
  let tapped = { at: -99, t: 0 };
  let wheelAt = 0;
  /** Where something was just dropped, and when */
  let land = { at: null as number | null, t: 0 };
  /** A mouse that hovers: the tip and the right-click */
  const fine = matchMedia('(hover: hover) and (pointer: fine)');

  const save = () => d.game.save();
  /** The bar's slots: all he put on 1-7 on a keyboard; a touch screen's four, the first of his slots 3-7 he has something on (Phase 6) */
  const coarse = matchMedia('(pointer: coarse)');
  const barSlots = () => (coarse.matches ? slots(save(), HOT_SLOTS) : slots(save()));
  const may = (id: WeaponId) => d.combat.canTake(id);
  /** The hotbar slot lit now ('hands': nothing out) */
  function current() {
    const g = save().inventory.guns;
    if (d.combat.armed) return d.combat.weapon === g[1] && g[1] !== g[0] ? 'gun1' : d.combat.weapon === g[0] ? 'gun0' : 'hands';
    return 'hands';
  }
  const outSlot = (): 0 | 1 | null => {
    const c = current();
    return c === 'gun0' ? 0 : c === 'gun1' ? 1 : null;
  };
  /** Nothing in his hands: his fists */
  function hands() {
    d.combat.holster();
  }
  function drawGun(w: WeaponId) {
    if (!d.combat.draw(w)) d.game.toast(`The ${WEAPONS[w].name} isn't unlocked yet.`);
  }
  function pickAt(x: Slot | undefined) {
    const a = pickSlot(x);
    if (!a || !x) return false;
    d.touched();
    const at = current();
    switch (a.do) {
      case 'draw':
        // (the gun out already: put it away, empty hands)
        if (at === slotKey(x)) hands();
        else drawGun(a.weapon);
        break;
      case 'empty':
        // (empty hands are his fists: the gun out goes away)
        hands();
        d.game.toast(`Weapon slot ${x.kind === 'gun' ? x.i + 1 : ''} is empty. Fill it in the bag.`);
        break;
      case 'use':
        useOne(d, a.item);
        break;
    }
    paint();
    return true;
  }
  /** Pick the hotbar slot with key n + 1 (1-7) */
  const pick = (n: number) => pickAt(barSlots().find((x) => x.key === n + 1));
  /** Step to the next (or previous) of the weapons and empty hands */
  function step(dir: 1 | -1) {
    const key = stepKey(save(), current(), dir);
    if (key === 'hands') {
      hands();
      paint();
      return true;
    }
    return pickAt(slots(save()).find((x) => slotKey(x) === key));
  }

  /* ----- The inventory ----- */

  /** A rule changed the save: keep it, let the rules read the weapons again, repaint */
  function done(r: InvResult, sfx = true, place = 'Only guns go in the weapon slots.') {
    if (!r.ok) {
      d.game.toast(r.why === 'room' ? 'No room there' : r.why === 'place' ? place : whyNot(r.why === 'stock' ? 'stock' : 'place'));
      d.game.sfx('denied');
      paint();
      return false;
    }
    d.game.commit();
    d.combat.setLoadout();
    if (sfx) d.game.sfx('gear');
    paint();
    return true;
  }
  /** Something just landed at `i`: it settles with a bounce, and the selection goes with it */
  function landed(i: number) {
    land = { at: i, t: performance.now() };
    sel = i;
    paint();
  }
  /** A hotbar slot's index (0 is key 3) from a selection (-3 to -7), or -1 */
  const barOf = (i: number) => (i <= -3 && i >= -2 - BAR_SIZE ? -3 - i : -1);
  /** Drop what was dragged from `from` onto `to` (grid spaces 0-15, weapon slots -1 and -2, hotbar slots -3 to -7) */
  function drop(from: number, to: number) {
    if (from === to) return;
    const s = save();
    const fb = barOf(from);
    const tb = barOf(to);
    // Onto a hotbar slot: a consumable from the bag, or another hotbar slot's (they trade places)
    if (tb >= 0) {
      const id = fb >= 0 ? s.inventory.bar[fb] : from >= 0 ? (parseKey(layout(s, may)[from]) as { item?: ItemId } | null)?.item : undefined;
      if (done(id ? assignBar(s, tb, id) : { ok: false, why: 'place' }, true, 'Only things to use go on slots 3-7.')) landed(to);
      return;
    }
    // Off a hotbar slot, into the bag: off the hotbar (it stays in the bag)
    if (fb >= 0) {
      if (to >= 0 && done(assignBar(s, fb, null))) sel = null;
      return paint();
    }
    let r: InvResult = { ok: true };
    if (from >= 0 && to >= 0) r = moveCell(s, from, to, may);
    else if (from >= 0) r = equipCell(s, from, (-1 - to) as 0 | 1, may);
    else if (to >= 0) r = unequip(s, (-1 - from) as 0 | 1, to, may);
    else swapSlots(s);
    if (done(r, !(from >= 0 && to >= 0))) landed(to);
  }
  /** What's at a selection: its key and the thing */
  function at(i: number | null) {
    if (i === null) return null;
    const s = save();
    const b = barOf(i);
    const key = i >= 0 ? layout(s, may)[i] : b >= 0 ? (s.inventory.bar[b] ? `item:${s.inventory.bar[b]}` : '') : s.inventory.guns[-1 - i] ? `gun:${s.inventory.guns[-1 - i]}` : '';
    return key ? thing(s, key, (w) => d.combat.ammo(w)) : null;
  }
  /** The actions on the selected thing, the first the one a double tap or Enter does */
  function actions(i: number | null): { id: string; label: string }[] {
    const t = at(i);
    if (!t || i === null) return [];
    // A hotbar slot: use it (while he has some), take it off the slot
    if (barOf(i) >= 0) {
      const has = t.it.kind === 'item' && (save().inventory.items[t.it.item] ?? 0) > 0;
      return [...(has ? [{ id: 'use', label: 'Use' }] : []), ...(d.waypoint ? [{ id: 'way', label: 'Find more' }] : []), { id: 'clear', label: 'Off hotbar' }];
    }
    if (i < 0) {
      const slot = -1 - i;
      return [outSlot() === slot ? { id: 'away', label: 'Put away' } : { id: 'draw', label: 'Draw' }, { id: 'unequip', label: 'Back in bag' }];
    }
    if (t.it.kind === 'gun') {
      const g = save().inventory.guns;
      const out = outSlot();
      const first = !g[0] ? 0 : !g[1] ? 1 : out === 0 ? 1 : 0;
      return [first, 1 - first].map((k) => ({ id: `slot${k}`, label: `${g[k] ? 'Swap' : 'To'} slot ${k + 1}` }));
    }
    // A consumable: use it, on or off the hotbar, and the way to more of it (the nearest seller on the world map)
    if (t.it.kind !== 'item') return [];
    const onBar = save().inventory.bar.includes(t.it.item);
    return [
      { id: 'use', label: 'Use' },
      onBar ? { id: 'offbar', label: 'Off hotbar' } : { id: 'tobar', label: 'To hotbar' },
      ...(d.waypoint ? [{ id: 'way', label: 'Find more' }] : []),
    ];
  }
  /** A right-click's quick move: a weapon back in the bag, a hotbar slot cleared, the rest their first action */
  const quick = (i: number) =>
    barOf(i) >= 0 ? (at(i) ? { id: 'clear', label: 'Off hotbar' } : undefined) : i < 0 ? (at(i) ? { id: 'unequip', label: 'Back in bag' } : undefined) : actions(i)[0];
  function act(id: string, i: number | null = sel) {
    const t = at(i);
    if (!t || i === null) return;
    d.touched();
    if (id === 'slot0' || id === 'slot1') {
      const k = id === 'slot0' ? 0 : 1;
      if (done(equipCell(save(), i, k, may))) landed(-1 - k);
      return;
    }
    if (id === 'unequip') {
      const key = t.it.kind === 'gun' ? `gun:${t.it.weapon}` : '';
      if (done(unequip(save(), (-1 - i) as 0 | 1, undefined, may))) {
        const to = layout(save(), may).indexOf(key);
        if (to >= 0) landed(to);
        else sel = null;
      }
      return paint();
    }
    if (id === 'clear') {
      if (done(assignBar(save(), barOf(i), null))) sel = null;
      return paint();
    }
    if ((id === 'tobar' || id === 'offbar') && t.it.kind === 'item') {
      const item = t.it.item;
      const r = id === 'tobar' ? toBar(save(), item) : offBar(save(), item);
      if (!r.ok && r.why === 'room') d.game.toast('Slots 3-7 are full. Take one off first.', 3600);
      else if (done(r) && id === 'tobar') d.game.toast(`${t.name} · key ${BAR_KEY + save().inventory.bar.indexOf(item)}`, 2600);
      return paint();
    }
    if (id === 'way' && t.it.kind === 'item' && d.waypoint) {
      const p = d.pos();
      const b = nearestSeller(t.it.item, p.x, p.z);
      if (!b) return void d.game.toast('Not sold anywhere yet');
      // (stood at it already: the waypoint would only say "Arrived")
      if (Math.hypot(b.x - p.x, b.z - p.z) < HERE_R) return void d.game.toast(`Sold right here · ${b.name}`, 3200);
      d.waypoint({ x: b.x, z: b.z }, `${b.name} · ${ITEM_CATALOG[b.sells].name}`);
      d.game.toast(`Waypoint set · ${b.name}`, 3200);
      return;
    }
    if (id === 'draw' && t.it.kind === 'gun') drawGun(t.it.weapon);
    else if (id === 'away') hands();
    else if (id === 'use' && t.it.kind === 'item') useOne(d, t.it.item);
    paint();
  }
  const primary = (i: number) => {
    const a = actions(i)[0];
    if (a) act(a.id, i);
  };
  function select(i: number | null) {
    sel = i;
    paint();
  }

  function paint() {
    const s = save();
    const list = barSlots();
    const now = current();
    // (a signature first: the bar is checked every frame, painted only when it changes)
    const sig = `${now}|${list.map((x) => (x.kind === 'gun' && x.weapon ? `${x.weapon}:${d.combat.ammo(x.weapon).join('/')}` : x.kind === 'item' ? `${x.item}:${x.n}` : slotKey(x))).join(',')}`;
    if (sig !== shown) {
      shown = sig;
      repaint(
        bar,
        list
          .map((x, i) => {
            const k = slotKey(x);
            const art = x.kind === 'gun' ? (x.weapon ? gunArt(x.weapon) : '') : icon(ITEM_ICONS[x.item]);
            // (a gun's count is its magazine; its reserve under it, shown on phones where the header leaves it out)
            const ammo = x.kind === 'gun' && x.weapon ? d.combat.ammo(x.weapon) : null;
            const count = ammo ? `<span class="hb-count">${ammo[0]}</span><small class="hb-res">/${ammo[1]}</small>` : x.kind === 'item' ? `<span class="hb-count">×${x.n}</span>` : '';
            const name = slotName(x);
            return (
              `<button type="button" class="hb-slot hb-${x.kind}${x.kind === 'gun' && !x.weapon ? ' is-empty' : ''}" data-hb="${x.key - 1}" aria-pressed="${k === now}" aria-label="${x.key}: ${esc(name)}">` +
              `<span class="hb-art">${art}</span><span class="hb-name">${esc(name)}</span>${count}<kbd class="hb-key">${x.key}</kbd></button>`
            );
          })
          .join('')
      );
    }
    if (!open) return;
    const out = { slot: outSlot() };
    const landing = land.at !== null && performance.now() - land.t < LAND_MS ? land.at : null;
    const { weapons, bar: barRow, cells } = gridParts(s, { ammo: (w) => d.combat.ammo(w), may, live: true, sel, out, land: landing });
    repaint(weaponsEl, weapons);
    repaint(barRowEl, barRow);
    repaint(gridEl, cells);
    const t = at(sel);
    repaint(
      infoEl,
      t
        ? `<div class="inv-about"><b>${esc(t.name)}</b><small>${esc(t.about)}</small>${t.stats ?? ''}</div><div class="inv-acts">${actions(sel)
            .map((a) => `<button type="button" class="chip-link" data-inv-act="${a.id}">${a.label}</button>`)
            .join('')}</div>`
        : `<div class="inv-about"><b>Your bag</b><small>${
            fine.matches
              ? 'Drag guns to slots 1-2, things to use to 3-7. Double click to use.'
              : 'Drag guns to slots 1-2, things to use to 3-7. Double tap to use.'
          }</small></div>`
    );
    // (the tip follows what it shows: ammo after a reload, a space emptied under it)
    if (tipAt !== null) tipFor(tipAt);
  }

  /* The tip under a mouse: what's hovered, its stats and its right-click */
  let tip: HTMLElement | null = null;
  let tipAt: number | null = null;
  function tipFor(i: number | null, el?: Element) {
    const t = i === null || drag?.moved ? null : at(i);
    if (!t || i === null) {
      tip?.remove();
      tip = null;
      tipAt = null;
      return;
    }
    tipAt = i;
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'inv-tip';
      tip.setAttribute('role', 'tooltip');
      document.body.append(tip);
    }
    const q = quick(i);
    repaint(tip, `<b>${esc(t.name)}</b><small>${esc(t.about)}</small>${t.stats ?? ''}${q ? `<span class="inv-tip-hint">Right-click · ${q.label}</span>` : ''}`);
    if (!el) return;
    // Over the thing if there's room, under it if not, inside the window
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const top = r.top - h - 8 >= 8 ? r.top - h - 8 : r.bottom + 8;
    tip.style.left = `${Math.round(Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)))}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function show() {
    if (open) return;
    open = true;
    sel = null;
    panel.hidden = false;
    root.classList.add('is-inv');
    d.opened();
    paint();
    // (the keyboard starts on weapon slot 1)
    weaponsEl.querySelector<HTMLElement>('[data-slot="0"]')?.focus({ preventScroll: true });
  }
  function close() {
    if (!open) return false;
    open = false;
    drag = null;
    ghost?.remove();
    ghost = null;
    panel.hidden = true;
    tipFor(null);
    root.classList.remove('is-inv');
    d.closed();
    return true;
  }
  /** Where a press landed: a grid space (0-15), a weapon slot (-1, -2) or a hotbar slot (-3 to -7) */
  const targetOf = (el: Element | null) => {
    const c = el?.closest<HTMLElement>('[data-cell], [data-slot], [data-bar]');
    if (!c || !panel.contains(c)) return null;
    return c.dataset.cell !== undefined ? Number(c.dataset.cell) : c.dataset.bar !== undefined ? -3 - Number(c.dataset.bar) : -1 - Number(c.dataset.slot);
  };
  /** The element at a selection */
  const elOf = (i: number) => panel.querySelector<HTMLElement>(i >= 0 ? `[data-cell="${i}"]` : barOf(i) >= 0 ? `[data-bar="${barOf(i)}"]` : `[data-slot="${-1 - i}"]`);
  const filled = (i: number) => !!at(i);

  // Dragging (mouse or finger): a press that moves becomes a drag with a ghost under the pointer; one that doesn't is a tap
  let drag: { from: number; id: number; x: number; y: number; moved: boolean } | null = null;
  let ghost: HTMLElement | null = null;
  let over: Element | null = null;
  panel.addEventListener('pointerdown', (e) => {
    const i = targetOf(e.target as Element);
    if (i === null || e.button > 0) return;
    drag = { from: i, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > DRAG && filled(drag.from)) {
      drag.moved = true;
      const src = elOf(drag.from);
      ghost = document.createElement('div');
      ghost.className = 'inv-ghost';
      ghost.innerHTML = src?.querySelector('.inv-art')?.outerHTML ?? '';
      document.body.append(ghost);
      src?.classList.add('is-lifted');
      tipFor(null);
    }
    if (!drag.moved || !ghost) return;
    e.preventDefault();
    ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-cell], [data-slot], [data-bar]') ?? null;
    if (el !== over) {
      over?.classList.remove('is-over');
      over = el && panel.contains(el) ? el : null;
      over?.classList.add('is-over');
    }
  });
  const endDrag = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { from, moved } = drag;
    drag = null;
    over?.classList.remove('is-over');
    over = null;
    panel.querySelector('.is-lifted')?.classList.remove('is-lifted');
    if (ghost) {
      ghost.remove();
      ghost = null;
    }
    if (e.type === 'pointercancel') return;
    if (moved) {
      const to = targetOf(document.elementFromPoint(e.clientX, e.clientY));
      if (to !== null) {
        sel = to;
        drop(from, to);
      }
      return;
    }
    // A tap: select it; a second tap on it soon after does its first action
    const now = performance.now();
    const twice = tapped.at === from && now - tapped.t < DOUBLE;
    tapped = { at: from, t: now };
    sel = from;
    if (twice) primary(from);
    else paint();
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  // A mouse: the tip over what's hovered, and the right-click's quick move
  panel.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || !fine.matches || drag?.moved) return;
    const el = (e.target as Element).closest('[data-cell], [data-slot], [data-bar]');
    const i = targetOf(el);
    if (i !== tipAt) tipFor(i, el ?? undefined);
  });
  panel.addEventListener('pointerleave', () => tipFor(null));
  panel.addEventListener('contextmenu', (e) => {
    const i = targetOf(e.target as Element);
    if (i === null) return;
    e.preventDefault();
    const q = quick(i);
    if (!q) return;
    sel = i;
    act(q.id, i);
  });
  panel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-inv-close]')) return void close();
    // Sort the bag (Phase 6): the guns, then the things to use, no gaps
    if (t.closest('[data-inv-sort]')) {
      sortGrid(save(), may);
      sel = null;
      done({ ok: true });
      return;
    }
    const a = t.closest<HTMLElement>('[data-inv-act]')?.dataset.invAct;
    if (a) return act(a);
    // (Enter or Space on a space or a slot: a click with no pointer: its first action)
    const i = targetOf(t);
    if (i !== null && e.detail === 0) {
      sel = i;
      primary(i);
    }
  });
  /** Arrow keys (the d-pad): round the grid, up from its top row to the weapon slots */
  function move(dx: number, dy: number) {
    const i = moveSel(sel, dx, dy);
    select(i);
    elOf(i)?.focus({ preventScroll: true });
  }
  panel.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft') move(-1, 0);
    else if (k === 'ArrowRight') move(1, 0);
    else if (k === 'ArrowUp') move(0, -1);
    else if (k === 'ArrowDown') move(0, 1);
    else return;
    e.preventDefault();
  });
  // Focus follows the selection when it's moved with the keyboard
  panel.addEventListener('focusin', (e) => {
    const i = targetOf(e.target as Element);
    if (i !== null && i !== sel && !drag) {
      sel = i;
      paint();
    }
  });

  // (a finger's tap acts at once, with the thumb still on the walk stick: onTap() in ui.ts)
  onTap(bar, (b) => pick(Number(b.dataset.hb)), '[data-hb]');
  root.querySelector('[data-inv-open]')?.addEventListener('click', () => (open ? close() : show()));

  return {
    pick,
    step,
    /** Per frame on foot: the bar (and the inventory while it's open) kept up to date */
    update: paint,
    /** Nothing in his hands (no gun drawn): his fists (brawl.ts) */
    get handsEmpty() {
      return !d.combat.armed;
    },
    /** Walking starts with the bar painted afresh */
    reset() {
      shown = '';
    },
    /** The inventory (Tab, the Bag button, View on a gamepad) */
    get open() {
      return open;
    },
    toggle() {
      return open ? close() : (show(), true);
    },
    close,
    /** A gamepad in the inventory (`edge(i)`: button i just pressed): the d-pad moves, A does the selected thing's first action, B or View closes */
    pad(edge: (i: number) => boolean) {
      if (!open) return;
      if (edge(1) || edge(8)) return void close();
      if (edge(0) && sel !== null) primary(sel);
      if (edge(14) || edge(15)) move(edge(14) ? -1 : 1, 0);
      if (edge(12) || edge(13)) move(0, edge(12) ? -1 : 1);
    },
    /** Where things are sold, a prompt each on foot ("Coffee cart · Energy drink"), and buying one there */
    doors: SELLERS.map((b) => ({ id: `buy:${b.id}`, x: b.x, z: b.z, label: `${b.name} · ${ITEM_CATALOG[b.sells].name}` })),
    buy(id: string) {
      const b = SELLERS.find((x) => x.id === id);
      if (b) buyAt(d.game, b.sells, b.name);
    },
    /** Use one by its key (N in your car: the nitro), not from a slot */
    use: (id: ItemId) => useOne(d, id),
    /** Every frame in walk mode, whatever he's in: the boosts on now as chips with the seconds left (the flyers' minutes) */
    paintBoosts() {
      const now = d.now();
      const fly = Math.max(0, save().flyers - Date.now()) / 1000;
      const on: [ItemId, number][] = [
        ...(['energy', 'nitro'] as BoostId[]).map((id): [ItemId, number] => [id, d.boosts.left(id, now)]),
        ['flyers', fly],
      ];
      const html = on
        .filter(([, t]) => t > 0)
        .map(([id, t]) => `<span class="boost-chip boost-${id}" title="${esc(ITEM_CATALOG[id].name)}">${icon(ITEM_ICONS[id])}<b>${t >= 60 ? `${Math.ceil(t / 60)}m` : `${Math.ceil(t)}s`}</b></span>`)
        .join('');
      if (html !== boostsShown) {
        boostsShown = html;
        boostsEl.innerHTML = html;
        boostsEl.hidden = !html;
      }
    },
    /** A key while the inventory is open: Tab closes it, the rest wait (its own arrows and Enter go to it) */
    key(e: KeyboardEvent, down: boolean) {
      if (e.code !== 'Tab') return false;
      if (down && !e.repeat) close();
      e.preventDefault();
      return true;
    },
    /** The mouse wheel with the mouse captured: a step a notch, at most one every 120 ms (a trackpad sends a stream) */
    wheel(dir: 1 | -1) {
      const now = performance.now();
      if (now - wheelAt < WHEEL_GAP) return;
      wheelAt = now;
      step(dir);
    },
  };
}

export type Hotbar = ReturnType<typeof createHotbar>;

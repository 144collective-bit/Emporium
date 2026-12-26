/*
 * The hub (docs/menu-plan.md Phase 2): one menu for everything that isn't a place or a shop, the game's pause
 * screen, in the menus' arcade kit (menus.css `.mk-hub`, menukit.ts). Markup `[data-hub]` in CityMap.astro.
 *
 * - Its tabs: Map (the world map, the places by district with Go and a waypoint: hubtabs-ui.ts, the comic and the links), Bag, Business (the business card,
 *   tycoon-ui.ts), Missions (your level and badges, missions-ui.ts), Profile (profile-ui.ts), Settings (settings-ui.ts:
 *   sub-tabs Game, Graphics, Camera, Controls, Touch, Sound: docs/settings-plan.md) and Online when there's a game server
 *   (multiplayer.ts). Tabs a mode can't use are hidden (`data-hub-walk`: walking only).
 * - It opens from the header's hub button (`[data-hub-open]`), Esc (index.ts: after whatever else Esc closes),
 *   Start on a gamepad (walk.ts) and the header's pills on a tab (`[data-hub-tab]`: the Dorras readout on
 *   Business, the level on Missions). The page makes it (CityMap.astro), so it works before the 3D city is up
 *   and where it can't run; the city fills in its hooks.
 * - Walking it pauses the walk (hooks.opened / closed); in the City view the city keeps turning behind it.
 * - Esc, its ×, B on a gamepad and a tap outside it close it. What opens a screen of its own from inside it (the
 *   world map, the inventory, a place's panel, the fitting room, the character screen) closes it first.
 */
import { menuKit, type Input } from './menukit';
import type { Dir } from './menunav';

export type HubTab = 'map' | 'bag' | 'business' | 'missions' | 'profile' | 'settings' | 'online';

export interface HubHooks {
  /** It opened, or closed (walking: Degen stands still, then carries on) */
  opened?(): void;
  closed?(): void;
  /** A tab is showing (Business paints the card, Missions the badges) */
  tab?(id: HubTab): void;
}

/** Phones, upright or on their side: the header's one slim row (controls.css) */
const PHONE = '(max-width: 640px), (pointer: coarse) and (max-height: 500px)';

/** The d-pad held: how long before it repeats, then how often (ms) */
const REPEAT_FIRST = 380;
const REPEAT_EVERY = 90;

/** Inside the hub, these open screens of their own: the hub closes first */
const OWN_SCREENS = '[data-worldmap-open], [data-inv-open], [data-dir-spot], [data-map-go], [data-bag-go], [data-open-char], [data-open-fitting], [data-hub-leave], [data-account-open]';

export function createHub(root: HTMLElement) {
  const el = root.querySelector<HTMLElement>('[data-hub]')!;
  const openers = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-hub-open]'));
  const hooks: HubHooks = {};
  let shown = false;
  let back: HTMLElement | null = null;
  /** The d-pad direction held, and when it next repeats */
  let repeat: { i: number; next: number } | null = null;
  // The Settings tab's rows (settings-ui.ts), and the Map and Profile tabs' (hubtabs-ui.ts, docs/header-plan.md):
  // their own chunks, the first time the tab shows
  let settingsUI: Promise<{ shown(): void }> | null = null;
  const loadSettings = () => (settingsUI ??= import('./settings-ui').then(({ createSettingsUI }) => createSettingsUI(root, el)));
  let tabsUI: Promise<{ shown(tab: 'map' | 'profile' | 'missions'): void }> | null = null;
  const loadTabs = () => (tabsUI ??= import('./hubtabs-ui').then(({ createHubTabs }) => createHubTabs(root, el)));
  // The title is the tab you're on (the header carries the game's name: docs/header-plan.md)
  const title = el.querySelector<HTMLElement>('#hub-title');
  const kit = menuKit(el, {
    close: () => void close(),
    onTab: (id) => {
      const name = el.querySelector(`[data-mk-tabs] [data-tab="${id}"]`)?.textContent?.trim();
      if (title && name && title.textContent !== name) title.textContent = name;
      if (id === 'settings') void loadSettings().then((ui) => ui.shown());
      if (shown && (id === 'map' || id === 'profile' || id === 'missions')) void loadTabs().then((ui) => ui.shown(id));
      if (shown) hooks.tab?.(id as HubTab);
    },
  });

  const strip = el.querySelector<HTMLElement>('[data-mk-tabs]')!;
  const tabBtn = (id: string) => strip.querySelector<HTMLButtonElement>(`[data-tab="${id}"]`);
  /** A tab this mode shows (not hidden, nor left out by the CSS: without the 3D city only Map) */
  const usable = (id: string) => {
    const b = tabBtn(id);
    return !!b && !b.hidden && getComputedStyle(b).display !== 'none';
  };
  /** Walking only, or not: the tabs and the lines that depend on the mode */
  function fit() {
    const walking = root.dataset.mode === 'walk';
    // Over the title screen only Settings shows (docs/settings-plan.md: its Settings button opens it)
    el.classList.toggle('is-start', root.classList.contains('has-start'));
    el.querySelectorAll<HTMLElement>('[data-hub-walk]').forEach((n) => (n.hidden = !walking));
    el.querySelectorAll<HTMLElement>('[data-hub-city]').forEach((n) => (n.hidden = walking));
    el.dataset.walking = String(walking);
  }

  /** Open it, on a tab (or the last one) */
  function show(tab?: HubTab) {
    fit();
    const first = Array.from(strip.querySelectorAll<HTMLButtonElement>('[data-tab]')).find((b) => usable(b.dataset.tab!))?.dataset.tab;
    const want = tab && usable(tab) ? tab : usable(kit.tab) ? kit.tab : first;
    const opening = !shown;
    if (opening) {
      shown = true;
      back = document.activeElement as HTMLElement | null;
      el.hidden = false;
      root.classList.add('is-hub', 'is-shopping');
      openers.forEach((b) => b.setAttribute('aria-expanded', 'true'));
      hooks.opened?.();
      kit.shown();
    }
    // (showing a tab tells the hooks; so does opening on the tab already showing)
    if (want) kit.showTab(want, opening && el.dataset.input !== 'touch');
    else hooks.tab?.(kit.tab as HubTab);
  }
  /** Close it (true if it was open) */
  function close() {
    if (!shown) return false;
    shown = false;
    el.hidden = true;
    root.classList.remove('is-hub', 'is-shopping');
    openers.forEach((b) => b.setAttribute('aria-expanded', 'false'));
    hooks.closed?.();
    // (the keyboard goes back where it was, if that's still there)
    if (back && back.isConnected && !el.contains(back)) back.focus({ preventScroll: true });
    back = null;
    return true;
  }

  openers.forEach((b) => b.addEventListener('click', () => (shown ? close() : show())));
  // The header's pills open it on their tab
  root.querySelectorAll<HTMLElement>('[data-hub-tab]').forEach((b) =>
    b.addEventListener('click', (e) => {
      e.preventDefault();
      const t = b.dataset.hubTab as HubTab;
      shown && kit.tab === t ? close() : show(t);
    })
  );
  el.querySelector('[data-hub-close]')?.addEventListener('click', () => close());
  // What opens a screen of its own closes the hub first (in the capture phase, so before that screen opens)
  el.addEventListener(
    'click',
    (e) => {
      if ((e.target as HTMLElement).closest(OWN_SCREENS)) close();
    },
    true
  );
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    close();
  });
  // A tap outside it closes it (not on its own buttons in the header, nor on the wallet's card, nor on the
  // touch buttons' arranging screen opened from its Settings, which it waits under)
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!shown) return;
      const t = e.target as Element;
      if (el.contains(t) || t.closest?.('[data-hub-open], [data-hub-tab], [data-hub-keep], [data-account], [data-char], [data-arrange]')) return;
      close();
    },
    true
  );

  // Phones: the emotes (multiplayer.ts) live in the Online tab, not the header (docs/controls-plan.md Phase 3).
  // Open there for good; picking one (which closes it) closes the hub, so you see the emote play.
  const emotes = root.querySelector<HTMLDetailsElement>('[data-emotes]');
  const home = emotes?.parentElement ?? null;
  const slot = el.querySelector<HTMLElement>('[data-hub-emotes]');
  const phone = matchMedia(PHONE);
  const seat = () => {
    if (!emotes || !home || !slot) return;
    const inHub = phone.matches;
    (inHub ? slot : home).append(emotes);
    emotes.open = inHub;
  };
  seat();
  phone.addEventListener('change', seat);
  emotes?.addEventListener('toggle', () => {
    if (emotes.open || !phone.matches || !slot?.contains(emotes)) return;
    emotes.open = true;
    if (!emotes.hidden) close();
  });

  return {
    hooks,
    show,
    close,
    get open() {
      return shown;
    },
    get tab() {
      return kit.tab as HubTab;
    },
    /** The tabs and lines for the mode it's in (index.ts calls it when walking starts or stops) */
    fit,
    move: (dir: Dir) => kit.move(dir),
    input: (kind: Input) => kit.input(kind),
    /**
     * A gamepad while it's open (`edge(i)`: button i just pressed, `held(i)`: down): the d-pad moves (held, it keeps
     * on: a picker keeps stepping), LB / RB the tabs, LT / RT Settings' sections, A presses, X a row's second action
     * (a place's waypoint), B or Start closes
     */
    pad(edge: (i: number) => boolean, any: boolean, held: (i: number) => boolean = () => false) {
      if (any) kit.input('pad');
      const now = performance.now();
      const DIRS: [number, Dir][] = [[12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']];
      for (const [i, dir] of DIRS) {
        if (edge(i)) {
          kit.move(dir);
          repeat = { i, next: now + REPEAT_FIRST };
        } else if (repeat?.i === i && held(i) && now >= repeat.next) {
          kit.move(dir);
          repeat.next = now + REPEAT_EVERY;
        }
      }
      if (repeat && !held(repeat.i)) repeat = null;
      if (edge(6) || edge(7)) el.dispatchEvent(new CustomEvent('mk-subtab', { detail: edge(6) ? -1 : 1 }));
      // X: the focused row's second action (the Map tab's waypoint: hubtabs-ui.ts)
      if (edge(2)) document.activeElement?.dispatchEvent(new CustomEvent('mk-alt', { bubbles: true }));
      if (edge(4)) kit.step(-1);
      if (edge(5)) kit.step(1);
      if (edge(0)) kit.press();
      if (edge(1) || edge(9)) close();
    },
  };
}

export type Hub = ReturnType<typeof createHub>;

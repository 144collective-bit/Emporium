/*
 * The homes menu (docs/estate-agent-plan.md step 1; this branch's experiment only): Endswood Homes, a page of the hub
 * (hub.ts), so the walk pauses behind it and Esc, the swipe, the keys and the gamepad are the hub's. Its own chunk, the
 * first time it's opened (netparts.ts puts its button on the Map tab, in a build with a game server only).
 *
 * - Its tab is on the hub's strip but never shown there: pressing it by hand opens the page, and stepping the tabs passes it.
 * - Three sections, the settings' chips (LT / RT on a gamepad): Homes, a card each, and a home's own page; Yours; How it works.
 * - A preview for now: what it shows is made up (homesale.ts), and it says so at the top. The Mintra buttons only say what
 *   they'll do. **Take me there** is real: a waypoint at the home's gate.
 */
import type { DeedDoor } from './deeddoors';
import { LOOKS, lookOf, type LookId } from './deedlooks';
import { OFFICE, OFFICE_PLACE } from './homeoffice';
import { homesNow, MINTRA, PREVIEW, SAYS, TO_COME, type HomeForSale } from './homesale';
import { esc } from './ui';

const PICS = import.meta.glob<string>('../../assets/homes/*.webp', { eager: true, query: '?url', import: 'default' });
const pic = (n: number) => PICS[`../../assets/homes/${n}.webp`];

export const HOMES_NAME = 'Endswood Homes';
const SECTIONS = { homes: 'Homes', yours: 'Yours', how: 'How it works' } as const;
type Section = keyof typeof SECTIONS;

const HOW: readonly [string, string][] = [
  ['Pick a home', 'Take a look round its street first.'],
  ['Buy it on Mintra', 'You pay there, from your own wallet. Never in the game.'],
  ['Log in here', 'With the same wallet. Its front door opens for you.'],
  ['Selling', 'Set your price on Mintra. It stays yours until it sells.'],
];
const SMALL_PRINT = "18 or over. Sold on Mintra, not in the game. It's one place in an experimental game that may change or end.";
const WALLET = 'We only read which homes your wallet holds. We never ask it for a payment.';

export function createHomesMenu(hub: HTMLElement, d: { waypoint(at: { x: number; z: number }, name: string): void; seeInside(home: string): boolean }) {
  const tab = document.createElement('button');
  Object.assign(tab, { type: 'button', hidden: true, textContent: HOMES_NAME });
  tab.dataset.tab = 'homes';
  tab.setAttribute('role', 'tab');
  const page = document.createElement('div');
  page.className = 'mk-page hub-page homes';
  page.dataset.page = 'homes';
  page.setAttribute('role', 'tabpanel');
  page.setAttribute('aria-label', HOMES_NAME);
  page.hidden = true;
  hub.querySelector('[data-mk-tabs]')!.append(tab);
  const body = hub.querySelector<HTMLElement>('[data-mk-swipe]')!;
  body.append(page);

  const homes = homesNow(PREVIEW);
  let section: Section = 'homes';
  /** The home looked at, by its number, and how far down the list you were */
  let looking: number | null = null;
  let was = 0;
  /** Only the homes in this scheme, from the show home's chart */
  let only: LookId | null = null;
  /** What a button that isn't ready says, and why the front door he's just tried is locked */
  let note = '';
  let door = '';

  const says = (h: HomeForSale) => `<span class="homes-says" data-says="${h.state}">${SAYS[h.state]}</span>`;
  const shot = (h: HomeForSale) => `<img src="${pic(h.n)}" width="640" height="529" alt="" loading="lazy" decoding="async">`;
  const card = (h: HomeForSale) =>
    `<li><button type="button" class="homes-card" data-home="${h.n}">${shot(h)}<b>${h.door.no} ${esc(h.door.street)}</b>${says(h)}${h.state === 'sale' ? `<small>${esc(h.price ?? TO_COME)}</small>` : ''}</button></li>`;
  const row = (k: string, v: string) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  const list = (of: readonly HomeForSale[]) => `<ul class="homes-list">${of.map(card).join('')}</ul>`;

  /** A scheme's paints, as the chips and a home's page show them */
  const dabs = (id: LookId) => {
    const l = LOOKS[id];
    return `<i class="homes-dabs" aria-hidden="true">${[l.wall, l.feature, l.door].map((c) => `<s style="background:${c}"></s>`).join('')}</i>`;
  };
  /** The homes on the list: all of them, or those in the scheme picked */
  const listed = () => (section === 'yours' ? homes.filter((h) => h.state === 'yours') : only ? homes.filter((h) => lookOf(h.door.home) === only) : homes);
  /** On a home's page: which it is of the list he came from, and the ones either side of it, round and round */
  function steps(h: HomeForSale) {
    const all = listed();
    const at = all.indexOf(h);
    if (at < 0 || all.length < 2) return '';
    const to = (by: number, name: string, mark: string) => {
      const n = all[(at + by + all.length) % all.length];
      return `<button type="button" class="mk-btn is-small" data-homes-step="${n.n}" data-homes-by="${by}" aria-label="${name}: ${n.door.no} ${esc(n.door.street)}">${mark}</button>`;
    };
    return `<div class="homes-steps">${to(-1, 'Previous', '‹')}<span>${at + 1} / ${all.length}</span>${to(1, 'Next', '›')}</div>`;
  }

  function oneHome(h: HomeForSale) {
    const look = lookOf(h.door.home);
    const mintra = MINTRA[h.state];
    return `<div class="homes-bar"><button type="button" class="mk-btn is-small homes-back" data-homes-back>All homes</button>${steps(h)}</div>
      ${door ? `<p class="homes-door" role="status">${esc(door)}</p>` : ''}
      <div class="homes-one">
        <div class="homes-shot">${shot(h)}</div>
        <div class="homes-about">
          <h3 class="homes-name" tabindex="-1">${h.door.no} ${esc(h.door.street)}</h3>
          <dl class="homes-facts">${row('Area', 'Endswood')}${row('Type', 'Bungalow')}${row('Inside', `${dabs(look)}${look[0].toUpperCase()}${look.slice(1)} colours`)}${row('Now', says(h))}${h.state === 'sale' ? row('Price', h.price ? `<b>${esc(h.price)}</b>` : 'To come') : ''}</dl>
          ${mintra ? `<button type="button" class="mk-btn is-main" data-homes-mintra>${mintra} ↗</button>` : ''}
          <button type="button" class="mk-btn" data-homes-inside>See inside</button>
          <button type="button" class="mk-btn" data-homes-go>Take me there</button>
          <p class="homes-note" role="status">${esc(note)}</p>
          ${h.state === 'sale' || h.state === 'ask' ? `<p class="hub-text">${SMALL_PRINT}</p>` : ''}
        </div>
      </div>`;
  }
  /** The schemes' chips: pressed, the homes painted that way */
  const chip = (id: LookId | null) => {
    return `<button type="button" data-homes-look="${id ?? ''}" aria-pressed="${id === only}">${id ? dabs(id) : ''}${id ? `${id[0].toUpperCase()}${id.slice(1)}` : 'All'}</button>`;
  };
  const chips = () => `<div class="homes-looks" role="group" aria-label="Colours inside">${[null, ...(Object.keys(LOOKS) as LookId[])].map(chip).join('')}</div>`;
  const shown = () => chips() + list(listed());
  const yours = () => {
    const mine = listed();
    return `${mine.length ? list(mine) : '<p class="hub-text">No homes yet</p>'}
      <button type="button" class="mk-btn" data-homes-bought>I've just bought a home</button>
      <p class="homes-note" role="status">${esc(note)}</p>
      <p class="hub-text">${WALLET}</p>`;
  };
  const how = () => `<ol class="homes-how">${HOW.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ol><p class="hub-text">${SMALL_PRINT}</p><p class="hub-text">${WALLET}</p>`;

  function paint() {
    const h = homes.find((x) => x.n === looking);
    page.innerHTML = `<p class="homes-preview"><b>Preview</b> Owners are made up, prices to come</p>
      <div class="set-tabs" role="group" aria-label="${HOMES_NAME}">${(Object.keys(SECTIONS) as Section[]).map((s) => `<button type="button" data-homes-section="${s}" aria-pressed="${s === section}">${SECTIONS[s]}</button>`).join('')}</div>
      ${h ? oneHome(h) : section === 'homes' ? shown() : section === 'yours' ? yours() : how()}`;
  }
  const focus = (sel: string) => page.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
  function pick(s: Section, just: LookId | null = null) {
    only = just;
    section = s;
    looking = null;
    note = door = '';
    paint();
    body.scrollTop = 0;
    focus(`[data-homes-section="${s}"]`);
  }
  function look(n: number, why = '') {
    was = body.scrollTop;
    looking = n;
    note = '';
    door = why;
    paint();
    body.scrollTop = 0;
    focus('.homes-name');
  }
  /** To the one before or after it, the button pressed still under his finger */
  function step(n: number, by: string) {
    looking = n;
    note = door = '';
    paint();
    focus(`[data-homes-by="${by}"]`);
  }
  function back() {
    const n = looking;
    looking = null;
    note = door = '';
    paint();
    body.scrollTop = was;
    focus(`[data-home="${n}"]`);
    // (he may have stepped on from the one he opened)
    page.querySelector(`[data-home="${n}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  /** Says why a button does nothing yet, with the keyboard left on it */
  function say(text: string, sel: string) {
    note = text;
    const at = body.scrollTop;
    paint();
    body.scrollTop = at;
    focus(sel);
    page.querySelector('.homes-note')?.scrollIntoView({ block: 'nearest' });
  }
  const gate = (o: DeedDoor) => ({ x: o.door[0] + o.out[0] * 1.3, z: o.door[1] + o.out[1] * 1.3 });

  page.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    const h = homes.find((x) => x.n === looking);
    if (b.dataset.homesSection) pick(b.dataset.homesSection as Section);
    else if (b.dataset.home) look(+b.dataset.home);
    else if (b.dataset.homesStep) step(+b.dataset.homesStep, b.dataset.homesBy!);
    else if ('homesBack' in b.dataset) back();
    else if ('homesBought' in b.dataset) say('Preview: this will check your wallet again', '[data-homes-bought]');
    else if ('homesMintra' in b.dataset) say("Preview: this will open the home's own page on Mintra", '[data-homes-mintra]');
    else if (b.dataset.homesLook !== undefined) {
      const to = b.dataset.homesLook;
      pick('homes', (to as LookId) || null);
      focus(`[data-homes-look="${to}"]`);
    }
    else if ('homesInside' in b.dataset && h) {
      // (anywhere but the office: the way to it, which keeps the home's colours for him)
      const there = d.seeInside(h.door.home);
      hub.querySelector<HTMLElement>('[data-hub-close]')!.click();
      if (!there) d.waypoint(OFFICE_PLACE.at, OFFICE.name);
    } else if ('homesGo' in b.dataset && h) {
      hub.querySelector<HTMLElement>('[data-hub-close]')!.click();
      d.waypoint(gate(h.door), `${h.door.no} ${h.door.street}`);
    }
  });
  // Esc on a home's page goes back to the list; from there it's the hub's, which closes
  page.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || looking === null) return;
    e.preventDefault();
    e.stopPropagation();
    back();
  });
  hub.addEventListener('mk-subtab', (e) => {
    if (page.hidden) return;
    const all = Object.keys(SECTIONS) as Section[];
    pick(all[(all.indexOf(section) + (e as CustomEvent<number>).detail + all.length) % all.length]);
  });

  return {
    /** Shown in the hub, which is open: from the list's top, or at the home of this number (and `why` its door's locked), or the homes in a scheme */
    open(n?: number, just?: LookId, why = '') {
      tab.click();
      pick('homes', just);
      if (n) look(n, why);
    },
  };
}

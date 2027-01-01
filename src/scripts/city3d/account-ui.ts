/*
 * Connect (log in with) a wallet, and the basic profile card (account.ts
 * does the talking). Opened from the Connect wallet button in the site
 * header and from the Profile tab while walking; closes with its ×, a tap
 * outside or Esc. It's made with the page (CityMap.astro), not with the 3D
 * city, so it works before the 3D city has loaded;
 * the 3D city plugs its parts in through `hooks` once it's up (index.ts).
 *
 * The card shows the player name, rank badge, lifetime score and the wallet
 * (short, with its network). Only the visitor sees their own wallet address;
 * other players only ever see the player name. The name is made up from the
 * word lists, or typed where the server takes typed ones (docs/deeds-plan.md
 * "Screen names"): its own page of the card, as are logging out everywhere,
 * deleting the profile and, for the owner's wallet, the names people reported.
 */
import { RANKS } from '../net/profile-data';
import { CHAINS, shortAddr } from '../net/auth';
import { NAME_MAX, NAME_MIN, nameShape } from '../net/names';
import type { Account } from './account';
import { walletError } from './wallet';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = new Intl.NumberFormat('en-US');

/** What the card needs from the rest of the city. Defaults work without the 3D city; index.ts replaces them. */
export interface AccountHooks {
  /** The city's Online / Offline switch */
  online(): boolean;
  goOnline(): void;
  /** Why the server turned this player away, until they try again, or '' */
  refused(): string;
  /** A new player name (through the room while walking online, so everyone sees it) */
  rename(): Promise<void> | void;
  /** The card opened (walk mode frees the mouse) */
  opened(): void;
}

export function createAccountUI(root: HTMLElement, account: Account, d: AccountHooks) {
  const card = root.querySelector<HTMLElement>('[data-account]')!;
  const body = card.querySelector<HTMLElement>('[data-account-body]')!;
  const navBtn = document.querySelector<HTMLButtonElement>('[data-account-nav]');
  const openers = [...root.querySelectorAll<HTMLButtonElement>('[data-account-open]'), ...(navBtn ? [navBtn] : [])];
  let busy = false;
  let error = '';
  let lastFocus: HTMLElement | null = null;
  /** The card's page, once logged in */
  let page: 'me' | 'name' | 'everywhere' | 'delete' | 'reports' = 'me';
  /** What's been typed so far: the card is drawn again whenever the profile changes */
  let draft = '';
  /** Good news, under the title */
  let note = '';
  /** The owner's reset, asked once more before it's done */
  let sure = '';
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });

  function paintButtons() {
    const me = account.me;
    const who = me ? me.profile.name : account.address ? shortAddr(account.address) : '';
    if (navBtn) {
      const label = navBtn.querySelector('[data-account-label]')!;
      if (who) label.textContent = who;
      else label.innerHTML = 'Connect<span class="nav-account-more"> wallet</span>';
      navBtn.classList.toggle('is-in', !!account.address);
      navBtn.setAttribute('aria-label', account.address ? `Your profile: ${who}` : 'Connect your wallet');
    }
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-account-open]')) {
      b.hidden = false;
      b.textContent = account.address ? `Wallet profile · ${shortAddr(account.address)}` : 'Connect wallet';
    }
  }

  async function render() {
    paintButtons();
    if (card.hidden) return;
    const typing = document.activeElement instanceof HTMLInputElement && body.contains(document.activeElement) ? document.activeElement.selectionStart : null;
    await draw();
    const box = body.querySelector<HTMLInputElement>('[data-account-typed]');
    if (!box) return;
    box.value = draft;
    if (typing !== null) {
      box.focus({ preventScroll: true });
      box.setSelectionRange(typing, typing);
    }
  }
  /** The one typed field (its value is put back by render(), never through the markup) */
  const field = (label: string, go: string) => `<form class="account-form" data-account-form>
      <input type="text" data-account-typed aria-label="${label}" maxlength="${NAME_MAX}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">
      <button type="submit" class="mk-btn is-main">${go}</button>
    </form>`;
  const back = '<button type="button" class="chip-link" data-account-page="me">Back</button>';

  async function draw() {
    const head = (kicker: string, title: string) => `<p class="kicker"><span class="kicker-num">Profile</span> ${kicker}</p><h2 class="city-panel-title" id="account-title">${title}</h2>`;
    const err = error ? `<p class="account-error" role="alert">${esc(error)}</p>` : note ? `<p class="city-panel-fine" role="status">${esc(note)}</p>` : '';

    if (!account.address) {
      if (busy) {
        body.innerHTML = `${head('Wallet', 'Check your wallet')}
          <p class="city-panel-text">Sign the message in your wallet</p>
          <p class="city-panel-fine">No transaction, no gas</p>
          <p class="city-panel-fine">It says “Ethereum account”: that's normal</p>
          <p class="city-panel-fine">Only sign if it names ${esc(location.host).replaceAll('.', '.<wbr>')}</p>`;
        return;
      }
      const list = await account.wallets();
      if (card.hidden || account.address || busy) return;
      body.innerHTML = list.length
        ? `${head('Wallet', 'Connect wallet')}
           <p class="city-panel-text">Log in with your PulseChain wallet</p>
           <div class="wallet-picks">${list.map((w) => `<button type="button" class="wallet-pick" data-account-wallet="${esc(w.id)}">${w.icon ? `<img src="${esc(w.icon)}" alt="" width="24" height="24">` : ''}<span><b>${esc(w.name)}</b>${w.note ? `<small>${esc(w.note)}</small>` : ''}</span></button>`).join('')}</div>
           ${err}
           <p class="city-panel-fine">Your wallet address and play record are kept to run the online city.</p>
           <p class="city-panel-fine">No transaction, no gas</p>
           <p class="city-panel-fine">First login starts a new profile</p>`
        : `${head('Wallet', 'No wallet found')}
           <p class="city-panel-text">Needs a PulseChain wallet</p>
           <p class="city-panel-fine">Phone: open this page in your wallet app</p>
           <p class="city-panel-fine">Computer: add a wallet extension, then reload</p>${err}`;
      return;
    }

    if (!d.online()) {
      body.innerHTML = `${head('Offline', 'Your profile')}
        <p class="city-panel-text">${esc(d.refused()) || 'Go online to see it'}</p>${err}
        <div class="city-panel-actions"><button type="button" class="mk-btn is-main" data-account-online>Go online</button><button type="button" class="chip-link" data-account-logout>Log out</button></div>`;
      return;
    }

    const me = account.me;
    if (!me) {
      body.innerHTML = `${head('Wallet', 'Your profile')}<p class="city-panel-text">Loading…</p>${err}
        <div class="city-panel-actions"><button type="button" class="chip-link" data-account-logout>Log out</button></div>`;
      return;
    }
    const p = me.profile;
    const rank = RANKS.find((k) => k.id === p.rank) ?? RANKS[0];
    const chain = CHAINS[me.chain];
    const until = me.nameFrom && me.nameFrom > Date.now() ? me.nameFrom : 0;
    if (page === 'name' && me.names) {
      body.innerHTML = until
        ? `${head('Your name', `<span class="account-name">${esc(p.name)}</span>`)}
          <p class="city-panel-text">Next change: ${day.format(until)}</p>${err}
          <div class="city-panel-actions">${back}</div>`
        : `${head('Your name', p.typed ? 'Change name' : 'Pick a name')}
          <p class="city-panel-text">${NAME_MIN} to ${NAME_MAX} letters and numbers. Nobody else can have it.</p>
          ${field('Your name', 'Use name')}${err}
          <p class="city-panel-fine">One change every 30 days</p>
          <div class="city-panel-actions">${back}</div>`;
      return;
    }
    if (page === 'everywhere' || page === 'delete') {
      const del = page === 'delete';
      body.innerHTML = `${head('Wallet', del ? 'Delete profile?' : 'Log out everywhere?')}
        <p class="city-panel-text">${del ? "Your name, look, rank and score go from the game. The play record kept with your wallet stays. Your wallet and what's in it aren't touched." : 'Every phone and computer logged in with this wallet, this one too.'}</p>${err}
        <div class="city-panel-actions"><button type="button" class="mk-btn is-main" data-account-sure="${page}">${del ? 'Delete' : 'Log out'}</button>${back}</div>`;
      return;
    }
    if (page === 'reports' && me.reported) {
      body.innerHTML = `${head('Owner', 'Reported names')}
        ${me.reported.length ? `<ul class="account-list">${me.reported.map((r) => `<li><span><b>${esc(r.name)}</b><small>${r.n} ${r.n === 1 ? 'report' : 'reports'}</small></span><button type="button" class="chip-link" data-account-keep="${esc(r.name)}">Keep</button><button type="button" class="chip-link" data-account-reset="${esc(r.name)}">${sure === r.name ? 'Sure?' : 'Reset'}</button></li>`).join('')}</ul>` : '<p class="city-panel-text">None waiting</p>'}
        <p class="city-panel-fine">Reset any name: nobody can have it again</p>
        ${field('Name to reset', sure && sure === draft ? 'Sure?' : 'Reset')}${err}
        <div class="city-panel-actions">${back}</div>`;
      return;
    }
    body.innerHTML = `${head('Logged in', `<span class="account-name">${esc(p.name)}</span>`)}
      <span class="mp-rank" data-rank="${esc(rank.id)}">${esc(rank.name)}</span>
      <dl class="city-facts account-facts">
        <div><dt>Lifetime score</dt><dd>${fmt.format(p.total)}</dd></div>
        <div><dt>Wallet</dt><dd><span class="account-addr">${esc(shortAddr(me.address))}</span>${chain ? `<small>${esc(chain.name)}</small>` : ''}</dd></div>
      </dl>
      ${err}
      <div class="city-panel-actions">
        ${me.names ? `<button type="button" class="chip-link" data-account-page="name">${p.typed ? 'Change name' : 'Pick a name'}</button>` : ''}
        ${p.typed ? '' : '<button type="button" class="chip-link" data-account-rename>New name</button>'}
        ${me.reported ? `<button type="button" class="chip-link" data-account-page="reports">Reported · ${me.reported.length}</button>` : ''}
        <button type="button" class="chip-link" data-account-logout>Log out</button>
        <button type="button" class="chip-link" data-account-page="everywhere">Log out everywhere</button>
        <button type="button" class="chip-link" data-account-page="delete">Delete profile</button>
      </div>`;
  }

  /** Told how `logIn()` came out */
  let asked: ((loggedIn: boolean) => void) | null = null;

  function go(to: typeof page) {
    page = to;
    error = note = draft = sure = '';
  }
  function open() {
    if (!card.hidden) return;
    lastFocus = document.activeElement as HTMLElement;
    go('me');
    card.hidden = false;
    d.opened();
    if (account.address && d.online()) account.refresh();
    render().then(() => card.querySelector<HTMLButtonElement>('[data-account-close]')?.focus({ preventScroll: true }));
  }
  function close() {
    if (card.hidden) return false;
    card.hidden = true;
    lastFocus?.focus?.({ preventScroll: true });
    asked?.(!!account.token);
    asked = null;
    return true;
  }

  async function act(fn: () => Promise<unknown>) {
    error = note = '';
    try {
      await fn();
    } catch (e) {
      error = walletError(e);
    }
    busy = false;
    render();
  }

  for (const b of openers) b.addEventListener('click', open);
  // Esc closes the card first (before it can leave walk or build mode: nothing after this sees it)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && close()) e.stopImmediatePropagation();
  });
  // What's typed in the card is the card's: not W to walk, nor Tab for the bag (Esc still closes it, above)
  for (const t of ['keydown', 'keyup'] as const)
    card.addEventListener(t, (e) => {
      if (e.target instanceof HTMLInputElement && e.key !== 'Escape') e.stopPropagation();
    });
  card.addEventListener('input', (e) => {
    draft = (e.target as HTMLInputElement).value;
    if (sure) {
      sure = '';
      render();
    }
  });
  /** The owner's reset: asked twice */
  function reset(name: string) {
    if (sure !== name) {
      sure = name;
      return void render();
    }
    act(async () => {
      const taken = await account.judge(name, 'reset');
      go('reports');
      note = taken ? `${name}: reset` : `${name}: nobody had it · blocked`;
    });
  }
  card.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = draft.trim();
    if (busy) return;
    if (!nameShape(name)) {
      error = `${NAME_MIN} to ${NAME_MAX} letters and numbers`;
      return void render();
    }
    if (page === 'reports') return reset(name);
    busy = true;
    act(async () => {
      await account.setName(name);
      go('me');
    });
  });
  card.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === card) return void close();
    const btn = t.closest<HTMLButtonElement>('button');
    if (!btn) return;
    const ds = btn.dataset;
    if ('accountClose' in ds) close();
    else if ('accountOnline' in ds) {
      d.goOnline();
      render();
    } else if (ds.accountWallet) {
      busy = true;
      render();
      act(() => account.login(ds.accountWallet));
    } else if (ds.accountPage) {
      go(ds.accountPage as typeof page);
      // (Back, not Delete, is what Enter presses)
      render().then(() => body.querySelector<HTMLElement>(page === 'name' ? '[data-account-typed]' : page === 'me' ? 'button' : '[data-account-page="me"]')?.focus({ preventScroll: true }));
    } else if (ds.accountSure) {
      const del = ds.accountSure === 'delete';
      btn.disabled = true;
      act(async () => {
        await (del ? account.remove() : account.everywhere());
        go('me');
        note = del ? 'Profile deleted' : 'Logged out everywhere';
      });
    } else if (ds.accountKeep) act(() => account.judge(ds.accountKeep!, 'keep'));
    else if (ds.accountReset) reset(ds.accountReset);
    else if ('accountLogout' in ds) act(() => account.logout());
    else if ('accountRename' in ds) {
      btn.disabled = true;
      act(async () => d.rename());
    }
  });
  account.subscribe(() => {
    render();
    if (asked && account.token) close();
  });
  paintButtons();
  // Tapped before this script was ready (Nav.astro remembers it)
  if (navBtn?.dataset.wanted) {
    delete navBtn.dataset.wanted;
    open();
  }

  return {
    get isOpen() {
      return !card.hidden;
    },
    open,
    close,
    /** Playing online takes a log-in: asks for one if there's none, and closes by itself once there is. False if it's closed without */
    logIn(): Promise<boolean> {
      if (account.token) return Promise.resolve(true);
      open();
      asked?.(false);
      return new Promise((r) => (asked = r));
    },
    /** The Online / Offline switch moved */
    refresh() {
      if (account.address && d.online()) account.refresh();
      render();
    },
  };
}

export type AccountUI = ReturnType<typeof createAccountUI>;

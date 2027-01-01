/*
 * The Online / Offline switch in the mode header (only when the site is built
 * with a game server, PUBLIC_GAME_SERVER). One choice for the whole city:
 *
 * - Online: walking joins the shared city (multiplayer.ts).
 * - Offline: solo walking. Nothing talks to the game server.
 *
 * Online takes a wallet log-in (account.ts): without one the city is offline
 * whatever was chosen, and choosing Online opens the log-in card. The choice
 * is remembered in this browser (degen-city-online-v1), and logging in or out
 * doesn't change it. Turned away by the server (`refuse()`), the city is
 * offline until Online is pressed again, another log-in or the next visit.
 *
 * Put away for now (`SOLO`, net/solo.ts, the owner's call, 2026-12-28): not shown, always Online (the way in asks for
 * the log-in), and an Offline kept in the browser from before counts for nothing and is left as it was.
 */
import type { NetState } from '../net/client';
import { SOLO } from '../net/solo';

const KEY = 'degen-city-online-v1';

/** The choice kept in this browser: online until Offline is chosen */
export function savedChoice() {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}
export function saveChoice(online: boolean) {
  try {
    localStorage.setItem(KEY, online ? 'on' : 'off');
  } catch {
    /* private mode: this visit only */
  }
}
/** Online takes both: the choice, and a wallet log-in's session token. With nobody playing alone it's always online */
export const onlineNow = (chosen: boolean, token: string | null, solo = SOLO) => !solo || (chosen && !!token);

export interface OnlineStatus {
  /** Walking and connected, connecting, or failed (multiplayer.ts) */
  state: NetState;
  room: string;
  players: number;
}

export type OnlineSwitch = ReturnType<typeof createOnlineSwitch>;

/** `login`: opens the log-in card; `tell`: says why they were turned away, for long enough to read it */
export function createOnlineSwitch(root: HTMLElement, account: { readonly token: string | null; subscribe(f: () => void): unknown }, login: () => void, tell: (why: string) => void, solo = SOLO) {
  const el = root.querySelector<HTMLElement>('[data-online-switch]')!;
  const dot = el.querySelector<HTMLElement>('[data-online-dot]')!;
  const btns = [...el.querySelectorAll<HTMLButtonElement>('[data-online-set]')];
  const toastEl = root.querySelector<HTMLElement>('[data-toast]')!;
  const listeners: ((on: boolean) => void)[] = [];
  let chosen = savedChoice();
  let token = account.token;
  /** Why the server turned this log-in away, or '' */
  let refused = '';
  let on = onlineNow(chosen, token, solo);
  let status: OnlineStatus | null = null;
  let toastTimer = 0;

  function toast(msg: string) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-on'), 4200);
  }

  function paint() {
    root.dataset.online = on ? 'on' : 'off';
    for (const b of btns) b.setAttribute('aria-pressed', String((b.dataset.onlineSet === 'on') === on));
    // Grey offline; cyan ready (online, not walking); then the connection while walking
    const s = on ? (status && status.state !== 'off' ? status.state : 'ready') : 'off';
    dot.dataset.state = s;
    el.title = !on
      ? 'Offline: solo walking'
      : s === 'online' && status
        ? `Online: in ${status.room} with ${status.players} ${status.players === 1 ? 'Degen' : 'Degens'}`
        : s === 'connecting' || s === 'retrying'
          ? 'Online: joining a city…'
          : s === 'full'
            ? 'Online: every city is full'
            : s === 'error'
              ? 'Online: server unreachable'
              : 'Online: walk to join others';
  }

  /** The choice, the log-in or the server's word changed: whether the city is online now */
  function settle() {
    const next = onlineNow(chosen, token, solo) && !(solo && refused);
    if (next === on) return;
    on = next;
    paint();
    listeners.forEach((f) => f(on));
    if (!refused) toast(on ? 'Online · walk to join others' : 'Offline · solo walking');
  }
  function set(next: boolean) {
    if (solo) {
      chosen = next;
      saveChoice(next);
    }
    if (next) refused = '';
    settle();
    if (next && !token) login();
  }
  account.subscribe(() => {
    if (account.token === token) return;
    token = account.token;
    // (logged out, it still says why; another log-in starts afresh)
    if (token) refused = '';
    settle();
  });

  for (const b of btns)
    b.addEventListener('click', () => {
      const want = b.dataset.onlineSet === 'on';
      // The narrowest phones show only the current side: tapping it flips
      // (and only that side: with the whole switch put away, on an upright phone, the start menu's Multiplayer presses On
      // here, and flipping it took a visitor who was online offline)
      const alone = !!b.getClientRects().length && btns.every((o) => o === b || !o.getClientRects().length);
      set(want === on && alone ? !on : want);
    });
  el.hidden = !solo;
  paint();

  return {
    get on() {
      return on;
    },
    set,
    /** Why the server turned this player away, until they try again, or '' */
    get refused() {
      return refused;
    },
    /** The server turned them away: offline, and it says why (with nobody playing alone, multiplayer.ts does) */
    refuse(why: string) {
      refused = why;
      if (!solo) return;
      settle();
      toastEl.classList.remove('is-on');
      tell(why);
    },
    onChange(f: (on: boolean) => void) {
      listeners.push(f);
    },
    /** Multiplayer's connection changed */
    status(s: OnlineStatus) {
      status = s;
      paint();
    },
  };
}

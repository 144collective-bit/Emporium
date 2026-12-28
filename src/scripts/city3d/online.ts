/*
 * The Online / Offline switch in the mode header (only when the site is built
 * with a game server, PUBLIC_GAME_SERVER). One choice for the whole city:
 *
 * - Online: walking joins the shared city (multiplayer.ts).
 * - Offline: solo walking. Nothing talks to the game server.
 *
 * The choice is remembered in this browser (degen-city-online-v1).
 *
 * Put away for now (`SOLO`, net/solo.ts, the owner's call, 2026-12-28): not shown, always Online, and an Offline kept in
 * the browser from before counts for nothing.
 */
import type { NetState } from '../net/client';
import { SOLO } from '../net/solo';

const KEY = 'degen-city-online-v1';

function saved() {
  try {
    return !SOLO || localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export interface OnlineStatus {
  /** Walking and connected, connecting, or failed (multiplayer.ts) */
  state: NetState;
  room: string;
  players: number;
}

export type OnlineSwitch = ReturnType<typeof createOnlineSwitch>;

export function createOnlineSwitch(root: HTMLElement) {
  const el = root.querySelector<HTMLElement>('[data-online-switch]')!;
  const dot = el.querySelector<HTMLElement>('[data-online-dot]')!;
  const btns = [...el.querySelectorAll<HTMLButtonElement>('[data-online-set]')];
  const toastEl = root.querySelector<HTMLElement>('[data-toast]')!;
  const listeners: ((on: boolean) => void)[] = [];
  let on = saved();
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

  function set(next: boolean) {
    if (next === on || !SOLO) return;
    on = next;
    try {
      localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      /* private mode: this visit only */
    }
    paint();
    listeners.forEach((f) => f(on));
    toast(on ? 'Online · walk to join others' : 'Offline · solo walking');
  }

  for (const b of btns)
    b.addEventListener('click', () => {
      const want = b.dataset.onlineSet === 'on';
      // The narrowest phones show only the current side: tapping it flips
      // (and only that side: with the whole switch put away, on an upright phone, the start menu's Multiplayer presses On
      // here, and flipping it took a visitor who was online offline)
      const alone = !!b.getClientRects().length && btns.every((o) => o === b || !o.getClientRects().length);
      set(want === on && alone ? !on : want);
    });
  el.hidden = !SOLO;
  paint();

  return {
    get on() {
      return on;
    },
    set,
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

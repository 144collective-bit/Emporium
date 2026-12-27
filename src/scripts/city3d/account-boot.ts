/*
 * The wallet's account and card, put together as the page starts (CityMap.astro) and handed to the 3D city, which
 * fills in the `hooks` when it's up. A chunk of its own, asked for only in a build with a game server: the page's own
 * script stays small (scripts/budget.mjs `pageJs`).
 */
import { createAccount } from './account';
import { createAccountUI } from './account-ui';

const KEY = 'degen-city-online-v1';

export function startAccount(root: HTMLElement) {
  const account = createAccount(import.meta.env.PUBLIC_GAME_SERVER as string);
  const online = () => {
    try {
      return localStorage.getItem(KEY) !== 'off';
    } catch {
      return true;
    }
  };
  const hooks = {
    online,
    goOnline() {
      try {
        localStorage.setItem(KEY, 'on');
      } catch {
        /* private mode: this visit only */
      }
    },
    rename: () => account.rename(),
    opened() {},
  };
  if (account.address && online()) account.refresh();
  return {
    account,
    hooks,
    ui: createAccountUI(root, account, hooks),
    /** Multiplayer pressed on the title: the switch on (not if it is already: a phone shows only that side of it, and pressing it flips it off) */
    join() {
      if (root.dataset.online !== 'on') root.querySelector<HTMLButtonElement>('[data-online-set="on"]')?.click();
    },
  };
}

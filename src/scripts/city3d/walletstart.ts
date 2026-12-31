/*
 * The wallet's log-in and its card, made with the page (CityMap.astro) before the 3D city is up, and only in a build
 * with a game server: its own chunk, so the page's script stays small. The 3D city plugs in later (netparts.ts).
 */
import { SOLO } from '../net/solo';
import { createAccount } from './account';
import { createAccountUI } from './account-ui';

const KEY = 'degen-city-online-v1';

export function startWallet(root: HTMLElement, server: string) {
  const account = createAccount(server);
  const online = () => {
    try {
      return !SOLO || localStorage.getItem(KEY) !== 'off';
    } catch {
      return true;
    }
  };
  const hooks = {
    online,
    goOnline() {
      try {
        localStorage.setItem(KEY, 'on');
      } catch {}
    },
    rename: () => account.rename(),
    opened() {},
  };
  if (account.address && online()) account.refresh();
  return { account, hooks, ui: createAccountUI(root, account, hooks) };
}

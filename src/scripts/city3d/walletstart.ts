/*
 * The wallet's log-in and its card, made with the page (CityMap.astro) before the 3D city is up, and only in a build
 * with a game server: its own chunk, so the page's script stays small. The 3D city plugs in later (netparts.ts).
 */
import { createAccount } from './account';
import { createAccountUI } from './account-ui';
import { onlineNow, saveChoice, savedChoice } from './online';

export function startWallet(root: HTMLElement, server: string) {
  const account = createAccount(server);
  const online = () => onlineNow(savedChoice(), account.token);
  const hooks = {
    online,
    goOnline: () => saveChoice(true),
    refused: () => '',
    rename: () => account.rename(),
    opened() {},
  };
  if (account.address && online()) account.refresh();
  return { account, hooks, ui: createAccountUI(root, account, hooks) };
}

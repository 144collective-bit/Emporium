/*
 * What only a build with a game server has in the city (index.ts loads this as one chunk, and only then): the Online /
 * Offline switch, multiplayer, the homes a deed opens and the wallet card's hooks, made and plugged into one another
 * here so the boot carries none of it.
 */
import type * as THREE from 'three';
import type { Account } from './account';
import type { AccountHooks, AccountUI } from './account-ui';
import { createDeeds, type DeedDeps } from './deed-ui';
import { stayedPut } from './moments';
import { createMultiplayer, type MultiplayerDeps } from './multiplayer';
import { createOnlineSwitch } from './online';

export interface NetPartsDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  walk: MultiplayerDeps['walk'] & { combat: MultiplayerDeps['combat']; readonly position: { x: number; y: number; z: number }; readonly onFoot: boolean; releaseMouse(): void };
  profile: MultiplayerDeps['profile'];
  /** Walk mode is on */
  walking(): boolean;
  shut: DeedDeps['shut'];
  toast: DeedDeps['toast'];
  denied: DeedDeps['denied'];
  go: DeedDeps['go'];
}

export function createNetParts(server: string, root: HTMLElement, wallet: { account: Account; hooks: AccountHooks; ui: AccountUI }) {
  const online = createOnlineSwitch(root);
  const { account } = wallet;
  return {
    online,
    /** Once walk mode and the profile exist */
    plugIn({ scene, camera, walk, profile, walking, ...door }: NetPartsDeps) {
      const mp = createMultiplayer({
        url: server,
        root,
        scene,
        camera,
        walk,
        combat: walk.combat,
        profile,
        enabled: online.on,
        setSwitch: (on) => online.set(on),
        changed: (s) => online.status(s),
        account,
      });
      const deeds = createDeeds({
        ...door,
        server,
        scene,
        camera,
        online: () => online.on,
        login: () => account.token,
        loggedOut: () => account.expired(),
        at: () => walk.position,
        still: (from) => walking() && walk.onFoot && stayedPut(from, walk.position),
      });
      Object.assign(wallet.hooks, {
        online: () => online.on,
        goOnline: () => online.set(true),
        rename: () => (mp.rename() ? undefined : account.rename()),
        opened: () => walking() && walk.releaseMouse(),
      } satisfies AccountHooks);
      online.onChange((on) => {
        mp.setEnabled(on);
        wallet.ui.refresh();
      });
      return { mp, deeds };
    },
  };
}

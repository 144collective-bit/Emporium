/*
 * What only a build with a game server has in the city (index.ts loads this as one chunk, and only then): the Online /
 * Offline switch, multiplayer (which fills in the wallet card's hooks) and the homes a deed opens, made and plugged into one another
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
  low: MultiplayerDeps['low'];
  sfx: MultiplayerDeps['sfx'];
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
  return {
    online,
    /** Once walk mode and the profile exist */
    plugIn({ scene, camera, low, sfx, walk, profile, walking, ...door }: NetPartsDeps) {
      const mp = createMultiplayer({ root, scene, camera, low, sfx, walk, combat: walk.combat, profile, online, wallet, opened: () => walking() && walk.releaseMouse() });
      const deeds = createDeeds({
        ...door,
        server,
        scene,
        camera,
        online: () => online.on,
        login: () => wallet.account.token,
        loggedOut: () => wallet.account.expired(),
        at: () => walk.position,
        still: (from) => walking() && walk.onFoot && stayedPut(from, walk.position),
      });
      return { mp, deeds };
    },
  };
}

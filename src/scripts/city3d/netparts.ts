/*
 * What only a build with a game server has in the city (index.ts loads this as one chunk, and only then): the Online /
 * Offline switch, multiplayer (which fills in the wallet card's hooks) and the homes a deed opens, made and plugged into one another
 * here so the boot carries none of it.
 */
import type * as THREE from 'three';
import type { Account } from './account';
import type { AccountHooks, AccountUI } from './account-ui';
import { createDeeds, type DeedDeps } from './deed-ui';
import { hubHooks } from './hubhooks';
import { lazy } from './lazy';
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

/** The homes menu's button (homes-ui.ts), on the hub's Map tab under the world map's */
function putHomes(root: HTMLElement, d: Pick<DeedDeps, 'shut' | 'toast'>) {
  const hub = root.querySelector<HTMLElement>('[data-hub]')!;
  const load = lazy(() => import('./homes-ui').then((m) => m.createHomesMenu(hub, { waypoint: (at, name) => hubHooks.map?.pin(at, name) })), 'the homes');
  const b = document.createElement('button');
  Object.assign(b, { type: 'button', className: 'mk-btn hub-wide hub-3d', textContent: 'Endswood Homes' });
  b.dataset.homesOpen = '';
  b.addEventListener('click', () => {
    const shut = d.shut();
    if (shut) return d.toast(shut, 3500);
    // (it may have been closed while it loaded; what won't load, lazy() has said)
    load().then((m) => !hub.hidden && m.open(), () => {});
  });
  hub.querySelector('[data-worldmap-open]')!.after(b);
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
      putHomes(root, door);
      return { mp, deeds };
    },
  };
}

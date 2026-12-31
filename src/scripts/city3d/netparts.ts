/*
 * What only a build with a game server has in the city (index.ts loads this as one chunk, and only then): the Online /
 * Offline switch, multiplayer (which fills in the wallet card's hooks) and the homes a deed opens, made and plugged into one another
 * here so the boot carries none of it.
 */
import type * as THREE from 'three';
import type { Account } from './account';
import type { AccountHooks, AccountUI } from './account-ui';
import { createDeeds, type DeedDeps, type Deeds } from './deed-ui';
import { cardSpots, OFFICE, OFFICE_DOOR, OFFICE_PLACE, OFFICE_TURN, STREET_UP } from './homeoffice';
import { hubHooks } from './hubhooks';
import { lazy } from './lazy';
import { stayedPut } from './moments';
import { createMultiplayer, type MultiplayerDeps } from './multiplayer';
import { createOnlineSwitch } from './online';
import { PLACE_IDS, PLACES } from './places';

// The homes' office on the world map (index.ts loads this before the save, which keeps only the places it knows as walked to)
PLACES.push(OFFICE_PLACE);
PLACE_IDS.push(OFFICE_PLACE.id);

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

/** The homes menu (homes-ui.ts): its button on the hub's Map tab, under the world map's, and what opens it from the office's door */
function putHomes(root: HTMLElement, d: Pick<DeedDeps, 'shut' | 'toast'>) {
  const hub = root.querySelector<HTMLElement>('[data-hub]')!;
  const load = lazy(() => import('./homes-ui').then((m) => m.createHomesMenu(hub, { waypoint: (at, name) => hubHooks.map?.pin(at, name) })), 'the homes');
  const b = document.createElement('button');
  Object.assign(b, { type: 'button', className: 'mk-btn hub-wide hub-3d', textContent: 'Endswood Homes' });
  b.dataset.homesOpen = '';
  const ask = (then: (m: Awaited<ReturnType<typeof load>>) => void) => {
    const shut = d.shut();
    if (shut) return d.toast(shut, 3500);
    // (what won't load, lazy() has said)
    load().then(then, () => {});
  };
  // (the hub may have been closed while it loaded)
  b.addEventListener('click', () => ask((m) => !hub.hidden && m.open()));
  hub.querySelector('[data-worldmap-open]')!.after(b);
  /** At the office's door: the hub opened on it, if he's `still` there */
  return (still: () => boolean) =>
    ask((m) => {
      if (!hub.hidden || !still()) return;
      root.querySelector<HTMLElement>('[data-hub-open]')!.click();
      m.open();
    });
}

/** How near the office its window's cards are drawn */
const CARDS_FROM = 30;
/** The cards in the office's window (homewindow.ts), drawn while he's near enough to make them out */
function officeWindow(scene: THREE.Scene) {
  let cards: THREE.Mesh | null = null;
  let asked = false;
  return (p: { x: number; z: number }, about: boolean) => {
    const near = about && Math.hypot(OFFICE.at[0] - p.x, OFFICE.at[1] - p.z) < CARDS_FROM;
    if (cards) cards.visible = near;
    else if (near && !asked && scene.getObjectByName(STREET_UP)) {
      asked = true;
      import('./homewindow').then(
        (m) => scene.add((cards = m.createHomeWindow(cardSpots(), OFFICE_TURN))),
        () => {
          // (a bare board this visit: the menu has them all)
        }
      );
    }
  };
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
      const openHomes = putHomes(root, door);
      const cards = officeWindow(scene);
      return {
        mp,
        /** The homes' doors, and the office's with them */
        deeds: {
          prompts: () => [...deeds.prompts(), OFFICE_DOOR],
          use(id: string) {
            if (id !== OFFICE_DOOR.id) return deeds.use(id);
            const from = { ...walk.position };
            openHomes(() => walking() && walk.onFoot && stayedPut(from, walk.position));
            return true;
          },
          frame(on: boolean) {
            const inside = deeds.frame(on);
            cards(walk.position, on && !inside);
            return inside;
          },
        } satisfies Deeds,
      };
    },
  };
}

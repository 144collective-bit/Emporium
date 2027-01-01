/*
 * What only a build with a game server has in the city (index.ts loads this as one chunk, and only then): the Online /
 * Offline switch, multiplayer (which fills in the wallet card's hooks) and the homes a deed opens, made and plugged into one another
 * here so the boot carries none of it.
 */
import type * as THREE from 'three';
import type { Account } from './account';
import type { AccountHooks, AccountUI } from './account-ui';
import { createDeeds, type DeedDeps, type Deeds } from './deed-ui';
import type { LookId } from './deedlooks';
import { BOARD, CARD_ID, cardHome, cardLookedAt, cardSpots, OFFICE, officeAt, OFFICE_DOOR, OFFICE_PLACE, OFFICE_TURN, STREET_UP } from './homeoffice';
import { HOME_NFTS } from './homenfts';
import { homesNow } from './homesale';
import { hubHooks } from './hubhooks';
import { lazy } from './lazy';
import { stayedPut } from './moments';
import { createMultiplayer, type MultiplayerDeps } from './multiplayer';
import { createOffice } from './office-ui';
import { createRoomScreen } from './roomscreen';
import { DESK_ID } from './officeroom';
import { createOnlineSwitch } from './online';
import { PLACE_IDS, PLACES } from './places';

// The homes' office on the world map (index.ts loads this before the save, which keeps only the places it knows as walked to)
PLACES.push(OFFICE_PLACE);
PLACE_IDS.push(OFFICE_PLACE.id);

/** What the city asks of the homes' doors and the office's (index.ts) */
export type Doors = Omit<Deeds, 'enter' | 'homes'>;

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

/** The homes menu (homes-ui.ts): its button on the hub's Map tab, under the world map's, and what opens it from the office's window and inside it */
function putHomes(root: HTMLElement, d: Pick<DeedDeps, 'shut' | 'toast' | 'online' | 'login'> & { seeInside(home: string): boolean; homes: Deeds['homes'] }) {
  const hub = root.querySelector<HTMLElement>('[data-hub]')!;
  const load = lazy(() => import('./homes-ui').then((m) => m.createHomesMenu(hub, { waypoint: (at, name) => hubHooks.map?.pin(at, name), seeInside: d.seeInside, ask: d.homes, online: d.online, login: d.login })), 'the homes');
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
  /** At the office or a home's door: the hub opened on it, on one home (its number, and `why` its door's locked) or on the homes in a scheme, if he's `still` there */
  return (still: () => boolean, n?: number, look?: LookId, why = '') =>
    ask((m) => {
      if (!hub.hidden) return;
      if (!still()) return void (why && d.toast(why, 3500));
      root.querySelector<HTMLElement>('[data-hub-open]')!.click();
      m.open(n, look, why);
    });
}

/** How near the office its window's cards are drawn */
const CARDS_FROM = 30;
/** The cards in the office's window (homewindow.ts), drawn while he's near enough to make them out */
function officeWindow(scene: THREE.Scene) {
  let cards: THREE.Mesh | null = null;
  let asked = false;
  const [bx, bz] = officeAt(BOARD.x, BOARD.v);
  return (p: { x: number; z: number }, about: boolean) => {
    const near = about && Math.hypot(OFFICE.at[0] - p.x, OFFICE.at[1] - p.z) < CARDS_FROM;
    if (cards) cards.visible = near;
    else if (near && !asked && scene.getObjectByName(STREET_UP)) {
      asked = true;
      import('./homewindow').then(
        (m) => scene.add((cards = m.createHomeWindow(cardSpots(), OFFICE_TURN, BOARD, { x: bx, y: OFFICE.base, z: bz }))),
        () => {
          // (a bare board this visit: the menu has them all)
        }
      );
    }
  };
}

/**
 * The hub's top line, "Paused" in the solo city: online nothing's paused, so it says others can still get at him, or that
 * he's safe, in a home a deed opens or the homes' office (the server's rule: `homeInside()`)
 */
function hubLine(root: HTMLElement) {
  const line = root.querySelector<HTMLElement>('.mk-kind [data-hub-walk]')!;
  const own = line.textContent!;
  let said = own;
  return (on: boolean, home: boolean) => {
    const say = !on ? own : home ? 'Online: safe in here' : 'Online: you can still be hit';
    if (say !== said) line.textContent = said = say;
  };
}

/** The office's prompt: the card he's looking at in its window, by its address, or the door */
function officePrompt(p: { x: number; y: number; z: number }, camera: THREE.Camera) {
  const e = camera.matrixWorld.elements;
  const i = cardLookedAt(p, { x: e[12], y: e[13], z: e[14] }, { x: -e[8], y: -e[9], z: -e[10] });
  if (i < 0) return OFFICE_DOOR;
  const h = homesNow()[i];
  return { id: CARD_ID + h.n, x: p.x, z: p.z, label: `${h.door.no} ${h.door.street}` };
}

/** `tell`: says why the server turned him away, for long enough to read it */
export function createNetParts(server: string, root: HTMLElement, wallet: { account: Account; hooks: AccountHooks; ui: AccountUI }, tell: (why: string) => void) {
  const online = createOnlineSwitch(root, wallet.account, () => wallet.ui.open(), tell);
  return {
    online,
    /** Once walk mode and the profile exist */
    plugIn({ scene, camera, low, sfx, walk, profile, walking, ...door }: NetPartsDeps) {
      const mp = createMultiplayer({ server, root, scene, camera, low, sfx, walk, combat: walk.combat, profile, online, wallet, opened: () => walking() && walk.releaseMouse() });
      const still = (from: { x: number; y: number; z: number }) => walking() && walk.onFoot && stayedPut(from, walk.position);
      const who = { online: () => online.on, login: () => wallet.account.token };
      const deeds = createDeeds({
        ...door,
        server,
        scene,
        camera,
        ...who,
        loggedOut: (token) => wallet.account.expired(token),
        at: () => walk.position,
        still,
        fighting: () => mp.fighting,
        // (never over a fight: he'd be stood in the street with the menu up)
        page(home, why) {
          if (mp.fighting > 0) return false;
          const from = { ...walk.position };
          openHomes(() => still(from) && !(mp.fighting > 0), HOME_NFTS.indexOf(home) + 1, undefined, why);
          return true;
        },
      });
      const office = createOffice({ ...door, brush: () => sfx('brush', 0.8), camera, low, at: () => walk.position, still, me: () => mp.id, fighting: () => mp.fighting, inColours: (look) => menuHere(0, look) }, deeds.enter);
      const openHomes = putHomes(root, { ...door, ...who, seeInside: office.seeInside, homes: deeds.homes });
      /** The menu opened where he stands */
      const menuHere = (n: number, look?: LookId) => {
        const from = { ...walk.position };
        openHomes(() => still(from), n, look);
      };
      const cards = officeWindow(scene);
      const line = hubLine(root);
      const screen = createRoomScreen(root);
      return {
        mp,
        /** The homes' doors, and the office's with them */
        deeds: {
          prompts: () => (office.inside() ? office.prompts() : [...deeds.prompts(), officePrompt(walk.position, camera)]),
          use(id: string) {
            const n = cardHome(id);
            if (id !== DESK_ID && !n) return office.use(id) || deeds.use(id);
            menuHere(n);
            return true;
          },
          frame(on: boolean) {
            const inside = deeds.frame(on);
            office.frame(inside && office.inside());
            walk.combat.stow(inside);
            cards(walk.position, on && !inside);
            line(mp.connected, inside);
            screen(inside);
            return inside;
          },
        } satisfies Doors,
      };
    },
  };
}

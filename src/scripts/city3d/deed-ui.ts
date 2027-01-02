/*
 * A deed's front door (docs/deeds-plan.md Phase 2; this branch's experiment only): asks the game server whether it opens
 * for you, fades you in when it does, and when it doesn't opens the home's page in the menu, saying why. Only a build with a game server has it (index.ts).
 *
 * The browser never decides who a home belongs to: with no answer, or one it can't read, the door stays shut. The way
 * out never asks anything.
 */
import * as THREE from 'three';
import { DOOR_SAYS, pretendName, readAnswer, readHomes, type DoorState, type HomesAnswer } from '../net/door';
import { addressOf, DEED_DOORS, deedDoor, deedPrompts, goingIn, goingOut, IN, type DeedDoor } from './deeddoors';
import { lookOf } from './deedlooks';
import { ROOM, roomAt } from './deedroom';
import { lazy } from './lazy';
import { inSealed, setSealed, type Sealed } from './sealed';
import { sealRoom } from './sealedroom';

type Spot = { x: number; y: number; z: number };
export interface DeedDeps {
  /** The game server's address (`PUBLIC_GAME_SERVER`) */
  server: string;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Online (the header's switch)? Offline, nothing asks the server */
  online(): boolean;
  /** The login's token, or null: who you are is what the server makes of it, never an address the page says */
  login(): string | null;
  /** The server no longer knows that login */
  loggedOut(token: string): void;
  /** Why homes are shut for now (live settings), or null */
  shut(): string | null;
  toast(text: string, ms?: number): void;
  denied(): void;
  /** A door that's locked to him: the home's own page in the menu, saying why. False if it isn't to open now */
  page(home: string, why: string): boolean;
  /** The fade to a spot */
  go(to: { x: number; z: number; y: number; yaw: number }, arrived: string): void;
  /** Where he is, and whether he's still where he asked (walking, and not gone off) */
  at(): Spot;
  still(from: Spot): boolean;
  /** Seconds left of the fight he's in (multiplayer.ts), 0 out of one: the server lets nobody in out of one (room.ts) */
  fighting(): number;
}

/** How long a door waits for an answer */
const WAIT = 7000;
/** How near a home its number plate is drawn (it's a third of a tile wide) */
const PLATES_FROM = 32;
/** How far the camera sees in the room: past its far corner, so the city over it isn't drawn */
const FAR = 9;

export function createDeeds(d: DeedDeps) {
  const base = d.server.replace(/\/$/, '').replace(/^ws/, 'http');
  // (who's asking at the homes that are made up, `?deeds=name`: net/deeds.ts)
  const who = pretendName(new URLSearchParams(location.search).get('deeds'));
  let asking = false;
  let far: number | null = null;
  /** The room he's in or was last in: a home's, or the homes' office's */
  let drawn: THREE.Group | null = null;
  let room: ReturnType<typeof import('./deedroom3d').createDeedRoom> | null = null;
  let plates: THREE.Mesh | null = null;
  let platesAsked = false;
  const loadRoom = lazy(() => import('./deedroom3d'), 'the home');
  /** The room, in the colours of the home he's going into */
  async function roomFor(home: string) {
    const { createDeedRoom } = await loadRoom();
    const look = lookOf(home);
    if (room) room.wear(look);
    else room = createDeedRoom(look);
    return room.g;
  }
  /** Into a room under the ground: its drawing `g`, its walls, and where the fade puts him in it */
  function enter(g: THREE.Group, walls: Sealed, to: { x: number; z: number; y: number; yaw: number }, arrived: string) {
    if (drawn && drawn !== g) drawn.visible = false;
    if (!g.parent) d.scene.add(g);
    drawn = g;
    setSealed(walls);
    d.go(to, arrived);
  }

  /** The house numbers by the doors, drawn while one's near enough to read */
  function numbers(p: Spot, about: boolean) {
    const near = about && DEED_DOORS.some((q) => Math.hypot(q.door[0] - p.x, q.door[1] - p.z) < PLATES_FROM);
    if (plates) plates.visible = near;
    else if (near && !platesAsked) {
      platesAsked = true;
      import('./doorplates').then(
        (m) => d.scene.add((plates = m.createDoorPlates())),
        () => {
          // (no plates this visit: nothing waits on them, and the doors say their addresses anyway)
        }
      );
    }
  }

  /** A question to the server, with who's asking: `read` of its answer, or null. `out`: the answer says that login's over */
  async function get<T>(path: string, q: Record<string, string>, read: (v: unknown) => T | null, out: (a: T) => boolean): Promise<T | null> {
    try {
      const token = d.login();
      const res = await fetch(`${base}/deeds/${path}?${new URLSearchParams({ ...q, ...(who ? { as: who } : {}) })}`, { signal: AbortSignal.timeout(WAIT), ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}) });
      const a = res.ok ? read(await res.json()) : null;
      if (a !== null && out(a) && token && token === d.login()) d.loggedOut(token);
      return a;
    } catch {
      return null;
    }
  }
  const ask = (home: string) => get<DoorState>('door', { home }, (v) => readAnswer(v, home), (a) => a === 'login');

  async function knock(door: DeedDoor) {
    const shut = d.shut();
    if (shut) return d.toast(shut, 3500);
    if (!d.online()) return d.toast('Go online to use this door', 3500);
    const left = d.fighting();
    if (left > 0) {
      d.denied();
      return d.toast(`Not in a fight · ${Math.ceil(left)} s`, 2500);
    }
    if (asking) return;
    asking = true;
    const from = { ...d.at() };
    try {
      const state = await ask(door.home);
      if (!d.still(from)) return;
      if (state !== 'yours') {
        d.denied();
        if (state && d.page(door.home, DOOR_SAYS[state])) return;
        return d.toast(state ? DOOR_SAYS[state] : "Can't check this door right now · try again", 3500);
      }
      const g = await roomFor(door.home).catch(() => null);
      if (!g || !d.still(from) || d.fighting() > 0) return;
      g.position.set(door.mid[0], ROOM.floor, door.mid[1]);
      enter(g, sealRoom(roomAt(door.mid)), goingIn(door), `Your home · ${addressOf(door)}`);
    } finally {
      asking = false;
    }
  }

  return {
    enter,
    /** How all the homes stand, for the menu; null: can't say */
    homes: () => (d.online() ? get<HomesAnswer>('homes', {}, readHomes, (a) => a.out === true) : Promise.resolve(null)),
    prompts: () => {
      const p = d.at();
      return deedPrompts(p.x, p.z, p.y);
    },
    /** A prompt used: true when it was one of these */
    use(id: string) {
      const door = deedDoor(id);
      if (!door) return false;
      if (id.startsWith(IN)) void knock(door);
      else d.go(goingOut(door), addressOf(door));
      return true;
    },
    /** Each frame: the room drawn, and the camera kept to it, only while he's in it. Whether he is */
    frame(walking: boolean) {
      const p = d.at();
      const inside = walking && !!drawn && inSealed(p.x, p.z, p.y);
      if (drawn) drawn.visible = inside;
      numbers(p, walking && !inside);
      if (inside !== (far !== null)) {
        if (inside) {
          far = d.camera.far;
          d.camera.far = FAR;
        } else {
          d.camera.far = far!;
          far = null;
        }
        d.camera.updateProjectionMatrix();
      }
      return inside;
    },
  };
}
export type Deeds = ReturnType<typeof createDeeds>;

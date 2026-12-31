/*
 * Going into the homes' office (docs/estate-agent-plan.md step 2c; this branch's experiment only): its door on the High
 * Road, what he can use inside, and the way out. The room is officeroom.ts's, drawn by officeroom3d.ts, a chunk loaded the
 * first time the door's used; the fade and the camera are the homes' own (deed-ui.ts `enter()`).
 *
 * Open to everybody, logged in or not. The one time it's shut is in a fight: it's safe inside, so nobody runs in to get
 * away. That's the server's rule (pvp-sim.ts `mayHide()`); here it only says so.
 */
import * as THREE from 'three';
import { arrive, type Arrival } from './arrivals';
import { DEED_DOORS, homeInside } from './deeddoors';
import { lookOf, type LookId } from './deedlooks';
import { ROOM } from './deedroom';
import type { Deeds } from './deed-ui';
import { CARD_ID, OFFICE, OFFICE_DOOR } from './homeoffice';
import { homesNow } from './homesale';
import { hubHooks } from './hubhooks';
import { lazy } from './lazy';
import { comingBack, comingIn, comingOut, lookedAt, MARNIE, officePrompts, officeRoom, OUT_ID, PIN_ID, readyFor, says, SHOW_IN, visitLines } from './officeroom';
import { OFFICE_ID, SHOW_ID, SHOW_MID } from './officerect';
import { sealRoom } from './sealedroom';
import { ABOUT, bothRooms, chartLookedAt, colours, PAINT_ID, SAME_ID, SHOW_OUT, showIn, showPrompts, showRoom } from './showhome';

interface P3 {
  x: number;
  y: number;
  z: number;
}
export interface OfficeDeps {
  camera: THREE.Camera;
  low: boolean;
  shut(): string | null;
  toast(text: string, ms?: number): void;
  denied(): void;
  /** Paint going on (combat.ts `Sfx`) */
  brush(): void;
  go(to: { x: number; z: number; y: number; yaw: number }, arrived: string): void;
  at(): P3;
  still(from: P3): boolean;
  /** His number in the city, 0 on his own */
  me(): number;
  /** Seconds left of the fight he's in (multiplayer.ts), 0 out of one */
  fighting(): number;
  /** The menu at the homes in a scheme */
  inColours(look: LookId): void;
}
export function createOffice(d: OfficeDeps, enter: Deeds['enter']) {
  const homes = homesNow({}).map((h) => h.door);
  const load = lazy(() => import('./officeroom3d'), 'the office');
  const loadShow = lazy(() => import('./showhome3d'), 'the show home');
  let room: ReturnType<typeof import('./officeroom3d').createOfficeRoom> | null = null;
  let show: { home: ReturnType<typeof import('./deedroom3d').createDeedRoom>; chart: ReturnType<typeof import('./showhome3d').createChart> } | null = null;
  /** The office and the show home behind it, drawn one at a time */
  const both = new THREE.Group();
  /** The colours the show home's in: his own pick, nobody else's */
  let look: LookId = 'harbour';
  let asking = false;
  let visits = 0;
  let line = visitLines();
  /** The picture or the home on the model he's looking at, how long it's been a picture, and the scheme on the chart */
  let seen: ReturnType<typeof lookedAt> = null;
  let gazed = 0;
  let scheme: LookId | null = null;
  /** The home he asked to see inside from the menu, till he's shown it */
  let wanted: string | null = null;
  let last = 0;
  const walls = bothRooms(sealRoom(officeRoom()), sealRoom(showRoom()));
  /** His own spot by a door, so two through it together aren't in each other's way */
  const spot = (to: Arrival) => arrive(to, d.me(), (x, z) => to.y < -1 && walls.wall(x, z, 0.2));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const street = (home: string) => {
    const h = DEED_DOORS.find((q) => q.home === home)!;
    return `${h.no} ${h.street}`;
  };
  /** Marnie says it, with a nod */
  function marnie(text: string) {
    room?.nod();
    return says(text);
  }

  const where = () => {
    const p = d.at();
    const is = homeInside(p.x, p.z, p.y);
    return is === OFFICE_ID || is === SHOW_ID ? is : null;
  };
  /** Painted in a scheme, for him alone: stood in it, he sees it change */
  function wear(next: LookId) {
    const here = where() === SHOW_ID;
    if (here && next !== look) d.brush();
    look = next;
    show?.home.wear(next, here && !still);
    show?.chart.now(next);
  }
  /** What it says in a home's colours, or anybody's */
  const inHome = (home: string | null, next: LookId) => `${home ? `${street(home)}'s colours` : ABOUT} · ${colours(next)}`;
  /** Through to the show home, in the colours of the home he asked to see, or as it was */
  async function goShow() {
    if (asking) return;
    asking = true;
    const next = wanted ? lookOf(wanted) : look;
    const from = { ...d.at() };
    try {
      const m = await loadShow();
      if (!d.still(from) || where() !== OFFICE_ID) return;
      if (!show) {
        show = { home: m.createDeedRoom(next), chart: m.createChart() };
        show.home.g.position.set(SHOW_MID[0], ROOM.floor, SHOW_MID[1]);
        show.home.g.add(show.chart.g);
        both.add(show.home.g);
      }
      wear(next);
      d.go(spot(showIn()), inHome(wanted, next));
      wanted = null;
    } catch {
      // (what won't load, lazy() has said)
    } finally {
      asking = false;
    }
  }
  async function goIn() {
    const shut = d.shut();
    if (shut) return d.toast(shut, 3500);
    const left = d.fighting();
    if (left > 0) {
      d.denied();
      return d.toast(`Not in a fight · ${Math.ceil(left)} s`, 2500);
    }
    if (asking) return;
    asking = true;
    const from = { ...d.at() };
    try {
      const m = await load();
      if (!d.still(from) || d.fighting() > 0) return;
      if (!room) both.add((room = m.createOfficeRoom(homes, d.low, still)).g);
      line = visitLines();
      enter(both, walls, spot(comingIn()), marnie(wanted ? readyFor(street(wanted)) : MARNIE.hello[visits++ % MARNIE.hello.length]));
    } catch {
      // (what won't load, lazy() has said)
    } finally {
      asking = false;
    }
  }

  return {
    inside: () => where() !== null,
    /** From the menu: a home's colours to look round in, if he's in the office or the show home already. False anywhere else: they're kept for when he gets there */
    seeInside(home: string) {
      const is = where();
      if (is === SHOW_ID) {
        wear(lookOf(home));
        d.toast(inHome(home, look), 3000);
        return true;
      }
      wanted = home;
      if (is) void goShow();
      return is !== null;
    },
    /** What he can use in there: a picture or a home on the model as he looks at it, or the doors and the desk; in the show home, its chart */
    prompts() {
      const p = d.at();
      const e = d.camera.matrixWorld.elements;
      const [eye, to] = [{ x: e[12], y: e[13], z: e[14] }, { x: -e[8], y: -e[9], z: -e[10] }];
      if (where() === SHOW_ID) return showPrompts(p, (scheme = chartLookedAt(p, eye, to)), look);
      seen = lookedAt(p, eye, to, homes);
      if (!seen) return officePrompts();
      const h = homes[seen.i];
      const name = `${h.no} ${h.street}`;
      return [seen.on === 'wall' ? { id: CARD_ID + (seen.i + 1), x: p.x, z: p.z, label: name } : { id: `${PIN_ID}${seen.i}`, x: p.x, z: p.z, label: `Way to ${name}` }];
    },
    /** A door, a home on the model or a scheme on the chart used: true if it was one of those */
    use(id: string) {
      if (id === OFFICE_DOOR.id) void goIn();
      else if (id === OUT_ID) d.go(spot(comingOut()), OFFICE.name);
      else if (id === SHOW_IN) void goShow();
      else if (id === SHOW_OUT) d.go(spot(comingBack()), line('back') ?? OFFICE.name);
      else if (id.startsWith(PAINT_ID)) wear(id.slice(PAINT_ID.length) as LookId);
      else if (id.startsWith(SAME_ID)) d.inColours(id.slice(SAME_ID.length) as LookId);
      else if (id.startsWith(PIN_ID)) {
        const h = homes[+id.slice(PIN_ID.length)];
        hubHooks.map?.pin({ x: h.door[0] + h.out[0] * 1.3, z: h.door[1] + h.out[1] * 1.3 }, street(h.home));
        const said = line('marked');
        if (said) room?.nod();
        d.toast(said ?? `Way marked · ${street(h.home)}`, 3000);
      } else return false;
      return true;
    },
    frame(is: boolean) {
      const now = performance.now();
      const at = is ? where() : null;
      if (room) room.g.visible = at === OFFICE_ID;
      if (show) show.home.g.visible = at === SHOW_ID;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (at === SHOW_ID) {
        show?.home.frame(dt);
        show?.chart.seen(scheme);
      } else if (at === OFFICE_ID) {
        room?.frame(dt, d.at(), seen);
        // (a picture looked at for a moment: a word about it, once a visit)
        gazed = seen?.on === 'wall' ? gazed + dt : 0;
        const said = gazed > 1.5 ? line('looking') : null;
        if (said) {
          room?.nod();
          d.toast(said, 3000);
        }
      }
    },
  };
}

/*
 * Going into the homes' office (docs/estate-agent-plan.md step 2c; this branch's experiment only): its door on the High
 * Road, what he can use inside, and the way out. The room is officeroom.ts's, drawn by officeroom3d.ts, a chunk loaded the
 * first time the door's used; the fade and the camera are the homes' own (deed-ui.ts `enter()`).
 *
 * Open to everybody, logged in or not. The one time it's shut is in a fight: it's safe inside, so nobody runs in to get
 * away. That's the server's rule (pvp-sim.ts `mayHide()`); here it only says so.
 */
import type * as THREE from 'three';
import { addressOf, homeInside } from './deeddoors';
import type { Deeds } from './deed-ui';
import { CARD_ID, OFFICE, OFFICE_DOOR } from './homeoffice';
import { homesNow } from './homesale';
import { hubHooks } from './hubhooks';
import { lazy } from './lazy';
import { comingIn, comingOut, inOffice, lookedAt, MARNIE, officePrompts, officeRoom, OUT_ID, PIN_ID, says } from './officeroom';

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
  go(to: { x: number; z: number; y: number; yaw: number }, arrived: string): void;
  at(): P3;
  still(from: P3): boolean;
  /** Seconds left of the fight he's in (multiplayer.ts), 0 out of one */
  fighting(): number;
}
export function createOffice(d: OfficeDeps, enter: Deeds['enter']) {
  const homes = homesNow({}).map((h) => h.door);
  const load = lazy(() => import('./officeroom3d'), 'the office');
  let room: ReturnType<typeof import('./officeroom3d').createOfficeRoom> | null = null;
  let asking = false;
  let visits = 0;
  /** The home he's looking at on the model (its place in the list), or -1 */
  let on = -1;
  let last = 0;

  const inside = () => {
    const p = d.at();
    return inOffice(homeInside(p.x, p.z, p.y));
  };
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
      room ??= m.createOfficeRoom(homes, d.low, matchMedia('(prefers-reduced-motion: reduce)').matches);
      enter(room.g, officeRoom(), comingIn(), says(MARNIE.hello[visits++ % MARNIE.hello.length]));
    } catch {
      // (what won't load, lazy() has said)
    } finally {
      asking = false;
    }
  }

  return {
    inside,
    /** What he can use in there: a picture or a home on the model as he looks at it, or the way out and the desk */
    prompts() {
      const p = d.at();
      const e = d.camera.matrixWorld.elements;
      const seen = lookedAt(p, { x: e[12], y: e[13], z: e[14] }, { x: -e[8], y: -e[9], z: -e[10] }, homes);
      on = seen?.on === 'model' ? seen.i : -1;
      if (!seen) return officePrompts();
      const h = homes[seen.i];
      const name = `${h.no} ${h.street}`;
      return [seen.on === 'wall' ? { id: CARD_ID + (seen.i + 1), x: p.x, z: p.z, label: name } : { id: `${PIN_ID}${seen.i}`, x: p.x, z: p.z, label: `Way to ${name}` }];
    },
    /** The door, the way out, or a home on the model used: true if it was one of those */
    use(id: string) {
      if (id === OFFICE_DOOR.id) void goIn();
      else if (id === OUT_ID) d.go(comingOut(), OFFICE.name);
      else if (id.startsWith(PIN_ID)) {
        const h = homes[+id.slice(PIN_ID.length)];
        hubHooks.map?.pin({ x: h.door[0] + h.out[0] * 1.3, z: h.door[1] + h.out[1] * 1.3 }, addressOf(h));
        d.toast(says(MARNIE.marked), 3000);
      } else return false;
      return true;
    },
    frame(is: boolean) {
      const now = performance.now();
      if (is) room?.frame(Math.min(0.1, (now - last) / 1000), on);
      last = now;
    },
  };
}
